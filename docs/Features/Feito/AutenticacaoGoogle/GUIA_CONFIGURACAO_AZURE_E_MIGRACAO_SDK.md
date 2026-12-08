# Guia de Configuração Azure e Migração para o SmartCoreHub.Core.SDK — Autenticação Externa (Google)

**Projeto:** KinkConsentManager  
**Documento:** Configuração de deploy (Azure Static Web App + App Service do backend) e troca da cópia local pelo SmartCoreHub.Core.SDK  
**Versão:** 1.1  
**Data:** 7 de Dezembro de 2026  
**Status:** Workflows, Dockerfile e cabeçalhos ajustados no repositório — pendente criação da variável/secret e configuração do Google Cloud ([GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md))  
**Documentos Relacionados:**  
- [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Pré-requisito: Client ID do Google](#2-pré-requisito-client-id-do-google)
3. [Frontend — Azure Static Web App](#3-frontend--azure-static-web-app)
4. [Frontend — alternativas (Web App / Docker + nginx)](#4-frontend--alternativas-web-app--docker--nginx)
5. [Backend — Azure App Service](#5-backend--azure-app-service)
6. [Ordem de ativação, smoke tests e rollback](#6-ordem-de-ativação-smoke-tests-e-rollback)
7. [O que foi copiado para o SmartCoreHub.Core.SDK](#7-o-que-foi-copiado-para-o-smartcorehubcoresdk)
8. [Marcação `[Obsolete]` (KCMEXT001)](#8-marcação-obsolete-kcmext001)
9. [Passo a passo da troca para o SDK](#9-passo-a-passo-da-troca-para-o-sdk)
10. [Checklist final](#10-checklist-final)

---

## 1. Visão geral

O login com Google usa o fluxo **Google Identity Services (GIS) → `id_token` → backend valida via OIDC/JWKS**. Não existe *client secret* e nada de e-mail é persistido; o backend guarda apenas o `sub` em `UserKinkExternalLogins`.

| Camada | Onde configurar | O que muda |
| :--- | :--- | :--- |
| Google Cloud | Console → *Credentials* → OAuth Client (Web) | Origens JavaScript autorizadas (domínios do frontend) |
| Frontend (Static Web App) | **Build** (GitHub Actions) + `staticwebapp.config.json` | `KCM_GOOGLE_CLIENT_ID` embutido no bundle; cabeçalhos COOP/CSP |
| Backend (App Service) | *Environment variables* (App settings) | Habilitar provedor, `ClientIds`, CORS, rate limit, forwarded headers |

> **Ponto crítico:** o Client ID do frontend é resolvido **em tempo de build** (o Angular não lê variáveis de ambiente em runtime). As *Application settings* da Static Web App **não** chegam ao bundle — elas só valem para Functions gerenciadas.

---

## 2. Pré-requisito: Client ID do Google

Seguir [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md). Para o deploy Azure, garantir em **Authorized JavaScript origins** (sem barra final, sem path):

| Origem | Uso |
| :--- | :--- |
| `https://kinkconsentmanager.com` | Domínio customizado principal em produção |
| `https://www.kinkconsentmanager.com` | Subdomínio `www` em produção |
| `https://witty-stone-02b80c910.6.azurestaticapps.net` | Hostname padrão da Static Web App `kinkconsentmanagerui` (conferir o valor exato em *Static Web App → Overview → URL*) |
| `https://kinkconsentmanagerapp.azurewebsites.net` | Somente se o frontend também for publicado no Web App (seção 4) |
| `http://localhost:4200` e `http://localhost` | Desenvolvimento |

- Ambientes de *preview* de PR da Static Web App (`https://<nome>-<n>.<região>.azurestaticapps.net`) têm hostname próprio; o Google **não** aceita curinga. Ou se registra cada origem de preview, ou se aceita que o botão Google não funcione em previews.
- **Authorized redirect URIs** *(obrigatórias para o modo padrão na mesma aba `ux_mode: 'redirect'`)*:
  - **Produção:** `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/api/v1/auth/external/google/callback` *(ou o host ativo da API em Azure / domínio customizado)*
  - **Desenvolvimento local:** `https://localhost:64589/api/v1/auth/external/google/callback`
- O **mesmo** Client ID vai para o frontend (`KCM_GOOGLE_CLIENT_ID`) e para o backend (`...Google__ClientIds__0`). Ele é público; não é segredo.

---

## 3. Frontend — Azure Static Web App

Workflow: `.github/workflows/azure-static-web-apps-witty-stone-02b80c910.yml` (Oryx build com `app_location: ./frontend`).

### 3.1 Contexto do build

No workflow `.github/workflows/azure-static-web-apps-witty-stone-02b80c910.yml`, o orquestrador (`frontend/scripts/environment-build-orchestrator.js`) aplica os valores em `src/environments/environment.prod.ts` apenas quando executado com `--prod` (`npm run build:prod`); caso contrário, `fileReplacements` substitui `environment.ts` por `environment.prod.ts` deixando `clientId` vazio. O workflow já foi ajustado com `app_build_command: "npm run build:prod"` e `env.KCM_GOOGLE_CLIENT_ID: ${{ vars.KCM_GOOGLE_CLIENT_ID }}`.

### 3.2 Workflow configurado

```yaml
      - name: Build And Deploy
        id: builddeploy
        uses: Azure/static-web-apps-deploy@v1
        env:
          KCM_GOOGLE_ENABLED: ${{ vars.KCM_GOOGLE_ENABLED }}
          KCM_GOOGLE_CLIENT_ID: ${{ vars.KCM_GOOGLE_CLIENT_ID }}
          BUILD_ID: ${{ github.run_number }}
          # Opcional (telemetria; hoje também não chega ao bundle):
          # APPLICATIONINSIGHTS_CONNECTION_STRING: ${{ secrets.APPLICATIONINSIGHTS_CONNECTION_STRING }}
        with:
          azure_static_web_apps_api_token: ${{ secrets.AZURE_STATIC_WEB_APPS_API_TOKEN_WITTY_STONE_02B80C910 }}
          repo_token: ${{ secrets.GITHUB_TOKEN }}
          action: "upload"
          app_location: "./frontend"
          app_build_command: "npm run build:prod"
          output_location: "angular.json#$.projects[*].architect.build.options.outputPath"
```

- **Ação no GitHub → Settings → Secrets and variables → Actions → Variables:** criar `KCM_GOOGLE_ENABLED` = `true` e `KCM_GOOGLE_CLIENT_ID` = `<id>.apps.googleusercontent.com`. Variável (não secret) é suficiente: o valor é público e fica visível no bundle.
- O updater valida `KCM_GOOGLE_ENABLED` (`true`/`false`/`1`/`0`) e o formato do Client ID (`/^[A-Za-z0-9._-]+$/`); `enabled: false` ou valor vazio mantém o Google desabilitado no frontend (sem erro de build).
- `api_location` hoje aponta para uma URL. Esse campo espera uma **pasta** de Azure Functions no repositório. O frontend usa `environment.prod.ts.apiBaseUrl` (`https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net`) e não depende de `api_location`. Recomenda-se remover a linha ou deixá-la vazia, pois ela não liga o backend.

### 3.3 `frontend/public/staticwebapp.config.json` (cabeçalhos)

Na Static Web App, **`nginx.conf` não é aplicado**; os cabeçalhos vêm de `globalHeaders`. O arquivo já foi atualizado com `"Cross-Origin-Opener-Policy": "same-origin-allow-popups"` e `"Referrer-Policy": "strict-origin-when-cross-origin"`. Para endurecimento adicional com CSP (opcional), testar primeiro como `Content-Security-Policy-Report-Only`:

```json
"globalHeaders": {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob: https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net https://*.in.applicationinsights.azure.com https://*.monitor.azure.com https://accounts.google.com/gsi/; frame-src 'self' https://accounts.google.com/gsi/; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self';"
}
```

| Cabeçalho | Regra |
| :--- | :--- |
| `Cross-Origin-Opener-Policy` | Se for definido, **obrigatoriamente** `same-origin-allow-popups`. `same-origin` quebra o popup do Google. |
| `Content-Security-Policy` | Precisa liberar `accounts.google.com/gsi/client` (script), `/gsi/` (frame/connect) e `/gsi/style` (style). Diferente do nginx (mesma origem), aqui o frontend chama a API em **outra origem** — incluir a URL do backend em `connect-src`. |
| `Referrer-Policy` | `frontend/src/index.html` e `staticwebapp.config.json` já configurados com `strict-origin-when-cross-origin` (evita `no-referrer`, que pode fazer o GIS rejeitar a origem). |
| `Cross-Origin-Resource-Policy` | Não é necessário na Static Web App. |

> Testar a CSP primeiro como `Content-Security-Policy-Report-Only` em um ambiente de preview. Uma CSP errada quebra o app inteiro, não só o Google.

---

## 4. Frontend — alternativas (Web App / Docker + nginx)

| Cenário | Situação no repositório |
| :--- | :--- |
| `kinkconsentmanager-ci-cd.yml` (job Angular `npm run build:prod` → Web App `kinkconsentmanagerapp`) | Já passa `KCM_GOOGLE_CLIENT_ID: ${{ vars.KCM_GOOGLE_CLIENT_ID }}` no step `build:prod` e nos `build-args` Docker. |
| `frontend/Dockerfile` (imagem nginx) | Já declara `ARG KCM_GOOGLE_CLIENT_ID=""` e `ENV KCM_GOOGLE_CLIENT_ID=${KCM_GOOGLE_CLIENT_ID}` antes de `RUN npm run build:prod`. |
| `frontend/nginx.conf` | Já contém COOP `same-origin-allow-popups`, `Referrer-Policy: strict-origin-when-cross-origin` e CSP com GIS. Se a API estiver em outra origem (não proxiada), incluí-la em `connect-src`. |

---

## 5. Backend — Azure App Service

App Service: `kinkconsentmanagerappapi` (`https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net`). Configurar em **Settings → Environment variables → App settings** (no Linux, `__` é obrigatório; no Windows também funciona).

### 5.1 Identidade externa (obrigatório para ativar)

| App setting | Valor | Observação |
| :--- | :--- | :--- |
| `Authentication__ExternalIdentity__Providers__Google__Enabled` | `true` | Default `false` → endpoints respondem `404` (provedor não disponível) |
| `Authentication__ExternalIdentity__Providers__Google__ClientIds__0` | `<id>.apps.googleusercontent.com` | Mesmo valor do frontend. Mais IDs (ex.: app mobile): `__ClientIds__1`, ... |
| `Authentication__ExternalIdentity__Providers__Google__ClockSkew` | `00:02:00` | Opcional (default do `appsettings.json`) |
| `Authentication__ExternalIdentity__Providers__Google__MaxTokenLength` | `4096` | Opcional |

`MetadataAddress`, `ValidIssuers` e `SubjectClaimType` já vêm corretos do `appsettings.json` e dos defaults do `AddGoogle()`; **não** sobrescrever. Não existe *client secret*.

### 5.2 CORS

| App setting | Valor |
| :--- | :--- |
| `Cors__AllowedOrigins__0` | `https://kinkconsentmanager.com` |
| `Cors__AllowedOrigins__1` | `https://www.kinkconsentmanager.com` |
| `Cors__AllowedOrigins__2` | `https://witty-stone-02b80c910.6.azurestaticapps.net` |

> Arrays por App setting **substituem os índices** do `appsettings.json` (hoje só `localhost`). Listar explicitamente todas as origens de produção. Se o CORS da plataforma (*API → CORS* no portal) estiver ativo, ele tem precedência e precisa ter as mesmas origens — o recomendado é deixá-lo vazio e usar só o da aplicação.

### 5.3 Rate limiting (`/auth/external/*` e vínculo)

| App setting | Default | Observação |
| :--- | :--- | :--- |
| `RateLimiting__ExternalAuth__Enabled` | `true` | Manter ligado em produção |
| `RateLimiting__ExternalAuth__PermitLimit` | `10` | Requisições por janela, por IP |
| `RateLimiting__ExternalAuth__WindowSeconds` | `60` | |

A partição é por `Connection.RemoteIpAddress`, depois de `UseForwardedHeaders`. Fora de Development, o SDK só confia em proxies declarados:

| App setting | Exemplo | Quando |
| :--- | :--- | :--- |
| `ForwardedHeaders__KnownNetworks__0` | `<CIDR do front-end do App Service / Front Door>` | Se o IP observado for o do proxy (todos os usuários caem no mesmo balde → `429` coletivo) |
| `ForwardedHeaders__KnownProxies__0` | `<IP>` | Alternativa por IP individual |

**Validação obrigatória após o deploy:** dois clientes de IPs diferentes devem ter limites independentes. Se um cliente esgotar o limite e o outro também receber `429`, configurar os forwarded headers acima.

### 5.4 Rede de saída

O backend precisa de HTTPS de saída para:

- `https://accounts.google.com/.well-known/openid-configuration` (metadados OIDC, cache em memória);
- `https://www.googleapis.com/oauth2/v3/certs` (JWKS).

Com VNet integration/NAT/firewall, liberar esses hosts. Falha de rede → resposta `503` (`AuthenticationMessageKeys.ExternalProviderUnavailable`) sem quebrar o login por senha.

### 5.5 Banco de dados

- A migration `20261207003233_AddExternalLoginsAndOptionalCredentials` (tabela `UserKinkExternalLogins` + credenciais opcionais) é aplicada **no startup** (`InitializeDatabaseAtStartup`), salvo `Database__SkipInitialization=true`.
- **Backup do banco antes do primeiro deploy.** A migration é aditiva, mas torna colunas de credencial anuláveis.
- A migration roda mesmo com o Google desabilitado. Ela pode ser publicada antes da ativação.

### 5.6 Já existente (conferir)

| App setting | Observação |
| :--- | :--- |
| `ApplicationUrls__FrontendPublicBaseUrl` | URL pública do frontend em produção (`https://kinkconsentmanager.com`, sem barra final) — base dos links de e-mail e do redirecionamento do callback Google (`/signin#ext_code=...`) |
| `ASPNETCORE_ENVIRONMENT` | `Production` (ativa a lista restrita de forwarded headers) |
| Connection string / JWT | Inalterados por esta feature |

---

## 6. Ordem de ativação, smoke tests e rollback

**Ordem recomendada:**

1. Publicar o backend com `Google__Enabled=false` (aplica a migration; comportamento inalterado).
2. Criar o Client ID e as origens no Google Cloud (seção 2).
3. Configurar App settings do backend (5.1–5.3) → **Restart**.
4. Ajustar o workflow da Static Web App (3.2) e a variável `KCM_GOOGLE_CLIENT_ID` → novo deploy.
5. (Opcional) Endurecer cabeçalhos (3.3) via preview.

**Smoke tests:**

| # | Verificação | Esperado |
| :--- | :--- | :--- |
| 1 | Bundle: DevTools → *Sources* → buscar `apps.googleusercontent.com` | Client ID presente |
| 2 | Tela de login | Botão Google visível |
| 3 | Login Google com conta nova | Conta criada, login gerado, sem e-mail |
| 4 | Perfil → Vincular/Desvincular Google | `200`; desvincular bloqueado se for o único método |
| 5 | Console do navegador | Sem erros de CSP/COOP/"origin not allowed" |
| 6 | 11 chamadas rápidas a `/auth/external/google` do mesmo IP | 11ª → `429`; outro IP segue liberado |
| 7 | Logs/App Insights | Nenhum `id_token`, `sub` ou e-mail registrado |

**Rollback:** `Authentication__ExternalIdentity__Providers__Google__Enabled=false` + Restart (o frontend com Client ID mostra o botão, mas a API responde desabilitado). Para esconder o botão, publicar o frontend com `KCM_GOOGLE_CLIENT_ID` vazio. Não reverter a migration.

---

## 7. O que foi copiado para o SmartCoreHub.Core.SDK

Destino: `C:\git\SmartCoreHub\backend\Core\SmartCoreHub.Core.SDK` (código idêntico, apenas namespaces e o nome do método de registro mudam). Disponível somente em `net8.0`/`net10.0` (`Compile Remove` nos demais TFMs).

### 7.1 Domínio — `KinkConsentManager.Core.Domain.Security.ExternalIdentity` → `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity`

| Tipo | Arquivo KCM (`backend/Core/KinkConsentManager.Core/Domain/Security/ExternalIdentity/`) |
| :--- | :--- |
| `ExternalIdentityProvider` (enum) | `ExternalIdentityProvider.cs` |
| `ExternalIdentityProviderParser` | `ExternalIdentityProviderParser.cs` |
| `ExternalIdentityFailureReason` | `ExternalIdentityFailureReason.cs` |
| `ExternalIdentityOptions` | `ExternalIdentityOptions.cs` |
| `OidcProviderOptions` | `OidcProviderOptions.cs` |
| `ExternalIdentityPrincipal` | `ExternalIdentityPrincipal.cs` |
| `ExternalIdentityValidationResult` | `ExternalIdentityValidationResult.cs` |
| `IExternalIdentityProviderAdapter` | `IExternalIdentityProviderAdapter.cs` |
| `IExternalIdentityProviderFactory` | `IExternalIdentityProviderFactory.cs` |
| `IExternalIdentityService` | `IExternalIdentityService.cs` |

### 7.2 Infraestrutura — `KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity` → `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity`

| Tipo | Observação |
| :--- | :--- |
| `ExternalIdentityServiceCollectionExtensions` | **`AddKcmExternalIdentity` → `AddSmartCoreHubExternalIdentity`** (inclui `SocketsHttpHandler` com rotação DNS a cada 15 min e `ValidateOnStart`) |
| `ExternalIdentityOptionsValidator` *(internal)* | Validação de startup para provedores habilitados (`MetadataAddress` HTTPS, `ClockSkew >= 0`, `MaxTokenLength > 0`, `SubjectClaimType`) |
| `ExternalIdentityBuilder` | `AddGoogle()`, `AddProvider<TAdapter>()` (rejeita `None` e enum indefinido) |
| `ExternalIdentityProviderFactory` | |
| `ExternalIdentityService` | |
| `OidcIdTokenAdapterBase` | Template method |
| `GoogleIdTokenAdapter` | |
| `GoogleOidcDefaults` | |
| `IOidcConfigurationManagerProvider` / `OidcConfigurationManagerProvider` | `HttpClientName = "ExternalIdentity.Oidc"` (`MetadataAddress` normalizado com `.Trim()`) |

### 7.3 Testes, pacotes e documentação

| Item | KCM | SDK |
| :--- | :--- | :--- |
| Testes | `KinkConsentManager.Core.Tests/Infrastructure/Security/ExternalIdentity/` (`OidcTestKit`, `GoogleIdTokenAdapterTests`, `ExternalIdentityModuleTests`) | `SmartCoreHub.Core.SDK.Tests/Security/ExternalIdentity/` (75 testes xUnit) |
| Pacote | `Microsoft.IdentityModel.Protocols.OpenIdConnect` 8.23.0 (`Directory.Packages.props` + `KinkConsentManager.Core.csproj`) | Mesma versão em `Directory.Packages.props` + `PackageReference` no SDK |
| Docs | — | `API-CATALOG`, `CHANGELOG`, `README`, `AI-CONTEXT`, `GUIA-AUTENTICACAO-EXTERNA-OIDC-CORE-SDK.md`, checklist `AUTENTICACAO EXTERNA GOOGLE - CORE.SDK` |

### 7.4 Permanece no KCM (não migra, não é obsoleto)

`ExternalIdentityFailureMapping`, `PostgresUniqueViolationHelper`, `ExternalAuthenticationService`, `ExternalLoginAccountService`, entidade `UserKinkExternalLogin` + repositório + configuração EF + migration, DTOs, comandos CQRS, controllers, `ExternalAuthRateLimitOptions`/`AddKcmRateLimiting`, todo o frontend. Esses arquivos apenas trocam os `using`.

---

## 8. Marcação `[Obsolete]` (KCMEXT001)

Todos os 19 tipos públicos da seção 7 (mais `ExternalIdentityOptionsValidator` interno e os métodos `AddKcmExternalIdentity`, `AddGoogle`, `AddProvider<TAdapter>`) estão marcados com:

```csharp
[Obsolete(ExternalIdentitySdkMigration.DomainMessage /* ou InfrastructureMessage */, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
```

- Constantes em `Domain/Security/ExternalIdentity/ExternalIdentitySdkMigration.cs` (`DiagnosticId = "KCMEXT001"`). A mensagem aponta o namespace equivalente no SDK.
- `backend/Directory.Build.props`: `KCMEXT001` em `WarningsNotAsErrors` — com `TreatWarningsAsErrors=true`, os usos aparecem como **aviso** sem quebrar o build.
- Comentários de lembrete em `Directory.Packages.props` (versão do SDK) e `KinkConsentManager.Core.csproj` (OpenIdConnect).
- Lista viva dos pontos a trocar: `dotnet build KinkConsentManager.sln` e filtrar por `KCMEXT001` (31 arquivos hoje).

---

## 9. Passo a passo da troca para o SDK

1. **Publicar o SDK** com o módulo (pipeline do SmartCoreHub) e anotar a versão (`yyyyMMdd.HHmm.n`).
2. **`backend/Directory.Packages.props`:** atualizar `SmartCoreHub.Core.SDK` para essa versão e remover o comentário KCMEXT001.
3. **Trocar os `using`** nos 31 arquivos que emitem `KCMEXT001`:
   - `KinkConsentManager.Core.Domain.Security.ExternalIdentity` → `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity`
   - `KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity` → `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity`
4. **Registro DI** (`Service/API/DI/WebApplicationBuilderServicesConfigure.cs`):
   ```csharp
   builder.Services.AddSmartCoreHubExternalIdentity(builder.Configuration).AddGoogle();
   ```
   Testes de integração (`CustomWebApplicationFactory`, `ExternalAuthApiIntegrationTests`, `FakeGoogleIdentityAdapter`) seguem o mesmo padrão.
5. **Remover a cópia local:**
   - `backend/Core/KinkConsentManager.Core/Domain/Security/ExternalIdentity/` (inclui `ExternalIdentitySdkMigration.cs`)
   - `backend/Core/KinkConsentManager.Core/Infrastructure/Security/ExternalIdentity/`
   - `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/Security/ExternalIdentity/` (já cobertos no SDK). Se algum teste de serviço do KCM usar `OidcTestKit`, mover só o necessário.
6. **Pacotes:** remover o `PackageReference` `Microsoft.IdentityModel.Protocols.OpenIdConnect` de `KinkConsentManager.Core.csproj` e, se nada mais usar, o `PackageVersion` em `Directory.Packages.props` (vem transitivamente do SDK; com *transitive pinning* ativo, manter só se for necessário fixar versão).
7. **`backend/Directory.Build.props`:** remover a linha `KCMEXT001` de `WarningsNotAsErrors`.
8. **Validar:** `dotnet build` sem `KCMEXT001`, `dotnet test KinkConsentManager.sln` verde. **Sem migration** — os valores do enum `ExternalIdentityProvider` (`smallint`) são idênticos e o EF persiste o número.
9. **Configuração:** nenhuma App setting muda — a seção `Authentication:ExternalIdentity` e o nome do `HttpClient` são os mesmos.
10. Atualizar o checklist (GA-B5) e o `CHANGELOG`/`API-CATALOG` do SDK, se necessário.

---

## 10. Checklist final

**Google Cloud**
- [ ] Client ID Web criado; origens da Static Web App (e domínio customizado) cadastradas

**Static Web App**
- [ ] Variável GitHub `KCM_GOOGLE_CLIENT_ID`
- [x] Workflow com `app_build_command: "npm run build:prod"` + `env` (`azure-static-web-apps-witty-stone-02b80c910.yml`) e `kinkconsentmanager-ci-cd.yml` / `frontend/Dockerfile`
- [ ] `api_location` revisado (não aponta para URL)
- [x] COOP `same-origin-allow-popups` e `Referrer-Policy: strict-origin-when-cross-origin` em `staticwebapp.config.json` e `nginx.conf` (CSP opcional no SWA via preview)

**App Service (backend)**
- [ ] Backup do banco antes do deploy da migration
- [ ] `Authentication__ExternalIdentity__Providers__Google__Enabled=true`
- [ ] `Authentication__ExternalIdentity__Providers__Google__ClientIds__0`
- [ ] `Cors__AllowedOrigins__N` com a origem da Static Web App
- [ ] `RateLimiting__ExternalAuth__*` revisados; `429` por IP validado (forwarded headers se necessário)
- [ ] Saída HTTPS para `accounts.google.com` e `www.googleapis.com`
- [ ] `ApplicationUrls__FrontendPublicBaseUrl` correto
- [ ] Smoke tests da seção 6

**Migração SDK (GA-B5 + KCMEXT003)**
- [x] SDK publicado (`20261207.303.0` → `20261207.2357.0`) e versão atualizada
- [x] `using`/registro trocados (`AddSmartCoreHubExternalIdentity(...).AddGoogle().AddMicrosoft()`, `AddSmartCoreHubJwtAuthentication`, `AddSmartCoreHubExternalAuthRateLimiting`, `InMemoryExternalRedirectCodeStore<T>`, `GeneratedLoginFactory`, `ExternalAuthRedirectHelper`, `GoogleOidcDefaults.ValidateRedirectCsrfToken`); zero `KCMEXT001`/`KCMEXT002`/`KCMEXT003`
- [x] Cópias locais removidas
- [x] `dotnet test` verde (Core 445/445 + API 86/86)
