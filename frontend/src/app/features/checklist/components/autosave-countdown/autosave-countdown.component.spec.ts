import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AutosaveCountdownComponent } from './autosave-countdown.component';

describe('AutosaveCountdownComponent', () => {
  const NOW = new Date('2026-12-26T12:00:00.000Z').getTime();
  const LABEL = 'Próximo salvamento automático, se houver alteração';
  let fixture: ComponentFixture<AutosaveCountdownComponent>;

  const badge = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.autosave-countdown')!;

  const setNextSaveAt = async (nextSaveAt: number | null): Promise<void> => {
    fixture.componentRef.setInput('nextSaveAt', nextSaveAt);
    await fixture.whenStable();
  };

  const advance = async (ms: number): Promise<void> => {
    await jest.advanceTimersByTimeAsync(ms);
    await fixture.whenStable();
  };

  const setVisibility = async (state: DocumentVisibilityState): Promise<void> => {
    jest.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    document.dispatchEvent(new Event('visibilitychange'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    // Só o relógio e o intervalo são simulados: o agendador do Angular segue com os timers reais.
    jest.useFakeTimers({
      now: NOW,
      doNotFake: [
        'setTimeout',
        'clearTimeout',
        'setImmediate',
        'nextTick',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
      ],
    });
    await TestBed.configureTestingModule({
      imports: [AutosaveCountdownComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(AutosaveCountdownComponent);
    fixture.componentRef.setInput('label', LABEL);
    fixture.componentRef.setInput('ariaLabel', 'Próximo salvamento automático');
    await setNextSaveAt(null);
  });

  afterEach(() => {
    fixture.destroy();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // Cenário: há um próximo salvamento agendado.
  // Objetivo: a contagem segue o relógio em m:ss, com a explicação no title, como temporizador rotulado e sem anúncio.
  it('should count down in m:ss and never go below zero', async () => {
    // Arrange
    await setNextSaveAt(NOW + 62_000);
    expect(badge().textContent?.trim()).toBe('1:02');

    // Act
    await advance(20_000);

    // Assert
    expect(badge().textContent?.trim()).toBe('0:42');
    expect(badge().getAttribute('title')).toBe(LABEL);
    expect(badge().getAttribute('role')).toBe('timer');
    expect(badge().getAttribute('aria-label')).toBe('Próximo salvamento automático');
    expect(badge().getAttribute('aria-live')).toBe('off');

    // Act
    await advance(60_000);

    // Assert
    expect(badge().textContent?.trim()).toBe('0:00');
  });

  // Cenário: não há instante (salvando ou parado) e depois chega um novo.
  // Objetivo: a etiqueta fica no lugar, sem contar nem manter timer, e recomeça do novo instante.
  it('should keep a placeholder without a timer while there is no instant', async () => {
    // Arrange
    const clearSpy = jest.spyOn(globalThis, 'clearInterval');
    await setNextSaveAt(NOW + 42_000);

    // Act
    await setNextSaveAt(null);

    // Assert
    expect(badge().textContent?.trim()).toBe('–:––');
    expect(clearSpy).toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);

    // Act
    await setNextSaveAt(Date.now() + 42_000);

    // Assert
    expect(badge().textContent?.trim()).toBe('0:42');
  });

  // Cenário: a aba fica oculta e depois volta.
  // Objetivo: sem tique enquanto oculta e o valor certo, pelo relógio, ao voltar.
  it('should stop ticking while hidden and show the right value when visible again', async () => {
    // Arrange
    await setNextSaveAt(NOW + 42_000);

    // Act
    await setVisibility('hidden');

    // Assert
    expect(jest.getTimerCount()).toBe(0);

    // Act
    jest.setSystemTime(NOW + 30_000);
    await setVisibility('visible');

    // Assert
    expect(badge().textContent?.trim()).toBe('0:12');
  });

  // Cenário: o componente sai da tela durante a contagem.
  // Objetivo: nenhum timer sobra.
  it('should clear the timer and the listener on destroy', async () => {
    // Arrange
    const removeSpy = jest.spyOn(document, 'removeEventListener');
    await setNextSaveAt(NOW + 42_000);

    // Act
    fixture.destroy();

    // Assert
    expect(jest.getTimerCount()).toBe(0);
    expect(removeSpy).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });
});
