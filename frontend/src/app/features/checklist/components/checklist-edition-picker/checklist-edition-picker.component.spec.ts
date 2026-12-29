import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { AccessibilityService } from '../../../../core/services';
import { editionNoteKey } from './checklist-edition-options';
import {
  ChecklistEditionOption,
  ChecklistEditionPickerComponent,
} from './checklist-edition-picker.component';

const MINIMAL = ChecklistVersionType.Minimal;
const COMPLETE = ChecklistVersionType.Complete;
const SIMPLIFIED = ChecklistVersionType.Simplified;

const OPTIONS: readonly ChecklistEditionOption[] = [
  {
    edition: MINIMAL,
    title: 'Checklist Mínimo',
    icon: 'fa-solid fa-clipboard-check',
    hint: '51 perguntas essenciais',
    inUseLabel: 'Em uso',
    progressText: '30 / 51 (59%)',
    isComplete: false,
    progressStatus: 'Em andamento',
    progressAria: 'Em andamento: 30 de 51 respondidas',
    note: null,
  },
  {
    edition: COMPLETE,
    title: 'Checklist Completo',
    icon: 'fa-solid fa-book-open',
    hint: null,
    inUseLabel: null,
    progressText: null,
    isComplete: false,
    progressStatus: null,
    progressAria: null,
    note: 'Suas respostas são mantidas.',
  },
];

