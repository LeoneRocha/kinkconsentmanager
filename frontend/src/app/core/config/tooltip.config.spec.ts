import { Platform } from '@angular/cdk/platform';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatTooltipModule } from '@angular/material/tooltip';
import { appConfig } from '../../app.config';
import { TOOLTIP_DEFAULT_OPTIONS_PROVIDER } from './tooltip.config';

@Component({
  selector: 'app-tooltip-host',
  imports: [MatTooltipModule],
  template: '<button type="button" matTooltip="hint">option</button>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TooltipHostComponent {}

describe('TOOLTIP_DEFAULT_OPTIONS_PROVIDER', () => {
  // Cenário: aparelho só de toque (Android) com um botão que tem tooltip.
  // Objetivo: o Material não pode travar a rolagem nem a seleção no elemento.
  it('should not block native touch gestures on tooltip triggers', async () => {
    // Arrange
    TestBed.configureTestingModule({
      providers: [
        TOOLTIP_DEFAULT_OPTIONS_PROVIDER,
        { provide: Platform, useValue: { ANDROID: true, IOS: false, isBrowser: true } },
      ],
    });
    const fixture = TestBed.createComponent(TooltipHostComponent);

    // Act
    await fixture.whenStable();

    // Assert
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.style.touchAction).not.toBe('none');
    expect(button.style.userSelect).not.toBe('none');
  });

  // Cenário: configuração raiz da aplicação.
  // Objetivo: os padrões valem para todos os tooltips.
  it('should be registered in the application config', () => {
    // Assert
    expect(appConfig.providers).toContain(TOOLTIP_DEFAULT_OPTIONS_PROVIDER);
  });
});
