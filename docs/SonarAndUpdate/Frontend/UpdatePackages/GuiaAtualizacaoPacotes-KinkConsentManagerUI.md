# Guia de Atualização de Pacotes — KinkConsentManager UI

**Documento:** Guia operacional específico da aplicação frontend V1  
**Projeto:** [frontend/](../../../frontend) (`kinkconsentmanager` — Angular 22.3.4 + Angular Material 22.3.5 + Jest 30)  
**Manifesto:** [package.json](../../../frontend/package.json)  
**Lockfile:** [package-lock.json](../../../frontend/package-lock.json)  
**Runtime Verificado:** Node `24.17.0` · npm `11.13.0` (`packageManager` `npm@11.14.1`) · Angular CLI `22.3.2` · Core `22.3.4` · Material/CDK `22.3.5`  
**Guia-Base Genérico:** [GuiaGenericoAtualizacaoPacotesFrontend.md](./GuiaGenericoAtualizacaoPacotesFrontend.md)  
**Ciclo Homologado de Referência:** [2026-12-25-ConjuntoHomologado-Frontend.md](./packagelogs/2026-12-25-ConjuntoHomologado-Frontend.md)  
**Data:** 2026-12-25  

---

## 1. Contexto Arquitetural do Projeto

O **KinkConsentManager UI** é uma SPA **100% client-side** (V1 Checklist + Exportação + Auth/Share UI + Landing) desenvolvida sobre **Angular 22** (Standalone Components + Signals + `OnPush` + zoneless), **Angular Material 22.3.5**, **Font Awesome 7**, **`@ngx-translate/core` 18.2**, **`html-to-image`**, **`pdfmake` 0.3.16**, **`sweetalert2`** e **`@popperjs/core`**. A suíte de testes automatizados utiliza **Jest 30** com **`jest-preset-angular` 17** e **`jsdom` 28**, totalizando **2588 testes em 269 suítes `.spec.ts`**.

```mermaid
flowchart TD
    subgraph Core["1. Core Framework & Build Angular 22.3"]
        A1["@angular/core / common / forms / router ^22.3.4"]
        A2["@angular/cli & @angular/build ^22.3.2"]
        A3["TypeScript ~6.0.2 & Node 24"]
    end

    subgraph UIComponents["2. Design System e Exportacao Client-Side"]
        B1["Angular Material ^22.3.5 & @angular/cdk ^22.3.5"]
        B2["Font Awesome ^7.3.1, sweetalert2 ^11.26.31, @popperjs/core"]
        B3["html-to-image ^1.11.13 & pdfmake ^0.3.16"]
    end

    subgraph I18nAndReactive["3. Reatividade e Internacionalizacao"]
        C1["@ngx-translate/core ^18.2.0 & http-loader ^18.2.0"]
        C2["RxJS ~7.8.0 & Angular Signals"]
    end

    subgraph QualityAndTests["4. Qualidade, Testes e Cobertura"]
        D1["Jest ^30.5.2, jest-preset-angular ^17.0.3 & jest-environment-jsdom ^30.5.2"]
        D2["jsdom ^28.0.0, @types/jest ^30.0.0 & @types/pdfmake ^0.3.6"]
        D3["Prettier ^3.10.3, Sonar XML/LCOV & Reporters HTML/JUnit"]
    end

    Core --> UIComponents
    Core --> I18nAndReactive
    Core --> QualityAndTests
```

---

## 2. Inventário de Dependências e Blocos Tecnológicos

### Bloco A — Core Framework e CLI (Angular 22.3)
- `@angular/common`, `@angular/compiler`, `@angular/core`, `@angular/forms`, `@angular/platform-browser`, `@angular/router` (`^22.3.4`)
- `@angular/compiler-cli` (`^22.3.4`)
- `@angular/build`, `@angular/cli` (`^22.3.2` — latest publicado no npm neste ciclo)
- `rxjs` (`~7.8.0`), `tslib` (`^2.8.1`)

