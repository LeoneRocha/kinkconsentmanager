# Segurança da API e do site — explicação para leigo (passo a passo)

**Projeto:** KinkConsentManager  
**Data:** 12/12/2026  
**Para quem:** quem precisa entender *o que está em jogo* e *em que ordem fazer*, sem ser especialista.  
**Documento técnico (detalhes de código, rotas e configuração):** [MELHORIAS_SEGURANCA_API.md](./MELHORIAS_SEGURANCA_API.md)  
**Criar o Container Apps no Azure:** [PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md](../../ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md)

> Nada disto está sendo implementado só por este texto. É um mapa. Cada etapa só começa quando o produto pedir.

---

## 1. O que é o “site” e o que é a “API”

Pense no produto como um restaurante:

- **O site** (`kinkconsentmanager.com`) é o salão: a página que a pessoa abre no celular ou no computador. Ali ela preenche o checklist, troca idioma, exporta PDF. No uso sem conta, isso acontece **no próprio aparelho**. Hoje o site mora no **Azure Static Web Apps**. Isso **não muda** neste plano.
- **A API** é a cozinha dos fundos: login, cadastro, “salvar na nuvem”, “gerar link de compartilhamento”, “abrir o link que alguém me mandou”. O site *pede* coisas à API. Hoje a cozinha mora no **Azure App Service**, num endereço do tipo `….azurewebsites.net`. O plano inclui **mudar só a API** para **Azure Container Apps**. O site continua no Static Web Apps.

Um **bot** é um programa que finge ser visitante e dispara milhares de pedidos por minuto. Ele pode atacar o salão (o site) ou a cozinha (a API). Os dois podem cair; a cozinha cai mais fácil porque cada pedido pode consultar o banco de dados.

---

## 2. O que já está protegido (e o que isso *não* resolve)

Já existem cadeados:

- Para salvar checklist na nuvem ou ver o perfil, a pessoa precisa estar **logada**. Sem login, a API recusa.
- A senha não fica gravada em texto claro.
- Há um **teto geral** de pedidos por minuto, um teto menor no login com Google/Microsoft, e um limite de tamanho do pedido (1 MB).
- O site tem regras de segurança no navegador (CSP).

Isso protege **os dados da conta**. Não impede um bot de **bater na porta mil vezes**. Cada recusa (“você não está logado”) ainda gasta energia do servidor. Se o volume for alto, o site ou a API ficam lentos ou fora do ar para as pessoas de verdade.

Outro ponto: o “CORS” (lista de sites autorizados no navegador) vale para o Chrome/Firefox. Um bot ou o Postman **ignoram** essa lista. Por isso CORS sozinho não é um porteiro.

---

## 3. O que precisamos (em linguagem simples)

1. **Dificultar achar e atacar a cozinha** pelo endereço cru da Azure (`azurewebsites.net` hoje; `azurecontainerapps.io` depois da mudança de casa da API).
2. **Colocar um porteiro na frente** do site e da API, de preferência com custo perto de **R$ 0** (Cloudflare).
3. **Limitar quantas vezes** a mesma origem pode tentar login, cadastro, “esqueci a senha” e abrir link compartilhado.
4. **Não gastar mais servidor** só para “aguentar o ataque”: isso aumenta a conta e o ataque escala junto.
5. **Mudar a API de casa:** do App Service para o **Azure Container Apps**, com o site **ainda** no Static Web Apps.
6. **Manter o produto funcionando** para quem usa de verdade: entrar, salvar, compartilhar, ver o link.

O checklist local (sem conta) continua no aparelho. A nuvem só entra quando a pessoa escolhe conta, sync ou share.

---

## 4. Analogia das camadas (da mais externa para a mais interna)

```text
Visitante ou bot
      │
      ▼
[1] Porteiro na rua  →  Cloudflare (DNS + proteção gratuita)
      │
      ▼
[2] Senha da porta dos fundos  →  só quem passou pela Cloudflare entra na API
      │
      ▼
[3] Regras dentro da cozinha  →  “no máximo N tentativas de login por minuto”
      │
      ▼
[4] Tamanho da panela  →  limites já existentes (conexões, banco, cache do link)
      │
      ▼
[5] Casa nova da cozinha  →  API no Azure Container Apps
      (o salão / site continua no Static Web Apps)
```

Fazer só a camada 3 sem a 1 e a 2 deixa o bot bater direto no endereço da Azure. Fazer só a 1 sem a 2 deixa quem descobrir o endereço antigo furar o porteiro. Mudar a API para Container Apps **sem** o porteiro só troca o endereço da porta dos fundos.

---

## 5. Passo a passo gradual

Cada passo é independente o bastante para parar, testar e só então seguir.

### Passo 0 — Entender o que está acontecendo (só olhar, sem mudar o ar)

