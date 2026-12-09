# Plano de Implementação — Backend (.NET 10 + EF Core)

**Tema:** preparar as perguntas fixas para o futuro editor de checklist dinâmico (sem construir o editor).  
**Data:** 09/12/2026 · **Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (decisões D-01 a D-21, lacunas G-xx). As perguntas Q-01 a Q-12 foram respondidas em 09/12/2026 e viraram D-10 a D-21 (Levantamento §6).  
**Regra:** este documento é só plano. Nenhum código foi alterado.

Caminhos abaixo são relativos a `backend/Core/KinkConsentManager.Core/` salvo indicação.

---

## 1. Princípios

1. **Uma coluna só (D-07).** O formato novo vive dentro do JSON que já é cifrado em `UserKinkCheclist.AnswersJsonProtected`. Nada de `AnswersJsonV2`.
2. **Versão do formato dentro do JSON, antes da cifragem.** `formatVersion` no JSON plano; o `PayloadFormat` do envelope `KCM1` não muda.
3. **Aditivo e reversível.** Aceitar v1 e v2 na leitura; gravar sempre v2. Reverter = gravar v1 a partir de v2 (ver §6.4).
4. **IDs imutáveis e pareados (D-10, D-11).** `uid` = GUID gerado uma vez e congelado no catálogo; cada resposta guarda **o ID legível legado e o `uid` juntos** (§3.1).
5. **Um adaptador só.** Todo código que lê respostas passa por `ChecklistAnswersDocument` (nada de `TryGetProperty(item.Id)` espalhado).
6. **Editor fora de escopo.** `origin = custom` e IDs `custom_question_*` são aceitos pelo parser e **rejeitados** pelo validador enquanto não houver editor.

---

## 2. Modelo de dados do catálogo (grupos, perguntas, opções)

### 2.1 Arquivo do catálogo (`Infrastructure/Schemas/checklist-v1.json`, cópia em `frontend/src/assets/schemas/checklist-v1.json`)

Mantém o mesmo nome de arquivo; muda `schemaVersion` para `1.1.0` (D-18). Campos novos em **negrito**.

```json
{
  "schemaVersion": "1.1.0",
  "supersedes": ["1.0.0"],
  "groups": [
    {
      "uid": "<guid congelado>",
      "id": "grp_safety_health",
      "order": 1,
      "origin": "base",
      "items": [
        {
          "uid": "<guid congelado>",
          "id": "item_safeword_system",
          "groupId": "grp_safety_health",
          "order": 1,
          "origin": "base",
          "type": "single_choice",
          "profileEligible": true,
          "options": [
            { "uid": "<guid congelado>", "id": "opt_sw_traffic_light", "value": "opt_sw_traffic_light", "order": 1 }
          ]
        }
      ]
    }
  ]
}
```

| Campo | Onde | Regra |
|---|---|---|
| `uid` | grupo, pergunta, opção | Autogerado **uma vez** por script de manutenção e gravado no JSON; imutável; único no catálogo inteiro; formato GUID minúsculo (D-11) |
| `id` | grupo, pergunta, opção | **Mantido** (chaves de tradução, `groupId`, rótulos); equivalente 1:1 ao `uid` |
| `order` | grupo, **pergunta (novo)**, opção | Inteiro ≥ 1, único dentro do pai; a ordem de exibição **e** do fluxo vem **só** daqui (D-02) |
| `origin` | grupo, pergunta | `base` (sempre, nesta rodada); `custom` reservado (D-04) |
| `profileEligible` | pergunta | `true` nas perguntas aceitas para o perfil (D-08); `false`/ausente nas `scale_matrix` |
| `supersedes` | raiz | Versões antigas que este catálogo substitui (mapa de equivalência por `id`) |

**Equivalência 1:1 (D-05):** para todo `id` legado existe exatamente um `uid`, e o inverso. Um teste *golden* congela o par `id ↔ uid` e falha se algum `uid` mudar, sumir ou se repetir.

**Reserva do padrão personalizado (D-03):** o catálogo base **não pode** conter `id` iniciado por `custom_question_`; o teste de integridade falha se houver.

### 2.2 Tipos do catálogo no backend

Ampliar `Domain/DTOs/Checklists/ChecklistCompletionModels.cs`:

