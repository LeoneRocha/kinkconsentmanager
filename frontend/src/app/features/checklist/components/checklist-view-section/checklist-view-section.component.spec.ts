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

  it('should toggle once when the header area is clicked and once when the button is clicked', async () => {
    // Cenário: clique na área do título e depois no botão de expandir/ocultar.
    // Objetivo: cada clique alterna exatamente uma vez (sem duplo toggle) e aria-expanded acompanha.
    const header = fixture.nativeElement.querySelector(
      '.checklist-view-section__header',
    ) as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.checklist-view-section__toggle',
    ) as HTMLButtonElement;
    const body = fixture.nativeElement.querySelector(
      '.checklist-view-section__body',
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

  // Cenário: opção escolhida com clique ou toque (`detail` maior que 0) e pelo teclado (`detail` 0).
  // Objetivo: só o ponteiro no Preenchimento Rápido pede o foco no assistente.
  it.each([
    ['quick_fill by pointer', 0, 1, 1],
    ['quick_fill by keyboard', 0, 0, 0],
    ['another mode by pointer', 3, 1, 0],
  ])('should report %s', async (_case, index, detail, times) => {
    // Arrange
    const picked = jest.fn();
    fixture.componentInstance.quickFillPointerSelected.subscribe(picked);
    getToggle().click();
    await fixture.whenStable();
    const button = hostEl.querySelectorAll('mat-button-toggle button')[index];

    // Act
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));

    // Assert
    expect(picked).toHaveBeenCalledTimes(times);
  });
});
