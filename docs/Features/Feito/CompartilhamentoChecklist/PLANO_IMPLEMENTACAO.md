# Plano de Implementação — Compartilhamento do Checklist Completo (Somente Leitura)

**Projeto:** KinkConsentManager  
**Documento:** Plano Técnico Full-Stack — Arquitetura em Ondas, Propriedade de Arquivos e Especificação de Testes  
**Versão:** 1.0  
**Data:** 28 de Novembro de 2026  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  

---

## 1. Diretrizes Arquiteturais e Regras Inegociáveis

1. **Isolamento Estrito da Regra de Completude no Backend (Service + FluentValidation):**
   - A validação de que **todas as questões do checklist foram preenchidas** é isolada em um serviço próprio (`IChecklistCompletionService` / `ChecklistCompletionService`), desacoplado do `UserKinkChecklistService`;
   - `ChecklistCompletionService` carrega a estrutura oficial da versão do schema via `IChecklistSchemaCatalog` (recurso embutido `checklist-v1.json`) e invoca o validador **`ChecklistCompletionValidator`** (`AbstractValidator<ChecklistCompletionValidationInput>` via **FluentValidation**);
   - Todos os validadores injetam `IValidationMessageService` com avaliação dinâmica por idioma (`.WithMessage(_ => ...)`), `.WithErrorCode(...)` e `.WithMessageKey(...)`.
2. **Reaproveitamento Integral do `SmartCoreHub.Core.SDK` e Separação Público vs. Privado:**
   - Endpoints autenticados permanecem em `ChecklistsController` (`[Authorize]`, extração estrita via `UserClaimsHelper.TryGetUserId(User)`);
   - Endpoint público de consulta por token GUID reside em controller dedicado **`SharedChecklistsController`** (`[AllowAnonymous]`, `[Route("api/v1/shared-checklists")]`), retornando DTO **Zero-PII** (`SharedChecklistPublicDto`) encapsulado em `ServiceResponse<T>` e despachado via `IApplicationDispatcher` (MediatR/CQRS);
   - A URL da UI **nunca** é concatenada no backend: a API devolve exclusivamente `ShareToken` (`Guid`).
3. **Modularidade 4+1 e Reaproveitamento Visual/Exportação no Frontend (Angular 22):**
   - Todos os novos componentes seguem estritamente a **Regra dos 4+1 Arquivos** (`.ts`, `.html`, `.scss`, `.spec.ts`, `index.ts`), `standalone: true`, `ChangeDetectionStrategy.OnPush`, `strict: true` (zero `any`) e **zero template inline**;
   - A exibição pública somente leitura reutiliza **`FullGridPreviewComponent`** (`layout: 'modern' | 'classic'`) e **`ExportActionsToolbarComponent`** (com novo input opcional `showBackButton = input<boolean>(true)` setado como `false`) + os mesmos serviços de exportação (**PNG**, **PDF**, **XLSX**, **Imprimir** e **CSV**), sem duplicar lógica de renderização nem de exportação;
   - `SharedChecklistPageComponent` opera com estado isolado: **não** injeta `ChecklistAutosaveService` nem `ChecklistStateService`, **não** grava em `localStorage`, **não** chama endpoints de salvamento on-line e **não** exibe `ExportBackupRestoreComponent` (sem Backup/Restore JSON nem controles de salvar);
   - **Zero strings hardcoded:** 100% dos textos, tooltips (`[attr.title]`), `aria-label` e feedbacks passam por `assets/i18n/{pt-BR,en-US}.json` com `npm.cmd run check:i18n` zerado.
4. **Governança (`R-GOV-GIT` & Privacidade LGPD):**
   - Proibido executar `git commit`, `git push`, criar/trocar branch ou abrir PR automaticamente;
   - Nunca gravar `AnswersJson` nem `ShareToken` completo em logs do Serilog ou telemetria Application Insights.

---

## 2. Topologia de Execução Paralela em Ondas

