# Ajustes de Layout Mobile — Erros de Layout no Kink Consent Manager

**Projeto:** KinkConsentManager · **Área:** Frontend (Angular 22, standalone, signals, Angular Material)  
**Documento:** levantamento de erros de layout na versão mobile e propostas de correção  
**Data:** 08/12/2026  
**Status:** Correções principais aplicadas (`BUG-MOB-01` a `04` e `ADD-07` a `09`).  
**Escopo da análise:** leitura do código em `frontend/src/` (componentes, templates e SCSS) e dos dois prints enviados pelo usuário.

> **Evidências:** os prints estão em [`evidencias/`](./evidencias/) e são referenciados em cada bug.

---

## 1. Resumo

Dois prints tirados no celular Android mostram quatro erros de layout mobile:

| ID | Tela | Erro | Severidade | Prioridade |
|---|---|---|---|---|
| **BUG-MOB-01** | Tela final "Checklist concluído!" (Preenchimento Rápido) | Os botões "Revisar respostas" e "Exportar" ficam lado a lado e o "Exportar" ultrapassa a borda direita do card | Alta | P1 |
| **BUG-MOB-02** | Pré-visualização / revisão das respostas (tabela Dar / Receber) | A tabela não cabe na largura: chips da coluna "Receber" cortados na borda do card e o chip "Curiosidade / Talvez" da coluna "Dar" sobreposto ao chip vizinho | Alta | P1 |
| **BUG-MOB-03** | Mesma tabela do BUG-MOB-02 | O chip "Não se aplica" quebra em 3 linhas e fica alto | Média | P2 |
| **BUG-MOB-04** | Ambas as telas | O cabeçalho fixo (sticky) do app cobre o conteúdo: o título "Preenchimento Rápido" e a linha "Controle de ritmo e intensidade" | Média | P2 |

Causas principais:

- **BUG-MOB-01:** o contêiner de ações do `completion-banner` usa `flex: 0 0 auto` **sem** `min-width: 0` / `max-width: 100%` e não tem regra para empilhar os botões no mobile. Os botões do Angular Material não quebram texto (`white-space: nowrap`).
- **BUG-MOB-02 / 03:** a tabela `.preview-group__table` usa `table-layout: fixed` com colunas fixas **46% / 27% / 27%** em qualquer largura, e o card `.preview-group` tem `overflow: hidden`. O chip `.preview-pill` é `inline-flex` e não tem `max-width` nem política de quebra de texto.
- **BUG-MOB-04:** o `app-header` é `position: sticky; top: 0`, mas não existe `scroll-padding-top` no `html` nem `scroll-margin-top` nas seções do checklist. O `scrollToContentTop()` rola para `top: 0` da página, e não para o início do conteúdo.

Foram encontrados ainda **9 achados adicionais** (seção 7), com severidade baixa ou média.

---

## 2. Ambiente

| Item | Valor |
|---|---|
| Site | `https://kinkconsentmanager.com` |
| Dispositivo | Celular Android do usuário |
| Largura | ~412 px CSS (prints de 1280 × 2772 px, DPR ≈ 3) |
| Navegador | Navegador interno do Instagram (WebView) |
| Tema | Escuro |
| Idioma | pt-BR |
| Breakpoints do projeto | `styles/_variables.scss`: `$bp-sm: 576px`, `$bp-md: 768px`, `$bp-lg: 1024px`, `$bp-xl: 1280px` (mobile-first, via mixins `respond-sm/md/lg` em `styles/_mixins.scss`) |
| Alvo mínimo de toque | `$min-touch-target: 44px` (`styles/_variables.scss`, linha 59) |
| Idiomas disponíveis | pt-BR, en-US, es-ES (`frontend/src/assets/i18n/`) |

---

## 3. BUG-MOB-01 — Botões "Revisar respostas" e "Exportar" ultrapassam o card de conclusão

