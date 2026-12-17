import { TestBed } from '@angular/core/testing';
import { LoadingMode, UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import uiBehaviorJson from '../config/ui-behavior.json';
import { LoadingModeService } from './loading-mode.service';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';
import { resolveActiveSeasonId } from './loading-taglines.config';

describe('LoadingModeService', () => {
  const setup = (mode: LoadingMode, date: Date = new Date(2026, 2, 10)): LoadingModeService => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: { ...uiBehaviorJson, loading: { ...uiBehaviorJson.loading, mode } },
        },
        { provide: LOADING_TAGLINE_CLOCK, useValue: () => date },
      ],
    });
    return TestBed.inject(LoadingModeService);
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: modo sober, mesmo em plena temporada.
  // Objetivo: manter o modo efetivo sóbrio.
  it('should stay sober in sober mode even during a season', () => {
    const service = setup('sober', new Date(2026, 11, 24));

    expect(service.effectiveMode).toBe('sober');
    expect(service.isFestive).toBe(false);
  });

  // Cenário: modo festive, fora de qualquer temporada.
  // Objetivo: manter o modo efetivo festivo.
  it('should stay festive in festive mode outside any season', () => {
    const service = setup('festive');

    expect(service.effectiveMode).toBe('festive');
    expect(service.isFestive).toBe(true);
  });

  // Cenário: modo auto dentro de uma temporada (Natal).
  // Objetivo: resolver para festivo.
  it('should be festive in auto mode inside a season', () => {
    expect(setup('auto', new Date(2026, 11, 24)).effectiveMode).toBe('festive');
  });

  // Cenário: modo auto em data comum.
  // Objetivo: resolver para sóbrio.
  it('should be sober in auto mode outside any season', () => {
    expect(setup('auto', new Date(2026, 2, 10)).effectiveMode).toBe('sober');
  });

  // Cenário: modo auto na virada de ano (12-31 e 01-01 pertencem ao Ano Novo; 01-03 não).
  // Objetivo: a temporada que cruza o ano manter o festivo e voltar ao sóbrio depois dela.
  it.each([
    [new Date(2026, 11, 31), 'festive'],
    [new Date(2027, 0, 1), 'festive'],
    [new Date(2027, 0, 3), 'sober'],
  ])('should resolve auto mode on %s to %s', (date, expected) => {
    expect(setup('auto', date).effectiveMode).toBe(expected);
  });

  // Cenário: resolução do id da temporada.
  // Objetivo: devolver o id na temporada e null fora dela.
  it('should resolve the active season id', () => {
    expect(resolveActiveSeasonId(new Date(2026, 9, 30))).toBe('halloween');
    expect(resolveActiveSeasonId(new Date(2026, 2, 10))).toBeNull();
  });
});
