# Monitor 3D de Agentes: instruções para o orquestrador do Gemini (Antigravity)

Índice geral: `monitoragent/ORQUESTRADOR_INSTRUCOES.md`. Formato dos JSON, cores e controles: `monitoragent/README.md`.

> **Economia de tokens (obrigatório):** sempre que for necessário gerar ou atualizar `agents-definitions.json` (com base nos agentes definidos em `.agents/agents/`) ou atualizar `agents-status.json` fora do sync automático em segundo plano, **chame o `auxiliar` ou o modelo mais barato/leve disponível** para executar essa atualização mecânica (ex.: rodando `node monitoragent/gemini-sync.mjs --agent <id> --status <status> ...` ou atualizando o JSON). Não gaste tokens do modelo caro do orquestrador com essa tarefa.

## Como o status é atualizado

O adapter `monitoragent/gemini-sync.mjs` (rodado pelo `server.mjs` a cada 2 segundos junto com o `claude-sync.mjs`) monta o status do Gemini a partir de:

1. Sessões do Antigravity em `%USERPROFILE%\.gemini\antigravity\brain\<conversa>\.system_generated\logs\transcript.jsonl` (a conversa que chama `invoke_subagent` é o orquestrador; cada subagente criado tem sua própria conversa).
2. `monitoragent/gemini-status.json`, gravado pela CLI abaixo.
3. `monitoragent/agents-status.json` gravado direto pelo orquestrador com `"source": "gemini"`.

Ele publica com `"source": "gemini"` só quando a atividade do Gemini é a mais recente.

## Atualização pela CLI (recomendado)

~~~powershell
node monitoragent/gemini-sync.mjs --agent implementador --status working --task "Implementar BE-1" --step "Editando controller"
node monitoragent/gemini-sync.mjs --agent implementador --status working --model "gemini-neon" --agent-alias "Neon" --effort "medium" --task "Implementar BE-1" --step "Editando controller"
node monitoragent/gemini-sync.mjs --agent implementador --status done
node monitoragent/gemini-sync.mjs --mission "FormularioContato" --orchestrator-status waiting
node monitoragent/gemini-sync.mjs --orchestrator-status working --model "gemini-helium-high"
~~~

- `--status`: `idle`, `working`, `waiting`, `waiting_user` ou `done`.
- `--model`, `--agent-alias` e `--effort` são **opcionais**. Sem `--agent`, valem para o orquestrador. Use `-` como valor para limpar o campo.
- Se `--agent-alias` não for informado, o apelido é derivado do modelo (`gemini-4-neon-medium` → `Neon`, `gemini-helium-high` → `Helium`, `gemini-4-hydrogen-tiered-high` → `Hydrogen`). Se `--effort` não for informado, ele é lido do sufixo do modelo quando existir.
- Use os `id`s de `monitoragent/agents-definitions.json` (`orquestrador`, `arquiteto`, `auxiliar`, `especialista`, `implementador`, `pacotes`, `qa`, `redator`, `revisor`, `sonar`, `ux`).

## Detecção automática

Mesmo sem a CLI, o `gemini-sync.mjs` lê o campo `model` das respostas (`PLANNER_RESPONSE`) de cada conversa do Antigravity e preenche `model`, `agentAlias` e `effort`. Se o estado gravado pela CLI ou direto não trouxer modelo, ele é completado com o detectado na mesma sessão, sem sobrescrever o que foi informado.

Exemplos reais detectados na sessão do Gemini:

| Agente | model | agentAlias | effort | Balão |
| --- | --- | --- | --- | --- |
| orquestrador | `gemini-helium-high` | Helium | high | Orquestrador - Helium (high) |
| implementador | `gemini-helium-medium` | Helium | medium | Implementador - Helium (medium) |
| auxiliar | `gemini-4-hydrogen-tiered-high` | Hydrogen | high | Auxiliar - Hydrogen (high) |
| revisor | `gemini-4-hydrogen-tiered-high` | Hydrogen | high | Revisor - Hydrogen (high) |

## Atualização direta do JSON

Se preferir gravar `monitoragent/agents-status.json` direto (UTF-8 sem BOM), use `"source": "gemini"` e `updatedAt` atual:

