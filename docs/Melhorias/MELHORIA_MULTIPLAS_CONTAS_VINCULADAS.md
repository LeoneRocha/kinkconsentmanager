# Melhoria: permitir mais de um vínculo de conta externa no perfil

**Status:** ✅ implementado em 16/12/2026 (pendente em homologação: cadastro no Entra, validação de emissor Microsoft e QA do fluxo real)
**Implementação:** [docs/Features/ContasVinculadasMultiplas/](../Features/ContasVinculadasMultiplas/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md), com levantamento, plano, checklist e [guia do Entra](../Features/ContasVinculadasMultiplas/GUIA_CONFIGURACAO_MSAL_ENTRA.md). Decisões finais: trocar o login nunca remove vínculos; desvincular por botão em cada provedor e "Desvincular todos"; a última forma de login de conta sem senha só sai excluindo a conta, com a mesma confirmação da exclusão de conta; Microsoft via MSAL só no perfil; vínculo múltiplo desligado por padrão (API e frontend).
**Origem:** pedido do usuário em 15/12/2026, na tela de perfil. O card "Contas vinculadas" mostra Google como "Vinculada" com botão "Desvincular", e Microsoft como "Não vinculada" sem botão para vincular. O usuário quer que a mesma conta tenha Google e Microsoft vinculados ao mesmo tempo.
**Escopo:** frontend do card "Contas vinculadas" (regra de exibição do botão de vínculo), contrato de endpoints de vínculo, fluxo de vínculo para Microsoft e testes. A tabela de vínculos 1:N já existe no backend; a mudança principal está na UI e no fluxo de vínculo do Microsoft.

## Contexto e comportamento atual

### Frontend

| Ponto | Arquivo:linha | Comportamento |
|---|---|---|
| Título e descrição do card | `frontend/src/app/features/profile/components/linked-accounts-panel/linked-accounts-panel.component.html:12` e `:18` | Chaves `account.linkedAccounts.title` e `account.linkedAccounts.description` |
| Estado "Vinculada" ou "Não vinculada" | `linked-accounts-panel.component.html:39-48` | Usa `row.linked` para escolher `account.linkedAccounts.linked` ou `account.linkedAccounts.notLinked` |
| Botão "Desvincular" | `linked-accounts-panel.component.html:52-64` | Aparece quando `row.linked`; desabilitado por `row.unlinkWouldLock` ou ocupação |
| Botão de vincular | `linked-accounts-panel.component.html:65-71` | Aparece apenas em `@else if (row.canLink)`, usando `app-external-sign-in-button` com `mode="link"` |
| Regra do botão de vincular | `linked-accounts-panel.component.ts:72` | `canLink: provider === 'Google' && this.enabledProviders.includes(provider)` |
| Regra de bloqueio do desvincular | `linked-accounts-panel.component.ts:73` | `unlinkWouldLock: !hasPassword && linked.length <= 1` |
| Vincular | `linked-accounts-panel.component.ts:88-109` | Chama `accountApi.linkExternalProvider(provider, idToken)` |
| Desvincular | `linked-accounts-panel.component.ts:111-149` | Pede confirmação e chama `accountApi.unlinkExternalProvider(provider)` |
| Cliente da API | `frontend/src/app/core/services/account-api.service.ts:62-96` | `linkExternalProvider` (POST) e `unlinkExternalProvider` (DELETE) |
| Chaves de i18n (pt-BR) | `frontend/src/assets/i18n/pages/profile/pt-BR.json:180-186` | `title`, `linked`, `notLinked`, `unlink`, `unlinkConfirmTitle` e demais chaves do bloco `account.linkedAccounts` |
| Registro dos provedores | `frontend/src/app/app.config.ts:81` | `provideExternalIdentity(withGoogle(), withMicrosoft())` |
| Cliente Microsoft | `frontend/src/app/core/external-identity/microsoft/microsoft-identity.client.ts:147-153` | Inicia redirecionamento para `/api/v1/auth/external/microsoft/challenge`; não devolve `id_token` ao componente |

**Por que o Microsoft não tem botão de vincular:** não é regra de negócio do backend. É a condição `provider === 'Google'` em `linked-accounts-panel.component.ts:72`, combinada com o `@else if (row.canLink)` do template. O Microsoft aparece na lista (ou não, se estiver desabilitado) e só ganha botão se a regra mudar.

