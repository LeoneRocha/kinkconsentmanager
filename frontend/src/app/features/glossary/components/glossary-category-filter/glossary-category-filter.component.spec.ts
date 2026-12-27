import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { LocalizedGlossaryCategory } from '../../../../core/models/glossary.model';
import { GlossaryCategoryFilterComponent } from './glossary-category-filter.component';

const MOCK_CATEGORIES: readonly LocalizedGlossaryCategory[] = [
  {
    categoryId: 'cat-1',
    categoryName: 'impact-play',
    sortOrder: 1,
    icon: 'fa-solid fa-bolt',
    name: 'Impact Play',
    description: 'Práticas de impacto.',
  },
  {
    categoryId: 'cat-2',
    categoryName: 'roles',
    sortOrder: 2,
    name: 'Papéis',
    description: 'Papéis em uma dinâmica.',
  },
];

describe('GlossaryCategoryFilterComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlossaryCategoryFilterComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        glossaryCategoriesAriaLabel: 'Filtrar termos por categoria',
        glossaryAllCategories: 'Todas',
      },
    });
  });

  // Cenário: seleção de categoria e alternância ao clicar na categoria já ativa.
  // Objetivo: atualizar aria-pressed e emitir null quando a mesma categoria é clicada novamente.
  it('should render chips with counts and emit category selection', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryCategoryFilterComponent);
    fixture.componentRef.setInput('categories', MOCK_CATEGORIES);
    fixture.componentRef.setInput('selectedCategoryId', null);
    fixture.componentRef.setInput('counts', { 'cat-1': 5, 'cat-2': 0 });
    fixture.componentRef.setInput('totalCount', 5);
    const emitted: (string | null)[] = [];
    fixture.componentInstance.categorySelect.subscribe((val) => emitted.push(val));

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-category-impact-play"]')?.click();

    // Assert
    expect(emitted).toEqual(['cat-1']);
    expect(
      root.querySelector('[data-testid="glossary-category-all"]')?.getAttribute('aria-pressed'),
    ).toBe('true');

    // Act (re-click active chip toggles off)
    fixture.componentRef.setInput('selectedCategoryId', 'cat-1');
    fixture.detectChanges();
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-category-impact-play"]')?.click();

    // Assert
    expect(emitted).toEqual(['cat-1', null]);
    expect(
      root
        .querySelector('[data-testid="glossary-category-impact-play"]')
        ?.getAttribute('aria-pressed'),
    ).toBe('true');
  });
});
