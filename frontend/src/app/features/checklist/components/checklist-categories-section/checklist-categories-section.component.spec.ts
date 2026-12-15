import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistCategoriesSectionComponent } from './checklist-categories-section.component';

describe('ChecklistCategoriesSectionComponent', () => {
  let fixture: ComponentFixture<ChecklistCategoriesSectionComponent>;
  let hostEl: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistCategoriesSectionComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistCategoriesSectionComponent);
    await fixture.whenStable();
    hostEl = fixture.nativeElement as HTMLElement;
  });

  it('should start collapsed and show or hide the body when the toggle is clicked', async () => {
    // Arrange
    const toggle = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-categories-section__toggle',
    )!;
    const body = hostEl.querySelector<HTMLElement>('.checklist-categories-section__body')!;

    // Assert
    expect(body.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent).toContain('Expandir categorias');

    // Act
    toggle.click();
    await fixture.whenStable();

    // Assert
    expect(body.hidden).toBe(false);
    expect(toggle.textContent).toContain('Ocultar categorias');

    // Act
    toggle.click();
    await fixture.whenStable();

    // Assert
    expect(body.hidden).toBe(true);
  });

  it('should toggle once when the header area is clicked and once when the button is clicked', async () => {
    // Cenário: clique na área do título e depois no botão de expandir/ocultar.
    // Objetivo: cada clique alterna exatamente uma vez (sem duplo toggle) e aria-expanded acompanha.
    const header = fixture.nativeElement.querySelector(
      '.checklist-categories-section__header',
    ) as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.checklist-categories-section__toggle',
    ) as HTMLButtonElement;
    const body = fixture.nativeElement.querySelector(
      '.checklist-categories-section__body',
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
});
