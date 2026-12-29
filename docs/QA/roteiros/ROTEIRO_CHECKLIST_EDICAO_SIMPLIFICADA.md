# Roteiro: Edição Simplificada (Não, Talvez e Sim) do checklist

## Objetivo

Validar como usuário real que a Edição Simplificada funciona nos quatro modos de preenchimento, em telas de 320 a 1440px, nos três idiomas, nos temas claro e escuro. Cobre o botão Pular, a troca entre edições, a importação e exportação em todos os formatos, o conflito entre aparelho e conta (edições 0 e 4), a migração 4→1 com link ativo e a regra do link público para respostas pré-preenchidas não revisadas.

## Quando executar

Obrigatório em mudanças do painel de edição, dos modos de preenchimento, do Pular, da escala da Simplificada, da troca de edição, do conflito entre edições, do link compartilhado, das exportações ou do catálogo da Simplificada, no frontend ou no backend.

## Pré-condições e massa de dados

### Ambientes

Há dois ambientes possíveis. Registrar no relatório qual foi usado.

- **API simulada (interceptação no navegador):** o frontend roda localmente e as chamadas à API são respondidas por interceptação no navegador de teste. Foi o ambiente usado em 29/12/2026. Por ele, não é possível exercitar contas reais, migração 4→1 no servidor, `PUT` com `versionType` nem link público de verdade.
- **API local:** API e frontend no ar localmente, com banco local ou de teste. Nunca usar configuração que aponte para banco remoto, produção ou ambiente compartilhado. Conferir a string de conexão antes de subir e não versionar alterações em `appsettings.Development.json`.

Em ambos, não usar a produção. As portas estão em `docs/README-TECNICO.md`, seção "Execução local".

### Pendência de API real

Os cenários de conta, migração 4→1, `PUT` com `versionType` 1 e link público com respostas pré-preenchidas **ainda precisam ser exercitados com API real**. Enquanto isso não ocorrer, esses passos ficam marcados como `PENDENTE (API real)` no relatório, e não como `APROVADO`.

### Massa de dados

- Arquivo da Simplificada: `docs/others/examplejson/kink-consent-checklist-simplificada-2026-12-29.json`, com 222 respostas (níveis 0, 1, 3 e 4). Após importar, 222 de 222 perguntas de escala respondidas.
- Arquivo da Completa, para a importação sobre a Simplificada: `docs/others/examplejson/kink-consent-checklist-completo-2026-12-29.json`, com 241 respostas; após importar, 241 de 241 perguntas respondidas e níveis de 0 a 5 nas perguntas de escala. Respostas fictícias.
- Arquivo antigo, para testar a importação: `docs/others/examplejson/kink-consent-checklist-simplificada-2026-12-27.json`, com 223 respostas no arquivo, das quais 8 são de perguntas retiradas (`item_phone_sex_partner`, `item_public_visible_bondage`, `item_name_change`, `item_small_penis_humiliation`, `item_sexual_inadequacy_humiliation`, `item_public_verbal_humiliation`, `item_emasculation` e `item_privacy_removal`). Após importar, 215 de 222; faltam 7: `item_erotic_humiliation`, `item_praise_kink`, `item_primal_play`, `item_sexting`, `item_grinding`, `item_co_topping` e `item_rape_play`.
- Usuário de teste: conta de seed, usada só para digitar no login. Nunca exibir credenciais no relatório ou em arquivos.
- Respostas sempre fictícias. Nenhum dado pessoal ou resposta real de pessoa.

## Passos

### Fluxo A: painel de edição

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| A1 | Abrir o passo 1 do checklist. | O painel mostra três edições: Mínima (51), Simplificada (222) e Completa (241), com as contagens do catálogo. |
| A2 | Abrir a Mínima e a Completa. | Os botões de resposta têm seis níveis. Não há Pular. |
| A3 | Abrir a Simplificada. | Os botões são Não, Talvez e Sim. O nível 0 não aparece como botão de resposta. |

### Fluxo B: modos de preenchimento na Simplificada

