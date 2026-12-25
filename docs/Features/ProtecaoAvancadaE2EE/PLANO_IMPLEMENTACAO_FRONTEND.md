# Plano de Implementação Frontend: proteção de tela (parte A) e link com chave (parte B)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`
**Versão:** 0.2 · **Criado em:** 25/12/2026 · **Atualizado em:** 25/12/2026
**Status:** Planejado. Decisões do PO pendentes (D1 a D26). **Nada implementado.**
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Projeto anterior, já entregue](../done/ProtecaoCompartilhamentoExportacao/)

> Caminhos neste documento são relativos à raiz do repositório. Os códigos RN-TELA, RN-E2E, CA-TELA, CA-05 a CA-22 e D1 a D26 estão no levantamento. Este plano cita o código e não repete o texto da regra.

**Duas frentes independentes:**
- **Parte A (tela):** ocultar o conteúdo quando a página sai de primeiro plano. Só frontend, sem migration e sem backend. Pode ser entregue antes ou separada do E2EE.
- **Parte B (E2EE):** cifrar a cópia publicada no navegador. Depende do backend (E1 e E2) e das decisões D1 a D26.

**Conflito de arquivos:** `shared-checklist-page` é tocada pelas duas partes. As mudanças nela **não devem ser feitas nas duas frentes ao mesmo tempo**. Sequência recomendada: a parte A (T3) entra primeiro, e a parte B só começa a tocar a página depois que T3 estiver fechada, ou o contrário, conforme o PO decidir (D25).

---

## PARTE A: proteção de tela

### A0. Objetivo e limites

**Objetivo:** dificultar a exposição acidental do conteúdo em celular e em tela compartilhada, ocultando-o ao sair do app ou da aba.

**Limites (RN-TELA-01):**
- É dissuasória. Nenhum texto promete impedir ou detectar captura.
- Não impede capturas de tela, fotos, gravação nem a miniatura do alternador de apps, que **não é garantida** (a confirmar pela onda T0).
- Não detecta captura do sistema, `PrintScreen` nem `Ctrl+Shift+S` (sem valor e não confiáveis).
- Sem backend, sem migration e sem CSP nova.
- Sem service worker.
- Sem adaptador nativo nesta entrega (D8).

**Veredito:** é possível como **ocultação de melhor esforço**. Não é possível como proteção contra captura.

### A1. Estado atual (conferido no código)

| Item | Fato | Caminho |
|---|---|---|
| Proteção de conteúdo | Só cancela `copy`, `contextmenu` e `dragstart` | `frontend/src/app/shared/directives/content-protection.directive.ts` |
| Uso | Só na prévia da página compartilhada | `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.html` |
| Bloqueio por link | `partnerExportBlocked` é `allowPartnerExport === false` | `shared-checklist-page.component.ts` |
| Atalho | Só `Ctrl/Cmd+P` | `shared-checklist-page.component.ts` |
| Ciclo de vida | A página compartilhada não escuta `visibilitychange`, `blur` nem `pagehide` | `frontend/src/app/core/services/checklist-autosave.service.ts` (`pagehide`); `frontend/src/app/shared/directives/review-on-visible.directive.ts` (`visibilitychange`) |
| Manifesto | `display: standalone` | `frontend/public/site.webmanifest` |
| Service worker | Não existe | `frontend/package.json` e `frontend/src` sem `serviceWorker` |
| Detecção de PWA | **Já existe** `PwaInstallService.isInstalled`. Não criar outra | `frontend/src/app/core/services/pwa-install.service.ts` |
| Temas | 4 presets (`sober`, `light`, `dark-mono`, `dark-red`) e alto contraste claro e escuro | `frontend/src/app/core/themes/theme-preset.model.ts`; `frontend/src/app/core/services/accessibility.service.ts` |
| Movimento reduzido | Classe `app-reduced-motion` | `frontend/src/app/core/services/accessibility.service.ts` |
| Camadas com `z-index` | Toast 90, egg 1300, carregamento inicial 1400, modais 1000 a 1200 | `frontend/src/app/app.component.scss`; toast, `delete-account-panel` e `quick-fill-wizard-modal` |
| Overlays do Material | O CDK abre overlays como `popover` (top layer), acima de qualquer `z-index` | `frontend/node_modules/@angular/cdk/fesm2022/_overlay-module-chunk.mjs` (~2062-2078); nenhum `OVERLAY_DEFAULT_CONFIG` em `frontend/src/app` |
| SweetAlert2 | Carregado sob demanda | `frontend/src/app/core/services/sweet-alert.service.ts` |
| CSP | `script-src 'self'` e `style-src` com `'unsafe-inline'`, só no nginx | `frontend/nginx.conf`. `frontend/public/staticwebapp.config.json` não define CSP |
| Telemetria | Page view já corta `?` e `#` | `frontend/src/app/core/services/telemetry.service.ts` |
| Preferências | Repositório central, sem chave de tela | `frontend/src/app/core/repositories/user-preferences.repository.ts` |
| Limpeza | Exclusão de conta limpa só `clearChecklistChrome`. Logout não limpa preferências | `frontend/src/app/features/profile/components/delete-account-panel/delete-account-panel.component.ts`; `checklist-autosave.service.ts` (`handleLogoutCleanup`) |
| Impressão | Impressão bloqueada mostra só aviso e a cópia fora da tela não é montada | `shared-checklist-page.component.html`; `shared-checklist-page.component.scss` |
| Configuração | JSON com schema e config tipada | `frontend/src/app/core/config/ui-behavior.json`; `ui-behavior.schema.json` |

Regras que governam: `R-GOV-GUIDELINES` (`docs/PROJECT_GUIDELINES.md` 1.6), componentes 4+1 e dumb (seção 4.3), SVG externo (4.2.1), armazenamento só por repositório ou adaptador (4.1), i18n sem texto fixo (4.2), privacidade (4.5), e `R-GOV-ACCOUNT-DELETION` (1.7). `R-GOV-SCHEMA` não se aplica.

### A2. Viabilidade por plataforma

| Técnica | Android Chrome | iOS Safari | PWA instalado | Desktop |
|---|---|---|---|---|
| Véu em `visibilitychange` (segundo plano) | Viável | Viável | Viável | Viável |
| O mesmo, para proteger a miniatura do alternador | Não garantido | Não garantido, expectativa baixa | Igual ao navegador de cada sistema | Não prometer |
| Véu em `pagehide` (saída e bfcache) | Parcial | Parcial | Parcial | Parcial |
| Véu em `blur` | Só em toque (A3) | Só em toque (A3) | Só em toque (A3) | Desligado |
| Marca d'água (visual) | Viável | Viável | Viável | Viável |
| `PrintScreen`, `Ctrl+Shift+S` | Sem valor | Sem valor | Sem valor | Sem valor. **Remover** |
| Detectar PWA para esta função | Desnecessário | Desnecessário | Desnecessário | Desnecessário |
| Bloquear ou detectar captura | Inviável | Inviável | Inviável | Inviável |

**Miniatura do alternador:** a tela só pode citar "miniatura" se a onda T0 mostrar 20 de 20 em todos os cenários de alternador, em cada plataforma aprovada. Caso contrário, nenhum texto cita miniatura (CA-TELA-10, D24).

