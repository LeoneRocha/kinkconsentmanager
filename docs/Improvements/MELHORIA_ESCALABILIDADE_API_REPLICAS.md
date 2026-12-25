# Melhoria: API pronta para várias réplicas e load balancer

**Status:** ⬜ levantamento, sem implementação
**Data:** 25/12/2026
**Origem:** pedido do Product Owner (PO) para escalar a API com containers replicados atrás de um load balancer.
**Documentos relacionados:** [levantamento do Azure Container Apps](../Features/done/ApiAzureContainerApps/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (RT-04, RT-08, RT-09, RT-10, R-02 e R-03) e [passo a passo no Azure](../Features/done/ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md).

## 1. Resumo

**A API ainda não está pronta para mais de uma réplica.** Sessão, checklists e perfis ficam no PostgreSQL e já funcionam em qualquer cópia. Quatro pontos impedem ligar a segunda réplica:

1. A renovação simultânea pode encerrar todas as sessões da pessoa. Isso pode acontecer **mesmo com uma réplica**.
2. O login com redirecionamento (Microsoft, e Google nesse modo) depende de dados guardados em uma única cópia.
3. Um link compartilhado revogado pode continuar abrindo por até 5 minutos nas outras cópias.
4. Atrás do load balancer, a API precisa enxergar o IP real de quem acessa. Sem isso, todos dividem o mesmo limite de tentativas.

Até a conclusão das ondas 1 a 3 e do teste da seção 9, mantenha `minReplicas = 1` e `maxReplicas = 1`.

**Base desta avaliação:** leitura do código e da configuração versionada. Nada foi testado com duas cópias, e a configuração atual do Azure não foi consultada.

## 2. Objetivo e escopo

**Objetivo:** qualquer réplica atende qualquer requisição, sem sessão fixa (*sticky session*), e a queda de uma cópia não desconecta ninguém.

**Fora do escopo:**

- migrar para Kubernetes (AKS);
- escalar o PostgreSQL ou usar réplicas de leitura;
- mudar a hospedagem do frontend;
- mudar os limites de plano, a política de senhas ou os provedores de login.

## 3. Situação atual

| Parte | Pronta? | Situação |
|---|---|---|
| Login por e-mail e senha | ✅ | O refresh token fica no banco, só em hash. |
| Validação do acesso | ✅ | Qualquer cópia valida o JWT, com o mesmo `TokenConfigurations:Secret`. |
| Checklists e perfis | ✅ | Ficam no banco, com concorrência otimista (`Version`). |
| Dados criptografados | ✅ | As chaves `KcmCrypto` vêm da configuração e precisam ser iguais em todas as cópias. |
| Imagem de container | ✅ | Dockerfile com usuário não-root, porta 8080 e `HEALTHCHECK`. |
| Conexões com o banco | ✅ | Até 10 por cópia. Falta conferir o limite do servidor (seção 4.6). |
| Tarefas em segundo plano | ✅ | Podem rodar em mais de uma cópia (seção 4.7). |
| Renovação simultânea da sessão | ❌ | Seção 4.1. |
| Login com redirecionamento | ❌ | Seção 4.2. |
| Revogação de link compartilhado | ❌ | Seção 4.3. |
| IP real atrás do load balancer | ❌ | Seção 4.4. Depende de configuração, não de código. |
| Limite de tentativas | ⚠️ | Seção 4.5. A contagem é por cópia. |
| Migrations na subida | ⚠️ | Seção 4.8. Devem sair do início da API em produção. |

## 4. Problemas encontrados

### 4.1 Renovação simultânea da sessão (prioridade alta)

**Onde:** [`AuthenticationService.RefreshTokenAsync`](../../backend/Core/KinkConsentManager.Core/Service/Services/AuthenticationService.cs#L291) e [`auth.service.ts`](../../frontend/src/app/core/services/auth.service.ts).

O refresh token muda a cada uso. Se um token já trocado for apresentado de novo, a API entende como roubo e revoga **todas** as sessões ativas da pessoa. Não há tolerância para repetições legítimas:

- **duas abas recarregadas juntas:** as duas enviam o mesmo cookie, e a segunda chega com o token já trocado;
- **F5 repetido muito rápido:** o servidor troca o token, mas o navegador cancela a resposta e fica com o cookie antigo.

A leitura do token e a troca não estão sob a mesma trava. Se as duas chamadas lerem o token antes da troca, ambas podem criar uma sessão nova. O resultado depende de milissegundos, e mais réplicas aumentam a chance. No frontend, a proteção contra chamadas repetidas vale só dentro da mesma aba.

**Impacto:** a pessoa é desconectada de todos os aparelhos sem motivo.

### 4.2 Login com redirecionamento (bloqueia a segunda réplica)

**Onde:** [`WebApplicationBuilderServicesConfigure`](../../backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs) (`InMemoryExternalRedirectCodeStore` e `AddFileSystemDataProtection`).

- **Código de retorno:** fica na memória da cópia que recebeu o callback, por 60 segundos. Se a troca do código cair em outra cópia, a API responde 401.
- **Chaves do Data Protection:** ficam no disco do container (`DataProtection__KeysPath`). O login da Microsoft usa essas chaves para proteger o estado da ida e volta. Se o retorno cair em outra cópia, ela não consegue lê-lo.

As chaves também se perdem quando o container é recriado, o que afeta quem estiver no meio do login durante uma publicação.

O login Google em janela (*popup*), que é o padrão do botão, não usa esse caminho.

**Impacto:** falhas intermitentes no login da Microsoft e do Google com redirecionamento.

### 4.3 Link compartilhado revogado (bloqueia a segunda réplica, LGPD)

**Onde:** [`SharedChecklistCacheService`](../../backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs) e `UserKinkChecklistService.GetSharedByTokenAsync`.

O checklist público fica na memória de cada cópia por 5 minutos. Ao revogar, só a cópia que atendeu o pedido limpa o cache. As outras continuam entregando o conteúdo até o prazo acabar. O mesmo vale para a exclusão da conta e para "Iniciar novo".

Mesmo com uma réplica, um link que vence enquanto está no cache pode abrir até o fim dos 5 minutos.

**Impacto:** dados sensíveis visíveis depois que a pessoa retirou o acesso.

### 4.4 IP real atrás do load balancer (configuração)

**Onde:** seção `ForwardedHeaders` do [`appsettings.json`](../../backend/APIs/KinkConsentManager.API/appsettings.json), com `KnownProxies` e `KnownNetworks` vazios.

Os limites de tentativas são contados por IP. Sem a rede do load balancer declarada, a API enxerga o IP dele, e todas as pessoas dividem o mesmo limite. A política `Auth` permite 10 chamadas por minuto e também cobre a renovação da sessão. Com poucas pessoas ativas, isso já geraria erros 429.

O [passo a passo no Azure](../Features/done/ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md) (5.2.1) prevê `ForwardedHeaders__KnownNetworks__0 = 100.64.0.0/10`. O item ACA-17b do checklist daquela feature ainda está aberto.

Se houver Cloudflare na frente, há dois intermediários. É preciso confirmar que o IP final é o da pessoa e que um cabeçalho falso não é aceito.

### 4.5 Limite de tentativas por cópia

A contagem fica na memória. Com N cópias, o limite real pode chegar a N vezes o configurado: 10 logins por minuto viram até 30 com três cópias.

Não impede começar com duas, mas reduz a proteção contra tentativas em massa.

### 4.6 Conexões com o banco

`PerformanceTuning:PostgreSqlPooling:MaximumPoolSize` é 10 por cópia:

| Réplicas | Conexões no máximo |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 5 | 50 |

Durante uma publicação, as cópias antigas e as novas convivem, e o total pode dobrar por alguns minutos. **Falta conferir** o limite do PostgreSQL contratado e se há um pooler no caminho.

### 4.7 Tarefas em segundo plano

| Tarefa | Em várias cópias |
|---|---|
| Limpeza de refresh tokens | Segura. O intervalo mínimo é por cópia, então pode rodar mais vezes, mas apagar um registro já apagado não tem efeito. |
| Conversão do formato das respostas | Desligada por padrão. A gravação confere a versão do registro. Se for ligada, use uma única cópia para não repetir trabalho. |
| Migração de dados | Desligada por padrão. Tem trava no banco (`AdvisoryLockKey`). |

### 4.8 Migrations na subida

`Database:SkipInitialization` é `false` na configuração versionada, então cada cópia tenta preparar o banco ao iniciar. Em produção, com várias cópias, o correto é `Database__SkipInitialization=true` e a migration aplicada uma vez, antes da publicação. Como cópias antigas e novas convivem durante a troca, cada migration precisa funcionar com as duas versões da API.

## 5. Requisitos

### Funcionais

| ID | Requisito |
|---|---|
| RF-01 | Recarregar várias abas, ou recarregar repetidamente, não desconecta a pessoa. |
| RF-02 | O reuso de um token fora da tolerância continua revogando todas as sessões. |
| RF-03 | O login Microsoft e o Google com redirecionamento terminam em qualquer réplica. |
| RF-04 | Um link revogado, vencido, substituído ou de conta excluída deixa de abrir em todas as réplicas na requisição seguinte. |
| RF-05 | A queda de uma réplica não encerra sessões nem perde dados já confirmados. |

### Técnicos

| ID | Requisito |
|---|---|
| RT-01 | Nenhum estado necessário a outra requisição fica só na memória ou no disco de uma cópia. |
| RT-02 | Sem sessão fixa no load balancer. |
| RT-03 | Tokens e códigos de uso único guardados só em hash. Nenhum token em texto no banco nem em log. |
| RT-04 | Chaves do Data Protection compartilhadas e criptografadas em repouso. |
| RT-05 | `TokenConfigurations` e `KcmCrypto` iguais em todas as réplicas, vindos de segredos do ambiente. |
| RT-06 | Limite de tentativas contado pelo IP real da pessoa. |
| RT-07 | Migrations fora da subida da API em produção, compatíveis com a versão anterior. |
| RT-08 | Verificação de vida em `/health` e de prontidão em `/ready`. |
| RT-09 | `maxReplicas × MaximumPoolSize`, dobrado para a publicação, abaixo do limite do banco. |

## 6. Solução proposta

### 6.1 Renovação simultânea

- **Backend:** ler e trocar o token sob a mesma trava. O projeto já tem [`UserKinkRowLock`](../../backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRowLock.cs) para serializar por usuário.
- **Backend:** aceitar por poucos segundos o token que acabou de ser trocado, emitindo uma nova sessão. Fora desse intervalo, vale a regra atual de roubo. Token revogado por logout, troca de senha ou exclusão **nunca** entra na tolerância.
- **Frontend:** as abas renovam uma por vez, com `navigator.locks`, mantendo o comportamento atual se o navegador não oferecer o recurso.

**Cuidado:** a limpeza guarda só 2 tokens revogados e 3 ativos por pessoa (`RefreshTokenCleanup`). As sessões criadas na tolerância não podem derrubar outro aparelho.

### 6.2 Login com redirecionamento

| Opção | Vantagem | Desvantagem |
|---|---|---|
| **A. PostgreSQL (recomendada)** | Sem serviço novo | Exige uma migration |
| B. Redis | Bom para dados curtos; também serve ao limite de tentativas | Custo e mais um serviço para manter |
| C. Sessão fixa no load balancer | Sem código | Falha quando a cópia cai ou é trocada; não atende RT-01 |

Na opção A:

- **Código de retorno:** guardar o hash do código, a pessoa e a validade, com consumo único e atômico. A sessão é emitida só na troca, para não gravar tokens no banco.
- **Chaves do Data Protection:** guardar no banco, criptografadas. Alternativa: Azure Blob Storage com Key Vault.

O contrato do SDK para o código de retorno (`Store` e `TryConsume`) é síncrono. O plano precisa decidir entre ajustar o SDK ou usar um contrato próprio.

### 6.3 Link compartilhado

Conferir no banco, a cada acesso, se o link ainda vale, e usar o cache só para o conteúdo. É uma consulta curta pelo token.

**Medida imediata, sem código:** `ChecklistSharing__Cache__Enabled=false`. Todo acesso passa a ler o banco, e a revogação vale na hora em qualquer cópia.

### 6.4 Limite de tentativas

Começar pela configuração do IP real (4.4). Depois, com mais de duas cópias, escolher entre aplicar o limite no Cloudflare ou usar um contador compartilhado em Redis. O limite por cópia continua como segunda barreira.

## 7. Configuração sugerida no Azure Container Apps

O Container Apps já inclui o load balancer. Valores iniciais, a ajustar pelo uso real:

| Item | Hoje (planejado) | Depois das ondas 1 a 3 |
|---|---|---|
| `minReplicas` | 1 | 2 |
| `maxReplicas` | 1 | 4 |
| Regra para escalar | nenhuma | HTTP, 50 acessos simultâneos por réplica |
| Sessão fixa | desligada | desligada |
| Vida / prontidão | `/health` / `/ready` | `/health` / `/ready` |
| `Database__SkipInitialization` | `true` | `true` |
| `ForwardedHeaders__KnownNetworks__0` | pendente (ACA-17b) | configurado e conferido |

Duas réplicas ligadas o tempo todo aumentam o custo. O valor precisa ser estimado antes da decisão D-05.

**Por que não Kubernetes agora:** há uma API e um banco. O AKS traria cluster, rede e atualizações para manter, sem ganho para esse tamanho. A mesma imagem poderá ser usada nele se a necessidade surgir.

## 8. Ondas

| Onda | Entrega | Migration | Libera |
|---|---|---|---|
| 0 | Conferir no Azure: réplicas ativas, IP real, limite do banco e `SkipInitialization` | Não | Dados para as demais ondas |
| 1 | Renovação simultânea (4.1) | Não prevista: `ReplacedByTokenHash` e `RevokedAtUtc` já existem | Corrige um risco que já existe hoje |
| 2 | Revogação imediata de links (4.3) | Não | Proteção de dados em várias cópias |
| 3 | Código de retorno e chaves compartilhadas (4.2) | Sim | Login externo em várias cópias |
| 4 | Teste com duas cópias e load balancer, em ambiente isolado | Não | **Ligar a segunda réplica** |
| 5 | Limite de tentativas compartilhado (4.5) | Não | Crescer além de duas ou três cópias |

As migrations só são aplicadas com pedido expresso do PO, por `dotnet ef database update`.

## 9. Critérios de aceite do teste com duas cópias

Ambiente: duas cópias da mesma imagem, um load balancer sem sessão fixa e um PostgreSQL descartável.

- [ ] Login em uma cópia e uso normal na outra.
- [ ] 20 recargas seguidas e 5 abas recarregadas juntas, sem perder a sessão.
- [ ] Token antigo usado depois da tolerância: todas as sessões revogadas.
- [ ] Logout e troca de senha: o token anterior é recusado nas duas cópias, inclusive dentro da tolerância.
- [ ] Login Microsoft e Google com redirecionamento, com ida e retorno forçados em cópias diferentes.
- [ ] Código de retorno usado duas vezes ao mesmo tempo nas duas cópias: só um funciona.
- [ ] Link aberto nas duas cópias e depois revogado: 404 nas duas na requisição seguinte. Repetir com link vencido e conta excluída.
- [ ] Uma cópia encerrada durante o uso: a sessão continua e nada confirmado se perde.
- [ ] Limite de tentativas contado por pessoa, e não pelo IP do load balancer.
- [ ] Cabeçalho de IP falso enviado pelo cliente: ignorado.
- [ ] Total de conexões dentro do limite, inclusive durante uma publicação.
- [ ] Logs sem tokens, códigos, e-mails ou respostas.

## 10. Riscos

| ID | Risco | Mitigação |
|---|---|---|
| R-01 | A tolerância na renovação abre espaço para um token roubado | Janela de poucos segundos, só para token trocado, com registro em log sem dados pessoais |
| R-02 | Chaves do Data Protection expostas no banco | Criptografia em repouso (RT-04) |
| R-03 | Segredos diferentes entre cópias derrubam sessões e impedem ler dados | Mesma fonte de segredos e verificação na publicação |
| R-04 | Mais leituras no banco pelos links | Consulta curta por token, que já tem índice no banco |
| R-05 | Conexões esgotadas ao escalar | RT-09 e alerta de uso |
| R-06 | Custo maior com duas cópias fixas | Estimar antes e acompanhar o primeiro mês |

## 11. Decisões pendentes do PO

| ID | Decisão | Recomendação |
|---|---|---|
| D-01 | Corrigir a renovação simultânea antes das demais ondas? | Sim, pois o risco já existe com uma réplica |
| D-02 | Onde guardar código de retorno e chaves? | PostgreSQL (opção A) |
| D-03 | Desligar o cache de links até a onda 2? | Sim, se a segunda réplica for ligada antes dela |
| D-04 | Limite de tentativas no Cloudflare ou em Redis? | Cloudflare primeiro, se já estiver na frente da API |
| D-05 | Manter no mínimo duas réplicas ligadas? | Sim, após a onda 4 e a estimativa de custo |

## 12. Próximo passo

Com as decisões acima, o `arquiteto` detalha o plano por onda. Nenhum código ou recurso do Azure muda antes da aprovação do PO.
