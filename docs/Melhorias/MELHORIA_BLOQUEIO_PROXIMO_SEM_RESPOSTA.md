# Melhoria: bloquear o botão Próximo até a resposta (preenchimento rápido e passo a passo)

**Status:** ✅ concluído (15/12/2026) - Próximo bloqueado com `aria-disabled`, tooltip Material e alerta no rápido; `aria-disabled` e tooltip no guiado; i18n e testes Jest.
**Origem:** pedido do usuário em 15/12/2026, para melhorar a usabilidade e a UX do checklist.
**Escopo:** frontend, componentes de preenchimento rápido e de passo a passo guiado em `frontend/src/app/features/checklist/`.

## Contexto e comportamento atual

O checklist tem dois modos de preenchimento que avançam entre perguntas ou grupos. Hoje, nenhum dos dois impede o avanço com a pergunta vazia de forma visível no botão.

### Preenchimento rápido (`quick-fill`)

- Componente: `frontend/src/app/features/checklist/components/quick-fill-wizard-modal/quick-fill-wizard-modal.component.ts` e `.html`.
- O botão Próximo (`.quick-fill__next-btn`) é renderizado só quando `canGoNext()` é verdadeiro (`quick-fill-wizard-modal.component.html:350-361`). Ele não tem `disabled`. A classe `quick-fill__next-btn--ready` só muda a cor quando `isCurrentStepAnswered()` é verdadeiro (`.html:355`).
- O clique chama `nextStep()` (`quick-fill-wizard-modal.component.ts:599-604`), que só verifica `canGoNext()`. Logo, o usuário avança sem responder.
- As setas Direita e Baixo do teclado também chamam `nextStep()` (`.ts:552-565`), então contornam qualquer bloqueio que fique só no botão.
- Não existe mensagem de "preencha" neste modo. A chave `stepIncompleteAlert` é usada só pelo passo a passo.
- Ao responder uma pergunta de escolha ou escala, o modo já avança sozinho (`advanceAfterAnswer`, `.ts:850-859`; `selectScale`, `.ts:607-616`).
- A regra de "respondida" do botão é `isCurrentStepAnswered` (`.ts:389-399`): para escala, usa `currentScaleId() !== undefined`, então `Não se aplica` (0) conta como resposta; para os demais tipos, usa `isQuestionAnswered`.

### Passo a passo guiado (`stepper`)

- Componente: `frontend/src/app/features/checklist/components/checklist-stepper/checklist-stepper.component.ts` e `.html`.
- O botão Próximo Passo (`.stepper__next-btn`) fica sempre habilitado, sem `disabled` (`checklist-stepper.component.html:175-195`). Só recebe a classe `stepper__ready-btn` quando o passo está completo (`.html:179`). Sem essa classe, usa o estilo padrão do botão, que não é cinza.
- O clique chama `goNextStep()` (`.ts:387-392`), que chama `selectStep()` (`.ts:332-373`). Se o passo não estiver preenchido, `selectStep()` marca o grupo como inválido, abre o grupo se estiver recolhido e ativa `showIncompleteAlert` (`.ts:361`). Assim, o avanço é bloqueado só depois do clique.
- A mensagem "Preencha todos os itens deste passo antes de avançar." aparece após essa tentativa, em `<p role="alert">` (`checklist-stepper.component.html:115-137`). O texto vem da chave `stepIncompleteAlert` (`pages/checklist/fill/*.json`, linha 36), com o valor padrão em `checklist-stepper.component.ts:82`. O alerta some quando o passo fica completo.
- A regra de passo completo (`isCurrentStepCompleted`, `.ts:190-193`, e `isGroupFilledStep`, `.ts:310-312`) usa `isGroupFilled` de `frontend/src/app/core/utils/checklist-view.helpers.ts:125-130`. Ela exige que todos os itens do grupo tenham valor, e os pré-preenchidos contam.
- O botão "Ir para Revisão" já é desabilitado com `[disabled]="!areAllGroupsCompleted()"` (`.html:163`). É o único botão de avanço do guiado que usa `disabled` nativo hoje.

