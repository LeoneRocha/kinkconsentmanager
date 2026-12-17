# Análise: tela preta ao abrir o site no celular e no desktop (e dependência da API para renderizar)

> Data da análise: 13/12/2026 (domingo), por volta de 22h00–22h20 (horário de Brasília).
> Escopo: investigação e documentação. **Nenhum código foi alterado**, nada foi commitado.
> Versão do site analisada: 4.5.2 (build 2026.12.13), publicada pelo deploy de 13/12/2026 20:44 (-03).
> Atualização (~22h45 -03): o usuário informou que a tela preta **também acontece no desktop** e que o carregamento é lento, com captura de `/checklist/export`. Seções 4.6, 5.7 e itens marcados "desktop" foram acrescentados.

## 1. Resumo

Ao abrir `https://kinkconsentmanager.com` (no celular **e no desktop**), a página fica **totalmente preta** (só o gradiente do tema escuro, sem cabeçalho, texto ou spinner) até a API responder. Se a API demora, trava ou a rede do celular está ruim, o usuário vê a tela preta por muito tempo, e recarregar "resolve" só quando a API responde rápido.

**Causa raiz principal (confirmada por reprodução):** o Angular só inicia a tela (`bootstrapApplication`) depois que três *initializers* terminam, e um deles (`AuthService.initializeSession()`) faz um `POST /api/v1/auth/refresh` **sem timeout**, sempre, mesmo para quem nunca fez login. Enquanto esse POST não responde, o `<app-root>` fica vazio: não aparece nem o cabeçalho. O HTML não tem nenhum conteúdo nem loader, então a única coisa visível é o fundo do `body`, que o tema escuro pinta de preto.

Resultados do teste (Chrome com emulação de Pixel 7, 4G lento + CPU 4× mais lenta):

| Cenário da API | O que aparece | Primeira renderização com conteúdo (FCP) |
|---|---|---|
| Normal (responde 401 em ~0,1 s) | Landing completa | **3,2 s** |
| Bloqueada (conexão abortada) | Landing completa | 3,2 s |
| Erro 503 | Landing completa | 3,3 s |
| **Lenta (15 s)** | **Tela vazia até a API responder** | **17,7 s** |
| **Pendurada (nunca responde)** | **Tela preta para sempre** (22 s+ sem nada, sem erro no console) | **nunca** |

Ou seja: o site só renderiza sem a API quando a API **falha rápido**. Quando ela **demora ou pendura** (cold start, rede móvel instável, proxy), o site inteiro fica preto. A captura da seção 4 (cenário "pendurada", tema escuro) é igual à captura enviada pelo usuário.

**Desktop (atualização):** o problema não é só do celular. Em `/checklist/export` no desktop (1366×768, tema escuro, rede sem limitação), a tela também fica preta enquanto o `POST /auth/refresh` não responde: com a API pendurada, `app-root` continua com 0 filhos aos 22 s; com a API atrasada 15 s, o FCP foi **15,6 s**. Com a API normal, o FCP foi 0,78 s. A rota `/checklist/export` não tem guard que espere a API: o bloqueio é o mesmo *initializer* global, e os *chunks* lazy da página só começam a baixar **depois** que ele termina (ver 5.7).

Causas secundárias: 34 requisições de tradução antes de renderizar (todas bloqueantes), bundle principal de 1 MB (252 KB comprimido), nenhum loader no `index.html`, nenhum tratamento de falha ao carregar *chunk* após deploy, e preflight CORS sem cache.

## 2. Sintoma e passos para reproduzir

**Sintoma relatado:** no Android/Chrome, ao abrir o site aparece só um fundo preto/gradiente escuro; depois que "termina de carregar" a página aparece, às vezes só depois de recarregar várias vezes. Requisito do usuário: **"não pode depender da API para o site renderizar"**.

**Atualização (desktop):** o usuário informou que **também ocorre no desktop** e que **demora para carregar**. Captura enviada: Chrome no desktop em `https://kinkconsentmanager.com/checklist/export`, página totalmente preta, só com a barra de endereço (sem cabeçalho nem conteúdo). Ver 4.6.

**Reprodução (determinística, sem depender da API real):**

1. Abrir o Chrome com emulação de celular (Pixel 7), esquema de cores **escuro**, rede 4G lenta (latência 150 ms, ~1,6 Mbps) e CPU 4× mais lenta.
2. Interceptar qualquer requisição para `api.kinkconsentmanager.com` e **nunca responder** (no Playwright: `page.route('**://api.kinkconsentmanager.com/**', () => {})`).
3. Abrir `https://kinkconsentmanager.com/`.
4. Resultado: depois de ~0,8 s aparece o primeiro *paint* (fundo preto), e nada mais. `app-root` tem 0 filhos aos 22 s, sem erro no console.
5. Com a API respondendo (mesmo 401), a landing aparece em ~3 s.

