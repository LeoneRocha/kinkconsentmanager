# Monitor de agentes: instruções

Escolha o arquivo do orquestrador em uso:

- **Claude Code:** [`ORQUESTRADOR_INSTRUCOES_CLAUDE.md`](ORQUESTRADOR_INSTRUCOES_CLAUDE.md) — `claude-sync.mjs`, detecção automática de modelo, apelido e effort, regra de 1 minuto.
- **Gemini (Antigravity):** [`ORQUESTRADOR_INSTRUCOES_GEMINI.md`](ORQUESTRADOR_INSTRUCOES_GEMINI.md) — `gemini-sync.mjs`, leitura de `.gemini\antigravity\brain`, CLI com `--model`, `--agent-alias` e `--effort`.

Formato dos JSON, cores e controles: `monitoragent/README.md`.

> **Economia de tokens (obrigatório):** sempre que for necessário gerar ou atualizar `agents-definitions.json` (com base nos agentes definidos na pasta de agentes: `.claude/agents/` no Claude Code ou `.agents/agents/` no Gemini) ou atualizar `agents-status.json` fora do sync automático em segundo plano, o orquestrador deve **chamar o `auxiliar` ou o modelo mais barato/leve disponível** para executar essa atualização mecânica (ex.: rodando `claude-sync.mjs` / `gemini-sync.mjs` ou atualizando o JSON), em vez de gastar tokens do modelo caro do orquestrador.

## Regras comuns

- **Convivência Gemini × Claude Code:** os dois adapters usam o núcleo `sync-core.mjs`, e prevalece quem teve a atividade real mais recente. Não é necessário rodar o servidor com `--no-claude-sync`.
- **Campos opcionais de status:** `model` (ID técnico), `agentAlias` (apelido curto) e `effort` (`low`, `medium`, `high`, `max`). Nos balões aparecem como `Agente - Neon (medium)`; sem eles, só o nome.
- **Conclusão final da demanda:** somente quando tudo terminar e nada estiver pendente, peça ao `auxiliar` que rode `--final` no adapter correspondente (veja as instruções de cada orquestrador). O monitor toca a música de vitória e mostra o balão **Demanda concluída**.
- **Conclusão:** `done` (verde) por 60 segundos a partir de `finishedAt`, depois `idle` (cinza).
- **Ninguém** cria agentes fictícios. Fora a atualização pelo orquestrador do Gemini (ou pelo `auxiliar` a pedido dele), os JSON não são editados à mão.
- **Git:** `agents-definitions.json` e `agents-status.json` são locais e gerados pelo script; os modelos versionados são os `*.base.json`.
- Falha do monitor não interrompe a demanda.

Herança: cada agente em `agents-definitions.json` traz o padrão `model`, `agentAlias` e `effort` lido do frontmatter do `.md` (`null` quando o `.md` não define). No `agents-status.json` e no merge do `app.js`, se o status de execução trouxer algum desses campos ele sobrescreve o padrão; o que faltar é herdado automaticamente da definição.
