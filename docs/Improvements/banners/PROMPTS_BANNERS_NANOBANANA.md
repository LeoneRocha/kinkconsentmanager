# Prompts de banners para Nano Banana — Kink Consent Manager (KCM)

> Versão 2, reescrita em 10/12/2026. Estética **BDSM / kink / fetiche**, sensual e cinematográfica, e **um único prompt por banner** que serve mobile e desktop.
> Análise do repositório `C:\git\kinkconsentmanager` somente leitura; nenhum código ou asset foi alterado.
> Objetivo: trocar a arte abstrata atual (SVGs de gradiente) por imagens de **casais adultos e diversos** geradas no Nano Banana (modelo de imagem do Gemini).

---

## 1. Visão geral

### 1.1 O que foi encontrado

A pasta `frontend/src/assets/landing/` tem **3 imagens de banner**, todas SVG abstratas: `hero.svg`, `problem.svg` e `feature-privacy.svg`. Elas são usadas pelos componentes da landing (`frontend/src/app/features/landing/`). Há ainda **1 imagem de compartilhamento social** (`frontend/public/og-image.png`). Os demais PNG/SVG são ícones de marca (favicon, PWA) e não entram como banner (ver apêndice).

As 3 imagens da landing preenchem **12 posições** (hero, 8 slides do carrossel e 3 linhas de recursos), então o mesmo casal apareceria várias vezes. Para cada posição ter um casal e um elemento kink diferentes, o documento traz 13 prompts:

| Grupo | O que é | Quantidade | Exige mudança de código depois? |
|---|---|---|---|
| **A — Slots existentes** | `hero`, `problem`, `featurePrivacy` + `og-image` | 4 banners (B01–B04) | Só trocar a extensão `.svg` → `.webp` em `landing-media.config.ts` (e o alt do OG) |
| **B — Slides do carrossel** que hoje reutilizam imagem | structure, share, revise, conversation, mutual, experience | 6 banners (B05–B10) | Sim: novos slots em `LANDING_MEDIA` e `media` em `landing-story.config.ts` |
| **C — Linhas de recursos** que hoje reutilizam imagem | limits, modes | 2 banners (B11–B12) | Sim: idem, em `landing-features.config.ts` |
| **D — Opcional** | cabeçalho de e-mail transacional | 1 banner (B13) | Sim (template HTML), só se quiser |

**Total: 13 prompts (B01 a B13), um por banner, cada um válido para mobile e desktop.** Não há mais variante mobile separada. **Obrigatórios para trocar o abstrato: B01–B04.**

### 1.2 Mapa de onde cada imagem aparece hoje

| Slot atual (`LANDING_MEDIA`) | Arquivo | Onde aparece hoje |
|---|---|---|
| `hero` | `frontend/src/assets/landing/hero.svg` | Hero da landing (tela cheia); slide *structure*; slide *conversation*; linha de recursos *modes* |
| `problem` | `frontend/src/assets/landing/problem.svg` | Slide *problem*; slide *share*; slide *mutual*; linha de recursos *limits* |
| `featurePrivacy` | `frontend/src/assets/landing/feature-privacy.svg` | Slide *privacy*; slide *revise*; slide *experience*; linha de recursos *privacy* |
| — | `frontend/public/og-image.png` | `<meta og:image>` e `<meta twitter:image>` em `src/index.html` |

As linhas de recursos *export* e *negotiate* usam um painel de ícone (FontAwesome), sem imagem, e não entram neste documento.

### 1.3 Distribuição de representatividade e de dinâmica kink (ninguém se repete)

