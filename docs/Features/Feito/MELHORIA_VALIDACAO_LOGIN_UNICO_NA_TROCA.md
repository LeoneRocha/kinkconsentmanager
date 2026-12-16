# Melhoria: validar login único ao trocar o login no perfil

**Status:** ⬜ não iniciado
**Origem:** pedido do usuário em 15/12/2026, sobre o card "Login" da tela de perfil. Ao trocar o login, o sistema deve verificar se o novo login já está cadastrado em outra conta. Se estiver, a troca não acontece e a tela informa que o login já está em uso e que é preciso escolher outro.
**Escopo:** card "Login" do perfil (componente, serviço de API e i18n do front), endpoint `PATCH /api/v1/account/login` e serviço que faz a troca no back. Não inclui checagem ao digitar.

## Contexto e comportamento atual

O levantamento no código mostra que a regra de unicidade **já existe no backend**. O que falta é a mensagem aparecer no campo, a cobertura de testes e a formalização na documentação.

### Frontend

| Ponto | Arquivo:linha | Comportamento |
|---|---|---|
| Componente do card | `frontend/src/app/features/profile/components/change-login-panel/change-login-panel.component.ts:57-121` | Formulário reativo com campo `login`. Validação local de formato (`trimmedLoginValidator`, linhas 33-45), com as mesmas regras do backend. |
| Envio | `change-login-panel.component.ts:86-121` | Chama `accountApi.changeLogin({ login })`. Em caso de sucesso, reseta o formulário e mostra toast. Em caso de erro, grava `serverError` e mostra toast. |
| Botão desabilitado | `change-login-panel.component.ts:82-84` e `change-login-panel.component.html:70-75` | `isUnchanged()` compara com `trim()` e **diferencia caixa**. O botão fica desabilitado só quando o texto é idêntico ao login atual. |
| Serviço de API | `frontend/src/app/core/services/account-api.service.ts:104-114` | `PATCH` em `login`. Erro convertido por `buildAccountError`, com fallback `account.changeLogin.errorFallback`. |
| Tradução do erro | `account-api.service.ts:285-286` | A chave `Auth.LoginAlreadyExists` vira `account.errors.loginAlreadyExists`. |
| Exibição do erro | `change-login-panel.component.html:21-31` e `change-login-panel.component.ts:117-118` | A mensagem aparece em um alerta `role="alert"` acima do formulário (`data-testid="change-login-server-error"`) e em toast. **Não aparece no campo.** |
| Estado após erro | `change-login-panel.component.ts:111-118` | O texto digitado permanece no campo. O login salvo não muda, porque o estado do usuário só é atualizado no caminho de sucesso. |
| Textos do card | `frontend/src/assets/i18n/pages/profile/pt-BR.json:193-205` | `changeLogin.subtitle` ("Altere o login exibido no app e usado para entrar com senha."), `hint` (linha 198, "3 a 50 caracteres: letras, números, hífen ou sublinhado."), `submit` (linha 199, "Salvar login"), `validationFormat` (linha 204). |
| Texto do erro | `frontend/src/assets/i18n/pages/profile/pt-BR.json:168` | `account.errors.loginAlreadyExists` = "Este login já está em uso.". Em en-US (`en-US.json:168`) está "This username is already in use.", e em es-ES (`es-ES.json:168`) está "Este usuario ya está en uso.". |

### Backend