~~~json
{
  "updatedAt": "2026-12-26T17:05:00-03:00",
  "source": "gemini",
  "mission": { "title": "FormularioContato", "startedAt": "2026-12-26T16:36:05-03:00", "finishedAt": null, "progress": 40 },
  "agents": [
    {
      "agentId": "orquestrador",
      "status": "waiting",
      "mainTask": "FormularioContato",
      "currentStep": "Aguardando subagente: Implementar Backend BE-1",
      "startedAt": "2026-12-26T16:36:05-03:00",
      "finishedAt": null,
      "progress": 40,
      "model": "gemini-helium-high",
      "agentAlias": "Helium",
      "effort": "high"
    },
    {
      "agentId": "implementador",
      "status": "working",
      "mainTask": "Implementar Backend BE-1",
      "currentStep": "Editando controller",
      "startedAt": "2026-12-26T16:39:16-03:00",
      "finishedAt": null,
      "progress": 50,
      "model": "gemini-neon",
      "agentAlias": "Neon",
      "effort": "medium"
    }
  ],
  "subagents": []
}
~~~

Os campos `model`, `agentAlias` e `effort` também valem para os itens de `subagents[]`.

## Quando atualizar

Ao iniciar a missão, ao disparar cada subagente (`working`), ao mudar de passo, ao aguardar retorno (`waiting` / `waiting_user`) e ao concluir (`done` com `finishedAt`). O monitor volta sozinho de `done` para `idle` após 1 minuto. Pode delegar essa atualização mecânica ao `auxiliar`.

Nunca grave segredos nem dados pessoais no JSON. Não crie agentes fictícios. Falha do monitor não interrompe a demanda.

Herança: cada agente em `agents-definitions.json` traz o padrão `model`, `agentAlias` e `effort` lido do frontmatter do `.md` (`null` quando o `.md` não define). No `agents-status.json` e no merge do `app.js`, se o status de execução trouxer algum desses campos ele sobrescreve o padrão; o que faltar é herdado automaticamente da definição.

## Conclusão final da demanda (música e balão)

Só quando **todas** as etapas, revisões e ajustes terminarem com sucesso e não houver nada pendente, sinalize a conclusão final pelo `auxiliar` ou pelo modelo mais barato/leve disponível.

Exemplo de brief para o último acionamento do `auxiliar`: "A implementação, os testes e a revisão terminaram e não há pendências. Rode `node monitoragent/gemini-sync.mjs --final` e me informe o último status."

~~~powershell
node monitoragent/gemini-sync.mjs --final
~~~

O comando atualiza o status como de costume e grava um sinal único em `monitoragent/final-completion.json`, que a sincronização automática não apaga. O monitor toca a música de vitória e mostra um balão subindo com **Demanda concluída**. Não é preciso limpar o sinal antes da próxima demanda.

**Não use** `--final` entre etapas, ao encerrar apenas um turno, enquanto aguarda resposta do usuário, nem quando a demanda for abortada, interrompida ou falhar. Nesses casos, use somente `node monitoragent/gemini-sync.mjs --once`. O fim de um agente individual (`done`) não dispara essa comemoração.

## agents-status.json enxuto (economia de tokens)

`agents-definitions.json` é gerado **uma única vez no início da orquestração** (pelo `auxiliar` ou script) com a parte fixa de cada agente: `id`, `name`, `role`, `description`, `parentId`, `model`, `agentAlias`, `effort`. O sync em segundo plano não o regrava; para regenerar de propósito: `node monitoragent/claude-sync.mjs --definitions`.

`agents-status.json` deve ser mínimo: liste só os agentes com atividade ou mudança, sem repetir `name`, `role`, `description`, e informe `model`, `agentAlias` e `effort` **apenas** se mudaram em relação à definição. Agente ausente aparece como `idle` com os dados de `agents-definitions.json`.

~~~json
{
  "updatedAt": "2026-12-26T17:10:00-03:00",
  "source": "gemini",
  "agents": [
    { "agentId": "orquestrador", "status": "waiting", "currentStep": "Aguardando implementador" },
    { "agentId": "implementador", "status": "working", "currentStep": "Editando controller", "startedAt": "2026-12-26T17:05:00-03:00", "model": "gemini-4-neon-medium" }
  ]
}
~~~

A CLI `node monitoragent/gemini-sync.mjs --agent implementador --status working --step "..."` e os adapters já gravam nesse formato enxuto.