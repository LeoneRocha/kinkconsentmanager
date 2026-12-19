# Plano: unificação das tabelas de aceite dos Termos (Bloco 4)

**Status:** 🟨 em implementação (pedido do PO em 19/12/2026). Continuação do [plano do registro do aceite](PLANO_REGISTRO_ACEITE_TERMOS.md).

**Objetivo:** ficar só com `UserKinkAcceptedTerms`, eliminando `UserKinkAcceptedTermArchives` e `TermsDocumentVersions`.

## 1. Decisão e desenho

**Decisão do PO (19/12/2026):** uma tabela só. Acrescentar colunas em `UserKinkAcceptedTerms` e eliminar `UserKinkAcceptedTermArchives`. Vale este desenho:
- `UserKinkId` passa a ser opcional e só o aceite vigente o preenche. A relação 1:1 `UserKink.AcceptedTerm` e o índice único continuam, então login, refresh e cadastro não mudam.
- Colunas novas, opcionais: `OriginalUserKinkId`, `ArchiveReason`, `ArchivedAtUtc`, `AccountDeletedAtUtc`.
- **Nova versão aceita:** a linha antiga é solta do usuário (`UserKinkId` nulo, motivo `SupersededByNewVersion`) e a nova é inserida, na mesma transação.
- **Conta apagada:** a própria linha é solta (motivo `AccountDeleted`). FK com `SetNull`, para a prova nunca sumir em cascata.
- A migration copia o que houver em `UserKinkAcceptedTermArchives` antes de eliminar a tabela.
- Idioma, hash e data do texto continuam na linha do aceite.
- **`TermsDocumentVersions` também é eliminada (PO, 19/12/2026).** O texto fica só em `TermsSnapshots/{versão}/{idioma}.json`, embutido na API e no git, protegido por testes de hash. O hash no aceite aponta para o texto exato. Regra: **nunca apagar nem editar o snapshot de uma versão publicada**, porque ele passa a ser a única cópia. A API não sobe se faltar algum.

## 2. Por que mudar

Situação antes da mudança:
- `TermsLanguage`, `TermsContentSha256` e `TermsPublishedAtUtc` se repetem em cada aceite e em cada arquivo, e já existem em `TermsDocumentVersions`. São cerca de 80 bytes por aceite.
- `UserKinkAcceptedTerms` e `UserKinkAcceptedTermArchives` têm quase as mesmas colunas, mas não guardam o mesmo aceite ao mesmo tempo: a linha ativa é apagada ou substituída na mesma transação em que o arquivo é gravado.

## 3. Opções avaliadas antes da decisão (histórico)

**Opção A (recomendada): manter as tabelas e apontar para o texto**
- Trocar as três colunas por `TermsDocumentVersionId` (FK com `Restrict`, opcional) nas duas tabelas. Aceite sem idioma ou texto declarado continua nulo.
- Migration: criar a coluna, preencher por tipo, versão, idioma e hash, conferir que nenhum hash ficou sem par e só então remover as três colunas.
- Rever o caso em que a evidência vem do snapshot embutido por falta da linha no banco: sem a linha não há o que referenciar.

**Opção B: uma tabela só de aceites, mais a de textos**
- Inclui a opção A. Uma linha por aceite; `ArchiveReason` nulo indica o vigente. Substituir ou apagar a conta marca a linha, sem copiar.
- Exige remover a FK em cascata e a relação 1:1 `UserKink.AcceptedTerm`, usada no login, no refresh e no cadastro; índice único parcial para o aceite vigente; rever o bloqueio de linha, a proteção contra gravação antiga e a exclusão da conta.
- Ganho de espaço sobre a opção A: quase nenhum (índices e páginas de uma tabela pequena). O ganho é ter menos tabelas e nenhuma cópia.

## 4. Ordem para publicar

1. Implementação e testes, sem aplicar no banco.
2. Revisão do `revisor` (código e SQL da migration).
3. Aplicar a migration, só com o ok do PO. As duas migrations anteriores já foram aplicadas em 19/12/2026 no banco da configuração local.
4. Publicar a API logo em seguida. O código dos Blocos 1 a 3 usa as tabelas eliminadas e **não** funciona por completo depois desta migration; por isso, não publicar a versão anterior.

## 5. Progresso

| Etapa | Situação |
|---|---|
| Decisão do PO | ✅ (19/12/2026) |
| Implementação | 🟨 |
| Validação | ⬜ |
| Revisão | ⬜ |
| Migration aplicada | ⬜ |
