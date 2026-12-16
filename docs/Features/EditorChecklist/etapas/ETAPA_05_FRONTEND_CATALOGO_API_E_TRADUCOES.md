# Etapa 05 — Frontend Core: `ui-validation-rules.json`, Modelos, `adminGuard`, Catálogo API, Utilitários e i18n

**Onda:** `EC-W5` · **Itens:** `EC-31` a `EC-38`  
**Dependências:** Etapa 01 e Etapa 04  
**Bloqueia:** Etapas 06 e 07

---

## 1. Objetivo e Escopo

Configurar a base compartilhada do frontend Angular 22 (zoneless): regras e limites de validação centralizados no JSON `assets/config/ui-validation-rules.json` (fora de `environment.ts` / `environment.prod.ts`), enums/modelos TS com Regra do `0`, `adminGuard` + rotas (`/manager`, `/checklist/editor`), atualização de `AUTH_REQUIRED_ROUTE_URLS`, `ApiCatalogAdapter` (`load`), `TemplateQuestionTextProvider` (`resolveSync`), utilitários puros (`legacyId` minificado, UIDs e contraste WCAG) e arquivos i18n em `pt-BR`, `en-US` e `es-ES` registrados em `CompositeTranslateLoader`.

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`frontend/src/`) | Descrição |
|---|---|---|
| Criar | `assets/config/ui-validation-rules.json` | JSON centralizado com limites e regras de validação da UI (`maxQuestionTextLength: 100`, `maxOptionTextLength: 100`, etc.) |
| Criar | `app/core/config/ui-validation-rules.config.ts` (+ `.spec.ts`) | Loader tipado, `Object.freeze` e tokens `UI_VALIDATION_RULES` e `CHECKLIST_EDITOR_VALIDATION_RULES` |
| Criar | `app/core/models/enums/checklist-template-type.ts`, `checklist-template-status.ts`, `checklist-category-type.ts` (+ `index.ts`) | Enums base 0 + parsers |
| Criar | `app/core/models/checklist-template.model.ts` | Interfaces de API, cota e traduções |
| Criar | `app/core/guards/admin.guard.ts` (+ `.spec.ts`, `index.ts`) | Guarda para `/manager` |
| Alterar | `app/core/guards/auth-required-routes.ts`, `app/core/routes/app-routes.config.ts`, `app/app.routes.ts` | Registrar `/manager` e `/checklist/editor` |
| Criar | `app/core/repositories/catalog-adapters/api-catalog.adapter.ts` (+ `.spec.ts`) | Adapter `'api'` com `load(request)` |
| Criar | `app/core/services/question-text-providers/template-question-text.provider.ts` (+ `.spec.ts`) | Provider `'template'` para textos dinâmicos + fallback |
| Criar | `app/core/utils/legacy-id-generator.ts`, `checklist-uid-generator.ts`, `scale-color-contrast.ts` (+ `.spec.ts`) | Geradores e contraste WCAG |
| Criar/Alterar | `assets/i18n/common/*.json`, `assets/i18n/pages/manager/*.json`, `assets/i18n/pages/checklist/editor/*.json` e `app/core/services/composite-translate.loader.ts` | Dicionários `pt-BR`, `en-US`, `es-ES` e registro em `DEFAULT_TRANSLATE_RESOURCE_SOURCES` |

---

## 3. Especificação e Exemplos de Código

### 3.1 `assets/config/ui-validation-rules.json` e `core/config/ui-validation-rules.config.ts`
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
> **Por que fora do `environment.ts`?** Mantém `environment.ts` / `environment.prod.ts` exclusivamente para dados de deploy/infraestrutura e evita duplicar tetos e regras de formulário entre arquivos de ambiente. Como `frontend/tsconfig.json` já possui `"resolveJsonModule": true`, o import direto é tipado e síncrono no bundle e nos testes Jest.

### 3.2 `adminGuard` e `AUTH_REQUIRED_ROUTE_URLS`
```ts
// frontend/src/app/core/guards/admin.guard.ts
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
```ts
// frontend/src/app/core/guards/auth-required-routes.ts
export const AUTH_REQUIRED_ROUTE_URLS = [
  APP_ROUTE_URLS.profile,
  APP_ROUTE_URLS.manager,
  APP_ROUTE_URLS.checklistEditor,
] as const;
```

### 3.3 `ApiCatalogAdapter` (`load(request)`)
```ts
@Injectable({ providedIn: 'root' })
export class ApiCatalogAdapter implements ChecklistCatalogAdapter {
  readonly kind = 'api' as const;
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = trimTrailingSlashes(inject(API_BASE_URL));