```mermaid
flowchart TD
    W0["Onda 0: Contratos, Enums, Schema Embutido & Localização\n(Enum/DTOs C#, MessageKeys/.resx, Embedded checklist-v1.json, TS models, i18n JSON)"]

    W0 --> B1["Onda 1A — Backend Dados & Completude Isolada\n(Entidade, Configuration, Migration EF Core, SchemaCatalog, ChecklistCompletionValidator, ChecklistCompletionService)"]
    W0 --> F1["Onda 2A — Frontend Infra & Rotas\n(APP_ROUTE_*, authInterceptor público, ChecklistCloudApiService + SharedChecklistApiService)"]

    B1 --> B2["Onda 1B — Backend Share Service, CQRS, Controllers & Tests\n(UserKinkChecklistService, ChecklistsController/share, SharedChecklistsController, Unit + Integration Tests)"]
    F1 --> F2["Onda 2B — Frontend UI Compartilhamento & Página Pública\n(ChecklistAutosaveService status, ExportSharePanelComponent 4+1, ExportPageComponent, SharedChecklistPageComponent 4+1)"]

    B2 --> W3["Onda 3: Integração E2E, Migration Supabase, Prettier, tsc, check:i18n, Jest, dotnet test"]
    F2 --> W3
```

### Matriz de Propriedade Exclusiva de Arquivos

| Onda / Trilha | Arquivos Criados ou Alterados | Verificação Independente |
| :--- | :--- | :--- |
| **Onda 0 (Contratos & i18n)** | `backend/Core/KinkConsentManager.Core/Domain/Enums/ChecklistCompletionStatus.cs`<br>`backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`<br>`backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/ChecklistCompletionModels.cs`<br>`backend/Core/KinkConsentManager.Core/Domain/Localization/MessageKeys/{ChecklistMessageKeys,ValidationMessageKeys}.cs`<br>`backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/{ChecklistMessages,ValidationMessages}*.resx`<br>`backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/checklist-v1.json` *(EmbeddedResource)*<br>`frontend/src/app/core/models/cloud-checklist.model.ts` + `index.ts`<br>`frontend/src/assets/i18n/{pt-BR,en-US}.json` | `dotnet build` + `npm.cmd run check:i18n` |
| **Onda 1A (Backend Dados & Completude)** | `Domain/Entities/UserKinkCheclist.cs`<br>`Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs`<br>`Infrastructure/Migrations/*_AddChecklistCompletionAndShare.cs`<br>`Domain/Interfaces/Repositories/IUserKinkChecklistRepository.cs` + `Infrastructure/Repositories/UserKinkChecklistRepository.cs`<br>`Domain/Interfaces/Services/{IChecklistSchemaCatalog,IChecklistCompletionService}.cs`<br>`Infrastructure/Schemas/EmbeddedChecklistSchemaCatalog.cs`<br>`Domain/Validators/Checklists/ChecklistCompletionValidator.cs`<br>`Service/Services/ChecklistCompletionService.cs` | `dotnet test backend/Core/KinkConsentManager.Core.Tests --filter "Completion\|Schema"` |
| **Onda 1B (Backend Share, CQRS & API)** | `Domain/Interfaces/Services/IUserKinkChecklistService.cs`<br>`Service/Services/UserKinkChecklistService.cs`<br>`Service/Mappings/AutoMapperProfile.cs`<br>`Service/Cqrs/Checklists/Commands/{GenerateChecklistShareCommand,RevokeChecklistShareCommand}.cs`<br>`Service/Cqrs/Checklists/Queries/GetSharedChecklistByTokenQuery.cs`<br>`Service/API/DI/WebApplicationBuilderServicesConfigure.cs`<br>`backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs`<br>`backend/APIs/KinkConsentManager.API/Controllers/V1/SharedChecklistsController.cs`<br>`Core.Tests/...` & `API.Tests/...` | `dotnet test backend/KinkConsentManager.sln` |
| **Onda 2A (Frontend Rotas & API)** | `frontend/src/app/core/routes/app-routes.config.ts`<br>`frontend/src/app/core/interceptors/auth.interceptor.ts` + `.spec.ts`<br>`frontend/src/app/core/services/checklist-cloud-api.service.ts` + `.spec.ts`<br>`frontend/src/app/core/services/shared-checklist-api.service.ts` + `.spec.ts` + `index.ts` | `npx.cmd jest src/app/core/interceptors src/app/core/services/checklist-cloud-api src/app/core/services/shared-checklist-api` |
| **Onda 2B (Frontend Autosave & UI)** | `frontend/src/app/core/services/checklist-autosave.service.ts` + `.spec.ts`<br>`frontend/src/app/features/export/components/export-actions-toolbar/*` *(input opcional `showBackButton`)*<br>`frontend/src/app/features/export/components/export-share-panel/*` *(4+1)*<br>`frontend/src/app/features/export/pages/export-page/*`<br>`frontend/src/app/features/checklist/pages/shared-checklist-page/*` *(4+1 com exportação PNG/PDF/XLSX/Print/CSV e sem salvamento)*<br>`frontend/src/app/features/checklist/checklist.routes.ts` | `npm.cmd run test:ci` + `tsc` + `check:i18n` |
| **Onda 3 (Integração & QA)** | Verificação conjunta Backend `.sln` + Frontend SPA + `dotnet ef database update` no Supabase | `dotnet test`, `npm.cmd run test:ci`, `npm.cmd run build:prod` |

