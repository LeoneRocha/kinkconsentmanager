import { TEST_OPT_OUT_LABELS } from '../../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import {
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { UiFeedbackHostService } from '../../../../core/services';
import { ClassicKinkSheetComponent } from './classic-kink-sheet.component';
import { FakeIntersectionObserver } from '../../../../core/testing/fake-intersection-observer';
import { buildGroup } from '../../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';

const MOCK_SCALES: readonly ScaleOption[] = [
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
];

const MOCK_GROUPS: readonly GroupDefinition[] = [
  buildGroup({
    id: 'grp_safety',
    order: 1,
    defaultDualRole: false,
    rolePairId: ChecklistRolePairType.General,
    items: [
      { id: 'item_safeword', type: ChecklistQuestionType.SingleChoice, options: ['opt_traffic'] },
    ],
  }),
  buildGroup({
    id: 'grp_bondage',
    order: 2,
    defaultDualRole: true,
    rolePairId: ChecklistRolePairType.GivingReceiving,
    items: [
      { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix, dualRole: true },
      { id: 'item_cuffs', type: ChecklistQuestionType.ScaleMatrix, dualRole: false },
    ],
  }),
];

const MOCK_TEXTS: ResolvedPreviewTexts = {
  title: 'Kink Consent Manager',
  schemaVersionLabel: 'Schema Version',
  generatedAtLabel: 'Generated at',
  generatedAtValue: '2026-11-22',
  notAnsweredLabel: 'Not answered',
  otherLabel: 'Other',
  optOutLabels: TEST_OPT_OUT_LABELS,
  scales: {
    hard_limit: 'Hard Limit',
    soft_limit: 'Soft Limit',
    curious: 'Curious',
    enjoy: 'Enjoy',
    favorite: 'Favorite',
  },
  roles: {
    general: { primary: 'General' },
    giving_receiving: { primary: 'Giving', secondary: 'Receiving' },
  },
  groups: {
    grp_safety: { title: 'Safety', description: 'Pre-scene rules.' },
    grp_bondage: { title: 'Bondage', description: 'Ropes & cuffs.' },
  },
  items: {
    item_safeword: { label: 'Safeword' },
    item_rope: { label: 'Rope Bondage' },
    item_cuffs: { label: 'Handcuffs' },
  },
  options: {
    opt_traffic: 'Traffic Light',
  },
};

