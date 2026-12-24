# Etapa final — Seção "Checklists" no painel e disponibilização das versões

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist` · **Onda:** `RC-W6`  
**Data:** 20/12/2026 · **Versão do documento:** 1.1 (cartões separados por edição, decisão do PO)  
**Pedido do PO (20/12/2026):** "Ferramentas" vira a seção de checklists do painel; cada edição (Mínima e Completa) é um **cartão separado**, mais intuitivo e menos poluído que um seletor dentro de um cartão só (na tela, "edição": `RC-D19`).  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) (`RC-D17` a `RC-D21`) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md#etapa-6--painel-checklists-e-disponibilização-rc-w6) · [PERGUNTAS_FALTANTES.md](./PERGUNTAS_FALTANTES.md)

Esta é a etapa que **coloca as versões na mão da pessoa**. Ela só começa quando as perguntas da Completa estiverem no catálogo (Etapa 5) e quando preenchimento, exportação e link já respeitarem a versão (Etapa 4).

---


> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

## 1. Antes e depois

**Hoje** (`/dashboard`, seção "Ferramentas"): um cartão "Checklist de Limites e Consentimento", inteiro clicável (`role="link"`), com o selo "Disponível", o progresso `51 / 51 (100%)` e os botões "Iniciar novo" e "Continuar Checklist".

**Depois:** um cartão por edição, lado a lado. Não há seletor; cada cartão tem os seus próprios botões.

```text
CHECKLISTS                                                          [🔊]
┌────────────────────────────────┐  ┌────────────────────────────────┐
│ [📋]            [🔊] [Em uso]  │  │ [📚]                     [🔊]  │
│ Checklist Mínimo               │  │ Checklist Completo             │
│ 51 perguntas essenciais        │  │ 186 perguntas, com práticas    │
│                                │  │ de nicho                       │
│ [⟲ 30 / 51 (59%)]              │  │                                │
│                                │  │ Suas respostas continuam ao    │
│                                │  │ passar para esta edição.       │
│ [Continuar →] [Iniciar novo]   │  │ [Continuar e migrar →]         │
└────────────────────────────────┘  └────────────────────────────────┘
```

No celular (até `600px`), os cartões ficam um embaixo do outro, e cada botão tem área de toque de pelo menos `44 × 44 px`.

## 2. Decisões desta etapa

| ID | Decisão |
|---|---|
| **RC-D17** | **"Ferramentas" passa a ser "Checklists".** Só mudam os textos (`dashboardSectionTitle` e `dashboardSubtitle`), nas 3 culturas. A seção continua sendo uma lista de cartões, pronta para os modelos futuros: cada modelo novo é mais um cartão. |
| **RC-D18** | **Um cartão por edição oferecida** (decisão do PO, 20/12/2026): Mínima e Completa. Quais cartões aparecem é configuração: `checklistVersions.offered` em `core/config/ui-behavior.json`, padrão `[0, 1]`. `UserCustom` (2) e `TemplateCustom` (3) não entram nessa lista; os checklists deles nascem do `EditorChecklist` e terão cartões próprios. O validador do config recusa esses valores em `offered`. |
| **RC-D19** | **Na tela, a palavra é "edição", nem "modo" nem "versão"** (decisão do PO, 20/12/2026). "Modo" já é o jeito de preencher (Rápido, Guiado, Clássico e Visão Completa), e "modo completo" se confundiria com "Visão Completa". "Versão" se confunde com a versão do app e do catálogo (`schemaVersion`). Os cartões se chamam "Checklist Mínimo" e "Checklist Completo" (en-US *Minimal/Complete checklist*; es-ES *Checklist Mínimo/Completo*). No código, o campo continua `versionType`: a troca é só de texto de tela e de nome de chave i18n. **Nota:** o modo "Visão Completa" passou a se chamar "Página Única", e "Visão completa" agora é o selo desse modo. |
| **RC-D20** | **O cartão deixa de ser todo clicável.** Hoje o `<article>` tem `role="link"` e abre o checklist no clique, mas tem botões dentro ("ouvir", "Iniciar novo"). Botão dentro de link é elemento interativo dentro de outro: problema de acessibilidade e de cliques acidentais. O `<article>` perde `role`, `tabindex` e os eventos; cada ação vira um `<button>` de verdade. |
| **RC-D21** | **Trocar de edição segue as regras de versão:** subir mantém as respostas; descer não é oferecido como troca (`RC-D07`). Para usar a Mínima depois da Completa, a pessoa inicia um novo preenchimento no cartão da Mínima. |

## 3. Comportamento dos cartões

A pessoa tem **um preenchimento em uso** por vez, como hoje. O cartão da edição dele mostra o selo "Em uso" e o progresso. O outro cartão mostra a ação possível:

| Situação | Cartão Mínimo | Cartão Completo |
|---|---|---|
| Sem respostas ainda | **[Começar]**: abre o checklist na Mínima | **[Começar]**: abre o checklist na Completa |
| Em uso: Mínima, com respostas | Selo "Em uso", progresso, **[Continuar]** e [Iniciar novo] | **[Continuar e migrar]** (decisão do PO, 22/12/2026: um botão só, no lugar do "Continuar" deste cartão): confirmação de subida (3.1) com o aviso de que não dá para voltar à Mínima; as respostas continuam. Depois, **[Iniciar novo na Completa]**: confirmação de que o progresso da Mínima será perdido (Q2) |
| Em uso: Completa | **[Iniciar novo na Mínima]**: confirmação de início (3.2); o preenchimento atual é substituído, como no "Iniciar novo" de hoje | Selo "Em uso", progresso, **[Continuar]** e [Iniciar novo] |
| On-line, vindo de outro aparelho | Igual, pela edição salva no servidor | Igual |
| Visitante (sem conta) | Igual ao logado, gravando só no aparelho | Igual |

"Começar" sem respostas apenas define a edição e abre o checklist: com nada respondido, não há o que perder. O selo de progresso sempre usa o total da edição em uso: `51 / 51 (100%)` na Mínima vira `51 / 186 (27%)` depois de subir para a Completa.

### 3.1 Confirmação de subida

Usa `UiFeedbackHostService.confirm(...)`, como o "Iniciar novo" já faz:

- **Título:** "Migrar para a edição Completa?"
- **Mensagem:** "Respostas mantidas: {{answered}}. Perguntas novas, ainda sem resposta: {{newCount}}. Depois não será possível voltar para a Mínima." (sem plural, para servir a qualquer número).
- **Botões:** "Sim, migrar para a Completa" / "Cancelar". Cancelar devolve o foco ao botão que abriu o diálogo.
- **Sucesso:** aviso "Edição Completa ativada. Suas respostas foram mantidas." (o próprio aviso é anunciado pelo leitor de tela), o selo "Em uso" passa para a Completa e o checklist é aberto (`/checklist`).
- **Erro** (falha no `PUT`): aviso "Não foi possível mudar a edição. Tente novamente." Nada muda nos cartões.

### 3.2 Iniciar novo

O fluxo de hoje continua (confirmação → `checklistSession.startNew()` → `/checklist`). O que muda:

- `startNew` recebe a edição do cartão clicado e a envia no `start-new` (`versionType`).
- No cartão de outra edição, o botão diz a edição ("Iniciar novo na Mínima") e a confirmação avisa que o preenchimento em uso será substituído.
- Mensagem de sucesso: "Novo preenchimento iniciado na edição {{edition}}. Escolha um modo para começar."

## 4. Acessibilidade

- Cada cartão é um `<article>` com `aria-labelledby` no título; as ações são `<button>`.
- O cartão em uso traz o selo "Em uso" como texto visível, não só cor.
- Botões com o mesmo texto em cartões diferentes ("Continuar", "Iniciar novo") ganham `aria-label` com a edição, por exemplo "Iniciar novo Checklist Mínimo".
- O botão de leitura em voz alta de cada cartão (`speechForFeatureCard`) lê título, número de perguntas, se está em uso e o progresso.
- Todo texto, `aria-label` e `title` vem de i18n (seção 6).

## 5. Arquivos

| Arquivo | Mudança |
|---|---|
| `features/dashboard/pages/dashboard-page/dashboard-page.component.{ts,html,scss}` | Textos da seção; um cartão por edição de `checklistVersions.offered`; ações por cartão; `onStartNewChecklist(edition)`; ação de subida |
| `features/dashboard/components/checklist-edition-card/` (novo, 4+1) | Cartão burro de uma edição: `input()` com a edição, contagem de perguntas, se está em uso, progresso e ação disponível; `output()` com a ação pedida (`start`, `continue`, `startNew`, `upgrade`). `OnPush`, `templateUrl`, `styleUrl`, spec e `index.ts` |
| `core/services/checklist-session.service.ts` | `startNew(versionType)` e `upgradeVersion(versionType)` |
| `core/services/checklist-state.service.ts` | Contagem de perguntas por edição (`totalItemsCountFor(versionType)`, pelo catálogo da edição) para a descrição dos cartões |
| `core/config/ui-behavior.json` + `ui-behavior.schema.json` + `scripts/ui-behavior-config-updater.js` | Bloco `checklistVersions.offered` (padrão `[0, 1]`), aceitando só `Minimal` e `Complete` |
| `assets/i18n/pages/dashboard/{pt-BR,en-US,es-ES}.json` | Chaves da seção 6 |
| `core/telemetry` (uso existente) | Eventos `dashboard_checklist_edition_started` `{ edition }` e `dashboard_checklist_edition_upgraded` `{ from, to }`, só números. Nenhuma resposta ou contagem de respostas vai para a telemetria |

## 6. Textos (i18n)

Na tela a palavra é **"edição"** (`RC-D19`). As chaves usam `Edition` no nome, para não se confundirem com versão do app ou do catálogo. O valor gravado continua sendo o `versionType`.

As chaves usadas pelo `ChecklistSessionService` ficam em `common`.

Chaves alteradas (`pages/dashboard`):

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `dashboardSectionTitle` | Checklists | Checklists | Checklists |
| `dashboardSubtitle` | Escolha a edição do checklist e comece quando quiser. | Choose your checklist edition and start whenever you like. | Elige la edición del checklist y empieza cuando quieras. |
| `dashboardChecklistStartNewSuccess` | Novo preenchimento iniciado na edição {{edition}}. Escolha um modo para começar. | New checklist started in the {{edition}} edition. Choose a mode to begin. | Nuevo checklist iniciado en la edición {{edition}}. Elige un modo para empezar. |

Chaves novas (`pages/dashboard`):

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `dashboardChecklistEditionMinimalTitle` | Checklist Mínimo | Minimal checklist | Checklist Mínimo |
| `dashboardChecklistEditionCompleteTitle` | Checklist Completo | Complete checklist | Checklist Completo |
| `dashboardChecklistEditionMinimalHint` | {{count}} perguntas essenciais | {{count}} essential questions | {{count}} preguntas esenciales |
| `dashboardChecklistEditionCompleteHint` | {{count}} perguntas, com práticas de nicho | {{count}} questions, including niche practices | {{count}} preguntas, con prácticas de nicho |
| `dashboardChecklistEditionInUse` | Em uso | In use | En uso |
| `dashboardChecklistEditionStart` | Começar | Start | Empezar |
| `dashboardChecklistEditionContinue` | Continuar | Continue | Continuar |
| `dashboardChecklistEditionStartNewIn` | Iniciar novo na {{edition}} | Start new in {{edition}} | Empezar de cero en la {{edition}} |
| `dashboardChecklistEditionUpgradeCta` | Continuar e migrar | Switch and continue | Migrar y continuar |
| `dashboardChecklistEditionUpgradeHint` | Suas respostas são mantidas. Depois não dá para voltar à Mínima. | Your answers are kept. You can't go back to Minimal afterwards. | Tus respuestas se mantienen. Después no podrás volver a la Mínima. |
| `dashboardChecklistEditionMinimalRestartHint` | Para usar a Mínima, é preciso começar um novo preenchimento. | To use Minimal, you need to start a new checklist. | Para usar la Mínima, tienes que empezar un checklist nuevo. |
| `dashboardChecklistEditionLoadError` | Não foi possível carregar seu preenchimento. Recarregue a página. | We couldn't load your checklist. Reload the page. | No se pudo cargar tu checklist. Recarga la página. |
| `dashboardChecklistEditionProgressAria` | {{answered}} de {{total}} respondidas | {{answered}} of {{total}} answered | {{answered}} de {{total}} respondidas |
| `dashboardChecklistEditionActionAria` | {{action}}: {{title}} | {{action}}: {{title}} | {{action}}: {{title}} |

Chaves em `common`:

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `checklistEditionMinimal` (rótulo de prévia e exportação) | Edição Mínima | Minimal Edition | Edición Mínima |
| `checklistEditionComplete` (rótulo de prévia e exportação) | Edição Completa | Complete Edition | Edición Completa |
| `checklistEditionShortMinimal` (dentro de frases) | Mínima | Minimal | Mínima |
| `checklistEditionShortComplete` (dentro de frases) | Completa | Complete | Completa |
| `checklistStartNewSyncError` | Não foi possível sincronizar com sua conta. Recarregue a página antes de iniciar um novo preenchimento. | We couldn't sync with your account. Reload the page before starting a new checklist. | No se pudo sincronizar con tu cuenta. Recarga la página antes de empezar un checklist nuevo. |
| `checklistUpgradeConfirmTitle` | Migrar para a edição {{edition}}? | Switch to the {{edition}} edition? | ¿Pasar a la edición {{edition}}? |
| `checklistUpgradeConfirmMessage` | Respostas mantidas: {{answered}}. Perguntas novas, ainda sem resposta: {{newCount}}. Depois não será possível voltar para a Mínima. | Answers kept: {{answered}}. New unanswered questions: {{newCount}}. You won't be able to go back to the Minimal edition. | Respuestas que se mantienen: {{answered}}. Preguntas nuevas sin responder: {{newCount}}. Después no podrás volver a la Mínima. |
| `checklistUpgradeConfirm` | Sim, migrar para a {{edition}} | Yes, switch to {{edition}} | Sí, pasar a la {{edition}} |
| `checklistUpgradeSuccess` | Edição {{edition}} ativada. Suas respostas foram mantidas. | {{edition}} edition enabled. Your answers were kept. | Edición {{edition}} activada. Tus respuestas se han mantenido. |
| `checklistUpgradeError` | Não foi possível mudar a edição. Tente novamente. | We couldn't change the edition. Please try again. | No se pudo cambiar la edición. Inténtalo de nuevo. |
| `checklistEditionStartNewConfirmMessage` | Uma mensagem só ao trocar de edição: apaga o atual, começa na edição {{edition}}, avisa do link e do backup. | idem | idem |

"Iniciar novo" reaproveita `dashboardChecklistCtaStartNew`. `{{count}}` e `{{newCount}}` vêm do catálogo carregado (nunca fixos no texto). `{{edition}}` recebe o nome traduzido da edição. Os cartões e textos de `UserCustom` e `TemplateCustom` ficam para o `EditorChecklist`.

**Comportamento dos botões:** o principal vem primeiro; só o "Continuar" do cartão em uso é preenchido. Com qualquer conteúdo que não seja só pré-preenchimento do perfil (resposta parcial, completa ou texto), a edição atual mostra "Continuar" e iniciar novo pede confirmação. Na outra edição o botão diz sempre "Iniciar novo na …". Com a sincronização em erro, iniciar novo é recusado.

## 7. Testes

| Arquivo | Cenários |
|---|---|
| `checklist-edition-card.component.spec.ts` | Título, contagem e selo "Em uso" por edição; `Minimal` (0) tratada como valor (Regra do 0); cada estado mostra só a ação certa (Começar, Continuar + Iniciar novo, Passar para a Completa, Iniciar novo na Mínima); emite a ação pedida; `aria-label` com a edição e textos vindos de i18n |
| `dashboard-page.component.spec.ts` | Título "Checklists"; um cartão por edição de `offered`; cartão sem `role="link"`; ações são `<button>`; subida com confirmação aceita e recusada; erro no `PUT` não muda os cartões; selo `51 / 186 (27%)` após subir; "Iniciar novo na Mínima" confirma e envia `versionType: 0`; leitura em voz alta inclui edição e progresso |
| `checklist-session.service.spec.ts` | `startNew(versionType)` e `upgradeVersion` (local e nuvem), recusando descida |
| `ui-behavior` (spec do config) | `offered` padrão `[0, 1]`; `UserCustom`, `TemplateCustom` ou valor fora do enum são rejeitados no build |
| E2E (`qa`) | Visitante: começa pelo cartão Completo, responde, exporta PDF com 186 perguntas. Logado: checklist Mínimo concluído, passa para a Completa, progresso 51/191, link compartilhado mostra a Completa. Celular 360 px e iPhone (PWA) |

## 8. Critério de aceite

- O painel mostra a seção "Checklists" com um cartão Mínimo e um Completo, nas 3 culturas.
- Quem já tinha checklist continua na Mínima, com o selo "Em uso", as mesmas respostas e o mesmo progresso, até escolher passar para a Completa.
- Passar para a Completa mantém todas as respostas e mostra as 135 perguntas novas sem resposta em todos os modos, na exportação e no link.
- Nenhuma tela oferece descer de edição sem iniciar novo.
- `check:i18n`, `test:ci`, `build:prod` e os testes do backend verdes; `ux` (se o PO aprovar) e `qa` aprovados.

---

## Ajuste pós-entrega 23/12/2026

Pedidos do PO feitos depois da entrega. **Substituem** o desenho das seções 1, 3, 4, 5 e 6 onde houver conflito.

### Painel e escolha

- O painel volta a ter a seção **Ferramentas**, com um só cartão **Checklist**: "Escolher edição" (vai a `/checklist`) e "Começar/Continuar no Preenchimento Rápido" (sem escolha: Edição Mínima; em andamento: a edição em uso, sem sobrescrever). Não há rota `/checklists`; o `checklist-edition-card` foi removido.
- Em `/checklist`, o **passo 1** escolhe a edição em cartões alternáveis (`aria-pressed` em `role="group"`); clicar no marcado desmarca. A edição em uso vem marcada. O **passo 2** só mostra o conteúdo com uma edição marcada; sem ela, mostra a dica (anunciada por `aria-live`).

### Passo 2

| Situação | Abertura | Ações |
| -------- | -------- | ----- |
| Nada iniciado | Apresentação da edição e sugestão de modo | Começar no Modo Clássico (celular: Preenchimento Rápido) |
| Mesma edição em uso | Sugestão de modo | Continuar no último modo usado, e Iniciar novo |
| Mínima em uso, Completa marcada | Aviso de migração (só de ida) e sugestão de modo | Migrar e continuar no último modo, ou Iniciar novo na Completa |
| Completa em uso, Mínima marcada | Aviso no cartão | Começar, com confirmação de perda |

O último modo é o `viewMode`, salvo no rascunho local, nas preferências de navegação e, com conta, na cópia on-line (vale o mais recente). Sem esse registro, vale a sugestão do aparelho: Clássico, ou Preenchimento Rápido no celular. Celular é largura menor que 768 px.

### Aparência e navegação

- Cartão marcado: **só o contorno verde** e o ícone de check; o hover preenche de verde suave. "Em uso" é apenas o selo azul; progresso é amarelo (em andamento) ou verde (100%), com ícone e texto.
- Círculos dos passos: neutros por padrão; o 1 fica verde com ✓ quando há seleção; o 2 só fica verde com seleção **e** preenchimento iniciado.
- **A exportação mudou junto:** cartões de estilo com o mesmo contorno e hover; botões de backup, restauração, compartilhamento e sincronização de perfil com contorno verde, preenchidos no hover.
- Tokens por tema: `--kcm-success`, `--kcm-success-soft`, `--kcm-success-border`, `--kcm-on-success`, `--kcm-status-*` e `--kcm-cta-*`.
- Botões em pílula, pequenos e sem fundo cinza. O cartão do painel sobe de leve no hover (só com ponteiro; sem movimento com redução de animações).
- A landing ganhou "Ir para o painel" no hero e no CTA final.
- Navegação nova abre no topo (voltar restaura a posição), o foco vai ao conteúdo principal e há o botão flutuante **Voltar ao topo** após 400 px.

### Textos

Revisados nas três culturas: "Edição Mínima/Completa", "Tudo respondido", "perguntas" no lugar de "questões" (também no preenchimento e na exportação).

### Revisão de UX e ordem das perguntas (mesmo dia)

- O botão rápido do painel, com preenchimento em andamento, **continua no modo que a pessoa usava** (mesma regra da tela de início); sem preenchimento, segue "Começar no Preenchimento Rápido". A legenda do cartão acompanha.
- O cartão do painel **aumenta** no hover (`scale(1.02)`), com a borda na cor do tema; o selo de 100% fica só com contorno.
- Passo 2: a ação principal tem contorno de 2px na cor do tema e "Iniciar novo" usa o contorno forte; na migração, o carrossel diz "Migrar e continuar neste modo".
- Tela de início: título "Seu checklist", subtítulo "Escolha a edição e depois como preencher." e selo "Bom no celular" no Preenchimento Rápido.
- "Visão Completa" passa a **"Página Única"** nos textos.
- "Voltar ao topo" fica oculto abaixo de 768 px em todos os modos de preenchimento.
- Perguntas de cada grupo em ordem alfabética: ver [OrdenacaoAlfabeticaPerguntas](../../OrdenacaoAlfabeticaPerguntas/README.md).

### Opções em cartões, desmarcar e modo na conta (mesmo dia)

- **Escolha única e múltipla** (Clássico, Página Única, Guiado e painel do perfil) viram cartões clicáveis por inteiro (área de toque de 44 px, foco visível). A decisão é pela largura do controle (container query): o rótulo sobe quando falta espaço; a partir de 30rem há 2 colunas (3 opções sem "Outro": 3 colunas, só na escolha única). Na múltipla, "Outro" e o campo ocupam a linha inteira. Preenchimento Rápido e exportação não mudaram.
- **Seleção em verde** (`--kcm-success`, contorno e marcador sobre fundo neutro), como nos cartões de edição e de exportação.
- **Desmarcar:** clicar de novo (ou Espaço) na opção marcada da escolha única limpa a resposta.
- **Teclas numéricas no Preenchimento Rápido:** o número da resposta já marcada (escala ou escolha única) desmarca e não avança. O clique no botão da escala não mudou: marca e avança.
- **Link compartilhado:** um salvamento que deixa o checklist sem respostas revoga o link ativo; o checklist vazio continua na conta.
- **Preenchimento Rápido:** a dica de atalhos segue o tipo da pergunta; no grupo de escolha única há um só ponto de Tab e as setas, Home e End movem o foco sem marcar (Espaço ou Enter marcam ou desmarcam). Com o foco fora das opções, as setas continuam trocando de pergunta.
- **Modo na conta:** ver [ARCHITECTURE](../../../ARCHITECTURE.md), seção 5.7.
- Selo do cartão "Página Única": "Visão completa".
