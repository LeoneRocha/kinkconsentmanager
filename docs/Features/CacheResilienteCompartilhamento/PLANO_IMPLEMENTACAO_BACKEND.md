# Plano de Implementação Backend — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.4 · **Criado e atualizado em:** 25/12/2026  
**Status:** Planejado. **Nada implementado.**  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md)

> A feature tem duas etapas.
> **Etapa 1:** corrigir o cache atual, que só existe em memória. Não tem infraestrutura nova, migration nem frontend. Recomendada já.
> **Etapa 2:** L2 distribuído. Só começa se D10 for "fazer o L2" e houver um gatilho medido. O PO ainda não decidiu D10.

---

## 1. Convenções

- Caminhos sem prefixo são relativos a `backend/Core/KinkConsentManager.Core/`. Testes ficam em `backend/Core/KinkConsentManager.Core.Tests/`, salvo indicação.
- **Fonte do SDK:** caminho relativo a `SmartCoreHub.Core.SDK`, na fonte local. A fonte não foi conferida com o pacote `20261216.2150.0` (`backend/Directory.Packages.props:8`).
- RN, D e CA apontam para o [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md). O teste `BE-Txx` cobre o critério `CA-xx` de mesmo número.
- **Onda CRC-L1** é a confirmação no banco. Não confundir com a camada L1 em memória.
- `[S]` marca suposição ainda não verificada. Sem marca, o fato foi lido no código.

---

## 2. Ondas

```mermaid
flowchart LR
  F0["CRC-F0 Desligar (opcional)"] --> F1["CRC-F1 Validade e PATCH"] --> F2["CRC-F2 Invalidação robusta"] --> F3["CRC-F3 Corrida PATCH x regeneração"]
  F3 --> G{"D10 = L2 e gatilho medido"}
  G -->|sim| L1["CRC-L1 Confirmação no banco e chave v3"] --> L2["CRC-L2 Redis, Polly e configuração"] --> L3["CRC-L3 Validação, privacidade e publicação"]
```

| Onda | Objetivo | Depende de | Decisão que trava | Testes |
|---|---|---|---|---|
| CRC-F0 (opcional) | Desligar o cache por variável até a F1 | Pedido do PO | Só a pedido do PO | — |
| CRC-F1 | Validade na entrada, TTL mínimo, invalidar no PATCH | F0 (opcional) | D6 (pode ser aprovada sozinha); D3 (L1 de 300 s) | BE-T01 a BE-T04, BE-T12 |
| CRC-F2 | Invalidação com `CancellationToken.None` e falha isolada; fluxos faltantes; troca de login | F1 | D15 (troca de login limpa o cache) | BE-T05 a BE-T11 |
| CRC-F3 | Reproduzir a corrida PATCH x regeneração e, se confirmada, corrigir | Nenhuma (independente) | Migration só a pedido do PO | Teste de reprodução (sem número BE) |
| Gatilho | Mais de uma instância em produção ou latência comprovada na leitura pública | F1 a F3 | D10 = "fazer o L2" | — |
| CRC-L1 | Confirmação leve no banco e chave v3 com hash | Gatilho | D11 (confirmar a cada acerto do L2); D12 | BE-T14, parte de BE-T16 |
| CRC-L2 | Redis TCP com TLS, Polly, configuração e logs | CRC-L1 | D1 (reconfirmar), D2, D4, D7, D9 | BE-T13, BE-T15 a BE-T19; parte do L2 em BE-T02 e BE-T03 |
| CRC-L3 | Falha do L2 em todas as rotas, exclusão de conta, Política e publicação | CRC-L2 | D13 (região e Política antes de ligar); RN-24 | BE-T20, BE-T21 |

---

## 3. Estado de partida (fatos verificados)

