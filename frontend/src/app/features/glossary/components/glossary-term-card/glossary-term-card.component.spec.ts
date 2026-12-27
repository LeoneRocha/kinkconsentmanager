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
        glossaryRiskElevated: 'Atenção redobrada',
        glossaryRiskHigh: 'Alto risco (RACK)',
      },
    });
  });

  async function renderCard(
    term: LocalizedGlossaryTerm,
    inputs: { highlighted?: boolean; copied?: boolean } = {},
  ) {
    const fixture = TestBed.createComponent(GlossaryTermCardComponent);
    fixture.componentRef.setInput('term', term);
    fixture.componentRef.setInput('highlighted', inputs.highlighted ?? false);
    fixture.componentRef.setInput('copied', inputs.copied ?? false);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  // Cenário: termo completo com risco alto, aliases e clique no copiar link.
  // Objetivo: renderizar nome, aliases em linha, descrição, âncora #term-slug e emitir copyLink.
  it('should render term details, inline aliases, risk badge and emit copy', async () => {
    // Arrange
    const { fixture, root } = await renderCard(MOCK_TERM, { highlighted: true });
    const copiedSlugs: string[] = [];
    fixture.componentInstance.copyLink.subscribe((slug) => copiedSlugs.push(slug));

    // Act
    root.querySelector<HTMLButtonElement>('[data-testid="glossary-card-copy"]')?.click();

    // Assert
    const article = root.querySelector('article');
    const aliases = root.querySelector('[data-testid="glossary-card-aliases"]');
    expect(article?.id).toBe('term-cane');
    expect(article?.classList.contains('glossary-card--highlighted')).toBe(true);
    expect(root.querySelector('h3')?.textContent).toContain('Vara (Cane)');
    expect(aliases?.tagName).toBe('P');
    expect(aliases?.textContent?.trim()).toBe('Também conhecido como: Caning, Vara de rattan');
    expect(root.querySelector('h3')?.nextElementSibling).toBe(aliases);
    expect(root.querySelector('[data-testid="glossary-card-risk"]')?.textContent).toContain(
      'Alto risco (RACK)',
    );
    expect(root.querySelectorAll('button')).toHaveLength(1);
    expect(copiedSlugs).toEqual(['cane']);
  });

  // Cenário: termo sem risco nem aliases e com link já copiado.
  // Objetivo: omitir os blocos opcionais e anunciar a cópia no botão e na região de status.
  it('should announce copied feedback and hide aliases/risk when absent', async () => {
    // Arrange & Act
    const { root } = await renderCard(
      { ...MOCK_TERM, riskLevel: undefined, aliases: [] },
      { copied: true },
    );

    // Assert
    const button = root.querySelector('[data-testid="glossary-card-copy"]');
    expect(root.querySelector('[data-testid="glossary-card-risk"]')).toBeNull();
    expect(root.querySelector('[data-testid="glossary-card-aliases"]')).toBeNull();
    expect(button?.getAttribute('aria-label')).toBe('Link copiado');
    expect(button?.getAttribute('title')).toBe('Link copiado');
    expect(button?.textContent?.trim()).toBe('');
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('Link copiado');
  });

  // Cenário: link ainda não copiado.
  // Objetivo: manter a região de status presente e vazia para o anúncio posterior.
  it('should keep an empty status region before copying', async () => {
    // Arrange & Act
    const { root } = await renderCard(MOCK_TERM);

    // Assert
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
  });
});
