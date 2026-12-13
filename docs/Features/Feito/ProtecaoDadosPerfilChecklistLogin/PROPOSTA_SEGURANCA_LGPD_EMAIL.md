# Proposta de Melhorias — Segurança, Criptografia e LGPD

> **Nota (08/12/2026):** esta é a proposta enviada por e-mail, escrita **antes** da análise do código. Os nomes de classes nela são genéricos (por exemplo `Checklist`, `ShareToken`, `User`, `ExternalSubject`, `LoginHash`). Os documentos `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_BACKEND.md`, `PLANO_IMPLEMENTACAO_FRONTEND.md` e `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` desta pasta **substituem esta proposta** e usam os nomes reais:
> - `UserKinkCheclist.AnswersJson`, `UserKinkProfile.Metadata`, `UserKinkChecklistShare`;
> - `UserKinkExternalLogin.ProviderSubject` → `ProviderSubjectHash`;
> - `ChecklistPayloadProtector`, etc.
>
> Mantida apenas como histórico.


**Projeto:** Kink Consent Manage · **Stack:** .NET 10 + Entity Framework Core  
**Tipo:** proposta técnica (documento de planejamento, sem alteração de código)  
**Status:** pendente de validação contra o código real

> **Sobre os nomes usados neste documento:** o repositório não foi inspecionado para esta versão. Por isso, todas as entidades, classes e interfaces citadas (por exemplo `ChecklistSnapshot`, `IKeyEncryptionKeyProvider`) são **propostas/novas**. O próximo passo é mapear cada uma para as classes, tabelas e serviços que já existem no código.

---

## 0. Contexto resumido

- **Domínio e marca:** domínio `.com` registrado e site publicado (aparece no Google). Registro da marca no **INPI** planejado; registro internacional só depois de uma expansão. O registro do domínio não substitui o registro da marca.
- **Cadastro:** três modalidades: apelido + e-mail + senha, login Google e login Microsoft. No login Google/Microsoft só é armazenado o identificador `sub`, sem o e-mail dessas contas.
- **Dados:** preferências de práticas BDSM, checklists de consentimento, preferências pessoais e informações de relacionamento. São **dados pessoais sensíveis** para a LGPD (art. 5º, II, e art. 11, "vida sexual").
- **Técnico:** backend .NET 10, EF Core, HTTPS. Os checklists são **comprimidos e depois criptografados no servidor** com **uma única chave** vinda de **variável de ambiente**. A criptografia **não é ponta a ponta**: o servidor consegue descriptografar.
- **Compartilhamento hoje:** link com token de acesso; quem tem o link vê o checklist original. No plano gratuito os links não expiram.
- **Restrição principal:** **preservar todos os dados existentes**. Nenhuma etapa pode apagar checklists ou perder acesso ao que já está criptografado.

---

## Melhoria 1 — Chave individual por checklist (Envelope Encryption)

**Objetivo:** substituir a chave única para todos os checklists por uma **DEK (Data Encryption Key) individual por checklist e por snapshot**, protegida por uma **KEK (Key Encryption Key)** versionada.

### 1.1 Como funciona

1. Para cada gravação, gera-se uma DEK aleatória de 256 bits (`RandomNumberGenerator`).
2. Comprime-se o conteúdo (Brotli ou o algoritmo já usado) e cifra-se com **AES-256-GCM** usando a DEK.
3. A DEK é cifrada ("wrapped") pela KEK atual, também com AES-256-GCM.
4. O banco guarda: conteúdo cifrado + nonce + tag + DEK cifrada + versão da KEK. **A KEK nunca fica no banco.**

Vantagens: se uma DEK vazar, afeta um só registro; rotacionar a KEK só exige **re-envolver as DEKs** (poucos bytes), sem recifrar os dados.

### 1.2 Parâmetros AES-256-GCM

