# Plano de Implementação Frontend: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.1 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status:** Planejado. **Nada implementado.**
**Escopo:** SPA Angular 22 (`frontend/src/app/`), i18n (`pt-BR`, `en-US`, `es-ES`), componentes isolados 4+1 (`OnPush`), `@toast-ui/editor` + 5 plugins e testes Jest.
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Protótipo Visual](./prototipo-contato.html)

> Seguir rigorosamente `CLAUDE.md`: símbolos e código em inglês; textos visíveis, `aria-label` e `title` 100% em i18n nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`); componentes no padrão **4+1** com `ChangeDetectionStrategy.OnPush` e sem template inline; testes Jest com `fixture.componentRef.setInput(...)`.

---

## 0. Objetivo e Limites

**Objetivo:** entregar a página `/contact` (alias `/contato`) composta por três componentes isolados reutilizáveis — seletor de categorias (`ContactCategorySelectComponent`), editor rico (`ToastUiEditorComponent` com os 5 plugins) e desafio anti-bot zero-tracking (`PowChallengeComponent`) — respeitando os 4 temas do KCM, acessibilidade WCAG AA e a política zero-tracking.

**Limites:**
- Nenhum script externo de captcha ou analytics (zero Google reCAPTCHA, zero Turnstile, zero envio de diagramas ao `plantuml.com`).
- Sem upload de arquivos binários ou colagem de imagem base64 gigante no editor.
- O carregamento do editor ocorre somente na rota lazy-loaded `/contact`, sem aumentar o bundle inicial.

---

## 1. Estado Atual (Fatos Conferidos no Código)

| Item | Fato | Caminho |
|---|---|---|
| Stack | Angular 22 (`@angular/core ^22.3.4`), `@angular/material ^22.3.5`, `@ngx-translate/core ^18.2.0`, FontAwesome 7, TypeScript `~6.0.2`, Jest `^30.5.2` | `frontend/package.json` |
| Rotas | `APP_ROUTE_SEGMENTS`, `APP_ROUTE_COMMANDS`, `APP_ROUTE_TITLES` + aliases em PT (`privacidade`, `termos`) | `frontend/src/app/core/routes/`; `frontend/src/app/app.routes.ts` |
| Rodapé | `SHELL_FOOTER_COLUMNS` com coluna `support` (`about`, `help`, `feedback`) | `frontend/src/app/layouts/app-footer/` |
| i18n | Arquivos em `assets/i18n/{brand-campaigns,common,loading-mascot,pages,questions}/` e script `npm.cmd run check:i18n` | `frontend/src/assets/i18n/`; `frontend/scripts/check-i18n-keys.mjs` |
| Temas | 4 presets (`sober`, `light`, `dark-mono`, `dark-red`) + alto contraste via tokens `--kcm-*` | `frontend/src/styles.scss`; `frontend/src/app/core/themes/theme-preset.model.ts` |
| Suporte existente | `features/support/pages/support-feedback-page` (embed Tally protegido por senha + flag `environment.supportFeedback.enabled`) | `frontend/src/app/features/support/` |
| CSP | `script-src 'self'` no `nginx.conf` | `frontend/nginx.conf` |

---

## 2. Plano de Implementação por Onda

### 2.1 Onda FE-1 — Enum + Componente Isolado `ContactCategorySelectComponent`
1. **Enum e catálogo (`shared/components/contact-category-select/contact-support-category.enum.ts`)**:
   - `ContactSupportCategory` com os 10 valores (`Suggestion`, `Complaint`, `Help`, `UsageQuestion`, `TechnicalBug`, `AccountAccess`, `PrivacyLgpd`, `SecurityAbuse`, `PartnershipPress`, `Other`).
   - `CONTACT_CATEGORY_ITEMS`: lista somente leitura associando cada enum a `labelKey`, `descriptionKey` e ícone FontAwesome.
2. **Componente 4+1 (`shared/components/contact-category-select/`)**:
   - `contact-category-select.component.ts` (`standalone: true`, `ChangeDetectionStrategy.OnPush`), `.html`, `.scss`, `.spec.ts` e `index.ts`.
   - Signals: `selectedCategory = input<ContactSupportCategory | null>(null)`, `disabled = input<boolean>(false)`, `layout = input<'grid' | 'select'>('grid')`, `excludedCategories = input<readonly ContactSupportCategory[]>([])`, `categoryChange = output<ContactSupportCategory>()`.
   - Acessibilidade: `role="radiogroup"`, `role="radio"`, `aria-checked`, navegação por teclado (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`), `aria-label` via i18n.
3. **i18n (`pt-BR`, `en-US`, `es-ES`)**:
   - Adicionar chaves em `assets/i18n/pages/` (ou arquivo dedicado carregado pelo loader do KCM) para título, subtítulo, 10 categorias + descrições, labels de campos, placeholders, desafio anti-bot, sucesso, erro genérico e bloqueio `429` com interpolação `{{seconds}}`.

