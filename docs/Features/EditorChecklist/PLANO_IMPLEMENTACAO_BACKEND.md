# Plano de Implementação — Backend (.NET 10 + EF Core 9 + FluentValidation)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Data:** 16/12/2026 · **Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (`EC-D01` a `EC-D20`)  
**Caminhos relativos a:** `backend/Core/KinkConsentManager.Core/` (salvo quando indicado `backend/APIs/KinkConsentManager.API/` ou `*.Tests/`).

---

## 1. Princípios Técnicos do Backend

1. **Conformidade integral com `SmartCoreHub.Core.SDK`:** reutilizar `LongEntityBase`, `IApplicationDispatcher` (CQRS MediatR), `ServiceResponse<T>`, `KinkConsentManagerGenericRepository` e `ValidationMessageService`.
2. **Enums numéricos congelados (base 0):** todos os enums usam `short` ou `int` começando em `0`, sem nunca reutilizar valores. Comparações em C# sempre explícitas (Regra do `0`).
3. **FluentValidation como barreira soberana:**
   - Tamanho máximo de pergunta (`100`) e opção (`100`) validado via `ChecklistTemplatePayloadValidator`.
   - Limite de checklists `UserCustom` por plano (`Free = 1`, `Paid = 3`) validado via `ChecklistTemplatePlanLimitValidator`, espelhando o padrão já existente em `ChecklistPlanLimitValidator`.
   - Mensagens localizadas via `IValidationMessageService` com arquivos `.resx` em `en-US` (invariante), `pt-BR` e `es-ES`.
4. **Segurança e Privacidade:**
   - Endpoints do editor exigem `[Authorize]` (`Bearer`); endpoints do `/manager` exigem `[Authorize(Policy = "AdminOnly")]`.
   - `AccountKind` e `PlanTier` vêm da entidade `UserKink` no banco para decisões críticas de cota/autorização e são emitidos como claims não-PII (`account_kind`, `plan_tier`) no JWT.
   - Zero logging de payloads de usuários em `SensitiveDataRedactionEnricher` / `EnableSensitiveDataLogging(false)`.
5. **Governança LGPD (`R-GOV-ACCOUNT-DELETION`):** exclusão definitiva da conta limpa `ChecklistTemplates` do usuário de forma segura.

---

## 2. Alterações de Autenticação, Claims e Permissões (Etapa 01)

### 2.1 Claims no JWT e DTO do Usuário

- **`Service/Security/JwtTokenService.cs`:**
  - Em `GenerateAccessToken(UserKink user)`, adicionar:
    - `new Claim("account_kind", ((short)user.AccountKind).ToString(CultureInfo.InvariantCulture))`
    - `new Claim("plan_tier", ((short)user.PlanTier).ToString(CultureInfo.InvariantCulture))`
    - Se `user.AccountKind == AccountKind.Admin`, opcionalmente adicionar também `new Claim(ClaimTypes.Role, nameof(AccountKind.Admin))` para compatibilidade com infraestrutura ASP.NET Core.
- **`Domain/DTOs/Authentication/UserKinkDto.cs`:**
  - Adicionar propriedades `init`:
    ```csharp
    public AccountKind AccountKind { get; init; } = AccountKind.General;
    public PlanTier PlanTier { get; init; } = PlanTier.Free;
    ```
- **`Service/Mappings/KinkConsentManagerMapperlyMapper.cs`:**
  - Garantir que `MapToUserKinkDto(UserKink source)` mapeie `AccountKind` e `PlanTier` (Mapperly fará o mapeamento automático por nome igual — validar nos testes unitários).

### 2.2 Política `AdminOnly`

- **`Service/API/DI/AuthenticationExtensions.cs`:**
  - Criar constante pública `public const string AdminOnlyPolicyName = "AdminOnly";`.
  - Registrar política de autorização:
    ```csharp
    services.AddAuthorizationBuilder()
        .AddPolicy(AdminOnlyPolicyName, policy =>
            policy.RequireAuthenticatedUser()
                  .RequireClaim("account_kind", ((short)AccountKind.Admin).ToString(CultureInfo.InvariantCulture)));
    ```
  - Além da claim no JWT, o handler administrativo pode validar no banco (`user.AccountKind == AccountKind.Admin`) para proteção contra revogação de privilégio antes da expiração do JWT.