| Item | Valor |
|---|---|
| Algoritmo de dados | AES-256-GCM (`System.Security.Cryptography.AesGcm`) |
| Tamanho da chave (DEK/KEK) | 256 bits (32 bytes) |
| Nonce | 96 bits (12 bytes), aleatório por operação |
| Tag de autenticação | 128 bits (16 bytes) |
| Compressão | **antes** de cifrar (conteúdo cifrado não comprime) |

### 1.3 AAD (Additional Authenticated Data)

O AAD amarra o conteúdo criptografado ao registro. Se alguém copiar o blob de um checklist para outro registro, a tag não confere e a leitura falha.

- AAD do conteúdo: `kcm|checklist|{checklistId}|v{formatVersion}`
- AAD do snapshot: `kcm|snapshot|{snapshotId}|v{formatVersion}`
- AAD da DEK cifrada: `kcm|dek|{tipoEntidade}|{id}|kek{kekVersion}`

Use sempre o **mesmo texto canônico** (UTF-8, separador `|`, GUID em formato "D" minúsculo).

### 1.4 Formato do blob armazenado

```
┌──────────┬───────────┬──────────────┬────────────┬──────────────────┬────────────┬─────────────────┐
│ magic    │ formatVer │ kekVersion   │ dekNonce   │ wrappedDek       │ dataNonce  │ ciphertext+tag  │
│ "KCM1"   │ 1 byte    │ 2 bytes      │ 12 bytes   │ 32 + 16 bytes    │ 12 bytes   │ N + 16 bytes    │
└──────────┴───────────┴──────────────┴────────────┴──────────────────┴────────────┴─────────────────┘
```

- `magic` = `KCM1` identifica o formato novo. O formato legado (chave única) **não tem** esse prefixo, o que permite o dual-read.
- Alternativa: colunas separadas (`EncryptedDek`, `KekVersion`, `DataNonce`, `Content`, `FormatVersion`). É mais fácil de consultar e indexar. Escolha um dos dois modelos e mantenha-o.

### 1.5 Abstração de KEK (proposta)

```csharp
// PROPOSTO (novo)
public interface IKeyEncryptionKeyProvider
{
    ValueTask<(int Version, ReadOnlyMemory<byte> Key)> GetCurrentAsync(CancellationToken ct = default);
    ValueTask<ReadOnlyMemory<byte>> GetByVersionAsync(int version, CancellationToken ct = default);
}

// Implementação inicial: variáveis de ambiente (ex.: KCM_KEK_V1, KCM_KEK_V2) + config "CurrentKekVersion"
// Implementação futura: Azure Key Vault (keys/wrapKey-unwrapKey), sem expor a KEK à aplicação
```

Somente os **nomes** das variáveis de ambiente devem aparecer em código, documentação e logs, nunca os valores.

### 1.6 Serviço de envelope (proposta)

```csharp
// PROPOSTO (novo)
public sealed class EnvelopeCrypto // AES-256-GCM
{
    public EnvelopeBlob Encrypt(ReadOnlySpan<byte> compressed, ReadOnlySpan<byte> aad, int kekVersion, ReadOnlySpan<byte> kek)
    {
        Span<byte> dek = stackalloc byte[32];
        RandomNumberGenerator.Fill(dek);
        try
        {
            var dataNonce = RandomNumberGenerator.GetBytes(12);
            var cipher = new byte[compressed.Length];
            var tag = new byte[16];
            using (var aes = new AesGcm(dek, tagSizeInBytes: 16))
                aes.Encrypt(dataNonce, compressed, cipher, tag, aad);

            // wrap da DEK com a KEK (AAD próprio com kekVersion)
            ...
        }
        finally { CryptographicOperations.ZeroMemory(dek); }
    }

    public byte[] Decrypt(EnvelopeBlob blob, ReadOnlySpan<byte> aad, ReadOnlySpan<byte> kek)
        => throw new NotImplementedException(); // decrypt wrap -> decrypt dados -> CryptographicException se tag inválida
}
```

### 1.7 Migração segura da chave única (sem perda de dados)

**Princípio:** a migração só **adiciona**. O formato antigo continua legível enquanto houver qualquer registro legado.

