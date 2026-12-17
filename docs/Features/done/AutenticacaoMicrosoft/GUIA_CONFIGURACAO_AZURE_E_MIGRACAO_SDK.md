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
- **Produção:** `https://api.kinkconsentmanager.com/signin-microsoft`
- **Produção, host antigo (enquanto o App Service existir):** `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/signin-microsoft`
- **Desenvolvimento local:** `https://localhost:64589/signin-microsoft`
- O Entra ID compara a URI inteira. `http://api.kinkconsentmanager.com/signin-microsoft` não vale no lugar da URI HTTPS.

### Saída HTTPS do App Service
O backend precisa de conectividade HTTPS de saída para:
- `https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration`
- `https://login.microsoftonline.com/common/discovery/v2.0/keys`
- `https://login.microsoftonline.com/common/oauth2/v2.0/token`

### Proxy Reverso & Cookies
- `UseForwardedHeaders` já está ativo no pipeline do SDK (`UseSdkNetworkAndCrossCutting()`) para `X-Forwarded-Proto` e `X-Forwarded-For`. O `OpenIdConnectHandler` monta o `redirect_uri` com o esquema que a API enxerga.
- No App Service, o proxy da plataforma costuma ser aceito pelo host. No **Container Apps**, em `Production`, cadastre `ForwardedHeaders__KnownNetworks__0` = `100.64.0.0/10`. Sem isso o ingress entrega HTTP, o `redirect_uri` sai `http://` e o Entra ID responde `invalid_request`. Passo no portal: [PASSO_A_PASSO](../../ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md), seção 5.2.1.
- Com Cloudflare na frente de `api.kinkconsentmanager.com`, o SSL fica em **Full** ou **Full (strict)**.
- Os cookies `CorrelationCookie`, `NonceCookie` e `External.Microsoft` usam `SecurePolicy = CookieSecurePolicy.Always`.

---

## 3. O que foi adicionado ao `SmartCoreHub.Core.SDK`

Destino: `C:\git\SmartCoreHub\backend\Core\SmartCoreHub.Core.SDK` (TFMs `net8.0` e `net10.0`).

| Tipo | Namespace no SDK | Papel |
| :--- | :--- | :--- |
| `MicrosoftOidcDefaults` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | `Authority`, `MetadataAddress`, `Apply`, `ValidateCommonIssuer` (`iss == https://login.microsoftonline.com/{tid}/v2.0`) |
| `MicrosoftIdTokenAdapter` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | Adapter OIDC Zero-PII herdando `OidcIdTokenAdapterBase` |
| `ExternalIdentityBuilder.AddMicrosoft(...)` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | Registro fluente no DI |
| `MicrosoftOidcAuthenticationOptions` | `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity` | Options da seção `Authentication:Microsoft` (`Enabled`, `ClientId`, `ClientSecret`, `CallbackPath`, `CookieName`, `IsConfigured`) |
| `MicrosoftOidcAuthenticationExtensions` | `SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions` | `AddSmartCoreHubJwtAuthentication` e `AddSmartCoreHubMicrosoftOidc` (somente `net10.0`) |
| `ExternalAuthRateLimitOptions` & `ExternalAuthRateLimitingExtensions` | `...Domain.Security.ExternalIdentity` / `...Service.API.DI.Security.Extensions` | Policy `"external-auth"` (`AddSmartCoreHubExternalAuthRateLimiting`) |
| `IExternalRedirectCodeStore<TSession>` & `InMemoryExternalRedirectCodeStore<TSession>` | `...Domain.Security.ExternalIdentity` / `...Infrastructure.Security.ExternalIdentity` | Store de códigos descartáveis `#ext_code` (TTL 60s, uso único) |
| `GeneratedLoginFactory` & `ExternalAuthRedirectHelper` & `GoogleOidcDefaults.ValidateRedirectCsrfToken` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | Geração monotônica de logins (`name_<ts>`), validação `g_csrf_token` e redirects `#ext_code`/`#ext_error` |
| `ExternalLoginRequestDto`, `ExternalRedirectExchangeRequestDto`, `ExternalProvidersResponseDto` | `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity` | Contratos puros de entrada, troca de código e listagem de provedores |

---

## 4. Migração da Bridge Local (`KCMEXT002` e `KCMEXT003`) para o SDK

**Status `KCMEXT002`:** ✅ Concluída em `SmartCoreHub.Core.SDK` **`20261207.2209.0`**.

**Status `KCMEXT003`:** ✅ Concluída em `SmartCoreHub.Core.SDK` **`20261207.2357.0`**:
1. [x] Versão de `SmartCoreHub.Core.SDK` atualizada para `20261207.2357.0` em `backend/Directory.Packages.props`.
2. [x] `AuthenticationExtensions.cs` migrado para `AddSmartCoreHubJwtAuthentication(...)` (JWT + Microsoft OIDC Zero-PII).
3. [x] `WebApplicationBuilderServicesConfigure.cs` migrado para `AddSmartCoreHubExternalAuthRateLimiting` e `IExternalRedirectCodeStore<ExternalLoginResponseDto>` / `InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>`.
4. [x] `AuthController.cs` e `ExternalAuthenticationService.cs` migrados para `GoogleOidcDefaults.ValidateRedirectCsrfToken`, `ExternalAuthRedirectHelper`, `GeneratedLoginFactory` e DTOs do SDK.
5. [x] Removidos todos os 9 arquivos temporários locais e removido `KCMEXT003` de `backend/Directory.Build.props`.