describe('ClassicKinkSheetComponent', () => {
  let fixture: ComponentFixture<ClassicKinkSheetComponent>;
  let component: ClassicKinkSheetComponent;

  const setBaseInputs = async (overrides?: {
    groups?: readonly GroupDefinition[];
    answers?: Readonly<Record<string, ItemResponseValue>>;
  }): Promise<void> => {
    fixture.componentRef.setInput('groups', overrides?.groups ?? MOCK_GROUPS);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('answers', overrides?.answers ?? {});
    fixture.componentRef.setInput('texts', MOCK_TEXTS);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClassicKinkSheetComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        notificationOkAction: 'OK',
      },
    });

    fixture = TestBed.createComponent(ClassicKinkSheetComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  });

  // Cenário: Renderização clássica em blocos agrupados com cabeçalho tabular único por grupo e sem repetição nas linhas.
  // Objetivo: Garantir que Giving/Receiving apareçam alinhados apenas no cabeçalho tabular e os grupos de escala mantenham aria-labels acessíveis.
  it('should render grouped category blocks with tabular Giving/Receiving header without repeating captions per row', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const blocks = hostEl.querySelectorAll('.classic-block');
    expect(blocks).toHaveLength(2);

    const roleHeader = hostEl.querySelector('.classic-block__roles');
    expect(roleHeader).not.toBeNull();
    expect(roleHeader?.classList.contains('classic-block__roles--dual')).toBe(true);
    expect(roleHeader?.querySelector('.classic-block__roles-divider')).not.toBeNull();
    expect(
      Array.from(roleHeader?.querySelectorAll('.classic-block__role-tag') ?? []).map((el) =>
        el.textContent?.trim(),
      ),
    ).toEqual(['Giving', 'Receiving']);

    expect(hostEl.querySelectorAll('.classic-row__role-caption')).toHaveLength(0);
    expect(hostEl.querySelectorAll('app-dynamic-question-item')).toHaveLength(1);
    expect(hostEl.querySelectorAll('.classic-row__dot-group')).toHaveLength(3);

    const firstMatrixRow = hostEl.querySelector('.classic-row:not(.classic-row--complex)')!;
    const children = Array.from(firstMatrixRow.children).map((el) => el.className);
    expect(children[0]).toContain('classic-row__item-meta');
    expect(children[1]).toContain('classic-row__scales');
    expect(children[1]).toContain('classic-row__scales--dual');

    const radiogroups = firstMatrixRow.querySelectorAll('[role="radiogroup"]');
    expect(radiogroups[0].getAttribute('aria-label')).toContain('Giving');
    expect(radiogroups[1].getAttribute('aria-label')).toContain('Receiving');
  });

  // Cenário: Clique nos círculos de escala no modo Clássico para marcar e limpar resposta.
  // Objetivo: Emitir answerChange com primaryScale/secondaryScale e alternar para undefined ao clicar novamente.
  it('should select and toggle scale circles on click and emit readItemAloud and finishChecklist', async () => {
    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((ev) => emitted.push(ev));

    const hostEl = fixture.nativeElement as HTMLElement;
    const dotGroups = hostEl.querySelectorAll('.classic-row__dot-group');
    const primaryDots = dotGroups[0].querySelectorAll<HTMLButtonElement>('.classic-row__dot');

    primaryDots[3].click();
    expect(emitted[0]).toEqual({
      itemId: 'item_rope',
      patch: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });

    await setBaseInputs({
      answers: { item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy } },
    });

    const refreshedPrimaryDots = hostEl
      .querySelectorAll('.classic-row__dot-group')[0]
      .querySelectorAll<HTMLButtonElement>('.classic-row__dot');
    refreshedPrimaryDots[3].click();
    expect(emitted[1]).toEqual({ itemId: 'item_rope', patch: { primaryScale: undefined } });

    const spoken: ItemDefinition[] = [];
    component.readItemAloud.subscribe((item) => spoken.push(item));
    hostEl.querySelector<HTMLButtonElement>('.classic-row__speak-btn')?.click();
    expect(spoken.map((i) => i.id)).toEqual(['item_rope']);

    const finishSpy = jest.fn<void, []>();
    component.finishChecklist.subscribe(finishSpy);
    const finishBtn = hostEl.querySelector<HTMLButtonElement>('.classic-sheet__finish-btn')!;
    expect(finishBtn.classList.contains('classic-sheet__finish-btn--ready')).toBe(false);

    finishBtn.click();
    expect(finishSpy).toHaveBeenCalledTimes(1);

    await setBaseInputs({
      answers: {
        item_safeword: { selectedOption: 'opt_traffic' },
        item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
        item_cuffs: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });
    expect(finishBtn.classList.contains('classic-sheet__finish-btn--ready')).toBe(true);
  });

  // Cenário: Lista vazia após filtragem no modo Clássico.
  // Objetivo: Exibir aviso vazio sem blocos de categoria.
  it('should render empty state when filtered groups list is empty', async () => {
    await setBaseInputs({ groups: [] });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.classic-sheet__empty')).not.toBeNull();
    expect(hostEl.querySelector('.classic-block')).toBeNull();
  });

  it('should open feedback modal popup via UiFeedbackHostService with category description when clicking group info button', () => {
    const feedbackHost = fixture.debugElement.injector.get(UiFeedbackHostService);
    const modalSpy = jest.spyOn(feedbackHost, 'modalAlert').mockReturnValue(of(true));

    const hostEl = fixture.nativeElement as HTMLElement;
    const infoBtn = hostEl.querySelector<HTMLButtonElement>('.classic-block__info-btn');
    expect(infoBtn).not.toBeNull();
    infoBtn!.click();

    expect(modalSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Safety',
        message: 'Pre-scene rules.',
        icon: 'fa-solid fa-circle-info',
      }),
    );
  });

  // Cenário: Expansão e recolhimento individual e global das categorias no Modo Clássico.
  // Objetivo: Garantir alternância pelo botão/cabeçalho sem colapsar ao abrir o botão de info, usando fa-angles-up/down.
  it('should collapse and expand individual blocks and all blocks without collapsing on info button click', async () => {
    const feedbackHost = fixture.debugElement.injector.get(UiFeedbackHostService);
    jest.spyOn(feedbackHost, 'modalAlert').mockReturnValue(of(true));

    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleAllBtn = hostEl.querySelector<HTMLButtonElement>('.classic-sheet__toggle-all-btn')!;
    const blockToggleBtns = Array.from(
      hostEl.querySelectorAll<HTMLButtonElement>('.classic-block__toggle-btn'),
    );
    const blockHeaders = Array.from(hostEl.querySelectorAll<HTMLElement>('.classic-block__header'));
    const blocks = Array.from(hostEl.querySelectorAll<HTMLElement>('.classic-block'));

    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleAllBtn.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(blockToggleBtns).toHaveLength(2);
    expect(blockToggleBtns.every((b) => b.querySelector('i.fa-angles-up') !== null)).toBe(true);

    // Clicar no botão info não deve recolher o bloco
    hostEl.querySelector<HTMLButtonElement>('.classic-block__info-btn')!.click();
    await fixture.whenStable();
    expect(blockToggleBtns[0].getAttribute('aria-expanded')).toBe('true');
    expect(blocks[0].querySelector('.classic-block__rows')).not.toBeNull();

    // Recolher bloco individual pelo botão
    blockToggleBtns[1].click();
    await fixture.whenStable();
    expect(blockToggleBtns[1].getAttribute('aria-expanded')).toBe('false');
    expect(blockToggleBtns[1].querySelector('i.fa-angles-down')).not.toBeNull();
    expect(blocks[1].querySelector('.classic-block__roles')).toBeNull();
    expect(blocks[1].querySelector('.classic-block__rows')).toBeNull();
    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleAllBtn.querySelector('i.fa-angles-down')).not.toBeNull();

    // Expandir novamente pelo cabeçalho do bloco
    blockHeaders[1].click();
    await fixture.whenStable();
    expect(blockToggleBtns[1].getAttribute('aria-expanded')).toBe('true');
    expect(blocks[1].querySelector('.classic-block__rows')).not.toBeNull();
    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleAllBtn.querySelector('i.fa-angles-up')).not.toBeNull();

    // Recolher e expandir tudo pelo botão global
    toggleAllBtn.click();
    await fixture.whenStable();
    expect(blocks.every((b) => b.querySelector('.classic-block__rows') === null)).toBe(true);
    expect(toggleAllBtn.querySelector('i.fa-angles-down')).not.toBeNull();

    toggleAllBtn.click();
    await fixture.whenStable();
    expect(blocks.every((b) => b.querySelector('.classic-block__rows') !== null)).toBe(true);
    expect(toggleAllBtn.querySelector('i.fa-angles-up')).not.toBeNull();
  });

  // Cenário: Catálogo já ordenado entregue ao modo Clássico com o metadado 'order' contradizendo a sequência recebida.
  // Objetivo: Garantir que os blocos sigam a ordem do schema recebido, sem reordenar por 'order'.
  it('should render category blocks in the received schema order', async () => {
    await setBaseInputs({ groups: [...MOCK_GROUPS].reverse() });

    const blocks = (fixture.nativeElement as HTMLElement).querySelectorAll('.classic-block');
    expect(blocks[0].textContent).toContain('Bondage');
    expect(blocks[1].textContent).toContain('Safety');
  });

  describe('review by visibility', () => {
    let restoreObserver: (() => void) | null = null;
    const REVIEW_GROUPS: readonly GroupDefinition[] = [
      buildGroup({
        id: 'grp_profile',
        order: 1,
        defaultDualRole: false,
        rolePairId: ChecklistRolePairType.General,
        items: [
          {
            id: 'item_eligible',
            type: ChecklistQuestionType.SingleChoice,
            options: ['opt_traffic'],
            profileEligible: true,
          },
          {
            id: 'item_regular',
            type: ChecklistQuestionType.SingleChoice,
            options: ['opt_traffic'],
          },
        ],
      }),
    ];
    const PREFILLED: ItemResponseValue = {
      selectedOption: 'opt_traffic',
      reviewStatus: ChecklistReviewStatusType.Prefilled,
    };

    beforeEach(() => {
      restoreObserver = FakeIntersectionObserver.install();
    });

    afterEach(() => {
      jest.useRealTimers();
      restoreObserver?.();
      jest.restoreAllMocks();
    });

    // Cenário: pergunta elegível ao perfil pré-preenchida, ao lado de outra não elegível também pré-preenchida.
    // Objetivo: só a elegível é observada e, ao ficar visível, emite a revisão com o ID dela.
    it('should review only the profile-eligible prefilled question once it becomes visible', async () => {
      const emitted: (readonly string[])[] = [];
      component.itemsReviewed.subscribe((ids) => emitted.push(ids));
      await setBaseInputs({
        groups: REVIEW_GROUPS,
        answers: { item_eligible: PREFILLED, item_regular: PREFILLED },
      });
      expect(FakeIntersectionObserver.activeCount).toBe(1);

      jest.useFakeTimers();
      FakeIntersectionObserver.showAll();
      jest.advanceTimersByTime(500);

      expect(emitted).toEqual([['item_eligible']]);
    });

    // Cenário: pergunta elegível já revisada.
    // Objetivo: nenhum observador é criado.
    it('should not observe questions that are already reviewed', async () => {
      await setBaseInputs({
        groups: REVIEW_GROUPS,
        answers: {
          item_eligible: { ...PREFILLED, reviewStatus: ChecklistReviewStatusType.Reviewed },
        },
      });

      expect(FakeIntersectionObserver.activeCount).toBe(0);
    });

    // Cenário: o host informa os textos da marca para uma pergunta pré-preenchida.
    // Objetivo: a marca aparece na linha complexa do modo clássico.
    it('should render the prefilled badge in the complex row', async () => {
      fixture.componentRef.setInput('prefilledLabel', 'Prefilled');
      fixture.componentRef.setInput('prefilledAriaLabel', 'Prefilled from profile');
      await setBaseInputs({ groups: REVIEW_GROUPS, answers: { item_eligible: PREFILLED } });

      const badges = (fixture.nativeElement as HTMLElement).querySelectorAll(
        '.classic-row--complex .question-item__prefilled-badge',
      );
      expect(badges).toHaveLength(1);
    });
  });

  // Cenário: cabeçalho do Clássico com explicação dos papéis.
  // Objetivo: um botão por papel, fora de aria-hidden, que explica sem responder nem recolher o grupo.
  it('should explain each role from the header without answering or collapsing', async () => {
    // Arrange
    const modalSpy = jest
      .spyOn(TestBed.inject(UiFeedbackHostService), 'modalAlert')
      .mockReturnValue(of(true));
    const emitted = jest.fn();
    component.answerChange.subscribe(emitted);
    const texts = component.texts();
    const roles = Object.fromEntries(
      Object.entries(texts.roles).map(([key, labels]) => [
        key,
        { ...labels, primaryTooltip: 'Explica o primeiro.', secondaryTooltip: 'Explica o outro.' },
      ]),
    );
    fixture.componentRef.setInput('texts', { ...texts, roles });
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;
    const header = hostEl.querySelector('.classic-block__roles--dual') as HTMLElement;
    const buttons = header.querySelectorAll<HTMLButtonElement>('app-role-info-button button');

    // Act
    buttons[1].click();
    await fixture.whenStable();

    // Assert
    expect(buttons).toHaveLength(2);
    expect(buttons[0].closest('[aria-hidden="true"]')).toBeNull();
    expect(modalSpy).toHaveBeenCalledWith(expect.objectContaining({ message: 'Explica o outro.' }));
    expect(emitted).not.toHaveBeenCalled();
    expect(hostEl.querySelector('.classic-block--collapsed')).toBeNull();
  });

  describe('simplified edition skip', () => {
    const SIMPLIFIED_SCALES: readonly ScaleOption[] = [
      {
        id: ChecklistScaleLevelType.NotApplicable,
        order: 1,
        color: '#546E7A',
        contrastColor: '#FFFFFF',
        icon: 'fa-solid fa-circle-minus',
      },
      {
        id: ChecklistScaleLevelType.HardLimit,
        order: 2,
        color: '#D32F2F',
        contrastColor: '#FFFFFF',
        icon: 'fa-solid fa-ban',
      },
      {
        id: ChecklistScaleLevelType.Curious,
        order: 4,
        color: '#FBC02D',
        contrastColor: '#111827',
        icon: 'fa-solid fa-compass',
      },
      {
        id: ChecklistScaleLevelType.Enjoy,
        order: 5,
        color: '#388E3C',
        contrastColor: '#FFFFFF',
        icon: 'fa-solid fa-thumbs-up',
      },
    ];

    const renderSimplified = async (
      answers: Readonly<Record<string, ItemResponseValue>> = {},
    ): Promise<void> => {
      fixture.componentRef.setInput('scales', SIMPLIFIED_SCALES);
      fixture.componentRef.setInput('versionType', ChecklistVersionType.Simplified);
      fixture.componentRef.setInput('answers', answers);
      fixture.componentRef.setInput('texts', {
        ...MOCK_TEXTS,
        scales: {
          ...MOCK_TEXTS.scales,
          hard_limit: 'No',
          curious: 'Maybe',
          enjoy: 'Yes',
          not_applicable: 'Not applicable',
        },
      });
      await fixture.whenStable();
    };

    // Cenário: modo Clássico na Simplificada.
    // Objetivo: três bolinhas por papel e nenhum Pular dentro das linhas.
    it('should render three dots per role and no per-question skip', async () => {
      // Arrange / Act
      await renderSimplified();
      const hostEl = fixture.nativeElement as HTMLElement;
      const dualDots = hostEl
        .querySelectorAll('.classic-row__dot-group')[0]
        .querySelectorAll('.classic-row__dot');

      // Assert
      expect(dualDots).toHaveLength(3);
      expect(
        hostEl
          .querySelector('.classic-row__dot-group')
          ?.classList.contains('classic-row__dot-group--trio'),
      ).toBe(true);
      expect(hostEl.querySelector('.classic-row app-skip-question-link')).toBeNull();
    });

    // Cenário: pergunta pulada; Não no papel primário.
    // Objetivo: nenhuma bolinha marcada; o outro papel continua 0.
    it('should keep the other classic role at 0 after answering one skipped role', async () => {
      // Arrange
      await renderSimplified({
        item_rope: {
          primaryScale: ChecklistScaleLevelType.NotApplicable,
          secondaryScale: ChecklistScaleLevelType.NotApplicable,
        },
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      const selected = hostEl.querySelectorAll('.classic-row__dot--selected');
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      hostEl
        .querySelectorAll('.classic-row__dot-group')[0]
        .querySelectorAll<HTMLButtonElement>('.classic-row__dot')[0]
        .click();

      // Assert
      expect(selected).toHaveLength(0);
      expect(
        Array.from(hostEl.querySelectorAll('.classic-row__not-applicable'), (node) =>
          node.textContent?.trim(),
        ),
      ).toEqual(['Not applicable', 'Not applicable']);
      expect(emitted).toEqual([
        { itemId: 'item_rope', patch: { primaryScale: ChecklistScaleLevelType.HardLimit } },
      ]);
    });

    // Cenário: pergunta pulada; Não só no papel primário.
    // Objetivo: o outro papel mostra "Não se aplica" junto às bolinhas, sem quarto botão.
    it('should show not applicable next to the classic role that stays at 0', async () => {
      // Arrange / Act
      await renderSimplified({
        item_rope: {
          primaryScale: ChecklistScaleLevelType.HardLimit,
          secondaryScale: ChecklistScaleLevelType.NotApplicable,
        },
      });
      const row = (fixture.nativeElement as HTMLElement).querySelector(
        '.classic-row:not(.classic-row--complex)',
      )!;
      const cols = row.querySelectorAll('.classic-row__role-col');

      // Assert
      expect(cols[0].querySelector('.classic-row__not-applicable')).toBeNull();
      expect(cols[1].querySelector('.classic-row__not-applicable')?.textContent?.trim()).toBe(
        'Not applicable',
      );
      expect(cols[0].querySelectorAll('.classic-row__dot')).toHaveLength(3);
      expect(cols[1].querySelectorAll('.classic-row__dot')).toHaveLength(3);
    });

    // Cenário: edição atual sem versionType Simplificada.
    // Objetivo: cinco bolinhas do mock e nenhum link Pular.
    it('should keep the current dots and hide skip outside Simplified', () => {
      // Arrange
      const hostEl = fixture.nativeElement as HTMLElement;

      // Assert
      expect(
        hostEl.querySelectorAll('.classic-row__dot-group')[0].querySelectorAll('.classic-row__dot'),
      ).toHaveLength(5);
      expect(hostEl.querySelector('app-skip-question-link')).toBeNull();
    });
  });

  describe('group skip in the footer', () => {
    const zero = ChecklistScaleLevelType.NotApplicable;
    const SKIP_TEXTS = {
      skip: 'Skip',
      hint: 'Open groups; answers are replaced',
      skipped: 'Undo skip',
    };
    const footerSkip = (): HTMLButtonElement | null =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        'app-skip-question-link button',
      );

    // Cenário: Simplificada com todos os grupos abertos.
    // Objetivo: um só botão que grava 0 em todas as perguntas em um único evento.
    it('should skip every visible question with a single event', async () => {
      // Arrange
      fixture.componentRef.setInput('versionType', ChecklistVersionType.Simplified);
      fixture.componentRef.setInput('skipTexts', SKIP_TEXTS);
      await fixture.whenStable();
      const emitSpy = jest.fn();
      component.answersChange.subscribe(emitSpy);

      // Act
      footerSkip()!.click();

      // Assert
      expect(
        (fixture.nativeElement as HTMLElement).querySelectorAll('app-skip-question-link'),
      ).toHaveLength(1);
      expect(emitSpy).toHaveBeenCalledTimes(1);
      expect(emitSpy.mock.calls[0][0].length).toBeGreaterThan(0);
      for (const change of emitSpy.mock.calls[0][0]) {
        expect(change.patch.primaryScale).toBe(zero);
      }
      expect(footerSkip()!.getAttribute('title')).toBe(SKIP_TEXTS.hint);
      expect(footerSkip()!.getAttribute('aria-label')).toBe(
        `${SKIP_TEXTS.skip}. ${SKIP_TEXTS.hint}`,
      );
    });

    // Cenário: edição diferente da Simplificada.
    // Objetivo: sem o botão no rodapé.
    it('should not render the footer skip outside Simplified', async () => {
      // Arrange
      fixture.componentRef.setInput('skipTexts', SKIP_TEXTS);

      // Act
      await fixture.whenStable();

      // Assert
      expect(footerSkip()).toBeNull();
    });
  });
});
