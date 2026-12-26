# Preenchimento Rápido: "Dar" e "Receber" na mesma tela

Pedido e protótipo aprovados pelo PO em `2026-12-24`. Protótipo interativo: [prototipo.html](./prototipo.html) (proposta A; os ícones dependem do `npm install` do frontend).

## Problema

No Preenchimento Rápido, cada pergunta de escala com dois papéis gera **dois passos** com o mesmo título e a mesma descrição. Só um selo pequeno mostra que mudou de "Dar" para "Receber", e a pessoa pensa que continua na mesma pergunta. Na Completa, 158 das 166 perguntas de escala têm dois papéis: são 344 passos para 186 perguntas.

## Decisões do PO

- A pergunta aparece **uma vez só**, com os dois papéis na mesma tela. O contador passa a ser um por pergunta (Completa: 186).
- **Teclas:** o primeiro papel usa números (`1` a `6`); o segundo usa a fileira de letras logo abaixo (`Q W E R T Y`).
- Dá para responder **tudo pelo teclado, sem clicar**, e tudo também funciona com clique ou toque.
- Botão "Usar a mesma resposta nos dois", com a tecla `=`. (Desligados desde 2026-12-26 por `quickFill.sameAnswerEnabled` em `ui-behavior.json`.)
- Cada papel tem título grande, ícone e uma frase curta que explica o lado.
- Precisa funcionar bem no celular e no tablet, com o layout de toque.

## Comportamento

### Teclas (perguntas com dois papéis)

| Tecla | Ação |
| --- | --- |
| `1` a `6` (também no teclado numérico) | Responde o primeiro papel: Dar, Em Mim, Dominante |
| `Q W E R T Y` | Responde o segundo papel: Receber, Em Parceiro(a/e), Submisso(a/e) |
| A mesma tecla de novo | Desmarca aquele papel, sem avançar |
| `=` | Copia a resposta para o outro papel e avança. Com os dois respondidos, vale a do primeiro. Sem resposta, não faz nada. Desligada desde 2026-12-26 (`quickFill.sameAnswerEnabled`) |
| `0` | Limpa os dois papéis |
| Setas | Pergunta anterior e próxima, como hoje |

- Os papéis podem ser respondidos em qualquer ordem.
- As letras seguem a ordem da escala do item: a tecla vale pela posição, como os números.
- Nas perguntas com um papel só, de escolha única, de múltipla escolha e de texto, nada muda: números, `0` e setas. Letra significa sempre o segundo papel.
- Atalhos não valem dentro de campos de texto nem com `Ctrl`, `Alt` ou `Meta`.
- **Tecla mantida pressionada é ignorada** (`event.repeat`), para não responder as perguntas seguintes nem alternar a marcação. Vale também para `Enter` e `Espaço` mantidos nas escalas, em "Usar a mesma resposta nos dois", em "Limpar" e nas opções e recusas de escolha única e de múltipla escolha.
- Atalhos não valem quando a tecla vem de um menu, lista ou diálogo fora do assistente, nem do botão de um menu aberto (nos menus do cabeçalho o foco fica nele). Se o foco se perder com um deles aberto e visível, também não valem. O painel de acessibilidade é um diálogo não modal (`role="dialog"`; o botão tem `aria-haspopup="dialog"` e `aria-expanded`), e o menu de navegação do celular segue a mesma regra.
- Teclado numérico com `NumLock` desligado navega; não responde nem limpa (a tecla do `0` vira `Insert`, que não é atalho).
- Teclados com outra ordem (AZERTY, por exemplo): vale a letra mostrada, não a posição física.

### Avanço

