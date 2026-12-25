# Plano de Implementação Backend — Proteção no Compartilhamento do Checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Versão:** 0.2 · **Criado em:** 18/12/2026 · **Revisado em:** 24/12/2026  
**Status:** Implementado em 24/12/2026. Validação e fechamento no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> O backend guarda a escolha do dono em cada link e a informa na leitura pública. Regras (RN), decisões (D) e critérios de aceite (CA) estão no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#7-decisões) e não são repetidos aqui.

---

## 1. Diretrizes

1. **Seguir o caminho do `IncludeProfile`:** campo opcional no `POST current/share`, sem endpoint novo.
2. **Compatível com clientes atuais:** campo ausente nunca bloqueia nem libera um link ativo.
3. **Cache coerente:** toda mudança em link ativo invalida o token com `ISharedChecklistCacheService.InvalidateAsync`.
4. **Sem mudança de autorização, rate limit ou cabeçalhos.**
5. **`CancellationToken` sempre como último parâmetro** nos métodos alterados ou criados.

**Por que não o `PATCH`:** `UpdateShareMetadataAsync` trata só rótulo e validade, responde 403 no plano gratuito quando há `Label` e não invalida o cache.

---

## 2. Ondas

```mermaid
flowchart LR
  B0["PCE-B0 Contratos"] --> B1["PCE-B1 Persistência"] --> B2["PCE-B2 Domínio e cache"] --> B3["PCE-B3 Testes"]
```

Os testes de cada onda são escritos junto com ela. A PCE-B3 completa a integração e roda a suíte inteira.

---

## 3. Arquivos-alvo

Caminhos relativos a `backend/Core/KinkConsentManager.Core/`, salvo indicação.

| Arquivo | Alteração |
|---|---|
| `Domain/Entities/UserKinkChecklistShare.cs` | `public bool AllowPartnerExport { get; set; } = true;` |
| `Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs` | Coluna obrigatória, padrão `true` e sentinela explícita (seção 4.2) |
| `Domain/DTOs/Checklists/UserKinkChecklistDtos.cs` | Campo novo em 4 records (seção 4.1) |
| `Service/Services/UserKinkChecklistService.cs` | `TryHandleExistingShareAsync`, `UpdateExistingShareIncludeProfileAsync`, `RegenerateExistingShareAsync`, `CreateShareUnderPlanLimitsAsync`, `GetSharedByTokenAsync`, `MapToDto` e `MapShareDto` |
| `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Campo novo, padrão `true` |
| `Infrastructure/Caching/SharedChecklistCacheService.cs` | Copiar o campo em `MapToCacheEntry` **e** em `MapFromCacheEntry` |
| `Domain/Localization/MessageKeys/ChecklistMessageKeys.cs` | 2 chaves novas |
| `Infrastructure/Localization/Resources/ChecklistMessages{,.pt-BR,.es-ES}.resx` | Textos das 2 chaves |
| `Infrastructure/Migrations/PostgreSql/<timestamp>_AddShareAllowPartnerExport.cs` | **Novo**, com o `.Designer.cs` e o snapshot gerados pelo EF |
| `backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs` | Só o comentário XML do `POST` |

Não mudam: `GenerateChecklistShareRequestValidator` (um `bool?` não tem valor inválido), repositório de links e fluxo de exclusão de conta.

---

## 4. Detalhamento

### 4.1. PCE-B0: contratos

O campo entra **no fim** de cada record posicional, com valor padrão.

| Record | Campo | Fica depois de |
|---|---|---|
| `GenerateChecklistShareRequestDto` | `bool? AllowPartnerExport = null` | `IncludeProfile` |
| `ChecklistShareDto` | `bool AllowPartnerExport = true` | `IncludeProfile` |
| `SharedChecklistPublicDto` | `bool AllowPartnerExport = true` | `VersionType` |
| `UserKinkChecklistDto` | `bool ShareAllowPartnerExport = true` | `VersionType` |

Exemplo, bloquear um link ativo:

```http
POST /api/v1/checklists/current/share
{ "regenerate": false, "allowPartnerExport": false }
```

A resposta traz o mesmo `shareToken` e `"allowPartnerExport": false`. O `GET /api/v1/shared-checklists/{token}` passa a trazer `"allowPartnerExport": false`.

Mensagens (*proposta*):

| Chave | en-US (`ChecklistMessages.resx`) | pt-BR | es-ES |
|---|---|---|---|
| `Checklist.SharePartnerExportAllowed` | Anyone with the link can now export or print the checklist. | Quem abrir o link agora pode exportar ou imprimir o checklist. | Quien abra el enlace ya puede exportar o imprimir el checklist. |
| `Checklist.SharePartnerExportBlocked` | Export and print options were turned off for this link. | As opções de exportar e imprimir foram desligadas neste link. | Las opciones de exportar e imprimir se desactivaron en este enlace. |

### 4.2. PCE-B1: persistência

```csharp
entity.Property(s => s.AllowPartnerExport)
    .IsRequired()
    .HasDefaultValue(true)
    .HasSentinel(true);
