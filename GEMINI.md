# KinkConsentManager

Regra raiz carregada pelo Gemini / Antigravity e pelos subagentes em `.agents/agents/`. Confirme sempre o código ativo antes de planejar, alterar ou revisar.

## Leitura obrigatória (nesta ordem)

1. `docs/README.md` — propósito, funcionalidades, regras de negócio e jornada.
2. `docs/ARCHITECTURE.md` — camadas, contratos, rotas, i18n, persistência, exportação e backend.
3. `docs/PROJECT_GUIDELINES.md` — regras obrigatórias de implementação, testes, i18n, 4+1 e governança.
4. `docs/README-TECNICO.md` — stack, comandos, portas, testes e containers.
5. `docs/Features/<Feature>/` — obrigatório quando a demanda citar uma feature.

## Hierarquia em caso de divergência

1. Código ativo (`frontend/` e `backend/`)
2. `docs/PROJECT_GUIDELINES.md`
3. `docs/ARCHITECTURE.md` e `docs/Features/`
4. Guias em `docs/Frontend/` e `docs/Backend/`
5. `docs/Blueprint.md` (apenas para o que ainda não foi entregue)

## Estrutura do projeto

- `frontend/`: SPA Angular 22 (`frontend/src/app/{core,layouts,shared,features}`).
- i18n FE: `frontend/src/assets/i18n/{common,questions,questions/groups,pages}` (`pt-BR`, `en-US`, `es-ES`).
- Schema: `frontend/src/assets/schemas/checklist-v1.json`.
- `backend/`: API .NET 10 (`backend/APIs/KinkConsentManager.API`), domínio (`backend/Core/KinkConsentManager.Core`), testes (`*.Tests`).
- i18n BE: `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`.

## Regras inegociáveis

- Código, identificadores e nomes de testes em inglês; documentação e `// Cenário:` em português.
- Textos visíveis, `aria-label` e `title` apenas via i18n, com paridade em `pt-BR`, `en-US` e `es-ES`.
- Componente novo/refatorado: padrão 4+1, `OnPush`, `inject()`, Signals, sem template inline.
- Testes Jest (FE, zoneless, AAA, `fixture.componentRef.setInput(...)`) e NUnit (BE, AAA) acompanham a alteração.
- Nunca versionar segredos; `appsettings.Development.json` é local e fica fora do diff.
- `R-GOV-GIT`: nunca executar `git commit`, `git push`, `git reset`, `git checkout`, criar branch ou abrir PR.

## Comandos oficiais (Windows PowerShell 5.1: use `npm.cmd`, `npx.cmd`, `ng.cmd` e `;` em vez de `&&`)

**Frontend** (em `frontend/`):
```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit; npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod
```

**Backend** (em `backend/`):
```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

Rode apenas o escopo alterado em mudanças localizadas e a suíte completa quando cruzar camadas, i18n, schema ou contratos.

## Subagentes (`.agents/agents/`)

- `orquestrador`: coordena demandas e delega aos subagentes abaixo.
- `arquiteto`: diagnostica e entrega o plano em blocos (somente leitura).
- `implementador`: implementa blocos aprovados e roda build/testes do escopo alterado.
- `auxiliar`: validação oficial (build, testes, subida) e tarefas mecânicas; reporta sem corrigir.
- `ux`: revisão de UX/UI (desktop/mobile/PWA) após alterações de FE; **somente com aprovação explícita do PO no prompt**.
- `qa`: sobe a aplicação e executa testes de integração/E2E; reporta `APROVADO`/`REPROVADO` sem editar código.
- `redator`: reescreve textos institucionais em linguagem simples nas 3 culturas, entregando tabela sem editar arquivos.
- `revisor`: audita `git diff`, `git status`, segurança/LGPD, testes e relatórios antes do commit manual.
- `especialista`: causa raiz em casos críticos (P0/segurança/recorrência); **somente com aprovação explícita do usuário**.

**Fluxo:** `arquiteto` → `implementador` → [`ux` se FE + aprovação explícita do PO] → `auxiliar` → `qa` (quando aplicável) → `revisor` → commit manual.
