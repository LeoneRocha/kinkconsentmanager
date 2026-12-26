# Monitor 3D de Agentes

Página estilo game para acompanhar os agentes reais do Kink Consent Manager e os subagentes da sessão atual do Claude Code. A cena 3D e os painéis juntam dois arquivos JSON, sem recarregar a página:

- **agents-definitions.json**: agentes predefinidos do projeto, gerados a partir de .claude/agents/*.md (orquestrador, arquiteto, auxiliar, especialista, implementador, pacotes, qa, redator, revisor, sonar, ux). Só muda quando esses .md mudam. O arquivo é local e não vai para o git: o modelo versionado é **agents-definitions.base.json**. O claude-sync.mjs cria o arquivo local sozinho; sem ele, copie o modelo com o nome agents-definitions.json.
- **agents-status.json**: status dinâmico por agentId (updatedAt, mission, agents) e a lista subagents com robôs extras da sessão atual. Também é local e não vai para o git: o modelo versionado é **agents-status.base.json**.

A página lê os dois arquivos e faz o merge automaticamente. Os agentes fictícios antigos foram removidos.

## Como abrir no Windows

Dê dois cliques em abrir-monitor.bat.

O script chama start-monitor.ps1, sobe um servidor local (Node.js; se não houver, Python) e abre o navegador em:

~~~
http://localhost:8787
~~~

Se a porta 8787 estiver ocupada, o servidor tenta a próxima porta livre e mostra o endereço no terminal.

Também é possível iniciar direto:

~~~powershell
cd C:\git\kinkconsentmanager\monitoragent
node .\server.mjs
~~~

Com Node.js, o server.mjs sincroniza com o Claude Code assim que sobe e depois a cada 2 segundos. Para desativar e editar o JSON manualmente:

~~~powershell
node .\server.mjs --no-claude-sync
~~~

Uma sincronização avulsa:

~~~powershell
node .\claude-sync.mjs --once
~~~

A cópia do Three.js fica em vendor/three.min.js, então a cena funciona offline.

Se abrir o index.html direto pelo file://, o navegador pode bloquear a leitura automática do JSON. Nesse caso use **Carregar JSON local**.

Se o monitor já estava aberto antes desta integração, feche a janela do servidor antigo e abra abrir-monitor.bat de novo para ativar a sincronização contínua. O agents-status.json já pode ser atualizado com node .\claude-sync.mjs --once mesmo com o servidor antigo aberto.

## Sincronização com o Claude Code

O claude-sync.mjs localiza a sessão mais recente do projeto em %USERPROFILE%\.claude\projects\ (pasta c--git-kinkconsentmanager). Dá para forçar outra pasta com CLAUDE_PROJECT_DIR ou outra sessão com CLAUDE_SESSION_ID.

Ele lê apenas metadados seguros: título da sessão, descrição do subagente, tipo do subagente, nome da ferramenta, status e horários. Não copia comandos, prompts, saídas nem segredos.

Quando um subagente tem agentType / subagent_type igual a um agente predefinido, o status vai para esse próprio robô. Exemplo: o qa fica laranja com a tarefa "Testar a entrega no navegador".

Um robô extra só aparece quando:

- mais de uma instância do mesmo tipo está rodando ao mesmo tempo (ex.: qa-2), ligada ao agente predefinido;
- o tipo do subagente não existe em agents-definitions.json.

## Conclusão: verde por 1 minuto, depois cinza

Quando um agente termina, ele fica done (verde) por 60 segundos a partir de finishedAt. Se não começar outra atividade nesse tempo, passa para idle (cinza), mantendo startedAt, finishedAt e o último passo para consulta ao clicar.

Essa regra vale no claude-sync.mjs e também no app.js, então funciona mesmo se o orquestrador editar agents-status.json diretamente.

## Atualização

A página consulta os dois JSON a cada 2 segundos (dá para trocar para 1 s, 5 s ou pausar).

Controles:

- **Recarregar agora** lê o JSON de novo.
- **Carregar JSON local** abre um arquivo do disco.
- **Simular Ao Vivo (Demo)** anima mudanças de status.
- **+ Agente Demo** e **− Remover agente** testam o layout com mais ou menos robôs.
- **Enquadrar todos** ajusta a câmera à quantidade de agentes.
- **Resetar câmera** volta o ângulo inicial e enquadra todos.
- Arraste para orbitar, use o scroll para zoom e clique em um robô ou card para inspecionar.

## Cores

| Status | Cor | Significado |
| --- | --- | --- |
| idle | Cinza #6b7280 | Inativo |
| working | Laranja #f97316 | Trabalhando |
| done | Verde #22c55e | Concluído há menos de 1 minuto |
| waiting | Roxo #a855f7 | Aguardando dependência ou outro agente |
| waiting_user | Amarelo #eab308 | Aguardando o usuário |

## Formato

agents-definitions.json:

~~~json
{
  "updatedAt": "2026-12-26T15:06:19-03:00",
  "sourceDir": ".claude/agents",
  "agents": [
    {
      "id": "qa",
      "name": "QA",
      "role": "agent",
      "description": "Sobe a aplicação e executa testes de integração e E2E.",
      "sourceFile": ".claude/agents/qa.md",
      "parentId": "orquestrador"
    }
  ]
}
~~~

agents-status.json:

~~~json
{
  "updatedAt": "2026-12-26T15:06:19-03:00",
  "mission": {
    "title": "Escopo de chaves de cache do navegador",
    "startedAt": "2026-12-25T22:51:18-03:00",
    "finishedAt": null,
    "progress": 95
  },
  "agents": [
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

Campos de status:

- agentId: id do agente predefinido em agents-definitions.json.
- status: idle, working, done, waiting ou waiting_user.
- mainTask: tarefa principal atual ou a última executada.
- currentStep: passo em que está, ou o último passo depois de concluir.
- startedAt / finishedAt: ISO-8601 com fuso -03:00, ou null.
- progress: 0 a 100.
- subagents: robôs extras (id, name, role, status, mainTask, currentStep, startedAt, finishedAt, progress, parentId).

Grave os JSON em UTF-8 sem BOM.

## Modos de visualização

Na barra inferior, o seletor **Visualização: [ Pódio ] [ Parede ] [ Arena ]** troca o layout ao vivo, sem recarregar a página:

- **Pódio** (padrão): o Orquestrador fica em destaque sobre um pódio elevado à esquerda e os demais agentes ficam enfileirados lado a lado à direita, em fileiras de até 5, cada um com uma mesinha e um cubinho holográfico que acende na cor do status.
- **Parede**: o Orquestrador fica centralizado na plataforma elevada atrás e **todos** os demais agentes ficam em uma única fila horizontal contínua da esquerda para a direita, sobre uma bancada cuja largura acompanha a quantidade de agentes. Os rótulos se alternam acima e abaixo da fila para não se sobrepor.
- **Arena**: o layout circular em anéis concêntricos.

Ao trocar de modo, os robôs deslizam suavemente para as novas posições, o cenário do modo aparece/some com transição e a câmera se reenquadra. **Enquadrar todos** e **Resetar câmera** respeitam o modo ativo. O último modo escolhido fica salvo no navegador (`localStorage`, chave `kcm-monitor-view`). Para abrir direto em um modo, use `?view=podium`, `?view=wall` ou `?view=arena`.

## Modelo, apelido e effort (opcionais)

Cada item de `agents[]` e `subagents[]` em `agents-status.json` pode trazer:

- `model`: ID técnico do modelo (ex.: `claude-opus-5-6`, `claude-sonnet-5-6`, `gemini-4-neon-medium`, `gemini-helium-high`).
- `agentAlias`: apelido curto (ex.: `Opus`, `Sonnet`, `Haiku`, `Neon`, `Helium`, `Hydrogen`, `Pro`, `Flash`). Se faltar, é derivado do `model`.
- `effort`: `low`, `medium`, `high`, `max` etc. Se faltar, é lido do sufixo do `model` quando existir.

Nos balões 3D o título fica `Agente - Neon (medium)` (ou `Agente - Neon`, `Agente (medium)`). Sem nenhum dos campos, aparece só o nome, sem traço sobrando. Os cards do painel lateral e o painel de detalhes mostram **Modelo** (apelido + ID técnico) e **Effort** quando presentes.

O `claude-sync.mjs` detecta modelo e effort nos `.jsonl`/`.meta.json` do Claude Code. O `gemini-sync.mjs` detecta o `model` nas respostas das conversas do Antigravity e aceita na CLI as flags opcionais `--model`, `--agent-alias` e `--effort`. Os apelidos padrão podem ser ajustados com o objeto opcional `agentAliases` em `agents-definitions.json` (ex.: `"gemini-4-neon-medium": "Neon"`).

Instruções por orquestrador: `ORQUESTRADOR_INSTRUCOES_CLAUDE.md` e `ORQUESTRADOR_INSTRUCOES_GEMINI.md`.

Herança: cada agente em `agents-definitions.json` traz o padrão `model`, `agentAlias` e `effort` lido do frontmatter do `.md` (`null` quando o `.md` não define). No `agents-status.json` e no merge do `app.js`, se o status de execução trouxer algum desses campos ele sobrescreve o padrão; o que faltar é herdado automaticamente da definição.
