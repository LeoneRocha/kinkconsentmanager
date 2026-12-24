# Opções de recusa: "Não se aplica" e "Prefiro não responder"

Plano aprovado pelo PO e entregue em `2026-12-24`. Toda pergunta **sem escala** (escolha única, múltipla escolha e texto), na Mínima (6 perguntas) e na Completa (20), ganhou duas saídas, num bloco separado e mais discreto abaixo das opções normais. As perguntas de escala não mudaram: já têm "Não se aplica" como nível da escala.

## Decisões do PO

- Duas opções separadas, válidas em todas as perguntas sem escala, inclusive alergias, gatilhos e safeword.
- Contam como **respondidas**, para a conclusão e para o link compartilhado. Um checklist só com recusas não está vazio: o link não é revogado.
- São **exclusivas**: marcar uma desmarca as opções normais, o "Outro" e a outra recusa; marcar uma opção normal desmarca a recusa.
- Em texto livre e no "Outro", o que a pessoa tinha escrito é **apagado** (LGPD, minimização). Fica só um rascunho em memória, enquanto a tela estiver montada, para devolver o texto se ela desmarcar.
- A escala antiga "Não se aplica" das nove perguntas convertidas vira a recusa de mesmo nome ([PerguntasEscolhaUnica](../PerguntasEscolhaUnica/README.md)).
- Não entram nas respostas padrão do perfil: o painel do perfil não as oferece e o pré-preenchimento não sobrescreve uma resposta recusada.
- O link público e as exportações mostram o rótulo, sem mudança no layout Clássico (`R-GOV-CLASSIC-LAYOUT`).

## Textos

| Chave (`common`, `ui`) | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `optOutNotApplicableLabel` | Não se aplica | Not applicable | No aplica |
| `optOutPreferNotLabel` | Prefiro não responder | I'd rather not answer | Prefiero no responder |
| `optOutGroupLabel` | Outras respostas | Other answers | Otras respuestas |
| `optOutExclusiveHint` | Marcar uma destas substitui a resposta. | Selecting one of these replaces your answer. | Marcar una de estas sustituye la respuesta. |

## Formato

Campo `optOut` na resposta, com o enum congelado `ChecklistOptOutType` (C# e TypeScript): `NotApplicable` = 0 (`not_applicable`) e `PreferNotToAnswer` = 1 (`prefer_not_to_answer`). **0 é valor válido**: nunca testar por valor falsy.

```json
{ "formatVersion": 3, "answers": { "question_<guid>": { "questionUid": "question_<guid>", "legacyId": "item_medical_allergies", "optOut": 0 } } }
```

- Sem `formatVersion`, `schemaVersion` ou migration novos, e sem texto `.resx` novo. O catálogo não mudou (91 e 289 UIDs).
- **Exclusividade por normalização, sem erro 400:** com `optOut` válido, o frontend e o backend descartam `selectedOption(s)`, seus UIDs, `otherText` e `customText`.
- **Rejeição** (`Validation.Checklist.InvalidOption`) só para valor fora do mapa ou `optOut` em pergunta de escala.
- **Completude:** depois do teste de `prefilled`, `optOut` numa pergunta sem escala conta como respondida.
- **Leitura:** valor não mapeado é preservado como bruto (`rawOptOut` no frontend) e não é usado nem exportado.
- `optOut` e respostas não são registrados em log.

## Compatibilidade e deploy

**Ordem obrigatória: backend antes do frontend.** O backend antigo ignora o campo `optOut` sem erro: um frontend novo contra ele perderia as recusas no salvamento.

Riscos aceitos:

- Uma aba aberta com o app antigo pode apagar recusas ao salvar (não há trava de versão do app).
- No Preenchimento Rápido, só as opções 1 a 9 têm tecla numérica; em listas longas, as recusas são alcançadas por Tab ou clique.

## Pendências adiadas

- Adiada pelo PO em `24/12/2026`: o verde global dos botões (`--kcm-btn-enabled-bg`, `#16a34a` com texto branco, contraste `3,30:1`) fica como está por enquanto. Só o Preenchimento Rápido usa o tom mais escuro.

- Para o PO decidir: nas perguntas de texto do Preenchimento Rápido, a recusa marcada fica verde; nas de escolha, segue a cor do tema. Falta decidir se uniformiza.

## Defeito corrigido: resposta "Outro" apagada ao sair do campo

- **Falha:** na escolha única, digitar em "Outro" e clicar fora apagava a resposta. Era anterior a esta feature e afetava toda tela que usa `dynamic-question-item`.
- **Causa:** o `change` nativo do campo de texto borbulhava até o `(change)` do `mat-radio-group`, que o tratava como escolha vazia.
- **Correção em `24/12/2026`:** o campo interrompe a propagação do `change`. Há teste unitário, e a falha foi reproduzida no navegador com digitação real antes da correção.

## QA

As recusas foram aprovadas em `2026-12-24`, **antes** da correção do campo "Outro" descrita acima. Essa correção foi aprovada na revisão de código e na nova rodada de QA (etapas 11 a 15).

## Progresso

| Bloco | Conteúdo | Situação |
| --- | --- | --- |
| 1 | Backend: enum, documento de respostas, validador e completude | ✅ |
| 2 | Frontend núcleo: enum, saneamento, estado, envio e importação | ✅ |
| 3 | UI: cartões, texto, Preenchimento Rápido e i18n | ✅ |
| 4 | Exportações, prévia e link público | ✅ |
| 5 | Documentação | ✅ |
| 6 | Correções do revisor e do QA (marcação no Preenchimento Rápido, contraste, Sonar, testes e backend) | ✅ |
| 7 | Ajustes da re-revisão (testes do backend e do rascunho em memória, desmarcar recusa na escolha única) | ✅ |
| 8 | Última rodada: asserções estritas do rascunho, investigação do "Outro" no Clássico, validação e baseline | ✅ |
| 9 | Correção do campo "Outro" (resposta apagada ao sair do campo), com teste unitário | ✅ |
| 10 | Revisão da correção do campo "Outro": aprovada, sem o mesmo defeito em outras telas | ✅ |
| 11 | QA do campo "Outro" com login, nos quatro modos: aprovado (152 de 152 verificações, com digitação real) | ✅ |
| 12 | QA de PDF e impressão: impressão e PDF Moderno aprovados. **Defeito no PDF Clássico:** com "Outro" preenchido, a resposta sai repetida. Corrigido em [PreenchimentoRapidoDarReceber](../../PreenchimentoRapidoDarReceber/README.md), bloco 8, com teste unitário | ✅ |
| 13 | QA do aplicativo instalado (PWA): instalável e preenchimento aprovado. O projeto não tem service worker, então não abre sem conexão | ✅ |
| 14 | QA no WebKit, o motor do Safari: aprovado em 1280 (52 de 52), sem login | ✅ |
| 15 | QA com iPhone simulado, em pé e deitado: aprovado (48 de 48 em cada posição), sem login. Ressalvas: campos com letra de 15px (o iPhone pode dar zoom) e alguns alvos de toque abaixo de 44px. Safari e iPhone reais não foram testados | ✅ |
| 16 | Preenchimento Rápido com "Dar" e "Receber" na mesma tela: aprovado pelo PO em 24/12/2026 e acompanhado em [PreenchimentoRapidoDarReceber](../../PreenchimentoRapidoDarReceber/README.md) | ➡️ |
