# Roadmap: publicação e melhorias do Monitor 3D de Agentes

> **Status: somente documentação.** Nada deste documento foi implementado ainda.
> As mudanças descritas aqui (remoção do nome "Kink Consent Manager", publicação em site estático, envio para Blob etc.) só devem ser feitas quando o usuário autorizar explicitamente.

Este documento prepara o Monitor 3D para **uso geral** (fora do Kink Consent Manager) e descreve uma forma **fácil e segura** de publicá-lo em um site estático, mantendo o painel atualizado a partir da máquina local por meio de um armazenamento rápido (Blob) ou de um endpoint simples.

---

## Sumário

1. [Mudança de marca / white-label](#1-mudança-de-marca--white-label)
2. [Arquitetura de publicação estática + feed remoto](#2-arquitetura-de-publicação-estática--feed-remoto)
3. [Como alimentar o Blob a partir da máquina local](#3-como-alimentar-o-blob-a-partir-da-máquina-local)
4. [Segurança e privacidade (checklist obrigatório)](#4-segurança-e-privacidade-checklist-obrigatório)
5. [Custo estimado](#5-custo-estimado)
6. [Plano de implementação por fases](#6-plano-de-implementação-por-fases)

---

## 1. Mudança de marca / white-label

### 1.1 Inventário do que hoje está amarrado ao "Kink Consent Manager"

Levantamento feito em 26/12/2026 (somente leitura):

| Arquivo | Onde | O que aparece hoje | Observação |
|---|---|---|---|
| `index.html` | linha 20, `<div class="brand-kicker">` | `Kink Consent Manager` | Texto visível no cabeçalho, acima de "Monitor de Agentes". |
| `index.html` | linha 6, `<title>` | `Monitor 3D de Agentes · KCM` | Título da aba do navegador; "KCM" é a sigla do projeto. |
| `index.html` | linha 21, `<div class="brand-title">` | `Monitor de Agentes` | Já é neutro; pode virar o subtítulo configurável. |
| `README.md` | linha 3 | "acompanhar os agentes reais do Kink Consent Manager" | Texto de apresentação. |
| `README.md` | linhas 25 e 49 | `C:\git\kinkconsentmanager\monitoragent` e pasta `c--git-kinkconsentmanager` | Caminhos de exemplo; basta trocar por um caminho genérico (ex.: `C:\git\<projeto>\monitoragent`). |
| `claude-sync.mjs` | linha 32 | `const PROJECT_HINT = "kinkconsentmanager";` | Usado para achar a pasta da sessão em `%USERPROFILE%\.claude\projects` (linha ~163). Já existe a variável `CLAUDE_PROJECT_DIR` para forçar outra pasta. |
| `gemini-sync.mjs` | linha 35 | `const PROJECT_HINT = "kinkconsentmanager";` | Usado para identificar a conversa do projeto nas sessões do Antigravity (`%USERPROFILE%\.gemini\antigravity\brain\...`, linha ~100). |
| `js/constants.js` | linhas 12 e 23–25 | chaves `kcm-monitor-view`, `kcm-monitor-sound`, `kcm-monitor-sound-volume`, `kcm-monitor-music` | Não aparecem na tela, mas guardam preferências no navegador. Renomear zera as preferências salvas (aceitável, ou manter por compatibilidade). |
| `ORQUESTRADOR_INSTRUCOES_CLAUDE.md` | linha 9 | cita `c--git-kinkconsentmanager` | Documentação do orquestrador. |

O `styles.css` só tem classes `.brand-*` (nomes de CSS, não texto), então não precisa mudar por causa da marca.

### 1.2 Proposta de configuração simples

Centralizar a marca em um único lugar e deixar o frontend aplicar no carregamento:

```json
{
  "brand": {
    "name": "Monitor 3D de Agentes",
    "subtitle": "Painel de agentes em tempo real",
    "shortName": "M3D"
  }
}
```

Ordem de precedência sugerida (da mais forte para a mais fraca):

1. **Query string**: `?brand=Agent%20Studio%203D&subtitle=...` (útil para testar ou para um mesmo deploy servir vários projetos).
2. **`monitor-config.json`** ao lado do `index.html` (arquivo pequeno, fácil de trocar por projeto/deploy sem mexer no código).
3. **`agents-definitions.json`**, campo opcional `brand` (já é carregado pelo monitor; bom quando cada projeto gera suas próprias definições).
4. **Padrão neutro no código**: `Monitor 3D de Agentes`.

O `app.js` (ou um pequeno módulo `js/brand.js`) aplicaria `document.title`, `.brand-kicker` e `.brand-title`. Se o arquivo de configuração não existir ou falhar, usa o padrão, sem erro visível.

Para os adapters, trocar o `PROJECT_HINT` fixo por:

- variável de ambiente (`MONITOR_PROJECT_HINT`), ou
- o mesmo `monitor-config.json` (`project.hint`), ou
- derivar do nome da pasta do repositório (`path.basename(REPO_ROOT)`), que já funciona para qualquer projeto.

As variáveis que já existem (`CLAUDE_PROJECT_DIR`, `CLAUDE_SESSION_ID`, `GEMINI_BRAIN_DIR`, `GEMINI_CONVERSATION_ID`) continuam valendo como override.

### 1.3 Sugestões de nomes neutros

- **Agent Studio 3D**
- **Monitor 3D de Agentes** (já é o título do README; opção mais simples)
- **Orchestra 3D**

Sugestão de combinação: kicker `Agent Studio 3D`, título `Monitor de Agentes`, aba `Agent Studio 3D · Monitor de Agentes`.

---

## 2. Arquitetura de publicação estática + feed remoto

### 2.1 Visão geral

```
Máquina local                                   Nuvem
┌──────────────────────────┐                   ┌──────────────────────────────┐
│ Claude / Gemini          │                   │ Site estático (CDN + HTTPS)  │
│   └─ adapters geram      │                   │ index.html, app.js, js/*,    │
│      agents-status.json  │                   │ styles.css, vendor/          │
│      agents-definitions  │                   └──────────────┬───────────────┘
│                          │                                  │ GET (polling)
│ watch-and-push.ps1  ─────┼── PUT/POST HTTPS (sanitizado) ──► │
│ ou publish-status.ps1    │                                  ▼
└──────────────────────────┘                   ┌──────────────────────────────┐
                                               │ Blob / R2  ou  endpoint      │
                                               │ agents-status.json           │
                                               │ agents-definitions.json      │
                                               └──────────────────────────────┘
```

- O **frontend continua 100% estático**: HTML, CSS, JS e os JSON. Nenhum servidor Node precisa rodar na nuvem.
- O `server.mjs` local continua existindo só para uso local (serve os arquivos e roda os adapters).
- A única diferença no monitor publicado é **de onde ele lê os JSON**: em vez de `agents-status.json` relativo, lê uma URL remota (Blob/endpoint).

### 2.2 Hospedagem estática (comparativo prático)

| Opção | Custo | Pontos fortes | Pontos de atenção |
|---|---|---|---|
| **Azure Static Web Apps** | Free tier suficiente para uso pessoal/equipe pequena | Já usado pelo usuário; HTTPS automático; CDN global; **autenticação nativa** (GitHub / Entra ID) para deixar o painel privado; deploy por GitHub Actions ou `swa deploy`. | Configuração de rotas/autenticação em `staticwebapp.config.json`; domínio `*.azurestaticapps.net`. |
| **Cloudflare Pages** | Free tier generoso | CDN global muito rápida; HTTPS automático; integra bem com **R2** e **Workers** (mesma conta) se escolher a Opção B; Cloudflare Access pode proteger o site. | Precisa de conta Cloudflare; deploy por Git ou `wrangler pages deploy`. |
| **GitHub Pages** | Grátis para repositórios públicos (privados dependem do plano) | Simples, HTTPS automático, deploy por GitHub Actions. | Não tem autenticação própria: o site é público. Só usar com dados sanitizados ou se o feed remoto exigir chave. |

Recomendação: **Azure Static Web Apps** (já conhecido e permite painel privado com login), ou **Cloudflare Pages** se a escolha for R2/Worker.

### 2.3 Armazenamento/transporte rápido do status

#### Opção A: mais simples e barata (Azure Blob Storage ou Cloudflare R2)

- Um container/bucket guarda `agents-status.json` e `agents-definitions.json`.
- **Escrita**: a máquina local faz `PUT` via HTTPS.
  - Azure Blob: `PUT https://<conta>.blob.core.windows.net/<container>/agents-status.json?<SAS>` com o cabeçalho `x-ms-blob-type: BlockBlob`.
  - R2: API compatível com S3 (requer assinatura AWS SigV4, mais trabalhosa em PowerShell puro) ou via Worker (Opção B). Por isso, em PowerShell puro, **Azure Blob com SAS** é o caminho mais simples.
- **Leitura**: o site estático faz `GET` com `cache: "no-store"`.
- Cabeçalhos no upload:
  - `Content-Type: application/json; charset=utf-8`
  - `Cache-Control: no-store, max-age=0` (evita que CDN/navegador mostrem status antigo).
- **Leitura privada sem expor a conta**:
  - container **privado** + **SAS de leitura** (`r`) com validade limitada, entregue só a quem pode ver o painel; ou
  - um proxy leve (Static Web Apps com função, ou Worker) que lê o Blob com credencial do servidor e devolve o JSON.
- **CORS**: liberar **somente a origem do site estático** (ex.: `https://<app>.azurestaticapps.net`), métodos `GET, HEAD` (e `PUT` apenas se o upload vier do navegador, o que não é o caso), cabeçalhos necessários (`x-ms-*`, `Content-Type`). Não usar `*` em produção.

Prós: quase zero configuração, custo mínimo, sem código de servidor.
Contras: o token de leitura fica no navegador de quem acessa (aceitável se for SAS só de leitura e com expiração); menos controle de quem lê.

#### Opção B: mais segura e com controle fino (Cloudflare Worker + R2/KV, ou Azure Functions + Blob, ou Upstash Redis REST)

- Um endpoint pequeno expõe:
  - `POST /publish`: recebe o JSON sanitizado, autenticado por `Authorization: Bearer <token de escrita>`. Valida tamanho máximo (ex.: 64 KB), `Content-Type` e formato básico antes de gravar.
  - `GET /status` e `GET /definitions`: devolvem o JSON; podem exigir token de leitura, cookie de sessão ou ficar atrás do login do Static Web Apps. **A URL direta do storage nunca é exposta.**
- Armazenamento por trás: R2 ou KV (Cloudflare), Blob (Azure) ou Upstash Redis REST (bom para JSON pequeno e atualizações frequentes).
- Evolução futura: `GET /events` com **SSE** (ou WebSocket) para o painel receber mudanças na hora, em vez de polling.

Prós: tokens separados de escrita/leitura, validação no servidor, possibilidade de revogar acesso, logs.
Contras: um pouco mais de código e configuração.

Recomendação prática: começar pela **Opção A com Azure Blob + SAS** (mais rápida de colocar no ar) e migrar para a **Opção B** se o painel for compartilhado com mais pessoas.

---

## 3. Como alimentar o Blob a partir da máquina local

Dois modos complementares. Nenhum deles altera `agents-status.json` nem `agents-definitions.json`: eles apenas **leem** esses arquivos.

### 3.1 Modo 1: script PowerShell automático (`watch-and-push.ps1`)

- Observa `agents-status.json` e `agents-definitions.json` com `FileSystemWatcher`.
- Aplica **debounce de 1 a 2 segundos** (os adapters gravam a cada ~2 s; evita vários uploads seguidos).
- Calcula **SHA-256** do conteúdo sanitizado e **só envia quando realmente mudou**.
- Faz `PUT` no Blob/endpoint com os cabeçalhos de cache e tipo corretos.
- Lê o token de uma variável de ambiente ou do Windows Credential Manager (nunca do repositório).
- Em caso de falha de rede, tenta de novo com espera crescente (ex.: 2 s, 5 s, 15 s) sem travar.

Esboço para revisão (**não criado ainda**):

```powershell
# watch-and-push.ps1  (ESBOÇO - não implementar ainda)
param(
  [string]$Dir = "C:\git\<projeto>\monitoragent",
  [int]$DebounceMs = 1500
)

$targets = @{
  "agents-status.json"      = "$env:MONITOR_BLOB_BASE/agents-status.json"
  "agents-definitions.json" = "$env:MONITOR_BLOB_BASE/agents-definitions.json"
}
$sasWrite = $env:MONITOR_BLOB_SAS_WRITE      # SAS só de escrita (cw), nunca commitado
$lastHash = @{}

function Get-SanitizedJson([string]$path, [string]$kind) {
  # 1. ler o arquivo (com retry curto se estiver sendo gravado)
  # 2. converter de JSON
  # 3. manter apenas os campos da allowlist (ver seção 4.1)
  # 4. remover caminhos locais, segredos e textos longos
  # 5. devolver JSON compacto em UTF-8
}

function Push-IfChanged([string]$name) {
  $json  = Get-SanitizedJson (Join-Path $Dir $name) $name
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $hash  = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($bytes))
  if ($lastHash[$name] -eq $hash) { return }   # nada mudou: não gasta requisição

  $headers = @{ "x-ms-blob-type" = "BlockBlob"; "Cache-Control" = "no-store, max-age=0" }
  Invoke-RestMethod -Method Put -Uri ($targets[$name] + "?" + $sasWrite) `
    -Headers $headers -ContentType "application/json; charset=utf-8" -Body $bytes
  $lastHash[$name] = $hash
}

$watcher = New-Object IO.FileSystemWatcher $Dir, "*.json"
$watcher.NotifyFilter = [IO.NotifyFilters]::LastWrite -bor [IO.NotifyFilters]::FileName
$pending = @{}
$action = { $pending[$Event.SourceEventArgs.Name] = Get-Date }

Register-ObjectEvent $watcher Changed -Action $action | Out-Null
Register-ObjectEvent $watcher Created -Action $action | Out-Null
Register-ObjectEvent $watcher Renamed -Action $action | Out-Null   # gravação atômica via rename
$watcher.EnableRaisingEvents = $true

# envio inicial
foreach ($n in $targets.Keys) { Push-IfChanged $n }

while ($true) {
  Start-Sleep -Milliseconds 300
  foreach ($n in @($pending.Keys)) {
    if ($targets.ContainsKey($n) -and ((Get-Date) - $pending[$n]).TotalMilliseconds -ge $DebounceMs) {
      $pending.Remove($n)
      try { Push-IfChanged $n } catch { Write-Warning "Falha ao publicar $n: $($_.Exception.Message)" }
    }
  }
}
```

Observações:
- Alguns editores/adapters gravam em arquivo temporário e renomeiam; por isso o evento `Renamed` também é observado.
- O script pode ser iniciado junto com `abrir-monitor.bat` no futuro (opcional).

### 3.2 Modo 2: publicação sob demanda pelo agente / CLI (`publish-status.ps1`)

- Um comando curto que o orquestrador, um agente auxiliar ou o usuário dispara quando quiser atualizar o painel publicado:

```powershell
# publish-status.ps1  (ESBOÇO - não implementar ainda)
powershell -ExecutionPolicy Bypass -File .\publish-status.ps1            # publica status + definições uma vez
powershell -ExecutionPolicy Bypass -File .\publish-status.ps1 -Only status
```

- Faz a mesma sanitização, o mesmo cálculo de hash e o mesmo `PUT` do Modo 1, mas **uma única vez**.
- Alternativa futura: um **hook opcional no `sync-core.mjs`**, desligado por padrão, que chama a publicação depois de gravar o status (ativado por variável de ambiente, ex.: `MONITOR_PUBLISH=1`). Assim o agente não precisa lembrar de publicar.

Uso combinado: Modo 1 ligado durante sessões longas; Modo 2 para atualizações pontuais ou quando não se quer um processo observando arquivos.

---

## 4. Segurança e privacidade (checklist obrigatório)

### 4.1 Sanitização / allowlist de campos antes do upload

**Nunca subir**: caminhos locais completos (`C:\Users\...`, `C:\git\...`), nomes de usuário da máquina, IDs de sessão, segredos/tokens, trechos de código, comandos executados, prompts ou descrições confidenciais.

Enviar **apenas** os campos permitidos:

| Arquivo | Campos permitidos | Tratamento |
|---|---|---|
| `agents-status.json` | `updatedAt`, `source`, `mission.title`, `mission.progress`, `mission.startedAt`, `mission.finishedAt` | `mission.description` só se for genérica; remover `sessionId` e `activityAt` se não forem necessários. |
| agentes (status) | `id`/`agentId`, `status`, `mainTask` (curto, até ~80 caracteres), `currentStep` (genérico, até ~80), `startedAt`, `finishedAt`, `progress`, `model`, `agentAlias`, `effort` | Remover `instanceId`, `steps` detalhados e qualquer campo desconhecido (allowlist, não blocklist). Em `currentStep`, trocar comandos (`Bash · ...`) por uma descrição genérica quando contiver caminho ou código. |
| `agents-definitions.json` | `id`, `name`, `role`, `parentId`, `model`, `agentAlias`, `effort`, `description` (opcional) | Remover `sourceFile` e `sourceDir` (revelam estrutura do repositório). |

Regras extras:
- Allowlist: qualquer campo que não esteja na lista é descartado.
- Limite de tamanho por texto e do arquivo inteiro.
- Um modo "privado" pode publicar ainda menos (ex.: só `id`, `status`, `progress`).

### 4.2 Gestão de segredos

- **SAS com permissão mínima**:
  - pusher local: SAS de **escrita apenas** (`cw` = create + write), sem leitura/listagem/exclusão;
  - leitor (painel): SAS de **leitura apenas** (`r`), ou nenhuma URL direta se usar a Opção B.
- **Expiração e rotação**: validade curta (ex.: dias ou poucas semanas) e renovação periódica; revogar se houver suspeita de vazamento (no Azure, política de acesso armazenada ou regenerar a chave).
- **Onde guardar**: variável de ambiente do usuário (`MONITOR_BLOB_SAS_WRITE`) ou **Windows Credential Manager / DPAPI** (`Export-Clixml` criptografa para o usuário atual).
- **Nunca** commitar token no repositório, nem colocar token de escrita no HTML/JS público. Se o painel usar token de leitura, que seja somente leitura e com expiração.

### 4.3 Acesso ao painel publicado

| Modo | Como funciona | Quando usar |
|---|---|---|
| **Privado (recomendado)** | Autenticação nativa do Azure Static Web Apps (GitHub / Entra ID) protegendo as rotas; ou Cloudflare Access. | Painel com informações de trabalho, mesmo sanitizadas. |
| **Privado simples** | Chave de acesso digitada uma vez e salva em `localStorage`/`sessionStorage`, enviada ao endpoint (Opção B) ou usada para montar a URL de leitura. | Quando não quiser configurar login. |
| **Público** | Sem login, mas **somente com dados sanitizados** e leitura somente leitura. | Demonstrações ou dados não sensíveis. |

### 4.4 Checklist antes de publicar

- [ ] Sanitizador ativo e testado com um JSON real (conferir que não há `C:`, usuário, `sessionId`, `instanceId`, `sourceFile`).
- [ ] Token de escrita guardado fora do repositório; token de leitura, se houver, é somente leitura.
- [ ] SAS com expiração definida e plano de rotação.
- [ ] CORS restrito à origem do site estático.
- [ ] `Cache-Control: no-store, max-age=0` nos JSON publicados.
- [ ] Painel em modo privado, ou público apenas com dados sanitizados.
- [ ] Teste de ponta a ponta: mudar um status local e ver o painel publicado atualizar em poucos segundos.

---

## 5. Custo estimado

- **Site estático**: free tier do Azure Static Web Apps, Cloudflare Pages ou GitHub Pages → **~R$ 0**.
- **Blob/R2**: um JSON de ~3 KB.
  - Armazenamento: alguns KB → desprezível.
  - Escritas: se o status muda a cada ~2–5 s durante uma sessão ativa de 8 h, algo como 6.000 a 15.000 escritas/dia no pior caso; com debounce + hash, bem menos (só quando muda).
  - Leituras: o painel consulta a cada poucos segundos; com 1 aba aberta por 8 h a cada 3 s → ~10.000 leituras/dia.
  - Nas faixas de preço usuais de Azure Blob / Cloudflare R2, esse volume fica na casa de **centavos por mês** ou **dentro do free tier** (R2, por exemplo, tem franquia mensal gratuita de operações). Conferir a tabela de preços vigente antes de decidir.
- **Worker/Functions (Opção B)**: free tier costuma cobrir esse volume de requisições.

Conclusão: para uso pessoal ou de uma equipe pequena, o custo esperado é **zero ou centavos por mês**.

---

## 6. Plano de implementação por fases

> Executar somente quando o usuário autorizar.

### Fase 1: White-label / remoção de "Kink Consent Manager"
- Criar a configuração de marca (`monitor-config.json` ou `brand` em `agents-definitions.json`) com padrão neutro.
- Trocar o kicker `Kink Consent Manager` e o `<title>` `... · KCM` em `index.html`.
- Atualizar textos do `README.md` e das instruções do orquestrador.
- Tornar `PROJECT_HINT` configurável nos adapters (`claude-sync.mjs`, `gemini-sync.mjs`), mantendo compatibilidade com o projeto atual.
- Decidir se renomeia as chaves `kcm-monitor-*` do `localStorage`.

### Fase 2: Sanitizador + script PowerShell pusher para Blob/R2
- Implementar a allowlist/sanitização (PowerShell, testável isoladamente).
- Criar `watch-and-push.ps1` (Modo 1) e `publish-status.ps1` (Modo 2).
- Testar **localmente** contra um Blob/container de teste, conferindo debounce, hash e cabeçalhos.
- Configurar CORS e SAS mínimos.

### Fase 3: Fonte remota no monitor + deploy no site estático
- Suporte a fonte remota no monitor: `?source=https://...` e/ou modal de configuração (URL do status, URL das definições, chave opcional salva no navegador).
- Tratar CORS e erros de rede com mensagem amigável, sem quebrar o modo local.
- Deploy do frontend estático (Azure Static Web Apps ou Cloudflare Pages), com proteção de acesso se for modo privado.
- Validar ponta a ponta e revisar o checklist da seção 4.4.
