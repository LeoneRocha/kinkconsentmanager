# Passo a passo — criar a API no Azure Container Apps (portal)

**Como usar este guia:** você cria o ambiente e o Container App **só no portal Azure**.  
**Publicação das próximas imagens:** a **pipeline**. Este documento não pede Azure CLI, Docker local nem script.

**Frontend:** continua no Static Web Apps. Não recrie o site.  
**API hoje:** App Service `kinkconsentmanagerappapi`. Deixe ligado até o corte.  
**Imagem:** Docker Hub `leonecr/kinkconsentmanager-api`. Não crie Azure Container Registry.

Guia técnico: [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md).  
Variáveis da API: [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).  
Flags da pipeline: [GUIA_VARIABLE_GROUP_CI_VARS.md](../../../ci-cd/azure-devops/GUIA_VARIABLE_GROUP_CI_VARS.md).  
Logs em arquivo, volume e retenção de 3 dias: [LOGS_SERILOG_VOLUME_E_RETENCAO.md](./LOGS_SERILOG_VOLUME_E_RETENCAO.md).  
Restringir a API à Cloudflare e fechar o FQDN `azurecontainerapps.io`: [RESTRINGIR_API_CLOUDFLARE_E_DOMINIO.md](./RESTRINGIR_API_CLOUDFLARE_E_DOMINIO.md).

---

## 0. O que fica pronto

No portal:

- Resource group já usado: `kinkconsentmanagerrg`
- Log Analytics: `kinkconsentmanager-law`
- Ambiente Container Apps (o “plano”): `kinkconsentmanager-cae`
- Container App da API: `kinkconsentmanager-api`
- URL `https://<nome>.<região>.azurecontainerapps.io` respondendo `/health`

Na pipeline, **depois** que o app existir:

- Push da imagem no Docker Hub
- Update da imagem no Container App
- Smoke `/health`

O site `kinkconsentmanager.com` continua falando com o App Service até o corte.

---

## 1. Antes de abrir o portal

