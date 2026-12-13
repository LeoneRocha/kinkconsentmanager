import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistHeaderComponent } from './checklist-header.component';

describe('ChecklistHeaderComponent', () => {
  let fixture: ComponentFixture<ChecklistHeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistHeaderComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistHeaderComponent);
    await fixture.whenStable();
  });

  it('should render only the title, subtitle, and read-aloud action', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Assert
    expect(hostEl.querySelector('.checklist-header__title')?.textContent).toContain('Checklist');
    expect(hostEl.querySelector('.checklist-header__subtitle')?.textContent).toContain(
      'Checklist de Limites, Práticas e Consentimento Consensual',
    );
    expect(hostEl.querySelector('app-read-aloud-button')).not.toBeNull();
    expect(hostEl.querySelector('mat-button-toggle-group')).toBeNull();
  });
});
