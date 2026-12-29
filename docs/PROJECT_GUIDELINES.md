# PROJECT_GUIDELINES — KinkConsentManager

Documento normativo de referência para desenvolvedores e agentes de IA do **KinkConsentManager**.
Consolida os padrões técnicos, regras de arquitetura, qualidade e governança aplicáveis à base de código atual (V1 Checklist em `frontend/` + Backend V2 em `backend/`).

**Último alinhamento documental:** `2026-12-13` (Onda 8: refresh token em cookie `HttpOnly; Secure; SameSite=Strict` + `accessToken` em memória, chave AES-GCM não extraível em IndexedDB com migração transparente, `noindex`/`no-referrer` na página pública `/checklist/shared/:token` e limpeza completa no logout/exclusão; Onda 7: rate limiting nomeado via enum/lista `RateLimiting:Policies`, `ApiSecurityHeadersMiddleware`, bloqueio de Swagger em `Production`, `SensitiveDataRedactionEnricher` e `EnableSensitiveDataLogging(false)`; Onda 9 LGPD Termos de Uso; Regra obrigatória `R-GOV-ACCOUNT-DELETION` de exclusão definitiva de conta; Perfil opt-in no share/export com snapshot Zero-PII; Frontend Angular/Material `22.3.0`; Backend .NET 10 Auth/Sync/Share/Profile; cache `ChecklistSharing:Cache`; culturas `pt-BR`/`en-US`/`es-ES`; `R-GOV-GUIDELINES`).

---

## Sumário

