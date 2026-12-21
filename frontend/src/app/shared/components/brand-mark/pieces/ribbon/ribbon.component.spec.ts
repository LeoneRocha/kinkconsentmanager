import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrandRibbonComponent } from './ribbon.component';

const SVG_NS = 'http://www.w3.org/2000/svg';

@Component({
  imports: [BrandRibbonComponent],
  template: '<svg><g appBrandRibbon [color]="color()"></g></svg>',
})
class HostComponent {
  readonly color = signal('#ec4899');
}

describe('BrandRibbonComponent', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: laço com cor por input.
  // Objetivo: desenhar contorno e cor no namespace SVG e acompanhar a troca de cor.
  it('should render the ribbon with the given color in the SVG namespace', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);
    const root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    const paths = Array.from(root.querySelectorAll('g[appBrandRibbon] path'));

    // Assert (estado inicial)
    expect(paths).toHaveLength(2);
    paths.forEach((p) => expect(p.namespaceURI).toBe(SVG_NS));
    expect(paths[1].getAttribute('stroke')).toBe('#ec4899');

    // Act
    fixture.componentInstance.color.set('#f97316');
    await fixture.whenStable();

    // Assert
    expect(paths[1].getAttribute('stroke')).toBe('#f97316');
  });
});
