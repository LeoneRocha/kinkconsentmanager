# Monitor 3D de Agentes

Página estilo game para acompanhar orquestradores, subagentes e agentes do Kink Consent Manager. A cena 3D e os painéis são atualizados pelo arquivo `agents-status.json`, sem recarregar a página.

## Como abrir no Windows

Dê dois cliques em `abrir-monitor.bat`.

O script chama `start-monitor.ps1`, sobe um servidor local (Node.js; se não houver, Python) e abre o navegador em:

```
http://localhost:8787
```

Se a porta 8787 estiver ocupada, o servidor tenta a próxima porta livre e mostra o endereço no terminal.

Também é possível iniciar direto:

```powershell
cd C:\git\kinkconsentmanager\monitoragent
node .\server.mjs
```

A cópia do Three.js fica em `vendor/three.min.js`, então a cena funciona offline.

Se abrir o `index.html` direto pelo `file://`, o navegador pode bloquear a leitura automática do JSON. Nesse caso use **Carregar JSON local**.

## Atualização

A página consulta `agents-status.json` a cada 2 segundos (dá para trocar para 1 s, 5 s ou pausar). Qualquer agente ou script pode reescrever esse arquivo: robôs novos entram com animação, os que saíram são removidos e os existentes mudam de status, posição e textos na hora.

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
| `idle` | Cinza `#6b7280` | Inativo |
| `working` | Laranja `#f97316` | Trabalhando |
| `done` | Verde `#22c55e` | Concluído |
| `waiting` | Roxo `#a855f7` | Aguardando dependência ou outro agente |
| `waiting_user` | Amarelo `#eab308` | Aguardando o usuário |

## Formato do `agents-status.json`

```json
{
  "updatedAt": "2026-12-26T14:52:10-03:00",
  "mission": {
    "title": "Formulário de Contato do Kink Consent Manager",
    "description": "Resumo curto da tarefa principal.",
    "startedAt": "2026-12-26T14:05:00-03:00",
    "finishedAt": null,
    "progress": 58
  },
  "agents": [
    {
      "id": "orch-1",
      "name": "Orquestrador KCM",
      "role": "orchestrator",
      "status": "working",
      "mainTask": "Coordenar a feature Formulário de Contato",
      "currentStep": "Acompanhando frontend e backend em paralelo",
      "startedAt": "2026-12-26T14:05:00-03:00",
      "finishedAt": null,
      "progress": 58,
      "parentId": null,
      "steps": [
        {
          "name": "Delegar trabalho aos subagentes",
          "status": "done",
          "startedAt": "2026-12-26T14:14:00-03:00",
          "finishedAt": "2026-12-26T14:18:00-03:00"
        }
      ]
    }
  ]
}
```

Campos:

- `mission.title`: tarefa principal geral.
- `mission.startedAt` / `mission.finishedAt`: início e fim. Se `finishedAt` for `null`, a tela mostra o tempo decorrido ao vivo.
- `mission.progress`: 0 a 100. Se faltar, usa a média dos agentes.
- `agents`: lista dinâmica. Pode ter 1, 6, 12, 20 ou mais agentes e mais de um orquestrador.
- `id`: identificador estável.
- `name`: nome exibido.
- `role`: `orchestrator`, `subagent` ou `agent`.
- `status`: `idle`, `working`, `done`, `waiting` ou `waiting_user`.
- `mainTask`: tarefa principal do agente.
- `currentStep`: passo em que está.
- `startedAt` / `finishedAt`: hora iniciada e hora finalizada. Aceita ISO, `HH:mm:ss` ou `dd/mm/aaaa HH:mm:ss`. Use `null` em `finishedAt` enquanto estiver em andamento.
- `progress`: 0 a 100.
- `parentId`: opcional. Liga o subagente ao orquestrador pelos feixes 3D. Sem `parentId`, um único orquestrador recebe as conexões; com vários, liga ao mais próximo.
- `steps`: lista opcional de passos, cada um com `name`, `status`, `startedAt` e `finishedAt`.

O layout coloca os orquestradores no centro, elevados, e distribui os demais em anéis concêntricos, abrindo novos anéis quando há muitos agentes.

Grave o JSON em UTF-8.
