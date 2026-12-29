import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ChecklistDraft, ChecklistSchema, OTHER_OPTION_VALUE } from '../models';
import { ChecklistStateService } from './checklist-state.service';
import {
  CHECKLIST_STORAGE_KEY,
  LocalStoragePersistenceService,
} from './local-storage-persistence.service';
import {
  buildCompleteEditionSchema,
  buildGroup,
  buildMinimalEditionSchema,
  buildSchema,
  EDITION_COMPLETE_ONLY_CHOICE_ID,
  EDITION_COMPLETE_ONLY_ITEM_ID,
  EDITION_SHARED_ITEM_ID,
  fixtureUid,
} from '../testing/checklist-schema.fixtures';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import { ChecklistCatalogService } from './checklist-catalog.service';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories/user-preferences.repository';
import {
  ChecklistOptOutType,
  ChecklistItemOriginType,
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../models/enums';

const TEST_SCHEMA: ChecklistSchema = {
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
      id: ChecklistScaleLevelType.Curious,
      order: 2,
      color: '#fbc02d',
      contrastColor: '#000000',
      icon: 'pi pi-question',
    },
    {
      id: ChecklistScaleLevelType.Enjoy,
      order: 3,
      color: '#388e3c',
      contrastColor: '#ffffff',
      icon: 'pi pi-check',
    },
    {
      id: ChecklistScaleLevelType.Favorite,
      order: 4,
      color: '#1976d2',
      contrastColor: '#ffffff',
      icon: 'pi pi-star',
    },
  ],
  groups: [
    buildGroup({
      id: 'bondage',
      order: 1,
      defaultDualRole: true,
      rolePairId: ChecklistRolePairType.GivingReceiving,
      items: [
        { id: 'rope_bondage', type: ChecklistQuestionType.ScaleMatrix, dualRole: true },
        { id: 'cuffs', type: ChecklistQuestionType.ScaleMatrix, dualRole: false },
      ],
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
          options: ['traffic_light', 'custom_word'],
          allowOtherOption: true,
        },
        {
          id: 'aftercare_prefs',
          type: ChecklistQuestionType.MultipleChoice,
          options: ['cuddling', 'water', 'space'],
          allowOtherOption: true,
        },
        {
          id: 'medical_notes',
          type: ChecklistQuestionType.RestrictedText,
          maxLength: 300,
        },
      ],
    }),
  ],
};
import { ChecklistVersionType } from '../models/enums';
import { projectSimplifiedCatalog } from '../utils/simplified-catalog.helper';

import rawComplete from '../../../assets/schemas/checklist-v1-complete.json';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import { parseAndValidateDraftContent } from '../workers/draft-import.processor';
import { MERGED_QUESTIONS } from '../utils/merged-questions';

const GUEST_STATE_KEY = resolveScopedStorageKey(CHECKLIST_STORAGE_KEY, null);