- Avança sozinho quando os **dois** papéis têm resposta, **sem espera**. O protótipo tem uma pausa de 0,65 s, que ficou de fora: digitando rápido, a tecla seguinte cairia na pergunta anterior e poderia desmarcá-la.
- "Próximo" continua bloqueado até os dois papéis terem resposta, como hoje. O aviso diz qual lado falta.
- Limpar, desmarcar ou responder só um papel não avança.
- Clicar na escala já marcada não desmarca neste modo (decisão anterior do PO); só a tecla repetida e o "Limpar".
- A regra de conclusão e de progresso **não muda**: `isQuestionAnswered` continua aceitando um papel respondido. Só o passo do Preenchimento Rápido exige os dois.
- Ao abrir, retoma a primeira pergunta com algum papel sem resposta, salvo se o checklist já estiver completo.

### Lado em destaque

É o primeiro papel sem resposta; com os dois respondidos, o primeiro. Um toque ou o foco no outro lado muda o destaque. Ele serve de guia visual e define qual lado fica aberto no celular; **não** muda o efeito das teclas.

### Foco, rolagem e bloco do topo

- Escolher "Preenchimento Rápido" no seletor de visualização com **clique ou toque** leva o foco ao cartão da pergunta (`tabindex="-1"`, contorno só para teclado), para as setas trocarem de pergunta. Se o título estiver fora da área visível, a página rola até ele. Pelo **teclado**, o foco fica no seletor e as setas continuam trocando de modo.
- A partir de 1024px, no Preenchimento Rápido o bloco do topo (visualização, progresso e legenda) **não é fixo**: rola com a página, e só o cabeçalho do app continua fixo. Nos outros modos e no painel de revisão, nada muda.
- Ao trocar de pergunta, se o topo do cartão estiver acima da área visível ou atrás do cabeçalho, a página rola só o necessário para mostrá-lo (sem animação com "reduzir animações" do sistema ou do app). Se já estiver visível, não rola; também não rola na abertura, ao marcar ou desmarcar, nem na tela de conclusão.

## Layout

A largura vale pelo contêiner do assistente (container query), que também existe como diálogo.

| Largura do contêiner | Papéis | Detalhes |
| --- | --- | --- |
| até 599px (celular em pé) | Um aberto por vez | O outro vira uma linha com a resposta e o botão "Alterar" ou "Responder" |
| 600 a 859px (celular deitado, tablet) | Lado a lado | Cabeçalho e espaços reduzidos |
| 860px ou mais | Lado a lado | Tamanho completo |

- As escalas de cada papel ficam em **2 colunas em todas as larguras**, como no protótipo, também no papel único.
- Contêiner abaixo de 300px (tela de 320px): espaços e letra menores. Com teclado ou mouse e menos de 600px, o nome da escala desce para baixo da tecla quando não cabe ao lado.
- Alvos de toque de 44px ou mais e nenhuma rolagem horizontal a partir de 320px.
- Em aparelhos só de toque, o "Próximo" bloqueado não mostra o tooltip (cobria as opções). O nome continua, a descrição fica em texto só para leitor de tela, e o estado "Falta responder" e o aviso após a tentativa continuam.
- Em aparelhos só de toque (`hover: none` e `pointer: coarse`), as teclas e a dica de atalhos não aparecem.
- Celular deitado e baixo: a descrição da pergunta e o ícone do papel somem para caber mais.
- Cores pelos tokens de tema. O estado nunca depende só de cor: há texto ("Respondido", "Falta responder") e ícone.
- A cor da escala marcada continua a da própria escala.

## Acessibilidade

- Cada papel é um `role="group"` com nome formado pela pergunta e pelo papel. Cada escala é um `<button>` com `aria-pressed` e `aria-keyshortcuts`.
- No celular, o botão do lado recolhido usa `aria-expanded` e `aria-controls`. Se o foco estava no lado que recolheu, passa para o lado que abriu; nunca fica num elemento escondido.
- A troca de pergunta e o lado que falta são anunciados por `aria-live="polite"`, sem repetir a pergunta a cada resposta.
- A leitura em voz alta diz a pergunta uma vez e, para cada papel, o nome e a resposta.
- O anúncio da resposta (leitura assistida ou legenda) diz o papel. No Preenchimento Rápido: "Dar: Favorito" (os dois, quando a resposta vale para os dois; "Falta responder" ao desmarcar). Nos outros modos, a pergunta vem antes do papel.
- Movimento só com transições curtas, respeitando `prefers-reduced-motion`.

