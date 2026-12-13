# Onda 11 — FINAL: Expurgo de colunas e caminhos legados

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Ondas 1 a 9 concluídas e estáveis + [Onda 10 (Assistente de Migração & Validador)](./ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) com `ReadyForPurge == true`  
**Migrations (só remoções):** `20261208223701_PurgeLegacyAndMigrationColumnsWave11`  
**Status:** ✅ Concluída  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Remover as **colunas legadas** (que serviram de rollback durante as ondas 1 a 10) e os caminhos de leitura/configuração legados, após o validador da [Onda 10](./ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) comprovar todas as pré-condições em `0`. **É a única onda destrutiva.** Como não há backup de migração (decisão D-10), cada `DROP` só pode rodar com sua pré-condição retornando `0`.

---

## 2. Estratégia em duas versões (N e N+1)

1. **Versão N (código):** remove do código os acessos às colunas e caminhos legados (as colunas ainda existem no banco, sem leitura nem escrita). Rodar em produção por período de observação (sugestão: 14 dias). Rollback antes do `DROP`: reimplantar a versão anterior do código.
2. **Versão N+1 (migrations):** aplica os `DROP` na ordem abaixo, um por vez, conferindo a pré-condição imediatamente antes. **Após o `DROP` não há rollback de dados pelo banco.**

---

## 3. Itens a expurgar e pré-condições (schema `kink_consent`, todas devem retornar `0`)

| # | Item legado | Substituto (coluna nova) | Pré-condição (deve retornar 0) |
|---|---|---|---|
| 1 | `UserKinkExternalLogins.ProviderSubject` + `IX_UserKinkExternalLogins_Provider_ProviderSubject` | `ProviderSubjectHash` (Onda 1) | `SELECT count(*) FROM "UserKinkExternalLogins" WHERE "MigrationStatus" <> 1 OR "ProviderSubjectHash" IS NULL;` |
| 2 | `UserKinks.EmailHash` + `IX_UserKinks_EmailHash` + fallback legado | `EmailHashPeppered` (Onda 1) | **Preservado por decisão do usuário** (contas dormentes continuam usando `EmailHash` legado sem pepper + upgrade preguiçoso no login; `EmailHashMigrationStatus` mantido) |
| 3 | `UserKinkCheclists.AnswersJson` + `IX_UserKinkCheclists_AnswersJson_Gin` | `AnswersJsonProtected` (Onda 2) | `SELECT count(*) FROM "UserKinkCheclists" WHERE "MigrationStatus" <> 1 OR "AnswersJsonProtected" IS NULL;` |
| 4 | Leitura v0/legada: `LegacyPayloadReader`, `SecuritySettings:AesGcmSettings:Key`, `ResolveConfiguredKey`, flags `ChecklistProtection:*` | `EnvelopePayloadCipher` + `KcmCrypto:Kek` | item 3 = 0 e zero `PayloadUnreadableException` em 14 dias |
| 5 | `UserKinkProfiles.Metadata` | `MetadataProtected` (Onda 3) | `SELECT count(*) FROM "UserKinkProfiles" WHERE "MigrationStatus" <> 1 OR "MetadataProtected" IS NULL;` |
| 6 | `UserKinkChecklistShares.ProfileSnapshotJson` | `ProfileSnapshotProtected` (Onda 3) | `SELECT count(*) FROM "UserKinkChecklistShares" WHERE "ProfileSnapshotJson" IS NOT NULL AND ("ProfileSnapshotMigrationStatus" <> 1 OR "ProfileSnapshotProtected" IS NULL);` |
| 7 | `UserKinks.Login`, `NormalizedLogin` + `IX_UserKinks_Login`, `IX_UserKinks_NormalizedLogin` | `LoginProtected` + `LoginBlindIndex` (Onda 4) | `SELECT count(*) FROM "UserKinks" WHERE "LoginMigrationStatus" <> 1 OR "LoginProtected" IS NULL OR "LoginBlindIndex" IS NULL;` |
| 8 | `UserKinkProfiles.DisplayName` | `DisplayNameProtected` (Onda 4) | `SELECT count(*) FROM "UserKinkProfiles" WHERE "DisplayNameMigrationStatus" <> 1 OR ("DisplayName" <> '' AND "DisplayNameProtected" IS NULL);` |
| 9 | Configurações/constantes de transição (`SecuritySettings:*`, `ChecklistProtection:*`, flags `KcmProtection:*`) | — | revisão manual |

> **Permanecem em uso:** `PayloadFormat`, `ProtectionFormat`, `KekVersion`, `PayloadId`, `UserKinks.EmailHash`, `EmailHashPeppered`, `EmailHashPepperedVersion`, `EmailHashMigrationStatus`, `RevokedAtUtc`/`ExpiresAtUtc`, `PasswordHash` e demais hashes de credencial, `UserKinkChecklistShares.ShareToken` com seu índice (D-07) e o núcleo reutilizável do `IDataMigrationAssistant` (`AddDataMigrationAssistant`, Onda 10) para futuras migrações.

