# Levantamento Funcional e Técnico — StatusPages (páginas de status e erro com o diabinho)

**Projeto:** KinkConsentManager · **Feature:** `StatusPages`
**Referências:** `PLANO_IMPLEMENTACAO_FRONTEND.md`, `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`, `docs/Features/EditorChecklist/PLANO_IMPLEMENTACAO_FRONTEND.md` (§2.3)
**Atualizado em:** 16/12/2026

## 1. Objetivo

Dar um destino claro, elegante e bem-humorado para os estados de exceção do app, usando o mascote diabinho (mesmo universo visual do loading animado):

- rota inexistente (404);
- área sem permissão (403), preparada para papéis futuros (editor, admin);
- erro grave (fatal), com mensagem e código de suporte;
- avisos de rede/serviço (offline, manutenção, 429) e de sessão expirada, sem tirar a pessoa do meio do preenchimento do checklist.

## 2. Decisões do PO

| Tema | Decisão |
|---|---|
| 404 | A rota `**` renderiza a página **no mesmo endereço**, sem redirect, com `noindex`. |
| 403 | `/forbidden`, protegido por `roleGuard` (`canActivate` + `data.roles`). Não usar `canMatch`, que cairia no `**`. |
| Erro grave | `/error?code=KCM-...`, **só para erros fatais**, com trava anti-loop e sem dado sensível. Falha no bootstrap: painel estático HTML+CSS no `index.html`. |
| Offline, manutenção (503 ou API inalcançável) e 429 | **Banner no topo** (`app-status-banner`), não página. O 429 mostra contagem regressiva a partir do `Retry-After`. |
| Sessão expirada | Rota que exige login: `/signin?returnUrl=<path>&reason=expired`, com o diabinho dormindo. Rota pública: aviso no banner com CTA "Entrar", sem redirect. `returnUrl` sanitizado contra open redirect. |
| Papéis | `AppRole = 'user' \| 'editor' \| 'admin'`; `AuthUser.roles?` opcional (a API ainda não envia). `AuthService.roles` e `hasAnyRole`. O guard é só UX; a autorização real é do backend. |
| Mascote | `shared/components/app-mascot` com 7 poses (`lost`, `forbidden`, `error`, `offline`, `maintenance`, `rate-limit`, `sleepy`). Fora do barrel, carga lazy. O `app-loading` fica intocado. |
| Rotas | Só em inglês (`/forbidden`, `/error`), sem aliases em português. |
| i18n | Namespace novo `assets/i18n/pages/status/{pt-BR,en-US,es-ES}.json`, registrado no `CompositeTranslateLoader`. |
| Config | Bloco `resilience` em `core/config/ui-behavior.json`, sem override de build. |
| Decisões revisadas (2026-12-17) | (1) noindex vem de `data.seo` (`NOINDEX_ROUTE_DATA`) aplicado pelo listener de SEO nas rotas `**` e `/forbidden`; `SeoMetaService.applyNoIndex()` fica só no `/error` (defesa em profundidade). (2) O banner de sessão expirada só aparece quando a sessão expira **durante o uso**; no bootstrap com hint rejeitado a dica é limpa em silêncio. (3) Papéis só no frontend: a API ainda não envia `roles`, e o `roleGuard` é só UX. |
| Tamanho | Mascote e textos responsivos (desktop Full HD ou maior e mobile, um pouco maiores que o loading). |

## 3. Estado atual do código (antes da feature)

- **Rota `**`:** `frontend/src/app/app.routes.ts` termina com `{ path: '**', redirectTo: '' }`; rota desconhecida cai silenciosamente na landing.
- **Guards:** `core/guards/auth.guard.ts` e `terms-acceptance.guard.ts`; `AUTH_REQUIRED_ROUTE_URLS` em `auth-required-routes.ts`. Não existe guard de papéis; o `adminGuard` previsto no EditorChecklist ainda não foi implementado.
- **`TelemetryErrorHandler`** (`core/services/telemetry-error.handler.ts`): registra no `TelemetryService`, loga no console e tenta reload único em falha de chunk. Não redireciona nem contabiliza erros.
- **`chunk-navigation-error.handler`** (`withNavigationErrorHandler`): em falha de chunk numa navegação recarrega uma vez direto na URL pretendida.
- **`chunk-reload.helper`** (`core/utils`): guard de reload único via `StorageService` (sessão).
- **`authInterceptor`** (`core/interceptors/auth.interceptor.ts`): anexa `Bearer` na API e faz refresh deduplicado em 401. Não trata 429, 503 nem status 0.
- **Sem service worker** (PWA só com manifesto) e **sem serviço de SEO**: o único ajuste de `robots` é local em `shared-checklist-page`. `index.html` traz `<meta name="robots" content="index, follow">`.
- **Loading:** `app-loading` e `ui-behavior.json` (`loading`, `uiMotion`, `workerLoading`) já existem; o mascote das páginas reaproveita a linguagem visual.

## 4. Investigações no backend e no host (sem alterações)

