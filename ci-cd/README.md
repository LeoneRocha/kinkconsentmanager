# CI/CD — KinkConsentManager (Frontend + Backend)

Esta pasta centraliza os pipelines e scripts de **Integração Contínua (CI)** e **Entrega/Implantação Contínua (CD)** do **KinkConsentManager** (**Frontend Angular 22** + **Backend .NET 10**), padronizados a partir do `SmartCoreHub`, com os estágios de **Docker (Frontend e Backend) e Deploy Azure desativados por padrão** até habilitação explícita.

> **Links relacionados:** [Guia Azure DevOps -> Azure](./azure-devops/GUIA_AZURE_DEVOPS_AZURE.md) · [Guia `kinkconsentmanager-ci-vars`](./azure-devops/GUIA_VARIABLE_GROUP_CI_VARS.md) · [Guia GitHub Actions -> Azure](./github/GUIA_GITHUB_ACTIONS_AZURE.md) · [Guia Publicação Manual Azure](./manualdeploy/GUIA_PUBLICACAO_MANUAL_AZURE.md) · [README da Documentação](../docs/README.md) · [Arquitetura](../docs/ARCHITECTURE.md) · [Diretrizes do Projeto](../docs/PROJECT_GUIDELINES.md) · [SonarCloud Config](../frontend/sonar-project.properties) · [Jest Config](../frontend/jest.config.js) · [Dockerfile Frontend](../frontend/Dockerfile) · [Dockerfile Backend](../backend/APIs/KinkConsentManager.API/Dockerfile)

---

## Estrutura da Pasta `ci-cd/`

| Arquivo | Plataforma / Uso | Estado Padrão |
| ------- | ---------------- | ------------- |
| [`GUIA_AZURE_DEVOPS_AZURE.md`](./azure-devops/GUIA_AZURE_DEVOPS_AZURE.md) | Passo a passo completo para Azure DevOps Pipelines (projeto público vs. privado + repositório privado, OIDC, Service Connections, Variable Group e Environment `production`) | Guia de referência |
| [`GUIA_VARIABLE_GROUP_CI_VARS.md`](./azure-devops/GUIA_VARIABLE_GROUP_CI_VARS.md) | Guia exclusivo para configurar todas as variáveis do Variable Group `kinkconsentmanager-ci-vars` no Azure DevOps (defaults, flags, App Service Frontend/Backend, receitas prontas) | Guia de referência |
| [`GUIA_GITHUB_ACTIONS_AZURE.md`](./github/GUIA_GITHUB_ACTIONS_AZURE.md) | Passo a passo completo de OIDC, Secrets, Environment `production`, SonarCloud e Deploy Azure no GitHub Actions | Guia de referência |
| [`manualdeploy/GUIA_PUBLICACAO_MANUAL_AZURE.md`](./manualdeploy/GUIA_PUBLICACAO_MANUAL_AZURE.md) | Passo a passo de build, ZIP, deploy manual no Azure Portal/CLI, diagnóstico de `default-static-site.js` / `oryx-manifest.toml` e Plano B Node 26 | Guia de referência |
| [`azure-devops/azure-pipelines.yml`](./azure-devops/azure-pipelines.yml) | Azure DevOps Pipelines (`CI_Build_Quality` Frontend + Backend -> `CD_Docker_Image` / `CD_Docker_Image_Backend` / `CD_Deploy_Azure`) | **CI ativo em `main`; Docker Frontend/Backend e Deploy `false`** |
| [`azure-devops/templates/`](./azure-devops/templates/) | Templates do `azure-pipelines.yml`: jobs de CI (`ci-frontend`, `ci-backend`), passos do CI (`npm-install`, `jest`, `sonar-cli`, `dotnet-restore`, `sonar-dotnet-prepare`, `nunit-results`, `dotnet-publish`, `snyk-scan`, `sonar-finish`, `publish-package`), imagem Docker (`cd-docker-image-stage`), molde de deploy (`cd-azure-stage`) e passos de deploy (`deploy-frontend-zip`, `deploy-backend-zip`, `deploy-webapp-container`, `deploy-static-web-app`, `deploy-container-app`, `smoke-http`) | Usados pelo pipeline do Azure DevOps |
| [`docs/MELHORIA_PIPELINE_TEMPLATES.md`](./docs/MELHORIA_PIPELINE_TEMPLATES.md) | Estrutura, contratos dos templates, regras de alteração e testes da pipeline dividida | Guia de referência |
| [`github/kinkconsentmanager-ci-cd.yml`](./github/kinkconsentmanager-ci-cd.yml) | GitHub Actions (`ci_build_quality` + `ci_backend_build_test` -> `cd_docker_image` / `cd_backend_docker_image` / `cd_deploy_azure`) | **CI automático comentado (`workflow_dispatch`); Docker Frontend/Backend `false`** |
| [`gitlab/.gitlab-ci.yml`](./gitlab/.gitlab-ci.yml) | GitLab CI/CD (Frontend + Backend .NET 10 + Cobertura + Sonar + Docker Frontend/Backend desativados + Azure manual) | **Desativado** (`PIPELINE_ENABLED: "false"`) |
| [`scripts/ci-build-test.sh`](./scripts/ci-build-test.sh) | Script Bash portável para Frontend e Backend (`RUN_BACKEND_DOCKER=false` por padrão) | Sob demanda |
| [`azure-container-apps/`](./azure-container-apps/) | Scripts, YAML e exemplo de env para publicar a API no Azure Container Apps | Criação manual; CD do pipeline **false** por padrão |