**Severidade:** Alta · **Prioridade:** P1  
**Evidência:**

![Card "Checklist concluído!" no mobile com o botão Exportar fora do card](./evidencias/checklist-concluido-mobile.jpg)

### 3.1 Descrição

Na tela final do modo **Preenchimento Rápido**, o card verde "Checklist concluído!" mostra o ícone, o título e a mensagem. Abaixo deles ficam os botões "Revisar respostas" e "Exportar", lado a lado. O botão "Exportar" sai pela borda direita do card e fica parcialmente cortado.

### 3.2 Passos para reproduzir

1. No celular (~412 px), abrir o checklist no modo **Preenchimento Rápido**.
2. Responder todos os itens (96 / 96).
3. Observar a tela final "Checklist concluído!".

### 3.3 Esperado × Atual

| Esperado | Atual |
|---|---|
| Os dois botões ficam dentro do card, empilhados e com largura total abaixo de ~576 px, com área de toque ≥ 44 px. | Os botões ficam lado a lado; "Exportar" ultrapassa a borda direita do card. |

### 3.4 Causa raiz (código)

**Componente:** `frontend/src/app/shared/components/completion-banner/`  
Usado em:
- `quick-fill-wizard-modal.component.html`, linhas 34–41 (modo Preenchimento Rápido, inline — é a tela do print);
- `checklist-stepper.component.html`, linhas 217–224 (tela de conclusão do modo guiado) e 296–302 (revisão);
- `classic-kink-sheet.component.html`, linhas 308–315.

**Template** (`completion-banner.component.html`, linhas 12–44): o bloco `.completion-banner__actions` contém o botão secundário (`mat-stroked-button`, "Revisar respostas") e o primário (`mat-flat-button`, "Exportar").

**Estilo** (`completion-banner.component.scss`):

```scss
.completion-banner {
  display: flex;
  flex-wrap: wrap;              // linha 11
  ...
  &__copy {
    min-width: 0;
    flex: 1 1 20rem;            // linha 23
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;            // linha 63
    ...
    flex: 0 0 auto;             // linha 66  ← não encolhe e não tem max-width
  }
}
```

Por que isso quebra no mobile:

1. `.completion-banner__actions` tem `flex: 0 0 auto`: a largura base é o conteúdo (os dois botões somados) e o item **não encolhe**.
2. O mínimo automático de um item flex é o tamanho do conteúdo (`min-width: auto`). Não há `min-width: 0` nem `max-width: 100%` para liberar o encolhimento.
3. Os botões do Angular Material (classes `.mdc-button`) usam `white-space: nowrap` por padrão, então o texto de cada botão não quebra.
4. **Não existe media query mobile** nesse componente. O `:host ::ng-deep` (linhas 70–78) só define `min-height: 44px`.
5. Conta aproximada em 412 px: a largura útil do card é ~364 px (412 − 2 × 12 px do `app-shell__main` − 2 × 12 px do `quick-fill-inline`, menos as bordas). Os dois botões com ícone somam ~350–370 px. Como o bloco de ações tem ~364 px ou mais e fica alinhado à direita (`justify-content: space-between`), ele passa da borda direita do card.
   - O `flex-wrap: wrap` do pai só joga o bloco de ações para a linha de baixo, mas não reduz a largura dele.

### 3.5 Correção proposta

Empilhar os botões com largura total abaixo de 576 px (`$bp-sm`) e limitar o bloco de ações a 100% da largura.

**`completion-banner.component.scss`**

```scss
.completion-banner {
  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.625rem;
    flex: 0 1 auto;
    min-width: 0;
    max-width: 100%;

    // Mobile: ações ocupam a linha inteira, empilhadas
    @media (max-width: (v.$bp-sm - 0.02px)) {
      flex: 1 1 100%;
      flex-direction: column;
      align-items: stretch;
    }
  }
}

:host ::ng-deep {
  .completion-banner__secondary-btn,
  .completion-banner__primary-btn {
    min-height: v.$min-touch-target;

    @media (max-width: (v.$bp-sm - 0.02px)) {
      width: 100%;
      justify-content: center;
      white-space: normal;      // permite quebrar em idiomas com texto longo
      text-align: center;
    }
  }
}
```

