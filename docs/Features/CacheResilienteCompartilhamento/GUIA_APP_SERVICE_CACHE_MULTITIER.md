# Guia de Configuração do Cache em 2 Níveis no Azure App Service

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.7 · **Criado e atualizado em:** 25/12/2026  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia geral do App Service](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md) (revisado pela CRC-27, ver a seção 11)

> [!IMPORTANT]
> **O L2 vem ligado por padrão** (`MultiTierCache:Defaults:L2Distributed:Enabled = true`, `Provider = "Redis"`, herdado pelo perfil `MultiTierCache:Profiles:ChecklistSharing`). Não é preciso ligá-lo.
> **O serviço do L2 é o Upstash (`rediss://`).** Para ele funcionar, faltam duas coisas: a connection string do Upstash com TLS (`CacheConfig__ProviderOptions__Redis__ConnectionString`) e a chave de cache (`MultiTierCache__Defaults__Protection__CryptographyKey`). A seção legada `ChecklistSharing__MultiTierCache__*` segue aceita por retrocompatibilidade (`D1`, apenas chaves explicitamente definidas sobrepõem o perfil unificado). Sem cada uma, a API sobe e o efeito está na seção 2.1.
> **Status da implementação (`25/12/2026`):** `CRC-L1`, `CRC-L2` e o smoke real contra Upstash (`rediss://`, `2,6–3,1 ms`) estão concluídos e validados. Internamente, o `SmartCoreHub.Core.SDK` abre a conexão TCP/TLS via `CustomDistributedTcpCacheProvider.CreateConnection(...)` (ver seção 2.2), mas o provedor configurado no KCM permanece `Redis` com `CacheConfig__ProviderOptions__Redis__ConnectionString`.

> [!CAUTION]
> Nunca versione connection string Redis, token ou chave de cache no Git, no JSON ou em log. Use referências ao Azure Key Vault. A chave do cache é exclusiva: não reutilize a chave de KEK nem o segredo do JWT.

---

## 1. O que já dá para fazer hoje

