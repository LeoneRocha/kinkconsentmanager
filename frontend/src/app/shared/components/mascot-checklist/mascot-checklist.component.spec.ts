import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import statusTranslations from '../../../../assets/i18n/pages/status/pt-BR.json';
import { MascotChecklistComponent } from './mascot-checklist.component';

describe('MascotChecklistComponent', () => {
  let fixture: ComponentFixture<MascotChecklistComponent>;

  const getSvg = (target: ComponentFixture<MascotChecklistComponent> = fixture): SVGElement =>
    (target.nativeElement as HTMLElement).querySelector('svg') as SVGElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MascotChecklistComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: statusTranslations.ui });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(MascotChecklistComponent);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: render padrão.
  // Objetivo: SVG com role="img" e aria-label traduzido.
  it('should render the svg with a translated aria-label', async () => {
    // Arrange
    const expectedLabel = statusTranslations.ui.statusMascotChecklist;

    // Act
    await fixture.whenStable();

    // Assert
    const svg = getSvg();
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('data-testid')).toBe('mascot-checklist');
    expect(svg.getAttribute('aria-label')).toBe(expectedLabel);
  });

  // Cenário: render padrão.
  // Objetivo: a prancheta exibe exatamente três checks.
  it('should render three checks', async () => {
    // Arrange
    const selector = '.mascot-checklist__check';

    // Act
    await fixture.whenStable();

    // Assert
    expect(getSvg().querySelectorAll(selector)).toHaveLength(3);
  });

  // Cenário: tamanho informado.
  // Objetivo: aplica a variável CSS de tamanho no SVG.
  it('should apply the custom size as a CSS variable', async () => {
    // Arrange
    fixture.componentRef.setInput('size', '10rem');

    // Act
    await fixture.whenStable();

    // Assert
    expect(getSvg().style.getPropertyValue('--mascot-size')).toBe('10rem');
  });

  // Cenário: animated no valor padrão.
  // Objetivo: a figura animada não recebe a classe --still.
  it('should not add the still class by default', async () => {
    // Arrange
    const stillClass = 'mascot-checklist--still';

    // Act
    await fixture.whenStable();

    // Assert
    expect(getSvg().classList.contains(stillClass)).toBe(false);
  });

  // Cenário: animated=false.
  // Objetivo: a versão parada recebe a classe --still.
  it('should add the still class when animated is false', async () => {
    // Arrange
    fixture.componentRef.setInput('animated', false);

    // Act
    await fixture.whenStable();

    // Assert
    expect(getSvg().classList.contains('mascot-checklist--still')).toBe(true);
  });

  // Cenário: duas instâncias na mesma página.
  // Objetivo: cada gradiente tem id único e o preenchimento aponta para ele.
  it('should use a unique gradient id per instance', async () => {
    // Arrange
    const other = TestBed.createComponent(MascotChecklistComponent);

    // Act
    await fixture.whenStable();
    await other.whenStable();

    // Assert
    const idA = getSvg().querySelector('linearGradient')?.getAttribute('id');
    const idB = getSvg(other).querySelector('linearGradient')?.getAttribute('id');
    expect(idA).toMatch(/^app-mascot-checklist-g-\d+$/);
    expect(idB).toMatch(/^app-mascot-checklist-g-\d+$/);
    expect(idA).not.toBe(idB);
    expect(getSvg().querySelector(`[fill="url(#${idA})"]`)).not.toBeNull();
  });

  // Cenário: render padrão.
  // Objetivo: o SVG não contém texto visível (acessibilidade só via aria-label).
  it('should not contain text nodes or text elements', async () => {
    // Arrange
    const textSelector = 'text';

    // Act
    await fixture.whenStable();

    // Assert
    const svg = getSvg();
    expect(svg.querySelector(textSelector)).toBeNull();
    expect(svg.textContent?.trim()).toBe('');
  });
});
