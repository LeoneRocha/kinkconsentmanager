# Plano de Implementação — Backend: Proteção de Dados do Perfil, Checklist e Login

**Projeto:** KinkConsentManager  
**Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (riscos R-01 a R-17) e a proposta enviada por e-mail (`PROPOSTA_SEGURANCA_LGPD_EMAIL.md`), que este plano substitui com os nomes reais do código  
**Data:** 08/12/2026 · **Status:** Planejado  
**Stack:** .NET 10, EF Core + Npgsql (PostgreSQL/Supabase), `SmartCoreHub.Core.SDK`

**Convenção de nomes:**
- **(existente)** = classe, arquivo ou coluna que já existe no repositório;
- **(nova)** = a criar;
- os nomes novos são sugestões e podem ser ajustados às `PROJECT_GUIDELINES.md`.

**Princípio inegociável:** nenhuma etapa apaga checklists ou perfis, nem perde acesso a dados cifrados. Toda migration de schema é **aditiva** primeiro. Remoções só acontecem em fase final, depois de verificação por query e backup.

---

## 0. Pré-requisitos (Fase 0)

1. **Backup completo do banco** (Supabase: backup/PITR + `pg_dump` cifrado guardado fora do servidor da aplicação).
2. **Custódia da chave atual:**
   - o valor de `SecuritySettings:AesGcmSettings:Key` (variável de ambiente `SecuritySettings__AesGcmSettings__Key`) passa a ser a **chave legada v0**;
   - guardar uma cópia em cofre (Azure Key Vault ou gerenciador de senhas com acesso restrito);
   - **sem essa chave os checklists atuais ficam ilegíveis.**
3. **SEC-01:** remover os segredos de `appsettings.Development.json` (manter só placeholders) e usar `dotnet user-secrets` localmente e App Settings/Key Vault em produção. Se a chave AES já esteve no Git, tratá-la como comprometida: a Fase 2 (re-cifragem) também resolve isso, porque depois dela nenhum dado depende só de v0.
4. **Inventário de formato** (query só de leitura), para saber quantos registros estão em JSON puro ou cifrados:
   ```sql
   SELECT left("AnswersJson"::text, 1) AS inicio, count(*) FROM kink_consent."UserKinkCheclists" GROUP BY 1;
   SELECT left("Metadata"::text, 1)    AS inicio, count(*) FROM kink_consent."UserKinkProfiles"   GROUP BY 1;
   ```
   `{` = JSON puro legado; `"` = string base64 (cifrada ou só comprimida).
5. **Congelar as flags** `ChecklistProtection:EnableCryptography`, `EnableCompress` e `Compression:Algorithm` até o fim da Fase 2 (risco R-04).

---

## 1. Melhoria 1 — Chave individual por registro (Envelope Encryption)

Aplica-se a três payloads reais:
- `UserKinkCheclist.AnswersJson`;
- `UserKinkProfile.Metadata` + `DisplayName` (corrige R-01 e R-17);
- `UserKinkChecklistShare.ProfileSnapshot` (R-02).

Também se aplica ao snapshot novo do checklist (seção 5).

### 1.1 Desenho

- **DEK:** 32 bytes aleatórios por registro (`RandomNumberGenerator`).
- **Cifra dos dados:** AES-256-GCM (`System.Security.Cryptography.AesGcm`), nonce de 12 bytes, tag de 16 bytes.
- **KEK:** versionada (`v1`, `v2`…). Envolve a DEK com AES-256-GCM (wrap). Fica fora do banco: hoje em variável de ambiente, futuramente no Azure Key Vault.
- **Compressão:** Zstd **antes** de cifrar, com o mesmo `ICompressionService` atual. O algoritmo fica gravado no cabeçalho, para não depender da flag.
- **AAD:** vincula o blob ao registro. Exemplos:
  - checklist: `kcm|UserKinkCheclist|{Id}|{UserKinkId}|f1`;
  - perfil: `kcm|UserKinkProfile|{UserKinkId}|f1`;
  - snapshot de perfil do link: `kcm|UserKinkChecklistShare|{Id}|profile|f1`;
  - snapshot do checklist: `kcm|UserKinkChecklistSnapshot|{Id}|f1`.
  
  Copiar o blob para outra linha faz a tag falhar.

