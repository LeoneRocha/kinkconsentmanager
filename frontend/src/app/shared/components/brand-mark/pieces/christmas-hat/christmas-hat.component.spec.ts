import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrandChristmasHatComponent } from './christmas-hat.component';

const SVG_NS = 'http://www.w3.org/2000/svg';

@Component({
  imports: [BrandChristmasHatComponent],
  template: '<svg><g appBrandChristmasHat></g></svg>',
})
class HostComponent {}

describe('BrandChristmasHatComponent', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: peça usada como atributo de um <g> dentro de um <svg>.
  // Objetivo: desenhar a forma esperada, com todos os nós no namespace SVG.
  it('should render its shape in the SVG namespace', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);

    // Act
    await fixture.whenStable();

    // Assert
    const host = (fixture.nativeElement as HTMLElement).querySelector('g[appBrandChristmasHat]');
    const nodes = Array.from(host?.children ?? []);
    expect(host?.namespaceURI).toBe(SVG_NS);
    expect(nodes).toHaveLength(3);
    nodes.forEach((node) => expect(node.namespaceURI).toBe(SVG_NS));
    expect(host?.querySelector('circle')).not.toBeNull();
  });
});