**Por que o véu não usa `z-index`:** overlays do CDK ficam na top layer e não são cobertos por `z-index`. Por isso o véu **esconde** o conteúdo (A4), em vez de só cobri-lo.

### A3. Quando o véu liga e desliga

Regra de `blur` (D2):
- Só vale o evento com `target === window`.
- **Toque** = `matchMedia('(hover: none) and (pointer: coarse)')`. Liga no `blur`, salvo se `document.activeElement` for `IFRAME` ou houver impressão em andamento.
- **Desktop** (demais casos): ignora `blur`. Usa só `visibilitychange` e `pagehide`.
- Falso positivo no toque custa um véu momentâneo, que sai no `focus`. Não criar lista de supressão maior que essa antes do teste da T0.

Falsos positivos conhecidos, a confirmar na T0: seletor de arquivo (`frontend/src/app/features/checklist/components/checklist-mode-selector/checklist-mode-selector.component.html`), `navigator.share` (`frontend/src/app/features/export/pages/export-page/export-page.component.ts`), diálogo de impressão, iframe de outra origem (suporte, Tally) e botão do Google.

Estados (RN-TELA-05 a 08):

| De | Evento | Condição | Ação | Para |
|---|---|---|---|---|
| INATIVO | `acquire` | chave geral ligada | registra listeners | VISIVEL (ou VELADO se o documento já estiver oculto) |
| VISIVEL | `visibilitychange` | `hidden` | guarda foco, aplica classe, para a voz | VELADO |
| VISIVEL | `pagehide` | sempre | idem | VELADO |
| VISIVEL | `blur` | toque, sem iframe ativo, sem impressão | idem | VELADO |
| VISIVEL | `blur` | desktop ou exceção | nada | VISIVEL |
| VELADO | `visibilitychange` | `visible` | remove classe, restaura foco | VISIVEL |
| VELADO | `focus` ou `pageshow` | documento `visible` | idem | VISIVEL |
| VELADO | `click` no botão "Mostrar conteúdo" | sempre | idem | VISIVEL |
| VELADO | `keydown` | tecla fora do botão | cancela e interrompe | VELADO |
| qualquer | `beforeprint` | sempre | marca impressão em andamento | mesmo estado |
| VISIVEL | `afterprint` | sempre | limpa a marca | VISIVEL |
| qualquer | último `release` | sem consumidores | remove classe e listeners | INATIVO |

- Os eventos são idempotentes. `release` chamado duas vezes não desconta duas vezes.
- Véu preso: a saída manual pelo botão (`click`, nunca `pointerdown`) é a garantia, porque `focus` pode não vir no PWA do iOS.
- Rotação: véu com `position: fixed; inset: 0; height: 100dvh`. O estado não muda.
- Tela dividida: no toque, o app sem foco fica velado mesmo visível. Comportamento esperado, registrado.

### A4. Técnica de ocultação (CSS)

1. O véu (`app-screen-privacy-shield`) fica sempre no DOM, com texto já traduzido, oculto por CSS.
2. O listener troca a classe `kcm-screen-shielded` em `document.documentElement` **de forma síncrona**. Não depender de signal, `@if` nem detecção de mudanças para pintar.
3. O CSS **esconde o conteúdo**, não só cobre: `visibility: hidden`, `opacity: 0` e `transition: none` em `body > :not(app-root)`, `app-root > :not(app-screen-privacy-shield)` e em todo `[popover]`.
   - `visibility` é herdada e vale na top layer.
   - `opacity` impede que um descendente com `visibility: visible` reapareça.
   - `[popover]` precisa de regra própria, porque a opacidade do ancestral não alcança a top layer.
4. Todas essas regras ficam dentro de `@media screen`, em `frontend/src/styles.scss`.
5. Entrada e saída **sem animação** (RN-TELA-07, CA-TELA-05), também com movimento reduzido.
6. Em `@media print`: o host do véu e a marca d'água recebem `display: none`. Imprimir nunca sai em branco por causa do véu.
7. Captura de PNG (`data-kcm-capture`): os hosts de captura `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.html` (~284) e `frontend/src/app/features/export/pages/export-page/export-page.component.html` (~381) recebem `visibility: visible !important`, fora da tela. Na tela continuam invisíveis pela opacidade do pai. Exige teste de troca de aba no meio da exportação.
8. Sem `inert`. `visibility: hidden` já tira o conteúdo da árvore de acessibilidade e do foco.

### A5. Teclado, foco e leitura em voz (RN-TELA-10)

- Ao ocultar, guardar `document.activeElement`. Ao voltar, restaurar com `preventScroll` se o elemento ainda existir; senão, `#main-content`.
- Enquanto velado, capturar `keydown` na fase de captura e bloquear tudo, menos `Tab`, `Enter` e `Espaço` no botão. Sem isso, `Esc` fecha um diálogo escondido e atalhos de `checklist-stepper` agem às cegas.
- Ao ocultar, chamar `AccessibilityService.stopSpeaking()` (`frontend/src/app/core/services/accessibility.service.ts`).
- Não anunciar o véu por `aria-live`. A restauração do foco pode disparar leitura (`frontend/src/app/app.component.ts`); suprimir esse anúncio.
- NVDA, VoiceOver e TalkBack: a posição do cursor virtual pode se perder. Verificar no roteiro.

### A6. Marca d'água

- Conteúdo permitido: rótulo fixo "Somente leitura", nome do produto e data e hora de abertura no aparelho.
- Proibido (RN-TELA-14): nome, e-mail, login, IP, identificador de conta, respostas, token, nem prefixo do token.
- `color: var(--kcm-text-primary)` com opacidade baixa (ponto de partida 0,07), calibrada nos 4 temas e com AA no texto abaixo. Oculta em `app-high-contrast` e em `forced-colors` (RN-TELA-16).
- Número fixo de blocos (ponto de partida 24), em camada `sticky` do tamanho da janela, irmã de `.shared-page__preview-scroll`. Não criar um bloco por trecho da página de 185 perguntas e não colocá-la dentro do contêiner que rola na horizontal.
- `aria-hidden="true"`, `pointer-events: none` e sem estouro horizontal no celular (RN-TELA-15).
- Sem SVG montado em TypeScript (`external-svg.spec.ts`). Usar elementos de texto.
- Remoção por DevTools é trivial. Não criar `MutationObserver` para resistir.
- Quando aparece: só com exportação bloqueada (RN-TELA-03, D3). Não aparece em impressão, PNG, PDF, CSV nem XLSX (RN-TELA-13).

### A7. Serviço, componentes, configuração e repositório

