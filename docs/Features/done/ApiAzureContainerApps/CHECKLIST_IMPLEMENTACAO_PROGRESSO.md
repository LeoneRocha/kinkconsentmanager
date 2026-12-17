# Checklist de Implementação e Progresso — API no Azure Container Apps

**Atualizado em:** 12/12/2026  
**Legenda:** ⬜ Pendente · 🟨 Parcial · ✅ Concluído · 🔍 Revisar · ⏭️ Fora deste pacote

## Visão geral

| Onda | Tema | Status |
|---|---|---|
| ACA-B0 | Imagem Docker pronta para Container Apps | ✅ |
| ACA-B1 | Scripts e modelo em `ci-cd/azure-container-apps/` | ✅ |
| ACA-B2 | Pipelines com flag desligada | ✅ |
| ACA-B3 | Criar recursos no Azure | ⬜ operação |
| ACA-B4 | Secrets no Container App | ⬜ operação |
| ACA-B5 | Smoke e ensaio no FQDN | ⬜ operação |
| ACA-B6 | Corte de produção / desligar App Service | ⏭️ depois |

## Itens

| ID | Feito | Item | Status | Obs. |
|---|---|---|---|---|
| ACA-01 | [x] | Dockerfile: porta 8080, usuário não-root, HEALTHCHECK `/health`, `DataProtection__KeysPath` | ✅ | 12/12/2026 |
| ACA-02 | [x] | `.dockerignore` ignora projetos de teste | ✅ | |
| ACA-03 | [x] | `containerapp.template.yaml` (ingress 8080, probes, 1 réplica) | ✅ | Sem segredos |
| ACA-04 | [x] | `env.containerapps.example` | ✅ | Copiar para arquivo local |
| ACA-05 | [x] | `deploy-containerapp.sh` e `.ps1` | ✅ | Docker Hub; reutiliza tag já publicada (`BUILD_AND_PUSH=false`) |
| ACA-06 | [x] | `update-containerapp-image.sh` para pipeline | ✅ | Login Docker Hub pela service connection; user/senha opcional |
| ACA-07 | [x] | Azure DevOps: `enableBackendContainerAppsDeploy` default `false` + estágio | ✅ | Não cria recursos |
| ACA-08 | [x] | GitHub Actions + espelho `.github/workflows` | ✅ | Flag `ENABLE_BACKEND_CONTAINER_APPS_DEPLOY` |
| ACA-09 | [x] | GitLab CI job equivalente | ✅ | Pipeline GitLab continua `PIPELINE_ENABLED=false` |
| ACA-10 | [x] | Guias `ci-cd/README.md` e Variable Group | ✅ | |
| ACA-11 | [x] | Documentos levantamento, plano, passo a passo, este checklist | ✅ | |
| ACA-12 | [ ] | Entrar no portal Azure e escolher assinatura/RG/região | ⬜ | Só portal |
| ACA-13 | [ ] | Criar Log Analytics + ambiente `kinkconsentmanager-cae` | ⬜ | Portal |
| ACA-14 | [ ] | Confirmar tag `latest` no Docker Hub | ⬜ | Publicações seguintes: pipeline `enableBackendDockerBuildPush` |
| ACA-15 | [ ] | Criar Container App `kinkconsentmanager-api` com imagem Docker Hub | ⬜ | Portal; min=1 max=1 |
| ACA-16 | [ ] | Pull Docker Hub configurado no Container App | ⬜ | Portal; credenciais só se o repo for privado |
| ACA-17 | [ ] | Copiar secrets/env do App Service (sem Git) | ⬜ | Portal; inclui `KcmCrypto`, JWT, DB, OIDC |
| ACA-17b | [ ] | `ForwardedHeaders__KnownNetworks__0` = `100.64.0.0/10` | ⬜ | Portal, passo 5.2.1; challenge Microsoft com `redirect_uri` HTTPS |
| ACA-17c | [ ] | Serilog em `/app/logs`, share e retenção máxima de 3 dias | ⬜ | [LOGS_SERILOG_VOLUME_E_RETENCAO.md](./LOGS_SERILOG_VOLUME_E_RETENCAO.md) |
| ACA-18 | [ ] | Probes `/health` e `/ready` | ⬜ | Portal |
| ACA-19 | [ ] | `GET https://<fqdn>/health` OK | ⬜ | |
| ACA-20 | [ ] | Ensaio login + checklist + share no FQDN | ⬜ | Site ainda no App Service |
| ACA-21 | [ ] | Ligar flags da pipeline e publicar/atualizar a imagem | ⬜ | Só com aprovação; a pipeline não cria o app |
| ACA-22 | [ ] | Corte `apiBaseUrl` / DNS / desligar App Service | ⏭️ | Pedido explícito + preferir Cloudflare |
| ACA-23 | [ ] | Ingress só com IPv4 da Cloudflare; FQDN direto recusado | ⬜ | [RESTRINGIR_API_CLOUDFLARE_E_DOMINIO.md](./RESTRINGIR_API_CLOUDFLARE_E_DOMINIO.md) |

## Decisões rápidas

- Frontend: Static Web Apps — **não migrar**.
- App Service da API: **manter** até ACA-22.
- Réplicas: **1** neste corte.
- CD: **desligado** até flag `true`.
- Criação Azure: **portal**. Publicação da imagem: **pipeline**.
- Imagem: **Docker Hub** `leonecr/kinkconsentmanager-api` (já publicado pelo projeto). Sem ACR neste corte.
