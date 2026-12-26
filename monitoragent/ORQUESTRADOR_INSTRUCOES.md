# Instruções para o Orquestrador — Monitor 3D de Agentes

O monitor usa **dois arquivos JSON** em C:\git\kinkconsentmanager\monitoragent\:

1. **agents-definitions.json** — agentes predefinidos do projeto, lidos de .claude/agents/*.md. O claude-sync.mjs gera e atualiza esse arquivo quando os .md mudam. Não precisa editar a cada passo. O arquivo é local e não vai para o git: o modelo versionado é **agents-definitions.base.json**. O claude-sync.mjs cria o arquivo local sozinho; sem ele, copie o modelo com o nome agents-definitions.json.
2. **agents-status.json** — status dinâmico. Com o monitor aberto por abrir-monitor.bat (Node.js), o claude-sync.mjs atualiza esse arquivo sozinho a cada 2 segundos a partir da sessão real do Claude Code.

A tela lê os dois arquivos a cada 2 segundos e faz o merge: cada agente predefinido recebe o status do mesmo agentId, e os robôs extras vêm de subagents.

## Sincronização automática

Ao abrir abrir-monitor.bat, a sincronização com o Claude Code já começa. Não é necessário atualizar o JSON manualmente enquanto ela estiver ativa.

Para edição manual, inicie o servidor com:

~~~powershell
node .\server.mjs --no-claude-sync
~~~

Ou rode uma sincronização avulsa:

~~~powershell
node .\claude-sync.mjs --once
~~~

## Como os subagentes aparecem

- O agente principal da sessão atualiza o robô **orquestrador**.
- Se o subagente tiver agentType ou subagent_type igual a um agente predefinido (arquiteto, auxiliar, especialista, implementador, pacotes, qa, redator, revisor, sonar, ux), o status vai para **esse próprio robô**. Exemplo: qa fica working com mainTask "Testar a entrega no navegador".
- Um robô extra só é criado se mais de uma instância do mesmo tipo estiver rodando ao mesmo tempo (ex.: qa-2) ou se o tipo não existir nos .md.
- Não use agentes fictícios. Mostre somente os agentes de agents-definitions.json e os extras reais da sessão.

## Regra de conclusão: verde por 1 minuto, depois cinza

Quando um agente terminar:

1. Fica **done** (verde) durante **60 segundos** a partir de finishedAt.
2. Passado esse 1 minuto sem nova atividade, passa para **idle** (cinza).
3. startedAt, finishedAt e o último mainTask / currentStep continuam gravados para consulta ao clicar.

O claude-sync.mjs e o app.js aplicam essa regra. Se você editar agents-status.json diretamente e marcar done com finishedAt preenchido, a tela também troca para idle depois de 60 segundos.

Enquanto estiver executando, use working (laranja), waiting (roxo, aguardando outro agente) ou waiting_user (amarelo, aguardando o usuário).

## Valores aceitos

| status | Cor | Quando usar |
| --- | --- | --- |
| idle | Cinza | Inativo, ou concluído há mais de 1 minuto |
| working | Laranja | Executando agora |
| done | Verde | Terminou há menos de 60 segundos |
| waiting | Roxo | Aguardando outro agente ou dependência |
| waiting_user | Amarelo | Aguardando resposta ou aprovação do usuário |

## Contrato do agents-status.json

~~~json
{
  "updatedAt": "2026-12-26T15:06:19-03:00",
  "source": "claude-code",
  "mission": {
    "title": "Nome curto da tarefa principal",
    "description": "Resumo em 1 linha.",
    "startedAt": "2026-12-25T22:51:18-03:00",
    "finishedAt": null,
    "progress": 95
  },
  "agents": [
    {
      "agentId": "orquestrador",
      "status": "waiting",
      "mainTask": "Escopo de chaves de cache do navegador",
      "currentStep": "Aguardando subagente: Testar a entrega no navegador",
      "startedAt": "2026-12-25T22:51:18-03:00",
      "finishedAt": null,
      "progress": 95
    },
    {
      "agentId": "qa",
      "status": "working",
      "mainTask": "Testar a entrega no navegador",
      "currentStep": "Bash · executando comando",
      "startedAt": "2026-12-26T14:54:34-03:00",
      "finishedAt": null,
      "progress": 90
    }
  ],
  "subagents": []
}
~~~

Exemplo de robô extra em subagents:

~~~json
{
  "id": "qa-2",
  "agentType": "qa",
  "name": "QA 2",
  "role": "subagent",
  "status": "working",
  "mainTask": "Segunda validação em paralelo",
  "currentStep": "Bash · rodando testes",
  "startedAt": "2026-12-26T15:00:00-03:00",
  "finishedAt": null,
  "progress": 40,
  "parentId": "qa"
}
~~~

## Boas práticas

1. Grave em UTF-8 sem BOM, com JSON válido.
2. Escrita atômica: grave agents-status.json.tmp e renomeie para agents-status.json.
3. Use horários ISO-8601 com fuso -03:00.
4. Ao concluir, preencha finishedAt. Sem finishedAt, a tela não consegue contar o 1 minuto.
5. Nunca grave segredos, tokens, senhas ou dados pessoais em mainTask, currentStep ou description.

## Bloco pronto para colar no prompt do Orquestrador

~~~text
O monitor 3D em C:\git\kinkconsentmanager\monitoragent\ sincroniza sozinho com o Claude Code quando aberto por abrir-monitor.bat.
Se precisar editar manualmente, atualize agents-status.json (não recrie agentes fictícios):
- agents[].agentId deve ser um id de agents-definitions.json (orquestrador, arquiteto, auxiliar, especialista, implementador, pacotes, qa, redator, revisor, sonar, ux).
- Um subagente com tipo predefinido atualiza esse próprio agente, sem criar outro robô.
- Use subagents só para uma segunda instância simultânea do mesmo tipo (ex.: qa-2) ou para um tipo que não existe nos .md.
- status: idle, working, waiting, waiting_user ou done.
- Ao terminar, marque done e preencha finishedAt. Depois de 60 segundos sem nova atividade, o agente volta para idle, preservando horários e o último passo.
- UTF-8 sem BOM, horários -03:00, sem segredos.
~~~
