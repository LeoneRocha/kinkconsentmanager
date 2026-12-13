import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardCarouselComponent } from './card-carousel.component';
import { CardCarouselSlideDirective } from './card-carousel-slide.directive';
import { CardCarouselItem, CardCarouselLabels } from './card-carousel.models';

const MOCK_ITEMS: readonly CardCarouselItem[] = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
  { id: 'c', label: 'Gamma' },
];

const MOCK_LABELS: CardCarouselLabels = {
  regionLabel: 'Test gallery',
  previousLabel: 'Previous',
  nextLabel: 'Next',
  goToItemLabel: 'Go to {title}',
};

@Component({
  selector: 'app-card-carousel-host',
  imports: [CardCarouselComponent, CardCarouselSlideDirective],
  template: `
    <app-card-carousel [items]="items" [labels]="labels" [(activeIndex)]="activeIndex">
      <ng-template cardCarouselSlide let-item let-index="index" let-isActive="isActive">
        <div
          class="host-slide"
          [attr.data-id]="item.id"
          [attr.data-active]="isActive"
          [attr.data-index]="index"
        >
          {{ item.label }}
        </div>
      </ng-template>
    </app-card-carousel>
  `,
})
class CardCarouselHostComponent {
  items = MOCK_ITEMS;
  labels = MOCK_LABELS;
  activeIndex = 0;
}

@Component({
  selector: 'app-card-carousel-minimal-host',
  imports: [CardCarouselComponent, CardCarouselSlideDirective],
  template: `
    <app-card-carousel
      variant="minimal"
      [items]="items"
      [labels]="labels"
      [(activeIndex)]="activeIndex"
    >
      <ng-template cardCarouselSlide let-item>
        <div class="host-slide">{{ item.label }}</div>
      </ng-template>
    </app-card-carousel>
  `,
})
class CardCarouselMinimalHostComponent {
  items = MOCK_ITEMS;
  labels = MOCK_LABELS;
  activeIndex = 0;
}

@Component({
  selector: 'app-card-carousel-autoplay-host',
  imports: [CardCarouselComponent, CardCarouselSlideDirective],
  template: `
    <app-card-carousel
      [autoplay]="true"
      [autoplayIntervalMs]="3000"
      [items]="items"
      [labels]="labels"
      [(activeIndex)]="activeIndex"
    >
      <ng-template cardCarouselSlide let-item>
        <div class="host-slide">{{ item.label }}</div>
      </ng-template>
    </app-card-carousel>
  `,
})
class CardCarouselAutoplayHostComponent {
  items = MOCK_ITEMS;
  labels = MOCK_LABELS;
  activeIndex = 0;
}

describe('CardCarouselComponent', () => {
  let fixture: ComponentFixture<CardCarouselHostComponent>;
  let host: CardCarouselHostComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CardCarouselHostComponent,
        CardCarouselMinimalHostComponent,
        CardCarouselAutoplayHostComponent,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CardCarouselHostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should render slides, indicators and navigate with controls and keyboard', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const carousel = hostEl.querySelector<HTMLElement>('.card-carousel')!;
    const nextBtn = hostEl.querySelector<HTMLButtonElement>('.card-carousel__nav--next')!;
    const prevBtn = hostEl.querySelector<HTMLButtonElement>('.card-carousel__nav--prev')!;
    const indicators = hostEl.querySelectorAll<HTMLButtonElement>('.card-carousel__indicator');

    expect(hostEl.querySelectorAll('.host-slide')).toHaveLength(3);
    expect(indicators).toHaveLength(3);
    expect(Array.from(indicators).map((indicator) => indicator.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(host.activeIndex).toBe(0);
    expect(indicators[0].classList.contains('is-active')).toBe(true);

    nextBtn.click();
    await fixture.whenStable();
    expect(host.activeIndex).toBe(1);
    expect(indicators[1].classList.contains('is-active')).toBe(true);

    indicators[2].click();
    await fixture.whenStable();
    expect(host.activeIndex).toBe(2);

    prevBtn.click();
    await fixture.whenStable();
    expect(host.activeIndex).toBe(1);

    carousel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await fixture.whenStable();
    expect(host.activeIndex).toBe(2);

    carousel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await fixture.whenStable();
    expect(host.activeIndex).toBe(0);

    carousel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await fixture.whenStable();
    expect(host.activeIndex).toBe(2);
  });

  it('should hide indicators and keep side arrows in minimal variant', async () => {
    const minimalFixture = TestBed.createComponent(CardCarouselMinimalHostComponent);
    await minimalFixture.whenStable();

    const hostEl = minimalFixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.card-carousel--minimal')).not.toBeNull();
    expect(hostEl.querySelectorAll('.card-carousel__indicator')).toHaveLength(0);
    expect(hostEl.querySelector('.card-carousel__nav--prev')).not.toBeNull();
    expect(hostEl.querySelector('.card-carousel__nav--next')).not.toBeNull();
  });

  it('should autoplay to the next slide on interval', async () => {
    jest.useFakeTimers();
    const autoFixture = TestBed.createComponent(CardCarouselAutoplayHostComponent);
    autoFixture.detectChanges();
    await autoFixture.whenStable();
    expect(autoFixture.componentInstance.activeIndex).toBe(0);

    jest.advanceTimersByTime(3000);
    autoFixture.detectChanges();
    expect(autoFixture.componentInstance.activeIndex).toBe(1);

    jest.advanceTimersByTime(3000);
    autoFixture.detectChanges();
    expect(autoFixture.componentInstance.activeIndex).toBe(2);

    autoFixture.destroy();
    jest.useRealTimers();
  });

  it('should advance on left swipe and go back on right swipe', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const viewport = hostEl.querySelector<HTMLElement>('.card-carousel__viewport')!;

    const dispatchPointer = (type: string, clientX: number): void => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'clientX', { value: clientX });
      Object.defineProperty(event, 'pointerType', { value: 'touch' });
      Object.defineProperty(event, 'button', { value: 0 });
      viewport.dispatchEvent(event);
    };

    dispatchPointer('pointerdown', 200);
    dispatchPointer('pointerup', 120);
    await fixture.whenStable();
    expect(host.activeIndex).toBe(1);

    dispatchPointer('pointerdown', 120);
    dispatchPointer('pointerup', 200);
    await fixture.whenStable();
    expect(host.activeIndex).toBe(0);
  });
});
