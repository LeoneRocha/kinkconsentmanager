# Plano: guardar o registro do aceite dos Termos (18/12/2026)

Levantamento do `arquiteto` (somente leitura), com datas e texto antigo conferidos depois no git. **Bloco 1 implementado em 18/12/2026, sem passar pelo `revisor`. Blocos 2 e 3 ficam para quando o limite renovar, antes de publicar os textos novos.** O Bloco 1 é o que falta para publicar as ondas 1 e 2 do [plano de textos](PLANO_REVISAO_TEXTOS_INSTITUCIONAIS.md).

## 1. Fatos conferidos

Caminhos relativos a `backend/Core/KinkConsentManager.Core/`, salvo indicação.

**Exclusão da conta**
- Só um método apaga a conta: `HardDeleteWithCascadeAsync` (`Infrastructure/Repositories/UserKinkRepository.cs:188-263`). O aceite é removido em `:249-252`, no mesmo `SaveChanges` (`:260`).
- É chamado por `AccountService.DeleteAccountAsync` (`Service/Services/AccountService.cs:197`). Desvincular o único provedor e "Desvincular todos" passam por ele (`Service/Services/ExternalLoginAccountService.cs:351-389`).
- FK 1:1 com `OnDelete(Cascade)` (`Infrastructure/Data/Configurations/UserKinkAcceptedTermConfiguration.cs:34-41`).
- Contas nunca ativadas não são apagadas hoje: não há job, e o `DELETE` devolve 404 para conta inativa (`AccountService.cs:183`).

**Mensagens que ficam falsas quando o registro for mantido**
- `Account.Deleted` nos 3 resx e o fallback em `AccountService.cs:212`.
- `frontend/src/assets/i18n/pages/profile/*.json`: textos que dizem "todos os dados" (em pt-BR, linhas 134, 138, 154 e 198).

**Aceite e versão**
- `UserKinkAcceptedTerm` guarda versão, data, IP, origem e login. Não guarda idioma nem data dos Termos.
- Só a 1.0.0 é conhecida: `TermsConsentHelper.cs:38-43, 57-62` e `KinkConsentManagerMapperlyMapper.cs:50-54` (valor fixo).
- **`AcceptTermsAsync` sobrescreve o aceite anterior** quando a versão muda (`AccountService.cs:295-304`): a prova antiga se perderia.
- Os contratos de aceite e de cadastro não levam o idioma. A versão enviada vem do `environment` do frontend (`environment.ts:144`, `environment.prod.ts:67`).

**Texto dos Termos (git)**
- O texto antigo existe inteiro no git: entrou em `7fec06a` (04/12/2026) e só mudou em `8bc4514` (18/12/2026).
- O registro de aceite entrou no código em `e82c434` (12/12/2026). São datas de commit, não de publicação.

**Compressão padrão:** `ICompressionService` do SmartCoreHub, Zstd (`Domain/Models/ProfileJsonPayloadSerializer.cs:46-59`; `appsettings.json:174-177`). O dado gravado não diz qual algoritmo foi usado.

## 2. Recomendação

### Parte A: manter o registro quando a conta é apagada
Tabela separada, **`UserKinkAcceptedTermArchives`** (schema `kink_consent`), sem FK para o usuário. O aceite é copiado para ela **dentro de `HardDeleteWithCascadeAsync`**, no mesmo `SaveChanges`. Assim, arquivar e apagar acontecem juntos, e todo caminho atual ou futuro (Azure Function, WebJob) fica coberto.

- **Campos:** `Id`, `OriginalUserKinkId`, `OriginalAcceptedTermId`, `ConsentType`, `ConsentVersion`, `AcceptedAtUtc`, `AcceptedIp`, `Source`, `LoginSnapshot`, `TermsPublishedAtUtc`, `TermsLanguage`, `TermsContentSha256`, `ArchiveReason` (`AccountDeleted`, `SupersededByNewVersion`), `ArchivedAtUtc`, `AccountDeletedAtUtc`. Data dos Termos, idioma e hash são opcionais.
- **Índice único** em (`OriginalUserKinkId`, `ConsentVersion`, `AcceptedAtUtc`), para não duplicar. Índices de busca em `LoginSnapshot` e `OriginalUserKinkId`.
- **Login reutilizado:** a conta nova tem outro `Id`, e o registro antigo não se mistura. A busca por login pode trazer mais de uma pessoa.
- **Alternativa descartada:** FK anulável na mesma tabela, que mistura contas vivas e apagadas.
- **Limite:** contas apagadas antes desta entrega não têm registro para recuperar.