- **Interruptor geral (D7, decidida pelo PO em 25/12/2026):** `ChecklistSharing__Cache__Enabled=false` desliga L1 e L2 do compartilhamento, no modo novo e no legado. A seção ausente não desliga. A alteração reinicia o app e cada leitura pública passa a ir ao banco.
- **Interruptores gerais do motor:** `MultiTierCache__Defaults__Enabled=false` desliga todos os perfis, e `MultiTierCache__Defaults__L2Distributed__Enabled=false` desliga o L2 de todos. Eles vencem os `Enabled: true` dos perfis e as chaves legadas `ChecklistSharing__MultiTierCache__*`.
- **Também desligam os dois níveis do compartilhamento:** `CacheConfig__Enabled=false`, `MultiTierCache__Profiles__ChecklistSharing__Enabled=false` e o legado `ChecklistSharing__MultiTierCache__Enabled=false` (`D1`). Para religar, ver a seção 8.4.
- **Cache legado desligado:** com o cache desligado por configuração, a revogação não chega ao L2. Por isso o religar exige novo prefixo ou limpeza (seção 8.4).
- **Ajustar o tempo do cache atual:** `ChecklistSharing__Cache__ExpirationMinutes`. O mínimo efetivo é 1 minuto (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/ChecklistSharingCacheOptions.cs:26`). Valor igual ou menor que 0 desliga a escrita (`:18`).
- **Valores aceitos (modo novo):** `MultiTierCache__Defaults__Protection__CryptographyType` só `2` (AesGcm); `MultiTierCache__Defaults__Protection__Compression` só `3` (Zstd) ou `0` (None). Outro valor desliga L1 e L2, com erro no log.

---

## 2. Variáveis para o L2 funcionar

| Variável | Tipo | Exemplo | Observação |
|---|---|---|---|
| `CacheConfig__ProviderOptions__Redis__ConnectionString` | **Segredo** | `@Microsoft.KeyVault(...)` | Connection string do Upstash, com TLS: `rediss://` (exemplo na seção 2.2) |
| `MultiTierCache__Defaults__Protection__CryptographyKey` | **Segredo** | `@Microsoft.KeyVault(...)` | 32 bytes em Base64. Chave exclusiva do cache. Vale para L1 e L2 de todos os perfis (pode ser sobrescrita em `MultiTierCache__Profiles__<Perfil>__Protection__CryptographyKey`). Variável legada `ChecklistSharing__MultiTierCache__Protection__CryptographyKey` continua aceita por retrocompatibilidade (`D1`) |

> Não precisa definir `MultiTierCache__Defaults__L2Distributed__Enabled` nem `MultiTierCache__Profiles__ChecklistSharing__L2Distributed__Enabled`: o padrão é `true`. Para desligar, defina `false` (seção 8.3).
> As variáveis `CacheConfig__DefaultEntryOptions__CryptographyKey` e `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey` não são lidas. A chave é a de `MultiTierCache__Defaults__Protection__CryptographyKey` (ou override por perfil; ver seção 7).

### 2.1. O que acontece sem cada uma

| Situação | Efeito | Log na subida |
|---|---|---|
| Sem connection string (com chave válida) | L2 desligado. Cache em memória (L1) + banco. A API sobe | Aviso |
| Sem chave, ou chave inválida (com ou sem connection string) | L1 e L2 desligados. Nada é gravado nem lido do cache. A leitura vai ao banco. A API sobe | Erro |
| Cifra diferente de AesGcm, ou compressão diferente de Zstd ou None | L1 e L2 desligados. A API sobe | Erro |
| Connection string sem TLS real (URI que não seja `rediss://`, ou formato clássico sem `ssl=True`) | L2 desligado. L1 + banco | Erro |
| `CustomDistributed__ConnectionString` preenchida, esquema efetivo (`SslScheme`, senão `Scheme`, senão `rediss`) diferente de `rediss`, ou `SupportedSchemes` não vazia sem `rediss` | L2 desligado. L1 + banco | Erro |
| Com as duas válidas | L1 + L2 + banco | Confirmação de que o L2 está ligado |

A regra vale em todos os ambientes, inclusive o local.

### 2.2. Exemplo de connection string (valores fictícios)

Formato do Upstash, com TLS. Os valores abaixo são só de exemplo. A senha real sai do painel do Upstash e vai direto para o cofre, nunca para o JSON, o Git ou o chat:

```text
rediss://default:SENHA_FICTICIA_NAO_USAR@exemplo-fake-12345.upstash.io:6379
```

- Esquema `rediss://` (com dois `s`): TLS obrigatório (RN-17). Em URI, só `rediss` vale: `redis://...?ssl=true` é recusada, porque o SDK conectaria sem TLS. `ssl=True` vale apenas no formato clássico (`host:porta,password=...,ssl=True`).
- Não usar a API REST do Upstash: ela põe a chave na URL (seção 10).
- Host, porta e senha saem do painel do Upstash `[S]`.
- **Uso interno de `CustomDistributedTcpCacheProvider` no SDK:** ao resolver o `IConnectionMultiplexer` para `Provider = "Redis"`, o `SmartCoreHub.Core.SDK` (`SdkCachingServiceCollectionExtensions.cs:157-166`) chama `CustomDistributedTcpCacheProvider.CreateConnection(...)` internamente e lê `Scheme`, `SslScheme` e `SupportedSchemes` da seção `CacheConfig:ProviderOptions:CustomDistributed`. Mesmo assim, no KCM a variável de segredo configurada no App Service é **sempre** `CacheConfig__ProviderOptions__Redis__ConnectionString`.
- **Não usar `CustomDistributed__Endpoint` nem `CustomDistributed__Token`.** Elas são do modo REST e não ligam o L2 deste desenho.
- **Deixar `CacheConfig__ProviderOptions__CustomDistributed__ConnectionString` vazia.** O SDK prioriza essa conexão sobre a do Redis (`SdkCachingServiceCollectionExtensions.cs:157-167`). O esquema efetivo (`SslScheme`, senão `Scheme`, senão `rediss`) precisa ser `rediss`, e `SupportedSchemes`, quando não vazia, precisa conter `rediss`: sem isso o SDK lê a URI inteira como nome de host, com a senha. Se uma dessas condições falhar, o KCM desliga o L2 e registra erro.

---

## 3. Variáveis de tempo e de dimensionamento (já estão no JSON da seção 4)

A estrutura é unificada em **`MultiTierCache`**: `Defaults` define os padrões globais da aplicação (proteção, provedor L2, timeouts e circuit breaker), e cada entrada em `Profiles` herda esses padrões e sobrescreve apenas o que for específico da funcionalidade (como namespace, versão e tempos de expiração). Os tempos são iguais para todos os links, não dependem da validade do link (RN-06) e não são renovados a cada leitura.

| Variável | Valor | Função |
|---|---|---|
| `MultiTierCache__Profiles__ChecklistSharing__KeyNamespace` | `share` | Namespace do compartilhamento após o prefixo global (`kcm:share:v3:{hash}`) |
| `MultiTierCache__Profiles__ChecklistSharing__KeyVersion` | `v3` | Versão lógica das chaves do compartilhamento |
| `MultiTierCache__Profiles__ChecklistSharing__L1Memory__ExpirationSeconds` | `300` | **Tempo do L1 (memória) do compartilhamento, em segundos.** Igual para todos os links (D3). Máximo de 5 min para não pesar na memória do servidor. Mudar reinicia o app |
| `MultiTierCache__Profiles__ChecklistSharing__L2Distributed__ExpirationSeconds` | `3600` | **Tempo do L2 (Redis) do compartilhamento, em segundos.** Igual para todos os links (D2, RN-15). Precisa ser maior que zero. Mudar reinicia o app e só vale para entradas novas |
| `CacheConfig__KeyPrefix` | `kcm` | Prefixo das chaves do Redis. Deve estar definido. Trocar este valor é uma das formas de religar (seção 8.4) |
| `MultiTierCache__Defaults__L2Distributed__ReadTimeoutMilliseconds` | `300` | Timeout padrão da leitura no L2 `[S]` a medir |
| `MultiTierCache__Defaults__L2Distributed__WriteTimeoutMilliseconds` | `1000` | Timeout padrão da escrita e da remoção no L2 `[S]` a medir |
| `MultiTierCache__Defaults__L2Distributed__CircuitBreakerFailureThreshold` | `3` | Falhas seguidas para abrir o circuito (isolado por perfil/provedor) |
| `MultiTierCache__Defaults__L2Distributed__CircuitBreakerBreakDurationSeconds` | `30` | Tempo padrão com o circuito aberto |
| `MultiTierCache__Defaults__Protection__Compression` | `3` (Zstd) | Compressão padrão antes de gravar, no L1 e no L2 |
| `MultiTierCache__Defaults__Protection__MinBytesToCompress` | `1024` | Limiar padrão para comprimir. Só comprime se reduzir o tamanho |
| `MultiTierCache__Defaults__Protection__CryptographyType` | `2` (AesGcm) | Cifra padrão antes de gravar, no L1 e no L2 |

Códigos do SDK (fonte do SDK): `ECryptoServiceType` tem `AesGcm = 2` e `None = 4` (`Domain/Enums/ECryptoServiceType.cs`). `ECompressionType` tem `None = 0`, `Brotli = 1`, `GZip = 2` e `Zstd = 3` (`Domain/Enums/ECompressionType.cs`).

---

### 3.1. O que esperar de link vencido e de link revogado

O cache não confere se o link venceu, e o acerto não consulta o banco. Se a entrada está no cache, ela responde. Quando a entrada sai, a próxima leitura vai ao banco, que filtra o link vencido e responde 404. Nada é gravado nesse caso.

| Caso | Até quando ainda abre |
|---|---|
| Revogado ou conta excluída, remoção ok, réplica que atendeu | Não abre mais, salvo leitura em andamento |
| Idem, outras réplicas | Até 5 min (L1 delas) |
| Remoção no L2 falhou, ou leitura em andamento regravou a entrada depois da remoção | Até 60 min no L2 mais 5 min no L1 após promoção: cerca de 65 min |
| Link vencido | Até cerca de 65 min. Nada é removido no vencimento |

- Revogação e exclusão de conta removem do cache no commit (RN-03, RN-12). O PATCH do dono também invalida, então a mudança vale logo no caso normal.
- As duas causas de atraso (falha de remoção e corrida) podem mostrar conteúdo anterior a uma edição pelo mesmo prazo. É consequência da decisão de 25/12/2026.
- Com o banco fora e a entrada no cache, o acerto só responde se o link traz nome de exibição no snapshot do perfil. Sem ele, a leitura do perfil no banco falha e a resposta é erro.
- Com o Redis fora, operações que invalidam o link levam cerca de 2 s (2 tentativas de 1000 ms, RN-20), medido pelo `qa` em 25/12/2026. Esse tempo vale por link invalidado: a exclusão de conta ou de checklist com vários links soma cerca de 2 s para cada um.
- Exclusão do checklist: o cache só é removido quando a exclusão conclui. Se ela falhar, a entrada permanece até expirar, mesmo que o link já tenha sido removido no banco antes da falha (aceito pelo PO em 25/12/2026).
- O `expiresAtUtc` da resposta vem do `ExpiresAtUtc` guardado, só para exibir `Expira em` igual ao do banco (RN-07).

---

## 4. Configuração de referência

Valor de referência. Os segredos ficam fora do arquivo.

```json
{
  "CacheConfig": {
    "Enabled": true,
    "Provider": "Memory",
    "KeyPrefix": "kcm",
    "FallbackToMemoryOnConnectionFailure": true,
    "DefaultEntryOptions": {
      "AbsoluteExpirationRelativeToNow": "00:05:00",
      "TimeoutSeconds": 2
    },
    "Logging": {
      "Enabled": false,
      "Level": "Information",
      "LogHits": true,
      "LogMisses": true
    },
    "ProviderOptions": {
      "Memory": {
        "SizeLimit": null
      },
      "Redis": {
        "ConnectionString": "",
        "InstanceName": "kcm:",
        "EnableCircuitBreaker": false,
        "CircuitBreakerFailureThreshold": 2,
        "CircuitBreakerBreakDurationSeconds": 30
      },
      "CustomDistributed": {
        "Mode": "Rest",
        "Scheme": "rediss",
        "SslScheme": "rediss",
        "SupportedSchemes": [
          "redis",
          "rediss"
        ],
        "Endpoint": "",
        "Token": "",
        "ConnectionString": "",
        "KeyPrefix": "kcm:share:",
        "TimeoutSeconds": 10,
        "CryptographyType": 4,
        "CryptographyKey": ""
      }
    }
  },
  "ChecklistSharing": {
    "Cache": {
      "Enabled": true,
      "ExpirationMinutes": 5
    }
  },
  "MultiTierCache": {
    "Defaults": {
      "Enabled": true,
      "KeyNamespace": "default",
      "KeyVersion": "v1",
      "Protection": {
        "Compression": 3,
        "MinBytesToCompress": 1024,
        "CryptographyType": 2,
        "CryptographyKey": ""
      },
      "L1Memory": {
        "Enabled": true,
        "ExpirationSeconds": 300
      },
      "L2Distributed": {
        "Enabled": true,
        "Provider": "Redis",
        "ExpirationSeconds": 3600,
        "ReadTimeoutMilliseconds": 300,
        "WriteTimeoutMilliseconds": 1000,
        "CircuitBreakerFailureThreshold": 3,
        "CircuitBreakerBreakDurationSeconds": 30
      }
    },
    "Profiles": {
      "ChecklistSharing": {
        "Enabled": true,
        "KeyNamespace": "share",
        "KeyVersion": "v3",
        "L1Memory": {
          "Enabled": true,
          "ExpirationSeconds": 300
        },
        "L2Distributed": {
          "Enabled": true,
          "ExpirationSeconds": 3600
        }
      },
      "AuthIdentityLookup": {
        "Enabled": false,
        "KeyNamespace": "auth",
        "KeyVersion": "v1",
        "L1Memory": {
          "Enabled": true,
          "ExpirationSeconds": 30
        },
        "L2Distributed": {
          "Enabled": true,
          "ExpirationSeconds": 180
        }
      }
    }
  }
}
```

Diferenças e observações sobre o JSON:
- `CacheConfig:Enabled`, `FallbackToMemoryOnConnectionFailure`, `Logging:Enabled`, `ProviderOptions:Redis:InstanceName` e `ProviderOptions:CustomDistributed` ficam mantidos com valores padrão no `appsettings.json` e `appsettings.Development.json`. O kill switch `CacheConfig:Enabled = false` é respeitado pelo `SharedChecklistMultiTierCacheConfigurationResolver` e pelo `MultiTierCacheProfileResolver` (desliga L1 e L2 de todos os perfis).
- `ChecklistSharing` mantém apenas a seção legada `Cache` (`Enabled` como interruptor geral `D7` e `ExpirationMinutes` para fallback legado).
- `MultiTierCache` é a **fonte única**: `Defaults` define proteção (`Zstd = 3`, `AesGcm = 2`, chave vazia no arquivo versionado), provedor (`Redis`), timeouts e circuit breaker; `Profiles:ChecklistSharing` define namespace (`share`), versão (`v3`) e TTLs (`L1: 300 s`, `L2: 3600 s`); `Profiles:AuthIdentityLookup` vem desligado por padrão (`Enabled: false`, `L1: 30 s`, `L2: 180 s`).
- `CacheConfig:KeyPrefix = "kcm"` define o prefixo efetivo das chaves do Redis (`kcm:share:v3:{hash}`).
- `CacheConfig:DefaultEntryOptions` fica sem cifra nem compressão. A proteção é feita uma única vez por `MultiTierCache:Defaults:Protection` (ou override do perfil).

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

Uma chave válida tem 32 bytes, que dá 44 caracteres em Base64. Chave de outro tamanho ou que não seja Base64 é rejeitada pela validação de inicialização (RN-17, plano seção 5.3). Chave vazia nunca cai para a chave de `SecuritySettings`: o cache fica desligado.

---

## 6. Key Vault e troca de chave

- Guardar a connection string e a chave como segredos do Key Vault. No App Service, usar a referência: `@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO>/)`.
- A identidade do App Service precisa de permissão de leitura de segredos. `[S]` Configurar e conferir no ambiente.

Exemplo com Azure CLI:

```bash
az webapp config appsettings set \
  --resource-group "<GRUPO_DE_RECURSOS>" \
  --name "<NOME_DO_APP_SERVICE>" \
  --settings \
    MultiTierCache__Defaults__Protection__CryptographyKey="@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO_DA_CHAVE>/)" \
    CacheConfig__ProviderOptions__Redis__ConnectionString="@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO_UPSTASH>/)"
```

Esse comando não liga nada a mais: o L2 já vem ligado por padrão. Ele só entrega os dois segredos. Ver a seção 8.1.

### 6.1. Troca de chave

Trocar a chave com o L2 ligado:
1. Gerar a nova chave (seção 5) e guardá-la no cofre, em outro segredo.
2. Apontar `MultiTierCache__Defaults__Protection__CryptographyKey` (nome recomendado) para o novo segredo e **remover** `ChecklistSharing__MultiTierCache__Protection__CryptographyKey`, se existir: a legada prevalece sobre a nova (D1) e a API registra um aviso na subida quando as duas diferem. O perfil de login não lê a chave legada. Salvar. O app reinicia.
3. As entradas cifradas com a chave antiga não decifram. Na leitura, viram falta de cache e são removidas (RN-25). Não há troca em lote: o banco responde e grava de novo com a chave nova.
4. As entradas antigas expiram sozinhas em até 60 min. Se a chave antiga tiver vazado, apagar também as chaves com prefixo `kcm:share:` no Redis, em lotes com `SCAN`.

Não há suporte a duas chaves ao mesmo tempo. A troca é uma só.

---

## 7. Variáveis que hoje não têm efeito, e por quê

| Variável | Efeito | Motivo |
|---|---|---|
| `CacheConfig__Enabled` | Desliga L1 e L2 do compartilhamento | Respeitada pelo `SharedChecklistMultiTierCacheConfigurationResolver` (o `CacheService` genérico do SDK não a lê diretamente). Mantida como `true` no JSON como interruptor global |
| `CacheConfig__FallbackToMemoryOnConnectionFailure` | Nenhum | Só declarada, sem consumidor (fonte do SDK `Domain/DTOs/Common/CacheConfigurationDto.cs:23`). Não há fallback silencioso para memória. `[S]` Falha do provedor chega ao chamador; o código deve isolar (RN-10) |
| `CacheConfig__ProviderOptions__Redis__InstanceName` | Nenhum | Sem leitor (fonte do SDK `Domain/DTOs/Common/CacheProviderOptions.cs:47`). O prefixo do Redis é `CacheConfig__KeyPrefix` |
| `CacheConfig__ProviderOptions__CustomDistributed__*` (`Scheme`, `SslScheme`, `SupportedSchemes`, `Mode`, `Endpoint`, `Token`, `ConnectionString`, `KeyPrefix`, `TimeoutSeconds`, `CryptographyType`, `CryptographyKey`) | **Parcial** (`Scheme`, `SslScheme`, `SupportedSchemes` ativos) | `CustomDistributedTcpCacheProvider.CreateConnection(...)` é chamado internamente pelo SDK para criar o `IConnectionMultiplexer` TCP/TLS do `Redis` e lê `Scheme`, `SslScheme` e `SupportedSchemes`. `Endpoint`, `Token`, `KeyPrefix`, `CryptographyType` e `CryptographyKey` não são usados no caminho ativo, e `ConnectionString` deve permanecer vazia (ver seção 2.2) |
| `CacheConfig__DefaultEntryOptions__Compression`, `__MinBytesToCompress`, `__CryptographyType`, `__CryptographyKey` | Nenhum | O serviço passa `None` explícito ao provedor. A proteção é `MultiTierCache__Defaults__Protection__*` (ou override do perfil) |
| `ChecklistSharing__MultiTierCache__L1Memory__Compression`, `__MinBytesToCompress`, `__CryptographyType`, `__CryptographyKey` | Nenhum | Não são lidas. Compressão e cifra estão em `MultiTierCache__Defaults__Protection__*` |
| `ChecklistSharing__MultiTierCache__L2Distributed__KeyPrefix` | Nenhum | O Redis usa `CacheConfig__KeyPrefix` (fonte do SDK `RedisCacheProvider.cs:86`) |
| `ChecklistSharing__MultiTierCache__L2Distributed__TimeoutMilliseconds` e `__TimeoutSeconds` | Nenhum | Sem leitor. O timeout efetivo é o do Polly (plano, CRC-L2) |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey` | Nenhum | Não é lida. Usar `MultiTierCache__Defaults__Protection__CryptographyKey` |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyType`, `__Compression`, `__MinBytesToCompress` | Nenhum | Sem leitor. Valem `MultiTierCache__Defaults__Protection__*` |

**Também ativas:** `ChecklistSharing__Cache__Enabled` (interruptor geral, D7), `ChecklistSharing__Cache__ExpirationMinutes` (só no modo legado, sem perfil unificado nem seção legada `MultiTierCache`) e, por retrocompatibilidade (`D1`), apenas as chaves ativas explicitamente informadas em `ChecklistSharing__MultiTierCache__*` (`Enabled`, `Protection:*`, `L1Memory:{Enabled,ExpirationSeconds}`, `L2Distributed:{Enabled,Provider,ExpirationSeconds,ReadTimeoutMilliseconds,WriteTimeoutMilliseconds,CircuitBreaker*}`).

---

## 8. Passos: ligar, validar, desligar e religar

### 8.1. Ligar (o L2 já vem ligado)

1. Confirmar, para produção: a região do Upstash registrada e a Política de Privacidade publicada nos 3 idiomas (CRC-29 e CRC-15 no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)). Em ambiente de teste, pode ser antes.
2. Gerar a chave (seção 5) e guardá-la no cofre.
3. Guardar a connection string do Upstash, com `rediss://`, no cofre. O PO configura as variáveis.
4. Definir as duas referências de segredo (seção 6). Salvar. O app reinicia.
5. No log de subida, conferir: o L2 está ligado (Information). Se houver aviso (Warning, sem connection string) ou erro (chave inválida), o L2 fica desligado e a API continua no ar (RN-17): corrigir e reiniciar.
6. Validar (8.2).