| Ponto | Hoje | Onde |
|---|---|---|
| Provedor | Só memória (`ECacheProvider.Memory`) | `Infrastructure/Caching/SharedChecklistCacheService.cs:47-49, 74-81, 94` |
| Chave | `checklist:share:{token:N}`, token em claro | `SharedChecklistCacheService.cs:16, 97-98` |
| Preenchimento | Só na leitura pública (`TryGetAsync`, depois `SetAsync`) | `Service/Services/UserKinkChecklistService.cs:1361-1372` |
| Validade | A entrada não tem `ExpiresAtUtc`; a leitura pública responde a validade vinda do acerto como `null` | `Infrastructure/Caching/SharedChecklistCacheEntry.cs:60-90`; `SharedChecklistCacheService.cs:166-181`; `UserKinkChecklistService.cs:1425` |
| TTL | 5 minutos, por `ChecklistSharing:Cache:ExpirationMinutes` | `Infrastructure/Caching/ChecklistSharingCacheOptions.cs:20, 26`; `backend/APIs/KinkConsentManager.API/appsettings.json:241-244` |
| Interruptor | `IsEffective` desliga leitura e escrita; invalidação sai cedo se `!Enabled` | `ChecklistSharingCacheOptions.cs:23`; `SharedChecklistCacheService.cs:42, 63, 89` |
| Seção sem leitor | `ChecklistSharing:MultiTierCache` existe, mas a DI liga só `ChecklistSharing:Cache` | `backend/APIs/KinkConsentManager.API/appsettings.json:245-270`; `Service/API/DI/WebApplicationBuilderServicesConfigure.cs:79-82` |
| Consulta pública | Filtra revogado, vencido, inativo e não completo, em uma consulta por índice único | `Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:111-121`; índice em `Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs:38-39` |
| Concorrência | Checklist tem token; link não tem | `Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs:31`; ausente em `UserKinkChecklistShareConfiguration.cs` |
| Escrita do link | `UpdateAsync` do repositório base chama `_dbSet.Update(entity)`, que marca todas as colunas | Fonte do SDK `Infrastructure/EntityFrameworkCore/Repositories/GenericRepository.cs:94-106` |
| Réplicas | Container Apps fixa 1 réplica; produção publica em Web App (App Service) | `ci-cd/azure-container-apps/containerapp.template.yaml:66-67`; `.github/workflows/kinkconsentmanager-ci-cd.yml:521` |
| Limite público | 30 requisições por 60 s na rota pública | `backend/APIs/KinkConsentManager.API/appsettings.json:110-113` |

---

## 4. Etapa 1: correções do cache em memória

### 4.1. CRC-F0: desligar o cache (opcional)

- **Objetivo:** dar uma saída sem código, só se o PO pedir.
- **Depende de:** nada. **Trava:** pedido do PO.
- **Como:** `ChecklistSharing__Cache__Enabled=false`. Com isso `TryGetAsync` e `SetAsync` viram no-op (`SharedChecklistCacheService.cs:42, 63`). A leitura pública passa a ir sempre ao banco, sem janela de cache.
- **Por que é seguro só nesta etapa:** o cache é só memória. A mudança de App Setting reinicia o app, e o reinício esvazia a memória.
- **Publicação:** só mudar a variável. **Rollback:** voltar a variável para `true`.

### 4.2. CRC-F1: validade na entrada, TTL mínimo e PATCH

- **Objetivo:** a resposta do cache é igual à do banco (RN-07). Nenhum link vencido é servido (RN-05). O TTL respeita a validade (RN-06). O PATCH invalida (RN-03).
- **Depende de:** nada. **Trava:** D6, que pode ser aprovada sozinha. D3 fica em 300 s, igual ao atual.

**Arquivos e comportamento:**