## Textos

Frases aprovadas em pt-BR; en-US e es-ES seguem o mesmo sentido.

| Papel | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| Dar | Eu faço na outra pessoa | I do it to the other person | Yo se lo hago a la otra persona |
| Receber | A outra pessoa faz em mim | The other person does it to me | La otra persona me lo hace a mí |
| Em Mim | Eu uso | I wear or use it | Yo lo uso |
| Em Parceiro(a/e) | A outra pessoa usa | The other person wears or uses it | La otra persona lo usa |
| Dominante | Eu conduzo a cena | I lead the scene | Yo guío la escena |
| Submisso(a/e) | Eu sou conduzido(a) | I am led | Me dejo guiar |

| Uso | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| Papel único | Sua resposta | Your answer | Tu respuesta |
| Estado | Respondido / Falta responder | Answered / Not answered yet | Respondido / Falta responder |
| Celular | Alterar / Responder | Change / Answer | Cambiar / Responder |
| Botão | Usar a mesma resposta nos dois | Use the same answer for both | Usar la misma respuesta en ambos |
| Aviso | Falta responder: {role}. | Still to answer: {role}. | Falta responder: {role}. |
| Dica | Atalhos: 1–6 respondem "{primary}" e Q W E R T Y respondem "{secondary}", em qualquer ordem. = usa a mesma resposta nos dois, repetir a tecla desmarca, 0 limpa os dois e ↑/↓ trocam de pergunta. | Shortcuts: 1–6 answer "{primary}" and Q W E R T Y answer "{secondary}", in any order. = uses the same answer for both, pressing a key again clears it, 0 clears both and ↑/↓ change question. | Atajos: 1–6 responden "{primary}" y Q W E R T Y responden "{secondary}", en cualquier orden. = usa la misma respuesta en ambos, repetir la tecla la desmarca, 0 limpia ambos y ↑/↓ cambian de pregunta. |

Explicação do modo na tela inicial (`modePickerQuickFillHow`, `pages/checklist/start`), com os nomes reais do par `giving_receiving`:

- **pt-BR:** Use as teclas 1 a 6 para "Dar" e Q W E R T Y para "Receber", ou toque nas opções. Com a pergunta respondida, a tela avança sozinha. Pressione 0 para limpar ou ↑/↓ para navegar.
- **en-US:** Use keys 1 to 6 for "Giving" and Q W E R T Y for "Receiving", or tap the options. Once the question is answered, the screen moves on by itself. Press 0 to clear or ↑/↓ to navigate.
- **es-ES:** Usa las teclas 1 a 6 para "Dar" y Q W E R T Y para "Recibir", o toca las opciones. Cuando la pregunta está respondida, la pantalla avanza sola. Pulsa 0 para limpiar o ↑/↓ para navegar.

## Pendências

Nenhuma. Decisões do PO em 24/12/2026 (comparação em `prototipo-cores.html`): o verde `#388E3C` da escala e o verde global dos botões ficam como estão; a recusa marcada usa a cor do tema em todas as perguntas do Preenchimento Rápido.

## Implementação (só frontend)

Na entrega original, sem mudança no backend, no catálogo, no formato das respostas, nas exportações nem nos outros modos.

1. **Passos** (`quick-fill-wizard-modal.component.ts`): `steps()` gera um passo por pergunta. `QuickFillStep` troca `roleField`/`roleLabel` por uma lista `roles` (um ou dois papéis, com campo, rótulo, frase e ícone). A `key` passa a ser o `item.id`.
2. **Respostas:** o patch leva só o papel alterado; `=` e `0` levam os dois num único patch. Como `answers()` só atualiza depois da emissão, o avanço considera a resposta atual somada ao patch.
3. **Teclado:** um helper puro em `core/utils` converte a tecla em papel e posição. O tratamento global continua no assistente.
4. **Componente novo 4+1** `quick-fill-scale-panels` (apresentação, `OnPush`): recebe um único modelo com os papéis já traduzidos e emite escolha, limpeza, repetição e lado ativo. O assistente já tem quase 1.200 linhas e não deve crescer.
5. **i18n:** textos acima nas três culturas. As frases ficam junto dos pares de papéis, em `common`; os textos do assistente, em `pages/checklist/fill`.
6. **Documentos vivos:** `README.md`, `ARCHITECTURE.md`, `CHANGELOG.md` e o baseline.