Existe um segundo motivo, que impede apenas trocar a condição: o cliente Microsoft é baseado em redirecionamento (`microsoft-identity.client.ts:147-153`), e não em `id_token` obtido no próprio botão. Para vincular Microsoft, a UI precisa de um fluxo de vínculo por redirecionamento, com retorno à sessão autenticada.

Como o Microsoft vem desabilitado por padrão (`backend/APIs/KinkConsentManager.API/appsettings.json:67-68` e `:87-88`, com `"Enabled": false`), a linha Microsoft só aparece no ambiente em que o provedor estiver habilitado.

### Backend

| Ponto | Arquivo:linha | Comportamento |
|---|---|---|
| Modelo de vínculo | `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkExternalLogin.cs:10-31` | Tabela 1:N: `UserKinkId`, `Provider`, `ProviderSubjectHash` (64), `ProviderSubjectHashVersion`, `LinkedAtUtc`, `LastUsedAtUtc` |
| Coleção no usuário | `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKink.cs:91` e `:103` | `ExternalLogins` (coleção) e `HasAnySignInMethod => HasPassword \|\| ExternalLogins.Count > 0` |
| Configuração EF | `backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkExternalLoginConfiguration.cs:33-38` | Índice único `(Provider, ProviderSubjectHash)` e índice único `(UserKinkId, Provider)` |
| FK | `UserKinkExternalLoginConfiguration.cs:40-43` | Relação com `UserKink` com `OnDelete(Cascade)` |
| Criação da tabela | `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/20261207003233_AddExternalLoginsAndOptionalCredentials.cs:43` | Migração inicial |
| Renomeação dos índices | `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/20261208223701_PurgeLegacyAndMigrationColumnsWave11.cs:24-29` | Índice passa para `IX_UserKinkExternalLogins_Provider_ProviderSubjectHash` |
| Endpoint de vincular | `backend/APIs/KinkConsentManager.API/Controllers/V1/AccountsController.cs:73-110` | `POST api/v1/account/external-logins/{provider}` |
| Endpoint de desvincular | `AccountsController.cs:111-142` | `DELETE api/v1/account/external-logins/{provider}` |
| Serviço de vínculo | `backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:60-118` | `LinkAsync` valida o provedor, valida o `id_token` (`:76`), busca o vínculo pelos hashes (`:86-89`) e persiste |
| Regra de vínculo | `ExternalLoginAccountService.cs:91-101` | Se o login externo já pertence a outra conta: 409 `Auth.ExternalAlreadyLinkedToAnotherAccount` (`:93-95`). Se a própria conta já tem vínculo do mesmo provedor: 409 `Auth.ExternalProviderAlreadyLinked` (`:98-101`). Não há bloqueio de um segundo provedor diferente |
| Concorrência no vínculo | `ExternalLoginAccountService.cs:161-205` | Captura violação de unicidade e resolve a corrida |
| Serviço de desvínculo | `ExternalLoginAccountService.cs:208-278` | Remove o vínculo do provedor, revoga refresh tokens exceto o atual (`:255`) |
| Trava do último método | `ExternalLoginAccountService.cs:239-245` | Se `!user.HasPassword` e o único vínculo for o do provedor solicitado: 422 `Auth.ExternalUnlinkWouldLockAccount` |
| Login externo | `backend/Core/KinkConsentManager.Core/Service/Services/ExternalAuthenticationService.cs:140-155` | Acha a conta por `GetByProviderSubjectHashesAsync(provider, hashes)`, não por e-mail; chama `SignInLinkedAccountAsync` (`:150`) |
| `SignInLinkedAccountAsync` | `ExternalAuthenticationService.cs:157-186` | Carrega o usuário com vínculos, localiza o vínculo do provedor (`:178`) e atualiza `LastUsedAtUtc` |
| Mensagens | `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/AuthMessages.resx:134-139` | Chaves `Auth.ExternalProviderAlreadyLinked`, `Auth.ExternalAlreadyLinkedToAnotherAccount`, `Auth.ExternalLinked`, `Auth.ExternalUnlinked`, `Auth.ExternalNotLinked`, `Auth.ExternalUnlinkWouldLockAccount` |
| Exclusão de conta | `backend/Core/KinkConsentManager.Core/Service/Services/AccountService.cs:197` | Chama `HardDeleteWithCascadeAsync`; a remoção dos vínculos depende do cascade do FK (ver Impactos) |

