# Onda 6: proposta de textos (B10 rodapé e menus, B12 mensagens da API, erros de conta e salvamento)

**Status:** ✅ aprovada pelo PO em 19/12/2026, com a regra do login alterada (ver 4.1).

Nenhum arquivo foi alterado. `pages/status`, as 36 entradas de catálogo do perfil, as mensagens internas da API e os textos da onda 5 ficaram de fora.

## 1. Resumo para o PO

- `privacyNotice` deixa de dizer "protegidos com criptografia". Passa a dizer que, sem conta, as respostas ficam só no aparelho. Com conta, elas ficam guardadas de forma embaralhada, mas o nosso sistema consegue abri-las.
- Em pt-BR, "Dashboard" vira "Painel" em `navDashboard` e `backToDashboard`. Eram os únicos textos com a palavra.
- "Credenciais", "provedor", "identidade", "enfileirar" e "refresh token" saem das mensagens de erro. Cada erro diz o que aconteceu e o que fazer.
- `Account.PasswordChanged` dizia "as demais sessões foram revogadas". O código revoga todas, inclusive a atual (`AccountService.cs:133-136`). Corrigi o texto.
- `clearConfirmMessage` diz "salvas localmente", mas com conta conectada o código também apaga a cópia on-line e desliga o link ativo (`checklist-autosave.service.ts:346-355`, `UserKinkChecklistService.cs:470-479`). Corrigi o texto.
- O texto do aviso de conflito de salvamento (`cloudSyncConflict*`) agora diz que a outra versão será substituída, o que o código faz. Os botões ficaram simétricos: "Manter a da conta" e "Manter a deste aparelho".
- O login aceita ponto, hífen e sublinhado na tela e na API. Antes, a API recusava o ponto que a tela aceitava.
- No es-ES, 5 mensagens estavam em inglês: `Profile.NotFound`, `Profile.ValidationFailed`, `Checklist.ShareMetadataPaidOnly`, `ShareMetadataUpdated` e `ShareMetadataInvalid`. Traduzi.
- Nas mensagens de e-mail e login já cadastrados, mudei só a linguagem. Nada além do que já aparecia é revelado.
- `Account.Deleted` já traz a ressalva do aceite dos Termos (resx pt/en/es). Não precisa mudar.
- Erros do levantamento de 18/12:
  - `Auth.ActivationResendAccepted` e `Auth.PasswordRecoveryAccepted` não chegam à tela: o frontend usa `authResendActivationSuccess` e `authForgotPasswordSuccess` (`forgot-password-page.component.ts:68`).
  - `Checklist.PlanLimitReached` quase não ocorre no plano gratuito: no teto, o código sempre substitui o checklist atual (`ChecklistPlanLimitService.cs:56-57`).


## 2. Tabelas por arquivo

