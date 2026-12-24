# Conjunto Homologado — Ciclo 2026-12-05 (KinkConsentManager Frontend V1)

**Data:** 2026-12-05  
**Guia Genérico Base:** [GuiaGenericoAtualizacaoPacotesFrontend.md](./GuiaGenericoAtualizacaoPacotesFrontend.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManagerUI.md](./GuiaAtualizacaoPacotes-KinkConsentManagerUI.md)  
**Ciclo Anterior:** [2026-11-29-ConjuntoHomologado-Frontend.md](./2026-11-29-ConjuntoHomologado-Frontend.md)  
**Escopo Oficial V1:** Aplicação única em [frontend/](../../../frontend) (`kinkconsentmanager` — Checklist, Exportação, Auth UI, Share e Landing).  
**Runtime Verificado:** Node `24.17.0` · npm `11.13.0` (`packageManager` `npm@11.14.1`) · Angular CLI `22.3.0` · Angular Core/Material `22.3.2`

---

## 1. Matriz de Dependências Homologadas (`frontend/package.json`)

### 1.1 Dependências de Produção (`dependencies`)

| Pacote | Versão Declarada | Resolvido | Status / Observações |
| ------ | ---------------- | --------- | -------------------- |
| `@angular/common` | `^22.3.2` | `22.3.2` | Core Angular 22 (Standalone + Signals + zoneless) |
| `@angular/compiler` | `^22.3.2` | `22.3.2` | Core Angular 22 |
| `@angular/core` | `^22.3.2` | `22.3.2` | Core Angular 22 — patch `22.3.2` publicado no npm |
| `@angular/forms` | `^22.3.2` | `22.3.2` | Reactive/Template Forms para Angular Material |
| `@angular/platform-browser` | `^22.3.2` | `22.3.2` | Runtime Browser Angular 22 |
| `@angular/router` | `^22.3.2` | `22.3.2` | Roteamento lazy (`/dashboard`, `/checklist`, `/checklist/export`, landing) |
| `@angular/cdk` | `^22.3.2` | `22.3.2` | Peer de `@angular/material` |
| `@angular/material` | `^22.3.2` | `22.3.2` | Design system UI |
| `@fortawesome/fontawesome-free` | `^7.3.1` | `7.3.1` | Ícones CSS/SVG Free |
| `@fortawesome/free-solid-svg-icons` | `^7.3.1` | `7.3.1` | Pacote SVG solid |
| `@fortawesome/free-brands-svg-icons` | `^7.3.1` | `7.3.1` | Pacote SVG brands |
| `@microsoft/applicationinsights-web` | `^3.4.6` | `3.4.6` | Telemetria lazy (Zero-Knowledge) |
| `@ngx-translate/core` | `^18.1.0` | `18.1.0` | i18n reativa |
| `@ngx-translate/http-loader` | `^18.1.0` | `18.1.0` | Loader HTTP (`assets/i18n/`) |
| `@popperjs/core` | `^2.11.8` | `2.11.8` | Posicionamento de popovers |
| `html-to-image` | `^1.11.13` | `1.11.13` | Exportação PNG client-side |
| `pdfmake` | `^0.3.16` | `0.3.16` | Exportação PDF (`addVirtualFileSystem`) |
| `rxjs` | `~7.8.0` | `7.8.2` | Programação reativa |
| `sweetalert2` | `^11.26.26` | `11.26.26` | Modais de confirmação / feedback |
| `tslib` | `^2.8.1` | `2.9.1` | Helpers TypeScript |

### 1.2 Dependências de Desenvolvimento (`devDependencies`)

| Pacote | Versão Declarada | Resolvido | Status / Observações |
| ------ | ---------------- | --------- | -------------------- |
| `@angular/build` | `^22.3.0` | `22.3.0` | Builder `@angular/build:application` — **ainda sem `22.3.2` no npm** |
| `@angular/cli` | `^22.3.0` | `22.3.0` | Angular CLI `22.3.0` — **ainda sem `22.3.2` no npm** |
| `@angular/compiler-cli` | `^22.3.2` | `22.3.2` | Compilador AOT / `strictTemplates` |
| `typescript` | `~6.0.2` | `6.0.3` | **Trava mantida:** peer `>=6.0 <6.1` do compiler-cli |
| `jest` | `^30.5.2` | `30.5.2` | Runner unitário |
| `jest-environment-jsdom` | `^30.5.2` | `30.5.2` | Environment jsdom |
| `jest-preset-angular` | `^17.0.3` | `17.0.3` | Preset Angular 22 zoneless |
| `@types/jest` | `^30.0.0` | `30.0.0` | Tipagens Jest |
| `@types/node` | `^26.6.11` | `26.6.11` | Tipagens Node |
| `@types/pdfmake` | `^0.3.5` | `0.3.5` | Tipagens `pdfmake` 0.3.x |
| `jest-junit` | `^17.0.0` | `17.0.0` | JUnit XML |
| `jest-html-reporter` | `^4.4.3` | `4.4.3` | HTML report |
| `jest-sonar` | `^0.2.16` | `0.2.16` | Sonar XML |
| `jest-stare` | `^2.5.3` | `2.5.3` | Relatório jest-stare |
| `jest-html-reporters` | `^3.1.7` | `3.1.7` | Relatório HTML alternativo — **não subir major `4.x` neste ciclo** |
| `jsdom` | `^28.0.0` | `28.1.0` | **Trava major:** não subir para `31.x` neste ciclo |
| `prettier` | `^3.10.2` | `3.10.2` | Formatação |

