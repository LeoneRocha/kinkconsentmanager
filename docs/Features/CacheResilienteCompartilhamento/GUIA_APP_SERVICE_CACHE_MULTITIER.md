# Guia de Configuração do Cache em 2 Níveis no Azure App Service

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.4 · **Criado e atualizado em:** 25/12/2026  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia geral do App Service](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md) (precisa de revisão, ver a seção 11)

> [!IMPORTANT]
> **Este guia é da etapa 2 (L2 distribuído).** Não vale para a etapa 1.
> **Hoje nenhum código lê a seção `ChecklistSharing:MultiTierCache`.** A DI liga só `ChecklistSharing:Cache` (`backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs:79-82`). Por isso, nenhuma variável de `MultiTierCache` e nenhuma de `CacheConfig` que aparece aqui tem efeito hoje, salvo as indicadas na seção 1.
> Ligar o L2 só depois de D10 = "fazer o L2", da Política de Privacidade publicada e da etapa 1 concluída.

> [!CAUTION]
> Nunca versione connection string Redis, token ou chave de cache no Git, no JSON ou em log. Use referências ao Azure Key Vault. A chave do cache é exclusiva: não reutilize a chave de KEK nem o segredo do JWT.

---

## 1. O que já dá para fazer hoje

- **Desligar o cache atual:** `ChecklistSharing__Cache__Enabled=false`. Cada leitura pública passa a ir ao banco. Não há janela de cache. A alteração reinicia o app.
- **Encurtar o cache atual:** `ChecklistSharing__Cache__ExpirationMinutes`. O mínimo efetivo é 1 minuto (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/ChecklistSharingCacheOptions.cs:26`). Valor igual ou menor que 0 desliga a escrita (`:18`).
- **Não funciona:** `CacheConfig__Enabled` não desliga nada (seção 7).

---

## 2. Variáveis obrigatórias (só com L2 ligado)

| Variável | Tipo | Exemplo | Observação |
|---|---|---|---|
| `ChecklistSharing__MultiTierCache__L2Distributed__Enabled` | Não secreta | `true` | Liga o L2. Sem ela, o L2 fica desligado |
| `ChecklistSharing__MultiTierCache__L2Distributed__Provider` | Não secreta | `Redis` | Usar `Redis`. Não usar `CustomDistributed` (ver o plano, seção 5.3) |
| `CacheConfig__ProviderOptions__Redis__ConnectionString` | **Segredo** | `@Microsoft.KeyVault(...)` | Connection string com TLS (`rediss://` ou, no formato do Azure, `ssl=True`) |
| `CacheConfig__DefaultEntryOptions__CryptographyKey` | **Segredo** | `@Microsoft.KeyVault(...)` | 32 bytes em Base64. Chave exclusiva do cache |

> A variável `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey`, que aparecia no guia anterior, não é lida. A chave que o SDK usa é `CacheConfig__DefaultEntryOptions__CryptographyKey` (`CacheProviderHelper.cs:76-85` da fonte do SDK).

---

## 3. Variáveis opcionais (já fixas no JSON)

Os valores abaixo já estão no JSON da etapa 2 (seção 4). Só mude em runtime se precisar.

| Variável | Valor | Função |
|---|---|---|
| `CacheConfig__KeyPrefix` | `kcm` | Prefixo das chaves do Redis. Deve estar definido. Trocar este valor é a forma de religar (seção 8.4) |
| `ChecklistSharing__MultiTierCache__L1Memory__ExpirationSeconds` | `300` | TTL do L1 em memória (D3) |
| `ChecklistSharing__MultiTierCache__L2Distributed__ExpirationSeconds` | `3600` | Tempo fixo no L2, igual para todos os links (D2). Não depende da validade do link. Precisa ser maior que zero. Mudar reinicia o app e só vale para entradas novas |
| `ChecklistSharing__MultiTierCache__L2Distributed__ReadTimeoutMilliseconds` | `300` | Timeout da leitura no L2 `[S]` a medir |
| `ChecklistSharing__MultiTierCache__L2Distributed__WriteTimeoutMilliseconds` | `1000` | Timeout da escrita e da remoção no L2 `[S]` a medir |
| `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerFailureThreshold` | `3` | Falhas consecutivas para abrir o circuito |
| `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerBreakDurationSeconds` | `30` | Tempo com o circuito aberto |
| `CacheConfig__DefaultEntryOptions__Compression` | `3` (Zstd) | Compressão só no L2 |
| `CacheConfig__DefaultEntryOptions__CryptographyType` | `2` (AesGcm) | Cifra só no L2 |
| `CacheConfig__DefaultEntryOptions__MinBytesToCompress` | `1024` | Limiar para comprimir |

Códigos do SDK (fonte do SDK): `ECryptoServiceType` tem `AesGcm = 2` e `None = 4` (`Domain/Enums/ECryptoServiceType.cs`). `ECompressionType` tem `None = 0`, `Brotli = 1`, `GZip = 2` e `Zstd = 3` (`Domain/Enums/ECompressionType.cs`).

---

## 4. Configuração corrigida para a etapa 2

Valor de referência. **Não aplicar agora.** Os segredos ficam fora do arquivo.

```json
{
  "CacheConfig": {
    "Provider": "Memory",
    "KeyPrefix": "kcm",
    "DefaultEntryOptions": {
      "AbsoluteExpirationRelativeToNow": "00:05:00",
      "Compression": 3,
      "MinBytesToCompress": 1024,
      "CryptographyType": 2,
      "CryptographyKey": "",
      "TimeoutSeconds": 2
    },
    "ProviderOptions": {
      "Redis": { "ConnectionString": "" }
    }
  },
  "ChecklistSharing": {
    "Cache": { "Enabled": true, "ExpirationMinutes": 5 },
    "MultiTierCache": {
      "Enabled": true,
      "L1Memory": { "Enabled": true, "ExpirationSeconds": 300 },
      "L2Distributed": {
        "Enabled": false,
        "Provider": "Redis",
        "ExpirationSeconds": 3600,
        "ReadTimeoutMilliseconds": 300,
        "WriteTimeoutMilliseconds": 1000,
        "CircuitBreakerFailureThreshold": 3,
        "CircuitBreakerBreakDurationSeconds": 30
      }
    }
  }
}
```

Diferenças em relação ao JSON atual (`backend/APIs/KinkConsentManager.API/appsettings.json:206-228` e `:240-271`):
- `CacheConfig:KeyPrefix` não existe hoje. Sem ele, as chaves do Redis ficam sem prefixo (fonte do SDK `Infrastructure/Caching/Common/CacheProviderHelper.cs:30-31`).
- `L1Memory` cai de 600 para 300 s. Saem `Compression`, `CryptographyType` e a chave do L1, que não têm efeito (D9).
- `L2Distributed.Enabled` cai de `true` para `false`.
- `L2Distributed.ExpirationSeconds` sobe de 1800 para 3600 s (D2).
- Saem `CacheConfig:Enabled`, `FallbackToMemoryOnConnectionFailure` e `ProviderOptions:Redis:InstanceName`, que não têm efeito (seção 7).

---

## 5. Geração de chave dedicada

Gere a chave direto no cofre ou copie do terminal para o cofre. Não salve em arquivo, não cole no chat e não grave no histórico do shell.

**PowerShell (Windows):**

```powershell
$cacheKeyBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($cacheKeyBytes)
[Convert]::ToBase64String($cacheKeyBytes)
```

**Bash / OpenSSL (Linux/macOS):**

```bash
openssl rand -base64 32
```

Uma chave válida tem 32 bytes, que dá 44 caracteres em Base64. Chave de outro tamanho ou que não seja Base64 é rejeitada pela validação de inicialização (RN-17, plano 5.3). Sem essa validação, o SDK aceitaria a chave e a derivaria por SHA-256 (fonte do SDK `Domain/Security/Cryptography/AesGcmCryptoAdapter.cs:210-233`).

---

## 6. Key Vault

- Guardar a connection string e a chave como segredos do Key Vault. No App Service, usar a referência: `@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO>/)`.
- A identidade do App Service precisa de permissão de leitura de segredos. `[S]` Configurar e conferir no ambiente.
- Trocar a chave torna as entradas antigas indecifráveis. O acerto vira falta de cache e a entrada é removida, sem contar no circuito (RN-19). Trocar a chave exige religar com nova versão de prefixo (RN-21, seção 8.4).

Exemplo com Azure CLI, sem ligar o L2 ainda:

```bash
az webapp config appsettings set \
  --resource-group "<GRUPO_DE_RECURSOS>" \
  --name "<NOME_DO_APP_SERVICE>" \
  --settings \
    CacheConfig__DefaultEntryOptions__CryptographyKey="@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO_DA_CHAVE>/)" \
    CacheConfig__ProviderOptions__Redis__ConnectionString="@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO_REDIS>/)"
```

Ligar o L2 é um comando separado (seção 8.1, passo 6).

---

## 7. Variáveis que hoje não têm efeito, e por quê

| Variável | Efeito hoje | Motivo |
|---|---|---|
| `CacheConfig__Enabled` | Nenhum | `Service/Caching/CacheService.cs` não lê a flag (fonte do SDK) |
| `CacheConfig__FallbackToMemoryOnConnectionFailure` | Nenhum | Só declarada, sem consumidor (fonte do SDK `Domain/DTOs/Common/CacheConfigurationDto.cs:23`). Não há fallback silencioso para memória. `[S]` Falha do provedor chega ao chamador; o código deve isolar (RN-10) |
| `CacheConfig__ProviderOptions__Redis__InstanceName` | Nenhum | Sem leitor (fonte do SDK `Domain/DTOs/Common/CacheProviderOptions.cs:47`). O prefixo do Redis é `CacheConfig__KeyPrefix` |
| `CacheConfig__ProviderOptions__CustomDistributed__*` (`Mode`, `Endpoint`, `Token`, `KeyPrefix`, `TimeoutSeconds`, `CryptographyType`, `CryptographyKey`) | Nenhum no caminho ativo | Hoje só o provedor Memory é usado. `Mode` é lido na montagem (fonte do SDK `Infrastructure/Caching/DependencyInjection/SdkCachingServiceCollectionExtensions.cs:152`), mas nenhum código resolve esse provedor. Não usar REST (seção 10) |
| `ChecklistSharing__MultiTierCache__*` (todas) | Nenhum | Nenhum código lê a seção (`WebApplicationBuilderServicesConfigure.cs:79-82`) |
| `ChecklistSharing__MultiTierCache__L1Memory__Compression`, `__MinBytesToCompress`, `__CryptographyType`, `__CryptographyKey` | Nenhum, mesmo na etapa 2 | O provedor Memory grava bytes sem transformação (fonte do SDK `Infrastructure/Caching/Providers/MemoryCacheProvider.cs:67-77`). D9 |
| `ChecklistSharing__MultiTierCache__L2Distributed__KeyPrefix` | Nenhum | O Redis usa `CacheConfig__KeyPrefix` (fonte do SDK `RedisCacheProvider.cs:86`) |
| `ChecklistSharing__MultiTierCache__L2Distributed__TimeoutMilliseconds` e `__TimeoutSeconds` | Nenhum | Sem leitor. O timeout efetivo é o do Polly (plano, CRC-L2) |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey` | Nenhum | Não é lida. Usar `CacheConfig__DefaultEntryOptions__CryptographyKey` |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyType`, `__Compression`, `__MinBytesToCompress` | Nenhum | Sem leitor. Valem `CacheConfig__DefaultEntryOptions__*` |

**Ativas hoje:** `ChecklistSharing__Cache__Enabled` e `ChecklistSharing__Cache__ExpirationMinutes` (seção 1).

---

## 8. Passos: ligar, validar, desligar e religar

### 8.1. Ligar

1. Confirmar: D10 = "fazer o L2", D1 reconfirmada, D13 decidida e Política publicada nos 3 idiomas (CRC-L3 no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)).
2. Gerar a chave (seção 5) e guardá-la no cofre.
3. Guardar a connection string com TLS no cofre.
4. Definir as duas referências de segredo (seção 6). Salvar. O app reinicia.
5. Conferir que a API responde normalmente, ainda com o L2 desligado.
6. Definir `ChecklistSharing__MultiTierCache__L2Distributed__Enabled=true`. Salvar. O app reinicia. Conferir no log de subida que o L2 ligou. Se houver erro de configuração, o L2 fica desligado e a API continua no ar (RN-17): corrigir e repetir.
7. Validar (8.2).