1. **Backup antes de tudo:** backup completo do banco e **cópia segura da chave legada** (fora do banco e fora do repositório, por exemplo no cofre de senhas ou no Key Vault). Sem a chave legada não há como ler os dados antigos.
2. **Chave legada vira "v0":** ela é registrada no keyring como versão `0` (legacy). Ela não é apagada.
3. **Dual-read:** o leitor detecta o formato:
   - começa com `KCM1` → formato envelope (DEK/KEK);
   - caso contrário → formato legado (chave v0).
4. **Escrita só no formato novo:** toda criação ou edição grava no envelope.
5. **Re-criptografia preguiçosa (lazy):** ao ler um registro legado para edição, ou no próprio salvamento, regrava-o no formato novo na mesma transação.
6. **Job em lote (background, proposto `LegacyReencryptionJob`):**
   - processa em lotes pequenos (ex.: 100–500 registros), ordenados por Id;
   - é **idempotente**: só converte registros com `FormatVersion = 0` / sem `KCM1`;
   - é **retomável**: guarda o cursor (último Id processado) em uma tabela de controle;
   - é **verificado antes do commit:** descriptografa o legado → comprime → cifra no envelope → **descriptografa o novo e compara** (byte a byte com o conteúdo descomprimido original). Só então grava. Se houver divergência, pula o registro e registra o Id (sem dados) para análise.
7. **Cópia de segurança por linha (opcional, recomendado):** antes de sobrescrever, copia o blob legado para uma coluna `LegacyContent` ou para uma tabela de arquivo. Remover só depois de validar tudo.
8. **Verificação final:** contar registros por formato. Quando `legado = 0` e a verificação de leitura de uma amostra passa, o formato legado pode ser desativado (manter a chave v0 por um período, por causa de backups antigos).
9. **Rollback:** até a remoção das cópias legadas, basta voltar o código para o dual-read com preferência pelo legado. Nenhuma etapa destrutiva acontece antes da validação.

```csharp
// PROPOSTO (novo): leitor com dual-read
public byte[] ReadContent(ChecklistRow row)
{
    if (IsEnvelopeFormat(row.Content))           // magic "KCM1"
        return _envelope.Decrypt(row, AadFor("checklist", row.Id, row.FormatVersion));
    return _legacy.Decrypt(row.Content);          // chave única v0
}
```

---

## Melhoria 2 — Hash do identificador de login Google/Microsoft (`sub`)

**Objetivo:** não guardar o `sub` externo em texto. Guardar um **hash**, comparar o hash no login, sem custo de criptografia/descriptografia, e tornar o valor **irrecuperável** a partir do banco.

### 2.1 Recomendação: HMAC-SHA256 com pepper versionado

- Um SHA-256 simples **não basta**: o `sub` tem baixa entropia em termos de busca se o atacante souber o provedor e puder testar valores, e hashes simples sem segredo podem ser pré-computados.
- **HMAC-SHA256** usa um **pepper** (segredo do servidor) guardado **fora do banco** (variável de ambiente agora; Key Vault depois), com **versão** (`PepperVersion`) para permitir rotação.
- **Incluir o provedor no input** evita colisão entre provedores e vincula o hash ao provedor: `input = "{provider}|{sub}"` (ex.: `google|<sub>`, `microsoft|<sub>`).

```csharp
// PROPOSTO (novo)
public string ComputeLoginHash(string provider, string sub, int pepperVersion)
{
    var pepper = _peppers.Get(pepperVersion); // fora do banco
    var input = Encoding.UTF8.GetBytes($"{provider.ToLowerInvariant()}|{sub}");
    return Convert.ToHexString(HMACSHA256.HashData(pepper, input)); // 64 chars hex (ou base64url)
}
```

### 2.2 Colunas (proposta)

