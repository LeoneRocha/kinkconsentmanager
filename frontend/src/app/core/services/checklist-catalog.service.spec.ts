import { serialize } from 'node:v8';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import rawCatalog from '../../../assets/schemas/checklist-v1.json';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import { ChecklistSchema } from '../models/checklist-schema.model';
import {
  CHECKLIST_CATALOG_ADAPTERS,
  ChecklistCatalogAdapter,
  ChecklistCatalogRequest,
  ChecklistCatalogSource,
} from '../repositories/catalog-adapters/catalog-adapter.contract';
import { buildGroup, buildSchema, fixtureUid } from '../testing/checklist-schema.fixtures';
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
    // Objetivo: passa pela normalização e mantém 8 grupos e 51 perguntas.
    const schema = normalizeChecklistCatalog(rawCatalog);

    expect(schema.schemaVersion).toBe('3.1');
    expect(schema.versionType).toBe(0);
    expect(schema.groups).toHaveLength(9);
    expect(schema.groups.reduce((total, group) => total + group.items.length, 0)).toBe(51);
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