```csharp
public sealed record ChecklistSchemaOptionDefinition(string Uid, string Id, int Order);
public sealed record ChecklistSchemaGroupDefinition(string Uid, string Id, int Order);

public sealed record ChecklistSchemaItemDefinition(
    string Id,                 // legado (mantido)
    string Type,
    string Uid,
    string GroupUid,
    int Order,
    string Origin,             // "base" agora
    bool ProfileEligible,
    IReadOnlyList<ChecklistSchemaOptionDefinition> Options);

public sealed record ChecklistSchemaDefinition(
    string SchemaVersion,
    IReadOnlySet<string> ValidScales,
    IReadOnlyList<ChecklistSchemaGroupDefinition> Groups,
    IReadOnlyList<ChecklistSchemaItemDefinition> Items);   // já ordenados por (grupo.Order, item.Order)
```

`IChecklistSchemaCatalog` ganha:

```csharp
ChecklistSchemaDefinition? GetSchema(string schemaVersion);          // aceita 1.0.0 e 1.1.0
bool TryResolveItem(string schemaVersion, string idOrUid, out ChecklistSchemaItemDefinition item);
string? ToUid(string schemaVersion, string legacyId);                // grupo, pergunta ou opção
string? ToLegacyId(string schemaVersion, string uid);
```

`EmbeddedChecklistSchemaCatalog` hoje só carrega `1.0.0` (`EnsureLoaded`): passa a carregar `1.1.0` do recurso embutido e a montar `1.0.0` como **visão de compatibilidade** (mesmas perguntas, mapeadas por `id`), sem segundo arquivo.

> **Registro base versionado no banco (D-01) fica para o futuro.** Quando existir, é esta mesma estrutura carregada em tabela; por isso o catálogo já tem versão, `uid`, `order` e `origin`.

---

## 3. Novo formato de `AnswersJson` (v2)

### 3.1 Estrutura (D-10: os dois IDs juntos)

A chave do mapa `answers` continua sendo o **ID legível legado** (igual ao v1). Cada resposta passa a carregar o par `id` + `uid`, e as opções ganham o par legível + `uid`.

```json
{
  "formatVersion": 2,
  "answers": {
    "item_cuddling_affection": {
      "id": "item_cuddling_affection",
      "uid": "<guid congelado da pergunta>",
      "origin": "base",
      "primaryScale": "enjoy",
      "secondaryScale": "curious"
    },
    "item_safeword_system": {
      "id": "item_safeword_system",
      "uid": "<guid congelado da pergunta>",
      "origin": "base",
      "selectedOption": "opt_sw_traffic_light",
      "selectedOptionUid": "<guid congelado da opção>",
      "reviewStatus": "prefilled"
    },
    "item_aftercare_preferences": {
      "id": "item_aftercare_preferences",
      "uid": "<guid congelado da pergunta>",
      "origin": "base",
      "selectedOptions": ["opt_ac_cuddling", "__other__"],
      "selectedOptionUids": ["<guid congelado da opção>", null],
      "otherText": "…",
      "reviewStatus": "reviewed"
    },
    "item_medical_allergies": {
      "id": "item_medical_allergies",
      "uid": "<guid congelado da pergunta>",
      "origin": "base",
      "customText": "…",
      "reviewStatus": "prefilled"
    }
  }
}
```

| Campo | Regra |
|---|---|
| `formatVersion` | Inteiro. Ausente na raiz **e** sem o objeto `answers` = **v1** (mapa plano atual). `2` = este formato. Valores maiores que o conhecido → erro `422` de formato não suportado |
| chave de `answers` | **ID legível legado** da pergunta (`item_*`), igual ao v1 (D-10). Para perguntas personalizadas futuras, a chave é o `custom_question_*` (D-03) |
| `id` | ID legível da pergunta, repetido dentro do objeto para que a resposta seja autossuficiente quando exportada em lista (rascunho, D-20) |
| `uid` | GUID congelado da pergunta (D-11); equivalente 1:1 ao `id` |
| `origin` | `base` (D-04). `custom` aceito pelo parser e rejeitado pelo validador até existir o editor |
| `reviewStatus` | Só nas perguntas **elegíveis ao perfil** (D-08, D-12). `prefilled` = pré-preenchida, **não respondida**; `reviewed` = revisada. Ausente = pergunta respondida pelo usuário no próprio checklist (equivale a `reviewed`) |
| `selectedOption` / `selectedOptions` | Continuam com o **ID legível da opção** (`opt_*`) ou o sentinela `__other__` |
| `selectedOptionUid` | `uid` da opção escolhida; `null` quando a escolha é `__other__` ou quando a opção não existe mais no catálogo |
| `selectedOptionUids` | Lista paralela a `selectedOptions` (mesma posição e tamanho); `null` nas posições `__other__` |
| escalas (`primaryScale`/`secondaryScale`) | **Sem mudança** (valores `hard_limit`, `enjoy`… não são IDs deste escopo) |
| `otherText`, `customText` | Sem mudança |

