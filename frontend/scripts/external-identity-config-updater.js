/**
 * Injeta KCM_GOOGLE_CLIENT_ID em `externalIdentity.google.clientId` em tempo de build
 * (quando definida em variável de ambiente de CI/CD). Client ID vazio mantém o provedor oculto na UI.
 */
const fs = require('fs');

const GOOGLE_CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]+$/;

function applyGoogleClientIdContent(envContent, clientId) {
  const sanitized = String(clientId || '').trim();
  if (!sanitized || !GOOGLE_CLIENT_ID_PATTERN.test(sanitized)) {
    return { content: envContent, updated: false };
  }

  const googleBlockRegex =
    /(externalIdentity\s*:\s*\{[\s\S]*?\bgoogle\s*:\s*\{[\s\S]*?\bclientId\s*:\s*)(['"])[^'"]*\2/;

  if (!googleBlockRegex.test(envContent)) {
    return { content: envContent, updated: false };
  }

  const updatedContent = envContent.replace(googleBlockRegex, `$1'${sanitized}'`);
  return { content: updatedContent, updated: true };
}

function updateExternalIdentityConfig(envPath, envFile) {
  if (!fs.existsSync(envPath)) {
    return false;
  }

  const clientId = process.env.KCM_GOOGLE_CLIENT_ID || '';
  if (!clientId.trim()) {
    return false;
  }

  const raw = fs.readFileSync(envPath, 'utf8');
  const result = applyGoogleClientIdContent(raw, clientId);
  if (result.updated) {
    fs.writeFileSync(envPath, result.content, 'utf8');
    console.log(`${envFile} externalIdentity.google.clientId configured for build`);
    return true;
  }

  console.warn(`externalIdentity.google block not found (or invalid client id) in ${envFile}`);
  return false;
}

module.exports = { applyGoogleClientIdContent, updateExternalIdentityConfig };