**Conclusão do comportamento atual:** o backend já modela N vínculos por usuário, com no máximo um por provedor (índice único `(UserKinkId, Provider)`), e já aceita Microsoft no endpoint de vínculo. O limite de uma conta por identidade externa também já existe (índice único `(Provider, ProviderSubjectHash)`). O que bloqueia o segundo vínculo é a regra de exibição do frontend (`canLink` só para Google) e a falta de um fluxo de vínculo por redirecionamento para o Microsoft.

## Problema

1. O card mostra o Microsoft como "Não vinculada" sem nenhuma ação, o que sugere que a conta não pode usar esse provedor.
2. A condição `provider === 'Google'` está escrita no componente, e não vem de configuração nem do backend. Ela não tem teste que explique o motivo.
3. Mesmo sem essa condição, o botão atual (`app-external-sign-in-button` em `mode="link"`) entrega `id_token` ao componente, o que não existe no fluxo do Microsoft.
4. Não há documentação do contrato de múltiplos vínculos, então o comportamento esperado (um por provedor, sem e-mail, sem revelar outra conta) só existe no código.

## Proposta

### Modelo de dados

- Manter a tabela `UserKinkExternalLogins` como modelo N vínculos por usuário, com no máximo 1 vínculo por provedor (índice único `(UserKinkId, Provider)`, já existente).
- Manter o índice único `(Provider, ProviderSubjectHash)`, para que o mesmo login externo não seja vinculado a duas contas.
- **Migração sem perda:** nenhuma migração de dados é necessária. As linhas existentes já são vínculos válidos no modelo proposto. A entrega deve incluir uma migração EF somente se algum índice ou nome divergir do modelo atual (o nome do índice mudou entre migrações, então a conferência deve ser feita na snapshot antes de qualquer alteração). Qualquer reorganização precisa de backfill que preserve `ProviderSubjectHash`, `ProviderSubjectHashVersion`, `LinkedAtUtc` e `LastUsedAtUtc`.

### Endpoints

- Listar: a lista de provedores vinculados já vem em `UserKinkDto.LinkedProviders`. Manter esse contrato; criar `GET api/v1/account/external-logins` só se a UI precisar de dados por vínculo (decisão em aberto).
- Vincular: `POST api/v1/account/external-logins/{provider}` com `id_token` para Google. Para Microsoft, criar um fluxo de vínculo por redirecionamento com retorno à sessão autenticada (por exemplo, `GET api/v1/account/external-logins/microsoft/challenge` e um callback que chame `LinkAsync` com o principal validado). Nome final a definir na implementação.
- Desvincular: manter `DELETE api/v1/account/external-logins/{provider}`.

### Interface

- Para cada provedor habilitado e não vinculado: botão "Vincular" (chave nova, por exemplo `account.linkedAccounts.link`).
- Para cada provedor vinculado: botão "Desvincular" (chave `account.linkedAccounts.unlink`, já existente).
- Remover a condição `provider === 'Google'` de `linked-accounts-panel.component.ts:72`. O critério passa a ser apenas `enabledProviders.includes(provider) && !linked`.
- Textos em `pt-BR`, `en-US` e `es-ES` em `frontend/src/assets/i18n/pages/profile/` e chaves resx correspondentes em `AuthMessages*.resx`, quando houver mensagem nova do backend.

## Regras de segurança e LGPD

- Continuar guardando somente o identificador anônimo do provedor (`ProviderSubjectHash`, com versão do pepper), sem e-mail, nome, foto ou tokens.
- Vincular exige sessão autenticada e confirmação do provedor (`id_token` validado ou retorno OIDC validado pelo backend).
- Se o login externo já estiver vinculado a outra conta, responder 409 sem revelar a outra conta (mensagem atual `Auth.ExternalAlreadyLinkedToAnotherAccount`, sem identificador).
- Impedir remover o último método de login: sem senha e sem outro vínculo. A regra atual (`ExternalLoginAccountService.cs:239-245`) já cobre esse caso e deve ser mantida nos testes.
- Na exclusão de conta, apagar todos os vínculos. O cascade do FK (`UserKinkExternalLoginConfiguration.cs:40-43`) deve ser confirmado por teste de integração.
- Logs somente com IDs técnicos (`UserKinkId`, provedor). Os logs atuais já seguem esse padrão (`ExternalLoginAccountService.cs:115`, `:177` e `:261`).

