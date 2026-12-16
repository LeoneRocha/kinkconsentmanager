# KinkConsentManager

Este arquivo é lido pelo Claude Code e pelos subagentes em `.claude/agents/` ao iniciar.

Antes de planejar, implementar ou revisar, leia os documentos do projeto e confirme o que o código ativo faz. Não assuma estrutura, teste ou regra só por este resumo.

## Leitura obrigatória

Leia nesta ordem e use o documento certo para cada decisão:

1. `docs/README.md` — propósito, funcionalidades entregues, regras de negócio e jornada das telas.
2. `docs/ARCHITECTURE.md` — camadas, pastas, contratos, rotas, i18n, persistência, exportação e backend.
3. `docs/PROJECT_GUIDELINES.md` — regras obrigatórias de implementação, testes, i18n, componentes 4+1 e governança.
4. `docs/README-TECNICO.md` — stack viva, comandos, portas, testes, containers e guias técnicos.

Se um pedido citar uma feature, leia também a pasta correspondente em `docs/Features/` antes de alterar código.

## Hierarquia

Quando os documentos divergirem:

1. Código ativo em `frontend/` e `backend/`.
2. `docs/PROJECT_GUIDELINES.md`.
3. `docs/ARCHITECTURE.md` e as specs em `docs/Features/`.
4. Guias em `docs/Frontend/` e `docs/Backend/`.
5. `docs/Blueprint.md`, só para o que ainda não foi entregue.

## Estrutura que o trabalho deve seguir

- `frontend/`: SPA Angular 22. Camadas em `frontend/src/app/`: `core/`, `layouts/`, `shared/` e `features/`.
- Traduções em `frontend/src/assets/i18n/`: `common/`, `questions/`, `questions/groups/` e `pages/`.
- Schema do checklist em `frontend/src/assets/schemas/checklist-v1.json`.
- `backend/`: API .NET 10 em `backend/APIs/KinkConsentManager.API`, domínio em `backend/Core/KinkConsentManager.Core`, testes em `backend/APIs/KinkConsentManager.API.Tests` e `backend/Core/KinkConsentManager.Core.Tests`.
- Mensagens da API em `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`.

## Regras que não podem ser puladas

- Código, símbolos e nomes de testes em inglês. Documentação e comentários de cenário em português.
- Textos visíveis, `aria-label` e `title` somente em i18n, com paridade em `pt-BR`, `en-US` e `es-ES`.
- Componente novo ou refatorado no padrão 4+1, com `OnPush` e sem template inline.
- Testes Jest no frontend e NUnit no backend acompanham a alteração. Use os padrões AAA, tokens de teste e `fixture.componentRef.setInput(...)` descritos nas diretrizes.
- Não versionar segredos. `appsettings.Development.json` é local e não entra no diff.
- Não executar `git commit`, `git push`, criar branch ou abrir Pull Request.

## Comandos oficiais

No Windows, use `npm.cmd`, `npx.cmd` e `ng.cmd`. Os detalhes estão em `docs/PROJECT_GUIDELINES.md` e `docs/README-TECNICO.md`.

Frontend, em `frontend/`:

```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod
```

Backend, em `backend/`:

```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

Rode só os comandos do escopo alterado quando a mudança for localizada, e a suíte completa quando a alteração cruzar camadas, i18n, schema ou contratos.

## Subagentes

- `arquiteto`: lê a documentação e o código, mapeia impacto e entrega o plano. Não altera arquivos.
- `implementador`: implementa o plano aprovado seguindo a documentação e valida build e testes do escopo afetado.
- `auxiliar`: executa a validação oficial (build, testes e teste de subida) uma vez por entrega e reporta; não corrige.
- `ux`: revisão de UX/UI (beleza, facilidade, fluidez e responsividade Android/iPhone/PWA) após alterações de frontend do `implementador`. Não altera arquivos. Só é acionado com aprovação explícita no prompt do Product Owner (usuário).
- `revisor`: lê a documentação, inspeciona `git diff` e `git status` e aponta desvios. Não altera arquivos.
- `qa`: sobe a aplicação e executa testes de integração/E2E, reportando APROVADO ou REPROVADO. Não altera arquivos.
- `especialista`: só em casos críticos; investiga a causa raiz e sugere correções priorizadas. Não altera arquivos. Só é acionado com aprovação explícita do usuário.

Fluxo: arquiteto → implementador → [ux (se frontend e aprovado explicitamente pelo PO)] → auxiliar (validação) → qa (quando aplicável) → revisor → commit manual.
