import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL, NetworkStatusService, ResilienceService } from '../services';
import {
  parseRetryAfterMs,
  resilienceInterceptor,
  SKIP_GLOBAL_RESILIENCE_HANDLING,
} from './resilience.interceptor';

const API = 'https://api.example.test';

describe('resilienceInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let network: NetworkStatusService;
  let resilience: ResilienceService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([resilienceInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    network = TestBed.inject(NetworkStatusService);
    resilience = TestBed.inject(ResilienceService);
  });

  afterEach(() => {
    httpMock.verify();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  // Cenário: falhas de rede (status 0) consecutivas na API.
  // Objetivo: marcar manutenção ao atingir o limiar e relançar o erro original.
  it('should flag maintenance on consecutive status 0 and rethrow the original error', () => {
    const errors: number[] = [];
    for (let i = 0; i < 3; i++) {
      http.get(`${API}/api/v1/x`).subscribe({ error: (e) => errors.push(e.status) });
      httpMock
        .expectOne(`${API}/api/v1/x`)
        .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });
    }

    expect(errors).toEqual([0, 0, 0]);
    expect(network.maintenance()).toBe(true);
  });

  // Cenário: sucesso depois de manutenção.
  // Objetivo: zerar o estado de manutenção.
  it('should clear maintenance after a successful API response', () => {
    network.registerMaintenance();

    http.get(`${API}/api/v1/x`).subscribe();
    httpMock.expectOne(`${API}/api/v1/x`).flush({});

    expect(network.maintenance()).toBe(false);
  });

  // Cenário: 429 com Retry-After em segundos.
  // Objetivo: iniciar a contagem regressiva.
  it('should start the rate limit countdown from Retry-After', () => {
    http.get(`${API}/api/v1/x`).subscribe({ error: () => undefined });
    httpMock
      .expectOne(`${API}/api/v1/x`)
      .flush('', { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '7' } });

    expect(network.rateLimitSecondsLeft()).toBe(7);
  });

  // Cenário: 503 e 500 na API.
  // Objetivo: 503 vira manutenção; 500 é registrado no ResilienceService.
  it('should classify 503 as maintenance and other 5xx as server errors', () => {
    const spy = jest.spyOn(resilience, 'registerServerError').mockImplementation(() => undefined);

    http.get(`${API}/api/v1/a`).subscribe({ error: () => undefined });
    httpMock.expectOne(`${API}/api/v1/a`).flush('', { status: 503, statusText: 'Unavailable' });
    expect(network.maintenance()).toBe(true);
    expect(spy).not.toHaveBeenCalled();

    http.get(`${API}/api/v1/b`).subscribe({ error: () => undefined });
    httpMock.expectOne(`${API}/api/v1/b`).flush('', { status: 500, statusText: 'Error' });
    expect(spy).toHaveBeenCalledWith(500);
  });

  // Cenário: requisições a assets/i18n com falha.
  // Objetivo: não classificar nada.
  it('should ignore non-API requests', () => {
    const spy = jest.spyOn(resilience, 'registerServerError');

    http.get('/assets/i18n/x.json').subscribe({ error: () => undefined });
    httpMock.expectOne('/assets/i18n/x.json').flush('', { status: 503, statusText: 'Unavailable' });

    expect(network.maintenance()).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  // Cenário: requisição marcada com SKIP_GLOBAL_RESILIENCE_HANDLING recebendo 429, 503 e 500.
  // Objetivo: não disparar avisos globais, mas manter registro de status 0 e sucesso.
  it('should skip global 429, 503 and 5xx handling when SKIP_GLOBAL_RESILIENCE_HANDLING is true', () => {
    const serverErrorSpy = jest
      .spyOn(resilience, 'registerServerError')
      .mockImplementation(() => undefined);
    const context = new HttpContext().set(SKIP_GLOBAL_RESILIENCE_HANDLING, true);

    http.get(`${API}/api/v1/contact`, { context }).subscribe({ error: () => undefined });
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .flush('', { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '15' } });

    http.get(`${API}/api/v1/contact`, { context }).subscribe({ error: () => undefined });
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .flush('', { status: 503, statusText: 'Unavailable' });

    http.get(`${API}/api/v1/contact`, { context }).subscribe({ error: () => undefined });
    httpMock.expectOne(`${API}/api/v1/contact`).flush('', { status: 500, statusText: 'Error' });

    expect(network.rateLimitSecondsLeft()).toBe(0);
    expect(network.maintenance()).toBe(false);
    expect(serverErrorSpy).not.toHaveBeenCalled();

    const networkFailSpy = jest.spyOn(network, 'registerNetworkFailure');
    http.get(`${API}/api/v1/contact`, { context }).subscribe({ error: () => undefined });
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });
    expect(networkFailSpy).toHaveBeenCalledTimes(1);

    const successSpy = jest.spyOn(network, 'registerApiSuccess');
    http.get(`${API}/api/v1/contact/challenge`, { context }).subscribe();
    httpMock.expectOne(`${API}/api/v1/contact/challenge`).flush({});
    expect(successSpy).toHaveBeenCalledTimes(1);
  });
});

describe('parseRetryAfterMs', () => {
  // Cenário: formatos de Retry-After.
  // Objetivo: converter segundos, data HTTP e rejeitar inválidos.
  it('should parse seconds, HTTP dates and reject invalid values', () => {
    const now = Date.parse('2026-12-17T10:00:00Z');
    expect(parseRetryAfterMs('12', now)).toBe(12000);
    expect(parseRetryAfterMs('Thu, 17 Dec 2026 10:00:30 GMT', now)).toBe(30000);
    expect(parseRetryAfterMs('Thu, 17 Dec 2026 09:00:00 GMT', now)).toBe(0);
    expect(parseRetryAfterMs('abc', now)).toBeNull();
    expect(parseRetryAfterMs(null, now)).toBeNull();
    expect(parseRetryAfterMs('  ', now)).toBeNull();
  });
});
