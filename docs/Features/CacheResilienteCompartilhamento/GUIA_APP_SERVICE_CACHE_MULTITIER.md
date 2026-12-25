# Guia Passo a Passo — Cache Resiliente L1 + L2 no Azure App Service

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Criado em:** 25/12/2026  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia Geral do App Service](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)

> [!CAUTION]
> **Segurança:** nunca versione strings de conexão Redis, tokens Upstash ou `CryptographyKey` reais no Git. Em produção, prefira **Azure Key Vault References**. Use sempre uma **chave dedicada exclusivamente ao cache L2** — nunca reutilize `KcmCrypto:Kek` nem `TokenConfigurations:Secret`.

---

## 1. Gerar chave dedicada para criptografia opcional do L2

Só é necessária quando `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyType` for diferente de `4` (`None`) — no padrão recomendado **`2` (`AesGcm`)**.

### PowerShell (Windows)

```powershell
$cacheKeyBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($cacheKeyBytes)
Write-Output "ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey=$([Convert]::ToBase64String($cacheKeyBytes))"
```

### Bash / OpenSSL (Linux/macOS)

```bash
echo "ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey=$(openssl rand -base64 32 | tr -d '\n')"
```

---

## 2. Variáveis no Azure App Service (`__` universal para Windows, Linux e Container)

### 2.1. Ativação e Camada L1 (Memória)

| Variável | Valor recomendado | Descrição |
| --- | --- | --- |
| `CacheConfig__Enabled` | `true` | Habilita o stack de cache do `SmartCoreHub.Core.SDK` |
| `CacheConfig__Provider` | `Memory` | Provedor padrão do SDK |
| `CacheConfig__FallbackToMemoryOnConnectionFailure` | `true` | Fallback automático para memória se L2 falhar |
| `ChecklistSharing__MultiTierCache__Enabled` | `true` | Ativa o orquestrador L1 + L2 do compartilhamento |
| `ChecklistSharing__MultiTierCache__L1Memory__Enabled` | `true` | Ativa L1 em RAM |
| `ChecklistSharing__MultiTierCache__L1Memory__Provider` | `Memory` | Provedor L1 |
| `ChecklistSharing__MultiTierCache__L1Memory__ExpirationSeconds` | `600` | TTL máximo em RAM (mesmo para links de longa validade) |

### 2.2. Camada L2 (`CustomDistributed` — Upstash REST/TLS ou `Redis` TCP)

| Variável | Valor de exemplo | Descrição |
| --- | --- | --- |
| `ChecklistSharing__MultiTierCache__L2Distributed__Enabled` | `true` *(padrão `false`)* | Liga o cache distribuído L2 |
| `ChecklistSharing__MultiTierCache__L2Distributed__Provider` | `CustomDistributed` *(ou `Redis`)* | Provedor L2 |
| `ChecklistSharing__MultiTierCache__L2Distributed__ExpirationSeconds` | `1800` | TTL padrão quando o link **não** tem `ExpiresAtUtc` |
| `ChecklistSharing__MultiTierCache__L2Distributed__TimeoutMilliseconds` | `150` | Timeout Polly por operação no L2 |
| `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerFailureThreshold` | `3` | Falhas consecutivas para abrir o circuito |
| `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerBreakDurationSeconds` | `30` | Segundos com circuito aberto antes de testar de novo |
| `ChecklistSharing__MultiTierCache__L2Distributed__Compression` | `3` | `ECompressionType`: `0=None`, `1=Brotli`, `2=GZip`, **`3=Zstd`** (padrão recomendado para economizar espaço/banda no L2) |
| `ChecklistSharing__MultiTierCache__L2Distributed__MinBytesToCompress` | `1024` | Limiar mínimo em bytes para acionar compressão |
| `ChecklistSharing__MultiTierCache__L2Distributed__KeyPrefix` | `kcm:share:` | Prefixo de isolamento das chaves |
| `ChecklistSharing__MultiTierCache__L2Distributed__TimeoutSeconds` | `10` | Timeout do cliente HTTP/REST |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyType` | `2` | `ECryptoServiceType`: `0=Aes`, `1=Rsa`, **`2=AesGcm`** (padrão recomendado), `3=Base64`, `4=None` |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey` | `@Microsoft.KeyVault(...)` | **Obrigatória quando `CryptographyType` ≠ `4` (`None`).** Chave exclusiva do cache (32 bytes Base64) |