### 1.2 Formato do blob (autodescritivo; resolve R-04)

O blob continua guardado como **string JSON dentro do jsonb**, como hoje. Assim **não é preciso alterar o tipo das colunas**.

```
"KCM1:" + base64( header | wrappedDek | dataNonce | ciphertext | tag )
header = formatVersion(1) | compression(1: 0=none,1=zstd,…) | kekVersion(2, big-endian) | dekNonce(12) | dekTag(16)
wrappedDek = 32 bytes
```

- O prefixo `KCM1:` distingue o formato novo do legado:
  - texto começando com `{` = JSON puro;
  - string base64 sem prefixo = formato atual do SDK (chave v0).
- **Colunas auxiliares (novas, opcionais, recomendadas):** `PayloadFormat smallint default 0` e `KekVersion smallint null` em cada tabela. Servem para consultar o progresso da migração e da rotação sem decodificar o blob.

### 1.3 Componentes

| Componente | Situação | Responsabilidade |
|---|---|---|
| `IChecklistPayloadProtector` / `ChecklistPayloadProtector` | existente → evoluir | continua a porta de entrada (`Protect`/`Unprotect`); ganha sobrecargas com contexto de AAD, por exemplo `Protect(string json, PayloadContext ctx)` |
| `PayloadContext` | nova (record) | tipo da entidade + ids → monta a AAD canônica |
| `IKeyEncryptionKeyProvider` | nova | `GetCurrent()` / `GetByVersion(int)`. Implementação `ConfigurationKeyEncryptionKeyProvider` (nova) lendo `DataProtectionKeys:Kek:CurrentVersion` e `DataProtectionKeys:Kek:Keys:{n}` (env `DataProtectionKeys__Kek__Keys__1`…). Futuro: `AzureKeyVaultKeyEncryptionKeyProvider` (nova), com wrap/unwrap no Key Vault |
| `EnvelopePayloadCipher` | nova | `Encrypt(bytes, aad)` → blob `KCM1`; `Decrypt(blob, aad)` |
| `LegacyPayloadReader` | nova (extraída do `Unprotect` atual) | lê o formato v0 com `ICryptoService.DecryptBytes` + a chave de `ResolveConfiguredKey` e lê JSON puro |
| `ProfileJsonPayloadSerializer` | existente → manter só serialização/compressão | a cifragem do perfil **sai do value converter do EF** e vai para o serviço/repositório, porque o converter não conhece o `Id` e não monta a AAD |

**Nota sobre o perfil:** hoje `UserKinkProfileConfiguration` usa `HasConversion(SerializeCompressed/Deserialize)`. Proposta:
- mapear um campo de persistência novo (`MetadataProtected`, string jsonb, apontando para a **mesma coluna** `Metadata` com `HasColumnName("Metadata")`), ou manter o converter apenas para JSON e cifrar em `UserKinkProfileService` antes de salvar;
- a escolha final fica para a revisão de código (ver checklist BE-1.6);
- **em ambos os casos a coluna física não muda.**

### 1.4 Esboço

