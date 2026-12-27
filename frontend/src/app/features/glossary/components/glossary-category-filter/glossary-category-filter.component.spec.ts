import { BreakpointObserver } from '@angular/cdk/layout';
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
        glossaryCategoriesTitle: 'Categorias',
        glossaryCategoriesShow: 'Mostrar',
        glossaryCategoriesHide: 'Recolher',
      },
    });
  });

  // Cenário: recolher e reabrir a lista com uma categoria ativa.
  // Objetivo: esconder os chips sem perder de vista a categoria escolhida.
  it('should collapse and expand the list keeping the active category visible', () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryCategoryFilterComponent);
    fixture.componentRef.setInput('categories', MOCK_CATEGORIES);
    fixture.componentRef.setInput('selectedCategoryId', 'cat-2');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>(
      '[data-testid="glossary-categories-toggle"]',
    )!;
    const list = root.querySelector<HTMLElement>('#glossary-categories-list')!;
    const read = () => [toggle.getAttribute('aria-expanded'), list.hidden];
    const initial = read();

    // Act
    toggle.click();
    fixture.detectChanges();
    const collapsed = read();
    const collapsedText = toggle.textContent;
    toggle.click();
    fixture.detectChanges();

    // Assert
    expect(initial).toEqual(['true', false]);
    expect(collapsed).toEqual(['false', true]);
    expect(collapsedText).toContain('Papéis');
    expect(collapsedText).toContain('Mostrar');
    expect(read()).toEqual(['true', false]);
  });

  // Cenário: tela pequena.
  // Objetivo: começar com a lista recolhida.
  it('should start collapsed on small screens', () => {
    // Arrange
    jest.spyOn(TestBed.inject(BreakpointObserver), 'isMatched').mockReturnValue(true);
    const fixture = TestBed.createComponent(GlossaryCategoryFilterComponent);
    fixture.componentRef.setInput('categories', MOCK_CATEGORIES);

    // Act
    fixture.detectChanges();

    // Assert
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector<HTMLElement>('#glossary-categories-list')?.hidden).toBe(true);
    expect(
      root.querySelector('[data-testid="glossary-categories-current"]')?.textContent,
    ).toContain('Todas');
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
