# Onda 4 — Nome do perfil e dados de login cifrados

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 1](./ONDA_01_HASH_PEPPER_LOGIN_EXTERNO_E_EMAIL.md) (pepper), [Onda 2](./ONDA_02_CRIPTOGRAFIA_CHECKLIST.md) e [Onda 3](./ONDA_03_CRIPTOGRAFIA_PERFIL.md) (envelope)  
**Migration (só adiciona):** `AddAccountProtectionColumns`  
**Expurgo do legado:** [Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Cifrar **em repouso** o apelido de login (`UserKink.Login` / `NormalizedLogin`) e o nome de exibição do perfil (`UserKinkProfile.DisplayName`) (decisão D-05). Para exibir, o backend decifra e devolve normalmente via HTTPS, sem criptografia no frontend. Login, unicidade e recuperação continuam funcionando via **índice cego** (`LoginBlindIndex`, HMAC com pepper).

*(Nota: o e-mail já é tratado com pepper na Onda 1; `PasswordHash`, `TemporaryPasswordHash`, `ActivationTokenHash` e `TokenHash` ficam como estão; `CreatedByIp` fica na Onda 9.)*

---

## 2. Escopo Backend

- **`UserKink`:** novas propriedades `PayloadId` (`Guid`), `LoginProtected`, `LoginBlindIndex`, `LoginBlindIndexVersion`, `ProtectionFormat`, `KekVersion`, `LoginMigrationStatus`.
- **`UserKinkRepository`:** buscas/existência/`IsActive` por login tentam `LoginBlindIndex` primeiro (versão atual e anteriores do pepper) e depois `NormalizedLogin` (legado). Buscas por e-mail seguem a Onda 1.
- **`AuthenticationService`, `ExternalAuthenticationService` (login gerado) e `ExternalLoginAccountService` (troca de login):** gravam/recalculam `LoginProtected` + `LoginBlindIndex`.
- **Pontos que carregam o apelido/nome:**
  - `JwtTokenService`: `claim login` vem do valor decifrado;
  - `SharedChecklistCacheEntry.OwnerLogin`: preenchido com o valor decifrado;
  - `ResolvePublicOwnerNameAsync` e `SharedProfileSnapshot.FromProfile`: usam `DisplayNameProtected` decifrado (ou fallback do `Login` decifrado);
  - `AccountEmailDispatchService`: usa o `Login` decifrado nos e-mails de ativação e recuperação.
- **Job `AccountProtectionBackfillJob` (novo):** preenche `LoginProtected` + `LoginBlindIndex` em `UserKinks` e `DisplayNameProtected` em `UserKinkProfiles`, decifrando e comparando com o legado antes de marcar `MigrationStatus = 1`.
- **Dados semeados (`UserKinkMockData` / `HasData`):** o backfill atualiza as linhas semeadas (`admin`, `user.kink`); **não** alterar `HasData` antes da Onda 10.

---

## 3. Escopo Frontend

Nenhum (o servidor devolve apelido e nome do perfil já decifrados via HTTPS).

---

## 4. Migration (só adiciona) — `AddAccountProtectionColumns`

- **`UserKinks`:** `PayloadId uuid NOT NULL DEFAULT gen_random_uuid()`, `LoginProtected text NULL`, `LoginBlindIndex varchar(64) NULL`, `LoginBlindIndexVersion smallint NULL`, `ProtectionFormat smallint NOT NULL DEFAULT 0`, `KekVersion smallint NULL`, `LoginMigrationStatus smallint NOT NULL DEFAULT 0`, índice único filtrado `IX_UserKinks_LoginBlindIndex` (`WHERE "LoginBlindIndex" IS NOT NULL`).
- **`UserKinkProfiles`:** `DisplayNameProtected text NULL`, `DisplayNameMigrationStatus smallint NOT NULL DEFAULT 0`.
- Índices legados (`IX_UserKinks_Login`, `IX_UserKinks_NormalizedLogin`, `IX_UserKinks_EmailHash`) permanecem até a Onda 10.

---

## 5. Migração de dados, Flags e Rollback

1. Deploy com `KcmProtection:Account:LoginBlindIndex = true` e `EncryptDisplayName = true` (dual-write mantendo as colunas legadas).
2. Rodar `AccountProtectionBackfillJob` e acompanhar:
   ```sql
   SELECT "LoginMigrationStatus", count(*) FROM kink_consent."UserKinks" GROUP BY 1;
   SELECT "DisplayNameMigrationStatus", count(*) FROM kink_consent."UserKinkProfiles" GROUP BY 1;
   ```
- **Rollback:** desligar as flags; o código volta a ler `Login`, `NormalizedLogin` e `DisplayName` intactos. Testar rollback em homologação.

---

## 6. Testes e Critérios de Pronto

- **Testes:** login por apelido (legado e novo), login por e-mail, unicidade, caixa alta/baixa, JWT `claim login`, e-mails, `Owner` público, troca de login, backfill idempotente; atualizar `AuthenticationServiceTests`, `UserKinkRepositoryTests`, `AuthApiIntegrationTests`, `AuthControllerTests`.
- **Pronto quando:** `LoginMigrationStatus = 1` e `DisplayNameMigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); login/ativação/recuperação funcionando; colunas legadas intactas.

---

## 7. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O4-01 | [ ] | Migration `AddAccountProtectionColumns` (`PayloadId`, `LoginProtected`, `LoginBlindIndex`, versões, `DisplayNameProtected`, índice único filtrado) | BE Onda 4.4 | ⬜ | |
| O4-02 | [ ] | `UserKink`: gravar `LoginProtected` + `LoginBlindIndex` (colunas novas; o e-mail é da Onda 1) | BE Onda 4.2 | ⬜ | |
| O4-03 | [ ] | `UserKinkRepository`: buscas por índice cego primeiro e legado depois (login, existência, `IsActive`); buscas por e-mail seguem a Onda 1 | BE Onda 4.2 | ⬜ | |
| O4-05 | [ ] | `AuthenticationService`, `ExternalAuthenticationService` (login gerado), `ExternalLoginAccountService` (troca de login) e `JwtTokenService` (`claim login`) | BE Onda 4.2 | ⬜ | |
| O4-06 | [ ] | `DisplayNameProtected` em `UserKinkProfileService` e uso no `Owner` público e no `SharedProfileSnapshot` | BE Onda 4.2 | ⬜ | |
| O4-07 | [ ] | `AccountProtectionBackfillJob` (login e `DisplayName`) | BE Onda 4.2 | ⬜ | |
| O4-08 | [ ] | Dual-write; conferir `LoginMigrationStatus` e `DisplayNameMigrationStatus` (pendentes e falhas = 0) | BE Onda 4.5 | ⬜ | |
| O4-09 | [ ] | Verificação por linha do job (decifra e compara com o legado); colunas legadas intactas até a Onda 10 | BE Onda 4.5 | ⬜ | |
| O4-11 | [ ] | Rollback por flag testado em homologação (leitura das colunas legadas intactas) | BE Onda 4.6 | ⬜ | |
| O4-14 | [ ] | Backend decifra `Login`/`DisplayName` para exibir; revisar os pontos que carregam o apelido (claim `login` do JWT, sessão em `localStorage`, `OwnerLogin` do cache, `Owner` público, e-mails) | BE Onda 4.1 | ⬜ | |
| O4-12 | [ ] | Testes (login por apelido e por e-mail, unicidade, JWT, e-mails, troca de login, backfill); atualizar `AuthenticationServiceTests`, `UserKinkRepositoryTests`, `AuthApiIntegrationTests`, `AuthControllerTests` | BE Onda 4.7 | ⬜ | |
