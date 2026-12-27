# Levantamento funcional e técnico — Modo Sim / Talvez / Não (Edição Simplificada)

> Kink Consent Manager (KCM) · Levantamento de 27/12/2026 (horário de Brasília).  
> Somente documentação. `frontend/` e `backend/` foram analisados **somente em leitura**; nada foi alterado e não houve commit.  
> Idiomas do KCM: `pt-BR`, `en-US` e `es-ES`.

## 1. Objetivo

Criar uma nova **Edição Simplificada** com respostas rápidas **Não / Talvez / Sim** (`No / Maybe / Yes`), inspirada no fluxo de cards do "Try the checklist" de `https://app.kinkchecklist.com/try`, **reutilizando as perguntas da Edição Completa**.

Requisito complementar do usuário: a Edição Simplificada usa **somente as questões de escala** (`scale_matrix`) da Edição Completa. Ficam de fora perguntas de texto livre (`restricted_text`), escolha única (`single_choice`), escolha múltipla (`multiple_choice`) e materiais, para que **100% das telas** tenham o mesmo fluxo ágil de 3 botões **Não / Talvez / Sim**, mais **Pular** (`Skip`) e **Mais opções** (`More options`).

## 2. Diagnóstico do estado atual

### 2.1 Edições e catálogo

| Item | Estado atual (código real) |
|---|---|
| Edições | `ChecklistVersionType`: `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3` (valores congelados; espelhado entre TS e C#). |
| Catálogos | `checklist-v1.json` (Mínima, 51 perguntas) e `checklist-v1-complete.json` (Completa, 185 perguntas). Registro em `frontend/src/app/core/utils/checklist-version.helper.ts` (`CHECKLIST_CATALOG_BY_VERSION`, `FILLABLE_CHECKLIST_VERSIONS = [Minimal, Complete]`) e no backend em `EmbeddedChecklistCatalogProvider`. |
| Schema | `schemaVersion` `3.1`. O catálogo do backend é idêntico ao do frontend. |
| Seletor de edição | `checklist-start-page` + `checklist-edition-picker`, com textos em `checklist-edition-options.ts` (`CHECKLIST_EDITION_TEXTS`). Cartões "Edição Mínima" e "Edição Completa", com contagem de perguntas carregada do catálogo de cada edição. As edições oferecidas vêm de `UI_BEHAVIOR_CONFIG.checklistVersions.offered`. |
| Modos de preenchimento | `ChecklistViewModeType`: `Classic = 0`, `QuickFill = 1`, `Stepper = 2`, `Full = 3`. É o **modo de visualização**, independente da edição, gravado no `answersJson` (`viewMode` + `viewModeUpdatedAt`). |
| Tipos de pergunta | `ChecklistQuestionType`: `SingleChoice = 0`, `MultipleChoice = 1`, `RestrictedText = 2`, `ScaleMatrix = 3`. |

Composição por tipo:

| Tipo | Edição Mínima | Edição Completa |
|---|---:|---:|
| `scale_matrix` | 45 | **166** |
| `multiple_choice` | 4 | 8 |
| `single_choice` | 0 | 9 |
| `restricted_text` | 2 | 2 |
| **Total** | **51** | **185** |

Das 166 perguntas de escala da Completa, **158** têm papel duplo (Dar/Receber, Dominante/Submisso, Em mim/Na parceria, conforme `rolePairId` do grupo) e **8** são de papel único (grupo `grp_group_exhibition`).

### 2.2 Escala atual

| Valor | Chave | pt-BR | en-US | es-ES |
|---:|---|---|---|---|
| 0 | `not_applicable` | Não se aplica / Não responder | N/A / Prefer not to answer | No aplica / No responder |
| 1 | `hard_limit` | Limite Rígido (Não) | Hard Limit (No) | Límite Rígido (No) |
| 2 | `soft_limit` | Limite Flexível (Ressalvas) | Soft Limit (With caveats) | Límite Flexible (Con reservas) |
| 3 | `curious` | Interesse / Curiosidade | Interested / Curious | Interés / Curiosidad |
| 4 | `enjoy` | Gosto | Enjoy | Me gusta |
| 5 | `favorite` | Favorito | Favorite | Favorito |

Cada resposta de escala guarda `primaryScale` e, quando há papel duplo, `secondaryScale` (`ItemResponseValue`). Não existe campo de nota/comentário por pergunta no modelo atual.

### 2.3 Backend

- .NET 10 (`net10.0`), API V1: `GET/PUT/DELETE /api/v1/checklists/current`, `POST/PATCH/DELETE /api/v1/checklists/current/share`, `GET /api/v1/shared-checklists/{token}`.
- `UserKinkCheclist.VersionType` é coluna `smallint` (conversão `HasConversion<short>()`), sem `CHECK constraint`.
- O `answersJson` é validado por `UpsertUserKinkChecklistRequestValidator` contra o catálogo da edição (`schemaCatalog.HasCatalog(versionType)`). Escala fora do mapa (diferente de 0..5) é rejeitada nos formatos chaveados v2/v3.
- O documento é reescrito em v3 determinístico: só são preservados `formatVersion`, `answers`, `viewMode` e `viewModeUpdatedAt`. Propriedades desconhecidas na raiz **não** são preservadas; perguntas fora do catálogo da edição são descartadas.
- `PUT` sem `versionType` (app antigo) preserva respostas fora da Mínima quando o salvo é de edição maior. A descida `Complete -> Minimal` é recusada (`ChecklistVersionTypeDowngrade`).

### 2.4 Referência: "Try the checklist" (app.kinkchecklist.com/try)

- **518 atividades** em 15 categorias (extração real do catálogo público, conferida com os contadores renderizados no Chrome headless).
- Card simplificado (`SimplifiedActivityCard`): título, badge da categoria, descrição (2 linhas), três botões **No / Maybe / Yes**, link **Skip** e **More options**.
- Na referência, No/Maybe/Yes gravam os níveis **2, 3 e 4** da escala interna deles; **More options** abre um controle deslizante com a escala completa (incluindo "Never (Hard Limit)" = 1 e "Love it" = 5), preferência de papel e notas. **Skip** marca "Skipped, not counted".
- A referência **não** separa papel duplo nos três botões; o papel aparece só em "More options".

## 3. Proposta da Edição Simplificada

### 3.1 Onde entra

A Edição Simplificada aparece como **terceiro cartão** no passo de escolha da edição, ao lado de **Edição Mínima** e **Edição Completa**:

| Cartão | Perguntas | Resposta |
|---|---:|---|
| Edição Mínima | 51 | escala completa 0..5 e demais tipos |
| **Edição Simplificada (Sim / Talvez / Não)** | **166 hoje** (só `scale_matrix` da Completa) | 3 botões + Pular + Mais opções |
| Edição Completa | 185 | escala completa 0..5 e demais tipos |

Depois de escolher a edição, a pessoa continua escolhendo o modo de preenchimento (Rápido, Guiado, Clássico, Página única) quando fizer sentido; para a Simplificada, o padrão recomendado é um fluxo de cards em sequência (um card por vez, avançando ao responder), com opção de ver em lista.

### 3.2 Projeção dinâmica sobre o catálogo da Edição Completa

Não se cria um JSON novo com as perguntas. A Simplificada é uma **projeção em tempo de execução** do catálogo da Completa:

```ts
// Pseudocódigo
function projectSimplified(complete: ChecklistSchema): ChecklistSchema {
  const groups = complete.groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.type === ChecklistQuestionType.ScaleMatrix) }))
    .filter((g) => g.items.length > 0);
  return { ...complete, versionType: ChecklistVersionType.Complete, groups };
}
```

- Hoje: **166** perguntas de escala dentre as **185**.
- Quando os termos faltantes (ver `TERMOS_FALTANTES_EDICAO_COMPLETA.md`) forem incorporados à Edição Completa como `scale_matrix`, eles aparecem **automaticamente** na Simplificada, sem manutenção duplicada.
- Os mesmos `questionUid`, textos (`languageStringKey`), ícones, `rolePairId` e papel duplo são reaproveitados.
- Grupos sem nenhuma pergunta de escala não aparecem: hoje são `grp_safety_health` (9 perguntas), `grp_preferred_materials_tools` (2) e `grp_attraction_fantasy` (8). Sobram **11 grupos** com perguntas de escala.

### 3.3 Identidade persistida: edição x modo de resposta

| Alternativa | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. Novo `versionType = 4` (Simplified)** | Nova edição persistida na coluna `VersionType`. | Explícito no banco e no link compartilhado. | Valor novo de enum congelado; clientes antigos que recebem `versionType = 4` em um link compartilhado ou no `GET current` não reconhecem a edição (`isChecklistVersionType` devolve falso) e podem falhar ao abrir. Exige tratar subida/descida entre 3 edições. |
| **B. `versionType = Complete` + novo campo de modo de resposta** (recomendado) | A Simplificada é a Completa respondida em modo **Sim / Talvez / Não**. Persistir `answerMode` (ex.: `detailed = 0`, `yes_maybe_no = 1`) ao lado de `viewMode`, com `answerModeUpdatedAt`. | Retrocompatível: clientes antigos ignoram o campo desconhecido e mostram a Completa com a escala de 6 níveis, com as mesmas respostas. Mesmo catálogo, mesmas validações, mesmas perguntas. Trocar entre Simplificada e Completa não perde nada. | Exige pequena mudança no backend para ler e regravar o novo campo (hoje ele seria descartado na reescrita v3). |

**Recomendação:** alternativa **B**. Na interface, a pessoa vê três edições; por baixo, a Simplificada é `versionType = Complete` com `answerMode = yes_maybe_no`. O link compartilhado abre em modo simplificado para clientes novos e em modo detalhado (Completa) para clientes antigos, sem quebrar.

## 4. Modelo de dados e mapeamento de escala

### 4.1 Opção 1 — `scaleSet` dedicado `yes_maybe_no`

Criar um conjunto de escala próprio (o catálogo já prevê `scaleSets` no modelo `ChecklistSchema`) com valores próprios, por exemplo `no`, `maybe`, `yes`, gravados em um campo novo da resposta.

| Prós | Contras |
|---|---|
| Semântica pura de 3 estados. | Novo campo/valor no `answersJson`; backend precisa aceitar e validar. |
| Não "mistura" com a escala de 6 níveis. | Exportações (PDF, PNG, CSV, XLSX), impressão, link compartilhado e comparação entre parceiros precisam aprender o novo conjunto. |
| | Clientes antigos não entendem o valor. |
| | Ao abrir "Mais opções" ou mudar para a Completa, é preciso converter de qualquer forma. |

### 4.2 Opção 2 — mapeamento compatível sobre a escala 0..5 (recomendado)

| Botão | Valor gravado | Rótulo detalhado correspondente |
|---|---:|---|
| **Não** | `1` | Limite Rígido (Não) |
| **Talvez** | `3` | Interesse / Curiosidade |
| **Sim** | `4` | Gosto |
| **Pular** | nenhum | fica "não respondido" (a resposta não é criada ou é removida) |
| **Mais opções** | `0..5` | escala completa, papéis e "Não se aplica" |

Leitura de respostas já existentes quando a pessoa abre a Simplificada:

| Valor salvo | Exibição na Simplificada |
|---:|---|
| 1 | Não |
| 2 | Talvez (com indicação discreta "Limite flexível") |
| 3 | Talvez |
| 4 | Sim |
| 5 | Sim (com indicação discreta "Favorito") |
| 0 | Não se aplica (respondido em modo detalhado) |
| ausente | Não respondido |

Regra importante: **abrir** a Simplificada nunca reescreve valores detalhados (0, 2, 5). Só um novo clique em Não/Talvez/Sim substitui o valor daquele papel.

| Prós | Contras |
|---|---|
| Zero mudança de contrato de escala no backend (continua 0..5). | Perde nuance: "Limite flexível" aparece como Talvez e "Favorito" como Sim (mitigado pela indicação discreta). |
| Exportação, impressão, link compartilhado e comparação funcionam sem adaptação. | O mapeamento precisa ser documentado para quem compara respostas. |
| "Mais opções" e a troca para a Completa são imediatas: o valor já é da escala detalhada. | |
| A referência também usa níveis intermediários da própria escala para No/Maybe/Yes. | |

**Recomendação:** Opção 2.

### 4.3 Papéis duplos

- Em perguntas com papel duplo (158 das 166), o card simplificado mostra **um único trio de botões** aplicado aos dois papéis (`primaryScale` e `secondaryScale` recebem o mesmo valor), mantendo o fluxo de 3 botões.
- **Mais opções** abre os dois papéis separadamente com a escala completa, como no preenchimento detalhado.
- Se os dois papéis já tiverem valores diferentes (respondidos no modo detalhado), o card mostra os dois valores por papel em vez de um trio único, para não sobrescrever sem querer.
- Perguntas de papel único (8) usam só `primaryScale`.

### 4.4 Pular e Mais opções

- **Pular:** avança para o próximo card sem gravar resposta; a pergunta continua "não respondida" e pode ser respondida depois (filtro "Não respondidas").
- **Mais opções:** expande no próprio card a escala completa de 6 níveis por papel e o "Não se aplica". Como o modelo atual não tem nota por pergunta, notas ficam fora do escopo inicial (decisão D5).

## 5. UX do card

```
┌──────────────────────────────────────────┐
│ 24/7                          [D/s · Poder]│  <- título + badge da categoria
│                                          │
│ Descrição curta da prática, com opção    │
│ de expandir o texto completo.            │
│                                          │
│  [ Não ]   [ Talvez ]   [ Sim ]          │  <- 3 botões grandes
│                                          │
│  Pular                    Mais opções ▾  │
└──────────────────────────────────────────┘
```

- Botões com área de toque mínima de 44 px, estado selecionado com cor + ícone + `aria-pressed`.
- Cores reaproveitadas da escala: Não = cor do nível 1, Talvez = cor do nível 3, Sim = cor do nível 4, respeitando os temas atuais.
- Progresso "X de 166 respondidas"; puladas contam como não respondidas.
- Navegação por teclado (setas, 1/2/3 para Não/Talvez/Sim, S para pular) e leitura por leitor de tela.

## 6. Compatibilidade

| Área | Comportamento esperado |
|---|---|
| Exportação PDF/PNG/CSV/XLSX e impressão | Sem mudança: os valores são da escala 0..5 e os rótulos detalhados continuam valendo. Opcionalmente, indicar "Respondido no modo Sim / Talvez / Não". |
| Link compartilhado | Abre com o mesmo conteúdo. Cliente novo pode exibir em modo simplificado se `answerMode = yes_maybe_no`; cliente antigo mostra a Completa detalhada. |
| Comparação entre parceiros | Sem mudança: compara níveis 0..5. |
| Temas | Usa tokens existentes; funciona nos temas atuais. |
| Privacidade | Respostas continuam locais/criptografadas como hoje; nenhuma telemetria nova com conteúdo de respostas. |
| Idiomas | Todos os textos novos em `pt-BR`, `en-US` e `es-ES`. |
| Armazenamento local | Rascunho local guarda `answerMode` junto do estado, como já faz com `viewMode`. |

### 6.1 Textos sugeridos

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `modePickerEditionSimplifiedTitle` | Edição Simplificada | Simplified Edition | Edición Simplificada |
| `modePickerEditionSimplifiedHint` | {{count}} práticas para responder rápido: Não, Talvez ou Sim. | {{count}} practices to answer quickly: No, Maybe or Yes. | {{count}} prácticas para responder rápido: No, Tal vez o Sí. |
| `simplifiedAnswerNo` | Não | No | No |
| `simplifiedAnswerMaybe` | Talvez | Maybe | Tal vez |
| `simplifiedAnswerYes` | Sim | Yes | Sí |
| `simplifiedSkip` | Pular | Skip | Saltar |
| `simplifiedMoreOptions` | Mais opções | More options | Más opciones |
| `simplifiedSkippedNotCounted` | Pulada, ainda não respondida | Skipped, not answered yet | Saltada, aún sin responder |
| `simplifiedDetailedSoftLimit` | Limite flexível | Soft limit | Límite flexible |
| `simplifiedDetailedFavorite` | Favorito | Favorite | Favorito |
| `simplifiedProgress` | {{answered}} de {{total}} respondidas | {{answered}} of {{total}} answered | {{answered}} de {{total}} respondidas |

## 7. Termos faltantes

A varredura de `app.kinkchecklist.com/try` encontrou **518** atividades: **452** já existem no KCM e **66** faltam (59 conceitos distintos após juntar duplicatas). Detalhes, originais e traduções em `TERMOS_FALTANTES_EDICAO_COMPLETA.md`. Os termos adicionados à Completa como `scale_matrix` entram automaticamente na Simplificada.

## 8. Decisões em aberto

| ID | Decisão | Recomendação |
|---|---|---|
| D1 | Identidade persistida: novo `versionType = 4` ou `Complete` + `answerMode`. | `Complete` + `answerMode` (retrocompatível). |
| D2 | Escala: `scaleSet` dedicado ou mapeamento sobre 0..5. | Mapeamento sobre 0..5 (Não=1, Talvez=3, Sim=4, Pular=não respondido). |
| D3 | Papel duplo: um trio para os dois papéis ou dois trios. | Um trio aplicado aos dois papéis; separar em "Mais opções". |
| D4 | Nome do cartão. | "Edição Simplificada" com subtítulo "Sim / Talvez / Não". |
| D5 | Notas por pergunta em "Mais opções". | Fora do escopo inicial (não há campo de nota no modelo). |
| D6 | Quais termos faltantes entram e em que tipo. | Incluir os conceitos distintos como `scale_matrix`, exceto bestialidade e itens genéricos. |
