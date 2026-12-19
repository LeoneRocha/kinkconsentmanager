# Onda 6 (B9 Status, B10 rodapé e menus, B12 mensagens da API): fatos conferidos no código (18/12/2026)

Levantamento do `arquiteto`, somente leitura. V = confere, F = divergente, I = não confirmado.

## 1. Resumo

- Quase não há texto jurídico. O risco é de tom e jargão. Única divergência de fato: `common.privacyNotice`.
- "KinkConsentManager" não aparece nestes blocos (só nos Termos).
- Mensagens da API: o frontend troca muitas por textos próprios via `messageKey`. Revisar o `.resx` só muda o que o usuário vê quando o frontend não mapeia a chave.
- `.resx`: 147 entradas por cultura (Account 14, Auth 39, Checklist 18, Profile 54, Validation 22). O `.resx` sem sufixo é o en-US.

## 2. B9: `pages/status` (33 chaves)

- Quando aparece: 404 (rota inexistente), 403 (`role.guard`; quase ninguém chega), erro grave (`/error?code=…`, depois de vários erros 5xx), banners (sem conexão, API fora do ar, muitas tentativas, sessão expirada, conexão restaurada).
- Tom lúdico ("Esse caminho não estava no combinado", "Limite rígido", "Os nós se embolaram", "Sua sessão pegou no sono", diabinho). Jargão leve: "rota", "sessão".
- `statusForbiddenTitle` "Limite rígido" pode ser confundido com o nível da escala do checklist.
- `statusBannerOffline` "Seu checklist continua salvo neste aparelho": vale para o que está no aparelho; para quem tem conta, as novas respostas só vão para a conta quando a conexão voltar.
- `statusBannerRateLimit` usa `{{seconds}}`: preservar.
- Specs usam chaves, não texto.

## 3. B10: `common` (trechos institucionais)

| Chave | Status | Observação |
|---|---|---|
| `privacyNotice` | **F parcial** | "protegidos com criptografia no seu aparelho ou na sua conta": com conta, o servidor consegue abrir a cópia (D9) |
| `subtitle` | V | "Consentimento Consensual" é redundante |
| `loadingError` | V | "dados locais" |
| `accessibility*Hint`, `accessibilitySpeechUnsupported` | V | "síntese de voz", "layout", "AAA" |
| `navDashboard`, `backToDashboard` vs `navPanel` | V | "Dashboard" e "Painel" para a mesma tela |
| `navDownload` | V | A tela é de instalação |
| `footer*`, `nav*` triviais | V | Ficam como estão |

`roles`, `participantRoles` e `scales` são vocabulário do checklist (fora do escopo).

## 4. B12: mensagens da API

**Chegam ao usuário com o texto do backend** (prioridade): `Auth.InvalidCredentials`, `Auth.UserInactive`, `Auth.EmailAlreadyExists`, `Auth.LoginAlreadyExists` (no cadastro), `Auth.ActivationResendAccepted`, `Auth.PasswordRecoveryAccepted`, `Auth.ActivationEmailDispatchFailed` ("enfileirar"), `Validation.Password.*`, `Validation.Login.InvalidCharacters`, `Validation.TermsAcceptanceRequired`, `Profile.*` de validação (422), `Account.Deleted`, `Account.DeleteFailed`, `Account.PasswordChangeFailed`, `Account.LoginChangeFailed`, erros de `Checklist.*` (limite de plano, link incompleto, link inválido).

**Trocadas pelo frontend** (texto real em `pages/profile` `account.errors.*` e `pages/auth`): a maior parte de `Account.*` e `Auth.External*`, e as chaves de ativação e senha temporária.

**Internas ou só em caso de bug:** 9 chaves com "AnswersJson" (`Validation.Checklist.UnknownQuestion`, `InvalidOption`, `UnsupportedOrigin`, `InvalidReviewStatus`, `OtherNotAllowed`, `InconsistentOptionLists` etc.), `Validation.RefreshToken.Invalid`, `Validation.Report.InvalidJson`, `Auth.TokenRefreshed`, `Checklist.Retrieved`.

**Jargão:** "refresh token", "sessões revogadas", "credenciais", "provedor externo", "identidade", "enfileirar", "metadados", "rótulo", "schema", "JSON", "AnswersJson", "legado", "habilite a substituição".

**Atenção:**
- `Account.Deleted` ("todos os dados associados foram apagados") fica impreciso quando a feature que preserva o aceite chegar.
- `Auth.EmailAlreadyExists` e `Auth.LoginAlreadyExists` revelam se a conta existe (decisão de segurança; o texto não pode piorar isso).
- 36 entradas `Profile.Experience/PainTolerance/InterestCategory/Location/RelationshipType` sem referência no C#: confirmar uso; recomendação é não mexer.
- Validações do SDK (`Validation.RequiredField` etc.) vêm do SmartCoreHub, fora do repositório.

## 5. Testes

- **NUnit:** `backend/Core/KinkConsentManager.Core.Tests/Service/ValidationMessageServiceTests.cs` compara textos literais (linhas 105-119, 179, 188-193, 202-205): `Validation.Password.*`, `Auth.InvalidCredentials`, `Auth.RefreshTokenReused`, `Auth.UserRegistered`, `Checklist.Retrieved/Saved/Deleted/NotFound/VersionConflict`, `Validation.Checklist.InvalidJson/InvalidLanguage/PayloadTooLarge`, `Account.PasswordChanged/CurrentPasswordInvalid/Deleted/DeleteConfirmationInvalid`. Mudar esses textos exige atualizar o `[TestCase]`.
- **Jest:** specs de status usam chaves; `app-routes.config.spec.ts:146` compara o título da rota 403 (fixo, fora do i18n).

## 6. Perguntas pendentes ao PO

1. Páginas de status: manter o tom lúdico e só tirar o que confunde?
2. `privacyNotice`: frase curta com a ressalva ou só "guardados de forma embaralhada"?
3. Reescrever as mensagens internas (AnswersJson, refresh token, JSON) ou deixar?
4. `Account.Deleted`: já escrever uma frase compatível com a guarda do aceite?
5. Confirmar que as mensagens de e-mail/login já existentes não mudam de conteúdo (só de linguagem).
6. As 36 entradas de catálogo do perfil: fora da onda?
7. Incluir `account.errors.*` (em `pages/profile`) nesta onda ou na onda 5?
8. Unificar "Dashboard" e "Painel"?

## 7. Decisões do PO (19/12/2026)

1. Páginas de status (`pages/status`): **fora desta onda, não mexer em nada**. O PO ajusta depois.
2. `privacyNotice`: frase curta e verdadeira. Sem conta, as respostas ficam no aparelho; com conta, o sistema consegue abri-las.
3. Mensagens internas da API (seção 4, "Internas ou só em caso de bug"): não mexer.
4. `Account.Deleted`: corrigir, avisando que o registro do aceite dos Termos continua guardado. A função que preserva o aceite já está no código.
5. Mensagens de e-mail e login já cadastrados: mudar só a linguagem, sem revelar nada além do que já aparece.
6. As 36 entradas de catálogo do perfil: fora.
7. Incluir `account.errors.*` (`pages/profile`) e trocar "credenciais" em `authErrorLoginFailed` (`pages/auth`).
8. pt-BR: usar "Painel" no lugar de "Dashboard".
