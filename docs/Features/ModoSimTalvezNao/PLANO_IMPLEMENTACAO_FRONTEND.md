# Plano de implementação: Frontend da Edição Simplificada

> Angular 22 (signals, `OnPush`, padrão 4+1) · Jest 30 · 27/12/2026 · Regras (`RN-*`) no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md).
> Caminhos relativos a `frontend/src/app/`, salvo indicação.
> Os trechos de código mostram o desenho esperado e ainda não foram compilados.

## 1. Ordem

`F1 → F2 → F3 → F4 → F5 → F6 → F7 → F8`. C1 (perguntas novas) é independente de F1 a F8, mas depende de B5 para não derrubar links.

Nenhum modo de preenchimento, tela ou rota nova. Mínima e Completa não podem mudar de aparência nem de comportamento.

## 2. F1: Edição 4 e regra de troca

**Arquivos:** `core/models/enums/checklist-version-type.ts`, `core/utils/checklist-version.helper.ts`, `core/utils/question-order.helpers.ts`.

- Enum: `Simplified = 4`; incluir em `isChecklistVersionType`.
- `CHECKLIST_CATALOG_BY_VERSION[Simplified]` aponta para `COMPLETE_CATALOG_PATH`; incluir em `FILLABLE_CHECKLIST_VERSIONS` e em `ALPHABETICAL_VERSIONS`.
- `editionNameKey` vira um mapa. Hoje é binário e chamaria a Simplificada de "Mínima".
- Regra única de troca, espelho de `ChecklistVersionTransitions` do backend:

```ts
/** Trocas que mantêm as respostas. O número da edição não indica ordem (4 não é "maior" que 1). */
export function isEditionUpgrade(from: ChecklistVersionType, to: ChecklistVersionType): boolean {
  return (
    to === ChecklistVersionType.Complete &&
    (from === ChecklistVersionType.Minimal || from === ChecklistVersionType.Simplified)
  );
}
```

**Testes:** `checklist-version-type.spec.ts`, `enum-parity.spec.ts`, `checklist-version.helper.spec.ts` (nove combinações de 0, 1 e 4) e `question-order.helpers`.

## 3. F2: Projeção do catálogo

**Arquivos:** `core/utils/simplified-catalog.helper.ts` (novo), `core/services/checklist-catalog.service.ts`.

```ts
/** Níveis da Simplificada. O 0 fica no schema porque é o valor gravado por "Pular". */
const SIMPLIFIED_LEVELS: ReadonlySet<ChecklistScaleLevelType> = new Set([
  ChecklistScaleLevelType.NotApplicable,
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
]);

export function projectSimplifiedCatalog(complete: ChecklistSchema): ChecklistSchema {
  return {
    ...complete,
    versionType: ChecklistVersionType.Simplified,
    scales: complete.scales.filter((scale) => SIMPLIFIED_LEVELS.has(getScaleAnswerValue(scale))),
    groups: complete.groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.type === ChecklistQuestionType.ScaleMatrix),
      }))
      .filter((group) => group.items.length > 0),
  };
}
```

- Aplicar em `load`, depois de `normalizeChecklistCatalog` e antes de guardar no cache, quando `request.versionType === Simplified`. O cache por edição já separa as entradas.
- **Não tirar o nível 0 do schema.** `collectValidScaleValues` lê `schema.scales`, e `normalizeResponse` (`checklist-state.service.ts`) descartaria a resposta de Pular.

**Testes:** com o catálogo real, comparar com os itens de escala da Completa sem fixar o total; grupos sem escala ausentes; quatro níveis; Completa inalterada; resposta 0 sobrevive a `normalizeResponse`; 2 e 5 descartados.

## 4. F3: Rótulos Não, Talvez e Sim

**Arquivos:** `core/services/i18n.service.ts`, `features/checklist/pages/checklist-page/checklist-page.component.ts`, `src/assets/i18n/common/*.json`.

- Bloco novo `scalesSimplified` no i18n comum, com as mesmas chaves legadas de `scales` (seção 10).
- `buildResolvedPreviewTexts` usa esse bloco quando `schema.versionType` é a Simplificada. Legenda, prévia, exportações e link herdam o texto.
- `getScaleLabel` recebe o **schema** como contexto, não um booleano solto. Atualizar as chamadas da página, usadas na leitura em voz alta.
- `buildEditionLabelField` reconhece a Simplificada.

**Testes:** rótulos nas três edições e nos três idiomas; Mínima e Completa sem mudança.

## 5. F4: Troca de edição, importação e sincronização

**Arquivos:** `core/services/checklist-edition-flow.service.ts`, `core/services/checklist-session.service.ts`, `core/services/checklist-cloud-autosave.service.ts`, `core/workers/draft-import.processor.ts`.

