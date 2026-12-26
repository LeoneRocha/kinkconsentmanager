import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScaleOption } from '../../../../core/models';
import { ChecklistLegendSectionComponent } from './checklist-legend-section.component';
import { ChecklistScaleLevelType } from '../../../../core/models/enums';

const SCALES: readonly ScaleOption[] = [
  {
    id: ChecklistScaleLevelType.HardLimit,
    order: 1,
    color: '#D32F2F',
    contrastColor: '#FFFFFF',
    icon: 'pi pi-ban',
  },
];

describe('ChecklistLegendSectionComponent', () => {
  let fixture: ComponentFixture<ChecklistLegendSectionComponent>;
  let hostEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistLegendSectionComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistLegendSectionComponent);
    fixture.componentRef.setInput('scales', SCALES);
    fixture.componentRef.setInput('scaleLabels', { hard_limit: 'Hard Limit' });
    await fixture.whenStable();
    hostEl = fixture.nativeElement as HTMLElement;
  });

  it('should start expanded with the legend visible', () => {
    // Arrange
    const toggle = hostEl.querySelector<HTMLButtonElement>('.checklist-legend-section__toggle')!;
    const body = hostEl.querySelector<HTMLElement>('.checklist-legend-section__body')!;

    // Assert
    expect(body.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.textContent).toContain('Ocultar legenda');
    expect(body.textContent).toContain('Hard Limit');
  });

  it('should hide and show the legend when the toggle is clicked', async () => {
    // Arrange
    const toggle = hostEl.querySelector<HTMLButtonElement>('.checklist-legend-section__toggle')!;
    const body = hostEl.querySelector<HTMLElement>('.checklist-legend-section__body')!;

    // Act
    toggle.click();
    await fixture.whenStable();

    // Assert
    expect(body.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent).toContain('Expandir legenda');

    // Act
    toggle.click();
    await fixture.whenStable();

    // Assert
    expect(body.hidden).toBe(false);
  });

  it('should toggle once when the header area is clicked and once when the button is clicked', async () => {
    // Cenário: clique na área do título e depois no botão de expandir/ocultar.
    // Objetivo: cada clique alterna exatamente uma vez (sem duplo toggle) e aria-expanded acompanha.
    const header = fixture.nativeElement.querySelector(
      '.checklist-legend-section__header',
    ) as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.checklist-legend-section__toggle',
    ) as HTMLButtonElement;
    const body = fixture.nativeElement.querySelector(
      '.checklist-legend-section__body',
    ) as HTMLElement;
    const initiallyHidden = body.hidden;

    header.click();
    await fixture.whenStable();
    expect(body.hidden).toBe(!initiallyHidden);
    expect(toggle.getAttribute('aria-expanded')).toBe(String(initiallyHidden));

    toggle.click();
    await fixture.whenStable();
    expect(body.hidden).toBe(initiallyHidden);
    expect(toggle.getAttribute('aria-expanded')).toBe(String(!initiallyHidden));
  });

  // Cenário: a página informa a explicação do nível "Interesse / Curiosidade".
  it('should show the curious level hint when it is provided', async () => {
    // Arrange
    const labels = {
      title: 'Legend',
      showLabel: 'Show',
      hideLabel: 'Hide',
      curiousHint: 'Not a yes',
    };

    // Act
    fixture.componentRef.setInput('labels', labels);
    await fixture.whenStable();

    // Assert
    const hint = hostEl.querySelector('.checklist-legend-section__hint');
    expect(hint?.textContent).toBe('Not a yes');
  });

  // Cenário: sem explicação, a legenda não deixa um parágrafo vazio.
  it('should not render the hint when it is missing', () => {
    // Act
    const hint = hostEl.querySelector('.checklist-legend-section__hint');

    // Assert
    expect(hint).toBeNull();
  });
});
