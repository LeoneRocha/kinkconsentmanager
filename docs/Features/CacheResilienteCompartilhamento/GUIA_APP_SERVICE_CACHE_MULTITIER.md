# Guia de Configuração do Cache em 2 Níveis no Azure App Service

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.6 · **Criado e atualizado em:** 25/12/2026  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia geral do App Service](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md) (precisa de revisão, ver a seção 11)

> [!IMPORTANT]
> **O L2 vem ligado por padrão** (`ChecklistSharing:MultiTierCache:L2Distributed:Enabled = true`). Não é preciso ligá-lo.
> **O serviço do L2 é o Upstash.** Para ele funcionar, faltam duas coisas: a connection string do Upstash com TLS (`rediss://`) e a chave de cache. Sem cada uma, a API sobe e o efeito está na seção 2.1.
> **Hoje o código da CRC-L1 e da CRC-L2 ainda não existe.** Até as ondas entrarem, nenhum código lê a seção `ChecklistSharing:MultiTierCache`. A DI liga só `ChecklistSharing:Cache` (`backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs:79-82`).

> [!CAUTION]
> Nunca versione connection string Redis, token ou chave de cache no Git, no JSON ou em log. Use referências ao Azure Key Vault. A chave do cache é exclusiva: não reutilize a chave de KEK nem o segredo do JWT.

---

## 1. O que já dá para fazer hoje