---

## 3. Especificação Técnica Detalhada por Onda

### 3.1. Onda 0 — Contratos, Schema Embutido e Localização

1. **Enum & DTOs C#:**
   - Criar `ChecklistCompletionStatus` (`InProgress = 0`, `Completed = 1`).
   - Evoluir `UserKinkChecklistDto` incluindo `Status`, `IsComplete`, `CompletedAtUtc`, `IsShareEnabled`, `ShareToken`, `SharedAtUtc`.
   - Criar `GenerateChecklistShareRequestDto`, `ChecklistShareDto`, `SharedChecklistPublicDto` e modelos internos de completude (`ChecklistCompletionValidationInput`, `ChecklistCompletionResult`, `ChecklistSchemaDefinition`, `ChecklistSchemaItemDefinition`).
2. **Schema Embutido no Backend (`Infrastructure/Schemas/checklist-v1.json`):**
   - Declarar `<EmbeddedResource Include="Infrastructure\Schemas\checklist-v1.json" />` em `KinkConsentManager.Core.csproj` (espelhando `frontend/src/assets/schemas/checklist-v1.json`);
   - Criar teste unitário de paridade estrutural (`ChecklistSchemaParityTests`) validando que os 51 itens, tipos e 6 escalas batem exatamente com o arquivo do frontend quando presente no repositório.
3. **Mensagens `.resx` & i18n Frontend:**
   - Adicionar novas constantes em `ChecklistMessageKeys` e `ValidationMessageKeys` + entradas `en-US` e `pt-BR` nos `.resx`;
   - Adicionar chaves em `frontend/src/assets/i18n/{pt-BR,en-US}.json` (Seção 4).

---

### 3.2. Onda 1 — Backend (.NET 10 + FluentValidation + Supabase EF Core 9)

1. **Entidade `UserKinkCheclist` & Migration EF Core:**
   - Novas propriedades em `UserKinkCheclist.cs`:
     - `public ChecklistCompletionStatus Status { get; set; } = ChecklistCompletionStatus.InProgress;`
     - `public DateTime? CompletedAtUtc { get; set; }`
     - `public bool IsShareEnabled { get; set; }`
     - `public Guid? ShareToken { get; set; }`
     - `public DateTime? SharedAtUtc { get; set; }`
   - Em `UserKinkCheclistConfiguration.cs`:
     - `Status` (`int`, required, default `0`);
     - `CompletedAtUtc` (nullable);
     - `IsShareEnabled` (`bool`, required, default `false`);
     - `ShareToken` (`uuid`, nullable) com índice único filtrado PostgreSQL:
       ```csharp
       entity.HasIndex(r => r.ShareToken)
           .IsUnique()
           .HasFilter("\"ShareToken\" IS NOT NULL")
           .HasDatabaseName("IX_UserKinkCheclists_ShareToken");
       ```
     - `SharedAtUtc` (nullable).
   - Gerar migration: `dotnet ef migrations add AddChecklistCompletionAndShare --project backend/Core/KinkConsentManager.Core --startup-project backend/APIs/KinkConsentManager.API --output-dir Infrastructure/Migrations`.
