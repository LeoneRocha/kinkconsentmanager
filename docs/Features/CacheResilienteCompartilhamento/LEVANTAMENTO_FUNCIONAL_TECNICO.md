# Levantamento Funcional e Técnico — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.6 · **Criado em:** 25/12/2026 · **Atualizado em:** 25/12/2026  
**Status:** Levantamento revisado. Confirmadas: D1 (Redis por TCP com TLS, no Upstash), D2, D3, D9, D10, D11 e D12 (sem consulta ao banco em acerto de cache). D7 decidida. D13 concluída: região `brazilsouth` registrada e Política de Privacidade aprovada. O PO aceitou as janelas da seção 6.4. **Implementado**; situação no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).  
**Documentos:** [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Referência de SDK:** `SmartCoreHub.Core.SDK` `20261216.2150.0` (`backend/Directory.Packages.props:8`). Os fatos do SDK foram conferidos na fonte local. Os pontos `ICachePayloadTransformService` e Polly também foram conferidos no pacote (seção 12).

> Esta feature também resolve o achado da [seção 12 de ProtecaoCompartilhamentoExportacao](../done/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-achado-fora-do-escopo-validade-do-link-e-cache). Ele fecha assim: "Expira em" corrigido; janela de vencimento aceita pelo PO. A mesma correção aparece como PAE-20 e PAE-21 em [ProtecaoAvancadaE2EE](../ProtecaoAvancadaE2EE/). A diferença está registrada na seção 10.

---

## Sumário

1. [Resumo](#1-resumo)
2. [Estado atual do código](#2-estado-atual-do-código)
3. [Por que dois níveis](#3-por-que-dois-níveis)
4. [Fluxos que afetam o link](#4-fluxos-que-afetam-o-link)
5. [Regras de negócio](#5-regras-de-negócio)
6. [Desenho do cache em 2 níveis](#6-desenho-do-cache-em-2-níveis)
7. [Segurança, privacidade e LGPD](#7-segurança-privacidade-e-lgpd)
8. [Decisões](#8-decisões)
9. [Critérios de aceite](#9-critérios-de-aceite)
10. [Interação com o link com chave (E2EE)](#10-interação-com-o-link-com-chave-e2ee)
11. [Fora de escopo](#11-fora-de-escopo)
12. [Pontos não confirmados](#12-pontos-não-confirmados)
13. [Histórico de revisões](#13-histórico-de-revisões)

---

## 1. Resumo

A leitura pública (`GET /api/v1/shared-checklists/{token}`) usa hoje um cache só em memória, com TTL de 5 minutos (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/ChecklistSharingCacheOptions.cs:20`). Defeitos confirmados no código:

- **Página sem "Expira em".** A entrada não guarda `ExpiresAtUtc` (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheEntry.cs`), e o acerto responde o campo nulo (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1425`). A página perde o aviso "Expira em". A correção é guardar o campo, para a página mostrar o mesmo valor do banco (RN-07).
- **Validade e troca de login não invalidam.** O PATCH grava sem invalidar (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1277-1278`). A troca de login também não (`backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:457-463`). O POST que muda o status do link também não (`UserKinkChecklistService.cs:876-878`).
- **Revogação só alcança a memória da instância que atende.** Com mais de uma instância, outra pode continuar servindo o link.
- **Invalidação pode ser cancelada.** `InvalidateAsync` lança se o token da requisição já estiver cancelado (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:87`). Se o cliente desistir depois do commit, o cache não é limpo.

**Decidido pelo PO (25/12/2026): acerto de cache não consulta o banco.** Nem no L1 nem no L2. O usuário abre o link enquanto a entrada existir no cache. Na consulta seguinte, sem entrada, o banco não retorna o link e nada volta ao cache. Vale para link vencido, revogado e de conta excluída. A remoção do commit continua valendo na réplica que atendeu. As janelas estão na seção 6.4.

**Recomendação em duas etapas, em sequência:**

- **Etapa 1 (primeiro):** corrigir o cache atual em memória. Não exige infraestrutura nova, migration nem mudança de frontend. Fecha os defeitos acima. A janela de cache, sem consulta ao banco em acerto, é aceita pelo PO (seção 6.4).
- **Etapa 2 (L2, decidida):** cache distribuído L2 (Redis TCP com TLS, em serviço gerenciado) sobre o L1 em memória. O PO decidiu fazer o L2 (D10). Ele fica ligado por padrão, mesmo com 1 instância, para estar pronto quando as réplicas aumentarem, manual ou automaticamente. Começa logo depois da etapa 1. Todo conteúdo é comprimido e cifrado antes de gravar no L1 e no L2 (RN-22, RN-25).
- **Desligar o cache, sem código:** `ChecklistSharing__Cache__Enabled=false` (CRC-F0, opcional). A leitura passa a ir sempre ao banco e não há janela de revogação. O custo é uma consulta a mais por leitura.

**Tempo dos níveis (correção do PO):** o tempo do L1 e o do L2 vêm só do `appsettings.json`, iguais para todos os links. A validade do link não entra no cálculo de tempo de nenhum dos dois níveis. O cache não confere se o link venceu, foi revogado ou excluído (RN-05).

### O que muda da 0.4 para a 0.6

| Tema | Na 0.4 | Na 0.6 | Por quê |
|---|---|---|---|
| Decisão do L2 | Condicional a D10 e a uma medição ainda não feita | D10 decidida: o L2 será feito, sem condição de medição, ligado por padrão (D1) | Decisão do PO em 25/12/2026. Precisa estar pronto antes de escalar |
| Seção 3 | Pergunta sobre o L2 agora, com comparação de opções | "Por que dois níveis": papel de cada nível e o que o cache não faz | A pergunta já foi decidida. Sobra o desenho |
| Tempo do L1 | 300 s, com ajuste pela validade do link | 300 s, só da configuração, igual para todos os links (RN-06) | Correção do PO: o tempo do cache não segue a validade do link. Evita custo de infraestrutura |
| Tempo no L2 | 60 min, fixo (D2) | 3600 s, só da configuração, igual para todos os links (RN-15) | D2 confirmada pelo PO |
| Validade do link | Checagem de `ExpiresAtUtc` no acerto; link vencido nunca servido | Sem checagem no acerto. Link vencido pode abrir até a entrada sair do cache. Aceito pelo PO (RN-05, seção 6.4) | Decisão do PO em 25/12/2026. Na consulta seguinte, sem entrada, o banco responde 404 |
| Página | "Expira em" ausente | `ExpiresAtUtc` guardado para mostrar o mesmo valor do banco (RN-07) | Corrige o aviso "Expira em" sem conferir validade no cache |
| Proteção | Só o L2 é comprimido e cifrado (D9) | L1 e L2 recebem o mesmo conteúdo protegido, antes de gravar (RN-22, RN-25) | Pedido do PO. O provedor Memory ignora compressão e cifra, então a proteção fica no serviço, antes do provedor |
| Acerto no L1 | Checagem no banco a cada acerto (D11) | Responde direto, sem consultar o banco (D11) | Decisão do PO em 25/12/2026. Outra réplica pode abrir um link revogado por até 5 min (seção 6.4) |
| Acerto no L2 | Checagem no banco a cada acerto | Responde sem consultar o banco e promove ao L1 (RN-14, RN-26) | Decisão do PO em 25/12/2026: menos complexidade. Pior caso de cerca de 65 min (seção 6.4) |
| Promoção L2 para L1 | Não existe | Existe, em todo acerto do L2 (RN-26) | O acesso seguinte responde do L1, sem o L2 nem o banco |
| Serviço do L2 | A definir (D13) | Upstash, por TCP com TLS. Região `brazilsouth` registrada e Política atualizada | Decisão do PO em 25/12/2026 |
| Log do cache | Só do L2 (RN-23) | Information e Error em todo o processo, nas duas etapas (RN-27) | Rastreabilidade, pedido do PO |
| Chave do cache | Prefixo `kcm`; token em hash SHA-256; versão no nome (RN-18) | Versão v3 com hash, igual nos dois níveis. Chave exclusiva de cifra (RN-22) | Cifra com chave própria, sem fallback para `SecuritySettings` |
| Escala | Não citada | CRC-35: antes de escalar, conferir o estado em memória da API e o template de réplicas | Aumentar réplicas não é só ligar o L2. O template fixa 1 réplica |
| Configuração | `MultiTierCache` sem leitor; remover até a etapa 2 (D14) | Seção fica e é substituída na CRC-L2 (D14 resolvida por D10) | A seção será lida pelo L2; a versão corrigida vem na CRC-L2 |

---

## 2. Estado atual do código

Fatos lidos no código em 25/12/2026. Caminhos são relativos à raiz do repositório.

| Peça | O que o código faz hoje | Fonte |
|---|---|---|
| Leitura pública | Consulta o cache. Se faltar, consulta o banco pelo token, com filtro de link ativo, não revogado, não vencido, checklist ativo e completo. Depois grava no cache | `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1361-1362`; `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:111-121` |
| Resposta 404 | Link inexistente, vencido, revogado, incompleto ou excluído recebe a mesma resposta | `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1376-1384` |
| Cache em memória | `ECacheProvider.Memory` via `ICacheService`. Chave `checklist:share:{token}` no formato N, com o token em claro. TTL de 5 min | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:16`, `:98` |
| Desligado | `TryGetAsync` e `SetAsync` não fazem nada quando o cache está desligado | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:42`, `:63` |
| Opções | `ExpirationMinutes = 5`. `IsEffective` exige `Enabled` e TTL maior que zero. Seção `ChecklistSharing:Cache` | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/ChecklistSharingCacheOptions.cs:11`, `:14`, `:20-23` |
| Registro de DI | Liga o SDK de cache e as opções `ChecklistSharing:Cache`. Nenhum código lê a seção `MultiTierCache` | `backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs:79-82` |
| Entrada | Não tem `ExpiresAtUtc`. `AllowPartnerExport` vale `true` quando a entrada não traz o campo | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheEntry.cs:77` |
| Reconstrução no acerto | Monta o registro sem `ExpiresAtUtc`. A resposta passa o campo, que vem nulo | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:166-181`; `UserKinkChecklistService.cs:1425` |
| Invalidação desligada | `InvalidateAsync` sai cedo quando o cache está desligado. Por isso a invalidação depende da flag de leitura | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:89` |
| Token da requisição | `InvalidateAsync` lança se o token estiver cancelado. Só o PUT usa `CancellationToken.None` | `SharedChecklistCacheService.cs:87`; `UserKinkChecklistService.cs:578` |
| Escritas com invalidação | PUT, regeneração, reaproveitamento, substituição, opções, revogação, remoção do checklist e recomeço com substituição. Lista completa na seção 4 | Seção 4 |
| Escritas sem invalidação | PATCH (`UserKinkChecklistService.cs:1277-1278`); POST que muda status ou conclusão (`:876-878`); troca de login (`backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:457-463`) | Seção 4 |
| Tokens na remoção | Revogação em lote devolve todos os tokens (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:152-155`). Remoção do checklist devolve só um (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistRepository.cs:130-136`), e os demais links saem em cascata sem invalidar | Seção 4 |
| Exclusão de conta | Apaga o usuário e depois invalida os tokens. Uma exceção interrompe o laço e devolve erro com a conta já apagada | `backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs:201-205` |
| Índice do token | Índice único em `ShareToken` | `backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs:38-39` |
| Concorrência | Checklist tem token de concorrência. O link não tem | `backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs:31`; `UserKinkChecklistShareConfiguration.cs` sem `IsConcurrencyToken` |
| Nome do dono | Sem nome de exibição no snapshot, busca o perfil a cada GET, inclusive no acerto de cache | `UserKinkChecklistService.cs:1407-1415`, `:1514-1516` |
| Limite de links | Plano gratuito: 1 link ativo | `backend/Core/KinkConsentManager.Core/Service/Services/ChecklistSharePlanLimitService.cs:26-33` |
| Limite de taxa | Política `SharedPublic`: 30 requisições por 60 s | `backend/APIs/KinkConsentManager.API/appsettings.json:110-113` |
| Configuração do SDK | `CacheConfig` com `Provider: Memory` e `FallbackToMemoryOnConnectionFailure: true`. Essa opção não tem efeito (seção 6.3) | `backend/APIs/KinkConsentManager.API/appsettings.json:206-232` (flag em `:209`); fonte do SDK, `Domain/DTOs/Common/CacheConfigurationDto.cs:23` |
| Seção `MultiTierCache` | Presente com `Enabled: true`, sem nenhum leitor. Fica até a CRC-L2, que a substitui (D14) | `backend/APIs/KinkConsentManager.API/appsettings.json:245-270` |
| Página pública | Sem `expiresAtUtc`, o texto "Expira em" não aparece | `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.ts:185-189` |
| Redação de log | Cobre a propriedade `ShareToken` e o caminho `/shared-checklists/`. Não cobre a chave do cache | `backend/Core/KinkConsentManager.Core/Infrastructure/Logging/KcmLogRedaction.cs:12-35` |

### Correções ao texto da 0.2

| Afirmação da 0.2 | Situação real | Fonte |
|---|---|---|
| Apagar o token anterior antes de gravar o novo (RN-01, RN-02) | Errado. O código grava no banco e só depois invalida. Essa ordem deve ser mantida | `UserKinkChecklistService.cs:1037-1041`, `:1125-1130` |
| Checklist vazio ou incompleto revoga o link | Só o vazio revoga. O incompleto mantém o link, que responde 404 | `UserKinkChecklistService.cs:559-565`; `UserKinkChecklistShareRepository.cs:120` |
| PATCH com validade já passada | Não acontece: o validador exige data futura | `backend/Core/KinkConsentManager.Core/Domain/Validators/Checklists/UpdateChecklistShareMetadataRequestValidator.cs:86` |
| Falha no L2 nunca falha a operação | Incompatível com revogação e exclusão de conta. Ver RN-14 e RN-20 | Seção 5 |
| Entrada antiga sem `ExpiresAtUtc` continua sendo lida | Deve ser descartada e relida (RN-08) | `docs/Features/ProtecaoAvancadaE2EE/PLANO_IMPLEMENTACAO_BACKEND.md:290` |
| Gravar com `SetAsync` e `Shares` preenchido basta | Nos fluxos de escrita o `UserKink` não vem carregado. Sairia o id do dono vazio e o login nulo | `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistRepository.cs:37-39` |
| O SDK faz fallback para memória | A opção não tem efeito. Com o L2 fora, a operação lança exceção | `CacheConfigurationDto.cs:23` (fonte do SDK) |
| Sem endpoint ou token, o cache cai para o banco sem erro | Falso. O REST lança `InvalidOperationException`; o Redis sem connection string lança `ArgumentException` | Fonte do SDK: `Infrastructure/Caching/Providers/CustomDistributed/CustomDistributedRestCacheProvider.cs:36-46` e `CustomDistributedTcpCacheProvider.cs:54-57` |
| `CacheConfig__Enabled` liga o cache | O serviço de cache do SDK não lê essa flag | Fonte do SDK: `Service/Caching/CacheService.cs` |
| `InstanceName` é o prefixo do Redis | O Redis usa `CacheConfig:KeyPrefix`, não `InstanceName` | Fonte do SDK: `Infrastructure/Caching/Providers/Redis/RedisCacheProvider.cs:86,127,218` |
| Prefixo `kcm:share:` | O SDK acrescenta `:` ao prefixo. Usar `kcm` | Fonte do SDK: `Infrastructure/Caching/Common/CacheProviderHelper.cs:34-38` |
| L1 comprimido e cifrado para economizar RAM | O provedor Memory ignora essas opções. A proteção fica no serviço, antes do provedor (seção 6.2) | Fonte do SDK: `Infrastructure/Caching/Providers/MemoryCacheProvider.cs:67-77` |
| Produção em Container Apps | Produção é App Service. O pipeline publica em Web App | `frontend/src/environments/environment.prod.ts:29`; `.github/workflows/kinkconsentmanager-ci-cd.yml:521` |
| Versão 0.1 no cabeçalho e 0.2 no histórico | Corrigido na 0.3 | Revisão da 0.3 |

---

## 3. Por que dois níveis

O banco é a fonte da verdade. O cache só existe para responder mais rápido e com menos consultas.

- **L1 (memória do processo).** É o acesso quente: responde os acessos seguidos ao mesmo link sem sair do processo. Vale no máximo 5 minutos (D3), para não pesar na memória do servidor. Cada réplica tem o seu.
- **L2 (Redis, serviço gerenciado).** É compartilhado entre as réplicas e sobrevive a reinício e a deploy. Guarda cada link por 60 minutos (D2). Com ele, cada link acessado gera no máximo uma leitura completa do banco por hora, somando todas as réplicas (sem contar invalidações). Os acertos do L2 respondem sem consultar o banco (RN-14).
- **Com 1 réplica.** Os dois níveis ficam ao alcance do mesmo processo; o L2 fica num serviço externo. A remoção ao revogar ou excluir vale na hora na réplica que atendeu, salvo leitura em andamento (RN-03, RN-09). O L2 ainda ajuda no reinício e no deploy.
- **Ao escalar.** Cada réplica tem o seu L1, e o L2 é o mesmo para todas. A remoção feita numa réplica sai do L2 e do L1 dela. As outras réplicas podem manter o L1 por até 5 minutos (RN-09, seção 6.4).
- **O que o cache não faz.** Não é fonte da verdade (RN-01). Não recebe escrita: quem muda o link grava no banco e só depois remove as entradas (RN-03). Não confere validade nem revogação em acerto: o que está no cache vale até sair (RN-05, RN-14, seção 6.4). Não guarda conteúdo em claro: tudo sai protegido (RN-22).

---

## 4. Fluxos que afetam o link

"Invalidar" significa: depois do commit, com `CancellationToken.None` e falha isolada por token (RN-03 e RN-04). Os caminhos de código são os de `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs`, salvo quando o arquivo é outro.

Legenda da coluna "Onda": **CRC-F1** a **CRC-F3** são ondas da etapa 1; **CRC-L1** a **CRC-L3** são ondas da etapa 2. As ondas estão na seção 9.

| # | Fluxo | Hoje | Ação recomendada | Corrida ou risco | Regra | Onda |
|---|---|---|---|---|---|---|
| 1 | GET público (`:1347-1445`) | Lê o cache; se faltar, banco e gravação | Sem conferência de validade no acerto (RN-05). TTL só da configuração (RN-06). É o único ponto que grava | GET lê o dado antigo, a escrita grava e invalida, e o GET faz `Set`: dado antigo por um TTL inteiro (`:1361-1372`) | RN-02, RN-05, RN-06 | CRC-F1 |
| 2 | POST, link novo (`:1149-1174`) | Nada | Nada. O GET reconstrói a entrada | Nenhuma: não há entrada anterior | RN-02 | — |
| 3 | POST, reaproveita a linha no plano gratuito (`:1109-1138`) | Invalida o token anterior depois da gravação (`:1125-1130`) | Manter. Usar o token que foi trocado | Falha na invalidação deixa o token antigo no cache até o TTL | RN-03, RN-04 | CRC-F2 |
| 4 | POST, substituição (`:1141-1147`) | Invalida depois | Manter. Na leitura atual, o fluxo 3 costuma retornar antes; confirmar | Mesma do fluxo 3 | RN-03 | CRC-F2 |
| 5 | POST `regenerate` (`:1008-1048`) | Invalida o token anterior depois (`:1040`) | Manter | Entre o commit e a invalidação, o cache ainda serve o token trocado | RN-03 | CRC-F2 |
| 6 | POST, opções de inclusão ou exportação (`:926-978`) | Invalida depois | Manter | Mesma janela do fluxo 5 | RN-03, RN-05 | CRC-F2 |
| 7 | POST sem mudança (`:936-943`) | Nada | Nada | Nenhuma | — | — |
| 8 | POST que muda `Status`, `CompletedAtUtc` ou `UpdatedAt` (`:852-880`) | **Não invalida** | Invalidar o link ativo ao gravar | Link que deixou de ser completo continua servido até o TTL | RN-03 | CRC-F2 |
| 9 | PATCH de validade e rótulo (`:1220-1305`; grava em `:1277-1278`) | **Não invalida** | Invalidar depois de gravar. Gravar `ExpiresAtUtc` na entrada para a página mostrar "Expira em" (RN-07) | Sem invalidar, a validade antiga fica no cache até o tempo da configuração. Corrida com regeneração (seção 4, corridas) | RN-03, RN-06, RN-07 | CRC-F1 |
| 10 | PUT do checklist (`:474-582`; invalida em `:576-579`) | Invalida com `CancellationToken.None` | Manter a invalidação. Não usar `Set` | Dois PUTs com `Set` fora de ordem deixam a versão antiga (evitado) | RN-02, RN-03 | CRC-F2 |
| 11 | PUT que esvazia o checklist e revoga (`:559-565`) | Invalida | Manter | Só o vazio revoga; o incompleto mantém o link e responde 404 | RN-11 | CRC-F2 |
| 12 | PUT do primeiro checklist (`:438-469`) | Nada | Nada | Nenhuma: não há link | — | — |
| 13 | DELETE do link (`:1308-1344`) | Invalida só se o link não estiver vencido | Invalidar também o link vencido. Hoje o DELETE de link vencido responde sucesso e deixa a linha no banco (seção 11) | Link vencido ainda no cache após a remoção | RN-03, RN-12 | CRC-F2 |
| 14 | DELETE do checklist atual (`:706-727`; token devolvido em `:726`) | Invalida um token. A cascata apaga os demais sem invalidar | Invalidar todos os tokens afetados. O repositório devolve só um (`UserKinkChecklistRepository.cs:130-136`) | Links apagados em cascata continuam no cache até o TTL | RN-03, RN-04 | CRC-F2 |
| 15 | Recomeço com substituição (`:690-699`) | Invalida todos | Manter | Mesma janela do fluxo 5 | RN-03 | CRC-F2 |
| 16 | Recomeço sem substituição (`:701-704`) | Nada | Nada: o link segue no checklist anterior | Nenhuma | — | — |
| 17 | Exclusão de conta (`backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs:201-205`) | Invalida todos, depois de apagar | Isolar a falha por token. Usar `CancellationToken.None` | Uma exceção interrompe o laço e deixa tokens sem invalidar. Erro com a conta já apagada | RN-12 | CRC-F2 |
| 18 | GET do dono com gravação (`:1632-1690`; invalida em `:1684-1690`) | Invalida | Manter. Só regrava com `ChecklistFormat:PersistOnRead` ligado (`appsettings.json:230`, hoje `false`) | Mesma janela do fluxo 5 | RN-03 | CRC-F2 |
| 19 | Job de formato das respostas (`backend/Core/KinkConsentManager.Core/Infrastructure/Jobs/ChecklistAnswersFormatBackfillJob.cs:335-341`) | Invalida | Manter. Isolar a falha | Falha no job pode deixar o formato antigo no cache | RN-03, RN-04 | CRC-F2 |
| 20 | Troca de login (`backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:457-463`) | **Não invalida** | Invalidar o link ativo (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:64`) | O login antigo aparece no link até o TTL. Dado pessoal | RN-03, D15 | CRC-F2 |
| 21 | Perfil: nome de exibição (`UserKinkChecklistService.cs:1407-1415`) | Lido do banco a cada GET | Nada | Nenhuma: não entra no cache | — | — |
| 22 | Perfil: interesses e padrão de inclusão (`:1447-1469`) | O snapshot fica congelado no link. O padrão vale só em POST futuro | Nada | Nenhuma: alterações de perfil não tocam em links existentes | — | — |
| 23 | Troca de catálogo (`:1697-1700`) | A projeção é feita na leitura. O deploy reinicia a memória | Nos dois níveis, a chave tem versão (RN-18) | Sem versão de chave, o L2 serve formato antigo após o deploy | RN-16, RN-18 | CRC-L1 |
| 24 | Rotação ou retirada de chave KEK | A entrada guarda `KekVersion` (`SharedChecklistCacheEntry.cs:35`) | Antes de retirar a KEK antiga, expirar ou limpar o L1 e o L2 | Entrada com KEK antiga não decifra. Tratar como falta de cache (RN-25) | RN-22, RN-25 | CRC-L2 |
| 25 | Futuras rotas E2EE (criar, republicar) | Não existem | Invalidar depois do commit | Ver seção 10 | RN-03 | Só no plano E2EE |

### Corridas

| Corrida | Efeito | Proteção |
|---|---|---|
| Apagar antes de gravar | GET regrava o dado antigo | Gravar no banco e só depois invalidar |
| GET lê o dado antigo; a escrita grava e invalida; o GET faz `Set` | Dado antigo por um TTL inteiro. Existe hoje (`UserKinkChecklistService.cs:1361-1372`) | Aceito e documentado (seção 6.4): até 5 min na etapa 1; cerca de 65 min na etapa 2. Acerto de cache não consulta o banco (D11) |
| Dois PUTs com `Set` fora de ordem | Versão antiga prevalece | Escrita nunca faz `Set` |
| Promoção L2 para L1 depois de invalidação | Remoção no commit, e uma leitura em andamento ou a promoção regravam a entrada depois dela. L1 e L2 voltam a servir o dado antigo | Aceito pelo PO (RN-26, seção 6.4). Janela: até 5 min no L1 e até 60 min no L2 (cerca de 65 min). Sem nova complexidade |
| Invalidar antes e depois (dupla invalidação) | Não resolve a leitura lenta | Não adotar |
| PATCH e regeneração ao mesmo tempo | Possível regravação do token antigo: o `UpdateAsync` do repositório chama `_dbSet.Update`, que marca todas as colunas | Etapa 1, CRC-F3: reproduzir antes de corrigir. Não há token de concorrência no link (seção 2) |

**Ordem correta:** gravar no banco, confirmar, invalidar todos os tokens afetados com `CancellationToken.None` e falha isolada.

---

## 5. Regras de negócio

Etapa 1 vale já. Etapa 2 vale com o L2 decidido (D10). Cada regra tem um jeito de verificar.

| # | Etapa | Regra | Como verificar |
|---|---|---|---|
| RN-01 | 1 | O PostgreSQL é a única fonte de verdade. Sem entrada válida no cache, a resposta vem do banco | Sem entrada, o GET consulta o banco e monta a resposta (CA-01) |
| RN-02 | 1 | Só a leitura pública grava no cache. Escritas apenas invalidam | Nenhum `SetAsync` em fluxo de escrita (CA-10) |
| RN-03 | 1 | Toda operação que muda o que o link mostra invalida os tokens afetados depois do commit, com `CancellationToken.None`. Vale para revogação, exclusão de conta e mudança feita pelo dono (PATCH) | Ordem verificada com `MockSequence` (CA-04); invalidação com token cancelado (CA-05) |
| RN-04 | 1 | Falha de invalidação não desfaz nem falha a operação já confirmada. Não impede a invalidação dos demais tokens. Registra o erro com o prefixo de 8 caracteres do token | Falha no primeiro token não impede o segundo; resposta de sucesso mantida (CA-06) |
| RN-05 | 1 | Link vencido, revogado ou de conta excluída pode continuar abrindo enquanto a entrada estiver no cache. O cache não confere validade, revogação nem exclusão em acerto. Sem entrada, o banco responde 404 e nada é gravado. Comportamento aceito pelo PO em 25/12/2026 (seção 6.4) | Link vencido sem entrada responde 404; com entrada, responde até ela sair (CA-02) |
| RN-06 | 1 | O tempo de cada nível vem só do `appsettings.json` e é igual para todos os links. Não depende da validade do link e não se renova a cada leitura. Na etapa 1, o L1 usa `ChecklistSharing:Cache:ExpirationMinutes` (5 min). A partir da CRC-L1, usa `L1Memory:ExpirationSeconds` (300 s) | Links sem validade, de 2 minutos, de 10 minutos e de 90 dias gravam com o mesmo tempo (CA-03). Mudar a configuração muda o tempo |
| RN-07 | 1 | A resposta por cache traz `expiresAtUtc` e `allowPartnerExport` iguais aos do banco no momento da gravação. A validade não é reconferida no acerto (RN-05) | Ida e volta da entrada compara os campos com a resposta do banco (CA-01) |
| RN-08 | 1 | Entrada de formato desconhecido ou anterior é descartada e relida do banco. `ExpiresAtUtc` nulo, em entrada do formato atual, significa sem validade. A versão do formato fica no nome da chave (D6) | Entrada gravada na chave anterior é ignorada (CA-12) |
| RN-09 | 1 e 2 | Com 1 réplica, a remoção ao revogar ou excluir vale na hora na réplica que atendeu, salvo leitura em andamento. Com várias réplicas, as outras podem abrir o link pelo L1 delas por até 5 min (D12). Se a remoção no L2 falhar, a janela sobe para cerca de 65 min (seção 6.4) | Roteiro manual: revogar e abrir de novo; deve dar 404 na réplica que atendeu (seção 9, nota) |
| RN-10 | 1 | Falha de leitura ou escrita no cache nunca derruba a leitura pública nem a escrita do dono | Cache que lança exceção: GET responde pelo banco e a escrita conclui (CA-21) |
| RN-11 | 1 | Quando a resposta vem do banco, vencido, revogado, incompleto, vazio, excluído e inexistente respondem o mesmo 404 e a mesma mensagem. Uma entrada no cache não distingue vencido (RN-05) | Teste parametrizado com os seis casos, sem entrada no cache (CA-11) |
| RN-12 | 1 | Exclusão de conta invalida todos os tokens do usuário, inclusive os de links vencidos | Exclusão com dois tokens, um vencido: os dois são invalidados (CA-06, CA-09) |
| RN-13 | 1 | Log e telemetria não registram token completo, conteúdo, login, chave nem credencial | Revisão do código e teste de log em falha (CA-16) |
| RN-14 | 2 | Acerto no L1 ou no L2 responde sem consultar o banco. Não há confirmação de validade, de datas de atualização nem de revogação em acerto (D11, decidida pelo PO). Sem entrada, só o banco decide, e nada é gravado quando ele não retorna o link | Remoção que falha no L2: a operação do dono conclui, há log de erro e a entrada some no fim do tempo (CA-13). Link revogado sem entrada: banco não retorna, 404, nada gravado (CA-14) |
| RN-15 | 2 | O tempo no L2 segue a RN-06: vem só de `ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds`, com 3600 s por padrão e valor maior que zero | Mesma verificação da RN-06 (CA-03) |
| RN-16 | 2 | A chave do L2 carrega a versão do formato. Entrada de link E2EE não contém texto claro | Chave com versão (CA-12); ver seção 10 |
| RN-17 | 2 | O L2 liga por padrão. Sem conexão válida: aviso no log na subida, e a API segue com L1 e banco. Sem chave de cifra válida (32 bytes em Base64): nenhum dos dois níveis grava, e nunca se usa a chave de `SecuritySettings`. Vale em todos os ambientes, inclusive local | Conexão ausente: API sobe com aviso (CA-15). Chave ausente ou inválida: nada grava e a API sobe (CA-15) |
| RN-18 | 2 | A chave do cache não contém o token em claro: usa hash SHA-256 e a versão do formato | Chave não contém o token; log em falha não contém o token (CA-16) |
| RN-19 | 2 | Timeout e circuit breaker no L2. Cancelamento do cliente e erro de decifragem não contam como falha do circuito | Três timeouts abrem o circuito; cancelamento e erro de decifragem não abrem (CA-17) |
| RN-20 | 2 | A remoção sempre tenta o L2, mesmo com o circuito aberto, com nova tentativa. A invalidação não depende do token da requisição. Com o L2 ou o cache desligado por configuração, a remoção não chega ao L2; por isso o religar exige novo prefixo ou limpeza. Falha de remoção vira log de erro (RN-27) | Remoção tentada com circuito aberto; com cache desligado, só no L1 (CA-18) |
| RN-21 | 2 | Religar o L2 depois de desligado exige nova versão de prefixo ou limpeza. Revogações feitas enquanto desligado não chegaram ao L2 | Prefixo antigo é ignorado (CA-12). Roteiro manual de religar (seção 9) |
| RN-22 | 2 | Todo conteúdo é comprimido e cifrado antes de ir ao L1 e ao L2, com chave exclusiva. TLS obrigatório no L2. Nada de segredo no JSON versionado | Valor ilegível no L1 e no L2 é falta de cache (CA-19). Mesmo conteúdo nos dois níveis, cifrado uma vez (CA-22) |
| RN-23 | 2 | Log do L2 registra camada, operação, resultado e tipo da exceção. Nunca a mensagem nem o objeto da exceção | Falha simulada: log sem mensagem nem token (CA-16) |
| RN-24 | 2 | L2 externo só entra em produção depois de a região ser definida e a Política de Privacidade estar atualizada nos 3 idiomas. A connection string de produção só entra depois disso | Gate de publicação, verificado na revisão dos documentos (CRC-L3). Sem teste de código |
| RN-25 | 2 | Proteção única: o serviço monta a entrada, serializa, comprime e cifra uma vez, e o mesmo conteúdo protegido vai aos dois níveis. Conteúdo sem envelope `czm:` ou `gcm:`, ou que não decifra, é falta de cache: a entrada sai do nível e a leitura vai ao banco | Cifra feita uma vez (CA-22). Conteúdo sem envelope ou ilegível é removido (CA-19) |
| RN-26 | 2 | Acerto no L2 é promovido ao L1, com o mesmo conteúdo protegido, sem decifrar e cifrar de novo e sem consultar o banco. Acerto no L1 responde direto | Acesso seguinte ao promovido responde pelo L1, sem consultar o L2 nem o banco (CA-23) |
| RN-27 | 1 e 2 | Log do cache. **Information:** acerto no L1 e no L2, falta de cache, gravação, promoção, remoção por nível, circuito fechado de novo e níveis ligados na subida. **Error:** falha ou timeout de leitura, gravação ou remoção, conteúdo ilegível, circuito aberto e chave de cifra ausente ou inválida. Falha não derruba a operação (RN-10). Cancelamento pelo cliente não é erro, e circuito aberto não gera Error por acesso. Sem connection string, Warning na subida. Campos: operação, nível (L1 ou L2), resultado, duração em ms, identificador (8 primeiros caracteres do SHA-256 do token), tipo da exceção, motivo da remoção e CorrelationId (disponível via `Enrich.FromLogContext()` em `Program.cs:126`). **Regra do PO (`25/12/2026`):** não alterar a configuração do `Serilog` nos `appsettings*.json`. Nunca token, chave, conteúdo, login, connection string, chave de cifra ou mensagem da exceção | Eventos e campos em teste (CA-25). Nível mínimo do Serilog: `Default` Information (`backend/APIs/KinkConsentManager.API/appsettings.json`), então os eventos passam |

---

## 6. Desenho do cache em 2 níveis

### 6.1 Etapa 1: cache em memória corrigido

Sem L2, sem rede, sem circuit breaker. Sem compressão nem cifra nesta etapa: o conteúdo fica em memória como hoje. A proteção entra na etapa 2 (CRC-L1). Sem migration e sem frontend.

- **Leitura:** entrada presente responde, sem conferir validade (RN-05). Ausente: consulta o banco, que responde 404 para link vencido.
- **TTL:** `ChecklistSharing:Cache:ExpirationMinutes` (5 min), só da configuração e igual para todos os links (RN-06).
- **Escrita:** nenhuma gravação. Só invalidação depois do commit (RN-02, RN-03).
- **Remoção:** mesma invalidação, com `CancellationToken.None` e falha isolada (RN-04).
- **Entrada:** ganha `ExpiresAtUtc`, só para a página mostrar "Expira em" (RN-07 e D6).
- **Chave:** passa a `checklist:share:v2:{token}`. A versão no nome descarta as entradas antigas (RN-08). O token fica em claro só na memória do processo. Não sai em log (RN-13).
- **Interruptor:** `ChecklistSharing:Cache` (`Enabled`), com o TTL do L1 (D7).
- **Log:** eventos da RN-27 para acerto, falta, gravação, remoção e falha. Sem token nem conteúdo.

```mermaid
flowchart LR
  REQ["GET /api/v1/shared-checklists/{token}"] --> HIT{"Entrada em memória?"}
  HIT -->|"Sim (formato atual)"| OK["Responde a entrada, sem conferir validade (RN-05)"]
  HIT -->|"Não"| DB["Banco: link ativo, não vencido, checklist completo"]
  DB -->|"Encontrado"| SET["Grava em memória com o TTL da configuração (5 min)"]
  SET --> OK
  DB -->|"Inexistente, vencido ou incompleto"| NF["404 padrão"]
  WRITE["Escrita do dono: PUT, PATCH, POST ou DELETE"] --> COMMIT["Grava no banco"]
  COMMIT --> INV["Invalida os tokens afetados, depois do commit, com CancellationToken.None"]
```

### 6.2 Etapa 2: L1 protegido e L2 distribuído

Entra logo depois da etapa 1, em três ondas: CRC-L1 (proteção e chave), CRC-L2 (Redis e promoção) e CRC-L3 (validação e publicação). O L2 fica ligado por padrão (D1 confirmada).

**Tempo.** L1 e L2 usam tempo fixo da configuração: `L1Memory:ExpirationSeconds` (300 s) e `L2Distributed:ExpirationSeconds` (3600 s). Valem igual para todos os links. A validade do link não entra no cálculo de tempo de nenhum nível (RN-06, RN-15). Mudar a configuração muda o tempo. Validade e revogação não são conferidas em acerto (seção 6.4).

**Proteção única (RN-22, RN-25).** O serviço `SharedChecklistCacheService` monta a entrada, serializa, comprime e cifra uma vez. Grava o mesmo conteúdo protegido no L1 e no L2. Na leitura faz o inverso.

- Usa `ICachePayloadTransformService` do SDK (`Domain/Interfaces/Common/ICachePayloadTransformService.cs`; métodos `Protect` e `Unprotect`, com `CachePayloadTransformOptions`). É público, consta no XML do pacote `20261216.2150.0` e é registrado como singleton por `AddSdkCaching` (`Infrastructure/Caching/DependencyInjection/SdkCachingServiceCollectionExtensions.cs:73-79`). Ordem fixa: comprimir, cifrar, envelope.
- O provedor Memory ignora compressão e cifra (`Infrastructure/Caching/Providers/MemoryCacheProvider.cs:67-77`). Por isso a proteção acontece antes do provedor, nos dois níveis.
- Um só processamento por gravação. A promoção L2 para L1 copia o conteúdo já protegido, sem decifrar e cifrar de novo para gravar.
- Os provedores recebem `Compression = None` e `CryptographyType = None` explícitos. Assim o Redis não cifra de novo: o provedor aplica a transformação quando ela está configurada (`Infrastructure/Caching/Providers/Redis/RedisCacheProvider.cs:148`). `CacheConfig:DefaultEntryOptions` fica sem cifra nem compressão.
- O valor guardado é um objeto pequeno, por exemplo `ProtectedCacheEntry(byte[] Payload)`. O serializador do SDK (System.Text.Json) grava `byte[]` como Base64 em JSON, cerca de 33% a mais. Aceito pela simplicidade; medir.
- Compressão só acima de `MinBytesToCompress` (1024 bytes) e só se reduzir o tamanho (`Infrastructure/Caching/Common/CachePayloadTransformService.cs`, método `Protect`, `:55`). A cifra é sempre aplicada. Os campos já cifrados (KCM1) comprimem pouco: a economia de memória precisa ser medida, não prometida.
- O serviço só aceita os prefixos `czm:` (Zstd e AES-GCM) e `gcm:` (AES-GCM sem compressão). O SDK aceita texto puro sem envelope (`CachePayloadTransformService.cs:241-242`). Por isso, conteúdo sem prefixo aceito ou erro ao decifrar é falta de cache: a entrada sai do nível e a leitura vai ao banco. Não conta como falha do circuito.
- Chave exclusiva do cache: `ChecklistSharing:MultiTierCache:Protection:CryptographyKey`, 32 bytes em Base64, só em variável de ambiente ou Key Vault. Nunca a KEK nem o segredo do JWT. Nunca cai para a chave de `SecuritySettings`.
- Sem chave válida: L1 e L2 ficam desligados, a API sobe, erro no log, e a leitura vai ao banco. Nunca grava sem cifrar. Vale em todos os ambientes, inclusive local.
- A entrada cifrada no L1 custa CPU a cada acerto (decifrar e descomprimir). Aceito; medir.

**Leitura.**

1. **L1:** acerto que decifra responde, sem ir ao banco. É o acesso quente (D11).
2. **L2:** acerto responde sem ir ao banco e promove ao L1 (RN-26).
3. **Banco:** só em falta de cache. Se encontrar, monta, protege e grava L1 e L2, e responde. Se não encontrar (vencido, revogado, incompleto, excluído ou inexistente), responde 404 e nada é gravado (RN-11, RN-14). Se o banco estiver fora, a falta de cache vira erro.

**Escrita do dono:** banco, commit, depois remove do L1 e do L2. Nunca grava no cache (RN-02, RN-03).

**Promoção L2 para L1 (RN-26):** no acerto do L2, sem consulta ao banco, com o tempo fixo do L1. Copia o conteúdo protegido do L2, sem decifrar nem cifrar de novo.

**D11 (decidida em 25/12/2026):** sem consulta ao banco em acerto de cache, nem no L1 nem no L2. O usuário abre o link enquanto a entrada existir. Na consulta seguinte, sem entrada, o banco não retorna e nada volta ao cache. Vale para link vencido, revogado e de conta excluída. Motivo do PO: não precisa dessa complexidade. A alternativa de confirmar no L1 não é adotada.

**D12 (decidida em 25/12/2026):** na réplica que atendeu, a remoção vale na hora, salvo leitura em andamento. Nas outras, até 5 min pelo L1 delas. Janelas na seção 6.4.

**Sem conexão configurada:** L2 ligado por padrão, mas sem connection string: aviso no log na subida, e a API funciona com L1 e banco. Assim o código pode ser publicado antes de contratar o serviço.

**Tabela de camadas:**

| Camada ou operação | Leitura | Escrita | Remoção | Tempo | Notas |
|---|---|---|---|---|---|
| L1 (memória do processo) | Acerto que decifra responde, sem consulta ao banco (D11) | Só depois do banco, na leitura pública, ou por promoção do L2 (RN-26) | Remove a entrada | `L1Memory:ExpirationSeconds` (300 s), igual para todos os links (RN-06) | Conteúdo protegido, igual ao do L2 (RN-25). Cada acerto custa CPU para decifrar e descomprimir |
| L2 (Redis TCP com TLS) | Timeout de 300 ms, sob circuit breaker. Acerto responde sem consulta ao banco e promove ao L1 | Timeout de 1000 ms, sob circuit breaker. Só depois da leitura do banco | Timeout de 1000 ms. Tenta sempre (RN-20), mesmo com circuito aberto, com uma nova tentativa | `L2Distributed:ExpirationSeconds` (3600 s), igual para todos os links (RN-15) | Conteúdo protegido antes de gravar (RN-22). Serviço gerenciado (D13). Base64 do SDK soma cerca de 33% |
| Banco | Fonte da verdade (RN-01). Consultado só em falta de cache: link ativo, não revogado, não vencido, checklist ativo e completo | Gravado antes de qualquer invalidação | Não é removido aqui | — | Se o banco estiver fora e não houver entrada, a resposta é erro. Com entrada no cache, o acerto responde (RN-14) |
| Circuit breaker (Polly 8.9.1) | Abre após 3 timeouts (`CircuitBreakerFailureThreshold`). Fica aberto 30 s (`CircuitBreakerBreakDurationSeconds`) | Mesma política | Remoção não depende do estado do circuito para tentar | — | Ordem: breaker por fora do timeout. Cancelamento do cliente e erro de decifragem não contam (RN-19) |

**Chave:** `share:v3:` seguido do SHA-256 do token, em hexadecimal minúsculo. A mesma chave nos dois níveis. Com `CacheConfig:KeyPrefix = kcm`, a chave final no Redis fica `kcm:share:v3:{hash}`. Subir a versão descarta o formato anterior. Religar exige nova versão (RN-21).

**Escolha de transporte:** Redis por TCP com TLS (`rediss://`), no Upstash (D13). Não usar a API REST do Upstash. O REST lança exceção sem endpoint ou token (fonte do SDK, `CustomDistributedRestCacheProvider.cs:36-46`) e, segundo a fonte do SDK, manda chave e valor no caminho da URL (`CustomDistributedRestCacheProvider.cs:82-87`, não reverificado). Não usar `ApplyRuntimeDefaults`, que altera um singleton do SDK e sobrescreve seis campos a cada chamada.

**Configuração:** a seção `ChecklistSharing:MultiTierCache` do `appsettings.json` existe hoje sem leitor (D14). Ela fica e é substituída pela versão corrigida na CRC-L2. Segredos ficam em variável de ambiente ou Key Vault, nunca versionados: `ChecklistSharing__MultiTierCache__Protection__CryptographyKey` (chave de cifra) e `CacheConfig__ProviderOptions__Redis__ConnectionString` (conexão). Para desligar o L2 sem código: `ChecklistSharing__MultiTierCache__L2Distributed__Enabled=false`. JSON completo no [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md).

**Remoção com falha:** se a remoção no L2 falhar, a entrada fica no L2 até o fim do tempo fixo (até 60 min) e é servida sem consulta ao banco. Um log de erro registra a falha (RN-27). Somado aos até 5 min do L1 após a promoção, o link pode abrir por cerca de 65 min (seção 6.4). O tempo fixo define quando a entrada some do Redis (D2).

**Tarefa abandonada:** quando o timeout dispara, a tarefa pode continuar e gravar depois de uma remoção. Essa entrada fica no L2 até o fim do tempo fixo e é servida sem consulta ao banco (RN-15, seção 6.4). Uma regravação tardia no L1 fica até 5 min (RN-09).

**Por que 60 minutos:** as orientações da Microsoft e da AWS não fixam um número. Elas pedem que o tempo siga o padrão de acesso e a defasagem aceitável ([Microsoft, Cache-Aside](https://learn.microsoft.com/azure/architecture/patterns/cache-aside); [AWS, Cache Validity](https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/cache-validity.html)). No L2, a defasagem é o tempo fixo: uma remoção que não chega ao L2 fica visível até o fim dele. O tempo pesa no custo e no aproveitamento. Uma hora cobre as aberturas próximas do mesmo link sem guardar por dias links pouco acessados. Para rever o valor, medir a taxa de acerto e a memória do Redis: aumentar se houver muitas faltas por expiração e memória livre; reduzir se a memória ficar perto do limite do plano.

**Log:** eventos da RN-27 em todas as operações do cache: acerto, falta, gravação, promoção, remoção, circuito e subida. Nunca a mensagem da exceção (RN-23). Nível mínimo: `Default` Information, sem bloqueio para o namespace do cache (`backend/APIs/KinkConsentManager.API/appsettings.json:306`).

```mermaid
flowchart TD
  REQ["GET /api/v1/shared-checklists/{token}"] --> L1{"L1 (memória) tem entrada que decifra?"}
  L1 -->|"Sim"| OK["Responde sem consulta ao banco (D11)"]
  L1 -->|"Não"| L2{"L2 (Redis): leitura com timeout de 300 ms e circuit breaker"}
  L2 -->|"Acerto que decifra"| PROM["Promove ao L1 com o tempo fixo (300 s)"]
  PROM --> OK
  L2 -->|"Miss, falha, circuito aberto ou valor ilegível"| DB["Banco: consulta pelo token"]
  DB -->|"Encontrado"| FILL["Grava L1 (300 s) e L2 (3600 s) com o mesmo conteúdo protegido"]
  FILL --> OK
  DB -->|"Não encontrado: vencido, revogado, incompleto ou excluído"| NF["404 padrão. Nada é gravado"]
  DB -->|"Banco indisponível"| FAIL["Erro, sem entrada no cache"]
  WRITE["Escrita do dono, revogação ou exclusão"] --> COMMIT["Grava no banco"]
  COMMIT --> INV["Remove L1 e L2 dos tokens afetados. Remoção no L2 tenta sempre (RN-20)"]
```

**Dependência da etapa 1:** o acerto não compara datas de atualização, então a remoção depois do commit é o que faz a mudança valer logo no caso normal. Hoje nem todas as escritas removem: faltam o PATCH, o POST que muda o status, a troca de login, o DELETE de link vencido e a exclusão em cascata (seção 4). A etapa 1 fecha essas faltas (CRC-08 a CRC-11) e precisa estar pronta antes do L2.

### 6.3 Fatos do SDK que derrubam suposições da 0.2

"Conferido: sim" quer dizer que a linha foi lida na fonte do SDK nesta revisão. "Não" quer dizer que vem de leitura anterior e ainda não foi reverificada.

| Suposição da 0.2 | Fato no SDK | Consequência | Conferido |
|---|---|---|---|
| Memory guarda o dado comprimido e cifrado (D9 no L1) | `MemoryCacheProvider.SetAsync` serializa e guarda o payload. Não aplica compressão nem cifra (`Infrastructure/Caching/Providers/MemoryCacheProvider.cs:67-77`) | Sem transformação no provedor. A proteção é feita pelo serviço, antes de chamar o provedor. D9 vale para L1 e L2 | Sim |
| Fallback para memória se o L2 cair (`FallbackToMemoryOnConnectionFailure`) | A propriedade existe (`Domain/DTOs/Common/CacheConfigurationDto.cs:23`), sem consumidor | Com L2 fora, a operação lança exceção. Não há gravação silenciosa em memória | Sim |
| Sem endpoint ou token, o cache cai para o banco sem erro | REST lança `InvalidOperationException` (`CustomDistributedRestCacheProvider.cs:36-46`). Redis sem connection string lança `ArgumentException` (`CustomDistributedTcpCacheProvider.cs:54-57`) | Se o provedor for resolvido no construtor, a leitura pública falha. Validar a configuração antes e não chamar o L2 (RN-17) | Sim |
| Prefixo `kcm:share:` na configuração | `NormalizeKey` acrescenta `:` ao prefixo (`Infrastructure/Caching/Common/CacheProviderHelper.cs:34-38`) | Usar `kcm`. Chave final `kcm:share:v3:...` | Sim |
| `InstanceName` é o prefixo do Redis | Existe (`Domain/DTOs/Common/CacheProviderOptions.cs:47`). O Redis usa `KeyPrefix` (`Infrastructure/Caching/Providers/Redis/RedisCacheProvider.cs:86,127,218`) | Não usar `InstanceName` | Sim (existência e uso do `KeyPrefix`) |
| `CacheConfig__Enabled` liga o stack | O serviço de cache do SDK não lê essa flag (`Service/Caching/CacheService.cs`) | Não usar essa variável como interruptor | Sim |
| Leitura usa a chave da entrada, como a escrita | A leitura usa a chave de configuração ou de runtime (`CustomDistributedCacheProvider.cs:213-214`, `RedisCacheProvider.cs:103-107`). A compressão é detectada no cabeçalho do payload | Chave e cifra têm de estar na configuração do SDK, não na entrada | Não |
| `ApplyRuntimeDefaults` resolve o L2 | Só existe no provedor CustomDistributed. Altera singleton e sobrescreve seis campos a cada chamada (`CustomDistributedCacheProvider.cs:104-118`; `SdkCachingServiceCollectionExtensions.cs:149-155`) | Não usar com o Redis TCP | Não |
| Chave do SDK em falha de log | O provedor loga `{CacheKey}` em falha (`CustomDistributedCacheProvider.cs:224,256,276`) | Chave com hash (RN-18) e log sem mensagem (RN-23) | Não |
| Cifra protege a integridade | O SDK aceita payload sem envelope como texto claro (`Infrastructure/Caching/Common/CachePayloadTransformService.cs:241-242`) | O serviço da API só aceita `czm:` e `gcm:`. Texto puro e erro ao decifrar são falta de cache (RN-25). A defesa principal continua sendo o controle de acesso ao Redis (TLS e senha) | Sim |
| Chave ausente cai em `SecuritySettings` | O serviço de cripto do SDK usa `SecuritySettings:AesGcmSettings:Key` se faltar a chave de cache | Exigir chave Base64 de 32 bytes e não usar fallback (RN-17) | Não |
| `ICachePayloadTransformService` (compressão e cifra) | Interface pública com `Protect` e `Unprotect`, e `CachePayloadTransformOptions` (`Domain/Interfaces/Common/ICachePayloadTransformService.cs`). Consta no XML do pacote `20261216.2150.0`. Registrado como singleton por `AddSdkCaching` (`Infrastructure/Caching/DependencyInjection/SdkCachingServiceCollectionExtensions.cs:73-79`). Ordem: compressão, cifra, envelope | Usar o serviço para proteger o conteúdo nos dois níveis (CRC-L1). A cifra fica explícita, com a chave de cache (RN-22) | Sim |
| Compressão automática | `CachePayloadTransformService.Protect` (`Infrastructure/Caching/Common/CachePayloadTransformService.cs:55`) só comprime acima de `MinBytesToCompress` e só se reduzir o tamanho | Limite de 1024 bytes na configuração de proteção. Campos KCM1 já cifrados comprimem pouco: medir | Sim |
| Redis cifrando de novo | `RedisCacheProvider.cs:148` aplica a transformação quando ela está configurada | Com `Compression = None` e `CryptographyType = None` no provedor, o Redis não cifra de novo (RN-22) | Sim |
| `byte[]` no JSON | `SystemTextJsonCacheSerializer` usa `System.Text.Json` com `JsonSerializerDefaults.Web` (`Infrastructure/Caching/Serialization/SystemTextJsonCacheSerializer.cs:11`). `byte[]` vai como Base64 | `ProtectedCacheEntry(byte[] Payload)` ocupa cerca de 33% a mais no L2. Medir | Sim (serializador). Tamanho real: não medido |
| Polly | O nuspec do pacote `20261216.2150.0` depende de `Polly` `8.9.1` | Versão do circuit breaker vinda do SDK | Sim |

### 6.4 Aceitação do PO: validade, revogação e conta excluída no cache

**Decidido pelo PO em 25/12/2026.** O cache não consulta o banco em acerto. Não confere validade, revogação nem exclusão de conta. O usuário abre o link enquanto a entrada existir. A entrada sai pelo tempo da configuração. Na consulta seguinte, sem entrada, o banco não retorna o link e nada é gravado. Isso é comportamento aceito, não defeito a corrigir (RN-05, RN-14).

A remoção do commit continua em toda escrita do dono, revogação e exclusão de conta: L1 e L2, com `CancellationToken.None` (RN-03, RN-12). É o que faz a mudança valer logo no caso normal.

**Janelas, por caso:**

| Caso | Até quando ainda abre |
|---|---|
| Revogado ou conta excluída, remoção ok, réplica que atendeu | Não abre mais, salvo leitura em andamento |
| Idem, outras réplicas | Até 5 min (L1 delas) |
| Remoção no L2 falhou, ou leitura em andamento regravou a entrada depois da remoção | Até 60 min no L2 mais 5 min no L1 após a promoção: cerca de 65 min |
| Link vencido | Até cerca de 65 min (nada é removido no vencimento) |

As duas causas da terceira linha (falha de remoção e corrida) podem mostrar conteúdo anterior a uma edição pelo mesmo prazo. Isso é consequência da decisão, registrada aqui sem nova complexidade. Se o banco estiver fora e houver entrada no cache, o acerto só responde se o link traz nome de exibição no snapshot do perfil; sem ele, a leitura do perfil no banco falha.

**O que continua igual:**

- A entrada guarda `ExpiresAtUtc` só para a página mostrar "Expira em" igual ao do banco (RN-07).
- O PATCH continua invalidando (RN-03). A mudança de validade feita pelo dono vale sem esperar o tempo do cache.
- Revogação e exclusão de conta continuam removendo do cache (RN-03, RN-12). A janela da tabela vale para o caso em que a remoção não chega.
- Falha de remoção gera log de erro (RN-27).
- Exclusão do checklist atual (`DeleteCurrentAsync`): o cache só é removido quando a exclusão conclui. Se falhar, a entrada permanece até expirar, mesmo que o link ativo já tenha sido removido no banco antes da falha (aceito pelo PO em 25/12/2026).
- Sem entrada, o link vencido responde 404 pelo banco, com a mesma resposta dos demais casos (RN-11).

---

## 7. Segurança, privacidade e LGPD

- **O que fica no cache.** Na etapa 1, os campos protegidos (`AnswersJsonProtected`, `OwnerLoginProtected`, `ProfileSnapshotProtected`, no envelope KCM1) ficam só em memória do processo, sem nova cifra. Na etapa 2, L1 e L2 recebem o mesmo conteúdo protegido: serializado, comprimido e cifrado uma vez antes de gravar (RN-22, RN-25). Ganho: os metadados (ids, datas, flags, idioma) também ficam protegidos no L2.
- **Token.** Na etapa 1, a chave em memória usa o token no formato N (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:98`). Não sai em log. Na etapa 2, a chave usa hash SHA-256 (RN-18). O token é `Guid.NewGuid()` (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1028-1031`), então o hash simples basta.
- **Logs.** A redação atual cobre `ShareToken` e o caminho `/shared-checklists/` (`backend/Core/KinkConsentManager.Core/Infrastructure/Logging/KcmLogRedaction.cs:12-35`). Não cobre a chave do cache. Logs de falha do SDK podem conter a chave (seção 6.3). Por isso valem RN-13 e RN-23, com o teste CA-16. Os eventos da RN-27 usam os 8 primeiros caracteres do SHA-256 do token, nunca o token.
- **Chave de cache separada.** Não reutilizar a chave de KEK, a de JWT nem as de `SecuritySettings`. Assim o cache pode ser descartado ou rotacionado sem afetar os dados do PostgreSQL. Sem chave válida, nada grava e a API não usa `SecuritySettings` (RN-17).
- **Trânsito.** TLS obrigatório no L2 (RN-22). Nada de segredo no JSON versionado.
- **Janela em outras réplicas (D12).** Com várias réplicas, a remoção não chega ao L1 das outras. Elas podem abrir um link revogado ou de conta excluída por até 5 min. Decidido pelo PO. Com 1 réplica, não há essa janela, salvo leitura em andamento (RN-09).
- **Terceiro (D13).** O L2 externo é um operador novo: Upstash. A Política de Privacidade lista fornecedores em `frontend/src/assets/i18n/pages/info/privacy/pt-BR.json:41`. Essa linha cita a Microsoft (Azure). A linha `:64` diz que a hospedagem fica nos Estados Unidos e que o banco pode ficar fora do Brasil. Antes de ligar o L2 em produção, atualizar a Política nos 3 idiomas (RN-24) e verificar se a cópia do texto de aceite exige nova versão.
- **Região.** A API de produção aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`). O template de Container Apps está em `brazilsouth` (`ci-cd/azure-container-apps/containerapp.template.yaml:11`). **Decisão do PO em `25/12/2026` (`CRC-15`):** região do Upstash definida como **`brazilsouth` (São Paulo)**, alinhada ao `containerapp.template.yaml:11`. Alinhamento da URL de produção em `frontend/src/environments/environment.prod.ts:29` fica pendente para o corte de infraestrutura.
- **Exclusão de conta.** O banco é apagado antes da invalidação (`backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs:201-205`). Se a remoção no L2 falhar, a pessoa recebe sucesso e o erro vai para o log (RN-27). A entrada no L2 pode ser servida até o fim do tempo fixo (até 60 min), e nas outras réplicas o L1 pode abrir o link por até 5 min (seção 6.4). Isso vale para CA-20.
- **Retenção.** O DELETE de link vencido responde sucesso e deixa a linha e o snapshot de perfil no banco. Observação de LGPD fora de escopo (seção 11).
- **Dados de teste.** Roteiro manual só com dados sintéticos.

---

## 8. Decisões

D1, D2, D3, D7, D9, D10, D11 e D12 estão confirmadas. D13 está concluída: Upstash, região `brazilsouth`, Política aprovada. D8 está confirmada para atualizar o guia. D14 está resolvida por D10. As janelas de cache foram aceitas pelo PO (seção 6.4). As demais estão pendentes: recomendação não é decisão. D4, D5, D6 e D15 seguem a recomendação.

| # | Pergunta | Opções | Recomendação | Impacto | Trava | Situação |
|---|---|---|---|---|---|---|
| D10 | Fazer o L2? | (a) Sim; (b) não, só a etapa 1 | Sim. O L2 fica pronto antes de escalar, manual ou automaticamente, sem depender de medição nem do número de instâncias | Define a etapa 2 (CRC-L1 a CRC-L3) | CRC-L1 a CRC-L3 | ✅ Confirmado em 25/12/2026: o L2 será feito |
| D1 | Qual provedor do L2, e ele liga por padrão? | Redis TCP com TLS; CustomDistributed (REST ou TCP) | Redis TCP com TLS, com L2 ligado por padrão, mesmo com 1 instância | Ativa o L2. Exige segredos e Política | CRC-L2, CRC-L3, RN-17, RN-24 | ✅ Confirmado em 25/12/2026: L2 ligado por padrão; Redis por TCP com TLS, no Upstash (seção 8.1) |
| D2 | Quanto tempo o link fica no L2? | (i) Até `ExpiresAtUtc`; (ii) tempo fixo, com a validade do link limitando; (iii) tempo fixo para todos, no `appsettings.json` | (iii), com 60 min por padrão | Custo previsível no Redis. O conteúdo é relido por inteiro do banco no máximo uma vez por hora por link acessado | RN-15 | ✅ Confirmado em 25/12/2026: (iii), 60 min, só pela configuração (`L2Distributed:ExpirationSeconds`), igual para todos os links. Pode aumentar depois. Vencimento: aceito pelo PO (seção 6.4). Opção futura: fora de escopo (seção 11) |
| D3 | Tempo no L1 (memória) | 600 s; 300 s; 60 s | 300 s (5 min) | 600 s dobraria a janela atual de revogação | RN-06, RN-09 | ✅ Confirmado em 25/12/2026: 5 min, só pela configuração (`ExpirationMinutes` na etapa 1; `L1Memory:ExpirationSeconds` a partir da CRC-L1), igual para todos os links. Vencimento: aceito pelo PO (seção 6.4) |
| D4 | Falha no L2 não derruba a operação? | Sim; não | Sim, junto com D2 | Sem D2, falha de remoção deixa a entrada servida até o fim do tempo fixo | D2 | ⬜ Pendente. Segue a recomendação |
| D5 | Evoluir o serviço existente ou criar um paralelo? | Evoluir; criar paralelo | Evoluir. Manter `ISharedChecklistCacheService` | Menos duplicação | — | ⬜ Pendente. Segue a recomendação |
| D6 | Incluir `ExpiresAtUtc` na entrada, para a página mostrar "Expira em", com versão do formato na chave, e invalidar no PATCH? | Sim; não | Sim, nos dois pontos. `ExpiresAtUtc` só para exibir (RN-07). Sem conferência de validade no acerto (RN-05). Pode ser aprovada sozinha | Fecha o aviso "Expira em". Base da RN-08 | Etapa 1 (CA-01, CA-03, CA-04, CA-12) | ⬜ Pendente. Segue a recomendação |
| D7 | Compatibilidade com `ChecklistSharing:Cache` | Manter como interruptor e TTL do L1; remover | Manter como interruptor e TTL do L1 | Desligar o cache sem mudar código (opção de desligar) | CRC-F0 | ✅ Decidida pelo PO em 25/12/2026: `ChecklistSharing:Cache:Enabled=false` desliga o cache inteiro (L1 e L2, modo novo e legado) |
| D8 | Guia de variáveis do App Service | Manter; revisar | Revisar. O guia documenta variáveis que nenhum código lê | Governança operacional | Documentação | ✅ Confirmado em 25/12/2026 (atualizar o guia). **Revisar** (seção 8.1) |
| D9 | Comprimir e cifrar antes de gravar: apenas o L2, ou L1 e L2? | Apenas o L2; L1 e L2 | L1 e L2, com o mesmo conteúdo protegido | Proteção no serviço, antes do provedor. Chave exclusiva (RN-22, RN-25) | CRC-L1, CRC-L2 | ✅ Confirmado em 25/12/2026: L1 e L2, antes de gravar (seção 8.1) |
| D11 | Com o L2 ligado, confirmar no banco em acerto de cache? | (a) Sim, no L1 e no L2; (b) só no L2; (c) não, nem no L1 nem no L2 | (c). Decidida pelo PO: acerto responde sem banco. O usuário abre enquanto a entrada existir | Janelas da seção 6.4 | RN-05, RN-09, RN-14, CA-13, CA-14, CA-20, CA-23, CA-24 | ✅ Confirmado em 25/12/2026: (c) |
| D12 | Janela máxima para link revogado continuar abrindo | Zero; até 5 min nas outras réplicas | Na réplica que atendeu, a remoção vale na hora. Nas outras, até 5 min pelo L1 | Define RN-09 com várias réplicas e CA-24 | — | ✅ Confirmado em 25/12/2026 (seção 6.4) |
| D13 | Fornecedor externo, região e Política de Privacidade | Upstash; outros | Upstash (decidido). Região **`brazilsouth`** (São Paulo) definida em `25/12/2026`. Atualizar a Política nos 3 idiomas antes de produção | Publicação do L2. Sem connection string de produção antes da Política. Não trava código | RN-24 | Parcial: serviço (**Upstash**) e região (**`brazilsouth`**) definidos (`25/12/2026`). Falta Política (`CRC-29`) |
| D14 | Seção `MultiTierCache` no `appsettings.json` sem leitor | Manter e substituir; remover | Manter e substituir pela versão corrigida na CRC-L2 (`appsettings.json:245-270`). Não remover | Configuração sem leitor engana quem opera, até a CRC-L2 | Configuração | ✅ Resolvida por D10 em 25/12/2026 |
| D15 | Troca de login limpa o cache do link? | Sim; aceitar até o TTL | Sim (`ExternalLoginAccountService.cs:457-463`) | Dado pessoal fica no link até o TTL, se não | CA-08 | ⬜ Pendente. Segue a recomendação |

### 8.1 Confirmações do PO já registradas

Estas confirmações ficam como estão. Mostramos o que foi confirmado, o fato novo e o que pedimos ao PO. D2 e D3 não têm pedido pendente.

- **D10, confirmado em 25/12/2026:** o L2 será feito. Não depende de medição nem do número de instâncias. Precisa estar disponível quando as réplicas aumentarem, manual ou automaticamente.
  - **Fato novo:** nenhum.
  - **Pedido:** nenhum. D13 segue pendente na região e na Política.
- **D2 e D3, confirmados em 25/12/2026:** tempo fixo no L2 (60 min) e no L1 (5 min), igual para todos os links, definido só no `appsettings.json`. Motivo do PO: guardar pelo tempo do link eleva o custo de infraestrutura.
  - **Correção do PO:** o tempo de cada nível não segue a validade do link. A validade não entra no cálculo em nenhum dos dois níveis.
  - **Aceitação do PO em 25/12/2026:** acerto de cache não consulta o banco, para validade, revogação ou exclusão (D11, D12). As janelas estão na seção 6.4.
  - **Efeito:** se a remoção no L2 falhar, a entrada pode ficar até 60 min no Redis e ser servida nesse prazo. O log de erro registra a falha (RN-27).
  - **Pedido:** nenhum. A opção futura de usar a validade do link está em "Fora de escopo" (seção 11).
- **D1, confirmado em parte em 25/12/2026:** L2 ligado por padrão, mesmo com 1 instância.
  - **Fato novo:** sem connection string válida, a API sobe com aviso no log e usa só L1 e banco (RN-17).
  - **Confirmado pelo PO:** Upstash, por TCP com TLS (`rediss://`). Não usar a API REST. Pedido: registrar a região e a Política com D13.
- **D8, confirmado em 25/12/2026:** atualizar `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md`.
  - **Fato novo:** o guia documenta variáveis que nenhum código lê (`CacheConfig__Enabled`, `InstanceName`, prefixo `kcm:share:`).
  - **Pedido:** revisar o guia. A confirmação de atualização continua valendo.
- **D9, confirmado em 25/12/2026 para L1 e L2:** comprimir e cifrar antes de gravar, com chave exclusiva.
  - **Fato novo:** o provedor Memory ignora compressão e cifra (`MemoryCacheProvider.cs:67-77`). Por isso a proteção fica no serviço, antes do provedor (seção 6.2).
  - **Pedido:** nenhum nesta versão.
- **D11 e D12, confirmados em 25/12/2026:** sem consulta ao banco em acerto de cache, nem no L1 nem no L2. Motivo do PO: não precisa dessa complexidade. O usuário abre o link enquanto existir o cache; na próxima consulta, o banco não retorna e nada fica no cache. Valem para link vencido, revogado e de conta excluída.
  - **Fato novo:** `docs/README.md:170` diz "Invalida imediatamente o link". Com várias réplicas, isso vale só na réplica que atendeu.
  - **Pedido:** o PO decide se o texto de `docs/README.md:170` muda. Nada foi editado nesse arquivo.
- **D13, parcial em 25/12/2026:** o serviço é o Upstash e a região definida pelo PO é **`brazilsouth` (São Paulo)**, alinhada ao `ci-cd/azure-container-apps/containerapp.template.yaml:11` (pendente apenas alinhar `frontend/src/environments/environment.prod.ts:29`, hoje em `westus2`, no corte de infraestrutura). O PO configura as variáveis antes de rodar e commitar.
  - **Pedido:** atualizar a Política de Privacidade nos 3 idiomas (`CRC-29`, RN-24) antes de produção. Não trava código.

---

## 9. Critérios de aceite

Testes em NUnit, no padrão AAA. Cada CA tem um teste BE-T de mesmo número. Arquivos existentes: `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs`, `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/TestCacheService.cs`, `backend/Core/KinkConsentManager.Core.Tests/Service/UserKinkChecklistServiceTests.cs`, `backend/Core/KinkConsentManager.Core.Tests/Service/AccountServiceTests.cs`. O teste de `ExternalLoginAccountService` ainda não existe e precisa ser criado (CA-08).

| CA | Critério | Regra | Teste | Onda |
|---|---|---|---|---|
| CA-01 | Acerto devolve `ExpiresAtUtc` igual ao do banco, para a página mostrar "Expira em" | RN-01, RN-07 | BE-T01 | CRC-F1 |
| CA-02 | Link vencido, revogado ou excluído sem entrada no cache responde 404 do banco, e nada é gravado. Com entrada no cache, responde até ela sair (seção 6.4) | RN-05, RN-11, RN-14 | BE-T02 | CRC-F1; CRC-L2 |
| CA-03 | Links sem validade, de 2 minutos, de 10 minutos e de 90 dias gravam com o mesmo tempo em cada nível, vindo da configuração. Mudar a configuração muda o tempo | RN-06, RN-15 | BE-T03 | CRC-F1; CRC-L2 |
| CA-04 | PATCH invalida depois de gravar | RN-03 | BE-T04 | CRC-F1 |
| CA-05 | Cancelamento depois do commit ainda invalida (fluxos 3, 5, 6, 9, 13, 14, 15 e 17) | RN-03 | BE-T05 | CRC-F2 |
| CA-06 | Falha em um token não impede os outros nem falha a operação (exclusão de conta e substituição) | RN-04, RN-12 | BE-T06 | CRC-F2 |
| CA-07 | POST que muda o status invalida (checklist que passa a incompleto; resposta 422) | RN-03 | BE-T07 | CRC-F2 |
| CA-08 | Troca de login invalida o link ativo | RN-03, D15 | BE-T08 | CRC-F2 |
| CA-09 | DELETE de link ou checklist com link vencido invalida o token | RN-03, RN-12 | BE-T09 | CRC-F2 |
| CA-10 | Nenhum `SetAsync` em fluxo de escrita | RN-02 | BE-T10 | CRC-F2 |
| CA-11 | Mesmo 404 em todos os casos de RN-11, quando a resposta vem do banco | RN-11 | BE-T11 | CRC-F2 |
| CA-12 | Entrada de formato anterior, prefixo antigo ou sem envelope `czm:`/`gcm:` é ignorada | RN-08, RN-16, RN-21, RN-25 | BE-T12 | CRC-F1; CRC-L1 |
| CA-13 | Remoção que falha no L2: a operação do dono conclui, há log de erro e a entrada some no fim do tempo fixo (L2 falso que ignora a remoção) | RN-14, RN-20, RN-27 | BE-T13 | CRC-L2 |
| CA-14 | Link revogado sem entrada no cache: o banco não retorna, o GET responde 404 e nada é gravado em L1 nem em L2 (gancho no repositório falso) | RN-05, RN-14 | BE-T14 | CRC-L2 |
| CA-15 | Conexão ausente: API sobe com aviso, L1 e banco. Chave ausente ou inválida: nada grava, e a API sobe nos dois casos | RN-17 | BE-T15 | CRC-L1; CRC-L2 |
| CA-16 | Token não aparece na chave nem no log, inclusive em falha | RN-13, RN-18, RN-23 | BE-T16 | CRC-F2 (revisão); CRC-L1 (chave); CRC-L2 (log) |
| CA-17 | Circuito abre após 3 timeouts; não abre por cancelamento nem por erro de decifragem | RN-19 | BE-T17 | CRC-L2 |
| CA-18 | Remoção tentada no L2 com circuito aberto. Com o cache desligado por configuração, a remoção alcança só o L1 (o religar exige novo prefixo ou limpeza) | RN-20 | BE-T18 | CRC-L2 |
| CA-19 | Valor ilegível no L1 e no L2 é falta de cache: a entrada sai e a leitura vai ao banco | RN-22, RN-25 | BE-T19 | CRC-L1; CRC-L2 |
| CA-20 | Exclusão de conta com L2 fora: sucesso para a pessoa e erro no log (RN-27). A entrada no L2 some no fim do tempo fixo; nas outras réplicas, o L1 abre o link por até 5 min | RN-09, RN-12, RN-27 | BE-T20 | CRC-L3 |
| CA-21 | Com L2 fora, GET, POST, PUT, PATCH e DELETE respondem sem erro 500 | RN-10, RN-19 | BE-T21 | CRC-L3 |
| CA-22 | L1 e L2 recebem o mesmo conteúdo protegido, cifrado uma vez, sem segunda cifra do provedor | RN-22, RN-25 | BE-T22 | CRC-L1; CRC-L2 |
| CA-23 | Acerto no L2 promove ao L1 sem consultar o banco, e o acesso seguinte responde pelo L1 sem consultar o L2 nem o banco | RN-14, RN-26 | BE-T23 | CRC-L2 |
| CA-24 | Duas instâncias com o mesmo L2: a segunda lê do L2. Ao revogar pela primeira, a segunda pode abrir o link por até 5 min pelo L1 dela (D12) | RN-09, D12 | BE-T24 | CRC-L3 |
| CA-25 | Log do cache: acerto, falta, gravação, promoção, remoção, circuito e falha geram eventos Information ou Error com os campos da RN-27, sem token, conteúdo ou mensagem da exceção | RN-13, RN-23, RN-27 | BE-T25 | CRC-39 (parte L1); CRC-22 (parte L2) |

**Notas:**

- RN-09 (revogação imediata com 1 réplica) não tem CA próprio. É verificada no roteiro manual de revogação: abrir o link, revogar e abrir de novo, com resposta 404 imediata na réplica que atendeu.
- RN-21 (religar exige versão nova) é verificada no roteiro manual: religar o L2 e conferir que a entrada antiga não volta a servir.
- RN-24 é gate de publicação, verificado na revisão dos documentos.
- CA-20 e CA-24 seguem a decisão de D11 e D12: sem consulta ao banco em acerto, e até 5 min nas outras réplicas.

### Ondas

| Etapa | Onda | Conteúdo | CA | Observação |
|---|---|---|---|---|
| 1 | CRC-F0 (opcional) | Desligar o cache por variável até a onda 1 | — | Só a pedido do PO. Usa `ChecklistSharing__Cache__Enabled=false` |
| 1 | CRC-F1: validade na resposta e PATCH | `ExpiresAtUtc` na entrada e na resposta, para "Expira em". Sem conferência de validade no acerto (aceito pelo PO, seção 6.4). TTL só da configuração (`ChecklistSharing:Cache:ExpirationMinutes`). Invalidar no PATCH | CA-01 a CA-04, CA-12 | Fecha o achado da seção 12 de ProtecaoCompartilhamentoExportacao (ver seção 10). Sem migration, sem frontend |
| 1 | CRC-F2 | Invalidação robusta: `CancellationToken.None`; falha isolada; fluxo 8; troca de login; tokens vencidos na revogação; exclusão de conta | CA-05 a CA-11, CA-16 (revisão) | Atualizar `docs/ARCHITECTURE.md:267`, `docs/PROJECT_GUIDELINES.md:227` e `docs/CHANGELOG.md` ao fechar |
| 1 | CRC-F3 | Reproduzir a corrida PATCH x regeneração; corrigir se confirmada; concorrência no link. Independente de F1 e F2 | — | Migration só a pedido do PO. Reproduzir antes de corrigir |
| 1 | CRC-39 (F2) | Log do cache em memória (RN-27): eventos Information e Error, campos padrão e identificador de 8 caracteres do SHA-256 do token | CA-25 (parte L1) | Depende de CRC-09 (logs do cache em memória) |
| 2 | CRC-L1 | Proteção única (RN-22, RN-25): comprimir e cifrar antes de gravar, com chave exclusiva; chave com hash e versão v3; opções `Protection`; L1 com `L1Memory:ExpirationSeconds` | CA-12, CA-15, CA-16 (chave), CA-19, CA-22 | Vem antes do L2 |
| 2 | CRC-L2 | Redis por TCP com TLS (Upstash), Polly 8.9.1, promoção L2 para L1 sem consulta ao banco (RN-26), tempo fixo, L2 ligado por padrão, configuração e validação na subida, logs do L2 (RN-27, CRC-22) | CA-02, CA-03, CA-13, CA-14, CA-15, CA-16 (log), CA-17 a CA-19, CA-22, CA-23, CA-25 (parte L2) | Depende de D1, D2, D4 e D9. Publicação depende de D13 (região e Política) |
| 2 | CRC-L3 | Validação com L2 fora, duas réplicas, privacidade e publicação | CA-20, CA-21, CA-24; RN-24 | Depende de D13. Coordenar com E2EE |
| Escala | CRC-35 | Antes de escalar: conferir o que guarda estado na memória da API (limite de requisições, jobs em segundo plano e outros) e ajustar o template a pedido do PO | — | A verificar, não afirmado. O L2 não depende disso. Template: `ci-cd/azure-container-apps/containerapp.template.yaml:66-67`; `ci-cd/azure-container-apps/deploy-containerapp.ps1:179-180`; `ci-cd/azure-container-apps/deploy-containerapp.sh:219-220` |

Arquivos por onda, código e JSON completo ficam no [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md).

---

## 10. Interação com o link com chave (E2EE)

Citar as decisões da outra feature como "E2EE D14", para não confundir com as D desta feature.

- **Cópia campo a campo.** As colunas E2EE e `ExpiresAtUtc` precisam ir e voltar entre o banco e a entrada do cache (`docs/Features/ProtecaoAvancadaE2EE/PLANO_IMPLEMENTACAO_BACKEND.md:289`).
- **Entrada antiga.** Entrada gravada antes da mudança, sem `ExpiresAtUtc`, não pode ser servida. É descartada e relida (`docs/Features/ProtecaoAvancadaE2EE/PLANO_IMPLEMENTACAO_BACKEND.md:290`). Isso corrige a afirmação da 0.2 (seção 2).
- **Validade (diferença registrada).** O PO aceitou que o cache não confere validade, revogação nem exclusão em acerto (seção 6.4). Por isso a feature E2EE, nos itens PAE-20 e PAE-21, pode pedir checagem no acerto que esta versão não faz. Não editar aquela pasta: a diferença fica registrada aqui. Se o PO mudar a decisão, a checagem entra como nova onda (seção 11).
- **Fragmento `#k=`.** Não chega ao servidor, então não tem efeito no cache.
- **Sem texto claro.** A entrada de link E2EE não contém respostas, perfil nem login. Assim, uma versão anterior da API que leia o L2 não tem o que servir.
- **Rollback.** Hoje o cache morre com o processo. Com L2, ele sobrevive à troca de versão. Por isso a chave leva o número do formato (RN-16). Ver também E2EE D14 (`docs/Features/ProtecaoAvancadaE2EE/LEVANTAMENTO_FUNCIONAL_TECNICO.md:717`).
- **Token E2EE.** Se o link E2EE for servido por um token próprio (`E2eePublicToken`), a chave do cache passa a ser esse token. Os métodos que devolvem tokens para invalidar coletam só `ShareToken` (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:152`; `UserKinkChecklistRepository.cs:130-136`; `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRepository.cs:311-328`). Revogação e exclusão de conta não limpariam a entrada E2EE. Resolver antes de adotar essa opção.
- **Tamanho.** O envelope E2EE pode chegar a 512 KB. Com a proteção do cache, o L2 guarda cerca de 33% a mais por causa do Base64. Pendência: medir e decidir se o link E2EE vai ao L2. Não há decisão nesta versão.
- **Dedupe.** PAE-20 e PAE-21 são a mesma correção de CRC-F1 e CRC-F2. Fazer uma vez só (PAE-37 na feature E2EE).

---

## 11. Fora de escopo

- Camada L3 persistente (MongoDB ou CosmosDB).
- Configuração dinâmica por banco ou tenant.
- Fila ou worker em background para promoção. A promoção é feita na própria leitura.
- Pub/Sub entre instâncias para invalidar o L1 na hora. Sem isso, o L1 converge pelo tempo fixo (até 300 s). É a janela aceita para outras réplicas (seção 6.4).
- Tempo do L2 pela validade do link, como opção futura. Seria a opção de configuração `L2Distributed:UseLinkExpiration`, desligada por padrão. Não entra no JSON nem vira tarefa agora: sem código que a leia, seria configuração sem efeito. Registrada aqui e em nota curta no plano.
- Conferência de validade no acerto do cache, se o PO mudar a aceitação da seção 6.4. Hoje não entra.
- Confirmação no banco em acerto de cache, no L1 ou no L2. Descartada pelo PO em 25/12/2026 (D11).
- Mudança de contrato HTTP, de i18n ou de layout.
- Migration, salvo pedido do PO.
- DELETE de link vencido responde sucesso, mas a linha e o snapshot de perfil continuam no banco (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs`). Vale avaliar sob LGPD em outra demanda.
- Limite de links: hoje é 1 no plano gratuito (`backend/Core/KinkConsentManager.Core/Service/Services/ChecklistSharePlanLimitService.cs:26-33`). Não há restrição de unicidade que impeça dois POSTs simultâneos de criarem dois links. Observação para plano pago futuro.

---

## 12. Pontos não confirmados

- **Comportamento do `ICacheService` do SDK em falha.** Não está claro se o serviço engole exceções. Se o fallback do L2 para memória fosse ativo, uma remoção poderia "ter sucesso" só na memória e o circuit breaker nunca veria a falha. Confirmar antes da etapa 2.
- **Equivalência entre a fonte do SDK e o pacote `20261216.2150.0`.** A comparação completa não foi feita. `ICachePayloadTransformService` e a dependência Polly `8.9.1` foram conferidos no XML e no nuspec do pacote. Os demais fatos da seção 6.3 são da fonte local.
- **Regravação de token no banco.** O `UpdateAsync` do repositório chama `_dbSet.Update` (fonte do SDK `Infrastructure/EntityFrameworkCore/Repositories/GenericRepository.cs:100-101`), que marca todas as colunas. PATCH e regeneração simultâneos podem ressuscitar o token antigo, mas isso ainda não foi reproduzido. Reproduzir em CRC-F3.
- **Número de instâncias em produção.** O template de Container Apps fixa 1 réplica (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`). O guia de migração registra `minReplicas: 0` e `maxReplicas: 1` (`ci-cd/GUIA_MIGRACAO_FLYIO_RAILWAY_AZURE_DEVOPS.md:63`). Os arquivos divergem. A produção é App Service, e o número de instâncias dele não está no repositório. Valores reais das variáveis também não foram lidos. Não é pré-requisito do L2: o L2 fica pronto antes de escalar (D10).
- **Escala e estado em memória da API (CRC-35).** Antes de aumentar réplicas, conferir o que mais guarda estado na memória da API (limite de requisições, jobs em segundo plano e outros). Não verificado nesta versão.
- **Captura de URL pelo Application Insights.** Não verificada. Não afeta a recomendação, porque o Redis TCP não usa URL.
- **Registro de `ICryptoService`.** Não se sabe se o serviço de cripto é registrado no DI da API. A queda para `SecuritySettings` pode ocorrer com ou sem o registro.
- **Timeout Pessimistic e conexão inicial.** Não se sabe se o timeout cobre a primeira conexão síncrona do Redis. Aquecer ou isolar e testar.
- **Região do Upstash e condições do provedor.** Dependem de D13. A região precisa ser registrada antes de produção.
- **Texto do aceite.** Não se sabe se a cópia da Política no aceite exige nova versão.
- **`appsettings.Development.json`.** Não foi lido. Não entra no diff.
- **Dados de desempenho.** Nenhum número medido. Os valores de timeout (300 ms e 1000 ms) são pontos de partida. Medir também: tamanho do L2 com Base64, ganho da compressão sobre campos KCM1 já cifrados, e custo de CPU no acerto do L1.

---

## 13. Histórico de revisões

| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 25/12/2026 | Levantamento inicial baseado no `MultiTierCache` da fonte do SDK sobre `SmartCoreHub.Core.SDK` `20261216.2150.0` |
| 0.2 | 25/12/2026 | Inclusão da estratégia de compressão e criptografia sem dupla aplicação (chave segregada para L2), decisão `D9`, guia dedicado de App Service e atualização de `GUIA_VARIAVEIS_APP_SERVICE.md` |
| 0.3 | 25/12/2026 | Feature dividida em etapa 1 (correções do cache em memória) e etapa 2 (L2, condicional a D10). Fluxos 1 a 25 com ação, corrida e onda. Regras RN-01 a RN-24. Decisões D1 a D15, com D10 primeiro. Critérios CA-01 a CA-21 com testes BE-T01 a BE-T21. Fatos do SDK que mudam a 0.2. Correções de referências, versões e links. Arquivos, código e JSON movidos para o plano backend |
| 0.4 | 25/12/2026 | D2 e D3 confirmadas pelo PO: tempo fixo no L2 para todos os links (60 min por padrão, no `appsettings.json`) e 5 min na memória. RN-15, CA-02 e CA-03 ajustados |
| 0.5 | 25/12/2026 | D10 decidida: o L2 será feito, sem condição de medição, ligado por padrão (D1 em parte). Tempo de cada nível só pelo `appsettings.json`, igual para todos os links (RN-06, RN-15, CA-03). Cache não confere a validade do link: aceito pelo PO, com janela registrada na seção 6.4 (RN-05, RN-07, RN-11, CA-01, CA-02). Proteção única antes de gravar no L1 e no L2 (D9, RN-22, RN-25). Promoção L2 para L1 depois da confirmação (RN-26). Seção 3 trocada por "Por que dois níveis". D11 com nova recomendação e D12 pendente. D14 resolvida por D10. CRC-35 para escala. CA-22 a CA-24 e BE-T22 a BE-T24. Fatos do SDK conferidos no XML e no nuspec do pacote. Opção futura de tempo pelo link fora de escopo |
| 0.6 | 25/12/2026 | D11 e D12 decididas: acerto de cache não consulta o banco, nem no L1 nem no L2. Janelas aceitas na seção 6.4 (vencido, revogado e conta excluída). RN-05, RN-09, RN-14, RN-20 e RN-26 ajustadas; RN-27 (log do cache) nova. D13: Upstash por TCP com TLS (D1 confirmada por inteiro); falta região e Política. CA-02, CA-13, CA-14, CA-20, CA-23 e CA-24 ajustados; CA-25 e BE-T25 novos. Onda CRC-39 para o log do cache em memória |
