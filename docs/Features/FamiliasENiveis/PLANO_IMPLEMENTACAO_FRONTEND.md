# Plano de Implementação — Frontend: Famílias, Níveis e Resultados Visuais

> Angular 22 (signals, `OnPush`, padrão 4+1) · Jest 30 · 02/01/2027 · Regras (`RN-*`) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> Caminhos relativos a `frontend/src/app/`, salvo indicação. Nenhum código-fonte foi alterado.
> **Protótipos visuais (4 temas + mobile):** [`prototipos/`](./prototipos/) · [`prototipos/html/`](./prototipos/html/)

## 1. Ordem de execução

`F1 (Modelos e Catálogo v3.3) → F2 (Serviço de Hierarquia e Revelação) → F3 (Componentes de Família) → F4 (Impacto Share/Export) → F5 (Fase Posterior: Engine de Papéis e Gráficos Visuais) → F6 (Exportação Local PNG e Testes)`

## 2. Etapas detalhadas — Núcleo de Famílias e Níveis

### F1 — Modelos, Schema v3.3 e i18n das 34 famílias
- **Arquivos:**
  - `core/models/checklist-schema.model.ts` e `core/models/checklist-catalog.raw.model.ts`: adicionar `FamilyDefinition` (`familyUid`, `id`, `groupUid`, `parentQuestionUid`, `languageStringKey`, `order`, `revealMinLevel`, `rolePairId`, `isSexual`) e campos opcionais em `ItemDefinition` (`familyUid`, `hierarchyLevel`, `parentQuestionUid`, `isSexual`, `specialTaste`).
  - `frontend/src/assets/schemas/checklist-v1-complete.json`: adicionar as 34 famílias e vincular os 331 itens de escala.
  - `frontend/src/assets/i18n/questions/families/{pt-BR,en-US,es-ES}.json` (ou bloco `families` nos arquivos existentes): título e definição geral autoral de cada família nos 3 idiomas.

### F2 — Serviço reativo de hierarquia e revelação (`ChecklistHierarchyService`)
- **Arquivo novo:** `core/services/checklist-hierarchy.service.ts`
- **Responsabilidades (signals puros):**
  - Construir índice `Map<familyUid, { family, parent, children[] }>` a partir do catálogo carregado por `ChecklistCatalogService`.
  - Expor `isFamilyExpanded(familyUid, answers, mode)`: retorna `true` quando qualquer lado da prática-pai atinge `>= family.revealMinLevel`.
  - Expor `hiddenAnsweredCount(familyUid, answers)`: conta quantas filhas já têm resposta quando o pai foi rebaixado (RN-03), permitindo exibir o aviso não-destrutivo com botão opcional *"Limpar variações"*.
  - Expor utilitário de agrupamento por grupo → família para consumo tanto pelo [Modo Mapeamento](../ModoMapeamento/PLANO_IMPLEMENTACAO_FRONTEND.md) quanto por filtros futuros da Completa.

### F3 — Componentes reutilizáveis de família
- Novo componente standalone `shared/components/family-accordion-card/` (padrão 4+1) exibindo:
  - Cabeçalho da prática-pai com definição global, controles de resposta e badge discreto indicando quantas variações existem;
  - Transição CSS suave (`grid-template-rows` / `opacity`, respeitando `prefers-reduced-motion`) ao revelar ou recolher as filhas;
  - Indicador de *"N variações salvas ocultas"* quando o pai for rebaixado após preenchimento.

### F4 — Compatibilidade com Compartilhamento e Exportação
- Na visualização compartilhada, agrupar filhas respondidas sob o cabeçalho da família e ocultar filhas não respondidas.
- Na exportação/impressão, oferecer opção *"Agrupar por família"* sem quebrar o layout plano atual.

## 3. Fase Posterior — Resultados Visuais (`F5 → F6`)

### F5 — Engine local de cálculo de Áreas e Papéis (`ProfileVisualAnalyticsService`)
- **Arquivos novos:**
  - `core/config/role-archetypes.config.ts`: definição dos 16 arquétipos com `id`, `labelKey`, `descriptionKey` e lista de fontes `(familyId | questionId, side, weight)`.
  - `core/services/profile-visual-analytics.service.ts`: funções puras que recebem `(catalog, answers, versionType, refineRanking?)` e retornam:
    - `areaDistribution`: array de fatias por **Grupo KCM** (agrupando fatias `< 4%` em `Outros`), total de práticas curtidas e total no topo (`Super`/`Favorito`);
    - `roleScores`: array ordenado decrescente de `{ roleId, percent, subLabel? }` normalizado para `0–100%` + flag `isEstimate: boolean`;
    - `giveReceiveBalance`: proporção Dar/Dom vs. Receber/Sub.
- **Componentes visuais (SVG puro, zero biblioteca pesada externa):**
  - `shared/components/kink-areas-donut-chart/`: gráfico de rosca radial em SVG com fatia dominante levemente destacada + filtro `feGaussianBlur` suave (conforme protótipos em [`prototipos/`](./prototipos/)).
  - `shared/components/kink-roles-bar-chart/`: barras horizontais com gradiente suave derivado do tema ativo (`dark-red`, `dark-mono`, `light`, `sober`), sem dourado/laranja e sem cores secas.
  - Interação de drill-down: clicar numa fatia do donut mostra as famílias daquele grupo.

### F6 — Exportação local de card PNG e testes (Jest 30)
- **Exportação local privacy-safe:** `core/services/visual-card-export.service.ts` desenha o SVG/layout em `<canvas>` 2× (Retina) e dispara download local `.png` — zero chamada de rede, zero rastreamento.
- **Testes obrigatórios:**
  - `checklist-hierarchy.service.spec.ts`: revelação no nível ≥ 2, papel duplo, preservação de filhas ao rebaixar pai (RN-03), zero ciclos.
  - `profile-visual-analytics.service.spec.ts`: cálculo do donut por grupo, agrupamento em "Outros", normalização dos 16 papéis, flag `isEstimate`, perfil vazio (zero respostas).
  - Paridade i18n dos nomes/descrições das 34 famílias e 16 papéis em `pt-BR`, `en-US` e `es-ES`.
