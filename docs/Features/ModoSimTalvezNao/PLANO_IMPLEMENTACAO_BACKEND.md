# Plano de implementação: Backend da Edição Simplificada

> .NET 10 · EF Core 9 · NUnit · 27/12/2026 · Regras (`RN-*`) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> Caminhos relativos a `backend/Core/KinkConsentManager.Core/`; testes em `backend/Core/KinkConsentManager.Core.Tests/`.
> Os trechos de código mostram o desenho esperado e ainda não foram compilados.

## 1. Ordem

`B1 → B2 → B3 → B4 → B5 → B6`. O bloco C1 (catálogo) está no [plano do frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md), porque o script de UIDs roda lá e copia o arquivo para o backend.

**Sem migration, endpoint ou DTO novo.** `VersionType` já é `smallint` e os contratos já levam o número da edição.

## 2. B1: Edição 4 e catálogo projetado

**Arquivos:** `Domain/Enums/ChecklistVersionType.cs`, `Infrastructure/Schemas/SimplifiedCatalogProjection.cs` (novo), `Infrastructure/Schemas/ChecklistSchemaCatalog.cs`, `Infrastructure/Schemas/Providers/EmbeddedChecklistCatalogProvider.cs`.

1. Acrescentar `Simplified = 4` **no fim** do enum. Os valores 0 a 3 são congelados.
2. No provider, apontar `Simplified` para o mesmo recurso da Completa. Com isso `Supports` e `HasCatalog` passam a aceitar a edição.
3. Em `BuildSet`, projetar **antes** da checagem de `versionType` e do índice, para que perguntas fora da Simplificada não sejam encontradas por UID.
4. `ChecklistCatalogParser.ParseVersionType` continua aceitando só 0 e 1: nenhum arquivo pode se declarar 4.

```csharp
// Infrastructure/Schemas/SimplifiedCatalogProjection.cs
/// <summary>Projeta a Completa na Simplificada: só escala, com os níveis 0, 1, 3 e 4.</summary>
internal static class SimplifiedCatalogProjection
{
    private static readonly HashSet<ChecklistScaleLevelType> AllowedScales =
    [
        ChecklistScaleLevelType.NotApplicable, // gravado pelo link Pular
        ChecklistScaleLevelType.HardLimit,
        ChecklistScaleLevelType.Curious,
        ChecklistScaleLevelType.Enjoy,
    ];

    public static ChecklistSchemaDefinition Apply(ChecklistSchemaDefinition complete);
    // Items = só ScaleMatrix; grupos sem pergunta saem;
    // ValidScales = interseção com AllowedScales; VersionType = Simplified.
}
```

```csharp
// ChecklistSchemaCatalog.BuildSet
var definition = versionType == ChecklistVersionType.Simplified
    ? SimplifiedCatalogProjection.Apply(parsed.Definition)
    : parsed.Definition;
// Daqui em diante usar `definition` na checagem, no CatalogIndex e nas versões substituídas.
```

> Se a Completa recebida não declarar `versionType = 1`, a projeção deve falhar. Sem essa checagem, um arquivo da Mínima passaria como Simplificada.

**Testes** (`ChecklistSchemaCatalogTests`, `ChecklistSchemaParityTests`):

- `GetSchema_WhenSimplified_ShouldExposeOnlyScaleQuestionsOfComplete`: compara com os UIDs de escala da Completa, sem fixar 166 ou 223.
- `GetSchema_WhenSimplified_ShouldDropGroupsWithoutQuestions`
- `GetSchema_WhenSimplified_ShouldAllowOnlyFourScaleLevels`
- `TryResolveItem_WhenQuestionIsNotScale_ShouldNotResolveInSimplified`
- `GetSchema_WhenSimplifiedIsLoaded_ShouldNotChangeComplete`

## 3. B2: Matriz de troca de edição

**Arquivos:** `Domain/Models/Checklists/ChecklistVersionTransitions.cs` (novo), `Service/Services/UserKinkChecklistService.cs`, resx de `ValidationMessages` nos três idiomas.