| Arquivo | Método ou linha atual | Antes | Depois |
|---|---|---|---|
| `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Campos até `:90` | Sem validade | Campo `ExpiresAtUtc` (`DateTime?`, UTC) |
| `Infrastructure/Caching/SharedChecklistCacheService.cs` | Prefixo `:16`; `BuildKey` `:97-98` | `checklist:share:{token:N}` | `checklist:share:v2:{token:N}`. Entrada de formato anterior vira falta de cache (RN-08) |
| Mesmo arquivo | `MapToCacheEntry` `:100-132` | Não grava validade | Grava `ExpiresAtUtc = share.ExpiresAtUtc` |
| Mesmo arquivo | `MapFromCacheEntry` `:166-181` | Monta o link sem validade | Repõe `ExpiresAtUtc` no link |
| Mesmo arquivo | `TryGetAsync` `:36-52` | Devolve qualquer acerto | Se vencido, remove a chave e devolve `null` (RN-05) |
| Mesmo arquivo | `SetAsync` `:74-81` | TTL fixo de `AbsoluteExpiration` | TTL pelo `ResolveTtl` (RN-06); não grava se vencido |
| `Service/Services/UserKinkChecklistService.cs` | `UpdateShareMetadataAsync`, depois de `:1278` | Nenhuma invalidação | Invalida `updated.ShareToken` (a troca para `CancellationToken.None` é da F2) |

**Trechos de referência:**

```csharp
// TTL do L1: a entrada nunca dura mais que a validade do link (RN-06)
internal static TimeSpan? ResolveTtl(DateTime? expiresAtUtc, TimeSpan maxTtl, DateTime utcNow)
{
    if (expiresAtUtc is null)
    {
        return maxTtl;
    }

    var remaining = expiresAtUtc.Value - utcNow;
    if (remaining <= TimeSpan.Zero)
    {
        return null; // vencido: não grava
    }

    return remaining < maxTtl ? remaining : maxTtl;
}
```

```csharp
// Checagem no acerto: vencido não é servido, mesmo presente no cache (RN-05)
if (cached.ExpiresAtUtc is { } expiresAt && expiresAt <= DateTime.UtcNow)
{
    await _cacheService.RemoveAsync(BuildKey(shareToken), ECacheProvider.Memory);
    return null;
}
```

**Testes da F1:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T01 | CA-01 | `Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs` (novo cenário) | Acerto devolve `ExpiresAtUtc` igual ao do banco |
| BE-T02 | CA-02 | `SharedChecklistCacheServiceTests.cs`; `Core.Tests/Service/UserKinkChecklistServiceTests.cs` | Entrada vencida é removida; leitura pública responde 404 |
| BE-T03 | CA-03 | `SharedChecklistCacheServiceTests.cs` (com `ICacheService` substituto que captura as opções) | No L1, o tempo é o menor entre 300 s e o restante; vencido não grava |
| BE-T04 | CA-04 | `Core.Tests/Service/UserKinkChecklistShareCacheLifecycleTests.cs` (novo) | PATCH invalida depois de gravar (ordem com `MockSequence`) |
| BE-T12 | CA-12 | `SharedChecklistCacheServiceTests.cs` | Entrada gravada na chave v1 é ignorada |

Ajuste obrigatório: o teste `CacheEntry_WhenSerializedWithoutAllowPartnerExport_ShouldReadAsTrue` (`SharedChecklistCacheServiceTests.cs:162`) afirma o padrão `true` da entrada antiga (`SharedChecklistCacheEntry.cs:77`). Com a chave v2, esse caso vira falta de cache. O teste deve ser reescrito como BE-T12.

**Comandos:** em `backend/`, `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release`.
**Publicação:** deploy comum. Sem migration. A chave v1 deixa de ser lida; as entradas antigas somem no reinício.
**Rollback:** reverter o commit. Contorno sem código: CRC-F0.
**Riscos:** a validade fica igual à do banco só se o `ExpiresAtUtc` gravado estiver em UTC. Confirmar isso no teste BE-T01.

### 4.3. CRC-F2: invalidação robusta e fluxos faltantes

- **Objetivo:** toda operação que muda o link invalida depois do commit (RN-03). A invalidação não cai por cancelamento (RN-04). Uma falha não impede as demais (RN-04). Os fluxos que hoje não invalidam passam a invalidar.
- **Depende de:** F1. **Trava:** D15 aprova a troca de login.

**Regra de invalidação:** depois do commit, com `CancellationToken.None`, uma chamada por token, com falha isolada e log só com o prefixo de 8 caracteres.

```csharp
// Invalidação depois do commit: sem token da requisição, uma falha por token (RN-03, RN-04)
private async Task InvalidateShareTokensAsync(IEnumerable<Guid> shareTokens)
{
    foreach (var token in shareTokens.Where(t => t != Guid.Empty))
    {
        try
        {
            await _sharedChecklistCache.InvalidateAsync(token, CancellationToken.None);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                "Share cache invalidation failed (TokenPrefix={TokenPrefix}, ExceptionType={ExceptionType}).",
                token.ToString("N")[..8],
                ex.GetType().Name);
        }
    }
}
```

**Arquivos e fluxos:**

| # | Fluxo | Arquivo e linha atual | Hoje | Mudança |
|---|---|---|---|---|
| 1 | Helper de invalidação | `Service/Services/UserKinkChecklistService.cs:1981-1995` | Usa o token da requisição; falha interrompe o laço | Usa a rotina acima |
| 2 | PUT que revoga (vazio) | `UserKinkChecklistService.cs:578` | Já usa `CancellationToken.None`, mas uma exceção no `finally` sobe | Troca para a rotina isolada |
| 3 | POST share que muda o status | `UserKinkChecklistService.cs:854-878` | Não invalida | Obtém o link ativo (`GetActiveByChecklistIdAsync`, `UserKinkChecklistShareRepository.cs:54-61`) e invalida depois de `:861` e `:877` |
| 4 | DELETE de link | `UserKinkChecklistService.cs:1308-1344`; `:1322` | Usa o repositório que filtra vencidos (`:54-61`), então link vencido não é invalidado | Consulta que inclui vencidos (`[S]` nova consulta), e invalida o token |
| 5 | DELETE do checklist atual | `UserKinkChecklistService.cs:708-749`; `:722`; `Infrastructure/Repositories/UserKinkChecklistRepository.cs:132-136` | Só um token volta da exclusão em cascata | `DeleteByUserKinkIdAsync` (`Domain/Interfaces/Repositories/IUserKinkChecklistRepository.cs:47`) devolve todos os tokens |
| 6 | Replace de plano (`requiresReplace`) | `UserKinkChecklistService.cs:690-699`; `:1141-1147` | Invalida com o token da requisição | Usa a rotina isolada |
| 7 | Reaproveitamento, regeneração, opções | `:1040`, `:1129`, `:967` | Token da requisição | Usa a rotina isolada |
| 8 | Troca de login | `Service/Services/ExternalLoginAccountService.cs:457-463` | Não invalida. O login aparece no link quando não há nome de exibição (`UserKinkChecklistService.cs:1551-1570`) | Depois de `:463`, invalida o link ativo (`GetActiveByUserKinkIdAsync`, `UserKinkChecklistShareRepository.cs:64`). Exige nova dependência no serviço (ver nota abaixo) |
| 9 | Exclusão de conta | `Service/Services/AccountService.cs:201-205` | Uma exceção interrompe o laço depois do `DELETE` no banco | Rotina isolada, com contagem no log (RN-12) |
| 10 | Backfill v3 | `Infrastructure/Jobs/ChecklistAnswersFormatBackfillJob.cs:340` | Token da requisição | Rotina isolada |
| 11 | Persistir na leitura | `UserKinkChecklistService.cs:1686-1689` | Token da requisição | Rotina isolada (desligado por padrão, `appsettings.json:230`) |

**Nota sobre a troca de login:** `ExternalLoginAccountService` não tem o serviço de cache nem o repositório de link. Incluir essas dependências altera o grafo de DI. Agrupar em um `*Dependencies` conforme o guia de Sonar, e ajustar `Core.Tests/Service/DependencyInjectionGraphTests.cs`.

**Ajuste de teste:** o `SetAsync` em fluxo de escrita deve ser zero (RN-02). Nenhum fluxo de escrita grava, só invalida. A leitura pública é a única que grava.

**Testes da F2:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T05 | CA-05 | `UserKinkChecklistShareCacheLifecycleTests.cs` | Token cancelado depois do `UpdateAsync` ainda invalida, nos fluxos 3, 5, 6, 9, 13, 14, 15 e 17 (numeração da seção 4 do levantamento) |
| BE-T06 | CA-06 | `UserKinkChecklistShareCacheLifecycleTests.cs`; `Core.Tests/Service/AccountServiceTests.cs` | Mock lança na primeira chamada; os demais tokens são invalidados e a operação termina com sucesso |
| BE-T07 | CA-07 | `UserKinkChecklistShareCacheLifecycleTests.cs` | Checklist que passa a incompleto invalida o link e responde 422 |
| BE-T08 | CA-08 | `Core.Tests/Service/ExternalLoginAccountServiceTests.cs` (novo) | Troca de login invalida o link ativo |
| BE-T09 | CA-09 | `UserKinkChecklistShareCacheLifecycleTests.cs` | DELETE de link ou de checklist com link vencido invalida o token |
| BE-T10 | CA-10 | `UserKinkChecklistShareCacheLifecycleTests.cs` | Nenhum `SetAsync` em fluxo de escrita (`Times.Never`) |
| BE-T11 | CA-11 | `UserKinkChecklistServiceTests.cs` (parametrizado) | Mesmo corpo de 404 nos casos de RN-11 |

**Comandos:** `dotnet build` e `dotnet test` da solução em `backend/`.
**Publicação:** deploy comum. Sem migration.
**Rollback:** reverter o commit da onda.
**Riscos:** a rotina isolada pode esconder falha de invalidação. O log com prefixo precisa existir (RN-04). A consulta do fluxo 4 é nova: testar o custo (`[S]`).

### 4.4. CRC-F3: corrida PATCH x regeneração

- **Objetivo:** saber se um PATCH que começou antes de uma regeneração grava de volta o token antigo.
- **Depende de:** nada. **Trava:** migration só a pedido do PO.

**Fatos:**
- O PATCH carrega o link, altera validade e rótulo, e grava (`UserKinkChecklistService.cs:1277-1278`).
- A regeneração troca o token (`:1030`) e grava (`:1039`).
- O repositório base chama `_dbSet.Update(entity)` (fonte do SDK `GenericRepository.cs:100-101`). Esse método marca todas as colunas como modificadas, incluindo `ShareToken`. É o comportamento padrão do EF Core. O efeito na corrida ainda precisa ser reproduzido.
- Link não tem token de concorrência (`UserKinkChecklistShareConfiguration.cs`).

**Passos:**
1. Escrever o teste de reprodução com duas operações em paralelo no banco de teste. Não corrigir antes de reproduzir.
2. Se reproduzir, escolher a correção com o PO antes de implementar. Opções: token de concorrência no link (exige migration, só a pedido do PO); ou gravar só as colunas da operação.
3. Se não reproduzir, fechar a tarefa com o registro no checklist.

**Comandos:** build e test da solução. Migration só com `dotnet ef`, e só quando o PO pedir.
**Publicação:** deploy comum. Se houver migration, aplicar só com pedido do PO.
**Rollback:** reverter o commit. Com migration, o rollback exige plano próprio.

---

## 5. Etapa 2: L2 distribuído (só com D10 e gatilho)

### 5.1. Pré-requisitos

- D10 = "fazer o L2", com gatilho medido: mais de uma instância em produção, ou latência ou carga comprovada na leitura pública. A medição ainda não existe.
- D1 reconfirmada (L2 ligado ou desligado por padrão). Hoje a seção do `appsettings.json` diz `true` (`appsettings.json:257`).
- D13: região e fornecedor definidos, e Política de Privacidade atualizada nos 3 idiomas (RN-24).

### 5.2. CRC-L1: confirmação no banco e chave v3

- **Objetivo:** nenhuma entrada do L2 é servida sem confirmar no banco que o link continua válido e que os carimbos conferem (RN-14).
- **Trava:** D11 (sim, a cada acerto do L2) e D12 (imediato; até 300 s só em leitura simultânea).

**Consulta leve de confirmação:** uma consulta por token, que devolve só carimbos e o estado. Usa as mesmas condições da consulta pública (`UserKinkChecklistShareRepository.cs:111-121`): link ativo, não revogado, não vencido, checklist ativo e completo. Devolve:
- `UpdatedAt` do link;
- `UpdatedAt` do checklist;
- `UpdatedAt` do dono.

Os três herdam `UpdatedAt` de `LongEntityBase` (fonte do SDK `Domain/Entities/Common/LongEntityBase.cs:15`).

**Comparação:** a entrada guarda os três carimbos. O acerto é válido só se os três forem iguais aos do banco.
- Carimbo diferente: falta de cache. Remove a chave e segue para o banco.
- Link não encontrado: falta de cache. Remove a chave e responde 404.
- Banco indisponível: erro. Nunca serve a entrada do cache.

Os carimbos mudam nas escritas que alteram o conteúdo público: `UserKinkChecklistService.cs:503, 860, 876, 964, 1037, 1124, 1277` e `ExternalLoginAccountService.cs:459`. A conversão de formato preserva `UpdatedAt` de propósito (`Infrastructure/Repositories/UserKinkChecklistRepository.cs:201`). Por isso a conversão não força miss.

**Chave v3 com hash e versão (RN-18):**

```csharp
// Chave sem token em claro; a versão sobe a cada mudança de formato
private const string ShareKeyVersion = "v3";

