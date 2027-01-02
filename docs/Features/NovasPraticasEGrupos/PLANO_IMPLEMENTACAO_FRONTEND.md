# Plano de Implementação — Frontend: Novas Práticas e Grupos

> Angular 22 (signals, `OnPush`, padrão 4+1) · Jest 30 · 02/01/2027 · Regras (`RN-*`) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> Caminhos relativos a `frontend/src/app/`, salvo indicação. Nenhum código-fonte foi alterado.

## 1. Ordem de execução

`F1 (Modelos) → F2 (Catálogo JSON + i18n 3 idiomas + Glossário) → F3 (UI de Aviso de Risco / Findom) → F4 (Contadores, filtros e exportação) → F5 (Testes Jest)`

A Edição Mínima (`checklist-v1.json`) não deve sofrer alterações visuais ou funcionais.

## 2. Etapas detalhadas

### F1 — Extensão de modelos e tipos do catálogo
- **Arquivos:** `core/models/checklist-schema.model.ts`, `core/models/checklist-catalog.raw.model.ts`, `core/services/checklist-catalog.service.ts`.
- Definir `ChecklistSensitivityFlag = 'financial_risk' | 'hygiene_health' | 'high_risk_rack' | 'emotional_intensity'`.
- Adicionar `sensitivityFlags` e `riskNoticeKey` opcionais em `ItemDefinition` e preservá-los na projeção da Edição Simplificada.

### F2 — Catálogo, traduções (`pt-BR`, `en-US`, `es-ES`) e Glossário
- **Arquivos:**
  - `frontend/src/assets/schemas/checklist-v1-complete.json` (v3.2 — +109 itens `scale_matrix`, +1 ou 2 novos grupos se aprovado em DP-01)
  - `frontend/src/assets/i18n/questions/{pt-BR,en-US,es-ES}.json`
  - `frontend/src/assets/i18n/questions/groups/{pt-BR,en-US,es-ES}.json` (caso novos grupos sejam criados)
  - `frontend/src/assets/schemas/glossary-v1.json` (entradas autorais para siglas e termos técnicos: *Findom*, *ATM*, *SPH*, *Figging*, *Wetlook*, *Looner*, *Stuckage*, *Cock warming*, etc.)
  - `core/models/__tests__/checklist-uid-golden.json` (atualizado sem alterar nenhum UID existente)
- **Regras:** textos 100% autorais; atualizar contagens nos cartões de seleção de edição (Completa: 350; Simplificada: 331).

### F3 — Componente de Aviso de Risco (Findom e práticas sinalizadas)
- Criar componente standalone `shared/components/practice-risk-notice/` (padrão 4+1: `.ts`, `.html`, `.scss`, `.spec.ts`).
- Integrar nos modos de preenchimento existentes (`features/checklist/` — Clássico, Rápido, Guiado e Página Única) e no detalhe do Glossário.
- Garantir contraste WCAG AA nos 4 temas (`sober`, `light`, `dark-mono`, `dark-red`) e confirmação informativa leve na 1ª marcação positiva do Findom (se DP-03 = B).

### F4 — Impacto em progresso, filtros, compartilhamento e exportação
- Revisar `core/services/checklist-state.service.ts` e `core/services/checklist-answers-payload.service.ts` para recalcular completude sobre 350 (Completa) ou 331 (Simplificada) em checklists antigos.
- Validar visualização de links compartilhados (novas perguntas sem resposta exibidas como *não respondido* ou filtráveis) e comportamento na exportação/impressão.

### F5 — Testes automatizados (Jest 30)
- `checklist-catalog.service.spec.ts`: contagem 350 / 331 / 51, integridade de UIDs e aviso do Findom.
- Teste de completude i18n: 100% das 109 novas chaves e `riskNoticeKey` presentes em `pt-BR`, `en-US` e `es-ES`.
- `practice-risk-notice.component.spec.ts`: renderização condicional e acessibilidade.
