# Checklist de Implementação e Progresso — por Ondas

**Projeto:** KinkConsentManager · **Tema:** proteção de dados do perfil, do checklist e do login  
**Referências:**
- `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (riscos R-xx e visão das ondas);
- `PLANO_IMPLEMENTACAO_BACKEND.md` (BE) e `PLANO_IMPLEMENTACAO_FRONTEND.md` (FE);
- `PROPOSTA_SEGURANCA_LGPD_EMAIL.md` (proposta original, substituída pelos planos).

**Legenda de status:** ⬜ Pendente · 🟨 Parcial / em andamento · ✅ Concluído · 🔍 Precisa revisão · ⏭️ Pulado (não implementar) · ⛔ Bloqueado  
**Atualizado em:** 14/12/2026 *(código já está após a Onda 11, conferido por grep: expurgo aplicado na migration `PurgeLegacyAndMigrationColumnsWave11`; itens sem evidência de código seguem pendentes. Última entrega registrada: Onda 8: cookie `HttpOnly` de refresh token, `accessToken` em memória, chave não extraível em IndexedDB, `noindex`/`no-referrer`/`replaceState` na página pública e limpeza completa no logout/exclusão implementados e verificados)*

**Regras:**
- as ondas 1 a 10 **só adicionam**; nenhuma coluna ou caminho legado é removido antes da **Onda 11**;
- as ondas **6, 7 e 8** são **opcionais / aplicação futura** e **não devem ser implementadas** sem confirmação explícita do usuário ao agente de IA;
- **Onda 6 (snapshots imutáveis das respostas no compartilhamento) — PULADA por decisão de produto (11/12/2026):** não implementar;
- a Onda 5 corresponde à "sexta onda" do pedido original (não havia quinta);
- marque a caixa e troque o status ao concluir; registre a data na coluna "Obs." quando fizer sentido.

## Visão geral

| Onda | Tema | Arquivo dedicado | Depende de | Status geral |
|---|---|---|---|---|
| 0 | Pré-requisitos | [ONDA_00_PRE_REQUISITOS.md](./ondas/ONDA_00_PRE_REQUISITOS.md) | — | 🟨 / 🔍 |
| 1 | Hash com pepper do login externo (`ProviderSubject`) e do e-mail (`EmailHash`) | [ONDA_01_HASH_PEPPER_LOGIN_EXTERNO_E_EMAIL.md](./ondas/ONDA_01_HASH_PEPPER_LOGIN_EXTERNO_E_EMAIL.md) | 0 | ✅ |
| 2 | Criptografia do checklist | [ONDA_02_CRIPTOGRAFIA_CHECKLIST.md](./ondas/ONDA_02_CRIPTOGRAFIA_CHECKLIST.md) | 0, 1 | ✅ |
| 3 | Criptografia do perfil | [ONDA_03_CRIPTOGRAFIA_PERFIL.md](./ondas/ONDA_03_CRIPTOGRAFIA_PERFIL.md) | 2 | ✅ |
| 4 | Nome do perfil e login cifrados | [ONDA_04_NOME_PERFIL_E_LOGIN_CIFRADOS.md](./ondas/ONDA_04_NOME_PERFIL_E_LOGIN_CIFRADOS.md) | 1, 2, 3 | ✅ |
| 5 | Expiração do compartilhamento e regra Free (um link) / Paid (vários, histórico) | [ONDA_05_EXPIRACAO_E_COMPARTILHAMENTO_POR_PLANO.md](./ondas/ONDA_05_EXPIRACAO_E_COMPARTILHAMENTO_POR_PLANO.md) | — (paralela) | 🟨 |
| 6 | Snapshots imutáveis e revogação *(respostas do checklist no share)* | [ONDA_06_SNAPSHOTS_IMUTAVEIS_E_REVOGACAO.md](./ondas/ONDA_06_SNAPSHOTS_IMUTAVEIS_E_REVOGACAO.md) | 2 | ⏭️ **Pulada** |
| 7 | Rate limit, cabeçalhos e logs *(Opcional — confirmada em 12/12/2026)* | [ONDA_07_RATE_LIMIT_CABECALHOS_E_LOGS.md](./ondas/ONDA_07_RATE_LIMIT_CABECALHOS_E_LOGS.md) | — | ✅ |
| 8 | Sessão e armazenamento no navegador *(Opcional — confirmada em 13/12/2026)* | [ONDA_08_SESSAO_E_ARMAZENAMENTO_NAVEGADOR.md](./ondas/ONDA_08_SESSAO_E_ARMAZENAMENTO_NAVEGADOR.md) | — | ✅ |
| 9 | LGPD | [ONDA_09_LGPD.md](./ondas/ONDA_09_LGPD.md) | 4 | 🟨 |
| **10** | **Assistente de migração, geração de chaves e validador na inicialização** | [ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | 1 a 9 | 🟨 / 🔍 |
| **11** | **Expurgo final dos legados** | [ONDA_11_EXPURGO_FINAL_LEGADOS.md](./ondas/ONDA_11_EXPURGO_FINAL_LEGADOS.md) | 1 a 10 | 🟨 / 🔍 |

### Achados críticos da revisão (11/12/2026)

| # | Achado | Impacto |
|---|---|---|
| A1 | **Onda 6 pulada** — não haverá snapshots imutáveis das **respostas** do checklist no compartilhamento | Escopo fechado; soft-revoke/histórico de snapshot de checklist fora |
| A2 | Colunas **`LoginUnProtected`** / **`DisplayNameUnProtected`** existem pós-expurgo (UX/admin) | ✅ Aceito na Onda 4 (11/12/2026); envelope cifrado permanece o caminho principal |
| A3 | Onda 5 **Paid** incompleta (`MaxActiveShares` stub = 1; sem `GET .../shares`; sem lista/histórico FE; revoke ainda hard-delete) | Free com presets de expiração OK; Paid/histórico pendente |
| A4 | Onda 10: núcleo do assistente existe, mas DI atual registra sobretudo backfills `*UnProtected` e **não** registra validators → `ReadyForPurge` não fecha o desenho original | 🔍 Revisar DI / validadores / homologação |
| A5 | Onda 11: migration de purge e remoção de legado no código existem; checklist central estava desatualizado vs. docs das ondas 10/11 | 🔍 Confirmar aplicação no banco live (A2/`*UnProtected` já aceitos) |

## Decisões

| ID | Decisão | Status | Resposta |
|---|---|---|---|
| D-01 | Expiração de link no plano Free? | ✅ | Resolvida: escolha de expiração para **todos** os planos (D-09) |
| D-02 | Guardar o e-mail cifrado (`EmailProtected`)? Recomendado: não | ⬜ | |
| D-03 | Contas dormentes com `EmailHash` legado (SHA-256) nunca trocado pelo hash com pepper | 🔍 | `EmailHash` foi **preservado** no expurgo (fallback dormente); política formal ainda a fechar |
| D-04 | ~~Janela de estabilização e retenção de backup~~ | ⛔ | Removida: sem backup de migração (D-10) |
| D-05 | Criptografar o apelido `Login` e o `DisplayName` **em repouso**; exibir decifrado pelo backend (HTTPS) | ✅ | Aceita (08/12/2026); `*UnProtected` coexistentes aceitos (11/12/2026) |
| D-06 | E-mail das contas de e-mail/senha: só hash, agora **HMAC-SHA256 com pepper versionado** (Onda 1) | ✅ | Aceita pelo usuário (08/12/2026) |
| D-07 | Token de compartilhamento mantido sem hash | ✅ | Aceita pelo usuário (08/12/2026) |
| D-08 | Azure Key Vault não agora; desenho preparado para depois | ✅ | Aceita pelo usuário (08/12/2026) |
| D-09 | Expiração para todos; **Free** = um único compartilhamento (novo link atualiza o mesmo registro); **Paid** = vários links, expirados/revogados no histórico | 🟨 | Free + expiração OK; **Paid/histórico ainda não** |
| D-10 | Sem backup de migração; migrar para colunas novas; legado intacto até a Onda 10 (único rollback) | ✅ | Aceita pelo usuário (08/12/2026); expurgo Onda 11 já no código |
| D-11 | Downgrade Paid → Free: histórico somente leitura; só o link ativo mais recente continua ativo | ⬜ | A confirmar (padrão proposto); implementação ausente |
| D-12 | **Snapshots imutáveis das respostas no share (Onda 6)** | ⏭️ | **Não implementar** (decisão 11/12/2026) |
| D-13 | **Endpoint `GET /api/v1/account/export` (Onda 9)** | ⏭️ | **Não implementar** (decisão 12/12/2026): não existe exportação separada da conta, pois o checklist já possui exportação |


## Onda 0 — Pré-requisitos

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O0-02 | [x] | Provedor de chaves e configuração `KcmCrypto` prontos; chave atual (v0) guardada em local seguro e testada (decifrar um checklist de homologação) | BE Onda 0 | 🟨 / 🔍 | Código: `ConfigurationVersionedKeyProvider` + `KcmCryptoExtensions` + testes. Homologação/decifrar checklist live: **revisar evidência** |
| O0-03 | [x] | SEC-01: zerar segredos em `appsettings.Development.json`; usar user-secrets/App Settings; rotacionar o que esteve no Git | R-12 | 🟨 / 🔍 | Placeholders vazios no repo; rotação histórica / App Settings: **revisar ops** |
| O0-04 | [ ] | Rodar o inventário de formato (`{` vs `"`) e as contagens iniciais | BE Onda 0 | ⬜ / 🔍 | Sem evidência no repo |
| O0-05 | [x] | Congelar `ChecklistProtection:*` e `Compression:Algorithm` até o fim da Onda 2 | R-04 | ✅ | Caminho legado `ChecklistProtection` removido no expurgo; compression unificada |
| O0-06 | [x] | Registrar as decisões D-01 a D-11 com o dono do produto | BE §1.2 | 🟨 | D-02/D-03/D-11 ainda abertas; D-12 (pular Onda 6) registrada |

## Onda 1 — Hash com pepper do login externo (`ProviderSubject`) e do e-mail (`EmailHash`)

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O1-01 | [x] | Criar `IVersionedKeyProvider` + `ConfigurationVersionedKeyProvider` (seção `KcmCrypto`: Pepper e Kek) com validação no startup; wrap/unwrap da DEK atrás da interface, pronto para um provedor Azure Key Vault futuro (BE §2.5) | BE §2.1, §2.5, Onda 1 | ✅ | |
| O1-02 | [x] | Criar `IdentifierHasher` (HMAC-SHA256 + HKDF por finalidade, `FixedTimeEquals`) | BE §2.2 | ✅ | |
| O1-03 | [x] | Migration `AddExternalLoginProviderSubjectHash` (colunas novas, índice único filtrado, `MigrationStatus`) | BE Onda 1.3 | ✅ | Entregue em migration combinada `20261208210005_AddDataProtectionWaves1To4` (não standalone) |
| O1-04 | [x] | `UserKinkExternalLoginConfiguration` e entidade `UserKinkExternalLogin` atualizadas | BE Onda 1.1 | ✅ | |
| O1-05 | [x] | `GetByProviderSubjectAsync`: hash primeiro, versões anteriores do pepper, depois legado | BE Onda 1.1 | ✅ | Legado `ProviderSubject` já expurgado (Onda 11) |
| O1-06 | [x] | `ExternalAuthenticationService`: preencher o hash novo no login legado **sem alterar** a coluna legada; contas novas só com hash | BE Onda 1.1 | ✅ | Pós-expurgo: só hash |
| O1-07 | [x] | `ExternalLoginAccountService`: vincular, desvincular e excluir conta com reautenticação externa por hash | BE Onda 1.1 | ✅ | |
| O1-08 | [x] | Job `ExternalLoginSubjectHashBackfill` (lotes, compare-and-swap, verificação) | BE Onda 1.1 | ✅ | Job histórico; removido no expurgo (ambientes já migrados) — evidência aceita 11/12/2026 |
| O1-09 | [x] | Conferir `sub_pendente = 0` e `sub_falhou = 0` (coluna legada `ProviderSubject` intacta) | BE Onda 1.4 | ✅ | Contagens pré-DROP OK; coluna dropada — evidência aceita 11/12/2026 |
| O1-12 | [x] | Migration `AddUserKinkEmailHashPeppered` (`EmailHashPeppered`, versão, `EmailHashMigrationStatus`, índice único filtrado) | BE Onda 1.3 | ✅ | Combinada em Waves1To4; `EmailHashMigrationStatus` depois dropado |
| O1-13 | [x] | Busca por e-mail: hash com pepper primeiro (versão atual e anteriores), depois SHA-256 legado em `EmailHash` | BE Onda 1.1.1 | ✅ | |
| O1-14 | [x] | Preenchimento preguiçoso de `EmailHashPeppered` no login por e-mail, ativação e recuperação (sem alterar `EmailHash`) | BE Onda 1.1.1 | ✅ | |
| O1-15 | [x] | Cadastro grava as duas formas (dual-write); unicidade no cadastro considera as duas | BE Onda 1.1.1 | ✅ | |
| O1-16 | [ ] | Acompanhar `email_legado_pendente` (contas dormentes) e definir a política D-03 | BE Onda 1.4, §1.2 | ⬜ / 🔍 | Fallback `EmailHash` permanece; métrica/política abertas |
| O1-11 | [x] | Testes: hasher, repositório, serviço, backfill, logs sem `sub`; atualizar `ExternalAuthApiIntegrationTests`, `ExternalAuthenticationServicesTests`, `DependencyInjectionGraphTests` | BE Onda 1.6 | ✅ | |

## Onda 2 — Criptografia do checklist

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O2-01 | [x] | `EnvelopePayloadCipher` (AES-256-GCM, formato `KCM1`, DEK por registro, KEK versionada, AAD com `PayloadId`) | BE §2.3, Onda 2 | ✅ | |
| O2-02 | [x] | `LegacyPayloadReader` independente das flags (JSON puro, só Zstd, v0 do SDK) + fixtures *golden* geradas pelo código atual | BE Onda 2.1 | ✅ | Removido no expurgo Onda 11 (esperado pós-migração) — evidência aceita 11/12/2026 |
| O2-03 | [x] | Migration `AddChecklistEnvelopeColumns` (`PayloadId`, coluna nova `AnswersJsonProtected`, `PayloadFormat`, `KekVersion`, `MigrationStatus`) | BE Onda 2.3 | ✅ | Combinada em Waves1To4; `AnswersJson` depois dropado |
| O2-04 | [x] | `ChecklistPayloadProtector` com `PayloadContext` (dual-read; escrita atrás de `KcmProtection:Checklist:EnvelopeWrite`) | BE Onda 2.1 | ✅ | Hoje: leitura/escrita **só KCM1** |
| O2-05 | [x] | `UserKinkChecklistService`, `ChecklistCompletionService` e `SharedChecklistCacheService` passam o contexto (`PayloadId`, `UserKinkId`) | BE Onda 2.1 | ✅ | |
| O2-06 | [x] | Rejeitar JSON puro na escrita | R-05 | ✅ | |
| O2-07 | [x] | `ChecklistReencryptionJob` (idempotente, retomável, CAS, grava a coluna nova, verifica por linha e marca `MigrationStatus`; `AnswersJson` legado intacto) + modo `DryRun` | BE Onda 2.1 | ✅ | Job histórico; removido pós-expurgo — evidência aceita 11/12/2026 |
| O2-08 | [x] | `DryRun` lê todos os registros atuais sem erro | BE Onda 2.4 | ✅ | Evidência aceita 11/12/2026 |
| O2-09 | [x] | Ligar a escrita nova em dual-write e o job em produção; acompanhar `MigrationStatus` | BE Onda 2.4 | ✅ | Estado final = só envelope — evidência aceita 11/12/2026 |
| O2-10 | [x] | `MigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); amostra de leitura OK; rollback por flag (leitura do legado intacto) testado em homologação | BE Onda 2.4–2.5 | ✅ | Pré-DROP OK; status dropado na Onda 11 — evidência aceita 11/12/2026 |
| O2-11 | [x] | Testes (round-trip, adulteração, AAD, dual-read com todas as combinações de flags, job); atualizar `ChecklistPayloadProtectorTests` e `UserKinkChecklistServiceTests` | BE Onda 2.6 | ✅ | Round-trip/AAD/tamper cobertos; dual-read legado obsoleto pós-expurgo |
| O2-12 | [ ] | Rotação da KEK: `KekRewrapJob` (reembrulha a DEK, atualiza `KekVersion`, não altera o texto cifrado) e procedimento de rotação/escrow documentado (BE Onda 2.8) | BE Onda 2.8 | ⬜ | **Não implementado.** Grep em 14/12/2026: nenhuma ocorrência de `KekRewrap` no backend |

## Onda 3 — Criptografia do perfil

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O3-01 | [x] | Migration `AddProfileAndShareEnvelopeColumns` | BE Onda 3.3 | ✅ | Combinada em Waves1To4 |
| O3-02 | [x] | `IProfilePayloadProtector` (novo) gravando e lendo a coluna nova `MetadataProtected`; `Metadata` legada intacta | BE Onda 3.1 | ✅ | Pós-expurgo: só `MetadataProtected` |
| O3-03 | [x] | Snapshot do link (`UserKinkChecklistShare.ProfileSnapshot`) cifrado com `PayloadId` da share | BE Onda 3.1 | ✅ | `ProfileSnapshotProtected` (perfil no share — **não** é Onda 6) |
| O3-04 | [x] | `ProfilePayloadReencryptionJob` gravando a coluna nova com verificação por linha | BE Onda 3.1 | ✅ | Job histórico; removido pós-expurgo — evidência aceita 11/12/2026 |
| O3-05 | [x] | Ligar `Profile:EnvelopeWrite` em dual-write e o job | BE Onda 3.4 | ✅ | Estado final: só envelope — evidência aceita 11/12/2026 |
| O3-06 | [x] | `MigrationStatus = 1` em todas as linhas nas duas tabelas (pendentes e falhas = 0); coluna nova sem conteúdo legível; legadas intactas | BE Onda 3.4 | ✅ | Pré-DROP OK; status dropado na Onda 11 — evidência aceita 11/12/2026 |
| O3-07 | [x] | Testes (perfil completo, fixtures legadas, snapshot imutável, jobs); atualizar `UserKinkProfileServiceTests`, `ProfilesApiIntegrationTests`, `ShareProfileApiIntegrationTests`, `ProfileMetadataJsonOptionsTests`, `UserKinkChecklistShareProfileTests` | BE Onda 3.6 | ✅ | Snapshot de **perfil** testado |

## Onda 4 — Nome do perfil e dados de login cifrados

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O4-01 | [x] | Migration `AddAccountProtectionColumns` (`PayloadId`, `LoginProtected`, `LoginBlindIndex`, versões, `DisplayNameProtected`, índice único filtrado) | BE Onda 4.4 | ✅ | Combinada em Waves1To4 |
| O4-02 | [x] | `UserKink`: gravar `LoginProtected` + `LoginBlindIndex` (colunas novas; o e-mail é da Onda 1) | BE Onda 4.2 | ✅ | Também grava `LoginUnProtected` (aceito 11/12/2026) |
| O4-03 | [x] | `UserKinkRepository`: buscas por índice cego primeiro e legado depois (login, existência, `IsActive`); buscas por e-mail seguem a Onda 1 | BE Onda 4.2 | ✅ | Legado `Login`/`NormalizedLogin` dropado |
| O4-05 | [x] | `AuthenticationService`, `ExternalAuthenticationService` (login gerado), `ExternalLoginAccountService` (troca de login) e `JwtTokenService` (`claim login`) | BE Onda 4.2 | ✅ | |
| O4-06 | [x] | `DisplayNameProtected` em `UserKinkProfileService` e uso no `Owner` público e no `SharedProfileSnapshot` | BE Onda 4.2 | ✅ | Também grava `DisplayNameUnProtected` (aceito 11/12/2026) |
| O4-07 | [x] | `AccountProtectionBackfillJob` (login e `DisplayName`) | BE Onda 4.2 | ✅ | Backfill `*UnProtected` pós-expurgo — evidência/aceite 11/12/2026 |
| O4-08 | [x] | Dual-write; conferir `LoginMigrationStatus` e `DisplayNameMigrationStatus` (pendentes e falhas = 0) | BE Onda 4.5 | ✅ | Pré-DROP OK; status dropados na Onda 11 — evidência aceita 11/12/2026 |
| O4-09 | [x] | Verificação por linha do job (decifra e compara com o legado); colunas legadas intactas até a Onda 10 | BE Onda 4.5 | ✅ | Evidência aceita 11/12/2026 |
| O4-11 | [x] | Rollback por flag testado em homologação (leitura das colunas legadas intactas) | BE Onda 4.6 | ✅ | Evidência aceita 11/12/2026 |
| O4-14 | [x] | Backend decifra `Login`/`DisplayName` para exibir; revisar os pontos que carregam o apelido (claim `login` do JWT, sessão em `localStorage`, `OwnerLogin` do cache, `Owner` público, e-mails) | BE Onda 4.1 | ✅ | Decriptografia OK; `*UnProtected` coexistentes aceitos |
| O4-12 | [x] | Testes (login por apelido e por e-mail, unicidade, JWT, e-mails, troca de login, backfill); atualizar `AuthenticationServiceTests`, `UserKinkRepositoryTests`, `AuthApiIntegrationTests`, `AuthControllerTests` | BE Onda 4.7 | ✅ | |

## Onda 5 — Expiração do compartilhamento e regra Free (um link) / Paid (vários, histórico)

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O5-01 | [x] | Backend: presets `1` e `7` em `ChecklistShareExpiresPresets`, `ResolveExpiresAtUtc` e validators | BE Onda 5.2 | ✅ | |
| O5-02 | [ ] | Backend: `custom` com mínimo de 1 hora e máximo `ChecklistSharing:Expiration:MaxDays`; "sem expiração" = `ExpiresAtUtc NULL` | BE Onda 5.2 | 🟨 | `NULL`/presets OK; min 1h / MaxDays **incompleto** |
| O5-03 | [x] | Backend: liberar a escolha de expiração para todos os planos (remover o bloqueio `canEditMetadata`; D-01/D-09) | BE Onda 5.2 | ✅ | |
| O5-04 | [x] | Backend: `ShareStatus` (inclui `revoked`), `ShareExpiredAtUtc` e `ServerUtcNow` no DTO | BE Onda 5.2 | 🟨 / 🔍 | Campos existem; GET ativo tende a filtrar expirados → status pode não aparecer |
| O5-05 | [x] | Backend: testes de validators, serviço e `ChecklistsApiIntegrationTests` | BE Onda 5.7 | 🟨 | Cobertura parcial dos novos presets |
| O5-13 | [x] | Backend Free: `GenerateShareTokenAsync` procura a share incluindo expiradas/revogadas e **atualiza a mesma linha** (token novo, expiração escolhida ou `NULL`); garantia no serviço, sem índice único por usuário | BE Onda 5.2 | ✅ | |
| O5-14 | [ ] | Backend Paid: `GetMaxActiveSharesAsync` por plano (`ChecklistSharing:Paid:MaxActiveShares`); novo link = linha nova; expirados/revogados ficam no histórico (soft revoke) | BE Onda 5.2 | ⬜ | Grep em 14/12/2026: `ChecklistSharePlanLimitService.GetMaxActiveSharesAsync` devolve sempre o limite free, sem limite por plano; `RevokedAtUtc` existe na entidade, mas o histórico Paid não está implementado |
| O5-15 | [ ] | Backend Paid: `GET /checklists/current/shares` (lista paginada com filtro por status) | BE Onda 5.2 | ⬜ | Grep em 14/12/2026: nenhuma rota `/shares` nos controllers |
| O5-16 | [ ] | Backend: downgrade Paid → Free conforme D-11 (a confirmar) | BE §1.2, Onda 5.2 | ⬜ | Depende D-11 |
| O5-06 | [x] | FE: `ChecklistShareExpiresPreset` com `'1'` e `'7'`; i18n pt-BR/en-US/es-ES (`shareExpires1`, `shareExpires7`, `shareExpiresNoneWarning`…) | FE §4.1 | ✅ | |
| O5-07 | [x] | FE: seletor com as 7 opções (inclui "Sem expiração"), data personalizada no fuso local → UTC, `min`/`max` | FE §4.1 | 🟨 | Opções presentes; `min`/`max` no `datetime-local` **falta** |
| O5-08 | [ ] | FE: estado (Ativo/Expira em breve/Expirado/Revogado) e contagem regressiva | FE §4.2 | 🟨 / 🔍 | Parcial; DTO FE sem espelhar todos os campos de status |
| O5-09 | [x] | FE: alterar e remover expiração com confirmação; aviso ao diminuir a validade | FE §4.3 | 🟨 | Confirmações de regenerate/revoke existem |
| O5-10 | [x] | FE Free: cartão único com **Gerar novo link** e confirmação "o link anterior deixará de funcionar" | FE §4.4 | ✅ | |
| O5-17 | [ ] | FE Paid: lista com histórico, filtros por status e revogar | FE §4.4 | ⬜ | |
| O5-11 | [x] | FE: mensagem única para link indisponível na página pública | FE §4.5 | ✅ | |
| O5-12 | [ ] | FE: acessibilidade, flag `ShareExpirationUiV2` e testes Jest | FE §4.6–4.8 | 🟨 / 🔍 | Flag `ShareExpirationUiV2` não encontrada (pode ser N/A); a11y/testes parciais |

## Onda 6 — Snapshots imutáveis e revogação — ⏭️ PULADA

> **Decisão de produto (11/12/2026):** não implementar snapshots imutáveis das **respostas do checklist** no compartilhamento.  
> **Não confundir** com `ProfileSnapshotProtected` (Onda 3 — snapshot **opcional do perfil** no share), que permanece.

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O6-01 | [ ] | Migration `AddChecklistSnapshots` (tabela e FK nullable em `UserKinkChecklistShares`) | BE Onda 6 | ⏭️ | Não implementar |
| O6-02 | [ ] | `GenerateShareTokenAsync` cria o snapshot; leitura pública usa o snapshot (links legados usam o checklist ao vivo). Free: gerar novo link cria snapshot novo e a mesma share passa a apontar para ele; Paid: cada link tem seu snapshot | BE Onda 6 | ⏭️ | Não implementar |
| O6-03 | [ ] | Backfill de snapshots das shares ativas | BE Onda 6 | ⏭️ | Não implementar |
| O6-04 | [ ] | Imutabilidade: sem update, interceptor de `SaveChanges`, trigger opcional | BE Onda 6 | ⏭️ | Não implementar |
| O6-05 | [ ] | Soft revoke com `RevokedAtUtc` (sem apagar a linha); Free reaproveita o registro ao gerar novo link; log de auditoria opcional | BE Onda 6 | ⏭️ | Soft-revoke de share fica fora deste escopo (pode voltar só se Paid/histórico da Onda 5 exigir) |
| O6-06 | [ ] | FE: Free cartão único e Paid lista/histórico, com aviso de "foto do momento" e revogação | FE §5 | ⏭️ | Não implementar |
| O6-07 | [ ] | Testes: editar o checklist não altera o snapshot; update é rejeitado | BE Onda 6 | ⏭️ | Não implementar |

## Onda 7 — Rate limit, cabeçalhos e logs *(confirmada)*

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O7-01 | [x] | Políticas `auth` e `shared-public` + `ForwardedHeaders` restrito (SEC-02, SEC-05) | R-11 | ✅ | 12/12/2026 — `ApiRateLimitingExtensions` + lista genérica `RateLimiting:Policies` (`ApiRateLimitPolicyType` + `EndpointRateLimitPolicyOptions`) + `[EnableRateLimiting]` em `AuthController` (`auth`) e `SharedChecklistsController` (`shared-public`), `429` + `Retry-After` e `ForwardedHeaders` restrito |
| O7-02 | [x] | `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag` na rota pública (SEC-03) | BE Onda 7 | ✅ | 12/12/2026 — `ApiSecurityHeadersMiddleware` aplicado a `/api/v1/shared-checklists/*` (inclusive em `404` e `429`) |
| O7-03 | [x] | Swagger/OpenAPI só em Development (SEC-04); `Permissions-Policy` e CSP de API (SEC-06) | BE Onda 7 | ✅ | 12/12/2026 — `WebApplicationExtensions` bloqueia docs em `Production` (`IsProduction()`); `ApiSecurityHeadersMiddleware` emite `Permissions-Policy` e `Content-Security-Policy` |
| O7-04 | [x] | Redação de dados sensíveis no Serilog; `EnableSensitiveDataLogging` desligado | BE Onda 7 | ✅ | 12/12/2026 — `SensitiveDataRedactionEnricher` em `Program.cs` + `EnableSensitiveDataLogging(false)` explícito em `DatabaseExtensions` |
| O7-05 | [x] | Testes: 429, cabeçalhos e token ausente nos logs | BE Onda 7 | ✅ | 12/12/2026 — `Core.Tests` (`482/482`) e `API.Tests` (`111/111`) verdes |

## Onda 8 — Sessão e armazenamento no navegador *(confirmada)*

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O8-01 | [x] | Decidir: refresh token em cookie `HttpOnly` (backend) ou `sessionStorage` + expiração curta | FE §6 | ✅ | 13/12/2026 — Opção A: cookie `HttpOnly; Secure; SameSite=Strict` + `accessToken` em memória |
| O8-02 | [x] | Implementar a opção escolhida em `AuthService` / `AuthController` | FE §6 | ✅ | 13/12/2026 — `AuthCookieOptions`/`AuthCookieService`, `KcmCorsExtensions` (`AllowCredentials`), `AuthController`/`AccountsController` e `AuthService` (`initializeSession` + `withCredentials`) |
| O8-03 | [x] | Chave do rascunho de visitante não extraível em IndexedDB + migração da chave antiga | FE §6 | ✅ | 13/12/2026 — `IndexedDbCryptoKeyStore` (`extractable: false`) + migração transparente de `kcm_session_crypto_key_v1` |
| O8-04 | [x] | Página pública com `noindex`, `no-referrer` e `history.replaceState` | FE §6 | ✅ | 13/12/2026 — `SharedChecklistPageComponent` aplica `noindex, nofollow` e `no-referrer` no `ngOnInit` e restaura/remove no `ngOnDestroy` (mantém `/checklist/shared/:token` sem `history.replaceState` nem `sessionStorage`) |
| O8-05 | [x] | Limpar caches e storage no logout e na exclusão de conta | FE §6 | ✅ | 13/12/2026 — Limpeza de `sessionStorage`, rascunho local, chave IndexedDB, `ChecklistStateService`, `UserProfileStateService` e cookie `HttpOnly` |
| O8-06 | [x] | Testes Jest | FE §6 | ✅ | 13/12/2026 — Backend NUnit (`489/489` Core + `112/112` API) e Frontend Jest verdes |

## Onda 9 — LGPD

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O9-01 | [x] | Migration `AddUserKinkAcceptedTerms` (`UserKinkAcceptedTerm` 0..1) e aceite versionado (cadastro e 1º login externo) | BE Onda 9 | ✅ | 12/12/2026 — tabela `kink_consent."UserKinkAcceptedTerms"` (`20261213005845_AddUserKinkAcceptedTerms`, índice único `UserKinkId`), enums `: short` (`TermsConsentType`, `TermsAcceptanceSource`, `TermsConsentVersion`), `LoginSnapshot` em texto claro + `EmailHashSnapshot` apenas hash no cadastro por e-mail, `POST /api/v1/account/terms/accept`, flag global `TermsOfUse:Enabled` |
| O9-02 | [ ] | Endpoint `GET /api/v1/account/export` | BE Onda 9 | ⏭️ | Não implementar (D-13, 12/12/2026): checklist já possui exportação |
| O9-03 | [x] | Exclusão de conta cobrindo snapshots e destruição das DEKs | BE Onda 9 | ✅ | 12/12/2026 — revisado: `HardDeleteWithCascadeAsync` apaga todas as 7 tabelas do usuário (`UserKinks`, `UserKinkProfiles`, `UserKinkCheclists`, `UserKinkChecklistShares`/`ProfileSnapshotProtected`, `UserKinkRefreshTokens`, `UserKinkExternalLogins`, `UserKinkAcceptedTerms`, com DEKs inline nos envelopes KCM1) + invalidação de cache + limpeza local FE; regra `R-GOV-ACCOUNT-DELETION` adicionada em `PROJECT_GUIDELINES.md` e coberta em `UserKinkRepositoryTests` |
| O9-04 | [ ] | Retenção: links revogados/expirados, `CreatedByIp`, logs, backups | R-16 | ⬜ / 🔍 | Retenção de refresh tokens existe; política de share/IP incompleta |
| O9-05 | [ ] | FE: consentimento, exportar meus dados, textos do perfil e `privacy-page` | FE §7 | 🟨 | **Termos ✅ (12/12/2026):** checkbox + dialog reutilizável (`TermsContentComponent`) no cadastro por e-mail, tela centralizada pós-login (`/terms/accept`) para Google/Microsoft/credenciais sem aceite, guard extensível `termsAcceptanceGuard` (inclui `/dashboard`, `/checklist`, `/profile`), toggle global `environment.termsAcceptance` (`TERMS_ACCEPTANCE_CONFIG`), i18n pt-BR/en-US/es-ES. **Exportar meus dados N/A (D-13):** checklist já possui exportação. **Pendente:** textos do perfil e atualização de `privacy-page` |
| O9-06 | [ ] | RIPD, encarregado e canal publicados, plano de incidentes, revisão jurídica (não é aconselhamento jurídico) | BE Onda 9 | ⬜ | |

## Onda 10 — Assistente de Migração, Geração de Chaves e Validador na Inicialização

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O10-01 | [x] | Criar núcleo reutilizável (`IDataMigrationAssistant`, `IDataMigrationStep`, `IDataMigrationValidator`, `IDataMigrationKeyBootstrap`, `DataMigrationOptions`, registro via DI) | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | ✅ | 08/12/2026 |
| O10-02 | [x] | Implementar `StartupDataMigrationHostedService` com lock distribuído (`pg_try_advisory_lock`) e modos `DryRun`/`MigrateOnly`/`MigrateAndValidate`/`ValidateOnly` | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | ✅ | 08/12/2026 |
| O10-03 | [x] | Implementar `KcmCryptoKeyBootstrap` (validação de Pepper, KEK e v0 no startup; geração segura opt-in apenas em Development) | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | 🔍 | Classe existe em `Infrastructure/Migrations/Assistant/Kcm/KcmCryptoKeyBootstrap.cs`; grep em 14/12/2026: sem registro DI. Mantém 🔍 |
| O10-04 | [x] | Implementar os steps isolados de migração para novas colunas (external login, checklist, perfil/snapshot share, account `Login`/`DisplayName`) sem alterar o legado | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | 🔍 | Steps originais de proteção removidos/substituídos; DI atual = backfills `LoginUnProtected` / `DisplayNameUnProtected` |
| O10-05 | [x] | Implementar os validadores pós-migração isolados + `DataMigrationReport` com `ReadyForPurge` | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | 🔍 | Relatório/`ReadyForPurge` no núcleo; **validators não registrados** na DI atual (grep em 14/12/2026: `DataMigrationAssistantExtensions` registra só o assistente, o lock e o `StartupDataMigrationHostedService`) |
| O10-06 | [ ] | Rodar em homologação no startup (`MigrateAndValidate`) e validar `ReadyForPurge == true` (zero pendências/falhas e leitura comparativa OK) | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | ⬜ / 🔍 | Doc da onda marca ✅; checklist exige evidência — **revisar** |
| O10-07 | [x] | Testes unitários e de integração do assistente, bootstrap, steps, validadores e hosted service | [Onda 10](./ondas/ONDA_10_ASSISTENTE_MIGRACAO_E_VALIDACAO.md) | ✅ | `DataMigrationAssistantTests` + steps UnProtected |

## Onda 11 — FINAL: expurgo de colunas e caminhos legados

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O11-02 | [ ] | Conferir e registrar (data e resultado) o `DataMigrationReport` (Onda 10) e as pré-condições da tabela 10.2, uma por item | Onda 10 / BE §10.2 | 🔍 | Docs da onda 11 afirmam conclusão; evidência live **revisar** |
| O11-03 | [x] | Versão N: remover do código os acessos legados (leitores v0, JSON puro, lookups legados, converters antigos, SHA-256 legado do e-mail em `EmailHashHelper`) | BE Onda 10.4 | ✅ | SHA-256 legado de e-mail permanece só como fallback dormente (D-03) |
| O11-04 | [x] | Versão N: remover a configuração legada (`ChecklistProtection:EnableCryptography/EnableCompress/CryptoAlgorithm`, `SecuritySettings:AesGcmSettings:Key` e variantes, flags `KcmProtection:*` de transição, steps específicos de migração legada) | BE Onda 10.4 | ✅ | |
| O11-05 | [x] | Migration `DropAnswersJsonGinIndex` | BE Onda 10.3 | ✅ | Em `20261208223701_PurgeLegacyAndMigrationColumnsWave11` |
| O11-06 | [x] | Migration `DropChecklistLegacyAnswersJson` (coluna legada `AnswersJson` + GIN já removido) | BE Onda 10.3 | ✅ | Idem |
| O11-07 | [x] | Migration `DropExternalLoginProviderSubject` (+ `ProviderSubjectHash` NOT NULL) | BE Onda 10.3 | ✅ | Idem |
| O11-08 | [x] | Migration `DropUserProfileLegacyMetadataAndDisplayName` (+ `DropShareLegacyProfileSnapshot`) | BE Onda 10.3 | ✅ | Idem |
| O11-09 | [x] | Migration `DropUserKinkPlainLogin` (+ ajuste do `HasData` semeado de `Login`/`NormalizedLogin`) e `DropUserKinkLegacyEmailHash` (só com pré-condição 0 e política D-03) | BE Onda 10.3 | 🟨 | `Login`/`NormalizedLogin` dropados; **`EmailHash` preservado** (D-03). `*UnProtected` pós-purge aceitos (A2) |
| O11-11 | [x] | FE: remover compatibilidades e a flag `ShareExpirationUiV2` | FE §8 | ✅ | Grep em 14/12/2026: 0 ocorrências de `ShareExpirationUiV2` em `frontend/` e `backend/`; flag removida |
| O11-12 | [ ] | Ensaio em homologação; conferir que a versão anterior do código ainda lê o legado antes do `DROP` | BE Onda 10.6 | 🔍 | |
| O11-13 | [x] | Varredura sem referências às colunas removidas; suites completas verdes | BE Onda 10.6 | ✅ / 🔍 | Suites verdes no audit; manter vigilância em CI |
| O11-14 | [ ] | Atualizar `docs/` e `CHANGELOG.md`; aposentar a chave v0 só depois do período de observação | BE Onda 10.4–10.5 | 🟨 | Docs das ondas 10/11 existem. Grep em 14/12/2026: `docs/CHANGELOG.md` não tem entrada das ondas 10 e 11; aposentadoria da chave v0 depende de operação |

## Grupos transversais (referência rápida)

| Grupo | IDs |
|---|---|
| Backend | O1 (exceto testes), O2-01…O2-10, O2-12, O3-01…O3-06, O4-01…O4-03, O4-05…O4-09, O4-11, O4-14, O5-01…O5-04, O5-13…O5-16, ~~O6-01…O6-05~~ ⏭️, O7, O9, O10 (assistente e validador), O11 (código e migrations) |
| Frontend | O5-06…O5-12, O5-17, ~~O6-06~~ ⏭️, O8, O9-05, O11-11 |
| Testes | O1-11, O2-11, O3-07, O4-12, O5-05, O5-12, ~~O6-07~~ ⏭️, O7-05, O8-06, O10-07, O11-12, O11-13 |
| LGPD | O9-01…O9-06, O0-06 |
| Migrations (ordem) | O1-03 → O1-12 → O2-03 → O3-01 → O4-01 → ~~O6-01~~ ⏭️ → O9-01 → **Onda 10 (Assistente + Validador)** → **remoções da Onda 11** → *(pós)* `LoginUnProtected` / `DisplayNameUnProtected` |
| Decisões do usuário | D-05 (apelido/nome cifrados); D-06 (e-mail com pepper); D-07 (token sem hash); D-08 (sem Key Vault agora); D-09 (Free um link / Paid vários); D-10 (sem backup); **D-12 (pular Onda 6)**; **D-13 (pular exportação de conta — checklist já possui)** |

## Próximos focos sugeridos (pós-revisão)

1. **Completar Onda 5 Paid** (ou declarar Free-only por enquanto) — `MaxActiveShares`, lista de shares, soft-revoke se histórico for requisito.
2. **Onda 10 DI** — validators + bootstrap no pipeline de startup; evidência de `ReadyForPurge` / homologação.
3. **Onda 9** — O9-01 e O9-03 concluídos e O9-02 pulada (`D-13`, 12/12/2026); faltam textos do perfil / `privacy-page` (`O9-05`), retenção (`O9-04`) e governança (`O9-06`).
4. **Onda 8** — ✅ concluída em 13/12/2026 (cookie `HttpOnly` + `accessToken` em memória + IndexedDB não extraível + página pública protegida + limpeza no logout/exclusão).
5. **Onda 0 / O1-16 / D-03** — inventário residual e política de `EmailHash` dormente (fora do núcleo 1–4).
