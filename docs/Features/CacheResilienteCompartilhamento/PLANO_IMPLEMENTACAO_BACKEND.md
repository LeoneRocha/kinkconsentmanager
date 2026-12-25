# Plano de Implementação Backend — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.6 · **Criado e atualizado em:** 25/12/2026  
**Status:** Planejado. **Nada implementado.**  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md)

> Ordem das ondas: F0 (opcional) → F1 → F2 → L1 → L2 → L3. F3 é independente. **Não há gatilho.**
> **Etapa 1 (F):** corrige a base do cache atual, só em memória. Não tem infraestrutura nova, migration nem frontend.
> **Etapa 2 (L):** L2 distribuído com Redis no Upstash, por TCP com TLS. Começa depois da F2. O L2 fica **ligado por padrão**, com uma ou várias réplicas.
> O PO decidiu em 25/12/2026: o L2 será feito; o L1 é quente e dura no máximo 5 min; o L2 dura 60 min; o conteúdo é comprimido e cifrado antes de ir aos dois níveis. **O tempo de cada nível vem só do `appsettings.json`**, igual para todos os links. **O acerto de cache não consulta o banco**: revogação, exclusão e edição removem do cache no commit; vencimento não remove nada.

---

## 1. Convenções

- Caminhos sem prefixo são relativos a `backend/Core/KinkConsentManager.Core/`. Testes ficam em `backend/Core/KinkConsentManager.Core.Tests/`, salvo indicação.
- **Fonte do SDK:** caminho relativo a `SmartCoreHub.Core.SDK`, na fonte local. A fonte não foi conferida com o pacote `20261216.2150.0` (`backend/Directory.Packages.props:8`).
- RN, D e CA apontam para o [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md). O teste `BE-Txx` cobre o critério `CA-xx` de mesmo número.
- **CRC-L1, CRC-L2 e CRC-L3** são nomes de onda. **L1** e **L2**, sem prefixo, são as camadas do cache (memória e Redis).
- `[S]` marca suposição ainda não verificada. Sem marca, o fato foi lido no código.
- Trechos de C# são ilustrativos. As assinaturas finais são confirmadas na onda que os implementa.

---

## 2. Ondas

```mermaid
flowchart LR
  F0["CRC-05 F0 (opcional)"] -.-> F1["CRC-06 a CRC-08 F1"] --> F2["CRC-09 a CRC-12 e CRC-39 F2"] --> L1["CRC-17, CRC-18, CRC-36 CRC-L1"] --> L2["CRC-19 a CRC-22, CRC-28, CRC-37 CRC-L2"] --> L3["CRC-23, CRC-24, CRC-35, CRC-38 CRC-L3"] --> P["CRC-26 Publicação"] --> FECH["CRC-33 e CRC-34 Fechamento"]
  F3["CRC-13 e CRC-14 F3 (independente)"]
  INF["CRC-15 Região e Política (Upstash definido)"] --> P
```

| Onda | Objetivo | Depende de | Decisão que trava | Testes |
|---|---|---|---|---|
| CRC-F0 (opcional) | Desligar o cache por variável até a F1 | Pedido do PO | Só a pedido do PO | — |
| CRC-F1 | Validade na resposta (`ExpiresAtUtc` só para exibir), invalidar no PATCH | F0 (opcional) | D6 (pode ser aprovada sozinha); D3 (L1 de 5 min, da configuração) | BE-T01 a BE-T04, BE-T12 |
| CRC-F2 | Invalidação com `CancellationToken.None` e falha isolada; fluxos faltantes; troca de login; logs do cache em memória | F1 | D15 (troca de login limpa o cache) | BE-T05 a BE-T11; BE-T25 (parte L1) |
| CRC-F3 | Reproduzir a corrida PATCH x regeneração e, se confirmada, corrigir. Independente das demais | Nenhuma | Migration só a pedido do PO | Teste de reprodução (sem número BE) |
| CRC-L1 | Proteção única (comprimir e cifrar antes de gravar), chave de cache v3 com hash, opções `Protection` e tempo do L1 em `L1Memory:ExpirationSeconds` | F2 | D9 ✅; chave exclusiva no cofre | BE-T15 (chave), BE-T16 (chave), BE-T19 (L1), BE-T22 (L1) |
| CRC-L2 | Redis (Upstash) por TCP com TLS, Polly, promoção ao L1 sem consulta ao banco, tempo fixo do L2, configuração e logs | L1 | D13 (região e Política antes de produção; o código não espera) | BE-T02 e BE-T03 (L2), BE-T13, BE-T14, BE-T15 (conexão), BE-T16 (log), BE-T17, BE-T18, BE-T19 (L2), BE-T22 (L2), BE-T23, BE-T25 (parte L2) |
| CRC-L3 | L2 fora em todas as rotas, exclusão de conta, duas réplicas, escala, privacidade e publicação | L2 | D13 (região e Política antes de produção); RN-24 | BE-T20, BE-T21, BE-T24 |

### 2.1. Mapa de testes BE-T01 a BE-T25

| Teste | CA | Onda | Cenário |
|---|---|---|---|
| BE-T01 | CA-01 | F1 | Acerto devolve `ExpiresAtUtc` igual ao do banco |
| BE-T02 | CA-02 | F1 e L2 (parte) | Link vencido sem entrada no cache responde 404. Com entrada no cache, responde até ela sair (comportamento aceito, RN-05) |
| BE-T03 | CA-03 | F1 e L2 (parte) | Links sem validade, de 2 min, de 10 min e de 90 dias gravam com o mesmo tempo em cada nível; mudar a configuração muda o tempo |
| BE-T04 | CA-04 | F1 | PATCH invalida depois de gravar |
| BE-T05 | CA-05 | F2 | Token cancelado depois do `UpdateAsync` ainda invalida |
| BE-T06 | CA-06 | F2 | Falha em um token não impede os demais |
| BE-T07 | CA-07 | F2 | Checklist que fica incompleto invalida o link e responde 422 |
| BE-T08 | CA-08 | F2 | Troca de login invalida o link ativo |
| BE-T09 | CA-09 | F2 | DELETE de link ou de checklist com link vencido invalida o token |
| BE-T10 | CA-10 | F2 | Nenhum `SetAsync` em fluxo de escrita |
| BE-T11 | CA-11 | F2 | Mesmo corpo de 404 nos casos de RN-11 |
| BE-T12 | CA-12 | F1 | Entrada gravada na chave v1 é ignorada |
| BE-T13 | CA-13 | L2 | Remoção que falha no L2: a operação do dono conclui, há log de erro e a entrada some no fim do tempo fixo |
| BE-T14 | CA-14 | L2 | Link revogado sem entrada no cache: o banco não retorna, 404, e nada é gravado em L1 nem L2 |
| BE-T15 | CA-15 | L1 (chave) e L2 (conexão) | Chave ausente ou inválida: sem cache. Conexão ausente: L1 + banco. A API sobe nos dois casos |
| BE-T16 | CA-16 | L1 (chave) e L2 (log) | Chave de cache sem token; nenhum evento de log tem token |
| BE-T17 | CA-17 | L2 | Circuito abre após 3 falhas seguidas; não abre por cancelamento nem por erro de decifragem |
| BE-T18 | CA-18 | L2 | Remoção é tentada no L2 com circuito aberto; com cache desligado, alcança só o L1 |
| BE-T19 | CA-19 | L1 e L2 | Valor que não decifra, no L1 ou no L2, vira falta de cache e é removido |
| BE-T20 | CA-20 | L3 | Exclusão com remoção no L2 falhando: sucesso para a pessoa e erro no log. Na réplica que atendeu, nenhum link abre. Nas outras, até 5 min pelo L1 |
| BE-T21 | CA-21 | L3 | L2 fora: GET, POST, PUT, PATCH e DELETE respondem sem 500 |
| BE-T22 | CA-22 | L1 e L2 | L1 e L2 recebem o mesmo payload protegido, cifrado uma vez |
| BE-T23 | CA-23 | L2 | Acerto no L2 promove ao L1 sem consultar o banco; o acesso seguinte responde do L1 |
| BE-T24 | CA-24 | L3 | Duas instâncias com o mesmo L2: a segunda lê do L2; ao revogar pela primeira, a segunda pode abrir por até 5 min pelo L1 dela |
| BE-T25 | CA-25 | F2 (parte L1) e L2 (parte L2) | Logs do cache por nível (RN-27): acerto, falta, gravação, promoção, remoção e erro, com identificador de 8 caracteres e sem dados proibidos |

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
| Log | Serilog com nível mínimo `Information`; `Microsoft` e `System` em `Warning` | `backend/APIs/KinkConsentManager.API/appsettings.json:306-308` |

