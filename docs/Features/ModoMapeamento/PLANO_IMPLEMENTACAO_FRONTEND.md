# Plano de Implementação — Frontend e Tokens Visuais: Modo Mapeamento

> Angular 22 (signals, `OnPush`, padrão 4+1) · Jest 30 · 02/01/2027 · Regras no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> Caminhos relativos a `frontend/src/app/`, salvo indicação. Nenhum código-fonte foi alterado.

## 1. Direção visual e Paletas Suaves por Tema (Tokens Hex)

Conforme direcionamento do PO em 02/01/2027, o Modo Mapeamento adota a sensação de profundidade, brilho radial sutil e cartões arredondados do Kinkverge, **substituindo o dourado/laranja por paletas suaves, pastel e harmônicas derivadas dos 4 temas existentes do KCM** (`frontend/src/app/core/themes/theme-presets.config.ts`) — sem cores secas, sem vermelho saturado agressivo e sem fontes externas.

### Tabela de tokens por tema (`--kcm-map-*`)

| Token CSS | `dark-red` (Escuro Vermelho suave) | `dark-mono` (Escuro B&W suave) | `light` (Claro Vermelho suave) | `sober` (Claro B&W suave) |
|---|---|---|---|---|
| `--kcm-map-bg` | `#0b0f16` | `#060709` | `#f4f6fa` | `#f6f7f9` |
| `--kcm-map-card` | `#121826` | `#101217` | `#ffffff` | `#ffffff` |
| `--kcm-map-elevated` | `#182033` | `#171a21` | `#f9fafc` | `#f1f4f8` |
| `--kcm-map-subtle` | `#1c2536` | `#1e222b` | `#eef2f7` | `#e9edf3` |
| `--kcm-map-border` | `rgba(229, 138, 148, 0.20)` | `rgba(226, 232, 240, 0.15)` | `rgba(196, 102, 114, 0.20)` | `rgba(51, 65, 85, 0.16)` |
| `--kcm-map-border-strong` | `rgba(229, 138, 148, 0.42)` | `rgba(226, 232, 240, 0.36)` | `rgba(196, 102, 114, 0.42)` | `rgba(51, 65, 85, 0.36)` |
| `--kcm-map-text` | `#f1f5f9` | `#f8fafc` | `#182030` | `#111827` |
| `--kcm-map-text-sec` | `#cbd5e1` | `#d4dae3` | `#475569` | `#374151` |
| `--kcm-map-text-muted` | `#94a3b8` | `#8f99a8` | `#64748b` | `#6b7280` |
| `--kcm-map-accent` | `#e07a84` | `#d6dde8` | `#c8606c` | `#3b4758` |
| `--kcm-map-accent-soft` | `rgba(224, 122, 132, 0.14)` | `rgba(214, 221, 232, 0.12)` | `rgba(200, 96, 108, 0.11)` | `rgba(59, 71, 88, 0.10)` |
| `--kcm-map-accent-grad` | `linear-gradient(135deg, #e07a84 0%, #b55464 100%)` | `linear-gradient(135deg, #dce2ec 0%, #96a1b2 100%)` | `linear-gradient(135deg, #d97782 0%, #b95260 100%)` | `linear-gradient(135deg, #4b586b 0%, #273242 100%)` |
| `--kcm-map-super-grad` | `linear-gradient(135deg, #e69aa3 0%, #c76b7b 100%)` | `linear-gradient(135deg, #edf2f7 0%, #b0bac9 100%)` | `linear-gradient(135deg, #d46d79 0%, #ad4a59 100%)` | `linear-gradient(135deg, #3f4c5e 0%, #1e293b 100%)` |
| `--kcm-map-glow-a` | `rgba(224, 122, 132, 0.16)` | `rgba(214, 221, 232, 0.10)` | `rgba(217, 119, 130, 0.13)` | `rgba(71, 85, 105, 0.08)` |
| `--kcm-map-glow-b` | `rgba(155, 135, 198, 0.10)` | `rgba(148, 163, 184, 0.07)` | `rgba(167, 139, 202, 0.09)` | `rgba(100, 116, 139, 0.06)` |

### Paleta suave por categoria (8 cores pastel harmônicas)
- **Temas escuros com cor (`dark-red`):** `#e07a84` (rosa antigo), `#b497d6` (lavanda), `#7cb8a8` (sálvia), `#7ea8d4` (azul ardósia), `#d49a89` (terracota suave), `#9ab5c9` (névoa), `#c88ea7` (malva), `#87b599` (menta suave).
- **Temas claros com cor (`light`):** `#c8606c`, `#8c70b8`, `#4e9482`, `#5582b5`, `#bd7a68`, `#65849c`, `#a86884`, `#5c9172` (ajustadas para contraste AA sobre fundo branco).
- **Temas monocromáticos (`dark-mono` / `sober`):** degraus suaves de cinza-pérola e ardósia sem saturação cromática.

### Efeitos de ambiente, blur e transições
- **Brilho radial de fundo:** dois `radial-gradient` suaves fixos no plano de fundo (`640px 420px at 14% 8%` com `--kcm-map-glow-a` e `560px 380px at 88% 84%` com `--kcm-map-glow-b`).
- **Superfície translúcida:** topbar e bottom sheet mobile com `backdrop-filter: blur(14px)`.
- **Glow de destaque (`Super ★`):** `box-shadow: 0 0 24px rgba(224, 122, 132, 0.30)` em `dark-red` (suavizado para sombra difusa nos temas claros).
- **Transições:** `180ms cubic-bezier(0.22, 1, 0.36, 1)` para toques de intensidade e `240ms ease` para abertura de famílias; desativadas automaticamente sob `@media (prefers-reduced-motion: reduce)`.

