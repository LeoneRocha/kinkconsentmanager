# Aprimoramento visual dos temas — análise e levantamento

**Produto:** Kink Consent Manager (KCM)  
**Referência visual:** https://kinkchecklist.com/ (home e `/glossary`, HTML e CSS baixados em 26/12/2026)  
**Escopo:** documentação e protótipo. Nada foi alterado em `frontend/` ou `backend/`.  
**Ajuste de identidade:** a direção editorial foi mantida, mas a paleta deixou de seguir o roxo/lavanda/blush da referência e passou a ser **Borgonha & Champanhe**, própria do KCM.  
**Idiomas do KCM:** somente `pt-BR`, `en-US` e `es-ES`.  
**Privacidade:** fontes novas, se houver, ficam self-hosted em `frontend/src/assets/fonts/`. Sem Google Fonts CDN, sem tracker e sem CDN de terceiros.

O protótipo navegável está em [`prototipo-tema-editorial.html`](./prototipo-tema-editorial.html). O plano de implementação está em [`PLANO_IMPLEMENTACAO_FRONTEND.md`](./PLANO_IMPLEMENTACAO_FRONTEND.md).

---

## 1. Teardown de https://kinkchecklist.com/

Fonte factual: `/_astro/Layout.D8wG57yg.css` (Tailwind compilado + classes próprias) e o HTML da home. `/glossary` usa o mesmo CSS e o mesmo `body`.

### 1.1 O que não copiar

- Marca, logo (`kinkchecklist-logo.png`, `kinkchecklist-dark.svg`), textos proprietários e ofertas de terceiros (guias, kits).
- Google Fonts: o CSS começa com `@import "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400&family=DM+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"`, e o HTML faz `preconnect` para `fonts.googleapis.com` e `fonts.gstatic.com`. A CSP do site libera `style-src ... https://fonts.googleapis.com` e `font-src ... https://fonts.gstatic.com`.
- Scripts de analytics: Applause (`applause.kinkchecklist.com`) e Umami (`umami.kinkchecklist.com/script.js` e `recorder.js`). O KCM não deve reproduzir isso.

O que se aproveita é a **linguagem visual estrutural**: fundo escuro aveludado, serif editorial, itálico de destaque, pílulas, hierarquia limpa e brilho ambiente. A paleta roxo/lavanda/blush **não** é adotada. A proposta mantém essa estrutura e usa identidade própria **Borgonha & Champanhe** (seções 3.1 e 4).

### 1.2 Paleta real

| Papel | Valor real | Onde aparece |
| --- | --- | --- |
| Fundo principal | `#1C1C1C` | `body.bg-[#1C1C1C]` |
| Texto principal | `#E8D5D5` | `body.text-[#E8D5D5]` — blush claro, não branco puro |
| Texto secundário | `#E8D5D5` a 80% (`/80`) | subtítulo do hero |
| Texto de navegação | `#E8D5D5` a 70% (`/70`), hover 100% | links do header, `text-sm tracking-wide` |
| Texto de apoio | `#E8D5D5` a 60% e 50% | descrições de cards e nota de privacidade |
| Texto bem apagado | `#E8D5D5` a 40% | selos “100% Private”, “Built for Couples”, “Always Free” |
| Superfície de card | `#2D1B4E` a 30% sobre `#1C1C1C` | `bg-[#2D1B4E]/30`. Composição aproximada: `#211C2B` |
| Superfície de badge | `#2D1B4E` a 50% | `bg-[#2D1B4E]/50` |
| Superfície de aside promocional | `#141414` | blocos com borda dourada |
| Borda sutil | `#8B6AAE` a 10%, 15% ou 20% | cards e badge |
| Acento lavanda | `#8B6AAE` | fim do gradiente do botão, brilhos, divisor |
| Roxo profundo | `#4A2C7A` | início do gradiente do botão e dos ícones |
| Roxo de superfície | `#2D1B4E` | fundo translúcido de cards e badge |
| Blush / rosa antigo | `#B76E79` | itálico de seção, links, ponto do badge, ícones de lista |
| Blush claro | `#E8D5D5` | texto e início do gradiente de texto |
| Rosa intermediário | `#C98F98` | uso pontual (2 ocorrências no CSS) |
| Lavanda clara | `#C9B3E0` | uso pontual (2 ocorrências no CSS) |
| Dourado secundário | `#D4A574` | asides promocionais, não é o acento principal |
| Cinza de aside | `#B3B3B3` | texto desses asides |
| Branco | `#FFFFFF` | rótulo do botão primário |
| Navbar | `#1C1C1C` a 80% + `backdrop-blur-md` (12px) | header fixo |

**Gradientes e brilhos reais**