### 2.1 frontend/src/assets/i18n/common

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| ui.subtitle | Checklist de Limites, Práticas e Consentimento Consensual | Checklist de Limites, Práticas e Consentimento | Checklist of Limits, Practices and Consent | Checklist de Límites, Prácticas y Consentimiento | "Consentimento Consensual" repete a ideia. O en-US citava BDSM e repetia "limits & boundaries"; alinhei ao pt/es. Usado em `app-footer.component.html:28-29` e `checklist-page.component.ts:192`. |
| ui.loadingError | Não foi possível carregar o checklist. Verifique os dados locais e tente novamente. | Não foi possível carregar o checklist. Tente de novo ou recarregue a página. | We could not load the checklist. Try again or reload the page. | No se pudo cargar el checklist. Inténtalo de nuevo o recarga la página. | Tira "dados locais" e "schema/local assets" (en). Usado em checklist, início do checklist e exportar. |
| ui.navDashboard | Dashboard | Painel | (mantém) | (mantém) | Mesma tela que `navPanel` ("Painel"). Decisão 8 do PO. |
| ui.backToDashboard | Voltar ao Dashboard | Voltar ao Painel | (mantém) | (mantém) | Idem. Usado em `about-page.component.html:6-14`. |
| ui.privacyNotice | Navegação segura e privacidade: seus dados são protegidos com criptografia no seu aparelho ou na sua conta. | Sem conta, suas respostas ficam só neste aparelho. Com conta, elas são guardadas de forma embaralhada, mas o nosso sistema consegue abri-las. | Without an account, your answers stay on this device only. With an account, they are stored in scrambled form, but our system can open them. | Sin cuenta, tus respuestas se quedan solo en este dispositivo. Con cuenta, se guardan de forma codificada, pero nuestro sistema puede abrirlas. | Corrige D9 e a decisão 2. Coerente com `privacySecSecurityItemEncryption`. Rodapé em `app-footer.component.html:65-71`. |
| ui.accessibilityAudioAssistHint | Lê opções, títulos e textos ao passar o mouse, além do foco e alertas, via síntese de voz no navegador. | Lê em voz alta as opções, os títulos e os textos quando você passa o mouse ou seleciona o item, e também os avisos. Usa a voz do seu navegador. | Reads options, titles, and text aloud when you hover over or select an item, and also reads alerts. Uses your browser's voice. | Lee en voz alta las opciones, los títulos y los textos cuando pasas el ratón o seleccionas un elemento, y también los avisos. Usa la voz de tu navegador. | Troca "foco" e "síntese de voz". Mantém o que o texto atual já afirmava. |
| ui.accessibilityVisualCaptionsHint | Exibe barra de legenda de alto contraste para alertas e leitura em voz alta. | Mostra uma faixa de legenda com cores bem contrastantes para os avisos e para o que é lido em voz alta. | Shows a caption bar with strong contrast for alerts and for what is read aloud. | Muestra una barra de subtítulos con mucho contraste para los avisos y lo que se lee en voz alta. | Simplificação. |
| ui.accessibilityHighContrast | Contraste AAA | Alto contraste | High contrast | Alto contraste | "AAA" é jargão de norma de acessibilidade. |
| ui.accessibilityHighContrastHint | Padrão mantém o tema Claro (Vermelho). Claro aplica contraste preto e branco. Escuro reforça contraste para daltonismo e deficiência visual. | Padrão mantém o tema Claro (Vermelho). Claro usa preto e branco. Escuro aumenta o contraste para quem tem daltonismo ou baixa visão. | Default keeps the Light (Red) theme. Light uses black and white. Dark increases contrast for people with color blindness or low vision. | Predeterminado mantiene el tema Claro (Rojo). Claro usa blanco y negro. Oscuro aumenta el contraste para quienes tienen daltonismo o baja visión. | Simplificação. |
| ui.accessibilityReducedMotionHint | Desativa transições e movimentos de interface. | Desliga animações e movimentos da tela. | Turns off animations and movement on screen. | Desactiva las animaciones y los movimientos de la pantalla. | Tira "interface" e "transições". |
| ui.accessibilitySpeechUnsupported | Síntese de voz nativa indisponível neste navegador; legendas visuais e leitores de tela continuam ativos. | Este navegador não tem leitura em voz alta. As legendas e os leitores de tela continuam funcionando. | This browser has no read-aloud voice. Captions and screen readers keep working. | Este navegador no tiene lectura en voz alta. Los subtítulos y los lectores de pantalla siguen funcionando. | Tira "síntese de voz nativa". Usado em `header-accessibility-menu.component.html:130-132`. |
| ui.accessibilityReadIconsHint | Exibe os ícones de ouvir em blocos, seções e itens. Layout limpo quando desligado. | Mostra o ícone de ouvir em blocos, seções e itens. Desligado, a tela fica mais limpa. | Shows the listen icon on blocks, sections, and items. When off, the screen looks cleaner. | Muestra el icono de escuchar en bloques, secciones y elementos. Desactivado, la pantalla queda más limpia. | Tira "layout". |

### 2.2 frontend/src/assets/i18n/pages/auth

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| ui.authErrorLoginFailed | Não foi possível entrar. Verifique suas credenciais e tente novamente. | Não foi possível entrar. Confira seu login (ou e-mail) e sua senha e tente de novo. | Could not sign in. Check your username (or email) and password, then try again. | No se pudo iniciar sesión. Revisa tu usuario (o correo) y tu contraseña, e inténtalo de nuevo. | Decisão 7: tira "credenciais". Não diz qual dos dados falhou (`auth.service.ts:199`, `:611-616`). |
| ui.authValidationLoginFormat | Use de 3 a 50 caracteres (letras, números, ponto, hífen ou sublinhado). | Use de 3 a 50 caracteres: letras, números, ponto (.), hífen (-) ou sublinhado (_). | Use 3 to 50 characters: letters, numbers, periods (.), hyphens (-), or underscores (_). | Usa de 3 a 50 caracteres: letras, números, punto (.), guion (-) o guion bajo (_). | Decisão final do PO (19/12/2026): ponto, hífen e sublinhado aceitos na tela e na API. |
| ui.authExternalError | Não foi possível confirmar sua identidade com o provedor. Tente novamente. | Não foi possível confirmar que é você pelo Google ou pela Microsoft. Tente de novo. | We could not confirm it is you through Google or Microsoft. Please try again. | No pudimos confirmar que eres tú con Google o Microsoft. Inténtalo de nuevo. | Tira "identidade" e "provedor". Usado em `auth.service.ts:640`. |
| ui.authExternalNotSupported | Este provedor de login não está disponível. | Não dá para entrar com este serviço. Use o Google, a Microsoft ou seu login e senha. | You cannot sign in with this service. Use Google, Microsoft, or your username and password. | No se puede entrar con este servicio. Usa Google, Microsoft o tu usuario y contraseña. | Tira "provedor" e diz o que fazer (`auth.service.ts:643-644`). |
| ui.authExternalAccountInactive | Esta conta está inativa. | Esta conta está inativa. Se achar que é um engano, fale com o suporte. | This account is inactive. If you think this is a mistake, contact support. | Esta cuenta está inactiva. Si crees que es un error, contacta con soporte. | Diz o que fazer (`auth.service.ts:641-642`). |