### 8.2. Validar

Use dados sintéticos e um ambiente de teste.

1. Criar um link e abri-lo. Esperado: resposta 200 com `expiresAtUtc` preenchido, se o link tiver validade.
2. No Redis (Upstash): as chaves começam com `kcm:share:v3:` e têm um hash no final. Nenhum texto legível. Nenhum token completo. Use `SCAN`, nunca `KEYS`.
3. **Valor que não decifra:** sobrescrever, em teste, o valor de uma dessas chaves com texto qualquer. Abrir o link. Esperado: resposta como se não houvesse cache, a chave é removida e o log tem erro de conteúdo ilegível (CA-19, RN-27).
4. Revogar o link. O GET deve responder 404 (RN-11). Na réplica que atendeu, na hora (RN-09).
5. **Promoção (CA-23):** reiniciar o app (L1 vazio). O primeiro acesso responde do L2 e promove ao L1, sem consultar o banco. O acesso seguinte responde do L1. No log, a sequência deve ser: acerto no L2, promoção, acerto no L1. Nenhum "falta de cache" nesse trecho.
6. **Duas réplicas** (só em teste, com o mesmo Redis): criar o link na réplica A, abrir na B (leitura do L2), revogar na A. A responde 404 na hora. B pode abrir por até 5 min pelo L1 dela (CA-24). Depois desse prazo, 404. Não escalar produção antes da CRC-35 (seção 8.5).
7. Reiniciar o app. A leitura deve vir do L2, e o log deve mostrar só camada e resultado.
8. Conferir o Log Stream: nenhum token, connection string, chave ou conteúdo (RN-13, RN-23, RN-27).
9. Parar o Redis em um ambiente de teste. GET, POST, PUT, PATCH e DELETE devem responder sem 500 (RN-10). O log deve ter erro de falha e a abertura do circuito.
10. Subir sem chave e sem connection string, em teste. A API deve subir, com o log de aviso ou erro (CA-15).

