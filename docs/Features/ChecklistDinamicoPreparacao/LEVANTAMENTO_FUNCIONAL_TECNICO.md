# Levantamento Funcional e Técnico — Preparação das perguntas fixas para o futuro editor de checklist dinâmico

**Projeto:** KinkConsentManager · **Tema:** preparar o catálogo fixo de perguntas (grupos, perguntas, opções) para um editor de checklist dinâmico **futuro**, e levar as respostas "estáveis" (múltipla escolha e descritivas) para o perfil.  
**Data do levantamento:** 09/12/2026 · **Origem das decisões:** ligações de voz com o dono do produto em 09/12/2026.  
**Documentos irmãos (mesma pasta):**
- `PLANO_IMPLEMENTACAO_BACKEND.md` (BE)
- `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE)
- `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (itens `CD-xx`, ondas e status)

**Documentos relacionados (não substituídos por este):**
- `docs/Features/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` — notas de i18n e checklist personalizável multilíngue (V2+). Este levantamento **complementa** esse documento: ele trata da **estrutura de dados e de ordenação**; aquele trata de **idiomas** do checklist personalizado.
- `docs/Features/ProtecaoDadosPerfilChecklistLogin/` — plano de proteção de dados (envelope `KCM1`). Este plano é compatível com ele (ver §5).
- `docs/Features/Ideias/Ideias.md` — não trata do tema.

> **Escopo desta rodada (D-09):** **não** vamos criar o editor. Só preparamos as perguntas fixas. Tudo que é do editor aparece marcado como **(futuro)** e fica **fora de escopo**.

---

## 1. Decisões do dono do produto

Texto fiel às notas `EDITOR_CHECKLIST_DINAMICO_DECISOES.md` (09/12/2026). A coluna "Escopo" diz o que entra agora.

| ID | Data | Decisão | Escopo |
|---|---|---|---|
| D-01 | 09/12/2026 | **Editor futuro de formulário/checklist dinâmico.** O usuário pega um modelo (template) de perguntas, edita e cria o próprio formulário/checklist. Existe **um único registro base versionado** no banco; cada usuário **clona** esse base e personaliza a sua cópia. | **Futuro.** Agora: só preparar (catálogo versionado e IDs estáveis) |
| D-02 | 09/12/2026 | **Grupos/categorias e ordenação.** Hoje as perguntas já têm grupos/categorias e ordem. O editor deve suportar a ordem dos grupos e a ordem das perguntas dentro de cada grupo, **tanto na exibição quanto no fluxo** do questionário. | **Agora** para as perguntas fixas |
| D-03 | 09/12/2026 | **Identificador único para perguntas personalizadas.** Quando o usuário gera o próprio checklist, cada pergunta nova recebe um identificador único no padrão `custom_question_one`, `custom_question_two` etc. | **Futuro.** Agora: reservar o padrão e validar que o catálogo base não o usa |
| D-04 | 09/12/2026 | **Marcação de origem da pergunta/resposta.** Cada pergunta carrega um identificador dizendo se a resposta veio da versão personalizada (`custom`) ou da versão base, para manter compatibilidade. | **Agora** o campo `origin` (sempre `base`); `custom` é futuro |
| D-05 | 09/12/2026 | **Modo de compatibilidade com o sistema atual.** As perguntas base continuam sendo salvas no formato básico existente e carregam já preenchidas. Os IDs antigos e os novos precisam ser **equivalentes** (mapeamento 1:1). | **Agora** |
| D-06 | 09/12/2026 | **Conversão ao carregar dados antigos.** Ao carregar um checklist no formato antigo, o sistema salva no formato novo, aplicando o mapeamento de IDs entre perguntas e respostas. | **Agora** |
| D-07 | 09/12/2026 | **Sem armazenamento duplicado.** Reutilizar a mesma coluna JSON existente (hoje `UserKinkCheclist.AnswersJson`): uma única coluna, sem redundância entre formato antigo e novo. | **Agora** (ver §3.2: a coluna hoje se chama `AnswersJsonProtected`) |
| D-08 | 09/12/2026 | **Respostas de perfil para perguntas que não são Dar/Receber.** As perguntas de múltipla escolha e as descritivas ganham uma seção no **perfil** (não no editor). O usuário cadastra uma vez e elas ficam disponíveis para o checklist. Ao iniciar um checklist, vêm **pré-preenchidas, porém não respondidas** (status próprio). O usuário passa pelos passos para conferir; **não há botão extra de revisão**: ao clicar em **"Próximo"** a pergunta é marcada como revisada. Objetivo: transparência e pouca poluição visual. | **Agora** |
| D-09 | 09/12/2026 | **Escopo agora: sem editor.** Só as perguntas fixas são preparadas: grupos e perguntas dentro de cada grupo podem ser **ordenados**; **grupos, perguntas e respostas (opções)** têm um **identificador autogerado**. | **Agora** |

