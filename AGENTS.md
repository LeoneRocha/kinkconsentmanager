# KinkConsentManager

Vale para o Grok Build (Grok 4.7 ou superior) e os subagentes de `.grok/agents/`. Confirme no código ativo antes de planejar, implementar ou revisar.

As pastas `.claude/agents/` (Claude Code) e `.agents/agents/` (Gemini) ficam fora deste fluxo. Não as misture com `.grok/agents/`.

## Leitura obrigatória

Localize os títulos com Grep (`^#`) e leia só as seções ligadas à tarefa. Se o subagente definir leitura própria, ela substitui esta.

1. `docs/README.md`: funcionalidades entregues, regras de negócio e jornada das telas.
2. `docs/ARCHITECTURE.md`: camadas, contratos, rotas, i18n, persistência, exportação e backend.
3. `docs/PROJECT_GUIDELINES.md`: antes de planejar, alterar ou revisar código, leia as seções 1.4 a 1.7 (`R-GOV-*`) e 6 (padrões), mais 3 (backend), 4 (frontend) ou 5 (testes).
4. `docs/README-TECNICO.md`: stack, comandos, portas e containers.
5. `docs/Features/**/<Feature>/`: quando o pedido citar uma feature.

Em divergência, prevalece nesta ordem: código ativo; `PROJECT_GUIDELINES.md`; `ARCHITECTURE.md` e `docs/Features/`; guias de `docs/SonarAndUpdate/{Frontend,Backend}/`; `docs/Blueprint.md` (só o que ainda não foi entregue).

## Estrutura

- `frontend/`: SPA Angular 22, com `core/`, `layouts/`, `shared/` e `features/` em `frontend/src/app/`.
- i18n do frontend: `frontend/src/assets/i18n/`.
- Catálogo do checklist: `checklist-v1.json` (Mínima) e `checklist-v1-complete.json` (Completa), em `frontend/src/assets/schemas/`.
- `backend/`: API .NET 10 em `APIs/KinkConsentManager.API`, domínio em `Core/KinkConsentManager.Core`; os testes ficam ao lado, com sufixo `.Tests`.
- Mensagens da API: `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`.

## Regras que não podem ser puladas

- Código, símbolos e nomes de testes em inglês. Documentação e comentários de cenário em português.
- Textos visíveis, `aria-label` e `title` somente em i18n, com paridade em `pt-BR`, `en-US` e `es-ES`.
- Componente novo ou refatorado no padrão 4+1, com `OnPush` e sem template inline.
- Testes Jest (frontend) e NUnit (backend) acompanham a alteração, em AAA; no Jest, use `fixture.componentRef.setInput(...)`.
- Não versionar segredos nem expô-los em relatórios, assim como dados pessoais e respostas de usuários (LGPD): cite só `arquivo:linha` ou o campo. `appsettings.Development.json` é local e não entra no diff.
- `R-GOV-GIT`: não executar `git commit`, `push`, `reset` ou `checkout`, criar branch ou abrir PR. Stage só a pedido do usuário, conforme `docs/GIT_STAGING_GUIDELINES.md`.

## Comandos oficiais

No Windows, use `npm.cmd`, `npx.cmd` e `ng.cmd`.

```powershell
# em frontend/
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run catalog:uids -- --check   # só se o catálogo mudou
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod

# em backend/
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

Mudança localizada: rode só o escopo alterado. Mudança que cruza camadas, i18n, schema ou contratos: suíte completa.

## Subagentes

Fluxo, detalhado em `.grok/agents/orquestrador.md`: `arquiteto` → aprovação do usuário → `implementador` → [`ux`] → `auxiliar` → [`qa`] → `revisor` → commit manual do usuário.

- Sempre que possível, delegue aos subagentes em vez de executar sozinho, em paralelo quando os blocos não compartilham arquivos. A sessão principal analisa, monta os briefs, coordena e consolida o resultado; só faz direto o que for trivial (pergunta, leitura pontual ou ajuste de poucas linhas).
- Só o `implementador` corrige código e testes; issues de Sonar, Roslyn ou TypeScript em lote vão ao `sonar`.
- `ux` e `especialista` exigem aprovação explícita do usuário (Product Owner) a cada acionamento.
- Modelo mínimo: Grok 4.7. Cada subagente declara `model` e `effort` no frontmatter. Não desça para Grok 4.6, 4.5 ou Composer.
- Monitor de agentes: ainda não há adapter Grok. Não gaste passos atualizando JSON do monitor; falha ou ausência do monitor não reprova a entrega.
- Conduta comum: com `readonly: true` ou `permissionMode: plan`, não altere arquivos por nenhum meio; achados e falhas com `arquivo:linha` e sem logs longos; arquivos temporários só no scratchpad; brief incompleto, diga o que falta e pare.