---

## 3. Modelo de Dados, Enums, Entidades e Migration (Etapa 02)

### 3.1 Novos Enumeradores (`Domain/Enums/`)

- **`ChecklistTemplateType.cs`:**
  ```csharp
  public enum ChecklistTemplateType : short
  {
      BaseTemplate = 0,
      UserCustom = 1,
      PracticeTemplate = 2,
      UserSuggested = 3
  }
  ```
- **`ChecklistTemplateStatus.cs`:**
  ```csharp
  public enum ChecklistTemplateStatus : short
  {
      Draft = 0,
      Published = 1,
      PendingApproval = 2,
      Approved = 3,
      Rejected = 4,
      Archived = 5
  }
  ```
- **`ChecklistCategoryType.cs`:**
  ```csharp
  public enum ChecklistCategoryType : short
  {
      General = 0,
      ShibariRopePlay = 1,
      ImpactPlay = 2,
      DominanceSubmission = 3,
      SensoryPlay = 4,
      RoleplayPetPlay = 5,
      Fetish = 6,
      AftercareSafety = 7,
      Other = 8
  }
  ```

### 3.2 Entidade `ChecklistTemplate` (`Domain/Entities/ChecklistTemplate.cs`)

Herda `LongEntityBase` (fornece `Id`, `CreatedAt`, `UpdatedAt`, `IsActive`, etc.):

| Propriedade | Tipo C# | Coluna PostgreSQL (`kink_consent`) | Descrição |
|---|---|---|---|
| `PublicId` | `Guid` | `uuid`, único | Identificador público estável para URLs/APIs e referências |
| `Code` | `string` | `varchar(80)`, único opcional | Código amigável (ex.: `"base-general-v3"`, `"practice-shibari-v1"`) |
| `Type` | `ChecklistTemplateType` | `smallint` | `BaseTemplate`, `UserCustom`, `PracticeTemplate`, `UserSuggested` |
| `Status` | `ChecklistTemplateStatus` | `smallint` | `Draft`, `Published`, `PendingApproval`, `Approved`, `Rejected`, `Archived` |
| `Category` | `ChecklistCategoryType` | `smallint` | Categoria da prática (`General = 0`, `ShibariRopePlay = 1`, etc.) |
| `SchemaVersion` | `string` | `varchar(20)` | `"3.0"` |
| `DefaultLanguage` | `string` | `varchar(10)` | Ex.: `"pt-BR"`, `"en-US"`, `"es-ES"` |
| `SupportedLanguagesJson` | `string` | `jsonb` | Array JSON `["pt-BR","en-US","es-ES"]` |
| `Title` | `string` | `varchar(100)` | Título resumido para listagens/busca |
| `Description` | `string?` | `varchar(500)` | Descrição do modelo |
| `SchemaJson` | `string` | `jsonb` | Estrutura completa do checklist no formato exato de `checklist-v1.json` 3.0 |
| `TranslationsJson` | `string` | `jsonb` | Pacote de traduções `{ defaultLanguage, supportedLanguages, translations: { ... } }` |
| `OwnerUserKinkId` | `long?` | `bigint` (FK `UserKink.Id`) | `null` para modelos oficiais seedados/admin; preenchido para `UserCustom` e `UserSuggested` |
| `SourceTemplateId` | `long?` | `bigint` (self-FK opcional) | Template de origem quando clonado ou promovido |
| `ReviewedByUserKinkId` | `long?` | `bigint` (FK `UserKink.Id`) | Admin que aprovou/rejeitou sugestão |
| `ReviewedAtUtc` | `DateTime?` | `timestamptz` | Data/hora da moderação |
| `ReviewNotes` | `string?` | `varchar(500)` | Justificativa/feedback em aprovações ou rejeições |
| `QuestionCount` | `int` | `integer` | Contagem materializada de perguntas para listagem rápida sem desserializar `SchemaJson` |
| `GroupCount` | `int` | `integer` | Contagem materializada de grupos |
| `Version` | `int` | `integer` (`IsConcurrencyToken()`) | Controle de concorrência otimista |

### 3.3 Atualização em `UserKinkCheclist` e `UserKink`