---

## 4. Etapa 1: correções do cache em memória

### 4.1. CRC-F0: desligar o cache (opcional)

- **Objetivo:** dar uma saída sem código, só se o PO pedir.
- **Depende de:** nada. **Trava:** pedido do PO.
- **Como:** `ChecklistSharing__Cache__Enabled=false`. Com isso `TryGetAsync` e `SetAsync` viram no-op (`SharedChecklistCacheService.cs:42, 63`). A leitura pública passa a ir sempre ao banco, sem janela de cache.
- **Por que é seguro só nesta etapa:** o cache é só memória. A mudança de App Setting reinicia o app, e o reinício esvazia a memória.
- **Publicação:** só mudar a variável. **Rollback:** voltar a variável para `true`.

### 4.2. CRC-F1: validade na resposta e PATCH

- **Objetivo:** a página mostra `Expira em` igual ao do banco (RN-07). O PATCH invalida (RN-03), e a mudança do dono vale sem esperar o cache. O tempo do cache é o de `ChecklistSharing:Cache:ExpirationMinutes` (5 min), igual para todos os links (RN-06). O cache não confere se o link venceu (RN-05, comportamento aceito pelo PO em 25/12/2026).
- **Depende de:** nada. **Trava:** D6, que pode ser aprovada sozinha. D3 fica em 5 min, igual ao atual.

**Arquivos e comportamento:**

