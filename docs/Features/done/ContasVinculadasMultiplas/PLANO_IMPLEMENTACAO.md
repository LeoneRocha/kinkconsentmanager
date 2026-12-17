# Plano de Implementação — Múltiplas contas vinculadas no perfil

**Projeto:** KinkConsentManager
**Data:** 15/12/2026
**Status:** planejado. A implementação só começa depois da confirmação das decisões do levantamento.
**Levantamento:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)
**Progresso:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

O plano segue a alternativa A do levantamento: MSAL em popup, reaproveitando o `POST api/v1/account/external-logins/{provider}`. O login não muda. Tudo fica desligado por padrão.

---

## 1. Princípios

- Controller fino: só `IApplicationDispatcher`. A regra do flag fica em `ExternalLoginAccountService`.
- Reuso do `SmartCoreHub.Core.SDK` (validação de `id_token`, hashes de identidade).
- Schema `kink_consent` e `AsNoTracking` em leituras. Sem migração esperada.
- Transações compatíveis com `EnableRetryOnFailure` (executor já usado no desvínculo).
- Frontend: `core/`, `shared/` e `features/`. 4+1, `OnPush`, Signals. Storage só pelo `StorageService`. O `id_token` nunca é persistido.
- i18n em pt-BR, en-US e es-ES. Mensagens do backend em `AuthMessages*.resx`.
- Layout clássico (`R-GOV-CLASSIC-LAYOUT`): conferir que o card Contas vinculadas continua correto nos dois layouts.

## 2. Blocos

### Bloco B0: verificações (sem código de produção)

- Conferir a snapshot EF e os nomes de índice da tabela `UserKinkExternalLogins` (esperado: sem migração).
- Escrever um teste de integração que mostre o efeito de `ExternalLogins.Clear()` (RK-01).
- Confirmar no SDK como `iss` e `tid` são validados para Microsoft `/common`.
- Registrar no Entra a plataforma SPA e o redirect do popup (ação manual do usuário).
- Confirmar a compatibilidade de `@azure/msal-browser` com a stack e obter aprovação para a dependência.

### Bloco BE-1: opções, flag e regra

Arquivos:

- criar `backend/Core/KinkConsentManager.Core/Domain/Options/ExternalLinkingOptions.cs` (`SectionName = "Authentication:ExternalLinking"`, `MultipleProvidersEnabled = false`);
- alterar `.../Service/API/DI/WebApplicationBuilderServicesConfigure.cs` (registrar `Configure<ExternalLinkingOptions>`);
- alterar `.../Service/Services/ExternalLoginAccountService.cs` e `ExternalAuthenticationDependencies.cs` (injetar `IOptionsMonitor`);
- alterar `.../Domain/Localization/MessageKeys/AuthenticationMessageKeys.cs` (`ExternalMultipleLinksDisabled`);
- alterar `.../Infrastructure/Localization/Resources/AuthMessages.resx`, `.pt-BR.resx` e `.es-ES.resx`;
- alterar `backend/APIs/KinkConsentManager.API/appsettings.json` (bloco `Authentication:ExternalLinking` com `false`).

Regra: em `LinkAsync`, depois do token válido e do conflito de identidade, se o flag é falso e a conta tem vínculo de outro provedor, retornar 403 com a chave nova.

Testes NUnit (nomes em inglês):

- `ExternalLoginAccountServiceTests`:
  - `LinkAsync_WhenFlagDisabledAndOtherProviderLinked_ShouldReturnForbidden`
  - `LinkAsync_WhenFlagDisabledAndNoLinks_ShouldLinkFirstProvider`
  - `LinkAsync_WhenFlagEnabledAndOtherProviderLinked_ShouldLinkSecondProvider`
  - `LinkAsync_WhenSameProviderAlreadyLinked_ShouldKeepConflict`
  - `LinkAsync_WhenIdentityBelongsToAnotherAccount_ShouldReturnConflictWithoutRevealingAccount`
  - `UnlinkAsync_WhenFlagDisabledAndTwoLinks_ShouldStillAllowUnlink`
  - `UnlinkAsync_WhenNoPasswordAndLastLink_ShouldReturnUnprocessable`
- `ExternalAuthApiIntegrationTests`: o mesmo cenário ponta a ponta, com `Authentication__ExternalLinking__MultipleProvidersEnabled` alternado, e o teste de resolução da chave resx nos 3 idiomas.
- Teste de paridade das chaves resx, se já existir no projeto.

### Bloco BE-2: troca de login e exclusão de conta

