import * as fs from 'node:fs';
import * as path from 'node:path';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import rawCatalog from '../../../../assets/schemas/checklist-v1.json';
import golden from '../../../core/models/__tests__/checklist-uid-golden.json';
import { ChecklistDraft, ChecklistSchema } from '../../../core/models';
import { RawChecklistCatalog } from '../../../core/models/checklist-catalog.raw.model';
import { CHECKLIST_CATALOG_ADAPTERS } from '../../../core/repositories/catalog-adapters/catalog-adapter.contract';
import { ChecklistCatalogService, ChecklistStateService } from '../../../core/services';
import { FileDownloadService } from './file-download.service';
import { JsonDraftService } from './json-draft.service';

const REAL_DRAFT_PATH = path.resolve(
  __dirname,
  '__fixtures__/kink-consent-checklist-classic-2026-11-23.json',
);
const NEW_GROUP_ID = 'grp_preferred_materials_tools';
const MOVED_ITEM_IDS = ['item_bondage_materials', 'item_impact_tools'];
const UID_BY_ID = golden as Record<string, string>;
const UNKNOWN_GROUP_UID = 'group_00000000-0000-4000-8000-000000000000';

describe('Checklist group move compatibility (schema 1.0.0, 1.1.0, 2.0 and 3.0)', () => {
  let service: JsonDraftService;
  let state: ChecklistStateService;
  let schema: ChecklistSchema;

  const groupIndex = (groupId: string): number =>
    schema.groups.findIndex((group) => group.id === groupId);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: FileDownloadService, useValue: { downloadBlob: jest.fn() } },
        {
          provide: CHECKLIST_CATALOG_ADAPTERS,
          useValue: {
            kind: 'static',
            load: () => of(rawCatalog as unknown as RawChecklistCatalog),
          },
          multi: true,
        },
      ],
    });
    service = TestBed.inject(JsonDraftService);
    state = TestBed.inject(ChecklistStateService);
    TestBed.inject(ChecklistCatalogService)
      .load()
      .subscribe((loaded) => {
        schema = loaded;
        state.initializeSchema(loaded);
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: arquivo v1 (1.0.0) com respostas em item_bondage_materials e item_impact_tools.
  // Objetivo: manter as 51 respostas e resolver as duas perguntas dentro do grupo novo.
  it('should import the v1 draft with 51 answers and resolve the moved items in the new group', () => {
    const raw = fs.readFileSync(REAL_DRAFT_PATH, 'utf-8');

    const result = service.parseAndValidateDraft(raw, '2.0');
    state.importDraft(result.draft as ChecklistDraft);

    const answers = state.answers();
    const newGroup = schema.groups.find((group) => group.id === NEW_GROUP_ID);
    expect(result.valid).toBe(true);
    expect(Object.keys(answers)).toHaveLength(51);
    expect(newGroup?.items.map((item) => item.id)).toEqual(MOVED_ITEM_IDS);
    expect(answers['item_bondage_materials']?.selectedOptions).toEqual(['opt_mat_jute_hemp']);
    expect(answers['item_impact_tools']?.selectedOptions).toEqual(['opt_tool_riding_crop']);
    for (const id of Object.keys(answers)) {
      expect(schema.groups.some((group) => group.items.some((item) => item.id === id))).toBe(true);
    }
  });

  // Cenário: UIDs congelados das duas perguntas movidas (chaves question_<uid> de v2/v3).
  // Objetivo: o UID segue apontando para o mesmo item, agora no grupo novo.
  it('should keep the frozen question UIDs of the moved items under the new group', () => {
    const newGroup = schema.groups.find((group) => group.id === NEW_GROUP_ID);

    for (const itemId of MOVED_ITEM_IDS) {
      const item = newGroup?.items.find((candidate) => candidate.id === itemId);
      expect(item?.questionUid).toBe(UID_BY_ID[itemId]);
      expect(item?.groupUid).toBe(newGroup?.groupUid);
    }
  });

  // Cenário: rascunho antigo cujo grupo ativo era Bondage ou Impacto (UID salvo, índice antigo).
  // Objetivo: o UID prevalece e o índice acompanha a nova posição do grupo.
  it.each(['grp_bondage_restraint', 'grp_impact_play'])(
    'should restore activeGroupUid of %s following the new position',
    (groupId) => {
      const target = schema.groups[groupIndex(groupId)];

      state.restoreFromEncryptedAutosave({
        schemaVersion: '1.1.0',
        answers: {},
        activeCategoryIndex: groupIndex(groupId) - 1,
        activeGroupUid: target.groupUid,
      });

      expect(state.activeCategoryIndex()).toBe(groupIndex(groupId));
      expect(state.state().activeGroupUid).toBe(target.groupUid);
    },
  );

  // Cenário: snapshot sem UID (v1, só índice) e snapshot com UID inexistente.
  // Objetivo: o fallback nunca quebra e cai em um grupo válido do catálogo.
  it('should fall back to a valid group for index-only and unknown-UID snapshots', () => {
    state.restoreFromEncryptedAutosave({
      schemaVersion: '1.0.0',
      answers: {},
      activeCategoryIndex: 99,
    });
    expect(state.activeCategoryIndex()).toBe(schema.groups.length - 1);

    state.restoreFromEncryptedAutosave({
      schemaVersion: '2.0',
      answers: {},
      activeCategoryIndex: 3,
      activeGroupUid: UNKNOWN_GROUP_UID,
    });
    expect(state.activeCategoryIndex()).toBe(3);
    expect(state.state().activeGroupUid).toBe(schema.groups[3].groupUid);
  });

  // Cenário: versão do catálogo após a inclusão do grupo.
  // Objetivo: manter 3.1 listando 1.0.0, 1.1.0, 2.0 e 3.0 em supersedes.
  it('should keep schemaVersion 3.1 superseding the previous versions', () => {
    const raw = rawCatalog as unknown as { schemaVersion: string; supersedes: string[] };

    expect(raw.schemaVersion).toBe('3.1');
    expect(raw.supersedes).toEqual(['1.0.0', '1.1.0', '2.0', '3.0']);
  });
});
