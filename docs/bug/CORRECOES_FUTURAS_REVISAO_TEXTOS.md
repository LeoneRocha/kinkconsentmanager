# Correções futuras: achados da revisão dos textos institucionais

**Projeto:** KinkConsentManager · **Área:** Frontend e Backend  
**Data:** 19/12/2026  
**Status:** ⬜ Pendente. Nada deste documento foi corrigido ainda.  
**Origem:** leitura do código durante as ondas 1 a 6 da [revisão dos textos](../Improvements/PLANO_REVISAO_TEXTOS_INSTITUCIONAIS.md). Os problemas não foram reproduzidos no navegador.

Legenda: ⬜ pendente · 🟨 em andamento · ✅ concluído

## 1. Resumo

| ID | Problema | Tipo | Prioridade | Status |
|---|---|---|---|---|
| BUG-REV-01 | Fechar a janela de conflito substitui as respostas salvas na conta | Perda de dados | P1 | ⬜ |
| BUG-REV-02 | "Incluir perfil" pode aparecer desmarcado com o perfil incluído no link | Privacidade | P2, a confirmar | ⬜ |
| BUG-REV-03 | A proteção do registro de aceite não cobre exclusão | Integridade | P2 | ⬜ |
| BUG-REV-04 | O CI não confere se os documentos legais estão atualizados | Processo | P2 | ⬜ |
| BUG-REV-05 | A mensagem de erro fala em "atualizar" também ao criar o link | Texto | P3 | ⬜ |
| BUG-REV-06 | O login pode ter só símbolos | Validação, decisão do PO | P3 | ⬜ |
| BUG-REV-07 | Pequenos ajustes de texto e ícone | Texto e visual | P3 | ⬜ |

## 2. BUG-REV-01: fechar a janela de conflito substitui as respostas da conta

**Onde:** `frontend/src/app/core/services/checklist-cloud-autosave.service.ts` (`promptSyncConflictChoice`, `save`, `resolveConflict`) e `frontend/src/app/core/services/modal-factory.service.ts` (`createMaterialAdapter`).

**O que acontece:** quando as respostas do aparelho e da conta são diferentes, o app pergunta qual versão manter. Se a pessoa fecha a janela sem escolher, o app entende "Manter a deste aparelho" e substitui a versão da conta.

**Causa:** a janela devolve só verdadeiro ("Manter a da conta") ou falso ("Manter a deste aparelho"). Fechar sem escolher também vira falso (`result === true`). A janela não usa `disableClose`, então fecha com Esc ou com um clique fora. `closeAll()` e a navegação para trás também podem fechá-la.

**Como reproduzir:**

1. Entrar na mesma conta em dois aparelhos ou navegadores.
2. Responder itens diferentes em cada um até aparecer "Encontramos duas versões das suas respostas".
3. Fechar com Esc ou clicando fora.
4. Conferir se a versão da conta foi substituída.

**Correção sugerida:**

- Separar três resultados: conta, aparelho e sem escolha.
- Sem escolha, não enviar nem apagar nada. Manter as duas versões e perguntar de novo na próxima sincronização.
- Nessa janela, impedir o fechamento com Esc e clique fora. Isso sozinho não basta, porque `closeAll()` e a navegação continuam fechando a janela.
- Manter o comportamento atual das outras janelas de confirmação, em que fechar equivale a cancelar.
- Rever o `catch` de `promptSyncConflictChoice`: uma falha ao abrir a janela hoje escolhe a versão da conta e descarta a do aparelho.

**Pronto quando:**

- [ ] Esc, clique fora, voltar e `closeAll()` não alteram nenhuma das duas versões.
- [ ] Os dois botões continuam funcionando, ao salvar (erro 409) e ao entrar na conta.
- [ ] Há testes Jest para os três resultados nos dois fluxos.

## 3. BUG-REV-02: "Incluir perfil" pode não mostrar o estado real do link

**Onde:** `frontend/src/app/features/export/pages/export-page/export-page.component.ts` (`refreshOwnerProfile`, `includeProfileInExport`, `shareIncludeProfile`).

**O que pode acontecer:** a opção aparece desmarcada, mas o link ativo já mostra o perfil. A pessoa pensa que o perfil está oculto.

**Causa provável:** o valor inicial da opção é calculado uma vez, quando o perfil carrega. Se o estado do link chega depois, a opção pode não ser atualizada. **Hipótese não reproduzida.**

**Primeiro passo:** reproduzir com a resposta do link mais lenta que a do perfil. Se não acontecer, encerrar o item.

**Pronto quando:**