```csharp
// NOVA
public interface IKeyEncryptionKeyProvider
{
    int CurrentVersion { get; }
    ReadOnlyMemory<byte> GetKey(int version); // lança KeyNotFoundException para versão desconhecida
}

// EXISTENTE (evolução) — ChecklistPayloadProtector
public string Protect(string plainJson, PayloadContext ctx)
    => _envelope.Encrypt(Encoding.UTF8.GetBytes(plainJson), ctx.ToAad());   // sempre KCM1

public string Unprotect(string stored, PayloadContext ctx)
{
    var t = stored.Trim();
    if (t.StartsWith('{')) return stored;                                   // JSON puro legado
    var s = t.StartsWith('"') ? JsonSerializer.Deserialize<string>(t)! : t;
    return s.StartsWith("KCM1:", StringComparison.Ordinal)
        ? Encoding.UTF8.GetString(_envelope.Decrypt(s, ctx.ToAad()))         // novo
        : _legacy.Read(s);                                                  // v0 (SDK + chave atual)
}
```

### 1.5 Migração da chave única (sem perda)

1. **Deploy A (código):**
   - dual-read (acima);
   - escrita sempre em `KCM1`;
   - v0 continua configurada.
   
   Nenhuma migration de dados. Rollback = voltar o deploy, desde que nenhuma escrita `KCM1` já tenha acontecido. Por isso o Deploy A vem com a feature flag `DataProtectionKeys:WriteEnvelope=false`, que permite publicar só o dual-read primeiro e ligar a escrita depois.
2. **Re-cifragem preguiçosa:** todo `Upsert` de checklist ou perfil já grava em `KCM1`.
3. **Job em lote** `PayloadReencryptionBackgroundService` (nova), no mesmo padrão de `RefreshTokenCleanupBackgroundService`/`RefreshTokenCleanupScheduler` (existentes):
   - percorre `UserKinkCheclists`, `UserKinkProfiles` e `UserKinkChecklistShares` em lotes (ex.: 200) por `Id` crescente, com `WHERE "PayloadFormat" = 0`;
   - é **idempotente** (registros `KCM1` são pulados) e **retomável** (cursor pela própria coluna `PayloadFormat` ou por uma tabela `DataMigrationCursors` (nova));
   - faz **verificação antes do commit**:
     1. ler o legado → texto;
     2. cifrar em `KCM1`;
     3. **decifrar o novo e comparar** com o texto;
     4. só então gravar.
     
     Usa o token de concorrência `Version`, que já existe em `UserKinkCheclist`, para não sobrescrever uma edição concorrente;
   - em caso de falha, registra só o Id e o tipo (nunca o conteúdo) e segue;
   - configuração em `PayloadReencryption:Enabled`, `BatchSize` e `IntervalMinutes` (novas).
4. **Cópia de segurança por linha (recomendado):** coluna `LegacyPayload` (nova, text null) recebe o valor antigo antes da troca. É removida só na Fase 6.
5. **Verificação:** quando as queries abaixo retornarem 0 em todas as tabelas, e depois de testar a leitura de uma amostra, a escrita/leitura v0 pode ser desligada. A chave v0 permanece guardada pelo prazo de retenção dos backups.
   ```sql
   SELECT count(*) FROM kink_consent."UserKinkCheclists"        WHERE "PayloadFormat" = 0;
   SELECT count(*) FROM kink_consent."UserKinkProfiles"         WHERE "PayloadFormat" = 0;
   SELECT count(*) FROM kink_consent."UserKinkChecklistShares"  WHERE "PayloadFormat" = 0 AND "ProfileSnapshotJson" IS NOT NULL;
   ```
6. **Rollback:** enquanto `LegacyPayload` existir, um script reverte cada linha para o valor antigo. O dual-read também mantém compatibilidade com o formato antigo.

### 1.6 Ajustes relacionados

- Remover o índice GIN `IX_UserKinkCheclists_AnswersJson_Gin` (R-14), porque o conteúdo cifrado não é consultável.
- Rejeitar JSON puro em **escrita**; aceitar só em leitura durante a migração (R-05). Depois da Fase 2, alertar se aparecer algum `{`.

---

## 2. Melhoria 2 — Hash do `sub` do login Google/Microsoft

**Entidade real:** `UserKinkExternalLogin` (`UserKinkExternalLogins`), coluna `ProviderSubject`.

