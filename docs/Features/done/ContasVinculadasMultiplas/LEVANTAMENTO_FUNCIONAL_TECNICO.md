# Levantamento Funcional e Técnico — Múltiplas contas vinculadas no perfil

**Projeto:** KinkConsentManager
**Tema:** vincular Google e Microsoft à mesma conta, somente no card "Contas vinculadas" do perfil, com MSAL e liga/desliga por configuração.
**Data:** 15/12/2026
**Status:** levantamento. Nenhum código desta feature foi implementado.
**Origem:** `docs/Melhorias/MELHORIA_MULTIPLAS_CONTAS_VINCULADAS.md` e decisões do usuário em 15/12/2026.

**Documentos irmãos (mesma pasta):**

- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

**Documentos do projeto a atualizar na conclusão:** `docs/README.md`, `docs/ARCHITECTURE.md`, `docs/README-TECNICO.md`, `docs/PROJECT_GUIDELINES.md`, `docs/CHANGELOG.md`, `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md`.

---

## 1. Requisitos do usuário (prevalecem sobre o doc de melhoria)

| ID | Requisito |
|---|---|
| R-01 | Fluxo completo de vínculo de vários provedores (Google e Microsoft) na mesma conta. |
| R-02 | Somente no perfil (card Contas vinculadas). O login atual (Google e Microsoft) não muda. |
| R-03 | Preparar o uso do MSAL (Microsoft Authentication Library). |
| R-04 | Liga/desliga por `appsettings.json` e por variável de ambiente no backend, e por configuração no frontend. |
| R-05 | Padrão: vínculo múltiplo DESABILITADO. O MSAL também começa desabilitado. |
| R-06 | Documento de levantamento, plano e checklist antes de implementar. |
| R-07 | A conta mantém todos os vínculos ao trocar o login, com um ou com vários vínculos (D-05). |
| R-08 | `ExternalLogins.Clear()` só pode ser usado pela ação explícita "Desvincular todos", com botão próprio no card, reaproveitando esse fluxo. |
| R-09 | Cada provedor vinculado tem o seu próprio botão "Desvincular" (sem caixas de seleção). Para escolher qual desvincular, o usuário clica no botão da linha daquele provedor. |
| R-10 | A proposta é **somar** formas de login na mesma conta, nunca trocar uma pela outra. Quem se cadastrou com Google pode vincular Microsoft (e vice-versa) e entrar na mesma conta por qualquer uma delas. |
| R-11 | Desvincular a **última** forma de login é permitido, mas **apaga a conta**. A tela mostra um aviso claro antes, e a exclusão só acontece com confirmação explícita. |
| R-12 | No fim da entrega, um passo a passo de configuração do MSAL no portal Microsoft Entra. |

## 2. Estado atual (código ativo)

### 2.1 Frontend

| Ponto | Arquivo:linha | Comportamento |
|---|---|---|
| Regra do botão Vincular | `frontend/src/app/features/profile/components/linked-accounts-panel/linked-accounts-panel.component.ts:72` | `canLink: provider === 'Google' && enabledProviders.includes(provider)`. Por isso Microsoft não tem botão. |
| Lista de linhas | `linked-accounts-panel.component.ts:61-75` | União de provedores habilitados e vinculados. |
| Trava local de desvínculo | `linked-accounts-panel.component.ts:73` | `unlinkWouldLock: !hasPassword && linked.length <= 1`. |
| Vincular | `linked-accounts-panel.component.ts:88-109` | `accountApi.linkExternalProvider(provider, idToken)`. |
| Cliente Microsoft | `frontend/src/app/core/external-identity/microsoft/microsoft-identity.client.ts:71-154` | Botão neutro que faz redirecionamento para `/api/v1/auth/external/microsoft/challenge`. Ignora `_onIdToken` (`:74`), por isso não serve para vínculo. |
| Contrato do cliente | `frontend/src/app/core/external-identity/external-identity-client.ts:23-41` | `renderButton(host, options, onIdToken)`. O contrato já entrega `id_token` ao chamador. O Google o usa. |
| Registry | `frontend/src/app/core/external-identity/external-identity-registry.service.ts:14-31` | `enabledProviders()` e `get(provider)`. |
| Configuração do frontend | `frontend/src/environments/environment.ts:136-139` | `externalIdentity: { google, microsoft: { enabled } }`, definida em build-time. |
| Injeção das flags | `frontend/scripts/external-identity-config-updater.js:79-81` | Lê `KCM_GOOGLE_ENABLED`, `KCM_GOOGLE_CLIENT_ID`, `KCM_MICROSOFT_ENABLED` no build. |
| Uso do endpoint de providers | busca em `frontend/src` | O frontend não chama `GET auth/external/providers`. A configuração é só de build. |
| Cabeçalhos | `frontend/nginx.conf:77,105,117,132,146` | `Cross-Origin-Opener-Policy: same-origin-allow-popups`. Conferir na CSP `connect-src` e `frame-src` para `login.microsoftonline.com`. |