### Parte B: guardar o texto aceito
Vale a pena. Versão, data e hash provam que o texto mudou, mas não mostram o que a pessoa leu.

- Tabela **`TermsDocumentVersions`**: o texto completo entra **uma vez por versão e idioma**, comprimido, com SHA-256, data e algoritmo de compressão. Nunca é alterado. O aceite só aponta para ele.
- Cópias por versão e idioma embutidas no backend. Um teste compara com o JSON do frontend e **falha se alguém mudar o texto sem criar versão nova**.
- Texto antigo = 1.0.0 (do git, antes de `8bc4514`). Texto novo = 1.1.0.
- Campo opcional `termsLanguage` no aceite e no cadastro. Aceites antigos ficam com o idioma **em branco**, porque presumir pt-BR enfraqueceria a prova.

### Parte C: pedir novo aceite
Separar `CurrentVersion` (versão dos novos aceites) de `MinimumRequiredVersion` (a que o sistema exige).
- **C1:** todos aceitam de novo. **C2:** só os novos aceitam a 1.1.0.
- Recomendado: C1 se houver usuários reais, por causa do consentimento novo sobre dados íntimos.
- Antes de trocar de versão, o aceite anterior vai para o arquivo (`SupersededByNewVersion`).

## 3. Blocos de implementação

### Bloco 1: mínimo para publicar (Parte A)
- **Backend:** entidade, enum (base 0), configuração, `DbSet`, migration e snapshot; cópia em `HardDeleteWithCascadeAsync`; `Account.Deleted` nos 3 idiomas e fallback.
- **Frontend:** textos de exclusão e de desvincular nos 3 idiomas, com aprovação do PO.
- **Docs:** exceção à R-GOV-ACCOUNT-DELETION em `PROJECT_GUIDELINES.md` (§1.7 e §6), `ARCHITECTURE.md` e CHANGELOG.
- **Testes NUnit:** arquivo com todos os campos; conta sem aceite não gera arquivo; segunda chamada não duplica; conta inativa também arquiva; login recriado preserva o registro antigo; integração pelo `DELETE` e pelo desvincular.
- **Aceite:** todo caminho de exclusão mantém data, versão, IP e login e apaga o resto; migration funciona em base vazia e com dados; builds e testes passam.

### Bloco 2: texto versionado (Parte B)
- Tabela, migration, carga inicial idempotente (para com erro se o hash divergir), cópias 1.0.0 e 1.1.0 nos 3 idiomas, `ITermsDocumentService`, idioma e hash no aceite, frontend enviando `termsLanguage`.
- **Testes:** compressão ida e volta, hash, carga inicial, paridade com o frontend, validação do idioma.

### Bloco 3: versão 1.1.0 (Parte C)
- `V1_1_0` no enum, `TermsConsentHelper`, mapper sem valor fixo, `MinimumRequiredVersion`, arquivo do aceite anterior, versão nova no `environment` e specs.
- Os blocos 2 e 3 devem ir ao ar juntos: a 1.1.0 só faz sentido com os dois.

## 4. Riscos
- **Repetição do aceite sem fim:** se o frontend enviar 1.0.0 e o backend exigir 1.1.0, a pessoa aceita e volta para a tela. O backend precisa validar a versão recebida.
- **`HasAcceptedCurrentTerms` errado** onde o mapper é usado direto (ex.: `ExternalLoginAccountService.cs:388`).
- **Trocar o algoritmo de compressão** impediria ler textos antigos; por isso ele é gravado na linha.
- **Exclusões simultâneas:** tratar a violação do índice único como "já feito".

## 5. Decisões do PO (pendentes)
1. ✅ Bloco 1 aprovado em 18/12/2026; implementação ✅ (950 testes do backend; migration criada e não aplicada). Textos de exclusão aprovados (seção 7): telas ✅, mensagem da API ✅.
2. Já existem usuários reais com aceite? Define C1 ou C2.
3. Fazer os blocos 2 e 3 antes de publicar os textos novos (recomendado) ou depois.

## 6. Perguntas para o advogado
1. Base legal para guardar IP, login, data e versão depois da exclusão.
2. Por quanto tempo guardar e como descartar.
3. O texto completo é necessário como prova? Inclui a frase da caixa e o aviso em negrito?
4. O consentimento novo sobre dados íntimos exige novo aceite de quem já aceitou?
5. Como tratar um login usado por pessoas diferentes ao longo do tempo, e o aceite de conta nunca ativada.
6. O que a Privacidade precisa dizer sobre o registro mantido.

