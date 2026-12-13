# KinkConsentManager

Regras lidas pelo Claude Code e pelos subagentes em `.claude/agents/`.

A fonte normativa é `docs/PROJECT_GUIDELINES.md`. Em divergência, o código ativo e esse guia prevalecem.

## Stack

- Frontend: Angular 22, Signals, zoneless, `OnPush`, Angular Material, `@ngx-translate`, Jest 30.
- Backend: .NET 10, solução `backend/KinkConsentManager.sln`.
- Culturas da interface: `pt-BR`, `en-US`, `es-ES`.

## Convenções

- Código, símbolos e nomes de testes em inglês. Documentação e comentários de cenário em português.
- Textos visíveis ao usuário, inclusive `aria-label` e `title`, ficam somente em `frontend/src/assets/i18n/`.
- Componentes novos ou refatorados usam o padrão 4+1: `.ts`, `.html`, `.scss`, `.spec.ts` e `index.ts`. Sem template inline.
- Não versionar segredos.
- Não executar `git commit`, `git push`, criar branch ou abrir Pull Request. As alterações ficam na árvore local para revisão.

## Comandos

No Windows, use `npm.cmd`, `npx.cmd` e `ng.cmd`.

Frontend, em `frontend/`:

```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run build:prod
```

Backend, em `backend/`:

```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

## Subagentes

- `arquiteto`: planeja e não altera arquivos.
- `implementador`: implementa o plano aprovado e valida build e testes.
- `revisor`: revisa `git diff` e `git status` sem alterar arquivos.

Fluxo sugerido: o arquiteto mapeia a mudança, a implementação só começa depois da aprovação, e o revisor confere o diff local antes do commit manual.
