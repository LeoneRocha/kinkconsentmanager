import { serialize } from 'node:v8';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import rawCatalog from '../../../assets/schemas/checklist-v1.json';
import rawCompleteCatalog from '../../../assets/schemas/checklist-v1-complete.json';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import { ChecklistSchema } from '../models/checklist-schema.model';
import {
  CHECKLIST_CATALOG_ADAPTERS,
  ChecklistCatalogAdapter,
  ChecklistCatalogRequest,
  ChecklistCatalogSource,
} from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildEditionCatalogAdapter,
  buildGroup,
  buildSchema,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  fixtureUid,
} from '../testing/checklist-schema.fixtures';
import { ChecklistCatalogService, normalizeChecklistCatalog } from './checklist-catalog.service';
import {
  ChecklistItemOriginType,
  ChecklistParticipantRoleType,
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  originToLegacyKey,
  participantRoleToLegacyKey,
  questionTypeToLegacyKey,
  rolePairToLegacyKey,
  scaleLevelToLegacyKey,
} from '../models/enums';
import { ChecklistOrderGroupType } from '../models/enums/checklist-order-group-type';
import { ChecklistVersionType } from '../models/enums/checklist-version-type';
import {
  COMPLETE_GROUP_COUNT,
  COMPLETE_QUESTION_COUNT,
  MINIMAL_QUESTION_COUNT,
} from '../testing/complete-catalog.fixtures';

const STATIC_REQUEST: ChecklistCatalogRequest = { version: '1.1.0', source: 'static' };

interface FakeAdapter extends ChecklistCatalogAdapter {
  readonly load: jest.Mock<Observable<RawChecklistCatalog>, [ChecklistCatalogRequest]>;
}

function createAdapter(
  kind: ChecklistCatalogSource,
  factory: () => Observable<RawChecklistCatalog>,
): FakeAdapter {
  return {
    kind,
    load: jest.fn<Observable<RawChecklistCatalog>, [ChecklistCatalogRequest]>(() => factory()),
  };
}

function sampleCatalog(): RawChecklistCatalog {
  return buildSchema({
    groups: [
      buildGroup({
        id: 'second',
        order: 2,
        items: [
          { id: 'q_b', order: 2 },
          { id: 'q_a', order: 1 },
        ],
      }),
      buildGroup({
        id: 'first',
        order: 1,
        items: [
          {
            id: 'choice',
            type: ChecklistQuestionType.SingleChoice,
            options: [
              { id: 'opt_z', order: 2 },
              { id: 'opt_y', order: 1 },
            ],
          },
        ],
      }),
    ],
  });
}

function configure(adapters: readonly ChecklistCatalogAdapter[]): ChecklistCatalogService {
  TestBed.configureTestingModule({
    providers: adapters.map((adapter) => ({
      provide: CHECKLIST_CATALOG_ADAPTERS,
      useValue: adapter,
      multi: true,
    })),
  });
  return TestBed.inject(ChecklistCatalogService);
}

function loadOnce(
  service: ChecklistCatalogService,
  request: ChecklistCatalogRequest = STATIC_REQUEST,
): { schema?: ChecklistSchema; error?: Error } {
  const outcome: { schema?: ChecklistSchema; error?: Error } = {};
  service.load(request).subscribe({
    next: (schema) => {
      outcome.schema = schema;
    },
    error: (error: Error) => {
      outcome.error = error;
    },
  });
  return outcome;
}

