# Guia de Configuração — Variable Group `kinkconsentmanager-ci-vars` (Azure DevOps)

Este documento descreve exclusivamente como criar, autorizar e manter o Variable Group **`kinkconsentmanager-ci-vars`** utilizado pelo pipeline [`azure-pipelines.yml`](./azure-pipelines.yml).

> **Links rápidos:** [Guia Completo Azure DevOps -> Azure](./GUIA_AZURE_DEVOPS_AZURE.md) · [Pipeline `azure-pipelines.yml`](./azure-pipelines.yml) · [Visão Geral `ci-cd/README.md`](../README.md) · [SonarCloud Config](../../frontend/sonar-project.properties)
>
> Os nomes como `CD_Deploy_Azure` são internos. Os títulos que aparecem na tela seguem o [padrão dos títulos](../README.md#padrão-dos-títulos).

---

## 1. Como Criar e Autorizar no Azure DevOps

O arquivo [`azure-pipelines.yml`](./azure-pipelines.yml) declara `- group: kinkconsentmanager-ci-vars` dentro do bloco `variables:`. Sem esse grupo criado e autorizado, o Azure DevOps bloqueia o início da execução.

1. No projeto do Azure DevOps, acesse **Pipelines → Library → + Variable group**.
2. Em **Variable group name**, informe exatamente:
   ```text
   kinkconsentmanager-ci-vars
   ```
3. Adicione as variáveis desejadas conforme as seções da **Referência Completa** abaixo e clique em **Save**.
4. *(Permissão)* Ao criar ou editar o pipeline, acesse **Pipelines → Library → `kinkconsentmanager-ci-vars` → Pipeline permissions** e autorize o pipeline `KinkConsentManager-CI-CD` (ou clique em **View → Permit** na primeira execução).

---

## 2. Regras de Precedência (Como o YAML Resolve as Variáveis)

A tela **Run pipeline** exibe apenas **2 parâmetros** de versão (`nodeVersion` e `dotnetVersion`). Todas as demais flags de controle, infraestrutura, App Service Frontend/Backend, Docker, SonarCloud, Snyk e caminhos são gerenciadas por variáveis declaradas **antes** de `- group: kinkconsentmanager-ci-vars`:

- **Ordem final de precedência:** **Variável em `kinkconsentmanager-ci-vars` / Pipeline UI → Parâmetro do *Run* (somente `nodeVersion`/`dotnetVersion`) → Default do YAML**.
- Qualquer variável cadastrada no `kinkconsentmanager-ci-vars` **sobrescreve automaticamente** o default do YAML.
- Se você **não** cadastrá-la no Variable Group, o valor padrão do YAML é utilizado sem erro.

> **Atenção — Validação de Service Connections no início do Run:**
> Mesmo quando `enableSonarCloud` e `enableSnykScan` estão em `false`, o Azure DevOps valida na inicialização do job se `sonarCloudServiceConnection` e `snykServiceConnection` apontam para Service Connections existentes. Mantenha ambas cadastradas com nomes válidos (ou substitua por conexões válidas do projeto).

---

## 3. Referência Completa de Todas as Variáveis

### 3.1 Service Connections

| Nome da Variável | Obrigatória Cadastrar? | Exemplo de Valor | Secret? | Finalidade |
| --- | --- | --- | --- | --- |
| `azureServiceConnection` | Sim *(para CD Azure)* | `azure-kinkconsentmanager-oidc` | Não | Service Connection Azure Resource Manager (OIDC) usada pela task `AzureWebApp@1` (Frontend e Backend) |
| `sonarCloudServiceConnection` | **Sim** | `SonarCloud` | Não | Nome da Service Connection do SonarCloud usada por `SonarCloudPrepare@3` |
| `snykServiceConnection` | **Sim** | `Snyk` | Não | Nome da Service Connection do Snyk usada por `SnykSecurityScan@1` |
| `dockerRegistryServiceConnection` | Não *(só se publicar Docker ou puxar Docker Hub privado no Container Apps)* | `dockerhub-leonecr` | Não | Service Connection Docker Hub usada em `Docker@2` (`login` / `push`). Padrão de autenticação Docker Hub do pipeline |

### 3.2 Versões (Parâmetros do Run) & Flags de Execução (`kinkconsentmanager-ci-vars`)

| Nome da Variável | Valor Padrão no YAML | Origem / Obrigatória? | Finalidade |
| --- | --- | --- | --- |
| `nodeVersion` | `24.x` | Parâmetro do Run *(sobrescrevível no grupo)* | Versão do Node.js instalada por `UseNode@1` no Frontend |
| `dotnetVersion` | `10.0.x` | Parâmetro do Run *(sobrescrevível no grupo)* | Versão do .NET SDK instalada por `UseDotNet@2` no Backend |
| `useLegacyPeerDeps` | `true` | Variável *(Opcional)* | `true` executa `npm ci --legacy-peer-deps`; `false` executa `npm ci` |
| `enableSonarCloud` | `false` | Variável *(Opcional)* | Habilita preparação, análise e Quality Gate no SonarCloud (Frontend e Backend) |
| `enableSnykScan` | `false` | Variável *(Opcional)* | Habilita varredura de vulnerabilidades com `SnykSecurityScan@1` |
| `snykFailOnIssues` | `false` | Variável *(Opcional)* | Controla *"Fail build if Snyk finds issues"*: `true` interrompe a pipeline ao encontrar vulnerabilidades; `false` apenas registra aviso |
| `enableDockerBuildPush` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Docker_Image` (Build, Smoke Test & Push da imagem Docker Frontend no Registry — roda após CI, **sem aprovação**) |
| `enableBackendDockerBuildPush` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Docker_Image_Backend` (Build, Smoke Test & Push da imagem Docker Backend no Registry — roda após CI, **sem aprovação**) |
| `enableDockerPublish` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Deploy_Azure_Docker_Frontend` (Deploy do Frontend no Azure Web App usando imagem Docker — sujeito a `requireCdApproval`) |
| `enableBackendDockerPublish` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Deploy_Azure_Docker_Backend` (Deploy do Backend no Azure Web App usando imagem Docker — sujeito a `requireCdApproval`) |
| `enableFrontendAzureDeploy` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Deploy_Azure` (Deploy ZIP SPA Frontend no Azure App Service na branch `main` — sujeito a `requireCdApproval`) |
| `enableFrontendStaticWebAppDeploy` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Deploy_Azure_Static_Web_App` (Deploy SPA Frontend no Azure Static Web Apps `kinkconsentmanagerui` na branch `main` — sujeito a `requireCdApproval`) |
| `enableBackendAzureDeploy` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Deploy_Azure_Backend` (Deploy ZIP API Backend no Azure na branch `main` — sujeito a `requireCdApproval`) |
| `enableBackendContainerAppsDeploy` | `false` | Variável *(Opcional)* | Habilita estágio `CD_Deploy_Azure_ContainerApps_Backend` (atualiza a imagem do Container App — sujeito a `requireCdApproval`). Padrão: Docker Hub. **Não cria** o app; ver [passo a passo](../../docs/Features/ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md) |
| `enableFrontendPostDeploySmokeTest` | `false` | Variável *(Opcional)* | Habilita o passo `Test - Aplicação publicada responde` no Frontend (ZIP, Docker e Static Web App) |
| `enableBackendPostDeploySmokeTest` | `false` | Variável *(Opcional)* | Habilita o passo `Test - Aplicação publicada responde` (`/health`) no Backend (ZIP e Docker) |
| `requireCdApproval` | `true` | Variável *(Opcional)* | `true` exige aprovação única em `CD_Approval_Production` **apenas para deploys no Azure** (ZIP, Docker ou Static Web App); `false` pula a aprovação e faz deploy automático |

### 3.3 App Service Frontend (`CD_Deploy_Azure`)

| Nome da Variável | Valor Padrão no YAML | Obrigatória Cadastrar? | Finalidade |
| --- | --- | --- | --- |
| `azureWebAppName` | `kinkconsentmanagerapp` | Não *(Opcional)* | Nome do Web App Frontend no Azure |
| `azureWebAppType` | `webAppLinux` | Não *(Opcional)* | Tipo na task `AzureWebApp@1` (`webAppLinux` ou `webApp`) |
| `azureWebAppRuntimeStack` | `NODE\|24-lts` | Não *(Opcional)* | Stack de runtime Linux aplicado ao App Service Frontend |
| `azureStartupCommand` | `pm2 serve /home/site/wwwroot --no-daemon --spa` | Não *(Opcional)* | Comando de startup SPA para fallback de rotas Angular no Linux |
| `azureWebAppDeploymentMethod` | `auto` | Não *(Opcional)* | Método de deploy da task `AzureWebApp@1` (`auto`, `zipDeploy`, etc.) |
| `azureWebAppUrl` | `https://kinkconsentmanagerapp.azurewebsites.net` | Não *(Opcional)* | URL padrão do Frontend para o smoke test HTTP pós-deploy |
| `AZURE_WEBAPP_URL` | *(fallback para `azureWebAppUrl`)* | Não *(Opcional)* | Variável de ambiente lida prioritariamente no script de smoke test (`${AZURE_WEBAPP_URL:-$(azureWebAppUrl)}`) |
| `kcmGoogleEnabled` | `'false'` | Opcional *(Sim para login Google)* | Flag explícita (`'true'`/`'false'`) injetada como `KCM_GOOGLE_ENABLED` em `npm run build:prod`. Mesmo com `kcmGoogleClientId` preenchido, mantém o botão e o fluxo Google ocultos quando `'false'`. |
| `kcmGoogleClientId` | `''` *(vazio)* | Opcional *(Sim para login Google)* | Client ID OAuth Web do Google injetado como `KCM_GOOGLE_CLIENT_ID` no `npm run build:prod` e nos `--build-arg` Docker. Público (não marcar como Secret); vazio mantém o botão oculto. Deve coincidir com `Authentication__ExternalIdentity__Providers__Google__ClientIds__0` no App Service da API. |
| `kcmApiBaseUrl` | `''` *(vazio)* | Opcional *(Sim para apontar a API sem commit)* | URL da API injetada como `KCM_API_BASE_URL` em `npm run build:prod` e no Docker. Público. Vazio mantém o `apiBaseUrl` de `environment.prod.ts`. Use a Application Url do Container App ou `https://api.kinkconsentmanager.com` no corte. |
| `kcmSiteUrl` | `''` *(vazio)* | Não *(Opcional)* | URL pública do site (ex.: `https://kinkconsentmanager.com`) injetada como `KCM_SITE_URL` em `npm run build:prod` e nos `--build-arg` Docker. Alimenta `environment.siteUrl`, `sitemap.xml` e `robots.txt` no prebuild. Vazio usa o fallback de `environment.prod.ts`. Exige https (exceto localhost) e não aceita barra final. Não é Secret (público). |
| `kcmLoadingMode` | `''` *(vazio)* | Não *(Opcional)* | Override de `loading.mode` do `ui-behavior.json` injetado como `KCM_LOADING_MODE` em `npm run build:prod` e nos `--build-arg` Docker. Valores: `sober` \| `festive`. Vazio usa o valor do JSON (padrão `sober`). Valor inválido falha o build. Não é Secret (público). |
| `kcmSupportFeedbackEnabled` | `'false'` | Opcional *(Sim para `/support/feedback`)* | Flag (`'true'`/`'false'`) → `KCM_SUPPORT_FEEDBACK_ENABLED`. Controla link no footer e a página de feedback. |
| `kcmSupportFeedbackInvitePassword` | `''` | Opcional *(Sim para liberar convidados)* | **Secret** recomendado → `KCM_SUPPORT_FEEDBACK_INVITE_PASSWORD`. Senha de convite comparada no frontend (semi-secreta no bundle). |
| `kcmSupportFeedbackSuggestionEnabled` | `'true'` | Não *(Opcional)* | → `KCM_SUPPORT_FEEDBACK_SUGGESTION_ENABLED` |
| `kcmSupportFeedbackSuggestionEmbedUrl` | `''` | Opcional *(Sim com feature on)* | → `KCM_SUPPORT_FEEDBACK_SUGGESTION_EMBED_URL` (URL Standard embed Tally `https://tally.so/embed/...`) |
| `kcmSupportFeedbackBugReportEnabled` | `'true'` | Não *(Opcional)* | → `KCM_SUPPORT_FEEDBACK_BUG_REPORT_ENABLED` |
| `kcmSupportFeedbackBugReportEmbedUrl` | `''` | Opcional *(Sim com feature on)* | → `KCM_SUPPORT_FEEDBACK_BUG_REPORT_EMBED_URL` |

### 3.3.1 Azure Static Web App Frontend (`CD_Deploy_Azure_Static_Web_App`)

| Nome da Variável | Valor Padrão no YAML | Obrigatória Cadastrar? | Secret? | Finalidade |
| --- | --- | --- | --- | --- |
| `azureStaticWebAppDeploymentToken` | *(sem default — fallback OIDC se omitida)* | Recomendada *(Opcional se usar OIDC)* | **Sim** | Token de implantação do Static Web App `kinkconsentmanagerui` (*Portal do Azure → Gerenciar o token de implantação*). Marque como **Secret** (cadeado) no Variable Group. Se omitida, o pipeline obtém o token automaticamente via `az staticwebapp secrets list` usando `azureServiceConnection`. |
| `azureStaticWebAppName` | `kinkconsentmanagerui` | Não *(Opcional)* | Não | Nome do recurso Azure Static Web App exibido no estágio e usado no fallback OIDC |
| `azureStaticWebAppResourceGroup` | `kinkconsentmanagerrg` | Não *(Opcional)* | Não | Resource Group do Static Web App usado no fallback automático via `az staticwebapp secrets list` |
| `azureStaticWebAppUrl` | `''` *(vazio)* | Não *(Opcional)* | Não | URL pública do Static Web App (`https://<host>.azurestaticapps.net` ou domínio personalizado) usada no smoke test pós-deploy |
| `AZURE_STATIC_WEBAPP_URL` | *(fallback para `azureStaticWebAppUrl`)* | Não *(Opcional)* | Não | Variável de ambiente lida prioritariamente no script de smoke test do Static Web App (`${AZURE_STATIC_WEBAPP_URL:-$(azureStaticWebAppUrl)}`) |

> **Como escolher entre Token manual no Variable Group vs. Fallback OIDC:**
> - **Modo 1 (Recomendado — explícito em `kinkconsentmanager-ci-vars`):** no Portal do Azure, abra `kinkconsentmanagerui` → **Gerenciar o token de implantação**, copie o token e cadastre `azureStaticWebAppDeploymentToken` com o cadeado **Secret** ativado. Assim o estágio não precisa consultar segredos via Azure CLI.
> - **Modo 2 (Automático via OIDC — sem cadastrar o token):** deixe `azureStaticWebAppDeploymentToken` fora do grupo; o pipeline usa `azureServiceConnection` + `azureStaticWebAppName` + `azureStaticWebAppResourceGroup` para buscar o token em runtime com `az staticwebapp secrets list` *(exige permissão na Service Connection para ler segredos do Static Web App no RG `kinkconsentmanagerrg`, como `Contributor`)*.

### 3.4 App Service Backend (`CD_Deploy_Azure_Backend`)

| Nome da Variável | Valor Padrão no YAML | Obrigatória Cadastrar? | Finalidade |
| --- | --- | --- | --- |
| `azureBackendWebAppName` | `kinkconsentmanagerappapi` | Não *(Opcional)* | Nome do Web App Backend no Azure |
| `azureBackendWebAppType` | `webApp` | Não *(Opcional)* | Tipo na task `AzureWebApp@1` (`webApp` para Windows; `webAppLinux` para Linux) |
| `azureBackendRuntimeStack` | `''` *(vazio)* | Não *(Opcional)* | Runtime Stack (vazio em Windows/IIS; ex.: `DOTNETCORE\|10.0` em Linux) |
| `azureBackendStartupCommand` | `''` *(vazio)* | Não *(Opcional)* | Startup command (vazio em Windows/IIS; ex.: `dotnet KinkConsentManager.API.dll` em Linux) |
| `azureBackendDeploymentMethod` | `zipDeploy` | Não *(Opcional)* | Método de deploy da task `AzureWebApp@1` (`zipDeploy` é o padrão e remove `WEBSITE_RUN_FROM_PACKAGE` para extração direta em `wwwroot`; também aceita `auto` ou `runFromPackage`) |
| `azureBackendWebAppUrl` | `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net` | Não *(Opcional)* | URL padrão do Backend para o smoke test `/health` pós-deploy |
| `AZURE_BACKEND_WEBAPP_URL` | *(fallback para `azureBackendWebAppUrl`)* | Não *(Opcional)* | Variável de ambiente lida prioritariamente no script de smoke test (`${AZURE_BACKEND_WEBAPP_URL:-$(azureBackendWebAppUrl)}`) |

### 3.4b Container Apps Backend (`CD_Deploy_Azure_ContainerApps_Backend`)

| Nome da Variável | Valor Padrão no YAML | Obrigatória Cadastrar? | Finalidade |
| --- | --- | --- | --- |
| `enableBackendContainerAppsDeploy` | `false` | Não *(Opcional)* | Liga o estágio de deploy no Container Apps |
| `azureResourceGroup` | `kinkconsentmanagerrg` | Não *(Opcional)* | Resource group do Container App |
| `azureContainerAppName` | `kinkconsentmanager-api` | Não *(Opcional)* | Nome do Container App já criado |
| `azureContainerAppsEnvironment` | `kinkconsentmanager-cae` | Não *(Opcional)* | Nome do ambiente (documentação; o update usa o app) |
| `containerImageSource` | `dockerhub` | Não *(Opcional)* | `dockerhub` (padrão) ou `acr` |
| `backendDockerImageRepository` | `leonecr/kinkconsentmanager-api` | Não *(Opcional)* | Repositório Docker Hub da API |
| `azureContainerRegistryName` | `''` | Não neste corte | Deixe vazio. ACR não é usado; a API puxa do Docker Hub |
| `dockerRegistryServiceConnection` | *(já usado no push Docker)* | Sim se o repositório for privado | Login Docker Hub padrão do estágio (mesma conexão do `Docker@2`) |
| `dockerHubUsername` | `''` | Não *(Opcional)* | Override: usuário Docker Hub se não quiser usar a service connection |
| `dockerHubPassword` | `''` | Não *(Opcional)* | Override: token Docker Hub. Só entra se usuário e senha estiverem preenchidos. Marque como Secret |
| `azureContainerAppUrl` | `''` | Não *(Opcional)* | `https://<fqdn>` para smoke; vazio lê o FQDN no Azure |

### 3.5 SonarCloud, Snyk & Imagens Docker

| Nome da Variável | Valor Padrão no YAML | Obrigatória Cadastrar? | Finalidade |
| --- | --- | --- | --- |
| `sonarOrganization` | `lionscorp` | Não *(Opcional)* | Organização do SonarCloud passada a `SonarCloudPrepare@3` (Frontend e Backend) |
| `sonarBranchName` | `$(Build.SourceBranchName)` *(ex.: `main`)* | Não *(Opcional)* | Branch alvo da análise no SonarCloud (`sonar.branch.name` em `SonarCloudPrepare@3`) |
| `sonarFrontendProjectKey` | `lionscorp_kinkconsentmanager-ui` | Não *(Opcional)* | **Project Key** do SonarCloud para o **Frontend** (`sonar.projectKey`) — sobrescreve `sonar-project.properties` |
| `sonarFrontendProjectName` | `kinkconsentmanager-ui` | Não *(Opcional)* | **Project Name** do SonarCloud para o **Frontend** (`sonar.projectName`) — sobrescreve `sonar-project.properties` |
| `sonarFrontendProjectVersion` | `1.0.0` | Não *(Opcional)* | **Project Version** do SonarCloud para o **Frontend** (`sonar.projectVersion`) — sobrescreve `sonar-project.properties` |
| `sonarBackendProjectKey` | `lionscorp_kinkconsentmanager-api` | Não *(Opcional)* | **Project Key** do SonarCloud para o **Backend (.NET)** (`projectKey` em `SonarCloudPrepare@3`) |
| `sonarBackendProjectName` | `kinkconsentmanager-api` | Não *(Opcional)* | **Project Name** do SonarCloud para o **Backend (.NET)** (`projectName` em `SonarCloudPrepare@3`) |
| `sonarBackendProjectVersion` | `1.0.0` | Não *(Opcional)* | **Project Version** do SonarCloud para o **Backend (.NET)** (`projectVersion` em `SonarCloudPrepare@3`) |
| `snykFrontendProjectName` | `kinkconsentmanager-ui` | Não *(Opcional)* | **Project Name** no Snyk para o **Frontend** (`projectName` em `SnykSecurityScan@1`) |
| `snykBackendProjectName` | `kinkconsentmanager-api` | Não *(Opcional)* | **Project Name** no Snyk para o **Backend (.NET)** (`projectName` em `SnykSecurityScan@1`) |
| `snykFailOnIssues` | `false` | Não *(Opcional)* | **Fail build if Snyk finds issues** (`failOnIssues` em `SnykSecurityScan@1`): `true` falha/para a pipeline se o Snyk detectar vulnerabilidades; `false` permite prosseguir |
| `dockerImageRepository` | `leonecr/kinkconsentmanager-ui` | Não *(Opcional)* | Repositório da imagem Docker do Frontend em `CD_Docker_Image` |
| `backendDockerImageRepository` | `leonecr/kinkconsentmanager-api` | Não *(Opcional)* | Repositório da imagem Docker do Backend em `CD_Docker_Image_Backend` |

### 3.6 Caminhos de Build & Pastas de Cache

| Nome da Variável | Valor Padrão no YAML | Obrigatória Cadastrar? | Finalidade |
| --- | --- | --- | --- |
| `frontendDir` | `$(Build.SourcesDirectory)/frontend` | Não *(Opcional)* | Diretório de trabalho do Angular e Jest |
| `distBrowserDir` | `$(Build.SourcesDirectory)/frontend/dist/kinkconsentmanager/browser` | Não *(Opcional)* | Pasta do bundle SPA validada e compactada no artefato `drop-webapp` |
| `backendDir` | `$(Build.SourcesDirectory)/backend` | Não *(Opcional)* | Diretório raiz do Backend (.NET 10) e contexto de build Docker |
| `backendSln` | `$(Build.SourcesDirectory)/backend/KinkConsentManager.sln` | Não *(Opcional)* | Caminho da solution usada em `restore`, `build` e `test` |
| `backendApiProject` | `$(Build.SourcesDirectory)/backend/APIs/KinkConsentManager.API/KinkConsentManager.API.csproj` | Não *(Opcional)* | Projeto `.csproj` publicado via `dotnet publish` e empacotado em `drop-backend-api` |
| `npmCacheFolder` | `$(Pipeline.Workspace)/.npm` | Não *(Opcional)* | Pasta de cache do npm (`Cache@2` + `NPM_CONFIG_CACHE`) |
| `nugetCacheFolder` | `$(Pipeline.Workspace)/.nuget/packages` | Não *(Opcional)* | Pasta de cache do NuGet (`Cache@2` + `NUGET_PACKAGES`) |

### 3.7 Outputs Propagados para os Estágios de CD (**Não cadastrar**)

Normalizados para minúsculas (`true`/`false`) e propagados via `##vso[task.setvariable ...;isOutput=true]` pelos steps `ResolveCdFlags` e `ResolveBackendCdFlags` para as condições dos estágios de CD:

| Output Variable | Origem | Consumidor |
| --- | --- | --- |
| `ResolveCdFlags.enableDockerBuildPush` | `$(enableDockerBuildPush)` | Estágio `CD_Docker_Image` e tag de `CD_Deploy_Azure_Docker_Frontend` |
| `ResolveCdFlags.enableDockerPublish` | `$(enableDockerPublish)` | Estágio `CD_Deploy_Azure_Docker_Frontend` |
| `ResolveCdFlags.enableFrontendAzureDeploy` | `$(enableFrontendAzureDeploy)` | Estágio `CD_Deploy_Azure` |
| `ResolveCdFlags.enableFrontendStaticWebAppDeploy` | `$(enableFrontendStaticWebAppDeploy)` | Estágio `CD_Deploy_Azure_Static_Web_App` |
| `ResolveCdFlags.requireCdApproval` | `$(requireCdApproval)` | Estágio `CD_Approval_Production` e todos os CDs |
| `ResolveBackendCdFlags.enableBackendDockerBuildPush` | `$(enableBackendDockerBuildPush)` | Estágio `CD_Docker_Image_Backend` e tag de `CD_Deploy_Azure_Docker_Backend` |
| `ResolveBackendCdFlags.enableBackendDockerPublish` | `$(enableBackendDockerPublish)` | Estágio `CD_Deploy_Azure_Docker_Backend` |
| `ResolveBackendCdFlags.enableBackendAzureDeploy` | `$(enableBackendAzureDeploy)` | Estágio `CD_Deploy_Azure_Backend` |

---

## 4. Receitas Prontas de Configuração

### Receita A — Mínimo Necessário para Rodar CI (Build + Testes + Artefatos)
Cadastre apenas as Service Connections obrigatórias para validação do YAML (todos os defaults de infraestrutura, caminhos e flags de CD desativadas vêm prontos do YAML; na tela *Run pipeline* aparecem apenas `nodeVersion` e `dotnetVersion`):
- `azureServiceConnection` = `<nome-da-sua-service-connection-azure>`
- `sonarCloudServiceConnection` = `<nome-da-sua-service-connection-sonar>`
- `snykServiceConnection` = `<nome-da-sua-service-connection-snyk>`

### Receita B — Deploy do Frontend + Backend no Azure (com Aprovação Única ou Automático)
Adicione ou ajuste no Variable Group `kinkconsentmanager-ci-vars`:
- `azureServiceConnection` = `<nome-da-sua-service-connection-azure>`
- `enableFrontendAzureDeploy` = `true`
- `enableBackendAzureDeploy` = `true`
- `requireCdApproval` = `true` *(padrão — pede **1 única aprovação** em `CD_Approval_Production` para liberar Frontend + Backend em paralelo; altere para `false` se quiser deploy automático sem pausa de aprovação)*
- `azureWebAppName` = `kinkconsentmanagerapp` *(já é default)*
- `azureWebAppUrl` = `https://kinkconsentmanagerapp.azurewebsites.net` *(já é default)*
- `azureBackendWebAppName` = `kinkconsentmanagerappapi` *(já é default)*
- `azureBackendWebAppType` = `webApp` *(já é default — Windows)*
- `azureBackendWebAppUrl` = `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net` *(já é default)*
- `kcmGoogleEnabled` = `'true'` *(opcional — habilita o botão Google na UI junto a `kcmGoogleClientId`)*
- `kcmGoogleClientId` = `<ID>.apps.googleusercontent.com` *(opcional — preencha quando habilitar "Entrar com Google" no frontend; configure o mesmo valor no App Service da API e cadastre no Google Cloud Console a origem `https://kinkconsentmanager.com` e a Redirect URI `https://<HOST_DA_API>/api/v1/auth/external/google/callback`, conforme [GUIA_VARIAVEIS_APP_SERVICE.md](./GUIA_VARIAVEIS_APP_SERVICE.md) §4.6.3)*

### Receita C — Ativar Qualidade e Segurança (SonarCloud Frontend + Backend & Snyk)
Adicione ou ajuste no Variable Group `kinkconsentmanager-ci-vars`:
- `enableSonarCloud` = `true`
- `sonarOrganization` = `lionscorp` *(já é default)*
- `sonarFrontendProjectKey` = `lionscorp_kinkconsentmanager-ui` *(já é default)*
- `sonarFrontendProjectName` = `kinkconsentmanager-ui` *(já é default)*
- `sonarFrontendProjectVersion` = `1.0.0` *(já é default)*
- `sonarBackendProjectKey` = `lionscorp_kinkconsentmanager-api` *(já é default)*
- `sonarBackendProjectName` = `kinkconsentmanager-api` *(já é default)*
- `sonarBackendProjectVersion` = `1.0.0` *(já é default)*
- `enableSnykScan` = `true`
- `snykFailOnIssues` = `false` *(mude para `true` se quiser interromper o build quando o Snyk encontrar vulnerabilidades)*

### Receita D — Build & Push Docker + Deploy no Azure via Imagem Docker (Containers)
Adicione ou ajuste no Variable Group `kinkconsentmanager-ci-vars` (mantenha `enableFrontendAzureDeploy` / `enableBackendAzureDeploy` em `false` para não duplicar com deploy ZIP):
- `dockerRegistryServiceConnection` = `<nome-da-sua-service-connection-docker>`
- `azureServiceConnection` = `<nome-da-sua-service-connection-azure>`
- `enableDockerBuildPush` = `true` *(faz build, smoke test e push da imagem Frontend no Registry)*
- `enableDockerPublish` = `true` *(publica a imagem Docker Frontend no Azure Web App for Containers)*
- `enableBackendDockerBuildPush` = `true` *(faz build, smoke test e push da imagem Backend no Registry)*
- `enableBackendDockerPublish` = `true` *(publica a imagem Docker Backend no Azure Web App for Containers)*

### Receita G — Deploy da API no Azure Container Apps (imagem Docker Hub)

O Container App precisa existir (script ou portal). CD continua opt-in e com aprovação:

- `enableBackendContainerAppsDeploy` = `true`
- `containerImageSource` = `dockerhub` *(já é default)*
- `backendDockerImageRepository` = `leonecr/kinkconsentmanager-api`
- `enableBackendDockerBuildPush` = `true` *(recomendado: publica a tag `$(Build.BuildId)` no Docker Hub antes do update)*
- `dockerRegistryServiceConnection` = a mesma conexão Docker Hub já usada no push *(padrão de autenticação)*
- `dockerHubUsername` e `dockerHubPassword` *(opcional; só se quiser sobrescrever a service connection)*
- `azureContainerAppName`, `azureResourceGroup`, `azureServiceConnection`
- `enableBackendPostDeploySmokeTest` = `true` *(recomendado)*
- `azureContainerRegistryName` permanece vazio (sem ACR neste corte)

### Receita E — Se Migrar o App Service Backend de Windows para Linux no Futuro
Altere apenas estas variáveis no `kinkconsentmanager-ci-vars`, sem precisar editar [`azure-pipelines.yml`](./azure-pipelines.yml):
- `azureBackendWebAppType` = `webAppLinux`
- `azureBackendRuntimeStack` = `DOTNETCORE|10.0`
- `azureBackendStartupCommand` = `dotnet KinkConsentManager.API.dll`

### Receita F — Deploy Apenas do Frontend no Azure Static Web Apps (`kinkconsentmanagerui`)
Para publicar a SPA no **Azure Static Web Apps** (Resource Group `kinkconsentmanagerrg`, SKU `Free`) usando este pipeline do Azure DevOps (mantendo `enableFrontendAzureDeploy` e `enableDockerPublish` em `false` para não duplicar deploy):
- `enableFrontendStaticWebAppDeploy` = `true`
- `azureStaticWebAppDeploymentToken` = `<TOKEN_DE_IMPLANTACAO_DO_PORTAL_AZURE>` *(marcar como **Secret** em `kinkconsentmanager-ci-vars`; ou omita para usar o fallback automático via `azureServiceConnection` + `azureStaticWebAppName` + `azureStaticWebAppResourceGroup`)*
- `azureStaticWebAppName` = `kinkconsentmanagerui` *(já é default)*
- `azureStaticWebAppResourceGroup` = `kinkconsentmanagerrg` *(já é default)*
- `azureStaticWebAppUrl` = `https://<SEU-HOST>.azurestaticapps.net` *(opcional — usado se `enableFrontendPostDeploySmokeTest=true`)*
- `requireCdApproval` = `true` *(ou `false` para deploy automático após o CI)*

> **Atenção (GitHub Actions automático vs. Azure DevOps):** ao criar o Static Web App com fonte GitHub, o Azure gera um workflow `.github/workflows/azure-static-web-apps-*.yml` na branch `main`. Se quiser centralizar o deploy **somente** no Azure DevOps, desative/remova esse workflow no GitHub para evitar implantações duplicadas em paralelo. Além disso, mantenha `https://kinkconsentmanager.com` (e a URL do Static Web App) em `Cors__AllowedOrigins__*` e `ApplicationUrls__FrontendPublicBaseUrl` no App Service da API Backend, e cadastre o domínio e o callback `/api/v1/auth/external/google/callback` no Google Cloud Console (veja [GUIA_VARIAVEIS_APP_SERVICE.md](./GUIA_VARIAVEIS_APP_SERVICE.md)).
