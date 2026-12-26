# Checklist de Implementação e Progresso: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.1 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status geral:** ⬜ Implementação não iniciada (0 de 38 tarefas). Levantamento, planos e protótipo visual prontos.
**Próximo passo:** validar as [decisões pendentes (D1 a D6)](#4-decisões-pendentes) e iniciar em paralelo as ondas **BE-1** (contratos/opções backend) e **FE-1** (enum + componente isolado de categorias).
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Protótipo Visual](./prototipo-contato.html)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada tarefa ou onda.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["Decisões do PO (D1 a D6)"] --> BE1
  DEC --> FE1
  subgraph BE ["Backend (.NET 10)"]
    BE1["BE-1 Contratos, Opções e i18n"] --> BE2["BE-2 PoW, Anti-Flood >3/min e Sanitização"] --> BE3["BE-3 AccountEmailDispatchService, Template e Controller V1"] --> BE4["BE-4 Testes NUnit e Build Release"]
  end
  subgraph FE ["Frontend (Angular 22)"]
    FE1["FE-1 Enum + ContactCategorySelect (4+1)"] --> FE2["FE-2 ToastUiEditor + 5 Plugins (4+1)"] --> FE3["FE-3 PowChallenge Zero-Tracking (4+1)"] --> FE4["FE-4 Página /contact, Rotas e Footer"] --> FE5["FE-5 Testes Jest, i18n e Build Prod"]
  end
  BE3 --> FE4
  BE4 --> QA["FECHAMENTO: QA Integrado (sem SMTP real)"]
  FE5 --> QA