### 1.1 Decisões complementares (respostas às perguntas Q-01 a Q-12, 09/12/2026)

Detalhe de cada uma em §6.

| ID | Data | Decisão | Escopo |
|---|---|---|---|
| D-10 | 09/12/2026 | **Os dois IDs juntos** em cada resposta: ID legível legado + `uid`, equivalentes; o resolver aceita qualquer um na leitura (Q-01). | Agora |
| D-11 | 09/12/2026 | `uid` = GUID gerado uma vez e congelado no catálogo, com teste *golden* (Q-02). | Agora |
| D-12 | 09/12/2026 | As **6** perguntas elegíveis vão para o perfil, incluindo `item_bondage_materials` e `item_impact_tools` (Q-03). | Agora |
| D-13 | 09/12/2026 | Classic, full e quick-fill: pré-preenchida vira revisada **ao aparecer na tela**; stepper: no **"Próximo"** (Q-04). | Agora |
| D-14 | 09/12/2026 | Mudar o perfil não afeta checklist em andamento; o pré-preenchimento é uma cópia feita ao iniciar (Q-05). | Agora |
| D-15 | 09/12/2026 | Conversão ao abrir (GET com CAS, sem incrementar `Version`, atrás de flag) **e** job em lote para todos os legados (Q-06). | Agora |
| D-16 | 09/12/2026 | Modo local/visitante sem pré-preenchimento (Q-07). | Agora |
| D-17 | 09/12/2026 | Corrigir `other` × `__other__` nesta rodada, aceitando os dois na leitura (Q-08). | Agora |
| D-18 | 09/12/2026 | Catálogo `1.1.0`; `1.0.0` aceito e convertido (Q-09). | Agora |
| D-19 | 09/12/2026 | Manter as duas cópias do catálogo (FE e BE) e ampliar o teste de paridade (Q-10). | Agora |
| D-20 | 09/12/2026 | Rascunho JSON exportado com ID legível e `uid` juntos; importação aceita antigo e novo (Q-11). | Agora |
| D-21 | 09/12/2026 | Remover `origin` e `reviewStatus` do JSON do link público (Q-12). | Agora |

---

## 2. Objetivo e limites

**Objetivo:** deixar o catálogo fixo (hoje `checklist-v1.json`) e o formato das respostas prontos para, no futuro, um editor clonar e personalizar, **sem** construir o editor e **sem** quebrar nenhum dado existente.

**Dentro do escopo:**
1. Ordem explícita e usada de ponta a ponta (grupos e perguntas) — D-02.
2. Identificadores autogerados e imutáveis para grupo, pergunta e opção — D-09.
3. Novo formato de `AnswersJson` com `formatVersion`, `origin` e `reviewStatus`, na mesma coluna — D-04, D-07.
4. Conversão do formato antigo (ao abrir e por job em lote), com mapeamento de IDs — D-05, D-06, D-15.
5. Seção no perfil para as respostas estáveis (múltipla escolha e descritivas) e pré-preenchimento "não revisada" → "revisada" ao clicar em "Próximo" — D-08.
6. Respostas com os dois IDs (legível + `uid`) — D-10; rascunho exportado idem — D-20.

**Fora do escopo (futuro, não implementar):**
- Editor, clonagem do catálogo por usuário, tabela do registro base no banco, IDs `custom_question_*`, idiomas por checklist personalizado (ver o documento de i18n citado acima).

**O que fica preparado para o editor (sem construí-lo):**

