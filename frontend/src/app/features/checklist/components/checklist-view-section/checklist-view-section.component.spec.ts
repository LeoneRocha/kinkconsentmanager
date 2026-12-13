import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistViewMode } from '../../../../core/models';
import { ChecklistViewSectionComponent } from './checklist-view-section.component';

describe('ChecklistViewSectionComponent', () => {
  let fixture: ComponentFixture<ChecklistViewSectionComponent>;
  let hostEl: HTMLElement;

  const getToggle = (): HTMLButtonElement =>
    hostEl.querySelector<HTMLButtonElement>('.checklist-view-section__toggle')!;
  const getBody = (): HTMLElement =>
    hostEl.querySelector<HTMLElement>('.checklist-view-section__body')!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistViewSectionComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistViewSectionComponent);
    fixture.componentRef.setInput('viewMode', 'stepper');
    await fixture.whenStable();
    hostEl = fixture.nativeElement as HTMLElement;
  });

  it('should start collapsed showing the active view mode', () => {
    // Assert
    expect(getBody().hidden).toBe(true);
    expect(getToggle().getAttribute('aria-expanded')).toBe('false');
    expect(getToggle().textContent).toContain('Expandir visualização');
    expect(hostEl.querySelector('.checklist-view-section__current')?.textContent).toContain(
      'Guiado (Passos)',
    );
  });

  it('should show and hide the view modes when the toggle is clicked', async () => {
    // Act
    getToggle().click();
    await fixture.whenStable();

    // Assert
    expect(getBody().hidden).toBe(false);
    expect(getToggle().textContent).toContain('Ocultar visualização');
    expect(hostEl.querySelector('.checklist-view-section__current')).toBeNull();

    // Act
    getToggle().click();
    await fixture.whenStable();

    // Assert
    expect(getBody().hidden).toBe(true);
  });

  it('should emit viewModeChange across quick_fill, stepper, classic, and full modes', async () => {
    // Arrange
    const emitted: ChecklistViewMode[] = [];
    fixture.componentInstance.viewModeChange.subscribe((mode) => emitted.push(mode));
    getToggle().click();
    await fixture.whenStable();
    const buttons = hostEl.querySelectorAll<HTMLButtonElement>('mat-button-toggle button');

    // Act
    buttons.forEach((button) => button.click());
    await fixture.whenStable();

    // Assert
    expect(emitted).toEqual(['quick_fill', 'stepper', 'classic', 'full']);
  });
});