describe('ChecklistStateService', () => {
  let service: ChecklistStateService;
  let persistence: LocalStoragePersistenceService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    persistence = TestBed.inject(LocalStoragePersistenceService);
    service = TestBed.inject(ChecklistStateService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  describe('opt-out', () => {
    // Cenário: recusa (valor 0) sobre um texto e depois um texto novo sobre a recusa.
    // Objetivo: a recusa apaga o conteúdo e o conteúdo novo apaga a recusa.
    it('should keep the opt-out and the content mutually exclusive', () => {
      // Arrange
      service.setItemAnswer('notes', { customText: 'secret' });

      // Act
      service.setItemAnswer('notes', { optOut: ChecklistOptOutType.NotApplicable });
      const refused = service.answers()['notes'];
      service.setItemAnswer('notes', { customText: 'new' });

      // Assert
      expect(refused).toEqual({ optOut: ChecklistOptOutType.NotApplicable });
      expect(service.answers()['notes']).toEqual({ customText: 'new' });
    });

    // Cenário: patch que limpa a recusa sem outro conteúdo.
    // Objetivo: a entrada sai do estado.
    it('should remove the entry when the only opt-out is cleared', () => {
      // Arrange
      service.setItemAnswer('notes', { optOut: ChecklistOptOutType.PreferNotToAnswer });

      // Act
      service.setItemAnswer('notes', { optOut: undefined });

      // Assert
      expect(service.answers()).toEqual({});
    });
  });

  it('should initialize with default state when storage is empty', () => {
    expect(service.schema()).toBeNull();
    expect(service.answers()).toEqual({});
    expect(service.viewMode()).toBe('stepper');
    expect(service.activeCategoryIndex()).toBe(0);
    expect(service.searchQuery()).toBe('');
    expect(service.lastUpdatedAt()).toBeNull();
    expect(service.totalItemsCount()).toBe(0);
    expect(service.answeredItemsCount()).toBe(0);
    expect(service.progressPercentage()).toBe(0);
    expect(service.filteredGroups()).toEqual([]);
    expect(service.nextCategory()).toBe(false);
  });

  it('should hydrate non-sensitive navigation state and purge legacy plaintext answers on construction', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: '1.0.0',
        answers: {
          rope_bondage: {
            primaryScale: ChecklistScaleLevelType.Enjoy,
            secondaryScale: ChecklistScaleLevelType.Curious,
          },
        },
        viewMode: 'full',
        activeCategoryIndex: 1,
        lastUpdatedAt: '2026-11-22T10:00:00.000Z',
      }),
    );

    TestBed.configureTestingModule({});
    const hydratedService = TestBed.inject(ChecklistStateService);
    const localPersistence = TestBed.inject(LocalStoragePersistenceService);

    expect(hydratedService.answers()).toEqual({});
    expect(hydratedService.viewMode()).toBe('full');
    expect(hydratedService.activeCategoryIndex()).toBe(1);
    expect(hydratedService.lastUpdatedAt()).toBeNull();

    const sanitized = localPersistence.load<Record<string, unknown>>(GUEST_STATE_KEY);
    // Estado legado 1.0.0 é aceito e regravado já na versão atual do catálogo.
    expect(sanitized).toEqual({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Minimal,
      viewMode: 'full',
      activeCategoryIndex: 1,
      activeGroupUid: null,
    });
  });

  it('should ignore persisted state if schemaVersion mismatches', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: '0.9.0',
        answers: { rope_bondage: { primaryScale: ChecklistScaleLevelType.Enjoy } },
        viewMode: 'full',
        activeCategoryIndex: 3,
      }),
    );

    TestBed.configureTestingModule({});
    const freshService = TestBed.inject(ChecklistStateService);

    expect(freshService.answers()).toEqual({});
    expect(freshService.viewMode()).toBe('stepper');
    expect(freshService.activeCategoryIndex()).toBe(0);
  });

  // Cenário: Estado de navegação salvo na versão anterior do catálogo (2.0).
  // Objetivo: Hidratar o estado (2.0 continua aceita na restauração) e regravar na versão atual, 3.0.
  it('should hydrate persisted navigation state saved with catalog schema 2.0', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({ schemaVersion: '2.0', viewMode: 'classic', activeCategoryIndex: 2 }),
    );

    TestBed.configureTestingModule({});
    const hydratedService = TestBed.inject(ChecklistStateService);

    expect(hydratedService.viewMode()).toBe('classic');
    expect(hydratedService.activeCategoryIndex()).toBe(2);
    expect(hydratedService.state().schemaVersion).toBe('3.1');
  });

  // Cenário: Autosave criptografado antigo (1.0.0, 1.1.0 e 2.0) e atual (3.0) restaurados no mesmo serviço.
  // Objetivo: Garantir que a ponte aceita ambas as versões e continua recusando versões desconhecidas.
  it.each(['1.0.0', '1.1.0', '2.0', '3.0', '3.1'])(
    'should restore encrypted autosave snapshot with schemaVersion %s',
    (schemaVersion) => {
      service.restoreFromEncryptedAutosave({
        schemaVersion,
        answers: { cuffs: { primaryScale: ChecklistScaleLevelType.Favorite } },
        viewMode: 'full',
      });

      expect(service.answers()).toEqual({
        cuffs: { primaryScale: ChecklistScaleLevelType.Favorite },
      });
      expect(service.viewMode()).toBe('full');
    },
  );

  // Cenário: snapshot com versionType e snapshot antigo sem o campo.
  // Objetivo: ida e volta do campo no autosave; ausência equivale a Mínima (0 é valor).
  it('should restore versionType from the snapshot and default to Minimal when absent', () => {
    service.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Complete,
      answers: {},
    });
    expect(service.versionType()).toBe(ChecklistVersionType.Complete);
    expect(service.exportDraftSnapshot('pt-BR').versionType).toBe(ChecklistVersionType.Complete);

    service.restoreFromEncryptedAutosave({ schemaVersion: '3.0', answers: {} });
    expect(service.versionType()).toBe(ChecklistVersionType.Minimal);
  });

  // Cenário: snapshot com versionType desconhecido (99) e outro com 0.
  // Objetivo: preservar o valor recebido (nunca rebaixar para Mínima) e marcar a edição como não suportada; 0 é suportado.
  it('should preserve an unknown versionType on restore and flag it as unsupported', () => {
    service.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: 99 as ChecklistVersionType,
      answers: {},
    });
    expect(service.versionType()).toBe(99);
    expect(service.isVersionSupported()).toBe(false);

    service.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Minimal,
      answers: {},
    });
    expect(service.versionType()).toBe(ChecklistVersionType.Minimal);
    expect(service.isVersionSupported()).toBe(true);
  });

  // Cenário: rascunho importado com versionType sem catálogo estático (2 = UserCustom, 3 = TemplateCustom, 99 = desconhecido) e outros com 0 ou sem o campo.
  // Objetivo: recusar os sem catálogo sem alterar o estado; aceitar 0 e ausência como Mínima.
  it.each([2, 3, 99])('should refuse importDraft with versionType %p', (value) => {
    service.importDraft({
      schemaVersion: '3.1',
      exportedAt: '2026-12-20T10:00:00.000Z',
      language: 'pt-BR',
      versionType: value as ChecklistVersionType,
      answers: { cuffs: { primaryScale: ChecklistScaleLevelType.Favorite } },
    });

    expect(service.answers()).toEqual({});
    expect(service.versionType()).toBe(ChecklistVersionType.Minimal);
  });

  it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Complete, undefined])(
    'should accept importDraft with versionType %p',
    (value) => {
      service.importDraft({
        schemaVersion: '3.1',
        exportedAt: '2026-12-20T10:00:00.000Z',
        language: 'pt-BR',
        versionType: value,
        answers: { cuffs: { primaryScale: ChecklistScaleLevelType.Favorite } },
      });

      expect(Object.keys(service.answers())).toEqual(['cuffs']);
      expect(service.versionType()).toBe(value ?? ChecklistVersionType.Minimal);
    },
  );

  // Cenário: checklist Completa restaurado do autosave.
  // Objetivo: preservar o versionType 1 e marcar a edição como suportada (preenchível e salvável).
  it('should support a restored Complete checklist', () => {
    service.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Complete,
      answers: {},
    });

    expect(service.versionType()).toBe(ChecklistVersionType.Complete);
    expect(service.isVersionSupported()).toBe(true);
  });

  // Cenário: estado Mínima com o catálogo da Completa carregado (versionType 1 na raiz).
  // Objetivo: a edição do checklist não bate com a do catálogo carregado: não suportada (protege contra regravar pelo catálogo errado).
  it('should not support a Minimal checklist when the loaded catalog is the Complete one', () => {
    service.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Minimal,
      answers: {},
    });
    service.initializeSchema({ ...TEST_SCHEMA, versionType: ChecklistVersionType.Complete });

    expect(service.versionType()).toBe(ChecklistVersionType.Minimal);
    expect(service.isVersionSupported()).toBe(false);
  });

  // Cenário: estado Mínima com catálogo carregado sem versionType na raiz (catálogo antigo).
  // Objetivo: sem versionType no catálogo, vale só o registro de edições preenchíveis: suportada.
  it('should support a Minimal checklist when the loaded catalog has no versionType', () => {
    service.restoreFromEncryptedAutosave({
      schemaVersion: '3.1',
      versionType: ChecklistVersionType.Minimal,
      answers: {},
    });
    const { versionType: _omitted, ...withoutVersionType } = TEST_SCHEMA;
    service.initializeSchema(withoutVersionType as ChecklistSchema);

    expect(service.isVersionSupported()).toBe(true);
  });

  // Cenário: Estado local novo, sem nenhum dado persistido.
  // Objetivo: Confirmar que a versão padrão do estado é a do catálogo 3.1.
  it('should use catalog schema 3.1 as the default state version', () => {
    expect(service.state().schemaVersion).toBe('3.1');
  });

  // Cenário: Estado legado salvo com viewMode='accordion' e troca para 'classic'.
  // Objetivo: Migrar 'accordion' para 'stepper' na hidratação e persistir o novo modo 'classic'.
  it('should migrate legacy accordion persisted mode to stepper and persist classic mode', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: '1.0.0',
        answers: {},
        viewMode: 'accordion',
        activeCategoryIndex: 0,
      }),
    );

    TestBed.configureTestingModule({});
    const migratedService = TestBed.inject(ChecklistStateService);
    expect(migratedService.viewMode()).toBe('stepper');

    migratedService.setViewMode('classic');
    expect(migratedService.viewMode()).toBe('classic');
    expect(persistence.load<{ viewMode: string }>(GUEST_STATE_KEY)?.viewMode).toBe('classic');
  });

  // Cenário: o state inicia o schema da edição Completa, já carregada no catálogo.
  // Objetivo: initializeSchema ativa a edição do schema (Completa) e, para schema sem versionType, a Mínima.
  it('should activate the schema edition in the catalog on initializeSchema', () => {
    const catalog = TestBed.inject(ChecklistCatalogService);
    const activateSpy = jest.spyOn(catalog, 'activate');

    service.initializeSchema({ ...TEST_SCHEMA, versionType: ChecklistVersionType.Complete });
    service.initializeSchema({ ...TEST_SCHEMA, versionType: undefined });

    expect(activateSpy).toHaveBeenNthCalledWith(1, ChecklistVersionType.Complete);
    expect(activateSpy).toHaveBeenNthCalledWith(2, ChecklistVersionType.Minimal);
  });

  it('should clamp activeCategoryIndex when initializeSchema is called', () => {
    service.setActiveCategory(10);
    expect(service.activeCategoryIndex()).toBe(10);

    service.initializeSchema(TEST_SCHEMA);
    expect(service.schema()).toEqual(TEST_SCHEMA);
    expect(service.activeCategoryIndex()).toBe(1);

    service.initializeSchema({ ...TEST_SCHEMA, groups: [] });
    expect(service.activeCategoryIndex()).toBe(0);
  });

  it('should update primaryScale without overwriting secondaryScale in dual-role mode and avoid plaintext storage', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.setItemAnswer('rope_bondage', { primaryScale: ChecklistScaleLevelType.Enjoy });
    service.setItemAnswer('rope_bondage', { secondaryScale: ChecklistScaleLevelType.Curious });
    service.setItemAnswer('rope_bondage', { primaryScale: ChecklistScaleLevelType.Favorite });

    expect(service.answers()['rope_bondage']).toEqual({
      primaryScale: ChecklistScaleLevelType.Favorite,
      secondaryScale: ChecklistScaleLevelType.Curious,
    });
    expect(service.lastUpdatedAt()).not.toBeNull();

    const stored = persistence.load<Record<string, unknown>>(GUEST_STATE_KEY);
    expect(stored?.['answers']).toBeUndefined();
  });

  it('should remove item entry when all answer fields become empty and clear via clearItemAnswer', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.setItemAnswer('rope_bondage', {
      primaryScale: ChecklistScaleLevelType.Enjoy,
      secondaryScale: ChecklistScaleLevelType.Curious,
    });
    service.setItemAnswer('rope_bondage', {
      primaryScale: undefined,
      secondaryScale: undefined,
    });
    expect(service.answers()['rope_bondage']).toBeUndefined();

    service.setItemAnswer('cuffs', { primaryScale: ChecklistScaleLevelType.HardLimit });
    expect(service.answers()['cuffs']).toEqual({ primaryScale: ChecklistScaleLevelType.HardLimit });

    service.clearItemAnswer('cuffs');
    expect(service.answers()['cuffs']).toBeUndefined();

    const beforeUpdatedAt = service.lastUpdatedAt();
    service.clearItemAnswer('nonexistent_item');
    expect(service.lastUpdatedAt()).toBe(beforeUpdatedAt);
  });

  it('should evaluate regular single_choice and multiple_choice options accurately', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.setItemAnswer('safeword_system', { selectedOption: 'traffic_light' });
    service.setItemAnswer('aftercare_prefs', { selectedOptions: ['cuddling'] });
    expect(service.answeredItemsCount()).toBe(2);

    service.setItemAnswer('safeword_system', { selectedOption: '   ' });
    service.setItemAnswer('aftercare_prefs', { selectedOptions: [] });
    expect(service.answeredItemsCount()).toBe(0);
  });

  it('should calculate answeredItemsCount and progressPercentage accurately across all question types', () => {
    service.initializeSchema(TEST_SCHEMA);
    expect(service.totalItemsCount()).toBe(5);
    expect(service.answeredItemsCount()).toBe(0);
    expect(service.progressPercentage()).toBe(0);

    // 1. scale_matrix dual-role (either primary or secondary counts)
    service.setItemAnswer('rope_bondage', { secondaryScale: ChecklistScaleLevelType.Curious });
    expect(service.answeredItemsCount()).toBe(1);
    expect(service.progressPercentage()).toBe(20);

    // 2. single_choice with OTHER_OPTION_VALUE requires non-whitespace otherText
    service.setItemAnswer('safeword_system', {
      selectedOption: OTHER_OPTION_VALUE,
      otherText: '   ',
    });
    expect(service.answeredItemsCount()).toBe(1);

    service.setItemAnswer('safeword_system', { otherText: 'Pineapple' });
    expect(service.answeredItemsCount()).toBe(2);

    // 3. multiple_choice: empty or only OTHER_OPTION_VALUE with whitespace doesn't count
    service.setItemAnswer('aftercare_prefs', {
      selectedOptions: [OTHER_OPTION_VALUE],
      otherText: '  ',
    });
    expect(service.answeredItemsCount()).toBe(2);

    // Adding a regular option alongside OTHER_OPTION_VALUE counts as answered
    service.setItemAnswer('aftercare_prefs', {
      selectedOptions: ['water', OTHER_OPTION_VALUE],
      otherText: '',
    });
    expect(service.answeredItemsCount()).toBe(3);

    // 4. restricted_text: whitespace-only does not count
    service.setItemAnswer('medical_notes', { customText: '   \n\t  ' });
    expect(service.answeredItemsCount()).toBe(3);

    service.setItemAnswer('medical_notes', { customText: 'Bad knee' });
    expect(service.answeredItemsCount()).toBe(4);
    expect(service.progressPercentage()).toBe(80);

    // 5. Complete last item
    service.setItemAnswer('cuffs', { primaryScale: ChecklistScaleLevelType.Enjoy });
    expect(service.answeredItemsCount()).toBe(5);
    expect(service.progressPercentage()).toBe(100);
  });

  it('should filter groups by searchQuery (ID and translated labels)', () => {
    service.initializeSchema(TEST_SCHEMA);
    service.setSearchableLabels({
      rope_bondage: 'Bondage com Cordas',
      cuffs: 'Algemas',
      safeword_system: 'Sistema de Palavra de Segurança',
      aftercare_prefs: 'Preferências de Aftercare',
      medical_notes: 'Notas Médicas',
    });

    // Search by translated label
    service.setSearchQuery('cordas');
    let groups = service.filteredGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].id).toBe('bondage');
    expect(groups[0].items.map((i) => i.id)).toEqual(['rope_bondage']);

    // Search by item ID (case-insensitive)
    service.setSearchQuery('AFTERCARE');
    groups = service.filteredGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].id).toBe('safety');
    expect(groups[0].items.map((i) => i.id)).toEqual(['aftercare_prefs']);
  });

  it('should persist viewMode and navigate categories with nextCategory() boundary', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.setViewMode('full');
    expect(service.viewMode()).toBe('full');
    expect(persistence.load<{ viewMode: string }>(GUEST_STATE_KEY)?.viewMode).toBe('full');

    service.setActiveCategory(-5);
    expect(service.activeCategoryIndex()).toBe(0);

    expect(service.nextCategory()).toBe(true);
    expect(service.activeCategoryIndex()).toBe(1);
    expect(
      persistence.load<{ activeCategoryIndex: number }>(GUEST_STATE_KEY)?.activeCategoryIndex,
    ).toBe(1);

    // At last group (index 1 of 2 groups), nextCategory returns false
    expect(service.nextCategory()).toBe(false);
    expect(service.activeCategoryIndex()).toBe(1);
  });

  it('should importDraft, exportDraftSnapshot, and restore normalized state from encrypted autosave', () => {
    service.initializeSchema(TEST_SCHEMA);

    const draft: ChecklistDraft = {
      schemaVersion: '1.0.0',
      exportedAt: '2026-11-22T09:00:00.000Z',
      language: 'en-US',
      answers: {
        cuffs: { primaryScale: ChecklistScaleLevelType.Favorite },
        aftercare_prefs: { selectedOptions: ['cuddling', 'water'] },
      },
    };

    service.importDraft(draft);
    expect(service.answers()).toEqual(draft.answers);
    expect(service.answeredItemsCount()).toBe(2);
    expect(persistence.load<Record<string, unknown>>(GUEST_STATE_KEY)?.['answers']).toBeUndefined();

    const exported = service.exportDraftSnapshot('pt-BR');
    expect(exported.schemaVersion).toBe('1.0.0');
    expect(exported.language).toBe('pt-BR');
    expect(exported.answers).toEqual(draft.answers);
    expect(exported.exportedAt).toBeTruthy();

    // Ensure exported snapshot arrays are decoupled from internal state
    expect(exported.answers['aftercare_prefs']?.selectedOptions).not.toBe(
      service.answers()['aftercare_prefs']?.selectedOptions,
    );

    // Incompatible schema version is ignored
    service.restoreFromEncryptedAutosave({
      schemaVersion: '9.9.9',
      answers: { cuffs: { primaryScale: ChecklistScaleLevelType.HardLimit } },
    });
    expect(service.answers()).toEqual(draft.answers);

    // Valid snapshot restores normalized answers and clamped navigation state
    service.restoreFromEncryptedAutosave({
      schemaVersion: '1.0.0',
      answers: {
        rope_bondage: {
          primaryScale: ChecklistScaleLevelType.Enjoy,
          secondaryScale: ChecklistScaleLevelType.Curious,
        },
      },
      viewMode: 'classic',
      activeCategoryIndex: 99,
      savedAt: '2026-11-22T15:30:00.000Z',
    });
    expect(service.answers()).toEqual({
      rope_bondage: {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        secondaryScale: ChecklistScaleLevelType.Curious,
      },
    });
    expect(service.viewMode()).toBe('classic');
    expect(service.activeCategoryIndex()).toBe(1);
    expect(service.lastUpdatedAt()).toBe('2026-11-22T15:30:00.000Z');
  });

  // Cenário: Usuário navega para um grupo e o estado é persistido localmente.
  // Objetivo: Gravar o UID do grupo ativo junto do índice e hidratá-lo na construção seguinte.
  it('should persist activeGroupUid on setActiveCategory and hydrate it on construction', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.setActiveCategory(1);

    const safetyUid = fixtureUid('group', 'safety');
    expect(service.state().activeGroupUid).toBe(safetyUid);
    expect(persistence.load<Record<string, unknown>>(GUEST_STATE_KEY)?.['activeGroupUid']).toBe(
      safetyUid,
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const hydrated = TestBed.inject(ChecklistStateService);
    expect(hydrated.state().activeGroupUid).toBe(safetyUid);
    expect(hydrated.activeCategoryIndex()).toBe(1);
  });

  // Cenário: Catálogo reordenado entre sessões, com o UID do grupo ativo salvo.
  // Objetivo: Garantir que o passo ativo siga o UID e não o índice antigo.
  it('should keep the active step on the same group when the catalog order changes', () => {
    service.initializeSchema(TEST_SCHEMA);
    service.setActiveCategory(1);

    const reordered: ChecklistSchema = {
      ...TEST_SCHEMA,
      groups: [...TEST_SCHEMA.groups].reverse(),
    };
    service.initializeSchema(reordered);

    expect(service.activeCategoryIndex()).toBe(0);
    expect(service.state().activeGroupUid).toBe(fixtureUid('group', 'safety'));
  });

  // Cenário: Snapshot restaurado com UID que não existe mais no catálogo.
  // Objetivo: Cair no índice salvo (com clamp) e regravar o UID do grupo resolvido.
  it('should fall back to activeCategoryIndex when the restored activeGroupUid does not exist', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.restoreFromEncryptedAutosave({
      schemaVersion: '1.1.0',
      answers: {},
      activeCategoryIndex: 99,
      activeGroupUid: 'group_00000000-0000-4000-8000-000000000000',
    });

    expect(service.activeCategoryIndex()).toBe(1);
    expect(service.state().activeGroupUid).toBe(fixtureUid('group', 'safety'));
  });

  // Cenário: Snapshot restaurado com UID válido e índice divergente.
  // Objetivo: O UID tem prioridade sobre o índice.
  it('should resolve the restored step by activeGroupUid before the index', () => {
    service.initializeSchema(TEST_SCHEMA);

    service.restoreFromEncryptedAutosave({
      schemaVersion: '1.1.0',
      answers: {},
      activeCategoryIndex: 1,
      activeGroupUid: fixtureUid('group', 'bondage'),
    });

    expect(service.activeCategoryIndex()).toBe(0);
    expect(service.state().activeGroupUid).toBe(fixtureUid('group', 'bondage'));
  });

  // Cenário: Estado legado persistido apenas com o índice, sem UID.
  // Objetivo: Resolver pelo índice quando o schema for carregado e preencher o UID.
  it('should resolve legacy state that only has activeCategoryIndex', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({ schemaVersion: '1.0.0', viewMode: 'stepper', activeCategoryIndex: 1 }),
    );
    TestBed.configureTestingModule({});
    const legacy = TestBed.inject(ChecklistStateService);
    expect(legacy.state().activeGroupUid).toBeNull();

    legacy.initializeSchema(TEST_SCHEMA);

    expect(legacy.activeCategoryIndex()).toBe(1);
    expect(legacy.state().activeGroupUid).toBe(fixtureUid('group', 'safety'));
  });

  // Cenário: Estado legado 1.0.0 só com índice, schema carregado e primeira resposta alterada.
  // Objetivo: Nenhuma gravação sai com activeGroupUid nulo; o UID do índice já está persistido.
  it('should never persist a null activeGroupUid for legacy state once the schema is loaded', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({ schemaVersion: '1.0.0', viewMode: 'stepper', activeCategoryIndex: 1 }),
    );
    TestBed.configureTestingModule({});
    const legacy = TestBed.inject(ChecklistStateService);
    const persistedBefore = TestBed.inject(LocalStoragePersistenceService);

    legacy.initializeSchema(TEST_SCHEMA);
    legacy.setItemAnswer('cuffs', { primaryScale: ChecklistScaleLevelType.Enjoy });

    const persisted = persistedBefore.load<Record<string, unknown>>(GUEST_STATE_KEY);
    expect(persisted?.['activeGroupUid']).toBe(fixtureUid('group', 'safety'));
  });

  // Cenário: Restauração de snapshot legado (só índice) antes de o schema ser carregado.
  // Objetivo: Ao carregar o schema, regravar o estado com o UID resolvido.
  it('should rewrite the persisted state with the resolved UID when the schema loads after a legacy restore', () => {
    service.restoreFromEncryptedAutosave({
      schemaVersion: '1.0.0',
      answers: {},
      activeCategoryIndex: 1,
    });

    service.initializeSchema(TEST_SCHEMA);

    expect(persistence.load<Record<string, unknown>>(GUEST_STATE_KEY)?.['activeGroupUid']).toBe(
      fixtureUid('group', 'safety'),
    );
  });

  // Cenário: UID salvo antes de o schema estar carregado (hidratação na construção).
  // Objetivo: Resolver o UID apenas em initializeSchema, ignorando o índice salvo.
  it('should defer persisted activeGroupUid resolution until the schema is initialized', () => {
    TestBed.resetTestingModule();
    localStorage.setItem(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: '1.1.0',
        viewMode: 'stepper',
        activeCategoryIndex: 1,
        activeGroupUid: fixtureUid('group', 'bondage'),
      }),
    );
    TestBed.configureTestingModule({});
    const hydrated = TestBed.inject(ChecklistStateService);

    hydrated.initializeSchema(TEST_SCHEMA);

    expect(hydrated.activeCategoryIndex()).toBe(0);
  });

  it('should clear answers, reset activeCategoryIndex to 0, and clear persistence on resetAllAnswers()', () => {
    service.initializeSchema(TEST_SCHEMA);
    service.setItemAnswer('cuffs', { primaryScale: ChecklistScaleLevelType.Enjoy });
    service.setActiveCategory(1);

    expect(persistence.load(GUEST_STATE_KEY)).not.toBeNull();

    service.resetAllAnswers();

    expect(service.answers()).toEqual({});
    expect(service.activeCategoryIndex()).toBe(0);
    expect(service.lastUpdatedAt()).toBeNull();
    expect(service.answeredItemsCount()).toBe(0);
    expect(persistence.load(GUEST_STATE_KEY)).toBeNull();
  });

  // Cenário: Resposta com a 6ª escala 'not_applicable' (Não se aplica) em item dual-role e persistência/importação.
  // Objetivo: Garantir que 'not_applicable' seja aceito, contabilizado como respondido e preservado na importação e snapshot criptografado.
  it('should accept, count, import, and restore not_applicable scale answers', () => {
    service.initializeSchema({
      ...TEST_SCHEMA,
      scales: [
        {
          id: ChecklistScaleLevelType.NotApplicable,
          value: ChecklistScaleLevelType.NotApplicable,
          order: 0,
          color: '#546E7A',
          contrastColor: '#FFFFFF',
          icon: 'fa-solid fa-circle-minus',
        },
        ...TEST_SCHEMA.scales,
      ],
    });

    service.setItemAnswer('rope_bondage', {
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      secondaryScale: ChecklistScaleLevelType.Favorite,
    });

    expect(service.answers()['rope_bondage']).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      secondaryScale: ChecklistScaleLevelType.Favorite,
    });
    expect(service.answeredItemsCount()).toBe(1);

    const draft: ChecklistDraft = {
      schemaVersion: '1.0.0',
      exportedAt: '2026-11-25T12:30:00.000Z',
      language: 'pt-BR',
      answers: {
        cuffs: { primaryScale: ChecklistScaleLevelType.NotApplicable },
      },
    };
    service.importDraft(draft);
    expect(service.answers()['cuffs']).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
    });

    service.restoreFromEncryptedAutosave({
      schemaVersion: '1.0.0',
      answers: {
        rope_bondage: {
          primaryScale: ChecklistScaleLevelType.NotApplicable,
          secondaryScale: ChecklistScaleLevelType.Enjoy,
        },
      },
    });
    expect(service.answers()['rope_bondage']).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      secondaryScale: ChecklistScaleLevelType.Enjoy,
    });
  });

  // Cenário: Schema personalizado com escalas dinâmicas por grupo/item e valores customizados.
  // Objetivo: Garantir que ChecklistStateService aceite dinamicamente valores declarados no schema ativo e rejeite valores inexistentes.
  it('should dynamically validate scale answers against active schema scales, scaleSets, and item scales', () => {
    const customSchema: ChecklistSchema = {
      schemaVersion: '1.0.0',
      scales: [
        {
          id: ChecklistScaleLevelType.Favorite,
          value: ChecklistScaleLevelType.Favorite,
          order: 1,
          label: 'Yes',
          color: '#16A34A',
          contrastColor: '#FFFFFF',
          icon: 'fa-solid fa-check',
        },
      ],
      scaleSets: {
        extra: [
          {
            id: ChecklistScaleLevelType.Curious,
            value: ChecklistScaleLevelType.Curious,
            order: 1,
            color: '#FBC02D',
            contrastColor: '#111827',
            icon: 'fa-solid fa-question',
          },
        ],
      },
      groups: [
        buildGroup({
          id: 'grp_custom',
          order: 1,
          defaultDualRole: false,
          rolePairId: ChecklistRolePairType.General,
          items: [
            {
              id: 'q_custom',
              type: ChecklistQuestionType.ScaleMatrix,
              scales: [
                {
                  id: ChecklistScaleLevelType.NotApplicable,
                  value: ChecklistScaleLevelType.NotApplicable,
                  order: 1,
                  color: '#7B1FA2',
                  contrastColor: '#FFFFFF',
                  icon: 'fa-solid fa-heart',
                },
              ],
            },
          ],
        }),
      ],
    };

    service.initializeSchema(customSchema);
    service.importDraft({
      schemaVersion: '1.0.0',
      exportedAt: '2026-11-25T12:45:00.000Z',
      language: 'pt-BR',
      answers: {
        q_custom: {
          primaryScale: ChecklistScaleLevelType.NotApplicable,
          secondaryScale: 'unknown_scale' as unknown as ChecklistScaleLevelType,
        },
      },
    });

    expect(service.answers()['q_custom']).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      rawSecondaryScale: 'unknown_scale',
    });

    service.restoreFromEncryptedAutosave({
      schemaVersion: '1.0.0',
      answers: {
        q_custom: {
          primaryScale: ChecklistScaleLevelType.Favorite,
          secondaryScale: ChecklistScaleLevelType.Curious,
        },
      },
    });
    expect(service.answers()['q_custom']).toEqual({
      primaryScale: ChecklistScaleLevelType.Favorite,
      secondaryScale: ChecklistScaleLevelType.Curious,
    });
  });

  describe('answer UIDs and metadata', () => {
    it('should preserve UIDs, origin and reviewStatus and keep selectedOptionUids aligned', () => {
      // Cenário: resposta com UIDs, origin e reviewStatus válidos.
      // Objetivo: os campos novos sobrevivem à normalização sem alteração.
      service.setItemAnswer('item_a', {
        questionUid: 'question_x',
        legacyId: 'item_a',
        selectedOptions: ['opt_1', 'opt_2'],
        selectedOptionUids: ['option_1', 'option_2'],
        origin: ChecklistItemOriginType.Custom,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });

      expect(service.answers()['item_a']).toEqual({
        questionUid: 'question_x',
        legacyId: 'item_a',
        selectedOptions: ['opt_1', 'opt_2'],
        selectedOptionUids: ['option_1', 'option_2'],
        origin: ChecklistItemOriginType.Custom,
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });
    });

    it('should drop invalid origin and reviewStatus values', () => {
      // Cenário: origin e reviewStatus fora do conjunto permitido.
      // Objetivo: os valores inválidos não viram enum; ficam só como valores brutos (`raw*`), sem uso na interface.
      service.setItemAnswer('item_a', {
        primaryScale: ChecklistScaleLevelType.Enjoy,
        origin: 'alien' as never,
        reviewStatus: 'done' as never,
      });

      expect(service.answers()['item_a']).toEqual({
        primaryScale: ChecklistScaleLevelType.Enjoy,
        rawOrigin: 'alien',
        rawReviewStatus: 'done',
      });
    });

    it('should filter empty options with their UIDs and normalize other to __other__', () => {
      // Cenário: opções com '' e o alias 'other', com UIDs alinhados por índice.
      // Objetivo: nenhum '' sobrevive e 'other' vira '__other__' (UID null).
      service.setItemAnswer('item_a', {
        selectedOption: 'other',
        selectedOptions: ['', 'opt_1', 'other'],
        selectedOptionUids: [null, 'option_1', null],
      });

      expect(service.answers()['item_a']).toEqual({
        selectedOption: '__other__',
        selectedOptions: ['opt_1', '__other__'],
        selectedOptionUids: ['option_1', null],
      });
    });

    it('should drop stale option UIDs when the selection changes without new UIDs', () => {
      // Cenário: a opção escolhida muda por patch sem UID.
      // Objetivo: o UID antigo não fica associado à nova opção.
      service.setItemAnswer('item_a', { selectedOption: 'opt_1', selectedOptionUid: 'option_1' });
      service.setItemAnswer('item_a', { selectedOption: 'opt_2' });

      expect(service.answers()['item_a']).toEqual({ selectedOption: 'opt_2' });
    });
  });

  describe('restoreFromEncryptedAutosave answers format', () => {
    const ROPE_UID = fixtureUid('question', 'item_rope');

    beforeEach(() => {
      const schema = buildSchema({
        groups: [buildGroup({ id: 'group_rope', items: [{ id: 'item_rope' }] })],
      });
      TestBed.inject(ChecklistCatalogService)['currentSignal'].set(schema);
    });

    // Cenário: Snapshot v1 (mapa por ID legado, sem formatVersion).
    // Objetivo: Restaura chaveado pelo ID legado, com o UID da pergunta preenchido.
    it('should restore a v1 snapshot keyed by legacy id', () => {
      service.restoreFromEncryptedAutosave({
        answers: { item_rope: { primaryScale: ChecklistScaleLevelType.Enjoy } },
      });

      expect(Object.keys(service.answers())).toEqual(['item_rope']);
      expect(service.answers()['item_rope']).toMatchObject({
        primaryScale: ChecklistScaleLevelType.Enjoy,
        questionUid: ROPE_UID,
      });
    });

    // Cenário: Snapshot v2 chaveado por questionUid.
    // Objetivo: Normaliza para o estado interno chaveado pelo ID legado, igual ao v1.
    it('should restore a v2 snapshot keyed by question UID', () => {
      service.restoreFromEncryptedAutosave({
        formatVersion: 2,
        answers: {
          [ROPE_UID]: { questionUid: ROPE_UID, primaryScale: ChecklistScaleLevelType.Enjoy },
        },
      });

      expect(Object.keys(service.answers())).toEqual(['item_rope']);
      expect(service.answers()['item_rope']).toMatchObject({
        primaryScale: ChecklistScaleLevelType.Enjoy,
        legacyId: 'item_rope',
      });
    });
  });

  describe('prefilled answers and review', () => {
    beforeEach(() => {
      service.initializeSchema(TEST_SCHEMA);
    });

    // Cenário: resposta pré-preenchida do perfil ainda não revisada.
    // Objetivo: ela tem valor, mas não conta no progresso.
    it('should keep prefilled answers out of the progress while counting them as filled', () => {
      service.setItemAnswer('safeword_system', {
        selectedOption: 'traffic_light',
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });
      const item = TEST_SCHEMA.groups[1].items[0];

      expect(service.isItemFilled(item, service.answers()['safeword_system'])).toBe(true);
      expect(service.isItemAnswered(item, service.answers()['safeword_system'])).toBe(false);
      expect(service.answeredItemsCount()).toBe(0);
      expect(service.progressPercentage()).toBe(0);
    });

    // Cenário: marca de revisão aplicada a uma pré-preenchida.
    // Objetivo: vira reviewed, passa a contar no progresso e atualiza lastUpdatedAt.
    it('should mark prefilled items as reviewed and count them afterwards', () => {
      service.setItemAnswer('safeword_system', {
        selectedOption: 'traffic_light',
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });

      service.markItemsReviewed(['safeword_system']);

      expect(service.answers()['safeword_system']).toMatchObject({
        selectedOption: 'traffic_light',
        reviewStatus: ChecklistReviewStatusType.Reviewed,
      });
      expect(service.answeredItemsCount()).toBe(1);
      expect(service.lastUpdatedAt()).not.toBeNull();
    });

    // Cenário: nada a marcar (sem entrada, já revisada ou sem status).
    // Objetivo: o estado e o lastUpdatedAt não mudam, então não há autosave.
    it('should not touch the state when markItemsReviewed changes nothing', () => {
      service.setItemAnswer('safeword_system', {
        selectedOption: 'traffic_light',
        reviewStatus: ChecklistReviewStatusType.Reviewed,
      });
      service.setItemAnswer('cuffs', { primaryScale: ChecklistScaleLevelType.Enjoy });
      const before = service.answers();
      const stamp = service.lastUpdatedAt();

      service.markItemsReviewed(['safeword_system', 'cuffs', 'unknown_item']);

      expect(service.answers()).toBe(before);
      expect(service.lastUpdatedAt()).toBe(stamp);
    });

    // Cenário: o usuário edita uma pré-preenchida.
    // Objetivo: a edição mantém o status prefilled até a revisão.
    it('should keep prefilled status when the user edits the answer', () => {
      service.setItemAnswer('aftercare_prefs', {
        selectedOptions: ['cuddling'],
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });

      service.setItemAnswer('aftercare_prefs', { selectedOptions: ['cuddling', 'water'] });

      expect(service.answers()['aftercare_prefs']).toMatchObject({
        selectedOptions: ['cuddling', 'water'],
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      });
    });

    // Cenário: o usuário limpa o valor de uma pré-preenchida.
    // Objetivo: sobra só o status, a entrada fantasma é descartada e nada é pré-preenchido de novo.
    it('should drop the whole entry when only reviewStatus, origin or UIDs remain', () => {
      service.setItemAnswer('aftercare_prefs', {
        selectedOptions: ['cuddling'],
        reviewStatus: ChecklistReviewStatusType.Prefilled,
        origin: ChecklistItemOriginType.Base,
        questionUid: 'question_x',
      });

      service.setItemAnswer('aftercare_prefs', { selectedOptions: [] });

      expect(service.answers()['aftercare_prefs']).toBeUndefined();
    });

    // Cenário: aplicar o pré-preenchimento em estado vazio e em estado já respondido.
    // Objetivo: só entradas prefilled com valor entram, e estado com respostas é preservado.
    it('should apply prefilled entries only on an empty state', () => {
      service.applyPrefill({
        safeword_system: {
          selectedOption: 'traffic_light',
          reviewStatus: ChecklistReviewStatusType.Prefilled,
        },
        medical_notes: { reviewStatus: ChecklistReviewStatusType.Prefilled },
        cuffs: {
          primaryScale: ChecklistScaleLevelType.Enjoy,
          reviewStatus: ChecklistReviewStatusType.Reviewed,
        },
      });

      expect(Object.keys(service.answers())).toEqual(['safeword_system']);

      service.applyPrefill({
        medical_notes: { customText: 'x', reviewStatus: ChecklistReviewStatusType.Prefilled },
      });

      expect(Object.keys(service.answers())).toEqual(['safeword_system']);
    });
  });

  describe('editions (Complete fixture)', () => {
    const COMPLETE_ONLY_IDS = [EDITION_COMPLETE_ONLY_ITEM_ID, EDITION_COMPLETE_ONLY_CHOICE_ID];
    const idsOf = (groups: readonly { items: readonly { id: string }[] }[]): string[] =>
      groups.flatMap((group) => group.items.map((item) => item.id));

    // Cenário: schema da Completa no state (os 4 modos leem `schema`/`filteredGroups` do state).
    // Objetivo: as perguntas só da Completa aparecem, o total é o da Completa e a busca as encontra.
    it('should expose the Complete-only questions and the Complete total', () => {
      service.initializeSchema(buildCompleteEditionSchema());

      expect(idsOf(service.filteredGroups())).toEqual(
        expect.arrayContaining([EDITION_SHARED_ITEM_ID, ...COMPLETE_ONLY_IDS]),
      );
      expect(service.totalItemsCount()).toBe(3);
      service.setSearchQuery(EDITION_COMPLETE_ONLY_ITEM_ID);
      expect(idsOf(service.filteredGroups())).toEqual([EDITION_COMPLETE_ONLY_ITEM_ID]);
    });

    // Cenário: schema da Mínima no state, com uma resposta de pergunta só da Completa (restaurada de outro checklist).
    // Objetivo: a Mínima não mostra nem conta perguntas da Completa.
    it('should neither show nor count Complete-only questions on the Minimal edition', () => {
      service.initializeSchema(buildMinimalEditionSchema());
      service.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });

      expect(idsOf(service.filteredGroups())).toEqual([EDITION_SHARED_ITEM_ID]);
      expect(service.totalItemsCount()).toBe(1);
      expect(service.answeredItemsCount()).toBe(0);
    });

    // Cenário: Completa com 2 de 3 perguntas respondidas.
    // Objetivo: o progresso é `answered/total` da Completa (2/3 = 67%).
    it('should compute the progress against the Complete total', () => {
      service.initializeSchema(buildCompleteEditionSchema());
      service.setItemAnswer(EDITION_SHARED_ITEM_ID, {
        primaryScale: ChecklistScaleLevelType.Enjoy,
      });
      service.setItemAnswer(EDITION_COMPLETE_ONLY_ITEM_ID, {
        primaryScale: ChecklistScaleLevelType.Favorite,
      });

      expect(service.answeredItemsCount()).toBe(2);
      expect(service.totalItemsCount()).toBe(3);
      expect(service.progressPercentage()).toBe(67);
    });

    // Cenário: restore da Completa com schema da Mínima carregado e o catálogo falha na primeira tentativa.
    // Objetivo: o erro libera nova tentativa; na mudança seguinte do schema o recarregamento acontece e aplica a Completa.
    it('should retry the schema reload on the next change after a catalog failure', () => {
      const catalog = TestBed.inject(ChecklistCatalogService);
      const loadSpy = jest
        .spyOn(catalog, 'load')
        .mockReturnValueOnce(throwError(() => new Error('catalog down')))
        .mockReturnValueOnce(of(buildCompleteEditionSchema()));
      service.initializeSchema(buildMinimalEditionSchema());
      service.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });
      TestBed.tick();
      expect(loadSpy).toHaveBeenCalledTimes(1);

      service.initializeSchema(buildMinimalEditionSchema());
      TestBed.tick();

      expect(loadSpy).toHaveBeenCalledTimes(2);
      expect(service.schema()?.versionType).toBe(ChecklistVersionType.Complete);
    });

    // Cenário: o catálogo devolve a edição errada (Mínima) para o pedido da Completa.
    // Objetivo: a trava por edição impede laço: há uma única chamada ao catálogo.
    it('should not loop when the catalog returns another edition', () => {
      const catalog = TestBed.inject(ChecklistCatalogService);
      const loadSpy = jest.spyOn(catalog, 'load').mockReturnValue(of(buildMinimalEditionSchema()));
      service.initializeSchema(buildMinimalEditionSchema());
      service.restoreFromEncryptedAutosave({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        answers: {},
      });

      TestBed.tick();
      TestBed.tick();

      expect(loadSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('view mode preference', () => {
    // Cenário: A pessoa escolhe um modo e depois chegam modos mais antigos e mais novos da conta.
    // Objetivo: O mais recente vence e fica persistido com a data.
    it('should date the choice and adopt only a newer remote mode', () => {
      // Arrange
      service.setViewMode('full');
      const chosenAt = service.viewModePreference()?.updatedAt ?? '';
      expect(Date.parse(chosenAt)).not.toBeNaN();

      // Act
      service.applyRemoteViewMode({ mode: 'classic', updatedAt: '2000-01-01T00:00:00.000Z' });
      const afterOlder = service.viewMode();
      service.applyRemoteViewMode({ mode: 'classic', updatedAt: '2999-01-01T00:00:00.000Z' });

      // Assert
      expect(afterOlder).toBe('full');
      expect(service.viewModePreference()).toEqual({
        mode: 'classic',
        updatedAt: '2999-01-01T00:00:00.000Z',
      });
      expect(localStorage.getItem(GUEST_STATE_KEY)).toContain('2999-01-01T00:00:00.000Z');
    });

    // Cenário: Exportação do backup JSON, importação de um arquivo com o par e reset.
    // Objetivo: O modo não entra no backup, o import o ignora e o reset descarta a data.
    it('should keep the mode out of the backup, ignore it on import and drop the date on reset', () => {
      // Arrange
      service.setViewMode('full');
      const before = service.viewModePreference();

      // Act
      const backup = service.exportDraftSnapshot('pt-BR');
      service.importDraft({
        ...backup,
        viewMode: 0,
        viewModeUpdatedAt: '2999-01-01T00:00:00.000Z',
      } as ChecklistDraft);
      const afterImport = service.viewModePreference();
      service.resetAllAnswers();

      // Assert
      expect(Object.keys(backup)).not.toContain('viewMode');
      expect(Object.keys(backup)).not.toContain('viewModeUpdatedAt');
      expect(afterImport).toEqual(before);
      expect(service.viewModePreference()).toBeNull();
    });
  });

  describe('edition persisted with the filling', () => {
    const COMPLETE = ChecklistVersionType.Complete;
    const MINIMAL = ChecklistVersionType.Minimal;

    /** Simula a recarga: nova instância lendo o mesmo armazenamento. */
    const reload = (): ChecklistStateService => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      return TestBed.inject(ChecklistStateService);
    };
    const stored = (): Record<string, unknown> | null =>
      TestBed.inject(LocalStoragePersistenceService).load<Record<string, unknown>>(GUEST_STATE_KEY);
    const store = (record: Record<string, unknown>): void => {
      TestBed.inject(LocalStoragePersistenceService).save(
        { schemaVersion: '3.1', ...record },
        GUEST_STATE_KEY,
      );
    };

    beforeEach(() => {
      localStorage.clear();
    });

    // Cenário: Completa aberta e página recarregada sem respostas.
    // Objetivo: manter edição e modo, e alinhar a escolha salva.
    it('should keep the edition and the mode after a reload without answers', () => {
      // Arrange
      const service = reload();
      service.setVersionType(COMPLETE);
      service.confirmStartMode('classic');

      // Act
      const reloaded = reload();

      // Assert
      expect(reloaded.versionType()).toBe(COMPLETE);
      expect(reloaded.savedViewMode()).toBe('classic');
      expect(reloaded.canEnterFillRoute()).toBe(true);
      expect(TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).getEditionChoice()).toBe(COMPLETE);
    });

    // Cenário: troca e importação com o modo já salvo.
    // Objetivo: a edição em uso é regravada, inclusive a Mínima (0).
    it('should persist edition changes once something is saved', () => {
      // Arrange
      const service = reload();
      service.setViewMode('full');

      // Act
      service.setVersionType(COMPLETE);
      const afterSwitch = stored()?.['versionType'];
      service.importDraft({
        schemaVersion: '3.1',
        exportedAt: '2026-12-25T10:00:00.000Z',
        language: 'pt-BR',
        versionType: MINIMAL,
        answers: {},
      });

      // Assert
      expect(afterSwitch).toBe(COMPLETE);
      expect(stored()?.['versionType']).toBe(MINIMAL);
      expect(reload().versionType()).toBe(MINIMAL);
    });

    // Cenário: edição definida sem estado nem modo salvo.
    // Objetivo: não criar o registro, que liberaria /checklist/fill.
    it('should not persist an edition change when nothing is saved', () => {
      // Arrange
      const service = reload();

      // Act
      service.setVersionType(COMPLETE);

      // Assert
      expect(stored()).toBeNull();
      expect(reload().canEnterFillRoute()).toBe(false);
    });

    // Cenário: registro com edição inválida ou não preenchível.
    // Objetivo: ignorar e remover o valor, preservando modo e categoria.
    it.each([ChecklistVersionType.UserCustom, 99, 'complete'])(
      'should replace the invalid saved edition %p and keep mode and category',
      (versionType) => {
        // Arrange
        reload();
        store({ versionType, viewMode: 'classic', activeCategoryIndex: 1 });

        // Act
        const service = reload();

        // Assert
        expect(service.versionType()).toBe(MINIMAL);
        expect(service.savedViewMode()).toBe('classic');
        expect(service.activeCategoryIndex()).toBe(1);
        expect(stored()).toMatchObject({ versionType: MINIMAL, viewMode: 'classic' });
      },
    );

    // Cenário: registro antigo, sem o campo, e registro com a Mínima (0).
    // Objetivo: ambos valem Mínima sem perder modo e categoria.
    it.each<[string, Record<string, unknown>]>([
      ['a legacy record', {}],
      ['a saved Minimal', { versionType: MINIMAL }],
    ])('should read %s as Minimal', (_, extra) => {
      // Arrange
      reload();
      store({ ...extra, viewMode: 'stepper', activeCategoryIndex: 1 });

      // Act
      const service = reload();

      // Assert
      expect(service.versionType()).toBe(MINIMAL);
      expect(service.savedViewMode()).toBe('stepper');
      expect(service.activeCategoryIndex()).toBe(1);
    });

    // Cenário: a edição salva difere da do rascunho local com respostas.
    // Objetivo: as respostas prevalecem.
    it('should let the local draft edition prevail over the saved one', () => {
      // Arrange
      reload();
      store({ versionType: COMPLETE, viewMode: 'classic' });
      const service = reload();

      // Act
      service.restoreFromEncryptedAutosave({
        versionType: MINIMAL,
        answers: { rope_bondage: { primaryScale: 'enjoy' } },
      });

      // Assert
      expect(service.versionType()).toBe(MINIMAL);
      expect(stored()?.['versionType']).toBe(MINIMAL);
    });
  });

  // Cenário: lote do Pular em grupo com duas perguntas.
  // Objetivo: uma única atualização de estado aplica todas as respostas.
  it('should apply a batch of answers in a single state update', () => {
    // Arrange
    service.initializeSchema(TEST_SCHEMA);
    const save = jest.spyOn(persistence, 'save');
    service.setItemAnswer('cuffs', { primaryScale: ChecklistScaleLevelType.HardLimit });
    const savesPerUpdate = save.mock.calls.length;
    save.mockClear();

    // Act
    service.setItemAnswers([
      { itemId: 'cuffs', patch: { primaryScale: ChecklistScaleLevelType.Enjoy } },
      {
        itemId: 'rope_bondage',
        patch: {
          primaryScale: ChecklistScaleLevelType.Enjoy,
          secondaryScale: ChecklistScaleLevelType.Enjoy,
        },
      },
    ]);

    // Assert
    expect(save).toHaveBeenCalledTimes(savesPerUpdate);
    expect(service.answers()['cuffs']).toEqual({
      primaryScale: ChecklistScaleLevelType.Enjoy,
    });
    expect(service.answers()['rope_bondage']).toEqual({
      primaryScale: ChecklistScaleLevelType.Enjoy,
      secondaryScale: ChecklistScaleLevelType.Enjoy,
    });
  });

  describe('scales of the incoming edition', () => {
    const { SoftLimit, Favorite, Enjoy } = ChecklistScaleLevelType;
    const completeAnswers = {
      [EDITION_SHARED_ITEM_ID]: { primaryScale: SoftLimit, secondaryScale: Favorite },
    };
    const loadSimplified = (): void => {
      service.initializeSchema(projectSimplifiedCatalog(buildCompleteEditionSchema()));
    };

    // Cenário: Simplificada carregada e chega um rascunho ou registro da Mínima ou da Completa com os níveis 2 e 5.
    // Objetivo: os níveis são validados pela edição que chega e nada se perde.
    it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Complete])(
      'should keep levels 2 and 5 when restoring edition %s over Simplified',
      (versionType) => {
        // Arrange
        loadSimplified();

        // Act
        service.restoreFromEncryptedAutosave({ versionType, answers: completeAnswers });

        // Assert
        expect(service.answers()).toEqual(completeAnswers);
      },
    );

    // Cenário: importação de um JSON da Completa com a Simplificada carregada.
    // Objetivo: os níveis 2 e 5 chegam ao estado.
    it('should keep levels 2 and 5 when importing a Complete draft over Simplified', () => {
      // Arrange
      loadSimplified();

      // Act
      service.importDraft({
        schemaVersion: '2.0',
        versionType: ChecklistVersionType.Complete,
        language: 'pt-BR',
        answers: completeAnswers,
      } as unknown as ChecklistDraft);

      // Assert
      expect(service.answers()).toEqual(completeAnswers);
    });

    // Cenário: Completa carregada e chega conteúdo da Simplificada com os níveis 2 e 5.
    // Objetivo: a Simplificada continua recusando-os (RN-03).
    it('should still refuse levels 2 and 5 for an incoming Simplified snapshot', () => {
      // Arrange
      service.initializeSchema(buildCompleteEditionSchema());

      // Act
      service.restoreFromEncryptedAutosave({
        versionType: ChecklistVersionType.Simplified,
        answers: {
          [EDITION_SHARED_ITEM_ID]: { primaryScale: SoftLimit, secondaryScale: Favorite },
          [EDITION_COMPLETE_ONLY_ITEM_ID]: { primaryScale: Enjoy },
        },
      });

      // Assert
      expect(service.answers()).toEqual({
        [EDITION_COMPLETE_ONLY_ITEM_ID]: { primaryScale: Enjoy },
      });
    });
  });
});