### 2.3 frontend/src/assets/i18n/pages/profile

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| profile.account.errors.currentPasswordInvalid | A senha atual está incorreta. | A senha atual está incorreta. Confira e tente de novo. | The current password is incorrect. Check it and try again. | La contraseña actual es incorrecta. Revísala e inténtalo de nuevo. | Diz o que fazer. Usado em `account-api.service.ts:307-308`. |
| profile.account.errors.userNotFound | Conta autenticada não encontrada ou inativa. | Não encontramos sua conta, ou ela está inativa. Entre de novo. Se continuar, fale com o suporte. | We could not find your account, or it is inactive. Sign in again. If it continues, contact support. | No encontramos tu cuenta, o está inactiva. Vuelve a iniciar sesión. Si continúa, contacta con soporte. | Tira "autenticada". |
| profile.account.errors.passwordNotSet | Esta conta não possui senha. | Esta conta não tem senha, porque foi criada com o Google ou a Microsoft. Entre sempre por esse serviço. | This account has no password because it was created with Google or Microsoft. Keep signing in through that service. | Esta cuenta no tiene contraseña porque se creó con Google o Microsoft. Sigue entrando con ese servicio. | Explica a causa (`AccountService.cs:111-117`). |
| profile.account.errors.deleteRequiresCredential | Confirme com sua senha atual ou entrando com o provedor vinculado. | Para apagar a conta, confirme com a sua senha atual ou entre de novo com o Google ou a Microsoft. | To delete the account, confirm with your current password or sign in again with Google or Microsoft. | Para eliminar la cuenta, confirma con tu contraseña actual o inicia sesión de nuevo con Google o Microsoft. | Tira "provedor vinculado". |
| profile.account.errors.loginAlreadyExists | Este login já está em uso. | Este login já está em uso. Escolha outro. | This username is already in use. Choose another one. | Este usuario ya está en uso. Elige otro. | Diz o que fazer. Não revela mais do que hoje. Rótulos do campo: Login, Username, Usuario. |
| profile.account.errors.externalAlreadyLinkedToAnotherAccount | Esta conta do provedor já está vinculada a outra conta. | Esta conta do Google ou da Microsoft já está vinculada a outra conta. Use outra conta para vincular. | This Google or Microsoft account is already linked to another account. Use a different one to link. | Esta cuenta de Google o Microsoft ya está vinculada a otra cuenta. Usa una distinta para vincular. | Tira "provedor" e diz o que fazer. Mesma informação de hoje. |
| profile.account.errors.externalProviderAlreadyLinked | Outra conta deste provedor já está vinculada. | Sua conta já está vinculada a outra conta deste mesmo serviço. Desvincule a atual antes de vincular uma nova. | Your account is already linked to another account from this same service. Unlink the current one before linking a new one. | Tu cuenta ya está vinculada a otra cuenta de este mismo servicio. Desvincula la actual antes de vincular una nueva. | Tira "provedor". "Desvincular" é o botão da tela. |
| profile.account.errors.externalUnlinkWouldLockAccount | Você não pode remover seu único meio de acesso. | Esta é sua única forma de entrar. Desvincular exige apagar a conta. | This is your only way to sign in. Unlinking requires deleting the account. | Es tu única forma de entrar. Para desvincularla hay que eliminar la cuenta. | Alinha ao aviso da tela (`linkedAccounts.deleteWarning*`) e ao código (`ExternalLoginAccountService.cs:357-374`, `:376-380`). |
| profile.account.errors.externalMultipleLinksDisabled | Vincular mais de uma forma de login não está habilitado. | No momento, cada conta só pode ter um login do Google ou da Microsoft vinculado. | At the moment, each account can have only one Google or Microsoft sign-in linked. | Por ahora, cada cuenta solo puede tener vinculado un acceso de Google o Microsoft. | Tira "habilitado". Vale quando já existe um vínculo (`ExternalLoginAccountService.cs:121-127`). |
| profile.account.errors.externalNotLinked | Este provedor não está vinculado à sua conta. | Este serviço de login não está vinculado à sua conta. | This sign-in service is not linked to your account. | Este servicio de acceso no está vinculado a tu cuenta. | Tira "provedor". |
| profile.account.errors.externalTokenInvalid | Não foi possível confirmar sua identidade com o provedor. Tente novamente. | Não foi possível confirmar que é você pelo Google ou pela Microsoft. Tente de novo. | We could not confirm it is you through Google or Microsoft. Please try again. | No pudimos confirmar que eres tú con Google o Microsoft. Inténtalo de nuevo. | Igual a `authExternalError`. |
| profile.account.errors.externalReauthMismatch | Entre com a mesma conta do provedor vinculada a esta conta. | Entre com a mesma conta do Google ou da Microsoft que está vinculada a esta conta. | Sign in with the same Google or Microsoft account that is linked to this account. | Inicia sesión con la misma cuenta de Google o Microsoft que está vinculada a esta cuenta. | Tira "provedor". |
| profile.account.errors.externalReauthExpired | Sua confirmação expirou. Entre novamente com o provedor. | Sua confirmação expirou. Entre de novo com o Google ou a Microsoft. | Your confirmation expired. Sign in again with Google or Microsoft. | Tu confirmación caducó. Vuelve a iniciar sesión con Google o Microsoft. | Tira "provedor". |
| profile.account.errors.externalProviderUnavailable | O provedor está temporariamente indisponível. Tente mais tarde. | O login pelo Google ou pela Microsoft está fora do ar por enquanto. Tente mais tarde. | Sign-in with Google or Microsoft is unavailable for now. Please try again later. | El acceso con Google o Microsoft no está disponible por ahora. Inténtalo más tarde. | Igual a `authExternalUnavailable`. |
| profile.account.errors.externalProviderNotSupported | Este provedor não está disponível. | Não dá para usar este serviço de login. Use o Google ou a Microsoft. | You cannot use this sign-in service. Use Google or Microsoft. | No se puede usar este servicio de acceso. Usa Google o Microsoft. | Tira "provedor" e diz o que fazer. |