| Peça | Caminho | Contrato |
|---|---|---|
| `ScreenPrivacyService` | `frontend/src/app/core/services/screen-privacy.service.ts` (+ spec) | `acquire(): () => void`; `isShielded: Signal<boolean>` somente leitura; `reveal(): void`. Estado conforme `BaseStateService<T>` (`frontend/src/app/core/services/base-state.service.ts`, seção 6 de `docs/PROJECT_GUIDELINES.md`). Sem dependência de checklist nem de rotas |
| `ScreenPrivacyShieldComponent` | `frontend/src/app/shared/components/screen-privacy-shield/` (4+1, dumb, `OnPush`) | Sem entrada de visibilidade (o CSS decide). Saída `reveal`. Ícone Font Awesome como nas demais telas; ilustração em `.svg` externo |
| `ScreenWatermarkComponent` | `frontend/src/app/shared/components/screen-watermark/` (4+1, dumb, `OnPush`) | `label = input.required<string>()`; `detail = input<string>('')`; `tileCount = input<number>(24)` |
| `ScreenPrivacyToggleComponent` | `frontend/src/app/shared/components/screen-privacy-toggle/` (4+1, dumb, `OnPush`) | `checked = input.required<boolean>()`; saída `checkedChange` |
| Repositório | `frontend/src/app/core/repositories/user-preferences.repository.ts` | `getScreenPrivacy(): boolean`; `saveScreenPrivacy(enabled): boolean`; `clearScreenPrivacy(): void`. Chave `kcm_screen_privacy_v1`, padrão desligada (D20). Entra na interface e em `clearAll()` |

Configuração (`frontend/src/app/core/config/ui-behavior.json`, com `ui-behavior.schema.json`, `ui-behavior.config.ts` e specs):

| Chave `screenPrivacy.*` | Padrão | Função |
|---|---|---|
| `enabled` | `true` | Chave geral. Desliga véu e marca d'água sem publicar código (RN-TELA-20) |
| `shieldOnBlurTouch` | `true` | Regra de A3 para toque (D2) |
| `shieldOnBlurDesktop` | `false` | Ajuste sem código |
| `watermarkEnabled` | `true` | Desliga só a marca |
| `watermarkTileCount` | `24` | Quantidade fixa de blocos |

A opacidade fica no SCSS, não no JSON.

O véu é montado uma vez em `frontend/src/app/app.component.html`, como filho direto de `app-root`.

Sem adaptador de plataforma (D8, recomendação: não criar agora). Ponto único de integração: `ScreenPrivacyService`. Se o PO quiser a costura, o contrato seria `setProtected(active)`, chamado quando o primeiro consumidor entra e o último sai. Fica como extensão futura.

### A8. Integração por página (RN-TELA-03, RN-TELA-04, RN-TELA-19)

| Tela | Véu | Marca d'água | Quem controla |
|---|---|---|---|
| Compartilhada, exportação bloqueada, `ready` | Ligado | Ligada | Dono do link (opção já existente). Visitante não desliga |
| Compartilhada, exportação permitida | Conforme preferência do visitante | Desligada | Preferência local |
| Preenchimento | Conforme preferência | Não | Preferência local |
| Exportação (`/checklist/export`) | Conforme preferência | Não | Preferência local |
| Perfil | Conforme preferência | Não | Preferência local |
| Landing, painel, login, institucionais, suporte; carregamento e erro | Nunca | Não | Não se aplica |

- Liga só em `ready` (CA-TELA-07). Estados de carregamento e erro não ligam o véu.
- Link bloqueado força o véu no visitante (D21, recomendação: sim).
- Controle da preferência: no preenchimento e no perfil (D22). Visitante sem conta usa o do preenchimento. Quem abre link permitido não vê controle novo nesta entrega.
- Logout e exclusão de conta apagam a preferência (D23): `clearScreenPrivacy()` em `ChecklistAutosaveService.handleLogoutCleanup()` e em `DeleteAccountPanelComponent.onConfirmDelete`. Efeito a avisar ao PO: depois do logout, a proteção volta a desligada.
- Quando o véu está ativo, nada marca item como visto (RN-TELA-12, CA-TELA-11). `IntersectionObserver` ignora `visibility`, e no `blur` o documento segue `visible` (`frontend/src/app/shared/directives/review-on-visible.directive.ts`). Por isso a diretiva precisa consultar o estado velado.

### A9. Textos (i18n nos 3 idiomas, sem promessa de bloqueio)

Proibidos, em qualquer idioma: "bloqueia capturas", "impede prints", "à prova de captura", "tela protegida contra gravação", "ninguém consegue copiar", "esconde a miniatura" (salvo aprovação pela T0).

Permitidos: "ocultar o conteúdo ao sair do app ou da aba", "dificulta a exposição acidental", "não impede capturas de tela nem fotos".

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

- Chaves do véu ficam em `common/`, porque o véu é global (não em `pages/checklist/shared`).
- `helpSecShareBody` (`frontend/src/assets/i18n/pages/info/help/`) ganha a frase de `shareExportBlockedScreenHint`, nos 3 idiomas.
- "Miniatura" só aparece se a T0 aprovar (PAE-01 a PAE-03 do progresso).

### A10. Ondas da parte A