## 2. Protótipos e referências visuais incluídos

| Tela | Desktop (1440×900) | Mobile (390×844) | Fonte HTML |
|---|---|---|---|
| 1. Início do Modo Mapeamento | [`01-inicio-dark-red-desktop.png`](./prototipos/01-inicio-dark-red-desktop.png) | [`01-inicio-dark-red-mobile.png`](./prototipos/01-inicio-dark-red-mobile.png) | [`01-inicio.html`](./prototipos/html/01-inicio.html) |
| 2. Explorar + Famílias (`dark-red`) | [`02-explorar-familias-dark-red-desktop.png`](./prototipos/02-explorar-familias-dark-red-desktop.png) | [`02-explorar-familias-dark-red-mobile.png`](./prototipos/02-explorar-familias-dark-red-mobile.png) | [`02-explorar-familias-dark-red.html`](./prototipos/html/02-explorar-familias-dark-red.html) |
| 2b. Explorar — variantes de tema | [`dark-mono`](./prototipos/02-explorar-familias-dark-mono-desktop.png) · [`light`](./prototipos/02-explorar-familias-light-desktop.png) · [`sober`](./prototipos/02-explorar-familias-sober-desktop.png) | — | [`dark-mono`](./prototipos/html/02-explorar-familias-dark-mono.html) · [`light`](./prototipos/html/02-explorar-familias-light.html) · [`sober`](./prototipos/html/02-explorar-familias-sober.html) |
| 3. Detalhe do item + Findom | [`03-detalhe-item-dark-red-desktop.png`](./prototipos/03-detalhe-item-dark-red-desktop.png) | [`03-detalhe-item-dark-red-mobile.png`](./prototipos/03-detalhe-item-dark-red-mobile.png) | [`03-detalhe-item.html`](./prototipos/html/03-detalhe-item.html) |
| 4. Refinar (rodada comparativa) | [`04-refinar-dark-red-desktop.png`](./prototipos/04-refinar-dark-red-desktop.png) | [`04-refinar-dark-red-mobile.png`](./prototipos/04-refinar-dark-red-mobile.png) | [`04-refinar.html`](./prototipos/html/04-refinar.html) |
| 5. Mapa de perfil resultante | [`05-mapa-perfil-dark-red-desktop.png`](./prototipos/05-mapa-perfil-dark-red-desktop.png) | [`05-mapa-perfil-dark-red-mobile.png`](./prototipos/05-mapa-perfil-dark-red-mobile.png) | [`05-mapa-perfil.html`](./prototipos/html/05-mapa-perfil.html) |
| 6. Comparação (somente em comum) | [`06-comparacao-parceiros-dark-red-desktop.png`](./prototipos/06-comparacao-parceiros-dark-red-desktop.png) | [`06-comparacao-parceiros-dark-red-mobile.png`](./prototipos/06-comparacao-parceiros-dark-red-mobile.png) | [`06-comparacao-parceiros.html`](./prototipos/html/06-comparacao-parceiros.html) |

Referências originais (antes/depois) salvas em [`referencias/kinkverge/`](./referencias/kinkverge/) (5 PNGs) e [`referencias/kcm/`](./referencias/kcm/) (4 PNGs).

## 3. Etapas de implementação (`F1 → F8`)

- **F1 — Enums e fluxo de edição:** atualizar `core/models/enums/checklist-version-type.ts` (`Mapping = 5`), `checklist-view-mode-type.ts` (`Mapping = 4`), `checklist-edition-flow.service.ts` e `checklist-catalog.service.ts` (projeção `Mapping`).
- **F2 — Tokens visuais suaves:** estender `core/themes/theme-presets.config.ts` e `styles/_variables.scss` com os tokens `--kcm-map-*` da seção 1 para os 4 temas.
- **F3 — Estado do Modo Mapeamento (`MappingStateService`):** gerenciar ciclo de 3 toques por lado, contador de `Super` (aviso suave em 20), `nonSexualOnly`, seção *Gostos específicos*, salvamento automático via `ChecklistLocalAutosaveService`/`ChecklistCloudAutosaveService` e importação opcional da Completa.
- **F4 — Tela Explorar (`features/mapping/pages/mapping-explore/`):** chips por categoria com progresso, busca com índice de sinônimos (reaproveitando Glossário + i18n), cards de família (usando `ChecklistHierarchyService` da Feature 2) e seção recolhida *Gostos específicos*.
- **F5 — Painel / Bottom Sheet de detalhe (`mapping-item-detail/`):** drawer lateral no desktop e bottom sheet deslizável no mobile com descrição autoral, sinônimos, dois lados, 3 toques e `practice-risk-notice` (Feature 1).
- **F6 — Etapa Refinar (`mapping-refine/` + `RefineRankingEngine`):** algoritmo local de rodadas de 4 itens por lado (*mais curto / menos curto / não consigo escolher*) salvando `mappingMeta.refineOrder`.
- **F7 — Mapa resultante e Comparação somente em comum (`mapping-result/` e `mapping-compare/`):** topo por lado, integração com *Minhas áreas* e *Meus papéis* (Feature 2), exportação PNG local e cruzamento client-side com link compartilhado do parceiro exibindo exclusivamente matches mútuos e complementares.
- **F8 — Testes Jest 30:** ciclo de 3 toques, limite suave de 20 Super, filtro não sexual, busca por sinônimos, algoritmo de Refinar, filtro estrito de comparação (zero vazamento de itens não comuns) e paridade i18n em `pt-BR`, `en-US` e `es-ES`.