1. Conta Azure com permissão para criar recursos em `kinkconsentmanagerrg`.
2. Acesso ao [portal Azure](https://portal.azure.com).
3. Confirme no [Docker Hub](https://hub.docker.com/r/leonecr/kinkconsentmanager-api) que a tag `latest` da API existe. A primeira criação usa essa imagem.
4. Abra o App Service da API → **Environment variables** e deixe a aba pronta para copiar os valores. Use os **mesmos** nomes e valores no Container App. Não cole esses valores em arquivo versionado.
5. Região: a mesma do restante da API (em geral `Brazil South`). Ambiente e app na **mesma** região.

Não é um App Service Plan. No Container Apps o “plano” é o **ambiente** + **Consumption**.

---

## 2. Criar o Log Analytics

1. Portal → **Create a resource**
2. Busque **Log Analytics workspace** → **Create**
3. Preencha:
   - Subscription: a mesma do restante
   - Resource group: `kinkconsentmanagerrg`
   - Name: `kinkconsentmanager-law`
   - Region: `Brazil South` (ou a região da API)
4. **Review + create** → **Create**
5. Espere o status **Succeeded**

Se o workspace já existir com esse nome, pule este passo.

---

## 3. Criar o ambiente Container Apps (o plano)

1. Portal → **Create a resource**
2. Busque **Container Apps Environment** → **Create**
3. Aba **Basics**:
   - Subscription: a mesma
   - Resource group: `kinkconsentmanagerrg`
   - Environment name: `kinkconsentmanager-cae`
   - Region: a mesma do Log Analytics
   - Zone redundancy: **Disabled** (neste corte)
4. Aba **Monitoring**:
   - Logs destination: **Log Analytics**
   - Log Analytics workspace: `kinkconsentmanager-law`
5. Aba **Networking**: deixe o padrão público. Sem VNet neste corte.
6. Aba **Workload profiles**: **Consumption**
7. **Review + create** → **Create**
8. Espere **Succeeded** e anote o nome `kinkconsentmanager-cae`

---

## 4. Criar o Container App

1. Portal → **Create a resource**
2. Busque **Container App** → **Create**
3. Aba **Basics**:
   - Resource group: `kinkconsentmanagerrg`
   - Container app name: `kinkconsentmanager-api`
   - Region: a mesma do ambiente
   - Container Apps Environment: `kinkconsentmanager-cae`
4. Aba **Container**:
   - Desmarque **Use quickstart image**
   - Name: `api`
   - Image source: **Docker Hub or other registries**
   - Image type: **Public** se o repositório for público; **Private** se for privado
   - Registry login server: `docker.io`
   - Image and tag: `leonecr/kinkconsentmanager-api:latest`
   - Se **Private**: Docker Hub username + token (o mesmo da service connection da pipeline)
   - CPU: **0.5**
   - Memory: **1 Gi**
5. Aba **Ingress**:
   - Ingress: **Enabled**
   - Ingress traffic: **Accepting traffic from anywhere**
   - Ingress type: **HTTP**
   - Target port: **8080**
   - Insecure connections: **Disabled**
6. **Review + create** → **Create**
7. Espere **Succeeded**
8. Abra o recurso `kinkconsentmanager-api` → **Overview** e copie **Application Url** (`https://....azurecontainerapps.io`)

---

## 5. Ajustar o container depois de criar

Abra `kinkconsentmanager-api` → **Application** → **Containers** (ou **Containers** no menu).

### 5.1 Scale

Em **Scale** / **Scale and replicas**:

- Min replicas: **1**
- Max replicas: **1**

Uma réplica neste corte: o código de login externo e o Data Protection ainda são locais à instância.

### 5.2 Variáveis de ambiente e secrets

Em **Containers** → edite o container `api` → **Environment variables**.

Cadastre secrets e depois aponte a variável para o secret (`secretref`), ou cole o valor só no portal (não no Git).

**Obrigatórias** (copie do App Service):

| Nome no Container App | Tipo | Valor |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | texto | `Production` |
| `ASPNETCORE_URLS` | texto | `http://+:8080` |
| `DatabaseProvider` | texto | `PostgreSQL` |
| `Database__SkipInitialization` | texto | `true` (se o schema já estiver no banco) |
| `DataProtection__KeysPath` | texto | `/app/data-protection-keys` |
| `ConnectionStrings__DefaultConnection` | secret | mesma connection string do App Service |
| `TokenConfigurations__Secret` | secret | mesmo JWT do App Service |
| `SecuritySettings__AesGcmSettings__Key` | secret | mesma chave AES do App Service |
| `KcmCrypto__Pepper__Keys__1` | secret | mesmo pepper do App Service |
| `KcmCrypto__Kek__Keys__1` | secret | mesmo KEK do App Service |
| `Cors__AllowedOrigins__0` | texto | `https://kinkconsentmanager.com` |
| `Cors__AllowedOrigins__1` | texto | `https://www.kinkconsentmanager.com` |
| `ApplicationUrls__FrontendPublicBaseUrl` | texto | `https://kinkconsentmanager.com` |

**Também copie** do App Service, se já existirem lá: Google/Microsoft (`Authentication__ExternalIdentity__...` e `Authentication__Microsoft__...`), e-mail (`SmartCoreHub__NotificationDispatch__...`), Application Insights (`APPLICATIONINSIGHTS_CONNECTION_STRING`) e qualquer outra variável de produção.

**Obrigatória no Container App**, mesmo que o App Service ainda não tenha:

| Nome no Container App | Tipo | Valor |
|---|---|---|
| `ForwardedHeaders__KnownNetworks__0` | texto | `100.64.0.0/10` |

Sem essa variável, em `Production` a API ignora `X-Forwarded-Proto`. O ingress entrega o pedido em HTTP na porta 8080, o login Microsoft monta `redirect_uri` com `http://` e o Entra ID recusa. O passo a passo dessa variável está em **5.2.1**.

Pasta do Serilog, só neste Container App: `Serilog__WriteTo__1__Args__path` = `/app/logs/KinkConsentManagerAPI_logs.txt`, com retenção de 3 dias. Storage, file share e limpeza: [LOGS_SERILOG_VOLUME_E_RETENCAO.md](./LOGS_SERILOG_VOLUME_E_RETENCAO.md).

Os nomes usam `__` no lugar de `:`. A lista completa está no [guia de variáveis do App Service](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).

Salve. O Container App cria uma revisão nova.

### 5.2.1 HTTPS atrás do ingress (`ForwardedHeaders__KnownNetworks__0`)

O Container Apps termina o HTTPS no ingress e encaminha HTTP para a API. O cabeçalho `X-Forwarded-Proto: https` só é aceito se a rede do proxy estiver declarada. Em `Production` o SDK não confia em proxy anônimo.

1. Portal → Container App `kinkconsentmanager-api` → **Application** → **Containers** (ou **Containers**).
2. **Edit and deploy** → selecione o container `api`.
3. Aba **Environment variables** → **Add**.
4. Preencha:
   - Name: `ForwardedHeaders__KnownNetworks__0`
   - Source: **Manual entry**
   - Value: `100.64.0.0/10`
5. **Save** / **Create**. Espere a revisão nova ficar **Running**.
6. Se o Log stream mostrar `Unknown proxy` com um IP **fora** de `100.64.0.0/10`, troque o valor pelo CIDR que contém **esse** IP do proxy. O IP do navegador ou da Cloudflare não entra nessa variável. A porta 8080 só recebe conexão do ingress.

Conferência, depois da revisão nova:

1. Abra `https://<application-url>/api/v1/auth/external/microsoft/challenge` (ou o mesmo caminho em `https://api.kinkconsentmanager.com`, se o domínio já apontar para este app).
2. No redirecionamento para a Microsoft, o parâmetro `redirect_uri` precisa ser `https://<host-da-api>/signin-microsoft`.
3. No Entra ID, essa URI HTTPS já precisa estar em **Authentication** → **Redirect URIs**, tipo **Web**. Não cadastre a versão `http://`.

Se o host público estiver na Cloudflare (`api.kinkconsentmanager.com`):

1. Cloudflare → o domínio → **SSL/TLS** → **Overview**.
2. Modo **Full** ou **Full (strict)**. **Flexible** faz a Cloudflare falar HTTP com a Azure; o ingress então marca o protocolo como `http` e o `redirect_uri` continua errado mesmo com a variável acima.

### 5.3 Health probes

No mesmo container, **Health probes**:

| Probe | Protocolo | Caminho | Porta | Atraso inicial | Período |
|---|---|---|---|---|---|
| Liveness | HTTP | `/health` | 8080 | 15 s | 30 s |
| Readiness | HTTP | `/ready` | 8080 | 10 s | 15 s |

Salve.

### 5.4 Ingress (conferência)

**Application** → **Ingress**:

- Enabled
- External
- Target port **8080**
- HTTPS only

### 5.5 Logs

**Monitoring** → **Log stream** (ou **Logs**): o processo deve subir sem erro de JWT/pepper/KEK.

---

## 6. Teste no FQDN (ainda sem cortar o site)

Abra no navegador:

1. `https://<application-url>/health` — sucesso
2. `https://<application-url>/ready` — `200` se o banco responder; `503` se degradado

Ensaio opcional (Postman ou similar):

1. `POST https://<application-url>/api/v1/auth/login` com conta de teste
2. Com o token: `GET https://<application-url>/api/v1/checklists/current`
3. Se houver link: `GET https://<application-url>/api/v1/shared-checklists/<token>`

O Static Web Apps **continua** no App Service.

Cadastre no Google o callback `https://<application-url>/api/v1/auth/external/google/callback` e no Entra ID a URI `https://<application-url>/signin-microsoft` **somente** se for ensaiar login social nesse host. O `redirect_uri` da Microsoft precisa sair em HTTPS; confira o passo **5.2.1**.

---

## 7. Publicação pela pipeline

A pipeline **não cria** o Container App. Ela só publica a imagem e atualiza o app que você criou no portal.

Deixe as flags em `false` até o `/health` do passo 6 estar ok.

### 7.1 Azure DevOps — Variable Group `kinkconsentmanager-ci-vars`

| Variável | Valor |
|---|---|
| `azureServiceConnection` | conexão Azure já usada no deploy atual (precisa de update no Container App) |
| `dockerRegistryServiceConnection` | conexão Docker Hub já usada no push |
| `containerImageSource` | `dockerhub` |
| `backendDockerImageRepository` | `leonecr/kinkconsentmanager-api` |
| `azureResourceGroup` | `kinkconsentmanagerrg` |
| `azureContainerAppName` | `kinkconsentmanager-api` |
| `azureContainerAppUrl` | a Application Url do passo 4 (opcional; se vazio, a pipeline lê o FQDN) |
| `enableBackendDockerBuildPush` | `true` quando quiser a pipeline publicar a imagem |
| `enableBackendContainerAppsDeploy` | `true` quando quiser a pipeline atualizar o Container App |
| `enableBackendPostDeploySmokeTest` | `true` (recomendado) |
| `dockerHubUsername` / `dockerHubPassword` | deixe vazios; só preencha se quiser sobrescrever a service connection |
| `azureContainerRegistryName` | vazio |
| `enableBackendAzureDeploy` | pode continuar `true` ou `false`; o App Service não é desligado por este estágio |

Rode a pipeline na `main`. O estágio de Container Apps pede aprovação no Environment `production`.

O que a pipeline faz:

1. CI (build + testes)
2. Se `enableBackendDockerBuildPush=true`: build, smoke `/health` e push `leonecr/kinkconsentmanager-api:<BuildId>` e `:latest` no Docker Hub, com login pela `dockerRegistryServiceConnection`
3. Aprovação de produção
4. Se `enableBackendContainerAppsDeploy=true`: login Docker Hub pela mesma service connection, `containerapp update` para a tag nova, smoke `/health` se a flag de smoke estiver ligada

Sem o push, o update usa `:latest` já publicado no Hub.

### 7.2 GitHub Actions

Variables:

- `ENABLE_BACKEND_DOCKER_BUILD_PUSH` = `true`
- `ENABLE_BACKEND_CONTAINER_APPS_DEPLOY` = `true`
- `CONTAINER_IMAGE_SOURCE` = `dockerhub`
- `BACKEND_DOCKER_IMAGE` = `leonecr/kinkconsentmanager-api`
- `AZURE_CONTAINERAPP_NAME` = `kinkconsentmanager-api`
- `AZURE_RESOURCE_GROUP` = `kinkconsentmanagerrg`
- `AZURE_CONTAINERAPP_URL` = Application Url (opcional)
- `ENABLE_BACKEND_POST_DEPLOY_SMOKE_TEST` = `true`

Secrets já usados no push: `DOCKER_USERNAME` e `DOCKER_PASSWORD`. OIDC Azure permanece o do deploy atual.

O workflow continua em `workflow_dispatch` até você ligar o trigger automático.

### 7.3 Conferir o deploy da pipeline

1. Estágio Docker Backend verde (imagem nova no Hub)
2. Aprovação `production`
3. Estágio Container Apps verde
4. No portal: Container App → **Revisions** mostra revisão nova com a tag publicada
5. `GET https://<application-url>/health` ok

---

## 8. O que este guia não faz

- Não troca a URL da API no site. No corte, cadastre `kcmApiBaseUrl` / `KCM_API_BASE_URL` na pipeline do frontend; não edite `environment.prod.ts`
- Não aponta DNS / Cloudflare
- Não desliga o App Service da API
- Não cria ACR

Esses passos ficam para o corte, com pedido explícito.

---

## 9. Corte (quando o produto pedir)

1. Cloudflare / `api.kinkconsentmanager.com`, ou CNAME temporário para a Application Url. SSL da Cloudflare em **Full** ou **Full (strict)**.
2. No Container App, `ForwardedHeaders__KnownNetworks__0` = `100.64.0.0/10` (passo **5.2.1**).
3. Cadastrar `kcmApiBaseUrl` (Azure DevOps) ou `KCM_API_BASE_URL` (GitHub) com a Application Url ou `https://api.kinkconsentmanager.com` e republicar o Static Web Apps. O `staticwebapp.config.json` atual não tem CSP; não precisa editar `connect-src` neste corte.
4. Atualizar redirect URIs Google/Microsoft para o host público final. Microsoft: `https://api.kinkconsentmanager.com/signin-microsoft`. Conferir que o challenge envia essa URI em HTTPS.
5. Observar logs do Container App
6. Só então parar o App Service da API

---

## 10. Rollback

1. Site volta a usar a URL do App Service (`apiBaseUrl` antigo)
2. DNS volta ao App Service
3. App Service permanece no ar neste guia

---

## 11. Problemas comuns

| Sintoma | O que conferir no portal |
|---|---|
| Create falha no ambiente | Região igual à do Log Analytics; nome `kinkconsentmanager-cae` livre no RG |
| Revisão não inicia | **Log stream**; secret JWT/pepper/KEK/AES ausente; `CrashLoop` |
| Pull da imagem falha | Tag `leonecr/kinkconsentmanager-api:latest` no Docker Hub; se privado, username + token no registry do app |
| `/health` ok e `/ready` 503 | Connection string, firewall do PostgreSQL/Supabase, `Database__SkipInitialization` |
| Pipeline não atualiza o app | Container App já criado; `enableBackendContainerAppsDeploy=true`; service connection Azure com permissão no RG; aprovação `production` |
| Pipeline não autentica no Hub | `dockerRegistryServiceConnection` preenchida e autorizada no pipeline |
| Login Microsoft: Entra ID diz que `redirect_uri` é inválido | O challenge está enviando `http://<host>/signin-microsoft`. Confira `ForwardedHeaders__KnownNetworks__0` (passo **5.2.1**), SSL Cloudflare **Full** e a URI HTTPS no App Registration |
| Login Microsoft falha após nova revisão | Data Protection em disco da revisão; refazer o login |
| Custo inesperado | `minReplicas=1` ligado o mês todo; Consumption cobra além da franquia |