| Onda | Conteúdo | Arquivos | Depende de | Testes e critério de pronto |
|---|---|---|---|---|
| **TELA-T0** Prova em aparelho (descartável) | Protótipo fora do código final: canário, painel de ordem e horário dos eventos | Protótipo fora de `frontend/src` | nada. Pode correr ao mesmo tempo que as ondas de backend | Só roteiro manual. Decide textos e D24 (entregar se a miniatura reprovar) |
| **TELA-T1** Núcleo | `ScreenPrivacyService`, repositório, `ui-behavior.*`, regras CSS | `screen-privacy.service.ts`; `user-preferences.repository.ts`; `ui-behavior.json` e schema; `frontend/src/styles.scss` | T0 (regras de D2 e D24 confirmadas), D2, D20 | Jest: cada linha da máquina de estados (A3); consumidores duplos; limpeza de listeners; toque e desktop por `matchMedia` simulado; iframe ativo; preferência inválida vira `false`; `clearAll`. Critério: CA-TELA-02 e CA-TELA-08 nos testes |
| **TELA-T2** UI do véu | `screen-privacy-shield`, `app.component.*`, chaves `common` | `frontend/src/app/shared/components/screen-privacy-shield/`; `frontend/src/app/app.component.html`; `app.component.ts`; `frontend/src/assets/i18n/common/` | T1 | Jest: classe aplicada de forma síncrona (sem `whenStable`); botão libera; foco restaurado; teclado bloqueado; `stopSpeaking` chamado. Critério: CA-TELA-01, CA-TELA-03, CA-TELA-04 |
| **TELA-T3** Integração | Páginas compartilhada, checklist, exportação e perfil; toggle; limpeza; diretiva "visto" | `shared-checklist-page.*`; páginas de `frontend/src/app/features/checklist/` e `frontend/src/app/features/export/`; `frontend/src/app/features/profile/`; `screen-privacy-toggle/`; `checklist-autosave.service.ts`; `delete-account-panel.component.ts`; `review-on-visible.directive.ts` | T2 | Jest: bloqueado liga sem preferência; permitido segue preferência; só em `ready`; `release` ao sair; logout e exclusão limpam; item não vira "visto" velado; host de captura com `data-kcm-capture`. Critério: CA-TELA-07, CA-TELA-09, CA-TELA-11, CA-TELA-12 |
| **TELA-T4** Marca d'água | `screen-watermark`, página compartilhada, i18n | `frontend/src/app/shared/components/screen-watermark/`; `shared-checklist-page.*` | T1, D3 | Jest: só com bloqueio; `aria-hidden`; número fixo de blocos; sem token nem nome no DOM; ausente nos hosts de captura. Critério: CA-TELA-08, CA-TELA-06 |
| **TELA-T5** Ajuda, docs e QA | `help` e `export` i18n, `README.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, roteiro | `frontend/src/assets/i18n/pages/info/help/`; `frontend/src/assets/i18n/pages/export/`; `docs/README.md`; `docs/ARCHITECTURE.md`; `CHANGELOG.md` | T3, T4 | `check:i18n`; suíte completa do escopo; roteiro da seção A11. Critério: CA-TELA-10 |

Regras de cada onda (`docs/PROJECT_GUIDELINES.md`):
- Componentes novos no padrão 4+1, `OnPush`, sem template inline (seção 4.3).
- Testes Jest em AAA, com `fixture.componentRef.setInput(...)` (seção 5.1).
- Textos visíveis, `aria-label` e `title` só em i18n, com paridade (seção 4.2).
- Assinaturas com contexto ou schema, não parâmetros opcionais soltos.

Comandos em `frontend/`: `npx.cmd tsc -p tsconfig.app.json --noEmit`, `npx.cmd tsc -p tsconfig.spec.json --noEmit`, `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`, `npm.cmd run check:i18n`, `npx.cmd jest <caminho do bloco>` e, ao final de T5, `npm.cmd run test:ci`. `test:coverage` e `build:prod` ficam para o fechamento da demanda. O jsdom não valida pintura nem cascata na top layer; por isso o roteiro da A11 é obrigatório.

### A11. Roteiro manual da parte A

**T0 (prototipo, antes de tudo):**
- Tela de teste com conteúdo-canário em cores fortes e painel de eventos (ordem e horário).
- Aparelhos: iPhone com iOS atual e anterior; dois Android de fabricantes diferentes; cada um no navegador e instalado.
- Cenários, 20 repetições cada: abrir o alternador e segurar; ir à tela inicial; troca rápida de app; bloquear o aparelho; puxar notificações; abrir o alternador e voltar sem trocar.
- Fotografar o alternador com outro aparelho.
- Critério: "miniatura" só pode ser citada nas plataformas com 20 de 20 em todos os cenários de alternador. Caso contrário, nenhum texto cita miniatura.
- Verificar em aparelho que overlays em top layer ficam abaixo do véu (CA-TELA-01).
- Listar falsos positivos de `blur`: seletor de arquivo, compartilhamento nativo, impressão, teclado virtual, gerenciador de senhas, pedido de permissão.

**T5 (QA final):**
1. Android e iPhone, navegador e instalado: repetir os cenários da T0 na tela real; voltar e conferir rolagem, diálogo aberto e foco.
2. Overlays: ocultar com diálogo, menu, `mat-select`, tooltip, snackbar, toast, SweetAlert2 e preenchimento rápido abertos. Nada pode aparecer.
3. Leitores (NVDA, VoiceOver e TalkBack): ocultar e voltar, com leitura em voz do app ligada.
4. Falsos positivos: importar JSON, compartilhar nativo, imprimir, teclado virtual, gerenciador de senhas.
5. Exportação: PNG grande com troca de aba no meio; imprimir pelo menu com e sem bloqueio.
6. Aparência: 4 temas e 2 contrastes, fonte a 200%, rotação, tela dividida, checklist completo em celular simples.
7. Voltar e avançar do navegador (bfcache).

### A12. Critérios da parte A

| ID | Critério (resumo) |
|---|---|
| CA-TELA-01 | Com véu armado, `hidden` e `pagehide` ocultam todo o conteúdo, inclusive overlays em top layer |
| CA-TELA-02 | No toque, `blur` oculta; no desktop, não; iframe ativo não oculta |
| CA-TELA-03 | O conteúdo volta por `visible`, `focus`, `pageshow` ou botão, com foco e rolagem preservados; não há véu preso |
| CA-TELA-04 | Velado, nada é alcançável por teclado ou leitor de tela, e a voz para |
| CA-TELA-05 | Entrada e saída sem animação |
| CA-TELA-06 | Impressão e PNG saem corretos mesmo com o véu ativo |
| CA-TELA-07 | Link bloqueado liga véu e marca d'água; link permitido segue a preferência |
| CA-TELA-08 | A marca d'água não tem dado pessoal nem token, é `aria-hidden`, não captura toque e some em alto contraste |
| CA-TELA-09 | A preferência usa o repositório central e é removida no logout e na exclusão |
| CA-TELA-10 | Textos nos 3 idiomas, sem promessa de bloqueio; "miniatura" só com T0 aprovada |
| CA-TELA-11 | Item velado não é marcado como visto |
| CA-TELA-12 | Fora das telas protegidas, nada muda |

---

## PARTE B: link com chave (E2EE)

### B0. Objetivo, limites e garantia

**Objetivo:** a cópia do checklist publicada no link é cifrada no navegador do dono (AES-256-GCM). A chave fica só no fragmento `#k=` da URL, que o navegador não envia ao servidor.

**O que se pode prometer (RN-E2E-18):**
- A cópia publicada no link é cifrada no navegador, e a chave não é enviada ao servidor.
- Quem tem só o token (log de acesso, proxy, endereço sem a parte após `#`) não lê o conteúdo.

**O que não se pode prometer:**
- Que o servidor, o operador ou quem obtenha o banco mais a chave de cifragem do servidor não leiam as respostas. O checklist original continua salvo em `KCM1`.
- Proteção contra site ou servidor adulterado, dependência maliciosa, XSS ou extensão.
- Proteção contra quem recebe o link inteiro pelo canal de envio, inclusive o aplicativo de mensagens.

**Textos:** o nome técnico E2EE pode ficar nos documentos. Na interface, usar "Link com chave" (D16) e a frase "A chave deste link não é enviada ao servidor". Não usar "Zero-Knowledge" nem "o servidor não lê" (RN-E2E-18). O selo `shareE2eeBadge` com "o servidor não lê" sai.

### B1. Estado atual (conferido no código)