## 7. Textos de exclusão propostos (aprovados pelo PO em 18/12/2026)

`delete.*` e `deleteWarningMessage` ficam em `pages/profile`. `success` e `Account.Deleted` (resx e fallback) usam o mesmo texto.

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `delete.description` | Apague definitivamente sua conta, seu perfil, seus checklists e seus links. Só o registro do seu aceite dos Termos (data, versão, IP e apelido de login) continua guardado, como prova. Esta ação não pode ser desfeita. | Permanently delete your account, profile, checklists, and links. Only the record of your acceptance of the Terms (date, version, IP, and login nickname) is kept, as proof. This cannot be undone. | Elimina definitivamente tu cuenta, tu perfil, tus checklists y tus enlaces. Solo se conserva, como prueba, el registro de tu aceptación de los Términos (fecha, versión, IP y apodo de inicio de sesión). Esta acción no se puede deshacer. |
| `delete.confirmQuestion` | Deseja realmente apagar sua conta, seu perfil, seus checklists e seus links? | Do you really want to delete your account, profile, checklists, and links? | ¿Realmente deseas eliminar tu cuenta, tu perfil, tus checklists y tus enlaces? |
| `delete.success` e `Account.Deleted` | Sua conta, seu perfil, seus checklists e seus links foram apagados. O registro do seu aceite dos Termos continua guardado, como prova. | Your account, profile, checklists, and links have been deleted. The record of your acceptance of the Terms is kept as proof. | Tu cuenta, tu perfil, tus checklists y tus enlaces se han eliminado. El registro de tu aceptación de los Términos se conserva como prueba. |
| `deleteWarningMessage` | Esta conta não tem senha e este é o seu último meio de acesso. Desvincular apaga de forma definitiva a conta, o perfil, os checklists e os links. Só o registro do seu aceite dos Termos continua guardado, como prova. Não é possível desfazer. | This account has no password and this is your last way to sign in. Unlinking permanently deletes the account, profile, checklists, and links. Only the record of your acceptance of the Terms is kept, as proof. This cannot be undone. | Esta cuenta no tiene contraseña y este es tu último medio de acceso. Desvincular elimina de forma definitiva la cuenta, el perfil, los checklists y los enlaces. Solo se conserva, como prueba, el registro de tu aceptación de los Términos. No se puede deshacer. |

## 8. Progresso e retomada

| Etapa | Status |
|---|---|
| Bloco 1: código, textos e testes | ✅ 18/12/2026 |
| Bloco 1: `revisor` | ✅ aprovado (commit `5386cd6`); correções aplicadas com o Bloco 2 |
| Bloco 2.1: texto 1.0.0 salvo em `Infrastructure/Resources/TermsSnapshots/1.0.0/` (3 idiomas, cópia exata do git antes de `8bc4514`) | ✅ 18/12/2026 |
| Bloco 2.2: tabela, migration, carga inicial, serviço, idioma e hash no aceite, testes | ✅ 18/12/2026 (migration `AddTermsDocumentVersions` criada e não aplicada; paridade com o frontend fica no Bloco 3) |
| Bloco 3: versão 1.1.0, com novo aceite de todos (C1) | ⬜ próximo passo |

- **Os arquivos da 1.0.0 não devem ser editados:** são a prova do texto antigo. Agora são recursos embutidos (`EmbeddedResource` no csproj) e carregados pela carga inicial.
- **Os Blocos 2 e 3 precisam ir ao ar juntos:** até o Bloco 3, o aceite gravaria o hash da 1.0.0 enquanto a tela mostra o texto novo.
- **Deploy:** as migrations (`AddUserKinkAcceptedTermArchives` e `AddTermsDocumentVersions`) precisam ser aplicadas **antes** do deploy da API.
- **Revisão do Bloco 1 (commit 5386cd6):** itens aplicados junto da 2.2: reforço do catch de `HardDeleteWithCascadeAsync` (grava a cópia se o arquivo faltar), testes com interceptor, conferência do arquivo em "Desvincular todos", comentários, `ResizeObserver`, teste de hash com CRLF/LF e aviso no script de resequenciamento. O `accountSecurityHint` foi aprovado pelo PO e aplicado nos 3 idiomas.
- **O texto 1.1.0 só deve ser salvo na publicação**, porque `termsLastUpdated` ainda vai receber a data real.