Repetir B1 a B3 em 320, 390, 768 e 1440px, em pt-BR, en-US e es-ES, nos temas claro e escuro.

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| B1 | Em cada modo (Rápido, Guiado, Clássico e Página Única), abrir uma pergunta de escala. | Não, Talvez e Sim ficam na mesma linha, em todos os modos e larguras. |
| B2 | Verificar a linha do botão Pular. | Pular fica na linha do botão principal do rodapé (Próximo, ou o botão do grupo), sem quebrar para uma linha própria desalinhada. |
| B3 | Verificar a página inteira. | Sem rolagem horizontal em nenhuma largura. Textos sem corte. |

### Fluxo C: Rápido

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| C1 | Em uma pergunta sem resposta, clicar em Pular, ou apertar `S`. | Grava 0 nos papéis da pergunta e avança para a próxima. |
| C2 | Apertar `1`, `2` ou `3` (ou clicar em Sim), depois `S`, em outra pergunta. | Os atalhos marcam Não, Talvez e Sim. `S` grava 0 e avança. |
| C3 | Voltar a uma pergunta já pulada e clicar em Pular, ou apertar `S`. | Limpa as respostas da pergunta e fica nela, sem avançar. |

### Fluxo D: Guiado

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| D1 | Em um passo com perguntas sem resposta e outras já respondidas, clicar em Pular. | Marca 0 em todas as perguntas do passo, inclusive as já respondidas, e avança. |
| D2 | Conferir o rodapé do Guiado. | Não há botão "Ir para Revisão" no rodapé. |

### Fluxo E: Clássico e Página Única

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| E1 | Com dois grupos abertos, clicar em Pular. | Marca 0 só nas perguntas dos grupos abertos, sem sair da página. Os grupos fechados não mudam. |
| E2 | Clicar de novo em Pular. | Limpa as respostas marcadas pelo botão. A página não sai do lugar. |
| E3 | Recolher todos os grupos. | O botão Pular fica desabilitado. |
| E4 | Se a tela tiver busca ou filtro ativo, clicar em Pular. | Só muda o que está visível na tela. |

### Fluxo F: repetição e clique duplo

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| F1 | Manter `S` ou Enter pressionado no Rápido. | Vale uma vez: uma pergunta por toque, sem pular outras. |
| F2 | Dar duplo clique em Pular no Guiado, no Clássico e na Página Única. | Vale uma vez: o segundo clique é ignorado. |
| F3 | Completar a 222ª pergunta da Simplificada (com Sim ou Pular), usando duplo clique ou tecla mantida. | Abre a tela "Checklist concluído!" uma vez. Não abre duas vezes nem perde a resposta. |

### Fluxo G: importação e exportação

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| G1 | Importar `docs/others/examplejson/kink-consent-checklist-simplificada-2026-12-29.json`. | Abre na Simplificada com 222 de 222 respostas. Nenhum erro na tela. |
| G2 | Com a Simplificada em uso e respostas, importar a Completa com níveis 2 e 5. | Troca 4→1, que é a única migração permitida (RN-14 do levantamento): pede confirmação, mantém todas as respostas, inclusive os níveis 2 e 5, e a edição passa a ser a Completa. Conferir a contagem por nível. |
| G2b | Sem login e depois com login, com a Completa em uso e respostas, importar o arquivo da Simplificada; cancelar e depois repetir confirmando. | Aparece o aviso de que o progresso da Completa será perdido. Cancelar não muda respostas nem edição. Confirmar abre a Simplificada só com as respostas do arquivo. |
| G2c | Sem login e depois com login, com respostas, importar um arquivo da mesma edição; cancelar e depois confirmar. | Aparece o aviso de troca das respostas. Cancelar não muda nada. Confirmar troca as respostas sem criar outro preenchimento; com login e link ativo, o link continua. |
| G2d | Importar um JSON com `answers` vazio ou só com chaves que não existem. | Aviso de que o arquivo não tem respostas que possam ser importadas, sem diálogo; respostas e edição iguais. |
| G3 | Exportar o JSON e reimportar o mesmo arquivo. | As respostas e a edição são mantidas, sem perda. |
| G4 | Exportar PDF, PNG, CSV, XLSX e imprimir. | Todos mostram Não, Talvez e Sim; a pergunta pulada aparece como "Não respondido", igual à sem resposta, com um só item na legenda, e "Não se aplica" não aparece. Nenhum nível 2 ou 5 aparece na Simplificada. No link público há um só filtro "Não respondido", que traz as puladas e as sem resposta. O JSON mantém o 0, e a tela de preenchimento segue com "Pular" no botão e na legenda, e "Não respondido" ao lado da pergunta pulada. |
| G5 | Sem respostas anteriores, importar o arquivo antigo `docs/others/examplejson/kink-consent-checklist-simplificada-2026-12-27.json`. | Abre na Simplificada com 215 de 222 respostas; faltam só "Humilhação erótica", "Elogio e aprovação", "Jogo primal, caça e captura", "Mensagens e fotos íntimas", "Esfregar os corpos, sem penetração", "Cena com mais de uma pessoa dominante" e "Estupro encenado". Nenhum erro na tela. |

