# Checklist de Implementação e Progresso — Editor de Checklist e Painel Admin (`/manager`)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_BACKEND.md`, `PLANO_IMPLEMENTACAO_FRONTEND.md`  
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
**Atualizado em:** 16/12/2026 (Levantamento, planos e cadernos de etapas revisados com contratos exatos e exemplos de código)

**Regras de Execução:**
- Executar cada etapa usando o respectivo arquivo em `etapas/ETAPA_01_...` a `ETAPA_08_...`.
- Ao finalizar cada etapa, marcar `[x]`, atualizar `%` e `Status` nesta tabela e registrar a data em `Obs.`.
- **Proibido** violar as regras congeladas de `PROJECT_GUIDELINES.md`: enums base 0, Regra do `0`, padrão 4+1, `OnPush`, i18n em `pt-BR`/`en-US`/`es-ES` (`check:i18n`), `R-GOV-ACCOUNT-DELETION` e proibição de `git commit`/`git push`.

---

## 1. Grafo de Dependências para Execução Multiagente

```mermaid
flowchart LR
    W0["EC-W0: Levantamento e Planos (Concluído)"] --> E01["Etapa 01: Auth, Claims & AdminOnly"]
    W0 --> E02["Etapa 02: Banco, Entidades, Seed & LGPD"]
    E02 --> E03["Etapa 03: FluentValidation (100 chars, Free=1/Paid=3) & Services"]
    E01 --> E04["Etapa 04: Controllers User/Admin, CQRS & DB Provider"]
    E03 --> E04
    E04 --> E05["Etapa 05: FE JSON Regras UI, Models, Guards, Adapters & i18n"]
    E01 -.-> E05
    E05 --> E06["Etapa 06: FE Painel Admin /manager"]
    E05 --> E07["Etapa 07: FE Editor DragDrop, Cores & Mobile/PWA"]
    E06 --> E08["Etapa 08: QA E2E, Android/iPhone & Docs Finais"]
    E07 --> E08
```

---

## 2. Visão Geral das Ondas (`EC-W0` a `EC-W8`)

| Onda | Etapa Modular | Tema | Depende de | Itens | % | Status |
|---|---|---|---|---|---|---|
| EC-W0 | — | Levantamento Funcional, Técnico e Modularização | — | 4/4 | 100 | ✅ |
| EC-W1 | [ETAPA_01](./etapas/ETAPA_01_AUTH_PERMISSOES_E_PLANOS.md) | Claims (`account_kind`, `plan_tier`), `UserKinkDto` e `AdminOnly` | W0 | 0/5 | 0 | ⬜ |
| EC-W2 | [ETAPA_02](./etapas/ETAPA_02_BANCO_ENTIDADES_E_SEED_BASE.md) | Enums, Entidade `ChecklistTemplate`, Migration, Seed e LGPD | W0 | 0/7 | 0 | ⬜ |
| EC-W3 | [ETAPA_03](./etapas/ETAPA_03_BACKEND_VALIDACAO_E_SERVICOS_TEMPLATE.md) | FluentValidation (`100` chars + `Free=1/Paid=3`), `.resx` e Services | W2 | 0/7 | 0 | ⬜ |
| EC-W4 | [ETAPA_04](./etapas/ETAPA_04_BACKEND_ENDPOINTS_USER_E_ADMIN.md) | Controllers/CQRS User & Admin, `DatabaseChecklistCatalogProvider` | W1, W3 | 0/7 | 0 | ⬜ |
| EC-W5 | [ETAPA_05](./etapas/ETAPA_05_FRONTEND_CATALOGO_API_E_TRADUCOES.md) | FE `ui-validation-rules.json`, Models, `adminGuard`, Adapters e i18n | W1, W4 | 0/8 | 0 | ⬜ |
| EC-W6 | [ETAPA_06](./etapas/ETAPA_06_FRONTEND_PAINEL_ADMIN_MANAGER.md) | FE Painel Administrativo `/manager` e Fila de Aprovação | W5 | 0/6 | 0 | ⬜ |
| EC-W7 | [ETAPA_07](./etapas/ETAPA_07_FRONTEND_EDITOR_CHECKLIST_E_MOBILE.md) | FE Hub & Editor Drag & Drop, Cores, `legacyId`, Mobile/PWA | W5 | 0/8 | 0 | ⬜ |
| EC-W8 | [ETAPA_08](./etapas/ETAPA_08_QA_VALIDACAO_E_DOCUMENTACAO_FINAL.md) | QA E2E, Responsividade Android/iPhone, `CHECK.txt` e Docs | W6, W7 | 0/6 | 0 | ⬜ |
| **Total** | — | — | — | **4/58** | **7** | **🟨** |