| Elemento | Valor |
| --- | --- |
| Botão primário | `linear-gradient(to right, #4A2C7A, #8B6AAE)` |
| Texto em gradiente (`.gradient-text`) | `linear-gradient(135deg, #E8D5D5 0%, #B76E79 50%, #8B6AAE 100%)` com `background-clip: text` |
| Divisor (`.elegant-divider`) | `linear-gradient(90deg, transparent, #8B6AAE4D, transparent)`, altura 1px |
| Brilho do hero, esquerda | círculo `#4A2C7A` a 30%, `blur(120px)`, `w-96 h-96` |
| Brilho do hero, direita | círculo `#B76E79` a 20%, `blur(100px)` |
| Brilho do hero, centro | círculo `#8B6AAE` a 20%, `blur(80px)` |
| Faixa de seção | `bg-gradient-to-b from-transparent via-[#2D1B4E]/20 to-transparent` |
| Rodapé | `bg-gradient-to-t from-[#2D1B4E]/50 to-transparent` |
| Halo de card no hover | `from-[#4A2C7A] to-[#8B6AAE]`, opacidade 0 → 20%, `blur-xl` |
| Shimmer | `linear-gradient(90deg, transparent, #FFFFFF1A, transparent)` |

**Textura:** `.noise-overlay:before` usa um SVG `feTurbulence` (`fractalNoise`, `baseFrequency 0.65`, `numOctaves 3`) com `opacity: .03`, `position: absolute; inset: 0` e `pointer-events: none`. É um grain muito sutil, embutido em data URI — não depende de rede.

### 1.3 Tipografia real

| Uso | Família | Detalhe |
| --- | --- | --- |
| Display / títulos | `"Playfair Display", Georgia, serif` | `--font-family-display`. Pesos carregados: 400, 500, 600, 700 e itálico 400 |
| Corpo e UI | `"DM Sans", system-ui, sans-serif` | `--font-family-sans`, aplicada em `body`. Pesos 400–700 e itálico 400 |
| Suavização | `antialiased` | `-webkit-font-smoothing` e `-moz-osx-font-smoothing` |

| Elemento | Classes reais | Tamanho / ritmo |
| --- | --- | --- |
| H1 do hero | `font-display text-5xl md:text-7xl lg:text-8xl font-semibold leading-[0.95]` | 3rem → 4,5rem → 6rem; peso 600; line-height 0,95 |
| Segunda linha do H1 | `gradient-text italic` | itálico com gradiente blush → lavanda |
| Subtítulo | `text-xl md:text-2xl ... leading-relaxed` | 1,25rem → 1,5rem; line-height 1,625 |
| Nota menor | `text-base md:text-lg` a 50% | 1rem → 1,125rem |
| H2 de seção | `font-display text-4xl md:text-5xl font-semibold` | 2,25rem → 3rem |
| H2 de CTA final | `font-display text-4xl md:text-6xl font-semibold` | 2,25rem → 3,75rem |
| Título de card | `font-display text-2xl` | 1,5rem |
| Nav | `text-sm tracking-wide` | 0,875rem; letter-spacing 0,025em |
| Badge | `text-sm ... tracking-wide` | 0,875rem |
| Kicker de aside | `text-[0.6875rem] md:text-xs font-semibold uppercase tracking-widest` | 0,6875rem; letter-spacing 0,1em |

Não há `clamp()` na escala da referência: os saltos são por breakpoint (`md`, `lg`). O KCM já usa `clamp()` na landing, o que é melhor para fluidez e pode ser mantido.

### 1.4 Componentes e microestética

| Componente | Comportamento real |
| --- | --- |
| Botão primário `.btn-primary` | Pílula (`border-radius: 2147483647px`, equivalente a `9999px`), padding `2rem` horizontal e `1rem` vertical, peso 500, texto branco, gradiente `#4A2C7A → #8B6AAE`, transição 0,3s. Hover: `scale(1.05)` e `box-shadow: 0 10px 40px #8B6AAE66` |
| Botão secundário `.btn-secondary` | Pílula, borda 2px em `#8B6AAE` a 50%, texto `#E8D5D5`. Hover: fundo `#8B6AAE` a 10% e borda `#8B6AAE` |
| CTA do header | Mesmo `.btn-primary`, em `text-sm py-3 px-6` |
| Badge do hero | `rounded-full`, `px-4 py-2`, fundo `#2D1B4E/50`, borda `#8B6AAE/20`, ponto `#B76E79` com `animate-pulse` |
| Navbar | `fixed`, fundo `#1C1C1C/80`, `backdrop-blur-md`, logo à esquerda, links discretos, CTA em pílula à direita |
| Cards | `rounded-2xl` (1rem), fundo `#2D1B4E/30`, borda lavanda 10–20%, padding generoso (`p-8`). `.card-elegant:hover`: sobe 0,5rem e `box-shadow: 0 25px 50px -12px #8B6AAE40`, 0,5s |
| Ícone de passo | `w-14 h-14 rounded-xl`, gradiente `from-[#4A2C7A] to-[#8B6AAE]`, número em `font-display` |
| Divisor | linha de 1px que some nas pontas |
| Espaçamento | seções `py-20` (5rem) e `py-32` (8rem); container com `px-6`; hero `min-h-[90vh]` |
| Movimento | `fadeUp` 0,8s (sobe 30px), `fadeIn` 1s, `float` 6s (±10px), delays de 0,1s a 0,6s. **Não há** `prefers-reduced-motion` no CSS da referência |
| Foco | utilitários `focus-visible:outline-2`, `outline-offset-4`, cor `#E8D5D5` |