### Regra de "pergunta preenchida" (base dos dois modos)

- `isQuestionFilled` (`frontend/src/app/core/utils/checklist-view.helpers.ts:72-112`) diz se há valor, pré-preenchimentos incluídos.
- `isQuestionAnswered` (`checklist-view.helpers.ts:115-122`) exclui o pré-preenchimento ainda não revisado.
- Divergência existente: o rápido usa `isQuestionAnswered` para o estado "pronto" do botão, e o guiado usa `isQuestionFilled`. Se a mesma regra valer nos dois modos, é preciso escolher uma (ver decisões pendentes).

## Problema e UX

- No rápido, o usuário pode clicar em Próximo e pular perguntas sem perceber. As respostas ficam vazias e a conclusão só fica disponível depois.
- No guiado, o botão parece clicável, mas nada acontece até o clique. A mensagem aparece só depois da tentativa, e não há indicação antes disso.
- Nos dois modos, o usuário não sabe por que o botão não avança. O estado do botão não diz nada até o clique.
- Os modos se comportam de forma diferente. O guiado já explica o bloqueio, mas o rápido não.

## Proposta

### Regra de bloqueio por modo

| Modo | Quando o Próximo fica bloqueado | Quando libera |
|---|---|---|
| Rápido (`quick-fill`) | Pergunta do passo atual sem resposta | Pergunta atual respondida (`Não se aplica` conta) |
| Guiado (`stepper`) | Qualquer item do grupo atual sem valor | Todos os itens do grupo com valor |

- "Voltar" nunca é bloqueado, nos dois modos.
- O bloqueio vale também para as setas do teclado no rápido (`applyArrowNavigation`), não só para o botão.
- O guiado continua usando `selectStep()` como ponto único de validação, para manter a regra em um lugar só.

### Estado visual do botão

- Bloqueado: fundo e texto em cinza usando os tokens já existentes do projeto, `--kcm-btn-disabled-bg`, `--kcm-btn-disabled-fg` e `--kcm-btn-disabled-border`. Esses tokens já aparecem em `checklist-stepper.component.scss:366-372` e `checklist-progress-bar.component.scss:167-173`. Não criar cor nova.
- Liberado: classe `--ready` já existente, que aplica `--kcm-btn-enabled-*`.
- Ver a seção de acessibilidade para o uso de `aria-disabled` no lugar de `disabled`.

### Tooltip e mensagem

- Tooltip no botão bloqueado, ao passar o mouse ou focar: "Responda esta pergunta para continuar." (rápido) e "Preencha todos os itens deste passo antes de avançar." (guiado).
- Mensagem no rápido, no mesmo estilo do alerta do guiado (`stepper__validation-alert`, `role="alert"`, ícone de exclamação), exibida depois da tentativa de avanço e removida quando a pergunta fica respondida.

### Sugestão de chaves i18n

Os textos vão em `frontend/src/assets/i18n/pages/checklist/fill/` (`pt-BR.json`, `en-US.json`, `es-ES.json`), com paridade nos três idiomas.

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `quickFillNextBlocked` (tooltip do rápido) | Responda esta pergunta para continuar. | Answer this question to continue. | Responde esta pregunta para continuar. |
| `quickFillIncompleteAlert` (mensagem do rápido) | Responda esta pergunta antes de avançar. | Answer this question before moving on. | Responde esta pregunta antes de avanzar. |
| `stepIncompleteAlert` (já existe, reaproveitar no tooltip do guiado) | Preencha todos os itens deste passo antes de avançar. | Please complete all items in this step before continuing. | Completa todos los ítems de este paso antes de continuar. |

- O tooltip do guiado reutiliza `stepIncompleteAlert`, sem chave nova.
- Textos visíveis, `aria-label` e `title` passam só por i18n, conforme `docs/PROJECT_GUIDELINES.md`. O valor padrão em código (`checklist-stepper.component.ts:82`) não substitui a tradução.

## Acessibilidade

