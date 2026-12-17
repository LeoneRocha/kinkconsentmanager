# Plano de Implementação Backend — Autenticação Externa (Microsoft)

**Projeto:** KinkConsentManager  
**Documento:** Plano Backend (.NET 10 / `Microsoft.AspNetCore.Authentication.OpenIdConnect` / `SmartCoreHub.Core.SDK`)  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  
**Status:** ✅ Implementado e validado com `dotnet test`  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
- [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](./GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md)

---

## 1. Diretrizes de Implementação

1. **Não usar `AddMicrosoftAccount` legado** (que depende do escopo `User.Read` do Microsoft Graph). Utilizar exclusivamente `Microsoft.AspNetCore.Authentication.OpenIdConnect` (`10.0.15`).
2. **Privacidade estrita:** limpar `options.Scope` e adicionar somente `"openid"`; definir `GetClaimsFromUserInfoEndpoint = false`, `SaveTokens = false` e descartar quaisquer claims além de `sub` em `OnTokenValidated`.
3. **Compatibilidade `common/v2.0` + PKCE:** `ResponseType = OpenIdConnectResponseType.Code`, `UsePkce = true`, `PushedAuthorizationBehavior = PushedAuthorizationBehavior.Disable`, `CallbackPath = "/signin-microsoft"`.
4. **Validação segura de `iss`:** `ValidateIssuer = true` com `IssuerValidator = MicrosoftOidcDefaults.ValidateCommonIssuer` verificando `iss == $"https://login.microsoftonline.com/{tid}/v2.0"`.
5. **Startup resiliente sem credenciais:** ler `Authentication:Microsoft:ClientId` e `Authentication:Microsoft:ClientSecret` de `IConfiguration`; se ausentes ou `Enabled == false`, não registrar o scheme `"Microsoft"` e iniciar a API normalmente.
6. **Proxy reverso e cookies seguros:** manter `UseForwardedHeaders` (via `UseSdkNetworkAndCrossCutting()`) e configurar cookies de correlação/nonce/temporário com `SecurePolicy = CookieSecurePolicy.Always`.

---

## 2. Arquivos Criados e Alterados no Backend e SDK

### 2.1 `SmartCoreHub.Core.SDK` (`C:\git\SmartCoreHub\backend\Core\`)

| Arquivo | Ação | Descrição |
| :--- | :--- | :--- |
| `SmartCoreHub.Core.SDK/Domain/Security/ExternalIdentity/ExternalIdentityProvider.cs` | Alterado | Atualiza XML doc de `Microsoft = 2` para Microsoft Entra ID / contas pessoais e organizacionais (`common/v2.0`). |
| `SmartCoreHub.Core.SDK/Infrastructure/Security/ExternalIdentity/MicrosoftOidcDefaults.cs` | Criado | `Authority`, `MetadataAddress`, `Apply`, `ValidateCommonIssuer` e `CreateIssuerValidator`. |
| `SmartCoreHub.Core.SDK/Infrastructure/Security/ExternalIdentity/MicrosoftIdTokenAdapter.cs` | Criado | Adapter OIDC herdando `OidcIdTokenAdapterBase` com validação de issuer por `tid`. |
| `SmartCoreHub.Core.SDK/Infrastructure/Security/ExternalIdentity/ExternalIdentityBuilder.cs` | Alterado | Adiciona `.AddMicrosoft(Action<OidcProviderOptions>? configure = null)`. |
| `SmartCoreHub.Core.SDK.Tests/Security/ExternalIdentity/MicrosoftIdTokenAdapterTests.cs` | Criado | Testes de conta pessoal (MSA), organizacional, `tid` inválido/ausente, mismatch `iss`/`tid`, audiência, expiração e desabilitado. |
| `SmartCoreHub.Core.SDK.Tests/Security/ExternalIdentity/ExternalIdentityModuleTests.cs` | Alterado | Teste de DI para `AddMicrosoft()`. |

### 2.2 `KinkConsentManager` (`c:\git\kinkconsentmanager\backend\`)

