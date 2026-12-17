import { readFileSync } from 'fs';
import { join } from 'path';
import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import {
  LOADING_TAGLINE_CLOCK,
  LOADING_TAGLINE_RANDOM,
  LoadingTaglineService,
} from './loading-tagline.service';
import { StorageService } from './storage.service';
import {
  DEFAULT_LOADING_TAGLINE_KEYS,
  EMPTY_TAGLINE_BAG,
  LOADING_TAGLINE_BAG_STORAGE_KEY,
  parseTaglineBagState,
  pickFromBag,
  TaglineBagState,
  LOADING_TAGLINE_DATE_KEY_PATTERN,
  LOADING_TAGLINE_SEASONS,
  parseLoadingTaglineDateKey,
  resolveLoadingTaglineKeys,
} from './loading-taglines.config';

describe('resolveLoadingTaglineKeys', () => {
  const seasonKeys = (id: string): string[] =>
    LOADING_TAGLINE_SEASONS.find((s) => s.id === id)?.keys ?? [];

  // Cenário: uma data dentro de cada temporada (inclusive limites).
  // Objetivo: devolver as chaves da temporada correspondente.
  it.each([
    ['christmas', new Date(2026, 11, 24)],
    ['christmas', new Date(2026, 11, 20)],
    ['christmas', new Date(2026, 11, 26)],
    ['new-year', new Date(2026, 11, 30)],
    ['valentine', new Date(2026, 1, 14)],
    ['valentine', new Date(2026, 5, 12)],
    ['halloween', new Date(2026, 9, 29)],
    ['halloween', new Date(2026, 9, 31)],
    ['fetish-day', new Date(2026, 0, 15)],
    ['bdsm-day', new Date(2026, 6, 24)],
  ])('should resolve the %s season for %s', (id, date) => {
    expect(resolveLoadingTaglineKeys(date)).toEqual(seasonKeys(id));
  });

  // Cenário: Ano Novo cruza o ano (12-30 a 01-02).
  // Objetivo: 12-31 e 01-01 pertencem à temporada; 01-03 não.
  it('should support a season that crosses the year boundary', () => {
    expect(resolveLoadingTaglineKeys(new Date(2026, 11, 31))).toEqual(seasonKeys('new-year'));
    expect(resolveLoadingTaglineKeys(new Date(2027, 0, 1))).toEqual(seasonKeys('new-year'));
    expect(resolveLoadingTaglineKeys(new Date(2027, 0, 2))).toEqual(seasonKeys('new-year'));
    expect(resolveLoadingTaglineKeys(new Date(2027, 0, 3))).toEqual(DEFAULT_LOADING_TAGLINE_KEYS);
  });

  // Cenário: data comum, sem comemoração.
  // Objetivo: devolver as frases padrão.
  it('should return the default keys on a regular date', () => {
    expect(resolveLoadingTaglineKeys(new Date(2026, 2, 10))).toEqual(DEFAULT_LOADING_TAGLINE_KEYS);
  });

  // Cenário: chaves da configuração versus dicionários da UI.
  // Objetivo: garantir que toda chave existe em pt-BR, en-US e es-ES.
  it('should have every configured key in the three ui dictionaries', () => {
    const allKeys = [
      ...DEFAULT_LOADING_TAGLINE_KEYS,
      ...LOADING_TAGLINE_SEASONS.flatMap((s) => s.keys),
    ];
    for (const lang of ['pt-BR', 'en-US', 'es-ES']) {
      const file = join(__dirname, '../../../assets/i18n/loading-mascot', `${lang}.json`);
      const ui = (JSON.parse(readFileSync(file, 'utf-8')) as { ui: Record<string, string> }).ui;
      for (const key of allKeys) {
        expect(ui[key]).toBeTruthy();
      }
    }
  });
});

