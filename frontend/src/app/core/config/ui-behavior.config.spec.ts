import { TestBed } from '@angular/core/testing';
import { LOADING_MODES, UI_BEHAVIOR_CONFIG } from './ui-behavior.config';
import uiBehaviorJson from './ui-behavior.json';

describe('UI_BEHAVIOR_CONFIG', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: injeção do token sem providers adicionais.
  // Objetivo: devolver exatamente os valores do ui-behavior.json.
  it('should return the values from ui-behavior.json', () => {
    const config = TestBed.inject(UI_BEHAVIOR_CONFIG);

    expect(config).toEqual(uiBehaviorJson);
    expect(config.loading.navigationDelayMs).toBe(150);
    expect(config.loading.easterEggDurationMs).toBe(15000);
  });

  // Cenário: modo do loading no ui-behavior.json.
  // Objetivo: ser um dos 3 valores aceitos e ter o sóbrio como padrão.
  it('should expose a valid loading mode defaulting to sober', () => {
    const { mode } = TestBed.inject(UI_BEHAVIOR_CONFIG).loading;

    expect(LOADING_MODES).toContain(mode);
    expect(uiBehaviorJson.loading.mode).toBe('sober');
  });

  // Cenário: valores de tempo configurados no JSON.
  // Objetivo: garantir que todos os números sejam positivos.
  it('should expose only positive numbers', () => {
    const config = TestBed.inject(UI_BEHAVIOR_CONFIG);
    const numbers = [
      ...Object.values(config.loading).filter((value) => typeof value !== 'string'),
      ...Object.values(config.uiMotion),
      ...Object.values(config.workerLoading),
      ...Object.values(config.resilience),
    ];

    expect(numbers.length).toBeGreaterThan(0);
    for (const value of numbers) {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThan(0);
    }
  });

  // Cenário: teto do progresso virtual do worker.
  // Objetivo: manter o valor entre 0 e 100 (percentual).
  it('should keep virtualProgressCap between 0 and 100', () => {
    const { virtualProgressCap } = TestBed.inject(UI_BEHAVIOR_CONFIG).workerLoading;

    expect(virtualProgressCap).toBeGreaterThan(0);
    expect(virtualProgressCap).toBeLessThan(100);
  });

  // Cenário: bloco resilience do JSON.
  // Objetivo: garantir o teto do cooldown de 429 maior ou igual ao padrão e o conjunto exato de chaves.
  it('should keep rateLimitMaxCooldownMs greater than or equal to rateLimitDefaultCooldownMs', () => {
    const { resilience } = TestBed.inject(UI_BEHAVIOR_CONFIG);

    expect(resilience.rateLimitMaxCooldownMs).toBeGreaterThanOrEqual(
      resilience.rateLimitDefaultCooldownMs,
    );
    expect(Object.keys(resilience).sort()).toEqual([
      'apiUnreachableThreshold',
      'connectionRestoredNoticeMs',
      'fatalRedirectWindowMs',
      'fatalServerErrorThreshold',
      'fatalServerErrorWindowMs',
      'fatalUnhandledErrorThreshold',
      'fatalUnhandledErrorWindowMs',
      'rateLimitDefaultCooldownMs',
      'rateLimitMaxCooldownMs',
    ]);
  });
});
