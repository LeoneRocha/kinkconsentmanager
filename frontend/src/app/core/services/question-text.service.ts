import { computed, inject, Injectable, Signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ChecklistOrderingContext } from '../utils/question-order.helpers';
import { I18nService } from './i18n.service';
import { I18nQuestionTextProvider } from './question-text-providers/i18n-question-text.provider';
import {
  buildGroupOrderLanguageKey,
  buildQuestionTextKey,
  DEFAULT_QUESTION_TEXT_LANGUAGE,
  getQuestionTextFallback,
  QUESTION_TEXT_PROVIDERS,
  QUESTION_TEXT_SOURCE,
  QuestionTextField,
  QuestionTextParams,
  QuestionTextProvider,
  QuestionTextSubject,
} from './question-text-providers/question-text-provider.contract';

/**
 * Orquestrador dos textos de grupos, perguntas e opções do catálogo (D-24).
 *
 * Leitura síncrona e reativa (D9): os métodos leem o signal de idioma do `I18nService`, então
 * podem ser chamados em `computed`, `effect` e templates sob OnPush. Cadeia de fallback:
 * idioma atual, idioma padrão e, por fim, a própria `languageStringKey` (ou vazio nos campos
 * opcionais, como descrição de grupo e dica de pergunta).
 */
@Injectable({ providedIn: 'root' })
export class QuestionTextService {
  private readonly i18n = inject(I18nService);
  /** Providers de texto disponíveis; por padrão, apenas o baseado em i18n. */
  private readonly providers: readonly QuestionTextProvider[] = inject(QUESTION_TEXT_PROVIDERS, {
    optional: true,
  }) ?? [inject(I18nQuestionTextProvider)];
  /** Origem ativa dos textos, usada para escolher o provider. */
  private readonly source = inject(QUESTION_TEXT_SOURCE);

  /**
   * Resolve uma chave de texto qualificada (ex.: `groups.<languageStringKey>.title`) pela cadeia
   * de fallback. Retorna a própria chave quando nenhum provider tem o texto.
   */
  text(textKey: string, params?: QuestionTextParams): string {
    return this.tryText(textKey, params) ?? textKey;
  }

  /** Versão em `Signal` de `text`, reavaliada a cada troca de idioma. */
  textSignal(textKey: string, params?: QuestionTextParams): Signal<string> {
    return computed(() => this.text(textKey, params));
  }

  /** Como `text`, mas devolve `null` quando nenhum provider tem o texto. */
  tryText(textKey: string, params?: QuestionTextParams): string | null {
    const provider = this.providers.find((candidate) => candidate.kind === this.source);
    const currentLanguage = this.i18n.currentLang();
    if (!provider) {
      return null;
    }

    const languages =
      currentLanguage === DEFAULT_QUESTION_TEXT_LANGUAGE
        ? [currentLanguage]
        : [currentLanguage, DEFAULT_QUESTION_TEXT_LANGUAGE];
    for (const language of languages) {
      const resolved = provider.resolveSync(textKey, language, params);
      if (resolved !== null) {
        return resolved;
      }
    }
    return null;
  }

  /** Resolve o campo do catálogo pela `languageStringKey`, já com o fallback do campo. */
  field(field: QuestionTextField, subject: QuestionTextSubject): string {
    const key = this.toLanguageStringKey(subject);
    return this.tryText(buildQuestionTextKey(field, key)) ?? getQuestionTextFallback(field, key);
  }

  /** Como `field`, mas devolve `null` quando o texto não existe (sem fallback do campo). */
  tryField(field: QuestionTextField, subject: QuestionTextSubject): string | null {
    return this.tryText(buildQuestionTextKey(field, this.toLanguageStringKey(subject)));
  }

  /** Título do grupo, com fallback para a `languageStringKey`. */
  groupTitle(group: QuestionTextSubject): string {
    return this.field('groupTitle', group);
  }

  /**
   * Ordem do grupo no idioma atual (`groups.<languageStringKey>.orderLanguage`).
   * Só o idioma atual vale (sem fallback para outro idioma): `null` quando não definida,
   * e o chamador usa o `order` do catálogo.
   */
  groupOrderLanguage(group: QuestionTextSubject): number | null {
    const provider = this.providers.find((candidate) => candidate.kind === this.source);
    const key = buildGroupOrderLanguageKey(this.toLanguageStringKey(group));
    return provider?.resolveNumberSync?.(key, this.i18n.currentLang()) ?? null;
  }

  /** Mapa `id do grupo -> orderLanguage` do idioma atual, só dos grupos que o definem. */
  groupOrders(
    groups: readonly (QuestionTextSubject & { readonly id: string })[],
  ): Readonly<Record<string, number>> {
    const orders: Record<string, number> = {};
    for (const group of groups) {
      const orderLanguage = this.groupOrderLanguage(group);
      if (orderLanguage !== null) {
        orders[group.id] = orderLanguage;
      }
    }
    return orders;
  }

  /** Idioma atual e rótulos das perguntas, para a ordem alfabética. */
  orderingContext(
    items: readonly (QuestionTextSubject & { readonly id: string })[],
  ): ChecklistOrderingContext {
    const itemLabels: Record<string, string> = {};
    for (const item of items) {
      itemLabels[item.id] = this.questionLabel(item);
    }
    return { locale: this.i18n.currentLang(), itemLabels };
  }

  /** Descrição do grupo; vazia quando não há tradução. */
  groupDescription(group: QuestionTextSubject): string {
    return this.field('groupDescription', group);
  }

  /** Rótulo da pergunta, com fallback para a `languageStringKey`. */
  questionLabel(item: QuestionTextSubject): string {
    return this.field('questionLabel', item);
  }

  /** Dica da pergunta; vazia quando não há tradução. */
  questionHelp(item: QuestionTextSubject): string {
    return this.field('questionHelp', item);
  }

  /** Rótulo da opção, com fallback para a `languageStringKey`. */
  optionLabel(option: QuestionTextSubject): string {
    return this.field('optionLabel', option);
  }

  /** Pré-carrega textos em providers remotos. No provider i18n atual é um no-op. */
  preload(languageStringKeys: readonly string[]): Observable<void> {
    const language = this.i18n.currentLang();
    const provider = this.providers.find((candidate) => candidate.kind === this.source);
    if (!provider?.preload || languageStringKeys.length === 0) {
      return of(undefined);
    }
    return provider.preload(languageStringKeys, language);
  }

  /** Extrai a `languageStringKey` de uma string ou de uma entidade do catálogo. */
  private toLanguageStringKey(subject: QuestionTextSubject): string {
    return typeof subject === 'string' ? subject : subject.languageStringKey;
  }
}
