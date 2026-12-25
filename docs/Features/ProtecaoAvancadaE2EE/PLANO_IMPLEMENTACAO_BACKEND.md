# Plano de Implementação Backend: link com chave (E2EE) no compartilhamento do checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`
**Versão:** 0.2 · **Criado em:** 25/12/2026 · **Atualizado em:** 25/12/2026
**Status:** Planejado. Decisões do PO pendentes (D1 a D26). **Nada implementado.**
**Escopo:** só backend da parte E2EE. A proteção de tela não tem backend e está no [plano de frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md), parte A.
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Projeto anterior, já entregue](../done/ProtecaoCompartilhamentoExportacao/)

> O servidor nunca recebe a chave do link, não tenta decifrar o envelope e continua atendendo os links comuns sem mudança. Regras (RN-E2E-01 a 18), decisões (D1 a D26) e critérios (CA-05 a CA-22) estão no levantamento. Este plano cita os códigos e não repete o texto deles.

---

## 0. Objetivo e limites

**Objetivo:** permitir que o dono publique, em um link, uma cópia do checklist cifrada no navegador. A chave fica só no fragmento da URL (`#k=`), que o navegador não envia ao servidor.

**O que o backend garante (com as ressalvas do levantamento):**
- Guarda e devolve o envelope opaco do link E2EE, sem ler o conteúdo.
- Quem tem só o token (log de acesso, proxy, endereço sem a parte após `#`) não recebe o conteúdo.
- A resposta pública e a entrada de cache de um link E2EE não trazem respostas, perfil nem nome em texto claro.

**O que o backend não garante:**
- O checklist original continua salvo em texto no banco (`KCM1`, com chave do servidor). O servidor e quem tiver o banco mais a chave de cifragem do servidor conseguem ler as respostas.
- O servidor não confere que o envelope corresponde ao checklist salvo (RN-E2E-05).
- Nada disso é promessa de "conhecimento zero" ou de que o servidor não lê. Não usar esses termos em textos, comentários ou relatórios.

**Fora deste plano:** senha ou recuperação (D7, v1 exige `kdf: null`), sincronização entre aparelhos, compressão (reservada para `v: 2`), republicação automática ao salvar (D18), purga de cifra expirada (D15), notificação ao dono.

---

## 1. Estado atual (fatos conferidos no código)

| Item | Fato | Prova |
|---|---|---|
| Serviço de compartilhamento | `UserKinkChecklistService` concentra criar, regenerar, reaproveitar, atualizar metadados e leitura pública | `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs` (`CreateShareUnderPlanLimitsAsync` ~1072, `RegenerateExistingShareAsync` ~1008, `UpdateShareMetadataAsync` ~1220, `GetSharedByTokenAsync` ~1347) |
| Reaproveitamento do plano gratuito | A linha do link anterior recebe token novo e é reusada | `UserKinkChecklistService.cs:1109-1126` |
| Defeito: `PATCH` sem invalidar cache | `UpdateShareMetadataAsync` grava e não chama `InvalidateAsync` | `UserKinkChecklistService.cs:1277-1278` (a única invalidação do trecho está em `RevokeShareTokenAsync`, ~1322) |
| Defeito: cache sem expiração | `SharedChecklistCacheEntry` não tem `ExpiresAtUtc`; `MapFromCacheEntry` não o repõe | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheEntry.cs`; `Infrastructure/Caching/SharedChecklistCacheService.cs:134` em diante |
| Cache de link | Cache em memória, TTL de 5 min | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs`; `backend/APIs/KinkConsentManager.API/appsettings.json` (`CacheConfig`, `Cache.ExpirationMinutes` = 5) |
| Limite de link | Hoje 1 link para todos os planos | `backend/Core/KinkConsentManager.Core/Service/Services/ChecklistSharePlanLimitService.cs` |
| Perfil no link | O servidor monta o snapshot de perfil e grava em `KCM1` | `UserKinkChecklistService.cs` (montagem de snapshot, ~1473-1498) |
| Entidade do link | `UserKinkChecklistShare` | `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkChecklistShare.cs` |
| Repositório do link | `UserKinkChecklistShareRepository` | `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs` |
| Validação de tamanho | `AnswersJson` limitado a 524.288 bytes | `backend/Core/KinkConsentManager.Core/Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs:22` |
| Limite do corpo | 1 MB | `backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs:37` |
| Exclusão de conta | Cascata já remove `UserKinkChecklistShares` | `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRepository.cs`; `Service/Services/AccountService.cs` |
| Redação de log | Enricher de `KcmLogRedaction` | `backend/Core/KinkConsentManager.Core/Infrastructure/Logging/KcmLogRedaction.cs` |
| Mensagens | `.resx` de checklist nos 3 idiomas | `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ChecklistMessages.resx`, `.pt-BR.resx`, `.es-ES.resx` |
| Chaves de mensagem | Padrão `Checklist.NomeDaChave` | `backend/Core/KinkConsentManager.Core/Domain/Localization/MessageKeys/ChecklistMessageKeys.cs` |
| Montagem pública do checklist | `ChecklistAnswersDocument.ToPublicJson` (base do serializador público, usado pelo frontend) | `backend/Core/KinkConsentManager.Core/Domain/Models/Checklists/ChecklistAnswersDocument.cs` |
| Testes existentes | `UserKinkRepositoryTests`, `SensitiveDataRedactionEnricherTests` | `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/` |
| Migrations | Pasta PostgreSQL | `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/` |

