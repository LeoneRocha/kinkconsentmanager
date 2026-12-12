# Guia Rápido de Configuração — Microsoft Entra ID, Build Frontend e Azure App Service

**Projeto:** KinkConsentManager  
**Objetivo:** Passo a passo operacional enxuto para criar o App Registration no Microsoft Entra ID, ativar o botão no build do frontend e preencher as chaves no `appsettings.Development.json` e no Azure App Service.

---

## 1. Microsoft Entra ID (`portal.azure.com` → Microsoft Entra ID → App registrations)

1. Clique em **New registration**:
   - **Name:** `Kink Consent Manager` (ou `Kink Consent Manager Dev` para local)
   - **Supported account types:** **Accounts in any organizational directory (Any Microsoft Entra ID tenant - Multitenant) and personal Microsoft accounts (e.g. Skype, Xbox)** *(obrigatório para usar `common/v2.0`)*
   - **Redirect URI (Web):**
     - **Produção:** `https://api.kinkconsentmanager.com/signin-microsoft`
     - **Produção, host antigo da API (enquanto existir):** `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/signin-microsoft`
     - **Desenvolvimento local:** `https://localhost:64589/signin-microsoft`
   - A URI precisa ser **HTTPS** e igual à que a API envia. Se o challenge mandar `http://api.kinkconsentmanager.com/signin-microsoft`, o Entra ID recusa. No Container App isso se corrige com `ForwardedHeaders__KnownNetworks__0` = `100.64.0.0/10` ([passo 5.2.1](../../ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md)).
2. Copie **Application (client) ID** na tela **Overview**.
3. Vá em **Certificates & secrets → Client secrets → New client secret**:
   - Copie imediatamente o **Value** do segredo (não o *Secret ID*).
4. Vá em **API permissions**:
   - **Não adicione** `User.Read`, `email` ou `profile`. O app solicita exclusivamente `openid` em runtime e nunca chama o Microsoft Graph.
5. *(Opcional)* Em **Authentication → Implicit grant and hybrid flows**, mantenha tudo desmarcado (o fluxo usa Authorization Code + PKCE).

---

## 2. Chaves no `appsettings.Development.json` (Local)

Arquivo: `backend/APIs/KinkConsentManager.API/appsettings.Development.json`

```json
  "Authentication": {
    "Microsoft": {
      "Enabled": true,
      "ClientId": "<APPLICATION_CLIENT_ID>",
      "ClientSecret": "<CLIENT_SECRET_VALUE>",
      "CallbackPath": "/signin-microsoft"
    },
    "ExternalIdentity": {
      "Providers": {
        "Google": {
          "Enabled": false,
          "ClientIds": []
        },
        "Microsoft": {
          "Enabled": true,
          "ClientIds": [ "<APPLICATION_CLIENT_ID>" ]
        }
      }
    }
  }
```

> Use `dotnet user-secrets` sempre que possível em desenvolvimento local para evitar gravar `ClientSecret` em arquivo versionado.

---

## 3. Build / CI-CD do Frontend (Angular)

O frontend **não** recebe `ClientSecret` nem `ClientId` da Microsoft — apenas a flag pública de exibição do botão:

| Variável | Valor | Onde configurar |
| :--- | :--- | :--- |
| `KCM_MICROSOFT_ENABLED` | `true` *(padrão `false`)* | **GitHub → Settings → Secrets and variables → Actions → Variables** |
| **Desenvolvimento local** | `microsoft: { enabled: true }` | `frontend/src/environments/environment.ts` |

---

## 4. Variáveis de Ambiente no Azure App Service (Produção)

Menu: **App Service (`kinkconsentmanagerappapi`) → Settings → Environment variables → App settings**

| App setting | Valor | Obrigatória |
| :--- | :--- | :---: |
| `Authentication__Microsoft__Enabled` | `true` | Sim |
| `Authentication__Microsoft__ClientId` | `<APPLICATION_CLIENT_ID>` | Sim |
| `Authentication__Microsoft__ClientSecret` | `<CLIENT_SECRET_VALUE>` | Sim |
| `Authentication__Microsoft__CallbackPath` | `/signin-microsoft` | Não (default) |
| `ApplicationUrls__FrontendPublicBaseUrl` | `https://kinkconsentmanager.com` *(sem barra final)* | Sim |
| `Cors__AllowedOrigins__0` .. `N` | Origens do frontend em produção | Sim |

> **Comportamento seguro:** se `Authentication__Microsoft__ClientId` ou `Authentication__Microsoft__ClientSecret` estiverem vazios, a API inicializa normalmente com o provedor Microsoft desabilitado.
