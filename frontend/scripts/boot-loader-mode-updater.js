/**
 * Grava no `<html>` de `src/index.html`, em tempo de build, o splash pré-bootstrap (só HTML e CSS, sem JS):
 * `data-kcm-loader="sober|festive"` escolhe a figura exibida (spinner neutro ou diabinho).
 * Modo: `loading.mode` de `src/app/core/config/ui-behavior.json`, com override opcional pela variável
 * `KCM_LOADING_MODE` (`sober` ou `festive`; qualquer outro valor, inclusive `auto`, falha o build).
 * Roda no `prebuild` e no `prestart`, então o splash e o Angular mostram o mesmo modo sem script.
 * Só o valor do atributo é trocado; o resto do arquivo permanece intacto.
 */
const fs = require('fs');
const path = require('path');

const UI_BEHAVIOR_JSON_PATH = path.resolve(__dirname, '../src/app/core/config/ui-behavior.json');
const INDEX_HTML_PATH = path.resolve(__dirname, '../src/index.html');

const LOADING_MODES = ['sober', 'festive'];
const LOADER_ATTRIBUTE_REGEX = /(<html\b[^>]*\sdata-kcm-loader=)(["'])(sober|festive)\2/;

/** Escolhe o modo configurado: a env `KCM_LOADING_MODE` (se definida) vence o JSON. Falha alto se inválido. */
function resolveConfiguredMode(jsonMode, env = process.env) {
  const rawEnv = env.KCM_LOADING_MODE;
  const hasEnv = rawEnv !== undefined && rawEnv !== null && String(rawEnv).trim() !== '';
  const mode = hasEnv ? String(rawEnv).trim().toLowerCase() : jsonMode;
  if (!LOADING_MODES.includes(mode)) {
    const origin = hasEnv ? 'KCM_LOADING_MODE' : 'ui-behavior.json loading.mode';
    throw new Error(`${origin} invalid: "${mode}" (expected one of ${LOADING_MODES.join(', ')})`);
  }
  return mode;
}

/** Troca só o valor de `data-kcm-loader` no `<html>`; falha alto se o atributo faltar. */
function applyLoaderAttribute(html, mode) {
  if (!LOADER_ATTRIBUTE_REGEX.test(html)) {
    throw new Error('index.html: data-kcm-loader attribute not found on <html>');
  }
  return html.replace(LOADER_ATTRIBUTE_REGEX, `$1$2${mode}$2`);
}

function updateBootLoaderMode({
  jsonPath = UI_BEHAVIOR_JSON_PATH,
  htmlPath = INDEX_HTML_PATH,
  env = process.env,
} = {}) {
  for (const file of [jsonPath, htmlPath]) {
    if (!fs.existsSync(file)) {
      throw new Error(`${path.basename(file)} not found at ${file}`);
    }
  }
  const config = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const mode = resolveConfiguredMode(config.loading?.mode, env);

  const html = fs.readFileSync(htmlPath, 'utf8');
  const updated = applyLoaderAttribute(html, mode);
  if (updated === html) {
    return false;
  }
  fs.writeFileSync(htmlPath, updated, 'utf8');
  console.log(`index.html data-kcm-loader set to "${mode}" for build`);
  return true;
}

module.exports = {
  LOADING_MODES,
  applyLoaderAttribute,
  resolveConfiguredMode,
  updateBootLoaderMode,
};
