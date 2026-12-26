# Cache de Login por Usuário: o que mudou e por quê

**Data:** 25/12/2026  
**Situação:** implementado, testado e revisado. **Ligado por padrão** (`AuthIdentityLookup:Enabled = true`), por decisão do Product Owner em 25/12/2026. O texto da Política de Privacidade precisa sair na mesma publicação (seção 9).  
**Base:** alterações feitas sobre o commit `1ff00811`, ainda sem commit na data deste documento.  
**Documento relacionado:** [Levantamento funcional e técnico](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)

## 1. Resumo

O cache de login foi refeito para guardar **uma entrada por usuário**, identificada pelo id, por 30 minutos no Redis.

A principal mudança é de responsabilidade: **o banco sempre decide quem entra**. O cache só ajuda a montar a resposta do login, com os provedores vinculados e a situação do aceite dos Termos. Por isso, uma entrada antiga não permite o acesso de ninguém.

O ganho de tempo é pequeno (seção 7). O motivo para ligar este cache não deve ser velocidade.

## 2. Por que mudar

A versão anterior guardava até três cópias da conta (por login, por e-mail e por provedor), incluindo o hash da senha, e confiava nelas para autenticar. Os testes e a revisão encontraram estes problemas:

- a senha antiga era aceita por até 30 segundos em outra instância da API;
- um vínculo com o Google removido continuava entrando por outra instância;
- uma conta excluída causava erro 500 no login;
- a resposta vinda do cache trazia dados errados ou incompletos;
- quem conseguisse escrever no Redis poderia copiar a entrada de outra pessoa e entrar como ela.

### Decisões do Product Owner

| Decisão | Como foi atendida |
|---|---|
| Um cache por usuário, com o id na chave | Chave única `user:{id}` |
| Duração padrão de 30 minutos | 1800 segundos no Redis |
| Remover ao excluir a conta ou desvincular, também da memória | Remoção nos dois níveis, depois que o banco confirma |
| Login no mesmo instante da troca de senha pode regravar a senha antiga no banco | Risco aceito; não foi alterado |

## 3. Como funciona agora

### O que é guardado

| Guarda | Nunca guarda |
|---|---|
| Id do usuário | Senha ou hash da senha |
| Provedores vinculados (Google, Microsoft) | E-mail, login ou seus códigos de busca |
| Aceite dos Termos: tipo, versão, situação e data | Identificador da pessoa no provedor, IP e tokens |

O conteúdo é cifrado com AES-GCM no Redis. A chave gravada tem o formato `kcm:auth:v2:{sha256}`, então o id não aparece diretamente no painel. Como o id é um número sequencial, esse código não deve ser tratado como segredo.

### Duração

- **Redis:** 30 minutos.
- **Memória da API:** 30 segundos. Cada instância só consegue limpar a própria memória; um prazo longo faria as outras mostrarem dados antigos por mais tempo.

### Passo a passo do login

1. A API busca o usuário no banco e confere a senha ou o vínculo com o provedor.
2. Se o último acesso registrado tem menos de 15 minutos e existe entrada no cache, ela completa a resposta.
3. Caso contrário, a API lê a conta completa no banco, atualiza o último acesso quando necessário e grava a entrada.

Conta ainda não ativada nunca usa nem grava cache. Se o cache falhar, o login continua pelo banco.

### Quando a entrada é removida

- exclusão da conta;
- desvínculo de um ou de todos os provedores;
- novo vínculo;
- troca ou redefinição de senha;
- troca de login;
- ativação da conta;
- aceite dos Termos, mesmo que já estivesse aceito.

A remoção só acontece depois que o banco confirma a operação, e uma falha do Redis não desfaz o que já foi gravado.

## 4. Arquivos alterados e motivos

Caminhos a partir de `backend/Core/KinkConsentManager.Core/`, exceto o primeiro.

| Arquivo | O que mudou | Motivo |
|---|---|---|
| `backend/APIs/KinkConsentManager.API/appsettings.json` | Versão da chave `v2` e 1800 s no Redis | Aplicar os 30 minutos e ignorar entradas do formato antigo |
| `Domain/Interfaces/Repositories/IUserKinkRepository.cs` e `Infrastructure/Repositories/UserKinkRepository.cs` | Três consultas leves, sem vínculos nem Termos | Conferir a identidade no banco sem carregar o que o cache fornece |
| `Domain/Interfaces/Services/IAuthIdentityCacheService.cs` e `Infrastructure/Caching/AuthIdentityCacheService.cs` | Leitura, gravação e remoção pelo id | Trocar as três chaves por uma e retirar dados de credencial |
| `Service/Security/AuthIdentityCacheHelper.cs` (novo) | Regra dos 15 minutos e preenchimento da resposta | Usar a mesma regra no login por senha e no externo |
| `Service/Services/AuthenticationService.cs` | Login por senha conferido no banco | Recusar senha antiga; recusar também se ela mudar durante o login |
| `Service/Services/ExternalAuthenticationService.cs` | Vínculo conferido no banco | Impedir a entrada por vínculo removido |
| `Service/Services/AccountService.cs` | Remoção na troca de senha, na exclusão e no aceite dos Termos | Evitar dados antigos; impedir que a pessoa fique presa no pedido de aceite |
| `Service/Services/AuthenticationService.AccountRecovery.cs` | Remoção na ativação e na redefinição de senha | Remover mesmo se o encerramento das sessões falhar depois |
| `Service/Services/ExternalLoginAccountService.cs` | Remoção no vínculo, no desvínculo e na troca de login | Usar uma única remoção por usuário |
| `Infrastructure/Caching/SharedChecklistCacheStartupCheck.cs` | O perfil de login é verificado na subida | Mostrar erro de configuração ao iniciar, não no primeiro login |

