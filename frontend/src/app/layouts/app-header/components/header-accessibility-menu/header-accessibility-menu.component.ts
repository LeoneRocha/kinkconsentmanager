import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  AccessibilityService,
  ContrastMode,
  FontScale,
  SpeechRate,
} from '../../../../core/services';
import { FONT_SCALE_PRESET_PERCENT } from '../../../../core/repositories/user-preferences.repository';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

interface SpeechRateOption {
  readonly value: SpeechRate;
  readonly labelKey: string;
  readonly tag: string;
}

interface FontScaleOption {
  readonly value: FontScale;
  readonly labelKey: string;
  readonly badge: string;
}

interface ContrastOption {
  readonly value: ContrastMode;
  readonly labelKey: string;
  readonly descriptionKey: string;
  readonly icon: string;
}

/**
 * Isolated accessibility and audiovisual controls button and panel in the topbar utilities.
 */
@Component({
  selector: 'app-header-accessibility-menu',
  imports: [FormsModule, MatSlideToggleModule, MatTooltipModule, SchemaTranslatePipe],
  templateUrl: './header-accessibility-menu.component.html',
  styleUrl: './header-accessibility-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderAccessibilityMenuComponent {
  protected readonly accessibility = inject(AccessibilityService);

  readonly isOpen = input<boolean>(false);
  readonly toggleRequested = output<void>();
  readonly closed = output<void>();

  protected readonly speechRates: readonly SpeechRateOption[] = [
    { value: 0.85, labelKey: 'accessibilitySpeechSlow', tag: '0.85x' },
    { value: 1, labelKey: 'accessibilitySpeechNormal', tag: '1x' },
    { value: 1.2, labelKey: 'accessibilitySpeechFast', tag: '1.2x' },
  ];

  protected readonly fontScales: readonly FontScaleOption[] = [
    { value: 'small', labelKey: 'accessibilityFontSmall', badge: 'A−' },
    { value: 'normal', labelKey: 'accessibilityFontNormal', badge: 'A' },
    { value: 'large', labelKey: 'accessibilityFontLarge', badge: 'A+' },
    { value: 'xlarge', labelKey: 'accessibilityFontXLarge', badge: 'A++' },
  ];

  protected readonly contrastModes: readonly ContrastOption[] = [
    {
      value: 'off',
      labelKey: 'accessibilityContrastOff',
      descriptionKey: 'accessibilityContrastOffDesc',
      icon: 'fa-circle',
    },
    {
      value: 'light',
      labelKey: 'accessibilityContrastLight',
      descriptionKey: 'accessibilityContrastLightDesc',
      icon: 'fa-circle-half-stroke',
    },
    {
      value: 'dark',
      labelKey: 'accessibilityContrastDark',
      descriptionKey: 'accessibilityContrastDarkDesc',
      icon: 'fa-eye-low-vision',
    },
  ];

  protected isFontPresetActive(scale: FontScale): boolean {
    return this.accessibility.fontScalePercent() === FONT_SCALE_PRESET_PERCENT[scale];
  }
}
