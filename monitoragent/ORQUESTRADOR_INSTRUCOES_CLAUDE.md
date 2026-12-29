# Monitor 3D de Agentes: instruções para o orquestrador do Claude Code

Índice geral: `monitoragent/ORQUESTRADOR_INSTRUCOES.md`. Formato dos JSON, cores e controles: `monitoragent/README.md`.

> **Economia de tokens (obrigatório):** sempre que for necessário gerar ou atualizar `agents-definitions.json` (com base nos agentes definidos em `.claude/agents/`) ou atualizar `agents-status.json` fora do sync automático em segundo plano, **chame o `auxiliar` ou o modelo mais barato/leve disponível** para executar essa atualização mecânica (ex.: rodando `node monitoragent/claude-sync.mjs --once` ou atualizando o JSON). Não gaste tokens do modelo caro do orquestrador com essa tarefa.

## Como o status é atualizado

- **Automático:** com `abrir-monitor.bat` aberto, o `monitoragent/server.mjs` roda o adapter `monitoragent/claude-sync.mjs` a cada 2 segundos. Ele lê a sessão mais recente do projeto em `%USERPROFILE%\.claude\projects\c--git-kinkconsentmanager` e grava `monitoragent/agents-status.json` com `"source": "claude-code"`, sem gastar tokens.
- **Orquestrador do Claude Code:** só delega. Não lê nem grava os JSON. Acione pelo tipo predefinido (`qa`, `revisor` etc.), com `description` de 3 a 6 palavras em português, sem segredos nem dados pessoais: ela aparece na tela.
- Cada subagente com `agentType` igual a um agente predefinido aparece no próprio robô (ex.: `qa`). Robô extra só aparece com duas instâncias simultâneas do mesmo tipo (ex.: `qa-2`) ou tipo fora dos `.md`.
- Sincronização avulsa: `node monitoragent/claude-sync.mjs --once`. Prévia sem gravar: `node monitoragent/claude-sync.mjs --print`.

## Modelo, apelido e effort (opcionais)

O `claude-sync.mjs` detecta sozinho, nos `.jsonl` e `.meta.json` da sessão, o modelo e o effort de cada agente:

- **Modelo:** último `message.model` das respostas do agente (ou `model` do `agent-<id>.meta.json` do subagente).
- **Effort:** campos `effort`, `perTurnEffort` ou `message.output_config.effort` das linhas da sessão.
- **Apelido (`agentAlias`):** derivado do modelo (ex.: `claude-opus-5-6` → `Opus`, `claude-sonnet-5-6` → `Sonnet`, `claude-haiku-5-5` → `Haiku`). Pode ser personalizado com o objeto opcional `agentAliases` em `agents-definitions.json`.

Exemplos reais detectados na sessão do Claude Code:

| Agente | model | agentAlias | effort | Balão |
| --- | --- | --- | --- | --- |
| orquestrador | `claude-opus-5-6` | Opus | medium | Orquestrador - Opus (medium) |
| arquiteto | `claude-sonnet-5-6` | Sonnet | medium | Arquiteto - Sonnet (medium) |
| auxiliar | `claude-haiku-5-5` | Haiku | medium | Auxiliar - Haiku (medium) |

Agente que nunca rodou na sessão não traz modelo de execução e herda o padrão da definição (ex.: `Especialista - Opus (high)`). Só aparece apenas o nome quando nem o status nem a definição têm modelo, apelido ou effort.

Trecho de `agents-status.json`:

~~~json
{
  "agentId": "arquiteto",
  "status": "idle",
  "mainTask": "Planejar a entrega",
  "currentStep": "Concluído",
  "model": "claude-sonnet-5-6",
  "agentAlias": "Sonnet",
  "effort": "medium"
}
~~~

## Regra de 1 minuto