Pontos verificados que o desenho precisa levar em conta:
- Revogar e criar são duas gravações separadas, sem transação (`UserKinkChecklistService.cs:1141-1166`). A criação E2EE não deve usar esse caminho quando puder reaproveitar a linha.
- Os cabeçalhos do servidor (`versionType`, `schemaVersion`, `language`) vêm do checklist **atual**, não do snapshot. Depois de migrar para a Completa eles podem divergir da cópia publicada. No modo E2EE a página ignora esses cabeçalhos e usa os de dentro da cifra.
- A rota pública atual, no modo comum, chama `ResolvePublicOwnerNameAsync`. No modo E2EE essa chamada não ocorre (RN-E2E-06).

---

## 2. Decisões que afetam o backend

Os textos completos estão no levantamento. Aqui só o código e o título.

| Código | Título | Efeito no backend |
|---|---|---|
| D1 | Opcional por link | Link comum continua `E2eeVersion = 0` |
| D5 | Fluxo de criação | 1 passo com `cid` (recomendado). Muda C1 e o AAD |
| D6 | Só o link | O perfil não vai para o servidor no link E2EE |
| D7 | Senha | Fora. `kdf` precisa ser `null` na v1 |
| D9 | Planos | Todos os planos podem usar |
| D11 | Limite | 512 KB do envelope |
| D13 | Remover `#k=` da barra | Sem efeito no servidor |
| D14 | Rollback da API | Define a coluna separada de token público (E2EE) |
| D15 | Cifra de link expirado | Cifra fica no banco até reaproveitamento ou exclusão |
| D18 | Migrar link ao vivo | Link E2EE é um retrato. Republicação manual (C2) |

Regra de conversão entre modos (RN-E2E-07 e seção 5 do levantamento): token novo nos dois sentidos. É a recomendação de D26, ainda sem confirmação do PO.

---

## 3. Contratos

Envelope de resposta `ServiceResponse<T>`, como hoje. Rotas do dono exigem `Authorization: Bearer`. Nomes de campos em `camelCase` no JSON.

### 3.1. C1: criar link E2EE

`POST /api/v1/checklists/current/share/e2ee`

Corpo:

```json
{
  "e2eeVersion": 1,
  "e2eePayload": "<envelope KCM-E2EE-1 como string JSON>",
  "expectedChecklistVersion": 7,
  "includeProfile": false,
  "allowPartnerExport": true,
  "expiresPreset": "none | 1 | 7 | 30 | 60 | 90 | custom",
  "expiresAtUtc": "2026-12-31T00:00:00Z"
}
```

