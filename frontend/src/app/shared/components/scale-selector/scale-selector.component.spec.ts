import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { UiFeedbackHostService } from '../../../core/services';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ScaleId, ScaleOption } from '../../../core/models';
import { ScaleSelectorComponent } from './scale-selector.component';
import { ChecklistScaleLevelType, scaleLevelToLegacyKey } from '../../../core/models/enums';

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

const MOCK_LABELS: Readonly<Record<string, string>> = {
  hard_limit: 'Limite Rígido',
  soft_limit: 'Limite Flexível',
  curious: 'Curioso',
  enjoy: 'Gosto',
  favorite: 'Favorito',
};

describe('ScaleSelectorComponent', () => {
  let fixture: ComponentFixture<ScaleSelectorComponent>;
  let component: ScaleSelectorComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScaleSelectorComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ScaleSelectorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('scaleLabels', MOCK_LABELS);
    fixture.componentRef.setInput('roleTitle', 'Dando');
    await fixture.whenStable();
  });

  it('should render all 5 options with icons, aria-labels, and radiogroup role', () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const radiogroup = hostEl.querySelector('[role="radiogroup"]');
    expect(radiogroup).not.toBeNull();
    expect(radiogroup?.getAttribute('aria-label')).toBe('Dando');

    const buttons = hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]');
    expect(buttons).toHaveLength(5);

    MOCK_SCALES.forEach((scale, index) => {
      const btn = buttons[index];
      expect(btn.getAttribute('aria-label')).toBe(MOCK_LABELS[scaleLevelToLegacyKey(scale.id)]);
      const iconEl = btn.querySelector('i');
      expect(iconEl).not.toBeNull();
      for (const cls of scale.icon.split(' ')) {
        expect(iconEl?.classList.contains(cls)).toBe(true);
      }
    });
  });

  it('should emit selected ScaleId when an unselected option is clicked', () => {
    const emitSpy = jest.fn<void, [ScaleId | undefined]>();
    component.scaleChange.subscribe(emitSpy);

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="radio"]',
    );
    buttons[3].click();

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith(ChecklistScaleLevelType.Enjoy);
  });

  it('should emit undefined when clicking the currently selected scale', async () => {
    fixture.componentRef.setInput('selectedScale', ChecklistScaleLevelType.Curious);
    await fixture.whenStable();

    const emitSpy = jest.fn<void, [ScaleId | undefined]>();
    component.scaleChange.subscribe(emitSpy);

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="radio"]',
    );
    buttons[2].click();

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith(undefined);
  });

  // Cenário: escala NotApplicable (valor 0) como primeira opção, selecionada e depois clicada de novo.
  // Objetivo: o 0 é um valor válido: marca aria-checked, emite 0 ao selecionar e `undefined` ao desmarcar.
  it('should select, emit and unselect the NotApplicable scale (0)', async () => {
    const withZero: readonly ScaleOption[] = [
      {
        id: ChecklistScaleLevelType.NotApplicable,
        order: 0,
        color: '#9E9E9E',
        contrastColor: '#111827',
        icon: 'pi pi-minus',
      },
      ...MOCK_SCALES,
    ];
    fixture.componentRef.setInput('scales', withZero);
    await fixture.whenStable();
    const emitSpy = jest.fn<void, [ScaleId | undefined]>();
    component.scaleChange.subscribe(emitSpy);
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="radio"]',
    );

    buttons[0].click();
    expect(emitSpy).toHaveBeenLastCalledWith(ChecklistScaleLevelType.NotApplicable);

    fixture.componentRef.setInput('selectedScale', ChecklistScaleLevelType.NotApplicable);
    await fixture.whenStable();
    expect(buttons[0].getAttribute('aria-checked')).toBe('true');
    expect(buttons[0].getAttribute('tabindex')).toBe('0');

    buttons[0].click();
    expect(emitSpy).toHaveBeenLastCalledWith(undefined);
  });

  it('should ignore clicks when disabled is true', async () => {
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();

    const emitSpy = jest.fn<void, [ScaleId | undefined]>();
    component.scaleChange.subscribe(emitSpy);

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="radio"]',
    );
    expect(buttons[0].disabled).toBe(true);
    buttons[0].click();

    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should set aria-checked="true" only on the selected button', async () => {
    fixture.componentRef.setInput('selectedScale', ChecklistScaleLevelType.Favorite);
    await fixture.whenStable();

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="radio"]',
    );

    expect(buttons[0].getAttribute('aria-checked')).toBe('false');
    expect(buttons[1].getAttribute('aria-checked')).toBe('false');
    expect(buttons[2].getAttribute('aria-checked')).toBe('false');
    expect(buttons[3].getAttribute('aria-checked')).toBe('false');
    expect(buttons[4].getAttribute('aria-checked')).toBe('true');
    expect(buttons[4].classList.contains('scale-selector__btn--selected')).toBe(true);
  });

  it('should support ArrowRight, ArrowLeft, ArrowUp, and ArrowDown keyboard navigation', () => {
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[role="radio"]',
    );

    buttons[0].focus();
    expect(document.activeElement).toBe(buttons[0]);

    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(buttons[1]);

    buttons[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(buttons[2]);

    buttons[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(document.activeElement).toBe(buttons[1]);

    buttons[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(buttons[0]);

    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(document.activeElement).toBe(buttons[4]);
  });

  it('should apply compact modifier class when compact is true', async () => {
    fixture.componentRef.setInput('compact', true);
    await fixture.whenStable();

    const rootEl = (fixture.nativeElement as HTMLElement).querySelector('.scale-selector');
    expect(rootEl?.classList.contains('scale-selector--compact')).toBe(true);
  });

  // Cenário: roleTooltip informado para o rótulo do papel.
  // Objetivo: o atributo title exibe a legenda explicativa em vez de repetir apenas o rótulo curto.
  it('should display roleTooltip as title on the role label when provided', async () => {
    const tooltip = 'Top (Ativo/Executor): papel físico e técnico na prática.';
    fixture.componentRef.setInput('roleTitle', 'Top');
    fixture.componentRef.setInput('roleTooltip', tooltip);
    await fixture.whenStable();

    const roleEl = (fixture.nativeElement as HTMLElement).querySelector('.scale-selector__role');
    expect(roleEl?.textContent?.trim()).toBe('Top');
    expect(roleEl?.getAttribute('title')).toBe(tooltip);
  });

  // Cenário: papel com explicação; clique no botão de informação ao lado do nome.
  // Objetivo: abrir a explicação sem responder a escala.
  it('should explain the role from the info button without answering', async () => {
    // Arrange
    const modalSpy = jest
      .spyOn(TestBed.inject(UiFeedbackHostService), 'modalAlert')
      .mockReturnValue(of(true));
    const emitted = jest.fn();
    component.scaleChange.subscribe(emitted);
    fixture.componentRef.setInput('roleTooltip', 'Explicação do papel.');
    await fixture.whenStable();

    // Act
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('app-role-info-button button')
      ?.click();

    // Assert
    expect(modalSpy).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Dando', message: 'Explicação do papel.' }),
    );
    expect(emitted).not.toHaveBeenCalled();
  });

  // Cenário: ícones das opções da escala.
  // Objetivo: cada um tem tooltip e title com o nome da opção e o clique continua respondendo.
  it('should give every option a tooltip with its name and keep the click answering', async () => {
    // Arrange
    const modalSpy = jest.spyOn(TestBed.inject(UiFeedbackHostService), 'modalAlert');
    const emitted = jest.fn();
    component.scaleChange.subscribe(emitted);
    const options = fixture.debugElement.queryAll(By.css('button[role="radio"]'));

    // Act
    options[0].nativeElement.click();

    // Assert
    for (const option of options) {
      expect(option.injector.get(MatTooltip).message).toBe(option.nativeElement.title);
    }
    expect(emitted).toHaveBeenCalledTimes(1);
    expect(modalSpy).not.toHaveBeenCalled();
  });

  // Cenário: Simplificada com três botões e o papel gravado em 0.
  // Objetivo: sem quarto botão, o texto "Não se aplica" aparece junto ao papel.
  it('should show the not applicable label next to the role when 0 is not a button', async () => {
    // Arrange
    fixture.componentRef.setInput('scaleLabels', {
      ...MOCK_LABELS,
      not_applicable: 'Not applicable',
    });
    fixture.componentRef.setInput('selectedScale', ChecklistScaleLevelType.NotApplicable);
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;

    // Assert
    expect(hostEl.querySelectorAll('button[role="radio"]')).toHaveLength(5);
    expect(hostEl.querySelector('.scale-selector__not-applicable')?.textContent?.trim()).toBe(
      'Not applicable',
    );
  });

  // Cenário: o 0 é botão, como na Mínima e na Completa.
  // Objetivo: o texto extra não aparece; o botão do 0 permanece.
  it('should keep 0 as a button and hide the extra not applicable text', async () => {
    // Arrange
    const withZero: readonly ScaleOption[] = [
      {
        id: ChecklistScaleLevelType.NotApplicable,
        order: 0,
        color: '#9E9E9E',
        contrastColor: '#111827',
        icon: 'pi pi-minus',
      },
      ...MOCK_SCALES,
    ];
    fixture.componentRef.setInput('scales', withZero);
    fixture.componentRef.setInput('scaleLabels', {
      ...MOCK_LABELS,
      not_applicable: 'N/A',
    });
    fixture.componentRef.setInput('selectedScale', ChecklistScaleLevelType.NotApplicable);
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;

    // Assert
    expect(hostEl.querySelectorAll('button[role="radio"]')).toHaveLength(6);
    expect(hostEl.querySelector('.scale-selector__not-applicable')).toBeNull();
  });

  // Cenário: Simplificada com três botões e edições com mais níveis.
  // Objetivo: só o trio fica preso numa linha.
  it.each([
    [3, true],
    [5, false],
  ])('should keep %s options on one line: %s', async (count, expected) => {
    // Arrange
    fixture.componentRef.setInput('scales', fixture.componentInstance.scales().slice(0, count));

    // Act
    await fixture.whenStable();

    // Assert
    const group = (fixture.nativeElement as HTMLElement).querySelector('.scale-selector__group');
    expect(group?.classList.contains('scale-selector__group--trio')).toBe(expected);
  });
});
