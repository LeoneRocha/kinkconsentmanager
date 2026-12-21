import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DevilFigureComponent } from './devil-figure.component';

describe('DevilFigureComponent', () => {
  let fixture: ComponentFixture<DevilFigureComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DevilFigureComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DevilFigureComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  // Cenário: boneco do loading renderizado sem inputs.
  // Objetivo: manter as partes-chave da animação (braço, chicote, flash, anel, rajada e cauda).
  it('should render the arm, whip, flash, ring, burst and tail elements', () => {
    expect(el.querySelector('.app-loading__arm')).not.toBeNull();
    expect(el.querySelector('.app-loading__whip')).not.toBeNull();
    expect(el.querySelector('.app-loading__flash')).not.toBeNull();
    expect(el.querySelector('.app-loading__ring')).not.toBeNull();
    expect(el.querySelector('.app-loading__burst')).not.toBeNull();
    expect(el.querySelector('.app-loading__tail')).not.toBeNull();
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

  // Cenário: gradiente do corpo com id próprio.
  // Objetivo: o gradiente do corpo referenciar o próprio id, sem colidir com outras instâncias.
  it('should reference its own body gradient id', () => {
    const gradientId = el.querySelector('linearGradient')?.getAttribute('id');

    expect(gradientId).toBeTruthy();
    expect(el.querySelector('g[fill^="url(#"]')?.getAttribute('fill')).toBe(`url(#${gradientId})`);
    expect(el.querySelector('rect')?.getAttribute('fill')).toBe(`url(#${gradientId})`);
  });

  // Cenário: duas instâncias do boneco no mesmo DOM.
  // Objetivo: usar ids de gradiente distintos para não colidir em url(#id).
  it('should use unique gradient ids per instance', () => {
    const other = TestBed.createComponent(DevilFigureComponent);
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
  // Cenário: boneco renderizado com a variante tridente (marca do header e do rodapé).
  // Objetivo: trocar o chicote pelo tridente, usar o quadro centralizado e marcar o host para parar o resto.
  it('should render the trident instead of the whip when variant is trident', async () => {
    // Arrange
    fixture.componentRef.setInput('variant', 'trident');

    // Act
    await fixture.whenStable();

    // Assert
    expect(el.querySelector('.app-loading__trident')).not.toBeNull();
    expect(el.querySelector('.app-loading__whip')).toBeNull();
    expect(el.querySelector('.app-loading__arm')).toBeNull();
    expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe('-6 -9 100 100');
    expect(el.classList).toContain('app-devil-figure--trident');
  });

  // Cenário: boneco sem input de variante (loading).
  // Objetivo: manter o chicote e o quadro original, sem a classe do tridente.
  it('should keep the whip and the default view box by default', () => {
    // Assert
    expect(el.querySelector('.app-loading__trident')).toBeNull();
    expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 96 96');
    expect(el.classList).not.toContain('app-devil-figure--trident');
  });
});