Regras:
- `expiresPreset` e `expiresAtUtc` são opcionais. Seguem a mesma regra de `POST /current/share`.
- O envelope precisa ter `rev = 1` (seção 4).
- Substitui o link atual com token novo. Se o plano já tiver linha, ela é reaproveitada e as colunas E2EE são zeradas antes de gravar (seção 7).
- `includeProfile` é só um booleano declarado pelo cliente, para a tela do dono. Nenhum snapshot de perfil é gravado.
- Resposta `200` com `ChecklistShareDto` (C3).

### 3.2. C2: republicar no mesmo link

`PUT /api/v1/checklists/current/share/e2ee`

Corpo:

```json
{
  "shareToken": "3f0c1a2e-0000-4000-8000-000000000000",
  "e2eeVersion": 1,
  "e2eePayload": "<envelope KCM-E2EE-1 como string JSON>",
  "expectedChecklistVersion": 7,
  "includeProfile": false,
  "allowPartnerExport": true
}
```

Regras:
- O envelope recebido precisa ter o mesmo `cid` gravado no link e `rev` igual à revisão gravada mais 1.
- Não altera expiração. A expiração continua no `PATCH`.
- A chave do link não muda. O `cid` também não.
- Resposta `200` com `ChecklistShareDto`.

### 3.3. Matriz de erros de C1 e C2

| HTTP | Código interno | Quando |
|---|---|---|
| 400 | validação de corpo | JSON ou tipo do corpo inválido |
| 401 | não autenticado | Sem sessão |
| 404 | não encontrado | Checklist não existe; em C2, link ativo não existe ou `shareToken` diferente do ativo |
| 409 | `ChecklistVersionConflict` | `expectedChecklistVersion` diferente da versão atual |
| 409 | `Checklist.ShareE2eeRevisionConflict` | `rev` do envelope diferente de gravado + 1, ou revisão mudou durante a gravação (controle de concorrência do EF) |
| 409 | `Checklist.ShareE2eeModeConflict` | C2 sobre link comum; ou criação quando o plano não permite novo link ativo |
| 413 | limite do corpo | Corpo acima de 1 MB (o middleware já responde) |
| 422 | `Checklist.ShareE2eeInvalid` | Envelope inválido (seção 4), acima de 512 KB, checklist incompleto, opções inválidas |
| 429 | limite global | Limite de taxa da API |
| 500 | erro inesperado | Falha não tratada (sem detalhe no corpo) |

Observação: quando a publicação falha, o link anterior precisa continuar como estava (CA-15). Por isso a gravação é uma única escrita.

### 3.4. C3: alterações em rotas existentes

| Rota | Alteração |
|---|---|
| `POST /current/share` | Novo campo opcional `replaceEncrypted` (padrão `false`). Link E2EE ativo com `regenerate` ou `includeProfile` responde `409 ShareE2eeModeConflict` (RN-E2E-07). `allowPartnerExport` pode ser restrito por esta rota. Voltar ao comum exige `regenerate: true` e `replaceEncrypted: true`, com token novo e colunas E2EE zeradas |
| `PATCH /current/share` | Sem mudança de contrato. Passa a invalidar o cache (defeito PAE-21 do progresso) |
| `DELETE /current/share` | Sem mudança de contrato. Remove a linha, inclusive a cifra, e invalida o cache |
| `GET /current` | Acrescenta `shareE2eeVersion`, `shareE2eeRevision`, `shareE2eeUpdatedAtUtc` e `shareE2eeStale` |
| `ChecklistShareDto` | Acrescenta `e2eeVersion`, `e2eeRevision`, `e2eeUpdatedAtUtc` e `e2eeStale` |
| `GET /api/v1/shared-checklists/{token}` | Anônima, mesmo limite atual (30 por 60 s). Respostas `200`, `404`, `429`, `500`. Seção 8 |

