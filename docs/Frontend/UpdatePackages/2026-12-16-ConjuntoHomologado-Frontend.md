# Conjunto Homologado — Ciclo 2026-12-16 (KinkConsentManager Frontend V1)

**Data:** 2026-12-16  
**Guia Genérico Base:** [GuiaGenericoAtualizacaoPacotesFrontend.md](./GuiaGenericoAtualizacaoPacotesFrontend.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManagerUI.md](./GuiaAtualizacaoPacotes-KinkConsentManagerUI.md)  
**Ciclo Anterior:** [2026-12-05-ConjuntoHomologado-Frontend.md](./2026-12-05-ConjuntoHomologado-Frontend.md)  
**Escopo Oficial V1:** Aplicação única em [frontend/](../../../frontend) (`kinkconsentmanager` — Checklist, Exportação, Auth UI, Share e Landing).  
**Runtime Verificado:** Node `24.17.0` · npm `11.13.0` (`packageManager` `npm@11.14.1`) · Angular CLI `22.3.1` · Angular Core `22.3.3` · Angular Material/CDK `22.3.4`

---

## 1. Matriz de Dependências Homologadas (`frontend/package.json`)

### 1.1 Dependências de Produção (`dependencies`)

| Pacote | Versão Declarada | Resolvido | Status / Observações |
| ------ | ---------------- | --------- | -------------------- |
| `@angular/common` | `^22.3.3` | `22.3.3` | Core Angular 22 (Standalone + Signals + zoneless) |
| `@angular/compiler` | `^22.3.3` | `22.3.3` | Core Angular 22 |
| `@angular/core` | `^22.3.3` | `22.3.3` | Core Angular 22 — patch `22.3.3` |
| `@angular/forms` | `^22.3.3` | `22.3.3` | Reactive/Template Forms para Angular Material |
| `@angular/platform-browser` | `^22.3.3` | `22.3.3` | Runtime Browser Angular 22 |
| `@angular/router` | `^22.3.3` | `22.3.3` | Roteamento lazy (`/dashboard`, `/checklist`, `/checklist/export`, landing) |
| `@angular/cdk` | `^22.3.4` | `22.3.4` | Peer de `@angular/material` — patch `22.3.4` |
| `@angular/material` | `^22.3.4` | `22.3.4` | Design system UI — patch `22.3.4` |
| `@azure/msal-browser` | `^5.31.2` | `5.31.2` | Autenticação externa Microsoft MSAL |
| `@fortawesome/fontawesome-free` | `^7.3.1` | `7.3.1` | Ícones CSS/SVG Free |
| `@fortawesome/free-solid-svg-icons` | `^7.3.1` | `7.3.1` | Pacote SVG solid |
| `@fortawesome/free-brands-svg-icons` | `^7.3.1` | `7.3.1` | Pacote SVG brands |
| `@microsoft/applicationinsights-web` | `^3.4.8` | `3.4.8` | Telemetria lazy (Zero-Knowledge) — patch `3.4.8` |
| `@ngx-translate/core` | `^18.1.0` | `18.1.0` | i18n reativa |
| `@ngx-translate/http-loader` | `^18.1.0` | `18.1.0` | Loader HTTP (`assets/i18n/`) |
| `@popperjs/core` | `^2.11.8` | `2.11.8` | Posicionamento de popovers |
| `html-to-image` | `^1.11.13` | `1.11.13` | Exportação PNG client-side |
| `pdfmake` | `^0.3.16` | `0.3.16` | Exportação PDF (`addVirtualFileSystem`) |
| `rxjs` | `~7.8.0` | `7.8.2` | Programação reativa |
| `sweetalert2` | `^11.26.28` | `11.26.28` | Modais de confirmação / feedback — patch `11.26.28` |
| `tslib` | `^2.8.1` | `2.9.1` | Helpers TypeScript |

### 1.2 Dependências de Desenvolvimento (`devDependencies`)

| Pacote | Versão Declarada | Resolvido | Status / Observações |
| ------ | ---------------- | --------- | -------------------- |
| `@angular/build` | `^22.3.1` | `22.3.1` | Builder `@angular/build:application` |
| `@angular/cli` | `^22.3.1` | `22.3.1` | Angular CLI `22.3.1` |
| `@angular/compiler-cli` | `^22.3.3` | `22.3.3` | Compilador AOT / `strictTemplates` |
| `typescript` | `~6.0.2` | `6.0.3` | **Trava mantida:** peer `>=6.0 <6.1` do compiler-cli |
| `jest` | `^30.5.2` | `30.5.2` | Runner unitário |
| `jest-environment-jsdom` | `^30.5.2` | `30.5.2` | Environment jsdom |
| `jest-preset-angular` | `^17.0.3` | `17.0.3` | Preset Angular 22 zoneless |
| `@types/jest` | `^30.0.0` | `30.0.0` | Tipagens Jest |
| `@types/node` | `^26.6.12` | `26.6.12` | Tipagens Node — patch `26.6.12` |
| `@types/pdfmake` | `^0.3.6` | `0.3.6` | Tipagens `pdfmake` 0.3.x — patch `0.3.6` |
| `jest-junit` | `^17.0.0` | `17.0.0` | JUnit XML |
| `jest-html-reporter` | `^4.4.3` | `4.4.3` | HTML report |
| `jest-sonar` | `^0.2.16` | `0.2.16` | Sonar XML |
| `jest-stare` | `^2.5.3` | `2.5.3` | Relatório jest-stare |
| `jest-html-reporters` | `^3.1.7` | `3.1.7` | Relatório HTML alternativo — **não subir major `4.x` neste ciclo** |
| `jsdom` | `^28.0.0` | `28.1.0` | **Trava major:** não subir para `31.x` neste ciclo |
| `prettier` | `^3.10.3` | `3.10.3` | Formatação — patch `3.10.3` |