No desktop, o mesmo teste com `/checklist/export` (1366×768, sem limitação de rede) deu o mesmo resultado (ver 4.6).

O script usado está em `docs/bug/evidencias/tela-preta/run-playwright.mjs` (uso: `node run.mjs <normal|block|hang|slow|fivexx|chunk>`, variável `SCHEME=dark`).

## 3. Ambiente

- **Site:** SPA Angular 22 (`@angular/core ^22.3.2`, builder `@angular/build:application`), 100% client-side (sem SSR, sem prerender). Hospedagem: **Azure Static Web Apps** (workflow `.github/workflows/azure-static-web-apps-witty-stone-02b80c910.yml`, config `frontend/public/staticwebapp.config.json`) atrás do **Cloudflare** (`server: cloudflare`, `cf-ray`). O repositório também tem `frontend/nginx.conf` e `Dockerfile`, mas os cabeçalhos do site no ar **não são os do nginx.conf** (ver seção 5.6).
- **API:** `https://api.kinkconsentmanager.com` (Cloudflare na frente; backend .NET 10 em Azure App Service, região Brasil Sul segundo o workflow).
- **Teste:** Google Chrome 157 (headless) com Playwright-core, a partir da caixa de trabalho do assistente. **A rede da caixa passa por um proxy** (IP 198.18.x), então os tempos de rede são indicativos, não representam um celular no Brasil. Não foi possível testar em um Android real.
- **Código:** repositório `C:\git\kinkconsentmanager` (somente leitura), último commit `9cd464f` de 13/12/2026 20:43.

## 4. Evidências

### 4.1 Site no ar (HTML e cabeçalhos)

- `GET /` → 200, **17.236 bytes**, `cache-control: no-store, no-cache, must-revalidate`, `last-modified: 13/12/2026 23:44 UTC (20:44 -03)` (ou seja, houve deploy cerca de 1 h antes do relato).
- O HTML contém só metatags, as `@font-face` do Google Fonts embutidas (inline), JSON-LD e **`<app-root></app-root>` vazio** + `<noscript>`. **Não há conteúdo pré-renderizado, loader, esqueleto, nem cor de fundo inline.**
- O `<link rel="stylesheet" href="styles-76DKMSGF.css">` está no `<head>` (bloqueia a pintura): 28.691 bytes em Brotli (133.787 descomprimido). O `angular.json` tem `inlineCritical: false` (linhas ~79–85).
- `<script src="main-B3H64R5Q.js" type="module">` no fim do `<body>`, sem `modulepreload`.
- Não existe service worker nem Angular PWA (`/ngsw.json`, `/ngsw-worker.js`, `/sw.js` retornam 404 e nada no código registra service worker). Existe só o `site.webmanifest` (cache 30 s).
- Cabeçalhos de cache dos arquivos com hash: `cache-control: public, max-age=14400, must-revalidate` (4 h) + ETag; `assets/**` e JSONs de tradução: `max-age=30, must-revalidate`. Compressão: Brotli.
- O CSP do `nginx.conf` **não** aparece nos cabeçalhos do site no ar.
- Cloudflare injeta no HTML o script `/cdn-cgi/challenge-platform/.../main.js` (302 + 70 KB) e o `beacon.min.js` do Cloudflare Insights (32 KB): ~100 KB e 6 requisições extras, fora do nosso controle de código.

### 4.2 Arquivos que o navegador baixa até renderizar (4G lento, tema escuro, API respondendo 401)

| Tempo (ms) | Arquivo | Tamanho |
|---|---|---|
| 247 | `/` (HTML) | 17,6 KB |
| 780 | `styles-76DKMSGF.css` | 133,8 KB (28,7 KB br) |
| 935–2063 | scripts/XHR do Cloudflare (challenge-platform, beacon) | ~100 KB |
| 2507 | **`main-B3H64R5Q.js`** | **1.026.730 B (252.646 B br)** |
| 2482–3116 | **34 JSONs de tradução** (`assets/i18n/**`, en-US + pt-BR) | 178,8 KB |
| 2969 | `POST /api/v1/auth/refresh` → 401 | 0,7 KB |
| 3344 | `chunk-BF8wR131.js` (landing, lazy) | 51 KB |
| 3956 | `hero.svg`, `problem.svg` | 2,5 KB |

Marcos medidos: **first-paint 0,76 s** (fundo vazio), **FCP 3,1–3,2 s**, **LCP ~4,0 s**.

O JavaScript principal tem ~1 MB descomprimido: em Android de entrada, o *parse/execução* pesa mais que o download.

### 4.3 Medições de rede (a partir da caixa, 5 amostras cada)

