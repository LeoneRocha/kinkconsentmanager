#!/usr/bin/env node
/**
 * Manutenção do catálogo do checklist (CD-10/CD-11).
 *
 * Gera os UIDs (`group_<guid>`, `question_<guid>`, `option_<guid>`) apenas onde faltam,
 * preserva os existentes (UIDs são congelados), normaliza os enumeradores para números (catálogo `3.0`) e propaga o catálogo para as
 * cópias do frontend e do backend, além do golden `id -> uid`.
 *
 * Uso (a partir de `frontend/`):
 *   npm run catalog:uids                               gera/atualiza os arquivos
 *   node scripts/generate-checklist-uids.mjs           equivalente direto ao comando acima
 *   node scripts/generate-checklist-uids.mjs --check   só valida (sem gravar); sai com 1 se divergir
 *
 * O modo `--check` confere UIDs faltantes ou inválidos, duplicidades, contagens esperadas, as perguntas
 * elegíveis ao perfil, os enumeradores numéricos (`id === value` nas escalas), a igualdade entre as cópias do
 * frontend e do backend e o golden `id -> uid`.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import {
  ORIGIN_MAP,
  PARTICIPANT_ROLE_MAP,
  QUESTION_TYPE_MAP,
  ROLE_PAIR_MAP,
  SCALE_LEVEL_MAP,
  toWireNumber,
} from './checklist-enum-maps.mjs';

/** Diretório deste script, base para resolver os demais caminhos. */
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
/** Raiz do projeto frontend. */
const FRONTEND_ROOT = resolve(SCRIPT_DIR, '..');
/** Catálogo do checklist no frontend (fonte e destino da geração). */
const FRONTEND_SCHEMA = resolve(FRONTEND_ROOT, 'src/assets/schemas/checklist-v1.json');
/** Cópia do catálogo no backend, mantida idêntica à do frontend. */
const BACKEND_SCHEMA = resolve(
  FRONTEND_ROOT,
  '../backend/Core/KinkConsentManager.Core/Infrastructure/Schemas/checklist-v1.json',
);
/** Arquivo golden `id -> uid` que congela os UIDs já publicados. */
const GOLDEN_FILE = resolve(
  FRONTEND_ROOT,
  'src/app/core/models/__tests__/checklist-uid-golden.json',
);

/** Versão do schema produzida pelo script. */
const TARGET_VERSION = '3.1';
/** Versões do schema substituídas pela versão atual. */
const SUPERSEDED_VERSIONS = ['1.0.0', '1.1.0', '2.0', '3.0'];
/** `versionType` (`ChecklistVersionType`) do catálogo `checklist-v1.json`: Mínima (0). Vale para o arquivo inteiro, nunca por pergunta. */
const CATALOG_VERSION_TYPE = 0;
/** Origem atribuída a grupos e perguntas do catálogo base (`ChecklistItemOrigin.Base`). */
const ORIGIN_BASE = ORIGIN_MAP.base;
/** Perguntas aprovadas como elegíveis às respostas padrão do perfil. */
const PROFILE_ELIGIBLE_IDS = new Set([
  'item_safeword_system',
  'item_aftercare_preferences',
  'item_medical_allergies',
  'item_psychological_triggers',
  'item_bondage_materials',
  'item_impact_tools',
]);
/** Quantidades esperadas de grupos, perguntas e opções do catálogo. */
const EXPECTED_COUNTS = { groups: 9, questions: 51, options: 31 };
/** Formato válido (GUID v4 com prefixo) de cada tipo de UID. */
const UID_REGEX = {
  group: /^group_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  question: /^question_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  option: /^option_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
};

/** Indica o modo `--check`: apenas valida, sem gravar arquivos. */
const checkOnly = process.argv.includes('--check');
/** Problemas acumulados durante a geração ou validação. */
const problems = [];

/** Lê e interpreta um arquivo JSON em UTF-8. */
function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Gera um novo UID com o prefixo informado. */
function newUid(prefix) {
  return `${prefix}_${randomUUID().toLowerCase()}`;
}