describe('ChecklistCatalogService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should pick the adapter by request source', () => {
    // Cenário: adapters static e api registrados.
    // Objetivo: só o adapter da origem pedida é chamado.
    const staticAdapter = createAdapter('static', () => of(sampleCatalog()));
    const apiAdapter = createAdapter('api', () => of(sampleCatalog()));
    const service = configure([staticAdapter, apiAdapter]);

    const outcome = loadOnce(service, { version: '1.1.0', source: 'api' });

    expect(outcome.schema).toBeDefined();
    expect(apiAdapter.load).toHaveBeenCalledTimes(1);
    expect(staticAdapter.load).not.toHaveBeenCalled();
  });

  it('should sort groups, questions and options by order', () => {
    // Cenário: catálogo com ordens invertidas no array.
    // Objetivo: normalização ordena os três níveis.
    const service = configure([createAdapter('static', () => of(sampleCatalog()))]);

    const { schema } = loadOnce(service);

    expect(schema?.groups.map((g) => g.id)).toEqual(['first', 'second']);
    expect(schema?.groups[1].items.map((i) => i.id)).toEqual(['q_a', 'q_b']);
    expect(schema?.groups[0].items[0].options?.map((o) => o.id)).toEqual(['opt_y', 'opt_z']);
  });

  it('should fail on duplicate UIDs', () => {
    // Cenário: duas perguntas com o mesmo questionUid.
    // Objetivo: erro de validação e nenhum schema.
    const catalog = buildSchema({
      groups: [
        buildGroup({
          id: 'g',
          items: [
            { id: 'a', order: 1, questionUid: fixtureUid('question', 'same') },
            { id: 'b', order: 2, questionUid: fixtureUid('question', 'same') },
          ],
        }),
      ],
    });
    const service = configure([createAdapter('static', () => of(catalog))]);

    const outcome = loadOnce(service);

    expect(outcome.schema).toBeUndefined();
    expect(outcome.error?.message).toContain('duplicate questionUid');
  });

  it('should fail on a UID with an invalid prefix', () => {
    // Cenário: grupo cujo groupUid usa o prefixo de pergunta.
    // Objetivo: o regex por tipo rejeita.
    const catalog = buildSchema({
      groups: [buildGroup({ id: 'g', groupUid: fixtureUid('question', 'g') })],
    });
    const service = configure([createAdapter('static', () => of(catalog))]);

    const outcome = loadOnce(service);

    expect(outcome.error?.message).toContain('groupUid');
  });

  it('should fail on duplicate order under the same parent', () => {
    // Cenário: duas perguntas com order 1 no mesmo grupo.
    // Objetivo: erro de order duplicado.
    const catalog = buildSchema({
      groups: [
        buildGroup({
          id: 'g',
          items: [
            { id: 'a', order: 1 },
            { id: 'b', order: 1 },
          ],
        }),
      ],
    });
    const service = configure([createAdapter('static', () => of(catalog))]);

    const outcome = loadOnce(service);

    expect(outcome.error?.message).toContain('duplicate order');
  });

  it('should use array position as order and id as languageStringKey for legacy entries', () => {
    // Cenário: perguntas e opções sem order nem languageStringKey (catálogo legado, com UIDs).
    // Objetivo: ordem pela posição e chave pelo id.
    const base = sampleCatalog();
    const legacy = JSON.parse(JSON.stringify(base)) as {
      groups: { items: Record<string, unknown>[] }[];
    };
    for (const group of legacy.groups) {
      for (const item of group.items) {
        delete item['order'];
        delete item['languageStringKey'];
        const options = item['options'] as Record<string, unknown>[] | undefined;
        options?.forEach((option) => delete option['order']);
      }
    }
    const service = configure([
      createAdapter('static', () => of(legacy as unknown as RawChecklistCatalog)),
    ]);

    const { schema, error } = loadOnce(service);

    expect(error).toBeUndefined();
    const second = schema?.groups.find((g) => g.id === 'second');
    expect(second?.items.map((i) => [i.id, i.order, i.languageStringKey])).toEqual([
      ['q_b', 1, 'q_b'],
      ['q_a', 2, 'q_a'],
    ]);
    expect(
      schema?.groups.find((g) => g.id === 'first')?.items[0].options?.map((o) => o.id),
    ).toEqual(['opt_z', 'opt_y']);
  });

  it('should reject a catalog without UIDs instead of generating them', () => {
    // Cenário: catálogo 1.0.0 sem UIDs.
    // Objetivo: rejeitado; UID nunca é gerado em runtime.
    const legacy = {
      schemaVersion: '1.0.0',
      scales: [],
      groups: [
        {
          id: 'g',
          order: 1,
          defaultDualRole: false,
          rolePairId: 'general',
          items: [{ id: 'q', type: 'restricted_text' }],
        },
      ],
    } as unknown as RawChecklistCatalog;

    expect(() => normalizeChecklistCatalog(legacy)).toThrow('groupUid is required');
  });

  it('should reject options given as plain strings', () => {
    // Cenário: opção em string, cujo optionUid não pode ser resolvido pelo catálogo.
    // Objetivo: erro de validação.
    const catalog = sampleCatalog() as unknown as {
      groups: { items: { options?: unknown[] }[] }[];
    };
    catalog.groups[1].items[0].options = ['plain'];

    expect(() => normalizeChecklistCatalog(catalog)).toThrow('plain string');
  });

  it('should cache by source and version with a single adapter call', () => {
    // Cenário: dois pedidos idênticos.
    // Objetivo: adapter chamado uma vez e mesma instância devolvida.
    const adapter = createAdapter('static', () => of(sampleCatalog()));
    const service = configure([adapter]);

    const first = loadOnce(service).schema;
    const second = loadOnce(service).schema;

    expect(adapter.load).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
  });

  it('should evict the cache on error so a retry calls the adapter again', () => {
    // Cenário: primeira carga falha, segunda dá certo.
    // Objetivo: a falha não fica em cache.
    let attempts = 0;
    const adapter = createAdapter('static', () =>
      attempts++ === 0 ? throwError(() => new Error('network')) : of(sampleCatalog()),
    );
    const service = configure([adapter]);

    const failed = loadOnce(service);
    const retried = loadOnce(service);

    expect(failed.error?.message).toBe('network');
    expect(retried.schema).toBeDefined();
    expect(adapter.load).toHaveBeenCalledTimes(2);
  });

  it('should fall back to the static adapter when another source fails', () => {
    // Cenário: adapter api falha.
    // Objetivo: fallback para static com a mesma versão.
    const apiAdapter = createAdapter('api', () => throwError(() => new Error('down')));
    const staticAdapter = createAdapter('static', () => of(sampleCatalog()));
    const service = configure([apiAdapter, staticAdapter]);

    const outcome = loadOnce(service, { version: '1.1.0', source: 'api' });

    expect(outcome.schema).toBeDefined();
    expect(staticAdapter.load).toHaveBeenCalledWith({ version: '1.1.0', source: 'static' });
  });

  it('should fall back to the static adapter when another source returns an invalid catalog', () => {
    // Cenário: adapter api devolve catálogo sem UIDs.
    // Objetivo: fallback para static.
    const invalid = {
      schemaVersion: '1.1.0',
      scales: [],
      groups: [{ id: 'g', order: 1, items: [] }],
    };
    const apiAdapter = createAdapter('api', () => of(invalid as unknown as RawChecklistCatalog));
    const staticAdapter = createAdapter('static', () => of(sampleCatalog()));
    const service = configure([apiAdapter, staticAdapter]);

    const outcome = loadOnce(service, { version: '1.1.0', source: 'api' });

    expect(outcome.schema?.groups).toHaveLength(2);
    expect(staticAdapter.load).toHaveBeenCalledTimes(1);
  });

  it('should not fall back when the static source itself fails', () => {
    // Cenário: adapter static falha.
    // Objetivo: o erro original é propagado sem segunda tentativa.
    const staticAdapter = createAdapter('static', () => throwError(() => new Error('boom')));
    const service = configure([staticAdapter]);

    const outcome = loadOnce(service);

    expect(outcome.error?.message).toBe('boom');
    expect(staticAdapter.load).toHaveBeenCalledTimes(1);
  });

  it('should throw a clear error for an unknown source', () => {
    // Cenário: origem sem adapter registrado.
    // Objetivo: erro explícito, sem fallback.
    const staticAdapter = createAdapter('static', () => of(sampleCatalog()));
    const service = configure([staticAdapter]);

    const outcome = loadOnce(service, { version: '1.1.0', source: 'cdn' });

    expect(outcome.error?.message).toContain('Unknown checklist catalog source "cdn"');
    expect(staticAdapter.load).not.toHaveBeenCalled();
  });

  it('should deliver a deeply frozen schema that survives structured serialization', () => {
    // Cenário: schema entregue ao estado.
    // Objetivo: congelado em profundidade e clonável (postMessage para workers).
    const service = configure([createAdapter('static', () => of(sampleCatalog()))]);

    const { schema } = loadOnce(service);

    expect(schema).toBeDefined();
    expect(Object.isFrozen(schema)).toBe(true);
    expect(Object.isFrozen(schema?.groups)).toBe(true);
    expect(Object.isFrozen(schema?.groups[0].items[0].options)).toBe(true);
    expect(() => serialize(schema)).not.toThrow();
  });

  it('should expose the last loaded catalog through current()', () => {
    // Cenário: antes e depois da carga.
    // Objetivo: current() passa de null para o schema.
    const service = configure([createAdapter('static', () => of(sampleCatalog()))]);
    expect(service.current()).toBeNull();

    const { schema } = loadOnce(service);

    expect(service.current()).toBe(schema);
  });

  it('should normalize the real checklist-v1.json without errors', () => {
    // Cenário: catálogo real empacotado.
    // Objetivo: passa pela normalização e mantém os grupos e as perguntas do arquivo.
    const schema = normalizeChecklistCatalog(rawCatalog);

    expect(schema.schemaVersion).toBe('3.1');
    expect(schema.versionType).toBe(0);
    expect(schema.groups).toHaveLength(rawCatalog.groups.length);
    expect(schema.groups.reduce((total, group) => total + group.items.length, 0)).toBe(
      MINIMAL_QUESTION_COUNT,
    );
  });

  it('should normalize the real checklist-v1-complete.json with every minimal question plus the new ones', () => {
    // Cenário: catálogo real da Completa.
    // Objetivo: versionType 1 na raiz, os grupos e perguntas do arquivo; as da Mínima mantêm os mesmos UIDs.
    const minimal = normalizeChecklistCatalog(rawCatalog);
    const complete = normalizeChecklistCatalog(rawCompleteCatalog);
    const idsOf = (schema: ChecklistSchema): string[] =>
      schema.groups.flatMap((group) => group.items.map((item) => item.id));
    const uidOf = (schema: ChecklistSchema, id: string): string | undefined =>
      schema.groups.flatMap((group) => group.items).find((item) => item.id === id)?.questionUid;

    expect(complete.versionType).toBe(1);
    expect(complete.schemaVersion).toBe(minimal.schemaVersion);
    expect(complete.groups).toHaveLength(COMPLETE_GROUP_COUNT);
    expect(idsOf(complete)).toHaveLength(COMPLETE_QUESTION_COUNT);
    for (const id of idsOf(minimal)) {
      expect(uidOf(complete, id)).toBe(uidOf(minimal, id));
    }
  });

  // Cenário: catálogo real com o campo ausente ou com valor fora do mapa em todos os grupos.
  // Objetivo: deduzir o grupo de ordenação pelas perguntas, com o mesmo resultado do arquivo.
  it.each([undefined, 9, 'scale_choice'])('should infer orderGroup when it is %s', (orderGroup) => {
    // Arrange
    const declared = normalizeChecklistCatalog(rawCompleteCatalog);
    const raw = {
      ...rawCompleteCatalog,
      groups: rawCompleteCatalog.groups.map((group) => ({ ...group, orderGroup })),
    };

    // Act
    const inferred = normalizeChecklistCatalog(raw);

    // Assert
    expect(inferred.groups.map((group) => group.orderGroup)).toEqual(
      declared.groups.map((group) => group.orderGroup),
    );
    expect(new Set(inferred.groups.map((group) => group.orderGroup))).toEqual(new Set([0, 1]));
  });

  // Cenário: catálogo real da Completa.
  // Objetivo: ler os ícones como estão no arquivo; todo grupo de escala tem os seus.
  it('should read the icons of every group from the real catalog', () => {
    // Arrange / Act
    const { groups } = normalizeChecklistCatalog(rawCompleteCatalog);
    const rawIcons = new Map(
      rawCompleteCatalog.groups.map((group) => [group.id, group.icons ?? undefined]),
    );
    const scaleGroups = groups.filter(
      (group) => group.orderGroup === ChecklistOrderGroupType.ScaleChoice,
    );

    // Assert
    for (const group of groups) {
      expect(group.icons).toEqual(rawIcons.get(group.id));
    }
    expect(scaleGroups.length).toBeGreaterThan(0);
    expect(scaleGroups.every((group) => group.icons !== undefined)).toBe(true);
  });

  // Cenário: uma pergunta com ícone próprio, outra com nome desconhecido e outra com `null`.
  // Objetivo: ler só o nome conhecido; as demais ficam sem o campo e usam o do grupo.
  it('should normalize the icons of a question', () => {
    // Arrange
    const values = [{ primary: 'leash' }, { primary: 'unknown' }, null];
    const raw = {
      ...rawCompleteCatalog,
      groups: rawCompleteCatalog.groups.map((group) => ({
        ...group,
        items: group.items.map((item, index) => ({ ...item, icons: values[index] })),
      })),
    };

    // Act
    const [first, second, third] = normalizeChecklistCatalog(raw).groups[0].items;

    // Assert
    expect(first.icons).toEqual({ primary: 'leash' });
    expect(second).not.toHaveProperty('icons');
    expect(third).not.toHaveProperty('icons');
  });

  // Cenário: grupos sem `icons`, com `null`, com nome desconhecido e com só um nome válido.
  // Objetivo: ignorar o que não é conhecido, sem recusar o catálogo.
  it.each([
    [undefined, undefined],
    [null, undefined],
    [{ primary: 'unknown' }, undefined],
    [{ primary: 'give', secondary: 'unknown' }, { primary: 'give' }],
  ])('should normalize icons %j to %j', (icons, expected) => {
    // Arrange
    const raw = {
      ...rawCompleteCatalog,
      groups: rawCompleteCatalog.groups.map((group) => ({ ...group, icons })),
    };

    // Act
    const { groups } = normalizeChecklistCatalog(raw);

    // Assert
    expect(groups[0].icons).toEqual(expected);
  });

  it('should keep the questions that only exist in the Complete catalog out of the Minimal catalog', () => {
    // Cenário: catálogos reais da Mínima e da Completa.
    // Objetivo: o checklist Mínimo não vê (nem conta) nenhuma pergunta ou grupo exclusivo da Completa.
    const minimal = normalizeChecklistCatalog(rawCatalog);
    const complete = normalizeChecklistCatalog(rawCompleteCatalog);
    const minimalIds = new Set(minimal.groups.flatMap((g) => g.items.map((i) => i.id)));
    const onlyComplete = complete.groups
      .flatMap((g) => g.items.map((i) => i.id))
      .filter((id) => !minimalIds.has(id));

    expect(onlyComplete).toHaveLength(COMPLETE_QUESTION_COUNT - MINIMAL_QUESTION_COUNT);
    expect(onlyComplete).toEqual(
      expect.arrayContaining([
        'item_vaginal_sex',
        'item_threesome',
        'item_safer_sex_barriers',
        'item_photos_videos',
        'item_visible_marks',
        'item_real_names',
        'item_fantasy_vore',
        'item_attraction_body_types',
      ]),
    );
    expect(minimal.groups.map((g) => g.id)).not.toContain('grp_sexual_acts');
    expect(minimal.groups.reduce((total, g) => total + g.items.length, 0)).toBe(
      MINIMAL_QUESTION_COUNT,
    );
  });

  it('should cache each checklist version separately and forward the versionType to the adapter', () => {
    // Cenário: pedidos da mesma origem e versão de schema para Mínima (padrão) e Completa.
    // Objetivo: duas chamadas ao adapter, cada uma com o seu versionType, e um cache por versão.
    const adapter = createAdapter('static', () => of(sampleCatalog()));
    const service = configure([adapter]);
    const complete: ChecklistCatalogRequest = {
      ...STATIC_REQUEST,
      versionType: ChecklistVersionType.Complete,
    };

    loadOnce(service);
    loadOnce(service, complete);
    loadOnce(service, complete);

    expect(adapter.load).toHaveBeenCalledTimes(2);
    expect(adapter.load).toHaveBeenLastCalledWith(complete);
  });

  it('should share the cache between a request without versionType and an explicit Minimal (0)', () => {
    // Cenário: pedido sem versionType e pedido com versionType 0 explícito.
    // Objetivo: ausente e 0 dão a mesma chave de cache: uma só chamada ao adapter.
    const adapter = createAdapter('static', () => of(sampleCatalog()));
    const service = configure([adapter]);

    loadOnce(service);
    loadOnce(service, { ...STATIC_REQUEST, versionType: ChecklistVersionType.Minimal });

    expect(adapter.load).toHaveBeenCalledTimes(1);
  });

  describe('enum normalization (catalog 2.0 strings and 3.0 numbers)', () => {
    /** Converte o catálogo real 3.0 (números) em strings legadas, como no catálogo 2.0. */
    function toLegacyStrings(): unknown {
      const legacyRoles = (roles: readonly number[]): string[] =>
        roles.map((role) => participantRoleToLegacyKey(role as ChecklistParticipantRoleType));
      const clone = JSON.parse(JSON.stringify(rawCatalog)) as unknown as {
        schemaVersion: string;
        participantRoles: number[] | string[];
        scales: { id: number | string; value: number | string }[];
        groups: {
          origin: number | string;
          rolePairId: number | string;
          participantRoles?: number[] | string[];
          items: {
            type: number | string;
            origin: number | string;
            rolePairId?: number | string;
            participantRoles?: number[] | string[];
          }[];
        }[];
      };
      clone.schemaVersion = '2.0';
      clone.participantRoles = legacyRoles(clone.participantRoles as number[]);
      for (const scale of clone.scales) {
        scale.id = scaleLevelToLegacyKey(scale.id as ChecklistScaleLevelType);
        scale.value = scale.id;
      }
      for (const group of clone.groups) {
        group.origin = originToLegacyKey(group.origin as ChecklistItemOriginType);
        group.rolePairId = rolePairToLegacyKey(group.rolePairId as ChecklistRolePairType);
        if (group.participantRoles)
          group.participantRoles = legacyRoles(group.participantRoles as number[]);
        for (const item of group.items) {
          item.type = questionTypeToLegacyKey(item.type as ChecklistQuestionType);
          item.origin = originToLegacyKey(item.origin as ChecklistItemOriginType);
          if (item.rolePairId !== undefined) {
            item.rolePairId = rolePairToLegacyKey(item.rolePairId as ChecklistRolePairType);
          }
          if (item.participantRoles)
            item.participantRoles = legacyRoles(item.participantRoles as number[]);
        }
      }
      return clone;
    }

    it('should normalize the 2.0 (strings) and 3.0 (numbers) catalogs to the same enum-based schema', () => {
      // Cenário: o mesmo catálogo em strings legadas (2.0) e em números (3.0).
      // Objetivo: o parser tolerante gera enums idênticos nos dois formatos, só mudando a versão declarada.
      // Arrange
      const legacy = toLegacyStrings();

      // Act
      const fromStrings = normalizeChecklistCatalog(legacy);
      const fromNumbers = normalizeChecklistCatalog(rawCatalog);

      // Assert
      expect(fromStrings.schemaVersion).toBe('2.0');
      expect(fromNumbers.schemaVersion).toBe('3.1');
      expect({ ...fromStrings, schemaVersion: '3.1', supersedes: undefined }).toEqual({
        ...fromNumbers,
        supersedes: undefined,
      });
      expect(fromNumbers.groups[0].origin).toBe(ChecklistItemOriginType.Base);
      expect(typeof fromNumbers.groups[0].rolePairId).toBe('number');
      expect(fromNumbers.scales.map((scale) => scale.id)).toEqual([0, 1, 2, 3, 4, 5]);
    });

    it('should keep the scale 0 (not applicable) as a valid scale', () => {
      // Cenário: catálogo 3.0 com a escala de id e value 0.
      // Objetivo: o 0 é preservado (nunca tratado como ausente).
      // Act
      const schema = normalizeChecklistCatalog(rawCatalog);

      // Assert
      expect(schema.scales[0].id).toBe(ChecklistScaleLevelType.NotApplicable);
      expect(schema.scales[0].value).toBe(ChecklistScaleLevelType.NotApplicable);
    });

    it.each([99, -1, 1.5, 'banana', null])('should throw when the question type is %p', (type) => {
      // Cenário: pergunta com tipo fora do mapa, não inteiro ou de tipo inesperado.
      // Objetivo: type não mapeado invalida o catálogo.
      // Arrange
      const catalog = JSON.parse(JSON.stringify(rawCatalog)) as unknown as {
        groups: { items: { type: unknown }[] }[];
      };
      catalog.groups[0].items[0].type = type;

      // Act
      const act = () => normalizeChecklistCatalog(catalog);

      // Assert
      expect(act).toThrow(/unmapped type/);
    });

    it('should throw when a scale id differs from its value', () => {
      // Cenário: escala com id 1 e value 2.
      // Objetivo: o modo híbrido exige id igual a value.
      // Arrange
      const catalog = JSON.parse(JSON.stringify(rawCatalog)) as unknown as {
        scales: { id: number; value: number }[];
      };
      catalog.scales[1].value = 2;

      // Act
      const act = () => normalizeChecklistCatalog(catalog);

      // Assert
      expect(act).toThrow(/must be the same scale level/);
    });

    it('should ignore unmapped origin, role pair and participant roles instead of throwing', () => {
      // Cenário: origem, par de papéis do item e papel de participante fora do mapa.
      // Objetivo: ignorados (origem Base por padrão, par ausente e papel descartado), sem lançar erro.
      // Arrange
      const catalog = JSON.parse(JSON.stringify(rawCatalog)) as unknown as {
        groups: {
          items: {
            origin: unknown;
            rolePairId?: unknown;
            participantRoles?: unknown[];
          }[];
        }[];
      };
      const item = catalog.groups[0].items[0];
      item.origin = 77;
      item.rolePairId = 'unknown_pair';
      item.participantRoles = [ChecklistParticipantRoleType.Top, 99, 'ghost'];

      // Act
      const schema = normalizeChecklistCatalog(catalog);

      // Assert
      const normalized = schema.groups[0].items[0];
      expect(normalized.origin).toBe(ChecklistItemOriginType.Base);
      expect(normalized.rolePairId).toBeUndefined();
      expect(normalized.participantRoles).toEqual([ChecklistParticipantRoleType.Top]);
    });
  });
});