### Bloco B — Design System e UI (Angular Material 22.3)
- `@angular/material` (`^22.3.5`), `@angular/cdk` (`^22.3.5`)
- `@fortawesome/fontawesome-free`, `@fortawesome/free-solid-svg-icons`, `@fortawesome/free-brands-svg-icons` (`^7.3.1`)
- `sweetalert2` (`^11.26.31`), `@popperjs/core` (`^2.11.8`)
- *Ponto de atenção:* manter Material e CDK na mesma minor; validar temas MDC e tokens `--kcm-*` após upgrades.

### Bloco C — Internacionalização, Telemetria e Exportação Client-Side
- `@ngx-translate/core` / `@ngx-translate/http-loader` (`^18.2.0`) — API standalone `provideTranslateService` + loader composto.
- `@microsoft/applicationinsights-web` (`^3.4.8`) — telemetria lazy Zero-Knowledge.
- `html-to-image` (`^1.11.13`) — PNG (**major `2.3.8` retido**).
- `pdfmake` (`^0.3.16`) + `@types/pdfmake` (`^0.3.6`) — PDF via `addVirtualFileSystem`.

### Bloco D — Tooling e TypeScript
- `typescript` (`~6.0.2` — **Trava**: peer `>=6.0 <6.1` do `@angular/compiler-cli` 22)
- `prettier` (`^3.10.3`)

### Bloco E — Suíte de Testes Automatizados (Jest 30 + `jest-preset-angular` 17 + jsdom 28)
- `jest`, `jest-environment-jsdom` (`^30.5.2`), `jest-preset-angular` (`^17.0.3`), `@types/jest` (`^30.0.0`), `@types/node` (`^26.6.12`), `jsdom` (`^28.0.0` — **não subir major neste ciclo**).
- Reporters: `jest-junit`, `jest-html-reporter`, `jest-sonar`, `jest-stare`, `jest-html-reporters`.
- *Ponto de atenção:* app zoneless (`setupZonelessTestEnv()`); revisar `transformIgnorePatterns` a cada major ESM (`@angular`, `@ngx-translate`, Material).

---

## 3. Política de `overrides` no `package.json`

Atualmente [frontend/package.json](../../../frontend/package.json) **não necessita de `overrides`**. Vulnerabilidades moderate residuais ficam na cadeia **Jest/dev** (`glob`/`minimatch`); não aplicar `npm audit fix --force`. Documentar o motivo antes de adicionar `overrides`.

---

## 4. Procedimento Operacional Passo a Passo (Windows PowerShell)

> **Nota de Ambiente:** Em ambientes Windows onde a ExecutionPolicy bloqueia scripts `.ps1`, utilizar sempre `npm.cmd`, `npx.cmd` e `ng.cmd`.

### Passo 1: Diagnóstico e Levantamento Baseline

```powershell
Set-Location "c:\git\kinkconsentmanager\frontend"

node -v
npm.cmd -v
npm.cmd outdated
npm.cmd audit --omit=dev
```

### Passo 2: Aplicação Coesa das Atualizações

Atualizar [frontend/package.json](../../../frontend/package.json) por blocos coesos (Angular core/CLI/Material/CDK juntos; Font Awesome juntos; `jest` + `jest-environment-jsdom` + `jest-preset-angular` juntos) e sincronizar o lockfile:

```powershell
npm.cmd install
```

### Passo 3: Validação de Tipos Estritos e Formatação

```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
```

### Passo 4: Execução da Suíte Completa (Testes + Cobertura LCOV)

```powershell
npm.cmd run test:ci
npm.cmd run test:coverage
```

- **Resultados Esperados (Baseline `2026-12-25`):**
  - **Suítes:** `269` aprovadas (`100%`)
  - **Testes unitários:** `2588` aprovados / `0` falhas
  - **Cobertura:** preservar tendência `~92%+` Lines/Statements e gerar `coverage/lcov.info`, `coverage/sonar/sonar-report.xml` e `coverage/junit/test-results.xml`