### Fluxo H: conflito entre aparelho e conta (edições 0 e 4)

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| H1 | Com rascunho do aparelho em uma edição e checklist da conta em outra (0 e 4), abrir o diálogo de conflito. | O diálogo abre com foco na opção da versão on-line. |
| H2 | Apertar `Esc` e clicar fora do diálogo. | Nenhum dos dois fecha o diálogo. A escolha continua obrigatória. |
| H3 | Forçar a falha do início de novo preenchimento (`start-new`). | O aviso aparece uma vez. Não reabre o diálogo sozinho nem reenvia automaticamente. |
| H4 | Escolher manter a versão do aparelho em 0 ou 4 e salvar com a conta na Completa. | Envio com `versionType` 1. As respostas do aparelho são mantidas. Só com API real (ver pendência). |

### Fluxo I: migração 4→1 e link público

Pendente de API real. Só marcar `APROVADO` com a API real no ar.

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| I1 | Ter um link ativo da Simplificada, e migrar a conta para a Completa. | O link continua abrindo. |
| I2 | Abrir o link público. | As perguntas novas da Completa aparecem como "não respondido". As respostas pré-preenchidas pelo perfil e ainda não confirmadas também aparecem como "não respondido". |
| I3 | Confirmar as pré-preenchidas no checklist do dono e salvar. | No link público, elas aparecem com a resposta. |
| I4 | Salvar o checklist só com respostas pré-preenchidas e não revisadas, e abrir o link. | O salvamento revoga o link ativo, que deixa de abrir. Revisar depois não o reativa: é preciso concluir o checklist e gerar outro link. |
| I5 | Conferir o dono com link ativo. | Pode mudar as opções, copiar, regenerar e revogar mesmo com perguntas faltando. |

## Verificações transversais

- **Console do navegador:** sem erros em nenhum fluxo.
- **Rede:** nenhuma chamada da Simplificada usa `versionType` diferente do esperado. Em API simulada, conferir as requisições interceptadas. Em API real, conferir o corpo do `PUT`, sem exibir dados pessoais.
- **Logs da API:** sem `Exception`, `ERROR` ou `Fatal` durante os fluxos com API real.
- **Acessibilidade:** navegação por teclado completa. Pular, Não, Talvez e Sim com foco visível e área de toque de 44 px.

## Evidências

- Screenshots das telas principais no scratchpad: painel de edição, modo Rápido, Guiado, Clássico, Página Única em 320px e 1440px, tema escuro e conflito 0/4. Somente dados fictícios.
- Relatório por fluxo e passo: ação, esperado, obtido, `APROVADO`, `REPROVADO` ou `PENDENTE (API real)`, e caminhos das screenshots.

## Limpeza

- Parar apenas os processos pelo PID que o `qa` iniciou.
- Confirmar que as portas usadas estão livres.
- Apagar do scratchpad os arquivos temporários que contenham credenciais.
- Remover os compartilhamentos criados nos fluxos de link.
- Restaurar a edição da conta de seed, sem criar checklists extras.

## Dados gerados e limpeza

- Compartilhamentos e registros temporários criados só para o teste são removidos ao fim.
- O checklist da conta de seed é reaproveitado. Registrar no relatório, em contagens e IDs técnicos, o que ficou no banco após o teste.
- Em API simulada, nada fica no banco. Registrar isso no relatório.

## Cuidados conhecidos

- Não há dados de conta, migração nem link validados com API real até a execução com API real.
- CSP do Nginx do frontend no Docker (`connect-src`) pode bloquear a chamada à API. Contornar só no navegador de teste, sem alterar a configuração do repositório.
- Rate limit da API de cerca de 100 req/min: espaçar as chamadas ou agrupar cenários.
