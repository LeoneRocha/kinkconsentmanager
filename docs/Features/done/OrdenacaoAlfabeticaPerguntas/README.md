# Ordem alfabética das perguntas dentro do grupo

Decisões do PO (`2026-12-23`). Só frontend: o catálogo, o backend e o `schemaVersion` não mudaram.

## Decisões

- **Edições base** (Mínima, `versionType` 0, e Completa, 1): as perguntas de cada grupo seguem a ordem alfabética do idioma atual, pelo rótulo exibido.
- **`UserCustom` (2) e `TemplateCustom` (3):** ordem numérica (`order`). O editor futuro grava a ordem escolhida no `order`.
- **Grupos:** não mudam (`orderLanguage`, senão `order`). Atualização de `2026-12-24`: antes disso vale o `orderGroup`, escolha antes de escala ([detalhes](../../PreenchimentoRapidoDarReceber/README.md#atualização-ordem-dos-grupos-por-tipo-de-resposta)).
- **Sem exceções:** todos os grupos entram, inclusive Segurança, Saúde e Aftercare; o sistema de Safeword deixa de ficar no topo.
- Perguntas de escala, escolha e texto se misturam na ordem alfabética.
- Vale em todas as telas, no painel de respostas padrão do perfil (só as perguntas; os grupos ficam como no catálogo) e em PNG, PDF, XLSX, CSV, impressão e link.
- No link compartilhado vale o idioma de quem visita, que pode diferir do de quem publicou.
- O PO aceitou a mudança de ordem no layout Clássico (tela e exportações).

## Regra de comparação

`core/utils/question-order.helpers.ts`:

- `Intl.Collator(idioma, { sensitivity: 'base', numeric: true })`: ignora caixa e acento e compara números por valor.
- Pergunta sem tradução (rótulo igual à `languageStringKey`) vai ao fim do grupo, pelo `order`; sem nenhuma tradução, fica a ordem numérica.
- Empate: `order` e depois a posição no catálogo.
- O catálogo não é alterado; a lista só é copiada quando a ordem muda.

## Onde é aplicada

| Lugar | Como |
| --- | --- |
| Modos de preenchimento | `ChecklistStateService.schema` (grupos e depois perguntas) |
| Respostas padrão do perfil | `ChecklistDefaultsPanelComponent` |
| Prévia, link, PNG e impressão | `FullGridPreviewComponent`, com `ResolvedPreviewTexts.locale` |
| PDF, CSV e XLSX | Linhas do `ChecklistFlattenService`, que os geradores preservam |

O `ChecklistCatalogService` não ordena por idioma: o payload enviado à nuvem é o mesmo nos três idiomas.

No Preenchimento Rápido, se a ordem mudar depois de a pessoa começar a navegar (troca de idioma), o assistente continua na mesma pergunta e no mesmo papel; a tela de conclusão continua aberta.