2. **Repositório (`IUserKinkChecklistRepository` / `UserKinkChecklistRepository`):**
   - Novo método:
     `Task<UserKinkCheclist?> GetByShareTokenAsync(Guid shareToken, CancellationToken cancellationToken = default)`
     executando `_dbSet.AsNoTracking().FirstOrDefaultAsync(c => c.ShareToken == shareToken && c.IsActive && c.IsShareEnabled && c.Status == ChecklistCompletionStatus.Completed, cancellationToken)`.
3. **Catálogo de Schema (`IChecklistSchemaCatalog` / `EmbeddedChecklistSchemaCatalog`):**
   - Registrado como `Singleton` em DI;
   - Carrega e faz cache em memória da definição de `checklist-v1.json` (mapeando `schemaVersion` → `scales` válidas e lista de `items` com `id` e `type`: `scale_matrix`, `single_choice`, `multiple_choice`, `restricted_text`).
4. **Validador de Completude (`ChecklistCompletionValidator` — FluentValidation):**
   - Localizado em `Domain/Validators/Checklists/ChecklistCompletionValidator.cs`;
   - Herda `AbstractValidator<ChecklistCompletionValidationInput>` e injeta `IValidationMessageService`;
   - Regras:
     1. `Schema` não nulo (caso `SchemaVersion` desconhecida → erro localizado `Validation.Checklist.UnsupportedSchema`);
     2. `AnswersRoot` é um `JsonElement` de tipo `Object`;
     3. Regra `Custom(...)` sobre a lista de `Schema.Items`: para cada item do schema, avalia a resposta correspondente em `AnswersRoot` aplicando exatamente a regra do tipo (`scale_matrix`, `single_choice`, `multiple_choice`, `restricted_text` + regra de `"other"` exigindo `otherText`). Para cada item ausente ou inválido, adiciona um `ValidationFailure(item.Id, localizedMessage)` com `ErrorCode = "KinkConsentManager.Domain.ChecklistCompletionValidator.QuestionUnanswered"` e `CustomState` contendo `MessageKey = ValidationMessageKeys.ChecklistQuestionUnanswered`.
5. **Serviço Isolado de Completude (`IChecklistCompletionService` / `ChecklistCompletionService`):**
   - Localizado em `Service/Services/ChecklistCompletionService.cs` (arquivo dedicado conforme requisito);
   - Injeta `IChecklistSchemaCatalog` e `IValidator<ChecklistCompletionValidationInput>`;
   - Método principal:
     ```csharp
     Task<ChecklistCompletionResult> EvaluateAsync(
         string schemaVersion,
         string plainAnswersJson,
         CancellationToken cancellationToken = default);
     ```
   - Faz o parse seguro de `plainAnswersJson` com `JsonDocument.Parse`, monta `ChecklistCompletionValidationInput`, chama `await _completionValidator.ValidateAsync(input, cancellationToken)` e retorna `ChecklistCompletionResult(IsComplete, TotalQuestions, AnsweredQuestions, MissingItemIds, ValidationFailures)`.
6. **Evolução de `UserKinkChecklistService`:**
   - Injeta `IChecklistCompletionService`;
   - Em `UpsertCurrentAsync`:
     - Antes de gravar, chama `var completion = await _completionService.EvaluateAsync(normalizedSchemaVersion, request.AnswersJson, cancellationToken);`
     - Se `completion.IsComplete`: `entity.Status = ChecklistCompletionStatus.Completed; entity.CompletedAtUtc ??= DateTime.UtcNow;`
     - Se `!completion.IsComplete`: `entity.Status = ChecklistCompletionStatus.InProgress; entity.CompletedAtUtc = null;`
   - Novos métodos em `IUserKinkChecklistService` / `UserKinkChecklistService`:
     - `GenerateShareTokenAsync(long userKinkId, GenerateChecklistShareRequestDto request, CancellationToken)`:
       - Busca checklist do usuário (`404` se inexistente);
       - Descriptografa `AnswersJson` e revalida via `_completionService.EvaluateAsync(...)` (garantia dupla no servidor);
       - Se `!completion.IsComplete`: sincroniza `Status = InProgress` se necessário e retorna `422 Unprocessable Entity` (`Checklist.IncompleteForShare`) com os erros localizados;
       - Se já possui `ShareToken.HasValue && IsShareEnabled && !request.Regenerate`: retorna o `ChecklistShareDto` atual;
       - Caso contrário: gera `existing.ShareToken = Guid.NewGuid()`, `existing.IsShareEnabled = true`, `existing.SharedAtUtc = DateTime.UtcNow`, persiste e retorna `200 OK` (`ChecklistShareDto`).
     - `RevokeShareTokenAsync(long userKinkId, CancellationToken)`:
       - Limpa `IsShareEnabled = false`, `ShareToken = null`, `SharedAtUtc = null` e retorna `200 OK` (`true`).
     - `GetSharedByTokenAsync(Guid shareToken, CancellationToken)`:
       - Se `shareToken == Guid.Empty` → `404 Not Found` (`Checklist.SharedNotFound`);
       - Consulta `_checklistRepository.GetByShareTokenAsync(shareToken, cancellationToken)`;
       - Se nulo → `404 Not Found` (`Checklist.SharedNotFound`);
       - Descriptografa `AnswersJson` via `_payloadProtector.Unprotect(...)` e retorna `200 OK` com `SharedChecklistPublicDto` (**Zero-PII**).