| Preparação agora | Uso futuro |
|---|---|
| `uid` imutável em grupo, pergunta e opção | O clone do usuário referencia o `uid` base; o diff base × clone é estável |
| `order` em grupo, pergunta e opção (hoje a pergunta não tem `order`) | O editor reordena alterando só `order` |
| `catalog` versionado (`schemaVersion`) com mapa `id legado ↔ uid` | Registro base versionado no banco = esse mesmo JSON carregado em tabela |
| `origin` por resposta (`base`) | `custom` quando houver pergunta criada pelo usuário |
| Prefixo reservado `custom_question_` | Evita colisão com IDs do catálogo base |
| `formatVersion` dentro do JSON de respostas | Evolução do formato sem nova coluna |
| `profileEligible` na pergunta | O editor poderá marcar perguntas "estáveis" |

---

## 3. Estado atual do código (levantado em 09/12/2026, repositório limpo em `main`)

### 3.1 Catálogo de perguntas

| Item | Onde está | Observação |
|---|---|---|
| Definição do catálogo (frontend) | `frontend/src/assets/schemas/checklist-v1.json` | Carregado por `StaticJsonSchemaRepository` (`getChecklistSchema('v1')`), só valida `schemaVersion`, `scales` e `groups`; **não ordena nada** |
| Definição do catálogo (backend) | `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/checklist-v1.json` (recurso embutido) + `EmbeddedChecklistSchemaCatalog.cs` | **Cópia separada** do frontend. Só aceita a versão `1.0.0` e guarda apenas `Id` e `Type` por pergunta (`ChecklistSchemaItemDefinition`) |
| Paridade FE × BE | `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/ChecklistSchemaParityTests.cs` | Compara só `id` e `type`, e as contagens (51 perguntas: 45 `scale_matrix`, 1 `single_choice`, 3 `multiple_choice`, 2 `restricted_text`) |
| Modelo TypeScript | `frontend/src/app/core/models/checklist-schema.model.ts` | `GroupDefinition.order` existe; `ItemDefinition` **não tem `order`**; `ChoiceOptionDefinition.order` existe |
| Traduções | `frontend/src/assets/i18n/questions/{pt-BR,en-US,es-ES}.json` (perguntas e opções) e `.../questions/groups/*.json` (grupos) | Chaveadas pelo **ID legível** (`item_*`, `opt_*`, `grp_*`) |
| Integridade do schema | `frontend/src/app/core/models/__tests__/schema-integrity.spec.ts` | Valida IDs únicos, `groupId`, `participantRoles` e paridade das traduções |

**Estrutura do catálogo v1 (1.0.0):** 8 grupos, 51 perguntas.

| Grupo (`id`) | `order` | Perguntas | Perguntas não-Dar/Receber |
|---|---|---|---|
| `grp_safety_health` | 1 | 4 | `item_safeword_system` (single_choice), `item_aftercare_preferences` (multiple_choice), `item_medical_allergies` (restricted_text), `item_psychological_triggers` (restricted_text) |
| `grp_affection_general` | 2 | 7 | — |
| `grp_bondage_restraint` | 3 | 9 | `item_bondage_materials` (multiple_choice) |
| `grp_impact_play` | 4 | 7 | `item_impact_tools` (multiple_choice) |
| `grp_sensation_pain` | 5 | 7 | — |
| `grp_domination_power` | 6 | 7 | — |
| `grp_roleplay_gear` | 7 | 6 | — |
| `grp_breath_edge` | 8 | 4 | — |

**Tipos de pergunta (`QuestionType`):** `scale_matrix` (Dar/Receber, com `dualRole`), `single_choice`, `multiple_choice`, `restricted_text`. Os IDs de opção (`opt_sw_traffic_light` etc.) já existem e têm `order`; a pergunta **não** tem `order` e a ordem hoje é a posição no array.

**Os 6 candidatos de D-08** (tudo que não é `scale_matrix`): os 4 de `grp_safety_health`, `item_bondage_materials` e `item_impact_tools`. Há ainda `allowOtherOption` e `maxLength` (120 nas escolhas, 300 nos textos).

### 3.2 Armazenamento das respostas