`e2eeStale` é verdadeiro quando `E2eeChecklistVersion` difere da versão atual do checklist. Pode dar falso positivo quando só o modo de preenchimento muda (decisão de implementação, seção 10).

Mensagens novas, nos três `.resx`: `Checklist.ShareE2eeEnabled`, `Checklist.ShareE2eeUpdated`, `Checklist.ShareE2eeInvalid`, `Checklist.ShareE2eeRevisionConflict`, `Checklist.ShareE2eeModeConflict`. Textos nos três idiomas devem ser neutros e não prometer que o servidor não lê o conteúdo.

---

## 4. Envelope `KCM-E2EE-1`: validação campo a campo

Formato gravado pelo navegador:

```json
{"v":1,"alg":"AES-256-GCM","purpose":"checklist-share","cid":"<uuid minúsculo>","rev":1,"iv":"<base64url>","ct":"<base64url>","kdf":null}
```

| Campo | Regra no servidor |
|---|---|
| (todo o envelope) | JSON com objeto na raiz. Propriedades duplicadas são recusadas. Campo fora da lista é recusado |
| tamanho | Em UTF-8, até 524.288 bytes. Verificar antes de decodificar o JSON |
| `v` | Inteiro igual a `1` |
| `alg` | Texto exato `AES-256-GCM` |
| `purpose` | Texto exato `checklist-share` |
| `cid` | UUID em minúsculas, forma canônica. Em C2 precisa ser igual ao `cid` gravado |
| `rev` | Inteiro de `1` a `2147483647`. Em C1 precisa ser `1`. Em C2 precisa ser gravado + 1 |
| `iv` | Base64url sem preenchimento que decodifica em exatamente 12 bytes (16 caracteres) |
| `ct` | Base64url sem preenchimento que decodifica em pelo menos 16 bytes (a tag GCM de 128 bits fica no fim) |
| `kdf` | Precisa ser `null` na v1. Outro valor é recusado |

- A validação não decifra nada e não usa a chave.
- Erros devolvem `422` com a chave de mensagem. A mensagem nunca inclui o conteúdo do envelope, nem partes dele (RN-E2E-17).
- O validador é genérico (não conhece checklist) e recebe o `purpose` esperado como parâmetro. Assim pode ser reutilizado em outros recursos. Ver a seção 12 (ondas).
- Limite real do texto cifrado: como o envelope usa base64 (cerca de 33% a mais), o JSON do checklist precisa ficar em torno de 380 KB para caber em 512 KB. A estimativa de tamanho do levantamento deve ser medida na onda E1 (PAE-31).

---

## 5. Colunas, tipos e migration

Tabela `kink_consent.UserKinkChecklistShares`, migration `AddShareE2eePayload` gerada pelo EF Core em `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/`.

| Coluna | Tipo | Regra |
|---|---|---|
| `E2eeVersion` | `smallint`, não nulo, padrão `0` | `0` = comum. Sentinela `0` na configuração |
| `E2eePayload` | `text`, nulo | Envelope opaco. **Texto, não `jsonb`:** o conteúdo é opaco e não precisa de consulta |
| `E2eeRevision` | `integer`, não nulo, padrão `0` | Revisão do envelope (`rev`). Também serve de controle de concorrência do EF |
| `E2eeCid` | `uuid`, nulo | Guarda o `cid` do envelope, para validar C2 sem decifrar |
| `E2eeChecklistVersion` | `integer`, nulo | Versão do checklist na publicação, para "desatualizada" |
| `E2eeUpdatedAtUtc` | `timestamptz`, nulo | Data da última publicação |
| `E2eePublicToken` | `uuid`, nulo, único | Só se D14 = token separado. Ver seção 11.4 |

Configuração no EF (`backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs`):
- `E2eeVersion`: `IsRequired`, `HasDefaultValue((short)0)`, `HasSentinel((short)0)`.
- `E2eePayload`: `HasColumnType("text")`, opcional.
- `E2eeRevision`: `IsRequired`, `HasDefaultValue(0)`, marcado como token de concorrência.
- `E2eeUpdatedAtUtc`: opcional.