private static string BuildKey(Guid shareToken) =>
    $"share:{ShareKeyVersion}:{Convert.ToHexStringLower(SHA256.HashData(shareToken.ToByteArray()))}";
```

O token é `Guid.NewGuid()` (`Service/Services/UserKinkChecklistService.cs:1030, 1116, 1154`), então SHA-256 basta. Com `CacheConfig:KeyPrefix = kcm`, a chave final fica `kcm:share:v3:{hash}` (fonte do SDK `Infrastructure/Caching/Common/CacheProviderHelper.cs:30-38`).

**A checagem vale também no acerto do L1 (D11).** Sem ela, com mais de uma instância, um link revogado ainda abriria por até 300 s em outra instância. Na etapa 1, sem L2, o L1 segue RN-09.

**Testes:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T14 | CA-14 | `SharedChecklistCacheServiceTests.cs` (cenário novo) | Escrita entre a leitura e o `SetAsync`, com gancho no repositório falso: o acerto seguinte vira falta de cache |
| BE-T16 (parte da chave) | CA-16 | `SharedChecklistCacheServiceTests.cs` | A chave capturada não contém o token em nenhum formato |

**Comandos:** build e test da solução.
**Publicação:** pode ir antes do L2. Não muda configuração.
**Rollback:** reverter o commit.

### 5.3. CRC-L2: Redis TCP com TLS, Polly, configuração e logs

Nesta seção, `RedisCacheProvider.cs`, `CacheProviderHelper.cs`, `MemoryCacheProvider.cs`, `CustomDistributedCacheProvider.cs` e `CustomDistributedTcpCacheProvider.cs` são da fonte do SDK.

**Transporte escolhido:** Redis TCP com TLS, pelo provedor `ECacheProvider.Redis` (fonte do SDK `Domain/Enums/ECacheProvider.cs:11-12`). TLS vem da connection string: esquema `rediss://` ou formato tradicional do Azure com `ssl=True` (fonte do SDK `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedTcpCacheProvider.cs:67-80`). `[S]` Upstash aceita `rediss://`.

