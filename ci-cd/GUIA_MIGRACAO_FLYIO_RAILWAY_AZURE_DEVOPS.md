# Guia de Migração da API KCM — Azure Container Apps → Fly.io ou Railway (com Azure DevOps)

> **Escopo:** passo a passo de configuração e deploy da **API backend** (`kinkconsentmanager-api`) caso ela seja migrada do **Azure Container Apps** para **Fly.io** (Opção A) ou **Railway** (Opção B), e o que precisa ser ajustado no **Azure DevOps**.
> O **frontend** (Azure Static Web Apps) **não muda** nesta migração.
> **Segredos:** este documento cita apenas os **nomes** das variáveis/secrets. Nunca cole valores reais aqui nem no repositório — use placeholders como `<SEU_TOKEN>`.
> Levantamento feito em 19/12/2026 a partir do repositório `C:\git\kinkconsentmanager` e dos metadados (não sensíveis) do Container App no Azure.

---

## Sumário

1. [Visão geral do cenário atual](#1-visão-geral-do-cenário-atual)
2. [Decisão sobre Docker Hub (público vs. privado)](#2-decisão-sobre-docker-hub-público-vs-privado)
3. [Opção A — Migração e deploy na Fly.io](#3-opção-a--migração-e-deploy-na-flyio)
4. [Opção B — Migração e deploy na Railway](#4-opção-b--migração-e-deploy-na-railway)
5. [Checklist de ajustes no Azure DevOps](#5-checklist-de-ajustes-no-azure-devops)
6. [Plano de virada (cutover) sem downtime e pós-migração](#6-plano-de-virada-cutover-sem-downtime-e-pós-migração)
7. [Rollback](#7-rollback)
8. [Referências](#8-referências)

---

## 1. Visão geral do cenário atual

### 1.1 Arquivos relevantes em `ci-cd/` e no backend

| Arquivo | Papel hoje |
| ------- | ---------- |
| `ci-cd/azure-devops/azure-pipelines.yml` | Pipeline multiestágio do Azure DevOps (arquivo cadastrado na pipeline). |
| `ci-cd/azure-devops/templates/` | Templates chamados pelo pipeline (CI, imagem Docker, molde de deploy e passos). |
| `ci-cd/azure-container-apps/containerapp.template.yaml` | Modelo declarativo do Container App (sem segredos). |
| `ci-cd/azure-container-apps/deploy-containerapp.ps1` / `.sh` | Criação manual do Container App. |
| `ci-cd/azure-container-apps/update-containerapp-image.sh` | Atualiza a imagem do Container App existente (`az containerapp update --image ...`) e, opcionalmente, faz smoke test em `/health`. Usado pelo estágio de deploy. |
| `ci-cd/azure-container-apps/resolve-dockerhub-creds.sh` | Resolve usuário/token do Docker Hub a partir da sessão `docker login` (service connection), sem imprimir o token. |
| `ci-cd/azure-container-apps/env.containerapps.example` | Exemplo (sem valores) das variáveis de ambiente da API no Container Apps. |
| `backend/APIs/KinkConsentManager.API/Dockerfile` | Imagem da API (.NET 10, `ASPNETCORE_URLS=http://+:8080`, `EXPOSE 8080`, usuário não-root `kinkconsent`, `HEALTHCHECK` em `http://127.0.0.1:8080/health`). Contexto de build: pasta `backend/`. |
| `backend/APIs/KinkConsentManager.API/docker-compose.prod.yml` | Compose de produção (mapeia `8081:8080`, variáveis de ambiente de referência). |

### 1.2 Como o pipeline do Azure DevOps funciona hoje

Arquivo: `ci-cd/azure-devops/azure-pipelines.yml`, com jobs, estágios e passos em `ci-cd/azure-devops/templates/`.

- **Trigger:** `main`, quando mudam `frontend/**`, `backend/**` ou `ci-cd/**` (ignora `docs/**` e `**/*.md`). `pr: none`.
- **Variable Group:** `kinkconsentmanager-ci-vars` (sobrepõe os defaults do YAML).
- **Estágios:**
  1. `CI_Build_Quality` — build/testes do Frontend (Angular 22, Jest, SonarCloud) e do Backend (.NET 10, NUnit, cobertura), publicação dos artefatos ZIP.
  2. `CD_Docker_Image` — imagem Docker do Frontend (`leonecr/kinkconsentmanager-ui`), desativada por padrão.
  3. `CD_Docker_Image_Backend` — build da imagem da API (`Dockerfile: backend/APIs/KinkConsentManager.API/Dockerfile`, contexto `backend/`), smoke test local (`/health` na porta `8080`) e **push para o Docker Hub** `leonecr/kinkconsentmanager-api` com as tags `$(Build.BuildId)` e `latest`, usando a service connection `dockerRegistryServiceConnection`. Só roda se `enableBackendDockerBuildPush = true` e branch `main`.
  4. `CD_Approval_Production` — aprovação única no Environment `production` (aprovadores + controle de branch `refs/heads/main`), controlada por `requireCdApproval` (padrão `true`).
  5. Estágios de deploy Azure (App Service, Static Web App, Docker App Service).
  6. `CD_Deploy_Azure_ContainerApps_Backend` — deploy da API no Container Apps. Depende de `CI_Build_Quality`, `CD_Approval_Production` e `CD_Docker_Image_Backend`; só roda se `enableBackendContainerAppsDeploy = true` e branch `main`. Faz login no Docker Hub pela service connection (quando necessário) e executa `AzureCLI@2` com `azureServiceConnection`, chamando `ci-cd/azure-container-apps/update-containerapp-image.sh`, que aponta o Container App para `leonecr/kinkconsentmanager-api:$(Build.BuildId)` (ou `:latest` se não houve build/push) e pode rodar smoke test em `/health` (`enableBackendPostDeploySmokeTest`).

Variáveis do YAML ligadas ao deploy da API: `enableBackendContainerAppsDeploy` (padrão `false`), `azureResourceGroup` (`kinkconsentmanagerrg`), `azureContainerAppName` (`kinkconsentmanager-api`), `azureContainerAppsEnvironment` (`kinkconsentmanager-cae`), `containerImageSource` (`dockerhub`), `azureContainerRegistryName`, `dockerRegistryServiceConnection`, `dockerHubUsername`, `dockerHubPassword`, `azureContainerAppUrl`, `backendDockerImageRepository` (`leonecr/kinkconsentmanager-api`), `enableBackendPostDeploySmokeTest`, `requireCdApproval`, `azureServiceConnection`.

### 1.3 Configuração atual do Container App `kinkconsentmanager-api` (Azure)

| Item | Valor atual |
| ---- | ----------- |
| Resource Group / Ambiente | `kinkconsentmanagerrg` / `kinkconsentmanager-cae` |
| Região | **East US** |
| Imagem | `leonecr/kinkconsentmanager-api:6276` (Docker Hub) |
| Registry | `docker.io`, com credencial configurada (secret `dockerio-leonecr`). **A imagem é pública**: um pull anônimo do manifest da tag `6276` retornou HTTP 200. |
| Recursos | **0.25 vCPU / 0.5 GiB** (armazenamento efêmero 1 GiB) |
| Escala | `minReplicas: 0`, `maxReplicas: 1`, regra HTTP `concurrentRequests: 10`, `cooldownPeriod: 360` s, `pollingInterval: 30` s |
| Revisões | Modo `Single` |
| Ingress | Externo, HTTPS obrigatório (`allowInsecure: false`), `targetPort: 8080`, transporte `Auto` |
| FQDN padrão | `kinkconsentmanager-api.politeground-4f8c224e.eastus.azurecontainerapps.io` |
| Domínio customizado | `api.kinkconsentmanager.com` (certificado gerenciado, SNI) |
| DNS | `kinkconsentmanager.com` usa **Cloudflare** (NS `chase.ns.cloudflare.com` / `mona.ns.cloudflare.com`). `api.kinkconsentmanager.com` resolve para IPs da Cloudflare com **TTL 300 s** (registro proxied). |
| Probes | **Liveness** `GET /health` porta `8080` (delay 15 s, período 30 s, timeout 5 s, falhas 3) · **Readiness** `GET /ready` porta `8080` (delay 10 s, período 15 s, timeout 5 s, falhas 48) |
| Volume | `serilog-logs` (Azure Files `kcm-api-logs`) montado em `/app/logs` |

### 1.4 Variáveis de ambiente atuais da API (somente nomes — 34)

```text
ASPNETCORE_ENVIRONMENT
ASPNETCORE_URLS
DatabaseProvider
Database__SkipInitialization
APPLICATIONINSIGHTS_CONNECTION_STRING
ApplicationUrls__FrontendPublicBaseUrl
Authentication__ExternalIdentity__Providers__Google__ClientIds__0
Authentication__ExternalIdentity__Providers__Google__Enabled
Authentication__Microsoft__ClientId
Authentication__Microsoft__ClientSecret
Authentication__Microsoft__Enabled
ChecklistProtection__CompressionLevel
ChecklistProtection__EnableCompress
ChecklistProtection__EnableCryptography
ConnectionStrings__DefaultConnection
Cors__AllowedOrigins__0
Cors__AllowedOrigins__1
Cors__AllowedOrigins__2
Cors__AllowedOrigins__3
KcmCrypto__Kek__Keys__1
KcmCrypto__Pepper__Keys__1
SecuritySettings__AesGcmSettings__Key
SmartCoreHub__NotificationDispatch__ApiKey
SmartCoreHub__NotificationDispatch__ServiceEndpointUrl
TokenConfigurations__Secret
ForwardedHeaders__KnownNetworks__0
Serilog__WriteTo__1__Args__path
Serilog__WriteTo__1__Args__rollingInterval
Serilog__WriteTo__1__Args__retainedFileTimeLimit
Serilog__WriteTo__1__Args__fileSizeLimitBytes
Serilog__WriteTo__1__Args__rollOnFileSizeLimit
Serilog__MinimumLevel__Default
Serilog__WriteTo__1__Args__buffered
Serilog__WriteTo__1__Args__flushToDiskInterval
```

**Sensíveis** (tratar como secret no destino, nunca versionar): `ConnectionStrings__DefaultConnection`, `TokenConfigurations__Secret`, `KcmCrypto__Kek__Keys__1`, `KcmCrypto__Pepper__Keys__1`, `SecuritySettings__AesGcmSettings__Key`, `Authentication__Microsoft__ClientSecret`, `SmartCoreHub__NotificationDispatch__ApiKey`, `APPLICATIONINSIGHTS_CONNECTION_STRING`.

> **Como exportar os valores com segurança:** copie direto do Portal/CLI do Azure para o painel/CLI do destino, **sem** gravar em arquivo versionado e **sem** imprimir no terminal. Exemplo (lista apenas nomes):
> ```bash
> az containerapp show -n kinkconsentmanager-api -g kinkconsentmanagerrg \
>   --query "properties.template.containers[0].env[].name" -o tsv
> ```

### 1.5 Pontos de atenção que valem para as duas opções

1. **Porta:** a API escuta em `8080` (`ASPNETCORE_HTTP_PORTS=8080`). Mantenha `ASPNETCORE_URLS=http://+:8080` e aponte a porta interna do destino para `8080`.
2. **Banco de dados:** a API usa PostgreSQL (`ConnectionStrings__DefaultConnection`). Se o banco estiver no Azure, libere o acesso de rede para a nova plataforma (ou use regra que permita o IP de saída dela). Teste a latência: hoje o Container App roda em **East US**; a Fly.io em `gru` (São Paulo) pode ficar mais perto ou mais longe do banco, dependendo de onde ele está.
3. **`ForwardedHeaders__KnownNetworks__0`:** hoje está ajustado para a rede do proxy do Container Apps (`100.64.0.0/10`). Em Production a API só aceita `X-Forwarded-Proto` de rede declarada; sem isso o login Microsoft pode gerar `redirect_uri` em `http://` e o Entra ID recusa. **Teste o login Microsoft** no ambiente novo antes da virada e, se falhar, revise essa variável (o cadastro de `redirect_uri` no Entra ID não muda se o domínio continuar `api.kinkconsentmanager.com`).
4. **Logs em arquivo:** `/app/logs` hoje é um Azure Files. Na Fly.io/Railway o disco é efêmero (a Fly.io tem volumes, que prendem a máquina a uma região/host). Prefira `stdout` + Application Insights (`APPLICATIONINSIGHTS_CONNECTION_STRING`) ou aceite que os arquivos de log se perdem a cada deploy/parada.
5. **Data Protection:** as chaves ficam em `/app/data-protection-keys` (disco efêmero, usuário `kinkconsent`). Comportamento igual ao atual (reinício gera novas chaves); nada muda, mas não conte com persistência.
6. **Escala a zero:** hoje `minReplicas: 0` com cooldown de 360 s. Fly.io e Railway também dormem quando ociosas, mas com regras próprias (ver cada opção). Haverá *cold start* na primeira requisição.
7. **CORS:** `Cors__AllowedOrigins__0..3` devem continuar liberando `https://kinkconsentmanager.com` e `https://www.kinkconsentmanager.com` (e as origens do Static Web Apps, se usadas). O cabeçalho `Retry-After` já é exposto pela API para a contagem regressiva do formulário de contato (`429`).
8. **Formulário de contato (`ContactSupport__*`):** configure `ContactSupport__RecipientEmail` (opcional; o padrão do `appsettings.json` é `support@kinkconsentmanager.com`; se vazio, o envio responde `503`), `ContactSupport__TemplateKey` (`kcm_ContactSupportMessage`), `ContactSupport__EmailCultureCode` (`pt-BR`), `ContactSupport__OriginHourlyLimit` (`10`, por IP; exige `ForwardedHeaders` configurado atrás de proxy), `ContactSupport__GlobalHourlyLimit` (`60`) e `ContactSupport__Images__Enabled` (`false`; com `true` a API não inicia). A mensagem segue ao suporte como texto simples; imagens são funcionalidade futura, dependente de anexo no SmartCoreHub. Não defina `KCM_CONTACT_IMAGES_ENABLED=true` no build do frontend. **Importante:** o guarda anti-duplicação (`3/60 s`) e o consumo único de desafio ficam **em memória** — mantenha **1 réplica** ou migre `IContactSubmissionGuard` para Redis antes de escalar horizontalmente.

---

## 2. Decisão sobre Docker Hub (público vs. privado)

Hoje o pipeline publica `leonecr/kinkconsentmanager-api` no Docker Hub e a imagem **é pública**. Isso simplifica a migração: as duas plataformas puxam imagem pública sem credenciais.

| Cenário | Fly.io | Railway |
| ------- | ------ | ------- |
| **Imagem pública no Docker Hub** | Funciona direto: `fly deploy --image leonecr/kinkconsentmanager-api:<tag>` (ou `image =` no `fly.toml`). | Funciona direto: o serviço pode ter como origem a imagem `leonecr/kinkconsentmanager-api:<tag>`. |
| **Imagem privada no Docker Hub** | A Fly.io **não faz pull autenticado de Docker Hub privado**. Use o **registry privado próprio `registry.fly.io`** (incluso, sem plano extra): o pipeline faz `flyctl auth docker` + `docker push registry.fly.io/<app>:<tag>` e depois `fly deploy --image registry.fly.io/<app>:<tag>`. Alternativa: `fly deploy --remote-only`, que constrói a imagem a partir do `Dockerfile` nos builders da Fly.io e dispensa o Docker Hub. | Credenciais de registry privado **só no plano Pro (US$ 20/mês)**. No **Hobby (US$ 5/mês)** use `railway up --ci` no pipeline: o código é enviado e a Railway constrói a imagem pelo `Dockerfile`, sem puxar do Docker Hub. |
| **Sem Docker Hub** | `fly deploy --remote-only` (build remoto pelo `Dockerfile`). | `railway up --ci` (build na Railway pelo `Dockerfile`). |

**Recomendação:** manter a imagem **pública** permite reaproveitar o estágio `CD_Docker_Image_Backend` como está e só trocar o estágio de deploy. Se um dia a imagem virar **privada**, na Fly.io passe a usar `registry.fly.io` (ou `--remote-only`) e na Railway use `railway up --ci` para não precisar do Pro.

---

## 3. Opção A — Migração e deploy na Fly.io

### 3.1 Pré-requisitos

- Conta na Fly.io com forma de pagamento cadastrada (não há plano gratuito para contas novas; a cobrança é por uso). Referência de preço: máquina `shared-cpu-1x` com 512 MB ligada ≈ **US$ 3,69/mês**; máquina parada cobra só o rootfs (US$ 0,15/GB/mês); IPv4 compartilhado e IPv6 gratuitos; os 10 primeiros certificados de hostname único são gratuitos. Confira os valores atuais em <https://fly.io/docs/about/pricing/>.
- `flyctl` instalado localmente (`fly auth login`).
- Token de deploy para o pipeline (`FLY_API_TOKEN`), de preferência com escopo só no app: `fly tokens create deploy -a kinkconsentmanager-api`.
- Acesso ao DNS no **Cloudflare** (zona `kinkconsentmanager.com`).

### 3.2 Criar o app (região `gru` — São Paulo)

```bash
# Só criar o app; o deploy vem depois, após revisar o fly.toml.
fly apps create kinkconsentmanager-api
fly ips list -a kinkconsentmanager-api   # se não houver IPs, aloque:
fly ips allocate-v4 --shared -a kinkconsentmanager-api
fly ips allocate-v6 -a kinkconsentmanager-api
```

Crie o arquivo `fly.toml` na **raiz do repositório** (arquivo novo; não altera código nem pipeline):

```toml
# fly.toml — API KinkConsentManager (migração do Azure Container Apps)
app = "kinkconsentmanager-api"
primary_region = "gru"            # São Paulo
kill_signal = "SIGTERM"
kill_timeout = "30s"

[build]
  # Contexto de build = pasta backend/ (igual ao pipeline: buildContext '$(backendDir)')
  dockerfile = "APIs/KinkConsentManager.API/Dockerfile"

[env]
  ASPNETCORE_ENVIRONMENT = "Production"
  ASPNETCORE_URLS = "http://+:8080"
  # As demais variáveis NÃO sensíveis podem ficar aqui ou como secrets.
  # As sensíveis vão SEMPRE via "fly secrets set" (seção 3.3).

[http_service]
  internal_port = 8080            # porta real da API (ASPNETCORE_HTTP_PORTS=8080)
  force_https = true              # equivalente a allowInsecure: false
  auto_stop_machines = "stop"     # equivalente a minReplicas: 0 (escala a zero)
  auto_start_machines = true
  min_machines_running = 0
  processes = ["app"]

  [http_service.concurrency]
    type = "requests"
    soft_limit = 10               # equivalente a concurrentRequests: 10
    hard_limit = 25

  # Readiness atual do ACA: GET /ready (a Fly.io usa o check HTTP do serviço para rotear tráfego)
  [[http_service.checks]]
    grace_period = "10s"
    interval = "15s"
    timeout = "5s"
    method = "GET"
    path = "/ready"

# Liveness atual do ACA: GET /health
[[services]]
  protocol = "tcp"
  internal_port = 8080

  [[services.http_checks]]
    interval = "30s"
    timeout = "5s"
    grace_period = "15s"
    method = "GET"
    path = "/health"

[[vm]]
  size = "shared-cpu-1x"
  memory = "512mb"                # atual: 0.25 vCPU / 0.5 GiB. Se houver OOM, suba para "1gb".
```

> **Observações sobre o `fly.toml`:**
> - Se preferir **não** duplicar o bloco `[[services]]`, remova-o e mantenha só o check de `/ready` em `[http_service]`; o `HEALTHCHECK` do `Dockerfile` (`/health`) continua existindo dentro da imagem.
> - O contexto de build precisa ser a pasta `backend/`, porque o `Dockerfile` copia `Directory.Build.props`, `Directory.Packages.props` e `global.json` da raiz de `backend/`. Por isso os comandos de deploy abaixo usam `backend` como diretório de trabalho e `--config ../fly.toml`.
> - O caminho em `[build] dockerfile` é relativo ao diretório de trabalho do deploy (`backend`).
> - Valide com `fly config validate -c fly.toml` antes do primeiro deploy.

### 3.3 Configurar secrets e variáveis

Cadastre todas as variáveis da seção 1.4. As sensíveis via `fly secrets set` (não grave valores em arquivo versionado). Exemplo com **placeholders**:

```bash
fly secrets set -a kinkconsentmanager-api \
  ConnectionStrings__DefaultConnection="<VALOR>" \
  TokenConfigurations__Secret="<VALOR>" \
  KcmCrypto__Kek__Keys__1="<VALOR>" \
  KcmCrypto__Pepper__Keys__1="<VALOR>" \
  SecuritySettings__AesGcmSettings__Key="<VALOR>" \
  Authentication__Microsoft__ClientSecret="<VALOR>" \
  SmartCoreHub__NotificationDispatch__ApiKey="<VALOR>" \
  APPLICATIONINSIGHTS_CONNECTION_STRING="<VALOR>"

# Não sensíveis (podem ser secrets também, para centralizar):
fly secrets set -a kinkconsentmanager-api --stage \
  DatabaseProvider="<VALOR>" \
  Database__SkipInitialization="<VALOR>" \
  ApplicationUrls__FrontendPublicBaseUrl="<VALOR>" \
  Authentication__ExternalIdentity__Providers__Google__ClientIds__0="<VALOR>" \
  Authentication__ExternalIdentity__Providers__Google__Enabled="<VALOR>" \
  Authentication__Microsoft__ClientId="<VALOR>" \
  Authentication__Microsoft__Enabled="<VALOR>" \
  ChecklistProtection__CompressionLevel="<VALOR>" \
  ChecklistProtection__EnableCompress="<VALOR>" \
  ChecklistProtection__EnableCryptography="<VALOR>" \
  Cors__AllowedOrigins__0="<VALOR>" \
  Cors__AllowedOrigins__1="<VALOR>" \
  Cors__AllowedOrigins__2="<VALOR>" \
  Cors__AllowedOrigins__3="<VALOR>" \
  SmartCoreHub__NotificationDispatch__ServiceEndpointUrl="<VALOR>" \
  ForwardedHeaders__KnownNetworks__0="<VALOR_REVISADO_PARA_O_PROXY_DA_FLYIO>" \
  Serilog__MinimumLevel__Default="<VALOR>" \
  Serilog__WriteTo__1__Args__path="<VALOR>" \
  Serilog__WriteTo__1__Args__rollingInterval="<VALOR>" \
  Serilog__WriteTo__1__Args__retainedFileTimeLimit="<VALOR>" \
  Serilog__WriteTo__1__Args__fileSizeLimitBytes="<VALOR>" \
  Serilog__WriteTo__1__Args__rollOnFileSizeLimit="<VALOR>" \
  Serilog__WriteTo__1__Args__buffered="<VALOR>" \
  Serilog__WriteTo__1__Args__flushToDiskInterval="<VALOR>"
```

- `fly secrets set --stage` guarda sem reiniciar; o próximo deploy aplica.
- Conferir apenas os **nomes**: `fly secrets list -a kinkconsentmanager-api`.
- **Não** cadastre os secrets no `fly.toml` nem no repositório.

Primeiro deploy (ainda sem DNS, usando `https://kinkconsentmanager-api.fly.dev`):

```bash
# A partir da imagem pública já publicada no Docker Hub (mesma tag que o ACA usa hoje):
fly deploy backend --config ../fly.toml --image leonecr/kinkconsentmanager-api:6276 --ha=false

# OU construindo remotamente a partir do Dockerfile (dispensa Docker Hub):
fly deploy backend --config ../fly.toml --remote-only --ha=false

fly status -a kinkconsentmanager-api
curl -fsS https://kinkconsentmanager-api.fly.dev/health
curl -fsS https://kinkconsentmanager-api.fly.dev/ready
```

`--ha=false` evita que a Fly.io crie 2 máquinas por padrão (hoje o ACA tem no máximo 1 réplica).

### 3.4 Domínio customizado e certificado TLS

```bash
fly certs add api.kinkconsentmanager.com -a kinkconsentmanager-api
fly certs setup api.kinkconsentmanager.com -a kinkconsentmanager-api   # mostra os registros DNS exigidos
```

No **Cloudflare** (DNS da zona `kinkconsentmanager.com`), opções:

| Registro | Nome | Valor | Observação |
| -------- | ---- | ----- | ---------- |
| `CNAME` | `api` | `<alvo>.fly.dev` informado por `fly certs setup` | Subdomínio; funciona com proxy ligado ou desligado. |
| `A` | `api` | IPv4 compartilhado do app (`fly ips list`) | Alternativa ao CNAME. |
| `AAAA` | `api` | IPv6 do app (`fly ips list`) | Ajuda na validação/renovação do certificado. |
| `CNAME` | `_acme-challenge.api` | valor informado por `fly certs setup` | Validação DNS-01: permite emitir o certificado **antes** de apontar o tráfego (ideal para a virada). |

- Para emitir o certificado antecipadamente sem mexer no tráfego, use o `_acme-challenge.api` (ou `_fly-ownership`), deixando o registro `api` atual intacto até a virada.
- Se o registro ficar **proxied** (nuvem laranja) na Cloudflare, use SSL/TLS em modo **Full (strict)** e confira `fly certs check api.kinkconsentmanager.com`. Durante a emissão, deixar **DNS only** (nuvem cinza) evita problemas de validação.
- Acompanhe: `fly certs check api.kinkconsentmanager.com -a kinkconsentmanager-api` até `Issued`.

### 3.5 Ajustes exatos no Azure DevOps (Fly.io)

#### 3.5.1 Variáveis / Variable Group

No Variable Group `kinkconsentmanager-ci-vars` (ou em um novo grupo `kinkconsentmanager-flyio-vars`):

| Variável | Tipo | Valor sugerido | Uso |
| -------- | ---- | -------------- | --- |
| `FLY_API_TOKEN` | **Secret** | `<SEU_TOKEN>` (token de deploy do app) | Autentica o `flyctl` no pipeline. |
| `FLY_APP_NAME` / `flyAppName` | normal | `kinkconsentmanager-api` | Nome do app. |
| `enableBackendFlyDeploy` | normal | `false` (mude para `true` quando for usar) | Liga o novo estágio de deploy na Fly.io. |
| `flyDeployMode` | normal | `image` ou `remote` | `image` = usa a imagem já publicada (`registry.fly.io` ou Docker Hub público); `remote` = `fly deploy --remote-only`. |
| `FLY_PUBLIC_URL` | normal | `https://kinkconsentmanager-api.fly.dev` (depois `https://api.kinkconsentmanager.com`) | Smoke test pós-deploy. |

Os secrets da aplicação **não** vão para o Azure DevOps: ficam na Fly.io (`fly secrets`).

#### 3.5.2 O que mudar no YAML atual (`ci-cd/azure-devops/azure-pipelines.yml`)

> As mudanças abaixo são **propostas**; nenhum arquivo foi alterado ao gerar este guia.

1. **Adicionar os defaults** junto das variáveis do Container Apps:
   ```yaml
   - name: enableBackendFlyDeploy
     value: 'false'
   - name: flyDeployMode
     value: 'image'
   - name: flyAppName
     value: 'kinkconsentmanager-api'
   ```
2. **Propagar a flag** no passo `ResolveBackendCdFlags`, em `templates/ci-backend.yml` (mesmo padrão de `enableBackendContainerAppsDeploy`), se quiser controlar pelo Variable Group.
3. **Incluir a nova flag** na condição do estágio `CD_Approval_Production` (no `or(...)`), para manter a aprovação única de produção.
4. **Manter** o estágio `CD_Docker_Image_Backend` se for usar imagem do Docker Hub público (modo `image`).
5. **Adicionar** o novo estágio abaixo, ao final do `azure-pipelines.yml` (como alternativa, usar o molde `templates/cd-azure-stage.yml`, que já traz a regra de aprovação e da imagem; nesse caso, o passo 2 é obrigatório, e é preciso informar `enableOutput`, `dockerStage` e `dockerBuildOutput`).
6. **Desativar o Container Apps:** definir `enableBackendContainerAppsDeploy = false` no Variable Group (não precisa apagar o estágio; ele fica pulado).

#### 3.5.3 Snippet — estágio de deploy na Fly.io

```yaml
  # ==========================================================================
  # CD Backend — Deploy na Fly.io (substitui CD_Deploy_Azure_ContainerApps_Backend)
  # ==========================================================================
  - stage: CD_Deploy_FlyIo_Backend
    displayName: 'CD Backend — Deploy Fly.io'
    dependsOn:
      - CI_Build_Quality
      - CD_Approval_Production
      - CD_Docker_Image_Backend
    condition: |
      and(
        eq(dependencies.CI_Build_Quality.result, 'Succeeded'),
        or(
          eq(dependencies.CD_Approval_Production.result, 'Succeeded'),
          and(
            eq(dependencies.CD_Approval_Production.result, 'Skipped'),
            eq(dependencies.CI_Build_Quality.outputs['BuildAndTestFrontend.ResolveCdFlags.requireCdApproval'], 'false')
          )
        ),
        in(dependencies.CD_Docker_Image_Backend.result, 'Succeeded', 'Skipped'),
        eq(lower(variables['enableBackendFlyDeploy']), 'true'),
        eq(variables['Build.SourceBranch'], 'refs/heads/main')
      )
    pool:
      vmImage: 'ubuntu-latest'
    jobs:
      - job: DeployFlyIoBackend
        displayName: 'Deploy da API na Fly.io ($(flyAppName))'
        steps:
          - checkout: self
            clean: true

          - task: CmdLine@2
            displayName: 'Instalar flyctl'
            inputs:
              script: |
                set -euo pipefail
                curl -L https://fly.io/install.sh | sh
                echo "##vso[task.prependpath]$HOME/.fly/bin"

          # Modo image: reaproveita a imagem publicada por CD_Docker_Image_Backend
          # e a envia para o registry privado da Fly.io (registry.fly.io).
          - task: Docker@2
            displayName: 'Login no Docker Hub (se a imagem exigir)'
            condition: and(succeeded(), eq(lower(variables['flyDeployMode']), 'image'), ne(variables['dockerRegistryServiceConnection'], ''))
            inputs:
              command: 'login'
              containerRegistry: '$(dockerRegistryServiceConnection)'

          - task: CmdLine@2
            displayName: 'Publicar imagem no registry.fly.io e fazer deploy'
            condition: and(succeeded(), eq(lower(variables['flyDeployMode']), 'image'))
            env:
              FLY_API_TOKEN: $(FLY_API_TOKEN)
            inputs:
              script: |
                set -euo pipefail
                TAG="$(Build.BuildId)"
                docker pull "$(backendDockerImageRepository):$(TAG)"
                flyctl auth docker
                docker tag "$(backendDockerImageRepository):$(TAG)" "registry.fly.io/$(flyAppName):$(TAG)"
                docker push "registry.fly.io/$(flyAppName):$(TAG)"
                flyctl deploy backend \
                  --config ../fly.toml \
                  --image "registry.fly.io/$(flyAppName):$(TAG)" \
                  --app "$(flyAppName)" \
                  --ha=false \
                  --strategy rolling

          # Modo remote: a Fly.io constrói a imagem a partir do Dockerfile (dispensa Docker Hub).
          - task: CmdLine@2
            displayName: 'Deploy com build remoto (fly deploy --remote-only)'
            condition: and(succeeded(), eq(lower(variables['flyDeployMode']), 'remote'))
            env:
              FLY_API_TOKEN: $(FLY_API_TOKEN)
            inputs:
              script: |
                set -euo pipefail
                flyctl deploy backend \
                  --config ../fly.toml \
                  --app "$(flyAppName)" \
                  --remote-only \
                  --ha=false \
                  --image-label "$(Build.BuildId)" \
                  --strategy rolling

          - task: CmdLine@2
            displayName: 'Smoke test pós-deploy (/health e /ready)'
            condition: and(succeeded(), eq(lower(variables['enableBackendPostDeploySmokeTest']), 'true'))
            inputs:
              script: |
                set -euo pipefail
                URL="$(FLY_PUBLIC_URL)"
                curl -fsS --retry 8 --retry-delay 10 "${URL%/}/health"; echo
                curl -fsS --retry 8 --retry-delay 10 "${URL%/}/ready"; echo
```

> - Com a imagem **pública** no Docker Hub, é possível pular o `registry.fly.io` e usar `--image "$(backendDockerImageRepository):$(Build.BuildId)"` direto (ou `:latest` se `CD_Docker_Image_Backend` não rodou).
> - Com a imagem **privada**, o caminho pelo `registry.fly.io` é o recomendado.
> - `flyDeployMode = remote` dispensa o Docker Hub e o estágio `CD_Docker_Image_Backend` (a condição aceita `Skipped`).
> - Variáveis secretas não são mapeadas automaticamente em `script`; por isso `FLY_API_TOKEN` é passado explicitamente em `env:`.

#### 3.5.4 O que remover/desativar do Azure Container Apps

- Variable Group: `enableBackendContainerAppsDeploy = false`.
- Depois da validação (seção 6): a service connection `azureServiceConnection` só pode ser desativada se nenhum outro estágio Azure (App Service/Static Web App) a usar — o Static Web App do frontend continua no Azure.
- Não apague `ci-cd/azure-container-apps/` enquanto o rollback para o ACA for uma possibilidade.

---

## 4. Opção B — Migração e deploy na Railway

### 4.1 Pré-requisitos e plano

- Conta na Railway no plano **Hobby: US$ 5/mês**, que inclui US$ 5 de uso de recursos e **até 2 domínios customizados por serviço** (suficiente para `api.kinkconsentmanager.com`).
- **Docker Hub privado** exige o plano **Pro (US$ 20/mês)**. No Hobby, use imagem pública ou `railway up --ci`.
- Railway CLI no pipeline (`npm i -g @railway/cli`).
- **Project Token** do ambiente de produção da Railway (`RAILWAY_TOKEN`), com escopo só de deploy.

### 4.2 Criar projeto e serviço

1. Railway → **New Project** → **Empty Project**. Nome sugerido: `kinkconsentmanager`.
2. **New Service**:
   - **Imagem pública:** *Docker Image* → `leonecr/kinkconsentmanager-api:6276` (depois o pipeline publica novas versões; ver 4.5).
   - **Build a partir do código (recomendado no Hobby):** conectar o repositório GitHub `LeoneRocha/kinkconsentmanager` **ou** deixar o serviço vazio e publicar pelo pipeline com `railway up --ci`. Configure:
     - **Root Directory:** `backend`
     - **Dockerfile Path:** `APIs/KinkConsentManager.API/Dockerfile`
     - Desative o deploy automático pelo GitHub se quiser que **só o Azure DevOps** publique.
3. **Settings → Networking → Public Networking:** gere o domínio `*.up.railway.app` e defina a **porta 8080** (a API escuta em 8080).
4. Região: escolha a mais próxima do banco de dados (a Railway não tem região no Brasil; avalie US East, já que o ACA atual também está em East US).

### 4.3 Variáveis de ambiente

Em **Service → Variables**, cadastre as 34 variáveis da seção 1.4 com os mesmos valores do Container App (copie direto do Azure, sem versionar). Mantenha:

- `ASPNETCORE_URLS = http://+:8080`
- `ASPNETCORE_ENVIRONMENT = Production`
- `ForwardedHeaders__KnownNetworks__0`: revisar se o login Microsoft falhar (ver seção 1.5).

A Railway permite marcar variáveis como *sealed* para impedir leitura posterior no painel.

### 4.4 Healthcheck, sleep e domínio customizado

- **Healthcheck:** Settings → Deploy → **Healthcheck Path** = `/health` (ou `/ready`), com timeout suficiente para o cold start do .NET (ex.: 60–120 s).
- **Sleep (Serverless, antigo App Sleeping):** a Railway coloca o serviço para dormir após ~5 a 10 minutos sem tráfego de saída; a primeira requisição o acorda (cold start). Tráfego de saída constante (telemetria, conexões com banco, NTP) pode impedir o sono — se a API mantiver conexões abertas com o PostgreSQL, ela pode **não** dormir e consumir uso continuamente. Monitore o consumo nos primeiros dias.
- **Domínio customizado:** Settings → Networking → **+ Custom Domain** → `api.kinkconsentmanager.com` → porta **8080**. A Railway mostra **dois registros**:
  - `CNAME` `api` → `<alvo>.up.railway.app`
  - `TXT` de verificação de propriedade (obrigatório; sem ele o domínio responde **404** mesmo com o CNAME resolvendo).
- **Cloudflare:** durante a verificação, deixe o `CNAME` como **DNS only** (nuvem cinza) — a Railway exige que o CNAME não esteja proxied para validar. O certificado TLS é emitido automaticamente pela Railway.
- Para testar antes da virada, use o domínio `*.up.railway.app` ou um subdomínio temporário (ex.: `api-novo.kinkconsentmanager.com`) apontando para a Railway.

### 4.5 Ajustes exatos no Azure DevOps (Railway)

#### 4.5.1 Variáveis / Variable Group

| Variável | Tipo | Valor sugerido | Uso |
| -------- | ---- | -------------- | --- |
| `RAILWAY_TOKEN` | **Secret** | `<SEU_TOKEN>` (Project Token) | Autentica o Railway CLI. |
| `RAILWAY_SERVICE_NAME` | normal | `kinkconsentmanager-api` | Serviço alvo (`--service`). |
| `RAILWAY_ENVIRONMENT` | normal | `production` | Ambiente alvo (`--environment`). |
| `enableBackendRailwayDeploy` | normal | `false` (mude para `true` quando for usar) | Liga o novo estágio. |
| `railwayDeployMode` | normal | `source` (Hobby) ou `image` (imagem pública/Pro) | Escolhe `railway up --ci` ou `railway redeploy`. |
| `RAILWAY_PUBLIC_URL` | normal | `https://<servico>.up.railway.app` (depois `https://api.kinkconsentmanager.com`) | Smoke test. |

#### 4.5.2 O que mudar no YAML atual

1. Adicionar os defaults `enableBackendRailwayDeploy: 'false'` e `railwayDeployMode: 'source'`.
2. Incluir `enableBackendRailwayDeploy = true` na condição do `CD_Approval_Production`.
3. Adicionar o estágio abaixo.
4. Definir `enableBackendContainerAppsDeploy = false` quando a virada for concluída.
5. No modo `source`, o estágio `CD_Docker_Image_Backend` deixa de ser necessário para a API (pode continuar desligado).

#### 4.5.3 Snippet — estágio de deploy na Railway

```yaml
  # ==========================================================================
  # CD Backend — Deploy na Railway (substitui CD_Deploy_Azure_ContainerApps_Backend)
  # ==========================================================================
  - stage: CD_Deploy_Railway_Backend
    displayName: 'CD Backend — Deploy Railway'
    dependsOn:
      - CI_Build_Quality
      - CD_Approval_Production
      - CD_Docker_Image_Backend
    condition: |
      and(
        eq(dependencies.CI_Build_Quality.result, 'Succeeded'),
        or(
          eq(dependencies.CD_Approval_Production.result, 'Succeeded'),
          and(
            eq(dependencies.CD_Approval_Production.result, 'Skipped'),
            eq(dependencies.CI_Build_Quality.outputs['BuildAndTestFrontend.ResolveCdFlags.requireCdApproval'], 'false')
          )
        ),
        in(dependencies.CD_Docker_Image_Backend.result, 'Succeeded', 'Skipped'),
        eq(lower(variables['enableBackendRailwayDeploy']), 'true'),
        eq(variables['Build.SourceBranch'], 'refs/heads/main')
      )
    pool:
      vmImage: 'ubuntu-latest'
    jobs:
      - job: DeployRailwayBackend
        displayName: 'Deploy da API na Railway ($(RAILWAY_SERVICE_NAME))'
        steps:
          - checkout: self
            clean: true

          - task: CmdLine@2
            displayName: 'Instalar Railway CLI'
            inputs:
              script: |
                set -euo pipefail
                npm i -g @railway/cli
                railway --version

          # Hobby (US$ 5): envia o código; a Railway constrói pelo Dockerfile.
          # Evita precisar do plano Pro para Docker Hub privado.
          - task: CmdLine@2
            displayName: 'railway up --ci (build a partir do código em backend/)'
            condition: and(succeeded(), eq(lower(variables['railwayDeployMode']), 'source'))
            env:
              RAILWAY_TOKEN: $(RAILWAY_TOKEN)
            inputs:
              script: |
                set -euo pipefail
                cd backend
                railway up --ci \
                  --service "$(RAILWAY_SERVICE_NAME)" \
                  --environment "$(RAILWAY_ENVIRONMENT)" \
                  --message "Azure DevOps Build $(Build.BuildId) - $(Build.SourceVersion)"

          # Imagem pública no Docker Hub (ou plano Pro com imagem privada):
          # o serviço precisa estar configurado com origem "Docker Image".
          # railway redeploy reimplanta o último deployment SEM enviar código novo.
          - task: CmdLine@2
            displayName: 'railway redeploy (origem = imagem Docker)'
            condition: and(succeeded(), eq(lower(variables['railwayDeployMode']), 'image'))
            env:
              RAILWAY_TOKEN: $(RAILWAY_TOKEN)
            inputs:
              script: |
                set -euo pipefail
                railway redeploy \
                  --service "$(RAILWAY_SERVICE_NAME)" \
                  --yes

          - task: CmdLine@2
            displayName: 'Smoke test pós-deploy (/health e /ready)'
            condition: and(succeeded(), eq(lower(variables['enableBackendPostDeploySmokeTest']), 'true'))
            inputs:
              script: |
                set -euo pipefail
                URL="$(RAILWAY_PUBLIC_URL)"
                curl -fsS --retry 8 --retry-delay 10 "${URL%/}/health"; echo
                curl -fsS --retry 8 --retry-delay 10 "${URL%/}/ready"; echo
```

> **Atenção ao modo `image`:** `railway redeploy` reimplanta o deployment mais recente **sem** trocar a tag da imagem. Se o serviço usa `leonecr/kinkconsentmanager-api:latest`, publicar `:latest` no Docker Hub e depois rodar `railway redeploy` funciona; se usa tag por `Build.BuildId`, é preciso atualizar a origem da imagem no serviço (painel da Railway). Por isso, no Hobby, o modo `source` (`railway up --ci`) é o mais previsível.
> O diretório enviado por `railway up` é `backend/`, que é o contexto esperado pelo `Dockerfile`.

#### 4.5.4 O que remover/desativar do Azure Container Apps

Mesmo procedimento da seção 3.5.4: `enableBackendContainerAppsDeploy = false` após a validação; manter os scripts de `ci-cd/azure-container-apps/` enquanto o rollback for possível.

---

## 5. Checklist de ajustes no Azure DevOps

- [ ] **Variable Group `kinkconsentmanager-ci-vars`**
  - [ ] Fly.io: criar `FLY_API_TOKEN` (**secret**), `flyAppName`, `FLY_PUBLIC_URL`, `enableBackendFlyDeploy = false`, `flyDeployMode`.
  - [ ] Railway: criar `RAILWAY_TOKEN` (**secret**), `RAILWAY_SERVICE_NAME`, `RAILWAY_ENVIRONMENT`, `RAILWAY_PUBLIC_URL`, `enableBackendRailwayDeploy = false`, `railwayDeployMode`.
  - [ ] Autorizar o Variable Group para a pipeline, se criar grupo novo.
- [ ] **Pipeline YAML** (alterar só quando decidir migrar)
  - [ ] Adicionar o novo estágio (`CD_Deploy_FlyIo_Backend` **ou** `CD_Deploy_Railway_Backend`).
  - [ ] Incluir a nova flag na condição do `CD_Approval_Production`.
  - [ ] Manter `CD_Docker_Image_Backend` se continuar publicando no Docker Hub.
- [ ] **Service Connections**
  - [ ] `dockerRegistryServiceConnection` (Docker Hub): manter se o push para o Docker Hub continuar.
  - [ ] `azureServiceConnection`: continua necessária para o frontend (Static Web App) e outros deploys Azure; só o estágio do Container Apps deixa de usá-la.
- [ ] **Triggers / Branches:** manter `trigger` em `main` com paths `frontend/**`, `backend/**`, `ci-cd/**`. Obs.: arquivos `.md` são ignorados, então este guia não dispara pipeline.
- [ ] **Aprovações / Environments:** manter o Environment `production` com aprovadores e Branch control `refs/heads/main`; o novo estágio deve depender de `CD_Approval_Production`.
- [ ] **Smoke tests:** ligar `enableBackendPostDeploySmokeTest = true` durante a migração. O smoke test usa apenas `/health` e `/ready` (não dispara e-mails).
- [ ] **Rollback:** manter `enableBackendContainerAppsDeploy` disponível e o Container App intacto até o fim do período de observação (seção 7).
- [ ] **Desativação final:** após validação, `enableBackendContainerAppsDeploy = false`.

---

## 6. Plano de virada (cutover) sem downtime e pós-migração

1. **Preparar (sem impacto):**
   - Criar o app/serviço no destino (Fly.io `gru` ou Railway) e cadastrar as 34 variáveis (seção 1.4).
   - Baixar o TTL não é necessário: `api.kinkconsentmanager.com` já está com **TTL 300 s** na Cloudflare.
   - Anotar a configuração atual da Cloudflare para `api` (tipo, alvo, proxy ligado/desligado) para o rollback.
2. **Subir em paralelo:** fazer o deploy no destino mantendo o Container App atendendo `api.kinkconsentmanager.com`.
3. **Testar no endereço provisório** (`https://kinkconsentmanager-api.fly.dev` ou `https://<servico>.up.railway.app`, ou um subdomínio temporário):
   - `GET /health` e `GET /ready` retornando sucesso.
   - CORS a partir de `https://kinkconsentmanager.com`.
   - Login (Microsoft/Google) — conferir `redirect_uri` em HTTPS e `ForwardedHeaders__KnownNetworks__0`.
   - Leitura de dados criptografados existentes (confirma que `KcmCrypto__*` e `SecuritySettings__AesGcmSettings__Key` foram copiados corretamente).
   - Conexão com o PostgreSQL e Application Insights recebendo telemetria.
   - **Evitar** fluxos que disparem e-mails em produção durante o teste, salvo se for um teste combinado.
4. **Emitir o certificado antes da virada:** Fly.io via `_acme-challenge.api` (DNS-01); Railway via subdomínio temporário ou validação logo após a troca.
5. **Trocar o DNS na Cloudflare:** editar o registro `api` para o destino novo (CNAME/A/AAAA da Fly.io ou CNAME + TXT da Railway). Com proxy, conferir SSL **Full (strict)**.
6. **Monitorar** por pelo menos 24–72 h: erros 5xx, latência, cold start, consumo/custo, logs e telemetria. Como os dois ambientes apontam para o mesmo banco, mantenha a **mesma versão** da API nos dois durante a transição.
7. **Desativar no Azure DevOps:** `enableBackendContainerAppsDeploy = false` e ligar a flag do novo destino.
8. **Pausar o Container App** só depois da validação: manter o app sem tráfego por alguns dias antes de excluir. Excluir recursos é irreversível — faça só com decisão explícita.
9. **Atualizar a documentação** (`ci-cd/README.md`, guias do Azure DevOps) para refletir o novo destino.

---

## 7. Rollback

1. Na Cloudflare, voltar o registro `api` para o alvo anterior (configuração anotada no passo 1 da seção 6). Com TTL 300 s, a volta leva poucos minutos.
2. No Azure DevOps, religar `enableBackendContainerAppsDeploy = true` e desligar `enableBackendFlyDeploy` / `enableBackendRailwayDeploy`.
3. Confirmar `https://api.kinkconsentmanager.com/health`.
4. Se houve alteração de schema no banco durante a migração, avaliar compatibilidade antes de voltar para a versão antiga.

---

## 8. Referências

- Pipeline atual: [`azure-devops/azure-pipelines.yml`](./azure-devops/azure-pipelines.yml) · [`README.md`](./README.md) · [`azure-container-apps/`](./azure-container-apps/)
- Fly.io — registry privado: <https://fly.io/docs/blueprints/using-the-fly-docker-registry/>
- Fly.io — `flyctl` em CI (`FLY_API_TOKEN`): <https://fly.io/docs/flyctl/integrating/>
- Fly.io — domínios customizados: <https://fly.io/docs/networking/custom-domain/>
- Fly.io — autostop/autostart: <https://fly.io/docs/reference/fly-proxy-autostop-autostart/>
- Fly.io — preços: <https://fly.io/docs/about/pricing/>
- Railway — registries privados (Pro): <https://docs.railway.com/guides/private-registries>
- Railway — domínios customizados: <https://docs.railway.com/networking/domains/working-with-domains>
- Railway — Serverless / sleep: <https://docs.railway.com/deployments/serverless>
- Railway — `railway up`: <https://docs.railway.com/cli/up> · `railway redeploy`: <https://docs.railway.com/cli/redeploy>
- Railway — planos: <https://docs.railway.com/reference/pricing/plans>
