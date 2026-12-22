import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService, TranslationObject } from '@ngx-translate/core';
import { firstValueFrom, Observable, of } from 'rxjs';
import { I18nService } from './i18n.service';
import {
  QUESTION_TEXT_PROVIDERS,
  QUESTION_TEXT_SOURCE,
  QuestionTextProvider,
} from './question-text-providers/question-text-provider.contract';
import { QuestionTextService } from './question-text.service';

const PT_BR = {
  groups: { grp_a: { title: 'Grupo A', description: 'Descrição A' } },
  items: { item_a: { label: 'Pergunta A', tooltip: 'Ajuda A' } },
  options: { opt_a: 'Opção A' },
};

const EN_US = {
  groups: { grp_a: { title: 'Group A', description: 'Description A' } },
  items: {
    item_a: { label: 'Question A', tooltip: 'Help A' },
    item_en_only: { label: 'English only question' },
  },
  options: { opt_a: 'Option A' },
};

const ES_ES = {
  groups: { grp_a: { title: 'Grupo A ES', description: 'Descripción A' } },
  items: { item_a: { label: 'Pregunta A', tooltip: 'Ayuda A' } },
  options: { opt_a: 'Opción A' },
};

class FakeProvider implements QuestionTextProvider {
  readonly kind = 'translation-service' as const;
  readonly preloadSpy = jest.fn<Observable<void>, [readonly string[], string]>(() => of(undefined));

  resolveSync(textKey: string, language: string): string | null {
    return textKey.startsWith('items.') ? `[${language}] ${textKey}` : null;
  }

  resolve(textKey: string, language: string): Observable<string | null> {
    return of(this.resolveSync(textKey, language));
  }

  preload(textKeys: readonly string[], language: string): Observable<void> {
    return this.preloadSpy(textKeys, language);
  }
}

function seedTranslations(translate: TranslateService): void {
  translate.setTranslation('pt-BR', PT_BR);
  translate.setTranslation('en-US', EN_US);
  translate.setTranslation('es-ES', ES_ES);
}