- Em `Domain/Entities/UserKinkCheclist.cs`:
  - Adicionar `public long? ChecklistTemplateId { get; set; }` + propriedade de navegação `public virtual ChecklistTemplate? ChecklistTemplate { get; set; }`.
  - Quando `null`, o checklist de respostas usa o template base oficial (`Type == BaseTemplate && Status == Published`).
- Em `Domain/Entities/UserKink.cs`:
  - Adicionar `public virtual ICollection<ChecklistTemplate> ChecklistTemplates { get; set; } = new List<ChecklistTemplate>();`.

### 3.4 Configuração EF Core, Índices e Seed (`Infrastructure/Data/`)

- **`Infrastructure/Data/Configurations/ChecklistTemplateConfiguration.cs`:**
  - Tabela `ChecklistTemplates` no schema `kink_consent`.
  - Índices:
    - `IX_ChecklistTemplates_PublicId` (único)
    - `IX_ChecklistTemplates_Type_Status_Category` (listagem pública/admin)
    - `IX_ChecklistTemplates_OwnerUserKinkId_Type_IsActive` (listagem e contagem de cota por usuário)
  - Relacionamentos:
    - `OwnerUserKink` com `OnDelete(DeleteBehavior.Cascade)` (ou tratamento explícito no `HardDeleteWithCascadeAsync` — ver §3.5).
    - `SourceTemplate` com `OnDelete(DeleteBehavior.SetNull)`.
    - `ReviewedByUserKink` com `OnDelete(DeleteBehavior.SetNull)`.
- **`UserKinkCheclistConfiguration`:**
  - `ChecklistTemplate` com `OnDelete(DeleteBehavior.SetNull)`.
- **Seed Idempotente (`Infrastructure/DataSeed/ChecklistTemplateSeeder.cs`):**
  - Lê `Infrastructure/Schemas/checklist-v1.json` (`3.0`) e gera o registro oficial `BaseTemplate` (`Id` determinístico ou lookup por `Code = "base-general-v3"`), `Type = BaseTemplate (0)`, `Status = Published (1)`, `Category = General (0)`.
  - Popula `TranslationsJson` inicial para `pt-BR`, `en-US` e `es-ES` (ou referencia chaves base `languageStringKey` + textos embutidos sincronizados por script/teste de paridade).
  - **Importante:** usar abordagem compatível com PostgreSQL migrations (seed via `HasData` com JSON determinístico ou inicializador idempotente no startup via `IHostedService`/migration runner, garantindo que testes InMemory e PostgreSQL real fiquem consistentes). *Recomendação:* `ChecklistTemplateSeedInitializer` idempotente na inicialização + `HasData` apenas se estático pequeno, ou seed em startup/CLI + helper reutilizável nos testes para não inflar snapshots de migration do EF Core com JSON gigante.*
- **Exclusão de Conta (`R-GOV-ACCOUNT-DELETION`):**
  - Em `UserKinkRepository.HardDeleteWithCascadeAsync`:
    - Excluir todos os `ChecklistTemplate` onde `OwnerUserKinkId == userId` e (`Type == UserCustom` ou `Status != Published` / `Type == UserSuggested && Status != Approved`).
    - Se houver `ChecklistTemplate` já aprovado/publicado (`BaseTemplate` ou `PracticeTemplate`) cujo `OwnerUserKinkId` ou `ReviewedByUserKinkId` apontava para o usuário excluído, definir `OwnerUserKinkId = null` / `ReviewedByUserKinkId = null` para preservar o catálogo público sem manter vínculo com a conta excluída.
    - Para qualquer `UserKinkCheclist` do usuário que referencie o template, garantir remoção antes/junto.

### 3.5 `DatabaseChecklistCatalogProvider` (`Infrastructure/Schemas/Providers/`)

- Implementar `DatabaseChecklistCatalogProvider : IChecklistCatalogProvider` (`Kind = "database"`).
- Atualizar `ChecklistCatalogRequest` com `long? TemplateId = null` ou `Guid? TemplatePublicId = null`.
- Quando `ChecklistCatalog:Source` for `"database"`, carrega o `BaseTemplate` publicado do banco; em caso de falha ou banco vazio antes do seed, mantém fallback seguro para `EmbeddedChecklistCatalogProvider`.

