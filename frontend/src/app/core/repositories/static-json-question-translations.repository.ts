import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, shareReplay, throwError } from 'rxjs';
import { SupportedLanguage } from '../models';
import {
  GroupTranslationEntry,
  IQuestionTranslationsRepository,
  QuestionTranslationBundle,
  QuestionTranslationEntry,
  QuestionTranslationQuery,
} from './question-translations.repository';

const DEFAULT_TEMPLATE_ID = 'default-v1';
const DEFAULT_SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['pt-BR', 'en-US', 'es-ES'];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Implementação padrão que carrega as traduções dos grupos (`./assets/i18n/questions/groups/{lang}.json`)
 * e das questões e opções (`./assets/i18n/questions/{lang}.json`), com cache em memória e evicção automática
 * em caso de erro para permitir nova tentativa.
 */
@Injectable({ providedIn: 'root' })
export class StaticJsonQuestionTranslationsRepository implements IQuestionTranslationsRepository {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Observable<QuestionTranslationBundle>>();

  getQuestionTranslations(query: QuestionTranslationQuery): Observable<QuestionTranslationBundle> {
    const lang = query.lang.trim();
    const sourceKind = query.sourceKind ?? 'default';
    const templateId = query.templateId?.trim() || DEFAULT_TEMPLATE_ID;
    const cacheKey = `${sourceKind}:${templateId}:${lang}`;

    const cached$ = this.cache.get(cacheKey);
    if (cached$) {
      return cached$;
    }

    const request$ = forkJoin({
      groupsPayload: this.http.get<unknown>(`./assets/i18n/questions/groups/${lang}.json`),
      questionsPayload: this.http.get<unknown>(`./assets/i18n/questions/${lang}.json`),
    }).pipe(
      map(({ groupsPayload, questionsPayload }) =>
        this.normalizeBundle(groupsPayload, questionsPayload, lang, sourceKind, templateId),
      ),
      catchError((error: unknown) => {
        // Evict failed requests so callers can retry cleanly.
        this.cache.delete(cacheKey);
        return throwError(() => error);
      }),
      shareReplay(1),
    );

    this.cache.set(cacheKey, request$);
    return request$;
  }

  clearCache(): void {
    this.cache.clear();
  }

  private normalizeBundle(
    groupsPayload: unknown,
    questionsPayload: unknown,
    lang: string,
    sourceKind: QuestionTranslationBundle['sourceKind'],
    templateId: string,
  ): QuestionTranslationBundle {
    if (!isPlainRecord(groupsPayload) || !isPlainRecord(groupsPayload['groups'])) {
      throw new TypeError(
        `Malformed group translations for language "${lang}": expected an object with a "groups" map.`,
      );
    }

    if (
      !isPlainRecord(questionsPayload) ||
      !isPlainRecord(questionsPayload['items']) ||
      !isPlainRecord(questionsPayload['options'])
    ) {
      throw new TypeError(
        `Malformed question translations for language "${lang}": expected an object with "items" and "options" maps.`,
      );
    }

    return {
      sourceKind,
      templateId,
      supportedLanguages: DEFAULT_SUPPORTED_LANGUAGES,
      groups: normalizeGroupEntries(groupsPayload['groups']),
      items: normalizeItemEntries(questionsPayload['items']),
      options: normalizeOptionEntries(questionsPayload['options']),
    };
  }
}

function normalizeGroupEntries(
  rawGroups: Record<string, unknown>,
): Record<string, GroupTranslationEntry> {
  const groups: Record<string, GroupTranslationEntry> = {};
  for (const groupId of Object.keys(rawGroups)) {
    const entry = rawGroups[groupId];
    if (!isPlainRecord(entry)) {
      continue;
    }
    const orderLanguage = entry['orderLanguage'];
    groups[groupId] = {
      title: typeof entry['title'] === 'string' ? entry['title'] : '',
      description: typeof entry['description'] === 'string' ? entry['description'] : '',
      ...(typeof orderLanguage === 'number' && Number.isFinite(orderLanguage)
        ? { orderLanguage }
        : {}),
    };
  }
  return groups;
}

function normalizeItemEntries(
  rawItems: Record<string, unknown>,
): Record<string, QuestionTranslationEntry> {
  const items: Record<string, QuestionTranslationEntry> = {};
  for (const itemId of Object.keys(rawItems)) {
    const entry = rawItems[itemId];
    if (!isPlainRecord(entry)) {
      continue;
    }
    items[itemId] = {
      label: typeof entry['label'] === 'string' ? entry['label'] : '',
      tooltip: typeof entry['tooltip'] === 'string' ? entry['tooltip'] : '',
    };
  }
  return items;
}

function normalizeOptionEntries(rawOptions: Record<string, unknown>): Record<string, string> {
  const options: Record<string, string> = {};
  for (const optionId of Object.keys(rawOptions)) {
    const entry = rawOptions[optionId];
    if (typeof entry === 'string') {
      options[optionId] = entry;
    }
  }
  return options;
}
