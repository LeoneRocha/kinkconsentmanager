# Plano de Implementação Backend — Proteção Avançada de Tela e E2EE Reutilizável

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoAvancadaE2EE`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status:** Planejado, aguardando decisões do PO. **Nada implementado.**  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> O backend **nunca** recebe a chave E2EE, nunca tenta decifrar o envelope `KCM-E2EE-1` e continua compatível com links atuais (`E2eeVersion = 0`). Regras, decisões (D1–D12) e critérios de aceite (CA-01–CA-14) estão no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).

---

## 1. Diretrizes

1. **Zero-Knowledge estrito:** a chave `#k=` nunca entra em DTOs, query strings, headers, logs ou banco.
2. **Envelope opaco e reutilizável:** criar validador estrutural genérico (`IE2eeEnvelopeValidator`), agnóstico de checklist, pronto para ser reutilizado em outros recursos (contratos D/s, notas privadas, etc.).
3. **Retrocompatibilidade total:** links existentes têm `E2eeVersion = 0` e `E2eePayload = null`; `GET /api/v1/shared-checklists/{token}` continua devolvendo `AnswersJson` normal para eles.
4. **Omissão de texto plano quando E2EE:** em links com `E2eeVersion >= 1`, o `GET` público devolve `E2eeVersion`, `E2eePayload`, `E2eeUpdatedAtUtc` e **omite/esvazia** `AnswersJson` e `Profile` do payload público (pois já estão cifrados dentro de `E2eePayload`).
5. **Cache coerente:** toda gravação/atualização de payload E2EE invalida o cache do `ShareToken` via `ISharedChecklistCacheService.InvalidateAsync`.
6. **`CancellationToken` sempre como último parâmetro** nos métodos assíncronos alterados ou criados.

---

## 2. Ondas

```mermaid
flowchart LR
  B0["PAE-B0 Contratos"] --> B1["PAE-B1 Persistência"] --> B2["PAE-B2 Validador, domínio e cache"] --> B3["PAE-B3 Testes"]
```

---

## 3. Arquivos-alvo (*proposta*)

Caminhos relativos a `backend/Core/KinkConsentManager.Core/`, salvo indicação.

