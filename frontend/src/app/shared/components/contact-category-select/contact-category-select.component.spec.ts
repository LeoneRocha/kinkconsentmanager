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
  let emitSpy: jest.SpyInstance;

  const bundles = { 'pt-BR': loadLocaleBundle('pt-BR'), 'en-US': loadLocaleBundle('en-US') };
  const langSignal = signal<keyof typeof bundles>('pt-BR');
  const text = (key: string): string => bundles[langSignal()].dict.ui[key] ?? key;

  const i18nServiceStub = {
    currentLang: langSignal,
    translateUi: text,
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

  beforeEach(async () => {
    langSignal.set('pt-BR');
    await TestBed.configureTestingModule({
      imports: [ContactCategorySelectComponent],
      providers: [
        { provide: I18nService, useValue: i18nServiceStub },
        { provide: QuestionTextService, useValue: questionTextStub },
        { provide: ChecklistCatalogService, useValue: { keyIndex: () => null } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ContactCategorySelectComponent);
    component = fixture.componentInstance;
    emitSpy = jest.spyOn(component.categoryChange, 'emit');
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
  });

  afterEach(() => {
    document.body.replaceChildren();
    jest.restoreAllMocks();
  });

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (): HTMLButtonElement =>
    host().querySelector<HTMLButtonElement>('button[role="combobox"]')!;
  const search = (): HTMLInputElement | null => host().querySelector<HTMLInputElement>('input');
  const options = (): HTMLElement[] =>
    Array.from(host().querySelectorAll<HTMLElement>('[role="option"]'));
  const option = (value: ContactSupportCategory): HTMLElement =>
    host().querySelector<HTMLElement>(`[data-category="${value}"]`)!;
  const values = (): (string | null)[] => options().map((o) => o.getAttribute('data-category'));
  const activeId = (): string | null => search()!.getAttribute('aria-activedescendant');

  async function setInput(name: string, value: unknown): Promise<void> {
    fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  async function openPanel(): Promise<void> {
    trigger().click();
    await fixture.whenStable();
  }

  async function type(value: string): Promise<void> {
    search()!.value = value;
    search()!.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }

  async function press(target: HTMLElement, key: string): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    await fixture.whenStable();
    return event;
  }

  it('should render a closed field with the placeholder and a named combobox', () => {
    // Cenário: componente montado sem categoria.
    // Objetivo: campo fechado, sem lista, com nome acessível formado por rótulo e valor.
    // Assert
    const [labelId, valueId] = trigger().getAttribute('aria-labelledby')!.split(' ');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().getAttribute('aria-controls')).toBeNull();
    expect(host().querySelector('[role="listbox"]')).toBeNull();
    expect(host().querySelector(`#${labelId}`)?.textContent?.trim()).toBe(
      text('contactCategoryGroupAriaLabel'),
    );
    expect(host().querySelector(`#${valueId}`)?.textContent?.trim()).toBe(
      text('contactCategoryPlaceholder'),
    );
  });

  it('should show the chosen category name and use the external label', async () => {
    // Cenário: categoria e rótulo externo informados.
    // Objetivo: exibir o nome escolhido e ligar o rótulo da página.
    // Act
    await setInput('groupLabelId', 'outer-label');
    await setInput('selectedCategory', ContactSupportCategory.Help);

    // Assert
    const [labelId, valueId] = trigger().getAttribute('aria-labelledby')!.split(' ');
    expect(labelId).toBe('outer-label');
    expect(host().querySelector(`#${valueId}`)?.textContent?.trim()).toBe(
      text('contactCategoryHelpLabel'),
    );
  });

  it('should open with all categories, focus the search and mark the chosen one', async () => {
    // Cenário: painel aberto com "Ajuda" escolhida.
    // Objetivo: busca focada, listbox ligada e opção escolhida marcada e ativa.
    // Arrange
    await setInput('selectedCategory', ContactSupportCategory.Help);

    // Act
    await openPanel();

    // Assert
    const listbox = host().querySelector('[role="listbox"]')!;
    const chosen = option(ContactSupportCategory.Help);
    expect(options()).toHaveLength(10);
    expect(document.activeElement).toBe(search());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-controls')).toBe(listbox.id);
    expect(search()!.getAttribute('aria-controls')).toBe(listbox.id);
    expect(activeId()).toBe(chosen.id);
    expect(chosen.getAttribute('aria-selected')).toBe('true');
    expect(chosen.querySelector('.contact-category-select__check app-icon')).not.toBeNull();
    expect(options().filter((o) => o.getAttribute('aria-selected') === 'true')).toHaveLength(1);
  });

  it('should emit, close and return focus when an option is clicked', async () => {
    // Cenário: escolha pelo ponteiro.
    // Objetivo: emitir o valor, fechar e focar o campo.
    // Arrange
    await openPanel();

    // Act
    option(ContactSupportCategory.TechnicalBug).click();
    await fixture.whenStable();

    // Assert
    expect(emitSpy).toHaveBeenCalledWith(ContactSupportCategory.TechnicalBug);
    expect(search()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it.each([
    ['the field again', () => trigger().click()],
    ['a click outside', () => document.body.click()],
    ['focus leaving', () => document.body.appendChild(document.createElement('button')).focus()],
  ])('should close without choosing on %s', async (_name, act) => {
    // Cenário: painel aberto e a pessoa desiste.
    // Objetivo: fechar sem alterar a escolha.
    // Arrange
    await openPanel();

    // Act
    act();
    await fixture.whenStable();

    // Assert
    expect(search()).toBeNull();
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should close on Tab without blocking the focus move', async () => {
    // Cenário: Tab dentro da busca.
    // Objetivo: fechar sem escolher e sem impedir o comportamento padrão.
    // Arrange
    await openPanel();

    // Act
    const event = await press(search()!, 'Tab');

    // Assert
    expect(event.defaultPrevented).toBe(false);
    expect(search()).toBeNull();
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it.each(['search', 'field'])(
    'should consume Escape from the %s and keep the choice',
    async (from) => {
      // Cenário: Esc com o painel aberto.
      // Objetivo: fechar, focar o campo e não deixar a tecla chegar a atalhos globais.
      // Arrange
      await openPanel();
      const outer = jest.fn();
      document.addEventListener('keydown', outer);

      // Act
      const event = await press(from === 'search' ? search()! : trigger(), 'Escape');

      // Assert
      document.removeEventListener('keydown', outer);
      expect(event.defaultPrevented).toBe(true);
      expect(outer).not.toHaveBeenCalled();
      expect(search()).toBeNull();
      expect(document.activeElement).toBe(trigger());
      expect(emitSpy).not.toHaveBeenCalled();
    },
  );

  it.each(['ArrowDown', 'ArrowUp'])('should open with %s', async (key) => {
    // Cenário: setas no campo fechado.
    // Objetivo: abrir sem escolher.
    // Act
    await press(trigger(), key);

    // Assert
    expect(search()).not.toBeNull();
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should move the active option with arrows and choose only on Enter', async () => {
    // Cenário: navegação por setas com volta nas pontas e Enter.
    // Objetivo: navegar não escolhe; Enter escolhe e não envia o formulário.
    // Arrange
    await openPanel();
    const ids = options().map((o) => o.id);

    // Act
    await press(search()!, 'ArrowUp');
    const wrappedUp = activeId();
    await press(search()!, 'ArrowDown');
    await press(search()!, 'ArrowDown');
    const second = activeId();
    const emittedWhileMoving = emitSpy.mock.calls.length;
    const enter = await press(search()!, 'Enter');

    // Assert
    expect(wrappedUp).toBe(ids[9]);
    expect(second).toBe(ids[1]);
    expect(emittedWhileMoving).toBe(0);
    expect(enter.defaultPrevented).toBe(true);
    expect(emitSpy).toHaveBeenCalledWith(CONTACT_SUPPORT_CATEGORIES[1].value);
    expect(search()).toBeNull();
  });

  it('should leave Home and End to the text cursor', async () => {
    // Cenário: Home e End na busca.
    // Objetivo: não interceptar as teclas.
    // Arrange
    await openPanel();

    // Act
    const home = await press(search()!, 'Home');
    const end = await press(search()!, 'End');

    // Assert
    expect(home.defaultPrevented).toBe(false);
    expect(end.defaultPrevented).toBe(false);
  });

  it.each([
    ['pt-BR', '  DUVIDA ', ContactSupportCategory.UsageQuestion],
    ['pt-BR', 'dúvida de', ContactSupportCategory.UsageQuestion],
    ['pt-BR', 'senha', ContactSupportCategory.AccountAccess],
    ['en-US', 'password', ContactSupportCategory.AccountAccess],
  ] as const)(
    'should filter by title or description in %s with "%s"',
    async (lang, query, expected) => {
      // Cenário: busca com acento, sem acento, com espaços e por descrição.
      // Objetivo: encontrar no idioma atual.
      // Arrange
      langSignal.set(lang);
      await openPanel();

      // Act
      await type(query);

      // Assert
      expect(values()).toEqual([expected]);
      expect(activeId()).toBe(options()[0].id);
    },
  );

  it('should announce an empty search and reopen with a clean one', async () => {
    // Cenário: busca sem resultado, Enter e nova abertura.
    // Objetivo: aviso em região de status, nada escolhido e busca zerada ao reabrir.
    // Arrange
    await openPanel();
    const status = host().querySelector('[role="status"]')!;

    // Act
    await type('zzz');
    await press(search()!, 'ArrowDown');
    await press(search()!, 'Enter');

    // Assert
    expect(status.textContent?.trim()).toBe(text('contactCategoryNoResults'));
    expect(options()).toHaveLength(0);
    expect(activeId()).toBeNull();
    expect(emitSpy).not.toHaveBeenCalled();

    // Act
    await press(search()!, 'Escape');
    await openPanel();

    // Assert
    expect(search()!.value).toBe('');
    expect(options()).toHaveLength(10);
  });

  it('should hide excluded categories, including from the search', async () => {
    // Cenário: duas categorias excluídas.
    // Objetivo: não listar nem encontrar.
    // Arrange
    await setInput('excludedCategories', [
      ContactSupportCategory.PartnershipPress,
      ContactSupportCategory.Other,
    ]);

    // Act
    await openPanel();
    const listed = values();
    await type(text('contactCategoryOtherLabel'));

    // Assert
    expect(listed).toHaveLength(8);
    expect(listed).not.toContain(ContactSupportCategory.PartnershipPress);
    expect(values()).not.toContain(ContactSupportCategory.Other);
  });

  it('should close when disabled, not reopen by itself and ignore interaction', async () => {
    // Cenário: envio começa com o painel aberto.
    // Objetivo: fechar, bloquear abertura e não reabrir ao reabilitar.
    // Arrange
    await openPanel();

    // Act
    await setInput('disabled', true);
    await openPanel();
    await press(trigger(), 'ArrowDown');

    // Assert
    expect(search()).toBeNull();
    expect(trigger().disabled).toBe(true);

    // Act
    await setInput('disabled', false);

    // Assert
    expect(search()).toBeNull();
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should expose error and required state', async () => {
    // Cenário: campo obrigatório com erro.
    // Objetivo: aria-invalid, aria-required e aria-describedby no campo.
    // Act
    await setInput('required', true);
    await setInput('errorId', 'contact-category-error');

    // Assert
    expect(trigger().getAttribute('aria-required')).toBe('true');
    expect(trigger().getAttribute('aria-invalid')).toBe('true');
    expect(trigger().getAttribute('aria-describedby')).toBe('contact-category-error');
  });

  it('should use different ids on each instance', async () => {
    // Cenário: duas instâncias na mesma tela.
    // Objetivo: IDs sem colisão.
    // Act
    const other = TestBed.createComponent(ContactCategorySelectComponent);
    await other.whenStable();

    // Assert
    expect(other.nativeElement.querySelector('button').getAttribute('aria-labelledby')).not.toBe(
      trigger().getAttribute('aria-labelledby'),
    );
  });

  it('should focus the field through the public method', () => {
    // Cenário: a página pede foco no campo inválido.
    // Objetivo: focar o campo fechado.
    // Act
    component.focus();

    // Assert
    expect(document.activeElement).toBe(trigger());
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

    expect(Object.values(ContactSupportCategory)).toEqual(backendValues);
    expect(CONTACT_SUPPORT_CATEGORIES.map((item) => item.value)).toEqual(backendValues);
  });
});
