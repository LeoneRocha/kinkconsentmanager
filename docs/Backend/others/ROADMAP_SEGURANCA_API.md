# Roadmap de Melhorias de Segurança — API (`KinkConsentManager.API`)

**Projeto:** KinkConsentManager  
**Documento:** Levantamento Técnico de Hardening e Evoluções Futuras de Segurança da API (.NET 10 + `SmartCoreHub.Core.SDK` + Supabase)  
**Versão:** 1.0  
**Data:** 28 de Novembro de 2026  
**Status:** Planejado (Backlog de Segurança)  

---

## 1. Contexto e Controles Já Implementados

A API do **KinkConsentManager** já conta com uma base sólida de segurança ativa em produção/desenvolvimento:

- **Autenticação & Senhas:** JWT Bearer com assinatura **`HS512`**, hashing de senhas com **BCrypt** (`PasswordHasherFactory`), **Refresh Token** persistido apenas em hash SHA-256 com *Rotation* e *Reuse Detection*.
- **Proteção de Dados em Repouso (LGPD):** `AnswersJson` comprimido (Zstd) e cifrado (**AES-GCM**) via `IChecklistPayloadProtector` antes da gravação na coluna `jsonb` do Supabase; e-mail armazenado apenas em hash irreversível (`EmailHash`).
- **Isolamento Anti-IDOR & Zero-PII:** resolução estrita de `userKinkId` pelo token JWT (`UserClaimsHelper.TryGetUserId(User)`); rota pública `GET /api/v1/shared-checklists/{token:guid}` com DTO `SharedChecklistPublicDto` 100% Zero-PII e token `Guid.NewGuid()` (UUID v4).
- **Hardening HTTP e Banco:** `SecurityHeadersMiddleware` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `X-XSS-Protection`, `HSTS`), `RequestSizeLimitMiddleware` (1 MB), Rate Limiting global via `ApiPerformanceExtensions` e trigger SQL `ProtectMigrationsHistoryRoutineDefinition` na tabela `__EFMigrationsHistory_PostgreSql`.

---

## 2. Melhorias Futuras Priorizadas

| ID | Melhoria | Severidade / Prioridade | Camada Afetada |
| :--- | :--- | :---: | :--- |
| **SEC-01** | Remover segredos de `appsettings.Development.json` (User Secrets / Key Vault) | **Crítica** | Configuração / DevOps |
| **SEC-02** | Rate Limiting estrito por endpoint sensível (`auth` e `shared-public`) | **Alta** | API / DI (`ApiPerformanceExtensions`) |
| **SEC-03** | `Cache-Control: no-store` em respostas sensíveis da API | **Alta** | Middleware / Filters |
| **SEC-04** | Desabilitar Swagger / Scalar / OpenAPI em Produção | **Média-Alta** | `WebApplicationExtensions` |
| **SEC-05** | `ForwardedHeaders` restrito + `JsonOptions.MaxDepth` (anti-Slowloris / JSON DoS) | **Média** | Kestrel / JSON / Validators |
| **SEC-06** | Cabeçalhos complementares (`Permissions-Policy` e `CSP` de API) | **Média** | `SecurityHeadersMiddleware` (SDK) |
| **SEC-07** | Expiração opcional de link compartilhado (`ShareExpiresAtUtc`) | **Planejada (V2.x)** | Domain / DB / API / Frontend |

---

## 3. Detalhamento Técnico e Plano de Ação

### SEC-01 — Remover Segredos de `appsettings.Development.json` (**Crítica**)

- **Situação Atual:** `backend/APIs/KinkConsentManager.API/appsettings.Development.json` contém `ConnectionStrings:DefaultConnection`, `TokenConfigurations:Secret` e `SecuritySettings:AesGcmSettings:Key` preenchidos no arquivo versionado.
- **Risco:** Exposição acidental de credenciais de banco e chaves criptográficas no histórico Git.
- **Ação Recomendada:**
  1. Rotacionar a senha do banco Supabase, o segredo JWT `HS512` e a chave AES-GCM.
  2. Zerar os valores sensíveis em `appsettings.Development.json` (mantendo apenas placeholders vazios `""`).
  3. Configurar os segredos locais via `dotnet user-secrets` e os de produção via **Azure App Service Configuration / Azure Key Vault**.

---

### SEC-02 — Rate Limiting Estrito por Endpoint Sensível (**Alta**)

