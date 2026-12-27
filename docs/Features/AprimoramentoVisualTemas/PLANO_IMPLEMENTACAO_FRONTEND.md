# Plano de implementação frontend — tema editorial

**Feature:** novo tema padrão com estrutura editorial escura e paleta própria **Borgonha & Champanhe** do KCM, sem repetir o roxo/lavanda/blush de https://kinkchecklist.com/  
**Recomendação do levantamento:** Opção A — tema `velvet`, mantendo `sober`, `light`, `dark-mono` e `dark-red`.  
**Stack:** Angular 22 (`@angular/core` ^22.3.4), componentes `OnPush`, padrão 4+1, tokens SCSS `--kcm-*`, `@ngx-translate/core` ^18.2.0 nos idiomas `pt-BR`, `en-US` e `es-ES`, Jest ^30.5.2.  
**Backend:** nenhuma alteração.  
**Este documento não implementa a mudança.**

Depende das decisões D1–D6 em [`ANALISE_VISUAL_E_LEVANTAMENTO_TEMAS.md`](./ANALISE_VISUAL_E_LEVANTAMENTO_TEMAS.md).

---

## Ondas

### FE-1 — Tokens e preset `velvet`

- Incluir `'velvet'` em `ThemeId`.
- Adicionar o preset em `THEME_PRESETS`, com `colorScheme: 'dark'`, swatches `['#141013', '#7C1D3A', '#E8C39E']` e os tokens da seção 4 do levantamento.
- Espelhar os tokens em `styles.scss` no seletor `html.app-dark[data-theme='velvet']`, no mesmo padrão de `dark-red` e `dark-mono`.
- Não alterar os valores dos quatro presets existentes.
- `migrateLegacyThemeId` continua mapeando só `dark` → `dark-red`.

### FE-2 — Persistência, padrão e menu

- `user-preferences.repository.ts` já valida pelo `migrateLegacyThemeId` / `isThemeId`. Depois de ampliar `ThemeId`, um valor salvo `velvet` deve ser aceito.
- `ThemeService.theme`: aplicar D1. Sugestão: se não houver tema salvo, retornar `velvet` em vez de `dark-red`/`light`. Quem já tem `kcm_theme_v1` salvo não muda.
- `toggleTheme` hoje alterna entre `light` e `dark-red`. Definir se o atalho passa a incluir `velvet` ou se o menu continua sendo o único caminho (D1 complementar).
- O menu `header-theme-menu` já lista `theme.presets`. Conferir ícone: `isDark()` já cobre temas escuros com `fa-moon`.
- Ordem sugerida no menu: Escuro borgonha, depois a ordem atual (Claro P&B, Claro Vermelho, Escuro P&B, Escuro Vermelho).

### FE-3 — Tipografia, landing e componentes

- Display: Fraunces já local. Se D3 pedir itálico real, adicionar `woff2` itálico em `src/assets/fonts/` e o `@font-face` com `font-style: italic` em `_fonts.scss`, mais a licença OFL.
- Não carregar Google Fonts.
- Landing: no tema `velvet`, badge em pílula, título serif maior, palavra de destaque em itálico champanhe `#E8C39E`, CTA primário em pílula com o gradiente proposto, CTA secundário ghost com borda champanhe ≥ 3:1, borda champanhe de 1px no CTA primário (o preenchimento vinho contra o fundo fica abaixo de 3:1), brilhos radiais em vinho e champanhe, sem roxo nem lavanda. Nos outros temas, manter o hero atual (D5).
- Botões: pílula só onde D6 autorizar. Altura mínima 44px.
- Cards do checklist: apenas tokens de superfície, borda e texto. Não recolorir escalas.
- Grain opcional, opacidade 0,03, SVG inline, desligado em impressão e em contraste AAA.
- `prefers-reduced-motion: reduce`: sem float, pulse ou entrada longa.
- `:focus-visible`: outline 2px `#F2D7BA` no `velvet`.

### FE-4 — Impressão, exportação e acessibilidade

- Incluir `html[data-theme='velvet']` no bloco `@media print` de `styles.scss` que força fundo branco e texto escuro.
- Não mudar `pdf-classic-layout`, PNG, CSV ou XLSX.
- Contraste AAA (`app-high-contrast`) continua dono dos tokens.
- Anel claro opcional no chip da escala 5 (`#7B1FA2`) quando o chip estiver sobre superfície escura, sem trocar o preenchimento.

### FE-5 — i18n e testes

Chaves novas em `src/assets/i18n/common/{pt-BR,en-US,es-ES}.json`:

| Chave | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `themeVelvetLabel` | Escuro borgonha | Bordeaux dark | Oscuro burdeos |
| `themeVelvetDesc` | Obsidiana quente, serif e destaques em champanhe | Warm obsidian, serif type, champagne accents | Obsidiana cálida, tipografía serif y acentos champán |
| `themeVelvetActive` | Tema Escuro borgonha ativado | Bordeaux dark theme enabled | Tema Oscuro burdeos activado |