Regras de aplicação:
- Migration gerada pelo EF Core, com `Up` e `Down` conferidos. Ela não é executada no banco nesta etapa.
- `dotnet ef database update` **só quando o PO pedir**. Nada de SQL avulso.
- `Down` não é executado em produção, para não descartar cifras já gravadas.
- Links existentes ficam com `E2eeVersion = 0` (CA-13).

---

## 6. Trava no `POST` comum (RN-E2E-07)

O `POST /current/share` antigo, usado por um site aberto antes da publicação, não pode mudar o modo de um link E2EE sem confirmação explícita.

- Link E2EE ativo + `regenerate: true` ou `includeProfile: true` → `409 Checklist.ShareE2eeModeConflict`. Nada é gravado.
- Link E2EE ativo + `allowPartnerExport: false` → permitido (restringe). Não zera a cifra.
- Voltar ao comum exige `regenerate: true` **e** `replaceEncrypted: true`. Só então o token muda, as colunas E2EE são zeradas e o cache do token anterior é invalidado.
- O `POST` comum nunca gera snapshot de perfil para um link E2EE.
- A trava vale também para a onda de cache e para jobs de conversão. O link E2EE nunca é regravado pelo servidor.

Critério ligado: CA-17.

---

## 7. Limpeza das colunas ao reaproveitar a linha (RN-E2E-08)

Toda rotina que reaproveita ou regrava a linha do link zera as colunas E2EE antes de gravar:

| Rotina | Onde | Ação |
|---|---|---|
| Regeneração do token | `RegenerateExistingShareAsync` (~1008) | Zera `E2eeVersion = 0`, `E2eePayload = null`, `E2eeRevision = 0`, `E2eeCid = null`, `E2eeChecklistVersion = null`, `E2eeUpdatedAtUtc = null` |
| Reaproveitamento da linha do plano gratuito | `CreateShareUnderPlanLimitsAsync` (~1109-1126) | O mesmo zeramento, antes de gravar o token novo |
| Criação E2EE (C1) | Novo método | Reaproveita a linha quando existir, com zeramento e gravação em uma única escrita. Não usa revogar-e-criar |
| Conversão E2EE para comum | `POST` com `replaceEncrypted` | Mesmo zeramento, mais invalidação do cache do token anterior |
| Revogação | `RevokeShareTokenAsync` (~1308) | Remove a linha (cifra incluída) e invalida o cache |

Cuidado com a ordem: o cache do token anterior é invalidado depois da gravação bem-sucedida, para que uma falha não deixe o link antigo sem cache e sem linha.

---

## 8. Leitura pública com `answersJson: null` (RN-E2E-06, RN-E2E-15)

`GET /api/v1/shared-checklists/{token}`, para link com `E2eeVersion >= 1` e `E2eePayload` preenchido:

| Campo | Valor no modo E2EE |
|---|---|
| `e2eeVersion` | `1` |
| `e2eePayload` | Envelope gravado |
| `answersJson` | `null` (não `"{}"`: o site antigo espera string e cai em erro, em vez de mostrar checklist vazio como válido) |
| `profile` | `null` |
| `owner` | `""` (string vazia; o DTO passa a aceitar `string?` onde preciso) |
| `allowPartnerExport` | Valor público gravado |
| `expiresAtUtc` | Valor gravado |
| `schemaVersion`, `versionType`, `language` | Presentes, mas ignorados pela página no modo E2EE |
| `Cache-Control` | `no-store` (mantido) |

Regras:
- Não chama `ResolvePublicOwnerNameAsync` nem monta snapshot de perfil.
- Não decifra nada.
- Link expirado, revogado, com checklist incompleto, esvaziado ou excluído responde `404` com o mesmo corpo do link comum (RN-E2E-15). Vale também quando a resposta vem do cache (CA-19).
- Link E2EE ativo com checklist incompleto responde `404`. A cifra antiga continua guardada até o checklist ser completado.

