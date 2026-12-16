# Etapa 03 — FluentValidation (`100` chars + Cotas `Free=1`/`Paid=3`), `.resx` e Serviços de Domínio

**Onda:** `EC-W3` · **Itens:** `EC-17` a `EC-23`  
**Dependências:** Etapa 02  
**Bloqueia:** Etapa 04

---

## 1. Objetivo e Escopo

Implementar toda a camada de regras de negócio, configuração (`ChecklistEditorOptions`), geração/normalização de `legacyId` minificado, validadores **FluentValidation** (limite de 100 caracteres para perguntas/opções, cores hex de escalas, UIDs, e cota por plano `Free = 1` / `Paid = 3`), recursos de localização `.resx` e os serviços/repositórios de `ChecklistTemplate`.

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`backend/Core/KinkConsentManager.Core/`) | Descrição |
|---|---|---|
| Criar | `Domain/Options/ChecklistEditorOptions.cs` | Limites centralizados (`MaxQuestionTextLength=100`, `MaxOptionTextLength=100`, `FreePlanMaxCustomChecklists=1`, `PaidPlanMaxCustomChecklists=3`) |
| Alterar | `backend/APIs/KinkConsentManager.API/appsettings.json` | Seção `"ChecklistEditor"` com os defaults oficiais |
| Criar | `Domain/DTOs/Checklists/ChecklistTemplateDtos.cs` | DTOs de request/response (`Summary`, `Detail`, `Quota`, `UpsertRequest`, `CloneRequest`, `ModerateRequest`, `Paged`) |
| Criar | `Domain/DTOs/Checklists/ChecklistTemplatePlanLimitModels.cs` | `ChecklistTemplatePlanLimitValidationInput` |
| Criar | `Domain/Validators/Checklists/ChecklistTemplatePlanLimitValidator.cs` | Validador FluentValidation para cota de plano (`Free=1`, `Paid=3`) |
| Criar | `Domain/Validators/Checklists/UpsertChecklistTemplateRequestValidator.cs` | Validador FluentValidation de estrutura, 100 chars, cores hex e UIDs |
| Criar | `Domain/Validators/Checklists/ModerateChecklistSuggestionRequestValidator.cs` | Validador FluentValidation para aprovação/rejeição no `/manager` |
| Alterar | `Infrastructure/Localization/Resources/ValidationMessages.{resx,pt-BR.resx,es-ES.resx}` e `ChecklistMessages.{resx,pt-BR.resx,es-ES.resx}` + `MessageKeys` | Chaves localizadas para todas as regras do editor |
| Criar | `Domain/Interfaces/Repositories/IChecklistTemplateRepository.cs` e `Infrastructure/Repositories/ChecklistTemplateRepository.cs` | Queries otimizadas (`AsNoTracking` para leitura, tracking para update/delete) |
| Criar | `Service/Services/LegacyIdGenerator.cs` | Gerador/sanitizador de `legacyId` minificado a partir do título |
| Criar | `Service/Services/ChecklistTemplatePlanLimitService.cs` | Resolve teto por `PlanTier` e executa `ChecklistTemplatePlanLimitValidator` |
| Criar | `Domain/Interfaces/Services/IChecklistTemplateService.cs` e `Service/Services/ChecklistTemplateService.cs` | Orquestração CRUD, Clone, Suggest e Moderate com isolamento de dono |
| Criar | Testes em `KinkConsentManager.Core.Tests/` | Validadores, `LegacyIdGenerator`, `ChecklistTemplateService` e `ChecklistTemplatePlanLimitService` |

---

## 3. Especificação Técnica Detalhada

### 3.1 `ChecklistEditorOptions`
- `MaxTemplateTitleLength = 100`
- `MaxGroupTitleLength = 100`
- `MaxQuestionTextLength = 100`
- `MaxOptionTextLength = 100`
- `MaxQuestionHelpLength = 300`
- `MaxGroupDescriptionLength = 250`
- `FreePlanMaxCustomChecklists = 1`
- `PaidPlanMaxCustomChecklists = 3`
- `MaxGroupsPerTemplate = 30`
- `MaxQuestionsPerTemplate = 250`
- `MaxOptionsPerQuestion = 30`

