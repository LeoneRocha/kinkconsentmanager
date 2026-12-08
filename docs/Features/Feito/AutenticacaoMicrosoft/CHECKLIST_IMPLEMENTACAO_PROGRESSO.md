# Checklist de Implementação e Progresso — Autenticação Externa (Microsoft)

**Projeto:** KinkConsentManager  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  
**Status Geral:** ✅ Código SDK (`20261207.2209.0`), Backend e Frontend concluídos, migrados e testados — pendente apenas configuração operacional no Microsoft Entra ID e variáveis de produção

---

## 1. Painel de Progresso

| Trilha | Escopo | Status |
| :--- | :--- | :---: |
| **MS-SDK — `SmartCoreHub.Core.SDK`** | `MicrosoftOidcDefaults`, `MicrosoftIdTokenAdapter`, `AddMicrosoft()`, testes xUnit e build multi-TFM | ✅ Concluído |
| **MS-BE — Backend .NET 10** | Scheme `"Microsoft"` OIDC (`common/v2.0`, `scope=openid`, PKCE, `PushedAuthorizationBehavior.Disable`, `IssuerValidator` por `tid`, cookies `SecurePolicy.Always`), endpoints `providers`/`challenge`/`complete`, migração para `SmartCoreHub.Core.SDK` `20261207.2209.0`, testes NUnit | ✅ Concluído |
| **MS-FE — Frontend Angular 22** | `MicrosoftIdentityClient` (4 quadrados + "Continuar com Microsoft"), `withMicrosoft()`, layout lado a lado, i18n sem Apple, rotas `/privacidade` e `/termos`, build/CI-CD | ✅ Concluído |
| **MS-DOCS — Documentação** | 6 documentos gerados em `docs/Features/AutenticacaoMicrosoft/` | ✅ Concluído |
| **MS-OPS — Entra ID & Deploy** | App Registration no Entra ID + App Settings no App Service + variável `KCM_MICROSOFT_ENABLED` na SWA | ⬜ Pendente operacional |

---

## 2. Checklist Detalhado

### MS-SDK — `SmartCoreHub.Core.SDK`
- [x] Atualizar XML summary de `ExternalIdentityProvider.Microsoft = 2`
- [x] Criar `MicrosoftOidcDefaults` (`Authority`, `MetadataAddress`, `Apply`, `ValidateCommonIssuer`, `CreateIssuerValidator`)
- [x] Criar `MicrosoftIdTokenAdapter` (`ValidateIssuer = true`, `IssuerValidator`)
- [x] Adicionar `.AddMicrosoft(...)` em `ExternalIdentityBuilder`
- [x] Criar `MicrosoftIdTokenAdapterTests` e atualizar `ExternalIdentityModuleTests` (86/86 testes aprovados)
- [x] Validar build multi-TFM (`net10.0`, `net8.0`, `net48`, `netstandard2.0`, `netstandard2.1`, `net6.0`)

### MS-BE — Backend .NET 10
- [x] Adicionar `Microsoft.AspNetCore.Authentication.OpenIdConnect` `10.0.15` em `Directory.Packages.props` e `KinkConsentManager.Core.csproj`
- [x] Criar `MicrosoftOidcAuthenticationOptions` (`Authentication:Microsoft`)
- [x] Configurar scheme `"Microsoft"` em `AuthenticationExtensions` apenas quando `ClientId` e `ClientSecret` estiverem preenchidos e `Enabled != false`
- [x] Garantir `scope = "openid"` exclusivo, `GetClaimsFromUserInfoEndpoint = false`, `SaveTokens = false`, `UsePkce = true`, `PushedAuthorizationBehavior = Disable`, `CallbackPath = "/signin-microsoft"`, `ValidateIssuer = true` + `ValidateCommonIssuer`
- [x] Garantir `SecurePolicy = CookieSecurePolicy.Always` nos cookies `CorrelationCookie`, `NonceCookie` e `External.Microsoft`
- [x] Expor `GET /api/v1/auth/external/providers`, `GET /api/v1/auth/external/{provider}/challenge` e `GET /api/v1/auth/external/{provider}/complete` reutilizando `#ext_code` / `/api/v1/auth/external/exchange`
- [x] Atualizar `appsettings.json` e `appsettings.Development.json`
- [x] Executar testes NUnit (`Core.Tests` 441/441 + `API.Tests` 86/86)

### MS-FE — Frontend Angular 22
- [x] Adicionar `externalIdentity.microsoft.enabled` em `environment.ts` e `environment.prod.ts`
- [x] Atualizar `scripts/external-identity-config-updater.js` para ler `KCM_MICROSOFT_ENABLED`
- [x] Criar `MicrosoftIdentityClient` com ícone oficial de 4 quadrados e texto `"Continuar com Microsoft"` (sem `innerHTML`)
- [x] Registrar `withMicrosoft()` em `app.config.ts`
- [x] Exibir botões Google e Microsoft lado a lado em `auth-external-section` e manter dropdown de modo apenas para Google
- [x] Atualizar `authExternalPrivacyNotice` (Google e Microsoft, sem Apple) em `pt-BR`, `en-US` e `es-ES`
- [x] Adicionar rotas `/privacidade` e `/termos` em `app.routes.ts`
- [x] Atualizar `Dockerfile` e workflows GitHub Actions com `KCM_MICROSOFT_ENABLED`

### MS-OPS — Entra ID & Deploy (Operacional)
- [ ] Registrar App no Microsoft Entra ID (`Accounts in any organizational directory and personal Microsoft accounts`)
- [ ] Cadastrar Redirect URIs `https://<api-host>/signin-microsoft` e `https://localhost:64589/signin-microsoft`
- [ ] Configurar `Authentication__Microsoft__Enabled=true`, `ClientId` e `ClientSecret` no App Service
- [ ] Configurar variável `KCM_MICROSOFT_ENABLED=true` no GitHub Actions (Static Web App)
- [x] Publicar pacote `SmartCoreHub.Core.SDK` (`20261207.2209.0`) e migrar bridge `KCMEXT002` para `.AddMicrosoft()`
