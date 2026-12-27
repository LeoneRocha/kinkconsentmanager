import fs from 'node:fs';
import path from 'node:path';

const catalogPath = path.resolve('src/assets/schemas/glossary-v1.json');
const requiredLanguages = ['pt-BR', 'en-US', 'es-ES'];
// RFC 4122: versão 1-5 e variante 8, 9, a ou b.
const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validRiskLevels = new Set(['standard', 'elevated', 'high']);

const errors = [];

const checklistPath = path.resolve('src/assets/schemas/checklist-v1-complete.json');
const checklist = JSON.parse(fs.readFileSync(checklistPath, 'utf8'));
const checklistUids = new Set(
  checklist.groups.flatMap((group) => group.items.map((item) => item.questionUid)),
);

if (!fs.existsSync(catalogPath)) {
  console.error(`Missing glossary catalog file: ${catalogPath}`);
  process.exit(1);
}

const rawBuffer = fs.readFileSync(catalogPath);
if (
  rawBuffer.length >= 3 &&
  rawBuffer[0] === 0xef &&
  rawBuffer[1] === 0xbb &&
  rawBuffer[2] === 0xbf
) {
  errors.push('glossary-v1.json must be encoded as UTF-8 without BOM.');
}

let catalog;
try {
  catalog = JSON.parse(rawBuffer.toString('utf8'));
} catch (err) {
  console.error(`Invalid JSON in glossary-v1.json: ${err.message}`);
  process.exit(1);
}

function assertNonEmptyString(value, context) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    errors.push(`${context} must be a non-empty string.`);
    return false;
  }
  return true;
}

function validateLanguages(languages, context) {
  if (!Array.isArray(languages)) {
    errors.push(`${context}.languages must be an array.`);
    return;
  }

  const seen = new Set();
  for (const entry of languages) {
    const code = entry?.languageCode;
    if (!requiredLanguages.includes(code)) {
      errors.push(`${context}.languages contains unsupported languageCode "${code}".`);
      continue;
    }
    if (seen.has(code)) {
      errors.push(`${context}.languages contains duplicate languageCode "${code}".`);
      continue;
    }
    seen.add(code);

    assertNonEmptyString(entry.name, `${context}.languages[${code}].name`);
    assertNonEmptyString(entry.description, `${context}.languages[${code}].description`);

    if (entry.aliases !== undefined) {
      if (!Array.isArray(entry.aliases)) {
        errors.push(`${context}.languages[${code}].aliases must be an array when provided.`);
      } else {
        for (const [idx, alias] of entry.aliases.entries()) {
          assertNonEmptyString(alias, `${context}.languages[${code}].aliases[${idx}]`);
        }
      }
    }
  }

  for (const required of requiredLanguages) {
    if (!seen.has(required)) {
      errors.push(`${context}.languages is missing required language "${required}".`);
    }
  }
}

assertNonEmptyString(catalog.schemaVersion, 'schemaVersion');
assertNonEmptyString(catalog.updatedAt, 'updatedAt');
if (!requiredLanguages.includes(catalog.defaultLanguage)) {
  errors.push(`defaultLanguage must be one of: ${requiredLanguages.join(', ')}.`);
}
if (!Array.isArray(catalog.supportedLanguages)) {
  errors.push('supportedLanguages must be an array.');
} else {
  for (const lang of requiredLanguages) {
    if (!catalog.supportedLanguages.includes(lang)) {
      errors.push(`supportedLanguages is missing "${lang}".`);
    }
  }
}

const categoryMap = new Map();
const categoryNames = new Set();