Mantidas, sem jargão: `newPasswordMustDiffer` e `deleteConfirmationInvalid` (preserva DELETE).

### 2.4 frontend/src/assets/i18n/pages/checklist/fill

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| ui.autosaveSavedNow | Respostas salvas com segurança no seu aparelho. | Respostas salvas neste aparelho. | Responses saved on this device. | Respuestas guardadas en este dispositivo. | Sem "com segurança". Só aparece em modo sem conta (`checklist-page.component.ts:568-582`). |
| ui.clearConfirmMessage | Todas as marcações e anotações salvas localmente serão removidas. Esta ação não pode ser desfeita. | Todas as suas marcações e anotações serão apagadas deste aparelho. Se você estiver conectado à sua conta, a cópia salva nela e o link ativo também serão apagados. Não dá para desfazer. | All your selections and notes will be erased from this device. If you are signed in, the copy saved in your account and the active link will be erased too. This cannot be undone. | Todas tus selecciones y notas se borrarán de este dispositivo. Si has iniciado sesión, también se borrarán la copia guardada en tu cuenta y el enlace activo. No se puede deshacer. | Correção de fato: `onClearAll` chama `clearAutosave`, que apaga a cópia on-line (`checklist-autosave.service.ts:346-355`) e revoga o link (`UserKinkChecklistService.cs:470-479`). Coerente com `privacySecControlItemCloud`. |
| ui.cloudSyncConflictTitle | Encontramos respostas locais e on-line | Encontramos duas versões das suas respostas | We found two versions of your responses | Encontramos dos versiones de tus respuestas | Tira "locais". |
| ui.cloudSyncConflictMessage | Você já possui um preenchimento salvo na sua conta e também tem respostas locais neste navegador. Deseja carregar a versão salva on-line (substituindo o rascunho local)? | As respostas deste aparelho são diferentes das que estão salvas na sua conta. Qual versão você quer manter? A outra será substituída. | The responses on this device are different from the ones saved in your account. Which version do you want to keep? The other one will be replaced. | Las respuestas de este dispositivo son distintas de las guardadas en tu cuenta. ¿Qué versión quieres conservar? La otra se sustituirá. | Tira "rascunho local". Confere com o código: `resolveConflict` (`checklist-cloud-autosave.service.ts:377-399`) e `save` (`:130-142`) descartam a versão não escolhida. |
| ui.cloudSyncConflictUseOnline | Usar versão on-line | Manter a da conta | Keep the one in my account | Conservar la de mi cuenta | Botão simétrico ao outro. |
| ui.cloudSyncConflictUseLocal | Manter versão local e enviar on-line | Manter a deste aparelho | Keep the one on this device | Conservar la de este dispositivo | Idem. |

