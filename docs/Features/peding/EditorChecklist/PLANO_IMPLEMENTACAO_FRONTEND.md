# Plano de Implementação — Frontend (Angular 22 + Signals + `@angular/cdk/drag-drop` + Mobile/PWA)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Data:** 16/12/2026 · **Versão:** 2.0 (alinhado 1:1 com `AuthService`, `CompositeTranslateLoader`, `ChecklistCatalogAdapter`, `QuestionTextProvider` e padrão 4+1)  
**Caminhos relativos a:** `frontend/src/app/` (salvo quando indicado `frontend/src/assets/`).

---

## 1. Princípios Obrigatórios (`PROJECT_GUIDELINES.md`)

1. **Regra 4+1 + `ChangeDetectionStrategy.OnPush` + zero template inline:** cada componente em pasta própria com `.component.ts`, `.component.html`, `.component.scss`, `.component.spec.ts` e `index.ts`.
2. **Zoneless + Signals:** sem `NgZone`; estado local e de página via `signal()`, `computed()`, `input()` e `output()`.
3. **i18n completo sem hardcoded:** textos visíveis, `[attr.aria-label]` e `[attr.title]` apenas nos JSONs modulares de `assets/i18n/` (`pt-BR`, `en-US`, `es-ES`), registrados em `DEFAULT_TRANSLATE_RESOURCE_SOURCES` e validados por `npm.cmd run check:i18n`.
4. **Limites centralizados em JSON dedicado (fora do `environment.ts`):** `frontend/src/assets/config/ui-validation-rules.json` centraliza todas as regras de validação de UI (`maxQuestionTextLength: 100`, `maxOptionTextLength: 100`, etc.) sem poluir `environment.ts` / `environment.prod.ts`, sendo exposto pelo token `CHECKLIST_EDITOR_VALIDATION_RULES` (`UI_VALIDATION_RULES`).
5. **Reaproveitamento de `@angular/cdk` (`^22.3.4` já instalado):** usar `@angular/cdk/drag-drop` (`CdkDrag`, `CdkDropList`, `CdkDragHandle`, `moveItemInArray`, `transferArrayItem`) sem dependências externas pesadas.

---

## 2. Regras de Validação em JSON, Enums, Auth e Rotas (Etapas 01 e 05)

### 2.1 `assets/config/ui-validation-rules.json` e `core/config/ui-validation-rules.config.ts`

```json
// frontend/src/assets/config/ui-validation-rules.json
{
  "schemaVersion": "1.0",
  "checklistEditor": {
    "maxTemplateTitleLength": 100,
    "maxTemplateDescriptionLength": 500,
    "maxGroupTitleLength": 100,
    "maxGroupDescriptionLength": 250,
    "maxQuestionTextLength": 100,
    "maxQuestionHelpLength": 300,
    "maxOptionTextLength": 100,
    "maxReviewNotesLength": 500,
    "maxGroupsPerTemplate": 30,
    "maxQuestionsPerTemplate": 250,
    "maxOptionsPerQuestion": 30,
    "hexColorPattern": "^#[0-9A-Fa-f]{6}$"
  }
}
```

