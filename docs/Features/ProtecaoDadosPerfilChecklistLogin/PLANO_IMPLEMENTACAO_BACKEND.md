# Plano de Implementação — Backend, em Ondas: Proteção de Dados do Perfil, Checklist e Login

**Projeto:** KinkConsentManager  
**Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (riscos R-xx) e a proposta enviada por e-mail (`PROPOSTA_SEGURANCA_LGPD_EMAIL.md`), que este plano substitui com os nomes reais  
**Data:** 08/12/2026 · **Status:** Planejado (revisão em ondas)  
**Stack:** .NET 10, EF Core + Npgsql (PostgreSQL/Supabase, schema `kink_consent`), `SmartCoreHub.Core.SDK`

**Convenção de nomes:**
- **(existente)** = classe, arquivo, coluna ou rota que já existe no repositório;
- **(nova)** = a criar; os nomes novos são sugestões e podem seguir as `PROJECT_GUIDELINES.md`;
- **(confirmar)** = ponto que a leitura do código sugere, mas que deve ser checado antes de implementar.

---

## 1. Regras que valem para todas as ondas

1. **Cada onda é entregável sozinha:** pode ir para produção, ficar estável e ser revertida sem depender da próxima.
2. **Aditivo primeiro (ondas 1 a 9):** uma onda só **adiciona** colunas, tabelas, índices, código e flags. Dual-read (lê o formato novo e o legado) e dual-write (ou escrita só no novo, atrás de flag). **Nenhuma coluna, índice, flag legada ou caminho de leitura legado é removido antes da Onda 10.**
3. **Migração só para colunas novas (decisão do usuário, D-10).** Toda onda grava o valor protegido (cifrado ou com hash) em **colunas novas** e **deixa as colunas legadas intactas** até a Onda 10 (expurgo final). Não há sobrescrita no mesmo lugar nem etapa de "neutralização" que destrua o legado antes do expurgo. **As colunas legadas são o único caminho de rollback.**
4. **Verificação obrigatória por linha:** os jobs de migração **verificam cada linha** antes de marcá-la como migrada (decifram a coluna nova e comparam com o legado, ou recalculam o hash e comparam), e cada linha tem um **marcador de status de migração** (`MigrationStatus`: 0 pendente, 1 migrado e verificado, 2 falhou) e a versão da chave usada. Jobs idempotentes e retomáveis. Não há backup de migração; se uma verificação falhar, a linha fica `2` e continua sendo lida pelo legado.
5. **Jobs de migração de dados** seguem o padrão de `RefreshTokenCleanupBackgroundService`/`RefreshTokenCleanupScheduler` (existentes): `BackgroundService` com lotes pequenos, idempotente, retomável, **compare-and-swap** (`ExecuteUpdateAsync` com `WHERE Id = @id AND <coluna> = <valor antigo>`), verificação antes do commit (decifra/recalcula e compara) e log só com `Id`/contagens, nunca conteúdo. Os jobs **não alteram** `Version` (token de concorrência do `UserKinkCheclist`) nem `UpdatedAt`.
6. **Segredos:** só nomes de configuração aparecem em código, docs e logs, nunca valores.
7. **Testes:** manter as diretrizes de `docs/Backend/COVERAGE AND TEST/` (cobertura já exigida no projeto). Os testes que montam configuração à mão (`DependencyInjectionGraphTests`, `ChecklistPayloadProtectorTests`, `UserKinkChecklistServiceTests`, `UserKinkChecklistShareProfileTests`) precisam receber as chaves novas (`KcmCrypto:*`).

### 1.1 Visão geral das ondas

| Onda | Tema | Depende de | Migration (só adiciona) | Colunas novas (legado intacto até a Onda 10) | Expurgo |
|---|---|---|---|---|---|
| 0 | Pré-requisitos: provedor de chaves e configuração, segredos fora do Git, decisões | — | — | — | — |
| **1** | Hash do identificador do login externo (`ProviderSubject`) + fundação de chaves (pepper e KEK) | 0 | `AddExternalLoginProviderSubjectHash` | `ProviderSubjectHash` + versão + status (também o hash do e-mail com pepper) | Onda 10 |
| **2** | Criptografia do checklist (`AnswersJson`) com DEK por registro | 0, 1 (fundação de chaves) | `AddChecklistEnvelopeColumns` | `AnswersJsonProtected` (+ formato, versão, status) | Onda 10 |
| **3** | Criptografia do perfil (`Metadata`) e do snapshot do link (`ProfileSnapshotJson`) | 2 | `AddProfileAndShareEnvelopeColumns` | `MetadataProtected`, `ProfileSnapshotProtected` (+ formato, versão, status) | Onda 10 |
| **4** | Nome do perfil (`DisplayName`) e apelido de login (`Login`) cifrados + índice cego | 1, 2, 3 | `AddAccountProtectionColumns` | `LoginProtected`, `LoginBlindIndex`, `DisplayNameProtected` | Onda 10 |
| **5** | Ajuste de tela para o tempo de expiração do compartilhamento (+ suporte no backend) | independente (pode ir em paralelo) | nenhuma | — | — |
| 6 | Snapshots imutáveis do checklist + revogação sem apagar a linha (o link continua sendo o `ShareToken` atual, em texto) | 2 | `AddChecklistSnapshots` | — | Onda 10 (colunas legadas de share) |
| 7 | Rate limit, cabeçalhos, redação de logs | — | nenhuma | — | — |
| 8 | Sessão e armazenamento no navegador (refresh token, chave do rascunho) | — | nenhuma | — | — |
| 9 | LGPD: consentimento, exportação, retenção, RIPD, IP da sessão | 4 | `AddUserConsents` | `CreatedByIp` (retenção) | — |
| **10** | **Expurgo final das colunas e caminhos legados** | 1 a 9 | **só remoções** | — | **todas** |

> **Observação sobre a numeração:** o pedido original listava as ondas 1, 2, 3, 4 e "sexta". Como não havia quinta, a de expiração da tela é a **Onda 5**. A Onda 0 (pré-requisitos) existe para deixar prontos o provedor de chaves, a configuração e as decisões antes da Onda 1.

### 1.2 Decisões

| ID | Decisão | Situação |
|---|---|---|
| D-01 | Expiração de link no plano Free? | **Resolvida (08/12/2026):** a escolha de expiração vale para **todos os planos** (ver D-09) |
| D-02 | Guardar o e-mail cifrado (`EmailProtected`)? Hoje o e-mail em texto **nunca** é guardado | Pendente. Recomendação: **não guardar** (minimização) |
| D-03 | Contas dormentes cujo `EmailHash` legado (SHA-256) nunca foi trocado pelo hash com pepper, porque o e-mail em texto não está no banco | **A confirmar:** remover o fallback legado só quando a contagem de linhas legadas for 0, ou definir uma política (prazo, aviso ao usuário) para as contas dormentes. Substitui a antiga D-03 sobre `EmailBlindIndex` |
| D-04 | ~~Janela de estabilização e retenção de backup~~ | **Removida:** não haverá backup de migração (D-10) |
| D-05 | **Apelido `Login` e nome do perfil `DisplayName` criptografados em repouso**; o backend decifra para exibir e devolve normalmente (HTTPS), sem criptografia no frontend | **Aceita (08/12/2026).** Onda 4: colunas novas `LoginProtected`, `LoginBlindIndex` (HMAC com pepper, para busca e unicidade) e `DisplayNameProtected`; legado intacto até a Onda 10 (D-10). Pontos que copiam o apelido fora das colunas cifradas: lista na Onda 4.1 |
| D-06 | **E-mail das contas de e-mail/senha:** continua guardado **só como hash** (sem e-mail em texto), mas o hash passa a ser **HMAC-SHA256 com pepper versionado** (mesmo provedor de chaves do hash do `sub`, Onda 1) | **Aceita (08/12/2026).** Substitui a decisão anterior "EmailHash mantido sem mudança" |
| D-07 | **Token de compartilhamento mantido sem hash** | **Aceita (08/12/2026).** A antiga Onda 6 saiu e o expurgo não remove tokens em texto |
| D-08 | **Azure Key Vault não será implementado agora**, mas o desenho deixa fácil implementar depois | **Aceita (08/12/2026).** Seção 2.5 |
| D-09 | **Compartilhamento por plano:** escolha de expiração para todos; **Free** = um único compartilhamento (novo link atualiza o mesmo registro: novo token substitui o anterior e a expiração escolhida, ou nenhuma); **Paid** = vários links, e os expirados/revogados ficam no histórico | **Aceita (08/12/2026).** Detalhes na Onda 5. Comportamento no downgrade Paid → Free: **a confirmar** (D-11) |
| D-10 | **Sem backup de migração:** só o processo de migração para colunas novas com os dados criptografados ou com hash; as colunas legadas ficam intactas até a Onda 10 e são o único rollback | **Aceita (08/12/2026)** |
| D-11 | Downgrade Paid → Free: o que fazer com os links do histórico | **A confirmar.** Padrão proposto: histórico fica **somente leitura**; só o link ativo mais recente continua ativo; os demais ativos são revogados (sem apagar a linha) |

---

## 2. Convenções transversais (usadas pelas ondas 1 a 9)

### 2.1 Configuração e provedores de chave

- **Seção nova `KcmCrypto`** (não confundir com a seção `DataProtection:KeysPath` do ASP.NET, que já existe no `appsettings`):
  - `KcmCrypto:Pepper:CurrentVersion` e `KcmCrypto:Pepper:Keys:{n}` (env `KcmCrypto__Pepper__Keys__1`);
  - `KcmCrypto:Kek:CurrentVersion` e `KcmCrypto:Kek:Keys:{n}` (env `KcmCrypto__Kek__Keys__1`);
  - a chave legada atual continua em `SecuritySettings:AesGcmSettings:Key` (env `SecuritySettings__AesGcmSettings__Key`) e vira a **v0 (somente leitura)**.