Opcional no template: manter a ordem "Revisar respostas" → "Exportar" (a ação principal por último, mais perto do polegar). Não é preciso mudar o HTML, só o SCSS.

> Observação: o projeto é mobile-first e só tem mixins `min-width`. Se preferir seguir esse padrão, declare o mobile como padrão (coluna, 100%) e volte para linha a partir de `@include m.respond-sm`.

---

## 4. BUG-MOB-02 — Tabela de respostas não cabe: chips cortados e sobrepostos

**Severidade:** Alta · **Prioridade:** P1  
**Evidência:**

![Tabela de respostas no mobile com a coluna Receber cortada](./evidencias/tabela-respostas-mobile.jpg)

### 4.1 Descrição

No card de categoria "Bondage e Contenção" da pré-visualização (layout moderno, tabela com as colunas "Dar" e "Receber"):

- os chips da coluna **Receber** ficam cortados na borda direita do card ("Favorit…", "Gosto / Apreci…");
- o chip **"Curiosidade / Talvez"** da coluna **Dar** invade a coluna **Receber** e fica sobreposto ao chip vizinho.

### 4.2 Passos para reproduzir

1. No celular (~412 px), preencher o checklist.
2. Tocar em "Revisar respostas" / "Exportar" para abrir a pré-visualização no layout **moderno** (tabela).
3. Rolar até a categoria "Bondage e Contenção".

### 4.3 Esperado × Atual

| Esperado | Atual |
|---|---|
| Todas as respostas aparecem inteiras, legíveis e sem sobreposição, em 320–412 px. | A coluna "Receber" é cortada pela borda do card; chips de colunas vizinhas se sobrepõem. |

### 4.4 Causa raiz (código)

**Componente:** `frontend/src/app/shared/components/full-grid-preview/`  
Usado em `export-page.component.html` (linhas 363 e 382) e `shared-checklist-page.component.html` (linhas 243 e 263).

**Template** (`full-grid-preview.component.html`):
- linhas 181–207: `<table class="preview-group__table">` com `<thead>` e as colunas "Dar" (`group.primaryColumnHeader`) e "Receber" (`group.secondaryColumnHeader`);
- linhas 210–270: cada linha `scale_matrix` de papel duplo gera **três células**: o rótulo do item (`th.preview-row__label`), o chip de "Dar" e o chip de "Receber" (`td.preview-row__value--dual` com `span.preview-pill`).

**Estilo** (`full-grid-preview.component.scss`):

```scss
.preview-group {
  overflow: hidden;              // linha 128  ← corta o que passa da borda do card
  ...
  &__table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;         // linha 154  ← colunas fixas em qualquer largura
  }

  &__col-item {
    width: 46%;                  // linha 158
    padding: 0.5rem 1rem;
  }

  &__col-role {
    width: 27%;                  // linha 165
    padding: 0.5rem 0.75rem;
  }
}

.preview-pill {                  // linhas 208–217
  display: inline-flex;          // flex-wrap padrão = nowrap
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.625rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  ...
}
```

Por que isso quebra no mobile:

1. Com `table-layout: fixed` e 46% / 27% / 27%, cada coluna de papel tem **~27% da tabela**, em qualquer largura de tela.
2. Em ~412 px, a tabela tem ~340 px úteis, então cada coluna "Dar"/"Receber" tem **~90 px**, menos ~24 px de padding horizontal = **~66 px para o chip**.
3. O chip `.preview-pill` é `inline-flex` (que não quebra os filhos) e não tem `max-width: 100%`. Ele mantém a largura do texto, por exemplo "Curiosidade / Talvez" ou "Gosto / Apreciado", e **transborda a célula**.
4. O transbordo da coluna "Dar" passa por cima da coluna "Receber" (**sobreposição**). O transbordo da coluna "Receber" é **cortado** pelo `overflow: hidden` do card `.preview-group` (linha 128).
5. O contêiner externo `.export-page__preview-scroll` / `.shared-checklist-page__preview-scroll` tem `overflow-x: auto`, mas isso não ajuda: a tabela tem `width: 100%` e o corte acontece dentro do card.