**Por que não o transporte REST (`Mode: Rest`):**
- Chave e valor vão no caminho de um GET (fonte do SDK `CustomDistributedRestCacheProvider.cs:82-87`).
- Exige `Endpoint` e `Token` (`:36-46`).
- Se o Application Insights capturar dependências, a URL pode ir para o log (fonte do SDK `Service/API/DI/Observability/Extensions/ApplicationInsightsServiceCollectionExtensions.cs:25-29`). `[S]` captura de URL não testada.

**Por que não `ApplyRuntimeDefaults`:**
- Ele altera um singleton e sobrescreve seis campos a cada chamada (fonte do SDK `CustomDistributedCacheProvider.cs:104-118`).
- `SetAsync` com `KeyPrefix` na entrada altera o prefixo global (`:232-235`).
- Redis não usa esse método. Com Redis, a configuração do SDK basta.

**Cifra e compressão (D9):** pela configuração do SDK, só no L2.
- `CacheConfig:DefaultEntryOptions`: `Compression = 3` (Zstd), `MinBytesToCompress = 1024`, `CryptographyType = 2` (AesGcm), `CryptographyKey` (segredo).
- Escrita: `RedisCacheProvider.cs:130-134` mescla as opções e `:134` protege o payload.
- Leitura: `RedisCacheProvider.cs:103-108` usa a mesma chave, obtida por `CacheProviderHelper.cs:76-85`.
- O L1 em memória não aplica nada: `MemoryCacheProvider.cs:67-77` grava bytes puros. Por isso o L1 não tem compressão nem cifra.