Quando um agente termina, ele fica `done` (verde) por 60 segundos a partir de `finishedAt`. Se não começar outra atividade nesse tempo, passa para `idle` (cinza), mantendo horários, último passo e modelo para consulta.

O orquestrador segue a mesma regra quando encerra o turno e não há subagente rodando:

- **Sem pergunta pendente:** `done` por 60 segundos e depois `idle`.
- **Terminou com pergunta ao usuário:** `waiting_user` por até 10 minutos e depois `idle`.
- **Com subagente rodando:** `waiting`, até o último terminar.

## Convivência com o Gemini

O `claude-sync.mjs` não sobrescreve um `agents-status.json` mais recente gravado pelo Gemini (`"source": "gemini"`) ou manualmente. Prevalece quem teve a atividade real mais recente.

## Encerramento

Quando todos terminarem e não houver mais agente a acionar, o orquestrador chama o `auxiliar` por último. Ele roda uma vez, na raiz, `node monitoragent/claude-sync.mjs --once` e devolve o último status. Falha do monitor não reprova a entrega.

Nessa leitura avulsa, o orquestrador e o `auxiliar` ainda aparecem ativos, porque estão trabalhando nela. Com o monitor aberto, a sincronização automática os passa sozinha para `done` e depois `idle`; não edite o JSON para isso.

Herança: cada agente em `agents-definitions.json` traz o padrão `model`, `agentAlias` e `effort` lido do frontmatter do `.md` (`null` quando o `.md` não define). No `agents-status.json` e no merge do `app.js`, se o status de execução trouxer algum desses campos ele sobrescreve o padrão; o que faltar é herdado automaticamente da definição.

## Conclusão final da demanda (música e balão)

Só quando **todas** as etapas, revisões e ajustes terminarem com sucesso e não houver nada pendente, sinalize a conclusão final pelo `auxiliar` ou pelo modelo mais barato/leve disponível.

Exemplo de brief para o último acionamento do `auxiliar`: "A implementação, os testes e a revisão terminaram e não há pendências. Rode `node monitoragent/claude-sync.mjs --final` e me informe o último status."

~~~powershell
node monitoragent/claude-sync.mjs --final
~~~

O comando atualiza o status como de costume e grava um sinal único em `monitoragent/final-completion.json`, que a sincronização automática não apaga. O monitor toca a música de vitória e mostra um balão subindo com **Demanda concluída**. Não é preciso limpar o sinal antes da próxima demanda.

**Não use** `--final` entre etapas, ao encerrar apenas um turno, enquanto aguarda resposta do usuário, nem quando a demanda for abortada, interrompida ou falhar. Nesses casos, use somente `node monitoragent/claude-sync.mjs --once`. O fim de um agente individual (`done`) não dispara essa comemoração.

## agents-status.json enxuto (economia de tokens)

`agents-definitions.json` é gerado **uma única vez no início da orquestração** (pelo `auxiliar` ou script) com a parte fixa de cada agente: `id`, `name`, `role`, `description`, `parentId`, `model`, `agentAlias`, `effort`. O sync em segundo plano não o regrava; para regenerar de propósito: `node monitoragent/claude-sync.mjs --definitions`.

`agents-status.json` deve ser mínimo: liste só os agentes com atividade ou mudança, sem repetir `name`, `role`, `description`, e informe `model`, `agentAlias` e `effort` **apenas** se mudaram em relação à definição. Agente ausente aparece como `idle` com os dados de `agents-definitions.json`.

~~~json
{
  "updatedAt": "2026-12-26T17:10:00-03:00",
  "source": "claude-code",
  "agents": [
    { "agentId": "orquestrador", "status": "waiting", "currentStep": "Aguardando implementador" },
    { "agentId": "implementador", "status": "working", "currentStep": "Editando controller", "startedAt": "2026-12-26T17:05:00-03:00", "model": "claude-sonnet-5-6" }
  ]
}
~~~

O `claude-sync.mjs` já grava nesse formato enxuto automaticamente.