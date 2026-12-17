import { TestBed } from '@angular/core/testing';
import { LoadingMode, UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import uiBehaviorJson from '../config/ui-behavior.json';
import { LoadingModeService } from './loading-mode.service';
import { resolveActiveSeasonId } from './loading-taglines.config';

describe('LoadingModeService', () => {
  const setup = (mode: LoadingMode): LoadingModeService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: { ...uiBehaviorJson, loading: { ...uiBehaviorJson.loading, mode } },
        },
      ],
    });
    return TestBed.inject(LoadingModeService);
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: loading.mode = sober no config.
  // Objetivo: expor o modo sóbrio e isFestive falso.
  it('should expose sober mode from the config', () => {
    const service = setup('sober');

    expect(service.mode).toBe('sober');
    expect(service.isFestive).toBe(false);
  });

  // Cenário: loading.mode = festive no config.
  // Objetivo: expor o modo festivo e isFestive verdadeiro.
  it('should expose festive mode from the config', () => {
    const service = setup('festive');

    expect(service.mode).toBe('festive');
    expect(service.isFestive).toBe(true);
  });

  // Cenário: resolução do id da temporada (usada só para as frases do festivo).
  // Objetivo: devolver o id na temporada e null fora dela.
  it('should resolve the active season id', () => {
    expect(resolveActiveSeasonId(new Date(2026, 9, 30))).toBe('halloween');
    expect(resolveActiveSeasonId(new Date(2026, 2, 10))).toBeNull();
  });
});