| Item | Fato | Caminho |
|---|---|---|
| Criptografia existente | `CryptoService` já usa Web Crypto, para o rascunho local | `frontend/src/app/core/services/crypto.service.ts`. Não existe pasta `frontend/src/app/core/crypto/`: será criada |
| Chave do rascunho | Chave em IndexedDB com identificador fixo | `frontend/src/app/core/services/crypto-key-store.service.ts` (~7). Chave do link **não** reutiliza |
| Entrada da página | `ngOnInit` da página compartilhada | `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.ts` |
| Referrer | Página usa `no-referrer` | `shared-checklist-page.component.ts` (~515) |
| Resposta de contrato nulo | `answersJson` precisa ser string; hoje `null` cai em erro | `frontend/src/app/core/services/shared-checklist-api.service.ts` (~47) |
| Versão do catálogo | Usa `versionType` do servidor | `shared-checklist-page.component.ts` (~473) |
| Montagem das respostas | `buildWireEntry` inclui `origin` e `reviewStatus`; sem serializador público | `frontend/src/app/core/services/checklist-answers-payload.service.ts` (~466-467, 144-152, 306-338) |
| Publicação | Orquestração de compartilhamento hoje em `checklist-cloud-autosave.service.ts` (~348-410) e na página de exportação | `frontend/src/app/core/services/checklist-cloud-autosave.service.ts`; `frontend/src/app/features/export/pages/export-page/export-page.component.ts` (~177-186, 498-546) |
| Painel do dono | Mostra o link permanentemente, com copiar e compartilhar | `frontend/src/app/features/export/components/export-share-panel/export-share-panel.component.ts` |
| Limpeza de logout | `handleLogoutCleanup` apaga a chave do rascunho | `frontend/src/app/core/services/checklist-autosave.service.ts` (~404-417, ~413) |
| Limpeza de exclusão | Painel de exclusão chama a limpeza | `frontend/src/app/features/profile/components/delete-account-panel/delete-account-panel.component.ts` (~170) |
| Expiração silenciosa | Não chama a limpeza completa; a purga está em `claimChecklistData` | `checklist-autosave.service.ts` (~423-435) |
| Retorno (`returnUrl`) | Usa `router.url`, que inclui o fragmento; o helper mantém | `frontend/src/app/shared/components/app-status-banner/app-status-banner.component.ts` (~100-103); `frontend/src/app/core/utils/return-url.helper.ts` (~8-20) |
| Telemetria | Corta `?` e `#` nos page views | `frontend/src/app/core/services/telemetry.service.ts` (~199-210); inicializador em ~174-179 |
| Recuperação | Scripts preservam o fragmento | `frontend/src/app/core/utils/boot.helper.ts` (~24); `frontend/public/boot-watchdog.v1.js` (~53-57) |
| Entrada da aplicação | Bootstrap | `frontend/src/main.ts` |
| CSV | `escapeCsvCell` não neutraliza `=`, `+`, `-`, `@` | `frontend/src/app/core/workers/csv-export.processor.ts` (~235-240) |
| Render de texto | Sem `innerHTML` em `shared/components` | `frontend/src/app/shared/components/` |

### B2. Núcleo reutilizável `core/crypto/e2ee/` (E3)

Agnóstico de domínio: não conhece checklist, perfil nem rotas.

| Arquivo | Conteúdo |
|---|---|
| `frontend/src/app/core/crypto/e2ee/e2ee-envelope.model.ts` | `E2eeEnvelopeV1` (`v: 1`, `alg`, `purpose`, `cid`, `rev`, `iv`, `ct`, `kdf: null`); tipos de opções |
| `frontend/src/app/core/crypto/e2ee/e2ee-crypto.service.ts` (+ spec) | `generateKey()` (32 bytes, base64url), `encrypt()` e `decrypt()` com AES-256-GCM |
| `frontend/src/app/core/crypto/e2ee/e2ee-url-fragment.helper.ts` (+ spec) | Leitura de `#k=` (validação de 43 caracteres base64url), montagem da URL com fragmento e `stripUrlFragment` |
| `frontend/src/app/core/crypto/e2ee/index.ts` | Barrel |

Regras (`KCM-E2EE-1`, seção D do levantamento):
- **Chave:** 32 bytes de `crypto.getRandomValues`. Reutilizada nas republicações do mesmo `cid`. Nova a cada `cid` novo.
- **IV:** 12 bytes aleatórios a **cada cifragem**. Nunca reutilizar.
- **AAD:** UTF-8 de `kcm-e2ee:v1|<purpose>|<cid>|<rev>`. Tag de 128 bits.
- **`purpose`:** `checklist-share`. `contextId` do núcleo genérico é `cid|rev`.
- `encrypt` e `decrypt` validam `v === 1`, `alg === 'AES-256-GCM'`, `purpose` e `kdf === null` antes de tentar decifrar.
- Erro de decifragem é um só, sem distinguir adulteração, chave errada ou AAD errado.
- O núcleo recebe o `purpose` e o `contextId` por contexto (`{ purpose, contextId }`), não por parâmetros soltos.
- Sem `crypto.subtle`: o núcleo falha com erro próprio e a página mostra o estado da matriz (B9).
- Textos novos da matriz de erros em B9.

### B3. Captura do fragmento antes do bootstrap (RN-E2E-12, E3)

Rota `/checklist/shared/:token`:
1. Em `frontend/src/main.ts`, antes do `bootstrapApplication` (antes da telemetria e do roteador), ler `#k=`.
2. Validar o formato (43 caracteres base64url). Formato inválido vira o estado "Falta parte do endereço" ou "Não foi possível abrir".
3. Guardar a chave **em memória** e no armazenamento de sessão **por token** (só a aba), usando o serviço de armazenamento. Ver B3.1.
4. Remover o fragmento da barra com `history.replaceState`.
5. Observar mudança de fragmento (`route.fragment`): colar o link corrigido na mesma aba não recarrega a página.
6. Apagar a entrada do armazenamento de sessão quando a decifragem falhar.

Proibido, em qualquer caso (CA-06): a chave em query string, rota, `returnUrl`, log, evento de telemetria ou armazenamento que sobreviva ao fechamento da aba.

Nenhum script de terceiros nessa rota. Scripts de recuperação preservam o fragmento; confirmar que não o levam para a URL de login (`boot.helper.ts`, `boot-watchdog.v1.js`).

**B3.1 Onde a chave fica na aba (D13):** a recomendação é `sessionStorage` por token, que resiste a recarregar a página e some ao fechar a aba. A alternativa é só memória: guarda menos, mas recarregar exige abrir o link completo de novo. A onda E3 só começa com D13 respondida.

Alternativa (manter `#k=` na barra) é mais simples e permite favoritar, mas expõe a chave em captura de tela e em compartilhamento de tela (D13 = remover).

### B4. Telemetria e `returnUrl` (CA-06, RN-E2E-17)

- Limpar `#` em **todo** item de telemetria, não só em page views: inicializador (`addTelemetryInitializer`, `frontend/src/app/core/services/telemetry.service.ts` ~174-179) que remove o fragmento de URLs de exceções, dependências e demais campos. Conferir também o tratador de erros (`frontend/src/app/core/services/telemetry-error.handler.ts`).
- Confirmar no SDK do Application Insights quais campos a coleta automática lê (pendência B12).
- `returnUrl`: não pode levar o fragmento. Corrigir na origem em `app-status-banner.component.ts` (usar URL sem fragmento) e garantir em `return-url.helper.ts`. Esta correção também é o defeito PAE-23 do progresso, feito antes da feature.
- Teste: nenhum evento contém `#k=` (CA-06); `returnUrl` nunca contém `#` (CA-06).

### B5. Leitura: fluxo e validação de conteúdo hostil (RN-E2E-14, CA-21)

Fluxo ao abrir (ordem da seção F do levantamento):
1. Capturar e remover `#k=` (B3).
2. `GET` público (`shared-checklist-api.service.ts`).
3. `e2eeVersion` 0 ou ausente: fluxo atual, inalterado (CA-11).
4. `e2eeVersion` 1 sem chave em memória ou sessão: estado "chave ausente".
5. Validar o envelope antes de decodificar: tamanho máximo (512 KB), campos exatos, tipos e base64url.
6. Decifrar com `purpose` e `contextId` = `cid|rev` (com `rev` e `cid` do próprio envelope).
7. Validar o payload decifrado: `payloadVersion === 1`; versão maior vira "Atualize a página" (B9); `versionType` em `{0, 1}`; `language` na lista dos três idiomas; datas válidas.
8. Carregar o catálogo do `versionType` **de dentro da cifra**, não o do servidor (CA-20).
9. Passar `answers` por `parseForSchema` (`checklist-answers-payload.service.ts` ~144-152), que descarta pergunta e opção inexistentes.
10. Exibir com a data de publicação lida de dentro da cifra.