**Nome da coluna nova:** `ProviderSubjectHash`. É a "LoginHash/ExternalLoginHash" pedida. O prefixo segue o nome real da entidade e evita confusão com `UserKink.Login`, que é o apelido.

### 2.1 Algoritmo

- `HMAC-SHA256(pepper[v], "{provider}|{sub}")`, com `provider` em minúsculas (`google`, `microsoft`, a partir de `ExternalIdentityProvider`). Saída em hex com 64 caracteres.
- **Pepper** fora do banco e versionado, em `DataHashing:Peppers:{n}` + `DataHashing:CurrentPepperVersion` (novos; env `DataHashing__Peppers__1`).
- Não há cifragem/decifragem nem custo de KMS por login. O valor é **irrecuperável**: nem quem tem o banco consegue obter o `sub`.
- Classe nova `IdentifierHasher` (em `Domain/Security`, ao lado do `EmailHashHelper` existente), com `Compute(provider, sub, version)` e comparação com `CryptographicOperations.FixedTimeEquals`.

### 2.2 Schema (migration aditiva `AddExternalLoginSubjectHash`, nova)

```csharp
migrationBuilder.AddColumn<string>("ProviderSubjectHash", "UserKinkExternalLogins", schema: "kink_consent",
    type: "character varying(64)", maxLength: 64, nullable: true);
migrationBuilder.AddColumn<short>("ProviderSubjectHashVersion", "UserKinkExternalLogins", schema: "kink_consent", nullable: true);
migrationBuilder.AlterColumn<string>("ProviderSubject", "UserKinkExternalLogins", schema: "kink_consent",
    maxLength: 255, nullable: true);   // passa a aceitar NULL (era obrigatória)
migrationBuilder.CreateIndex("IX_UserKinkExternalLogins_Provider_ProviderSubjectHash", "UserKinkExternalLogins",
    new[] { "Provider", "ProviderSubjectHash" }, schema: "kink_consent", unique: true,
    filter: "\"ProviderSubjectHash\" IS NOT NULL");
```

- **`UserKinkExternalLoginConfiguration` (existente):**
  - `ProviderSubject` passa a `IsRequired(false)`;
  - o índice único `(Provider, ProviderSubject)` ganha o filtro `"ProviderSubject" IS NOT NULL`;
  - adicionar o novo índice.
- **Check constraint nova (opcional):** `"ProviderSubject" IS NOT NULL OR "ProviderSubjectHash" IS NOT NULL`.

### 2.3 Código

- **`IUserKinkExternalLoginRepository.GetByProviderSubjectAsync` (existente):**
  1. calcula o hash com o pepper atual e busca `Provider == p && ProviderSubjectHash == h`;
  2. se não achar, busca `ProviderSubject == sub` (legado);
  3. durante a rotação de pepper, tenta também as versões anteriores.
- **`ExternalAuthenticationService.SignInLinkedAccountAsync` (existente):** se o vínculo veio do legado, grava `ProviderSubjectHash`/`Version` e **limpa `ProviderSubject = null`** na mesma transação, junto com o `LastUsedAtUtc` que já é atualizado.
- **`CreateAccountAndSignInAsync` e `ExternalLoginAccountService` (link) (existentes):** contas e vínculos novos gravam **só** o hash.
- **Exclusão de conta com reautenticação externa** (`DeleteAccountRequestDto.ExternalProvider` + id token) e **unlink** (`UnlinkExternalLoginCommand`): a comparação do `sub` passa a ser por hash, com fallback para o legado.
- **`UserKinkExternalLogin.ToString()`** já omite o subject (bom). Garantir que logs nunca recebam `principal.Subject`.

### 2.4 Lote opcional e remoção da coluna