**Por quê:** evitar “consertar” no escuro.

**O que fazer:**

1. Olhar os registros do servidor: quais endereços da API mais aparecem, de quais redes, com que frequência.
2. Se alguém testou no Postman, anotar **a rota exata** (exemplo: login ou checklist), **o código da resposta** (200, 401, 429…) e se havia **login** no pedido.
3. Confirmar que o “exame de saúde” da Azure (`/health`) continua acessível para a própria Azure. Esse exame **não** passa pelo porteiro da Cloudflare.

**Como saber que o passo fechou:** existe uma lista curta: “o que mais bate na API” e “o teste do Postman foi nesta rota, com este resultado”.

**Custo:** R$ 0. **Risco para o usuário:** nenhum (só leitura).

---

### Passo 1 — Colocar a Cloudflare na frente (ainda sem mudar código da API)

**Por quê:** a Cloudflare é a primeira barreira gratuita. Ela recebe o tráfego da internet e só então encaminha para o site e para a API. Bots genéricos e picos simples batem nela antes de chegar na Azure.

**O que fazer, em ordem:**

1. Passar o DNS do domínio `kinkconsentmanager.com` para a Cloudflare (plano gratuito).
2. Ligar o “proxy” (nuvem laranja) no site.
3. Criar um endereço amigável da API, por exemplo **`api.kinkconsentmanager.com`**, também com proxy, apontando para a casa atual da API (App Service) até o dia da mudança para Container Apps.
4. Trocar no site o endereço da API: em vez do `azurewebsites.net`, usar `https://api.kinkconsentmanager.com`.
5. Atualizar os cadastros do Google e da Microsoft (endereços de retorno do login) e a lista de origens autorizadas do site.
6. Testar com uma pessoa real: abrir o site, entrar, salvar, gerar link, abrir o link.

**Como saber que o passo fechou:** o site e o login funcionam pelo domínio do produto; a Cloudflare mostra o tráfego.

**Custo:** plano Free da Cloudflare. **Cuidado:** um erro de DNS tira o site do ar até corrigir. Por isso o teste do item 6 é obrigatório.

**Ainda falta:** quem souber o endereço antigo `azurewebsites.net` ainda consegue falar com a API direto, pulando a Cloudflare.

---

### Passo 2 — Fechar a porta dos fundos (endereço cru da Azure)

**Por quê:** o endereço da Azure é público e hoje está até no JavaScript do site. Sem este passo, o porteiro da rua é contornável. Depois da mudança de casa, o mesmo furo existe no endereço `….azurecontainerapps.io`.

**Ideia:**

- Um **Worker** gratuito da Cloudflare fica em `api.kinkconsentmanager.com`.
- Ele encaminha o pedido para a casa da API (App Service agora; Container Apps depois) e coloca um **cabeçalho secreto** (um nome combinado, por exemplo `X-Origin-Verify`, com uma senha longa).
- A API, em produção, **só aceita** pedidos que tragam essa senha.
- Quem chama o endereço cru da Azure em `/api/...` sem a senha recebe recusa, sem consultar o banco.
- A senha fica só na Cloudflare e nas configurações da Azure. **Não** vai para o site, **não** vai para o Git.

**Exceção obrigatória:** o `/health` (e o `/ready`) que a Azure usa para saber se o aplicativo está vivo continua liberado. Senão a própria Azure acha que a API caiu. Isso vale no App Service e no Container Apps.

**Como testar:**

| Tentativa | Resultado esperado |
|---|---|
| Abrir o site e fazer login | Funciona |
| Postman em `api.kinkconsentmanager.com` com senha errada de usuário | A API responde (ex.: 401), porque o Worker colocou o cabeçalho |
| Postman direto no endereço cru da Azure (`azurewebsites.net` ou, depois, `azurecontainerapps.io`) | Recusa (403) |
| Exame `/health` da Azure | Continua “ok” |

**Custo:** Worker no plano Free (há um teto diário de pedidos; o tráfego atual cabe). **Cuidado:** se o Worker cair ou a senha divergir, a API “some” para o site. Ter o valor da senha anotado em local seguro e um plano de rollback (desligar a exigência do cabeçalho).

---

### Passo 3 — Limites mais justos *dentro* da API

**Por quê:** mesmo com porteiro, um visitante (ou um bot que passou) não pode tentar login mil vezes por minuto.

Hoje o login por e-mail/senha, o cadastro, o “esqueci a senha” e o link compartilhado usam sobretudo o **teto geral** (cerca de 100 pedidos por minuto). O login Google/Microsoft já tem um teto menor (cerca de 10 por minuto).

**O que fazer (quando o produto autorizar a Onda 7):**