### 2.2 Backend

| Ponto | Arquivo:linha | Comportamento |
|---|---|---|
| Tabela de vínculos | `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkExternalLogin.cs:10-31` | 1:N, `ProviderSubjectHash` e versão do pepper. Sem e-mail, nome ou token. |
| Índices | `.../Infrastructure/Data/Configurations/UserKinkExternalLoginConfiguration.cs:33-38` | Único `(Provider, ProviderSubjectHash)` e único `(UserKinkId, Provider)`. |
| Cascade | `UserKinkExternalLoginConfiguration.cs:40-43` e `.../Repositories/UserKinkRepository.cs:197-205` | FK com `Cascade`. `HardDeleteWithCascadeAsync` também carrega `ExternalLogins`. |
| Endpoints de conta | `backend/APIs/KinkConsentManager.API/Controllers/V1/AccountsController.cs:73-135` | `POST` e `DELETE api/v1/account/external-logins/{provider}`, autenticados. |
| Vincular | `.../Service/Services/ExternalLoginAccountService.cs:60-118` | Valida o `id_token` via `_externalIdentityService.ValidateAsync(provider, idToken)` (`:76`). Não há limite entre provedores diferentes. |
| Conflitos | `ExternalLoginAccountService.cs:91-101` | 409 `Auth.ExternalAlreadyLinkedToAnotherAccount` (sem revelar a outra conta) e 409 `Auth.ExternalProviderAlreadyLinked`. |
| Corrida | `ExternalLoginAccountService.cs:161-205` | Captura de violação de unicidade e resolução. |
| Desvincular | `ExternalLoginAccountService.cs:208-278` | Trava de último método 422 `Auth.ExternalUnlinkWouldLockAccount` (`:239-245`). Revoga as demais sessões (`:255`). |
| Troca de login | `ExternalLoginAccountService.cs:317-318` | `user.ExternalLogins.Clear()` em `ChangeLoginAsync`. O DTO devolve `linkedProviders` capturado antes (`:317` e `:339`). Ver RK-01. |
| Login Microsoft atual | `.../Service/API/DI/AuthenticationExtensions.cs:28-40`, `.../Controllers/V1/AuthController.cs:139-173`, `.../Cqrs/Authentication/Commands/CompleteExternalLoginCommand.cs:70-71` | OIDC no backend (Authorization Code com PKCE) via SDK. O callback volta ao frontend com `#ext_code`. |
| Validador de `id_token` | `.../Service/API/DI/WebApplicationBuilderServicesConfigure.cs:119-136` | `AddSmartCoreHubExternalIdentity().AddGoogle().AddMicrosoft()` e `PostConfigure` que preenche `ClientIds` da Microsoft a partir de `Authentication:Microsoft:ClientId`. A validação de assinatura, `iss`, `aud` e JWKS é do SDK (binário), fora do repositório. |
| Configuração | `backend/APIs/KinkConsentManager.API/appsettings.json:66-97` | `Authentication:Microsoft` (`Enabled:false`) e `Authentication:ExternalIdentity:Providers:*` (`Enabled:false`). Microsoft usa `MetadataAddress` em `/common/v2.0`, sem `ValidIssuers`, `SubjectClaimType: sub`. |
| Mensagens | `.../Domain/Localization/MessageKeys/AuthenticationMessageKeys.cs:99` e `AuthMessages{,.pt-BR,.es-ES}.resx` | Chaves de vínculo já existem. |

### 2.3 Conclusão

O backend já aceita N vínculos, no máximo um por provedor, e já aceita Microsoft no `POST external-logins/microsoft`. Faltam três coisas:

- obter um `id_token` Microsoft dentro do perfil (hoje só há redirecionamento);
- a regra de exibição do botão;
- o liga/desliga configurável.

## 3. Alternativas para o `id_token` Microsoft no vínculo

