import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Renderer2,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { normalizeAllowedTallyEmbedUrl } from '../../utils/tally-embed-url.util';

@Component({
  selector: 'app-support-tally-embed',
  imports: [SchemaTranslatePipe],
  templateUrl: './support-tally-embed.component.html',
  styleUrl: './support-tally-embed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportTallyEmbedComponent {
  private readonly renderer = inject(Renderer2);
  private readonly frameRef = viewChild<ElementRef<HTMLIFrameElement>>('tallyFrame');

  readonly embedUrl = input.required<string>();
  readonly testId = input<string>('support-feedback-tally-embed');

  protected readonly allowedUrl = computed<string | null>(() =>
    normalizeAllowedTallyEmbedUrl(this.embedUrl()),
  );

  constructor() {
    effect(() => {
      const frame = this.frameRef()?.nativeElement;
      const url = this.allowedUrl();
      if (frame && url) {
        this.renderer.setAttribute(frame, 'src', url);
      }
    });
  }
}