---

## 4. Opções, Validadores FluentValidation e Serviços de Domínio (Etapa 03)

### 4.1 `ChecklistEditorOptions` (`Domain/Options/ChecklistEditorOptions.cs`)

Seção `"ChecklistEditor"` no `appsettings.json`:

```csharp
public sealed class ChecklistEditorOptions
{
    public const string SectionName = "ChecklistEditor";

    public int MaxTemplateTitleLength { get; set; } = 100;
    public int MaxGroupTitleLength { get; set; } = 100;
    public int MaxQuestionTextLength { get; set; } = 100;
    public int MaxOptionTextLength { get; set; } = 100;
    public int MaxQuestionHelpLength { get; set; } = 300;
    public int MaxGroupDescriptionLength { get; set; } = 250;

    public int FreePlanMaxCustomChecklists { get; set; } = 1;
    public int PaidPlanMaxCustomChecklists { get; set; } = 3;

    public int MaxGroupsPerTemplate { get; set; } = 30;
    public int MaxQuestionsPerTemplate { get; set; } = 250;
    public int MaxOptionsPerQuestion { get; set; } = 30;
}
```

### 4.2 Validadores FluentValidation (`Domain/Validators/Checklists/`)

1. **`ChecklistTemplatePlanLimitValidator`:**
   - Input: `ChecklistTemplatePlanLimitValidationInput(AccountKind AccountKind, PlanTier PlanTier, int ActiveCustomCount, int MaxAllowedForPlan)`.
   - Regras:
     - Se `AccountKind == AccountKind.Admin` e a operação for em `BaseTemplate`/`PracticeTemplate`: não aplica cota de usuário.
     - Para criação de `UserCustom`: exige `ActiveCustomCount < MaxAllowedForPlan`, onde `MaxAllowedForPlan` é resolvido pelo `ChecklistTemplatePlanLimitService` (`Free = 1`, `Paid = 3`).
     - Código de erro: `"KinkConsentManager.Domain.ChecklistTemplatePlanLimitValidator.PlanLimitReached"` e chave `ChecklistEditor.PlanLimitReached`.
2. **`UpsertChecklistTemplateRequestValidator`:**
   - Valida `Title` (obrigatório, `<= MaxTemplateTitleLength` = 100), `Category` (`IsInEnum()`), `DefaultLanguage` (cultura suportada `pt-BR`/`en-US`/`es-ES`), `SupportedLanguages` (não vazio, contém `DefaultLanguage`).
   - Valida `Scales`: 6 níveis (`0..5`), cores `color` e `contrastColor` no regex `^#[0-9A-Fa-f]{6}$`.
   - Valida `Groups` (mínimo 1 grupo para publicar; cada grupo tem `groupUid` padrão `^group_<uuid>$`, `id` legado não vazio, `order >= 1` único, título no idioma padrão `<= MaxGroupTitleLength`).
   - Valida cada `Item` (pergunta):
     - `questionUid` padrão `^question_<uuid>$`, `groupUid` corresponde ao grupo pai, `type` em `ChecklistQuestionType`, `order >= 1` único no grupo.
     - Texto da pergunta em todos os idiomas declarados em `SupportedLanguages`: obrigatório no idioma padrão e **`<= MaxQuestionTextLength` (100 caracteres)**.
     - Se `type` for `SingleChoice (0)` ou `MultipleChoice (1)`: exige ao menos 1 opção (quando `allowOtherOption == false`) ou 0+ com `allowOtherOption == true`; máximo `MaxOptionsPerQuestion`.
   - Valida cada `Option`:
     - `optionUid` padrão `^option_<uuid>$`, `questionUid` corresponde à pergunta pai, `order >= 1` único na pergunta.
     - Texto da opção em cada idioma suportado: **`<= MaxOptionTextLength` (100 caracteres)**.
3. **`ModerateChecklistSuggestionRequestValidator`:**
   - Valida decisão (`Approved` ou `Rejected`), `TargetType` (se aprovado: `PracticeTemplate` ou `BaseTemplate`), `Category` (`IsInEnum()`), `ReviewNotes` (`<= 500`, obrigatório quando `Rejected`).

### 4.3 Localização (`.resx`)