**Leitura aceitando qualquer um dos dois (D-10):** `ChecklistAnswersDocument.Parse` resolve a pergunta por **chave**, por `id` ou por `uid`; e a opção por ID legível ou por `uid`. Ao gravar, o servidor **normaliza o par** pelo catálogo: se `id` e `uid` discordarem, vale o `uid` e o `id` é corrigido pelo par congelado (R-08).

**Por que a chave continua legível:** mantém o formato básico existente (D-05), e o `uid` entra **ao lado**, como dado da resposta. D-07 (sem coluna duplicada) não é violado: é o mesmo JSON, na mesma coluna, com o par de equivalência (ver Levantamento §6.1).

`schemaVersion` e `language` continuam nas colunas existentes (`SchemaVersion`, `Language`) e **não** são repetidos no JSON.

### 3.2 Regras de "respondida" (completude)

| Tipo | Respondida quando |
|---|---|
| `scale_matrix` | `primaryScale` ou `secondaryScale` válidos (sem mudança) |
| escolha / texto **sem** `reviewStatus` | Regras atuais |
| escolha / texto **com** `reviewStatus = prefilled` | **Não** respondida (D-08) |
| escolha / texto **com** `reviewStatus = reviewed` | Regras atuais sobre os valores |

`ChecklistCompletionValidator` passa a usar o `ChecklistAnswersDocument` (ver §4) e `IsItemAnswered` inclui a regra do `reviewStatus`. O código de erro `QuestionUnanswered` continua o mesmo.

> **Correção junto (G-11, D-17):** `OtherOptionValue` passa a aceitar `"__other__"` (usado pelo frontend) além de `"other"`.

---

## 4. Componentes novos

| Componente | Caminho sugerido | Responsabilidade |
|---|---|---|
| `ChecklistAnswersDocument` | `Domain/Models/Checklists/ChecklistAnswersDocument.cs` | Tipo imutável: `FormatVersion`, `Answers` (chave = ID legível; cada resposta com `id` + `uid`, D-10). `Parse(string json, schema)` aceita v1 e v2 e resolve por chave, `id` ou `uid`; `ToJson()` grava sempre v2 com o par normalizado; `ToLegacyView(schema)` gera o mapa plano v1; `ToPublicView(schema)` gera a visão do link público sem `origin`/`reviewStatus` (D-21) |
| `IChecklistAnswersFormatMigrator` / `ChecklistAnswersFormatMigrator` | `Service/Services/` | Converte v1 → v2 **sem trocar a chave**: mantém o ID legível como chave, acrescenta `id`, `uid`, `selectedOptionUid(s)` e `origin = base`; para perguntas elegíveis ao perfil **não** inventa `reviewStatus` (resposta antiga = respondida) |
| `ChecklistAnswerKeyResolver` | `Service/Services/` | Resolve `idOrUid` para pergunta/opção usando o catálogo; usado por validador, completude, exportação |
| `IChecklistProfilePrefillService` / `ChecklistProfilePrefillService` | `Service/Services/` | Monta as respostas `prefilled` a partir do perfil (§6) |
| Opções | `Infrastructure/...` | `ChecklistFormat:PersistOnRead` (bool), `ChecklistFormat:AcceptLegacyWrites` (bool, padrão `true`), `ChecklistFormat:BackfillJobEnabled` (bool) |

Todos com *summary* em pt-BR (padrão do repositório) e registrados no DI; atualizar `DependencyInjectionGraphTests`.

---

## 5. Conversão ao carregar (D-06) e modo de compatibilidade (D-05)

### 5.1 Leitura (`GetCurrentAsync`, `StartNewAsync`, link público)