Pelo site antigo: o frontend anterior recebe `answersJson: null`, que não é string, e mostra erro. Esse é o comportamento desejado, e é o que impede o site antigo de mostrar checklist vazio como válido.

Critérios ligados: CA-09 (com o escopo restrito a resposta pública e cache), CA-19, CA-22 (se D14).

---

## 9. Cache com `ExpiresAtUtc` e invalidação no `PATCH`

**Defeitos atuais** (tarefas PAE-20 e PAE-21 do progresso, podem ser corrigidas antes da feature):
- `SharedChecklistCacheEntry` não guarda `ExpiresAtUtc`. No acerto de cache, a resposta sai sem expiração e um link vencido pode ser servido até o fim do TTL.
- `UpdateShareMetadataAsync` grava a expiração e não invalida o cache.

**Alvo da feature:**
- `SharedChecklistCacheEntry` copia `E2eeVersion`, `E2eePayload`, `E2eeRevision`, `E2eeCid`, `E2eeChecklistVersion`, `E2eeUpdatedAtUtc` e `ExpiresAtUtc`, nos dois sentidos (`MapToCacheEntry` e `MapFromCacheEntry`).
- Entrada antiga, gravada antes da mudança e sem `ExpiresAtUtc`, não pode ser servida: é descartada e relida do banco. Assim não existe entrada "sem expiração" (teste BE-T03).
- Acerto de cache confere `ExpiresAtUtc` antes de responder. Expirado vira `404`, mesmo com cache (CA-19).
- Invalidação nas rotas: C1, C2, `POST` (qualquer troca de token), `PATCH`, `DELETE`, reaproveitamento de linha, conversão de modo, e alterações do checklist que tornam o link indisponível.
- O cache é em memória. Com mais de uma instância da API, a invalidação não chega às outras. Este plano não resolve isso. Registrar como risco e confirmar antes de publicar com escala horizontal.

---

## 10. Concorrência por revisão

- C1 grava `rev = 1`. A linha recebe `E2eeRevision = 1`.
- C2 exige que o `rev` do envelope seja `E2eeRevision + 1`. A gravação usa o controle de concorrência do EF sobre `E2eeRevision`.
- Diferença entre a revisão lida e a gravada, ou conflito na gravação: `409 Checklist.ShareE2eeRevisionConflict`. Nada é gravado.
- `expectedChecklistVersion` diferente da versão atual do checklist: `409 ChecklistVersionConflict`.
- A revisão não impede **rollback**: o servidor pode devolver o envelope antigo inteiro. Mitigação do levantamento: o navegador mostra a data de publicação lida de dentro da cifra. Não gravar "última revisão vista" no aparelho do visitante.
- **Falso positivo de "desatualizada":** `Version` muda também ao salvar só o modo de preenchimento. Escolher, na implementação, entre comparar conteúdo ou aceitar o aviso. Registrar a decisão no levantamento.

---

## 11. Chaves `.resx`, logs, exclusão de conta e D14

### 11.1. Mensagens

- Chaves no padrão `Checklist.NomeDaChave` (`ChecklistMessageKeys.cs`), nos três `.resx`: `ChecklistMessages.resx` (padrão, en-US), `.pt-BR.resx` e `.es-ES.resx`.
- Os textos novos não prometem que o servidor não lê o conteúdo nem usam o nome "Zero-Knowledge".
- Teste de paridade: as mesmas chaves nos três arquivos.

### 11.2. Logs e telemetria

- Nunca registrar chave, envelope, token completo ou texto claro. Só o prefixo de 8 caracteres do token (RN-E2E-17), como já ocorre em `UserKinkChecklistService.cs:1281-1283`.
- Mensagens de erro do validador não incluem partes do envelope.
- Redação centralizada em `KcmLogRedaction` (`Infrastructure/Logging/KcmLogRedaction.cs`). Teste em `SensitiveDataRedactionEnricherTests.cs`. Confirmar que o novo validador não loga conteúdo.

