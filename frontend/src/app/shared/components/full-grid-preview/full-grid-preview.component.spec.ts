import { TEST_OPT_OUT_LABELS } from '../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ChecklistSchema,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  ResolvedPreviewTexts,
} from '../../../core/models';
import { FullGridPreviewComponent } from './full-grid-preview.component';
import { buildGroup, buildSchema } from '../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../core/models/enums';

const MOCK_SCHEMA: ChecklistSchema = {
  schemaVersion: '1.0.0',
  scales: [
    {
      id: ChecklistScaleLevelType.HardLimit,
      order: 1,
      color: '#D32F2F',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-ban',
    },
    {
      id: ChecklistScaleLevelType.SoftLimit,
      order: 2,
      color: '#F57C00',
      contrastColor: '#111827',
      icon: 'pi pi-exclamation-triangle',
    },
    {
      id: ChecklistScaleLevelType.Curious,
      order: 3,
      color: '#FBC02D',
      contrastColor: '#111827',
      icon: 'pi pi-question-circle',
    },
    {
      id: ChecklistScaleLevelType.Enjoy,
      order: 4,
      color: '#388E3C',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-thumbs-up',
    },
    {
      id: ChecklistScaleLevelType.Favorite,
      order: 5,
      color: '#7B1FA2',
      contrastColor: '#FFFFFF',
      icon: 'pi pi-heart-fill',
    },
  ],
  groups: [
    buildGroup({
      id: 'group_general',
      order: 2,
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        { id: 'item_single_scale', type: ChecklistQuestionType.ScaleMatrix, dualRole: false },
        {
          id: 'item_multi',
          type: ChecklistQuestionType.MultipleChoice,
          options: ['opt_verbal', 'opt_gestural'],
          allowOtherOption: true,
        },
        {
          id: 'item_single_choice',
          type: ChecklistQuestionType.SingleChoice,
          options: ['opt_always', 'opt_sometimes'],
          allowOtherOption: true,
        },
        {
          id: 'item_notes',
          type: ChecklistQuestionType.RestrictedText,
          maxLength: 300,
        },
      ],
    }),
    buildGroup({
      id: 'group_bondage',
      order: 1,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [
        { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix },
        { id: 'item_blindfold', type: ChecklistQuestionType.ScaleMatrix, dualRole: true },
      ],
    }),
  ],
};

const MOCK_TEXTS: ResolvedPreviewTexts = {
  title: 'Checklist de Consentimento',
  schemaVersionLabel: 'Versão do Schema',
  generatedAtLabel: 'Gerado em',
  generatedAtValue: '2026-11-22 18:30',
  notAnsweredLabel: 'Não respondido',
  otherLabel: 'Outro',
  optOutLabels: TEST_OPT_OUT_LABELS,
  scales: {
    hard_limit: 'Limite Rígido',
    soft_limit: 'Limite Flexível',
    curious: 'Curioso',
    enjoy: 'Gosto',
    favorite: 'Favorito',
  },
  roles: {
    giving_receiving: { primary: 'Ativo', secondary: 'Passivo' },
    general: { primary: 'Geral' },
  },
  groups: {
    group_bondage: { title: 'Bondage', description: 'Práticas de contenção' },
    group_general: { title: 'Comunicação & Notas' },
  },
  items: {
    item_rope: { label: 'Cordas (Shibari)' },
    item_blindfold: { label: 'Vendas' },
    item_single_scale: { label: 'Conversa pós-cena' },
    item_multi: { label: 'Sinais de segurança' },
    item_single_choice: { label: 'Frequência de check-in' },
    item_notes: { label: 'Observações adicionais' },
  },
  options: {
    opt_verbal: 'Palavra de segurança',
    opt_gestural: 'Sinal gestual',
    opt_always: 'Sempre',
    opt_sometimes: 'Às vezes',
  },
};

