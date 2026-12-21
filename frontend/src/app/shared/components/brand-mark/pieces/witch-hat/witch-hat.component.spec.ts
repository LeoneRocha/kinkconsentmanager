import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrandWitchHatComponent } from './witch-hat.component';

const SVG_NS = 'http://www.w3.org/2000/svg';

@Component({
  imports: [BrandWitchHatComponent],
  template: '<svg><g appBrandWitchHat></g></svg>',
})
class HostComponent {}

describe('BrandWitchHatComponent', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: peça usada como atributo de um <g> dentro de um <svg>.
  // Objetivo: desenhar a forma esperada, com todos os nós no namespace SVG.
  it('should render its shape in the SVG namespace', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);

    // Act
    await fixture.whenStable();

    // Assert
    const host = (fixture.nativeElement as HTMLElement).querySelector('g[appBrandWitchHat]');
    const nodes = Array.from(host?.children ?? []);
    expect(host?.namespaceURI).toBe(SVG_NS);
    expect(nodes).toHaveLength(3);
    nodes.forEach((node) => expect(node.namespaceURI).toBe(SVG_NS));
    expect(host?.querySelector('ellipse')).not.toBeNull();
  });
});