### 2.5 backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/AccountMessages.resx

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| Account.PasswordChanged | Senha alterada com sucesso. As demais sessões foram revogadas. | Senha alterada. Você precisará entrar de novo em todos os aparelhos, inclusive neste. | Password changed. You will need to sign in again on all devices, including this one. | Contraseña cambiada. Tendrás que iniciar sesión de nuevo en todos los dispositivos, incluido este. | Correção de fato: revoga todas as sessões (`AccountService.cs:133-136`). Igual a `profile.account.changePassword.success`. Fora da lista "chegam à pessoa", incluída por ser falsa. |
| Account.DeleteFailed | Não foi possível apagar sua conta. | Não foi possível apagar sua conta. Confira os dados e tente de novo. | We could not delete your account. Check the details and try again. | No se pudo eliminar tu cuenta. Revisa los datos e inténtalo de nuevo. | Diz o que fazer. Igual a `profile.account.delete.errorFallback`. |
| Account.PasswordChangeFailed | Não foi possível alterar sua senha. | Não foi possível alterar sua senha. Confira os dados e tente de novo. | We could not change your password. Check the details and try again. | No se pudo cambiar tu contraseña. Revisa los datos e inténtalo de nuevo. | Diz o que fazer. |
| Account.LoginChangeFailed | Não foi possível alterar seu login. | Não foi possível alterar seu login. Tente de novo. | We could not change your login. Please try again. | No se pudo cambiar tu login. Inténtalo de nuevo. | Diz o que fazer. O en-US atual é "Unable to change your login." |

`Account.Deleted` (pt/en/es) já traz a ressalva do aceite dos Termos. Não muda.

### 2.6 backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/AuthMessages.resx

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| Auth.InvalidCredentials | Credenciais de acesso inválidas. | O login, o e-mail ou a senha estão incorretos. Confira e tente de novo. | Your username, email, or password is incorrect. Check them and try again. | El usuario, el correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo. | Tira "credenciais". Não diz qual dado falhou (resposta uniforme 401, `AuthApiIntegrationTests.cs:262`). Texto literal em teste. |
| Auth.UserInactive | Esta conta está inativa. | Esta conta está inativa. Se achar que é um engano, fale com o suporte. | This account is inactive. If you think this is a mistake, contact support. | Esta cuenta está inactiva. Si crees que es un error, contacta con soporte. | Diz o que fazer. Igual a `authExternalAccountInactive`. |
| Auth.LoginAlreadyExists | Este login já está em uso. | Este login já está em uso. Escolha outro. | This username is already in use. Choose another one. | Este nombre de usuario ya está en uso. Elige otro. | Só linguagem e ação. O en-US usa "username", como o rótulo do campo (hoje "Login is already in use."). |
| Auth.EmailAlreadyExists | Este e-mail já está em uso. | Este e-mail já está em uso. Use outro e-mail. | This email is already in use. Use a different email. | Este correo electrónico ya está en uso. Usa otro correo. | Só linguagem e ação. Não revela mais do que hoje. |
| Auth.ActivationResendAccepted | Se a conta estiver pendente de ativação, um novo link de ativação será enviado. | Se houver uma conta pendente para este e-mail, enviaremos um novo link de ativação. | If there is a pending account for this email, we will send a new activation link. | Si hay una cuenta pendiente para este correo, enviaremos un nuevo enlace de activación. | Iguala ao texto do frontend (`authResendActivationSuccess`). Mesma condicional, sem revelar. Não chega à tela hoje. |
| Auth.PasswordRecoveryAccepted | Se o e-mail pertencer a uma conta ativa, uma senha temporária será enviada. | Se o e-mail estiver cadastrado e a conta estiver ativa, você receberá uma senha temporária em instantes. | If the email is registered and the account is active, you will receive a temporary password shortly. | Si el correo está registrado y la cuenta está activa, recibirás una contraseña temporal en unos instantes. | Iguala ao texto do frontend (`authForgotPasswordSuccess`). Mesma condicional. Não chega à tela hoje. |
| Auth.ActivationEmailDispatchFailed | Não foi possível enfileirar o e-mail de ativação. | Não foi possível enviar o e-mail de ativação. Tente de novo em instantes. | We could not send the activation email. Please try again shortly. | No se pudo enviar el correo de activación. Inténtalo de nuevo en unos instantes. | Tira "enfileirar". |

