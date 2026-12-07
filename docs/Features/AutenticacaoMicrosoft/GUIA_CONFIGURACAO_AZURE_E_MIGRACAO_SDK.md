# Guia de Configuração Azure e Migração para o SmartCoreHub.Core.SDK — Autenticação Microsoft

**Projeto:** KinkConsentManager  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  

---

## 1. Visão Geral do Deploy

| Camada | Onde configurar | Variáveis / Ajustes |
| :--- | :--- | :--- |
| **Microsoft Entra ID** | Portal Azure → *App registrations* | `Supported account types`: contas organizacionais + contas pessoais Microsoft; Redirect URI Web `<api>/signin-microsoft`; zero permissões Graph além do login básico |
| **Frontend (Azure Static Web App)** | GitHub Actions Variables (`npm run build:prod`) | `KCM_MICROSOFT_ENABLED=true` (não há secret nem Client ID no frontend) |
| **Backend (Azure App Service)** | *Environment variables → App settings* | `Authentication__Microsoft__Enabled`, `Authentication__Microsoft__ClientId`, `Authentication__Microsoft__ClientSecret` |

---

## 2. Redirect URIs e Rede de Saída (Backend)

### Redirect URIs no Entra ID (tipo **Web**)
- **Produção:** `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/signin-microsoft` *(e domínio customizado da API, se configurado)*
- **Desenvolvimento local:** `https://localhost:64589/signin-microsoft`

### Saída HTTPS do App Service
O backend precisa de conectividade HTTPS de saída para:
- `https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration`
- `https://login.microsoftonline.com/common/discovery/v2.0/keys`
- `https://login.microsoftonline.com/common/oauth2/v2.0/token`

### Proxy Reverso & Cookies
- `UseForwardedHeaders` já está ativo no pipeline do SDK (`UseSdkNetworkAndCrossCutting()`) para `X-Forwarded-Proto` e `X-Forwarded-For`, garantindo que o `OpenIdConnectHandler` monte o `redirect_uri` com `https://` atrás do reverse proxy do Azure App Service.
- Os cookies `CorrelationCookie`, `NonceCookie` e `External.Microsoft` usam `SecurePolicy = CookieSecurePolicy.Always`.

---

## 3. O que foi adicionado ao `SmartCoreHub.Core.SDK`

Destino: `C:\git\SmartCoreHub\backend\Core\SmartCoreHub.Core.SDK` (TFMs `net8.0` e `net10.0`).

| Tipo | Namespace no SDK | Papel |
| :--- | :--- | :--- |
| `MicrosoftOidcDefaults` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | `Authority`, `MetadataAddress`, `Apply`, `ValidateCommonIssuer` (`iss == https://login.microsoftonline.com/{tid}/v2.0`) |
| `MicrosoftIdTokenAdapter` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | Adapter OIDC Zero-PII herdando `OidcIdTokenAdapterBase` |
| `ExternalIdentityBuilder.AddMicrosoft(...)` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | Registro fluente no DI |

---

## 4. Migração da Bridge Local (`KCMEXT002`) para o SDK

**Status:** ✅ Concluída em `SmartCoreHub.Core.SDK` **`20261207.2209.0`**.

Alterações aplicadas no `KinkConsentManager`:
1. [x] Versão de `SmartCoreHub.Core.SDK` atualizada para `20261207.2209.0` em `backend/Directory.Packages.props`.
2. [x] `WebApplicationBuilderServicesConfigure.cs` migrado para `AddSmartCoreHubExternalIdentity(...).AddGoogle().AddMicrosoft()`.
3. [x] `AuthenticationExtensions.cs` e `MicrosoftIdTokenAdapterTests.cs` usando `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` (`MicrosoftOidcDefaults.ValidateCommonIssuer` e `MicrosoftIdTokenAdapter`).
4. [x] Arquivos temporários `Core/KinkConsentManager.Core/Infrastructure/Security/ExternalIdentity/Microsoft*.cs` e `KCMEXT002` de `backend/Directory.Build.props` removidos.
5. [x] `dotnet build` sem `KCMEXT002` e `dotnet test` verdes.