- **Botão bloqueado com `disabled` nativo:** o navegador não dispara `mouseenter` nem recebe foco. Por isso o tooltip não apareceria, e o botão sairia da ordem de Tab. Recomenda-se `aria-disabled="true"` no lugar de `disabled`, com o clique interceptado no componente (ele não chama `nextStep()` nem `goNextStep()` quando bloqueado).
- **Foco mantido:** o botão continua focável, para o teclado e leitores de tela alcançarem o tooltip.
- **Tooltip ligado ao botão:** elemento com `role="tooltip"` e `id` próprio, referenciado por `aria-describedby` no botão. Ele aparece em `:hover` e em `:focus-visible`.
- **Anúncio da mensagem:** a mensagem de bloqueio fica em região `aria-live="polite"` (ou `role="alert"`, como já é no guiado), e só é anunciada quando o usuário tenta avançar, para não repetir a cada mudança de foco.
- **Contraste do cinza:** medir a razão de contraste do texto e da borda do botão bloqueado nos três temas (claro, escuro e alto contraste). Para o texto, meta mínima de 4.5:1. Para a borda e o ícone, o ideal é 3:1. Não há medição registrada no projeto para esses tokens, então o `qa` deve medir antes de aprovar.
- **Teclado:** Enter e Espaço não avançam quando bloqueado; a seta do teclado segue a mesma regra.
- **Alto contraste:** o cinza não pode ser o único sinal. A mensagem e o ícone de exclamação ajudam a comunicar o bloqueio sem depender de cor.

## Regras de borda

1. **Não se aplica (0) conta como preenchido.** O estado de escala usa `!== undefined` (`quick-fill-wizard-modal.component.ts:396`) e `isQuestionFilled` usa `!== null` e `!== undefined`. Isso precisa continuar assim.
2. **Perguntas opcionais e de texto restrito.** Se a pergunta for opcional, ela não deveria bloquear. Se for texto restrito (`RestrictedText`), `isQuestionFilled` exige texto não vazio. Confirmar no schema `frontend/src/assets/schemas/checklist-v1.json` quais itens são opcionais. Decisão pendente.
3. **Voltar nunca bloqueia.** `prevStep()` e `goPrevStep()` seguem sem regra de bloqueio.
4. **O usuário ainda pode pular?** Hoje não existe botão "Pular". Decisão pendente.
5. **Importação ou rascunho com respostas parciais.** Pré-preenchimentos e rascunhos importados já aparecem com valor. Com a regra do guiado (`isQuestionFilled`), eles liberam o avanço sem revisão. No rápido, a regra `isQuestionAnswered` exige revisão. Decidir qual vale nos dois modos. Decisão pendente.
6. **Últimas perguntas e botão "Concluir".** No rápido, o botão Próximo some no último passo (`canGoNext()` falso), e aparecem os botões de revisão e de conclusão (`.html:362` em diante). Esses botões devem seguir a mesma regra: bloqueados enquanto houver pergunta sem resposta. `isReadyToFinish` (`.ts:417-430`) já exige todas as respostas, então hoje o bloqueio existe só de forma parcial. No guiado, o passo final é a Revisão, e a conclusão depende de `areAllGroupsCompleted()`.

## Impactos

- **Componentes:**
  - `quick-fill-wizard-modal.component.ts`, `.html` e `.scss` (botão, tooltip, mensagem, teclado).
  - `checklist-stepper.component.ts`, `.html` e `.scss` (botão de próximo com `aria-disabled`, tooltip ligado ao botão).
  - `frontend/src/app/core/utils/checklist-view.helpers.ts`, somente se a regra de "preenchido" mudar. Não altera a regra atual, só a reutiliza.
