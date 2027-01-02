# Checklist de Implementação e Progresso — Modo Mapeamento

> **Legenda:** `[ ]` Pendente · `[~]` Em andamento · `[x]` Concluído · `[-]` Descartado/Adiado
> **Referências:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend e Tokens](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Protótipos](./prototipos/)
> **Pré-requisitos:** concluir [Feature 1 — Novas Práticas e Grupos](../NovasPraticasEGrupos/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) e [Feature 2 — Famílias e Níveis](../FamiliasENiveis/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

## Fase 0 — Decisões pendentes (PO)
- [ ] Confirmar DP-01: comparação entre parceiros 100% client-side via link compartilhado existente.
- [ ] Confirmar DP-02: limite de 20 `Super` por lado como aviso suave não-bloqueante.
- [ ] Confirmar DP-03: número adaptativo de rodadas na etapa *Refinar* (com saída antecipada).
- [ ] Aprovar os protótipos visuais em [`prototipos/`](./prototipos/) e os tokens suaves dos 4 temas.

## Fase 1 — Backend (`B1 → B5`)
- [ ] `B1` Adicionar `ChecklistVersionType.Mapping = 5` e `ChecklistViewModeType.Mapping = 4` + regras de transição com `Complete (1)`.
- [ ] `B2` Implementar `MappingCatalogProjection.cs` e registrar em `ChecklistSchemaCatalog.cs`.
- [ ] `B3` Aceitar e validar bloco opcional `mappingMeta` (`superKeys`, `refineOrder`, `nonSexualOnly`) em `UpsertUserKinkChecklistRequestValidator.cs`.
- [ ] `B5` Criar testes xUnit (paridade de enums, projeção Mapping, persistência `KCM1` com `mappingMeta` e compartilhamento).

## Fase 2 — Frontend (`F1 → F8`)
- [ ] `F1` Estender enums TS (`Mapping = 5` / `4`), `ChecklistEditionFlowService` e projeção em `ChecklistCatalogService`.
- [ ] `F2` Adicionar tokens suaves `--kcm-map-*` nos 4 temas em `theme-presets.config.ts` e `styles/_variables.scss`.
- [ ] `F3` Implementar `MappingStateService` (ciclo 3 toques, contador Super, filtro não sexual, autosave local/nuvem, importação da Completa).
- [ ] `F4` Criar tela `mapping-explore` (chips suaves por grupo, busca por sinônimos, cards de família com revelação nível ≥ 2, seção *Gostos específicos*).
- [ ] `F5` Criar painel/bottom sheet `mapping-item-detail` (descrição, sinônimos, dois lados, 3 toques e aviso de risco).
- [ ] `F6` Implementar etapa `mapping-refine` e engine local de ordenação por rodadas.
- [ ] `F7` Implementar `mapping-result` (mapa + integração com Resultados Visuais da Feature 2) e `mapping-compare` (somente itens em comum).
- [ ] `F8` Adicionar traduções `pt-BR`, `en-US` e `es-ES` e suíte de testes Jest 30.

## Fase 3 — Privacidade, acessibilidade e homologação
- [ ] Auditar ausência total de telemetria de interação e de fontes/CDNs externos.
- [ ] Verificar que a comparação nunca renderiza nem expõe no DOM itens marcados por apenas uma pessoa.
- [ ] Testar responsividade (390×844 e 1440×900), teclado, `prefers-reduced-motion` e contraste AA nos 4 temas.
- [ ] Validar que Mínima, Completa e Simplificada permanecem sem regressões.