- O `sub` ainda está na coluna legada, então um job (`ExternalLoginSubjectHashBackfill`, nova, pode reutilizar o mesmo `BackgroundService` da re-cifragem) pode **hashear todas as linhas** de uma vez. Isso **acelera a remoção** e cobre usuários inativos.
- Verificação:
  ```sql
  SELECT count(*) AS pendentes FROM kink_consent."UserKinkExternalLogins" WHERE "ProviderSubject" IS NOT NULL;
  ```
- Com `pendentes = 0` e backup feito, a **migration final** `DropExternalLoginProviderSubject` (nova):
  - remove o índice `IX_UserKinkExternalLogins_Provider_ProviderSubject` e a coluna `ProviderSubject`;
  - torna `ProviderSubjectHash` obrigatória.
- **Rotação do pepper:** como o `sub` não é recuperável, a rotação só acontece no login (quando o provedor devolve o `sub`). Manter os peppers antigos até que nenhuma linha use a versão antiga:
  ```sql
  SELECT "ProviderSubjectHashVersion", count(*) ... GROUP BY 1;
  ```

### 2.5 Extensão recomendada — `EmailHash` (R-10)

Aplicar o mesmo `IdentifierHasher` ao e-mail, numa coluna nova `EmailHmac` + versão:
- preencher quando o usuário informar o e-mail (cadastro, recuperação de senha, reenvio de ativação);
- lookup HMAC primeiro, depois o SHA-256 legado.

Essa migração é mais lenta porque o e-mail só aparece nesses fluxos. Prioridade menor (Fase 5).

---

## 3. Versionamento e rotação da KEK

- **Keyring** em `DataProtectionKeys:Kek:Keys:{versão}` + `CurrentVersion`. O valor legado `SecuritySettings:AesGcmSettings:Key` fica mapeado como **v0** (só leitura).
- **Rotação:**
  1. adicionar `Keys:2` e mudar `CurrentVersion=2`;
  2. um job **re-envolve as DEKs**: decifra o `wrappedDek` com a KEK antiga, cifra com a nova e atualiza o cabeçalho e a coluna `KekVersion`. O **ciphertext dos dados não muda**;
  3. acompanhar com `SELECT "KekVersion", count(*) … GROUP BY 1`.
- **Retirada de uma KEK:** só quando a contagem chegar a 0 **e** os backups que dependem dela tiverem expirado.
- **Azure Key Vault (futuro):** chave RSA-HSM ou AES no Key Vault, com operações `wrapKey`/`unwrapKey`. A aplicação nunca vê a KEK. Cache curto em memória das DEKs decifradas é opcional.
- **Recuperação/escrow:** cópia de cada KEK, da v0 e dos peppers em cofre separado, com acesso dual e auditado. Procedimento documentado de restauração (backup do banco + KEKs da época).
- **Nunca** no banco, no repositório nem nos logs. O startup valida a presença de todas as versões referenciadas (falha rápida, como `ChecklistProtectionExtensions` já faz para a chave atual).

---

## 4. Modelagem EF Core — mudanças nas entidades reais

| Entidade | Mudança | Tipo |
|---|---|---|
| `UserKinkCheclist` | `PayloadFormat` (short, default 0), `KekVersion` (short?), `LegacyPayload` (string?, temporária) | colunas novas |
| `UserKinkProfile` | idem; `DisplayName` passa para dentro do payload cifrado (coluna `DisplayName` mantida durante a transição e depois esvaziada) | colunas novas |
| `UserKinkChecklistShare` | `ShareTokenHash` (string(64)?), `ShareTokenHashVersion` (short?), `UserKinkChecklistSnapshotId` (long?), `PayloadFormat`/`KekVersion` do `ProfileSnapshotJson`, uso efetivo de `RevokedAtUtc` e `ExpiresAtUtc` (já existem) | colunas novas + FK |
| `UserKinkChecklistSnapshot` (nova; tabela `UserKinkChecklistSnapshots`) | `Id`, `UserKinkId`, `UserKinkCheclistId`, `SchemaVersion`, `Language`, `AnswersProtected` (jsonb string `KCM1`), `KekVersion`, `PayloadFormat`, `CapturedAtUtc`, `CreatedAt`; herda `LongEntityBase` | tabela nova |
| `UserKinkExternalLogin` | `ProviderSubjectHash`, `ProviderSubjectHashVersion`; `ProviderSubject` passa a nullable | colunas novas |

