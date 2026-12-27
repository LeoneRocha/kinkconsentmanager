import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { GlossaryAlphabetNavComponent } from './glossary-alphabet-nav.component';

describe('GlossaryAlphabetNavComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlossaryAlphabetNavComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        glossaryAlphabetAriaLabel: 'Filtrar termos por letra inicial',
        glossaryAllLetters: 'Todas',
        glossaryLetterAriaLabel: 'Filtrar pela letra {{letter}}',
      },
    });
  });

  // Cenário: conjunto parcial de letras disponíveis.
  // Objetivo: habilitar apenas letras presentes, desabilitar ausentes e alternar seleção.
  it('should disable unavailable letters and emit selection for available ones', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryAlphabetNavComponent);
    fixture.componentRef.setInput('availableLetters', new Set(['#', 'A', 'C']));
    fixture.componentRef.setInput('selectedLetter', null);
    const emitted: (string | null)[] = [];
    fixture.componentInstance.letterSelect.subscribe((val) => emitted.push(val));

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const btnA = root.querySelector<HTMLButtonElement>('[data-testid="glossary-letter-A"]');
    const btnB = root.querySelector<HTMLButtonElement>('[data-testid="glossary-letter-B"]');
    const btnHash = root.querySelector<HTMLButtonElement>('[data-testid="glossary-letter-#"]');
    btnA?.click();
    btnB?.click();

    // Assert
    expect(btnHash).not.toBeNull();
    expect(btnB?.disabled).toBe(true);
    expect(btnB?.getAttribute('aria-disabled')).toBe('true');
    expect(emitted).toEqual(['A']);

    // Act (re-click active letter resets to null)
    fixture.componentRef.setInput('selectedLetter', 'A');
    fixture.detectChanges();
    await fixture.whenStable();
    btnA?.click();

    // Assert
    expect(emitted).toEqual(['A', null]);
  });
});