### 4.1 Endpoint de health
Sim. A API expõe **`GET /health`** (liveness, 200 enquanto o processo vive) e **`GET /ready`** (readiness, 503 enquanto o banco está em modo degradado, 200 após recuperação), via `MapBasicLiveness()` e `MapDatabaseReadiness<KinkConsentManagerDbContext>()` em `backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs` (SDK). Coberto por `StartupResilienceIntegrationTests`. Não há `MapHealthChecks` do ASP.NET. Uso previsto: sondagem do banner de manutenção (`/ready` 503 = manutenção; `/health` para distinguir "API fora" de "banco degradado"). O caminho depende do host/base da API (`apiBaseUrl`); ver risco de CORS abaixo.

### 4.2 Cabeçalho de correlação
Sim. O pipeline do SDK inclui `CorrelationId` middleware e a resposta traz **`X-Correlation-Id`** (asserção em `SecurityMiddlewareIntegrationTests`). O `GlobalExceptionMiddleware` devolve `ErrorResponse` JSON padronizado logando o correlation id. Não há ProblemDetails com `traceId` nem uso de `TraceIdentifier` no código do projeto. O código de suporte pode usar o `X-Correlation-Id` **se** ele estiver exposto via CORS (`Access-Control-Expose-Headers`): o `CorsHostingOptions` do SDK tem `ExposedHeaders`, mas o `appsettings.json` só define `Cors.AllowedOrigins`. A confirmar no B6; sem exposição, o código `KCM-...` será gerado no cliente.

### 4.3 HTTP 404 real no host
Hoje o host devolve **200 + `index.html`** para qualquer rota desconhecida:
- `frontend/public/staticwebapp.config.json`: `navigationFallback.rewrite = /index.html`, sem `responseOverrides`.
- `frontend/nginx.conf`: `location /` com `try_files $uri $uri/ /index.html;`.

Opções para 404 real (**não aplicadas**, fora de escopo): (a) Azure Static Web Apps: `responseOverrides` mapeando `404` para a página, o que exigiria uma lista de rotas válidas no `navigationFallback.exclude`/regras de rota; (b) Nginx: `map`/`location` com lista de rotas válidas e `error_page 404 /index.html` com `=404`. Ambas exigem manter uma lista de rotas sincronizada com `app.routes.ts` (acoplamento e risco de 404 falso). Por isso a 404 do SPA usa `noindex` em vez de status HTTP.

## 5. Riscos e mitigações

| Risco | Mitigação |
|---|---|
| Loop de redirecionamento para `/error` | Trava `fatalRedirectWindowMs` (um redirect por janela), `/error` e `/signin` nunca redirecionam para si, contador só de fatais. |
| Falsos positivos de 5xx e CORS | Só conta 5xx repetidos na janela (`fatalServerErrorThreshold`); 503 vai para banner; status 0 só vira "API inalcançável" após `apiUnreachableThreshold` e com `navigator.onLine` verdadeiro. CORS mal configurado aparece como status 0: o banner de manutenção não pode ser disparado por sondagem cross-origin sem `/health` liberado. |
| Tela preta (falha antes do Angular subir) | Painel estático HTML+CSS no `index.html`, sem JS do app, exibido só se o bootstrap falhar. |
| LGPD | Código `KCM-...` sem PII, sem stack, sem URL com query, sem dado do checklist; `returnUrl` sem token; telemetria já sanitizada. |
| Bundle inicial | Mascote e páginas em lazy; só `app-status-banner` e a lógica de resiliência entram no shell, mantendo-os mínimos. |
| `noindex` não restaurado | `SeoMetaService.applyNoIndex(destroyRef)` restaura o `robots` original no destroy; teste cobre o caso. |
| Open redirect em `returnUrl` | Sanitização: só caminhos internos começando por `/` e sem `//` nem esquema. |
| Perder o checklist em preenchimento | Offline/manutenção/429/sessão expirada em rota pública são banners, não páginas; o rascunho segue no aparelho. |

## 6. Fora de escopo

- Service worker / PWA offline completo.
- Alterações no backend (health, ProblemDetails, expor `X-Correlation-Id`, enviar `roles`).
- HTTP 404 real no host (ver §4.3, só registrado).
- Mascotes sazonais nas páginas de status.
- Páginas próprias para offline, manutenção e 429 (decisão: banner).
- Aliases em português para `/forbidden` e `/error`.

## 7. Contratos entregues no BLOCO 1

- `APP_ROUTE_SEGMENTS/URLS/COMMANDS.forbidden|error` e `APP_ROUTE_TITLES.forbidden|error|notFound`.
- `UiBehaviorConfig.resilience` (`AppResilienceConfig`) em `ui-behavior.json`; o `ui-behavior-config-updater.js` não toca nesse bloco.
- Namespace i18n `pages/status` (chaves `ui.status*` planas, únicas entre namespaces, como exige o `check:i18n`).
- `SeoMetaService` (`setNoIndex`, `restoreRobots`, `applyNoIndex`).