/** Preserva o UID existente (validando o formato) ou cria um novo; no modo `--check`, apenas registra o problema. */
function keepOrCreateUid(current, kind, label) {
  if (typeof current === 'string' && current.length > 0) {
    if (!UID_REGEX[kind].test(current)) {
      problems.push(`Invalid ${kind} UID at ${label}: ${current}`);
    }
    return current;
  }
  if (checkOnly) {
    problems.push(`Missing ${kind} UID at ${label}`);
    return current;
  }
  return newUid(kind);
}

/** Converte uma lista de papéis de participante em números (idempotente). */
function normalizeRoles(roles, label) {
  if (roles === undefined) return undefined;
  return roles.map((role, index) =>
    toWireNumber(PARTICIPANT_ROLE_MAP, role, `${label}.participantRoles[${index}]`),
  );
}

/**
 * Normaliza, de forma idempotente, os enumeradores do catálogo para números: `type`, `origin`, `rolePairId`,
 * `participantRoles` (raiz, grupo e item) e `scales[].id`/`value`. Valor fora do mapa interrompe com erro.
 * Retorna uma cópia; a entrada não é alterada.
 */
function normalizeEnums(source) {
  const catalog = structuredClone(source);
  if (catalog.participantRoles !== undefined) {
    catalog.participantRoles = normalizeRoles(catalog.participantRoles, 'root');
  }
  for (const scale of catalog.scales ?? []) {
    scale.id = toWireNumber(SCALE_LEVEL_MAP, scale.id, `scales.${scale.id}.id`);
    scale.value = toWireNumber(SCALE_LEVEL_MAP, scale.value, `scales.${scale.id}.value`);
  }
  for (const group of catalog.groups ?? []) {
    normalizeNode(group, group.id);
    for (const item of group.items ?? []) {
      normalizeNode(item, item.id);
      if (item.type !== undefined) {
        item.type = toWireNumber(QUESTION_TYPE_MAP, item.type, `${item.id}.type`);
      }
    }
  }
  return catalog;
}

/** Normaliza `origin`, `rolePairId` e `participantRoles` de um grupo ou item, quando presentes. */
function normalizeNode(node, label) {
  if (node.origin !== undefined)
    node.origin = toWireNumber(ORIGIN_MAP, node.origin, `${label}.origin`);
  if (node.rolePairId !== undefined) {
    node.rolePairId = toWireNumber(ROLE_PAIR_MAP, node.rolePairId, `${label}.rolePairId`);
  }
  if (node.participantRoles !== undefined) {
    node.participantRoles = normalizeRoles(node.participantRoles, label);
  }
}

/** Confere que todos os enumeradores já estão numéricos e que `id === value` nas escalas (modo `--check`). */
function validateEnums(catalog) {
  const isInt = (v) => Number.isInteger(v);
  const roleOk = (roles) => roles === undefined || roles.every(isInt);
  if (!roleOk(catalog.participantRoles)) problems.push('Root participantRoles must be numeric');
  for (const scale of catalog.scales ?? []) {
    if (!isInt(scale.id) || !isInt(scale.value)) problems.push(`Scale ${scale.id} must be numeric`);
    else if (scale.id !== scale.value)
      problems.push(`Scale id/value differ: ${scale.id}/${scale.value}`);
  }
  for (const group of catalog.groups) {
    const nodes = [group, ...group.items];
    for (const node of nodes) {
      if (node.origin !== undefined && !isInt(node.origin))
        problems.push(`${node.id}: origin must be numeric`);
      if (node.rolePairId !== undefined && !isInt(node.rolePairId))
        problems.push(`${node.id}: rolePairId must be numeric`);
      if (!roleOk(node.participantRoles))
        problems.push(`${node.id}: participantRoles must be numeric`);
    }
    for (const item of group.items) {
      if (!isInt(item.type)) problems.push(`${item.id}: type must be numeric`);
    }
  }
}

