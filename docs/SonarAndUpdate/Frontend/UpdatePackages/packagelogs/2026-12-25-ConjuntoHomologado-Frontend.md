# Conjunto Homologado — Ciclo 2026-12-25 (KinkConsentManager Frontend V1)

**Data:** 2026-12-25  
**Guia Genérico Base:** [GuiaGenericoAtualizacaoPacotesFrontend.md](../GuiaGenericoAtualizacaoPacotesFrontend.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManagerUI.md](../GuiaAtualizacaoPacotes-KinkConsentManagerUI.md)  
**Ciclo Anterior:** [2026-12-16-ConjuntoHomologado-Frontend.md](./2026-12-16-ConjuntoHomologado-Frontend.md)  
**Escopo Oficial V1:** Aplicação única em [frontend/](../../../../frontend) (`kinkconsentmanager` — Checklist, Exportação, Auth UI, Share e Landing).  
**Runtime Verificado:** Node `24.17.0` · npm `11.13.0` (`packageManager` `npm@11.14.1`) · Angular CLI `22.3.2` · Angular Core `22.3.4` · Angular Material/CDK `22.3.5`

---

## 1. Matriz de Dependências Homologadas (`frontend/package.json`)

### 1.1 Dependências de Produção (`dependencies`)

| Pacote | Versão Declarada | Resolvido | Status / Observações |
| ------ | ---------------- | --------- | -------------------- |
| `@angular/common` | `^22.3.4` | `22.3.4` | Core Angular 22 (Standalone + Signals + zoneless) |
| `@angular/compiler` | `^22.3.4` | `22.3.4` | Core Angular 22 |
| `@angular/core` | `^22.3.4` | `22.3.4` | Core Angular 22 — patch `22.3.4` |
| `@angular/forms` | `^22.3.4` | `22.3.4` | Reactive/Template Forms para Angular Material |
| `@angular/platform-browser` | `^22.3.4` | `22.3.4` | Runtime Browser Angular 22 |
| `@angular/router` | `^22.3.4` | `22.3.4` | Roteamento lazy (`/dashboard`, `/checklist`, `/checklist/export`, landing) |
| `@angular/cdk` | `^22.3.5` | `22.3.5` | Peer de `@angular/material` — patch `22.3.5` |
| `@angular/material` | `^22.3.5` | `22.3.5` | Design system UI — patch `22.3.5` |
| `@azure/msal-browser` | `^5.32.0` | `5.32.0` | Autenticação externa Microsoft MSAL — minor `5.32.0` |
| `@fortawesome/fontawesome-free` | `^7.3.1` | `7.3.1` | Ícones CSS/SVG Free |
| `@fortawesome/free-solid-svg-icons` | `^7.3.1` | `7.3.1` | Pacote SVG solid |
| `@fortawesome/free-brands-svg-icons` | `^7.3.1` | `7.3.1` | Pacote SVG brands |
| `@microsoft/applicationinsights-web` | `^3.4.8` | `3.4.8` | Telemetria lazy (Zero-Knowledge) |
| `@ngx-translate/core` | `^18.2.0` | `18.2.0` | i18n reativa — minor `18.2.0` |
| `@ngx-translate/http-loader` | `^18.2.0` | `18.2.0` | Loader HTTP (`assets/i18n/`) — minor `18.2.0` |
| `@popperjs/core` | `^2.11.8` | `2.11.8` | Posicionamento de popovers |
| `html-to-image` | `^1.11.13` | `1.11.13` | Exportação PNG client-side (**major `2.3.8` retido**) |
| `pdfmake` | `^0.3.16` | `0.3.16` | Exportação PDF (`addVirtualFileSystem`) |
| `rxjs` | `~7.8.0` | `7.8.2` | Programação reativa |
| `sweetalert2` | `^11.26.31` | `11.26.31` | Modais de confirmação / feedback — patch `11.26.31` |
| `tslib` | `^2.8.1` | `2.9.1` | Helpers TypeScript |

### 1.2 Dependências de Desenvolvimento (`devDependencies`)