describe('resolveLoadingTaglineKeys with date keys', () => {
  const KEYS = [
    'loadingTaglineDate20261225',
    'loadingTaglineDate20261225_2',
    'loadingTaglineDate202612',
    'loadingTaglineDate202612_2',
    'loadingTaglineDate20270101',
    'loadingTaglineDate202702',
  ];

  // Cenário: existem chaves do dia e do mês.
  // Objetivo: o dia vence o mês e aceita sufixo _N.
  it('should prefer day keys over month keys', () => {
    expect(resolveLoadingTaglineKeys(new Date(2026, 11, 25), KEYS)).toEqual([
      'loadingTaglineDate20261225',
      'loadingTaglineDate20261225_2',
    ]);
  });

  // Cenário: dia sem chave própria, mas com chaves do mês (que vale mais que a temporada de Natal).
  // Objetivo: o mês vence a temporada.
  it('should prefer month keys over the season', () => {
    expect(resolveLoadingTaglineKeys(new Date(2026, 11, 22), KEYS)).toEqual([
      'loadingTaglineDate202612',
      'loadingTaglineDate202612_2',
    ]);
  });

  // Cenário: sem chave de data aplicável.
  // Objetivo: cair na temporada ou na padrão.
  it('should fall back to the season or default without applicable date keys', () => {
    expect(resolveLoadingTaglineKeys(new Date(2026, 9, 30), KEYS)).toEqual(
      LOADING_TAGLINE_SEASONS.find((s) => s.id === 'halloween')?.keys,
    );
    expect(resolveLoadingTaglineKeys(new Date(2026, 2, 10), [])).toEqual(
      DEFAULT_LOADING_TAGLINE_KEYS,
    );
  });

  // Cenário: chaves de outro ano ou outro dia do mesmo mês.
  // Objetivo: serem ignoradas.
  it('should ignore keys of another year or another day', () => {
    expect(resolveLoadingTaglineKeys(new Date(2027, 1, 10), KEYS)).toEqual([
      'loadingTaglineDate202702',
    ]);
    expect(resolveLoadingTaglineKeys(new Date(2025, 11, 25), KEYS)).not.toContain(
      'loadingTaglineDate20261225',
    );
    expect(
      resolveLoadingTaglineKeys(new Date(2026, 2, 11), ['loadingTaglineDate20260310']),
    ).toEqual(DEFAULT_LOADING_TAGLINE_KEYS);
  });

  // Cenário: datas inválidas.
  // Objetivo: chaves com mês ou dia inexistente são ignoradas.
  it.each(['loadingTaglineDate20261332', 'loadingTaglineDate20260230', 'loadingTaglineDate202613'])(
    'should ignore invalid date key %s',
    (key) => {
      expect(parseLoadingTaglineDateKey(key)).toBeNull();
    },
  );

  // Cenário: chaves com prefixo parecido.
  // Objetivo: o regex não casa.
  it.each([
    'loadingTaglineDates20261225',
    'loadingTaglineDate2026122',
    'loadingTaglineDate20261225_',
    'loadingTaglineDate20261225x',
    'xloadingTaglineDate20261225',
  ])('should not match similar key %s', (key) => {
    expect(LOADING_TAGLINE_DATE_KEY_PATTERN.test(key)).toBe(false);
  });

  // Cenário: resource real nos três idiomas.
  // Objetivo: toda chave loadingTaglineDate* tem data válida, e há paridade entre idiomas.
  it('should have only valid date keys in the real resources, with parity', () => {
    const keysByLang = ['pt-BR', 'en-US', 'es-ES'].map((lang) => {
      const file = join(__dirname, '../../../assets/i18n/loading-mascot', `${lang}.json`);
      const ui = (JSON.parse(readFileSync(file, 'utf-8')) as { ui: Record<string, string> }).ui;
      return Object.keys(ui).filter((key) => key.startsWith('loadingTaglineDate'));
    });
    for (const keys of keysByLang) {
      expect(keys.length).toBeGreaterThan(0);
      for (const key of keys) {
        expect(parseLoadingTaglineDateKey(key)).not.toBeNull();
      }
      expect([...keys].sort()).toEqual([...keysByLang[0]].sort());
    }
  });
});