### 1.3 Travas deliberadas neste ciclo

| Pacote | Latest disponível | Decisão |
| ------ | ----------------- | ------- |
| `typescript` | `7.0.2` | Manter `~6.0.2` (exigência do `@angular/compiler-cli` 22.3) |
| `jsdom` | `31.3.0` | Manter `^28.0.0` até validar peer/compat com `jest-environment-jsdom` 30 |
| `jest-html-reporters` | `4.0.0` | Manter `^3.1.7` (major breaking; ciclo dedicado) |

### 1.4 Mudanças vs ciclo `2026-12-05`

| Pacote | Antes | Agora |
| ------ | ----- | ----- |
| `@angular/common`, `compiler`, `core`, `forms`, `platform-browser`, `router`, `compiler-cli` | `22.3.2` | `22.3.3` |
| `@angular/cdk`, `@angular/material` | `22.3.2` | `22.3.4` |
| `@angular/build`, `@angular/cli` | `22.3.0` | `22.3.1` |
| `@azure/msal-browser` | *(adicionado ao manifesto)* | `5.31.2` |
| `@microsoft/applicationinsights-web` | `3.4.6` | `3.4.8` |
| `sweetalert2` | `11.26.26` | `11.26.28` |
| `@types/node` | `26.6.11` | `26.6.12` |
| `@types/pdfmake` | `0.3.5` | `0.3.6` |
| `prettier` | `3.10.2` | `3.10.3` |

---

## 2. Validações e Evidências Executadas em `2026-12-16`

### 2.1 Compilação TypeScript Estrita e Produção

```text
1. TypeScript App & Spec (strict: true, strictTemplates: true):
   npx.cmd tsc -p tsconfig.app.json --noEmit  -> 0 erros
   npx.cmd tsc -p tsconfig.spec.json --noEmit -> 0 erros

2. Build de Produção (npm.cmd run build:prod):
   Concluído com código de saída 0 em frontend/dist/kinkconsentmanager (8.326s)
   - Initial total: 1.19 MB raw (239.24 kB transfer)
   - Lazy chunks: checklist-routes, export-routes, profile-routes,
                  landing-routes, pdfmake, vfs_fonts,
                  applicationinsights-web, sweetalert2-all,
                  background-tasks-worker
```

### 2.2 Testes Automatizados e Cobertura (`npm.cmd run test:ci`)

```text
Runner: Jest 30.5.2 + jest-preset-angular 17.0.3 + jest-environment-jsdom 30.5.2 (zoneless)
Test Suites: 180 passed, 180 total
Tests:       1131 passed, 1131 total (0 failed, 25.995s)
Coverage Global (All files):
  - Statements: 90.34% (10311/11413)
  - Branches:   75.67% (4174/5516)
  - Functions:  91.07% (2275/2498)
  - Lines:      90.16% (9828/10900)
```

### 2.3 Auditoria de Segurança e Outdated

```text
npm.cmd audit --omit=dev  -> found 0 vulnerabilities
npm.cmd install (full)    -> 19 moderate apenas em cadeia Jest/dev (minimatch/glob);
                             sem High/Critical; sem npm audit fix --force
npm.cmd outdated          -> apenas travas deliberadas:
                             typescript (6.0.3 / 7.0.2), jsdom (28.1.0 / 31.3.0),
                             jest-html-reporters (3.1.7 / 4.0.0)
```

---

## 3. Conclusão

- Baseline frontend homologado em `2026-12-16` com **Angular Core `22.3.3`**, **Material/CDK `22.3.4`**, **CLI/build `22.3.1`**, **`@microsoft/applicationinsights-web` `3.4.8`**, **`sweetalert2` `11.26.28`**, **`prettier` `3.10.3`**, **0 vulnerabilidades de produção**, **1131/1131 testes** em 180 suítes e `build:prod` limpo.
- Travas preservadas: `typescript` (`~6.0.2`), `jsdom` (`^28.0.0`) e `jest-html-reporters` (`^3.1.7`).
