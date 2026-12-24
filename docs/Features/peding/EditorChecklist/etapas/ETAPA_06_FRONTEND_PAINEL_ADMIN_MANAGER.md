# Etapa 06 — Frontend Painel Administrativo (`/manager`)

**Onda:** `EC-W6` · **Itens:** `EC-39` a `EC-44`  
**Dependências:** Etapa 04 e Etapa 05  
**Paralelizável com:** Etapa 07

---

## 1. Objetivo e Escopo

Construir a interface administrativa **`/manager`** exclusiva para `AccountKind.Admin`, apresentando uma listagem moderna, limpa, fácil de usar e responsiva dos checklists oficiais (`BaseTemplate` e `PracticeTemplate`) e da fila de aprovação das sugestões enviadas por usuários (`UserSuggested`), com filtros, badges, ações rápidas e modal de moderação.

---

## 2. Arquivos a Criar / Alterar (Regra 4+1 Obrigatória)

Todos os componentes em `frontend/src/app/features/manager/` devem possuir 5 arquivos (`.component.ts`, `.component.html`, `.component.scss`, `.component.spec.ts`, `index.ts`) com `ChangeDetectionStrategy.OnPush`:

| Pasta / Arquivo | Papel |
|---|---|
| `manager.routes.ts` | Rotas lazy protegidas por `canActivate: [authGuard, adminGuard]` |
| `services/admin-checklist-template-api.service.ts` (+ `.spec.ts`) | Cliente HTTP para `/api/v1/admin/checklist-templates` |
| `pages/manager-page/` (4+1) | Smart Page: KPIs, abas (*Modelos Oficiais* / *Sugestões de Usuários*), paginação e handlers |
| `components/manager-filters-bar/` (4+1) | Dumb Component: filtros Tipo, Categoria, Status e busca textual |
| `components/manager-template-card/` (4+1) | Dumb Component: card bonito com chips de tipo/categoria/status, métricas (`grupos`, `perguntas`) e ações |
| `components/suggestion-review-dialog/` (4+1) | Modal `MatDialog`: aprovar promovendo a `PracticeTemplate`/`BaseTemplate` + categoria, ou rejeitar com motivo obrigatório |
| `layouts/app-header/` e `features/dashboard/` | Exibir botão/atalho para `/manager` somente quando `auth.isAdmin()` |

---

## 3. Especificação e Exemplos de Código

### 3.1 `manager.routes.ts`
```ts
import { Routes } from '@angular/router';
import { adminGuard, authGuard } from '../../core/guards';
import { APP_ROUTE_TITLES } from '../../core/routes';

export const MANAGER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [authGuard, adminGuard],
    title: APP_ROUTE_TITLES.manager,
    loadComponent: () => import('./pages/manager-page').then((m) => m.ManagerPageComponent),
  },
];
```

### 3.2 `ManagerTemplateCardComponent` (4+1 + `OnPush` + Acessibilidade)
```ts
@Component({
  selector: 'app-manager-template-card',
  imports: [DatePipe, TranslatePipe, AppIconComponent],
  templateUrl: './manager-template-card.component.html',
  styleUrl: './manager-template-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManagerTemplateCardComponent {
  readonly template = input.required<ChecklistTemplateSummary>();
  readonly editTemplate = output<string>();
  readonly togglePublish = output<ChecklistTemplateSummary>();
  readonly moderateSuggestion = output<ChecklistTemplateSummary>();
  readonly duplicateTemplate = output<string>();
  readonly deleteDraft = output<ChecklistTemplateSummary>();

  readonly isSuggestionPending = computed(
    () =>
      this.template().type === ChecklistTemplateType.UserSuggested &&
      this.template().status === ChecklistTemplateStatus.PendingApproval,
  );

  readonly isPublished = computed(
    () => this.template().status === ChecklistTemplateStatus.Published,
  );
}
```

### 3.3 Grade Responsiva do `/manager`
```scss
.manager-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

@media (max-width: 1199px) {
  .manager-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .manager-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
```

### 3.4 Atalho Condicional para Admin
No cabeçalho (`app-header.component.html`) ou painel (`dashboard-page.component.html`):
```html
@if (auth.isAdmin()) {
  <a
    [routerLink]="managerCommands"
    class="nav-admin-link"
    [attr.aria-label]="'manager.nav.openManager' | translate"
    [attr.title]="'manager.nav.openManager' | translate"
  >
    <app-icon name="fa-solid fa-shield-halved" />
    <span>{{ 'manager.nav.label' | translate }}</span>
  </a>
}
```

---

## 4. Critérios de Aceite e Validação

- [ ] `/manager` carrega em lazy loading e bloqueia não-Admins via `adminGuard`.
- [ ] Nenhum texto hardcoded em TS/HTML; todos os ícones/botões possuem `[attr.title]` e `[attr.aria-label]`.
- [ ] Testes unitários usam `setupZonelessTestEnv()` (via `setup-jest.ts`) e `fixture.componentRef.setInput(...)`.
- **Comandos (em `frontend/`):**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit`
  - `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`
  - `npm.cmd run check:i18n`
  - `npm.cmd run test:ci -- features/manager`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 06** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_06_FRONTEND_PAINEL_ADMIN_MANAGER.md` e `docs/PROJECT_GUIDELINES.md`. Crie `features/manager/` no padrão 4+1 + `OnPush` (`ManagerPageComponent`, `ManagerFiltersBarComponent`, `ManagerTemplateCardComponent`, `SuggestionReviewDialogComponent`, `AdminChecklistTemplateApiService`), exiba o atalho `/manager` apenas quando `auth.isAdmin()`, e escreva testes Jest completos com `fixture.componentRef.setInput(...)`. Atualize `EC-39` a `EC-44` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