1. Teto baixo e próprio para login, cadastro, renovar sessão e recuperação de senha (algo como 5 a 10 por minuto por origem).
2. Teto próprio para abrir link compartilhado (algo como 20 a 30 por minuto). Quem tem o link válido ainda consegue ver; o abuso em massa passa a ser cortado.
3. Quando estourar o teto, responder “tente de novo daqui a pouco” (código 429), em vez de processar tudo.
4. Esconder a documentação técnica da API (Swagger) fora do ambiente de desenvolvimento.
5. Não gravar nos logs o token do link, e-mail ou conteúdo do checklist.

**Como saber que o passo fechou:** muitas tentativas seguidas de login ou de abrir links recebem 429; um uso normal continua ok.

**Custo:** tempo de desenvolvimento e testes. Sem mensalidade nova.

---

### Passo 3b — Mudar a API para Azure Container Apps (o site fica onde está)

**Por quê:** hoje a API roda no **App Service** e o site no **Static Web Apps**. O plano é a API passar a rodar em **container** no **Azure Container Apps**. O site **não** sai do Static Web Apps. Isso organiza o deploy, permite voltar uma versão anterior com mais facilidade e combina com o porteiro da Cloudflare. Sozinho, **não** impede bot: o endereço novo da Azure também precisa ficar atrás de `api.kinkconsentmanager.com` e da senha do passo 2.

**O que fazer, em ordem (sem desligar o App Service no primeiro dia):**

1. Empacotar a API no container que o projeto já sabe gerar (porta 8080, exame `/health`).
2. Guardar a imagem num registro da Azure.
3. Criar o Container Apps e copiar para lá as **mesmas senhas e configurações** que hoje estão no App Service da API (banco, login, chaves). Nada disso vai para o Git. Inclua `ForwardedHeaders__KnownNetworks__0` = `100.64.0.0/10`, para a API reconhecer HTTPS atrás do Container Apps e o login Microsoft enviar `redirect_uri` em `https://`. O clique a clique está no [passo a passo do Container Apps](../../ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md), seção 5.2.1.
4. Ligar o exame de saúde (`/health` e `/ready`).
5. Começar com **uma** cópia da API sempre ligada. Várias cópias ao mesmo tempo, hoje, podem quebrar o login Google/Microsoft (o “código temporário” fica só na memória de uma máquina).
6. Testar no endereço temporário do Container Apps: entrar, salvar, gerar link, abrir o link.
7. Quando estiver verde, apontar `api.kinkconsentmanager.com` para o Container Apps (a Cloudflare continua na frente). Em seguida, no Container App, **Rede → Ingresso → Restrições de IP**, liberar só as faixas IPv4 oficiais da Cloudflare. O passo a passo está em [RESTRINGIR_API_CLOUDFLARE_E_DOMINIO.md](../../ApiAzureContainerApps/RESTRINGIR_API_CLOUDFLARE_E_DOMINIO.md). O Static Web Apps não tem IP fixo para essa regra: a chamada da API sai do navegador e, com a Cloudflare na frente, a origem vê o IP da Cloudflare.
8. Atualizar a publicação automática (hoje ela manda a API para o App Service).
9. Observar alguns dias. Só então desligar o App Service da API. Se algo falhar, apontar de volta para o App Service.

**O site:** continua no Static Web Apps. Nenhuma mudança de “casa” do frontend neste passo.

**Custo:** o Container Apps tem uma franquia gratuita mensal e depois cobra pelo uso. Deixar uma cópia sempre ligada custa mais do que “dormir” quando ninguém usa, mas evita o login ficar lento na primeira visita. Medir a conta no primeiro mês **antes** de desligar o App Service. A Cloudflare do passo 1 continua no desenho de R$ 0.

**Como saber que o passo fechou:** o site abre no Static Web Apps; login, nuvem e link funcionam; a API de produção responde pelo Container Apps; o App Service antigo pode ser desligado com rollback combinado.

---

### Passo 4 — Cuidar do site como “vitrine”, separado da cozinha

**Por quê:** o site continua no **Static Web Apps**. Um flood só na página inicial não lê o checklist das pessoas (ele está no aparelho), mas pode esgotar o plano de hospedagem do site.

**O que fazer:**

1. Manter a Cloudflare também no hostname do site (Static Web Apps).
2. Continuar as regras atuais: página inicial sem cache eterno; arquivos com hash podem ficar em cache.
3. Na página do link compartilhado, evitar que o endereço do link vaze para outros sites (cabeçalhos de privacidade) — melhoria opcional, já mapeada em outra trilha.

**Como saber que o passo fechou:** o site abre normalmente; picos simples são absorvidos na borda.

---

### Passo 5 — Só se ainda houver abuso: captcha no cadastro/login

**Por quê:** captcha (por exemplo Cloudflare Turnstile) atrapalha robôs em formulários. Também atrapalha um pouco a pessoa. Por isso fica **depois** dos passos 1 a 3.

