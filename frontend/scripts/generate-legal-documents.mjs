// Gera os .md dos Termos de Uso e da Política de Privacidade embutidos no backend a partir dos JSON de i18n do frontend
// (somente leitura). Texto literal, na ordem e na hierarquia em que as telas exibem. Determinístico: LF, UTF-8 sem BOM.
//
// Uso (na pasta frontend):
//   node ./scripts/generate-legal-documents.mjs          grava os arquivos
//   node ./scripts/generate-legal-documents.mjs --check  falha (código 1) se algum arquivo estiver ausente ou desatualizado
import fs from 'fs';
import path from 'path';

const locales = ['pt-BR', 'en-US', 'es-ES'];
const sourceDir = path.resolve('src/assets/i18n/pages/info');
const targetDir = path.resolve(
  '../backend/Core/KinkConsentManager.Core/Infrastructure/Resources/LegalDocuments',
);
const environmentFile = path.resolve('src/environments/environment.prod.ts');
const supportEmail = /supportEmail:\s*'([^']+)'/.exec(
  fs.readFileSync(environmentFile, 'utf8'),
)?.[1];
if (!supportEmail) {
  throw new Error('supportEmail not found in environment.prod.ts.');
}

const checkOnly = process.argv.includes('--check');

// Chaves que NÃO são texto legal (botões e rótulos de navegação): fora dos .md por lista explícita.
const documents = [
  {
    name: 'terms',
    prefix: 'terms',
    excludedKeys: new Set(['seeTermsCta', 'termsSecContactEmailCta']),
    header: {
      title: 'termsPageTitle',
      subtitle: 'termsPageSubtitle',
      lastUpdated: 'termsLastUpdated',
      summaryTitle: 'termsSummaryTitle',
      summaryBody: 'termsSummaryBody',
      emphasis: 'termsSensitiveDataNotice',
    },
    // Na tela dos Termos o contato é o último cartão (ordem do JSON).
    contactAfterSummary: false,
  },
  {
    name: 'privacy',
    prefix: 'privacy',
    excludedKeys: new Set(['privacySeeHelpCta', 'privacySecContactEmailCta']),
    header: {
      title: 'privacyPageTitle',
      subtitle: 'privacyPageSubtitle',
      lastUpdated: 'privacyLastUpdated',
      summaryTitle: 'privacySummaryTitle',
      summaryBody: 'privacySummaryBody',
      emphasis: null,
    },
    // Na tela da Política o contato aparece logo depois do resumo.
    contactAfterSummary: true,
  },
];

function buildDocument(doc, ui, locale) {
  const sectionPattern = new RegExp(`^${doc.prefix}Sec(.+?)(Title|Body|Item[A-Z].*)$`);
  const headerKeys = new Set(Object.values(doc.header).filter(Boolean));
  const sections = new Map();

  for (const key of Object.keys(ui)) {
    if (doc.excludedKeys.has(key) || headerKeys.has(key)) {
      continue;
    }

    const match = sectionPattern.exec(key);
    if (!match) {
      throw new Error(
        `[${doc.name}/${locale}] key "${key}" is neither legal text nor in the exclusion list.`,
      );
    }

    const [, sectionName, part] = match;
    if (!sections.has(sectionName)) {
      sections.set(sectionName, { title: null, body: null, items: [] });
    }

    const section = sections.get(sectionName);
    if (part === 'Title') section.title = ui[key];
    else if (part === 'Body') section.body = ui[key];
    else section.items.push(ui[key]);
  }

  for (const key of headerKeys) {
    if (typeof ui[key] !== 'string' || ui[key].trim() === '') {
      throw new Error(`[${doc.name}/${locale}] required key "${key}" is missing or empty.`);
    }
  }

  const parts = [
    `# ${ui[doc.header.title]}`,
    ui[doc.header.subtitle],
    ui[doc.header.lastUpdated],
    `## ${ui[doc.header.summaryTitle]}`,
    ui[doc.header.summaryBody],
  ];
  if (doc.header.emphasis) {
    parts.push(`**${ui[doc.header.emphasis]}**`);
  }

  const ordered = [...sections.entries()];
  const contact = ordered.find(([name]) => name === 'Contact');
  const rest = ordered.filter(([name]) => name !== 'Contact');
  const finalOrder = doc.contactAfterSummary && contact ? [contact, ...rest] : ordered;

  for (const [name, section] of finalOrder) {
    if (!section.title || !section.body) {
      throw new Error(`[${doc.name}/${locale}] section "${name}" needs a title and a body.`);
    }

    parts.push(`## ${section.title}`, section.body);
    if (name === 'Contact') {
      // A tela mostra o e-mail de suporte (environment) logo abaixo do texto de contato.
      parts.push(supportEmail);
    }
    if (section.items.length > 0) {
      parts.push(section.items.map((item) => `- ${item}`).join('\n'));
    }
  }

  return parts.join('\n\n') + '\n';
}

let outOfDate = false;
fs.mkdirSync(targetDir, { recursive: true });

for (const doc of documents) {
  for (const locale of locales) {
    const sourceFile = path.join(sourceDir, doc.name, `${locale}.json`);
    const ui = JSON.parse(fs.readFileSync(sourceFile, 'utf8')).ui;
    const content = buildDocument(doc, ui, locale);
    const targetFile = path.join(targetDir, `${doc.name}.${locale}.md`);
    const current = fs.existsSync(targetFile)
      ? fs.readFileSync(targetFile, 'utf8').replace(/\r\n/g, '\n')
      : null;

    if (current === content) {
      continue;
    }

    if (checkOnly) {
      console.error(`Out of date: ${path.relative(process.cwd(), targetFile)}`);
      outOfDate = true;
    } else {
      fs.writeFileSync(targetFile, content, { encoding: 'utf8' });
      console.log(`Written: ${path.relative(process.cwd(), targetFile)}`);
    }
  }
}

if (checkOnly && outOfDate) {
  console.error('Legal documents are out of date. Run: npm run legal:docs');
  process.exit(1);
}

console.log(checkOnly ? 'Legal documents are up to date.' : 'Legal documents generated.');