| Alvo | DNS | TLS | TTFB | Observação |
|---|---|---|---|---|
| `https://kinkconsentmanager.com/` | <1 ms | 22–35 ms | 54–340 ms | HTML via Cloudflare |
| `main-B3H64R5Q.js` | <1 ms | 21–37 ms | 48–139 ms | |
| `https://api.kinkconsentmanager.com/api/v1/auth/me` (401) | <1 ms | 22–46 ms | 60–100 ms | 7 requisições, sem *cold start* visível |
| `OPTIONS /api/v1/auth/refresh` (preflight) | <1 ms | 27 ms | 84 ms | **sem `Access-Control-Max-Age`** |
| Origem Azure direta (`*.azurewebsites.net`) | <1 ms | 630–680 ms | ~1,0–1,1 s | 403 / reset de TLS (restrita) |

**Limite da medição:** a API respondeu rápido em todas as chamadas, então **o *cold start* do App Service não foi reproduzido** daqui. A análise abaixo mostra o que acontece *se* a API demorar, e o relato de "só renderiza depois de carregar / várias recargas" é compatível com isso. A confirmação precisa do tempo do `POST /auth/refresh` em produção (p95/p99 no Application Insights, ver seção 11).

### 4.4 Capturas de tela (Pixel 7, 4G lento)

| Cenário | Captura |
|---|---|
| API **pendurada**, tema escuro, aos 6 s: **igual ao relato do usuário** | ![API pendurada 6s](evidencias/tela-preta/01-api-pendurada-escuro-6s.png) |
| API pendurada, aos 22 s: continua preto | ![API pendurada 22s](evidencias/tela-preta/02-api-pendurada-escuro-22s.png) |
| API lenta (15 s), tema claro, aos 9 s: vazio | ![API lenta 9s](evidencias/tela-preta/03-api-lenta-15s-claro-9s.png) |
| API lenta (15 s), aos 22 s: só agora renderiza | ![API lenta 22s](evidencias/tela-preta/04-api-lenta-15s-claro-22s.png) |
| API normal, tema escuro, aos 4 s | ![Normal 4s](evidencias/tela-preta/05-normal-escuro-4s.png) |
| API bloqueada, aos 6 s: renderiza (falha rápida não trava) | ![API bloqueada](evidencias/tela-preta/06-api-bloqueada-claro-6s.png) |
| Chunk da landing com 404 (simula deploy): cabeçalho/rodapé aparecem, **miolo vazio** | ![Chunk 404](evidencias/tela-preta/07-chunk-404-escuro-6s.png) |

Dados brutos: `evidencias/tela-preta/waterfall-normal.json`, `evidencias/tela-preta/waterfall-api-pendurada.json`, `evidencias/tela-preta/run-playwright.mjs`.

### 4.5 Console

- API normal/bloqueada/503: apenas `Failed to load resource: 401/503/ERR_FAILED` do `/auth/refresh` (o código ignora a falha e segue).
- **API pendurada: nenhum erro no console**, ou seja, a falha é silenciosa: não existe timeout nem mensagem.
- Chunk 404: `TypeError: Failed to fetch dynamically imported module: https://kinkconsentmanager.com/chunk-BF8wR131.js`, sem recuperação.

### 4.6 Desktop: `/checklist/export` (atualização)

**Evidência do usuário:** Chrome no desktop, `https://kinkconsentmanager.com/checklist/export`, página totalmente preta (só a barra de endereço visível):

![Desktop, /checklist/export, tela preta (captura do usuário)](evidencias/tela-preta/desktop-checklist-export-tela-preta.png)

Observação: na captura do usuário o fundo é preto puro (`#000000`); nas nossas capturas com o tema escuro o fundo é `#0b0f16` (quase preto). A diferença pode vir de outro tema/preset salvo, de conversão da imagem ou de a página ainda não ter aplicado o CSS; não muda o diagnóstico (a página está vazia).

**Teste Playwright desktop** (1366×768, tema escuro, **sem** limitação de rede nem de CPU, cache vazio, rota aberta direto pela URL):

| Cenário da API | Primeiro *paint* (fundo) | FCP (conteúdo) | LCP | `app-root` aos 22 s |
|---|---|---|---|---|
| Normal (refresh 401 aos 766 ms) | 0,38 s | **0,78 s** | 1,50 s | 4 filhos (página renderizada) |
| **Lenta (15 s)** | 0,26 s | **15,6 s** | 15,7 s | 4 filhos (só depois da API) |
| **Pendurada (nunca responde)** | 0,28 s | **nunca** | — | **0 filhos** (tela preta) |

Linha do tempo dos scripts no desktop, `/checklist/export`:

| Cenário | `main.js` baixado | `/auth/refresh` | *chunks* lazy do checklist/export começam |
|---|---|---|---|
| Normal | 482 ms | 766 ms (401) | **1108 ms** (`chunk-CAzLXnCc.js`, 258 KB / 48 KB br) e depois 3 *chunks* menores |
| Lenta (15 s) | 353 ms | 15.575 ms (401) | **15.591 ms** |
| Pendurada | 366 ms | nunca | **nunca** (só o `main.js` foi baixado) |

