# Etapa 07 — Frontend Hub, Editor Visual Drag & Drop, Cores, `legacyId` e Mobile/PWA

**Onda:** `EC-W7` · **Itens:** `EC-45` a `EC-52`  
**Dependências:** Etapa 04 e Etapa 05  
**Paralelizável com:** Etapa 06

---

## 1. Objetivo e Escopo

Entregar a jornada completa do **Editor de Checklists** para **usuários logados** (e modo Admin quando acessado a partir de `/manager`):
- Hub `/checklist/editor` com **"Meus Checklists"** (`UserCustom` + barra de cota `Free=1` / `Paid=3`), **"Modelos Disponíveis"** (`BaseTemplate` e `PracticeTemplate` publicados, filtráveis por categoria) e criação **do zero** ou **clonando modelo**.
- Editor visual (`/checklist/editor/new` e `/checklist/editor/:publicId`) limpo, intuitivo, com **Toolbox lateral (`@angular/cdk/drag-drop` + clique)** no desktop e **Barra Fixa + Bottom Sheet** no mobile (Android/iPhone e modo PWA standalone), **personalização de cores das escalas**, **preservação de `legacyId` no clone + geração minificada para novos itens**, **validação de 100 caracteres via `CHECKLIST_EDITOR_VALIDATION_RULES` (`ui-validation-rules.json`)** e **limpeza LGPD em `DeleteAccountPanelComponent`**.

---

## 2. Arquivos a Criar / Alterar (Regra 4+1 Obrigatória)

Em `frontend/src/app/features/checklist-editor/`:

| Pasta / Arquivo | Papel |
|---|---|
| `checklist-editor.routes.ts` | Rotas lazy protegidas por `canActivate: [authGuard, termsAcceptanceGuard]` |
| `services/checklist-template-api.service.ts` (+ `.spec.ts`) | Cliente HTTP para `/api/v1/checklist-templates` |
| `services/checklist-editor-state.service.ts` (+ `.spec.ts`) | Signals do rascunho em edição, clone preservando `legacyId`, criação do zero, drag & drop, cores de escala |
| `pages/checklist-editor-hub-page/` (4+1) | Hub: Meus Checklists + Barra de Cota (`Free=1`/`Paid=3`) + Biblioteca de Modelos + "Criar do zero" |
| `pages/checklist-editor-page/` (4+1) | Tela principal do Editor (Desktop 2 colunas / Mobile canvas + barra inferior + bottom sheet) |
| `components/editor-toolbox/` (4+1) | Sidebar com itens arrastáveis (`cdkDrag`) e clicáveis (Grupo e 4 tipos de `ChecklistQuestionType`) |
| `components/editor-mobile-toolbox-sheet/` (4+1) | Bottom sheet para Android/iPhone adicionar grupo ou pergunta facilmente |
| `components/editor-scales-bar/` (4+1) | 6 escalas herdadas + botão/ícone paleta (`fa-palette`) para trocar cor + cálculo WCAG + "Restaurar padrão" |
| `components/editor-group-card/` (4+1) | Grupo reordenável (`cdkDragHandle` + `↑`/`↓`), título `<= 100`, `dualRole`/`rolePairId`, exclusão e `cdkDropList` de perguntas |
| `components/editor-question-card/` (4+1) | Pergunta reordenável, título `<= 100` (`CHECKLIST_EDITOR_VALIDATION_RULES`), tipo (`0..3`), `participantRoles`, opções inline (`<= 100`), `allowOtherOption`, `profileEligible` |
| Alterar `features/checklist/` e `features/dashboard/` | Atalho para `/checklist/editor` (visitantes veem CTA para `/signin`) + suporte a `templatePublicId` ao iniciar preenchimento |
| Alterar `features/profile/.../delete-account-panel/` | Reset de `ChecklistEditorStateService` e limpeza de rascunho local ao excluir conta (`R-GOV-ACCOUNT-DELETION`) |

---

## 3. Especificação e Exemplos de Código

### 3.1 `ChecklistEditorStateService.ts` (Clonagem, Adição, Drag & Drop e Cores)

