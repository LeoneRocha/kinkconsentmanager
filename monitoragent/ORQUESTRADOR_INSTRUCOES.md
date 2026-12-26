# Monitor de agentes: instruções

Formato dos JSON, cores e controles: `monitoragent/README.md` (leia só para mexer no monitor).

- **Automático:** com `abrir-monitor.bat` aberto, o `claude-sync.mjs` atualiza tudo a cada 2 segundos, sem gastar tokens. Ninguém precisa fazer nada.
- **Orquestrador:** só delega. Não lê nem grava os JSON. Aciona pelo tipo predefinido (`qa`, `revisor` etc.), com `description` de 3 a 6 palavras em português, sem segredos nem dados pessoais: ela aparece na tela.
- **Encerramento:** quando todos terminarem e não houver mais agente a acionar, o orquestrador chama o `auxiliar` por último. Ele roda uma vez, na raiz, `node monitoragent/claude-sync.mjs --once` e devolve o último status. Durante a demanda, não acione o `auxiliar` só para isso.
- **Ninguém** edita os JSON à mão nem cria agentes fictícios.
- **Git:** `agents-definitions.json` e `agents-status.json` são locais e gerados pelo script; os modelos versionados são os `*.base.json`. Todo JSON novo que o monitor atualizar segue esse padrão: o `.gitignore` já ignora `monitoragent/*.json`, menos os `*.base.json`.
- Falha do monitor não interrompe a demanda.