7. **CQRS & Controllers:**
   - `ChecklistsController` (`[Authorize]`, `api/v1/checklists`):
     - `POST /api/v1/checklists/current/share` → `GenerateChecklistShareCommand(userKinkId, request)`
     - `DELETE /api/v1/checklists/current/share` → `RevokeChecklistShareCommand(userKinkId)`
   - **`SharedChecklistsController`** (`[AllowAnonymous]`, `api/v1/shared-checklists`):
     - `GET /api/v1/shared-checklists/{token:guid}` → `GetSharedChecklistByTokenQuery(token)`
     - Sem `[Authorize]`, retornando `200 OK` (`ServiceResponse<SharedChecklistPublicDto>`) ou `404 Not Found` (`Checklist.SharedNotFound`).

#### Testes Obrigatórios do Backend
- `ChecklistSchemaParityTests`: verifica 51 itens, tipos e 6 escalas no schema embutido vs. `frontend/src/assets/schemas/checklist-v1.json`.
- `ChecklistCompletionValidatorTests`:
  - Todas as 51 questões respondidas → `IsValid == true`;
  - Falta 1 questão `scale_matrix` → `IsValid == false`, retorna `itemId` nas falhas;
  - `single_choice` com `"other"` sem `otherText` → `IsValid == false`; com `otherText` → válido;
  - `multiple_choice` apenas `"other"` sem `otherText` → `IsValid == false`; com outra opção regular → válido;
  - `restricted_text` apenas espaços → `IsValid == false`;
  - `SchemaVersion` desconhecida → erro localizado em `pt-BR` e `en-US`.
- `ChecklistCompletionServiceTests`: orquestração com `IChecklistSchemaCatalog` + `ChecklistCompletionValidator` e retorno de `ChecklistCompletionResult`.
- `UserKinkChecklistServiceTests` (expansão):
  - `UpsertCurrentAsync` com 50/51 → `Status = InProgress`, `CompletedAtUtc = null`;
  - `UpsertCurrentAsync` com 51/51 → `Status = Completed`, `CompletedAtUtc != null`;
  - `UpsertCurrentAsync` regredindo de 51/51 para 50/51 → `Status = InProgress`;
  - `GenerateShareTokenAsync` incompleto → `422`; completo → gera `Guid`; segunda chamada sem `Regenerate` → idempotente; com `Regenerate = true` → novo `Guid`;
  - `RevokeShareTokenAsync` → limpa `ShareToken` e `IsShareEnabled`;
  - `GetSharedByTokenAsync` → `200` com `AnswersJson` descriptografado e Zero-PII; `404` para token inexistente, revogado ou `InProgress`.
- `SharedChecklistsControllerTests` & `ChecklistsApiIntegrationTests` (`CustomWebApplicationFactory`):
  - Ciclo completo: `PUT` incompleto (`InProgress`) → `POST /share` (`422`) → `PUT` completo (`Completed`) → `POST /share` (`200`, `Guid`) → `GET /api/v1/shared-checklists/{token}` **sem header Authorization** (`200`, Zero-PII) → `POST /share` com `Regenerate=true` → `GET` token antigo (`404`) → `GET` token novo (`200`) → `DELETE /share` (`200`) → `GET` token novo (`404`).

