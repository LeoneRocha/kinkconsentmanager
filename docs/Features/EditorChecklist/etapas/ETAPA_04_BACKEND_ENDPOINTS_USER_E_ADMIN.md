# Etapa 04 — Endpoints User & Admin, CQRS, `DatabaseChecklistCatalogProvider` e Integração

**Onda:** `EC-W4` · **Itens:** `EC-24` a `EC-30`  
**Dependências:** Etapa 01 e Etapa 03  
**Bloqueia:** Etapas 05, 06 e 07 (contrato API definitivo para integração FE)

---

## 1. Objetivo e Escopo

Expor os endpoints REST v1 para usuários logados (`/api/v1/checklist-templates`) e administradores (`/api/v1/admin/checklist-templates` com `AdminOnly`), conectar via CQRS (`IApplicationDispatcher`), ativar o `DatabaseChecklistCatalogProvider` para que o catálogo base seja lido do banco de dados (com fallback seguro), e permitir que `ChecklistsController` inicie/valide respostas vinculadas a um `ChecklistTemplate`.

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`backend/`) | Descrição |
|---|---|---|
| Criar | `Core/KinkConsentManager.Core/Service/Cqrs/ChecklistTemplates/Commands/*.cs` | Commands (`CreateCustom`, `Clone`, `UpdateCustom`, `DeleteCustom`, `Suggest`, `AdminCreate`, `AdminUpdate`, `AdminChangeStatus`, `AdminModerateSuggestion`, `AdminDelete`) |
| Criar | `Core/KinkConsentManager.Core/Service/Cqrs/ChecklistTemplates/Queries/*.cs` | Queries (`GetLibrary`, `GetMine`, `GetDetail`, `AdminList`, `AdminGetDetail`) |
| Criar | `APIs/KinkConsentManager.API/Controllers/V1/ChecklistTemplatesController.cs` | Controller `[Authorize]` para usuários logados |
| Criar | `APIs/KinkConsentManager.API/Controllers/V1/AdminChecklistTemplatesController.cs` | Controller `[Authorize(Policy = "AdminOnly")]` para `/manager` |
| Criar | `Core/KinkConsentManager.Core/Infrastructure/Schemas/Providers/DatabaseChecklistCatalogProvider.cs` | Provider `"database"` carregando `BaseTemplate` / `TemplatePublicId` do banco |
| Alterar | `Core/KinkConsentManager.Core/Infrastructure/Schemas/ChecklistSchemaCatalog.cs` e `Domain/DTOs/Checklists/ChecklistCatalogModels.cs` | Suporte a `Source = "database"` e `TemplatePublicId` opcional com cache/fallback |
| Alterar | `Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`, `Service/Services/UserKinkChecklistService.cs` e `Controllers/V1/ChecklistsController.cs` | Aceitar `TemplatePublicId` opcional no `StartNew` e validar respostas pelo template vinculado |
| Alterar | `Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs` (ou extensões de DI) | Registrar validadores, repositórios, serviços, `ChecklistEditorOptions` e `DatabaseChecklistCatalogProvider` |
| Criar | `APIs/KinkConsentManager.API.Tests/Controllers/V1/ChecklistTemplatesControllerTests.cs` e `AdminChecklistTemplatesControllerTests.cs` | Testes de integração de autorização (`401`/`403`/`200`/`201`/`409`) |

---

## 3. Especificação Técnica Detalhada

### 3.1 Commands & Queries CQRS
Seguir o padrão dos diretórios `Service/Cqrs/Checklists/` e `Service/Cqrs/Profiles/` usando `SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions`:
- Cada Command/Query implementa `IApplicationCommand<ServiceResponse<T>>` ou `IApplicationQuery<ServiceResponse<T>>`.
- Handlers finos delegam ao `IChecklistTemplateService` e executam FluentValidation (via pipeline behavior ou chamada explícita no handler/service seguindo o padrão existente no projeto).

