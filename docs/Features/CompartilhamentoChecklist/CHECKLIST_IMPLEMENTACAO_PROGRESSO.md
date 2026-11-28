# Checklist de Implementação e Progresso — Compartilhamento do Checklist Completo (Somente Leitura)

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 28 de Novembro de 2026  
**Documentos Relacionados:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)  

---

## 1. Visão Geral da Orquestração

```mermaid
flowchart TB
    subgraph O0 ["Onda 0: Contratos, Schema Embutido & i18n"]
        T0["SH-0.1 a SH-0.5: Enum/DTOs C#, MessageKeys/.resx, Embedded checklist-v1.json, Models TS, Chaves i18n"]
    end

    subgraph O1 ["Onda 1: Backend (.NET 10 + FluentValidation + Supabase)"]
        direction LR
        B1["SH-B1 a SH-B5: Entidade, Migration, SchemaCatalog, ChecklistCompletionValidator, ChecklistCompletionService"]
        B2["SH-B6 a SH-B10: UserKinkChecklistService Share, CQRS, ChecklistsController/share, SharedChecklistsController [AllowAnonymous] & Testes"]
    end

    subgraph O2 ["Onda 2: Frontend (Angular 22 Standalone)"]
        direction LR
        F1["SH-F1 a SH-F3: Rotas públicas, authInterceptor [AllowAnonymous], Cloud/Shared API Services"]
        F2["SH-F4 a SH-F8: Autosave Status, ExportSharePanelComponent (4+1), ExportPage, SharedChecklistPageComponent (4+1) & Acessibilidade"]
    end

    subgraph O3 ["Onda 3: Integração & QA"]
        INT["SH-INT.1 a SH-INT.5: Suítes Completas, Paridade Schema/i18n, Migration Supabase, Build Prod & Arquivamento"]
    end

    O0 --> B1 & F1
    B1 --> B2
    F1 --> F2
    B2 & F2 --> O3
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **Onda 0 — Contratos, Schema & i18n** | Enum/DTOs C#, `.resx`, Embedded Schema, Models TS e `pt-BR`/`en-US` | 5 | 0 | ⬜ Pendente |
| **Onda 1A — Backend Dados & Completude** | Entidade, Migration EF Core, SchemaCatalog, FluentValidation & Service Isolado | 5 | 0 | ⬜ Pendente |
| **Onda 1B — Backend Share, CQRS & API** | Share Service, CQRS, `SharedChecklistsController` (`[AllowAnonymous]`) & Testes | 5 | 0 | ⬜ Pendente |
| **Onda 2A — Frontend Rotas & API** | `APP_ROUTE_*`, `authInterceptor` público, `ChecklistCloudApiService` + `SharedChecklistApiService` | 3 | 0 | ⬜ Pendente |
| **Onda 2B — Frontend UI & Leitura Pública** | Autosave status, `ExportSharePanelComponent`, `ExportPage` e `SharedChecklistPageComponent` | 5 | 0 | ⬜ Pendente |
| **Onda 3 — Integração & QA Final** | Build, Cobertura, `check:i18n`, Migration Supabase Real & Arquivamento | 5 | 0 | ⬜ Pendente |
| **TOTAL DA FEATURE** | **Compartilhamento do Checklist Completo (Somente Leitura)** | **28** | **0** | **0%** |

*Legenda:* `[ ] Pendente` · `[/] Em Progresso` · `[x] Concluído` · `[!] Bloqueado`

---

## 3. Checklist Granular de Tarefas

### Onda 0: Contratos Compartilhados, Schema Embutido & Localização

- [ ] **SH-0.1 — Criar Enum `ChecklistCompletionStatus` e Evoluir DTOs C#**
  - **Arquivos:** `backend/Core/KinkConsentManager.Core/Domain/Enums/ChecklistCompletionStatus.cs`, `Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`, `Domain/DTOs/Checklists/ChecklistCompletionModels.cs`
  - **DoD:** `ChecklistCompletionStatus` (`InProgress`, `Completed`), evolução de `UserKinkChecklistDto` e novos `sealed record` (`GenerateChecklistShareRequestDto`, `ChecklistShareDto`, `SharedChecklistPublicDto`) com XML docs completos.
- [ ] **SH-0.2 — Adicionar Chaves de Localização e Recursos `.resx` Bilíngues**
  - **Arquivos:** `Domain/Localization/MessageKeys/ChecklistMessageKeys.cs`, `ValidationMessageKeys.cs`, `Infrastructure/Localization/Resources/ChecklistMessages*.resx`, `ValidationMessages*.resx`
  - **DoD:** 100% de paridade entre `en-US` e `pt-BR` validada nos testes de localização do Core.
- [ ] **SH-0.3 — Embutir Definição do Schema (`checklist-v1.json`) no Backend**
  - **Arquivos:** `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/checklist-v1.json`, `KinkConsentManager.Core.csproj`
  - **DoD:** Arquivo configurado como `EmbeddedResource` e sincronizado com os 51 itens e 6 escalas de `frontend/src/assets/schemas/checklist-v1.json`.
- [ ] **SH-0.4 — Evoluir Contratos TypeScript de Checklist e Compartilhamento**
  - **Arquivos:** `frontend/src/app/core/models/cloud-checklist.model.ts`, `frontend/src/app/core/models/index.ts`
  - **DoD:** `ChecklistCompletionStatus`, campos novos em `CloudChecklistDto`, `GenerateChecklistShareRequest`, `ChecklistShareDto` e `SharedChecklistPublicDto` exportados com tipagem estrita.
- [ ] **SH-0.5 — Adicionar e Sincronizar Chaves i18n no Frontend**
  - **Arquivos:** `frontend/src/assets/i18n/pt-BR.json`, `frontend/src/assets/i18n/en-US.json`
  - **DoD:** Todas as novas chaves de compartilhamento e tela pública adicionadas e `npm.cmd run check:i18n` passando com `0` pendências.

---

### Onda 1: Backend (.NET 10 + FluentValidation + Supabase `kink_consent."UserKinkCheclists"`)

- [ ] **SH-B1 — Evoluir `UserKinkCheclist`, Fluent API e Gerar Migration EF Core**
  - **Dependência:** `SH-0.1`
  - **Arquivos:** `Domain/Entities/UserKinkCheclist.cs`, `Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs`, `Infrastructure/Migrations/*_AddChecklistCompletionAndShare.cs`
  - **DoD:** Colunas `Status`, `CompletedAtUtc`, `IsShareEnabled`, `ShareToken` (`uuid`, índice único filtrado `IX_UserKinkCheclists_ShareToken`) e `SharedAtUtc` mapeadas no schema `kink_consent`.
- [ ] **SH-B2 — Evoluir `IUserKinkChecklistRepository` e `UserKinkChecklistRepository`**
  - **Dependência:** `SH-B1`
  - **Arquivos:** `Domain/Interfaces/Repositories/IUserKinkChecklistRepository.cs`, `Infrastructure/Repositories/UserKinkChecklistRepository.cs`
  - **DoD:** Método `GetByShareTokenAsync(Guid shareToken, CancellationToken)` retornando somente registros com `IsActive && IsShareEnabled && Status == Completed`.
- [ ] **SH-B3 — Implementar `IChecklistSchemaCatalog` e `EmbeddedChecklistSchemaCatalog`**
  - **Dependência:** `SH-0.3`
  - **Arquivos:** `Domain/Interfaces/Services/IChecklistSchemaCatalog.cs`, `Infrastructure/Schemas/EmbeddedChecklistSchemaCatalog.cs`
  - **DoD:** Carrega e cacheia definições de `checklist-v1.json` (51 itens, tipos e escalas) + teste de paridade estrutural com o frontend.
- [ ] **SH-B4 — Implementar `ChecklistCompletionValidator` (FluentValidation)**
  - **Dependência:** `SH-0.1`, `SH-0.2`, `SH-B3`
  - **Arquivos:** `Domain/Validators/Checklists/ChecklistCompletionValidator.cs`
  - **DoD:** Valida 100% dos itens conforme tipo (`scale_matrix`, `single_choice`, `multiple_choice`, `restricted_text` + regra de `"other"` exigindo `otherText`) usando `IValidationMessageService`, `.WithErrorCode(...)` e `.WithMessageKey(...)`.
- [ ] **SH-B5 — Implementar Serviço Isolado `IChecklistCompletionService` / `ChecklistCompletionService`**
  - **Dependência:** `SH-B3`, `SH-B4`
  - **Arquivos:** `Domain/Interfaces/Services/IChecklistCompletionService.cs`, `Service/Services/ChecklistCompletionService.cs`
  - **DoD:** Arquivo de serviço isolado que resolve o schema via `IChecklistSchemaCatalog`, chama `IValidator<ChecklistCompletionValidationInput>` (`ChecklistCompletionValidator`) e retorna `ChecklistCompletionResult`.
- [ ] **SH-B6 — Integrar Completude e Compartilhamento no `UserKinkChecklistService` + AutoMapper**
  - **Dependência:** `SH-B2`, `SH-B5`
  - **Arquivos:** `Domain/Interfaces/Services/IUserKinkChecklistService.cs`, `Service/Services/UserKinkChecklistService.cs`, `Service/Mappings/AutoMapperProfile.cs`
  - **DoD:** `UpsertCurrentAsync` chama `IChecklistCompletionService` atualizando `Status`/`CompletedAtUtc`; implementados `GenerateShareTokenAsync` (`Guid.NewGuid()`, `422` se incompleto), `RevokeShareTokenAsync` e `GetSharedByTokenAsync` (Zero-PII + `AnswersJson` descriptografado); zero log de `AnswersJson` ou `ShareToken` completo.
- [ ] **SH-B7 — Implementar CQRS Commands/Queries e Registrar DI**
  - **Dependência:** `SH-B6`
  - **Arquivos:** `Service/Cqrs/Checklists/Commands/GenerateChecklistShareCommand.cs`, `RevokeChecklistShareCommand.cs`, `Service/Cqrs/Checklists/Queries/GetSharedChecklistByTokenQuery.cs`, `Service/API/DI/WebApplicationBuilderServicesConfigure.cs`
  - **DoD:** Handlers despachados via `IApplicationDispatcher` e serviços/validadores registrados com `ValidateNoCircularDependencies()` passando.
- [ ] **SH-B8 — Atualizar `ChecklistsController` e Criar `SharedChecklistsController` (`[AllowAnonymous]`)**
  - **Dependência:** `SH-B7`
  - **Arquivos:** `backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs`, `backend/APIs/KinkConsentManager.API/Controllers/V1/SharedChecklistsController.cs`
  - **DoD:** `POST/DELETE /api/v1/checklists/current/share` (`[Authorize]`) e `GET /api/v1/shared-checklists/{token:guid}` (`[AllowAnonymous]`) documentados com `[ProducesResponseType]` e XML docs.
- [ ] **SH-B9 — Testes Unitários do Core (Paridade Schema, Validator, CompletionService, ChecklistService)**
  - **Dependência:** `SH-B3` a `SH-B7`
  - **Arquivos:** `ChecklistSchemaParityTests.cs`, `ChecklistCompletionValidatorTests.cs`, `ChecklistCompletionServiceTests.cs`, `UserKinkChecklistServiceTests.cs`, `UserKinkChecklistRepositoryTests.cs`
  - **DoD:** Cobertura de 100% das regras `RN-SH-01` a `RN-SH-09`, incluindo regressão `Completed → InProgress`, `other` sem texto, regeneração e revogação.
- [ ] **SH-B10 — Testes Unitários de Controller & Integração HTTP (`SharedChecklistsControllerTests` + `ChecklistsApiIntegrationTests`)**
  - **Dependência:** `SH-B8`
  - **Arquivos:** `backend/APIs/KinkConsentManager.API.Tests/Controllers/SharedChecklistsControllerTests.cs`, `ChecklistsControllerTests.cs`, `Integration/ChecklistsApiIntegrationTests.cs`
  - **DoD:** Testa fluxo completo autenticado + consulta pública sem token Bearer (`200` Zero-PII) + `422` incompleto + `404` após revogar/regenerar/incompletar.

---

### Onda 2: Frontend (Angular 22 Standalone + Signals)

- [ ] **SH-F1 — Registrar Rota Pública `/checklist/shared/:token` e Atualizar `authInterceptor` + Spec**
  - **Dependência:** `SH-0.4`
  - **Arquivos:** `frontend/src/app/core/routes/app-routes.config.ts`, `frontend/src/app/features/checklist/checklist.routes.ts`, `frontend/src/app/core/interceptors/auth.interceptor.ts`, `auth.interceptor.spec.ts`
  - **DoD:** Rota lazy-loaded sem guard; `authInterceptor` trata `/api/v1/shared-checklists/*` como público sem anexar `Authorization` nem disparar refresh.
- [ ] **SH-F2 — Evoluir `ChecklistCloudApiService` (Share) e Criar `SharedChecklistApiService` + Specs**
  - **Dependência:** `SH-0.4`, `SH-F1`
  - **Arquivos:** `frontend/src/app/core/services/checklist-cloud-api.service.ts` (+ `.spec.ts`), `frontend/src/app/core/services/shared-checklist-api.service.ts` (+ `.spec.ts`), `core/services/index.ts`
  - **DoD:** `generateShareToken`, `revokeShareToken` e `getSharedChecklist` cobertos via `HttpTestingController`.
- [ ] **SH-F3 — Evoluir `ChecklistAutosaveService` com Sinais de Completude e Compartilhamento + Spec**
  - **Dependência:** `SH-F2`
  - **Arquivos:** `frontend/src/app/core/services/checklist-autosave.service.ts`, `checklist-autosave.service.spec.ts`
  - **DoD:** Sinais `isServerCompleted`, `isShareEnabled`, `shareToken`, `sharedAtUtc` e `canShareOnline` atualizados em `GET`/`PUT`/share/revoke/logout.
- [ ] **SH-F4 — Criar Componente Dumb 4+1 `ExportSharePanelComponent` + Spec**
  - **Dependência:** `SH-0.5`, `SH-F3`
  - **Arquivos:** `frontend/src/app/features/export/components/export-share-panel/{export-share-panel.component.{ts,html,scss,spec.ts},index.ts}`
  - **DoD:** Padrão 4+1, `OnPush`, 100% Dumb (`input()`/`output()`), estados deslogado / incompleto / completo sem token (exibindo **apenas `Gerar`**) / completo com token (ocultando `Gerar` e exibindo **`Copiar`** + ações secundárias), `rel="noopener noreferrer"` e `[attr.title]`/`aria-label` via i18n.
- [ ] **SH-F5 — Integrar `ExportSharePanelComponent` na `ExportPageComponent` + Spec**
  - **Dependência:** `SH-F4`
  - **Arquivos:** `frontend/src/app/features/export/pages/export-page/export-page.component.{ts,html,scss,spec.ts}`
  - **DoD:** Concatena `${window.location.origin}/checklist/shared/${shareToken}` (com `?layout=` quando selecionado), permite gerar, copiar (Clipboard + feedback acessível), regenerar (com confirmação) e desativar (com confirmação).
- [ ] **SH-F6 — Criar Página Pública 4+1 `SharedChecklistPageComponent` (Com Exportação e Sem Salvamento) + Spec**
  - **Dependência:** `SH-0.5`, `SH-F1`, `SH-F2`
  - **Arquivos:** `frontend/src/app/features/export/components/export-actions-toolbar/*` *(input opcional `showBackButton`)*, `frontend/src/app/features/checklist/pages/shared-checklist-page/{shared-checklist-page.component.{ts,html,scss,spec.ts},index.ts}`
  - **DoD:** Padrão 4+1, `OnPush`, consulta pública por `:token`, reutiliza `<app-full-grid-preview>` (modos **Moderno** e **Clássico**) e `<app-export-actions-toolbar [showBackButton]="false" />` (**PNG**, **PDF**, **XLSX**, **Imprimir**, **CSV**), respeita `?layout=`, suporta troca de idioma/tema, trata `loading`/`404`/`error` e garante **ausência total de salvamento local/on-line e de Backup/Restore JSON** (sem alterar `ChecklistStateService` nem `localStorage`).
- [ ] **SH-F7 — Revisar Acessibilidade (`[attr.title]`, ARIA) e Paridade i18n**
  - **Dependência:** `SH-F4` a `SH-F6`
  - **DoD:** Todos os elementos interativos e badges possuem `[attr.title]` e `aria-label`; `npm.cmd run check:i18n` com `0` chaves ausentes.
- [ ] **SH-F8 — Validar Isolamento do Visitante e Comportamento em Telas Mobile/Desktop**
  - **Dependência:** `SH-F6`, `SH-F7`
  - **DoD:** Testes garantem que abrir `/checklist/shared/:token` preserva intactos rascunhos locais do visitante e funciona nos 3 temas (`sober`, `light`, `dark`).

---

### Onda 3: Integração Final & QA

- [ ] **SH-INT.1 — Build e Testes Completos do Backend (`dotnet build` + `dotnet test`)**
  - **DoD:** `0` erros, `0` warnings e `100%` dos testes em `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests` aprovados.
- [ ] **SH-INT.2 — Prettier, TypeScript (`tsc`), `check:i18n` e Build Prod do Frontend**
  - **DoD:** Prettier limpo, `tsconfig.app.json` + `tsconfig.spec.json` com `0` erros, `check:i18n` com `100%` de paridade e `npm.cmd run build:prod` sem erros.
- [ ] **SH-INT.3 — Suíte Completa Jest + Cobertura (`npm.cmd run test:ci`)**
  - **DoD:** `100%` das suítes aprovadas mantendo cobertura global acima da meta (`>= 90%` nos novos serviços e `>= 85%` nos componentes).
- [ ] **SH-INT.4 — Aplicar Migration e Validar Fluxo Ponta-a-Ponta com Supabase Real**
  - **DoD:** `dotnet ef database update` aplicado com sucesso no schema `kink_consent` (Direct Connection `5432`) e fluxo real validado (`PUT` parcial `InProgress` → `POST /share` `422` → `PUT` 51/51 `Completed` → `POST /share` `200 GUID` → `GET /shared-checklists/{token}` anônimo `200` → visualização Moderna e Clássica → `DELETE /share` → `404`).
- [ ] **SH-INT.5 — Mover Documentação para `docs/Features/Feito/CompartilhamentoChecklist/` Após Conclusão**
  - **DoD:** Atualizar status deste checklist para `100%` concluído, atualizar `docs/README.md` e arquivar a pasta conforme padrão do repositório.

---

## 4. Matriz de Riscos Técnicos e Mitigações

| Risco | Impacto | Mitigação Planejada |
| :--- | :---: | :--- |
| **Divergência entre schema do frontend (`checklist-v1.json`) e validação de completude no backend** | Alto | Schema embutido no `KinkConsentManager.Core` (`EmbeddedChecklistSchemaCatalog`) coberto por teste automatizado `ChecklistSchemaParityTests` comparando os 51 itens, tipos e 6 escalas. |
| **Bypass do cliente tentando forjar status `Completed` ou habilitar link sem responder tudo** | Alto | Status é calculado exclusivamente no servidor pelo serviço isolado `ChecklistCompletionService` + `ChecklistCompletionValidator` (FluentValidation), ignorando qualquer sinalizador enviado pelo cliente. |
| **Enumeração ou descoberta de links compartilhados por força bruta** | Alto | Token `Guid.NewGuid()` (UUID v4, 122 bits aleatórios), resposta uniforme `404 Not Found` para qualquer erro na rota pública e aplicação de Rate Limiting em `GET /api/v1/shared-checklists/{token:guid}`. |
| **Vazamento de dados pessoais (PII) na visualização pública** | Alto | DTO dedicado `SharedChecklistPublicDto` contendo apenas `SchemaVersion`, `Language`, `AnswersJson`, `CompletedAtUtc` e `UpdatedAt` (sem `Id`, `UserKinkId`, `Email` ou dados de perfil). |
| **Visitante perder o próprio rascunho local ao abrir o link compartilhado de outra pessoa** | Médio | `SharedChecklistPageComponent` mantém `answers` em signal local próprio sem ler nem gravar em `ChecklistStateService` ou `localStorage`. |
| **Exposição de checklist incompleto após o dono apagar uma resposta posteriormente** | Médio | `UpsertCurrentAsync` reavalia completude a cada salvamento (retornando para `InProgress`) e `GetByShareTokenAsync` filtra estritamente `Status == Completed && IsShareEnabled && IsActive`. |