### 2.7 backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ValidationMessages.resx

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| Validation.Password.SpecialCharRequired | A senha deve conter pelo menos um caractere especial. | A senha precisa de pelo menos um símbolo, como ! @ # $ % & * ou ?. | The password needs at least one symbol, such as ! @ # $ % & * or ?. | La contraseña necesita al menos un símbolo, como ! @ # $ % & * o ?. | "Caractere especial" vira "símbolo", como na tela. Os exemplos pertencem ao conjunto aceito (`PasswordValidator.cs:48`). Texto literal em teste. |
| Validation.Login.InvalidCharacters | O login deve conter apenas letras, números, sublinhado (_) ou hífen (-). | O login só pode ter letras, números, ponto (.), hífen (-) e sublinhado (_). | The username can only have letters, numbers, periods (.), hyphens (-), and underscores (_). | El usuario solo puede tener letras, números, punto (.), guion (-) y guion bajo (_). | Decisão final do PO (19/12/2026): ponto, hífen e sublinhado aceitos na tela e na API. |

As demais mensagens `Validation.Password.*` e `Validation.TermsAcceptanceRequired` já estão em linguagem simples. As internas ("AnswersJson", "refresh token", "JSON") não foram tocadas (decisão 3).

### 2.8 backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ChecklistMessages.resx

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| Checklist.PlanLimitReached | Limite de checklists do seu plano atingido. Exporte o preenchimento atual ou habilite a substituição. | Você chegou ao limite de checklists do seu plano. Se quiser guardar o atual, baixe uma cópia na tela Exportar. | You have reached the checklist limit for your plan. To keep the current one, download a copy on the Export screen. | Has alcanzado el límite de checklists de tu plan. Si quieres conservar el actual, descarga una copia en la pantalla Exportar. | Tira "habilite a substituição" (não há ação do usuário para isso). Ver pergunta 3. |
| Checklist.SharePlanLimitReached | Limite de links de compartilhamento do seu plano atingido. | Você chegou ao limite de links de compartilhamento do seu plano. Exclua um link ativo e tente de novo. | You have reached the sharing link limit for your plan. Delete an active link and try again. | Has alcanzado el límite de enlaces para compartir de tu plan. Elimina un enlace activo e inténtalo de nuevo. | Diz o que fazer. "Excluir link" / "Delete link" / "Eliminar enlace" é o botão da tela Exportar (`pages/export`, `shareRevokeButton`). Ver pergunta 3. |
| Checklist.IncompleteForShare | Preencha e salve todas as questões do checklist antes de habilitar o compartilhamento. | Responda todas as perguntas do checklist e salve antes de criar o link de compartilhamento. | Answer all the checklist questions and save before creating a sharing link. | Responde todas las preguntas del checklist y guarda antes de crear el enlace para compartir. | Tira "habilitar" e "questões". Exigência no código: `UserKinkChecklistService.cs:606-621`. |
| Checklist.ShareMetadataInvalid | Atualização de metadados do link é inválida. | Não foi possível atualizar o link. Confira o rótulo e a expiração. | We could not update the link. Check the label and the expiration. | No se pudo actualizar el enlace. Revisa la etiqueta y el vencimiento. | Tira "metadados". Os termos seguem os rótulos da tela Exportar (Rótulo/Expiração, Label/Expiration, Etiqueta/Vencimiento). es-ES estava em inglês. |
| Checklist.ShareMetadataPaidOnly | (mantém) | (mantém) | (mantém) | Cambiar la etiqueta y el vencimiento del enlace requiere un plan de pago. | Correção: es-ES estava em inglês. |
| Checklist.ShareMetadataUpdated | (mantém) | (mantém) | (mantém) | Etiqueta y vencimiento del enlace actualizados correctamente. | Correção: es-ES estava em inglês. |

`Checklist.SharedNotFound` já é claro e não muda. `Checklist.VersionConflict` fica de fora: o frontend trata o conflito pelo diálogo (`cloudSyncConflict*`).

### 2.9 backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/ProfileMessages.resx