| Ponto | Mudança |
|---|---|
| `isUpgradeTo` | Usar `isEditionUpgrade`. |
| `upgradeVersion` | Aceitar 0→1 e 4→1. Guardar edição e schema de origem. |
| `revertToMinimal` | Virar `revertTo(sourceEdition, previousSchema)`. |
| `confirmUpgrade` | Mensagem com o nome da edição de origem. |
| `importDraft` | Seguir a tabela abaixo. |
| `restartAsMinimal` | Virar `restartAs(edition)`. |
| `adoptHigherRemoteEdition` (l. 637) | Trocar `>` por `isEditionUpgrade(local, remota)`. |
| `applyEqualContent` (l. 702) | Trocar `>` por `isEditionUpgrade(remota, rascunho)`. |

**Importação de JSON**

| Situação | Resultado |
|---|---|
| Mesma edição | Importa, como hoje. |
| Arquivo da Completa sobre 0 ou 4, com respostas | Pede confirmação e migra. |
| Outra combinação, com respostas | Recusa com aviso, sem enviar nada. |
| Edições diferentes, sem respostas | Começa um novo na edição do arquivo e importa. Para 0→1 e 4→1, segue o caminho atual de subida. |

**Aparelho e conta em edições diferentes.** Caso comum: a pessoa responde a Simplificada sem conta e depois entra em uma conta que tem a Mínima.

| Rascunho | Conta | Resultado |
|---|---|---|
| 0 ou 4 | 1 | Adota a edição da conta e compara respostas, como hoje em 0 e 1. |
| 1 | 0 ou 4 | O rascunho é uma migração pendente e continua valendo. |
| 0 | 4 | Incompatíveis: abre o diálogo de conflito, mesmo com respostas iguais. |
| 4 | 0 | Incompatíveis: abre o diálogo de conflito, mesmo com respostas iguais. |

No caso incompatível, "manter online" aplica a conta. "Manter deste aparelho" chama `startNewChecklist` na edição do rascunho e só então envia. O diálogo precisa avisar que o checklist da conta será substituído e que o link dele pode deixar de funcionar. Se o `start-new` falhar, o rascunho continua guardado.

Se o `PUT` voltar 400 por troca de edição (outro aparelho mudou a conta), reler a conta e seguir a mesma tabela, sem repetir o envio.

**Testes:** cada linha das duas tabelas; falha ao salvar em 4→1 volta à Simplificada com as respostas; conta em 4 não rebaixa rascunho em 1; cancelar não muda nada.

## 6. F5: Cartão da edição

**Arquivos:** `features/checklist/components/checklist-edition-picker/checklist-edition-options.ts`, `features/checklist/pages/checklist-start-page/`, `core/config/ui-behavior.json`, `core/config/ui-behavior.schema.json`, `core/config/ui-behavior.config.ts`, `frontend/scripts/ui-behavior-config-updater.js`.

- Entrada da Simplificada em `CHECKLIST_EDITION_TEXTS`, com título, subtítulo e descrição.
- `editionNoteKey` cobre toda troca que exige novo preenchimento, não só Completa → Mínima.
- Aceitar 4 no schema de configuração e em `OFFERABLE_CHECKLIST_VERSIONS` do script.
- Mudar `offered` para `[0, 4, 1]` **por último**, em F8.
- A preferência salva continua no repositório central, sem `localStorage` direto.

**Testes:** três cartões na ordem configurada; contagem lida do catálogo; com `[0, 1]` a Simplificada só aparece se estiver em uso; migração oferecida só para a Completa.

## 7. F6: Três respostas e link Pular

### 7.1 Regra compartilhada

`core/utils/scale-presentation.helper.ts` (novo) separa botões e Pular a partir do schema. Os componentes recebem esse objeto, sem parâmetros opcionais soltos.

```ts
export interface ScalePresentation {
  /** Níveis mostrados como botão. */
  readonly buttons: readonly ScaleOption[];
  /** Nível gravado por "Pular"; `null` nas edições sem o link. */
  readonly skip: ScaleOption | null;
}

export function resolveScalePresentation(schema: ChecklistSchema): ScalePresentation;

/** Patch de Pular: 0 em todos os papéis ou, se já estiver pulada, limpa todos. */
export function buildSkipPatch(
  answer: ItemResponseValue | undefined,
  fields: readonly ScaleField[],
): Partial<ItemResponseValue>;

/** Todos os papéis com 0. Comparar com `=== 0`, nunca por valor falsy. */
export function isSkipped(answer: ItemResponseValue | undefined, fields: readonly ScaleField[]): boolean;
```

`ScaleField` está hoje em `features/checklist/utils/quick-fill-steps.ts`. Mover para `core/models` antes, porque `core` não importa de `features`.

