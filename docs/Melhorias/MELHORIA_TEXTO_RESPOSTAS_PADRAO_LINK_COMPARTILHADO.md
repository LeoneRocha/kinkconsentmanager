# Melhoria: corrigir o aviso "Respostas padrão do checklist" no perfil sobre o link compartilhado

**Status:** ✅ concluído (15/12/2026) - texto i18n nos 3 idiomas, ícone fa-circle-info, mocks de spec, teste de integração renomeado e docs ajustadas.
**Origem:** pedido do usuário em 15/12/2026, após revisar a seção "Respostas padrão do checklist" da tela de perfil. O usuário informou que o aviso não é verdadeiro: as respostas aparecem no link compartilhado, e devem aparecer, porque são informações do checklist.
**Escopo:** texto de i18n da chave `checklistDefaults.privacy` (3 idiomas), ícone do aviso e documentação que repete a mesma afirmação. Nenhuma mudança de backend é necessária para corrigir o texto.

## Texto atual

| Idioma | Arquivo | Chave | Texto |
|---|---|---|---|
| pt-BR | `frontend/src/assets/i18n/pages/profile/pt-BR.json:99` | `checklistDefaults.privacy` | "Ficam protegidas e nunca aparecem no link compartilhado." |
| en-US | `frontend/src/assets/i18n/pages/profile/en-US.json:99` | `checklistDefaults.privacy` | "They stay protected and never appear in the shared link." |
| es-ES | `frontend/src/assets/i18n/pages/profile/es-ES.json:99` | `checklistDefaults.privacy` | "Quedan protegidas y nunca aparecen en el enlace compartido." |

O aviso é renderizado em `frontend/src/app/features/profile/components/checklist-defaults-panel/checklist-defaults-panel.component.html:19-28`, como `<p role="note">` com ícone `fa-solid fa-lock`. O texto vem por `schemaTranslate: 'profile'`, e o mesmo valor é usado em `aria-label` e `title`.

## Comportamento real (lido no código)

O link público é montado no backend. A visão pública é gerada por `ChecklistAnswersDocument.ToPublicJson()` (`backend/Core/KinkConsentManager.Core/Domain/Models/Checklists/ChecklistAnswersDocument.cs:199-202`). Esse método chama `Write(includeInternalFields: false)`, que omite apenas `origin` e `reviewStatus` (`ChecklistAnswersDocument.cs:274-286`). Não há filtro por `reviewStatus` nem por `origin`. Todas as entradas do checklist saem com seus valores.

`UserKinkChecklistService.TryBuildPublicAnswers` (`backend/Core/KinkConsentManager.Core/Service/Services/UserKinkChecklistService.cs:1394-1409`) faz o parse do documento armazenado e chama `ToPublicJson()`. Esse é o único caminho que monta `publicAnswers` no `GetPublic` (`UserKinkChecklistService.cs:1101`).

Respostas às três perguntas:

1. **Pré-preenchidas e ainda não revisadas (`reviewStatus` Prefilled):** aparecem no link público, com o valor. O que fica oculto é só a marcação `reviewStatus` e a `origin`. A afirmação de que elas ficam ocultas não se sustenta pelo código.
2. **Depois de revisadas (Reviewed):** continuam aparecendo, da mesma forma. Revisar não muda a visibilidade.
3. **Valores padrão do perfil em si (`ChecklistDefaults` do `UserKinkProfileMetadata`):** não aparecem no link público. O snapshot do perfil compartilhado (`SharedProfileSnapshot.ToPublicDto()`, `backend/Core/KinkConsentManager.Core/Domain/Models/SharedProfileSnapshot.cs:84-96`) não contém `ChecklistDefaults`. O campo é guardado em `UserKinkProfileMetadata.cs:46`, só no perfil. Esse é o único dado que o aviso descreve corretamente.

Testes que sustentam isso:

- `ToPublicJson_ShouldReturnV3WithoutOriginAndReviewStatus` (`backend/Core/KinkConsentManager.Core.Tests/Domain/Models/ChecklistAnswersDocumentTests.cs:256-264`) verifica a remoção de `origin` e `reviewStatus`, não a ocultação de respostas.
- `StartNew_WithProfileDefaultsAndNoHeader_ShouldPrefillKeepCopySemanticsAndHidePrefillFromPublicLink` (`backend/APIs/KinkConsentManager.API.Tests/Integration/ChecklistProfilePrefillApiIntegrationTests.cs:57-146`) tem nome que sugere ocultação do pré-preenchimento. Na prática, o teste só confirma que a resposta pública **não contém** `origin` nem `reviewStatus` e **contém** `OriginalDefaultText` (linhas 142-145), e isso após a revisão (linhas 116-129). O nome do teste é enganoso e deve ser ajustado se a regra for mantida.

## Problema

O texto atual informa ao titular que as respostas "nunca aparecem no link compartilhado". Isso é incorreto para as respostas do checklist, que aparecem. Só os valores padrão guardados no perfil ficam fora do link. O texto passa uma informação incorreta sobre o que é compartilhado. Isso pesa para a transparência e para a LGPD, porque o titular precisa saber o que é compartilhado ao gerar o link. Também a palavra "protegidas" sugere um nível de proteção que o link não oferece.