  load(request: ChecklistCatalogRequest): Observable<RawChecklistCatalog> {
    const reference = request.reference?.trim();
    const url = reference
      ? `${this.apiBaseUrl}/api/v1/checklist-templates/${encodeURIComponent(reference)}`
      : `${this.apiBaseUrl}/api/v1/checklist-templates/base`;

    return this.http
      .get<ApiServiceResponse<ChecklistTemplateDetail>>(url)
      .pipe(map((response) => JSON.parse(response.data.schemaJson) as RawChecklistCatalog));
  }
}
```

### 3.4 `TemplateQuestionTextProvider` (`resolveSync` + Idioma Não Cadastrado)
- Em `question-text-provider.contract.ts`, ampliar `QuestionTextProviderKind = 'i18n' | 'template' | 'translation-service'`.
- `TemplateQuestionTextProvider` implementa `resolveSync(textKey, language)`:
  - Faz parse de `groups.<key>.title`, `groups.<key>.description`, `items.<key>.label`, `items.<key>.tooltip`, `options.<key>`.
  - Busca primeiro no idioma ativo `language`; se ausente, busca em `bundle.defaultLanguage` e aciona `usingFallbackLanguageSignal.set(true)` (banner amigável na tela, nunca chave técnica crua).
  - Se não houver entrada no bundle (ex.: item herdado `origin: 0` sem override), retorna `null` para permitir delegação ao `I18nQuestionTextProvider`.

### 3.5 `CompositeTranslateLoader` e `check:i18n`
Adicionar em `DEFAULT_TRANSLATE_RESOURCE_SOURCES` (`frontend/src/app/core/services/composite-translate.loader.ts`):
```ts
  { prefix: './assets/i18n/pages/manager/', suffix: '.json' },
  { prefix: './assets/i18n/pages/checklist/editor/', suffix: '.json' },
```
E criar os arquivos `pt-BR.json`, `en-US.json` e `es-ES.json` em ambos os diretórios (e enums em `assets/i18n/common/`).

### 3.6 `checklist-uid-generator.ts`
```ts
export type ChecklistUidPrefix = 'group' | 'question' | 'option';

export function createChecklistEntityUid(prefix: ChecklistUidPrefix): string {
  const uuid =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().toLowerCase()
      : fallbackUuidV4();
  return `${prefix}_${uuid}`;
}
```

---

## 4. Critérios de Aceite e Validação

- [ ] `ui-validation-rules.config.spec.ts` confirma `maxQuestionTextLength === 100`, `maxOptionTextLength === 100` e imutabilidade (`Object.isFrozen`).
- [ ] `npm.cmd run check:i18n` passa com 0 chaves faltantes ou órfãs nos 3 idiomas.
- [ ] `adminGuard.spec.ts` cobre anônimo, `General` e `Admin`.
- [ ] `legacy-id-generator.spec.ts` e `scale-color-contrast.spec.ts` atingem 100% de cobertura.
- **Comandos (em `frontend/`):**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit`
  - `npx.cmd tsc -p tsconfig.spec.json --noEmit`
  - `npm.cmd run check:i18n`
  - `npm.cmd run test:ci`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 05** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_05_FRONTEND_CATALOGO_API_E_TRADUCOES.md` e `docs/PROJECT_GUIDELINES.md`. Crie `frontend/src/assets/config/ui-validation-rules.json` (sem colocar regras de UI em `environment.ts`/`environment.prod.ts`) e `app/core/config/ui-validation-rules.config.ts` (`UI_VALIDATION_RULES` e `CHECKLIST_EDITOR_VALIDATION_RULES`), crie enums TS, `checklist-template.model.ts`, `adminGuard`, atualize `AUTH_REQUIRED_ROUTE_URLS`, `app-routes.config.ts`, `app.routes.ts`, crie `ApiCatalogAdapter`, `TemplateQuestionTextProvider`, utilitários puros (`legacy-id-generator`, `checklist-uid-generator`, `scale-color-contrast`) e traduções em `pt-BR`/`en-US`/`es-ES` registradas em `CompositeTranslateLoader`. Valide com `tsc`, `check:i18n` e `test:ci`, e atualize `EC-31` a `EC-38` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