describe('FullGridPreviewComponent', () => {
  let fixture: ComponentFixture<FullGridPreviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FullGridPreviewComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FullGridPreviewComponent);
    fixture.componentRef.setInput('schema', MOCK_SCHEMA);
    fixture.componentRef.setInput('texts', MOCK_TEXTS);
    fixture.componentRef.setInput('answers', {});
    await fixture.whenStable();
  });

  // Cenário: texts com groupOrders invertendo a ordem do catálogo (bondage 10, general 20).
  // Objetivo: Renderizar os grupos na ordem do idioma.
  it('should render groups by texts.groupOrders', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    fixture.componentRef.setInput('texts', {
      ...MOCK_TEXTS,
      groupOrders: { group_bondage: 10, group_general: 20 },
    });
    await fixture.whenStable();

    // Assert
    const ids = Array.from(hostEl.querySelectorAll<HTMLElement>('.preview-group')).map((el) =>
      el.getAttribute('data-group-id'),
    );
    expect(ids).toEqual(['group_bondage', 'group_general']);
  });

  // Cenário: checklist UserCustom com groupOrders no texts.
  // Objetivo: Ignorar groupOrders e manter a ordem do catálogo.
  it('should ignore texts.groupOrders for UserCustom schemas', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    fixture.componentRef.setInput('texts', {
      ...MOCK_TEXTS,
      groupOrders: { group_bondage: 10, group_general: 20 },
    });
    fixture.componentRef.setInput('schema', {
      ...MOCK_SCHEMA,
      versionType: ChecklistVersionType.UserCustom,
    });
    await fixture.whenStable();

    // Assert
    const ids = Array.from(hostEl.querySelectorAll<HTMLElement>('.preview-group')).map((el) =>
      el.getAttribute('data-group-id'),
    );
    expect(ids).toEqual(['group_general', 'group_bondage']);
  });

  // Cenário: Schema recebido do catálogo já ordenado.
  // Objetivo: Renderizar os grupos na ordem de entrada, sem reordenar por 'order'.
  it('should render metadata header, top legend, and groups vertically in input order', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    // O título "Checklist" fica só no cabeçalho da página; a prévia não repete.
    expect(hostEl.querySelector('.full-grid-preview__title')).toBeNull();
    expect(hostEl.textContent).not.toContain('Checklist de Consentimento');
    expect(hostEl.textContent).not.toContain('Versão do Schema');
    expect(hostEl.textContent).not.toContain('1.0.0');
    expect(hostEl.textContent).toContain('2026-11-22 18:30');
    expect(hostEl.querySelector('app-legend-bar')).not.toBeNull();

    const groups = hostEl.querySelectorAll<HTMLElement>('.preview-group');
    expect(groups).toHaveLength(2);
    expect(groups[0].getAttribute('data-group-id')).toBe('group_general');
    expect(groups[1].getAttribute('data-group-id')).toBe('group_bondage');
  });

  it('should render dual-role columns for dual-role groups and single value column for single-role groups', async () => {
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Favorite,
      },
      item_single_scale: { primaryScale: ChecklistScaleLevelType.Curious },
    };
    fixture.componentRef.setInput('answers', answers);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const bondageGroup = hostEl.querySelector('[data-group-id="group_bondage"]')!;
    const bondageHeaders = bondageGroup.querySelectorAll('thead th');
    expect(bondageHeaders).toHaveLength(2);
    expect(bondageHeaders[0].textContent?.trim()).toBe('Ativo');
    expect(bondageHeaders[1].textContent?.trim()).toBe('Passivo');

    const ropeRow = bondageGroup.querySelector('[data-item-id="item_rope"]')!;
    const ropeCells = ropeRow.querySelectorAll('td.preview-row__value--dual');
    expect(ropeCells).toHaveLength(2);
    expect(ropeCells[0].textContent).toContain('Gosto');
    expect(ropeCells[1].textContent).toContain('Favorito');

    const generalGroup = hostEl.querySelector('[data-group-id="group_general"]')!;
    expect(generalGroup.querySelector('thead')).toBeNull();

    const singleScaleRow = generalGroup.querySelector('[data-item-id="item_single_scale"]')!;
    const singleCells = singleScaleRow.querySelectorAll('td.preview-row__value--single');
    expect(singleCells).toHaveLength(1);
    expect(singleCells[0].textContent).toContain('Curioso');
  });

  it('should format multiple_choice, otherText, single_choice, and restricted_text answers', async () => {
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      item_multi: {
        selectedOptions: ['opt_verbal', OTHER_OPTION_VALUE],
        otherText: 'Bolinha na mão',
      },
      item_single_choice: {
        selectedOption: OTHER_OPTION_VALUE,
        otherText: 'A cada 15 min',
      },
      item_notes: {
        customText: 'Sempre hidratar após a cena.',
      },
    };
    fixture.componentRef.setInput('answers', answers);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;

    const multiRow = hostEl.querySelector('[data-item-id="item_multi"]')!;
    expect(multiRow.textContent).toContain('Palavra de segurança, Outro: Bolinha na mão');

    const singleChoiceRow = hostEl.querySelector('[data-item-id="item_single_choice"]')!;
    expect(singleChoiceRow.textContent).toContain('Outro: A cada 15 min');

    const notesRow = hostEl.querySelector('[data-item-id="item_notes"]')!;
    expect(notesRow.textContent).toContain('Sempre hidratar após a cena.');
  });

  it('should display notAnsweredLabel for unanswered items across all question types', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    const ropeRow = hostEl.querySelector('[data-item-id="item_rope"]')!;
    const ropeUnanswered = ropeRow.querySelectorAll('.preview-unanswered');
    expect(ropeUnanswered).toHaveLength(2);
    expect(ropeUnanswered[0].textContent?.trim()).toBe('Não respondido');
    expect(ropeUnanswered[1].textContent?.trim()).toBe('Não respondido');

    const multiRow = hostEl.querySelector('[data-item-id="item_multi"]')!;
    expect(multiRow.querySelector('.preview-unanswered')?.textContent?.trim()).toBe(
      'Não respondido',
    );

    const notesRow = hostEl.querySelector('[data-item-id="item_notes"]')!;
    expect(notesRow.querySelector('.preview-unanswered')?.textContent?.trim()).toBe(
      'Não respondido',
    );
  });

  it('should apply printMode modifier class when printMode is true', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const article = hostEl.querySelector('.full-grid-preview')!;
    expect(article.classList.contains('full-grid-preview--print')).toBe(false);

    fixture.componentRef.setInput('printMode', true);
    await fixture.whenStable();

    expect(article.classList.contains('full-grid-preview--print')).toBe(true);
  });

  it('should render the classic multi-column circle layout when layout is classic', async () => {
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Favorite,
      },
      item_single_scale: { primaryScale: ChecklistScaleLevelType.Curious },
      item_multi: {
        selectedOptions: ['opt_verbal', OTHER_OPTION_VALUE],
        otherText: 'Bolinha na mão',
      },
      item_notes: { customText: 'Sempre hidratar após a cena.' },
    };
    fixture.componentRef.setInput('answers', answers);
    fixture.componentRef.setInput('layout', 'classic');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const article = hostEl.querySelector('.full-grid-preview')!;
    expect(article.classList.contains('full-grid-preview--classic')).toBe(true);
    expect(hostEl.querySelector('app-legend-bar')).toBeNull();

    const legendDots = hostEl.querySelectorAll('.classic-preview__legend-dot');
    expect(legendDots).toHaveLength(6);

    const ropeDots = hostEl.querySelectorAll(
      '[data-item-id="item_rope"] .classic-preview__dot--filled',
    );
    expect(ropeDots).toHaveLength(2);

    const singleScaleDots = hostEl.querySelectorAll(
      '[data-item-id="item_single_scale"] .classic-preview__dot',
    );
    expect(singleScaleDots).toHaveLength(1);

    const textRow = hostEl.querySelector('[data-item-id="item_notes"]')!;
    expect(textRow.textContent).toContain('Sempre hidratar após a cena.');
  });

  // Cenário: recusa (0) em pergunta de texto, na prévia e no link público, que usam este componente.
  // Objetivo: mostrar o rótulo e contar como respondida, nos dois layouts.
  it.each(['classic', 'modern'] as const)(
    'should show the opt-out label in the %s layout',
    async (layout) => {
      // Arrange
      fixture.componentRef.setInput('layout', layout);

      // Act
      fixture.componentRef.setInput('answers', {
        item_notes: { optOut: ChecklistOptOutType.NotApplicable },
      });
      await fixture.whenStable();

      // Assert
      const row = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-item-id="item_notes"]',
      )!;
      expect(row.textContent).toContain(TEST_OPT_OUT_LABELS.notApplicable);
    },
  );

  it('should show owner attribution near generated date in classic and modern layouts', async () => {
    fixture.componentRef.setInput('texts', {
      ...MOCK_TEXTS,
      owner: 'admin',
      ownerLabel: 'Checklist preenchido por',
    });
    fixture.componentRef.setInput('layout', 'classic');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const classicOwner = hostEl.querySelector('[data-testid="preview-owner"]');
    expect(classicOwner?.textContent).toContain('Checklist preenchido por');
    expect(classicOwner?.textContent).toContain('admin');
    expect(hostEl.querySelector('.classic-preview__date')?.textContent).toContain('Gerado em');
    expect(hostEl.querySelector('.classic-preview__title')).toBeNull();

    fixture.componentRef.setInput('layout', 'modern');
    await fixture.whenStable();
    expect(hostEl.querySelector('[data-testid="preview-owner"]')?.textContent?.trim()).toBe(
      'admin',
    );
    expect(hostEl.querySelector('[data-testid="preview-owner-label"]')?.textContent?.trim()).toBe(
      'Checklist preenchido por',
    );
  });
  // Cenário: textos com o rótulo da edição nos layouts Clássico e Moderno, e textos sem ele.
  // Objetivo: o rótulo aparece no cabeçalho só quando vem no payload (prévia, PNG e impressão compartilham o componente).
  it.each(['classic', 'modern'] as const)(
    'should show the edition label in the %s header only when provided',
    async (layout) => {
      // Arrange
      fixture.componentRef.setInput('layout', layout);

      // Act
      fixture.componentRef.setInput('texts', { ...MOCK_TEXTS, editionLabel: 'Edição Completa' });
      await fixture.whenStable();

      // Assert
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.querySelector('[data-testid="preview-edition"]')?.textContent).toContain(
        'Edição Completa',
      );

      fixture.componentRef.setInput('texts', MOCK_TEXTS);
      await fixture.whenStable();
      expect(hostEl.querySelector('[data-testid="preview-edition"]')).toBeNull();
    },
  );

  // Cenário: Visualização Moderna com uma categoria dividida na fronteira das colunas.
  // Objetivo: duas colunas, cabeçalho repetido com o sufixo e perguntas sem resposta presentes.
  it('should render two columns and repeat the header of a split category', async () => {
    // Arrange
    const splitSchema = buildSchema({
      groups: [
        buildGroup({
          id: 'group_long',
          items: Array.from({ length: 8 }, (_, index) => ({ id: `item_${index}` })),
        }),
      ],
    });
    fixture.componentRef.setInput('schema', splitSchema);
    fixture.componentRef.setInput('answers', {});
    fixture.componentRef.setInput('texts', {
      ...fixture.componentInstance.texts(),
      continuedSuffix: '(continuação)',
    });
    fixture.componentRef.setInput('layout', 'modern');

    // Act
    await fixture.whenStable();

    // Assert
    const hostEl = fixture.nativeElement as HTMLElement;
    const columns = hostEl.querySelectorAll('.full-grid-preview__column');
    expect(columns).toHaveLength(2);
    expect(columns[0].querySelectorAll('.preview-row')).toHaveLength(4);
    expect(columns[1].querySelectorAll('.preview-row')).toHaveLength(4);
    expect(columns[0].querySelector('.preview-group__continued')).toBeNull();
    expect(columns[1].querySelector('.preview-group__continued')?.textContent?.trim()).toBe(
      '(continuação)',
    );
  });
});
