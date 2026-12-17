# Correção: splash do diabinho preso em /dashboard no celular

Análise: [ANALISE_LOOP_LOADING_MOBILE_DASHBOARD.md](./ANALISE_LOOP_LOADING_MOBILE_DASHBOARD.md). Plano validado pelo especialista em 17/12/2026.

Evidência extra (17/12/2026, curl em produção): um `.js` inexistente responde **404 com `Cache-Control: max-age=14400`**, ou seja, o navegador guarda o 404 do main por 4 h e o reload não resolve. Cada push (inclusive só de docs) gera deploy novo e troca o hash do main.

Legenda: ⬜ pendente · 🟨 em andamento · ✅ concluído

## Visão geral

| Bloco | Status |
|---|---|
| 1. Watchdog de bootstrap (B2) | ✅ 17/12/2026 |
| 2. Cache do HTML das rotas no SWA (B1) | ✅ 17/12/2026 |
| 3. Trava anti-loop que falha fechada (B3) | ✅ 17/12/2026 |
| 4. Validação (auxiliar) e revisão (revisor) | ✅ 17/12/2026 — auxiliar APROVADO (217 suítes / 1461 testes, build e subida OK); revisor APROVADO COM RESSALVAS (sem bloqueantes; conferir no deploy a rota `/*.{...}` do SWA; avaliar timeout do watchdog 20 s → 30 s) |
| 5. Fora do repositório (PO) | ⬜ |

## Bloco 1 — Watchdog de bootstrap (B2)

- ✅ `frontend/public/boot-watchdog.v1.js` (ES5, arquivo externo com versão no nome; o nginx dá `immutable` a todo `.js`).
- ✅ `frontend/src/index.html`: `<script src="/boot-watchdog.v1.js">` síncrono no `<head>`.
- ✅ (helper em `core/utils/boot.helper.ts`) `frontend/src/main.ts`: remove o marcador `kcm_boot_retry` após o bootstrap e protege o acesso ao `sessionStorage`.
- ✅ Testes: `boot-watchdog.spec.ts` (novo), `index-html.spec.ts` (contrato atualizado), helper de boot do `main.ts`.

## Bloco 2 — Cache do HTML das rotas (B1)

- ✅ `frontend/public/staticwebapp.config.json`: rotas ordenadas, catch-all `/*` com `no-store` por último, sem cache longo em `.js`.
- ✅ Teste do contrato do `staticwebapp.config.json`.

## Bloco 3 — Trava anti-loop (B3)

- ✅ `chunk-reload.helper.ts`: `write` retorna `boolean`; sem gravação, não recarrega.
- ✅ `telemetry-error.handler.ts`: `createStorageChunkReloadGuard` devolve o resultado da gravação.
- ✅ Testes nos specs dos dois arquivos.

## Bloco 5 — Fora do repositório (decisão do PO)

- ⬜ Cloudflare: não guardar 404 em cache (borda e navegador) para `.js`/`.css`.
- ⬜ Workflow SWA: `paths-ignore` (`docs/**`, `**/*.md`, `backend/**`) e `concurrency`.
- ⬜ Pós-deploy: `curl -sI` em `/dashboard`, `/`, main atual, main inexistente, JSON de i18n, sitemap, robots e webmanifest.