Componente novo `shared/components/skip-question-link/` (4+1, `OnPush`): recebe estado e textos e emite `skipToggled`. É só apresentação.

### 7.2 Onde aplicar

| Componente | Modos | Mudança |
|---|---|---|
| `shared/components/dynamic-question-item` | Guiado, Página Única | Passar `buttons` ao `scale-selector`; um link abaixo dos dois papéis. |
| `features/checklist/components/classic-kink-sheet` | Clássico | `itemScales` e a navegação por setas usam `buttons`; link na linha da pergunta. |
| `features/checklist/components/quick-fill-scale-panels` | Rápido | Mostrar o link junto de "Limpar" e emitir `skipToggled`. |
| `features/checklist/components/quick-fill-wizard-modal` | Rápido | Tratar o evento e o atalho `S`. |

O `scale-selector` não muda: já desenha a lista que recebe.

### 7.3 Preenchimento Rápido

```ts
/** Pular marca "Não se aplica" em todos os papéis e permanece na pergunta (RN-05). */
protected toggleSkip(): void {
  const step = this.currentStep();
  if (step?.itemType !== ChecklistQuestionType.ScaleMatrix || this.presentation().skip === null) {
    return;
  }
  this.hasUserInteracted = true;
  this.emitScales(step, buildSkipPatch(this.currentAnswer(), step.roles.map((role) => role.field)));
  // Sem `advance`: a pessoa usa "Próximo".
}
```

- `panelsModel` e `toggleScaleByShortcut` usam a **mesma** lista `buttons`. Assim `1` é Não, `2` é Talvez e `3` é Sim. As teclas 4 a 6 e R, T, Y não fazem nada.
- `getScaleLabel` procura em todos os níveis do schema, para mostrar "Não se aplica" no papel pulado.
- `resolveQuickFillKey` ganha a ação `skip` para `S`, ignorada fora da Simplificada e com a tecla mantida pressionada.
- Dicas de atalho próprias para 3 níveis.

**Testes em cada modo:** três botões por papel; Pular grava 0 nos dois papéis e em papel único; segundo clique limpa; escolher um papel depois mantém 0 no outro; no Rápido o índice não muda após Pular e muda após responder; atalhos; Mínima e Completa sem o link e com seis níveis; `aria-pressed` e foco preservado.

## 8. F7: Link, prévia e exportação

- `features/checklist/pages/shared-checklist-page`: carrega pela edição do link. Conferir que os filtros mostram os quatro níveis e "não respondido", e que "Só limites rígidos" vira "Só Não" na Simplificada.
- `features/export/components/export-share-panel`: com link ativo e checklist incompleto, trocar a dica "complete para compartilhar" pelo aviso `shareIncompleteActiveHint`.
- Exportações: sem lógica nova; usam `schema.scales` e os rótulos de F3.

**Testes:** link da Completa com pergunta nova mostra "não respondido"; link da Simplificada mostra só os quatro rótulos; PDF, CSV, XLSX, imagem e impressão da Simplificada; painel com link ativo e checklist incompleto permite mudar opção e revogar.

## 9. C1: 57 perguntas novas na Completa

**Fonte única dos textos:** seção 6 de [TERMOS_FALTANTES_EDICAO_COMPLETA.md](./TERMOS_FALTANTES_EDICAO_COMPLETA.md).

1. Acrescentar cada pergunta **no fim** do grupo indicado em `src/assets/schemas/checklist-v1-complete.json`, com `id`, `groupId`, `type: 3` e `participantRoles`, no formato das vizinhas.
2. Acrescentar `label` e `tooltip` em `src/assets/i18n/questions/{pt-BR,en-US,es-ES}.json`.
3. Rodar `npm.cmd run catalog:uids`. O script gera UIDs só para as novas e copia o catálogo e o golden para o backend. **Nunca editar UID à mão.**
4. Conferir no diff que nenhum UID existente mudou. `checklist-v1.json` não muda, e a versão do schema continua `3.1`.
5. Em `scale-question-english-term.spec.ts`, incluir `item_small_penis_humiliation: 'SPH'` em `ACRONYMS`.
6. Rever testes que fixam contagens da Completa.

**Aceite:** Completa com 242 perguntas e 14 grupos; 223 de escala (209 de papel duplo e 14 de papel único); `catalog:uids -- --check`, `check:i18n` e `check:glossary` verdes.

