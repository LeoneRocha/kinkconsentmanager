# Onda 7 — Rate limit, cabeçalhos e logs

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Nenhuma (independente)  
**Migration:** Nenhuma  
**Status:** ⬜ Opcional / Aplicação futura (não implementar por enquanto)  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

> [!CAUTION]
> **REGRA PARA AGENTE DE IA — CONFIRMAÇÃO EXPLÍCITA OBRIGATÓRIA:**
> Esta onda é **OPCIONAL** e **NÃO deve ser implementada por enquanto**.
> Antes de escrever código, alterar middlewares (`AddRateLimiter`, `ForwardedHeaders`, cabeçalhos HTTP, Swagger ou filtros/enrichers do Serilog) ou mexer em qualquer arquivo referente à Onda 7, o agente de IA **DEVE parar e solicitar confirmação explícita do usuário** de que deseja prosseguir com esta implementação.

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
| O7-01 | [ ] | Políticas `auth` e `shared-public` + `ForwardedHeaders` restrito (SEC-02, SEC-05) | R-11 | ⬜ | |
| O7-02 | [ ] | `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag` na rota pública (SEC-03) | BE Onda 7 | ⬜ | |
| O7-03 | [ ] | Swagger/OpenAPI só em Development (SEC-04); `Permissions-Policy` e CSP de API (SEC-06) | BE Onda 7 | ⬜ | |
| O7-04 | [ ] | Redação de dados sensíveis no Serilog; `EnableSensitiveDataLogging` desligado | BE Onda 7 | ⬜ | |
| O7-05 | [ ] | Testes: 429, cabeçalhos e token ausente nos logs | BE Onda 7 | ⬜ | |
