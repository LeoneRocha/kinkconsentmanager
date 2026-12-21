import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UI_BEHAVIOR_CONFIG } from '../../core/config/ui-behavior.config';
import { APP_ROUTE_COMMANDS } from '../../core/routes';
import {
  AuthService,
  BrandCampaignService,
  BrandVersionService,
  LoadingEasterEggService,
} from '../../core/services';
import { DevilFigureComponent } from '../../shared/components/app-loading/devil-figure';
import { BrandMarkComponent } from '../../shared/components/brand-mark';
import { TapTooltipDirective } from '../../shared/directives';
import { SchemaTranslatePipe } from '../../shared/pipes';
import { HeaderPrimaryNavComponent, HeaderUtilitiesComponent } from './components';

@Component({
  selector: 'app-header',
  imports: [
    RouterLink,
    SchemaTranslatePipe,
    HeaderUtilitiesComponent,
    HeaderPrimaryNavComponent,
    DevilFigureComponent,
    BrandMarkComponent,
    TapTooltipDirective,
  ],
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly easterEgg = inject(LoadingEasterEggService);
  protected readonly campaignText = inject(BrandCampaignService).campaignText;
  protected readonly brandVersion = inject(BrandVersionService).version;
  private readonly utilities = viewChild(HeaderUtilitiesComponent);
  private readonly uiBehavior = inject(UI_BEHAVIOR_CONFIG);
  private pendingHomeNavigation: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancelPendingHomeNavigation());
  }

  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly mobileNavOpen = signal(false);

  protected readonly isAuthenticated = computed<boolean>(() => this.auth.user() !== null);

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.mobileNavOpen()) {
      this.closeMobileNav();
    }
  }

  protected toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
    if (this.mobileNavOpen()) {
      this.utilities()?.closePopovers();
    }
  }

  protected closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  /** Easter egg: duplo clique na marca exibe o loading animado em tela cheia, sem navegar. */
  protected onBrandDoubleClick(): void {
    this.cancelPendingHomeNavigation();
    this.easterEgg.trigger();
  }

  protected onNavigateHome(event: MouseEvent): void {
    this.utilities()?.closePopovers();
    this.closeMobileNav();
    if (
      event.button === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      // Teclado (detail 0) navega na hora. Clique de mouse (detail 1) espera a janela de duplo
      // clique; o segundo clique (detail >= 2) cancela a navegação para o easter egg assumir.
      if (event.detail >= 2) {
        this.cancelPendingHomeNavigation();
        return;
      }
      if (event.detail === 0) {
        this.navigateHome();
        return;
      }
      this.cancelPendingHomeNavigation();
      this.pendingHomeNavigation = setTimeout(() => {
        this.pendingHomeNavigation = null;
        this.navigateHome();
      }, this.uiBehavior.loading.brandDoubleClickWindowMs);
    }
  }

  private navigateHome(): void {
    void this.router.navigate(this.homeRoute);
  }

  private cancelPendingHomeNavigation(): void {
    if (this.pendingHomeNavigation !== null) {
      clearTimeout(this.pendingHomeNavigation);
      this.pendingHomeNavigation = null;
    }
  }
}