| Ponto | Arquivo:linha | Comportamento |
|---|---|---|
| Endpoint | `backend/APIs/KinkConsentManager.API/Controllers/V1/AccountsController.cs:143-163` | `[HttpPatch("login")]`, autenticado. Declara 200, 401, 404, 409 e 422. Não tem `[EnableRateLimiting]`. O `DELETE` da mesma controller tem. |
| Command | `backend/Core/KinkConsentManager.Core/Service/Cqrs/Account/Commands/ChangeLoginCommand.cs` | Encaminha `userKinkId` e o DTO. O handler não foi lido neste levantamento. |
| Validador de formato | `backend/Core/KinkConsentManager.Core/Domain/Validators/Account/ChangeLoginRequestValidator.cs:21-44` | Obrigatório, 3 a 50 caracteres e regex `^[a-zA-Z0-9_-]+$`, sobre o valor com `Trim()`. Retorna 422. A unicidade **não** está aqui (comentário na linha 11). |
| Serviço da troca | `backend/Core/KinkConsentManager.Core/Service/Services/ExternalLoginAccountService.cs:281-341` | Fluxo: valida o DTO, carrega o usuário, compara com o login atual, checa unicidade, limpa vínculos externos, aplica o login, grava e trata a corrida. |
| Normalização | `ExternalLoginAccountService.cs:302-307` | `newLogin = request.Login.Trim()`. A comparação com o login atual usa `ToLowerInvariant()`. Por isso, trocar só a caixa é tratado como a mesma conta e não gera conflito. |
| Checagem de unicidade | `ExternalLoginAccountService.cs:309-315` | Se não for a mesma conta, chama `_userKinkRepository.LoginBlindIndexExistsAsync(ComputeLoginBlindIndexes(newLogin))`. Se existir, retorna `LoginAlreadyExists()`. |
| Índice cego | `backend/Core/KinkConsentManager.Core/Service/Security/UserIdentityProtectionService.cs:32-43` | `ComputeLoginBlindIndexes` faz `Trim()` e `ToLowerInvariant()` antes do HMAC. Logo, a comparação ignora espaços nas bordas e diferença de caixa. |
| Repositório | `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkRepository.cs:81-94` | `LoginBlindIndexExistsAsync` consulta **todas** as contas, inclusive inativas. Para comparação, o cadastro usa `ActiveLoginBlindIndexExistsAsync` (linhas 97-110), que só considera contas ativas. |
| Status e chave em duplicado | `ExternalLoginAccountService.cs:379-380` | `_responses.Fail(AuthenticationMessageKeys.LoginAlreadyExists, "Login is already in use.", 409)`. A chave é `Auth.LoginAlreadyExists`, definida em `backend/Core/KinkConsentManager.Core/Domain/Localization/MessageKeys/AuthenticationMessageKeys.cs:36`. |
| Textos da API | `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/AuthMessages.pt-BR.resx:88-90` | `Auth.LoginAlreadyExists` = "Este login já está em uso.". O mesmo nome existe em `AuthMessages.es-ES.resx` e em `AuthMessages.resx` (neutro). |
| Índice único no banco | `backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/UserKinkConfiguration.cs:64-67` | `HasIndex(u => u.LoginBlindIndex).IsUnique().HasFilter("\"LoginBlindIndex\" IS NOT NULL")`, nome `IX_UserKinks_LoginBlindIndex`. |
| Migração do índice | `backend/Core/KinkConsentManager.Core/Infrastructure/Migrations/PostgreSql/20261208210005_AddDataProtectionWaves1To4.cs:269-275` | Cria o índice único filtrado. Então o índice **existe** no PostgreSQL. |
| Corrida entre requisições | `ExternalLoginAccountService.cs:323-334` | Captura `DbUpdateException` com violação de unicidade (`PostgresUniqueViolationHelper`) e retorna o mesmo 409 `Auth.LoginAlreadyExists`. Loga apenas `UserKinkId` e o nome da constraint. |
| Log de sucesso | `ExternalLoginAccountService.cs:336` | Loga só o `UserKinkId`. |
| Teste de integração existente | `backend/APIs/KinkConsentManager.API.Tests/Integration/ExternalAuthApiIntegrationTests.cs:273-292` | `ChangeLogin_ShouldRenameAndRejectTakenOrInvalidLogins`: troca válida (200), mesmo login em minúsculas em outra conta (409) e login inválido (422). |

### Resposta direta às perguntas do levantamento

- **Unicidade no backend:** sim. Acontece antes de gravar, por blind index, excluindo a própria conta.
- **Índice único no banco:** sim. `IX_UserKinks_LoginBlindIndex`, criado pela migração `20261208210005`.
- **Status em caso de duplicado:** 409 Conflict, com `Auth.LoginAlreadyExists`. Nada é gravado. O front mostra "Este login já está em uso." em um alerta no topo do card e em toast, não no campo.
- **Comparação sem caixa e com Trim:** sim, nos dois lados. O `Trim()` e o `ToLowerInvariant()` estão no serviço e no índice cego.
- **Corrida entre duas requisições:** tratada. A violação do índice único vira o mesmo 409.

## Problema

1. A regra já funciona, mas **não está no campo**. O usuário vê a mensagem no alerta acima do formulário, e o campo continua com o valor digitado sem indicação de erro. Isso fica distante do ponto de ação.
2. Não há teste unitário que cubra o serviço para login livre, login em uso e mesmo login com caixa diferente. A cobertura de integração existe, mas não cobre a corrida nem contas inativas.
3. Não há regra documentada. Hoje, a confirmação de que o login é único e de que a troca não acontece depende de ler o código.
4. O texto do erro varia entre idiomas. Em en-US, a chave diz "username" e nos outros textos da tela diz "login".
5. `PATCH /account/login` não tem rate limit. Um usuário autenticado pode testar nomes repetidamente e descobrir quais logins existem.

