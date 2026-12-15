# Relatório de QA: simplificação do formato (15/12/2026)

**Status geral:** APROVADO, com ressalvas.

**Roteiro usado:** `docs/QA/roteiros/ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md`.

**Escopo:** remoção do cabeçalho `X-KCM-Answers-Format` (a API responde sempre em v3, identificada pelo conteúdo), `CancellationToken` por último nos parâmetros e enums com sufixo `Type`. Plano de referência: `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

## Ambiente

- Docker local.
- API em `http://localhost:8081` (`/health` e `/ready` com 200).
- Frontend Nginx em `http://localhost:8082` (`/health` com 200).
- A API usou o banco configurado no `appsettings.Development.json` local. A connection string não é registrada aqui.
- Navegador de teste: Edge controlado por CDP.

## Cenários

### API 1: leitura do checklist com e sem cabeçalho

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| `GET /checklists/current` sem o cabeçalho `X-KCM-Answers-Format` | 200, `formatVersion` 3, escalas numéricas | 200, `formatVersion` 3, escalas numéricas (45 primárias e 45 secundárias), 51 entradas | ✅ APROVADO |
| `GET /checklists/current` com `X-KCM-Answers-Format: 2` | Cabeçalho ignorado; resposta igual à anterior | 200, `formatVersion` 3, mesma forma de resposta; cabeçalho ignorado | ✅ APROVADO |

### API 2: gravação com corpos v1, v2 e v3

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| `PUT` com corpo v1 | 200 | 200 | ✅ APROVADO |
| `PUT` com corpo v2 | 200 | 200 | ✅ APROVADO |
| `PUT` com corpo v3 | 200 | 200 | ✅ APROVADO |
| `GET` seguinte após cada `PUT` | Sempre em v3 | Sempre em v3 | ✅ APROVADO |

### API 3: início de novo checklist

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| `POST /checklists` (start-new), sem cabeçalho | 200, 0 respostas | 200, 0 respostas | ✅ APROVADO |
| Pré-preenchimento pelo perfil | Respostas padrão do perfil aplicadas | Não exercitado ao vivo: a conta de teste não tem perfil (`GET /profile` 404). Coberto pelo teste NUnit `ChecklistProfilePrefillApiIntegrationTests` (1/1) | 🟨 Parcial |

### API 4: link público

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Acessar o link público de um checklist compartilhado | 200, v3 numérico, sem `origin` e sem `reviewStatus` | 200, v3 numérico, sem `origin` e sem `reviewStatus`. O compartilhamento foi criado para o teste e removido ao final | ✅ APROVADO |

### Fluxo A: com login, pela interface

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Fazer login e aceitar os termos | Acesso ao painel | Login e aceite concluídos | ✅ APROVADO |
| Preencher o checklist inteiro no modo clássico | 51/51 respondidas | 1 escolha única, 3 múltiplas, 2 textos e 90 escalas (45 itens × Dar/Receber), 15 por nível de 0 a 5, incluindo NotApplicable. 51/51 | ✅ APROVADO |
| Conferir a gravação pela API | `formatVersion` 3, 51 entradas, valores numéricos | `formatVersion` 3, 51 entradas, numérico; 15 no nível 0 | ✅ APROVADO |
| Recarregar a página | 51/51 mantidas | 51/51 | ✅ APROVADO |
| Exportar JSON, CSV, XLSX, PDF e PNG | Arquivos gerados | JSON v3 (`schemaVersion` 3.0, 51 entradas), CSV, XLSX, PDF e PNG gerados | ✅ APROVADO |

### Fluxo B: sem login

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Preencher o checklist inteiro sem login | 51/51 | 51/51 | ✅ APROVADO |
| Recarregar a página | Rascunho local mantido | Rascunho local mantido, 51/51 | ✅ APROVADO |
| Exportar JSON, CSV, XLSX, PDF e PNG | Arquivos gerados | Mesmos exports do Fluxo A gerados | ✅ APROVADO |

### Fluxo C: importação de `examplejson/kink-consent-checklist-classic-2026-11-23.json`

Arquivo de entrada com `schemaVersion` 1.0.0.

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Importar o arquivo sem login | Carrega sem erro, 51/51 | Carregado sem erro de tela ou de console, 51/51 | ✅ APROVADO |
| Importar o arquivo com login | Carrega sem erro, 51/51 | Carregado sem erro de tela ou de console, 51/51 | ✅ APROVADO |
| Conferir perguntas faltantes | Nenhuma | Nenhuma | ✅ APROVADO |
| Comparar a distribuição exportada com a do arquivo | Igual à do arquivo | Igual: 43 `soft_limit` → 2 e 2 `curious` → 3, nas escalas primária e secundária | ✅ APROVADO |
| Com login, recarregar após importar | Persistido em v3 | Persistido em v3 após recarregar | ✅ APROVADO |
| Exportar após importar | JSON v3 com 51 entradas | JSON v3 com 51 entradas; demais exports gerados | ✅ APROVADO |

### Rede

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Observar as requisições do frontend ao checklist | Nenhuma com `X-KCM-Answers-Format` | Nenhuma requisição enviou o cabeçalho | ✅ APROVADO |

### Logs e console

| Ação | Esperado | Obtido | Status |
| ---- | -------- | ------ | ------ |
| Ler os logs da API | Sem `Exception`, `[ERR]` nem `Fatal` | Sem ocorrências | ✅ APROVADO |
| Ler os logs do Nginx | Sem erros | Sem erros | ✅ APROVADO |
| Ler o console do navegador | Vazio | Vazio | ✅ APROVADO |

## Ressalvas

1. **Imprimir:** o botão ficou desabilitado em todos os fluxos e não foi validado. Pode ser limitação do modo headless. Precisa de checagem manual.
2. **CSP do Docker (PEND-04):** `connect-src 'self'` bloqueia a API. O QA contornou o bloqueio só no navegador de teste, sem alterar configuração. O item continua pendente em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
3. **Dados de teste:** a conta de seed ficou com o checklist do último import (51/51, `version` 3). Os testes rodaram contra o banco do `appsettings.Development.json`. Confirmar que é um banco de desenvolvimento.
4. **Pré-preenchimento pelo perfil (API 3):** não exercitado ao vivo, pois a conta de teste não tem perfil. Coberto apenas pelo teste de integração NUnit.

## Evidências

Screenshots temporárias, não versionadas, em `C:\Users\leocr\AppData\Local\Temp\claude\s\430223335791\scratchpad\e2e\` (prefixos `qa-A-*`, `qa-B-*`, `qa-Cn-*` e `qa-Cl-*`).

## Limpeza

- `docker compose down` executado no backend e no frontend.
- Portas 4200, 8081, 8082, 9222 e 19333 livres.
- Arquivos temporários de credencial apagados.