---

## Padrão dos títulos

Este é o padrão dos títulos (`displayName`) da pipeline do Azure DevOps. Os demais documentos apontam para esta seção.

Todo estágio, job e passo segue **`Prefixo - Ação`**, com hífen simples. Nos estágios, vêm antes o número da ordem e a fase, `CI` ou `CD`: `N. FASE - Prefixo - Ação`. A exceção é o estágio que só compila e testa, `1. CI - Build e Test`.

| Número | Fase | Estágios |
| ------ | ---- | -------- |
| 1 | CI | `1. CI - Build e Test` |
| 2 | CI | `2. CI - Build - Imagem Docker UI` e `... API` |
| 3 | CD | `3. CD - Aprovação - Liberar publicação` |
| 4 | CD | Deploys, como `4. CD - Deploy - API (Container App)` |

Estágios com o mesmo número estão no mesmo ponto do fluxo.

**Se o passo usa uma ferramenta da lista, o prefixo é o dela.** Sem ferramenta própria, use o da etapa.

| Prefixo da ferramenta | Quando usar | Exemplo |
| --------------------- | ----------- | ------- |
| `SonarCloud -` | Análise de qualidade | `SonarCloud - Executar análise de código e cobertura` |
| `Snyk Scan -` | Análise de vulnerabilidades | `Snyk Scan - Verificar vulnerabilidades` |
| `ReportGenerator -` | Relatório de cobertura | `ReportGenerator - Publish cobertura (UI)` |
| `Docker -` | Login no registro, escolha da tag, gerar, testar ou enviar imagem | `Docker - Gerar imagem` |
| `Zip -` | Compactar ou extrair arquivos | `Zip - Compactar API` |
| `NuGet -` | Cache de pacotes NuGet | `NuGet - Cache de pacotes` |
| `npm -` | Dependências e cache do frontend | `npm - Instalar dependências` |
| `.NET -`, `Node.js -` | Instalar o SDK ou o runtime | `Node.js - Instalar $(nodeVersion)` |
| `Azure -` | Consultar ou ajustar recurso do Azure | `Azure - Obter token de deploy (OIDC)` |