| Coluna | Tipo | Observação |
|---|---|---|
| `Provider` | string curta | já existente ou nova: `google`, `microsoft` |
| `ExternalSubject` (legada) | string, **nullable** | `sub` em texto; será limpa e depois removida |
| `LoginHash` (nova) | char(64) / binary(32), nullable | HMAC-SHA256 |
| `PepperVersion` (nova) | smallint, nullable | versão do pepper usado |

**Índice único:** `(Provider, LoginHash)` filtrado para `LoginHash IS NOT NULL` (no SQL Server: `WHERE [LoginHash] IS NOT NULL`; no PostgreSQL: índice parcial). O filtro evita conflito entre linhas ainda sem hash.

### 2.3 Fluxo de autenticação

1. Calcular `hash = HMAC(pepperAtual, provider|sub)`.
2. Buscar por `(Provider, LoginHash)`.
3. Se não encontrar, buscar na coluna legada `ExternalSubject` + `Provider`.
4. Se encontrar no legado: **preencher `LoginHash` e `PepperVersion` e limpar `ExternalSubject` (NULL)** na mesma transação.
5. Usuários novos: gravar **apenas** `LoginHash`.

```csharp
// PROPOSTO (novo)
public async Task<User?> FindExternalUserAsync(string provider, string sub, CancellationToken ct)
{
    var hash = ComputeLoginHash(provider, sub, _peppers.CurrentVersion);
    var user = await _db.Users.SingleOrDefaultAsync(
        u => u.Provider == provider && u.LoginHash == hash, ct);
    if (user is not null) return user;

    user = await _db.Users.SingleOrDefaultAsync(
        u => u.Provider == provider && u.ExternalSubject == sub, ct);
    if (user is null) return null;

    user.LoginHash = hash;                    // migração preguiçosa
    user.PepperVersion = _peppers.CurrentVersion;
    user.ExternalSubject = null;              // limpa o texto
    await _db.SaveChangesAsync(ct);
    return user;
}
```

### 2.4 Job em lote opcional

Como o `sub` ainda está na coluna legada, um job pode **calcular o hash de todas as linhas restantes** sem esperar o login de cada usuário. Isso **acelera a remoção** da coluna antiga e cobre usuários inativos.

### 2.5 Verificação e remoção final

```sql
-- verificação: precisa retornar 0
SELECT COUNT(*) AS pendentes
FROM   Users
WHERE  Provider IN ('google', 'microsoft')
  AND  ExternalSubject IS NOT NULL;
```

Quando `pendentes = 0` (e depois de backup), uma **migration EF final** remove `ExternalSubject`:

```csharp
// PROPOSTO: migration final
protected override void Up(MigrationBuilder migrationBuilder)
    => migrationBuilder.DropColumn(name: "ExternalSubject", table: "Users");
```

**Rotação do pepper:** se o pepper precisar mudar, é preciso recalcular os hashes. Como o `sub` não é recuperável a partir do hash, isso só é possível **no login** (tem-se o `sub` do provedor) ou enquanto a coluna legada existir. Guardar `PepperVersion` permite aceitar hashes de mais de uma versão durante a transição: calcular o hash com cada pepper ativo e procurar por qualquer um deles.

---

## 3. Versionamento e rotação de KEK

- **Keyring:** lista de versões de KEK disponíveis (ex.: `v1`, `v2`, …), com uma versão **atual** para escrita. Cada registro guarda `KekVersion`.
- **Rotação:** adicionar nova KEK, marcar como atual. Novas gravações usam a nova. Um job **re-envolve** as DEKs antigas: descriptografa a DEK com a KEK antiga e cifra com a nova, atualizando `EncryptedDek` e `KekVersion`. **Os dados não são recifrados.**

- **KEKs antigas:** continuam disponíveis até que nenhum registro (inclusive backups) dependa delas.
- **Onde guardar:** variáveis de ambiente/segredos da plataforma agora; **Azure Key Vault** depois (wrap/unwrap feito no Key Vault, a KEK nunca sai dele). Nunca no banco, em backups de dados ou no repositório.
- **Recuperação/escrow:** manter cópia de cada KEK (e da chave legada v0) em um local seguro e controlado, com registro de acesso. Perder uma KEK = perder os dados cifrados com ela.
- **Backups:** criptografar backups do banco com chave própria, separada das KEKs, e testar a restauração periodicamente.

