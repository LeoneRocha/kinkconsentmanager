# Plano de implementação — Frontend · Modo Sim / Talvez / Não (Edição Simplificada)

> Kink Consent Manager (KCM) · 27/12/2026 (horário de Brasília). Somente documentação; frontend analisado em leitura.  
> Padrão: Angular 22, componentes `OnPush`, organização 4+1, signals, `@ngx-translate/core` em `pt-BR`, `en-US` e `es-ES`, Jest `^30.5.2`.  
> Requisito: a **Edição Simplificada** reutiliza **somente as questões de escala (`scale_matrix`)** da Edição Completa (hoje **166** de 185), para que todas as telas tenham o fluxo de 3 botões **Não / Talvez / Sim** + **Pular** / **Mais opções**.

## 1. Pontos do código atual

| Área | Arquivo(s) | Observação |
|---|---|---|
| Edições | `core/models/enums/checklist-version-type.ts`, `core/utils/checklist-version.helper.ts` | `FILLABLE_CHECKLIST_VERSIONS = [Minimal, Complete]`; catálogo por edição. |
| Seletor de edição | `features/checklist/pages/checklist-start-page/*`, `features/checklist/components/checklist-edition-picker/*` | Cartões montados por `CHECKLIST_EDITION_TEXTS`; contagem vem do catálogo da edição; edições oferecidas em `UI_BEHAVIOR_CONFIG.checklistVersions.offered`. |
| Fluxo de edição | `features/checklist/pages/checklist-start-page/checklist-edition-flow.service.ts` | Início do preenchimento por edição. |
| Modos de preenchimento | `features/checklist/components/checklist-mode-selector/*` | Rápido, Guiado, Clássico, Página única. |
| Catálogo | `core/services/checklist-catalog.service.ts`, `core/models/checklist-schema.model.ts` | `scaleSets` já previsto no modelo. |
| Respostas | `core/models/checklist-answer.model.ts` | `primaryScale`, `secondaryScale`, `viewMode`, `viewModeUpdatedAt`; payload v3. |
| Escala | `shared/components/scale-selector/*` | Seletor de 6 níveis reaproveitável em "Mais opções". |
| Preenchimento rápido | `features/checklist/components/quick-fill-scale-panels/*`, `quick-fill-wizard-modal/*` | Referência de fluxo rápido existente. |
| Compartilhado | `features/checklist/pages/shared-checklist-page/*` | Escolhe o catálogo por `versionType` do link. |
| Exportação | `features/export/services/*` | Rótulos da escala 0..5. |

## 2. Ondas

### FE-1 — Modelo e projeção do catálogo

- Criar `ChecklistAnswerModeType` (`Detailed = 0`, `YesMaybeNo = 1`) espelhando o backend.
- Criar a escolha de edição da interface `Simplified`, que **não** é um `versionType` novo: resolve para `ChecklistVersionType.Complete` + `answerMode = yes_maybe_no`.
- Criar `projectSimplifiedCatalog(complete)`: mantém apenas itens com `type === ChecklistQuestionType.ScaleMatrix` e remove grupos vazios. Hoje resulta em **166** perguntas e **11** grupos.
- Contagem do cartão da Simplificada = número de itens projetados (dinâmico; cresce com novos termos de escala na Completa).
- Testes Jest: projeção com o catálogo real (166), grupos removidos (`grp_safety_health`, `grp_preferred_materials_tools`, `grp_attraction_fantasy`), UIDs preservados.

### FE-2 — Seletor de edição

- Adicionar o cartão **Edição Simplificada** ao lado de **Edição Mínima** e **Edição Completa** em `checklist-edition-picker` / `checklist-start-page`.
- Textos em `CHECKLIST_EDITION_TEXTS` (ou estrutura equivalente para a escolha de interface), ícone sugerido `fa-solid fa-bolt` ou similar que não conflite com o modo Rápido.
- Salvar a escolha no aparelho junto da preferência de edição existente.
- Ao trocar entre Simplificada e Completa, manter todas as respostas (mesmo catálogo).

### FE-3 — Card rápido Sim / Talvez / Não

- Novo componente `simplified-answer-card` (`OnPush`, signals):
  - título, badge da categoria, descrição;
  - botões **Não** (grava 1), **Talvez** (grava 3), **Sim** (grava 4);
  - **Pular**: avança sem gravar;
  - **Mais opções**: expande `scale-selector` com 0..5 por papel e "Não se aplica".
- Papel duplo: um trio aplica o mesmo valor a `primaryScale` e `secondaryScale`; se já houver valores diferentes por papel, mostrar os dois valores e deixar a edição em "Mais opções".
- Leitura: 1 → Não; 2 e 3 → Talvez; 4 e 5 → Sim; 0 → Não se aplica; ausente → não respondido. Nunca reescrever ao abrir.
- Fluxo em sequência (um card por vez) e visão em lista; progresso "X de N respondidas".
- Acessibilidade: `aria-pressed`, foco visível, teclado, contraste nos temas.

### FE-4 — Persistência, compartilhamento e exportação

- Gravar `answerMode` e `answerModeUpdatedAt` no estado local e no `answersJson` enviado ao `PUT /api/v1/checklists/current`, com `versionType = Complete`.
- Rascunho JSON exportado/importado: preservar `answerMode` quando presente.
- `shared-checklist-page`: se o `answersJson` trouxer `answerMode = yes_maybe_no`, exibir em modo simplificado (somente leitura, só perguntas de escala); senão, exibir como hoje.
- Exportações PDF/PNG/CSV/XLSX e impressão: sem mudança de conteúdo; opcionalmente, rótulo indicando o modo.

### FE-5 — i18n e testes

- Chaves novas nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`), conforme tabela 6.1 do levantamento.
- Jest:
  - projeção do catálogo;
  - mapeamento de gravação e leitura;
  - papel duplo;
  - Pular não grava;
  - Mais opções grava 0..5;
  - abrir não altera valores 0, 2 e 5;
  - seletor mostra 3 cartões;
  - link compartilhado em modo simplificado e detalhado;
  - exportações continuam com rótulos 0..5;
  - textos nos 3 idiomas.

## 3. Critérios de aceite

1. O seletor apresenta **Edição Simplificada** ao lado de **Edição Mínima** e **Edição Completa**.
2. A Simplificada mostra somente perguntas `scale_matrix` da Completa (166 hoje) e acompanha automaticamente novos termos de escala.
3. Todas as telas da Simplificada usam Não / Talvez / Sim + Pular + Mais opções.
4. Respostas ficam na escala 0..5; exportação, impressão, compartilhamento e comparação seguem funcionando.
5. Clientes antigos continuam abrindo checklists e links como Completa detalhada.
6. Textos disponíveis em `pt-BR`, `en-US` e `es-ES`.