| Prefixo da etapa | Quando usar | Exemplo |
| ---------------- | ----------- | ------- |
| `Plano -` | Decidir o que publicar | `Plano - Resolver flags de deploy (UI)` |
| `Build -` | Obter o código, restaurar, compilar e validar a saída | `Build - Compilar solution` |
| `Test -` | Executar testes, publicar resultados e testar a aplicação publicada | `Test - Jest (UI)` |
| `Artefato -` | Guardar ou baixar artefato da execução | `Artefato - Publish drop-webapp` |
| `Aprovação -` | Esperar e registrar a liberação | `Aprovação - Aguardar aprovação` |
| `Deploy -` | Colocar uma aplicação no ar | `Deploy - ZIP em $(azureWebAppName)` |

No nome do componente, use `UI` para front-end e `API` para back-end.

`Build e Test` só quando o mesmo passo ou estágio faz os dois e não dá para separar.

O `checkout` simples dos estágios de imagem, aprovação e deploy fica sem título; o Azure DevOps mostra o nome padrão dele.

Os **nomes internos** (`stage`, `job`, `deployment` e o `name:` dos passos) **não seguem o padrão nem mudam**, porque as dependências e as condições de deploy dependem deles. Por isso estágios como `CD_Docker_Image` aparecem na tela como `2. CI - ...`.

---

## Alvo Atual de Infraestrutura (Azure & Docker)

Baseado no App Service provisionado e nos arquivos de container em [`frontend/`](../frontend):

| Recurso | Valor Configurado / Referência |
| ------- | ------------------------------ |
| **Azure Web App** | `kinkconsentmanagerapp` |
| **Resource Group** | `kinkconsentmanagerrg` |
| **Região / Plano / SO** | `Brazil South` · `F1 Free` · `Linux` |
| **Runtime Azure** | `NODE\|24-lts` (alinhado ao `node:24-alpine` do [`Dockerfile`](../frontend/Dockerfile)) |
| **Comando de Startup SPA (Azure Linux)** | `pm2 serve /home/site/wwwroot --no-daemon --spa` |
| **Pacote de Deploy SPA** | Conteúdo direto de `frontend/dist/kinkconsentmanager/browser/` (sem subpasta raiz no `.zip`) |
| **Imagem Docker (Frontend)** | `leonecr/kinkconsentmanager-ui` (Nginx na porta `80`, healthcheck `/health`, Compose [`dockercompose.prod.yml`](../frontend/dockercompose.prod.yml) — CD desativado por padrão) |
| **Runtime & Solution Backend** | `.NET 10` (`net10.0`, SDK `10.0.x`), [`KinkConsentManager.sln`](../backend/KinkConsentManager.sln) (4 projetos: `API`, `API.Tests`, `Core`, `Core.Tests`) |
| **Modo 1 — Publicação Tradicional Backend (ZIP)** | `dotnet publish ... /p:UseAppHost=false` gerando `kinkconsentmanager-api*.zip` com `KinkConsentManager.API.dll`, `web.config` e `appsettings.json` na raiz do ZIP para Azure Web App `kinkconsentmanagerappapi` (`Windows`, `F1 Free`, `Brazil South`, `.NET 10 (LTS)`, Application Insights `kinkconsentmanagerappapi`, URL `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.brazilsouth-01.azurewebsites.net` — CD desativado por padrão) |
| **Modo 2 — Imagem Docker (Backend)** | `leonecr/kinkconsentmanager-api` (ASP.NET Core 10 na porta `8080`, healthcheck `/health`, Compose [`docker-compose.prod.yml`](../backend/APIs/KinkConsentManager.API/docker-compose.prod.yml) — **CD desativado por padrão**) |
| **Modo 3 — Azure Container Apps (Backend)** | App `kinkconsentmanager-api`, ambiente `kinkconsentmanager-cae`, imagem **Docker Hub** `leonecr/kinkconsentmanager-api` (já publicada pelo projeto; sem ACR neste corte), 1 réplica, probes `/health` e `/ready`. Frontend **permanece** no Static Web Apps. Passo a passo: [`docs/Features/ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md`](../docs/Features/ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md). Flag `enableBackendContainerAppsDeploy` / `ENABLE_BACKEND_CONTAINER_APPS_DEPLOY` = `false` |
| **Projeto SonarCloud** | `sonar.projectKey=lionscorp_kinkconsentmanager-ui` · `sonar.organization=lionscorp` ([`sonar-project.properties`](../frontend/sonar-project.properties)) |