| Pacote | Versão Declarada | Resolvido | Status / Observações |
| ------ | ---------------- | --------- | -------------------- |
| `@angular/build` | `^22.3.2` | `22.3.2` | Builder `@angular/build:application` |
| `@angular/cli` | `^22.3.2` | `22.3.2` | Angular CLI `22.3.2` |
| `@angular/compiler-cli` | `^22.3.4` | `22.3.4` | Compilador AOT / `strictTemplates` |
| `typescript` | `~6.0.2` | `6.0.3` | **Trava mantida:** peer `>=6.0 <6.1` do compiler-cli |
| `jest` | `^30.5.2` | `30.5.2` | Runner unitário |
| `jest-environment-jsdom` | `^30.5.2` | `30.5.2` | Environment jsdom |
| `jest-preset-angular` | `^17.0.3` | `17.0.3` | Preset Angular 22 zoneless |
| `@types/jest` | `^30.0.0` | `30.0.0` | Tipagens Jest |
| `@types/node` | `^26.6.12` | `26.6.12` | Tipagens Node |
| `@types/pdfmake` | `^0.3.6` | `0.3.6` | Tipagens `pdfmake` 0.3.x |
| `jest-junit` | `^17.0.0` | `17.0.0` | JUnit XML |
| `jest-html-reporter` | `^4.4.3` | `4.4.3` | HTML report |
| `jest-sonar` | `^0.2.16` | `0.2.16` | Sonar XML |
| `jest-stare` | `^2.5.3` | `2.5.3` | Relatório jest-stare |
| `jest-html-reporters` | `^3.1.7` | `3.1.7` | Relatório HTML alternativo — **major `4.0.0` retido** |
| `jsdom` | `^28.0.0` | `28.1.0` | **Trava major:** não subir para `31.x` neste ciclo |
| `prettier` | `^3.10.3` | `3.10.3` | Formatação |

### 1.3 Travas deliberadas neste ciclo

| Pacote | Latest disponível | Decisão |
| ------ | ----------------- | ------- |
| `typescript` | `7.1.2` | Manter `~6.0.2` (exigência do `@angular/compiler-cli` 22.3) |
| `jsdom` | `31.3.0` | Manter `^28.0.0` até validar peer/compat com `jest-environment-jsdom` 30 |
| `html-to-image` | `2.3.8` | Manter `^1.11.13` (major breaking; ciclo dedicado para export PNG) |
| `jest-html-reporters` | `4.0.0` | Manter `^3.1.7` (major breaking; ciclo dedicado) |

### 1.4 Mudanças vs ciclo `2026-12-16`

| Pacote | Antes | Agora |
| ------ | ----- | ----- |
| `@angular/common`, `compiler`, `core`, `forms`, `platform-browser`, `router`, `compiler-cli` | `22.3.3` | **`22.3.4`** |
| `@angular/cdk`, `@angular/material` | `22.3.4` | **`22.3.5`** |
| `@angular/build`, `@angular/cli` | `22.3.1` | **`22.3.2`** |
| `@azure/msal-browser` | `5.31.2` | **`5.32.0`** |
| `@ngx-translate/core`, `@ngx-translate/http-loader` | `18.1.0` | **`18.2.0`** |
| `sweetalert2` | `11.26.28` | **`11.26.31`** |

---

## 2. Validações e Evidências Executadas em `2026-12-25`

### 2.1 Compilação TypeScript Estrita, Formatação, i18n, Documentos Legais e Produção

```text
1. TypeScript App & Spec (strict: true, strictTemplates: true):
   npx.cmd tsc -p tsconfig.app.json --noEmit  -> 0 erros
   npx.cmd tsc -p tsconfig.spec.json --noEmit -> 0 erros

2. Formatação e Paridade Estática:
   npx.cmd prettier --check "src/**/*.{ts,html,scss,json}" -> All matched files use Prettier code style!
   npm.cmd run check:i18n                                 -> 932 chaves em 19 módulos sincronizadas (0 faltantes)
   npm.cmd run legal:docs:check                           -> Legal documents are up to date.

3. Build de Produção (npm.cmd run build:prod):
   Concluído com código de saída 0 em frontend/dist/kinkconsentmanager (12.150s)
   - Initial total: 1.34 MB raw (268.68 kB transfer)
   - Lazy chunks: checklist-routes, export-routes, profile-routes,
                  landing-routes, pdfmake, vfs_fonts,
                  applicationinsights-web, sweetalert2-all,
                  background-tasks-worker
```

### 2.2 Testes Automatizados e Cobertura (`npm.cmd run test:ci`)

```text
Runner: Jest 30.5.2 + jest-preset-angular 17.0.3 + jest-environment-jsdom 30.5.2 (zoneless)
Test Suites: 269 passed, 269 total
Tests:       2588 passed, 2588 total (0 failed, 51.063s)
Coverage Global (All files):
  - Statements: 92.93% (13386/14404)
  - Branches:   81.23% (5807/7148)
  - Functions:  93.41% (2937/3144)
  - Lines:      92.81% (12719/13704)
```

### 2.3 Auditoria de Segurança e Outdated

```text
npm.cmd audit --omit=dev  -> found 0 vulnerabilities
```

---

## 3. Conclusão

A aplicação frontend do **KinkConsentManager** foi atualizada e revalidada em `2026-12-25` com **0 vulnerabilidades de produção**, **269/269 suítes (2588/2588 testes)** aprovadas e build de produção limpo.
