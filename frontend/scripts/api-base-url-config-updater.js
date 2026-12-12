/**
 * Injeta KCM_API_BASE_URL em `apiBaseUrl` em tempo de build.
 * Vazio mantém o valor já gravado no arquivo de environment (sem versionar a URL nova).
 */
const fs = require('fs');

function normalizeApiBaseUrl(rawValue) {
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

  const path = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${path}`;
}

function applyApiBaseUrlContent(envContent, rawValue) {
  const normalized = normalizeApiBaseUrl(rawValue);
  if (normalized === '') {
    return { content: envContent, updated: false, invalid: false };
  }
  if (normalized === null) {
    return { content: envContent, updated: false, invalid: true };
  }

  const apiBaseUrlRegex = /(\bapiBaseUrl\s*:\s*)(['"])[^'"]*\2/;
  if (!apiBaseUrlRegex.test(envContent)) {
    return { content: envContent, updated: false, invalid: false };
  }

  const updatedContent = envContent.replace(apiBaseUrlRegex, `$1'${normalized}'`);
  return { content: updatedContent, updated: true, invalid: false };
}

function updateApiBaseUrlConfig(envPath, envFile) {
  if (!fs.existsSync(envPath)) {
    return false;
  }

  const raw = process.env.KCM_API_BASE_URL ?? '';
  if (!String(raw).trim()) {
    return false;
  }

  const content = fs.readFileSync(envPath, 'utf8');
  const result = applyApiBaseUrlContent(content, raw);
  if (result.invalid) {
    console.warn(`KCM_API_BASE_URL inválida; ${envFile} apiBaseUrl permanece inalterado`);
    return false;
  }
  if (!result.updated) {
    console.warn(`apiBaseUrl not found in ${envFile}`);
    return false;
  }

  fs.writeFileSync(envPath, result.content, 'utf8');
  console.log(`${envFile} apiBaseUrl configured for build`);
  return true;
}

module.exports = {
  normalizeApiBaseUrl,
  applyApiBaseUrlContent,
  updateApiBaseUrlConfig,
};