| | A) MSAL.js em popup (reuso do POST atual) | B) Redirecionamento com challenge e callback autenticados no backend |
|---|---|---|
| Como funciona | `@azure/msal-browser` abre popup, faz Authorization Code + PKCE e devolve `idToken`. O frontend chama `POST api/v1/account/external-logins/microsoft`. | Novo `GET challenge` autenticado e novo callback que chama `LinkAsync` com o principal. |
| Mudança no login | Nenhuma. | Nenhuma, mas duplica o caminho de OIDC. |
| Backend novo | Praticamente só a trava de configuração. O validador de `id_token` Microsoft já existe. | Endpoints novos, cookie ou estado ligando a sessão ao fluxo. |
| Autenticação do callback | Não precisa. O frontend já tem a sessão e envia o Bearer. | O callback é um GET de navegador sem o Bearer em memória. Exige estado assinado ligado ao usuário. `AuthCookie` é `SameSite: Strict` (`appsettings.json:62`). É frágil e o principal risco. |
| Testabilidade | Cliente MSAL falso em Jest. Fluxo real só em homologação (PEND-07). | Idem, e mais difícil. |
| Segurança | MSAL cuida de PKCE, `state` e `nonce`. O backend valida `iss`, `aud`, assinatura e exp. | Controle total no servidor, porém mais superfície. |

**Recomendação: A (MSAL em popup).**

- Reaproveita o POST e a validação existentes.
- Não mexe no login.
- Evita o problema de autenticar o callback.
- Usa só `@azure/msal-browser`, que não depende de framework. `@azure/msal-angular` só entra se o suporte ao Angular 22 for confirmado (D-03).
- O MSAL carrega por `import()` dinâmico no clique, para não pesar o bundle do login.

**Ponto crítico de identidade.** O `sub` do `id_token` Microsoft é por aplicativo. O MSAL deve usar o mesmo `ClientId` do OIDC de login (`Authentication:Microsoft:ClientId`). Com outro app o `sub` muda e o vínculo não bateria com o login. O registro do app no Entra precisa de uma plataforma "Single-page application" com o redirect do popup, além da plataforma Web já usada pelo login.

## 4. Arquitetura proposta

### 4.1 Backend

- Nova classe de opções `ExternalLinkingOptions` em `backend/Core/KinkConsentManager.Core/Domain/Options/`, seção `Authentication:ExternalLinking`, lida por `IOptionsMonitor`:
  - `MultipleProvidersEnabled` (bool, padrão `false`).
- Em `ExternalLoginAccountService.LinkAsync`, antes de persistir (e depois de validar o token e tratar o vínculo já existente): se `MultipleProvidersEnabled == false` e a conta já tem vínculo de OUTRO provedor, recusar.
  - Status 403, chave nova `Auth.ExternalMultipleLinksDisabled` nos 3 `.resx`.
  - Texto pt-BR: "Vincular mais de um provedor de login está desativado neste ambiente."
  - O 409 `ExternalProviderAlreadyLinked` do mesmo provedor continua igual.
- Contas que já têm 2 ou mais vínculos continuam funcionando. O flag só impede novos vínculos de outro provedor, e o desvínculo continua permitido.
- Sem migração. A tabela e os índices atuais já modelam o caso. Confirmar na snapshot `KinkConsentManagerDbContextPostgreSqlModelSnapshot.cs` que não há divergência (esperado: nenhuma).
- O controller continua fino. A regra fica no serviço.

### 4.1.1 Desvincular um provedor e desvincular todos

| Ação | Endpoint proposto | Regra |
|---|---|---|
| Desvincular um provedor (botão da linha, já existe) | `DELETE api/v1/account/external-logins/{provider}` | Mantido. Ganha só a regra da última forma de login (abaixo), com `confirmAccountDeletion` opcional. |
| Desvincular todos (novo) | `DELETE api/v1/account/external-logins` | Único ponto que usa `user.ExternalLogins.Clear()`. |

Regras comuns às duas ações:

- **Última forma de login (R-11, substitui a trava 422 como resultado final):**
  - Com senha: remover todos os vínculos é um desvínculo comum. A conta continua, com login por senha.
  - Sem senha, e a ação deixaria zero vínculos: a ação **exclui a conta**, pelo mesmo fluxo da exclusão de conta já existente (`AccountService` com `HardDeleteWithCascadeAsync`, que respeita `R-GOV-ACCOUNT-DELETION`). Vale para o botão da linha e para "Desvincular todos".
  - Proteção contra exclusão acidental: o pedido precisa trazer `confirmAccountDeletion: true`. Sem esse campo, o backend continua respondendo 422 `Auth.ExternalUnlinkWouldLockAccount` e não remove nada. Assim nenhum cliente antigo ou chamada acidental apaga a conta.
  - Com a confirmação, a exclusão revoga todas as sessões (inclusive a atual), a resposta indica `accountDeleted: true` e o frontend faz logout e leva à tela inicial com mensagem localizada.
  - O `arquiteto` confirma no início do BE-4 quais confirmações a exclusão de conta atual exige (senha, palavra digitada etc.) e reaproveita o mesmo nível de confirmação na tela.
- **Sessões:** revogar os refresh tokens das outras sessões uma única vez, mantendo a sessão atual, como no desvínculo atual (`ExternalLoginAccountService.cs:255`).
- **Validação:** provedor desconhecido ou não vinculado segue as respostas atuais (`Auth.ExternalNotLinked`), sem revelar dados de outras contas.
- **Retorno:** o DTO devolve os vínculos que realmente ficaram salvos.
- **Independe do flag:** as duas ações funcionam com `MultipleProvidersEnabled` ligado ou desligado. Remover vínculo nunca aumenta a exposição.
- **Logs:** só `UserKinkId` e os nomes dos provedores.
- **Controller fino:** os dois endpoints usam o `IApplicationDispatcher`, a política de rate limit de conta e o validador FluentValidation do corpo.

#### Implementação do BE-4 (contrato final, 15/12/2026)

- **O que a exclusão de conta atual exige:** `DELETE api/v1/account` (`AccountService.DeleteAccountAsync`) valida o literal `DELETE` e uma reautenticação: senha atual (conta com senha) ou, para conta sem senha, `externalProvider` + `externalIdToken` recente (até 5 minutos) da mesma identidade vinculada.
- **Escolha:** para a conta sem senha, desvincular a última forma de login reproduz o mesmo nível de exigência. O backend reaproveita `IAccountService.DeleteAccountAsync` (que usa `HardDeleteWithCascadeAsync`, remove vínculos, refresh tokens e dados em cascata e invalida o cache de compartilhamento), com o literal `DELETE` preenchido pelo servidor e a reautenticação vinda do corpo. Nenhuma lógica de exclusão foi duplicada.
- **Como a confirmação chega:** query `?confirmAccountDeletion=true` (explícita contra chamada acidental) mais o corpo opcional `{ refreshToken?, externalProvider?, externalIdToken? }` (`UnlinkExternalLoginRequestDto`).
  - Sem `confirmAccountDeletion=true`: 422 `Auth.ExternalUnlinkWouldLockAccount`, nada é removido.
  - Com a confirmação e reautenticação válida: conta excluída, todas as sessões somem (inclusive a atual), resposta 200 com `data.accountDeleted = true` e `data.linkedProviders = []`.
  - Com a confirmação e reautenticação inválida, ausente ou antiga: a falha da exclusão de conta é devolvida (401/422) e nada é removido.
  - Conta com senha ou ação que mantém outro vínculo: `confirmAccountDeletion` é ignorado e o desvínculo é comum.
- **Endpoints:** `DELETE api/v1/account/external-logins/{provider}` e `DELETE api/v1/account/external-logins` (novo, `UnlinkAllAsync`, único uso de `ExternalLogins.Clear()`, que apenas espelha na entidade o que já foi removido em transação). Ambos exigem Bearer e usam a política de rate limit `ExternalAuth`.
- **Chaves resx novas:** `Auth.ExternalMultipleLinksDisabled` (403) e `Auth.ExternalAllUnlinked` (200). A exclusão reaproveita `Account.Deleted`.

### 4.2 Frontend

- `environment.ts` e `environment.prod.ts`: dentro de `externalIdentity` adicionar:
  - `multipleLinks: { enabled: false }`;
  - `microsoft.msal: { enabled: false, clientId: '', authority: 'https://login.microsoftonline.com/common', redirectPath: '/msal-redirect.html' }`.
- `external-identity-config-updater.js`: ler `KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED`, `KCM_MICROSOFT_MSAL_ENABLED` e `KCM_MICROSOFT_MSAL_CLIENT_ID`. Com valor ausente ou inválido, manter `false`.
- Novo serviço `MicrosoftMsalLinkClient` em `core/external-identity/microsoft/`:
  - carrega `@azure/msal-browser` por `import()` e chama `loginPopup` com `scopes: ['openid']`;
  - devolve `idToken` ao callback, nunca persiste o token e usa `cacheLocation: 'memory'`.