## Proposta

1. **Validação no backend antes de gravar (já existe; manter e cobrir com testes).** Comparar o login normalizado (`Trim` e caixa) com o blind index, excluindo a própria conta. Se existir em outra conta, retornar **409 Conflict** e não alterar nada. Isso já é o comportamento de `ExternalLoginAccountService.cs:309-315`.
2. **Índice único no banco (já existe; manter).** A violação na corrida já é tratada como 409 em `ExternalLoginAccountService.cs:323-334`. Não há migração nova a criar, a não ser que a verificação do ambiente mostre que o índice não foi aplicado.
3. **Mensagem:** reutilizar `Auth.LoginAlreadyExists` no backend (já existe nos 3 idiomas), salvo decisão 4 abaixo. Textos sugeridos:
   - pt-BR: "Este login já está em uso. Escolha outro."
   - en-US: "This login is already in use. Choose another one."
   - es-ES: "Este login ya está en uso. Elige otro."
   - Chave de front `account.errors.loginAlreadyExists` com o mesmo texto nos 3 idiomas. Trocar "username" por "login" no en-US para manter o vocabulário da tela.
4. **Front, mensagem no campo:** em `ChangeLoginPanelComponent.onSubmit`, quando o erro for 409 com a chave de login em uso, aplicar um erro de controle, por exemplo `form.controls.login.setErrors({ loginInUse: true })`. Exibir a mensagem junto ao campo, com `data-testid="change-login-error-in-use"`, e manter `aria-invalid`. O erro deve sumir quando o usuário editar o campo. A mensagem em `role="alert"` pode ficar ou ser removida, conforme a decisão 5.
5. **Estado preservado:** em caso de erro, o login salvo não muda (já é assim) e o texto digitado permanece para o usuário corrigir (já é assim). Nada é gravado no estado do usuário.
6. **Login igual ao atual:** ver decisão 2.
7. **Rate limit (nova):** aplicar a política de rate limit usada no `DELETE` (`ExternalAuthRateLimitOptions.PolicyName`) também no `PATCH /account/login`. Isso reduz a enumeração por requisições repetidas.

## Segurança e LGPD

- **Checagem ao digitar:** um endpoint de disponibilidade chamado a cada tecla permitiria enumerar contas. **Recomendação:** validar só ao salvar. Se a checagem ao digitar for necessária no futuro, exigir autenticação, aplicar rate limit e retornar só booleano, sem dados da conta.
- **Mensagem neutra:** a mensagem não deve revelar dados da outra conta (nome, e-mail, data de criação, provedor vinculado). A mensagem atual já é genérica.
- **Logs só com IDs técnicos:** registrar apenas `UserKinkId` e o nome da constraint. Não registrar o login digitado nem o login atual, em claro ou em hash.
- **Login em claro:** o login continua protegido pelo blind index HMAC, sem armazenar o valor normalizado para busca.
- **Dados de outra conta:** a resposta 409 não deve conter `UserKinkId` ou outro identificador da conta que já usa o login.

## Impactos

| Área | Arquivo | Mudança |
|---|---|---|
| Validador | `Domain/Validators/Account/ChangeLoginRequestValidator.cs` | Nenhuma. A unicidade não entra aqui. |
| Serviço | `Service/Services/ExternalLoginAccountService.cs` | Nenhuma lógica nova. Cobrir com testes. Ajustar só se a decisão 2 pedir mensagem específica para o próprio login. |
| Repositório | `Infrastructure/Repositories/UserKinkRepository.cs` | Nenhuma. Confirmar com testes a decisão 5 (contas inativas). |
| Migração | `Infrastructure/Migrations/PostgreSql/20261208210005_AddDataProtectionWaves1To4.cs` | Nenhuma, se o índice estiver aplicado. Verificar no ambiente. |
| Controller | `APIs/KinkConsentManager.API/Controllers/V1/AccountsController.cs:143-163` | Adicionar rate limit ao `PATCH`. |
| `.resx` | `AuthMessages.resx`, `AuthMessages.pt-BR.resx`, `AuthMessages.es-ES.resx` | Nenhuma, se a decisão 4 for reutilizar `Auth.LoginAlreadyExists`. Se for criar chave nova, incluir nos 3 arquivos, com a mesma chave em `AuthenticationMessageKeys`. |
| i18n do front | `frontend/src/assets/i18n/pages/profile/{pt-BR,en-US,es-ES}.json`, chave `account.errors.loginAlreadyExists`, e uma chave para o erro no campo, se necessária | Atualizar texto e manter paridade nos 3 idiomas. |
| Componente | `change-login-panel.component.ts` e `.html` | Mapear 409 para erro de campo e exibir mensagem com `data-testid`. |
| Testes NUnit (unitários) | `backend/Core/KinkConsentManager.Core.Tests/Service/ExternalAuthenticationServicesTests.cs` | Login livre (200), login em uso em outra conta (409, sem gravar), mesmo login com caixa diferente na própria conta (200, sem conflito), login em uso por conta inativa (409), violação de unicidade na gravação (409). |
| Testes NUnit (integração) | `backend/APIs/KinkConsentManager.API.Tests/Integration/ExternalAuthApiIntegrationTests.cs` | Estender `ChangeLogin_ShouldRenameAndRejectTakenOrInvalidLogins` ou criar teste novo para login livre, login em uso, mesmo login com caixa diferente e corrida (duas requisições simultâneas com o mesmo login). |
| Testes Jest | `frontend/src/app/features/profile/components/change-login-panel/change-login-panel.component.spec.ts` | Com 409, exibir a mensagem no campo (`data-testid="change-login-error-in-use"`), marcar `aria-invalid` e não alterar o login do usuário no estado (`AuthService`). Testar também que o erro some ao editar. |