| Arquivo | Alteração |
|---|---|
| `Domain/Entities/UserKinkChecklistShare.cs` | `E2eeVersion` (`short`, padrão `0`), `E2eePayload` (`string?`, `jsonb`), `E2eeUpdatedAtUtc` (`DateTime?`) |
| `Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs` | Colunas com `HasDefaultValue((short)0)` + `HasSentinel((short)0)` para `E2eeVersion`, `jsonb` nullable para `E2eePayload` |
| `Infrastructure/Migrations/PostgreSql/<timestamp>_AddShareE2eePayload.cs` | **Novo**, gerado pelo EF Core |
| `Domain/DTOs/Checklists/UserKinkChecklistDtos.cs` | Campos E2EE no fim dos records + `UpdateChecklistShareE2eePayloadRequestDto` |
| `Domain/Interfaces/Security/IE2eeEnvelopeValidator.cs` | **Novo** — contrato reutilizável de validação estrutural de envelopes `KCM-E2EE-1` |
| `Infrastructure/Security/E2eeEnvelopeValidator.cs` | **Novo** — valida JSON, `v`, `alg`, `purpose`, `iv`, `ct` e tamanho máximo (`512 KB`) sem decifrar |
| `Domain/Validators/Checklists/UpdateChecklistShareE2eePayloadValidator.cs` | **Novo** — usa `IE2eeEnvelopeValidator` com `purpose: "checklist-share"` |
| `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Copiar `E2eeVersion`, `E2eePayload`, `E2eeUpdatedAtUtc` |
| `Infrastructure/Caching/SharedChecklistCacheService.cs` | Copiar nos dois sentidos (`MapToCacheEntry` e `MapFromCacheEntry`) |
| `Service/Services/UserKinkChecklistService.cs` | Novo método `UpdateShareE2eePayloadAsync`, leitura pública condicional em `GetSharedByTokenAsync` e limpeza ao regenerar/reaproveitar linha |
| `Domain/Localization/MessageKeys/ChecklistMessageKeys.cs` | Chaves `ChecklistShareE2eeUpdated`, `ChecklistShareE2eeInvalid` |
| `Infrastructure/Localization/Resources/ChecklistMessages{,.pt-BR,.es-ES}.resx` | Textos das 2 chaves nos 3 idiomas |
| `backend/APIs/KinkConsentManager.API/Controllers/V1/ChecklistsController.cs` | Endpoint autenticado `PUT /api/v1/checklists/current/share/e2ee-payload` |

Não mudam: fluxo de exclusão de conta (cascata já remove `UserKinkChecklistShares`), `ApiSecurityHeadersMiddleware`, rate limits (`Auth` / `SharedPublic`), formato `KCM1` dos checklists não-E2EE.

---

## 4. Detalhamento

### 4.1. PAE-B0: contratos

Campos adicionados ao **fim** dos records posicionais (retrocompatíveis):

| Record | Novos campos |
|---|---|
| `ChecklistShareDto` | `short E2eeVersion = 0`, `DateTime? E2eeUpdatedAtUtc = null` |
| `UserKinkChecklistDto` | `short ShareE2eeVersion = 0`, `DateTime? ShareE2eeUpdatedAtUtc = null` |
| `SharedChecklistPublicDto` | `short E2eeVersion = 0`, `string? E2eePayload = null`, `DateTime? E2eeUpdatedAtUtc = null` |
| `UpdateChecklistShareE2eePayloadRequestDto` (**novo**) | `short E2eeVersion`, `string E2eePayload` |

Endpoint novo (padrão em 2 passos — `D5`):

```http
PUT /api/v1/checklists/current/share/e2ee-payload
Authorization: Bearer <token>
{
  "e2eeVersion": 1,
  "e2eePayload": "{\"v\":1,\"alg\":\"AES-256-GCM\",\"purpose\":\"checklist-share\",\"iv\":\"...\",\"ct\":\"...\",\"kdf\":null}"
}
```

Mensagens (*proposta*):

| Chave | en-US | pt-BR | es-ES |
|---|---|---|---|
| `Checklist.ShareE2eeUpdated` | End-to-end encrypted link copy updated. | Cópia com criptografia ponta a ponta atualizada. | Copia con cifrado de extremo a extremo actualizada. |
| `Checklist.ShareE2eeInvalid` | Invalid end-to-end encrypted payload. | Não foi possível validar os dados protegidos enviados. | No se pudieron validar los datos protegidos enviados. |

### 4.2. PAE-B1: persistência

```csharp
entity.Property(s => s.E2eeVersion)
    .IsRequired()
    .HasDefaultValue((short)0)
    .HasSentinel((short)0);
entity.Property(s => s.E2eePayload)
    .HasColumnType("jsonb")
    .IsRequired(false);
entity.Property(s => s.E2eeUpdatedAtUtc)
    .IsRequired(false);