```

---

## 2. Painel de Progresso

| Onda | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| BE-1 Contratos, Opções, Enum e Localization | 5 | 0 | ⬜ |
| BE-2 Anti-Bot PoW, Anti-Flood (> 3/min) e Sanitização | 5 | 0 | ⬜ |
| BE-3 `AccountEmailDispatchService`, Template e Controller V1 | 5 | 0 | ⬜ |
| BE-4 Testes NUnit e Verificação Backend | 4 | 0 | ⬜ |
| FE-1 Enum + Componente Isolado `ContactCategorySelect` | 4 | 0 | ⬜ |
| FE-2 Componente Isolado `ToastUiEditor` + 5 Plugins | 5 | 0 | ⬜ |
| FE-3 Componente Isolado `PowChallenge` Zero-Tracking | 3 | 0 | ⬜ |
| FE-4 Página `/contact`, API Service, Rotas e Footer | 4 | 0 | ⬜ |
| FE-5 Testes Jest, `check:i18n`, Prettier e Build Prod | 3 | 0 | ⬜ |
| **Total** | **38** | **0** | **⬜** |

---

## 3. Detalhamento das Tarefas

### Onda BE-1 — Contratos, Opções, Enum e Localization
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-01 | Criar `ContactSupportOptions` (`RecipientEmail`, `TemplateKey`, limites, janela 60s, máx. 3 envios, PoW) | Plano BE §2.1 | ⬜ | — |
| FC-02 | Criar enum `ContactSupportCategory` alinhado 1:1 com o frontend (10 categorias) | Plano BE §2.1 | ⬜ | — |
| FC-03 | Criar DTOs (`ContactChallengeDto`, `ContactSubmissionRequestDto`, `ContactSubmissionResultDto`, `ContactEmailPayload`) e FluentValidation | Plano BE §2.1 | ⬜ | — |
| FC-04 | Adicionar recursos `.resx` (`ContactMessages.resx`, `.pt-BR.resx`, `.es-ES.resx`) e `ContactMessageKeys.cs` | Plano BE §2.1 | ⬜ | — |
| FC-05 | Registrar políticas `ContactSubmit` (5/60s) e `ContactChallenge` (30/60s) em `ApiRateLimitingOptions.cs` | Plano BE §2.1 | ⬜ | — |

### Onda BE-2 — Segurança: Anti-Bot PoW, Anti-Flood (> 3 envios/min) e Sanitização
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-06 | Implementar `ContactChallengeService` (emissão SHA-256 PoW assinado HMAC, expiração, tempo mínimo 3s, honeypot e anti-replay no cache) | Plano BE §2.2 | ⬜ | — |
| FC-07 | Implementar `ContactAntiAbuseService` com extração de IP real (`ForwardedHeaders`), `OriginFingerprint` HMAC e `ContentHash` normalizado | Plano BE §2.2 | ⬜ | — |
| FC-08 | Implementar janela móvel de 60s via `IResilientMultiTierCacheService` (perfil `ContactAntiAbuse`), bloqueando do 4º envio em diante com `429` + `Retry-After` | Plano BE §2.2 | ⬜ | — |
| FC-09 | Implementar `ContactMarkdownSanitizer` (`Markdig` com `.DisableHtml()` + allowlist estrita bloqueando `<script>`, `<iframe>`, `javascript:` e `<img>` externos) | Plano BE §2.2 | ⬜ | — |
| FC-10 | Configurar `UseForwardedHeaders` confiável para Azure Container Apps e perfil `ContactAntiAbuse` em `MultiTierCache:Profiles` | Plano BE §2.2 | ⬜ | — |

### Onda BE-3 — `AccountEmailDispatchService`, Template e Controller V1
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-11 | Estender `IAccountEmailDispatchService` e `AccountEmailDispatchService` com `SendContactSupportMessageAsync(...)` reaproveitando `DispatchAsync` e Polly | Plano BE §2.3 | ⬜ | — |
| FC-12 | Implementar `ContactSupportService` orquestrando validação, desafio, anti-flood, sanitização e despacho sem logar PII | Plano BE §2.3 | ⬜ | — |
| FC-13 | Registrar serviços e `ContactSupportOptions` em `AccountNotificationExtensions.AddAccountNotifications(...)` | Plano BE §2.3 | ⬜ | — |
| FC-14 | Criar `ContactController` V1 (`GET /api/v1/contact/challenge`, `POST /api/v1/contact`) com `[AllowAnonymous]`, `[EnableRateLimiting]` e `[RequestSizeLimit]` | Plano BE §2.3 | ⬜ | — |
| FC-15 | Criar templates HTML `docs/others/tamplateemail/kcm_ContactSupportMessage/` em `pt-BR`, `en-US` e `es-ES` seguindo `README.md` | Plano BE §2.3 | ⬜ | — |

### Onda BE-4 — Testes NUnit e Verificação Backend (sem SMTP real)
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-16 | Testes NUnit AAA de `ContactAntiAbuseServiceTests` (1–3 permitidos, 4º bloqueado `429` + `Retry-After`, expiração 60s, normalização) | Plano BE §3 | ⬜ | — |
| FC-17 | Testes NUnit AAA de `ContactChallengeServiceTests` e `ContactMarkdownSanitizerTests` | Plano BE §3 | ⬜ | — |
| FC-18 | Testes NUnit AAA de `AccountEmailDispatchServiceTests` e `ContactControllerTests` (com mock de `INotificationDispatchClient`, **nunca** SMTP real) | Plano BE §3 | ⬜ | — |
| FC-19 | Rodar `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release` verdes | Plano BE §3 | ⬜ | — |

### Onda FE-1 — Enum + Componente Isolado `ContactCategorySelectComponent`
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-20 | Criar `ContactSupportCategory` enum e catálogo tipado (10 categorias com ícones e chaves i18n) | Plano FE §2.1 | ⬜ | — |
| FC-21 | Criar `ContactCategorySelectComponent` isolado em `shared/components/contact-category-select/` no padrão 4+1 (`OnPush`, signals, `radiogroup` acessível) | Plano FE §2.1 | ⬜ | — |
| FC-22 | Adicionar chaves i18n completas do contato e categorias em `pt-BR`, `en-US` e `es-ES` | Plano FE §2.1 | ⬜ | — |
| FC-23 | Criar testes Jest AAA de `ContactCategorySelectComponent` usando `fixture.componentRef.setInput(...)` | Plano FE §2.1 | ⬜ | — |

### Onda FE-2 — Componente Isolado `ToastUiEditorComponent` + 5 Plugins
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-24 | Adicionar `@toast-ui/editor` e os 5 plugins (`chart`, `code-syntax-highlight`, `color-syntax`, `table-merged-cell`, `uml`) ao `package.json` e `allowedCommonJsDependencies` no `angular.json` | Plano FE §2.2 | ⬜ | — |
| FC-25 | Criar `ToastUiEditorComponent` isolado em `shared/components/toast-ui-editor/` (4+1, `OnPush`, lazy import, `afterNextRender`, `destroy`) | Plano FE §2.2 | ⬜ | — |
| FC-26 | Neutralizar envio remoto do plugin `uml` (`plantuml.com`) para respeitar política zero-tracking e desabilitar `addImageBlobHook` | Plano FE §2.2 | ⬜ | — |
| FC-27 | Sincronizar CSS do Toast UI com os 4 temas do KCM (`sober`, `light`, `dark-mono`, `dark-red`) + alto contraste | Plano FE §2.2 | ⬜ | — |
| FC-28 | Criar ambient types `toast-ui-editor.d.ts` (se necessário para TS 6.0.2) e mock Jest reutilizável | Plano FE §2.2 | ⬜ | — |

### Onda FE-3 — Componente Isolado `PowChallengeComponent` Zero-Tracking
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-29 | Criar Web Worker / utilitário SHA-256 (`crypto.subtle`) para resolver o desafio PoW sem travar a thread principal | Plano FE §2.3 | ⬜ | — |
| FC-30 | Criar `PowChallengeComponent` isolado em `shared/components/pow-challenge/` (4+1, `OnPush`, estados ocioso/calculando/verificado/expirado/erro) | Plano FE §2.3 | ⬜ | — |
| FC-31 | Criar testes Jest AAA de `PowChallengeComponent` | Plano FE §2.3 | ⬜ | — |

### Onda FE-4 — Página `/contact`, API Service, Rotas e Footer
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-32 | Criar `ContactApiService` (`getChallenge()`, `submitContact()`) com tratamento tipado de `202`, `400`, `429` (`Retry-After`) e `503` | Plano FE §2.4 | ⬜ | — |
| FC-33 | Criar `ContactPageComponent` em `features/contact/pages/contact-page/` (4+1, `OnPush`, pré-preenchimento opcional se autenticado, honeypot, countdown `429`) | Plano FE §2.4 | ⬜ | — |
| FC-34 | Registrar `/contact` e alias `/contato` em `core/routes/` e `app.routes.ts` (lazy-loaded) | Plano FE §2.4 | ⬜ | — |
| FC-35 | Adicionar link `contact` na coluna `support` de `SHELL_FOOTER_COLUMNS` e CTA na página `/help` | Plano FE §2.4 | ⬜ | — |

### Onda FE-5 — Testes Jest, i18n, Prettier e Build Prod
| ID | Tarefa | Referência | Status | Data |
|---|---|---|:---:|:---:|
| FC-36 | Criar testes Jest AAA de `ContactPageComponent` e `ContactApiService` | Plano FE §3 | ⬜ | — |
| FC-37 | Rodar `npx.cmd tsc -p tsconfig.app.json --noEmit`, `npx.cmd tsc -p tsconfig.spec.json --noEmit`, `npx.cmd prettier --check` e `npm.cmd run check:i18n` | Plano FE §3 | ⬜ | — |
| FC-38 | Rodar `npm.cmd run test:ci` e `npm.cmd run build:prod` verdes | Plano FE §3 | ⬜ | — |

---

## 4. Decisões Pendentes

| Código | Decisão | Recomendação padrão |
|---|---|---|
| **D1** | Endereço de destino `ContactSupport:RecipientEmail` por ambiente (Dev/Hom/Prod) | Configurar via variável de ambiente no Azure Container App; nunca commitar em `appsettings.json` |
| **D2** | Manter campo opcional **E-mail para retorno** além de **Nome / Perfil / Login (opcional)**? | **Sim** (opcional, nunca persistido em banco), para que o suporte consiga responder ao usuário quando ele desejar |
| **D3** | Comportamento do plugin `@toast-ui/editor-plugin-uml` | Desabilitar `rendererURL` externo (`plantuml.com`) mantendo apenas bloco de código PlantUML local, preservando zero-tracking |
| **D4** | Manter `support-feedback-page` (Tally com senha) em paralelo ou substituir depois? | Manter em paralelo inicialmente (feature flag já existe) |
| **D5** | Dificuldade inicial do PoW (`maxNumber` = `200_000`, ~200ms) | Ajustável via `ContactSupport:ChallengeMaxNumber` sem redeploy de código |
| **D6** | Limite global por IP para conteúdos diferentes (`contact-submit`) | 5 requisições por 60 segundos por IP (complementa o bloqueio de > 3 envios iguais em 60s) |
