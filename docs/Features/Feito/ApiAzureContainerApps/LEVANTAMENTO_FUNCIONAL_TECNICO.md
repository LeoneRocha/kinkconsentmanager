# Levantamento Funcional e Técnico — API .NET 10 no Azure Container Apps

**Projeto:** KinkConsentManager  
**Data:** 12/12/2026  
**Escopo:** preparar e publicar a **API** no **Azure Container Apps**. O **frontend permanece** no **Azure Static Web Apps**. O App Service da API (`kinkconsentmanagerappapi`) continua como origem atual até o corte.

**Documentos irmãos (mesma pasta):**
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)
- [PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md](./PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md)
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

**Relacionados:**
- [Melhorias de segurança da API](../Ideias/Melhorias%20de%20segurança%20da%20API/MELHORIAS_SEGURANCA_API.md)
- [Passo a passo leigo](../Ideias/Melhorias%20de%20segurança%20da%20API/MELHORIAS_SEGURANCA_API_PASSO_A_PASSO.md)
- [Dockerfile da API](../../../backend/APIs/KinkConsentManager.API/Dockerfile)
- [CI/CD](../../../ci-cd/README.md)
- [Variáveis do App Service](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)

> Este levantamento **não** liga o CD sozinho. Os estágios novos ficam `false` até habilitação explícita, no mesmo padrão do restante de `ci-cd/`.

---

## 1. Situação atual

| Peça | Serviço hoje | Nome típico |
|---|---|---|
| Site | Azure Static Web Apps | `kinkconsentmanagerui` · `https://kinkconsentmanager.com` |
| API | Azure App Service | `kinkconsentmanagerappapi` · `*.azurewebsites.net` |
| Imagem Docker da API | Já existe | `backend/APIs/KinkConsentManager.API/Dockerfile` · porta **8080** · `/health` |
| Deploy CI | ZIP no Web App (e Docker no Web App for Containers, se ligado) | `enableBackendAzureDeploy` / `enableBackendDockerPublish` |
| Frontend no bundle | `apiBaseUrl` aponta ao App Service | `frontend/src/environments/environment.prod.ts` |

O produto **não** pede mudança de contrato REST (`api/v1`). Login, sync e share continuam iguais. O que muda é **onde** o processo .NET 10 roda.

---

## 2. Objetivo

1. A API passa a poder ser publicada como **container** no Azure Container Apps.
2. O site **não** sai do Static Web Apps.
3. O App Service da API permanece disponível para rollback até o corte.
4. Build e deploy ficam reproduzíveis em `ci-cd/azure-container-apps/` e nos pipelines, **desligados por padrão**.
5. A imagem da API continua no **Docker Hub** (`leonecr/kinkconsentmanager-api`), onde o projeto já publica. O Azure Container Registry é um serviço pago e o ambiente atual não o possui; o Container App puxa do Docker Hub.
6. Preparar o terreno da borda de segurança (Cloudflare + `api.kinkconsentmanager.com`), sem implementar a Cloudflare neste pacote.

---

## 3. Fora de escopo

- Migrar o frontend para Container Apps ou App Service.
- Cloudflare, Worker e `X-Origin-Verify` (plano de segurança; outra entrega).
- Onda 7 (rate limit nomeado) e Onda 8 (sessão no navegador).
- Redis / store compartilhado para várias réplicas.
- Persistência de Data Protection em Blob/Key Vault (necessária se houver recycle agressivo ou `maxReplicas > 1`).
- Desligar o App Service da API automaticamente.

---

## 4. Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-01 | A API em Container Apps expõe as mesmas rotas `api/v1` e `/health` `/ready`. |
| RF-02 | O Static Web Apps continua servindo o SPA; CORS lista só as origens do site. |
| RF-03 | Login e-mail/senha, Google e Microsoft funcionam com os mesmos secrets/config do App Service. |
| RF-04 | Share público `GET /api/v1/shared-checklists/{token}` permanece anônimo. |
| RF-05 | Operador cria o ambiente Azure (plano Consumption + Container App) no portal, pelo passo a passo. A pipeline publica a imagem. |
| RF-06 | Pipeline atualiza a imagem do Container App **somente** com flag explícita e aprovação de produção. |
| RF-07 | Smoke `/health` no FQDN `*.azurecontainerapps.io` após o deploy. |
| RF-08 | Rollback: manter App Service e poder apontar o DNS de volta. |

