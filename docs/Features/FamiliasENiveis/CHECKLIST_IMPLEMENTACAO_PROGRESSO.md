# Checklist de Implementação e Progresso — Famílias, Níveis e Resultados Visuais

> **Legenda:** `[ ]` Pendente · `[~]` Em andamento · `[x]` Concluído · `[-]` Descartado/Adiado
> **Referências:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Protótipos](./prototipos/)
> **Pré-requisito:** concluir [Feature 1 — Novas Práticas e Grupos](../NovasPraticasEGrupos/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

## Fase 0 — Decisões pendentes (PO)
- [ ] Confirmar DP-01: ativar revelação por família primeiro no Modo Mapeamento (e depois opcional na Completa).
- [ ] Confirmar DP-02: `revealMinLevel = 2` como padrão global das famílias.
- [ ] Confirmar DP-03: preservar filhas respondidas como ocultas ao rebaixar o pai (com ação explícita para limpar).
- [ ] Revisar a lista das 34 famílias e a lista dos 16 arquétipos/papéis.

## Fase 1 — Backend (`B1 → B4`)
- [ ] `B1` Estender DTOs do catálogo (`ChecklistFamilyDefinition`) e `ChecklistCatalogParser.cs` (schema v3.3) com validação de integridade e detecção de ciclos.
- [ ] `B2` Preservar `Families` na projeção de `SimplifiedCatalogProjection.cs`.
- [ ] `B3` Validar compatibilidade retroativa de `UpsertUserKinkChecklistRequestValidator.cs` e `UserKinkChecklistShare`.
- [ ] `B4` Criar testes xUnit de parser de famílias, detecção de ciclos e compatibilidade retroativa.

## Fase 2 — Frontend: Núcleo de Famílias e Níveis (`F1 → F4`)
- [ ] `F1` Estender modelos TS (`checklist-schema.model.ts`) e atualizar `checklist-v1-complete.json` (v3.3) com as 34 famílias.
- [ ] `F1` Adicionar traduções autorais das 34 famílias em `pt-BR`, `en-US` e `es-ES`.
- [ ] `F2` Implementar `ChecklistHierarchyService` (revelação nível ≥ 2, papel duplo, preservação de filhas ocultas).
- [ ] `F3` Criar componente `family-accordion-card` com transição suave e respeito a `prefers-reduced-motion`.
- [ ] `F4` Adaptar compartilhamento e exportação/impressão para agrupamento opcional por família.
- [ ] Testes Jest para `ChecklistHierarchyService` e integridade das 34 famílias.

## Fase 3 — Fase Posterior: Resultados Visuais (`F5 → F6`)
- [ ] `F5` Criar `role-archetypes.config.ts` (16 papéis) e chaves i18n nos 3 idiomas.
- [ ] `F5` Implementar `ProfileVisualAnalyticsService` (distribuição por grupo/áreas, normalização de papéis, equilíbrio Dar × Receber).
- [ ] `F5` Criar `kink-areas-donut-chart` (SVG radial com glow suave + drill-down para famílias) e `kink-roles-bar-chart` (barras horizontais suaves nos 4 temas).
- [ ] `F6` Implementar `VisualCardExportService` (exportação PNG 100% local via Canvas, sem rede/telemetria).
- [ ] `F6` Criar testes Jest da engine de métricas e dos componentes de gráfico.
- [ ] Validar visual nos 4 temas (`dark-red`, `dark-mono`, `light`, `sober`) em desktop e mobile.