- **`IVersionedKeyProvider` (nova):** `GetCurrent(KeyKind)` / `Get(KeyKind, int version)`, onde `KeyKind` = `Pepper` | `Kek`. Implementação inicial `ConfigurationVersionedKeyProvider` (nova), que lê as chaves da seção `KcmCrypto` (configuração e variáveis de ambiente). Uma implementação com Azure Key Vault pode ser plugada depois só por DI, sem mudar quem chama (seção 2.5).
- **Chaves por finalidade (HKDF-SHA256):** um segredo por versão; as chaves de uso saem de `HKDF(segredo, info = finalidade)`. Finalidades: `external-login`, `email`, `login`, `kek-wrap`. Isso evita reutilizar o mesmo HMAC entre campos.
- **Desenho para troca futura (D-08):** as KEKs são sempre acessadas por operações de **embrulhar/desembrulhar DEK** (`WrapDek`/`UnwrapDek`) atrás da interface; nenhum código fora do provedor lê os bytes da KEK. O blob `KCM1` já guarda a versão da KEK (`kekVersion`, 2 bytes), então a troca de provedor não muda dados, schema nem formato. Para o pepper (HMAC) o provedor entrega a chave derivada por finalidade ou calcula o HMAC; a versão do pepper fica gravada nas colunas `*HashVersion`/`*BlindIndexVersion`.
- **Validação no startup:** falha rápida se faltar a versão corrente ou alguma versão referenciada (padrão do `ChecklistProtectionExtensions` existente).

### 2.2 `IdentifierHasher` (nova, em `Domain/Security`, ao lado do `EmailHashHelper` existente)

```csharp
// NOVA
public interface IIdentifierHasher
{
    // HMAC-SHA256(HKDF(pepper[v], purpose), canonicalInput) em hex (64 chars)
    string Compute(string purpose, string canonicalInput, int? pepperVersion = null);
    bool Verify(string purpose, string canonicalInput, string expectedHex, int pepperVersion);
}
```

- Entrada canônica: `"{provider}|{sub}"` (provider em minúsculas), `login` normalizado em minúsculas (como `NormalizedLogin`), 
- Comparação com `CryptographicOperations.FixedTimeEquals` (padrão já usado em `EmailHashHelper.VerifyEmail`).

### 2.3 Envelope (usado a partir da Onda 2) — resumo do formato `KCM1`

- **DEK** de 32 bytes por registro; dados com **AES-256-GCM** (`System.Security.Cryptography.AesGcm`, nonce 12, tag 16); DEK embrulhada pela **KEK** versionada, também com AES-256-GCM.
- **Valor armazenado:** a string `"KCM1:" + base64(bloco)` (dentro de uma string JSON, como o formato atual já faz no jsonb, então **o tipo das colunas não muda**).
- **Bloco:** `formatVersion(1) | compressionId(1) | kekVersion(2) | dekNonce(12) | dekTag(16) | wrappedDek(32) | dataNonce(12) | ciphertext | dataTag(16)`.
- **O algoritmo de compressão vai no cabeçalho** (`compressionId`: 0 nenhum, 1 Zstd). Por isso a leitura **não depende mais** de `ChecklistProtection:EnableCompress`, `EnableCryptography` nem `Compression:Algorithm`.
- **AAD** (dados autenticados, não cifrados): `kcm|{tipo}|{PayloadId}|{UserKinkId}|f{formatVersion}`. O `Id` do banco **não existe** na criação (`ValueGeneratedOnAdd`) e hoje o `Protect` roda antes do insert (`UserKinkChecklistService`, perto da linha 134). Por isso as tabelas ganham uma coluna **`PayloadId` (uuid, nova)** gerada pela aplicação, que entra no AAD. Copiar o bloco para outra linha faz a tag falhar.
- **Compressão antes da cifra** (cifrado não comprime).

### 2.4 Jobs e métricas

- Um único host `ProtectionMigrationBackgroundService` (novo) executa, em sequência, os jobs habilitados por flag. Cada job tem `Enabled`, `BatchSize` e `IntervalMinutes`.
- Métricas/consultas de progresso por onda (contagem por formato e por versão), listadas em cada onda.

---

### 2.5 Evolução futura: Azure Key Vault (não implementar agora)

Decisão do usuário (D-08): não vamos implementar o Azure Key Vault agora, mas o desenho deixa a troca simples.

- **Agora:** as chaves versionadas (pepper e KEK) ficam em configuração/variáveis de ambiente (`KcmCrypto:*`), lidas por `ConfigurationVersionedKeyProvider`.
- **Interface:** `IVersionedKeyProvider` oferece `GetCurrent`/`Get(version)` para o pepper e `WrapDek(dek)` / `UnwrapDek(wrappedDek, kekVersion)` para a KEK. Um `AzureKeyVaultKeyProvider` implementaria a mesma interface: o wrap/unwrap da DEK seria feito **dentro do Key Vault** (a KEK nunca sai dele), e o pepper seria lido como segredo na inicialização.
- **DI:** um único registro (`AddKcmCrypto`) escolhe a implementação por configuração, por exemplo `KcmCrypto:Provider = Configuration | AzureKeyVault`. Consumidores (`EnvelopePayloadCipher`, `IdentifierHasher`) não mudam.
- **Sem mudança de dados, schema ou formato:** o blob `KCM1` guarda `kekVersion`; os hashes guardam a versão do pepper. Para migrar, basta carregar as mesmas versões de chave no Key Vault (mesmo material de chave, mesma versão) e trocar o provedor. Se a KEK passar a ser gerada dentro do Key Vault (não exportável), é preciso reembrulhar as DEKs com `KekRewrapJob`, o que também não altera o texto cifrado dos dados.
- **Testes que protegem a troca:** testes de contrato da interface, rodados contra o provedor de configuração, que um provedor futuro precisa passar.

## Onda 0 — Pré-requisitos

**Objetivo:** deixar prontos o provedor de chaves, a configuração e as decisões antes da Onda 1. **Não há etapa de backup** (D-10): a migração grava em colunas novas e as colunas legadas ficam intactas até a Onda 10.

- **Provedor de chaves e configuração:** criar a seção `KcmCrypto` (pepper e KEK versionados, lidos de configuração/variáveis de ambiente) e `IVersionedKeyProvider` (seção 2.1), já preparado para um provedor Azure Key Vault futuro (seção 2.5).
- **Chave atual (v0):** o valor de `SecuritySettings:AesGcmSettings:Key` continua configurado, porque a leitura dos checklists legados depende dele até a Onda 10. Guardá-lo em local seguro com acesso restrito.
- **SEC-01:** `appsettings.Development.json` guarda valores em chaves sensíveis (nomes: `ConnectionStrings:DefaultConnection`, `TokenConfigurations:Secret`, `SecuritySettings:AesGcmSettings:Key`, `SmartCoreHub:NotificationDispatch:ApiKey`/`CryptographyKey`, `Authentication:Microsoft:ClientSecret`). Zerar os valores (placeholders vazios), usar `dotnet user-secrets` localmente e App Settings em produção. Se o arquivo foi para o Git, considerar essas credenciais **comprometidas** e rotacioná-las.
- **Inventário de formato** (somente leitura):
  ```sql
  SELECT left("AnswersJson"::text, 1) AS inicio, count(*) FROM kink_consent."UserKinkCheclists" GROUP BY 1;
  SELECT left("Metadata"::text, 1)    AS inicio, count(*) FROM kink_consent."UserKinkProfiles"   GROUP BY 1;
  SELECT count(*) FROM kink_consent."UserKinkExternalLogins";
  SELECT count(*) FROM kink_consent."UserKinks" WHERE "EmailHash" IS NOT NULL;
  ```
  `{` = JSON puro; `"` = string base64 (cifrada ou só comprimida).
- **Congelar** `ChecklistProtection:*` e `Compression:Algorithm` até o fim da Onda 2 (risco R-04).
- **Decisões:** registrar D-01 a D-11 (seção 1.2).

**Aceite:** provedor de chaves configurado e validado no startup; v0 testada (decifrar um checklist de homologação); nenhum segredo real no Git; decisões registradas.

---

## Onda 1 — Hash com pepper dos identificadores de login: `sub` externo e e-mail (`ProviderSubject` e `EmailHash`)

**Objetivo:** parar de guardar o `sub` do Google/Microsoft em texto e trocar o `EmailHash` (SHA-256 sem sal) das contas de e-mail/senha por um **HMAC-SHA256 com pepper versionado**. Os dois usam o **mesmo mecanismo** (mesmo `IdentifierHasher`, mesmo pepper versionado, mesma lógica de busca "hash novo primeiro, legado depois"), por isso ficam na mesma onda. (Riscos R-09 e R-10.)

**Por que na Onda 1 e não na Onda 4:** o pepper e o provedor de chaves nascem aqui; o e-mail continua sendo guardado só como hash (D-06) e não depende do envelope de criptografia das Ondas 2 e 3. A Onda 4 fica só com a cifragem do apelido e do nome do perfil.

**Dependências:** Onda 0.

### 1.1 Escopo backend

