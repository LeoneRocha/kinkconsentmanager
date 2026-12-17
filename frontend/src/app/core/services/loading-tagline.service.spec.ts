import { readFileSync } from 'fs';
import { join } from 'path';
import { TestBed } from '@angular/core/testing';
import {
  LOADING_TAGLINE_CLOCK,
  LOADING_TAGLINE_RANDOM,
  LoadingTaglineService,
} from './loading-tagline.service';
import {
  DEFAULT_LOADING_TAGLINE_KEYS,
  LOADING_TAGLINE_SEASONS,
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
      const file = join(__dirname, '../../../assets/i18n/common', `${lang}.json`);
      const ui = (JSON.parse(readFileSync(file, 'utf-8')) as { ui: Record<string, string> }).ui;
      for (const key of allKeys) {
        expect(ui[key]).toBeTruthy();
      }
    }
  });
});

describe('LoadingTaglineService', () => {
  const setup = (date: Date, random: number): LoadingTaglineService => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOADING_TAGLINE_CLOCK, useValue: () => date },
        { provide: LOADING_TAGLINE_RANDOM, useValue: () => random },
      ],
    });
    return TestBed.inject(LoadingTaglineService);
  };

  afterEach(() => {
    jest.restoreAllMocks();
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
});