```ts
// frontend/src/app/core/config/ui-validation-rules.config.ts
import { inject, InjectionToken } from '@angular/core';
import rawUiValidationRules from '../../../assets/config/ui-validation-rules.json';

export interface ChecklistEditorValidationRules {
  readonly maxTemplateTitleLength: number;
  readonly maxTemplateDescriptionLength: number;
  readonly maxGroupTitleLength: number;
  readonly maxGroupDescriptionLength: number;
  readonly maxQuestionTextLength: number;
  readonly maxQuestionHelpLength: number;
  readonly maxOptionTextLength: number;
  readonly maxReviewNotesLength: number;
  readonly maxGroupsPerTemplate: number;
  readonly maxQuestionsPerTemplate: number;
  readonly maxOptionsPerQuestion: number;
  readonly hexColorPattern: string;
}

export interface UiValidationRulesConfig {
  readonly schemaVersion: string;
  readonly checklistEditor: ChecklistEditorValidationRules;
}

export const UI_VALIDATION_RULES_DATA: UiValidationRulesConfig = Object.freeze({
  ...rawUiValidationRules,
  checklistEditor: Object.freeze({ ...rawUiValidationRules.checklistEditor }),
});

export const UI_VALIDATION_RULES = new InjectionToken<UiValidationRulesConfig>(
  'UI_VALIDATION_RULES',
  { providedIn: 'root', factory: () => UI_VALIDATION_RULES_DATA },
);

export const CHECKLIST_EDITOR_VALIDATION_RULES = new InjectionToken<ChecklistEditorValidationRules>(
  'CHECKLIST_EDITOR_VALIDATION_RULES',
  { providedIn: 'root', factory: () => inject(UI_VALIDATION_RULES).checklistEditor },
);
```

### 2.2 Enums Congelados e Parsers (Regra do `0`)

```ts
// frontend/src/app/core/models/enums/checklist-template-type.ts
export enum ChecklistTemplateType {
  BaseTemplate = 0,
  UserCustom = 1,
  PracticeTemplate = 2,
  UserSuggested = 3,
}

export function parseChecklistTemplateType(value: unknown): ChecklistTemplateType | null {
  if (value === null || value === undefined || typeof value !== 'number') {
    return null;
  }
  return Object.values(ChecklistTemplateType).includes(value)
    ? (value as ChecklistTemplateType)
    : null;
}
```
*(Aplicar exatamente o mesmo padrão para `AccountKind`, `PlanTier`, `ChecklistTemplateStatus` e `ChecklistCategoryType`.)*

### 2.3 `AuthService`, `adminGuard` e `AUTH_REQUIRED_ROUTE_URLS`

> **Nota (StatusPages):** o `adminGuard` abaixo passa a ser um `roleGuard` genérico (`canActivate` + `data.roles: ['admin']`) que redireciona quem não tem permissão para `/forbidden` (403), e não mais para o dashboard. Ver `docs/Features/StatusPages/`.

Em `frontend/src/app/core/services/auth.service.ts` (que usa `readonly user = this.select('user')`):
```ts
readonly isAdmin = computed(() => this.user()?.accountKind === AccountKind.Admin);
readonly planTier = computed(() => this.user()?.planTier ?? PlanTier.Free);
```

Em `frontend/src/app/core/guards/admin.guard.ts`:
```ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AccountKind } from '../models/enums';
import { APP_ROUTE_COMMANDS } from '../routes';
import { AuthService } from '../services';

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.waitForSessionReady();

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(APP_ROUTE_COMMANDS.signin);
  }

  if (auth.isAdmin() && auth.user()?.accountKind === AccountKind.Admin) {
    return true;
  }

  return router.createUrlTree(APP_ROUTE_COMMANDS.dashboard);
};
```

Em `frontend/src/app/core/guards/auth-required-routes.ts`:
```ts
export const AUTH_REQUIRED_ROUTE_URLS = [
  APP_ROUTE_URLS.profile,
  APP_ROUTE_URLS.manager,
  APP_ROUTE_URLS.checklistEditor,
] as const;
```

### 2.4 Registro de Novos Namespaces em `CompositeTranslateLoader`
Em `frontend/src/app/core/services/composite-translate.loader.ts`:
```ts
export const DEFAULT_TRANSLATE_RESOURCE_SOURCES: readonly TranslateResourceSource[] = [
  // ...namespaces existentes
  { prefix: './assets/i18n/pages/manager/', suffix: '.json' },
  { prefix: './assets/i18n/pages/checklist/editor/', suffix: '.json' },
];
```

---

## 3. Catálogo API (`ChecklistCatalogAdapter`) e Textos Dinâmicos (`QuestionTextProvider`)