```

> **Risco principal desta onda.** Com padrão `true` no banco, o EF pode tratar `false` como "não informado" e gravar `true`. O dono pediria bloqueio e o link nasceria liberado. O projeto já registrou esse problema em `UserKinkConfiguration` (`IsActive`). A sentinela `true` deixa explícito que `false` deve ser enviado. **O banco em memória dos testes não aplica o padrão da coluna e não detecta essa falha**; por isso existem o BE-T13 e a conferência no PostgreSQL.

O padrão no banco é mantido para que uma versão anterior da API, sem a coluna, consiga inserir links durante a publicação ou um rollback.

A migration usa `AddColumn<bool>` em `kink_consent.UserKinkChecklistShares`, `nullable: false`, `defaultValue: true`; o `Down` remove a coluna. Não precisa de índice. Gerar pelo EF Core, sem SQL avulso, e aplicar no banco só quando o PO pedir, por conexão direta (porta 5432).

### 4.3. PCE-B2: domínio e cache

| Situação | Campo no pedido | Resultado |
|---|---|---|
| Criar link, linha nova | ausente | `true` |
| Criar link, plano gratuito **reaproveitando a linha** | ausente | `true`, atribuído explicitamente |
| Criar link, qualquer caso | informado | valor enviado |
| Link ativo, sem regenerar | ausente ou igual | nada muda |
| Link ativo, sem regenerar | diferente | atualiza, mantém o token e invalida o cache |
| Regenerar | ausente | mantém o valor atual |
| Regenerar | informado | valor enviado |

Pontos de atenção:

1. **Linha reaproveitada.** O ramo de `latestFreeShare` em `CreateShareUnderPlanLimitsAsync` edita uma linha existente. Sem atribuição explícita, a escolha do link antigo vazaria para o novo (RN-05).
2. **Duas mudanças no mesmo pedido.** `TryHandleExistingShareAsync` hoje trata uma mudança e retorna. Substituir `UpdateExistingShareIncludeProfileAsync` por um método que calcule o que mudou, aplique tudo, grave uma vez e invalide o cache uma vez.
3. **Perfil só quando ele muda.** Se apenas a exportação mudar, não chamar `ResolveProfileSnapshotForShareAsync` nem `ApplyShareProfileSnapshot`: recapturar o perfil publicaria dados que o dono não pediu para atualizar (RN-06).
4. **Erro no perfil.** Se o pedido também incluir perfil e ele não existir, responder 422 sem aplicar nenhuma das mudanças.
5. **Mensagem.** Só exportação mudou: chave nova. Só perfil mudou: chave atual. As duas mudaram: `Checklist.ShareEnabled`.
6. **Sem link ativo.** `MapToDto` devolve `activeShare?.AllowPartnerExport ?? true`.
7. **Assinaturas.** Passar o request aos métodos internos, em vez de acrescentar parâmetros soltos.

O [achado sobre a validade no cache](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-achado-fora-do-escopo-validade-do-link-e-cache) toca os mesmos métodos de cache. Não faz parte desta feature; alinhar a ordem com o PO.

### 4.4. PCE-B3: testes

NUnit, padrão AAA, nomes em inglês e cenário em português.

| Arquivo-base | Casos |
|---|---|
| `Core.Tests/Service/UserKinkChecklistShareProfileTests.cs` (referência para um arquivo novo, `UserKinkChecklistSharePartnerExportTests.cs`) | T01 a T06, T09, T10, T14, T15, T16 |
| `Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs` | T07, T08 |
| `Core.Tests/Infrastructure/AcceptedTermCommandOrderTests.cs` (referência de modelo Npgsql sem conexão) | T13 |
| `API.Tests/Integration/ShareProfileApiIntegrationTests.cs` | Criar, alternar e ler pela API |

| # | Caso | Esperado |
|---|---|---|
| BE-T01 | Criar sem o campo | `true` |
| BE-T02 | Criar com `false` | `false` na resposta e na entidade gravada |
| BE-T03 | Alternar link ativo | Mesmo token, valor novo, cache invalidado e leitura pública atualizada |
| BE-T04 | Link ativo com campo igual ou ausente | Sem gravação |
| BE-T05 | Regenerar sem o campo, com link bloqueado | Token novo, continua bloqueado |
| BE-T06 | Regenerar com o campo | Token novo com o valor enviado |
| BE-T07 | Leitura pública de link bloqueado, primeira vez e vinda do cache | `false` nas duas |
| BE-T08 | Entrada de cache serializada sem o campo | Lida como `true` |
| BE-T09 | Mudar perfil e exportação juntos | As duas aplicadas, uma invalidação |
| BE-T10 | Plano gratuito alterna | 200 |
| BE-T11 | Migration sobre banco com links | Todos `true`. Conferência em PostgreSQL |
| BE-T12 | Mensagens | Presentes nos 3 `.resx` |
| BE-T13 | Modelo Npgsql | Padrão `true` e sentinela `true` na propriedade |
| BE-T14 | Plano gratuito, link bloqueado e vencido, criar sem o campo | Linha reaproveitada com `true` |
| BE-T15 | Perfil editado depois do link; mudar só a exportação | Snapshot do perfil idêntico ao anterior |
| BE-T16 | Pedido com perfil inexistente e exportação diferente | 422 e link sem mudança |

Validação, em `backend/`:

```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

---

## 5. Publicação e rollback

1. Aplicar a migration.
2. Publicar a API. O frontend antigo ignora o campo novo.
3. Publicar o frontend.

Voltar só o frontend é seguro para o funcionamento, mas **os links bloqueados voltam a mostrar os botões**, porque o bloqueio é aplicado na página. O mesmo vale ao voltar a API. A coluna pode ficar no banco sem prejuízo; não executar o `Down` em produção, pois apagaria as escolhas dos donos.

---

## 6. Riscos

| Risco | Mitigação |
|---|---|
| Bloqueio gravado como permitido por causa do padrão do banco | Sentinela, BE-T13 e conferência no PostgreSQL |
| Campo esquecido em uma das cópias do cache | BE-T07 |
| Escolha antiga herdada na linha reaproveitada | BE-T14 |
| Perfil republicado sem o dono pedir | BE-T15 |
| Outra instância da API servir valor antigo | Limite aceito: até 5 minutos, o tempo do cache |