Adicionar chaves em `ValidationMessages.{resx, pt-BR.resx, es-ES.resx}` e `ChecklistMessages.{resx, pt-BR.resx, es-ES.resx}`:
- `Validation.ChecklistTemplate.QuestionTextTooLong`
- `Validation.ChecklistTemplate.OptionTextTooLong`
- `Validation.ChecklistTemplate.TitleRequired` / `TitleTooLong`
- `Validation.ChecklistTemplate.InvalidScaleColor`
- `Validation.ChecklistTemplate.InvalidUidFormat`
- `Validation.ChecklistTemplate.DuplicateUid`
- `ChecklistEditor.PlanLimitReached`
- `ChecklistEditor.TemplateNotFound`
- `ChecklistEditor.TemplateReadOnly`
- `ChecklistEditor.SuggestionSubmitted`
- `ChecklistEditor.SuggestionApproved`
- `ChecklistEditor.SuggestionRejected`

### 4.4 `LegacyIdGeneratorService` e `ChecklistTemplateService`

- Mesmo que o frontend já gere os UIDs e `legacyId` minificado na edição, o backend disponibiliza `LegacyIdGenerator` (mesma regra de normalização ASCII + prefixo + truncamento + deduplicação) para normalizar/garantir unicidade quando um `id` vier vazio ou precisar de sanitização no servidor, e valida a integridade estrutural via `ChecklistTemplateSchemaValidator`.
- Regras de clonagem no backend (`CloneTemplateAsync`):
  - Valida cota `Free = 1` / `Paid = 3` via `ChecklistTemplatePlanLimitValidator`.
  - Copia `SchemaJson`, `TranslationsJson` e `Scales` do template origem (`BaseTemplate` ou `PracticeTemplate` com `Status == Published`).
  - Preserva todos os `groupUid`, `questionUid`, `optionUid`, `id` (`legacyId`) e `origin = Base (0)` dos itens herdados (`EC-D09`).
  - Define `Type = UserCustom`, `Status = Draft` (ou `Published` pessoal), `OwnerUserKinkId = currentUserId`, `SourceTemplateId = source.Id`.

---

## 5. Controllers, CQRS e Contratos de API (Etapa 04)

### 5.1 Endpoints do Usuário Autenticado (`[Authorize]`) — `ChecklistTemplatesController`

Rota base: `api/v1/checklist-templates`

| Verbo / Rota | Ação | Resposta |
|---|---|---|
| `GET /api/v1/checklist-templates/library` | Lista modelos oficiais publicados (`BaseTemplate` e `PracticeTemplate`) com filtro opcional `?category=` e `?search=` | `200` `IReadOnlyList<ChecklistTemplateSummaryDto>` |
| `GET /api/v1/checklist-templates/mine` | Lista `UserCustom` e `UserSuggested` do usuário autenticado + metadados de cota (`Quota: { Used, Max, PlanTier }`) | `200` `MyChecklistTemplatesResponseDto` |
| `GET /api/v1/checklist-templates/{publicId:guid}` | Carrega template completo (`SchemaJson` + `TranslationsJson`). Permite se for modelo oficial `Published` ou se `OwnerUserKinkId == userId` | `200` `ChecklistTemplateDetailDto` / `404` |
| `POST /api/v1/checklist-templates` | Cria novo `UserCustom` do zero (verifica cota via FluentValidation + valida payload 100 chars) | `201` `ChecklistTemplateDetailDto` / `400` / `409` |
| `POST /api/v1/checklist-templates/{publicId:guid}/clone` | Clona um modelo oficial publicado para um novo `UserCustom` (verifica cota via FluentValidation) | `201` `ChecklistTemplateDetailDto` / `400` / `404` / `409` |
| `PUT /api/v1/checklist-templates/{publicId:guid}` | Atualiza `UserCustom` do próprio usuário (concurrency token `Version` + FluentValidation 100 chars) | `200` `ChecklistTemplateDetailDto` / `400` / `403` / `404` / `409` |
| `DELETE /api/v1/checklist-templates/{publicId:guid}` | Exclui `UserCustom` do próprio usuário (libera vaga na cota) | `200` / `403` / `404` |
| `POST /api/v1/checklist-templates/{publicId:guid}/suggest` | Envia cópia/submissão como `UserSuggested` (`PendingApproval`) para aprovação administrativa | `201` `ChecklistTemplateSummaryDto` / `400` / `404` |

