import * as fs from 'node:fs';
import * as path from 'node:path';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import rawComplete from '../../../assets/schemas/checklist-v1-complete.json';
import { OTHER_OPTION_VALUE } from '../models';
import { RawChecklistCatalog } from '../models/checklist-catalog.raw.model';
import { ChecklistQuestionType, ChecklistVersionType } from '../models/enums';
import { CHECKLIST_CATALOG_ADAPTERS } from '../repositories/catalog-adapters/catalog-adapter.contract';
import {
  buildCompleteAnswers,
  COMPLETE_GROUP_COUNT,
  COMPLETE_OTHER_TEXT,
  COMPLETE_OPTION_COUNT,
  COMPLETE_QUESTION_COUNT,
  flattenSchemaItems,
} from '../testing/complete-catalog.fixtures';
import { loadLocaleBundle, SUPPORTED_I18N_LOCALES } from '../testing/i18n-bundles.fixtures';
import { AnswerKeyResolver } from './answer-key-resolver.service';
import { ChecklistAnswersPayloadService } from './checklist-answers-payload.service';
import { ChecklistCatalogService } from './checklist-catalog.service';

/** Raiz de `app/` para varrer os fontes das telas (sem rede, direto do disco). */
const APP_ROOT = path.resolve(__dirname, '..', '..');

/** Lista os arquivos que não são de teste (`.ts` e `.html`) de uma pasta, recursivamente. */
function listProductionSources(directory: string): readonly string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return listProductionSources(fullPath);
    }
    const isSource = /\.(ts|html)$/.test(entry.name) && !entry.name.endsWith('.spec.ts');
    return isSource ? [fullPath] : [];
  });
}