---

### 3.3. Onda 2 — Frontend (Angular 22 Standalone + Signals)

1. **Rotas (`core/routes/app-routes.config.ts` + `features/checklist/checklist.routes.ts`):**
   - Adicionar:
     - `APP_ROUTE_SEGMENTS.checklistShared = 'shared'`
     - `APP_ROUTE_URLS.checklistShared = '/checklist/shared'`
     - `APP_ROUTE_TITLES.checklistShared = 'Checklist Compartilhado — Kink Consent Manager'`
   - Em `checklist.routes.ts`, registrar rota filha pública **sem guards**:
     ```typescript
     {
       path: `${APP_ROUTE_SEGMENTS.checklistShared}/:token`,
       title: APP_ROUTE_TITLES.checklistShared,
       loadComponent: () =>
         import('./pages/shared-checklist-page').then((m) => m.SharedChecklistPageComponent),
     }
     ```
2. **Atualização do `authInterceptor` (`core/interceptors/auth.interceptor.ts`):**
   - Adicionar `PUBLIC_SHARED_CHECKLIST_REGEX = /\/api\/v1\/shared-checklists\/[^/?#]+(?:\?|$)/i;` e tratá-lo como endpoint público (não envia `Authorization: Bearer`, não dispara refresh em 401).
3. **Serviços HTTP (`ChecklistCloudApiService` & `SharedChecklistApiService`):**
   - Em `ChecklistCloudApiService`:
     - `generateShareToken(regenerate = false): Observable<ChecklistShareDto>` (`POST /api/v1/checklists/current/share`);
     - `revokeShareToken(): Observable<boolean>` (`DELETE /api/v1/checklists/current/share`).
   - Novo `SharedChecklistApiService` (`core/services/shared-checklist-api.service.ts`):
     - `getSharedChecklist(token: string): Observable<SharedChecklistPublicDto>` (`GET /api/v1/shared-checklists/${encodeURIComponent(token)}`).
4. **Evolução de `ChecklistAutosaveService`:**
   - Novos sinais públicos somente leitura derivados da resposta do servidor (`CloudChecklistDto`):
     - `readonly isServerCompleted = signal<boolean>(false);`
     - `readonly isShareEnabled = signal<boolean>(false);`
     - `readonly shareToken = signal<string | null>(null);`
     - `readonly sharedAtUtc = signal<string | null>(null);`
     - `readonly canShareOnline = computed<boolean>(() => this.isOnlineMode() && this.isServerCompleted() && !this.hasUnsavedChanges() && !this.isSaving());`
   - Atualizar esses sinais em `restoreFromAutosave()`, `saveOnline()`, `clearAutosave()`, `handleLogoutCleanup()` e após gerar/revogar token.
5. **Componente Dumb 4+1 `ExportSharePanelComponent` (`features/export/components/export-share-panel/`):**
   - Inputs: `isAuthenticated`, `isServerCompleted`, `hasUnsavedChanges`, `isBusy`, `isShareEnabled`, `shareUrl`, `selectedLayout`, labels traduzidos via `input.required<string>()`;
   - Outputs: `generateShare`, `regenerateShare`, `revokeShare`, `copyShareUrl`, `openPreview`, `savePendingFirst`;
   - Renderiza os estados claros:
     - Deslogado → mensagem informativa de login necessário;
     - Logado + incompleto (ou com alterações não salvas) → badge explicativo + ação rápida para salvar se pendente;
     - Logado + completo **sem token gerado** (`!isShareEnabled || !shareUrl`): exibe **apenas o botão `Gerar link de compartilhamento`** (botão `Copiar link` oculto);
     - Logado + completo **com token já gerado** (`isShareEnabled && shareUrl`): **oculta o botão `Gerar link de compartilhamento`** e exibe o campo somente leitura com a URL concatenada (`${origin}/checklist/shared/${token}` ou com `?layout=classic|modern`) + botão **`Copiar link`** (além das ações secundárias **Abrir visualização** com `rel="noopener noreferrer"`, **Gerar novo link** com confirmação e **Desativar link** com confirmação — ao desativar, retorna ao estado sem token exibindo novamente apenas o botão `Gerar link de compartilhamento`).
   - Integrado em `ExportPageComponent` como nova seção (**4. Compartilhar link somente leitura**) após Backup e Restore (ou seção dedicada na tela de exportação).