### 1.5 Contraste da referência (calculado)

| Par | Razão | AA texto normal (4,5:1) |
| --- | --- | --- |
| `#E8D5D5` sobre `#1C1C1C` | 12,10:1 | passa |
| `#E8D5D5` a 80% sobre `#1C1C1C` | 8,16:1 | passa |
| `#E8D5D5` a 70% sobre `#1C1C1C` | 6,59:1 | passa |
| `#E8D5D5` a 60% sobre `#1C1C1C` | 5,16:1 | passa |
| `#E8D5D5` a 50% sobre `#1C1C1C` | 3,98:1 | **falha** |
| `#E8D5D5` a 40% sobre `#1C1C1C` | 3,05:1 | **falha** |
| `#B76E79` sobre `#1C1C1C` | 4,48:1 | **falha por pouco** (serve como texto grande, ≥ 3:1) |
| `#8B6AAE` sobre `#1C1C1C` | 3,87:1 | falha como texto pequeno; passa como UI (≥ 3:1) |
| Branco sobre `#4A2C7A` | 10,87:1 | passa |
| Branco sobre `#8B6AAE` | 4,40:1 | **falha por pouco** no lado claro do botão |
| `#C9B3E0` sobre `#1C1C1C` | 8,93:1 | passa |
| `#C98F98` sobre `#1C1C1C` | 6,38:1 | passa |
| `#D4A574` sobre `#141414` | 8,28:1 | passa |

Conclusão: a estrutura pode ser seguida, mas o KCM não deve repetir os tons da referência. A paleta proposta é Borgonha & Champanhe, com contraste próprio validado na seção 4. Os problemas de contraste da referência (texto apagado, blush pequeno, extremo claro do botão) também são evitados nessa paleta.

---

## 2. Diagnóstico do sistema atual de temas do KCM

Leitura somente em `C:\git\kinkconsentmanager\frontend\`.

### 2.1 Arquivos reais

| Arquivo | Papel |
| --- | --- |
| `src/app/core/themes/theme-preset.model.ts` | `ThemeId = 'sober' \| 'light' \| 'dark-mono' \| 'dark-red'` e a interface `ThemeColorTokens` (22 tokens) |
| `src/app/core/themes/theme-presets.config.ts` | Os 4 presets, `THEME_CSS_VAR_MAP` (`--kcm-*`), `isThemeId`, `migrateLegacyThemeId` (o id legado `dark` vira `dark-red`) |
| `src/app/core/services/theme.service.ts` | Aplica `data-theme`, classe `app-dark`, `color-scheme` e as variáveis no `<html>`. Sem escolha salva, segue o SO: escuro → `dark-red`, claro → `light` |
| `src/app/core/storage/storage-keys.constants.ts` | `PREF_THEME_KEY = 'kcm_theme_v1'` (com escopo anônimo/usuário no repositório de preferências) |
| `src/app/core/repositories/user-preferences.repository.ts` | Lê o tema salvo e passa por `migrateLegacyThemeId` |
| `src/app/layouts/app-header/components/header-theme-menu/` | Menu `menuitemradio` gerado a partir de `theme.presets`, com três swatches por tema |
| `src/styles.scss` | Fallbacks em `:root`, blocos `html.app-dark`, `html[data-theme='sober']`, `html.app-dark[data-theme='dark-red']`, `html.app-dark[data-theme='dark-mono']`, contraste AAA e `@media print` |
| `src/styles/_variables.scss` | Aliases SCSS dos tokens e **cores das escalas** |
| `src/styles/_fonts.scss` | `@font-face` locais de Nunito e Fraunces |
| `src/styles/_mixins.scss` | Foco `focus-visible` com outline 2px |
| `src/app/features/landing/styles/_landing-ui.scss` | `--landing-display: 'Fraunces', ...` e botões da landing com raio `0.5rem` |
| `src/index.html` | Comentário explícito: fontes servidas localmente, sem Google Fonts. `data-kcm-loader` é o loader de boot, não o tema do app |

### 2.2 Tokens atuais dos 4 temas

| Token `--kcm-*` | `sober` | `light` | `dark-mono` | `dark-red` |
| --- | --- | --- | --- | --- |
| `surface-bg` | `#f8fafc` | `#f1f5f9` | `#000000` | `#0b0f16` |
| `surface-card` | `#ffffff` | `#ffffff` | `#0a0a0a` | `#121826` |
| `surface-elevated` | `#ffffff` | `#ffffff` | `#141414` | `#182033` |
| `surface-subtle` | `#f1f5f9` | `#f8fafc` | `#1a1a1a` | `#1c2536` |
| `border-color` | `#cbd5e1` | `#e2e8f0` | `rgba(255,255,255,0.18)` | `rgba(220,38,38,0.32)` |
| `border-strong` | `#94a3b8` | `#cbd5e1` | `rgba(255,255,255,0.42)` | `rgba(220,38,38,0.55)` |
| `text-primary` | `#090d16` | `#0f172a` | `#ffffff` | `#f8fafc` |
| `text-secondary` | `#1f2937` | `#475569` | `#e5e5e5` | `#cbd5e1` |
| `text-muted` | `#4b5563` | `#64748b` | `#a3a3a3` | `#94a3b8` |
| `accent-primary` | `#0f172a` | `#dc2626` | `#ffffff` | `#dc2626` |
| `accent-primary-hover` | `#020617` | `#b91c1c` | `#e5e5e5` | `#ef4444` |
| `accent-soft` | `rgba(15,23,42,0.10)` | `rgba(220,38,38,0.11)` | `rgba(255,255,255,0.14)` | `rgba(220,38,38,0.24)` |
| `accent-text` | `#0f172a` | `#dc2626` | `#ffffff` | `#f87171` |
| `accent-gradient` | `135deg #0f172a → #334155` | `135deg #dc2626 → #b91c1c` | `135deg #2f2f2f → #111111` | `135deg #dc2626 → #7f1d1d` |
| `topbar-bg` | `rgba(255,255,255,0.92)` | `rgba(255,255,255,0.88)` | `rgba(0,0,0,0.92)` | `rgba(12,16,24,0.92)` |
| `ambient-top` | `rgba(15,23,42,0.06)` | `rgba(220,38,38,0.08)` | `rgba(255,255,255,0.04)` | `rgba(220,38,38,0.18)` |
| `ambient-bottom` | `rgba(15,23,42,0.05)` | `rgba(185,28,28,0.06)` | `rgba(255,255,255,0.03)` | `rgba(127,29,29,0.14)` |