---

## 4. Modelagem EF Core (propostas)

```csharp
// PROPOSTO (novo) — alterações na entidade de checklist existente
public class Checklist // nome real a confirmar
{
    public Guid Id { get; set; }
    public Guid OwnerUserId { get; set; }
    public byte[] Content { get; set; } = default!;      // comprimido + cifrado
    public byte FormatVersion { get; set; }              // 0 = legado, 1 = envelope
    public byte[]? EncryptedDek { get; set; }            // DEK cifrada pela KEK
    public short? KekVersion { get; set; }
    public byte[]? DataNonce { get; set; }               // 12 bytes
    public byte[]? LegacyContent { get; set; }           // opcional: cópia do blob legado até validação
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

// PROPOSTO (novo)
public class ChecklistSnapshot
{
    public Guid Id { get; set; }
    public Guid ChecklistId { get; set; }                // origem (para o dono gerenciar)
    public Guid OwnerUserId { get; set; }
    public byte[] Content { get; set; } = default!;      // envelope com DEK própria
    public byte[] EncryptedDek { get; set; } = default!;
    public short KekVersion { get; set; }
    public byte[] DataNonce { get; set; } = default!;
    public byte FormatVersion { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

// PROPOSTO (novo ou ajuste da entidade de compartilhamento existente)
public class ShareToken
{
    public Guid Id { get; set; }
    public Guid SnapshotId { get; set; }
    public byte[] TokenHash { get; set; } = default!;    // SHA-256 ou HMAC-SHA256 do token
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ExpiresAt { get; set; }       // null = sem expiração
    public DateTimeOffset? RevokedAt { get; set; }
    public DateTimeOffset? LastAccessedAt { get; set; }
    public int AccessCount { get; set; }
}

// PROPOSTO — configuração
modelBuilder.Entity<ShareToken>().HasIndex(x => x.TokenHash).IsUnique();
modelBuilder.Entity<ChecklistSnapshot>().HasIndex(x => x.ChecklistId);
// Usuários (Melhoria 2)
modelBuilder.Entity<User>()
    .HasIndex(u => new { u.Provider, u.LoginHash })
    .IsUnique()
    .HasFilter("[LoginHash] IS NOT NULL");   // sintaxe SQL Server; PostgreSQL usa a mesma ideia
```

**Migrations só aditivas primeiro:**

1. Adicionar colunas nullable (`EncryptedDek`, `KekVersion`, `DataNonce`, `FormatVersion` default 0, `LegacyContent`).
2. Criar tabelas `ChecklistSnapshots` e `ShareTokens` (ou adaptar a existente, adicionando hash/expiração/revogação).
3. Adicionar `LoginHash` e `PepperVersion` em usuários.
4. Só depois das validações: remover colunas legadas (blob legado de backup, `ExternalSubject`) em migrations separadas.

---

## 5. Snapshots imutáveis

**Fluxo de criação (proposto):**

1. O dono pede para compartilhar.
2. O servidor lê o checklist (dual-read), descriptografa em memória e gera um **novo snapshot**: nova DEK própria, AAD do snapshot, conteúdo cifrado.
3. Gera um token de 256 bits e guarda apenas o **hash** do token ligado ao snapshot.
4. Devolve o link **uma única vez**.

**Regras:**

- O link antigo continua mostrando o **snapshot original**. Alterar o checklist não altera snapshots.
- Versão atualizada = **novo snapshot + novo link**.
- O dono pode revogar qualquer link.

**Garantir imutabilidade:**

- Nenhum endpoint ou método de serviço de atualização para snapshots; a entidade só tem criação e exclusão.
- No EF Core, marcar o conteúdo como nunca modificado no `SaveChanges` (interceptor que lança exceção se `Content` for modificado) — proposto.
- Opcional: trigger/constraint no banco que proíbe `UPDATE` nas colunas de conteúdo.

