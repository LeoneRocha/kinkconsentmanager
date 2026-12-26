import * as fs from 'node:fs';
import * as path from 'node:path';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistCatalogService } from '../../../core/services/checklist-catalog.service';
import { I18nService } from '../../../core/services/i18n.service';
import { QuestionTextService } from '../../../core/services/question-text.service';
import { loadLocaleBundle } from '../../../core/testing/i18n-bundles.fixtures';
import {
  CONTACT_SUPPORT_CATEGORIES,
  ContactCategorySelectComponent,
  ContactSupportCategory,
} from './index';

describe('ContactCategorySelectComponent', () => {
  let fixture: ComponentFixture<ContactCategorySelectComponent>;
  let component: ContactCategorySelectComponent;

  const ptBundle = loadLocaleBundle('pt-BR');

  const i18nServiceStub = {
    currentLang: signal('pt-BR'),
    translateUi: (key: string) => ptBundle.dict.ui[key] ?? key,
    translateProfile: (key: string) => key,
    getScaleLabel: (key: string) => key,
  };

  const questionTextStub = {
    groupTitle: (key: string) => key,
    groupDescription: (key: string) => key,
    questionLabel: (key: string) => key,
    questionHelp: (key: string) => key,
    optionLabel: (key: string) => key,
  };

  const catalogStub = {
    keyIndex: () => null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContactCategorySelectComponent],
      providers: [
        { provide: I18nService, useValue: i18nServiceStub },
        { provide: QuestionTextService, useValue: questionTextStub },
        { provide: ChecklistCatalogService, useValue: catalogStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ContactCategorySelectComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should render all 10 categories with none selected initially and a single tab stop', () => {
    // Cenário: componente montado sem categoria pré-selecionada.
    // Objetivo: exibir os 10 cartões no radiogroup, nenhum marcado e apenas o primeiro com tabindex="0".
    const hostEl = fixture.nativeElement as HTMLElement;
    const radiogroup = hostEl.querySelector('[role="radiogroup"]');
    const radios = Array.from(hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));

    expect(radiogroup).not.toBeNull();
    expect(radios).toHaveLength(10);
    expect(radios.every((btn) => btn.getAttribute('aria-checked') === 'false')).toBe(true);
    expect(radios.filter((btn) => btn.getAttribute('tabindex') === '0')).toHaveLength(1);
    expect(radios[0].getAttribute('tabindex')).toBe('0');
  });

  it('should emit categoryChange when clicking a category card', () => {
    // Cenário: usuário clica na categoria "Erro técnico".
    // Objetivo: emitir o valor enum snake_case correspondente.
    const emitSpy = jest.spyOn(component.categoryChange, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const bugButton = hostEl.querySelector<HTMLButtonElement>(
      `button[data-category="${ContactSupportCategory.TechnicalBug}"]`,
    );

    bugButton?.click();

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith(ContactSupportCategory.TechnicalBug);
  });

  it('should mark the selected category and move tabindex="0" to it', async () => {
    // Cenário: categoria "Ajuda" selecionada via input.
    // Objetivo: atualizar aria-checked e o roaming tabindex para o botão selecionado.
    fixture.componentRef.setInput('selectedCategory', ContactSupportCategory.Help);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const radios = Array.from(hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
    const helpBtn = hostEl.querySelector<HTMLButtonElement>(
      `button[data-category="${ContactSupportCategory.Help}"]`,
    );

    expect(helpBtn?.getAttribute('aria-checked')).toBe('true');
    expect(helpBtn?.getAttribute('tabindex')).toBe('0');
    expect(radios.filter((btn) => btn.getAttribute('tabindex') === '0')).toHaveLength(1);
  });

  it('should cycle forward and emit on ArrowDown and ArrowRight', () => {
    // Cenário: foco no último item do radiogroup e teclas ArrowDown/ArrowRight.
    // Objetivo: circular para o primeiro item, mover foco e emitir categoryChange.
    const emitSpy = jest.spyOn(component.categoryChange, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const radios = Array.from(hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
    const focusFirstSpy = jest.spyOn(radios[0], 'focus');
    const focusSecondSpy = jest.spyOn(radios[1], 'focus');

    radios[9].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

    expect(focusFirstSpy).toHaveBeenCalledTimes(1);
    expect(focusSecondSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenNthCalledWith(1, CONTACT_SUPPORT_CATEGORIES[0].value);
    expect(emitSpy).toHaveBeenNthCalledWith(2, CONTACT_SUPPORT_CATEGORIES[1].value);
  });

  it('should cycle backward and emit on ArrowUp and ArrowLeft', () => {
    // Cenário: foco no primeiro item e teclas ArrowUp/ArrowLeft.
    // Objetivo: circular para o último item e depois para o penúltimo, emitindo as seleções.
    const emitSpy = jest.spyOn(component.categoryChange, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const radios = Array.from(hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
    const focusLastSpy = jest.spyOn(radios[9], 'focus');
    const focusPrevSpy = jest.spyOn(radios[8], 'focus');

    radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    radios[9].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));

    expect(focusLastSpy).toHaveBeenCalledTimes(1);
    expect(focusPrevSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenNthCalledWith(1, CONTACT_SUPPORT_CATEGORIES[9].value);
    expect(emitSpy).toHaveBeenNthCalledWith(2, CONTACT_SUPPORT_CATEGORIES[8].value);
  });

  it('should jump to first and last items on Home and End', () => {
    // Cenário: foco em um item intermediário e uso das teclas Home e End.
    // Objetivo: focar e selecionar o primeiro e o último item disponíveis.
    const emitSpy = jest.spyOn(component.categoryChange, 'emit');
    const hostEl = fixture.nativeElement as HTMLElement;
    const radios = Array.from(hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
    const focusFirstSpy = jest.spyOn(radios[0], 'focus');
    const focusLastSpy = jest.spyOn(radios[9], 'focus');

    radios[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    radios[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));

    expect(focusFirstSpy).toHaveBeenCalledTimes(1);
    expect(focusLastSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenNthCalledWith(1, CONTACT_SUPPORT_CATEGORIES[0].value);
    expect(emitSpy).toHaveBeenNthCalledWith(2, CONTACT_SUPPORT_CATEGORIES[9].value);
  });

  it('should hide excluded categories', async () => {
    // Cenário: duas categorias são excluídas via input.
    // Objetivo: renderizar apenas as 8 categorias restantes.
    fixture.componentRef.setInput('excludedCategories', [
      ContactSupportCategory.PartnershipPress,
      ContactSupportCategory.Other,
    ]);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const radios = hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]');

    expect(radios).toHaveLength(8);
    expect(
      hostEl.querySelector(`button[data-category="${ContactSupportCategory.PartnershipPress}"]`),
    ).toBeNull();
    expect(
      hostEl.querySelector(`button[data-category="${ContactSupportCategory.Other}"]`),
    ).toBeNull();
  });

  it('should disable interactions when disabled is true', async () => {
    // Cenário: seletor desabilitado.
    // Objetivo: marcar botões como disabled, aria-disabled="true" no grupo e não emitir eventos.
    const emitSpy = jest.spyOn(component.categoryChange, 'emit');
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const radiogroup = hostEl.querySelector('[role="radiogroup"]');
    const radios = Array.from(hostEl.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));

    radios[0].click();
    radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

    expect(radiogroup?.getAttribute('aria-disabled')).toBe('true');
    expect(radios.every((btn) => btn.disabled)).toBe(true);
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should bind aria-describedby and aria-invalid when errorId is provided', async () => {
    // Cenário: erro de validação associado ao seletor.
    // Objetivo: expor aria-describedby e aria-invalid="true" no radiogroup.
    fixture.componentRef.setInput('errorId', 'contact-category-error');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const radiogroup = hostEl.querySelector('[role="radiogroup"]');

    expect(radiogroup?.getAttribute('aria-describedby')).toBe('contact-category-error');
    expect(radiogroup?.getAttribute('aria-invalid')).toBe('true');
  });

  it('should render native select layout and emit on change', async () => {
    // Cenário: layout alterado para "select" com erro associado.
    // Objetivo: renderizar <select> acessível com 10 opções válidas mais placeholder e emitir seleção.
    const emitSpy = jest.spyOn(component.categoryChange, 'emit');
    fixture.componentRef.setInput('layout', 'select');
    fixture.componentRef.setInput('errorId', 'native-category-error');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const selectEl = hostEl.querySelector<HTMLSelectElement>('select');

    expect(selectEl).not.toBeNull();
    expect(selectEl?.options).toHaveLength(11);
    expect(selectEl?.getAttribute('aria-describedby')).toBe('native-category-error');
    expect(selectEl?.getAttribute('aria-invalid')).toBe('true');

    if (selectEl) {
      selectEl.value = ContactSupportCategory.PrivacyLgpd;
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith(ContactSupportCategory.PrivacyLgpd);
  });

  it('should keep frontend enum values synchronized with backend ContactSupportCategory.cs', () => {
    // Cenário: contrato JSON snake_case compartilhado entre frontend e backend.
    // Objetivo: garantir que a lista de valores do enum TS seja idêntica à do enum C#.
    const backendEnumPath = path.resolve(
      __dirname,
      '../../../../../../backend/Core/KinkConsentManager.Core/Domain/Enums/ContactSupportCategory.cs',
    );
    const csharpSource = fs.readFileSync(backendEnumPath, 'utf8');
    const backendValues = Array.from(
      csharpSource.matchAll(/\[JsonStringEnumMemberName\("([^"]+)"\)\]/g),
      (match) => match[1],
    );
    const frontendValues = Object.values(ContactSupportCategory);

    expect(frontendValues).toEqual(backendValues);
    expect(CONTACT_SUPPORT_CATEGORIES.map((item) => item.value)).toEqual(backendValues);
  });
});
