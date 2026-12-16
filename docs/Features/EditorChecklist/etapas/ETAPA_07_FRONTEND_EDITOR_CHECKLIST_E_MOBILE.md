# Etapa 07 — Frontend Hub, Editor Visual Drag & Drop, Cores, `legacyId` e Mobile/PWA

**Onda:** `EC-W7` · **Itens:** `EC-45` a `EC-52`  
**Dependências:** Etapa 04 e Etapa 05  
**Paralelizável com:** Etapa 06

---

## 1. Objetivo e Escopo

Entregar a experiência completa do **Editor de Checklists** para **usuários logados** (e modo Admin quando acessado via `/manager`):
- Hub `/checklist/editor` com **"Meus Checklists"** (indicador de cota `Free = 1` / `Paid = 3`), **"Biblioteca de Modelos"** (`BaseTemplate` e `PracticeTemplate` publicados, filtráveis por categoria) e criação **do zero** ou **a partir de modelo**.
- Canvas do Editor (`/checklist/editor/new` e `/checklist/editor/:publicId`) limpo, moderno, com **Toolbox lateral (desktop) / Bottom Sheet (mobile)** usando `@angular/cdk/drag-drop` + cliques acessíveis, **customização de cores das escalas**, **geração automática de `legacyId` minificado** para novos itens, **validação de 100 caracteres via `environment.checklistEditor`**, integração com o preenchimento (`/checklist/fill`) e compatibilidade total com **Android, iPhone e modo PWA standalone**.

---

## 2. Arquivos a Criar / Alterar (Regra 4+1 Obrigatória)

Em `frontend/src/app/features/checklist-editor/`:

| Pasta / Arquivo | Papel |
|---|---|
| `checklist-editor.routes.ts` | Lazy routes protegidas por `authGuard` e `termsAcceptanceGuard` |
| `services/checklist-template-api.service.ts` (+ `.spec.ts`) | API client para `/api/v1/checklist-templates` |
| `services/checklist-editor-state.service.ts` (+ `.spec.ts`) | Signals do template em edição, clonagem mantendo `legacyId`, adição/remoção de grupos/perguntas/opções, troca de cor de escala, validação `100` chars |
| `pages/checklist-editor-hub-page/` (4+1) | Hub: Meus Checklists + Barra de Cota (`1/1` Free, `X/3` Paid) + Modelos Disponíveis por categoria + CTA "Criar do zero" |
| `pages/checklist-editor-page/` (4+1) | Tela principal do Editor: Header + Escalas + Canvas + Toolbox lateral (desktop) / Barra fixa inferior (mobile) |
| `components/editor-toolbox/` (4+1) | Ferramentas de arrastar & soltar (`cdkDrag`) ou clicar para adicionar Grupo e os 4 `ChecklistQuestionType` + seletores de categoria |
| `components/editor-mobile-toolbox-sheet/` (4+1) | Bottom sheet tátil para Android/iPhone adicionar grupo/pergunta confortavelmente |
| `components/editor-scales-bar/` (4+1) | Exibe as 6 escalas herdadas com botão/ícone de paleta (`fa-palette`) para alterar cor + cálculo WCAG `contrastColor` + botão "Restaurar padrão" |
| `components/editor-group-card/` (4+1) | Card de grupo com drag handle, botões `↑`/`↓`, título (`max 100`), `dualRole`/`rolePairId`, exclusão e lista conectada de perguntas |
| `components/editor-question-card/` (4+1) | Card de pergunta com drag handle, `↑`/`↓`, título (`max 100` + contador `XX/100`), tipo (`0..3`), `participantRoles`, `allowOtherOption`, `profileEligible` e editor de opções (`max 100` cada) |
| Alterar `features/checklist/` e `features/dashboard/` | Botão/atalho para `/checklist/editor` (visitantes veem CTA direcionando ao login `/signin`) e suporte a `?templatePublicId=` em `/checklist/fill` |
| Alterar `features/profile/.../delete-account-panel/` | Limpar estado/rascunho local do editor ao confirmar exclusão definitiva da conta (`R-GOV-ACCOUNT-DELETION`) |

---

## 3. Especificação Técnica e UX Detalhada

### 3.1 Preservação de `legacyId` no Clone vs. Criação Nova
- **Clonando template (`BaseTemplate` ou `PracticeTemplate`):**
  - Todos os grupos, perguntas e opções herdados mantêm exatamente os mesmos `groupUid`, `questionUid`, `optionUid` e `id` (`legacyId`) e `origin = Base (0)`.
  - O usuário pode remover perguntas/grupos/opções que não deseja e adicionar novos.