### 4.5 Correção proposta

No mobile, transformar cada linha da tabela em um **bloco empilhado**: o nome da prática em cima e, abaixo, duas linhas "Dar: [chip]" e "Receber: [chip]", cada uma ocupando a largura toda. A partir de 576 px, manter a tabela atual.

**Template** (`full-grid-preview.component.html`): adicionar `data-role` nas células de valor para mostrar o rótulo do papel no mobile.

```html
<td class="preview-row__value preview-row__value--dual"
    [attr.data-role]="row.primaryRoleLabel">
  ...
</td>
<td class="preview-row__value preview-row__value--dual"
    [attr.data-role]="row.secondaryRoleLabel">
  ...
</td>
```

**Estilo** (`full-grid-preview.component.scss`)

```scss
@media (max-width: (v.$bp-sm - 0.02px)) {
  .preview-group__table,
  .preview-group__table tbody,
  .preview-row {
    display: block;
    width: 100%;
  }

  // Cabeçalho "Dar | Receber" não é necessário quando o papel aparece em cada linha
  .preview-group__table thead {
    display: none;
  }

  .preview-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.375rem;
    padding: 0.625rem 0.875rem;
  }

  .preview-row__label,
  .preview-row__value {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.375rem;
    width: 100%;
    min-width: 0;
    padding: 0;
  }

  // "Dar:" / "Receber:" antes do chip
  .preview-row__value--dual::before {
    content: attr(data-role) ":";
    flex: 0 0 5.5rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: v.$text-secondary;
  }
}
```

Alternativa sem mudar o template: usar um layout em grade nas células com `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)` para "Dar" e "Receber" lado a lado abaixo do nome da prática, e deixar o chip quebrar o texto (ver BUG-MOB-03).

> **Atenção ao PNG/PDF:** o mesmo componente gera a imagem de exportação em um contêiner offscreen de largura fixa (`.export-page__capture-surface { width: 1200px }`, `printMode = true`). A media query por largura de viewport **não** afeta esse contêiner, porque ele tem 1200 px. Mesmo assim, valide o PNG/PDF gerado depois da mudança.

---

## 5. BUG-MOB-03 — Chip "Não se aplica" quebra em 3 linhas e fica alto

**Severidade:** Média · **Prioridade:** P2  
**Evidência:** o mesmo print do BUG-MOB-02: [`evidencias/tabela-respostas-mobile.jpg`](./evidencias/tabela-respostas-mobile.jpg)

### 5.1 Descrição

Na tabela de respostas, o chip cinza "Não se aplica" aparece com o texto em três linhas ("Não" / "se" / "aplica") e fica bem mais alto que os outros chips, deixando a linha da tabela desproporcional.

### 5.2 Passos para reproduzir

1. Marcar uma prática como "Não se aplica" em "Dar" ou "Receber".
2. Abrir a pré-visualização moderna no celular (~412 px).

### 5.3 Esperado × Atual

| Esperado | Atual |
|---|---|
| O chip mostra o texto em no máximo 2 linhas, com altura proporcional, ou cabe em uma linha. | O chip quebra em 3 linhas e fica alto. |

### 5.4 Causa raiz (código)