Ou seja, no desktop a rota profunda tem **duas esperas em sequência**: primeiro os *initializers* (a API), depois os *chunks* lazy da rota, que só são pedidos quando o roteador começa a navegar, após o *bootstrap*. O `main.js` (1 MB) já estava baixado em ~0,4 s, então o que segura a tela não é o download do JavaScript principal, e sim a espera pela API.

Console: igual ao mobile (só o 401 do refresh; na API pendurada, nenhum erro). Nenhum *worker* foi carregado na abertura da página.

| Cenário | Captura |
|---|---|
| Desktop, API normal, `/checklist/export`, 2,5 s: página renderizada | ![Desktop normal](evidencias/tela-preta/08-desktop-export-normal-2s5.png) |
| Desktop, API lenta (15 s), `/checklist/export`, 9 s: **tela preta** | ![Desktop API lenta](evidencias/tela-preta/09-desktop-export-api-lenta-9s.png) |
| Desktop, API pendurada, `/checklist/export`, 6 s: **tela preta** | ![Desktop API pendurada 6s](evidencias/tela-preta/10-desktop-export-api-pendurada-6s.png) |
| Desktop, API pendurada, `/checklist/export`, 22 s: continua preta | ![Desktop API pendurada 22s](evidencias/tela-preta/11-desktop-export-api-pendurada-22s.png) |

Dados brutos: `evidencias/tela-preta/waterfall-desktop-export-normal.json`, `waterfall-desktop-export-api-lenta.json`, `waterfall-desktop-export-api-pendurada.json`, `run-playwright-desktop.mjs`.

## 5. Fluxo de inicialização hoje

```mermaid
sequenceDiagram
    participant B as Navegador
    participant CDN as Cloudflare/SWA
    participant API as API (Azure)
    B->>CDN: GET / (HTML vazio, só app-root)
    B->>CDN: styles.css (bloqueia pintura)
    B->>CDN: main.js (1 MB, 252 KB br)
    Note over B: Fundo do body (preto no tema escuro). Nada na tela.
    B->>B: bootstrapApplication()
    par initializers (todos precisam terminar)
        B->>B: TelemetryService.initialize()
        B->>CDN: 34 JSONs i18n (en-US + pt-BR) 
    and
        B->>API: OPTIONS + POST /auth/refresh (SEM timeout)
        API-->>B: 401/200 (se demorar, tudo espera)
    end
    Note over B: Só agora o App é criado: header, router-outlet, footer
    B->>CDN: chunk lazy da landing
    B->>B: Landing aparece
```

### 5.1 Onde o código bloqueia a primeira renderização

- `frontend/src/main.ts:5`: `bootstrapApplication(App, appConfig)`. O componente raiz só é criado depois dos *initializers*.
- `frontend/src/app/app.config.ts:44–49`: três `provideAppInitializer` em sequência/paralelo:
  - linha 44: `TelemetryService.initialize()` (em produção está desligado; não houve requisição de telemetria);
  - linhas 45–48: `ThemeService` + **`I18nService.initialize()`** (espera as traduções);
  - linha 49: **`AuthService.initializeSession()`** (espera o refresh de sessão).
- `frontend/src/app/core/services/auth.service.ts:101–114`: `initializeSession()` faz `firstValueFrom(this.refreshAccessToken())`; o `.catch` engole o erro, mas **só trata falha, não demora** (não há `timeout`, nem `AbortSignal`).
- `auth.service.ts:316–344`: `refreshAccessToken()` faz `POST `+`buildAuthUrl('refresh')` com `withCredentials: true` usando `new HttpClient(inject(HttpBackend))` (linha 67), ou seja, **sem passar por interceptors** e sem nenhum timeout/retry.
- `frontend/src/app/core/services/i18n.service.ts:58–79 e 93–95`: `initialize()` devolve o `Observable` de `translateService.use(lang)`. `app.config.ts:57–61` define `fallbackLang: 'en-US'`, então o idioma do usuário **e** o en-US são baixados antes de renderizar.
- `frontend/src/app/core/services/composite-translate.loader.ts:12–28 e 90–115`: para cada idioma, `forkJoin` de **15 JSONs** (`common`, `landing`, `download`, `dashboard`, `auth`, `checklist/*`, `export`, `profile`, `info/*`, `support`) + `questions/groups` + `questions/{lang}` (`static-json-question-translations.repository.ts:42–43`). São traduções de **telas que a landing não usa**, e **34 requisições** no total (2 idiomas), todas bloqueantes.
- `frontend/src/app/app.component.html:10–16`: o shell (cabeçalho, `router-outlet`, rodapé) não tem `@if` de carregamento; o problema não é condicional, é que o `App` nem existe até os initializers acabarem.
- `frontend/src/index.html:101–102`: `<app-root></app-root>` vazio, sem loader.
- `frontend/src/styles.scss:220–225`: o `body` recebe o gradiente de `--kcm-surface-gradient`; no tema escuro o fundo é `rgb(11, 15, 22)` (medido). É o "preto" que o usuário vê. O `ThemeService` (construtor, `theme.service.ts:50–56`) aplica o tema dentro de um *initializer*, então antes do JavaScript o fundo é o padrão do CSS.

