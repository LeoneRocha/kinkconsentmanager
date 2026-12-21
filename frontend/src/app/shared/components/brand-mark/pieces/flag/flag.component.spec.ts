import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrandFlagComponent } from './flag.component';

const SVG_NS = 'http://www.w3.org/2000/svg';

@Component({
  imports: [BrandFlagComponent],
  template:
    '<svg><g appBrandFlag [stripes]="stripes()" [emblem]="emblem()" [chevron]="chevron()"></g></svg>',
})
class HostComponent {
  readonly stripes = signal<readonly string[]>(['#e40303', '#ff8c00', '#ffed00']);
  readonly emblem = signal(false);
  readonly chevron = signal<readonly string[]>([]);
}

describe('BrandFlagComponent', () => {
  afterEach(() => jest.restoreAllMocks());

  const stripeRects = (root: HTMLElement): Element[] =>
    Array.from(root.querySelectorAll('g[appBrandFlag] rect[stroke="none"]'));

  // Cenário: bandeira de três faixas.
  // Objetivo: uma faixa por cor, no namespace SVG, com altura de 22/n e cores na ordem.
  it('should render one stripe per color in the SVG namespace', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);

    // Act
    await fixture.whenStable();

    // Assert
    const rects = stripeRects(fixture.nativeElement as HTMLElement);
    expect(rects.map((r) => r.getAttribute('fill'))).toEqual(['#e40303', '#ff8c00', '#ffed00']);
    expect(Number(rects[0].getAttribute('height'))).toBeCloseTo(22 / 3 + 0.2, 2);
    expect(rects[1].getAttribute('y')).toBe('5.33');
    rects.forEach((r) => expect(r.namespaceURI).toBe(SVG_NS));
  });

  // Cenário: troca das faixas e do emblema por input.
  // Objetivo: reagir aos inputs, desenhando o coração só com emblem=true.
  it('should react to stripes and emblem inputs', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);
    const root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(root.querySelector('path[fill="#dc2626"]')).toBeNull();

    // Act
    fixture.componentInstance.stripes.set(['#111827', '#f8fafc']);
    fixture.componentInstance.emblem.set(true);
    await fixture.whenStable();

    // Assert
    expect(stripeRects(root)).toHaveLength(2);
    const heart = root.querySelector('path[fill="#dc2626"]');
    expect(heart).not.toBeNull();
    expect(heart?.namespaceURI).toBe(SVG_NS);
  });

  // Cenário: bandeira Progress Pride com as 4 camadas do chevron.
  // Objetivo: desenhar as 4 camadas (externa para interna) e o triângulo branco, após as listras.
  it('should render the chevron layers and the white triangle when chevron is set', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);
    const root = fixture.nativeElement as HTMLElement;
    const colors = ['#000000', '#784f17', '#5bcefa', '#f5a9b8'];

    // Act
    fixture.componentInstance.chevron.set(colors);
    await fixture.whenStable();

    // Assert
    const layers = Array.from(root.querySelectorAll('g[appBrandFlag] path[d^="M68 -2h"]'));
    expect(layers.map((p) => p.getAttribute('fill'))).toEqual(colors);
    expect(layers[0].getAttribute('d')).toBe('M68 -2h8l11 11 -11 11h-8z');
    expect(layers[3].getAttribute('d')).toBe('M68 -2h0.5l11 11 -11 11h-0.5z');
    const triangle = root.querySelector('path[d="M68 2.5 72.5 9 68 15.5z"]');
    expect(triangle?.getAttribute('fill')).toBe('#ffffff');
    layers.forEach((p) => expect(p.namespaceURI).toBe(SVG_NS));
  });

  // Cenário: bandeira sem chevron.
  // Objetivo: não desenhar camadas nem o triângulo branco.
  it('should not render the chevron when no colors are given', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);
    const root = fixture.nativeElement as HTMLElement;

    // Act
    await fixture.whenStable();

    // Assert
    expect(root.querySelector('path[d^="M68 -2h"]')).toBeNull();
    expect(root.querySelector('path[d="M68 2.5 72.5 9 68 15.5z"]')).toBeNull();
  });
});