### 2.3. Credenciais do provedor L2 (preencher apenas o provedor escolhido)

**Opção A — Upstash / Redis REST (`CustomDistributed`):**

| Variável | Valor de exemplo |
| --- | --- |
| `CacheConfig__ProviderOptions__CustomDistributed__Mode` | `Rest` |
| `CacheConfig__ProviderOptions__CustomDistributed__Endpoint` | `https://<seu-endpoint>.upstash.io` |
| `CacheConfig__ProviderOptions__CustomDistributed__Token` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-CacheToken/)` |
| `CacheConfig__ProviderOptions__CustomDistributed__KeyPrefix` | `kcm:share:` |

**Opção B — Redis TCP (`Redis`):**

| Variável | Valor de exemplo |
| --- | --- |
| `CacheConfig__ProviderOptions__Redis__ConnectionString` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-RedisConnectionString/)` |
| `CacheConfig__ProviderOptions__Redis__InstanceName` | `kcm:` |

---

## 3. Exemplo via Azure CLI

```bash
az webapp config appsettings set \
  --resource-group "<SEU_RESOURCE_GROUP>" \
  --name "<NOME_DO_APP_SERVICE>" \
  --settings \
    ChecklistSharing__MultiTierCache__Enabled="true" \
    ChecklistSharing__MultiTierCache__L1Memory__Enabled="true" \
    ChecklistSharing__MultiTierCache__L1Memory__Provider="Memory" \
    ChecklistSharing__MultiTierCache__L1Memory__ExpirationSeconds="600" \
    ChecklistSharing__MultiTierCache__L2Distributed__Enabled="true" \
    ChecklistSharing__MultiTierCache__L2Distributed__Provider="CustomDistributed" \
    ChecklistSharing__MultiTierCache__L2Distributed__ExpirationSeconds="1800" \
    ChecklistSharing__MultiTierCache__L2Distributed__TimeoutMilliseconds="150" \
    ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerFailureThreshold="3" \
    ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerBreakDurationSeconds="30" \
    ChecklistSharing__MultiTierCache__L2Distributed__Compression="3" \
    ChecklistSharing__MultiTierCache__L2Distributed__MinBytesToCompress="1024" \
    ChecklistSharing__MultiTierCache__L2Distributed__KeyPrefix="kcm:share:" \
    ChecklistSharing__MultiTierCache__L2Distributed__TimeoutSeconds="10" \
    ChecklistSharing__MultiTierCache__L2Distributed__CryptographyType="2" \
    ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey="@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-CacheL2CryptoKey/)" \
    CacheConfig__ProviderOptions__CustomDistributed__Mode="Rest" \
    CacheConfig__ProviderOptions__CustomDistributed__Endpoint="https://<seu-endpoint>.upstash.io" \
    CacheConfig__ProviderOptions__CustomDistributed__Token="@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-CacheToken/)"
```

> **Atenção:** no `SmartCoreHub.Core.SDK`, `ECryptoServiceType.AesGcm = 2` e `ECryptoServiceType.None = 4`; `ECompressionType.Zstd = 3` e `ECompressionType.None = 0`.

---

## 4. Rollback rápido e validação

- **Desligar L2 sem redeploy:** defina `ChecklistSharing__MultiTierCache__L2Distributed__Enabled="false"` e aplique. A API volta instantaneamente para L1 (`Memory`) + PostgreSQL.
- **Conferência pós-configuração:**
  1. Gerar um link compartilhado e confirmar criação da chave com prefixo `kcm:share:` no provedor L2.
  2. Abrir o link e verificar resposta `200` com `ExpiresAtUtc` preservado.
  3. Regenerar ou excluir o link e confirmar remoção imediata da chave anterior.
  4. Conferir que o Log Stream **não** exibe `ShareToken` completo, `Token`, `ConnectionString` nem `CryptographyKey`.
