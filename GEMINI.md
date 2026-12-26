# KinkConsentManager

Regra raiz injetada automaticamente no Gemini / Antigravity e nos subagentes em `.agents/agents/`. Confirme sempre o código ativo antes de planejar, editar ou revisar.

## Leitura obrigatória (nesta ordem)

1. `docs/README.md` — propósito, funcionalidades, regras de negócio e jornada.
2. `docs/ARCHITECTURE.md` — camadas, contratos, rotas, i18n, persistência, exportação e backend.
3. `docs/PROJECT_GUIDELINES.md` — regras de implementação, testes, i18n, 4+1 e governança.
4. `docs/README-TECNICO.md` — stack, comandos, portas, testes e containers.
5. `docs/Features/<Feature>/` — obrigatório quando a demanda citar uma feature.

## Hierarquia em divergências

1. Código ativo (`frontend/` e `backend/`)
2. `docs/PROJECT_GUIDELINES.md`
3. `docs/ARCHITECTURE.md` e `docs/Features/`
4. Guias em `docs/SonarAndUpdate/{Frontend,Backend}/`
5. `docs/Blueprint.md` (só para o que ainda não foi entregue)

## Estrutura

- `frontend/`: Angular 22 (`frontend/src/app/{core,layouts,shared,features}`).
- i18n FE: `frontend/src/assets/i18n/{common,questions,questions/groups,pages}` (`pt-BR`, `en-US`, `es-ES`).
- Schema: `frontend/src/assets/schemas/checklist-v1.json`.
- `backend/`: .NET 10 (`backend/APIs/KinkConsentManager.API`, `backend/Core/KinkConsentManager.Core`, `*.Tests`).
- i18n BE: `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`.

## Regras inegociáveis

- Código, símbolos e nomes de testes em inglês; documentação e `// Cenário:` em português.
- Textos visíveis, `aria-label` e `title` só via i18n, com paridade em `pt-BR`, `en-US` e `es-ES`.
- Componente novo/refatorado: padrão 4+1, `OnPush`, `inject()`, Signals, sem template inline.
- Testes Jest (FE, zoneless, AAA, `fixture.componentRef.setInput(...)`) e NUnit (BE, AAA) acompanham a mudança.
- Nunca versionar segredos; `appsettings.Development.json` é local e fica fora do diff.
- `R-GOV-GIT`: proibido `git commit`, `git push`, `git reset`, `git checkout`, criar branch ou abrir PR.
- Eficiência no Antigravity: agrupe leituras (`read_file`) e edições independentes em paralelo no mesmo turno.
- Monitor 3D de agentes: o `orquestrador` segue `monitoragent/ORQUESTRADOR_INSTRUCOES_GEMINI.md` e mantém `monitoragent/agents-status.json` atualizado com `"source": "gemini"`, de preferência via `node monitoragent/gemini-sync.mjs --agent <id> --status <status>`.

## Comandos oficiais (Windows PowerShell 5.1: `npm.cmd`, `npx.cmd`, `ng.cmd`; sem `&&` — valide `$LASTEXITCODE` ao usar `;`)

**Frontend (`frontend/`):**
```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod
```

**Backend (`backend/`):**
```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

Rode só o escopo alterado em mudanças localizadas, e a suíte completa quando cruzar camadas, i18n, schema ou contratos.

## Subagentes (`.agents/agents/`)

- `orquestrador`: coordena demandas e delega aos subagentes abaixo.
- `arquiteto`: diagnostica e planeja em blocos (somente leitura).
- `implementador`: implementa blocos aprovados e testa o escopo alterado.
- `ux`: revisa UX/UI desktop/mobile/PWA após FE; **só com aprovação explícita do PO no prompt**.
- `auxiliar`: validação oficial (build, testes, subida) e tarefas mecânicas; reporta sem corrigir.
- `qa`: sobe a aplicação e executa integração/E2E; reporta `APROVADO`/`REPROVADO` sem editar.
- `redator`: propõe textos institucionais em linguagem simples (3 culturas) em tabela, sem editar.
- `revisor`: audita `git diff`, `git status`, segurança/LGPD, testes e relatórios.
- `sonar`: diagnostica e corrige issues do SonarQube/SonarCloud, Roslyn e TypeScript (BE/FE).
- `especialista`: causa raiz em casos críticos; **só com aprovação explícita do usuário**.

**Fluxo:** `arquiteto` → `implementador` → [`ux` se FE + aval explícito do PO] → `auxiliar` → `qa` (se aplicável) → `revisor` → commit manual.