### 5.2 O que **não** bloqueia (confirmado)

- Rotas: a landing (`app.routes.ts:5–9`, `path: ''`) é só `loadChildren` lazy; **não há guard nem resolver** na landing (`canActivate`/`resolve` sem ocorrências em `features/landing` e `app.routes.ts`).
- Componentes da landing: só usam `AuthService.isAuthenticated()` (`landing-hero.component.html:50`) para mostrar/esconder botões; nenhuma chamada HTTP.
- Interceptor (`core/interceptors/auth.interceptor.ts:52–54`): endpoints públicos de auth (inclusive `refresh`) passam direto; o interceptor não atrasa a landing.

### 5.3 Service worker e cache de "versão antiga"

Não há service worker (nem Angular PWA). Então **não existe** o cenário de "SW antigo servindo `index.html` velho". O `index.html` sai com `no-store`, correto. O risco de cache de versão é **outro**: ver causa 4 (chunks lazy após deploy).

### 5.4 Chunks lazy após deploy

Não há tratamento de erro de *chunk* (nenhum `location.reload`, `withNavigationErrorHandler` ou captura de `Failed to fetch dynamically imported module` no `src/app`). O Azure Static Web Apps apaga os arquivos antigos ao publicar, e o `navigationFallback` exclui `*.js` (`staticwebapp.config.json:3–7`), então um `chunk-XXXX.js` antigo devolve **404** (página de erro HTML). No teste, o resultado foi cabeçalho + rodapé sem miolo (captura 07).

### 5.5 SSR / prerender

Não há (`angular.json` sem `ssr`/`prerender`; Dockerfile: "SPA 100% client-side"). O HTML nunca contém conteúdo.

### 5.6 Hospedagem e cache: divergência a confirmar

Os cabeçalhos do site no ar (`max-age=14400, must-revalidate` nos arquivos com hash; `max-age=30` nos JSONs; sem CSP) **não batem** com o `nginx.conf` (`assets` com `no-cache`, CSP, etc.) nem com o `staticwebapp.config.json` (só define `no-store` no `index.html`). Provavelmente a Azure SWA/Cloudflare aplicam o padrão deles. Se o `nginx.conf` fosse usado em produção, o CSP dele (`connect-src 'self' ...`, **sem** `api.kinkconsentmanager.com`) bloquearia a API. Registrado como pergunta aberta.

### 5.7 Rotas profundas, ex.: `/checklist/export` (atualização desktop)

Cadeia de rotas:

- `app.routes.ts:47–49`: `checklist` → `loadChildren` de `features/checklist/checklist.routes` (*chunk* lazy 1).
- `features/checklist/checklist.routes.ts:9–12`: `export` → `loadChildren` de `features/export/export.routes` (*chunk* lazy 2).
- `features/export/export.routes.ts:4`: repassa para `EXPORT_PAGE_ROUTES`.
- `features/export/pages/export-page/export-page.routes.ts:6–12`: `canActivate: [termsAcceptanceGuard]` e `component: ExportPageComponent`. **Não há `authGuard` nem resolver.**

O que foi verificado:

- **Guards:** `termsAcceptanceGuard` (`core/guards/terms-acceptance.guard.ts:11–23`) é síncrono e só redireciona usuário **autenticado** sem aceite dos termos; não chama a API. `authGuard` (`core/guards/auth.guard.ts:9–17`) também é síncrono, mas **não está nesta rota**. A rota abre para visitante anônimo (o teste mostrou "Entrar" no cabeçalho). Portanto **nenhum guard ou resolver desta rota espera a sessão ou a API**.
- **Initializers:** os mesmos da landing (seção 5.1). O roteador só começa a navegação inicial depois do *bootstrap*, então a rota profunda fica presa no mesmo `POST /auth/refresh` sem timeout.
- **Chunks lazy:** são pedidos só depois do *bootstrap* (tabela em 4.6). Somam ~363 KB descomprimidos (~73 KB br) em 4 arquivos, e isso acrescenta uma espera a mais depois da API.
- **Componente da página:** `export-page.component.ts:195–199` (`ngOnInit`) chama `autosave.restoreFromAutosave()`, `loadSchemaIfNeeded()` e `profileState.ensureLoadedAsync()`. O carregamento de perfil só vai à API se o usuário estiver autenticado (`user-profile-state.service.ts:161–163` retorna `null` se não estiver) e roda **depois** de o componente ser criado, então não bloqueia o primeiro render. O template tem um estado "carregando schema" (`export-page.component.html:315`) que aparece dentro da página já montada.
- **Efeito colateral para rotas privadas:** como a sessão é restaurada no *initializer*, hoje o `authGuard` encontra a sessão já resolvida. Ao tirar a sessão do caminho crítico (F1), os guards das rotas privadas precisam esperar `sessionReady` com timeout (F2); a `/checklist/export` não precisa, pois não exige login.