Nomes no menu:

| Id | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `sober` | Claro (Preto & Branco) | Light (Black & White) | Claro (Negro y Blanco) |
| `light` | Claro (Vermelho) | Light (Red) | Claro (Rojo) |
| `dark-mono` | Escuro (Preto & Branco) | Dark (Black & White) | Oscuro (Negro y blanco) |
| `dark-red` | Escuro (Vermelho) | Dark (Red) | Oscuro (Rojo) |

### 2.3 Fontes já empacotadas

| Arquivo | Tamanho |
| --- | --- |
| `src/assets/fonts/nunito-latin-wght-normal.woff2` | 39.128 bytes |
| `src/assets/fonts/nunito-latin-ext-wght-normal.woff2` | 35.588 bytes |
| `src/assets/fonts/fraunces-latin-opsz-normal.woff2` | 67.380 bytes |
| `src/assets/fonts/fraunces-latin-ext-opsz-normal.woff2` | 59.472 bytes |

- Corpo: `--kcm-font-family: 'Nunito', ui-rounded, 'Segoe UI', system-ui, ...`
- Display da landing e da página de download: `'Fraunces'`.
- Os quatro `@font-face` são `font-style: normal`. **Não há arquivo itálico.** O destaque itálico da referência exigiria um itálico real ou aceitaria itálico sintético.
- Licenças OFL já estão ao lado: `LICENSE-fraunces.txt` e `LICENSE-nunito.txt`.

### 2.4 Onde o estilo novo encaixa

- **Landing / hero** (`landing-hero`): hoje é sempre escuro, com foto e overlay, título Fraunces `clamp(1.7rem, 4vw, 2.55rem)` e botões de raio `0.5rem`. É o lugar de maior ganho visual: badge em pílula, título maior, itálico de destaque, CTA em pílula e brilhos vinho/champanhe **somente no tema editorial**, sem obrigar os outros temas a abandonar a foto.
- **Cabeçalho:** já é translúcido via `--kcm-topbar-bg`. No tema novo, baixar a opacidade e usar `backdrop-filter` se ainda não houver.
- **Botões:** a landing usa raio 8px; há pílulas `9999px` em chips do checklist (`category-accordion`) e em mixins. Dá para promover pílula só nos CTAs do tema editorial, sem mudar alvos de toque (mínimo 44px já está em `_variables.scss`).
- **Cards do checklist:** consomem `--kcm-surface-card`, `--kcm-border-color` e texto dos tokens. Trocar tokens basta para a superfície; as cores das respostas **não** vêm do tema.
- **Menu de tema:** já itera `THEME_PRESETS`. Um 5º preset aparece sozinho se o id for aceito pelo tipo e pela persistência.
- **Impressão:** `styles.scss` força fundo branco e texto `#0f172a` em `@media print` para `html.app-dark` e para os `data-theme` atuais. O novo id precisa entrar nessa lista.

