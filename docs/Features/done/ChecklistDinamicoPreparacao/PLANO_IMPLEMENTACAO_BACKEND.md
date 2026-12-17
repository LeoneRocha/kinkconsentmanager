# Plano de Implementação — Backend (.NET 10 + EF Core)

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Tema:** catálogo do checklist com UIDs, `languageStringKey` e carregamento por orquestrador; novo formato de respostas; perfil com respostas estáveis.  
**Data:** 09/12/2026 · **Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (D-01 a D-25, G-xx).  
**Regra:** documento de plano; nenhum código foi alterado.

Caminhos relativos a `backend/Core/KinkConsentManager.Core/` salvo indicação.

---

## 1. Princípios

1. **Uma coluna só (D-07).** O formato novo vive dentro do JSON cifrado em `UserKinkCheclist.AnswersJsonProtected`.
2. **`formatVersion` dentro do JSON, antes da cifragem.** O `PayloadFormat` do envelope `KCM1` não muda.
3. **Aditivo e reversível.** Lê v1 e v2; grava sempre v2; reverter = conversão reversa (§6.4).
4. **UIDs fixos e pareados com o ID legado (D-10, D-11).** UID = prefixo do tipo + GUID (`group_<guid>`, `question_<guid>`, `option_<guid>`; Levantamento §3.2), gravado no catálogo e congelado por teste *golden*.
5. **Um adaptador de leitura.** Todo código que lê respostas passa por `ChecklistAnswersDocument`.
6. **Um orquestrador de catálogo (D-23).** Ninguém lê o JSON embutido direto: tudo passa por `IChecklistSchemaCatalog`, que delega a *providers*.
7. **Editor fora de escopo.** `origin = custom` são aceitos pelo parser e **rejeitados** pelo validador (o UID em si tem o mesmo formato para base e usuário).

---

## 2. Catálogo (grupos, perguntas, opções)

### 2.1 Arquivo (`Infrastructure/Schemas/checklist-v1.json`, cópia idêntica em `frontend/src/assets/schemas/checklist-v1.json`)

Mesmo nome; `schemaVersion` = `1.1.0` (D-18). Estrutura de exemplo: Levantamento §3.3.

| Campo | Onde | Regra |
|---|---|---|
| `groupUid` / `questionUid` / `optionUid` | grupo / pergunta / opção | Padrão `^(group\|question\|option)_<guid minúsculo>$`, com o prefixo igual ao tipo da entidade; gerado **uma vez** por script; imutável; único no catálogo inteiro; nunca reaproveitado |
| `groupUid` | **item** | UID do grupo pai; deve existir |
| `questionUid` | **opção** | UID da pergunta pai |
| `id` | grupo, pergunta, opção | **ID legado** mantido só como alias de compatibilidade; equivalência 1:1 com o UID |
| `languageStringKey` | grupo, pergunta, opção | Chave do i18n (D-22). No `1.1.0` = valor do ID legado, para não alterar os arquivos de tradução |
| `order` | grupo, **pergunta (novo)**, opção | Inteiro ≥ 1, único dentro do pai; única fonte da ordem (D-02) |
| `origin` | grupo, pergunta | `base` agora; `custom` reservado |
| `profileEligible` | pergunta | `true` nas 6 não-`scale_matrix` |
| `supersedes` | raiz | Versões substituídas (equivalência por `id`) |

**Testes de integridade:** `*Uid` únicos, GUID válido e prefixo coerente com o tipo; `origin = base` em todo o catálogo base; `languageStringKey` não vazio; `groupUid` do item existe; `order` único por pai; *golden* `id ↔ uid` falha se algum UID mudar, sumir ou repetir.

### 2.2 Tipos

Ampliar `Domain/DTOs/Checklists/ChecklistCompletionModels.cs`:

```csharp
public sealed record ChecklistSchemaOptionDefinition(
    string OptionUid, string QuestionUid, string LegacyId, string LanguageStringKey, int Order);

public sealed record ChecklistSchemaGroupDefinition(
    string GroupUid, string LegacyId, string LanguageStringKey, int Order, string Origin);

public sealed record ChecklistSchemaItemDefinition(
    string QuestionUid,
    string GroupUid,
    string LegacyId,
    string LanguageStringKey,
    string Type,
    int Order,
    string Origin,                 // "base" agora
    bool ProfileEligible,
    IReadOnlyList<ChecklistSchemaOptionDefinition> Options);

public sealed record ChecklistSchemaDefinition(
    string SchemaVersion,
    IReadOnlySet<string> ValidScales,
    IReadOnlyList<ChecklistSchemaGroupDefinition> Groups,
    IReadOnlyList<ChecklistSchemaItemDefinition> Items);   // já ordenados por (grupo.Order, item.Order)
```

`IChecklistSchemaCatalog` (orquestrador, §2.3) expõe:

```csharp
ChecklistSchemaDefinition? GetSchema(string schemaVersion);                       // 1.0.0 e 1.1.0
bool TryResolveItem(string schemaVersion, string uidOrLegacyId, out ChecklistSchemaItemDefinition item);
string? ToUid(string schemaVersion, string legacyId);                             // grupo, pergunta ou opção
string? ToLegacyId(string schemaVersion, string uid);
```

### 2.3 Orquestrador e providers de catálogo (D-23)

| Componente | Caminho sugerido | Responsabilidade |
|---|---|---|
| `IChecklistSchemaCatalog` / `ChecklistSchemaCatalog` | `Infrastructure/Schemas/` | **Orquestrador**: recebe `ChecklistCatalogRequest(SchemaVersion, Source?)`, escolhe o provider, valida, normaliza, ordena e mantém cache em memória por versão |
| `IChecklistCatalogProvider` | `Infrastructure/Schemas/Providers/` | Contrato: `string Kind`, `bool Supports(request)`, `Task<RawChecklistCatalog> LoadAsync(request, ct)` |
| `EmbeddedChecklistCatalogProvider` | idem | **Agora.** Recurso embutido; substitui a leitura direta do `EmbeddedChecklistSchemaCatalog` |
| `DatabaseChecklistCatalogProvider` | idem | **Futuro.** Registro base versionado em tabela (D-01) |
| `BlobChecklistCatalogProvider` | idem | **Futuro.** Blob Storage com URL SAS ou identidade gerenciada |

Regras:
- Providers só **entregam o JSON bruto**; validação, ordenação, visão de compatibilidade `1.0.0` (mesmas perguntas, mapeadas por `id`) e cache ficam no orquestrador, para que todas as origens se comportem igual.
- Seleção do provider por configuração (`ChecklistCatalog:Source`, padrão `embedded`) e, no futuro, por requisição. Providers registrados por DI como `IEnumerable<IChecklistCatalogProvider>`.
- Origens remotas (futuro): host em *allowlist*, hash de integridade, SAS nunca em log, falha → *fallback* para o catálogo embutido.
- O BE **não traduz**: `languageStringKey` só é validado e repassado; mensagens de erro continuam nos `.resx`.

---

## 3. Formato v2 de `AnswersJson`

### 3.1 Estrutura (D-10)

A **chave do mapa `answers` passa a ser o `questionUid`**. O ID legado vem dentro da resposta (`legacyId`) para compatibilidade e leitura por quem ainda usa o ID antigo.

```json
{
  "formatVersion": 2,
  "answers": {
    "question_c3f81a67-2d90-4e5b-b714-6a0e9d2f4c35": {
      "questionUid": "question_c3f81a67-2d90-4e5b-b714-6a0e9d2f4c35",
      "legacyId": "item_cuddling_affection",
      "origin": "base",
      "primaryScale": "enjoy",
      "secondaryScale": "curious"
    },
    "question_0e4a7d91-3c52-4b8f-a6d1-92f4b7c3e801": {
      "questionUid": "question_0e4a7d91-3c52-4b8f-a6d1-92f4b7c3e801",
      "legacyId": "item_safeword_system",
      "origin": "base",
      "selectedOptionUid": "option_9a2e5b13-7f4c-4d68-a0b2-3e1c8f6d7a41",
      "selectedOption": "opt_sw_traffic_light",
      "reviewStatus": "prefilled"
    },
    "question_7c9d1e24-5a6b-4f03-8e17-d0a4c2b95f12": {
      "questionUid": "question_7c9d1e24-5a6b-4f03-8e17-d0a4c2b95f12",
      "legacyId": "item_aftercare_preferences",
      "origin": "base",
      "selectedOptionUids": ["option_4d7b0c86-1e93-4a25-9f3c-b8e2a5d61c07", "__other__"],
      "selectedOptions": ["opt_ac_cuddling", "__other__"],
      "otherText": "…",
      "reviewStatus": "reviewed"
    }
  }
}
```