- `MicrosoftIdentityClient.renderButton` delega ao MSAL quando `options.mode === 'link'` e o MSAL está ligado. No modo de login nada muda.
- `LinkedAccountsPanelComponent`: remover `provider === 'Google'`. Nova regra de `canLink`:
  - `enabledProviders.includes(provider)`;
  - `&& !linked`;
  - `&& (multipleLinks.enabled || linked.length === 0)`;
  - `&& (provider !== 'Microsoft' || msal.enabled)`.
- Com o flag desligado e um vínculo existente, o botão Vincular dos demais provedores fica oculto. Desvincular continua disponível.
- Card Contas vinculadas, ações novas:
  - cada linha vinculada mantém o seu botão "Desvincular" (sem caixas de seleção);
  - botão "Desvincular todos", visível com 1 ou mais vínculos;
  - quando a ação removeria a última forma de login de uma conta sem senha (botão da linha ou "Desvincular todos"), o diálogo troca para o **aviso de exclusão de conta**: texto destacado dizendo que a conta e todos os checklists, links e dados serão apagados de forma definitiva, sugestão de criar uma senha ou vincular outro provedor antes, e confirmação explícita no mesmo padrão da exclusão de conta atual. O botão de confirmar usa estilo de ação destrutiva;
  - as duas ações pedem confirmação no diálogo já usado pelo desvínculo atual, listando os provedores afetados;
  - a trava local usa a mesma regra do backend: sem senha, não deixar zero vínculos. A regra do backend é a que vale;
  - textos, `aria-label` e `title` nos 3 idiomas.

### 4.3 Desligado por padrão

O padrão é desligado nas duas pontas.

- Frontend ligado e backend desligado: o clique retorna 403 com mensagem localizada.
- Frontend desligado e backend ligado: só o botão fica oculto.

Esse é o comportamento seguro.

## 5. Segurança e LGPD

- Guardar só `ProviderSubjectHash` com versão do pepper. Nenhum e-mail, nome, foto ou token do provedor é salvo ou logado.
- MSAL com Authorization Code e PKCE. O MSAL gera `state` e `nonce`. O backend continua validando assinatura (JWKS), `aud` igual ao `ClientId`, `exp` e `iss`.
- **Verificar no SDK (não está no repositório):** como o validador Microsoft trata o `iss` multi-tenant em `/common`, onde o `iss` traz o `tid` do usuário e contas pessoais usam um `tid` fixo. O `appsettings.json` não define `ValidIssuers` para a Microsoft. Fazer um teste com `id_token` real em homologação. Se o SDK não cobrir, definir a regra de `iss` e de `tid` no serviço.
- Rate limiting: o POST já usa a política `ExternalAuth`.
- Sessão: o vínculo exige Bearer. O backend não confia em dados do frontend sobre qual conta vincular.
- COOP já é `same-origin-allow-popups`, adequado ao popup. Conferir a CSP (`connect-src` e `frame-src`) para `https://login.microsoftonline.com`.
- A página de redirect do popup deve ser estática, fora do roteador Angular, e estar registrada no Entra como URI de SPA.
- Se o vínculo já for de outra conta, responder 409 sem identificador.
- Logs só com `UserKinkId` e provedor.

## 6. Configuração

| Camada | Chave | Variável de ambiente | Padrão |
|---|---|---|---|
| Backend | `Authentication:ExternalLinking:MultipleProvidersEnabled` | `Authentication__ExternalLinking__MultipleProvidersEnabled` | `false` |
| Frontend (build) | `externalIdentity.multipleLinks.enabled` | `KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED` | `false` |
| Frontend (build) | `externalIdentity.microsoft.msal.enabled` | `KCM_MICROSOFT_MSAL_ENABLED` | `false` |
| Frontend (build) | `externalIdentity.microsoft.msal.clientId` | `KCM_MICROSOFT_MSAL_CLIENT_ID` | vazio |

A seção nova fica sob `Authentication`, onde já vivem os provedores. Não usamos `ExternalAuth:...` porque `RateLimiting:ExternalAuth` já existe (`appsettings.json:113`), e o nome repetido confundiria.

## 7. Riscos

