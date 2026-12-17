import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppResilienceConfig, UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import {
  createFatalErrorCode,
  FATAL_REDIRECT_STORAGE_KEY,
  ResilienceService,
} from './resilience.service';

const CODE_PATTERN = /^KCM-[A-Z0-9-]{4,40}$/;

describe('ResilienceService', () => {
  let service: ResilienceService;
  let router: Router;
  let navigate: jest.SpyInstance;
  let cfg: AppResilienceConfig;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    service = TestBed.inject(ResilienceService);
    router = TestBed.inject(Router);
    cfg = TestBed.inject(UI_BEHAVIOR_CONFIG).resilience;
    navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    sessionStorage.clear();
  });

  // Cenário: exceções não tratadas abaixo e no limite da janela.
  // Objetivo: só ao atingir o limite navega para /error com código KCM sem PII.
  it('should navigate to /error with a KCM code when unhandled errors reach the threshold', () => {
    for (let i = 0; i < cfg.fatalUnhandledErrorThreshold - 1; i++) {
      service.registerUnhandledError(new Error('secret@mail.com'));
    }
    expect(navigate).not.toHaveBeenCalled();

    service.registerUnhandledError(new Error('secret@mail.com'));

    expect(navigate).toHaveBeenCalledTimes(1);
    const [commands, extras] = navigate.mock.calls[0] as [
      string[],
      { queryParams: { code: string } },
    ];
    expect(commands).toEqual(['/error']);
    expect(extras.queryParams.code).toMatch(CODE_PATTERN);
    expect(extras.queryParams.code).not.toContain('SECRET');
  });

  // Cenário: erros espaçados além da janela deslizante.
  // Objetivo: ocorrências antigas deixam de contar.
  it('should discard events outside the sliding window', () => {
    jest.useFakeTimers();
    for (let i = 0; i < cfg.fatalUnhandledErrorThreshold - 1; i++) {
      service.registerUnhandledError(new Error('x'));
    }
    jest.advanceTimersByTime(cfg.fatalUnhandledErrorWindowMs + 1);

    service.registerUnhandledError(new Error('x'));

    expect(navigate).not.toHaveBeenCalled();
  });

  // Cenário: respostas 5xx, 503 e 4xx.
  // Objetivo: só 5xx diferentes de 503 contam para o erro grave de servidor.
  it('should count only 5xx responses other than 503 as server errors', () => {
    for (let i = 0; i < cfg.fatalServerErrorThreshold; i++) {
      service.registerServerError(503);
      service.registerServerError(404);
    }
    expect(navigate).not.toHaveBeenCalled();

    for (let i = 0; i < cfg.fatalServerErrorThreshold; i++) {
      service.registerServerError(500);
    }

    expect(navigate).toHaveBeenCalledTimes(1);
  });

  // Cenário: nova rajada de erros dentro da janela anti-loop.
  // Objetivo: um único redirecionamento por `fatalRedirectWindowMs`, com trava no sessionStorage.
  it('should redirect only once per redirect window using the session lock', () => {
    const burst = (): void => {
      for (let i = 0; i < cfg.fatalUnhandledErrorThreshold; i++) {
        service.registerUnhandledError(new Error('x'));
      }
    };

    burst();
    burst();

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(FATAL_REDIRECT_STORAGE_KEY)).not.toBeNull();
  });

  // Cenário: a URL atual já é /error.
  // Objetivo: nada é contado nem redirecionado.
  it('should ignore events while already on the error page', () => {
    jest.spyOn(router, 'url', 'get').mockReturnValue('/error?code=KCM-ABCD-123456');

    for (let i = 0; i < cfg.fatalUnhandledErrorThreshold * 2; i++) {
      service.registerUnhandledError(new Error('x'));
    }

    expect(navigate).not.toHaveBeenCalled();
  });

  // Cenário: geração do código de suporte.
  // Objetivo: respeita o formato e usa o timestamp em base36.
  it('should create codes matching the expected format', () => {
    const code = createFatalErrorCode(1_700_000_000_000);

    expect(code).toMatch(CODE_PATTERN);
    expect(code.startsWith(`KCM-${(1_700_000_000_000).toString(36).toUpperCase()}-`)).toBe(true);
  });
});
