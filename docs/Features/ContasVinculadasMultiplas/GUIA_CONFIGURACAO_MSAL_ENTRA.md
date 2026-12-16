# Guia passo a passo: configurar o MSAL no Microsoft Entra

> Feature: Contas vinculadas múltiplas (item DOC-04 do [checklist](CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)).
> Público: quem administra o registro de aplicativo no portal Entra e as variáveis de ambiente do frontend e da API.

## 1. O que este guia habilita

- O vínculo da Microsoft no perfil (card **Contas vinculadas**) passa a usar o MSAL (`@azure/msal-browser`) em um popup.
- O novo login na Microsoft, exigido antes de excluir a conta ou de desvincular a última forma de login, também usa o MSAL.
- **O login da tela inicial não muda.** Ele continua no fluxo atual (`/signin-microsoft`).
- Vincular mais de um provedor (Google e Microsoft na mesma conta) depende de uma chave própria, desligada por padrão (seção 5).

Sem o MSAL ativo, a Microsoft não consegue fazer o novo login no perfil. A tela bloqueia esse caminho e explica o motivo.

## 2. Pré-requisitos

- Acesso ao [portal do Microsoft Entra](https://entra.microsoft.com) com o papel **Application Administrator** (ou **Cloud Application Administrator**) no tenant que já tem o registro de aplicativo do login Microsoft.
- A URL pública do frontend de cada ambiente. Exemplos: `https://homolog.seudominio.com` e `https://app.seudominio.com`.
- Acesso às variáveis do pipeline de build do frontend e às configurações da API (App Service ou Container App).

## 3. Registro de aplicativo: usar o mesmo Client ID

Use o **mesmo registro de aplicativo** (mesmo *Application (client) ID*) que a API já aceita em `Authentication:ExternalIdentity:Providers:Microsoft:ClientIds`.

O `id_token` emitido para o MSAL traz esse Client ID no `aud`. A API só aceita o token quando o `aud` está na lista `ClientIds`. Um registro novo exigiria incluir o novo ID nessa lista.

1. No portal, abra **Identity > Applications > App registrations**.
2. Abra o registro usado hoje pelo login Microsoft.
3. Em **Overview**, copie o **Application (client) ID**. Ele será usado nas seções 4.4 e 5.

### 3.1 Tipos de conta suportados

Em **Authentication > Supported account types**, confira o valor atual:

| Opção no portal | `authority` do MSAL |
| --- | --- |
| Contas em qualquer diretório e contas pessoais da Microsoft | `https://login.microsoftonline.com/common` (padrão do projeto) |
| Somente contas em qualquer diretório organizacional | `https://login.microsoftonline.com/organizations` |
| Somente contas pessoais da Microsoft | `https://login.microsoftonline.com/consumers` |
| Somente este diretório | `https://login.microsoftonline.com/<TENANT_ID>` |

O projeto usa `common` em `environment.ts` e `environment.prod.ts` (`externalIdentity.microsoft.msal.authority`). Se o registro aceitar outro tipo de conta, ajuste esse valor no arquivo de ambiente para o mesmo da tabela.

## 4. Plataforma "Single-page application"

O login atual usa a plataforma **Web**, com o redirect `/signin-microsoft` da API. O MSAL no navegador exige a plataforma **Single-page application (SPA)**, que usa o fluxo *Authorization Code com PKCE* e não usa segredo.

As duas plataformas convivem no mesmo registro. **Não remova nem altere a plataforma Web.**

### 4.1 Adicionar a plataforma

1. No registro, abra **Authentication** (ou **Manage > Authentication**).
2. Clique em **Add a platform** e escolha **Single-page application**.
3. Em **Redirect URIs**, informe a página de retorno do popup do MSAL em cada ambiente:
   - `https://app.seudominio.com/msal-redirect.html`
   - `https://homolog.seudominio.com/msal-redirect.html`
   - para teste local: `http://localhost:4200/msal-redirect.html`
4. **Não marque** *Access tokens* nem *ID tokens* em **Implicit grant and hybrid flows**. O MSAL 2+ usa PKCE e não precisa do fluxo implícito.
5. Clique em **Configure** e depois em **Save**.

### 4.2 Conferir a página de retorno

- `msal-redirect.html` é servida na raiz do frontend, na mesma origem do app. Ela vem de `frontend/src/msal/` e é copiada no build pelo `angular.json`, junto com `msal-redirect-bridge.min.js`.
- Depois do deploy, abra `https://<seu-dominio>/msal-redirect.html` no navegador. A página deve carregar em branco e sem erro 404.
- O redirect URI precisa ser **idêntico**: mesmo esquema, domínio, porta e caminho, sem barra no final. Qualquer diferença gera o erro `AADSTS50011`.

### 4.3 Token e permissões

1. Em **Token configuration**, nenhuma claim opcional é necessária. O backend usa só o `sub`.
2. Em **API permissions**, confira se existe **Microsoft Graph > openid** (*Delegated*). Se faltar, adicione: **Add a permission > Microsoft Graph > Delegated permissions > openid**.
3. O MSAL pede apenas o escopo `openid`, com `prompt: select_account`. Não é preciso consentimento de administrador.

### 4.4 O que **não** fazer

- Não crie *client secret* para o MSAL. Uma SPA é um cliente público.
- Não reutilize na plataforma SPA o redirect `/signin-microsoft` da plataforma Web.
- Não ative **Allow public client flows** (*Advanced settings*). Essa opção é para fluxos de dispositivo ou desktop, não para SPA.

## 5. Variáveis de ambiente

### 5.1 Frontend (tempo de build)

`frontend/scripts/external-identity-config-updater.js` injeta estes valores em `environment.prod.ts` durante o build. Configure-os no pipeline de cada ambiente:

| Variável | Valor | Efeito |
| --- | --- | --- |
| `KCM_MICROSOFT_ENABLED` | `true` | Exibe a Microsoft como provedor (já existente). |
| `KCM_MICROSOFT_MSAL_ENABLED` | `true` | Liga o MSAL para o vínculo e o novo login no perfil. Padrão `false`. |
| `KCM_MICROSOFT_MSAL_CLIENT_ID` | Client ID da seção 3 | Client ID que o MSAL usa. |
| `KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED` | `true` ou `false` | Mostra o botão para vincular um 2º provedor. Padrão `false`. |

Variáveis vazias não alteram o arquivo de ambiente; o valor versionado continua valendo.

### 5.2 API (tempo de execução)

| Chave JSON | Variável de ambiente | Valor |
| --- | --- | --- |
| `Authentication:ExternalIdentity:Providers:Microsoft:Enabled` | `Authentication__ExternalIdentity__Providers__Microsoft__Enabled` | `true` |
| `Authentication:ExternalIdentity:Providers:Microsoft:ClientIds:0` | `Authentication__ExternalIdentity__Providers__Microsoft__ClientIds__0` | Client ID da seção 3 |
| `Authentication:ExternalLinking:MultipleProvidersEnabled` | `Authentication__ExternalLinking__MultipleProvidersEnabled` | `true` ou `false` (padrão `false`) |

Ligue a chave de vínculo múltiplo **com o mesmo valor** no frontend (`KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED`) e na API. Com o frontend ligado e a API desligada, vincular um 2º provedor retorna `403` (`Auth.ExternalMultipleLinksDisabled`) e a tela mostra essa mensagem traduzida.

A tabela completa está em [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md), seção 4.6.3.

### 5.3 CSP e COOP

`frontend/nginx.conf` já libera `https://login.microsoftonline.com` e `https://login.live.com` em `connect-src` e `frame-src`. O cabeçalho `Cross-Origin-Opener-Policy` continua `same-origin-allow-popups`, que o popup do MSAL exige.

Se houver CDN, Front Door ou gateway na frente do nginx que reescreva esses cabeçalhos, aplique a mesma liberação lá.

## 6. Ordem segura de ativação

1. Configure o registro no Entra (seções 3 e 4).
2. Publique a API com o `ClientId` na lista `ClientIds`, sem ligar o vínculo múltiplo.
3. Publique o frontend com `KCM_MICROSOFT_MSAL_ENABLED=true` e `KCM_MICROSOFT_MSAL_CLIENT_ID`.
4. Faça o teste da seção 7 em homologação.
5. Só depois, se desejado, ligue o vínculo múltiplo **na API e no frontend**.

Para desligar, volte `KCM_MICROSOFT_MSAL_ENABLED` e as chaves de vínculo múltiplo para `false`. Nenhum vínculo já gravado é apagado.

## 7. Teste ponta a ponta em homologação

| # | Passo | Resultado esperado |
| --- | --- | --- |
| 1 | Abra `/msal-redirect.html` | Página em branco, sem 404. |
| 2 | Entre com uma conta Google e abra o perfil | O card mostra o Google vinculado. |
| 3 | Com vínculo múltiplo **desligado**, procure o botão da Microsoft | O botão de vincular não aparece. |
| 4 | Ligue o vínculo múltiplo na API e no frontend e clique em **Vincular Microsoft** | Abre o popup da Microsoft, com seleção de conta. |
| 5 | Conclua o login no popup | O popup fecha e o card lista Google e Microsoft. |
| 6 | Saia e entre pela Microsoft na tela inicial | Entra na **mesma conta**, com os dois vínculos. |
| 7 | Troque o login (fluxo atual) | Os dois vínculos continuam. |
| 8 | Clique em **Desvincular** na Microsoft | Só a Microsoft sai; o Google continua. |
| 9 | Numa conta sem senha e com só a Microsoft, clique em **Desvincular** | Aparece o aviso de exclusão. É preciso digitar `DELETE`, marcar a confirmação e entrar de novo na Microsoft pelo popup. A conta é excluída e a sessão é encerrada. |
| 10 | Veja o console do navegador durante os passos | Sem erro de CSP nem de COOP. |

## 8. Erros comuns

| Erro | Causa provável | Correção |
| --- | --- | --- |
| `AADSTS50011` (redirect URI mismatch) | Redirect URI da plataforma SPA diferente da URL do app | Seção 4.1: cadastre a URL exata. |
| `AADSTS9002326` (cross-origin token redemption) | Redirect URI cadastrado na plataforma **Web**, não na **SPA** | Mova o URI para a plataforma SPA. |
| `AADSTS700054` (response_type id_token not enabled) | Configuração antiga de fluxo implícito | Confira se o URI está na plataforma SPA. Não ligue o fluxo implícito. |
| Popup abre e fecha sem vincular, com erro de COOP no console | Cabeçalho COOP reescrito por proxy ou CDN | Seção 5.3. |
| `Refused to connect` ou `Refused to frame` no console | CSP sem os domínios da Microsoft | Seção 5.3. |
| API retorna `401` ao vincular | Client ID do MSAL fora de `ClientIds` na API | Seção 5.2. |
| API retorna `403` com `ExternalMultipleLinksDisabled` | Vínculo múltiplo desligado na API | Seção 5.2. |
| Popup bloqueado | Bloqueador de popups do navegador | Permita popups para o domínio do app. A tela mostra a mensagem de erro do popup. |

## 9. Pendências que dependem de homologação

- **B0-03, validação de `iss` e `tid`:** com `authority` `common`, o emissor do token varia conforme o tenant. Confirme em homologação que a validação de emissor do SDK aceita tokens de contas pessoais e organizacionais, e registre o resultado no checklist.
- **QA-02:** fluxo real da Microsoft, passos 4 a 9 da seção 7.
