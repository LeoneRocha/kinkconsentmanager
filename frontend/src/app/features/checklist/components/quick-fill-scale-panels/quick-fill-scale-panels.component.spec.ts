import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistScaleLevelType } from '../../../../core/models/enums';
import {
  QuickFillRoleModel,
  QuickFillScaleChoice,
  QuickFillScalePanelsComponent,
  QuickFillScalePanelsModel,
} from './quick-fill-scale-panels.component';

const { NotApplicable, Favorite } = ChecklistScaleLevelType;

const PRIMARY: QuickFillRoleModel = {
  field: 'primaryScale',
  label: 'Giving',
  phrase: 'I do it',
  icon: 'give',
  keys: ['1', '2'],
};
const SECONDARY: QuickFillRoleModel = {
  field: 'secondaryScale',
  label: 'Receiving',
  phrase: 'Done to me',
  icon: 'receive',
  keys: ['Q', 'W'],
};
const MODEL: QuickFillScalePanelsModel = {
  idPrefix: 'qf-1-item_rope',
  questionLabel: 'Rope',
  scales: [
    { value: NotApplicable, label: 'N/A', icon: 'fa-solid', color: '#000', contrastColor: '#fff' },
    { value: Favorite, label: 'Favorite', icon: 'fa-solid', color: '#111', contrastColor: '#fff' },
  ],
  roles: [PRIMARY, SECONDARY],
  activeRole: 0,
  sameAnswerEnabled: true,
  texts: {
    answered: 'Answered',
    pending: 'Not answered yet',
    change: 'Change',
    answer: 'Answer',
    same: 'Same for both',
    clear: 'Clear',
    clearTitle: 'Clear (0)',
  },
  trio: false,
};