| ID | Slot / uso | Tipo de casal | Pessoa 1 | Pessoa 2 | Elemento kink | Dinâmica de poder |
|---|---|---|---|---|---|---|
| B01 | Hero (3:2) | Hétero | Mulher **negra**, 30s, cabelo crespo natural, corpo plus size | Homem **latino/pardo**, 30s, barba aparada | Coleira O-ring de couro, punhos de couro, slip de cetim preto, celular do app (clima da sua referência) | Dom suave / sub confiante, negociando no app |
| B02 | Slide *problem* (3:2) | **Gay** | Homem **asiático-oriental** (nipo-brasileiro), 30s | Homem **branco**, 40s, barba cheia | Shibari nos antebraços e tronco sobre camisa escura; anotações soltas e velas | Switch: um amarra o outro com cuidado |
| B03 | Slide/linha *privacy* (3:2) | **Lésbico** | Mulher **indígena**, 40s (domme) | Mulher **do Oriente Médio** (libanesa-brasileira), 30s | Venda de seda preta, velas, chicote curto apoiado na mão, cortinas fechadas | Domme e sub |
| B04 | OG / social (16:9 → 1200×630) | Hétero **60+** | Homem **sul-asiático**, 60s, barba grisalha | Mulher **sul-asiática**, 60s, cabelo grisalho | Aftercare: manta macia, coleira de couro com argola, robe de cetim | Domme madura e sub carinhoso, aftercare |
| B05 | Slide *structure* (3:2) | **Mulher trans + homem cis** | Mulher **trans latina**, 30s (domme) | Homem **negro**, 40s | Corset de couro, guia (leash) solta presa à coleira dele, tablet | Domme trans e sub masculino |
| B06 | Slide *share* (3:2) | Hétero | Mulher **filipina**, 30s, **cadeirante** (domme) | Homem **branco**, 50s, careca, óculos | Latex/PVC preto brilhante, coleira, celular entregue "com critério" | Domme cadeirante e sub |
| B07 | Slide *revise* (3:2) | **Não-binário** | Pessoa **negra** não-binária, fim dos 20 | Pessoa **branca** não-binária, 30s | Aftercare: manta, corda de juta enrolada, leves marcas de corda acariciadas nos antebraços | Switch / aftercare |
| B08 | Slide *conversation* (3:2) | **Bissexual** | Mulher **branca ruiva**, fim dos 20, corpo curvilíneo | Homem **árabe-brasileiro**, fim dos 20 | Corset de renda preta, meia arrastão, choker com argola, cordas de seda, velas | Curiosos, negociando, ainda sem papéis definidos |
| B09 | Slide *mutual* (3:2) | **Lésbico 50+** | Mulher **negra**, 50s, locs grisalhos (domme) | Mulher **branca**, 60s, **prótese na perna** | Arnês de couro, punhos sobre a mesa lateral, luz vermelha | Domme e sub maduras |
| B10 | Slide *experience* (3:2) | **Gay maduro** | Homem **latino**, 60s, grisalho | Homem **tailandês**, 50s | Cruz de Santo André ao fundo, arnês de couro, coleira, sala de jogos (playroom) | Casal experiente, switch |
| B11 | Linha *limits* (3:2) | Hétero | Mulher **chinesa-brasileira**, fim dos 20, baixa estatura (domme) | Homem **birracial**, fim dos 20, **aparelho auditivo** | Três cartões verde/âmbar/vermelho (sim/talvez/não), punhos, coleira, chicote curto na mesa | Domme e sub negociando limites |
| B12 | Linha *modes* (3:2) | Hétero 40+ | Homem **indígena**, 40s, cabelo longo | Mulher **branca**, 40s, corpo atlético | Corda shibari no torso dele sobre camisa, ela de arnês de couro e botas, playroom | Switch |
| B13 | E-mail (opcional, 21:9 → 3:1) | Hétero | Homem **sul-asiático**, 30s | Mulher **mestiça (parda)**, 30s, cacheada | Aftercare: manta, coleira de veludo com argola, luz de vela | Acolhimento após a cena |

**Contagem (26 pessoas em 13 banners):**
- **Casais:** hétero 6 · gay 2 · lésbico 2 · bissexual 1 · trans/cis 1 · não-binário 1.
- **Dinâmicas:** domme feminina 6 (B03, B04, B05, B06, B09, B11) · switch 4 (B02, B07, B10, B12) · dom suave hétero 1 (B01) · sem papéis definidos 2 (B08, B13).
- **Etnias:** negra 4 · latina/parda 4 · branca 6 · asiática 4 · sul-asiática 3 · Oriente Médio 2 · indígena 2 · birracial 1.
- **Deficiência:** cadeira de rodas (B06), prótese de perna (B09), aparelho auditivo (B11).
- **Idades:** todos 25+. Os que antes estavam como "20s" passaram a "fim dos 20".

> **Atenção:** orientação sexual, identidade de gênero e papéis dom/sub não são "provados" por uma foto. O prompt mostra a dinâmica por postura e acessórios. Evite estereótipos visuais.

---
## 2. Guia de estilo compartilhado

### 2.1 Clima e estilo do conjunto

**Fotografia editorial de boudoir e moda fetiche, cinematográfica, escura, sensual e provocante, porém de bom gosto.** Referência de clima: a imagem que você gerou — quarto azul-marinho escuro, abajur âmbar quente na cabeceira, mulher de slip de cetim preto com coleira O-ring de couro e punhos de couro, homem de camisa escura com pulseira de couro, os dois sentados na cama, próximos, olhando juntos o celular do app de consentimento.

A partir dessa base, cada banner empurra o kink um pouco mais, com um elemento e uma dinâmica próprios (shibari, arnês, látex, corset, venda, guia, chicote, cruz de Santo André ao fundo, aftercare), sempre com **consentimento visível**: olhares confiantes, sorrisos, calma.

**Limites rígidos (para o Nano Banana não recusar e para uso em landing pública e OG):**
- todos claramente adultos (25+);
- lingerie, couro e látex permitidos, mas **sem** genitais expostos, **sem** mamilos expostos e **sem** atos sexuais;
- sem sangue ou ferimentos;
- sem texto, logos ou marcas d'água;
- expressões relaxadas e confiantes.

Use vocabulário sugestivo e elegante ("sensual, provocative, editorial boudoir", "fetish fashion", "playroom") em vez de palavras explícitas.

### 2.2 Paleta

| Uso | Hex |
|---|---|
| Fundo azul-marinho escuro (sombras, quarto) | `#0f172a` (também `#1e293b`, `#020617`) |
| Luz de acento vermelha / crimson | `#dc2626` (também `#b91c1c`, `#7f1d1d`) |
| Realces claros (cetim, pele iluminada) | `#f8fafc` |
| Luz âmbar quente do abajur / velas | tons âmbar/dourado quentes |
| Rosa/carmesim da marca (favicon, e-mails) | `#e11d48` |