Conclusão: a rota profunda sofre do **mesmo bloqueio global** da landing, com o custo extra dos *chunks* lazy em série. A correção (F1–F3) resolve as duas.

## 6. Causas raiz, por probabilidade

1. **(Confirmada, ~90%) Initializer de sessão sem timeout bloqueia o *bootstrap*.** `app.config.ts:49` + `auth.service.ts:101–114,316–344`. Qualquer demora/pendura de `POST /auth/refresh` (cold start da API, rede móvel, Cloudflare, DNS, preflight) deixa o `app-root` vazio e o usuário vê o fundo preto. Reproduzido: API pendurada = tela preta infinita; API com 15 s = FCP 17,7 s. A chamada acontece **para todo visitante**, inclusive anônimo, porque o cookie de refresh é `HttpOnly` e o código não tem como saber se existe sessão.
2. **(Confirmada, contribui) i18n bloqueante e pesado.** `app.config.ts:45–48`, `composite-translate.loader.ts`: 34 requisições (179 KB) para dois idiomas antes de renderizar, incluindo páginas que a landing não usa. Em rede ruim, é o segundo maior gargalo e cada uma pode travar o `forkJoin` (sem timeout). Mesmo com a API ok, o FCP é ~3,2 s no 4G lento.
3. **(Confirmada) Nenhum conteúdo/loader/cor no HTML.** `index.html:101–102`. Mesmo com tudo "funcionando", durante 2–3 s só existe o fundo. No escuro isso é um bloco preto, que parece travamento.
4. **(Confirmada em teste, provável após deploys) Falha de *chunk* lazy sem recuperação.** Deploy de 13/12 às 20:44 -03. Quem estava com a aba aberta ou com *main.js* em cache e navega depois do deploy cai em 404 e vê a tela sem miolo; recarregar resolve. Explica parte do "recarregar várias vezes".
5. **(Hipótese, não verificável daqui) *Cold start* / latência do backend.** O App Service (Azure, Brasil Sul) pode "dormir" (sem *Always On*) ou ficar lento em picos; como o refresh é bloqueante, a primeira abertura trava e uma recarga cai numa instância já "quente" e funciona. O repositório não define *Always On* nem plano. Precisa de dados do Azure/Application Insights.
6. **(Contribui, menor) Peso do JavaScript.** `main.js` de 1 MB (252 KB br) em um único arquivo; CSS de 134 KB bloqueante; ~100 KB de scripts do Cloudflare. Em Android de entrada o *parse* soma segundos.
7. **(Contribui, menor) Preflight CORS sem cache.** O `POST /auth/refresh` com JSON gera um `OPTIONS` antes, e a resposta não tem `Access-Control-Max-Age` (`backend/.../KcmCorsExtensions.cs:32–39`): são duas idas e voltas ao backend a cada abertura.


**Rotas profundas e desktop (atualização):** a causa 1 vale para **qualquer rota aberta direto pela URL**, não só para a landing, e **no desktop também**. Em `/checklist/export` não há guard nem resolver esperando a API (5.7); o que se soma é a espera dos *chunks* lazy, que só começa depois do *bootstrap*. Como no desktop a rede e a CPU costumam ser melhores, a tela preta ali indica quase sempre **espera pela API** (ou pendura), e não lentidão de download: com a API normal o FCP foi 0,78 s; com 15 s de atraso, 15,6 s.
## 7. Dependências de API na primeira renderização

| # | Chamada | Quem faz | Bloqueia a tela hoje? | Precisa para a landing? |
|---|---|---|---|---|
| 1 | `OPTIONS /api/v1/auth/refresh` (preflight) | navegador | Sim (parte do item 2) | Não |
| 2 | `POST /api/v1/auth/refresh` (`withCredentials`) | `AuthService.initializeSession()` (`app.config.ts:49`) | **Sim, sem timeout** | **Não** (só decide botões "Entrar"/"Iniciar") |
| 3 | `GET /api/v1/auth/me` / `profile` | disparados depois da sessão, em telas privadas | Não na landing | Não |
| 4 | App Insights (`*.in.applicationinsights.azure.com`) | `TelemetryService` | Initializer (`app.config.ts:44`), mas desligado em produção | Não |
| 5 | Google Identity (`accounts.google.com/gsi/client`) | login externo | Não visto no carregamento da landing | Não |

**Conclusão:** a landing **não precisa de nenhuma chamada de API** para renderizar. Hoje só existe a dependência #2, que é um *initializer* que não deveria existir no caminho crítico.

## 8. Plano de correção (a renderização nunca depende da API)