- **Desligar o cache atual:** `ChecklistSharing__Cache__Enabled=false`. Cada leitura pública passa a ir ao banco. Não há janela de cache. A alteração reinicia o app.
- **Ajustar o tempo do cache atual:** `ChecklistSharing__Cache__ExpirationMinutes`. O mínimo efetivo é 1 minuto (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/ChecklistSharingCacheOptions.cs:26`). Valor igual ou menor que 0 desliga a escrita (`:18`).
- **Não funciona:** `CacheConfig__Enabled` não desliga nada (seção 7).
- **Ainda não decidido:** se `ChecklistSharing__Cache__Enabled=false` também desliga os níveis novos. D7 mantém o interruptor. Decidir na CRC-L1.

---

## 2. Variáveis para o L2 funcionar

| Variável | Tipo | Exemplo | Observação |
|---|---|---|---|
| `CacheConfig__ProviderOptions__Redis__ConnectionString` | **Segredo** | `@Microsoft.KeyVault(...)` | Connection string do Upstash, com TLS: `rediss://` (exemplo na seção 2.2) |
| `ChecklistSharing__MultiTierCache__Protection__CryptographyKey` | **Segredo** | `@Microsoft.KeyVault(...)` | 32 bytes em Base64. Chave exclusiva do cache. Vale para o L1 e para o L2 |

> Não precisa definir `ChecklistSharing__MultiTierCache__L2Distributed__Enabled`: o padrão é `true`. Para desligar, defina `false` (seção 8.3).
> As variáveis `CacheConfig__DefaultEntryOptions__CryptographyKey` e `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey` não são lidas. A chave é só a de `Protection` (seção 7).

### 2.1. O que acontece sem cada uma

| Situação | Efeito | Log na subida |
|---|---|---|
| Sem connection string (com chave válida) | L2 desligado. Cache em memória (L1) + banco. A API sobe | Aviso |
| Sem chave, ou chave inválida (com ou sem connection string) | L1 e L2 desligados. Nada é gravado nem lido do cache. A leitura vai ao banco. A API sobe | Erro |
| Com as duas válidas | L1 + L2 + banco | Confirmação de que o L2 está ligado |

A regra vale em todos os ambientes, inclusive o local.

### 2.2. Exemplo de connection string (valores fictícios)

Formato do Upstash, com TLS. Os valores abaixo são só de exemplo. A senha real sai do painel do Upstash e vai direto para o cofre, nunca para o JSON, o Git ou o chat:

```text
rediss://default:SENHA_FICTICIA_NAO_USAR@exemplo-fake-12345.upstash.io:6379
```

- Esquema `rediss://` (com dois `s`): TLS obrigatório (RN-17).
- Não usar a API REST do Upstash: ela põe a chave na URL (seção 10).
- Host, porta e senha saem do painel do Upstash `[S]`.
- **Não usar `CustomDistributed__Endpoint` nem `CustomDistributed__Token`.** O guia geral (linhas 129, 130 e 392 a 395) ainda indica essas variáveis para o Upstash. Elas são do modo REST e não ligam o L2 deste desenho.
- **Deixar `CacheConfig__ProviderOptions__CustomDistributed__ConnectionString` vazia.** Se estiver preenchida, o SDK usa essa conexão no lugar da do Redis (fonte do SDK `Infrastructure/Caching/DependencyInjection/SdkCachingServiceCollectionExtensions.cs:157-167`).

---

## 3. Variáveis de tempo e de dimensionamento (já estão no JSON da seção 4)

Os tempos dos dois níveis vêm **só** do `appsettings.json`. São iguais para todos os links. Não dependem da validade do link (RN-06) e não são renovados a cada leitura.

| Variável | Valor | Função |
|---|---|---|
| `ChecklistSharing__MultiTierCache__L1Memory__ExpirationSeconds` | `300` | **Tempo do L1 (memória), em segundos.** Igual para todos os links (D3). Máximo de 5 min para não pesar na memória do servidor. Mudar reinicia o app |
| `ChecklistSharing__MultiTierCache__L2Distributed__ExpirationSeconds` | `3600` | **Tempo do L2 (Redis), em segundos.** Igual para todos os links (D2, RN-15). Precisa ser maior que zero. Mudar reinicia o app e só vale para entradas novas |
| `CacheConfig__KeyPrefix` | `kcm` | Prefixo das chaves do Redis. Deve estar definido. Trocar este valor é uma das formas de religar (seção 8.4) |
| `ChecklistSharing__MultiTierCache__L2Distributed__ReadTimeoutMilliseconds` | `300` | Timeout da leitura no L2 `[S]` a medir |
| `ChecklistSharing__MultiTierCache__L2Distributed__WriteTimeoutMilliseconds` | `1000` | Timeout da escrita e da remoção no L2 `[S]` a medir |
| `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerFailureThreshold` | `3` | Falhas seguidas para abrir o circuito (plano, seção 5.4) |
| `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerBreakDurationSeconds` | `30` | Tempo com o circuito aberto |
| `ChecklistSharing__MultiTierCache__Protection__Compression` | `3` (Zstd) | Compressão antes de gravar, no L1 e no L2 |
| `ChecklistSharing__MultiTierCache__Protection__MinBytesToCompress` | `1024` | Limiar para comprimir. Só comprime se reduzir o tamanho |
| `ChecklistSharing__MultiTierCache__Protection__CryptographyType` | `2` (AesGcm) | Cifra antes de gravar, no L1 e no L2 |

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
- Se o banco estiver fora e houver cache, o link responde pelo cache. Antes, era erro.
- O `expiresAtUtc` da resposta vem do `ExpiresAtUtc` guardado, só para exibir `Expira em` igual ao do banco (RN-07).

---

## 4. Configuração de referência

Valor de referência. Os segredos ficam fora do arquivo.

```json
{
  "CacheConfig": {
    "Provider": "Memory",
    "KeyPrefix": "kcm",
    "DefaultEntryOptions": { "AbsoluteExpirationRelativeToNow": "00:05:00", "TimeoutSeconds": 2 },
    "ProviderOptions": {
      "Redis": { "ConnectionString": "" }
    }
  },
  "ChecklistSharing": {
    "Cache": { "Enabled": true, "ExpirationMinutes": 5 },
    "MultiTierCache": {
      "Enabled": true,
      "Protection": { "Compression": 3, "MinBytesToCompress": 1024, "CryptographyType": 2, "CryptographyKey": "" },
      "L1Memory": { "Enabled": true, "ExpirationSeconds": 300 },
      "L2Distributed": {
        "Enabled": true,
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
- `MultiTierCache:Protection` é novo. Guarda a compressão e a cifra do conteúdo, com chave vazia no arquivo.
- `L1Memory` cai de 600 para 300 s. Tempo fixo do L1.
- `L2Distributed.Enabled` continua `true` (ligado por padrão).
- `L2Distributed.ExpirationSeconds` sobe de 1800 para 3600 s (D2). Tempo fixo do L2.
- `CacheConfig:DefaultEntryOptions` fica sem cifra nem compressão. Saem `Compression`, `MinBytesToCompress`, `CryptographyType` e `CryptographyKey` dali, se existirem. A proteção é feita por `Protection`.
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
    ChecklistSharing__MultiTierCache__Protection__CryptographyKey="@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO_DA_CHAVE>/)" \
    CacheConfig__ProviderOptions__Redis__ConnectionString="@Microsoft.KeyVault(SecretUri=https://<COFRE>.vault.azure.net/secrets/<NOME_DO_SEGREDO_UPSTASH>/)"
```

Esse comando não liga nada a mais: o L2 já vem ligado por padrão. Ele só entrega os dois segredos. Ver a seção 8.1.

### 6.1. Troca de chave

Trocar a chave com o L2 ligado:
1. Gerar a nova chave (seção 5) e guardá-la no cofre, em outro segredo.
2. Apontar `Protection__CryptographyKey` para o novo segredo. Salvar. O app reinicia.
3. As entradas cifradas com a chave antiga não decifram. Na leitura, viram falta de cache e são removidas (RN-25). Não há troca em lote: o banco responde e grava de novo com a chave nova.
4. As entradas antigas expiram sozinhas em até 60 min. Se a chave antiga tiver vazado, apagar também as chaves com prefixo `kcm:share:` no Redis, em lotes com `SCAN`.

Não há suporte a duas chaves ao mesmo tempo. A troca é uma só.

---

## 7. Variáveis que hoje não têm efeito, e por quê

| Variável | Efeito | Motivo |
|---|---|---|
| `CacheConfig__Enabled` | Nenhum | `Service/Caching/CacheService.cs` não lê a flag (fonte do SDK) |
| `CacheConfig__FallbackToMemoryOnConnectionFailure` | Nenhum | Só declarada, sem consumidor (fonte do SDK `Domain/DTOs/Common/CacheConfigurationDto.cs:23`). Não há fallback silencioso para memória. `[S]` Falha do provedor chega ao chamador; o código deve isolar (RN-10) |
| `CacheConfig__ProviderOptions__Redis__InstanceName` | Nenhum | Sem leitor (fonte do SDK `Domain/DTOs/Common/CacheProviderOptions.cs:47`). O prefixo do Redis é `CacheConfig__KeyPrefix` |
| `CacheConfig__ProviderOptions__CustomDistributed__*` (`Mode`, `Endpoint`, `Token`, `KeyPrefix`, `TimeoutSeconds`, `CryptographyType`, `CryptographyKey`) | Nenhum no caminho ativo | Hoje só o provedor Memory é usado. `Mode` é lido na montagem (fonte do SDK `Infrastructure/Caching/DependencyInjection/SdkCachingServiceCollectionExtensions.cs:152`), mas nenhum código resolve esse provedor. Não usar REST (seção 10) |
| `CacheConfig__DefaultEntryOptions__Compression`, `__MinBytesToCompress`, `__CryptographyType`, `__CryptographyKey` | Nenhum | O serviço passa `None` explícito ao provedor. A proteção é `ChecklistSharing__MultiTierCache__Protection__*` |
| `ChecklistSharing__MultiTierCache__L1Memory__Compression`, `__MinBytesToCompress`, `__CryptographyType`, `__CryptographyKey` | Nenhum | Não são lidas. Compressão e cifra estão em `Protection__*` |
| `ChecklistSharing__MultiTierCache__L2Distributed__KeyPrefix` | Nenhum | O Redis usa `CacheConfig__KeyPrefix` (fonte do SDK `RedisCacheProvider.cs:86`) |
| `ChecklistSharing__MultiTierCache__L2Distributed__TimeoutMilliseconds` e `__TimeoutSeconds` | Nenhum | Sem leitor. O timeout efetivo é o do Polly (plano, CRC-L2) |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyKey` | Nenhum | Não é lida. Usar `ChecklistSharing__MultiTierCache__Protection__CryptographyKey` |
| `ChecklistSharing__MultiTierCache__L2Distributed__CryptographyType`, `__Compression`, `__MinBytesToCompress` | Nenhum | Sem leitor. Valem `ChecklistSharing__MultiTierCache__Protection__*` |

**Ativas hoje:** `ChecklistSharing__Cache__Enabled` e `ChecklistSharing__Cache__ExpirationMinutes` (seção 1).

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

1. Definir `ChecklistSharing__MultiTierCache__L2Distributed__Enabled=false`. Salvar. O app reinicia.
2. A API passa a ler e gravar só no L1 e no banco. As entradas no Redis expiram sozinhas em até 60 min (tempo fixo do L2).
3. Revogações feitas enquanto o L2 estava desligado não chegam ao Redis. Por isso, religar exige a seção 8.4 (RN-21).
4. Opcional: apagar as chaves com prefixo `kcm:share:` no Redis, em lotes com `SCAN`.

### 8.4. Religar (obrigatório após desligar)

Escolha uma das duas opções antes de ligar de novo:

- **A. Trocar a versão do prefixo:** definir `CacheConfig__KeyPrefix` com uma nova versão, por exemplo `kcm2`. Não precisa de código. As entradas antigas ficam órfãs e expiram.
- **B. Limpar:** apagar no Redis as chaves do prefixo antigo, em lotes com `SCAN`, antes de ligar.

Depois, definir `L2Distributed__Enabled=true`, salvar e seguir a seção 8.2.

### 8.5. Escalar réplicas (CRC-35)

Aumentar réplicas não é só ligar o L2. Antes de escalar, conferir:
- o template do Container Apps fixa `maxReplicas: 1` (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`; `deploy-containerapp.ps1:179-180`; `deploy-containerapp.sh:219-220`);
- o que mais guarda estado na memória da API: limite de requisições, jobs em segundo plano e outros (`[S]` a verificar).