- Mesma causa estrutural do BUG-MOB-02: colunas fixas de 27% em `full-grid-preview.component.scss` (linhas 154–173).
- `.preview-pill` (linhas 208–217) não define `white-space`, `max-width` nem `overflow-wrap`. Como o chip é `inline-flex` e a célula é estreita (~66 px), o texto do `<span>` interno quebra em cada espaço: "Não" / "se" / "aplica".
- Os rótulos das escalas em pt-BR (`assets/i18n/common/pt-BR.json`): `curious` = "Curiosidade / Talvez", `enjoy` = "Gosto / Apreciado", `not_applicable` = "Não se aplica". Em en-US: "Not Applicable (N/A)".

### 5.5 Correção proposta

Definir uma **política de quebra** para os chips e resolver a largura com o layout empilhado do BUG-MOB-02:

```scss
.preview-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  max-width: 100%;
  min-width: 0;
  padding: 0.25rem 0.625rem;
  border-radius: 9999px;
  line-height: 1.2;

  > span {
    min-width: 0;
    overflow-wrap: anywhere;   // quebra palavras longas (ex.: idiomas compostos)
    text-wrap: balance;        // distribui as linhas de forma equilibrada
  }
}
```

Política sugerida:
- **Mobile (< 576 px):** layout empilhado (BUG-MOB-02). O chip usa a largura disponível e fica em 1 linha; no máximo 2 linhas em idiomas longos.
- **Não usar reticências** nos chips de resposta: a resposta precisa ser lida por inteiro. Reticências só servem para rótulos auxiliares.
- Manter o `title`/`attr.title` já existente no chip como apoio.

---

## 6. BUG-MOB-04 — Cabeçalho fixo cobre o conteúdo

**Severidade:** Média · **Prioridade:** P2  
**Evidências:** os dois prints:
- [`evidencias/checklist-concluido-mobile.jpg`](./evidencias/checklist-concluido-mobile.jpg): o título "Preenchimento Rápido" aparece parcialmente cortado sob o cabeçalho superior;
- [`evidencias/tabela-respostas-mobile.jpg`](./evidencias/tabela-respostas-mobile.jpg): o cabeçalho (menu hambúrguer, logo, idioma BR, tema, info, fone) fica sobre a linha "Controle de ritmo e intensidade".

### 6.1 Descrição

Ao rolar a página, o conteúdo passa por baixo do cabeçalho superior fixo do app e fica escondido. Quando a rolagem para logo depois de uma troca de etapa, o título da seção ou uma linha da tabela fica encoberto.

### 6.2 Passos para reproduzir

1. No celular, abrir o checklist (Preenchimento Rápido ou pré-visualização).
2. Rolar a página para baixo ou trocar de etapa/abrir a revisão.
3. Observar o topo da área visível logo abaixo do cabeçalho.

### 6.3 Esperado × Atual

| Esperado | Atual |
|---|---|
| O conteúdo-alvo (título da seção, linha da tabela) para **abaixo** do cabeçalho fixo, totalmente visível. | O cabeçalho fixo cobre parte do título "Preenchimento Rápido" e a linha "Controle de ritmo e intensidade". |

### 6.4 Causa raiz (código)

**Cabeçalho** — `frontend/src/app/layouts/app-header/app-header.component.scss`:

```scss
:host {
  display: block;
  position: sticky;   // linha 6
  top: 0;             // linha 7
  z-index: 30;        // linha 8
}
```

Altura aproximada no mobile: padding `0.55rem` × 2 + botão de menu `2.5rem` ≈ **3,6 rem (~58 px)**, sem contar `safe-area-inset-top`.

**Rolagem** — `frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.ts`, linhas 676–684:

```ts
private scrollToContentTop(): void {
  ...
  window.scrollTo({ top: 0, behavior: 'smooth' });   // linha 679
}
```

Chamado em `onReviewChecklist()` (linha 519) e `onActiveStepChange()` (linhas 562 e 572).