describe('ChecklistEditionPickerComponent', () => {
  let fixture: ComponentFixture<ChecklistEditionPickerComponent>;
  let host: HTMLElement;
  let emitted: ChecklistVersionType[];

  const radio = (edition: ChecklistVersionType): HTMLButtonElement =>
    host.querySelector<HTMLButtonElement>(`button[data-edition="${edition}"]`)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistEditionPickerComponent],
      providers: [provideTranslateService({ lang: 'pt-BR' })],
    }).compileComponents();
    fixture = TestBed.createComponent(ChecklistEditionPickerComponent);
    host = fixture.nativeElement as HTMLElement;
    emitted = [];
    fixture.componentInstance.editionToggled.subscribe((edition) => emitted.push(edition));
    fixture.componentRef.setInput('title', 'Escolha o checklist');
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('selected', MINIMAL);
    await fixture.whenStable();
  });

  afterEach(() => jest.restoreAllMocks());

  // Cenário: Mínima (versionType 0) marcada e em uso.
  // Objetivo: grupo rotulado pelo título, o 0 pressionado, ambos no Tab, selo e progresso visíveis.
  it('should render the editions as a labelled group of toggle buttons', () => {
    // Assert
    expect(host.querySelector('[role="group"]')?.getAttribute('aria-labelledby')).toBe(
      'edition-picker-title',
    );
    expect(host.querySelector('#edition-picker-title')?.textContent).toContain(
      'Escolha o checklist',
    );
    expect(radio(MINIMAL).getAttribute('aria-pressed')).toBe('true');
    expect(radio(COMPLETE).getAttribute('aria-pressed')).toBe('false');
    expect(radio(MINIMAL).classList).toContain('edition-picker__card--selected');
    expect(radio(COMPLETE).classList).not.toContain('edition-picker__card--selected');
    expect(host.querySelector('[tabindex="-1"]')).toBeNull();
    expect(host.querySelector('.edition-picker__badge .fa-check')).not.toBeNull();
    expect(radio(MINIMAL).textContent).toContain('Em uso');
    expect(radio(MINIMAL).textContent).toContain('30 / 51 (59%)');
    expect(radio(COMPLETE).textContent).toContain('Suas respostas são mantidas.');
  });

  // Cenário: progresso incompleto e depois completo, no cartão em uso.
  // Objetivo: mudar classe, ícone e rótulo do selo, mantendo o texto; "Em uso" tem selo próprio.
  it.each([
    [false, 'Em andamento', 'fa-circle-half-stroke'],
    [true, 'Completo', 'fa-circle-check'],
  ])('should style the progress badge when complete is %s', async (isComplete, status, icon) => {
    // Act
    fixture.componentRef.setInput('options', [
      { ...OPTIONS[0], isComplete, progressStatus: status },
    ]);
    await fixture.whenStable();

    // Assert
    const badge = radio(MINIMAL).querySelector('.edition-picker__progress')!;
    expect(badge.classList.contains('edition-picker__progress--complete')).toBe(isComplete);
    expect(badge.getAttribute('title')).toBe(status);
    expect(badge.querySelector('i')!.classList).toContain(icon);
    expect(badge.textContent).toContain('30 / 51 (59%)');
    expect(radio(MINIMAL).querySelector('.edition-picker__in-use')?.textContent).toContain(
      'Em uso',
    );
  });

  // Cenário: passo 1 sem edição marcada e depois com uma.
  // Objetivo: o círculo fica neutro com o número e só fica ativo, com o ✓, quando há seleção.
  it('should activate the step badge only when an edition is selected', async () => {
    // Arrange
    const badge = (): HTMLElement => host.querySelector<HTMLElement>('.edition-picker__badge')!;

    // Act
    fixture.componentRef.setInput('selected', null);
    await fixture.whenStable();
    const empty = [
      badge().classList.contains('edition-picker__badge--active'),
      badge().textContent,
    ];
    fixture.componentRef.setInput('selected', MINIMAL);
    await fixture.whenStable();

    // Assert
    expect([empty[0], String(empty[1]).trim()]).toEqual([false, '1']);
    expect(badge().classList).toContain('edition-picker__badge--active');
    expect(badge().querySelector('.fa-check')).not.toBeNull();
  });

  // Cenário: clique no cartão livre e no já marcado.
  // Objetivo: emitir a edição clicada nos dois casos, para a tela marcar ou desmarcar.
  it('should emit the clicked edition, even when it is already pressed', () => {
    // Act
    radio(COMPLETE).click();
    radio(MINIMAL).click();

    // Assert
    expect(emitted).toEqual([COMPLETE, MINIMAL]);
    expect(radio(MINIMAL).tagName).toBe('BUTTON');
    expect(radio(MINIMAL).type).toBe('button');
  });

  // Cenário: leitura em voz alta do passo.
  // Objetivo: ler título, cartões, uso, progresso e aviso.
  it('should read the step aloud', async () => {
    // Arrange
    const accessibility = TestBed.inject(AccessibilityService);
    const speak = jest.spyOn(accessibility, 'speak').mockImplementation(() => undefined);
    accessibility.toggleReadAloudIcons();
    await fixture.whenStable();

    // Act
    host.querySelector<HTMLElement>('[data-testid="mode-selector-read-editions"]')!.click();

    // Assert
    expect(speak.mock.calls[0][0]).toContain('Checklist Mínimo. 51 perguntas essenciais. Em uso');
    expect(speak.mock.calls[0][0]).toContain('30 de 51 respondidas');
    expect(speak.mock.calls[0][0]).toContain('Checklist Completo. Suas respostas são mantidas');
  });

  // Cenário: combinação de edição em uso e edição do cartão, inclusive a Simplificada (4).
  // Objetivo: nenhum aviso na própria edição nem na subida para a Completa; recomeço em qualquer outra troca.
  it.each([
    [MINIMAL, MINIMAL, null],
    [MINIMAL, COMPLETE, null],
    [MINIMAL, SIMPLIFIED, 'modePickerEditionRestartHint'],
    [COMPLETE, MINIMAL, 'modePickerEditionRestartHint'],
    [COMPLETE, COMPLETE, null],
    [COMPLETE, SIMPLIFIED, 'modePickerEditionRestartHint'],
    [SIMPLIFIED, MINIMAL, 'modePickerEditionRestartHint'],
    [SIMPLIFIED, COMPLETE, null],
    [SIMPLIFIED, SIMPLIFIED, null],
  ])('should pick the note for %s -> %s', (current, edition, expected) => {
    // Assert
    expect(editionNoteKey(current, edition)).toBe(expected);
  });
});
