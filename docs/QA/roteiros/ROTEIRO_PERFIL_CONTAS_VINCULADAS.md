# Roteiro: contas vinculadas múltiplas, "Próximo" bloqueado e texto das respostas padrão

## Objetivo

Validar como usuário real três entregas:

- **Contas vinculadas:** trocar o login não remove vínculos, cada provedor pode ser desvinculado pelo seu botão, "Desvincular todos" funciona, e desvincular a última forma de login de conta sem senha só acontece excluindo a conta, com a mesma confirmação da exclusão de conta.
- **"Próximo" bloqueado:** no checklist, o botão "Próximo" fica com aparência desabilitada enquanto a pergunta não tem resposta, explica o motivo e mostra um alerta ao ser clicado.
- **Respostas padrão:** o painel "Respostas padrão do checklist" do perfil traz o texto de privacidade correto.

## Quando executar

- Obrigatório em mudanças de `linked-accounts-panel`, `external-reauth-field`, `delete-account-panel`, `core/external-identity`, `AccountsController` (rotas `external-logins`) ou `ExternalLoginAccountService`.
- Obrigatório em mudanças de `checklist-stepper` ou `quick-fill-wizard-modal`.
- Recomendado após mudar `nginx.conf` (CSP/COOP) ou as chaves `KCM_*` e `Authentication:ExternalLinking`.

## Pré-condições e massa de dados

- Frontend e API no ar, conforme `.claude/agents/qa.md` e `docs/README-TECNICO.md`. Não usar a produção.
- Usuário de seed com senha. Usar a credencial só para digitar no login; nunca exibi-la no relatório ou em arquivos.
- **Fluxos D e E dependem de provedor real** (Google GIS e Microsoft via MSAL). Rodam só em homologação, com o app cadastrado no Entra conforme [GUIA_CONFIGURACAO_MSAL_ENTRA.md](../../Features/ContasVinculadasMultiplas/GUIA_CONFIGURACAO_MSAL_ENTRA.md) e contas de teste dedicadas. No ambiente local, registrar esses fluxos como `NÃO EXECUTADO` com o motivo.
- Rodar os fluxos C e D duas vezes: com o vínculo múltiplo desligado (padrão) e ligado na API (`Authentication__ExternalLinking__MultipleProvidersEnabled=true`) e no frontend (`KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED=true`).
- Dados preenchidos devem ser fictícios.

## Passos

### Fluxo A: "Próximo" bloqueado sem resposta

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| A1 | Abrir o checklist no modo passo a passo, sem responder a pergunta atual. | "Próximo" aparece cinza, com cursor de bloqueado, e tem `aria-disabled="true"`. |
| A2 | Passar o mouse e depois o foco do teclado sobre "Próximo". | Tooltip traduzido explica que é preciso responder antes de avançar. |
| A3 | Clicar em "Próximo". | Não avança. Aparece o alerta traduzido (`role="alert"`) com ícone. |
| A4 | Responder a pergunta. | O alerta some e "Próximo" volta ao estilo normal. |
| A5 | Repetir A1 a A4 no preenchimento rápido, também com as setas Direita e Baixo do teclado. | Mesmo comportamento. A seta não avança sem resposta. |
| A6 | No preenchimento rápido, responder uma pergunta de escala. | O avanço automático continua funcionando. |
| A7 | Trocar o idioma para en-US e es-ES e repetir A2 e A3. | Tooltip e alerta no idioma escolhido, sem texto em português. |
| A8 | Nos temas Sóbrio, Claro Vermelho, Escuro Vermelho e em alto contraste, olhar o botão bloqueado. | Botão legível e diferente do estado normal em todos os temas. |

### Fluxo B: texto das respostas padrão

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| B1 | Com login, abrir `/profile` e o painel "Respostas padrão do checklist". | O aviso usa o ícone de informação e diz que as respostas do checklist aparecem no link compartilhado e só as respostas padrão do perfil ficam fora. |
| B2 | Trocar o idioma para en-US e es-ES. | Texto equivalente traduzido. |

