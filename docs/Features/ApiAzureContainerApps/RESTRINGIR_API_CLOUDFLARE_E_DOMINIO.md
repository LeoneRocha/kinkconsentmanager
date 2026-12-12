# Restringir a API ao domínio público e à Cloudflare

**Como usar:** este guia é só portal. Não altera código e não cria recurso pago.

**O que fecha:** o endereço nativo `*.azurecontainerapps.io` deixa de aceitar chamada direta da internet. Quem chega na API precisa passar pela Cloudflare, no host `api.kinkconsentmanager.com`.

**O que este guia não faz:** não libera a API “só para o IP do Static Web Apps”. Esse IP não existe como lista fixa, e a chamada da API não sai do Static Web Apps.

Guia do Container App: [PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md](./PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md).  
Plano de segurança: [MELHORIAS_SEGURANCA_API.md](../Melhorias%20de%20segurança%20da%20API/MELHORIAS_SEGURANCA_API.md).

---

## 1. De onde a chamada realmente sai

O site Angular roda no navegador da pessoa. O Static Web Apps entrega o JavaScript. Depois disso, o navegador chama a API direto:

```text
Navegador da pessoa
  → https://kinkconsentmanager.com          (Static Web Apps, atrás da Cloudflare)
  → https://api.kinkconsentmanager.com      (API, atrás da Cloudflare)
  → Container App
```

O IP que a API vê, quando a Cloudflare está na frente, é um IP da **Cloudflare**, não o IP do Static Web Apps e não o IP da pessoa.

Por isso:

| Ideia | Resultado |
|---|---|
| Liberar só o IP do Static Web Apps | O Static Web Apps não publica faixa de saída estável. A chamada do login, do checklist e do share sai do navegador. A regra bloquearia o uso normal. |
| CORS com `https://kinkconsentmanager.com` | O navegador de outro site é impedido. Postman, curl e bot ignoram CORS. CORS continua obrigatório e não substitui a restrição de IP. |
| Liberar só as faixas da Cloudflare no ingress | Chamada direta a `*.azurecontainerapps.io`, vinda de um IP comum, é recusada. A chamada que passou pela Cloudflare é aceita. |

O domínio do site continua em `Cors__AllowedOrigins__0` = `https://kinkconsentmanager.com` e `Cors__AllowedOrigins__1` = `https://www.kinkconsentmanager.com`. Isso limita o navegador. A porta da API fecha com a restrição de IP do ingress.

---

## 2. Antes de restringir

Faça a restrição só quando estes pontos já estiverem verdes. Se aplicar antes, o site, o login Microsoft e o smoke da pipeline param.

1. `api.kinkconsentmanager.com` existe na Cloudflare, nuvem **laranja** (proxied), apontando para o FQDN do Container App.
2. O registro é o que a Cloudflare usa para falar com a origem em **IPv4**. A restrição de IP do Container Apps aceita só IPv4. Não publique `AAAA` da origem.
3. SSL da Cloudflare em **Full** ou **Full (strict)**.
4. O site de produção chama `https://api.kinkconsentmanager.com`, não o FQDN `azurecontainerapps.io`.
5. `GET https://api.kinkconsentmanager.com/health` responde `200`.
6. Login por senha e login Microsoft funcionam por `https://api.kinkconsentmanager.com`.
7. Anote a Application Url atual (`https://<app>.<região>.azurecontainerapps.io`). Ela continua existindo. A restrição é que impede o acesso direto.

Enquanto o smoke da pipeline chamar o FQDN `azurecontainerapps.io`, esse smoke passa a receber acesso negado depois da regra. O smoke externo precisa usar `https://api.kinkconsentmanager.com/health`.

---

## 3. Faixas IPv4 da Cloudflare

