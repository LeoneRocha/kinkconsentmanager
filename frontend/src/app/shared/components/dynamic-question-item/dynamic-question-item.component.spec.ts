import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import {
  ItemDefinition,
  ItemResponseValue,
  optOutPatch,
  OTHER_OPTION_VALUE,
  ResolvedRolePairLabels,
  ScaleOption,
} from '../../../core/models';
import { UiFeedbackHostService } from '../../../core/services';
import { DynamicQuestionItemComponent } from './dynamic-question-item.component';
import { buildItem } from '../../../core/testing/checklist-schema.fixtures';
import { TEST_OPT_OUT_LABELS } from '../../../core/testing/opt-out-labels.fixtures';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../../../core/models/enums';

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

const MOCK_SCALE_LABELS: Readonly<Record<string, string>> = {
  hard_limit: 'Hard Limit',
  soft_limit: 'Soft Limit',
  curious: 'Curious',
  enjoy: 'Enjoy',
  favorite: 'Favorite',
};

const MOCK_OPTION_LABELS: Readonly<Record<string, string>> = {
  opt_a: 'Option A',
  opt_b: 'Option B',
  opt_c: 'Option C',
};

const DUAL_ROLE_LABELS: ResolvedRolePairLabels = {
  primary: 'Giving',
  secondary: 'Receiving',
};

const SINGLE_ROLE_LABELS: ResolvedRolePairLabels = {
  primary: 'General',
};