| Campo | Regra |
|---|---|
| `formatVersion` | Ausente (mapa plano) = **v1**; `2` = este formato; maior que o conhecido → `422` |
| chave de `answers` | `questionUid` (`question_<guid>`). A leitura também aceita o ID legado como chave e normaliza |
| `questionUid` / `legacyId` | Par equivalente (D-10). Divergência → vale o `questionUid` e o `legacyId` é corrigido pelo catálogo (R-08) |
| `origin` | `base`; `custom` aceito pelo parser, rejeitado pelo validador até existir o editor |
| `reviewStatus` | Só em perguntas `profileEligible`: `prefilled` = não respondida; `reviewed` = revisada; ausente = respondida |
| `selectedOptionUid(s)` | **Primários.** `optionUid` da opção; `__other__` permanece o sentinela de "outro" |
| `selectedOption(s)` | ID legado da opção, paralelo ao UID (mesma posição/tamanho); mantido para compatibilidade |
| escalas, `otherText`, `customText` | Sem mudança |

`schemaVersion` e `language` continuam nas colunas existentes. D-07 não é violado: é o mesmo JSON na mesma coluna, com o par de equivalência (custo ≈ 20–25 bytes por identificador; limite de 512 KB folgado).

### 3.2 Completude

| Tipo | Respondida quando |
|---|---|
| `scale_matrix` | `primaryScale` ou `secondaryScale` válidos |
| escolha/texto sem `reviewStatus` | Regras atuais |
| escolha/texto com `prefilled` | **Não** respondida (D-08) |
| escolha/texto com `reviewed` | Regras atuais sobre os valores |

`ChecklistCompletionValidator` usa o `ChecklistAnswersDocument`; `QuestionUnanswered` permanece. `OtherOptionValue` aceita `other` **e** `__other__` (D-17). Listas de pendência (`MissingItemIds`) saem na ordem do catálogo e em `questionUid`.

---

## 4. Componentes novos

| Componente | Caminho sugerido | Responsabilidade |
|---|---|---|
| `ChecklistAnswersDocument` | `Domain/Models/Checklists/` | Imutável: `FormatVersion`, `Answers` por `questionUid`. `Parse(json, schema)` (v1 e v2; resolve por UID ou ID legado), `ToJson()` (sempre v2, par normalizado), `ToLegacyView(schema)` (mapa plano v1), `ToPublicView(schema)` (sem `origin`/`reviewStatus`, D-21) |
| `IChecklistAnswersFormatMigrator` | `Service/Services/` | v1 → v2: troca a chave legada por `questionUid`, grava `legacyId`, `selectedOptionUid(s)`, `origin = base`; não inventa `reviewStatus`; idempotente Refatoração de 14/12/2026: `ChecklistAnswersFormatMigrator`/`IChecklistAnswersFormatMigrator` removido por não ter consumidor; a conversão fica em `ChecklistAnswersDocument.Parse`/`ToJson`. |
| `ChecklistAnswerKeyResolver` | `Service/Services/` | `uidOrLegacyId` → pergunta/opção pelo orquestrador de catálogo |
| `IChecklistProfilePrefillService` | `Service/Services/` | Monta respostas `prefilled` a partir do perfil (§6) |
| Opções | `Infrastructure/...` | `ChecklistFormat:PersistOnRead`, `ChecklistFormat:AcceptLegacyWrites` (padrão `true`), `ChecklistFormat:BackfillJobEnabled`, `ChecklistCatalog:Source` |