---

## 3. Onda EC-W0 — Levantamento e Planejamento

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-01 | [x] | 100 | Levantamento funcional e técnico completo (`LEVANTAMENTO_FUNCIONAL_TECNICO.md`) | §1–§7 | ✅ | 16/12/2026 |
| EC-02 | [x] | 100 | Plano técnico do Backend (`PLANO_IMPLEMENTACAO_BACKEND.md`) | BE §1–§6 | ✅ | 16/12/2026 |
| EC-03 | [x] | 100 | Plano técnico do Frontend (`PLANO_IMPLEMENTACAO_FRONTEND.md`) | FE §1–§5 | ✅ | 16/12/2026 |
| EC-04 | [x] | 100 | Modularização em 8 etapas autocontidas (`etapas/ETAPA_01..08.md`) | `etapas/` | ✅ | 16/12/2026 |

---

## 4. Onda EC-W1 — Autenticação, Claims e Permissões (Etapa 01)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-05 | [ ] | 0 | Emitir claims `account_kind` e `plan_tier` (+ `Role=Admin`) em `JwtTokenService` | ETAPA_01 §3.1 | ⬜ | — |
| EC-06 | [ ] | 0 | Expor `AccountKind` e `PlanTier` em `UserKinkDto` e validar `KinkConsentManagerMapperlyMapper` | ETAPA_01 §3.2 | ⬜ | — |
| EC-07 | [ ] | 0 | Registrar política `AdminOnly` em `AuthenticationExtensions` | ETAPA_01 §3.3 | ⬜ | — |
| EC-08 | [ ] | 0 | Atualizar `AuthUser`, enums e `AuthService` (`isAdmin`, `planTier` via `this.user()`) no frontend | ETAPA_01 §3.4 | ⬜ | — |
| EC-09 | [ ] | 0 | Testes NUnit (`JwtTokenServiceTests`, `MapperTests`) e Jest (`auth.service.spec.ts`) | ETAPA_01 §4 | ⬜ | — |

---

## 5. Onda EC-W2 — Banco de Dados, Entidades, Seed e LGPD (Etapa 02)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-10 | [ ] | 0 | Criar enums `ChecklistTemplateType`, `ChecklistTemplateStatus`, `ChecklistCategoryType` | ETAPA_02 §3.1 | ⬜ | — |
| EC-11 | [ ] | 0 | Criar entidade `ChecklistTemplate` e atualizar `UserKink` e `UserKinkCheclist` (`ChecklistTemplateId`) | ETAPA_02 §3.2 | ⬜ | — |
| EC-12 | [ ] | 0 | Criar `ChecklistTemplateConfiguration` e atualizar `KinkConsentManagerDbContext` | ETAPA_02 §3.3 | ⬜ | — |
| EC-13 | [ ] | 0 | Gerar migration EF Core PostgreSQL em `Infrastructure/Migrations/PostgreSql/` | ETAPA_02 §3.4 | ⬜ | — |
| EC-14 | [ ] | 0 | Implementar seed idempotente do `BaseTemplate` a partir de `checklist-v1.json` (`3.0`) | ETAPA_02 §3.5 | ⬜ | — |
| EC-15 | [ ] | 0 | Atualizar `UserKinkRepository.HardDeleteWithCascadeAsync` (`R-GOV-ACCOUNT-DELETION`) | ETAPA_02 §3.6 | ⬜ | — |
| EC-16 | [ ] | 0 | Testes NUnit em `UserKinkRepositoryTests` e testes do `ChecklistTemplateSeeder` | ETAPA_02 §4 | ⬜ | — |

---

