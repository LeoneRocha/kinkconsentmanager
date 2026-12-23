import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { AccessibilityService } from '../../../../core/services';
import {
  ChecklistEditionAction,
  ChecklistEditionCardComponent,
  ChecklistEditionCardModel,
} from './checklist-edition-card.component';

const BASE_CARD: ChecklistEditionCardModel = {
  edition: ChecklistVersionType.Minimal,
  title: 'Checklist Mínimo',
  icon: 'fa-solid fa-clipboard-check',
  hint: '51 perguntas essenciais',
  inUseLabel: null,
  progressText: null,
  progressAria: null,
  note: null,
  actions: [
    {
      kind: 'start',
      label: 'Começar',
      ariaLabel: 'Começar: Checklist Mínimo',
      icon: 'fa-solid fa-play',
      emphasis: 'highlight',
      disabled: false,
    },
  ],
};

describe('ChecklistEditionCardComponent', () => {
  let fixture: ComponentFixture<ChecklistEditionCardComponent>;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistEditionCardComponent],
      providers: [provideTranslateService({ lang: 'pt-BR' })],
    }).compileComponents();
    fixture = TestBed.createComponent(ChecklistEditionCardComponent);
    host = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => jest.restoreAllMocks());

  async function render(card: ChecklistEditionCardModel): Promise<void> {
    fixture.componentRef.setInput('card', card);
    await fixture.whenStable();
  }

  // Cenário: cartão da Mínima (versionType 0) sem preenchimento.
  // Objetivo: o 0 é tratado como valor; título ligado ao artigo, contagem visível, sem selo, sem link e sem clique no cartão.
  it('should render the Minimal edition as a labelled article with its button only', async () => {
    // Act
    await render(BASE_CARD);

    // Assert
    const article = host.querySelector('article')!;
    expect(article.getAttribute('data-edition')).toBe('0');
    expect(article.getAttribute('aria-labelledby')).toBe('checklist-edition-title-0');
    expect(host.querySelector('#checklist-edition-title-0')?.textContent).toContain(
      'Checklist Mínimo',
    );
    expect(article.textContent).toContain('51 perguntas essenciais');
    expect(article.hasAttribute('role')).toBe(false);
    expect(article.hasAttribute('tabindex')).toBe(false);
    expect(host.querySelector('.edition-card__in-use')).toBeNull();
    expect(host.querySelector('.edition-card__progress')).toBeNull();
    const button = host.querySelector<HTMLButtonElement>('button[data-action="start"]')!;
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('Começar: Checklist Mínimo');
    expect(button.getAttribute('title')).toBe('Começar: Checklist Mínimo');
  });

  // Cenário: cartão em uso, com progresso e aviso de migração.
  // Objetivo: selo em texto visível, progresso e aviso exibidos.
  it('should show the in-use badge, the progress and the upgrade hint', async () => {
    // Act
    await render({
      ...BASE_CARD,
      inUseLabel: 'Em uso',
      progressText: '30 / 51 (59%)',
      progressAria: '30 de 51 respondidas',
      note: 'Suas respostas são mantidas.',
    });

    // Assert
    expect(host.querySelector('.edition-card__in-use')?.textContent).toContain('Em uso');
    expect(host.querySelector('.edition-card__progress')?.textContent).toContain('30 / 51 (59%)');
    expect(host.querySelector('.sr-only')?.textContent).toContain('30 de 51 respondidas');
    expect(host.querySelector('.edition-card__note')?.textContent).toContain(
      'Suas respostas são mantidas.',
    );
  });

  // Cenário: cada tipo de ação é clicado.
  // Objetivo: o cartão emite exatamente a ação do botão e não emite quando o botão está desabilitado.
  it.each<ChecklistEditionAction>(['start', 'continue', 'startNew', 'upgrade'])(
    'should emit the %s action when its button is clicked',
    async (kind) => {
      // Arrange
      const emitted: ChecklistEditionAction[] = [];
      fixture.componentInstance.actionRequested.subscribe((action) => emitted.push(action));
      await render({ ...BASE_CARD, actions: [{ ...BASE_CARD.actions[0], kind }] });

      // Act
      host.querySelector<HTMLButtonElement>(`[data-action="${kind}"]`)!.click();

      // Assert
      expect(emitted).toEqual([kind]);
    },
  );

  // Cenário: ação desabilitada (restauração em andamento).
  // Objetivo: o clique não emite nada.
  it('should not emit when the action is disabled', async () => {
    // Arrange
    const emitted: ChecklistEditionAction[] = [];
    fixture.componentInstance.actionRequested.subscribe((action) => emitted.push(action));
    await render({ ...BASE_CARD, actions: [{ ...BASE_CARD.actions[0], disabled: true }] });

    // Act
    host.querySelector<HTMLButtonElement>('button[data-action="start"]')!.click();

    // Assert
    expect(emitted).toEqual([]);
  });

  // Cenário: ações com cada nível de destaque.
  // Objetivo: só a preenchida recebe o estilo cheio e a de destaque só o contorno.
  it('should style each action by its emphasis', async () => {
    // Act
    await render({
      ...BASE_CARD,
      actions: [
        { ...BASE_CARD.actions[0], kind: 'continue', emphasis: 'filled' },
        { ...BASE_CARD.actions[0], kind: 'upgrade', emphasis: 'highlight' },
        { ...BASE_CARD.actions[0], kind: 'startNew', emphasis: 'plain' },
      ],
    });

    // Assert
    const classes = Array.from(host.querySelectorAll('button[data-action]')).map((button) => [
      button.classList.contains('edition-card__button--filled'),
      button.classList.contains('edition-card__button--highlight'),
    ]);
    expect(classes).toEqual([
      [true, false],
      [false, true],
      [false, false],
    ]);
  });

  // Cenário: leitura em voz alta ligada num cartão em uso.
  // Objetivo: o botão de ouvir do cartão lê título, perguntas, uso, progresso e botões.
  it('should read title, count, usage, progress and buttons aloud', async () => {
    // Arrange
    const accessibility = TestBed.inject(AccessibilityService);
    const speak = jest.spyOn(accessibility, 'speak').mockImplementation(() => undefined);
    accessibility.toggleReadAloudIcons();
    await render({
      ...BASE_CARD,
      inUseLabel: 'Em uso',
      progressText: '30 / 51 (59%)',
      progressAria: '30 de 51 respondidas',
    });

    // Act
    host.querySelector<HTMLElement>('[data-testid="dashboard-read-checklist-edition-0"]')!.click();

    // Assert
    expect(speak.mock.calls[0][0]).toBe(
      'Checklist Mínimo. 51 perguntas essenciais. Em uso. 30 de 51 respondidas. Começar',
    );
  });
});
