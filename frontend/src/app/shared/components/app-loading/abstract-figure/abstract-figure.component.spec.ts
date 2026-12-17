import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AbstractFigureComponent } from './abstract-figure.component';

describe('AbstractFigureComponent', () => {
  let fixture: ComponentFixture<AbstractFigureComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AbstractFigureComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AbstractFigureComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  // Cenário: laço (corda e argolas) renderizado sem inputs.
  // Objetivo: manter as partes-chave da animação (corda, nó, flash, anel e rajada).
  it('should render the rope, knot rings, flash, ring and burst elements', () => {
    expect(el.querySelector('.app-loading__rope')?.getAttribute('pathLength')).toBe('100');
    expect(el.querySelector('.app-loading__knot')).not.toBeNull();
    expect(el.querySelectorAll('.app-loading__knot circle')).toHaveLength(2);
    expect(el.querySelector('.app-loading__flash')).not.toBeNull();
    expect(el.querySelector('.app-loading__ring')).not.toBeNull();
    expect(el.querySelector('.app-loading__burst')).not.toBeNull();
  });

  // Cenário: leitura por tecnologia assistiva.
  // Objetivo: esconder o SVG decorativo dos leitores de tela.
  it('should hide the decorative svg from assistive technology', () => {
    const svg = el.querySelector('svg');

    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
  });

  // Cenário: SVG sem texto visível.
  // Objetivo: não embutir textos no desenho (todo texto fica no app-loading, via i18n).
  it('should not contain any text inside the svg', () => {
    const svg = el.querySelector('svg');

    expect(svg?.querySelector('text')).toBeNull();
    expect(svg?.textContent?.trim()).toBe('');
  });

  // Cenário: corda com gradiente próprio.
  // Objetivo: a corda referenciar o id do próprio gradiente.
  it('should reference its own rope gradient id', () => {
    const gradientId = el.querySelector('linearGradient')?.getAttribute('id');

    expect(gradientId).toBeTruthy();
    expect(el.querySelector('.app-loading__rope')?.getAttribute('stroke')).toBe(
      `url(#${gradientId})`,
    );
  });

  // Cenário: duas instâncias do laço no mesmo DOM.
  // Objetivo: usar ids de gradiente distintos para não colidir em url(#id).
  it('should use unique gradient ids per instance', () => {
    const other = TestBed.createComponent(AbstractFigureComponent);
    other.detectChanges();
    fixture.detectChanges();

    const firstId = el.querySelector('linearGradient')?.getAttribute('id');
    const secondId = (other.nativeElement as HTMLElement)
      .querySelector('linearGradient')
      ?.getAttribute('id');

    expect(firstId).toBeTruthy();
    expect(secondId).toBeTruthy();
    expect(firstId).not.toBe(secondId);
  });
});
