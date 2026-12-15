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
});
