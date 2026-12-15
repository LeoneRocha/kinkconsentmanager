# GIT_STAGING_GUIDELINES — KinkConsentManager

Diretriz operacional para o **stage parcial** ao fim de uma demanda. Complementa a regra `R-GOV-GIT` de `PROJECT_GUIDELINES.md`.

---

## Sumário

1. [Objetivo](#1-objetivo)
2. [Entra no stage](#2-entra-no-stage)
3. [Fica fora do stage](#3-fica-fora-do-stage)
4. [Como executar](#4-como-executar)
5. [Relatório final](#5-relatório-final)
6. [Manutenção](#6-manutenção)

---

## 1. Objetivo

Ao fim de uma demanda, deixar no stage somente os arquivos que o responsável revisa por amostragem: documentação, testes, templates e textos. O código de produção (`.ts` e `.cs` de produção) fica fora do stage, para revisão manual.

- **Stage não é commit.** Colocar arquivos no stage não versiona nada.
- **Proibido aos agentes (`R-GOV-GIT`):** `git commit`, `git push`, `git reset`, `git checkout`, criação de branch e abertura de Pull Request continuam proibidos. Esta diretriz autoriza apenas `git add` com caminhos explícitos e leitura de status/diff.

---

## 2. Entra no stage

Entram somente arquivos **modificados ou novos** da demanda que casem com os padrões abaixo.

| Categoria | Padrão de arquivo |
|---|---|
| Documentação | `*.md` |
| Testes do frontend | `*.spec.ts` |
| Testes do backend | `*Tests.cs` |
| Templates | `*.html` |
| i18n do frontend | `frontend/src/assets/i18n/**/*.json` |
| Mensagens da API | `*.resx` em `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/` |

---

## 3. Fica fora do stage

- `.ts` e `.cs` de produção;
- outros `.json` (catálogo/schema, fixtures, golden, `package*.json`);
- `.scss`, `.mjs`, arquivos de configuração e `appsettings*`;
- helpers de teste que não terminam em `Tests` (ex.: `*TestFactory.cs`, `core/testing/*.ts`);
- imagens e binários;
- qualquer segredo (`.env`, credenciais, `appsettings.Development.json`);
- a pasta `docs/bug/`, por padrão, salvo pedido explícito do usuário.

---

## 4. Como executar

- **Quem executa:** o subagente `auxiliar`, somente quando o usuário pedir e ao fim da demanda, depois da revisão e da validação.
- **Passos:**
  1. listar os arquivos com `git status --porcelain -uall`;
  2. filtrar a lista pelos padrões da seção 2 e excluir tudo o que cair na seção 3;
  3. rodar `git add -- <caminho1> <caminho2> ...` com os caminhos explícitos;
  4. conferir o resultado com `git diff --cached --name-only`.
- **Proibido:** `git add .`, `git add -A`, `git add -u` e qualquer curinga amplo.
- **Se a ferramenta bloquear git para o agente:** entregar ao usuário o comando `git add -- ...` pronto, com a lista de caminhos já filtrada.

---

## 5. Relatório final

Ao concluir, o agente informa:

- **Entrou no stage:** caminhos agrupados por categoria da seção 2;
- **Ficou fora:** caminhos agrupados por motivo da seção 3.

---

## 6. Manutenção

Mudanças nesta diretriz são feitas **neste arquivo**. A regra de governança de `PROJECT_GUIDELINES.md` (seção 1.5) apenas aponta para cá.
