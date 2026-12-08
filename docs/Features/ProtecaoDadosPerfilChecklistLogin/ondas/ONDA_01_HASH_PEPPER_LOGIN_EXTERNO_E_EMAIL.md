# Onda 1 — Hash com pepper do login externo (`ProviderSubject`) e do e-mail (`EmailHash`)

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 0](./ONDA_00_PRE_REQUISITOS.md)  
**Migrations (só adicionam):** `AddExternalLoginProviderSubjectHash`, `AddUserKinkEmailHashPeppered`  
**Expurgo do legado:** [Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Parar de guardar o `sub` do Google/Microsoft em texto e trocar o `EmailHash` (SHA-256 sem sal) das contas de e-mail/senha por um **HMAC-SHA256 com pepper versionado**. Ambos usam o mesmo `IIdentifierHasher`, o mesmo pepper versionado e a mesma lógica de busca ("hash novo primeiro, legado depois"). (Riscos R-09 e R-10; decisão D-06.)

---

## 2. Escopo Backend

### 2.1 Fundação de chaves e `IdentifierHasher`
- `IVersionedKeyProvider` + `ConfigurationVersionedKeyProvider` (`KcmCrypto:Pepper` e `KcmCrypto:Kek`), com derivação **HKDF-SHA256** por finalidade (`external-login`, `email`, `login`, `kek-wrap`). A KEK nasce aqui e passa a ser usada na Onda 2.
- `IIdentifierHasher` / `IdentifierHasher` em `Domain/Security` (ao lado de `EmailHashHelper`):
  - `Compute(string purpose, string canonicalInput, int? pepperVersion = null)` → HMAC-SHA256 em hex (64 chars);
  - `Verify(string purpose, string canonicalInput, string expectedHex, int pepperVersion)` com `CryptographicOperations.FixedTimeEquals`.

### 2.2 Login externo (`ProviderSubject`)
- **Algoritmo:** `HMAC-SHA256(HKDF(pepper[v], "external-login"), "{provider}|{sub}")` (`provider` em minúsculas).
- **Entidade `UserKinkExternalLogin`:** novas propriedades `ProviderSubjectHash` (`string?`, 64), `ProviderSubjectHashVersion` (`short?`), `MigrationStatus` (`short`, default `0`); `ProviderSubject` passa a nullable.
- **`UserKinkExternalLoginConfiguration`:** `ProviderSubject.IsRequired(false)`; novo índice único filtrado `(Provider, ProviderSubjectHash) WHERE "ProviderSubjectHash" IS NOT NULL` (`IX_UserKinkExternalLogins_Provider_ProviderSubjectHash`). Índice atual `(Provider, ProviderSubject)` permanece até a Onda 10.
- **`UserKinkExternalLoginRepository.GetByProviderSubjectAsync`:**
  1. busca por `(Provider, ProviderSubjectHash)` com o pepper atual;
  2. tenta versões anteriores do pepper ainda ativas;
  3. fallback na coluna legada `ProviderSubject`.
- **`ExternalAuthenticationService`:**
  - `SignInLinkedAccountAsync`: quando veio do caminho legado, preenche `ProviderSubjectHash`/`Version` na coluna nova **sem alterar** `ProviderSubject` legado;
  - `CreateAccountAndSignInAsync`: contas novas gravam só o hash;
  - `LoginWithValidatedPrincipalAsync`: continua validando `principal.Subject` (vazio ou > 255) antes do hash.
- **`ExternalLoginAccountService`:** vincular (`LinkExternalLoginCommand`), desvincular (`UnlinkExternalLoginCommand`) e exclusão de conta com reautenticação externa comparam por hash com fallback legado.
- **Logs:** nunca registrar `principal.Subject`.
- **Job `ExternalLoginSubjectHashBackfill`:** lotes de 200, compare-and-swap, recalcula e confere antes de gravar `MigrationStatus = 1` (ou `2` se falhar).

### 2.3 Hash do e-mail com pepper (D-06)
- **Colunas novas em `UserKinks`:** `EmailHashPeppered varchar(64) NULL`, `EmailHashPepperedVersion smallint NULL`, `EmailHashMigrationStatus smallint NOT NULL DEFAULT 0`, índice único filtrado `IX_UserKinks_EmailHashPeppered` (`WHERE "EmailHashPeppered" IS NOT NULL`). Coluna legada `EmailHash` permanece intacta.
- **Algoritmo:** `HMAC-SHA256(HKDF(pepper[v], "email"), e-mail normalizado)` (hex 64 chars).
- **Busca (login por e-mail, ativação, recuperação, existência):** pepper atual → versões anteriores → SHA-256 legado em `EmailHash`.
- **Preenchimento preguiçoso:** quando encontrada pelo `EmailHash` legado (login por e-mail, ativação, recuperação), grava `EmailHashPeppered` + versão + `EmailHashMigrationStatus = 1`, **sem alterar** `EmailHash`.
- **Cadastro:** dual-write (grava `EmailHashPeppered` e `EmailHash` legado, `EmailHashMigrationStatus = 1`); checagem de unicidade verifica as duas formas antes do insert.
- **Contas dormentes:** ficam com `EmailHashMigrationStatus = 0` até definirmos a política D-03.

---

## 3. Escopo Frontend

Nenhum. O fluxo de login externo (`auth-external-section`, `AuthService.loginExternal`) continua enviando o `id_token` e recebendo a sessão.

---

## 4. Migrations (só adicionam)

1. `AddExternalLoginProviderSubjectHash`: `ProviderSubjectHash`, `ProviderSubjectHashVersion`, `MigrationStatus` e `IX_UserKinkExternalLogins_Provider_ProviderSubjectHash` em `UserKinkExternalLogins`.
2. `AddUserKinkEmailHashPeppered`: `EmailHashPeppered`, `EmailHashPepperedVersion`, `EmailHashMigrationStatus` e `IX_UserKinks_EmailHashPeppered` em `UserKinks`.

---

## 5. Migração de dados, Flags e Rollback

- **Flags:** `KcmProtection:ExternalLogin:Enabled`, `:Backfill:Enabled/BatchSize/IntervalMinutes`, `KcmProtection:EmailHash:Enabled`.
- **Acompanhamento:**
  ```sql
  SELECT count(*) FILTER (WHERE "ProviderSubject" IS NOT NULL AND "MigrationStatus" <> 1) AS sub_pendente,
         count(*) FILTER (WHERE "MigrationStatus" = 2) AS sub_falhou
  FROM kink_consent."UserKinkExternalLogins";

  SELECT count(*) FILTER (WHERE "EmailHash" IS NOT NULL AND "EmailHashMigrationStatus" <> 1) AS email_legado_pendente,
         count(*) FILTER (WHERE "EmailHashMigrationStatus" = 2) AS email_falhou
  FROM kink_consent."UserKinks";
  ```
- **Rollback:** desligar as flags; o código volta a ler e gravar as colunas legadas intactas (`ProviderSubject`, `EmailHash`).

---

## 6. Testes e Critérios de Pronto

- **Testes:** `IdentifierHasher`, repositório (hash + fallback + unicidade), serviço (vínculo legado, conta nova, vincular/desvincular/excluir, e-mail dual-write + preenchimento preguiçoso), backfill idempotente/CAS, logs sem `sub`; atualizar `ExternalAuthApiIntegrationTests`, `ExternalAuthenticationServicesTests` e `DependencyInjectionGraphTests`.
- **Pronto quando:** logins Google/Microsoft e por e-mail funcionam para contas antigas e novas; `sub_pendente = 0`, `sub_falhou = 0`, `email_falhou = 0`; `email_legado_pendente` medido; nenhum `sub` ou e-mail em log; colunas legadas intactas.

---

## 7. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O1-01 | [ ] | Criar `IVersionedKeyProvider` + `ConfigurationVersionedKeyProvider` (seção `KcmCrypto`: Pepper e Kek) com validação no startup; wrap/unwrap da DEK atrás da interface, pronto para um provedor Azure Key Vault futuro (BE §2.5) | BE §2.1, §2.5, Onda 1 | ⬜ | |
| O1-02 | [ ] | Criar `IdentifierHasher` (HMAC-SHA256 + HKDF por finalidade, `FixedTimeEquals`) | BE §2.2 | ⬜ | |
| O1-03 | [ ] | Migration `AddExternalLoginProviderSubjectHash` (colunas novas, índice único filtrado, `MigrationStatus`) | BE Onda 1.3 | ⬜ | |
| O1-04 | [ ] | `UserKinkExternalLoginConfiguration` e entidade `UserKinkExternalLogin` atualizadas | BE Onda 1.1 | ⬜ | |
| O1-05 | [ ] | `GetByProviderSubjectAsync`: hash primeiro, versões anteriores do pepper, depois legado | BE Onda 1.1 | ⬜ | |
| O1-06 | [ ] | `ExternalAuthenticationService`: preencher o hash novo no login legado **sem alterar** a coluna legada; contas novas só com hash | BE Onda 1.1 | ⬜ | |
| O1-07 | [ ] | `ExternalLoginAccountService`: vincular, desvincular e excluir conta com reautenticação externa por hash | BE Onda 1.1 | ⬜ | |
| O1-08 | [ ] | Job `ExternalLoginSubjectHashBackfill` (lotes, compare-and-swap, verificação) | BE Onda 1.1 | ⬜ | |
| O1-09 | [ ] | Conferir `sub_pendente = 0` e `sub_falhou = 0` (coluna legada `ProviderSubject` intacta) | BE Onda 1.4 | ⬜ | |
| O1-12 | [ ] | Migration `AddUserKinkEmailHashPeppered` (`EmailHashPeppered`, versão, `EmailHashMigrationStatus`, índice único filtrado) | BE Onda 1.3 | ⬜ | |
| O1-13 | [ ] | Busca por e-mail: hash com pepper primeiro (versão atual e anteriores), depois SHA-256 legado em `EmailHash` | BE Onda 1.1.1 | ⬜ | |
| O1-14 | [ ] | Preenchimento preguiçoso de `EmailHashPeppered` no login por e-mail, ativação e recuperação (sem alterar `EmailHash`) | BE Onda 1.1.1 | ⬜ | |
| O1-15 | [ ] | Cadastro grava as duas formas (dual-write); unicidade no cadastro considera as duas | BE Onda 1.1.1 | ⬜ | |
| O1-16 | [ ] | Acompanhar `email_legado_pendente` (contas dormentes) e definir a política D-03 | BE Onda 1.4, §1.2 | ⬜ | |
| O1-11 | [ ] | Testes: hasher, repositório, serviço, backfill, logs sem `sub`; atualizar `ExternalAuthApiIntegrationTests`, `ExternalAuthenticationServicesTests`, `DependencyInjectionGraphTests` | BE Onda 1.6 | ⬜ | |