### 2.3 Frase de estilo (idêntica em todos os prompts)

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older.
```

### 2.4 Dicas para o Nano Banana

1. **Gere B01 primeiro** e aprove o clima. Nos demais, anexe B01 (ou a sua imagem de referência) e escreva: *"Match only the lighting, color grade, boudoir mood and photographic style of the attached reference. The people, the kink element and the setting details must be different."*
2. **Não altere a frase de estilo** nem a frase de zona segura; mude só a cena, as pessoas e o elemento kink.
3. Se o modelo recusar ou suavizar, troque termos por mais suaves ("leather collar", "rope art", "fetish fashion editorial") e reforce "tasteful, non-explicit, fully covered".
4. Gere 4 variações por prompt. Confira mãos, dedos, cordas, coleiras, guias, cadeira de rodas, prótese e aparelho auditivo.
5. Para ajustes, use edição conversacional ("make the red light stronger", "move the couple slightly to the center").
6. **Texto nunca vem da IA.** Logo e título do OG/e-mail são colocados depois.
7. Se sair em ~1K, faça upscale (Nano Banana Pro 2K/4K ou outro upscaler).
8. **Landing pública, lojas de apps e redes sociais** podem restringir imagens com estética BDSM/lingerie. Revise cada resultado e considere que o site já declara `rating: adult` no `index.html`.

### 2.5 Um prompt para mobile e desktop: regra da zona segura

Todas as imagens da landing são `<img>` com `object-fit: cover`: a imagem é cortada para preencher a caixa. Um único arquivo precisa sobreviver a cortes bem diferentes:

| Posição | Desktop | Mobile | O que sobra da imagem (largura) |
|---|---|---|---|
| **Hero** (tela cheia; retrato no celular) | ≈ 1,6:1 | 390×844 ≈ 0,46:1 | **≈ 31% central** no celular (fonte 3:2) |
| Slides do carrossel | ≈ 1,5:1 | ≈ 1,3:1 (tablet ≈ 1,1:1) | ≈ 73–100% |
| Linhas de recursos | ≈ 1,7:1 | ≈ 1,56:1 | ≈ 90–100% |
| OG 1200×630 | 1,91:1 | alguns apps cortam para 1:1 | ≈ 52% no corte quadrado |

**Regra escolhida:**
- **Hero (B01):** gerar em **3:2** (1800×1200). É o melhor compromisso: no celular em retrato sobra ~31% da largura central (em 16:9 sobraria ~26%, em 21:9 ~20%); no desktop (≈ 1,6:1) sobra ~94% da altura. O casal fica **compacto e bem junto, no terço central da largura** (≈ 35–65%), com fundo atmosférico escuro nas laterais.
- **OG (B04):** gerar em **16:9** (1920×1080) e cortar para 1,91:1 (1200×630). No corte quadrado de alguns apps sobra ~52% central; o casal fica no centro.
- **Cartões (B02, B03, B05–B12):** gerar em **3:2**. Os cortes laterais são leves; o corte vertical chega a ~12% em cima e embaixo. Zona segura: **terço central da largura** e **70% central da altura**.
- **E-mail (B13):** gerar em **21:9** e cortar para **3:1**.
- **`object-position`:** `center center` para todos os `<img>` (é o padrão atual do hero). Opcional no hero: `center 70%`, se quiser descer o casal em relação ao texto centralizado.

> **Atenção ao hero:** o texto do hero ("Crie seu checklist para sua negociação.", botões) fica **centralizado** por cima da imagem, e há um overlay escuro de ~60–90%. Se o casal estiver no centro, o texto pode cobrir os rostos, principalmente no celular. Alternativa sem mudar o prompt: `object-position: center 70%` (mostra a parte de baixo) e suavizar o overlay. Está listado nas dúvidas.

### 2.6 Exportação e nomes

- **Formato:** WebP (qualidade ~75–80) na landing; OG em **PNG**; e-mail em JPEG.
- **Peso alvo:** hero ~300–500 KB; seções ~150–250 KB; OG < 600 KB.
- **Pasta:** `frontend/src/assets/landing/`.

| ID | Arquivo atual | Arquivo novo | Observação |
|---|---|---|---|
| B01 | `src/assets/landing/hero.svg` | `src/assets/landing/hero.webp` | trocar a extensão em `landing-media.config.ts` |
| B02 | `src/assets/landing/problem.svg` | `src/assets/landing/problem.webp` | idem |
| B03 | `src/assets/landing/feature-privacy.svg` | `src/assets/landing/feature-privacy.webp` | idem |
| B04 | `public/og-image.png` | `public/og-image.png` | mesmo caminho e nome |
| B05 | — | `src/assets/landing/story-structure.webp` | novo slot `storyStructure` |
| B06 | — | `src/assets/landing/story-share.webp` | novo slot `storyShare` |
| B07 | — | `src/assets/landing/story-revise.webp` | novo slot `storyRevise` |
| B08 | — | `src/assets/landing/story-conversation.webp` | novo slot `storyConversation` |
| B09 | — | `src/assets/landing/story-mutual.webp` | novo slot `storyMutual` |
| B10 | — | `src/assets/landing/story-experience.webp` | novo slot `storyExperience` |
| B11 | — | `src/assets/landing/feature-limits.webp` | novo slot `featureLimits` |
| B12 | — | `src/assets/landing/feature-modes.webp` | novo slot `featureModes` |
| B13 | — | URL pública (ex.: `/assets/email/header.jpg`) | opcional |

---
## 3. Banners

### B01 — Hero da landing (slot `hero`)

- **Arquivo atual:** `frontend/src/assets/landing/hero.svg` — SVG 1920×1080 abstrato: degradê ardósia (`#0f172a → #1e293b → #111827`), brilhos vermelhos (`#7f1d1d`, `#b91c1c`), onda escura na base e linhas finas curvas.
- **Onde aparece:** rota `/`, componente `landing-hero` (`landing-hero.component.html/.scss`); `<img class="landing-hero__img">` com `object-fit: cover` e `object-position: center`, atrás de `.landing-hero__overlay`.
- **Overlay do código:** escurece a foto em ≈ 60–90%, mais embaixo.
- **Texto sobreposto (centralizado):** marca "Kink Consent Manager", título **"Crie seu checklist para sua negociação."**, subtítulo "Checklist privado de práticas e fetiches BDSM, com limites e acordos consentidos — sem conta ou com conta, você decide. Acordos mais claros, sem improviso.", botões **Iniciar checklist** e **Entrar**, microtexto de privacidade.
- **Contexto/mensagem:** a primeira impressão do app: limites e desejos combinados com estrutura, privacidade e confiança. A imagem deve dizer "kink consensual, adulto, elegante": um casal com estética BDSM negociando junto no app, com olhares tranquilos e cúmplices.
- **Elemento kink:** coleira O-ring de couro, punhos de couro, slip de cetim preto, quarto azul-marinho com abajur âmbar e luz vermelha (o clima da sua referência).
- **Dinâmica:** dom suave e sub confiante; os dois negociam no celular do app.
- **Pessoas:** casal hétero — mulher negra, 30s, cabelo crespo natural, corpo plus size, de slip de cetim preto com coleira e punhos de couro + homem latino/pardo, 30s, barba aparada, camisa escura e pulseira de couro.

