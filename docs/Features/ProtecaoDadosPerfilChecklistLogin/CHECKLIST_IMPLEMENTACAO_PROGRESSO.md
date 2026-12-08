# Checklist de Implementação e Progresso — Proteção de Dados do Perfil, Checklist e Login

**Referências:**
- `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (riscos R-xx);
- `PLANO_IMPLEMENTACAO_BACKEND.md` (seções §);
- `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE-x);
- `PROPOSTA_SEGURANCA_LGPD_EMAIL.md` (proposta original).

**Legenda de status:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado  
**Atualizado em:** 08/12/2026

---

## Fase 0 — Pré-requisitos

| ID | Item | Ref. | Status |
|---|---|---|---|
| F0-01 | - [ ] Backup completo do banco (Supabase PITR + `pg_dump` cifrado fora do servidor) e teste de restauração | BE §0 | ⬜ |
| F0-02 | - [ ] Guardar a chave atual (`SecuritySettings:AesGcmSettings:Key`) em cofre como **v0 legado** | BE §0, R-12 | ⬜ |
| F0-03 | - [ ] SEC-01: zerar segredos em `appsettings.Development.json`; usar user-secrets/App Settings; rotacionar o que esteve no Git | R-12 | ⬜ |
| F0-04 | - [ ] Rodar o inventário de formato (`{` vs `"`) em `UserKinkCheclists` e `UserKinkProfiles` | BE §0 | ⬜ |
| F0-05 | - [ ] Congelar as flags `ChecklistProtection:*` e `Compression:Algorithm` até o fim da Fase 2 | R-04 | ⬜ |

## Fase 1 — Envelope encryption (Melhoria 1)

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-1.1 | - [ ] Criar `IKeyEncryptionKeyProvider` + `ConfigurationKeyEncryptionKeyProvider` (`DataProtectionKeys:Kek:*`), com validação no startup | BE §1.3, §3 | ⬜ |
| BE-1.2 | - [ ] Criar `EnvelopePayloadCipher` (AES-256-GCM, nonce 12, tag 16, formato `KCM1:`) e `PayloadContext` (AAD) | BE §1.1–1.2 | ⬜ |
| BE-1.3 | - [ ] Extrair `LegacyPayloadReader` do `ChecklistPayloadProtector.Unprotect` (v0 via `ICryptoService` + JSON puro) | BE §1.3 | ⬜ |
| BE-1.4 | - [ ] Evoluir `ChecklistPayloadProtector` (dual-read; escrita `KCM1` atrás da flag `DataProtectionKeys:WriteEnvelope`) | BE §1.4–1.5 | ⬜ |
| BE-1.5 | - [ ] Ajustar `UserKinkChecklistService` para passar `PayloadContext` em Protect/Unprotect | BE §1.4 | ⬜ |
| BE-1.6 | - [ ] Perfil: tirar a cifragem do value converter; cifrar `Metadata` + `DisplayName` em `UserKinkProfileService`/repositório (decidir a abordagem) | BE §1.3, R-01, R-17 | ⬜ |
| BE-1.7 | - [ ] Cifrar `ProfileSnapshotJson` de `UserKinkChecklistShare` | R-02 | ⬜ |
| BE-1.8 | - [ ] Migration `AddPayloadEnvelopeColumns` (`PayloadFormat`, `KekVersion`, `LegacyPayload`) | BE §4.1 | ⬜ |
| BE-1.9 | - [ ] Rejeitar JSON puro na escrita | R-05 | ⬜ |

## Fase 2 — Migração da chave única (sem perda)

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-2.1 | - [ ] `PayloadReencryptionBackgroundService` (lotes, idempotente, retomável, verificação antes do commit, concorrência via `Version`) | BE §1.5 | ⬜ |
| BE-2.2 | - [ ] Copiar o valor antigo para `LegacyPayload` antes de trocar | BE §1.5 | ⬜ |
| BE-2.3 | - [ ] Ligar `WriteEnvelope` em produção (re-cifragem preguiçosa) | BE §1.5 | ⬜ |
| BE-2.4 | - [ ] Queries de verificação = 0 nas três tabelas; amostra de leitura OK | BE §1.5 | ⬜ |
| BE-2.5 | - [ ] Script de rollback a partir de `LegacyPayload` testado em homologação | BE §1.5 | ⬜ |