describe('QuestionTextService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  describe('with the default i18n provider', () => {
    let service: QuestionTextService;
    let i18n: I18nService;

    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
      });
      seedTranslations(TestBed.inject(TranslateService));
      i18n = TestBed.inject(I18nService);
      service = TestBed.inject(QuestionTextService);
    });

    // Cenário: idioma atual pt-BR com todas as traduções presentes.
    // Objetivo: Resolver grupo, pergunta, ajuda e opção pela languageStringKey.
    it('should resolve group, question and option texts by languageStringKey', () => {
      // Act / Assert
      expect(service.groupTitle('grp_a')).toBe('Grupo A');
      expect(service.groupDescription({ languageStringKey: 'grp_a' })).toBe('Descrição A');
      expect(service.questionLabel('item_a')).toBe('Pergunta A');
      expect(service.questionHelp({ languageStringKey: 'item_a' })).toBe('Ajuda A');
      expect(service.optionLabel('opt_a')).toBe('Opção A');
    });

    // Cenário: orderLanguage definido só em pt-BR; en-US e es-ES não o definem para o grupo.
    // Objetivo: groupOrderLanguage lê apenas o idioma atual, sem cair no idioma padrão.
    it('should resolve groupOrderLanguage from the current language only', () => {
      // Arrange
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('pt-BR', {
        ...PT_BR,
        groups: { grp_a: { title: 'Grupo A', orderLanguage: 7 } },
      } as unknown as TranslationObject);
      translate.setTranslation('en-US', {
        ...EN_US,
        groups: { grp_a: { title: 'Group A', orderLanguage: 2 } },
      } as unknown as TranslationObject);
      expect(service.groupOrderLanguage('grp_a')).toBe(7);

      // Act
      i18n.setLanguage('es-ES');

      // Assert
      expect(service.groupOrderLanguage({ languageStringKey: 'grp_a' })).toBeNull();
    });

    // Cenário: troca de idioma em tempo de execução.
    // Objetivo: Garantir que o serviço reaja ao signal de idioma, inclusive em computed.
    it('should react to language changes', () => {
      // Arrange
      const reactive = service.textSignal('items.item_a.label');
      expect(reactive()).toBe('Pergunta A');

      // Act
      i18n.setLanguage('es-ES');

      // Assert
      expect(service.questionLabel('item_a')).toBe('Pregunta A');
      expect(reactive()).toBe('Pregunta A');
      expect(service.optionLabel('opt_a')).toBe('Opción A');
    });

    // Cenário: pergunta sem tradução em pt-BR, mas com tradução no idioma padrão (en-US).
    // Objetivo: Cair para o idioma padrão antes de cair para a chave.
    it('should fall back to the default language when the current language has no text', () => {
      // Act / Assert
      expect(service.questionLabel('item_en_only')).toBe('English only question');
    });

    // Cenário: chave inexistente em qualquer idioma.
    // Objetivo: Cair para a languageStringKey nos campos obrigatórios e para vazio nos opcionais.
    it('should fall back to the languageStringKey, or empty for optional fields', () => {
      // Act / Assert
      expect(service.groupTitle('grp_missing')).toBe('grp_missing');
      expect(service.questionLabel('item_missing')).toBe('item_missing');
      expect(service.optionLabel('opt_missing')).toBe('opt_missing');
      expect(service.groupDescription('grp_missing')).toBe('');
      expect(service.questionHelp('item_en_only')).toBe('');
      expect(service.text('items.item_missing.label')).toBe('items.item_missing.label');
    });

    // Cenário: consulta sem fallback de campo.
    // Objetivo: tryText/tryField devolvem null quando nenhum idioma tem o texto.
    it('should return null from tryText and tryField when no text exists', () => {
      // Act / Assert
      expect(service.tryText('items.item_missing.label')).toBeNull();
      expect(service.tryField('optionLabel', 'opt_missing')).toBeNull();
      expect(service.tryField('optionLabel', 'opt_a')).toBe('Opção A');
    });

    // Cenário: provider i18n não tem pré-carregamento remoto.
    // Objetivo: preload resolver sem erro.
    it('should complete preload without a remote provider', async () => {
      // Act
      const result = await firstValueFrom(service.preload(['item_a']));

      // Assert
      expect(result).toBeUndefined();
    });
  });

  describe('with a fake provider registered through the token', () => {
    let fake: FakeProvider;
    let service: QuestionTextService;

    beforeEach(() => {
      fake = new FakeProvider();
    });

    // Cenário: fonte configurada para 'translation-service' com provider fake no token.
    // Objetivo: Garantir que o serviço escolha o provider pela fonte e use o idioma atual.
    it('should use the provider matching the configured source', () => {
      // Arrange
      TestBed.configureTestingModule({
        providers: [
          provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
          { provide: QUESTION_TEXT_PROVIDERS, useValue: [fake] },
          { provide: QUESTION_TEXT_SOURCE, useValue: 'translation-service' },
        ],
      });
      service = TestBed.inject(QuestionTextService);

      // Act / Assert
      expect(service.questionLabel('item_a')).toBe('[pt-BR] items.item_a.label');
      expect(service.groupTitle('grp_a')).toBe('grp_a');
    });

    // Cenário: provider remoto com pré-carregamento.
    // Objetivo: Garantir que preload delegue ao provider ativo com o idioma atual.
    it('should delegate preload to the active provider', async () => {
      // Arrange
      TestBed.configureTestingModule({
        providers: [
          provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
          { provide: QUESTION_TEXT_PROVIDERS, useValue: [fake] },
          { provide: QUESTION_TEXT_SOURCE, useValue: 'translation-service' },
        ],
      });
      service = TestBed.inject(QuestionTextService);

      // Act
      await firstValueFrom(service.preload(['item_a', 'item_b']));
      await firstValueFrom(service.preload([]));

      // Assert
      expect(fake.preloadSpy).toHaveBeenCalledTimes(1);
      expect(fake.preloadSpy).toHaveBeenCalledWith(['item_a', 'item_b'], 'pt-BR');
    });

    // Cenário: nenhum provider registrado para a fonte ativa (padrão i18n, token só com o fake).
    // Objetivo: Cair para a chave sem lançar erro.
    it('should fall back to the key when no provider matches the active source', () => {
      // Arrange
      TestBed.configureTestingModule({
        providers: [
          provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
          { provide: QUESTION_TEXT_PROVIDERS, useValue: [fake] },
        ],
      });
      service = TestBed.inject(QuestionTextService);

      // Act / Assert
      expect(service.questionLabel('item_a')).toBe('item_a');
      expect(service.tryText('items.item_a.label')).toBeNull();
    });
  });
});
