import { effect, inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { findRouteSeo } from '../seo/seo-routes.config';
import { I18nService } from './i18n.service';

/** Title padrão quando a rota não define nenhum. */
export const SEO_DEFAULT_TITLE = 'Kink Consent Manager';

/**
 * `TitleStrategy` localizada: usa a chave i18n de `data.seo.titleKey` quando a rota a define; senão, o `title`
 * estático da rota (`APP_ROUTE_TITLES`). Reaplica o title ao trocar de idioma ou ao chegar as traduções.
 */
@Injectable({ providedIn: 'root' })
export class SeoTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly i18n = inject(I18nService);
  private readonly lastSnapshot = signal<RouterStateSnapshot | null>(null);

  constructor() {
    super();
    // `translateUi` lê os signals de idioma e revisão: o efeito reaplica o title ao trocar o idioma.
    effect(() => this.apply());
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.lastSnapshot.set(snapshot);
    this.apply();
  }

  /** Title final da rota: chave i18n (se traduzida) ou título estático. */
  resolveTitle(snapshot: RouterStateSnapshot): string {
    const key = findRouteSeo(snapshot.root)?.titleKey;
    if (key) {
      const translated = this.i18n.translateUi(key);
      if (translated !== `ui.${key}`) {
        return translated;
      }
    }
    return this.buildTitle(snapshot) ?? SEO_DEFAULT_TITLE;
  }

  private apply(): void {
    const snapshot = this.lastSnapshot();
    if (snapshot) {
      this.title.setTitle(this.resolveTitle(snapshot));
    }
  }
}