if (!Array.isArray(catalog.categories) || catalog.categories.length === 0) {
  errors.push('categories must be a non-empty array.');
} else {
  for (const [index, category] of catalog.categories.entries()) {
    const ctx = `categories[${index}]`;
    const id = category?.categoryId;
    const name = category?.categoryName;

    if (!assertNonEmptyString(id, `${ctx}.categoryId`) || !guidRegex.test(id)) {
      errors.push(`${ctx}.categoryId "${id}" is not a valid RFC 4122 GUID.`);
    } else if (categoryMap.has(id.toLowerCase())) {
      errors.push(`Duplicate categoryId "${id}" at ${ctx}.`);
    } else {
      categoryMap.set(id.toLowerCase(), category);
    }

    if (!assertNonEmptyString(name, `${ctx}.categoryName`) || !slugRegex.test(name)) {
      errors.push(`${ctx}.categoryName "${name}" must be a lowercase kebab-case slug.`);
    } else if (categoryNames.has(name)) {
      errors.push(`Duplicate categoryName "${name}" at ${ctx}.`);
    } else {
      categoryNames.add(name);
    }

    if (typeof category?.sortOrder !== 'number' || !Number.isFinite(category.sortOrder)) {
      errors.push(`${ctx}.sortOrder must be a finite number.`);
    }

    validateLanguages(category?.languages, ctx);
  }
}

const termIds = new Set();
const termSlugs = new Set();

if (!Array.isArray(catalog.terms) || catalog.terms.length === 0) {
  errors.push('terms must be a non-empty array.');
} else {
  for (const [index, term] of catalog.terms.entries()) {
    const ctx = `terms[${index}]`;
    const id = term?.termId;
    const slug = term?.slug;
    const categoryId = term?.categoryId;
    const categoryName = term?.categoryName;

    if (!assertNonEmptyString(id, `${ctx}.termId`) || !guidRegex.test(id)) {
      errors.push(`${ctx}.termId "${id}" is not a valid RFC 4122 GUID.`);
    } else if (termIds.has(id.toLowerCase())) {
      errors.push(`Duplicate termId "${id}" at ${ctx}.`);
    } else {
      termIds.add(id.toLowerCase());
    }

    if (!assertNonEmptyString(slug, `${ctx}.slug`) || !slugRegex.test(slug)) {
      errors.push(`${ctx}.slug "${slug}" must be a lowercase kebab-case slug.`);
    } else if (termSlugs.has(slug)) {
      errors.push(`Duplicate term slug "${slug}" at ${ctx}.`);
    } else {
      termSlugs.add(slug);
    }

    const referencedCategory =
      typeof categoryId === 'string' ? categoryMap.get(categoryId.toLowerCase()) : undefined;
    if (!referencedCategory) {
      errors.push(`${ctx}.categoryId "${categoryId}" does not exist in categories[].`);
    } else if (referencedCategory.categoryName !== categoryName) {
      errors.push(
        `${ctx}.categoryName "${categoryName}" does not match referenced category "${referencedCategory.categoryName}".`,
      );
    }

    if (term.riskLevel !== undefined && !validRiskLevels.has(term.riskLevel)) {
      errors.push(
        `${ctx}.riskLevel "${term.riskLevel}" must be one of: ${[...validRiskLevels].join(', ')}.`,
      );
    }

    if (term.relatedChecklistUids !== undefined) {
      if (!Array.isArray(term.relatedChecklistUids)) {
        errors.push(`${ctx}.relatedChecklistUids must be an array when provided.`);
      } else {
        for (const [uidIdx, uid] of term.relatedChecklistUids.entries()) {
          const uidContext = `${ctx}.relatedChecklistUids[${uidIdx}]`;
          if (assertNonEmptyString(uid, uidContext) && !checklistUids.has(uid)) {
            errors.push(`${uidContext} "${uid}" does not exist in checklist-v1-complete.json.`);
          }
        }
      }
    }

    validateLanguages(term?.languages, ctx);
  }
}

if (errors.length > 0) {
  console.error(`Glossary catalog validation failed with ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Glossary catalog valid: ${catalog.categories.length} categories, ${catalog.terms.length} terms, languages [${requiredLanguages.join(', ')}].`,
);