---

## Coleta de Testes Unitários, Cobertura e SonarCloud

O arquivo [`frontend/jest.config.js`](../frontend/jest.config.js) (Frontend) e a solution [`backend/KinkConsentManager.sln`](../backend/KinkConsentManager.sln) (Backend NUnit + Coverlet) geram os relatórios exigidos pelos pipelines:

| Stack | Formato | Arquivo Gerado | Consumidor |
| ----- | ------- | -------------- | ---------- |
| **Frontend** | **JUnit XML** | `frontend/coverage/junit/test-results.xml` | `PublishTestResults@2` (Azure DevOps), `dorny/test-reporter@v1` (GitHub), GitLab `reports.junit` |
| **Frontend** | **Cobertura XML** | `frontend/coverage/cobertura-coverage.xml` | `ReportGenerator@5` e `PublishCodeCoverageResults@2` (Azure DevOps), GitLab `coverage_report` |
| **Frontend** | **LCOV** | `frontend/coverage/lcov.info` | SonarCloud (`sonar.typescript.lcov.reportPaths` / `sonar.javascript.lcov.reportPaths`) |
| **Frontend** | **Sonar Test Execution** | `frontend/coverage/sonar/sonar-report.xml` | SonarCloud (`sonar.testExecutionReportPaths`) |
| **Backend** | **TRX (VSTest)** | `backend/TestResults/**/test-results*.trx` | `PublishTestResults@2` (Azure DevOps `VSTest`), `dorny/test-reporter@v1` (`dotnet-trx` no GitHub) |
| **Backend** | **Cobertura XML** | `backend/TestResults/**/coverage.cobertura.xml` | `ReportGenerator@5` + `PublishCodeCoverageResults@2` (Azure DevOps), GitLab `coverage_report` |

> **Observação técnica:** A referência `SmartCoreHub-UI.yml` passava `test-results.xml` (JUnit) para o `ReportGenerator@5`. Aqui o fluxo foi corrigido para usar `frontend/coverage/cobertura-coverage.xml`, garantindo exibição completa de cobertura por linha e branch no Azure DevOps e GitLab.

---

## Tarefas Importantes Incluídas para Angular SPA + Azure + Docker

1. **Checkout completo (`fetchDepth: 0` / `GIT_DEPTH: "0"`):** Necessário para o SonarCloud analisar *New Code* e histórico de blame corretamente.
2. **Cache determinístico (`npm ci`):** Acelera execuções em `frontend/` preservando o `package-lock.json`.
3. **Empacotamento da pasta correta (`dist/kinkconsentmanager/browser`):** O Angular CLI (`@angular/build:application`) emite os arquivos finais em `browser/`; compactar sem `includeRootFolder` coloca `index.html` diretamente em `/home/site/wwwroot` do Azure Web App.
4. **Startup Command SPA (`--spa`):** Garante fallback de rotas internas do Angular (`/checklist`, `/export`) no Azure Linux App Service sem retornar `404` em refresh direto.
5. **Smoke Test do Container Docker (`/health`):** Antes de fazer `push` da imagem Docker, o pipeline sobe o container localmente e valida `HTTP 200` em `/health` e `/`.
6. **Segurança, Quality Gate e Bloqueio Estrito Pós-Testes:** Se qualquer teste unitário/integração falhar no **Frontend** (`jest --ci`) ou no **Backend** (`dotnet test`), os pipelines publicam apenas o resumo de testes JUnit/TRX para diagnóstico e **bloqueiam** automaticamente a execução do SonarCloud, a geração/upload dos pacotes `.zip` de deploy e todos os estágios de CD (Docker / Azure Web App). O mesmo bloqueio vale se o Quality Gate do SonarCloud reprovar.

---

## Regras de Branch Única (`main`) e Aprovação Obrigatória no Deploy