**Exclusão e LGPD:** se o dono excluir o checklist ou a conta, os snapshots e tokens ligados são excluídos (ou os tokens revogados e os dados apagados). Excluir a DEK do snapshot (crypto-shredding) torna o conteúdo ilegível mesmo em backups.

---

## 6. Tokens de compartilhamento

- **Geração:** 256 bits aleatórios (`RandomNumberGenerator.GetBytes(32)`), codificados em **base64url** (sem `+`, `/`, `=`).
- **Armazenamento:** apenas o **hash**. SHA-256 basta para tokens de 256 bits aleatórios; **HMAC-SHA256 com pepper** adiciona proteção caso o banco vaze.
- **Comparação:** calcular o hash do token recebido e buscar pelo hash (índice único). Se comparar em memória, usar `CryptographicOperations.FixedTimeEquals`.
- **Migração dos tokens em texto existentes:** adicionar coluna `TokenHash`, preencher com o hash de cada token existente (job em lote), passar a buscar pelo hash. **Os links antigos continuam funcionando**, porque o token no link é o mesmo; só a forma de guardar muda. Depois de validar, remover a coluna em texto.

```csharp
// PROPOSTO (novo)
public static string NewToken() => Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
public static byte[] HashToken(string token, byte[] pepper) =>
    HMACSHA256.HashData(pepper, Encoding.UTF8.GetBytes(token));
```

---

## 7. Expiração e revogação

- `ExpiresAt` **nullable**: nulo = sem expiração (padrão do plano gratuito); plano pago pode definir expiração. Oferecer **expiração opcional** também no gratuito.
- `RevokedAt`: **revogação manual disponível em todos os planos**, inclusive o gratuito.
- Acesso válido só se `RevokedAt IS NULL AND (ExpiresAt IS NULL OR ExpiresAt > agora)`.
- **Resposta uniforme:** token inexistente, revogado ou expirado → mesmo **HTTP 404** (ou página neutra), sem revelar o motivo.
- **Rate limit por IP** no endpoint público de acesso ao link (ex.: janela fixa ou sliding window do ASP.NET Core `AddRateLimiter`), com `429` e `Retry-After`. Registrar tentativas inválidas para detectar varredura.
- **Tokens fora de logs e analytics:**
  - middleware de redação que mascara o token nas URLs registradas (proposto);
  - cabeçalho **`Referrer-Policy: no-referrer`** nas páginas de visualização, para o token não vazar no `Referer` para recursos externos;
  - **`X-Robots-Tag: noindex, nofollow`** (e `robots.txt`) para não indexar links compartilhados;
  - `Cache-Control: no-store`;
  - considerar colocar o token no **fragmento da URL** (`/s#token`), que não é enviado ao servidor nem aparece em logs de acesso; a página lê o fragmento via JavaScript e envia o token em cabeçalho/corpo para a API. Avaliar impacto em compartilhamento e pré-visualizações.

---

## 8. LGPD e proteção de dados sensíveis

> **Isto não é aconselhamento jurídico.** Valide com um profissional de direito/proteção de dados.

- **Dados sensíveis:** preferências e práticas sexuais/BDSM enquadram-se em "vida sexual" (art. 5º, II; art. 11).
- **Base legal:** para dados sensíveis, a regra é **consentimento específico e destacado** (art. 11, I) ou hipóteses restritas. Registrar o consentimento (data, versão do termo), permitir revogação.
- **Minimização:** guardar só o necessário. Já há boa prática no login externo (só `sub`); a Melhoria 2 reforça com hash.
- **Direitos do titular (art. 18):** acesso, correção, portabilidade/exportação, eliminação, informação sobre compartilhamento. Implementar **exportar meus dados** e **excluir minha conta** (inclui snapshots e tokens).
- **Retenção:** definir prazos; apagar snapshots/links revogados ou expirados após um período; logs com prazo curto.
- **Logs:** nunca registrar conteúdo de checklists, tokens, `sub`, chaves ou peppers.
- **Backups:** criptografados, com chave separada, acesso restrito e teste de restauração.
- **RIPD (Relatório de Impacto à Proteção de Dados):** recomendado para tratamento de dados sensíveis em escala.
- **Encarregado (DPO):** definir e publicar canal de contato do encarregado (art. 41).
- **Incidentes:** plano de resposta e comunicação à ANPD e aos titulares (art. 48).
- **Marca:** o registro do domínio `.com` não garante exclusividade da marca; o registro no INPI é o que confere a propriedade no Brasil.

