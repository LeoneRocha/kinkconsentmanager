import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { isAllowedTallyEmbedUrl } from '../../utils/tally-embed-url.util';

@Component({
  selector: 'app-support-tally-embed',
  imports: [SchemaTranslatePipe],
  templateUrl: './support-tally-embed.component.html',
  styleUrl: './support-tally-embed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportTallyEmbedComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly embedUrl = input.required<string>();
  readonly testId = input<string>('support-feedback-tally-embed');

  protected readonly allowedUrl = computed(() => {
    const raw = this.embedUrl().trim();
    return isAllowedTallyEmbedUrl(raw) ? raw : null;
  });

  protected readonly safeUrl = computed<SafeResourceUrl | null>(() => {
    const allowed = this.allowedUrl();
    if (!allowed) {
      return null;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(allowed);
  });
}