**Sem compensação global** — `frontend/src/styles.scss`:
- `html` (linhas 418–422) tem `scroll-behavior: smooth`, mas **não** tem `scroll-padding-top`;
- não há `scroll-margin-top` no título do Preenchimento Rápido (`.quick-fill-dialog__header`), no título de conclusão do stepper (`.stepper__completion-header`) nem nas linhas da pré-visualização;
- `checklist-page__content` tem `scroll-margin-top: 5.5rem` (linha 67), mas nada rola até esse elemento;
- `checklist-page__sticky-top` só é sticky a partir de 768 px (`@include m.respond-md`, linha 26). No mobile, o único elemento fixo é o `app-header`.

Parte do efeito é o comportamento normal de um cabeçalho sticky durante a rolagem manual. O erro está em **paradas programáticas e âncoras** que não descontam a altura do cabeçalho, e no fato de o conteúdo rolar por baixo dele sem nenhum respiro.

### 6.5 Correção proposta

1. **Variável global de altura do cabeçalho** e `scroll-padding-top` no `html`:

```scss
// styles.scss
:root {
  --kcm-header-height: 3.6rem; // mobile
}

@media (min-width: 768px) {
  :root {
    --kcm-header-height: 4.1875rem; // mesmo valor usado em checklist-page__sticky-top
  }
}

html {
  scroll-padding-top: calc(var(--kcm-header-height) + env(safe-area-inset-top, 0px) + 0.5rem);
}
```

2. **`scroll-margin-top`** nos alvos de rolagem/âncora:

```scss
.quick-fill-dialog__header,
.stepper__completion-header,
.stepper__panel-header,
.preview-group,
.preview-row {
  scroll-margin-top: calc(var(--kcm-header-height) + env(safe-area-inset-top, 0px) + 0.5rem);
}
```

3. **Rolagem programática:** em vez de `window.scrollTo({ top: 0 })`, rolar até o contêiner de conteúdo (`#contentContainer`) com `scrollIntoView({ block: 'start' })`. Com o `scroll-margin-top` do item 2, o conteúdo para abaixo do cabeçalho. Se a ideia for mesmo voltar ao topo da página (mostrando cabeçalho do checklist e progresso), manter `top: 0`. Confirmar com o usuário qual comportamento é desejado.

4. **Fundo opaco:** o `.app-shell__topbar` usa `color-mix(... 96%, transparent)` no mobile. Garantir fundo 100% opaco no mobile evita que o conteúdo apareça "através" do cabeçalho.

---

## 7. Achados adicionais (varredura rápida de outras telas)

| ID | Achado | Local | Severidade |
|---|---|---|---|
| ADD-01 | Botões de ícone do cabeçalho com **36 px** (2.25rem) no mobile e 42 px no desktop; botão do menu hambúrguer com **40 px** (2.5rem). Abaixo do alvo de 44 px. | `layouts/app-header/components/_header-menu-shared.scss`, linhas 52–53; `layouts/app-header/app-header.component.scss`, linhas 85–90 | Baixa |
| ADD-02 | Botões de expandir/recolher e leitura em voz alta do stepper com **32–38 px**. | `features/checklist/components/checklist-stepper/checklist-stepper.component.scss`, linhas 177, 212, 218, 262 | Baixa |
| ADD-03 | Bolinhas de resposta do modo clássico com **22 px** de diâmetro, sem área de toque ampliada. Risco de toque errado no celular. | `features/checklist/components/classic-kink-sheet/classic-kink-sheet.component.scss`, linhas 290–292 | Média |
| ADD-04 | Seletor de escala compacto com **36 px**. | `shared/components/scale-selector/scale-selector.component.scss`, linhas 71–73 | Baixa |
| ADD-05 | Campos de login, cadastro, recuperação e redefinição de senha com `font-size: 0.925rem` (~14,8 px). No **iOS Safari**, focar um campo com fonte < 16 px causa zoom automático. Não afeta o Android do print, mas afeta iPhone. | `features/dashboard/components/auth-*-form/*.component.scss` (ex.: `auth-login-form.component.scss`, linha 161) | Média (iOS) |
| ADD-06 | Landing com `width: 100vw` e `margin: 0 calc(50% - 50vw)`. `100vw` inclui a largura da barra de rolagem e pode gerar rolagem horizontal. Hoje está mitigado por `overflow-x: clip`. Trocar por `100dvw`/`100%` quando possível. | `features/landing/pages/landing-page/landing-page.component.scss`, linhas 12–14 | Baixa |
| ADD-07 | `.app-shell { min-height: 100vh }`. Em navegadores internos (Instagram) e no Safari mobile, `100vh` considera a altura com as barras recolhidas, o que pode deixar espaço vazio ou esconder o rodapé. Usar `100dvh` com fallback `100vh`. | `app/app.component.scss`, linha 5 | Baixa |
| ADD-08 | `<meta name="viewport">` sem `viewport-fit=cover`. Os `env(safe-area-inset-*)` usados no menu de acessibilidade ficam sempre 0, e o cabeçalho/rodapé não respeitam o notch nem a barra de gestos. | `frontend/src/index.html`, linha 7; `header-accessibility-menu.component.scss`, linhas 38–40 | Baixa |
| ADD-09 | Botões da barra de exportação com `white-space: nowrap` e `width: 100%`. Em telas de 320 px ou com fonte ampliada (acessibilidade, até 125%), textos longos podem ser cortados. | `features/export/components/export-actions-toolbar/export-actions-toolbar.component.scss`, linhas 38–43 | Baixa |

