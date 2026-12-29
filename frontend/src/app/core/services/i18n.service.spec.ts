import { provideHttpClient } from '@angular/common/http';
import { loadLocaleBundle } from '../testing/i18n-bundles.fixtures';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService, TranslationObject } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ChecklistSchema } from '../models';
import { ChecklistVersionType } from '../models/enums';
import { ChecklistStateService } from './checklist-state.service';
import { I18nService, LANGUAGE_STORAGE_KEY } from './i18n.service';
import { SupportedLanguage } from '../models';
import { buildGroup } from '../testing/checklist-schema.fixtures';
import {
  ChecklistParticipantRoleType,
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../models/enums';

const PT_BR_TRANSLATIONS = {
  ui: {
    greeting: 'Olá, {{name}}',
    preview: {
      title: 'Resumo de Consentimento',
      schemaVersion: 'Versão do Schema',
      generatedAt: 'Gerado em',
      notAnswered: 'Não respondido',
      other: 'Outro',
    },
  },
  scales: {
    hard_limit: 'Limite Rígido',
    enjoy: 'Gosto',
    not_applicable: 'Não se aplica',
  },
  participantRoles: {
    top: 'Top',
    bottom: 'Bottom',
    submissive: 'Submisso(a)',
  },
  roles: {
    giving_receiving: { primary: 'Praticar (Dar)', secondary: 'Receber' },
    dominant_submissive: { primary: 'Dominador(a)', secondary: 'Submisso(a)' },
    self_partner: { primary: 'Em mim', secondary: 'No(a) parceiro(a)' },
    general: { primary: 'Avaliação Geral' },
  },
  groups: {
    bondage: {
      title: 'Bondage',
      description: 'Restrições físicas e cordas',
    },
    safety: {
      title: 'Segurança',
    },
  },
  items: {
    rope_bondage: {
      label: 'Bondage com cordas',
      tooltip: 'Uso de cordas de algodão ou juta',
    },
    safeword_system: {
      label: 'Sistema de Safeword',
    },
  },
  options: {
    traffic_light: 'Semáforo (Verde/Amarelo/Vermelho)',
  },
};

const EN_US_TRANSLATIONS = {
  ui: {
    greeting: 'Hello, {{name}}',
    preview: {
      title: 'Consent Summary',
      schemaVersion: 'Schema Version',
      generatedAt: 'Generated at',
      notAnswered: 'Not answered',
      other: 'Other',
    },
  },
  scales: {
    hard_limit: 'Hard Limit',
    enjoy: 'Enjoy',
    not_applicable: 'Not Applicable (N/A)',
    en_only_scale: 'English Fallback Scale',
  },
  participantRoles: {
    top: 'Top',
    bottom: 'Bottom',
    submissive: 'Submissive',
  },
  roles: {
    giving_receiving: { primary: 'Giving', secondary: 'Receiving' },
    dominant_submissive: { primary: 'Dominant', secondary: 'Submissive' },
    self_partner: { primary: 'Self', secondary: 'Partner' },
    general: { primary: 'General Rating' },
  },
  groups: {
    bondage: {
      title: 'Bondage',
      description: 'Physical restraints and ropework',
    },
    safety: {
      title: 'Safety',
    },
  },
  items: {
    rope_bondage: {
      label: 'Rope bondage',
      tooltip: 'Use of cotton or jute ropes',
    },
    safeword_system: {
      label: 'Safeword System',
    },
    en_only_item: {
      label: 'Fallback Item Label',
    },
  },
  options: {
    traffic_light: 'Traffic Light (Green/Yellow/Red)',
  },
};

const SAMPLE_SCHEMA: ChecklistSchema = {
  schemaVersion: '1.0.0',
  scales: [
    {
      id: ChecklistScaleLevelType.HardLimit,
      order: 1,
      color: '#d32f2f',
      contrastColor: '#ffffff',
      icon: 'pi pi-ban',
    },
    {
      id: ChecklistScaleLevelType.Enjoy,
      order: 2,
      color: '#388e3c',
      contrastColor: '#ffffff',
      icon: 'pi pi-check',
    },
  ],
  groups: [
    buildGroup({
      id: 'bondage',
      order: 1,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [{ id: 'rope_bondage', type: ChecklistQuestionType.ScaleMatrix, dualRole: true }],
    }),
    buildGroup({
      id: 'safety',
      order: 2,
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [
        {
          id: 'safeword_system',
          type: ChecklistQuestionType.SingleChoice,
          options: ['traffic_light'],
        },
      ],
    }),
  ],
};

describe('I18nService', () => {
  let service: I18nService;
  let translateService: TranslateService;
  let checklistState: ChecklistStateService;
  const originalLanguageDescriptor = Object.getOwnPropertyDescriptor(
    Navigator.prototype,
    'language',
  );
  const originalLanguagesDescriptor = Object.getOwnPropertyDescriptor(
    Navigator.prototype,
    'languages',
  );

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });

    translateService = TestBed.inject(TranslateService);
    translateService.setTranslation('pt-BR', PT_BR_TRANSLATIONS);
    translateService.setTranslation('en-US', EN_US_TRANSLATIONS);

    service = TestBed.inject(I18nService);
    checklistState = TestBed.inject(ChecklistStateService);
  });

  afterEach(() => {
    if (originalLanguageDescriptor) {
      Object.defineProperty(Navigator.prototype, 'language', originalLanguageDescriptor);
    }
    if (originalLanguagesDescriptor) {
      Object.defineProperty(Navigator.prototype, 'languages', originalLanguagesDescriptor);
    }
    jest.restoreAllMocks();
    localStorage.clear();
  });

  // Cenário: traduções carregadas com chaves de prefixo comum no namespace ui.
  // Objetivo: uiKeysMatching devolve só as chaves com o prefixo.
  it('should list ui keys matching a prefix', () => {
    translateService.setTranslation('pt-BR', { ui: { fooA: 'a', fooB: 'b', bar: 'c' } }, true);

    expect(service.uiKeysMatching('foo').sort()).toEqual(['fooA', 'fooB']);
  });

  // Cenário: idioma atual sem traduções carregadas.
  // Objetivo: devolver lista vazia, sem erro.
  it('should return no ui keys when translations are not loaded', () => {
    translateService.setTranslation('pt-BR', {}, false);

    expect(service.uiKeysMatching('foo')).toEqual([]);
  });

  it('should switch language signal, invoke TranslateService.use(), and persist preference', () => {
    expect(service.currentLang()).toBe('pt-BR');
    expect(service.translateUi('greeting', { name: 'Alex' })).toBe('Olá, Alex');

    const useSpy = jest.spyOn(translateService, 'use');
    service.setLanguage('en-US');

    expect(useSpy).toHaveBeenCalledWith('en-US');
    expect(service.currentLang()).toBe('en-US');
    expect(service.translateUi('greeting', { name: 'Alex' })).toBe('Hello, Alex');
    expect(JSON.parse(localStorage.getItem(`${LANGUAGE_STORAGE_KEY}_anonymous`) ?? '""')).toBe(
      'en-US',
    );
  });

  it('should fallback to fallbackLang when key is missing in active language and to ID when absent everywhere', () => {
    // Present in en-US (fallbackLang) but absent in pt-BR
    expect(service.getScaleLabel('en_only_scale', SAMPLE_SCHEMA)).toBe('English Fallback Scale');
    expect(service.getItemLabel('en_only_item')).toBe('Fallback Item Label');

    // Absent in both languages -> fallback to ID
    expect(service.getScaleLabel('not_applicable', SAMPLE_SCHEMA)).toBe('Não se aplica');
    expect(service.getParticipantRoleLabel('submissive')).toBe('Submisso(a)');
    expect(service.getParticipantRoleLabel('unknown_participant_role')).toBe(
      'unknown_participant_role',
    );
    expect(service.getScaleLabel('unknown_scale', SAMPLE_SCHEMA)).toBe('unknown_scale');
    expect(service.getGroupTitle('unknown_group')).toBe('unknown_group');
    expect(service.getItemLabel('unknown_item')).toBe('unknown_item');
    expect(service.getOptionLabel('unknown_option')).toBe('unknown_option');
    expect(service.translateUi('nonexistent')).toBe('ui.nonexistent');
  });

  // Cenário: rótulos pedidos pelo valor numérico do enum (escalas 0 a 5 e papéis 0 a 10), não pela chave legada.
  // Objetivo: o i18n resolve `scales.<chave>` e `participantRoles.<chave>` pelo mapa do enum, incluindo o 0.
  it('should resolve scale and participant role labels from numeric enum values, including 0', () => {
    translateService.setTranslation(
      'pt-BR',
      {
        scales: { soft_limit: 'Limite Flexível', curious: 'Curioso', favorite: 'Favorito' },
        participantRoles: {
          switch: 'Switch',
          dominant: 'Dominante',
          sadist: 'Sádico(a)',
          masochist: 'Masoquista',
          fetishist: 'Fetichista',
          rigger: 'Rigger',
          bunny: 'Bunny',
          other: 'Outro',
        },
      },
      true,
    );

    expect(service.getScaleLabel(ChecklistScaleLevelType.NotApplicable, SAMPLE_SCHEMA)).toBe(
      'Não se aplica',
    );
    expect(service.getScaleLabel(ChecklistScaleLevelType.HardLimit, SAMPLE_SCHEMA)).toBe(
      'Limite Rígido',
    );
    expect(service.getScaleLabel(ChecklistScaleLevelType.SoftLimit, SAMPLE_SCHEMA)).toBe(
      'Limite Flexível',
    );
    expect(service.getScaleLabel(ChecklistScaleLevelType.Curious, SAMPLE_SCHEMA)).toBe('Curioso');
    expect(service.getScaleLabel(ChecklistScaleLevelType.Enjoy, SAMPLE_SCHEMA)).toBe('Gosto');
    expect(service.getScaleLabel(ChecklistScaleLevelType.Favorite, SAMPLE_SCHEMA)).toBe('Favorito');
    expect(service.getScaleLabel(1, SAMPLE_SCHEMA)).toBe(
      service.getScaleLabel('hard_limit', SAMPLE_SCHEMA),
    );

    expect(service.getParticipantRoleLabel(ChecklistParticipantRoleType.Top)).toBe('Top');
    expect(service.getParticipantRoleLabel(ChecklistParticipantRoleType.Bottom)).toBe('Bottom');
    expect(service.getParticipantRoleLabel(ChecklistParticipantRoleType.Submissive)).toBe(
      'Submisso(a)',
    );
    expect(service.getParticipantRoleLabel(ChecklistParticipantRoleType.Rigger)).toBe('Rigger');
    expect(service.getParticipantRoleLabel(8)).toBe(service.getParticipantRoleLabel('rigger'));
    expect(service.getParticipantRoleLabel(ChecklistParticipantRoleType.Other)).toBe('Outro');
  });

  it('should return empty string for missing item tooltip and group description', () => {
    expect(service.getItemTooltip('rope_bondage')).toBe('Uso de cordas de algodão ou juta');
    expect(service.getItemTooltip('safeword_system')).toBe('');
    expect(service.getItemTooltip('missing_item')).toBe('');

    expect(service.getGroupDescription('bondage')).toBe('Restrições físicas e cordas');
    expect(service.getGroupDescription('safety')).toBe('');
    expect(service.getGroupDescription('missing_group')).toBe('');
  });

  // Cenário: chave de texto qualificada do catálogo, com e sem idioma explícito.
  // Objetivo: translateKey resolve no idioma pedido sem fallback e devolve null quando ausente.
  it('should translate qualified catalog keys in the requested language through translateKey', () => {
    // Act / Assert
    expect(service.translateKey('groups.bondage.title')).toBe('Bondage');
    expect(service.translateKey('items.en_only_item.label', undefined, 'pt-BR')).toBeNull();
    expect(service.translateKey('items.en_only_item.label', undefined, 'en-US')).toBe(
      'Fallback Item Label',
    );
    expect(service.translateKey('items.unknown.label')).toBeNull();
  });

  it('should resolve all 4 RolePairId values accurately', () => {
    expect(service.getRoleLabels(ChecklistRolePairType.GivingReceiving)).toEqual({
      primary: 'Praticar (Dar)',
      secondary: 'Receber',
    });
    expect(service.getRoleLabels(ChecklistRolePairType.DominantSubmissive)).toEqual({
      primary: 'Dominador(a)',
      secondary: 'Submisso(a)',
    });
    expect(service.getRoleLabels(ChecklistRolePairType.SelfPartner)).toEqual({
      primary: 'Em mim',
      secondary: 'No(a) parceiro(a)',
    });
    expect(service.getRoleLabels(ChecklistRolePairType.General)).toEqual({
      primary: 'Avaliação Geral',
    });

    service.setLanguage('en-US');
    expect(service.getRoleLabels(ChecklistRolePairType.GivingReceiving)).toEqual({
      primary: 'Giving',
      secondary: 'Receiving',
    });
    expect(service.getRoleLabels(ChecklistRolePairType.General)).toEqual({
      primary: 'General Rating',
    });
  });

  it('should build ResolvedPreviewTexts for the active language and schema', () => {
    const ptPreview = service.buildResolvedPreviewTexts(SAMPLE_SCHEMA, '22/11/2026');
    expect(ptPreview).toEqual({
      title: 'Resumo de Consentimento',
      schemaVersionLabel: 'Versão do Schema',
      generatedAtLabel: 'Gerado em',
      generatedAtValue: '22/11/2026',
      editionLabel: 'Edição Mínima',
      continuedSuffix: '(continuação)',
      notAnsweredLabel: 'Não respondido',
      otherLabel: 'Outro',
      optOutLabels: {
        notApplicable: 'Não se aplica',
        preferNot: 'Prefiro não responder',
        groupLabel: 'Outras respostas',
        exclusiveHint: 'Marcar uma destas substitui a resposta.',
      },
      scales: {
        hard_limit: 'Limite Rígido',
        enjoy: 'Gosto',
      },
      roles: {
        giving_receiving: { primary: 'Praticar (Dar)', secondary: 'Receber' },
        dominant_submissive: { primary: 'Dominador(a)', secondary: 'Submisso(a)' },
        self_partner: { primary: 'Em mim', secondary: 'No(a) parceiro(a)' },
        general: { primary: 'Avaliação Geral' },
      },
      groups: {
        bondage: { title: 'Bondage', description: 'Restrições físicas e cordas' },
        safety: { title: 'Segurança' },
      },
      groupOrders: {},
      locale: 'pt-BR',
      items: {
        rope_bondage: {
          label: 'Bondage com cordas',
          tooltip: 'Uso de cordas de algodão ou juta',
        },
        safeword_system: {
          label: 'Sistema de Safeword',
        },
      },
      options: {
        traffic_light: 'Semáforo (Verde/Amarelo/Vermelho)',
      },
    });

    service.setLanguage('en-US');
    const enPreview = service.buildResolvedPreviewTexts(SAMPLE_SCHEMA, '2026-11-22');
    expect(enPreview.title).toBe('Consent Summary');
    expect(enPreview.scales['hard_limit']).toBe('Hard Limit');
    expect(enPreview.items['rope_bondage']?.label).toBe('Rope bondage');
  });

  // Cenário: catálogos de cada edição nas três culturas, sem as chaves de edição carregadas (cai no texto padrão).
  // Objetivo: o rótulo da edição segue `versionType ?? Minimal`; edições sem nome público não geram o campo.
  it.each([
    ['pt-BR', ChecklistVersionType.Minimal, 'Edição Mínima'],
    ['pt-BR', ChecklistVersionType.Complete, 'Edição Completa'],
    ['pt-BR', ChecklistVersionType.Simplified, 'Edição Simplificada'],
    ['en-US', ChecklistVersionType.Minimal, 'Minimal Edition'],
    ['en-US', ChecklistVersionType.Complete, 'Complete Edition'],
    ['en-US', ChecklistVersionType.Simplified, 'Simplified Edition'],
    ['es-ES', ChecklistVersionType.Minimal, 'Edición Mínima'],
    ['es-ES', ChecklistVersionType.Complete, 'Edición Completa'],
    ['es-ES', ChecklistVersionType.Simplified, 'Edición Simplificada'],
  ] as const)('should resolve the %s edition label of version %s', (lang, versionType, label) => {
    service.setLanguage(lang);

    const texts = service.buildResolvedPreviewTexts(
      { ...SAMPLE_SCHEMA, versionType },
      '22/12/2026',
    );

    expect(texts.editionLabel).toBe(label);
  });

  // Cenário: catálogo sem `versionType` (equivale a Mínima, incluindo o 0) e catálogo UserCustom.
  // Objetivo: ausência vira Mínima sem checagem falsy; edição sem nome público não traz rótulo.
  it('should treat a missing versionType as Minimal and omit the label for custom editions', () => {
    const { versionType: _ignored, ...withoutVersion } = { ...SAMPLE_SCHEMA, versionType: 0 };
    const custom = { ...SAMPLE_SCHEMA, versionType: ChecklistVersionType.UserCustom };

    expect(service.buildResolvedPreviewTexts(withoutVersion, '22/12/2026').editionLabel).toBe(
      'Edição Mínima',
    );
    expect(service.buildResolvedPreviewTexts(custom, '22/12/2026').editionLabel).toBeUndefined();
  });

  describe('group order by language (orderLanguage)', () => {
    const ORDER_PT_BR = {
      ...PT_BR_TRANSLATIONS,
      groups: {
        bondage: { title: 'Bondage', description: 'Restrições físicas e cordas', orderLanguage: 2 },
        safety: { title: 'Segurança', orderLanguage: 1 },
      },
    };
    const ORDER_EN_US = {
      ...EN_US_TRANSLATIONS,
      // en-US não define a ordem de `bondage`: vale o order do catálogo.
      groups: { bondage: { title: 'Bondage' }, safety: { title: 'Safety', orderLanguage: 3 } },
    };

    beforeEach(() => {
      translateService.setTranslation('pt-BR', ORDER_PT_BR as unknown as TranslationObject);
      translateService.setTranslation('en-US', ORDER_EN_US as unknown as TranslationObject);
    });

    // Cenário: idioma com orderLanguage numérico carregado no ngx-translate.
    // Objetivo: o valor numérico é lido; ausente ou de outro idioma devolve null (sem fallback).
    it('should read numeric orderLanguage only from the requested language', () => {
      expect(service.translateNumberKey('groups.safety.orderLanguage', 'pt-BR')).toBe(1);
      expect(service.translateNumberKey('groups.bondage.orderLanguage', 'en-US')).toBeNull();
      expect(service.translateNumberKey('groups.safety.title', 'pt-BR')).toBeNull();
      expect(service.translateNumberKey('groups.unknown.orderLanguage', 'pt-BR')).toBeNull();
    });

    // Cenário: textos de exportação montados com orderLanguage no idioma.
    // Objetivo: groupOrders leva só os grupos que definem o número, para os workers.
    it('should expose groupOrders in the resolved preview texts', () => {
      const ptTexts = service.buildResolvedPreviewTexts(SAMPLE_SCHEMA, '22/12/2026');
      service.setLanguage('en-US');
      const enTexts = service.buildResolvedPreviewTexts(SAMPLE_SCHEMA, '22/12/2026');

      expect(ptTexts.groupOrders).toEqual({ bondage: 2, safety: 1 });
      expect(enTexts.groupOrders).toEqual({ safety: 3 });
    });

    // Cenário: troca de idioma com catálogo carregado (bondage order 1, safety order 2).
    // Objetivo: a ordem dos grupos na tela acompanha o idioma e a categoria ativa segue o grupo.
    it('should reorder the schema groups and keep the active group when the language changes', () => {
      checklistState.initializeSchema(SAMPLE_SCHEMA);
      expect(checklistState.schema()?.groups.map((group) => group.id)).toEqual([
        'safety',
        'bondage',
      ]);
      checklistState.setActiveCategory(1);
      expect(checklistState.state().activeGroupUid).toBe(SAMPLE_SCHEMA.groups[0].groupUid);

      service.setLanguage('en-US');
      TestBed.tick();

      expect(checklistState.schema()?.groups.map((group) => group.id)).toEqual([
        'bondage',
        'safety',
      ]);
      expect(checklistState.activeCategoryIndex()).toBe(0);
      expect(checklistState.state().activeGroupUid).toBe(SAMPLE_SCHEMA.groups[0].groupUid);
    });
  });

  it('should NOT modify or reset ChecklistStateService answers when language changes', () => {
    checklistState.initializeSchema(SAMPLE_SCHEMA);
    checklistState.setItemAnswer('rope_bondage', {
      primaryScale: ChecklistScaleLevelType.Enjoy,
      secondaryScale: ChecklistScaleLevelType.HardLimit,
    });
    checklistState.setItemAnswer('safeword_system', { selectedOption: 'traffic_light' });

    const beforeSwitch = checklistState.answers();
    service.setLanguage('en-US');
    service.setLanguage('pt-BR');

    expect(checklistState.answers()).toEqual(beforeSwitch);
    expect(checklistState.answeredItemsCount()).toBe(2);
  });

  it('should hydrate persisted language from localStorage and handle item-level rolePairId and fallback preview UI strings', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify('en-US'));
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });

    const freshTranslate = TestBed.inject(TranslateService);
    freshTranslate.setTranslation('en-US', {
      scales: { enjoy: 'Enjoy' },
      roles: {
        dominant_submissive: {
          primary: 'Top',
          secondary: 'Bottom',
          primaryTooltip: 'Top tooltip text',
          secondaryTooltip: 'Bottom tooltip text',
        },
      },
      groups: { g1: { title: 'Group 1' } },
      items: { i1: { label: 'Item 1' } },
    });

    const freshI18n = TestBed.inject(I18nService);
    expect(freshI18n.currentLang()).toBe('en-US');

    const schemaWithItemRole: ChecklistSchema = {
      schemaVersion: '1.0.0',
      scales: [
        {
          id: ChecklistScaleLevelType.Enjoy,
          order: 1,
          color: '#388e3c',
          contrastColor: '#ffffff',
          icon: 'pi pi-check',
        },
      ],
      groups: [
        buildGroup({
          id: 'g1',
          order: 1,
          defaultDualRole: false,
          rolePairId: ChecklistRolePairType.General,
          items: [
            {
              id: 'i1',
              type: ChecklistQuestionType.ScaleMatrix,
              dualRole: true,
              rolePairId: ChecklistRolePairType.DominantSubmissive,
            },
          ],
        }),
      ],
    };

    const preview = freshI18n.buildResolvedPreviewTexts(schemaWithItemRole, '2026-11-22');
    expect(preview.title).toBe('Checklist');
    expect(preview.notAnsweredLabel).toBe('Not answered');
    expect(preview.roles['dominant_submissive']).toEqual({
      primary: 'Top',
      secondary: 'Bottom',
      primaryTooltip: 'Top tooltip text',
      secondaryTooltip: 'Bottom tooltip text',
    });
    expect(freshI18n.availableLocales.map((l) => l.code)).toEqual(['pt-BR', 'en-US', 'es-ES']);
    expect(document.documentElement.lang).toBe('en-US');
  });

  // Cenário: Inicialização sem idioma salvo e sem lang fixo em provideTranslateService (como em appConfig).
  // Objetivo: Detectar automaticamente o idioma preferido do navegador e permitir limpar override manual.
  it('should auto-detect browser language when no saved preference or hardcoded lang is configured', async () => {
    Object.defineProperty(Navigator.prototype, 'languages', {
      configurable: true,
      get: () => ['nl-NL', 'en-GB'],
    });
    Object.defineProperty(Navigator.prototype, 'language', {
      configurable: true,
      get: () => 'en-GB',
    });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'en-US', langs: ['pt-BR', 'en-US', 'es-ES'] }),
      ],
    });

    const autoTranslate = TestBed.inject(TranslateService);
    autoTranslate.setTranslation('pt-BR', PT_BR_TRANSLATIONS);
    autoTranslate.setTranslation('en-US', EN_US_TRANSLATIONS);

    const autoI18n = TestBed.inject(I18nService);
    await firstValueFrom(autoI18n.initialize());

    expect(autoI18n.currentLang()).toBe('en-US');
    expect(autoI18n.isBrowserDefault()).toBe(true);
    expect(document.documentElement.lang).toBe('en-US');
    expect(autoI18n.translateUi('greeting', { name: 'Alex' })).toBe('Hello, Alex');

    autoI18n.setLanguage('pt-BR');
    expect(autoI18n.isBrowserDefault()).toBe(false);
    expect(autoI18n.currentLang()).toBe('pt-BR');

    autoI18n.clearSavedLanguage();
    expect(autoI18n.isBrowserDefault()).toBe(true);
    expect(autoI18n.currentLang()).toBe('en-US');
    expect(localStorage.getItem(`${LANGUAGE_STORAGE_KEY}_anonymous`)).toBeNull();

    // Agora simulando navegador em espanhol
    Object.defineProperty(Navigator.prototype, 'languages', {
      configurable: true,
      get: () => ['es-MX', 'en-US'],
    });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'en-US', langs: ['pt-BR', 'en-US', 'es-ES'] }),
      ],
    });

    const esTranslate = TestBed.inject(TranslateService);
    esTranslate.setTranslation('es-ES', {
      ...EN_US_TRANSLATIONS,
      ui: { greeting: 'Hola, {{name}}' },
    });

    const esI18n = TestBed.inject(I18nService);
    await firstValueFrom(esI18n.initialize());
    expect(esI18n.currentLang()).toBe('es-ES');
    expect(document.documentElement.lang).toBe('es-ES');

    // Agora simulando navegador em português
    Object.defineProperty(Navigator.prototype, 'languages', {
      configurable: true,
      get: () => ['pt-BR', 'en-US'],
    });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'en-US', langs: ['pt-BR', 'en-US', 'es-ES'] }),
      ],
    });

    const ptTranslate = TestBed.inject(TranslateService);
    ptTranslate.setTranslation('pt-BR', PT_BR_TRANSLATIONS);
    ptTranslate.setTranslation('en-US', EN_US_TRANSLATIONS);

    const ptI18n = TestBed.inject(I18nService);
    await firstValueFrom(ptI18n.initialize());
    expect(ptI18n.currentLang()).toBe('pt-BR');
    expect(ptI18n.isBrowserDefault()).toBe(true);
    expect(document.documentElement.lang).toBe('pt-BR');
  });
});