/** Retorna uma cópia do catálogo com UIDs, `languageStringKey`, ordem, origem e elegibilidade ao perfil. */
function enrichCatalog(source) {
  const catalog = normalizeEnums(source);
  const rest = { ...catalog };
  delete rest.schemaVersion;
  delete rest.supersedes;
  delete rest.versionType;
  delete rest.groups;

  const groups = catalog.groups.map((group) => {
    const groupUid = keepOrCreateUid(group.groupUid, 'group', group.id);
    const items = group.items.map((item, itemIndex) => {
      const questionUid = keepOrCreateUid(item.questionUid, 'question', item.id);
      const options = item.options?.map((option) => {
        const optionUid = keepOrCreateUid(option.optionUid, 'option', `${item.id}/${option.id}`);
        const { optionUid: _o, questionUid: _q, languageStringKey: _l, ...optionRest } = option;
        return {
          optionUid,
          questionUid,
          ...optionRest,
          languageStringKey: option.id,
        };
      });
      const {
        questionUid: _q,
        groupUid: _g,
        languageStringKey: _l,
        order: _ord,
        origin: _orig,
        profileEligible: _p,
        versionType: _vt, // o campo é do catálogo, nunca da pergunta
        options: _opts,
        ...itemRest
      } = item;
      return {
        questionUid,
        groupUid,
        ...itemRest,
        languageStringKey: item.id,
        order: itemIndex + 1,
        origin: ORIGIN_BASE,
        profileEligible: PROFILE_ELIGIBLE_IDS.has(item.id),
        ...(options ? { options } : {}),
      };
    });
    const {
      groupUid: _g,
      languageStringKey: _l,
      origin: _orig,
      items: _items,
      ...groupRest
    } = group;
    return {
      groupUid,
      ...groupRest,
      languageStringKey: group.id,
      origin: ORIGIN_BASE,
      items,
    };
  });

  return {
    schemaVersion: TARGET_VERSION,
    supersedes: SUPERSEDED_VERSIONS,
    versionType: CATALOG_VERSION_TYPE,
    ...Object.fromEntries(Object.entries(rest)),
    groups,
  };
}

/** Monta o mapa `id -> uid` de grupos, perguntas e opções. */
function buildGolden(catalog) {
  const golden = {};
  for (const group of catalog.groups) {
    golden[group.id] = group.groupUid;
    for (const item of group.items) {
      golden[item.id] = item.questionUid;
      for (const option of item.options ?? []) {
        golden[option.id] = option.optionUid;
      }
    }
  }
  return golden;
}

/** Valida duplicidades, vínculos entre pai e filho, contagens, elegibilidade e o golden; retorna as contagens e o total de UIDs. */
function validateCatalog(catalog, golden) {
  const seen = new Set();
  const counts = { groups: 0, questions: 0, options: 0 };
  const track = (uid, label) => {
    if (seen.has(uid)) problems.push(`Duplicated UID ${uid} at ${label}`);
    seen.add(uid);
  };
  for (const group of catalog.groups) {
    counts.groups++;
    track(group.groupUid, group.id);
    for (const item of group.items) {
      counts.questions++;
      track(item.questionUid, item.id);
      if (item.groupUid !== group.groupUid) problems.push(`Parent groupUid mismatch at ${item.id}`);
      for (const option of item.options ?? []) {
        counts.options++;
        track(option.optionUid, `${item.id}/${option.id}`);
        if (option.questionUid !== item.questionUid)
          problems.push(`Parent questionUid mismatch at ${option.id}`);
      }
    }
  }
  for (const key of Object.keys(EXPECTED_COUNTS)) {
    if (counts[key] !== EXPECTED_COUNTS[key]) {
      problems.push(`Unexpected ${key} count: ${counts[key]} (expected ${EXPECTED_COUNTS[key]})`);
    }
  }
  const eligible = catalog.groups
    .flatMap((g) => g.items)
    .filter((i) => i.profileEligible)
    .map((i) => i.id);
  if (
    eligible.length !== PROFILE_ELIGIBLE_IDS.size ||
    !eligible.every((id) => PROFILE_ELIGIBLE_IDS.has(id))
  ) {
    problems.push(`profileEligible questions differ from the approved six: ${eligible.join(',')}`);
  }
  if (golden) {
    const expected = JSON.stringify(buildGolden(catalog));
    if (JSON.stringify(golden) !== expected) problems.push('Golden file diverges from the catalog');
  }
  return { counts, total: seen.size };
}

