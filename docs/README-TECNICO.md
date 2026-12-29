# KinkConsentManager — Referência técnica

Stack, pacotes, execução, testes e mapa dos guias de implementação. Regras de produto e jornadas ficam em [README.md](./README.md).

Documentação e comentários de contexto ficam em **português**; código, símbolos e nomes de testes (`describe`/`it`) ficam em **inglês**; textos de UI residem em [`frontend/src/assets/i18n/`](../frontend/src/assets/i18n/) e mensagens da API em [`backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/`](../backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/) ([PROJECT_GUIDELINES.md](./PROJECT_GUIDELINES.md#13-princípios-gerais)).

---

## Stack (baseline `v1.2.4` — `2026-11-29`)

Versões vivas: [frontend/package.json](../frontend/package.json), [backend/Directory.Packages.props](../backend/Directory.Packages.props), [catálogo da arquitetura](./ARCHITECTURE.md#10-catálogo-de-tecnologias-e-recursos) e [conjunto homologado do frontend](./SonarAndUpdate/Frontend/UpdatePackages/2026-11-29-ConjuntoHomologado-Frontend.md).

| Área | O que o repositório usa hoje |
| ---- | ---------------------------- |
| Frontend | Angular `^22.3.0` (Standalone, Signals, **zoneless**, `OnPush`), TypeScript `~6.0.2`, RxJS `~7.8.0` |
| Design system | **Angular Material** `^22.3.0`, `@angular/cdk` `^22.3.0`, **Font Awesome Free** `^7.3.1`, `sweetalert2` `^11.26.26`, `@popperjs/core` `^2.11.8`, fonte `Nunito`, três temas em `core/themes/` |
| Rotas e acessibilidade | `core/routes/app-routes.config.ts`, `checklistFillGuard`, `authGuard` (`/profile`), leitura por `(focusin)` + Web Speech API |
| i18n | `@ngx-translate/core` `^18.1.0` e `@ngx-translate/http-loader` `^18.1.0` com `CompositeTranslateLoader`. **Culturas suportadas por enquanto:** `pt-BR`, `en-US`, `es-ES` (UI + API). UI em `frontend/src/assets/i18n/{common,questions,questions/groups,pages}`; API em `Resources/`. Verificação: `npm.cmd run check:i18n` |
| Schema e armazenamento local | `checklist-v1.json` (Mínima) e `checklist-v1-complete.json` (Completa) (`ChecklistCatalogService`), Web Crypto AES-GCM (`CryptoService`, `ChecklistAutosaveService`, `BrowserStorageRepository`), `UserPreferencesRepository` |
| Exportação | Worker em `core/workers/` (`WORKER_LOADING_DELAY_MS`, padrão `3000`, gravado em `core/config/ui-behavior.json` por `scripts/ui-behavior-config-updater.js`): imagem JPEG (Moderna) ou PNG (Clássica) (`html-to-image` `^1.11.13`), PDF (`pdfmake` `^0.3.15`), XLSX OOXML, impressão, JSON Draft, CSV UTF-8 BOM |
| CRUD genérico | `ICrudOperations`, `BaseDataService`, `BaseCrudService`, `ICrudRepository`, `BaseCrudRepository`, `API_BASE_URL` |
| Testes frontend | **Jest** `^30.5.2`, `jest-preset-angular` `^17.0.3`, `jest-environment-jsdom` `^30.5.2`, `jsdom` `^28.0.0` |
| Qualidade | Prettier `^3.10.1`, SonarCloud, `jest-junit`, `jest-sonar`, `jest-stare`, `jest-html-reporter`, `jest-html-reporters` |
| Containers | Docker multi-stage ([Dockerfile](../frontend/Dockerfile)), Nginx Alpine com CSP e `/health` ([nginx.conf](../frontend/nginx.conf)), Compose e DevContainers |
| Backend | .NET 10 (`net10.0`) + `SmartCoreHub.Core.SDK` `20261225.2049.0` (resiliência/auto-recuperação de startup e cache multi-tier) + EF Core 9 / Supabase (`EnableRetryOnFailure` + `EnableSensitiveDataLogging(false)`), JWT, sync cifrado `KCM1`, share com `ChecklistSharing:MultiTierCache` v0.6 (L1 Memory `300s` + L2 Redis TCP/TLS `3600s`, `Protection` única e Polly; fallback `ChecklistSharing:Cache`), Onda 7 (`RateLimiting:Policies` via `ApiRateLimitPolicyType`, `ApiSecurityHeadersMiddleware`, `SensitiveDataRedactionEnricher`, Swagger bloqueado em `Production`), Sonar em `backend/sonar-project.properties` |

**Baseline verificado (`2026-12-29`):** Frontend Jest **311 suítes `.spec.ts`** / **3378 testes unitários**, cobertura global Jest de **93,43% Statements / 93,35% Lines / 93,71% Functions / 82,92% Branches**, **1151** chaves i18n sincronizadas; Backend NUnit **1554 Core + 189 API (1743)** aprovados. Catálogo: Mínima com **91** UIDs; Completa com **337** UIDs (14 grupos, 235 perguntas, 88 opções). A Simplificada reutiliza o arquivo da Completa.

---

## Dependências de runtime do frontend

`packageManager`: `npm@11.14.1`.

| Pacote | Versão declarada | Uso |
| ------ | ---------------- | --- |
| `@angular/core`, `common`, `compiler`, `forms`, `platform-browser`, `router` | `^22.3.0` | SPA standalone, Signals, zoneless, formulários e rotas lazy |
| `@angular/material`, `@angular/cdk` | `^22.3.0` | UI, dialog, overlay e acessibilidade |
| `@fortawesome/fontawesome-free`, `free-solid-svg-icons`, `free-brands-svg-icons` | `^7.3.1` | Ícones SVG e CSS |
| `@ngx-translate/core`, `@ngx-translate/http-loader` | `^18.1.0` | Três culturas (pt-BR, en-US, es-ES) via `CompositeTranslateLoader` |
| `@popperjs/core` | `^2.11.8` | Popovers |
| `sweetalert2` | `^11.26.26` | Diálogos |
| `html-to-image` | `^1.11.13` | Imagem: JPEG (Moderna) e PNG (Clássica) |
| `pdfmake` | `^0.3.15` | PDF no cliente |
| `rxjs` | `~7.8.0` | HTTP e cache de repositório |
| `tslib` | `^2.8.1` | Helpers do TypeScript |
| `@microsoft/applicationinsights-web` | `^3.4.6` | Telemetria quando a connection string está configurada |

Não há pacote de planilha: o XLSX é OOXML gerado em `frontend/src/app/core/workers/`. Criptografia local usa a Web Crypto API do navegador.

### Dependências de desenvolvimento do frontend

| Pacote | Versão declarada | Uso |
| ------ | ---------------- | --- |
| `@angular/cli`, `@angular/build`, `@angular/compiler-cli` | `^22.3.0` | Serve, build e AOT |
| `typescript` | `~6.0.2` | `strict` e `strictTemplates` |
| `@types/node` | `^26.6.11` | Scripts e Jest |
| `@types/pdfmake` | `^0.3.5` | Tipos do `pdfmake` |
| `jest` | `^30.5.2` | `npm.cmd test`, `test:ci`, `test:coverage` |
| `jest-preset-angular` | `^17.0.3` | `setupZonelessTestEnv` |
| `jest-environment-jsdom`, `jsdom` | `^30.5.2` / `^28.0.0` | DOM em teste |
| `@types/jest` | `^30.0.0` | Tipos do Jest |
| `jest-junit` | `^17.0.0` | JUnit XML |
| `jest-sonar` | `^0.2.16` | Sonar |
| `jest-stare` | `^2.5.3` | HTML |
| `jest-html-reporter` | `^4.4.3` | HTML |
| `jest-html-reporters` | `^3.1.7` | HTML |
| `prettier` | `^3.10.1` | Formatação |

Runtime de container e DevContainer: **Node 24**. Entrega de produção: **Nginx Alpine**.

### Pacotes NuGet do backend

[backend/Directory.Packages.props](../backend/Directory.Packages.props) (`ManagePackageVersionsCentrally`). Target `net10.0` em [backend/Directory.Build.props](../backend/Directory.Build.props).

| Pacote | Versão | Onde entra |
| ------ | ------ | ---------- |
| `SmartCoreHub.Core.SDK` | `20261225.2049.0` | CQRS (`IApplicationDispatcher` / MediatR adapter), OpenAPI, dispatch de e-mail, contratos base da API, `ICachePayloadTransformService`, resiliência de startup (`RunResilientWebApiAsync`, modo degradado, `[AutoRecovery]`) e `IExecutionStrategyTransactionExecutor` |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | `10.0.15` | Access token JWT |
| `Microsoft.AspNetCore.OpenApi` | `10.0.15` | Documento OpenAPI |
| `Microsoft.AspNetCore.Mvc.Testing`, `Microsoft.AspNetCore.TestHost` | `10.0.15` | Testes de integração da API |
| `Microsoft.EntityFrameworkCore` e pacotes Design, InMemory, Relational, Tools | `9.0.23` | Persistência, design-time e banco em memória nos testes |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | `9.0.4` | PostgreSQL / Supabase, schema `kink_consent` |
| `FluentValidation`, `FluentValidation.DependencyInjectionExtensions` | `12.2.0` | Validação e mensagens por cultura |
| `Markdig`, `HtmlSanitizer` | `1.8.0`, `11.0.103` | Renderização e sanitização de Markdown do contato; registrados, mas fora do envio atual (texto simples) |
| `SkiaSharp`, `SkiaSharp.NativeAssets.Linux.NoDependencies` | `4.159.0` | Recriação de imagens do contato; ficam para o recurso futuro de imagem, hoje desativado |
| `Riok.Mapperly` | `4.3.1` | Mapeamento em tempo de compilação |
| `Serilog.AspNetCore` | `10.0.0` | Log do host |
| `Serilog.Sinks.Console` | `6.1.1` | Console |
| `Serilog.Sinks.File` | `7.0.0` | Arquivo |
| `Swashbuckle.AspNetCore`, `Swashbuckle.AspNetCore.Annotations` | `10.3.1` | Versões fixadas no catálogo central |
| `Microsoft.NET.Test.Sdk` | `18.12.0` | Host de teste |
| `NUnit` | `4.6.1` | Testes |
| `NUnit3TestAdapter` | `6.3.1` | Adapter do `dotnet test` |
| `NUnit.Analyzers` | `4.15.0` | Analisadores |
| `Moq` | `4.21.0` | Dublês |
| `AwesomeAssertions` | `9.6.0` | Asserções fluentes |
| `Bogus` | `35.6.5` | Dados sintéticos |
| `coverlet.collector`, `coverlet.msbuild` | `10.1.1` | Cobertura |

Projetos: `KinkConsentManager.API`, `KinkConsentManager.Core`, `KinkConsentManager.API.Tests`, `KinkConsentManager.Core.Tests`.

---

## Execução local

### Frontend (`frontend/`)

| Contexto | Base URL | Como iniciar |
| -------- | -------- | ------------ |
| Angular Dev Server | `http://localhost:4200` | `npm.cmd start` |
| Docker Compose local (Nginx) | `http://localhost:8082` | `docker compose up --build` |
| Docker Compose profile `dev` | `http://localhost:4200` | `docker compose --profile dev up` |
| Docker Compose produção | `http://localhost:80` | `docker compose -f dockercompose.prod.yml up -d --build` |

`/health` no Nginx responde `200 OK`.

#### Catálogo do checklist e UIDs

| Comando (em `frontend/`) | Quando usar |
| ------------------------ | ----------- |
| `npm.cmd run catalog:uids` (`node scripts/generate-checklist-uids.mjs`) | Ao editar o catálogo (`checklist-v1.json`, Mínima, ou `checklist-v1-complete.json`, Completa; os dois são tratados, a Mínima primeiro na herança de UIDs): gera UIDs só onde faltam, preserva os existentes (UIDs são congelados), propaga o catálogo `3.1` para as cópias de frontend e backend de cada arquivo e atualiza o golden `id -> uid`. A API aceita `schemaVersion` `3.1` (atual), `3.0`, `2.0`, `1.0.0` e `1.1.0` (`1.0` e `1.1` normalizadas). |
| `npm.cmd run catalog:uids -- --check` (ou `node scripts/generate-checklist-uids.mjs --check`) | Validação sem gravar (CI e antes de commit): sai com código 1 se catálogo, cópia do backend ou golden divergirem em qualquer dos dois arquivos, se uma pergunta comum à Mínima e à Completa divergir entre eles, ou se uma pergunta elegível ao perfil (`profileEligible`, declarado no catálogo) não for de escolha única ou texto, com as exceções de `PROFILE_TYPE_EXCEPTION_IDS` (sete ids: `item_safer_sex_barriers` e as seis originais do perfil), ou se um id de `RETIRED_IDS` reaparecer no catálogo. As quantidades não são fixas: o resumo informa grupos, perguntas e opções lidos do catálogo. Nunca gera nem regenera UIDs. |
| `npm.cmd run legal:docs` / `npm.cmd run legal:docs:check` (`node scripts/generate-legal-documents.mjs [--check]`) | Ao editar `pages/info/terms` ou `pages/info/privacy` (i18n): regera os 6 `.md` embutidos no backend (`Infrastructure/Resources/LegalDocuments`), gravados, comprimidos, em cada aceite. `--check` sai com código 1 se algum estiver ausente ou desatualizado. Texto literal e na ordem das telas; só leitura dos JSON. |

`ChecklistCatalog:Source` (padrão `embedded`, em `ChecklistCatalogOptions`) escolhe o provider de catálogo do backend. A chave não está no `appsettings.json`, então vale o padrão.

#### Catálogo do Glossário

| Comando (em `frontend/`) | Quando usar |
| ------------------------ | ----------- |
| `npm.cmd run check:glossary` (`node scripts/check-glossary-catalog.mjs`) | Ao editar `src/assets/schemas/glossary-v1.json`: valida UTF-8 sem BOM, GUIDs RFC 4122, slugs, categorias, 3 idiomas, `riskLevel` e se os `relatedChecklistUids` existem no checklist completo. Não grava nada. No CI, a cobertura vem do `glossary-integrity.spec.ts` (`test:ci`). |

O conteúdo do catálogo foi gerado por IA, não foi revisado e tem a data de revisão em branco.

#### Edições oferecidas no Explore

`checklistVersions.offered`, em `frontend/src/app/core/config/ui-behavior.json`, define quais edições têm cartão no Explore. O padrão é `[0, 4, 1]` (0 = Mínima, 4 = Simplificada, 1 = Completa). O prebuild (`scripts/environment-build-orchestrator.js`, com a regra em `scripts/ui-behavior-config-updater.js`) falha se a lista estiver vazia, repetida ou tiver outro valor. Não há variável de ambiente que a substitua.

#### Formato de respostas e flags

| Chave | Padrão | Efeito |
| ----- | ------ | ------ |
| `ChecklistFormat:PersistOnRead` | `false` | Ao ler uma resposta v1, regrava em v2 com CAS, sem alterar `Version` nem `UpdatedAt`, e invalida o cache do link. Ligar só após o ensaio de rollback (CD-45). |
| `ChecklistFormat:AcceptLegacyWrites` | `true` | Aceita corpo v1 no `PUT`. Com `false`, responde 400 `Validation.Checklist.LegacyFormatNotAccepted`. |
| `ChecklistAnswersBackfill:Enabled` | `false` | Liga o `ChecklistAnswersFormatBackfillJob` (hosted service). |
| `ChecklistAnswersBackfill:DryRun` | `true` | Lê e conta sem gravar. |
| `ChecklistAnswersBackfill:BatchSize`, `StartAfterId`, `InitialDelaySeconds` | `200`, `0`, `30` | Tamanho do lote, cursor de retomada e atraso inicial. |

`GET`, `PUT`, `start-new` e o link público respondem sempre em v3 (enumeradores numéricos), sem cabeçalho de formato. A leitura aceita v1, v2 e v3 pelo `formatVersion` do corpo; o link público nunca expõe `origin` nem `reviewStatus`. O job não altera `Version` nem `UpdatedAt`, e os logs trazem só contagens.

### API

Compose em `backend/APIs/KinkConsentManager.API`: `http://localhost:8081` (`8081:8080`). Health do processo: `/health` e `/ready`.

Contratos:

1. `api/v1/auth`: `register`, `login`, `activate`, `activate/resend`, `password/forgot`, `password/reset`, `refresh`, `logout`, `me`.
2. `api/v1/profile` (autenticado): `GET` / `PUT` — perfil opcional (`UserKinkProfiles`); 404 até o primeiro save. `ChecklistDefaults` (respostas padrão, só nas perguntas elegíveis: 6 na Mínima e 16 na Completa; padrões validados contra a Completa) ficam em `MetadataProtected`; no `PUT`, `null` preserva e `{}` limpa. Erros usam as chaves `Profile.ChecklistDefaults.*`.
3. `api/v1/checklists` (autenticado): `GET` / `PUT` / `DELETE current`. O conteúdo das respostas fica em `AnswersJsonProtected` (envelope `KCM1`: comprimido com o algoritmo único da seção `Compression` do `appsettings`, padrão Zstd, e cifrado com AES-GCM; a coluna antiga `AnswersJson` foi removida na Onda 11); o mesmo `Compression` vale para `Metadata` do perfil e `ProfileSnapshotJson` do share. O conteúdo gravado é o formato v3 (`formatVersion: 3`, chaveado por `questionUid`), lido e validado pela edição (`versionType`) do checklist; não há cabeçalho de formato. O `POST` sempre tenta o pré-preenchimento do perfil como cópia (`origin` `base`, `reviewStatus` `prefilled`). Um `PUT` que tente uma troca de edição fora da matriz (só 0→1 e 4→1 preservam respostas), ou um `PUT` sem `versionType` sobre a Simplificada, recebe 400 `Validation.Checklist.VersionType.Downgrade`. Na publicação, a API sobe antes do frontend: o app antigo não reconhece a edição 4.
4. Share (F0 + perfil opt-in + proteção de exportação): links em `UserKinkChecklistShares` (limite free = 1 no service); `POST` / `DELETE api/v1/checklists/current/share` com `includeProfile` e `allowPartnerExport` (padrão `true`; alternância em link ativo mantém o token, invalida o cache e não recaptura o snapshot do perfil quando só a exportação muda); `GET api/v1/shared-checklists/{token}` devolve `allowPartnerExport` e pode devolver `profile` (snapshot Zero-PII) ou `null`.

5. `api/v1/contact` (anônimo): `GET challenge` e `POST` (`multipart/form-data` com o campo `payload`). Erros de validação vêm em `errors[].name` com o nome do campo. A mensagem segue como texto simples; imagens são recurso futuro.

Configuração essencial do contato (seção `ContactSupport`; variável `ContactSupport__<Chave>`):

| Chave | Padrão | Efeito |
| ----- | ------ | ------ |
| `RecipientEmail` | `support@kinkconsentmanager.com` | Destinatário do suporte, o mesmo endereço público do site. Pode ser trocado por ambiente; vazio recusa o envio com 503. |
| `TemplateKey` | `kcm_ContactSupportMessage` | Template cadastrado no SmartCoreHub. |
| `OriginHourlyLimit`, `GlobalHourlyLimit` | `10`, `60` | Tetos de envios aceitos por hora, por IP e no total. |
| `Images:Enabled` | `false` | Manter desligado até o SmartCoreHub aceitar anexo. |

O despacho usa `SmartCoreHub:NotificationDispatch` (URL e chave por ambiente, fora do repositório).

Variáveis: [GUIA_VARIAVEIS_APP_SERVICE.md](../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).

### Relatórios Jest (`npm.cmd run test:coverage`)

- `frontend/coverage/lcov.info`
- `frontend/coverage/sonar/sonar-report.xml`
- `frontend/coverage/junit/test-results.xml`
- HTML: `frontend/coverage/index.html`, `frontend/coverage/html/test-report.html`, `frontend/coverage/jest-stare/index.html`, `frontend/coverage/jest-html-reporters/test-report.html`

### Testar as páginas e avisos de status (`StatusPages`)

Com o frontend em `http://localhost:4200` (`npm.cmd start`). Todas essas páginas são `noindex` e não entram no sitemap.

Páginas abertas direto pela URL:

| URL | O que aparece |
| --- | --- |
| `/not-found` | 404 por endereço fixo, para testes e links |
| `/rota/inexistente` (qualquer caminho sem rota, inclusive aninhado, como `/pt/rota/inexistente`) | 404 com o diabinho perdido, no mesmo endereço (sem redirect), e CTA de volta ao início |
| `/forbidden` | 403 com o diabinho bloqueado, CTA ao início e link de suporte |
| `/error?code=KCM-TEST-1234` | Erro grave com o código copiável e botão de volta ao início (sem "Tentar novamente") |
| `/error` ou `/error?code=<script>` | Erro grave sem código (o `code` só aparece se casar com `^KCM-[A-Z0-9-]{4,40}$`) |
| `/signin?reason=expired&returnUrl=%2Fprofile` | Signin com o diabinho dormindo e o aviso de sessão expirada; depois do login volta a `/profile` |
| `/signin?reason=expired&returnUrl=%2F%2Fevil.com` | Mesmo aviso, mas o `returnUrl` externo é descartado e o login segue ao Explore (`/explore`) |

Avisos do banner no topo (não têm rota; dependem do estado da rede ou da API):

| Aviso | Como provocar |
| --- | --- |
| Sem conexão | DevTools → Network → throttling `Offline`. Ao voltar para `No throttling`, aparece "Conexão restaurada" e some sozinho |
| Manutenção (API inalcançável) | Pare a API e navegue por telas que chamam a API: 2 falhas de rede seguidas (`resilience.apiUnreachableThreshold`) mostram o aviso |
| Manutenção (503) e 429 | O DevTools não troca o status da resposta; use Playwright com `page.route` (exemplo abaixo) |
| Sessão expirada em tela pública | Só aparece se a sessão expirar com o app em uso: entre, fique numa tela pública e faça o `auth/refresh` responder 401 (Playwright) |
| Sessão expirada em `/profile` | Com o `auth/refresh` respondendo 401 em `/profile`, o app vai a `/signin?returnUrl=%2Fprofile&reason=expired` |

```ts
// 429 com contagem regressiva de 5 s; troque por status 503 para o aviso de manutenção.
await page.route('**/api/v1/**', (route) =>
  route.fulfill({ status: 429, headers: { 'Retry-After': '5' }, body: '' }),
);
```

O erro grave também é aberto sozinho pelo app quando há 5 exceções não tratadas em 10 s ou 3 respostas 5xx em 30 s (bloco `resilience` de `ui-behavior.json`), no máximo uma vez a cada 60 s. A cobertura automatizada está nos specs de `features/status/`, `app-status-banner`, `resilience.interceptor`, `network-status.service`, `resilience.service`, `return-url.helper` e `signin-page`.

---

## Onde está cada guia técnico

| Tema | Documento |
| ---- | --------- |
| Camadas, diagramas e catálogo | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| Diretrizes de código, Jest e Git | [PROJECT_GUIDELINES.md](./PROJECT_GUIDELINES.md) |
| Plano frontend V1 | [PLANO_IMPLEMENTACAO_FRONTEND.md](./Features/done/PLANO_IMPLEMENTACAO_FRONTEND.md) · [progresso](./Features/done/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Implementação do backend | [DOCUMENTO_IMPLEMENTACAO_BACKEND.md](./others/Backend/DOCUMENTO_IMPLEMENTACAO_BACKEND.md) · [progresso](./others/Backend/DOCUMENTO_PROGRESSO_BACKEND.md) |
| Salvamento on-line | [plano](./Features/done/SalvamentoOnline/PLANO_IMPLEMENTACAO.md) · [progresso](./Features/done/SalvamentoOnline/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Ativação e senha | [plano backend](./Features/done/AtivacaoContaERecuperacaoSenha/PLANO_IMPLEMENTACAO_BACKEND.md) · [plano frontend](./Features/done/AtivacaoContaERecuperacaoSenha/PLANO_IMPLEMENTACAO_FRONTEND.md) · [progresso](./Features/done/AtivacaoContaERecuperacaoSenha/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Páginas de status (404, 403, erro grave, banner) | [progresso](./Features/done/StatusPages/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [levantamento](./Features/done/StatusPages/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [plano](./Features/done/StatusPages/PLANO_IMPLEMENTACAO_FRONTEND.md) · limites em `core/config/ui-behavior.json` (bloco `resilience`) |
| Perfil do usuário | [levantamento](./Features/done/PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [BE](./Features/done/PerfilUsuario/PLANO_IMPLEMENTACAO_BACKEND.md) · [FE](./Features/done/PerfilUsuario/PLANO_IMPLEMENTACAO_FRONTEND.md) · [progresso](./Features/done/PerfilUsuario/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Perfil no share/export | [levantamento](./Features/done/PerfilNoShareExport/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [BE](./Features/done/PerfilNoShareExport/PLANO_IMPLEMENTACAO_BACKEND.md) · [FE](./Features/done/PerfilNoShareExport/PLANO_IMPLEMENTACAO_FRONTEND.md) · [progresso](./Features/done/PerfilNoShareExport/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Cobertura e code smells | [Diretrizes Jest](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-Coverage-Frontend-KinkConsentManager.md) · [code smells](./SonarAndUpdate/Frontend/COVERAGE%20AND%20TEST/Diretrizes-CodeSmell-KinkConsentManagerUI.md) |
| Pacotes frontend | [guia](./SonarAndUpdate/Frontend/UpdatePackages/GuiaAtualizacaoPacotes-KinkConsentManagerUI.md) · [homologado 2026-11-29](./SonarAndUpdate/Frontend/UpdatePackages/2026-11-29-ConjuntoHomologado-Frontend.md) |
| Pacotes backend | [guia](./SonarAndUpdate/Backend/UpdatePackages/GuiaAtualizacaoPacotes-KinkConsentManager.md) · [travas](./SonarAndUpdate/Backend/UpdatePackages/TravasTecnologicas-Conflitos-BreakingChanges.md) · [homologado 2026-11-29](./SonarAndUpdate/Backend/UpdatePackages/2026-11-29-ConjuntoHomologado.md) |
| Backup, replicação e failover do banco | [levantamento](./Features/peding/BackupReplicacaoFailoverBanco/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [plano](./Features/peding/BackupReplicacaoFailoverBanco/PLANO_IMPLEMENTACAO.md) · [progresso](./Features/peding/BackupReplicacaoFailoverBanco/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |
| Logs e disco no App Service | [logs](./others/Backend/GUIA_COLETA_LOGS_APP_SERVICE.md) · [limpeza](./others/Backend/GUIA_LIMPEZA_DISCO_APP_SERVICE.md) |
| Angular CLI do app | [frontend/README.md](../frontend/README.md) |

### Arquivos de build, teste e deploy

| Recurso | Arquivo |
| ------- | ------- |
| Manifesto npm | [frontend/package.json](../frontend/package.json) |
| Jest | [frontend/jest.config.js](../frontend/jest.config.js) · [setup-jest.ts](../frontend/src/setup-jest.ts) |
| Sonar | [frontend/sonar-project.properties](../frontend/sonar-project.properties) · [backend/sonar-project.properties](../backend/sonar-project.properties) |
| CI/CD (desativado por padrão) | [ci-cd/README.md](../ci-cd/README.md) · [Azure DevOps](../ci-cd/azure-devops/GUIA_AZURE_DEVOPS_AZURE.md) · [GitHub Actions](../ci-cd/github/GUIA_GITHUB_ACTIONS_AZURE.md) · [deploy manual](../ci-cd/manualdeploy/GUIA_PUBLICACAO_MANUAL_AZURE.md) |
| Imagem frontend | [Dockerfile](../frontend/Dockerfile) · [nginx.conf](../frontend/nginx.conf) · [docker-compose.yml](../frontend/docker-compose.yml) · [dockercompose.prod.yml](../frontend/dockercompose.prod.yml) |
| DevContainer | [.devcontainer/docker-compose.yml](../.devcontainer/docker-compose.yml) |

---

## Segurança de implementação e Git

- Templates não usam `[innerHTML]` bruto. O Nginx de produção aplica CSP.
- CSP do Nginx e Microsoft (MSAL em popup, pacote Múltiplas contas vinculadas, FE-4): `connect-src` e `frame-src` em [nginx.conf](../frontend/nginx.conf) passaram a incluir `https://login.microsoftonline.com` e `https://login.live.com` (6 ocorrências do cabeçalho). O COOP `same-origin-allow-popups` foi mantido para o popup do MSAL devolver o resultado. Ao mudar de autoridade (outro tenant ou nuvem soberana), ajuste a CSP junto.
- SEO (build): `KCM_SITE_URL` define a URL pública do site em `environment.siteUrl` (via [site-url-config-updater.js](../frontend/scripts/site-url-config-updater.js); vazio mantém o fallback de `environment.prod.ts`). Em runtime, `SeoRouteListener`, `SeoMetaService` e `SeoTitleStrategy` aplicam title, description, canonical, Open Graph e `robots` por rota e idioma. O `sitemap.xml` e o `robots.txt` são gerados no prebuild por `scripts/seo-files-generator.js` a partir de `core/seo/public-seo-routes.json`. `og:image`, `twitter:image` e a `url` do JSON-LD do `index.html` são absolutos com o domínio de produção (em staging a imagem social aponta para produção).
- Loading (build): `KCM_LOADING_MODE` (`sober` ou `festive`; vazio usa `loading.mode` de `ui-behavior.json`, padrão `sober`; qualquer outro valor, inclusive `auto`, falha o build) é aplicado por [boot-loader-mode-updater.js](../frontend/scripts/boot-loader-mode-updater.js), que grava `data-kcm-loader="sober|festive"` no `<html>` de `src/index.html`. O splash é só HTML e CSS, sem JS; o modo vem só do build (decisão do PO, 2026-12-17). O `prestart` roda o orquestrador, como o `prebuild`, para o `npm start` aplicar o modo. Repassada pelos workflows (`vars.KCM_LOADING_MODE`) e pelo `Dockerfile` (`ARG KCM_LOADING_MODE`, sem default).
- Variáveis de build do frontend para vínculo múltiplo e MSAL (injetadas por [external-identity-config-updater.js](../frontend/scripts/external-identity-config-updater.js); ausente ou inválido mantém `false`/vazio, ou seja, recursos desligados):

  | Variável | Efeito |
  | -------- | ------ |
  | `KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED` | Liga o botão de vincular mais de um provedor no perfil (`externalIdentity.multipleLinks.enabled`). O backend precisa ter o flag equivalente ligado, senão responde 403. |
  | `KCM_MICROSOFT_MSAL_ENABLED` | Liga o popup MSAL (`externalIdentity.microsoft.msal.enabled`) usado para vincular a Microsoft e reautenticar (exclusão de conta e desvínculo da última forma de login). O login continua pelo redirect. |
  | `KCM_MICROSOFT_MSAL_CLIENT_ID` | Client ID do app registrado no Entra (plataforma SPA). Vazio mantém o MSAL desligado. |

  Sem MSAL, a Microsoft não oferece "Vincular" e não serve para reautenticar: conta sem senha vinculada só à Microsoft não consegue concluir a exclusão de conta nem o desvínculo da última forma de login.
- Endurecimento HTTP da API (Onda 7): rate limiting por IP (`RateLimiting:Policies` via `ApiRateLimitPolicyType` com `429` + `Retry-After` e `ForwardedHeaders` restrito), cabeçalhos de segurança (`ApiSecurityHeadersMiddleware` + anti-indexação `no-store`/`no-referrer`/`noindex, nofollow` em `shared-checklists`), Swagger/OpenAPI bloqueado (`404`) em `Production`, `SensitiveDataRedactionEnricher` no Serilog e `EnableSensitiveDataLogging(false)` no EF Core.
- Senhas, tokens, certificados e connection strings reais não entram em Markdown, JSON versionado ou Compose.
- `R-GOV-GIT`: mudanças ficam no working directory para revisão. Commit, push, troca de branch e abertura de PR não são automáticos.

No Windows, com ExecutionPolicy restritiva, use `npm.cmd`, `npx.cmd` e `ng.cmd`.
