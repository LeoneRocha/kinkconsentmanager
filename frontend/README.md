# KinkConsentManager — Frontend (`v1.2.4`)

> Aplicação web SPA **100% client-side** (Zero-Knowledge), modular, acessível e bilíngue em **Angular 22** (Standalone + Signals + Zoneless + `OnPush`), **Angular Material 22.3** e **Font Awesome 7** para preenchimento, visualização e exportação segura de Checklists de Limites e Consentimento Consensual.

---

## Principais Capacidades Implementadas

- **Explore & Rotas Modulares (`core/routes/app-routes.config.ts`):**
  - `/explore` (antiga `/dashboard`, que redireciona): visão geral com seção **Checklists** e progresso local salvo; retorno rápido ao clicar no título `.app-shell__brand-title` no topo.
  - `/checklist`: escolha do modo inicial de preenchimento e importação de rascunho JSON em background.
  - `/checklist/fill`: preenchimento completo protegido por `checklistFillGuard` (exige modo selecionado ou progresso/rascunho carregado).
  - `/checklist/export`: prévia em 2 etapas (_Visualização Moderna_ ou _Visualização Clássica_) com exportação e impressão.
  - `**` mostra a página 404 sem redirect; `/forbidden` (403) e `/error?code=KCM-...` (erro grave), todas com noindex. Banner global de status (offline, manutenção, 429, sessão expirada) e mascote em `shared/components`; detalhes em `docs/ARCHITECTURE.md` (feature `StatusPages`).
- **Checklist Dinâmico Orientado a Schema (`checklist-v1.json`):**
  - Suporte configurável a **Dual-Role** (_Dar / Receber_, _Dominante / Submisso_, _Em Mim / No(a) Parceiro(a)_ ou papel único) e 5 tipos de entrada (`scale_matrix`, `single_choice`, `multiple_choice`, `allowOtherOption` e `restricted_text`).
  - **4 modos de preenchimento:** _Preenchimento Rápido_ (`1–5`, `0`, `↑/↓`, destacado como **Bom no celular**), _Guiado (Passos)_ (_Por etapas_ com trilha circular e Revisão Final), _Modo Clássico_ e _Página Única_.
- **Temas Modulares, Autodetecção & Botões Padronizados (`core/themes/` + `app.config.ts`):**
  - **4 presets fixos** no menu superior: **Claro (Preto & Branco)**, **Claro (Vermelho)**, **Escuro (Preto & Branco)** e **Escuro (Vermelho)**, estruturados sobre `ThemeColorTokens` e `THEME_CSS_VAR_MAP` para futura customização pelo usuário.
  - **Autodetecção no primeiro acesso:** `provideAppInitializer` inicializa tema conforme `prefers-color-scheme` (`ThemeService`) e idioma conforme `navigator.languages` / `navigator.language` (`I18nService` + `LocaleCatalogService`).
  - **Botões padronizados:** ações/formulários seguem verde quando habilitados e cinza quando desabilitados nos 3 temas (alterando apenas em Alto Contraste); botões de navegação/entrada (_Voltar ao Checklist_, _Começar neste modo →_, _Importar JSON_, _Acessar Checklist →_) são transparentes e vazados alinhados ao tema ativo.
- **Acessibilidade Audiovisual & Segurança Local:**
  - Leitura automática por foco (`(focusin)` via `AccessibilityService` + Web Speech API), barra de legendas visuais ao vivo, alto contraste WCAG AAA, escala de fonte, redução de animações, `alt` em imagens e `[attr.title]` em controles/ícones/textos.
  - Autosave criptografado no navegador via Web Crypto API AES-GCM 256-bit (`CryptoService` + `ChecklistAutosaveService`).
- **Web Worker Unificado & Exportação Client-Side (`core/workers/`):**
  - Exportação **XLSX** modular (OOXML nativo em _Visualização Moderna_ com tons pastel e texto preto em negrito, ou _Visualização Clássica_ em paisagem 3 colunas), **PDF** vetorial (`pdfmake`), **PNG** (`html-to-image`), **CSV** UTF-8 BOM, **JSON Draft** e **Imprimir** (`window.print()` + `@media print`).