Regras contra conteúdo hostil (o servidor não valida o conteúdo cifrado):
- Recusar envelope acima do limite **antes** de decodificar; exigir campos e tipos exatos.
- `try/catch` em decifragem e em `JSON.parse`.
- Escala fora de faixa, tipo errado e texto acima de `maxLength` não podem passar. Verificar `sanitizeResponseFields` (`checklist-answers-payload.service.ts`) em teste; endurecer se não rejeitar.
- Perfil validado por lista de enumeradores, limite de itens e de texto (no E2EE o perfil não vem confiável do servidor).
- Exibir só por interpolação do Angular. Sem `innerHTML`.
- **CSV:** neutralizar células que começam com `=`, `+`, `-` ou `@` (defeito PAE-22 do progresso, feito antes da feature). Um checklist publicado não pode injetar fórmula na exportação do visitante.
- Pergunta removida some na leitura. Pergunta nova aparece sem resposta.
- Nenhum texto do conteúdo vai para log ou telemetria.

### B6. Serializador público (E5)

Hoje `buildWireEntry` inclui `origin` e `reviewStatus` (`checklist-answers-payload.service.ts` ~466-467). O envelope não pode carregar esses campos, nem e-mail, nem IDs de conta.

- Criar um serializador público que espelhe `ChecklistAnswersDocument.ToPublicJson` (`backend/Core/KinkConsentManager.Core/Domain/Models/Checklists/ChecklistAnswersDocument.cs`), sem `origin`, `reviewStatus`, `viewMode`, e-mail ou IDs de conta.
- Payload cifrado:
  `{ payloadVersion: 1, publishedAtUtc, schemaVersion, versionType, language, completedAtUtc, allowPartnerExport, owner, profile: {...} | null, answers: { formatVersion: 3, answers: {...} } }`
- Perfil montado no navegador, a partir do perfil já carregado pela API de perfil, com os campos de `SharedProfilePublicDto` (`backend/Core/KinkConsentManager.Core/Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`): `displayName`, `painTolerance`, `relationshipTypes`, `locations`, `interestCategories`, `capturedAtUtc`. Sem papéis, experiências, e-mail nem IDs.
- `owner`: `displayName`, senão o login. Nunca e-mail.
- `IncludeProfile` permanece só como booleano declarado para a tela do dono.
- Teste: nenhum payload contém `origin`, `reviewStatus`, e-mail ou ID de conta (CA-12).

### B7. Publicação (E5)

Lógica de publicação sai de `ExportPageComponent` e vai para um serviço no core (`core/` não conhece tela).

Criar (`C1`):
1. Confirmar substituição se já houver link.
2. Exigir checklist salvo e sem alteração pendente, completo (validado pelo servidor) e na versão em `expectedChecklistVersion` (RN-E2E-04).
3. Gerar `K` e `cid` (UUID minúsculo).
4. Montar o payload público (B6).
5. Cifrar com `rev = 1`.
6. Checar o tamanho (512 KB; e o JSON do checklist precisa ficar perto de 380 KB). Acima disso, `422` por cliente: "Conteúdo grande demais" e sugerir o link comum (B9).
7. Enviar `C1` (backend seção 3.1).
8. Em sucesso, guardar a chave do dono (B8) e mostrar o link com `#k=`.
9. Em falha, descartar `K`. O link anterior continua (CA-15).

Atualizar (`C2`):
1. Recuperar a chave e o `cid` do dono (B8). Sem chave, ver B8.4.
2. Salvar pendências do checklist.
3. Montar e cifrar com `rev + 1` e **IV novo**.
4. Enviar `C2`.
5. Em `409`, recarregar o estado e oferecer repetir (B9).

Revogar: `DELETE`. Apagar a chave local somente após sucesso.

Ao trocar de modo (comum para E2EE ou o inverso): token novo, sempre com confirmação explícita. Para E2EE para comum: aviso "o servidor voltará a montar o conteúdo" (RN-E2E-07).

Publicação de conversão de modo usa `POST` com `replaceEncrypted` (backend seção 6).

### B8. Guarda da chave do dono (D4, opção C recomendada; RN-E2E-10, RN-E2E-16)

Opção recomendada (C): valor da chave cifrado com chave de aparelho não extraível. Permite mostrar o link de novo e atualizar. Escolha é do PO (D4).

Regras:
- Repositório novo sobre `StorageService` (`frontend/src/app/core/services/storage.service.ts`, IndexedDB). Componente não acessa o armazenamento direto (`docs/PROJECT_GUIDELINES.md`, seção 4.1).
- Prefixo `kcm_share_key_`, indexado por **conta e token**.
- Chave de aparelho **própria** para o link. A chave do rascunho é apagada no logout (`checklist-autosave.service.ts` ~413), e `IndexedDbCryptoKeyStore` usa identificador fixo (`crypto-key-store.service.ts` ~7). Não reutilizar.
- **Outro aparelho:** sem chave. Mostrar "Este aparelho não tem a chave deste link"; permitir substituir ou excluir; desabilitar copiar, atualizar e pré-visualizar (RN-E2E-10).
- **Apagar** (RN-E2E-16): revogar, substituir, "Iniciar novo" com substituição, excluir checklist, logout, exclusão de conta, troca de senha e desvínculo de conta. O `handleLogoutCleanup` (`checklist-autosave.service.ts` ~404-417) cobre logout, exclusão (`delete-account-panel.component.ts` ~170), troca de senha e desvínculo.
- **Consequência a avisar:** trocar a senha apaga a chave local deste aparelho.
- **Expiração silenciosa da sessão** não chama a limpeza completa. Por isso o escopo por conta e a purga em `claimChecklistData` (`checklist-autosave.service.ts` ~423-435).
- Se o armazenamento não puder guardar a chave, mostrar o aviso "Copie o link completo agora" (B9) antes de sair.

Critérios: CA-07 (nenhuma requisição contém a chave), CA-18 (logout e exclusão apagam todas as chaves locais).

### B9. Matriz de estados e textos (3 idiomas)

Textos em pt-BR vêm da matriz do levantamento. en-US e es-ES são **propostas a revisar** (marcadas).