### Fluxo C: card "Contas vinculadas" sem provedor real

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| C1 | Com login por senha, abrir `/profile`, card "Contas vinculadas". | Cada provedor habilitado aparece como "Não vinculada", com o botão de vincular do provedor. Não há caixas de seleção. |
| C2 | Conferir "Desvincular todos". | Não aparece quando a conta não tem vínculo. |
| C3 | Abrir a página `/msal-redirect.html` direto no navegador. | Carrega em branco, sem 404 e sem erro de CSP no console. |
| C4 | Conferir os cabeçalhos da resposta do app. | A CSP inclui `login.microsoftonline.com` e `login.live.com` em `connect-src` e `frame-src`. A COOP é `same-origin-allow-popups`. |

### Fluxo D: vínculos com provedor real (homologação)

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| D1 | Entrar com conta de teste Google e abrir o card. | Google "Vinculada", com botão "Desvincular". |
| D2 | Com vínculo múltiplo **desligado**, olhar a linha Microsoft. | Sem botão para vincular. |
| D3 | Com vínculo múltiplo **ligado**, clicar em "Vincular Microsoft". | Abre o popup da Microsoft com seleção de conta. Depois do login, o popup fecha e o card mostra Google e Microsoft vinculados. |
| D4 | Sair e entrar pela Microsoft na tela inicial. | Entra na mesma conta, com os dois vínculos. |
| D5 | Trocar o login pelo fluxo atual. | Os dois vínculos continuam. |
| D6 | Clicar em "Desvincular" na Microsoft e confirmar. | Só a Microsoft sai; o Google continua. A sessão continua ativa. |
| D7 | Vincular a Microsoft de novo e clicar em "Desvincular todos". Numa conta **com senha**, confirmar. | A confirmação lista os provedores afetados. Todos os vínculos saem; a conta e a sessão continuam. |
| D8 | Fechar o popup do provedor sem concluir. | Nada muda e não aparece erro. Se o navegador bloquear o popup, aparece a mensagem traduzida de erro do popup. |

### Fluxo E: última forma de login exclui a conta (homologação)

Usar uma conta de teste **sem senha** e com um único provedor, criada só para este fluxo.

| # | Ação | Resultado esperado |
| - | ---- | ------------------ |
| E1 | Clicar em "Desvincular" no único provedor. | Abre o aviso de que a conta será excluída, com o botão de confirmar desabilitado. |
| E2 | Digitar algo diferente de `DELETE`, ou não marcar a confirmação. | O botão continua desabilitado. |
| E3 | Digitar `DELETE`, marcar a confirmação e cancelar o login no provedor. | O botão continua desabilitado e a conta não muda. |
| E4 | Entrar no provedor com **outra** conta. | Erro traduzido de conta diferente; a conta continua existindo. |
| E5 | Entrar no provedor com a conta vinculada e confirmar. | A conta é excluída, a sessão termina e a tela volta ao início. Login e refresh seguintes falham. |
| E6 | Repetir E1 a E5 pelo "Desvincular todos" com uma nova conta de teste. | Mesmo resultado. |
| E7 | Com o MSAL desligado e só a Microsoft vinculada, tentar E1. | A tela explica que não é possível entrar de novo na Microsoft e bloqueia a exclusão. |

## Verificações transversais

- Console do navegador sem erro, sem violação de CSP e sem aviso de COOP.
- Requisições `DELETE /api/v1/account/external-logins*` com status esperado (`200`, `401`, `403` ou `422`). Nenhum `id_token` registrado no relatório.
- Logs da API sem token nem e-mail; apenas `UserKinkId` e provedor.
- `localStorage` e `sessionStorage` sem chaves do MSAL (o cache é só em memória).

## Evidências

- Screenshots no scratchpad: botão bloqueado com tooltip e alerta (A2 e A3), painel de respostas padrão (B1), card de contas (C1, D3 e D6) e aviso de exclusão (E1).
- Relatório por fluxo e passo: ação, esperado, obtido e `APROVADO`, `REPROVADO` ou `NÃO EXECUTADO` (com motivo).

## Limpeza

- Derrubar containers e encerrar pelo PID só os processos iniciados pelo teste. Deixar as portas livres.
- Apagar credenciais temporárias do scratchpad.

## Dados gerados e limpeza

- Fluxo E exclui as contas de teste usadas. Registrar quantas foram excluídas.
- Vínculos criados no fluxo D ficam na conta de teste. Desvincular ao final, se a conta for reaproveitada.
- A conta de seed não deve ser excluída nem ficar sem forma de login.