```ts
@Injectable({ providedIn: 'root' })
export class ChecklistEditorStateService {
  private readonly rules = inject(CHECKLIST_EDITOR_VALIDATION_RULES);
  private readonly draftSignal = signal<EditableChecklistDraft | null>(null);
  readonly draft = this.draftSignal.asReadonly();

  readonly hasLengthViolations = computed(() => {
    const current = this.draftSignal();
    if (!current) return false;
    if (current.title.trim().length > this.rules.maxTemplateTitleLength) return true;

    return current.groups.some((group) => {
      if (group.title.trim().length > this.rules.maxGroupTitleLength) return true;
      return group.items.some((item) => {
        if (item.label.trim().length > this.rules.maxQuestionTextLength) return true;
        return item.options.some((opt) => opt.label.trim().length > this.rules.maxOptionTextLength);
      });
    });
  });

  addQuestion(groupUid: string, type: ChecklistQuestionType, isAdminOfficial: boolean): void {
    const current = this.draftSignal();
    if (!current) return;

    const existingQuestionIds = new Set(
      current.groups.flatMap((g) => g.items.map((i) => i.id)),
    );
    const questionUid = createChecklistEntityUid('question');
    const legacyId = generateMinifiedLegacyId('item', '', existingQuestionIds, questionUid);
    const origin = isAdminOfficial ? ChecklistItemOriginType.Base : ChecklistItemOriginType.Custom;

    // Adiciona ao grupo alvo e recalcula `order` (1..N)
    this.draftSignal.update((state) => {
      if (!state) return state;
      return {
        ...state,
        groups: state.groups.map((g) => {
          if (g.groupUid !== groupUid) return g;
          const nextItems = [
            ...g.items,
            {
              questionUid,
              groupUid,
              id: legacyId,
              languageStringKey: legacyId,
              type,
              order: g.items.length + 1,
              origin,
              profileEligible: false,
              dualRole: g.defaultDualRole,
              rolePairId: g.rolePairId,
              participantRoles: [...ALL_PARTICIPANT_ROLES],
              allowOtherOption: type === ChecklistQuestionType.SingleChoice || type === ChecklistQuestionType.MultipleChoice,
              label: '',
              tooltip: '',
              options: [],
            },
          ];
          return { ...g, items: nextItems };
        }),
      };
    });
  }

  updateScaleColor(scaleId: ChecklistScaleLevelType, hexColor: string): void {
    if (!isValidHexColor(hexColor)) return;
    const contrastColor = computeWcagContrastColor(hexColor);
    this.draftSignal.update((state) => {
      if (!state) return state;
      return {
        ...state,
        scales: state.scales.map((s) => (s.id === scaleId ? { ...s, color: hexColor, contrastColor } : s)),
      };
    });
  }
}
```

> **Regra do `legacyId` ao editar o título de uma pergunta nova:** enquanto `item.origin === ChecklistItemOriginType.Custom` e ainda não foi salvo/publicado com respostas associadas, o `id` (e `languageStringKey`) pode ser atualizado via `generateMinifiedLegacyId('item', newTitle, existingIds, item.questionUid)`. Para itens herdados (`origin === Base (0)`), o `id` e o `questionUid` **nunca são alterados** (`EC-D09`).

### 3.2 `EditorScalesBarComponent` (Cores das Escalas + Botão/Ícone Paleta)