Abra [https://www.cloudflare.com/ips-v4](https://www.cloudflare.com/ips-v4) no dia da mudança e use a lista publicada ali. A Cloudflare altera essas faixas.

Lista conferida em 12/12/2026:

```text
173.245.48.0/20
103.21.244.0/22
103.22.200.0/22
103.31.4.0/22
141.101.64.0/18
108.162.192.0/18
190.93.240.0/20
188.114.96.0/20
197.234.240.0/22
198.41.128.0/17
162.158.0.0/15
104.16.0.0/13
104.24.0.0/14
172.64.0.0/13
131.0.72.0/22
```

A lista IPv6 fica em [https://www.cloudflare.com/ips-v6](https://www.cloudflare.com/ips-v6). O ingress do Container Apps não aceita regra IPv6. A origem precisa receber a Cloudflare por IPv4.

Não copie faixa de memória antiga. Se a página oficial tiver uma linha a mais ou a menos, vale a página oficial.

---

## 4. Portal — restrições de IP

1. Portal Azure → Container App `kinkconsentmanager-api`.
2. Menu **Rede** → **Ingresso** (em inglês: **Networking** → **Ingress**).
3. Em **Restrições de IP**, escolha **Permitir o tráfego dos IPs configurados abaixo e negar todo o restante**.
4. Para cada faixa da seção 3, **Adicionar**:
   - Endereço ou intervalo IPv4: a faixa, por exemplo `173.245.48.0/20`
   - Nome: `cloudflare-01`, `cloudflare-02`, … sem repetir nome
   - Descrição: `Cloudflare IPv4`
5. Confira que a quantidade de regras é igual à quantidade de linhas da lista oficial.
6. **Salvar**.

Todas as regras precisam ser do mesmo tipo. Neste desenho, todas são **Allow**. Não misture regra Allow com regra Deny.

A restrição vale para o ingress inteiro. O FQDN `*.azurecontainerapps.io` e o domínio `api.kinkconsentmanager.com` passam pelo mesmo filtro. O domínio customizado sozinho não desliga o FQDN nativo. O filtro de IP é o que recusa quem chama o FQDN direto, de um IP fora da Cloudflare.

As regras de ingress valem na hora e não criam revisão nova do container.

---

## 5. Conferência

Faça os testes nesta ordem.

| Teste | Resultado esperado |
|---|---|
| Revisão do Container App | Continua **Running**. Liveness e readiness seguem ok. |
| `GET https://api.kinkconsentmanager.com/health` | `200` |
| `GET https://api.kinkconsentmanager.com/ready` | `200` se o banco responder |
| Abrir o site, entrar, abrir um link compartilhado | Funciona |
| Login Microsoft | O retorno cai em `https://api.kinkconsentmanager.com/signin-microsoft` e conclui |
| `GET` no FQDN `https://<app>.<região>.azurecontainerapps.io/health`, a partir do seu computador | Acesso negado. A mensagem da Azure indica bloqueio por restrição de IP. |
| `GET https://api.kinkconsentmanager.com/health` de novo | Continua `200` |

Se o `/health` pelo domínio da API falhar logo depois de salvar:

1. Volte em **Ingresso** → **Restrições de IP**.
2. Volte para permitir todo o tráfego, ou apague as regras.
3. **Salvar**.
4. Confira se faltou alguma faixa da lista oficial, se o DNS está com proxy laranja e se a Cloudflare está falando IPv4 com a origem.

Não deixe a API aberta no FQDN como solução permanente. Corrija a lista e aplique de novo.

---

## 6. O que a regra de IP não impede

A faixa liberada é a da Cloudflare inteira, não só a da conta de `kinkconsentmanager.com`. Outra conta Cloudflare pode encaminhar tráfego para o FQDN, e a origem verá um IP da Cloudflare. A restrição de IP fecha o acesso direto da internet. Ela não prova que o pedido passou pela zona deste produto.

A camada seguinte, quando o produto pedir, é o header secreto `X-Origin-Verify` injetado só pela borda deste domínio, com `/health` e `/ready` liberados para a probe da Azure. Isso está no plano de segurança. Não coloque esse segredo no site, no Git ou no CORS.

CORS, JWT e “esconder a URL” não fecham o FQDN. O endereço `azurecontainerapps.io` é previsível e já pode aparecer em teste, log ou DNS.

---

## 7. Manutenção

1. Quando a Cloudflare publicar faixa nova, adicione a regra antes de a faixa antiga sumir.
2. Quando uma faixa sair da lista oficial, remova a regra correspondente.
3. Smoke externo e teste manual usam `https://api.kinkconsentmanager.com`.
4. Para um ensaio temporário no FQDN, libere só o IP de quem está testando, em regra Allow separada, e remova essa regra ao terminar. Não volte o ingress para “aceitar de qualquer lugar” sem combinar o rollback.

---

## 8. Rollback

1. **Rede** → **Ingresso** → **Restrições de IP**.
2. Remova as regras, ou volte a aceitar tráfego de qualquer origem.
3. **Salvar**.
4. `GET` no FQDN `/health` volta a responder para quem alcançar o endereço.
5. O domínio `api.kinkconsentmanager.com` continua funcionando pela Cloudflare.

Use o rollback se o login ou o `/health` do domínio público cair e a causa for a lista de IP.
