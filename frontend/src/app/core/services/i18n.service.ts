import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { catchError, map, Observable, of, shareReplay, take } from 'rxjs';
import {
  ChecklistSchema,
  getScaleAnswerValue,
  BuildResolvedPreviewTextsOptions,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
  resolveOrderedChoiceOptions,
  RolePairId,
  ScaleOption,
  SupportedLanguage,
} from '../models';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories/user-preferences.repository';
import { LocaleCatalogService, LocaleMetadata } from './locale-catalog.service';

export { PREF_LANGUAGE_KEY as LANGUAGE_STORAGE_KEY } from '../repositories/user-preferences.repository';

/**
 * Facade over ngx-translate, `LocaleCatalogService`, and `UserPreferencesRepository`
 * managing persistent interface language, document `lang` attribute, and reactive schema lookups.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly translateService = inject(TranslateService, { optional: true });
  private readonly preferencesRepo = inject(USER_PREFERENCES_REPOSITORY_TOKEN);
  private readonly localeCatalog = inject(LocaleCatalogService);

  private readonly savedLangSignal = signal<SupportedLanguage | null>(
    this.preferencesRepo.getLanguage(),
  );
  private readonly currentLangSignal = signal<SupportedLanguage>('pt-BR');
  private readonly translationRevisionSignal = signal(0);
  private readonly initialLoad$: Observable<void>;

  readonly availableLocales: readonly LocaleMetadata[] = this.localeCatalog.getFallbackLocales();
  readonly currentLang = this.currentLangSignal.asReadonly();
  readonly isBrowserDefault = computed<boolean>(() => this.savedLangSignal() === null);

  constructor() {
    this.translateService?.onLangChange?.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (this.localeCatalog.isSupportedLocale(event.lang)) {
        this.currentLangSignal.set(event.lang);
        this.syncDocumentLang(event.lang);
      }
      this.translationRevisionSignal.update((rev) => rev + 1);
    });

    this.translateService?.onTranslationRefresh?.pipe(takeUntilDestroyed()).subscribe(() => {
      this.translationRevisionSignal.update((rev) => rev + 1);
    });

    const persistedLang = this.savedLangSignal();
    const serviceLang = this.translateService?.getCurrentLang() ?? '';
    const initialLang: SupportedLanguage =
      persistedLang ??
      (this.localeCatalog.isSupportedLocale(serviceLang)
        ? serviceLang
        : this.localeCatalog.resolveBrowserPreferredLocale());

    this.currentLangSignal.set(initialLang);
    this.syncDocumentLang(initialLang);

    if (this.translateService && serviceLang !== initialLang) {
      this.initialLoad$ = this.translateService.use(initialLang).pipe(
        take(1),
        map(() => void 0),
        catchError(() => of(void 0)),
        shareReplay(1),
      );
      this.initialLoad$.subscribe();
    } else {
      this.initialLoad$ = of(void 0);
    }
  }

  /**
   * Awaits initial translation loading for the detected or persisted language during app startup.
   */
  initialize(): Observable<void> {
    return this.initialLoad$;
  }

  /**
   * Switches active application language and persists it cleanly without mutating checklist answers.
   */
  setLanguage(lang: SupportedLanguage): void {
    this.savedLangSignal.set(lang);
    this.currentLangSignal.set(lang);
    this.syncDocumentLang(lang);
    this.preferencesRepo.saveLanguage(lang);
    this.translateService
      ?.use(lang)
      .pipe(take(1))
      .subscribe({ error: () => {} });
    this.translationRevisionSignal.update((rev) => rev + 1);
  }

  /**
   * Clears any saved language override and reverts to the browser's detected preferred locale.
   */
  clearSavedLanguage(): void {
    this.preferencesRepo.clearLanguage();
    this.savedLangSignal.set(null);
    const detectedLang = this.localeCatalog.resolveBrowserPreferredLocale();
    this.currentLangSignal.set(detectedLang);
    this.syncDocumentLang(detectedLang);
    this.translateService
      ?.use(detectedLang)
      .pipe(take(1))
      .subscribe({ error: () => {} });
    this.translationRevisionSignal.update((rev) => rev + 1);
  }

  private syncDocumentLang(lang: SupportedLanguage): void {
    if (this.document?.documentElement) {
      this.document.documentElement.lang = lang;
    }
  }

  /**
   * Translates a UI key under the `ui.` namespace with optional interpolation parameters.
   */
  translateUi(key: string, params?: Record<string, string | number>): string {
    const fullKey = `ui.${key}`;
    return this.resolveRaw(fullKey, params) ?? fullKey;
  }

  /**
   * Translates a profile page key under the `profile.` namespace (form labels and enum catalogs).
   */
  translateProfile(key: string, params?: Record<string, string | number>): string {
    const fullKey = `profile.${key}`;
    return this.resolveRaw(fullKey, params) ?? fullKey;
  }

  /**
   * Resolves a localized scale label or falls back to the raw scale ID.
   */
  getScaleLabel(scaleId: string): string {
    return this.resolveRaw(`scales.${scaleId}`) ?? scaleId;
  }

  /**
   * Resolves a localized participant role label or falls back to the raw role ID.
   */
  getParticipantRoleLabel(roleId: string): string {
    return this.resolveRaw(`participantRoles.${roleId}`) ?? roleId;
  }

  /**
   * Resolves primary and optional secondary role labels for a given role pair identifier.
   */
  getRoleLabels(pairId: RolePairId): ResolvedRolePairLabels {
    const primary = this.resolveRaw(`roles.${pairId}.primary`) ?? pairId;
    if (pairId === 'general') {
      return { primary };
    }

    const secondary = this.resolveRaw(`roles.${pairId}.secondary`);
    return secondary !== null ? { primary, secondary } : { primary };
  }

  /**
   * Resolves a localized group title or falls back to the group ID.
   */
  getGroupTitle(groupId: string): string {
    return this.resolveRaw(`groups.${groupId}.title`) ?? groupId;
  }

  /**
   * Resolves an optional group description, returning an empty string when absent.
   */
  getGroupDescription(groupId: string): string {
    return this.resolveRaw(`groups.${groupId}.description`) ?? '';
  }

  /**
   * Resolves a localized item label or falls back to the item ID.
   */
  getItemLabel(itemId: string): string {
    return this.resolveRaw(`items.${itemId}.label`) ?? itemId;
  }

  /**
   * Resolves an optional item tooltip, returning an empty string when absent.
   */
  getItemTooltip(itemId: string): string {
    return this.resolveRaw(`items.${itemId}.tooltip`) ?? '';
  }

  /**
   * Resolves a localized option label or falls back to the option ID.
   */
  getOptionLabel(optionId: string): string {
    return this.resolveRaw(`options.${optionId}`) ?? optionId;
  }

  /**
   * Pre-resolves all localized text maps required by pure export/preview components.
   */
  buildResolvedPreviewTexts(
    schema: ChecklistSchema,
    generatedAtValue: string,
    previewOptions?: BuildResolvedPreviewTextsOptions,
  ): ResolvedPreviewTexts {
    const scales: Record<string, string> = {};
    const registerScaleLabels = (list: readonly ScaleOption[] | undefined): void => {
      if (!list) {
        return;
      }
      for (const scale of list) {
        const translated = this.resolveRaw(`scales.${scale.id}`);
        const resolved = translated ?? scale.label ?? scale.id;
        scales[scale.id] = resolved;
        scales[getScaleAnswerValue(scale)] = resolved;
      }
    };

    registerScaleLabels(schema.scales);
    if (schema.scaleSets) {
      for (const key of Object.keys(schema.scaleSets)) {
        registerScaleLabels(schema.scaleSets[key]);
      }
    }

    const roles = this.buildRoleLabelsMap(schema);
    const localizedMaps = this.buildLocalizedSchemaMaps(schema, registerScaleLabels);
    const currentLang = this.currentLangSignal();
    const ownerFields = this.buildOwnerPreviewFields(previewOptions?.owner, currentLang);

    return {
      title: this.resolveFirstUiKey(
        ['preview.title', 'navChecklist', 'appTitle', 'title'],
        'Checklist',
      ),
      schemaVersionLabel: this.resolveFirstUiKey(
        ['schemaVersionLabel', 'preview.schemaVersion', 'export.schemaVersion', 'schemaVersion'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Versão do Schema',
          'pt-PT': 'Versão do esquema',
          'es-ES': 'Versión del Esquema',
          'en-US': 'Schema Version',
          'zh-CN': '架构版本',
          'ja-JP': 'スキーマのバージョン',
          'de-DE': 'Schemaversion',
          'fr-FR': 'Version du schéma',
          'ru-RU': 'Версия схемы',
          'it-IT': 'Versione dello schema',
        }),
      ),
      generatedAtLabel: this.resolveFirstUiKey(
        ['generatedAtLabel', 'preview.generatedAt', 'export.generatedAt', 'generatedAt'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Gerado em',
          'pt-PT': 'Gerado em',
          'es-ES': 'Generado el',
          'en-US': 'Generated at',
          'zh-CN': '生成于',
          'ja-JP': '生成日時',
          'de-DE': 'Erstellt am',
          'fr-FR': 'Généré le',
          'ru-RU': 'Создано',
          'it-IT': 'Generato il',
        }),
      ),
      generatedAtValue,
      ...ownerFields,
      notAnsweredLabel: this.resolveFirstUiKey(
        ['notAnswered', 'preview.notAnswered', 'checklist.notAnswered'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Não respondido',
          'pt-PT': 'Não respondido',
          'es-ES': 'Sin respuesta',
          'en-US': 'Not answered',
          'zh-CN': '未回答',
          'ja-JP': '未回答',
          'de-DE': 'Nicht beantwortet',
          'fr-FR': 'Sans réponse',
          'ru-RU': 'Без ответа',
          'it-IT': 'Senza risposta',
        }),
      ),
      otherLabel: this.resolveFirstUiKey(
        ['otherOptionLabel', 'preview.other', 'other', 'checklist.other'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Outro',
          'pt-PT': 'Outro',
          'es-ES': 'Otro',
          'en-US': 'Other',
          'zh-CN': '其他',
          'ja-JP': 'その他',
          'de-DE': 'Sonstiges',
          'fr-FR': 'Autre',
          'ru-RU': 'Другое',
          'it-IT': 'Altro',
        }),
      ),
      scales,
      roles,
      groups: localizedMaps.groups,
      items: localizedMaps.items,
      options: localizedMaps.options,
    };
  }

  private buildRoleLabelsMap(schema: ChecklistSchema): Record<string, ResolvedRolePairLabels> {
    const rolePairIds = new Set<RolePairId>([
      'giving_receiving',
      'dominant_submissive',
      'self_partner',
      'general',
    ]);
    for (const group of schema.groups) {
      rolePairIds.add(group.rolePairId);
      for (const item of group.items) {
        if (item.rolePairId) {
          rolePairIds.add(item.rolePairId);
        }
      }
    }

    const roles: Record<string, ResolvedRolePairLabels> = {};
    for (const pairId of rolePairIds) {
      roles[pairId] = this.getRoleLabels(pairId);
    }
    return roles;
  }

  private buildLocalizedSchemaMaps(
    schema: ChecklistSchema,
    registerScaleLabels: (list: readonly ScaleOption[] | undefined) => void,
  ): {
    readonly groups: Record<string, { readonly title: string; readonly description?: string }>;
    readonly items: Record<string, { readonly label: string; readonly tooltip?: string }>;
    readonly options: Record<string, string>;
  } {
    const groups: Record<string, { readonly title: string; readonly description?: string }> = {};
    const items: Record<string, { readonly label: string; readonly tooltip?: string }> = {};
    const options: Record<string, string> = {};

    for (const group of schema.groups) {
      const description = this.getGroupDescription(group.id);
      const title = this.getGroupTitle(group.id);
      groups[group.id] = description.length > 0 ? { title, description } : { title };

      for (const item of group.items) {
        const tooltip = this.getItemTooltip(item.id);
        const label = this.getItemLabel(item.id);
        items[item.id] = tooltip.length > 0 ? { label, tooltip } : { label };

        registerScaleLabels(item.scales);

        if (!item.options) {
          continue;
        }
        for (const opt of resolveOrderedChoiceOptions(item.options)) {
          const translated = this.resolveRaw(`options.${opt.id}`);
          const resolved = translated ?? opt.label ?? opt.value;
          options[opt.id] = resolved;
          options[opt.value] = resolved;
        }
      }
    }

    return { groups, items, options };
  }

  private buildOwnerPreviewFields(
    rawOwner: string | null | undefined,
    lang: SupportedLanguage,
  ): { readonly owner?: string; readonly ownerLabel?: string } {
    const owner = rawOwner?.trim() || undefined;
    if (!owner) {
      return {};
    }
    return {
      owner,
      ownerLabel: this.resolveFirstUiKey(
        ['previewOwnerLabel', 'sharedPageOwnerBy'],
        this.pickLocalizedFallback(lang, {
          'pt-BR': 'Checklist preenchido por',
          'pt-PT': 'Checklist preenchido por',
          'es-ES': 'Checklist completado por',
          'en-US': 'Checklist completed by',
          'zh-CN': '清单填写人',
          'ja-JP': 'チェックリスト記入者',
          'de-DE': 'Checkliste ausgefüllt von',
          'fr-FR': 'Liste de contrôle remplie par',
          'ru-RU': 'Чеклист заполнен',
          'it-IT': 'Checklist compilata da',
        }),
      ),
    };
  }

  private pickLocalizedFallback(
    lang: SupportedLanguage,
    labels: Readonly<Record<SupportedLanguage, string>>,
  ): string {
    return labels[lang];
  }

  private resolveFirstUiKey(keys: readonly string[], fallback: string): string {
    for (const key of keys) {
      const resolved = this.resolveRaw(`ui.${key}`);
      if (resolved !== null) {
        return resolved;
      }
    }
    return fallback;
  }

  private resolveRaw(fullKey: string, params?: Record<string, string | number>): string | null {
    this.currentLangSignal();
    this.translationRevisionSignal();

    if (!this.translateService) {
      return null;
    }

    if (
      typeof this.translateService.hasTranslationKey === 'function' &&
      !this.translateService.hasTranslationKey(fullKey)
    ) {
      return null;
    }

    const translated: unknown = this.translateService.instant(fullKey, params);
    if (typeof translated !== 'string' || translated === fullKey) {
      return null;
    }

    return translated;
  }
}