| Item | Onde está | Observação |
|---|---|---|
| Entidade | `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkCheclist.cs` | A coluna `AnswersJson` **não existe mais**: a migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11` a removeu. A coluna única atual é **`AnswersJsonProtected`** (`jsonb`), mais `PayloadId`, `PayloadFormat` (=1) e `KekVersion` |
| Configuração EF | `.../Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs` | `AnswersJsonProtected` `jsonb` obrigatório |
| Proteção | `.../Service/Security/ChecklistPayloadProtector.cs` (`IChecklistPayloadProtector`) | Só envelope `KCM1` (Zstd opcional + AES-GCM, DEK por registro, AAD com `PayloadId`/`UserKinkId`). O conteúdo cifrado é o **JSON puro de respostas** |
| Escrita/leitura | `.../Service/Services/UserKinkChecklistService.cs` (`ApplyProtectedAnswers`, `ReadPlainAnswers`, `GetCurrentAsync`, `UpsertCurrentAsync`, `StartNewAsync`) | `StartNewAsync` grava `"{}"` |
| Cache de links | `.../Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Guarda o `AnswersJsonProtected` copiado |
| Rotas | `ChecklistsController`: `POST api/v1/checklists`, `GET/PUT/DELETE api/v1/checklists/current`, `POST/DELETE .../current/share` | O cliente envia `answersJson` como string |

**Formato atual do JSON de respostas (v1, "plano"):** um objeto cujas chaves são os **IDs legíveis das perguntas** e os valores são `ItemResponseValue`:

```json
{
  "item_cuddling_affection": { "primaryScale": "enjoy", "secondaryScale": "curious" },
  "item_safeword_system":    { "selectedOption": "opt_sw_traffic_light" },
  "item_aftercare_preferences": { "selectedOptions": ["opt_ac_cuddling", "__other__"], "otherText": "…" },
  "item_medical_allergies":  { "customText": "…" }
}
```

Não há versão de formato, nem origem, nem status de revisão. `ItemResponseValue` está em `frontend/src/app/core/models/checklist-answer.model.ts`.

### 3.3 Validação e completude no backend

| Item | Onde | Observação |
|---|---|---|
| Upsert | `Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs` | Só exige JSON objeto e ≤ 512 KB (`MaxAnswersJsonBytes`); `SchemaVersion` SemVer |
| Completude | `Domain/Validators/Checklists/ChecklistCompletionValidator.cs` + `Service/Services/ChecklistCompletionService.cs` | Lê `answersRoot.TryGetProperty(item.Id)` **na raiz**: o formato novo (com envelope) quebraria isto se não houver adaptador |
| Constante "outro" | `ChecklistCompletionValidator.OtherOptionValue = "other"` | **Divergência:** o frontend usa `OTHER_OPTION_VALUE = '__other__'` (`checklist-answer.model.ts`). Para o backend, `"__other__"` é uma opção comum e conta como respondida mesmo sem `otherText` |

### 3.4 Perfil

| Item | Onde | Observação |
|---|---|---|
| Entidade | `Domain/Entities/UserKinkProfile.cs` | `MetadataProtected` (KCM1, `jsonb`), `DisplayNameProtected`, `PayloadFormat`, `KekVersion`. A coluna `Metadata` legada foi removida na Onda 11 |
| Modelo | `Domain/Models/UserKinkProfileMetadata.cs` | `Roles`, `PainTolerance`, experiências, `RelationshipTypes`, `Locations`, `InterestCategories`, `IncludeProfileInShareByDefault`. **Não guarda respostas do checklist** |
| Validação | `Domain/Validators/Profiles/UpsertUserKinkProfileRequestValidator.cs` | Limites Free/Paid para itens personalizados |
| API / Serviço | `ProfilesController`, `Service/Services/UserKinkProfileService.cs` | — |
| Snapshot público | `SharedProfileSnapshot` / `SharedProfilePublicDto` | "Zero-PII": nunca deve conter as respostas do checklist guardadas no perfil |
| Frontend | `frontend/src/app/features/profile/pages/profile-page/profile-page.component.{ts,html}`, `core/models/user-profile.model.ts`, `core/services/profile-api.service.ts`, `user-profile-state.service.ts` | Hoje a página de perfil cobre papéis, tolerância, experiência, relacionamentos, locais e interesses |

### 3.5 Fluxo do passo a passo no frontend