### 8.2. Validar

Use dados sintéticos e um ambiente de teste.

1. Criar um link e abri-lo. Esperado: resposta 200 com `expiresAtUtc` preenchido, se o link tiver validade.
2. No Redis: as chaves começam com `kcm:share:v3:` e têm um hash no final. Nenhum texto legível. Nenhum token completo. Use `SCAN`, nunca `KEYS`.
3. Revogar o link. O GET deve responder 404 (RN-11).
4. Reiniciar o app. A leitura deve vir do L2, e o log deve mostrar só camada e resultado.
5. Conferir o Log Stream: nenhum token, connection string, chave ou conteúdo (RN-13, RN-23).
6. Parar o Redis em um ambiente de teste. GET, POST, PUT, PATCH e DELETE devem responder sem 500 (RN-10).

### 8.3. Desligar (reinicia o app)

1. Definir `ChecklistSharing__MultiTierCache__L2Distributed__Enabled=false`. Salvar. O app reinicia.
2. A API passa a ler e gravar só no L1 e no banco. As entradas no Redis expiram sozinhas em até 60 min (tempo fixo padrão).
3. Revogações feitas enquanto o L2 estava desligado não chegam ao Redis. Por isso, religar exige a seção 8.4 (RN-21).
4. Opcional: apagar as chaves com prefixo `kcm:share:` no Redis, em lotes com `SCAN`.