1. `ReadPlainAnswers(entity)` (já existente) devolve o JSON plano.
2. `ChecklistAnswersDocument.Parse` detecta `formatVersion`:
   - **ausente** → v1: `ChecklistAnswersFormatMigrator` converte em memória para v2;
   - **2** → usa direto.
3. **Persistir ao abrir (D-15):** se o registro era v1 e `ChecklistFormat:PersistOnRead = true`, regrava `AnswersJsonProtected` em v2 via `ApplyProtectedAnswers`, com *compare-and-swap* em `Version` (sem incrementar `Version` nem `ClientUpdatedAtUtc`, para não disparar conflito no autosave do cliente) e **invalida** a entrada de `SharedChecklistCacheService` do registro.
4. Se o CAS falhar (outro salvamento ganhou), ignora: o dado já veio em v2 do outro salvamento ou a próxima leitura converte.
5. **Job em lote `ChecklistAnswersFormatBackfillJob` (D-15, obrigatório):** lotes, idempotente, retomável, com `DryRun` e verificação por linha, no mesmo estilo dos jobs de migração do plano de proteção. Converte **todos** os registros legados, inclusive os de contas que nunca abrem o checklist. Usa o mesmo CAS do item 3, de modo que job e conversão ao abrir possam rodar juntos sem conflito.
6. **Fim da conversão:** contagem de registros ainda em v1 = 0 (medida por leitura com decifragem, sem gravar conteúdo em log). Enquanto houver v1, a leitura continua aceitando os dois formatos.

### 5.2 Escrita (`UpsertCurrentAsync`)

- Corpo v2 → valida e grava.
- Corpo v1 (cliente antigo em cache, §5.3) → converte para v2 e grava. Como o cliente antigo não conhece `reviewStatus`, tudo que ele envia vale como **respondido/revisado**.
- Sempre grava v2.

### 5.3 Modo de compatibilidade com clientes antigos

O SPA (Static Web Apps) e a API (App Service) são publicados separados; haverá janela com cliente antigo:

- A resposta usa v1 (mapa plano, IDs legíveis, sem `reviewStatus`/`origin`) **por padrão** para quem **não** enviar o cabeçalho `X-KCM-Answers-Format: 2`.
- Quem enviar `X-KCM-Answers-Format: 2` recebe v2.
- Quando não houver mais clientes v1 em produção (medido por contador de requisições sem o cabeçalho), tornar v2 o padrão e, depois, remover `ToLegacyView`.

`ChecklistsController`, `SharedChecklistsController` e os DTOs (`UserKinkChecklistDtos.cs`) não mudam de contrato: `answersJson` continua string.

### 5.4 Link público

`GetSharedByTokenAsync` devolve **sem** `reviewStatus` e sem `origin` (D-21) e no formato pedido pelo cabeçalho (padrão v1 na janela de compatibilidade). `SharedChecklistCacheEntry` não ganha campos.

---

## 6. Perfil: respostas estáveis (D-08)

### 6.1 Modelo

Estender `Domain/Models/UserKinkProfileMetadata.cs` (já cifrado em `MetadataProtected`; **sem coluna nova**):

```csharp
/// <summary>Respostas padrão do checklist (somente perguntas elegíveis ao perfil), por pergunta; a chave é o ID legível legado e cada item carrega também o `uid` (D-10).</summary>
public Dictionary<string, ProfileChecklistDefault> ChecklistDefaults { get; set; } = new();

public sealed class ProfileChecklistDefault
{
    public string? Id { get; set; }                           // ID legível da pergunta
    public string? Uid { get; set; }                          // GUID congelado da pergunta
    public string? SelectedOption { get; set; }              // ID legível da opção
    public string? SelectedOptionUid { get; set; }           // GUID congelado da opção
    public List<string>? SelectedOptions { get; set; }       // IDs legíveis das opções
    public List<string?>? SelectedOptionUids { get; set; }   // uids paralelos
    public string? OtherText { get; set; }
    public string? CustomText { get; set; }
}
```

Serialização: `ProfileMetadataJsonOptions.Default` (camelCase, `WhenWritingNull`). Registros sem a seção leem como vazio (compatível).

### 6.2 API e validação

