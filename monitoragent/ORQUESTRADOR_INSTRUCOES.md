# Monitor de agentes: instruções

Formato dos JSON, cores e controles: `monitoragent/README.md` (leia só para mexer no monitor).

- **Automático:** com `abrir-monitor.bat` aberto, o `claude-sync.mjs` atualiza tudo a cada 2 segundos, sem gastar tokens. Ninguém precisa fazer nada.
- **Orquestrador:** só delega. Não lê nem grava os JSON. Aciona pelo tipo predefinido (`qa`, `revisor` etc.), com `description` de 3 a 6 palavras em português, sem segredos nem dados pessoais: ela aparece na tela e no git.
- **Auxiliar:** se o monitor não estiver aberto, roda uma vez, na raiz, `node monitoragent/claude-sync.mjs --once`, dentro de uma tarefa que já recebeu. Não acione o `auxiliar` só para isso.
- **Ninguém** edita os JSON à mão nem cria agentes fictícios.
- **Definições:** `agents-definitions.json` é local e gerado de `.claude/agents/*.md`; o modelo versionado é `agents-definitions.base.json`.
- Falha do monitor não interrompe a demanda.