## 10. F8: Textos e ativação

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `scalesSimplified.hard_limit` | Não | No | No |
| `scalesSimplified.curious` | Talvez | Maybe | Tal vez |
| `scalesSimplified.enjoy` | Sim | Yes | Sí |
| `scalesSimplified.not_applicable` | Não se aplica | Not applicable | No aplica |
| `checklistEditionSimplified` | Edição Simplificada | Simplified Edition | Edición Simplificada |
| `checklistEditionShortSimplified` | Simplificada | Simplified | Simplificada |
| `modePickerEditionSimplifiedTitle` | Edição Simplificada | Simplified Edition | Edición Simplificada |
| `modePickerEditionSimplifiedHint` | {{count}} perguntas fáceis de responder: só Sim, Talvez ou Não. Se algo não fizer sentido para você, é só pular. | {{count}} easy questions: just Yes, Maybe or No. If something does not apply to you, just skip it. | {{count}} preguntas fáciles de responder: solo Sí, Tal vez o No. Si algo no tiene sentido para ti, puedes omitirlo. |
| `modePickerEditionIntroSimplified` | A Edição Simplificada tem {{count}} práticas para responder com Não, Talvez ou Sim. Depois, se quiser, você pode migrar para a Completa. | The Simplified Edition has {{count}} practices to answer with No, Maybe or Yes. Later, if you want, you can move to the Complete one. | La Edición Simplificada tiene {{count}} prácticas para responder con No, Tal vez o Sí. Después, si quieres, puedes migrar a la Completa. |
| `questionSkip` | Pular | Skip | Omitir |
| `questionSkipHint` | Marca "Não se aplica" em toda a pergunta | Marks the whole question as "Not applicable" | Marca "No aplica" en toda la pregunta |
| `questionSkipped` | Pulada: não se aplica | Skipped: not applicable | Omitida: no aplica |
| `quickFillDualHintSimplified` | Atalhos: 1–3 respondem "{primary}" e Q W E respondem "{secondary}". S pula, 0 limpa e ↑/↓ trocam de pergunta. | Shortcuts: 1–3 answer "{primary}" and Q W E answer "{secondary}". S skips, 0 clears and ↑/↓ change questions. | Atajos: 1–3 responden "{primary}" y Q W E responden "{secondary}". S omite, 0 borra y ↑/↓ cambian de pregunta. |
| `quickFillShortcutHintSimplified` | Atalhos: 1–3 respondem e avançam. S pula, 0 limpa e ↑/↓ trocam de pergunta. | Shortcuts: 1–3 answer and move on. S skips, 0 clears and ↑/↓ change questions. | Atajos: 1–3 responden y avanzan. S omite, 0 borra y ↑/↓ cambian de pregunta. |
| `sharedFiltersOnlyNo` | Só "Não" | Only "No" | Solo "No" |
| `shareIncompleteActiveHint` | Há perguntas sem resposta ou respostas do perfil que você ainda não revisou. O link continua funcionando e mostra "não respondido" nelas. | Some questions are unanswered or have profile answers you have not reviewed yet. The link still works and shows them as "not answered". | Hay preguntas sin responder o respuestas del perfil que aún no revisaste. El enlace sigue funcionando y las muestra como "sin responder". |
| `checklistEditionConflictReplaceHint` | O checklist deste aparelho é de outra edição. Se escolher mantê-lo, ele substitui o da conta, e o link compartilhado pode deixar de funcionar. | This device's checklist is a different edition. If you keep it, it replaces the one in your account, and the shared link may stop working. | El checklist de este dispositivo es de otra edición. Si lo conservas, reemplaza el de tu cuenta y el enlace compartido puede dejar de funcionar. |

**Textos existentes a generalizar**, porque citam só Mínima e Completa ou "seis níveis":

- `common`: `checklistUpgradeRefused`, `checklistUpgradeConfirmMessage`, `checklistImportReplaceConfirmMessage`, `checklistImportUpgradeConfirmMessage`.
- `pages/checklist/start`: `modePickerUpgradeChoiceHint`, `modePickerQuickFillHow`, notas de edição.
- `pages/dashboard`: `dashboardChecklistCardDesc`.
- `pages/info/about`, `pages/landing` e `pages/seo`: `aboutToolsBody`, `landingFeatureLimitsBody`, `landingStoryStructureBody`, `seoChecklistStartDescription`. Usar "até seis níveis".

**Ativação:** mudar `offered` para `[0, 4, 1]` e rodar a suíte completa.

```powershell
# em frontend/
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run catalog:uids -- --check
npm.cmd run check:glossary
npm.cmd run test:ci
npm.cmd run build:prod
```

## 11. Documentação viva

Atualizar só quando o código for entregue: `docs/README.md` (edições, jornada e link), `docs/ARCHITECTURE.md` (edições, catálogo, compartilhamento e exportação), `docs/README-TECNICO.md` (configuração `offered`) e `docs/PROJECT_GUIDELINES.md` (enum de edições e matriz de troca).