**Validação da configuração (RN-17):** no início, o L2 liga só se todos os itens forem verdadeiros. Senão, log de erro e L2 desligado, sem derrubar a API.
- `Enabled` verdadeiro.
- Connection string presente e com TLS: `rediss://...` ou o formato do Azure, com `ssl=True`.
- Chave presente e com exatamente 32 bytes em Base64.
- `ExpirationSeconds` maior que zero.

Motivo: o SDK aceita chave curta ou de texto e deriva por SHA-256 (fonte do SDK `Domain/Security/Cryptography/AesGcmCryptoAdapter.cs:210-233`). E, sem chave, cai para uma chave de `SecuritySettings` (fonte do SDK `Domain/Security/Cryptography/CryptoService.cs:73-85, 195`). Essas duas quedas quebram a segregação em silêncio.

**Prefixo:** `CacheConfig:KeyPrefix` precisa estar definido como `kcm`. Hoje está vazio. Sem prefixo, `NormalizeKey` devolve a chave pura (fonte do SDK `CacheProviderHelper.cs:30-31`), e o Redis usa `KeyPrefix` (`RedisCacheProvider.cs:86, 127, 218`). `ProviderOptions:Redis:InstanceName` não tem leitor (fonte do SDK `Domain/DTOs/Common/CacheProviderOptions.cs:47`).

**Política Polly (RN-19, RN-20):**

```csharp
// Leitura e escrita: o breaker fica por fora e conta os timeouts (RN-19)
var timeout = Policy.TimeoutAsync(TimeSpan.FromMilliseconds(readMs), TimeoutStrategy.Pessimistic);
var breaker = Policy.Handle<Exception>(ex => IsCircuitFailure(ex))
    .CircuitBreakerAsync(3, TimeSpan.FromSeconds(30));
var readWritePolicy = Policy.WrapAsync(breaker, timeout);

// Remoção: sem breaker; sempre tenta, com uma nova tentativa (RN-20)
var removePolicy = Policy.WrapAsync(
    Policy.Handle<Exception>().RetryAsync(1),
    Policy.TimeoutAsync(TimeSpan.FromMilliseconds(writeMs), TimeoutStrategy.Pessimistic));
```

- `IsCircuitFailure` ignora `OperationCanceledException` e erro de decifragem (RN-19). Cancelamento do cliente é verificado antes e a política roda com `CancellationToken.None`.
- Valores iniciais: leitura 300 ms; escrita e remoção 1000 ms; breaker de 3 falhas por 30 s. `[S]` Medir antes de ajustar.
- A primeira conexão é síncrona (fonte do SDK `CustomDistributedTcpCacheProvider.cs:74, 96`). O timeout do Polly pode não cobri-la. Aquecer a conexão no início e testar.
- Tarefa abandonada pelo timeout pode gravar depois. A checagem no banco impede que a entrada seja servida (RN-14), e ela some no fim do tempo fixo (RN-15).

