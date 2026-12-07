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
| `MicrosoftOidcAuthenticationOptions` | `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity` | Options da seção `Authentication:Microsoft` (`Enabled`, `ClientId`, `ClientSecret`, `CallbackPath`, `CookieName`, `IsConfigured`) |
| `MicrosoftOidcAuthenticationExtensions` | `SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions` | `AddSmartCoreHubJwtAuthentication` e `AddSmartCoreHubMicrosoftOidc` (somente `net10.0`) |
| `ExternalAuthRateLimitOptions` & `ExternalAuthRateLimitingExtensions` | `...Domain.Security.ExternalIdentity` / `...Service.API.DI.Security.Extensions` | Policy `"external-auth"` (`AddSmartCoreHubExternalAuthRateLimiting`) |
| `IExternalRedirectCodeStore<TSession>` & `InMemoryExternalRedirectCodeStore<TSession>` | `...Domain.Security.ExternalIdentity` / `...Infrastructure.Security.ExternalIdentity` | Store de códigos descartáveis `#ext_code` (TTL 60s, uso único) |
| `GeneratedLoginFactory` & `ExternalAuthRedirectHelper` & `GoogleOidcDefaults.ValidateRedirectCsrfToken` | `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` | Geração monotônica de logins (`name_<ts>`), validação `g_csrf_token` e redirects `#ext_code`/`#ext_error` |
| `ExternalLoginRequestDto`, `ExternalRedirectExchangeRequestDto`, `ExternalProvidersResponseDto` | `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity` | Contratos puros de entrada, troca de código e listagem de provedores |

---

## 4. Migração da Bridge Local (`KCMEXT002` concluída / `KCMEXT003` pendente de publicação NuGet)

**Status `KCMEXT002`:** ✅ Concluída em `SmartCoreHub.Core.SDK` **`20261207.2209.0`**.

**Status `KCMEXT003` (todos os itens Google + Microsoft OIDC acima):** já implementados no código-fonte de `SmartCoreHub.Core.SDK` e marcados com `[Obsolete(..., DiagnosticId = "KCMEXT003")]` no KCM; a troca ocorre assim que a próxima versão NuGet do SDK for publicada:
1. Atualizar a versão de `SmartCoreHub.Core.SDK` em `backend/Directory.Packages.props`.
2. Trocar os `using` e remover as cópias locais marcadas com `KCMEXT003`: `MicrosoftOidcAuthenticationOptions`, `ExternalAuthRateLimitOptions`, `RateLimitingExtensions` (`AddKcmRateLimiting` → `AddSmartCoreHubExternalAuthRateLimiting`), `IExternalRedirectCodeStore` / `InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>`, `GeneratedLoginFactory`, `ExternalLoginRequestDto`, `ExternalRedirectExchangeRequestDto`, `ExternalProvidersResponseDto`.
3. Em `AuthenticationExtensions.cs`, substituir a configuração local de JWT + Microsoft OIDC por `services.AddSmartCoreHubJwtAuthentication(configuration, ...)`.
4. Em `AuthController.cs`, usar `GoogleOidcDefaults.ValidateRedirectCsrfToken(...)` e `ExternalAuthRedirectHelper`.
5. Remover `KCMEXT003` de `backend/Directory.Build.props`.