- **Adicionando item novo ou criando checklist do zero:**
  - Gera novo UID via `createChecklistEntityUid(...)`.
  - Gera `legacyId` minificado em tempo real / no commit do título via `generateMinifiedLegacyId(...)` (`grp_`, `item_`, `opt_`).
  - Marca `origin = ChecklistItemOriginType.Custom` (ou `Base` quando o `Admin` estiver editando modelo oficial no modo `/manager`).

### 3.2 Cores das Escalas (`EditorScalesBarComponent`)
- Inicializa sempre com as 6 cores oficiais do base/template.
- Cada escala tem um chip visual mostrando ícone, nome traduzido e botão/ícone de cor (`fa-solid fa-palette`).
- Ao escolher nova cor (`<input type="color">` + paletas rápidas):
  - Atualiza `scale.color` e recalcula `scale.contrastColor` via `computeWcagContrastColor(color)`.
- Botão **"Restaurar cores padrão"** restaura imediatamente as 6 cores originais do `checklist-v1.json`.

### 3.3 Limite de 100 Caracteres e Cota Free/Paid
- `EditorGroupCardComponent` e `EditorQuestionCardComponent` aplicam `Validators.maxLength(environment.checklistEditor.maxQuestionTextLength)` (`100`) no título da pergunta e `environment.checklistEditor.maxOptionTextLength` (`100`) em cada opção de resposta, exibindo contador discreto (`95/100`) e mensagem clara de erro ao exceder.
- No Hub, se `used >= max`:
  - Desabilita/bloqueia criação de novo checklist com banner informativo explicando o teto do plano (`Free = 1`, `Paid = 3`) e permitindo editar ou excluir um existente (e futuramente fazer upgrade de plano).

### 3.4 Compatibilidade Mobile (Android, iPhone e Modo PWA Standalone)
1. **Sem conflito entre Drag & Scroll:**
   - Usar `cdkDragHandle` em ícone dedicado (`fa-solid fa-grip-vertical` com alvo `44x44px`).
   - Configurar `[cdkDragStartDelay]="{ touch: 150, mouse: 0 }"`.
   - Sempre renderizar botões `↑` e `↓` para reordenação instantânea com um toque.
2. **Barra de ações inferior fixa e Safe Areas:**
   - Em `< 1024px`, toolbox vira barra inferior com `padding-bottom: calc(12px + env(safe-area-inset-bottom))` e abre `EditorMobileToolboxSheetComponent`.
3. **Zero overflow horizontal:**
   - Testar CSS com `min-width: 0`, `overflow-wrap: anywhere` e `box-sizing: border-box` para larguras `320px`, `360px`, `390px`, `430px`.
4. **Teclado virtual (Android/iOS):**
   - Inputs usam `font-size >= 16px` no mobile para evitar zoom automático no iOS Safari; focus scrolling suave para manter campo ativo visível acima da barra inferior.

---

## 4. Critérios de Aceite e Validação

- [ ] Visitante não autenticado não acessa `/checklist/editor`; é redirecionado para `/signin`.
- [ ] Usuário `Free` visualiza cota `X / 1` e é impedido de criar o 2º; `Paid` visualiza `X / 3`.
- [ ] Drag & drop funciona no desktop e no touch; botões `↑`/`↓` funcionam em todos os dispositivos.
- [ ] Ao clonar template, perguntas mantêm `legacyId` original; perguntas adicionadas geram `legacyId` minificado e `origin = 1`.
- [ ] Limite de `100` caracteres respeitado usando `environment.checklistEditor`.
- [ ] Cores das escalas alteram com contraste WCAG automático e podem ser restauradas.
- [ ] `DeleteAccountPanelComponent` limpa estado/rascunho do editor ao excluir conta (`R-GOV-ACCOUNT-DELETION`).
- **Comandos de validação (em `frontend/`):**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit`
  - `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`
  - `npm.cmd run check:i18n`
  - `npm.cmd run test:ci`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 07** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_07_FRONTEND_EDITOR_CHECKLIST_E_MOBILE.md` e `docs/PROJECT_GUIDELINES.md`. Crie a feature lazy `features/checklist-editor/` completa no padrão 4+1 + `OnPush` (`ChecklistEditorHubPageComponent`, `ChecklistEditorPageComponent`, `EditorToolboxComponent`, `EditorMobileToolboxSheetComponent`, `EditorScalesBarComponent`, `EditorGroupCardComponent`, `EditorQuestionCardComponent`, `ChecklistTemplateApiService`, `ChecklistEditorStateService`), integre o uso de templates customizados no fluxo `/checklist/fill`, adicione limpeza LGPD em `DeleteAccountPanelComponent`, garanta responsividade Android/iPhone/PWA e escreva testes Jest completos. Atualize `EC-45` a `EC-52` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
