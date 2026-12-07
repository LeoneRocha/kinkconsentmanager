# Guia Rápido de Configuração — Google Cloud Console, Build Frontend e Azure App Service

**Projeto:** KinkConsentManager  
**Objetivo:** Centralizar em um único documento operacional **somente** o que precisa ser configurado no **Google Cloud Console**, no **Build / CI-CD do Frontend** e no **Azure App Service (Backend API)** para habilitar e operar o login com Google (`Entrar com Google`).  
**Guias completos relacionados:**
- [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)
- [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](./GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md)
- [GUIA_VARIABLE_GROUP_CI_VARS.md](../../../ci-cd/azure-devops/GUIA_VARIABLE_GROUP_CI_VARS.md)
- [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)

> **Regra de ouro:** o mesmo **Client ID** público (`<ID>.apps.googleusercontent.com`) deve estar configurado simultaneamente no **Build do Frontend** e no **App Service da API Backend**. **Não** é necessário nem recomendado copiar *Client Secret* para lugar nenhum (o fluxo usa apenas `id_token` validado via JWKS).

---

## 1. Google Cloud Console (`console.cloud.google.com`)

Menu principal: **APIs & Services → Google Auth Platform** *(ou Credenciais / Tela de consentimento OAuth)*.

### 1.1 Branding, Audience e Data Access

| Aba | O que configurar | Valor / Regra |
| :--- | :--- | :--- |
| **Branding** | Nome, e-mail de suporte, links e domínios autorizados | Nome do app (`Kink Consent Manager`), domínio autorizado `kinkconsentmanager.com` (+ política de privacidade e termos) |
| **Audience** | Tipo de público e status | **External**. Durante testes mantenha em **Testing** com os e-mails em **Test users**; para liberar a todos, clique em **Publish app** |
| **Data Access** | Escopos | **Não adicione escopos** e **não habilite APIs** (Gmail, Drive, People etc.). O login usa apenas os escopos básicos (`openid`) |

### 1.2 OAuth 2.0 Client ID (Aplicativo Web)

Menu: **Google Auth Platform → Clients → Create client** (ou edite o client existente de cada ambiente).

- **Application type:** `Web application`
- **Client secret:** mostrado pelo Google, mas **não utilizado** — não armazene nem copie para pipelines ou App Service.

#### A) Authorized JavaScript origins *(Origens exatas, SEM barra `/` no final e SEM caminho)*

| Ambiente | URIs para cadastrar |
| :--- | :--- |
| **Produção (Domínio principal)** | `https://kinkconsentmanager.com` |
| **Produção (`www`)** | `https://www.kinkconsentmanager.com` |
| **Produção (Azure Static Web Apps)** | `https://witty-stone-02b80c910.6.azurestaticapps.net` |
| **Produção (App Service UI — se usado)** | `https://kinkconsentmanagerapp.azurewebsites.net` |
| **Desenvolvimento local (Client ID de Dev)** | `http://localhost:4200` **e** `http://localhost` *(ambas obrigatórias)* |
| **Container local nginx (opcional)** | `http://localhost:8080` *(ou a porta configurada)* |

#### B) Authorized redirect URIs *(Obrigatórias para o modo padrão na mesma aba `ux_mode: 'redirect'`)*

> Apontam sempre para o endpoint **de callback da API Backend**, e **não** para `/signin` no Frontend.

| Ambiente | URIs de redirecionamento autorizados |
| :--- | :--- |
| **Produção (Azure App Service API — `westus2`)** | `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/api/v1/auth/external/google/callback` |
| **Produção (Azure App Service API — `brazilsouth`, se aplicável)** | `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.brazilsouth-01.azurewebsites.net/api/v1/auth/external/google/callback` |
| **Produção (Domínio customizado da API, se houver)** | `https://<dominio-da-api>/api/v1/auth/external/google/callback` |
| **Desenvolvimento local (Client ID de Dev)** | `https://localhost:64589/api/v1/auth/external/google/callback` |

> **Propagação:** após clicar em **Save**, alterações no Google Cloud Console podem levar **de 5 minutos a algumas horas** para propagar.

---

## 2. Build / CI-CD do Frontend (Angular)

O Angular embute a configuração no bundle **em tempo de build** via `frontend/scripts/environment-build-orchestrator.js` (executado por `npm run build:prod`). Apenas variáveis **públicas** existem aqui:

