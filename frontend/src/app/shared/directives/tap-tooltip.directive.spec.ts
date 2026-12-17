import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { UI_BEHAVIOR_CONFIG, UiBehaviorConfig } from '../../core/config/ui-behavior.config';
import uiBehaviorJson from '../../core/config/ui-behavior.json';
import { TapTooltipDirective } from './tap-tooltip.directive';

const DISPLAY_MS = 5000;

@Component({
  imports: [TapTooltipDirective],
  template: `
    <a class="link" href="#home" (click)="linkClicks = linkClicks + 1; $event.preventDefault()">
      <img
        class="icon"
        alt="brand"
        title="Kink Consent Manager"
        [appTapTooltip]="message()"
        [tapTooltipDisplayMs]="customMs()"
        tapTooltipPosition="above"
      />
    </a>
  `,
})
class HostComponent {
  readonly message = signal<string | null>('Pride Month');
  readonly customMs = signal<number | null>(null);
  linkClicks = 0;
}

describe('TapTooltipDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let tooltip: MatTooltip;
  let icon: HTMLElement;

  beforeEach(async () => {
    const config: UiBehaviorConfig = {
      ...(uiBehaviorJson as UiBehaviorConfig),
      uiMotion: {
        ...(uiBehaviorJson as UiBehaviorConfig).uiMotion,
        tapTooltipDisplayMs: DISPLAY_MS,
      },
    };
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [{ provide: UI_BEHAVIOR_CONFIG, useValue: config }],
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const debugIcon = fixture.debugElement.query(By.css('.icon'));
    tooltip = debugIcon.injector.get(MatTooltip);
    icon = debugIcon.nativeElement as HTMLElement;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // Cenário: elemento renderizado, sem clique.
  // Objetivo: tooltip do Material desligado (vale o title nativo) e sem gestos de toque.
  it('should start disabled with touch gestures off and the given message and position', () => {
    // Assert
    expect(tooltip.disabled).toBe(true);
    expect(tooltip.touchGestures).toBe('off');
    expect(tooltip.message).toBe('Pride Month');
    expect(tooltip.position).toBe('above');
  });

  // Cenário: toque/clique no ícone (celular sem hover).
  // Objetivo: abrir o tooltip na hora sem impedir o clique do link pai.
  it('should show the tooltip on click and let the click reach the parent link', () => {
    // Arrange
    const show = jest.spyOn(tooltip, 'show');

    // Act
    icon.click();

    // Assert
    expect(tooltip.disabled).toBe(false);
    expect(show).toHaveBeenCalledWith(0);
    expect(fixture.componentInstance.linkClicks).toBe(1);
  });

  // Cenário: tooltip aberto por clique.
  // Objetivo: sumir sozinho depois de uiMotion.tapTooltipDisplayMs, voltando a ficar desligado.
  it('should hide after the configured display time', () => {
    // Arrange
    icon.click();

    // Act
    jest.advanceTimersByTime(DISPLAY_MS - 1);
    const stillVisible = tooltip.disabled === false;
    jest.advanceTimersByTime(1);

    // Assert
    expect(stillVisible).toBe(true);
    expect(tooltip.disabled).toBe(true);
  });

  // Cenário: no desktop, a pessoa clica e tira o mouse logo em seguida.
  // Objetivo: o tooltip continua visível até completar o tempo configurado, contado do clique.
  it('should keep the tooltip visible after mouseleave until the display time ends', () => {
    // Arrange
    const isVisible = (): boolean =>
      (tooltip as unknown as { _isTooltipVisible(): boolean })._isTooltipVisible();
    icon.click();
    icon.dispatchEvent(new MouseEvent('mouseenter'));
    jest.advanceTimersByTime(0);

    // Act
    icon.dispatchEvent(new MouseEvent('mouseleave'));
    jest.advanceTimersByTime(DISPLAY_MS - 1);
    const visibleBeforeDeadline = isVisible();
    jest.advanceTimersByTime(1);

    // Assert
    expect(visibleBeforeDeadline).toBe(true);
    expect(tooltip.disabled).toBe(true);
    expect(tooltip.hideDelay).toBe(0);
  });

  // Cenário: segundo toque antes de o tooltip sumir.
  // Objetivo: reiniciar a contagem a partir do último toque.
  it('should restart the countdown on a new click', () => {
    // Arrange
    icon.click();
    jest.advanceTimersByTime(DISPLAY_MS - 1000);

    // Act
    icon.click();
    jest.advanceTimersByTime(DISPLAY_MS - 1);

    // Assert
    expect(tooltip.disabled).toBe(false);
    jest.advanceTimersByTime(1);
    expect(tooltip.disabled).toBe(true);
  });

  // Cenário: tempo customizado no input.
  // Objetivo: usar o valor do input no lugar do padrão do JSON.
  it('should honor a custom display time', () => {
    // Arrange
    fixture.componentInstance.customMs.set(1000);
    fixture.detectChanges();

    // Act
    icon.click();
    jest.advanceTimersByTime(1000);

    // Assert
    expect(tooltip.disabled).toBe(true);
  });

  // Cenário: mensagem vazia ou nula.
  // Objetivo: não abrir nada.
  it.each([null, '   '])('should not show anything when the message is %p', (message) => {
    // Arrange
    fixture.componentInstance.message.set(message);
    fixture.detectChanges();
    const show = jest.spyOn(tooltip, 'show');

    // Act
    icon.click();

    // Assert
    expect(show).not.toHaveBeenCalled();
    expect(tooltip.disabled).toBe(true);
  });

  // Cenário: componente destruído com o tooltip aberto.
  // Objetivo: limpar o temporizador sem erro.
  it('should clear the pending timer on destroy', () => {
    // Arrange
    icon.click();
    const clearTimeoutSpy = jest.spyOn(globalThis, 'clearTimeout');

    // Act
    fixture.destroy();

    // Assert
    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(() => jest.advanceTimersByTime(DISPLAY_MS)).not.toThrow();
  });
});