```csharp
/// <summary>Trocas de edição que preservam respostas. O valor do enum não indica ordem.</summary>
public static class ChecklistVersionTransitions
{
    public static bool IsUpgrade(ChecklistVersionType from, ChecklistVersionType to) =>
        to == ChecklistVersionType.Complete
        && from is ChecklistVersionType.Minimal or ChecklistVersionType.Simplified;

    public static bool IsAllowed(ChecklistVersionType from, ChecklistVersionType to) =>
        from == to || IsUpgrade(from, to);
}
```

Em `UpsertCurrentAsync`:

1. Com `versionType` informado, buscar o checklist salvo **antes** do validador. Hoje isso só ocorre quando o pedido é da Mínima. Sem a antecipação, um corpo de outra edição responderia `UnknownQuestion`, e não a mensagem de troca.
2. Se `IsAllowed` for falso, responder 400 com `ValidationMessageKeys.ChecklistVersionTypeDowngrade`. Manter a chave, que o app já conhece, e generalizar o texto.
3. `PUT` **sem** `versionType` sobre a Simplificada: mesma recusa 400. O app que omite o campo é anterior às edições e poderia gravar os níveis 2 e 5. Sobre a Completa, `MergeForLegacyClient` não muda.
4. Trocar a condição da subida por `ChecklistVersionTransitions.IsUpgrade(existing.VersionType, versionType)`.

| Idioma | Texto novo de `Validation.Checklist.VersionType.Downgrade` |
|---|---|
| pt-BR | Este checklist não pode mudar para essa edição. Para usá-la, comece um novo preenchimento. |
| en-US | This checklist can't be changed to that edition. To use it, start a new one. |
| es-ES | Este checklist no puede cambiar a esa edición. Para usarla, empieza uno nuevo. |

`StartNewAsync` não muda: aceita a edição 4 assim que o catálogo existe.

**Testes:**

- `ChecklistVersionTransitionsTests`: `[TestCase]` com as nove combinações de 0, 1 e 4.
- `UpsertCurrentAsync_WhenTransitionIsNotAllowed_ShouldReturn400AndKeepStored`: 1→0, 1→4, 4→0 e 0→4.
- `UpsertCurrentAsync_WhenUpgradingFromSimplified_ShouldKeepAllAnswers`: incluir uma resposta com nível 0.
- `UpsertCurrentAsync_WhenLegacyClientTargetsSimplified_ShouldReturn400AndKeepStored`
- `UpsertCurrentAsync_WhenLegacyClientTargetsComplete_ShouldStillMerge`: regressão.

## 4. B3: Níveis aceitos na Simplificada

**Arquivo:** `Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs`.

`AddScaleAndOptOutViolations` só recusa nível fora de 0 a 5. Passar a recusar também o nível que não está em `ValidScales` do catálogo da edição, em cada papel e em qualquer formato de respostas (v1, v2 ou v3), com o `ChecklistInvalidOption` já usado. Para Mínima e Completa, `ValidScales` tem os seis níveis e nada muda.

**Testes:** `[TestCase(2)]` e `[TestCase(5)]` recusados na 4 e aceitos na 1; `[TestCase(0)]`, `1`, `3` e `4` aceitos na 4; nível inválido só no segundo papel também recusado.

**Completude:** não há código novo. `ChecklistCompletionService` usa o catálogo da edição e o nível 0 já conta. Cobrir com `EvaluateAsync_WhenSimplifiedIsFullySkipped_ShouldBeComplete`.

## 5. B4: Pré-preenchimento ao migrar

**Arquivo:** `UserKinkChecklistService.ApplyUpgradePrefillAsync`.

Receber a **edição de origem** e descontar os UIDs do catálogo dela, em vez dos da Mínima:

```csharp
var source = _schemaCatalog.GetSchema(sourceVersion, schemaVersion);
var sourceUids = source.Items.Select(i => i.QuestionUid).ToHashSet(StringComparer.Ordinal);
```

Na 0→1 o resultado é o de hoje. Na 4→1, os padrões do perfil preenchem também as perguntas que existem na Mínima, como a de safeword. Começar um novo na Simplificada não pré-preenche nada, porque as perguntas elegíveis do perfil não são de escala.

