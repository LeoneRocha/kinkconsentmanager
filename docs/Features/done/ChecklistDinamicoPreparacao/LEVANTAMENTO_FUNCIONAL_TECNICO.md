# Levantamento Funcional e Técnico — Catálogo do Checklist preparado para o editor dinâmico

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Projeto:** KinkConsentManager · **Tema:** melhoria do **checklist**: catálogo de perguntas (grupos, perguntas, opções) com identificadores estáveis, chave de tradução própria, carregamento e tradução por serviços expansíveis, e respostas estáveis levadas ao perfil.  
**Data:** 09/12/2026 (revisado após novas decisões do dono do produto) · **Escopo:** somente o checklist e a sua arquitetura.

**Documentos irmãos (mesma pasta):**
- `PLANO_IMPLEMENTACAO_BACKEND.md` (BE)
- `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE)
- `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` (itens `CD-xx`, ondas e status)

**Documentos do projeto a consultar e atualizar ao concluir (ver §9):**
`docs/ARCHITECTURE.md`, `docs/CHANGELOG.md`, `docs/CHECK.txt`, `docs/PROJECT_GUIDELINES.md` (§1.4 governança de schemas, §4.2 schema-driven e i18n), `docs/README-TECNICO.md`, `docs/README.md`.

**Documentos relacionados:**
- `docs/Features/CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` — idiomas do checklist personalizado (V2+); este levantamento trata da **estrutura de dados, identificadores, carregamento e tradução**.
- `docs/Features/ProtecaoDadosPerfilChecklistLogin/` — envelope `KCM1`; este plano é compatível (ver §6).

> **Escopo (D-09):** **não** vamos criar o editor. Preparamos o catálogo e a arquitetura para ele. O que é do editor aparece como **(futuro)**.

---

## 1. Decisões do dono do produto

| ID | Decisão | Escopo |
|---|---|---|
| D-01 | **Editor futuro.** O usuário parte de um modelo (template), edita e cria o próprio checklist. Haverá um registro base versionado; cada usuário clona e personaliza. | Futuro (preparar) |
| D-02 | **Ordem** de grupos e de perguntas, na exibição **e** no fluxo. Vem só do campo `order`. | Agora |
| D-03 | **Padrão de identificadores:** o UID é um **GUID com prefixo do tipo**: `group_<guid>`, `question_<guid>`, `option_<guid>`. Vale para o catálogo base e para o que o usuário criar no futuro; base × usuário é distinguido por `origin` (`base`/`custom`), não pelo UID (§3.2). | Agora |
| D-04 | **`origin`** em grupo, pergunta e resposta: `base` agora; `custom` futuro. | Agora (`base`) |
| D-05 | **Compatibilidade:** os IDs antigos (`item_*`, `opt_*`, `grp_*`) e os novos são equivalentes 1:1; dados já salvos continuam válidos. | Agora |
| D-06 | **Conversão** do formato antigo ao carregar, com mapeamento de IDs. | Agora |
| D-07 | **Sem armazenamento duplicado:** mesma coluna JSON (`UserKinkCheclist.AnswersJsonProtected`). | Agora |
| D-08 | **Perfil:** respostas de múltipla escolha e descritivas ficam no perfil e chegam ao checklist **pré-preenchidas, não respondidas**. Sem botão extra de revisão: "Próximo" marca como revisada. | Agora |
| D-09 | **Sem editor agora.** Só ordenar e identificar as perguntas fixas. | Agora |
| D-10 | Cada resposta guarda **`questionUid` + `legacyId`** juntos; opções guardam `optionUid` + ID legado. O resolver aceita qualquer um na leitura. | Agora |
| D-11 | Os UIDs são **GUIDs com prefixo** (`group_`, `question_`, `option_`), gerados **uma vez** e gravados no catálogo, congelados por teste *golden*, nunca reaproveitados. | Agora |
| D-12 | As **6** perguntas não-Dar/Receber são elegíveis ao perfil. | Agora |
| D-13 | Classic, full e quick-fill: revisada **ao aparecer na tela**; stepper: no **"Próximo"**. | Agora |
| D-14 | Mudar o perfil não afeta checklist em andamento (pré-preenchimento é cópia). | Agora |
| D-15 | Conversão ao abrir (GET com CAS, sem incrementar `Version`, atrás de flag) **e** job em lote. | Agora |
| D-16 | Modo local/visitante sem pré-preenchimento. | Agora |
| D-17 | Aceitar `other` e `__other__` na leitura (corrigir divergência BE × FE). | Agora |
| D-18 | Catálogo `1.1.0`; `1.0.0` aceito e convertido. | Agora |
| D-19 | Manter as duas cópias do catálogo (FE e BE) com teste de paridade ampliado. | Agora |
| D-20 | Rascunho JSON exportado com UID e ID legado juntos; importação aceita antigo e novo. | Agora |
| D-21 | Remover `origin` e `reviewStatus` do JSON do link público. | Agora |
| **D-22** | **Nova propriedade `languageStringKey`** em **grupo, pergunta e opção**: é a chave do i18n. O ID deixa de ser a chave de tradução. | Agora |
| **D-23** | **Carregamento do catálogo por um serviço orquestrador** (`ChecklistCatalogService`) que escolhe um **adapter** conforme a origem pedida: JSON estático (hoje), API, blob (URL SAS), CDN. Novas origens = novo adapter, sem mudar quem consome. | Agora (estático) · Futuro (demais) |
| **D-24** | **Tradução das perguntas por um serviço próprio** (`QuestionTextService`), que usa **providers**: i18n (hoje) ou serviço de tradução (futuro). Componentes de checklist deixam de chamar o `TranslateService` direto. | Agora (i18n) · Futuro (demais) |
| **D-25** | **Grupos serão criados pelo usuário no futuro**: já têm `groupUid`. Itens de um grupo carregam `groupUid`; perguntas têm `questionUid`; opções têm `optionUid` (e `questionUid` do pai). | Agora |

---

## 2. Objetivo e limites

**Objetivo:** deixar o catálogo fixo (`checklist-v1.json`) e o formato das respostas prontos para o editor futuro, **sem** construí-lo e **sem** quebrar dados existentes; e desacoplar de onde o catálogo e os textos vêm.

**Dentro do escopo:**
1. Ordem explícita e usada de ponta a ponta (D-02).
2. UIDs de grupo, pergunta e opção; `groupUid` nos itens (D-03, D-25).
3. `languageStringKey` em grupo, pergunta e opção (D-22).
4. Orquestrador de carregamento do catálogo com adapters (D-23) e serviço de textos com providers (D-24).
5. Novo formato de `AnswersJson` (`formatVersion`, `origin`, `reviewStatus`) na mesma coluna (D-04, D-07).
6. Conversão do formato antigo, ao abrir e em lote (D-06, D-15).
7. Respostas estáveis no perfil e pré-preenchimento "não revisada" → "revisada" (D-08).

**Fora do escopo (futuro):** editor, clonagem por usuário, tabela do registro base, criação de grupos/perguntas/opções pelo usuário (`origin = custom`), adapters de API/blob/CDN e provider de tradução remoto (a **interface** e o ponto de extensão entram agora; a implementação não), idiomas por checklist personalizado.

| Preparação agora | Uso futuro |
|---|---|
| `groupUid`, `questionUid`, `optionUid` imutáveis | O clone do usuário referencia o UID base; diff base × clone estável |
| `languageStringKey` separado do ID | Pergunta criada pelo usuário traz o texto em outra fonte sem mexer no i18n estático |
| `order` em grupo, pergunta e opção | O editor reordena alterando só `order` |
| Catálogo versionado (`schemaVersion`) | Registro base no banco = mesmo JSON em tabela (adapter de API) |
| Orquestrador + adapters | Carregar do banco, de blob com SAS ou de CDN sem tocar em componentes |
| `QuestionTextService` + providers | Tradução vinda de serviço de tradução |
| `origin` (`base`) | `custom` quando existir pergunta do usuário |
| UID = prefixo do tipo + GUID | O tipo da entidade é reconhecível pelo UID; sem colisão entre grupo, pergunta e opção |
| `formatVersion` no JSON de respostas | Evolução do formato sem nova coluna |
| `profileEligible` | O editor poderá marcar perguntas "estáveis" |

---

## 3. Modelo de identificação e tradução

### 3.1 Propriedades (grupo, pergunta, opção)

| Entidade | UID | Pai | Chave de i18n | ID legado (compat.) |
|---|---|---|---|---|
| Grupo | `groupUid` | — | `languageStringKey` | `id` (`grp_*`) |
| Pergunta | `questionUid` | `groupUid` | `languageStringKey` | `id` (`item_*`) |
| Opção | `optionUid` | `questionUid` | `languageStringKey` | `id` (`opt_*`) |

- O `languageStringKey` do catálogo `1.1.0` recebe **o valor do ID legado atual** (ex.: `item_safeword_system`). Assim **nenhum arquivo de tradução existente muda** (`assets/i18n/questions/**`), mas o ID passa a ser livre para evoluir.
- O ID legado (`id`) fica apenas como alias de compatibilidade (leitura de dados v1, rascunhos antigos, equivalência 1:1).
- O `languageStringKey` **nunca** é usado como identificador de dados; o UID **nunca** aparece na tela.

### 3.2 Padrão dos UIDs

| Entidade | Catálogo base | Futuro (usuário) |
|---|---|---|
| Grupo | `group_<guid>` | `group_<guid>` |
| Pergunta | `question_<guid>` | `question_<guid>` |
| Opção | `option_<guid>` | `option_<guid>` |

Exemplo: `question_0e4a7d91-3c52-4b8f-a6d1-92f4b7c3e801`.  

Regras: expressão `^(group|question|option)_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` (GUID minúsculo); gerado **uma vez** por script (catálogo base) ou na criação (futuro, usuário) e gravado; **o UID não indica a ordem** (a ordem é `order`); um UID removido **nunca é reaproveitado**; o **prefixo deve coincidir com o tipo** da entidade; no catálogo base `origin` é sempre `base` (teste de integridade).



### 3.3 Exemplo do catálogo `1.1.0`

```json
{
  "schemaVersion": "1.1.0",
  "supersedes": ["1.0.0"],
  "groups": [
    {
      "groupUid": "group_6b1f0c52-8d3e-4a47-9a2b-1c5e7f0d9a10",
      "id": "grp_safety_health",
      "languageStringKey": "grp_safety_health",
      "order": 1,
      "origin": "base",
      "items": [
        {
          "questionUid": "question_0e4a7d91-3c52-4b8f-a6d1-92f4b7c3e801",
          "groupUid": "group_6b1f0c52-8d3e-4a47-9a2b-1c5e7f0d9a10",
          "id": "item_safeword_system",
          "languageStringKey": "item_safeword_system",
          "order": 1,
          "origin": "base",
          "type": "single_choice",
          "profileEligible": true,
          "options": [
            {
              "optionUid": "option_9a2e5b13-7f4c-4d68-a0b2-3e1c8f6d7a41",
              "questionUid": "question_0e4a7d91-3c52-4b8f-a6d1-92f4b7c3e801",
              "id": "opt_sw_traffic_light",
              "value": "opt_sw_traffic_light",
              "languageStringKey": "opt_sw_traffic_light",
              "order": 1
            }
          ]
        }
      ]
    }
  ]
}
```

---

## 4. Estado atual do código (09/12/2026, `main`)

### 4.1 Catálogo e tradução

| Item | Onde | Observação |
|---|---|---|
| Catálogo FE | `frontend/src/assets/schemas/checklist-v1.json` | Carregado por `StaticJsonSchemaRepository` (`ISchemaRepository`, `SCHEMA_REPOSITORY_TOKEN`); só valida `schemaVersion`, `scales`, `groups`; **não ordena** |
| Catálogo BE | `backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/checklist-v1.json` + `EmbeddedChecklistSchemaCatalog.cs` | Cópia separada; só `1.0.0`; guarda só `Id` e `Type` |
| Paridade | `ChecklistSchemaParityTests.cs` | Compara só `id` e `type` e contagens (51 perguntas: 45 `scale_matrix`, 1 `single_choice`, 3 `multiple_choice`, 2 `restricted_text`) |
| Modelos TS | `core/models/checklist-schema.model.ts` | `ItemDefinition` não tem `order` |
| Traduções | `assets/i18n/questions/{pt-BR,en-US,es-ES}.json` e `.../questions/groups/*.json` | Chaveadas pelo **ID legível**; acesso por `QuestionTranslationsService` (`core/services/question-translations.service.ts`) e `question-translations.repository.ts`; libs `@ngx-translate/core` e `http-loader` |
| Integridade | `core/models/__tests__/schema-integrity.spec.ts` | IDs únicos, `groupId`, papéis, paridade de traduções |

**Catálogo v1 (1.0.0): 8 grupos, 51 perguntas.**

| Grupo (`id` legado) | `order` | Perguntas | Não-Dar/Receber |
|---|---|---|---|
| `grp_safety_health` | 1 | 4 | `item_safeword_system`, `item_aftercare_preferences`, `item_medical_allergies`, `item_psychological_triggers` |
| `grp_affection_general` | 2 | 7 | — |
| `grp_bondage_restraint` | 3 | 9 | `item_bondage_materials` |
| `grp_impact_play` | 4 | 7 | `item_impact_tools` |
| `grp_sensation_pain` | 5 | 7 | — |
| `grp_domination_power` | 6 | 7 | — |
| `grp_roleplay_gear` | 7 | 6 | — |
| `grp_breath_edge` | 8 | 4 | — |

Tipos: `scale_matrix` (Dar/Receber), `single_choice`, `multiple_choice`, `restricted_text`. As **6** perguntas não-`scale_matrix` são as elegíveis ao perfil (D-12).

### 4.2 Armazenamento das respostas

| Item | Onde | Observação |
|---|---|---|
| Entidade | `Domain/Entities/UserKinkCheclist.cs` | Coluna atual **`AnswersJsonProtected`** (`jsonb`, envelope `KCM1`); `AnswersJson` legado já removido (migration `PurgeLegacyAndMigrationColumnsWave11`) |
| Proteção | `Service/Security/ChecklistPayloadProtector.cs` | Cifra o **JSON puro** de respostas |
| Serviço | `Service/Services/UserKinkChecklistService.cs` | `GetCurrentAsync`, `UpsertCurrentAsync`, `StartNewAsync` (grava `"{}"`) |
| Cache de links | `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Copia o `AnswersJsonProtected` |

**Formato atual (v1, mapa plano chaveado pelo ID legado da pergunta):**

```json
{
  "item_cuddling_affection": { "primaryScale": "enjoy", "secondaryScale": "curious" },
  "item_safeword_system":    { "selectedOption": "opt_sw_traffic_light" },
  "item_aftercare_preferences": { "selectedOptions": ["opt_ac_cuddling", "__other__"], "otherText": "…" },
  "item_medical_allergies":  { "customText": "…" }
}
```

Sem versão de formato, origem ou status de revisão.

### 4.3 Validação, completude e perfil

| Item | Observação |
|---|---|
| `UpsertUserKinkChecklistRequestValidator` | Só exige JSON objeto ≤ 512 KB |
| `ChecklistCompletionValidator` / `ChecklistCompletionService` | Lê `TryGetProperty(item.Id)` **na raiz**: o formato novo quebraria sem adaptador |
| Divergência `other` × `__other__` | BE usa `other`; FE usa `__other__` |
| `UserKinkProfile` | `MetadataProtected` (KCM1); `UserKinkProfileMetadata` não guarda respostas do checklist |
| Snapshot público | "Zero-PII": nunca conter respostas do perfil |

### 4.4 Frontend: fluxo

| Item | Observação |
|---|---|
| `ChecklistStateService` | `filteredGroups` não ordena; `normalizeResponse` descarta campos desconhecidos; rejeita `schemaVersion` ≠ `1.0.0`; `activeCategoryIndex` por índice |
| Stepper | Um passo = um grupo; "Próximo Passo"; só avança com grupo completo |
| Classic, full, quick-fill | Sem "Próximo" por grupo |
| Ordenação | `checklist-flatten.service.ts` e `full-grid-preview` ordenam grupos; stepper, estado e classic **não** |
| Carregamento | Componentes e estado acessam `ISchemaRepository` (origem fixa: JSON estático) |
| Tradução | Componentes usam `QuestionTranslationsService`/`TranslateService` com o ID como chave |
| Persistência/Link/Rascunho | `checklist-cloud-autosave.service.ts`, `shared-checklist-page.component.ts`, `json-draft.service.ts` leem o mapa plano |

---

## 5. Lacunas

| ID | Lacuna | Decisão |
|---|---|---|
| G-01 | Pergunta sem `order`; ordem = posição no array | D-02 |
| G-02 | Nenhuma tela usa a ordem de forma centralizada | D-02 |
| G-03 | Não há UID de grupo/pergunta/opção; o ID legível mistura identidade e chave de tradução | D-03, D-22, D-25 |
| G-04 | Não há `languageStringKey` | D-22 |
| G-05 | Origem do catálogo fixa no JSON estático; sem orquestrador/adapters | D-23 |
| G-06 | Tradução acoplada ao `TranslateService`/ID; sem ponto de extensão | D-24 |
| G-07 | Sem `formatVersion`, `origin`, `reviewStatus` no JSON de respostas | D-04, D-07 |
| G-08 | Sem mapa de equivalência ID legado ↔ UID nem conversor | D-05, D-06 |
| G-09 | Catálogos FE e BE duplicados com paridade parcial | D-19 |
| G-10 | Perfil não guarda respostas do checklist | D-08 |
| G-11 | Não existe estado "pré-preenchida, não revisada" | D-08 |
| G-12 | Estado do FE rejeita `schemaVersion` ≠ `1.0.0` e descarta campos desconhecidos | D-04, D-18 |
| G-13 | `activeCategoryIndex` por índice quebra ao reordenar | D-02 |
| G-14 | Divergência `other` × `__other__` | D-17 |
| G-15 | Link público/exportação devolvem JSON plano e não devem vazar `reviewStatus` | D-21 |

---

## 6. Arquitetura alvo (resumo)

```mermaid
flowchart LR
  UI["Componentes do checklist"] --> CS["ChecklistCatalogService (orquestrador)"]
  UI --> QT["QuestionTextService (orquestrador)"]
  CS --> N["Normaliza, valida e ordena"]
  CS --> A1["StaticJsonCatalogAdapter (agora)"]
  CS -.-> A2["ApiCatalogAdapter (futuro)"]
  CS -.-> A3["BlobSasCatalogAdapter (futuro)"]
  CS -.-> A4["CdnCatalogAdapter (futuro)"]
  QT --> P1["I18nQuestionTextProvider (agora)"]
  QT -.-> P2["TranslationApiProvider (futuro)"]
```

- **Orquestrador do catálogo (D-23):** recebe um `ChecklistCatalogRequest` (origem, versão, referência) e delega ao adapter que declara suportar a origem. Normalização, validação, ordenação, cache e fallback ficam **no orquestrador**, para que todas as origens se comportem igual.
- **Serviço de textos (D-24):** resolve texto por `languageStringKey` + idioma; o provider vem do tipo de fonte. Cadeia de fallback: idioma pedido → idioma padrão → a própria `languageStringKey` (visível só em desenvolvimento).
- Detalhes: BE §2–3 e FE §2–3.

**Compatibilidade com a proteção de dados:**
1. Mesma coluna e mesmo envelope `KCM1`; o novo formato vive **dentro** do JSON cifrado (D-07). `formatVersion` é interno e não reaproveita o `PayloadFormat` do envelope.
2. Sem dupla escrita: grava só v2; lê v1 e v2 até converter tudo.
3. Respostas do perfil entram **dentro** de `UserKinkProfileMetadata` (já cifrado). Alergias e gatilhos são dados sensíveis (LGPD art. 5º, II): nunca em logs, snapshot público ou exportação do perfil.
4. A conversão invalida a entrada do `SharedChecklistCacheEntry`.
5. `KekRewrapJob` não é afetado (não lê o JSON).
6. Logs: nunca registrar respostas nem UID de pergunta sensível.

---

## 7. Riscos

| ID | Risco | Mitigação |
|---|---|---|
| R-01 | Quebrar completude/progresso ao mudar o formato | Adaptador único `ChecklistAnswersDocument` (BE) e `AnswerKeyResolver` (FE); testes com corpus legado |
| R-02 | Clientes antigos em cache enviando formato plano | BE aceita os dois; resposta conforme cabeçalho `X-KCM-Answers-Format` |
| R-03 | UID alterado por engano | UID gravado no catálogo, teste *golden* e checagem de CI |
| R-04 | Conversão ao abrir concorrer com o autosave | CAS na `Version` e conversor idempotente |
| R-05 | Vazamento de respostas sensíveis do perfil | Testes de contrato em snapshot público e exportação do perfil |
| R-06 | Reordenar o catálogo desloca `activeCategoryIndex` | Persistir `activeGroupUid`; índice só como *fallback* |
| R-07 | Cópias FE/BE do catálogo divergirem | Paridade ampliada (UIDs, `languageStringKey`, `order`, opções) |
| R-08 | Par `questionUid`/`legacyId` inconsistente numa resposta | Servidor normaliza pelo catálogo; vale o UID |
| R-09 | Revisão por visibilidade disparar sem o usuário ver | `IntersectionObserver` com limiar, aba visível, debounce; grupos recolhidos não contam |
| R-10 | `languageStringKey` sem tradução (ou adapter remoto fora do ar) | Teste de integridade que cruza catálogo × i18n nos 3 idiomas; fallback do `QuestionTextService`; cache do catálogo |
| R-11 | Origem remota futura (blob/CDN) servir catálogo adulterado ou URL SAS vazada | Allowlist de hosts, validação de esquema e versão no orquestrador, hash de integridade, SAS curta emitida pela API e nunca logada |

---

## 8. Testes de aceitação do levantamento

1. Todo grupo, pergunta e opção possui UID no padrão, `languageStringKey` e `order`; UIDs únicos; `groupUid` de cada item existe.
2. Nenhum componente de checklist usa `TranslateService` nem ordena por conta própria.
3. Trocar o adapter configurado (ex.: *stub* de teste) não altera o comportamento dos consumidores.
4. Dados v1 existentes abrem, convertem e completam sem perda.

## 9. Documentação a atualizar ao concluir

| Documento | O que atualizar |
|---|---|
| `docs/ARCHITECTURE.md` | Seção de Schema-Driven UI/i18n: UIDs, `languageStringKey`, `ChecklistCatalogService` + adapters, `QuestionTextService` + providers; diagrama da camada de repositório |
| `docs/PROJECT_GUIDELINES.md` | §1.4 (governança de schemas: padrão de UID, congelamento) e §4.2 (schema-driven e i18n: proibido `TranslateService` direto em perguntas) |
| `docs/README-TECNICO.md` | Estrutura do catálogo `1.1.0`, formato v2 de respostas e flags `ChecklistFormat:*` |
| `docs/README.md` | Índice: link para esta pasta de feature |
| `docs/CHANGELOG.md` | Entrada com data/versão ao fim de cada onda |
| `docs/CHECK.txt` | Roteiro de verificação final de cada onda: build e testes de BE e FE, `docker build` e `docker compose`, subir BE/FE, encerrar portas abertas e corrigir erros |
