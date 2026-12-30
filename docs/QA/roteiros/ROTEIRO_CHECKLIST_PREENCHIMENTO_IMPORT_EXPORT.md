# Roteiro: preenchimento, persistência, import e export do checklist

## Objetivo

Validar como usuário real que o checklist pode ser preenchido por inteiro, salvo com e sem login, persiste corretamente, exporta em todos os formatos na versão atual e importa arquivo de versão anterior sem erro.

## Quando executar

Obrigatório em mudanças do checklist, do formato de resposta, de import/export ou de persistência, no frontend ou no backend.

## Pré-condições e massa de dados

- Frontend e API no ar, conforme a tabela de ambiente de `.claude/agents/qa.md` e `docs/README-TECNICO.md`. Não usar a produção.
- Fluxo A e C com login: usuário de seed. Usar a credencial só para digitar no login; nunca exibi-la no relatório ou em arquivos.
- Arquivo de importação: `examplejson/kink-consent-checklist-classic-2026-11-23.json`, de versão anterior:
  - `schemaVersion` "1.0.0", sem `formatVersion`;
  - chaves `item_*`;
  - escalas em string;
  - 51 respostas: 44 de escala, 1 de escolha única, 3 de múltipla escolha e 2 de texto restrito.
- Dados preenchidos devem ser fictícios.

## Passos

### Fluxo A: com login

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| A1 | Abrir a aplicação e fazer login pela tela com o usuário de seed. | Login concluído, sem erro na tela, sessão ativa. |
| A2 | Abrir o checklist. | Todos os grupos e tipos de pergunta aparecem. |
| A3 | Preencher todo o checklist: escala (incluindo nível 0), escolha única, múltipla escolha, texto e demais tipos existentes. | Todas as perguntas aceitam resposta, sem erro de validação. |
| A4 | Clicar em salvar. | Mensagem de sucesso, sem erro na tela. |
| A5 | Recarregar a página. | As respostas de A3 estão presentes. |
| A6 | Conferir pela API o registro salvo, informando só contagens. | `formatVersion` 3 e contagens iguais às preenchidas em A3. |
| A7 | Exportar em todos os formatos oferecidos pela tela. | Cada arquivo baixa. O JSON tem `formatVersion` 3 e escalas numéricas, com contagem igual à de A3. |

### Fluxo B: sem login

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| B1 | Abrir o checklist sem fazer login. | Checklist acessível sem login. |
| B2 | Preencher todo o checklist, como em A3. | Todas as perguntas aceitam resposta. |
| B3 | Clicar em salvar rascunho local. | Confirmação de rascunho salvo, sem erro na tela. |
| B4 | Recarregar a página. | O rascunho volta com as respostas de B2. |
| B5 | Exportar em todos os formatos oferecidos pela tela. | Cada arquivo baixa. O JSON está na versão atual (`formatVersion` 3, escalas numéricas), com contagem igual à de B2. |

### Fluxo C: importação de versão anterior

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| C1 | Sem login, importar `examplejson/kink-consent-checklist-classic-2026-11-23.json`. | Arquivo carrega sem erro na tela e sem erro no console. |
| C2 | Conferir as 51 respostas nas perguntas corretas: 44 de escala, 1 de escolha única, 3 de múltipla escolha e 2 de texto restrito. | Cada resposta aparece na pergunta correspondente à chave `item_*`, e a contagem por tipo bate. |
| C3 | Completar o restante do checklist e salvar. | Salva sem erro. |
| C4 | Exportar em todos os formatos. | JSON em `formatVersion` 3 com escalas numéricas. Contagem igual a 51 mais as perguntas completadas. |
| C5 | Fazer login com o usuário de seed e importar o mesmo arquivo, confirmando o aviso de troca das respostas. | Mesmos resultados de C1 e C2. |
| C6 | Completar o restante, salvar e recarregar a página. | As respostas persistem. |
| C7 | Conferir pela API o registro salvo, informando só contagens. | Registro em `formatVersion` 3 numérico. |
| C8 | Exportar em todos os formatos. | JSON com escalas numéricas e contagem igual a 51 mais as perguntas completadas. |
| C9 | Com login, deixar um salvamento on-line preso (rede muito lenta ou bloqueada no navegador) e importar um arquivo, confirmando. | Em cerca de 15 s aparece o aviso de que o salvamento anterior não terminou; nada é importado e a tela volta a aceitar cliques. Liberada a rede, o arquivo não entra depois. |

## Verificações transversais

- **Console do navegador:** sem erros em nenhum fluxo.
- **Rede:** nenhuma chamada do checklist envia cabeçalho customizado, como `X-KCM-Answers-Format`.
- **Logs da API** (`docker compose logs` ou saída do processo local): sem `Exception`, `ERROR` ou `Fatal` durante os fluxos.

## Evidências

- Screenshots das telas principais no scratchpad: login, checklist preenchido, após recarregar, importação carregada e exportação. Somente dados fictícios.
- Relatório por fluxo e passo: ação, esperado, obtido, `APROVADO` ou `REPROVADO`, e caminhos das screenshots.

## Limpeza

- Derrubar os containers com `docker compose down` no diretório em que subiu.
- Parar apenas os processos pelo PID que o `qa` iniciou.
- Confirmar que as portas usadas (por exemplo, `4200`, `8081` e `8082`) estão livres.
- Apagar do scratchpad os arquivos temporários que contenham credenciais.
- Remover os compartilhamentos criados.
- Reaproveitar o checklist da conta de seed, sem criar checklists extras.
- Registrar no relatório o que ficou no banco (contagens e IDs técnicos).

## Cuidados conhecidos

- CSP do Nginx do frontend no Docker (`connect-src`) pode bloquear a chamada à API. Contornar só no navegador de teste, sem alterar a configuração do repositório, e reportar como PEND-04.
- Rate limit da API de cerca de 100 req/min: espaçar as chamadas ou agrupar cenários.