- **Situação Atual:** `ApiPerformanceExtensions` aplica um único limite global (`100 req/min` em produção) para todas as rotas.
- **Risco:** Janela permissiva demais para ataques de *credential stuffing* / força bruta em login e varredura automatizada na rota pública de compartilhamento.
- **Ação Recomendada:**
  1. Registrar políticas nomeadas adicionais em `AddRateLimiter`:
     - **`auth`:** `5` a `10` requisições por minuto por IP em `/api/v1/auth/login`, `/api/v1/auth/register` e `/api/v1/auth/refresh`.
     - **`shared-public`:** `20` a `30` requisições por minuto por IP em `GET /api/v1/shared-checklists/{token:guid}`.
  2. Aplicar `[EnableRateLimiting("auth")]` e `[EnableRateLimiting("shared-public")]` nos respectivos controllers/actions.

---

### SEC-03 — `Cache-Control: no-store` em Respostas Sensíveis da API (**Alta**)

- **Situação Atual:** As respostas JSON de autenticação, checklist do usuário e checklist compartilhado não emitem cabeçalhos explícitos de controle de cache.
- **Risco:** Proxies intermediários ou cache de navegador reterem respostas descriptografadas em dispositivos compartilhados.
- **Ação Recomendada:**
  - Adicionar middleware ou filtro/atributo aplicando `Cache-Control: no-store, no-cache, must-revalidate` e `Pragma: no-cache` nas rotas `/api/v1/auth/*`, `/api/v1/checklists/*` e `/api/v1/shared-checklists/*`.

---

### SEC-04 — Desabilitar Swagger / Scalar / OpenAPI em Produção (**Média-Alta**)

- **Situação Atual:** `WebApplicationExtensions.ConfigurePipeline` chama `app.UseSdkCorsAndDocumentation(...)` incondicionalmente em todos os ambientes.
- **Risco:** Exposição pública da especificação OpenAPI completa e rotas internas em ambiente de produção, facilitando reconhecimento automatizado.
- **Ação Recomendada:**
  - Condicionar `UseAndMapApiDocumentation(docs)` a `app.Environment.IsDevelopment()` (ou exigir autenticação/flag explícita `OpenApiDocumentation:Enabled = true` apenas em ambientes internos).

---

### SEC-05 — Proteção de `ForwardedHeaders` e `MaxDepth` no JSON (**Média**)

- **Situação Atual:** `RequestHeadersTimeoutSeconds: 30` já protege contra Slowloris no Kestrel, porém `ForwardedHeaders` sem `KnownProxies`/`KnownNetworks` restritos e `JsonDocument.Parse` sem limite explícito de profundidade podem ser endurecidos.
- **Ação Recomendada:**
  1. Em produção (Azure App Service / Nginx), restringir `ForwardedHeaders:KnownProxies` / `KnownNetworks` para impedir *spoofing* de `X-Forwarded-For` no particionamento por IP do Rate Limiter.
  2. Configurar `MaxDepth = 32` em `ConfigureHttpJsonOptions`, `JsonDocumentOptions` (`UpsertUserKinkChecklistRequestValidator` e `ChecklistCompletionService`) para mitigar *JSON nesting DoS*.

---

### SEC-06 — Cabeçalhos Complementares no `SecurityHeadersMiddleware` (**Média**)

- **Situação Atual:** `SecurityHeadersMiddleware` (`SmartCoreHub.Core.SDK`) já emite `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `X-XSS-Protection` e `Strict-Transport-Security`.
- **Ação Recomendada (SDK + API):**
  - Evoluir o middleware para incluir também:
    - `Permissions-Policy: geolocation=(), microphone=(), camera=()`
    - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` para respostas JSON da API (excetuando páginas HTML do Swagger em `Development`).

---

### SEC-07 — Expiração Opcional de Link Compartilhado (`ShareExpiresAtUtc`) (**Planejada — V2.x**)

- **Situação Atual:** O link GUID gerado em `POST /api/v1/checklists/current/share` permanece válido até o proprietário revogar (`DELETE /share`), regenerar (`Regenerate = true`) ou editar o checklist tornando-o incompleto.
- **Ação Recomendada:**
  1. Adicionar coluna `ShareExpiresAtUtc` (`timestamptz?`) em `kink_consent."UserKinkCheclists"`.
  2. Permitir seleção de validade opcional no `GenerateChecklistShareRequestDto` (ex.: `24h`, `7 dias`, `30 dias` ou `sem expiração`).
  3. Validar `ShareExpiresAtUtc == null || ShareExpiresAtUtc > DateTime.UtcNow` em `UserKinkChecklistRepository.GetByShareTokenAsync`.

---

## 4. Critérios de Aceite Gerais Quando Implementados

- Nenhum segredo real versionado em `appsettings*.json`.
- Testes de integração em `KinkConsentManager.API.Tests` comprovando `429 Too Many Requests` nas políticas `auth` e `shared-public`, presença de `Cache-Control: no-store`, bloqueio de documentação OpenAPI fora de `Development` e rejeição de JSON com profundidade `> 32`.
- Cobertura de testes mantida `100%` aprovada em `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`.
