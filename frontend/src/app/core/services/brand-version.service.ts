import { computed, inject, Injectable } from '@angular/core';
import { BrandVersionId, resolveBrandVersionId } from './brand-version.config';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';

/** Versão do desenho da marca (header e rodapé) para a data local; muda só ao recarregar, como o tooltip. */
@Injectable({ providedIn: 'root' })
export class BrandVersionService {
  private readonly clock = inject(LOADING_TAGLINE_CLOCK);

  /** Versão da marca do dia. */
  readonly version = computed<BrandVersionId>(() => resolveBrandVersionId(this.clock()));
}