### 8.3. Desligar (reinicia o app)

1. Definir `MultiTierCache__Profiles__ChecklistSharing__L2Distributed__Enabled=false` (só o L2 do compartilhamento), `MultiTierCache__Defaults__L2Distributed__Enabled=false` (L2 de todos os perfis), `MultiTierCache__Profiles__ChecklistSharing__Enabled=false` (todo o cache do compartilhamento), `MultiTierCache__Defaults__Enabled=false` (todos os perfis) ou `ChecklistSharing__Cache__Enabled=false` (compartilhamento, D7). Salvar. O app reinicia.
2. A API passa a ler e gravar só no L1 e no banco. As entradas no Redis expiram sozinhas em até 60 min (tempo fixo do L2).
3. Revogações feitas enquanto o L2 estava desligado não chegam ao Redis. Por isso, religar exige a seção 8.4 (RN-21).
4. Opcional: apagar as chaves com prefixo `kcm:share:` no Redis, em lotes com `SCAN`.

### 8.4. Religar (obrigatório após desligar)

Vale para todas as formas de desligar o L2: `MultiTierCache__Profiles__ChecklistSharing__L2Distributed__Enabled=false`, `MultiTierCache__Defaults__L2Distributed__Enabled=false`, `MultiTierCache__Profiles__ChecklistSharing__Enabled=false`, `MultiTierCache__Defaults__Enabled=false`, `ChecklistSharing__Cache__Enabled=false`, `ChecklistSharing__MultiTierCache__Enabled=false`, `CacheConfig__Enabled=false` e os desligamentos por configuração inválida (seção 2.1). Enquanto desligado, a remoção não chega ao Redis. Escolha uma das duas opções antes de ligar de novo:

- **A. Trocar a versão do prefixo:** definir `CacheConfig__KeyPrefix` com uma nova versão, por exemplo `kcm2`. Não precisa de código. As entradas antigas ficam órfãs e expiram.
- **B. Limpar:** apagar no Redis as chaves do prefixo antigo, em lotes com `SCAN`, antes de ligar.

Depois, desfazer o desligamento (por exemplo, `L2Distributed__Enabled=true` ou `ChecklistSharing__Cache__Enabled=true`), salvar e seguir a seção 8.2.

### 8.5. Escalar réplicas (CRC-35 — auditoria concluída em `25/12/2026`)

Aumentar réplicas não é só ligar o L2. O template do Container Apps permanece com `maxReplicas: 1` (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`; `deploy-containerapp.ps1:179-180`; `deploy-containerapp.sh:219-220`) — **não alterado** nesta etapa, conforme decisão do PO.

**Inventário do estado em memória da API (`WebApplicationBuilderServicesConfigure.cs` + `Service/API/DI/Extensions/`):**

- **Bloqueadores para `maxReplicas > 1` (tratar antes de escalar):**
  1. `InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>` (`Service/API/DI/Extensions/AuthAndAccountExtensions.cs:95`): códigos temporários de redirect OAuth (Google/Microsoft) ficam apenas na memória do processo. Sem migração para Redis/banco ou sticky sessions, o callback pode cair em outra réplica e falhar.
  2. `AddFileSystemDataProtection` (`Service/API/DI/Extensions/HostingAndObservabilityExtensions.cs:40`, `DataProtection__KeysPath=/app/data-protection-keys`): exige volume compartilhado (Azure Files) ou persistência distribuída (Blob/Redis/banco) para que todas as réplicas compartilhem o mesmo keyring.
- **Estado em memória com impacto controlado/aceito:**
  3. **Rate limiting em memória** (`Auth`, `SharedPublic`, `ExternalAuth`, `PerformanceTuning`): o limite efetivo multiplica pelo número de réplicas.
  4. **Cache L1 em memória (300 s):** janela de até 5 min para revogação/edição nas outras réplicas (aceito em D12, testado em `BE-T24`).
  5. **Circuit breaker Polly do L2:** local por réplica (comportamento desejável para isolamento de falhas).
  6. **Jobs e checks de inicialização:**
     - `RefreshTokenCleanupJob`: idempotente, com throttle local por réplica.
     - `ChecklistAnswersFormatBackfillHostedService`: desligado por padrão; habilitar apenas com 1 réplica ou lock distribuído.
     - `DataMigration`: desligado por padrão; já utiliza `AdvisoryLockKey: 7420910001`.
     - `TermsStartupCheck`: stateless (apenas valida arquivos `.md` embutidos).
     - `HostStartupResilience`: estado de recuperação local por réplica (coerente com `/ready`).

Ajustar `maxReplicas` somente com pedido explícito do PO após resolver os dois bloqueadores acima. Com várias réplicas, a revogação vale na hora só na réplica que atendeu, e nas outras em até 5 min (seção 8.2, passo 6).

---

## 9. Conferência de privacidade (LGPD)

- [x] A Política de Privacidade nos 3 idiomas adota categorias claras de provedores de infraestrutura (incluindo cache temporário com apenas cópia cifrada, metadados mínimos e expiração de até 1 hora, em servidores no Brasil ou no exterior), sem acoplar nomes comerciais ou regiões no texto legal, com lista nominal disponível sob solicitação ao suporte (`25/12/2026`, `privacy.{pt-BR,en-US,es-ES}.json`, `legal:docs` e `docs/README.md`).
- [x] A cópia da Política guardada no aceite foi atualizada nos `.md` embutidos do backend via `npm.cmd run legal:docs` (`legal:docs:check` OK em `25/12/2026`). Decisão de subir versão de aceite fica a critério do PO.
- [x] A região do Upstash foi registrada (`25/12/2026`): **`brazilsouth` (São Paulo)**, alinhada ao `ci-cd/azure-container-apps/containerapp.template.yaml:11` (pendente apenas alinhar `frontend/src/environments/environment.prod.ts:29`, hoje em `westus2`, no corte de infraestrutura).
- [ ] No Redis só há texto cifrado (AES-GCM, prefixos `czm:` ou `gcm:`). A chave é exclusiva do cache. A conexão usa TLS (`rediss://`).
- [ ] Chave e connection string só no cofre. Nenhum valor em JSON, Git, log ou chat.
- [ ] Exclusão de conta limpa o L1 e o L2 (BE-T20 no plano).
- [ ] Revogação e exclusão removem do L1 e do L2 na réplica que atendeu. Nas outras réplicas, o L1 pode manter a entrada por até 5 min (aceito pelo PO, 25/12/2026).
- [ ] Log sem token, chave, connection string ou conteúdo (RN-13, RN-23, RN-27).
- [ ] Acordo de tratamento de dados com o fornecedor (Upstash). `[S]` A confirmar com o PO.
- [ ] Quem tem acesso ao cofre e ao Upstash está registrado.

---

## 10. Por que não REST nem `ApplyRuntimeDefaults`

- **REST (`Mode: Rest`):** chave e valor vão no caminho da URL de um GET (fonte do SDK `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedRestCacheProvider.cs:82-87`). Exige `Endpoint` e `Token` (`:36-46`). A URL pode ir para a telemetria (plano, 5.4). Por isso o Upstash é usado por TCP com TLS, não pela API REST.
- **`ApplyRuntimeDefaults`:** altera um singleton e sobrescreve seis campos a cada chamada (fonte do SDK `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedCacheProvider.cs:104-118`). Redis não precisa dele.

---

## 11. Revisão do guia geral

`ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` foi revisado pela CRC-27 (`25/12/2026`) e complementado nas correções da revisão (CRC-40) com D7 e os valores aceitos.

---

## 12. Histórico

- **0.7 (25/12/2026):** configuração unificada em uma única seção `MultiTierCache` (`Defaults` + `Profiles:ChecklistSharing` + `Profiles:AuthIdentityLookup` desligado por padrão), removendo a duplicação `ChecklistSharing:MultiTierCache` nos JSONs; chave de segredo atualizada para `MultiTierCache__Defaults__Protection__CryptographyKey` (mantendo retrocompatibilidade `D1` para chaves explícitas em `ChecklistSharing__MultiTierCache__*`). Caminhos de DI na seção 8.5 atualizados para `Service/API/DI/Extensions/`.
- **Segunda revisão (25/12/2026):** TLS pelo esquema efetivo do SDK e `SupportedSchemes`; falha do aquecimento do Redis na subida sai como erro (RN-27).
- **Correções da revisão (25/12/2026):** D7 decidida; cifra e compressão restritas; TLS só com `rediss://` em URI; `CustomDistributed` deve ficar vazia; logs de configuração na subida.
- **0.6 (25/12/2026):** serviço do L2 definido: Upstash, por `rediss://` (exemplo com valores fictícios na seção 2.2). Sem confirmação no banco em nenhum acerto de cache. Janelas de revogação, falha de remoção, corrida e vencimento na seção 3.1. Banco fora com cache: o link só responde pelo cache se houver nome de exibição no snapshot do perfil. Logs do cache na seção 8.2 (passos 3, 5, 9) e no plano (seção 4.5).
- **0.5 (25/12/2026):** L2 ligado por padrão (D1). Só faltam a connection string e a chave de Protection. Tempos fixos de cada nível vindos só do `appsettings.json`: L1 de 300 s (D3) e L2 de 3600 s (D2), iguais para todos os links. Proteção única com chave exclusiva. Troca de chave e escala (CRC-35) descritas. Sem gatilho. Link vencido: o cache não confere validade, comportamento aceito pelo PO.
- **0.4 (25/12/2026):** L2 com tempo fixo de 60 min por padrão, igual para todos os links (D2). L1 em 5 min (D3).
- **0.3 (25/12/2026):** reescrita. Marcada como etapa 2. Variáveis sem efeito listadas. Configuração corrigida (L1 de 300 s, L2 desligado, prefixo `kcm`, chave em `CacheConfig:DefaultEntryOptions`). Passos de ligar, validar, desligar e religar. Removidas as duplicatas e a opção REST.