### 3.1 `ApiCatalogAdapter` (`core/repositories/catalog-adapters/api-catalog.adapter.ts`)

```ts
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { RawChecklistCatalog } from '../../models/checklist-catalog.raw.model';
import { ApiServiceResponse } from '../../models/auth.model';
import { ChecklistTemplateDetail } from '../../models/checklist-template.model';
import { API_BASE_URL } from '../../services/base-data.service';
import { trimTrailingSlashes } from '../../utils/url-path.helpers';
import { ChecklistCatalogAdapter, ChecklistCatalogRequest } from './catalog-adapter.contract';

@Injectable({ providedIn: 'root' })
export class ApiCatalogAdapter implements ChecklistCatalogAdapter {
  readonly kind = 'api' as const;
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = trimTrailingSlashes(inject(API_BASE_URL));

  load(request: ChecklistCatalogRequest): Observable<RawChecklistCatalog> {
    const ref = request.reference?.trim();
    const url = ref
      ? `${this.apiBaseUrl}/api/v1/checklist-templates/${encodeURIComponent(ref)}`
      : `${this.apiBaseUrl}/api/v1/checklist-templates/base`;

    return this.http.get<ApiServiceResponse<ChecklistTemplateDetail>>(url).pipe(
      map((res) => {
        const schema = JSON.parse(res.data.schemaJson) as RawChecklistCatalog;
        return schema;
      }),
    );
  }
}
```
*(Caso a API falhe ou esteja offline, `ChecklistCatalogService` já possui fallback automático para `source = 'static'` via `StaticJsonCatalogAdapter`.)*

### 3.2 `TemplateQuestionTextProvider` (`core/services/question-text-providers/template-question-text.provider.ts`)
- Implementa `QuestionTextProvider` (`kind = 'template'`).
- Mantém `activeTranslationsSignal = signal<ChecklistTemplateTranslationsBundle | null>(null)`.
- `resolveSync(textKey, language)` extrai o campo e a chave (`groups.<key>.title`, `items.<key>.label`, `items.<key>.tooltip`, `options.<key>`):
  1. Procura em `translations[language]`.
  2. Se não encontrar e `language !== bundle.defaultLanguage`, procura em `translations[bundle.defaultLanguage]` e marca `isUsingFallbackLanguage = true` (para exibir banner amigável conforme `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md`).
  3. Se o item for `Origin = Base` sem override no template, retorna `null` para o `QuestionTextService` consultar o `I18nQuestionTextProvider`.

---

## 4. Componentes 4+1 do Editor e Painel `/manager` (Etapas 06 e 07)

