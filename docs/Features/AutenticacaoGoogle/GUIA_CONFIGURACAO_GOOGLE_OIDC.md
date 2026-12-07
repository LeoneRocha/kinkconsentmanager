# Guia Passo a Passo — Habilitar o KinkConsentManager no Google OIDC ("Entrar com Google")

**Projeto:** KinkConsentManager  
**Documento:** Configuração do Google Cloud (Google Auth Platform), credenciais OAuth Web, variáveis de ambiente, nginx e validação ponta a ponta  
**Versão:** 1.0  
**Data:** 6 de Dezembro de 2026  
**Documentos Relacionados:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md) · [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Guia genérico do SDK (outros provedores):** [GUIA-AUTENTICACAO-EXTERNA-OIDC-CORE-SDK.md](file:///C:/git/SmartCoreHub/Documentation/SmartCoreHub_Core_SDK/GUIA-AUTENTICACAO-EXTERNA-OIDC-CORE-SDK.md)

> Os nomes de menus refletem o Google Cloud Console em dez/2026 ("Google Auth Platform", antiga "Tela de consentimento OAuth"). Se a interface mudar, os conceitos (Branding, Audience, Data Access, Clients) permanecem.

---

## Sumário

1. [Visão geral do que será configurado](#1-visão-geral-do-que-será-configurado)
2. [Pré-requisitos](#2-pré-requisitos)
3. [Passo 1 — Criar/selecionar o projeto no Google Cloud](#3-passo-1--criarselecionar-o-projeto-no-google-cloud)
4. [Passo 2 — Branding (identidade do app)](#4-passo-2--branding-identidade-do-app)
5. [Passo 3 — Audience (público e status de publicação)](#5-passo-3--audience-público-e-status-de-publicação)
6. [Passo 4 — Data Access (escopos)](#6-passo-4--data-access-escopos)
7. [Passo 5 — Criar o OAuth Client ID (Web)](#7-passo-5--criar-o-oauth-client-id-web)
8. [Passo 6 — Configurar o backend](#8-passo-6--configurar-o-backend)
9. [Passo 7 — Configurar o frontend](#9-passo-7--configurar-o-frontend)
10. [Passo 8 — Ajustar o nginx (CSP e COOP)](#10-passo-8--ajustar-o-nginx-csp-e-coop)
11. [Passo 9 — Validar ponta a ponta](#11-passo-9--validar-ponta-a-ponta)
12. [Passo 10 — Publicar para produção](#12-passo-10--publicar-para-produção)
13. [Operação e manutenção](#13-operação-e-manutenção)
14. [Solução de problemas](#14-solução-de-problemas)
15. [Checklist rápido](#15-checklist-rápido)

---

## 1. Visão geral do que será configurado

```mermaid
flowchart LR
  subgraph google [Google Cloud Console]
    project["Projeto"]
    branding["Branding"]
    audience["Audience"]
    client["OAuth Client Web"]
    project --> branding --> audience --> client
  end
  subgraph kcm [KinkConsentManager]
    be["Backend appsettings ou env vars"]
    fe["Frontend environment build"]
    nginx["nginx CSP e COOP"]
  end
  client -->|"Client ID"| be
  client -->|"Client ID"| fe
  fe --> nginx
```

| Item | Valor/observação |
| :--- | :--- |
| Fluxo | Google Identity Services (GIS): padrão na mesma aba (`ux_mode: 'redirect'` → `POST api/v1/auth/external/google/callback` → `{FrontendPublicBaseUrl}/signin#ext_code=...` → `POST api/v1/auth/external/exchange`), com opção de **Janela popup** via dropdown ao lado do botão (`ux_mode: 'popup'` → `id_token` → `POST api/v1/auth/external/google`) |
| Credencial necessária | **Somente o Client ID** (público). **Não** há client secret neste fluxo — não crie, não armazene |
| Redirect URI | **Obrigatória** no modo padrão (`redirect`): cadastrar a URL de callback da API (`.../api/v1/auth/external/google/callback`) em **Authorized redirect URIs** *(no modo `popup`, opcional)* |
| Escopos | Apenas os básicos `openid` (o GIS também inclui `email`/`profile` no token por padrão; o backend os descarta) |
| Dado persistido | Somente `sub` (identificador imutável e nunca reutilizado da conta Google) + login gerado `name_<yyyyMMddHHmm><6-dígitos>` (ex.: `name_202612070508492173`) |

---

## 2. Pré-requisitos

- Conta Google com permissão para criar projetos (ou papel **Owner/Editor** em um projeto existente) — preferir uma conta corporativa/de equipe, não pessoal.
- Domínio de produção do frontend (`https://kinkconsentmanager.com` e `https://www.kinkconsentmanager.com`) e, se for exibir logo, domínio verificado no [Google Search Console](https://search.google.com/search-console).
- URLs públicas da **Política de Privacidade** e dos **Termos de Uso** (exigidas para publicar em produção).
- E-mail de suporte do **desenvolvedor/equipe** (aparece na tela de consentimento; não tem relação com e-mail de usuários).
- Backend com GA-B2/GA-B3 implementados e frontend com GA-F1/GA-F2 (ou ambiente de homologação).

---

## 3. Passo 1 — Criar/selecionar o projeto no Google Cloud

1. Acesse [console.cloud.google.com](https://console.cloud.google.com/).
2. No seletor de projetos (topo) → **New Project**.
3. Nome sugerido: `kinkconsentmanager-auth` (um projeto dedicado à autenticação facilita governança).
4. Organização/pasta conforme a política da equipe → **Create**.
5. Selecione o projeto recém-criado.

> **Recomendação:** use **um projeto por ambiente** (`-dev`, `-prod`) ou ao menos **um Client ID por ambiente**. O backend aceita vários Client IDs (`ClientIds[]`).

---

## 4. Passo 2 — Branding (identidade do app)

Menu: **APIs & Services → Google Auth Platform → Branding** (se for o primeiro acesso, clique em **Get started**).

| Campo | Valor |
| :--- | :--- |
| App name | `KinkConsentManager` |
| User support email | E-mail da equipe/suporte |
| App logo (opcional) | Exibir logo exige **verificação de marca** pelo Google (alguns dias). Pode ser adicionado depois |
| Application home page | `https://<domínio-produção>/` |
| Application privacy policy link | `https://<domínio-produção>/privacy` (ou URL equivalente) |
| Application terms of service link | `https://<domínio-produção>/terms` |
| Authorized domains | Domínio raiz de produção (ex.: `kinkconsentmanager.com`) |
| Developer contact information | E-mail(s) da equipe |

Salve.

---

## 5. Passo 3 — Audience (público e status de publicação)

Menu: **Google Auth Platform → Audience**.

1. **User type:** `External` (qualquer conta Google pode entrar).
2. **Publishing status:** começa em **Testing**.
   - Em *Testing*, apenas **Test users** cadastrados conseguem entrar (limite de 100).
   - Adicione as contas Google da equipe em **Test users → Add users**.
3. A publicação para produção é feita no [Passo 10](#12-passo-10--publicar-para-produção).

---

## 6. Passo 4 — Data Access (escopos)

Menu: **Google Auth Platform → Data Access**.

- **Não adicione escopos.** O Sign in with Google usa apenas escopos básicos não sensíveis (`openid`, e implicitamente `email`/`profile`).
- Escopos básicos **não exigem** verificação de app sensível/restrito.
- Não habilite nenhuma API do Google (Gmail, Drive, People etc.) — o KCM não acessa dados do Google.

---

## 7. Passo 5 — Criar o OAuth Client ID (Web)

Menu: **Google Auth Platform → Clients → Create client**.

1. **Application type:** `Web application`.
2. **Name:** `KCM Web - Development` (repita depois para `KCM Web - Production`).
3. **Authorized JavaScript origins** (origem = esquema + host + porta, **sem** caminho e sem barra final):

| Ambiente | Origens |
| :--- | :--- |
| Desenvolvimento | `http://localhost` e `http://localhost:4200` (ambas são necessárias para o GIS em localhost) |
| Container local com nginx | `http://localhost:8080` (ou a porta usada no `docker-compose`) |
| Homologação | `https://<domínio-homologação>` |
| Produção (domínio principal) | `https://kinkconsentmanager.com` e `https://www.kinkconsentmanager.com` |
| Produção (Static Web Apps) | `https://witty-stone-02b80c910.6.azurestaticapps.net` |

4. **Authorized redirect URIs** *(obrigatórias para o modo padrão na mesma aba `ux_mode: 'redirect'`, onde o Google envia o POST de retorno para a API Backend)*:

| Ambiente | URIs de redirecionamento autorizados (`POST callback` na API) |
| :--- | :--- |
| Desenvolvimento | `https://localhost:64589/api/v1/auth/external/google/callback` |
| Produção (Azure App Service API) | `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/api/v1/auth/external/google/callback` *(ou `...brazilsouth-01...` / domínio customizado da API, conforme a região e o host ativo)* |

> **Atenção:** a **Authorized redirect URI** aponta sempre para o endpoint **`/api/v1/auth/external/google/callback` do Backend**, e **não** para `/signin` no Frontend. Após validar o `id_token` do Google, o próprio Backend redireciona o navegador para `{ApplicationUrls__FrontendPublicBaseUrl}/signin#ext_code=...` (em produção, `https://kinkconsentmanager.com/signin#ext_code=...`).
5. **Create**.
6. Copie o **Client ID** (formato `123456789012-abc...xyz.apps.googleusercontent.com`).
   - O diálogo também mostra um *client secret*: **não é usado** neste fluxo. Não o copie para nenhum arquivo, variável ou cofre do KCM.

> Alterações em origens podem levar **de 5 minutos a algumas horas** para propagar.

---

## 8. Passo 6 — Configurar o backend

Seção (ver [plano backend](./PLANO_IMPLEMENTACAO_BACKEND.md)): `Authentication:ExternalIdentity:Providers:Google`.

**Desenvolvimento** — `backend/APIs/KinkConsentManager.API/appsettings.Development.json` ou *user-secrets*:

```json
"Authentication": {
  "ExternalIdentity": {
    "Providers": {
      "Google": {
        "Enabled": true,
        "ClientIds": [ "<client-id-dev>.apps.googleusercontent.com" ]
      }
    }
  }
}
```

```powershell
dotnet user-secrets set "Authentication:ExternalIdentity:Providers:Google:Enabled" "true" --project backend/APIs/KinkConsentManager.API
dotnet user-secrets set "Authentication:ExternalIdentity:Providers:Google:ClientIds:0" "<client-id-dev>.apps.googleusercontent.com" --project backend/APIs/KinkConsentManager.API
```

**Homologação/Produção** — Azure App Service → *Configuration → Application settings* (ou pipeline/IaC):

| Nome | Valor |
| :--- | :--- |
| `Authentication__ExternalIdentity__Providers__Google__Enabled` | `true` |
| `Authentication__ExternalIdentity__Providers__Google__ClientIds__0` | `<client-id-prod>.apps.googleusercontent.com` |
| `RateLimiting__ExternalAuth__PermitLimit` (opcional) | `10` |

Requisitos de rede: o backend precisa de **saída HTTPS** para `accounts.google.com` (documento de descoberta) e `www.googleapis.com` (JWKS `oauth2/v3/certs`).

Verificação rápida (após subir a API):

```powershell
# Deve retornar 401 (token inválido) e não 404 — prova que o provedor está habilitado
Invoke-RestMethod -Method Post -Uri "https://localhost:5001/api/v1/auth/external/google" `
  -ContentType "application/json" -Body '{"idToken":"invalido"}' -SkipCertificateCheck
```

---

## 9. Passo 7 — Configurar o frontend

`frontend/src/environments/environment.ts` (dev):

```ts
externalIdentity: {
  google: { enabled: true, clientId: '<client-id-dev>.apps.googleusercontent.com' },
},
```

Produção: o `environment.prod.ts` recebe os valores pelo orquestrador de build (`scripts/environment-build-orchestrator.js`) a partir das variáveis `KCM_GOOGLE_ENABLED` (`true`/`false`) e `KCM_GOOGLE_CLIENT_ID` definidas no pipeline. O Client ID é público — pode aparecer no bundle; **nunca** coloque client secret no frontend.

> O Client ID do frontend **deve ser o mesmo** listado em `ClientIds` do backend daquele ambiente — caso contrário a validação de `aud` falha (401).

---

## 10. Passo 8 — Ajustar o nginx (CSP e COOP)

Em **todas** as ocorrências de cabeçalhos em `frontend/nginx.conf`:

| Diretiva | Acrescentar/alterar |
| :--- | :--- |
| `script-src` | `https://accounts.google.com/gsi/client` |
| `frame-src` | `https://accounts.google.com/gsi/` |
| `connect-src` | `https://accounts.google.com/gsi/` |
| `style-src` | `https://accounts.google.com/gsi/style` |
| `Cross-Origin-Opener-Policy` | `same-origin-allow-popups` (o valor atual `same-origin` **impede** o popup de devolver a credencial) |

Em desenvolvimento com `ng serve` (sem nginx) a CSP do nginx não se aplica; valide também no container (`docker-compose`).

---

## 11. Passo 9 — Validar ponta a ponta

1. Suba backend e frontend no ambiente configurado.
2. Acesse `/signin` com uma conta listada em **Test users**.
3. Clique em **Fazer Login com o Google** → escolha a conta (o modo padrão **Mesma aba** redireciona para o Google e volta via API para `/signin#ext_code=...`; opcionalmente, na seta ao lado do botão, selecione **Janela popup** para testar também o popup).
4. Esperado: entrada no dashboard + aviso com o login gerado (`name_<yyyyMMddHHmm><6-dígitos>`, ex.: `name_202612070508492173`).
5. Banco: conferir que apenas `Provider = 1` e `ProviderSubject` foram gravados:

```sql
SELECT "Provider", length("ProviderSubject") AS sub_len, "LinkedAtUtc"
FROM kink_consent."UserKinkExternalLogins"
ORDER BY "Id" DESC LIMIT 5;

SELECT "Login", "EmailHash" IS NULL AS sem_email, "PasswordHash" IS NULL AS sem_senha
FROM kink_consent."UserKinks" ORDER BY "Id" DESC LIMIT 5;
```

6. Logs da API: buscar pelo horário do teste e confirmar **ausência** de `eyJ` (prefixo de JWT), do `sub` e de qualquer e-mail.
7. Repetir o login → mesma conta (sem nova linha em `UserKinks`).
8. Executar os cenários do INT no [checklist](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) (vínculo, desvínculo, exclusão por reautenticação, rate limiting).

---

## 12. Passo 10 — Publicar para produção

1. **Google Auth Platform → Audience → Publish app** → confirmar.
2. Com apenas escopos básicos, a publicação é imediata (sem revisão de escopos sensíveis). Se houver **logo**, o Google exigirá **verificação de marca** antes de exibi-la (domínio verificado, política de privacidade acessível e coerente).
3. Criar/confirmar o Client ID de **produção** com as origens de produção.
4. Configurar as variáveis de produção (Passos 6 e 7) e publicar o build.
5. Smoke em produção com uma conta real e depois com uma conta que **não** era test user.

---

## 13. Operação e manutenção

| Tema | Orientação |
| :--- | :--- |
| Rotação | Client ID não é segredo e não expira. Não há secret a rotacionar neste fluxo |
| Troca de Client ID | Adicione o novo em `ClientIds` (backend aceita vários), publique o frontend com o novo, depois remova o antigo |
| **Não excluir** o projeto/cliente | Excluir o OAuth Client derruba o login Google imediatamente. O `sub` do Google é por conta (não por cliente), então recriar o cliente **não** perde vínculos — mas causa indisponibilidade até a reconfiguração |
| Desligar a feature | `Enabled=false` no backend (rotas retornam 404) e `clientId` vazio no frontend (botão some). Contas Google-only ficam sem acesso enquanto desligado — comunicar antes |
| Monitoramento | Acompanhar taxas de 401/503 em `auth/external/google`; 503 recorrente indica bloqueio de saída para `accounts.google.com`/`www.googleapis.com` |
| Acesso ao console | Restrinja papéis no projeto Google (mínimo de Owners); habilite 2FA nas contas administradoras |
| LGPD | Registrar no inventário de dados: "identificador pseudonimizado do Google (`sub`)"; finalidade: autenticação; eliminação: exclusão da conta |

---

## 14. Solução de problemas

| Sintoma | Causa provável | Ação |
| :--- | :--- | :--- |
| Botão não aparece | `clientId` vazio no environment; CSP bloqueando `gsi/client` | Conferir build/environment; console do navegador |
| `Error 400: origin_mismatch` / "The given origin is not allowed for the given client ID" | Origem não cadastrada (porta, `http` vs `https`, `www`) | Adicionar a origem exata no Client; aguardar propagação |
| Popup abre e fecha sem login | COOP `same-origin`; bloqueador de popups | COOP `same-origin-allow-popups`; liberar popups |
| `Error 403: access_denied` em Testing | Conta não está em Test users | Adicionar a conta ou publicar o app |
| API retorna 401 em todo login | Client ID do frontend ≠ `ClientIds` do backend (`aud`); relógio do servidor dessincronizado | Alinhar Client IDs; NTP no servidor |
| API retorna 404 em `auth/external/google` | `Enabled=false` ou `ClientIds` vazio no backend | Conferir variáveis do App Service |
| API retorna 503 | Sem saída HTTPS para Google | Liberar `accounts.google.com` e `www.googleapis.com` no firewall/NSG |
| API retorna 429 | Rate limiting `external-auth` | Aguardar 1 min; revisar `UseForwardedHeaders` se todos os usuários compartilham o IP do proxy |
| Mensagens sobre FedCM / cookies de terceiros no console | Navegador com cookies de terceiros bloqueados | `use_fedcm_for_button` já habilitado; manter login/senha como alternativa |

---

## 15. Checklist rápido

- [ ] Projeto Google Cloud criado (por ambiente ou compartilhado com clients separados)
- [ ] Branding preenchido (nome, suporte, home, privacidade, termos, domínios autorizados)
- [ ] Audience `External`; test users cadastrados
- [ ] Nenhum escopo adicional em Data Access
- [ ] OAuth Client **Web** criado; origens JavaScript corretas (`https://kinkconsentmanager.com`, `www`, SWA / `localhost`); **Authorized redirect URIs** apontando para `/api/v1/auth/external/google/callback`; client secret **não** utilizado
- [ ] Backend: `Enabled=true` + `ClientIds[0]` por ambiente; saída HTTPS para Google
- [ ] Frontend: `externalIdentity.google.clientId` por ambiente (mesmo Client ID do backend)
- [ ] nginx: CSP (`gsi/client`, `gsi/`, `gsi/style`) + COOP `same-origin-allow-popups`
- [ ] Smoke: login, relogin, banco com apenas `Provider` + `ProviderSubject`, logs sem PII
- [ ] App publicado em produção (Audience → Publish app)
- [ ] Inventário LGPD atualizado
