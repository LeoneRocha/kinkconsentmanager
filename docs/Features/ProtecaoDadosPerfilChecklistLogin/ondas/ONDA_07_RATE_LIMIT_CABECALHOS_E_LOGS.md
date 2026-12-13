# Onda 7 — Rate limit, cabeçalhos e logs

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Nenhuma (independente)  
**Migration:** Nenhuma  
**Status:** ✅ Concluído (`12/12/2026`)  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

> [!NOTE]
> Implementada em **12/12/2026** após confirmação explícita do usuário.

---

## 1. Objetivo

Endurecer a API contra abuso de autenticação e enumeração de links públicos, remover exposição de Swagger fora de Development, aplicar cabeçalhos HTTP de segurança e impedir vazamento de tokens/dados sensíveis nos logs. (Risco R-11; SEC-02, SEC-03, SEC-04, SEC-05, SEC-06.)

---

## 2. Escopo Backend

- **Rate limit (`AddRateLimiter` em `ApiPerformanceExtensions`):**
  - Política `auth` (5–10 req/min por IP) em `login`, `register`, `password/forgot`, `activate/resend`, `refresh`;
  - Política `shared-public` (20–30 req/min) em `shared-checklists`;
  - Resposta `429` + `Retry-After`;
  - `ForwardedHeaders` restrito (`KnownProxies`/`KnownNetworks`) para particionar pelo IP real no App Service (SEC-02, SEC-05).
- **Cabeçalhos de segurança:**
  - Rota pública: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow` (SEC-03);
  - Swagger/OpenAPI desligado fora de `Development` (SEC-04);
  - `Permissions-Policy` e CSP de API (SEC-06).
- **Logs (Serilog):**
  - Filtro/enricher mascarando segmentos `shared-checklists/{token}` e propriedades `ShareToken`, `Subject`, `AnswersJson`, `Metadata`, `Email`, `Login`;
  - `EnableSensitiveDataLogging` desligado em produção.

---

## 3. Escopo Frontend

Nenhum (apenas cabeçalhos do servidor; metas no navegador ficam na [Onda 8](./ONDA_08_SESSAO_E_ARMAZENAMENTO_NAVEGADOR.md)).

---

## 4. Testes e Critérios de Pronto

- **Testes:** `429` nas políticas, cabeçalhos presentes na resposta, token ausente nos logs (`AuthApiIntegrationTests`, `SharedChecklistsControllerTests`).

---

## 5. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O7-01 | [x] | Políticas `auth` e `shared-public` + `ForwardedHeaders` restrito (SEC-02, SEC-05) | R-11 | ✅ | 12/12/2026 — `ApiRateLimitingOptions` + `ApiRateLimitingExtensions` (`auth`: 10/min, `shared-public`: 30/min, `429` + `Retry-After`) + `ForwardedHeaders` restrito (`KnownProxies`/`KnownNetworks`) |
| O7-02 | [x] | `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag` na rota pública (SEC-03) | BE Onda 7 | ✅ | 12/12/2026 — `ApiSecurityHeadersMiddleware` em `/api/v1/shared-checklists/*` (inclusive em respostas `404` e `429`) |
| O7-03 | [x] | Swagger/OpenAPI só em Development (SEC-04); `Permissions-Policy` e CSP de API (SEC-06) | BE Onda 7 | ✅ | 12/12/2026 — `WebApplicationExtensions` bloqueia documentação em `Production` (`IsProduction()`) e libera fora de produção; `ApiSecurityHeadersMiddleware` (`Permissions-Policy` e `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`) |
| O7-04 | [x] | Redação de dados sensíveis no Serilog; `EnableSensitiveDataLogging` desligado | BE Onda 7 | ✅ | 12/12/2026 — `SensitiveDataRedactionEnricher` registrado em `Program.cs` + `EnableSensitiveDataLogging(false)` explícito em `DatabaseExtensions` |
| O7-05 | [x] | Testes: 429, cabeçalhos e token ausente nos logs | BE Onda 7 | ✅ | 12/12/2026 — `SensitiveDataRedactionEnricherTests` (`Core.Tests` 482/482) + `RateLimitingAndLogRedactionIntegrationTests`, `SecurityMiddlewareIntegrationTests`, `SwaggerProductionAccessIntegrationTests`, `SharedChecklistsControllerTests` (`API.Tests` 111/111) |
