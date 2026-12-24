import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScrollPositionDirective } from './scroll-position.directive';

@Component({
  imports: [ScrollPositionDirective],
  template: `<section (appScrollPosition)="onPosition($event)"></section>`,
})
class HostComponent {
  readonly values = signal<readonly number[]>([]);

  onPosition(value: number): void {
    this.values.update((values) => [...values, value]);
  }
}

describe('ScrollPositionDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let rect: { top: number; height: number };

  beforeEach(async () => {
    rect = { top: 0, height: window.innerHeight * 4 };
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      queueMicrotask(() => callback(0));
      return 1;
    });
    jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => rect as DOMRect);
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const scrollTo = async (top: number): Promise<void> => {
    rect = { ...rect, top };
    window.dispatchEvent(new Event('scroll'));
    await Promise.resolve();
  };

  // Cenário: conteúdo com quatro telas de altura, rolado até o fim, de volta ao meio e parado.
  // Objetivo: emitir o percentual já visto, recuar ao subir e não repetir valor igual.
  it('should follow the scroll in both directions and skip repeated values', async () => {
    await scrollTo(-window.innerHeight * 3);
    await scrollTo(-window.innerHeight);
    await scrollTo(-window.innerHeight);

    expect(fixture.componentInstance.values()).toEqual([25, 100, 50]);
  });

  // Cenário: componente destruído e página ainda rolando.
  // Objetivo: parar de escutar.
  it('should stop listening when destroyed', async () => {
    const values = fixture.componentInstance.values;
    fixture.destroy();
    await scrollTo(-window.innerHeight * 2);

    expect(values()).toEqual([25]);
  });
});
