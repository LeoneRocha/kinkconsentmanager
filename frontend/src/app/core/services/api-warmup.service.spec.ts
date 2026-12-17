import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UI_BEHAVIOR_CONFIG, UiBehaviorConfig } from '../config/ui-behavior.config';
import uiBehaviorJson from '../config/ui-behavior.json';
import {
  API_WARMUP_CLOCK,
  API_WARMUP_LOGGER,
  formatMinutes,
  API_WARMUP_LAST_SUCCESS_STORAGE_KEY,
  ApiWarmupService,
} from './api-warmup.service';
import { API_BASE_URL } from './base-data.service';
import { StorageService } from './storage.service';

const API_BASE = 'https://api.example.test';
const HEALTH_URL = `${API_BASE}/health`;
const NOW = 1_800_000_000_000;
const INTERVAL_MS = 1_200_000;

interface SetupOptions {
  readonly enabled?: boolean;
  readonly apiBaseUrl?: string;
  readonly now?: number;
}

describe('ApiWarmupService', () => {
  let interceptorCalls: number;
  let logger: { info: jest.Mock; warn: jest.Mock; debug: jest.Mock };

  const setup = ({ enabled = true, apiBaseUrl = API_BASE, now = NOW }: SetupOptions = {}) => {
    const config: UiBehaviorConfig = {
      ...(uiBehaviorJson as UiBehaviorConfig),
      apiWarmup: { enabled, intervalMs: INTERVAL_MS },
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([
            (req, next) => {
              interceptorCalls++;
              return next(req);
            },
          ]),
        ),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: apiBaseUrl },
        { provide: UI_BEHAVIOR_CONFIG, useValue: config },
        { provide: API_WARMUP_CLOCK, useValue: () => now },
        { provide: API_WARMUP_LOGGER, useValue: logger },
      ],
    });
    return {
      service: TestBed.inject(ApiWarmupService),
      http: TestBed.inject(HttpTestingController),
      storage: TestBed.inject(StorageService),
    };
  };

  beforeEach(() => {
    interceptorCalls = 0;
    logger = { info: jest.fn(), warn: jest.fn(), debug: jest.fn() };
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: primeira abertura do site, sem data de controle gravada.
  // Objetivo: chamar GET /health e gravar a data atual quando a API responde 200.
  it('should call /health and store the timestamp when the API answers 200', () => {
    // Arrange
    const { service, http, storage } = setup();

    // Act
    service.warmUp();
    const request = http.expectOne(HEALTH_URL);
    request.flush('Healthy', { status: 200, statusText: 'OK' });

    // Assert
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(false);
    expect(storage.getLocal<number>(API_WARMUP_LAST_SUCCESS_STORAGE_KEY)).toBe(NOW);
    http.verify();
  });

  // Cenário: reload (F5) logo depois de um aquecimento com 200.
  // Objetivo: não chamar a API enquanto o intervalo não expirou.
  it('should skip the call while the last success is within the interval', () => {
    // Arrange
    const { service, http, storage } = setup();
    storage.setLocal(API_WARMUP_LAST_SUCCESS_STORAGE_KEY, NOW - INTERVAL_MS + 1);

    // Act
    service.warmUp();

    // Assert
    expect(http.match(HEALTH_URL)).toHaveLength(0);
    http.verify();
  });

  // Cenário: reload depois do tempo em que o App Service dorme.
  // Objetivo: chamar de novo e renovar a data de controle.
  it('should call again once the interval has expired', () => {
    // Arrange
    const { service, http, storage } = setup();
    storage.setLocal(API_WARMUP_LAST_SUCCESS_STORAGE_KEY, NOW - INTERVAL_MS);

    // Act
    service.warmUp();
    http.expectOne(HEALTH_URL).flush('Healthy');

    // Assert
    expect(storage.getLocal<number>(API_WARMUP_LAST_SUCCESS_STORAGE_KEY)).toBe(NOW);
  });

  // Cenário: data de controle no futuro (relógio do aparelho voltou) ou valor corrompido.
  // Objetivo: tratar como expirada e chamar a API.
  it.each([NOW + 60_000, 'garbage'])('should call when the stored value is %p', (stored) => {
    // Arrange
    const { service, http, storage } = setup();
    storage.setLocal(API_WARMUP_LAST_SUCCESS_STORAGE_KEY, stored);

    // Act
    service.warmUp();

    // Assert
    const request = http.expectOne(HEALTH_URL);
    expect(request.request.method).toBe('GET');
    request.flush('Healthy');
    http.verify();
  });

  // Cenário: API acordando (503) ou inalcançável (status 0).
  // Objetivo: não gravar a data, para a próxima abertura tentar de novo, sem propagar erro.
  it.each([
    [503, 'Service Unavailable'],
    [0, 'Unknown Error'],
  ])('should not store the timestamp when the API answers %i', (status, statusText) => {
    // Arrange
    const { service, http, storage } = setup();

    // Act
    service.warmUp();
    http.expectOne(HEALTH_URL).flush('', { status, statusText });

    // Assert
    expect(storage.getLocal(API_WARMUP_LAST_SUCCESS_STORAGE_KEY)).toBeNull();
  });

  // Cenário: aquecimento desligado no ui-behavior.json ou por KCM_API_WARMUP_ENABLED=false.
  // Objetivo: nenhuma chamada à API.
  it('should not call the API when disabled', () => {
    // Arrange
    const { service, http } = setup({ enabled: false });

    // Act
    service.warmUp();

    // Assert
    expect(http.match(() => true)).toHaveLength(0);
    http.verify();
  });

  // Cenário: build sem URL da API (o /health relativo cairia no Nginx do próprio frontend).
  // Objetivo: não chamar nada.
  it('should not call anything when the API base URL is empty', () => {
    // Arrange
    const { service, http } = setup({ apiBaseUrl: '  ' });

    // Act
    service.warmUp();

    // Assert
    expect(http.match(() => true)).toHaveLength(0);
    http.verify();
  });

  // Cenário: URL da API com barra final e warmUp chamado duas vezes na mesma página.
  // Objetivo: montar a URL sem barra dupla e disparar uma única requisição.
  it('should normalize the base URL and fire only once per page', () => {
    // Arrange
    const { service, http } = setup({ apiBaseUrl: `${API_BASE}/` });

    // Act
    service.warmUp();
    service.warmUp();

    // Assert
    const requests = http.match(() => true);
    expect(requests).toHaveLength(1);
    expect(requests[0].request.url).toBe(HEALTH_URL);
    requests[0].flush('Healthy');
    http.verify();
  });

  // Cenário: aquecimento transparente.
  // Objetivo: não passar pelos interceptors (auth e avisos de manutenção do banner).
  it('should bypass the HTTP interceptors', () => {
    // Arrange
    const { service, http } = setup();

    // Act
    service.warmUp();
    http.expectOne(HEALTH_URL).flush('', { status: 503, statusText: 'Service Unavailable' });

    // Assert
    expect(interceptorCalls).toBe(0);
  });

  // Cenário: storage indisponível ao gravar a data.
  // Objetivo: absorver a falha sem lançar erro.
  it('should swallow storage failures when storing the timestamp', () => {
    // Arrange
    const { service, http, storage } = setup();
    jest.spyOn(storage, 'setLocal').mockImplementation(() => {
      throw new Error('quota');
    });

    // Act
    service.warmUp();

    // Assert
    expect(() => http.expectOne(HEALTH_URL).flush('Healthy')).not.toThrow();
  });

  // Cenário: API respondeu 200.
  // Objetivo: log de sucesso em info com selo colorido (%c) e o próximo intervalo legível.
  it('should log a styled success message', () => {
    // Arrange
    const { service, http } = setup();

    // Act
    service.warmUp();
    http.expectOne(HEALTH_URL).flush('Healthy');

    // Assert
    expect(logger.info).toHaveBeenCalledTimes(1);
    const [message, ...styles] = logger.info.mock.calls[0] as string[];
    expect(message).toContain('%cKCM');
    expect(message).toContain('API is awake');
    expect(message).toContain('20 min');
    expect(styles).toHaveLength(4);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  // Cenário: API inalcançável (status 0) ou ainda subindo (503).
  // Objetivo: log de aviso em warn, explicando a causa provável e a URL, sem erro.
  it.each([
    [0, 'API unreachable'],
    [503, 'API answered 503'],
  ])('should log a styled warning when the API answers %i', (status, expected) => {
    // Arrange
    const { service, http } = setup();

    // Act
    service.warmUp();
    http.expectOne(HEALTH_URL).flush('', { status, statusText: 'x' });

    // Assert
    expect(logger.warn).toHaveBeenCalledTimes(1);
    const [message] = logger.warn.mock.calls[0] as string[];
    expect(message).toContain(expected);
    expect(message).toContain(HEALTH_URL);
    expect(logger.info).not.toHaveBeenCalled();
  });

  // Cenário: chamada pulada (desligado, sem URL ou intervalo ainda válido).
  // Objetivo: log discreto em debug com o motivo.
  it.each([
    ['disabled', { enabled: false }, 'apiWarmup.enabled = false'],
    ['without API URL', { apiBaseUrl: '' }, 'no API base URL'],
  ])('should log a debug message when %s', (_label, options, expected) => {
    // Arrange
    const { service } = setup(options);

    // Act
    service.warmUp();

    // Assert
    expect(logger.debug).toHaveBeenCalledTimes(1);
    expect(logger.debug.mock.calls[0][0]).toContain(expected);
  });

  // Cenário: F5 dentro do intervalo.
  // Objetivo: log em debug dizendo que a API foi acordada há pouco.
  it('should log a debug message when the last success is recent', () => {
    // Arrange
    const { service, storage } = setup();
    storage.setLocal(API_WARMUP_LAST_SUCCESS_STORAGE_KEY, NOW - 1000);

    // Act
    service.warmUp();

    // Assert
    expect(logger.debug.mock.calls[0][0]).toContain('less than 20 min ago');
  });

  // Cenário: formatação de tempos para o log.
  // Objetivo: segundos abaixo de 1 min e minutos com 1 casa acima disso.
  it.each([
    [30_000, '30 s'],
    [1_200_000, '20 min'],
    [90_000, '1.5 min'],
  ])('should format %i ms as %s', (ms, expected) => {
    expect(formatMinutes(ms)).toBe(expected);
  });
});
