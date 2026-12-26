# Melhoria: Rótulos Neutros (`Top` / `Bottom`) e Tooltip Explicativo nas Perguntas de Escala D/s

**Documento:** Levantamento Funcional e Técnico de Melhoria  
**Escopo:** Frontend Angular 22 (i18n, Preenchimento, Prévia e Exportação)  
**Status:** Implementada, aguardando validação  
**Data:** 2026-12-25  

---

## 1. Problema e Motivação

Nas perguntas de escala associadas ao par de papéis `dominant_submissive`, a interface atualmente exibe rótulos fixos e flexionados por gênero:

- **`pt-BR`:** `Dominante (Dom)` / `Submisso(a/e) (Sub)` e subtítulo `Eu conduzo a cena` / `Eu sou conduzido(a)`
- **`en-US`:** `Dominant` / `Submissive` e subtítulo `I lead the scene` / `I am led`
- **`es-ES`:** `Dominante (Dom)` / `Sumiso(a/e) (Sub)` e subtítulo `Yo guío la escena` / `Me dejo guiar`

### Por que melhorar

1. **Não rotular quem preenche:** quem responde o checklist pode atuar na posição ativa/receptiva de uma prática sem se identificar como Dominante, Submisso, Sádico ou Masoquista — e pode ser **Switch**, alternando papéis conforme a prática ou o momento.
2. **Linguagem naturalmente neutra:** adotar **`Top`** e **`Bottom`** (em português, inglês e espanhol) elimina a necessidade de flexões como `(a/e)` e `(a)` nos títulos e subtítulos da escala, mantendo a leitura limpa e inclusiva.
3. **Clareza sem poluir a tela (hover + clique no ícone):** um **tooltip/legenda explicativa** — exibida ao **passar o mouse** e também ao **clicar/tocar no ícone do papel** (garantindo acesso fácil no celular e via teclado) — diferencia claramente o papel físico/técnico (`Top` / `Bottom`) do papel psicológico/troca de poder (`Dom` / `Sub`), deixando explícito que uma pessoa pode ser Top sem ser Dom (ou Bottom sem ser Sub), além de poder ser Switch.
4. **Ícones preservados (agora interativos):** os ícones visuais atuais de `dominant_submissive` (`dominant` e `submissive` em `app-role-icon`) continuam exatamente os mesmos, passando a atuar também como gatilho clicável para exibir a legenda explicativa do papel.

---

## 2. Escopo e Fronteiras (O que muda e o que NÃO muda)