### 1.3 Travas deliberadas neste ciclo

| Pacote | Latest disponível | Decisão |
| ------ | ----------------- | ------- |
| `typescript` | `7.0.2` | Manter `~6.0.2` (exigência do `@angular/compiler-cli` 22.3) |
| `jsdom` | `31.0.1` | Manter `^28.0.0` até validar peer/compat com `jest-environment-jsdom` 30 |
| `@angular/cli` / `@angular/build` | `22.3.0` | Manter `^22.3.0` até publicação de `22.3.2` no npm |
| `jest-html-reporters` | `4.0.0` | Manter `^3.1.7` (major breaking; smoke separado) |

### 1.4 Mudanças vs ciclo `2026-11-29`

| Pacote | Antes | Agora |
| ------ | ----- | ----- |
| `@angular/*` runtime + Material/CDK + `compiler-cli` | `22.3.0` | `22.3.2` |
| `pdfmake` | `0.3.15` | `0.3.16` |
| `prettier` | `3.10.1` | `3.10.2` |

---

## 2. Validações e Evidências Executadas em `2026-12-05`

### 2.1 Compilação TypeScript Estrita e Produção

```text
1. TypeScript App & Spec (strict: true, strictTemplates: true):
   npx.cmd tsc -p tsconfig.app.json --noEmit  -> 0 erros
   npx.cmd tsc -p tsconfig.spec.json --noEmit -> 0 erros
   (ajuste: chaves duplicadas a11yFontDecrease/Increase no
    header-a11y-menu.component.spec.ts)

2. Build de Produção (npm.cmd run build:prod):
   Concluído com código de saída 0 em frontend/dist/kinkconsentmanager (16.764s)
   - Initial total: 1.06 MB raw (215.23 kB transfer)
   - Lazy chunks: checklist-routes, export-routes, landing-routes,
                  download-routes, pdfmake, vfs_fonts,
                  applicationinsights-web, sweetalert2-all
```

### 2.2 Testes Automatizados e Cobertura (`npm.cmd run test:ci` / `test:coverage`)

```text
Runner: Jest 30.5.2 + jest-preset-angular 17.0.3 + jest-environment-jsdom 30.5.2 (zoneless)
Test Suites: 111 passed, 111 total
Tests:       432 passed, 432 total (0 failed, ~19–23s)
Coverage Global (All files):
  - Statements: 89.82% (6586/7332)
  - Branches:   72.88% (2537/3481)
  - Functions:  90.55% (1429/1578)
  - Lines:      89.56% (6260/6989)
Relatórios gerados:
  - frontend/coverage/lcov.info
  - frontend/coverage/sonar/sonar-report.xml
  - frontend/coverage/junit/test-results.xml
  - frontend/coverage/html/test-report.html
  - frontend/coverage/jest-stare/index.html
  - frontend/coverage/jest-html-reporters/test-report.html
```

### 2.3 Auditoria de Segurança

```text
npm.cmd audit --omit=dev  -> found 0 vulnerabilities
npm.cmd audit (full)      -> 19 moderate apenas em cadeia Jest/dev (minimatch/glob);
                             sem High/Critical; sem npm audit fix --force neste ciclo
```

---

## 3. Conclusão e Próximos Pontos de Atenção

- Baseline frontend homologado em `2026-12-05` com **Angular Core/Material/CDK `22.3.2`**, **CLI/build `22.3.0`**, **pdfmake `0.3.16`**, **Prettier `3.10.2`**, **0 vulnerabilidades de produção**, **432/432 testes** e `build:prod` limpo.
- **Ações recomendadas para o próximo ciclo:**
  1. Publicar/consumir `@angular/cli` / `@angular/build@22.3.2` assim que estiverem no npm.
  2. Avaliar bump controlado de `jsdom` 28 → 31 após smoke do Jest 30.
  3. Avaliar `jest-html-reporters` 3 → 4 em ciclo dedicado.
  4. Monitorar advisory `minimatch`/`glob` na cadeia Jest sem `npm audit fix --force`.