Prioridade: **P0** = resolve a tela preta; **P1** = robustez/recuperação; **P2** = desempenho/otimização. Nenhuma foi implementada.

| ID | Correção | Arquivos | Risco | Prio |
|---|---|---|---|---|
| F1 | **Tirar a sessão do caminho crítico.** Remover `provideAppInitializer(() => inject(AuthService).initializeSession())`; disparar o refresh **em segundo plano** depois do primeiro render (`afterNextRender` ou `ApplicationRef.whenStable` fora do initializer). Colocar `timeout(8000)` + cancelamento no `refreshAccessToken()` e expor `sessionReady` (signal/promise). O cabeçalho mostra "Entrar" até a sessão chegar, sem pular. | `app.config.ts:49`, `auth.service.ts:101–114,316–344` | Médio: rotas privadas precisam esperar a sessão (ver F2); pode haver troca "Entrar" → menu do usuário | **P0** |
| F2 | **Guards só nas rotas privadas, esperando `sessionReady` com timeout.** `auth.guard.ts` e `terms-acceptance.guard.ts` aguardam a sessão (máx. ~8 s) e, se falhar, redirecionam para o login com mensagem. A landing, sobre, ajuda, termos, privacidade e download continuam sem guard. | `core/guards/auth.guard.ts`, `terms-acceptance.guard.ts`, rotas do dashboard/profile/checklist | Médio (cobrir com testes de rotas) | **P0** |
| F3 | **Loader/esqueleto inline no `index.html`** com cor de fundo por `prefers-color-scheme` (claro `#f1f5f9`, escuro `#0b0f16`, iguais ao tema) e marca/spinner em CSS puro dentro do `<app-root>` (o Angular o substitui). Opcional: script inline mínimo que lê o tema salvo e aplica antes do primeiro *paint*. | `src/index.html` (+ `styles.scss` para evitar piscar) | Baixo | **P0** |
| F4 | **i18n não bloqueante e enxuta.** (a) Gerar no build **um único JSON por idioma** só com as chaves do shell + landing e embuti-lo (import estático) ou servi-lo local com `timeout(4000)` e fallback para as chaves embutidas; (b) carregar o resto (checklist, perfil, termos, perguntas) **sob demanda por rota**; (c) não baixar en-US + idioma do usuário juntos no boot (embutir o fallback). Reduz 34 requisições para 0–2. | `app.config.ts:45–48,57–61`, `composite-translate.loader.ts`, `i18n.service.ts:58–95`, `static-json-question-translations.repository.ts`, scripts de build | Médio (chaves faltando em telas tardias; cobrir com teste de paridade existente) | **P0/P1** |
| F5 | **Pular o refresh quando nunca houve login.** Gravar uma dica não sensível (`localStorage` ex.: `kcm.session-hint=1`) no login e limpar no logout/401; sem a dica, não chamar a API no boot. Elimina a dependência para ~todo visitante anônimo. | `auth.service.ts` (`persistSessionState`, `clearLocalSession`, `initializeSession`) | Baixo/Médio (sessão em outro aparelho: o usuário verá "Entrar" e faz login normal; só guardar um booleano, nunca token) | **P1** |
| F6 | **Recuperar de falha de *chunk* (reload automático uma vez).** `provideRouter(routes, withNavigationErrorHandler(...))` + `ErrorHandler`: se a mensagem contiver `Failed to fetch dynamically imported module` ou `Importing a module script failed`, gravar `sessionStorage['kcm.chunk-reload']` e dar `location.reload()` **uma única vez**; na segunda, mostrar "Nova versão disponível, atualize". | `app.config.ts`, `TelemetryErrorHandler` (`core/services`) | Baixo | **P1** |
| F7 | **Cache e deploy.** Manter `index.html` `no-store`; arquivos com hash `public, max-age=31536000, immutable` (`/*.js`, `/*.css`, `/media/*`) no `staticwebapp.config.json` e no Cloudflare; manter o deploy atual para não perder chunks antigos durante a janela (avaliar manter a versão anterior por algumas horas ou usar o alerta do F6). Conferir se o Cloudflare não faz cache do `index.html` (hoje `DYNAMIC`, ok). | `frontend/public/staticwebapp.config.json`, regras do Cloudflare | Baixo | **P1** |
| F8 | **Preflight com cache.** `SetPreflightMaxAge(TimeSpan.FromHours(1))` na política CORS (Chrome limita a 2 h). Evita um round-trip por abertura. | `backend/Core/.../Service/API/DI/KcmCorsExtensions.cs:32–39` | Baixo | **P1** |
| F9 | **Timeouts em tudo que o boot usa.** `timeout` no `forkJoin` de tradução e no `TelemetryService.initialize()` (ou movê-lo para fora do initializer). Nenhum initializer pode aguardar rede sem limite. | `app.config.ts`, loader, `telemetry.service.ts:109–122` | Baixo | **P1** |
| F10 | **Reduzir o JavaScript e o CSS críticos.** Quebrar o `main.js` (1 MB): carregar Material (dialog/snackbar), overlays e serviços de acessibilidade/pdf sob demanda; `inlineCritical: true` no CSS (`angular.json` ~linha 83) e `modulepreload` do chunk da landing; revisar os orçamentos (`budgets`). Avaliar desativar/ajustar o *challenge-platform* e o *beacon* do Cloudflare para a landing. | `angular.json`, `app.component.ts` (imports), `layouts/*`, Cloudflare | Médio | **P2** |
| F11 | **Prerender (SSG) da landing** (`outputMode: static` ou `prerender` da rota `/` com hidratação). Entrega o texto da landing já no HTML, independente de JS/API. Só vale depois de F1–F4. | `angular.json`, `main.ts`/`app.config.ts` (hidratação), landing | Médio/Alto (hidratação com i18n, tema e `localStorage`) | **P2** |
| F12 | **Imagem de compartilhamento leve** (`og-image.png` tem 770 KB) e URL absoluta no `og:image`; texto alternativo do OG ainda descreve "ícone com chifres". | `public/og-image.png`, `index.html` | Baixo | P2 |