- [ ] Com link ativo, a opção mostra o mesmo valor do link, em qualquer ordem de carregamento.
- [ ] A escolha feita pela pessoa na tela não é desfeita pelo carregamento.
- [ ] Há teste Jest para as duas ordens.

## 4. BUG-REV-03: a proteção do registro de aceite não cobre exclusão

**Onde:** `backend/Core/KinkConsentManager.Core/Infrastructure/Data/KinkConsentManagerDbContext.cs` (`GuardAcceptedTermFromStaleGraph`).

**O que acontece:** a proteção desfaz alterações indevidas no aceite dos Termos (`Modified`), mas não exclusões (`Deleted`). Não foi encontrado um caso real em que o aceite seja apagado por engano. É uma proteção a mais para a prova do aceite.

**Antes de corrigir:** mapear as exclusões legítimas, principalmente a exclusão de conta, para não bloqueá-las.

**Pronto quando:**

- [ ] Uma exclusão não autorizada do aceite ou do conteúdo aceito é impedida.
- [ ] A exclusão de conta funciona como antes.
- [ ] Há testes NUnit para os dois casos.

## 5. BUG-REV-04: conferir os documentos legais no CI

**Onde:** `.github/workflows/` e `frontend/package.json`.

**O que acontece:** depois de editar os Termos ou a Privacidade, é preciso rodar `npm.cmd run legal:docs`. Se alguém esquecer, o texto do site e o documento guardado na API podem ficar diferentes. O comando `legal:docs:check` já existe, mas nenhum workflow o executa.

**Correção sugerida:** executar `npm run legal:docs:check` no workflow do frontend, antes do build.

**Pronto quando:**

- [ ] O CI falha se o JSON e os documentos gerados forem diferentes.

## 6. BUG-REV-05: mensagem de erro ao criar o link

**Onde:** chave `Checklist.ShareMetadataInvalid` em `ChecklistMessages*.resx`.

**O que acontece:** a mensagem diz "Não foi possível atualizar o link", mas também aparece quando a pessoa está criando o link.

| Idioma | Texto sugerido |
|---|---|
| pt-BR | Não foi possível salvar o link. Confira o rótulo e a expiração. |
| en-US | We could not save the link. Check the label and the expiration. |
| es-ES | No se pudo guardar el enlace. Revisa la etiqueta y el vencimiento. |

**Pronto quando:**

- [ ] O PO aprovou os textos e eles estão nos três idiomas.

## 7. BUG-REV-06: login só com símbolos

**Onde:** `RegisterUserKinkRequestValidator.cs`, `ChangeLoginRequestValidator.cs`, `auth-register-form.component.ts` e `change-login-panel.component.ts`.

**O que acontece:** a regra atual aceita logins como `...` ou `___`. Não há conflito com o e-mail, porque o login não aceita `@`. O login pode aparecer no link compartilhado, então um nome assim não ajuda a identificar a pessoa.

**Decisão do PO:** exigir pelo menos uma letra ou um número? Se sim, aplicar a mesma regra na tela e na API e atualizar os textos de ajuda. Verificar antes se já existem contas com esse tipo de login.

**Pronto quando:**

- [ ] O PO decidiu.
- [ ] Se aprovado, tela e API recusam login só com símbolos, com testes nos dois lados.

## 8. BUG-REV-07: pequenos ajustes

- [ ] **Login ou usuário:** `Account.LoginChangeFailed` usa "login" em inglês e espanhol. Sugestão: "We could not change your username. Please try again." e "No se pudo cambiar tu usuario. Inténtalo de nuevo."
- [ ] **Espanhol da tela de acesso:** `pages/auth/es-ES.json` usa "Ingresa" em quase todos os textos e "Introduce" em um. Padronizar em "Ingresa".
- [ ] **Ícone do perfil:** o botão "Salvar informações" (`profile-page.component.html`) usa o ícone de compartilhar. Trocar por um ícone de salvar.
- [ ] **Textos reserva:** alguns textos reserva no C# e em componentes do frontend ainda têm a redação antiga. Só aparecem se a tradução falhar.

## 9. Fora deste documento

- **Páginas de Status:** o PO vai ajustar depois. Não alterar.
- **Publicação em produção:** migrations, versões dos Termos e revisão do advogado são tratadas no plano da revisão dos textos.

## 10. Ordem sugerida

1. BUG-REV-01, porque pode causar perda de respostas.
2. BUG-REV-02, começando pela reprodução.
3. BUG-REV-04 e BUG-REV-03.
4. BUG-REV-05, 06 e 07 juntos, depois da decisão e da aprovação dos textos pelo PO.

Quando tudo estiver concluído, mover este documento para `docs/bug/done/`.