- **Fundação de chaves (aqui, porque o pepper é necessário já nesta onda):** `IVersionedKeyProvider` + `ConfigurationVersionedKeyProvider`, seção `KcmCrypto` e `IdentifierHasher` (seção 2). A parte de KEK é criada agora e só usada na Onda 2.
- **Algoritmo:** `HMAC-SHA256(HKDF(pepper[v], "external-login"), "{provider}|{sub}")`, hex de 64 caracteres. O provedor (`ExternalIdentityProvider`, existente: Google, Microsoft) entra no input.
- **Entidade `UserKinkExternalLogin` (existente):** novas propriedades `ProviderSubjectHash` (string?, 64) e `ProviderSubjectHashVersion` (short?). `ProviderSubject` passa a **nullable**.
- **`UserKinkExternalLoginConfiguration` (existente):** `ProviderSubject.IsRequired(false)`; novo índice único **filtrado** `(Provider, ProviderSubjectHash) WHERE ProviderSubjectHash IS NOT NULL` (`IX_UserKinkExternalLogins_Provider_ProviderSubjectHash`). O índice atual `(Provider, ProviderSubject)` **permanece** (no PostgreSQL, vários `NULL` não colidem).
- **`UserKinkExternalLoginRepository.GetByProviderSubjectAsync` (existente):**
  1. calcula o hash com o pepper atual e busca por `(Provider, ProviderSubjectHash)`;
  2. se não achar, tenta as versões de pepper anteriores ainda ativas;
  3. se não achar, busca a coluna legada `ProviderSubject` (comparação em texto, como hoje).
- **`ExternalAuthenticationService` (existente):**
  - `SignInLinkedAccountAsync`: quando o vínculo veio do caminho legado, grava `ProviderSubjectHash`/`Version` na coluna nova; **a coluna legada `ProviderSubject` não é alterada** (fica intacta até a Onda 10);
  - `CreateAccountAndSignInAsync`: contas novas gravam **só o hash**;
  - `LoginWithValidatedPrincipalAsync` continua validando `principal.Subject` (vazio ou > 255 → erro) antes do hash.
- **`ExternalLoginAccountService` (existente):** vincular (`LinkExternalLoginCommand`) grava só o hash e verifica conflito por hash (e pelo legado); desvincular (`UnlinkExternalLoginCommand`) e a **exclusão de conta com reautenticação externa** (`DeleteAccountRequestDto.ExternalProvider` + id token, `IAccountService.DeleteAccountAsync`) comparam por hash com fallback.
- **Logs:** nunca registrar `principal.Subject`. `UserKinkExternalLogin.ToString()` já omite o subject.
- **Job `ExternalLoginSubjectHashBackfill` (novo):** preenche o hash de todas as linhas com `ProviderSubject IS NOT NULL AND ProviderSubjectHash IS NULL` (o `sub` está na coluna legada, então **dá para migrar em lote** sem esperar o login). Lotes de 200, compare-and-swap, recalcula e confere antes de gravar; marca `MigrationStatus = 1` (migrado e verificado) ou `2` (falhou).

#### 1.1.1 Hash do e-mail com pepper (D-06)

- **O que existe hoje (verificado no código):** `UserKink.EmailHash` (`varchar(128)`, índice único filtrado `IX_UserKinks_EmailHash`) guarda `SHA-256` do e-mail normalizado, em hex **maiúsculo** (`EmailHashHelper.ComputeHash`, `Convert.ToHexString`). A coluna `Email` em texto foi removida pela migration `ReplaceEmailWithEmailHashLgpd`. **Não há e-mail em texto em nenhuma entidade, DTO de persistência ou coluna**; o e-mail só chega nas requisições (cadastro, login por e-mail, reenvio de ativação, recuperação de senha) e sai nos e-mails enviados.
- **Colunas novas em `UserKinks` (só adiciona):** `EmailHashPeppered varchar(64) NULL`, `EmailHashPepperedVersion smallint NULL`, `EmailHashMigrationStatus smallint NOT NULL DEFAULT 0` (0 pendente, 1 migrado e verificado, 2 falhou). Prefere-se **coluna nova** a reaproveitar `EmailHash`, porque a regra D-10 exige deixar o legado intacto até a Onda 10 (um único valor na mesma coluna não guardaria as duas formas). Índice único filtrado `IX_UserKinks_EmailHashPeppered` (`WHERE "EmailHashPeppered" IS NOT NULL`).
- **Algoritmo:** `HMAC-SHA256(HKDF(pepper[v], "email"), e-mail normalizado)`, hex de 64 caracteres (mesmo formato do legado). Finalidade `email` adicionada ao HKDF (seção 2.1).
- **Busca (login por e-mail, ativação, recuperação, existência):**
  1. calcula o hash com pepper da versão atual e busca em `EmailHashPeppered`;
  2. se não achar, tenta as versões de pepper anteriores ainda ativas;
  3. se não achar, calcula o SHA-256 legado (`EmailHashHelper`) e busca em `EmailHash`.
- **Preenchimento preguiçoso (não dá para migrar em lote, porque o e-mail em texto não está no banco):** quando a conta é encontrada pelo `EmailHash` legado e o usuário acabou de digitar o e-mail (login por e-mail, reenvio de ativação, recuperação de senha), grava `EmailHashPeppered` + versão e `EmailHashMigrationStatus = 1`. **A coluna legada `EmailHash` não é alterada.**
- **Cadastro:** contas novas gravam `EmailHashPeppered` (versão atual) **e** `EmailHash` legado (dual-write, para o rollback continuar funcionando enquanto o legado existir). `EmailHashMigrationStatus = 1`.
- **Unicidade no cadastro durante a transição:** verificar **as duas formas**: existe linha com `EmailHashPeppered` = HMAC atual (ou versões anteriores) **ou** com `EmailHash` = SHA-256 legado. Como os índices únicos são separados, a checagem cruzada é feita no serviço (`AuthenticationService`) antes do insert, e a violação de índice continua sendo tratada como conflito.
- **Contas externas** sem e-mail: `EmailHash` e `EmailHashPeppered` nulos; nada muda.
- **Contas dormentes:** quem nunca digitar o e-mail depois desta onda fica com `EmailHashMigrationStatus = 0`. Ver D-03 (política a confirmar) na Onda 10.

### 1.2 Escopo frontend

Nenhum. O fluxo de login externo (`auth-external-section`, `AuthService.loginExternal`) continua enviando o `id_token` e recebendo a sessão.

### 1.3 Migration (só adiciona) — `AddExternalLoginProviderSubjectHash`

```csharp
migrationBuilder.AddColumn<string>("ProviderSubjectHash", "UserKinkExternalLogins", schema: "kink_consent",
    type: "character varying(64)", maxLength: 64, nullable: true);
migrationBuilder.AddColumn<short>("ProviderSubjectHashVersion", "UserKinkExternalLogins", schema: "kink_consent", nullable: true);
migrationBuilder.CreateIndex("IX_UserKinkExternalLogins_Provider_ProviderSubjectHash", "UserKinkExternalLogins",
    new[] { "Provider", "ProviderSubjectHash" }, schema: "kink_consent", unique: true,
    filter: "\"ProviderSubjectHash\" IS NOT NULL");
```

Migration adicional (só adiciona) **`AddUserKinkEmailHashPeppered`** (pode ser a mesma migration): em `UserKinks`, `EmailHashPeppered varchar(64) NULL`, `EmailHashPepperedVersion smallint NULL`, `EmailHashMigrationStatus smallint NOT NULL DEFAULT 0`, índice único filtrado `IX_UserKinks_EmailHashPeppered`. Em `UserKinkExternalLogins`, `MigrationStatus smallint NOT NULL DEFAULT 0`.

Nada é removido: a coluna `ProviderSubject`, o índice `IX_UserKinkExternalLogins_Provider_ProviderSubject`, `EmailHash` e `IX_UserKinks_EmailHash` continuam (**saem na Onda 10**).

### 1.4 Migração dos dados existentes (sem perda)

1. Deploy com `KcmProtection:ExternalLogin:Enabled = true` e `KcmProtection:EmailHash:Enabled = true`: novos logins, cadastros e o backfill preenchem as **colunas novas**; as colunas legadas **não são alteradas**.
2. **`sub` externo (dá para migrar em lote):** o `sub` está na coluna legada, então o job `ExternalLoginSubjectHashBackfill` calcula o hash de todas as linhas, **recalcula e compara** antes de marcar `MigrationStatus = 1`.
3. **E-mail (só caminho preguiçoso):** o e-mail em texto não está no banco, então o hash com pepper só pode ser calculado quando o usuário digita o e-mail (login por e-mail, ativação, recuperação) ou no cadastro. Não há job em lote.
4. Acompanhamento:
   ```sql
   SELECT count(*) FILTER (WHERE "ProviderSubject" IS NOT NULL AND "MigrationStatus" <> 1) AS sub_pendente,
          count(*) FILTER (WHERE "MigrationStatus" = 2) AS sub_falhou
   FROM kink_consent."UserKinkExternalLogins";
   SELECT count(*) FILTER (WHERE "EmailHash" IS NOT NULL AND "EmailHashMigrationStatus" <> 1) AS email_legado_pendente,
          count(*) FILTER (WHERE "EmailHashMigrationStatus" = 2) AS email_falhou
   FROM kink_consent."UserKinks";
   ```
5. As colunas legadas só serão removidas na Onda 10, quando as pré-condições forem 0 (e, para o e-mail, conforme a política D-03 das contas dormentes).

### 1.5 Flags e rollback

- `KcmProtection:ExternalLogin:Enabled`, `:Backfill:Enabled/BatchSize/IntervalMinutes`; `KcmProtection:EmailHash:Enabled` (busca pepper primeiro, grava a coluna nova).
- **Rollback:** desligar as flags. O código volta a ler e gravar as colunas legadas (`ProviderSubject`, `EmailHash`), que **estão intactas**. As colunas novas ficam sem uso e podem ser ignoradas. Como o cadastro faz dual-write, contas criadas durante a onda também têm o legado preenchido. Não há backup de migração (D-10).

