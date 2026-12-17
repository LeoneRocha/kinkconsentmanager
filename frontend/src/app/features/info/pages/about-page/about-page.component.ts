import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccessibilityService,
  I18nService,
  MascotEasterEggService,
} from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { DevilFigureComponent } from '../../../../shared/components/app-loading/devil-figure';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { joinInfoSpeechParts } from '../info-page-speech.util';

/** Duração máxima da micro-animação do gatilho (fallback caso `animationend` não dispare). */
const MASCOT_TRIGGER_FALLBACK_MS = 700;

@Component({
  selector: 'app-about-page',
  imports: [RouterLink, SchemaTranslatePipe, ReadAloudButtonComponent, DevilFigureComponent],
  templateUrl: './about-page.component.html',
  styleUrl: './about-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPageComponent {
  private readonly i18n = inject(I18nService);
  private readonly accessibility = inject(AccessibilityService);
  private readonly mascot = inject(MascotEasterEggService);
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private trigger: HTMLElement | null = null;

  /** Verdadeiro enquanto a micro-animação do gatilho do mascote roda. */
  protected readonly mascotAnimating = signal(false);

  protected readonly dashboardRoute = APP_ROUTE_COMMANDS.dashboard;
  protected readonly landingRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;
  protected readonly helpRoute = APP_ROUTE_COMMANDS.help;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearFallbackTimer());
  }

  /** Anima o ícone e abre o mascote ao fim; com movimento reduzido abre direto; ignora cliques durante a animação. */
  protected onMascotClick(event: Event): void {
    if (this.mascotAnimating()) {
      return;
    }
    this.trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    if (this.prefersReducedMotion()) {
      this.openMascot();
      return;
    }
    this.mascotAnimating.set(true);
    this.fallbackTimer = setTimeout(() => this.onMascotAnimationEnd(), MASCOT_TRIGGER_FALLBACK_MS);
  }

  /**
   * Atalho escondido: clicar no título da página também abre o mascote, sem animação de gatilho.
   * O caminho acessível por teclado continua sendo o ícone no fim da página.
   */
  protected onTitleClick(): void {
    if (this.mascotAnimating()) {
      return;
    }
    this.trigger = null;
    this.openMascot();
  }

  /** `animationend` das animações internas do diabinho também borbulha: só vale o do próprio botão. */
  protected onMascotAnimationEnd(event?: AnimationEvent): void {
    if (!this.mascotAnimating() || (event && event.target !== event.currentTarget)) {
      return;
    }
    this.clearFallbackTimer();
    this.mascotAnimating.set(false);
    this.openMascot();
  }

  private openMascot(): void {
    this.mascot.open(this.trigger);
  }

  private clearFallbackTimer(): void {
    if (this.fallbackTimer !== null) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  private prefersReducedMotion(): boolean {
    return (
      this.accessibility.reducedMotion() ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  protected speechForHeader(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutPageTitle'),
      this.i18n.translateUi('aboutPageSubtitle'),
    );
  }

  protected speechForMission(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutMissionTitle'),
      this.i18n.translateUi('aboutMissionBody'),
    );
  }

  protected speechForTools(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutToolsTitle'),
      this.i18n.translateUi('aboutToolsBody'),
    );
  }

  protected speechForPractice(): string {
    return joinInfoSpeechParts(
      this.i18n.translateUi('aboutPracticeTitle'),
      this.i18n.translateUi('aboutPracticeBody'),
    );
  }

  protected speechForClosing(): string {
    return this.i18n.translateUi('aboutClosing');
  }
}