### 2.5 Escalas semânticas (não mudam)

Definidas em `src/assets/schemas/checklist-v1.json` e repetidas em `_variables.scss`:

| Nível | Rótulo pt-BR | Cor | Texto sobre a cor | Contraste do texto | Cor como forma sobre `#1C1C1C` |
| --- | --- | --- | --- | --- | --- |
| 0 | Não se aplica / Não responder | `#546E7A` | `#FFFFFF` | 5,40:1 | 3,16:1 |
| 1 | Limite Rígido (Não) | `#D32F2F` | `#FFFFFF` | 4,98:1 | 3,42:1 |
| 2 | Limite Flexível (Ressalvas) | `#F57C00` | `#111827` | 6,56:1 | 6,30:1 |
| 3 | Interesse / Curiosidade | `#FBC02D` | `#111827` | 10,71:1 | 10,29:1 |
| 4 | Gosto | `#388E3C` | `#FFFFFF` | 4,12:1 (já abaixo de 4,5 no próprio chip; não é efeito do tema novo) | 4,14:1 |
| 5 | Favorito | `#7B1FA2` | `#FFFFFF` | 8,20:1 | **2,08:1** |

O roxo do Favorito é escuro demais como **contorno fino** sobre fundo escuro. Na primeira proposta, ele ainda ficava perto da lavanda de marca. Com a paleta Borgonha & Champanhe, a marca e os botões **não usam roxo nem lavanda**, então a escala **5 — Favorito (`#7B1FA2`)** deixa de competir com a cor primária do tema: o matiz é outro (roxo contra borgonha/champanhe). O preenchimento continua precisando de separação do fundo escuro, porque sobre `#141013` a razão é 2,30:1, abaixo de 3:1. Regra: a escala continua sendo um **preenchimento** com o texto/ícone de contraste do schema. Acrescentar um anel de 1px em marfim `#F6EFEA` (16,58:1 sobre `#141013`; 7,21:1 contra o próprio `#7B1FA2`) **sem alterar o hex da escala**.

### 2.6 Pontos em que o visual atual pode evoluir

- A identidade escura padrão de quem não escolheu tema é `dark-red`: azul-ardósia com vermelho. É funcional, mas não é editorial.
- A landing já tem serif (Fraunces), porém os botões são retangulares (8px) e o hero depende de imagem, não de tipografia + brilho.
- O texto da interface é Nunito, arredondada. Combina com produto acolhedor, mas é menos “revista” que uma sans geométrica. Não é obrigatório trocar.
- Bordas do `dark-red` são vermelhas e bem presentes. A referência usa bordas lavanda quase invisíveis.
- Não há grain. Pode entrar só no tema editorial, em opacidade ~3%.

---

## 3. Comparativo estratégico

### Opção A — Novo tema padrão (recomendada)

Criar o tema `velvet` (“Escuro borgonha” / “Bordeaux dark” / “Oscuro burdeos”), com a estrutura editorial escura aveludada e a paleta própria Borgonha & Champanhe, e promovê-lo a padrão **apenas para quem ainda não tem tema salvo**, conforme a decisão D1.

Os quatro temas atuais permanecem, com os mesmos valores, para quem já prefere `sober`, `light`, `dark-mono` ou `dark-red`.

Upgrades estruturais compartilhados, opcionais e discretos, que também elevam os temas existentes **sem trocar a paleta**:

- Hierarquia: títulos de página podem usar a serif de display já existente (Fraunces), não só a landing.
- CTAs principais em pílula, mantendo altura mínima de 44px.
- Superfícies com borda um pouco mais quieta, sem mudar o significado das cores.

Vantagens: não apaga a escolha de quem já usa vermelho ou preto e branco; permite calibrar contraste do editorial com calma; o menu já é orientado a presets.

Custo: um id novo em tipo, persistência, CSS, impressão, i18n e testes. Quem hoje não salvou tema e cai em `dark-red`/`light` pelo SO muda de aparência se o padrão passar a ser `velvet` — por isso D1.

### Opção B — Remodelar os 4 temas existentes

Manter só `sober`, `light`, `dark-mono` e `dark-red`, e redesenhar cada um na direção editorial (serif, pílula, grain, brilho).

Vantagens: o seletor não cresce; não há migração de id.

Desvantagens: `sober` e `dark-mono` são monocromáticos de propósito (“sem cores de destaque”). Pintá-los de borgonha e champanhe quebra essa promessa. `light` e `dark-red` são a identidade vermelha do produto. Remodelar os quatro força todo mundo a aceitar a nova direção, inclusive quem escolheu o visual atual.