| chave | pt-BR atual | pt-BR novo | en-US novo | es-ES novo | motivo curto |
|---|---|---|---|---|---|
| Profile.ChecklistDefaults.InvalidOption | Uma resposta padrão do checklist usa uma opção que não é válida para a pergunta. | Uma resposta padrão usa uma opção que não vale para a pergunta. Revise e tente salvar de novo. | A default answer uses an option that is not valid for the question. Review it and try saving again. | Una respuesta predeterminada usa una opción que no vale para la pregunta. Revísala e intenta guardar de nuevo. | Diz o que fazer. "Respostas padrão" é o nome na tela (`profile.checklistDefaults.title`). |
| Profile.ChecklistDefaults.InvalidValue | Uma resposta padrão do checklist não corresponde ao tipo da pergunta. | Uma resposta padrão não combina com o tipo da pergunta. Revise e tente salvar de novo. | A default answer does not match the type of the question. Review it and try saving again. | Una respuesta predeterminada no coincide con el tipo de la pregunta. Revísala e intenta guardar de nuevo. | Idem. |
| Profile.ChecklistDefaults.NotEligible | Foi informada uma resposta padrão para uma pergunta que não pode ter padrão no perfil. | Há uma resposta padrão para uma pergunta que não aceita resposta padrão. Remova-a e tente salvar de novo. | There is a default answer for a question that does not accept default answers. Remove it and try saving again. | Hay una respuesta predeterminada para una pregunta que no admite respuesta predeterminada. Quítala e intenta guardar de nuevo. | Idem. |
| Profile.ChecklistDefaults.OtherNotAllowed | Uma resposta padrão do checklist usa a opção "Outro" em uma pergunta que não a permite. | Uma resposta padrão usa “Outro” em uma pergunta que não tem essa opção. Revise e tente salvar de novo. | A default answer uses “Other” in a question that does not have that option. Review it and try saving again. | Una respuesta predeterminada usa “Otro” en una pregunta que no tiene esa opción. Revísala e intenta guardar de nuevo. | Idem. |
| Profile.ChecklistDefaults.TextTooLong | O texto de uma resposta padrão do checklist excede o tamanho máximo permitido pela pergunta. | O texto de uma resposta padrão é maior do que a pergunta permite. Encurte e tente salvar de novo. | The text of a default answer is longer than the question allows. Shorten it and try saving again. | El texto de una respuesta predeterminada es más largo de lo que permite la pregunta. Acórtalo e intenta guardar de nuevo. | Idem. |
| Profile.ChecklistDefaults.UnknownQuestion | Uma resposta padrão do checklist referencia uma pergunta que não existe no checklist. | Uma resposta padrão é de uma pergunta que não existe no checklist. Remova-a e tente salvar de novo. | A default answer belongs to a question that does not exist in the checklist. Remove it and try saving again. | Una respuesta predeterminada es de una pregunta que no existe en el checklist. Quítala e intenta guardar de nuevo. | Tira "referencia". |
| Profile.NotFound | Nenhum perfil foi encontrado para este usuário. | Você ainda não tem um perfil salvo. | You do not have a saved profile yet. | Todavía no tienes un perfil guardado. | es-ES estava em inglês. Igual a `profile.emptyStateHint`. |
| Profile.ValidationFailed | Falha na validação do perfil. | Não foi possível salvar o perfil. Confira os campos e tente de novo. | We could not save your profile. Check the fields and try again. | No se pudo guardar el perfil. Revisa los campos e inténtalo de nuevo. | es-ES estava em inglês. Diz o que fazer. |

## 3. Testes com texto literal a atualizar

Todos em `backend/Core/KinkConsentManager.Core.Tests/Service/ValidationMessageServiceTests.cs`:

- Linha 109: `ValidationMessageKeys.PasswordSpecialCharRequired`, en-US e pt-BR novos (item 2.7).
- Linha 110: `AuthenticationMessageKeys.InvalidCredentials`, en-US e pt-BR novos (item 2.6).
- Linha 189: `AccountMessageKeys.PasswordChanged`, es-ES novo (item 2.5).
- Linha 202: `AccountMessageKeys.PasswordChanged`, en-US e pt-BR novos (item 2.5).

Não mudam e podem ficar como estão:
- Linhas 105-108 (`Password.NoWhitespace/Uppercase/Lowercase/Digit`), 111-119, 179, 190-193, 203-205 (`Account.Deleted`, `DeleteConfirmationInvalid`, `CurrentPasswordInvalid`).
- `AuthApiIntegrationTests.cs:182-183`: procura "maiúscula" e "uppercase", e o texto não mudou.
- `AccountsControllerTests.cs:51` e `AuthControllerTests.cs:175`: são mocks, não leem o `.resx`.