### 2.2 Onda FE-2 — Componente Isolado `ToastUiEditorComponent` + 5 Plugins
1. **Dependências (`frontend/package.json`)**:
   ```json
   "@toast-ui/editor": "^3.2.2",
   "@toast-ui/editor-plugin-chart": "^3.0.2",
   "@toast-ui/editor-plugin-code-syntax-highlight": "^3.1.0",
   "@toast-ui/editor-plugin-color-syntax": "^3.1.0",
   "@toast-ui/editor-plugin-table-merged-cell": "^3.1.0",
   "@toast-ui/editor-plugin-uml": "^3.0.1"
   ```
   - Adicionar CommonJS deps em `allowedCommonJsDependencies` no `angular.json` e criar `frontend/src/types/toast-ui-editor.d.ts` se algum `.d.ts` antigo conflitar com TypeScript `~6.0.2`.
2. **Componente 4+1 (`shared/components/toast-ui-editor/`)**:
   - Encapsula `@toast-ui/editor` diretamente via `viewChild<ElementRef<HTMLDivElement>>('editorHost')` (sem wrapper React).
   - Usa `afterNextRender` + lazy `await Promise.all([import('@toast-ui/editor'), ...])` para não inflar o bundle inicial.
   - Emite `markdownChange = output<string>()` com debounce leve, expõe contador de caracteres (limite 10.000) e limpa instância via `DestroyRef.onDestroy(() => editor?.destroy())`.
3. **Privacidade e Segurança no Editor**:
   - **Plugin `uml`**: desabilitar envio para `www.plantuml.com` (`rendererURL` local/desabilitado) preservando zero-tracking e aderência à CSP.
   - **Imagens**: bloquear colagem/upload base64 via `hooks: { addImageBlobHook: () => false }`.
   - **Temas**: `effect()` observando o preset ativo do KCM (`dark-red` / `dark-mono` aplicam classe `.toastui-editor-dark` + overrides de tokens `--kcm-*`; `light` / `sober` usam tema claro).
   - **Jest**: fornecer mock leve de `@toast-ui/editor` para `jsdom`.

### 2.3 Onda FE-3 — Componente Isolado `PowChallengeComponent` Zero-Tracking
1. **Web Worker / Utilitário (`shared/components/pow-challenge/pow-solver.util.ts`)**:
   - Resolve `SHA-256(salt + number) == challenge` usando `crypto.subtle.digest` em Web Worker (fallback assíncrono em lotes se Worker indisponível), com cancelamento limpo ao destruir o componente.
2. **Componente 4+1 (`shared/components/pow-challenge/`)**:
   - Estados: `idle`, `loading`, `solving`, `verified`, `expired`, `error`.
   - Solicita desafio via `ContactApiService.getChallenge()`, resolve em ~150–400ms e emite `solved = output<ContactChallengeSolutionDto | null>()`.
   - Permite revalidar automaticamente quando o desafio expira (5 min) ou após erro de envio.

### 2.4 Onda FE-4 — Página `/contact`, API Service, Rotas e Footer
1. **`features/contact/services/contact-api.service.ts`**:
   - `getChallenge(): Observable<ContactChallengeResponseDto>`
   - `submitContact(payload: ContactSubmissionRequestDto): Observable<ContactSubmissionResultDto>`
   - Extrai header `Retry-After` em respostas `429` para alimentar o contador regressivo da UI.
2. **`features/contact/pages/contact-page/` (4+1 + `contact-page.routes.ts`)**:
   - Compõe `ContactCategorySelectComponent`, campos Assunto, Nome / Perfil / Login (opcional; sugere login atual se autenticado, editável/apagável), E-mail para retorno (opcional), `ToastUiEditorComponent`, campo honeypot oculto (`website`), `PowChallengeComponent` e botão de envio (verde `--kcm-btn-enabled-bg`).
   - Exibe banner de sucesso (`202`), alerta de bloqueio anti-flood (`429`) com countdown de segundos restantes e alerta de indisponibilidade (`503`) preservando o texto digitado.
3. **Rotas e Navegação**:
   - Registrar `APP_ROUTE_SEGMENTS.contact = 'contact'` e `APP_ROUTE_COMMANDS.contact` em `core/routes/`.
   - Adicionar `/contact` e alias `/contato` com `loadChildren` em `app.routes.ts`.
   - Incluir item `contact` na coluna `support` de `SHELL_FOOTER_COLUMNS` (`layouts/app-footer/`) e link contextual na página `/help`.

---

## 3. Testes e Comandos de Verificação Frontend

- **Jest (padrão AAA, `fixture.componentRef.setInput(...)`, sem requisições reais)**:
  - `contact-category-select.component.spec.ts`: renderização das 10 categorias, seleção por mouse e teclado, exclusão via `excludedCategories`, estado `disabled`.
  - `toast-ui-editor.component.spec.ts`: inicialização com mock, emissão de `markdownChange`, limite de caracteres, limpeza no destroy.
  - `pow-challenge.component.spec.ts`: resolução de desafio mockado, estado verificado, expiração e retry.
  - `contact-page.component.spec.ts`: validação de formulário, fluxo de sucesso `202`, tratamento de `429` com countdown e `503` preservando conteúdo.
- **Comandos oficiais (`CLAUDE.md`)**:
  ```powershell
  npx.cmd tsc -p tsconfig.app.json --noEmit
  npx.cmd tsc -p tsconfig.spec.json --noEmit
  npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
  npm.cmd run check:i18n
  npm.cmd run test:ci
  npm.cmd run build:prod
  ```