## Impactos

- **Migração EF e backfill:** conferir a snapshot e os nomes de índice. Sem perda de vínculos existentes.
- **Serviço de autenticação externa:** `ExternalLoginAccountService` (vincular e desvincular) e `ExternalAuthenticationService` (login pelo hash, sem alteração de contrato).
- **Risco a verificar antes de implementar:** `ExternalLoginAccountService.cs:318` executa `user.ExternalLogins.Clear()` no fluxo de troca de login (`ChangeLoginAsync`). Com N vínculos, isso pode remover todos os vínculos ao trocar o login. Confirmar o comportamento do EF e cobrir com teste de integração.
- **Login com Google e Microsoft:** o fluxo de login externo muda pouco, mas o fluxo de vínculo do Microsoft é novo. O login Google e Microsoft não é testado localmente (PEND-07, registro de fora de escopo em `docs/Features/ChecklistDinamicoPreparacao/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`). O QA desse fluxo precisa de homologação ou produção.
- **Exclusão de conta:** `AccountService.cs:197` e `UserKinkRepository.HardDeleteWithCascadeAsync`. Confirmar a remoção dos vínculos.
- **Testes NUnit (unitários):** `ExternalLoginAccountService` com vincular o 2º provedor, conflito de provedor já vinculado (409), vínculo de identidade de outra conta (409 sem revelar a conta), desvincular, e trava do último método (422). Arquivos de referência: `backend/Core/KinkConsentManager.Core.Tests/Service/ExternalAuthenticationServicesTests.cs`.
- **Testes NUnit (integração):** `backend/APIs/KinkConsentManager.API.Tests/Integration/ExternalAuthApiIntegrationTests.cs`, com vincular o 2º provedor, conflito, desvincular, último método e exclusão de conta.
- **Testes Jest:** `linked-accounts-panel.component.spec.ts` (botão Vincular para Microsoft, sem regra fixa para Google, estados de ocupação) e `account-api.service.external.spec.ts` (contrato do fluxo de vínculo).
- **i18n:** chaves nos 3 idiomas e paridade confirmada por `npm.cmd run check:i18n`.

## Decisões pendentes

1. **Limite por provedor:** 1 vínculo por provedor por conta. **[recomendada]** Já é a regra atual do backend (índice único `(UserKinkId, Provider)`). Alternativa: permitir mais de um vínculo do mesmo provedor (não recomendada; aumenta a superfície de conflito).
2. **Provedor principal:** marcar um provedor como principal para exibição ou recuperação. **[recomendada: não]** Não é exigido no pedido e aumenta a complexidade. Alternativa: sim, com coluna `IsPrimary` e regra de troca.
3. **Exigir senha antes de desvincular o último provedor:** **[recomendada: não]** A trava atual (`ExternalLoginAccountService.cs:239-245`) já impede ficar sem método de login. Exigir senha de novo adiciona atrito sem ganho de segurança. Alternativa: sim, com confirmação por senha no endpoint de desvínculo.

## Próximos passos

1. Confirmar a snapshot EF e os nomes de índice da tabela `UserKinkExternalLogins`, antes de qualquer migração.
2. Validar com o usuário as três decisões pendentes (recomendadas já marcadas).
3. Verificar o efeito de `ExternalLogins.Clear()` no `ChangeLoginAsync` com teste de integração.
4. Desenhar o fluxo de vínculo por redirecionamento para Microsoft.
5. Remover a condição `provider === 'Google'` do componente e cobrir com Jest.
6. Implementar testes NUnit (unitários e de integração) e Jest, e atualizar i18n nos 3 idiomas.
7. QA do login e vínculo Google e Microsoft em homologação ou produção (PEND-07).

**Status:** ⬜ não iniciado, 15/12/2026.