| Item | Onde | Observação |
|---|---|---|
| Página | `frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.ts` | Usa `checklistState.filteredGroups`, `activeCategoryIndex` |
| Estado | `frontend/src/app/core/services/checklist-state.service.ts` | `filteredGroups` devolve `schema.groups` **sem ordenar**; `normalizeResponse` **descarta campos desconhecidos** (`origin`/`reviewStatus` seriam perdidos); `restoreFromEncryptedAutosave` e `hydrateFromPersistence` **rejeitam** `schemaVersion` diferente de `'1.0.0'` (`DEFAULT_SCHEMA_VERSION`); `activeCategoryIndex` é **índice numérico** persistido |
| Passos | `.../components/checklist-stepper/checklist-stepper.component.{ts,html}` | Um passo = um **grupo**; botão "Próximo Passo" (`goNextStep` → `selectStep`); `isGroupCompleted` = todos os itens do grupo respondidos; só avança se completo (`canAdvanceTo`); passo final = revisão/conclusão |
| Outros modos | `classic-kink-sheet`, `full-view-container`, `quick-fill-wizard-modal` | **Não têm** "Próximo" por grupo. O quick-fill já cobre perguntas de escolha (linhas 173–560) |
| Ordenação | `checklist-flatten.service.ts`, `full-grid-preview.component.ts` ordenam `groups` por `order`; **o stepper, o estado e o classic não ordenam** | Hoje só funciona porque o array do JSON já está em ordem |
| Persistência na nuvem | `checklist-cloud-autosave.service.ts` (`JSON.stringify(draft.answers)`, `parseAnswersJson`) | O cliente monta o JSON plano |
| Link público | `shared-checklist-page.component.ts` (`parseAnswersJson`) | Lê o objeto plano |
| Rascunho JSON exportado | `features/export/services/json-draft.service.ts`, modelo `ChecklistDraft` | Exportação/importação usa o mapa plano `answers` |

### 3.6 Estado do plano de proteção de dados (impacto)

O código já está **à frente** dos documentos de `ProtecaoDadosPerfilChecklistLogin`: as migrations `AddDataProtectionWaves1To4` e `PurgeLegacyAndMigrationColumnsWave11` existem, e `AnswersJson`/`Metadata` legados já foram removidos. O `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` desse plano ainda mostra as ondas como pendentes (atualizado em 08/12/2026). **Consequência para este plano:** não há mais "janela dual" para o checklist; todo registro está em `KCM1`. A conversão de formato deste plano acontece **dentro** do texto plano antes de cifrar.

---

## 4. Lacunas (o que falta para atender às decisões)

| ID | Lacuna | Decisão |
|---|---|---|
| G-01 | A pergunta não tem `order`; a ordem é a posição no array | D-02 |
| G-02 | Nenhuma tela usa a ordem de forma centralizada; o stepper confia no array | D-02 |
| G-03 | Não existe identificador autogerado; os IDs são texto legível e fazem parte das chaves de tradução | D-09 |
| G-04 | Não há `formatVersion`, `origin` nem `reviewStatus` no JSON de respostas | D-04, D-07 |
| G-05 | Não há mapa de equivalência entre ID legado e `uid`; nem conversor | D-05, D-06 |
| G-06 | Catálogos duplicados (FE e BE) com paridade parcial; BE só guarda `Id` e `Type` | D-01, D-09 |
| G-07 | O perfil não guarda respostas do checklist | D-08 |
| G-08 | O stepper bloqueia o avanço até o grupo estar respondido; não existe estado "pré-preenchida, não revisada" | D-08 |
| G-09 | O estado do FE rejeita `schemaVersion` ≠ `1.0.0` e descarta campos desconhecidos | D-04, D-08 |
| G-10 | `activeCategoryIndex` é por índice: ao reordenar o catálogo, o usuário retomaria no grupo errado | D-02 |
| G-11 | Divergência `other` × `__other__` entre BE e FE | D-17 (achado) |
| G-12 | O link público e a exportação devolvem o JSON plano; precisam do adaptador e **não** devem vazar `reviewStatus` | D-04, D-08, D-21 |

---

## 5. Compatibilidade com o plano de proteção de dados