describe('Complete catalog readiness for stage 6 (RC-42)', () => {
  let catalog: ChecklistCatalogService;

  beforeEach(() => {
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
    catalog = TestBed.inject(ChecklistCatalogService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Completa carregada e ativada pelo serviço do catálogo, como na subida e no início de uma edição.
  // Objetivo: 14 grupos, 186 perguntas, 60 opções e o índice de chaves cobrindo todas as perguntas, grupos e opções.
  it('should load and activate the Complete with 186 questions, 14 groups and 60 options', async () => {
    // Arrange
    const request = {
      version: '3.1',
      source: 'static' as const,
      versionType: ChecklistVersionType.Complete,
    };

    // Act
    const schema = await firstValueFrom(catalog.load(request));
    catalog.activate(ChecklistVersionType.Complete);

    // Assert
    const items = flattenSchemaItems(schema);
    const optionCount = items.reduce((sum, item) => sum + (item.options?.length ?? 0), 0);
    const index = catalog.keyIndex();
    expect(catalog.current()).toBe(schema);
    expect(catalog.isEditionReady(ChecklistVersionType.Complete)).toBe(true);
    expect(schema.versionType).toBe(ChecklistVersionType.Complete);
    expect(schema.groups).toHaveLength(COMPLETE_GROUP_COUNT);
    expect(items).toHaveLength(COMPLETE_QUESTION_COUNT);
    expect(optionCount).toBe(COMPLETE_OPTION_COUNT);
    expect(schema.groups.filter((group) => !index?.groups.has(group.groupUid))).toEqual([]);
    expect(items.filter((item) => !index?.items.has(item.questionUid))).toEqual([]);
    const options = items.flatMap((item) => [...(item.options ?? [])]);
    expect(options.filter((option) => !index?.options.has(option.optionUid))).toEqual([]);
  });

  // Cenário: resolvedor de chaves do catálogo ativo (Completa) consultando cada pergunta e opção por UID e ID legado.
  // Objetivo: todas as 186 perguntas e 60 opções resolvem nas duas formas, com ida e volta idêntica.
  it('should resolve every question and option of the Complete by uid and legacy id', async () => {
    // Arrange
    await catalog.ensureEditionActive(ChecklistVersionType.Complete);
    const resolver = TestBed.inject(AnswerKeyResolver);
    const items = flattenSchemaItems(catalog.current()!);

    // Act
    const unresolved = items.filter((item) => {
      const byUid = resolver.itemByKey(item.questionUid);
      const byLegacy = resolver.itemByKey(item.id);
      const optionsOk = (item.options ?? []).every(
        (option) =>
          resolver.optionUid(item.questionUid, option.id) === option.optionUid &&
          resolver.optionLegacyId(item.questionUid, option.optionUid) === option.id,
      );
      return byUid?.id !== item.id || byLegacy?.questionUid !== item.questionUid || !optionsOk;
    });

    // Assert
    expect(items).toHaveLength(COMPLETE_QUESTION_COUNT);
    expect(unresolved.map((item) => item.id)).toEqual([]);
  });

  // Cenário: respostas das 186 perguntas (escala, múltipla escolha com "outro" e a escolha única de duração) serializadas e lidas de volta.
  // Objetivo: o payload v3 carrega 186 respostas e a leitura devolve as mesmas, sem perder "outro" nem a escolha única.
  it('should round trip an answers payload covering every question of the Complete', async () => {
    // Arrange
    await catalog.ensureEditionActive(ChecklistVersionType.Complete);
    const payload = TestBed.inject(ChecklistAnswersPayloadService);
    const answers = buildCompleteAnswers(catalog.current()!);

    // Act
    const json = payload.serialize(answers);
    const parsed = payload.parse(json);

    // Assert
    const wire = JSON.parse(json) as { answers: Record<string, unknown> };
    expect(Object.keys(wire.answers)).toHaveLength(COMPLETE_QUESTION_COUNT);
    expect(Object.keys(parsed)).toHaveLength(COMPLETE_QUESTION_COUNT);
    expect(parsed['item_bondage_duration']?.selectedOption).toBe('opt_bd_up_to_1h');
    for (const [id, answer] of Object.entries(answers)) {
      expect(parsed[id]).toMatchObject(answer);
    }
    const withOther = flattenSchemaItems(catalog.current()!).filter(
      (item) => item.type === ChecklistQuestionType.MultipleChoice && item.allowOtherOption,
    );
    expect(withOther).toHaveLength(6);
    for (const item of withOther) {
      expect(parsed[item.id]?.selectedOptions).toContain(OTHER_OPTION_VALUE);
      expect(parsed[item.id]?.otherText).toBe(COMPLETE_OTHER_TEXT);
    }
  });

  // Cenário: textos de cada idioma consultados pela languageStringKey de cada grupo, pergunta e opção da Completa.
  // Objetivo: nenhuma chave falta (rótulo, dica, título, descrição e opção) e o orderLanguage dos 14 grupos é único de 1 a 14.
  it.each(SUPPORTED_I18N_LOCALES)(
    'should resolve every i18n key of the Complete in %s',
    async (lang) => {
      // Arrange
      const { dict } = loadLocaleBundle(lang);
      const missing: string[] = [];
      const loaded = await firstValueFrom(
        catalog.load({
          version: '3.1',
          source: 'static',
          versionType: ChecklistVersionType.Complete,
        }),
      );

      // Act
      for (const group of loaded.groups) {
        const key = group.languageStringKey ?? group.id;
        if (!dict.groups[key]?.title?.trim()) missing.push(`group.${key}.title`);
        if (!dict.groups[key]?.description?.trim()) missing.push(`group.${key}.description`);
        for (const item of group.items) {
          const itemKey = item.languageStringKey ?? item.id;
          if (!dict.items[itemKey]?.label?.trim()) missing.push(`item.${itemKey}.label`);
          if (!dict.items[itemKey]?.tooltip?.trim()) missing.push(`item.${itemKey}.tooltip`);
          for (const option of item.options ?? []) {
            const optionKey = option.languageStringKey ?? option.id;
            if (!dict.options[optionKey]?.trim()) missing.push(`option.${optionKey}`);
          }
        }
      }

      // Assert
      const orders = loaded.groups
        .map((group) => dict.groups[group.languageStringKey ?? group.id]?.orderLanguage)
        .sort((a, b) => (a ?? 0) - (b ?? 0));
      expect(missing).toEqual([]);
      expect(orders).toEqual(Array.from({ length: COMPLETE_GROUP_COUNT }, (_, i) => i + 1));
    },
  );

  // Cenário: fontes (não de teste) das telas do painel e do início do checklist.
  // Objetivo: nenhuma delas cita a edição Completa; a Completa só entra por serviço (subida, início e import), sem botão novo (Etapa 6).
  it.each(['features/dashboard', 'features/checklist/pages/checklist-start-page'])(
    'should not offer the Complete edition in %s',
    (relativeDirectory) => {
      // Arrange
      const sources = listProductionSources(path.join(APP_ROOT, relativeDirectory));

      // Act
      const offending = sources.filter((file) =>
        /ChecklistVersionType\.Complete|versionType\s*[:=]\s*1\b|startNewWithConfirmation\(\s*1\b/.test(
          fs.readFileSync(file, 'utf8'),
        ),
      );

      // Assert
      expect(sources.length).toBeGreaterThan(0);
      expect(offending).toEqual([]);
    },
  );
});
