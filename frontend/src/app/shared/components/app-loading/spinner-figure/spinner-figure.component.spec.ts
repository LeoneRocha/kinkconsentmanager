import { readFileSync } from 'fs';
import { join } from 'path';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SpinnerFigureComponent } from './spinner-figure.component';

describe('SpinnerFigureComponent', () => {
  let fixture: ComponentFixture<SpinnerFigureComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SpinnerFigureComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SpinnerFigureComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: spinner renderizado sem inputs.
  // Objetivo: desenhar o anel de fundo e o arco que gira, sem cor fixa nos atributos do SVG.
  it('should render the track and the rotating arc without hardcoded colors', () => {
    const track = el.querySelector('.app-loading__track');
    const arc = el.querySelector('.app-loading__arc');

    expect(track).not.toBeNull();
    expect(arc).not.toBeNull();
    for (const circle of [track, arc]) {
      expect(circle?.hasAttribute('stroke')).toBe(false);
      expect(circle?.hasAttribute('fill') && circle.getAttribute('fill') !== 'none').toBe(false);
    }
  });

  // Cenário: estilos do componente.
  // Objetivo: as cores virem só dos tokens de tema (jsdom não resolve var() de styleUrl, então
  // a checagem é feita no SCSS-fonte): usa --kcm-accent-primary e --kcm-border-strong, sem hex/rgb.
  it('should take its colors only from the theme tokens in the stylesheet', () => {
    const scss = readFileSync(join(__dirname, 'spinner-figure.component.scss'), 'utf-8');

    expect(scss).toContain('stroke: var(--kcm-accent-primary)');
    expect(scss).toContain('stroke: var(--kcm-border-strong)');
    expect(scss).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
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
    expect(el.querySelector('svg')?.querySelector('text')).toBeNull();
    expect(el.querySelector('svg')?.textContent?.trim()).toBe('');
  });
});