**Promoção:** o acerto no L2 não grava no L1, porque isso reabre a corrida de dado antigo (levantamento, [seção 4](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#4-fluxos-que-afetam-o-link)).

**TTL do L2 (D2, RN-15):** fixo, igual para todos os links, lido de `ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds` (padrão 3600 s). Não usa `ResolveTtl`, que é só do L1. É absoluto: a leitura não renova o tempo. A entrada continua levando `ExpiresAtUtc`, conferido no acerto: um link de 10 minutos pode ocupar o Redis por até 60, mas para de abrir quando vence.

```csharp
// L2: tempo fixo da configuração, sem relação com a validade do link (RN-15)
var l2Options = new CacheEntryOptions
{
    AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(_multiTierOptions.L2Distributed.ExpirationSeconds)
};
```

**Logs (RN-23):** camada, operação, resultado e tipo da exceção. Nunca mensagem nem objeto da exceção, porque mensagens do StackExchange podem incluir a chave `[S]`. Abrir e fechar o circuito também loga.
- Não usar o `CustomDistributedCacheProvider`: ele registra a chave em falha (fonte do SDK `CustomDistributedCacheProvider.cs:224, 256, 276`).
- Manter `CacheConfig:Logging:Enabled=false`. Com `true`, o Redis loga a chave em cada acerto e erro (fonte do SDK `RedisCacheProvider.cs:289, 300`).

**DI:** `Service/API/DI/WebApplicationBuilderServicesConfigure.cs:79-82` passa a registrar as opções `ChecklistSharingMultiTierCacheOptions` e o registro de políticas como Singleton. `AddSdkCachingFromConfiguration` (`:79`) continua igual.

**Configuração corrigida para a etapa 2:**

```json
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
```

- L1 volta a 300 s (D3). Sai `Compression`, `CryptographyType` e chave do L1: não têm efeito (D9).
- L2 com tempo fixo de 3600 s (D2). O valor atual no arquivo é 1800, sem efeito.
- L2 desligado por padrão (D1 a reconfirmar).
- Sai `TimeoutMilliseconds` e `KeyPrefix` do L2: não têm leitor. Os valores válidos são os do Polly e `CacheConfig:KeyPrefix`.
- Segredos não ficam no JSON. Ver o [guia](./GUIA_APP_SERVICE_CACHE_MULTITIER.md).

**JSON atual:** a seção do `appsettings.json` tem `L2Distributed.Enabled: true` (`backend/APIs/KinkConsentManager.API/appsettings.json:257`) e L1 de 600 s (`:250`). Nenhum código lê essa seção. Ao iniciar a etapa 2, substituir pela configuração acima e reverter o valor de `Enabled`. Ver também a seção de remoção (D14) no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

**Testes:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T02 (parte do L2) | CA-02 | `SharedChecklistCacheServiceTests.cs` | Link vencido que ainda está no L2 responde 404 e a entrada é removida |
| BE-T03 (parte do L2) | CA-03 | `SharedChecklistCacheServiceTests.cs` | Links sem validade, de 10 minutos e de 90 dias gravam com o mesmo tempo; mudar a configuração muda o tempo |
| BE-T13 | CA-13 | `UserKinkChecklistServiceTests.cs` (com L2 falso que ignora `Remove`) | Remoção que falha não mantém link revogado aberto: o GET responde 404 |
| BE-T15 | CA-15 | `Core.Tests/Infrastructure/SharedChecklistL2ConfigurationTests.cs` (novo) | Configuração ausente ou inválida desliga o L2 e a API sobe |
| BE-T16 (parte do log) | CA-16 | `Core.Tests/Infrastructure/SharedChecklistL2LoggingTests.cs` (novo) | Nenhum evento de log tem token, nem em falha |
| BE-T17 | CA-17 | `Core.Tests/Infrastructure/SharedChecklistCacheResiliencePolicyTests.cs` (novo) | Circuito abre após 3 timeouts; não abre por cancelamento nem por erro de decifragem |
| BE-T18 | CA-18 | `SharedChecklistCacheServiceTests.cs` | Remoção é tentada com circuito aberto e com cache desligado |
| BE-T19 | CA-19 | `Core.Tests/Infrastructure/SharedChecklistRedisRoundTripTests.cs` (novo) | Valor no Redis é ilegível e é lido com a chave da configuração. Usa multiplexer simulado `[S]` |

Teste de provedor que lança na resolução: `SharedChecklistCacheServiceTests.cs` (cenário adicional). Não quebra o GET.

**Comandos:** build e test da solução.
**Publicação:** não publicar sozinho. Ligar só na CRC-L3.
**Rollback:** `ChecklistSharing__MultiTierCache__L2Distributed__Enabled=false`. Religar exige nova versão de prefixo ou limpeza (RN-21). Ver o guia.

### 5.4. CRC-L3: validação com L2 fora, exclusão de conta, privacidade e publicação

**Testes:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T20 | CA-20 | `Core.Tests/Service/AccountServiceTests.cs` | Exclusão com remoção no L2 falhando: sucesso para a pessoa, erro no log, e nenhum link abre depois (a consulta ao banco responde 404) |
| BE-T21 | CA-21 | `backend/APIs/KinkConsentManager.API.Tests/Integration/SharedChecklistCacheResilienceIntegrationTests.cs` (novo) | L2 fora: GET, POST, PUT, PATCH e DELETE respondem sem 500 (RN-10) |

**Roteiro com Redis local em container, só com dados sintéticos:**
1. Com L2 ativo, criar um link, abri-lo e conferir a chave (com hash), o TTL e o valor ilegível.
2. Parar o Redis. GET, POST, PUT, PATCH e DELETE respondem sem 500, com latência limitada.
3. Conferir a abertura do circuito e a ausência de token nos logs.
4. Revogar um link com o Redis fora, religar e conferir se a entrada antiga volta a servir. A checagem do CRC-L1 deve dar 404. Este é o teste que expõe o risco residual.
5. Reiniciar a API e conferir que a leitura vem do L2.
6. Subir sem chave e sem connection string: a API deve subir.

**Privacidade e publicação (RN-24, D13):**
- Atualizar a Política em `frontend/src/assets/i18n/pages/info/privacy/pt-BR.json`, `en-US.json` e `es-ES.json`. Hoje a lista de fornecedores (`privacySecSharingItemProviders`, pt-BR linha 41) não cita o fornecedor do L2. A seção de transferências internacionais (`privacySecLegalItemTransfers`, pt-BR linha 64) fala só da hospedagem.
- A cópia da Política guardada no aceite (`privacySecCollectItemTermsRecord`, pt-BR linha 19) pode exigir nova versão. Confirmar.
- Região: a API de produção aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`). O Container Apps aponta para `brazilsouth` (`ci-cd/azure-container-apps/containerapp.template.yaml:11`). Escolher uma e registrar.
- Publicação: segredos no Key Vault; App Settings; deploy pelo estágio 3D do workflow (`.github/workflows/kinkconsentmanager-ci-cd.yml:521-578`); validar com o roteiro acima.

**Comandos:** em `backend/`, build e test da solução. Em `frontend/` (só se i18n mudou): `npm.cmd run check:i18n` e `npm.cmd run test:ci`. Os comandos `test:coverage` e `build:prod` só no fechamento da demanda.
**Rollback:** desligar o L2 (`Enabled=false`). Antes de religar, trocar o prefixo ou limpar.

---

## 6. Documentos a atualizar no fechamento

Só depois das ondas de código, e sem editar antes.

- `docs/ARCHITECTURE.md:267`: descreve o cache como `ChecklistSharing:Cache` e Memory. Atualizar para a etapa entregue.
- `docs/PROJECT_GUIDELINES.md:227`: diz que o TTL vem de `ChecklistSharing__Cache`. Atualizar.
- `docs/README.md:170`: promessa de revogação imediata. Confirmar que continua válida (RN-09).
- `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md:120-160`: revisar, sem editar agora.
- `docs/README-TECNICO.md`: atualizar só se as portas ou variáveis mudarem.
- `docs/CHANGELOG.md`: registrar a etapa entregue.
- `Core.Tests/Service/DependencyInjectionGraphTests.cs`: ajustar se a DI mudar.

---

## 7. Riscos

| Risco | Onda | Mitigação |
|---|---|---|
| Revogação com L2 fora deixa o link aberto até o TTL | L2 | Checagem no acerto (CRC-L1, RN-14). A entrada some do Redis em até 60 min (RN-15) |
| Invalidação perdida por cancelamento do cliente | F2 | `CancellationToken.None` e falha isolada (RN-03, RN-04) |
| Escrita concorrente grava o token antigo | F3 | Reproduzir antes de corrigir; migration só com pedido do PO |
| Consulta extra de confirmação anula o ganho do cache | L1 | Fato aceito e documentado (levantamento, seção 3). É por isso que a etapa 2 só começa com gatilho medido |
| Chave do L2 cai para a chave de `SecuritySettings` | L2 | Validação antes de ligar (RN-17) |
| Log com token em falha do provedor | L2 | Não usar `CustomDistributed`; log só com tipo da exceção (RN-23) |
| Tarefa abandonada grava depois de uma remoção | L2 | Checagem no acerto (RN-14) e tempo fixo (RN-15) |
| Memória do Redis cresce com o tempo de 60 min | L2 | Tempo fixo e configurável (D2). Acompanhar memória e taxa de acerto antes de aumentar |
| L2 de terceiro sem Política atualizada | L3 | RN-24; D13 |

---

## 8. Pontos não confirmados

- `[S]` Origem do Polly: não aparece em `.props` nem `.csproj` do KCM, mas `Service/Notifications/AccountEmailDispatchService.cs` usa o namespace. Confirmar a versão transitiva antes da CRC-L2.
- `[S]` Se a corrida PATCH x regeneração acontece de fato. Confirmar no teste de reprodução da CRC-F3.
- `[S]` Número de instâncias em produção: os arquivos divergem entre 0 e 1 réplica. Não há medição.
- `[S]` Se a primeira conexão síncrona do Redis cabe no timeout do Polly.
- Diferença entre a fonte local do SDK e o pacote `20261216.2150.0`: não conferida.
- Colocação de CA-13 e CA-14: CA-13 foi para a CRC-L2 (precisa de L2 falso) e CA-14 para a CRC-L1.

---

## 9. Histórico de revisões

- **0.4 (25/12/2026):** L2 com tempo fixo para todos os links, 60 min por padrão, definido no `appsettings.json` (D2). L1 confirmado em 5 min (D3).
- **0.3 (25/12/2026):** reescrita em duas etapas. A etapa 1 corrige o cache atual. A etapa 2 é o L2, com gatilho. O desenho anterior de quatro ondas (B0 a B3) foi substituído. Mudanças de desenho: chave com hash e versão; `ApplyRuntimeDefaults` fora; validade conferida no acerto; invalidação com `CancellationToken.None`; `L2Distributed:Enabled` desligado na configuração corrigida.