## Ajuste junto desta entrega: restaurar backup só no início

Pedido do PO em `2026-12-24`. Em `/checklist/export`, sai o botão "Restaurar backup (JSON)"; fica só "Baixar backup (JSON)". A restauração continua em `/checklist` ("Já tem um backup do seu preenchimento?"), sem mudança.

| Chave (`pages/export`) | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| `exportStep3Title` | 3. Backup | 3. Backup | 3. Copia de seguridad |
| `exportStep3Hint` | Baixe suas respostas em um arquivo de backup (JSON) para guardar uma cópia. Para voltar a ela depois, restaure o arquivo na tela inicial do checklist. | Download your answers as a backup file (JSON) to keep a copy. To go back to it later, restore the file on the checklist start screen. | Descarga tus respuestas en un archivo de copia de seguridad (JSON) para guardar una copia. Para volver a ella más tarde, restaura el archivo en la pantalla inicial del checklist. |

- `ExportBackupRestoreComponent` passa a se chamar `ExportBackupComponent` (`export-backup`), sem campo de arquivo nem saída de importação.
- `ExportPageComponent` perde `onImportJsonFile`, a injeção do `DraftImportWorkerService` e a fala do botão na leitura em voz alta.
- As chaves `importJson`, `importSuccess` e `importError*` **ficam**: a tela de início as usa. `importLoadingTitle` só sai se nenhum código a usar.
- Testes de importação da tela de exportação saem; antes, conferir que a tela de início cobre os mesmos casos (sucesso, JSON inválido, versão incompatível, mudança de edição) e completar o que faltar.

## Correções do QA junto desta entrega

- **PDF Clássico repete a resposta com "Outro" preenchido**, na escolha única e na múltipla. Causa provável: `formatNonScaleTextValue` (`core/workers/pdf-classic-layout.builder.ts`) junta de novo as opções já listadas. A resposta deve sair uma vez; o layout não muda (`R-GOV-CLASSIC-LAYOUT`).
- **Zoom no iPhone:** campos de texto do preenchimento com pelo menos 16px em aparelhos de toque.
- **Alvo de toque:** recusas em caixa de marcar com 44px (hoje 42px).

## Atualização: ordem dos grupos por tipo de resposta

Pedido do PO em `2026-12-24`. No Preenchimento Rápido e no Guiado, "Atração física e fantasia" (escolha) aparecia entre "Atos sexuais" e "Bondage e Contenção" (escala), porque a ordem vinha só do `orderLanguage`. Quem respondia mudava de tipo de resposta no meio do caminho.

Cada grupo do catálogo passa a declarar o **grupo de ordenação**, no campo `orderGroup`:

| Valor | `ChecklistOrderGroupType` | Grupos |
| --- | --- | --- |
| 0 | `MultipleChoice` (escolha única, múltipla e texto) | Segurança, Saúde e Aftercare; Materiais e instrumentos preferidos; Atração física e fantasia (só na Completa) |
| 1 | `ScaleChoice` (escala) | Todos os demais |

