import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UiFeedbackHostService } from '../../../core/services';
import { RoleInfoButtonComponent } from './role-info-button.component';

describe('RoleInfoButtonComponent', () => {
  let fixture: ComponentFixture<RoleInfoButtonComponent>;
  const explanation = 'Top: quem faz a ação.';
  const button = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleInfoButtonComponent],
      providers: [provideTranslateService({ lang: 'pt-BR' })],
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: { roleExplanationLabel: 'Explicação: {{role}}' },
    });
    fixture = TestBed.createComponent(RoleInfoButtonComponent);
    fixture.componentRef.setInput('roleName', 'Top');
    fixture.componentRef.setInput('explanation', explanation);
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: botão renderizado ao lado do papel.
  // Objetivo: nome acessível e title curtos, sem a explicação como descrição, e anúncio de diálogo.
  it('should expose a short accessible name without describing the whole explanation', () => {
    // Assert
    expect(button().getAttribute('title')).toBe('Explicação: Top');
    expect(button().getAttribute('aria-label')).toBe('Explicação: Top');
    expect(button().hasAttribute('aria-describedby')).toBe(false);
    expect(button().getAttribute('aria-haspopup')).toBe('dialog');
    expect(button().closest('[aria-hidden="true"]')).toBeNull();
  });

  // Cenário: clique ou toque no botão dentro de um contêiner clicável.
  // Objetivo: abrir a explicação sem propagar o clique.
  it('should open the explanation without propagating the click', () => {
    // Arrange
    const modalSpy = jest
      .spyOn(TestBed.inject(UiFeedbackHostService), 'modalAlert')
      .mockReturnValue(of(true));
    const parentClick = jest.fn();
    (fixture.nativeElement as HTMLElement).addEventListener('click', parentClick);

    // Act
    button().click();

    // Assert
    expect(modalSpy).toHaveBeenCalledWith({
      title: 'Top',
      message: explanation,
      icon: 'fa-solid fa-circle-info',
    });
    expect(parentClick).not.toHaveBeenCalled();
  });
});
