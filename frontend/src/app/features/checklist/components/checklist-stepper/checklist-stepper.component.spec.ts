import { TEST_OPT_OUT_LABELS } from '../../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  GroupDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { ChecklistStepperComponent } from './checklist-stepper.component';
import {
  buildCompleteEditionSchema,
  buildGroup,
  buildMinimalEditionSchema,
} from '../../../../core/testing/checklist-schema.fixtures';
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
    item_safeword: { label: 'Safeword System' },
    item_rope: { label: 'Rope Bondage' },
  },
  options: {
    opt_traffic: 'Traffic Light',
  },
};

describe('ChecklistStepperComponent', () => {
  let fixture: ComponentFixture<ChecklistStepperComponent>;
  let component: ChecklistStepperComponent;

  const setBaseInputs = async (overrides?: {
    groups?: readonly GroupDefinition[];
    activeStep?: number;
    answers?: Readonly<Record<string, ItemResponseValue>>;
    answeredCount?: number;
    totalCount?: number;
  }): Promise<void> => {
    fixture.componentRef.setInput('groups', overrides?.groups ?? MOCK_GROUPS);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('answers', overrides?.answers ?? {});
    fixture.componentRef.setInput('activeStep', overrides?.activeStep ?? 0);
    fixture.componentRef.setInput('texts', MOCK_TEXTS);
    if (overrides?.answeredCount !== undefined) {
      fixture.componentRef.setInput('answeredCount', overrides.answeredCount);
    }
    if (overrides?.totalCount !== undefined) {
      fixture.componentRef.setInput('totalCount', overrides.totalCount);
    }
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistStepperComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistStepperComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Renderização inicial do stepper com passos numerados e etapa final de revisão.
  // Objetivo: Garantir navegação entre passos via botões e seleção direta na barra superior.
  it('should render yellow active step, block advance & show red invalid state until filled, turn green on completion, and allow advance', async () => {
    const emittedSteps: number[] = [];
    component.activeStepChange.subscribe((step) => emittedSteps.push(step));

    const hostEl = fixture.nativeElement as HTMLElement;
    const stepTabs = hostEl.querySelectorAll('.stepper__step-btn');
    expect(stepTabs).toHaveLength(3);

    const rail = hostEl.querySelector('.stepper__rail');
    const legendContainer = hostEl.querySelector('.stepper__legend');
    const legendBar = legendContainer?.querySelector('app-legend-bar') ?? null;
    const tabpanel = hostEl.querySelector('[role="tabpanel"]');
    expect(rail).not.toBeNull();
    expect(legendBar).not.toBeNull();
    expect(tabpanel).not.toBeNull();
    expect(
      Boolean(rail!.compareDocumentPosition(legendContainer!) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    expect(
      Boolean(
        legendContainer!.compareDocumentPosition(tabpanel!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    expect(stepTabs[0].classList.contains('stepper__step-btn--active')).toBe(true);
    expect(hostEl.querySelector('.stepper__panel-title')?.textContent).toContain('Safety & Health');

    const prevBtn = hostEl.querySelector<HTMLButtonElement>('.stepper__prev-btn');
    expect(prevBtn?.disabled).toBe(true);

    // Attempt advance while Step 1 is incomplete -> blocked & marks Step 1 red/invalid; no review jump in the footer
    const nextBtn = hostEl.querySelector<HTMLButtonElement>('.stepper__next-btn')!;
    expect(hostEl.querySelector('.stepper__review-jump-btn')).toBeNull();
    expect(nextBtn.classList.contains('stepper__ready-btn')).toBe(false);
    nextBtn.click();
    await fixture.whenStable();
    expect(emittedSteps).toEqual([]);
    expect(stepTabs[0].classList.contains('stepper__step-btn--invalid')).toBe(true);
    expect(hostEl.querySelector('.stepper__validation-alert')).not.toBeNull();

    // Fill Step 1 -> turns green and clears alert, allowing Next Step
    fixture.componentRef.setInput('answers', {
      item_safeword: { selectedOption: 'opt_traffic' },
    });
    await fixture.whenStable();
    expect(stepTabs[0].classList.contains('stepper__step-btn--done')).toBe(true);
    expect(nextBtn.classList.contains('stepper__ready-btn')).toBe(true);
    expect(hostEl.querySelector('.stepper__validation-alert')).toBeNull();

    hostEl.querySelector<HTMLButtonElement>('.stepper__next-btn')?.click();
    await fixture.whenStable();
    expect(emittedSteps).toEqual([1]);

    // Move to Step 2 and fill it -> Review step becomes accessible
    fixture.componentRef.setInput('activeStep', 1);
    fixture.componentRef.setInput('answers', {
      item_safeword: { selectedOption: 'opt_traffic' },
      item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    await fixture.whenStable();

    (stepTabs[2] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(emittedSteps).toEqual([1, 2]);
  });

  // Cenário: Passo final com checklist incompleto.
  // Objetivo: Mostrar revisão em acordeão expandido e manter Finalizar desabilitado até completar.
  it('should display expanded review accordion when final step is incomplete and enable finish only when completed', async () => {
    await setBaseInputs({ activeStep: 2 });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.stepper__panel--completion')).toBeNull();
    expect(hostEl.querySelector('mat-accordion')).not.toBeNull();

    expect(hostEl.querySelector('.stepper__expand-all-btn')).toBeNull();
    expect(hostEl.querySelector('.stepper__collapse-all-btn')).toBeNull();

    const toggleAllBtn = hostEl.querySelector<HTMLButtonElement>('.stepper__toggle-all-btn')!;
    expect(toggleAllBtn).not.toBeNull();
    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleAllBtn.getAttribute('aria-label')).toBe('Recolher tudo');
    expect(toggleAllBtn.querySelector('i.fa-angles-up')).not.toBeNull();

    const panels = Array.from(hostEl.querySelectorAll('mat-expansion-panel'));
    expect(panels).toHaveLength(2);
    expect(panels.every((p) => p.classList.contains('mat-expanded'))).toBe(true);
    expect(
      panels.every((p) => p.querySelector('.stepper__acc-toggle-icon i.fa-angles-up') !== null),
    ).toBe(true);

    toggleAllBtn.click();
    await fixture.whenStable();
    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleAllBtn.getAttribute('aria-label')).toBe('Expandir tudo');
    expect(toggleAllBtn.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(panels.some((p) => p.classList.contains('mat-expanded'))).toBe(false);
    expect(
      panels.every((p) => p.querySelector('.stepper__acc-toggle-icon i.fa-angles-down') !== null),
    ).toBe(true);

    toggleAllBtn.click();
    await fixture.whenStable();
    expect(toggleAllBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleAllBtn.getAttribute('aria-label')).toBe('Recolher tudo');
    expect(toggleAllBtn.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(panels.every((p) => p.classList.contains('mat-expanded'))).toBe(true);

    const finishBtn = hostEl.querySelector<HTMLButtonElement>('.stepper__finish-btn')!;
    expect(finishBtn.disabled).toBe(true);
    expect(finishBtn.classList.contains('stepper__ready-btn')).toBe(false);

    await setBaseInputs({
      activeStep: 2,
      answers: {
        item_safeword: { selectedOption: 'opt_traffic' },
        item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });
    // Já na revisão detalhada: permanece no acordeão e habilita finalizar.
    expect(hostEl.querySelector('.stepper__panel--review')).not.toBeNull();
    expect(finishBtn.disabled).toBe(false);
    expect(finishBtn.classList.contains('stepper__ready-btn')).toBe(true);

    const finishSpy = jest.fn<void, []>();
    component.finishChecklist.subscribe(finishSpy);
    finishBtn.click();
    expect(finishSpy).toHaveBeenCalledTimes(1);
  });

  it('should open completion screen with review and export actions when final step is already complete', async () => {
    await setBaseInputs({
      activeStep: 2,
      answeredCount: 2,
      totalCount: 2,
      answers: {
        item_safeword: { selectedOption: 'opt_traffic' },
        item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.stepper__panel--completion')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__completion-title')?.textContent?.trim()).toBe(
      'Guiado (Passos)',
    );
    expect(
      hostEl
        .querySelector('.stepper__completion-counter')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim(),
    ).toBe('2 / 2');
    expect(hostEl.querySelector('mat-accordion')).toBeNull();
    expect(hostEl.textContent).toContain('Checklist concluído!');
    expect(
      hostEl.querySelector('app-completion-banner button[data-action="review-checklist"]'),
    ).not.toBeNull();
    expect(
      hostEl.querySelector('app-completion-banner button[data-action="export-checklist"]'),
    ).not.toBeNull();
  });

  // Cenário: Recolhimento e expansão da categoria do passo ativo no modo Guiado (Passos).
  // Objetivo: Garantir alternância por botão/cabeçalho com ícone fa-angles-up/down e reexpansão automática ao tentar avançar passo incompleto.
  it('should allow collapsing and expanding the active step category and auto-expand on incomplete advance', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleBtn = hostEl.querySelector<HTMLButtonElement>('.stepper__group-toggle-btn')!;
    const headingEl = hostEl.querySelector<HTMLElement>('.stepper__panel-heading')!;

    expect(toggleBtn).not.toBeNull();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleBtn.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__description')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__items')).not.toBeNull();

    toggleBtn.click();
    await fixture.whenStable();

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__description')).toBeNull();
    expect(hostEl.querySelector('.stepper__items')).toBeNull();

    // Tentar avançar com passo recolhido e incompleto deve reabrir automaticamente
    hostEl.querySelector<HTMLButtonElement>('.stepper__next-btn')?.click();
    await fixture.whenStable();

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(toggleBtn.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__items')).not.toBeNull();

    headingEl.click();
    await fixture.whenStable();

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(hostEl.querySelector('.stepper__items')).toBeNull();
  });

  // Cenário: Filtro sem resultados no modo Stepper.
  // Objetivo: Renderizar estado vazio acessível com mensagem informativa.
  it('should render empty state when groups list is empty', async () => {
    await setBaseInputs({ groups: [] });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.stepper__empty')).not.toBeNull();
    expect(hostEl.querySelector('.stepper__rail')).toBeNull();
  });

  // Cenário: Catálogo já ordenado entregue ao stepper com o metadado 'order' contradizendo a sequência recebida.
  // Objetivo: Garantir que o trilho e o painel sigam a ordem do schema recebido, sem reordenar por 'order'.
  it('should follow the received schema order in the rail and the active panel', async () => {
    await setBaseInputs({ groups: [...MOCK_GROUPS].reverse(), activeStep: 0 });

    const hostEl = fixture.nativeElement as HTMLElement;
    const titles = Array.from(hostEl.querySelectorAll('.stepper__step-title')).map((el) =>
      el.textContent?.trim(),
    );
    expect(titles.slice(0, 2)).toEqual(['Bondage', 'Safety & Health']);
    expect(hostEl.querySelector('.stepper__panel-title')?.textContent).toContain('Bondage');
  });

  describe('next button blocking', () => {
    const getNextBtn = (): HTMLButtonElement =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        '.stepper__next-btn',
      )!;

    // Cenário: passo atual incompleto.
    // Objetivo: aria-disabled verdadeiro, sem disabled nativo, e o botão continua focável.
    it('should expose aria-disabled without native disabled and stay focusable when the step is incomplete', () => {
      const btn = getNextBtn();

      expect(btn.getAttribute('aria-disabled')).toBe('true');
      expect(btn.classList.contains('stepper__next-btn--blocked')).toBe(true);
      expect(btn.disabled).toBe(false);
      btn.focus();
      expect(document.activeElement).toBe(btn);
    });

    // Cenário: clique em Próximo com o passo incompleto.
    // Objetivo: mostra o alerta e não emite mudança de passo.
    it('should show the alert and not emit a step change when clicking an incomplete step', async () => {
      const emitted: number[] = [];
      component.activeStepChange.subscribe((step) => emitted.push(step));

      getNextBtn().click();
      await fixture.whenStable();

      expect(emitted).toEqual([]);
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('.stepper__validation-alert'),
      ).not.toBeNull();
    });

    // Cenário: passo completo.
    // Objetivo: aria-disabled falso e avanço liberado.
    it('should release the next button when the step is complete', async () => {
      await setBaseInputs({ answers: { item_safeword: { selectedOption: 'opt_traffic' } } });
      const emitted: number[] = [];
      component.activeStepChange.subscribe((step) => emitted.push(step));

      expect(getNextBtn().getAttribute('aria-disabled')).toBe('false');
      getNextBtn().click();
      await fixture.whenStable();

      expect(emitted).toEqual([1]);
    });

    // Cenário: passo com resposta apenas pré-preenchida.
    // Objetivo: libera o avanço no guiado (regra isGroupFilled).
    it('should release the next button for a prefilled answer', async () => {
      await setBaseInputs({
        answers: {
          item_safeword: {
            selectedOption: 'opt_traffic',
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        },
      });

      expect(getNextBtn().getAttribute('aria-disabled')).toBe('false');
    });

    // Cenário: botão bloqueado recebe foco.
    // Objetivo: o tooltip do Material liga o botão via aria-describedby.
    it('should expose aria-describedby on the blocked button when the tooltip is shown', async () => {
      const btn = getNextBtn();
      btn.dispatchEvent(new Event('mouseenter'));
      btn.focus();
      btn.dispatchEvent(new Event('focus'));
      await fixture.whenStable();

      expect(btn.getAttribute('aria-describedby')).toBeTruthy();
    });

    // Cenário: botão Anterior em passo posterior com resposta ausente.
    // Objetivo: Voltar nunca é bloqueado.
    it('should never block the previous button', async () => {
      await setBaseInputs({ activeStep: 1 });
      const emitted: number[] = [];
      component.activeStepChange.subscribe((step) => emitted.push(step));
      const prev = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        '.stepper__prev-btn',
      )!;

      expect(prev.disabled).toBe(false);
      prev.click();
      await fixture.whenStable();

      expect(emitted).toEqual([0]);
    });
  });

  describe('prefilled review', () => {
    const PREFILLED_SAFEWORD: ItemResponseValue = {
      selectedOption: 'opt_traffic',
      reviewStatus: ChecklistReviewStatusType.Prefilled,
    };

    const collectEvents = (): string[] => {
      const events: string[] = [];
      component.itemsReviewed.subscribe((ids) => events.push(`reviewed:${ids.join(',')}`));
      component.activeStepChange.subscribe((step) => events.push(`step:${step}`));
      return events;
    };

    const clickNext = async (): Promise<void> => {
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('.stepper__next-btn')
        ?.click();
      await fixture.whenStable();
    };

    // Cenário: o passo atual só tem respostas pré-preenchidas do perfil.
    // Objetivo: "Próximo" avança, sem alerta, e marca as pré-preenchidas antes de mudar de passo.
    it('should advance with prefilled answers and emit itemsReviewed before activeStepChange', async () => {
      await setBaseInputs({ answers: { item_safeword: PREFILLED_SAFEWORD } });
      const events = collectEvents();

      await clickNext();

      expect(events).toEqual(['reviewed:item_safeword', 'step:1']);
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('.stepper__validation-alert'),
      ).toBeNull();
    });

    // Cenário: pré-preenchidas no passo atual e em outro passo.
    // Objetivo: só as do passo que está sendo deixado são marcadas.
    it('should review only the prefilled answers of the step being left', async () => {
      await setBaseInputs({
        answers: {
          item_safeword: PREFILLED_SAFEWORD,
          item_rope: {
            primaryScale: ChecklistScaleLevelType.Enjoy,
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        },
      });
      const events = collectEvents();

      await clickNext();

      expect(events).toEqual(['reviewed:item_safeword', 'step:1']);
    });

    // Cenário: passo atual sem pré-preenchidas.
    // Objetivo: nada é emitido em itemsReviewed, só a mudança de passo.
    it('should not emit itemsReviewed when the step has no prefilled answers', async () => {
      await setBaseInputs({ answers: { item_safeword: { selectedOption: 'opt_traffic' } } });
      const events = collectEvents();

      await clickNext();

      expect(events).toEqual(['step:1']);
    });

    // Cenário: salto pelo trilho com o passo atual pré-preenchido e o passo intermediário não respondido.
    // Objetivo: o trilho exige "respondido" nos passos anteriores e não marca nada quando bloqueia.
    it('should block rail jumps over steps that are not answered', async () => {
      await setBaseInputs({
        answers: {
          item_safeword: PREFILLED_SAFEWORD,
          item_rope: {
            primaryScale: ChecklistScaleLevelType.Enjoy,
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        },
      });
      const events = collectEvents();
      const tabs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.stepper__step-btn',
      );

      tabs[2].click();
      await fixture.whenStable();

      expect(events).toEqual([]);
    });

    // Cenário: salto pelo trilho para o passo seguinte com o atual pré-preenchido.
    // Objetivo: a saída do passo marca as pré-preenchidas, como no "Próximo".
    it('should review the prefilled answers when leaving the step through the rail', async () => {
      await setBaseInputs({ answers: { item_safeword: PREFILLED_SAFEWORD } });
      const events = collectEvents();
      const tabs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.stepper__step-btn',
      );

      tabs[1].click();
      await fixture.whenStable();

      expect(events).toEqual(['reviewed:item_safeword', 'step:1']);
    });

    // Cenário: "Anterior" e clique no mesmo passo com respostas pré-preenchidas.
    // Objetivo: nenhuma marcação de revisão é emitida.
    it('should not review anything on Previous or when selecting the same step', async () => {
      await setBaseInputs({
        activeStep: 1,
        answers: {
          item_safeword: PREFILLED_SAFEWORD,
          item_rope: {
            primaryScale: ChecklistScaleLevelType.Enjoy,
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        },
      });
      const events = collectEvents();
      const hostEl = fixture.nativeElement as HTMLElement;

      hostEl.querySelectorAll<HTMLButtonElement>('.stepper__step-btn')[1].click();
      hostEl.querySelector<HTMLButtonElement>('.stepper__prev-btn')?.click();
      await fixture.whenStable();

      expect(events).toEqual(['step:1', 'step:0']);
    });

    // Cenário: passo Dar/Receber sem nenhuma resposta.
    // Objetivo: "Próximo" continua bloqueado e nada é marcado.
    it('should keep blocking Next on a dual-role step without any answer', async () => {
      await setBaseInputs({ activeStep: 1, answers: { item_safeword: PREFILLED_SAFEWORD } });
      const events = collectEvents();

      await clickNext();

      expect(events).toEqual([]);
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('.stepper__validation-alert'),
      ).not.toBeNull();
    });

    // Cenário: passo de revisão com pré-preenchidas.
    // Objetivo: o acordeão de revisão não marca nada e não há botão extra de revisão.
    it('should not review anything on the review step and add no extra review button', async () => {
      await setBaseInputs({
        activeStep: 2,
        answers: {
          item_safeword: PREFILLED_SAFEWORD,
          item_rope: {
            primaryScale: ChecklistScaleLevelType.Enjoy,
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        },
      });
      const events = collectEvents();
      const hostEl = fixture.nativeElement as HTMLElement;

      expect(events).toEqual([]);
      expect(hostEl.querySelectorAll('.stepper__footer button')).toHaveLength(2);

      await setBaseInputs({ activeStep: 0, answers: { item_safeword: PREFILLED_SAFEWORD } });
      const footerButtons = Array.from(hostEl.querySelectorAll('.stepper__footer button')).map(
        (button) => button.className.split(' ')[0],
      );
      expect(footerButtons).toHaveLength(2);
    });

    // Cenário: o host informa os textos da marca e a resposta está pré-preenchida.
    // Objetivo: a marca aparece no passo atual e some quando a resposta vira revisada.
    it('should show the prefilled badge until the answer is reviewed', async () => {
      fixture.componentRef.setInput('labels', {
        modeTitle: '',
        stepLabel: '',
        stepOfLabel: '',
        prevStep: 'Prev',
        nextStep: 'Next',
        reviewTitle: '',
        reviewSubtitle: '',
        expandAll: '',
        collapseAll: '',
        finish: '',
        otherPlaceholder: '',
        noResults: '',
        readAloud: '',
        prefilledBadge: 'Prefilled',
        prefilledBadgeAria: 'Prefilled from profile',
      });
      await setBaseInputs({ answers: { item_safeword: PREFILLED_SAFEWORD } });
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.querySelector('.question-item__prefilled-badge')).not.toBeNull();

      await setBaseInputs({
        answers: {
          item_safeword: {
            selectedOption: 'opt_traffic',
            reviewStatus: ChecklistReviewStatusType.Reviewed,
          },
        },
      });
      expect(hostEl.querySelector('.question-item__prefilled-badge')).toBeNull();
    });
  });

  // Cenário: modo Guiado recebe os grupos da Completa (fixture) e depois os da Mínima.
  // Objetivo: as etapas são recalculadas pelos grupos da edição: a Completa tem uma etapa a mais antes da revisão.
  it('should recompute the guided steps from the groups of the active edition', async () => {
    const completeGroups = buildCompleteEditionSchema().groups;
    const minimalGroups = buildMinimalEditionSchema().groups;

    await setBaseInputs({ groups: completeGroups });
    const completeReviewStep = component['reviewStepIndex']();
    await setBaseInputs({ groups: minimalGroups });
    const minimalReviewStep = component['reviewStepIndex']();

    expect(completeReviewStep).toBe(completeGroups.length);
    expect(minimalReviewStep).toBe(minimalGroups.length);
    expect(completeReviewStep).toBeGreaterThan(minimalReviewStep);
  });

  describe('arrow key navigation', () => {
    const filledSafety: Readonly<Record<string, ItemResponseValue>> = {
      item_safeword: { selectedOption: 'opt_traffic' },
    };
    const allFilled: Readonly<Record<string, ItemResponseValue>> = {
      ...filledSafety,
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Enjoy,
      },
    };
    let emittedSteps: number[];

    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;

    const press = (
      key: string,
      target: EventTarget = document.body,
      init: KeyboardEventInit = {},
    ): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    };

    const tapOn = (target: HTMLElement): void => {
      target.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      target.focus();
    };

    beforeEach(() => {
      emittedSteps = [];
      component.activeStepChange.subscribe((step) => emittedSteps.push(step));
    });

    // Cenário: setas direita e esquerda no modo Guiado, com o passo atual preenchido.
    // Objetivo: a seta percorre o mesmo caminho dos botões e, no primeiro passo, voltar não faz nada.
    it('should move between steps with the horizontal arrows and ignore back on the first step', async () => {
      await setBaseInputs({ answers: filledSafety });

      press('ArrowLeft');
      press('ArrowRight');
      await setBaseInputs({ activeStep: 1, answers: filledSafety });
      press('ArrowLeft');

      expect(emittedSteps).toEqual([1, 0]);
    });

    // Cenário: seta direita com o passo incompleto.
    // Objetivo: mostrar o mesmo aviso do botão, sem avançar.
    it('should warn and not advance when the current step is incomplete', async () => {
      press('ArrowRight');
      await fixture.whenStable();

      expect(emittedSteps).toEqual([]);
      expect(host().querySelector('.stepper__validation-alert')).not.toBeNull();
    });

    // Cenário: seta direita no último grupo e depois na revisão.
    // Objetivo: ir à revisão quando permitido, sem que a seta finalize ou exporte; a esquerda volta.
    it('should reach the review from the last group and never finish from it', async () => {
      const finish = jest.fn();
      component.finishChecklist.subscribe(finish);
      await setBaseInputs({ activeStep: 1, answers: allFilled });

      press('ArrowRight');
      await setBaseInputs({ activeStep: 2, answers: allFilled });
      press('ArrowRight');
      press('ArrowLeft');

      expect(emittedSteps).toEqual([2, 1]);
      expect(finish).not.toHaveBeenCalled();
    });

    // Cenário: seta com modificador, tecla mantida, evento já tratado e setas verticais.
    // Objetivo: nenhum deles muda de passo, e as verticais seguem rolando a página.
    it('should ignore modified, repeated, handled and vertical arrows', async () => {
      await setBaseInputs({ activeStep: 1, answers: allFilled });
      const handled = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
        cancelable: true,
      });
      handled.preventDefault();

      press('ArrowLeft', document.body, { ctrlKey: true });
      press('ArrowLeft', document.body, { altKey: true });
      press('ArrowLeft', document.body, { metaKey: true });
      press('ArrowLeft', document.body, { shiftKey: true });
      press('ArrowLeft', document.body, { repeat: true });
      document.body.dispatchEvent(handled);
      const up = press('ArrowUp');
      const down = press('ArrowDown');

      expect(emittedSteps).toEqual([]);
      expect(up.defaultPrevented).toBe(false);
      expect(down.defaultPrevented).toBe(false);
    });

    // Cenário: foco em campo de texto, lista de escolha, menu aberto e diálogo aberto.
    // Objetivo: a seta pertence ao controle com o teclado, não à navegação dos passos.
    it('should ignore arrows from fields, menus and dialogs', async () => {
      await setBaseInputs({ activeStep: 1, answers: allFilled });
      const outside = document.createElement('div');
      outside.innerHTML =
        '<input type="text" /><textarea></textarea><select></select>' +
        '<div role="menu"><button></button></div><div role="listbox"><button></button></div>';
      document.body.appendChild(outside);

      outside
        .querySelectorAll('input, textarea, select, button')
        .forEach((target) => press('ArrowLeft', target));
      outside.innerHTML = '<div role="dialog" aria-modal="true"></div>';
      press('ArrowLeft');
      outside.remove();

      expect(emittedSteps).toEqual([]);
    });

    // Cenário: opção da escala percorrida pelo teclado.
    // Objetivo: a seta continua mudando de opção, sem mudar de passo (acessibilidade).
    it('should leave the arrows to the option group when it is used by keyboard', async () => {
      await setBaseInputs({ activeStep: 1, answers: allFilled });

      const dot = host().querySelector<HTMLElement>('[role="radio"]')!;
      tapOn(dot);
      press('Tab');

      press('ArrowRight', dot);

      expect(document.activeElement).not.toBe(dot);
      expect(document.activeElement?.getAttribute('role')).toBe('radio');
      expect(emittedSteps).toEqual([]);
    });

    // Cenário: bolinha da escala clicada ou tocada e, em seguida, a seta.
    // Objetivo: mudar de passo sem alterar a resposta, antes que a escala consuma a tecla.
    it('should change step without changing the answer after a pointer interaction', async () => {
      await setBaseInputs({ activeStep: 1, answers: allFilled });
      const patches = jest.fn();
      component.answerChange.subscribe(patches);
      const dot = host().querySelector<HTMLElement>('[role="radio"]')!;
      tapOn(dot);

      press('ArrowDown', document.body);
      press('ArrowLeft', dot);

      expect(emittedSteps).toEqual([0]);
      expect(patches).not.toHaveBeenCalled();
    });

    // Cenário: rádio nativo clicado; depois a pessoa volta a usar o teclado.
    // Objetivo: clicado, a seta muda de passo; pelo teclado, volta a ser do grupo de opções.
    it('should treat a clicked native radio like the scale dots', async () => {
      await setBaseInputs({ answers: filledSafety });
      const radio = host().querySelector<HTMLInputElement>('input[type="radio"]')!;
      tapOn(radio);

      const clicked = press('ArrowRight', radio);
      press(' ', radio);
      const typed = press('ArrowRight', radio);

      expect(emittedSteps).toEqual([1]);
      expect(clicked.defaultPrevented).toBe(true);
      expect(typed.defaultPrevented).toBe(false);
    });

    // Cenário: seta com o foco dentro do passo.
    // Objetivo: o foco vai para o botão correspondente, como ao clicar nele.
    it('should move the focus to the matching button like a click does', async () => {
      await setBaseInputs({ answers: filledSafety });
      const radio = host().querySelector<HTMLInputElement>('input[type="radio"]')!;
      tapOn(radio);

      press('ArrowRight', radio);

      expect(document.activeElement).toBe(host().querySelector('.stepper__next-btn'));
    });

    // Cenário: stepper usado como painel de revisão nos outros modos.
    // Objetivo: atalho e dica existem só no modo Guiado.
    it('should not offer the shortcut outside the guided mode', async () => {
      await setBaseInputs({ activeStep: 1, answers: allFilled });
      expect(host().querySelector('.stepper__shortcut-hint')).not.toBeNull();
      fixture.componentRef.setInput('preferReviewDetail', true);
      await fixture.whenStable();

      press('ArrowLeft');

      expect(emittedSteps).toEqual([]);
      expect(host().querySelector('.stepper__shortcut-hint')).toBeNull();
    });

    // Cenário: a pessoa troca de modo e o stepper é destruído.
    // Objetivo: o ouvinte de teclado sai junto.
    it('should remove the keyboard listeners when destroyed', async () => {
      await setBaseInputs({ activeStep: 1, answers: allFilled });
      const removed = jest.spyOn(window, 'removeEventListener');

      fixture.destroy();
      const event = press('ArrowLeft');

      expect(removed).toHaveBeenCalledWith('keydown', expect.any(Function), true);
      expect(event.defaultPrevented).toBe(false);
    });
  });

  describe('group skip', () => {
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
    const skipped = { item_rope: { primaryScale: zero, secondaryScale: zero } };

    // Cenário: Pular no passo atual e respostas de volta pela entrada.
    // Objetivo: um lote só com o passo atual e avanço para o passo seguinte.
    it('should skip the current step and advance', async () => {
      // Arrange
      const safety = { item_safeword: { selectedOption: 'opt_traffic' } };
      await setBaseInputs({ activeStep: 1, answers: safety });
      await enableSkip();
      const batches = jest.fn();
      const steps: number[] = [];
      component.answersChange.subscribe(batches);
      component.activeStepChange.subscribe((step) => steps.push(step));

      // Act
      footerSkip()!.click();
      fixture.componentRef.setInput('answers', { ...safety, ...skipped });
      await fixture.whenStable();

      // Assert
      expect(batches.mock.calls).toEqual([
        [[{ itemId: 'item_rope', patch: { primaryScale: zero, secondaryScale: zero } }]],
      ]);
      expect(steps).toEqual([2]);
    });

    // Cenário: passo já todo pulado.
    // Objetivo: o botão limpa e não avança.
    it('should clear without advancing when the step is already skipped', async () => {
      // Arrange
      await setBaseInputs({ activeStep: 1, answers: skipped });
      await enableSkip();
      const batches = jest.fn();
      const steps: number[] = [];
      component.answersChange.subscribe(batches);
      component.activeStepChange.subscribe((step) => steps.push(step));

      // Act
      footerSkip()!.click();
      fixture.componentRef.setInput('answers', {});
      await fixture.whenStable();

      // Assert
      expect(batches).toHaveBeenCalledWith([
        { itemId: 'item_rope', patch: { primaryScale: undefined, secondaryScale: undefined } },
      ]);
      expect(steps).toEqual([]);
    });

    // Cenário: edição diferente da Simplificada.
    // Objetivo: sem o botão no rodapé.
    it('should not render the group skip outside Simplified', async () => {
      // Act
      await setBaseInputs({ activeStep: 1 });

      // Assert
      expect(footerSkip()).toBeNull();
    });
  });
});