### O que MUDA
- Os textos visíveis de `roles.dominant_submissive` nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`).
- O contrato `ResolvedRolePairLabels` e `I18nService.getRoleLabels(...)` para suportar tooltips explicativos (`primaryTooltip` e `secondaryTooltip`).
- A exibição do tooltip (`[attr.title]` e suporte acessível) nos cabeçalhos/rótulos de papel nos modos de preenchimento e prévia.

### O que NÃO muda (Zero Breaking Change)
- **Enum e contrato de dados:** `ChecklistRolePairType.DominantSubmissive` (backend e frontend) e a chave i18n `roles.dominant_submissive` permanecem intactos. Nenhum schema (`checklist-v1.json`, `checklist-v1-complete.json`), resposta salva, backup JSON ou link compartilhado é afetado.
- **Ícones:** `ROLE_PAIR_ICONS[ChecklistRolePairType.DominantSubmissive]` em `quick-fill-steps.ts` permanece `['dominant', 'submissive']`.
- **Papéis do Perfil (`participantRoles.*`):** a lista de autoidentificação na página `/profile` (`Top`, `Bottom`, `Switch`, `Dominante`, `Submisso(a/e)`, `Sádico(a/e)`, `Masoquista`, etc.) **não** é alterada nesta melhoria — lá a pessoa escolhe explicitamente como se identifica.

---

## 3. Proposta de Textos nos 3 Idiomas (`assets/i18n/common/*.json`)

### 3.1 Bloco `roles.dominant_submissive`

| Chave | `pt-BR` (atual → proposto) | `en-US` (atual → proposto) | `es-ES` (atual → proposto) |
|---|---|---|---|
| `primary` | `Dominante (Dom)` → **`Top`** | `Dominant` → **`Top`** | `Dominante (Dom)` → **`Top`** |
| `secondary` | `Submisso(a/e) (Sub)` → **`Bottom`** | `Submissive` → **`Bottom`** | `Sumiso(a/e) (Sub)` → **`Bottom`** |
| `primaryPhrase` | `Eu conduzo a cena` *(mantido)* | `I lead the scene` *(mantido)* | `Yo guío la escena` *(mantido)* |
| `secondaryPhrase` | `Eu sou conduzido(a)` → **`Eu me deixo conduzir`** | `I am led` *(mantido)* | `Me dejo guiar` *(mantido)* |
| `primaryTooltip` *(novo)* | **`Top (Ativo/Executor): papel físico e técnico na prática — quem faz a ação. Dom (Dominador/Dominadora): papel psicológico e troca de poder — quem assume o controle. Uma pessoa pode ser Top sem ser Dom, ou ser Switch.`** | **`Top (Active/Doer): physical and technical role in the practice — who performs the action. Dom (Dominant): psychological role and power exchange — who takes control. Someone can be a Top without being a Dom, or be a Switch.`** | **`Top (Activo/Ejecutor): rol físico y técnico en la práctica — quien realiza la acción. Dom (Dominante): rol psicológico e intercambio de poder — quien asume el control. Una persona puede ser Top sin ser Dom, o ser Switch.`** |
| `secondaryTooltip` *(novo)* | **`Bottom (Receptivo): papel físico e técnico na prática — quem recebe a ação. Sub (Submisso/Submissa): papel psicológico e troca de poder — quem entrega o controle. Uma pessoa pode ser Bottom sem ser Sub, ou ser Switch.`** | **`Bottom (Receiver): physical and technical role in the practice — who receives the action. Sub (Submissive): psychological role and power exchange — who yields control. Someone can be a Bottom without being a Sub, or be a Switch.`** | **`Bottom (Receptivo): rol físico y técnico en la práctica — quien recibe la acción. Sub (Sumiso/Sumisa): rol psicológico e intercambio de poder — quien cede el control. Una persona puede ser Bottom sin ser Sub, o ser Switch.`** |

> **Observação opcional (para decisão do PO):** em `pt-BR`, `roles.self_partner.secondary` atualmente também contém flexão (`"Em Parceiro(a/e)"`). Se desejado no mesmo ciclo, pode ser ajustado para `"Na Outra Pessoa"` (alinhado ao `secondaryPhrase`: `"A outra pessoa usa"`), mantendo o mesmo padrão neutro.

---

## 4. Levantamento Técnico de Impacto no Código

### 4.1 Dicionários i18n
- `frontend/src/assets/i18n/common/pt-BR.json` (`roles.dominant_submissive`)
- `frontend/src/assets/i18n/common/en-US.json` (`roles.dominant_submissive`)
- `frontend/src/assets/i18n/common/es-ES.json` (`roles.dominant_submissive`)

### 4.2 Modelos e Serviços Core
- `frontend/src/app/core/models/export-config.model.ts`:
  - Estender `ResolvedRolePairLabels` com campos opcionais:
    ```ts
    export interface ResolvedRolePairLabels {
      readonly primary: string;
      readonly secondary?: string;
      readonly primaryPhrase?: string;
      readonly secondaryPhrase?: string;
      readonly primaryTooltip?: string;
      readonly secondaryTooltip?: string;
    }
    ```
- `frontend/src/app/core/services/i18n.service.ts`:
  - Em `getRoleLabels(pairId)`, incluir `'primaryTooltip'` e `'secondaryTooltip'` na lista de campos resolvidos de `roles.<legacyKey>.<field>`.
  - `buildRoleLabelsMap(...)` passa automaticamente a carregar esses campos quando presentes.

### 4.3 Componentes de Preenchimento e Prévia
1. **Preenchimento Rápido (`QuickFill`):**
   - `features/checklist/utils/quick-fill-steps.ts`: propagar `tooltip?: string` (`labels.primaryTooltip` / `labels.secondaryTooltip`) em cada item de `step.roles`, preservando `icon: 'dominant' | 'submissive'`.
   - `features/checklist/components/quick-fill-scale-panels/quick-fill-scale-panels.component.ts` e `.html`:
     - Adicionar `readonly tooltip?: string;` no modelo visual do papel.
     - Aplicar `[attr.title]="role.tooltip ?? null"` no cabeçalho/rótulo do papel (`.qf-scales__names` / `.qf-scales__role`) para **hover no desktop**.
     - **Clique no ícone:** quando `role.tooltip` estiver definido, renderizar o contêiner do ícone `.qf-scales__icon` como `<button type="button">` acessível (`[attr.aria-label]`, `[attr.title]="role.tooltip"`, `(click)="$event.stopPropagation(); openRoleLegend(role)"`) que abre a legenda explicativa em popover (`app-popper-popover`) ou diálogo informativo (`ConfirmDialogComponent`, mesmo padrão do ícone `i` das perguntas), garantindo leitura confortável tanto no **clique no desktop** quanto no **toque no celular**.
   - Nota: a legenda de atalhos no rodapé do Preenchimento Rápido (`Atalhos: 1–6 respondem "Top" e Q W E R T Y respondem "Bottom"...`) se atualiza automaticamente porque interpola `role.label`.
2. **Modo Clássico (`ClassicKinkSheetComponent`):**
   - Aplicar `[attr.title]="roleLabels.primaryTooltip ?? null"` e `[attr.title]="roleLabels.secondaryTooltip ?? null"` nos cabeçalhos das colunas de papel.
3. **Guiado (Passos) e Página Única (`DynamicQuestionItemComponent`):**
   - Aplicar `[attr.title]` no rótulo de cada papel (`roleLabels().primaryTooltip` / `roleLabels().secondaryTooltip`).
4. **Prévia e Página Compartilhada (`FullGridPreviewComponent`):**
   - Os cabeçalhos e linhas já consomem `texts.roles[...].primary` e `.secondary` automaticamente (`Top` / `Bottom`).
   - Opcionalmente expor `[attr.title]` nos cabeçalhos das colunas da prévia interativa.

### 4.4 Exportações (PNG, PDF, XLSX, CSV, Impressão)
- `ChecklistFlattenService` (`features/export/services/checklist-flatten.service.ts`) já consome `texts.roles[...].primary` e `.secondary` diretamente.
- **Benefício colateral:** `Top` e `Bottom` são mais curtos que `Dominante (Dom)` / `Submisso(a/e) (Sub)`, melhorando o aproveitamento de espaço nos cabeçalhos do **PDF Clássico**, **PNG**, **XLSX** e **Impressão** sem alterar a estrutura do layout (`R-GOV-CLASSIC-LAYOUT` preservado).

---

## 5. Plano de Implementação Sugerido (Em Blocos)

1. **Bloco 1 — i18n e Core (`I18nService` + `ResolvedRolePairLabels`):**
   - Atualizar `common/{pt-BR,en-US,es-ES}.json` com `Top`, `Bottom`, `secondaryPhrase` neutro em `pt-BR`, `primaryTooltip` e `secondaryTooltip`.
   - Estender `ResolvedRolePairLabels` e `I18nService.getRoleLabels`.
2. **Bloco 2 — Tooltip (hover) e Clique no Ícone nos Modos de Preenchimento e Prévia:**
   - Propagar `tooltip` em `quick-fill-steps.ts`, `quick-fill-scale-panels`, `dynamic-question-item`, `classic-kink-sheet` e `full-grid-preview`.
   - Tornar o ícone do papel clicável (`<button type="button">`, com `stopPropagation()` para não disparar foco/expansão indevida do painel) exibindo a legenda completa em popover/modal informativo (funciona no desktop e no mobile/touch).
3. **Bloco 3 — Testes e Validação:**
   - Atualizar fixtures/specs que referenciam os textos antigos (`Dominante (Dom)`, `Submisso(a/e) (Sub)`, `Dominant`, `Submissive`).
   - Adicionar testes cobrindo `primaryTooltip` / `secondaryTooltip` nos 3 idiomas e renderização do `title`.
   - Rodar `npx.cmd tsc`, `npx.cmd prettier --check`, `npm.cmd run check:i18n`, `npm.cmd run test:ci` e `npm.cmd run build:prod`.

---

## 6. Critérios de Aceite

- [x] Todas as perguntas de escala `dominant_submissive` exibem **`Top`** e **`Bottom`** nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`), sem flexões `(a/e)` ou `(a)`.
- [x] Os ícones atuais (`dominant` e `submissive`) permanecem inalterados.
- [x] Ao passar o mouse sobre `Top` ou `Bottom` (ou sobre o ícone), o tooltip explica a diferença entre o papel físico/técnico (`Top`/`Bottom`) e o papel psicológico/troca de poder (`Dom`/`Sub`), deixando claro que é possível ser Top sem ser Dom (ou Bottom sem ser Sub) ou ser Switch.
- [x] Ao clicar/tocar no ícone do papel (`Top` ou `Bottom`), a mesma legenda explicativa é exibida em popover ou diálogo acessível (desktop e mobile), sem interferir na seleção da escala.
- [x] `npm.cmd run check:i18n` passa com 100% de paridade entre `pt-BR`, `en-US` e `es-ES`.
- [ ] Nenhum contrato de schema, resposta salva, backup JSON ou API backend é quebrado (`ChecklistRolePairType.DominantSubmissive` preservado).
- [ ] Exportações (PNG, PDF, XLSX, CSV, Impressão) refletem `Top` / `Bottom` sem regressão de layout.

---

## 7. Itens do pedido do PO (2026-12-26)

- [x] Tooltip no padrão dos ícones do cabeçalho (`matTooltip`, `title` e `aria-label`).
- [x] Chave `kcm_accessibility_v1`, com migração de `kcm_a11y_v1` do visitante e de cada conta.
- [x] Padrão nos ícones das escalas: botão de informação ao lado do papel no Guiado, na Página única e no Clássico (`app-role-info-button`); no Preenchimento Rápido, o próprio ícone do papel.
- [x] Ícones das opções da escala com tooltip do nome da opção; o clique continua respondendo.
- [x] Confirmação antes de "Limpar" e de "Usar a mesma resposta nos dois", por botão e por atalho. Sem menção a substituição quando o outro lado está vazio; com os dois lados iguais, avança sem confirmar.

**Celular deitado (altura até 480px):** no Preenchimento Rápido, o ícone do papel continua visível e clicável, em tamanho compacto (2rem de largura, altura de toque). Só o ícone sem explicação é ocultado.

