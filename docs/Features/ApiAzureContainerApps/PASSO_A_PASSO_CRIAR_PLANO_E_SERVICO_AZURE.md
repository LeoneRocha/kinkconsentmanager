# Passo a passo — criar o plano e o serviço da API no Azure Container Apps

**Público:** quem vai clicar no portal ou rodar o Azure CLI.  
**Frontend:** continua no Static Web Apps. **Não** recrie o site.  
**API hoje:** App Service `kinkconsentmanagerappapi`. Deixe ligado até o corte.  
**Imagem:** Docker Hub `leonecr/kinkconsentmanager-api`, onde a API já é publicada. Este guia **não** cria Azure Container Registry (serviço pago).

Guia técnico: [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md).

---

## 0. O que você vai ter no final deste guia

- Um **ambiente** Container Apps (o “plano” onde os containers rodam).
- Um **Container App** com a API .NET 10.
- A imagem da API no **Docker Hub** (`leonecr/kinkconsentmanager-api`).
- Um endereço `https://<nome>.<região>.azurecontainerapps.io` respondendo `/health`.

Ainda **não** é obrigatório trocar o site para esse endereço.

---

## 1. Pré-requisitos

1. Assinatura Azure com permissão de criar recursos no grupo `kinkconsentmanagerrg` (ou outro RG).
2. [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) instalado.
3. [Docker](https://docs.docker.com/get-docker/) só se for rebuild local e novo push.
4. Login: `az login`
5. `docker login` só se for publicar de novo ou se o repositório for privado.
6. Anote a assinatura: `az account show --query id -o tsv`
7. Tenha à mão as **mesmas** configurações do App Service da API (connection string, JWT, `KcmCrypto`, CORS, Google/Microsoft, e-mail). Copie do portal: App Service → Environment variables. **Não** cole esses valores em arquivo versionado.

Região sugerida: a mesma do restante (`brazilsouth` ou a região já usada pelo App Service da API). Use **uma** região para o ambiente e o app.

---

## 2. Caminho A — script do repositório (recomendado)

No PowerShell, na raiz do repositório:

```powershell
Copy-Item ci-cd\azure-container-apps\env.containerapps.example .env.containerapps
```

Edite `.env.containerapps`:

- `AZURE_SUBSCRIPTION_ID`
- `CONTAINER_IMAGE_SOURCE=dockerhub` (já é o padrão)
- `CONTAINER_IMAGE_REPOSITORY=leonecr/kinkconsentmanager-api`
- `BUILD_AND_PUSH=false` para reutilizar a imagem **já publicada** no Docker Hub
- `BUILD_AND_PUSH=true` só se quiser rebuild local e novo push
- Repositório privado no script local: `docker login` (padrão) **ou** `DOCKERHUB_USERNAME` / `DOCKERHUB_PASSWORD` opcionais
- secrets da API
- `CREATE_ACR=false` (padrão)

Carregue as variáveis e rode:

```powershell
Get-Content .env.containerapps | ForEach-Object {
  if ($_ -match '^\s*#' -or $_ -match '^\s*$') { return }
  $k,$v = $_.Split('=',2)
  Set-Item -Path "Env:$k" -Value $v
}
.\ci-cd\azure-container-apps\deploy-containerapp.ps1
```

No Linux/macOS/Git Bash:

```bash
cp ci-cd/azure-container-apps/env.containerapps.example .env.containerapps
# editar o arquivo
set -a && source .env.containerapps && set +a
bash ci-cd/azure-container-apps/deploy-containerapp.sh
```

O script:

1. Cria o resource group se faltar  
2. Usa a tag já publicada no Docker Hub (ou faz `docker build` + `docker push` se `BUILD_AND_PUSH=true`)  
3. Cria Log Analytics + ambiente Container Apps  
4. Cria ou atualiza o Container App (`minReplicas=1`, `maxReplicas=1`, porta 8080, imagem Docker Hub)  
5. Se o repositório for privado, configura o registry `docker.io` no app  
6. Testa `https://<fqdn>/health`

Guarde o FQDN impresso no final.

### Caminhos Docker Hub (sem ACR)

1. **Imagem já no Hub** (recomendado neste corte): `BUILD_AND_PUSH=false` e tag `latest` ou a tag que vocês já publicam.  
2. **Build local**: Docker ligado, `docker login`, `BUILD_AND_PUSH=true`.  
3. **Pipeline**: `enableBackendDockerBuildPush=true` publica `leonecr/kinkconsentmanager-api:<BuildId|SHA>` e `:latest`; o estágio Container Apps só aponta o app para essa tag.

---

## 3. Caminho B — portal Azure (se preferir clicar)

### 3.1 Resource group

Portal → Resource groups → o grupo já usado (`kinkconsentmanagerrg`) ou um novo.

### 3.2 Confirmar a imagem no Docker Hub

Abra [Docker Hub](https://hub.docker.com/r/leonecr/kinkconsentmanager-api) e confira a tag que o Container App vai puxar (`latest` ou outra).

Se precisar publicar de novo, no repositório, com Docker em execução e `docker login`:

```powershell
docker build -f backend/APIs/KinkConsentManager.API/Dockerfile -t leonecr/kinkconsentmanager-api:latest backend
docker push leonecr/kinkconsentmanager-api:latest
```

### 3.3 Log Analytics

1. Create → Log Analytics workspace  
2. Nome: `kinkconsentmanager-law`  
3. Mesma região  

### 3.4 Ambiente Container Apps (o “plano”)

1. Create → Container Apps Environment (ou “Container App” e crie o ambiente no assistente)  
2. Nome: `kinkconsentmanager-cae`  
3. Plano: **Consumption**  
4. Monitoring: o workspace do passo 3.3  
5. Create  

Não é um App Service Plan. No Container Apps o “plano” é este **ambiente** + Consumption.

### 3.5 Container App

1. Create → Container App  
2. Nome: `kinkconsentmanager-api`  
3. Environment: `kinkconsentmanager-cae`  
4. Container: imagem `leonecr/kinkconsentmanager-api:latest`  
5. Registry: **Docker Hub** (`docker.io`). Repositório público: sem credencial. Privado: usuário + token.  
6. Ingress: **Enabled**, **External**, target port **8080**, insecure **off**  
7. CPU 0.5 · memória 1 Gi  
8. Scale: min 1, max 1  
9. Identity pode ficar desligada neste corte: o pull é do Docker Hub.

### 3.6 Variáveis e secrets

Container App → Containers → Environment variables / Secrets:

- Secrets: connection string, JWT, pepper, KEK, Application Insights  
- Env: `ASPNETCORE_ENVIRONMENT=Production`, `Database__SkipInitialization=true`, CORS, URLs do frontend, flags Google/Microsoft, **os mesmos nomes** do App Service (`TokenConfigurations__Secret`, etc.)

### 3.7 Probes

Containers → Health probes:

- Liveness: HTTP GET `/health` porta 8080  
- Readiness: HTTP GET `/ready` porta 8080  

### 3.8 Teste

Abra `https://<fqdn>/health` — deve responder sucesso.  
`https://<fqdn>/ready` — 200 se o banco estiver ok; 503 se degradado.

---

## 4. Ensaio sem cortar produção

1. No Postman ou navegador: `GET https://<fqdn>/health`  
2. `POST https://<fqdn>/api/v1/auth/login` com conta de teste  
3. Com o token: `GET https://<fqdn>/api/v1/checklists/current`  
4. Se houver link: `GET https://<fqdn>/api/v1/shared-checklists/<token>`  

O site em `kinkconsentmanager.com` **continua** falando com o App Service até você mudar `apiBaseUrl`.

Cadastre no Google/Microsoft o callback `https://<fqdn>/api/v1/auth/external/google/callback` **somente** se for ensaiar login social nesse host.

---

## 5. Ligar o deploy automático (opcional)

Só depois do Container App existir:

**Azure DevOps** — Variable Group `kinkconsentmanager-ci-vars`:

- `containerImageSource` = `dockerhub`  
- `backendDockerImageRepository` = `leonecr/kinkconsentmanager-api`  
- `enableBackendDockerBuildPush` = `true` (publica a tag do build no Docker Hub)  
- `azureContainerAppName` = `kinkconsentmanager-api`  
- `azureResourceGroup` = RG  
- `enableBackendContainerAppsDeploy` = `true`  
- `enableBackendPostDeploySmokeTest` = `true` (recomendado)  
- Autenticação Docker Hub: `dockerRegistryServiceConnection` (padrão, a mesma do push)  
- `dockerHubUsername` e `dockerHubPassword`: opcionais, só como override  
- `azureContainerRegistryName` permanece vazio neste corte

**GitHub:** as mesmas ideias em Variables (`ENABLE_BACKEND_CONTAINER_APPS_DEPLOY=true`, `CONTAINER_IMAGE_SOURCE=dockerhub`, `ENABLE_BACKEND_DOCKER_BUILD_PUSH=true`). Autenticação Docker Hub: secrets `DOCKER_USERNAME` / `DOCKER_PASSWORD` já usados no push. OIDC continua o do deploy atual.

O estágio pede aprovação no Environment `production`, como os outros deploys Azure.

---

## 6. Corte (quando o produto pedir)

1. Cloudflare / `api.kinkconsentmanager.com` (plano de segurança), **ou** CNAME temporário para o FQDN.  
2. Trocar `apiBaseUrl` e CSP do Static Web Apps.  
3. Atualizar redirect URIs Google/Microsoft para o host público final.  
4. Observar logs do Container App.  
5. Só então parar o App Service da API.

---

## 7. Rollback

1. Site volta a usar a URL do App Service (`apiBaseUrl` antigo).  
2. DNS volta ao App Service.  
3. App Service não deve ter sido apagado neste guia.

---

## 8. Problemas comuns

| Sintoma | O que conferir |
|---|---|
| Container não inicia | Logs do Container App; secret JWT/pepper/KEK ausente; `CrashLoop` |
| Pull da imagem falha | Confira se a tag existe no Docker Hub; se o repositório for privado, usuário e token no registry do app |
| `/health` ok e `/ready` 503 | Connection string, firewall do PostgreSQL/Supabase, `SkipInitialization` |
| Login Microsoft falha após nova revisão | Data Protection em disco efêmero — refazer o login; persistência Blob é melhoria futura |
| 429 estranho | Ainda não é este guia; ver rate limit e IP encaminhado |
| Custo inesperado | minReplicas 1 ligado o mês todo; Consumption cobra além da franquia |
| Script pede Docker | `BUILD_AND_PUSH=true` exige Docker local; com a imagem já no Hub use `BUILD_AND_PUSH=false` |