| Variável | Valor | Tipo | Obrigatória | Efeito |
| :--- | :--- | :--- | :--- | :--- |
| `KCM_GOOGLE_ENABLED` | `true` *(padrão: `false`)* | Variable (pública) | **Sim** (para exibir) | Liga explicitamente o botão e o fluxo Google na UI |
| `KCM_GOOGLE_CLIENT_ID` | `<ID>.apps.googleusercontent.com` | Variable (pública) | **Sim** (para exibir) | Client ID OAuth Web. Se vazio ou `KCM_GOOGLE_ENABLED=false`, o botão fica oculto |

### Onde cadastrar conforme o pipeline / ambiente

- **GitHub Actions** (`.github/workflows/azure-static-web-apps-witty-stone-02b80c910.yml` e `kinkconsentmanager-ci-cd.yml`):
  - **GitHub → Settings → Secrets and variables → Actions → Variables**:
    - `KCM_GOOGLE_ENABLED` = `true`
    - `KCM_GOOGLE_CLIENT_ID` = `<client-id-prod>.apps.googleusercontent.com`
- **Azure DevOps** (`ci-cd/azure-devops/azure-pipelines.yml` + Variable Group `kinkconsentmanager-ci-vars`):
  - **Pipelines → Library → `kinkconsentmanager-ci-vars`**:
    - `kcmGoogleEnabled` = `true`
    - `kcmGoogleClientId` = `<client-id-prod>.apps.googleusercontent.com` *(não marcar como Secret)*
- **Docker / Build manual:**
  - `docker build --build-arg KCM_GOOGLE_ENABLED=true --build-arg KCM_GOOGLE_CLIENT_ID="<ID>.apps.googleusercontent.com" ...`
- **Desenvolvimento local** (`frontend/src/environments/environment.ts`):
  ```ts
  externalIdentity: {
    google: {
      enabled: true,
      clientId: '<client-id-dev>.apps.googleusercontent.com',
    },
  },
  ```

---

## 3. Azure App Service (Backend API — `kinkconsentmanagerappapi`)

Menu no Portal do Azure: **App Service `kinkconsentmanagerappapi` → Settings → Environment variables → App settings**.  
*(A sintaxe com duplo sublinhado `__` funciona tanto em **Windows** quanto em **Linux/Container**.)*

### 3.1 Variáveis obrigatórias para o login Google

| App setting | Valor recomendado em Produção | Obrigatória | Motivo |
| :--- | :--- | :--- | :--- |
| `Authentication__ExternalIdentity__Providers__Google__Enabled` | `true` | **Sim** | Habilita os endpoints externos (padrão `false` retorna `404`) |
| `Authentication__ExternalIdentity__Providers__Google__ClientIds__0` | `<client-id-prod>.apps.googleusercontent.com` | **Sim** | Validado na claim `aud`; **deve coincidir** com `KCM_GOOGLE_CLIENT_ID` do Frontend |
| `ApplicationUrls__FrontendPublicBaseUrl` | `https://kinkconsentmanager.com` | **Sim** | **Crítica para o modo redirect:** destino para onde o callback redireciona após autenticar (`https://kinkconsentmanager.com/signin#ext_code=...`) e base dos links de e-mail *(sem barra final)* |
| `Cors__AllowedOrigins__0` | `https://kinkconsentmanager.com` | **Sim** | Libera `POST /api/v1/auth/external/exchange` e `POST /api/v1/auth/external/google` a partir do domínio principal |
| `Cors__AllowedOrigins__1` | `https://www.kinkconsentmanager.com` | Recomendada | Libera acesso pelo subdomínio `www` |
| `Cors__AllowedOrigins__2` | `https://witty-stone-02b80c910.6.azurestaticapps.net` | Recomendada | Libera acesso direto pelo hostname padrão da Static Web App |

### 3.2 Variáveis opcionais / proxy (ajustar apenas se necessário)

