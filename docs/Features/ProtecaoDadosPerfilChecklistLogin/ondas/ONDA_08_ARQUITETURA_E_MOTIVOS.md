# Onda 8 — Arquitetura, Alterações e Motivos (`Sessão e Armazenamento no Navegador`)

**Projeto:** KinkConsentManager · **Data:** 13/12/2026  
**Referências:** [ONDA_08_SESSAO_E_ARMAZENAMENTO_NAVEGADOR.md](./ONDA_08_SESSAO_E_ARMAZENAMENTO_NAVEGADOR.md) · [Revisão, Ajustes e Melhorias da Onda 8](./ONDA_08_REVISAO_AJUSTES_E_MELHORIAS.md) · [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia App Service Backend](../GUIA_CONFIGURACAO_APP_SERVICE_BACKEND.md)

---

## 1. Esclarecimento central: a API continua 100% *stateless* (sem perda de sessão entre containers)

A introdução do cookie `HttpOnly` (`kcm_refresh_token`) **não cria sessão em memória nem estado local na máquina/container da API**. O servidor continua completamente *stateless* e compatível com escalonamento **vertical** e **horizontal** (múltiplas réplicas/containers atrás de load balancer, sem *sticky sessions*):

- **Onde fica a validade do `refreshToken`:** continua persistida exclusivamente no banco PostgreSQL/Supabase compartilhado (`kink_consent."UserKinkRefreshTokens"`, apenas como hash SHA-256). Nenhum container guarda tokens ou sessões de usuários em memória ou disco local.
- **Onde fica a validação do `accessToken`:** continua sendo JWT Bearer (`HS512`), validado matematicamente por qualquer container usando a mesma chave `TokenConfigurations:Secret` injetada via variáveis de ambiente.
- **O que mudou:** apenas o **canal de transporte e guarda no navegador** do `refreshToken`. Antes, ele ia no corpo JSON e ficava salvo em `localStorage` (`kcm_auth_session_v1`), acessível a qualquer JavaScript em caso de XSS; agora, ele trafega e fica isolado em um cookie `HttpOnly; Secure; SameSite=Strict` em produção no navegador do usuário.

```mermaid
sequenceDiagram
    autonumber
    participant Browser as Navegador (SPA Angular)
    participant LB as Load Balancer
    participant C1 as API Container A
    participant C2 as API Container B
    participant C3 as API Container C
    participant DB as PostgreSQL (UserKinkRefreshTokens)

    Browser->>LB: POST /api/v1/auth/login (credenciais)
    LB->>C1: Encaminha para Container A
    C1->>DB: Grava hash SHA-256 do refreshToken
    C1-->>Browser: 200 OK (accessToken em memória + Set-Cookie: kcm_refresh_token HttpOnly)

    Browser->>LB: GET /api/v1/profile (Authorization: Bearer accessToken)
    LB->>C2: Encaminha para Container B
    C2-->>Browser: 200 OK (JWT HS512 validado sem estado local)

    Note over Browser: Usuário dá F5 ou accessToken expira
    Browser->>LB: POST /api/v1/auth/refresh (Cookie: kcm_refresh_token)
    LB->>C3: Encaminha para Container C
    C3->>DB: Valida hash no banco compartilhado e rotaciona token
    C3-->>Browser: 200 OK (novo accessToken + Set-Cookie com novo refreshToken)
```

Se o `Container A` morrer ou escalar para `N` réplicas, o `Container B` ou `C` valida o mesmo JWT (mesmo `TokenConfigurations:Secret`) e o mesmo `refreshToken` (mesma tabela `UserKinkRefreshTokens` no Supabase).

> **Nota operacional para múltiplos containers:** o `JwtTokenService` valida a assinatura do JWT com `TokenConfigurations:Secret` (não usa ASP.NET DataProtection para JWT/refresh tokens). Portanto, garantir que todas as réplicas recebam o mesmo `TokenConfigurations__Secret`, `KcmCrypto__*` e `ConnectionStrings__DefaultConnection` já preserva 100% da continuidade de sessão entre containers.

---

## 2. Por que foi necessário ajustar o backend

Por definição de segurança dos navegadores (*RFC 6265*), um cookie marcado com a flag `HttpOnly` **não pode ser criado, lido nem apagado via `document.cookie` em JavaScript** — essa é justamente a proteção que impede o roubo do `refreshToken` em caso de XSS (Risco R-18). Por isso, o backend precisou assumir o controle do ciclo de vida do cookie HTTP:

| Arquivo alterado / criado | O que foi feito | Motivo |
| :--- | :--- | :--- |
| `backend/Core/KinkConsentManager.Core/Domain/Options/AuthCookieOptions.cs` | Opções da seção `AuthCookie` (`CookieName`, `Path = "/api/v1"`, `Domain`, `Secure`, `SameSite`, `ExposeRefreshTokenInBody`). | Parametrizar `SameSite=Strict; Secure=true` em produção (*same-site*) e `SameSite=Lax; Secure=false` em desenvolvimento local HTTP. O caminho `/api/v1` (em vez de `/api/v1/auth`) garante que endpoints em `/api/v1/account/*` também recebam e limpem o cookie. |
| `backend/Core/KinkConsentManager.Core/Service/API/Security/IAuthCookieService.cs` e `AuthCookieService.cs` | Emissão (`Set-Cookie`), leitura (`Request.Cookies`), limpeza (`Cookies.Delete`) e sanitização do corpo JSON (`RefreshToken = ""`) com sobrecargas via `IHttpContextAccessor`. Marcação `WARNING: MIGRATE TO SmartCoreHub.Core.SDK` para futura extração ao SDK. | Centralizar o protocolo do cookie HTTP sem estado e permitir invocação direta pelos handlers CQRS mantendo controllers finos (detalhes na seção 3). |
| `backend/Core/KinkConsentManager.Core/Service/API/DI/KcmCorsExtensions.cs` + DI/pipeline | Política CORS `AllowFrontendApp` usando `WithOrigins(Cors:AllowedOrigins)` + `AllowCredentials()` (*fail-closed* quando vazio). | Navegadores só enviam e aceitam cookies `HttpOnly` em requisições `fetch`/XHR com `withCredentials: true` se a API responder explicitamente `Access-Control-Allow-Credentials: true` e a origem exata (proibido `*`; o `AddCustomCors` do SDK atual não expõe `AllowCredentials`). |
| `AuthController.cs`, `AccountsController.cs` e handlers CQRS (`LoginCommandHandler`, `ExternalLoginCommandHandler`, `ExchangeExternalCodeCommandHandler`, `RefreshTokenCommandHandler`, `LogoutCommandHandler`, `ChangePasswordCommandHandler`, `DeleteAccountCommandHandler`, `UnlinkExternalLoginCommandHandler`, `GetExternalProvidersQueryHandler`, `StartExternalLoginChallengeCommandHandler`, `CompleteExternalLoginCommandHandler`, `HandleExternalLoginCallbackCommandHandler`) | `AuthController` e `AccountsController` mantêm dependência exclusiva em `IApplicationDispatcher`; toda manipulação do cookie `HttpOnly`, sanitização de DTO e orquestração OIDC ocorre nos handlers CQRS com `IHttpContextAccessor`. | Preservar o padrão de controllers enxutos (1 único serviço injetado), eliminar lógica de transporte/negócio dos controllers e permitir `/refresh` e `/logout` apenas com cookie `HttpOnly`. |
| `backend/Core/KinkConsentManager.Core/Infrastructure/Logging/SensitiveDataRedactionEnricher.cs` | Adicionados `RefreshToken`, `Cookie`, `SetCookie`, `Set-Cookie` e `kcm_refresh_token` à lista de redação e regex `RefreshCookiePairRegex` em `SanitizeText`. | Impedir vazamento acidental do cookie ou token tanto em propriedades estruturadas quanto em strings livres nos logs do Serilog. |
| `appsettings.json` e `appsettings.Development.json` | Adicionada seção `AuthCookie` (`SameSite=Strict; Secure=true` em prod e `SameSite=Lax; Secure=false` em dev HTTP). | Garantir padrão seguro em produção e funcionamento local sem TLS entre portas de `localhost`/`127.0.0.1`. |

---

## 3. Por que foi criado um serviço (`IAuthCookieService` / `AuthCookieService`)

O `AuthCookieService` é registrado como `Singleton` em `WebApplicationBuilderServicesConfigure.cs` (apoiado por `IHttpContextAccessor`) e é **completamente *stateless***: ele guarda apenas as configurações imutáveis de `AuthCookieOptions` (nunca dados de sessão ou de usuário). Os motivos arquiteturais para isolá-lo como serviço são:

1. **Responsabilidade Única (SRP) e Controllers Finos (1 único serviço):** `AuthController` e `AccountsController` injetam exclusivamente `IApplicationDispatcher`. Os handlers CQRS da camada `Core/Service/Cqrs` invocam `IAuthCookieService` (`ApplySessionCookieAndSanitize`, `ApplyExternalSessionCookieAndSanitize`, `ReadRefreshToken`, `ClearRefreshTokenCookie` e `ClearRefreshTokenCookieOnSuccess`), evitando lógica repetida em controllers ou handlers.
2. **Garantia de simetria entre criação e remoção do cookie:** no ASP.NET Core (e nos navegadores), `Response.Cookies.Delete(name, options)` **falha silenciosamente** se `Path`, `Domain`, `Secure`, `SameSite` e `HttpOnly` não forem exatamente idênticos aos usados em `Response.Cookies.Append(...)`. O método `BuildBaseCookieOptions()` dentro de `AuthCookieService` garante que emissão e limpeza compartilhem exatamente os mesmos atributos.
3. **Separação entre serviços de domínio e transporte HTTP:** `AuthenticationService` e `AccountService` continuam operando apenas com DTOs (`LoginResponseDto`, `RefreshTokenDto`, `LogoutRequestDto`), sem acoplamento a `HttpRequest`/`HttpResponse`. O `AuthCookieService` encapsula os detalhes de `CookieOptions` na fronteira de aplicação/API (e traz anotação `WARNING: MIGRATE TO SmartCoreHub.Core.SDK` para futura incorporação ao SDK).
4. **Sanitização centralizada e evolutiva:** `SanitizeLoginResponse` e `SanitizeExternalLoginResponse` garantem que, quando `ExposeRefreshTokenInBody = false`, o `refreshToken` nunca saia no JSON da resposta HTTP, mantendo a opção de compatibilidade via configuração sem alterar controllers.
5. **Testabilidade isolada:** permite testar todas as regras de atributos de cookie em `AuthCookieServiceTests`, o comportamento dos handlers em `AuthCookieCqrsHandlersTests`, e manter `AuthControllerTests` e `AccountsControllerTests` testando apenas o despacho via `IApplicationDispatcher`.