Pontos verificados **sem erro** aparente:
- Rodapé: `.app-shell__footer-columns` usa `repeat(2, minmax(0, 1fr))` no mobile e as colunas têm `min-width: 0`. As colunas Produto/Suporte/Legal cabem na largura.
- Botão "Anterior" abaixo do card de conclusão: fica dentro da largura e tem `min-height: 44px`.
- `dynamic-question-item`: as escalas duplas (Dar/Receber) ficam em coluna no mobile e só viram linha a partir de 576 px (`respond-sm`).

---

## 8. Plano de testes

### 8.1 Larguras

| Largura | Dispositivo de referência |
|---|---|
| 320 px | iPhone SE (1ª geração) / Android pequeno |
| 360 px | Android comum |
| 390 px | iPhone 12/13/14 |
| 412 px | **Android do print** (Pixel / Galaxy) |
| 768 px | Tablet / limite do `respond-md` |

Incluir também **575 px e 576 px** para validar a virada do `$bp-sm`.

### 8.2 Navegadores e contextos

- Android Chrome;
- iOS Safari (verificar o zoom ao focar campos — ADD-05);
- **Navegador interno do Instagram** (WebView) — contexto dos prints;
- Navegador interno do WhatsApp/Facebook (opcional).

### 8.3 Temas e idiomas

- Tema claro e tema escuro (e alto contraste, se aplicável);
- pt-BR, en-US e es-ES;
- simular idiomas de texto longo (ex.: de-DE, ru-RU), que **ainda não existem** no projeto, aumentando a fonte do sistema ou usando o preset `html.app-font-xlarge` (125%) e textos longos de teste.

### 8.4 Critérios de aceite por bug

| Bug | Critério |
|---|---|
| BUG-MOB-01 | Em 320–575 px, "Revisar respostas" e "Exportar" ficam empilhados, com largura total e dentro do card; nenhum elemento passa da borda direita; `document.documentElement.scrollWidth <= clientWidth`. |
| BUG-MOB-02 | Em 320–575 px, todos os chips de "Dar" e "Receber" aparecem inteiros, sem corte na borda do card e sem sobreposição. |
| BUG-MOB-03 | O chip "Não se aplica" ocupa no máximo 2 linhas em 320 px. |
| BUG-MOB-04 | Depois de trocar de etapa ou abrir a revisão, o título da seção e a primeira linha ficam totalmente visíveis abaixo do cabeçalho fixo. |
| Exportação | PNG/PDF gerados continuam com o layout de tabela de desktop (contêiner offscreen de 1200/1360 px). |