### 4.1 Ordem das migrations (nomes sugeridos, todas novas)

| Ordem | Migration | Tipo | Observação |
|---|---|---|---|
| 1 | `AddPayloadEnvelopeColumns` | aditiva | `PayloadFormat`, `KekVersion`, `LegacyPayload` em checklists/perfis/shares |
| 2 | `AddExternalLoginSubjectHash` | aditiva | seção 2.2 |
| 3 | `AddChecklistSnapshotsAndShareTokenHash` | aditiva | tabela de snapshots, FK nullable, `ShareTokenHash` + índice único filtrado |
| 4 | `DropAnswersJsonGinIndex` | remoção de índice | sem perda de dado |
| 5 | `DropExternalLoginProviderSubject` | **destrutiva (final)** | só após a query de pendentes = 0 |
| 6 | `DropPlainShareTokenAndLegacyPayload` | **destrutiva (final)** | remove `ShareToken` em texto, `LegacyPayload` e as colunas legadas `UserKinkCheclists.ShareToken`/`IsShareEnabled`/`SharedAtUtc` (confirmar antes que `GetByShareTokenAsync` não é mais usado) |

- **Aplicação:** o histórico de migrations é protegido por trigger (`AddMigrationHistoryProtectionTrigger` / `MigrationHistoryProtectionAdapter`). Seguir o procedimento já documentado em `docs/` para aplicar migrations no Supabase.
- **Antes das migrations 5 e 6:** backup completo.

---

## 5. Snapshots imutáveis do checklist

**Hoje o link mostra o checklist ao vivo (R-07).**

- **Criação (`GenerateShareTokenAsync`, existente):**
  1. `Unprotect` do checklist atual;
  2. criar `UserKinkChecklistSnapshot` com DEK própria e AAD do snapshot;
  3. criar o `UserKinkChecklistShare` apontando para o snapshot. O `ProfileSnapshot` existente segue o mesmo padrão e também é cifrado.
- **Leitura pública (`GetSharedChecklistByTokenAsync`, existente):**
  - se a share tem `UserKinkChecklistSnapshotId`, lê o snapshot;
  - caso contrário (link legado), lê o checklist ao vivo, como hoje.
- **Backfill de links legados:** um job cria o snapshot a partir do checklist atual de cada share ativa. Isso **preserva exatamente** o que o destinatário vê hoje, e o comportamento passa a ser congelado a partir daí.
- **Regenerar ou "atualizar a versão compartilhada"** = novo snapshot + novo token. Os links antigos continuam mostrando o snapshot original até serem revogados.
- **Imutabilidade:**
  - o repositório de snapshots não expõe update;
  - um interceptor de `SaveChanges` (novo) lança exceção se uma entidade `UserKinkChecklistSnapshot` aparecer como `Modified`;
  - opcional: trigger PostgreSQL `BEFORE UPDATE` bloqueando alteração de `AnswersProtected`.
- **Exclusão (LGPD):** a cascata existente (`OnDelete(Cascade)` de `UserKink`) passa a incluir os snapshots. Revogar ou expirar um link apaga o conteúdo do snapshot (crypto-shredding da DEK) e mantém só os metadados mínimos para auditoria.
- **Status `Completed`:** o filtro atual (`Status == Completed`) passa a valer na **criação** do snapshot e não mais na leitura. Assim, editar o checklist não derruba links antigos.

---

## 6. Tokens de compartilhamento com hash