### 8.4. Religar (obrigatório após desligar)

Escolha uma das duas opções antes de ligar de novo:

- **A. Trocar a versão do prefixo:** definir `CacheConfig__KeyPrefix` com uma nova versão, por exemplo `kcm2`. Não precisa de código. As entradas antigas ficam órfãs e expiram.
- **B. Limpar:** apagar no Redis as chaves do prefixo antigo, em lotes com `SCAN`, antes de ligar.

Depois, seguir os passos 6 e 7 da seção 8.1.

---

## 9. Conferência de privacidade (LGPD)

- [ ] A Política de Privacidade nos 3 idiomas diz o fornecedor do L2, a região e o que fica lá (conteúdo cifrado e metadados). Hoje não diz (`frontend/src/assets/i18n/pages/info/privacy/pt-BR.json:41` e `:64`).
- [ ] A cópia da Política guardada no aceite (`pt-BR.json:19`) foi avaliada. Se o texto mudou, houve nova versão.
- [ ] A região do L2 é a mesma da API e foi registrada (D13). A API de produção aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`).
- [ ] No Redis só há texto cifrado (AES-GCM). A chave é exclusiva do cache. A conexão usa TLS (`rediss://` ou `ssl=True`).
- [ ] Chave e connection string só no cofre. Nenhum valor em JSON, Git, log ou chat.
- [ ] Exclusão de conta limpa o L2 (BE-T20 no plano).
- [ ] Revogação e exclusão valem mesmo com o L2 fora (RN-12, RN-14).
- [ ] Log sem token, chave, connection string ou conteúdo (RN-13, RN-23).
- [ ] Acordo de tratamento de dados com o fornecedor. `[S]` A confirmar com o PO.
- [ ] Quem tem acesso ao cofre e ao Redis está registrado.