### Recomendação

**Opção A.** O estilo de referência é um tema escuro específico, não uma regra para temas claros ou monocromáticos. Um quinto tema preserva acessibilidade de preferência e permite que o editorial seja o padrão de novos visitantes.

### 3.1 O que herdamos de linguagem visual vs. o que mudamos para ter identidade própria do KCM

O pedido posterior foi claro: semelhante e charmoso, **não nos mesmos tons e cores**. O resultado não é clone da referência, nem nas cores nem na marca.

| | Herdado da linguagem visual (estrutura) | Próprio do KCM (cor e marca) |
| --- | --- | --- |
| Tipografia | Serif editorial nos títulos e itálico elegante de destaque | Fraunces, já self-hosted no KCM. Não usar Playfair Display nem DM Sans da referência |
| Forma | Botões em pílula, badge em pílula, cards arredondados, navbar discreta | Marca, logo e textos do Kink Consent Manager |
| Atmosfera | Superfície escura aveludada, brilhos radiais sutis, grain bem sutil, hierarquia limpa, espaço generoso | Fundo obsidiana quente `#141013`, não o cinza `#1C1C1C` |
| Acento de destaque | O gesto do itálico colorido no hero | Champanhe / ouro rosé `#E8C39E`, `#F2D7BA` e `#D9A78B`, não blush-pink `#B76E79` nem lavanda |
| CTA | Pílula com gradiente e brilho no hover | Borgonha `#7C1D3A` → rubi vinho `#A8294F`, não `#4A2C7A` → `#8B6AAE` |
| Brilhos | Halos radiais desfocados | Vinho profundo + âmbar/champanhe. Zero roxo e zero lavanda |
| Bordas | Borda fina e quieta | Champanhe quente `rgba(232, 198, 165, 0.16)` nos cards |
| Escalas | Cores semânticas intactas | Favorito `#7B1FA2` não disputa mais com um acento lavanda |

Diferença em relação ao `dark-red` atual: aquele tema é ardósia fria (`#0b0f16`) com vermelho vivo (`#dc2626`). O editorial novo é obsidiana quente, vinho aveludado e champanhe.


---

## 4. Mapeamento de tokens propostos para `velvet` — paleta Borgonha & Champanhe

Valores propostos depois do ajuste de identidade. Os quatro temas existentes **não mudam** na Opção A, salvo os upgrades estruturais compartilhados (forma, não cor).

| Token | Valor proposto | Contraste relevante | Nota |
| --- | --- | --- | --- |
| `--kcm-surface-bg` | `#141013` | — | Obsidiana quente. Alternativa equivalente: `#131015` (texto primário 16,59:1) |
| `--kcm-surface-card` | `#1E161B` | — | Vinho-carvão. `rgba(42, 22, 32, 0.62)` sobre `#141013` compõe `#22141B` |
| `--kcm-surface-elevated` | `#26151D` | — | Badge e superfície elevada, vinho um pouco mais aberto |
| `--kcm-surface-subtle` | `#2A1C22` | — | Faixas e chips neutros |
| `--kcm-border-color` | `rgba(232, 198, 165, 0.16)` | decorativa | Champanhe quente. A 16% a borda é sutil de propósito e não serve como limite de controle |
| `--kcm-border-strong` | `rgba(232, 195, 158, 0.55)` | 4,16:1 sobre o fundo | Contorno do botão secundário. Perto de 45% o champanhe ainda fica em cerca de 3,2:1 |
| `--kcm-text-primary` | `#F6EFEA` | 16,58:1 no fundo; 15,56:1 no card | Marfim quente |
| `--kcm-text-secondary` | `#C6B7AF` | 9,70:1 no fundo; 9,10:1 no card | Areia / champanhe suave |
| `--kcm-text-muted` | `#A89890` | 6,79:1 no fundo; 6,37:1 no card | Ainda acima de 4,5:1 |
| `--kcm-accent-primary` | `#7C1D3A` | branco sobre ele: 10,03:1 | Borgonha aveludado, início do gradiente |
| `--kcm-accent-primary-hover` | `#6A1832` | branco continua ≥ 4,5:1 | Hover escurece |
| `--kcm-accent-soft` | `rgba(168, 41, 79, 0.22)` | — | Seleção suave em rubi |
| `--kcm-accent-text` | `#E8C39E` | 11,44:1 no fundo; 10,74:1 no card | Champanhe para links, kicker e itálico |
| `--kcm-accent-gradient` | `linear-gradient(90deg, #7C1D3A 0%, #A8294F 100%)` | branco no início 10,03:1; no meio 8,25:1; no fim 6,79:1 | Pior ponto do gradiente: **6,79:1**. Passa AA em toda a extensão |
| `--kcm-on-accent` | `#FFFFFF` | ver gradiente | |
| `--kcm-topbar-bg` | `rgba(20, 16, 19, 0.82)` | — | Navbar quente translúcida |
| `--kcm-ambient-top` | `rgba(124, 29, 58, 0.38)` | — | Aura vinho profundo |
| `--kcm-ambient-bottom` | `rgba(232, 195, 158, 0.16)` | — | Aura âmbar/champanhe |
| `--kcm-shadow-sm` | `0 4px 16px rgba(0, 0, 0, 0.35)` | — | |
| `--kcm-shadow-md` | `0 12px 28px rgba(42, 16, 24, 0.50)` | — | Sombra com viés vinho |
| `--kcm-shadow-lg` | `0 25px 50px -12px rgba(168, 41, 79, 0.28)` | — | Eco do hover dos cards |
| `--kcm-kbd-bg` | `rgba(246, 239, 234, 0.12)` | — | |
| `--kcm-surface-gradient` | `none` | — | Os brilhos ficam nos radiais de ambiente |
| Novo, só no tema | `--kcm-editorial-champagne: #E8C39E` | 11,44:1 | Itálico, badge e detalhes. Claro `#F2D7BA` (13,66:1) e ouro rosé `#D9A78B` (8,85:1) |
| Novo, só no tema | `--kcm-font-display` | — | Fraunces, já local |
| Novo, só no tema | `--kcm-radius-pill: 9999px` | — | CTAs |
| Novo, só no tema | borda do CTA primário | champanhe `#E8C39E`, 11,44:1 | O preenchimento borgonha/rubi contra o fundo fica em 1,88:1 e 2,78:1. A borda champanhe de 1px identifica o botão (≥ 3:1) sem clarear o vinho |

