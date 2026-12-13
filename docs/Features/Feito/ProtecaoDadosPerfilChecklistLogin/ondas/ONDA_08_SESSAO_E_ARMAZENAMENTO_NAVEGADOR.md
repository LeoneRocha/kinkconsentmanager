# Onda 8 — Sessão e armazenamento no navegador

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Nenhuma (independente; parte de cookie `HttpOnly` exige coordenação com `AuthController` / `AccountsController` e handlers CQRS)  
**Migration:** Nenhuma  
**Status:** ✅ Concluído e revisado (13/12/2026)  
**Documentos de referência:** [Arquitetura e Motivos da Onda 8](./ONDA_08_ARQUITETURA_E_MOTIVOS.md) · [Revisão, Ajustes e Melhorias da Onda 8](./ONDA_08_REVISAO_AJUSTES_E_MELHORIAS.md) · [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

> [!NOTE]
> **Implementado e revisado em 13/12/2026:**
> - **O8-01 / O8-02 (Opção A):** `refreshToken` em cookie `HttpOnly; SameSite=Strict; Secure=true` em produção (`SameSite=Lax; Secure=false` em desenvolvimento HTTP local, `Path=/api/v1`, `Max-Age` persistente) gerenciado por `IAuthCookieService` / `AuthCookieService` (via `IHttpContextAccessor`) nos **handlers CQRS** acionados por `AuthController` (`login`, `external/*`, `external/exchange`, `refresh`, `logout`) e `AccountsController` (`external-logins/{provider}`, `password`, `DELETE /account`), mantendo ambos os controllers com **apenas `IApplicationDispatcher`**; CORS `AllowCredentials()` em `KcmCorsExtensions` e `accessToken` exclusivamente em memória no `AuthService` (restauração silenciosa no startup via `initializeSession()`).
> - **O8-03 + `core/storage/`:** `StorageService` refatorado em Facade/Orquestrador puro delegando todo CRUD aos adapters (`LocalStorageAdapter`, `SessionStorageAdapter`, `IndexedDbAdapter` com Structured Clone e `MemoryStorageAdapter`) via multi-provider `STORAGE_ADAPTERS`; `CryptoService` gera chaves AES-GCM 256-bit não extraíveis (`extractable: false`) e tanto `IndexedDbCryptoKeyStore` (alvo `'indexeddb'`) quanto `CryptoService` (alvo `'session'`) passam pelo `StorageService` sem acesso direto aos adapters.
> - **O8-04:** `SharedChecklistPageComponent` aplica `noindex, nofollow` e `referrer="no-referrer"` via `Meta` ao entrar e restaura/remove no `ngOnDestroy`, mantendo a rota `/checklist/shared/:token` com o token na URL (sem `history.replaceState` nem fallback em `sessionStorage`).
> - **O8-05:** `ChecklistSessionService.clearSessionCaches()` centralizado no logout (`DashboardPageComponent`, `HeaderUserMenuComponent`), exclusão definitiva de conta (`DeleteAccountPanelComponent`, `R-GOV-ACCOUNT-DELETION`) e após alteração de senha bem-sucedida (`ChangePasswordPanelComponent`, redirecionando para `/signin`), limpando `sessionStorage`, rascunhos locais, chave em IndexedDB, `ChecklistStateService`, `UserProfileStateService` e sessão em memória.

---

## 1. Objetivo

Reduzir a exposição de tokens de sessão e chaves de rascunho em `localStorage`/`sessionStorage` no navegador (risco de XSS) e proteger a página compartilhada contra indexação e vazamento de `Referer`. (Risco R-15.)

---

## 2. Escopo Frontend e Backend

### 2.1 Sessão de autenticação (`AuthService` / Handlers CQRS de Autenticação e Conta)
- **Achado inicial:** `AuthService` persistia `accessToken` e `refreshToken` em `localStorage` (`AUTH_SESSION_STORAGE_KEY = 'kcm_auth_session_v1'`).
- **Decisão adotada (Opção A):**
  - `refreshToken` em cookie `HttpOnly` emitido/renovado/limpo pelos handlers CQRS via `IAuthCookieService`, enquanto `AuthController` e `AccountsController` permanecem finos despachando apenas via `IApplicationDispatcher`;
  - `accessToken` mantido exclusivamente em memória (`AuthService`), com restauração silenciosa na inicialização via `POST /api/v1/auth/refresh` com `withCredentials: true`.

### 2.2 Rascunho de visitante (`core/storage/` + `CryptoService` + `ChecklistLocalAutosaveService`)
- `StorageService` atua como Orquestrador/Facade puro sobre adapters extensíveis em `core/storage/` (`STORAGE_ADAPTERS`).
- `CryptoService.generateKey()` gera chave **não extraível** (`extractable: false`) armazenada em IndexedDB via `IndexedDbCryptoKeyStore` → `StorageService` (alvo `'indexeddb'` com Structured Clone nativo).
- **Migração transparente:** se existir a chave antiga em `sessionStorage` (`kcm_session_crypto_key_v1`), lida via `StorageService` (alvo `'session'`), o sistema decifra o rascunho com ela, recifra com a chave nova não extraível e remove a entrada antiga.

### 2.3 Página pública (`SharedChecklistPageComponent`)
- `Meta` service aplica `noindex, nofollow` e `referrer="no-referrer"` ao entrar e remove/restaura ao sair (`ngOnDestroy`).
- Sem recursos de terceiros.
- **Decisão ajustada em 13/12/2026:** a rota `/checklist/shared/:token` é mantida integralmente na barra de endereço **sem** `history.replaceState` e **sem** fallback em `sessionStorage`, preservando recarregamento e compartilhamento direto da URL.

### 2.4 Limpeza no logout, alteração de senha e exclusão de conta
- `ChecklistSessionService.clearSessionCaches()` centraliza a limpeza de `ChecklistAutosaveService.handleLogoutCleanup()` (`sessionStorage`, rascunhos locais, chave em IndexedDB, `ChecklistStateService`) e `UserProfileStateService.clearCache()` no logout, na alteração de senha (forçando novo login após revogação no servidor) e na exclusão definitiva da conta (`R-GOV-ACCOUNT-DELETION`).

---

## 3. Testes (Jest + NUnit)

- Sessão não vaza para `localStorage`/`sessionStorage`;
- Migração da chave antiga de rascunho para IndexedDB não extraível;
- Adapters completos em `core/storage/` + delegação pura e extensibilidade de `StorageService`;
- Metas `noindex` / `no-referrer` aplicadas ao entrar e removidas/restauradas ao sair;
- Emissão, leitura, rotação, limpeza e sanitização do cookie `HttpOnly` no backend (`AuthCookieServiceTests`, `AuthCookieCqrsHandlersTests` e suítes de integração).

---

## 4. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O8-01 | [x] | Decidir: refresh token em cookie `HttpOnly` (backend) ou `sessionStorage` + expiração curta | FE §6 | ✅ | 13/12/2026 — Opção A confirmada (`HttpOnly` cookie + `accessToken` em memória) |
| O8-02 | [x] | Implementar a opção escolhida em `AuthService` / API (`AuthCookieService` + CQRS) | FE §6 | ✅ | 13/12/2026 — `AuthCookieOptions` + `IAuthCookieService` (`IHttpContextAccessor`) nos handlers CQRS + `KcmCorsExtensions` (`AllowCredentials`) + `AuthController`/`AccountsController` com 1 serviço + `AuthService`/`authInterceptor`/`AccountApiService`/`appConfig` |
| O8-03 | [x] | Chave do rascunho de visitante não extraível em IndexedDB + migração da chave antiga | FE §6 | ✅ | 13/12/2026 — `core/storage/` adapters + `StorageService` Orquestrador + `IndexedDbCryptoKeyStore` (via `StorageService` `'indexeddb'`) + `CryptoService` (via `StorageService` `'session'`, `extractable: false`) + migração em `ChecklistLocalAutosaveService` |
| O8-04 | [x] | Página pública com `noindex`, `no-referrer` (sem `history.replaceState` nem `sessionStorage`) | FE §6 | ✅ | 13/12/2026 — `Meta` (`noindex, nofollow` + `no-referrer` no `ngOnInit`/`ngOnDestroy`), mantendo `/checklist/shared/:token` |
| O8-05 | [x] | Limpar caches e storage no logout, troca de senha e exclusão de conta | FE §6 | ✅ | 13/12/2026 — `ChecklistSessionService.clearSessionCaches()` no logout, `ChangePasswordPanelComponent` e `DeleteAccountPanelComponent` (`R-GOV-ACCOUNT-DELETION`), + cookie `HttpOnly` limpo no backend |
| O8-06 | [x] | Testes Jest e NUnit | FE §6 | ✅ | 13/12/2026 — Suítes Jest e NUnit completas e verdes após revisão final |