---

## 10. Por que não REST nem `ApplyRuntimeDefaults`

- **REST (`Mode: Rest`):** chave e valor vão no caminho da URL de um GET (fonte do SDK `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedRestCacheProvider.cs:82-87`). Exige `Endpoint` e `Token` (`:36-46`). A URL pode ir para a telemetria (plano, 5.3).
- **`ApplyRuntimeDefaults`:** altera um singleton e sobrescreve seis campos a cada chamada (fonte do SDK `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedCacheProvider.cs:104-118`). Redis não precisa dele.

---

## 11. Revisão pendente do guia geral

`ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` precisa ser revisado antes da etapa 2. Não foi editado nesta revisão. Pontos a corrigir, por linha:

- Linha 122: `CacheConfig__Enabled` apresentado como ligando o stack. Não tem efeito.
- Linha 124: `FallbackToMemoryOnConnectionFailure` apresentado como fallback. Não tem efeito.
- Linha 127: `InstanceName` apresentado como prefixo do Redis. Não tem efeito.
- Linhas 133 a 152: variáveis de `MultiTierCache` apresentadas como válidas. Nenhuma tem leitor hoje.
- Linhas 137 e 139: compressão e cifra do L1 apresentadas como economia de RAM. Não têm efeito (D9).

---

## 12. Histórico

- **0.4 (25/12/2026):** L2 com tempo fixo de 60 min por padrão, igual para todos os links (D2). L1 em 5 min (D3).
- **0.3 (25/12/2026):** reescrita. Marcada como etapa 2. Variáveis sem efeito listadas. Configuração corrigida (L1 de 300 s, L2 desligado, prefixo `kcm`, chave em `CacheConfig:DefaultEntryOptions`). Passos de ligar, validar, desligar e religar. Removidas as duplicatas e a opção REST.