| Situação | Quem vê | pt-BR | en-US (proposta a revisar) | es-ES (proposta a revisar) | Ação |
|---|---|---|---|---|---|
| Sem `#k=` | Visitante | Falta parte do endereço. Peça o link completo enviado pelo dono. | Part of the address is missing. Ask the owner for the complete link. | Falta parte de la dirección. Pide al titular el enlace completo. | Pedir o link completo |
| Chave malformada, errada ou adulterada | Visitante | Não foi possível abrir com este endereço. Peça o link de novo. | This address could not be opened. Ask for the link again. | No se pudo abrir con esta dirección. Pide el enlace de nuevo. | Pedir o link de novo (sem distinguir a causa) |
| `v` ou `payloadVersion` desconhecido | Visitante | Atualize a página para abrir este conteúdo. | Refresh the page to open this content. | Actualiza la página para abrir este contenido. | Recarregar |
| Sem `crypto.subtle` | Visitante | Este navegador não consegue abrir este link. Use um navegador atualizado em HTTPS. | This browser cannot open this link. Use an up-to-date browser over HTTPS. | Este navegador no puede abrir este enlace. Usa un navegador actualizado con HTTPS. | Trocar de navegador |
| `404` | Visitante | Texto atual da página de link indisponível | Texto atual | Texto atual | Nenhuma (já existe) |
| `429` ou `5xx` | Visitante | Texto atual, com "tentar de novo" | Texto atual | Texto atual | Tentar de novo (já existe) |
| Dono: `409` de revisão ou versão | Dono | Este link mudou em outra aba. Recarregue para ver a versão atual. | This link changed in another tab. Reload to see the current version. | Este enlace cambió en otra pestaña. Recarga para ver la versión actual. | Recarregar |
| Dono: `422` de tamanho | Dono | Conteúdo grande demais para um link com chave. Use o link comum. | Content is too large for a link with a key. Use the common link. | El contenido es demasiado grande para un enlace con clave. Usa el enlace común. | Usar link comum |
| Dono: falha na publicação | Dono | Não foi possível atualizar. O link anterior não mudou. | Could not update. The previous link did not change. | No se pudo actualizar. El enlace anterior no cambió. | Tentar de novo |
| Dono: chave não guardada | Dono | Copie o link completo agora: este aparelho não conseguiu guardar a chave. | Copy the full link now: this device could not keep the key. | Copia el enlace completo ahora: este dispositivo no pudo guardar la clave. | Copiar antes de sair |
| Dono: outro aparelho sem chave | Dono | Este aparelho não tem a chave deste link. Você pode substituir o link ou excluí-lo. | This device does not have this link's key. You can replace the link or delete it. | Este dispositivo no tiene la clave de este enlace. Puedes reemplazar el enlace o eliminarlo. | Substituir ou excluir |
| Dono: cópia desatualizada | Dono | A cópia publicada é de {{date}}. Alterações depois disso não aparecem no link. | The published copy is from {{date}}. Changes made after that do not appear in the link. | La copia publicada es del {{date}}. Los cambios posteriores no aparecen en el enlace. | Republicar |
| Dono: rótulo do controle | Dono | Link com chave | Link with key | Enlace con clave | Ativar |
| Dono: dica do controle | Dono | A chave deste link não é enviada ao servidor. Quem perder o endereço completo perde o acesso a esta cópia. | The key for this link is not sent to the server. Anyone who loses the full address loses access to this copy. | La clave de este enlace no se envía al servidor. Quien pierda la dirección completa pierde el acceso a esta copia. | Informativo |

Observação: "Texto atual" indica texto já existente na página, sem alteração nesta feature.

### B10. Chaves i18n da parte B

Sempre nos 3 idiomas, sem prometer leitura impossível pelo servidor (RN-E2E-18).

| Namespace | Chave | Propósito |
|---|---|---|
| `pages/export` | `shareE2eeToggleLabel` | Rótulo do controle "Link com chave" |
| `pages/export` | `shareE2eeToggleHint` | Dica da chave (B9) |
| `pages/export` | `shareE2eeKeyLostWarning` | Aviso de chave ausente neste aparelho (B9) |
| `pages/export` | `shareE2eeUpdateCopyButton` | Atualizar cópia protegida |
| `pages/export` | `shareE2eeKeyNotSavedWarning` | Copiar antes de sair (B9) |
| `pages/export` | `shareE2eeOutdatedCopy` | Cópia desatualizada (B9) |
| `pages/export` | `shareE2eeBadge` | Rótulo curto no painel: **texto novo**, sem "o servidor não lê" |
| `pages/checklist/shared` | `sharedE2eeMissingKeyTitle` | Título de chave ausente |
| `pages/checklist/shared` | `sharedE2eeMissingKeyMessage` | Pedido do link completo (B9) |
| `pages/checklist/shared` | `sharedE2eeDecryptErrorMessage` | Erro de decifragem (B9) |
| `pages/checklist/shared` | `sharedE2eeUnsupportedBrowser` | Sem `crypto.subtle` (B9) |
| `pages/checklist/shared` | `sharedE2eeUpdateAppMessage` | Atualize a página (B9) |
| `pages/checklist/shared` | `sharedWatermarkLabel` | Parte A (A9) |

Chaves de véu e marca d'água estão na parte A (`common/` e `pages/checklist/shared`).

### B11. Tela do dono (`export-share-panel`, E5)

- Opção "Link com chave" (D1, opcional por link), com dica (B10).
- Ao gerar um link com chave: aviso persistente de que a chave está no link completo e, se D4 for aprovada, guardada neste aparelho.
- Copiar e compartilhar com o link completo (`#k=`). Não exibir `#k=` em outro lugar.
- Estados de B9: sem chave neste aparelho (substituir ou excluir), cópia desatualizada (republicar), aviso antes de sair se a chave não foi guardada.
- Para o dono, "desatualizada" é `e2eeStale` do backend (decisão de implementação, backend seção 10).
- Converter o modo do link exige confirmação explícita (B7).
- Tudo no componente 4+1, `OnPush`, sem template inline.

### B12. Pendências de verificação da parte B

| Pendência | Onde verificar | Onda |
|---|---|---|
| Campos de URL que o Application Insights coleta automaticamente em exceções e dependências | Configuração do SDK e `telemetry.service.ts` | E3 |
| Rigor de `sanitizeResponseFields` com entrada hostil (escala, tipo, `maxLength`) | `checklist-answers-payload.service.ts` e testes | E4 |
| Hospedagem de produção: nginx (com CSP) ou Static Web Apps (sem CSP). Há dois fluxos em `.github/workflows/` | `.github/workflows/` e `frontend/nginx.conf` | E0 |
| Tamanho real do JSON da Completa (185 perguntas) | Medição com dados reais na onda E1 do backend | E1 |
| Texto en-US e es-ES da matriz B9 | Revisão de idioma | E0 |
| Cópia desatualizada: falso positivo de modo de preenchimento | Decisão em backend seção 10 | E5 |

Estimativa de tamanho (do levantamento, não medida): cada resposta v3 ocupa cerca de 200 bytes. Completa, 185 perguntas: típico 40 a 50 KB de JSON, pesado até cerca de 120 KB. Medir.

### B13. Ameaças em resumo

| Adversário | Protegido? |
|---|---|
| Quem tem só o token (logs, proxy, endereço truncado) | Sim |
| Quem obtém só o banco | Sim para a cifra do link. O checklist original depende da chave do servidor |
| Operador ou banco mais chave do servidor | Não |
| Site ou servidor adulterado, dependência maliciosa, XSS, extensão | Não |
| Canal de envio e quem recebe o link | Não |
| Adulteração do envelope | Detectada |
| Devolução de versão antiga | Não detectada por quem abre |
| Acesso ao aparelho do dono desbloqueado | Não |