### 3.2 `ChecklistTemplatePlanLimitValidator` & `ChecklistTemplatePlanLimitService`
Seguir o mesmo padrão arquitetural de `ChecklistPlanLimitValidator`:
- Receber `ChecklistTemplatePlanLimitValidationInput(AccountKind AccountKind, PlanTier PlanTier, int ActiveCustomCount, int MaxAllowedForPlan)`.
- Para usuários criando `UserCustom`:
  - `PlanTier.Free` → `MaxAllowedForPlan = options.FreePlanMaxCustomChecklists` (`1`).
  - `PlanTier.Paid` → `MaxAllowedForPlan = options.PaidPlanMaxCustomChecklists` (`3`).
- Validar `ActiveCustomCount < MaxAllowedForPlan` (ou `RuleFor(x => x).Must(x => x.ActiveCustomCount < x.MaxAllowedForPlan)`), retornando:
  - `ErrorCode`: `"KinkConsentManager.Domain.ChecklistTemplatePlanLimitValidator.PlanLimitReached"`
  - `MessageKey`: `ChecklistMessageKeys.ChecklistEditorPlanLimitReached`
- `Admin` criando ou editando `BaseTemplate` / `PracticeTemplate` não passa por cota de `UserCustom`.

### 3.3 `UpsertChecklistTemplateRequestValidator`
Injetar `IOptions<ChecklistEditorOptions>` e `IValidationMessageService`:
- **Título do checklist (`Title`):** `NotEmpty()`, `MaximumLength(options.MaxTemplateTitleLength)` (`100`).
- **Categoria (`Category`):** `IsInEnum()`.
- **Idiomas:** `DefaultLanguage` deve ser `"pt-BR"`, `"en-US"` ou `"es-ES"`; `SupportedLanguages` não vazio e deve conter `DefaultLanguage`.
- **Escalas (`Scales`):** exatamente os 6 níveis (`0..5`); `color` e `contrastColor` devem casar com `^#[0-9A-Fa-f]{6}$`.
- **Grupos (`Groups`):**
  - `groupUid` casa com `^group_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`.
  - `id` (`legacyId`) obrigatório e único entre grupos.
  - `order >= 1` único.
  - Título do grupo no idioma padrão (`Translations[DefaultLanguage].Groups[key].Title`): obrigatório e `<= MaxGroupTitleLength` (`100`).
- **Perguntas (`Items`):**
  - `questionUid` casa com `^question_<uuid>$`; `groupUid` igual ao grupo pai; `type` válido em `ChecklistQuestionType` (atenção à Regra do `0`: `SingleChoice = 0` é válido!).
  - Para cada idioma em `SupportedLanguages`: quando informado (e obrigatório em `DefaultLanguage`), `label` deve ter no máximo **`options.MaxQuestionTextLength` (`100`) caracteres** (`Validation.ChecklistTemplate.QuestionTextTooLong`).
  - Se `type` for `SingleChoice (0)` ou `MultipleChoice (1)`:
    - Cada opção deve ter `optionUid` (`^option_<uuid>$`), `id` não vazio, e `label` com no máximo **`options.MaxOptionTextLength` (`100`) caracteres** (`Validation.ChecklistTemplate.OptionTextTooLong`).
    - Exigir pelo menos 1 opção quando `allowOtherOption == false`.

### 3.4 `ModerateChecklistSuggestionRequestValidator`
- `Decision` deve ser `ChecklistTemplateStatus.Approved` ou `ChecklistTemplateStatus.Rejected`.
- Se `Approved`: `TargetType` deve ser `BaseTemplate` ou `PracticeTemplate`; `Category` `IsInEnum()`.
- Se `Rejected`: `ReviewNotes` obrigatório (`NotEmpty()`, `MaximumLength(500)`).

