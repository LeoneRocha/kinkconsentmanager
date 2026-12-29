import { MatDialog } from '@angular/material/dialog';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { BreakpointObserver } from '@angular/cdk/layout';
import { firstValueFrom, of } from 'rxjs';
import { I18nService, UiFeedbackHostService } from '../../../../core/services';
import { TEST_OPT_OUT_LABELS } from '../../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  GroupDefinition,
  ItemResponseValue,
  optOutPatch,
  OTHER_OPTION_VALUE,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { QuickFillWizardModalComponent } from './quick-fill-wizard-modal.component';
import { FakeIntersectionObserver } from '../../../../core/testing/fake-intersection-observer';
import { buildGroup } from '../../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../../core/models/enums';
import { buildQuickFillSteps } from '../../utils/quick-fill-steps';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import uiBehaviorJson from '../../../../core/config/ui-behavior.json';
import minimalCatalog from '../../../../../assets/schemas/checklist-v1.json';
import completeCatalog from '../../../../../assets/schemas/checklist-v1-complete.json';
import {
  COMPLETE_QUESTION_COUNT,
  MINIMAL_QUESTION_COUNT,
} from '../../../../core/testing/complete-catalog.fixtures';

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
      {
        id: 'item_safeword',
        type: ChecklistQuestionType.SingleChoice,
        options: ['opt_a', 'opt_b'],
        allowOtherOption: true,
        maxLength: 120,
      },
      {
        id: 'item_aftercare',
        type: ChecklistQuestionType.MultipleChoice,
        options: ['opt_c', 'opt_d'],
        allowOtherOption: true,
        maxLength: 120,
      },
      {
        id: 'item_allergies',
        type: ChecklistQuestionType.RestrictedText,
        maxLength: 150,
      },
      { id: 'item_checkin', type: ChecklistQuestionType.ScaleMatrix, dualRole: false },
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
    grp_safety: { title: 'Safety' },
    grp_bondage: { title: 'Bondage' },
  },
  items: {
    item_safeword: { label: 'Safeword', tooltip: 'Choose primary safeword.' },
    item_aftercare: { label: 'Aftercare' },
    item_allergies: { label: 'Allergies' },
    item_checkin: { label: 'Check-ins' },
    item_rope: { label: 'Rope Bondage' },
  },
  options: {
    opt_a: 'Option A',
    opt_b: 'Option B',
    opt_c: 'Option C',
    opt_d: 'Option D',
  },
};

/** Respostas válidas para os 3 primeiros passos (escolha única, múltipla e texto restrito). */
const FIRST_STEPS_ANSWERS: Readonly<Record<string, ItemResponseValue>> = {
  item_safeword: { selectedOption: 'opt_a' },
  item_aftercare: { selectedOptions: ['opt_c'] },
  item_allergies: { customText: 'None' },
};

