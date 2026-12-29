import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SkipQuestionLinkComponent, SkipQuestionLinkTexts } from './skip-question-link.component';

const TEXTS: SkipQuestionLinkTexts = {
  skip: 'Skip',
  hint: 'Marks the whole question as "Not applicable"',
  skipped: 'Skipped: not applicable',
};

describe('SkipQuestionLinkComponent', () => {
  let fixture: ComponentFixture<SkipQuestionLinkComponent>;
  let emitted: number;

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const button = (): HTMLButtonElement => host().querySelector('button')!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SkipQuestionLinkComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(SkipQuestionLinkComponent);
    fixture.componentRef.setInput('skipped', false);
    fixture.componentRef.setInput('texts', TEXTS);
    fixture.componentRef.setInput('questionTitle', 'Rope Bondage');
    emitted = 0;
    fixture.componentInstance.skipToggled.subscribe(() => {
      emitted += 1;
    });
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fixture.destroy();
  });

  // Cenário: pergunta ainda não pulada.
  // Objetivo: botão sem aria-pressed (o rótulo já diz o estado) e textos de pular.
  it('should render an unpressed skip button with the hint as title', () => {
    // Assert
    expect(button().type).toBe('button');
    expect(button().hasAttribute('aria-pressed')).toBe(false);
    expect(button().textContent?.trim()).toBe(TEXTS.skip);
    expect(button().getAttribute('title')).toBe(`${TEXTS.hint}: Rope Bondage`);
    expect(button().getAttribute('aria-label')).toBe(`${TEXTS.skip}: Rope Bondage`);
  });

  // Cenário: pergunta pulada.
  // Objetivo: o estado pulado aparece na troca do rótulo.
  it('should show the skipped label', async () => {
    // Arrange
    fixture.componentRef.setInput('skipped', true);
    await fixture.whenStable();

    // Assert
    expect(button().textContent?.trim()).toBe(TEXTS.skipped);
    expect(button().getAttribute('aria-label')).toBe(`${TEXTS.skipped}: Rope Bondage`);
    expect(button().getAttribute('title')).toBe(`${TEXTS.hint}: Rope Bondage`);
  });

  // Cenário: clique no botão com o foco nele.
  // Objetivo: emite skipToggled e o foco permanece no botão.
  it('should emit skipToggled and keep focus on the button', () => {
    // Arrange
    button().focus();

    // Act
    button().click();

    // Assert
    expect(emitted).toBe(1);
    expect(document.activeElement).toBe(button());
  });

  // Cenário: botão em grupo, sem pergunta, desabilitado.
  // Objetivo: o nome acessível traz a dica e o clique não emite.
  it('should name the button with the hint and respect disabled', async () => {
    // Arrange
    fixture.componentRef.setInput('questionTitle', '');
    fixture.componentRef.setInput('nameWithHint', true);
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();

    // Act
    button().click();

    // Assert
    expect(button().disabled).toBe(true);
    expect(button().getAttribute('aria-label')).toBe(`${TEXTS.skip}. ${TEXTS.hint}`);
    expect(emitted).toBe(0);
  });

  // Cenário: Enter ou Espaço mantidos pressionados com o foco no botão.
  // Objetivo: a repetição da tecla é cancelada, para não acionar de novo no passo seguinte.
  it.each(['Enter', ' '])('should cancel the repeated key "%s"', (key) => {
    // Arrange
    const first = new KeyboardEvent('keydown', { key, cancelable: true });
    const repeated = new KeyboardEvent('keydown', { key, repeat: true, cancelable: true });

    // Act
    button().dispatchEvent(first);
    button().dispatchEvent(repeated);

    // Assert
    expect(first.defaultPrevented).toBe(false);
    expect(repeated.defaultPrevented).toBe(true);
  });

  // Cenário: clique simples, ativação por teclado ou leitor de tela (detail 0) e duplo clique.
  // Objetivo: só o segundo clique do duplo clique é ignorado.
  it('should ignore only the second click of a double click', () => {
    // Act
    button().dispatchEvent(new MouseEvent('click', { detail: 0 }));
    button().dispatchEvent(new MouseEvent('click', { detail: 1 }));
    button().dispatchEvent(new MouseEvent('click', { detail: 2 }));

    // Assert
    expect(emitted).toBe(2);
  });
});
