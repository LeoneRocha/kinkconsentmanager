# Checklist de Implementação e Progresso — Novas Práticas e Grupos

> **Legenda:** `[ ]` Pendente · `[~]` Em andamento · `[x]` Concluído · `[-]` Descartado/Adiado
> **Referências:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Novas Práticas](./LEVANTAMENTO_NOVAS_PRATICAS.md) · [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)

## Fase 0 — Decisões pendentes (PO)
- [ ] Definir DP-01: criar novos grupos (`grp_body_visual_fetishes` / `grp_protocols_service`) ou manter nos 14 grupos atuais.
- [ ] Definir DP-02: publicação em 1 release único (109 práticas) ou em 2 ondas (35 Alta/Média + 74 Baixa).
- [ ] Definir DP-03: UX do aviso de risco do Findom (inline apenas vs. inline + confirmação leve na 1ª marcação).
- [ ] Revisar redação final autoral das descrições em `pt-BR`, `en-US` e `es-ES` em `NovasPraticas_Kinkverge.xlsx`.

## Fase 1 — Backend (`B1 → B5`)
- [ ] `B1` Estender DTOs do catálogo e `ChecklistCatalogParser.cs` para `sensitivityFlags` e `riskNoticeKey`.
- [ ] `B2` Atualizar `checklist-v1-complete.json` embutido para schema v3.2 (+109 itens `scale_matrix` e novos grupos, se aprovados).
- [ ] `B2` Confirmar projeção automática de 331 itens em `SimplifiedCatalogProjection.cs`.
- [ ] `B3` Validar compatibilidade de payloads v3.1, limites de tamanho em `UpsertUserKinkChecklistRequestValidator.cs` e leitura de links compartilhados antigos.
- [ ] `B5` Criar/atualizar testes xUnit (parser, projeção, paridade de UIDs e compatibilidade retroativa).

## Fase 2 — Frontend (`F1 → F5`)
- [ ] `F1` Estender `checklist-schema.model.ts`, `checklist-catalog.raw.model.ts` e `checklist-catalog.service.ts`.
- [ ] `F2` Atualizar `frontend/src/assets/schemas/checklist-v1-complete.json` (sincronizado com o backend) e `checklist-uid-golden.json`.
- [ ] `F2` Adicionar chaves i18n autorais das 109 práticas e avisos de risco em `pt-BR.json`, `en-US.json` e `es-ES.json`.
- [ ] `F2` Adicionar termos técnicos novos em `frontend/src/assets/schemas/glossary-v1.json` nos 3 idiomas.
- [ ] `F3` Criar componente `practice-risk-notice` e integrá-lo nos modos Clássico, Rápido, Guiado e Página Única.
- [ ] `F4` Validar contadores de progresso, filtros, compartilhamento e exportação/impressão com 350/331 perguntas.
- [ ] `F5` Criar/atualizar testes Jest (catálogo, completude i18n nos 3 idiomas e componente de aviso de risco).

## Fase 3 — Qualidade e homologação
- [ ] Conferir que a Edição Mínima (51 perguntas) permanece inalterada.
- [ ] Conferir conformidade de privacidade (sem telemetria, sem fontes externas, sem cópia de textos do Kinkverge).
- [ ] Revisar visual nos 4 temas (`sober`, `light`, `dark-mono`, `dark-red`) em desktop e mobile.
- [ ] Validar build de produção (frontend + backend) e cobertura de testes sem regressões.