describe('QuickFillWizardModalComponent', () => {
  let fixture: ComponentFixture<QuickFillWizardModalComponent>;
  let component: QuickFillWizardModalComponent;
  /** Os testes exercitam a opção ligada; o cenário desligado troca o valor antes de recriar o assistente. */
  let sameAnswerEnabled: boolean;

  const setBaseInputs = async (overrides?: {
    visible?: boolean;
    groups?: readonly GroupDefinition[];
    answers?: Readonly<Record<string, ItemResponseValue>>;
  }): Promise<void> => {
    fixture.componentRef.setInput('visible', overrides?.visible ?? true);
    fixture.componentRef.setInput('groups', overrides?.groups ?? MOCK_GROUPS);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('answers', overrides?.answers ?? {});
    fixture.componentRef.setInput('texts', MOCK_TEXTS);
    await fixture.whenStable();
  };

  // Marca a interação do usuário para que a retomada automática não troque o passo ao receber respostas.
  const setAnswersKeepingFirstStep = async (
    answers: Readonly<Record<string, ItemResponseValue>>,
  ): Promise<void> => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await setBaseInputs({ answers });
  };

  const roleNames = (): (string | undefined)[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.qf-scales__role')).map(
      (element) => element.textContent?.trim(),
    );

  const createWizard = async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [QuickFillWizardModalComponent],
      providers: [
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: { ...uiBehaviorJson, quickFill: { sameAnswerEnabled } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuickFillWizardModalComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  };

  beforeEach(async () => {
    sameAnswerEnabled = true;
    await createWizard();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fixture.destroy();
  });

  // Cenário: Renderização minimalista incluindo escolhas únicas, múltiplas, texto restrito e escalas sem listas de contexto.
  // Objetivo: Garantir que apenas o item atual seja exibido e todos os tipos de pergunta componham a fila de passos.
  it('should render only the current step cleanly without prev/next context lists and include all question types', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const counter = hostEl.querySelector('.quick-fill__counter');

    // item_safeword (1) + item_aftercare (1) + item_allergies (1) + item_checkin (1) + item_rope dualRole (1) => 5 steps
    expect(counter?.textContent?.trim()).toBe('1 / 5');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe('Safeword');
    expect(hostEl.querySelector('.quick-fill__current-desc')?.textContent?.trim()).toBe(
      'Choose primary safeword.',
    );
    expect(hostEl.querySelector('.quick-fill__context--prev')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__context--next')).toBeNull();
    expect(hostEl.querySelectorAll('.quick-fill__option-btn')).toHaveLength(5);
  });

  // Cenário: pergunta com explicação e, em seguida, pergunta sem explicação.
  // Objetivo: mostrar o ícone informativo ao lado do título, abrir a explicação no clique e não mostrar botão vazio.
  it('should show the info icon next to the title and open the explanation', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const modalSpy = jest
      .spyOn(TestBed.inject(UiFeedbackHostService), 'modalAlert')
      .mockReturnValue(of(true));
    const infoButton = (): HTMLButtonElement | null =>
      hostEl.querySelector('.quick-fill__current-item + .quick-fill__info-btn');

    // Act
    infoButton()!.click();

    // Assert
    expect(infoButton()!.getAttribute('aria-label')).toBe('Informação: Safeword');
    expect(modalSpy).toHaveBeenCalledWith({
      title: 'Safeword',
      message: 'Choose primary safeword.',
      icon: 'fa-solid fa-circle-info',
    });

    // Act: vai para "Aftercare", que não tem explicação.
    component['currentIndex'].set(1);
    await fixture.whenStable();

    // Assert
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Aftercare',
    );
    expect(infoButton()).toBeNull();
  });

  // Cenário: pergunta de escala aberta no assistente.
  // Objetivo: o botão de explicação de cada lado é anunciado com o nome curto, sem o texto da explicação.
  it('should give each role a short explanation label', async () => {
    // Arrange
    jest
      .spyOn(TestBed.inject(I18nService), 'translateUi')
      .mockImplementation((key, params) => `${key}:${params?.['role']}`);
    const tooltip = 'Top explanation.';
    await setBaseInputs({
      groups: [MOCK_GROUPS[1]],
      answers: {},
    });

    // Act
    fixture.componentRef.setInput('texts', {
      ...MOCK_TEXTS,
      roles: {
        ...MOCK_TEXTS.roles,
        giving_receiving: { primary: 'Top', secondary: 'Bottom', primaryTooltip: tooltip },
      },
    });
    await fixture.whenStable();

    // Assert
    const button = (fixture.nativeElement as HTMLElement).querySelector('[data-role-info]');
    expect(button?.getAttribute('aria-label')).toBe('roleExplanationLabel:Top');
  });

  // Cenário: acionamento do pedido de legenda do papel (ex.: clique no ícone Top/Bottom).
  // Objetivo: abrir modal informativo com título e legenda do papel, e ignorar tooltip vazio.
  it('should open role legend modal when roleInfoRequested is triggered with tooltip', () => {
    // Arrange
    const modalSpy = jest
      .spyOn(TestBed.inject(UiFeedbackHostService), 'modalAlert')
      .mockReturnValue(of(true));

    // Act
    component['openRoleInfoPopup']({
      field: 'primaryScale',
      label: 'Top',
      tooltip: '  Top (Ativo/Executor): papel físico e técnico na prática.  ',
      icon: 'dominant',
      keys: ['1', '2'],
    });
    component['openRoleInfoPopup']({
      field: 'secondaryScale',
      label: 'Bottom',
      tooltip: '   ',
      icon: 'submissive',
      keys: ['Q', 'W'],
    });

    // Assert
    expect(modalSpy).toHaveBeenCalledTimes(1);
    expect(modalSpy).toHaveBeenCalledWith({
      title: 'Top',
      message: 'Top (Ativo/Executor): papel físico e técnico na prática.',
      icon: 'fa-solid fa-circle-info',
    });
  });

  // Cenário: pergunta de escolha em grupo sem ícone e, depois, em grupo com ícone.
  // Objetivo: o ícone aparece antes do título só quando o catálogo define um.
  it('should show the icon next to the title of a choice question only when declared', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const icon = (): Element | null =>
      hostEl.querySelector('.quick-fill__current-title [data-role-icon]');
    const [safety, ...others] = MOCK_GROUPS;
    const withoutIcon = icon();

    // Act
    await setBaseInputs({ groups: [{ ...safety, icons: { primary: 'dominant' } }, ...others] });

    // Assert
    expect(withoutIcon).toBeNull();
    expect(icon()?.getAttribute('data-role-icon')).toBe('dominant');
    expect(icon()?.getAttribute('aria-hidden')).toBe('true');
  });

  // Cenário: a pergunta e o grupo dela definem ícones diferentes.
  // Objetivo: o título mostra o da pergunta.
  it('should show the question icon instead of the group one next to the title', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const [safety, ...others] = MOCK_GROUPS;
    const items = safety.items.map((item) => ({ ...item, icons: { primary: 'leash' } as const }));

    // Act
    await setBaseInputs({
      groups: [{ ...safety, items, icons: { primary: 'dominant' } }, ...others],
    });

    // Assert
    const icon = hostEl.querySelector('.quick-fill__current-title [data-role-icon]');
    expect(icon?.getAttribute('data-role-icon')).toBe('leash');
  });

  // Cenário: Preenchimento de escolha única, múltipla escolha (com Outro) e texto restrito no Preenchimento Rápido.
  // Objetivo: Emitir answerChange corretamente para opções e manter Próximo verde quando o item atual está respondido.
  it('should support single_choice, multiple_choice with Other, and restricted_text inputs', async () => {
    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));
    const hostEl = fixture.nativeElement as HTMLElement;

    // Step 1/5: single_choice -> key '1' selects opt_a and advances to Step 2/5 (multiple_choice)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await fixture.whenStable();

    expect(emitted[0]).toEqual({
      itemId: 'item_safeword',
      patch: { selectedOption: 'opt_a', otherText: undefined },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('2 / 5');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Aftercare',
    );

    const nextBtn = hostEl.querySelector<HTMLButtonElement>('.quick-fill__next-btn')!;
    expect(nextBtn.classList.contains('quick-fill__next-btn--ready')).toBe(false);

    // Step 2/5: multiple_choice -> toggle opt_c & Other without auto-advancing
    const optionBtns = hostEl.querySelectorAll<HTMLButtonElement>('.quick-fill__option-btn');
    expect(optionBtns).toHaveLength(5);

    optionBtns[0].click();
    await setBaseInputs({
      answers: { item_aftercare: { selectedOptions: ['opt_c'] } },
    });
    expect(emitted[1]).toEqual({
      itemId: 'item_aftercare',
      patch: { selectedOptions: ['opt_c'], otherText: undefined },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('2 / 5');
    expect(nextBtn.classList.contains('quick-fill__next-btn--ready')).toBe(true);

    optionBtns[2].click();
    await setBaseInputs({
      answers: { item_aftercare: { selectedOptions: ['opt_c', OTHER_OPTION_VALUE] } },
    });
    const otherInput = hostEl.querySelector<HTMLInputElement>('.quick-fill__other-input')!;
    expect(otherInput).not.toBeNull();
    otherInput.value = 'Quiet time';
    otherInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(emitted[3]).toEqual({
      itemId: 'item_aftercare',
      patch: { selectedOptions: ['opt_c', OTHER_OPTION_VALUE], otherText: 'Quiet time' },
    });

    // Advance to Step 3/5 (restricted_text)
    nextBtn.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('3 / 5');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Allergies',
    );

    const textarea = hostEl.querySelector<HTMLTextAreaElement>('.quick-fill__textarea')!;
    expect(textarea).not.toBeNull();
    textarea.value = 'Latex';
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(emitted[4]).toEqual({
      itemId: 'item_allergies',
      patch: { customText: 'Latex' },
    });
  });

  // Cenário: Atalhos numéricos 1-5 e Numpad em itens de escala com autoavanço.
  // Objetivo: Emitir primaryScale/secondaryScale e avançar do passo 4 para os passos seguintes.
  it('should handle keyboard 1-5 (and Numpad) on scale_matrix steps by emitting answerChange and auto-advancing', async () => {
    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    await setAnswersKeepingFirstStep(FIRST_STEPS_ANSWERS);

    // Advance to Step 4/5 (item_checkin scale_matrix)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('4 / 5');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Check-ins',
    );
    expect(roleNames()).toEqual(['Sua resposta']);

    // Step 4/5: item_checkin (single-role) -> key '4' => enjoy
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    await fixture.whenStable();

    expect(emitted[0]).toEqual({
      itemId: 'item_checkin',
      patch: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Rope Bondage',
    );
    expect(roleNames()).toEqual(['Giving', 'Receiving']);

    // Step 5/5: item_rope primary -> Numpad5 => favorite, sem avançar até o outro papel
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '5', code: 'Numpad5' }));
    await fixture.whenStable();

    expect(emitted[1]).toEqual({
      itemId: 'item_rope',
      patch: { primaryScale: ChecklistScaleLevelType.Favorite },
    });
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
  });

  // Cenário: item de escala respondido só com NotApplicable (valor 0), com a escala 0 disponível no catálogo.
  // Objetivo: o 0 é resposta válida: o passo conta como respondido, mostra o rótulo escolhido e marca o botão da escala.
  it('should treat NotApplicable (0) as an answered scale step and show its label', async () => {
    await setAnswersKeepingFirstStep({
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: ChecklistScaleLevelType.NotApplicable },
    });
    fixture.componentRef.setInput('scales', [
      {
        id: ChecklistScaleLevelType.NotApplicable,
        order: 0,
        color: '#546E7A',
        contrastColor: '#FFFFFF',
        icon: 'pi pi-minus',
      },
      ...MOCK_SCALES,
    ]);
    fixture.componentRef.setInput('texts', {
      ...MOCK_TEXTS,
      scales: { ...MOCK_TEXTS.scales, not_applicable: 'Not applicable' },
    });
    await fixture.whenStable();

    for (let i = 0; i < 3; i++) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    }
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('4 / 5');
    expect(hostEl.querySelector('.qf-scales__state')?.textContent?.trim()).toBe('Respondido');
    expect(
      hostEl.querySelector('.qf-scales__scale--selected[aria-pressed="true"]')?.textContent,
    ).toContain('Not applicable');
  });

  // Cenário: Limpeza da resposta atual com tecla 0 sem avançar o índice.
  // Objetivo: Limpar os dois papéis num único patch preservando a posição corrente.
  it('should clear current step answer on key 0 without advancing', async () => {
    await setAnswersKeepingFirstStep({
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.SoftLimit,
      },
    });

    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    // Move to the last step (item_rope)
    for (let i = 0; i < 4; i++) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    }
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');

    fixture.componentRef.setInput('isComplete', false);
    await fixture.whenStable();

    jest.spyOn(TestBed.inject(UiFeedbackHostService), 'confirm').mockReturnValue(of(true));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '0' }));
    await fixture.whenStable();

    expect(emitted).toStrictEqual([
      { itemId: 'item_rope', patch: { primaryScale: undefined, secondaryScale: undefined } },
    ]);
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
  });

  // Cenário: Navegação por teclado (ArrowUp/ArrowDown) respeitando limites.
  // Objetivo: Garantir que setas avancem/retrocedam dentro de [1..N] mesmo sem lista de contexto.
  it('should navigate between steps with ArrowUp/ArrowDown within bounds', async () => {
    await setAnswersKeepingFirstStep(FIRST_STEPS_ANSWERS);
    const hostEl = fixture.nativeElement as HTMLElement;

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('2 / 5');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('1 / 5');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('1 / 5');
  });

  describe('next button blocking', () => {
    const getNextBtn = (): HTMLButtonElement =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        '.quick-fill__next-btn',
      )!;
    const getCounter = (): string | undefined =>
      (fixture.nativeElement as HTMLElement)
        .querySelector('.quick-fill__counter')
        ?.textContent?.trim();

    // Cenário: último passo com o checklist incompleto e depois completo.
    // Objetivo: só "Anterior" e "Próximo"; revisar e exportar ficam na tela de conclusão.
    it.each([false, true])(
      'should render only previous and next on the last step (complete %s)',
      async (complete) => {
        // Arrange
        await setAnswersKeepingFirstStep({
          ...FIRST_STEPS_ANSWERS,
          item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
          item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
        });
        fixture.componentRef.setInput('isComplete', complete);

        // Act
        component['currentIndex'].set(4);
        await fixture.whenStable();

        // Assert
        const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll(
          '.quick-fill__prev-btn, .quick-fill__next-btn, .quick-fill__review-btn, .quick-fill__finish-btn',
        );
        expect(getCounter()).toBe('5 / 5');
        expect(Array.from(buttons, (button) => button.textContent?.trim())).toEqual([
          'Anterior',
          'Próximo',
        ]);
        expect(getNextBtn().getAttribute('aria-disabled')).toBe('true');
      },
    );

    // Cenário: pergunta atual sem resposta.
    // Objetivo: o botão fica com aria-disabled e classe de bloqueio, sem disabled nativo, e continua focável.
    it('should mark the next button as aria-disabled without native disabled when unanswered', () => {
      const btn = getNextBtn();

      expect(btn.getAttribute('aria-disabled')).toBe('true');
      expect(btn.classList.contains('quick-fill__next-btn--blocked')).toBe(true);
      expect(btn.disabled).toBe(false);
      btn.focus();
      expect(document.activeElement).toBe(btn);
    });

    // Cenário: clique em Próximo com a pergunta sem resposta.
    // Objetivo: não avança e mostra o alerta só após a tentativa.
    it('should not advance and should show the alert only after a blocked click', async () => {
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.querySelector('.quick-fill__validation-alert')).toBeNull();

      getNextBtn().click();
      await fixture.whenStable();

      expect(getCounter()).toBe('1 / 5');
      const alert = hostEl.querySelector('.quick-fill__validation-alert');
      expect(alert?.getAttribute('role')).toBe('alert');
      expect(alert?.textContent).toContain('Responda esta pergunta antes de avançar.');
    });

    // Cenário: bloqueio via setas do teclado.
    // Objetivo: ArrowRight e ArrowDown não contornam o bloqueio; ArrowLeft/ArrowUp seguem livres.
    it('should block ArrowRight and ArrowDown when unanswered but never block going back', async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      await fixture.whenStable();
      expect(getCounter()).toBe('1 / 5');

      await setAnswersKeepingFirstStep(FIRST_STEPS_ANSWERS);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await fixture.whenStable();
      expect(getCounter()).toBe('2 / 5');

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await fixture.whenStable();
      expect(getCounter()).toBe('1 / 5');
    });

    // Cenário: pergunta atual respondida.
    // Objetivo: libera o botão, remove aria-disabled e permite avançar.
    it('should release the next button and advance when the question is answered', async () => {
      await setAnswersKeepingFirstStep(FIRST_STEPS_ANSWERS);
      const btn = getNextBtn();

      expect(btn.getAttribute('aria-disabled')).toBe('false');
      expect(btn.classList.contains('quick-fill__next-btn--blocked')).toBe(false);

      btn.click();
      await fixture.whenStable();
      expect(getCounter()).toBe('2 / 5');
    });

    // Cenário: escala marcada como Não se aplica (0).
    // Objetivo: o valor 0 conta como resposta e libera o avanço.
    it('should release the next button when the scale is NotApplicable (0)', async () => {
      await setAnswersKeepingFirstStep({
        ...FIRST_STEPS_ANSWERS,
        item_checkin: { primaryScale: ChecklistScaleLevelType.NotApplicable },
      });
      for (let i = 0; i < 3; i++) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      }
      await fixture.whenStable();

      expect(getCounter()).toBe('4 / 5');
      expect(getNextBtn().getAttribute('aria-disabled')).toBe('false');
    });

    // Cenário: resposta pré-preenchida ainda não revisada no modo rápido.
    // Objetivo: segue bloqueando, pois a regra exige revisão (isQuestionAnswered).
    it('should keep blocking when the answer is prefilled and not reviewed', async () => {
      await setAnswersKeepingFirstStep({
        item_safeword: {
          selectedOption: 'opt_a',
          reviewStatus: ChecklistReviewStatusType.Prefilled,
        },
      });

      expect(getNextBtn().getAttribute('aria-disabled')).toBe('true');
    });

    // Cenário: botão bloqueado exibido.
    // Objetivo: o tooltip do Material liga o botão via aria-describedby ao ser exibido por foco.
    it('should expose aria-describedby on the blocked button when the tooltip is shown', async () => {
      const btn = getNextBtn();
      btn.dispatchEvent(new Event('mouseenter'));
      btn.focus();
      btn.dispatchEvent(new Event('focus'));
      await fixture.whenStable();

      expect(btn.getAttribute('aria-describedby')).toBeTruthy();
    });

    // Cenário: botão Voltar com pergunta atual sem resposta.
    // Objetivo: Voltar nunca é bloqueado.
    it('should never block the previous button', async () => {
      await setAnswersKeepingFirstStep(FIRST_STEPS_ANSWERS);
      getNextBtn().click();
      await fixture.whenStable();
      expect(getCounter()).toBe('2 / 5');

      expect(getNextBtn().getAttribute('aria-disabled')).toBe('false');
      const prev = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        '.quick-fill__prev-btn',
      )!;
      expect(prev.disabled).toBe(false);
      prev.click();
      await fixture.whenStable();
      expect(getCounter()).toBe('1 / 5');
    });

    // Cenário: escolha de escala em passo sem resposta prévia no input answers().
    // Objetivo: o auto-avanço continua funcionando, pois não passa pela guarda do botão.
    it('should keep auto-advancing after selecting a scale even before answers() updates', async () => {
      await setAnswersKeepingFirstStep(FIRST_STEPS_ANSWERS);
      for (let i = 0; i < 3; i++) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      }
      await fixture.whenStable();
      expect(getCounter()).toBe('4 / 5');

      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
      await fixture.whenStable();

      expect(getCounter()).toBe('5 / 5');
    });
  });

  // Cenário: Fechamento do modal com Escape e bloqueio de atalhos quando oculto.
  // Objetivo: Emitir visibleChange(false) no Escape e ignorar teclas quando visible=false.
  it('should emit visibleChange(false) on Escape and ignore keyboard shortcuts when closed', async () => {
    const visibleEvents: boolean[] = [];
    const answerEvents: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.visibleChange.subscribe((v) => visibleEvents.push(v));
    component.answerChange.subscribe((a) => answerEvents.push(a));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(visibleEvents).toEqual([false]);

    await setBaseInputs({ visible: false });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '3' }));
    await fixture.whenStable();
    expect(answerEvents).toEqual([]);
  });

  // Cenário: Lista de grupos vazia após filtros.
  // Objetivo: Exibir estado vazio informativo quando não houver nenhum item para preencher.
  it('should render empty state when groups list is empty', async () => {
    await setBaseInputs({ groups: [] });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__empty')?.textContent).toContain(
      'Não há itens disponíveis',
    );
  });

  // Cenário: Retomada de preenchimento salvo com questões pendentes.
  // Objetivo: Posicionar o usuário diretamente na primeira questão não respondida ao carregar rascunho parcial.
  it('should resume on the first unanswered step when loaded with partial saved answers', async () => {
    // Arrange
    await setBaseInputs({ visible: false, answers: {} });

    // Act
    await setBaseInputs({
      visible: true,
      answers: {
        item_safeword: { selectedOption: 'opt_a' },
        item_aftercare: { selectedOptions: ['opt_c'] },
        item_allergies: { customText: 'None' },
        item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });

    // Assert
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Rope Bondage',
    );
    expect(roleNames()).toEqual(['Giving', 'Receiving']);
  });

  // Cenário: Rascunho carregado com todas as perguntas respondidas, mas só um papel marcado na escala de papel duplo.
  // Objetivo: Abrir direto a tela "Checklist concluído!", como no modo Guiado, pois o progresso já considera 100%.
  it('should open the completion screen on load when every item is answered even if a dual-role step is empty', async () => {
    // Arrange
    await setBaseInputs({ visible: false, answers: {} });

    // Act
    await setBaseInputs({
      visible: true,
      answers: {
        ...FIRST_STEPS_ANSWERS,
        item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
        item_rope: { primaryScale: ChecklistScaleLevelType.Curious },
      },
    });

    // Assert
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();
    expect(hostEl.querySelector('app-completion-banner')).not.toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
  });

  // Cenário: Página informa o checklist como completo pelo input isComplete.
  // Objetivo: Abrir a tela de conclusão ao carregar, seguindo a mesma regra de progresso da página.
  it('should open the completion screen on load when isComplete is true', async () => {
    // Arrange
    await setBaseInputs({ visible: false, answers: {} });
    fixture.componentRef.setInput('isComplete', true);

    // Act
    await setBaseInputs({ visible: true, answers: FIRST_STEPS_ANSWERS });

    // Assert
    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();
  });

  // Cenário: Usuário volta da conclusão ao último passo (papel secundário vazio) e o responde.
  // Objetivo: Ir para a tela "Checklist concluído!" ao terminar a última pergunta.
  it('should go to the completion screen after answering the last step when every item is answered', async () => {
    // Arrange
    const answers: Readonly<Record<string, ItemResponseValue>> = {
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
      item_rope: { primaryScale: ChecklistScaleLevelType.Curious },
    };
    await setBaseInputs({ visible: false, answers });
    await setBaseInputs({ visible: true, answers });
    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('.quick-fill__prev-btn')?.click();
    await fixture.whenStable();
    expect(roleNames()).toEqual(['Giving', 'Receiving']);

    // Act
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    await fixture.whenStable();

    // Assert
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();
  });

  describe('completion screen', () => {
    const { Enjoy, Curious, Favorite } = ChecklistScaleLevelType;
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const completed = (): boolean => host().querySelector('.quick-fill--completed') !== null;
    const counter = (): string | undefined =>
      host().querySelector('.quick-fill__counter')?.textContent?.trim();
    const click = async (selector: string): Promise<void> => {
      host().querySelector<HTMLButtonElement>(selector)!.click();
      await fixture.whenStable();
    };
    const press = async (key: string): Promise<void> => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
    };
    const COMPLETE: Readonly<Record<string, ItemResponseValue>> = {
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: Enjoy },
      item_rope: { primaryScale: Curious, secondaryScale: Favorite },
    };
    const without = (...ids: string[]): Record<string, ItemResponseValue> =>
      Object.fromEntries(Object.entries(COMPLETE).filter(([id]) => !ids.includes(id)));
    const openAt = async (
      index: number,
      answers: Readonly<Record<string, ItemResponseValue>>,
      groups: readonly GroupDefinition[] = MOCK_GROUPS,
    ): Promise<void> => {
      await setBaseInputs({ groups, answers });
      component['currentIndex'].set(index);
      await fixture.whenStable();
    };

    // Cenário: falta uma pergunta do meio e a última já está respondida.
    // Objetivo: a resposta que completa o checklist abre a conclusão.
    it('should open when the answer that completes the checklist is in the middle', async () => {
      // Arrange
      await openAt(3, without('item_checkin'));

      // Act
      await press('4');

      // Assert
      expect(completed()).toBe(true);
    });

    // Cenário: pergunta de dois papéis, única pendente, no meio; o progresso completa já no primeiro papel.
    // Objetivo: só abrir depois do segundo papel.
    it('should wait for the second side of the open question', async () => {
      // Arrange
      const groups = [MOCK_GROUPS[1], MOCK_GROUPS[0]];
      await openAt(0, without('item_rope'), groups);

      // Act
      await press('4');
      await setBaseInputs({
        groups,
        answers: { ...without('item_rope'), item_rope: { primaryScale: Enjoy } },
      });
      const afterFirstSide = [completed(), counter()];
      await press('r');

      // Assert
      expect(afterFirstSide).toEqual([false, '1 / 5']);
      expect(completed()).toBe(true);
    });

    // Cenário: três perguntas de dois papéis; a primeira e a terceira só com um lado (ex.: vindas do Guiado).
    // Objetivo: completar a do meio não abre a conclusão antes de a terceira aparecer.
    it('should not skip a later question with an empty side', async () => {
      // Arrange
      const rails = [
        buildGroup({
          id: 'grp_rails',
          order: 1,
          defaultDualRole: true,
          rolePairId: ChecklistRolePairType.GivingReceiving,
          items: ['item_a', 'item_b', 'item_c'].map((id) => ({
            id,
            type: ChecklistQuestionType.ScaleMatrix,
            dualRole: true,
          })),
        }),
      ];
      const oneSide: ItemResponseValue = { primaryScale: Enjoy };
      const bothSides: ItemResponseValue = { primaryScale: Enjoy, secondaryScale: Curious };
      const answers = { item_a: oneSide, item_c: oneSide };
      await openAt(0, answers, rails);

      // Act
      await press('r');
      await setBaseInputs({ groups: rails, answers: { ...answers, item_a: bothSides } });
      await press('4');
      await press('r');
      await setBaseInputs({
        groups: rails,
        answers: { item_a: bothSides, item_b: bothSides, item_c: oneSide },
      });

      // Assert
      expect(completed()).toBe(false);
      expect(counter()).toBe('3 / 3');
    });

    // Cenário: quem já concluiu volta a uma pergunta do meio e altera a resposta.
    // Objetivo: avançar para a próxima pergunta, sem voltar à conclusão.
    it('should keep advancing normally while reviewing after completion', async () => {
      // Arrange
      await setBaseInputs({ visible: false, answers: COMPLETE });
      await setBaseInputs({ visible: true, answers: COMPLETE });
      await click('.quick-fill__prev-btn');
      await press('ArrowUp');

      // Act
      await press('2');

      // Assert
      expect(completed()).toBe(false);
      expect(counter()).toBe('5 / 5');
    });

    // Cenário: a pendente é de texto e fica no meio.
    // Objetivo: digitar não abre a conclusão; "Próximo" abre.
    it('should open on next, never while typing', async () => {
      // Arrange
      await openAt(2, without('item_allergies'));
      const textarea = host().querySelector('textarea')!;

      // Act
      textarea.value = 'None';
      textarea.dispatchEvent(new Event('input'));
      await setBaseInputs({ answers: COMPLETE });
      const whileTyping = completed();
      await click('.quick-fill__next-btn');

      // Assert
      expect(whileTyping).toBe(false);
      expect(completed()).toBe(true);
    });

    // Cenário: a última pergunta é de múltipla escolha.
    // Objetivo: "Próximo" leva à conclusão.
    it('should open from a last question without auto advance', async () => {
      // Arrange
      const notes = buildGroup({
        id: 'grp_notes',
        order: 3,
        items: [
          { id: 'item_aftercare', type: ChecklistQuestionType.MultipleChoice, options: ['opt_c'] },
        ],
      });
      await openAt(1, { item_rope: COMPLETE['item_rope'] }, [MOCK_GROUPS[1], notes]);

      // Act
      await click('.quick-fill__option-btn');
      await setBaseInputs({ groups: [MOCK_GROUPS[1], notes], answers: COMPLETE });
      await click('.quick-fill__next-btn');

      // Assert
      expect(completed()).toBe(true);
    });

    // Cenário: da conclusão, "Anterior" leva à última pergunta.
    // Objetivo: o avanço (botão ou seta) volta à conclusão sem responder de novo.
    it.each(['ArrowRight', 'ArrowDown', 'button'])(
      'should open again from the last question with %s',
      async (action) => {
        // Arrange
        await setBaseInputs({ visible: false, answers: COMPLETE });
        await setBaseInputs({ visible: true, answers: COMPLETE });
        await click('.quick-fill__prev-btn');

        // Act
        if (action === 'button') {
          await click('.quick-fill__next-btn');
        } else {
          await press(action);
        }

        // Assert
        expect(completed()).toBe(true);
      },
    );

    // Cenário: último passo respondido e uma pergunta anterior pendente.
    // Objetivo: responder não tira do lugar; "Próximo" leva à primeira pendente.
    it('should go to the first pending question from the last one', async () => {
      // Arrange
      await openAt(4, without('item_aftercare', 'item_checkin'));
      await press('4');
      const afterAnswer = counter();

      // Act
      await click('.quick-fill__next-btn');

      // Assert
      expect(afterAnswer).toBe('5 / 5');
      expect(counter()).toBe('2 / 5');
    });

    // Cenário: último passo sem resposta.
    // Objetivo: "Próximo" e a seta bloqueiam com o aviso.
    it.each(['ArrowRight', 'button'])(
      'should block an unanswered last question with %s',
      async (action) => {
        // Arrange
        await openAt(4, without('item_rope'));

        // Act
        if (action === 'button') {
          await click('.quick-fill__next-btn');
        } else {
          await press(action);
        }

        // Assert
        expect(counter()).toBe('5 / 5');
        expect(host().querySelector('.quick-fill__validation-alert')).not.toBeNull();
      },
    );

    // Cenário: a pessoa já interagiu e as respostas completas chegam depois (ex.: nuvem).
    // Objetivo: não pular sozinha; a navegação segue normal e abre a conclusão no último passo.
    it('should open from the last step when the answers arrive after interaction', async () => {
      // Arrange
      await openAt(3, without('item_checkin'));
      await press('ArrowUp');

      // Act
      await setBaseInputs({ answers: COMPLETE });
      const onArrival = completed();
      await click('.quick-fill__next-btn');
      await click('.quick-fill__next-btn');
      const onMiddle = [completed(), counter()];
      await click('.quick-fill__next-btn');

      // Assert
      expect(onArrival).toBe(false);
      expect(onMiddle).toEqual([false, '5 / 5']);
      expect(completed()).toBe(true);
    });
  });

  // Cenário: Carregamento com 100% respondido, conclusão ao responder a última questão e retorno com botão Anterior.
  // Objetivo: Mostrar a tela de conclusão integrada com app-completion-banner, permitir voltar às perguntas pelo botão Anterior/seta e reiniciar se as respostas forem limpas.
  it('should show completion screen when all steps are answered, allow stepping back with Anterior/ArrowLeft, and advance to completion from last step', async () => {
    const completionEvents: boolean[] = [];
    component.completionScreenChange.subscribe((active) => completionEvents.push(active));

    const completeAnswers: Readonly<Record<string, ItemResponseValue>> = {
      item_safeword: { selectedOption: 'opt_a' },
      item_aftercare: { selectedOptions: ['opt_c'] },
      item_allergies: { customText: 'None' },
      item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Curious,
        secondaryScale: ChecklistScaleLevelType.Favorite,
      },
    };

    await setBaseInputs({ visible: false, answers: completeAnswers });
    await setBaseInputs({ visible: true, answers: completeAnswers });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();
    expect(hostEl.querySelector('app-completion-banner')).not.toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
    expect(completionEvents[completionEvents.length - 1]).toBe(true);

    const reviewSpy = jest.fn<void, []>();
    const finishSpy = jest.fn<void, []>();
    component.reviewChecklist.subscribe(reviewSpy);
    component.finishChecklist.subscribe(finishSpy);

    hostEl
      .querySelector<HTMLButtonElement>(
        'app-completion-banner button[data-action="review-checklist"]',
      )
      ?.click();
    hostEl
      .querySelector<HTMLButtonElement>(
        'app-completion-banner button[data-action="export-checklist"]',
      )
      ?.click();
    expect(reviewSpy).toHaveBeenCalledTimes(1);
    expect(finishSpy).toHaveBeenCalledTimes(1);

    // Clicar em Anterior volta da tela de conclusão para a última questão (5 / 5)
    hostEl.querySelector<HTMLButtonElement>('.quick-fill__prev-btn')?.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');
    expect(roleNames()).toEqual(['Giving', 'Receiving']);
    expect(completionEvents[completionEvents.length - 1]).toBe(false);

    // Selecionar resposta na última questão avança automaticamente para a tela de conclusão
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();

    // Pressionar ArrowLeft também sai da tela de conclusão de volta à última questão
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 5');

    // Avançar novamente e limpar todas as respostas sai da tela de conclusão para 1 / 5
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();

    await setBaseInputs({ visible: true, answers: {} });
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('1 / 5');
  });

  // Cenário: Catálogo já ordenado entregue ao Preenchimento Rápido com o metadado 'order' contradizendo a sequência recebida.
  // Objetivo: Garantir que a fila de passos comece pelo primeiro item do primeiro grupo recebido.
  it('should build the step queue following the received schema order', async () => {
    await setBaseInputs({ groups: [...MOCK_GROUPS].reverse() });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Rope Bondage',
    );
  });

  describe('review by visibility', () => {
    let restoreObserver: (() => void) | null = null;
    const PREFILLED: ItemResponseValue = {
      selectedOption: 'opt_a',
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

    // Cenário: o passo atual do preenchimento rápido é uma pergunta pré-preenchida.
    // Objetivo: só o passo atual é observado; ao ficar visível, emite a revisão e mostra a marca antes disso.
    it('should review only the current prefilled step when it becomes visible', async () => {
      const emitted: (readonly string[])[] = [];
      component.itemsReviewed.subscribe((ids) => emitted.push(ids));
      fixture.componentRef.setInput('labels', {
        title: 't',
        prev: 'p',
        next: 'n',
        clearKey: 'c',
        shortcutHint: 'h',
        empty: 'e',
        close: 'x',
        prefilledBadge: 'Prefilled',
        prefilledBadgeAria: 'Prefilled from profile',
      });
      await setBaseInputs({
        answers: {
          item_safeword: PREFILLED,
          item_aftercare: {
            selectedOptions: ['opt_c'],
            reviewStatus: ChecklistReviewStatusType.Prefilled,
          },
        },
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.querySelector('.quick-fill__prefilled-badge')).not.toBeNull();
      expect(FakeIntersectionObserver.activeCount).toBe(1);

      jest.useFakeTimers();
      FakeIntersectionObserver.showAll();
      jest.advanceTimersByTime(500);

      expect(emitted).toEqual([['item_safeword']]);
    });

    // Cenário: passo seguinte pré-preenchido, mas o usuário volta antes do debounce.
    // Objetivo: sair do passo sem tê-lo visto pelo tempo mínimo não marca a pergunta como revisada.
    it('should not review a step that is left before it is seen', async () => {
      const emitted: (readonly string[])[] = [];
      component.itemsReviewed.subscribe((ids) => emitted.push(ids));
      await setAnswersKeepingFirstStep({
        item_safeword: { selectedOption: 'opt_a' },
        item_aftercare: {
          selectedOptions: ['opt_c'],
          reviewStatus: ChecklistReviewStatusType.Prefilled,
        },
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      jest.useFakeTimers();
      hostEl.querySelector<HTMLButtonElement>('.quick-fill__next-btn')?.click();
      fixture.detectChanges();
      FakeIntersectionObserver.showAll();

      jest.advanceTimersByTime(100);
      hostEl.querySelector<HTMLButtonElement>('.quick-fill__prev-btn')?.click();
      jest.advanceTimersByTime(500);

      expect(emitted).toEqual([]);
    });

    // Cenário: janela do preenchimento rápido fechada.
    // Objetivo: nada é observado nem marcado.
    it('should not observe while the dialog is hidden', async () => {
      await setBaseInputs({ visible: false, answers: { item_safeword: PREFILLED } });

      expect(FakeIntersectionObserver.activeCount).toBe(0);
    });
  });

  // Cenário: pessoa numa pergunta de dois papéis, com um lado só, e a sequência é reordenada (troca de idioma).
  // Objetivo: continuar na mesma pergunta, na nova posição.
  it('should keep the current question and role when the steps are reordered', async () => {
    // Arrange: vai até o último passo (item_rope, só o primeiro papel respondido).
    const hostEl = fixture.nativeElement as HTMLElement;
    const text = (selector: string): string | undefined =>
      hostEl.querySelector(selector)?.textContent?.trim();
    await setAnswersKeepingFirstStep({
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
      item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    component['currentIndex'].set(4);
    await fixture.whenStable();
    const before = [text('.quick-fill__counter'), text('.quick-fill__current-item')];

    // Act
    await setBaseInputs({
      groups: [MOCK_GROUPS[1], MOCK_GROUPS[0]],
      answers: {
        ...FIRST_STEPS_ANSWERS,
        item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
        item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy },
      },
    });

    // Assert
    expect(before).toEqual(['5 / 5', 'Rope Bondage']);
    expect(text('.quick-fill__counter')).toBe('1 / 5');
    expect(text('.quick-fill__current-item')).toBe('Rope Bondage');
  });

  // Cenário: tela de conclusão aberta quando a sequência é reordenada.
  // Objetivo: continuar na conclusão.
  it('should stay on the completion screen when the steps are reordered', async () => {
    // Arrange
    const completion: boolean[] = [];
    component.completionScreenChange.subscribe((value) => completion.push(value));
    const answers: Record<string, ItemResponseValue> = {
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
      item_rope: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Enjoy,
      },
    };
    await setAnswersKeepingFirstStep(answers);
    component['currentIndex'].set(component['steps']().length);
    await fixture.whenStable();

    // Act
    await setBaseInputs({ groups: [MOCK_GROUPS[1], MOCK_GROUPS[0]], answers });

    // Assert
    expect(component['isShowingCompletionScreen']()).toBe(true);
  });

  describe('single choice keyboard and hints', () => {
    const options = (): HTMLButtonElement[] =>
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
          '.quick-fill__option-btn',
        ),
      );
    const hint = (): string =>
      (fixture.nativeElement as HTMLElement).querySelector('.quick-fill__hint')?.textContent ?? '';
    const press = (target: HTMLElement, key: string): void => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    };

    // Cenário: Clique na opção já marcada no Preenchimento Rápido.
    // Objetivo: Desmarcar sem avançar de pergunta.
    it('should clear the checked option on click', async () => {
      // Arrange
      await setBaseInputs({ answers: { item_safeword: { selectedOption: 'opt_a' } } });
      component['currentIndex'].set(0);
      await fixture.whenStable();
      const emitted: unknown[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      options()[0].click();
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([
        {
          itemId: 'item_safeword',
          patch: expect.objectContaining({ selectedOption: undefined }),
        },
      ]);
      expect(component['safeIndex']()).toBe(0);
    });

    // Cenário: Setas, Home e End com o foco no grupo de rádio.
    // Objetivo: Mover o foco (tabindex itinerante) sem marcar nem trocar de pergunta.
    it('should rove focus between options without selecting or navigating', async () => {
      // Arrange
      await setBaseInputs({ answers: { item_safeword: { selectedOption: 'opt_a' } } });
      component['currentIndex'].set(0);
      await fixture.whenStable();
      const emitted: unknown[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));
      expect(options().map((option) => option.tabIndex)).toEqual([0, -1, -1, -1, -1]);

      // Act
      options()[0].focus();
      press(options()[0], 'ArrowDown');
      press(options()[1], 'End');
      press(options()[4], 'ArrowRight');
      press(options()[0], 'ArrowLeft');
      await fixture.whenStable();

      // Assert
      expect(document.activeElement).toBe(options()[4]);
      expect(options().map((option) => option.tabIndex)).toEqual([-1, -1, -1, -1, 0]);
      expect(component['safeIndex']()).toBe(0);
      expect(emitted).toEqual([]);
    });

    // Cenário: Perguntas de tipos diferentes.
    // Objetivo: A dica descreve os atalhos do tipo atual, com a quantidade de opções.
    it.each([
      [0, 'teclas 1–5 escolhem uma opção'],
      [1, 'teclas 1–5 marcam ou desmarcam'],
      [2, 'fora do campo de texto'],
      [3, 'teclas numéricas'],
    ])('should describe the shortcuts of step %i', async (index, expected) => {
      // Arrange
      await setBaseInputs();

      // Act
      component['currentIndex'].set(index);
      await fixture.whenStable();

      // Assert
      expect(hint()).toContain(expected);
    });
  });

  describe('opt-out choices', () => {
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const openStep = async (
      index: number,
      answers: Readonly<Record<string, ItemResponseValue>> = {},
    ): Promise<{ itemId: string; patch: Partial<ItemResponseValue> }[]> => {
      await setBaseInputs({ answers });
      component['currentIndex'].set(index);
      await fixture.whenStable();
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));
      return emitted;
    };
    const press = async (key: string): Promise<void> => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
    };

    // Cenário: número da recusa na escolha única (a numeração segue depois do "Outro"), inclusive o valor 0.
    // Objetivo: grava a recusa e avança.
    it.each([
      ['4', ChecklistOptOutType.NotApplicable],
      ['5', ChecklistOptOutType.PreferNotToAnswer],
    ])('should pick the opt-out with key %s and advance', async (key, optOut) => {
      // Arrange
      const emitted = await openStep(0);

      // Act
      await press(key);

      // Assert
      expect(emitted).toEqual([{ itemId: 'item_safeword', patch: optOutPatch(optOut) }]);
      expect(component['safeIndex']()).toBe(1);
    });

    // Cenário: recusa na múltipla escolha.
    // Objetivo: apaga as opções e não avança.
    it('should replace the options with the opt-out without advancing on multiple choice', async () => {
      // Arrange
      const emitted = await openStep(1, { item_aftercare: { selectedOptions: ['opt_c'] } });

      // Act
      await press('4');

      // Assert
      expect(emitted).toEqual([
        { itemId: 'item_aftercare', patch: optOutPatch(ChecklistOptOutType.NotApplicable) },
      ]);
      expect(component['safeIndex']()).toBe(1);
    });

    // Cenário: "0" sobre uma recusa de valor 0.
    // Objetivo: limpa a recusa.
    it.each([
      [0, 'item_safeword'],
      [1, 'item_aftercare'],
      [2, 'item_allergies'],
    ])('should clear the opt-out with key 0 on step %i', async (index, itemId) => {
      // Arrange
      const emitted = await openStep(index, {
        [itemId]: { optOut: ChecklistOptOutType.NotApplicable },
      });
      jest.spyOn(TestBed.inject(UiFeedbackHostService), 'confirm').mockReturnValue(of(true));

      // Act
      await press('0');

      // Assert
      expect(emitted[0].patch).toHaveProperty('optOut', undefined);
    });

    // Cenário: recusa 0 na escolha única.
    // Objetivo: aparece marcada dentro do grupo nomeado e conta como respondida.
    it('should show the value 0 as selected inside the named group', async () => {
      // Arrange
      await openStep(0, { item_safeword: { optOut: ChecklistOptOutType.NotApplicable } });

      // Act
      const group = host().querySelector('.quick-fill__opt-out')!;

      // Assert
      expect(group.getAttribute('role')).toBe('group');
      expect(group.querySelector('[aria-checked="true"]')?.getAttribute('title')).toBe(
        TEST_OPT_OUT_LABELS.notApplicable,
      );
      expect(component['isCurrentStepAnswered']()).toBe(true);
    });

    // Cenário: pergunta de texto com recusa.
    // Objetivo: textarea desativado, sem avanço, e o texto volta do rascunho ao desmarcar.
    it('should handle the opt-out of a text step keeping the draft in memory', async () => {
      // Arrange
      const emitted = await openStep(2, { item_allergies: { customText: 'secret' } });
      const box = (): HTMLInputElement =>
        host().querySelector<HTMLInputElement>('app-opt-out-choices input')!;

      // Act
      box().click();
      await setBaseInputs({
        answers: { item_allergies: { optOut: ChecklistOptOutType.NotApplicable } },
      });
      const disabled = host().querySelector('textarea')!.disabled;
      box().click();

      // Assert
      expect(emitted[0].patch).toEqual(optOutPatch(ChecklistOptOutType.NotApplicable));
      expect(disabled).toBe(true);
      expect(emitted[1].patch).toEqual({ ...optOutPatch(undefined), customText: 'secret' });
      expect(component['safeIndex']()).toBe(2);
    });
  });

  describe('opt-out marked state', () => {
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const optOutButtons = (): HTMLButtonElement[] =>
      Array.from(
        host().querySelectorAll<HTMLButtonElement>('.quick-fill__opt-out .quick-fill__option-btn'),
      );
    const marked = (): [string | null, boolean][] =>
      optOutButtons().map((button) => [
        button.getAttribute('aria-checked'),
        button.classList.contains('quick-fill__option-btn--selected'),
      ]);
    const openStep = async (index: number, answer: ItemResponseValue): Promise<void> => {
      const itemId = MOCK_GROUPS[0].items[index].id;
      await setBaseInputs({ answers: { [itemId]: answer } });
      component['currentIndex'].set(index);
      await fixture.whenStable();
    };

    // Cenário: recusas 0 e 1 respondidas em escolha única e múltipla.
    // Objetivo: só a recusa gravada aparece marcada (aria-checked e classe).
    it.each([
      ['single', 0, ChecklistOptOutType.NotApplicable, 0],
      ['single', 0, ChecklistOptOutType.PreferNotToAnswer, 1],
      ['multiple', 1, ChecklistOptOutType.NotApplicable, 0],
      ['multiple', 1, ChecklistOptOutType.PreferNotToAnswer, 1],
    ])(
      'should mark the opt-out on %s choice (step %i, value %i)',
      async (_type, step, optOut, at) => {
        // Arrange
        const expected = [0, 1].map((index) => [String(index === at), index === at]);

        // Act
        await openStep(step, { optOut });

        // Assert
        expect(marked()).toEqual(expected);
        expect(host().querySelectorAll('.quick-fill__option-btn--selected')).toHaveLength(1);
      },
    );

    // Cenário: recusas 0 e 1 respondidas numa pergunta de texto.
    // Objetivo: só a caixa da recusa gravada aparece marcada.
    it.each([
      [ChecklistOptOutType.NotApplicable, [true, false]],
      [ChecklistOptOutType.PreferNotToAnswer, [false, true]],
    ])('should mark the opt-out %i on a text step', async (optOut, expected) => {
      // Arrange
      const boxes = (): HTMLInputElement[] =>
        Array.from(host().querySelectorAll<HTMLInputElement>('app-opt-out-choices input'));

      // Act
      await openStep(2, { optOut });

      // Assert
      expect(boxes().map((box) => box.checked)).toEqual(expected);
      expect(host().querySelectorAll('.opt-out-choices__option--selected')).toHaveLength(1);
    });

    // Cenário: clique ou número de novo sobre a recusa marcada na múltipla escolha.
    // Objetivo: emitir a remoção da recusa e deixar de marcá-la.
    it.each(['click', 'key'])('should unmark the multiple choice opt-out by %s', async (means) => {
      // Arrange
      await openStep(1, { optOut: ChecklistOptOutType.NotApplicable });
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      if (means === 'click') {
        optOutButtons()[0].click();
      } else {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
      }
      await setBaseInputs({ answers: {} });

      // Assert
      expect(emitted).toStrictEqual([{ itemId: 'item_aftercare', patch: optOutPatch(undefined) }]);
      expect(marked()).toEqual([
        ['false', false],
        ['false', false],
      ]);
    });

    // Cenário: bloco de recusas em perguntas diferentes.
    // Objetivo: os ids do título e da dica mudam por pergunta e seguem ligados ao grupo.
    it('should use unique ids for the opt-out heading per question', async () => {
      // Arrange
      const groupIds = (): string[] => {
        const group = host().querySelector('.quick-fill__opt-out')!;
        return ['aria-labelledby', 'aria-describedby'].map((name) => group.getAttribute(name)!);
      };
      await openStep(0, {});
      const singleIds = groupIds();

      // Act
      await openStep(1, {});
      const multipleIds = groupIds();

      // Assert
      expect(multipleIds).not.toEqual(singleIds);
      expect(multipleIds.map((id) => host().querySelector(`#${id}`))).not.toContain(null);
    });
  });

  describe('number shortcut on the marked answer', () => {
    // Cenário: Tecla numérica da opção ou escala já marcada.
    // Objetivo: Desmarcar sem avançar; outro número continua escolhendo.
    it.each<[string, number, Record<string, ItemResponseValue>, string, object]>([
      [
        'single choice',
        0,
        { item_safeword: { selectedOption: 'opt_a' } },
        '1',
        { itemId: 'item_safeword', patch: { selectedOption: undefined, otherText: undefined } },
      ],
      [
        'scale',
        3,
        { item_checkin: { primaryScale: ChecklistScaleLevelType.HardLimit } },
        '1',
        { itemId: 'item_checkin', patch: { primaryScale: undefined } },
      ],
    ])('should clear the %s without advancing', async (_label, index, answers, key, expected) => {
      // Arrange
      await setBaseInputs({ answers });
      component['currentIndex'].set(index);
      await fixture.whenStable();
      const emitted: unknown[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([expected]);
      expect(component['safeIndex']()).toBe(index);
    });
  });

  describe('other text draft around a single choice opt-out', () => {
    type Patch = Partial<ItemResponseValue>;
    const written: ItemResponseValue = { selectedOption: OTHER_OPTION_VALUE, otherText: 'secret' };
    const optedOut: ItemResponseValue = { optOut: ChecklistOptOutType.NotApplicable };
    const press = async (key: string): Promise<void> => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
    };
    const click = async (at: number): Promise<void> => {
      (fixture.nativeElement as HTMLElement)
        .querySelectorAll<HTMLButtonElement>('.quick-fill__option-btn')
        [at].click();
      await fixture.whenStable();
    };
    // Abre a escolha única com o texto de "Outro" escrito e registra os patches emitidos.
    const openWritten = async (): Promise<Patch[]> => {
      await setBaseInputs({ answers: { item_safeword: written } });
      component['currentIndex'].set(0);
      await fixture.whenStable();
      const emitted: Patch[] = [];
      component.answerChange.subscribe((event) => emitted.push(event.patch));
      return emitted;
    };
    // Escolhe uma opção e devolve a resposta gravada, voltando ao passo após o eventual avanço.
    const answerWith = async (answer: ItemResponseValue): Promise<void> => {
      await setBaseInputs({ answers: { item_safeword: answer } });
      component['currentIndex'].set(0);
      await fixture.whenStable();
    };

    // Cenário: "Outro" escrito, recusa marcada e desmarcada por clique ou número, e "Outro" de novo.
    // Objetivo: o texto volta do rascunho em memória, sem avançar ao desmarcar.
    it.each(['click', 'key'])(
      'should restore the other text after unmarking by %s',
      async (means) => {
        // Arrange
        const choose = (at: number): Promise<void> =>
          means === 'click' ? click(at) : press(String(at + 1));
        const emitted = await openWritten();
        await choose(3);
        await answerWith(optedOut);

        // Act
        await choose(3);
        const stepAfterUnmark = component['safeIndex']();
        await answerWith({});
        await choose(2);

        // Assert
        expect(emitted[1]).toStrictEqual(optOutPatch(undefined));
        expect(stepAfterUnmark).toBe(0);
        expect(emitted[2]).toEqual({ selectedOption: OTHER_OPTION_VALUE, otherText: 'secret' });
      },
    );

    // Cenário: recusa sobre o "Outro" escrito e depois "Limpar", por botão ou pela tecla 0.
    // Objetivo: o rascunho é descartado e o texto não volta.
    it.each(['button', 'key'])('should drop the other text on clear by %s', async (means) => {
      // Arrange
      const emitted = await openWritten();
      await click(3);
      await answerWith(optedOut);
      jest.spyOn(TestBed.inject(UiFeedbackHostService), 'confirm').mockReturnValue(of(true));

      // Act
      if (means === 'button') {
        (fixture.nativeElement as HTMLElement)
          .querySelector<HTMLButtonElement>('.quick-fill__clear-btn')!
          .click();
      } else {
        await press('0');
      }
      await answerWith({});
      await click(2);

      // Assert
      expect(emitted.at(-1)).toEqual({ selectedOption: OTHER_OPTION_VALUE, otherText: '' });
    });
  });

  describe('dual role step', () => {
    type Emitted = { itemId: string; patch: Partial<ItemResponseValue> };
    const { HardLimit, SoftLimit, Curious, Enjoy, Favorite, NotApplicable } =
      ChecklistScaleLevelType;
    const POSITIONS = [HardLimit, SoftLimit, Curious, Enjoy, Favorite];
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const counter = (): string | undefined =>
      host().querySelector('.quick-fill__counter')?.textContent?.trim();
    const panel = (index: number): HTMLElement =>
      host().querySelectorAll<HTMLElement>('.qf-scales__panel')[index];
    const activeRole = (): number =>
      Array.from(host().querySelectorAll('.qf-scales__panel')).findIndex((element) =>
        element.classList.contains('qf-scales__panel--active'),
      );
    const press = (key: string, init: KeyboardEventInit = {}): void => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, ...init }));
    };
    const rope = (patch: Partial<ItemResponseValue>): Emitted => ({ itemId: 'item_rope', patch });
    const withRope = (answer?: ItemResponseValue): Record<string, ItemResponseValue> => ({
      ...FIRST_STEPS_ANSWERS,
      item_checkin: { primaryScale: Enjoy },
      ...(answer ? { item_rope: answer } : {}),
    });
    const SECOND_RAIL = buildGroup({
      id: 'grp_extra',
      order: 3,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [{ id: 'item_extra', type: ChecklistQuestionType.ScaleMatrix, dualRole: true }],
    });
    // Abre o passo de item_rope (índice 4) e registra os patches emitidos.
    const openRope = async (
      answer?: ItemResponseValue,
      groups: readonly GroupDefinition[] = MOCK_GROUPS,
    ): Promise<Emitted[]> => {
      await setBaseInputs({ groups, answers: withRope(answer) });
      component['currentIndex'].set(4);
      await fixture.whenStable();
      const emitted: Emitted[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));
      return emitted;
    };

    // Cenário: cada número responde o primeiro papel, no passo aberto.
    // Objetivo: patch só do primeiro papel, sem avançar.
    it.each(['1', '2', '3', '4', '5'])('should answer only the first side with %s', async (key) => {
      // Arrange
      const emitted = await openRope();

      // Act
      press(key);
      await fixture.whenStable();

      // Assert
      expect(emitted).toStrictEqual([rope({ primaryScale: POSITIONS[Number(key) - 1] })]);
      expect(component['safeIndex']()).toBe(4);
    });

    // Cenário: cada letra, minúscula e maiúscula, responde o segundo papel.
    // Objetivo: patch só do segundo papel, na posição da letra.
    it.each(['q', 'w', 'e', 'r', 't', 'Q', 'W', 'E', 'R', 'T'])(
      'should answer only the second side with %s',
      async (key) => {
        // Arrange
        const emitted = await openRope();

        // Act
        press(key);
        await fixture.whenStable();

        // Assert
        expect(emitted).toStrictEqual([
          rope({ secondaryScale: POSITIONS['QWERT'.indexOf(key.toUpperCase())] }),
        ]);
        expect(component['safeIndex']()).toBe(4);
      },
    );

    // Cenário: duas teclas em rajada, nas duas ordens, antes de answers() refletir a primeira.
    // Objetivo: os dois lados respondidos, sem sobrescrever, e avanço para a pergunta seguinte.
    it.each([
      [
        ['5', 't'],
        [{ primaryScale: Favorite }, { secondaryScale: Favorite }],
      ],
      [
        ['T', '5'],
        [{ secondaryScale: Favorite }, { primaryScale: Favorite }],
      ],
    ])('should answer both sides and advance on burst %s', async (keys, patches) => {
      // Arrange
      const emitted = await openRope(undefined, [...MOCK_GROUPS, SECOND_RAIL]);

      // Act
      keys.forEach((key) => press(key));
      await fixture.whenStable();

      // Assert
      expect(emitted).toStrictEqual(patches.map(rope));
      expect(counter()).toBe('6 / 6');
      expect(host().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
    });

    // Cenário: rajada atravessando duas perguntas, com as respostas da página ainda não atualizadas.
    // Objetivo: cada par vai para a sua pergunta e a última abre a conclusão.
    it('should route a burst across two questions and open the completion screen', async () => {
      // Arrange
      const emitted = await openRope(undefined, [...MOCK_GROUPS, SECOND_RAIL]);

      // Act
      ['1', 'q', '2', 'w'].forEach((key) => press(key));
      await fixture.whenStable();

      // Assert
      expect(emitted.map((event) => event.itemId)).toEqual([
        'item_rope',
        'item_rope',
        'item_extra',
        'item_extra',
      ]);
      expect(host().querySelector('.quick-fill--completed')).not.toBeNull();
    });

    // Cenário: "Não se aplica" vale 0.
    // Objetivo: o 0 conta como respondido em cada papel.
    it('should treat NotApplicable (0) as answered on both sides', async () => {
      // Arrange
      await openRope({ primaryScale: NotApplicable });
      const beforeSecond = component['isCurrentStepAnswered']();

      // Act
      await setBaseInputs({
        answers: withRope({ primaryScale: NotApplicable, secondaryScale: NotApplicable }),
      });
      component['currentIndex'].set(4);
      await fixture.whenStable();

      // Assert
      expect(beforeSecond).toBe(false);
      expect(component['isCurrentStepAnswered']()).toBe(true);
    });

    // Cenário: a mesma tecla de novo, em cada papel.
    // Objetivo: desmarca só aquele papel, sem avançar.
    it.each([
      ['4', { primaryScale: undefined }],
      ['w', { secondaryScale: undefined }],
    ])('should unmark that side only when %s is repeated', async (key, patch) => {
      // Arrange
      const emitted = await openRope({ primaryScale: Enjoy, secondaryScale: SoftLimit });

      // Act
      press(key);
      await fixture.whenStable();

      // Assert
      expect(emitted).toStrictEqual([rope(patch)]);
      expect(component['safeIndex']()).toBe(4);
    });

    // Cenário: "=" sem resposta e com um ou dois lados respondidos.
    // Objetivo: sem resposta não faz nada; senão copia (vale a do primeiro, inclusive 0) e avança.
    it.each<[string, ItemResponseValue | undefined, ChecklistScaleLevelType | undefined]>([
      ['no answer', undefined, undefined],
      ['the first side', { primaryScale: NotApplicable }, NotApplicable],
      ['the second side', { secondaryScale: Curious }, Curious],
      ['both sides', { primaryScale: Enjoy, secondaryScale: SoftLimit }, Enjoy],
      ['both sides equal', { primaryScale: Enjoy, secondaryScale: Enjoy }, Enjoy],
    ])('should apply the same answer with %s', async (_label, answer, value) => {
      // Arrange
      const emitted = await openRope(answer, [...MOCK_GROUPS, SECOND_RAIL]);
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(true));

      // Act
      press('=');
      await fixture.whenStable();

      // Assert
      const nothingToConfirm =
        value === undefined || answer?.primaryScale === answer?.secondaryScale;
      expect(confirmSpy).toHaveBeenCalledTimes(nothingToConfirm ? 0 : 1);
      expect(emitted).toStrictEqual(
        value === undefined ? [] : [rope({ primaryScale: value, secondaryScale: value })],
      );
      expect(component['safeIndex']()).toBe(value === undefined ? 4 : 5);
    });

    // Cenário: tecla mantida, atalhos com modificador e digitação em campo de texto.
    // Objetivo: nada é respondido.
    it('should ignore repeated keys, modifiers and text fields', async () => {
      // Arrange
      const emitted = await openRope({ primaryScale: Enjoy });
      const input = document.createElement('input');
      document.body.appendChild(input);

      // Act
      ['4', 'q', '=', '0'].forEach((key) => press(key, { repeat: true }));
      press('q', { ctrlKey: true });
      press('q', { altKey: true });
      press('q', { metaKey: true });
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
      await fixture.whenStable();
      input.remove();

      // Assert
      expect(emitted).toEqual([]);
    });

    // Cenário: letra e "=" numa pergunta de papel único, de escolha e de texto.
    // Objetivo: sem efeito.
    it.each([0, 1, 2, 3])('should ignore letters and "=" on step %i', async (index) => {
      // Arrange
      await setBaseInputs({ answers: { item_checkin: { primaryScale: Enjoy } } });
      component['currentIndex'].set(index);
      await fixture.whenStable();
      const emitted: unknown[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      ['q', 't', '='].forEach((key) => press(key));
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([]);
      expect(component['safeIndex']()).toBe(index);
    });

    // Cenário: "Próximo" com um lado só respondido.
    // Objetivo: fica bloqueado e o aviso e o anúncio dizem qual lado falta.
    it.each([
      [{ primaryScale: Enjoy }, 'Receiving'],
      [{ secondaryScale: Enjoy }, 'Giving'],
    ])('should block next and name the missing side for %o', async (answer, missing) => {
      // Arrange
      await openRope(answer, [...MOCK_GROUPS, SECOND_RAIL]);

      // Act
      host().querySelector<HTMLButtonElement>('.quick-fill__next-btn')?.click();
      await fixture.whenStable();

      // Assert
      expect(component['safeIndex']()).toBe(4);
      expect(host().querySelector('.quick-fill__validation-alert')?.textContent?.trim()).toBe(
        `Falta responder: ${missing}.`,
      );
      expect(host().querySelector('.sr-only[aria-live="polite"]')?.textContent?.trim()).toBe(
        `Falta responder: ${missing}.`,
      );
    });

    // Cenário: retomada com um lado só numa pergunta de dois papéis, sem o checklist completo.
    // Objetivo: abrir nessa pergunta, com o lado que falta em destaque.
    it('should resume on a question with a single side answered', async () => {
      // Arrange
      await setBaseInputs({ visible: false });
      fixture.componentRef.setInput('isComplete', false);

      // Act
      await setBaseInputs({ visible: true, answers: withRope({ primaryScale: Enjoy }) });

      // Assert
      expect(counter()).toBe('5 / 5');
      expect(activeRole()).toBe(1);
    });

    // Cenário: toque no outro lado, depois uma resposta.
    // Objetivo: o destaque segue o toque e volta ao primeiro lado sem resposta.
    it('should move the highlight on touch and back to the missing side after answering', async () => {
      // Arrange
      await openRope(undefined, [...MOCK_GROUPS, SECOND_RAIL]);
      const initial = activeRole();

      // Act
      panel(1).querySelector<HTMLElement>('.qf-scales__head')?.click();
      await fixture.whenStable();
      const touched = activeRole();
      panel(1).querySelectorAll<HTMLButtonElement>('.qf-scales__scale')[0].click();
      await fixture.whenStable();

      // Assert
      expect([initial, touched, activeRole()]).toEqual([0, 1, 0]);
    });

    // Cenário: clique na escala já marcada.
    // Objetivo: não desmarca.
    it('should keep the marked scale on click', async () => {
      // Arrange
      const emitted = await openRope({ primaryScale: HardLimit });

      // Act
      panel(0).querySelectorAll<HTMLButtonElement>('.qf-scales__scale')[0].click();
      await fixture.whenStable();

      // Assert
      expect(emitted).toStrictEqual([rope({ primaryScale: HardLimit })]);
    });

    // Cenário: botões "Usar a mesma resposta nos dois" e "Limpar" confirmados.
    // Objetivo: um único patch com os dois papéis após confirmação.
    it('should emit both sides from the same and clear buttons', async () => {
      // Arrange
      const emitted = await openRope({ secondaryScale: Curious });
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(true));

      // Act
      host().querySelector<HTMLButtonElement>('.qf-scales__action--clear')?.click();
      await setBaseInputs({ answers: withRope({ secondaryScale: Curious }) });
      host().querySelector<HTMLButtonElement>('.qf-scales__action--same')?.click();

      // Assert
      expect(confirmSpy).toHaveBeenCalledTimes(2);
      expect(emitted).toStrictEqual([
        rope({ primaryScale: undefined, secondaryScale: undefined }),
        rope({ primaryScale: Curious, secondaryScale: Curious }),
      ]);
    });

    // Cenário: usuário cancela a confirmação do botão "Limpar".
    // Objetivo: não apagar a resposta atual.
    it('should keep the answer intact when clear confirmation is cancelled', async () => {
      // Arrange
      const emitted = await openRope({ primaryScale: Enjoy, secondaryScale: Curious });
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(false));

      // Act
      host().querySelector<HTMLButtonElement>('.qf-scales__action--clear')?.click();
      await fixture.whenStable();

      // Assert
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Limpar esta resposta?',
          danger: true,
        }),
      );
      expect(emitted).toStrictEqual([]);
    });

    // Cenário: usuário clica em "Limpar" em uma pergunta ainda sem resposta.
    // Objetivo: não exibir alerta de confirmação desnecessário.
    it('should not prompt for confirmation when clearing an empty step', async () => {
      // Arrange
      const emitted = await openRope(undefined);
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(true));

      // Act
      host().querySelector<HTMLButtonElement>('.qf-scales__action--clear')?.click();
      await fixture.whenStable();

      // Assert
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(emitted).toStrictEqual([]);
    });

    // Cenário: usuário cancela a confirmação de "Usar a mesma resposta nos dois".
    // Objetivo: não sobrescrever os dois papéis nem avançar de pergunta.
    it('should keep both sides unchanged when same-answer confirmation is cancelled', async () => {
      // Arrange
      const emitted = await openRope({ primaryScale: Enjoy, secondaryScale: SoftLimit }, [
        ...MOCK_GROUPS,
        SECOND_RAIL,
      ]);
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(false));

      // Act
      host().querySelector<HTMLButtonElement>('.qf-scales__action--same')?.click();
      await fixture.whenStable();

      // Assert
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Usar a mesma resposta nos dois?',
          message: expect.stringContaining('Enjoy'),
        }),
      );
      expect(emitted).toStrictEqual([]);
      expect(component['safeIndex']()).toBe(4);
    });

    // Cenário: usuário confirma "Usar a mesma resposta nos dois" em pergunta com dois papéis.
    // Objetivo: exibir os nomes dos dois papéis na confirmação e aplicar o valor nos dois lados.
    it('should mention both role names in same-answer confirmation and apply when confirmed', async () => {
      // Arrange
      const emitted = await openRope({ primaryScale: Enjoy, secondaryScale: SoftLimit }, [
        ...MOCK_GROUPS,
        SECOND_RAIL,
      ]);
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(true));

      // Act
      host().querySelector<HTMLButtonElement>('.qf-scales__action--same')?.click();
      await fixture.whenStable();

      // Assert
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Giving'),
        }),
      );
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Receiving'),
        }),
      );
      expect(emitted).toStrictEqual([rope({ primaryScale: Enjoy, secondaryScale: Enjoy })]);
    });

    describe('with the same answer option disabled', () => {
      beforeEach(async () => {
        fixture.destroy();
        TestBed.resetTestingModule();
        sameAnswerEnabled = false;
        await createWizard();
      });

      // Cenário: pergunta de dois papéis com a opção desligada.
      // Objetivo: sem o botão, "Limpar" presente e dica sem o `=`.
      it('should hide the same answer button and omit = from the hint', async () => {
        // Arrange / Act
        await openRope({ primaryScale: Enjoy });

        // Assert
        const hint = host().querySelector('.quick-fill__hint')?.textContent;
        expect(host().querySelector('.qf-scales__action--same')).toBeNull();
        expect(host().querySelector('.qf-scales__action--clear')).not.toBeNull();
        expect(hint).toContain('Q W E R T Y');
        expect(hint).not.toContain('=');
      });

      // Cenário: tecla `=`, simples e mantida pressionada, com um lado respondido.
      // Objetivo: nada muda, sem diálogo e sem preventDefault.
      it.each([false, true])('should ignore the = shortcut (repeat %s)', async (repeat) => {
        // Arrange
        const emitted = await openRope({ primaryScale: Enjoy });
        const confirmSpy = jest.spyOn(TestBed.inject(UiFeedbackHostService), 'confirm');
        const event = new KeyboardEvent('keydown', { key: '=', repeat, cancelable: true });

        // Act
        window.dispatchEvent(event);
        await fixture.whenStable();

        // Assert
        expect(event.defaultPrevented).toBe(false);
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(emitted).toStrictEqual([]);
        expect(component['safeIndex']()).toBe(4);
      });
    });

    // Cenário: só um lado respondido; o outro está vazio.
    // Objetivo: confirmar sem falar em substituição.
    it.each<[string, ItemResponseValue, boolean]>([
      ['the other side is empty', { primaryScale: Enjoy }, false],
      ['the sides differ', { primaryScale: Enjoy, secondaryScale: SoftLimit }, true],
    ])('should mention replacement only when %s', async (_label, answer, replaces) => {
      // Arrange
      await openRope(answer);
      const confirmSpy = jest
        .spyOn(TestBed.inject(UiFeedbackHostService), 'confirm')
        .mockReturnValue(of(false));

      // Act
      press('=');
      await fixture.whenStable();

      // Assert
      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(confirmSpy.mock.calls[0][0].message.includes('substituindo')).toBe(replaces);
    });

    // Cenário: confirmação real aberta por clique ou atalho e cancelada, com outra tecla no meio.
    // Objetivo: uma só janela, nada muda, a pergunta continua e o foco volta ao botão de origem.
    it.each([
      ['the same button', '.qf-scales__action--same', null],
      ['the = shortcut', '.qf-scales__action--same', '='],
      ['the clear button', '.qf-scales__action--clear', null],
      ['the 0 shortcut', '.qf-scales__action--clear', '0'],
    ])('should change nothing and restore focus after cancelling %s', async (_n, selector, key) => {
      // Arrange
      const emitted = await openRope({ primaryScale: Enjoy, secondaryScale: SoftLimit });
      const dialog = TestBed.inject(MatDialog);
      const origin = host().querySelector<HTMLButtonElement>(selector) as HTMLButtonElement;
      origin.focus();

      // Act
      if (key === null) {
        origin.click();
      } else {
        press(key);
      }
      press('1');
      await fixture.whenStable();
      const opened = dialog.openDialogs.length;
      const closed = firstValueFrom(dialog.openDialogs[0].afterClosed());
      document.querySelector<HTMLButtonElement>('.confirm-dialog__reject-btn')?.click();
      await closed;

      // Assert
      expect(opened).toBe(1);
      expect(emitted).toStrictEqual([]);
      expect(component['safeIndex']()).toBe(4);
      expect(document.activeElement).toBe(origin);
    });

    // Cenário: ícones das opções no Preenchimento Rápido.
    // Objetivo: tooltip e title com o nome da opção.
    it('should give every scale option a tooltip with its name', async () => {
      // Arrange
      await openRope();

      // Act
      const options = fixture.debugElement.queryAll(By.css('.qf-scales__scale'));

      // Assert
      expect(options.length).toBeGreaterThan(0);
      for (const option of options) {
        expect(option.injector.get(MatTooltip).message).toBe(option.nativeElement.title);
      }
    });

    // Cenário: leitura em voz alta com um lado respondido.
    // Objetivo: a pergunta uma vez e, para cada papel, o nome e a resposta.
    it('should read the question once and each side with its answer', async () => {
      // Arrange
      await openRope({ primaryScale: Enjoy });
      const spoken: string[] = [];
      component.readAloud.subscribe((text) => spoken.push(text));

      // Act
      host().querySelector<HTMLButtonElement>('.quick-fill__speak-btn')?.click();

      // Assert
      expect(spoken).toEqual(['Bondage. Rope Bondage. Giving: Enjoy. Receiving: Falta responder']);
    });

    // Cenário: dica de atalhos da pergunta de dois papéis.
    // Objetivo: citar os dois papéis e as duas fileiras.
    it('should describe both key rows in the hint', async () => {
      // Arrange / Act
      await openRope();

      // Assert
      const hint = host().querySelector('.quick-fill__hint')?.textContent;
      expect(hint).toContain('1–6 respondem "Giving"');
      expect(hint).toContain('Q W E R T Y respondem "Receiving"');
    });
  });

  // Cenário: tamanho do catálogo entregue ao assistente.
  // Objetivo: um passo por pergunta, em cada edição.
  it.each([
    ['Minimal', minimalCatalog, MINIMAL_QUESTION_COUNT],
    ['Complete', completeCatalog, COMPLETE_QUESTION_COUNT],
  ])('should build one step per question of the %s catalog', (_edition, catalog, total) => {
    // Arrange
    const groups = catalog.groups as unknown as readonly GroupDefinition[];

    // Act
    const steps = buildQuickFillSteps(groups, MOCK_TEXTS, 'Your answer');

    // Assert
    expect(steps).toHaveLength(total);
    expect(new Set(steps.map((step) => step.key)).size).toBe(total);
  });

  describe('held activation keys and external overlays', () => {
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const holdKey = (element: Element, key: string): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', {
        key,
        repeat: true,
        bubbles: true,
        cancelable: true,
      });
      element.dispatchEvent(event);
      return event;
    };

    // Cenário: Enter ou Espaço mantido numa opção, numa recusa ou no "Limpar" da escolha única.
    // Objetivo: a repetição é cancelada e não responde a pergunta seguinte.
    it.each(['Enter', ' '])(
      'should cancel a repeated %j on single choice options, opt-outs and clear',
      (key) => {
        // Arrange
        const targets = [
          ...host().querySelectorAll('[role="radio"]'),
          host().querySelector('.quick-fill__clear-btn')!,
        ];

        // Act
        const events = targets.map((target) => holdKey(target, key));

        // Assert
        expect(host().querySelectorAll('.quick-fill__opt-out [role="radio"]')).toHaveLength(2);
        expect(events.every((event) => event.defaultPrevented)).toBe(true);
      },
    );

    // Cenário: botão "Limpar" padrão.
    // Objetivo: o texto vem dos rótulos padrão e o atalho é decorativo.
    it('should hide the clear shortcut from assistive technology', () => {
      // Arrange / Act
      const button = host().querySelector('.quick-fill__clear-btn')!;

      // Assert
      expect(button.textContent).toContain('Limpar');
      expect(button.querySelector('.quick-fill__shortcut')?.getAttribute('aria-hidden')).toBe(
        'true',
      );
    });

    // Cenário: tecla vinda de menu, lista ou diálogo aberto fora do assistente.
    // Objetivo: não responder, navegar nem fechar.
    it.each(['menu', 'listbox', 'dialog', 'alertdialog'])(
      'should ignore shortcuts coming from an external %s',
      async (role) => {
        // Arrange
        const overlay = document.createElement('div');
        overlay.setAttribute('role', role);
        const button = overlay.appendChild(document.createElement('button'));
        document.body.appendChild(overlay);
        const emitted = jest.fn();
        const closed = jest.fn();
        component.answerChange.subscribe(emitted);
        component.visibleChange.subscribe(closed);

        // Act
        ['1', '0', 'ArrowDown', 'Escape'].forEach((key) =>
          button.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })),
        );
        await fixture.whenStable();
        overlay.remove();

        // Assert
        expect(emitted).not.toHaveBeenCalled();
        expect(closed).not.toHaveBeenCalled();
        expect(component['safeIndex']()).toBe(0);
      },
    );

    // Cenário: menu do cabeçalho aberto, com o foco ainda no botão que o abriu.
    // Objetivo: os atalhos não valem.
    it('should ignore shortcuts from the trigger of an open menu', () => {
      // Arrange
      const trigger = document.createElement('button');
      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-expanded', 'true');
      document.body.appendChild(trigger);
      const emitted = jest.fn();
      component.answerChange.subscribe(emitted);

      // Act
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
      trigger.remove();

      // Assert
      expect(emitted).not.toHaveBeenCalled();
    });

    // Cenário: o foco se perdeu (tecla no `body`) com o gatilho aberto, fechado ou aberto mas escondido pelo layout.
    // Objetivo: só o painel aberto e visível impede os atalhos.
    it.each([
      ['true', true, 0],
      ['false', true, 1],
      ['true', false, 1],
    ])(
      'should handle a key on the body with a trigger expanded=%s visible=%s',
      (expanded, visible, calls) => {
        // Arrange
        const trigger = document.createElement('button');
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-expanded', expanded);
        trigger.checkVisibility = () => visible;
        document.body.appendChild(trigger);
        const emitted = jest.fn();
        component.answerChange.subscribe(emitted);

        // Act
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
        trigger.remove();

        // Assert
        expect(emitted).toHaveBeenCalledTimes(calls);
      },
    );

    // Cenário: tecla vinda do próprio diálogo do assistente.
    // Objetivo: o atalho continua valendo.
    it('should keep the shortcuts inside its own dialog', () => {
      // Arrange
      const emitted = jest.fn();
      component.answerChange.subscribe(emitted);

      // Act
      host()
        .querySelector('[role="dialog"] .quick-fill__speak-btn')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));

      // Assert
      expect(emitted).toHaveBeenCalledTimes(1);
    });
  });

  describe('blocked next button on touch only devices', () => {
    // Cenário: aparelho sem cursor, com o avanço bloqueado.
    // Objetivo: sem tooltip sobre as opções, mas com nome e descrição acessíveis.
    it('should replace the tooltip with an accessible description', async () => {
      // Arrange
      jest.spyOn(BreakpointObserver.prototype, 'isMatched').mockReturnValue(true);
      jest
        .spyOn(BreakpointObserver.prototype, 'observe')
        .mockReturnValue(of({ matches: true, breakpoints: {} }));
      fixture.destroy();
      fixture = TestBed.createComponent(QuickFillWizardModalComponent);
      component = fixture.componentInstance;
      await setBaseInputs();
      const hostEl = fixture.nativeElement as HTMLElement;
      const next = hostEl.querySelector<HTMLButtonElement>('.quick-fill__next-btn')!;

      // Act
      next.focus();
      next.dispatchEvent(new MouseEvent('mouseenter'));
      await fixture.whenStable();

      // Assert
      expect(document.querySelector('mat-tooltip-component')).toBeNull();
      expect(next.textContent?.trim()).toBe('Próximo');
      const description = hostEl.querySelector(`#${next.getAttribute('aria-describedby')}`);
      expect(description?.textContent?.trim()).toBe('Responda esta pergunta para continuar.');
      jest.restoreAllMocks();
    });
  });

  // Cenário: botão de um menu fechado com o foco, depois de o menu ser usado.
  // Objetivo: os atalhos continuam valendo.
  it('should keep the shortcuts on the trigger of a closed menu', () => {
    // Arrange
    const trigger = document.createElement('button');
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    document.body.appendChild(trigger);
    const emitted = jest.fn();
    component.answerChange.subscribe(emitted);

    // Act
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    trigger.remove();

    // Assert
    expect(emitted).toHaveBeenCalledTimes(1);
  });

  // Cenário: Enter ou Espaço nas opções e recusas de múltipla escolha, mantidos e depois acionados uma vez.
  // Objetivo: a repetição é cancelada e o primeiro acionamento continua marcando.
  it.each(['Enter', ' '])(
    'should cancel only a repeated %j on multiple choice options and opt-outs',
    async (key) => {
      // Arrange
      await setBaseInputs({ answers: { item_safeword: { selectedOption: 'opt_a' } } });
      const boxes = [
        ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
          '[role="checkbox"]',
        ),
      ];
      const emitted = jest.fn();
      component.answerChange.subscribe(emitted);
      const press = (element: Element, repeat: boolean): boolean => {
        const event = new KeyboardEvent('keydown', {
          key,
          repeat,
          bubbles: true,
          cancelable: true,
        });
        element.dispatchEvent(event);
        return event.defaultPrevented;
      };

      // Act
      const repeated = boxes.map((box) => press(box, true));
      const first = boxes.map((box) => press(box, false));
      boxes[0].click();

      // Assert
      expect(boxes.length).toBeGreaterThan(3);
      expect(repeated.every(Boolean)).toBe(true);
      expect(first.some(Boolean)).toBe(false);
      expect(emitted).toHaveBeenCalledTimes(1);
    },
  );

  describe('focus and question visibility', () => {
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const card = (): HTMLElement => host().querySelector<HTMLElement>('.quick-fill__current')!;
    const press = async (key: string): Promise<void> => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
    };
    let scroll: jest.Mock;
    let banner: HTMLElement;
    let cardTop: number;
    let titleBottom: number;

    beforeEach(async () => {
      scroll = jest.fn();
      cardTop = -40;
      titleBottom = 0;
      HTMLElement.prototype.scrollIntoView = scroll;
      banner = document.createElement('div');
      banner.setAttribute('role', 'banner');
      document.body.appendChild(banner);
      jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        return { top: cardTop, bottom: this === banner ? 60 : titleBottom } as DOMRect;
      });
      fixture.componentRef.setInput('inline', true);
      await fixture.whenStable();
    });

    afterEach(() => {
      banner.remove();
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    });

    // Cenário: abertura com o cartão fora da área visível.
    // Objetivo: não rolar.
    it('should not scroll on opening', () => {
      // Arrange / Act / Assert
      expect(scroll).not.toHaveBeenCalled();
    });

    // Cenário: troca de pergunta com o cartão acima da tela ou atrás do cabeçalho.
    // Objetivo: rolar até o topo do cartão.
    it.each([-40, 59])('should reveal the card when its top is at %i', async (top) => {
      // Arrange
      cardTop = top;

      // Act
      await press('1');
      await setBaseInputs({ answers: { item_safeword: { selectedOption: 'opt_a' } } });

      // Assert
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    });

    // Cenário: troca de pergunta com o topo do cartão já visível.
    // Objetivo: não rolar.
    it('should not scroll when the card is already visible', async () => {
      // Arrange
      cardTop = 60;

      // Act
      await press('1');

      // Assert
      expect(card().textContent).toContain('Aftercare');
      expect(scroll).not.toHaveBeenCalled();
    });

    // Cenário: marcar e desmarcar um lado, na mesma pergunta.
    // Objetivo: não rolar.
    it('should not scroll while the question stays the same', async () => {
      // Arrange
      await setBaseInputs({
        answers: { ...FIRST_STEPS_ANSWERS, item_checkin: { primaryScale: 1 } },
      });
      scroll.mockClear();
      await press('ArrowUp');
      scroll.mockClear();

      // Act
      await press('0');

      // Assert
      expect(scroll).not.toHaveBeenCalled();
    });

    // Cenário: respostas chegam depois da abertura e mudam o passo retomado, sem interação.
    // Objetivo: conta como abertura e não rola.
    it('should not scroll when the resumed step changes without interaction', async () => {
      // Arrange / Act
      await setBaseInputs({ answers: FIRST_STEPS_ANSWERS });

      // Assert
      expect(scroll).not.toHaveBeenCalled();
    });

    // Cenário: assistente em diálogo, que tem rolagem própria.
    // Objetivo: não rolar a página.
    it('should not scroll the page in dialog mode', async () => {
      // Arrange
      fixture.componentRef.setInput('inline', false);
      await fixture.whenStable();

      // Act
      await press('1');

      // Assert
      expect(scroll).not.toHaveBeenCalled();
    });

    // Cenário: foco pedido depois de escolher o modo com o ponteiro.
    // Objetivo: o cartão da pergunta, focável e nomeado, recebe o foco; já visível, a página não rola.
    it('should focus the current question', () => {
      // Arrange
      cardTop = 60;
      const focus = jest.spyOn(card(), 'focus');

      // Act
      component.focusQuestion();

      // Assert
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(document.activeElement).toBe(card());
      expect(card().getAttribute('tabindex')).toBe('-1');
      expect(card().getAttribute('aria-label')).toBe('Safeword');
      expect(scroll).not.toHaveBeenCalled();
    });

    // Cenário: a pessoa já tinha rolado a página quando escolheu o modo com o ponteiro.
    // Objetivo: mostrar o topo da pergunta escondida.
    it('should reveal the hidden question when focusing it', () => {
      // Arrange
      cardTop = -40;

      // Act
      component.focusQuestion();

      // Assert
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    });

    // Cenário: no celular, o seletor de modo aberto empurra a pergunta para baixo da tela.
    // Objetivo: mostrar a pergunta escolhida com o toque.
    it('should reveal the question below the screen when focusing it', () => {
      // Arrange
      cardTop = window.innerHeight;
      titleBottom = window.innerHeight + 40;

      // Act
      component.focusQuestion();

      // Assert
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    });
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
    const SCALE_GROUPS: readonly GroupDefinition[] = [
      buildGroup({
        id: 'grp_bondage',
        order: 1,
        defaultDualRole: true,
        rolePairId: ChecklistRolePairType.GivingReceiving,
        items: [
          { id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix, dualRole: true },
          { id: 'item_cuffs', type: ChecklistQuestionType.ScaleMatrix, dualRole: false },
        ],
      }),
    ];

    const renderSimplified = async (
      answers: Readonly<Record<string, ItemResponseValue>> = {},
    ): Promise<void> => {
      fixture.componentRef.setInput('groups', SCALE_GROUPS);
      fixture.componentRef.setInput('scales', SIMPLIFIED_SCALES);
      fixture.componentRef.setInput('versionType', ChecklistVersionType.Simplified);
      fixture.componentRef.setInput('answers', answers);
      fixture.componentRef.setInput('texts', {
        ...MOCK_TEXTS,
        scales: {
          hard_limit: 'No',
          curious: 'Maybe',
          enjoy: 'Yes',
          not_applicable: 'Not applicable',
        },
      });
      await fixture.whenStable();
    };

    const counter = (): string =>
      (fixture.nativeElement as HTMLElement)
        .querySelector('.quick-fill__counter')
        ?.textContent?.trim() ?? '';

    // Cenário: primeira pergunta de dois papéis na Simplificada.
    // Objetivo: três botões por papel, botão Pular ao lado do Próximo e dica de atalho própria.
    it('should render three buttons per role, the skip button and the simplified hint', async () => {
      // Arrange / Act
      await renderSimplified();
      const hostEl = fixture.nativeElement as HTMLElement;

      // Assert
      expect(
        hostEl.querySelectorAll('.qf-scales__panel')[0].querySelectorAll('.qf-scales__scale'),
      ).toHaveLength(3);
      expect(
        hostEl.querySelector('.quick-fill__nav-end app-skip-question-link + .quick-fill__next-btn'),
      ).not.toBeNull();
      expect(hostEl.querySelector('.qf-scales__options--trio')).not.toBeNull();
      expect(hostEl.textContent).toContain('S pula e avança');
    });

    // Cenário: Pular na pergunta atual.
    // Objetivo: grava 0 nos dois papéis e avança como o Próximo.
    it('should skip both roles and advance', async () => {
      // Arrange
      await renderSimplified();
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('app-skip-question-link button')!
        .click();
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([
        {
          itemId: 'item_rope',
          patch: {
            primaryScale: ChecklistScaleLevelType.NotApplicable,
            secondaryScale: ChecklistScaleLevelType.NotApplicable,
          },
        },
      ]);
      expect(counter()).toBe('2 / 2');
    });

    // Cenário: segundo clique em Pular.
    // Objetivo: limpa os dois papéis e permanece na pergunta.
    it('should clear both roles on the second skip click', async () => {
      // Arrange
      await renderSimplified();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      await renderSimplified({
        item_rope: {
          primaryScale: ChecklistScaleLevelType.NotApplicable,
          secondaryScale: ChecklistScaleLevelType.NotApplicable,
        },
      });
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('app-skip-question-link button')!
        .click();
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([
        { itemId: 'item_rope', patch: { primaryScale: undefined, secondaryScale: undefined } },
      ]);
      expect(counter()).toBe('1 / 2');
    });

    // Cenário: pergunta de um papel.
    // Objetivo: Pular grava 0 nesse papel.
    it('should skip a single-role quick fill question with 0', async () => {
      // Arrange
      await renderSimplified();
      component['currentIndex'].set(1);
      await fixture.whenStable();
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('app-skip-question-link button')!
        .click();
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([
        { itemId: 'item_cuffs', patch: { primaryScale: ChecklistScaleLevelType.NotApplicable } },
      ]);
    });

    // Cenário: pergunta pulada; tecla 1 responde Não no primeiro papel.
    // Objetivo: o outro papel continua 0 e, com os dois respondidos, o índice avança.
    it('should keep the other role at 0 and advance after answering a skipped question', async () => {
      // Arrange
      await renderSimplified();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      await renderSimplified({
        item_rope: {
          primaryScale: ChecklistScaleLevelType.NotApplicable,
          secondaryScale: ChecklistScaleLevelType.NotApplicable,
        },
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(
        Array.from(hostEl.querySelectorAll('.qf-scales__scale')).every(
          (button) => button.getAttribute('aria-pressed') === 'false',
        ),
      ).toBe(true);
      expect(
        Array.from(hostEl.querySelectorAll('.qf-scales__answer')).map((node) =>
          node.textContent?.trim(),
        ),
      ).toEqual(['Not applicable', 'Not applicable']);
      expect(
        Array.from(hostEl.querySelectorAll('.qf-scales__not-applicable')).map((node) =>
          node.textContent?.trim(),
        ),
      ).toEqual(['Not applicable', 'Not applicable']);
      const skip = hostEl.querySelector<HTMLButtonElement>('app-skip-question-link button')!;
      expect(skip.getAttribute('aria-label')).toContain('Rope Bondage');
      expect(skip.getAttribute('title')).toContain('Rope Bondage');
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
      await fixture.whenStable();
      fixture.componentRef.setInput('answers', {
        item_rope: {
          primaryScale: ChecklistScaleLevelType.HardLimit,
          secondaryScale: ChecklistScaleLevelType.NotApplicable,
        },
      });
      await fixture.whenStable();

      // Assert
      expect(emitted[0]).toEqual({
        itemId: 'item_rope',
        patch: { primaryScale: ChecklistScaleLevelType.HardLimit },
      });
      expect(counter()).toBe('2 / 2');
    });

    // Cenário: atalhos 1–3, 4–6, R/T/Y e S.
    // Objetivo: 1 é Não; 4 e R não fazem nada; S pula e avança; S repetido é ignorado.
    it('should map 1-3 to No Maybe Yes and ignore 4-6, R T Y', async () => {
      // Arrange
      await renderSimplified();
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', repeat: true }));
      await fixture.whenStable();

      // Assert
      expect(emitted).toEqual([
        { itemId: 'item_rope', patch: { primaryScale: ChecklistScaleLevelType.HardLimit } },
        {
          itemId: 'item_rope',
          patch: {
            primaryScale: ChecklistScaleLevelType.NotApplicable,
            secondaryScale: ChecklistScaleLevelType.NotApplicable,
          },
        },
      ]);
      expect(counter()).toBe('2 / 2');
    });

    // Cenário: Mínima com os cinco níveis do mock.
    // Objetivo: sem o link Pular e S não pula.
    it('should hide skip and ignore S outside the Simplified edition', async () => {
      // Arrange
      await setBaseInputs({ groups: SCALE_GROUPS });
      const hostEl = fixture.nativeElement as HTMLElement;
      const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
      component.answerChange.subscribe((event) => emitted.push(event));

      // Act
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }));
      await fixture.whenStable();

      // Assert
      expect(hostEl.querySelector('app-skip-question-link')).toBeNull();
      expect(hostEl.querySelectorAll('.qf-scales__scale').length).toBeGreaterThan(3);
      expect(hostEl.querySelector('.qf-scales__options--trio')).toBeNull();
      expect(emitted).toEqual([]);
    });

    // Cenário: Pular na última pergunta, com as demais respondidas.
    // Objetivo: segue o mesmo caminho do Próximo e abre a conclusão.
    it('should open the completion screen when skipping the last pending question', async () => {
      // Arrange
      await renderSimplified();
      component['currentIndex'].set(1);
      fixture.componentRef.setInput('answers', {
        item_rope: {
          primaryScale: ChecklistScaleLevelType.Enjoy,
          secondaryScale: ChecklistScaleLevelType.Enjoy,
        },
      });
      await fixture.whenStable();

      // Act
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }));
      await fixture.whenStable();

      // Assert
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('.quick-fill--completed'),
      ).not.toBeNull();
    });
  });
});