---

## 4. Resumo das alterações no Frontend e seus motivos

| Arquivo alterado / criado | O que foi feito | Motivo |
| :--- | :--- | :--- |
| `frontend/src/app/core/services/auth.service.ts` + `app.config.ts` | `accessToken` e `user` mantidos apenas em memória (Signals); remoção de resíduo legado de `kcm_auth_session_v1`; `withCredentials: true` em `login`, `external/*`, `external/exchange`, `refresh` e `logout`; `initializeSession()` via `provideAppInitializer`. | Eliminar tokens de `localStorage`/`sessionStorage` (R-18) e restaurar a sessão silenciosamente no F5/abertura de aba usando o cookie `HttpOnly` enviado automaticamente pelo navegador. |
| `frontend/src/app/core/interceptors/auth.interceptor.ts` | Em `401 Unauthorized` de requisição autenticada, aciona `refreshAccessToken()` sem depender de `getRefreshToken()` em memória. | Como o `refreshToken` não existe mais no JavaScript, o interceptor delega a renovação ao cookie `HttpOnly`. |
| `frontend/src/app/core/services/account-api.service.ts` | Envio de `withCredentials: true` em `unlinkExternalProvider`, `changePassword` e `deleteAccount`. | Permitir que o backend leia o cookie atual ao desvincular provedor e limpe o cookie ao trocar senha ou excluir a conta. |
| `frontend/src/app/core/storage/*` + `storage.service.ts` + `app.config.ts` | `StorageService` refatorado como **Orquestrador / Facade pura** sobre adapters completos de CRUD em `core/storage/` (`LocalStorageAdapter`, `SessionStorageAdapter`, `IndexedDbAdapter` com **Structured Clone** e `MemoryStorageAdapter`) registrados via multi-provider `STORAGE_ADAPTERS` (`provideStorageAdapters()`). | Eliminar acesso direto a APIs nativas no `StorageService`, concentrar todo CRUD/TTL/limpeza nos adapters (Open/Closed) e suportar armazenamento nativo de objetos como `CryptoKey`. |
| `frontend/src/app/core/services/crypto-key-store.service.ts` + `crypto.service.ts` | `IndexedDbCryptoKeyStore` delega exclusivamente ao `StorageService` passando o alvo (`'indexeddb'` + cache/fallback `'memory'`); `CryptoService` gera/importa chaves com `extractable: false` e usa `StorageService` (`'session'`) na migração da chave legada. | Impedir que scripts XSS exportem os bytes da chave criptográfica dos rascunhos locais (R-15) e garantir que nenhum serviço acesse adapters concretos diretamente fora do `StorageService` (Orquestrador/Facade único). |
| `frontend/src/app/core/services/checklist-local-autosave.service.ts` | Migração transparente de rascunho cifrado com a chave legada (`kcm_session_crypto_key_v1` em `sessionStorage`) para a chave não extraível em IndexedDB, removendo a chave antiga. | Preservar rascunhos de visitantes já existentes no navegador sem perda de preenchimento na atualização. |
| `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.ts` | Aplicação de meta tags `robots="noindex, nofollow"` e `referrer="no-referrer"` via `Meta` no `ngOnInit` e restauração no `ngOnDestroy`, mantendo a rota `/checklist/shared/:token`. | Evitar indexação da página compartilhada por buscadores e vazamento de URL via cabeçalho `Referer` sem quebrar recarregamento ou compartilhamento da URL. |
| `checklist-autosave.service.ts`, `checklist-session.service.ts`, `dashboard-page.component.ts`, `header-user-menu.component.ts`, `delete-account-panel.component.ts`, `change-password-panel.component.ts` | `ChecklistSessionService.clearSessionCaches()` centralizado no logout, exclusão definitiva da conta e troca de senha (redirecionando para `/signin` após trocar senha, já que o backend revoga todos os refresh tokens e limpa o cookie). | Garantir higienização completa do navegador (rascunho local, chave em IndexedDB, `sessionStorage`, perfil e sessão em memória) e consistência de UX quando a sessão é revogada (`R-GOV-ACCOUNT-DELETION`). |