### 4.1 `ChecklistEditorStateService` (Signals + Reordenação + Clonagem)
- `template = signal<EditableChecklistDraft>(...)`
- `dirty = signal<boolean>(false)`
- `isValid100Chars = computed(...)` (valida toda pergunta e opção contra `CHECKLIST_EDITOR_VALIDATION_RULES.maxQuestionTextLength` e `maxOptionTextLength`)
- Métodos:
  - `initFromTemplate(detail, mode: 'clone' | 'edit' | 'admin-edit')`: no `clone`, preserva `groupUid`/`questionUid`/`optionUid` e `id` (`legacyId`) e marca `origin = Base (0)` nos itens existentes; cria novo `PublicId` vazio para salvar como `UserCustom`.
  - `initBlank()`: cria rascunho com as 6 escalas padrão do `checklist-v1.json` e 1 grupo inicial.
  - `addQuestion(groupUid, type: ChecklistQuestionType)`: cria `question_<uuid>`, gera `legacyId` inicial via `generateMinifiedLegacyId('item', ...)`, marca `origin = Custom (1)` (ou `Base` no modo admin).
  - `reorderGroups(prevIndex, currIndex)` e `reorderQuestions(prevGroupUid, currGroupUid, prevIndex, currIndex)` usando `moveItemInArray` / `transferArrayItem` e recalculando `order = index + 1`.
  - **`orderGroup` do grupo** (`ChecklistOrderGroupType`: 0 escolha e texto, 1 escala): obrigatório em todo grupo salvo. É recalculado ao adicionar, remover, mover ou trocar o tipo de uma pergunta (com alguma escala é 1). A tela mostra os grupos 0 antes dos 1, então `reorderGroups` só move dentro do mesmo `orderGroup`.
  - **`icons` do grupo:** `{ primary, secondary }` com nomes de `CHECKLIST_ICON_NAMES`, ou `null`. Grupo de escala novo recebe os ícones do seu par de papéis; os demais começam com `null`. A pergunta aceita o mesmo campo, opcional, e só o grava quando difere do grupo. Regras no [levantamento, §5.1.1](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
  - **Escolha do ícone:** lista visual com `app-role-icon`, carregada de `CHECKLIST_ICON_CATALOG` e separada por tema, com o tema do grupo primeiro; no grupo e em cada pergunta; na pergunta, a primeira opção é "Usar o do grupo", que remove o campo. Nomes dos ícones e dos temas em i18n (a criar nesta etapa), nas três culturas.
  - `updateScaleColor(scaleId, hexColor)` e `resetScaleColors()`.

### 4.2 Exemplo 4+1: `EditorQuestionCardComponent` (`OnPush` + Drag & Drop + 100 Chars)

```ts
// editor-question-card.component.ts
@Component({
  selector: 'app-editor-question-card',
  imports: [ReactiveFormsModule, DragDropModule, TranslatePipe, AppIconComponent],
  templateUrl: './editor-question-card.component.html',
  styleUrl: './editor-question-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditorQuestionCardComponent {
  private readonly rules = inject(CHECKLIST_EDITOR_VALIDATION_RULES);

  readonly item = input.required<EditableQuestionDraft>();
  readonly index = input.required<number>();
  readonly totalInGroup = input.required<number>();
  readonly isFirst = computed(() => this.index() === 0);
  readonly isLast = computed(() => this.index() >= this.totalInGroup() - 1);
  readonly maxQuestionLength = this.rules.maxQuestionTextLength;
  readonly maxOptionLength = this.rules.maxOptionTextLength;

  readonly moveUp = output<void>();
  readonly moveDown = output<void>();
  readonly removeQuestion = output<void>();
  readonly updateLabel = output<string>();
  readonly addOption = output<void>();
  readonly updateOptionLabel = output<{ optionUid: string; label: string }>();
  readonly removeOption = output<string>();
}
```

```html
<!-- editor-question-card.component.html -->
<article class="editor-question-card" cdkDrag [cdkDragStartDelay]="{ touch: 150, mouse: 0 }">
  <header class="editor-question-card__header">
    <button
      type="button"
      class="editor-question-card__drag-handle"
      cdkDragHandle
      [attr.aria-label]="'checklistEditor.actions.dragQuestion' | translate"
      [attr.title]="'checklistEditor.actions.dragQuestion' | translate"
    >
      <app-icon name="fa-solid fa-grip-vertical" />
    </button>

    <div class="editor-question-card__title-wrap">
      <input
        type="text"
        class="editor-question-card__input"
        [value]="item().label"
        [maxlength]="maxQuestionLength"
        (input)="updateLabel.emit($any($event.target).value)"
        [attr.aria-label]="'checklistEditor.fields.questionTitle' | translate"
        [attr.title]="'checklistEditor.fields.questionTitle' | translate"
      />
      <span
        class="editor-question-card__counter"
        [class.is-near-limit]="item().label.length >= maxQuestionLength - 10"
      >
        {{ item().label.length }} / {{ maxQuestionLength }}
      </span>
    </div>

    <div class="editor-question-card__actions">
      <button type="button" [disabled]="isFirst()" (click)="moveUp.emit()" [attr.aria-label]="'checklistEditor.actions.moveUp' | translate" [attr.title]="'checklistEditor.actions.moveUp' | translate">↑</button>
      <button type="button" [disabled]="isLast()" (click)="moveDown.emit()" [attr.aria-label]="'checklistEditor.actions.moveDown' | translate" [attr.title]="'checklistEditor.actions.moveDown' | translate">↓</button>
      <button type="button" (click)="removeQuestion.emit()" [attr.aria-label]="'checklistEditor.actions.removeQuestion' | translate" [attr.title]="'checklistEditor.actions.removeQuestion' | translate">
        <app-icon name="fa-solid fa-trash" />
      </button>
    </div>
  </header>
</article>
```

### 4.3 Estilização Mobile, Android, iPhone e Modo Aplicativo (PWA)

```scss
// Padrão responsivo compartilhado na página do Editor e Manager
.editor-shell {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 1.25rem;
  min-height: 100dvh;
  padding-bottom: calc(1.5rem + env(safe-area-inset-bottom));
}

.editor-question-card__drag-handle,
.editor-question-card__actions button {
  min-width: 44px;
  min-height: 44px;
  touch-action: manipulation;
}

@media (max-width: 1023px) {
  .editor-shell {
    grid-template-columns: minmax(0, 1fr);
    padding-bottom: calc(5.5rem + env(safe-area-inset-bottom));
  }

  .editor-toolbox-desktop {
    display: none;
  }

  .editor-mobile-bar {
    position: fixed;
    inset-inline: 0;
    bottom: 0;
    z-index: 40;
    padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
  }

  /* Evita auto-zoom no iOS Safari ao focar inputs */
  input[type='text'],
  textarea,
  select {
    font-size: 1rem;
  }
}
```

---

## 5. Exemplo de Teste Unitário Jest 30 (`Zoneless` + `setInput`)

```ts
// editor-question-card.component.spec.ts
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { CHECKLIST_EDITOR_VALIDATION_RULES } from '../../../core/config/ui-validation-rules.config';
import { ChecklistQuestionType, ChecklistItemOriginType } from '../../../core/models/enums';
import { EditorQuestionCardComponent } from './editor-question-card.component';

describe('EditorQuestionCardComponent', () => {
  let fixture: ComponentFixture<EditorQuestionCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditorQuestionCardComponent],
      providers: [
        provideTranslateService({ fallbackLang: 'pt-BR' }),
        {
          provide: CHECKLIST_EDITOR_VALIDATION_RULES,
          useValue: {
            maxTemplateTitleLength: 100,
            maxTemplateDescriptionLength: 500,
            maxGroupTitleLength: 100,
            maxGroupDescriptionLength: 250,
            maxQuestionTextLength: 100,
            maxQuestionHelpLength: 300,
            maxOptionTextLength: 100,
            maxReviewNotesLength: 500,
            maxGroupsPerTemplate: 30,
            maxQuestionsPerTemplate: 250,
            maxOptionsPerQuestion: 30,
            hexColorPattern: '^#[0-9A-Fa-f]{6}$',
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditorQuestionCardComponent);
    fixture.componentRef.setInput('index', 0);
    fixture.componentRef.setInput('totalInGroup', 2);
    fixture.componentRef.setInput('item', {
      questionUid: 'question_00000000-0000-4000-8000-000000000001',
      id: 'item_teste',
      label: 'Pergunta de teste',
      tooltip: '',
      type: ChecklistQuestionType.ScaleMatrix,
      origin: ChecklistItemOriginType.Custom,
      options: [],
    });
    fixture.detectChanges();
  });

  // Cenário: exibir contador respeitando o limite configurado em ui-validation-rules.json
  it('should render character counter based on CHECKLIST_EDITOR_VALIDATION_RULES', () => {
    const counter = fixture.nativeElement.querySelector('.editor-question-card__counter');
    expect(counter?.textContent?.trim()).toBe('17 / 100');
  });
});
```