**Ordem sugerida:** F3 (rápido, efeito imediato) → F1 + F2 → F4/F9 → F5 → F6/F7/F8 → F10 → F11.

## 9. Checklist de aceite

Testar em Chrome com emulação Pixel 7 / Moto G Power, **4G lento (150 ms, 1,6 Mbps) + CPU 4×**, claro e escuro, nos três idiomas (pt-BR, en-US, es-ES), e uma vez em Android real:

- [ ] Landing renderiza (cabeçalho + título + botões) com a API **bloqueada** (`route.abort`).
- [ ] Landing renderiza com a API **pendurada** (nunca responde) e com **15 s** de atraso, sem tela preta em nenhum momento.
- [ ] Landing renderiza com a API respondendo **503**.
- [ ] Antes do JavaScript, o HTML já mostra fundo na cor do tema + loader/marca (sem bloco preto vazio): **primeiro *paint* com conteúdo ≤ 1,5 s**.
- [ ] **FCP ≤ 2,0 s e LCP ≤ 3,0 s** na landing em 4G lento + CPU 4×, **independente da API**.
- [ ] Nenhuma requisição a `api.kinkconsentmanager.com` antes do primeiro render da landing; visitante sem dica de sessão não chama `/auth/refresh` no boot.
- [ ] Zero requisições `assets/i18n/**` de telas que a landing não usa (≤ 2 no boot).
- [ ] Usuário logado: sessão restaurada em segundo plano; rotas privadas esperam a sessão e, se ela falhar ou passar de ~8 s, redirecionam para o login (sem tela em branco).
- [ ] Simulação de deploy (chunk 404): recarrega **uma única vez** sozinho e, se persistir, mostra mensagem de nova versão (sem loop).
- [ ] Recarregar 10 vezes seguidas com cache vazio e com cache: sempre renderiza.
- [ ] `index.html` continua `no-store`; arquivos com hash com cache longo/imutável.
- [ ] **Desktop `/checklist/export` mostra shell/loader imediato mesmo com API lenta** (e com a API pendurada): cabeçalho/loader visíveis em ≤ 1,5 s, sem tela preta.
- [ ] Testes automatizados: cenário "API pendurada" no Playwright como teste de regressão (o script desta análise serve de base) e testes unitários dos guards/`initializeSession` com timeout.

## 10. Perguntas abertas

1. **Qual é o tempo real do `POST /auth/refresh` em produção** (p50/p95/p99) e quantas vezes há timeout/499 por dia? Dá para ver no Application Insights do backend.
2. O App Service da API (Brasil Sul) tem **Always On**? Qual o plano (Free/B1/…)? Há *cold start* nos horários do relato?
3. O que realmente serve o site hoje: **Azure Static Web Apps + Cloudflare** (como sugerem o workflow e os cabeçalhos) ou o container nginx? Quem define os `max-age=14400`?
4. O relato aconteceu logo após o **deploy de 13/12 20:44**? Isso reforça a causa 4 (chunk).
5. O celular do usuário estava com o **tema escuro do sistema**? (Só nesse caso o fundo vazio é preto; no claro seria um fundo quase branco.)
6. Qual é a chave do `localStorage` do tema (`UserPreferencesRepository`) para o script inline do F3 aplicar o tema antes do primeiro *paint*?
7. O Cloudflare "Bot Fight / JS Detections" está ativo de propósito? Ele injeta ~100 KB e uma checagem que pode atrasar celulares.
8. Aceita-se a dica de sessão no `localStorage` (F5) do ponto de vista de privacidade (é só um booleano, sem dados)?
9. Vale incluir o prerender (F11) agora, ou só depois de F1–F4?