### 8.5 Ferramentas

- DevTools do Chrome → modo dispositivo (320/360/390/412/768);
- dispositivo real Android (Instagram) e iPhone;
- teste automatizado opcional: Playwright com `viewport` mobile e verificação de `scrollWidth`.

---

## 9. Checklist de progresso

**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado

| Feito | ID | Tarefa | Arquivo(s) principal(is) | Status |
|---|---|---|---|---|
| ✅ | BUG-MOB-01 | Empilhar "Revisar respostas" / "Exportar" com largura total < 576 px; `min-width: 0` e `max-width: 100%` em `.completion-banner__actions` | `shared/components/completion-banner/completion-banner.component.scss` | ✅ |
| ✅ | BUG-MOB-01 | Conferir o card de conclusão nos modos guiado, clássico e Preenchimento Rápido | `checklist-stepper`, `classic-kink-sheet`, `quick-fill-wizard-modal` | ✅ |
| ✅ | BUG-MOB-02 | Layout empilhado da tabela de respostas no mobile (bloco por prática, Dar/Receber abaixo) + `data-role` | `shared/components/full-grid-preview/full-grid-preview.component.{html,scss}` | ✅ |
| ⬜ | BUG-MOB-02 | Validar PNG/PDF exportados após a mudança | `export-page`, `shared-checklist-page` | ⬜ |
| ✅ | BUG-MOB-03 | Política de quebra dos chips (`max-width: 100%`, `overflow-wrap`, `text-wrap: balance`) | `full-grid-preview.component.scss` (`.preview-pill`) | ✅ |
| ✅ | BUG-MOB-04 | Variável `--kcm-header-height` + `scroll-padding-top` no `html` | `styles.scss` | ✅ |
| ✅ | BUG-MOB-04 | `scroll-margin-top` nos títulos de seção e linhas da pré-visualização | `quick-fill-wizard-modal`, `checklist-stepper`, `full-grid-preview` | ✅ |
| ⬜ | BUG-MOB-04 | Revisar `scrollToContentTop()` (topo da página × início do conteúdo) — **decisão do usuário** | `checklist-page.component.ts` | ⬜ |
| ⬜ | ADD-01..04 | Aumentar alvos de toque para ≥ 44 px (ícones do cabeçalho, toggles, bolinhas do clássico, escala compacta) | ver seção 7 | ⬜ |
| ⬜ | ADD-05 | Campos de autenticação com fonte ≥ 16 px no mobile (evitar zoom no iOS) | `auth-*-form/*.scss` | ⬜ |
| ✅ | ADD-06..08 | `100dvh`, `viewport-fit=cover` e safe-area | `app.component.scss`, `index.html` | ✅ |
| ✅ | ADD-09 | Permitir quebra de texto nos botões da barra de exportação em telas estreitas | `export-actions-toolbar.component.scss` | ✅ |
| ⬜ | Testes | Executar o plano de testes (seção 8) nas larguras 320/360/390/412/768 | — | ⬜ |

---

## 10. Decisões em aberto

| ID | Pergunta | Recomendação |
|---|---|---|
| DM-01 | Na tabela mobile, empilhar "Dar" e "Receber" um abaixo do outro (recomendado) ou deixá-los lado a lado abaixo do nome da prática? | Empilhado: mais espaço para o texto do chip. |
| DM-02 | Ao trocar de etapa/abrir a revisão, rolar para o topo da página ou para o início do conteúdo abaixo do cabeçalho? | Início do conteúdo, com `scroll-margin-top`. |
| DM-03 | Aplicar também os achados adicionais (ADD-01 a ADD-09) nesta rodada? | Pelo menos ADD-03 (bolinhas de 22 px) e ADD-05 (zoom no iOS). |