Como o repositório possui atualmente **uma única branch (`main`)**, o controle de segurança antes de publicar em produção é garantido em três camadas:

1. **Parâmetros / Inputs Opt-in (`false` por padrão):** Os estágios `CD_Docker_Image` e `CD_Deploy_Azure` não rodam sem habilitação explícita.
2. **Condição de Branch (`refs/heads/main`):** Os jobs de CD validam que a execução ocorreu exclusivamente em `main`.
3. **Environment `production` com Aprovação Humana:**
   - **Azure DevOps:** Em **Pipelines -> Environments -> `production` -> Approvals and checks**, adicione:
     - **Approvals:** Lista de aprovadores obrigatórios antes do job `DeployAzureWebApp`.
     - **Branch control:** Allowed branches = `refs/heads/main`.
   - **GitHub Actions:** Em **Settings -> Environments -> `production`**, configure:
     - **Required reviewers:** Selecione os revisores que aprovarão o deploy.
     - **Deployment branches and tags:** Selecione **Selected branches and tags** e adicione `main`.

---

## Credenciais, Service Connections e Variáveis (Sem Segredos no Código)

Nenhum GUID de assinatura, Client ID, Tenant ID ou token foi fixado nos arquivos YAML. Configure-os nos cofres de cada plataforma:

### Azure DevOps (`azure-pipelines.yml`)
- **Variable Group:** `kinkconsentmanager-ci-vars`
  - `sonarCloudServiceConnection` (nome da Service Connection do SonarCloud)
  - `sonarOrganization` (`lionscorp`)
  - `snykServiceConnection` (opcional, se `enableSnykScan=true`)
  - `dockerRegistryServiceConnection` (Service Connection Docker Hub; padrão de login Docker Hub, inclusive no Container Apps)
  - `dockerImageRepository` (`leonecr/kinkconsentmanager-ui`)
  - `backendDockerImageRepository` (`leonecr/kinkconsentmanager-api` — usado apenas se `enableBackendDockerPublish=true`)
  - `azureServiceConnection` (Azure Resource Manager Service Connection com acesso ao RG `kinkconsentmanagerrg`)
  - `kcmSiteUrl` e `kcmLoadingMode` *(opcionais, públicos; override do build do frontend — ver `azure-devops/GUIA_VARIABLE_GROUP_CI_VARS.md`)*
  - **App Service Frontend** *(sobrescrevem os defaults do YAML se cadastradas no Variable Group)*:
    - `azureWebAppName` (default `kinkconsentmanagerapp`)
    - `azureWebAppType` (default `webAppLinux`)
    - `azureWebAppRuntimeStack` (default `NODE|24-lts`)
    - `azureStartupCommand` (default `pm2 serve /home/site/wwwroot --no-daemon --spa`)
    - `azureWebAppDeploymentMethod` (default `auto`)
    - `azureWebAppUrl` (default `https://kinkconsentmanagerapp.azurewebsites.net`)
  - **App Service Backend** *(sobrescrevem os defaults do YAML se cadastradas no Variable Group)*:
    - `azureBackendWebAppName` (default `kinkconsentmanagerappapi`)
    - `azureBackendWebAppType` (default `webApp` para Windows; use `webAppLinux` se migrar para Linux)
    - `azureBackendRuntimeStack` (default `''` em Windows; ex. `DOTNETCORE|10.0` em Linux)
    - `azureBackendStartupCommand` (default `''` em Windows; ex. `dotnet KinkConsentManager.API.dll` em Linux)
    - `azureBackendDeploymentMethod` (default `auto`)
    - `azureBackendWebAppUrl` (default `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.brazilsouth-01.azurewebsites.net`)
  - **Container Apps Backend** *(CD desligado por padrão)*:
    - `enableBackendContainerAppsDeploy` (default `false`)
    - `azureResourceGroup` (default `kinkconsentmanagerrg`)
    - `azureContainerAppName` (default `kinkconsentmanager-api`)
    - `azureContainerAppsEnvironment` (default `kinkconsentmanager-cae`)
    - `containerImageSource` (default `dockerhub`; use `acr` só quando for puxar do ACR)
    - `backendDockerImageRepository` (default `leonecr/kinkconsentmanager-api`)
    - `azureContainerRegistryName` (obrigatório só se `containerImageSource=acr`)
    - `dockerRegistryServiceConnection` (padrão: autenticação Docker Hub do pipeline)
    - `dockerHubUsername` / `dockerHubPassword` (opcional; override da service connection)
    - `azureContainerAppUrl` (opcional; smoke `/health`)
  - `AZURE_WEBAPP_URL` e `AZURE_BACKEND_WEBAPP_URL` *(opcionais — precedência no script de smoke test sobre `azureWebAppUrl`/`azureBackendWebAppUrl`)*