- **i18n:** `pages/checklist/fill/pt-BR.json`, `en-US.json` e `es-ES.json`, com as chaves novas e a reutilização de `stepIncompleteAlert`. Paridade obrigatória nos três idiomas, validada por `npm.cmd run check:i18n`.
- **SCSS:** estado `aria-disabled="true"` com tokens `--kcm-btn-disabled-*`. Remover o uso de `:not(:disabled)` onde o botão passar a usar `aria-disabled`, para não deixar a cor de "pronto" ativa no botão bloqueado.
- **Testes Jest:** `quick-fill-wizard-modal.component.spec.ts` e `checklist-stepper.component.spec.ts`, no padrão AAA e com `fixture.componentRef.setInput(...)`. Cenários: bloqueio sem resposta, liberação com resposta, `Não se aplica` liberando, setas do teclado bloqueadas, tooltip e mensagem com `aria-describedby` e `aria-live`, e voltar sem bloqueio.
- **Validação:** `npx.cmd tsc` nos dois tsconfig, `npx.cmd prettier --check`, `npm.cmd run check:i18n` e `npm.cmd run test:ci`. Para o fechamento: `npm.cmd run test:coverage` e `npm.cmd run build:prod`.
- **QA pela interface:** roteiro em `docs/QA/roteiros/`. O roteiro existente é `ROTEIRO_CHECKLIST_PREENCHIMENTO_IMPORT_EXPORT.md`; avaliar se é melhor acrescentar um bloco nele ou criar roteiro próprio, com o `qa` definindo. Cobrir: bloqueio nos dois modos, tooltip por mouse e por teclado, leitor de tela, três temas e alto contraste, e as setas do teclado.
- **Documentação:** `docs/Features/` do checklist, se a regra de avanço estiver descrita lá. Confirmar com o `arquiteto`.

## Decisões pendentes

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| 1 | Perguntas opcionais bloqueiam o avanço? | a) Sim, bloqueiam todas. b) Não bloqueiam as opcionais. | **b)** Opcionais não bloqueiam. Depende de confirmar no schema quais são opcionais. |
| 2 | Texto restrito bloqueia com texto vazio? | a) Sim. b) Não, só se for obrigatório. | **a)** Sim, se for obrigatório. Igual à regra atual de `isQuestionFilled`. |
| 3 | Existe botão "Pular"? | a) Não existe nesta melhoria. b) Acrescentar "Pular" no rápido. | **a)** Não acrescentar. Pular cria respostas vazias que o bloqueio quer evitar. |
| 4 | Regra de pré-preenchido sem revisão no rápido | a) Usar `isQuestionFilled` (igual ao guiado). b) Manter `isQuestionAnswered` (exige revisão). | **b)** Manter a revisão no rápido, para não liberar valor que o usuário não viu. Ajustar o guiado se for o caso. |
| 5 | Quando mostrar a mensagem no rápido | a) Só após tentar avançar, como no guiado. b) Sempre que estiver bloqueado. | **a)** Após a tentativa. Some quando a pergunta é respondida. |
| 6 | Como ligar o tooltip ao botão bloqueado | a) Atributo `title` nativo. b) Elemento `role="tooltip"` com `aria-describedby`. | **b)** Acessível por teclado e por leitor de tela. Manter `title` só como apoio visual, se o projeto já usar. |
| 7 | Botão bloqueado no guiado usa `disabled` ou `aria-disabled` | a) `disabled`. b) `aria-disabled`. | **b)** `aria-disabled`, para o tooltip e o alerta funcionarem. |
| 8 | Bloqueio nas setas do teclado no rápido | a) Bloquear. b) Manter avanço por seta. | **a)** Bloquear, para não contornar a regra. |

## Próximos passos

1. O `arquiteto` mapeia os componentes, confirma as regras de borda e entrega o plano.
2. O usuário aprova o plano e responde as decisões pendentes.
3. O `implementador` implementa, com testes Jest e i18n nos três idiomas.
4. O `auxiliar` roda a validação oficial.
5. O `qa` testa pela interface, com o roteiro em `docs/QA/roteiros/`.
6. O `revisor` revisa o diff antes do commit manual.

## Status

✅ concluído (15/12/2026).

**Decisões adotadas:** 1b (o schema não tem campo opcional, então todas as perguntas bloqueiam; sem campo novo), 2a, 3a (sem Pular), 4b (rápido mantém `isQuestionAnswered`; guiado mantém `isGroupFilled`), 5a (mensagem só após tentativa), 6b via `matTooltip` do Angular Material (gera `aria-describedby`), 7b `aria-disabled` (sem `disabled` nativo), 8a (setas bloqueadas).
