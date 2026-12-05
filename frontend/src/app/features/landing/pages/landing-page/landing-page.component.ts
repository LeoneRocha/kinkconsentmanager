import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import { SchemaTranslatePipe } from '../../../../shared/pipes';
import { LANDING_MEDIA, LandingMediaSlot } from '../../landing-media.config';

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, SchemaTranslatePipe],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingPageComponent {
  protected readonly media = LANDING_MEDIA;
  protected readonly signUpRoute = APP_ROUTE_COMMANDS.signUp;
  protected readonly checklistRoute = APP_ROUTE_COMMANDS.checklist;
  protected readonly downloadRoute = APP_ROUTE_COMMANDS.download;
  protected readonly privacyRoute = APP_ROUTE_COMMANDS.privacy;

  protected readonly failedSlots = signal<ReadonlySet<LandingMediaSlot>>(new Set());

  protected isMediaFailed(slot: LandingMediaSlot): boolean {
    return this.failedSlots().has(slot);
  }

  protected onMediaError(slot: LandingMediaSlot): void {
    const next = new Set(this.failedSlots());
    next.add(slot);
    this.failedSlots.set(next);
  }
}
