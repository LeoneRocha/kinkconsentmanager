import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  AccessibilityService,
  PwaInstallService,
  TermsAcceptanceRedirectService,
} from './core/services';
import {
  AppAccessibilityOverlayComponent,
  AppFooterComponent,
  AppHeaderComponent,
} from './layouts';
import { AppImportLoadingOverlayComponent, AppToastContainerComponent } from './shared/components';
import { SchemaTranslatePipe } from './shared/pipes';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    SchemaTranslatePipe,
    AppHeaderComponent,
    AppFooterComponent,
    AppAccessibilityOverlayComponent,
    AppToastContainerComponent,
    AppImportLoadingOverlayComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(focusin)': 'onFocusIn($event)',
    '(mouseover)': 'onMouseOver($event)',
  },
})
export class App {
  private readonly accessibility = inject(AccessibilityService);
  /** Eager listen for Chrome/Edge install prompt while the shell is alive. */
  private readonly pwaInstall = inject(PwaInstallService);
  /** Ativa o redirecionamento ao aceite dos Termos quando a sessão chega tarde. */
  private readonly termsRedirect = inject(TermsAcceptanceRedirectService);

  protected onFocusIn(event: FocusEvent): void {
    if (event.target instanceof Element) {
      this.accessibility.announceElement(event.target);
    }
  }

  protected onMouseOver(event: MouseEvent): void {
    // Hover TTS only when “Leitura em voz alta automática” is enabled.
    if (!this.accessibility.audioAssistEnabled() || !(event.target instanceof Element)) {
      return;
    }
    this.accessibility.announceHoveredElement(event.target);
  }
}
