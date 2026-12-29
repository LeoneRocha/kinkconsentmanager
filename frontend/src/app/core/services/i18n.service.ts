import { computed, DOCUMENT, inject, Injectable, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { catchError, map, Observable, of, shareReplay, take, timeout } from 'rxjs';
import {
  ChecklistParticipantRoleType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
  participantRoleToLegacyKey,
  ChecklistSchema,
  getScaleAnswerValue,
  BuildResolvedPreviewTextsOptions,
  OptOutLabels,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
  resolveOrderedChoiceOptions,
  rolePairToLegacyKey,
  ScaleOption,
  scaleLevelToLegacyKey,
  SupportedLanguage,
} from '../models';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories/user-preferences.repository';
import { StorageScopeService } from '../storage/storage-scope.service';
import { LocaleCatalogService, LocaleMetadata } from './locale-catalog.service';
import { QuestionTextService } from './question-text.service';

/**
 * Tempo máximo (ms) que o boot aguarda o carregamento inicial das traduções. Ao esgotar, o app renderiza com as
 * chaves/fallback e as traduções passam a valer quando chegam (via `onLangChange`/`onTranslationRefresh`).
 */
export const I18N_INIT_TIMEOUT_MS = 4000;

/** Namespace i18n dos rótulos da escala nas edições Mínima e Completa. */
const SCALES_I18N_NAMESPACE = 'scales';
/** Namespace i18n dos rótulos da escala na edição Simplificada. */
const SCALES_SIMPLIFIED_I18N_NAMESPACE = 'scalesSimplified';

export { PREF_LANGUAGE_KEY as LANGUAGE_STORAGE_KEY } from '../repositories/user-preferences.repository';

/**
 * Fachada sobre o ngx-translate, o `LocaleCatalogService` e o repositório de preferências.
 * Gerencia o idioma persistido da interface, o atributo `lang` do documento e as consultas reativas ao schema.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly translateService = inject(TranslateService, { optional: true });
  private readonly preferencesRepo = inject(USER_PREFERENCES_REPOSITORY_TOKEN);
  private readonly localeCatalog = inject(LocaleCatalogService);
  private readonly injector = inject(Injector);

  /** Idioma salvo pelo usuário; `null` quando segue o idioma do navegador. */
  private readonly savedLangSignal = signal<SupportedLanguage | null>(
    this.preferencesRepo.getLanguage(),
  );
  /** Idioma ativo da interface. */
  private readonly currentLangSignal = signal<SupportedLanguage>('pt-BR');
  /** Contador incrementado a cada troca ou recarga de traduções, para reavaliar leituras reativas. */
  private readonly translationRevisionSignal = signal(0);
  /** Carregamento inicial das traduções, compartilhado por quem aguarda a inicialização. */
  private readonly initialLoad$: Observable<void>;

  private readonly rehydrationListeners: ((previousLang: SupportedLanguage) => void)[] = [];

  /** Idiomas disponíveis, vindos do catálogo de locales. */
  readonly availableLocales: readonly LocaleMetadata[] = this.localeCatalog.getFallbackLocales();
  /** Idioma ativo da interface (somente leitura). */
  readonly currentLang = this.currentLangSignal.asReadonly();
  /** Indica que nenhum idioma foi salvo e vale o do navegador. */
  readonly isBrowserDefault = computed<boolean>(() => this.savedLangSignal() === null);

  /** Define o idioma inicial (salvo, o do serviço de tradução ou o do navegador), sincroniza o `lang` do documento e inicia o carregamento. */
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
    inject(StorageScopeService).onPreferenceScopeChange(() => this.reloadSavedLanguage());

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

  /** Resolve `QuestionTextService` sob demanda, porque ele depende deste serviço (via `I18nQuestionTextProvider`) e a injeção direta criaria ciclo. */
  private get questionText(): QuestionTextService {
    return this.injector.get(QuestionTextService);
  }

  /** Aguarda, no máximo `timeoutMs`, o carregamento inicial das traduções do idioma detectado ou persistido; ao estourar o tempo segue sem bloquear. */
  initialize(timeoutMs: number = I18N_INIT_TIMEOUT_MS): Observable<void> {
    return this.initialLoad$.pipe(
      timeout({ first: timeoutMs }),
      catchError(() => of(void 0)),
    );
  }

  /** Troca o idioma da aplicação e o persiste, sem alterar as respostas do checklist. */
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

  /** Remove o idioma salvo e volta ao idioma preferido detectado no navegador. */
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

  /**
   * Avisa, de forma síncrona, quando o idioma muda por troca de conta ou de visitante, e não por escolha na tela.
   */
  onLanguageRehydrated(listener: (previousLang: SupportedLanguage) => void): void {
    this.rehydrationListeners.push(listener);
  }

  /**
   * Relê o idioma do escopo ativo (sem salvo, o do navegador), sem gravar. O ngx-translate só aplica o último idioma
   * pedido, então uma carga anterior que termine depois é ignorada.
   */
  private reloadSavedLanguage(): void {
    const saved = this.preferencesRepo.getLanguage();
    // Sem escolha antes nem depois, o idioma atual já é o padrão e não muda.
    if (saved === null && this.savedLangSignal() === null) {
      return;
    }

    this.savedLangSignal.set(saved);
    const previousLang = this.currentLangSignal();
    const lang = saved ?? this.localeCatalog.resolveBrowserPreferredLocale();
    if (lang === previousLang) {
      return;
    }

    this.currentLangSignal.set(lang);
    this.syncDocumentLang(lang);
    this.translateService
      ?.use(lang)
      .pipe(take(1))
      .subscribe({ error: () => {} });
    this.translationRevisionSignal.update((rev) => rev + 1);
    for (const listener of this.rehydrationListeners) {
      listener(previousLang);
    }
  }

  /** Atualiza o atributo `lang` do elemento raiz do documento. */
  private syncDocumentLang(lang: SupportedLanguage): void {
    if (this.document?.documentElement) {
      this.document.documentElement.lang = lang;
    }
  }

  /** Traduz uma chave do namespace `ui.` com parâmetros de interpolação opcionais; sem tradução, devolve a chave completa. */
  translateUi(key: string, params?: Record<string, string | number>): string {
    const fullKey = `ui.${key}`;
    return this.resolveRaw(fullKey, params) ?? fullKey;
  }

  /**
   * Chaves do namespace `ui` já carregadas no idioma atual que começam com `prefix`.
   * Sem serviço de tradução ou sem traduções carregadas (ex.: loading inicial), devolve lista vazia.
   */
  uiKeysMatching(prefix: string): string[] {
    const lang = this.currentLangSignal();
    this.translationRevisionSignal();

    const service = this.translateService;
    if (!service || typeof service.getTranslations !== 'function') {
      return [];
    }
    const ui = (service.getTranslations(lang) as Record<string, unknown> | null | undefined)?.[
      'ui'
    ];
    if (typeof ui !== 'object' || ui === null) {
      return [];
    }
    return Object.keys(ui).filter((key) => key.startsWith(prefix));
  }

  /** Traduz uma chave do namespace `profile.` (rótulos do formulário e catálogos de enums); sem tradução, devolve a chave completa. */
  translateProfile(key: string, params?: Record<string, string | number>): string {
    const fullKey = `profile.${key}`;
    return this.resolveRaw(fullKey, params) ?? fullKey;
  }

  /**
   * Rótulo localizado da escala. Aceita o nível numérico (o 0 é válido, resolvido por `scaleLevelToLegacyKey`) ou a
   * chave legada. O schema escolhe o bloco i18n (`scales` ou `scalesSimplified`); sem tradução, devolve a chave legada.
   */
  getScaleLabel(
    scaleId: ChecklistScaleLevelType | string,
    schema: Pick<ChecklistSchema, 'versionType'> | null,
  ): string {
    const key = typeof scaleId === 'number' ? scaleLevelToLegacyKey(scaleId) : scaleId;
    return this.resolveScaleTranslation(key, this.resolveScaleI18nNamespace(schema)) ?? key;
  }

  /**
   * Rótulo localizado do papel do participante. Aceita o enum (o 0 é válido, resolvido por `participantRoleToLegacyKey`)
   * ou a chave legada gravada no perfil; sem tradução, devolve a chave legada.
   */
  getParticipantRoleLabel(roleId: ChecklistParticipantRoleType | string): string {
    const key = typeof roleId === 'number' ? participantRoleToLegacyKey(roleId) : roleId;
    return this.resolveRaw(`participantRoles.${key}`) ?? key;
  }

  /** Rótulos principal e, quando existir, secundário do par de papéis informado. */
  getRoleLabels(pairId: ChecklistRolePairType): ResolvedRolePairLabels {
    const legacyKey = rolePairToLegacyKey(pairId);
    const primary = this.resolveRaw(`roles.${legacyKey}.primary`) ?? legacyKey;
    if (pairId === ChecklistRolePairType.General) {
      const primaryTooltip = this.resolveRaw(`roles.${legacyKey}.primaryTooltip`);
      return primaryTooltip !== null ? { primary, primaryTooltip } : { primary };
    }

    const labels: { -readonly [K in keyof ResolvedRolePairLabels]: ResolvedRolePairLabels[K] } = {
      primary,
    };
    for (const field of [
      'secondary',
      'primaryPhrase',
      'secondaryPhrase',
      'primaryTooltip',
      'secondaryTooltip',
    ] as const) {
      const value = this.resolveRaw(`roles.${legacyKey}.${field}`);
      if (value !== null) {
        labels[field] = value;
      }
    }
    return labels;
  }

  /**
   * Traduz uma chave de texto do catálogo já qualificada (ex.: `groups.<languageStringKey>.title`).
   * É a porta de entrada do `I18nQuestionTextProvider`, mantendo o `TranslateService` encapsulado aqui.
   * Com `lang`, a busca vai direto àquele idioma, sem a cadeia de fallback do ngx-translate; sem tradução, devolve `null`.
   */
  translateKey(
    key: string,
    params?: Record<string, string | number>,
    lang?: string,
  ): string | null {
    return this.resolveRaw(key, params, lang);
  }

  /**
   * Valor numérico de uma chave do catálogo já qualificada (ex.: `groups.<languageStringKey>.orderLanguage`),
   * lido direto do dicionário carregado do idioma (sem fallback). Devolve `null` quando ausente ou não numérico.
   */
  translateNumberKey(key: string, lang?: string): number | null {
    const language = lang ?? this.currentLangSignal();
    this.currentLangSignal();
    this.translationRevisionSignal();

    const service = this.translateService;
    if (!service || typeof service.getTranslations !== 'function') {
      return null;
    }
    let node: unknown = service.getTranslations(language);
    for (const segment of key.split('.')) {
      if (typeof node !== 'object' || node === null || !Object.hasOwn(node, segment)) {
        return null;
      }
      node = (node as Record<string, unknown>)[segment];
    }
    return typeof node === 'number' && Number.isFinite(node) ? node : null;
  }

  /**
   * Título localizado do grupo, com fallback para a chave.
   * @deprecated Componentes devem usar `QuestionTextService.groupTitle`; mantido como delegação interna.
   */
  getGroupTitle(groupKey: string): string {
    return this.questionText.groupTitle(groupKey);
  }

  /**
   * Descrição opcional do grupo; vazia quando não há tradução.
   * @deprecated Componentes devem usar `QuestionTextService.groupDescription`.
   */
  getGroupDescription(groupKey: string): string {
    return this.questionText.groupDescription(groupKey);
  }

  /**
   * Rótulo localizado da pergunta, com fallback para a chave.
   * @deprecated Componentes devem usar `QuestionTextService.questionLabel`.
   */
  getItemLabel(itemKey: string): string {
    return this.questionText.questionLabel(itemKey);
  }

  /**
   * Dica opcional da pergunta; vazia quando não há tradução.
   * @deprecated Componentes devem usar `QuestionTextService.questionHelp`.
   */
  getItemTooltip(itemKey: string): string {
    return this.questionText.questionHelp(itemKey);
  }

  /**
   * Rótulo localizado da opção, com fallback para a chave.
   * @deprecated Componentes devem usar `QuestionTextService.optionLabel`.
   */
  getOptionLabel(optionKey: string): string {
    return this.questionText.optionLabel(optionKey);
  }

  /** Resolve de antemão todos os mapas de texto localizado de que os componentes puros de exportação e prévia precisam. */
  buildResolvedPreviewTexts(
    schema: ChecklistSchema,
    generatedAtValue: string,
    previewOptions?: BuildResolvedPreviewTextsOptions,
  ): ResolvedPreviewTexts {
    const scales: Record<string, string> = {};
    const scaleNamespace = this.resolveScaleI18nNamespace(schema);
    const registerScaleLabels = (list: readonly ScaleOption[] | undefined): void => {
      if (!list) {
        return;
      }
      for (const scale of list) {
        const legacyKey = scaleLevelToLegacyKey(scale.id);
        const translated = this.resolveScaleTranslation(legacyKey, scaleNamespace);
        const resolved = translated ?? scale.label ?? legacyKey;
        // Os textos são indexados pela chave legada (respostas v1/v2 e i18n).
        scales[legacyKey] = resolved;
        scales[scaleLevelToLegacyKey(getScaleAnswerValue(scale))] = resolved;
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
          'es-ES': 'Versión del Esquema',
          'en-US': 'Schema Version',
        }),
      ),
      generatedAtLabel: this.resolveFirstUiKey(
        ['generatedAtLabel', 'preview.generatedAt', 'export.generatedAt', 'generatedAt'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Gerado em',
          'es-ES': 'Generado el',
          'en-US': 'Generated at',
        }),
      ),
      generatedAtValue,
      ...ownerFields,
      ...this.buildEditionLabelField(schema, currentLang),
      notAnsweredLabel: this.resolveFirstUiKey(
        ['notAnswered', 'preview.notAnswered', 'checklist.notAnswered'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Não respondido',
          'es-ES': 'Sin respuesta',
          'en-US': 'Not answered',
        }),
      ),
      otherLabel: this.resolveFirstUiKey(
        ['otherOptionLabel', 'preview.other', 'other', 'checklist.other'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': 'Outro',
          'es-ES': 'Otro',
          'en-US': 'Other',
        }),
      ),
      optOutLabels: this.buildOptOutLabels(currentLang),
      continuedSuffix: this.resolveFirstUiKey(
        ['exportContinuedSuffix'],
        this.pickLocalizedFallback(currentLang, {
          'pt-BR': '(continuação)',
          'es-ES': '(continuación)',
          'en-US': '(continued)',
        }),
      ),
      scales,
      roles,
      groups: localizedMaps.groups,
      groupOrders: localizedMaps.groupOrders,
      locale: currentLang,
      items: localizedMaps.items,
      options: localizedMaps.options,
    };
  }

  /** Textos das duas recusas e do bloco que as agrupa. */
  private buildOptOutLabels(lang: SupportedLanguage): OptOutLabels {
    return {
      notApplicable: this.resolveFirstUiKey(
        ['optOutNotApplicableLabel'],
        this.pickLocalizedFallback(lang, {
          'pt-BR': 'Não se aplica',
          'es-ES': 'No aplica',
          'en-US': 'Not applicable',
        }),
      ),
      preferNot: this.resolveFirstUiKey(
        ['optOutPreferNotLabel'],
        this.pickLocalizedFallback(lang, {
          'pt-BR': 'Prefiro não responder',
          'es-ES': 'Prefiero no responder',
          'en-US': "I'd rather not answer",
        }),
      ),
      groupLabel: this.resolveFirstUiKey(
        ['optOutGroupLabel'],
        this.pickLocalizedFallback(lang, {
          'pt-BR': 'Outras respostas',
          'es-ES': 'Otras respuestas',
          'en-US': 'Other answers',
        }),
      ),
      exclusiveHint: this.resolveFirstUiKey(
        ['optOutExclusiveHint'],
        this.pickLocalizedFallback(lang, {
          'pt-BR': 'Marcar uma destas substitui a resposta.',
          'es-ES': 'Marcar una de estas sustituye la respuesta.',
          'en-US': 'Selecting one of these replaces your answer.',
        }),
      ),
    };
  }

  /** Namespace i18n dos rótulos da escala: a Simplificada usa `scalesSimplified`; as demais, `scales`. */
  private resolveScaleI18nNamespace(schema: Pick<ChecklistSchema, 'versionType'> | null): string {
    return schema !== null && schema.versionType === ChecklistVersionType.Simplified
      ? SCALES_SIMPLIFIED_I18N_NAMESPACE
      : SCALES_I18N_NAMESPACE;
  }

  /**
   * Tradução do nível no namespace pedido. Na Simplificada, chave ausente cai no bloco `scales`,
   * para não devolver a chave crua se o dicionário ainda não tiver o bloco novo.
   */
  private resolveScaleTranslation(legacyKey: string, namespace: string): string | null {
    const translated = this.resolveRaw(`${namespace}.${legacyKey}`);
    if (translated !== null) {
      return translated;
    }
    if (namespace !== SCALES_I18N_NAMESPACE) {
      return this.resolveRaw(`${SCALES_I18N_NAMESPACE}.${legacyKey}`);
    }
    return null;
  }

  /** Nome da edição do catálogo (`?? Minimal`); só Mínima, Completa e Simplificada têm nome público. */
  private buildEditionLabelField(
    schema: ChecklistSchema,
    lang: SupportedLanguage,
  ): { readonly editionLabel?: string } {
    const versionType = schema.versionType ?? ChecklistVersionType.Minimal;
    if (versionType === ChecklistVersionType.Complete) {
      return {
        editionLabel: this.resolveFirstUiKey(
          ['checklistEditionComplete'],
          this.pickLocalizedFallback(lang, {
            'pt-BR': 'Edição Completa',
            'es-ES': 'Edición Completa',
            'en-US': 'Complete Edition',
          }),
        ),
      };
    }
    if (versionType === ChecklistVersionType.Simplified) {
      return {
        editionLabel: this.resolveFirstUiKey(
          ['checklistEditionSimplified'],
          this.pickLocalizedFallback(lang, {
            'pt-BR': 'Edição Simplificada',
            'es-ES': 'Edición Simplificada',
            'en-US': 'Simplified Edition',
          }),
        ),
      };
    }
    if (versionType === ChecklistVersionType.Minimal) {
      return {
        editionLabel: this.resolveFirstUiKey(
          ['checklistEditionMinimal'],
          this.pickLocalizedFallback(lang, {
            'pt-BR': 'Edição Mínima',
            'es-ES': 'Edición Mínima',
            'en-US': 'Minimal Edition',
          }),
        ),
      };
    }
    return {};
  }

  /** Monta os rótulos de todos os pares de papéis usados pelo schema, além dos pares padrão. */
  private buildRoleLabelsMap(schema: ChecklistSchema): Record<string, ResolvedRolePairLabels> {
    const rolePairIds = new Set<ChecklistRolePairType>([
      ChecklistRolePairType.GivingReceiving,
      ChecklistRolePairType.DominantSubmissive,
      ChecklistRolePairType.SelfPartner,
      ChecklistRolePairType.General,
    ]);
    for (const group of schema.groups) {
      rolePairIds.add(group.rolePairId);
      for (const item of group.items) {
        if (item.rolePairId !== undefined) {
          rolePairIds.add(item.rolePairId);
        }
      }
    }

    const roles: Record<string, ResolvedRolePairLabels> = {};
    for (const pairId of rolePairIds) {
      const labels = this.getRoleLabels(pairId);
      roles[rolePairToLegacyKey(pairId)] = labels;
    }
    return roles;
  }

  /** Resolve títulos, descrições, rótulos, dicas e opções do schema, indexados pelo ID legado. */
  private buildLocalizedSchemaMaps(
    schema: ChecklistSchema,
    registerScaleLabels: (list: readonly ScaleOption[] | undefined) => void,
  ): {
    readonly groups: Record<string, { readonly title: string; readonly description?: string }>;
    readonly groupOrders: Readonly<Record<string, number>>;
    readonly items: Record<string, { readonly label: string; readonly tooltip?: string }>;
    readonly options: Record<string, string>;
  } {
    const groups: Record<string, { readonly title: string; readonly description?: string }> = {};
    const items: Record<string, { readonly label: string; readonly tooltip?: string }> = {};
    const options: Record<string, string> = {};

    const texts = this.questionText;
    const groupOrders = texts.groupOrders(schema.groups);
    // As chaves dos mapas continuam sendo o ID legado; o texto é resolvido pela languageStringKey.
    for (const group of schema.groups) {
      const description = texts.groupDescription(group);
      const title = texts.groupTitle(group);
      groups[group.id] = description.length > 0 ? { title, description } : { title };

      for (const item of group.items) {
        const tooltip = texts.questionHelp(item);
        const label = texts.questionLabel(item);
        items[item.id] = tooltip.length > 0 ? { label, tooltip } : { label };

        registerScaleLabels(item.scales);

        if (!item.options) {
          continue;
        }
        for (const opt of resolveOrderedChoiceOptions(item.options)) {
          const translated = texts.tryField('optionLabel', opt);
          const resolved = translated ?? opt.label ?? opt.value;
          options[opt.id] = resolved;
          options[opt.value] = resolved;
        }
      }
    }

    return { groups, groupOrders, items, options };
  }

  /** Monta o nome do autor e seu rótulo localizado; sem autor, devolve objeto vazio. */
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
          'es-ES': 'Checklist completado por',
          'en-US': 'Checklist completed by',
        }),
      ),
    };
  }

  /** Escolhe o texto de contingência do idioma informado. */
  private pickLocalizedFallback(
    lang: SupportedLanguage,
    labels: Readonly<Record<SupportedLanguage, string>>,
  ): string {
    return labels[lang];
  }

  /** Devolve a primeira tradução existente entre as chaves `ui.` candidatas, ou o fallback. */
  private resolveFirstUiKey(keys: readonly string[], fallback: string): string {
    for (const key of keys) {
      const resolved = this.resolveRaw(`ui.${key}`);
      if (resolved !== null) {
        return resolved;
      }
    }
    return fallback;
  }

  /**
   * Resolve uma chave completa no ngx-translate; devolve `null` sem serviço, sem chave ou sem tradução.
   * Lê os signals de idioma e revisão para que quem chama reaja às trocas.
   */
  private resolveRaw(
    fullKey: string,
    params?: Record<string, string | number>,
    lang?: string,
  ): string | null {
    this.currentLangSignal();
    this.translationRevisionSignal();

    if (!this.translateService) {
      return null;
    }

    if (
      typeof this.translateService.hasTranslationKey === 'function' &&
      !this.translateService.hasTranslationKey(fullKey, lang)
    ) {
      return null;
    }

    const translated: unknown = this.translateService.instant(fullKey, params, lang);
    if (typeof translated !== 'string' || translated === fullKey) {
      return null;
    }

    return translated;
  }
}
