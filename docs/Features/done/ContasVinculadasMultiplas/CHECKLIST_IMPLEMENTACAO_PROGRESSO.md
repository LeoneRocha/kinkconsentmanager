# Checklist de Implementação e Progresso — Múltiplas contas vinculadas

**Atualizado em:** 15/12/2026
**Legenda:** ⬜ Pendente · 🟨 Parcial · ✅ Concluído · 🔍 Revisar · ⏭️ Fora deste pacote

**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano](./PLANO_IMPLEMENTACAO.md)

## Visão geral

| Bloco | Tema | Status |
|---|---|---|
| B0 | Verificações prévias | 🟨 B0-01, B0-02 e B0-05 feitos; B0-03 em homologação; B0-04 é ação manual (guia DOC-04) |
| BE-1 | Opções, flag e regra de vínculo | ✅ |
| BE-2 | Troca de login e exclusão de conta | ✅ |
| BE-3 | Documentação de configuração | ✅ BE-3.1, README-TECNICO e ARCHITECTURE |
| BE-4 | Desvincular todos e última forma de login (API) | ✅ |
| FE-5 | Botão Desvincular por linha e Desvincular todos no card | ✅ 15/12/2026 |
| FE-1 | Configuração do frontend | ✅ |
| FE-2 | Cliente MSAL | ✅ |
| FE-3 | Painel Contas vinculadas | ✅ |
| FE-4 | CSP e cabeçalhos | ✅ |
| DOC | Documentação final e QA | ✅ levantamento, plano, checklist, guia do Entra, README/ARCHITECTURE/CHANGELOG e roteiro de QA |

## Decisões

| ID | Decisão | Status | Obs. |
|---|---|---|---|
| D-01 | 1 vínculo por provedor por conta | ✅ | Adotada (recomendação aprovada, 15/12/2026); índice único `(UserKinkId, Provider)` mantido |
| D-02 | Sem provedor principal e sem exigir senha para desvincular | ✅ | Adotada (15/12/2026). Exceção: última forma de login sem senha segue D-09/D-11 |
| D-03 | MSAL em popup com `@azure/msal-browser` | ✅ | Adotada (15/12/2026); `@azure/msal-browser` 5.31.2, sem `msal-angular`, chunk lazy, audit sem vulnerabilidades |
| D-04 | Nomes das chaves de configuração | ✅ | Adotada (15/12/2026); chaves da seção 6 implementadas |
| D-05 | `ChangeLoginAsync` mantém ou limpa os vínculos | ✅ | Usuário, 15/12/2026: manter sempre (1 ou N vínculos). Correção prioritária |
| D-06 | Flag desligado responde 403 com chave resx nova | ✅ | Adotada (15/12/2026); `Auth.ExternalMultipleLinksDisabled` nos 3 `.resx` |
| D-07 | `ExternalLogins.Clear()` só em "Desvincular todos" | ✅ | Usuário, 15/12/2026 |
| D-08 | Botão "Desvincular" por provedor, sem caixas de seleção | ✅ | Usuário, 15/12/2026 |
| D-09 | Desvincular a última forma de login (sem senha) apaga a conta, com aviso e confirmação | ✅ | Usuário, 15/12/2026 |
| D-10 | Dependência `@azure/msal-browser` | ✅ | Aprovada pelo usuário, 15/12/2026 |
| D-11 | Última forma de login sem senha: mesmo nível da exclusão de conta (aviso, digitar DELETE e marcar entendimento, novo id_token do provedor) | ✅ | Usuário, 15/12/2026 |

## Itens