describe('pickFromBag', () => {
  const KEYS = ['a', 'b', 'c'];

  /** Executa `count` sorteios encadeados, devolvendo as chaves na ordem. */
  const drawMany = (
    keys: readonly string[],
    count: number,
    random: () => number,
    initial: TaglineBagState = EMPTY_TAGLINE_BAG,
  ): string[] => {
    let state = initial;
    const picked: string[] = [];
    for (let i = 0; i < count; i++) {
      const result = pickFromBag(keys, state, random);
      picked.push(result.picked);
      state = result.state;
    }
    return picked;
  };

  // Cenário: um ciclo completo com random fixo.
  // Objetivo: passar por todas as frases, sem repetir, antes de recomeçar.
  it('should go through every key once per cycle', () => {
    const picked = drawMany(KEYS, 3, () => 0.5);
    expect([...picked].sort()).toEqual(KEYS);
  });

  // Cenário: vários ciclos seguidos com aleatoriedade variada.
  // Objetivo: cada bloco de 3 contém todas as frases e nunca há repetição consecutiva (nem na virada).
  it('should never repeat consecutively, including across cycle boundaries', () => {
    const values = [0, 0.99, 0.5, 0, 0.99, 0.2, 0.7, 0, 0.4, 0.9, 0.1, 0.6];
    let i = 0;
    const picked = drawMany(KEYS, 12, () => values[i++ % values.length]);
    for (let n = 1; n < picked.length; n++) {
      expect(picked[n]).not.toBe(picked[n - 1]);
    }
    for (let start = 0; start < 12; start += 3) {
      expect(new Set(picked.slice(start, start + 3)).size).toBe(3);
    }
  });

  // Cenário: ciclo esgotado.
  // Objetivo: novo ciclo começa sem a última mostrada e zera as mostradas.
  it('should start a new cycle without the last shown key', () => {
    const result = pickFromBag(KEYS, { shown: ['a', 'b', 'c'], last: 'c' }, () => 0.99);
    expect(result.picked).toBe('b');
    expect(result.state).toEqual({ shown: ['b'], last: 'b' });
  });

  // Cenário: pool com um único item.
  // Objetivo: devolver o item, mesmo repetindo.
  it('should return the only item even if it repeats', () => {
    expect(drawMany(['a'], 3, () => 0)).toEqual(['a', 'a', 'a']);
  });

  // Cenário: pool mudou (nova temporada) e o estado tem chaves antigas.
  // Objetivo: descartar as chaves fora do pool e sortear só entre as novas.
  it('should drop shown keys that are no longer in the pool', () => {
    const result = pickFromBag(['x', 'y'], { shown: ['a', 'b'], last: 'b' }, () => 0);
    expect(result.picked).toBe('x');
    expect(result.state.shown).toEqual(['x']);
  });

  // Cenário: limites do random (0, 0,99) e valor 1 indevido.
  // Objetivo: nunca indexar fora da pilha de pendentes.
  it('should handle the random boundaries', () => {
    expect(pickFromBag(KEYS, EMPTY_TAGLINE_BAG, () => 0).picked).toBe('a');
    expect(pickFromBag(KEYS, EMPTY_TAGLINE_BAG, () => 0.99).picked).toBe('c');
    expect(pickFromBag(KEYS, EMPTY_TAGLINE_BAG, () => 1).picked).toBe('c');
  });
});

describe('parseTaglineBagState', () => {
  // Cenário: valores inválidos vindos do storage.
  // Objetivo: virar estado vazio, sem erro.
  it('should turn garbage into an empty state', () => {
    expect(parseTaglineBagState(null)).toEqual(EMPTY_TAGLINE_BAG);
    expect(parseTaglineBagState(123)).toEqual(EMPTY_TAGLINE_BAG);
    expect(parseTaglineBagState('a')).toEqual(EMPTY_TAGLINE_BAG);
    expect(parseTaglineBagState({ shown: 'a', last: 5 })).toEqual(EMPTY_TAGLINE_BAG);
  });

  // Cenário: estado válido com item não-string misturado.
  // Objetivo: manter só as strings.
  it('should keep only string keys', () => {
    expect(parseTaglineBagState({ shown: ['a', 1, 'b'], last: 'b' })).toEqual({
      shown: ['a', 'b'],
      last: 'b',
    });
  });
});