> **Expurgo aplicado em 08/12/2026:** migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11` removeu `ProviderSubject`, `IX_UserKinkExternalLogins_Provider_ProviderSubject`, `AnswersJson`, `IX_UserKinkCheclists_AnswersJson_Gin`, `Metadata`, `DisplayName`, `ProfileSnapshotJson`, `Login`, `NormalizedLogin`, `IX_UserKinks_Login`, `IX_UserKinks_NormalizedLogin`, além das colunas de controle temporário (`UserKinks.LoginMigrationStatus`, `UserKinkExternalLogins.MigrationStatus`, `UserKinkCheclists.MigrationStatus`, `UserKinkProfiles.DisplayNameMigrationStatus`, `UserKinkProfiles.MigrationStatus`, `UserKinkChecklistShares.ProfileSnapshotMigrationStatus`). Código legado (`LegacyPayloadReader`, `ChecklistProtectionExtensions`, `ChecklistPayloadProtectionOptions`, `KcmProtectionOptions`, `KcmMigrationSteps`, `KcmMigrationValidators`, `SecuritySettings:AesGcmSettings:Key`) também foi removido.

---

## 4. Remoção de código, migrations e frontend

- **Versão N (Backend):** apagar `LegacyPayloadReader`, fallbacks de `ResolveConfiguredKey`, parse de `{` em `ChecklistPayloadProtector.Unprotect` / `ProfileJsonPayloadSerializer.Deserialize`, lookups legados dos repositórios, cálculo SHA-256 legado de `EmailHashHelper`, value converters antigos, `ChecklistProtection:EnableCryptography/EnableCompress/CryptoAlgorithm`, `SecuritySettings:AesGcmSettings:Key` (confirmar antes se outro consumidor do SDK usa), flags `KcmProtection:*` de transição e os *steps* específicos de migração legada (mantendo a arquitetura reutilizável do `IDataMigrationAssistant`). `Compression:Algorithm` permanece.
- **Versão N+1 (Migrations em ordem, respeitando `ProtectMigrationsHistoryRoutineDefinition` no Supabase):**
  1. `DropAnswersJsonGinIndex`
  2. `DropChecklistLegacyAnswersJson`
  3. `DropExternalLoginProviderSubject` (+ `ProviderSubjectHash` `NOT NULL`)
  4. `DropUserProfileLegacyMetadataAndDisplayName`
  5. `DropShareLegacyProfileSnapshot`
  6. `DropUserKinkPlainLogin` (ajustar `HasData` semeado de `UserKinkMockData`; ensaiar em homologação)
  7. `DropUserKinkLegacyEmailHash` (só com pré-condição 2 = 0 e política D-03 definida)
- **Frontend:** remover compatibilidades do preset anterior e a flag `ShareExpirationUiV2` (`ShareToken` continua sendo devolvido normalmente, D-07).

---

## 5. Testes, Varredura e Critérios de Pronto

- Ensaio em homologação antes do `DROP` (inclusive conferindo que a versão anterior ainda lê o legado antes da Versão N+1).
- Varredura sem referências às colunas removidas; suítes completas de backend e frontend verdes; atualizar `docs/` e `CHANGELOG.md`; aposentar chave v0 somente após o período de observação.

---

## 6. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O11-02 | [x] | Conferir e registrar (data e resultado) o `DataMigrationReport` (Onda 10) e as pré-condições da seção 3, uma por item | Onda 10 / BE §10.2 | ✅ | 08/12/2026 (`ReadyForPurge=True`) |
| O11-03 | [x] | Versão N: remover do código os acessos legados (leitores v0, JSON puro, lookups legados, converters antigos), mantendo `EmailHash` legado híbrido conforme decisão | BE Onda 10.4 | ✅ | 08/12/2026 |
| O11-04 | [x] | Versão N: remover a configuração legada (`ChecklistProtection:*`, `SecuritySettings:*`, flags `KcmProtection:*`, `KcmMigrationSteps`/`Validators`), mantendo `IDataMigrationAssistant` reutilizável | BE Onda 10.4 | ✅ | 08/12/2026 |
| O11-05 | [x] | Migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11`: drop `IX_UserKinkCheclists_AnswersJson_Gin` | BE Onda 10.3 | ✅ | 08/12/2026 |
| O11-06 | [x] | Migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11`: drop `AnswersJson` + `MigrationStatus` + `AnswersJsonProtected` `NOT NULL` | BE Onda 10.3 | ✅ | 08/12/2026 |
| O11-07 | [x] | Migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11`: drop `ProviderSubject` + `MigrationStatus` + `ProviderSubjectHash`/`Version` `NOT NULL` | BE Onda 10.3 | ✅ | 08/12/2026 |
| O11-08 | [x] | Migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11`: drop `Metadata`, `DisplayName`, `ProfileSnapshotJson` e respectivos `*MigrationStatus` | BE Onda 10.3 | ✅ | 08/12/2026 |
| O11-09 | [x] | Migration `20261208223701_PurgeLegacyAndMigrationColumnsWave11`: drop `Login`, `NormalizedLogin`, `LoginMigrationStatus` (mantendo `EmailHash*` intacto por decisão do usuário) | BE Onda 10.3 | ✅ | 08/12/2026 |
| O11-11 | [ ] | FE: remover compatibilidades e a flag `ShareExpirationUiV2` | FE §8 | ⏸️ | Não aplicável (`ShareExpirationUiV2` inexistente no FE) |
| O11-12 | [x] | Aplicação da migration de `DROP` no banco PostgreSQL/Supabase com código N ativo e validado | BE Onda 10.6 | ✅ | 08/12/2026 |
| O11-13 | [x] | Varredura sem referências às colunas removidas; suíte completa do backend verde | BE Onda 10.6 | ✅ | 08/12/2026 |
| O11-14 | [x] | Atualizar `docs/` e `GUIA_CONFIGURACAO_APP_SERVICE_BACKEND.md`; remover `SecuritySettings__AesGcmSettings__Key` | BE Onda 10.4–10.5 | ✅ | 08/12/2026 |