1. **Mesma coluna, mesmo envelope.** O novo formato vive **dentro** do JSON plano que o `ChecklistPayloadProtector` cifra. Não há coluna nova no checklist (D-07). Nenhuma mudança no `KCM1`, na KEK ou no AAD.
2. **`formatVersion` é interno ao JSON** e fica **antes da cifragem**; o `PayloadFormat` (=1, versão do envelope) continua significando "KCM1" e **não** é reaproveitado para o formato das respostas.
3. **Sem dupla escrita.** Como o legado já foi expurgado, grava-se só o formato novo; a leitura aceita os dois formatos até a conversão de todos os registros.
4. **Perfil.** As respostas estáveis entram **dentro** do `UserKinkProfileMetadata` (já cifrado em `MetadataProtected`): sem coluna nova, sem texto claro. Observação: `item_medical_allergies` e `item_psychological_triggers` são dados de saúde/sensíveis (LGPD art. 5º, II), por isso **nunca** vão para logs, snapshot público ou exportação do perfil.
5. **Cache de links** (`SharedChecklistCacheEntry`) copia o `AnswersJsonProtected`: a conversão deve invalidar a entrada do cache.
6. **Rotação de KEK** (`KekRewrapJob`) não é afetada: reembrulha a DEK e não lê o JSON.
7. **Rate limit e logs** (ondas 7/8, opcionais): não registrar o conteúdo de respostas nem `uid` de pergunta sensível.

---

## 6. Perguntas decididas (respostas de 09/12/2026)

As 12 perguntas em aberto foram respondidas pelo dono do produto em **09/12/2026** e passam a ser decisões **D-10 a D-21**. Não há mais perguntas em aberto.

| ID | Data | Pergunta original | Decisão | Nova decisão |
|---|---|---|---|---|
| Q-01 | 09/12/2026 | **Chave das respostas no formato novo:** `uid` autogerado ou ID legível? | **Os dois IDs.** Cada resposta guarda o **ID legível legado e o `uid` juntos**, equivalentes, para que os dados já salvos continuem compatíveis. O resolver aceita qualquer um dos dois na leitura. | **D-10** |
| Q-02 | 09/12/2026 | **Formato do `uid`:** GUID congelado ou UUIDv5 derivado do ID legado? | **GUID gerado uma vez e congelado** no catálogo (teste *golden*). A compatibilidade vem de manter o ID legado ao lado do `uid` (D-10). | **D-11** |
| Q-03 | 09/12/2026 | **Perguntas elegíveis para o perfil:** as 6 ou só algumas? | **As 6**, incluindo `item_bondage_materials` e `item_impact_tools`. | **D-12** |
| Q-04 | 09/12/2026 | **Modos sem "Próximo"** (classic, full, quick-fill): como a pré-preenchida vira "revisada"? | Nesses modos, a pergunta pré-preenchida vira **"revisada" quando aparece na tela** (visível na área visível do navegador). **No stepper**, continua sendo no **"Próximo"**. | **D-13** |
| Q-05 | 09/12/2026 | **Alterar o perfil depois** afeta um checklist em andamento? | **Não.** O pré-preenchimento é uma cópia feita quando o checklist é iniciado. | **D-14** |
| Q-06 | 09/12/2026 | **Converter ao carregar = escrever em um GET?** | **Sim**, ao abrir o checklist (gravação no GET com *compare-and-swap*, sem incrementar a `Version`, atrás de feature flag) **e também** um **job em lote** que converte todos os registros legados. | **D-15** |
| Q-07 | 09/12/2026 | **Visitantes sem conta (modo local)** têm pré-preenchimento? | **Não.** O modo local/visitante fica sem pré-preenchimento. | **D-16** |
| Q-08 | 09/12/2026 | **Divergência `other` × `__other__`:** corrigir agora ou depois? | **Nesta rodada**, aceitando os dois valores na leitura. | **D-17** |
| Q-09 | 09/12/2026 | **Bump do catálogo** para `1.1.0`? | **Catálogo `1.1.0`**; `1.0.0` continua aceito e é convertido. | **D-18** |
| Q-10 | 09/12/2026 | **Fonte única do catálogo** ou duas cópias? | **Manter as duas cópias** (FE e BE) e **ampliar o teste de paridade** (`uid`, `order`, opções). | **D-19** |
| Q-11 | 09/12/2026 | **Rascunho JSON exportado** inclui o `uid`? | O rascunho exportado inclui o **ID legível e o `uid` juntos**; a importação aceita o formato antigo e o novo. | **D-20** |
| Q-12 | 09/12/2026 | **Link público:** remover `reviewStatus`/`origin`? | **Sim**, remover `origin` e `reviewStatus` do JSON do link público. | **D-21** |

