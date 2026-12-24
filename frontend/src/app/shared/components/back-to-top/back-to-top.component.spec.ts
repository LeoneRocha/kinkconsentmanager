import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { BackToTopComponent } from './back-to-top.component';

describe('BackToTopComponent', () => {
  let fixture: ComponentFixture<BackToTopComponent>;
  let scrollTo: jest.Mock;

  const button = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector('button')!;

  function scrollWindowTo(position: number): void {
    Object.defineProperty(window, 'scrollY', { value: position, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    jest.advanceTimersByTime(200);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [BackToTopComponent],
      providers: [provideTranslateService({ lang: 'pt-BR' })],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: { backToTop: 'Voltar ao topo' } });
    translate.use('pt-BR');
    scrollTo = jest.fn();
    window.scrollTo = scrollTo;
    fixture = TestBed.createComponent(BackToTopComponent);
    await fixture.whenStable();
    jest.useFakeTimers();
    fixture.destroy();
    fixture = TestBed.createComponent(BackToTopComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  // Cenário: rolagem abaixo, acima e de volta abaixo do limiar de 400px.
  // Objetivo: aparecer só depois do limiar, com rótulo i18n.
  it('should show only after scrolling past the threshold', () => {
    // Act
    scrollWindowTo(400);
    const atThreshold = button().classList.contains('back-to-top--visible');
    scrollWindowTo(401);
    const past = button().classList.contains('back-to-top--visible');
    scrollWindowTo(0);

    // Assert
    expect([atThreshold, past]).toEqual([false, true]);
    expect(button().classList).not.toContain('back-to-top--visible');
    expect(button().getAttribute('aria-label')).toBe('Voltar ao topo');
    expect(button().getAttribute('title')).toBe('Voltar ao topo');
  });

  // Cenário: clique com e sem movimento reduzido.
  // Objetivo: rolar ao topo com o comportamento certo e pedir o foco.
  it.each<[boolean, ScrollBehavior]>([
    [false, 'smooth'],
    [true, 'auto'],
  ])('should scroll to the top when reducedMotion is %s', (reducedMotion, behavior) => {
    // Arrange
    const emitted = jest.fn();
    fixture.componentInstance.scrolledToTop.subscribe(emitted);
    fixture.componentRef.setInput('reducedMotion', reducedMotion);
    fixture.detectChanges();

    // Act
    button().click();

    // Assert
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior });
    expect(emitted).toHaveBeenCalledTimes(1);
  });

  // Cenário: tela com navegação própria no rodapé.
  // Objetivo: marcar o botão para sumir no celular só quando pedido.
  it.each([false, true])('should flag hiding on handset when %s', (hidden) => {
    // Act
    fixture.componentRef.setInput('hiddenOnHandset', hidden);
    fixture.detectChanges();

    // Assert
    expect(button().classList.contains('back-to-top--hidden-on-handset')).toBe(hidden);
  });
});
