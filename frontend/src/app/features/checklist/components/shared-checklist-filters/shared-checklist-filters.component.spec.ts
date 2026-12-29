import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { ChecklistScaleLevelType } from '../../../../core/models/enums';
import { SharedScaleFilterChip } from '../../pages/shared-checklist-page/filters';
import { SharedChecklistFiltersComponent } from './shared-checklist-filters.component';

const MOCK_CHIPS: readonly SharedScaleFilterChip[] = [
  {
    id: ChecklistScaleLevelType.HardLimit,
    label: 'Limite Rígido (Não)',
    count: 3,
    selected: false,
    color: '#D32F2F',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-ban',
  },
  {
    id: ChecklistScaleLevelType.Favorite,
    label: 'Favorito',
    count: 0,
    selected: false,
    color: '#7B1FA2',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-heart',
  },
  {
    id: 'not_answered',
    label: 'Não respondido',
    count: 2,
    selected: true,
    isNotAnswered: true,
  },
];

describe('SharedChecklistFiltersComponent', () => {
  let fixture: ComponentFixture<SharedChecklistFiltersComponent>;
  let component: SharedChecklistFiltersComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedChecklistFiltersComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        sharedFiltersTitle: 'Filtrar práticas',
        sharedFiltersScalesLabel: 'Filtrar por escala',
        sharedFiltersOnlyHardLimits: 'Só limites rígidos',
        sharedFiltersOnlyNo: 'Só "Não"',
        sharedFiltersClearAll: 'Limpar filtros',
        sharedFiltersSearchLabel: 'Buscar prática',
        sharedFiltersSearchPlaceholder: 'Digite o nome da prática',
        sharedFiltersClearSearch: 'Limpar busca',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SharedChecklistFiltersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('chips', MOCK_CHIPS);
    fixture.componentRef.setInput('showingCountText', 'Exibindo 2 de 5 itens');
    await fixture.whenStable();
  });

  // Cenário: renderização inicial dos chips e contador.
  it('should render chips with aria-pressed, disable zero-count unselected chip and show count text', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const hardLimitBtn = hostEl.querySelector(
      `[data-scale-id="${ChecklistScaleLevelType.HardLimit}"]`,
    ) as HTMLButtonElement;
    const favoriteBtn = hostEl.querySelector(
      `[data-scale-id="${ChecklistScaleLevelType.Favorite}"]`,
    ) as HTMLButtonElement;
    const notAnsweredBtn = hostEl.querySelector(
      '[data-scale-id="not_answered"]',
    ) as HTMLButtonElement;

    // Assert
    expect(hardLimitBtn.getAttribute('aria-pressed')).toBe('false');
    expect(hardLimitBtn.disabled).toBe(false);
    expect(favoriteBtn.disabled).toBe(true);
    expect(notAnsweredBtn.getAttribute('aria-pressed')).toBe('true');
    expect(hostEl.querySelector('[data-testid="shared-filters-count"]')?.textContent?.trim()).toBe(
      'Exibindo 2 de 5 itens',
    );
  });

  // Cenário: atalho da Simplificada.
  // Objetivo: o rótulo vem da chave `sharedFiltersOnlyNo`, sem alterar o clique.
  it('should render the Simplified shortcut label when shortcutLabelKey is sharedFiltersOnlyNo', () => {
    // Arrange
    fixture.componentRef.setInput('shortcutLabelKey', 'sharedFiltersOnlyNo');
    fixture.detectChanges();

    // Act
    const shortcut = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="shared-filters-hard-limits-btn"]',
    );

    // Assert
    expect(shortcut?.textContent).toContain('Só "Não"');
    expect(shortcut?.getAttribute('title')).toBe('Só "Não"');
  });

  // Cenário: cliques nos chips e no atalho Só limites rígidos.
  it('should emit scaleToggle and onlyHardLimitsToggle on button clicks', () => {
    // Arrange
    const scaleSpy = jest.fn();
    const hardLimitsSpy = jest.fn();
    component.scaleToggle.subscribe(scaleSpy);
    component.onlyHardLimitsToggle.subscribe(hardLimitsSpy);
    fixture.componentRef.setInput('hardLimitsCount', 3);
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    (
      hostEl.querySelector(
        `[data-scale-id="${ChecklistScaleLevelType.HardLimit}"]`,
      ) as HTMLButtonElement
    ).click();
    (
      hostEl.querySelector('[data-testid="shared-filters-hard-limits-btn"]') as HTMLButtonElement
    ).click();

    // Assert
    expect(scaleSpy).toHaveBeenCalledWith(ChecklistScaleLevelType.HardLimit);
    expect(hardLimitsSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: digitação na busca, botão limpar busca e limpar todos os filtros.
  it('should emit searchChange, clearSearch and clearAll events', () => {
    // Arrange
    const searchSpy = jest.fn();
    const clearSearchSpy = jest.fn();
    const clearAllSpy = jest.fn();
    component.searchChange.subscribe(searchSpy);
    component.clearSearch.subscribe(clearSearchSpy);
    component.clearAll.subscribe(clearAllSpy);
    fixture.componentRef.setInput('searchValue', 'corda');
    fixture.componentRef.setInput('isFiltered', true);
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const input = hostEl.querySelector(
      '[data-testid="shared-filters-search-input"]',
    ) as HTMLInputElement;

    // Act
    input.value = 'venda';
    input.dispatchEvent(new Event('input'));
    (
      hostEl.querySelector('[data-testid="shared-filters-clear-search"]') as HTMLButtonElement
    ).click();
    (hostEl.querySelector('[data-testid="shared-filters-clear-all"]') as HTMLButtonElement).click();

    // Assert
    expect(searchSpy).toHaveBeenCalledWith('venda');
    expect(clearSearchSpy).toHaveBeenCalledTimes(1);
    expect(clearAllSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: botão limpar filtros desabilitado quando não há filtro ativo.
  it('should disable clear all button when not filtered and hide clear search when empty', () => {
    // Arrange
    fixture.componentRef.setInput('searchValue', '');
    fixture.componentRef.setInput('isFiltered', false);
    fixture.detectChanges();

    const hostEl = fixture.nativeElement as HTMLElement;
    const clearAllBtn = hostEl.querySelector(
      '[data-testid="shared-filters-clear-all"]',
    ) as HTMLButtonElement;
    const clearSearchBtn = hostEl.querySelector('[data-testid="shared-filters-clear-search"]');

    // Assert
    expect(clearAllBtn.disabled).toBe(true);
    expect(clearSearchBtn).toBeNull();
  });

  // Cenário: limpar todos os filtros desabilita o botão que tinha o foco.
  // Objetivo: o foco vai para o título do painel, e não para o campo de busca.
  it('should move focus to the panel title after clearing all filters', () => {
    // Arrange
    const clearAllSpy = jest.fn();
    component.clearAll.subscribe(clearAllSpy);
    fixture.componentRef.setInput('isFiltered', true);
    fixture.detectChanges();
    const hostEl = fixture.nativeElement as HTMLElement;
    const clearAllButton = hostEl.querySelector(
      '[data-testid="shared-filters-clear-all"]',
    ) as HTMLButtonElement;
    clearAllButton.focus();

    // Act
    clearAllButton.click();
    fixture.componentRef.setInput('isFiltered', false);
    fixture.detectChanges();

    // Assert
    const title = hostEl.querySelector('.shared-filters__title') as HTMLElement;
    expect(clearAllSpy).toHaveBeenCalledTimes(1);
    expect(title.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(title);
  });

  // Cenário: limpar a busca remove o botão que tinha o foco.
  // Objetivo: o foco do teclado volta ao campo de busca.
  it('should move focus back to the search input after clearing the search', () => {
    // Arrange
    const clearSearchSpy = jest.fn();
    component.clearSearch.subscribe(clearSearchSpy);
    fixture.componentRef.setInput('searchValue', 'corda');
    fixture.detectChanges();
    const hostEl = fixture.nativeElement as HTMLElement;
    const clearButton = hostEl.querySelector(
      '[data-testid="shared-filters-clear-search"]',
    ) as HTMLButtonElement;
    clearButton.focus();

    // Act
    clearButton.click();
    fixture.componentRef.setInput('searchValue', '');
    fixture.detectChanges();

    // Assert
    expect(clearSearchSpy).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(
      hostEl.querySelector('[data-testid="shared-filters-search-input"]'),
    );
  });
});
