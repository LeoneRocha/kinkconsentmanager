/**
 * Injeta configurações de comportamento de UI em `src/app/core/config/ui-behavior.json` em tempo
 * de build quando definidas por variáveis de ambiente de CI/CD ou locais.
 * Hoje cobre `workerLoading` (`WORKER_LOADING_DELAY_MS` / `APP_WORKER_LOADING_DELAY_MS`,
 * `WORKER_LOADING_START_DELAY_MS`, `WORKER_LOADING_COMPLETION_DELAY_MS`), `apiWarmup`
 * (`KCM_API_WARMUP_ENABLED` = `true`/`false` e `KCM_API_WARMUP_INTERVAL_MS` > 0) e
 * `contactForm.images.enabled` (`KCM_CONTACT_IMAGES_ENABLED` = `true`/`false`).
 * Valor inválido é ignorado (vale o JSON).
 * Falha alto (exceção) se o arquivo ou o bloco alvo não existir.
 * Para novas chaves, basta acrescentar uma entrada em `UI_BEHAVIOR_OVERRIDES`.
 */
const fs = require('fs');
const path = require('path');

const UI_BEHAVIOR_JSON_PATH = path.resolve(__dirname, '../src/app/core/config/ui-behavior.json');

/**
 * Mapa: caminho no JSON (bloco + campo) -> variáveis de ambiente (primeira válida vence).
 * `parse` converte o texto da variável e devolve `null` quando inválido (padrão: ms >= 0).
 */
const UI_BEHAVIOR_OVERRIDES = [
  {
    block: 'workerLoading',
    field: 'totalDelayMs',
    envVars: ['WORKER_LOADING_DELAY_MS', 'APP_WORKER_LOADING_DELAY_MS'],
  },
  { block: 'workerLoading', field: 'startDelayMs', envVars: ['WORKER_LOADING_START_DELAY_MS'] },
  {
    block: 'workerLoading',
    field: 'completionDelayMs',
    envVars: ['WORKER_LOADING_COMPLETION_DELAY_MS'],
  },
  {
    block: 'apiWarmup',
    field: 'enabled',
    envVars: ['KCM_API_WARMUP_ENABLED'],
    parse: parseBooleanFlag,
  },
  {
    block: 'apiWarmup',
    field: 'intervalMs',
    envVars: ['KCM_API_WARMUP_INTERVAL_MS'],
    parse: parsePositiveMs,
  },
  {
    block: 'contactForm.images',
    field: 'enabled',
    envVars: ['KCM_CONTACT_IMAGES_ENABLED'],
    parse: parseBooleanFlag,
  },
];

function parseNonNegativeMs(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return null;
  }
  const trimmed = String(rawValue).trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function parsePositiveMs(rawValue) {
  const parsed = parseNonNegativeMs(rawValue);
  return parsed !== null && parsed > 0 ? parsed : null;
}

/** Aceita `true`/`false` (sem diferenciar maiúsculas) e `1`/`0`; qualquer outro valor é inválido. */
function parseBooleanFlag(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return null;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }
  return null;
}

function resolveOverrideValue(envVars, env, parse = parseNonNegativeMs) {
  for (const name of envVars) {
    const parsed = parse(env[name]);
    if (parsed !== null) {
      return parsed;
    }
  }
  return null;
}

/** Edições que o painel pode oferecer: Mínima (0), Completa (1) e Simplificada (4). Custom (2 e 3) não entram. */
const OFFERABLE_CHECKLIST_VERSIONS = [0, 1, 4];

/** Falha o build quando `checklistVersions.offered` está vazio, repetido ou traz uma edição não oferecível. */
function assertOfferedChecklistVersions(config) {
  const offered = config?.checklistVersions?.offered;
  const valid =
    Array.isArray(offered) &&
    offered.length > 0 &&
    new Set(offered).size === offered.length &&
    offered.every((version) => OFFERABLE_CHECKLIST_VERSIONS.includes(version));
  if (!valid) {
    throw new Error(
      `ui-behavior.json: "checklistVersions.offered" accepts only unique values from [${OFFERABLE_CHECKLIST_VERSIONS.join(', ')}]`,
    );
  }
}

function validateUiBehaviorConfig(jsonPath = UI_BEHAVIOR_JSON_PATH) {
  assertOfferedChecklistVersions(JSON.parse(fs.readFileSync(jsonPath, 'utf8')));
}

/** Aplica os overrides sobre o objeto de config e informa se algo mudou. */
function resolveTargetObject(config, blockPath) {
  const segments = blockPath.split('.');
  let current = config;
  for (const segment of segments) {
    if (current === null || typeof current !== 'object' || Array.isArray(current)) {
      return null;
    }
    current = current[segment];
  }
  return current !== null && typeof current === 'object' && !Array.isArray(current)
    ? current
    : null;
}

function applyUiBehaviorOverrides(config, env = process.env) {
  let changed = false;
  for (const { block, field, envVars, parse } of UI_BEHAVIOR_OVERRIDES) {
    const value = resolveOverrideValue(envVars, env, parse);
    if (value === null) {
      continue;
    }
    const target = resolveTargetObject(config, block);
    if (target === null || typeof target[field] !== typeof value) {
      throw new Error(`ui-behavior.json: block/field "${block}.${field}" not found`);
    }
    target[field] = value;
    changed = true;
  }
  return { config, updated: changed };
}

function updateUiBehaviorConfig(jsonPath = UI_BEHAVIOR_JSON_PATH, env = process.env) {
  const hasAnyOverride = UI_BEHAVIOR_OVERRIDES.some(
    ({ envVars, parse }) => resolveOverrideValue(envVars, env, parse) !== null,
  );
  if (!hasAnyOverride) {
    return false;
  }
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`ui-behavior.json not found at ${jsonPath}`);
  }
  const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const result = applyUiBehaviorOverrides(parsed, env);
  if (!result.updated) {
    return false;
  }
  fs.writeFileSync(jsonPath, `${JSON.stringify(result.config, null, 2)}\n`, 'utf8');
  console.log('ui-behavior.json overrides configured for build');
  return true;
}

module.exports = {
  UI_BEHAVIOR_JSON_PATH,
  UI_BEHAVIOR_OVERRIDES,
  applyUiBehaviorOverrides,
  assertOfferedChecklistVersions,
  parseBooleanFlag,
  parseNonNegativeMs,
  parsePositiveMs,
  updateUiBehaviorConfig,
  validateUiBehaviorConfig,
};