Procurei os textos antigos de todas as chaves alteradas em `backend/**/*Tests*` e não achei outras ocorrências.

Pontos no código, fora dos testes, que o implementador deve conferir:
- Frontend: os specs usam textos próprios nos mocks (`app.component.spec.ts:100`, `auth.service.spec.ts:386`). Nenhum spec lê os JSON alterados.
- `frontend/src/app/features/checklist/pages/checklist-page/checklist-page.component.ts:580`: o fallback fixo em pt-BR "Respostas salvas com segurança no seu aparelho." deve igualar `ui.autosaveSavedNow`. O fallback da linha 576 já está igual ao JSON.
- Os fallbacks em inglês no C# (por exemplo `AccountService.cs:146`, "Other sessions have been revoked.") só valem se faltar o recurso. Recomendo alinhá-los às chaves alteradas, sem efeito visível.

## 4. Perguntas ao PO

1. **Ponto no login.** O formulário de cadastro aceita ponto (`auth-register-form.component.ts:14`, `[a-zA-Z0-9._-]`). O backend rejeita (`RegisterUserKinkRequestValidator.cs:68`). O placeholder "ex.: seu.login" induz ao erro.
   - Recomendação: tirar o ponto do `LOGIN_PATTERN` e trocar o placeholder `authRegisterLoginPlaceholder` nas 3 culturas para `seu_login`. É mudança de código e de texto; o texto proposto já segue o backend.
   - Alternativa: o backend passar a aceitar ponto. Nesse caso, desconsidere a linha `authValidationLoginFormat`.
2. **Símbolos da senha.** O frontend aceita qualquer símbolo (`auth-password.validators.ts:21`). O backend só aceita `! @ # $ % ^ & * ( ) _ + - = [ ] { } | ; ' : " , . < > ? /` (`PasswordValidator.cs:48`). Um `~` passa na tela e falha no servidor. Recomendação: alinhar o frontend ao backend. O texto proposto só dá exemplos aceitos.
3. **Mensagens de limite do plano.** `Checklist.PlanLimitReached` quase não ocorre: no teto, o código sempre substitui o checklist atual (`ChecklistPlanLimitService.cs:56-57`). `SharePlanLimitReached` também é rara: o plano gratuito reaproveita o link (`UserKinkChecklistService.cs:815-846`). Os textos propostos são cautelosos. Recomendação: aprovar como estão.
4. **Itens fora da lista inicial, incluídos por serem falsos ou em inglês.** São `Account.PasswordChanged`, `clearConfirmMessage`, as 5 chaves em inglês no es-ES, o rótulo "Alto contraste" e o `subtitle` do en-US. Recomendação: aprovar todos. Se preferir só a lista original, remova essas linhas.
5. **`navDownload`.** O texto "Download" leva à tela de instalação ("Leve o checklist com você"). Recomendação: manter, como o plano indica para `nav*` triviais.
6. **`ActivationResendAccepted` e `PasswordRecoveryAccepted`.** Não chegam à tela. Recomendação: aplicar mesmo assim, só por consistência.
7. **Fallbacks em inglês no C#.** Pedir ao implementador que alinhe os fallbacks das chaves alteradas, ou deixar como estão? Recomendação: alinhar.

## 4.1 Decisão do PO sobre o login (19/12/2026)

- O login aceita letras, números, ponto (.), hífen (-) e sublinhado (_), de 3 a 50 caracteres. A regra é a mesma na tela e no FluentValidation, no cadastro e na troca de login.
- Não há conflito com o e-mail: ao entrar, só o texto com `@` é tratado como e-mail (`AuthenticationService.cs:545`), e o login não aceita `@`.
- Os exemplos das telas ficam como estavam.

## 4.2 Decisão do PO sobre a senha (19/12/2026)

- A senha não aceita ponto (.) nem sublinhado (_). Os outros símbolos comuns continuam valendo: `! @ # $ % ^ & * ( ) + - = [ ] { } | ; ' : " , < > ? /`.
- A regra é a mesma na tela e no FluentValidation, no cadastro, na troca e na redefinição de senha (`PasswordValidator.cs`, regra 9; `auth-password.validators.ts`).
- Entrar com a senha atual não passa por essa regra, então contas com uma senha antiga continuam entrando.

## 5. Citações legais a conferir

Nenhuma. Nenhum texto desta onda cita lei, artigo ou prazo.