Ajustar o template só com pedido do PO. Com várias réplicas, a revogação vale na hora só na réplica que atendeu, e nas outras em até 5 min (seção 8.2, passo 6).

---

## 9. Conferência de privacidade (LGPD)

- [ ] A Política de Privacidade nos 3 idiomas diz o fornecedor do L2 (Upstash), a região e o que fica lá: conteúdo cifrado e metadados (chave com hash, tamanho do valor e TTL). Hoje não diz (`frontend/src/assets/i18n/pages/info/privacy/pt-BR.json:41` e `:64`).
- [ ] A cópia da Política guardada no aceite (`pt-BR.json:19`) foi avaliada. Se o texto mudou, houve nova versão.
- [ ] A região do Upstash e da API foi registrada. A API de produção aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`).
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

## 11. Revisão pendente do guia geral

`ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` precisa ser revisado antes da publicação do L2. Não foi editado nesta revisão. Pontos a corrigir, por linha:

- Linha 122: `CacheConfig__Enabled` apresentado como ligando o stack. Não tem efeito.
- Linha 124: `FallbackToMemoryOnConnectionFailure` apresentado como fallback. Não tem efeito.
- Linha 127: `InstanceName` apresentado como prefixo do Redis. Não tem efeito.
- Linhas 129, 130, 392 a 395 e 422: `Endpoint` e `Token` REST indicados para o Upstash. Trocar por `CacheConfig__ProviderOptions__Redis__ConnectionString` com `rediss://` (seção 2.2).
- Linha 142: `Provider` como `CustomDistributed`. O valor deste desenho é `Redis`.
- Linhas 133 a 152: variáveis de `MultiTierCache` apresentadas como válidas. Os nomes mudaram: a chave é `Protection__CryptographyKey`, e os tempos são os de `L1Memory__ExpirationSeconds` e `L2Distributed__ExpirationSeconds`.
- Linhas 137 e 139: compressão e cifra do L1 apresentadas como economia de RAM. Agora são feitas pela `Protection`, antes de qualquer nível (D9).