- **Ordem dos grupos:** `orderGroup`, depois `orderLanguage` do idioma, depois `order`. No `UserCustom`, `orderGroup` e depois `order`.
- **Ordem das perguntas dentro do grupo:** não muda. Alfabética na Mínima e na Completa, numérica nos personalizados e modelos.
- **Onde vale:** nos quatro modos, na prévia, no link compartilhado e em todas as exportações, pela mesma função (`sortGroupsForLanguage`).
- **Edições:** Mínima (2 grupos de escolha e 7 de escala) e Completa (3 e 11). Na Mínima, a ordem visível não muda.
- **Catálogo sem o campo:** o frontend deduz pelas perguntas (com alguma escala é 1); o backend carrega com o valor nulo.
- **Script do catálogo:** `npm.cmd run catalog:uids` preenche o campo que faltar e recusa valor que não combine com as perguntas.
- **Editor de checklist (futuro):** todo grupo salvo precisa do `orderGroup`; arrastar um grupo só muda a posição dentro do mesmo valor. Regras nos [planos do editor](../peding/EditorChecklist/PLANO_IMPLEMENTACAO_FRONTEND.md).
- **Sem impacto nas respostas:** UIDs, `schemaVersion` (`3.1`) e formato das respostas são os mesmos; não há migration.

## Atualização: ícones dos papéis

Pedido do PO em `2026-12-24`, a partir de quadros de referência. Os ícones dos dois lados passam a ser desenhos próprios, em SVG com três tons, a partir das referências (o protótipo mostra os antigos):

| Papel | Desenho | Antes |
| --- | --- | --- |
| Dar | Pessoa em pé com o braço estendido | Mão com coração |
| Receber | Pessoa em pé com as mãos abertas | Pessoa com raios |
| Dominante | Chicote | Coroa |
| Submisso(a/e) | Coleira com elo | Corrente |

- Componente `role-icon` (4+1, `OnPush`): um `name` por papel. Cada desenho é um arquivo em `role-icon/icons/`, aplicado como máscara CSS. Os ícones próprios de perguntas (`shield`, `camera` etc.) usam a fonte de ícones.
- "Em Mim" (também o papel único) é uma pessoa de braços abertos; "Em Parceiro(a/e)", duas figuras iguais num anel. **Figuras de pessoas são sempre neutras:** sem roupa, cabelo ou corpo que indique gênero, e iguais entre si.
- **Dar e Receber não indicam submissão:** quem recebe uma prática não é necessariamente submisso(a/e). Por isso o par padrão são pessoas em pé, em pose neutra. `guiding-touch` (mão que toca) e `open-hands` (mãos abertas com seta) são a alternativa sem pessoas; `standing-give` e `standing-receive`, a versão anterior do par em pé; `give-symbol`, a pessoa estendendo o símbolo do BDSM, que era o "Dar" até o PO pedir a retirada do símbolo. Todos continuam no catálogo. As variantes `flogger` (mão com chicote de tiras) e `kneeling` (figura ajoelhada) ficam para perguntas de dominação e submissão; `kneeling-open` (ajoelhada de peito aberto) está disponível, sem uso.
- São decorativos (`aria-hidden`): o nome do papel e a frase continuam em texto. A cor vem do tema.
- Sem quadro colorido atrás: fundo transparente e desenho na cor de destaque do tema, nos dois lados; a borda é que indica o lado ativo. Área de 40px, e 48px no tamanho completo.
- **Quem escolhe o ícone é o catálogo**, por grupo, no campo `icons`:

```json
"icons": { "primary": "give", "secondary": "receive" }
```

| Grupo | `icons` |
| --- | --- |
| Escala com dois papéis | `primary` e `secondary`, um por papel |
| Escala com um papel (Grupo, exibição e voyeurismo) | só `primary` |
| Escolha e texto | `null`; com `primary` (no grupo ou na pergunta), o ícone aparece ao lado do título da pergunta |

- **Ícone próprio da pergunta:** o mesmo campo `icons`, opcional, dentro da pergunta. Vale o dela; o papel que ela não definir usa o do grupo, que é o padrão. Pergunta sem dois papéis não herda de grupo com dois ícones. Sem ícone próprio, o campo é omitido, nunca `null`. Só escala de dois papéis usa `secondary`.
- **Para mudar um ícone:** edite o JSON e rode `npm.cmd run catalog:uids`; não é preciso alterar testes. Pergunta ou grupo que existe na Mínima e na Completa muda nos dois arquivos, porque a Mínima tem de ser idêntica dentro da Completa.