*Summary* em pt-BR, registro no DI, atualizar `DependencyInjectionGraphTests`.

---

## 5. Conversão e compatibilidade

### 5.1 Leitura (`GetCurrentAsync`, `StartNewAsync`, link público)
1. `ReadPlainAnswers` devolve o JSON plano.
2. `Parse` detecta `formatVersion`: ausente → migra v1 → v2 em memória.
3. **Persistir ao abrir (D-15):** se era v1 e `PersistOnRead = true`, regrava via `ApplyProtectedAnswers` com CAS em `Version` (sem incrementar `Version` nem `ClientUpdatedAtUtc`) e **invalida** o `SharedChecklistCacheService`.
4. CAS falhou → ignora (próxima leitura converte).
5. **Job em lote `ChecklistAnswersFormatBackfillJob`:** lotes, idempotente, retomável, `DryRun`, verificação por linha; mesmo CAS; meta final: v1 = 0 (medida sem logar conteúdo).

### 5.2 Escrita (`UpsertCurrentAsync`)
Corpo v2 → valida e grava. Corpo v1 (cliente antigo) → converte e grava; tudo que ele envia vale como respondido. Sempre grava v2.

### 5.3 Clientes antigos
SPA e API são publicados separados. Sem cabeçalho `X-KCM-Answers-Format: 2` → resposta em v1 (`ToLegacyView`); com ele → v2. Quando o contador de requisições sem cabeçalho zerar, v2 vira padrão e `ToLegacyView` é removido (decisão futura). `answersJson` continua string nos DTOs.

### 5.4 Link público
`GetSharedByTokenAsync` devolve sem `reviewStatus`/`origin` (D-21) no formato pedido. `SharedChecklistCacheEntry` não ganha campos.

---

## 6. Perfil: respostas estáveis (D-08)

### 6.1 Modelo
Estender `Domain/Models/UserKinkProfileMetadata.cs` (já cifrado em `MetadataProtected`; **sem coluna nova**):

```csharp
/// <summary>Respostas padrão do checklist (somente perguntas elegíveis); chave = questionUid.</summary>
public Dictionary<string, ProfileChecklistDefault> ChecklistDefaults { get; set; } = new();

public sealed class ProfileChecklistDefault
{
    public string? QuestionUid { get; set; }
    public string? LegacyId { get; set; }
    public string? SelectedOptionUid { get; set; }
    public List<string>? SelectedOptionUids { get; set; }
    public string? OtherText { get; set; }
    public string? CustomText { get; set; }
}
```
Registros sem a seção leem como vazio.

### 6.2 API e validação
- `UserKinkProfileDtos.cs`: `ChecklistDefaults` opcional em request e DTO.
- `UpsertUserKinkProfileRequestValidator`: chave existe no catálogo, `profileEligible`, valor respeita o tipo, `optionUid` válido da pergunta, `customText` ≤ `maxLength`, `__other__` exige `otherText`. Mensagens em `ChecklistMessages*.resx`/`ValidationMessageKeys`.
- Sem limite Free/Paid novo (6 perguntas fixas, D-12).
- **Nunca** em `SharedProfileSnapshot`, `SharedProfilePublicDto`, exportação do perfil ou logs.

### 6.3 Pré-preenchimento ao iniciar
`StartNewAsync` (hoje grava `"{}"`) chama `ChecklistProfilePrefillService`: lê o perfil; cria respostas `prefilled`/`origin=base` para defaults ainda válidos no catálogo atual; descarta os inválidos (contagem em log, sem conteúdo); é uma **cópia** (D-14); sem perfil → `{ "formatVersion": 2, "answers": {} }`; modo local/visitante não passa pelo BE (D-16). A passagem `prefilled` → `reviewed` é feita pelo **cliente** no `PUT current`.

### 6.4 Rollback
`PersistOnRead = false` para parar a gravação preguiçosa; conversão reversa por script (perde `origin`/`reviewStatus`); **ensaiar em homologação** antes de ligar em produção.

---

## 7. Validação do upsert

