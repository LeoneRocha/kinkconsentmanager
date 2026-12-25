# Levantamento Funcional e Técnico — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.4 · **Criado em:** 25/12/2026 · **Atualizado em:** 25/12/2026  
**Status:** Levantamento revisado. Decisões pendentes do PO (seção 8; D10 primeiro). **Nada implementado.**  
**Documentos:** [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Referência de SDK:** `SmartCoreHub.Core.SDK` `20261216.2150.0` (`backend/Directory.Packages.props:8`). Os fatos do SDK foram conferidos em uma fonte local do SDK. Ainda não se confirmou que essa fonte é igual ao pacote (seção 12).

> Esta feature também resolve o achado de validade do link no cache, registrado na [seção 12 de ProtecaoCompartilhamentoExportacao](../done/ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-achado-fora-do-escopo-validade-do-link-e-cache). A mesma correção aparece como PAE-20 e PAE-21 em [ProtecaoAvancadaE2EE](../ProtecaoAvancadaE2EE/). Ela deve ser feita uma vez só (seção 10).

---

## Sumário

1. [Resumo](#1-resumo)
2. [Estado atual do código](#2-estado-atual-do-código)
3. [Vale a pena ter L2 agora?](#3-vale-a-pena-ter-l2-agora)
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

- **Link vencido pode ser servido até o fim do TTL.** A entrada não guarda `ExpiresAtUtc` (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheEntry.cs`), e o acerto responde o campo nulo (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1425`). A página perde o aviso "Expira em".
- **Validade e troca de login não invalidam.** O PATCH grava sem invalidar (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1277-1278`). A troca de login também não (`backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:457-463`). O POST que muda o status do link também não (`UserKinkChecklistService.cs:876-878`).
- **Revogação só alcança a memória da instância que atende.** Com mais de uma instância, outra pode continuar servindo o link.
- **Invalidação pode ser cancelada.** `InvalidateAsync` lança se o token da requisição já estiver cancelado (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:87`). Se o cliente desistir depois do commit, o cache não é limpo.

**Recomendação em duas etapas:**

- **Etapa 1 (recomendada já):** corrigir o cache atual em memória. Não exige infraestrutura nova, migration nem mudança de frontend. Fecha os defeitos acima. Sobra só uma corrida de até 5 minutos, aceita e documentada.
- **Etapa 2 (condicional):** cache distribuído L2 (Redis TCP com TLS), sobre o L1 em memória. É viável com as correções, mas só começa se o PO decidir D10 = "fazer o L2" e se houver um gatilho medido: mais de uma instância em produção, ou latência ou carga comprovadas na leitura pública. O número de instâncias de produção ainda não está confirmado (seção 12).
- **Alternativa sem código:** `ChecklistSharing__Cache__Enabled=false` desliga o cache. A leitura passa a ir sempre ao banco e não há janela de revogação. O custo é uma consulta a mais por leitura.

O PO ainda não decidiu D10. Este documento apresenta a etapa 2 como recomendação, não como decisão.

### O que muda da 0.2 para a 0.3

| Tema | Na 0.2 | Na 0.3 | Por quê |
|---|---|---|---|
| Estrutura | Um desenho L1 + L2 completo | Duas etapas; L2 só com D10 e gatilho medido | Sem medição, o L2 traz operador novo, dado sensível fora do banco e ganho pequeno com 1 instância |
| Ordem de escrita | Apagar o token antigo antes de gravar o novo | Gravar no banco, confirmar e só depois invalidar | Apagar antes deixa um GET regravar o dado antigo. O código atual já faz a ordem certa |
| Escrita no cache | Gravar (`SetAsync`) na escrita | Só invalidar | Nos fluxos de escrita o `UserKink` não vem carregado. Pré-aquecer reabre a corrida |
| Revogação com L2 | TTL até `ExpiresAtUtc`, que pode ser de 90 dias ou mais | Checagem no banco a cada acerto (D11) e tempo fixo no L2 (D2) | Com falha na remoção do L2, o link revogado ficaria aberto até a expiração |
| TTL do L1 | 600 s | 300 s (D3) | 600 s dobra a janela atual de revogação |
| Tempo no L2 | Até `ExpiresAtUtc` (D2) | Fixo para todos os links: 60 min por padrão, definido no `appsettings.json` (D2, ajustado na 0.4) | Guardar cada link até a validade dele aumenta a memória usada e o custo do Redis |
| Falha no L2 | "Nunca falha a operação", sem ressalva | Não derruba leitura nem escrita do dono (RN-10). Remoção segue a RN-20 | Falha na remoção não pode virar sucesso silencioso |
| Compressão e cifra | L1 e L2 | Só L2 (D9) | O provedor `Memory` do SDK ignora as duas opções |
| Entrada antiga | "Continua sendo lida" | Descartada e relida (RN-08) | Entrada sem validade pode servir link vencido |
| Chave do L2 | Prefixo `kcm:share:` | Prefixo `kcm`; token em hash SHA-256; versão no nome (RN-18) | O SDK acrescenta `:` à chave. O token em claro na chave é risco de vazamento |
| Configuração | `MultiTierCache` como se já valesse | Seção existente sem leitor; remover até a etapa 2 (D14) | Configuração sem leitor engana quem opera |
| Hospedagem | Container Apps | App Service é a produção; Container Apps é alternativa | `frontend/src/environments/environment.prod.ts:29` e o pipeline publica em Web App |
| Fatos do SDK | Fallback para memória; cifra e compressão no L1 | Corrigidos (seção 6.3) | Fontes do SDK |
| D1 e D9 | Confirmadas pelo PO | Confirmações mantidas; pedido de reconfirmação (seção 8.1) | Surgiram fatos novos |
| Documentação | Versões, links e âncoras com erro | Corrigidos | Revisão de referências |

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
| Configuração do SDK | `CacheConfig` com `Provider: Memory` e `FallbackToMemoryOnConnectionFailure: true`. Essa opção não tem efeito (seção 6.3) | `backend/APIs/KinkConsentManager.API/appsettings.json:205-232` (flag em `:209`); fonte do SDK, `Domain/DTOs/Common/CacheConfigurationDto.cs:23` |
| Seção `MultiTierCache` | Presente com `Enabled: true`, sem nenhum leitor | `backend/APIs/KinkConsentManager.API/appsettings.json:245-270` |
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
| L1 comprimido e cifrado para economizar RAM | O provedor Memory ignora essas opções | Fonte do SDK: `Infrastructure/Caching/Providers/MemoryCacheProvider.cs:67-77` |
| Produção em Container Apps | Produção é App Service. O pipeline publica em Web App | `frontend/src/environments/environment.prod.ts:29`; `.github/workflows/kinkconsentmanager-ci-cd.yml:521` |
| Versão 0.1 no cabeçalho e 0.2 no histórico | Corrigido na 0.3 | Esta revisão |

---

## 3. Vale a pena ter L2 agora?

**Não agora.** A etapa 1 resolve os defeitos conhecidos sem infraestrutura nova.

### Fatos que pesam na decisão

- **O que o L2 economizaria.** Na falta de cache, a leitura pública faz uma consulta por índice único, com link, checklist e usuário (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:111-121`). Se o snapshot não traz o nome, faz uma segunda consulta de perfil (`UserKinkChecklistService.cs:1407-1415`). Essa segunda consulta também acontece no acerto de cache. Decifrar e projetar as respostas acontece em todo acesso, com ou sem cache (`UserKinkChecklistService.cs:1394-1397`).
- **Ganho pequeno com uma instância.** A leitura pública já tem limite de taxa de 30 por 60 s (`backend/APIs/KinkConsentManager.API/appsettings.json:110-113`). O template de Container Apps fixa 1 réplica (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`). Número de instâncias do App Service não confirmado.
- **Bloqueadores do desenho com L2 sem checagem no banco.** Revogação com falha no L2 deixa o link aberto. A ordem "apagar antes de gravar" não protege nada. `SetAsync` na escrita gravaria entrada sem o dono. O TTL de 600 s do L1 piora a janela.
- **Com a checagem no banco (D11), o ganho some.** A checagem garante a revogação, mas ainda consulta o banco. O L2 só evita transferir o conteúdo cifrado do banco. Não compensa o operador novo, a cópia de dado sensível fora do banco e a operação extra.

**Gatilho para reabrir a etapa 2:** mais de uma instância da API em produção, ou latência ou carga da leitura pública medidas. Hoje não há medição.

### Comparação das opções

| Opção | Prós | Contras | Recomendação |
|---|---|---|---|
| (a) Corrigir o cache em memória (etapa 1) | Poucas linhas. Sem infraestrutura, migration ou frontend. Fecha os defeitos conhecidos | Sobra corrida de até 5 minutos, aceita e documentada | **Recomendada agora** |
| (b) L1 + L2 distribuído (etapa 2) | Sobrevive a reinício. Serve várias instâncias | Com 1 instância, economiza pouco. Para ser segura, exige checagem no banco, o que anula o ganho. Põe um terceiro guardando dado sensível | Só com D10 = fazer e gatilho medido |
| (c) Sem cache: `ChecklistSharing__Cache__Enabled=false` | Zero janela de revogação. Zero corrida de cache. Sem código | Uma consulta a mais por leitura pública | Alternativa legítima, disponível hoje |

A opção (c) funciona porque `TryGetAsync` e `SetAsync` não fazem nada quando o cache está desligado (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:42`, `:63`; `ChecklistSharingCacheOptions.cs:23`).

---

## 4. Fluxos que afetam o link

"Invalidar" significa: depois do commit, com `CancellationToken.None` e falha isolada por token (RN-03 e RN-04). Os caminhos de código são os de `backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs`, salvo quando o arquivo é outro.

Legenda da coluna "Onda": **CRC-F1** e **CRC-F2** são ondas da etapa 1; **E2** = etapa 2. As ondas estão na seção 9.

| # | Fluxo | Hoje | Ação recomendada | Corrida ou risco | Regra | Onda |
|---|---|---|---|---|---|---|
| 1 | GET público (`:1347-1445`) | Lê o cache; se faltar, banco e gravação | Conferir `ExpiresAtUtc` no acerto; TTL = min(TTL, restante). É o único ponto que grava | GET lê o dado antigo, a escrita grava e invalida, e o GET faz `Set`: dado antigo por um TTL inteiro (`:1361-1372`) | RN-02, RN-05, RN-06 | CRC-F1 |
| 2 | POST, link novo (`:1149-1174`) | Nada | Nada. O GET reconstrói a entrada | Nenhuma: não há entrada anterior | RN-02 | — |
| 3 | POST, reaproveita a linha no plano gratuito (`:1109-1138`) | Invalida o token anterior depois da gravação (`:1125-1130`) | Manter. Usar o token que foi trocado | Falha na invalidação deixa o token antigo no cache até o TTL | RN-03, RN-04 | CRC-F2 |
| 4 | POST, substituição (`:1141-1147`) | Invalida depois | Manter. Na leitura atual, o fluxo 3 costuma retornar antes; confirmar | Mesma do fluxo 3 | RN-03 | CRC-F2 |
| 5 | POST `regenerate` (`:1008-1048`) | Invalida o token anterior depois (`:1040`) | Manter | Entre o commit e a invalidação, o cache ainda serve o token trocado | RN-03 | CRC-F2 |
| 6 | POST, opções de inclusão ou exportação (`:926-978`) | Invalida depois | Manter | Mesma janela do fluxo 5 | RN-03, RN-05 | CRC-F2 |
| 7 | POST sem mudança (`:936-943`) | Nada | Nada | Nenhuma | — | — |
| 8 | POST que muda `Status`, `CompletedAtUtc` ou `UpdatedAt` (`:852-880`) | **Não invalida** | Invalidar o link ativo ao gravar | Link que deixou de ser completo continua servido até o TTL | RN-03 | CRC-F2 |
| 9 | PATCH de validade e rótulo (`:1220-1305`; grava em `:1277-1278`) | **Não invalida** | Invalidar depois de gravar. Gravar `ExpiresAtUtc` no cache | Link vencido servido até o TTL. Corrida com regeneração (seção 4, corridas) | RN-03, RN-06 | CRC-F1 |
| 10 | PUT do checklist (`:474-582`; invalida em `:576-579`) | Invalida com `CancellationToken.None` | Manter a invalidação. Não usar `Set` | Dois PUTs com `Set` fora de ordem deixam a versão antiga (evitado) | RN-02, RN-03 | CRC-F2 |
| 11 | PUT que esvazia o checklist e revoga (`:559-565`) | Invalida | Manter | Só o vazio revoga; o incompleto mantém o link e responde 404 | RN-11 | CRC-F2 |
| 12 | PUT do primeiro checklist (`:438-469`) | Nada | Nada | Nenhuma: não há link | — | — |
| 13 | DELETE do link (`:1308-1344`) | Invalida só se o link não estiver vencido | Invalidar também o link vencido. Hoje o DELETE de link vencido responde sucesso e deixa a linha no banco (seção 11) | Link vencido ainda no cache após a remoção | RN-03, RN-12 | CRC-F2 |
| 14 | DELETE do checklist atual (`:706-727`; token devolvido em `:726`) | Invalida um token. A cascata apaga os demais sem invalidar | Invalidar todos os tokens afetados. O repositório devolve só um (`UserKinkChecklistRepository.cs:130-136`) | Links apagados em cascata continuam no cache até o TTL | RN-03, RN-04 | CRC-F2 |
| 15 | Recomeço com substituição (`:690-699`) | Invalida todos | Manter | Mesma janela do fluxo 5 | RN-03 | CRC-F2 |
| 16 | Recomeço sem substituição (`:701-704`) | Nada | Nada: o link segue no checklist anterior | Nenhuma | — | — |
| 17 | Exclusão de conta (`backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs:201-205`) | Invalida todos, depois de apagar | Isolar a falha por token. Usar `CancellationToken.None` | Uma exceção interrompe o laço e deixa tokens sem invalidar. Erro com a conta já apagada | RN-12 | CRC-F2 |
| 18 | GET do dono com gravação (`:1632-1690`; invalida em `:1684-1690`) | Invalida | Manter. Desligado por padrão (`appsettings.json:230`) | Mesma janela do fluxo 5 | RN-03 | CRC-F2 |
| 19 | Job de formato das respostas (`backend/Core/KinkConsentManager.Core/Infrastructure/Jobs/ChecklistAnswersFormatBackfillJob.cs:335-341`) | Invalida | Manter. Isolar a falha | Falha no job pode deixar o formato antigo no cache | RN-03, RN-04 | CRC-F2 |
| 20 | Troca de login (`backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:457-463`) | **Não invalida** | Invalidar o link ativo (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:64`) | O login antigo aparece no link até o TTL. Dado pessoal | RN-03, D15 | CRC-F2 |
| 21 | Perfil: nome de exibição (`UserKinkChecklistService.cs:1407-1415`) | Lido do banco a cada GET | Nada | Nenhuma: não entra no cache | — | — |
| 22 | Perfil: interesses e padrão de inclusão (`:1447-1469`) | O snapshot fica congelado no link. O padrão vale só em POST futuro | Nada | Nenhuma: alterações de perfil não tocam em links existentes | — | — |
| 23 | Troca de catálogo (`:1697-1700`) | A projeção é feita na leitura. O deploy reinicia a memória | Nada no L1. No L2, versionar a chave (RN-18) | Sem versão de chave, o L2 serve formato antigo | RN-16, RN-18 | E2 |
| 24 | Rotação ou retirada de chave KEK | A entrada guarda `KekVersion` (`SharedChecklistCacheEntry.cs:35`) | No L2, limpar ou expirar as entradas antes de retirar a chave antiga | Entrada antiga não decifra. Tratar como falta de cache | RN-22 | E2 |
| 25 | Futuras rotas E2EE (criar, republicar) | Não existem | Invalidar depois do commit | Ver seção 10 | RN-03 | Só no plano E2EE |

### Corridas

| Corrida | Efeito | Proteção |
|---|---|---|
| Apagar antes de gravar | GET regrava o dado antigo | Gravar no banco e só depois invalidar |
| GET lê o dado antigo; a escrita grava e invalida; o GET faz `Set` | Dado antigo por um TTL inteiro. Existe hoje (`UserKinkChecklistService.cs:1361-1372`) | Etapa 1: TTL curto, aceito e documentado. Etapa 2: checagem no banco (D11) |
| Dois PUTs com `Set` fora de ordem | Versão antiga prevalece | Escrita nunca faz `Set` |
| Promoção de L2 para L1 depois de invalidação | L1 ressuscita o dado | Não promover. O acerto no L2 responde sem gravar no L1 |
| Invalidar antes e depois (dupla invalidação) | Não resolve a leitura lenta | Não adotar |
| PATCH e regeneração ao mesmo tempo | Possível regravação do token antigo: o `UpdateAsync` do repositório chama `_dbSet.Update`, que marca todas as colunas | Etapa 1, CRC-F3: reproduzir antes de corrigir. Não há token de concorrência no link (seção 2) |

**Ordem correta:** gravar no banco, confirmar, invalidar todos os tokens afetados com `CancellationToken.None` e falha isolada.

---

## 5. Regras de negócio

Etapa 1 vale já. Etapa 2 vale só se D10 = fazer o L2. Cada regra tem um jeito de verificar.

| # | Etapa | Regra | Como verificar |
|---|---|---|---|
| RN-01 | 1 | O PostgreSQL é a única fonte de verdade. Sem entrada válida no cache, a resposta vem do banco | Sem entrada, o GET consulta o banco e monta a resposta (CA-01) |
| RN-02 | 1 | Só a leitura pública grava no cache. Escritas apenas invalidam | Nenhum `SetAsync` em fluxo de escrita (CA-10) |
| RN-03 | 1 | Toda operação que muda o que o link mostra invalida os tokens afetados depois do commit, com `CancellationToken.None` | Ordem verificada com `MockSequence` (CA-04); invalidação com token cancelado (CA-05) |
| RN-04 | 1 | Falha de invalidação não desfaz nem falha a operação já confirmada. Não impede a invalidação dos demais tokens. Registra o erro com o prefixo de 8 caracteres do token | Falha no primeiro token não impede o segundo; resposta de sucesso mantida (CA-06) |
| RN-05 | 1 | Link vencido nunca é servido, mesmo presente no cache | Entrada com validade no passado retorna 404 e sai do cache (CA-02) |
| RN-06 | 1 | TTL = menor valor entre o configurado (300 s) e o tempo restante do link. Restante menor ou igual a zero não grava | Captura das opções de entrada: TTL igual ao restante quando menor (CA-03) |
| RN-07 | 1 | A resposta por cache é igual, campo a campo, à do banco, inclusive `expiresAtUtc` e `allowPartnerExport` | Ida e volta da entrada compara todos os campos com a resposta do banco (CA-01) |
| RN-08 | 1 | Entrada de formato desconhecido ou anterior é descartada e relida do banco. `ExpiresAtUtc` nulo, em entrada do formato atual, significa sem validade. A versão do formato fica no nome da chave (D6) | Entrada gravada na chave anterior é ignorada (CA-12) |
| RN-09 | 1 | Com cache só em memória e 1 réplica, revogação e exclusão valem na hora. A exceção é a leitura que já estava em andamento, limitada ao TTL (máximo 300 s) | Roteiro manual: revogar e abrir de novo; deve dar 404 (seção 9, nota) |
| RN-10 | 1 | Falha de leitura ou escrita no cache nunca derruba a leitura pública nem a escrita do dono | Cache que lança exceção: GET responde pelo banco e a escrita conclui (CA-21) |
| RN-11 | 1 | Vencido, revogado, incompleto, vazio, excluído e inexistente respondem o mesmo 404 e a mesma mensagem | Teste parametrizado com os seis casos (CA-11) |
| RN-12 | 1 | Exclusão de conta invalida todos os tokens do usuário, inclusive os de links vencidos | Exclusão com dois tokens, um vencido: os dois são invalidados (CA-06, CA-09) |
| RN-13 | 1 | Log e telemetria não registram token completo, conteúdo, login, chave nem credencial | Revisão do código e teste de log em falha (CA-16) |
| RN-14 | 2 | Com o L2 ligado, nenhuma entrada de cache (L1 ou L2) é servida sem confirmar no banco que o link continua válido e que os carimbos conferem | Remoção que falha no L2: o GET responde 404 (CA-13). Escrita entre leitura e `Set` não serve dado antigo (CA-14) |
| RN-15 | 2 | O tempo no L2 é fixo e igual para todos os links, definido em `ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds` (padrão 3600 s). Não depende da validade do link e não se renova a cada leitura. Link que vence antes disso é barrado no acerto (RN-05 e RN-14) | Captura das opções: link sem validade, de 10 minutos e de 90 dias gravam com o mesmo tempo (CA-03). Link vencido ainda no L2 responde 404 (CA-02) |
| RN-16 | 2 | A chave do L2 carrega a versão do formato. Entrada de link E2EE não contém texto claro | Chave com versão (CA-12); ver seção 10 |
| RN-17 | 2 | O L2 só liga com configuração válida: flag ligada, connection string, chave Base64 de 32 bytes. Senão: erro de log na subida, L2 desligado e API no ar | Configuração ausente ou inválida: API sobe e L2 fica desligado (CA-15) |
| RN-18 | 2 | A chave do cache não contém o token em claro: usa hash SHA-256 e a versão do formato | Chave não contém o token; log em falha não contém o token (CA-16) |
| RN-19 | 2 | Timeout e circuit breaker no L2. Cancelamento do cliente e erro de decifragem não contam como falha do circuito | Três timeouts abrem o circuito; cancelamento e erro de decifragem não abrem (CA-17) |
| RN-20 | 2 | A remoção sempre tenta o L2, mesmo com o circuito aberto, com nova tentativa. A invalidação não depende das flags de leitura | Remoção tentada com circuito aberto e com cache desligado (CA-18) |
| RN-21 | 2 | Religar o L2 depois de desligado exige nova versão de prefixo ou limpeza. Revogações feitas enquanto desligado não chegaram ao L2 | Prefixo antigo é ignorado (CA-12). Roteiro manual de religar (seção 9) |
| RN-22 | 2 | Conteúdo do L2 cifrado com chave exclusiva, e TLS obrigatório | Valor no Redis ilegível; leitura com a chave da configuração (CA-19) |
| RN-23 | 2 | Log do L2 registra camada, operação, resultado e tipo da exceção. Nunca a mensagem nem o objeto da exceção | Falha simulada: log sem mensagem nem token (CA-16) |
| RN-24 | 2 | L2 externo só entra em produção depois de a região ser definida e a Política de Privacidade estar atualizada nos 3 idiomas | Gate de publicação, verificado na revisão dos documentos (CRC-L3). Sem teste de código |

---

## 6. Desenho do cache em 2 níveis

### 6.1 Etapa 1: cache em memória corrigido

Sem L2, sem rede, sem circuit breaker. Sem migration e sem frontend.

- **Leitura:** entrada válida responde. Entrada vencida é removida e a resposta vem do banco. Ausente: consulta o banco e grava se o restante for maior que zero.
- **TTL:** `Min(300 s, restante)` (D3 e RN-06).
- **Escrita:** nenhuma gravação. Só invalidação depois do commit (RN-02, RN-03).
- **Remoção:** mesma invalidação, com `CancellationToken.None` e falha isolada (RN-04).
- **Entrada:** ganha `ExpiresAtUtc` (D6). Campos de cifra e compressão ficam de fora (D9).
- **Chave:** passa a `checklist:share:v2:{token}`. A versão no nome descarta as entradas antigas (RN-08). O token fica em claro só na memória do processo. Não sai em log (RN-13).
- **Interruptor:** `ChecklistSharing:Cache` (`Enabled`), com o TTL do L1 (D7).

```mermaid
flowchart LR
  REQ["GET /api/v1/shared-checklists/{token}"] --> HIT{"Entrada em memória?"}
  HIT -->|"Sim, não vencida e formato atual"| OK["Responde a entrada"]
  HIT -->|"Não, ou vencida"| DB["Banco: link ativo, não vencido, checklist completo"]
  DB -->|"Encontrado"| SET["Grava em memória com TTL = min(300 s, restante)"]
  SET --> OK
  DB -->|"Inexistente, vencido ou incompleto"| NF["404 padrão"]
  WRITE["Escrita do dono: PUT, PATCH, POST ou DELETE"] --> COMMIT["Grava no banco"]
  COMMIT --> INV["Invalida os tokens afetados, depois do commit, com CancellationToken.None"]
```

### 6.2 Etapa 2: L2 distribuído (condicional a D10)

Só entra com D10 = fazer o L2 e com o gatilho medido. O desenho fica pronto para uso.

**O que cada camada faz:**

| Camada ou operação | Leitura | Escrita | Remoção | TTL | Notas |
|---|---|---|---|---|---|
| L1 (memória do processo) | Acerto passa pela checagem no banco (D11) | Só depois de o banco responder, na leitura pública | Remove a entrada | `Min(300 s, restante)` | Sem cifra e sem compressão (D9). Sem checagem, o TTL do L1 volta a valer para revogação |
| L2 (Redis TCP com TLS) | Timeout de 300 ms, sob circuit breaker. Acerto passa pela checagem | Timeout de 1000 ms, sob circuit breaker. Só depois da leitura do banco | Timeout de 1000 ms. Tenta sempre (RN-20), mesmo com circuito aberto, com uma nova tentativa | Fixo: 3600 s por padrão, configurável (D2 e RN-15) | Cifra AesGcm e Zstd via configuração do SDK. Chave exclusiva (RN-22). Compressão só acima de 1024 bytes |
| Banco | Fonte da verdade (RN-01). Checagem a cada acerto: link ativo, não revogado, não vencido, checklist ativo e completo, e carimbos `UpdatedAt` do link, do checklist e do usuário iguais aos da entrada | Gravado antes de qualquer invalidação | Não é removido aqui | — | Se o banco estiver fora, a resposta é erro. Nunca serve o cache (RN-14) |
| Circuit breaker (Polly) | Abre após 3 timeouts (`CircuitBreakerFailureThreshold`). Fica aberto 30 s (`CircuitBreakerBreakDurationSeconds`) | Mesma política | Remoção não depende do estado do circuito para tentar | — | Ordem: breaker por fora do timeout. Cancelamento do cliente e erro de decifragem não contam (RN-19) |

**Chave:** `share:v3:` seguido do SHA-256 do token, em hexadecimal minúsculo. Com `CacheConfig:KeyPrefix = kcm`, a chave final no Redis fica `kcm:share:v3:{hash}`. Subir a versão descarta o formato anterior. Religar exige nova versão (RN-21).

**Escolha de transporte:** Redis TCP com TLS. Não usar REST. O REST lança exceção sem endpoint ou token (fonte do SDK, `CustomDistributedRestCacheProvider.cs:36-46`) e, segundo a fonte do SDK, manda chave e valor no caminho da URL (`CustomDistributedRestCacheProvider.cs:82-87`, não reverificado). Não usar `ApplyRuntimeDefaults`, que altera um singleton do SDK e sobrescreve seis campos a cada chamada.

**Configuração:** segredo de conexão e chave de cifra ficam em variáveis de ambiente ou Key Vault. Nada versionado. JSON completo e nomes das variáveis no [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md).

**Remoção com falha:** se a remoção no L2 falhar, o link revogado pode continuar no L2 até o TTL. A checagem no banco bloqueia o acesso mesmo assim (RN-14). Por isso a checagem é obrigatória com o L2 ligado (D11). O tempo fixo só define quando a entrada some do Redis (D2).

**Tarefa abandonada:** quando o timeout dispara, a tarefa pode continuar e gravar depois de uma remoção. A checagem no banco impede que essa entrada seja servida (RN-14), e ela some do Redis no fim do tempo fixo (RN-15).

**Por que 60 minutos:** as orientações da Microsoft e da AWS não fixam um número. Elas pedem que o tempo siga o padrão de acesso e a defasagem aceitável ([Microsoft, Cache-Aside](https://learn.microsoft.com/azure/architecture/patterns/cache-aside); [AWS, Cache Validity](https://docs.aws.amazon.com/whitepapers/latest/database-caching-strategies-using-redis/cache-validity.html)). Aqui a defasagem é controlada pela checagem no banco, então o tempo pesa só no custo e no aproveitamento. Uma hora cobre as aberturas próximas do mesmo link sem guardar por dias links pouco acessados. Para rever o valor, medir a taxa de acerto e a memória do Redis: aumentar se houver muitas faltas por expiração e memória livre; reduzir se a memória ficar perto do limite do plano.

**Log:** camada, operação, resultado e tipo da exceção. Abertura e fechamento do circuito. Nunca a mensagem da exceção (RN-23).

```mermaid
flowchart TD
  REQ["GET /api/v1/shared-checklists/{token}"] --> L1{"L1 (memória) tem entrada?"}
  L1 -->|"Sim"| CHK["Checagem no banco (D11)"]
  L1 -->|"Não"| L2{"L2 (Redis): leitura com timeout de 300 ms e circuit breaker"}
  L2 -->|"Acerto"| CHK
  L2 -->|"Miss, falha ou circuito aberto"| DB["Banco: consulta pelo token"]
  CHK -->|"Ativo, não vencido, completo e carimbos iguais"| OK["Responde"]
  CHK -->|"Carimbos diferentes: falta de cache"| DB
  CHK -->|"Vencido, revogado, incompleto ou excluído"| NF["404 padrão"]
  CHK -->|"Banco indisponível"| FAIL["Erro. Nunca serve o cache"]
  DB -->|"Encontrado"| FILL["Grava L1 com min(300 s, restante) e L2 com o tempo fixo (3600 s)"]
  FILL --> OK
  DB -->|"Não encontrado"| NF
  WRITE["Escrita do dono"] --> COMMIT["Grava no banco"]
  COMMIT --> INV["Remove L1 e L2 dos tokens afetados. Remoção no L2 tenta sempre (RN-20)"]
```

**Fato favorável:** as escritas que mudam o conteúdo público já atualizam os carimbos usados na checagem (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:503`, `:860`, `:876`, `:964`, `:1037`, `:1124`, `:1277`; `ExternalLoginAccountService.cs:459`). A conversão de formato preserva `UpdatedAt` de propósito (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistRepository.cs:199-202`). Por isso a conversão não força falta de cache.

**Franqueza:** com a checagem no banco, o L2 só evita transferir o conteúdo cifrado. Não compensa o operador novo.

### 6.3 Fatos do SDK que derrubam suposições da 0.2

"Conferido: sim" quer dizer que a linha foi lida na fonte do SDK nesta revisão. "Não" quer dizer que vem de leitura anterior e ainda não foi reverificada.

| Suposição da 0.2 | Fato no SDK | Consequência | Conferido |
|---|---|---|---|
| Memory guarda o dado comprimido e cifrado (D9 no L1) | `MemoryCacheProvider.SetAsync` serializa e guarda o payload. Não aplica compressão nem cifra (`Infrastructure/Caching/Providers/MemoryCacheProvider.cs:67-77`) | L1 sem transformação. D9 vale só para L2 | Sim |
| Fallback para memória se o L2 cair (`FallbackToMemoryOnConnectionFailure`) | A propriedade existe (`Domain/DTOs/Common/CacheConfigurationDto.cs:23`), sem consumidor | Com L2 fora, a operação lança exceção. Não há gravação silenciosa em memória | Sim |
| Sem endpoint ou token, o cache cai para o banco sem erro | REST lança `InvalidOperationException` (`CustomDistributedRestCacheProvider.cs:36-46`). Redis sem connection string lança `ArgumentException` (`CustomDistributedTcpCacheProvider.cs:54-57`) | Se o provedor for resolvido no construtor, a leitura pública falha. Validar a configuração antes e não chamar o L2 (RN-17) | Sim |
| Prefixo `kcm:share:` na configuração | `NormalizeKey` acrescenta `:` ao prefixo (`Infrastructure/Caching/Common/CacheProviderHelper.cs:34-38`) | Usar `kcm`. Chave final `kcm:share:v3:...` | Sim |
| `InstanceName` é o prefixo do Redis | Existe (`Domain/DTOs/Common/CacheProviderOptions.cs:47`). O Redis usa `KeyPrefix` (`Infrastructure/Caching/Providers/Redis/RedisCacheProvider.cs:86,127,218`) | Não usar `InstanceName` | Sim (existência e uso do `KeyPrefix`) |
| `CacheConfig__Enabled` liga o stack | O serviço de cache do SDK não lê essa flag (`Service/Caching/CacheService.cs`) | Não usar essa variável como interruptor | Sim |
| Leitura usa a chave da entrada, como a escrita | A leitura usa a chave de configuração ou de runtime (`CustomDistributedCacheProvider.cs:213-214`, `RedisCacheProvider.cs:103-107`). A compressão é detectada no cabeçalho do payload | Chave e cifra têm de estar na configuração do SDK, não na entrada | Não |
| `ApplyRuntimeDefaults` resolve o L2 | Só existe no provedor CustomDistributed. Altera singleton e sobrescreve seis campos a cada chamada (`CustomDistributedCacheProvider.cs:104-118`; `SdkCachingServiceCollectionExtensions.cs:149-155`) | Não usar com o Redis TCP | Não |
| Chave do SDK em falha de log | O provedor loga `{CacheKey}` em falha (`CustomDistributedCacheProvider.cs:224,256,276`) | Chave com hash (RN-18) e log sem mensagem (RN-23) | Não |
| Cifra protege a integridade | Payload sem cabeçalho é aceito como texto claro (`CachePayloadTransformService.cs:241-242`) | Quem escreve no L2 pode forjar campos. A defesa é o controle de acesso ao Redis | Não |
| Chave ausente cai em `SecuritySettings` | O serviço de cripto do SDK usa `SecuritySettings:AesGcmSettings:Key` se faltar a chave de cache | Exigir chave Base64 de 32 bytes e não usar fallback (RN-17) | Não |

---

## 7. Segurança, privacidade e LGPD

- **O que fica no cache.** A etapa 1 guarda os campos protegidos (`AnswersJsonProtected`, `OwnerLoginProtected`, `ProfileSnapshotProtected`, no envelope KCM1) apenas em memória do processo. A etapa 2 leva uma cópia cifrada para fora do banco. Ganho: os metadados (ids, datas, flags, idioma) também ficam protegidos.
- **Token.** Na etapa 1, a chave em memória usa o token no formato N (`backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs:98`). Não sai em log. Na etapa 2, a chave usa hash SHA-256 (RN-18). O token é `Guid.NewGuid()` (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1028-1031`), então o hash simples basta.
- **Logs.** A redação atual cobre `ShareToken` e o caminho `/shared-checklists/` (`backend/Core/KinkConsentManager.Core/Infrastructure/Logging/KcmLogRedaction.cs:12-35`). Não cobre a chave do cache. Logs de falha do SDK podem conter a chave (seção 6.3). Por isso valem RN-13 e RN-23, com o teste CA-16.
- **Chave de cache separada.** Não reutilizar a chave de KEK, a de JWT nem as de `SecuritySettings`. Assim o cache pode ser descartado ou rotacionado sem afetar os dados do PostgreSQL.
- **Trânsito.** TLS obrigatório no L2 (RN-22). Nada de segredo no JSON versionado.
- **Terceiro (D13).** O L2 externo é um operador novo. A Política de Privacidade lista fornecedores em `frontend/src/assets/i18n/pages/info/privacy/pt-BR.json:41`. Essa linha cita a Microsoft (Azure). A linha `:64` diz que a hospedagem fica nos Estados Unidos e que o banco pode ficar fora do Brasil. Antes de ligar o L2, atualizar a Política nos 3 idiomas (RN-24) e verificar se a cópia do texto de aceite exige nova versão.
- **Região.** A API de produção aponta para `westus2` (`frontend/src/environments/environment.prod.ts:29`). O template de Container Apps está em `brazilsouth` (`ci-cd/azure-container-apps/containerapp.template.yaml:11`). A região do L2 deve ser a mesma da API e registrada. Divergência a resolver em D13.
- **Exclusão de conta.** O banco é apagado antes da invalidação (`backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs:201-205`). Se a remoção no L2 falhar, a pessoa recebe sucesso, o erro vai para o log e nenhum link abre (RN-14 e CA-20). A entrada cifrada some do L2 no fim do tempo fixo (até 60 min por padrão).
- **Retenção.** O DELETE de link vencido responde sucesso e deixa a linha e o snapshot de perfil no banco. Observação de LGPD fora de escopo (seção 11).
- **Dados de teste.** Roteiro manual só com dados sintéticos.

---

## 8. Decisões

D2 e D3 estão confirmadas. D1, D8 e D9 também têm confirmação, mas pedem nova resposta (seção 8.1). As demais estão pendentes: recomendação não é decisão. **D10 vem primeiro:** as demais decisões do L2 dependem dela.

| # | Pergunta | Opções | Recomendação | Impacto | Trava | Situação |
|---|---|---|---|---|---|---|
| D10 | Fazer o L2 agora ou só corrigir o cache atual? (responder primeiro) | (a) Corrigir o cache atual; (b) L1 + L2; (c) sem cache (`ChecklistSharing__Cache__Enabled=false`) | Só a etapa 1 agora (a). L2 só com gatilho medido | Define se as decisões D1, D2, D4, D11, D12 e D13 entram agora | Tudo | ⬜ Pendente |
| D1 | Qual provedor do L2, e ele liga por padrão? | Redis TCP com TLS; CustomDistributed (REST ou TCP); L2 ligado ou desligado | Redis TCP com TLS, desligado por padrão | Ativa o L2 em produção. Exige segredos e Política | CRC-L2, CRC-L3, RN-17, RN-24 | ✅ Confirmado em 25/12/2026. **Reconfirmar** (seção 8.1) |
| D2 | Quanto tempo o link fica no L2? | (i) Até `ExpiresAtUtc`; (ii) o menor entre um teto e o restante; (iii) tempo fixo para todos, no `appsettings.json` | (iii), com 60 min por padrão | Custo previsível no Redis. O conteúdo é relido por inteiro do banco no máximo uma vez por hora por link acessado | D4, D11, RN-15 | ✅ Confirmado em 25/12/2026: (iii), 60 min. Pode aumentar depois |
| D3 | Tempo no L1 (memória) | 600 s; 300 s; 60 s | 300 s (5 min) | 600 s dobraria a janela atual de revogação | RN-06, RN-09 | ✅ Confirmado em 25/12/2026: 5 min |
| D4 | Falha no L2 não derruba a operação? | Sim; não | Sim, só junto com D2 e D11 | Sem D2 e D11, falha de remoção vira revogação incompleta | D2, D11 | ⬜ Pendente |
| D5 | Evoluir o serviço existente ou criar um paralelo? | Evoluir; criar paralelo | Evoluir. Manter `ISharedChecklistCacheService` | Menos duplicação | — | ⬜ Pendente |
| D6 | Incluir `ExpiresAtUtc` na entrada, com versão do formato na chave, e invalidar no PATCH? | Sim; não | Sim, nos dois pontos. Pode ser aprovada sozinha | Fecha a validade no L1. Base da RN-08 | Etapa 1 (CA-01, CA-03, CA-04, CA-12) | ⬜ Pendente |
| D7 | Compatibilidade com `ChecklistSharing:Cache` | Manter como interruptor e TTL do L1; remover | Manter como interruptor e TTL do L1 | Desligar o cache sem mudar código (opção c) | CRC-F0 | ⬜ Pendente |
| D8 | Guia de variáveis do App Service | Manter; revisar | Revisar. O guia documenta variáveis que nenhum código lê | Governança operacional | Documentação | ✅ Confirmado em 25/12/2026 (atualizar o guia). **Revisar** (seção 8.1) |
| D9 | Comprimir e cifrar L1 e L2, com chave segregada? | Só L2; L1 e L2 | Só L2. L1 sem transformação | Sem código de transformação no L1 | CRC-L2 | ✅ Confirmado em 25/12/2026 (L1 e L2). **Reconfirmar** (seção 8.1) |
| D11 | Com o L2 ligado, confirmar no banco a cada acerto do cache (L1 e L2)? | Sim; não (só TTL) | Sim. É o que garante a revogação | Uma consulta por índice a cada acerto. Banco fora vira erro, não cache | RN-14, CA-13, CA-14 | ⬜ Pendente |
| D12 | Janela máxima para link revogado continuar abrindo | Zero; até 300 s; até a validade | Imediato. Na etapa 1, até 300 s só em leitura simultânea (RN-09) | "Até a validade" não é aceitável | RN-09, D2, D4 | ⬜ Pendente |
| D13 | Fornecedor externo, região e Política de Privacidade | Redis gerenciado na Microsoft; Upstash; não ligar | Mesma região da API, registrada. Política atualizada nos 3 idiomas antes de ligar | Publicação do L2 | RN-24 | ⬜ Pendente |
| D14 | Seção `MultiTierCache` no `appsettings.json` sem leitor | Manter; remover até a etapa 2 | Remover até a etapa 2 (`appsettings.json:245-270`) | Configuração sem leitor engana quem opera | Configuração | ⬜ Pendente |
| D15 | Troca de login limpa o cache do link? | Sim; aceitar até o TTL | Sim (`ExternalLoginAccountService.cs:457-463`) | Dado pessoal fica no link até o TTL, se não | CA-08 | ⬜ Pendente |

### 8.1 Confirmações do PO já registradas

Estas confirmações ficam como estão. Mostramos o que foi confirmado, o fato novo e o que pedimos ao PO. D2 e D3 não têm pedido pendente.

- **D2 e D3, confirmados em 25/12/2026:** tempo fixo no L2, igual para todos os links e definido no `appsettings.json`, com 60 min por padrão. Memória em 5 min. Motivo do PO: guardar pelo tempo do link eleva o custo de infraestrutura.
  - **Efeito em D11:** se a remoção no L2 falhar, a entrada pode ficar até 60 min no Redis. A checagem no banco é o que impede o acesso nesse intervalo.

- **D1, confirmado em 25/12/2026:** L2 ligado por padrão, com `CustomDistributed` ou `Redis`.
  - **Fato novo:** sem endpoint ou connection string, o provedor lança exceção (seção 6.3). Por isso a recomendação agora é Redis TCP com TLS e L2 desligado por padrão.
  - **Pedido:** reconfirmar a escolha do provedor e o padrão desligado.
- **D8, confirmado em 25/12/2026:** atualizar `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md`.
  - **Fato novo:** o guia documenta variáveis que nenhum código lê (`CacheConfig__Enabled`, `InstanceName`, prefixo `kcm:share:`).
  - **Pedido:** revisar o guia. A confirmação de atualização continua valendo.
- **D9, confirmado em 25/12/2026 para L1 e L2:** comprimir e cifrar com chave segregada.
  - **Fato novo:** o provedor Memory ignora compressão e cifra (`MemoryCacheProvider.cs:67-77`).
  - **Pedido:** reconfirmar como "só L2".

---

## 9. Critérios de aceite

Testes em NUnit, no padrão AAA. Cada CA tem um teste BE-T de mesmo número. Arquivos existentes: `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs`, `backend/Core/KinkConsentManager.Core.Tests/Infrastructure/TestCacheService.cs`, `backend/Core/KinkConsentManager.Core.Tests/Service/UserKinkChecklistServiceTests.cs`, `backend/Core/KinkConsentManager.Core.Tests/Service/AccountServiceTests.cs`. O teste de `ExternalLoginAccountService` ainda não existe e precisa ser criado (CA-08).

| CA | Critério | Regra | Teste | Onda |
|---|---|---|---|---|
| CA-01 | Acerto devolve `ExpiresAtUtc` igual ao do banco | RN-01, RN-07 | BE-T01 | CRC-F1 |
| CA-02 | Entrada vencida é removida e a resposta é 404, no L1 e no L2 | RN-05, RN-15 | BE-T02 | CRC-F1; E2 |
| CA-03 | No L1, o tempo é limitado pelo restante e link vencido não grava. No L2 (etapa 2), o tempo é o mesmo para todos os links e vem da configuração | RN-06, RN-15 | BE-T03 | CRC-F1; E2 |
| CA-04 | PATCH invalida depois de gravar | RN-03 | BE-T04 | CRC-F1 |
| CA-05 | Cancelamento depois do commit ainda invalida (fluxos 3, 5, 6, 9, 13, 14, 15 e 17) | RN-03 | BE-T05 | CRC-F2 |
| CA-06 | Falha em um token não impede os outros nem falha a operação (exclusão de conta e substituição) | RN-04, RN-12 | BE-T06 | CRC-F2 |
| CA-07 | POST que muda o status invalida (checklist que passa a incompleto; resposta 422) | RN-03 | BE-T07 | CRC-F2 |
| CA-08 | Troca de login invalida o link ativo | RN-03, D15 | BE-T08 | CRC-F2 |
| CA-09 | DELETE de link ou checklist com link vencido invalida o token | RN-03, RN-12 | BE-T09 | CRC-F2 |
| CA-10 | Nenhum `SetAsync` em fluxo de escrita | RN-02 | BE-T10 | CRC-F2 |
| CA-11 | Mesmo 404 em todos os casos de RN-11 | RN-11 | BE-T11 | CRC-F2 |
| CA-12 | Entrada de formato anterior ou prefixo antigo é ignorada | RN-08, RN-16, RN-21 | BE-T12 | CRC-F1; E2 |
| CA-13 | Remoção que falha no L2 não mantém o link revogado aberto (L2 falso que ignora a remoção; GET dá 404) | RN-14, RN-20 | BE-T13 | E2 |
| CA-14 | Escrita entre a leitura e o `Set` não serve dado antigo depois (gancho no repositório falso) | RN-14 | BE-T14 | E2 |
| CA-15 | Configuração ausente ou inválida desliga o L2 e a API sobe | RN-17 | BE-T15 | E2 |
| CA-16 | Token não aparece na chave nem no log, inclusive em falha | RN-13, RN-18, RN-23 | BE-T16 | E1 (revisão); E2 |
| CA-17 | Circuito abre após 3 timeouts; não abre por cancelamento nem por erro de decifragem | RN-19 | BE-T17 | E2 |
| CA-18 | Remoção tentada com circuito aberto e com cache desligado | RN-20 | BE-T18 | E2 |
| CA-19 | Valor no Redis ilegível, e lido com a chave da configuração | RN-22 | BE-T19 | E2 |
| CA-20 | Exclusão de conta com L2 fora: sucesso para a pessoa, erro no log e nenhum link abre | RN-12, RN-14 | BE-T20 | E2 |
| CA-21 | Com L2 fora, GET, POST, PUT, PATCH e DELETE respondem sem erro 500 | RN-10, RN-19 | BE-T21 | E2 |

**Notas:**

- RN-09 (revogação imediata com 1 réplica) não tem CA próprio. É verificada no roteiro manual de revogação: abrir o link, revogar e abrir de novo, com resposta 404 imediata.
- RN-21 (religar exige versão nova) é verificada no roteiro manual: religar o L2 e conferir que a entrada antiga não volta a servir.
- RN-24 é gate de publicação, verificado na revisão dos documentos.

### Ondas

| Etapa | Onda | Conteúdo | CA | Observação |
|---|---|---|---|---|
| 1 | CRC-F0 (opcional) | Desligar o cache por variável até a onda 1 | — | Só a pedido do PO. Usa `ChecklistSharing__Cache__Enabled=false` |
| 1 | CRC-F1 | Validade e PATCH: `ExpiresAtUtc` na entrada e no acerto; TTL = min(TTL, restante); invalidar no PATCH | CA-01 a CA-04, CA-12 | Fecha o achado da seção 12 de ProtecaoCompartilhamentoExportacao e PAE-20 e PAE-21 (seção 10). Sem migration, sem frontend |
| 1 | CRC-F2 | Invalidação robusta: `CancellationToken.None`; falha isolada; fluxo 8; troca de login; tokens vencidos; exclusão de conta | CA-05 a CA-11, CA-16 (revisão) | Atualizar `docs/ARCHITECTURE.md:267` e `docs/PROJECT_GUIDELINES.md:227` e o `docs/CHANGELOG.md` ao fechar |
| 1 | CRC-F3 | Reproduzir a corrida PATCH x regeneração; corrigir se confirmada; concorrência no link | — | Migration só a pedido do PO. Reproduzir antes de corrigir |
| 2 | CRC-L1 | Chave versionada com hash; checagem no banco; versão de prefixo | CA-14, CA-16 (chave) | Depende de D10 e D11 |
| 2 | CRC-L2 | Redis TCP com TLS, Polly, configuração e validação na subida | CA-13, CA-15 a CA-19 | Depende de D1, D2, D4 e D9 |
| 2 | CRC-L3 | Validação com L2 fora, privacidade e publicação | CA-20, CA-21; RN-24 | Depende de D13. Coordenar com E2EE |

Arquivos por onda, código e JSON completo ficam no [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md).

---

## 10. Interação com o link com chave (E2EE)

Citar as decisões da outra feature como "E2EE D14", para não confundir com as D desta feature.

- **Cópia campo a campo.** As colunas E2EE e `ExpiresAtUtc` precisam ir e voltar entre o banco e a entrada do cache (`docs/Features/ProtecaoAvancadaE2EE/PLANO_IMPLEMENTACAO_BACKEND.md:289`).
- **Entrada antiga.** Entrada gravada antes da mudança, sem `ExpiresAtUtc`, não pode ser servida. É descartada e relida (`docs/Features/ProtecaoAvancadaE2EE/PLANO_IMPLEMENTACAO_BACKEND.md:290`). Isso corrige a afirmação da 0.2 (seção 2).
- **Fragmento `#k=`.** Não chega ao servidor, então não tem efeito no cache.
- **Sem texto claro.** A entrada de link E2EE não contém respostas, perfil nem login. Assim, uma versão anterior da API que leia o L2 não tem o que servir.
- **Rollback.** Hoje o cache morre com o processo. Com L2, ele sobrevive à troca de versão. Por isso a chave leva o número do formato (RN-16). Ver também E2EE D14 (`docs/Features/ProtecaoAvancadaE2EE/LEVANTAMENTO_FUNCIONAL_TECNICO.md:717`).
- **Token E2EE.** Se o link E2EE for servido por um token próprio (`E2eePublicToken`), a chave do cache passa a ser esse token. Os métodos que devolvem tokens para invalidar coletam só `ShareToken` (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs:152`; `UserKinkChecklistRepository.cs:130-136`; `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRepository.cs:311-328`). Revogação e exclusão de conta não limpariam a entrada E2EE. Resolver antes de adotar essa opção.
- **Tamanho.** O envelope E2EE pode chegar a 512 KB. Isso pesa nos limites e no custo do L2. Considerar não levar E2EE ao L2.
- **Dedupe.** PAE-20 e PAE-21 são a mesma correção de CRC-F1 e CRC-F2. Fazer uma vez só (PAE-37 na feature E2EE).

---

## 11. Fora de escopo

- Camada L3 persistente (MongoDB ou CosmosDB).
- Configuração dinâmica por banco ou tenant.
- Fila ou worker em background para promoção.
- Pub/Sub entre instâncias para invalidar o L1 na hora. Sem isso, o L1 converge pelo TTL, e a checagem no banco cobre a revogação.
- Mudança de contrato HTTP, de i18n ou de layout.
- Migration, salvo pedido do PO.
- DELETE de link vencido responde sucesso, mas a linha e o snapshot de perfil continuam no banco (`backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs`). Vale avaliar sob LGPD em outra demanda.
- Limite de links: hoje é 1 no plano gratuito (`backend/Core/KinkConsentManager.Core/Service/Services/ChecklistSharePlanLimitService.cs:26-33`). Não há restrição de unicidade que impeça dois POSTs simultâneos de criarem dois links. Observação para plano pago futuro.

---

## 12. Pontos não confirmados

- **Comportamento do `ICacheService` do SDK em falha.** Não está claro se o serviço engole exceções. Se o fallback do L2 para memória fosse ativo, uma remoção poderia "ter sucesso" só na memória e o circuit breaker nunca veria a falha. Confirmar antes da etapa 2.
- **Equivalência entre a fonte do SDK e o pacote `20261216.2150.0`.** A fonte local e o pacote não foram comparados. Os fatos da seção 6.3 são da fonte local.
- **Regravação de token no banco.** O `UpdateAsync` do repositório chama `_dbSet.Update` (fonte do SDK `Infrastructure/EntityFrameworkCore/Repositories/GenericRepository.cs:100-101`), que marca todas as colunas. PATCH e regeneração simultâneos podem ressuscitar o token antigo, mas isso ainda não foi reproduzido. Reproduzir em CRC-F3.
- **Número de instâncias em produção.** O template de Container Apps fixa 1 réplica (`ci-cd/azure-container-apps/containerapp.template.yaml:66-67`). O guia de migração registra `minReplicas: 0` e `maxReplicas: 1` (`ci-cd/GUIA_MIGRACAO_FLYIO_RAILWAY_AZURE_DEVOPS.md:63`). Os arquivos divergem. A produção é App Service, e o número de instâncias dele não está no repositório. Valores reais das variáveis também não foram lidos.
- **Latência e volume da leitura pública.** Não há medição.
- **`UserKink` preenchido por rastreamento.** Não se sabe se algum fluxo de escrita carrega o `UserKink` por rastreamento do EF Core. Ver `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistRepository.cs:37-39`.
- **Fluxo 4 (substituição).** Não confirmado se o fluxo 3 sempre retorna antes. Confirmar antes de tratar o fluxo 4 como alcançável.
- **Captura de URL pelo Application Insights.** Não verificada. Não afeta a recomendação, porque o Redis TCP não usa URL.
- **Registro de `ICryptoService`.** Não se sabe se o serviço de cripto é registrado no DI da API. A queda para `SecuritySettings` pode ocorrer com ou sem o registro.
- **Timeout Pessimistic e conexão inicial.** Não se sabe se o timeout cobre a primeira conexão síncrona do Redis. Aquecer ou isolar e testar.
- **Região e condições do provedor L2.** Dependem de D13.
- **Texto do aceite.** Não se sabe se a cópia da Política no aceite exige nova versão.
- **`appsettings.Development.json`.** Não foi lido. Não entra no diff.
- **Dados de desempenho.** Nenhum número medido. Os valores de timeout (300 ms e 1000 ms) são pontos de partida.

---

## 13. Histórico de revisões

| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 25/12/2026 | Levantamento inicial baseado no `MultiTierCache` da fonte do SDK sobre `SmartCoreHub.Core.SDK` `20261216.2150.0` |
| 0.2 | 25/12/2026 | Inclusão da estratégia de compressão e criptografia sem dupla aplicação (chave segregada para L2), decisão `D9`, guia dedicado de App Service e atualização de `GUIA_VARIAVEIS_APP_SERVICE.md` |
| 0.3 | 25/12/2026 | Feature dividida em etapa 1 (correções do cache em memória) e etapa 2 (L2, condicional a D10). Fluxos 1 a 25 com ação, corrida e onda. Regras RN-01 a RN-24. Decisões D1 a D15, com D10 primeiro. Critérios CA-01 a CA-21 com testes BE-T01 a BE-T21. Fatos do SDK que mudam a 0.2. Correções de referências, versões e links. Arquivos, código e JSON movidos para o plano backend |
| 0.4 | 25/12/2026 | D2 e D3 confirmadas pelo PO: tempo fixo no L2 para todos os links (60 min por padrão, no `appsettings.json`) e 5 min na memória. RN-15, CA-02 e CA-03 ajustados |