## Fase 3 — Hash do `sub` Google/Microsoft (Melhoria 2)

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-3.1 | - [ ] `IdentifierHasher` (HMAC-SHA256, pepper versionado `DataHashing:*`, provider no input, `FixedTimeEquals`) | BE §2.1 | ⬜ |
| BE-3.2 | - [ ] Migration `AddExternalLoginSubjectHash` (coluna + versão, `ProviderSubject` nullable, índice único filtrado `(Provider, ProviderSubjectHash)`) | BE §2.2 | ⬜ |
| BE-3.3 | - [ ] `UserKinkExternalLoginRepository.GetByProviderSubjectAsync`: hash primeiro, depois legado | BE §2.3 | ⬜ |
| BE-3.4 | - [ ] `ExternalAuthenticationService.SignInLinkedAccountAsync`: preencher o hash e limpar `ProviderSubject` | BE §2.3 | ⬜ |
| BE-3.5 | - [ ] Contas e vínculos novos só com hash (`CreateAccountAndSignInAsync`, `ExternalLoginAccountService`) | BE §2.3 | ⬜ |
| BE-3.6 | - [ ] Unlink e exclusão de conta com reautenticação externa comparando por hash | BE §2.3 | ⬜ |
| BE-3.7 | - [ ] Backfill opcional `ExternalLoginSubjectHashBackfill` | BE §2.4 | ⬜ |
| BE-3.8 | - [ ] Query `ProviderSubject IS NOT NULL` = 0 | BE §2.4 | ⬜ |

## Fase 4 — Snapshots, tokens, revogação, expiração, rate limit

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-4.1 | - [ ] Entidade/tabela `UserKinkChecklistSnapshot` + FK nullable em `UserKinkChecklistShare` | BE §4, §5 | ⬜ |
| BE-4.2 | - [ ] `GenerateShareTokenAsync` cria o snapshot cifrado; leitura pública usa o snapshot (com fallback ao vivo para links legados) | BE §5 | ⬜ |
| BE-4.3 | - [ ] Backfill de snapshots para shares ativas | BE §5 | ⬜ |
| BE-4.4 | - [ ] Imutabilidade (sem update no repositório, interceptor de `SaveChanges`, trigger opcional) | BE §5 | ⬜ |
| BE-4.5 | - [ ] `ShareTokenHash` (HMAC) + backfill dos Guids + lookup por hash; rota aceita Guid e base64url | BE §6, R-06 | ⬜ |
| BE-4.6 | - [ ] Tokens novos com 256 bits em base64url; token devolvido só na criação | BE §6 | ⬜ |
| BE-4.7 | - [ ] Chave de cache por hash em `SharedChecklistCacheService` | R-13 | ⬜ |
| BE-4.8 | - [ ] Soft revoke (`RevokedAtUtc`) + shred do snapshot + job de retenção | BE §7, R-08 | ⬜ |
| BE-4.9 | - [ ] Expor `ExpiresAtUtc` nos validators/DTOs (SEC-07) | BE §7 | ⬜ |
| BE-4.10 | - [ ] Políticas `auth` e `shared-public` + `ForwardedHeaders` (SEC-02/05) | R-11 | ⬜ |
| BE-4.11 | - [ ] Cabeçalhos `no-store`, `no-referrer`, `X-Robots-Tag` na rota pública (SEC-03) | BE §7 | ⬜ |
| BE-4.12 | - [ ] Redação de dados sensíveis no Serilog; `EnableSensitiveDataLogging` desligado | BE §7 | ⬜ |
| FE-1 | - [ ] UI de snapshot, validade, lista de links e revogação; link exibido só uma vez | FE-1 | ⬜ |
| FE-2 | - [ ] Página pública: `noindex`, `no-referrer`, mensagem única de 404, `replaceState` | FE-2 | ⬜ |
| FE-5 | - [ ] Modelos TS e serviços (`listShares`, `revokeShare`, `updateShare`) + i18n | FE-5 | ⬜ |

