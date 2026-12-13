# Onda 8 — Registro Consolidado de Revisão, Ajustes e Melhorias

**Projeto:** KinkConsentManager · **Data:** 13/12/2026  
**Documentos relacionados:** [Onda 8 — Especificação](./ONDA_08_SESSAO_E_ARMAZENAMENTO_NAVEGADOR.md) · [Onda 8 — Arquitetura e Motivos](./ONDA_08_ARQUITETURA_E_MOTIVOS.md) · [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia App Service Backend](../GUIA_CONFIGURACAO_APP_SERVICE_BACKEND.md)

---

## 1. Objetivo deste documento

Consolidar em um único registro **o que foi originalmente implementado na Onda 8**, as **refatorações arquiteturais aplicadas na sequência** (Controllers finos + CQRS e `StorageService` como Orquestrador sobre adapters) e as **melhorias corretivas e de robustez (M1 a M6)** aplicadas após a revisão técnica completa da Onda 8.

---

## 2. Linha do tempo das entregas da Onda 8

| Fase | Resumo do que foi feito | Motivo principal |
| :--- | :--- | :--- |
| **Entrega base (O8-01 a O8-06)** | `refreshToken` movido para cookie `HttpOnly` (`AuthCookieOptions`, `AuthCookieService`, `KcmCorsExtensions`), `accessToken` mantido apenas em memória (`AuthService` + `initializeSession`), chave AES-GCM não extraível em IndexedDB com migração da chave legada, redação de `Cookie`/`RefreshToken` no `SensitiveDataRedactionEnricher` e meta tags `noindex, nofollow` + `no-referrer` em `/checklist/shared/:token` (mantendo a URL intacta). | Mitigar risco de roubo de tokens/chaves por XSS (`R-15`/`R-18`), eliminar indexação/vazamento de `Referer` da página pública e garantir higienização completa na saída (`R-GOV-ACCOUNT-DELETION`). |
| **Refatoração Arquitetural 1 — `core/storage/` + `StorageService` Orquestrador** | Criada a camada `frontend/src/app/core/storage/` (`StorageTarget`, `IStorageAdapter`, `ISyncStorageAdapter`, `STORAGE_ADAPTERS`, `provideStorageAdapters()`, `WebStorageAdapterBase`, `LocalStorageAdapter`, `SessionStorageAdapter`, `IndexedDbAdapter` com Structured Clone, `MemoryStorageAdapter` e `storage-envelope.util.ts`), concentrando todo CRUD nos adapters e tornando `StorageService` uma Facade pura sem acesso direto às APIs nativas do navegador. | Aplicar *Open/Closed* e DI extensível via `multi: true`, desacoplar a lógica concreta de cada storage e suportar armazenamento nativo de objetos como `CryptoKey`. |
| **Refatoração Arquitetural 2 — Controllers finos (1 único serviço)** | `AuthController` e `AccountsController` passaram a injetar exclusivamente `IApplicationDispatcher`; leitura/gravação/limpeza de cookies `HttpOnly`, sanitização de DTOs e fluxos OIDC/redirect foram movidos para `IAuthCookieService` (via `IHttpContextAccessor`) e handlers CQRS dedicados. | Padronizar os controllers no mesmo modelo enxuto de `ProfilesController`, sem lógica de transporte ou de negócio na camada HTTP MVC. |
| **Revisão Final da Onda 8 (Melhorias M1–M6)** | Aplicação de 6 ajustes identificados na auditoria ponta a ponta (detalhados na seção 3) e alinhamento completo da documentação da Onda 8. | Eliminar inconsistências sutis de UX pós-troca de senha, cookie local em HTTP dev, redação em texto livre, duplicação de acesso a storage e código órfão. |

---

## 3. Melhorias aplicadas na revisão final (M1 a M6)

