import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BrandVersionId } from '../../../core/services/brand-version.config';
import { BRAND_MARK_VIEW_BOX, resolveBrandMarkLayout } from './brand-mark.config';
import {
  BrandChristmasHatComponent,
  BrandFlagComponent,
  BrandHeartScepterComponent,
  BrandLeatherCapComponent,
  BrandPartyHatComponent,
  BrandRibbonComponent,
  BrandTridentComponent,
  BrandUmbrellaComponent,
  BrandWitchHatComponent,
} from './pieces';

/** Contador para ids únicos de gradiente por instância (evita colisão de `url(#id)` no DOM). */
let nextInstanceId = 0;

/**
 * Marca do header e do rodapé: diabinho estático com o acessório da versão (data comemorativa) escolhida.
 * Componente de apresentação: não injeta serviço; quem usa passa a versão (ver `BrandVersionService`).
 * O desenho é decorativo (`aria-hidden`); o nome acessível fica no link que o contém.
 */
@Component({
  selector: 'app-brand-mark',
  imports: [
    BrandTridentComponent,
    BrandChristmasHatComponent,
    BrandPartyHatComponent,
    BrandWitchHatComponent,
    BrandLeatherCapComponent,
    BrandHeartScepterComponent,
    BrandFlagComponent,
    BrandRibbonComponent,
    BrandUmbrellaComponent,
  ],
  templateUrl: './brand-mark.component.svg',
  styleUrl: './brand-mark.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-brand-version]': 'resolved().id',
  },
})
export class BrandMarkComponent {
  /** Versão do desenho; valor desconhecido cai em `default`. */
  readonly version = input<BrandVersionId>('default');

  private readonly instanceId = nextInstanceId++;
  protected readonly gradientId = `app-brand-mark-g-${this.instanceId}`;
  protected readonly gradientRef = `url(#${this.gradientId})`;
  protected readonly viewBox = BRAND_MARK_VIEW_BOX;
  protected readonly resolved = computed(() => resolveBrandMarkLayout(this.version()));
  protected readonly layout = computed(() => this.resolved().layout);
}