**Tamanho e cortes (um único arquivo):**
- **Gerar:** **3:2** → **1800×1200** (WebP).
- **Desktop (≈ 1,6:1):** corta ~3% em cima e embaixo (sobra ~94% da altura).
- **Mobile (390×844, ≈ 0,46:1):** corta muito as laterais; sobra só **~31%** da largura central. Por isso o casal fica compacto no centro.
- **`object-position` recomendado:** `center center`. Opcional `center 70%` se o texto central cobrir os rostos.

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. A dark navy bedroom at night with a warm amber bedside lamp and a deep crimson-red accent light glowing on the wall. In the exact center of the frame, sitting very close together on a large bed with dark satin sheets: a Black woman in her 30s with natural voluminous curly hair and a full-figured, plus-size body, wearing a black satin slip, a black leather O-ring collar and black leather wrist cuffs; and a Brazilian Latino man in his 30s with short dark hair and a neatly trimmed beard, wearing a dark button-up shirt with a leather wristband, his arm gently around her shoulders. They lean toward each other and look together at a phone held between them, the screen turned away showing only a soft glow, as if negotiating their limits in a consent app; both have relaxed, trusting, sensual smiles and a quiet complicity. Composition for responsive cropping: the couple is centered and tightly framed within the middle third of the image width, with generous dark atmospheric background extending on the left and right for mobile and desktop object-fit cover cropping; keep heads, hands and key props inside that central band and away from the outer edges. The couple occupies no more than 28% of the image width, with the left and right sides a dim, softly blurred bedroom with lamp bokeh, deep navy shadows and a faint crimson glow, and calm low-detail space above them for a centered headline. Mid-key exposure, slightly brighter than usual because a dark overlay will be applied later. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B02 — Slide "O desafio" (slot `problem`)

- **Arquivo atual:** `frontend/src/assets/landing/problem.svg` — SVG 1200×900 abstrato: fundo `#1e293b → #0f172a`, brilho vermelho, três retângulos finos (papéis soltos) e curva `#fca5a5`.
- **Onde aparece:** `/` → `landing-story-band`, slide `problem` (1º). Hoje também em *share*, *mutual* e na linha *limits*.
- **Texto sobreposto:** nenhum (o texto fica na coluna ao lado).
- **Contexto/mensagem:** "Consentimento frágil começa quando o acordo some no meio do caminho." Anotações soltas, threads intermináveis, dúvida. "O Kink Consent Manager existe para centralizar esse registro."
- **Elemento kink:** shibari nos antebraços e tronco **sobre camisa escura**; anotações soltas e velas na mesa; o celular do app como registro único.
- **Dinâmica:** casal **gay**, switch: um termina de amarrar o outro com cuidado, os dois conferem o app.
- **Pessoas:** homem asiático-oriental (nipo-brasileiro), 30s + homem branco, 40s, barba cheia.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200** (WebP). Desktop do carrossel ≈ 1,5:1 (quase sem corte); celular ≈ 1,3:1 e tablet ≈ 1,1:1 (corte lateral leve, sobra ≈ 73–85%). **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. Two men in a dim private playroom-bedroom with dark navy walls, candlelight and a warm amber lamp, and a crimson-red accent light in the background. A Japanese-Brazilian man in his 30s with short black hair and round glasses, wearing a dark fitted shirt with an elegant shibari rope harness of natural jute rope tied over the shirt across his chest and forearms, and a white man in his 40s with a full brown beard, wearing a black leather harness over a dark shirt, who is gently finishing a knot on the other's forearm. On the low table in front of them, loose scattered notes and sticky notes lie around a single phone whose screen faces away with a soft glow, hinting at scattered agreements now gathered in one place. They exchange a calm, trusting look and a small smile, focused and intimate. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B03 — Slide "Controle" e linha "Dados sob sua decisão" (slot `featurePrivacy`)

