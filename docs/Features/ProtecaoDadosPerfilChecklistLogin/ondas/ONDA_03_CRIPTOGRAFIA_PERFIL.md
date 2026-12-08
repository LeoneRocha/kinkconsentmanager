# Onda 3 — Criptografia do perfil (`Metadata` e `ProfileSnapshotJson`)

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 2](./ONDA_02_CRIPTOGRAFIA_CHECKLIST.md) (envelope `KCM1`)  
**Migration (só adiciona):** `AddProfileAndShareEnvelopeColumns`  
**Expurgo do legado:** [Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Cifrar com o envelope `KCM1` o que hoje está apenas comprimido (base64 + Zstd, reversível por quem tiver acesso ao banco): `UserKinkProfile.Metadata` e `UserKinkChecklistShare.ProfileSnapshotJson`. (Riscos R-01 e R-02.)

---

## 2. Escopo Backend

- **`IProfilePayloadProtector` (novo):** grava e lê `MetadataProtected` (jsonb, `KCM1`) em `UserKinkProfileRepository`/`UserKinkProfileService`. AAD do perfil: `kcm|profile|{UserKinkId}|{UserKinkId}|f1`. Leitura: usa `MetadataProtected` quando `MigrationStatus = 1`; senão, `ProfileJsonPayloadSerializer.Deserialize` na coluna legada `Metadata` (que fica intacta até a Onda 10).
- **`UserKinkChecklistShare.ProfileSnapshot`:** coluna nova `ProfileSnapshotProtected` (jsonb, `KCM1`) com `PayloadId` da share no AAD (`kcm|profile-snapshot|{PayloadId}|{UserKinkId}|f1`); coluna legada `ProfileSnapshotJson` fica intacta. `SharedProfileSnapshot.FromProfile` e `ToPublicDto` continuam operando em memória.
- **Job `ProfilePayloadReencryptionJob` (novo):** migra `UserKinkProfiles` e `UserKinkChecklistShares` (`ProfileSnapshotJson IS NOT NULL`), decifrando e comparando o objeto serializado antes de marcar `MigrationStatus = 1`.
- **Cache:** confirmar que `SharedChecklistCacheService` não guarda o snapshot de perfil cru.

---

## 3. Escopo Frontend

Nenhum (os DTOs `UserKinkProfileDto` e `SharedProfilePublicDto` não mudam).

---

## 4. Migration (só adiciona) — `AddProfileAndShareEnvelopeColumns`

- **`UserKinkProfiles`:** `MetadataProtected jsonb NULL`, `PayloadFormat smallint NOT NULL DEFAULT 0`, `KekVersion smallint NULL`, `MigrationStatus smallint NOT NULL DEFAULT 0`.
- **`UserKinkChecklistShares`:** `ProfileSnapshotProtected jsonb NULL`, `PayloadId uuid NOT NULL DEFAULT gen_random_uuid()`, `ProfileSnapshotFormat smallint NOT NULL DEFAULT 0`, `ProfileSnapshotKekVersion smallint NULL`, `ProfileSnapshotMigrationStatus smallint NOT NULL DEFAULT 0`.

---

## 5. Migração de dados, Flags e Rollback

1. Deploy com dual-read e `KcmProtection:Profile:EnvelopeWrite = false`.
2. Ligar dual-write + `ProfilePayloadReencryptionJob`.
3. Acompanhar:
   ```sql
   SELECT "PayloadFormat", count(*) FROM kink_consent."UserKinkProfiles" GROUP BY 1;
   SELECT "ProfileSnapshotFormat", count(*) FROM kink_consent."UserKinkChecklistShares" WHERE "ProfileSnapshotJson" IS NOT NULL GROUP BY 1;
   ```
- **Flags:** `KcmProtection:Profile:EnvelopeWrite`, `:Reencryption:Enabled/BatchSize/IntervalMinutes`.
- **Rollback:** desligar a escrita nova e o job; leitura volta às colunas legadas intactas (`Metadata`, `ProfileSnapshotJson`).

---

## 6. Testes e Critérios de Pronto

- **Testes:** round-trip do perfil completo, fixtures legadas (JSON puro e comprimido), snapshot do link (editar perfil não altera snapshot), job (idempotência, retomada, verificação por linha, legado inalterado); atualizar `UserKinkProfileServiceTests`, `ProfilesApiIntegrationTests`, `ShareProfileApiIntegrationTests`, `ProfileMetadataJsonOptionsTests` e `UserKinkChecklistShareProfileTests`.
- **Pronto quando:** `MigrationStatus = 1` em todas as linhas nas duas tabelas (pendentes e falhas = 0); coluna nova sem conteúdo legível; colunas legadas intactas; testes verdes.

---

## 7. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O3-01 | [ ] | Migration `AddProfileAndShareEnvelopeColumns` | BE Onda 3.3 | ⬜ | |
| O3-02 | [ ] | `IProfilePayloadProtector` (novo) gravando e lendo a coluna nova `MetadataProtected`; `Metadata` legada intacta | BE Onda 3.1 | ⬜ | |
| O3-03 | [ ] | Snapshot do link (`UserKinkChecklistShare.ProfileSnapshot`) cifrado com `PayloadId` da share | BE Onda 3.1 | ⬜ | |
| O3-04 | [ ] | `ProfilePayloadReencryptionJob` gravando a coluna nova com verificação por linha | BE Onda 3.1 | ⬜ | |
| O3-05 | [ ] | Ligar `Profile:EnvelopeWrite` em dual-write e o job | BE Onda 3.4 | ⬜ | |
| O3-06 | [ ] | `MigrationStatus = 1` em todas as linhas nas duas tabelas (pendentes e falhas = 0); coluna nova sem conteúdo legível; legadas intactas | BE Onda 3.4 | ⬜ | |
| O3-07 | [ ] | Testes (perfil completo, fixtures legadas, snapshot imutável, jobs); atualizar `UserKinkProfileServiceTests`, `ProfilesApiIntegrationTests`, `ShareProfileApiIntegrationTests`, `ProfileMetadataJsonOptionsTests`, `UserKinkChecklistShareProfileTests` | BE Onda 3.6 | ⬜ | |
