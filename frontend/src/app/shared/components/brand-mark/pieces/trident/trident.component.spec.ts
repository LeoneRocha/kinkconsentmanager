import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrandTridentComponent } from './trident.component';

const SVG_NS = 'http://www.w3.org/2000/svg';

@Component({
  imports: [BrandTridentComponent],
  template: '<svg><g appBrandTrident></g></svg>',
})
class HostComponent {}

describe('BrandTridentComponent', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: peça usada como atributo de um <g> dentro de um <svg>.
  // Objetivo: confirmar que os nós internos nascem no namespace SVG (spike do plano B7.2).
  it('should render its nodes in the SVG namespace', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HostComponent);

    // Act
    await fixture.whenStable();

    // Assert
    const host = (fixture.nativeElement as HTMLElement).querySelector('g[appBrandTrident]');
    expect(host?.namespaceURI).toBe(SVG_NS);
    const paths = host?.querySelectorAll('path') ?? [];
    expect(paths).toHaveLength(5);
    paths.forEach((path) => expect(path.namespaceURI).toBe(SVG_NS));
  });
});