describe('ChecklistCatalogService active edition', () => {
  let service: ChecklistCatalogService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: buildEditionCatalogAdapter(),
          multi: true,
        },
      ],
    });
    service = TestBed.inject(ChecklistCatalogService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: edição Mínima ativa (padrão) e a Completa carregada em seguida, como no perfil ou no link compartilhado.
  // Objetivo: o load da Completa devolve o schema dela sem trocar o current nem o keyIndex.
  it('should not switch current when a different edition is loaded', async () => {
    const minimal = await firstValueFrom(service.load({ version: '3.1', source: 'static' }));
    const keyIndex = service.keyIndex();

    const complete = await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );

    expect(complete.versionType).toBe(ChecklistVersionType.Complete);
    expect(service.current()).toBe(minimal);
    expect(service.keyIndex()).toBe(keyIndex);
  });

  // Cenário: as duas edições carregadas e o activate da Completa.
  // Objetivo: current e keyIndex passam a refletir a Completa e voltam à Mínima no activate seguinte.
  it('should switch current and keyIndex only through activate', async () => {
    await firstValueFrom(service.load({ version: '3.1', source: 'static' }));
    await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );

    service.activate(ChecklistVersionType.Complete);

    expect(service.current()?.versionType).toBe(ChecklistVersionType.Complete);
    expect(service.keyIndex()?.items.has(EDITION_COMPLETE_ONLY_ITEM_ID)).toBe(true);

    service.activate(ChecklistVersionType.Minimal);

    expect(service.current()?.versionType).toBe(ChecklistVersionType.Minimal);
    expect(service.keyIndex()?.items.has(EDITION_COMPLETE_ONLY_ITEM_ID)).toBe(false);
  });

  // Cenário: edição Completa ativada antes de ser carregada, com a Mínima como current.
  // Objetivo: o current da edição errada é descartado (null) em vez de servir a Mínima como se fosse a Completa.
  it('should clear current when activating an edition that is not loaded yet', async () => {
    await firstValueFrom(service.load({ version: '3.1', source: 'static' }));

    service.activate(ChecklistVersionType.Complete);

    expect(service.current()).toBeNull();
  });

  // Cenário: Completa ativa e a Mínima carregada depois.
  // Objetivo: só a edição ativa vira o current (o load da Mínima não rouba o current da Completa).
  it('should keep the active Complete as current when the Minimal is loaded afterwards', async () => {
    await service.ensureEditionActive(ChecklistVersionType.Complete);

    await firstValueFrom(service.load({ version: '3.1', source: 'static' }));

    expect(service.current()?.versionType).toBe(ChecklistVersionType.Complete);
  });

  // Cenário: ensureEditionActive pedido para a Completa e depois para uma edição sem arquivo de catálogo.
  // Objetivo: a Completa fica ativa; a edição sem catálogo não carrega nada e não altera o current.
  it('should activate the edition and ignore editions without a catalog file', async () => {
    await service.ensureEditionActive(ChecklistVersionType.Complete);
    expect(service.isEditionReady(ChecklistVersionType.Complete)).toBe(true);

    await service.ensureEditionActive(ChecklistVersionType.UserCustom);

    expect(service.current()?.versionType).toBe(ChecklistVersionType.Complete);
  });

  // Cenário: o catálogo da Completa falha ao carregar, e o da Mínima também.
  // Objetivo: a Completa propaga o erro (não parsear sem catálogo) e a Mínima segue sem catálogo (parse legado).
  it('should propagate a Complete load failure but tolerate a Minimal one', async () => {
    jest.spyOn(service, 'load').mockReturnValue(throwError(() => new Error('down')));

    await expect(service.ensureEditionActive(ChecklistVersionType.Complete)).rejects.toThrow(
      'down',
    );
    await expect(
      service.ensureEditionActive(ChecklistVersionType.Minimal),
    ).resolves.toBeUndefined();
  });

  // Cenário: Completa ativa e a carga da Mínima falha (ela nunca foi carregada).
  // Objetivo: a Mínima é ativada mesmo assim e o current da Completa é zerado (parse legado, nunca com o catálogo errado).
  it('should clear the Complete current when the Minimal load fails', async () => {
    await service.ensureEditionActive(ChecklistVersionType.Complete);
    jest.spyOn(service, 'load').mockReturnValue(throwError(() => new Error('down')));

    await service.ensureEditionActive(ChecklistVersionType.Minimal);

    expect(service.current()).toBeNull();
  });

  // Cenário: pedido da Simplificada com o adapter de edição, que devolve o catálogo da Completa.
  // Objetivo: o load projeta, reescreve versionType para 4 e isEditionReady fica pronto.
  it('should project the Complete fixture into Simplified and mark the edition ready', async () => {
    await service.ensureEditionActive(ChecklistVersionType.Simplified);

    expect(service.isEditionReady(ChecklistVersionType.Simplified)).toBe(true);
    expect(service.current()?.versionType).toBe(ChecklistVersionType.Simplified);
    expect(service.current()?.groups.every((group) => group.items.length > 0)).toBe(true);
    expect(
      service
        .current()
        ?.groups.every((group) =>
          group.items.every((item) => item.type === ChecklistQuestionType.ScaleMatrix),
        ),
    ).toBe(true);
    expect(service.keyIndex()?.items.has(EDITION_COMPLETE_ONLY_ITEM_ID)).toBe(true);
  });

  // Cenário: Completa carregada depois da Simplificada.
  // Objetivo: carregar versionType 1 não projeta; a Completa permanece com versionType 1.
  it('should leave the Complete catalog unchanged when loading versionType 1', async () => {
    await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Simplified,
      }),
    );

    const complete = await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );

    expect(complete.versionType).toBe(ChecklistVersionType.Complete);
    expect(
      complete.groups.some((group) =>
        group.items.some((item) => item.type !== ChecklistQuestionType.ScaleMatrix),
      ),
    ).toBe(true);
  });
});