### 1.6 Testes

- `IdentifierHasher`: mesmo `sub` e provedor → mesmo hash; provedor diferente → hash diferente; pepper diferente → hash diferente; versão desconhecida → erro controlado.
- Repositório: hash primeiro; fallback legado; índice único impede duas contas com o mesmo `(Provider, hash)`.
- Serviço: login de vínculo legado preenche o hash novo sem alterar o legado; conta nova grava o hash; vincular, desvincular e excluir conta por hash.
- E-mail: busca pepper primeiro e SHA-256 legado depois; login por e-mail, ativação e recuperação preenchem `EmailHashPeppered` da conta legada; cadastro grava as duas formas; unicidade no cadastro considera as duas; `EmailHash` legado inalterado; contas externas sem e-mail.
- Backfill: idempotente, retomável, conflito de concorrência não sobrescreve.
- Logs sem `sub`.
- Atualizar `ExternalAuthApiIntegrationTests`, `ExternalAuthenticationServicesTests` e `DependencyInjectionGraphTests` (existentes).

### 1.7 Critérios de pronto

Logins Google/Microsoft e por e-mail funcionam para contas antigas e novas; `sub_pendente = 0` e `sub_falhou = 0`; `email_legado_pendente` medido (caminho preguiçoso) e `email_falhou = 0`; nenhum `sub` ou e-mail em log; testes verdes; colunas legadas intactas.

---

## Onda 2 — Criptografia do checklist (`AnswersJson`)

**Objetivo:** trocar a chave única por **DEK por registro** com KEK versionada e AAD, com formato que se descreve sozinho. (Riscos R-03, R-04, R-05.)

**Dependências:** Ondas 0 e 1 (fundação de chaves).

### 2.1 Escopo backend

- **`IChecklistPayloadProtector` / `ChecklistPayloadProtector` (existentes):**
  - mantém `Protect`/`Unprotect`, e ganha sobrecargas com `PayloadContext` (novo: tipo + `PayloadId` + `UserKinkId`);
  - **escrita:** sempre `KCM1` (envelope), **independente** de `ChecklistProtection:EnableCryptography`/`EnableCompress`, atrás da flag `KcmProtection:Checklist:EnvelopeWrite`;
  - **leitura:** dual-read (abaixo).
- **`EnvelopePayloadCipher` (nova):** `Encrypt(bytes, aad)` e `Decrypt(blob, aad)` conforme a seção 2.3. A KEK vem de `IVersionedKeyProvider`.
- **`LegacyPayloadReader` (nova, extraída do `Unprotect` atual):** lê o formato antigo **sem depender das flags**:
  1. texto começa com `{` → JSON puro;
  2. string base64: os bytes começam com o *magic* do Zstd (`28 B5 2F FD`) → só comprimido, descomprime;
  3. senão, tenta decifrar com a chave **v0** (`ICryptoService.DecryptBytes` do SDK e a chave de `ChecklistPayloadProtector.ResolveConfiguredKey`); se o resultado começar com o magic do Zstd, descomprime; senão é UTF-8;
  4. falha → `PayloadUnreadableException` (nova), sem conteúdo na mensagem.
  
  *(confirmar)* O formato exato do `ICryptoService.EncryptBytes` vem do SDK: validar o passo 3 com amostras geradas pelo código atual (fixtures "golden") antes do deploy.
- **`UserKinkChecklistService` (existente):** passa o `PayloadContext` em todos os `Protect`/`Unprotect` (criação, upsert, leitura atual, geração de share, leitura pública `GetSharedChecklistByTokenAsync`, `ChecklistCompletionService`). Como o `Id` não existe na criação, o serviço gera o `PayloadId` antes do insert.
- **`SharedChecklistCacheService` (existente):** o cache guarda o `AnswersJson` já protegido; a entrada precisa levar `PayloadId` e `UserKinkId` para montar o AAD *(confirmar)*.
- **Job `ChecklistReencryptionJob` (novo):** `WHERE "PayloadFormat" = 0`, lotes de 200, por `Id` crescente:
  1. lê o valor legado;
  2. lê pelo `LegacyPayloadReader` e valida o JSON;
  3. cifra em `KCM1`;
  4. **decifra o resultado e compara** com o texto original;
  5. **só se a comparação bater**, grava o `KCM1` na **coluna nova `AnswersJsonProtected`** com compare-and-swap, `KekVersion` e `MigrationStatus = 1` (migrado e verificado). Se não bater, `MigrationStatus = 2` (falhou) e nada mais muda.
  
  **A coluna legada `AnswersJson` não é alterada pelo job** (D-10). Ela continua sendo atualizada apenas pelas gravações normais do usuário enquanto o dual-write estiver ligado (ver 2.4).
  
  Falhas: registra só `Id` e motivo e segue.
- **Re-cifragem preguiçosa:** todo upsert de checklist já grava `KCM1`.
- **Ajustes:** rejeitar JSON puro na **escrita** (R-05).

### 2.2 Escopo frontend

Nenhum (o contrato `UserKinkChecklistDto.AnswersJson` não muda: o servidor devolve o JSON já decifrado).

### 2.3 Migration (só adiciona) — `AddChecklistEnvelopeColumns`

Em `UserKinkCheclists`:
- `PayloadId uuid NOT NULL DEFAULT gen_random_uuid()` (as linhas antigas recebem um valor automaticamente);
- `AnswersJsonProtected jsonb NULL` (**coluna nova** com o `KCM1`; mesmo tipo de `AnswersJson`);
- `PayloadFormat smallint NOT NULL DEFAULT 0` (0 = ainda não migrado, 1 = `KCM1` presente na coluna nova);
- `KekVersion smallint NULL`;
- `MigrationStatus smallint NOT NULL DEFAULT 0` (0 pendente, 1 migrado e verificado, 2 falhou).

O índice GIN `IX_UserKinkCheclists_AnswersJson_Gin` **permanece** (a remoção fica na Onda 10; ele é inútil sobre texto cifrado, mas só custa escrita).

### 2.4 Migração dos dados existentes (sem perda)

1. Deploy com dual-read (**só leitura**), conferindo que todo registro atual é lido (job de verificação em modo `DryRun`, que lê tudo e só conta).
2. Ligar a escrita nova: **dual-write**. Toda gravação do usuário escreve o `KCM1` em `AnswersJsonProtected` **e** mantém `AnswersJson` no formato legado atual, para o rollback continuar funcionando. Uma edição do usuário depois da migração atualiza as duas colunas e refaz a verificação.
3. Ligar o `ChecklistReencryptionJob` (migra as linhas antigas para a coluna nova, com verificação por linha).
4. Progresso:
   ```sql
   SELECT "MigrationStatus", "KekVersion", count(*) FROM kink_consent."UserKinkCheclists" GROUP BY 1,2;
   ```
5. Quando `MigrationStatus = 1` em todas as linhas (pendentes e falhas = 0): conferir uma amostra por leitura. A coluna legada `AnswersJson` fica intacta até a Onda 10.

A chave v0 **continua** configurada (a leitura legada só some na Onda 10).

### 2.5 Flags e rollback

- `KcmProtection:Checklist:EnvelopeWrite`, `:Reencryption:Enabled/BatchSize/IntervalMinutes`, `:Reencryption:DryRun`.
- **Rollback:** desligar a escrita nova e o job. A leitura volta a usar a coluna legada `AnswersJson`, que **está intacta** (o dual-write a manteve atualizada). A coluna nova fica sem uso. Não há backup de migração (D-10). **Não** reverter o deploy para uma versão anterior à Onda 2 se o dual-write tiver sido desligado antes.

### 2.6 Testes

- Round-trip `KCM1` (com e sem compressão); adulterar 1 byte (ciphertext, tag, nonce, `wrappedDek`) → falha; AAD de outro registro → falha.
- Dual-read: JSON puro, só comprimido, v0 cifrado (fixtures *golden*), `KCM1`. A leitura funciona **com as flags em qualquer combinação**.
- KEK desconhecida → erro controlado.
- Job: idempotente, retomável, divergência não sobrescreve, concorrência (edição do usuário durante o job) não é perdida.
- Integração: `ChecklistsApiIntegrationTests` e `RefreshTokenCleanupSupabaseSmokeTests`-style smoke contra o Supabase de homologação.
- Atualizar `ChecklistPayloadProtectorTests` e `UserKinkChecklistServiceTests`.

### 2.7 Critérios de pronto

`MigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); amostra de leitura OK; nenhuma exceção de decifragem nos logs por 7 dias; chave v0 guardada; coluna legada `AnswersJson` intacta e rollback por flag testado em homologação.

### 2.8 Rotação da KEK (mantida, sem Azure Key Vault)

- **`KekRewrapJob` (novo):** desembrulha a DEK com a KEK antiga e a embrulha com a nova, pelo provedor de chaves, e atualiza `KekVersion`; **o texto cifrado dos dados não muda**.
- **Rotação:** adicionar `KcmCrypto:Kek:Keys:{n+1}`, mudar `CurrentVersion`, rodar o job, acompanhar por `SELECT "KekVersion", count(*) ... GROUP BY 1` em cada tabela com envelope.
- **Retirada de uma KEK** só quando a contagem de registros que a usam for 0. Escrow e recuperação (KEKs, v0 e peppers em local seguro separado com acesso duplo) com procedimento de restauração testado.
- **Sem migration.** A mesma rotação funciona com o provedor de configuração ou, no futuro, com Azure Key Vault (seção 2.5).

---

## Onda 3 — Criptografia do perfil (`Metadata` e `ProfileSnapshotJson`)

**Objetivo:** cifrar o que hoje está **só comprimido** (base64 + Zstd, reversível por quem tiver o banco). (Riscos R-01 e R-02.)

**Dependências:** Onda 2 (envelope).

### 3.1 Escopo backend

- **`UserKinkProfile.Metadata` (existente):** hoje o EF usa `HasConversion(ProfileJsonPayloadSerializer.SerializeCompressed/Deserialize)` na coluna `Metadata`. **Coluna nova `MetadataProtected`** (jsonb, `KCM1`), gravada e lida por `IProfilePayloadProtector` (novo) em `UserKinkProfileRepository`/`UserKinkProfileService`. **A coluna legada `Metadata` fica intacta** (D-10) e continua sendo gravada no formato atual enquanto o dual-write estiver ligado. Leitura: usa `MetadataProtected` quando `MigrationStatus = 1`; senão, a legada.
- **AAD do perfil:** `kcm|profile|{UserKinkId}|{UserKinkId}|f1` (o perfil é 1:1 com o usuário, índice único `IX_UserKinkProfiles_UserKinkId`).
- **`UserKinkChecklistShare.ProfileSnapshot` (existente):** coluna nova **`ProfileSnapshotProtected`** (jsonb, `KCM1`) + `PayloadId` da share no AAD; a coluna legada `ProfileSnapshotJson` fica intacta (`kcm|profile-snapshot|{PayloadId}|{UserKinkId}|f1`). `SharedProfileSnapshot.FromProfile` e `ToPublicDto` continuam operando em objetos em memória.
- **Leitura legada:** `ProfileJsonPayloadSerializer.Deserialize` (existente) já aceita JSON puro e "base64 + Zstd" e continua sendo o caminho legado; o formato novo é `KCM1`.
- **Job `ProfilePayloadReencryptionJob` (novo):** como o da Onda 2, para `UserKinkProfiles` e `UserKinkChecklistShares` (`ProfileSnapshotJson IS NOT NULL`), com verificação (decifra e compara o objeto serializado).
- **Rollback:** as colunas legadas (`Metadata`, `ProfileSnapshotJson`) ficam intactas e são o rollback: desligar a flag de escrita nova e ler o legado. Não há job reverso nem backup de migração (D-10).
- **Dado novo vindo do cache:** `SharedChecklistCacheService` não guarda o snapshot de perfil cru *(confirmar)*.

### 3.2 Escopo frontend

Nenhum (os DTOs `UserKinkProfileDto` e `SharedProfilePublicDto` não mudam).

### 3.3 Migration (só adiciona) — `AddProfileAndShareEnvelopeColumns`

- `UserKinkProfiles`: `MetadataProtected jsonb NULL` (nova), `PayloadFormat smallint NOT NULL DEFAULT 0`, `KekVersion smallint NULL`, `MigrationStatus smallint NOT NULL DEFAULT 0`.
- `UserKinkChecklistShares`: `ProfileSnapshotProtected jsonb NULL` (nova), `PayloadId uuid NOT NULL DEFAULT gen_random_uuid()`, `ProfileSnapshotFormat smallint NOT NULL DEFAULT 0`, `ProfileSnapshotKekVersion smallint NULL`, `ProfileSnapshotMigrationStatus smallint NOT NULL DEFAULT 0`.

### 3.4 Migração dos dados existentes (sem perda)

1. Deploy com dual-read e `Profile:EnvelopeWrite = false`.
2. Ligar a escrita nova em **dual-write** (coluna nova + legada); ligar o job, que grava a coluna nova e só marca `MigrationStatus = 1` depois de decifrar e comparar com o legado.
3. Progresso:
   ```sql
   SELECT "PayloadFormat", count(*) FROM kink_consent."UserKinkProfiles" GROUP BY 1;
   SELECT "ProfileSnapshotFormat", count(*) FROM kink_consent."UserKinkChecklistShares" WHERE "ProfileSnapshotJson" IS NOT NULL GROUP BY 1;
   ```
4. Quando `MigrationStatus = 1` em todas as linhas das duas tabelas (pendentes e falhas = 0): a coluna legada continua intacta; o caminho de leitura legada e as colunas legadas saem só na Onda 10.

### 3.5 Flags e rollback

- `KcmProtection:Profile:EnvelopeWrite`, `:Reencryption:Enabled/BatchSize/IntervalMinutes`.
- Rollback: desligar a escrita nova e o job; a leitura volta às colunas legadas, intactas. Não voltar o deploy para antes da Onda 3 se o dual-write tiver sido desligado.

### 3.6 Testes

- Round-trip do perfil completo (todos os campos de `UserKinkProfileMetadata`: papéis, tolerância à dor, experiências, `RelationshipTypes`, `Locations`, `InterestCategories`, `IncludeProfileInShareByDefault`, `CustomText`).
- Leitura de fixtures legadas (JSON puro e comprimido).
- Snapshot do link: criar share com perfil, ler publicamente, editar o perfil e conferir que o snapshot não muda.
- Job: idempotência, retomada, verificação por linha, coluna legada inalterada.
- Atualizar `UserKinkProfileServiceTests`, `ProfilesApiIntegrationTests`, `ShareProfileApiIntegrationTests`, `ProfileMetadataJsonOptionsTests` e `UserKinkChecklistShareProfileTests`.

### 3.7 Critérios de pronto

`MigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); amostra legível; coluna nova sem conteúdo legível; colunas legadas intactas; testes verdes.

---

## Onda 4 — Nome do perfil e dados de login cifrados

**Objetivo:** cifrar **em repouso** o apelido de login e o nome de exibição do perfil, só para não persistir dados sensíveis sem criptografia (D-05). **Para exibir, o backend decifra e devolve normalmente**; a comunicação é HTTPS e o frontend mostra como hoje, sem criptografia no cliente. O login, a unicidade e a recuperação de conta continuam funcionando por um **índice cego** (HMAC com pepper).

**Dependências:** Ondas 1 (pepper), 2 e 3 (envelope).

### 4.1 O que "login" cobre aqui (decisão com base no código)

| Dado | Onde está hoje | O que a Onda 4 faz |
|---|---|---|
| **Apelido de login** `UserKink.Login` e `NormalizedLogin` (50 caracteres; índices únicos `IX_UserKinks_Login` e `IX_UserKinks_NormalizedLogin`) | texto em `UserKinks`; usado em `UserKinkRepository` (busca/existência por `NormalizedLogin`), no `claim login` do JWT (`JwtTokenService`), nos e-mails (`user.Login` em ativação e recuperação), no `Owner` público de links (`UserKinkChecklistService`, fallback do `DisplayName`) e no cache (`OwnerLogin`) | **`LoginProtected`** (envelope, AAD com `PayloadId`), coluna nova, e **`LoginBlindIndex`** = HMAC(`login`, `NormalizedLogin`) com pepper, **único**, coluna nova usada nas buscas e na unicidade. O backend decifra `LoginProtected` para exibir e para os usos que precisam do texto (JWT, e-mails, `Owner`) |
| **E-mail** `UserKink.EmailHash` (SHA-256 **sem sal**) | só o hash existe; o e-mail em texto nunca é guardado | **Tratado na Onda 1** (hash com pepper em coluna nova `EmailHashPeppered`, D-06). Esta onda não mexe no e-mail |
| **Nome do perfil** `UserKinkProfile.DisplayName` (80 caracteres, texto) | `UserKinkProfiles`; vai para o snapshot do link e para o `Owner` público | **`DisplayNameProtected`** (envelope, junto do `PayloadId` do usuário) |
| `ProviderSubject` | Onda 1 | — |
| `PasswordHash`, `TemporaryPasswordHash`, `ActivationTokenHash`, `TokenHash` do refresh | já são BCrypt ou hash de token aleatório | **ficam como estão** |
| `CreatedByIp` do refresh token | texto com retenção | Onda 9 |

**Onde o apelido e o nome aparecem fora das colunas cifradas (verificado no código; itens a tratar):**

| Onde | O que foi encontrado | Tratamento proposto |
|---|---|---|
| JWT (`JwtTokenService.GenerateAccessToken`) | claim `login` com o apelido; `BuildStandardAccessClaims(user.Id, user.Login, ...)` também recebe o apelido (o claim de e-mail é removido) | Manter por ora (o token é assinado, não cifrado, e trafega por HTTPS). Item a decidir: tirar o apelido do token e buscá-lo no backend quando a tela precisar |
| Sessão no navegador (`auth.service.ts`, `kcm_auth_session_v1` em `localStorage`) | `PersistedAuthSession` guarda `user` (`AuthUser.login`), `accessToken` e `refreshToken` | Onda 8 (sessão): reduzir o que fica no `localStorage` |
| Cache do link público (`SharedChecklistCacheEntry.OwnerLogin`) | guarda o apelido em memória | Preencher com o valor decifrado; cache só em memória |
| Nome público do dono (`ResolvePublicOwnerNameAsync`) | `DisplayName` do perfil; se vazio, o `Login` | Usar os valores decifrados das colunas novas |
| Snapshot de perfil do link (`SharedProfileSnapshot.DisplayName`, coluna `ProfileSnapshotJson`) | copia o `DisplayName` para o snapshot | Coberto pela Onda 3 (snapshot cifrado em coluna nova) |
| E-mails de ativação e recuperação (`AccountEmailDispatchService`, parâmetro `Login` do template) | usa o apelido | Usar o valor decifrado |

Observação neutra: os valores decifrados para exibição, e os campos que carregam o apelido (claim `login` do JWT, sessão no navegador, `Owner` público), continuam expostos em trânsito e na sessão; a proteção desta onda é **em repouso**.

### 4.2 Escopo backend

