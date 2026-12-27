import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { LocalizedGlossaryTerm } from '../../../../core/models/glossary.model';
import { GlossaryTermCardComponent } from './glossary-term-card.component';

const MOCK_TERM: LocalizedGlossaryTerm = {
  termId: 'term-1',
  slug: 'cane',
  categoryId: 'cat-impact',
  categoryName: 'impact-play',
  relatedChecklistUids: ['question_cane'],
  riskLevel: 'high',
  name: 'Vara (Cane)',
  description: 'Vara fina e flexível usada no impact play consensual.',
  aliases: ['Caning', 'Vara de rattan'],
  initialLetter: 'V',
  normalizedSearchText: 'vara cane caning vara de rattan',
};

describe('GlossaryTermCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlossaryTermCardComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        glossaryAliasesLabel: 'Também conhecido como',
        glossaryCopyLink: 'Copiar link',
        glossaryLinkCopied: 'Link copiado',
        glossaryFilterByCategoryTitle: 'Filtrar por {{category}}',
        glossaryRiskElevated: 'Atenção redobrada',
        glossaryRiskHigh: 'Alto risco (RACK)',
      },
    });
  });

  // Cenário: termo completo com risco alto, aliases e interação nos botões.
  // Objetivo: renderizar interpolação segura, âncora #term-slug e emitir categoryClick e copyLink.
  it('should render term details, aliases, risk badge and emit actions', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryTermCardComponent);
    fixture.componentRef.setInput('term', MOCK_TERM);
    fixture.componentRef.setInput('categoryName', 'Impact Play');
    fixture.componentRef.setInput('highlighted', true);
    fixture.componentRef.setInput('copied', false);
    const categories: string[] = [];
    const copiedSlugs: string[] = [];
    fixture.componentInstance.categoryClick.subscribe((id) => categories.push(id));
    fixture.componentInstance.copyLink.subscribe((slug) => copiedSlugs.push(slug));

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const article = root.querySelector('article');
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-card-category"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-card-copy"]')?.click();

    // Assert
    expect(article?.id).toBe('term-cane');
    expect(article?.classList.contains('glossary-card--highlighted')).toBe(true);
    expect(root.querySelector('[data-testid="glossary-card-risk"]')?.textContent).toContain(
      'Alto risco (RACK)',
    );
    expect(root.querySelector('[data-testid="glossary-card-aliases"]')?.textContent).toContain(
      'Caning',
    );
    expect(categories).toEqual(['cat-impact']);
    expect(copiedSlugs).toEqual(['cane']);
  });

  // Cenário: termo sem risco nem aliases e com link já copiado.
  // Objetivo: omitir os blocos opcionais e anunciar a cópia no aria-label.
  it('should reflect copied feedback and hide aliases/risk when absent', async () => {
    // Arrange
    const fixture = TestBed.createComponent(GlossaryTermCardComponent);
    fixture.componentRef.setInput('term', {
      ...MOCK_TERM,
      riskLevel: undefined,
      aliases: [],
    });
    fixture.componentRef.setInput('categoryName', 'Impact Play');
    fixture.componentRef.setInput('copied', true);

    // Act
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    // Assert
    expect(root.querySelector('[data-testid="glossary-card-risk"]')).toBeNull();
    expect(root.querySelector('[data-testid="glossary-card-aliases"]')).toBeNull();
    expect(
      root.querySelector('[data-testid="glossary-card-copy"]')?.getAttribute('aria-label'),
    ).toBe('Link copiado');
  });
});
