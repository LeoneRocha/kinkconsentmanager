# Levantamento Funcional e Técnico — Proteção de Tela (PWA) e Criptografia no Link (E2EE)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`  
**Versão:** 0.2 · **Criado em:** 25/12/2026 · **Atualizado em:** 25/12/2026  
**Status:** Levantamento revisado, aguardando as decisões do PO (seção 6). **Nada implementado.**  
**Origem:** desdobramento dos requisitos 3 e 4 (e marca d'água D9) de [ProtecaoCompartilhamentoExportacao](../done/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Planos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> Este documento é a fonte única dos requisitos, regras, decisões (D1 a D26) e critérios de aceite (CA-TELA-01 a 12 e CA-05 a 22). Os planos detalham o como: arquivos por onda, contrato completo da API e colunas. Caminhos são relativos à raiz do repositório.
>
> Onde o comportamento depende de aparelho e ainda não foi testado, o texto diz **"a confirmar em aparelho"**. Isso não é promessa até o teste correspondente passar.

---

## Sumário

1. [Resumo](#1-resumo)
2. [Estado atual do código](#2-estado-atual-do-código)
3. [Requisito 1: proteção de tela em Angular e PWA (sem app nativo)](#3-requisito-1-proteção-de-tela-em-angular-e-pwa-sem-app-nativo)
4. [Requisito 2: criptografia no link (E2EE) reutilizável](#4-requisito-2-criptografia-no-link-e2ee-reutilizável)
5. [Separação, ordem de entrega e reuso](#5-separação-ordem-de-entrega-e-reuso)
6. [Decisões](#6-decisões)
7. [Critérios de aceite](#7-critérios-de-aceite)
8. [Textos, idiomas e documentos institucionais](#8-textos-idiomas-e-documentos-institucionais)
9. [Privacidade, telemetria e governança](#9-privacidade-telemetria-e-governança)
10. [Fora de escopo](#10-fora-de-escopo)
11. [Defeitos já existentes encontrados na análise](#11-defeitos-já-existentes-encontrados-na-análise)
12. [Histórico de revisões](#12-histórico-de-revisões)

---

## 1. Resumo

A feature trata duas frentes independentes. Podem ser entregues separadas, e a ordem recomendada é a tela primeiro (seção 5).

1. **Proteção de tela no celular, via Angular e PWA (sem app nativo).** Oculta o conteúdo da página compartilhada quando ela sai do primeiro plano, para reduzir exposição acidental. Mostra marca d'água discreta quando o link bloqueia a exportação. Não impede captura de tela. A miniatura do alternador de apps só entra no texto se o teste em aparelho (T0) aprovar.
2. **Criptografia no link (E2EE).** A cópia publicada no link é cifrada no navegador de quem publica. A chave fica no fragmento `#k=` da URL, que o navegador não envia ao servidor. O servidor guarda só o envelope cifrado. O ganho é real contra quem tem só o token, mas não contra o operador do sistema (seção 4.1).

### 1.1. Veredito de viabilidade por item

| Item | Veredito | Condição ou nota |
|---|---|---|
| Ocultar o conteúdo quando a aba ou o app sai do primeiro plano (`visibilitychange`, `pagehide`) | Viável | Vale para navegador e PWA, em qualquer aparelho (RN-TELA-05) |
| Ocultar o conteúdo na perda de foco da janela (`blur`) | Com condição | Só em aparelho de toque. No desktop fica desligado (D2) |
| Esconder a miniatura do alternador de apps | Com condição | Só se o teste T0 aprovar em cada plataforma. Sem aprovação, o texto não cita miniatura |
| Marca d'água visual | Viável | Dissuasão. Não identifica quem vazou |
| Bloquear ou detectar captura do sistema (print, gravação, foto) | Inviável | Nenhuma API web permite bloquear ou detectar com confiança |
| Interceptar `PrintScreen` e `Ctrl+Shift+S` | Inviável | Sem valor. Sai do escopo (seção 3.10) |
| Manter o `Ctrl/Cmd+P` que já existe | Viável | Não muda |
| Usar overlay com `z-index` alto como véu | Inviável | Overlays do Angular CDK abrem na top layer e ficariam acima do véu. Substituído por ocultação do conteúdo (seção 3.2) |
| Detectar PWA instalado para ativar a função | Viável, mas não usar | `PwaInstallService.isInstalled` já existe. A função não depende dele |
| Cifrar o conteúdo do link no navegador, com chave no fragmento | Viável | Web Crypto já é usado no projeto. A CSP não precisa mudar |
| Servidor guardar o envelope opaco e devolvê-lo na leitura pública e no cache | Viável | Colunas novas e cópia no cache |
| Atualizar a cópia publicada sem trocar o link | Com condição | O dono precisa ter a chave guardada no aparelho (D4) |
| Converter link comum para E2EE, e o inverso | Viável | Com token novo nos dois sentidos (seção 4.10) |
| Garantir que o envelope corresponde ao checklist salvo | Inviável | O servidor não abre o envelope |
| "O servidor não consegue ler as respostas" | Inviável | O checklist original continua gravado no formato `KCM1`, com chave do servidor |
| Proteção contra servidor ou site comprometido | Inviável | O JavaScript vem do próprio site |
| Impedir que quem abre pela primeira vez receba versão antiga | Inviável | Quem abre não tem referência anterior |
| Sync E2EE completo do checklist do usuário | Inviável | Nesta entrega. Exige novo desenho com chave por conta, recuperação e migração (seção 5.4) |

### 1.2. O que a entrega garante e o que não garante

| Frente | Garante | Não garante |
|---|---|---|
| **Tela (Angular + PWA)** | Oculta o conteúdo quando a página sai do primeiro plano, em qualquer aparelho. No toque, oculta também na perda de foco da janela. Mostra marca d'água discreta quando o link bloqueia a exportação | Impedir ou detectar captura de tela do sistema, gravação ou foto com outro aparelho. Esconder a miniatura do alternador de apps, salvo se a T0 aprovar. Impedir que quem já vê o conteúdo copie ou fotografe |
| **E2EE no link** | A cópia publicada é cifrada no navegador e a chave não é enviada ao servidor. Quem tem só o token (log de acesso, proxy, endereço sem a parte após `#`) não lê o conteúdo. Envelope alterado é recusado | Que o servidor, o operador, ou quem obtenha o banco e a chave KEK, não leiam as respostas originais. Proteção contra site adulterado, extensão ou XSS. Proteção contra o aplicativo de mensagens usado para enviar o link. Que o visitante receba sempre a versão mais recente. Recuperar o link se o dono perder a chave |

> **Regra de comunicação:** nenhum texto da interface promete bloqueio de captura de tela. Também não se usa "Zero-Knowledge" nem "o servidor não lê" como promessa (seção 8).

---

## 2. Estado atual do código

Caminhos relativos à raiz. `SVC` = `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs`.

| Área | Situação atual | Onde |
|---|---|---|
| Cifra no navegador | `CryptoService` usa Web Crypto AES-GCM de 256 bits. As chaves não extraíveis ficam em IndexedDB, só para o rascunho local | `frontend/src/app/core/services/crypto.service.ts`; `frontend/src/app/core/services/crypto-key-store.service.ts:7` |
| Proteção de conteúdo | Cancela só `copy`, `contextmenu` e `dragstart` | `frontend/src/app/shared/directives/content-protection.directive.ts:16-37` |
| Uso da proteção | Só na prévia da página compartilhada | `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.html:263-267` |
| Bloqueio por link | `partnerExportBlocked` = `allowPartnerExport === false` | `…/shared-checklist-page.component.ts:126-128` |
| Atalho | Só `Ctrl/Cmd+P` | `…/shared-checklist-page.component.ts:305-314` |
| Impressão | Aviso no `@media print`. A cópia fora da tela não é montada | `…/shared-checklist-page.component.html:252-254, 283-303`; `…/shared-checklist-page.component.scss:325-362` |
| Ciclo de vida na página compartilhada | Não escuta `visibilitychange`, `blur` nem `pagehide` | Busca em `frontend/src/app` |
| `pagehide` existente | Usado pelo autosave | `frontend/src/app/core/services/checklist-autosave.service.ts:591` |
| `visibilitychange` existente | Usado pela diretiva de "visto" | `frontend/src/app/shared/directives/review-on-visible.directive.ts:51` |
| Manifesto PWA | `display: standalone` | `frontend/public/site.webmanifest:8` |
| Service worker | Não existe. Sem `@angular/service-worker` | `frontend/package.json` |
| Detecção de PWA | Já existe `PwaInstallService.isInstalled` | `frontend/src/app/core/services/pwa-install.service.ts:31, 72-81` |
| Temas | 4 presets (`sober`, `light`, `dark-mono`, `dark-red`) e 2 contrastes (claro e escuro). A versão anterior do levantamento dizia "3 temas" | `frontend/src/app/core/themes/theme-preset.model.ts:1`; `frontend/src/app/core/services/accessibility.service.ts:537-539` |
| Movimento reduzido | Classe `app-reduced-motion` | `frontend/src/app/core/services/accessibility.service.ts:553` |
| Leitura em voz | `stopSpeaking()` existe e é chamado no autosave | `frontend/src/app/core/services/accessibility.service.ts:254` |
| Camadas com `z-index` | Toast 90, egg 1300, carregamento inicial 1400, modais próprios 1000 a 1200 | `frontend/src/app/app.component.scss:66-87`; `toast-container.component.scss:9`; `delete-account-panel.component.scss:62`; `quick-fill-wizard-modal.component.scss:46` |
| Overlays do Angular CDK | Abrem como `popover` (top layer) por padrão. Não há `OVERLAY_DEFAULT_CONFIG` no código da aplicação | `frontend/node_modules/@angular/cdk/fesm2022/_overlay-module-chunk.mjs:2062-2078` |
| SweetAlert2 | Carregado sob demanda | `frontend/src/app/core/services/sweet-alert.service.ts:89` |
| CSP | `script-src 'self'` e `style-src` com `'unsafe-inline'`, só no nginx. O `staticwebapp.config.json` não define CSP | `frontend/nginx.conf:79`; `frontend/public/staticwebapp.config.json:49-55` |
| Cache-Control da SPA | `no-store, no-cache, must-revalidate` | `frontend/nginx.conf:164` |
| Telemetria | Page view corta `?` e `#` | `frontend/src/app/core/services/telemetry.service.ts:208-210` |
| Preferências | Repositório central, sem chave de tela | `frontend/src/app/core/repositories/user-preferences.repository.ts:7-10, 252-257` |
| Limpeza no logout | `handleLogoutCleanup` apaga a chave do rascunho e não toca em preferências | `frontend/src/app/core/services/checklist-autosave.service.ts:404-417` |
| Limpeza na exclusão de conta | Chama `clearChecklistChrome` | `frontend/src/app/features/profile/components/delete-account-panel/delete-account-panel.component.ts:170-172` |
| Snapshot de perfil | Gravado em `KCM1`, cifrado pelo servidor. Não é E2EE | `SVC:1473-1498`, `SVC:1868-1887` |
| Leitura pública do link | Devolve `AnswersJson` em texto claro | `SVC:1395-1427` |
| Cache do link | `SharedChecklistCacheEntry` não guarda `ExpiresAtUtc`; a cópia campo a campo não repõe a expiração | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:100-180` |
| TTL do cache | 5 minutos | `backend/APIs/KinkConsentManager.API/appsettings.json:243` |
| Atualização de metadados do link (`PATCH`) | Grava sem invalidar o cache | `SVC:1220-1278` |
| Cliente da leitura pública | Exige `answersJson` como string | `frontend/src/app/core/services/shared-checklist-api.service.ts:46-47` |
| Cache em memória | Com mais de uma instância, a invalidação não propaga | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:47-49` |

**Regras que governam:** `R-GOV-GUIDELINES`, componentes no padrão 4+1 e `shared` 100% dumb (4.3), SVG externo (4.2.1), armazenamento só por adapters (4.1), i18n sem texto fixo (4.2), `R-GOV-CLASSIC-LAYOUT` (4.5) e `R-GOV-ACCOUNT-DELETION` (1.7). `R-GOV-SCHEMA` não se aplica a nenhuma das duas frentes.

**Fatos que mudam o desenho da v0.1:**
- Overlays com `z-index` não funcionam como véu, porque o CDK usa a top layer.
- Já existe detecção de PWA, e a função não precisa dela.
- Não há service worker. "App antigo" significa apenas aba aberta.
- A CSP só existe no nginx. Se a produção usar Static Web Apps, não há CSP.
- A leitura pública hoje devolve o checklist em texto claro. Voltar a API para a versão atual serviria o conteúdo de link E2EE em texto claro, se o token for conhecido.

---

## 3. Requisito 1: proteção de tela em Angular e PWA (sem app nativo)

### 3.1. Limite técnico das plataformas

Nenhuma API padrão da Web, em Chrome, Safari, Edge, Firefox ou PWA instalado, permite bloquear captura de tela do sistema nem recebe evento confiável quando ela ocorre.

| Plataforma | Bloqueio nativo de captura | O que Angular e PWA conseguem fazer |
|---|---|---|
| Navegador mobile e desktop | Não existe API | Ocultar o conteúdo em segundo plano, marca d'água visual e atalho `Ctrl/Cmd+P` já existente |
| PWA instalado (`standalone`) | Não existe API (Android e iOS) | Mesmo conjunto. A detecção de PWA não muda o comportamento |
| App nativo, Android (futuro) | Sim (`FLAG_SECURE`) | Fora de escopo nesta entrega (seção 10) |
| App nativo, iOS (futuro) | Sem bloqueio oficial. Só detecção depois da captura | Fora de escopo nesta entrega |
| Foto com outro aparelho | Impossível bloquear | Dissuasão apenas, por marca d'água |

### 3.2. Técnica do véu: ocultar o conteúdo, não só cobri-lo

O véu esconde o conteúdo da página. Não é uma camada por cima, porque overlays com `z-index` ficam abaixo de diálogos e popovers do CDK, que usam a top layer.

1. **Montagem única.** O véu (`app-screen-privacy-shield`) fica sempre no DOM, com o texto já traduzido, oculto por CSS. Ele é montado uma vez em `frontend/src/app/app.component.html`, como filho direto de `app-root`.
2. **Classe síncrona.** O listener troca a classe `kcm-screen-shielded` em `document.documentElement` de forma síncrona. A pintura não depende de signal, de `@if` nem de detecção de mudanças. Motivo: com o documento oculto, o navegador pode nunca pintar uma mudança feita ali.
3. **CSS que esconde.** Aplica `visibility: hidden`, `opacity: 0` e `transition: none` em `body > :not(app-root)`, em `app-root > :not(app-screen-privacy-shield)` e em todo `[popover]`.
   - `visibility` é herdada e vale na top layer.
   - `opacity` impede que um descendente com `visibility: visible` reapareça.
   - `[popover]` precisa de regra própria, porque a opacidade do ancestral não alcança a top layer.
4. **Escopo de tela.** Todas essas regras ficam dentro de `@media screen`.
5. **Sem animação.** Entrada e saída sem transição. Com fade de entrada, o primeiro quadro fica quase transparente e a proteção falha justamente no momento da miniatura.

**Fato:** o documento oculto perde a oportunidade de renderização. Uma mudança feita dentro de `visibilitychange: hidden` pode nunca ser pintada.
**A confirmar em aparelho:** se a miniatura é feita antes do evento. No iOS, a tendência é a miniatura ser feita antes, ou o evento só chegar quando a pessoa troca de app. No Android, varia por fabricante e por tipo de gesto. O `blur` pode chegar antes.

### 3.3. Regra do `blur`

O `blur` é o evento com mais falsos positivos. Seletor de arquivo, compartilhamento nativo, diálogo de impressão, iframe de outra origem e DevTools podem disparar.

| Origem | Dispara o `blur` da janela? |
|---|---|
| Seletor de arquivo, `navigator.share`, popup de login | Provável, a confirmar em aparelho. No celular costuma vir também `hidden` |
| Diálogo de impressão | Varia, a confirmar em aparelho |
| Foco em iframe de outra origem (suporte e botão do Google) | Sim |
| DevTools, barra de endereço, outra janela ao lado | Sim |
| Teclado virtual | Em geral não, a confirmar em aparelho |
| Leitor de tela | Em geral não. Rotor do VoiceOver a testar |
| Gerenciador de senhas, pedido de permissão | Pode disparar, a confirmar em aparelho |

**Regra exata:**
- Vale só o evento com `target === window`.
- **Toque:** `matchMedia('(hover: none) and (pointer: coarse)')`. Liga o véu no `blur`, salvo se `document.activeElement` for um `IFRAME` ou se houver impressão em andamento.
- **Desktop (demais casos):** ignora o `blur`. Usa só `visibilitychange` e `pagehide`.
- Falso positivo no toque custa um véu momentâneo, que sai no `focus`. Não criar lista de supressão maior que essa antes do teste.

**Recomendação (D2):** `blur` ligado no toque e desligado no desktop, igual no navegador e no PWA. O critério é o tipo de ponteiro, não a instalação.

### 3.4. Máquina de estados do véu

Estados: `INATIVO` (sem consumidor ou desligado), `VISIVEL` (armado) e `VELADO`.

| De | Evento | Condição | Ação | Para |
|---|---|---|---|---|
| INATIVO | `acquire` | chave geral ligada | registra listeners | VISIVEL, ou VELADO se o documento já estiver `hidden` |
| VISIVEL | `visibilitychange` | `hidden` | guarda o foco, aplica a classe, interrompe a leitura em voz | VELADO |
| VISIVEL | `pagehide` | sempre | idem | VELADO |
| VISIVEL | `blur` | janela, toque, sem iframe ativo, sem impressão | idem | VELADO |
| VISIVEL | `blur` | desktop, ou exceção da seção 3.3 | nada | VISIVEL |
| VELADO | `visibilitychange` | `visible` | remove a classe, restaura o foco | VISIVEL |
| VELADO | `focus` ou `pageshow` | documento `visible` | idem | VISIVEL |
| VELADO | `click` no botão "Mostrar conteúdo" | sempre | idem | VISIVEL |
| VELADO | `keydown` | tecla fora do botão | cancela e interrompe | VELADO |
| VISIVEL ou VELADO | `beforeprint` | sempre | marca impressão em andamento. O CSS de impressão já ignora o véu | mesmo estado |
| VISIVEL | `afterprint` | sempre | limpa a marca | VISIVEL |
| qualquer | último `release` | sem consumidores | remove a classe e os listeners | INATIVO |

Os eventos são idempotentes. Um `release` chamado duas vezes não desconta duas vezes.

**Retorno e véu preso:**
- **Saída automática:** `visibilitychange: visible`, `focus` da janela ou `pageshow`, com o documento visível.
- **Saída manual:** botão "Mostrar conteúdo" no véu, por `click` (nunca `pointerdown`, para o toque não atravessar). É a garantia contra véu preso, porque o `focus` pode não chegar no PWA do iOS, a confirmar em aparelho.
- **Tela dividida:** no toque, o app sem foco fica velado mesmo visível. É comportamento esperado, por privacidade.

### 3.5. Matriz de plataforma

| Plataforma | Segundo plano | `blur` | Miniatura | Captura do sistema |
|---|---|---|---|---|
| Android, Chrome e PWA | Oculta | Liga | A testar na T0 | Não impede |
| iPhone e iPad, Safari e PWA | Oculta | Liga | A testar na T0. Expectativa baixa | Não impede |
| iPad com mouse ou trackpad | Oculta | Depende do ponteiro principal | A testar na T0 | Não impede |
| Desktop e notebook com toque e mouse | Oculta | Desligado | Não prometer | Não impede |
| App nativo (futuro) | Fora de escopo | Fora de escopo | Android: `FLAG_SECURE` | iOS: só detecção |

### 3.6. Comportamento por tela e quem controla

| Tela | Véu | Marca d'água | Quem controla |
|---|---|---|---|
| Página compartilhada, exportação bloqueada, estado `ready` | Ligado | Ligada | Dono do link (opção já existente). O visitante não desliga |
| Página compartilhada, exportação permitida | Conforme a preferência do visitante | Desligada | Preferência local |
| Preenchimento | Conforme a preferência | Não | Preferência local |
| Exportação (`/checklist/export`) | Conforme a preferência | Não | Preferência local |
| Perfil | Conforme a preferência | Não | Preferência local |
| Landing, painel, login, páginas institucionais, suporte, estados de carregamento e erro | Nunca | Não | Não se aplica |

- **Preferência:** `UserPreferencesRepository`, chave `kcm_screen_privacy_v1`, padrão desligada, incluída em `clearAll()`.
- **Limpeza:** chamar `clearScreenPrivacy()` em `ChecklistAutosaveService.handleLogoutCleanup()` e em `DeleteAccountPanelComponent.onConfirmDelete`.
- **Efeito a avisar ao PO:** depois do logout, a proteção volta a desligada (D23).
- **Controle do dono:** a opção `allowPartnerExport` já existe. Não precisa de coluna nem de DTO novo.

### 3.7. Marca d'água

- **Conteúdo permitido:** rótulo fixo "Somente leitura", nome do produto e data e hora de abertura no aparelho.
- **Proibido:** nome, e-mail, login, IP, identificador de conta, respostas e token, inclusive prefixo.
- **Prefixo do token:** não usar na tela. O token é o segredo de acesso, e a marca d'água aparece justamente em fotos e capturas.
- **Valor honesto:** sem identidade, não rastreia quem vazou. Só reforça que o conteúdo é restrito.
- **Remoção:** trivial por DevTools, extensão ou modo de leitura. Não criar `MutationObserver` para resistir.
- **Contraste:** `color: var(--kcm-text-primary)` com opacidade baixa (ponto de partida 0,07), calibrada nos 4 temas, mantendo AA no texto abaixo. Ocultar em `app-high-contrast` e em `forced-colors`.
- **Repetição:** número fixo de blocos (ponto de partida 24), em camada `sticky` do tamanho da janela, irmã de `.shared-page__preview-scroll`. Não criar um bloco por trecho da página de 185 perguntas, e não a colocar dentro do contêiner que rola na horizontal.
- **Celular:** `pointer-events: none` e sem estouro horizontal.
- **Implementação:** sem SVG montado em TypeScript. Usar elementos de texto.

**Recomendação (D3):** ligada quando `allowPartnerExport === false`, sem opção nova no painel. A dica do controle do dono passa a citar o efeito.

### 3.8. Acessibilidade

- **Foco:** guardar `document.activeElement` ao ocultar. Restaurar com `preventScroll` se o elemento ainda existir; senão, `#main-content`. A restauração pode disparar leitura (`app.component.ts:71`); suprimir esse anúncio.
- **Teclado:** enquanto velado, capturar `keydown` em fase de captura e bloquear tudo, menos `Tab`, `Enter` e `Espaço` no botão. Sem isso, `Esc` fecha um diálogo escondido e atalhos de `checklist-stepper` agem às cegas.
- **Leitura em voz:** chamar `AccessibilityService.stopSpeaking()` ao ocultar. Não anunciar o véu por `aria-live`.
- **`inert`:** não usar. `visibility: hidden` já tira o conteúdo da árvore de acessibilidade e do foco, sem estado extra para desfazer.
- **Leitores de tela:** NVDA, VoiceOver e TalkBack podem perder a posição do cursor virtual. Verificar no roteiro (seção 3.12).
- **Movimento reduzido:** sem transição na entrada nem na saída, para todos.
- **Marca d'água:** `aria-hidden="true"`, sem foco e sem toque.
- **Zoom e contraste:** o checklist continua íntegro. A marca d'água some em alto contraste.
- **bfcache:** `pagehide` oculta e `pageshow` libera. Os cabeçalhos `no-store` podem impedir o bfcache em alguns navegadores, a confirmar.
- **Rotação:** véu com `position: fixed; inset: 0; height: 100dvh`. O estado não muda.

### 3.9. Impressão e exportação

- **Impressão:** regras só em `@media screen`. O host do véu e a marca d'água recebem `display: none` em `@media print` (`frontend/src/styles.scss:817-846`). Imprimir nunca sai em branco por causa do véu. O link bloqueado continua saindo só com o aviso.
- **PNG (risco real):** a captura usa estilos computados, e `visibility` é herdada. Se a pessoa trocar de aba durante a exportação em segundo plano, o PNG pode sair vazio. Marcar os dois hosts fora da tela com `data-kcm-capture` e aplicar `visibility: visible !important` neles (`shared-checklist-page.component.html:284`; `export-page.component.html:381`). Na tela, continuam invisíveis pela opacidade do pai. Exige teste.
- **PDF, CSV e XLSX:** são gerados a partir de dados. Não mudam.
- **Véu e marca d'água nunca aparecem** em impressão, PNG, PDF, CSV ou XLSX (RN-TELA-13).

### 3.10. `PrintScreen` e `Ctrl+Shift+S` (removidos)

- **`PrintScreen`:** o navegador costuma entregar só `keyup`, depois da captura, ou nada quando o sistema abre a ferramenta de recorte, a confirmar em aparelho. Limpar a área de transferência depende de permissão e apaga o que a pessoa tinha. **Removido.**
- **`Ctrl+Shift+S`:** é atalho do próprio navegador em pelo menos parte deles (captura no Firefox e no Edge), e pode não ser cancelável. **Removido.**
- **`Win+Shift+S` e `Cmd+Shift+3/4`:** fora do alcance da página. A perda de foco, quando ocorre, não garante que venha antes da captura.
- **Resultado:** o parâmetro `blockPrintScreen` não existe. Fica só o `Ctrl/Cmd+P` que já existe.

### 3.11. Adaptador nativo (`IScreenProtectionAdapter`)

- **Recomendação (D8):** não criar agora. A implementação web não faria nada. Um app nativo exigiria, além disso, empacotamento e, no iOS, um evento de captura que o contrato proposto não tem.
- **Ponto único de integração:** o serviço de privacidade de tela (`ScreenPrivacyService`).
- **Se o PO quiser manter a costura:** `IScreenProtectionAdapter { setProtected(active: boolean): void }`, com token padrão vazio, chamado quando o primeiro consumidor entra e quando o último sai. Ele sinaliza "tela sensível", não "véu visível", porque no Android o `FLAG_SECURE` precisa estar ligado antes.

### 3.12. Teste T0 em aparelho (prova antes da promessa)

**Objetivo:** decidir se a miniatura do alternador de apps é coberta pelo véu em cada plataforma. A T0 é um protótipo descartável, sem código final. O resultado decide os textos.

- **Tela de teste:** conteúdo-canário fictício, em cores fortes, sem dado real. Painel na própria tela com a ordem e o horário dos eventos (`visibilitychange`, `pagehide`, `blur`, `focus`).
- **Aparelhos:** iPhone com o iOS atual e o anterior; dois Android de fabricantes diferentes. Cada um no navegador e instalado (PWA).
- **Cenários, 20 repetições cada:**
  1. Abrir o alternador e segurar (cenário de alternador);
  2. Ir à tela inicial;
  3. Troca rápida de app (cenário de alternador);
  4. Bloquear o aparelho;
  5. Puxar as notificações;
  6. Abrir o alternador e voltar sem trocar (cenário de alternador).
- **Registro:** fotografar o alternador com outro aparelho. Tabela com aparelho, navegador ou PWA, cenário, repetição e resultado.
- **Critério:** a palavra "miniatura" só pode aparecer em texto nas plataformas com **20 de 20** em todos os cenários de alternador (1, 3 e 6). Caso contrário, nenhum texto cita miniatura.
- **Se a T0 reprovar:** o véu entra mesmo assim, como "ocultar ao sair do app ou da aba", se D24 aprovar.
- **Roteiro manual após a T1 e a T2 (aparelho real):**
  1. Android e iPhone, navegador e instalado: repetir os cenários da T0 na tela real; voltar e conferir rolagem, diálogo aberto e foco.
  2. Overlays: ocultar com diálogo, menu, `mat-select`, tooltip, snackbar, toast, SweetAlert2 e preenchimento rápido abertos. Nada pode aparecer.
  3. Leitores de tela (NVDA, VoiceOver e TalkBack): ocultar e voltar, com a leitura em voz do app ligada.
  4. Falsos positivos: importar JSON, compartilhar nativo, imprimir, teclado virtual, gerenciador de senhas.
  5. Exportação: PNG grande com troca de aba no meio; imprimir pelo menu com e sem bloqueio.
  6. Aparência: 4 temas e 2 contrastes, fonte a 200%, rotação, tela dividida, checklist completo em celular simples.
  7. Voltar e avançar do navegador (bfcache).
- **Limite do jsdom:** os testes automatizados não validam pintura nem cascata na top layer. Esses pontos ficam só no roteiro acima.

### 3.13. Regras de negócio do véu

| ID | Regra |
|---|---|
| RN-TELA-01 | A proteção é dissuasória. Nenhum texto promete impedir ou detectar captura |
| RN-TELA-02 | O véu só existe enquanto houver ao menos uma tela protegida ativa. Ao sair da última, listeners e classe são removidos |
| RN-TELA-03 | Link com exportação bloqueada liga véu e marca d'água. O visitante não desliga |
| RN-TELA-04 | Nas demais telas protegidas, vale a preferência local, desligada por padrão |
| RN-TELA-05 | `hidden` e `pagehide` ocultam em qualquer aparelho |
| RN-TELA-06 | `blur` oculta só em aparelho de toque, com as exceções da seção 3.3 |
| RN-TELA-07 | Ocultar é imediato e sem animação |
| RN-TELA-08 | O conteúdo volta sozinho quando a página volta a ficar visível e ativa, e sempre pelo botão "Mostrar conteúdo" |
| RN-TELA-09 | O véu não mostra dado do checklist, nome, contagem nem título da página de origem |
| RN-TELA-10 | Ocultar interrompe a leitura em voz e bloqueia atalhos de teclado |
| RN-TELA-11 | Ocultar não altera respostas, rolagem, diálogos abertos, salvamento nem exportação em andamento |
| RN-TELA-12 | Nada marca um item como visto enquanto o véu estiver ativo |
| RN-TELA-13 | Véu e marca d'água nunca aparecem em impressão, PNG, PDF, CSV ou XLSX |
| RN-TELA-14 | A marca d'água não contém dado pessoal nem token, nem parte dele |
| RN-TELA-15 | A marca d'água não recebe toque nem foco e não é lida por leitor de tela |
| RN-TELA-16 | Em alto contraste ou `forced-colors`, a marca d'água é ocultada |
| RN-TELA-17 | A preferência passa pelo repositório central e é removida no logout e na exclusão de conta |
| RN-TELA-18 | Nenhum evento de telemetria registra ocultação, retorno ou tecla |
| RN-TELA-19 | Todos os planos podem usar a proteção |
| RN-TELA-20 | Uma chave geral de configuração desliga véu e marca d'água sem publicar código novo |

---

## 4. Requisito 2: criptografia no link (E2EE) reutilizável

### 4.1. Alcance honesto da garantia

O dono continua digitando as respostas, e o checklist continua sendo salvo em texto no corpo do `PUT /api/v1/checklists/current`. O servidor cifra esse checklist no formato `KCM1` e consegue decifrá-lo (`SVC:498`, `SVC:847`, `SVC:1699`). Por isso, o checklist original não é protegido contra o servidor.

**O que se pode prometer:**
- A cópia publicada no link é cifrada no navegador, e a chave não é enviada ao servidor.
- Quem tem só o token (log de acesso, histórico de proxy, endereço sem a parte após `#`) não lê o conteúdo. É ganho real: o token passa pelo caminho e o nginx registra a requisição (`frontend/nginx.conf:21`).
- O banco não guarda o snapshot do perfil desse link em forma que o servidor decifre.

**O que não se pode prometer:**
- Que o servidor, o operador, ou quem obtenha o banco mais a chave KEK, não leiam as respostas originais.
- Proteção contra site adulterado, dependência maliciosa, XSS ou extensão.
- Proteção contra o aplicativo de mensagens usado para enviar o link. Ele recebe o link inteiro, com a chave.

**Textos:** "Zero-Knowledge" (versão anterior do levantamento e do plano de backend) não se sustenta. Trocar por "a chave deste link não é enviada ao servidor". O selo `shareE2eeBadge`, com "o servidor não lê", sai nessa forma. O rótulo sugerido é "Link com chave (cópia cifrada no seu navegador)" (D16). O nome técnico E2EE pode ficar nos documentos, com esta ressalva.

### 4.2. Modelo de ameaças

| Adversário | Protegido? |
|---|---|
| Quem tem só o token (logs, proxy, endereço truncado) | Sim |
| Quem obtém só o banco | Sim para a cifra do link. O checklist original depende da chave KEK |
| Operador, ou banco mais chave KEK | Não |
| Servidor ou site adulterado, dependência maliciosa, XSS, extensão | Não |
| Canal de envio do link e quem o recebe | Não |
| Adulteração do envelope | Detectada |
| Devolução de versão antiga do envelope | Não detectada por quem abre |
| Acesso ao aparelho do dono com a sessão desbloqueada | Não |

### 4.3. É possível?

| Item | Veredito | Base |
|---|---|---|
| Link com chave no fragmento, cifrado no navegador com AES-256-GCM | Viável | Web Crypto já é usado. A CSP não muda (`frontend/nginx.conf:79`) |
| Servidor guardar envelope opaco e devolvê-lo na leitura pública e no cache | Viável | Colunas novas e cópia campo a campo no cache |
| Montar o perfil no navegador | Viável | A página de exportação já monta a seção de perfil |
| Atualizar a cópia sem trocar o link | Com condição | O dono precisa ter a chave no aparelho (D4) |
| Garantir que o envelope corresponde ao checklist salvo | Inviável | O servidor não abre o envelope |
| "O servidor não consegue ler as respostas" | Inviável | O checklist fica em `KCM1`, com chave do servidor |
| Proteção contra servidor ou site comprometido | Inviável | O JavaScript vem do próprio site |
| Impedir devolução de versão antiga a quem abre pela primeira vez | Inviável | O visitante não tem referência anterior |

### 4.4. Modelo criptográfico e chave

- **Modelo adotado:** chave simétrica aleatória no fragmento `#k=`. O fragmento nunca é enviado em requisição HTTP.
- **Descartado:** dados cifrados com chave enviada pela mesma API. Não é ponta a ponta.
- **Reservado:** chave derivada de senha (`PBKDF2-SHA256`) fica no campo `kdf`. Na v1, `kdf` é `null`. A UI de senha fica fora desta entrega (D7).
- **Chave:** 32 bytes (256 bits), gerados com `crypto.getRandomValues` no navegador. Nunca vão ao servidor. Reutilizada nas atualizações; nova a cada token novo.
- **IV:** 12 bytes aleatórios a **cada** cifragem. Nunca reutilizar. O volume de atualizações fica muito abaixo do limite prático do GCM.

### 4.5. Envelope `KCM-E2EE-1` e AAD

Exemplo do envelope:

```json
{"v":1,"alg":"AES-256-GCM","purpose":"checklist-share","cid":"<uuid minúsculo>","rev":1,"iv":"<base64url>","ct":"<base64url>","kdf":null}
```

- Campos exatamente esses. Campo desconhecido é recusado.
- `cid`: UUID gerado no navegador na criação do link. Mantido nas republicações.
- `rev`: inteiro de 1 a 2147483647. Começa em 1 e sobe a cada republicação.
- `iv`: 12 bytes, em base64url sem preenchimento (16 caracteres).
- `ct`: cifra mais tag de 16 bytes, em base64url sem preenchimento.
- Tamanho do envelope em UTF-8: até 524.288 bytes (512 KB).
- **AAD:** texto UTF-8 `kcm-e2ee:v1|checklist-share|<cid>|<rev>`, com tag de 128 bits. Impede trocar o envelope entre links ou entre revisões.
- **Revisão:** `rev` vai no cabeçalho e no AAD. Impede combinar cabeçalho e cifra de revisões diferentes. **Não impede rollback**: o servidor pode devolver o envelope antigo inteiro. Mitigação: mostrar "Cópia publicada em <data>", lida de dentro da cifra. Não gravar "última revisão vista" no aparelho do visitante.
- **Chave no link:** `#k=` com 43 caracteres em base64url.
- **Formato da URL:** `<origem>/checklist/shared/<token>?layout=<modern|classic>#k=<chave>`. O fragmento fica sempre depois da query.
- **Contexto no núcleo genérico:** o `contextId` passa a ser `cid` e `rev`. O núcleo não conhece checklist.

### 4.6. Conteúdo do payload cifrado

```
{ payloadVersion: 1, publishedAtUtc, schemaVersion, versionType, language, completedAtUtc,
  allowPartnerExport, owner, profile: {...} | null, answers: { formatVersion: 3, answers: {...} } }
```

- **Sem** `origin`, `reviewStatus`, `viewMode`, e-mail ou identificadores de conta.
- **Cabeçalhos:** `versionType`, `schemaVersion`, `language`, `completedAtUtc`, `owner`, `profile` e `publishedAtUtc` vão **dentro** da cifra. São os únicos usados pela página. Os do servidor são ignorados no modo E2EE.
- **Perfil:** o navegador monta o perfil a partir do perfil já carregado da API de perfil, com os mesmos campos de `SharedProfilePublicDto` (`backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs:191-197`): `displayName`, `painTolerance`, `relationshipTypes`, `locations`, `interestCategories` e `capturedAtUtc`. Sem papéis, experiências, e-mail ou IDs de conta.
- **Limite:** "Zero-PII" não é exato. `displayName` e textos livres (`customText`) podem identificar a pessoa.
- **`owner`:** vai com `displayName`, ou com o login se não houver nome (mesma regra de `SVC:1500-1528`). Nunca e-mail. Na rota pública, o campo sai vazio, e a API não chama `ResolvePublicOwnerNameAsync`.
- **Padrão `IncludeProfileInShareByDefault`** (`SVC:1460-1467`): passa a ser resolvido no navegador.
- **`IncludeProfile`:** continua na linha só como booleano declarado pelo cliente, para a tela do dono.
- **`allowPartnerExport`:** continua público na linha e também vai dentro da cifra. Valor efetivo = público **e** interno (o mais restritivo). Liberar de novo exige republicar. Não é controle de segurança forte em nenhum dos modos.
- **`expiresAtUtc`:** público, aplicado pelo servidor, não autenticado.
- **Perfil alterado depois:** não atualiza o link. Só a republicação.

### 4.7. Estados do link

| Estado | Significado |
|---|---|
| Nenhum | Não há link |
| Comum ativo | Link sem cifra, como hoje |
| E2EE atualizado | Cópia publicada igual ao checklist salvo |
| E2EE desatualizado | Checklist foi salvo depois da publicação (`E2eeChecklistVersion != Version`) |
| E2EE sem chave neste aparelho | Visão local: o dono usa outro aparelho ou perdeu a chave |
| Expirado | `404` para o visitante |
| Indisponível por checklist incompleto | Linha existe, mas a leitura responde `404` |
| Excluído | Revogado ou removido |

Não há estado "E2EE sem payload". O servidor nunca cria o link antes do envelope.

### 4.8. Sequências: criar, abrir, atualizar e revogar

**Criar** (publicação com um passo, ver 4.9):
1. Se já houver link, confirmar a substituição com aviso explícito.
2. Exigir checklist salvo, sem alteração pendente e completo.
3. Gerar a chave `K` e o `cid`.
4. Montar o payload (seção 4.6).
5. Cifrar com `rev = 1` e IV novo.
6. Checar o tamanho do envelope (até 512 KB) antes de enviar.
7. Enviar a criação (`POST`, contrato no plano de backend).
8. Em sucesso, guardar a chave no aparelho (seção 4.11) e mostrar o link completo.
9. Em falha, descartar `K`. O link anterior continua como estava.

**Abrir** (visitante):
1. Capturar `#k=` e removê-lo da barra (seção 4.12).
2. Chamar a leitura pública (`GET`).
3. Se `e2eeVersion` for 0, seguir o fluxo atual.
4. Sem chave: mostrar a tela "chave ausente".
5. Validar o formato do envelope.
6. Decifrar. Falha vira "não foi possível abrir com este endereço".
7. Validar o payload (seção 4.14).
8. Carregar o catálogo do `versionType` **de dentro da cifra**, não o que o servidor informa.
9. Aplicar `parseForSchema` (seção 4.14).
10. Exibir, com a data de publicação.

**Atualizar** (republicar no mesmo link):
1. Recuperar a chave e o `cid` do aparelho.
2. Salvar pendências do checklist.
3. Montar e cifrar com `rev + 1` e IV novo.
4. Enviar a republicação (`PUT`, mesmo link, mesmo `cid`).
5. Em `409`, recarregar o estado e oferecer repetir.

**Revogar:** enviar `DELETE`. Apagar a chave local só depois do sucesso.

### 4.9. Um passo ou dois

| | Dois passos (`POST` cria o token, `PUT` envia a cifra) | Um passo com `cid` gerado no navegador |
|---|---|---|
| Estado intermediário | Link ativo sem payload. Com a regra atual, a leitura pública entregaria texto claro | Não existe |
| Falha no segundo passo | Link antigo já destruído e novo incompleto | Nada muda. O link antigo segue |
| Abas concorrentes | Cifra pode ir para um token já trocado | Conflito `409` por token e revisão |
| Idempotência | Repetir o `POST` devolve o link atual, sem sinal de "pendente" | Repetir a criação gera outro token. O último vence. Atualização protegida por revisão |
| Limite do plano free (1 link) | Consome o único link antes do conteúdo | Uma gravação só substitui |
| Vínculo criptográfico | Ao token | Ao `cid` |

**Recomendação (D5): um passo.** O vínculo ao token agrega pouco, porque cada link tem chave aleatória própria. Um envelope trocado entre links já falha. O servidor continua gerando o token. A versão anterior do levantamento recomendava dois passos; a mudança está registrada no histórico.

Se o PO mantiver dois passos, é obrigatório: coluna de modo marcada já no `POST`, leitura pública com `404` enquanto não houver payload, e link antigo preservado até o envio da cifra. Isso exige segunda linha ou colunas "pendentes".

**Observação:** o limite de links é hoje 1 para todos (`backend/Core/KinkConsentManager.Core/Service/Services/ChecklistSharePlanLimitService.cs:27-32`). Revogar e criar são gravações separadas, sem transação (`SVC:1141-1166`). A criação E2EE não deve usar esse caminho de duas gravações quando puder reaproveitar a linha.

### 4.10. Conversão entre comum e E2EE (D26)

**Recomendação: token novo nos dois sentidos.**
- **Comum para E2EE:** o conteúdo já esteve acessível naquele endereço, e cópias já obtidas não voltam. Token novo garante que o endereço E2EE nunca serviu texto claro.
- **E2EE para comum:** manter o token faria quem tem só o endereço, sem chave, passar a ler. Token novo é obrigatório, com confirmação explícita: "o servidor voltará a montar o conteúdo".
- **Nos dois casos:** invalidar o cache do token anterior, limpar as colunas do outro modo e apagar a chave local.

### 4.11. Chave do dono no aparelho (D4)

A tela de exportação mostra o endereço de forma permanente, com copiar e compartilhar (`frontend/src/app/features/export/pages/export-page/export-page.component.ts:177-186, 498-546`). Se a chave não for guardada, o dono não consegue mostrar o link de novo nem atualizá-lo sem gerar outro.

| Opção | Mostrar o link de novo | Atualizar | Risco |
|---|---|---|---|
| A. Não guardar | Não | Não (exige link novo) | Nada em repouso |
| B. `CryptoKey` não extraível em IndexedDB | **Não** | Sim | XSS usa a chave, mas não a exporta |
| C. Valor da chave cifrado com chave de aparelho não extraível | Sim | Sim | XSS na origem consegue recuperar. Protege só a leitura direta do armazenamento |

**Recomendação: C**, porque o mesmo navegador logado já acessa o checklist inteiro pela conta, e a chave roubada acrescenta pouco. Decisão do PO, com aviso ao dono.

**Regras para qualquer opção que guarde:**
- Repositório novo sobre `StorageService` (IndexedDB), com prefixo `kcm_share_key_`, indexado por conta e token. Componente não acessa o armazenamento direto.
- Chave de aparelho **própria**. A do rascunho é apagada no logout (`checklist-autosave.service.ts:413`), e o `IndexedDbCryptoKeyStore` tem identificador único fixo (`frontend/src/app/core/services/crypto-key-store.service.ts:7`).
- **Outro aparelho:** sem chave. Mostrar "Este aparelho não tem a chave deste link". Permitir substituir ou excluir. Desabilitar copiar, atualizar e pré-visualizar.
- **Apagar a chave:** ao revogar, substituir, usar "Iniciar novo" com substituição, excluir o checklist, fazer logout e excluir a conta. `handleLogoutCleanup` (`checklist-autosave.service.ts:404-417`) cobre logout, exclusão (`delete-account-panel.component.ts:170`), troca de senha e desvínculo de conta. **Consequência a avisar:** trocar a senha ou desvincular uma conta também apaga a chave local. Os dois fluxos chamam `clearSessionCaches` (`change-password-panel.component.ts:113` e `linked-accounts-panel.component.ts:342`), que executa `handleLogoutCleanup`.
- **Expiração silenciosa da sessão** não chama essa limpeza. Por isso a chave é escopada por conta, e a purga acontece em `claimChecklistData` (`checklist-autosave.service.ts:423-435`).
- **Exclusão de conta (`R-GOV-ACCOUNT-DELETION`):** o servidor já cobre pela cascata (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRepository.cs:323-364`). Acrescentar asserção nos testes desse repositório e um teste no `DeleteAccountPanelComponent`.

### 4.12. Fragmento `#k=`: vetores e regra

| Vetor | Situação |
|---|---|
| Requisição HTTP e `Referer` | O fragmento não é enviado. A página usa `no-referrer` (`shared-checklist-page.component.ts:515`) |
| Histórico, favoritos, sincronização do navegador, extensões | Recebem o endereço inicial. `replaceState` reduz, mas não garante apagar |
| Telemetria de navegação | Já corta `?` e `#` (`telemetry.service.ts:208-210`) |
| Telemetria, outros campos | Coleta automática de exceções e campos do SDK pode ler a URL. A confirmar no SDK. Adicionar limpeza de `#` no `addTelemetryInitializer` (`telemetry.service.ts:174-179`) |
| `returnUrl` | **Defeito** (seção 11): ver item 4 da seção 11 |
| Área de transferência e aplicativos de mensagem | Contêm o link inteiro. A prévia do servidor do mensageiro busca sem fragmento, mas o provedor tem o texto |
| Recarregar depois de remover da barra | Perde a chave se não houver cópia na aba |
| Troca de idioma | Não recria o componente. A chave em memória permanece |
| Scripts de recuperação | Preservam o fragmento (`boot.helper.ts:24`, `boot-watchdog.v1.js:53-57`) |
| Mesma aba, colar o link corrigido | Mudar só o fragmento não recarrega. É preciso observar `route.fragment` |

**Regra (RN-E2E-12):** na rota `/checklist/shared/:token`, ler `#k=` antes do `bootstrapApplication` (antes da telemetria e do roteador). Validar o formato. Guardar em memória e em `sessionStorage` por token, só na aba, pelo serviço de armazenamento. Remover da barra com `history.replaceState`. Nunca colocar a chave em query string, rota, `returnUrl`, log, evento ou armazenamento que sobreviva ao fechamento da aba (`localStorage`, IndexedDB, cookie). Observar mudança de fragmento. Apagar a entrada quando a decifragem falhar. Nenhum script de terceiros nessa rota.

A alternativa, manter o fragmento na barra, é mais simples e permite favoritar, mas expõe a chave em capturas de tela e no compartilhamento de tela (D13).

### 4.13. Comportamentos

| Situação | Regra proposta | Base atual |
|---|---|---|
| Checklist salvo depois do link | O link mostra a cópia publicada. O dono vê "cópia desatualizada" | Hoje o link é ao vivo |
| Checklist salvo incompleto | Link indisponível (`404`) até completar. A cópia antiga permanece guardada | `SVC:1376-1384` |
| Checklist esvaziado | Link excluído junto com a cifra | `SVC:561-564` |
| "Iniciar novo" com substituição | Links excluídos. Chave local apagada | `SVC:690-699` |
| Migração para a Completa | Fica `404` enquanto incompleto. Ao completar, volta a cópia **antiga** (da Mínima, lida de dentro da cifra) até republicar | `SVC:854-863` |
| Expiração | Servidor responde `404`. A cifra fica no banco até ser reaproveitada ou excluída (D15) | `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:114-121` |
| Revogação | Remove a linha, inclusive a cifra, e invalida o cache. Não remove link já expirado | `UserKinkChecklistShareRepository.cs:159-178` |
| Exportação na página pública | Mesmos exportadores. Obedece ao valor efetivo. Layouts inalterados (`R-GOV-CLASSIC-LAYOUT` sem impacto) | `shared-checklist-page.component.ts:317-447` |
| Site antigo abre link E2EE | Tela de erro, desde que a leitura responda `answersJson = null` | `shared-checklist-api.service.ts:46-47` |
| Site antigo do dono | Mostra o link sem `#k=`. O visitante vê "chave ausente". Alterações de modo pelo `POST` antigo são recusadas com `409` | Trava nova (seção 4.16) |
| Deploy simultâneo | Site novo com API antiga: a rota nova falha. **Nunca** cair para link comum. Publicar a API antes e confirmar. Migration antes da API | `docs/ARCHITECTURE.md` (seção de deploy) |
| Rollback do site | Links E2EE mostram erro. Links comuns funcionam | |
| Rollback da API | **Expõe texto claro** pelo token. Ver D14 | `SVC:1395-1427` |

### 4.14. Conteúdo hostil e catálogo flexível

O servidor não valida o conteúdo cifrado. Quem cria o link pode colocar qualquer coisa dentro. A página deve:
1. Recusar envelope acima do limite antes de decodificar, e exigir campos e tipos exatos.
2. Usar `try/catch` em decifragem e em `JSON.parse`. Exigir `payloadVersion == 1`. Versão maior vira "atualize a página".
3. Validar `versionType` em `{0, 1}`, idioma na lista dos três e datas válidas.
4. Passar `answers` por `parseForSchema` (`frontend/src/app/core/services/checklist-answers-payload.service.ts:144-152`), que descarta pergunta e opção inexistentes. Verificar em teste se `sanitizeResponseFields` rejeita escala fora de faixa, tipo errado e texto acima do limite. Endurecer se não rejeitar.
5. Validar o perfil por lista de enumeradores, limite de itens e de texto. Hoje o perfil vem confiável do servidor. No E2EE, não.
6. Exibir só por interpolação do Angular. Nenhum `innerHTML` foi encontrado em `shared/components`.
7. **CSV:** a função `escapeCsvCell` não neutraliza células iniciadas por `=`, `+`, `-` e `@` (seção 11, item 3). Corrigir junto.

**Catálogo flexível:** pergunta removida some na leitura. Pergunta nova aparece sem resposta. O link E2EE nunca é regravado pelo servidor nem pelos jobs de conversão, e o payload carrega a própria versão de formato. Por isso, a mudança de catálogo não quebra o envelope antigo. Mas um visitante com site antigo descarta a pergunta nova sem aviso. Por isso, ao incluir perguntas, publicar a API antes do site (seção 5.3).

`R-GOV-SCHEMA`: sem mudança de catálogo. O payload tem versão própria.

### 4.15. Tamanho (estimativa, não medida)

Cada resposta na v3 usa cerca de 200 bytes (UIDs no formato `question_<guid>`, repetidos na chave e no campo). Para a Completa, com 185 perguntas:

| Cenário | JSON | Envelope (base64, +34%) |
|---|---|---|
| Típico | 40 a 50 KB | 55 a 70 KB |
| Pesado (opções e textos longos) | até cerca de 120 KB | até cerca de 160 KB |

- O teto de 512 KB do envelope é cerca de três vezes o pior caso estimado.
- O corpo da API é limitado a 1 MB (`backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs:37`). O `client_max_body_size 2m` do nginx é outro limite.
- O navegador deve checar o tamanho antes de enviar.
- O limite atual de `AnswersJson` é o mesmo 524.288 bytes (`UpsertUserKinkChecklistRequestValidator.cs:22`). Um JSON no teto não caberia cifrado em base64.
- **Sem compressão na v1:** o ganho é pouco relevante nesse tamanho, e exigiria teto na descompressão contra conteúdo malicioso. Reservar para uma versão 2 do envelope.
- **Banco:** dezenas de KB por link, um link por conta. **Cache:** o mesmo por link acessado durante 5 minutos. Sem problema. Recomenda-se coluna `text`, não `jsonb`, porque o conteúdo é opaco.

### 4.16. Contrato de API (resumo)

O contrato completo, com campos, DTOs e colunas, fica no plano de backend. Aqui está o resumo.

- **Criar link E2EE (um passo):** rota nova do dono, com bearer. Recebe o envelope, a versão esperada do checklist, os dois booleanos de perfil e de exportação, e a expiração opcional. Exige `rev = 1`. Responde com o link no formato de `ChecklistShareDto`.
- **Republicar no mesmo link:** rota nova do dono, com bearer. Recebe o token do link, o envelope, a versão esperada do checklist e os booleanos. Exige `rev` igual à revisão gravada mais 1. Não altera expiração (continua no `PATCH`).
- **Alterações em rotas existentes:**
  - `POST /current/share` ganha o campo opcional `replaceEncrypted`. Sobre link E2EE ativo, `regenerate` ou `includeProfile` responde `409`. Voltar ao comum exige `replaceEncrypted: true` junto de `regenerate: true`.
  - `PATCH` e `DELETE /current/share` não mudam de contrato. O `PATCH` passa a invalidar o cache.
  - `GET /current` ganha os campos de estado E2EE (versão, revisão, data de atualização e "desatualizada").
  - Leitura pública (`GET /api/v1/shared-checklists/{token}`, anônima, limite de 30 por 60 segundos, `backend/APIs/KinkConsentManager.API/appsettings.json:110-113`). No modo E2EE, devolve `e2eeVersion: 1`, `e2eePayload`, `answersJson: null`, `profile: null`, `owner: ""`, `allowPartnerExport` e `expiresAtUtc`. `schemaVersion`, `versionType` e `language` continuam presentes, mas a página não os usa. `Cache-Control: no-store` continua.

**Matriz de erros das rotas de publicação:**

| HTTP | Quando |
|---|---|
| 400 | JSON ou tipo do corpo inválido |
| 401 | Sem sessão |
| 404 | Checklist não existe. Na republicação, o link ativo não existe ou o token é outro |
| 409 | Versão do checklist diferente; revisão diferente; modo diferente (republicação sobre link comum); limite do plano |
| 413 | Corpo acima de 1 MB |
| 422 | Envelope inválido ou acima de 512 KB; checklist incompleto; opções inválidas |
| 429 | Limite global da API |
| 500 | Falha inesperada |

**Matriz de estados para o dono e o visitante:**

| Situação | O que a pessoa vê | Ação |
|---|---|---|
| Visitante sem `#k=` | "Falta parte do endereço" | Pedir o link completo |
| Chave malformada, errada ou envelope adulterado | "Não foi possível abrir com este endereço" (sem distinguir) | Pedir o link de novo |
| `v` ou `payloadVersion` desconhecido | "Atualize a página" | Recarregar |
| Navegador sem `crypto.subtle` | "Este navegador não consegue abrir este link" | Usar navegador atualizado em HTTPS |
| Leitura responde `404` | Link indisponível (como hoje) | |
| `429` ou `5xx` | Erro com "tentar de novo" (como hoje) | |
| Dono: `409` de revisão ou versão | "Mudou em outra aba" | Recarregar |
| Dono: `422` por tamanho | "Conteúdo grande demais para este link" | Usar link comum |
| Dono: falha na publicação | "O link anterior não mudou" | Tentar de novo |
| Dono: chave não guardada | Aviso antes de sair: copie agora | |

### 4.17. Regras de negócio (E2EE)

| ID | Regra |
|---|---|
| RN-E2E-01 | O link com chave é opcional, por link (D1). Links existentes continuam `E2eeVersion = 0`, sem mudança |
| RN-E2E-02 | A chave tem 256 bits, é gerada no navegador e nunca é enviada ao servidor |
| RN-E2E-03 | Cada cifragem usa IV novo. Token novo implica chave e `cid` novos |
| RN-E2E-04 | Só se publica checklist salvo, sem alteração pendente, completo (validado no servidor) e na versão informada |
| RN-E2E-05 | O servidor valida só a forma do envelope. Não garante que o conteúdo seja o checklist salvo |
| RN-E2E-06 | No modo E2EE, a leitura pública não devolve respostas, perfil nem nome, e o servidor não grava snapshot de perfil |
| RN-E2E-07 | Trocar de modo gera token novo, sempre por ação explícita. Republicar ou criar sobre o modo errado responde `409` |
| RN-E2E-08 | Toda rotina que reaproveita ou regrava a linha zera as colunas E2EE |
| RN-E2E-09 | A cópia é um retrato. Alterações no checklist não chegam ao link sem republicação. O dono vê o aviso de desatualizada |
| RN-E2E-10 | Sem a chave no aparelho, o dono só pode substituir ou excluir o link |
| RN-E2E-11 | Publicação com revisão diferente da esperada é recusada (`409`) |
| RN-E2E-12 | Regra do fragmento (seção 4.12) |
| RN-E2E-13 | Exportação permitida = permissão pública **e** permissão de dentro da cifra |
| RN-E2E-14 | O conteúdo decifrado é tratado como não confiável (seção 4.14) |
| RN-E2E-15 | Expiração, revogação, checklist incompleto, esvaziado ou excluído valem como no link comum, com o mesmo `404` uniforme |
| RN-E2E-16 | A chave local é apagada em todos os eventos da seção 4.11 |
| RN-E2E-17 | Logs e telemetria nunca registram chave, envelope nem token completo. Só o prefixo de 8 caracteres |
| RN-E2E-18 | Nenhum texto promete leitura impossível pelo servidor |

### 4.18. Pendências de verificação

- Campos de URL que o Application Insights coleta automaticamente (seção 4.12).
- Rigor de `sanitizeResponseFields` com entrada hostil (seção 4.14).
- Hospedagem de produção do site: há dois fluxos de publicação em `.github/workflows/`. Se for Static Web Apps, a CSP não existe e precisa ser criada.
- Tamanho real do payload da Completa, medido, não estimado.
- Cache em memória com mais de uma instância (`SharedChecklistCacheService.cs:47-49`).

---

## 5. Separação, ordem de entrega e reuso

### 5.1. Escopo inicial e reuso futuro

| Componente | Nesta feature | Reuso futuro, sem reescrever o núcleo |
|---|---|---|
| `core/crypto/e2ee/` (`KCM-E2EE-1`) | Compartilhamento por link (`purpose: checklist-share`) | Contratos, notas privadas, backup com senha (`kdf`), sync E2EE |
| Serviço de privacidade de tela | Página compartilhada e prévia | Preenchimento, perfil, exportação, wrapper nativo futuro |
| Véu e marca d'água | Página compartilhada, quando bloqueada | Qualquer tela sensível do app |
| Validação do envelope no backend | Validação estrutural no link | Qualquer endpoint futuro que guarde envelopes opacos |

### 5.2. Ordem de entrega das duas frentes

**Tela:** T0 (prova em aparelho) → T1 (núcleo) → T2 (interface do véu) → T3 (integração) → T4 (marca d'água) → T5 (ajuda, docs e QA).

**E2EE:** E0 (decisões) → E1 (contratos e banco) → E2 (domínio, API e cache) → E3 (núcleo do front) → E4 (leitura) → E5 (escrita) → E6 (fechamento).

**Regras de ordem:**
- A T0 pode correr em paralelo com E1 e E2, porque é um protótipo fora do código final.
- **Tela primeiro (D25).** As duas frentes tocam na página compartilhada (`shared-checklist-page`). As mudanças dessa página não devem acontecer ao mesmo tempo nas duas frentes. Onda de risco: T3, T4 e E4.
- E4 (leitura) entra no ar antes de E5 (escrita). Assim, o visitante já sabe abrir o link antes de existir link novo.
- Cada onda passa pelos comandos oficiais do `CLAUDE.md` no escopo alterado. A suíte completa só no fechamento de cada frente.

### 5.3. Publicação

- **Tela:** só frontend. Sem migration e sem mudança de backend.
- **E2EE:** migration (`AddShareE2eePayload`) → API → confirmação → site. A migration é aplicada com `dotnet ef database update` só quando o PO pedir. `Down` não é executado em produção.
- **Perguntas novas no catálogo:** a API vai ao ar antes do site. Se o site for publicado antes da API com uma pergunta nova, a API descarta a resposta sem avisar a pessoa. Ver "Inclusão e remoção de perguntas" em `docs/ARCHITECTURE.md`. No link E2EE, a API não lê o conteúdo, então o risco é só o site antigo do visitante descartar a pergunta nova (seção 4.14).
- **Rollback:** do site, links E2EE mostram erro e links comuns funcionam. Da API, expõe texto claro pelo token. Ver D14.

### 5.4. O que o sync E2EE completo exigiria

Fica fora desta entrega. Para o sync E2EE do checklist do usuário:

**Exigiria:**
- Chave do usuário derivada de um segredo que o servidor não recebe, inclusive para contas que entram só por login externo.
- Distribuição da chave entre aparelhos.
- Código de recuperação.
- Migração dos dados `KCM1`.

**Quebraria:**
- Recuperação de senha. Sem o código de recuperação, os dados são perdidos.
- Validação e completude no servidor (`SVC:848-852`).
- Pré-preenchimento pelo perfil (`SVC:1718-1729`).
- Mescla para o app antigo.
- Modo salvo na conta.
- Jobs de conversão.
- Link comum montado pelo servidor.

---

## 6. Decisões

Nenhuma decisão foi tomada. Todas estão com **Confirmado ⬜**. A coluna mostra a **recomendação**, que é o caminho que o levantamento assume até o PO responder. A numeração é a mesma nos quatro documentos da feature.

**Recomendações que mudam o padrão da v0.1:** D2 (`blur` só no toque), D4 (opção C), D5 (um passo), D8 (adaptador adiado) e D12 (ajuda com o alcance real). As decisões D13 a D26 são novas nesta versão.

### 6.1. Precisam de resposta antes de começar

A coluna "Trava" diz quais ondas param sem a resposta.

| # | Pergunta | Recomendação | Trava | Confirmado |
|---|---|---|---|:---:|
| D17 | Vale a pena, dado o ganho real? | Sim, com o alcance da seção 4.1. O ganho é contra quem tem só o token e contra a exposição da cópia publicada. Não é contra o operador | Todas as ondas (decisão de avançar) | ⬜ |
| D25 | Qual frente vai primeiro? | Tela primeiro. O backend do E2EE pode correr em paralelo, mas a página compartilhada não muda nas duas frentes ao mesmo tempo | T1 e E0 | ⬜ |
| D1 | Link E2EE é opcional por link ou obrigatório em todo link novo? | Opcional, por link | E0 e E1 (contrato e schema) | ⬜ |
| D5 | Criar em um passo com `cid` gerado no navegador ou em dois passos? | Um passo. Muda o padrão da v0.1, que era dois passos | E1 (contrato e AAD) e E2 | ⬜ |
| D14 | Como impedir que a versão antiga da API sirva texto claro no rollback? | Coluna de token separada, com falha fechada. Alternativa: proibir o rollback enquanto houver link E2EE, sem proteção técnica | E1 (migration) e E2 | ⬜ |
| D26 | Converter um link comum em link com chave (ou o contrário) gera endereço novo? | Sim, nos dois sentidos, com confirmação ao voltar para o comum (seção 4.10) | E1 (contrato) e E2 | ⬜ |
| D18 | Aceitar que o link E2EE é um retrato que o dono precisa republicar? | Sim. Republicação automática ao salvar fica fora da v1 | E5 (fluxo de publicação) e E4 (textos) | ⬜ |
| D4 | Guardar a chave do dono no aparelho? | Opção C: chave cifrada com chave de aparelho não extraível, com aviso | E5 (repositório de chaves) | ⬜ |
| D2 | Em quais aparelhos o `blur` liga o véu? | Só em aparelho de toque, igual no navegador e no PWA | T1 | ⬜ |
| D20 | A preferência de tela nasce ligada ou desligada? | Desligada | T1 | ⬜ |
| D19 | O véu volta sozinho ou só com toque? | Sozinho, com o botão "Mostrar conteúdo" como reserva | T2 | ⬜ |
| D21 | Link com exportação bloqueada força o véu no visitante? | Sim. O visitante não desliga | T3 | ⬜ |
| D22 | Onde fica o controle da preferência? | No preenchimento e no perfil. Visitante sem conta usa o do preenchimento. Quem abre link permitido não vê controle novo nesta entrega | T3 | ⬜ |
| D3 | Quando aparece a marca d'água? | Quando a exportação estiver bloqueada. Sem opção nova e sem token | T4 | ⬜ |
| D24 | Entregar o véu se a T0 reprovar a miniatura? | Sim, anunciado só como "ocultar ao sair do app ou da aba", sem citar miniatura | Textos da T2 e T5. Decidir com o resultado da T0 | ⬜ |

### 6.2. Podem seguir a recomendação

| # | Assunto | Recomendação | Confirmado |
|---|---|---|:---:|
| D6 | Escopo inicial do E2EE | Só o compartilhamento por link. Núcleo genérico em `core/crypto/e2ee/` | ⬜ |
| D7 | Derivação por senha (`PBKDF2`) | Fora. Campo `kdf` reservado e nulo na v1 | ⬜ |
| D8 | App nativo e adaptador `IScreenProtectionAdapter` | Não criar agora. Registrar como extensão futura (seção 3.11) | ⬜ |
| D9 | Planos | Todos os planos podem usar E2EE e véu | ⬜ |
| D10 | Idiomas | `pt-BR`, `en-US` e `es-ES` | ⬜ |
| D11 | Limite do envelope | 512 KB, sem compressão na v1 | ⬜ |
| D12 | Termos, Política e Ajuda | Atualizar a ajuda com o alcance da seção 4.1. Avaliar a Política antes de liberar para todos os usuários | ⬜ |
| D13 | Remover `#k=` da barra de endereço? | Remover com `replaceState` e manter a chave em `sessionStorage`, só na aba (seção 4.12). Alternativa: só em memória, e recarregar a página exige abrir o link completo de novo | ⬜ |
| D15 | Cifra de link expirado | Manter até a linha ser reaproveitada ou excluída. Purga é outra demanda | ⬜ |
| D16 | Nome na interface | "Link com chave", sem "Zero-Knowledge" nem "o servidor não lê" | ⬜ |
| D23 | Logout apaga a preferência de tela? | Sim. Efeito: a proteção volta a desligada depois do logout e também da troca de senha e do desvínculo de conta, que usam a mesma limpeza (seção 4.11) | ⬜ |

---

## 7. Critérios de aceite

Os critérios CA-TELA-01 a 12 substituem os CA-01 a CA-04 da v0.1. CA-01 (detecção de PWA) sai, porque a detecção não é usada. CA-04 (adaptador) sai, salvo se D8 mudar.

### 7.1. Tela

| ID | Critério | Teste ou onda |
|---|---|---|
| CA-TELA-01 | Com o véu armado, `hidden` e `pagehide` ocultam todo o conteúdo, inclusive overlays na top layer | T2 (teste de classe e CSS) e roteiro 2 (seção 3.12) |
| CA-TELA-02 | No toque, `blur` oculta. No desktop, não oculta. Iframe ativo não oculta | T1 (`matchMedia` simulado) e roteiro 4 |
| CA-TELA-03 | O conteúdo volta por `visible`, `focus`, `pageshow` ou botão, com foco e rolagem preservados. Não há véu preso | T2 e roteiro 1 |
| CA-TELA-04 | Velado, nada é alcançável por teclado nem por leitor de tela, e a leitura em voz para | T2 e roteiro 3 |
| CA-TELA-05 | Entrada e saída sem animação | T2 (CSS) |
| CA-TELA-06 | Impressão e PNG saem corretos mesmo com o véu ativo | T3 e roteiro 5 |
| CA-TELA-07 | Link bloqueado liga véu e marca d'água. Link permitido segue a preferência | T3 |
| CA-TELA-08 | A marca d'água não tem dado pessoal nem token, é `aria-hidden`, não captura toque e some em alto contraste | T4 |
| CA-TELA-09 | A preferência usa o repositório central e é removida no logout e na exclusão | T1 e T3 |
| CA-TELA-10 | Textos nos 3 idiomas, sem promessa de bloqueio. "Miniatura" só com a T0 aprovada | T5 (`check:i18n`) e T0 |
| CA-TELA-11 | Item velado não é marcado como visto | T3 |
| CA-TELA-12 | Fora das telas protegidas, nada muda | T3 e suíte completa na T5 |

### 7.2. E2EE

| ID | Critério | Teste ou onda |
|---|---|---|
| CA-05 | Ida e volta com AES-256-GCM. Alterar `purpose`, `cid`, `rev`, `iv`, `ct` ou a chave faz a decifragem falhar | E3 (Jest) |
| CA-06 | O fragmento é lido, removido e nunca aparece em telemetria, `returnUrl`, query string ou log | E3 |
| CA-07 | Nenhuma requisição contém a chave | E5 |
| CA-08 | Envelope inválido ou acima de 512 KB: `422`. Corpo acima de 1 MB: `413`. Revisão divergente: `409` | E1 e E2 (NUnit) |
| CA-09 | A leitura pública e a entrada de cache de um link E2EE não têm respostas, perfil, nome nem snapshot de perfil legível pelo servidor | E2 (NUnit de cache e leitura) |
| CA-10 | Link válido renderiza. Cada falha mostra o estado da matriz (seção 4.16) | E4 (Jest) |
| CA-11 | Links comuns sem regressão | E4 e E6 |
| CA-12 | Nas requisições, logs e eventos do link E2EE não aparecem chave, texto claro nem envelope | E5 e E3 |
| CA-13 | Migration mantém links existentes em `E2eeVersion = 0` | E1 (teste de migration) |
| CA-14 | Textos nos 3 idiomas, sem afirmar que o servidor não consegue ler as respostas | E6 (`check:i18n`) |
| CA-15 | Falha na publicação deixa o link anterior intacto | E5 |
| CA-16 | Trocar de modo gera token novo. O anterior responde `404` | E2 |
| CA-17 | `POST` comum não converte nem republica link E2EE sem confirmação explícita | E2 |
| CA-18 | Logout e exclusão de conta apagam todas as chaves locais | E5 |
| CA-19 | Link E2EE vencido responde `404`, também com cache | E2 |
| CA-20 | Depois de migrar para a Completa, a cópia antiga abre com o catálogo da edição gravada dentro dela | E4 |
| CA-21 | Payload com perguntas inexistentes, tipos errados ou texto excessivo não quebra a página nem injeta conteúdo nas exportações | E4 |
| CA-22 | A versão anterior da API não entrega conteúdo de link E2EE (se D14 for "coluna separada") | E2 |

---

## 8. Textos, idiomas e documentos institucionais

### 8.1. Regras gerais

- Usar sempre "quem abrir o link" em português, "quien abra el enlace" em espanhol e "whoever opens the link" em inglês. Nunca "parceiro" genérico nem "socio" em espanhol.
- Textos visíveis, `aria-label` e `title` só em i18n, com paridade nos três idiomas.
- Deixar explícito, em todo texto de proteção de tela, que o recurso oculta o conteúdo ao sair do app ou da aba, e que não impede captura de tela nem fotos.
- Deixar explícito, em todo texto de E2EE, que a chave deste link não é enviada ao servidor e que perder o link completo impede abrir a cópia protegida.
- Os detalhes das chaves de API e dos componentes ficam nos planos.

### 8.2. Proibidos e permitidos

**Proibidos, em qualquer idioma:**
- "bloqueia capturas", "impede prints", "à prova de captura", "tela protegida contra gravação", "ninguém consegue copiar";
- "esconde a miniatura", salvo aprovação pela T0;
- "o servidor não lê", "o servidor não consegue ler suas respostas", "Zero-Knowledge", "ponta a ponta" como promessa.

**Permitidos:**
- "ocultar o conteúdo ao sair do app ou da aba";
- "dificulta a exposição acidental";
- "não impede capturas de tela nem fotos";
- "a chave deste link não é enviada ao servidor";
- "Link com chave (cópia cifrada no seu navegador)";
- "perder o link completo impede abrir a cópia protegida".

### 8.3. Textos da proteção de tela e onde ficam

| Arquivo e chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `common` `screenShieldTitle` | Conteúdo oculto | Content hidden | Contenido oculto |
| `common` `screenShieldMessage` | O conteúdo foi ocultado quando você saiu desta tela. | The content was hidden when you left this screen. | El contenido se ocultó al salir de esta pantalla. |
| `common` `screenShieldRevealButton` | Mostrar conteúdo | Show content | Mostrar contenido |
| `common` `screenPrivacyToggleLabel` | Ocultar o conteúdo ao sair do app ou da aba | Hide content when leaving the app or tab | Ocultar el contenido al salir de la app o pestaña |
| `common` `screenPrivacyToggleHint` | Ajuda contra olhares acidentais. Não impede capturas de tela nem fotos. | Helps against accidental glances. It does not stop screenshots or photos. | Ayuda contra miradas accidentales. No impide capturas de pantalla ni fotos. |
| `pages/checklist/shared` `sharedWatermarkLabel` | Somente leitura | Read only | Solo lectura |
| `pages/checklist/shared` `sharedWatermarkOpenedAt` | Aberto em {{date}} | Opened on {{date}} | Abierto el {{date}} |
| `pages/export` `shareExportBlockedScreenHint` | Com o bloqueio, a página também mostra uma marca d'água e tenta ocultar o conteúdo em segundo plano. Não impede capturas de tela. | When blocked, the page also shows a watermark and tries to hide content in the background. It does not stop screenshots. | Con el bloqueo, la página también muestra una marca de agua e intenta ocultar el contenido en segundo plano. No impide capturas de pantalla. |

- Os arquivos ficam em `frontend/src/assets/i18n/` (`common`, `pages/checklist/shared`, `pages/export`). Os nomes exatos das chaves e a estrutura seguem o padrão do projeto.
- `helpSecShareBody` (em `pages/info/help`) ganha a frase de `shareExportBlockedScreenHint`, nos três idiomas.
- O selo de link E2EE usa o rótulo da seção 4.1, nos três idiomas. Os estados de erro da seção 4.16 também ficam em i18n.

---

## 9. Privacidade, telemetria e governança

### 9.1. Telemetria

- Nenhum evento registra ocultação, retorno ou tecla (RN-TELA-18).
- Logs e telemetria nunca registram chave, envelope, token completo nem texto claro. Só o prefixo de 8 caracteres do token (RN-E2E-17).
- O page view já corta `?` e `#` (`frontend/src/app/core/services/telemetry.service.ts:208-210`).
- O SDK coleta exceções e dependências automaticamente, e isso pode incluir a URL. A confirmar no SDK. Adicionar limpeza de `#` no `addTelemetryInitializer` (`telemetry.service.ts:174-179`) para todo item.

### 9.2. Dados pessoais

- A marca d'água não tem dado pessoal nem token (RN-TELA-14).
- A cópia E2EE contém o perfil do dono, com `displayName` e textos livres. Esses campos podem identificar a pessoa. A cópia não é anônima.
- O envelope não contém e-mail nem identificadores de conta (seção 4.6).

### 9.3. Exclusão de conta e logout (`R-GOV-ACCOUNT-DELETION`)

- As colunas novas ficam em `kink_consent.UserKinkChecklistShares`, removidas em cascata na exclusão da conta.
- A preferência de tela (`clearScreenPrivacy`) e as chaves locais de link E2EE são apagadas no logout (`handleLogoutCleanup`) e na exclusão (`DeleteAccountPanelComponent.onConfirmDelete`).
- Testes: asserção em `UserKinkRepositoryTests` e teste no `DeleteAccountPanelComponent`.

### 9.4. Governança

- `R-GOV-GUIDELINES`: componentes no padrão 4+1, com `OnPush` e sem template inline. O véu e a marca d'água são dumb.
- `R-GOV-CLASSIC-LAYOUT`: PDF, CSV, XLSX e PNG não mudam. A marca d'água é só camada de tela.
- `R-GOV-SCHEMA`: sem mudança de catálogo. O payload tem versão própria.
- Armazenamento só por adapters: repositório sobre `StorageService` para as chaves, e repositório central para a preferência.

---

## 10. Fora de escopo

- App nativo, empacotamento (Capacitor, React Native, Flutter, Android ou iOS) e `FLAG_SECURE`.
- Detecção de captura ou gravação por API nativa.
- `PrintScreen`, `Ctrl+Shift+S` e outros atalhos além de `Ctrl/Cmd+P`.
- Service worker.
- Marca d'água em arquivos exportados (PDF, PNG, CSV, XLSX), e nas telas do próprio usuário.
- Resistência a DevTools ou a remoção da marca d'água.
- Notificar o dono quando alguém abrir ou tirar captura do link.
- Sync E2EE completo do checklist do usuário (seção 5.4).
- Fluxo de senha com `PBKDF2` e UI de senha. Só o campo `kdf` reservado.
- Compressão do envelope (fica para uma versão 2).
- Purga da cifra de link expirado (D15).
- Republicação automática ao salvar (D18).
- Alterar a criptografia em repouso atual (`KCM1`) dos checklists comuns.

---

## 11. Defeitos já existentes encontrados na análise

Estes defeitos existem hoje, com ou sem a feature. Devem ser corrigidos na onda indicada, e não são parte do escopo novo.

**1. Link vencido servido pelo cache.** `SharedChecklistCacheEntry` não guarda `ExpiresAtUtc` (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheEntry.cs`), e as funções de cópia do cache não repõem a expiração (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:100-180`). Quando há acerto de cache, a resposta sai sem expiração, e um link vencido pode ser servido até o fim do TTL de 5 minutos (`backend/APIs/KinkConsentManager.API/appsettings.json:243`). Correção: copiar `ExpiresAtUtc` nas duas funções de cópia. Onda: E2 (cache).

**2. `PATCH` que não invalida o cache.** `UpdateShareMetadataAsync` grava a expiração (`SVC:1274`) e persiste com `UpdateAsync` (`SVC:1278`), e não chama `InvalidateAsync`. Assim, a mudança de expiração não chega ao visitante enquanto o cache estiver quente. Correção: invalidar o token depois do `UpdateAsync`. Onda: E2 (cache).

**3. CSV sem neutralizar fórmulas.** `escapeCsvCell` só põe aspas quando há vírgula, aspas ou quebra de linha (`frontend/src/app/core/workers/csv-export.processor.ts:235-240`). Não neutraliza células iniciadas por `=`, `+`, `-` ou `@`, que o Excel pode executar como fórmula. Hoje o dono controla os textos, mas o link E2EE aceita conteúdo de terceiros, por isso a correção é necessária junto. Onda: E4 (CSV).

**4. Fragmento que iria para o `returnUrl`.** O banner de sessão expirada usa `this.router.url` como `returnUrl` (`frontend/src/app/shared/components/app-status-banner/app-status-banner.component.ts:100-102`). `router.url` inclui o fragmento, e `sanitizeReturnUrl` o mantém (`frontend/src/app/core/utils/return-url.helper.ts:8-20`). Com um link E2EE, a chave `#k=` iria parar na **query string** do login, que o servidor web registra. Correção: remover o fragmento antes de montar o `returnUrl`, e testar. Onda: E3 (núcleo do front).

---

## 12. Histórico de revisões

| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 25/12/2026 | Criação da feature separada a partir dos requisitos 3, 4 e D9 de `ProtecaoCompartilhamentoExportacao` |
| 0.2 | 25/12/2026 | Revisão após análise de viabilidade. Requisito de tela reescrito como ocultação de melhor esforço, sem promessa contra captura. Overlay com `z-index` substituído por ocultação do conteúdo. E2EE com alcance honesto, criação em um passo, token novo na conversão e chave do dono em opção C. Decisões D1 a D26, com recomendações. Critérios CA-TELA-01 a 12 e CA-05 a 22. Defeitos existentes separados na seção 11. Link quebrado para `done/ProtecaoCompartilhamentoExportacao/` corrigido |