describe('ChecklistCatalogService Simplified projection with the real Complete catalog', () => {
  let service: ChecklistCatalogService;
  let adapter: FakeAdapter;

  beforeEach(() => {
    adapter = createAdapter('static', () =>
      of(rawCompleteCatalog as unknown as RawChecklistCatalog),
    );
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: adapter,
          multi: true,
        },
      ],
    });
    service = TestBed.inject(ChecklistCatalogService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: load da Simplificada sobre o arquivo real da Completa.
  // Objetivo: mesmos itens de escala da Completa, sem fixar o total; quatro níveis; Completa inalterada.
  it('should project the real Complete catalog when loading Simplified', async () => {
    // Arrange
    const complete = normalizeChecklistCatalog(rawCompleteCatalog);
    const completeScaleUids = complete.groups.flatMap((group) =>
      group.items
        .filter((item) => item.type === ChecklistQuestionType.ScaleMatrix)
        .map((item) => item.questionUid),
    );

    // Act
    const simplified = await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Simplified,
      }),
    );
    const loadedComplete = await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'static',
        versionType: ChecklistVersionType.Complete,
      }),
    );

    // Assert
    expect(simplified.versionType).toBe(ChecklistVersionType.Simplified);
    expect(
      simplified.groups.flatMap((group) => group.items.map((item) => item.questionUid)),
    ).toEqual(completeScaleUids);
    expect(simplified.scales.map((scale) => scale.value ?? scale.id)).toEqual([
      ChecklistScaleLevelType.NotApplicable,
      ChecklistScaleLevelType.HardLimit,
      ChecklistScaleLevelType.Curious,
      ChecklistScaleLevelType.Enjoy,
    ]);
    expect(loadedComplete.versionType).toBe(ChecklistVersionType.Complete);
    expect(loadedComplete.scales).toHaveLength(complete.scales.length);
    expect(loadedComplete.groups).toHaveLength(complete.groups.length);
    expect(adapter.load).toHaveBeenCalledTimes(2);
  });

  // Cenário: origem api falha e o fallback estático devolve a Completa para um pedido da Simplificada.
  // Objetivo: o fallback também projeta, porque passa pelo mesmo loadFromAdapter.
  it('should project Simplified on static fallback', async () => {
    const apiAdapter = createAdapter('api', () => throwError(() => new Error('down')));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: CHECKLIST_CATALOG_ADAPTERS, useValue: apiAdapter, multi: true },
        { provide: CHECKLIST_CATALOG_ADAPTERS, useValue: adapter, multi: true },
      ],
    });
    service = TestBed.inject(ChecklistCatalogService);

    const simplified = await firstValueFrom(
      service.load({
        version: '3.1',
        source: 'api',
        versionType: ChecklistVersionType.Simplified,
      }),
    );

    expect(simplified.versionType).toBe(ChecklistVersionType.Simplified);
    expect(simplified.scales.map((scale) => scale.value ?? scale.id)).toEqual([0, 1, 3, 4]);
  });
});
