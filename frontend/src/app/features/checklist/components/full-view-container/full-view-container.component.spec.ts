import { TEST_OPT_OUT_LABELS } from '../../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  GroupDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { FullViewContainerComponent } from './full-view-container.component';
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
    items: [{ id: 'item_safeword', type: ChecklistQuestionType.RestrictedText, maxLength: 200 }],
  }),
  buildGroup({
    id: 'grp_bondage',
    order: 2,
    defaultDualRole: true,
    rolePairId: ChecklistRolePairType.GivingReceiving,
    items: [{ id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix, dualRole: true }],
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
    grp_safety: { title: 'Safety & Health', description: 'Safewords and care.' },
    grp_bondage: { title: 'Bondage', description: 'Restraints and ropes.' },
  },
  items: {
    item_safeword: { label: 'Safeword Notes' },
    item_rope: { label: 'Rope Bondage' },
  },
  options: {},
};

describe('FullViewContainerComponent', () => {
  let fixture: ComponentFixture<FullViewContainerComponent>;
  let component: FullViewContainerComponent;

  const setBaseInputs = async (overrides?: {
    groups?: readonly GroupDefinition[];
    answers?: Readonly<Record<string, ItemResponseValue>>;
  }): Promise<void> => {
    fixture.componentRef.setInput('groups', overrides?.groups ?? MOCK_GROUPS);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('answers', overrides?.answers ?? {});
    fixture.componentRef.setInput('texts', MOCK_TEXTS);
    fixture.componentRef.setInput('noResultsText', 'No matching items found');
    fixture.componentRef.setInput('finishLabel', 'Finish & Export');
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FullViewContainerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FullViewContainerComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  });

  it('should render all groups expanded simultaneously with quick jump pills and question items', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const sections = hostEl.querySelectorAll('.full-view__section');
    const pills = hostEl.querySelectorAll('.full-view__pill');
    const questions = hostEl.querySelectorAll('app-dynamic-question-item');

    expect(sections).toHaveLength(2);
    expect(pills).toHaveLength(2);
    expect(questions).toHaveLength(2);
    expect(sections[0].textContent).toContain('Safety & Health');
    expect(sections[1].textContent).toContain('Bondage');
  });

  it('should display empty state with noResultsText when groups is empty', async () => {
    await setBaseInputs({ groups: [] });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.full-view')).toBeNull();
    const emptyEl = hostEl.querySelector('.full-view__empty');
    expect(emptyEl?.textContent).toContain('No matching items found');
  });

  it('should emit answerChange when any question item emits a change', async () => {
    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    const hostEl = fixture.nativeElement as HTMLElement;
    const sections = hostEl.querySelectorAll('.full-view__section');
    const scaleButtons = sections[1].querySelectorAll<HTMLButtonElement>('button[role="radio"]');

    scaleButtons[4].click();
    await fixture.whenStable();

    expect(emitted).toEqual([
      { itemId: 'item_rope', patch: { primaryScale: ChecklistScaleLevelType.Favorite } },
    ]);
  });

  it('should emit finishChecklist when finish CTA button is clicked', async () => {
    const finishSpy = jest.fn<void, []>();
    component.finishChecklist.subscribe(finishSpy);

    const hostEl = fixture.nativeElement as HTMLElement;
    const finishBtn = hostEl.querySelector<HTMLButtonElement>('.full-view__finish-btn');
    expect(finishBtn).not.toBeNull();
    expect(finishBtn!.classList.contains('full-view__finish-btn--ready')).toBe(false);
    finishBtn!.click();
    await fixture.whenStable();

    expect(finishSpy).toHaveBeenCalledTimes(1);

    await setBaseInputs({
      answers: {
        item_safeword: { customText: 'Vermelho' },
        item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });
    expect(finishBtn!.classList.contains('full-view__finish-btn--ready')).toBe(true);
  });

  it('should scroll smoothly to target group section when clicking a quick jump pill', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const targetSection = hostEl.querySelector('#checklist-group-grp_bondage') as HTMLElement;
    targetSection.getBoundingClientRect = () =>
      ({
        top: 400,
        bottom: 800,
        left: 0,
        right: 100,
        width: 100,
        height: 400,
        x: 0,
        y: 400,
        toJSON: () => ({}),
      }) as DOMRect;

    jest.spyOn(document, 'getElementById').mockReturnValue(targetSection);
    const scrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    const pills = hostEl.querySelectorAll<HTMLButtonElement>('.full-view__pill');
    pills[1].click();

    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth', top: expect.any(Number) }),
    );
    scrollToSpy.mockRestore();
  });

  // Cenário: Salto por categoria com o bloco da página fixo (desktop) ou solto e já fora da tela (tablet e celular).
  // Objetivo: Descontar o bloco só quando ele está fixo; senão, apenas o cabeçalho do app.
  it.each<[string, number, number]>([
    ['sticky', 300, 88],
    ['static', -200, 328],
  ])('should offset the jump according to the %s top block', async (position, blockBottom, top) => {
    // Arrange
    const addBar = (className: string, cssPosition: string, bottom: number): HTMLElement => {
      const bar = document.createElement('div');
      bar.className = className;
      bar.style.position = cssPosition;
      bar.getBoundingClientRect = () => ({ bottom }) as DOMRect;
      document.body.appendChild(bar);
      return bar;
    };
    const bars = [
      addBar('checklist-page__sticky-top', position, blockBottom),
      addBar('app-shell__sticky-top', 'sticky', 60),
    ];
    const target = document.createElement('div');
    target.getBoundingClientRect = () => ({ top: 400 }) as DOMRect;
    jest.spyOn(document, 'getElementById').mockReturnValue(target);
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    // Act
    component.jumpToGroup('grp_bondage');
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
    bars.forEach((bar) => bar.remove());

    // Assert
    expect(scrollTo).toHaveBeenCalledWith({ top, behavior: 'smooth' });
  });

  // Cenário: Expansão e recolhimento de seções no modo Visão Completa e autoexpansão via atalho rápido.
  // Objetivo: Garantir alternância por seção e botão global usando fa-angles-up/down e abertura automática ao clicar na pill.
  it('should collapse and expand individual sections, toggle all, and auto-expand collapsed sections on quick-jump', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleAllBtn = hostEl.querySelector<HTMLButtonElement>('.full-view__toggle-all-btn')!;
    const sectionToggleBtns = Array.from(
      hostEl.querySelectorAll<HTMLButtonElement>('.full-view__toggle-btn'),
    );
    const sectionHeaders = Array.from(
      hostEl.querySelectorAll<HTMLElement>('.full-view__section-header'),
    );
    const sections = Array.from(hostEl.querySelectorAll<HTMLElement>('.full-view__section'));

    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleAllBtn.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(sectionToggleBtns).toHaveLength(2);
    expect(sectionToggleBtns.every((b) => b.querySelector('i.fa-angles-up') !== null)).toBe(true);

    // Recolher uma seção pelo botão
    sectionToggleBtns[1].click();
    await fixture.whenStable();
    expect(sectionToggleBtns[1].getAttribute('aria-expanded')).toBe('false');
    expect(sectionToggleBtns[1].querySelector('i.fa-angles-down')).not.toBeNull();
    expect(sections[1].querySelector('.full-view__section-desc')).toBeNull();
    expect(sections[1].querySelector('.full-view__items')).toBeNull();
    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('false');

    // Clicar no atalho rápido deve expandir automaticamente a seção antes de rolar
    const targetSection = hostEl.querySelector('#checklist-group-grp_bondage') as HTMLElement;
    targetSection.getBoundingClientRect = () =>
      ({
        top: 400,
        bottom: 800,
        left: 0,
        right: 100,
        width: 100,
        height: 400,
        x: 0,
        y: 400,
        toJSON: () => ({}),
      }) as DOMRect;
    jest.spyOn(document, 'getElementById').mockReturnValue(targetSection);
    const scrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    hostEl.querySelectorAll<HTMLButtonElement>('.full-view__pill')[1].click();
    await fixture.whenStable();
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

    expect(sectionToggleBtns[1].getAttribute('aria-expanded')).toBe('true');
    expect(sections[1].querySelector('.full-view__items')).not.toBeNull();
    expect(scrollToSpy).toHaveBeenCalled();
    scrollToSpy.mockRestore();

    // Alternar seção pelo cabeçalho e recolher/expandir tudo
    sectionHeaders[0].click();
    await fixture.whenStable();
    expect(sectionToggleBtns[0].getAttribute('aria-expanded')).toBe('false');

    toggleAllBtn.click();
    await fixture.whenStable();
    expect(sections.every((s) => s.querySelector('.full-view__items') !== null)).toBe(true);

    toggleAllBtn.click();
    await fixture.whenStable();
    expect(sections.every((s) => s.querySelector('.full-view__items') === null)).toBe(true);
    expect(toggleAllBtn.querySelector('i.fa-angles-down')).not.toBeNull();
  });

  it('should omit quick-nav bar when showQuickNav is false', async () => {
    fixture.componentRef.setInput('showQuickNav', false);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('app-full-view-category-nav')).toBeNull();
    expect(hostEl.querySelectorAll('.full-view__section')).toHaveLength(2);
  });

  // Cenário: Catálogo já ordenado entregue ao modo Completo com o metadado 'order' contradizendo a sequência recebida.
  // Objetivo: Garantir que seções e atalhos sigam a ordem do schema recebido, sem reordenar por 'order'.
  it('should render sections and quick jump pills in the received schema order', async () => {
    await setBaseInputs({ groups: [...MOCK_GROUPS].reverse() });

    const hostEl = fixture.nativeElement as HTMLElement;
    const sections = hostEl.querySelectorAll('.full-view__section');
    const pills = hostEl.querySelectorAll('.full-view__pill');
    expect(sections[0].textContent).toContain('Bondage');
    expect(sections[1].textContent).toContain('Safety & Health');
    expect(pills[0].textContent).toContain('Bondage');
  });

  describe('review by visibility', () => {
    let restoreObserver: (() => void) | null = null;

    beforeEach(() => {
      restoreObserver = FakeIntersectionObserver.install();
    });

    afterEach(() => {
      jest.useRealTimers();
      restoreObserver?.();
      jest.restoreAllMocks();
    });

    // Cenário: pergunta pré-preenchida visível no modo completo.
    // Objetivo: emite a revisão do ID dela uma única vez e mostra a marca enquanto não revisada.
    it('should review a visible prefilled question and show its badge', async () => {
      const emitted: (readonly string[])[] = [];
      component.itemsReviewed.subscribe((ids) => emitted.push(ids));
      fixture.componentRef.setInput('prefilledLabel', 'Prefilled');
      await setBaseInputs({
        answers: {
          item_safeword: { customText: 'x', reviewStatus: ChecklistReviewStatusType.Prefilled },
        },
      });
      expect(FakeIntersectionObserver.activeCount).toBe(1);
      expect(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.question-item__prefilled-badge'),
      ).toHaveLength(1);

      jest.useFakeTimers();
      FakeIntersectionObserver.showAll();
      jest.advanceTimersByTime(500);
      FakeIntersectionObserver.showAll();
      jest.advanceTimersByTime(500);

      expect(emitted).toEqual([['item_safeword']]);
    });

    // Cenário: respostas normais e revisadas.
    // Objetivo: nenhuma pergunta é observada.
    it('should not observe answered or reviewed questions', async () => {
      await setBaseInputs({
        answers: {
          item_safeword: { customText: 'x', reviewStatus: ChecklistReviewStatusType.Reviewed },
        },
      });

      expect(FakeIntersectionObserver.activeCount).toBe(0);
    });
  });

  describe('group skip in the footer', () => {
    const zero = ChecklistScaleLevelType.NotApplicable;
    const SKIP_TEXTS = { skip: 'Skip', hint: 'Answers are replaced', skipped: 'Undo skip' };
    const footerSkip = (): HTMLButtonElement | null =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        'app-skip-question-link button',
      );
    const enableSkip = async (): Promise<void> => {
      fixture.componentRef.setInput('versionType', ChecklistVersionType.Simplified);
      fixture.componentRef.setInput('skipTexts', SKIP_TEXTS);
      await fixture.whenStable();
    };

    // Cenário: um grupo visível após o filtro.
    // Objetivo: só as perguntas na tela entram no lote.
    it('should skip only the visible questions', async () => {
      // Arrange
      await setBaseInputs({ groups: [MOCK_GROUPS[1]] });
      await enableSkip();
      const emitSpy = jest.fn();
      component.answersChange.subscribe(emitSpy);

      // Act
      footerSkip()!.click();

      // Assert
      expect(emitSpy.mock.calls).toEqual([
        [[{ itemId: 'item_rope', patch: { primaryScale: zero, secondaryScale: zero } }]],
      ]);
    });

    // Cenário: todos os grupos recolhidos.
    // Objetivo: o botão fica desabilitado.
    it('should disable the skip when every group is collapsed', async () => {
      // Arrange
      await enableSkip();

      // Act
      (fixture.nativeElement as HTMLElement)
        .querySelectorAll<HTMLElement>('.full-view__section-header')
        .forEach((header) => header.click());
      await fixture.whenStable();

      // Assert
      expect(footerSkip()!.disabled).toBe(true);
    });

    // Cenário: edição diferente da Simplificada.
    // Objetivo: sem o botão no rodapé.
    it('should not render the skip outside Simplified', () => {
      // Assert
      expect(footerSkip()).toBeNull();
    });
  });
});