- `UserKinkProfileDtos.cs`: `UpsertUserKinkProfileRequestDto` e `UserKinkProfileDto` ganham `ChecklistDefaults` (opcional).
- `UpsertUserKinkProfileRequestValidator`: cada chave deve existir no catálogo, ser `profileEligible`, e o valor deve respeitar o tipo (`single_choice`/`multiple_choice` com `uid` de opção válido; `restricted_text` com `customText` ≤ `maxLength`; `__other__` exige `otherText`). Mensagens localizadas em `ChecklistMessages*.resx` / `ValidationMessageKeys`.
- Sem limite Free/Paid novo nesta rodada (conjunto fixo das **6** perguntas elegíveis, D-12).
- **Nunca** entra em `SharedProfileSnapshot`, `SharedProfilePublicDto` nem na exportação do perfil; **nunca** em logs.

### 6.3 Pré-preenchimento ao iniciar o checklist

`StartNewAsync` (hoje grava `"{}"`) chama `ChecklistProfilePrefillService`:

1. Lê o perfil ativo (`UnprotectMetadata`).
2. Para cada `ChecklistDefaults` elegível e ainda válido no catálogo atual, cria a resposta v2 com `reviewStatus = "prefilled"` e `origin = "base"`.
3. Respostas de perfil que apontam para opção/pergunta que deixou de existir são **descartadas** (e contadas em log sem conteúdo).
4. O pré-preenchimento é uma **cópia**: editar o perfil depois não altera checklists já iniciados (D-14).
5. Sem perfil ou sem defaults: comportamento atual (`{ "formatVersion": 2, "answers": {} }`).
6. **Modo local/visitante (D-16):** não há conta nem perfil, logo não há pré-preenchimento; o BE não participa desse modo.

Passagem `prefilled` → `reviewed`: feita pelo **cliente** no salvamento normal (`PUT current`): no stepper, ao clicar em "Próximo"; em classic, full e quick-fill, quando a pergunta aparece na tela (D-13; ver FE §5). O backend **não** muda o status sozinho; apenas valida o valor e conta como respondida quando `reviewed`.

### 6.4 Rollback

- `ChecklistFormat:PersistOnRead = false` para a gravação preguiçosa.
- Para voltar ao formato antigo: `ChecklistAnswersDocument.ToLegacyView` já existe; um script gera v1 a partir de v2 (perde `origin`/`reviewStatus`, que não existiam). Como não há coluna duplicada, não há "dado legado intacto" para voltar: o rollback é por conversão reversa e deve ser **testado** em homologação antes de ligar `PersistOnRead` em produção.

---

## 7. Validação do upsert

`UpsertUserKinkChecklistRequestValidator`: manter regras atuais (objeto JSON, ≤ 512 KB) e acrescentar, **após** detectar o formato:

- v2: `formatVersion == 2`; `answers` é objeto; chaves = **ID legível** de pergunta existente no catálogo da `SchemaVersion` informada (chave = `uid` também aceita e normalizada para o ID legível);
- `id`/`uid` internos coerentes com a chave e com o catálogo (divergência → normalizar pelo `uid`, R-08);
- `selectedOptionUid(s)` coerentes com `selectedOption(s)` (paralelos, mesmo tamanho);
- `origin ∈ { base }` (`custom` → erro "origem não suportada" até existir o editor);
- `reviewStatus ∈ { prefilled, reviewed }` e só em pergunta `profileEligible`;
- opções = IDs legíveis válidos da pergunta ou seus `uid` (ou `__other__`/`other` quando `allowOtherOption`, D-17);
- tamanho: o par `id` + `uid` aumenta o JSON (≈ 36 bytes por identificador, ≈ 51 perguntas); o limite de 512 KB permanece.

---

## 8. Ordenação no backend (D-02)

- O catálogo expõe `Groups`/`Items` **já ordenados**; nenhum código do BE depende da posição no array do JSON.
- Mensagens e relatórios de pendência (`MissingItemIds`) saem na ordem do catálogo.
- O BE não decide fluxo de tela; só garante ordem estável e `order` único.

---

## 9. Migrações de banco

- **Nenhuma migration de esquema** no checklist (D-07).
- **Nenhuma migration de esquema** no perfil (a seção entra no `MetadataProtected` já existente).
- Dados: conversão ao abrir (§5.1) e job em lote (D-15). Sem backup de migração, como decidido no plano de proteção (D-10 **daquele** plano; não confundir com o D-10 deste documento): por isso o rollback por conversão reversa deve ser ensaiado antes.