- **`UserKink` (existente):** novas propriedades `PayloadId` (Guid), `LoginProtected`, `LoginBlindIndex`, `LoginBlindIndexVersion`, `ProtectionFormat` e `KekVersion`. `SetLogin` passa a preencher também `LoginBlindIndex` e `LoginProtected` (via serviço, porque a entidade não deve conhecer chaves). `SetEmail` e o `EmailHash` **não mudam** nesta onda (o e-mail é da Onda 1).
- **`UserKinkRepository` (existente):**
  - `GetByLoginAsync` / `ExistsByLoginAsync` / variantes `IsActive`: busca por `LoginBlindIndex` primeiro e, se não achar, por `NormalizedLogin` (legado);
  - `GetByEmailAsync` / `ExistsByEmailAsync` / variantes por e-mail: **sem mudança nesta onda** (a busca por e-mail com pepper é da Onda 1).
- **`AuthenticationService` (existente):** cadastro grava os campos protegidos do apelido e a versão protegida; login por apelido usa os novos campos; login por e-mail, ativação e recuperação de senha seguem a Onda 1.
- **`ExternalAuthenticationService.CreateAccountAndSignInAsync` (existente):** o login gerado (`GeneratedLoginFactory`) também grava os campos protegidos; `EmailHash = null` continua.
- **`ExternalLoginAccountService` (existente, troca de login perto das linhas 296-299):** recalcula `LoginBlindIndex` e `LoginProtected`.
- **`JwtTokenService` (existente):** o `claim login` passa a vir do valor decifrado (ou do legado enquanto existir).
- **`UserKinkProfileService` (existente, `request.DisplayName.Trim()`):** grava `DisplayNameProtected`. A leitura do `Owner` público e `SharedProfileSnapshot.FromProfile` usam o valor decifrado.
- **Troca de pepper dos índices:** o **login** pode ser recalculado (o texto está em `LoginProtected`). Por isso as buscas aceitam até 2 versões ativas.
- **Jobs (novos):**
  - `AccountProtectionBackfillJob`: para cada `UserKinks` com `LoginBlindIndex IS NULL`, calcula `LoginBlindIndex` e `LoginProtected` a partir de `Login` (campo completo hoje) e, para `UserKinkProfiles`, `DisplayNameProtected` a partir de `DisplayName`; conflito de unicidade (não deve existir, pois o `NormalizedLogin` já é único) é registrado só com `Id`;
- **Dados semeados:** `UserKinkMockData` (`SeedAdminEmailHash`, `SeedUserKinkEmailHash`, logins `admin` e `user.kink`) é aplicado por `UserKinkDataSeeder.Seed` com `HasData` na migration `AddUserKinkSeedData`. O backfill atualiza essas linhas como as demais; **não** alterar o `HasData` antes da Onda 10 (para o EF não gerar `UpdateData` que sobrescreva valores).

### 4.3 Escopo frontend

Nenhum.

### 4.4 Migration (só adiciona) — `AddAccountProtectionColumns`

- `UserKinks`: `PayloadId uuid NOT NULL DEFAULT gen_random_uuid()`, `LoginProtected text NULL`, `LoginBlindIndex varchar(64) NULL`, `LoginBlindIndexVersion smallint NULL`, `ProtectionFormat smallint NOT NULL DEFAULT 0`, `KekVersion smallint NULL`, `LoginMigrationStatus smallint NOT NULL DEFAULT 0` (0 pendente, 1 migrado e verificado, 2 falhou).
- Índices únicos filtrados: `IX_UserKinks_LoginBlindIndex` (`WHERE "LoginBlindIndex" IS NOT NULL`)
- `UserKinkProfiles`: `DisplayNameProtected text NULL`, `DisplayNameMigrationStatus smallint NOT NULL DEFAULT 0`.
- Os índices `IX_UserKinks_Login`, `IX_UserKinks_NormalizedLogin` e `IX_UserKinks_EmailHash` **permanecem**.

### 4.5 Migração dos dados existentes (sem perda)

1. Deploy com `KcmProtection:Account:LoginBlindIndex = true` e `EncryptDisplayName = true` (gravam as colunas novas **e** mantêm as legadas, **dual-write**).
2. Backfill do apelido e do `DisplayName`; acompanhar:
   ```sql
   SELECT "LoginMigrationStatus", count(*) FROM kink_consent."UserKinks" GROUP BY 1;
   SELECT "DisplayNameMigrationStatus", count(*) FROM kink_consent."UserKinkProfiles" GROUP BY 1;
   ```
3. O job verifica cada linha antes de marcar `= 1`: decifra `LoginProtected` e compara com `Login`; recalcula `LoginBlindIndex` a partir do valor decifrado; decifra `DisplayNameProtected` e compara com `DisplayName`. As colunas legadas (`Login`, `NormalizedLogin`, `DisplayName`) **ficam intactas** até a Onda 10; não há etapa de neutralização (D-10).
4. As colunas só são removidas na Onda 10.

### 4.6 Flags e rollback

- `KcmProtection:Account:LoginBlindIndex`, `:EncryptDisplayName`, `:Backfill:*`.
- **Rollback:** desligar as flags; o código volta a ler as colunas legadas `Login`, `NormalizedLogin` e `DisplayName`, que estão intactas (o dual-write as manteve atualizadas). Não há backup de migração (D-10).

### 4.7 Testes

- Login por apelido para contas antigas (campos legados) e novas (só índice cego); login por e-mail inalterado (`EmailHash`); unicidade (`NormalizedLogin` já único + índice cego único); caixa alta/baixa.
- JWT com `claim login` correto; e-mails de ativação/recuperação com o apelido correto; `Owner` público com `DisplayName` ou fallback.
- Troca de login (`ChangeLoginCommand`) atualiza índices.
- Backfill idempotente; contas externas sem e-mail e sem senha.
- Atualizar `AuthenticationServiceTests`, `UserKinkRepositoryTests`, `EmailHashHelperTests` (mantido), `AuthApiIntegrationTests`, `AuthControllerTests`.

### 4.8 Critérios de pronto

`LoginMigrationStatus = 1` e `DisplayNameMigrationStatus = 1` em todas as linhas (pendentes e falhas = 0); login, ativação e recuperação funcionando para contas antigas e novas; apelido e nome de exibição exibidos normalmente (decifrados pelo backend); colunas legadas intactas.

---

## Onda 5 — Expiração do compartilhamento e regra de um link (Free) ou vários (Paid)

**Objetivo:** liberar a escolha de expiração para **todos os planos** (D-01, D-09) e deixar claro o comportamento de "gerar novo link": no **Free** o mesmo registro é atualizado (novo token substitui o anterior); no **Paid** cada novo link é um registro novo e os expirados/revogados ficam no histórico.

**Dependências:** nenhuma (pode ser feita em paralelo às ondas 1 a 4).

### 5.1 O que já existe (código atual, verificado)

- **Tabela `UserKinkChecklistShares`:** uma linha por link (`ShareToken` Guid obrigatório, `ExpiresAtUtc`, `RevokedAtUtc`, `IsActive`, `Label`, `IncludeProfile`, `ProfileSnapshotJson`). **Não há restrição única por usuário**: os índices são `IX_UserKinkChecklistShares_ShareToken` (único), `IX_UserKinkChecklistShares_UserKinkId`, `..._UserKinkCheclistId` e `..._UserKinkId_IsActive`. Ou seja, **a tabela já comporta um ou vários links por usuário**; a regra de quantidade é do serviço.
- **Geração (`UserKinkChecklistService.GenerateShareTokenAsync`):**
  - se existe share **ativa** no checklist e `Regenerate = false`, devolve a existente (ou só troca `IncludeProfile`);
  - se existe share ativa e `Regenerate = true`, **atualiza a mesma linha** com `ShareToken = Guid.NewGuid()`, aplica a expiração se o plano permitir e invalida o cache do token anterior;
  - se **não** existe share ativa (inclusive quando a anterior **expirou**, porque `GetActiveByChecklistIdAsync` ignora expiradas), chama `CreateShareUnderPlanLimitsAsync`, que **insere uma linha nova**.
  - **Consequência:** hoje, depois de expirar, "compartilhar de novo" **cria outra linha**, e a expirada fica na tabela. Isso contraria a regra do Free (um único registro) e é o ponto a ajustar.
- **Limite por plano:** `ChecklistSharePlanLimitService.GetMaxActiveSharesAsync` devolve **sempre** `FreePlanMaxShares = 1`, e `CanEditShareMetadataAsync` é `maxShares > 1`, logo **hoje é sempre `false`**: a expiração e o rótulo ficam bloqueados para todos, e o plano Paid ainda não tem tratamento próprio *(confirmar se há outra regra de plano em outro ponto)*.
- **Revogação:** `RevokeActiveByChecklistIdAsync` / `RevokeAllActiveByUserKinkIdAsync` **apagam a linha**. A migration `PurgeInactiveChecklistShares` apagou linhas com `IsActive = FALSE` ou `RevokedAtUtc` preenchido.
- **Expiração:** presets `none`, `30`, `60`, `90`, `custom` (`ChecklistShareExpiresPresets`); `ExpiresAtUtc` filtrado nas consultas públicas.

### 5.2 Escopo backend

**Expiração para todos (D-01):**
- Remover o bloqueio por plano da expiração: `RequestsExpirationChoice(...) && !canEditMetadata` deixa de recusar; `ApplyExpirationIfAllowed` e `ResolveExpirationIfAllowed` aplicam a expiração sem checar plano. A flag `ChecklistSharing:Expiration:AllowOnFreePlan` **não é mais necessária**. Se o rótulo (`Label`) continuar restrito ao pago, separar as duas permissões *(confirmar)*.
- **Novos presets curtos:** `ChecklistShareExpiresPresets` ganha `Days1` (`"1"`) e `Days7` (`"7"`). **Limites:** `custom` no mínimo daqui a 1 hora e no máximo `ChecklistSharing:Expiration:MaxDays` (padrão 365). **"Sem expiração"** = `none` → `ExpiresAtUtc = NULL`.

