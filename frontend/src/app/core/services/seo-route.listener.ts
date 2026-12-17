import { DestroyRef, effect, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { findRouteSeo, normalizePath, pathFromUrl } from '../seo/seo-routes.config';
import { I18nService } from './i18n.service';
import { SeoMetaService } from './seo-meta.service';
import { SeoTitleStrategy } from './seo-title.strategy';

/**
 * Aplica o SEO do `<head>` (description, canonical, Open Graph, Twitter e robots) a partir de `data.seo` da rota
 * ativa, a cada `NavigationEnd` e a cada troca de idioma. Rotas sem `data.seo` são tratadas como `noindex`.
 */
@Injectable({ providedIn: 'root' })
export class SeoRouteListener {
  private readonly router = inject(Router);
  private readonly seoMeta = inject(SeoMetaService);
  private readonly i18n = inject(I18nService);
  private readonly titleStrategy = inject(SeoTitleStrategy);

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe(() => this.apply());
    // `currentLang` e `translateUi` são signals: o efeito reaplica o SEO ao trocar o idioma ou chegar as traduções.
    effect(() => {
      this.i18n.currentLang();
      this.apply();
    });
  }

  /** Aplica o SEO da rota ativa; sem navegação concluída, não faz nada. */
  apply(): void {
    if (!this.router.navigated) {
      return;
    }
    const snapshot = this.router.routerState.snapshot;
    const seo = findRouteSeo(snapshot.root);
    const indexable = seo?.indexable === true;
    const descriptionKey = seo?.descriptionKey;
    const translated = descriptionKey ? this.i18n.translateUi(descriptionKey) : null;
    this.seoMeta.update({
      title: this.titleStrategy.resolveTitle(snapshot),
      description: translated !== null && translated !== `ui.${descriptionKey}` ? translated : null,
      path: indexable && seo?.path ? normalizePath(seo.path) : pathFromUrl(snapshot.url),
      indexable,
      lang: this.i18n.currentLang(),
    });
  }
}