## 6. Onda EC-W3 — FluentValidation, Opções e Serviços de Domínio (Etapa 03)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-17 | [ ] | 0 | Criar `ChecklistEditorOptions` (`100` chars, `Free=1`, `Paid=3`) + `appsettings.json` | ETAPA_03 §3.1 | ⬜ | — |
| EC-18 | [ ] | 0 | Criar `ChecklistTemplatePlanLimitValidator` e `ChecklistTemplatePlanLimitService` | ETAPA_03 §3.2 | ⬜ | — |
| EC-19 | [ ] | 0 | Criar `UpsertChecklistTemplateRequestValidator` (100 chars, cores hex, UIDs, enum base 0) | ETAPA_03 §3.3 | ⬜ | — |
| EC-20 | [ ] | 0 | Criar `ModerateChecklistSuggestionRequestValidator` | ETAPA_03 §3.4 | ⬜ | — |
| EC-21 | [ ] | 0 | Adicionar chaves de validação/mensagem em `.resx` (`en-US`, `pt-BR`, `es-ES`) | ETAPA_03 §3.5 | ⬜ | — |
| EC-22 | [ ] | 0 | Implementar `LegacyIdGenerator`, `ChecklistTemplateRepository` e `ChecklistTemplateService` | ETAPA_03 §3.6 | ⬜ | — |
| EC-23 | [ ] | 0 | Testes NUnit de validadores, gerador de `legacyId` e service (isolamento de dono e cotas) | ETAPA_03 §4 | ⬜ | — |

---

## 7. Onda EC-W4 — Endpoints API, CQRS e Provider DB (Etapa 04)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-24 | [ ] | 0 | Implementar Commands (`ICommand<T>`) e Queries (`IQuery<T>`) em `Service/Cqrs/ChecklistTemplates/` | ETAPA_04 §3.1 | ⬜ | — |
| EC-25 | [ ] | 0 | Criar `ChecklistTemplatesController` (`/api/v1/checklist-templates`) | ETAPA_04 §3.2 | ⬜ | — |
| EC-26 | [ ] | 0 | Criar `AdminChecklistTemplatesController` (`/api/v1/admin/checklist-templates`, `AdminOnly`) | ETAPA_04 §3.3 | ⬜ | — |
| EC-27 | [ ] | 0 | Implementar `DatabaseChecklistCatalogProvider` (`Source = "database"` + fallback) | ETAPA_04 §3.4 | ⬜ | — |
| EC-28 | [ ] | 0 | Estender `ChecklistsController` / `UserKinkChecklistService` para aceitar `TemplatePublicId` opcional | ETAPA_04 §3.5 | ⬜ | — |
| EC-29 | [ ] | 0 | Registrar DI (`DependencyInjectionGraphTests` aprovado) | ETAPA_04 §3.6 | ⬜ | — |
| EC-30 | [ ] | 0 | Testes de integração API (`ChecklistTemplatesControllerTests`, `AdminChecklistTemplatesControllerTests`) | ETAPA_04 §4 | ⬜ | — |

---

## 8. Onda EC-W5 — Frontend Core, Catálogo API, i18n e Utilitários (Etapa 05)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-31 | [ ] | 0 | Centralizar regras/limites de validação de UI em `assets/config/ui-validation-rules.json` e tokens DI (`UI_VALIDATION_RULES` / `CHECKLIST_EDITOR_VALIDATION_RULES`) | ETAPA_05 §3.1 | ⬜ | — |
| EC-32 | [ ] | 0 | Criar enums TS congelados e `checklist-template.model.ts` | ETAPA_05 §3.2 | ⬜ | — |
| EC-33 | [ ] | 0 | Criar `adminGuard` e atualizar `app-routes.config.ts`, `app.routes.ts` e `AUTH_REQUIRED_ROUTE_URLS` | ETAPA_05 §3.3 | ⬜ | — |
| EC-34 | [ ] | 0 | Implementar `ApiCatalogAdapter` (`load(request)`) e fallback no `ChecklistCatalogService` | ETAPA_05 §3.4 | ⬜ | — |
| EC-35 | [ ] | 0 | Implementar `TemplateQuestionTextProvider` em `QuestionTextService` (regra idioma não cadastrado) | ETAPA_05 §3.5 | ⬜ | — |
| EC-36 | [ ] | 0 | Implementar `legacy-id-generator.ts`, `checklist-uid-generator.ts` e `scale-color-contrast.ts` | ETAPA_05 §3.6 | ⬜ | — |
| EC-37 | [ ] | 0 | Criar namespaces i18n (`manager`, `checklist/editor`, `common`) e registrar em `CompositeTranslateLoader` | ETAPA_05 §3.7 | ⬜ | — |
| EC-38 | [ ] | 0 | Testes Jest de core/guards/adapters/utils e aprovação de `npm.cmd run check:i18n` | ETAPA_05 §4 | ⬜ | — |

---

