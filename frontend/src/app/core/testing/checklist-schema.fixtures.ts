import { Observable, of, throwError } from 'rxjs';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import type {
  ChecklistCatalogAdapter,
  ChecklistCatalogRequest,
} from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  ChecklistSchema,
  ChoiceOptionDefinition,
  GroupDefinition,
  ItemDefinition,
} from '../models/checklist-schema.model';
import {
  ChecklistItemOriginType,
  ChecklistQuestionType,
  ChecklistVersionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../models/enums';

/** Tipos de entidade com UID. Os builders deste arquivo (somente specs) geram UIDs válidos e determinísticos a partir do `id`. */
type UidKind = 'group' | 'question' | 'option';

/** Hash de 32 bits determinístico, usado para derivar os UIDs das fixtures. */
function hash32(input: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ (input.codePointAt(i) ?? 0), 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Converte o número em hexadecimal com o tamanho pedido. */
function hex(value: number, length: number): string {
  return value.toString(16).padStart(8, '0').repeat(2).slice(0, length);
}

/** UID `<kind>_<guid v4>` determinístico derivado de `id`. */
export function fixtureUid(kind: UidKind, id: string): string {
  const a = hash32(`${kind}:${id}`, 2166136261);
  const b = hash32(`${kind}:${id}`, 16777619);
  const c = hash32(`${kind}:${id}`, 83492791);
  const d = hash32(`${kind}:${id}`, 2654435761);
  const part1 = hex(a, 8);
  const part2 = hex(b, 4);
  const part3 = `4${hex(b >>> 4, 3)}`;
  const part4 = `${'89ab'[c % 4]}${hex(c >>> 4, 3)}`;
  const part5 = `${hex(d, 8)}${hex((a ^ d) >>> 0, 4)}`;
  return `${kind}_${part1}-${part2}-${part3}-${part4}-${part5}`;
}

/** Opção de fixture parcial; só o `id` é obrigatório. */
export type OptionFixture = Partial<ChoiceOptionDefinition> & { id: string };

/** Pergunta de fixture: aceita opções como `id` simples (legado) ou parciais; o builder completa os UIDs. */
export type ItemFixture = Omit<Partial<ItemDefinition>, 'options'> & {
  id: string;
  options?: readonly (string | OptionFixture)[];
};

/** Grupo de fixture parcial, com perguntas de fixture; só o `id` é obrigatório. */
export type GroupFixture = Omit<Partial<GroupDefinition>, 'items'> & {
  id: string;
  items?: readonly ItemFixture[];
};

/** Monta uma opção completa com UIDs e padrões, permitindo sobrescrever qualquer campo. */
export function buildOption(partial: OptionFixture): ChoiceOptionDefinition {
  return {
    optionUid: fixtureUid('option', partial.id),
    questionUid: fixtureUid('question', 'question_of_' + partial.id),
    languageStringKey: partial.id,
    value: partial.id,
    order: 1,
    ...partial,
  };
}

/** Monta uma pergunta completa, derivando UIDs e opções a partir do parcial informado. */
export function buildItem(partial: ItemFixture): ItemDefinition {
  const { options: rawOptions, ...rest } = partial;
  const questionUid = rest.questionUid ?? fixtureUid('question', rest.id);
  const options = rawOptions?.map((option, index) =>
    buildOption({
      order: index + 1,
      ...(typeof option === 'string' ? { id: option } : option),
      questionUid,
    }),
  );
  return {
    questionUid,
    groupUid: fixtureUid('group', rest.groupId ?? 'group_of_' + rest.id),
    languageStringKey: rest.id,
    order: 1,
    origin: ChecklistItemOriginType.Base,
    profileEligible: false,
    type: ChecklistQuestionType.ScaleMatrix,
    ...rest,
    ...(options ? { options } : {}),
  };
}

/** Monta um grupo completo, propagando `groupUid` e `groupId` às perguntas. */
export function buildGroup(partial: GroupFixture): GroupDefinition {
  const groupUid = partial.groupUid ?? fixtureUid('group', partial.id);
  const items = (partial.items ?? []).map((item, index) =>
    buildItem({ order: index + 1, groupId: partial.id, groupUid, ...item }),
  );
  return {
    groupUid,
    languageStringKey: partial.id,
    origin: ChecklistItemOriginType.Base,
    order: 1,
    defaultDualRole: false,
    rolePairId: ChecklistRolePairType.General,
    ...partial,
    items,
  };
}

/** Monta um schema mínimo na versão `2.0`, permitindo sobrescrever qualquer campo. */
export function buildSchema(partial: Partial<ChecklistSchema> = {}): ChecklistSchema {
  return {
    schemaVersion: '2.0',
    versionType: ChecklistVersionType.Minimal,
    scales: [],
    groups: [],
    ...partial,
  };
}

/** Pergunta presente nas duas edições (Mínima e Completa) das fixtures de edição. */
export const EDITION_SHARED_ITEM_ID = 'item_rope';
/** Pergunta que só existe na Completa; some quando o catálogo errado está ativo. */
export const EDITION_COMPLETE_ONLY_ITEM_ID = 'item_complete_only';
/** Pergunta de escolha múltipla que só existe na Completa. */
export const EDITION_COMPLETE_ONLY_CHOICE_ID = 'item_complete_choice';

/** Os seis níveis do catálogo real (0 a 5): sem eles a validação cairia nas escalas nativas e esconderia perdas. */
export const EDITION_SCALES: ChecklistSchema['scales'] = [
  ChecklistScaleLevelType.NotApplicable,
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.SoftLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
  ChecklistScaleLevelType.Favorite,
].map((level) => ({
  id: level,
  value: level,
  order: level + 1,
  color: '#546E7A',
  contrastColor: '#FFFFFF',
  icon: 'fa-solid fa-circle',
}));

/** Catálogo Mínimo das fixtures de edição: só a pergunta compartilhada. */
export function buildMinimalEditionSchema(): ChecklistSchema {
  return buildSchema({
    versionType: ChecklistVersionType.Minimal,
    scales: EDITION_SCALES,
    groups: [buildGroup({ id: 'group_rope', items: [{ id: EDITION_SHARED_ITEM_ID }] })],
  });
}

/**
 * Catálogo Completo das fixtures de edição: a pergunta compartilhada, uma pergunta de escala só da Completa e uma
 * de escolha múltipla só da Completa (RC-36).
 */
export function buildCompleteEditionSchema(): ChecklistSchema {
  return buildSchema({
    versionType: ChecklistVersionType.Complete,
    scales: EDITION_SCALES,
    groups: [
      buildGroup({
        id: 'group_rope',
        order: 1,
        items: [{ id: EDITION_SHARED_ITEM_ID }, { id: EDITION_COMPLETE_ONLY_ITEM_ID }],
      }),
      buildGroup({
        id: 'group_complete_only',
        order: 2,
        items: [
          {
            id: EDITION_COMPLETE_ONLY_CHOICE_ID,
            type: ChecklistQuestionType.MultipleChoice,
            options: ['opt_a', 'opt_b'],
            allowOtherOption: true,
          },
        ],
      }),
    ],
  });
}

/**
 * Adapter estático de teste que devolve o catálogo da edição pedida (`versionType` ausente = Mínima) e falha para
 * edições sem catálogo, como o adapter real. A Simplificada (4) devolve o catálogo da Completa, para a projeção
 * aplicar no carregamento. Registrar com `CHECKLIST_CATALOG_ADAPTERS` (`multi: true`).
 */
export function buildEditionCatalogAdapter(): ChecklistCatalogAdapter {
  return {
    kind: 'static',
    load(request: ChecklistCatalogRequest): Observable<RawChecklistCatalog> {
      const versionType = request.versionType ?? ChecklistVersionType.Minimal;
      if (
        versionType === ChecklistVersionType.Complete ||
        versionType === ChecklistVersionType.Simplified
      ) {
        return of(buildCompleteEditionSchema() as unknown as RawChecklistCatalog);
      }
      if (versionType === ChecklistVersionType.Minimal) {
        return of(buildMinimalEditionSchema() as unknown as RawChecklistCatalog);
      }
      return throwError(() => new Error(`No test catalog for versionType ${String(versionType)}.`));
    },
  };
}