`UpsertUserKinkChecklistRequestValidator` mantém objeto JSON ≤ 512 KB e acrescenta (após detectar o formato):
- v2: `formatVersion == 2`, `answers` objeto, chaves = `questionUid` existente na `SchemaVersion` (ID legado aceito e normalizado);
- `questionUid`/`legacyId` coerentes (normaliza pelo UID, R-08); `selectedOptionUid(s)` e `selectedOption(s)` paralelos;
- `origin ∈ { base }`; `reviewStatus ∈ { prefilled, reviewed }` só em `profileEligible`;
- opções = `optionUid` da pergunta (ou legado), `__other__`/`other` se `allowOtherOption`;
- `origin = custom` → erro "origem não suportada" até existir o editor; UID com prefixo diferente do tipo esperado ou GUID inválido → erro de validação.

## 8. Ordenação
O catálogo expõe `Groups`/`Items` **já ordenados**; nenhum código do BE depende da posição no array; relatórios de pendência saem na ordem do catálogo.

## 9. Migrações de banco
**Nenhuma migration de esquema** (checklist e perfil). Dados: conversão ao abrir e job em lote.

## 10. Testes (NUnit + FluentAssertions)

| Área | Testes |
|---|---|
| Catálogo | `ChecklistSchemaParityTests` ampliado (D-19): UIDs, `languageStringKey`, `order`, `groupUid`/`questionUid` pais, opções e `profileEligible` iguais FE × BE; *golden*; padrão e unicidade |
| Orquestrador | `ChecklistSchemaCatalogTests`: escolha do provider por `Kind`; provider *fake*; cache; *fallback* ao embutido; origem desconhecida → erro claro; carrega `1.0.0` e `1.1.0` |
| Documento | parse v1/v2, `formatVersion` desconhecido, ida e volta v1→v2→v1, `__other__`, leitura por UID e por ID legado, par divergente, listas paralelas |
| Migrador | corpus legado (`examplejson/kink-consent-checklist-classic-2026-11-23.json` e fixtures), chave trocada por UID, `legacyId` preservado, escalas intactas, idempotência |
| Completude | `prefilled` não conta; `reviewed` conta; v1 e v2 equivalentes; `other`/`__other__` |
| Backfill | lotes, retomada, `DryRun`, idempotência, concorrência com conversão ao abrir (CAS), v1 = 0 |
| Serviço | `GetCurrent` converte com CAS sem incrementar `Version`; falha de CAS ignorada; `StartNew` pré-preenche; opção removida descartada; write v1 vira v2; cabeçalho |
| Link público | sem `reviewStatus`/`origin`; cache invalidado |
| Perfil | defaults cifrados; elegibilidade; **snapshot público sem defaults** |
| Proteção | `ChecklistPayloadProtectorTests`: round-trip v2; AAD inalterado |
| Integração | `ChecklistsApiIntegrationTests`: v1 antigo → leitura → v2 → completar → compartilhar |
| Logs | nenhum log contém respostas, UID de pergunta sensível ou texto de perfil |

## 11. Ordem de execução

| Onda | Conteúdo | Depende de |
|---|---|---|
| CD-W1 | Catálogo `1.1.0` (UIDs, `languageStringKey`, `order`, `groupUid`), tipos, **orquestrador + provider embutido**, testes de integridade/paridade | — |
| CD-W2 | `ChecklistAnswersDocument`, migrador, resolver, completude e validador em v1 **e** v2 | W1 |
| CD-W3 | Gravação v2, conversão ao abrir com CAS, cabeçalho, link público | W2 |
| CD-W4 | Perfil: `ChecklistDefaults`, API, validação, pré-preenchimento, regra `prefilled`/`reviewed` | W1, W2 |
| CD-W5 | Job em lote, `other`/`__other__`, métricas de clientes v1, v2 como padrão | W3, W4 |

Com o frontend: W1 BE + FE → W2 BE → W3 BE + FE → W4 BE + FE.

## 12. Fora de escopo (futuro)
Tabela do registro base e clonagem por usuário; providers de banco e blob; criação de grupos/perguntas/opções pelo usuário (`origin = custom`); idiomas por checklist personalizado; permissões/planos do editor; migração de clones quando o catálogo base mudar de versão.