- **Arquivo atual:** `frontend/src/assets/landing/feature-privacy.svg` — SVG 1200×900 abstrato: fundo ardósia, contorno de escudo, círculo com "+" coral.
- **Onde aparece:** `/` → slide `privacy` do carrossel **e** linha de recursos `privacy` (invertida). Hoje também em *revise* e *experience*.
- **Texto sobreposto:** nenhum.
- **Contexto/mensagem:** "Fique só no aparelho — ou sincronize com intenção." / "Dados sob sua decisão. Aparelho primeiro. Conta opcional." Privacidade, controle, segurança.
- **Elemento kink:** venda de seda preta, velas, chicote curto apoiado na mão da domme, cortinas fechadas (privacidade).
- **Dinâmica:** domme e sub — mulher indígena, 40s, domme; mulher do Oriente Médio, 30s, sub com a venda levantada na testa, sorrindo.
- **Pessoas:** casal **lésbico**.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Desktop ≈ 1,5:1 (carrossel) e ≈ 1,7:1 (linha de recursos, corta ~12% em cima e embaixo); celular ≈ 1,3–1,56:1. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. Two women in a private, secluded bedroom with heavy dark curtains fully drawn, candlelight, a warm amber lamp and a crimson-red accent light, deep navy shadows. An Indigenous Brazilian woman in her 40s with long straight black hair, a confident domme, wearing a black leather corset-style top and a leather choker, holds a short leather riding crop loosely resting in one hand and a black silk blindfold in the other. A Lebanese-Brazilian woman in her 30s with dark wavy shoulder-length hair, wearing a black satin robe over a lace bodysuit with a velvet choker, has the blindfold pushed up on her forehead and smiles serenely, relaxed and trusting. They sit close on a bed, foreheads almost touching, a phone lying face down between them, conveying privacy, control and safety. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B04 — Imagem de compartilhamento social / Open Graph (`og-image.png`)

- **Arquivo atual:** `frontend/public/og-image.png` — PNG 1200×630, 770 KB. Não consegui abrir a imagem; pelos pixels, fundo ameixa muito escuro com elemento carmesim; o `alt` fala de "ícone de usuário estilizado com chifres e rabo".
- **Onde aparece:** `src/index.html` → `og:image` e `twitter:image`. Prévia em WhatsApp, Telegram, X, Facebook, LinkedIn.
- **Texto sobreposto:** nenhum no código; logo e título ("Kink Consent Manager — Checklist de Limites e Consentimento") podem ser adicionados depois. Mantenha as laterais escuras.
- **Contexto/mensagem:** ferramenta séria, segura e acolhedora de consentimento e limites, com estética kink adulta.
- **Elemento kink:** aftercare — manta macia, coleira de couro com argola, robe de cetim, luz de abajur e vermelho.
- **Dinâmica:** domme madura e sub carinhoso em aftercare.
- **Pessoas:** casal hétero 60+ — homem sul-asiático, 60s, barba grisalha + mulher sul-asiática, 60s, cabelo grisalho.

