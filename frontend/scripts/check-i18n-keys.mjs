import fs from 'fs';
import path from 'path';

const i18nDir = path.resolve('src/assets/i18n');
const locales = ['pt-BR', 'pt-PT', 'en-US', 'es-ES', 'zh-CN', 'ja-JP', 'de-DE', 'fr-FR', 'ru-RU', 'it-IT'];
const excludedDirs = new Set(['groups', 'questions']);

function discoverModularNamespaces(dir, rootDir = dir, namespaces = new Set()) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const isRoot = dir === rootDir;

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (isRoot && excludedDirs.has(entry.name)) {
        continue;
      }
      discoverModularNamespaces(path.join(dir, entry.name), rootDir, namespaces);
    } else if (!isRoot && entry.isFile()) {
      const match = /^([a-z]{2}-[A-Z]{2})\.json$/.exec(entry.name);
      if (match && locales.includes(match[1])) {
        namespaces.add(path.relative(rootDir, dir).replace(/\\/g, '/'));
      }
    }
  }

  return [...namespaces].sort();
}

function walkAppSource(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', 'coverage', 'scripts'].includes(entry.name)) {
        walkAppSource(full, files);
      }
    } else if (/\.(html|ts)$/.test(entry.name) && !entry.name.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

const modularNamespaces = discoverModularNamespaces(i18nDir);
console.log(
  `Modular UI i18n namespaces detected (${modularNamespaces.length}): ${modularNamespaces.join(', ')}`,
);

let hasIssues = false;

if (modularNamespaces.length === 0) {
  console.error('No modular UI i18n namespaces found under src/assets/i18n.');
  hasIssues = true;
}

const localeUiKeys = Object.fromEntries(locales.map((locale) => [locale, new Set()]));
const moduleUiKeys = Object.fromEntries(locales.map((locale) => [locale, new Map()]));

for (const locale of locales) {
  const seenKeyOrigins = new Map();

  for (const namespace of modularNamespaces) {
    const filePath = path.join(i18nDir, namespace, `${locale}.json`);
    if (!fs.existsSync(filePath)) {
      console.error(`Missing modular i18n file for ${locale}: ${namespace}/${locale}.json`);
      hasIssues = true;
      moduleUiKeys[locale].set(namespace, new Set());
      continue;
    }

    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const keys = Object.keys(json.ui ?? {});
    const nsSet = new Set();

    for (const key of keys) {
      if (seenKeyOrigins.has(key)) {
        console.error(
          `Duplicate ui key "${key}" in ${locale}: defined in both "${seenKeyOrigins.get(key)}" and "${namespace}"`,
        );
        hasIssues = true;
      } else {
        seenKeyOrigins.set(key, namespace);
      }
      nsSet.add(key);
      localeUiKeys[locale].add(key);
    }

    moduleUiKeys[locale].set(namespace, nsSet);
  }
}

const keyPatterns = [
  /['"`]([a-zA-Z0-9_]+)['"`]\s*\|\s*schemaTranslate\s*:\s*['"`]ui['"`]/g,
  /translateUi\s*\(\s*['"`]([a-zA-Z0-9_]+)['"`]/g,
];

const usedKeys = new Map();
for (const file of walkAppSource(path.resolve('src/app'))) {
  const content = fs.readFileSync(file, 'utf8');
  for (const re of keyPatterns) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(content))) {
      const key = match[1];
      if (!usedKeys.has(key)) {
        usedKeys.set(key, new Set());
      }
      usedKeys.get(key).add(file.replace(/\\/g, '/'));
    }
  }
}

const allUsed = [...usedKeys.keys()].sort();
console.log(`Total static ui keys detected in templates/TS: ${allUsed.length}`);

for (const locale of locales) {
  const missing = allUsed.filter((key) => !localeUiKeys[locale].has(key));
  console.log(`Missing static ui keys in ${locale}: ${missing.length}`);
  if (missing.length > 0) {
    hasIssues = true;
    for (const key of missing) {
      console.log(`  - ${key}`);
    }
  }
}

for (const locale of locales.filter((l) => l !== 'pt-BR')) {
  for (const namespace of modularNamespaces) {
    const ptSet = moduleUiKeys['pt-BR'].get(namespace) ?? new Set();
    const otherSet = moduleUiKeys[locale].get(namespace) ?? new Set();

    const onlyInPt = [...ptSet].filter((key) => !otherSet.has(key)).sort();
    if (onlyInPt.length > 0) {
      hasIssues = true;
      console.log(`[${namespace}] In pt-BR ui but missing in ${locale}: ${onlyInPt.length}`);
      onlyInPt.forEach((key) => console.log(`  - ${key}`));
    }

    const onlyInOther = [...otherSet].filter((key) => !ptSet.has(key)).sort();
    if (onlyInOther.length > 0) {
      hasIssues = true;
      console.log(`[${namespace}] In ${locale} ui but missing in pt-BR: ${onlyInOther.length}`);
      onlyInOther.forEach((key) => console.log(`  - ${key}`));
    }
  }
}

if (hasIssues) {
  process.exitCode = 1;
} else {
  console.log(
    `All ui i18n keys (${localeUiKeys['pt-BR'].size} keys across ${modularNamespaces.length} modules) are synchronized across ${locales.join(', ')} without duplicates.`,
  );
}
