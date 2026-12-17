import { DestroyRef, DOCUMENT, inject, Injectable, InjectionToken } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { environment } from '../../../environments/environment';
import { absoluteUrl, normalizeSiteUrl } from '../seo/seo-routes.config';

/** URL pública do site (base de canonical, `og:url` e imagens sociais). */
export const SEO_SITE_URL = new InjectionToken<string>('SEO_SITE_URL', {
  providedIn: 'root',
  factory: () => environment.siteUrl,
});

/** Caminho da imagem de compartilhamento, relativo à URL do site. */
export const SEO_SOCIAL_IMAGE_PATH = '/og-image.png';

const CANONICAL_SELECTOR = 'link[rel="canonical"]';
const OG_LOCALE_ALTERNATE = 'og:locale:alternate';
const DESCRIPTION_TAGS: Record<string, { name: string } | { property: string }> = {
  'name="description"': { name: 'description' },
  'property="og:description"': { property: 'og:description' },
  'name="twitter:description"': { name: 'twitter:description' },
};
const DESCRIPTION_SELECTORS = Object.keys(DESCRIPTION_TAGS);
const SEO_LOCALES = ['pt_BR', 'en_US', 'es_ES'] as const;

/** Dados aplicados ao `<head>` a cada navegação ou troca de idioma. */
export interface SeoMetaUpdate {
  /** Title já localizado (para `og:title` e `twitter:title`). */
  readonly title: string;
  /** Description localizada; `null` volta ao valor original do `index.html` (rotas noindex). */
  readonly description: string | null;
  /** Caminho da página: canonical (indexável) e `og:url`. Sem query nem hash. */
  readonly path: string;
  /** `false` aplica `noindex` e remove o canonical. */
  readonly indexable: boolean;
  /** Idioma ativo no formato BCP 47 (`pt-BR`). */
  readonly lang: string;
}

/** Nome da meta tag de indexação. */
export const ROBOTS_META_NAME = 'robots';
/** Valor aplicado nas páginas de status (404, 403, erro grave) para não serem indexadas. */
export const ROBOTS_NOINDEX_CONTENT = 'noindex, nofollow';
/** Valor padrão do `index.html`, usado quando a tag não existe ao aplicar o `noindex`. */
export const ROBOTS_DEFAULT_CONTENT = 'index, follow';

/**
 * Controla a meta tag `robots` em runtime. Guarda o valor original do `index.html` antes do `noindex`
 * e o restaura ao sair da página, para que a próxima rota indexável não herde `noindex`.
 */
@Injectable({ providedIn: 'root' })
export class SeoMetaService {
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly siteUrl = normalizeSiteUrl(inject(SEO_SITE_URL));
  /** Valor original da tag `robots`; `null` enquanto o `noindex` não está aplicado. */
  private originalRobots: string | null = null;
  /** Descriptions originais do `index.html`, capturadas na primeira chamada de `update`. */
  private originalDescriptions: Record<string, string | undefined> | null = null;

  /** Aplica `noindex, nofollow`, preservando o valor original apenas na primeira chamada. */
  setNoIndex(): void {
    // Valor vazio na tag também cai no padrão (por isso `||`, e não `??`, na leitura).
    this.originalRobots ??=
      this.meta.getTag(`name="${ROBOTS_META_NAME}"`)?.content?.trim() || ROBOTS_DEFAULT_CONTENT;
    this.meta.updateTag({ name: ROBOTS_META_NAME, content: ROBOTS_NOINDEX_CONTENT });
  }

  /** Restaura o valor original da tag `robots`; sem efeito se o `noindex` não foi aplicado. */
  restoreRobots(): void {
    if (this.originalRobots === null) {
      return;
    }
    this.meta.updateTag({ name: ROBOTS_META_NAME, content: this.originalRobots });
    this.originalRobots = null;
  }

  /**
   * Aplica `noindex` e agenda a restauração no destroy. Chamar no construtor da página
   * (contexto de injeção) ou informar o `DestroyRef` explicitamente.
   */
  applyNoIndex(destroyRef: DestroyRef = inject(DestroyRef)): void {
    this.setNoIndex();
    destroyRef.onDestroy(() => this.restoreRobots());
  }

  /**
   * Atualiza description, canonical, Open Graph, Twitter Card e robots sem duplicar tags (`updateTag` e um único
   * `<link rel="canonical">`). Páginas `noindex` não emitem canonical.
   */
  update(data: SeoMetaUpdate): void {
    const pageUrl = absoluteUrl(this.siteUrl, data.path);
    const imageUrl = `${this.siteUrl}${SEO_SOCIAL_IMAGE_PATH}`;

    this.captureOriginalDescriptions();
    this.applyDescription(data.description);
    this.meta.updateTag({ property: 'og:title', content: data.title });
    this.meta.updateTag({ name: 'twitter:title', content: data.title });
    this.meta.updateTag({ property: 'og:url', content: pageUrl });
    this.meta.updateTag({ property: 'og:image', content: imageUrl });
    this.meta.updateTag({ name: 'twitter:image', content: imageUrl });
    this.updateLocale(data.lang);

    if (data.indexable) {
      this.setCanonical(pageUrl);
      if (this.originalRobots === null) {
        this.meta.updateTag({ name: ROBOTS_META_NAME, content: ROBOTS_DEFAULT_CONTENT });
      }
    } else {
      this.removeCanonical();
      this.meta.updateTag({ name: ROBOTS_META_NAME, content: ROBOTS_NOINDEX_CONTENT });
    }
  }

  private captureOriginalDescriptions(): void {
    if (this.originalDescriptions !== null) {
      return;
    }
    this.originalDescriptions = {};
    for (const selector of DESCRIPTION_SELECTORS) {
      this.originalDescriptions[selector] = this.meta.getTag(selector)?.content;
    }
  }

  /** Aplica a description; `null` restaura o valor original do `index.html` (quando existia). */
  private applyDescription(description: string | null): void {
    for (const selector of DESCRIPTION_SELECTORS) {
      const content = description || this.originalDescriptions?.[selector];
      if (content) {
        this.meta.updateTag({ ...DESCRIPTION_TAGS[selector], content });
      }
    }
  }

  /** `og:locale` do idioma ativo e `og:locale:alternate` dos demais. */
  private updateLocale(lang: string): void {
    const active = lang.replace('-', '_');
    this.meta.updateTag({ property: 'og:locale', content: active });
    while (this.meta.getTag(`property="${OG_LOCALE_ALTERNATE}"`)) {
      this.meta.removeTag(`property="${OG_LOCALE_ALTERNATE}"`);
    }
    this.meta.addTags(
      SEO_LOCALES.filter((locale) => locale !== active).map((locale) => ({
        property: OG_LOCALE_ALTERNATE,
        content: locale,
      })),
    );
  }

  private setCanonical(url: string): void {
    const links = this.document.head.querySelectorAll<HTMLLinkElement>(CANONICAL_SELECTOR);
    links.forEach((extra, index) => {
      if (index > 0) {
        extra.remove();
      }
    });
    const link = links[0] ?? this.document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', url);
    if (!link.parentNode) {
      this.document.head.appendChild(link);
    }
  }

  private removeCanonical(): void {
    this.document.head.querySelectorAll(CANONICAL_SELECTOR).forEach((link) => link.remove());
  }
}
