# Onda 2 — Criptografia do checklist (`AnswersJson`)

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 0](./ONDA_00_PRE_REQUISITOS.md), [Onda 1](./ONDA_01_HASH_PEPPER_LOGIN_EXTERNO_E_EMAIL.md) (fundação de chaves)  
**Migration (só adiciona):** `AddChecklistEnvelopeColumns`  
**Expurgo do legado:** [Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Trocar a chave única atual por **DEK por registro** com KEK versionada e AAD (`kcm|{tipo}|{PayloadId}|{UserKinkId}|f{formatVersion}`), usando o formato autodescritivo `KCM1` (com compressão no cabeçalho, independente das flags legadas). (Riscos R-03, R-04, R-05.)

---

## 2. Escopo Backend

### 2.1 Envelope `KCM1` e `EnvelopePayloadCipher` (nova)
- DEK aleatória de 32 bytes por registro; dados com AES-256-GCM (nonce 12, tag 16); DEK embrulhada pela KEK versionada via `IVersionedKeyProvider` (`WrapDek`/`UnwrapDek`).
- Valor armazenado: `"KCM1:" + base64(bloco)`.
- Bloco: `formatVersion(1) | compressionId(1) | kekVersion(2) | dekNonce(12) | dekTag(16) | wrappedDek(32) | dataNonce(12) | ciphertext | dataTag(16)`.
- Compressão (Zstd) antes da cifra, registrada em `compressionId` (leitura não depende mais de `ChecklistProtection:EnableCompress`/`EnableCryptography` nem `Compression:Algorithm`).

### 2.2 `LegacyPayloadReader` e `ChecklistPayloadProtector`
- `LegacyPayloadReader` (nova): lê `{` (JSON puro), Zstd puro (`28 B5 2F FD`) ou texto cifrado v0 (`SecuritySettings:AesGcmSettings:Key`), validado com fixtures *golden* do código atual; falha → `PayloadUnreadableException` (sem conteúdo na mensagem).
- `IChecklistPayloadProtector` / `ChecklistPayloadProtector`: sobrecargas com `PayloadContext` (`PayloadId`, `UserKinkId`); leitura dual-read; escrita sempre `KCM1` atrás de `KcmProtection:Checklist:EnvelopeWrite`. Rejeitar JSON puro na escrita (R-05).
- `UserKinkChecklistService`, `ChecklistCompletionService` e `SharedChecklistCacheService` passam o `PayloadContext` (`PayloadId` gerado pela aplicação antes do insert).

### 2.3 Jobs (`ChecklistReencryptionJob` e `KekRewrapJob`)
- `ChecklistReencryptionJob`: `WHERE "PayloadFormat" = 0`, lotes de 200, lê legado, cifra em `KCM1`, **decifra e compara** antes de gravar na **coluna nova `AnswersJsonProtected`** com CAS e `MigrationStatus = 1` (ou `2` se falhar). Coluna legada `AnswersJson` não é alterada pelo job. Inclui modo `DryRun`.
- `KekRewrapJob` (rotação da KEK sem migration): desembrulha a DEK com a KEK antiga, embrulha com a nova e atualiza `KekVersion` sem alterar o texto cifrado.

---

## 3. Escopo Frontend

Nenhum (`UserKinkChecklistDto.AnswersJson` continua devolvendo o JSON já decifrado pelo servidor).

---

## 4. Migration (só adiciona) — `AddChecklistEnvelopeColumns`

Em `UserKinkCheclists`:
- `PayloadId uuid NOT NULL DEFAULT gen_random_uuid()`
- `AnswersJsonProtected jsonb NULL`
- `PayloadFormat smallint NOT NULL DEFAULT 0`
- `KekVersion smallint NULL`
- `MigrationStatus smallint NOT NULL DEFAULT 0`

O índice GIN `IX_UserKinkCheclists_AnswersJson_Gin` permanece até a Onda 10.

---

## 5. Migração de dados, Flags e Rollback

1. Deploy com dual-read e `DryRun` lendo todos os registros atuais sem erro.
2. Ligar **dual-write** (`KcmProtection:Checklist:EnvelopeWrite = true`, atualizando `AnswersJsonProtected` e mantendo `AnswersJson`) + `ChecklistReencryptionJob`.
3. Acompanhar:
   ```sql
   SELECT "MigrationStatus", "KekVersion", count(*) FROM kink_consent."UserKinkCheclists" GROUP BY 1,2;
   ```
- **Flags:** `KcmProtection:Checklist:EnvelopeWrite`, `:Reencryption:Enabled/BatchSize/IntervalMinutes`, `:Reencryption:DryRun`.
- **Rollback:** desligar a escrita nova e o job; leitura volta para a coluna legada `AnswersJson` (intacta e mantida pelo dual-write). Chave v0 permanece configurada até a Onda 10.

---

## 6. Testes e Critérios de Pronto

- **Testes:** round-trip `KCM1` (com/sem compressão), adulteração de 1 byte, AAD de outro registro, dual-read em todas as combinações de flags (incluindo fixtures *golden*), KEK desconhecida, job idempotente/retomável/CAS; atualizar `ChecklistPayloadProtectorTests`, `UserKinkChecklistServiceTests` e testes de integração.
- **Pronto quando:** `MigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); amostra de leitura OK; zero erros de decifragem por 7 dias; chave v0 guardada; rollback testado em homologação.

---

## 7. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O2-01 | [ ] | `EnvelopePayloadCipher` (AES-256-GCM, formato `KCM1`, DEK por registro, KEK versionada, AAD com `PayloadId`) | BE §2.3, Onda 2 | ⬜ | |
| O2-02 | [ ] | `LegacyPayloadReader` independente das flags (JSON puro, só Zstd, v0 do SDK) + fixtures *golden* geradas pelo código atual | BE Onda 2.1 | ⬜ | |
| O2-03 | [ ] | Migration `AddChecklistEnvelopeColumns` (`PayloadId`, coluna nova `AnswersJsonProtected`, `PayloadFormat`, `KekVersion`, `MigrationStatus`) | BE Onda 2.3 | ⬜ | |
| O2-04 | [ ] | `ChecklistPayloadProtector` com `PayloadContext` (dual-read; escrita atrás de `KcmProtection:Checklist:EnvelopeWrite`) | BE Onda 2.1 | ⬜ | |
| O2-05 | [ ] | `UserKinkChecklistService`, `ChecklistCompletionService` e `SharedChecklistCacheService` passam o contexto (`PayloadId`, `UserKinkId`) | BE Onda 2.1 | ⬜ | |
| O2-06 | [ ] | Rejeitar JSON puro na escrita | R-05 | ⬜ | |
| O2-07 | [ ] | `ChecklistReencryptionJob` (idempotente, retomável, CAS, grava a coluna nova, verifica por linha e marca `MigrationStatus`; `AnswersJson` legado intacto) + modo `DryRun` | BE Onda 2.1 | ⬜ | |
| O2-08 | [ ] | `DryRun` lê todos os registros atuais sem erro | BE Onda 2.4 | ⬜ | |
| O2-09 | [ ] | Ligar a escrita nova em dual-write e o job em produção; acompanhar `MigrationStatus` | BE Onda 2.4 | ⬜ | |
| O2-10 | [ ] | `MigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); amostra de leitura OK; rollback por flag (leitura do legado intacto) testado em homologação | BE Onda 2.4–2.5 | ⬜ | |
| O2-11 | [ ] | Testes (round-trip, adulteração, AAD, dual-read com todas as combinações de flags, job); atualizar `ChecklistPayloadProtectorTests` e `UserKinkChecklistServiceTests` | BE Onda 2.6 | ⬜ | |
| O2-12 | [ ] | Rotação da KEK: `KekRewrapJob` (reembrulha a DEK, atualiza `KekVersion`, não altera o texto cifrado) e procedimento de rotação/escrow documentado (BE Onda 2.8) | BE Onda 2.8 | ⬜ | |
