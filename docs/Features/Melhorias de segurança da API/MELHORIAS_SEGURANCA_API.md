# Ideia — Melhorias de segurança da API e do site (bots, abuso e disponibilidade)

**Projeto:** KinkConsentManager · **Tipo:** ideia / desenho (não implementar sem confirmação)  
**Data:** 12/12/2026  
**Referências:** [ARCHITECTURE.md](../../ARCHITECTURE.md) · [PROJECT_GUIDELINES.md](../../PROJECT_GUIDELINES.md) · [README-TECNICO.md](../../README-TECNICO.md) · [README.md](../../README.md) · [Blueprint.md](../../Blueprint.md) · [Onda 7 (rate limit, cabeçalhos, logs)](../ProtecaoDadosPerfilChecklistLogin/ondas/ONDA_07_RATE_LIMIT_CABECALHOS_E_LOGS.md) · [Checklist Proteção de dados](../ProtecaoDadosPerfilChecklistLogin/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> Este documento é um levantamento de **abordagens defensivas**. Não substitui a Onda 7 (opcional, exige confirmação explícita) e **não** autoriza implementar código, DNS ou App Settings até o produto pedir.  
> Versão para leigo, em passos graduais: [MELHORIAS_SEGURANCA_API_PASSO_A_PASSO.md](./MELHORIAS_SEGURANCA_API_PASSO_A_PASSO.md).  
> Preparação/publicação da API no Container Apps: [ApiAzureContainerApps](../../ApiAzureContainerApps/LEVANTAMENTO_FUNCIONAL_TECNICO.md).

---

## 1. Objetivo

Impedir que tráfego automatizado **derrube a API** ou o **site** (Angular em **Azure Static Web Apps**), mantendo o desenho *privacy-first* (checklist local na V1; sync e share na nuvem só com opt-in).

A borda (Cloudflare + Worker) continua no desenho de **custo ~R$ 0**. A hospedagem da API entra neste plano como **migração**: sair do **Azure App Service** e passar a **Azure Container Apps**. O site **permanece** no Static Web Apps.

O risco principal hoje não é “a API aceitar checklist sem login”. O risco é **volume anônimo** nas rotas públicas e no host atual `*.azurewebsites.net`, saturando CPU, pool PostgreSQL e o plano do App Service. Depois da migração, o mesmo risco vale para o FQDN `*.azurecontainerapps.io` se ele ficar público sem a borda.

---

## 2. Superfície atual (o que já existe)

### 2.1 Hosts de produção

| Superfície | Host atual | Alvo deste plano | Papel |
|---|---|---|---|
| Site | `https://kinkconsentmanager.com` / `www` (Static Web Apps) | **Mantém** Static Web Apps | SPA Angular; checklist V1 **não** chama a API no fluxo 100% local |
| API | App Service `kinkconsentmanagerappapi` → `https://kinkconsentmanagerappapi-….westus2-01.azurewebsites.net` | **Azure Container Apps** + `https://api.kinkconsentmanager.com` | Auth, sync, share; URL gravada em `environment.prod.ts` (`apiBaseUrl`) |
| Share público | `GET /api/v1/shared-checklists/{token}` | Igual | Anônimo; cache Memory (`ChecklistSharing:Cache`) |

O SPA chama a API **direto no hostname do App Service**. Qualquer scanner que descubra `*.azurewebsites.net` alcança o Kestrel sem passar pelo domínio do produto. O repositório já tem [`backend/APIs/KinkConsentManager.API/Dockerfile`](../../../backend/APIs/KinkConsentManager.API/Dockerfile) (imagem .NET 10, porta **8080**, `/health`), base para o Container Apps.

### 2.2 Controles já no código

| Controle | Onde | Limite / comportamento |
|---|---|---|
| Rate limit global | `PerformanceTuning:RateLimiting` | 100 req / 60 s (partição do SDK) |
| Rate limit `external-auth` | `RateLimiting:ExternalAuth` | 10 req / 60 s por IP; só login externo, callback, exchange, challenge e vínculo/exclusão de conta |
| Corpo máximo | `RequestSizeLimitMiddleware` | 1 MB; `413` se exceder |
| Kestrel | `PerformanceTuning:Kestrel` | `MaxConcurrentConnections` 10 000; header de servidor desligado |
| Pool PostgreSQL | `PostgreSqlPooling` | `MaximumPoolSize` 10 |
| CORS | `Cors:AllowedOrigins` | Origens do site; **não impede** Postman, curl, bots |
| JWT HS512 + refresh com rotação | Auth | Rotas `[Authorize]` exigem `Authorization: Bearer` |
| Compressão + envelope KCM1 | Checklist / perfil / snapshot de perfil no share | Dados em repouso |
| CSP + headers | `frontend/nginx.conf` e `staticwebapp.config.json` | Site; a API tem headers do SDK |
| `/health` e `/ready` | API e Nginx | Sem dados sensíveis |

### 2.3 Lacunas relevantes para bots

1. **Login, cadastro, ativação, senha e refresh** são `[AllowAnonymous]` e **não** usam a política `external-auth`. Só o teto global (100/min).
2. **`GET shared-checklists/{token}`** é anônimo e sem política `shared-public`.
3. CORS não é firewall. Clientes fora do navegador ignoram `Origin`.
4. A URL `azurewebsites.net` continua pública: WAF no domínio do site **não** cobre quem chama a API direto. No Container Apps o equivalente será `*.azurecontainerapps.io`.
5. `ForwardedHeaders` precisa de proxies conhecidos; senão o rate limit por IP vê o IP do proxy e pode dar `429` coletivo, ou o contrário (IP forjado se a confiança for ampla demais). No Container Apps o ingress também é proxy — a mesma regra vale.
6. Onda 7 (`auth` 5–10/min, `shared-public` 20–30/min, headers da rota pública, Swagger só em Development) está **parcial** no checklist de progresso.
7. Tokens de sessão ainda em `localStorage` (Onda 8, opcional) — isso é roubo de sessão no cliente, não queda por bot; fica como trilha paralela.

---

## 3. Rotas POST anônimas — o que um bot (ou o Postman) consegue chamar

Pergunta operacional: *qual POST foi testado, houve token/cookie, e a resposta foi 200 sem credencial?*

**Pelo código atual**, estas rotas POST **não pedem JWT**. Resposta `200`/`201`/`302` só acontece se o **corpo** for válido (credencial, token de e-mail, ID token do Google, código de exchange). Corpo vazio ou lixo deve dar `400`/`401`, **não** `200`.

| Rota | Anônima? | Rate limit dedicado? | O que um 200 significa |
|---|---|---|---|
| `POST /api/v1/auth/register` | Sim | Não (só global) | Conta criada, pendente de ativação — **sem** JWT de sessão no desenho usual |
| `POST /api/v1/auth/login` | Sim | Não (só global) | Credenciais válidas → access + refresh. Sem senha válida → `401` |
| `POST /api/v1/auth/external/{provider}` | Sim | `external-auth` | ID token Google/Microsoft válido → sessão |
| `POST /api/v1/auth/external/{provider}/callback` | Sim | `external-auth` | Form do Google (credential + CSRF) → `302` para o frontend |
| `POST /api/v1/auth/external/exchange` | Sim | `external-auth` | Código opaco de uso único → sessão; código inválido → `401` |
| `POST /api/v1/auth/activate` | Sim | Não (só global) | Token de ativação válido → `200` |
| `POST /api/v1/auth/activate/resend` | Sim | Não (só global) | Resposta genérica `200` mesmo se o e-mail não existir |
| `POST /api/v1/auth/password/forgot` | Sim | Não (só global) | Resposta genérica `200` (anti-enumeração) |
| `POST /api/v1/auth/password/reset` | Sim | Não (só global) | Senha temporária válida → `200` |
| `POST /api/v1/auth/refresh` | Sim | Não (só global) | Refresh token no **corpo** (não cookie) válido → `200` |
| `POST /api/v1/auth/logout` | Não | — | Exige JWT |
| `POST /api/v1/checklists` e `.../current/share` | Não | — | Exige JWT; sem token → `401` |
| `GET /api/v1/shared-checklists/{token}` | Sim | Não (só global) | Token GUID conhecido e link ativo → `200` com checklist |

**Como interpretar um teste no Postman (quando o resultado existir):**

- `401` em `checklists` / `profile` / `logout` **sem** `Authorization` = comportamento correto; o bot ainda **consome** CPU e conexões.
- `200` em `password/forgot` ou `activate/resend` **sem** conta real = esperado (resposta genérica); o custo é e-mail + banco.
- `200` em `login` **sem** senha no body = **não** é o contrato; conferir URL, método e payload.
- Cookie de sessão **não** é o modelo da API: o access token vai no header `Authorization`; o refresh vai no JSON de `login`/`refresh`.

Até haver o log do teste (rota, status, se havia `Authorization` ou body), não dá para afirmar que “a API respondeu 200 sem credencial”. O documento parte do contrato acima.

---

## 4. Camadas de defesa (do mais barato ao mais forte)

Ordem sugerida para **disponibilidade** com custo ~0. Cada camada reduz um tipo de abuso; nenhuma substitui a seguinte.

```text
Internet
   │
   ├─ (A) Cloudflare DNS + proxy laranja no site (Static Web Apps)
   │      e em api.kinkconsentmanager.com
   │      Bot Fight / WAF gerenciado (plano Free, com limites)
   │
   ├─ (B) Worker gratuito: encaminha para a origem da API e injeta X-Origin-Verify
   │      Hoje a origem é o App Service; o alvo é o Container Apps
   │      .NET recusa request da API sem o header (exceto probes de saúde)
   │
   ├─ (C) Rate limit por rota no ASP.NET (Onda 7) + ForwardedHeaders restrito
   │
   ├─ (D) Cache do share, teto de conexões, pool PG, modo degradado /ready
   │
   └─ (E) Hospedagem: migrar API App Service → Azure Container Apps
          Site continua no Static Web Apps
```

### 4.1 Camada A — Cloudflare na frente (custo R$ 0)

- Apontar o DNS de `kinkconsentmanager.com` para a Cloudflare (plano Free).
- Site: proxy na frente do Static Web App / host atual.
- API: subdomínio **`api.kinkconsentmanager.com`** com CNAME para a origem vigente (**App Service** até o corte; **FQDN do Container Apps** depois), **proxy ativado**.
- SSL: Full (strict) se o certificado da origem for válido para o hostname de origem.
- Ativar no Free, na medida do que o plano oferecer: HTTPS, Always Use HTTPS, Bot Fight Mode, regras WAF básicas, limite de tamanho de body alinhado a 1 MB.
- Trocar `apiBaseUrl` de produção para `https://api.kinkconsentmanager.com`.
- Atualizar CORS, CSP `connect-src`, URIs de callback Google/Microsoft, `ApplicationUrls` se algum redirect da API ainda usar o host `azurewebsites.net`.

**Limite do Free:** não é um WAF enterprise nem garantia contra DDoS volumétrico extremo; é a melhor barreira de custo zero antes da origem da API (App Service hoje, Container Apps no alvo).

### 4.2 Camada B — Worker + `X-Origin-Verify` (impedir bypass pelo hostname da Azure)

Ideia já discutida: bots que chamam **direto** a URL da origem (`azurewebsites.net` hoje; `azurecontainerapps.io` depois) não devem alcançar a API.

Fluxo:

1. Cliente fala só com `https://api.kinkconsentmanager.com`.
2. O Worker gratuito encaminha para a origem e **injeta** o header secreto `X-Origin-Verify` (valor em secret do Worker + configuração da API: App Setting hoje; secret/env do Container Apps depois).
3. Middleware no .NET 10, fora de Development:
   - se o path for `/health` ou `/ready` **e** o pedido vier da probe da Azure (App Service ou Container Apps) → permitir (as probes **não** passam pela Cloudflare);
   - senão, comparar o header com o segredo em tempo constante (`CryptographicOperations.FixedTimeEquals`);
   - ausente ou errado → `403` **antes** de auth, CQRS e banco.

Regras:

- O segredo **nunca** vai no frontend, no repositório nem no CORS.
- Rotacionar o valor se vazar (novo App Setting + secret do Worker).
- Postman contra `api.kinkconsentmanager.com` continua possível (o Worker injeta o header). Postman contra o hostname cru da Azure (`azurewebsites.net` / `azurecontainerapps.io`) passa a receber `403`.
- Não usar esse header como “autenticação de usuário”. É só prova de que o pedido passou pela borda.

Custo Worker Free: cota diária de requests; suficiente para o tráfego atual do produto. Se a cota estourar, o site da API na borda falha — monitorar o dashboard da Cloudflare.

### 4.3 Camada C — endurecer a própria API (Onda 7 + lacunas)

Mesmo atrás da Cloudflare, aplicar limites **por rota**, não só o global 100/min:

| Política | Rotas | Sugestão |
|---|---|---|
| `auth` | `login`, `register`, `refresh`, `activate`, `activate/resend`, `password/forgot`, `password/reset` | 5–10 req/min por IP; `429` + `Retry-After` |
| `external-auth` | já existe | Manter 10/min |
| `shared-public` | `GET shared-checklists/{token}` | 20–30 req/min por IP |
| Global | resto | Manter ou reduzir o 100/min se a réplica da API for pequena |

Complementos da Onda 7:

- `ForwardedHeaders` só para proxies/redes declarados (hoje: App Service; no alvo: ingress do Container Apps + faixas da Cloudflare, ou confiar em `CF-Connecting-IP` **somente** se o Worker/borda for a única entrada).
- Na rota do share: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`.
- Swagger/OpenAPI só em Development.
- Logs sem token de share, e-mail, login, payload.

Outros endurecimentos de baixo custo:

- Rate limit em `GET auth/external/providers` (hoje anônimo e sem política dedicada).
- Timeout curto de headers (já `RequestHeadersTimeoutSeconds: 30`).
- Recusar `Content-Type` inesperado nas rotas JSON (hoje o callback Google é `application/x-www-form-urlencoded` — exceção explícita).
- Não aumentar `MaximumPoolSize` para “aguentar bot”; o pool 10 é um teto que protege o Supabase. Saturação de pool deve virar `503`/`/ready` degradado, não fila infinita.

### 4.4 Camada D — site (Static Web Apps)

O frontend **não** migra neste plano: continua no Azure Static Web Apps (`kinkconsentmanagerui` / `kinkconsentmanager.com`). O checklist V1 é estático: um flood na home gasta banda e o plano do host, não o PostgreSQL. Ainda assim:

- Manter CSP, `client_max_body_size`, bloqueio de `/.git` e `/health` barato.
- Cloudflare na frente do site: cache de `index.html` **não** (hoje `no-store`); cache longo só de bundles com hash.
- Rate limit de borda na Cloudflare para o hostname do site, separado da API.
- Página `/checklist/shared/:token`: `noindex` / `no-referrer` (Onda 8, opcional) para reduzir vazamento do token em Referer e indexação.

### 4.5 O que não resolve queda por bot

| Medida | Por que não basta |
|---|---|
| CORS | Bot não é o navegador |
| JWT nas rotas já protegidas | O flood de `401` ainda ocupa a API (App Service ou Container Apps) |
| Só esconder a URL | `azurewebsites.net` / `azurecontainerapps.io` são previsíveis; o host atual já está no bundle de produção |
| Aumentar plano do App Service ou o máximo de réplicas | Custo sobe; o ataque escala junto |
| Migrar para Container Apps sozinho | Melhora empacotamento e escala; **não** substitui Cloudflare nem o header secreto |
| Captcha em todas as rotas | Quebra o fluxo do share e o login Google; usar só se auth anônimo continuar abusado **depois** das camadas A–C |

---

## 4.6 Camada E — migrar a API para Azure Container Apps

**Hospedagem atual**

| Peça | Serviço | Nome típico |
|---|---|---|
| Frontend | Azure Static Web Apps | `kinkconsentmanagerui` |
| API .NET 10 | Azure App Service | `kinkconsentmanagerappapi` (`*.azurewebsites.net`) |

**Alvo:** API no **Azure Container Apps**; frontend **permanece** no Static Web Apps.

### Por que entra neste plano de segurança

- A API passa a rodar em **container** (já há Dockerfile na porta 8080), com revisões e rollback por revisão.
- O ingress do Container Apps aceita **restrição de IP** (faixas da Cloudflare) — reforço além do header secreto.
- Escala por HTTP (réplicas) isola melhor picos do que um único App Service, **desde que** o teto máximo de réplicas seja baixo: escala infinita em ataque só aumenta a conta e a pressão no PostgreSQL (pool 10).
- O hostname público deixa de ser `azurewebsites.net` e passa a ser o FQDN do Container Apps + `api.kinkconsentmanager.com`. O bypass muda de nome; a Fase 2 (header) continua obrigatória.

### O que a migração exige (além de “subir o container”)

1. **Imagem:** build do Dockerfile atual → Azure Container Registry (ou GHCR) → Container App.
2. **Ingress externo** na porta 8080, HTTPS, domínio customizado `api.kinkconsentmanager.com` (pode ser no Container Apps **ou** só na Cloudflare com CNAME para o FQDN).
3. **Probes:** liveness `/health`, readiness `/ready`. Essas rotas seguem isentas do `X-Origin-Verify`.
4. **Segredos:** as mesmas variáveis de [`GUIA_VARIAVEIS_APP_SERVICE.md`](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md) (`ConnectionStrings`, `TokenConfigurations`, `KcmCrypto`, CORS, OIDC, etc.) como secrets/env do Container App. Nada no Git.
5. **Réplicas:** começar com **mínimo 1** (evita cold start no login) e **máximo baixo** (ex.: 2–3) alinhado ao pool do banco. Scale-to-zero só se o produto aceitar atraso no primeiro login após idle.
6. **Data Protection em disco:** hoje `AddFileSystemDataProtection`. No Container Apps o disco da réplica é efêmero e não é compartilhado. Antes de mais de uma réplica (ou de recycle), persistir as chaves (Azure Blob / Key Vault) — senão cookies/tokens protegidos e antiforgery quebram entre instâncias.
7. **Estado em memória:** `InMemoryExternalRedirectCodeStore` (código do login Google/Microsoft) e cache Memory do share. Com **uma** réplica o comportamento atual se mantém. Com **várias** réplicas, o callback pode cair numa instância e o `exchange` noutra → login externo falha. Até haver store compartilhado, **máximo 1 réplica** ou sticky + store externo.
8. **CI/CD:** os pipelines atuais publicam no App Service (`AzureWebApp` / `azureBackendWebAppName`). A migração pede job novo: build da imagem, push, update da revisão do Container App, smoke `/health`. Manter o App Service ligado até o corte estável (rollback).
9. **CORS / Google / Microsoft / `apiBaseUrl`:** no corte, o host público da API deve ser `api.kinkconsentmanager.com`. Redirect URIs não devem ficar presas ao `azurewebsites.net` nem ao `azurecontainerapps.io`.
10. **Custo:** Container Apps no plano Consumption **não** é o mesmo “R$ 0” da Cloudflare. Há franquia mensal gratuita na assinatura; acima disso cobra vCPU/GiB/requests. `minReplicas = 1` consome mais que scale-to-zero. Medir a fatura no primeiro mês antes de desligar o App Service.

### Ordem em relação à Cloudflare

Dois caminhos válidos:

- **Borda primeiro:** Cloudflare + `api.kinkconsentmanager.com` ainda apontando ao App Service; depois o CNAME da origem muda para o Container Apps (corte de DNS interno da Cloudflare, site inalterado).
- **Container Apps primeiro:** sobe a API no Container Apps em paralelo, testa no FQDN temporário, depois Cloudflare na frente e desliga o App Service.

Recomendação: **preparar o Container Apps em paralelo** (sem cortar produção), colocar Cloudflare quando o produto quiser a borda, e **cortar a origem** só depois de login/share/health verdes no Container Apps.

---

## 5. Desenho de implementação (quando for aprovado)

Nada abaixo está pedido para código agora. Ordem segura:

### Fase 0 — evidência (sem mudar produção)

1. Nos logs do App Service / Application Insights: rotas com mais 4xx/5xx, IPs, User-Agent, se o Host é `azurewebsites.net`.
2. Confirmar o teste Postman: rota exata, status, presença de `Authorization`, body.
3. Confirmar se `/health` do App Service usa o hostname padrão (quase sempre sim) — o middleware do header secreto **precisa** dessa exceção.
4. Inventariar variáveis atuais do App Service da API (base para secrets do Container Apps).

### Fase 1 — borda R$ 0 (ops, sem código da API)

1. Zona Cloudflare do domínio.
2. `api.kinkconsentmanager.com` proxied → origem vigente (App Service até o corte do Container Apps).
3. Site (Static Web Apps) proxied.
4. `apiBaseUrl` + CORS + CSP + consoles Google/Microsoft.
5. Testar login, share, health.

### Fase 2 — fechar o bypass

1. Worker (ou Transform Rule / header na Cloudflare, se o plano permitir injetar header secreto de forma equivalente).
2. Config `OriginVerify__HeaderName` / `OriginVerify__Secret` / `OriginVerify__Enabled` (App Setting hoje; env/secret do Container Apps depois).
3. Middleware cedo no pipeline (antes de autenticação).
4. Testes de integração: sem header → 403; com header → fluxo normal; `/health` da probe continua 200.

### Fase 2b — migrar a API para Azure Container Apps (site continua no Static Web Apps)

1. Registry + imagem a partir do Dockerfile da API (porta 8080).
2. Ambiente Container Apps + app com ingress HTTPS, probes `/health` e `/ready`, secrets iguais aos do App Service.
3. `minReplicas = 1`, `maxReplicas` baixo; **não** escalar além de 1 réplica enquanto o código de exchange externo e o Data Protection forem locais/em memória.
4. Persistência das chaves de Data Protection se houver recycle ou mais de uma réplica.
5. Smoke no FQDN `*.azurecontainerapps.io` (ainda sem público de produção, ou atrás da Cloudflare em hostname de ensaio).
6. Apontar `api.kinkconsentmanager.com` para o Container Apps; atualizar CI/CD (imagem + revisão).
7. Observar login Google/Microsoft, sync, share, `/ready`.
8. Só então desligar o App Service da API. Rollback: CNAME de volta ao App Service.

### Fase 3 — Onda 7 na API (código)

Políticas `auth` e `shared-public`, headers da rota pública, Swagger só em Development, testes `429`. Exige a confirmação explícita já prevista na Onda 7. Vale no App Service e no Container Apps (o código é o mesmo).

### Fase 4 — opcional

- Cloudflare Turnstile só em `register` / `login` / `password/forgot` se o abuso continuar.
- Onda 8 (cookie HttpOnly) — sessão, não DDoS.
- Restringir ingress do Container Apps às faixas de IP da Cloudflare.
- Azure Front Door / WAF pago — só se o Free + Worker não bastarem.
- Store compartilhado (Redis) para código de exchange e cache de share, se um dia `maxReplicas` > 1.

---

## 6. Impacto no frontend e nos guias de deploy

Quando `apiBaseUrl` deixar o `azurewebsites.net`:

| Artefato | Ajuste |
|---|---|
| Frontend | **Continua** no Azure Static Web Apps |
| `frontend/src/environments/environment.prod.ts` | Manter o App Service versionado; no corte, injetar `KCM_API_BASE_URL` / `kcmApiBaseUrl` com `https://api.kinkconsentmanager.com` |
| CSP Static Web App | Hoje `staticwebapp.config.json` **não** envia `Content-Security-Policy`. Trocar a URL da API não exige editar esse arquivo. Se a CSP for ligada depois, `connect-src` precisa listar o host da API. |
| CSP Nginx (`frontend/nginx.conf`) | Vale só se o site for servido pelo container Nginx. O `connect-src` atual não lista o App Service. |
| `Cors__AllowedOrigins__*` | Continua só o **site**, não a URL da API |
| Google / Microsoft | Redirect URIs e origens JS no **novo** host da API |
| `ci-cd/.../GUIA_VARIAVEIS_APP_SERVICE.md` | Enquanto a API estiver no App Service: `OriginVerify__*` e `ForwardedHeaders`. Depois: guia equivalente para Container Apps (secrets, probes, réplicas) |
| Pipelines (`azureBackendWebAppName`, smoke `/health`) | Trocar deploy do Web App pelo push da imagem + revisão do Container App |
| Health | Probes no hostname interno/FQDN da origem; **não** exigir o header secreto |

O SPA em produção hoje **expõe** a URL do App Service no JavaScript. Depois da Fase 1, o bundle deve apontar só para `api.kinkconsentmanager.com`. A Fase 2 torna inútil chamar o hostname cru da Azure para `/api/v1/*`. A Fase 2b troca a origem por trás desse subdomínio.

---

## 7. Critérios de pronto (quando implementar)

- Pedido ao hostname cru da origem (`azurewebsites.net` ou `azurecontainerapps.io`) em `/api/v1/auth/login` sem `X-Origin-Verify` → `403`, sem tocar no banco.
- Pedido a `https://api.kinkconsentmanager.com/api/v1/auth/login` com credencial inválida → `401`, com rate limit `auth`.
- Pedido anônimo em massa a `shared-checklists` → `429` depois do teto, cache Memory ainda serve hits repetidos do **mesmo** token válido.
- Probe `/health` da origem (App Service ou Container Apps) → `200`.
- Login Google/Microsoft, sync e share no site em produção OK.
- Frontend continua publicado no Static Web Apps.
- API de produção no Container Apps (depois do corte), App Service da API desligado ou só como rollback temporário.
- Segredo do header só nas configurações da API / secret da Cloudflare.
- Custo da **borda**: R$ 0 no desenho Free (Cloudflare + Worker). Custo do **Container Apps**: franquia Consumption + uso; medir antes de aposentar o App Service. Static Web App permanece.

---

## 8. Decisões em aberto

| ID | Pergunta | Recomendação |
|---|---|---|
| S-01 | Colocar o DNS do domínio na Cloudflare? | Sim, para site e API no plano Free |
| S-02 | Worker ou só regra de header da Cloudflare? | Worker se a injeção confiável do header exigir lógica (path, health, rotação) |
| S-03 | Manter o hostname cru da origem para probes e deploy? | Sim; bloquear só `/api/*` sem o header |
| S-04 | Implementar Onda 7 junto com a borda? | Borda primeiro (ops); Onda 7 em seguida, com confirmação |
| S-05 | Turnstile no login? | Só se, depois de A–C, ainda houver abuso de conta |
| S-06 | Migrar a API para Azure Container Apps? | **Sim, neste plano.** Frontend permanece no Static Web Apps |
| S-07 | Scale-to-zero no Container Apps? | Não no início (`minReplicas = 1`) para o login não sofrer cold start |
| S-08 | Mais de uma réplica no primeiro corte? | Não, até Data Protection persistente e store do exchange externo compartilhado |
| S-09 | Borda Cloudflare antes ou depois do Container Apps? | Preparar Container Apps em paralelo; cortar origem depois de smoke verde |

---

## 9. Relação com o restante do produto

- Proteção em repouso (ondas 1–4 e 11) **não** impede queda por volume.
- Share anônimo é requisito de negócio (link somente leitura); a defesa é rate limit + cache + borda, não exigir login no GET público.
- Telemetria Zero-Knowledge do frontend não deve passar a registrar tokens de share nem payloads.
- Qualquer mudança de middleware segue `PROJECT_GUIDELINES` (testes NUnit, segredos fora do Git, `R-GOV-GIT`).
- A migração para Container Apps **não** altera o contrato da API (`api/v1`) nem o fato de o site viver no Static Web Apps.