Foco visível proposto: `outline: 2px solid #F2D7BA; outline-offset: 3px` (13,66:1 sobre o fundo).

### Contrastes da nova paleta (Python, WCAG)

| Par | Razão | Critério |
| --- | --- | --- |
| `#F6EFEA` sobre `#141013` | 16,58:1 | AA texto normal |
| `#F6EFEA` sobre `#1E161B` | 15,56:1 | AA texto normal |
| `#C6B7AF` sobre `#141013` | 9,70:1 | AA texto normal |
| `#C6B7AF` sobre `#1E161B` | 9,10:1 | AA texto normal |
| `#A89890` sobre `#141013` | 6,79:1 | AA texto normal |
| `#E8C39E` sobre `#141013` | 11,44:1 | AA texto normal |
| `#F2D7BA` sobre `#141013` | 13,66:1 | AA texto normal |
| `#D9A78B` sobre `#141013` | 8,85:1 | AA texto normal |
| Branco sobre `#7C1D3A` | 10,03:1 | AA texto normal |
| Branco sobre `#A8294F` | 6,79:1 | AA texto normal |
| Branco no meio do gradiente `#922344` | 8,25:1 | AA texto normal |
| Contorno champanhe 55% sobre `#141013` | 4,16:1 | UI ≥ 3:1 |

### Ajustes opcionais nos temas existentes (Opção A, não obrigatórios)

| Tema | Ajuste permitido | O que não fazer |
| --- | --- | --- |
| `light` / `sober` | Pílula nos CTAs da landing; serif nos títulos | Não escurecer o fundo nem trocar o acento |
| `dark-red` | Pílula nos CTAs; manter o vermelho atual | Não substituir esse vermelho pela paleta borgonha/champanhe |
| `dark-mono` | Pílula em contorno, como já é o CTA | Não introduzir borgonha ou champanhe |

---

## 5. Fontes 100% privadas (self-hosted)

| Opção | Display | Corpo | Itálico | Bundle extra estimado | Recomendação |
| --- | --- | --- | --- | --- | --- |
| 1. Usar o que já existe | Fraunces (já em `assets/fonts`) | Nunito (já local) | Não há itálico hoje | 0 KB se não adicionar itálico; itálico sintético é aceitável só no protótipo | Base segura |
| 2. Fraunces itálico local | Fraunces + Fraunces Italic | Nunito | Real | cerca de 60–130 KB (latin + latin-ext), a medir no arquivo baixado | **Preferida** se o destaque itálico for aprovado |
| 3. Playfair Display + DM Sans locais | Playfair Display, mais próxima da referência | DM Sans | Playfair itálico 400 | dois a quatro `woff2` subset latin/latin-ext; ordem de grandeza de 80–200 KB | Só se a aproximação tipográfica for prioridade (D3) |

Regras:

- Baixar os `woff2` e versioná-los no repositório, com a licença OFL ao lado, como já ocorre com Fraunces e Nunito.
- `font-display: swap` e `unicode-range` latin + latin-ext, iguais aos arquivos atuais, para cobrir `pt-BR`, `en-US` e `es-ES`.
- CSP em `frontend/nginx.conf`: `font-src 'self' data:` e `style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style`. Fonte local passa. **Não** liberar `fonts.googleapis.com` nem `fonts.gstatic.com`.
- Não adicionar `<link>` de fonte externa no `index.html`.