---

## 9. Ordem de implementação (fases)

| Fase | Entrega | Observação |
|---|---|---|
| 0 | Mapear proposta → código real; backup do banco; guardar chave legada com segurança | pré-requisito |
| 1 | **Melhoria 1:** envelope (DEK/KEK), keyring com v0 legado, dual-read, escrita no formato novo | só adiciona colunas |
| 2 | Re-criptografia lazy + job em lote com verificação; cópia legada por linha | monitorar contagem legado x novo |
| 3 | **Melhoria 2:** `LoginHash`/`PepperVersion`, lookup hash-first, preenchimento no login, batch opcional | migration aditiva |
| 4 | Tokens com hash, revogação manual, expiração opcional, rate limit, headers de privacidade | links antigos preservados |
| 5 | Snapshots imutáveis (novo snapshot + novo link) | — |
| 6 | Limpeza: remover colunas legadas (blob legado, `ExternalSubject`, token em texto) após verificação | migrations separadas |
| 7 | Azure Key Vault, rotação de KEK, RIPD, exportação/exclusão LGPD | evolução |

---

## 10. Checklist de testes

Usar dados de teste/fictícios; não usar dados reais de produção.

**Envelope encryption**

- [ ] Cifrar/decifrar round-trip (conteúdo igual após descompressão).
- [ ] Alterar 1 byte do ciphertext, nonce, tag ou DEK cifrada → falha de autenticação.
- [ ] Trocar o blob entre dois registros (AAD diferente) → falha.
- [ ] DEK diferente por registro (verificar que `EncryptedDek` não se repete).
- [ ] Versão de KEK desconhecida → erro controlado, sem expor dados.

**Migração da chave única**

- [ ] Ler registro legado (v0) e registro novo pelo mesmo leitor (dual-read).
- [ ] Job em lote: rodar duas vezes → idempotente; interromper e retomar → continua do cursor.
- [ ] Verificação antes do commit: divergência simulada → registro não sobrescrito.
- [ ] Restaurar backup e ler dados legados com a chave v0.
- [ ] Rollback: versão anterior do código ainda lê os dados.

**Login hash (Melhoria 2)**

- [ ] Mesmo `sub` + mesmo provedor → mesmo hash; provedores diferentes → hashes diferentes.
- [ ] Pepper diferente → hash diferente.
- [ ] Usuário legado faz login → `LoginHash` preenchido e `ExternalSubject` nulo.
- [ ] Lookup: hash-first, depois legado.
- [ ] Índice único `(Provider, LoginHash)` impede duplicatas.
- [ ] Query de verificação retorna 0 antes de remover a coluna.

**Snapshots e tokens**

- [ ] Editar checklist não altera snapshots existentes.
- [ ] Tentativa de atualizar snapshot → rejeitada.
- [ ] Token gerado com 256 bits, base64url; banco guarda só o hash.
- [ ] Links antigos (tokens migrados para hash) continuam funcionando.
- [ ] Revogar link (inclusive gratuito) → 404 uniforme.
- [ ] Link expirado → 404 uniforme.
- [ ] Muitas tentativas do mesmo IP → 429 com `Retry-After`.
- [ ] Token não aparece em logs; resposta tem `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex`.

**LGPD**

- [ ] Exportação de dados do titular.
- [ ] Exclusão de conta remove checklists, snapshots e tokens.
- [ ] Logs sem dados sensíveis, tokens ou identificadores externos.