describe('QuickFillScalePanelsComponent', () => {
  let fixture: ComponentFixture<QuickFillScalePanelsComponent>;
  let component: QuickFillScalePanelsComponent;

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const panels = (): HTMLElement[] =>
    Array.from(host().querySelectorAll<HTMLElement>('.qf-scales__panel'));
  const scales = (panel: number): HTMLButtonElement[] =>
    Array.from(panels()[panel].querySelectorAll<HTMLButtonElement>('.qf-scales__scale'));
  const expandButton = (panel: number): HTMLButtonElement =>
    panels()[panel].querySelector<HTMLButtonElement>('.qf-scales__expand')!;
  const setModel = async (patch: Partial<QuickFillScalePanelsModel> = {}): Promise<void> => {
    fixture.componentRef.setInput('model', { ...MODEL, ...patch });
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuickFillScalePanelsComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(QuickFillScalePanelsComponent);
    component = fixture.componentInstance;
    document.body.appendChild(host());
    await setModel();
  });

  afterEach(() => {
    fixture.destroy();
    host().remove();
  });

  // Cenário: dois lados, um deles com "Não se aplica" (0) marcado.
  // Objetivo: grupos nomeados pela pergunta e pelo papel, aria-pressed, atalhos e estado em texto.
  it('should expose named groups, pressed state, shortcuts and textual status', async () => {
    // Arrange / Act
    await setModel({
      roles: [{ ...PRIMARY, selected: NotApplicable, answerLabel: 'N/A' }, SECONDARY],
    });

    // Assert
    expect(panels().map((panel) => panel.getAttribute('role'))).toEqual(['group', 'group']);
    expect(panels().map((panel) => panel.getAttribute('aria-label'))).toEqual([
      'Rope: Giving',
      'Rope: Receiving',
    ]);
    expect(scales(0).map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
    expect(scales(1).map((button) => button.getAttribute('aria-keyshortcuts'))).toEqual(['Q', 'W']);
    expect(host().querySelector('kbd')?.getAttribute('aria-hidden')).toBe('true');
    expect(
      Array.from(host().querySelectorAll('.qf-scales__state'), (state) =>
        state.textContent?.trim(),
      ),
    ).toEqual(['Answered', 'Not answered yet']);
  });

  // Cenário: lado recolhido no celular.
  // Objetivo: o botão diz Alterar ou Responder, controla as escalas do lado e informa se está aberto.
  it('should wire the expand button of each side to its options', async () => {
    // Arrange
    const roles: number[] = [];
    component.activeRoleChange.subscribe((role) => roles.push(role));
    await setModel({ roles: [{ ...PRIMARY, selected: Favorite }, SECONDARY] });

    // Act
    expandButton(1).click();

    // Assert
    expect(expandButton(0).textContent?.trim()).toBe('Change');
    expect(expandButton(1).textContent?.trim()).toBe('Answer');
    expect([0, 1].map((panel) => expandButton(panel).getAttribute('aria-expanded'))).toEqual([
      'true',
      'false',
    ]);
    expect(expandButton(1).getAttribute('aria-controls')).toBe('qf-1-item_rope-scales-1');
    expect(panels()[1].querySelector('.qf-scales__options')?.id).toBe('qf-1-item_rope-scales-1');
    expect(roles).toEqual([1]);
  });

  // Cenário: escolha, botões de repetir e limpar e toque fora dos botões.
  // Objetivo: cada ação sai pela sua saída.
  it('should emit the choice, same, clear and highlight actions', () => {
    // Arrange
    const choices: QuickFillScaleChoice[] = [];
    const roles: number[] = [];
    const same = jest.fn<void, []>();
    const cleared = jest.fn<void, []>();
    component.scaleChosen.subscribe((choice) => choices.push(choice));
    component.activeRoleChange.subscribe((role) => roles.push(role));
    component.sameRequested.subscribe(same);
    component.cleared.subscribe(cleared);

    // Act
    scales(0)[1].click();
    panels()[1].querySelector<HTMLElement>('.qf-scales__head')?.click();
    host().querySelector<HTMLButtonElement>('.qf-scales__action--same')?.click();
    host().querySelector<HTMLButtonElement>('.qf-scales__action--clear')?.click();

    // Assert
    expect(choices).toEqual([{ roleIndex: 0, value: Favorite }]);
    expect(roles).toEqual([1]);
    expect(same).toHaveBeenCalledTimes(1);
    expect(cleared).toHaveBeenCalledTimes(1);
  });

  // Cenário: foco numa escala do outro lado.
  // Objetivo: o destaque acompanha o foco.
  it('should move the highlight to the focused side', () => {
    // Arrange
    const roles: number[] = [];
    component.activeRoleChange.subscribe((role) => roles.push(role));

    // Act
    scales(1)[0].focus();

    // Assert
    expect(roles).toEqual([1]);
  });

  // Cenário: o lado com o foco recolhe (o jsdom não aplica container query; o display é simulado).
  // Objetivo: o foco passa para o lado que abriu, nunca fica em elemento escondido.
  it('should move the focus out of a side that was collapsed', async () => {
    // Arrange
    scales(0)[0].focus();
    panels()[0].querySelector<HTMLElement>('.qf-scales__options')!.style.display = 'none';

    // Act
    await setModel({ activeRole: 1 });

    // Assert
    expect(document.activeElement).toBe(scales(1)[0]);
  });

  // Cenário: pergunta de papel único.
  // Objetivo: um lado, sem recolher e sem botão de repetir.
  it('should render a single side without collapse or same answer actions', async () => {
    // Arrange / Act
    await setModel({ roles: [PRIMARY] });

    // Assert
    expect(panels()).toHaveLength(1);
    expect(host().querySelector('.qf-scales__expand')).toBeNull();
    expect(host().querySelector('.qf-scales__action--same')).toBeNull();
  });

  // Cenário: dois lados com "usar a mesma resposta" desligada no modelo.
  // Objetivo: não renderizar o botão nem o atalho `=`; "Limpar" continua.
  it('should render only the clear action when the same answer option is disabled', async () => {
    // Arrange / Act
    await setModel({ sameAnswerEnabled: false });

    // Assert
    expect(panels()).toHaveLength(2);
    expect(host().querySelector('.qf-scales__action--same')).toBeNull();
    expect(host().querySelector('[aria-keyshortcuts="="]')).toBeNull();
    expect(host().querySelectorAll('.qf-scales__action')).toHaveLength(1);
    expect(host().querySelector('.qf-scales__action--clear')).not.toBeNull();
  });

  // Cenário: Enter mantido pressionado numa escala.
  // Objetivo: a repetição é cancelada e não gera novos cliques.
  it('should cancel repeated activation keys on a scale', () => {
    // Arrange
    const repeated = new KeyboardEvent('keydown', {
      key: 'Enter',
      repeat: true,
      cancelable: true,
    });

    // Act
    scales(0)[0].dispatchEvent(repeated);

    // Assert
    expect(repeated.defaultPrevented).toBe(true);
  });

  // Cenário: Enter ou Espaço mantido nos botões de repetir e de limpar.
  // Objetivo: a repetição é cancelada e não age nas perguntas seguintes.
  it.each([
    ['same', 'Enter'],
    ['same', ' '],
    ['clear', 'Enter'],
    ['clear', ' '],
  ])('should cancel a repeated activation key on the %s button (%j)', (action, key) => {
    // Arrange
    const repeated = new KeyboardEvent('keydown', { key, repeat: true, cancelable: true });

    // Act
    host().querySelector(`.qf-scales__action--${action}`)!.dispatchEvent(repeated);

    // Assert
    expect(repeated.defaultPrevented).toBe(true);
  });

  // Cenário: lados com papel, frase e ícone.
  // Objetivo: a frase aparece em texto e o ícone do papel é decorativo.
  it('should show the phrase and the icon of each side', () => {
    // Arrange / Act
    const phrases = panels().map((panel) =>
      panel.querySelector('.qf-scales__phrase')?.textContent?.trim(),
    );
    const icons = panels().map((panel) => panel.querySelector('.qf-scales__icon'));

    // Assert
    expect(phrases).toEqual(['I do it', 'Done to me']);
    expect(icons.map((icon) => icon?.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
    expect(icons[0]?.querySelector('[data-role-icon="give"]')).not.toBeNull();
    expect(icons[1]?.querySelector('[data-role-icon="receive"]')).not.toBeNull();
  });

  // Cenário: lado com tooltip explicativo (ex.: Top/Bottom vs. Dom/Sub).
  // Objetivo: título e ícone exibem tooltip no hover; clicar no ícone emite roleInfoRequested sem propagar ao painel.
  it('should expose tooltip on hover and emit roleInfoRequested when clicking the role icon', async () => {
    // Arrange
    const tooltip =
      'Top (Ativo/Executor): papel físico e técnico na prática. Dom: papel psicológico.';
    const infoEvents: QuickFillRoleModel[] = [];
    const roleChanges: number[] = [];
    component.roleInfoRequested.subscribe((role) => infoEvents.push(role));
    component.activeRoleChange.subscribe((index) => roleChanges.push(index));
    await setModel({
      roles: [PRIMARY, { ...SECONDARY, label: 'Top', tooltip, infoLabel: 'Explicação: Top' }],
      activeRole: 0,
    });

    // Act
    const roleIconButton = panels()[1].querySelector<HTMLButtonElement>('button[data-role-info]');
    const namesWrap = panels()[1].querySelector<HTMLElement>('.qf-scales__names');
    roleIconButton?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    roleIconButton?.click();

    // Assert
    expect(roleIconButton).not.toBeNull();
    expect(roleIconButton?.getAttribute('title')).toBe('Explicação: Top');
    expect(roleIconButton?.getAttribute('aria-label')).toBe('Explicação: Top');
    expect(roleIconButton?.hasAttribute('aria-describedby')).toBe(false);
    expect(namesWrap?.getAttribute('title')).toBe(tooltip);
    expect(roleIconButton?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(infoEvents).toHaveLength(1);
    expect(infoEvents[0].label).toBe('Top');
    expect(infoEvents[0].tooltip).toBe(tooltip);
    expect(roleChanges).toEqual([]);
  });

  // Cenário: Simplificada; Não só no primeiro papel, o segundo continua 0.
  // Objetivo: o painel aberto do papel com 0 mostra "Não se aplica" junto ao nome, sem quarto botão.
  it('should show not applicable next to the open role that stays at 0', async () => {
    // Arrange / Act
    await setModel({
      scales: [
        {
          value: ChecklistScaleLevelType.HardLimit,
          label: 'No',
          icon: 'fa-solid',
          color: '#000',
          contrastColor: '#fff',
        },
        {
          value: ChecklistScaleLevelType.Curious,
          label: 'Maybe',
          icon: 'fa-solid',
          color: '#111',
          contrastColor: '#fff',
        },
        {
          value: ChecklistScaleLevelType.Enjoy,
          label: 'Yes',
          icon: 'fa-solid',
          color: '#222',
          contrastColor: '#fff',
        },
      ],
      roles: [
        {
          ...PRIMARY,
          selected: ChecklistScaleLevelType.HardLimit,
          answerLabel: 'No',
          keys: ['1', '2', '3'],
        },
        {
          ...SECONDARY,
          selected: NotApplicable,
          answerLabel: 'Not applicable',
          keys: ['Q', 'W', 'E'],
        },
      ],
    });

    // Assert
    expect(panels()[0].querySelector('.qf-scales__not-applicable')).toBeNull();
    expect(panels()[1].querySelector('.qf-scales__not-applicable')?.textContent?.trim()).toBe(
      'Not applicable',
    );
    expect(scales(0)).toHaveLength(3);
    expect(scales(1)).toHaveLength(3);
  });

  // Cenário: Simplificada e edições de seis níveis.
  // Objetivo: só a Simplificada põe as respostas em três colunas; o Pular não fica no painel.
  it.each([
    [true, true],
    [false, false],
  ])('should lay the answers in three columns only when trio is %s', async (trio, expected) => {
    // Arrange / Act
    await setModel({ trio });

    // Assert
    expect(
      host().querySelector('.qf-scales__options')?.classList.contains('qf-scales__options--trio'),
    ).toBe(expected);
    expect(host().querySelector('app-skip-question-link')).toBeNull();
  });
});