| Arquivo | Ação | Descrição |
| :--- | :--- | :--- |
| `Directory.Packages.props` | Alterado | Adiciona `Microsoft.AspNetCore.Authentication.OpenIdConnect` versão `10.0.15`. |
| `Core/KinkConsentManager.Core/KinkConsentManager.Core.csproj` | Alterado | Referencia `Microsoft.AspNetCore.Authentication.OpenIdConnect`. |
| `Directory.Build.props` | Alterado | Adiciona `KCMEXT002` em `WarningsNotAsErrors` para a bridge local até publicação do SDK. |
| `Core/.../Domain/Options/MicrosoftOidcAuthenticationOptions.cs` | Criado | Options da seção `Authentication:Microsoft` (`Enabled`, `ClientId`, `ClientSecret`, `CallbackPath`, `IsConfigured`). |
| `Core/.../Domain/DTOs/Authentication/ExternalProvidersResponseDto.cs` | Criado | DTO de resposta para `GET /api/v1/auth/external/providers`. |
| `Core/.../Infrastructure/Security/ExternalIdentity/MicrosoftOidcDefaults.cs` | Criado | Defaults e `ValidateCommonIssuer` reutilizados tanto no OIDC middleware quanto no `MicrosoftIdTokenAdapter`. |
| `Core/.../Infrastructure/Security/ExternalIdentity/MicrosoftIdTokenAdapter.cs` | Criado | Bridge local `[Obsolete(..., DiagnosticId = "KCMEXT002")]` até release do SDK. |
| `Core/.../Domain/Interfaces/Services/IExternalAuthenticationService.cs` | Alterado | Adiciona `LoginWithValidatedPrincipalAsync(...)`. |
| `Core/.../Service/Services/ExternalAuthenticationService.cs` | Alterado | Implementa `LoginWithValidatedPrincipalAsync` compartilhando `CompleteSignInAsync` (criação/reuso por `(Provider, Subject)`). |
| `Core/.../Service/Cqrs/Authentication/Commands/ExternalPrincipalLoginCommand.cs` | Criado | Command + handler CQRS para login com principal já validado pelo middleware OIDC. |
| `Core/.../Service/API/DI/AuthenticationExtensions.cs` | Alterado | Registra `External.Microsoft` cookie + `OpenIdConnect` scheme `"Microsoft"` quando `IsConfigured` é verdadeiro. |
| `Core/.../Service/API/DI/WebApplicationBuilderServicesConfigure.cs` | Alterado | Registra `MicrosoftIdTokenAdapter` e sincroniza `Authentication:Microsoft:ClientId` para `ExternalIdentityOptions` quando configurado. |
| `APIs/KinkConsentManager.API/Controllers/V1/AuthController.cs` | Alterado | Adiciona `GET external/providers`, `GET external/{provider}/challenge` e `GET external/{provider}/complete`. |
| `APIs/KinkConsentManager.API/appsettings.json` e `appsettings.Development.json` | Alterado | Adiciona `Authentication:Microsoft` e `Authentication:ExternalIdentity:Providers:Microsoft`. |
| `Core.Tests/.../MicrosoftIdTokenAdapterTests.cs`, `ExternalAuthenticationServicesTests.cs`, `API.Tests/.../AuthControllerTests.cs`, `FakeMicrosoftIdentityAdapter.cs`, `CustomWebApplicationFactory.cs`, `ExternalAuthApiIntegrationTests.cs` | Criado/Alterado | Cobertura unitária e de integração para Microsoft OIDC, startup sem credenciais, listing e criação/reuso de conta. |

---

## 3. Chaves de Configuração

### `appsettings.Development.json`
```json
"Authentication": {
  "Microsoft": {
    "Enabled": false,
    "ClientId": "",
    "ClientSecret": "",
    "CallbackPath": "/signin-microsoft"
  },
  "ExternalIdentity": {
    "Providers": {
      "Google": {
        "Enabled": false,
        "ClientIds": []
      },
      "Microsoft": {
        "Enabled": false,
        "ClientIds": []
      }
    }
  }
}
```

### Variáveis de Ambiente em Produção (Azure App Service)
- `Authentication__Microsoft__Enabled=true`
- `Authentication__Microsoft__ClientId=<Application (client) ID>`
- `Authentication__Microsoft__ClientSecret=<Client Secret Value>`
- `Authentication__Microsoft__CallbackPath=/signin-microsoft` *(opcional; padrão `/signin-microsoft`)*