Testes de regra e de estado seguem os padrões AAA, tokens de teste e `fixture.componentRef.setInput(...)` descritos em `docs/PROJECT_GUIDELINES.md`.

## Decisões pendentes

1. **Validar ao digitar ou só ao salvar?**
   - (a) Só ao salvar. **Recomendado**, porque evita enumeração e mantém o endpoint de login sem chamadas extras.
   - (b) Checagem ao digitar com endpoint próprio. Não recomendado nesta etapa. Exige autenticação, rate limit e resposta só com booleano.
2. **O que fazer quando o login novo é igual ao atual?**
   - (a) Manter o botão desabilitado, como hoje. **Recomendado.** Não há o que salvar.
   - (b) Deixar o botão ativo e mostrar "Este já é o seu login". Mais informativo, mas acrescenta chave i18n e mais estados.
3. **A comparação ignora caixa?**
   - (a) Sim. **Recomendado.** É o comportamento atual, tanto no serviço (`ToLowerInvariant`) quanto no índice cego. Permite trocar só a caixa do próprio login (por exemplo, "Login_1" para "login_1") sem conflito.
   - (b) Não. Exige mudança no índice cego e nova migração. Não recomendado.
4. **Qual mensagem usar no 409?**
   - (a) Reutilizar `Auth.LoginAlreadyExists` no backend e `account.errors.loginAlreadyExists` no front, ajustando o texto. **Recomendado**, porque as chaves já existem nos 3 idiomas e o fluxo já funciona.
   - (b) Criar chave nova, por exemplo `Auth.LoginInUseChooseAnother`, nos 3 `.resx` e no i18n do front. Atende ao pedido de chave nova, mas duplica a mensagem.
5. **Onde mostrar o erro?**
   - (a) No campo, com `aria-invalid`, e remover o alerta do topo para esse caso. **Recomendado.**
   - (b) No campo e também no alerta do topo. Repete a mensagem.
6. **Contas inativas bloqueiam o login?**
   - (a) Sim, pois o índice único do banco vale para todas as linhas. **Recomendado**, e é o que o código já faz.
   - (b) Não. Exige liberar o índice para contas inativas, o que vai contra a garantia de unicidade.

## Próximos passos

1. Decidir as pendências 1 a 6 com o usuário.
2. Confirmar no ambiente de referência que o índice `IX_UserKinks_LoginBlindIndex` existe no PostgreSQL.
3. Adicionar `[EnableRateLimiting]` ao `PATCH /api/v1/account/login`, na política já usada pelo `DELETE`.
4. Ajustar o texto de `account.errors.loginAlreadyExists` nos 3 idiomas (e, se a decisão 4 for (b), criar a chave nova nos 3 `.resx` e no i18n).
5. Mapear o 409 para erro de campo em `change-login-panel.component.ts` e `.html`, com `data-testid`.
6. Escrever os testes NUnit unitários e de integração listados em Impactos.
7. Escrever os testes Jest listados em Impactos.
8. Rodar `npm.cmd run check:i18n`, `npm.cmd run test:ci` e `dotnet test KinkConsentManager.sln -c Release`, além da validação oficial do escopo alterado.

## Status

⬜ não iniciado, em 15/12/2026. Aguardando decisão das pendências 1 a 6 pelo usuário.