- **Formato novo:** 32 bytes aleatórios em base64url (43 caracteres). A rota `GET /api/v1/shared-checklists/{token:guid}` passa a `{token}` com validação de tamanho e charset. **Durante a transição a rota aceita os dois formatos** (Guid legado e base64url).
- **Armazenamento:** `ShareTokenHash = HMAC-SHA256(pepperShare[v], token)`, com o mesmo `IdentifierHasher` e um pepper próprio (`DataHashing:SharePeppers:{n}`). Índice único filtrado `IX_UserKinkChecklistShares_ShareTokenHash`. O token cru é devolvido **uma única vez** na criação (`ChecklistShareDto`).
- **Migração dos tokens existentes (os links continuam funcionando):**
  1. backfill: `ShareTokenHash = HMAC(ShareToken.ToString("N"))` para todas as linhas;
  2. o lookup passa a ser por hash (Guid normalizado para `N` antes do HMAC);
  3. verificar que não há linha sem hash;
  4. na migration final, remover a coluna `ShareToken` e o índice `IX_UserKinkChecklistShares_ShareToken`.
  
  O token do link é o mesmo; só muda a forma de guardar.
- **`ChecklistShareDto` / listagens:** depois da migração o servidor não sabe mais o token cru. A tela deve mostrar o link só na criação/regeneração (impacto no frontend, ver o plano de frontend).
- **Cache (`SharedChecklistCacheService`):** a chave passa de `checklist:share:{token}` para `checklist:share:{tokenHash}` (R-13).
- **Logs:** manter o truncamento (8 caracteres); preferir logar o `Id` da share.

---

## 7. Expiração, revogação, rate limit e cabeçalhos

- **Expiração:** expor `ExpiresAtUtc` (já existe e já é filtrado no repositório) em `GenerateChecklistShareRequestValidator` / `UpdateChecklistShareMetadataRequestValidator`. Opções: 24h, 7d, 30d ou sem expiração. Free pode escolher; Paid pode ter padrões. Isso conclui a SEC-07.
- **Revogação:** passar de *delete* para **soft revoke**:
  - `RevokedAtUtc = agora`;
  - shred do snapshot;
  - invalidar o cache;
  - **disponível em todos os planos**.
  
  Um job de retenção (novo; pode estender `RefreshTokenCleanup*`) apaga as linhas revogadas ou expiradas depois de N dias (`ChecklistSharing:RevokedRetentionDays`). A contagem de limite do Free (`CountActiveByUserKinkIdAsync`) já ignora revogados.
- **Resposta uniforme:** token inválido, expirado ou revogado → mesmo 404 e mesmo corpo. Manter o comportamento atual de `GetSharedChecklistByTokenQuery`.
- **Rate limit (SEC-02, R-11):** políticas novas em `AddRateLimiter` (`ApiPerformanceExtensions`):
  - `auth`: 5–10/min por IP em `login`, `register`, `password/forgot`, `activate/resend` e `refresh`;
  - `shared-public`: 20–30/min por IP em `shared-checklists`;
  - em ambas, resposta `429` + `Retry-After`;
  - `ForwardedHeaders` com `KnownProxies` (SEC-05), para particionar pelo IP real no App Service.
- **Cabeçalhos na rota pública:** `Cache-Control: no-store` (SEC-03), `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`.
- **Logs:** um filtro do Serilog (novo `SensitiveDataRedactionEnricher`/destructuring policy) mascara segmentos de `shared-checklists/{token}` em `RequestPath` e propriedades chamadas `ShareToken`, `Subject`, `AnswersJson`, `Metadata`, `Email`. Nos logs do EF, manter `Microsoft.EntityFrameworkCore.Database.Command` em nível que não registre parâmetros. A configuração já tem override para isso; confirmar que `EnableSensitiveDataLogging` está desligado em produção.

---

## 8. LGPD

> **Não é aconselhamento jurídico.** Validar com um profissional.