---

## 12. Histórico

- **0.6 (25/12/2026):** serviço do L2 definido: Upstash, por `rediss://` (exemplo com valores fictícios na seção 2.2). Sem confirmação no banco em nenhum acerto de cache. Janelas de revogação, falha de remoção, corrida e vencimento na seção 3.1. Banco fora com cache: o link responde pelo cache. Logs do cache na seção 8.2 (passos 3, 5, 9) e no plano (seção 4.5).
- **0.5 (25/12/2026):** L2 ligado por padrão (D1). Só faltam a connection string e a chave de Protection. Tempos fixos de cada nível vindos só do `appsettings.json`: L1 de 300 s (D3) e L2 de 3600 s (D2), iguais para todos os links. Proteção única com chave exclusiva. Troca de chave e escala (CRC-35) descritas. Sem gatilho. Link vencido: o cache não confere validade, comportamento aceito pelo PO.
- **0.4 (25/12/2026):** L2 com tempo fixo de 60 min por padrão, igual para todos os links (D2). L1 em 5 min (D3).
- **0.3 (25/12/2026):** reescrita. Marcada como etapa 2. Variáveis sem efeito listadas. Configuração corrigida (L1 de 300 s, L2 desligado, prefixo `kcm`, chave em `CacheConfig:DefaultEntryOptions`). Passos de ligar, validar, desligar e religar. Removidas as duplicatas e a opção REST.