## Fase 5 — LGPD e complementos

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-5.1 | - [ ] `EmailHmac` (HMAC do e-mail, preenchido quando o e-mail é informado) | BE §2.5, R-10 | ⬜ |
| BE-5.2 | - [ ] Consentimento versionado (`ConsentVersion`/`ConsentAcceptedAtUtc` ou `UserKinkConsents`) | BE §8 | ⬜ |
| BE-5.3 | - [ ] Endpoint de exportação `GET /api/v1/account/export` | BE §8 | ⬜ |
| BE-5.4 | - [ ] Migration `DropAnswersJsonGinIndex` | R-14 | ⬜ |
| BE-5.5 | - [ ] Exclusão de conta cobre snapshots + crypto-shredding | BE §5, §8 | ⬜ |
| FE-3 | - [ ] Chave de rascunho não extraível em IndexedDB + migração da chave antiga; revisar a persistência do refresh token | FE-3, R-15 | ⬜ |
| FE-4 | - [ ] Consentimento no cadastro e no 1º login externo; textos do perfil; Exportar/Excluir; `privacy-page` | FE-4 | ⬜ |
| LG-1 | - [ ] RIPD elaborado | BE §8 | ⬜ |
| LG-2 | - [ ] Encarregado e canal publicados; plano de incidentes | BE §8 | ⬜ |
| LG-3 | - [ ] Política de retenção documentada (links, logs, backups, IPs) | BE §8, R-16 | ⬜ |
| LG-4 | - [ ] Revisão jurídica (não é aconselhamento jurídico) | BE §8 | ⬜ |

## Fase 6 — Limpeza destrutiva (só após verificação + backup)

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-6.1 | - [ ] Backup novo antes da limpeza | BE §4.1 | ⬜ |
| BE-6.2 | - [ ] Migration `DropExternalLoginProviderSubject` | BE §2.4 | ⬜ |
| BE-6.3 | - [ ] Confirmar que `UserKinkChecklistRepository.GetByShareTokenAsync` não é mais usado | BE §4.1 | ⬜ |
| BE-6.4 | - [ ] Migration `DropPlainShareTokenAndLegacyPayload` (inclui as colunas legadas de share em `UserKinkCheclists`) | BE §4.1 | ⬜ |
| BE-6.5 | - [ ] Desligar a leitura v0 (manter a chave v0 guardada pelo prazo dos backups) | BE §1.5 | ⬜ |

## Fase 7 — KMS e rotação

| ID | Item | Ref. | Status |
|---|---|---|---|
| BE-7.1 | - [ ] `AzureKeyVaultKeyEncryptionKeyProvider` (wrap/unwrap) | BE §3 | ⬜ |
| BE-7.2 | - [ ] Job de rewrap de DEKs + 1ª rotação de KEK em produção | BE §3 | ⬜ |
| BE-7.3 | - [ ] Procedimento de escrow e recuperação testado | BE §3 | ⬜ |

## Testes

| ID | Item | Status |
|---|---|---|
| T-01 | - [ ] Round-trip `KCM1`; adulteração (ciphertext/tag/nonce/wrappedDek) falha; AAD trocada falha | ⬜ |
| T-02 | - [ ] Dual-read: JSON puro, v0 (SDK) e `KCM1` | ⬜ |
| T-03 | - [ ] KEK desconhecida → erro controlado; rewrap não altera o ciphertext | ⬜ |
| T-04 | - [ ] Job: idempotente, retomável, divergência não sobrescreve, concorrência via `Version` | ⬜ |
| T-05 | - [ ] `IdentifierHasher`: provider no input, versões de pepper, `FixedTimeEquals` | ⬜ |
| T-06 | - [ ] Login externo legado → hash preenchido e `ProviderSubject` nulo; índice único impede duplicata | ⬜ |
| T-07 | - [ ] Links Guid antigos funcionam após o backfill; base64url novo funciona | ⬜ |
| T-08 | - [ ] Editar o checklist não altera o snapshot; update de snapshot é rejeitado | ⬜ |
| T-09 | - [ ] Revogado/expirado/inexistente → 404 idêntico | ⬜ |
| T-10 | - [ ] 429 + `Retry-After` em `auth` e `shared-public` | ⬜ |
| T-11 | - [ ] Cabeçalhos `no-store`/`noindex`/`no-referrer` na rota pública | ⬜ |
| T-12 | - [ ] Logs sem token, `sub`, e-mail ou payloads | ⬜ |
| T-13 | - [ ] Restaurar backup e ler com a chave v0 | ⬜ |
| T-14 | - [ ] Frontend: Jest de FE-1 a FE-4 | ⬜ |