### 11.3. Exclusão de conta (R-GOV-ACCOUNT-DELETION)

- A cascata já remove `UserKinkChecklistShares` (`UserKinkRepository.cs`, `AccountService.cs`). Nenhum código novo de exclusão.
- Acrescentar asserção em `UserKinkRepositoryTests.cs` (`backend/Core/KinkConsentManager.Core.Tests/Infrastructure/`): a exclusão remove a linha com cifra.

### 11.4. D14: rollback da API

Risco: a versão anterior da API ignora as colunas novas e devolve o checklist do link E2EE em texto claro pelo token (a leitura antiga usa `AnswersJson`). Por isso o rollback precisa ser tratado antes de publicar.

| Opção | Como funciona | Efeito |
|---|---|---|
| A. Coluna de token separada (recomendado no levantamento) | O link E2EE é servido por `E2eePublicToken`. `ShareToken` recebe um valor nunca divulgado | API antiga não encontra o link E2EE e responde `404`. Falha fechada (CA-22) |
| B. Proibir rollback enquanto houver link E2EE | Sem proteção técnica | Depende de procedimento |

Decisão D14 pendente. Se A for aprovada, a onda E1 cria a coluna e a onda E2 usa o novo token na rota pública.

---

## 12. Ondas do backend

| Onda | Conteúdo | Arquivos principais | Depende de | Testes |
|---|---|---|---|---|
| **E0** | Decisões D1 a D26 (inclusive D5, D11 e D14) | `docs/Features/ProtecaoAvancadaE2EE/` | nada | nenhum |
| **E1** Contratos e banco | Entidade, colunas, EF, migration, validador genérico, DTOs, `.resx` | `Domain/Entities/UserKinkChecklistShare.cs`; `Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs`; `Infrastructure/Migrations/PostgreSql/`; `Domain/DTOs/Checklists/UserKinkChecklistDtos.cs`; `Domain/Interfaces/Services/` (interface do validador); `Service/Security/` (implementação); `Domain/Localization/MessageKeys/ChecklistMessageKeys.cs`; `Infrastructure/Localization/Resources/` | E0 | validador com bordas (tamanho, base64url, campos extras, `rev`, `cid`, `kdf`); modelo EF (padrão e sentinela); paridade dos `.resx`; migration gerada e `Down` conferido (sem aplicar) |
| **E2** Domínio, API e cache | C1, C2, trava no `POST`, limpeza, leitura pública, cache com `ExpiresAtUtc`, invalidação no `PATCH`, D14 | `Service/Services/UserKinkChecklistService.cs`; `Service/Cqrs/Checklists/Commands/`; `Domain/Interfaces/Services/IUserKinkChecklistService.cs`; `Infrastructure/Caching/SharedChecklistCacheEntry.cs` e `SharedChecklistCacheService.cs`; `backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs` | E1 | NUnit de serviço (criar, republicar, `409`, `413`, `422`, trava do `POST`, limpeza); cache (acerto, expiração, entrada antiga, invalidação em cada rota); integração criar, abrir, republicar; `UserKinkRepositoryTests` (exclusão) |

Critérios de pronto:
- **E1:** build e testes da Core sem falhas; migration gerada, não aplicada; validador cobre as bordas da seção 4; `.resx` em paridade.
- **E2:** build e `dotnet test` da solução sem falhas; CA-08, CA-09 (escopo da resposta pública e cache), CA-13, CA-15, CA-16, CA-17, CA-19 atendidos nos testes; defeitos PAE-20 e PAE-21 corrigidos ou cobertos.

Comandos oficiais, em `backend/`: `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release`. O `test:coverage` e o `build:prod` ficam para o fechamento da demanda.

---

## 13. Publicação e rollback

Ordem obrigatória de publicação:
1. Aplicar a migration `AddShareE2eePayload`, somente com pedido do PO (`dotnet ef database update`).
2. Publicar a API.
3. Confirmar que a API responde com os campos novos e que os links comuns funcionam.
4. Publicar o frontend.