### GitHub Actions (`kinkconsentmanager-ci-cd.yml`)
- **Repository / Environment (`production`) Secrets:**
  - `SONAR_TOKEN`
  - `SNYK_TOKEN` *(opcional)*
  - `DOCKER_USERNAME` e `DOCKER_PASSWORD` *(padrão de autenticação Docker Hub no GitHub; o mesmo par usado no push e no Container Apps)*
  - `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` *(OIDC Federated Credentials no Azure AD / Entra ID para o Environment `production`)*
- **Repository / Environment Variables (`vars`):**
  - `AZURE_WEBAPP_NAME` (padrão `kinkconsentmanagerapp`) e `AZURE_BACKEND_WEBAPP_NAME` (padrão `kinkconsentmanagerappapi`)
  - `AZURE_WEBAPP_URL` e `AZURE_BACKEND_WEBAPP_URL` (URLs completas `https://...azurewebsites.net`)
  - `DOCKER_REGISTRY` (padrão `docker.io`), `DOCKER_IMAGE` (padrão `leonecr/kinkconsentmanager-ui`) e `BACKEND_DOCKER_IMAGE` (padrão `leonecr/kinkconsentmanager-api`)
  - `KCM_SITE_URL` e `KCM_LOADING_MODE` *(opcionais; build do frontend — sem segredos)*
  - `ENABLE_BACKEND_CONTAINER_APPS_DEPLOY` (padrão `false`), `CONTAINER_IMAGE_SOURCE` (padrão `dockerhub`), `BACKEND_DOCKER_IMAGE` (padrão `leonecr/kinkconsentmanager-api`), `AZURE_CONTAINER_REGISTRY_NAME` (só se `CONTAINER_IMAGE_SOURCE=acr`), `AZURE_CONTAINERAPP_NAME`, `AZURE_CONTAINERAPP_URL`, `AZURE_RESOURCE_GROUP`

### Geração Manual do Pacote `.zip` Tradicional do Backend (PowerShell)
```powershell
dotnet publish backend\APIs\KinkConsentManager.API\KinkConsentManager.API.csproj -c Release /p:UseAppHost=false -o backend\publish\api
Compress-Archive -Path backend\publish\api\* -DestinationPath ci-cd\out\kinkconsentmanager-api.zip -Force
```
*(Em Linux/macOS, utilize `(cd backend/publish/api && zip -rq ../../ci-cd/out/kinkconsentmanager-api.zip .)` para manter `KinkConsentManager.API.dll` e `appsettings.json` na raiz do `.zip`.)*

---

## Sincronização em `.github/workflows/`

O workflow [`github/kinkconsentmanager-ci-cd.yml`](./github/kinkconsentmanager-ci-cd.yml) encontra-se espelhado em [`.github/workflows/kinkconsentmanager-ci-cd.yml`](../.github/workflows/kinkconsentmanager-ci-cd.yml) com disparo apenas manual (`workflow_dispatch`). Caso seja adicionado no futuro um workflow gerado pelo Azure Portal QuickDeploy (`main_kinkconsentmanagerapp.yml`), remova-o ou desative-o para evitar conflitos de execução na raiz.