### 5.2 Endpoints Administrativos (`[Authorize(Policy = "AdminOnly")]`) — `AdminChecklistTemplatesController`

Rota base: `api/v1/admin/checklist-templates`

| Verbo / Rota | Ação | Resposta |
|---|---|---|
| `GET /api/v1/admin/checklist-templates` | Lista paginada/filtrada para `/manager` (`?type=`, `?category=`, `?status=`, `?search=`, `?page=`, `?pageSize=`) | `200` `PagedChecklistTemplatesDto` |
| `GET /api/v1/admin/checklist-templates/{publicId:guid}` | Detalhe completo de qualquer `BaseTemplate`, `PracticeTemplate` ou `UserSuggested` | `200` `ChecklistTemplateDetailDto` / `404` |
| `POST /api/v1/admin/checklist-templates` | Cria novo `BaseTemplate` ou `PracticeTemplate` oficial | `201` `ChecklistTemplateDetailDto` / `400` / `403` |
| `PUT /api/v1/admin/checklist-templates/{publicId:guid}` | Edita `BaseTemplate` ou `PracticeTemplate` (ou ajusta antes de aprovar) | `200` `ChecklistTemplateDetailDto` / `400` / `403` / `404` / `409` |
| `PATCH /api/v1/admin/checklist-templates/{publicId:guid}/status` | Publica (`Published`), volta para rascunho (`Draft`) ou arquiva (`Archived`) modelo oficial | `200` `ChecklistTemplateSummaryDto` |
| `POST /api/v1/admin/checklist-templates/{publicId:guid}/moderate` | Aprova (`Approved` -> cria/publica `PracticeTemplate` ou `BaseTemplate`) ou rejeita (`Rejected` + `ReviewNotes`) um `UserSuggested` | `200` `ChecklistTemplateDetailDto` |
| `DELETE /api/v1/admin/checklist-templates/{publicId:guid}` | Exclui rascunho administrativo (impede exclusão de `BaseTemplate` publicado único para não quebrar o sistema) | `200` / `400` / `404` |

### 5.3 Integração com `ChecklistsController` Existente

- Estender `StartNewUserKinkChecklistRequestDto` com `Guid? TemplatePublicId = null` (opcional).
- Quando informado, `UserKinkChecklistService.StartNewAsync` resolve o template (validando acesso: publicado oficial ou `UserCustom` do usuário), grava `ChecklistTemplateId` em `UserKinkCheclist` e usa o schema daquele template para cálculo de completude (`ChecklistCompletionService`) e validação de respostas (`ChecklistAnswersDocument`).

---

## 6. Estratégia de Testes NUnit (Backend)

- **Unitários (`Core.Tests`):**
  - `JwtTokenServiceTests`: emissão de `account_kind` e `plan_tier`.
  - `ChecklistTemplatePlanLimitValidatorTests`: `Free` (0/1 permite, 1/1 bloqueia), `Paid` (2/3 permite, 3/3 bloqueia), `Admin` em template oficial.
  - `UpsertChecklistTemplateRequestValidatorTests`: limite exato de 100 vs 101 chars em pergunta e opção, cor hex inválida, UID inválido, enum `0` válido.
  - `LegacyIdGeneratorTests`: acentos, caracteres especiais, truncamento, prefixos `grp_`/`item_`/`opt_`, deduplicação.
  - `ChecklistTemplateServiceTests`: clone preservando `legacyId` e UIDs, isolamento entre usuários (`UserA` não lê `UserCustom` de `UserB`), fluxo `UserSuggested` -> `Approved`/`Rejected`.
  - `UserKinkRepositoryTests`: `HardDeleteWithCascadeAsync` removendo `UserCustom` e preservando/desvinculando modelos oficiais publicados (`R-GOV-ACCOUNT-DELETION`).
- **Integração/API (`API.Tests`):**
  - `AdminChecklistTemplatesControllerTests`: `401` sem token, `403` para `AccountKind.General`, `200`/`201` para `AccountKind.Admin`.
  - `ChecklistTemplatesControllerTests`: fluxo completo library -> clone -> edit -> quota 409 -> suggest.