describe('LoadingTaglineService', () => {
  const setup = (date: Date, random: number, dateKeys: string[] = []): LoadingTaglineService => {
    TestBed.configureTestingModule({
      providers: [
        { provide: I18nService, useValue: { uiKeysMatching: () => dateKeys } },
        { provide: LOADING_TAGLINE_CLOCK, useValue: () => date },
        { provide: LOADING_TAGLINE_RANDOM, useValue: () => random },
      ],
    });
    return TestBed.inject(LoadingTaglineService);
  };

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: dois sorteios seguidos com random fixo em 0.
  // Objetivo: o segundo não repete a frase do primeiro.
  it('should not repeat the last tagline on consecutive picks', () => {
    const service = setup(new Date(2026, 2, 10), 0);
    const first = service.pickTaglineKey();
    const second = service.pickTaglineKey();
    expect(first).toBe('loadingTaglineDefault1');
    expect(second).not.toBe(first);
  });

  // Cenário: sorteio concluído.
  // Objetivo: gravar o estado do ciclo (mostradas e última) no storage.
  it('should persist the bag state in storage', () => {
    const picked = setup(new Date(2026, 2, 10), 0).pickTaglineKey();
    expect(
      TestBed.inject(StorageService).getLocal<TaglineBagState>(LOADING_TAGLINE_BAG_STORAGE_KEY),
    ).toEqual({ shown: [picked], last: picked });
  });

  // Cenário: cinco frases padrão sorteadas em sequência, com "recarregamento" entre elas.
  // Objetivo: passar pelas cinco sem repetir, persistindo o ciclo entre instâncias.
  it('should go through all default taglines across reloads before repeating', () => {
    const picked: string[] = [];
    for (let i = 0; i < 5; i++) {
      TestBed.resetTestingModule();
      picked.push(setup(new Date(2026, 2, 10), 0).pickTaglineKey());
    }
    expect(new Set(picked).size).toBe(5);
  });

  // Cenário: "recarregamento" (nova instância do serviço) com o valor já gravado.
  // Objetivo: a nova instância lê a última chave e não a repete.
  it('should read the stored key after a reload', () => {
    const first = setup(new Date(2026, 2, 10), 0).pickTaglineKey();
    TestBed.resetTestingModule();
    const second = setup(new Date(2026, 2, 10), 0).pickTaglineKey();
    expect(second).not.toBe(first);
  });

  // Cenário: storage que lança erro na leitura e na escrita.
  // Objetivo: o sorteio segue sem filtro e sem erro.
  it('should not break when storage throws', () => {
    const service = setup(new Date(2026, 2, 10), 0);
    const storage = TestBed.inject(StorageService);
    jest.spyOn(storage, 'getLocal').mockImplementation(() => {
      throw new Error('blocked');
    });
    jest.spyOn(storage, 'setLocal').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(service.pickTaglineKey()).toBe('loadingTaglineDefault1');
  });

  // Cenário: valor inválido gravado no storage.
  // Objetivo: ignorar o lixo e começar um ciclo novo.
  it('should ignore garbage in storage', () => {
    const service = setup(new Date(2026, 2, 10), 0);
    TestBed.inject(StorageService).setLocal(LOADING_TAGLINE_BAG_STORAGE_KEY, 123);
    expect(service.pickTaglineKey()).toBe('loadingTaglineDefault1');
  });

  // Cenário: sorteio com aleatoriedade e relógio injetados.
  // Objetivo: escolher a chave pelo índice sorteado dentro da temporada ativa.
  it('should pick a key from the active season using the injected random', () => {
    const service = setup(new Date(2026, 11, 24), 0.99);
    expect(service.pickTaglineKey()).toBe('loadingTaglineChristmas2');
  });

  // Cenário: data comum.
  // Objetivo: sortear entre as frases padrão, inclusive no limite superior do aleatório.
  it('should pick from the default keys on a regular date', () => {
    expect(setup(new Date(2026, 2, 10), 0).pickTaglineKey()).toBe('loadingTaglineDefault1');
  });

  // Cenário: valor aleatório no limite (1).
  // Objetivo: nunca indexar fora da lista.
  it('should clamp the index when random returns 1', () => {
    expect(setup(new Date(2026, 2, 10), 1).pickTaglineKey()).toBe('loadingTaglineDefault5');
  });

  // Cenário: chave de data injetada via I18nService.
  // Objetivo: o serviço sorteia entre as chaves do dia com clock e random fixos.
  it('should pick from date keys provided by the i18n service', () => {
    const keys = ['loadingTaglineDate20261225', 'loadingTaglineDate20261225_2'];
    expect(setup(new Date(2026, 11, 25), 0.99, keys).pickTaglineKey()).toBe(
      'loadingTaglineDate20261225_2',
    );
  });
});