6. **Página Pública Smart 4+1 `SharedChecklistPageComponent` (`features/checklist/pages/shared-checklist-page/`):**
   - Lê `:token` de `ActivatedRoute` e `?layout=classic|modern` de `queryParamMap` (padrão `'modern'` se não informado);
   - Valida formato básico de GUID antes de chamar a API (se inválido, exibe estado amigável `not_found` imediatamente sem erro de console);
   - Carrega em paralelo o `ChecklistSchema` (`SCHEMA_REPOSITORY_TOKEN`) e os dados públicos (`SharedChecklistApiService.getSharedChecklist(token)`);
   - Faz parse seguro (`try/catch`) de `answersJson` em `Record<string, ItemResponseValue>` em signal local (**sem injetar nem alterar `ChecklistStateService` ou `ChecklistAutosaveService`**);
   - Exibe cabeçalho somente leitura com badge **Visualização somente leitura**, data da conclusão/atualização, seletor entre **Visualização Moderna** e **Visualização Clássica** (mesmo visual de cards da tela `/checklist/export`), barra de exportação reutilizando **`<app-export-actions-toolbar [showBackButton]="false" ... />`** (**PNG**, **PDF**, **XLSX**, **Imprimir** via `window.print()` e **CSV** — usando `PngExportService`, `PdfExportService`, `XlsxExportService`, `CsvExportService`, `ChecklistFlattenService`, `BackgroundTaskWorkerService` e host offscreen `#pngCaptureContainer` com `[printMode]="true"`) e renderiza `<app-full-grid-preview [schema]="schema" [answers]="answers()" [texts]="previewTexts()" [layout]="selectedLayout()" [printMode]="false" />`;
   - **Proibição explícita de salvamento:** não renderiza `ExportBackupRestoreComponent` (Backup/Restore JSON), não exibe switch ou botão de salvamento local/on-line e não grava nada em `localStorage` nem na API;
   - Trata estados `loading`, `not_found` (`404`), `error` (com botão **Tentar novamente**) e CTA secundário para criar o próprio checklist (`/dashboard`).

#### Testes Obrigatórios do Frontend
- `auth.interceptor.spec.ts`: verifica que `/api/v1/shared-checklists/{guid}` não recebe header `Authorization` mesmo com usuário autenticado.
- `checklist-cloud-api.service.spec.ts`: `generateShareToken` (`POST`, `200` e `422`) e `revokeShareToken` (`DELETE`, `200`).
- `shared-checklist-api.service.spec.ts`: `getSharedChecklist` (`GET`, `200` e `404`).
- `checklist-autosave.service.spec.ts`: sincronização de `isServerCompleted`, `shareToken`, `canShareOnline` após `PUT`/`GET`/logout.
- `export-share-panel.component.spec.ts`: renderização dos estados (deslogado, incompleto, completo sem token exibindo **apenas `Gerar`** e completo com token exibindo **`Copiar`** e ocultando `Gerar`), emissão dos outputs e acessibilidade (`[attr.title]`, `aria-label`).
- `export-page.component.spec.ts`: concatenação de `${window.location.origin}/checklist/shared/${shareToken}`, cópia para clipboard, regeneração e revogação com diálogo de confirmação.
- `shared-checklist-page.component.spec.ts`: carregamento por `:token`, alternância entre `'modern'` e `'classic'`, leitura de `?layout=classic`, exportações (**PNG**, **PDF**, **XLSX**, **Imprimir**, **CSV**) funcionando normalmente com `showBackButton = false`, tratamento de `404` e erro de rede, garantia de ausência de botões/fluxos de salvamento local/on-line ou Backup/Restore JSON e de que `ChecklistStateService` / `localStorage` não são alterados.

---

## 4. Tabela de Novas Chaves i18n (`pt-BR` e `en-US`)