**Testes:** `ApplyUpgradePrefill_WhenComingFromSimplified_ShouldFillQuestionsAlsoInMinimal`; regressão da 0→1; resposta existente nunca sobrescrita.

## 6. B5: Link com checklist incompleto

**Arquivos:** `UserKinkChecklistService.cs`, `Infrastructure/Repositories/UserKinkChecklistRepository.cs:105`, `Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:120`.

1. **Leitura:** remover `Status == Completed` dos três pontos. Continuam obrigatórios token válido, link ativo, não revogado e não expirado, e checklist ativo.
2. **Checklist sem nenhuma resposta:** continua respondendo 404. Na escrita, o salvamento que esvazia o checklist já revoga o link. Na leitura, aplicar `HasNoAnswers` ao JSON decifrado, porque hoje quem barra esse caso é o `Status`.
3. **Escrita:** em `GenerateShareAsync`, inverter a ordem:

```csharp
// Link ativo: opções e regeneração não dependem de completude (RN-12).
var existingShareResult = await TryHandleExistingShareAsync(existing, request, canEditMetadata, userKinkId, cancellationToken);
if (existingShareResult is not null)
{
    return existingShareResult;
}

// Primeiro link: exige checklist completo (RN-13).
var incompleteError = await EnsureChecklistReadyForShareAsync(existing, cancellationToken);
if (incompleteError is not null)
{
    return incompleteError;
}
```

O cache não muda: toda escrita já invalida o token. `CompletedAtUtc` fica nulo no checklist incompleto e o DTO público já aceita isso. Atualizar os comentários XML que citam "concluído" como requisito.

**Testes a ajustar:**

| Teste | Mudança |
|---|---|
| `UserKinkChecklistShareCacheLifecycleTests.GetSharedByTokenAsync_WhenUnavailableWithoutCache_ShouldReturnIdentical404` | Tirar o caso `incomplete`; manter `missing`, `expired`, `revoked`, `empty` e `deleted`. |
| `UserKinkChecklistRepositoryTests.GetByShareTokenAsync_WhenNotEligible_ShouldReturnNull` | Tirar o caso `InProgress, true, true`. |
| Casos de `UserKinkChecklistShareCacheLifecycleTests` e `ChecklistsApiIntegrationTests` que esperam 404 com checklist incompleto | Rever um a um; só muda o que contraria RN-11. |

**Testes novos:**

- `GetSharedByTokenAsync_WhenChecklistIsIncomplete_ShouldReturnAnswers`
- `GenerateShareAsync_WhenIncompleteWithActiveShare_ShouldUpdateOptions`
- `GenerateShareAsync_WhenIncompleteWithActiveShare_ShouldRegenerate`
- `GenerateShareAsync_WhenIncompleteWithoutShare_ShouldReturn422`

## 7. B6: Integração e fechamento

Em `ChecklistsApiIntegrationTests`, um fluxo por regra:

1. `start-new` com 4 → `PUT` completo com 0, 1, 3 e 4 → gerar link → abrir o link com `versionType = 4`.
2. Simplificada → `PUT` com 1 → respostas mantidas.
3. Completa concluída com link → `PUT` sem uma resposta → link abre com 200 → alterar `allowPartnerExport` com sucesso.
4. `PUT` com 4 sobre conta na Mínima → 400 e registro intacto.

```powershell
# em backend/
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

## 8. Publicação e riscos

1. Publicar a **API** com B1 a B6 e o catálogo de C1.
2. Publicar o **frontend**, já com `offered: [0, 4, 1]`.

| Risco | Tratamento |
|---|---|
| Frontend novo com API antiga | Não publicar nessa ordem: a API antiga recusa a edição 4 e descarta as perguntas novas. |
| API nova com frontend antigo, por pouco tempo | Quem salvar a Completa fica "Em andamento" sem ver as perguntas novas. O link segue aberto e nada se perde. |
| Voltar atrás | Tirar o 4 de `offered`, sem voltar a API: registros da edição 4 ficariam sem catálogo. |
| Link expõe checklist incompleto | É a regra pedida (RN-11). Revogar e expirar continuam valendo. |