### 6.1 Novas decisões consolidadas

| ID | Origem | Decisão |
|---|---|---|
| D-10 | Q-01 | Resposta com os **dois IDs**: a chave do mapa `answers` continua sendo o **ID legível legado**; dentro de cada resposta ficam `id` (legível) e `uid`. Para opções, `selectedOption`/`selectedOptions` continuam com o ID legível e ganham `selectedOptionUid`/`selectedOptionUids` (mesma posição). Ver BE §3.1. |
| D-11 | Q-02 | `uid` = GUID gerado uma vez, gravado no catálogo e congelado por teste *golden*. |
| D-12 | Q-03 | Perfil recebe as **6** perguntas não-Dar/Receber do catálogo v1. |
| D-13 | Q-04 | Classic, full e quick-fill: revisada ao **aparecer na tela**. Stepper: revisada no **"Próximo"**. |
| D-14 | Q-05 | Pré-preenchimento é cópia no início do checklist. |
| D-15 | Q-06 | Conversão preguiçosa ao abrir **e** job em lote. |
| D-16 | Q-07 | Sem pré-preenchimento no modo local/visitante. |
| D-17 | Q-08 | `other` e `__other__` aceitos na leitura nesta rodada. |
| D-18 | Q-09 | Catálogo `1.1.0`; `1.0.0` aceito e convertido. |
| D-19 | Q-10 | Duas cópias do catálogo, com teste de paridade ampliado. |
| D-20 | Q-11 | Rascunho exportado com os dois IDs juntos; importação aceita antigo e novo. |
| D-21 | Q-12 | Link público sem `origin`/`reviewStatus`. |

> **D-07 × D-10:** D-07 proíbe uma **segunda coluna** ou duas cópias do **formato** (antigo e novo). Guardar os dois identificadores **dentro do mesmo objeto de resposta** (D-10) não cria coluna nem formato paralelo: é o par de equivalência pedido em D-05. O custo é um JSON um pouco maior (≈ 36 bytes por identificador; o limite de 512 KB continua folgado).

## 7. Riscos

| ID | Risco | Mitigação |
|---|---|---|
| R-01 | Quebrar completude/progresso ao mudar o formato (o validador lê chaves na raiz) | Adaptador único `ChecklistAnswersDocument` no BE e `AnswerKeyResolver` no FE; testes com o corpus legado |
| R-02 | Clientes antigos em cache (SPA) continuam enviando o formato plano | Modo de compatibilidade: BE aceita os dois e devolve o formato pedido pelo cabeçalho/parâmetro |
| R-03 | `uid` gerado de novo por engano em outro ambiente | `uid` gravado no catálogo, congelado por teste *golden* e por checagem de CI |
| R-04 | Conversão preguiçosa gerar concorrência com o salvamento automático | *Compare-and-swap* na `Version` e idempotência do conversor |
| R-05 | Vazamento de respostas sensíveis do perfil no snapshot público/exportação | Testes de contrato em `SharedProfileSnapshot` e `profile-export-section.builder` |
| R-06 | Reordenar o catálogo desloca `activeCategoryIndex` | Persistir o `uid` do grupo ativo, mantendo o índice só como *fallback* |
| R-07 | Cópias FE/BE do catálogo divergirem | Ampliar `ChecklistSchemaParityTests` e `schema-integrity.spec.ts` (D-19) |
| R-08 | Par `id`/`uid` inconsistente dentro da mesma resposta (ex.: cliente antigo reescreve só um dos dois) | Servidor normaliza e reescreve o par pelo catálogo; se os dois discordarem, vale o `uid` e o `id` é corrigido pelo par congelado |
| R-09 | Revisão por visibilidade (D-13) disparar sem o usuário ter visto de fato (pergunta fora de área recolhida, aba oculta, rolagem rápida) | `IntersectionObserver` com limiar mínimo e aba visível; debounce; grupos recolhidos não contam |