### 3.5 Localização (`.resx`)
Adicionar todas as chaves nos 3 arquivos (`.resx` em inglês, `.pt-BR.resx` e `.es-ES.resx`) mantendo paridade exata entre as 3 culturas.

### 3.6 `LegacyIdGenerator` & `ChecklistTemplateService`
- **`LegacyIdGenerator`:**
  - Normaliza `FormD` removendo `NonSpacingMark`, lower-case, substitui `[^a-z0-9]+` por `_`, remove `_` nas bordas, prefixa com `grp_` / `item_` / `opt_`, limita tamanho total (ex.: 48 chars), deduplica via `HashSet<string>` com sufixo `_2`, `_3`.
- **`ChecklistTemplateService`:**
  - `GetPublishedLibraryAsync`: retorna apenas `BaseTemplate` e `PracticeTemplate` com `Status == Published`.
  - `GetMineAsync`: retorna `UserCustom` e `UserSuggested` onde `OwnerUserKinkId == userId` + `Quota` (`Used`, `Max`, `PlanTier`).
  - `GetByPublicIdForUserAsync`: retorna se oficial `Published` ou se `OwnerUserKinkId == userId`; caso contrário `404`.
  - `CreateCustomAsync` e `CloneForUserAsync`: validam cota via `ChecklistTemplatePlanLimitService` (`Free=1`, `Paid=3`); no clone preservam `groupUid`/`questionUid`/`optionUid`/`legacyId` dos itens herdados e definem `SourceTemplateId = source.Id`.
  - `UpdateCustomAsync`: verifica `OwnerUserKinkId == userId`, recusa alteração se `Type != UserCustom` (`403`/`404`), verifica `Version` (concorrência otimista `409`) e atualiza contadores `GroupCount` e `QuestionCount`.
  - `DeleteCustomAsync`: verifica `OwnerUserKinkId == userId && Type == UserCustom`.
  - `SuggestAsync`: cria registro `Type = UserSuggested`, `Status = PendingApproval`, `OwnerUserKinkId = userId`.
  - Métodos Admin (`ListAdminAsync`, `CreateOfficialAsync`, `UpdateOfficialAsync`, `ChangeStatusAsync`, `ModerateSuggestionAsync`): validam que o caller possui `AccountKind.Admin` no banco e executam fluxo de aprovação promovendo sugestão para `PracticeTemplate` ou `BaseTemplate` `Published`.

---

## 4. Critérios de Aceite e Validação

- [ ] Pergunta ou opção com 101 caracteres falha no FluentValidation com mensagem localizada nos 3 idiomas.
- [ ] Pergunta ou opção com 100 caracteres é aceita.
- [ ] Usuário `Free` cria 1 checklist e recebe `409`/`400` ao tentar o 2º; usuário `Paid` cria até 3 e recebe erro no 4º.
- [ ] Usuário A nunca lê, edita ou exclui `UserCustom` de Usuário B.
- **Comandos de validação (em `backend/`):**
  - `dotnet build KinkConsentManager.sln -c Release`
  - `dotnet test KinkConsentManager.sln -c Release`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 03** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_03_BACKEND_VALIDACAO_E_SERVICOS_TEMPLATE.md` e `docs/PROJECT_GUIDELINES.md`. Crie `ChecklistEditorOptions`, DTOs, validadores FluentValidation (`UpsertChecklistTemplateRequestValidator` com teto de 100 chars, `ChecklistTemplatePlanLimitValidator` com Free=1 e Paid=3, e `ModerateChecklistSuggestionRequestValidator`), chaves `.resx` nas 3 culturas, `LegacyIdGenerator`, `ChecklistTemplateRepository` e `ChecklistTemplateService`, além da suíte de testes unitários NUnit. Atualize `EC-17` a `EC-23` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