| ID | Item | Status | Obs. |
|---|---|---|---|
| DOC-01 | Pasta `docs/Features/ContasVinculadasMultiplas` com os 3 arquivos | ✅ | 15/12/2026 |
| DOC-02 | Atualizar README, ARCHITECTURE, README-TECNICO, CHANGELOG e GUIA_VARIAVEIS | ✅ | 16/12/2026: README (entregas), ARCHITECTURE §11.3 (contrato), CHANGELOG, README-TECNICO (CSP e `KCM_*`), GUIA_VARIAVEIS §4.6.3 |
| DOC-03 | Atualizar o status em `docs/Melhorias/MELHORIA_MULTIPLAS_CONTAS_VINCULADAS.md` | ✅ | 16/12/2026 |
| B0-01 | Conferir snapshot EF e índices (esperado: sem migração) | ✅ | 15/12/2026: índices únicos (Provider,ProviderSubjectHash) e (UserKinkId,Provider) e FK cascade conferidos na snapshot; sem divergência, sem migração |
| B0-02 | Teste que mostra o efeito do `ExternalLogins.Clear()` | ✅ | 15/12/2026: efeito coberto pelos testes ChangeLogin_With*Link*; Clear() removido (RK-01) |
| B0-03 | Confirmar a validação de `iss` e `tid` Microsoft `/common` no SDK | 🔍 | Depende do SDK (binário) e de token real: validar em homologação junto com QA-02.  RK-06 |
| B0-04 | Registrar o app no Entra com plataforma SPA e redirect do popup | ⏭️ | Ação manual do usuário, guiada pelo DOC-04 (GUIA_CONFIGURACAO_MSAL_ENTRA.md) |
| B0-05 | Aprovar a dependência `@azure/msal-browser` | ✅ | Aprovada em 15/12/2026; conferir versão e vulnerabilidades na instalação |
| BE-1.1 | `ExternalLinkingOptions` e registro | ✅ | 15/12/2026: `ExternalLinkingOptions` em Domain/Options, `Configure` no DI e `IOptionsMonitor` no serviço |
| BE-1.2 | Chave `Auth.ExternalMultipleLinksDisabled` e 3 `.resx` | ✅ | 15/12/2026: chaves `ExternalMultipleLinksDisabled` e `ExternalAllUnlinked` nos 3 `.resx` |
| BE-1.3 | Regra do flag em `LinkAsync` | ✅ | 15/12/2026: 403 em `LinkAsync` com flag falso e outro provedor vinculado |
| BE-1.4 | `appsettings.json` com o bloco padrão `false` | ✅ | 15/12/2026: bloco `Authentication:ExternalLinking` com `false` |
| BE-1.5 | Testes NUnit do serviço | ✅ | 15/12/2026: 12 testes unitários novos (`ExternalAuthenticationServicesTests.MultiLink.cs`) |
| BE-1.6 | Teste de integração com a variável de ambiente alternada | ✅ | 15/12/2026: flag por fábrica (variável de ambiente `Authentication__ExternalLinking__...`); resx nos 3 idiomas via Accept-Language |
| BE-2.1 | Remover `ExternalLogins.Clear()` do `ChangeLoginAsync` e devolver os vínculos persistidos | ✅ | 15/12/2026: Clear() e DTO capturado removidos de ChangeLoginAsync |
| BE-2.2 | Testes de troca de login com 1 e com 2 vínculos (e conta sem senha) | ✅ | 15/12/2026: testes unitários e de integração com 1 e 2 vínculos e conta sem senha |
| BE-2.3 | Teste de integração de exclusão de conta com 2 vínculos | ✅ | 15/12/2026: DeleteAccount_WithTwoLinks_ShouldRemoveAllExternalLogins |
| BE-2.4 | Teste de concorrência entre provedores | ✅ | 15/12/2026: `Link_WhenConcurrentRequestsForDifferentProviders_ShouldPersistBothWithoutDuplicates` (flag ligado) |
| BE-3.1 | Variáveis no GUIA_VARIAVEIS_APP_SERVICE | ✅ | 15/12/2026: GUIA_VARIAVEIS_APP_SERVICE §4.6.3 |
| BE-4.1 | `UnlinkAllAsync` (único uso do `Clear()`) | ✅ | 15/12/2026: `UnlinkAllAsync` com o único `Clear()` |
| BE-4.2 | Endpoint `DELETE external-logins` e confirmação no `DELETE external-logins/{provider}` | ✅ | 15/12/2026: `DELETE external-logins` novo; `?confirmAccountDeletion=true` no `{provider}`; ver 4.1.1 |
| BE-4.3 | Chaves resx novas (todos desvinculados, conta excluída) nos 3 `.resx` | ✅ | 15/12/2026: `Auth.ExternalAllUnlinked`; exclusão reusa `Account.Deleted` |
| BE-4.4 | Testes NUnit e de integração das duas ações | ✅ | 15/12/2026: unitários e integração (401 sem Bearer, 422 sem confirmação, cascade com confirmação, sessões) |
| BE-4.5 | Última forma de login sem senha: exclusão de conta com `confirmAccountDeletion` | ✅ | 15/12/2026: reusa `DeleteAccountAsync` (ID token recente); ver 4.1.1 do levantamento |
| FE-5.5 | Aviso de exclusão de conta no diálogo, logout e volta à tela inicial | ✅ | 15/12/2026: aviso de exclusão (D-11) com DELETE + entendimento + novo id_token (`app-external-reauth-field` compartilhado com o delete-account-panel); logout e landing; Microsoft sem MSAL bloqueia e explica. Limite: o botão Google é o oficial do GSI e não aceita rótulo "Vincular" |
| DOC-04 | Guia passo a passo `GUIA_CONFIGURACAO_MSAL_ENTRA.md` | ✅ | 16/12/2026: registro SPA, redirect `/msal-redirect.html`, variáveis, CSP, ordem de ativação e teste ponta a ponta |
| FE-5.1 | Métodos novos no `account-api.service.ts` | ✅ | 15/12/2026: `unlinkAllExternalProviders` e confirmação/reauth opcional em `unlinkExternalProvider` (query `confirmAccountDeletion` + id_token); `accountDeleted` mapeado (sessão não é regravada) |
| FE-5.2 | Botão "Desvincular" por linha (sem caixa de seleção) e botão "Desvincular todos" | ✅ | 15/12/2026: botão por linha (sem caixas) e "Desvincular todos" (visível com 1+ vínculo); confirmação comum lista os provedores |
| FE-5.3 | i18n das ações novas nos 3 idiomas | ✅ | 15/12/2026: chaves `account.linkedAccounts.*` e `account.delete.externalReauthPopupError` nos 3 idiomas; `check:i18n` verde |
| FE-5.4 | Testes Jest das ações novas | ✅ | 15/12/2026: testes do painel, do campo de reauth, do cliente Microsoft, do botão, do registry e da API; `test:ci` 1131 verdes |
| FE-1.1 | Flags em `environment.ts` e `environment.prod.ts` | ✅ | 15/12/2026: `multipleLinks` e `microsoft.msal` (false/vazio) nos dois environments e no tipo |
| FE-1.2 | Variáveis `KCM_*` no `external-identity-config-updater.js` | ✅ | 15/12/2026: `KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED`, `KCM_MICROSOFT_MSAL_ENABLED`, `KCM_MICROSOFT_MSAL_CLIENT_ID` (inválido/ausente mantém o padrão); script sem spec próprio no repo, validado manualmente |
| FE-2.1 | `MicrosoftMsalLinkClient` com import dinâmico | ✅ | 15/12/2026: `MicrosoftMsalLinkClient` (import dinâmico, cache memory, popup openid/select_account); `@azure/msal-browser` 5.31.2, `npm audit --omit=dev`: 0 vulnerabilidades; chunk lazy confirmado |
| FE-2.2 | Delegação em `mode: 'link'` no `MicrosoftIdentityClient` | ✅ | 15/12/2026: `link` e `reauth` delegam ao MSAL quando ligado; `link` sem MSAL não renderiza; `signin` inalterado. `delete-account-panel` ainda não usa o `reauth` com MSAL (próximo bloco) |
| FE-2.3 | Página estática de redirect do popup | ✅ | 15/12/2026: `src/msal/msal-redirect.{html,js}` + bundle `redirect-bridge` do MSAL como assets no `angular.json` (sem script inline) |
| FE-2.4 | Testes Jest do cliente MSAL e mock | ✅ | 15/12/2026: specs do cliente MSAL e do `MicrosoftIdentityClient` (link, reauth, cancelado, login, sem storage) + `microsoft-msal.mock.ts` |
| FE-3.1 | Nova regra de `canLink` no painel | ✅ | 15/12/2026: `canLinkProvider` com as flags (sem `provider === Google`) |
| FE-3.2 | Botão Vincular por provedor e estados de ocupação | ✅ | 15/12/2026: botão por provedor via `app-external-sign-in-button` em modo `link` |
| FE-3.3 | i18n nos 3 idiomas e `check:i18n` | ✅ | 15/12/2026: `account.errors.externalMultipleLinksDisabled` (+ chave em `AUTH_MESSAGE_KEYS` e `account-api.service`) nos 3 idiomas; `check:i18n` verde |
| FE-3.4 | Testes Jest do painel | ✅ | 15/12/2026: 7 testes novos no painel; `test:ci` 1100 verdes |
| FE-3.5 | Conferir layout clássico e temas | ✅ | 15/12/2026: sem mudança de HTML/SCSS do painel; conferência visual nos layouts/temas fica para o QA |
| FE-4.1 | CSP do `nginx.conf` para `login.microsoftonline.com` | ✅ | 15/12/2026: `connect-src`/`frame-src` com `login.microsoftonline.com` e `login.live.com` nas 6 ocorrências; COOP `same-origin-allow-popups` mantido |
| VAL-01 | Validação oficial do backend (build e test) | ✅ | 16/12/2026: build 0/0; Core 794 (1 ignorado), API 143 |
| VAL-02 | Validação oficial do frontend (tsc, prettier, i18n, test, build) | ✅ | 16/12/2026: tsc, prettier, i18n 754, 180 suites/1131 testes, cobertura 90,34% statements, build:prod 1.19 MB |
| QA-01 | Roteiro de QA em `docs/QA/roteiros/` | ✅ | 16/12/2026: `ROTEIRO_PERFIL_CONTAS_VINCULADAS.md` (fluxos A–C locais; D e E em homologação); executado em 16/12/2026: A, B, C e regressão do login APROVADOS ([relatório](../../QA/relatorios/QA_2026-12-16_CONTAS_VINCULADAS_E_PROXIMO_BLOQUEADO.md)) |
| QA-02 | QA do fluxo real Microsoft em homologação | ⏭️ | PEND-07 |
| REV-01 | Revisão do diff | ✅ | 16/12/2026: sem bloqueantes; corrigidos (1) limpeza do cookie de refresh quando o desvínculo exclui a conta e (2) testes de reauth com outro `sub` e outro provedor. Backend: Core 796, API 145 |