Além disso, a documentação repete a mesma imprecisão: `docs/README.md:94` diz que "As respostas padrão não aparecem no link compartilhado". Essa frase é verdadeira para o perfil (`ChecklistDefaults`), mas o leitor pode entendê-la como válida também para as respostas do checklist.

## Proposta de texto novo

| Idioma | Texto proposto |
|---|---|
| pt-BR | "Estas respostas fazem parte do seu checklist e aparecem no link compartilhado, como as demais respostas. Os valores padrão guardados no seu perfil não aparecem no link." |
| en-US | "These answers are part of your checklist, so they appear in the shared link, like your other answers. The default values saved in your profile never appear in the shared link." |
| es-ES | "Estas respuestas forman parte de tu checklist, por lo que aparecen en el enlace compartido, como tus demás respuestas. Los valores predeterminados guardados en tu perfil nunca aparecen en el enlace compartido." |

Observação: o texto não diz que as respostas ficam ocultas até a revisão, porque o código não faz isso. Se a decisão de produto for essa, veja a decisão pendente 1.

## Impactos

- **i18n:** alterar `checklistDefaults.privacy` nos três arquivos de `frontend/src/assets/i18n/pages/profile/`, mantendo paridade. Rodar `npm.cmd run check:i18n`.
- **Ícone de cadeado:** `fa-solid fa-lock` (`checklist-defaults-panel.component.html:26`) sugere proteção total. Ver decisão pendente 2.
- **Testes Jest:** `frontend/src/app/features/profile/components/checklist-defaults-panel/checklist-defaults-panel.component.spec.ts:137-139` verifica o texto `'Protected and never in the shared link.'`. Esse valor é um mock de tradução do próprio spec, não o JSON real. A troca do JSON não quebra o teste, mas o mock fica desatualizado e deve ser alinhado ao novo texto para não passar a falsa impressão de que o texto antigo está correto.
- **Testes NUnit:** o teste de integração `StartNew_WithProfileDefaultsAndNoHeader_ShouldPrefillKeepCopySemanticsAndHidePrefillFromPublicLink` não precisa mudar para a correção do texto. Se a decisão 1 for "ocultar pré-preenchidas", ele precisa ser reescrito, e o nome deve refletir o comportamento.
- **Docs:** `docs/README.md:94` repete a afirmação e deve ser ajustado para separar "valores padrão do perfil" de "respostas do checklist". `docs/README-TECNICO.md:144` menciona `ChecklistDefaults` sem afirmar visibilidade pública, e não exige mudança.
- **Termos e política de privacidade:** a busca em `docs/` e em `frontend/src` não encontrou um texto legal que repita a frase. Não verifiquei as páginas legais do frontend a fundo. Antes de fechar, confirmar que nenhum texto de política ou termos afirma que as respostas do checklist ficam fora do link.

## Decisões pendentes

1. **Pré-preenchidas e não revisadas: mostrar no link ou ocultar?**
   - (a) Manter como está e corrigir só o texto. **Recomendado**, porque é o que o usuário pediu e é o comportamento atual, coerente com "são informações do checklist".
   - (b) Ocultar as pré-preenchidas não revisadas no link público. Exige filtro em `TryBuildPublicAnswers` ou `ToPublicJson`, mudança de teste e um texto que diga "após revisar".
2. **Ícone:** trocar `fa-lock` ou mantê-lo?
   - (a) Trocar por `fa-circle-info` (informação, sem sugerir proteção). **Recomendado.**
   - (b) Trocar por `fa-share-nodes` (indica compartilhamento).
   - (c) Manter o cadeado. Não recomendado, pois contradiz o texto corrigido.
3. **Link para a política de privacidade no aviso?**
   - (a) Não incluir. **Recomendado** nesta correção, para não aumentar o escopo. A proposta de texto já é autoexplicativa.
   - (b) Incluir link para a política, o que exige nova chave i18n e revisão da rota legal.
4. **Nome do teste de integração enganoso:** renomear para refletir "oculta só metadados internos" ou manter e ajustar a descrição.
   - (a) Renomear. **Recomendado**, para evitar que a documentação futura repita a afirmação errada.

## Próximos passos

1. Decidir as pendências 1 a 4 com o usuário.
2. Trocar a chave `checklistDefaults.privacy` nos três arquivos de i18n, com o texto aprovado.
3. Trocar o ícone em `checklist-defaults-panel.component.html`, se a decisão 2 for alterá-lo.
4. Alinhar o mock do spec em `checklist-defaults-panel.component.spec.ts` ao novo texto.
5. Ajustar `docs/README.md:94` e, se a decisão 1 for (b), o teste de integração e o nome dele.
6. Rodar `npm.cmd run check:i18n`, `npm.cmd run test:ci` e os comandos de validação oficial do escopo alterado.

**Status:** ✅ concluído (15/12/2026)

**Decisões adotadas:** 1a (só texto; pré-preenchidas continuam no link), 2a (`fa-circle-info`), 3a (sem link de política), 4a (teste renomeado para `...ExposeAnswersWithoutInternalMetadataInPublicLink`).