| App setting | Padrão | Quando alterar |
| :--- | :--- | :--- |
| `RateLimiting__ExternalAuth__Enabled` | `true` | Manter `true` em produção |
| `RateLimiting__ExternalAuth__PermitLimit` | `10` | Requisições por minuto por IP nos endpoints externos |
| `RateLimiting__ExternalAuth__WindowSeconds` | `60` | Janela em segundos do rate limiting |
| `ForwardedHeaders__KnownNetworks__0` / `KnownProxies__0` | *(vazio)* | Configurar se a API estiver atrás de Front Door / Application Gateway e clientes diferentes compartilharem o mesmo `429` |
| `Authentication__ExternalIdentity__Providers__Google__ClockSkew` | `00:02:00` | Tolerância de relógio na validação do JWT |
| `Authentication__ExternalIdentity__Providers__Google__MaxTokenLength` | `4096` | Tamanho máximo do `idToken` |

### 3.3 Comando rápido via Azure CLI (`az webapp config appsettings set`)

```bash
az webapp config appsettings set \
  --resource-group "<SEU_RESOURCE_GROUP>" \
  --name "kinkconsentmanagerappapi" \
  --settings \
    Authentication__ExternalIdentity__Providers__Google__Enabled="true" \
    Authentication__ExternalIdentity__Providers__Google__ClientIds__0="<CLIENT_ID_PROD>.apps.googleusercontent.com" \
    ApplicationUrls__FrontendPublicBaseUrl="https://kinkconsentmanager.com" \
    Cors__AllowedOrigins__0="https://kinkconsentmanager.com" \
    Cors__AllowedOrigins__1="https://www.kinkconsentmanager.com" \
    Cors__AllowedOrigins__2="https://witty-stone-02b80c910.6.azurestaticapps.net"
```

### 3.4 Desenvolvimento local (Backend `user-secrets`)

```powershell
dotnet user-secrets set "Authentication:ExternalIdentity:Providers:Google:Enabled" "true" --project backend/APIs/KinkConsentManager.API
dotnet user-secrets set "Authentication:ExternalIdentity:Providers:Google:ClientIds:0" "<CLIENT_ID_DEV>.apps.googleusercontent.com" --project backend/APIs/KinkConsentManager.API
dotnet user-secrets set "ApplicationUrls:FrontendPublicBaseUrl" "http://localhost:4200" --project backend/APIs/KinkConsentManager.API
```

### 3.5 Requisito de rede do App Service
- O App Service precisa de **saída HTTPS** liberada para:
  - `https://accounts.google.com/.well-known/openid-configuration`
  - `https://www.googleapis.com/oauth2/v3/certs`
- Sem acesso de saída a esses endpoints, o login retorna `503 Service Unavailable`.

---

## 4. Ordem de Ativação, Validação Rápida e Rollback

### 4.1 Ordem recomendada
1. Configurar **Origens JavaScript** e **Authorized redirect URIs** no Google Cloud Console (§1.2) e clicar em **Save**.
2. Configurar as variáveis no **Azure App Service `kinkconsentmanagerappapi`** (§3.1) e reiniciar o App Service.
3. Configurar `KCM_GOOGLE_ENABLED=true` e `KCM_GOOGLE_CLIENT_ID` no **GitHub Variables** / **Azure DevOps** (§2) e disparar novo build/deploy do Frontend.
4. Aguardar ~5 minutos para propagação do Google e validar com `Ctrl + F5`.

### 4.2 Validação rápida (Smoke Test)
- **Endpoint da API ativo** *(deve retornar `401`, e não `404`)*:
  ```powershell
  Invoke-RestMethod -Method Post `
    -Uri "https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/api/v1/auth/external/google" `
    -ContentType "application/json" -Body '{"idToken":"invalido"}'
  ```
- **Fluxo completo na UI (`https://kinkconsentmanager.com/signin`):**
  1. Clicar em **Fazer Login com o Google** (modo padrão **Mesma aba**) → autenticar no Google → verificar redirecionamento para `/signin`, troca automática para `/dashboard` e geração do login no formato `name_<unix-timestamp>` (ex.: `name_1796661747`).
  2. Testar a seta ao lado do botão do Google → selecionar **Janela popup** e validar o login em popup também.

### 4.3 Rollback imediato
- **Desligar validação no Backend (imediato, sem rebuild):** defina `Authentication__ExternalIdentity__Providers__Google__Enabled="false"` no App Service e reinicie.
- **Esconder o botão na UI:** defina `KCM_GOOGLE_ENABLED="false"` nas variáveis do pipeline e republique o Frontend.