| Chave em `ui.*` | `pt-BR.json` | `en-US.json` |
| :--- | :--- | :--- |
| `exportStep4Title` | `Compartilhar link somente leitura` | `Share read-only link` |
| `exportStep4Hint` | `Disponível após preencher e salvar todas as questões na sua conta on-line.` | `Available after completing and saving all questions to your online account.` |
| `shareRequiresAuthHint` | `Entre na sua conta para salvar on-line e gerar um link de compartilhamento.` | `Sign in to your account to save online and generate a sharing link.` |
| `shareRequiresCompleteHint` | `Preencha e salve todas as questões do checklist para habilitar o compartilhamento.` | `Complete and save all checklist questions to enable sharing.` |
| `sharePendingSaveHint` | `Salve suas alterações recentes para sincronizar o status completo antes de compartilhar.` | `Save your recent changes to sync the completed status before sharing.` |
| `shareGenerateButton` | `Gerar link de compartilhamento` | `Generate share link` |
| `shareCopyButton` | `Copiar link` | `Copy link` |
| `shareCopiedFeedback` | `Link copiado para a área de transferência.` | `Link copied to clipboard.` |
| `shareOpenPreviewButton` | `Abrir visualização` | `Open preview` |
| `shareRegenerateButton` | `Gerar novo link` | `Generate new link` |
| `shareRevokeButton` | `Desativar link` | `Disable link` |
| `shareRegenerateConfirmTitle` | `Gerar um novo link?` | `Generate a new link?` |
| `shareRegenerateConfirmMessage` | `O link anterior deixará de funcionar imediatamente e será substituído por um novo endereço.` | `The previous link will stop working immediately and be replaced with a new address.` |
| `shareRevokeConfirmTitle` | `Desativar compartilhamento?` | `Disable sharing?` |
| `shareRevokeConfirmMessage` | `Qualquer pessoa com o link atual deixará de ter acesso a este checklist.` | `Anyone with the current link will no longer be able to view this checklist.` |
| `shareUrlInputLabel` | `Link público somente leitura` | `Public read-only link` |
| `shareIncludeLayoutHint` | `O link abre por padrão no estilo selecionado acima (quem recebe também pode alternar).` | `The link opens in the style selected above by default (viewers can also switch).` |
| `sharedPageTitle` | `Checklist Compartilhado` | `Shared Checklist` |
| `sharedPageReadOnlyBadge` | `Visualização somente leitura` | `Read-only view` |
| `sharedPageSubtitle` | `Escolha entre Visualização Moderna ou Clássica para ler ou exportar as preferências compartilhadas (salvamento indisponível neste modo).` | `Switch between Modern or Classic view to read or export the shared preferences (saving is unavailable in this mode).` |
| `sharedPageLoading` | `Carregando checklist compartilhado...` | `Loading shared checklist...` |
| `sharedPageNotFoundTitle` | `Link indisponível` | `Link unavailable` |
| `sharedPageNotFoundMessage` | `Este link de compartilhamento é inválido, foi desativado ou o checklist ainda não está completo.` | `This share link is invalid, has been disabled, or the checklist is not complete.` |
| `sharedPageErrorMessage` | `Não foi possível carregar o checklist compartilhado. Tente novamente.` | `Could not load the shared checklist. Please try again.` |
| `sharedPageCreateOwnCta` | `Criar meu próprio checklist` | `Create my own checklist` |

---

## 5. Checklist Final de Verificação da Entrega (Quando Executada)

- `dotnet build backend/KinkConsentManager.sln --no-restore` (`0` avisos, `0` erros)
- `dotnet test backend/KinkConsentManager.sln --no-build` (`100%` aprovados, incluindo paridade de schema e testes de integração da rota pública `[AllowAnonymous]`)
- `dotnet ef database update` aplicado no Supabase (schema `kink_consent`, índice único filtrado `IX_UserKinkCheclists_ShareToken`)
- `.\node_modules\.bin\prettier.cmd --check` nos arquivos alterados
- `.\node_modules\.bin\tsc.cmd -p tsconfig.app.json --noEmit` e `tsconfig.spec.json --noEmit`
- `npm.cmd run check:i18n` (`100%` paridade entre `pt-BR` e `en-US`)
- `npm.cmd run test:ci` e `npm.cmd run build:prod`
