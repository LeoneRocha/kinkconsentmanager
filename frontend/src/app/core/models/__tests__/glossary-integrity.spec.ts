import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import rawChecklist from '../../../../assets/schemas/checklist-v1-complete.json';
import rawGlossary from '../../../../assets/schemas/glossary-v1.json';
import { GLOSSARY_CATALOG_PROVIDER } from '../../services/glossary-catalog.provider';
import { GlossaryService, normalizeGlossarySearchText } from '../../services/glossary.service';
import { I18nService } from '../../services/i18n.service';
import { GlossaryCatalogSchema, SupportedGlossaryLanguage } from '../glossary.model';

const catalog = rawGlossary as unknown as GlossaryCatalogSchema;
const LANGUAGES: readonly SupportedGlossaryLanguage[] = ['pt-BR', 'en-US', 'es-ES'];
const RFC_4122_GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Sensível a maiúsculas: casa o alerta do termo, não a menção genérica a "práticas de alto risco".
const HIGH_RISK_TEXT = /Alto Risco|High Risk|Alto Riesgo/;
const entries = [...catalog.categories, ...catalog.terms];

describe('Glossary catalog integrity (glossary-v1.json)', () => {
  // Cenário: termos apontam para perguntas do checklist completo.
  // Objetivo: não deixar referências órfãs.
  it('should reference only existing checklist question uids', () => {
    // Arrange
    const known = new Set(
      rawChecklist.groups.flatMap((group) => group.items.map((item) => item.questionUid)),
    );

    // Act
    const orphans = catalog.terms.flatMap((term) =>
      (term.relatedChecklistUids ?? []).filter((uid) => !known.has(uid)),
    );

    // Assert
    expect(orphans).toEqual([]);
  });

  // Cenário: identificadores e slugs do catálogo.
  // Objetivo: GUIDs RFC 4122 e slugs únicos.
  it('should use RFC 4122 guids and unique ids and slugs', () => {
    // Arrange
    const ids = [
      ...catalog.categories.map((category) => category.categoryId),
      ...catalog.terms.map((term) => term.termId),
    ];
    const slugs = catalog.terms.map((term) => term.slug);

    // Act
    const invalid = ids.filter((id) => !RFC_4122_GUID.test(id));

    // Assert
    expect(invalid).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  // Cenário: vínculo entre termos e categorias.
  // Objetivo: categoria existente, nome coerente e nenhuma categoria vazia.
  it('should keep categories consistent and non-empty', () => {
    // Arrange
    const names = new Map(
      catalog.categories.map((category) => [category.categoryId, category.categoryName]),
    );

    // Act
    const broken = catalog.terms.filter((term) => names.get(term.categoryId) !== term.categoryName);
    const empty = catalog.categories.filter(
      (category) => !catalog.terms.some((term) => term.categoryId === category.categoryId),
    );

    // Assert
    expect(broken.map((term) => term.slug)).toEqual([]);
    expect(empty.map((category) => category.categoryName)).toEqual([]);
  });

  // Cenário: textos e aliases por idioma.
  // Objetivo: 3 idiomas preenchidos, sem alias repetido ou igual ao nome.
  it('should fill the three languages without redundant aliases', () => {
    // Arrange
    const problems: string[] = [];

    // Act
    for (const entry of entries) {
      for (const code of LANGUAGES) {
        const text = entry.languages.find((item) => item.languageCode === code);
        const context = `${'slug' in entry ? entry.slug : entry.categoryName}/${code}`;
        if (!text?.name.trim() || !text.description.trim()) {
          problems.push(`${context}: missing text`);
          continue;
        }
        const aliases = ('aliases' in text ? (text.aliases ?? []) : []).map(
          normalizeGlossarySearchText,
        );
        if (
          new Set(aliases).size !== aliases.length ||
          aliases.includes(normalizeGlossarySearchText(text.name))
        ) {
          problems.push(`${context}: redundant alias`);
        }
      }
    }

    // Assert
    expect(problems).toEqual([]);
  });

  // Cenário: busca pelos aliases consagrados em cada idioma.
  // Objetivo: achar o termo pelo nome usual em inglês, mesmo em pt-BR e es-ES.
  it.each(LANGUAGES)('should find terms by their common English names in %s', (language) => {
    // Arrange
    TestBed.configureTestingModule({
      providers: [
        { provide: GLOSSARY_CATALOG_PROVIDER, useValue: { loadCatalog: () => of(catalog) } },
        { provide: I18nService, useValue: { currentLang: signal(language).asReadonly() } },
      ],
    });
    const service = TestBed.inject(GlossaryService);
    service.loadCatalog();
    const search = (query: string) => {
      service.setSearchQuery(query);
      return service.filteredTerms().map((term) => term.slug);
    };

    // Act
    const safeWord = search('safe word');
    const waxPlay = search('wax play');
    const feces = search('feces');
    const urine = search('urine');
    const openHand = search('open hand');
    const postScene = search('post-scene');

    // Assert
    expect(safeWord).toContain('safeword');
    expect(waxPlay).toContain('hot-wax');
    expect(feces).toContain('scat');
    expect(urine).toContain('watersports');
    expect(openHand).toContain('spanking-manual');
    expect(postScene).toContain('debrief');
  });

  // Cenário: termos cujo texto anuncia alto risco.
  // Objetivo: o selo da UI acompanha o texto.
  it('should flag every term described as high risk', () => {
    // Arrange
    const announced = catalog.terms.filter((term) =>
      term.languages.some((item) => HIGH_RISK_TEXT.test(`${item.name} ${item.description}`)),
    );

    // Act
    const unflagged = announced.filter((term) => term.riskLevel !== 'high');

    // Assert
    expect(announced.length).toBeGreaterThan(0);
    expect(unflagged.map((term) => term.slug)).toEqual([]);
  });
});