1. [Introdução](#1-introdução)
2. [Estrutura do Repositório e Stack de Referência](#2-estrutura-do-repositório-e-stack-de-referência)
3. [Backend (.NET 10 + SmartCoreHub — V2)](#3-backend-arquitetura-smartcorehubbackend--smartcorehubcoresdk--supabase-ef-core--v2)
4. [Frontend (Angular 22 + Angular Material 22.3 — Ativo na V1)](#4-frontend-angular-22--angular-material-223--ativo-na-v1)
5. [Testes e Qualidade (Jest 30 + Sonar)](#5-testes-e-qualidade-jest-30--sonar)
6. [Padrões Obrigatórios](#6-padrões-obrigatórios)
7. [Checklist Rápido de Entrega](#7-checklist-rápido-de-entrega)
8. [Fontes Consolidadas](#8-fontes-consolidadas)

---

## 1. Introdução

### 1.1 Objetivo do Documento

Centralizar em um único ponto as regras arquiteturais, convenções de código, padrões de testes e salvaguardas de privacidade/governança do **KinkConsentManager**. Consulte este guia antes de criar ou refatorar componentes, serviços, repositórios, schemas, traduções, testes ou infraestrutura.

### 1.2 Hierarquia de Fontes

Quando houver divergência entre documentos:

1. **Código ativo em [frontend/](../frontend) e [backend/](../backend)** — fonte da verdade operacional.
2. **Este guia (`PROJECT_GUIDELINES.md`)** — regras transversais de implementação e qualidade.
3. **Arquitetura e Documentos** ([ARCHITECTURE.md](./ARCHITECTURE.md), [Features/](./Features/), [others/Backend/](./others/Backend/)) — contratos V1/V2.
4. **Guias Especializados** em [SonarAndUpdate/Frontend/](./SonarAndUpdate/Frontend/) e [SonarAndUpdate/Backend/](./SonarAndUpdate/Backend/) — testes, coverage, Code Smells e pacotes.
5. **Visão Conceitual e Roadmap Futuro** ([Blueprint.md](./Blueprint.md)) — horizonte além do já entregue.

### 1.3 Princípios Gerais

- **Privacidade Zero-Knowledge (V1 local):** no fluxo 100% client-side, dados preenchidos ficam no navegador ou em arquivos exportados. No fluxo V2 com nuvem, respostas em repouso usam compressão + AES-GCM no servidor; share público e sync são opt-in.
- **SOLID & Desacoplamento:** manter separação clara entre `models`, `repositories`, `services`, `shared` (*Dumb Components*) e `features` (*Smart Pages*).
- **Idiomas de Código vs. Documentação:**
  - Código, símbolos TypeScript, arquivos e nomes de testes (`describe`/`it`) em **inglês**.
  - Documentação, comentários de contexto não óbvios e cabeçalhos de cenário em testes (`// Cenário:` / `// Objetivo:`) em **português**.
  - Textos exibidos ao usuário **nunca ficam hardcoded** em TypeScript/HTML: vivem exclusivamente nos dicionários modulares de `frontend/src/assets/i18n/` (ver a árvore na seção 2.1).
- **Segredos e Ambiente:** nunca versionar credenciais, chaves privadas ou strings de conexão reais em código, Markdown ou arquivos Compose/Docker.

### 1.4 Governança de Schemas e Contratos (R-GOV-SCHEMA)

- Os arquivos [checklist-v1.json](../frontend/src/assets/schemas/checklist-v1.json) (edição Mínima, `versionType` 0) e [checklist-v1-complete.json](../frontend/src/assets/schemas/checklist-v1-complete.json) (edição Completa, `versionType` 1) definem o contrato estrutural (`schemaVersion`, escalas, grupos, papéis e itens). A Simplificada (`versionType` 4) não tem arquivo próprio: é a projeção da Completa, só com perguntas de escala. Pergunta comum à Mínima e à Completa é idêntica nos dois, com o mesmo UID (conferido por `npm.cmd run catalog:uids -- --check`).
- Toda inclusão, remoção ou renomeação de ID no schema exige atualização simultânea em **todos** os arquivos de tradução (`pt-BR`, `en-US`, `es-ES`) e aprovação automática do teste [schema-integrity.spec.ts](../frontend/src/app/core/models/__tests__/schema-integrity.spec.ts).
- Alterações incompatíveis com rascunhos salvos exigem evolução explícita de `schemaVersion`.
- **UIDs congelados (D-03, D-11):** grupos, perguntas e opções têm UID `group_<guid>`, `question_<guid>` e `option_<guid>`, gerado uma única vez por `npm.cmd run catalog:uids` e gravado no catálogo. Nunca gere UID em tempo de execução. No golden [checklist-uid-golden.json](../frontend/src/app/core/models/__tests__/checklist-uid-golden.json) (`id -> uid`), entrada existente nunca muda, exceto a de id em `RETIRED_IDS`; só entram novas. Ao remover pergunta ou opção, o id entra em `RETIRED_IDS` de `frontend/scripts/generate-checklist-uids.mjs`, o seu UID nunca é reutilizado, e a API e o app descartam o que não existe mais no catálogo. A elegibilidade ao perfil (`profileEligible`) é declarada no próprio catálogo, e o script não tem quantidades fixas.
- **Unificação de perguntas:** quando uma pergunta passa a valer em outra, a aposentada entra no mapa `MERGED_QUESTIONS` (`frontend/src/app/core/utils/merged-questions.ts`) e no `ChecklistMergedQuestions` do backend, com o mesmo conteúdo nos dois lados, e o id vai para `RETIRED_IDS`. Pergunta só retirada, sem unificação, não tem entrada no mapa: a resposta antiga é descartada. O UID de pergunta aposentada não é reaproveitado.
- **Ordem dos grupos:** todo grupo do catálogo declara `orderGroup` (0 escolha e texto, 1 escala), que ordena antes do `orderLanguage` e do `order`. Não misturar escala com escolha no mesmo grupo das edições base.
- **Ícones do catálogo:** todo grupo declara `icons` (nomes de `CHECKLIST_ICON_NAMES`, ou `null` em escolha e texto); a pergunta só declara o seu quando difere do grupo (ex.: `{ "id": "item_safeword_system", "icons": { "primary": "shield" } }`), e sem ícone próprio omite o campo, nunca `null`. Só escala de dois papéis usa `secondary`. Para mudar um ícone, edite o JSON (nos dois catálogos, se a pergunta ou o grupo existir em ambos) e rode `npm.cmd run catalog:uids`; não é preciso alterar testes. Cor nunca vai no JSON nem fixa no SVG: vem do tema.
- **Ordem das perguntas:** nas edições base (Mínima, Completa e Simplificada) a tela ordena as perguntas de cada grupo pelo rótulo do idioma, e o `order` é só desempate e fallback de pergunta sem tradução; no `UserCustom` e no `TemplateCustom` o `order` é a ordem exibida.
- **Catálogo (D-18):** a versão atual é `"3.1"`, com enumeradores numéricos. `3.0`, `2.0`, `1.0.0` e `1.1.0` seguem aceitas. Regex aceito: `^\d+\.\d+(\.\d+)?$`.
- **Enums congelados (EN):** os enumeradores do checklist (`ChecklistQuestionType`, `ChecklistItemOriginType`, `ChecklistRolePairType`, `ChecklistParticipantRoleType`, `ChecklistScaleLevelType`, `ChecklistReviewStatusType`, `ChecklistOptOutType`) começam em 0 e são congelados. Nunca reordene, renumere ou reutilize um valor; valor novo entra só no fim. Os enums C# (`Domain/Enums/`) e TypeScript (`core/models/enums/`) devem ter os mesmos valores. Valor não mapeado: a leitura ignora e preserva o bruto; a entrada rejeita.
- **Edição do checklist:** `ChecklistVersionType` (`Minimal` 0, `Complete` 1, `UserCustom` 2, `TemplateCustom` 3, `Simplified` 4) segue as mesmas regras de enum congelado e vale para o checklist inteiro. O checklist base aceita 0, 1 e 4; a edição sobe (0→1 e 4→1), nunca desce. O número da edição não indica ordem.
- **Regra do 0 (EN):** 0 é valor válido em todos os enums e nunca pode ser tratado como falsy ou ausente. No TS use `value !== null && value !== undefined`, nunca `if (value)`. No C# compare com `null` explícito (`HasValue`), nunca com `default`.

### 1.5 Governança de Controle de Versão e Git (R-GOV-GIT)

- **Proibido** executar `git commit`, `git push`, criar/alternar `branch` ou abrir Pull Requests (PRs) de forma autônoma por assistentes ou automações.
- **Isolamento Local Obrigatório:** todas as alterações permanecem exclusivamente na árvore de trabalho local (*working directory* / *stage*) para revisão, validação de diffs e versionamento pelo desenvolvedor responsável.
- **Stage parcial:** o procedimento de stage ao fim da demanda (o que entra e o que fica fora) está em [GIT_STAGING_GUIDELINES.md](./GIT_STAGING_GUIDELINES.md).

### 1.6 Adesão Obrigatória às Diretrizes para Todo Novo Desenvolvimento (`R-GOV-GUIDELINES`)

- **Escopo Universal:** qualquer **novo desenvolvimento, funcionalidade, serviço, utilitário ou criação/refatoração de componente** — seja por desenvolvedor ou agente de IA — **deve obrigatoriamente seguir todas as regras deste `PROJECT_GUIDELINES.md`**.
- **Inconformidade Bloqueante:** componentes ou serviços criados fora do padrão **4+1**, sem `ChangeDetectionStrategy.OnPush`, com imagens sem `alt` descritivo, botões/ícones/textos interativos sem `title` (`[attr.title]`) ou atributos ARIA adequados, com strings visíveis ou atributos de acessibilidade **hardcoded fora de `frontend/src/assets/i18n/`**, sem encapsulamento de terceiros ou sem testes unitários Jest são considerados fora de conformidade e devem ser ajustados antes de concluir a entrega.

### 1.7 Governança de Exclusão Definitiva de Conta — LGPD (`R-GOV-ACCOUNT-DELETION`)

- **Escopo Universal:** toda nova funcionalidade, entidade/tabela EF Core, coluna vinculada ao usuário, entrada de cache, token, arquivo ou chave de armazenamento no navegador (`localStorage`, `sessionStorage`, `IndexedDB`) criada para o usuário **deve obrigatoriamente ser integrada ao processo de exclusão definitiva da conta (`DeleteAccount`)** antes de concluir a entrega.
- **Backend (`DELETE /api/v1/account`):**
  - Configurar o relacionamento na Fluent API com `OnDelete(DeleteBehavior.Cascade)` e garantir a inclusão/remoção explícita em `UserKinkRepository.HardDeleteWithCascadeAsync` (mantendo compatibilidade também com provedores sem cascata nativa como EF InMemory).
  - Garantir invalidação de cache e revogação/limpeza de tokens e registros derivados em `AccountService.DeleteAccountAsync`.
  - Atualizar a cobertura de regressão em `UserKinkRepositoryTests` sempre que uma nova entidade vinculada a `UserKink` for adicionada.
  - **Exceção explícita (registro de aceite dos Termos):** o aceite (`UserKinkAcceptedTerm`) não é apagado com a conta: a própria linha é solta do usuário (`UserKinkId` nulo, `OriginalUserKinkId` e motivo `AccountDeleted`) no mesmo `SaveChanges` que apaga a conta, na tabela única `UserKinkAcceptedTerms`, e **não é removida** pela exclusão. Também guarda, comprimido, o texto dos Termos e da Política vigentes apresentados no aceite. Guarda data, versão, IP, origem e login do aceite, sem outros dados da conta. Conta sem aceite não gera linha arquivada. Nenhuma outra tabela tem essa exceção; qualquer nova exceção exige aprovação do PO. Logs nunca registram IP, login nem o conteúdo do aceite.
- **Frontend (`DeleteAccountPanelComponent`):**
  - Garantir limpeza de estado em memória (`Signals`), caches e chaves locais vinculadas ao usuário em `DeleteAccountPanelComponent.onConfirmDelete` (seguindo o mesmo ciclo de limpeza do logout).
  - Os dois caminhos de exclusão (`DeleteAccountPanelComponent` e o último desvínculo em `LinkedAccountsPanelComponent`) chamam `ChecklistSessionService.purgeAccountStorage(id)`, que remove as chaves `kcm_*` terminadas em `_user_<id>` em `localStorage` e `sessionStorage`. O logout não faz esse purge: preferências e navegação da conta ficam.
  - **Exceção:** a chave AES-GCM do IndexedDB é global por navegador e não é apagada. Ela cifra os rascunhos e perfis das outras contas e do visitante; apagá-la os inutilizaria, e os dados da conta excluída já saem pelo sufixo.

---

## 2. Estrutura do Repositório e Stack de Referência

### 2.1 Mapa da Raiz

```text
kinkconsentmanager/
├── .devcontainer/                       # Containers de dev (frontend-container ativo + backend-container reservado V2+)
│   ├── docker-compose.yml
│   ├── frontend/devcontainer.json
│   └── backend/devcontainer.json
├── docs/                                # Documentação técnica, specs V1, testes e atualização de pacotes
│   ├── ARCHITECTURE.md
│   ├── PROJECT_GUIDELINES.md
│   ├── CHANGELOG.md
│   ├── README.md
│   ├── Blueprint.md
│   ├── Features/                        # Em andamento na raiz; done/ (entregues), peding/ (planejadas) e rejected/
│   ├── Improvements/                    # Melhorias; done/ (concluídas)
│   ├── SonarAndUpdate/                  # Code smells, cobertura e pacotes: Backend/ e Frontend/
│   ├── QA/                              # Roteiros e relatórios
│   ├── Tools/                           # Scripts de manutenção do banco
│   └── others/                          # Backend/ (documentos), brand/, examplejson/, references/ e modelos de e-mail
├── frontend/                            # SPA Angular 22 + Angular Material 22.3 (V1 Checklist & Export)
│   ├── public/                          # Favicons e ícones PWA (silhueta com chifres e rabinho, sem rosto, fundo transparente: SVG, ICO, PNG 32×32, apple-touch e icon-192/512), manifest PWA e og-image.png
│   ├── scripts/                         # Versionamento dinâmico amigável (X.Y.Z + buildDate), injeção de telemetria e delay de worker (ui-behavior-config-updater.js, grava core/config/ui-behavior.json) e check-i18n-keys.mjs
│   ├── src/app/core/                    # Models, Repositories, Routes (app-routes.config.ts), Themes (theme-presets.config.ts), Workers (core/workers/ + xlsx/) e Services (State, Autosave, Crypto, I18n, Theme, Accessibility, BackgroundTaskWorker, Notification, SweetAlert, UiFeedbackHost, Telemetry)
│   ├── src/app/layouts/                 # Shell layout desacoplado (AppHeaderComponent, AppFooterComponent, AppAccessibilityOverlayComponent)
│   ├── src/app/shared/                  # Dumb Components 4+1 (scale, question, legend, progress, full-grid, profile-interests-preview, confirm, toast-container, popper-popover, sweet-alert-trigger, popup-host, app-icon, import-loading-overlay) e SchemaTranslatePipe
│   ├── src/app/features/                # Features lazy: dashboard, checklist (+ fill guard), export, profile (/profile + authGuard), auth, info
│   ├── src/environments/                # environment.ts e environment.prod.ts (version + buildDate dinâmicos)
│   ├── src/assets/schemas/              # checklist-v1.json (6 escalas + participantRoles + groupId)
│   ├── src/assets/i18n/                 # traduções de UI por cultura (pt-BR, en-US, es-ES)
│   │   ├── common/                      # chrome global: ui, roles, participantRoles, scales
│   │   ├── loading-mascot/              # loading animado (rótulo, frases padrão e sazonais) e easter egg do mascote
│   │   ├── questions/                   # items, options e questions/groups (títulos e descrições dos grupos)
│   │   └── pages/                       # auth, dashboard, checklist/{start,fill,shared}, export, profile, info/{help,privacy}
│   ├── src/setup-jest.ts                # Setup zoneless e polyfills jsdom para Jest 30
│   ├── jest.config.js                   # Configuração Jest + jest-preset-angular + 6 reporters
│   ├── nginx.conf / Dockerfile          # Serving estático seguro com CSP e /health
│   ├── docker-compose.yml               # Prod local (:8082) + profile dev (:4200)
│   ├── dockercompose.prod.yml           # Compose produção (:80)
│   └── sonar-project.properties         # SonarCloud frontend (escopo isolado no monorepo)
├── backend/                             # API .NET 10 + Core (Auth, Sync, Share) + NUnit + sonar-project.properties
│   └── Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/
│       ├── AuthMessages.resx            # inglês invariante + AuthMessages.{cultura}.resx
│       ├── ChecklistMessages.resx       # inglês invariante + ChecklistMessages.{cultura}.resx
│       ├── ProfileMessages.resx         # inglês invariante + ProfileMessages.{cultura}.resx
│       └── ValidationMessages.resx      # inglês invariante + ValidationMessages.{cultura}.resx
└── ci-cd/                               # Pipelines e guias App Service (variáveis, logs, deploy)
```

### 2.2 Execução, Portas e Containers

| Contexto | Comando / Arquivo | Porta / Endpoint | Observação |
| -------- | ----------------- | ---------------- | ---------- |
| Angular Dev Server | `npm.cmd start` (`ng serve`) | `http://localhost:4200` | Desenvolvimento local com HMR |
| Docker Prod Local | `docker compose up --build` (`frontend/docker-compose.yml`) | `http://localhost:8082` | Nginx + CSP + `/health` |
| Docker Dev Profile | `docker compose --profile dev up` (`frontend/docker-compose.yml`) | `http://localhost:4200` | Hot reload em container |
| Docker Produção | `docker compose -f dockercompose.prod.yml up -d --build` | `http://localhost:80` | Container prod dedicado |
| API .NET 10 (Dev) | `dotnet run --project APIs/KinkConsentManager.API` (em `backend/`) | `http://localhost:5xxx` (launchSettings) | Auth / Sync / Share; ver `appsettings.Development.json` |
| Backend Container | `.devcontainer/backend/` | *conforme compose* | DevContainer alinhado à API |

### 2.3 Stack Homologada (Baseline `2026-11-29`)

| Área | Referência |
| ---- | ---------- |
| Angular & CLI | Angular `^22.3.0` (Standalone + Signals + **zoneless**), `@angular/build` / `@angular/cli` / `@angular/compiler-cli` `^22.3.0` |
| Linguagem & Reatividade | TypeScript `~6.0.2` (`strict: true`, `strictTemplates: true`), RxJS `~7.8.0`, `tslib` `^2.8.1` |
| Design System & UI | **Angular Material** `^22.3.0`, `@angular/cdk` `^22.3.0`, **Font Awesome** `^7.3.1` (`fontawesome-free`, `free-solid-svg-icons`, `free-brands-svg-icons`), `@popperjs/core` `^2.11.8`, `sweetalert2` `^11.26.26`, fonte `Nunito` |
| Telemetria & Monitoramento | `@microsoft/applicationinsights-web` (lazy-loaded via `TelemetryService` / `TelemetryErrorHandler`, Zero-Knowledge: apenas `AppPageViews`, `AppEvents`, `AppMetrics` e exceções sanitizadas, sem respostas/notas) |
| Internacionalização | `@ngx-translate/core` `^18.1.0`, `@ngx-translate/http-loader` `^18.1.0` — **somente** `pt-BR`, `en-US`, `es-ES` por enquanto |
| Exportação & Impressão Client-Side | `html-to-image` `^1.11.13`, `pdfmake` `^0.3.15`, `@types/pdfmake` `^0.3.5`, `@media print` (`window.print()`) |
| Testes & Coverage | **Jest** `^30.5.2`, `jest-preset-angular` `^17.0.3`, `jest-environment-jsdom` `^30.5.2`, `jsdom` `^28.0.0`, `@types/jest` `^30.0.0` |
| Reporters & Qualidade | `jest-junit`, `jest-html-reporter`, `jest-sonar`, `jest-stare`, `jest-html-reporters`, Prettier `^3.10.1`, SonarCloud |
| Runtime Verificado | Node `24.17.0` · npm `11.13.0` (`packageManager` `npm@11.14.1`) · Angular CLI `22.3.0` |
| **Backend** | .NET 10, `SmartCoreHub.Core.SDK` **`20261206.2346.0`** (Notification Dispatch + Resiliência/Auto-Recuperação de Startup), EF Core **`9.0.23`** + Npgsql **`9.0.4`** (`EnableRetryOnFailure`), NUnit 4 (**1180** Core + **154** API), Sonar (`backend/sonar-project.properties`) — [Conjunto Homologado 2026-12-05](./SonarAndUpdate/Backend/UpdatePackages/2026-12-05-ConjuntoHomologado.md) + upgrade SDK `2026-12-06` |

### 2.4 Escopo Funcional V1 vs. Roadmap V2+

| Módulo / Recurso | Status | Onde Vive |
| ---------------- | ------ | --------- |
| Painel Inicial, Seleção de Modo, Checklist Interativo (6 escalas + `not_applicable`, `participantRoles`/`groupId`, 4 modos), Acessibilidade & 3 Temas | **Entregue (V1)** | `frontend/src/app/features/{dashboard,checklist}/` |
| Persistência Local Criptografada (Web Crypto AES-GCM), Autosave, Autodetecção Tema/Idioma e i18n (**3 culturas por enquanto:** `pt-BR`, `en-US`, `es-ES` + `groups/` + `questions/`) | **Entregue (V1)** | `frontend/src/app/core/services/` |
| Exportação & Impressão Client-Side (Prévia Moderna/Clássica, PNG, PDF `pdfmake`, XLSX OOXML, Imprimir `@media print`, JSON import/export, CSV BOM) | **Entregue (V1)** | `frontend/src/app/features/export/` |
| Abstração Genérica CRUD (`BaseDataService`, `BaseCrudService`, `BaseCrudRepository`) | **Entregue (V1)** | `frontend/src/app/core/{repositories,services}/` |
| Backend REST Auth + Sync criptografado + Share público + Cache Memory | **Entregue (V2)** | `backend/` · [GUIA_VARIAVEIS_APP_SERVICE.md](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md) |
| Perfil do usuário (`/profile` + `GET`/`PUT api/v1/profile` + `UserKinkProfiles`) | **Entregue (V2)** | `frontend/src/app/features/profile/` · [PerfilUsuario](./Features/done/PerfilUsuario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Questionários Filtrados / Custom Builder / Contratos D/s / E2E ZK total | **Coming Soon** | Ver [Blueprint.md](./Blueprint.md) |
| Backup, replicação e failover do banco (Supabase → Neon) | **Levantamento** | [BackupReplicacaoFailoverBanco](./Features/peding/BackupReplicacaoFailoverBanco/LEVANTAMENTO_FUNCIONAL_TECNICO.md) |

---

## 3. Backend (Arquitetura `SmartCoreHub\backend` + `SmartCoreHub.Core.SDK` + Supabase EF Core — V2)

> **Status Atual:** **V2 entregue (Auth + Sync + Share + Cache)** — **4 projetos** alinhados a `SmartCoreHub\backend` com [`SmartCoreHub.Core.SDK`](https://www.nuget.org/packages/SmartCoreHub.Core.SDK), **.NET 10**, EF Core 9 / Supabase (`kink_consent`), checklist criptografado, share público com `ICacheService` Memory (`ChecklistSharing:Cache`) e Sonar isolado. Variáveis: [GUIA_VARIAVEIS_APP_SERVICE.md](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).
>
> Documentação técnica em [`docs/others/Backend/`](./others/Backend/):
> - [Documento Funcional de Autenticação e Sync](./others/Backend/DOCUMENTO_FUNCIONAL_AUTENTICACAO_E_SYNC.md)
> - [Documento Técnico de Implementação do Backend](./others/Backend/DOCUMENTO_IMPLEMENTACAO_BACKEND.md)
> - [Documento de Progresso e Checklist](./others/Backend/DOCUMENTO_PROGRESSO_BACKEND.md)

### 3.1 Princípios Arquiteturais e Reaproveitamento do `SmartCoreHub.Core.SDK`

- **Estrutura de Pastas Espelho (`backend/`):** **4 projetos** unificados: `APIs/` (`KinkConsentManager.API` + `KinkConsentManager.API.Tests`) e `Core/` (`KinkConsentManager.Core` organizado nas pastas `Domain/`, `Infrastructure/`, `Service/` + `KinkConsentManager.Core.Tests`), governados por `global.json`, `Directory.Build.props`, `Directory.Packages.props` (Central Package Management) e `build/TestAssertions.props` (`NUnit 4` + `Moq` + `AwesomeAssertions`).
- **Consumo Obrigatório do `SmartCoreHub.Core.SDK` (Zero Duplicação):**
  - Entidades herdam `LongEntityBase` (`long Id`, `CreatedAt`, `UpdatedAt`, `IsActive`) e utilizam o Value Object `Email` do SDK;
  - Contratos e respostas utilizam `ServiceResponse<T>`, `ErrorResponse`, `LoginDto`, `RefreshTokenDto` e `PasswordVerificationInput` do SDK;
  - Infraestrutura de dados utiliza `GenericRepository<T, TContext>`, `IEfDbContextScope<T>`, `EfTransactionExecutor`, `AddConfiguredDbContext<,>` e `EfMigrationsHistoryHelper`;
  - CQRS via `IApplicationDispatcher` + `AddSmartCoreHubMediatRAdapter` (pipeline `UnhandledException → Logging → Performance → FluentValidationBehavior → TransactionBehavior → Handler`);
  - Hosting, Swagger/OpenAPI/Scalar, CORS, `ApiPerformanceExtensions`, middlewares (`CorrelationId`, `SecurityHeaders`, `LocalizationHeaderCulture`), `BaseApiController` e health checks (`/health`, `/ready`) vêm das extensions `SmartCoreHub.Core.SDK.Service.API.DI.*`.
- **Segurança Criptográfica Padrão SmartCoreHub:**
  - Hashing de senhas com `PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt)` (`BcryptPasswordHasher` com salt embutido e verificação *timing-safe*);
  - **Validadores Desacoplados e Multi-Idioma (Obrigatório para TODOS os validadores):** `PasswordValidator` e todos os demais validadores `FluentValidation` devem injetar `IValidationMessageService` (Domain), usar avaliação dinâmica por requisição (`.WithMessage(_ => ...)`), `.WithErrorCode(...)` e `.WithMessageKey(...)`, com resolução centralizada em `ValidationMessageService` (`Service`) sobre os arquivos `.resx` da `Infrastructure` + `IFunctionalMessageProvider` / `LocalizationHeaderCultureMiddleware` do `SmartCoreHub.Core.SDK`;
  - Validação rigorosa de senha (8–100 caracteres, maiúscula, minúscula, dígito, caractere especial, sem espaços);
  - Autenticação JWT Bearer via `IJwtAccessTokenService` / `JwtTokenAdapter` (**assinatura `HS512`** lendo a seção `TokenConfigurations`, exigindo `Secret` ≥ 64 bytes) e **Refresh Tokens** persistidos apenas em hash SHA-256 com *Rotation* e *Reuse Detection*, emitidos/rotacionados/limpos via cookie `HttpOnly; Secure; SameSite=Strict` (`IAuthCookieService` / `AuthCookieOptions`).

### 3.2 Integração com Supabase (PostgreSQL 16) e EF Core 9

- **Provedor:** `Npgsql.EntityFrameworkCore.PostgreSQL` (`9.0.4`, alinhado ao EF Core `9.0.23` referenciado pelo `SmartCoreHub.Core.SDK`).
- **Isolamento Mandatório de Schema:** Todas as tabelas **e** a tabela de histórico de migrations residem exclusivamente no schema `kink_consent` (`modelBuilder.HasDefaultSchema("kink_consent")` + `MigrationsHistoryTable(EfMigrationsHistoryHelper.PostgreSqlTable, "kink_consent")`), blindando `auth`, `storage`, `realtime` e `public`.
- **Migrations e Direct Connection:** Para executar `dotnet ef database update`, utilizar sempre **Direct Connection (`5432`)** ou Session Mode; o Transaction Pooler (`6543`) não suporta DDL locks do EF Core (usar `Database:SkipInitialization = true` se rodando atrás de pooler transacional).
- **Persistência do Report (Respostas — Etapa 2):** Coluna nativa PostgreSQL `jsonb` na tabela `kink_consent.UserKinkCheclists` (entidade `UserKinkCheclist`, com índice GIN e token de concorrência em `Version`), preservando atomicidade e alinhamento direto com `ChecklistDraft`.

### 3.3 Alinhamento com os Contratos já Preparados no Frontend

O frontend já expõe contratos genéricos em [crud.model.ts](../frontend/src/app/core/models/crud.model.ts), [base-data.service.ts](../frontend/src/app/core/services/base-data.service.ts), [base-crud.service.ts](../frontend/src/app/core/services/base-crud.service.ts) e [base-crud.repository.ts](../frontend/src/app/core/repositories/base-crud.repository.ts). Ao criar APIs futuras:

- **URL base configurável:** consumir recursos relativos/configuráveis via token `API_BASE_URL` (permitindo proxy reverso no `nginx.conf` em mesmo domínio).
- **Paginação e filtros padronizados:** manter compatibilidade com `PageRequest` (`page`, `pageSize`, `sortBy`, `sortDirection`, filtros por query) e `PageResult<T>` (`items`, `total`, `page`, `pageSize`).
- **Operações CRUD consistentes:** `GET` (coleção/item), `POST` (criação), `PUT`/`PATCH` (atualização total/parcial) e `DELETE` (remoção).

### 3.4 Requisitos Operacionais e Padrões de Persistência/Cache

- Endpoints `/health` e `/ready` sem dados sensíveis; OpenAPI/Swagger ativo fora de `Production` (bloqueado com `404` em `Production`); CORS + rate limiting global (`PerformanceTuning`) e políticas nomeadas via enum/lista (`RateLimiting:Policies` com `ApiRateLimitPolicyType` para `Auth`, `SharedPublic` e o formulário de contato — políticas `contact-submit` e `contact-challenge` —, retornando `429` + `Retry-After`, e `ForwardedHeaders` restrito a `KnownProxies`/`KnownNetworks`).
- Cabeçalhos de API (`ApiSecurityHeadersMiddleware`: `Permissions-Policy`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` e `Cache-Control: no-store` / `Referrer-Policy: no-referrer` / `X-Robots-Tag: noindex, nofollow` na rota pública `shared-checklists`); Serilog com `SensitiveDataRedactionEnricher` e `EnableSensitiveDataLogging(false)` explícito no EF Core.
- **Resiliência de startup (`Core.SDK`):** `Program.cs` usa `RunResilientWebApiAsync` + `AddStandardAppConfigurationAndSerilog` + `UseHostStartupDiagnostics` (fases `[Startup]` com tempos, `[Lifecycle]`, `[FATAL]` sanitizado); `AddHostStartupResilience<KinkConsentManagerDbContext>()` ativa `BackgroundServiceExceptionBehavior.Ignore`, modo degradado (`/health` 200 · `/ready` 503) e worker `[AutoRecovery]`. Configuração em `DatabaseResilience` / `StartupResilience` ([GUIA_VARIAVEIS_APP_SERVICE.md §4.5.1](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)).
- **Transações sob `EnableRetryOnFailure`:** proibido `BeginTransactionAsync`/`BeginAsync` manual fora de `CreateExecutionStrategy()`; usar `IExecutionStrategyTransactionExecutor.ExecuteAsync(...)`, `dbContext.ExecuteInTransactionAsync(...)` ou `ITransactionalCommand` (CQRS). Operações devem ser idempotentes em retentativa (criar entidades fora do delegate).
- **`/ready` mapeado localmente** em `WebApplicationExtensions.MapDatabaseReadinessProbe` (não usar `UseSdkSecurityAndEndpoints`/`MapDatabaseReadiness` do SDK `20261206.2346.0`: a lambda é resolvida como `RequestDelegate` e descarta o `IResult`, respondendo sempre `200`).
- Segredos apenas via ambiente / Key Vault (`TokenConfigurations__Secret`, `SecuritySettings__AesGcmSettings__Key`, connection string).
- **EF Core:** preferir `AsNoTracking` / `AsNoTrackingWithIdentityResolution` em leituras puras; manter tracking em read-modify-write quando houver concurrency token (ex.: `UserKinkCheclist.Version`) ou `Remove`/`Update` in-place.
- **Cache de share (v0.6):** usar `ISharedChecklistCacheService` (não o repositório), sobre `CacheConfig` (`KeyPrefix = "kcm"`) e `ChecklistSharing:MultiTierCache` (L1 `Memory` `300s` + L2 `Redis` TCP/TLS `3600s` com proteção única `Zstd` + `AesGcm` e chave exclusiva de 32 bytes Base64 em `Protection:CryptographyKey`, *fail-closed*; fallback legado `ChecklistSharing:Cache`). Acerto de cache não consulta o banco (`D11`); escritas nunca chamam `SetAsync` (`RN-02`) e apenas invalidam após o commit com `CancellationToken.None` e falha isolada (upsert, revoke, regenerate, delete incluindo vencidos, mudança de status, `PATCH`, opções, exclusão de conta e troca de login). A revogação imediata vale na réplica que atendeu (nas demais, até `300s` pelo L1). Repositório permanece apenas para persistência EF. Snapshot público de perfil é Zero-PII (sem login/e-mail/`AccountKind`/`PlanTier`).
- **Sonar / DI:** isolar escopo em `backend/sonar-project.properties`; agrupar dependências excessivas em `*Dependencies` / `DependenciesCollection` (ex.: `AuthenticationServiceDependencies`); preferir `Assert.Multiple` / `EnterMultipleScope` e `[GeneratedRegex]` nos testes e utilitários.
- **Composição de DI (`WebApplicationBuilderServicesConfigure`):** nunca acumular registros diretos em [`WebApplicationBuilderServicesConfigure.Configure`](../backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs). Estender a categoria correspondente ou criar uma nova extensão dedicada em [`backend/Core/KinkConsentManager.Core/Service/API/DI/Extensions/`](../backend/Core/KinkConsentManager.Core/Service/API/DI/Extensions/) (namespace `KinkConsentManager.Core.Service.API.DI`, convenção `AddKcm<CategoriaOuFuncionalidade>`, com comentários XML explicando o grupo e seus `services.Configure<TOptions>`, serviços, repositórios e hosted services) e encadeá-la na ordem explícita do orquestrador.
- **`CancellationToken` sempre como último parâmetro:** em métodos assíncronos de controllers, handlers, serviços, repositórios e jobs (inclusive privados), nenhum parâmetro, opcional ou não, vem depois dele. Parâmetros opcionais ficam antes, e o token termina a assinatura (`..., CancellationToken cancellationToken = default`).
- Testes NUnit cobrindo contratos, repositórios, serviços e integração HTTP.

---

## 4. Frontend (Angular 22 + Angular Material 22.3 — Ativo na V1)

### 4.1 Camada de Dados, Repositórios e Serviços Genéricos

- **Dados Estáticos / Catálogo do checklist:** acessar o catálogo sempre via `ChecklistCatalogService` (com `CHECKLIST_CATALOG_DEFAULT_REQUEST` para o request padrão), alimentado por adapters (`StaticJsonCatalogAdapter`), sem acoplar componentes à fonte. `ISchemaRepository` permanece apenas como fachada de compatibilidade. Textos de pergunta, grupo e opção são resolvidos por `QuestionTextService` (via `languageStringKey`), nunca lidos direto do schema.
- **Operações CRUD Genéricas (Preparado para APIs/Extensões):**
  - Serviços HTTP de recurso devem estender `BaseDataService<T, TId, TCreate, TUpdate>` em vez de duplicar chamadas `HttpClient`, normalização de `API_BASE_URL` ou construção de `HttpParams`.
  - Serviços de domínio com regras pré/pós-operação devem estender `BaseCrudService<T, TId, TCreate, TUpdate>`.
  - Repositórios com cache/invalidação devem estender `BaseCrudRepository<T, TId, TCreate, TUpdate>` e expor tokens tipados com `createCrudRepositoryToken`.
- **Chave com escopo:** toda chave nova ligada a um usuário é montada com `resolveScopedStorageKey` (nunca concatenar `_user_` ou `_anonymous`), com a identidade do `StorageScopeService` (`userId` para dado sensível, `preferenceUserId` para preferência). Só chaves de infraestrutura ou boot ficam globais (`ARCHITECTURE.md` §5.9).
- **Estado Reativo:** novos containers de estado em Signals devem estender `BaseStateService<T>`, expondo somente `Signal` readonly para componentes.
  - **Exceção registrada:** `GlossaryService` não estende `BaseStateService`; mantém signals independentes (catálogo, carga e filtros) com listas derivadas em `computed()` e expõe só leitura.
- **Armazenamento Local e Sessão:** `accessToken` permanece apenas em memória (`AuthService` + restauração silenciosa via cookie `HttpOnly` no `provideAppInitializer`); todo acesso a `localStorage`, `sessionStorage` ou `IndexedDB` deve ser encapsulado em adapters dedicados em `core/storage/` (`LocalStorageAdapter`, `SessionStorageAdapter`, `IndexedDbAdapter` via Structured Clone e `MemoryStorageAdapter`, registrados via token multi-provider `STORAGE_ADAPTERS`) e orquestrado pelo `StorageService` (Facade pura sem acesso direto às APIs nativas do navegador) ou `LocalStoragePersistenceService`; a chave AES-GCM do rascunho de visitante é não extraível em IndexedDB (`IndexedDbCryptoKeyStore` / `CryptoService`).

### 4.2 Arquitetura Schema-Driven e Internacionalização (i18n)

- **Separação Obrigatória:** IDs estruturais pertencem ao schema (`frontend/src/assets/schemas/checklist-v1.json`); textos legíveis pertencem exclusivamente a `frontend/src/assets/i18n/` (`common/`, `loading-mascot/`, `groups/`, `questions/` e `pages/`). Mensagens da API ficam em `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`.
- **Zero Strings Hardcoded (inclusive em ARIA e Alerts):** **100% dos textos de interface, tooltips, `aria-label`, botões de ação (`OK`, `Confirmar`, `Cancelar`, `Fechar`), títulos de alertas/modais e rótulos de versão** em qualquer componente ou serviço devem ser resolvidos via `SchemaTranslatePipe` (`'chave' | schemaTranslate: 'ui'`) ou `I18nService.translateUi('chave')` com chaves sincronizadas em todos os dicionários de cultura.
- **Resolução Reativa e Validação Automática:** usar `provided` `SchemaTranslatePipe` / `I18nService` e validar paridade com `npm.cmd run check:i18n` antes de concluir qualquer entrega.
- **Zero Perda na Troca de Idioma:** alternar entre as culturas suportadas deve re-renderizar rótulos mantendo 100% das respostas e notas preenchidas no `ChecklistStateService`.
- **Textos de perguntas, opções e grupos (D-24):** resolva por `QuestionTextService` a partir de `languageStringKey` (provider `I18nQuestionTextProvider`). É proibido usar `TranslateService` diretamente para esses textos.
- **Termo em inglês nas perguntas de escala:** em `pt-BR` e `es-ES`, o título (`label`) termina com o termo original entre parênteses, `<tradução> (<termo>)`, idêntico ao título em `en-US` sem os parênteses dele, sem exceção; a sigla vem depois do termo (`, JOI`). Só um parêntese por título (a marca de gênero, como em "cuidador(a)", não conta). Avisos de segurança e consentimento ("entre adultos", "sem corte") nunca saem do título. Título igual ao inglês (ex.: "Pet play") fica sem parênteses. Os títulos sem parênteses e as siglas são listados em `scale-question-english-term.spec.ts`.

### 4.2.1 SVG sempre em arquivo externo

- **Desenho estático:** arquivo `.svg` próprio, usado por `<img>` ou, quando precisa da cor do tema, por `mask-image` no SCSS com `background-color: currentColor` (exemplo: `role-icon`).
- **Desenho manipulável** (animação por partes, gradiente por instância, cor ou pose vinda do app): arquivo `nome.component.svg` como `templateUrl` do componente. Um `<img>` ou máscara não permite animar as partes (exemplos: `app-mascot`, `brand-mark`, `app-loading`).
- **Exceções:** o carregamento inicial do `index.html`, que aparece e anima antes de o app e os arquivos carregarem, e o `app-icon`, que recebe os traços do Font Awesome.
- `external-svg.spec.ts` falha se houver `<svg>` em template HTML ou SVG montado em TypeScript.

### 4.3 Governança Estrita de Componentes (Regra 4+1 e Zero Template Inline)

**Regra mandatória para qualquer componente novo ou refatorado em `frontend/src/app/`:**

1. **Proibido template inline (`template: \`...\``):** todo componente deve usar `templateUrl` externo e folha de estilos `.scss` dedicada (`styleUrl` / `styleUrls`).
2. **Estrutura canônica 4+1 arquivos:**
   ```text
   meu-componente/
   ├── meu-componente.component.ts       # Apenas Signals, inputs/outputs, inject() e orquestração
   ├── meu-componente.component.html     # Template acessível e semântico (zero [innerHTML] bruto)
   ├── meu-componente.component.scss     # Estilos isolados respeitando tokens Material e variáveis CSS `--kcm-*`
   ├── meu-componente.component.spec.ts  # Testes unitários Jest 30 + TestBed zoneless
   └── index.ts                          # Barrel export da pasta do componente
   ```
3. **Detecção de Mudanças:** `changeDetection: ChangeDetectionStrategy.OnPush` obrigatório em 100% dos componentes.
4. **Smart vs. Dumb Components:**
   - Componentes em `src/app/shared/components/` são **100% Dumb**: comunicam-se apenas via `input()` / `input.required()` e `output()`, sem injetar `ChecklistStateService`, `Router` ou repositórios.
   - Smart Pages (`pages/*`) injetam estado/repositórios via `inject()` como propriedades `private readonly`.
5. **Tipagem Estrita (`tsconfig.json`):** respeitar `strict: true`, `strictTemplates: true` e `noPropertyAccessFromIndexSignature: true` (usar acesso por colchetes `dict[key]` em index signatures).

### 4.4 Reatividade, RxJS e Prevenção de Memory Leaks (`typescript:S3800`)

- Preferir Signals (`signal()`, `computed()`, `effect()`) na camada de UI em vez de assinaturas RxJS manuais.
- Quando `.subscribe()` for necessário: usar `take(1)` para chamadas finitas e `takeUntilDestroyed(this.destroyRef)` para streams contínuos (como `TranslateService.onLangChange`).
- Em repositórios com cache (`shareReplay(1)`), limpar a referência em cache dentro de `catchError` antes de relançar o erro, evitando cache permanente de falhas.

### 4.5 Privacidade, Segurança e Exportação Client-Side

- **Zero HTML Dinâmico Bruto:** proibido `[innerHTML]` ou `innerHTML` com entrada do usuário; toda interpolação utiliza `{{ ... }}` nativo do Angular, reforçado pelos headers CSP de [nginx.conf](../frontend/nginx.conf).
- **Links Externos:** todo `<a target="_blank">` deve conter `rel="noopener noreferrer"`.
- **Importação JSON (`JsonDraftService`):** validar sempre com `try/catch`, checagem estrutural de objeto e compatibilidade de `schemaVersion` antes de aplicar estado.
- **Exportação CSV (`CsvExportService`):** prefixar obrigatoriamente `\uFEFF` (UTF-8 BOM) e escapar campos conforme RFC-4180 (aspas dobradas, vírgulas e quebras de linha).
- **Exportadores Pesados Isolados:** `pdfmake` e `vfs_fonts` permanecem em *chunk lazy* via token `PDF_MAKER_LOADER`; `html-to-image` é abstraído por `PNG_RENDERER` (Clássica em PNG, largura mínima `1200px`) e `IMAGE_CANVAS_RENDERER` (Moderna em JPEG, captura de `1600px` em 2 colunas).
- **Contrato de Layout Classic (PNG ↔ PDF) — `R-GOV-CLASSIC-LAYOUT`:** o PDF da **Visualização Clássica** deve espelhar o padrão visual do PNG Classic (paisagem, 4 colunas, legenda com ○/●, grupos com título + papéis em itálico, linhas de escala com bolinhas coloridas e textos no formato `Label:`/`valor`). **É proibido alterar esse layout** (estrutura, densidade de colunas, marcadores ou hierarquia tipográfica) **sem aprovação explícita** de produto/design. O contrato é codificado em `CLASSIC_PDF_LAYOUT_CONTRACT` (`pdf-classic-layout.builder.ts`) e validado por `pdf-classic-layout.builder.spec.ts`.

### 4.6 Estrutura de Features e Versões de Stack

```text
src/app/features/{feature}/
├── {feature}.routes.ts
├── index.ts
├── components/              # Componentes da feature (cada um no padrão 4+1)
├── pages/                   # Smart pages roteáveis (padrão 4+1)
├── services/                # Serviços específicos da feature (ex.: exportadores)
└── utils/                   # Helpers puros de domínio/apresentação
```

A referência viva de pacotes e versões é [frontend/package.json](../frontend/package.json), documentada e auditada em [2026-11-29-ConjuntoHomologado-Frontend.md](./SonarAndUpdate/Frontend/UpdatePackages/2026-11-29-ConjuntoHomologado-Frontend.md).

---

## 5. Testes e Qualidade (Jest 30 + Sonar)

### 5.1 Convenções Gerais de Teste Frontend

- **Framework:** **Jest 30** + **`jest-preset-angular` 17** (`setupZonelessTestEnv()` em [src/setup-jest.ts](../frontend/src/setup-jest.ts)) + `jsdom`.
- **Nomenclatura:** `describe` e `it` redigidos em inglês com intenção comportamental clara.
- **Contexto:** comentários `// Cenário:` e `// Objetivo:` em português acima de testes não triviais ou fluxos críticos.
- **Estrutura AAA:** organizar blocos em `// Arrange`, `// Act`, `// Assert`.
- **Isolamento Determinístico:**
  - Zero chamadas HTTP reais: usar `provideHttpClient()` + `provideHttpClientTesting()` com `HttpTestingController`.
  - Sempre restaurar spies ao fim de cada teste (`afterEach(() => jest.restoreAllMocks())`).
  - Usar os `InjectionToken` de teste (`CHECKLIST_CATALOG_ADAPTERS`, `CHECKLIST_CATALOG_DEFAULT_REQUEST`, `PNG_RENDERER`, `PDF_MAKER_LOADER`, `createCrudRepositoryToken`) em vez de monkey-patching global.
  - Em componentes `OnPush` no ambiente zoneless, usar `fixture.componentRef.setInput(...)` e `await fixture.whenStable()`.

### 5.2 Comandos Oficiais de Verificação (Windows PowerShell)

> Em ambientes Windows onde a ExecutionPolicy bloqueia `.ps1`, usar sempre `npm.cmd`, `npx.cmd` e `ng.cmd`.

```powershell
Set-Location "e:\git\kinkconsentmanager\frontend"

# 1. Validação estrita de tipos (app e suíte Jest)
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit

# 2. Verificação de formatação Prettier e paridade estática i18n
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n

# 3. Execução da suíte Jest completa (CI)
npm.cmd run test:ci

# 4. Execução com cobertura LCOV e relatórios JUnit / Sonar / HTML
npm.cmd run test:coverage

# 5. Execução filtrada por camada ou arquivo durante desenvolvimento
npx.cmd jest src/app/core
npx.cmd jest src/app/shared/components
npx.cmd jest src/app/features/checklist
npx.cmd jest src/app/features/export

# 6. Build de produção e auditoria de dependências de runtime
npm.cmd run build:prod
npm.cmd audit --omit=dev
```

### 5.3 Baseline Verificado (V1 Checklist)

Verificado em `2026-12-29`.

- **Suíte:** `311 passed, 311 total` arquivos `.spec.ts` · `3378 passed, 3378 total` testes unitários (`0` falhas).
- **Backend (NUnit):** `1554` em `KinkConsentManager.Core.Tests` · `189` em `KinkConsentManager.API.Tests`.
- **i18n:** `1151` chaves sincronizadas nos 3 idiomas.
- **Catálogo:** Mínima com `91` UIDs (9 grupos, 51 perguntas, 31 opções); Completa com `337` UIDs (14 grupos, 235 perguntas, 88 opções). A Simplificada projeta a Completa e não tem UIDs próprios.
- **Cobertura Global Jest:** Statements **`93,43%`** · Branches **`82,92%`** · Functions **`93,71%`** · Lines **`93,35%`**.
- **Relatórios Sonar (monorepo isolado):** [frontend/sonar-project.properties](../frontend/sonar-project.properties) (`lcov.info` + `sonar-report.xml`) e [backend/sonar-project.properties](../backend/sonar-project.properties) — escopos FE/BE separados no CI.
- Detalhes completos em [CHANGELOG.md](./CHANGELOG.md), [Diretrizes-Coverage-Frontend-KinkConsentManager.md](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-Coverage-Frontend-KinkConsentManager.md) e [Diretrizes-CodeSmell-KinkConsentManagerUI.md](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-CodeSmell-KinkConsentManagerUI.md).

### 5.4 Testes Backend (Coming Soon)

Quando o backend for iniciado na V2+, deverá acompanhar testes automatizados equivalentes para regras de domínio, validações de contrato, camada de serviços, repositórios/persistência e endpoints HTTP (sem dependência de rede externa nos testes unitários).

---

## 6. Padrões Obrigatórios

| Área / Camada | Padrão Obrigatório |
| ------------- | ------------------ |
| Adesão Geral | **Todo novo desenvolvimento e criação de componente deve seguir integralmente este `PROJECT_GUIDELINES.md` (`R-GOV-GUIDELINES`)**. |
| Schemas & i18n | Schema estrutural em `frontend/src/assets/schemas/checklist-v1.json`; **zero strings hardcoded** (UI/ARIA/alertas apenas em `frontend/src/assets/i18n/`); mensagens da API em `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`; paridade validada por `check:i18n` e `schema-integrity.spec.ts` (**R-GOV-SCHEMA**). |
| Componentes UI | Padrão **4+1 arquivos**, `ChangeDetectionStrategy.OnPush`, `inject()`, **proibido template inline** (`template:`). |
| Shared Kit | Componentes em `src/app/shared/components/` 100% Dumb (`input()` / `output()`, zero dependência de estado global). |
| Estado | Container imutável via Angular Signals estendendo `BaseStateService<T>`; persistência local protegida por `try/catch`. |
| Repositórios & Serviços | `ChecklistCatalogService` e `QuestionTextService` (`ISchemaRepository` só como fachada de compatibilidade), abstrações `BaseCrudRepository`, `BaseDataService` e `BaseCrudService`; evicção de cache em `catchError`. |
| Factories UI (Host -> Factory -> Adapter) | Telas e componentes chamam exclusivamente o Host central (`UiFeedbackHostService` / `<app-popup-host>`) informando `kind` e `provider`; os adaptadores especializados (`Toast`, `SnackBar`, `SweetAlert2`, `Material Dialog`, `Popper.js`) ficam registrados nas Factories (`AlertFactoryService`, `ModalFactoryService`), nunca acoplados diretamente às features. |
| Assinaturas RxJS | `take(1)` em chamadas finitas; `takeUntilDestroyed()` em streams contínuos (`typescript:S3800`). |
| Segurança & Privacidade | Zero `[innerHTML]` bruto; CSP em `nginx.conf`; validação de `schemaVersion` no JSON; UTF-8 BOM + escape RFC-4180 no CSV; telemetria Zero-Knowledge (`TelemetryService` nunca envia respostas/notas/rascunhos). |
| Exclusão de Conta (LGPD) | **`R-GOV-ACCOUNT-DELETION`:** toda nova tabela/coluna/cache/token/chave local vinculada ao usuário deve ser incluída em `UserKinkRepository.HardDeleteWithCascadeAsync`, `AccountService.DeleteAccountAsync`, `UserKinkRepositoryTests` e `DeleteAccountPanelComponent.onConfirmDelete`. **Exceção:** o aceite dos Termos é solto da conta (linha arquivada em `UserKinkAcceptedTerms`) e sobrevive à exclusão (ver §1.7). |
| Status e redirecionamentos | `returnUrl` sempre passa por `sanitizeReturnUrl` (`core/utils/return-url.helper.ts`); rotas de status e telas sem conteúdo indexável usam `NOINDEX_ROUTE_DATA` em `data.seo`; `roleGuard` é só UX (a autorização real é do backend); o banner de sessão expirada só aparece quando a sessão expira durante o uso. |
| Layout Classic PDF/PNG | **`R-GOV-CLASSIC-LAYOUT`:** PDF Classic deve espelhar o PNG Classic; alterações de layout exigem aprovação explícita e testes em `pdf-classic-layout.builder.spec.ts`. |
| Testes Frontend | **Jest 30 + `jest-preset-angular` 17** (zoneless), AAA, `jest.restoreAllMocks()`, `HttpTestingController` para HTTP. |
| Backend | **Coming Soon (Roadmap V2+)** — manter contratos REST/JSON compatíveis com `BaseDataService` / `PageResult<T>` e privacidade E2E. |
| Controle de Versão (Git) | **Proibido `git commit`, `git push`, criação/troca de `branch` ou abertura de `PR` autônomos (R-GOV-GIT)**. |

---

## 7. Checklist Rápido de Entrega

- [ ] Todo novo desenvolvimento ou criação de componente seguiu integralmente este `PROJECT_GUIDELINES.md` (**R-GOV-GUIDELINES**).
- [ ] Qualquer nova entidade, cache, token ou storage vinculada ao usuário foi atualizada e testada no fluxo de exclusão definitiva da conta (**R-GOV-ACCOUNT-DELETION**).
- [ ] Alterações no schema preservam compatibilidade ou evoluem `schemaVersion`, mantendo paridade total com todos os dicionários de cultura (**R-GOV-SCHEMA**).
- [ ] Todos os novos componentes seguem o padrão **4+1 arquivos**, usam `OnPush` e não possuem template inline (`template:`).
- [ ] Componentes em `shared/components/` permanecem 100% Dumb (bibliotecas de terceiros como Popper/SweetAlert2/Toast/FontAwesome permanecem encapsuladas).
- [ ] Nenhuma string visível ao usuário ou `aria-label` está hardcoded fora de `assets/i18n/` (`npm.cmd run check:i18n` com `0` pendências).
- [ ] Nenhum `[innerHTML]` inseguro ou vazamento de subscrição RxJS foi introduzido.
- [ ] `npx.cmd tsc -p tsconfig.app.json --noEmit` e `tsconfig.spec.json` passam com `0` erros.
- [ ] `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"` conclui sem violações.
- [ ] `npm.cmd run test:ci` e `npm.cmd run test:coverage` passam 100% (**311/311 suítes · 3378/3378 testes** · **1151** chaves i18n).
- [ ] `npm.cmd run build:prod` conclui sem erros gerando artefatos e assets esperados.
- [ ] `npm.cmd audit --omit=dev` reporta `0` vulnerabilidades em dependências de produção.
- [ ] Configurações `nginx.conf`, `Dockerfile`, `docker-compose*.yml` e `sonar-project.properties` (FE + BE) permanecem consistentes; variáveis App Service alinhadas a [GUIA_VARIAVEIS_APP_SERVICE.md](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).
- [ ] Nenhuma operação de `commit`, `push`, criação/troca de `branch` ou `PR` foi executada automaticamente (**R-GOV-GIT**).

---

## 8. Fontes Consolidadas

| Documento | Contribuição Principal |
| --------- | ---------------------- |
| [README.md](./README.md) | Índice geral, stack atual, URLs e mapa da documentação |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Arquitetura em camadas V1, diagramas, decisões técnicas e Backend Coming Soon |
| [CHANGELOG.md](./CHANGELOG.md) | Resumo consolidado das melhorias de UX/UI, ícones, impressão, perfil e testes |
| [Blueprint.md](./Blueprint.md) | Visão de produto completa, arquitetura Zero-Knowledge e roadmap pós-V1 |
| [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./Features/done/LEVANTAMENTO_FUNCIONAL_TECNICO.md) | Requisitos funcionais/técnicos e fronteira oficial do escopo V1 Checklist |
| [PLANO_IMPLEMENTACAO_FRONTEND.md](./Features/done/PLANO_IMPLEMENTACAO_FRONTEND.md) | Plano modular e arquitetura detalhada da entrega V1 Frontend |
| [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./Features/done/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) | Rastreabilidade de etapas e critérios de aceite da V1 |
| [ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md](./Features/peding/EditorChecklist/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md) | Isolamento i18n por questões, metadados por role/categoria e especificações futuras |
| [Diretrizes-CodeSmell-Frontend-Generico.md](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-CodeSmell-Frontend-Generico.md) | Guia genérico TypeScript/JS para saneamento de Code Smells e Sonar |
| [Diretrizes-CodeSmell-KinkConsentManagerUI.md](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-CodeSmell-KinkConsentManagerUI.md) | Diretrizes específicas de Code Smells, `OnPush`, 4+1, Sonar e segurança no projeto |
| [Diretrizes-Coverage-Frontend-Generico.md](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-Coverage-Frontend-Generico.md) | Padrões genéricos AAA, mocking e cobertura Jest / Vitest |
| [Diretrizes-Coverage-Frontend-KinkConsentManager.md](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-Coverage-Frontend-KinkConsentManager.md) | Mapa da suíte Jest (evoluída para 41 suítes / 201 testes) e metas de cobertura |
| [GuiaGenericoAtualizacaoPacotesFrontend.md](./SonarAndUpdate/Frontend/UpdatePackages/GuiaGenericoAtualizacaoPacotesFrontend.md) | Processo genérico de governança e atualização de pacotes npm |
| [GuiaAtualizacaoPacotes-KinkConsentManagerUI.md](./SonarAndUpdate/Frontend/UpdatePackages/GuiaAtualizacaoPacotes-KinkConsentManagerUI.md) | Procedimento operacional de atualização de blocos Angular/Material/Jest no projeto |
| [2026-11-29-ConjuntoHomologado-Frontend.md](./SonarAndUpdate/Frontend/UpdatePackages/2026-11-29-ConjuntoHomologado-Frontend.md) | Baseline homologado de versões, build prod, testes Jest e `npm audit` |
| [GuiaAtualizacaoPacotes-KinkConsentManager.md](./SonarAndUpdate/Backend/UpdatePackages/GuiaAtualizacaoPacotes-KinkConsentManager.md) | Procedimento CPM/NuGet do backend (.NET 10) |
| [TravasTecnologicas-Conflitos-BreakingChanges.md](./SonarAndUpdate/Backend/UpdatePackages/TravasTecnologicas-Conflitos-BreakingChanges.md) | Travas TRV-01..11 (EF 9, MediatR via SDK, NUnit 4, Swashbuckle 10) |
| [2026-11-29-ConjuntoHomologado.md](./SonarAndUpdate/Backend/UpdatePackages/2026-11-29-ConjuntoHomologado.md) | Baseline homologado backend (EF `9.0.23`, 248 testes NUnit) |
| [frontend/README.md](../frontend/README.md) | Guia rápido do pacote Angular CLI e comandos locais |