/** Serializa o objeto como JSON formatado conforme a configuração do Prettier do projeto. */
async function format(object, filePath) {
  const options = (await prettier.resolveConfig(filePath)) ?? {};
  return prettier.format(JSON.stringify(object), { ...options, filepath: filePath });
}

/** Executa a verificação (`--check`) ou a geração, gravando o catálogo nas duas cópias e o golden. */
async function main() {
  const source = readJson(FRONTEND_SCHEMA);
  const catalog = enrichCatalog(source);
  const golden = existsSync(GOLDEN_FILE) ? readJson(GOLDEN_FILE) : null;

  if (checkOnly) {
    if (!golden) problems.push(`Golden file not found: ${GOLDEN_FILE}`);
    if (source.schemaVersion !== TARGET_VERSION) {
      problems.push(
        `Frontend catalog schemaVersion is ${source.schemaVersion}, expected ${TARGET_VERSION}`,
      );
    }
    if (source.versionType !== CATALOG_VERSION_TYPE) {
      problems.push(
        `Catalog root versionType is ${source.versionType}, expected ${CATALOG_VERSION_TYPE}`,
      );
    }
    for (const item of source.groups.flatMap((g) => g.items)) {
      if (Object.hasOwn(item, 'versionType'))
        problems.push(`${item.id}: versionType belongs to the catalog root, not to the question`);
    }
    if (!existsSync(BACKEND_SCHEMA)) {
      problems.push(`Backend catalog not found: ${BACKEND_SCHEMA}`);
    } else if (readFileSync(BACKEND_SCHEMA, 'utf8') !== readFileSync(FRONTEND_SCHEMA, 'utf8')) {
      problems.push('Frontend and backend catalog copies differ');
    }
    // Idempotência: o catálogo existente deve ser igual ao que o script produziria.
    const formatted = await format(catalog, FRONTEND_SCHEMA);
    if (problems.length === 0 && formatted !== readFileSync(FRONTEND_SCHEMA, 'utf8')) {
      problems.push('Frontend catalog is not in the canonical generated form');
    }
    validateEnums(source);
    const { counts, total } = validateCatalog(catalog, golden);
    if (problems.length > 0) {
      console.error(`catalog:uids --check FAILED\n - ${problems.join('\n - ')}`);
      process.exit(1);
    }
    console.log(`catalog:uids --check OK (${total} UIDs: ${JSON.stringify(counts)})`);
    return;
  }

  const newGolden = buildGolden(catalog);
  const { counts, total } = validateCatalog(catalog, null);
  if (problems.length > 0) {
    console.error(`catalog:uids FAILED\n - ${problems.join('\n - ')}`);
    process.exit(1);
  }
  if (golden) {
    // Congelamento: um UID já registrado no golden nunca pode mudar nem sumir.
    for (const [id, uid] of Object.entries(golden)) {
      if (newGolden[id] !== uid) {
        console.error(`Frozen UID changed or removed: ${id}`);
        process.exit(1);
      }
    }
  }

  const output = await format(catalog, FRONTEND_SCHEMA);
  writeFileSync(FRONTEND_SCHEMA, output, 'utf8');
  writeFileSync(BACKEND_SCHEMA, output, 'utf8');
  mkdirSync(dirname(GOLDEN_FILE), { recursive: true });
  writeFileSync(GOLDEN_FILE, await format(newGolden, GOLDEN_FILE), 'utf8');
  console.log(`catalog:uids OK (${total} UIDs: ${JSON.stringify(counts)})`);
}

await main();
