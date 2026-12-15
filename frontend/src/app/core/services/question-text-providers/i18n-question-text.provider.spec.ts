import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { I18nQuestionTextProvider } from './i18n-question-text.provider';
import { buildQuestionTextKey, getQuestionTextFallback } from './question-text-provider.contract';

describe('I18nQuestionTextProvider', () => {
  let provider: I18nQuestionTextProvider;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      items: { item_a: { label: 'Pergunta {{n}}' } },
    });
    translate.setTranslation('en-US', {
      items: { item_a: { label: 'Question {{n}}' }, item_b: { label: 'Only EN' } },
    });
    provider = TestBed.inject(I18nQuestionTextProvider);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  // Cenário: chave presente no idioma pedido, com interpolação.
  // Objetivo: Resolver o texto no idioma exato solicitado.
  it('should resolve text in the requested language with interpolation', () => {
    // Act / Assert
    expect(provider.kind).toBe('i18n');
    expect(provider.resolveSync('items.item_a.label', 'pt-BR', { n: 1 })).toBe('Pergunta 1');
    expect(provider.resolveSync('items.item_a.label', 'en-US', { n: 2 })).toBe('Question 2');
  });

  // Cenário: chave ausente no idioma pedido.
  // Objetivo: Devolver null sem aplicar fallback interno (a cadeia é do QuestionTextService).
  it('should return null when the requested language lacks the key', () => {
    // Act / Assert
    expect(provider.resolveSync('items.item_b.label', 'pt-BR')).toBeNull();
    expect(provider.resolveSync('items.item_b.label', 'en-US')).toBe('Only EN');
    expect(provider.resolveSync('items.unknown.label', 'en-US')).toBeNull();
  });

  // Cenário: versão assíncrona do provider.
  // Objetivo: Garantir que resolve emita o mesmo valor da leitura síncrona.
  it('should emit the same value through resolve', async () => {
    // Act
    const value = await firstValueFrom(provider.resolve('items.item_a.label', 'pt-BR', { n: 3 }));
    const missing = await firstValueFrom(provider.resolve('items.none.label', 'pt-BR'));

    // Assert
    expect(value).toBe('Pergunta 3');
    expect(missing).toBeNull();
  });

  // Cenário: helpers do contrato.
  // Objetivo: Garantir os padrões de chave e as regras de fallback por campo.
  it('should build qualified keys and field fallbacks from the contract', () => {
    // Act / Assert
    expect(buildQuestionTextKey('groupTitle', 'g')).toBe('groups.g.title');
    expect(buildQuestionTextKey('groupDescription', 'g')).toBe('groups.g.description');
    expect(buildQuestionTextKey('questionLabel', 'i')).toBe('items.i.label');
    expect(buildQuestionTextKey('questionHelp', 'i')).toBe('items.i.tooltip');
    expect(buildQuestionTextKey('optionLabel', 'o')).toBe('options.o');
    expect(getQuestionTextFallback('groupTitle', 'g')).toBe('g');
    expect(getQuestionTextFallback('groupDescription', 'g')).toBe('');
    expect(getQuestionTextFallback('questionHelp', 'i')).toBe('');
  });
});
