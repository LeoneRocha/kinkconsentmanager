import { TestBed } from '@angular/core/testing';
import { UI_BEHAVIOR_CONFIG, UiBehaviorConfig } from '../config/ui-behavior.config';
import uiBehaviorJson from '../config/ui-behavior.json';
import { LoadingEasterEggService } from './loading-easter-egg.service';

const TEST_EASTER_EGG_DURATION_MS = 500;
const TEST_UI_BEHAVIOR_CONFIG: UiBehaviorConfig = {
  ...uiBehaviorJson,
  loading: {
    ...uiBehaviorJson.loading,
    mode: 'sober',
    easterEggDurationMs: TEST_EASTER_EGG_DURATION_MS,
  },
};

describe('LoadingEasterEggService', () => {
  let service: LoadingEasterEggService;

  beforeEach(() => {
    jest.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [{ provide: UI_BEHAVIOR_CONFIG, useValue: TEST_UI_BEHAVIOR_CONFIG }],
    });
    service = TestBed.inject(LoadingEasterEggService);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // Cenário: duplo clique na marca aciona o easter egg.
  // Objetivo: ligar o overlay e desligá-lo sozinho após a duração configurada.
  it('should show on trigger and hide after the configured duration', () => {
    service.trigger();
    expect(service.visible()).toBe(true);

    jest.advanceTimersByTime(TEST_EASTER_EGG_DURATION_MS - 1);
    expect(service.visible()).toBe(true);

    jest.advanceTimersByTime(1);
    expect(service.visible()).toBe(false);
  });

  // Cenário: novo acionamento durante o período ativo.
  // Objetivo: reiniciar o timer em vez de desligar no prazo original.
  it('should restart the timer when triggered again while visible', () => {
    service.trigger();
    jest.advanceTimersByTime(TEST_EASTER_EGG_DURATION_MS * 0.6);
    service.trigger();
    jest.advanceTimersByTime(TEST_EASTER_EGG_DURATION_MS * 0.6);
    expect(service.visible()).toBe(true);

    jest.advanceTimersByTime(TEST_EASTER_EGG_DURATION_MS * 0.4);
    expect(service.visible()).toBe(false);
  });

  // Cenário: usuário fecha o overlay antes do fim.
  // Objetivo: desligar imediatamente e cancelar o timer pendente.
  it('should hide immediately on dismiss and cancel the pending timer', () => {
    service.trigger();
    service.dismiss();
    expect(service.visible()).toBe(false);
    expect(jest.getTimerCount()).toBe(0);
  });

  // Cenário: serviço destruído com o overlay ativo.
  // Objetivo: limpar o timer pendente.
  it('should clear the pending timer when the injector is destroyed', () => {
    service.trigger();
    TestBed.resetTestingModule();
    expect(jest.getTimerCount()).toBe(0);
  });
});
