/**
 * Injeta KCM_SITE_URL em `siteUrl` em tempo de build (canonical, og:url e sitemap).
 * Vazio mantém o valor já gravado no arquivo de environment.
 * Exige https (http só em localhost/127.0.0.1) e remove a barra final.
 */
const fs = require('fs');

function normalizeSiteUrl(rawValue) {
  const trimmed = String(rawValue ?? '')
    .trim()
    .replace(/\/+$/, '');
  if (!trimmed) {
    return '';
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    return null;
  }

  if (parsed.pathname !== '/') {
    return null;
  }

  return parsed.origin;
}

function applySiteUrlContent(envContent, rawValue) {
  const normalized = normalizeSiteUrl(rawValue);
  if (normalized === '') {
    return { content: envContent, updated: false, invalid: false };
  }
  if (normalized === null) {
    return { content: envContent, updated: false, invalid: true };
  }

  const siteUrlRegex = /(\bsiteUrl\s*:\s*)(['"])[^'"]*\2/;
  if (!siteUrlRegex.test(envContent)) {
    return { content: envContent, updated: false, invalid: false };
  }

  return {
    content: envContent.replace(siteUrlRegex, `$1'${normalized}'`),
    updated: true,
    invalid: false,
  };
}

function readSiteUrlFromContent(envContent) {
  const match = /\bsiteUrl\s*:\s*(['"])([^'"]*)\1/.exec(envContent);
  return match ? match[2] : '';
}

function updateSiteUrlConfig(envPath, envFile) {
  if (!fs.existsSync(envPath)) {
    return false;
  }

  const raw = process.env.KCM_SITE_URL ?? '';
  if (!String(raw).trim()) {
    return false;
  }

  const content = fs.readFileSync(envPath, 'utf8');
  const result = applySiteUrlContent(content, raw);
  if (result.invalid) {
    console.warn(`KCM_SITE_URL inválida; ${envFile} siteUrl permanece inalterado`);
    return false;
  }
  if (!result.updated) {
    console.warn(`siteUrl not found in ${envFile}`);
    return false;
  }

  fs.writeFileSync(envPath, result.content, 'utf8');
  console.log(`${envFile} siteUrl configured for build`);
  return true;
}

module.exports = {
  normalizeSiteUrl,
  applySiteUrlContent,
  readSiteUrlFromContent,
  updateSiteUrlConfig,
};
