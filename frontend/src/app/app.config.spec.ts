import { BROWSER_STORAGE_REPOSITORY_TOKEN } from './core/repositories';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationInitStatus, Component, provideAppInitializer } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import {
  initializeTelemetryInBackground,
  restoreSessionInBackground,
  ROUTER_SCROLLING_OPTIONS,
  warmUpApiInBackground,
} from './app.config';
import { UI_BEHAVIOR_CONFIG, UiBehaviorConfig } from './core/config/ui-behavior.config';
import uiBehaviorJson from './core/config/ui-behavior.json';
import {
  API_BASE_URL,
  API_WARMUP_LOGGER,
  AuthService,
  I18nService,
  SESSION_HINT_STORAGE_KEY,
} from './core/services';
import { clearBrowserStorage } from './core/testing/clear-browser-storage';

@Component({ selector: 'app-stub', template: '' })
class StubComponent {}

describe('boot initializers', () => {
  beforeEach(() => {
    // Os initializers rodam na primeira injeção: o módulo usado na limpeza é descartado antes de cada configuração.
    clearBrowserStorage();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    clearBrowserStorage();
  });

  // Cenário: O refresh da sessão nunca responde (API lenta ou travada em celular).
  // Objetivo: O initializer não pode bloquear o bootstrap; a inicialização do app conclui mesmo assim.
  it('should not block application initialization while the refresh is pending', async () => {
    const initializeSession = jest.fn().mockReturnValue(new Promise<void>(() => undefined));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { initializeSession } },
        provideAppInitializer(restoreSessionInBackground),
      ],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    expect(initializeSession).toHaveBeenCalledTimes(1);
  });

  // Cenário: O refresh em segundo plano rejeita de forma inesperada.
  // Objetivo: A rejeição é absorvida (sem unhandled rejection) e o boot conclui.
  it('should absorb a rejected background refresh without blocking the boot', async () => {
    const initializeSession = jest.fn().mockRejectedValue(new Error('unexpected'));
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { initializeSession } },
        provideAppInitializer(restoreSessionInBackground),
      ],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', unhandled);

    expect(initializeSession).toHaveBeenCalledTimes(1);
    expect(unhandled).not.toHaveBeenCalled();
  });

  // Cenário: A telemetria demora ou falha ao carregar o SDK.
  // Objetivo: O initializer da telemetria não bloqueia o bootstrap.
  it('should not block application initialization while telemetry is pending', async () => {
    const { TelemetryService } = await import('./core/services');
    const initialize = jest.fn().mockReturnValue(new Promise<void>(() => undefined));
    TestBed.configureTestingModule({
      providers: [
        { provide: TelemetryService, useValue: { initialize } },
        provideAppInitializer(initializeTelemetryInBackground),
      ],
    });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    expect(initialize).toHaveBeenCalledTimes(1);
  });

  // Cenário: Visitante sem dica de sessão abre o app.
  // Objetivo: Nenhuma chamada a /auth/refresh no boot.
  it('should not call the refresh endpoint at boot when there is no session hint', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        provideAppInitializer(restoreSessionInBackground),
      ],
    });
    const http = TestBed.inject(HttpTestingController);

    await TestBed.inject(ApplicationInitStatus).donePromise;

    http.expectNone('https://api.example.test/api/v1/auth/refresh');
    expect(TestBed.inject(AuthService).sessionReady()).toBe(true);
  });

  // Cenário: Usuário com dica de sessão e API fora do ar (refresh nunca responde).
  // Objetivo: O app inicializa, a rota pública abre e, ao passar o timeout, a sessão é liberada sem login.
  it('should boot and open a public route while the refresh hangs, then release sessionReady', async () => {
    jest.useFakeTimers();
    TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN).set(SESSION_HINT_STORAGE_KEY, true);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'public', component: StubComponent }]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        provideAppInitializer(restoreSessionInBackground),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);

    await TestBed.inject(ApplicationInitStatus).donePromise;
    const navigated = await TestBed.inject(Router).navigateByUrl('/public');

    http.expectOne('https://api.example.test/api/v1/auth/refresh');
    expect(navigated).toBe(true);
    expect(auth.sessionReady()).toBe(false);

    await jest.advanceTimersByTimeAsync(8001);

    expect(auth.sessionReady()).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });

  // Cenário: Aquecimento ligado e primeira abertura com a API dormindo (o /health ainda não respondeu).
  // Objetivo: O aquecimento dispara o GET /health em segundo plano sem bloquear o bootstrap.
  it('should fire the API warm-up without blocking application initialization', async () => {
    // Arrange
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.example.test' },
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: {
            ...(uiBehaviorJson as UiBehaviorConfig),
            apiWarmup: { enabled: true, intervalMs: 1200000 },
          },
        },
        {
          provide: API_WARMUP_LOGGER,
          useValue: { info: jest.fn(), warn: jest.fn(), debug: jest.fn() },
        },
        provideAppInitializer(warmUpApiInBackground),
      ],
    });
    const http = TestBed.inject(HttpTestingController);

    // Act
    await TestBed.inject(ApplicationInitStatus).donePromise;

    // Assert
    const request = http.expectOne('https://api.example.test/health');
    expect(request.request.method).toBe('GET');
    request.flush('Healthy');
    http.verify();
  });
});

describe('I18nService.initialize timeout', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // Cenário: O carregamento das traduções fica pendurado (rede lenta).
  // Objetivo: initialize() resolve após o timeout e o app segue com o fallback, sem travar o render.
  it('should resolve initialize() after the timeout when translations never load', async () => {
    jest.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });
    const service = TestBed.inject(I18nService);
    // Simula carga pendurada substituindo o stream inicial compartilhado.
    (service as unknown as { initialLoad$: unknown }).initialLoad$ = new (
      await import('rxjs')
    ).Subject<void>();
    let resolved = false;

    service.initialize(50).subscribe(() => {
      resolved = true;
    });
    expect(resolved).toBe(false);
    await jest.advanceTimersByTimeAsync(51);

    expect(resolved).toBe(true);
  });
});

describe('router scrolling', () => {
  // Cenário: configuração de rolagem do roteador.
  // Objetivo: navegação nova no topo, posição restaurada ao voltar e âncoras habilitadas.
  it('should restore the scroll position and support anchors', () => {
    expect(ROUTER_SCROLLING_OPTIONS).toEqual({
      scrollPositionRestoration: 'enabled',
      anchorScrolling: 'enabled',
    });
  });
});