---

## 10. Testes

| Área | Testes (NUnit + FluentAssertions, padrão do repositório) |
|---|---|
| Catálogo | `ChecklistSchemaParityTests` ampliado (D-19): `uid`, `order`, grupos, opções e `profileEligible` iguais entre FE e BE; `EmbeddedChecklistSchemaCatalog` carrega `1.0.0` e `1.1.0`; IDs/`uid` únicos; `order` único por pai; prefixo `custom_question_` ausente; *golden* de `id ↔ uid` |
| Documento | `ChecklistAnswersDocumentTests`: parse v1, parse v2, `formatVersion` desconhecido, ida e volta v1 → v2 → v1 sem perda, `__other__`; chave = ID legível; par `id`/`uid` presente; leitura por `uid` e por ID legível; par divergente normalizado pelo `uid`; `selectedOptionUids` paralelo a `selectedOptions` |
| Migrador | `ChecklistAnswersFormatMigratorTests`: corpus legado (arquivo `examplejson/kink-consent-checklist-classic-2026-11-23.json` e fixtures), chave legível preservada, `uid` acrescentado, opções com par, escalas intactas, idempotência (v2 → v2) |
| Completude | `ChecklistCompletionValidatorTests` e `ChecklistCompletionServiceTests`: `prefilled` não conta; `reviewed` conta; 100 % em v1 e em v2 dão o mesmo resultado; `other`/`__other__` |
| Backfill | `ChecklistAnswersFormatBackfillJobTests` (D-15): lotes, retomada, `DryRun`, idempotência, concorrência com a conversão ao abrir (CAS), contagem final de v1 = 0 |
| Serviço | `UserKinkChecklistServiceTests`: `GetCurrent` converte e persiste com CAS sem incrementar `Version`; falha de CAS é ignorada; `StartNew` pré-preenche do perfil; perfil sem defaults; opção removida do catálogo é descartada; write v1 vira v2; cabeçalho de formato |
| Link público | `SharedChecklistsControllerTests` / `UserKinkChecklistShareProfileTests`: sem `reviewStatus`/`origin`; cache invalidado após conversão |
| Perfil | `UserKinkProfileServiceTests`, `ProfilesApiIntegrationTests`, `ShareProfileApiIntegrationTests`: defaults gravados cifrados; validação de elegibilidade e opções; **snapshot público não contém defaults** |
| Proteção | `ChecklistPayloadProtectorTests`: round-trip do JSON v2; nenhum campo novo em texto claro; AAD inalterado |
| Integração | `ChecklistsApiIntegrationTests`: fluxo completo v1 antigo → leitura → v2 → completar → compartilhar |
| Logs | Teste/inspeção: nenhum log contém respostas, `uid` de pergunta sensível ou texto de perfil |

---

## 11. Ordem de execução (ondas)

| Onda | Conteúdo | Depende de |
|---|---|---|
| CD-W1 | Catálogo: `uid`, `order` de pergunta, `profileEligible`, `1.1.0`, catálogo BE ampliado, testes de integridade/paridade | — |
| CD-W2 | `ChecklistAnswersDocument`, migrador, resolver, completude e validador de upsert em v1 **e** v2 (leitura aceita os dois; ainda grava v1) | W1 |
| CD-W3 | Gravação em v2, conversão ao carregar com CAS, cabeçalho de compatibilidade, link público sem campos internos | W2 |
| CD-W4 | Perfil: `ChecklistDefaults`, API, validação, pré-preenchimento em `StartNewAsync`, regra `prefilled`/`reviewed` na completude | W1, W2 |
| CD-W5 | Job em lote de backfill (D-15), correção `other`/`__other__` (D-17), métricas de clientes v1, tornar v2 o padrão e remover compatibilidade (decisão futura) | W3, W4 |

Ordem sugerida com o frontend: W1 BE + FE (catálogo e ordenação) → W2 BE → W3 BE + FE (formato e cabeçalho) → W4 BE + FE (perfil e revisão).

---

## 12. Fora de escopo (futuro, editor)

Tabela do registro base versionado e clonagem por usuário; `custom_question_*`; `origin = custom`; idiomas por checklist personalizado; permissões/planos do editor; migração de clones quando o catálogo base mudar de versão.
