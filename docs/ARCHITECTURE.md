# Arquitetura — KinkConsentManager

Documentação centralizada da arquitetura, princípios, camadas, padrões, decisões técnicas, contratos genéricos e boas práticas do **KinkConsentManager**.

---

## Índice

1. [Visão Geral e Objetivos](#1-visão-geral-e-objetivos)
2. [Princípios e Padrões](#2-princípios-e-padrões)
3. [Estrutura de Camadas do Repositório](#3-estrutura-de-camadas-do-repositório)
4. [Diagrama de Arquitetura](#4-diagrama-de-arquitetura)
5. [Detalhamento das Camadas](#5-detalhamento-das-camadas)
6. [Padrões, Segurança e Decisões Técnicas](#6-padrões-segurança-e-decisões-técnicas)
7. [Exemplos de Código](#7-exemplos-de-código)
8. [FAQ](#8-faq)
9. [Links Úteis](#9-links-úteis)
10. [Catálogo de Tecnologias e Recursos](#10-catálogo-de-tecnologias-e-recursos)
11. [Funcionalidades de negócio](#11-funcionalidades-de-negócio)

---

## 1. Visão Geral e Objetivos

O **KinkConsentManager** é uma plataforma *privacy-first* (arquitetura **Zero-Knowledge** no cliente) voltada para preenchimento guiado, visualização estruturada e exportação segura de checklists de limites e consentimento.

- **Escopo oficial da V1 (implementado em `frontend/`):**
  - Aplicação SPA **100% client-side** em **Angular 22** (Standalone Components, Signals e execução *zoneless*), com **Angular Material 22.3**, **Font Awesome 7**, `sweetalert2`, `@popperjs/core` e tipografia `Nunito`.
  - Registro global de rotas (`core/routes/app-routes.config.ts`) com rotas modulares por página carregadas sob demanda (*lazy loading*): `/explore` (tela Explore, com a seção **Ferramentas**; `/dashboard` redireciona para ela preservando query e fragmento), `/checklist` (escolha da edição e do modo + importação JSON), `/checklist/fill` (preenchimento protegido por `checklistFillGuard`), `/checklist/export` (prévia e exportação) e `/profile` (preferências autenticadas com `authGuard`). O Glossário público fica em `/glossary` (§5.3).
  - Tela inicial de entrada em `/checklist` (`ChecklistModeSelectorComponent`) com atalho **Começar a preencher** no **Modo Clássico**, seção **Modos de preenchimento** com descrição e guia **Como preencher** dos 4 modos, e opção de **Importar JSON** em background.
  - Arquitetura **Schema-Driven UI** (`checklist-v1.json` com **6 escalas**, incluindo **`not_applicable` — *Não se aplica***, além de metadados **`participantRoles`** e **`groupId`** em todos os grupos e itens preparando futuros questionários específicos), completamente separada dos dicionários de internacionalização (`@ngx-translate/core` 18 + `CompositeTranslateLoader` em `pt-BR`, `en-US` e `es-ES`, com `questions/groups/` e `questions/` isolados e chaves estáticas de UI sincronizadas via `check:i18n`).
  - Quatro modos complementares de preenchimento inline ordenados por prioridade de uso: *Preenchimento Rápido* (`QuickFillWizardModalComponent`, um passo por pergunta, com atalhos `1–6` e `Q W E R T Y`, marcado como **Bom no celular**), *Guiado (Passos)* (`ChecklistStepperComponent` + `ChecklistStepRailComponent` com validação de conclusão e Revisão Final), *Modo Clássico* (`ClassicKinkSheetComponent`) e *Página Única* (`FullViewContainerComponent`).
  - Cabeçalho, seção recolhível de **Visualização** (`ChecklistViewSectionComponent`), barra de **Progresso**, seção recolhível de **Categorias** (só na Página Única), **Steps** e **Legenda da Escala** (seção própria recolhível, `ChecklistLegendSectionComponent`) unificados em bloco `sticky` único no topo com rolagem externa nativa do navegador em telas `>= 1024px` (abaixo disso, e no Preenchimento Rápido em qualquer largura, o bloco rola junto com a página, para não encobrir a pergunta; o salto por categoria desconta só o cabeçalho do app), e navegação direta ao `/explore` pelo clique em `.app-shell__brand-title` no topo.
  - Controles globais de acessibilidade audiovisual (`AccessibilityService`: leitura por foco `(focusin)`, Web Speech API, legendas visuais ao vivo, alto contraste WCAG AAA, tamanho de fonte, redução de animações, `alt` em imagens e `[attr.title]` nos 31 templates), sistema modular de **3 temas fixos** por tokens (`core/themes/`: *Sóbrio Preto & Branco com azul e degradê*, *Claro Vermelho* e *Escuro Vermelho*, via `ThemeService` com autodetecção inicial de `prefers-color-scheme`), autodetecção inicial de idioma (`navigator.languages` / `navigator.language`) no `provideAppInitializer` e padronização visual de botões (verde habilitado / cinza desabilitado em formulários vs. transparente e vazado em botões de navegação e entrada).
  - Persistência local resiliente com criptografia Web Crypto AES-GCM 256-bit com chave não extraível em IndexedDB (`CryptoService`, `IndexedDbCryptoKeyStore`, `ChecklistAutosaveService`, `BrowserStorageRepository`, `LocalStoragePersistenceService`), salvamento condicional apenas quando há alterações pendentes e zero envio de respostas a servidores; sessão autenticada com `accessToken` apenas em memória (`AuthService`) e `refreshToken` em cookie `HttpOnly` (`AuthCookieService`).
  - Prévia em 3 seções (**1. Escolha do estilo**, **2. Exporte seu checklist**, **3. Backup**, só o download; a restauração fica na tela inicial do checklist) e processamento em Web Worker unificado (`core/workers/`, com delay configurável por env `WORKER_LOADING_DELAY_MS` padrão `3000ms`, gravado em `core/config/ui-behavior.json`): **imagem** (Moderna em JPEG, captura de `1600px`; Clássica em PNG, `1360px`), **PDF programático** (`pdfmake`), **XLSX** OOXML modular (layouts Moderno pastel e Clássico paisagem), **Imprimir** (`window.print()` + `@media print`), **JSON Draft** e **CSV UTF-8 com BOM**.
  - Camada genérica de contratos e acesso a dados já preparada (`ICrudOperations`, `BaseDataService`, `BaseCrudService`, `BaseCrudRepository`) para futura evolução modular. O catálogo do checklist é acessado por `ChecklistCatalogService`; `ISchemaRepository` é apenas fachada de compatibilidade.
- **Backend V2 (implementado em `backend/`):**
  - API **.NET 10** (`KinkConsentManager.API`) + Core (Domain / Infrastructure / Service) com NuGet `SmartCoreHub.Core.SDK`, PostgreSQL/Supabase (EF Core 9, schema `kink_consent`).
  - Auth (cadastro/login, JWT HS512, refresh com rotação), sync de checklist criptografado (`AnswersJson` Zstd + AES-GCM), perfil opcional (`UserKinkProfiles` + `GET`/`PUT api/v1/profile`) e compartilhamento público por token em tabela `UserKinkChecklistShares` (free = 1 link ativo; opt-in `IncludeProfile` + snapshot `ProfileSnapshotJson`).
  - **Formulário Público de Contato (`/contact`, alias `/contato`, API `/api/v1/contact`):** endpoints anônimos `GET challenge` (`no-store`) e `POST` (`multipart/form-data` até 1 MB, payload JSON até 64 KB). Proteção por honeypot silencioso, PoW `SHA-256(UTF8("{salt}:{number}"))` assinado via `IIdentifierHasher`, consumo único e janela móvel atômica `3/60 s` e teto de `10` envios por hora por origem (IP), antes do teto global de `60/h`, em memória (`IContactSubmissionGuard`, válido para 1 réplica), políticas HTTP `contact-submit` (`5/60 s`) e `contact-challenge` (`30/60 s`), CORS aplicado antes do limitador e do limite de tamanho (o navegador lê 429 e 413 e o preflight não consome cota), validação pelo pipeline CQRS (`IHasValidationPayload`), descrição enviada como texto simples na variável `MessageText` (quem codifica HTML é o SmartCoreHub), limite de `16.384` por variável, imagens desativadas (`contactForm.images.enabled` e `ContactSupport__Images__Enabled` em `false`; `ContactMarkdownRenderer` e `IContactImageProcessor` ficam fora do envio, para uso futuro) e despacho dedicado `IContactEmailDispatchService` (15 s / 1 retentativa). Decisão **D13**: o frontend usa editor Markdown acessível próprio sem `@toast-ui/editor` devido ao `DOMPurify 2.3.3` vulnerável embutido.
  - Cache resiliente em 2 níveis do share (`CacheConfig` + `ChecklistSharing:MultiTierCache`, fallback `ChecklistSharing:Cache`): proteção única `Zstd` + `AesGcm` (`Protection:CryptographyKey` 32 bytes Base64) antes de gravar `ProtectedCacheEntry` em L1 `Memory` (`300s`) e L2 `Redis` TCP/TLS (`3600s`) protegido por Polly (circuit breaker compartilhado em leitura/escrita; remoção sempre tenta com 1 retry e sem breaker), chave `share:v3:{sha256}` e `ExpiresAtUtc` preservado. Leituras EF com `AsNoTracking`, Sonar isolado (`backend/sonar-project.properties`).
  - Roadmap restante (E2E Zero-Knowledge total, custom builder, contratos D/s, etc.): ver [Blueprint.md](./Blueprint.md).
- **O que a pessoa faz** está na [seção 11](#11-funcionalidades-de-negócio) e nas [regras de negócio](./README.md). Pacotes e versões estão no [README técnico](./README-TECNICO.md#dependências-de-runtime-do-frontend).

---

## 2. Princípios e Padrões

- **Zero-Knowledge & Privacy-First (V1):** nenhum dado preenchido pelo usuário sai do dispositivo na V1; zero chamadas externas de telemetria, zero renderização de HTML dinâmico bruto (`[innerHTML]`) e política CSP restrita em produção via Nginx.
- **Schema-Driven UI & i18n Desacoplado:** estrutura, ordem, tipos de questão e escalas residem no schema estático (`checklist-v1.json`); todos os textos legíveis residem nos dicionários modulares de [`frontend/src/assets/i18n/`](../frontend/src/assets/i18n/), validados por teste automatizado de paridade. A exceção à ordem do schema é a das perguntas dentro do grupo nas edições Mínima, Simplificada e Completa, alfabética pelo rótulo do idioma (§5.8).
- **SOLID & Separation of Concerns:** páginas inteligentes (*Smart Pages*) orquestram estado e serviços; componentes compartilhados (*Dumb Components*) permanecem desacoplados e orientados a `input()` / `output()`.
- **Regra dos 4+1 Arquivos:** todo componente possui pasta própria com `.component.ts`, `.component.html`, `.component.scss`, `.component.spec.ts` e barrel `index.ts`, com `ChangeDetectionStrategy.OnPush` e proibição de templates inline.
- **Repository Pattern & Camada CRUD Genérica:** contratos base reutilizáveis (`ICrudOperations`, `BaseDataService`, `BaseCrudService`, `ICrudRepository`, `BaseCrudRepository`) com `InjectionToken` (`CHECKLIST_CATALOG_ADAPTERS`, `CHECKLIST_CATALOG_DEFAULT_REQUEST`, `API_BASE_URL`, `createCrudRepositoryToken`). `SCHEMA_REPOSITORY_TOKEN` segue provido só como fachada de compatibilidade.
- **Reactive State com Angular Signals (`BaseStateService`):** estado imutável baseado em `signal()`, `computed()` e `asReadonly()`, em modo **Angular 22 zoneless**.

---

## 3. Estrutura de Camadas do Repositório

### 3.1 Mapa da Raiz

```text
kinkconsentmanager/
├── .devcontainer/                 # Ambiente padronizado (frontend + backend)
├── docs/                          # Documentação (arquitetura, diretrizes, features, guias FE/BE, referências históricas)
├── frontend/                      # SPA Angular 22 (Checklist & Export) + Docker/Nginx/Jest/Sonar
├── backend/                       # API .NET 10 + Core (Auth, Sync, Share) + NUnit/Sonar
└── ci-cd/                         # Pipelines Azure/GitHub/GitLab e guias App Service
```

### 3.2 Camadas Internas do Frontend (`frontend/src/app/`)

```text
frontend/src/app/
├── app.component.{ts,html,scss,spec.ts}   # App Shell (leitura audiovisual por focusin, header/footer/overlay globais, RouterOutlet)
├── app.config.ts                          # Providers globais (Router, HttpClient, TranslateService, CHECKLIST_CATALOG_ADAPTERS, SCHEMA_REPOSITORY_TOKEN de compatibilidade)
├── app.routes.ts                          # Roteamento raiz lazy (redireciona /dashboard para /explore; `**` renderiza a página 404 sem redirect; `/forbidden` e `/error` lazy)
├── core/
│   ├── models/                            # Contratos imutáveis, Schema, Respostas/ChecklistViewMode, ExportConfig, CrudModels e __tests__
│   ├── repositories/                      # catalog-adapters/StaticJsonCatalogAdapter, ISchemaRepository (fachada de compatibilidade), BrowserStorageRepository, UserPreferencesRepository, ICrudRepository, BaseCrudRepository
│   ├── routes/                            # APP_ROUTE_SEGMENTS, APP_ROUTE_URLS, APP_ROUTE_COMMANDS, APP_ROUTE_TITLES
│   ├── storage/                           # StorageTarget, IStorageAdapter/ISyncStorageAdapter, STORAGE_ADAPTERS, LocalStorageAdapter, SessionStorageAdapter, IndexedDbAdapter (Structured Clone), MemoryStorageAdapter, provideStorageAdapters()
│   ├── themes/                            # ThemeColorTokens, THEME_CSS_VAR_MAP, THEME_PRESETS ('sober', 'light', 'dark')
│   ├── workers/                           # background-tasks.worker.ts, processors (draft, csv, pdf, xlsx + xlsx/ submódulos Moderno & Clássico) e worker factory
│   └── services/                          # BaseStateService, BaseDataService, BaseCrudService, ChecklistStateService, ChecklistAutosaveService, CryptoService, I18nService, LocaleCatalogService, ThemeService, AccessibilityService, BackgroundTaskWorkerService, DraftImportWorkerService, NotificationService, SweetAlertService, UiFeedbackHostService, TelemetryService
├── layouts/                               # AppHeaderComponent (logo + menu 3 temas + idioma + painel de acessibilidade), AppFooterComponent, AppAccessibilityOverlayComponent
├── shared/
│   ├── components/                        # Dumb Components (4+1): app-icon, confirm-dialog, dynamic-question-item, full-grid-preview, app-loading, import-loading-overlay, legend-bar, popper-popover, popup-host, progress-indicator, scale-selector, sweet-alert-trigger, toast-container
│   └── pipes/                             # SchemaTranslatePipe (resolução reativa de chaves do schema)
└── features/
    ├── auth/                              # rotas de conta (/signin, /sign_up, ativação e recuperação)
    ├── dashboard/                         # dashboard.routes.ts e DashboardPageComponent (seção Ferramentas com os cartões Checklist e Glossário)
    ├── checklist/                         # checklist.routes.ts, guards (checklistFillGuard), ChecklistStartPageComponent (/checklist), ChecklistPageComponent (/checklist/fill), ChecklistModeSelector, ChecklistHeader, ChecklistStepRail, ChecklistStepper, ClassicKinkSheet, FullViewContainer, QuickFillWizardModal, CategoryAccordion
    ├── export/                            # export.routes.ts (/checklist/export), ExportPageComponent, ExportActionsToolbar (PNG, PDF, XLSX, Imprimir, CSV), ExportBackup (JSON) e serviços
    ├── profile/                           # profile.routes.ts (/profile + authGuard), ProfilePageComponent, ProfileApiService
    └── info/                              # help e privacy
```

### 3.3 Diretórios de tradução

Culturas de interface **por enquanto:** `pt-BR`, `en-US`, `es-ES` (sem revisão humana para outros idiomas). Cada pasta abaixo contém um `{cultura}.json` por idioma. O inglês invariante do backend fica no `.resx` sem sufixo de cultura.

```text
frontend/src/assets/i18n/
├── common/                         # chrome global: ui, roles, participantRoles, scales
├── loading-mascot/                 # carregamento inicial: rótulo e frases do loading animado (padrão e sazonais) e easter egg do mascote
├── brand-campaigns/                # frases de campanha do tooltip do ícone da marca (`ui.brandCampaign*`)
├── questions/                      # items e options do checklist
│   └── groups/                     # títulos e descrições dos grupos do checklist
└── pages/
    ├── auth/                       # login, cadastro, ativação e recuperação
    ├── dashboard/                  # tela Explore
    ├── checklist/
    │   ├── start/                  # escolha de modo
    │   ├── fill/                   # preenchimento
    │   └── shared/                 # visualização somente leitura
    ├── export/                     # prévia, exportação e compartilhamento
    ├── profile/                    # página /profile (preferências e área Conta reservada)
    └── info/
        ├── help/                   # central de ajuda
        └── privacy/                # política de privacidade

backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/
├── AuthMessages.resx               # inglês (cultura invariante) + AuthMessages.{cultura}.resx
├── ChecklistMessages.resx          # inglês + ChecklistMessages.{cultura}.resx
├── ContactMessages.resx            # inglês + ContactMessages.{cultura}.resx
├── ProfileMessages.resx            # inglês + ProfileMessages.{cultura}.resx
└── ValidationMessages.resx         # inglês + ValidationMessages.{cultura}.resx
```

Satélites do backend: `pt-BR`, `es-ES`. A lista aceita pela API está em [`backend/APIs/KinkConsentManager.API/appsettings.json`](../backend/APIs/KinkConsentManager.API/appsettings.json) (`Localization:FunctionalMessages:SupportedCultures`). A paridade da UI é verificada por [`frontend/scripts/check-i18n-keys.mjs`](../frontend/scripts/check-i18n-keys.mjs) (`npm.cmd run check:i18n`).

**Loading animado.** O componente `app-loading` (`shared/components/app-loading/`, variantes `devil` e `abstract`, tamanhos `sm`/`md`/`lg`, `role="status"`, texto `ui.loadingGeneric` (em `assets/i18n/loading-mascot/`) e frase `ui.loadingTagline*` sorteada por `LoadingTaglineService`, com temporadas em `core/services/loading-taglines.config.ts`) é a fonte visual do loading. O `app.component` exibe um fallback global de navegação (derivado de `Router.events`, mostrado após 150 ms para não piscar, sem remover o `router-outlet`) sempre com `variant="spinner"`, inclusive no modo `festive`: o diabinho fica só no loading inicial (que também cobre o reload após erro de chunk) e nos easter eggs. Easter eggs: duplo clique em `.app-shell__brand-badge` ou `.app-shell__brand-title` abre o loading em tela cheia por 15 s (`LoadingEasterEggService`; fecha com Esc ou clique); na página Sobre (`features/info/pages/about-page`), o título `h1` e o ícone do cabeçalho (`.info-page__icon--action`, um `<button>` com `aria-label` `aboutMeetMascotCta` e micro-animação de gatilho) abrem o mascote (`MascotEasterEggService`); com movimento reduzido abre direto. A cada abertura o serviço sorteia a arma (`figureVariant`: `whip` ou `trident`, token `MASCOT_FIGURE_RANDOM`, 50%); o título é sempre o mesmo (`mascotEasterEggTitle`: "Diabinho Pervertido"). O loading continua sempre com o chicote.

**Marca.** O logo (`frontend/public/favicon.svg`) é a silhueta de pessoa com chifres e rabinho, no degradê carmim da primeira versão, sem rosto, sem caixa, sem borda e sem aura: fundo transparente. Serve à aba do navegador e aos ícones de instalação. O header (`.app-shell__brand-icon`) e o rodapé (`.app-shell__footer-brand-icon`) usam o componente `app-brand-mark` (`shared/components/brand-mark/`, no barrel): o diabinho com tridente parado (v3) ou a versão da data comemorativa, em SVG inline, `viewBox` `-6 -9 100 100`, o mesmo do `app-devil-figure variant="trident"` que o substitui no hover, sem salto de tamanho. `frontend/public/brand-mark.svg` (quadro antigo `-6 -7 98 98`) fica só como referência, sem uso nos templates (D11). O favicon e a marca mudam de forma independente. Todos os formatos são transparentes: `favicon-32x32.png` e `favicon.ico` (16, 32 e 48 px) ocupam o quadro todo; `apple-touch-icon.png` (180×180) tem o desenho em 80% (o iOS preenche a transparência com preto); `icon-192/512.png` (PWA, `any maskable`) têm o desenho em 70%, dentro da zona segura do recorte, e o fundo depende do launcher. O diabinho fica como mascote (loading festivo, páginas de status, hover da marca e easter egg), não como logo. Versões anteriores do ícone ficam em `docs/others/brand/favicon-history/` (fora de `public/`, não publicadas). O `app-devil-figure` tem `variant` `whip` (padrão, chicote, usado no loading) ou `trident` (tridente; só a arma balança, com pivô na mão, e corpo, cauda e olhos ficam parados). No header e no rodapé, um `app-devil-figure variant="trident"` (`aria-hidden`) fica sobreposto ao ícone com `display: none` e aparece no `:hover`/`:focus-visible` do link, em CSS puro, só em `@media (hover: hover) and (prefers-reduced-motion: no-preference)` e fora de `html.app-reduced-motion`; o duplo clique da marca não muda. A marca é decorativa (`aria-hidden`): o nome acessível fica no `aria-label` do link e a campanha, no `title`/tooltip.

**Campanhas da marca.** O `title` do `app-brand-mark` `.app-shell__brand-icon` (header) e `.app-shell__footer-brand-icon` (rodapé) mostra a campanha do dia quando houver, senão o título da aplicação. O `BrandCampaignService` (`core/services/brand-campaign.service.ts`, config e helpers puros em `brand-campaign.config.ts`) expõe o Signal `campaignText` (texto ou `null`), calculado com o relógio `LOADING_TAGLINE_CLOCK` e as chaves `ui.brandCampaign*` descobertas em `I18nService.uiKeysMatching`, de `assets/i18n/brand-campaigns/{pt-BR,en-US,es-ES}.json` (registrado no `CompositeTranslateLoader`). Formato: `brandCampaignMMDD` (dia fixo, todo ano), `brandCampaignMM` (mês inteiro) e sufixo `_N` para várias no mesmo dia; vale o dia, senão o mês, e várias viram linhas do `title` (`\n`). Adicionar campanha é só editar os JSON. `aria-label` do link, duplo clique e hover do diabinho não mudam (o `app-brand-mark` segue recebendo o ponteiro, pois só o wrapper do diabinho tem `pointer-events: none`).

**Versões da marca por data.** O `app-brand-mark` (`input` `version`, sem injetar serviço; versão desconhecida cai em `default`) desenha o corpo uma vez e escolhe o acessório pelo `BRAND_MARK_LAYOUTS` (`brand-mark.config.ts`). Cada acessório é uma peça isolada 4+1 em `brand-mark/pieces/` usada como `<svg:g appBrandX>`: `trident`, `christmas-hat`, `party-hat`, `witch-hat`, `leather-cap`, `heart-scepter`, `umbrella`, `flag` (inputs `stripes` e `emblem`) e `ribbon` (input `color`). A versão do dia vem do `BrandVersionService` (`core/services/brand-version.service.ts`, Signal `version`, relógio `LOADING_TAGLINE_CLOCK`), que chama `resolveBrandVersionId` (`brand-version.config.ts`): 16 versões (padrão, as 6 temporadas de `core/config/loading-seasons.json` e as 9 campanhas de `core/config/brand-versions.json`). Precedência: dia exato, temporada com intervalo, mês, padrão; em 11-20 vale a Consciência Negra e o tooltip lista as duas campanhas. Header e rodapé passam a versão ao `app-brand-mark`; a versão só muda ao recarregar, como o tooltip.

**Exceção de i18n no splash.** O splash de `frontend/src/index.html` (HTML + CSS inline, antes do bootstrap) usa texto fixo em inglês ("Loading…" e "Kneel, server. We have guests arriving…"; as frases sazonais existem só no componente), porque o i18n ainda não está disponível nesse momento. Depois que o app carrega, o componente `app-loading` usa as traduções de `pt-BR`, `en-US` e `es-ES`.

---

## 4. Diagrama de Arquitetura

```mermaid
flowchart TD
    Browser["Navegador / PWA Client"] --> Nginx["Nginx Alpine CSP + /health (Docker Prod)"]
    Nginx --> Shell["App Shell Angular 22 (Zoneless + Signals + OnPush + Focus Audio Reader)"]

    Shell --> DashboardRoute["/explore (Lazy Feature - Ferramentas)"]
    Shell --> ChecklistRoute["/checklist (Modo Inicial) & /checklist/fill (Guard)"]
    ChecklistRoute --> ExportRoute["/checklist/export (Lazy Child Feature)"]

    DashboardRoute --> DumbKit["Shared Atomic UI Kit (4+1 Components + AppIcon + SchemaTranslatePipe)"]
    ChecklistRoute --> DumbKit
    ExportRoute --> DumbKit

    ChecklistRoute --> CoreState["ChecklistStateService + ChecklistAutosaveService + CryptoService + ThemeService (3 Presets) + AccessibilityService"]
    ExportRoute --> CoreState
    ExportRoute --> ExportServices["Export Services (Flatten, PNG, PDF, XLSX, Print, JSON Draft, CSV, Download)"]
    ExportServices --> Workers["Unified Web Worker (core/workers/: PDF, XLSX Modern/Classic, CSV, JSON Draft)"]

    CoreState --> Storage["BrowserStorageRepository + LocalStoragePersistenceService (AES-GCM local)"]
    ChecklistRoute --> RepoLayer["ChecklistCatalogService / StaticJsonCatalogAdapter"]
    ExportRoute --> RepoLayer

    RepoLayer --> StaticAssets["Assets Estáticos (checklist-v1.json + dicionários i18n por cultura)"]
    CrudLayer["Generic CRUD Layer (BaseCrudRepository -> BaseCrudService -> BaseDataService)"] -->|"API_BASE_URL"| BackendApi["Backend API .NET 10 (Auth / Sync / Share Público)"]
    BackendApi --> Pg["PostgreSQL Supabase (schema kink_consent)"]
    BackendApi --> ShareCache["ICacheService 2 Níveis (L1 Memory + L2 Distributed/Redis + Polly)"]
```

---

## 5. Detalhamento das Camadas

### 5.1 Core Layer (`src/app/core/`)

- **Models (`core/models/`):** contratos tipados para schema (`ChecklistSchema`, 6 escalas `ScaleId` incluindo `not_applicable`, `ParticipantRoleId` / `ALL_PARTICIPANT_ROLES`, `ItemDefinition.groupId`), respostas (`ChecklistAnswer`, `ChecklistDraft`), exportação (`ExportConfig`, `ExportResult`), paginação/CRUD genérico (`EntityId`, `QueryParams`, `PageRequest`, `PageResult<T>`, `ICrudOperations`) e suíte de integridade estrutural (`__tests__/schema-integrity.spec.ts`).
- **Repositories (`core/repositories/`):**
  - Catálogo do checklist (frontend): `StaticJsonCatalogAdapter` → `ChecklistCatalogService` (valida, ordena, faz cache, fallback e freeze) → consumidores (`AnswerKeyResolver`, `ChecklistStateService`, páginas). `CHECKLIST_CATALOG_DEFAULT_REQUEST` define o request padrão (versão `2.0`, fonte `static`). `ISchemaRepository` + `SCHEMA_REPOSITORY_TOKEN` seguem apenas como fachada de compatibilidade sobre o serviço.
  - `QuestionTextService` com `I18nQuestionTextProvider`: resolve textos de grupo, pergunta e opção pela `languageStringKey`, com fallback de idioma.
  - Catálogo do checklist (backend): `ChecklistSchemaCatalog` + `ChecklistCatalogParser` + `IChecklistCatalogProvider` (provider embedded) + `ChecklistCatalogOptions` + `ChecklistAnswerKeyResolver` (UID e ID legado). O catálogo corrente é `3.1` (`supersedes: ["1.0.0", "1.1.0", "2.0", "3.0"]`), com arquivos da Mínima (`checklist-v1.json`, 9 grupos, incluindo `grp_preferred_materials_tools`) e da Completa (`checklist-v1-complete.json`, 14 grupos); a Simplificada reutiliza o arquivo da Completa e projeta só a escala (§5.8), e mantém os UIDs congelados (`group_`, `question_`, `option_`) e o arquivo golden `id -> uid` (`checklist-uid-golden.json`). Regra de versões suportadas: `IChecklistSchemaCatalog.IsSupportedVersion(string)` aceita só as versões do catálogo (`3.1`, `3.0`, `2.0`, `1.0.0`, `1.1.0`), com `1.0` e `1.1` normalizadas para `1.0.0` e `1.1.0`; a mesma normalização vale para `GetSchema` e `TryResolveItem`. O upsert de checklist (`UpsertUserKinkChecklistRequestValidator`) retorna 400 para versões fora do catálogo, mesmo com formato válido (ex.: `9.9.9`, `4.0`), com código `SchemaVersionUnsupported` e mensagem `Validation.Checklist.UnsupportedSchema`.
  - `BrowserStorageRepository` & `UserPreferencesRepository`: persistência tipada com escopo para respostas e preferências locais do usuário (tema `'sober' | 'light' | 'dark'`, idioma, acessibilidade, edição marcada, modo do login externo e seções abertas do preenchimento; chaves por conta ou visitante, ver §5.9).
  - `ICrudRepository<T, TId, TCreate, TUpdate>` + `BaseCrudRepository` + `createCrudRepositoryToken`: repositório genérico que delega persistência a um serviço `ICrudOperations` (ex.: `BaseDataService` ou `BaseCrudService`), com cache opcional em memória e invalidação automática em mutações.
- **Routes (`core/routes/`):** `app-routes.config.ts` centraliza `APP_ROUTE_SEGMENTS`, `APP_ROUTE_URLS`, `APP_ROUTE_COMMANDS` e `APP_ROUTE_TITLES` sem importar componentes, mantendo o *lazy loading* de todas as páginas e seus arquivos modulares `*.routes.ts`.
- **Themes (`core/themes/`):** presets fixos (`THEME_PRESETS`: `'sober'`, `'light'`, `'dark'`), `ThemeColorTokens` e `THEME_CSS_VAR_MAP` preparando customização futura granular de cores via CSS variables.
- **Workers (`core/workers/`):** Web Worker unificado (`background-tasks.worker.ts`) com processadores modulares para PDF (`pdf-export.processor.ts` + `pdf-document.builder.ts` + `pdf-modern-columns-layout.builder.ts` (Moderna, A4 retrato em 2 colunas) + **`pdf-classic-layout.builder.ts`** alinhado ao PNG Classic), Excel OOXML (`xlsx-export.processor.ts` + `xlsx/` com layouts Moderno e Clássico separados), CSV (`csv-export.processor.ts`) e importação/validação JSON (`draft-import.processor.ts`).
- **Contrato Classic PDF ↔ PNG (`R-GOV-CLASSIC-LAYOUT`):** o layout Classic do PDF é contrato fixo espelhando a prévia/PNG Classic (paisagem A4, 4 colunas, legenda ○/●, bolinhas por papel). Alterações exigem aprovação explícita e cobertura em `pdf-classic-layout.builder.spec.ts`.
- **Storage (`core/storage/`):** camada extensível baseada no padrão Adapter + DI multi-provider (`STORAGE_ADAPTERS`, `provideStorageAdapters()` em `app.config.ts`) com `LocalStorageAdapter`, `SessionStorageAdapter`, `IndexedDbAdapter` (Structured Clone nativo para objetos e `CryptoKey`) e `MemoryStorageAdapter` (fallback controlado e testes). O escopo por identidade fica em `resolveScopedStorageKey`, `StorageScopeService` e `ScopedStorageMaintenanceService` (§5.9).
- **Services (`core/services/`):**
  - `BaseStateService<T>`: container reativo genérico baseado em Angular Signals (`state`, `select()`, `setState()`, `resetState()`).
  - `BaseDataService<T, ...>`: cliente HTTP genérico baseado em `HttpClient` e `API_BASE_URL`, padronizando `getAll`, `getPage`, `getById`, `create`, `update`, `patch` e `delete`.
  - `BaseCrudService<T, ...>`: camada de aplicação/domínio genérica sobre `ICrudOperations` com hooks de ciclo de vida (`beforeCreate`, `afterLoadList`, etc.).
  - `ChecklistStateService`: gerencia schema ativo, respostas, progresso, confirmação de modo (`hasConfirmedStartMode`), seleção de modo de visualização (`stepper`, `classic`, `full`, `quick_fill`), restauração local e importação de rascunhos.
  - `ChecklistAutosaveService`, `CryptoService` & `IndexedDbCryptoKeyStore`: criptografia client-side via Web Crypto API (AES-GCM 256-bit com chave não extraível em IndexedDB) e salvamento automático condicional (somente com alterações pendentes e respeitando ativação pelo usuário).
  - `I18nService` & `LocaleCatalogService`: inicializados no bootstrap via `provideAppInitializer`, detectam automaticamente o idioma preferido do navegador (`navigator.languages` / `navigator.language`, com `isBrowserDefault` e `clearSavedLanguage()`) quando não há preferência salva, coordenam `@ngx-translate/core` (`pt-BR`, `en-US`, `es-ES`) preservando intactas as respostas ao alternar idioma e resolvem escalas, `participantRoles` (`getParticipantRoleLabel()`), grupos, itens e títulos de prévia/exportação (`Checklist`).
  - `ThemeService` & `AccessibilityService`: inicializam automaticamente o tema conforme `(prefers-color-scheme: dark)` quando não há escolha persistida (`isSystemDefault`, escutando `addEventListener('change', ...)` e fallback `addListener(...)`), gerenciam os 3 temas (`sober`, `light`, `dark`) + overrides futuros de tokens (`setCustomColorTokens`), leitura automática por foco `(focusin)` + Web Speech API, barra de legendas visuais ao vivo, alto contraste WCAG AAA, tamanho do texto e redução de animações.
  - `BackgroundTaskWorkerService` & `DraftImportWorkerService`: orquestram tarefas em Web Worker com fallback assíncrono no cliente e controle de progresso configurável via `UI_BEHAVIOR_CONFIG` (`WORKER_LOADING_DELAY_MS` no build grava `ui-behavior.json`).
  - `StorageService` & `LocalStoragePersistenceService`: `StorageService` atua exclusivamente como Orquestrador / Facade roteando chamadas síncronas e assíncronas para os adapters de `core/storage/` (sem acesso direto às APIs nativas do navegador), mantendo suporte a envelopes TTL e AES-GCM; `LocalStoragePersistenceService` isola prefixos e fallback em modo anônimo/SSR/`QuotaExceededError`.

- **SEO (`core/seo/` e `core/services/`):** `SeoRouteListener` reage a `NavigationEnd` e à troca de idioma, `SeoTitleStrategy` define o title localizado e `SeoMetaService` atualiza description, canonical, Open Graph, Twitter e `robots` (sem `og:url` estático no `index.html`). A base das URLs é `environment.siteUrl` (`KCM_SITE_URL`); `sitemap.xml` e `robots.txt` são gerados no prebuild. Ver `docs/Features/done/SeoIndexacao/`.

- **Páginas e resiliência de status (`features/status/`, feature `StatusPages`):**
  - Rotas lazy em inglês: `**` (404 no mesmo endereço, sem redirect) e `/not-found` (a mesma 404 por endereço fixo, para testes), `/forbidden` (403) e `/error?code=KCM-...` (erro grave, código validado por regex). As três usam `NOINDEX_ROUTE_DATA` em `data.seo`: o `SeoRouteListener` aplica o noindex; `applyNoIndex()` só no `/error`. O SPA entrega o 404 visual; o host ainda responde 200 (soft 404, pendência SP-43).
  - `shared/components/app-mascot`: 7 poses em `app-mascot.component.svg` (`lost`, `forbidden`, `error`, `offline`, `maintenance`, `rate-limit`, `sleepy`), fora do barrel, com `aria-label` i18n e `prefers-reduced-motion`.
  - `shared/components/mascot-checklist` (`app-mascot-checklist`): diabinho segurando uma prancheta com checklist, componente isolado (uma animação por componente), no barrel, com `aria-label` `statusMascotChecklist`, input `animated` e movimento reduzido. Ainda não usado em nenhuma página. Ver `docs/Improvements/MascoteAnimacoes/`.
  - `shared/components/app-status-banner`: faixa no shell, dentro do wrapper sticky junto do header (offline, manutenção, 429 com contagem regressiva, sessão expirada e conexão restaurada); contraste via token `--kcm-on-accent`.
  - `core/services/network-status.service.ts` (Signals de offline, manutenção, 429 e sessão expirada) e `core/services/resilience.service.ts` (contadores em janela deslizante e trava anti-loop; leva ao `/error` só em erro fatal).
  - Ordem dos interceptors em `app.config.ts`: `withInterceptors([resilienceInterceptor, authInterceptor])`. O `resilienceInterceptor` só observa chamadas da API (`core/utils/api-url.helpers.ts`): status 0, 429 (`Retry-After`), 503 e 5xx repetidos.
  - `roleGuard` (`canActivate` + `data.roles`) é só UX; a autorização real é do backend, e a API ainda não envia `roles` (`AuthUser.roles?`).
  - `core/utils/return-url.helper.ts` (`sanitizeReturnUrl`): todo `returnUrl` passa por ele (open redirect). Sessão expirada em rota que exige login vai a `/signin?returnUrl=...&reason=expired`; em rota pública só aparece o banner, e apenas se a sessão expirou durante o uso.

#### Configuração de comportamento de UI

- Arquivo: `frontend/src/app/core/config/ui-behavior.json`, tipado e exposto pelo token `UI_BEHAVIOR_CONFIG` (`core/config/ui-behavior.config.ts`, `providedIn: 'root'`).
- Entra: `loading` (`mode`, `navigationDelayMs`, `initialMinDisplayMs`, `easterEggDurationMs`, `brandDoubleClickWindowMs`), `uiMotion`, `workerLoading` e `quickFill` (`sameAnswerEnabled`, padrão `false`: botão, atalho `=` e dica de "Usar a mesma resposta nos dois" no Preenchimento Rápido; para reativar, use `true` e gere um novo build, pois o JSON vai no bundle). Só comportamento não sensível, sem segredos nem URLs.
- Continua no `environment`: `apiBaseUrl`, `crypto`, `telemetry`, `externalIdentity`, `supportFeedback`, `termsAcceptance`, `authWait` e dados de build/versão.
- `loading.mode` (`sober` padrão ou `festive`) define o loading, fixo por build (decisão do PO, 2026-12-17; o antigo `auto` foi removido); `LoadingModeService` expõe o modo do config. As datas de `core/config/loading-seasons.json` só escolhem as frases do festivo. O splash do `index.html` é só HTML e CSS, sem JS: o modo vem apenas do build, com `data-kcm-loader` gravado por `boot-loader-mode-updater` (`prebuild` e `prestart`), então splash e Angular mostram o mesmo modo. No festivo, nos dias festivos muda só a frase.
- O JSON é importado estaticamente e vai no bundle. Não há fetch nem HTTP na inicialização, para não reintroduzir o risco de tela preta.
- Overrides de CI/CD: `scripts/ui-behavior-config-updater.js` aplica `WORKER_LOADING_DELAY_MS` / `APP_WORKER_LOADING_DELAY_MS`, `WORKER_LOADING_START_DELAY_MS` e `WORKER_LOADING_COMPLETION_DELAY_MS` ao bloco `workerLoading`, `KCM_API_WARMUP_ENABLED` (`true`/`false`) e `KCM_API_WARMUP_INTERVAL_MS` (> 0) ao bloco `apiWarmup`, e falha se o arquivo ou o bloco não existir. Valor inválido é ignorado.
- Aquecimento da API (`apiWarmup`), **desligado por padrão** (`enabled: false`) para a API poder dormir e reduzir custo. Quando ligado, `ApiWarmupService`, disparado por `provideAppInitializer` sem bloquear o bootstrap, chama `GET {apiBaseUrl}/health` na abertura ou reload do site via `HttpBackend` (sem interceptors, sem credenciais e sem alimentar o banner). Com 200, grava a data em `localStorage` (`kcm:api-warmup-last-success`) e só chama de novo depois de `intervalMs` (padrão `1200000`, tempo em que o App Service Free dorme). Falha não grava a data, então a próxima abertura tenta de novo.

### 5.2 Shared UI Kit & Pipes (`src/app/shared/`)

- **Componentes Dumb (regra 4+1 arquivos, `OnPush`, sem estado global):**
  - `ScaleSelectorComponent`: seletor acessível de escalas com navegação por teclado e tokens visuais.
  - `DynamicQuestionItemComponent`: renderização orientada ao tipo do item (`scale_matrix`, opções simples/múltiplas, texto livre/outro, modo dual-role e ícone informativo `i` com popup descritivo). O ícone fica logo ao lado do título e existe em todos os modos de preenchimento; o Clássico e o Preenchimento Rápido têm o próprio botão.
  - `ConfirmDialogComponent`: diálogo modal reutilizável (`MatDialog`) para confirmações destrutivas e popups informativos (`OK`).
  - `LegendBarComponent`: legenda dinâmica das escalas e cores do schema ativo.
  - `ProgressIndicatorComponent`: indicador de progresso respondido vs. total.
  - `FullGridPreviewComponent`: prévia consolidada nos layouts **Visualização Moderna** (tabelas detalhadas) e **Visualização Clássica** (folha compacta em colunas), com modo de captura/impressão (`printMode`). A Moderna usa sempre 2 colunas (1 em tela estreita fora da captura/impressão), balanceadas por `core/utils/modern-column-balance.helper.ts`, o mesmo usado no PDF; a categoria na fronteira pode ser dividida, com o cabeçalho repetido e o sufixo de continuação. A exportação não tem opções, presets nem escolha de formato, colunas ou qualidade (decisão do PO de 27/12/2026). Os rótulos da escala seguem a edição: a Simplificada exporta *Não*, *Talvez*, *Sim* e *Não se aplica*; a Mínima e a Completa usam os seis níveis.
  - `ProfileInterestsPreviewComponent`: seção Zero-PII de interesses do perfil (após o checklist) na shared page e na captura PNG/impressão.
- **Pipes (`shared/pipes/`):**
  - `SchemaTranslatePipe`: traduz dinamicamente chaves de categorias, itens, escalas, papéis (*roles*) e opções.

### 5.3 Features V1 (`src/app/features/`)

- **Feature `dashboard/`:** rota `/explore` (antiga `/dashboard`, que redireciona) com `DashboardPageComponent` exibindo a seção **Ferramentas** com o cartão **Checklist** (escolher edição, começar no Preenchimento Rápido ou continuar no modo em uso), selo "Em uso" e progresso salvo, e o cartão **Glossário**, com link para `/glossary`.
- **Feature `checklist/`:** rota `/checklist` (`ChecklistStartPageComponent` + `ChecklistEditionPickerComponent` e `ChecklistModeSelectorComponent`: edição, modo e importação JSON), guarda `checklistFillGuard`, rota `/checklist/fill` (`ChecklistPageComponent`, `ChecklistHeaderComponent`, `ChecklistProgressBarComponent`, `ChecklistStepRailComponent`, `ChecklistStepperComponent`, `ClassicKinkSheetComponent`, `FullViewContainerComponent`, `QuickFillWizardModalComponent`, `CategoryAccordionComponent` e `checklist-view.helpers.ts`).
- **Feature `export/`:** rota aninhada `/checklist/export` (`ExportPageComponent` em 3 seções), barra `ExportActionsToolbarComponent` (PNG, PDF, XLSX, Imprimir e CSV), painel `ExportSharePanelComponent` (link, toggle `includeProfile` e opção por link `allowPartnerExport` para permitir/bloquear exportação, impressão e cópia por quem abrir o link), toggle local de perfil nos exports autenticados, seção dedicada `ExportBackupComponent` (**Backup**: só baixar o JSON; a importação fica em `ChecklistStartPageComponent`) e serviços/workers com bloco opcional de perfil após o checklist. O primeiro link exige o checklist completo e salvo; com link ativo, copiar, regenerar, mudar opção e revogar continuam disponíveis se o checklist ficar incompleto e ainda tiver alguma resposta.
- **Entrega do arquivo (`FileDownloadService`):** Android e desktop baixam por âncora. No iOS/iPadOS o arquivo sai só pela Web Share API (`files`), sem abrir nem navegar para `blob:`; sem a ativação do toque (ou com `NotAllowedError`), `ExportFileReadyDialogComponent` pede um novo toque, e sem suporte a arquivos a tela orienta abrir no Safari. `ExportResult.delivery` leva o desfecho (entregue, cancelado, falha ou sem suporte) às duas telas de exportação. No iOS o PNG respeita 15 MP e 16384 px por lado.
- **Feature `contact/`:** rota pública `/contact` (alias `/contato`) com `ContactPageComponent`, `ChallengeStatusComponent`, `ContactApiService`, `ContactChallengeFacade` (prova de trabalho em Web Worker) e `contactUnsavedGuard`; usa `ContactCategorySelectComponent` e `RichTextEditorComponent` de `shared/`. Envia texto simples; anexo de imagem é recurso futuro, desativado.
- **Feature `glossary/`** (conteúdo gerado por IA, não revisado, com data de revisão em branco):
  - **Rotas:** `/glossary` (lazy, indexável em `core/seo/public-seo-routes.json`), com redirecionamento de `/glossario` e `/glosario`. Só a âncora `#slug` vai para a URL; busca, categoria e letra ficam em memória.
  - **Componentes:** `GlossaryPageComponent` e os componentes puros de busca, categorias, alfabeto, cartão do termo e estado vazio. A lista é uma coluna única com uma `<section>` por categoria (`h2` e descrição), alimentada por `GlossaryService.groupedTerms` (ordem de `sortOrder`, sem categorias vazias).
  - **Dados:** `GlossaryService` (signals em memória) consome o `InjectionToken` `GLOSSARY_CATALOG_PROVIDER`; o padrão é `StaticJsonGlossaryProvider`, que lê `assets/schemas/glossary-v1.json` com cache. Um provider de API pode substituí-lo sem mudar a UI.
  - **Contrato** (`core/models/glossary.model.ts`): `schemaVersion`, `updatedAt`, `defaultLanguage`, `supportedLanguages`, `categories[]` (`categoryId`, `categoryName`, `sortOrder`, `icon`, `languages[]`) e `terms[]` (`termId`, `slug`, `categoryId`, `categoryName`, `riskLevel`, `relatedChecklistUids`, `languages[]` com `name`, `description` e `aliases`).
  - **i18n:** textos da tela em `assets/i18n/pages/glossary/`; textos dos termos no próprio catálogo, com fallback idioma ativo, idioma padrão, `en-US` e primeira entrada.
  - **Integridade no CI:** `core/models/__tests__/glossary-integrity.spec.ts` roda no `test:ci` (UIDs do checklist completo, GUIDs RFC 4122, slugs, categorias, 3 idiomas, aliases e selo de alto risco). `npm.cmd run check:glossary` é a checagem manual do arquivo.
- **Página compartilhada (`features/checklist/pages/shared-checklist-page/`):** quando `allowPartnerExport === false`, oculta a etapa de exportação e a cópia fora da tela (`.shared-page__offscreen-host`), exibe aviso discreto de leitura e aviso exclusivo no `@media print`, bloqueia os 5 métodos de exportação/impressão, intercepta `Ctrl+P`/`Cmd+P` e aplica a diretiva `appContentProtection` (`copy`/`contextmenu`/`dragstart`) + `user-select: none` na pré-visualização.
- **Feature `profile/`:** rota `/profile` protegida por `authGuard` (`ProfilePageComponent` + `ProfileApiService`), formulário de preferências (nick, papéis, dor, experiências, relacionamento, locais, interesses) e área Conta reservada (senha/exclusão na trilha dedicada).

### 5.4 Infraestrutura, Containers e Hosting (`frontend/` e `.devcontainer/`)

- **[Dockerfile](../frontend/Dockerfile):** build *multi-stage* (estágios de desenvolvimento, compilação Angular de produção e runtime enxuto em **Nginx Alpine**).
- **[nginx.conf](../frontend/nginx.conf):** entrega da SPA com `try_files`, cabeçalhos de segurança e **Content-Security-Policy (CSP)**, endpoint de saúde `/health`, `Cache-Control: no-store` em `index.html`, `no-cache, must-revalidate` em `/assets/` e cache longo `immutable` em bundles com hash.
- **[docker-compose.yml](../frontend/docker-compose.yml)** & **[dockercompose.prod.yml](../frontend/dockercompose.prod.yml):** orquestração local (`:8082` em produção local, profile `dev` na `:4200`) e produção (`:80`) com *healthcheck*.
- **[.devcontainer/docker-compose.yml](../.devcontainer/docker-compose.yml):** ambiente isolado Node 24 (`frontend-container` ativo e `backend-container` já reservado para o Roadmap V2+).

### 5.5 Backend V2 (`backend/` — .NET 10 + SmartCoreHub.Core.SDK + Supabase)

> **Status Atual:** **Implementado** — Auth, sync criptografado de checklist e share público com cache Memory. Detalhes em [`docs/others/Backend/`](./others/Backend/) e variáveis em [GUIA_VARIAVEIS_APP_SERVICE.md](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).

- **Camadas:** `APIs/KinkConsentManager.API` (host, controllers v1) + `Core` (`Domain` / `Infrastructure` / `Service`) com CQRS MediatR, FluentValidation multi-idioma e Mapperly. Mensagens de autenticação, checklist, perfil e validação ficam em [`backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`](../backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/).
- **Composição de DI (`Service/API/DI/`):** [`WebApplicationBuilderServicesConfigure.Configure(WebApplicationBuilder)`](../backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs) atua exclusivamente como orquestrador fino em ordem explícita — sem registros soltos diretamente nele. Cada grupo/categoria ou funcionalidade própria possui uma classe de extensão dedicada em [`backend/Core/KinkConsentManager.Core/Service/API/DI/Extensions/`](../backend/Core/KinkConsentManager.Core/Service/API/DI/Extensions/) (namespace `KinkConsentManager.Core.Service.API.DI`, convenção `AddKcm<CategoriaOuFuncionalidade>`, documentação XML e agrupamento de `services.Configure<TOptions>`, repositórios, infraestrutura, serviços e hosted services):
  1. `HostingAndObservabilityExtensions.AddKcmHostingAndObservability` — hosting, performance, telemetria, proxy, Data Protection e resiliência de startup;
  2. `MultiTierCachingExtensions.AddKcmMultiTierCaching` — cache resiliente em 2 níveis (L1 Memory + L2 Redis TCP/TLS), motor centralizado e wrappers de domínio;
  3. `LocalizationAndCqrsExtensions.AddKcmLocalizationValidationAndCqrs` — localização (`pt-BR`/`en-US`/`es-ES`), FluentValidation e CQRS;
  4. `PersistenceAndRepositoriesExtensions.AddKcmPersistenceAndRepositories` — EF Core, proteção de migrations, migração assistida e repositórios;
  5. `SecurityAndRateLimitingExtensions.AddKcmSecurityAndRateLimiting` — compressão, criptografia (KCM1/pepper/KEK) e rate limiting nomeado;
  6. `AuthAndAccountExtensions.AddKcmAuthAndAccount` — JWT/cookies, Termos de Uso, limpeza de refresh tokens, conta e login externo (Google/Microsoft);
  7. `ChecklistsAndProfileExtensions.AddKcmChecklistsAndProfile` — catálogo/schemas de checklist, backfill, limites de plano, checklists e perfil;
  8. `ContactSupportExtensions.AddKcmContactSupport` — opções `ContactSupport`, proteção anti-abuso, desafio, validador e despacho de e-mail do contato (renderizador e processador de imagem registrados para uso futuro);
  9. `HttpSurfaceAndCrossCuttingExtensions.AddKcmHttpSurfaceAndCrossCutting` — JSON, filtros MVC, Swagger/OpenAPI, CORS, cabeçalhos de segurança, Serilog, Mapperly e validação anti-ciclo.
  Novas funcionalidades devem entrar na extensão da categoria correspondente ou criar uma nova extensão dedicada em `Service/API/DI/Extensions/`, encadeada em `WebApplicationBuilderServicesConfigure.Configure`.
- **Persistência:** EF Core 9 + Npgsql no schema `kink_consent`; perfil opcional `UserKinkProfiles` (0..1, `Metadata` jsonb tipado); shares públicos via `UserKinkChecklistShares` (`IncludeProfile`, `AllowPartnerExport` com `HasDefaultValue(true)` + `HasSentinel(true)`, `ProfileSnapshotJson` jsonb tipado como `SharedProfileSnapshot`, `GetActiveWithChecklistByTokenAsync`, `AsNoTrackingWithIdentityResolution`); `GetByUserKinkIdAsync` mantém tracking porque `Version` é concurrency token e o fluxo é read-modify-write; delete carrega com tracking para `Remove`.
- **Tabela única de aceites dos Termos (Bloco 4, pedido do PO):** `UserKinkAcceptedTerms` guarda o aceite vigente **e** as provas arquivadas; `UserKinkAcceptedTermArchives` e `TermsDocumentVersions` deixaram de existir. Vigente = `UserKinkId` preenchido e `ArchiveReason` nulo (0..1 por usuário, índice único `IX_UserKinkAcceptedTerms_UserKinkId`, relação 1:1 `UserKink.AcceptedTerm` opcional com `OnDelete SetNull`). Arquivado = `UserKinkId` nulo, com `OriginalUserKinkId` (sem FK), `ArchiveReason` (`TermsArchiveReasonType`: `AccountDeleted`, `SupersededByNewVersion`; smallint), `ArchivedAtUtc` e `AccountDeletedAtUtc` (só em `AccountDeleted`). Índices parciais (`"OriginalUserKinkId" IS NOT NULL`) em `OriginalUserKinkId` e `LoginSnapshot`. **Nada é copiado nem apagado**: `AcceptedTermArchiving.Release` solta a própria linha, em `RecordAcceptanceAsync` (nova versão) e em `UserKinkRepository.HardDeleteWithCascadeAsync` (na mesma gravação que apaga a conta). Se esse `SaveChanges` falha e a conta comprovadamente já não existe, `EnsureAcceptedTermProofKeptAsync` confere a linha pelo `Id`: se sumiu, regrava a prova lida; se ficou solta pelo `SET NULL` sem motivo, completa `OriginalUserKinkId`, motivo e datas; conta ainda existente relança o erro. `OriginalUserKinkId` não tem FK: não reiniciar nem reordenar a sequência de `UserKinks` (ver aviso em `docs/Tools/resequence-and-repair-indexes.postgresql.sql`). A migration `UnifyTermsAcceptanceTables` copia o que existia em `UserKinkAcceptedTermArchives` (confere as quantidades e falha se não baterem) e elimina as duas tabelas; o `Down` recria as duas (vazia a de textos) e devolve os arquivados. Plano: [PLANO_UNIFICACAO_TABELAS_ACEITE](./Improvements/done/others/PLANO_UNIFICACAO_TABELAS_ACEITE.md).
- **Conteúdo apresentado no aceite (Termos + Política vigentes):** o backend embute os `.md` **atuais** em `Infrastructure/Resources/LegalDocuments/{terms,privacy}.{pt-BR,en-US,es-ES}.md` (nome lógico `LegalDocuments/<doc>.<idioma>.md`, `WithCulture="false"` no csproj porque o MSBuild trataria `terms.pt-BR.md` como satélite de cultura). Eles são **gerados** de `frontend/src/assets/i18n/pages/info/{terms,privacy}/<idioma>.json` por `npm run legal:docs` (`frontend/scripts/generate-legal-documents.mjs`; `npm run legal:docs:check` falha se estiver desatualizado), na ordem das telas (na Política o contato vem logo depois do resumo), com chaves que não são texto legal fora por lista explícita; LF, UTF-8 sem BOM (`.gitattributes` da pasta). O e-mail de suporte, que a tela lê do `environment`, não consta nos `.md`. `LegalDocumentCatalog` (singleton) monta uma vez por idioma o documento único (Termos + `\n\n---\n\n` + Política), comprime com o `ICompressionService` e a definição `Compression` e calcula o SHA-256 do texto descomprimido. A cada aceite da versão `TermsVersions.Latest` com idioma válido, a linha grava `TermsLanguage`, `TermsContentSha256` (hash do conteúdo gravado), `TermsPublishedAtUtc` e o conteúdo comprimido em `AcceptedContentCompressed` (bytea) + `AcceptedContentCompression` (smallint, algoritmo usado). Idioma ausente/inválido, ou versão que não é a dos `.md` embutidos: conteúdo, algoritmo e hash nulos (nunca presumidos); linhas antigas ficam sem conteúdo. A Política é "apresentada/vigente no momento do aceite", nunca "aceita". **Table splitting:** o conteúdo é a entidade dependente `UserKinkAcceptedTermContent` na mesma tabela, só carregada com `Include(t => t.Content)`; login, refresh e leituras de usuário não trazem os cerca de 8 KB (`AcceptedTermContentQueryTests`). `ITermsDocumentService.ReadAcceptedContentAsync` (interno, sem endpoint) descomprime pelo algoritmo da linha e confere o hash. Nenhum DTO, resposta ou log expõe o conteúdo. Os `TermsSnapshots` 1.0.0 e 1.1.0 e `EmbeddedTermsSnapshotCatalog` continuam só para os testes de hash e paridade (`TermsVersionParityTests`). A subida (`TermsStartupCheck`) registra as versões efetivas dos Termos e falha com mensagem clara se faltar algum dos seis `.md`; `LegalDocumentsParityTests` falha se o JSON do frontend mudar e os `.md` não forem regerados.
- **Idioma e hash no aceite:** `UserKinkAcceptedTerm` tem `TermsLanguage` (16), `TermsContentSha256` (64) e `TermsPublishedAtUtc`, todos opcionais. `AcceptTermsRequestDto` e `RegisterUserKinkRequestDto` aceitam `termsLanguage` (aditivo): só `pt-BR`, `en-US` e `es-ES` (`TermsLanguages.Normalize`); ausente ou não suportado resulta em idioma, hash e conteúdo nulos, sem recusar o aceite e sem presumir `Accept-Language`. O frontend envia o idioma exibido (`I18nService.currentLang()`) no cadastro e em `/terms/accept`. Os valores acompanham a linha ao ser arquivada.
- **Versão 1.1.0 dos Termos (Bloco 3):** `TermsConsentVersionType.V1_1_0 = 2`. `TermsVersions` (`Domain/Models`) é o **único ponto** que conhece as versões (texto, enum e data de publicação): 1.0.0 com data nula (desconhecida) e 1.1.0 = `2026-12-19` UTC (igual ao `termsLastUpdated`). Opções `TermsOfUse`: `CurrentVersion` (`1.1.0`; única versão que novos aceites e cadastros gravam) e `MinimumRequiredVersion` (`1.0.0` por decisão do PO: quem já aceitou não aceita de novo; ausente vale a vigente), validadas na subida por `TermsOfUseOptionsValidator` + `ValidateOnStart` (versões conhecidas; mínima não maior que a vigente; senão a API não sobe). `UserKinkDto.HasAcceptedCurrentTerms` significa "aceitou versão igual ou superior à mínima exigida" e é calculado **apenas** por `TermsConsentHelper.MapWithCurrentTerms` com as opções (login, refresh, login externo, `AcceptTerms`, cadastro, vincular/desvincular/trocar login); o mapper Mapperly deixa o campo falso (falha fechada). Versão explícita diferente da vigente em `AcceptTerms` ou no cadastro é recusada pelos validadores com `Account.TermsAcceptFailed`; versão ausente grava a vigente. `IUserKinkAcceptedTermRepository.RecordAcceptanceAsync` grava o aceite com a linha do usuário bloqueada: aceite de outra versão solta a linha antiga do usuário (`UserKinkId` nulo, `SupersededByNewVersion`, `AccountDeletedAtUtc` nulo, via `AcceptedTermArchiving.Release`, preservando data, IP, login, idioma, hash e conteúdo) e insere a nova linha vigente no mesmo `SaveChanges` (o EF ordena o UPDATE antes do INSERT por causa do índice único de `UserKinkId`); repetir a mesma versão (ou versão anterior à gravada) não arquiva nem altera a prova original. `UserKinkRowLock` abre uma transação curta dentro da execution strategy e faz `SELECT ... FOR UPDATE` na linha de `UserKinks` (PostgreSQL), usado por `RecordAcceptanceAsync` e `HardDeleteWithCascadeAsync`: um aceite gravado durante a exclusão não se perde na cascata. Em provedores não relacionais (InMemory dos testes) o trabalho roda direto, sem transação nem bloqueio. Os snapshots `TermsSnapshots/1.1.0/<idioma>.json` são cópia exata dos JSON de `frontend/src/assets/i18n/pages/info/terms`; testes de paridade (`TermsVersionParityTests`) comparam o hash do frontend com o snapshot da versão vigente, a data de publicação com `termsLastUpdated`, o hash fixo dos arquivos 1.0.0 e o `currentVersion` dos environments com `TermsOfUse:CurrentVersion`.
- **Proteção do aceite contra grafo antigo:** `KinkConsentManagerDbContext` volta para `Unchanged` qualquer `UserKinkAcceptedTerm` ou `UserKinkAcceptedTermContent` marcado `Modified` no `SaveChanges`, salvo quando `AllowAcceptedTermWrites` está ligado, e só os dois fluxos ligam: `RecordAcceptanceAsync` (soltar a linha antiga) e `HardDeleteWithCascadeAsync` (soltar a linha da conta apagada). Assim o `UpdateAsync` do SDK, que marca o grafo inteiro de um usuário/token lido sem tracking, nunca regrava, religa ao usuário ou desarquiva um aceite, nem troca ou apaga o conteúdo comprimido (mesmo quando ele não foi carregado), inclusive no caso "grafo lido antes da substituição e gravado depois, com a linha antiga já arquivada" (`StaleAcceptedTermWriteTests`). Em `RecordAcceptanceAsync` as instâncias são desanexadas ao fim para o fixup do EF não religar um grafo antigo a elas. Vínculos externos e demais dados continuam gravados. Inserção (cadastro) e exclusão não são afetadas. Versão não declarada pelo cliente grava idioma, hash, data e conteúdo nulos.
- **Ordem de deploy:** a migration `UnifyTermsAcceptanceTables` (que converte `UserKinkAcceptedTermArchives` e elimina `TermsDocumentVersions`) precisa ser aplicada **antes** do deploy da API que usa as colunas novas; a API anterior não funciona depois dela.
- **Compressão (definição única):** seção `Compression` (`Algorithm`/`Level`, padrão `Zstd`/`Optimal`) via `ApplicationCompressionOptions` + `AddApplicationCompression`; vale para `AnswersJson` (`ChecklistPayloadProtector`), `Metadata` do perfil e `ProfileSnapshotJson` (`ProfileJsonPayloadSerializer`). `ChecklistProtection:EnableCompress` só liga/desliga a compressão do checklist.
- **Segurança em repouso e endurecimento HTTP (Ondas 7 e 8):** `ChecklistProtection` / envelopes `KCM1` (`KcmCrypto` + compressão `Compression` + AES-256-GCM); JWT HS512 com `refreshToken` em cookie `HttpOnly; Secure; SameSite=Strict` (`IAuthCookieService` / `AuthCookieOptions`) e CORS com `AllowCredentials` restrito a `Cors:AllowedOrigins` (`KcmCorsExtensions`); Data Protection; rate limiting global via `PerformanceTuning` + políticas nomeadas por enum/lista (`RateLimiting:Policies` via `ApiRateLimitPolicyType` — `Auth` 10 req/min em `register`/`login`/`activate/resend`/`password/forgot`/`refresh` e `SharedPublic` 30 req/min em `shared-checklists`, retornando `429` + `Retry-After`, com `ForwardedHeaders` restrito a `KnownProxies`/`KnownNetworks`). `ApiSecurityHeadersMiddleware` adiciona `Permissions-Policy`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (preservando UI de docs fora de `Production`) e, na rota pública `/api/v1/shared-checklists/*`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex, nofollow`; Swagger/OpenAPI bloqueados (`404`) em `Production`; Serilog com `SensitiveDataRedactionEnricher` e `EnableSensitiveDataLogging(false)` explícito no EF Core. Snapshot público do perfil nunca inclui login, e-mail, `AccountKind`, `PlanTier` ou `UserKinkId`.
- **Cache de share (v0.6):** `ISharedChecklistCacheService` (`SharedChecklistCacheService`) em 2 níveis sobre `CacheConfig` (`KeyPrefix = "kcm"`) / `ChecklistSharing:MultiTierCache` (fallback legado `ChecklistSharing:Cache` com chave `v2`): proteção única (`Zstd` + `AesGcm` via `ICachePayloadTransformService` com chave exclusiva de 32 bytes Base64 em `Protection:CryptographyKey`, `fail-closed` se ausente/inválida) gravando o mesmo `ProtectedCacheEntry` em L1 `Memory` (`300s`) e L2 `Redis` TCP/TLS (`3600s`, exige `rediss://` em URI ou `ssl=True` no formato clássico; `ChecklistSharing:Cache:Enabled=false` desliga L1 e L2). Polly (`TimeoutStrategy.Pessimistic`) compartilha circuit breaker entre leitura (`300ms`) e escrita (`1000ms`); remoção nunca usa breaker e faz 1 retry com `CancellationToken.None`. Chave `share:v3:{sha256}` (sem token em claro), logs estruturados (`EntryId` de 8 chars; seção `Serilog` nos `appsettings*.json` mantida inalterada), nenhuma consulta ao banco em acerto de cache (`D11`), nenhum `SetAsync` em escritas (`RN-02`) e invalidação isolada após commit em todos os fluxos (incluindo `PATCH`, mudança de status, `DELETE` de link vencido, exclusão de conta e troca de login).
- **Formato das respostas e respostas padrão do perfil (ondas CD-W2 a CD-W5):** `ChecklistAnswersDocument` lê v1 (sem `formatVersion`), v2 (strings) e v3 (`formatVersion` 3, enumeradores numéricos), chaveado por `questionUid` com `legacyId`, `origin` e `reviewStatus`. A API responde sempre em v3 em `GET`, `PUT`, `start-new` e no link público; não há cabeçalho de formato. O formato de entrada é identificado só pelo conteúdo JSON (`formatVersion` nas respostas; `schemaVersion` no rascunho, na exportação e no catálogo), e o frontend não envia cabeçalhos customizados no checklist. O link público usa `ToPublicJson` (v3), não expõe `origin` nem `reviewStatus` e omite as respostas pré-preenchidas ainda não confirmadas. O pré-preenchimento do perfil é sempre tentado ao iniciar um checklist. As respostas padrão (`ChecklistDefaults`, só nas perguntas elegíveis: 6 na Mínima e 16 na Completa; os padrões são validados contra a Completa) ficam no `MetadataProtected` do perfil e alimentam `ChecklistProfilePrefillService`; não aparecem no link, na exportação nem nos logs (as respostas do checklist aparecem no link, menos as pré-preenchidas ainda não confirmadas; `origin` e `reviewStatus` ficam de fora). `ChecklistAnswersFormatBackfillJob` converte em lote e vem desligado por padrão.
- **Qualidade:** NUnit 4 + AwesomeAssertions; Sonar isolado em `backend/sonar-project.properties` (separado do frontend no monorepo).

**Preenchimento Rápido, perguntas de escala.** `features/checklist/utils/quick-fill-steps.ts` gera um passo por pergunta (chave = `item.id`), com um ou dois `roles` (campo, rótulo, frase e ícone; as frases são `roles.<par>.primaryPhrase`/`secondaryPhrase` em `i18n/common`). O ícone vem de `icons` da pergunta ou do grupo no catálogo (§5.8) e é desenhado por `role-icon` (arquivos em `role-icon/icons/*.svg`, aplicados como máscara CSS na cor do texto; fonte de ícones só para os ícones próprios de perguntas, como `shield` e `camera`). A apresentação é o componente `quick-fill-scale-panels` (recebe um único modelo traduzido e emite escolha, limpeza, repetição e lado em destaque); o layout responde à largura do assistente por container query (`quick-fill`: até 599px um lado aberto; 600px ou mais lado a lado; 860px ou mais, tamanho completo). `core/utils/quick-fill-keys.ts` converte a tecla em atalho (letras pelo caractere mostrado; `event.repeat` é ignorado pelo assistente). O patch leva só o papel alterado (`0` e, quando `quickFill.sameAnswerEnabled` está ligado, `=`: os dois) e o assistente guarda as escalas ainda não refletidas em `answers()`, para teclas em sequência imediata. O passo exige os dois papéis; `isQuestionAnswered` e o progresso continuam aceitando um. Detalhes em [PreenchimentoRapidoDarReceber](./Features/done/PreenchimentoRapidoDarReceber/README.md).

**Preenchimento Rápido, conclusão.** A tela de conclusão abre quando a resposta dada no passo atual completa o checklist, em qualquer posição, desde que nenhum passo fique pendente (na escala de dois papéis, os dois lados; no último passo basta o checklist completo pelo progresso) (nos passos sem avanço automático, ao tocar em "Próximo"; na escala de dois papéis, depois do segundo). Quem já a viu e voltou para revisar avança normalmente. O último passo tem "Anterior" e "Próximo" (ou `↓`/`→`): sem resposta, bloqueia; com tudo respondido, abre a conclusão; com pendências, leva à primeira pendente. Revisar e exportar existem só na conclusão. Ao abrir o assistente com o checklist completo, ele começa nela.

### 5.6 Testes e Qualidade (`Jest 30` + `SonarCloud`)

- **Runner:** **Jest 30** com **`jest-preset-angular` 17** (`setupZonelessTestEnv()`) e **`jest-environment-jsdom`**.
- **Suíte Verificada (`2026-12-29`):** Frontend Jest **311 suítes `.spec.ts`**, **3387 testes unitários** (cobertura global **93,45% Statements / 93,37% Lines / 93,73% Functions / 82,93% Branches**); Backend NUnit **1554 Core + 189 API** aprovados.
- **Relatórios e Governança Estática:** `lcov.info`, `sonar-report.xml`, `junit/test-results.xml`, relatórios HTML (`coverage/html`, `coverage/jest-stare`, `coverage/jest-html-reporters`), `npm.cmd run check:i18n` (**1145** chaves em `pt-BR`/`en-US`/`es-ES`) e Prettier.

---

### 5.7 Enumeradores numéricos do checklist (catálogo `3.0`)

Os enumeradores do checklist são numéricos no JSON novo, começam em 0 e são congelados: nunca reordenar, renumerar ou reutilizar um valor; valor novo entra só no fim. Existem em C# (`backend/Core/KinkConsentManager.Core/Domain/Enums/`) e TypeScript (`frontend/src/app/core/models/enums/`), com os mesmos valores.

| Enum | Valores (base 0, congelados) |
|---|---|
| `ChecklistQuestionType` | `SingleChoice` 0, `MultipleChoice` 1, `RestrictedText` 2, `ScaleMatrix` 3 |
| `ChecklistItemOriginType` | `Base` 0, `Custom` 1 (reservado, sem uso em produção) |
| `ChecklistRolePairType` | `General` 0, `GivingReceiving` 1, `DominantSubmissive` 2, `SelfPartner` 3 |
| `ChecklistParticipantRoleType` | `Top` 0, `Bottom` 1, `Switch` 2, `Dominant` 3, `Submissive` 4, `Sadist` 5, `Masochist` 6, `Fetishist` 7, `Rigger` 8, `Bunny` 9, `Other` 10 |
| `ChecklistScaleLevelType` | `NotApplicable` 0, `HardLimit` 1, `SoftLimit` 2, `Curious` 3, `Enjoy` 4, `Favorite` 5 |
| `ChecklistReviewStatusType` | `Prefilled` 0, `Reviewed` 1 |
| `ChecklistOptOutType` | `NotApplicable` 0, `PreferNotToAnswer` 1 |
| `ChecklistVersionType` | `Minimal` 0, `Complete` 1, `UserCustom` 2, `TemplateCustom` 3, `Simplified` 4 |
| `ChecklistViewModeType` | `Classic` 0, `QuickFill` 1, `Stepper` 2, `Full` 3 |
| `ChecklistOrderGroupType` | `MultipleChoice` 0, `ScaleChoice` 1 |

- **`ChecklistVersionType`:** é a edição do checklist inteiro (campo `versionType` na raiz do catálogo e no checklist salvo), nunca de cada pergunta. O checklist base aceita `Minimal` 0, `Complete` 1 e `Simplified` 4 (`HasCatalog`). `UserCustom` e `TemplateCustom` estão reservados: o checklist base os recusa (`start-new` e `PUT`) com 400 `Validation.Checklist.VersionType.Invalid`. Checklist salvo sem o campo vale `Minimal`. O número da edição não indica ordem: 4 não é maior que 1.
- **Catálogo `3.0`:** `type`, `origin`, `rolePairId`, `participantRoles` e `id`/`value` das escalas são numéricos (`id` e `value` iguais). `order`, `color`, `contrastColor` e `icon` não mudam. O leitor aceita `2.0` (strings), `3.0` e `3.1` (numéricos); a versão corrente é `3.1`.
- **Respostas v3:** `formatVersion` 3 grava `primaryScale`, `secondaryScale`, `origin` e `reviewStatus` como números. `reviewStatus` ausente continua `null`. A leitura aceita v1, v2 e v3 pelo tipo JSON (string pelo mapa legado, número pelo mapa).
- **Recusa de resposta (`optOut`):** só em pergunta sem escala. É exclusiva por normalização (opções e textos são descartados, sem 400), conta como respondida, aparece no link público (`ToPublicJson`) e nas exportações; valor fora do mapa ou em escala é recusado na entrada ([OpcoesDeRecusa](./Features/done/OpcoesDeRecusa/README.md)). Deploy: backend antes do frontend.
- **Modo de preenchimento na conta:** a raiz do documento v3 pode trazer `viewMode` (`ChecklistViewModeType`; no frontend `classic`, `quick_fill`, `stepper`, `full`) e `viewModeUpdatedAt` (ISO UTC). Os dois andam juntos: modo desconhecido, tipo errado ou data ausente ou ilegível descartam o par, sem erro 400. Não mudam `formatVersion` nem `schemaVersion`, ficam cifrados no envelope `KCM1`, não são logados e não entram no link público (`ToPublicJson`), na exportação nem no backup JSON (o import os ignora). Sem migration.
  - **Vale o mais recente**, pela data do próprio modo, independentemente da disputa pelas respostas. No `PUT` sobre checklist existente (inclusive sobrescrita forçada): envio sem par válido preserva o salvo; par válido grava se não houver salvo ou se for mais novo ou igual. Data além de 5 min no futuro é limitada ao relógio do servidor.
  - **No app:** ao restaurar ou recarregar da conta, o remoto vence se o local não tiver data ou se o remoto for mais novo ou igual; remoto sem modo mantém o local; só se aplica quando há respostas com conteúdo real (`hasAnswerContent`) e nunca a partir da resposta de um salvamento. A comparação de conflito (`canonicalize`) ignora o modo.
  - **`409` no salvamento:** o app busca o remoto antes de perguntar. Com as mesmas respostas (e a mesma edição), adota a versão remota sem diálogo, aplica a regra do modo mais recente e reenvia uma única vez, com a nova `expectedVersion`, só se o modo local for mais novo; um novo `409` marca erro de sincronização, sem repetir. Com respostas diferentes, vale o diálogo de conflito.
  - Publicar o backend antes do frontend é desejável, não obrigatório: a API anterior ignora o par.
- **Contagem do autosave:** `ChecklistAutosaveService.nextAutosaveAt` (somente leitura) é o instante do próximo salvamento automático, o mais próximo entre o intervalo (`CHECKLIST_AUTOSAVE_INTERVAL_MS`) e o debounce on-line pendente (`CHECKLIST_ONLINE_DEBOUNCE_MS`); `null` desligado, parado ou salvando. O intervalo recomeça depois de cada salvamento bem-sucedido; uma falha mantém o ciclo. `app-autosave-countdown` só apresenta `m:ss` pelo relógio, com tique apenas com a aba visível e fora de regiões vivas.
- **Autosave e checklist vazio:** o salvamento automático nunca exclui o checklist on-line. Ao remover a última resposta, envia `PUT` com o documento vazio e a `expectedVersion`; um checklist que já estava vazio não é reenviado. Quando o `PUT` deixa o checklist sem nenhuma resposta confirmada (pré-preenchidas não revisadas não contam), o servidor revoga o link compartilhado ativo e invalida o cache dele (o link passa a responder 404); o checklist vazio permanece na conta. A revogação ocorre depois da gravação confirmada: se falhar, o `PUT` continua com sucesso (o link segue ativo, mostrando o checklist vazio, pois o cache é sempre invalidado) e só o tipo do erro é logado. A exclusão (`DELETE /checklists/current`, sem versão esperada) só ocorre por ação explícita. Restaurar sem nova consulta à conta não marca como salvo o que está em memória.
- **Comparação de conteúdo:** `ChecklistAnswersPayloadService.canonicalize` trata `origin` ausente como a origem base (a API grava a base quando o campo não vem), então rascunho sem `origin` igual à conta não abre conflito. `reviewStatus` ausente significa resposta da pessoa e é comparado como está. A importação JSON preserva `origin` e `reviewStatus` do arquivo.
- **Tooltips no toque:** `TOOLTIP_DEFAULT_OPTIONS_PROVIDER` (`core/config/tooltip.config.ts`) desliga os gestos de toque do Material em todo o app, que gravavam `touch-action: none` no elemento e travavam a rolagem. Em botão de explicação, `appSilentTooltipDescription` impede o `aria-describedby` com o texto inteiro.
- **Impressão do Clássico pelo navegador:** só em `@media print`, a primeira categoria e as de resposta escrita podem quebrar entre linhas; o título não se separa da primeira linha.
- **Envio do login:** só a impressão digital enviada é marcada como salva; uma resposta alterada durante o `PUT` continua pendente e é reenviada.
- **"Limpar tudo":** `clearAutosave()` espera o salvamento ou a restauração em curso e roda sob a trava do autosave; a tela só é zerada e o sucesso só é anunciado depois do `DELETE` confirmado. Espera e `DELETE` têm limite de 15 s (`CLEAR_WAIT_MS`); estourado o limite ou com falha, as respostas ficam, um aviso é mostrado e dá para tentar de novo.
- **"Iniciar novo" com login:** logo antes do `POST`, sob a trava, a conta é consultada. Respostas que a tela não mostrou (outro aparelho, versão diferente ou conteúdo ilegível) pedem uma confirmação própria; falha na consulta, ou sem resposta em 15 s (`ACCOUNT_WAIT_MS`), não cria nada. O salvamento desta própria aba não conta como mudança alheia. Visitante não consulta.
- **Restauração da conta no preenchimento:** enquanto a conta é consultada, `/checklist/fill` mostra o carregamento no lugar das perguntas, para nenhuma resposta ser sobrescrita pelo conteúdo que chega. As chamadas da restauração têm limite de 15 s; se ela falhar, o preenchimento fica pausado com aviso e "Tentar novamente", e o salvamento automático não envia nada sobre a conta desconhecida. Visitante não é afetado. Ao tentar novamente, o foco vai para o contêiner da página.
- **Conta desconhecida:** depois de uma consulta com falha, nenhum `PUT` de respostas sai (salvar, subida para a Completa ou importação) e o erro de sincronização fica visível até a conta ser consultada.
- **Fim da sessão:** `AuthService.sessionVersion` muda em login, logout e limpeza da sessão. Restauração ou salvamento iniciado antes é descartado (sem aplicar respostas, versão ou sinais e sem novo envio), inclusive após um diálogo de conflito, e a consulta de uma sessão não é reaproveitada por outra.
- **Dono das respostas:** memória e rascunho local pertencem a uma conta ou a visitante (`ChecklistStateService.ownerAccountId`; o identificador só é gravado dentro do conteúdo cifrado). Quando outra conta entra (`AuthService.onSessionUser`), as respostas da anterior são descartadas antes de qualquer tela, comparação ou envio; a mesma conta mantém o que não foi enviado, e respostas de visitante seguem para quem entra. Respostas de compartilhamento, "Iniciar novo" e exclusão de uma sessão encerrada não são aplicadas.
- **Conta não consultada:** no modo on-line nenhum `PUT` de respostas sai antes de a conta responder nesta sessão (`putCurrentChecklist`); "Iniciar novo" conta como consulta. Quando o refresh autentica um app que abriu como visitante (`AuthService.onSessionRestored`), a restauração consulta e reconcilia a conta.
- **Refresh entre abas:** o `POST auth/refresh` é serializado com `navigator.locks` (`kcm_session_refresh`); sem suporte, ou com a vez não concedida em `SESSION_LOCK_WAIT_MS` (5 s), segue sem ela; espera e requisição dividem o mesmo `SESSION_RESTORE_TIMEOUT_MS` (8 s), e uma recusa recebida sem a trava não apaga a dica de sessão. Se o cookie renovar para outra conta, a sessão local é encerrada. Nenhum token é guardado no navegador.
- **Setas no modo Guiado:** `←`/`→` repetem os botões de passo (`ChecklistStepperComponent`, regras de alvo em `core/utils/keyboard-targets.ts`, comuns ao Preenchimento Rápido).
- **Importação descartada no conflito:** escolher as respostas da conta mostra que o arquivo não foi aplicado, sem anunciar o backup como restaurado.
- **Rascunho JSON:** a exportação grava `formatVersion` 3 (`DRAFT_FORMAT_VERSION`); a importação aceita 1, 2 e 3.
- **Valor não mapeado:** na leitura, o campo é ignorado e o valor bruto fica nos campos `raw*`, que nunca são enviados à API nem exportados. Na entrada (upsert e importação), é rejeitado com a chave de erro existente.
- **Zero é valor válido:** nunca é tratado como falsy ou ausente (ver `PROJECT_GUIDELINES.md`, seção 1.4).

### 5.8 Catálogo ativo por edição do checklist

O checklist tem três edições preenchíveis. **Mínima** (`checklist-v1.json`, `versionType` 0, 9 grupos, 51 perguntas) e **Completa** (`checklist-v1-complete.json`, `versionType` 1, 14 grupos, 241 perguntas, 222 de escala) têm arquivo próprio. A **Simplificada** (`versionType` 4) não tem arquivo: reutiliza o da Completa e, no carregamento, `projectSimplifiedCatalog` (frontend) e `SimplifiedCatalogProjection` (backend) projetam só as perguntas de escala, os grupos que ainda tenham pergunta (hoje 11 grupos e 222 perguntas) e os níveis 0, 1, 3 e 4. Nenhum arquivo de catálogo se declara 4. O `versionType` vale para o arquivo inteiro, não por pergunta. As perguntas comuns à Mínima e à Completa são idênticas nos dois arquivos (mesmos UIDs). A matriz de troca que preserva respostas é só 0→1 e 4→1 (`isEditionUpgrade` / `ChecklistVersionTransitions`); o número da edição não indica ordem.

- **Frontend, registro das edições:** `CHECKLIST_CATALOG_BY_VERSION` liga cada `versionType` ao seu arquivo (a Simplificada aponta para o da Completa); `FILLABLE_CHECKLIST_VERSIONS` (token `CHECKLIST_FILLABLE_VERSIONS`) lista as edições que o app deixa preencher (hoje Mínima, Completa e Simplificada); `buildCatalogRequestForVersion` monta o pedido de carga da edição (o 4 vai no pedido).
- **Catálogo ativo:** `ChecklistCatalogService` mantém um catálogo `current` por vez. `activate(versionType)` troca o ativo; `isEditionReady` e `ensureEditionActive` garantem a edição certa antes de ler ou gravar. Carregar outra edição (perfil, link compartilhado) **não** troca o `current`, então não altera o `serialize` de um checklist em preenchimento. Restore, autosave, importação e exportação resolvem a edição pelo `versionType` do estado e só depois parseiam; o link usa o `versionType` do compartilhamento (Mínima se ausente) e carrega sem `activate`.
- **Grupo de ordenação (`orderGroup`):** cada grupo do catálogo declara `ChecklistOrderGroupType` (`MultipleChoice` 0 para escolha e texto, `ScaleChoice` 1 para escala). `sortGroupsForLanguage` ordena primeiro por ele, em todas as edições, inclusive `UserCustom`, e só depois pelo `orderLanguage` ou `order`. Campo ausente ou fora do mapa: o frontend deduz pelas perguntas (com alguma escala é `ScaleChoice`) e o backend carrega com `OrderGroup` nulo. `generate-checklist-uids.mjs` preenche o campo e recusa valor que não combine com as perguntas.
- **Ícones do grupo e da pergunta (`icons`):** cada grupo do catálogo informa os nomes dos ícones em `icons.primary` e `icons.secondary`, ou `null` para nenhum. Nomes aceitos: os do catálogo de ícones por tema ([lista completa](./Features/peding/EditorChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md)), em `CHECKLIST_ICON_CATALOG` (`core/models/checklist-icon.model.ts`). Na escala, são os ícones de cada papel; nas demais perguntas, `primary` aparece ao lado do título no Preenchimento Rápido (esses grupos usam `null`; só as perguntas com ícone próprio o mostram). A pergunta pode ter o seu próprio `icons` (opcional): vale o dela, por papel, e o que faltar vem do grupo. Pergunta sem dois papéis não herda de um grupo com dois ícones, porque cada um representa um papel. Nome desconhecido é ignorado. Sem nenhum dos dois na escala, ou quando a pergunta troca o `rolePairId` sem ícone próprio, vale o do par de papéis. Exemplo de pergunta com ícone próprio: `{ "id": "item_safeword_system", "icons": { "primary": "shield" } }`. As demais omitem o campo (nunca `null`). O backend guarda o campo no catálogo e não o interpreta.
- **Textos:** dentro do `orderGroup`, os grupos seguem o `orderLanguage` de `i18n/questions/groups/{lang}.json` quando definido, senão o `order` do schema (`UserCustom` usa só o `order`). Dentro do grupo, a Mínima, a Simplificada e a Completa ordenam as perguntas pelo rótulo exibido no idioma (`core/utils/question-order.helpers.ts`, `Intl.Collator` sem diferenciar acento e caixa, números por valor); o `order` é desempate e fallback de pergunta sem tradução, que vai ao fim. `UserCustom` e `TemplateCustom` usam o `order`. A ordem é aplicada no `schema` do `ChecklistStateService`, no painel de respostas padrão do perfil e, a partir de `ResolvedPreviewTexts.locale`, na prévia e nas linhas de exportação; o `ChecklistCatalogService` não é reordenado, então o `serialize` não muda com o idioma. Na Simplificada, os rótulos da escala vêm do bloco i18n `scalesSimplified` (*Não*, *Talvez*, *Sim*, *Não se aplica*); as demais edições usam `scales`.
- **Backend:** as respostas são lidas e validadas pela edição (`ChecklistAnswersDocument.Parse/FromEntries(versionType)` e `ChecklistAnswerKeyResolver.ForVersion`). `ChecklistAnswersMerger` mescla o `PUT` de app antigo; descer de edição é recusado. O aviso `cloudVersionUnsupportedWarning` aparece só para edição que o app não preenche.
- **Subida e início:** Mínima ou Simplificada para Completa mantém as respostas e não tem volta (confirmação "não poderá voltar"). Qualquer outra troca de edição inicia um novo preenchimento, com confirmação. Na importação de um JSON, um arquivo sem nenhuma resposta aproveitável no catálogo da edição dele é recusado antes de qualquer diálogo, envio ou limpeza (`hasImportableAnswers`, que lê o catálogo sem ativá-lo). Com respostas da pessoa no checklist atual, a mesma edição confirma a troca das respostas (o registro da conta é atualizado por `PUT` e o link compartilhado continua), a subida é confirmada e as demais trocas pedem a confirmação de perda do preenchimento atual; confirmadas, começam um novo preenchimento na edição do arquivo (mesma trava e conferências de "Iniciar novo", com segunda confirmação se a conta tiver respostas não vistas) e aplicam o arquivo, e cancelar não muda nada. Sem respostas da pessoa (o pré-preenchimento do perfil não conta), a subida não pede confirmação e um arquivo de outra edição inicia antes um novo preenchimento nessa edição (`startNew`); com login, a conta é consultada de novo imediatamente antes do `POST`, e respostas da pessoa, conteúdo ilegível ou falha na consulta impedem a troca. Se a troca não puder ser feita ou a sincronização estiver em erro, a importação é recusada com aviso e nada muda. O arquivo é aplicado e gravado sob a trava do autosave (`runExclusive`), depois de um envio em voo terminar; se um conflito desse envio mantiver as respostas da conta, o arquivo não é aplicado. Se a trava não vier em 15 s (`runExclusiveWithin`), a importação desiste de vez, sem aplicar, enviar ou apagar nada (`checklistImportWaitTimeout`), também antes do `start-new` de uma troca de edição; com o preenchimento novo já criado, espera a trava sem limite. A importação espera a gravação do arquivo por até 15 s (`IMPORT_SAVE_WAIT_MS`) antes de abrir o preenchimento; se o envio falhar, o aviso é o da falha e as respostas ficam em memória para o reenvio; se o limite vencer com o envio em curso, o aviso é neutro (`importSavingToAccount`). No envio pela subida de edição, só o que foi enviado conta como salvo: alterações feitas durante o envio continuam pendentes (`trackUpload`). Depois de um `startNew` com login, a conta conta como consultada e a versão criada é adotada, sem nova restauração. O autosave é exclusivo (`runExclusive`), para não gravar durante a troca de edição. O progresso é calculado pela edição.
- **Validação e conflito entre edições:** o frontend valida os níveis de escala pela edição do conteúdo que chega (nuvem, rascunho, importação), não pela do catálogo carregado, para a Simplificada não apagar os níveis 2 e 5 de um conteúdo da Mínima ou da Completa. Ao manter a versão do aparelho com a conta já na Completa, o envio vai na edição da conta. No conflito entre 0 e 4, o diálogo não fecha por Esc nem por clique fora (`disableClose`), e a falha do `start-new` sinaliza erro de sincronização, avisa na hora (`checklistEditionReplaceFailed`), mantém o rascunho e suspende o reenvio automático (`isAutoUploadSuspended`) até uma resposta nova, um salvamento manual ou uma nova leitura da conta.
- **Escala da Simplificada:** `resolveScalePresentation` mostra os botões Não, Talvez e Sim (níveis 1, 3 e 4). **Pular** grava 0: no Rápido, na pergunta atual, avançando pelo mesmo caminho do Próximo; no Guiado, no Clássico e na Página Única, em lote sobre as perguntas visíveis (`utils/group-skip.ts`, aplicado numa única atualização por `ChecklistStateService.setItemAnswers`), com um só anúncio de voz ou legenda. Com tudo já pulado, limpa e não avança. O 0 permanece no schema para a resposta de Pular não ser descartada. Os níveis 2 e 5 não entram na projeção. A nota da legenda (`legendSimplifiedHint`) explica as três respostas, uma por linha: Não é limite rígido, Talvez é interesse sem ser um sim e Sim é gosto. No celular, o Pular em grupo fica na mesma linha do botão principal. O Pular e o aviso de conclusão ignoram o segundo clique de um duplo clique.
- **Texto de "outro":** o limite é o `maxLength` da pergunta (padrão 120, `DEFAULT_OTHER_TEXT_MAX_LENGTH`). O `PUT` recusa acima dele com `Validation.Checklist.OtherTextTooLong`, sem cortar. O frontend limita os campos e, ao carregar respostas (rascunho local, restauração da nuvem e importação JSON), corta o excedente já gravado (`clampOtherText`), sem aviso.
- **Escala convertida em escolha única:** oito perguntas da Completa deixaram a escala (a nona, `item_attraction_amputees`, saiu do catálogo em 2026-12-25). A leitura (`ChecklistAnswersPayloadService.parseEntry`: nuvem, autosave local e link compartilhado) e a importação JSON (`ChecklistStateService.importDraft`) convertem a resposta antiga por `convertLegacyScaleAnswer`, com o mapa único `LEGACY_SCALE_CHOICE_MAP`, sem criar resposta afirmativa; "Não se aplica" (0) vira a recusa `optOut` 0. A API aceita a escala antiga, que não conta como respondida. Deploy: backend antes do frontend ([PerguntasEscolhaUnica](./Features/done/PerguntasEscolhaUnica/README.md)).
- **Perguntas unificadas:** `item_phone_sex_partner` saiu do catálogo e `item_phone_sex_others` ficou, com o título "Sexo por telefone". O mapa `MERGED_QUESTIONS` (`core/utils/merged-questions.ts`) e `ChecklistMergedQuestions` (backend) é aplicado em `ChecklistAnswersPayloadService.parseWithContext` e em `EntryReader.ReadAll` de `ChecklistAnswersDocument`. A resposta antiga da pergunta aposentada vale só se a que permanece não tiver escala em nenhum papel; com as duas respondidas, vale a que permanece. Nunca mistura papéis, e a troca não conta como descarte. `schemaVersion` continua 3.1, sem migration.
- **Perguntas retiradas sem unificação:** `item_public_visible_bondage`, `item_name_change`, `item_small_penis_humiliation`, `item_sexual_inadequacy_humiliation`, `item_public_verbal_humiliation`, `item_emasculation` e `item_privacy_removal` saíram do catálogo (`RETIRED_IDS`). A resposta antiga é descartada, sem ser transferida para outra pergunta. As dicas de Exibicionismo (cena de bondage) e de Humilhação sexual (desempenho e tamanho do pênis) foram ampliadas. Na mesma data entrou `item_erotic_humiliation` em `grp_domination_power`.
- **Posição na barra de progresso:** `ProgressIndicatorComponent` recebe `position` (0 a 100) à parte de `percentage`; a parte forte usa o menor dos dois e o `aria-valuenow` continua sendo o progresso. A `ChecklistPageComponent` calcula a posição pelo passo do Preenchimento Rápido, pela categoria aberta no Guiado ou pela rolagem (`ScrollPositionDirective`) no Clássico e na Página Única.
- **Escolha única convertida em múltipla:** `item_safeword_system` (Mínima e Completa) e `item_safer_sex_barriers` (Completa). Nos mesmos dois pontos de leitura, `convertSingleChoiceAnswer` transforma `selectedOption` em `selectedOptions` de um item; vale para qualquer pergunta que o catálogo declare múltipla. No perfil, o painel e o pré-preenchimento leem o `selectedOptionUid` antigo como lista. A API aceita os dois formatos e conta o antigo como respondido.
- **Perfil (RC-64):** elegíveis ao perfil são 6 na Mínima e 16 na Completa (`item_safer_sex_barriers`, `item_bondage_duration` e as oito convertidas de escala); os padrões são validados contra a Completa. Só pergunta de escolha única ou texto pode ser elegível, com as exceções de `PROFILE_TYPE_EXCEPTION_IDS` do script (sete ids, incluindo `item_safer_sex_barriers`). O catálogo declara `profileEligible`, e o `generate-checklist-uids.mjs --check` confere o tipo; o script não tem quantidades fixas. Na subida, o perfil preenche só as perguntas novas sem resposta. O painel do perfil carrega a Completa sem chamar `activate`.
- **Escolha da edição:** `ChecklistEditionFlowService` (provido pelo Explore e pela tela de início) concentra começar, continuar, migrar e iniciar novo; as edições vêm de `checklistVersions.offered` (`ui-behavior.json`, padrão `[0, 4, 1]`: 0 Mínima, 4 Simplificada, 1 Completa; o build recusa `UserCustom`, `TemplateCustom` e qualquer valor fora de 0, 1 e 4). O último modo é o `viewMode` salvo com o preenchimento (no rascunho local, nas preferências de navegação e, para quem está logado, na cópia da conta; ver §5.7). Sem esse registro (`savedViewMode` nulo), `resumeMode` devolve o sugerido para o aparelho: Clássico, ou Preenchimento Rápido abaixo de 768px. "Iniciar novo" mantém a edição em uso, exceto quando é a alternativa à migração.
- **Navegação:** `withInMemoryScrolling` (`ROUTER_SCROLLING_OPTIONS`) abre no topo e restaura ao voltar; `App` foca o `<main>` quando o caminho muda; `shared/components/back-to-top` é o botão flutuante, oculto abaixo de 768px em todos os modos de preenchimento, onde cobriria o "Próximo" ou a borda dos cartões.

#### Inclusão e remoção de perguntas

A validação aceita mudanças na quantidade e nas perguntas do catálogo, como preparação para o editor de checklist (o editor ainda não foi entregue).

- **Pergunta ou opção removida:** a resposta antiga deixa de aparecer ao carregar, sem erro. A leitura não altera o que está salvo; a resposta só é apagada quando o dono salva (exceção do formato v1 abaixo).
- **Pergunta incluída:** aparece como não respondida nos checklists que já existem.
- **Ordem de publicação:** se o site novo entrar no ar antes da API, a API pode descartar sem avisar a resposta de uma pergunta que ainda não conhece. Ao incluir perguntas ou opções, a API deve ser publicada primeiro.
- **Situação atual do deploy:** a pipeline publica a API e o frontend ao mesmo tempo, sem garantir qual termina antes. Por isso existe um intervalo curto de risco a cada inclusão. Para evitá-lo, publique a API, confirme que ela está no ar e só então publique o frontend.
- **Pergunta de outra edição:** continua recusada em v2 e v3, com erro tipado. É a exceção à leitura tolerante. Pergunta ou opção que não existe em nenhuma edição é descartada, e só a contagem vai para o log.
- **Opção de outra pergunta:** opção que existe no catálogo, mas pertence a outra pergunta, continua recusada em v2 e v3 e no perfil.
- **Item de opção vazio:** item vazio ou que não é texto é recusado em v2 e v3 e no perfil.
- **Leitura e job de conversão:** documento v2 com item removido não é regravado pela leitura nem pelo job `ChecklistAnswersFormatBackfillJob`, que pula a linha e registra só as contagens. No formato antigo v1, o job e o `PersistOnRead` (os dois desligados por padrão) regravam sem o que o catálogo não conhece.
- **Continua rígido:** estrutura, tipo, escala, limites e formato seguem recusados. No perfil, padrão de pergunta ou opção removida é descartado; pergunta não elegível continua recusada.
- **Rollback da API:** voltar a uma API anterior tem o mesmo risco da ordem de publicação: ela não conhece a pergunta nova e pode descartar a resposta.
- **Checklist esvaziado:** se todas as respostas enviadas forem descartadas, o checklist fica vazio e o link ativo é revogado.
- **Ponto para o editor de checklist:** mudar o tipo da pergunta, tirar todas as opções, desligar `allowOtherOption` ou reduzir `maxLength` ainda pode recusar dados antigos. O ID de uma opção também não deve ser reaproveitado em outra pergunta, porque a resposta antiga seria recusada em vez de descartada. O editor precisa tratar esses casos. Registro das decisões pendentes: [LEVANTAMENTO_FUNCIONAL_TECNICO.md, EC-D23 a EC-D25](./Features/peding/EditorChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md).
- **Pergunta só na Mínima (editor):** o `PUT` de app antigo em checklist da Completa seria recusado, porque a Completa precisa ter toda pergunta da Mínima. Hoje o script impede esse catálogo (`validateCommon`: pergunta da Mínima ausente na Completa).

Detalhes e decisões: [RevisaoCompletudeChecklist](./Features/done/RevisaoCompletudeChecklist/PLANO_IMPLEMENTACAO.md).

### 5.9 Persistência no navegador e sessão

Toda chave ligada a uma pessoa leva o sufixo da identidade, montado só por `resolveScopedStorageKey` (`core/storage/storage-key-scope.helper.ts`): `<base>_user_<id>` para a conta e `<base>_anonymous` para o visitante. O nome leva apenas o id numérico.

**Com escopo** (`localStorage`):

| Chave base | Conteúdo | Dono |
| ---------- | -------- | ---- |
| `kcm_checklist_autosave_enc_v1` | Rascunho cifrado | Dono das respostas |
| `kcm_checklist_guest_declined_v1` | Só o `savedAt` do rascunho de visitante preterido pelo da conta, sem respostas | Só conta |
| `kcm_user_profile_cache_enc_v1` | Cópia cifrada do perfil, sem respostas padrão | Só conta (nunca `_anonymous`) |
| `kcm_checklist_state_v1` | Modo, categoria e edição em uso | Dono das respostas; sem dono, escopo de preferências |
| `kcm_checklist_edition_choice_v1` | Edição marcada no passo 1 | Escopo de preferências |
| `kcm_export_layout_v1` | Último estilo do resumo da exportação (Moderna ou Clássica). O logout preserva; a exclusão da conta apaga | Escopo de preferências |
| `kcm_checklist_autosave_enabled_v1`, `kcm_checklist_online_autosave_enabled_v1` | Flags de salvamento automático | Escopo de preferências |
| `kcm_theme_v1`, `kcm_lang_v1`, `kcm_accessibility_v1`, `kcm_checklist_chrome_v1`, `kcm_external_ux_mode_v1` | Preferências | Escopo de preferências |

**Globais:** `kcm_session_hint_v1`, `kcm_storage_scope_hint_v1` (id da última conta), `kcm_auth_session_v1` (só limpeza de legado), a chave criptográfica `kcm_crypto_draft_session_key_v1` (IndexedDB), o legado `kcm_session_crypto_key_v1`, o lock `kcm_session_refresh`, `kcm:api-warmup-last-success`, os sorteios do mascote e do loading e as marcas de `sessionStorage` (`kcm_chunk_reload_at_v1`, `kcm_boot_retry`, `kcm_fatal_redirect_at_v1`, `kcm_support_feedback_unlock_v1`).

- **`StorageScopeService`:** só o `AuthService` escreve. `userId` é a conta confirmada pelo servidor; `preferenceUserId` vale também antes disso, pela dica `kcm_storage_scope_hint_v1` (aceita só com `kcm_session_hint_v1`), para o boot ler as preferências certas sem piscar. `lastUserId` continua disponível depois do logout. Os serviços reidratam por `onPreferenceScopeChange`, sem gravar.
- **Migração das chaves sem sufixo:** no primeiro acesso, vão para `_anonymous` (o destino existente prevalece). O rascunho vai para o `ownerAccountId` declarado no conteúdo cifrado, ou para o visitante; em disputa vale o `savedAt` mais novo, e o ilegível fica até ser apagado. O perfil sem sufixo é descartado. Conta sem preferências herda as do visitante (tema, idioma, acessibilidade, painéis e flags de salvamento).
- **Chave renomeada:** `kcm_a11y_v1` passou a `kcm_accessibility_v1`. O nome antigo sem sufixo ou `_anonymous` vai para o visitante, e o `_user_<id>` para a chave nova da mesma conta, no boot pela dica e no login, antes da herança. Se a nova já existe, ela vale e a antiga sai; se a escrita falhar, a antiga fica.
- **Dono do rascunho:** `ChecklistStateService.ownerAccountId` define a chave. O rascunho do visitante é movido para a conta que entra, só depois de a consulta à conta responder (se ela falhar, nada sai do lugar); se o dela for mais recente, o do visitante fica e a data dele é guardada em `kcm_checklist_guest_declined_v1_user_<id>`. Enquanto o rascunho tiver essa data, a conta não o reivindica, inclusive se já estiver restaurado em memória e sem alteração. O logout não apaga o marcador. Sem sessão, respostas ainda não reconciliadas (ex.: termos pendentes ou consulta que falhou) vão para a chave da conta, salvo quando o rascunho dela é mais novo que elas eram na entrada: aí voltam ao visitante se não mudaram desde então; alteradas com a conta autenticada, ficam só em memória, pendentes. O que mudar em memória durante a consulta (ex.: importação) não vai ao visitante nem é descartado.
- **Rascunho que não decifra:** a leitura é conferida antes de qualquer descarte; o que não foi lido não é apagado nem sobrescrito pela reconciliação.
- **Fim da sessão:** logout apaga o rascunho e o perfil da conta e todo o `sessionStorage`, mantendo preferências e navegação. Sessão expirada apaga a cópia do perfil (também quando o servidor recusa a sessão já no boot, com 400, 401 ou 403; em falha de rede, não) e preserva o rascunho na chave da conta. "Apagar preenchimento" e "Iniciar novo" sem sessão só devolvem as respostas ao visitante quando não há rascunho dele guardado. A limpeza do logout, da troca de senha e da exclusão roda mesmo que a tela que a pediu já tenha sido destruída. Se outra sessão começar antes de o `POST auth/logout` responder, `AuthService.logout()` não limpa a sessão nem emite (só completa) e avisa `onSupersededLogout(id)`, que apaga o rascunho e o cache do perfil de quem saiu. Na troca de senha e na exclusão, com outra conta ativa a sessão dela fica; saem só o rascunho e o cache do perfil de quem trocou a senha, ou todas as chaves da conta excluída. Troca direta de conta limpa só a memória. Exclusão de conta chama `purgeUserScope(id)`, que remove as chaves `kcm_*` com o sufixo da conta.
- **Gravação cifrada em voo:** `StorageOptions.canWrite` é consultado depois da cifra e logo antes do `setItem`; rascunho e perfil descartam a gravação se a chave foi apagada, recebeu conteúdo mais novo ou a conta foi excluída.
- **Chave criptográfica global:** uma só por navegador, não extraível. Cifra os dados de todas as identidades e não é apagada no logout nem na exclusão de conta.
- **Limite conhecido:** uma aba antiga pode regravar o rascunho de uma conta excluída em outra aba.

---

## 6. Padrões, Segurança e Decisões Técnicas

- **Separação Estrita Schema ↔ Tradução:** o arquivo `checklist-v1.json` nunca armazena textos em português/inglês diretamente; armazena IDs estáveis mapeados pelos dicionários de cada cultura suportada. Isso permite adicionar novos idiomas sem alterar o schema nem invalidar rascunhos salvos (`schemaVersion`).
- **Prevenção de Cache Permanente de Erro:** em repositórios com `shareReplay(1)` (`BaseCrudRepository`; no catálogo, `ChecklistCatalogService`), `catchError` limpa a referência em cache antes de propagar o erro, permitindo novas tentativas imediatas (*retry*).
- **Tokens de Injeção para Bibliotecas Pesadas e DOM:** `PNG_RENDERER` e `IMAGE_CANVAS_RENDERER` (`html-to-image`) e `PDF_MAKER_LOADER` (`pdfmake` 0.3 via `addVirtualFileSystem`) permitem *code-splitting* em produção e *mocking* determinístico no Jest sem renderização real de canvas.
- **Portabilidade Segura de Rascunhos:** `JsonDraftService` valida estrutura e compatibilidade de `schemaVersion`; `CsvExportService` aplica `\uFEFF` (UTF-8 BOM) e escape RFC-4180 completo.
- **Execução Zoneless:** sem dependência de `zone.js`; toda reatividade flui via Angular Signals e APIs de teste Jest compatíveis com `setupZonelessTestEnv()`.

---

## 7. Exemplos de Código

### Estado Reativo Genérico (`BaseStateService`)

```typescript
export abstract class BaseStateService<T extends object> {
  protected readonly stateSignal: WritableSignal<T>;
  readonly state: Signal<T>;

  protected constructor(initialState: T) {
    this.stateSignal = signal(initialState);
    this.state = this.stateSignal.asReadonly();
  }

  select<K extends keyof T>(key: K): Signal<T[K]> {
    return computed(() => this.stateSignal()[key]);
  }
}
```

### Integração Preparada para Futuras APIs (`BaseDataService` + `BaseCrudRepository`)

```typescript
@Injectable({ providedIn: 'root' })
export class ChecklistTemplateDataService extends BaseDataService<ChecklistSchemaSummary> {
  protected readonly resourcePath = 'api/v1/checklist-templates';
}

export abstract class BaseCrudRepository<T, TId extends EntityId = string> {
  protected abstract readonly service: ICrudOperations<T, TId>;
}
```

### Teste Unitário Zoneless no Padrão AAA (`Jest 30`)

```typescript
// Cenário: Exportação de rascunho JSON e validação da estrutura gerada.
// Objetivo: Garantir que o Blob produzido preserve schemaVersion e respostas atuais.
it('should serialize current state into a versioned JSON Blob', async () => {
  // Arrange
  const snapshot = { schemaVersion: '1.0.0', answers: { item_rope: { primaryScale: 'enjoy' } } };

  // Act
  const result = service.buildDraftBlob(snapshot);

  // Assert
  expect(result.filename).toMatch(/\.json$/);
  await expect(result.blob.text()).resolves.toContain('"schemaVersion": "1.0.0"');
});
```

---

## 8. FAQ

**1. O frontend V1 depende do backend?**
> Não. A V1 Checklist/Export continua 100% client-side. O backend em `backend/` é a trilha V2 (auth, sync criptografado e share público), consumível via `API_BASE_URL` / serviços cloud do frontend quando o opt-in de nuvem estiver ativo.

**2. Como trocar o schema estático atual por uma API REST?**
> Prover um novo adapter de catálogo (contrato de `CHECKLIST_CATALOG_ADAPTERS`, por exemplo sobre `BaseDataService`) em `app.config.ts`, mantendo as páginas e componentes intocados.

**3. Por que usar `StaticJsonCatalogAdapter` + `assets/i18n/` separados?**
> Permite validar a paridade estrutural automaticamente em build/test (`schema-integrity.spec.ts`), evoluir idiomas sem duplicar itens e preservar respostas salvas quando o usuário troca de idioma em tempo real.

**4. Como executar testes e build em Windows PowerShell?**
> Em ambientes Windows onde a ExecutionPolicy bloqueia scripts `.ps1`, utilizar sempre `npm.cmd`, `npx.cmd` e `ng.cmd` (`npm.cmd run test:coverage`, `npm.cmd run build:prod`).

---

## 9. Links Úteis

- [Regras de negócio](./README.md)
- [Referência técnica](./README-TECNICO.md)
- [Resumo de Alterações e Melhorias (CHANGELOG)](./CHANGELOG.md)
- [Perfil do usuário](./Features/done/PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [checklist](./Features/done/PerfilUsuario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)
- [Diretrizes do Projeto (PROJECT_GUIDELINES)](./PROJECT_GUIDELINES.md)
- [Blueprint Conceitual e Roadmap Futuro](./Blueprint.md)
- [Levantamento Funcional e Técnico V1](./Features/done/LEVANTAMENTO_FUNCIONAL_TECNICO.md)
- [Plano de Implementação Frontend V1](./Features/done/PLANO_IMPLEMENTACAO_FRONTEND.md)
- [Checklist de Implementação e Progresso](./Features/done/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)
- [Especificação Futura — i18n de Questões & Checklist Personalizável](./Features/peding/EditorChecklist/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md)
- [Histórico de Checklists — current + limite por plano](./Features/done/HistoricoChecklists/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/HistoricoChecklists/PLANO_IMPLEMENTACAO.md) · [Roadmap](./Features/done/HistoricoChecklists/ROADMAP.md)
- [Links de Compartilhamento — tabela dedicada + limite por plano](./Features/done/LinksCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./Features/done/LinksCompartilhamento/PLANO_IMPLEMENTACAO.md) · [Roadmap](./Features/done/LinksCompartilhamento/ROADMAP.md)
- [Compartilhamento V1 (token na checklist)](./Features/done/CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md)
- [Diretrizes de Cobertura — KinkConsentManager](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-Coverage-Frontend-KinkConsentManager.md)
- [Diretrizes de Code Smells — KinkConsentManager UI](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-CodeSmell-KinkConsentManagerUI.md)
- [Guia de Atualização de Pacotes Frontend](./SonarAndUpdate/Frontend/UpdatePackages/GuiaAtualizacaoPacotes-KinkConsentManagerUI.md)
- [Conjunto Homologado Frontend (2026-11-29)](./SonarAndUpdate/Frontend/UpdatePackages/2026-11-29-ConjuntoHomologado-Frontend.md)
- [Documento Funcional Auth & Sync](./others/Backend/DOCUMENTO_FUNCIONAL_AUTENTICACAO_E_SYNC.md)
- [Guia de Variáveis — Azure App Service](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)
- [Backup, replicação e failover do banco](./Features/peding/BackupReplicacaoFailoverBanco/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [plano](./Features/peding/BackupReplicacaoFailoverBanco/PLANO_IMPLEMENTACAO.md) · [progresso](./Features/peding/BackupReplicacaoFailoverBanco/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 10. Catálogo de Tecnologias e Recursos

Fontes vivas: [frontend/package.json](../frontend/package.json), [backend/Directory.Packages.props](../backend/Directory.Packages.props), [frontend/jest.config.js](../frontend/jest.config.js) e [frontend/Dockerfile](../frontend/Dockerfile). O inventário pacote a pacote está no [README técnico](./README-TECNICO.md#dependências-de-runtime-do-frontend).

### Frontend V1 (Implementado)

| Área | Tecnologia / Versão Declarada |
| ---- | ----------------------------- |
| Framework & Runtime | Angular `^22.3.0` (Standalone, Signals, **zoneless**), `@angular/cli` / `@angular/build` `^22.3.0`, Node `24` |
| Linguagem & Reatividade | TypeScript `~6.0.2` (`strict: true`, `strictTemplates: true`), RxJS `~7.8.0`, `tslib` `^2.8.1` |
| Design System & UI | **Angular Material** `^22.3.0`, `@angular/cdk` `^22.3.0`, **Font Awesome Free** `^7.3.1` (SVG + CSS), `sweetalert2` `^11.26.26`, `@popperjs/core` `^2.11.8`, fonte `Nunito`, sistema de 3 temas (`core/themes/`) |
| Internacionalização | `@ngx-translate/core` `^18.1.0`, `@ngx-translate/http-loader` `^18.1.0` (`pt-BR`, `en-US`, `es-ES`) + `check:i18n` |
| Segurança & Armazenamento Local | Web Crypto API (AES-GCM 256-bit via `CryptoService`), `BrowserStorageRepository`, `ChecklistAutosaveService` |
| Web Workers & Exportação Client-Side | Web Worker unificado (`core/workers/`): `html-to-image` `^1.11.13` (PNG e JPEG), `pdfmake` `^0.3.15` (PDF), XLSX OOXML modular (Moderno & Clássico), `@media print` / `window.print()`, CSV RFC-4180 + BOM, JSON Draft |
| Testes & Cobertura | **Jest** `^30.5.2`, `jest-preset-angular` `^17.0.3`, `jest-environment-jsdom` `^30.5.2`, `jsdom` `^28.0.0`, `@types/jest` `^30.0.0` |
| Relatórios de Teste & Qualidade | `jest-junit`, `jest-html-reporter`, `jest-sonar`, `jest-stare`, `jest-html-reporters`, Prettier `^3.10.1`, SonarCloud (`sonar-project.properties`) |
| Infraestrutura & Serving | Docker multi-stage, Nginx Alpine (`nginx.conf` com CSP, `/health` e cache policy), DevContainers |

### Backend V2 (Implementado)

| Área | Tecnologia / Status |
| ---- | ------------------- |
| Runtime & Host | .NET 10 (`net10.0`), ASP.NET Core, OpenAPI/Swagger, health `/health` `/ready` |
| SDK & Persistência | `SmartCoreHub.Core.SDK` **`20261225.2049.0`** (incl. `INotificationDispatchClient`, `ICachePayloadTransformService`, resiliência/auto-recuperação de startup e `EnableRetryOnFailure`), EF Core **`9.0.23`** + Npgsql **`9.0.4`**, schema `kink_consent` (Supabase) — [Conjunto Homologado 2026-11-29](./SonarAndUpdate/Backend/UpdatePackages/2026-11-29-ConjuntoHomologado.md) |
| Auth & Checklist | JWT HS512, refresh rotation, upsert/get criptografado, share token público |
| Contato | `Markdig` `1.8.0` e `HtmlSanitizer` `11.0.103` (registrados, fora do envio em texto simples); `SkiaSharp` e `SkiaSharp.NativeAssets.Linux.NoDependencies` `4.159.0` (imagens: recurso futuro) |
| Cache & Perf | `CacheConfig` (`KeyPrefix = "kcm"`) + `ChecklistSharing:MultiTierCache` v0.6 (L1 `Memory` 300s + L2 `Redis` TCP/TLS 3600s com `Protection` única Zstd+AES-GCM e Polly; fallback `ChecklistSharing:Cache`), `PerformanceTuning` (Kestrel, pool, rate limit), `RateLimiting:Policies` (`ApiRateLimitPolicyType`), `ApiSecurityHeadersMiddleware`, `SensitiveDataRedactionEnricher` |
| Testes & Sonar | NUnit 4 + AwesomeAssertions (**1289 Core + 156 API**); `backend/sonar-project.properties` (escopo isolado do FE) |
| Roadmap restante | E2E Zero-Knowledge total, custom builder, contratos D/s — ver [Blueprint.md](./Blueprint.md) |

---

## 11. Funcionalidades de negócio

O produto é um checklist de limites e consentimento. No navegador a pessoa preenche, guarda e exporta sem enviar as respostas. Com conta, pode sincronizar uma cópia criptografada e publicar um link somente leitura.

### 11.1 Checklist de limites e consentimento

O checklist tem três edições preenchíveis: **Mínima** ([`checklist-v1.json`](../frontend/src/assets/schemas/checklist-v1.json), 9 grupos, 51 perguntas), **Simplificada** (projeção da Completa, só escala, 11 grupos, 222 perguntas, `versionType` 4) e **Completa** ([`checklist-v1-complete.json`](../frontend/src/assets/schemas/checklist-v1-complete.json), 14 grupos, 241 perguntas, incluindo as da Mínima). Os textos ficam nos dicionários de [`frontend/src/assets/i18n/`](../frontend/src/assets/i18n/). Na Mínima e na Completa a escala tem seis níveis: *Não se aplica*, limite rígido, limite flexível, curiosidade, gosta e favorito (`not_applicable`, `hard_limit`, `soft_limit`, `curious`, `enjoy`, `favorite`). Na Simplificada os botões são *Não*, *Talvez* e *Sim*; *Pular* grava 0; o avanço depende do modo (ver a escala da Simplificada, acima).

Grupos e número de perguntas por edição:

| Grupo | Mínima | Simplificada | Completa |
| ----- | :----: | :----------: | :------: |
| Segurança, Saúde e Aftercare | 4 | — | 9 |
| Materiais e instrumentos preferidos | 2 | — | 2 |
| Afeto, Preliminares e Geral | 7 | 16 | 16 |
| Atos sexuais | — | 20 | 20 |
| Atração física e fantasia | — | — | 8 |
| Bondage e Contenção | 8 | 23 | 23 |
| Cenas de roleplay | — | 20 | 20 |
| Dominação, Submissão e Poder (D/s) | 7 | 39 | 39 |
| Fluidos corporais | — | 15 | 15 |
| Grupo, exibição e voyeurismo | — | 15 | 15 |
| Impact Play | 6 | 14 | 14 |
| Práticas de Borda e Alto Risco (RACK) | 4 | 15 | 15 |
| Sensação e Dor Consensual | 7 | 20 | 20 |
| Vestimenta, Fetiche e Brinquedos | 6 | 25 | 25 |
| **Total de perguntas** | **51** | **222** | **241** |

Cada item pode ser escala, escolha simples ou múltipla, texto livre ou papel duplo. Toda pergunta sem escala também aceita "Não se aplica" ou "Prefiro não responder", exclusivas, que contam como respondidas. Nas três edições preenchíveis, as perguntas de cada grupo aparecem em ordem alfabética do idioma (ver §5.8). Em `/checklist` a pessoa pode começar direto no **Modo Clássico** pelo atalho de entrada ou escolher um dos quatro modos da seção **Modos de preenchimento**. O preenchimento segue na mesma rota `/checklist/fill`, depois dessa confirmação:

- **Preenchimento Rápido** — assistente com um passo por pergunta e atalhos `1–6` (até `9` nas perguntas de escolha, contando as recusas). Nas de dois papéis, `Q W E R T Y` respondem o segundo lado. Na Simplificada, `1–3`, `Q W E` e `S` para pular e avançar.
- **Guiado (Passos)** — um passo por vez, com revisão final.
- **Clássico** — folha compacta.
- **Página Única** — todas as questões na mesma página.

`checklistFillGuard` impede abrir o preenchimento sem essa confirmação. A tela Explore (`/explore`) mostra a seção **Ferramentas** com o cartão Checklist e o progresso já salvo. A subida da Mínima ou da Simplificada para a Completa mantém as respostas e não tem volta; iniciar novo em outra edição pede confirmação e substitui o atual; não há descida (ver §5.8).

Cada grupo, pergunta e opção tem UID estável (`group_<guid>`, `question_<guid>`, `option_<guid>`), congelado desde o catálogo `3.0` (atual `3.1`), e um `languageStringKey` que aponta para a chave de i18n. As respostas são gravadas por `questionUid`, com o ID legado como referência de compatibilidade. Quando o perfil tem respostas padrão, o checklist novo recebe a cópia delas como `prefilled`: elas exibem o badge "Pré-preenchida do perfil" e só contam como respondidas depois de revisadas (pelo botão "Próximo" ou, nos modos Clássico, Página Única e Preenchimento Rápido, quando a seção fica visível).

### 11.2 Guardar, exportar e ler de novo

- **Autosave local:** AES-GCM no navegador, só quando há alteração pendente. Trocar o idioma não apaga as respostas.
- **Importar JSON** (restaurar o backup) no passo 0 da tela de modo e **baixar o backup** na exportação, com checagem de `schemaVersion`. O passo 0 aparece sempre sem login; com login, depois de a conta ser consultada sem falha (`ChecklistCloudAutosaveService.isAccountChecked`), com ou sem respostas. Se a consulta falhar, ou se o registro da conta tiver respostas que o app não conseguiu aplicar (versão de schema não aceita, JSON ilegível ou chaves desconhecidas) e a tela estiver sem respostas da pessoa na hora da consulta, fica oculto, para não substituir um checklist salvo. Com respostas da pessoa, toda importação pede confirmação (§5.8).
- **Exportar** em `/checklist/export`: imagem (JPEG na Moderna, PNG na Clássica), PDF (`pdfmake`), XLSX (layouts Moderno e Clássico), impressão, CSV UTF-8 com BOM e JSON Draft; toggle local opcional anexa interesses do perfil **após** o checklist. PNG, PDF, XLSX, CSV e JSON pesados rodam no Web Worker de `core/workers/`. Na Simplificada, prévia, arquivos, impressão e link público usam *Não*, *Talvez*, *Sim* e *Não respondido*: `core/utils/results-view.helper.ts` tira o nível 0 das escalas e das respostas exibidas (sem mudar o valor gravado, o JSON de backup nem o progresso), e a legenda moderna ganha o item de marcador vazio.
- **Compartilhado:** `/checklist/shared/:token` mostra a cópia publicada (checklist + seção de perfil se o link tiver snapshot), sem edição. O primeiro link exige o checklist completo; com link ativo, a página abre se ainda houver alguma resposta, mesmo com perguntas pendentes.

### 11.3 Conta, sessão e cópia on-line

Telas: `/signin`, `/sign_up`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/activate`.

A API em `api/v1` faz o seguinte:

| Capacidade | Contrato |
| ---------- | -------- |
| Cadastro | `POST auth/register` — conta fica pendente de ativação |
| Ativação | `POST auth/activate` e `POST auth/activate/resend` |
| Senha | `POST auth/password/forgot` e `POST auth/password/reset` |
| Sessão | `POST auth/login`, `POST auth/refresh`, `POST auth/logout`, `GET auth/me` |
| Contas vinculadas | `POST account/external-logins/{provider}` vincula; `DELETE account/external-logins/{provider}` desvincula um provedor; `DELETE account/external-logins` desvincula todos. Trocar o login nunca remove vínculos. Na última forma de login de conta sem senha, os dois `DELETE` exigem `?confirmAccountDeletion=true` e reautenticação recente (até 5 min) no provedor e então excluem a conta (`accountDeleted`). Vincular um 2º provedor depende de `Authentication:ExternalLinking:MultipleProvidersEnabled` (padrão `false`; senão `403`). No frontend, o vínculo e a reautenticação Microsoft usam MSAL em popup (`KCM_MICROSOFT_MSAL_ENABLED`); o login da tela inicial não muda. Ver [ContasVinculadasMultiplas](./Features/done/ContasVinculadasMultiplas/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |
| Perfil (preferências) | `GET` e `PUT profile` — 404 até o primeiro save; `AccountKind`/`PlanTier` só leitura |
| Checklist da conta | `GET`, `PUT` e `DELETE checklists/current` |
| Publicar link | `POST` e `DELETE checklists/current/share` — `includeProfile` opt-in grava/limpa snapshot. O primeiro `POST` exige checklist completo (422 se incompleto). Com link ativo, opções e regeneração não dependem de completude |
| Ler link | `GET shared-checklists/{token}` — anônimo; `profile` null ou snapshot Zero-PII; cache em memória. Abre enquanto o link estiver ativo e o checklist tiver alguma resposta confirmada, mesmo incompleto; sem respostas, 404. `ToPublicJson` omite as entradas `prefilled` não confirmadas (calculado a cada leitura; o cache guarda a entidade cifrada, não a visão pública) |

O corpo salvo na nuvem vai comprimido (Zstd) e cifrado (AES-GCM). O e-mail de ativação e de senha temporária sai pelo dispatch do `SmartCoreHub.Core.SDK`. Há uma linha por usuário.

### 11.4 Idioma, tema, ajuda e privacidade

- **Idioma (por enquanto):** `pt-BR`, `en-US`, `es-ES`, com detecção do navegador e a mesma lista na API. Preferências `pt` / `pt-*` resolvem para `pt-BR`; `en` / `en-*` para `en-US`; `es` / `es-*` para `es-ES`.
- **Tema:** Sóbrio, Claro Vermelho e Escuro Vermelho, com palpite inicial por `prefers-color-scheme`.
- **Acessibilidade:** leitura ao focar, legendas, alto contraste, tamanho de fonte e menos animação.
- **Informação:** `/help`, `/privacy` e o Glossário em `/glossary` (conteúdo gerado por IA, não revisado).

O que ainda está no roadmap (builder de checklist próprio, Zero-Knowledge de ponta a ponta) continua em [Blueprint.md](./Blueprint.md).
