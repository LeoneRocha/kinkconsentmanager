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
  });

  // Cenário: valor entregue no ui-behavior.json para "usar a mesma resposta nos dois".
  // Objetivo: a opção do Preenchimento Rápido sai desligada.
  it('should ship the quick fill same answer option disabled', () => {
    expect(TestBed.inject(UI_BEHAVIOR_CONFIG).quickFill.sameAnswerEnabled).toBe(false);
  });

  // Cenário: modo do loading no ui-behavior.json.
  // Objetivo: ser um dos 2 valores aceitos (sober ou festive).
  it('should expose a valid loading mode', () => {
    const { mode } = TestBed.inject(UI_BEHAVIOR_CONFIG).loading;

    expect(LOADING_MODES).toContain(mode);
  });

  // Cenário: valores de tempo configurados no JSON.
  // Objetivo: garantir que todos os números sejam positivos.
  it('should expose only positive numbers', () => {
    const config = TestBed.inject(UI_BEHAVIOR_CONFIG);
    const numbers = [
      ...Object.values(config.loading).filter((value) => typeof value === 'number'),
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

  // Cenário: bloco apiWarmup do JSON.
  // Objetivo: chave liga/desliga booleana e intervalo positivo, com o conjunto exato de chaves.
  it('should expose a boolean switch and a positive interval for apiWarmup', () => {
    const { apiWarmup } = TestBed.inject(UI_BEHAVIOR_CONFIG);

    expect(typeof apiWarmup.enabled).toBe('boolean');
    expect(Number.isInteger(apiWarmup.intervalMs)).toBe(true);
    expect(apiWarmup.intervalMs).toBeGreaterThan(0);
    expect(Object.keys(apiWarmup).sort()).toEqual(['enabled', 'intervalMs']);
  });

  // Cenário: bloco contactForm.images do JSON padrão.
  // Objetivo: sair desativado (a API não aceita imagens) com limites seguros.
  it('should ship contactForm.images disabled with safe default limits', () => {
    const { images } = TestBed.inject(UI_BEHAVIOR_CONFIG).contactForm;

    expect(images).toEqual({
      enabled: false,
      maxCount: 3,
      maxTotalBytes: 900000,
      maxDimensionPx: 1600,
    });
  });

  // Cenário: edições oferecidas no JSON publicado.
  // Objetivo: o painel oferece Mínima, Simplificada e Completa, nessa ordem.
  it('should offer Minimal, Simplified and Complete checklist versions', () => {
    expect(TestBed.inject(UI_BEHAVIOR_CONFIG).checklistVersions.offered).toEqual([0, 4, 1]);
  });
});
