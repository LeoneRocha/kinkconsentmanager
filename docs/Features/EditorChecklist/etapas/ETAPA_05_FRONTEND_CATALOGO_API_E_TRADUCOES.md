# Etapa 05 — Frontend Core: `environment`, Modelos, `adminGuard`, Catálogo API, Utilitários e i18n

**Onda:** `EC-W5` · **Itens:** `EC-31` a `EC-38`  
**Dependências:** Etapa 01 (parcialmente paralelizável) e Etapa 04 (para contrato API final)  
**Bloqueia:** Etapas 06 e 07

---

## 1. Objetivo e Escopo

Preparar toda a infraestrutura compartilhada do frontend: limites de caracteres centralizados em `environment`, enums e modelos TypeScript congelados, guarda de rota `adminGuard`, registro de rotas (`/manager`, `/checklist/editor`), adapter `ApiCatalogAdapter` com fallback estático, `TemplateQuestionTextProvider` no `QuestionTextService`, utilitários puros (`legacyId` minificado, UIDs, contraste WCAG de cores) e pacotes de tradução em `pt-BR`, `en-US` e `es-ES`.

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`frontend/src/`) | Descrição |
|---|---|---|
| Alterar | `environments/environment.ts` e `environments/environment.prod.ts` | Adicionar `checklistEditor` (`maxQuestionTextLength: 100`, `maxOptionTextLength: 100`, etc.) |
| Criar | `app/core/models/enums/checklist-template-type.ts`, `checklist-template-status.ts`, `checklist-category-type.ts` (+ `index.ts`) | Enums base 0 congelados com parsers seguros (Regra do `0`) |
| Criar | `app/core/models/checklist-template.model.ts` | Contratos DTO de template, cota, traduções e paginação |
| Criar | `app/core/guards/admin.guard.ts` (+ `admin.guard.spec.ts`, `index.ts`) | Guarda para `/manager` (exige autenticação + `AccountKind.Admin`) |
| Alterar | `app/core/routes/app-routes.config.ts` e `app/app.routes.ts` | Registrar `manager` (`/manager`) e `checklist/editor` |
| Criar | `app/core/repositories/catalog-adapters/api-catalog.adapter.ts` (+ `.spec.ts`) | Adapter que lê template publicado/base da API com fallback para `StaticJsonCatalogAdapter` |
| Criar | `app/core/services/question-text-providers/template-question-text.provider.ts` (+ `.spec.ts`) | Resolve textos dinâmicos de `TranslationsJson` com fallback para `defaultLanguage` e aviso controlado |
| Criar | `app/core/utils/legacy-id-generator.ts`, `checklist-uid-generator.ts`, `scale-color-contrast.ts` (+ `.spec.ts`) | Geração de `legacyId` minificado, UIDs e contraste WCAG `#FFFFFF`/`#111827` |
| Criar/Alterar | `assets/i18n/common/{pt-BR,en-US,es-ES}.json`, `assets/i18n/pages/manager/{pt-BR,en-US,es-ES}.json`, `assets/i18n/pages/checklist-editor/{pt-BR,en-US,es-ES}.json` e `app/core/services/composite-translate.loader.ts` (se listar pastas) | Traduções completas das novas rotas, categorias, tipos e status |

---

## 3. Especificação Técnica Detalhada

### 3.1 Limites Centralizados no `environment`
Em `environment.ts` e `environment.prod.ts`:
```ts
checklistEditor: {
  maxTemplateTitleLength: 100,
  maxGroupTitleLength: 100,
  maxQuestionTextLength: 100,
  maxOptionTextLength: 100,
  maxQuestionHelpLength: 300,
  maxGroupDescriptionLength: 250,
},
```
Todos os formulários reativos, contadores de caracteres e validadores do editor DEVEM importar `environment.checklistEditor` — nunca usar `100` hardcoded espalhado pelos componentes.

### 3.2 `adminGuard`
- Injeta `AuthService`, `Router` e `NotificationService` (ou i18n).
- Executa `await auth.waitForSessionReady()`.
- Se `!auth.isAuthenticated()` → `router.createUrlTree(APP_ROUTE_COMMANDS.signin)`.
- Se `auth.isAdmin()` → `true`.
- Caso contrário → notifica acesso negado e retorna `router.createUrlTree(APP_ROUTE_COMMANDS.dashboard)`.

### 3.3 `ApiCatalogAdapter` & `TemplateQuestionTextProvider`
- `ApiCatalogAdapter` (`kind = 'api'`): suporta `ChecklistCatalogRequest` quando `source === 'api'`, busca `GET {apiBaseUrl}/api/v1/checklist-templates/{reference || 'base'}` (ou usa template já carregado), mantendo o fallback automático já existente no `ChecklistCatalogService` para `static`.
- `TemplateQuestionTextProvider`: registra em memória o pacote `TranslationsJson` do template ativo. Quando o usuário estiver com a UI em idioma não cadastrado no template (`supportedLanguages`), retorna o texto do `defaultLanguage` do template e expõe um signal `missingActiveLanguage` para que a UI exiba um banner amigável (conforme `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md`, nunca chave crua).

### 3.4 Utilitários Puros (`core/utils/`)
- **`generateMinifiedLegacyId(prefix, title, existingIds, uidFallback)`:**
  - `title.normalize('NFD').replace(/[\u0300-\u036f]/g, '')`
  - `.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36).replace(/_+$/g, '')`
  - Concatena `${prefix}_${slug || uidFallback.slice(-8)}`. Se existir em `existingIds`, incrementa `_2`, `_3`...
- **`computeWcagContrastColor(hexColor)`:** calcula luminância relativa `(0.2126*R + 0.7152*G + 0.0722*B)` e retorna `'#111827'` ou `'#FFFFFF'`.

---

## 4. Critérios de Aceite e Validação

- [ ] `environment.checklistEditor.maxQuestionTextLength === 100` e `maxOptionTextLength === 100` em `dev` e `prod`.
- [ ] `adminGuard` bloqueia anônimo (`/signin`) e usuário comum (`/dashboard`), liberando apenas `Admin`.
- [ ] `npm.cmd run check:i18n` passa 100% com paridade em `pt-BR`, `en-US` e `es-ES`.
- **Comandos de validação (em `frontend/`):**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit`
  - `npx.cmd tsc -p tsconfig.spec.json --noEmit`
  - `npm.cmd run check:i18n`
  - `npm.cmd run test:ci` (ou testes focados dos arquivos criados)

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 05** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_05_FRONTEND_CATALOGO_API_E_TRADUCOES.md` e `docs/PROJECT_GUIDELINES.md`. Centralize `checklistEditor` (100 chars) nos environments, crie os enums TS, modelos, `adminGuard`, rotas, `ApiCatalogAdapter`, `TemplateQuestionTextProvider`, utilitários (`legacy-id-generator`, `checklist-uid-generator`, `scale-color-contrast`) e as chaves i18n em `pt-BR`, `en-US` e `es-ES`, com testes unitários Jest e aprovação em `check:i18n`. Atualize `EC-31` a `EC-38` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