```

- A migration usa `AddColumn` em `kink_consent.UserKinkChecklistShares` (`defaultValue: (short)0` para `E2eeVersion`, `nullable: true` para as demais).
- **Aplicação no banco:** somente por autorização explícita do PO, via conexão direta (`5432`).

### 4.3. PAE-B2: validador reutilizável, domínio e cache

- **`E2eeEnvelopeValidator`** (reutilizável por qualquer feature):
  - Valida tamanho máximo em UTF-8 (`512 KB`, configurável em `E2eeOptions`).
  - Faz parse estrito de JSON com `JsonDocument` sem logar o conteúdo.
  - Exige `v == 1`, `alg == "AES-256-GCM"`, `purpose == expectedPurpose`, `iv` Base64URL válido (12 bytes) e `ct` Base64URL não vazio (≥ 16 bytes, tag GCM).
  - Aceita `kdf == null` (ou objeto estruturado futuro se `kdf` for habilitado).
- **Regras em `UserKinkChecklistService`:**
  - `UpdateShareE2eePayloadAsync`: verifica checklist e link ativo do usuário, valida envelope via `IE2eeEnvelopeValidator`, grava `E2eeVersion`, `E2eePayload`, `E2eeUpdatedAtUtc = DateTime.UtcNow`, e invalida cache do `ShareToken`.
  - `RegenerateExistingShareAsync`: ao trocar `ShareToken`, o `AAD` antigo deixa de bater — portanto limpa `E2eeVersion = 0`, `E2eePayload = null` e `E2eeUpdatedAtUtc = null` (o cliente reenvia o novo envelope para o novo token).
  - `CreateShareUnderPlanLimitsAsync`: no reaproveitamento da linha do plano gratuito (`latestFreeShare`), limpa explicitamente `E2eeVersion = 0`, `E2eePayload = null` e `E2eeUpdatedAtUtc = null`.
  - `GetSharedByTokenAsync`: se `activeShare.E2eeVersion >= 1 && !string.IsNullOrEmpty(activeShare.E2eePayload)`:
    - não precisa decifrar `AnswersJson` nem `ProfileSnapshotProtected` para a resposta pública;
    - retorna `AnswersJson: "{}"` (ou vazio conforme contrato confirmado), `Profile: null`, `Owner: ""` (opcional — manter ou mover para dentro do envelope cifrado conforme revisão final), `E2eeVersion`, `E2eePayload` e `E2eeUpdatedAtUtc`.

### 4.4. PAE-B3: testes

| Arquivo (*proposta*) | Casos |
|---|---|
| `Core.Tests/Infrastructure/E2eeEnvelopeValidatorTests.cs` | BE-T01 (válido), BE-T02 (`purpose`/`alg`/Base64/tamanho inválidos) |
| `Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs` | BE-T03 (round-trip de `E2eeVersion`/`E2eePayload` e entrada antiga sem campos → `0`) |
| `Core.Tests/Service/UserKinkChecklistShareE2eeTests.cs` | BE-T04 (`GET` público sem `AnswersJson` em texto plano), BE-T06 (link antigo `0`), BE-T08 (3 `.resx`), reset ao regenerar/reaproveitar linha |
| `Core.Tests/Infrastructure/UserKinkChecklistShareConfigurationTests.cs` | BE-T07 (padrão e sentinela `0` em `E2eeVersion`) |
| `API.Tests/Integration/ShareE2eeApiIntegrationTests.cs` | BE-T05 (ciclo completo `POST` → `PUT e2ee-payload` → `GET` público, conferindo ausência de texto plano) |

---

## 5. Publicação e rollback

1. Aplicar migration (`AddShareE2eePayload`).
2. Publicar API. Clientes antigos continuam com `E2eeVersion = 0`.
3. Publicar frontend.

Rollback do frontend é seguro para links antigos; links já publicados com `E2eeVersion = 1` exigiriam a versão nova para decifrar no navegador. Não executar `Down` em produção para não descartar snapshots E2EE já gravados.

---

## 6. Riscos

| Risco | Mitigação |
|---|---|
| Envelope inválido ou gigante sobrecarregar banco/cache | Limite de `512 KB` e validação estrita em `E2eeEnvelopeValidator` |
| Payload E2EE antigo reaproveitado após regeneração de token | Limpeza explícita em `RegenerateExistingShareAsync` e `latestFreeShare` + `AAD` vinculado ao `ShareToken` |
| Vazamento de conteúdo em logs ou exceções | `E2eeEnvelopeValidator` nunca inclui conteúdo nas mensagens de erro; `SensitiveDataRedactionEnricher` ativo |
| Esquecer campos no cache | `SharedChecklistCacheServiceTests` cobrindo round-trip e compatibilidade com entrada antiga |
