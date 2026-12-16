/**
 * Injeta KCM_GOOGLE_ENABLED e KCM_GOOGLE_CLIENT_ID em `externalIdentity.google` em tempo de build
 * (e KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED, KCM_MICROSOFT_MSAL_ENABLED e KCM_MICROSOFT_MSAL_CLIENT_ID
 * para o vínculo múltiplo/MSAL; ausente ou inválido mantém o padrão false/vazio)
 * (quando definidas em variáveis de ambiente de CI/CD). Padrão `enabled: false` e `clientId: ''`
 * mantém o provedor oculto na UI.
 */
const fs = require('fs');

const GOOGLE_CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]+$/;
const MSAL_CLIENT_ID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function parseBooleanFlag(rawValue) {
  const normalized = String(rawValue ?? '')
    .trim()
    .toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }
  return null;
}

function applyGoogleEnabledContent(envContent, rawEnabled) {
  const parsed = parseBooleanFlag(rawEnabled);
  if (parsed === null) {
    return { content: envContent, updated: false };
  }

  const googleEnabledRegex =
    /(externalIdentity\s*:\s*\{[\s\S]*?\bgoogle\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/;

  if (!googleEnabledRegex.test(envContent)) {
    return { content: envContent, updated: false };
  }

  const updatedContent = envContent.replace(googleEnabledRegex, `$1${parsed}`);
  return { content: updatedContent, updated: true };
}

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

function applyMicrosoftEnabledContent(envContent, rawEnabled) {
  const parsed = parseBooleanFlag(rawEnabled);
  if (parsed === null) {
    return { content: envContent, updated: false };
  }

  const microsoftEnabledRegex =
    /(externalIdentity\s*:\s*\{[\s\S]*?\bmicrosoft\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/;

  if (!microsoftEnabledRegex.test(envContent)) {
    return { content: envContent, updated: false };
  }

  const updatedContent = envContent.replace(microsoftEnabledRegex, `$1${parsed}`);
  return { content: updatedContent, updated: true };
}

function applyMultipleLinksEnabledContent(envContent, rawEnabled) {
  const parsed = parseBooleanFlag(rawEnabled);
  if (parsed === null) {
    return { content: envContent, updated: false };
  }

  const regex =
    /(externalIdentity\s*:\s*\{[\s\S]*?\bmultipleLinks\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/;

  if (!regex.test(envContent)) {
    return { content: envContent, updated: false };
  }

  return { content: envContent.replace(regex, `$1${parsed}`), updated: true };
}

function applyMicrosoftMsalEnabledContent(envContent, rawEnabled) {
  const parsed = parseBooleanFlag(rawEnabled);
  if (parsed === null) {
    return { content: envContent, updated: false };
  }

  const regex =
    /(externalIdentity\s*:\s*\{[\s\S]*?\bmicrosoft\s*:\s*\{[\s\S]*?\bmsal\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/;

  if (!regex.test(envContent)) {
    return { content: envContent, updated: false };
  }

  return { content: envContent.replace(regex, `$1${parsed}`), updated: true };
}

function applyMicrosoftMsalClientIdContent(envContent, clientId) {
  const sanitized = String(clientId || '').trim();
  if (!sanitized || !MSAL_CLIENT_ID_PATTERN.test(sanitized)) {
    return { content: envContent, updated: false };
  }

  const regex =
    /(externalIdentity\s*:\s*\{[\s\S]*?\bmicrosoft\s*:\s*\{[\s\S]*?\bmsal\s*:\s*\{[\s\S]*?\bclientId\s*:\s*)(['"])[^'"]*\2/;

  if (!regex.test(envContent)) {
    return { content: envContent, updated: false };
  }

  return { content: envContent.replace(regex, `$1'${sanitized}'`), updated: true };
}

function updateExternalIdentityConfig(envPath, envFile) {
  if (!fs.existsSync(envPath)) {
    return false;
  }

  const rawEnabled = process.env.KCM_GOOGLE_ENABLED ?? '';
  const clientId = process.env.KCM_GOOGLE_CLIENT_ID || '';
  const rawMicrosoftEnabled = process.env.KCM_MICROSOFT_ENABLED ?? '';
  const rawMultipleLinks = process.env.KCM_EXTERNAL_MULTIPLE_LINKS_ENABLED ?? '';
  const rawMsalEnabled = process.env.KCM_MICROSOFT_MSAL_ENABLED ?? '';
  const msalClientId = process.env.KCM_MICROSOFT_MSAL_CLIENT_ID || '';
  if (
    !String(rawEnabled).trim() &&
    !clientId.trim() &&
    !String(rawMicrosoftEnabled).trim() &&
    !String(rawMultipleLinks).trim() &&
    !String(rawMsalEnabled).trim() &&
    !msalClientId.trim()
  ) {
    return false;
  }

  let content = fs.readFileSync(envPath, 'utf8');
  let updated = false;

  if (String(rawEnabled).trim()) {
    const enabledResult = applyGoogleEnabledContent(content, rawEnabled);
    if (enabledResult.updated) {
      content = enabledResult.content;
      updated = true;
      console.log(`${envFile} externalIdentity.google.enabled configured for build`);
    } else {
      console.warn(`externalIdentity.google.enabled not found (or invalid value) in ${envFile}`);
    }
  }

  if (clientId.trim()) {
    const clientResult = applyGoogleClientIdContent(content, clientId);
    if (clientResult.updated) {
      content = clientResult.content;
      updated = true;
      console.log(`${envFile} externalIdentity.google.clientId configured for build`);
    } else {
      console.warn(`externalIdentity.google block not found (or invalid client id) in ${envFile}`);
    }
  }

  if (String(rawMicrosoftEnabled).trim()) {
    const msEnabledResult = applyMicrosoftEnabledContent(content, rawMicrosoftEnabled);
    if (msEnabledResult.updated) {
      content = msEnabledResult.content;
      updated = true;
      console.log(`${envFile} externalIdentity.microsoft.enabled configured for build`);
    } else {
      console.warn(`externalIdentity.microsoft.enabled not found (or invalid value) in ${envFile}`);
    }
  }

  if (String(rawMultipleLinks).trim()) {
    const result = applyMultipleLinksEnabledContent(content, rawMultipleLinks);
    if (result.updated) {
      content = result.content;
      updated = true;
      console.log(`${envFile} externalIdentity.multipleLinks.enabled configured for build`);
    } else {
      console.warn(
        `externalIdentity.multipleLinks.enabled not found (or invalid value) in ${envFile}`,
      );
    }
  }

  if (String(rawMsalEnabled).trim()) {
    const result = applyMicrosoftMsalEnabledContent(content, rawMsalEnabled);
    if (result.updated) {
      content = result.content;
      updated = true;
      console.log(`${envFile} externalIdentity.microsoft.msal.enabled configured for build`);
    } else {
      console.warn(
        `externalIdentity.microsoft.msal.enabled not found (or invalid value) in ${envFile}`,
      );
    }
  }

  if (msalClientId.trim()) {
    const result = applyMicrosoftMsalClientIdContent(content, msalClientId);
    if (result.updated) {
      content = result.content;
      updated = true;
      console.log(`${envFile} externalIdentity.microsoft.msal.clientId configured for build`);
    } else {
      console.warn(
        `externalIdentity.microsoft.msal block not found (or invalid client id) in ${envFile}`,
      );
    }
  }

  if (updated) {
    fs.writeFileSync(envPath, content, 'utf8');
  }

  return updated;
}

module.exports = {
  applyGoogleEnabledContent,
  applyGoogleClientIdContent,
  applyMicrosoftEnabledContent,
  applyMultipleLinksEnabledContent,
  applyMicrosoftMsalEnabledContent,
  applyMicrosoftMsalClientIdContent,
  updateExternalIdentityConfig,
};