| ID | Risco | Mitigação |
|---|---|---|
| RK-01 | `ExternalLogins.Clear()` em `ChangeLoginAsync` (`ExternalLoginAccountService.cs:318`) pode apagar todos os vínculos ao trocar o login. A resposta usa `linkedProviders` capturado antes (`:317` e `:339`), então pode listar vínculos que já foram apagados. Com N vínculos o dano aumenta. | Decisão D-05: remover o `Clear()`. Testes de integração com 1 e com 2 vínculos: trocar o login, consultar o banco e conferir que os vínculos continuam e que o login externo segue entrando na mesma conta. Também vale para conta sem senha, que hoje ficaria sem método de login. |
| RK-02 | Cascade na exclusão da conta. | Teste de integração: conta com 2 vínculos, `DELETE` da conta, nenhuma linha em `UserKinkExternalLogins`. Respeita `R-GOV-ACCOUNT-DELETION`. |
| RK-03 | Índices e snapshot EF. | Conferir snapshot e migrações. Esperado: sem migração nova. |
| RK-04 | Concorrência: dois vínculos simultâneos. | A captura de violação de unicidade já existe (`:161-205`). Teste que força a corrida entre dois provedores. |
| RK-05 | `sub` diferente por aplicativo. | Usar o mesmo `ClientId` do login. |
| RK-06 | `iss` multi-tenant no SDK. | Teste com token real em homologação. |
| RK-07 | Não é possível testar o login real localmente (PEND-07). | Testes com cliente MSAL falso e validador falso. QA do fluxo real só em homologação. |
| RK-08 | Dependência nova (`@azure/msal-browser`). | Aprovação do usuário e verificação de compatibilidade e vulnerabilidades. |
| RK-09 | Desvincular o último método apaga a conta (D-09). Risco de exclusão acidental. | Exige `confirmAccountDeletion: true`; sem ele, 422 como hoje. Aviso destrutivo na tela. Testes de que nada é apagado sem confirmação e de que tudo é apagado (cascade) com confirmação. |

## 8. Fora de escopo

- Qualquer mudança no fluxo de login (Google ou Microsoft).
- Provedor principal (`IsPrimary`).
- Mais de um vínculo do mesmo provedor por conta.
- Exigir senha para desvincular.
- Outros provedores (Apple etc.).
- Endpoint `GET external-logins` (a lista continua em `UserKinkDto.LinkedProviders`).
- Troca do login para MSAL.

## 9. Decisões

| ID | Decisão | Recomendada |
|---|---|---|
| D-01 | Um vínculo por provedor por conta. | Sim (já é o índice atual). |
| D-02 | Sem provedor principal e sem exigir senha para desvincular. | Sim. |
| D-03 | MSAL em popup com `@azure/msal-browser` (alternativa A). | Sim. |
| D-04 | Chaves e nomes da seção 6. | Sim. |
| D-05 | `ChangeLoginAsync` deve manter ou limpar os vínculos? | **Decidido pelo usuário em 15/12/2026: manter sempre.** A conta mantém todos os vínculos ao trocar o login, tanto no modo atual (um vínculo) quanto com vários vínculos. Remover o `ExternalLogins.Clear()` e devolver os vínculos reais persistidos. É correção de risco já existente hoje, independente do flag e do MSAL. |
| D-06 | Flag desligado: recusa 403 com chave resx nova. | Sim. |
| D-07 | `ExternalLogins.Clear()` só na ação "Desvincular todos". | **Decidido pelo usuário em 15/12/2026.** |
| D-08 | Escolha do provedor a desvincular por botão "Desvincular" em cada linha, sem caixas de seleção nem endpoint de lista. | **Decidido pelo usuário em 15/12/2026** (revisa a proposta anterior de caixas de seleção). |
| D-09 | Desvincular a última forma de login de conta sem senha apaga a conta, com aviso e confirmação explícita. | **Decidido pelo usuário em 15/12/2026.** Regras na seção 4.1.1. |
| D-10 | Dependência `@azure/msal-browser`. | **Aprovada pelo usuário em 15/12/2026.** |
| D-11 | Desvincular a última forma de login de conta sem senha exige o MESMO nível da exclusão de conta atual: aviso destrutivo, confirmação explícita no padrão do `delete-account-panel` (digitar `DELETE` e marcar o entendimento) e login de novo no provedor (`id_token` novo) antes de apagar. Sem reautenticação disponível (ex.: Microsoft com MSAL desligado), a exclusão não é permitida. | **Decidido pelo usuário em 15/12/2026.** |