### Passo 5: Compilação de Produção

```powershell
npm.cmd run build:prod
```

- **Verificações pós-build em `frontend/dist/kinkconsentmanager/browser/`:**
  - Bundles gerados (`main-*.js`, `styles-*.css`) + chunks lazy (`checklist-routes`, `export-routes`, `dashboard-routes`, `pdfmake`, `vfs_fonts`).
  - Assets copiados: `assets/schemas/checklist-v1.json`, `assets/i18n/pt-BR.json` e `assets/i18n/en-US.json`.

### Passo 6: Smoke Test Local e Container

```powershell
npm.cmd start
# ou via Docker Compose:
# docker compose up --build
```

- Validar em `http://localhost:4200/` (ou `http://localhost:8082/` no Nginx):
  - `/dashboard`, `/checklist`, preenchimento, i18n `pt-BR` ↔ `en-US`, temas Material/tokens.
  - Em `/checklist/export`: prévia e downloads PNG, PDF, JSON Draft e CSV.

---

## 5. Checklist de Entrega e Homologação

- [ ] `npm.cmd ci` executa do zero com `0` erros `ERESOLVE`.
- [ ] `npx.cmd tsc -p tsconfig.app.json --noEmit` e `tsconfig.spec.json` passam com `0` erros.
- [ ] `npm.cmd run test:ci` conclui com **2588/2588 testes aprovados (100%)**.
- [ ] `npm.cmd run test:coverage` gera `coverage/lcov.info` e `coverage/sonar/sonar-report.xml`.
- [ ] `npm.cmd run build:prod` conclui sem erros e emite `assets/schemas/` e `assets/i18n/`.
- [ ] `npm.cmd audit --omit=dev` reporta `0` vulnerabilidades High/Critical.
- [ ] **Governança Git:** Nenhuma operação autônoma de `commit`, `push`, `branch` ou `PR`.

---

## 6. Plano de Rollback

```powershell
Set-Location "c:\git\kinkconsentmanager\frontend"

# Restaurar manifests originais sob orientação do desenvolvedor, depois limpar e reinstalar:
Remove-Item -Recurse -Force node_modules
npm.cmd ci

npm.cmd run test:ci
npm.cmd run build:prod
```

---

## 7. Referências Internas

- [frontend/package.json](../../../frontend/package.json) — Manifesto de dependências e scripts
- [frontend/jest.config.js](../../../frontend/jest.config.js) — Configuração do Jest 30, `jest-preset-angular` e reporters
- [frontend/src/setup-jest.ts](../../../frontend/src/setup-jest.ts) — Setup zoneless e polyfills `jsdom`
- [frontend/angular.json](../../../frontend/angular.json) — Configuração do build/serve Angular CLI
- [GuiaGenericoAtualizacaoPacotesFrontend.md](./GuiaGenericoAtualizacaoPacotesFrontend.md) — Processo genérico master
- [2026-12-25-ConjuntoHomologado-Frontend.md](./packagelogs/2026-12-25-ConjuntoHomologado-Frontend.md) — Matriz homologada atual
- [2026-12-16-ConjuntoHomologado-Frontend.md](./packagelogs/2026-12-16-ConjuntoHomologado-Frontend.md) — Ciclo histórico anterior
- [2026-12-05-ConjuntoHomologado-Frontend.md](./packagelogs/2026-12-05-ConjuntoHomologado-Frontend.md) — Ciclo histórico anterior
- [2026-11-29-ConjuntoHomologado-Frontend.md](./packagelogs/2026-11-29-ConjuntoHomologado-Frontend.md) — Ciclo histórico anterior
- [2026-11-22-ConjuntoHomologado-Frontend.md](./packagelogs/2026-11-22-ConjuntoHomologado-Frontend.md) — Ciclo histórico mais antigo