```json
{ "id": "item_safeword_system", "icons": { "primary": "shield" } }
```

| Pergunta | Ícone | Edição |
| --- | --- | --- |
| `item_safeword_system` | `shield` | Mínima e Completa |
| `item_aftercare_preferences` | `care` | Mínima e Completa |
| `item_medical_allergies` | `medical` | Mínima e Completa |
| `item_psychological_triggers` | `mind` | Mínima e Completa |
| `item_bondage_materials` | `link` | Mínima e Completa |
| `item_impact_tools` | `tools` | Mínima e Completa |
| `item_collar_leash` | `leash` e `collar-leash` | Mínima e Completa |
| `item_ds_dynamic`, `item_consensual_discipline` | `flogger` e `kneeling` | Mínima e Completa |
| `item_slave_training` | `flogger` e `kneeling` | Completa |
| `item_photos_videos` | `camera` | Completa |
| `item_bondage_duration` | `timer` | Completa |
| `item_voyeurism` | `eye` | Completa |

- Nomes aceitos: os do catálogo de ícones por tema ([lista completa](../../Features/peding/EditorChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md)). Para criar outro: nome em um tema de `CHECKLIST_ICON_CATALOG` e no script do catálogo e, no componente `role-icon`, um glifo em `FONT_ICONS` ou um arquivo em `role-icon/icons/` com regra no SCSS.
- `npm.cmd run catalog:uids` preenche o campo que faltar e recusa nome desconhecido.

## Testes

- **Ordem dos grupos:** escolha antes de escala nas duas edições e nos três idiomas; as quatro edições no ordenador; campo ausente ou inválido; paridade do enum e dos catálogos entre frontend e backend.

- **Passos:** um por pergunta; 51 na Mínima e 186 na Completa; pergunta de papel único com um lado.
- **Teclas:** cada número e cada letra, maiúscula e minúscula, nas duas ordens; repetir desmarca; `=` com nenhum, um e dois lados respondidos; `0` limpa os dois num patch; `event.repeat`, `Ctrl` e campo de texto ignorados; letra sem efeito em papel único, escolha e texto.
- **Zero é resposta:** "Não se aplica" (`0`) conta como respondido em cada papel.
- **Avanço:** só com os dois; último passo abre a conclusão; bloqueio e aviso com o nome do lado que falta; retomada numa pergunta com um lado só.
- **Troca de idioma:** continua na mesma pergunta.
- **Componente novo:** nomes acessíveis, `aria-pressed`, `aria-expanded`, lado recolhido e foco.
- **QA:** teclado, clique e toque; 320, 360, 412, 740x360, 820 e 1280; todos os temas; três idiomas; axe; Chromium e WebKit com iPhone simulado; login, recarregar e `PUT` com os dois papéis.

## Progresso

| Bloco | Conteúdo | Situação |
| --- | --- | --- |
| 1 | Protótipo aprovado pelo PO | ✅ |
| 2 | Especificação | ✅ |
| 3 | Passos, respostas e teclado | ✅ |
| 4 | Componente dos dois papéis e layout responsivo | ✅ |
| 5 | Textos nas três culturas | ✅ |
| 6 | Testes unitários e documentos vivos | ✅ |
| 7 | Restaurar backup só na tela de início | ✅ |
| 8 | Correções do QA: PDF Clássico, zoom no iPhone e alvo de toque | ✅ |
| 9 | Validação oficial | ✅ |
| 10 | QA no navegador e no iPhone simulado | ✅ |
| 11 | Revisão | ✅ |
| 12 | Correções da revisão | ✅ |
| 13 | Correções do QA no navegador | ✅ |
| 14 | Recusa marcada com a cor do tema nas perguntas de texto | ✅ |
| 15 | Ordem dos grupos por tipo de resposta (`orderGroup`) | ✅ |
| 16 | Ícones de Dar, Receber, Dominante e Submisso(a/e) | ✅ |
