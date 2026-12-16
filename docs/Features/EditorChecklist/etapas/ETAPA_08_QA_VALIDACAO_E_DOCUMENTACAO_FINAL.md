# Etapa 08 — QA End-to-End, Responsividade Mobile/PWA e Documentação Final

**Onda:** `EC-W8` · **Itens:** `EC-53` a `EC-58`  
**Dependências:** Etapas 01 a 07 concluídas

---

## 1. Objetivo e Escopo

Validar todo o monorepo após a implementação da feature `EditorChecklist`: compilações e suítes de testes (NUnit + Jest), verificação estática (`tsc`, `prettier`, `check:i18n`), cenários E2E completos (Admin `/manager`, cotas `Free=1` / `Paid=3`, limite de 100 caracteres, cores das escalas, clonagem vs. criação do zero, exclusão LGPD), responsividade em resoluções Android/iPhone e modo PWA standalone, além da atualização da documentação geral do projeto.

---

## 2. Roteiro de Execução

### 2.1 Backend (`backend/`)
```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```
Verificar obrigatoriamente:
- `DependencyInjectionGraphTests` (nenhuma dependência faltante ou captive dependency).
- `ChecklistSchemaParityTests` e `ChecklistTemplateSeederTests`.
- `ChecklistTemplatePlanLimitValidatorTests` (`Free = 1`, `Paid = 3`) e `UpsertChecklistTemplateRequestValidatorTests` (`100` chars).
- `UserKinkRepositoryTests` (`HardDeleteWithCascadeAsync` — `R-GOV-ACCOUNT-DELETION`).
- `AdminChecklistTemplatesControllerTests` (`401` sem JWT, `403` para `General`, `200`/`201` para `Admin`).

### 2.2 Frontend (`frontend/`)
```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod
```

### 2.3 Roteiro de QA Funcional E2E
| Cenário | Passos | Resultado Esperado |
|---|---|---|
| **QA-01: Visitante Anônimo** | Tentar navegar para `/manager` e `/checklist/editor` | Redireciona para `/signin`; `/checklist` padrão anônimo continua funcionando |
| **QA-02: Usuário `Free` (Cota 1)** | Logar como `Free`, ir em `/checklist/editor`, clonar `BaseTemplate`, remover 1 pergunta, adicionar 1 nova, alterar cor de escala, salvar; tentar criar 2º checklist | Clone preserva `legacyId` das herdadas; nova gera `item_*` e `origin=1`; cor atualiza contraste; 2º checklist bloqueado pela UI e pela API (FluentValidation `409`) |
| **QA-03: Limite 100 Caracteres** | Tentar inserir 101 chars em pergunta e opção na UI e via `curl`/API direto | UI bloqueia via `ui-validation-rules.json` (`CHECKLIST_EDITOR_VALIDATION_RULES`); API rejeita com `400` FluentValidation |
| **QA-04: Usuário `Paid` (Cota 3)** | Logar como `Paid`, criar 3 checklists (`UserCustom`), tentar criar o 4º | 3 permitidos; 4º bloqueado pelo `ChecklistTemplatePlanLimitValidator` (`409`) |
| **QA-05: Fluxo Sugestão & `/manager`** | Usuário envia sugestão (`UserSuggested`); Admin loga em `/manager`, vê sugestão na aba Pendentes, aprova como `PracticeTemplate` (`ShibariRopePlay`) | Modelo aparece publicado na biblioteca de todos os usuários logados; usuário comum recebe `403` se chamar API `/admin/checklist-templates` |
| **QA-06: Idioma Não Cadastrado** | Criar checklist apenas em `pt-BR` e abrir preenchimento com UI em `en-US` | Exibe conteúdo em `pt-BR` + banner informativo da `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` (zero chaves cruas) |
| **QA-07: Exclusão LGPD** | Usuário exclui conta em `/profile` | `UserCustom` removidos do banco, modelos oficiais promovidos mantidos sem `OwnerUserKinkId`, rascunhos locais limpos |

### 2.4 Matriz de Responsividade Mobile & PWA
Validar sem overflow horizontal (`document.documentElement.scrollWidth <= window.innerWidth`), alvos táteis `>= 44x44px`, `safe-area-inset-bottom` e bottom sheet funcional em:
- `320 x 568` (iPhone SE 1ª geração)
- `360 x 800` (Android compacto/padrão)
- `390 x 844` (iPhone 13/14/15)
- `430 x 932` (iPhone Pro Max / Android grande)
- `768 x 1024` (Tablet)
- Modo `display-mode: standalone` (PWA instalado).

### 2.5 Atualização dos Documentos Globais
Atualizar ao concluir todos os testes:
- `docs/ARCHITECTURE.md`
- `docs/README.md`
- `docs/README-TECNICO.md`
- `docs/CHANGELOG.md`
- `docs/Features/EditorChecklist/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (marcar 100%)

### 2.6 Encerramento (`docs/CHECK.txt`)
- Encerrar servidores e portas locais abertos durante os testes.
- Verificar `git status` e `git diff` (sem segredos, sem alterações em `appsettings.Development.json`, **sem** `git commit` ou `git push`).

---

## 3. Prompt Pronto para Delegação (Auxiliar / QA / Revisor)

> Execute a **Etapa 08** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_08_QA_VALIDACAO_E_DOCUMENTACAO_FINAL.md` e `docs/CHECK.txt`. Execute todos os comandos de build/testes do Backend e Frontend, valide os cenários QA-01 a QA-07 e a matriz mobile Android/iPhone/PWA (`320px`–`430px`), atualize `ARCHITECTURE.md`, `README.md`, `README-TECNICO.md` e `CHANGELOG.md`, e marque `EC-53` a `EC-58` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
