import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { I18nService } from '../../../../core/services/i18n.service';
import { SeoMetaService } from '../../../../core/services/seo-meta.service';
import { UiFeedbackHostService } from '../../../../core/services/ui-feedback-host.service';
import { AppMascotComponent } from '../../../../shared/components/app-mascot';
import { SchemaTranslatePipe } from '../../../../shared/pipes';

/** Formato aceito do código de suporte; qualquer outro valor da query é descartado. */
export const FATAL_ERROR_CODE_PATTERN = /^KCM-[A-Z0-9-]{4,40}$/;

/** Página de erro grave: exibe o código de suporte (se válido) e oferece tentar de novo e copiar o código. */
@Component({
  selector: 'app-fatal-error-page',
  imports: [RouterLink, SchemaTranslatePipe, AppMascotComponent],
  templateUrl: './fatal-error-page.component.html',
  styleUrl: './fatal-error-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FatalErrorPageComponent {
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');

  protected readonly homeRoute = APP_ROUTE_COMMANDS.landing;
  protected readonly code: string | null = this.readCode(
    inject(ActivatedRoute).snapshot.queryParamMap.get('code'),
  );

  constructor() {
    // Defesa em profundidade: o noindex principal vem do `data.seo` da rota.
    inject(SeoMetaService).applyNoIndex();
    // Ao abrir a página o foco vai ao h1 (o shell não move o foco no roteamento).
    afterNextRender(() => this.title()?.nativeElement.focus());
  }

  protected reload(): void {
    globalThis.location.reload();
  }

  protected async copyCode(): Promise<void> {
    if (!this.code) {
      return;
    }
    try {
      await globalThis.navigator.clipboard.writeText(this.code);
      this.feedback.success(this.i18n.translateUi('statusCodeCopied'));
    } catch {
      // Clipboard indisponível ou negado: falha silenciosa.
    }
  }

  private readCode(raw: string | null): string | null {
    return raw !== null && FATAL_ERROR_CODE_PATTERN.test(raw) ? raw : null;
  }
}