**Onde faria sentido:** cadastro, login por senha, “esqueci a senha”.  
**Onde não colocar de primeira:** abrir o link compartilhado (quem recebeu o link precisa ver o conteúdo sem cadastro).

---

### Passo 6 — O que deixar para depois (ou pagar, se um dia precisar)

| Ideia | Quando considerar |
|---|---|
| Guardar a sessão de outro jeito no navegador (Onda 8) | Privacidade no aparelho; **não** é a defesa principal contra bot derrubar o servidor |
| Azure Front Door / firewall pago | Se o plano gratuito + Worker não aguentarem um ataque grande |
| Aumentar o plano do App Service ou o número máximo de cópias no Container Apps | Último recurso de capacidade, depois da borda e dos limites |
| Várias cópias da API ao mesmo tempo | Só depois de guardar em lugar compartilhado o código temporário do login externo e as chaves internas |

---

## 6. Ordem recomendada (resumo de uma página)

1. **Olhar os logs** e o resultado de qualquer teste no Postman.  
2. **Cloudflare** no site (Static Web Apps) e em `api.kinkconsentmanager.com`.  
3. **Trocar** o endereço da API no site e nos logins Google/Microsoft.  
4. **Worker + senha no cabeçalho**, para fechar o endereço cru da Azure.  
5. **Preparar o Container Apps** em paralelo (site continua no Static Web Apps).  
6. **Cortar** a API para o Container Apps e só então desligar o App Service.  
7. **Limites por tipo de ação** na API (login, share, etc.).  
8. **Captcha** só se ainda houver abuso de conta.  
9. **Ferramenta paga** só se o gratuito não bastar.

Parar em qualquer degrau é válido: o passo 1 já reduz bastante o barulho; o passo 2 fecha o furo; o passo 3 protege login e share mesmo com tráfego “legítimo demais”. A mudança para Container Apps pode ser preparada sem cortar o ar.

---

## 7. O que *não* vamos tratar como solução

- Confiar só no CORS.  
- Achar que “a API recusou sem login” significa que o servidor está seguro contra queda.  
- Esconder o endereço da Azure sem colocar porteiro: o endereço já é conhecido.  
- Subir o tamanho do servidor como primeira resposta.  
- Pedir login para quem só abre um link compartilhado: isso mudaria a regra de negócio do produto.
- Achar que mudar a API para Container Apps, sozinho, resolve bot. Sem Cloudflare e sem a senha da porta dos fundos, o endereço novo continua atacável.
- Tirar o site do Static Web Apps neste plano. O frontend permanece lá.

---

## 8. Como uma pessoa leiga confere se “ficou bom”

Depois de cada mudança, alguém do time (ou você) faz esta lista no celular e no computador:

1. O site `kinkconsentmanager.com` abre.  
2. Dá para entrar com e-mail e com Google/Microsoft.  
3. Dá para salvar o checklist na nuvem (conta de teste).  
4. Dá para gerar um link e abrir em aba anônima.  
5. Um pedido direto ao endereço cru da Azure, nas rotas da API, é recusado (depois do passo 2).  
6. O painel da Azure continua mostrando a API como saudável.  
7. Depois do corte: o site ainda está no Static Web Apps; a API responde pelo Container Apps.

Se o item 1, 2, 3 ou 4 falhar, a mudança ainda não está pronta para o público.

---

## 9. Palavras que costumam aparecer

| Palavra | Em português claro |
|---|---|
| API | O serviço que o site consulta para login, nuvem e link |
| App Service / `azurewebsites.net` | Onde a API está hospedada hoje |
| Static Web Apps | Onde o site (frontend) está hospedado; permanece neste plano |
| Container Apps / `azurecontainerapps.io` | Casa nova planejada só para a API |
| DNS | A “lista telefônica” que diz para onde `kinkconsentmanager.com` aponta |
| Cloudflare | Empresa/serviço que pode ficar na frente do site e da API |
| Worker | Um programinha na Cloudflare que recebe o pedido e repassa |
| Cabeçalho secreto | Uma senha combinada, invisível para o usuário, só entre Cloudflare e API |
| Rate limit | Teto de “quantas vezes por minuto” |
| 401 | “Você não está autorizado” (login faltando ou inválido) |
| 403 | “Proibido” (no passo 2: chegou sem passar pelo porteiro) |
| 429 | “Muitos pedidos; espere um pouco” |
| CORS | Regra do *navegador*; bots não obedecem |
| Share / link compartilhado | Endereço que outra pessoa abre para *ler* o checklist, sem editar |

O detalhe técnico de cada item está em [MELHORIAS_SEGURANCA_API.md](./MELHORIAS_SEGURANCA_API.md).