---

## 6. Escalas, impressão, exportação e acessibilidade

- **Escalas:** nenhum token de tema deve recolorir `#546E7A`, `#D32F2F`, `#F57C00`, `#FBC02D`, `#388E3C` e `#7B1FA2`. No fundo escuro, chips preenchidos com o texto de contraste do schema. Anel de 1px em `#F6EFEA` no nível 5, sem mudar o preenchimento.
- **Vantagem da paleta nova:** como marca e botões não usam mais roxo/lavanda, a escala **5 — Favorito (`#7B1FA2`)** não compete mais visualmente com a cor primária do tema.

| Nível | Cor | Texto sobre o chip | Chip vs `#141013` | Chip vs card `#1E161B` |
| --- | --- | --- | --- | --- |
| 0 | `#546E7A` | 5,40:1 | 3,49:1 | 3,28:1 |
| 1 | `#D32F2F` | 4,98:1 | 3,79:1 | 3,56:1 |
| 2 | `#F57C00` | 6,56:1 | 6,98:1 | 6,55:1 |
| 3 | `#FBC02D` | 10,71:1 | 11,39:1 | 10,69:1 |
| 4 | `#388E3C` | 4,12:1 (já abaixo de 4,5 no próprio chip; não muda com o tema) | 4,58:1 | 4,30:1 |
| 5 | `#7B1FA2` | 8,20:1 | **2,30:1** — anel `#F6EFEA` | **2,16:1** — anel `#F6EFEA` |
- **Impressão:** incluir `html[data-theme='velvet']` na regra `@media print` que já força fundo `#ffffff` e texto `#0f172a`. A impressão continua clara.
- **Exportação PDF/PNG/CSV/XLSX:** não depende do tema da tela para as cores das escalas (vêm do schema). Não alterar workers de exportação nesta feature.
- **Exportação moderna:** se a feature de colunas/WebP for implementada depois, ela continua com fundo claro próprio. O tema editorial não deve vazar para a captura.
- **Movimento:** a referência anima entrada, flutuação e pulso e não respeita `prefers-reduced-motion`. O KCM já desliga `.landing-reveal` nesse caso. O tema novo deve fazer o mesmo: sem float, sem pulse, sem fade longo.
- **Foco:** manter `:focus-visible` com outline de 2px. No editorial, cor `#F2D7BA`.
- **Contraste AAA:** `ThemeService` não sobrescreve tokens quando `html` tem `app-high-contrast`. O tema novo deve continuar cedendo a esse modo.
- **Alvo de toque:** mínimo de 44px permanece.

---

## 7. i18n do novo tema

| Chave | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `themeVelvetLabel` | Escuro borgonha | Bordeaux dark | Oscuro burdeos |
| `themeVelvetDesc` | Obsidiana quente, serif e destaques em champanhe | Warm obsidian, serif type, champagne accents | Obsidiana cálida, tipografía serif y acentos champán |
| `themeVelvetActive` | Tema Escuro borgonha ativado | Bordeaux dark theme enabled | Tema Oscuro burdeos activado |

Arquivos: `src/assets/i18n/common/pt-BR.json`, `en-US.json` e `es-ES.json`, junto das chaves `themeSober*`, `themeLight*`, `themeDarkMono*` e `themeDarkRed*`.

---

## 8. Decisões em aberto

| Id | Decisão | Sugestão |
| --- | --- | --- |
| D1 | Quem não tem tema salvo passa a ver `velvet`, ou o padrão continua seguindo o SO (`light` / `dark-red`)? | `velvet` só como padrão de primeira visita, sem apagar `kcm_theme_v1` já salvo. Se o SO claro deva continuar claro, mapear só o escuro do SO para `velvet`. |
| D2 | O id é `velvet`, `bordeaux` ou `editorial-dark`? | `velvet` continua válido como id técnico. `bordeaux` descreve melhor a paleta Borgonha & Champanhe, se o nome interno precisar acompanhar a cor. |
| D3 | Display: Fraunces (já local) ou Playfair Display self-hosted? | Fraunces, e adicionar o itálico local se o destaque itálico for aprovado. |
| D4 | Corpo: manter Nunito ou adicionar DM Sans local só no tema editorial? | Manter Nunito, para não misturar métricas nem aumentar o bundle. |
| D5 | O hero da landing troca a foto por brilhos radiais no tema `velvet`, ou mantém a foto com overlay? | Brilhos radiais no `velvet`; foto permanece nos outros temas. |
| D6 | Os upgrades de pílula e serif valem para os quatro temas atuais? | Sim para a forma dos CTAs da landing, se não reduzir o alvo de toque. Não para recolorir esses temas. |