Não houve migration nem mudança nas rotas ou no formato das respostas.

## 5. Situação dos 17 bloqueios anteriores

A numeração é a da [seção 8 do levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-bloqueios-para-ligar-authidentitylookup).

| Situação | Itens |
|---|---|
| **Resolvidos** | 1, 2, 3, 4, 10, 11, 12, 13, 14 e 16 |
| **Deixaram de existir** com o novo desenho | 5 e 17 |
| **Reduzido:** Redis fora do ar atrasa a troca de senha | 6: de cerca de 6,3 s para 2,2 s |
| **Permanece:** ganho de tempo pequeno | 7 |
| **Permanece, sem risco de acesso:** entrada antiga pode ser regravada | 9 (ver seção 8) |
| **Mitigado:** dependência opcional ausente desligaria a remoção sem aviso | 15: um teste falha se isso acontecer |
| **Em aberto:** decisões `D3` e `D6` | 8 (ver seção 9) |

## 6. Testes e revisão

| Verificação | Resultado |
|---|---|
| Build do backend | 0 erros e 0 avisos |
| Testes automáticos | 1503 aprovados (1347 Core + 156 API); eram 1453 |
| Revisão do código | Aprovada, sem bloqueios. Quatro observações foram corrigidas depois |
| Testes com PostgreSQL e Redis reais, em duas instâncias | Aprovados nos 12 cenários, com um Google simulado |

Resultados principais nos testes com banco e Redis reais:

- uma única chave por usuário, com 1800 segundos de duração e conteúdo ilegível;
- senha antiga, conta excluída e vínculo removido recusados nas duas instâncias;
- nenhum erro 5xx com o Redis pausado ou parado; ao voltar, a senha antiga e a conta excluída seguiram recusadas;
- com o cache desligado, nenhuma chave de login criada;
- links de compartilhamento funcionando como antes;
- nenhum dado pessoal ou segredo nos logs.

### Não verificado

- login com contas reais do Google e da Microsoft;
- telas do frontend;
- Redis de produção;
- se a cópia usada nesses testes já incluía os quatro ajustes finais da revisão. Eles foram confirmados pelos testes automáticos.

## 7. Desempenho medido

Tempo do login por senha (mediana de 20 tentativas):

| Situação | Tempo |
|---|---|
| Cache desligado | 120 a 124 ms |
| Ligado, sem entrada | 126 ms |
| Ligado, com entrada | 118 ms |

A conferência da senha ocupa a maior parte desse tempo.

Comandos no banco por login:

| Login | Desligado | Ligado, sem entrada | Ligado, com entrada |
|---|:---:|:---:|:---:|
| Senha (login ou e-mail) | 4 | 4 ou 5 | 4 |
| Google ou Microsoft | 6 | 6 | 3 |

Com o Redis fora do ar, o primeiro login em cada instância levou cerca de 1,4 s, a troca de senha 2,2 s e a exclusão da conta 2,1 s.

## 8. Limites conhecidos

- **Dados antigos na tela:** com duas ou mais instâncias, outra instância pode mostrar por até 30 segundos um vínculo já removido ou pedir os Termos de novo.
- **Entrada que sobra:** se o Redis estiver fora na hora da remoção, ou se houver um login no mesmo instante, a entrada antiga pode durar até 30 minutos, e mais 30 segundos na memória. Ela não dá acesso à conta e não contém senha nem e-mail.
- **Desligar e religar em menos de 30 minutos:** com o cache desligado, a remoção não alcança o Redis, e entradas antigas podem reaparecer até expirar.

## 9. Como ligar e desligar

### Antes de publicar em produção

1. Aprovar e publicar o texto da Política de Privacidade nos três idiomas (`D6`).
2. Confirmar no servidor a variável `MultiTierCache__Defaults__Protection__CryptographyKey`. O login não usa a variável antiga, `ChecklistSharing__MultiTierCache__Protection__CryptographyKey`.
3. Confirmar o uso da mesma chave de criptografia do cache geral (`D3`). Foi a opção implementada, por não exigir um segredo novo e porque a entrada não contém credencial.
4. Testar com o Redis de produção.

### Variáveis

| Objetivo | Variável |
|---|---|
| Ligar o cache de login | `MultiTierCache__Profiles__AuthIdentityLookup__Enabled=true` |
| Desligar o cache de login | `MultiTierCache__Profiles__AuthIdentityLookup__Enabled=false` |
| Desligar só o Redis, em todos os caches | `MultiTierCache__Defaults__L2Distributed__Enabled=false` |
| Desligar todos os caches | `MultiTierCache__Defaults__Enabled=false` |

### Como conferir

Depois de um login, deve aparecer no Redis uma chave começando com `kcm:auth:v2:`. Os links de compartilhamento usam `kcm:share:v3:`.

## 10. Correções do Sonar no mesmo dia

Antes deste trabalho, 23 issues do Sonar foram corrigidas no commit `1ff00811`, sem mudança de comportamento: 20 no backend e 3 no frontend.

- **Motivo:** reduzir a complexidade de funções difíceis de manter, remover código sem uso e seguir as regras de tipo e de quantidade de parâmetros.
- **Onde:** login, configuração do Redis, serviço de conta, salvamento automático, importação de rascunho e respostas padrão do perfil.
- **Testes:** 8 novos no backend e 16 no frontend, que ficou com 2604 aprovados.

O fechamento das issues depende da próxima análise do Sonar.