## 9. Onda EC-W6 — Frontend Painel Administrativo `/manager` (Etapa 06)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-39 | [ ] | 0 | Criar `AdminChecklistTemplateApiService` | ETAPA_06 §3.1 | ⬜ | — |
| EC-40 | [ ] | 0 | Criar `ManagerPageComponent` (4+1, `OnPush`) com abas Oficiais & Fila de Sugestões | ETAPA_06 §3.2 | ⬜ | — |
| EC-41 | [ ] | 0 | Criar `ManagerFiltersBarComponent` e `ManagerTemplateCardComponent` (4+1) | ETAPA_06 §3.3 | ⬜ | — |
| EC-42 | [ ] | 0 | Criar `SuggestionReviewDialogComponent` (aprovar como Base/Practice + rejeitar com nota) | ETAPA_06 §3.4 | ⬜ | — |
| EC-43 | [ ] | 0 | Exibir atalho condicional `/manager` no shell/dashboard somente quando `auth.isAdmin()` | ETAPA_06 §3.5 | ⬜ | — |
| EC-44 | [ ] | 0 | Testes Jest completos de `/manager` e verificação responsiva | ETAPA_06 §4 | ⬜ | — |

---

## 10. Onda EC-W7 — Frontend Editor de Checklist, Cores e Mobile/PWA (Etapa 07)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-45 | [ ] | 0 | Criar `ChecklistTemplateApiService` e `ChecklistEditorStateService` (Signals + dirty tracking) | ETAPA_07 §3.1 | ⬜ | — |
| EC-46 | [ ] | 0 | Criar `ChecklistEditorHubPageComponent` (4+1): Meus Checklists, Cota Free/Paid e Biblioteca de Modelos | ETAPA_07 §3.2 | ⬜ | — |
| EC-47 | [ ] | 0 | Criar `ChecklistEditorPageComponent` (4+1): canvas + fluxo clonar, criar do zero e sugerir | ETAPA_07 §3.3 | ⬜ | — |
| EC-48 | [ ] | 0 | Criar `EditorToolboxComponent` e `EditorMobileToolboxSheetComponent` (`@angular/cdk/drag-drop` + clique) | ETAPA_07 §3.4 | ⬜ | — |
| EC-49 | [ ] | 0 | Criar `EditorScalesBarComponent` (cores padrão + ícone paleta + contraste WCAG + reset) | ETAPA_07 §3.5 | ⬜ | — |
| EC-50 | [ ] | 0 | Criar `EditorGroupCardComponent` e `EditorQuestionCardComponent` (4+1, 100 chars via token, `legacyId` auto) | ETAPA_07 §3.6 | ⬜ | — |
| EC-51 | [ ] | 0 | Integrar preenchimento de template customizado em `/checklist/fill` e limpeza em `DeleteAccountPanelComponent` | ETAPA_07 §3.7 | ⬜ | — |
| EC-52 | [ ] | 0 | Testes Jest dos componentes/serviços do editor + validação CSS mobile (`320px`–`430px` e PWA) | ETAPA_07 §4 | ⬜ | — |

---

## 11. Onda EC-W8 — QA, Validação Full-Stack e Documentação Final (Etapa 08)

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EC-53 | [ ] | 0 | Rodar suíte completa Backend (`dotnet build -c Release` + `dotnet test -c Release`) | ETAPA_08 §2.1 | ⬜ | — |
| EC-54 | [ ] | 0 | Rodar suíte completa Frontend (`tsc`, `prettier`, `check:i18n`, `test:ci`, `build:prod`) | ETAPA_08 §2.2 | ⬜ | — |
| EC-55 | [ ] | 0 | Validar fluxo E2E com aplicação em execução (`Admin /manager`, `Free=1`, `Paid=3`, `100 chars`, clonagem, cores) | ETAPA_08 §2.3 | ⬜ | — |
| EC-56 | [ ] | 0 | Validar responsividade Android/iPhone (`320px`–`430px`) e modo PWA standalone | ETAPA_08 §2.4 | ⬜ | — |
| EC-57 | [ ] | 0 | Atualizar `docs/ARCHITECTURE.md`, `docs/README.md`, `docs/README-TECNICO.md`, `docs/CHANGELOG.md` | ETAPA_08 §2.5 | ⬜ | — |
| EC-58 | [ ] | 0 | Revisão final de código/diff e encerramento de portas/processos de teste (`CHECK.txt`) | ETAPA_08 §2.6 | ⬜ | — |