- **Base legal (art. 11, I):** consentimento específico e destacado para dados de vida sexual. Registrar versão e data do aceite (coluna nova `ConsentVersion`/`ConsentAcceptedAtUtc` em `UserKink`, ou tabela `UserKinkConsents` (nova)).
- **Minimização:** os hashes do `sub` e do e-mail, a remoção de `ProviderSubject` e o `DisplayName` cifrado reduzem o que fica exposto num vazamento.
- **Direitos do titular (art. 18):**
  - exportação: endpoint novo `GET /api/v1/account/export` com perfil, checklist, links (metadados) e vínculos (provedor apenas);
  - exclusão: já existe (`DeleteAccountCommand`); garantir que inclui snapshots e o crypto-shredding.
- **Retenção:**
  - links revogados/expirados: N dias;
  - refresh tokens: o job atual;
  - logs: 30–90 dias, sem dados sensíveis;
  - backups: prazo definido, com KEKs da época sob custódia.
- **Backups** cifrados com chave separada, acesso restrito e teste de restauração periódico.
- **RIPD** (relatório de impacto) recomendado. **Encarregado** e canal de contato publicados na `privacy-page`. Plano de incidentes com comunicação à ANPD (art. 48).

---

## 9. Fases

| Fase | Entrega | Riscos tratados | Rollback |
|---|---|---|---|
| 0 | Backup, custódia da v0, SEC-01, inventário, flags congeladas | R-12 | — |
| 1 | Envelope (dual-read; escrita `KCM1` por flag) para checklist, perfil e snapshot de perfil; migration 1 | R-01, R-02, R-03, R-04, R-17 | desligar `WriteEnvelope`; dual-read mantém a leitura |
| 2 | Re-cifragem preguiçosa + job com verificação; `LegacyPayload` | R-03, R-05 | script restaura `LegacyPayload` |
| 3 | Hash do `sub` (migration 2, lookup hash-first, lazy + backfill) | R-09 | lookup legado continua até a migration 5 |
| 4 | Snapshots + tokens com hash + soft revoke + expiração + rate limit + cabeçalhos + redação de logs (migration 3) | R-06, R-07, R-08, R-11, R-13 | FK nullable → leitura ao vivo continua para links sem snapshot |
| 5 | HMAC do e-mail, consentimento versionado, exportação LGPD, remoção do GIN (migration 4) | R-10, R-14 | colunas novas são aditivas |
| 6 | Limpeza destrutiva (migrations 5 e 6), após queries = 0 e backup | — | restaurar backup |
| 7 | Azure Key Vault + rotação de KEK em produção | R-03 | voltar para o provider de configuração |

---

## 10. Testes (resumo; detalhes no checklist)

- **Unidade (`KinkConsentManager.Core.Tests`):**
  - round-trip `KCM1`; adulteração de ciphertext, tag, nonce ou wrappedDek → falha; AAD trocada → falha;
  - dual-read de JSON puro, v0 (SDK) e `KCM1`;
  - versão de KEK desconhecida → erro controlado;
  - rewrap mantém o ciphertext;
  - `IdentifierHasher` (provider no input, versões de pepper).
- **Repositório:**
  - `GetByProviderSubjectAsync` hash-first + legado + preenchimento;
  - índice único `(Provider, ProviderSubjectHash)`;
  - lookup de share por hash com token Guid legado e base64url.
- **Integração (`KinkConsentManager.API.Tests`):**
  - links antigos continuam abrindo depois do backfill; editar o checklist não altera o snapshot;
  - revogado/expirado → 404 uniforme;
  - `429` nas políticas `auth`/`shared-public`;
  - cabeçalhos `no-store`/`noindex`/`no-referrer`;
  - token ausente nos logs.
- **Migração:**
  - job idempotente e retomável; divergência simulada não sobrescreve;
  - concorrência com `Version`;
  - restauração de backup + leitura com v0.
- **Cobertura:** manter as diretrizes de `docs/Backend/COVERAGE AND TEST/`.
