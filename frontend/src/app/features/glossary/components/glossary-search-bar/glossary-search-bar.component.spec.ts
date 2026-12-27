import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { GlossarySearchBarComponent } from './glossary-search-bar.component';

describe('GlossarySearchBarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlossarySearchBarComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        glossarySearchLabel: 'Buscar termo no glossário',
        glossarySearchPlaceholder: 'Ex.: safeword',
        glossarySearchClear: 'Limpar busca',
        glossarySearchResultsCount: '{{count}} termos encontrados de {{total}}',
        glossarySearchResultsSingle: '1 termo encontrado de {{total}}',
        glossarySearchResultsAll: 'Exibindo todos os {{total}} termos',
      },
    });
  });

  // Cenário: renderização inicial e emissão ao digitar.
  // Objetivo: exibir total de termos e emitir queryChange.
  it('should display total count and emit queryChange on input', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossarySearchBarComponent);
    fixture.componentRef.setInput('query', '');
    fixture.componentRef.setInput('resultCount', 10);
    fixture.componentRef.setInput('totalCount', 10);
    const emitted: string[] = [];
    fixture.componentInstance.queryChange.subscribe((val) => emitted.push(val));

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const inputEl = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '[data-testid="glossary-search-input"]',
    );
    expect(inputEl).not.toBeNull();
    inputEl!.value = 'cane';
    inputEl!.dispatchEvent(new Event('input'));

    // Assert
    expect(emitted).toEqual(['cane']);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="glossary-search-status"]')
        ?.textContent,
    ).toContain('Exibindo todos os 10 termos');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="glossary-search-clear"]'),
    ).toBeNull();
  });

  // Cenário: busca ativa com 1 resultado, botão limpar e tecla Escape.
  // Objetivo: exibir contagem no singular e emitir clear ao clicar ou pressionar Escape.
  it('should show clear button, singular status, and emit clear on click or Escape', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossarySearchBarComponent);
    fixture.componentRef.setInput('query', 'cane');
    fixture.componentRef.setInput('resultCount', 1);
    fixture.componentRef.setInput('totalCount', 10);
    let clearCount = 0;
    fixture.componentInstance.clear.subscribe(() => (clearCount += 1));

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const clearBtn = root.querySelector<HTMLButtonElement>('[data-testid="glossary-search-clear"]');
    const inputEl = root.querySelector<HTMLInputElement>('[data-testid="glossary-search-input"]');
    clearBtn?.click();
    inputEl?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    // Assert
    expect(clearCount).toBe(2);
    expect(root.querySelector('[data-testid="glossary-search-status"]')?.textContent).toContain(
      '1 termo encontrado de 10',
    );
  });
});