```html
<!-- editor-scales-bar.component.html -->
<section class="scales-bar" [attr.aria-label]="'checklistEditor.scales.sectionTitle' | translate">
  <div class="scales-bar__header">
    <h3>{{ 'checklistEditor.scales.sectionTitle' | translate }}</h3>
    <button
      type="button"
      class="scales-bar__reset-btn"
      (click)="resetColors.emit()"
      [attr.title]="'checklistEditor.scales.resetDefault' | translate"
      [attr.aria-label]="'checklistEditor.scales.resetDefault' | translate"
    >
      <app-icon name="fa-solid fa-rotate-left" />
      <span>{{ 'checklistEditor.scales.resetDefault' | translate }}</span>
    </button>
  </div>

  <div class="scales-bar__list">
    @for (scale of scales(); track scale.id) {
      <div
        class="scale-chip"
        [style.background-color]="scale.color"
        [style.color]="scale.contrastColor"
      >
        <app-icon [name]="scale.icon" />
        <span>{{ ('scales.' + scale.id + '.label') | translate }}</span>

        <label
          class="scale-chip__color-btn"
          [attr.title]="'checklistEditor.scales.pickColor' | translate"
          [attr.aria-label]="'checklistEditor.scales.pickColor' | translate"
        >
          <app-icon name="fa-solid fa-palette" />
          <input
            type="color"
            class="sr-only"
            [value]="scale.color"
            (input)="colorChanged.emit({ scaleId: scale.id, color: $any($event.target).value })"
          />
        </label>
      </div>
    }
  </div>
</section>
```

### 3.3 Compatibilidade Mobile (Android, iPhone e Modo PWA Standalone)
- **Viewport `< 1024px`:**
  - Sidebar desktop oculta; barra inferior fixa (`position: fixed; bottom: 0; padding-bottom: calc(12px + env(safe-area-inset-bottom))`) com botão **"+ Adicionar"** abrindo `EditorMobileToolboxSheetComponent`.
  - Todos os botões de reordenação (`↑`/`↓`), drag handle (`cdkDragHandle`) e exclusão têm `min-width: 44px; min-height: 44px`.
  - `[cdkDragStartDelay]="{ touch: 150, mouse: 0 }"` evita arrastar acidentalmente ao rolar a página no celular.
  - `font-size: 1rem` (16px) em `<input>` e `<select>` evita auto-zoom indesejado no iOS Safari.
  - `overflow-x: hidden` / `minmax(0, 1fr)` garante zero barra de rolagem horizontal em `320px`, `360px`, `390px` e `430px`.

---

## 4. Critérios de Aceite e Validação

- [ ] Visitante não acessa `/checklist/editor` (redirecionado para `/signin`).
- [ ] Hub exibe cota (`X/1` Free, `X/3` Paid), modelos disponíveis por categoria e opção "Criar do zero".
- [ ] Clone mantém `legacyId` dos itens herdados; adição cria UID v4 + `legacyId` minificado e `origin = 1`.
- [ ] `orderGroup` recalculado ao mudar as perguntas do grupo; ícone escolhido no grupo e, se a pessoa quiser, em cada pergunta, com "Usar o do grupo" como padrão ([levantamento, §5.1.1](../LEVANTAMENTO_FUNCIONAL_TECNICO.md)).
- [ ] Perguntas e opções limitadas a `100` chars usando `CHECKLIST_EDITOR_VALIDATION_RULES` (`ui-validation-rules.json`).
- [ ] Cores das escalas editáveis via ícone `fa-palette` com contraste WCAG automático e botão "Restaurar padrão".
- [ ] `DeleteAccountPanelComponent` limpa rascunhos locais e estado do editor (`R-GOV-ACCOUNT-DELETION`).
- **Comandos (em `frontend/`):**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit`
  - `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`
  - `npm.cmd run check:i18n`
  - `npm.cmd run test:ci`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 07** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_07_FRONTEND_EDITOR_CHECKLIST_E_MOBILE.md` e `docs/PROJECT_GUIDELINES.md`. Crie `features/checklist-editor/` no padrão 4+1 + `OnPush` com Hub (`Free=1`/`Paid=3` + biblioteca de modelos), Editor drag-and-drop (`@angular/cdk/drag-drop` + clique + `↑`/`↓`), `EditorScalesBarComponent` (cores + WCAG + reset), `EditorGroupCardComponent` e `EditorQuestionCardComponent` (`100` chars via `CHECKLIST_EDITOR_VALIDATION_RULES` / `ui-validation-rules.json`), bottom sheet mobile compatível com Android/iPhone/PWA, integração em `/checklist/fill` e limpeza LGPD em `DeleteAccountPanelComponent`. Escreva testes Jest e atualize `EC-45` a `EC-52` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