describe('DynamicQuestionItemComponent', () => {
  let fixture: ComponentFixture<DynamicQuestionItemComponent>;
  let component: DynamicQuestionItemComponent;

  const setBaseInputs = async (
    item: ItemDefinition,
    overrides?: {
      isDualRole?: boolean;
      roleLabels?: ResolvedRolePairLabels;
      itemLabel?: string;
      itemTooltip?: string;
      answer?: ItemResponseValue;
    },
  ): Promise<void> => {
    fixture.componentRef.setInput('item', item);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('isDualRole', overrides?.isDualRole ?? false);
    fixture.componentRef.setInput('roleLabels', overrides?.roleLabels ?? SINGLE_ROLE_LABELS);
    fixture.componentRef.setInput('itemLabel', overrides?.itemLabel ?? 'Question Label');
    fixture.componentRef.setInput('itemTooltip', overrides?.itemTooltip ?? '');
    fixture.componentRef.setInput('scaleLabels', MOCK_SCALE_LABELS);
    fixture.componentRef.setInput('optionLabels', MOCK_OPTION_LABELS);
    fixture.componentRef.setInput('otherLabel', 'Other');
    fixture.componentRef.setInput('otherPlaceholder', 'Please specify...');
    fixture.componentRef.setInput('answer', overrides?.answer);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DynamicQuestionItemComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        notificationOkAction: 'OK',
      },
    });

    fixture = TestBed.createComponent(DynamicQuestionItemComponent);
    component = fixture.componentInstance;
  });

  it('should render two scale selectors and emit primaryScale and secondaryScale independently for dual-role scale_matrix', async () => {
    await setBaseInputs(
      buildItem({ id: 'rope_bondage', type: ChecklistQuestionType.ScaleMatrix, dualRole: true }),
      {
        isDualRole: true,
        roleLabels: DUAL_ROLE_LABELS,
      },
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    const selectors = hostEl.querySelectorAll('app-scale-selector');
    expect(selectors).toHaveLength(2);

    const emitted: Partial<ItemResponseValue>[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    const primaryButtons = selectors[0].querySelectorAll<HTMLButtonElement>('button[role="radio"]');
    const secondaryButtons =
      selectors[1].querySelectorAll<HTMLButtonElement>('button[role="radio"]');

    primaryButtons[3].click();
    secondaryButtons[4].click();

    expect(emitted).toEqual([
      { primaryScale: ChecklistScaleLevelType.Enjoy },
      { secondaryScale: ChecklistScaleLevelType.Favorite },
    ]);
  });

  it('should render one scale selector and emit primaryScale for single-role scale_matrix', async () => {
    await setBaseInputs(
      buildItem({
        id: 'roleplay_public',
        type: ChecklistQuestionType.ScaleMatrix,
        dualRole: false,
      }),
      { isDualRole: false, roleLabels: SINGLE_ROLE_LABELS },
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    const selectors = hostEl.querySelectorAll('app-scale-selector');
    expect(selectors).toHaveLength(1);

    const emitSpy = jest.fn<void, [Partial<ItemResponseValue>]>();
    component.answerChange.subscribe(emitSpy);

    const buttons = selectors[0].querySelectorAll<HTMLButtonElement>('button[role="radio"]');
    buttons[2].click();

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith({ primaryScale: ChecklistScaleLevelType.Curious });
  });

  it('should render radio options and emit selectedOption for single_choice', async () => {
    await setBaseInputs(
      buildItem({
        id: 'aftercare_pref',
        type: ChecklistQuestionType.SingleChoice,
        options: ['opt_a', 'opt_b'],
      }),
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    const radios = hostEl.querySelectorAll<HTMLInputElement>(
      'mat-radio-button input[type="radio"]',
    );
    expect(radios).toHaveLength(2);

    const emitSpy = jest.fn<void, [Partial<ItemResponseValue>]>();
    component.answerChange.subscribe(emitSpy);

    radios[1].click();
    await fixture.whenStable();

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith({ selectedOption: 'opt_b' });
  });

  // Cenário: pergunta SingleChoice, cujo valor de enum é 0, selecionada no `@switch` do template.
  // Objetivo: o 0 é um tipo válido: só o ramo de rádios é renderizado, sem seletor de escala, checkbox nem textarea.
  it('should render only the radio branch for SingleChoice (value 0)', async () => {
    expect(ChecklistQuestionType.SingleChoice).toBe(0);
    await setBaseInputs(
      buildItem({
        id: 'single_zero',
        type: ChecklistQuestionType.SingleChoice,
        options: ['opt_a', 'opt_b'],
      }),
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelectorAll('mat-radio-button')).toHaveLength(2);
    expect(hostEl.querySelector('app-scale-selector')).toBeNull();
    expect(hostEl.querySelector('mat-checkbox')).toBeNull();
    expect(hostEl.querySelector('textarea')).toBeNull();
  });

  it('should toggle options and emit updated selectedOptions for multiple_choice', async () => {
    await setBaseInputs(
      buildItem({
        id: 'safeword_methods',
        type: ChecklistQuestionType.MultipleChoice,
        options: ['opt_a', 'opt_b', 'opt_c'],
      }),
      { answer: { selectedOptions: ['opt_a'] } },
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    const checkboxes = hostEl.querySelectorAll<HTMLInputElement>(
      'mat-checkbox input[type="checkbox"]',
    );
    expect(checkboxes).toHaveLength(3);

    const emitted: Partial<ItemResponseValue>[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    // Check opt_b
    checkboxes[1].click();
    await fixture.whenStable();
    expect(emitted[0]).toEqual({ selectedOptions: ['opt_a', 'opt_b'] });

    // Simulate parent updating answer, then uncheck opt_a
    fixture.componentRef.setInput('answer', { selectedOptions: ['opt_a', 'opt_b'] });
    await fixture.whenStable();

    checkboxes[0].click();
    await fixture.whenStable();
    expect(emitted[1]).toEqual({ selectedOptions: ['opt_b'] });
  });

  it('should reveal other input and emit otherText when allowOtherOption is enabled and selected', async () => {
    // 1) single_choice with allowOtherOption
    await setBaseInputs(
      buildItem({
        id: 'checkin_style',
        type: ChecklistQuestionType.SingleChoice,
        options: ['opt_a'],
        allowOtherOption: true,
      }),
      { answer: undefined },
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('input.question-item__text-input')).toBeNull();

    const emittedSingle: Partial<ItemResponseValue>[] = [];
    const sub1 = component.answerChange.subscribe((val) => emittedSingle.push(val));

    const radios = hostEl.querySelectorAll<HTMLInputElement>(
      'mat-radio-button input[type="radio"]',
    );
    expect(radios).toHaveLength(2);
    radios[1].click();
    await fixture.whenStable();

    expect(emittedSingle[0]).toEqual({ selectedOption: OTHER_OPTION_VALUE, otherText: '' });

    // Reflect answer back into input to reveal text field
    fixture.componentRef.setInput('answer', { selectedOption: OTHER_OPTION_VALUE, otherText: '' });
    await fixture.whenStable();

    const singleOtherInput = hostEl.querySelector<HTMLInputElement>(
      'input.question-item__text-input',
    );
    expect(singleOtherInput).not.toBeNull();
    singleOtherInput!.value = 'Custom protocol';
    singleOtherInput!.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(emittedSingle[1]).toEqual({
      selectedOption: OTHER_OPTION_VALUE,
      otherText: 'Custom protocol',
    });
    sub1.unsubscribe();

    // 2) multiple_choice with allowOtherOption
    await setBaseInputs(
      buildItem({
        id: 'toys_material',
        type: ChecklistQuestionType.MultipleChoice,
        options: ['opt_a'],
        allowOtherOption: true,
      }),
      { answer: { selectedOptions: ['opt_a', OTHER_OPTION_VALUE], otherText: 'Wood' } },
    );

    const emittedMulti: Partial<ItemResponseValue>[] = [];
    component.answerChange.subscribe((val) => emittedMulti.push(val));

    const multiOtherInput = hostEl.querySelector<HTMLInputElement>(
      'input.question-item__text-input',
    );
    expect(multiOtherInput).not.toBeNull();
    multiOtherInput!.value = 'Leather';
    multiOtherInput!.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(emittedMulti[0]).toEqual({
      selectedOptions: ['opt_a', OTHER_OPTION_VALUE],
      otherText: 'Leather',
    });
  });

  // Cenário: campo de texto do "outro" na visão completa.
  // Objetivo: limitar a digitação ao maxLength da pergunta (padrão 120), o mesmo limite cobrado pela API.
  it.each([
    [ChecklistQuestionType.SingleChoice, 40, '40'],
    [ChecklistQuestionType.MultipleChoice, undefined, '120'],
  ])('should limit the other text input (type %s)', async (type, maxLength, expected) => {
    // Arrange
    const item = buildItem({
      id: 'toys',
      type,
      options: ['opt_a'],
      allowOtherOption: true,
      maxLength,
    });

    // Act
    await setBaseInputs(item, {
      answer: { selectedOption: OTHER_OPTION_VALUE, selectedOptions: [OTHER_OPTION_VALUE] },
    });

    // Assert
    const input = (fixture.nativeElement as HTMLElement).querySelector(
      'input.question-item__text-input',
    );
    expect(input?.getAttribute('maxlength')).toBe(expected);
  });

  // Cenário: a pessoa digita em "Outro" na escolha única e sai do campo (o navegador dispara um `change` nativo).
  // Objetivo: o evento não pode chegar ao grupo de opções, que o trataria como escolha vazia e apagaria a resposta.
  it('should keep the other answer when the text input fires a native change', async () => {
    // Arrange
    await setBaseInputs(
      buildItem({
        id: 'checkin_style',
        type: ChecklistQuestionType.SingleChoice,
        options: ['opt_a'],
        allowOtherOption: true,
      }),
      { answer: { selectedOption: OTHER_OPTION_VALUE, otherText: 'Custom protocol' } },
    );
    const emitted: Partial<ItemResponseValue>[] = [];
    component.answerChange.subscribe((value) => emitted.push(value));
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input.question-item__text-input',
    )!;

    // Act
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();

    // Assert
    expect(emitted).toEqual([]);
  });

  it('should enforce maxLength and update live character counter for restricted_text', async () => {
    await setBaseInputs(
      buildItem({
        id: 'additional_notes',
        type: ChecklistQuestionType.RestrictedText,
        maxLength: 20,
      }),
      { answer: { customText: 'Hello' } },
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    const textarea = hostEl.querySelector<HTMLTextAreaElement>('textarea.question-item__textarea');
    const counter = hostEl.querySelector('.question-item__counter');

    expect(textarea).not.toBeNull();
    expect(textarea?.getAttribute('maxlength')).toBe('20');
    expect(counter?.textContent?.trim()).toBe('5 / 20');

    const emitted: Partial<ItemResponseValue>[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    textarea!.value = '1234567890123456789012345';
    textarea!.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(emitted[0]).toEqual({ customText: '12345678901234567890' });
  });

  it('should conditionally render tooltip info icon only when itemTooltip is non-empty', async () => {
    await setBaseInputs(buildItem({ id: 'item_no_tip', type: ChecklistQuestionType.ScaleMatrix }), {
      itemTooltip: '   ',
    });

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.fa-circle-info')).toBeNull();

    fixture.componentRef.setInput('itemTooltip', 'Helpful safety explanation');
    await fixture.whenStable();

    const icon = hostEl.querySelector('.fa-circle-info');
    expect(icon).not.toBeNull();
    const triggerBtn = hostEl.querySelector('.question-item__tooltip-btn');
    expect(triggerBtn?.getAttribute('aria-label')).toBe('Helpful safety explanation');
  });

  // Cenário: Clique no botão de leitura em voz alta do item.
  // Objetivo: Emitir o evento readAloud mantendo rótulo acessível com o nome do item.
  it('should render speak button with accessible label and emit readAloud on click', async () => {
    await setBaseInputs(buildItem({ id: 'item_tts', type: ChecklistQuestionType.ScaleMatrix }), {
      itemLabel: 'Rope Bondage',
    });

    const speakEmitSpy = jest.fn<void, []>();
    component.readAloud.subscribe(speakEmitSpy);

    const speakBtn = fixture.nativeElement.querySelector(
      '.question-item__speak-btn',
    ) as HTMLButtonElement;
    expect(speakBtn).not.toBeNull();
    expect(speakBtn.getAttribute('aria-label')).toContain('Rope Bondage');

    speakBtn.click();
    expect(speakEmitSpy).toHaveBeenCalledTimes(1);
  });

  it('should open feedback modal popup via UiFeedbackHostService with description when clicking the info button', async () => {
    await setBaseInputs(
      buildItem({ id: 'item_info_popup', type: ChecklistQuestionType.ScaleMatrix }),
      {
        itemLabel: 'Rope Bondage',
        itemTooltip: 'Helpful safety explanation',
      },
    );

    const feedbackHost = fixture.debugElement.injector.get(UiFeedbackHostService);
    const modalSpy = jest.spyOn(feedbackHost, 'modalAlert').mockReturnValue(of(true));

    const infoBtn = fixture.nativeElement.querySelector(
      '.question-item__tooltip-btn',
    ) as HTMLButtonElement;
    expect(infoBtn).not.toBeNull();
    infoBtn.click();

    expect(modalSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Rope Bondage',
        message: 'Helpful safety explanation',
        icon: 'fa-solid fa-circle-info',
      }),
    );
  });

  // Cenário: Pergunta dinâmica com opções estruturadas ({ id, value, order, label }) já ordenadas pelo catálogo.
  // Objetivo: Preservar a ordem de entrada das opções, exibir 'label' inline como fallback e emitir 'value' ao selecionar.
  it('should render structured options in input order with inline label fallback and emit option.value', async () => {
    await setBaseInputs(
      buildItem({
        id: 'dynamic_choice',
        type: ChecklistQuestionType.SingleChoice,
        options: [
          { id: 'dyn_1', value: 'score_10', order: 1, label: 'First Inline' },
          { id: 'dyn_2', value: 'score_20', order: 2, label: 'Second Inline' },
        ],
      }),
    );

    const hostEl = fixture.nativeElement as HTMLElement;
    const labels = Array.from(hostEl.querySelectorAll('.question-item__option-label')).map((el) =>
      el.textContent?.trim(),
    );
    expect(labels).toEqual(['First Inline', 'Second Inline']);

    const emitted: Partial<ItemResponseValue>[] = [];
    component.answerChange.subscribe((val) => emitted.push(val));

    const radios = hostEl.querySelectorAll<HTMLInputElement>(
      'mat-radio-button input[type="radio"]',
    );
    radios[0].click();
    await fixture.whenStable();

    expect(emitted).toEqual([{ selectedOption: 'score_10' }]);
  });

  describe('prefilled badge', () => {
    const textItem = (): ItemDefinition =>
      buildItem({
        id: 'medical_notes',
        type: ChecklistQuestionType.RestrictedText,
        maxLength: 300,
      });

    // Cenário: resposta pré-preenchida do perfil com os textos informados pelo host.
    // Objetivo: mostra a marca acessível (role note, aria-label e title) com o ícone oculto.
    it('should render an accessible badge when the answer is prefilled', async () => {
      await setBaseInputs(textItem(), {
        answer: { customText: 'x', reviewStatus: ChecklistReviewStatusType.Prefilled },
      });
      fixture.componentRef.setInput('prefilledLabel', 'Prefilled');
      fixture.componentRef.setInput('prefilledAriaLabel', 'Prefilled from your profile');
      await fixture.whenStable();

      const badge = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
        '.question-item__prefilled-badge',
      );
      expect(badge).not.toBeNull();
      expect(badge?.getAttribute('role')).toBe('note');
      expect(badge?.getAttribute('aria-label')).toBe('Prefilled from your profile');
      expect(badge?.getAttribute('title')).toBe('Prefilled from your profile');
      expect(badge?.textContent).toContain('Prefilled');
      expect(badge?.querySelector('i')?.getAttribute('aria-hidden')).toBe('true');
    });

    // Cenário: resposta revisada, sem status ou sem texto da marca.
    // Objetivo: a marca não aparece.
    it('should not render the badge for reviewed, plain or label-less answers', async () => {
      await setBaseInputs(textItem(), {
        answer: { customText: 'x', reviewStatus: ChecklistReviewStatusType.Reviewed },
      });
      fixture.componentRef.setInput('prefilledLabel', 'Prefilled');
      await fixture.whenStable();
      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelector('.question-item__prefilled-badge')).toBeNull();

      fixture.componentRef.setInput('answer', { customText: 'x' });
      await fixture.whenStable();
      expect(host.querySelector('.question-item__prefilled-badge')).toBeNull();

      fixture.componentRef.setInput('answer', {
        customText: 'x',
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });
      fixture.componentRef.setInput('prefilledLabel', '');
      await fixture.whenStable();
      expect(host.querySelector('.question-item__prefilled-badge')).toBeNull();
    });
  });

  describe('choice cards and unselect', () => {
    const single = (options: string[], allowOtherOption = false): ItemDefinition =>
      buildItem({
        id: 'q_single',
        type: ChecklistQuestionType.SingleChoice,
        options,
        allowOtherOption,
      });
    const multiple = buildItem({
      id: 'q_multi',
      type: ChecklistQuestionType.MultipleChoice,
      options: ['opt_a', 'opt_b'],
      allowOtherOption: true,
    });
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const query = (selector: string): HTMLElement | null => host().querySelector(selector);
    const radios = (): HTMLInputElement[] =>
      Array.from(host().querySelectorAll<HTMLInputElement>('input[type="radio"]'));

    // Cenário: Os três tipos de layout de escolha.
    // Objetivo: `--choice` só na escolha única, `--multiple` na múltipla e `--trio` com 3 opções sem "Outro".
    it.each<[string, ItemDefinition, boolean, boolean, boolean]>([
      ['three options', single(['opt_a', 'opt_b', 'opt_c']), true, false, true],
      ['three options plus other', single(['opt_a', 'opt_b', 'opt_c'], true), true, false, false],
      ['two options', single(['opt_a', 'opt_b']), true, false, false],
      ['multiple choice', multiple, false, true, false],
    ])('should set the layout classes for %s', async (_label, item, choice, multi, trio) => {
      // Arrange
      const definition = item;

      // Act
      await setBaseInputs(definition);

      // Assert
      expect(!!query('.question-item--choice')).toBe(choice);
      expect(!!query('.question-item--multiple')).toBe(multi);
      expect(!!query('.question-item__options--trio')).toBe(trio);
    });

    // Cenário: Resposta marcada na escolha única (inclusive "Outro") e na múltipla.
    // Objetivo: A classe de seleção acompanha a resposta e o grupo é nomeado pela pergunta.
    it('should mark the selected cards and label the groups', async () => {
      // Arrange
      await setBaseInputs(single(['opt_a', 'opt_b'], true), {
        answer: { selectedOption: OTHER_OPTION_VALUE },
      });
      const labelId = query('.question-item__label')?.id;
      const options = () => Array.from(host().querySelectorAll('.question-item__option'));

      // Assert (escolha única)
      expect(query('mat-radio-group')?.getAttribute('aria-labelledby')).toBe(labelId);
      expect(options().map((o) => o.classList.contains('question-item__option--selected'))).toEqual(
        [false, false, true],
      );

      // Act
      await setBaseInputs(multiple, { answer: { selectedOptions: ['opt_b'] } });

      // Assert (múltipla escolha)
      expect(query('.question-item')?.getAttribute('aria-labelledby')).toBe(
        query('.question-item__label')?.id,
      );
      expect(options().map((o) => o.classList.contains('question-item__option--selected'))).toEqual(
        [false, true, false],
      );
      expect(query('.question-item__option--other')).not.toBeNull();
    });

    // Cenário: Múltipla escolha lida por leitor de tela.
    // Objetivo: Um único grupo nomeado pela pergunta, para o rótulo não ser lido duas vezes.
    it('should expose a single labelled group for multiple choice', async () => {
      // Arrange
      const item = multiple;

      // Act
      await setBaseInputs(item);
      const groups = Array.from(host().querySelectorAll('[role="group"]'));

      // Assert
      expect(groups).toHaveLength(1);
      expect(groups[0].getAttribute('aria-labelledby')).toBe(query('.question-item__label')?.id);
    });

    // Cenário: Clique no círculo e no rótulo da opção já marcada e de outra opção.
    // Objetivo: A marcada desmarca uma única vez; a outra apenas seleciona.
    it.each(['input', 'label'])('should unselect the checked option on %s click', async (part) => {
      // Arrange
      await setBaseInputs(single(['opt_a', 'opt_b']), { answer: { selectedOption: 'opt_a' } });
      const emitted: Partial<ItemResponseValue>[] = [];
      component.answerChange.subscribe((patch) => emitted.push(patch));

      // Act
      host().querySelectorAll<HTMLElement>(`mat-radio-button ${part}`)[0].click();
      host().querySelectorAll<HTMLElement>(`mat-radio-button ${part}`)[1].click();

      // Assert
      expect(emitted).toEqual([
        { selectedOption: undefined, selectedOptionUid: undefined },
        { selectedOption: 'opt_b' },
      ]);
    });

    // Cenário: Barra de espaço na opção marcada e numa não marcada.
    // Objetivo: Desmarcar pelo teclado sem interferir na seleção comum.
    it('should unselect with Space only on the checked option', async () => {
      // Arrange
      await setBaseInputs(single(['opt_a', 'opt_b'], true), {
        answer: { selectedOption: 'opt_a' },
      });
      const emitted: Partial<ItemResponseValue>[] = [];
      component.answerChange.subscribe((patch) => emitted.push(patch));
      const space = () =>
        new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });

      // Act
      const other = space();
      radios()[1].dispatchEvent(other);
      const checked = space();
      radios()[0].dispatchEvent(checked);

      // Assert
      expect(other.defaultPrevented).toBe(false);
      expect(checked.defaultPrevented).toBe(true);
      expect(emitted).toEqual([
        { selectedOption: undefined, selectedOptionUid: undefined, otherText: undefined },
      ]);
    });
  });

  describe('opt-out choices', () => {
    const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const radioInputs = (): HTMLInputElement[] =>
      Array.from(host().querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    const listen = (): Partial<ItemResponseValue>[] => {
      const emitted: Partial<ItemResponseValue>[] = [];
      component.answerChange.subscribe((patch) => emitted.push(patch));
      return emitted;
    };
    const render = async (
      type: ChecklistQuestionType,
      answer?: ItemResponseValue,
    ): Promise<void> => {
      const item = buildItem({ id: 'item_optout', type, options: ['opt_a'] });
      await setBaseInputs(item, { answer });
      fixture.componentRef.setInput('optOutLabels', TEST_OPT_OUT_LABELS);
      await fixture.whenStable();
    };

    // Cenário: cada tipo sem escala, e a tela que não oferece recusas (perfil).
    // Objetivo: o bloco "Outras respostas" só aparece com os textos informados e nunca na escala.
    it.each([
      [ChecklistQuestionType.SingleChoice, 'input[type="radio"]', 3],
      [ChecklistQuestionType.MultipleChoice, 'input[type="checkbox"]', 3],
      [ChecklistQuestionType.RestrictedText, 'input[type="checkbox"]', 2],
      [ChecklistQuestionType.ScaleMatrix, 'input[type="checkbox"]', 0],
    ])('should offer the block for type %s', async (type, selector, total) => {
      // Arrange
      await render(type);

      // Act
      const controls = host().querySelectorAll(selector).length;
      fixture.componentRef.setInput('optOutLabels', null);
      await fixture.whenStable();

      // Assert
      expect(controls).toBe(total);
      expect(host().textContent).not.toContain(TEST_OPT_OUT_LABELS.groupLabel);
    });

    // Cenário: escolher "Não se aplica" (0) numa escolha única.
    // Objetivo: emitir a recusa apagando opção e textos, sem gravar o valor de interface.
    it('should emit the opt-out instead of the interface value', async () => {
      // Arrange
      await render(ChecklistQuestionType.SingleChoice, { selectedOption: 'opt_a' });
      const emitted = listen();

      // Act
      radioInputs()[1].click();

      // Assert
      expect(emitted).toEqual([optOutPatch(ChecklistOptOutType.NotApplicable)]);
      expect(emitted[0].selectedOption).toBeUndefined();
    });

    // Cenário: recusa 0 já marcada, clicada de novo.
    // Objetivo: aparece marcada e desmarca.
    it('should show the value 0 as checked and clear it on a second click', async () => {
      // Arrange
      await render(ChecklistQuestionType.SingleChoice, {
        optOut: ChecklistOptOutType.NotApplicable,
      });
      const emitted = listen();
      const checked = radioInputs().map((input) => input.checked);

      // Act
      radioInputs()[1].click();

      // Assert
      expect(checked).toEqual([false, true, false]);
      expect(emitted).toEqual([{ selectedOption: undefined, selectedOptionUid: undefined }]);
    });

    // Cenário: texto escrito, recusa marcada e depois desmarcada.
    // Objetivo: o texto sai da resposta, o campo fica desativado e o rascunho em memória volta ao desmarcar.
    it('should disable the text while opted out and restore the in-memory draft', async () => {
      // Arrange
      await render(ChecklistQuestionType.RestrictedText, { customText: 'secret' });
      const emitted = listen();
      const boxes = (): HTMLInputElement[] =>
        Array.from(host().querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));

      // Act
      boxes()[1].click();
      fixture.componentRef.setInput('answer', {
        optOut: ChecklistOptOutType.PreferNotToAnswer,
      });
      await fixture.whenStable();
      const disabled = host().querySelector('textarea')!.disabled;
      boxes()[1].click();

      // Assert
      expect(emitted[0]).toEqual(optOutPatch(ChecklistOptOutType.PreferNotToAnswer));
      expect(disabled).toBe(true);
      expect(emitted[1]).toEqual({ ...optOutPatch(undefined), customText: 'secret' });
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
    const SIMPLIFIED_LABELS: Readonly<Record<string, string>> = {
      hard_limit: 'No',
      curious: 'Maybe',
      enjoy: 'Yes',
      not_applicable: 'Not applicable',
    };

    const renderSimplified = async (dual: boolean, answer?: ItemResponseValue): Promise<void> => {
      await setBaseInputs(
        buildItem({
          id: dual ? 'rope_bondage' : 'roleplay_public',
          type: ChecklistQuestionType.ScaleMatrix,
          dualRole: dual,
        }),
        {
          isDualRole: dual,
          roleLabels: dual ? DUAL_ROLE_LABELS : SINGLE_ROLE_LABELS,
          answer,
        },
      );
      fixture.componentRef.setInput('scales', SIMPLIFIED_SCALES);
      fixture.componentRef.setInput('scaleLabels', SIMPLIFIED_LABELS);
      fixture.componentRef.setInput('versionType', ChecklistVersionType.Simplified);
      await fixture.whenStable();
    };

    // Cenário: pergunta de dois papéis na Simplificada.
    // Objetivo: três botões por papel, sem o 0, e sem botão Pular na pergunta.
    it('should render three buttons per role and no per-question skip', async () => {
      // Arrange / Act
      await renderSimplified(true);
      const hostEl = fixture.nativeElement as HTMLElement;
      const selectors = hostEl.querySelectorAll('app-scale-selector');

      // Assert
      expect(selectors).toHaveLength(2);
      expect(selectors[0].querySelectorAll('button[role="radio"]')).toHaveLength(3);
      expect(selectors[1].querySelectorAll('button[role="radio"]')).toHaveLength(3);
      expect(hostEl.querySelector('app-skip-question-link')).toBeNull();
    });

    // Cenário: pergunta pulada; a pessoa escolhe Não só no papel primário.
    // Objetivo: nenhum botão marcado enquanto pulada; o outro papel continua 0.
    it('should keep the other role at 0 after answering one skipped role', async () => {
      // Arrange
      await renderSimplified(true, {
        primaryScale: ChecklistScaleLevelType.NotApplicable,
        secondaryScale: ChecklistScaleLevelType.NotApplicable,
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      const pressed = Array.from(
        hostEl.querySelectorAll('app-scale-selector button[role="radio"]'),
      ).map((button) => button.getAttribute('aria-checked'));

      // Act
      const emitted: Partial<ItemResponseValue>[] = [];
      component.answerChange.subscribe((value) => emitted.push(value));
      hostEl
        .querySelectorAll('app-scale-selector')[0]
        .querySelectorAll<HTMLButtonElement>('button[role="radio"]')[0]
        .click();

      // Assert
      expect(pressed.every((value) => value === 'false')).toBe(true);
      expect(
        Array.from(hostEl.querySelectorAll('.scale-selector__not-applicable'), (node) =>
          node.textContent?.trim(),
        ),
      ).toEqual(['Not applicable', 'Not applicable']);
      expect(emitted).toEqual([{ primaryScale: ChecklistScaleLevelType.HardLimit }]);
    });

    // Cenário: pergunta pulada; Não só no papel primário.
    // Objetivo: o papel secundário continua com o texto "Não se aplica".
    it('should keep the not applicable text on the role that stays at 0', async () => {
      // Arrange / Act
      await renderSimplified(true, {
        primaryScale: ChecklistScaleLevelType.HardLimit,
        secondaryScale: ChecklistScaleLevelType.NotApplicable,
      });
      const hostEl = fixture.nativeElement as HTMLElement;
      const selectors = hostEl.querySelectorAll('app-scale-selector');

      // Assert
      expect(selectors[0].querySelector('.scale-selector__not-applicable')).toBeNull();
      expect(
        selectors[1].querySelector('.scale-selector__not-applicable')?.textContent?.trim(),
      ).toBe('Not applicable');
      expect(selectors[0].querySelectorAll('button[role="radio"]')).toHaveLength(3);
      expect(selectors[1].querySelectorAll('button[role="radio"]')).toHaveLength(3);
    });
  });
});