- D-05 decidida: remover `user.ExternalLogins.Clear()` de `ChangeLoginAsync` (`ExternalLoginAccountService.cs:317-339`) e devolver no DTO os vínculos realmente persistidos (sem o `with { LinkedProviders = ... }` capturado antes). Este bloco é executado antes dos demais, porque corrige um risco que já existe hoje.
- Testes de integração:
  - `ChangeLogin_WithOneLink_ShouldKeepExternalLogin`
  - `ChangeLogin_WithTwoLinks_ShouldKeepAllExternalLogins`
  - `ChangeLogin_WithoutPasswordAndOneLink_ShouldStillSignInWithExternalProvider`
  - `DeleteAccount_WithTwoLinks_ShouldRemoveAllExternalLogins`
  - `Link_WhenConcurrentRequestsForDifferentProviders_ShouldPersistBothWithoutDuplicates`

### Bloco BE-4: desvincular todos e última forma de login

Regras na seção 4.1.1 do levantamento.

Arquivos:

- alterar `ExternalLoginAccountService.cs` e a interface: `UnlinkAllAsync` (único uso de `ExternalLogins.Clear()`), numa transação com o executor de retry, e a regra da última forma de login também no `UnlinkAsync` existente;
- criar o comando CQRS de "desvincular todos" e o campo `confirmAccountDeletion` nos dois desvínculos;
- alterar `AccountsController.cs`: `DELETE api/v1/account/external-logins` (novo); o `DELETE external-logins/{provider}` aceita a confirmação;
- alterar `AuthenticationMessageKeys.cs` e os 3 `AuthMessages*.resx` (mensagens de "todos desvinculados" e de "conta excluída", se não reaproveitarem chaves existentes).

Testes NUnit:

- `UnlinkAllAsync_WithPasswordAndTwoLinks_ShouldRemoveAllAndKeepCurrentSession`
- `UnlinkAllAsync_WithoutPasswordAndWithoutConfirmation_ShouldReturnUnprocessableAndKeepAccount`
- `UnlinkAllAsync_WithoutPasswordAndWithConfirmation_ShouldDeleteAccountWithCascade`
- `UnlinkAsync_LastLinkWithoutPasswordAndWithConfirmation_ShouldDeleteAccount`
- `UnlinkAsync_LastLinkWithPassword_ShouldKeepAccount`
- `UnlinkAsync_OneOfTwo_ShouldRemoveOnlyThatProviderAndKeepAccount`
- `UnlinkWithAccountDeletion_ShouldRevokeAllSessionsIncludingCurrent`
- integração ponta a ponta dos dois endpoints, com autenticação obrigatória (401 sem Bearer).

### Bloco BE-3: documentação de configuração

- Alterar `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` (nova linha nas tabelas, no padrão do §4.6.3).
- Alterar `docs/README-TECNICO.md` (variáveis) e `docs/ARCHITECTURE.md` (contrato de vínculo).

### Bloco FE-1: configuração

Arquivos:

- alterar `frontend/src/environments/environment.ts` e `environment.prod.ts` (`externalIdentity.multipleLinks`, `externalIdentity.microsoft.msal`) e o tipo `AppExternalIdentityConfig`;
- alterar `frontend/scripts/external-identity-config-updater.js` (3 variáveis `KCM_*`) e o teste do script, se existir.

Testes Jest: o spec do client Microsoft confere que as flags começam em `false`.

### Bloco FE-2: cliente MSAL

Arquivos:

- criar `frontend/src/app/core/external-identity/microsoft/microsoft-msal-link.client.ts` e o spec;
- criar o mock `microsoft-msal.mock.ts`;
- alterar `microsoft-identity.client.ts` (delegar em `mode: 'link'` quando o MSAL está ligado);
- alterar `package.json` (dependência, só com aprovação);
- criar a página estática de redirect do popup em `frontend/src/` (registrar em `angular.json` como asset).

Testes Jest:

- `LinkMode_WhenMsalDisabled_ShouldNotRenderButton`
- `LinkMode_WhenMsalEnabled_ShouldDeliverIdTokenToCallback`
- `LinkMode_WhenPopupClosedByUser_ShouldNotCallCallbackAndShouldNotThrow`
- `LoginMode_ShouldKeepRedirectChallengeBehavior`
- `IdToken_ShouldNeverBeStoredInAnyStorage`

### Bloco FE-3: painel do perfil

Arquivos:

- alterar `linked-accounts-panel.component.ts`, `.html` e `.scss` (nova regra de `canLink` e rótulo do botão);
- alterar `frontend/src/app/shared/components/external-sign-in-button/`, se o botão precisar passar o `mode='link'` ao cliente Microsoft;
- alterar `frontend/src/assets/i18n/pages/profile/{pt-BR,en-US,es-ES}.json` (chaves `account.linkedAccounts.link`, `linkDisabledHint` se for usada, erro do popup cancelado);
- alterar `account-api.service.ts` apenas se a mensagem 403 precisar de tratamento.

Testes Jest em `linked-accounts-panel.component.spec.ts`:

- `Rows_WhenGoogleLinkedAndMultipleDisabled_ShouldNotOfferMicrosoftLink`
- `Rows_WhenGoogleLinkedAndMultipleEnabledAndMsalEnabled_ShouldOfferMicrosoftLink`
- `Rows_WhenMicrosoftEnabledButMsalDisabled_ShouldNotOfferLink`
- `Rows_WhenNoLinksAndMultipleDisabled_ShouldOfferAnyEnabledProvider`
- `Link_WhenServerReturnsForbidden_ShouldShowLocalizedError`
- `Unlink_WhenOnlyLinkAndNoPassword_ShouldBeBlocked`
- `Rows_ShouldNotRenderProviderPersonalData`

### Bloco FE-5: desvincular por linha e desvincular todos no card

Arquivos:

- alterar `account-api.service.ts` e o spec: `unlinkAllExternalProviders(confirmAccountDeletion?)` e a confirmação opcional no `unlinkExternalProvider`;
- alterar `linked-accounts-panel.component.ts`, `.html`, `.scss` e o spec: botão "Desvincular" em cada linha vinculada (sem caixas de seleção), botão "Desvincular todos", confirmação listando os provedores e aviso de exclusão de conta;
- alterar `frontend/src/assets/i18n/pages/profile/{pt-BR,en-US,es-ES}.json` (`account.linkedAccounts.unlinkAll`, `unlinkAllConfirm*`, `deleteAccountWarning*`).

Testes Jest:

- `Rows_EachLinkedProvider_ShouldHaveOwnUnlinkButtonAndNoCheckbox`
- `Unlink_RowButton_ShouldCallApiOnlyForThatProvider`
- `Unlink_LastMethodWithoutPassword_ShouldShowAccountDeletionWarning`
- `Unlink_AccountDeletionConfirmed_ShouldSendConfirmationLogoutAndNavigateHome`
- `Unlink_AccountDeletionCancelled_ShouldNotCallApi`
- `UnlinkAll_WithPasswordAfterConfirm_ShouldCallApiAndRefreshRows`
- `UnlinkActions_WhenCancelled_ShouldNotCallApi`
- `UnlinkActions_WhenServerReturnsUnprocessable_ShouldShowLocalizedError`

### Bloco FE-4: cabeçalhos de segurança

- Alterar `frontend/nginx.conf` (CSP: `connect-src` e `frame-src` para `https://login.microsoftonline.com` e, se preciso, `https://login.live.com`) e conferir o COOP existente.
- Registrar a mudança em `docs/README-TECNICO.md`.

### Bloco DOC: fechamento

- Atualizar `docs/README.md` (jornada do perfil), `docs/ARCHITECTURE.md`, `docs/CHANGELOG.md` e `docs/PROJECT_GUIDELINES.md` se surgir regra nova.
- Atualizar `docs/Melhorias/MELHORIA_MULTIPLAS_CONTAS_VINCULADAS.md` (status) e o checklist.
- Criar o roteiro de QA em `docs/QA/roteiros/` para o fluxo real em homologação (PEND-07).
- Criar `docs/Features/ContasVinculadasMultiplas/GUIA_CONFIGURACAO_MSAL_ENTRA.md`: passo a passo no portal Microsoft Entra (mesmo app do login, plataforma SPA com o redirect do popup, tipos de conta, token de ID, permissões `openid`), e onde colocar cada valor (variáveis `KCM_*`, `Authentication__ExternalLinking__MultipleProvidersEnabled`, CSP), com o teste de ponta a ponta em homologação.

## 3. Validação

Backend, em `backend/`:

```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

Frontend, em `frontend/`:

```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run test:coverage
npm.cmd run build:prod
```

Cada bloco roda só o escopo afetado. O fechamento (BE-1 com FE-3 e FE-4) roda a suíte completa. O `qa` valida pela interface com o MSAL falso, e o fluxo real é validado em homologação.

## 4. Ordem

BE-2 (correção do risco da troca de login, adiantada), B0, BE-1, BE-4, BE-3, FE-1, FE-2, FE-3, FE-5, FE-4, DOC. O frontend só começa depois que os contratos do 403 e dos novos endpoints de desvínculo estiverem estáveis.
