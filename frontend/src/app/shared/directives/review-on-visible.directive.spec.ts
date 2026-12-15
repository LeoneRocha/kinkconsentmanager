import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  REVIEW_VISIBILITY_DEBOUNCE_MS,
  ReviewOnVisibleDirective,
} from './review-on-visible.directive';

@Component({
  imports: [ReviewOnVisibleDirective],
  template: `<div
    [appReviewOnVisible]="itemId()"
    [reviewEnabled]="enabled()"
    (reviewed)="reviewedIds.push($event)"
  ></div>`,
})
class HostComponent {
  readonly itemId = signal('item_a');
  readonly enabled = signal(true);
  readonly reviewedIds: string[] = [];
}

type ObserverCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly disconnect = jest.fn();
  readonly observe = jest.fn();

  constructor(
    readonly callback: ObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  emit(isIntersecting: boolean, intersectionRatio = isIntersecting ? 1 : 0): void {
    this.callback([{ isIntersecting, intersectionRatio }]);
  }
}

describe('ReviewOnVisibleDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  const originalObserver = (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;

  const setVisibility = (state: DocumentVisibilityState): void => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  };

  const createHost = async (): Promise<void> => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  };

  beforeEach(() => {
    FakeIntersectionObserver.instances = [];
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver =
      FakeIntersectionObserver;
    setVisibility('visible');
    TestBed.configureTestingModule({ imports: [HostComponent] });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = originalObserver;
    setVisibility('visible');
  });

  // Cenário: elemento visível (>= 50 %) com a aba ativa.
  // Objetivo: emite o ID uma única vez após o debounce e desconecta o observador.
  it('should emit once after the debounce when visible and disconnect', async () => {
    await createHost();
    const observer = FakeIntersectionObserver.instances[0];
    jest.useFakeTimers();

    observer.emit(true);
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);
    observer.emit(true);
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);

    expect(observer.options?.threshold).toBe(0.5);
    expect(host.reviewedIds).toEqual(['item_a']);
    expect(observer.disconnect).toHaveBeenCalled();
  });

  // Cenário: o elemento sai da tela antes do debounce terminar.
  // Objetivo: nada é emitido.
  it('should not emit when the element leaves the viewport before the debounce', async () => {
    await createHost();
    const observer = FakeIntersectionObserver.instances[0];
    jest.useFakeTimers();

    observer.emit(true);
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS - 50);
    observer.emit(false);
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);

    expect(host.reviewedIds).toEqual([]);
  });

  // Cenário: interseção abaixo de 50 %.
  // Objetivo: não conta como visto.
  it('should ignore intersections below the threshold', async () => {
    await createHost();
    jest.useFakeTimers();

    FakeIntersectionObserver.instances[0].emit(true, 0.2);
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);

    expect(host.reviewedIds).toEqual([]);
  });

  // Cenário: aba oculta enquanto o elemento intersecta.
  // Objetivo: não emite; ao voltar a ficar visível, emite.
  it('should not emit while the tab is hidden and emit when it becomes visible', async () => {
    await createHost();
    const observer = FakeIntersectionObserver.instances[0];
    jest.useFakeTimers();
    setVisibility('hidden');

    observer.emit(true);
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);
    expect(host.reviewedIds).toEqual([]);

    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);

    expect(host.reviewedIds).toEqual(['item_a']);
  });

  // Cenário: reviewEnabled falso (pergunta não pré-preenchida).
  // Objetivo: nenhum observador é criado.
  it('should not observe when review is disabled', async () => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.enabled.set(false);
    await fixture.whenStable();

    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  // Cenário: navegador sem IntersectionObserver.
  // Objetivo: não quebra e não marca nada.
  it('should do nothing without IntersectionObserver support', async () => {
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = undefined;

    await createHost();
    jest.useFakeTimers();
    jest.advanceTimersByTime(REVIEW_VISIBILITY_DEBOUNCE_MS);

    expect(host.reviewedIds).toEqual([]);
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  // Cenário: a revisão foi desabilitada depois de observar (a resposta virou reviewed).
  // Objetivo: o observador é desconectado e nada é emitido.
  it('should disconnect when review becomes disabled', async () => {
    await createHost();
    const observer = FakeIntersectionObserver.instances[0];

    host.enabled.set(false);
    await fixture.whenStable();

    expect(observer.disconnect).toHaveBeenCalled();
  });
});