Testes Jest:

- `theme-presets.config.spec.ts`: cinco presets; tokens do `velvet`; os quatro atuais inalterados.
- `theme.service.spec.ts`: aplica `data-theme='velvet'` e `app-dark`; não sobrescreve alto contraste; padrão sem valor salvo conforme D1; tema salvo antigo permanece.
- `user-preferences.repository.spec.ts`: persiste e relê `velvet`; `dark` legado continua `dark-red`.
- `header-theme-menu.component.spec.ts`: opção nova, rótulo traduzido, `aria-checked`.
- Spec de impressão ou de `styles`, se existir cobertura: fundo branco com `data-theme='velvet'`.
- Garantir que as cores das escalas no schema continuam `#546E7A`, `#D32F2F`, `#F57C00`, `#FBC02D`, `#388E3C`, `#7B1FA2`.

---

## Arquivos existentes a evoluir

| Arquivo | Mudança |
| --- | --- |
| `frontend/src/app/core/themes/theme-preset.model.ts` | `ThemeId` inclui `'velvet'` |
| `frontend/src/app/core/themes/theme-presets.config.ts` | Novo preset |
| `frontend/src/app/core/themes/theme-presets.config.spec.ts` | Cobertura do preset |
| `frontend/src/app/core/services/theme.service.ts` | Padrão sem escolha salva (D1); classe de tema se necessário |
| `frontend/src/app/core/services/theme.service.spec.ts` | Padrão e aplicação no DOM |
| `frontend/src/app/core/repositories/user-preferences.repository.ts` | Só se a validação não aceitar o id novo automaticamente |
| `frontend/src/styles.scss` | Bloco `velvet`, impressão, ambiente |
| `frontend/src/styles/_fonts.scss` | Itálico local, se D3 aprovar |
| `frontend/src/app/features/landing/styles/_landing-ui.scss` | Pílula e tokens editoriais condicionados ao tema |
| `frontend/src/app/features/landing/components/landing-hero/landing-hero.component.html` | Badge e destaque itálico, se o markup precisar |
| `frontend/src/app/features/landing/components/landing-hero/landing-hero.component.scss` | Brilhos e tipografia no `velvet` |
| `frontend/src/app/features/landing/components/landing-actions/landing-actions.component.scss` | CTA em pílula no `velvet` |
| `frontend/src/app/layouts/app-header/components/header-theme-menu/header-theme-menu.component.spec.ts` | Nova opção |
| `frontend/src/assets/i18n/common/pt-BR.json` | Textos do tema |
| `frontend/src/assets/i18n/common/en-US.json` | Textos do tema |
| `frontend/src/assets/i18n/common/es-ES.json` | Textos do tema |
| `frontend/src/index.html` | Só se o `theme-color` precisar acompanhar o padrão novo. Não adicionar fonte externa |

## Arquivos novos

| Arquivo | Quando |
| --- | --- |
| `frontend/src/assets/fonts/fraunces-latin-opsz-italic.woff2` e `fraunces-latin-ext-opsz-italic.woff2` | Se o itálico real de Fraunces for aprovado |
| `frontend/src/assets/fonts/LICENSE-*` da fonte itálica | Junto do arquivo, se ainda não cobrir o itálico |
| Playfair Display / DM Sans locais | Somente se D3/D4 escolherem aproximar a referência |

Nenhum arquivo de `backend/`.

---

## Critérios de aceite

1. Existe o tema `velvet` no menu, com nome e descrição em `pt-BR`, `en-US` e `es-ES`.
2. Os temas `sober`, `light`, `dark-mono` e `dark-red` mantêm os tokens atuais.
3. Uma preferência já salva em `kcm_theme_v1` continua sendo respeitada.
4. Texto normal do `velvet` fica ≥ 4,5:1 sobre fundo e card. Texto grande e componentes de UI ficam ≥ 3:1. O texto branco fica ≥ 4,5:1 em toda a extensão do gradiente borgonha `#7C1D3A` → rubi `#A8294F` (pior ponto: 6,79:1 no rubi).
5. As seis cores de escala permanecem as do schema. O nível 5 continua distinguível do fundo por preenchimento + texto/ícone claro, com anel de 1px em `#F6EFEA`. Como a marca não usa roxo/lavanda, o Favorito `#7B1FA2` não compete com a cor primária.
6. Impressão com `velvet` ativo sai em fundo branco.
7. PDF, PNG, CSV e XLSX não mudam de aparência por causa do tema.
8. Nenhuma requisição a `fonts.googleapis.com`, `fonts.gstatic.com` ou outro CDN de fonte. `font-src` continua `'self' data:`.
9. `prefers-reduced-motion: reduce` remove animações decorativas do tema novo.
10. `:focus-visible` permanece visível.
11. O modo de contraste AAA não é sobrescrito pelo preset.
12. Jest dos arquivos citados passa.