### 3.2 `ChecklistTemplatesController` (`[Authorize]`, rota `api/v1/checklist-templates`)
- `GET /library` (`?category=&search=`) → lista `BaseTemplate` e `PracticeTemplate` publicados.
- `GET /mine` → lista `UserCustom` e `UserSuggested` do usuário + `Quota`.
- `GET /{publicId:guid}` → detalhe completo (se publicado ou dono).
- `POST /` → cria `UserCustom` do zero (FluentValidation 100 chars + cota `Free=1`/`Paid=3`).
- `POST /{publicId:guid}/clone` → clona modelo publicado (cota `Free=1`/`Paid=3`).
- `PUT /{publicId:guid}` → atualiza `UserCustom` do dono (concorrência + 100 chars).
- `DELETE /{publicId:guid}` → exclui `UserCustom` do dono.
- `POST /{publicId:guid}/suggest` → envia sugestão `UserSuggested` (`PendingApproval`).

### 3.3 `AdminChecklistTemplatesController` (`[Authorize(Policy = "AdminOnly")]`, rota `api/v1/admin/checklist-templates`)
- `GET /` (`?type=&category=&status=&search=&page=1&pageSize=20`) → listagem paginada para `/manager`.
- `GET /{publicId:guid}` → detalhe completo para edição/revisão.
- `POST /` → cria `BaseTemplate` ou `PracticeTemplate`.
- `PUT /{publicId:guid}` → edita `BaseTemplate` ou `PracticeTemplate`.
- `PATCH /{publicId:guid}/status` → altera entre `Draft`, `Published` e `Archived`.
- `POST /{publicId:guid}/moderate` → aprova (`Approved` -> cria/publica modelo oficial) ou rejeita (`Rejected` + `ReviewNotes`).
- `DELETE /{publicId:guid}` → remove rascunho administrativo (impede remoção de `BaseTemplate` publicado único).

### 3.4 `DatabaseChecklistCatalogProvider` & Integração com `UserKinkChecklistService`
- `DatabaseChecklistCatalogProvider`: `Kind = "database"`. Consulta `ChecklistTemplates` (com `AsNoTracking`) buscando o `BaseTemplate` publicado (ou por `TemplatePublicId`), retornando `RawChecklistCatalog("database", template.SchemaJson)`.
- `ChecklistSchemaCatalog`: se o provider `"database"` falhar ou não encontrar seed ainda, registra warning estruturado (sem dados sensíveis) e faz fallback transparente para `"embedded"`.
- `UserKinkChecklistService`: quando `StartNewUserKinkChecklistRequestDto.TemplatePublicId` for informado, associa `ChecklistTemplateId` ao `UserKinkCheclist`; na leitura/upsert/completude, carrega o schema daquele template para validar respostas.

### 3.5 Injeção de Dependência e Swagger
- Registrar `ChecklistEditorOptions` via `Configure<ChecklistEditorOptions>(configuration.GetSection(ChecklistEditorOptions.SectionName))`.
- Verificar `DependencyInjectionGraphTests` para garantir que nenhum serviço novo ficou sem registro.

---

## 4. Critérios de Aceite e Validação

- [ ] Usuário `General` recebe `403 Forbidden` em qualquer rota de `/api/v1/admin/checklist-templates`.
- [ ] Visitante sem JWT recebe `401 Unauthorized` em `/api/v1/checklist-templates/*` e `/api/v1/admin/checklist-templates/*`.
- [ ] `DatabaseChecklistCatalogProvider` carrega o schema base do banco quando `ChecklistCatalog:Source = "database"`.
- [ ] `DependencyInjectionGraphTests` passa 100%.
- **Comandos de validação (em `backend/`):**
  - `dotnet build KinkConsentManager.sln -c Release`
  - `dotnet test KinkConsentManager.sln -c Release`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 04** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_04_BACKEND_ENDPOINTS_USER_E_ADMIN.md` e `docs/PROJECT_GUIDELINES.md`. Crie os handlers CQRS, `ChecklistTemplatesController`, `AdminChecklistTemplatesController` (com `AdminOnly`), `DatabaseChecklistCatalogProvider`, suporte a `TemplatePublicId` em `ChecklistsController`, registros de DI e testes de integração em `API.Tests`. Valide com `dotnet build` e `dotnet test` em Release e atualize `EC-24` a `EC-30` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