---

## Comandos Úteis (em `frontend/`)

| Tarefa                      | Comando (Windows PowerShell) | Observação                                                          |
| --------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| Servidor de desenvolvimento | `npm.cmd start`              | `http://localhost:4200` (abre a página de apresentação)            |
| Build padrão                | `npm.cmd run build`          | Executa orquestrador de ambiente + `ng build`                       |
| Build de produção           | `npm.cmd run build:prod`     | Gera `dist/kinkconsentmanager` otimizado com _lazy chunks_          |
| Paridade i18n               | `npm.cmd run check:i18n`     | Garante 100% de sincronia entre `pt-BR.json` e `en-US.json`         |
| Testes unitários (CI)       | `npm.cmd run test:ci`        | Jest 30 zoneless (**73 suítes / 300 testes aprovados**)             |
| Cobertura Jest              | `npm.cmd run test:coverage`  | Gera `coverage/` (`lcov.info`, `sonar-report.xml`, relatórios HTML) |

### Variáveis de Ambiente de Loading do Worker (Build-time)

Processadas por `scripts/ui-behavior-config-updater.js` dentro de `prebuild` / `prebuild:prod`, que reescreve o bloco `workerLoading` de `src/app/core/config/ui-behavior.json` (falha o build se o arquivo ou o bloco não existir):

- `WORKER_LOADING_DELAY_MS` (padrão: `3000` ms)
- `WORKER_LOADING_START_DELAY_MS` (opcional, etapa inicial)
- `WORKER_LOADING_COMPLETION_DELAY_MS` (opcional, exibição concluída em verde `100%`)

### Variável de ambiente de SEO (Build-time)

- `KCM_LOADING_MODE` (opcional): modo do loading, `sober` (padrão, spinner neutro e sem tempo mínimo) ou `festive` (diabinho, frase e tempo mínimo de 1600 ms no loading inicial; nos dias festivos muda só a frase). O loading entre rotas usa sempre o spinner, nos dois modos. Vazio mantém `loading.mode` do `ui-behavior.json`; qualquer outro valor, inclusive `auto`, falha o build. Processada por `scripts/boot-loader-mode-updater.js`, que grava `data-kcm-loader` no `<html>` do `src/index.html` (splash só HTML e CSS, sem JS; `npm start` e `npm run build` aplicam o modo via `prestart`/`prebuild`). Repassada pelo CI, pelo Azure Static Web Apps e pelo `Dockerfile` (`ARG KCM_LOADING_MODE`, sem default).
- `KCM_SITE_URL` (opcional): URL pública do site (https; http só em localhost), sem barra final. Processada por `scripts/site-url-config-updater.js`, grava `siteUrl` em `environment.prod.ts` e alimenta canonical, `og:url` por rota e o `sitemap.xml`/`robots.txt` gerados no prebuild. Vazio ou ausente mantém o valor já gravado no `environment`. Repassada pelo CI, pelo Azure Static Web Apps e pelo `Dockerfile` (`ARG KCM_SITE_URL`, sem default).

---

## Documentação Técnica do Projeto

1. **[Regras de negócio](../docs/README.md)** e **[referência técnica](../docs/README-TECNICO.md):** produto de um lado; stack, pacotes, portas e guias de implementação do outro.
2. **[Changelog de Alterações e Melhorias](../docs/CHANGELOG.md):** histórico detalhado das entregas recentes.
3. **[Arquitetura do Sistema](../docs/ARCHITECTURE.md):** camadas, diagramas Mermaid, decisões técnicas e catálogo de dependências.
4. **[Diretrizes do Projeto (PROJECT_GUIDELINES)](../docs/PROJECT_GUIDELINES.md):** regras 4+1, Jest, i18n, acessibilidade e governança Git (`R-GOV-GIT`).
5. **[Levantamento Funcional e Técnico](../docs/Features/LEVANTAMENTO_FUNCIONAL_TECNICO.md)** · **[Plano Frontend](../docs/Features/PLANO_IMPLEMENTACAO_FRONTEND.md)** · **[Progresso](../docs/Features/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)**.