describe('I18nService edition label with the real bundles', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: bundles reais dos três idiomas carregados, para o texto padrão não mascarar uma chave encurtada.
  // Objetivo: prévia e exportações recebem o rótulo completo da edição, também para a Mínima (0).
  it.each([
    ['pt-BR', ChecklistVersionType.Minimal, 'Edição Mínima'],
    ['pt-BR', ChecklistVersionType.Complete, 'Edição Completa'],
    ['pt-BR', ChecklistVersionType.Simplified, 'Edição Simplificada'],
    ['en-US', ChecklistVersionType.Minimal, 'Minimal Edition'],
    ['en-US', ChecklistVersionType.Complete, 'Complete Edition'],
    ['en-US', ChecklistVersionType.Simplified, 'Simplified Edition'],
    ['es-ES', ChecklistVersionType.Minimal, 'Edición Mínima'],
    ['es-ES', ChecklistVersionType.Complete, 'Edición Completa'],
    ['es-ES', ChecklistVersionType.Simplified, 'Edición Simplificada'],
  ] as const)('should label the %s edition %s from the bundle', (lang, versionType, label) => {
    // Arrange
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideTranslateService({ lang, fallbackLang: lang })],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation(lang, loadLocaleBundle(lang).mergedUi as never);
    translate.use(lang);
    const service = TestBed.inject(I18nService);
    service.setLanguage(lang);

    // Act
    const texts = service.buildResolvedPreviewTexts(
      { ...SAMPLE_SCHEMA, versionType },
      '23/12/2026',
    );

    // Assert
    expect(texts.editionLabel).toBe(label);
  });

  // Cenário: bundles reais, as três edições e os três idiomas.
  // Objetivo: a Simplificada usa Não/Talvez/Sim; Mínima e Completa mantêm os rótulos atuais de `scales`.
  it.each([
    [
      'pt-BR',
      {
        hard_limit: 'Limite Rígido (Não)',
        soft_limit: 'Limite Flexível (Ressalvas)',
        curious: 'Interesse / Curiosidade',
        enjoy: 'Gosto',
        favorite: 'Favorito',
        not_applicable: 'Não se aplica / Não responder',
      },
      {
        hard_limit: 'Não',
        curious: 'Talvez',
        enjoy: 'Sim',
        not_applicable: 'Não respondido',
      },
    ],
    [
      'en-US',
      {
        hard_limit: 'Hard Limit (No)',
        soft_limit: 'Soft Limit (With caveats)',
        curious: 'Interested / Curious',
        enjoy: 'Enjoy',
        favorite: 'Favorite',
        not_applicable: 'N/A / Prefer not to answer',
      },
      {
        hard_limit: 'No',
        curious: 'Maybe',
        enjoy: 'Yes',
        not_applicable: 'Not entered',
      },
    ],
    [
      'es-ES',
      {
        hard_limit: 'Límite Rígido (No)',
        soft_limit: 'Límite Flexible (Con reservas)',
        curious: 'Interés / Curiosidad',
        enjoy: 'Me gusta',
        favorite: 'Favorito',
        not_applicable: 'No aplica / No responder',
      },
      {
        hard_limit: 'No',
        curious: 'Tal vez',
        enjoy: 'Sí',
        not_applicable: 'Sin respuesta',
      },
    ],
  ] as const)(
    'should resolve scale labels of the three editions in %s',
    (lang, currentLabels, simplifiedLabels) => {
      // Arrange
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideTranslateService({ lang, fallbackLang: lang })],
      });
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation(lang, loadLocaleBundle(lang).mergedUi as never);
      translate.use(lang);
      const service = TestBed.inject(I18nService);
      service.setLanguage(lang);
      const simplifiedSchema: ChecklistSchema = {
        ...SAMPLE_SCHEMA,
        versionType: ChecklistVersionType.Simplified,
        scales: [
          {
            id: ChecklistScaleLevelType.NotApplicable,
            order: 0,
            color: '#9e9e9e',
            contrastColor: '#111827',
            icon: 'pi pi-minus',
          },
          {
            id: ChecklistScaleLevelType.HardLimit,
            order: 1,
            color: '#d32f2f',
            contrastColor: '#ffffff',
            icon: 'pi pi-ban',
          },
          {
            id: ChecklistScaleLevelType.Curious,
            order: 3,
            color: '#fbc02d',
            contrastColor: '#111827',
            icon: 'pi pi-question-circle',
          },
          {
            id: ChecklistScaleLevelType.Enjoy,
            order: 4,
            color: '#388e3c',
            contrastColor: '#ffffff',
            icon: 'pi pi-check',
          },
        ],
      };
      const currentKeys = [
        'hard_limit',
        'soft_limit',
        'curious',
        'enjoy',
        'favorite',
        'not_applicable',
      ] as const;
      const simplifiedKeys = ['hard_limit', 'curious', 'enjoy', 'not_applicable'] as const;

      for (const versionType of [
        ChecklistVersionType.Minimal,
        ChecklistVersionType.Complete,
      ] as const) {
        const schema = { ...SAMPLE_SCHEMA, versionType };
        const texts = service.buildResolvedPreviewTexts(schema, '27/12/2026');
        for (const key of currentKeys) {
          expect(service.getScaleLabel(key, schema)).toBe(currentLabels[key]);
        }
        expect(texts.scales['hard_limit']).toBe(currentLabels.hard_limit);
        expect(texts.scales['enjoy']).toBe(currentLabels.enjoy);
      }

      const simplifiedTexts = service.buildResolvedPreviewTexts(simplifiedSchema, '27/12/2026');
      for (const key of simplifiedKeys) {
        expect(service.getScaleLabel(key, simplifiedSchema)).toBe(simplifiedLabels[key]);
        expect(simplifiedTexts.scales[key]).toBe(simplifiedLabels[key]);
      }
    },
  );

  // Cenário: bundles reais dos pares de papéis nas três culturas.
  // Objetivo: getRoleLabels entrega a frase de cada lado.
  it.each([
    [
      'pt-BR',
      'Eu faço na outra pessoa',
      'A outra pessoa faz em mim',
      'Eu uso',
      'Eu conduzo a cena',
    ],
    [
      'en-US',
      'I do it to the other person',
      'The other person does it to me',
      'I wear or use it',
      'I lead the scene',
    ],
    [
      'es-ES',
      'Yo se lo hago a la otra persona',
      'La otra persona me lo hace a mí',
      'Yo lo uso',
      'Yo guío la escena',
    ],
  ])('should resolve the role phrases in %s', (lang, giving, receiving, self, dominant) => {
    // Arrange
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideTranslateService({ lang, fallbackLang: lang })],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation(lang, loadLocaleBundle(lang).mergedUi as never);
    translate.use(lang);
    const service = TestBed.inject(I18nService);
    service.setLanguage(lang as SupportedLanguage);

    // Act
    const pair = service.getRoleLabels(ChecklistRolePairType.GivingReceiving);
    const own = service.getRoleLabels(ChecklistRolePairType.SelfPartner);
    const dom = service.getRoleLabels(ChecklistRolePairType.DominantSubmissive);

    // Assert
    expect([pair.primaryPhrase, pair.secondaryPhrase]).toEqual([giving, receiving]);
    expect(own.primaryPhrase).toBe(self);
    expect(dom.primaryPhrase).toBe(dominant);
    expect([dom.primary, dom.secondary]).toEqual(['Top', 'Bottom']);
    expect([own.secondaryPhrase, dom.secondaryPhrase].every(Boolean)).toBe(true);
    const general = service.getRoleLabels(ChecklistRolePairType.General);
    expect(
      [
        pair.primaryTooltip,
        pair.secondaryTooltip,
        own.primaryTooltip,
        own.secondaryTooltip,
        dom.primaryTooltip,
        dom.secondaryTooltip,
        general.primaryTooltip,
      ].every((tip) => typeof tip === 'string' && tip.trim().length > 0),
    ).toBe(true);
  });
});
