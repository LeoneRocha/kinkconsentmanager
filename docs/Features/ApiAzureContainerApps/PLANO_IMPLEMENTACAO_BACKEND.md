# Plano de Implementação Backend — API no Azure Container Apps

**Projeto:** KinkConsentManager  
**Data:** 12/12/2026  
**Levantamento:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Passo a passo Azure:** [PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md](./PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

Não há mudança de controllers, CQRS nem migrations. O trabalho é **empacotar, configurar hospedagem e publicar**.

---

## 1. Ondas

| Onda | Trabalho | Estado neste pacote |
|---|---|---|
| ACA-B0 | Dockerfile, HEALTHCHECK, KeysPath, `.dockerignore` | Código no repositório |
| ACA-B1 | Scripts e modelo YAML em `ci-cd/azure-container-apps/` | Código no repositório |
| ACA-B2 | Estágios de pipeline (ADO / GitHub / GitLab), flags `false` | Código no repositório |
| ACA-B3 | Criar no portal: LAW, ambiente e Container App puxando Docker Hub | Operação — passo a passo (portal) |
| ACA-B4 | Copiar secrets do App Service para o Container App | Operação |
| ACA-B5 | Smoke no FQDN; ensaio de login/share | Operação |
| ACA-B6 | Corte: `apiBaseUrl`, CORS já ok, DNS/`api.` , desligar App Service | **Depois**, com Cloudflare se o plano de segurança avançar |

---

## 2. Arquivos-alvo

| Área | Caminho |
|---|---|
| Imagem | `backend/APIs/KinkConsentManager.API/Dockerfile` |
| Ignore do build | `backend/.dockerignore`, `backend/APIs/KinkConsentManager.API/.dockerignore` |
| Compose local (já existia) | `backend/APIs/KinkConsentManager.API/docker-compose.yml` · `docker-compose.prod.yml` |
| Modelo Container App | `ci-cd/azure-container-apps/containerapp.template.yaml` |
| Exemplo de env (sem segredo real) | `ci-cd/azure-container-apps/env.containerapps.example` |
| Criar/atualizar ambiente | `ci-cd/azure-container-apps/deploy-containerapp.sh` · `.ps1` |
| Credenciais Docker Hub | `ci-cd/azure-container-apps/resolve-dockerhub-creds.sh` |
| Só trocar imagem (pipeline) | `ci-cd/azure-container-apps/update-containerapp-image.sh` |
| Azure DevOps | `ci-cd/azure-devops/azure-pipelines.yml` — estágio `CD_Deploy_Azure_ContainerApps_Backend` |
| GitHub | `ci-cd/github/kinkconsentmanager-ci-cd.yml` e espelho `.github/workflows/kinkconsentmanager-ci-cd.yml` |
| GitLab | `ci-cd/gitlab/.gitlab-ci.yml` |
| Guias CI | `ci-cd/README.md`, `GUIA_VARIABLE_GROUP_CI_VARS.md` |

O código C# **não** precisa de rota nova. `/health` e `/ready` já existem.

---

## 3. Contrato do container

- Escuta `http://+:8080`.
- Processo como usuário `kinkconsent`.
- `GET /health` → liveness (processo vivo).
- `GET /ready` → readiness (banco); pode ser 503 em modo degradado.
- Variáveis: mesmas chaves do App Service, com `__` no lugar de `:`.
- `Database__SkipInitialization=true` em produção se o schema já estiver aplicado.

---

## 4. Pipeline (comportamento)

1. CI backend continua igual (`dotnet test`).
2. A imagem já é publicada no Docker Hub (`leonecr/kinkconsentmanager-api`). `enableBackendDockerBuildPush=true` continua opcional. Com o deploy Container Apps ligado, o update espera esse push e usa a tag do build (`Build.BuildId` / SHA). Sem o push, o update usa `:latest` já no Hub.
3. **Novo:** `enableBackendContainerAppsDeploy=true` dispara, após aprovação:
   - padrão `containerImageSource=dockerhub`: `az containerapp update --image leonecr/kinkconsentmanager-api:<tag>`;
   - se `containerImageSource=acr`: `az acr build` e update com a imagem do ACR;
   - smoke `/health` se `enableBackendPostDeploySmokeTest=true`.
4. O estágio **não cria** o Container App. A criação é no portal, pelo passo a passo (ACA-B3). A pipeline só publica a imagem e atualiza o app.
5. `enableBackendAzureDeploy` (ZIP no App Service) permanece independente — os dois podem coexistir até o corte.

Pré-requisitos do estágio novo:

- Service connection Azure com permissão de update no Container App.
- Container App já criado (`azureContainerAppName`), puxando Docker Hub.
- Repositório Docker Hub existente.
- Azure DevOps: autenticação Docker Hub padrão pela `dockerRegistryServiceConnection`. `dockerHubUsername` / `dockerHubPassword` são override opcional.
- GitHub/GitLab: o mesmo par já usado no push (`DOCKER_USERNAME` / `DOCKER_PASSWORD`).
- ACR só entra se `containerImageSource=acr` (`azureContainerRegistryName` + permissão `AcrPush`).

---

## 5. Variáveis novas (CI)

| Nome ADO | Nome GitHub/GitLab | Padrão | Uso |
|---|---|---|---|
| `enableBackendContainerAppsDeploy` | `ENABLE_BACKEND_CONTAINER_APPS_DEPLOY` | `false` | Liga o deploy no Container Apps |
| `azureContainerAppName` | `AZURE_CONTAINERAPP_NAME` | `kinkconsentmanager-api` | Nome do Container App |
| `azureContainerAppsEnvironment` | `AZURE_CONTAINERAPPS_ENVIRONMENT` | `kinkconsentmanager-cae` | Ambiente |
| `containerImageSource` | `CONTAINER_IMAGE_SOURCE` | `dockerhub` | `dockerhub` ou `acr` |
| `azureContainerRegistryName` | `AZURE_CONTAINER_REGISTRY_NAME` | *(vazio)* | Nome do ACR (obrigatório só se a fonte for `acr`) |
| `dockerRegistryServiceConnection` | — | *(já no grupo)* | Login Docker Hub padrão no Azure DevOps |
| `dockerHubUsername` / `dockerHubPassword` | `DOCKER_USERNAME` / `DOCKER_PASSWORD` | *(vazio)* | Override opcional no ADO; padrão no GitHub/GitLab |
| `azureContainerAppUrl` | `AZURE_CONTAINERAPP_URL` | *(vazio)* | URL `https://<fqdn>` para smoke; se vazio, o script lê o FQDN |
| `azureResourceGroup` | `AZURE_RESOURCE_GROUP` | `kinkconsentmanagerrg` | RG |

---

## 6. Corte de produção (ACA-B6 — não executar sem pedido)

1. Smoke verde no FQDN.
2. Atualizar Google/Microsoft redirect para o host público escolhido.
3. Publicar o frontend com `KCM_API_BASE_URL` / `kcmApiBaseUrl` (sem editar `environment.prod.ts`). O `staticwebapp.config.json` atual não envia CSP; `connect-src` só entra se essa política for ligada depois.
4. Preferir `https://api.kinkconsentmanager.com` (Cloudflare) em vez do FQDN cru.
5. Observar.
6. Parar o App Service da API; manter o recurso alguns dias para rollback.

---

## 7. Testes

- CI: suíte NUnit já existente (sem teste novo de Azure).
- Local: `docker build` + `curl /health` (mesmo smoke dos pipelines).
- Pós-deploy: `curl https://<fqdn>/health`.
- Ensaio manual: login, `GET checklists/current`, share.

Não há alteração de contrato que exija Jest.

---

## 8. Governança

- Sem commit/push autônomo (`R-GOV-GIT`).
- Segredos só em Container Apps secrets / Variable Group / GitHub Secrets.
- CD continua opt-in.
