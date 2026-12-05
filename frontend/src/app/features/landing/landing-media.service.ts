import { Injectable, signal } from '@angular/core';
import { LANDING_MEDIA, LandingMediaSlot } from './landing-media.config';

/**
 * Shared media helpers for landing section components (hero, story, features).
 * Tracks failed image slots so fallback styles stay consistent across the page.
 */
@Injectable()
export class LandingMediaService {
  private readonly failedSlots = signal<ReadonlySet<LandingMediaSlot>>(new Set());

  readonly media = LANDING_MEDIA;

  isFailed(slot: LandingMediaSlot): boolean {
    return this.failedSlots().has(slot);
  }

  markFailed(slot: LandingMediaSlot): void {
    const next = new Set(this.failedSlots());
    next.add(slot);
    this.failedSlots.set(next);
  }

  src(slot: LandingMediaSlot): string {
    return this.media[slot];
  }
}