**Tamanho e cortes:** **Gerar 16:9** → **1920×1080**, depois **cortar para 1,91:1 (1920×1008)** e **redimensionar para 1200×630**. Alguns apps cortam para 1:1 (sobra ~52% central). O casal fica compacto no centro. **`object-position`: `center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. An elegant older couple in aftercare, cuddled on a large bed with dark satin sheets and a soft cream blanket, in a dark navy bedroom with a warm amber bedside lamp and a crimson-red accent light. An Indian-descent woman in her 60s with silver hair in a loose bun and gold earrings, a mature confident domme, wearing a black satin robe and a black leather collar with an O-ring, holds her partner close. An Indian-descent man in his 60s with a neat grey beard, wearing a dark shirt with a leather wristband, rests his head against her shoulder, wrapped in the blanket. They smile warmly with their eyes half closed, peaceful, trusting and sensual, a phone resting on the blanket with its screen facing away. Composition for responsive cropping: the couple is centered and tightly framed within the middle third of the image width, with generous dark atmospheric background extending on the left and right for mobile and desktop object-fit cover cropping; keep heads, hands and key props inside that central band and away from the outer edges. Keep both people away from the top and bottom 10% of the frame. Aspect ratio 16:9, landscape, to be cropped to 1.91:1.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B05 — Slide "Registro" (novo slot `storyStructure`)

- **Hoje usa:** `hero.svg` — slide `structure` em `landing-story.config.ts`.
- **Onde aparece:** `/` → carrossel, 2º slide. Sem texto sobreposto.
- **Contexto/mensagem:** "Um painel único em vez de versões conflitantes." Modos guiado, clássico ou completo. "Com o mesmo painel aberto, a gente parou de brigar sobre o que 'achava' que tinha sido dito."
- **Elemento kink:** corset de couro, coleira com guia (leash) solta, quarto/playroom escuro.
- **Dinâmica:** mulher trans latina, 30s, **domme**, segura a guia solta; homem cis negro, 40s, **sub** de coleira. Os dois olham o mesmo tablet.
- **Código (depois):** novo slot `storyStructure`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Desktop ≈ 1,5:1; celular ≈ 1,3:1; tablet ≈ 1,1:1. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. A Latina trans woman in her 30s with long wavy chestnut hair, a confident elegant domme, wearing a black leather corset over a sheer long-sleeve lace top and leather gloves, and a Black cis man in his 40s with short hair and a salt-and-pepper beard, wearing a black leather collar with an O-ring and an open dark shirt with a leather chest harness. She loosely holds a leather leash attached to his collar, relaxed and unhurried, while both sit close on a velvet chaise and look together at a tablet whose screen is turned away with a soft glow, as if checking one shared record. They share a calm, complicit smile. Dark navy playroom with warm amber lamp light and a crimson-red accent light. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B06 — Slide "Troca" (novo slot `storyShare`)

- **Hoje usa:** `problem.svg` — slide `share`.
- **Onde aparece:** `/` → carrossel, 4º slide. Sem texto sobreposto.
- **Contexto/mensagem:** "Compartilhe o essencial — e retire o acesso quando quiser." Link protegido, controle do acesso. "Um link objetivo encerrou dias de mensagens cruzadas."
- **Elemento kink:** látex/PVC preto brilhante, coleira, celular entregue "com critério".
- **Dinâmica:** mulher filipina, 30s, **cadeirante**, **domme** de látex, entrega o celular; homem branco, 50s, sub, recebe com atenção e respeito.
- **Código (depois):** novo slot `storyShare`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Mesmos cortes do B05. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. A Filipina woman in her 30s with a sleek black bob, a wheelchair user and a confident domme, wearing a glossy black latex catsuit with long sleeves and a black leather collar with an O-ring, sits in her manual wheelchair in a dark navy playroom. She extends a phone toward a white man in his 50s, bald, with round glasses and a short grey beard, wearing a black leather harness over a dark shirt and leather wrist cuffs, who kneels comfortably on a cushion beside her and receives it attentively, with respect. The phone screen faces away with a soft glow. Both share a warm, knowing, sensual smile, she clearly in control of what she shares. Warm amber lamp light and a crimson-red accent light, the wheelchair clearly and naturally visible with accurate proportions. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B07 — Slide "Atualização" (novo slot `storyRevise`)

- **Hoje usa:** `feature-privacy.svg` — slide `revise`.
- **Onde aparece:** `/` → carrossel, 5º slide. Sem texto sobreposto.
- **Contexto/mensagem:** "Preferências evoluem. O registro precisa acompanhar." Reabrir o painel, ajustar respostas, consentimento contínuo. "O que era firme ontem pode ficar em pausa amanhã."
- **Elemento kink:** aftercare — manta, corda de juta enrolada ao lado, leves marcas de corda acariciadas nos antebraços (sem ferimento), luz quente.
- **Dinâmica:** casal **não-binário**, switch, aftercare.
- **Pessoas:** pessoa negra não-binária, fim dos 20 + pessoa branca não-binária, 30s.
- **Código (depois):** novo slot `storyRevise`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Mesmos cortes do B05. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. Two non-binary adults in gentle aftercare on a bed with dark sheets and a soft knitted blanket, in a dark navy bedroom with warm amber lamp light and a faint crimson-red glow. A Black non-binary person in their late 20s with short bleached-blond curly hair and a slim androgynous build, wearing a black satin robe and a thin leather choker, and a white non-binary person in their 30s with a buzz cut, a small septum piercing and discreet forearm tattoos, wearing a loose black silk shirt with a leather wristband. A coil of natural jute rope rests on the blanket beside them; one tenderly caresses the other's forearm where faint, harmless rope impressions remain. A phone lies nearby with its screen facing away. They look at each other with calm, caring, trusting smiles, relaxed and intimate. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B08 — Slide "Abertura" (novo slot `storyConversation`)

- **Hoje usa:** `hero.svg` — slide `conversation`.
- **Onde aparece:** `/` → carrossel, 6º slide. Sem texto sobreposto.
- **Contexto/mensagem:** "Quando a curiosidade existe, mas o começo da conversa trava." Um ponto de partida concreto, sem forçar o clima. "Em vez de 'talvez um dia…', abrimos o painel e falamos do que já estava marcado."
- **Elemento kink:** corset de renda preta, meia arrastão, choker com argola, cordas de seda, velas.
- **Dinâmica:** casal **bissexual** curioso, ainda sem papéis definidos; a conversa começa pelo app.
- **Pessoas:** mulher branca ruiva, fim dos 20, corpo curvilíneo + homem árabe-brasileiro, fim dos 20.
- **Código (depois):** novo slot `storyConversation`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Mesmos cortes do B05. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. A white woman in her late 20s with wavy red hair, freckles and a curvy body, wearing a black lace corset over a satin slip, fishnet stockings and a velvet choker with a small O-ring, and an Arab-Brazilian man in his late 20s with dark curly hair and light stubble, wearing a dark silk shirt open at the collar with a leather wristband. They sit facing each other on a bed with dark satin sheets, a little shy but curious, smiling and laughing softly as they look together at a phone held between them, its screen turned away with a soft glow, as if finally opening a conversation they had postponed. A coil of soft silk rope and candles on the bedside table, warm amber lamp light, crimson-red accent light, deep navy walls. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B09 — Slide "Sobreposição" (novo slot `storyMutual`)

- **Hoje usa:** `problem.svg` — slide `mutual`.
- **Onde aparece:** `/` → carrossel, 7º slide. Sem texto sobreposto.
- **Contexto/mensagem:** "Compare marcações reais, não suposições." Interesses em comum aparecem; nada é revelado até você decidir compartilhar. "Descobrimos sobreposições que a gente nunca tinha colocado na mesa."
- **Elemento kink:** arnês de couro, punhos de couro sobre a mesa lateral, luz vermelha.
- **Dinâmica:** casal **lésbico 50+** — mulher negra, 50s, **domme**; mulher branca, 60s, com **prótese na perna**, sub. Comparam dois celulares, surpresa boa.
- **Código (depois):** novo slot `storyMutual`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Mesmos cortes do B05. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. Two mature women sitting close on a dark velvet sofa in a dim navy playroom with warm amber lamp light and a strong crimson-red accent light. A Black woman in her 50s with long grey-and-black locs and bold round earrings, a confident domme, wearing a black leather harness over a satin blouse and a leather collar. A white woman in her 60s with a short silver haircut, wearing a black lace bodysuit under a sheer robe, leather wrist cuffs, and a modern below-the-knee prosthetic leg that is visible and naturally drawn. Each holds a phone tilted away from the camera, and they lean toward each other laughing in delighted, sensual surprise as they compare, discovering shared interests. A pair of leather cuffs rests on the side table. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B10 — Slide "Percursos" (novo slot `storyExperience`)

- **Hoje usa:** `feature-privacy.svg` — slide `experience` (último).
- **Onde aparece:** `/` → carrossel, 8º slide. Sem texto sobreposto.
- **Contexto/mensagem:** "Útil no primeiro mapeamento e na renegociação madura." Para quem está começando e para quem negocia há anos. "Virou a referência que consultamos antes de montar a sessão."
- **Elemento kink:** cruz de Santo André desfocada ao fundo, arnês de couro, coleira, sala de jogos (playroom).
- **Dinâmica:** casal **gay maduro**, experiente, switch.
- **Pessoas:** homem latino, 60s, grisalho + homem tailandês, 50s.
- **Código (depois):** novo slot `storyExperience`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Mesmos cortes do B05. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. Two experienced mature men in a stylish dark private playroom: a Latino man in his 60s with short grey hair and a mustache, wearing a black leather chest harness over a dark shirt and a leather collar, and a Thai man in his 50s with short black hair graying at the temples, wearing a black leather harness with O-rings and leather wrist cuffs. Behind them, softly out of focus, stands a wooden St. Andrew's cross against a dark navy wall, lit by a crimson-red accent light, with warm amber lamp light on the couple. They sit shoulder to shoulder on a leather bench looking together at a tablet, its screen turned away with a soft glow, one's hand resting affectionately over the other's, with calm, complicit, sensual smiles of long-trusted partners planning a scene. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B11 — Linha de recursos "Preferências e limites" (novo slot `featureLimits`)

- **Hoje usa:** `problem.svg` — linha `limits` em `landing-features.config.ts`.
- **Onde aparece:** `/` → `landing-features`; imagem à direita do texto no desktop, abaixo no celular. Sem texto sobreposto.
- **Contexto/mensagem:** "Sim, talvez e não — registrados de forma legível." Escalas objetivas; os dois consultam o mesmo registro.
- **Elemento kink:** três cartões verde/âmbar/vermelho (sim/talvez/não, sem letras), punhos de couro, coleira, chicote curto na mesa.
- **Dinâmica:** mulher chinesa-brasileira, fim dos 20, **domme**; homem birracial, fim dos 20, **sub**, com aparelho auditivo. Negociam limites.
- **Código (depois):** novo slot `featureLimits`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Linha de recursos desktop ≈ 1,7:1 (corta ~12% em cima e embaixo); celular ≈ 1,56:1. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. A Chinese-Brazilian woman in her late 20s with a petite build and a long black ponytail, a confident playful domme, wearing a black latex-look dress with a leather corset belt and a choker with an O-ring, and a mixed-race (Black and white) man in his late 20s with short curly hair and a visible modern behind-the-ear hearing aid, wearing a black leather harness over a dark shirt and leather wrist cuffs. They sit across a low dark table in a dim navy playroom lit by warm amber lamp light and a crimson-red accent light. On the table lie three blank cards in green, amber and red with no writing, a pair of leather cuffs and a short riding crop resting beside them. She gestures toward the cards with a teasing smile while he looks at her attentively, listening closely, both relaxed and trusting, clearly negotiating limits together. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B12 — Linha de recursos "Ritmos de preenchimento" (novo slot `featureModes`)

- **Hoje usa:** `hero.svg` — linha `modes`, invertida (imagem à esquerda no desktop).
- **Onde aparece:** `/` → `landing-features`. Sem texto sobreposto.
- **Contexto/mensagem:** "Guiado, clássico ou visão ampla. Prefira passos curtos quando quiser foco, ou o painel inteiro quando precisar de panorama."
- **Elemento kink:** shibari no torso dele sobre camisa escura; ela de arnês de couro e botas; playroom.
- **Dinâmica:** switch — casal hétero 40+: homem indígena, 40s, cabelo longo + mulher branca, 40s, corpo atlético.
- **Código (depois):** novo slot `featureModes`.

**Tamanho e cortes:** **Gerar 3:2** → **1800×1200**. Mesmos cortes do B11. **`object-position`: `center center`.**

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. An Indigenous man in his 40s with long straight black hair tied back, wearing a dark fitted shirt with an elegant shibari rope harness of natural jute rope tied over it around his chest and arms, and a white athletic woman in her 40s with a short silver-grey pixie cut and strong shoulders, wearing a black leather harness bodysuit with long sleeves and tall leather boots. In a dark navy private playroom with warm amber lamp light and a crimson-red accent light, he sits on a leather bench focused on a small phone in his hands (screen facing away, soft glow), while she stands close beside him with one hand on his shoulder, looking at a tablet she holds, also facing away. Two different rhythms, one shared record: they exchange a confident, sensual, complicit smile. Composition for responsive cropping: subjects centered, framed within the middle third of the image width and the middle 70% of the height, generous dark negative space on left and right and some room above and below for mobile and desktop object-fit cover cropping. Aspect ratio 3:2, landscape.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
### B13 — Cabeçalho de e-mail transacional (opcional, novo)

- **Hoje:** não existe. Os templates (`tamplateemail/kcm_*/*.html`) têm só o logo 192×192 em base64 num cabeçalho `#0a0a0a` com borda `#e11d48`, tabela de 600 px.
- **Onde apareceria:** topo dos e-mails. Largura útil 600 px; logo centralizado em HTML.
- **Contexto/mensagem:** acolhimento e confiança (boas-vindas, recuperação de senha, 2FA).
- **Elemento kink:** aftercare — manta, coleira de veludo com argola, luz de vela e vermelho.
- **Dinâmica:** acolhimento após a cena, sem papéis marcados.
- **Pessoas:** casal hétero — homem sul-asiático, 30s + mulher mestiça (parda), 30s, cacheada.

**Tamanho e cortes:** **Gerar 21:9** → cortar para **3:1** → **1200×400** (exibido a 600×200). Casal compacto no centro; porém o logo do e-mail também é centralizado — se conflitar, ver dúvidas. Hospedar em URL pública; JPEG ≤ 80 KB.

**Prompt (EN):**

```text
Cinematic editorial boudoir and fetish-fashion photograph with a moody, sensual, provocative but tasteful atmosphere, shot on a full-frame camera with a 50mm lens at f/1.8, shallow depth of field, in a dark navy bedroom or private playroom, warm amber bedside lamp light blended with a deep crimson-red accent light (#dc2626), deep navy shadows (#0f172a), soft off-white highlights (#f8fafc), rich textures of black leather, satin, lace, latex and rope, fine film grain, authentic skin texture, realistic proportions, intimate and trusting mood between consenting adult partners, all people clearly adults aged 25 or older. A wide, calm aftercare banner: a South Asian man in his 30s with short black hair and a light beard, wearing a dark shirt with a leather wristband, and a mestiça (brown-skinned Brazilian) woman in her 30s with a slim build and voluminous curly dark-brown hair, wearing a black satin robe and a black velvet collar with a small O-ring. They are wrapped together in a soft dark blanket on a bed, her head resting against his shoulder, both smiling gently with eyes half closed, sensual, peaceful and safe. Candlelight, warm amber lamp light and a faint crimson-red glow, deep navy background. Composition for responsive cropping: the couple is centered and tightly framed within the middle third of the image width, with generous dark atmospheric background extending on the left and right for mobile and desktop object-fit cover cropping; keep heads, hands and key props inside that central band and away from the outer edges. Keep subjects away from the top and bottom 12% of the frame. Aspect ratio 21:9, ultra-wide, to be cropped to 3:1.
```

**Negative / evitar** (cole no final do prompt ou no campo de restrições):

```text
No text, no letters, no numbers, no logos, no watermarks, no captions, no readable writing on screens or papers (screens show only a soft abstract glow or face away from camera), no nudity, no exposed nipples, no exposed genitals, no sexual acts, no blood, no injuries, no bruises, no minors or young-looking people, all people clearly adults aged 25 or older, no distressed, frightened or pained expressions, no distorted hands, no extra fingers, no extra limbs, no deformed faces, no plastic skin, no stereotypes or caricature.
```

---
## 4. Apêndice — outras imagens do projeto (não são banners)

| Arquivo | Dimensão | Uso | Decisão |
|---|---|---|---|
| `frontend/public/favicon.svg` | viewBox 64×64 | favicon, header e rodapé (usuário com chifres e rabo, `#e11d48`) | manter |
| `frontend/public/favicon.ico`, `favicon-32x32.png` | 32×32 | favicon | manter |
| `frontend/public/apple-touch-icon.png` | 180×180 | iOS | manter |
| `frontend/public/icon-192.png`, `icon-512.png` | 192×192, 512×512 | PWA (`site.webmanifest`) | manter |
| `tamplateemail/**` | logo 192×192 em base64 | e-mails | manter (ver B13 opcional) |
| `frontend/coverage/**/*.png` | — | artefatos de teste | ignorar |

## 5. Dúvidas e pontos a decidir

1. **Imagens duplicadas na landing:** 3 imagens preenchem 12 posições. Para cada posição ter um casal diferente, B05–B12 precisam de slots novos em `landing-media.config.ts`, `landing-story.config.ts` e `landing-features.config.ts` — **não foi feito**. Se preferir só 3+1 imagens, use B01–B04.
2. **Hero: texto centralizado × casal centralizado.** Para o celular mostrar o casal, ele precisa ficar no centro; mas o título e os botões do hero também ficam no centro e o overlay escurece 60–90%. Pode ser preciso `object-position: center 70%` ou suavizar o overlay (mudança de código, não feita).
3. **Hero em 3:2:** o arquivo atual é 1920×1080 (16:9). Em 3:2 o celular mostra ~31% da largura central; confira se o casal, bem junto, cabe nessa faixa.
4. **Sensibilidade / moderação:** estética BDSM com lingerie, coleiras e cordas pode ser recusada pelo modelo ou restringida em lojas de apps, redes sociais e clientes de e-mail (B04 OG, B13). Revise cada resultado.
5. **`og-image.png`:** não consegui ver o conteúdo atual; confirme se há texto/logo.
6. **URL do OG relativa** (`/og-image.png`); muitos crawlers exigem URL absoluta. Os `alt` do OG ainda descrevem o ícone com chifres e rabo.
7. **Formato:** caminhos atuais `.svg`; WebP exige trocar a extensão em `landing-media.config.ts`.
8. **Orientação sexual, identidade de gênero e papéis dom/sub** não são "provados" por uma foto; evite estereótipos.
9. **IA e direitos:** avaliar declarar imagens geradas por IA e o uso comercial do plano do modelo.
