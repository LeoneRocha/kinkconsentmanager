import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  GroupDefinition,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { QuickFillWizardModalComponent } from './quick-fill-wizard-modal.component';
import { FakeIntersectionObserver } from '../../../../core/testing/fake-intersection-observer';
import { buildGroup } from '../../../../core/testing/checklist-schema.fixtures';
import {
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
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

describe('QuickFillWizardModalComponent', () => {
  let fixture: ComponentFixture<QuickFillWizardModalComponent>;
  let component: QuickFillWizardModalComponent;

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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuickFillWizardModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(QuickFillWizardModalComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  });

  afterEach(() => {
    fixture.destroy();
  });

  // Cenário: Renderização minimalista incluindo escolhas únicas, múltiplas, texto restrito e escalas sem listas de contexto.
  // Objetivo: Garantir que apenas o item atual seja exibido e todos os tipos de pergunta componham a fila de passos.
  it('should render only the current step cleanly without prev/next context lists and include all question types', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const counter = hostEl.querySelector('.quick-fill__counter');

    // item_safeword (1) + item_aftercare (1) + item_allergies (1) + item_checkin (1) + item_rope dualRole (2) => 6 steps
    expect(counter?.textContent?.trim()).toBe('1 / 6');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe('Safeword');
    expect(hostEl.querySelector('.quick-fill__current-desc')?.textContent?.trim()).toBe(
      'Choose primary safeword.',
    );
    expect(hostEl.querySelector('.quick-fill__context--prev')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__context--next')).toBeNull();
    expect(hostEl.querySelectorAll('.quick-fill__option-btn')).toHaveLength(3);
  });

  // Cenário: Preenchimento de escolha única, múltipla escolha (com Outro) e texto restrito no Preenchimento Rápido.
  // Objetivo: Emitir answerChange corretamente para opções e manter Próximo verde quando o item atual está respondido.
  it('should support single_choice, multiple_choice with Other, and restricted_text inputs', async () => {
    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));
    const hostEl = fixture.nativeElement as HTMLElement;

    // Step 1/6: single_choice -> key '1' selects opt_a and advances to Step 2/6 (multiple_choice)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await fixture.whenStable();

    expect(emitted[0]).toEqual({
      itemId: 'item_safeword',
      patch: { selectedOption: 'opt_a', otherText: undefined },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('2 / 6');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Aftercare',
    );

    const nextBtn = hostEl.querySelector<HTMLButtonElement>('.quick-fill__next-btn')!;
    expect(nextBtn.classList.contains('quick-fill__next-btn--ready')).toBe(false);

    // Step 2/6: multiple_choice -> toggle opt_c & Other without auto-advancing
    const optionBtns = hostEl.querySelectorAll<HTMLButtonElement>('.quick-fill__option-btn');
    expect(optionBtns).toHaveLength(3);

    optionBtns[0].click();
    await setBaseInputs({
      answers: { item_aftercare: { selectedOptions: ['opt_c'] } },
    });
    expect(emitted[1]).toEqual({
      itemId: 'item_aftercare',
      patch: { selectedOptions: ['opt_c'], otherText: undefined },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('2 / 6');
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

    // Advance to Step 3/6 (restricted_text)
    nextBtn.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('3 / 6');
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

    // Advance to Step 4/6 (item_checkin scale_matrix)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('4 / 6');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Check-ins',
    );
    expect(hostEl.querySelector('.quick-fill__current-role')?.textContent?.trim()).toBe('General');

    // Step 4/6: item_checkin (single-role) -> key '4' => enjoy
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    await fixture.whenStable();

    expect(emitted[0]).toEqual({
      itemId: 'item_checkin',
      patch: { primaryScale: ChecklistScaleLevelType.Enjoy },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('5 / 6');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Rope Bondage',
    );
    expect(hostEl.querySelector('.quick-fill__current-role')?.textContent?.trim()).toBe('Giving');

    // Step 5/6: item_rope primary -> Numpad5 => favorite, advances to item_rope secondary
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '5', code: 'Numpad5' }));
    await fixture.whenStable();

    expect(emitted[1]).toEqual({
      itemId: 'item_rope',
      patch: { primaryScale: ChecklistScaleLevelType.Favorite },
    });
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');
    expect(hostEl.querySelector('.quick-fill__current-role')?.textContent?.trim()).toBe(
      'Receiving',
    );
  });

  // Cenário: item de escala respondido só com NotApplicable (valor 0), com a escala 0 disponível no catálogo.
  // Objetivo: o 0 é resposta válida: o passo conta como respondido, mostra o rótulo escolhido e marca o botão da escala.
  it('should treat NotApplicable (0) as an answered scale step and show its label', async () => {
    await setBaseInputs({
      answers: { item_checkin: { primaryScale: ChecklistScaleLevelType.NotApplicable } },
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
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('4 / 6');
    expect(hostEl.querySelector('.quick-fill__current-selected')?.textContent?.trim()).toBe(
      'Not applicable',
    );
    expect(
      hostEl.querySelectorAll('.quick-fill__scale-btn--selected[aria-pressed="true"]'),
    ).toHaveLength(1);
  });

  // Cenário: Limpeza da resposta atual com tecla 0 sem avançar o índice.
  // Objetivo: Limpar secondaryScale do passo atual preservando a posição corrente.
  it('should clear current step answer on key 0 without advancing', async () => {
    await setBaseInputs({
      answers: {
        item_rope: {
          primaryScale: ChecklistScaleLevelType.Enjoy,
          secondaryScale: ChecklistScaleLevelType.SoftLimit,
        },
      },
    });

    const emitted: { itemId: string; patch: Partial<ItemResponseValue> }[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    // Move to Step 6/6 (item_rope secondary)
    for (let i = 0; i < 5; i++) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    }
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: '0' }));
    await fixture.whenStable();

    expect(emitted).toEqual([{ itemId: 'item_rope', patch: { secondaryScale: undefined } }]);
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');
    expect(hostEl.querySelector('.quick-fill__next-btn')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__review-btn')).toBeNull();

    const finishBtn = hostEl.querySelector<HTMLButtonElement>('.quick-fill__finish-btn')!;
    expect(finishBtn).not.toBeNull();
    expect(finishBtn.classList.contains('quick-fill__finish-btn--ready')).toBe(false);

    fixture.componentRef.setInput('isComplete', true);
    await fixture.whenStable();
    expect(finishBtn.classList.contains('quick-fill__finish-btn--ready')).toBe(true);

    const reviewBtn = hostEl.querySelector<HTMLButtonElement>('.quick-fill__review-btn');
    expect(reviewBtn).not.toBeNull();
    const reviewSpy = jest.fn<void, []>();
    component.reviewChecklist.subscribe(reviewSpy);
    reviewBtn!.click();
    expect(reviewSpy).toHaveBeenCalledTimes(1);

    const finishSpy = jest.fn<void, []>();
    component.finishChecklist.subscribe(finishSpy);
    finishBtn.click();
    expect(finishSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Navegação por teclado (ArrowUp/ArrowDown) respeitando limites.
  // Objetivo: Garantir que setas avancem/retrocedam dentro de [1..N] mesmo sem lista de contexto.
  it('should navigate between steps with ArrowUp/ArrowDown within bounds', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('2 / 6');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('1 / 6');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('1 / 6');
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

  // Cenário: Retomada de preenchimento salvo com questões pendentes (incluindo segunda role em dualRole).
  // Objetivo: Posicionar o usuário diretamente na primeira questão não respondida ao carregar rascunho parcial.
  it('should resume on the first unanswered step when loaded with partial saved answers', async () => {
    await setBaseInputs({ visible: false, answers: {} });

    await setBaseInputs({
      visible: true,
      answers: {
        item_safeword: { selectedOption: 'opt_a' },
        item_aftercare: { selectedOptions: ['opt_c'] },
        item_allergies: { customText: 'None' },
        item_checkin: { primaryScale: ChecklistScaleLevelType.Enjoy },
        item_rope: { primaryScale: ChecklistScaleLevelType.Curious },
      },
    });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');
    expect(hostEl.querySelector('.quick-fill__current-item')?.textContent?.trim()).toBe(
      'Rope Bondage',
    );
    expect(hostEl.querySelector('.quick-fill__current-role')?.textContent?.trim()).toBe(
      'Receiving',
    );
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
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');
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

    // Clicar em Anterior volta da tela de conclusão para a última questão (6 / 6)
    hostEl.querySelector<HTMLButtonElement>('.quick-fill__prev-btn')?.click();
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');
    expect(hostEl.querySelector('.quick-fill__current-role')?.textContent?.trim()).toBe(
      'Receiving',
    );
    expect(completionEvents[completionEvents.length - 1]).toBe(false);

    // Selecionar resposta na última questão avança automaticamente para a tela de conclusão
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();

    // Pressionar ArrowLeft também sai da tela de conclusão de volta à última questão
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('6 / 6');

    // Avançar novamente e limpar todas as respostas sai da tela de conclusão para 1 / 6
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }));
    await fixture.whenStable();
    expect(hostEl.querySelector('.quick-fill--completed')).not.toBeNull();

    await setBaseInputs({ visible: true, answers: {} });
    expect(hostEl.querySelector('.quick-fill--completed')).toBeNull();
    expect(hostEl.querySelector('.quick-fill__counter')?.textContent?.trim()).toBe('1 / 6');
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

    // Cenário: passo atual pré-preenchido, mas o usuário pula antes do debounce.
    // Objetivo: "Pular" não marca a pergunta como revisada.
    it('should not review a step that is skipped before it is seen', async () => {
      const emitted: (readonly string[])[] = [];
      component.itemsReviewed.subscribe((ids) => emitted.push(ids));
      await setBaseInputs({ answers: { item_safeword: PREFILLED } });
      jest.useFakeTimers();
      FakeIntersectionObserver.showAll();

      jest.advanceTimersByTime(100);
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('.quick-fill__next-btn')
        ?.click();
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
});