Com o site novo e a API antiga, a rota E2EE falha. Nunca cair para o link comum: o site novo deve mostrar erro.

Se o frontend for publicado antes da API, a criação E2EE quebra (o campo novo não existe). Por isso a API vai antes.

Rollback:
- **Do site:** links E2EE mostram erro; links comuns funcionam.
- **Da API:** depende de D14 (seção 11.4). Sem token separado, a API antiga expõe o checklist de link E2EE em texto claro pelo token. Não é aceitável sem D14 aprovada.
- **Do banco:** não executar `Down` em produção.

Critérios ligados: CA-22 (se D14 = A), CA-13.

---

## 14. Riscos

| Risco | Mitigação |
|---|---|
| Envelope inválido ou grande demais para o banco e o cache | Limite de 512 KB, validação estrita antes de decodificar, recusa de campos extras |
| Cifra antiga voltar depois de trocar o token | Zeramento das colunas em toda rotina que regrava a linha (seção 7); cache invalidado depois da gravação |
| Site antigo republica ou muda modo do link | Trava no `POST` comum (seção 6): `409` sem gravação |
| API antiga serve texto claro por rollback | D14, token separado (falha fechada) ou proibição de rollback |
| Falha na publicação apagar o link anterior | Gravação única com concorrência; link anterior intacto em falha (CA-15) |
| Link vencido servido pelo cache | `ExpiresAtUtc` no cache e checagem no acerto (PAE-20) |
| `PATCH` não invalidar o cache | Invalidação no `PATCH` (PAE-21) |
| Cache em memória com várias instâncias | Registrar; confirmar antes de escalar horizontalmente |
| Conteúdo em log ou exceção | Validador sem conteúdo na mensagem; redação central (`KcmLogRedaction`) |
| Migration não aplicada no momento da publicação da API | Ordem da seção 13; `dotnet ef database update` só com pedido do PO |
| Esquecer campos no cache | Teste de ida e volta e de entrada antiga (BE-T03) |

---

## 15. Testes

| Arquivo (proposta) | Casos |
|---|---|
| `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/E2eeEnvelopeValidatorTests.cs` | BE-T01 (envelope válido), BE-T02 (`purpose`, `alg`, `kdf`, `cid`, `rev`, base64url, tamanho, campos extras, JSON duplicado) |
| `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs` | BE-T03 (ida e volta dos campos E2EE; entrada antiga como `0`; expiração no acerto) |
| `backend/Core/KinkConsentManager.Core.Tests/Service/UserKinkChecklistShareE2eeTests.cs` | BE-T04 (leitura pública sem texto claro), BE-T06 (link antigo `0`), BE-T08 (paridade dos `.resx`), limpeza ao regenerar e reaproveitar, trava do `POST`, `409` de revisão e de versão |
| `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/UserKinkChecklistShareConfigurationTests.cs` | BE-T07 (padrão e sentinela de `E2eeVersion`) |
| `backend/APIs/KinkConsentManager.API.Tests/Integration/ShareE2eeApiIntegrationTests.cs` | BE-T05 (criar, republicar e abrir, sem texto claro no corpo, cache ou banco; `413`, `422`, `409`) |

Os nomes dos arquivos de teste de API e de Core precisam ser conferidos na onda E2 antes de criar.

---

## 16. Ondas da feature (somente backend)

Este plano não tem ondas próprias além de E0 a E2. A sequência completa do projeto (T0 a T5 da tela e E0 a E6 da feature) está no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

Ligação com o frontend:
- E4 do frontend (leitura) precisa de E2 do backend publicado antes.
- E5 do frontend (escrita) precisa de E2 publicado e confirmado.
- Ordem geral: E0, E1, E2, publicação da API, E3 e E4, publicação do site com leitura, E5, E6.

Regra de publicação ao incluir perguntas no catálogo: a API vai primeiro. Ver também `docs/ARCHITECTURE.md`.