**Free: um único registro de compartilhamento (D-09):**
- `GenerateShareTokenAsync` passa a procurar a share do usuário **incluindo expiradas e revogadas** (novo método `GetLatestByUserKinkIdAsync`, sem os filtros de ativo/expirado). Se existir, **atualiza a mesma linha**: `ShareToken = Guid.NewGuid()` (o link anterior para de funcionar na hora), `ExpiresAtUtc` = valor escolhido ou `NULL` (sem expiração), `RevokedAtUtc = NULL`, `IsActive = true`, e invalida o cache do token anterior. Se não existir, cria.
- Garantia de unicidade: **na camada de serviço** (dentro de transação, com bloqueio da linha do usuário ou tratamento de corrida). **Não** criar índice único por usuário no banco, porque o Paid precisa de vários links. Se no futuro o produto quiser garantia no banco, seria um índice único filtrado, mas ele não distingue plano; por isso fica no serviço.
- Linhas expiradas antigas de usuários Free (criadas pelo comportamento atual): **não são apagadas**; o serviço passa a reutilizar a mais recente e as demais ficam como histórico não exibido no Free, ou são marcadas `IsActive = false` *(confirmar)*. Consulta de diagnóstico: `SELECT "UserKinkId", count(*) FROM kink_consent."UserKinkChecklistShares" GROUP BY 1 HAVING count(*) > 1;`.

**Paid: vários links e histórico (D-09):**
- `GetMaxActiveSharesAsync` passa a ler o plano (`UserKink.PlanTier`) e a configuração `ChecklistSharing:Paid:MaxActiveShares` (valor a definir). Cada "gerar novo link" **cria uma linha nova**; os links anteriores continuam como estão.
- **Histórico:** expirados e revogados **não são apagados**. `RevokeActiveByChecklistIdAsync` passa a marcar `RevokedAtUtc` (soft revoke) em vez de excluir, quando o histórico estiver habilitado (antecipa parte da Onda 6). Status calculado: **Ativo**, **Expira em breve**, **Expirado**, **Revogado**.
- Nova consulta `GET /checklists/current/shares` (lista paginada, com filtro por status) para a tela do Paid.

**Estado e resposta pública:**
- `UserKinkChecklistDto` ganha `ShareStatus` (`none` | `active` | `expiring` | `expired` | `revoked`) e `ShareExpiredAtUtc`; `ServerUtcNow` opcional para a contagem regressiva.
- Link expirado, revogado ou inexistente → 404/mensagem única (já é assim em `GetSharedChecklistByTokenAsync`).

**Downgrade Paid → Free (D-11, a confirmar):** padrão proposto: o histórico fica **somente leitura**; apenas o link ativo mais recente continua ativo; os demais links ativos recebem `RevokedAtUtc` (sem apagar a linha).

### 5.3 Escopo frontend

Detalhado em `PLANO_IMPLEMENTACAO_FRONTEND.md` (Onda 5): opções de expiração incluindo "sem expiração", estado ativo/expirado, **Free:** cartão único com "Gerar novo link" e confirmação de que o link anterior deixará de funcionar; **Paid:** lista com histórico, filtros e revogar.

### 5.4 Migration

Nenhuma obrigatória. Opcional: índice `(UserKinkId, CreatedAt)` para a lista do Paid. **Sem** índice único por usuário (o Paid precisa de vários).

### 5.5 Dados existentes

Links atuais sem expiração (`ExpiresAtUtc = NULL`) continuam sem expiração. Usuários Free com mais de uma linha (expiradas antigas): ver 5.2.

### 5.6 Flags e rollback

`ChecklistSharing:Expiration:MaxDays`, `ChecklistSharing:Paid:MaxActiveShares`, flag de comportamento `ChecklistSharing:Free:ReuseSingleShare` (padrão `true`) e a flag de interface `ShareExpirationUiV2`. Rollback: desligar as flags; nenhuma coluna é alterada.

### 5.7 Testes

- Validators: presets `1` e `7`; `custom` < 1 hora, > `MaxDays` e no passado; expiração aceita no Free.
- Free: expirar e gerar novo link **atualiza a mesma linha** (mesmo `Id`, token novo, expiração nova ou `NULL`); o token anterior responde 404; duas gerações simultâneas não criam duas linhas.
- Paid: gerar novo link cria linha nova; expirados e revogados aparecem no histórico; revogar não apaga.
- Downgrade Paid → Free conforme D-11.
- API: `ChecklistsApiIntegrationTests` cobrindo POST e PATCH com expiração.

### 5.8 Critérios de pronto

Todos os planos escolhem a expiração (inclusive "sem expiração"); Free mantém um único registro e o link anterior deixa de funcionar ao gerar novo; Paid lista o histórico com status; testes verdes.

---

## Ondas 6 em diante (backlog ordenado)

Tudo o que estava nos planos anteriores e fora das ondas 1 a 5 fica aqui, **sem perda**. Todas obedecem à regra "só adiciona".

### Onda 6 — Snapshots imutáveis do checklist e revogação sem apagar a linha (R-07, R-08)

Ajustada à regra de compartilhamento por plano (D-09): **Free** tem um único registro de share, atualizado a cada novo link; **Paid** tem vários links e histórico.

- **Backend:** tabela nova `UserKinkChecklistSnapshots` (envelope, AAD próprio, DEK própria), FK opcional `UserKinkChecklistShares.UserKinkChecklistSnapshotId`. `GetSharedChecklistByTokenAsync` lê o snapshot (e, para links legados sem snapshot, o checklist ao vivo, como hoje). Imutabilidade de **cada snapshot** por falta de caminho de update + interceptor de `SaveChanges` (+ trigger opcional); o `Status == Completed` passa a valer na **criação** do snapshot.
- **Free (um registro):** ao **gerar novo link** (que atualiza a mesma linha da share), cria-se um **snapshot novo** e a FK da share passa a apontar para ele; o snapshot anterior deixa de ser referenciado. Como não há histórico de links no Free, o snapshot antigo pode ser apagado depois, ou mantido *(confirmar)*. O snapshot é "imutável" no sentido de que ninguém o edita; só é **substituído** por outro quando o usuário gera novo link.
- **Paid (vários links):** cada link novo cria sua própria share e seu próprio snapshot; os expirados/revogados ficam no histórico com o snapshot daquele momento.
- **Revogação:** `RevokedAtUtc` (soft revoke, sem apagar a linha). Free: revogar invalida o token do único registro (a linha continua e pode ser reaproveitada ao gerar novo link). Paid: revogar marca o link no histórico. Sem tabela de auditoria por enquanto; um log de auditoria é **opcional**.
- **Token do link:** continua o `ShareToken` atual (Guid em texto, D-07). A leitura pública continua achando a share pelo token em texto em `GetActiveWithChecklistByTokenAsync`; esta onda não depende de hash de token.
- **Migration:** `AddChecklistSnapshots` (tabela nova, FK nullable). **Frontend:** Free: cartão único com aviso "o link é uma foto do momento"; Paid: lista/histórico com o mesmo aviso e revogação.
- **Exclusão de conta (LGPD):** a cascata `OnDelete(Cascade)` de `UserKink` cobre os snapshots.
- **Testes:** editar o checklist não altera o snapshot; update de snapshot é rejeitado; Free: gerar novo link troca o snapshot da mesma share; Paid: cada link tem seu snapshot; link legado continua abrindo.

### Onda 7 — Rate limit, cabeçalhos e redação de logs (R-11; SEC-02, 03, 04, 05, 06)