### M1. Encerramento limpo da sessão e redirecionamento para `/signin` após alteração de senha
- **Antes:** ao trocar a senha (`POST /api/v1/account/password`), o backend já revogava todos os refresh tokens no banco e apagava o cookie `kcm_refresh_token`, mas o frontend (`ChangePasswordPanelComponent`) mantinha o usuário aparentemente logado em memória até o `accessToken` expirar e falhar silenciosamente no próximo `refresh` (`401`).
- **Ajuste aplicado:** em [change-password-panel.component.ts](file:///c:/git/kinkconsentmanager/frontend/src/app/features/profile/components/change-password-panel/change-password-panel.component.ts), após o sucesso da API, o componente limpa caches e sessão local (`ChecklistSessionService.clearSessionCaches()` + `AuthService.clearSession()`) e redireciona para `/signin` (`replaceUrl: true`), mantendo o ciclo de sessão sincronizado entre cliente e servidor.

### M2. Configuração compatível de `AuthCookie` em `Development` HTTP local
- **Antes:** `appsettings.Development.json` definia `"SameSite": "None"` e `"Secure": true`. Em execuções HTTP puras locais (`http://127.0.0.1` / `http://localhost` sem certificado HTTPS), navegadores podem rejeitar `Set-Cookie` quando `Secure=true`.
- **Ajuste aplicado:** em [appsettings.Development.json](file:///c:/git/kinkconsentmanager/backend/APIs/KinkConsentManager.API/appsettings.Development.json), `AuthCookie` foi ajustado para `"SameSite": "Lax"` e `"Secure": false` (portas distintas no mesmo host são *same-site* para cookies segundo a RFC 6265bis). O padrão de produção em [appsettings.json](file:///c:/git/kinkconsentmanager/backend/APIs/KinkConsentManager.API/appsettings.json) permanece estrito (`"SameSite": "Strict"` e `"Secure": true`).

### M3. Redação de `kcm_refresh_token=<valor>` em texto livre nos logs do Serilog
- **Antes:** `SensitiveDataRedactionEnricher` mascarava propriedades nomeadas (`Cookie`, `Set-Cookie`, `RefreshToken`, `kcm_refresh_token`), porém `SanitizeText()` aplicava regex apenas para URLs `/shared-checklists/{token}`.
- **Ajuste aplicado:** em [SensitiveDataRedactionEnricher.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Logging/SensitiveDataRedactionEnricher.cs), adicionado `[GeneratedRegex]` `RefreshCookiePairRegex()` para mascarar ocorrências de `kcm_refresh_token=<valor>` dentro de strings livres para `kcm_refresh_token=[REDACTED]`, com cobertura em [SensitiveDataRedactionEnricherTests.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core.Tests/Infrastructure/Logging/SensitiveDataRedactionEnricherTests.cs).

### M4. Roteamento exclusivo pelo `StorageService` em `CryptoService` e `IndexedDbCryptoKeyStore`
- **Antes:** `CryptoService` ainda acessava `globalThis.sessionStorage` diretamente para ler/apagar a chave legada (`kcm_session_crypto_key_v1`), e `IndexedDbCryptoKeyStore` duplicava código próprio de abertura e transação IndexedDB.
- **Ajuste aplicado:**
  - [storage.service.ts](file:///c:/git/kinkconsentmanager/frontend/src/app/core/services/storage.service.ts) passou a resolver `CryptoService` sob demanda via `Injector.get(CryptoService)`, eliminando qualquer ciclo em tempo de construção (`NG0200`).
  - [indexed-db.adapter.ts](file:///c:/git/kinkconsentmanager/frontend/src/app/core/storage/indexed-db.adapter.ts) voltou a operar integralmente atrás da fachada do `StorageService` sem instanciação manual externa.
  - [crypto-key-store.service.ts](file:///c:/git/kinkconsentmanager/frontend/src/app/core/services/crypto-key-store.service.ts) passou a injetar exclusivamente `StorageService` e invocar `getAsync`/`setAsync`/`removeAsync` com alvo `'indexeddb'` (e cache/fallback `'memory'`), sem acesso direto a adapters.
  - [crypto.service.ts](file:///c:/git/kinkconsentmanager/frontend/src/app/core/services/crypto.service.ts) passou a injetar `StorageService` e chamar `getSync`/`removeSync` com alvo `'session'` para a migração da chave legada, mantendo o `StorageService` como único ponto de orquestração de persistência.

### M5. Centralização efetiva de `ChecklistSessionService.clearSessionCaches()`
- **Antes:** `ChecklistSessionService.clearSessionCaches()` existia, porém `DashboardPageComponent`, `HeaderUserMenuComponent` e `DeleteAccountPanelComponent` ainda chamavam `handleLogoutCleanup()`, `clearCache()` (e `clearLocalOnly()` redundante) separadamente.
- **Ajuste aplicado:** os três pontos passaram a chamar `checklistSession.clearSessionCaches()`, garantindo ponto único de manutenção para `R-GOV-ACCOUNT-DELETION`.

### M6. Remoção de `using` órfãos e notação de evolução para `SmartCoreHub.Core.SDK`
- Removidos `using SmartCoreHub.Core.SDK.Service.API.DI.Cors.Extensions;` não utilizados em [WebApplicationBuilderServicesConfigure.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs) e [WebApplicationExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs).
- Mantida anotação `WARNING: MIGRATE TO SmartCoreHub.Core.SDK` em [AuthCookieService.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/Security/AuthCookieService.cs) para futura extração ao pacote compartilhado (junto com avaliação do suporte a `AllowCredentials` em `CorsHostingOptions` no SDK, que hoje justifica a permanência de `KcmCorsExtensions.cs`).

---

## 4. Critérios de verificação executados após a revisão

- **Backend (`dotnet test backend/KinkConsentManager.sln --configuration Release`):** build sem avisos/erros e todas as suítes `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests` verdes (incluindo `AuthCookieServiceTests`, `AuthCookieCqrsHandlersTests` e `SensitiveDataRedactionEnricherTests`).
- **Frontend:**
  - `npx.cmd tsc -p tsconfig.app.json --noEmit` & `tsconfig.spec.json --noEmit` (0 erros);
  - `npx.cmd prettier --check` nos arquivos alterados/criados;
  - `npm.cmd run check:i18n` (742 chaves sincronizadas entre `pt-BR`, `en-US` e `es-ES`);
  - `npm.cmd run test:ci` (100% das suítes Jest aprovadas);
  - `npm.cmd run build:prod` (build de produção Angular concluído sem erros).
