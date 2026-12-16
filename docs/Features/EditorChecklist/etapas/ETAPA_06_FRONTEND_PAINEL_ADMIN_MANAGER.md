# Etapa 06 — Frontend Painel Administrativo (`/manager`)

**Onda:** `EC-W6` · **Itens:** `EC-39` a `EC-44`  
**Dependências:** Etapa 04 e Etapa 05  
**Paralelizável com:** Etapa 07 (pode compartilhar componentes do editor ou abrir rota de edição assim que Etapa 07 estiver pronta)

---

## 1. Objetivo e Escopo

Construir a tela administrativa **`/manager`**, acessível exclusivamente por usuários `AccountKind.Admin`, com listagem bonita, limpa, filtrável e responsiva de todos os checklists oficiais (`BaseTemplate` e `PracticeTemplate`) e da fila de sugestões enviadas por usuários (`UserSuggested`), permitindo criar, editar, duplicar, publicar, arquivar e aprovar/rejeitar sugestões.

---

## 2. Arquivos a Criar / Alterar (Regra 4+1 Obrigatória)

Todos em `frontend/src/app/features/manager/`:

| Pasta / Arquivo | Papel |
|---|---|
| `manager.routes.ts` | Lazy routes protegidas por `authGuard` e `adminGuard` |
| `services/admin-checklist-template-api.service.ts` (+ `.spec.ts`) | Cliente HTTP tipado para `/api/v1/admin/checklist-templates` |
| `pages/manager-page/` (4+1: `.ts`, `.html`, `.scss`, `.spec.ts`, `index.ts`) | Smart Page: KPIs, abas (*Modelos Oficiais* / *Fila de Sugestões*), paginação e orquestração |
| `components/manager-filters-bar/` (4+1) | Dumb Component: filtros por Tipo, Categoria, Status e busca textual com debounce |
| `components/manager-template-card/` (4+1) | Dumb Component: card visual limpo com badges, métricas (`grupos`, `perguntas`, idiomas) e ações rápidas |
| `components/suggestion-review-dialog/` (4+1) | Modal `MatDialog` para aprovar (`PracticeTemplate` ou `BaseTemplate` + escolha de categoria) ou rejeitar com justificativa |
| `layouts/app-header/` ou `features/dashboard/` | Exibir link/atalho para `/manager` visível **somente** quando `auth.isAdmin()` for `true` |

---

## 3. Especificação Visual e Funcional

### 3.1 Estética e Usabilidade do `/manager`
- **KPIs no topo (3 cards compactos):**
  1. Modelos Publicados (`BaseTemplate` + `PracticeTemplate`)
  2. Rascunhos / Arquivados
  3. Sugestões Pendentes (destaque visual quando `> 0`)
- **Abas claras:**
  - **Aba 1 — Base & Modelos por Prática:** exibe `BaseTemplate` e `PracticeTemplate` com badges semânticos de categoria (`Geral`, `Shibari / Cordas`, etc.) e status (`Publicado`, `Rascunho`, `Arquivado`).
  - **Aba 2 — Sugestões de Usuários:** lista `UserSuggested` com status `PendingApproval` (e filtro para ver histórico `Approved`/`Rejected`).
- **Ações por card:**
  - Modelos Oficiais: **Editar no Editor** (navega para `/checklist/editor/:publicId?mode=admin`), **Publicar / Arquivar**, **Duplicar como novo modelo**, **Excluir rascunho**.
  - Sugestões Pendentes: **Visualizar Estrutura** e **Avaliar Sugestão** (abre `SuggestionReviewDialogComponent`).
- **Botão primário no topo:** **"+ Novo Modelo Oficial"** (cria rascunho oficial escolhendo tipo `BaseTemplate` ou `PracticeTemplate` e categoria).
- **Responsividade:**
  - Desktop (`>= 1024px`): grid de 3 colunas.
  - Tablet (`768px–1023px`): grid de 2 colunas.
  - Mobile (`320px–767px`): 1 coluna, filtros colapsáveis ou empilhados, botões com `min-height: 44px`.

---

## 4. Critérios de Aceite e Validação

- [ ] Rota `/manager` bloqueada para visitantes e usuários `General`; liberada somente para `Admin`.
- [ ] Todos os componentes seguem o padrão **4+1**, `ChangeDetectionStrategy.OnPush`, sem HTML inline e sem textos hardcoded.
- [ ] Todos os botões possuem `[attr.title]` e `[attr.aria-label]` via i18n (`pt-BR`, `en-US`, `es-ES`).
- [ ] Aprovação de sugestão promove o modelo e atualiza a listagem imediatamente; rejeição exige justificativa.
- **Comandos de validação (em `frontend/`):**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit`
  - `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`
  - `npm.cmd run check:i18n`
  - `npm.cmd run test:ci -- features/manager`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 06** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_06_FRONTEND_PAINEL_ADMIN_MANAGER.md` e `docs/PROJECT_GUIDELINES.md`. Crie a feature lazy `features/manager/` no padrão 4+1 + `OnPush` (`ManagerPageComponent`, `ManagerFiltersBarComponent`, `ManagerTemplateCardComponent`, `SuggestionReviewDialogComponent`, `AdminChecklistTemplateApiService`), adicione o atalho condicional para `auth.isAdmin()` no shell/dashboard, e escreva testes unitários Jest usando `fixture.componentRef.setInput(...)`. Atualize `EC-39` a `EC-44` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