---

## 5. Requisitos técnicos

| ID | Requisito |
|---|---|
| RT-01 | Imagem a partir do Dockerfile atual; contexto `backend/`; usuário não-root; porta 8080. |
| RT-02 | Ingress externo HTTPS, `targetPort` 8080. |
| RT-03 | Probes: liveness `/health`, readiness `/ready`. Probes **não** passam pela Cloudflare. |
| RT-04 | `minReplicas = 1`, `maxReplicas = 1` no primeiro corte (exchange externo e Data Protection ainda são locais/memória). |
| RT-05 | Secrets do Container App equivalentes a `GUIA_VARIAVEIS_APP_SERVICE.md` (connection string, JWT, `KcmCrypto`, OIDC, dispatch de e-mail). Nada no Git. |
| RT-06 | Registry: **Docker Hub** `leonecr/kinkconsentmanager-api`. Autenticação padrão: service connection / secrets já usados no push. Username e senha ficam opcionais. |
| RT-07 | Logs: Log Analytics ligado ao ambiente Container Apps. |
| RT-08 | `Database__SkipInitialization=true` se migrations não rodarem no startup de produção (mesmo cuidado do App Service). |
| RT-09 | `DataProtection__KeysPath=/app/data-protection-keys` (disco da revisão; some no recycle — aceitável com 1 réplica e login Microsoft de curta duração). |
| RT-10 | Forwarded headers: o ingress do Container Apps é proxy; rate limit por IP exige proxies conhecidos quando a Onda 7 / Cloudflare entrarem. |
| RT-11 | Pipelines: estágio novo `enableBackendContainerAppsDeploy=false` por padrão; branch `main`; Environment `production`. |

---

## 6. Riscos

| ID | Risco | Mitigação |
|---|---|---|
| R-01 | Cold start | `minReplicas = 1` (não scale-to-zero no início) |
| R-02 | Login Microsoft/Google falha com 2+ réplicas | `maxReplicas = 1` até store compartilhado do código de exchange |
| R-03 | Chaves Data Protection perdidas no recycle | 1 réplica; persistência Blob fica para depois |
| R-04 | `/ready` 503 se o banco falhar | Startup resilience já existente; probe de readiness usa `/ready` |
| R-05 | Custo acima da franquia Consumption | Medir o primeiro mês antes de desligar o App Service |
| R-06 | FQDN `azurecontainerapps.io` público | Depois: Cloudflare + header secreto (plano de segurança) |
| R-07 | Deploy duplicado App Service + Container Apps | Flags independentes; corte de DNS só após smoke verde |
| R-08 | Pull da imagem falha | Público: sem credencial. Privado: service connection (ADO) ou secrets do push; override opcional com usuário/token |

---

## 7. Decisões

| ID | Decisão | Status |
|---|---|---|
| D-01 | API no Container Apps; frontend no Static Web Apps | Aceita neste pacote |
| D-02 | Não desligar o App Service neste pacote | Aceita |
| D-03 | CD Container Apps desligado por padrão | Aceita (padrão `ci-cd`) |
| D-04 | Uma réplica no primeiro corte | Aceita |
| D-05 | Imagem da API no Docker Hub. Sem ACR neste corte (serviço pago; o projeto já publica no Hub) | Aceita |
| D-06 | Cloudflare / `api.kinkconsentmanager.com` | Fora deste pacote; corte posterior |

---

## 8. Critério de pronto (produto)

- Container App responde `/health` no FQDN.
- Login, sync e share funcionam contra o FQDN (ensaio) **sem** ainda trocar o `apiBaseUrl` de produção, se o corte não foi pedido.
- Static Web Apps inalterado.
- App Service da API ainda no ar.
- Pipelines com estágio Container Apps presente e **false**.
- Documentação e checklist desta pasta atualizados.