- Políticas novas em `AddRateLimiter` (`ApiPerformanceExtensions`): `auth` (5–10/min por IP em `login`, `register`, `password/forgot`, `activate/resend`, `refresh`) e `shared-public` (20–30/min em `shared-checklists`), resposta `429` + `Retry-After`; `ForwardedHeaders` restrito (`KnownProxies`/`KnownNetworks`) para particionar pelo IP real no App Service.
- Rota pública: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`. SEC-04: Swagger/OpenAPI desligado fora de Development. SEC-06: `Permissions-Policy` e CSP de API.
- Logs: filtro/enricher do Serilog (novo) mascarando segmentos de `shared-checklists/{token}` e propriedades `ShareToken`, `Subject`, `AnswersJson`, `Metadata`, `Email`, `Login`; `EnableSensitiveDataLogging` desligado em produção.
- **Sem migration.** **Testes:** `429` nas políticas, cabeçalhos presentes, token ausente nos logs (`AuthApiIntegrationTests`, `SharedChecklistsControllerTests`).

### Onda 8 — Sessão e armazenamento no navegador (R-15)

- **Achado:** `AuthService` persiste a sessão (incluindo `accessToken` e `refreshToken`) em `localStorage` com a chave `kcm_auth_session_v1` (`StorageService.setLocal`). Qualquer script na página (XSS) consegue ler os dois tokens.
- Opção preferida: refresh token em cookie `HttpOnly; Secure; SameSite=Strict` emitido por `AuthController` (login, refresh, logout), access token só em memória. Opção mínima: `sessionStorage` + expiração curta e logout limpando tudo.
- Rascunho de visitante: chave AES-GCM **não extraível** em IndexedDB (hoje é extraível em `sessionStorage`, `kcm_session_crypto_key_v1`), com migração da chave antiga.
- **Backend:** só se for cookie. **Detalhes e testes:** plano de frontend (Onda 8).

### Onda 9 — LGPD: consentimento, exportação, retenção, RIPD, IP da sessão

- Consentimento versionado (tabela nova `UserKinkConsents`: `UserKinkId`, `ConsentVersion`, `AcceptedAtUtc`), exigido no cadastro e no primeiro login externo.
- Exportação: `GET /api/v1/account/export` (perfil, checklist, metadados de links, provedores vinculados, **sem** segredos). Exclusão (`DeleteAccountCommand`, existente) passa a cobrir snapshots e a destruição das DEKs.
- Retenção: links revogados/expirados (`ChecklistSharing:RevokedRetentionDays`), `UserKinkRefreshToken.CreatedByIp` (truncar ou hashear ao fim da retenção do `RefreshTokenCleanup*`), logs, backups.
- Documentos (fora do código): RIPD, encarregado e canal publicados na `privacy-page`, plano de resposta a incidentes (ANPD), revisão jurídica (**não é aconselhamento jurídico**).
- **Migration:** `AddUserConsents`. **Testes:** exportação completa, exclusão total, consentimento obrigatório.

## Onda 10 — FINAL: expurgo de colunas e caminhos de compatibilidade legada

**Objetivo:** remover as **colunas legadas** (que ficaram intactas e serviram de rollback durante as ondas 1 a 9) e os caminhos de leitura legados, depois de verificado. **É a única onda que remove colunas, índices, flags e leituras legadas.** Como não há backup de migração (D-10), **cada remoção só acontece quando a pré-condição daquela coluna retornar 0**: todas as linhas migradas **e verificadas**, nenhuma pendente ou com falha.

**Dependências:** ondas 1 a 9 concluídas e estáveis.

### 10.1 Estratégia em duas versões (para não quebrar instâncias antigas durante o deploy)

1. **Versão N (código):** remove do código os acessos às colunas e os caminhos legados; as colunas ainda existem e não são mais lidas nem escritas.
2. **Versão N+1 (migrations):** aplica os `DROP` na ordem da seção 10.3.

**Rollback desta onda:** até a versão N+1, as colunas legadas ainda existem; se algo falhar, volta-se à versão anterior do código, que ainda lê o legado. **Depois do `DROP` não há volta pelo banco** (não há backup de migração, D-10). Por isso a versão N roda em produção por um período de observação (sugestão: 14 dias) antes da versão N+1.

### 10.2 Itens a expurgar, pré-condições e substitutos

Todas as consultas usam o schema `kink_consent`. As pré-condições usam o marcador de status por linha (`MigrationStatus`: 0 pendente, 1 migrado e verificado, 2 falhou).

| # | Item legado | Substituto (coluna nova) | Pré-condição (deve retornar 0) |
|---|---|---|---|
| 1 | `UserKinkExternalLogins.ProviderSubject` e índice `IX_UserKinkExternalLogins_Provider_ProviderSubject` | `ProviderSubjectHash` (Onda 1) | `SELECT count(*) FROM "UserKinkExternalLogins" WHERE "MigrationStatus" <> 1 OR "ProviderSubjectHash" IS NULL;` |
| 2 | `UserKinks.EmailHash` (SHA-256 legado) e índice `IX_UserKinks_EmailHash`; fallback de busca legado | `EmailHashPeppered` (Onda 1) | `SELECT count(*) FROM "UserKinks" WHERE "EmailHash" IS NOT NULL AND "EmailHashMigrationStatus" <> 1;` **e** política D-03 definida para as contas dormentes (a confirmar) |
| 3 | `UserKinkCheclists.AnswersJson` (formato legado) e índice GIN `IX_UserKinkCheclists_AnswersJson_Gin` | `AnswersJsonProtected` (Onda 2) | `SELECT count(*) FROM "UserKinkCheclists" WHERE "MigrationStatus" <> 1 OR "AnswersJsonProtected" IS NULL;` |
| 4 | Leitura v0/legada do checklist: `LegacyPayloadReader`, chave `SecuritySettings:AesGcmSettings:Key` (e fallbacks), `ChecklistPayloadProtector.ResolveConfiguredKey`, flags `ChecklistProtection:EnableCryptography`/`EnableCompress`/`CryptoAlgorithm` | `EnvelopePayloadCipher` + `KcmCrypto:Kek` | item 3 = 0 e nenhuma exceção `PayloadUnreadableException` em 14 dias |
| 5 | `UserKinkProfiles.Metadata` (formato legado) | `MetadataProtected` (Onda 3) | `SELECT count(*) FROM "UserKinkProfiles" WHERE "MigrationStatus" <> 1 OR "MetadataProtected" IS NULL;` |
| 6 | `UserKinkChecklistShares.ProfileSnapshotJson` (formato legado) | `ProfileSnapshotProtected` (Onda 3) | `SELECT count(*) FROM "UserKinkChecklistShares" WHERE "ProfileSnapshotJson" IS NOT NULL AND ("ProfileSnapshotMigrationStatus" <> 1 OR "ProfileSnapshotProtected" IS NULL);` |
| 7 | `UserKinks.Login`, `UserKinks.NormalizedLogin` e índices `IX_UserKinks_Login`, `IX_UserKinks_NormalizedLogin` | `LoginProtected` + `LoginBlindIndex` (Onda 4) | `SELECT count(*) FROM "UserKinks" WHERE "LoginMigrationStatus" <> 1 OR "LoginProtected" IS NULL OR "LoginBlindIndex" IS NULL;` |
| 8 | `UserKinkProfiles.DisplayName` | `DisplayNameProtected` (Onda 4) | `SELECT count(*) FROM "UserKinkProfiles" WHERE "DisplayNameMigrationStatus" <> 1 OR ("DisplayName" <> '' AND "DisplayNameProtected" IS NULL);` |
| 9 | Constantes e configuração só de compatibilidade: seções de teste/DI que montam `SecuritySettings:*` e `ChecklistProtection:*`; flags `KcmProtection:*` de transição | — | revisão manual |

**Não são removidos** (continuam em uso): `PayloadFormat`/`KekVersion`/`PayloadId` e os marcadores `MigrationStatus`, `RevokedAtUtc`/`ExpiresAtUtc` (ondas 5 e 6), `PasswordHash` e demais hashes de credencial, e **o token de compartilhamento em texto** `UserKinkChecklistShares.ShareToken` com seu índice (D-07).

### 10.3 Ordem das migrations de remoção (nomes sugeridos, todas novas)

1. `DropAnswersJsonGinIndex` (item 3) — sem perda de dado.
2. `DropChecklistLegacyAnswersJson` (item 3).
3. `DropExternalLoginProviderSubject` (item 1) + `ProviderSubjectHash` `NOT NULL`.
4. `DropUserProfileLegacyMetadataAndDisplayName` (itens 5 e 8).
5. `DropShareLegacyProfileSnapshot` (item 6).
6. `DropUserKinkPlainLogin` (item 7). Como `Login`/`NormalizedLogin` são semeados por `HasData` (`UserKinkMockData`), esta migration também ajusta o `HasData` dessas colunas; ensaiar em homologação.
7. `DropUserKinkLegacyEmailHash` (item 2), só com a pré-condição 2 = 0 e a política D-03 definida.

Cada migration roda **sozinha**, com a pré-condição conferida imediatamente antes. Não há arquivo de arquivamento nem backup de migração (D-10). Aplicar seguindo o procedimento já documentado para o Supabase (o histórico é protegido pela trigger `ProtectMigrationsHistoryRoutineDefinition`).

### 10.4 Remoção de código e configuração (versão N)

- Apagar: `LegacyPayloadReader`, fallbacks de `ResolveConfiguredKey`, parse de `{` (JSON puro) em `ChecklistPayloadProtector.Unprotect` e em `ProfileJsonPayloadSerializer.Deserialize`, caminhos "lookup legado" dos repositórios (`UserKinkExternalLoginRepository`, `UserKinkRepository`, `UserKinkChecklistShareRepository`), o cálculo SHA-256 legado do e-mail em `EmailHashHelper` (substituído pelo HMAC com pepper) e os value converters antigos.
- Apagar configuração: `ChecklistProtection:EnableCryptography`, `EnableCompress`, `CryptoAlgorithm`; `SecuritySettings:AesGcmSettings:Key` e variantes (confirmar que nenhum outro consumidor do SDK usa `SecuritySettings:*` antes: *confirmar*); flags `KcmProtection:*` de transição e os jobs de migração. `Compression:Algorithm` continua, pois define a compressão **de escrita**.
- Atualizar `docs/` (README, ARCHITECTURE, ROADMAP_SEGURANCA_API) e o `CHANGELOG.md`.

### 10.5 Rollback

- Antes da versão N+1: reimplantar a versão anterior do código; as colunas legadas ainda existem.
- Depois de um `DROP`: o `Down()` recria a coluna **vazia** e não há backup de onde recuperar o conteúdo legado. Por isso o `DROP` só ocorre após a observação da versão N e com todas as pré-condições em 0.

### 10.6 Testes

- Suites completas verdes (`KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`); testes do código legado removidos.
- Ensaio em homologação: aplicar as migrations, rodar login (apelido, e-mail, Google, Microsoft), checklist, perfil, link público e exclusão de conta.
- Varredura: nenhuma referência às colunas removidas (`rg` em `backend/`).

### 10.7 Critérios de pronto

Todas as pré-condições da tabela 10.2 satisfeitas e registradas (data e resultado); migrations aplicadas em ordem; nenhum erro de leitura/decifragem/login por 14 dias; documentação atualizada; checklist `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` com a Onda 10 inteira marcada.