describe('ChecklistStateService merged questions', () => {
  const [{ targetId, retiredId, retiredUid }] = MERGED_QUESTIONS;
  let service: ChecklistStateService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: {
            kind: 'static',
            load: () => of(rawComplete as unknown as RawChecklistCatalog),
          },
          multi: true,
        },
      ],
    });
    await TestBed.inject(ChecklistCatalogService).ensureEditionActive(
      ChecklistVersionType.Complete,
    );
    service = TestBed.inject(ChecklistStateService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  // Cenário: importação de um JSON exportado antes da unificação.
  // Objetivo: a resposta aposentada vale para a que permanece e a de bondage visível é descartada.
  it('should import a JSON exported before the questions were merged', async () => {
    // Arrange
    const validation = parseAndValidateDraftContent(
      JSON.stringify({
        schemaVersion: '3.1',
        versionType: ChecklistVersionType.Complete,
        exportedAt: '2026-12-25T10:00:00Z',
        language: 'pt-BR',
        answers: {
          [retiredId]: { primaryScale: 'enjoy' },
          item_public_visible_bondage: { primaryScale: 'favorite' },
        },
      }),
      '3.1',
    );

    // Act
    await service.importDraftWithEdition(validation.draft!);

    // Assert
    expect(Object.keys(service.answers())).toEqual([targetId]);
    expect(service.answers()[targetId].primaryScale).toBe(ChecklistScaleLevelType.Enjoy);
  });

  // Cenário: snapshot local com as duas respostas, a que permanece valendo 0.
  // Objetivo: restaurar só a que permanece.
  it('should restore the remaining answer over the retired one', () => {
    // Arrange
    const answers = {
      [retiredUid]: { primaryScale: ChecklistScaleLevelType.Favorite },
      [targetId]: { primaryScale: ChecklistScaleLevelType.NotApplicable },
    };

    // Act
    service.restoreFromEncryptedAutosave({
      versionType: ChecklistVersionType.Complete,
      answers,
      savedAt: '2026-12-25T10:00:00Z',
    });

    // Assert
    expect(Object.keys(service.answers())).toEqual([targetId]);
    expect(service.answers()[targetId].primaryScale).toBe(ChecklistScaleLevelType.NotApplicable);
  });
});