### B14. Ondas E3 a E6 (frontend)

E0 (decisões e documentos) e E1 e E2 (backend) estão no [plano de backend](./PLANO_IMPLEMENTACAO_BACKEND.md). Aqui, o frontend.

| Onda | Conteúdo | Arquivos principais | Depende de | Testes e critério de pronto |
|---|---|---|---|---|
| **E3** Núcleo | `core/crypto/e2ee/`; captura de `#k=` antes do bootstrap; telemetria; `returnUrl` | `frontend/src/app/core/crypto/e2ee/`; `frontend/src/main.ts`; `telemetry.service.ts`; `return-url.helper.ts`; `app-status-banner.component.ts`; `boot.helper.ts` | E0; PAE-22 e PAE-23 do progresso (CSV e `returnUrl`), se não feitos antes | Jest: ida e volta; adulteração de `purpose`, `cid`, `rev`, `iv`, `ct` e chave; vetor fixo; telemetria sem `#`; `returnUrl` sem `#`; `stripUrlFragment`. Critério: CA-05, CA-06 |
| **E4** Leitura (publicar antes da escrita) | Página compartilhada, contrato nulo, validação hostil, CSV, textos do visitante | `shared-checklist-page.*`; `shared-checklist-api.service.ts`; `frontend/src/app/core/models/cloud-checklist.model.ts`; `csv-export.processor.ts`; `frontend/src/assets/i18n/pages/checklist/shared/` | E2 do backend publicado; E3 | Jest: todos os estados da B9 (visitante); `versionType` interno; payload hostil; comum sem regressão. Critério: CA-10, CA-11, CA-20, CA-21 |
| **E5** Escrita | Serializador público; publicação; repositório de chaves; limpeza; painel do dono | `checklist-answers-payload.service.ts`; serviço de publicação em `core/`; `checklist-cloud-api.service.ts`; `checklist-cloud-autosave.service.ts`; `checklist-autosave.service.ts`; `delete-account-panel.component.ts`; `export-share-panel/`; `export-page/`; `frontend/src/assets/i18n/pages/export/` | E4 publicado; B8 (D4) | Jest: nenhuma chamada contém a chave (CA-07); sem `origin`/`reviewStatus`; limpeza em logout e exclusão (CA-18); `409` tratado; falha deixa link anterior (CA-15); conversão exige confirmação (CA-17) |
| **E6** Fechamento | Ajuda e Política (D12); README, ARCHITECTURE, CHANGELOG; roteiro manual; ponta a ponta | `docs/`; `frontend/src/assets/i18n/pages/info/help/`; política conforme D12 | E5 | `check:i18n`; suíte completa; roteiro da B15. Critério: CA-14, CA-16, CA-19, CA-22 (se D14) |

Publicação do E2EE (ordem):
1. Migration (backend, com pedido do PO).
2. API (backend E2).
3. Confirmar a API.
4. Site com leitura (E4).
5. Site com criação (E5), habilitado depois.

Se possível, E4 entra no ar antes de habilitar a criação (E5). Site antigo com link E2EE mostra erro, nunca link comum.

Regra de E2EE para `shared-checklist-page`: a parte A (T3 e T4) e a parte B (E4) mexem na mesma página. Não fazer as duas ao mesmo tempo.

### B15. Roteiro manual da parte B (E6)

1. **Android (Chrome e PWA instalado) e iPhone (Safari e PWA):** abrir um link com chave, alternar de app e voltar; conferir o véu e a marca d'água.
2. **Leitor de tela (VoiceOver e TalkBack):** abrir o link com chave, ouvir o conteúdo e confirmar que o texto novo não promete bloqueio.
3. **Desktop (Chrome, Edge e Firefox):** criar o link com chave, copiar, recarregar e conferir o aviso de chave ausente; abrir em outro navegador (sem chave) e conferir "chave ausente".
4. **Fragmento:** colar o link com `#k=` alterado e conferir a mensagem; conferir a barra sem `#k=` depois de abrir.
5. **Telemetria:** conferir que nenhum evento carrega `#k=` (ferramenta do SDK em ambiente de teste).
6. **Exportação:** PDF, CSV e XLSX do link com chave; CSV sem fórmula viva.
7. **Logout e exclusão de conta:** conferir que a chave local foi apagada.

### B16. Critérios da parte B

| ID | Critério (resumo) |
|---|---|
| CA-05 | Ida e volta com AES-256-GCM; qualquer alteração de `purpose`, `cid`, `rev`, `iv`, `ct` ou chave faz falhar |
| CA-06 | O fragmento é lido, removido e nunca aparece em telemetria, `returnUrl`, query string ou log |
| CA-07 | Nenhuma requisição contém a chave |
| CA-10 | Link válido renderiza; cada falha mostra o estado da matriz (B9) |
| CA-11 | Links comuns sem regressão |
| CA-12 | Nas requisições, logs e eventos do link E2EE não aparecem chave, texto claro nem envelope |
| CA-14 | Textos nos 3 idiomas sem afirmar que o servidor não consegue ler as respostas |
| CA-15 | Falha na publicação deixa o link anterior intacto |
| CA-17 | Conversão de modo exige confirmação explícita |
| CA-18 | Logout e exclusão apagam todas as chaves locais |
| CA-20 | Cópia antiga abre com o catálogo da edição gravada dentro dela |
| CA-21 | Payload hostil não quebra a página nem injeta conteúdo nas exportações |
| CA-22 | Versão anterior da API não entrega conteúdo de link E2EE (se D14) |

### B17. Comandos oficiais da parte B

Em `frontend/`: `npx.cmd tsc -p tsconfig.app.json --noEmit`, `npx.cmd tsc -p tsconfig.spec.json --noEmit`, `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`, `npm.cmd run check:i18n`, `npm.cmd run test:ci`. Ao fechamento: `npm.cmd run test:coverage` e `npm.cmd run build:prod`.

---

## PARTE C: ordem, paralelismo e fora de escopo

**Pode andar em paralelo:**
- T0 (aparelho) com E0 e E1 (backend).
- T1 (núcleo da tela) com E1 e E2 (backend), porque não dependem uns dos outros.
- E3 (núcleo E2EE) com T1 e T2, porque o núcleo não toca a página compartilhada.

**Não pode andar em paralelo:**
- T3 e E4: ambas tocam `shared-checklist-page`.
- T4 e E4: mesma página.
- E5 antes de E4 publicada.

**Fora de escopo (desta feature):**
- App nativo e `FLAG_SECURE`.
- `PrintScreen`, `Ctrl+Shift+S` e demais atalhos além de `Ctrl/Cmd+P`.
- Service worker.
- Detecção de captura ou gravação.
- Marca d'água em arquivos exportados ou nas telas do próprio usuário.
- Resistência a DevTools.
- Notificar o dono.
- Senha, recuperação, sincronização entre aparelhos e compressão.
- Republicação automática ao salvar (D18).

**Comandos oficiais:** conforme `CLAUDE.md`, em `frontend/` e `backend/`. Commit e stage: somente quando o usuário pedir, conforme `docs/GIT_STAGING_GUIDELINES.md`.
