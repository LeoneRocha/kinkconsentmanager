/**
 * Injeta variáveis KCM_SUPPORT_FEEDBACK_* em `supportFeedback` em tempo de build.
 * Padrão fail-closed: enabled false e strings vazias mantêm a feature oculta.
 */
const fs = require('fs');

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

function escapeSingleQuoted(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function replaceBooleanField(content, fieldPathRegex, rawEnabled) {
  const parsed = parseBooleanFlag(rawEnabled);
  if (parsed === null) {
    return { content, updated: false };
  }
  if (!fieldPathRegex.test(content)) {
    return { content, updated: false };
  }
  return {
    content: content.replace(fieldPathRegex, `$1${parsed}`),
    updated: true,
  };
}

function replaceStringField(content, fieldPathRegex, rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return { content, updated: false };
  }
  const value = String(rawValue);
  if (!fieldPathRegex.test(content)) {
    return { content, updated: false };
  }
  return {
    content: content.replace(fieldPathRegex, `$1'${escapeSingleQuoted(value)}'`),
    updated: true,
  };
}

function updateSupportFeedbackConfig(envPath, envFile) {
  if (!fs.existsSync(envPath)) {
    return false;
  }

  const rawEnabled = process.env.KCM_SUPPORT_FEEDBACK_ENABLED ?? '';
  const invitePassword = process.env.KCM_SUPPORT_FEEDBACK_INVITE_PASSWORD;
  const rawSuggestionEnabled = process.env.KCM_SUPPORT_FEEDBACK_SUGGESTION_ENABLED ?? '';
  const suggestionEmbedUrl = process.env.KCM_SUPPORT_FEEDBACK_SUGGESTION_EMBED_URL;
  const rawBugEnabled = process.env.KCM_SUPPORT_FEEDBACK_BUG_REPORT_ENABLED ?? '';
  const bugEmbedUrl = process.env.KCM_SUPPORT_FEEDBACK_BUG_REPORT_EMBED_URL;

  const hasAny =
    String(rawEnabled).trim() ||
    invitePassword !== undefined ||
    String(rawSuggestionEnabled).trim() ||
    suggestionEmbedUrl !== undefined ||
    String(rawBugEnabled).trim() ||
    bugEmbedUrl !== undefined;

  if (!hasAny) {
    return false;
  }

  let content = fs.readFileSync(envPath, 'utf8');
  let updated = false;

  const enabledResult = replaceBooleanField(
    content,
    /(supportFeedback\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/,
    rawEnabled,
  );
  if (enabledResult.updated) {
    content = enabledResult.content;
    updated = true;
    console.log(`${envFile} supportFeedback.enabled configured for build`);
  } else if (String(rawEnabled).trim()) {
    console.warn(`supportFeedback.enabled not found (or invalid value) in ${envFile}`);
  }

  if (invitePassword !== undefined) {
    const passwordResult = replaceStringField(
      content,
      /(supportFeedback\s*:\s*\{[\s\S]*?\binvitePassword\s*:\s*)(['"])[^'"]*\2/,
      invitePassword,
    );
    if (passwordResult.updated) {
      content = passwordResult.content;
      updated = true;
      console.log(`${envFile} supportFeedback.invitePassword configured for build`);
    } else {
      console.warn(`supportFeedback.invitePassword not found in ${envFile}`);
    }
  }

  const suggestionEnabledResult = replaceBooleanField(
    content,
    /(supportFeedback\s*:\s*\{[\s\S]*?\bsuggestion\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/,
    rawSuggestionEnabled,
  );
  if (suggestionEnabledResult.updated) {
    content = suggestionEnabledResult.content;
    updated = true;
    console.log(`${envFile} supportFeedback.suggestion.enabled configured for build`);
  } else if (String(rawSuggestionEnabled).trim()) {
    console.warn(`supportFeedback.suggestion.enabled not found (or invalid value) in ${envFile}`);
  }

  if (suggestionEmbedUrl !== undefined) {
    const suggestionUrlResult = replaceStringField(
      content,
      /(supportFeedback\s*:\s*\{[\s\S]*?\bsuggestion\s*:\s*\{[\s\S]*?\bembedUrl\s*:\s*)(?:\r?\n\s*)?(['"])[^'"]*\2/,
      suggestionEmbedUrl,
    );
    if (suggestionUrlResult.updated) {
      content = suggestionUrlResult.content;
      updated = true;
      console.log(`${envFile} supportFeedback.suggestion.embedUrl configured for build`);
    } else {
      console.warn(`supportFeedback.suggestion.embedUrl not found in ${envFile}`);
    }
  }

  const bugEnabledResult = replaceBooleanField(
    content,
    /(supportFeedback\s*:\s*\{[\s\S]*?\bbugReport\s*:\s*\{[\s\S]*?\benabled\s*:\s*)(?:true|false)/,
    rawBugEnabled,
  );
  if (bugEnabledResult.updated) {
    content = bugEnabledResult.content;
    updated = true;
    console.log(`${envFile} supportFeedback.bugReport.enabled configured for build`);
  } else if (String(rawBugEnabled).trim()) {
    console.warn(`supportFeedback.bugReport.enabled not found (or invalid value) in ${envFile}`);
  }

  if (bugEmbedUrl !== undefined) {
    const bugUrlResult = replaceStringField(
      content,
      /(supportFeedback\s*:\s*\{[\s\S]*?\bbugReport\s*:\s*\{[\s\S]*?\bembedUrl\s*:\s*)(?:\r?\n\s*)?(['"])[^'"]*\2/,
      bugEmbedUrl,
    );
    if (bugUrlResult.updated) {
      content = bugUrlResult.content;
      updated = true;
      console.log(`${envFile} supportFeedback.bugReport.embedUrl configured for build`);
    } else {
      console.warn(`supportFeedback.bugReport.embedUrl not found in ${envFile}`);
    }
  }

  if (updated) {
    fs.writeFileSync(envPath, content, 'utf8');
  }

  return updated;
}

module.exports = {
  parseBooleanFlag,
  updateSupportFeedbackConfig,
};