| Arquivo | Método ou linha atual | Antes | Depois |
|---|---|---|---|
| `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Campos até `:90` | Sem validade | Campo `ExpiresAtUtc` (`DateTime?`, UTC), só para exibir `Expira em` |
| `Infrastructure/Caching/SharedChecklistCacheService.cs` | Prefixo `:16`; `BuildKey` `:97-98` | `checklist:share:{token:N}` | `checklist:share:v2:{token:N}`. Entrada de formato anterior vira falta de cache (RN-08) |
| Mesmo arquivo | `MapToCacheEntry` `:100-132` | Não grava validade | Grava `ExpiresAtUtc = share.ExpiresAtUtc` |
| Mesmo arquivo | `MapFromCacheEntry` `:166-181` | Monta o link sem validade | Repõe `ExpiresAtUtc` no link |
| Mesmo arquivo | `TryGetAsync` `:36-52` | Devolve qualquer acerto | Devolve o acerto sem conferir validade (RN-05, comportamento aceito) |
| Mesmo arquivo | `SetAsync` `:74-81` | TTL fixo de `AbsoluteExpiration` | Tempo de `ChecklistSharing:Cache:ExpirationMinutes`, igual para todos os links (RN-06) |
| `Service/Services/UserKinkChecklistService.cs` | `UpdateShareMetadataAsync`, depois de `:1278` | Nenhuma invalidação | Invalida `updated.ShareToken` (a troca para `CancellationToken.None` é da F2) |

**Testes da F1:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T01 | CA-01 | `Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs` (novo cenário) | Acerto devolve `ExpiresAtUtc` igual ao do banco |
| BE-T02 | CA-02 | `SharedChecklistCacheServiceTests.cs`; `Core.Tests/Service/UserKinkChecklistServiceTests.cs` | Link vencido sem entrada no cache responde 404. Com entrada no cache, responde até ela sair (comportamento aceito) |
| BE-T03 | CA-03 | `SharedChecklistCacheServiceTests.cs` (com `ICacheService` substituto que captura as opções) | Links sem validade, de 2 min, de 10 min e de 90 dias gravam com o mesmo tempo; mudar a configuração muda o tempo |
| BE-T04 | CA-04 | `Core.Tests/Service/UserKinkChecklistShareCacheLifecycleTests.cs` (novo) | PATCH invalida depois de gravar (ordem com `MockSequence`) |
| BE-T12 | CA-12 | `SharedChecklistCacheServiceTests.cs` | Entrada gravada na chave v1 é ignorada |

Ajuste obrigatório: o teste `CacheEntry_WhenSerializedWithoutAllowPartnerExport_ShouldReadAsTrue` (`SharedChecklistCacheServiceTests.cs:162`) afirma o padrão `true` da entrada antiga (`SharedChecklistCacheEntry.cs:77`). Com a chave v2, esse caso vira falta de cache. O teste deve ser reescrito como BE-T12.

**Comandos:** em `backend/`, `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release`.
**Publicação:** deploy comum. Sem migration. A chave v1 deixa de ser lida; as entradas antigas somem no reinício.
**Rollback:** reverter o commit. Contorno sem código: CRC-F0.
**Riscos:** o `Expira em` da página fica igual ao do banco só se o `ExpiresAtUtc` gravado estiver em UTC. Confirmar isso no teste BE-T01.

### 4.3. CRC-F2: invalidação robusta e fluxos faltantes

- **Objetivo:** toda operação que muda o link invalida depois do commit (RN-03). A invalidação não cai por cancelamento (RN-04). Uma falha não impede as demais (RN-04). Os fluxos que hoje não invalidam passam a invalidar.
- **Depende de:** F1. **Trava:** D15 aprova a troca de login.
- **Nota:** na F2 a invalidação atinge só o L1 (memória). Na CRC-L2, a mesma rotina passa a remover também do L2.

**Regra de invalidação:** depois do commit, com `CancellationToken.None`, uma chamada por token, com falha isolada. A falha vai ao log de erro com o identificador de 8 caracteres da entrada (RN-27).

```csharp
// Invalidação depois do commit: sem token da requisição, uma falha por token (RN-03, RN-04, RN-27)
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
            _logger.LogError(
                "Cache operation failed (Operation=Remove, Level=L1, EntryId={EntryId}, ExceptionType={ExceptionType}).",
                CacheLog.EntryId(token),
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
| 9 | Exclusão de conta | `Service/Services/AccountService.cs:201-205` | Uma exceção interrompe o laço depois do `DELETE` no banco | Rotina isolada, com log de erro por token (RN-12, RN-27) |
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
**Riscos:** a rotina isolada pode esconder falha de invalidação. O log de erro com o identificador da entrada precisa existir (RN-27). A consulta do fluxo 4 é nova: testar o custo (`[S]`).

### 4.4. CRC-F3: corrida PATCH x regeneração

- **Objetivo:** saber se um PATCH que começou antes de uma regeneração grava de volta o token antigo.
- **Depende de:** nada (independente das demais ondas). **Trava:** migration só a pedido do PO.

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

### 4.5. Logs do cache (RN-27): vale nas duas etapas

- **Objetivo:** rastrear uma entrada de ponta a ponta, do acerto à remoção, sem expor dados.
- **Onde:** CRC-39 (F2, cache em memória, depende de CRC-09) e CRC-22 (L2). Teste BE-T25.

**Eventos:**

| Nível do log | Evento | Operação, nível e resultado |
|---|---|---|
| Information | Acerto no L1 | `Get`, `L1`, `Hit` |
| Information | Acerto no L2 | `Get`, `L2`, `Hit` |
| Information | Falta de cache (foi ao banco) | `Get`, `L1` ou `L2`, `Miss` |
| Information | Gravação por nível | `Set`, `L1` ou `L2`, `Ok` |
| Information | Promoção L2 -> L1 | `Promote`, `L1`, `Ok` |
| Information | Remoção por nível, com motivo | `Remove`, `L1` ou `L2`, `Ok`, motivo: revogação, edição ou exclusão |
| Information | Circuito fechado de novo | `Circuit`, `L2`, `Closed` |
| Information | Subida: níveis ligados e tempos | `Startup`, `L1` e `L2`, `Enabled`, tempos |
| Warning | Sem connection string na subida | `Startup`, `L2`, `Disabled` |
| Error | Falha ou timeout de leitura, gravação ou remoção | `Get`, `Set` ou `Remove`, `L1` ou `L2`, tipo da exceção |
| Error | Conteúdo ilegível | `Get`, `L1` ou `L2`, `Unreadable` |
| Error | Circuito aberto | `Circuit`, `L2`, `Open` |
| Error | Chave de cifra ausente ou inválida | `Startup`, `Protect`, `Error` |

- Falha não derruba a operação (RN-10). Cancelamento pelo cliente não é erro.
- Com o circuito aberto, a leitura pulada não gera Error por acesso. Só a abertura do circuito gera Error.
- **Campos:** operação, nível (L1 ou L2), resultado, duração em ms, identificador da entrada (8 primeiros caracteres do SHA-256 do token), tipo da exceção (só nos erros), motivo da remoção e CorrelationId.
- **Identificador:** o mesmo nas duas etapas, para seguir a entrada de ponta a ponta. Substitui o "prefixo de 8 caracteres do token" da RN-04.
- **CorrelationId:** o middleware do SDK põe o ID no contexto do log (`Service/API/Middleware/CorrelationIdMiddleware.cs:73`), e a API usa `Enrich.FromLogContext()` (`backend/APIs/KinkConsentManager.API/Program.cs:126`). **Regra do PO (`25/12/2026`):** **não alterar a configuração do `Serilog` nos arquivos `appsettings*.json`** (`Console` e `File` permanecem sem `outputTemplate` customizado). O `CorrelationId` fica disponível apenas no `LogContext` / sinks estruturados.
- **Nunca:** token, chave completa, conteúdo, login, connection string, chave de cifra, mensagem ou objeto da exceção (RN-13, RN-23).
- **Nível mínimo:** `appsettings.json:306` deixa passar `Information` no namespace do cache. Não há override que bloqueie. Nenhum ajuste necessário.

```csharp
// Ilustrativo: identificador curto da entrada, sem token (RN-27)
internal static class CacheLog
{
    public static string EntryId(Guid shareToken) =>
        Convert.ToHexStringLower(SHA256.HashData(shareToken.ToByteArray()))[..8];
}

// Acerto: Information com operação, nível, resultado e duração
_logger.LogInformation(
    "Cache operation (Operation={Operation}, Level={Level}, Result={Result}, DurationMs={DurationMs}, EntryId={EntryId}).",
    "Get", "L1", "Hit", elapsed.TotalMilliseconds, CacheLog.EntryId(token));

// Falha: Error com o tipo da exceção, nunca a mensagem nem o objeto
_logger.LogError(
    "Cache operation failed (Operation={Operation}, Level={Level}, DurationMs={DurationMs}, EntryId={EntryId}, ExceptionType={ExceptionType}).",
    "Remove", "L2", elapsed.TotalMilliseconds, CacheLog.EntryId(token), ex.GetType().Name);
```

**Testes:** BE-T25. Parte L1 em `Core.Tests/Infrastructure/SharedChecklistCacheLoggingTests.cs` (novo, CRC-39). Parte L2 em `Core.Tests/Infrastructure/SharedChecklistL2LoggingTests.cs` (CRC-22).

---

## 5. Etapa 2: L2 distribuído (sem gatilho)

### 5.1. Pré-requisitos e decisões

- **D10 ✅:** o L2 será feito. Não depende de número de instâncias nem de medição.
- **D1 ✅:** L2 ligado por padrão, mesmo com 1 instância. Redis por TCP com TLS (`rediss://`), no Upstash. A API REST não é usada.
- **D13 (parcial):** o serviço é o Upstash. Falta registrar a região e a Política de Privacidade (RN-24). Isso não trava o código.
- **D11 ✅ e D12 ✅ (25/12/2026):** nenhum acerto de cache consulta o banco. Veja a seção 5.2.1.
- **D2 ✅:** L2 com tempo fixo de 60 min, vindo só do `appsettings.json`. **D3 ✅:** L1 com tempo fixo de 5 min, vindo só do `appsettings.json`. **D9 ✅:** comprimir e cifrar antes de gravar, no L1 e no L2.
- **Para publicar o L2 em produção:** região registrada e Política de Privacidade publicada nos 3 idiomas (RN-24). Isso não bloqueia a escrita do código.
- **Para publicar a CRC-L1 em produção:** a chave de cache já deve estar no cofre. Sem ela, o cache fica desligado e a leitura vai ao banco.

### 5.2. Fluxo de leitura e escrita

**Gravação no cache (só na leitura pública, depois do banco):**
1. O serviço monta a entrada (`ExpiresAtUtc`, para exibir `Expira em`, e os dados da página).
2. Serializa, comprime e cifra **uma vez**: `Protect` do SDK. Comprime só acima de 1024 bytes e só se reduzir o tamanho. Cifra com AES-256-GCM. Põe o prefixo `czm:` (Zstd e AES-GCM) ou `gcm:` (AES-GCM sem compressão).
3. Grava o **mesmo** payload protegido no L1 (tempo de `L1Memory:ExpirationSeconds`, 300 s) e no L2 (tempo de `L2Distributed:ExpirationSeconds`, 3600 s). O tempo é igual para todos os links.

**Leitura:**
1. **L1:** acerto válido (prefixo conhecido, decifra) responde sem ir ao banco. É o acesso quente.
2. **L2:** acerto promove o mesmo payload ao L1 e responde. Não consulta o banco (RN-26).
3. **Banco:** encontrou: grava L1 e L2 e responde. Não encontrou: 404, e nada é gravado.
- Com o banco fora e a entrada no cache, o link só responde se houver nome de exibição no snapshot do perfil; sem ele, a leitura do perfil no banco falha.

**Sem chave válida:** nenhum nível grava e nenhum nível é lido. A leitura vai ao banco. A API sobe, com erro no log.
**Sem connection string:** o L2 fica desligado, com aviso no log na subida. A API funciona com L1 + banco. É assim que o código pode ir para produção antes de contratar o serviço.

**Escrita do dono:** banco, commit, depois remove do L1 e do L2, com `CancellationToken.None`. Nunca grava no cache. É o que faz a mudança valer logo no caso normal (RN-03, RN-04, RN-20).

### 5.2.1. Janelas aceitas (decisão de 25/12/2026)

| Caso | Até quando ainda abre |
|---|---|
| Revogado ou conta excluída, remoção ok, réplica que atendeu | Não abre mais, salvo leitura em andamento |
| Idem, outras réplicas | Até 5 min (L1 delas) |
| Remoção no L2 falhou, ou leitura em andamento regravou a entrada depois da remoção | Até 60 min no L2 mais 5 min no L1 após promoção: cerca de 65 min |
| Link vencido | Até cerca de 65 min. Nada é removido no vencimento |

- As duas causas de atraso (falha de remoção e corrida) também podem mostrar conteúdo anterior a uma edição, pelo mesmo prazo. É consequência da decisão, sem nova complexidade.
- Revogação e exclusão continuam removendo do cache (RN-03, RN-12).

### 5.3. CRC-L1: proteção única, chave v3 e opções `Protection`

- **Objetivo:** todo conteúdo que vai ao cache é comprimido e cifrado antes, com chave exclusiva (RN-22). Só são aceitos envelopes conhecidos (RN-25). A chave de cache tem hash e versão (RN-18). O tempo do L1 passa a ser o de `L1Memory:ExpirationSeconds`.
- **Trava:** nenhuma decisão aberta. D9 ✅. A chave é gerada e guardada no cofre antes da publicação.
- **Ponto de partida:** a proteção usa `ICachePayloadTransformService` do SDK (`Domain/Interfaces/Common/ICachePayloadTransformService.cs`; métodos `Protect` e `Unprotect` com `byte[]` e `CachePayloadTransformOptions`). É registrado como singleton por `AddSdkCaching` (`Infrastructure/Caching/DependencyInjection/SdkCachingServiceCollectionExtensions.cs:73-79`).
- **Motivo:** o provedor Memory ignora compressão e cifra (`MemoryCacheProvider.cs:67-77`). Por isso a proteção acontece **antes** do provedor, uma vez por gravação.

**Opções de proteção** (`CachePayloadTransformOptions`, `Domain/DTOs/Common/CachePayloadTransformOptions.cs:12, 18, 21`): `Compression = Zstd`, `MinBytesToCompress = 1024`, `CryptographyType = AesGcm`, `CryptographyKey` vindo de `ChecklistSharing:MultiTierCache:Protection:CryptographyKey`.

**Gravação nos dois níveis, com o mesmo conteúdo:**

```csharp
// Ilustrativo: assinaturas finais na CRC-L1
var plain = JsonSerializer.SerializeToUtf8Bytes(entry);
var payload = _payloadTransform.Protect(plain, _protectionOptions); // comprime, cifra e põe o envelope
var stored = new ProtectedCacheEntry(payload);                      // objeto com byte[] Payload

// Os provedores não transformam de novo: opções None explícitas (D9)
await _memoryCache.SetAsync(key, stored, l1Options, ct);            // Compression = None, CryptographyType = None
// CRC-L2: o mesmo `stored` vai ao Redis, também com Compression = None e CryptographyType = None
```

**Leitura, validando o prefixo do envelope:**

```csharp
// Ilustrativo: aceita só os envelopes conhecidos (RN-25)
private static bool HasKnownEnvelope(ReadOnlySpan<byte> stored) =>
    stored.StartsWith("czm:"u8) || stored.StartsWith("gcm:"u8);

private SharedChecklistCacheEntry? TryUnprotect(byte[] stored)
{
    if (!HasKnownEnvelope(stored))
    {
        return null; // sem envelope: falta de cache, sem tentar decifrar
    }

    try
    {
        var plain = _payloadTransform.Unprotect(stored, _protectionOptions);
        return JsonSerializer.Deserialize<SharedChecklistCacheEntry>(plain);
    }
    catch (Exception)
    {
        return null; // erro ao decifrar ou descomprimir: falta de cache, sem contar no circuito
    }
}
```

**Chave e validação na subida (RN-17, RN-22):**
- Origem: `ChecklistSharing:MultiTierCache:Protection:CryptographyKey`, 32 bytes em Base64, só em variável de ambiente ou Key Vault. Nunca a chave de KEK nem o segredo do JWT.
- Sem chave, ou chave inválida: L1 e L2 ficam desligados, a API sobe, o erro vai ao log (RN-27) e a leitura vai ao banco. Vale em todos os ambientes, inclusive o local.
- Nunca se grava sem cifrar. Nunca se deixa o SDK cair para a chave de `SecuritySettings`: o serviço passa a chave explicitamente e não chama `Protect` com chave vazia.
- Motivo: o SDK aceita chave curta ou de texto e deriva por SHA-256 (`Domain/Security/Cryptography/AesGcmCryptoAdapter.cs:210-233`). Sem chave, cai para uma chave de `SecuritySettings` (`Domain/Security/Cryptography/CryptoService.cs:73-85, 195`). Essas duas quedas quebram a segregação em silêncio.

**Chave v3 com hash e versão (RN-18):**

```csharp
// Chave sem token em claro; a versão sobe a cada mudança de formato
private const string ShareKeyVersion = "v3";

private static string BuildKey(Guid shareToken) =>
    $"share:{ShareKeyVersion}:{Convert.ToHexStringLower(SHA256.HashData(shareToken.ToByteArray()))}";
```

O token é `Guid.NewGuid()` (`Service/Services/UserKinkChecklistService.cs:1030, 1116, 1154`), então SHA-256 basta. Com `CacheConfig:KeyPrefix = kcm`, a chave final fica `kcm:share:v3:{hash}` (fonte do SDK `Infrastructure/Caching/Common/CacheProviderHelper.cs:30-38`).

**Custos aceitos (medir):** cada acerto quente no L1 decifra e descomprime. O serializador do SDK grava `byte[]` como Base64 em JSON, cerca de 33% a mais. Os campos já cifrados comprimem pouco, então a economia de memória precisa ser medida, não prometida.

**Testes:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T15 (chave) | CA-15 | `Core.Tests/Infrastructure/SharedChecklistL1KeyConfigurationTests.cs` (novo) | Chave ausente ou inválida: L1 e L2 desligados, nada grava, API sobe |
| BE-T16 (chave) | CA-16 | `SharedChecklistCacheServiceTests.cs` | A chave capturada não contém o token em nenhum formato |
| BE-T19 (L1) | CA-19 | `Core.Tests/Infrastructure/SharedChecklistCacheProtectionTests.cs` (novo) | Valor que não decifra no L1 vira falta de cache e é removido |
| BE-T22 (L1) | CA-22 | `SharedChecklistCacheProtectionTests.cs` | A gravação protege uma vez; o payload gravado é o mesmo que seria enviado ao L2 |

**Comandos:** em `backend/`, `dotnet build` e `dotnet test` da solução.
**Publicação:** pode ir antes do L2. Só com a chave já no cofre. Sem a chave no cofre, o cache fica desligado. Não muda a connection string.
**Rollback:** reverter o commit. As entradas do formato v2 não são lidas. Entradas v3 que sobrarem no Redis expiram sozinhas.

### 5.4. CRC-L2: Redis (Upstash) por TCP com TLS, Polly, promoção e configuração

Nesta seção, `RedisCacheProvider.cs`, `CacheProviderHelper.cs`, `MemoryCacheProvider.cs`, `CustomDistributedCacheProvider.cs` e `CustomDistributedTcpCacheProvider.cs` são da fonte do SDK.

**Transporte escolhido:** Redis por TCP com TLS, pelo provedor `ECacheProvider.Redis` (fonte do SDK `Domain/Enums/ECacheProvider.cs:11-12`). A conexão usada por esse provedor é montada por `CreateConnection`, que aceita `rediss://` com usuário e senha (fonte do SDK `SdkCachingServiceCollectionExtensions.cs:157-167`). **Atenção:** se `CustomDistributed:ConnectionString` estiver preenchida, o SDK usa essa no lugar de `Redis:ConnectionString`. Deixar vazia. TLS vem do esquema `rediss://` (fonte do SDK `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedTcpCacheProvider.cs:67-80`). O Upstash usa esse esquema. O formato tradicional do Azure, com `ssl=True`, também é aceito pela validação.

**Por que não o transporte REST (`Mode: Rest`), mesmo no Upstash:**
- Chave e valor vão no caminho de um GET (fonte do SDK `CustomDistributedRestCacheProvider.cs:82-87`).
- Exige `Endpoint` e `Token` (`:36-46`).
- Se o Application Insights capturar dependências, a URL pode ir para o log (fonte do SDK `Service/API/DI/Observability/Extensions/ApplicationInsightsServiceCollectionExtensions.cs:25-29`). `[S]` captura de URL não testada.

**Por que não `ApplyRuntimeDefaults`:**
- Ele altera um singleton e sobrescreve seis campos a cada chamada (fonte do SDK `CustomDistributedCacheProvider.cs:104-118`).
- `SetAsync` com `KeyPrefix` na entrada altera o prefixo global (`:232-235`).
- Redis não usa esse método. Com Redis, a configuração do SDK basta.

**Cifra e compressão:** já feitas pelo serviço (CRC-L1). O Redis recebe o payload pronto, com `Compression = None` e `CryptographyType = None` explícitos. Sem isso, o SDK mesclaria as opções e cifraria de novo (`RedisCacheProvider.cs:130-134`; leitura em `:103-108`). `CacheConfig:DefaultEntryOptions` fica sem cifra nem compressão.

**Validação da configuração (RN-17):** na subida, o L2 liga só se:
- `Enabled` for verdadeiro (padrão `true`);
- a connection string existir e tiver TLS: `rediss://...` (Upstash) ou o formato do Azure, com `ssl=True`;
- `ExpirationSeconds` for maior que zero.
Se a connection string faltar, aviso no log e L2 desligado, com a API no ar. Se algum item for inválido, erro no log e L2 desligado, sem derrubar a API. A chave é validada na CRC-L1.

**Prefixo:** `CacheConfig:KeyPrefix` precisa estar definido como `kcm`. Hoje está vazio. Sem prefixo, `NormalizeKey` devolve a chave pura (fonte do SDK `CacheProviderHelper.cs:30-31`), e o Redis usa `KeyPrefix` (`RedisCacheProvider.cs:86, 127, 218`). `ProviderOptions:Redis:InstanceName` não tem leitor (fonte do SDK `Domain/DTOs/Common/CacheProviderOptions.cs:47`).

**Políticas de resiliência (RN-19, RN-20), com Polly 8.9.1:**
- **Leitura e escrita:** timeout e circuit breaker combinados. Valores iniciais: leitura 300 ms; escrita 1000 ms; circuito que abre após 3 falhas e fica aberto por 30 s. Cancelamento do cliente e erro de decifragem não contam como falha de circuito.
- **Remoção:** sem circuit breaker. Tenta sempre, com uma nova tentativa e o timeout de escrita (RN-20). Roda com `CancellationToken.None`.
- **API do Polly:** o pacote 8.9.1 mantém a API clássica. `CircuitBreakerAsync(3, TimeSpan.FromSeconds(30))` conta falhas seguidas, que é o que a RN-19 pede, e o SDK já a usa (fonte do SDK `Infrastructure/Caching/Providers/Redis/RedisCacheProvider.cs`). O circuito fica por fora do timeout e trata `TimeoutRejectedException` como falha. A API nova (`ResiliencePipelineBuilder`) mede por taxa e não atende à regra do mesmo jeito.
- Valores iniciais: `[S]` medir antes de ajustar.
- A primeira conexão é síncrona (fonte do SDK `CustomDistributedTcpCacheProvider.cs:74, 96`). O timeout pode não cobri-la. Aquecer a conexão no início e testar.
- Tarefa abandonada pelo timeout pode gravar depois. A entrada fica no L2 até o fim do tempo fixo (RN-15), dentro da janela da seção 5.2.1.

**Tempo fixo do L2 (D2, RN-06, RN-15):** o tempo vem só de `ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds` (padrão 3600 s). É igual para todos os links, não depende da validade e não é renovado pela leitura. A entrada leva `ExpiresAtUtc` só para exibir. Um link de 10 minutos pode ficar no Redis por até 60 min, e pode abrir nesse período, como aceito (RN-05).

```csharp
// L2: tempo fixo da configuração, igual para todos os links (RN-06, RN-15)
var l2Options = new CacheEntryOptions
{
    AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(_multiTierOptions.L2Distributed.ExpirationSeconds)
};
```

**Nota (opção futura, fora desta entrega):** usar o tempo restante do link no L2 exigiria uma opção de configuração desligada por padrão, sugerida como `L2Distributed:UseLinkExpiration` (`false`). Não entra no JSON nem tem tarefa: sem código que a leia, seria configuração sem efeito. Registrada em "Fora de escopo" do levantamento.

**Sem confirmação no banco no acerto (D11 e D12, 25/12/2026):**
- O acerto no L1 ou no L2 responde sem consultar o banco. Não há consulta leve, comparação de carimbos nem lista de carimbos na entrada.
- A remoção depois do commit (seção "Remoção e invalidação") é o que faz a mudança valer no caso normal.
- Vencimento não remove nada. Janelas: seção 5.2.1.
- Conteúdo que não decifra, no L1 ou no L2, é falta de cache e é removido (RN-25).

**Promoção L2 -> L1 (RN-26, CA-23):**
- No acerto do L2, o mesmo payload protegido vai ao L1, sem decifrar e cifrar de novo para gravar.
- Tempo no L1: o de `L1Memory:ExpirationSeconds` (RN-06), igual para todos os links.
- O acesso seguinte responde do L1, sem consultar o L2 nem o banco.

```csharp
// Ilustrativo: leitura pública com L1, L2 e banco (CRC-L2)
public async Task<SharedChecklistCacheEntry?> GetAsync(Guid token, CancellationToken ct)
{
    var key = BuildKey(token);

    // 1. L1: acerto válido responde sem banco (acesso quente)
    var l1 = await _memoryCache.GetAsync<ProtectedCacheEntry>(key, ct);
    if (l1 is not null && TryUnprotect(l1.Payload) is { } hot)
    {
        return hot;
    }

    // 2. L2: acerto promove ao L1 e responde, sem banco (RN-26)
    // Timeout e circuito (RN-19); falha do L2 vira null e log de erro (RN-27)
    var l2 = await TryGetFromL2Async(key, ct);
    if (l2 is not null)
    {
        if (TryUnprotect(l2.Payload) is { } warm)
        {
            await _memoryCache.SetAsync(key, l2, BuildL1Options(), ct);
            return warm;
        }

        // Conteúdo que não decifra: falta de cache e remove (RN-25)
        await TryRemoveFromL2Async(key, CancellationToken.None);
    }

    // 3. Banco: encontrou, grava L1 e L2; não encontrou, 404 e nada é gravado
    return await LoadFromDatabaseAndCacheAsync(token, ct);
}
```

**Remoção e invalidação (RN-03, RN-04, RN-20):**
- A rotina isolada da F2 passa a remover também do L2, com `CancellationToken.None`.
- A remoção tenta sempre o L2, mesmo com o circuito aberto (CRC-21).
- Na exclusão de conta, a remoção no L2 que falha não impede o sucesso para a pessoa (BE-T20). O erro vai ao log (RN-27).

**Logs (RN-27):** o L2 segue a seção 4.5 (CRC-22): operação, nível, resultado, duração, identificador da entrada e tipo da exceção. Nunca mensagem nem objeto da exceção, porque mensagens do StackExchange podem incluir a chave `[S]`. Abrir e fechar o circuito também loga.
- Não usar o `CustomDistributedCacheProvider`: ele registra a chave em falha (fonte do SDK `CustomDistributedCacheProvider.cs:224, 256, 276`).
- Manter `CacheConfig:Logging:Enabled=false`. Com `true`, o Redis loga a chave em cada acerto e erro (fonte do SDK `RedisCacheProvider.cs:289, 300`).

**DI:** `Service/API/DI/WebApplicationBuilderServicesConfigure.cs:79-82` passa a registrar as opções `ChecklistSharingMultiTierCacheOptions` e o registro de políticas como singleton. `AddSdkCachingFromConfiguration` (`:79`) continua igual.

**Substituição da seção `MultiTierCache` (CRC-28, D14):** a seção fica no `appsettings.json` e é substituída pela versão abaixo. Não é removida.

```json
"CacheConfig": {
  "Enabled": true,
  "Provider": "Memory",
  "KeyPrefix": "kcm",
  "FallbackToMemoryOnConnectionFailure": true,
  "DefaultEntryOptions": { "AbsoluteExpirationRelativeToNow": "00:05:00", "TimeoutSeconds": 2 },
  "Logging": { "Enabled": false },
  "ProviderOptions": {
    "Redis": { "ConnectionString": "", "InstanceName": "kcm:" },
    "CustomDistributed": {
      "Mode": "Rest",
      "Endpoint": "",
      "Token": "",
      "KeyPrefix": "kcm:share:",
      "TimeoutSeconds": 10,
      "CryptographyType": 4,
      "CryptographyKey": ""
    }
  }
},
"ChecklistSharing": {
  "Cache": { "Enabled": true, "ExpirationMinutes": 5 },
  "MultiTierCache": {
    "Enabled": true,
    "Protection": { "Compression": 3, "MinBytesToCompress": 1024, "CryptographyType": 2, "CryptographyKey": "" },
    "L1Memory": {
      "Enabled": true,
      "Provider": "Memory",
      "ExpirationSeconds": 300,
      "Compression": 3,
      "MinBytesToCompress": 1024,
      "CryptographyType": 2,
      "CryptographyKey": ""
    },
    "L2Distributed": {
      "Enabled": true,
      "Provider": "Redis",
      "ExpirationSeconds": 3600,
      "ReadTimeoutMilliseconds": 300,
      "WriteTimeoutMilliseconds": 1000,
      "CircuitBreakerFailureThreshold": 3,
      "CircuitBreakerBreakDurationSeconds": 30,
      "Compression": 3,
      "MinBytesToCompress": 1024,
      "KeyPrefix": "kcm:share:",
      "TimeoutSeconds": 10,
      "CryptographyType": 2,
      "CryptographyKey": ""
    }
  }
}
```

- `Protection`: novo. Compressão Zstd (3), limiar de 1024 bytes, cifra AES-GCM (2). Chave vazia no arquivo; o valor vem do cofre.
- `L1Memory`: 300 s (D3), tempo fixo para todos os links. Sai o valor de 600 s, que não tinha efeito.
- `L2Distributed`: `Enabled: true` (D1). Tempo fixo de 3600 s (D2), igual para todos os links. O valor atual de 1800 não tem efeito.
- Sai `TimeoutMilliseconds` e `KeyPrefix` do L2: não têm leitor. Os valores válidos são os do Polly e `CacheConfig:KeyPrefix`.
- `CacheConfig:DefaultEntryOptions` fica sem cifra nem compressão.
- Segredos não ficam no JSON. Ver o [guia](./GUIA_APP_SERVICE_CACHE_MULTITIER.md).

**JSON atual:** a seção do `appsettings.json` tem `L2Distributed.Enabled: true` (`backend/APIs/KinkConsentManager.API/appsettings.json:257`) e L1 de 600 s (`:250`). Nenhum código lê essa seção até esta onda.

**Testes:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T02 (L2) | CA-02 | `SharedChecklistCacheServiceTests.cs` | Link vencido com entrada no L2 responde do cache até a entrada sair, sem consultar o banco (aceito, RN-05). Sem entrada, 404 do banco |
| BE-T03 (L2) | CA-03 | `SharedChecklistCacheServiceTests.cs` | Links sem validade, de 2 min, de 10 min e de 90 dias gravam com o mesmo tempo no L2; mudar a configuração muda o tempo |
| BE-T13 | CA-13 | `UserKinkChecklistServiceTests.cs` (com L2 falso que lança em `Remove`) | Remoção que falha no L2: a operação do dono conclui, há log de erro, e a entrada some no fim do tempo fixo |
| BE-T14 | CA-14 | `SharedChecklistCacheServiceTests.cs` (cenário novo) | Link revogado sem entrada no cache: o banco não retorna, 404, e nada é gravado em L1 nem L2 |
| BE-T15 (conexão) | CA-15 | `Core.Tests/Infrastructure/SharedChecklistL2ConfigurationTests.cs` (novo) | Conexão ausente: L2 desligado, L1 + banco, API sobe, aviso no log |
| BE-T16 (log) | CA-16 | `Core.Tests/Infrastructure/SharedChecklistL2LoggingTests.cs` (novo) | Nenhum evento de log tem token, nem em falha |
| BE-T17 | CA-17 | `Core.Tests/Infrastructure/SharedChecklistCacheResiliencePolicyTests.cs` (novo) | Circuito abre após 3 falhas seguidas; não abre por cancelamento nem por erro de decifragem |
| BE-T18 | CA-18 | `SharedChecklistCacheServiceTests.cs` | Remoção é tentada no L2 com circuito aberto; com cache desligado, alcança só o L1 |
| BE-T19 (L2) | CA-19 | `Core.Tests/Infrastructure/SharedChecklistRedisRoundTripTests.cs` (novo) | Valor que não decifra no Redis vira falta de cache e é removido. Usa multiplexer simulado `[S]` |
| BE-T22 (L2) | CA-22 | `SharedChecklistRedisRoundTripTests.cs` | O L2 recebe o payload pronto, sem segunda cifra nem compressão |
| BE-T23 | CA-23 | `SharedChecklistCacheServiceTests.cs` (cenário novo) | Acerto no L2 promove ao L1 sem consultar o banco; o acesso seguinte responde do L1 |
| BE-T25 (L2) | CA-25 | `Core.Tests/Infrastructure/SharedChecklistL2LoggingTests.cs` | Eventos do L2 com nível, resultado, duração e identificador de 8 caracteres; sem token, chave, conteúdo ou mensagem da exceção |

Teste de provedor que lança na resolução: `SharedChecklistCacheServiceTests.cs` (cenário adicional). Não quebra o GET.

**Comandos:** build e test da solução.
**Publicação:** pode ir para produção sem connection string (L2 desligado, com aviso). Ligar de verdade só com connection string e chave no cofre (guia, seção 8.1).
**Rollback:** `ChecklistSharing__MultiTierCache__L2Distributed__Enabled=false`, sem novo deploy. Religar exige a seção 8.4 do guia (RN-21).

### 5.5. CRC-L3: L2 fora, duas réplicas, escala, privacidade e publicação

**Testes:**

| Teste | CA | Arquivo | Cenário |
|---|---|---|---|
| BE-T20 | CA-20 | `Core.Tests/Service/AccountServiceTests.cs` | Exclusão com remoção no L2 falhando: sucesso para a pessoa e erro no log. Na réplica que atendeu, nenhum link abre (remoção do L1 ok). Nas outras, até 5 min pelo L1 |
| BE-T21 | CA-21 | `backend/APIs/KinkConsentManager.API.Tests/Integration/SharedChecklistCacheResilienceIntegrationTests.cs` (novo) | L2 fora: GET, POST, PUT, PATCH e DELETE respondem sem 500 (RN-10) |
| BE-T24 | CA-24 | `backend/APIs/KinkConsentManager.API.Tests/Integration/SharedChecklistTwoReplicasIntegrationTests.cs` (novo) | Duas instâncias com o mesmo L2: a segunda lê do L2; ao revogar pela primeira, a segunda pode abrir por até 5 min pelo L1 dela |

**Roteiro com Redis local em container, só com dados sintéticos (ou Upstash de teste):**
1. Com L2 ativo, criar um link, abri-lo e conferir a chave (com hash), o TTL e o valor ilegível.
2. Parar o Redis. GET, POST, PUT, PATCH e DELETE respondem sem 500, com latência limitada.
3. Conferir a abertura do circuito e a ausência de token nos logs (RN-27).
4. Revogar um link com o Redis fora, religar e conferir a janela da seção 5.2.1. O banco deve responder 404 quando a entrada sair, e nada volta a ser gravado.
5. Reiniciar a API e conferir que a leitura vem do L2.
6. Subir sem chave e sem connection string: a API deve subir, com o log de aviso ou erro.
7. Com duas instâncias no mesmo Redis: criar o link na primeira, abrir na segunda (leitura do L2), revogar na primeira. Conferir: a primeira responde 404 na hora; a segunda pode abrir por até 5 min (CA-24).

**Duas réplicas (CA-24):**
- Revogação na réplica que atendeu: imediata (remove do L1 e do L2).
- Nas outras réplicas: até 5 min, pelo L1 delas. Decisão aceita pelo PO em 25/12/2026.

**Escala (CRC-35):** aumentar réplicas não é só ligar o L2. O template do Container Apps fixa `maxReplicas: 1` (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`; `deploy-containerapp.ps1:179-180`; `deploy-containerapp.sh:219-220`). Antes de escalar, conferir o que mais guarda estado na memória da API: limite de requisições (`appsettings.json:110-113`), jobs em segundo plano e outros. Ajustar o template só a pedido do PO. `[S]` A verificar, não afirmado.

**Privacidade e publicação (RN-24, D13):**
- Atualizar a Política em `frontend/src/assets/i18n/pages/info/privacy/pt-BR.json`, `en-US.json` e `es-ES.json`. Hoje a lista de fornecedores (`privacySecSharingItemProviders`, pt-BR linha 41) não cita o fornecedor do L2 (Upstash). A seção de transferências internacionais (`privacySecLegalItemTransfers`, pt-BR linha 64) fala só da hospedagem. A Política deve dizer que o L2 guarda só conteúdo cifrado e metadados (chave com hash, tamanho e TTL).
- A cópia da Política guardada no aceite (`privacySecCollectItemTermsRecord`, pt-BR linha 19) pode exigir nova versão. Confirmar.
- Região: registrar. A API de produção aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`). O Container Apps aponta para `brazilsouth` (`ci-cd/azure-container-apps/containerapp.template.yaml:11`). A região do Upstash deve seguir a escolha (CRC-15).
- Publicação: segredos no Key Vault; App Settings; deploy pelo estágio 3D do workflow (`.github/workflows/kinkconsentmanager-ci-cd.yml:521-578`); validar com o roteiro acima. As variáveis são configuradas pelo PO.

**Comandos:** em `backend/`, build e test da solução. Em `frontend/` (só se i18n mudou): `npm.cmd run check:i18n` e `npm.cmd run test:ci`. Os comandos `test:coverage` e `build:prod` só no fechamento da demanda.
**Rollback:** desligar o L2 (`Enabled=false`). Antes de religar, trocar o prefixo ou limpar (guia, seção 8.4). Escala: voltar `maxReplicas` para 1 se o template tiver mudado.

---

## 6. Documentos a atualizar no fechamento

Só depois das ondas de código, e sem editar antes.

- `docs/ARCHITECTURE.md:267`: descreve o cache como `ChecklistSharing:Cache` e Memory. Atualizar para a etapa entregue.
- `docs/PROJECT_GUIDELINES.md:227`: diz que o TTL vem de `ChecklistSharing__Cache`. Atualizar.
- `docs/README.md:170`: promessa "Invalida imediatamente o link". Vale para a réplica que atendeu. Nas outras, a janela é de até 5 min. O texto deve dizer isso.
- `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md:120-160`: revisar, sem editar agora.
- `docs/README-TECNICO.md`: atualizar só se as portas ou variáveis mudarem.
- `docs/CHANGELOG.md`: registrar a etapa entregue.
- `Core.Tests/Service/DependencyInjectionGraphTests.cs`: ajustar se a DI mudar.

---

## 7. Riscos

| Risco | Onda | Mitigação |
|---|---|---|
| Revogação em outra réplica abre o link por até 5 min (L1 dela) | L2 | Aceito pelo PO (D11, D12). Janela na seção 5.2.1 |
| Remoção no L2 falha, ou leitura em andamento regrava a entrada depois da remoção | L2 | Aceito pelo PO. Entrada some em até 60 min mais 5 min no L1 após promoção. Erro logado (RN-27) |
| Link vencido abre enquanto a entrada estiver no cache | L1, L2 | Aceito pelo PO (RN-05). Até 5 min no L1; até cerca de 65 min no L2 |
| Banco fora com cache: o link só responde se houver nome de exibição no snapshot do perfil | L1, L2 | Aceito pelo PO |
| Invalidação perdida por cancelamento do cliente | F2 | `CancellationToken.None` e falha isolada (RN-03, RN-04) |
| Escrita concorrente grava o token antigo | F3 | Reproduzir antes de corrigir; migration só com pedido do PO |
| Chave do cache ausente ou inválida | L1 | Cache desligado, leitura no banco, erro no log (RN-17). Nunca cai para `SecuritySettings` |
| Troca de chave torna o Redis ilegível | L2 | Entradas antigas viram falta de cache e são removidas na leitura (RN-25). Ver o guia, seção 6 |
| Custo de CPU da decifragem em cada acerto do L1 | L1 | Aceito. Medir |
| Serialização de `byte[]` em Base64 aumenta a memória em cerca de 33% | L1, L2 | Aceito. Medir |
| Log com token em falha do provedor | L2 | Não usar `CustomDistributed`; log só com tipo da exceção e identificador (RN-27) |
| Tarefa abandonada grava depois de uma remoção | L2 | A entrada some no fim do tempo fixo (RN-15) |
| Memória do Redis cresce com o tempo de 60 min | L2 | Tempo fixo e configurável (D2). Acompanhar memória e taxa de acerto antes de aumentar |
| Limite de memória ou de comandos do plano Upstash | L2 | `[S]` Confirmar o plano no painel e medir antes de publicar |
| Escalar réplicas com estado em memória da API | L3 | CRC-35 antes de escalar |
| L2 de terceiro sem Política atualizada | L3 | RN-24; D13 |

---

## 8. Pontos não confirmados

- `[S]` Se a corrida PATCH x regeneração acontece de fato. Confirmar no teste de reprodução da CRC-F3.
- `[S]` Número de instâncias em produção: os arquivos divergem entre 0 e 1 réplica. Não há medição. Não muda a ordem das ondas (D10 ✅).
- `[S]` Estado em memória da API que impede escalar (limite de requisições, jobs e outros). A verificar na CRC-35.
- `[S]` Se a primeira conexão síncrona do Redis cabe no timeout do Polly.
- D7 (decidida pelo PO em 25/12/2026): `ChecklistSharing__Cache__Enabled=false` desliga o cache inteiro (L1 e L2, modo novo e legado).
- `[S]` Custos medidos: Base64 (+33%), economia de compressão em conteúdo já cifrado, CPU da decifragem no L1.
- `[S]` Plano do Upstash: limite de memória e de comandos. Porta e TLS conferidos no painel antes da publicação.
- Região a registrar (D13): API em `westus2`, Container Apps em `brazilsouth`, Upstash conforme a escolha.
- Colocação de CA-13 e CA-14: ambos na CRC-L2 (precisam de L2 falso ou de repositório falso).

---

## 9. Histórico de revisões

- **0.6 (25/12/2026):** sem confirmação no banco em nenhum acerto de cache (D11 e D12 decididas). Janelas de revogação, remoção falha, corrida e vencimento aceitas (seção 5.2.1). Serviço do L2: Upstash, por TCP com TLS (D1 confirmada por inteiro; D13 parcial). Logs do cache pela RN-27 nas duas etapas (seção 4.5, CRC-39, CRC-22, BE-T25). Saem a confirmação leve, a comparação de carimbos e a alternativa de confirmar no L1. Promoção sem consulta ao banco. Testes BE-T02, BE-T13, BE-T14, BE-T20, BE-T23 e BE-T24 ajustados.
- **0.5 (25/12/2026):** L2 sem gatilho e ligado por padrão (D10, D1). Proteção única: comprimir e cifrar antes de gravar no L1 e no L2 (D9), com chave exclusiva em `Protection`. Confirmação no banco movida para o acerto do L2, com promoção ao L1. Ondas CRC-L1 a CRC-L3 em sequência após a F2. Testes BE-T22 a BE-T24. Polly sai de "não confirmado" (vem do SDK). Circuito pela API clássica do Polly, que conta falhas seguidas. Correção do PO: o tempo de cada nível vem só do `appsettings.json`; sai o cálculo pela validade do link. Correção 2 do PO (aceita em 25/12/2026): o cache não confere validade no acerto; link vencido pode abrir enquanto a entrada estiver no cache. Revogação, exclusão e PATCH não mudam.
- **0.4 (25/12/2026):** L2 com tempo fixo para todos os links, 60 min por padrão, definido no `appsettings.json` (D2). L1 confirmado em 5 min (D3).
- **0.3 (25/12/2026):** reescrita em duas etapas. A etapa 1 corrige o cache atual. A etapa 2 é o L2, com gatilho. O desenho anterior de quatro ondas (B0 a B3) foi substituído. Mudanças de desenho: chave com hash e versão; `ApplyRuntimeDefaults` fora; validade conferida no acerto; invalidação com `CancellationToken.None`; `L2Distributed:Enabled` desligado na configuração corrigida.
