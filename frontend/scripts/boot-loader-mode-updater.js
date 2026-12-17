/**
 * Grava `data-kcm-loader="sober|festive"` no `<html>` de `src/index.html` em tempo de build, para o splash
 * pré-bootstrap seguir o mesmo modo do loading do app (só CSS, sem JS).
 * Modo: `loading.mode` de `src/app/core/config/ui-behavior.json`, com override opcional pela variável
 * `KCM_LOADING_MODE` (`sober`, `festive` ou `auto`; valor inválido falha o build).
 * Em `auto`, vale a data do build contra `src/app/core/config/loading-seasons.json`; por isso o `index.html`
 * pode aparecer alterado no diff conforme a data em que o build rodou (como os updaters de environment).
 * Só o valor do atributo é trocado; o resto do arquivo permanece intacto.
 */
const fs = require('fs');
const path = require('path');

const UI_BEHAVIOR_JSON_PATH = path.resolve(__dirname, '../src/app/core/config/ui-behavior.json');
const LOADING_SEASONS_JSON_PATH = path.resolve(
  __dirname,
  '../src/app/core/config/loading-seasons.json',
);
const INDEX_HTML_PATH = path.resolve(__dirname, '../src/index.html');

const LOADING_MODES = ['sober', 'festive', 'auto'];
const LOADER_ATTRIBUTE_REGEX = /(<html\b[^>]*\sdata-kcm-loader=)(["'])(sober|festive)\2/;

function toMonthDay(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

function isInRange(monthDay, range) {
  if (range.from <= range.to) {
    return monthDay >= range.from && monthDay <= range.to;
  }
  return monthDay >= range.from || monthDay <= range.to;
}

/** Devolve o id da temporada ativa na data (data local) ou `null`; mesma regra de `loading-taglines.config.ts`. */
function resolveActiveSeasonId(date, seasons) {
  const monthDay = toMonthDay(date);
  const season = seasons.find((s) => s.ranges.some((range) => isInRange(monthDay, range)));
  return season ? season.id : null;
}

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

/** Resolve `auto` pela data; `sober` e `festive` passam direto. */
function resolveEffectiveMode(mode, seasons, now = new Date()) {
  if (mode === 'auto') {
    return resolveActiveSeasonId(now, seasons) === null ? 'sober' : 'festive';
  }
  return mode;
}

/** Troca só o valor de `data-kcm-loader` no `<html>`; falha alto se o atributo não existir. */
function applyLoaderAttribute(html, effectiveMode) {
  if (!LOADER_ATTRIBUTE_REGEX.test(html)) {
    throw new Error('index.html: data-kcm-loader attribute not found on <html>');
  }
  return html.replace(LOADER_ATTRIBUTE_REGEX, `$1$2${effectiveMode}$2`);
}

function updateBootLoaderMode({
  jsonPath = UI_BEHAVIOR_JSON_PATH,
  seasonsPath = LOADING_SEASONS_JSON_PATH,
  htmlPath = INDEX_HTML_PATH,
  env = process.env,
  now = new Date(),
} = {}) {
  for (const file of [jsonPath, seasonsPath, htmlPath]) {
    if (!fs.existsSync(file)) {
      throw new Error(`${path.basename(file)} not found at ${file}`);
    }
  }
  const config = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const seasons = JSON.parse(fs.readFileSync(seasonsPath, 'utf8')).seasons;
  const mode = resolveConfiguredMode(config.loading?.mode, env);
  const effectiveMode = resolveEffectiveMode(mode, seasons, now);

  const html = fs.readFileSync(htmlPath, 'utf8');
  const updated = applyLoaderAttribute(html, effectiveMode);
  if (updated === html) {
    return false;
  }
  fs.writeFileSync(htmlPath, updated, 'utf8');
  console.log(`index.html data-kcm-loader set to "${effectiveMode}" for build`);
  return true;
}

module.exports = {
  LOADING_MODES,
  applyLoaderAttribute,
  resolveActiveSeasonId,
  resolveConfiguredMode,
  resolveEffectiveMode,
  updateBootLoaderMode,
};
