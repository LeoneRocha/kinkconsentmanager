import { TestBed } from '@angular/core/testing';
import { AppResilienceConfig, UI_BEHAVIOR_CONFIG } from '../config/ui-behavior.config';
import { NetworkStatusService } from './network-status.service';

describe('NetworkStatusService', () => {
  let service: NetworkStatusService;
  let cfg: AppResilienceConfig;

  beforeEach(() => {
    jest.useFakeTimers();
    TestBed.configureTestingModule({});
    service = TestBed.inject(NetworkStatusService);
    cfg = TestBed.inject(UI_BEHAVIOR_CONFIG).resilience;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  // Cenário: eventos offline e online do navegador.
  // Objetivo: offline liga o estado; online desliga e mostra o aviso de restaurada por tempo limitado.
  it('should track offline and show a temporary restored notice', () => {
    window.dispatchEvent(new Event('offline'));
    expect(service.offline()).toBe(true);

    window.dispatchEvent(new Event('online'));
    expect(service.offline()).toBe(false);
    expect(service.restored()).toBe(true);

    jest.advanceTimersByTime(cfg.connectionRestoredNoticeMs);
    expect(service.restored()).toBe(false);
  });

  // Cenário: falhas de rede consecutivas e depois uma resposta bem-sucedida.
  // Objetivo: manutenção só no limiar e zerada pelo sucesso.
  it('should flag maintenance after the unreachable threshold and clear on success', () => {
    for (let i = 0; i < cfg.apiUnreachableThreshold - 1; i++) {
      service.registerNetworkFailure();
    }
    expect(service.maintenance()).toBe(false);

    service.registerNetworkFailure();
    expect(service.maintenance()).toBe(true);

    service.registerApiSuccess();
    expect(service.maintenance()).toBe(false);
  });

  // Cenário: 503 explícito.
  // Objetivo: marcar manutenção.
  it('should flag maintenance on registerMaintenance', () => {
    service.registerMaintenance();
    expect(service.maintenance()).toBe(true);
  });

  // Cenário: 429 com Retry-After curto, ausente e acima do teto.
  // Objetivo: contagem regressiva em segundos, padrão quando ausente e limite máximo.
  it('should count down the rate limit using the default and the maximum cooldown', () => {
    service.registerRateLimit(3000);
    expect(service.rateLimitSecondsLeft()).toBe(3);
    jest.advanceTimersByTime(1000);
    expect(service.rateLimitSecondsLeft()).toBe(2);
    jest.advanceTimersByTime(2000);
    expect(service.rateLimitSecondsLeft()).toBe(0);

    service.registerRateLimit(null);
    expect(service.rateLimitSecondsLeft()).toBe(Math.ceil(cfg.rateLimitDefaultCooldownMs / 1000));

    service.registerRateLimit(cfg.rateLimitMaxCooldownMs * 10);
    expect(service.rateLimitSecondsLeft()).toBe(Math.ceil(cfg.rateLimitMaxCooldownMs / 1000));
  });

  // Cenário: sessão expirada em rota pública.
  // Objetivo: marcar e limpar o sinal.
  it('should mark and clear session expired', () => {
    service.markSessionExpired();
    expect(service.sessionExpired()).toBe(true);
    service.clearSessionExpired();
    expect(service.sessionExpired()).toBe(false);
  });

  // Cenário: destruição do injetor com timers e listeners ativos.
  // Objetivo: limpar timers e remover listeners sem atualizar o estado depois.
  it('should clean timers and listeners on destroy', () => {
    service.registerRateLimit(5000);
    TestBed.resetTestingModule();

    expect(jest.getTimerCount()).toBe(0);
  });
});
