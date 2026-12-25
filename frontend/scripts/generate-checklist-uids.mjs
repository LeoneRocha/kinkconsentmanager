#!/usr/bin/env node
/**
 * Manutenção dos catálogos do checklist (CD-10/CD-11): um arquivo por versão (`checklist-v1.json` = Mínima e
 * `checklist-v1-complete.json` = Completa).
 *
 * Gera os UIDs (`group_<guid>`, `question_<guid>`, `option_<guid>`) apenas onde faltam,
 * preserva os existentes (UIDs são congelados), normaliza os enumeradores para números (catálogo `3.0`) e propaga o catálogo para as
 * cópias do frontend e do backend de cada arquivo, além do golden `id -> uid` (união dos dois arquivos).
 * Um `id` comum à Mínima e à Completa herda o UID da Mínima (a Completa só gera UIDs para o que é novo).
 *
 * Uso (a partir de `frontend/`):
 *   npm run catalog:uids                               gera/atualiza os arquivos
 *   node scripts/generate-checklist-uids.mjs           equivalente direto ao comando acima
 *   node scripts/generate-checklist-uids.mjs --check   só valida (sem gravar); sai com 1 se divergir
 *
 * O modo `--check` confere UIDs faltantes ou inválidos, duplicidades, contagens esperadas, as perguntas
 * elegíveis ao perfil, os enumeradores numéricos (`id === value` nas escalas), a igualdade entre as cópias do
 * frontend e do backend e o golden `id -> uid`. Confere ainda que tudo o que é comum à Mínima e à Completa
 * (UID, id, tipo, opções e demais campos estruturais) é idêntico nos dois arquivos; só o `order` do grupo pode divergir.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import {
  ICON_NAMES,
  ORDER_GROUP_MAP,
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
/** Diretório dos catálogos no frontend. */
const FRONTEND_SCHEMA_DIR = resolve(FRONTEND_ROOT, 'src/assets/schemas');
/** Diretório das cópias embutidas dos catálogos no backend. */
const BACKEND_SCHEMA_DIR = resolve(
  FRONTEND_ROOT,
  '../backend/Core/KinkConsentManager.Core/Infrastructure/Schemas',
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
/** Origem atribuída a grupos e perguntas do catálogo base (`ChecklistItemOrigin.Base`). */
const ORIGIN_BASE = ORIGIN_MAP.base;
/**
 * Perguntas originais (as 6 aprovadas) elegíveis às respostas padrão do perfil. Incluem múltipla escolha e ficam como
 * exceção registrada da regra de elegibilidade.
 */
const LEGACY_PROFILE_ELIGIBLE_IDS = new Set([
  'item_safeword_system',
  'item_aftercare_preferences',
  'item_medical_allergies',
  'item_psychological_triggers',
  'item_bondage_materials',
  'item_impact_tools',
]);
/** Perguntas novas elegíveis ao perfil na Completa: só escolha única ou texto, com a exceção de `MULTIPLE_CHOICE_ELIGIBLE_IDS`. */
const COMPLETE_ONLY_PROFILE_ELIGIBLE_IDS = new Set([
  'item_safer_sex_barriers',
  'item_bondage_duration',
  'item_photos_videos',
  'item_visible_marks',
  'item_real_names',
  'item_attraction_older_partners',
  'item_attraction_amputees',
  'item_fantasy_creatures',
  'item_fantasy_transformation',
  'item_fantasy_futanari',
  'item_fantasy_vore',
]);
/** Tipos (`ChecklistQuestionType`) permitidos às perguntas novas elegíveis ao perfil. */
const NEW_ELIGIBLE_ALLOWED_TYPES = new Set([
  QUESTION_TYPE_MAP.single_choice,
  QUESTION_TYPE_MAP.restricted_text,
]);
/** Perguntas novas de múltipla escolha que continuam elegíveis ao perfil (era escolha única até `2026-12-24`). */
const MULTIPLE_CHOICE_ELIGIBLE_IDS = new Set(['item_safer_sex_barriers']);
/** Elegíveis por edição: 6 na Mínima, 17 na Completa. */
const PROFILE_ELIGIBLE_BY_CATALOG = {
  minimal: LEGACY_PROFILE_ELIGIBLE_IDS,
  complete: new Set([...LEGACY_PROFILE_ELIGIBLE_IDS, ...COMPLETE_ONLY_PROFILE_ELIGIBLE_IDS]),
};
/** Elegíveis do catálogo corrente, definidos por catálogo antes de enriquecer e validar. */
let profileEligibleIds = PROFILE_ELIGIBLE_BY_CATALOG.minimal;
/**
 * Catálogos tratados, na ordem de herança de UIDs (a Mínima primeiro). `versionType` (`ChecklistVersionType`) vale para o
 * arquivo inteiro, nunca por pergunta. `expected` são as quantidades esperadas de grupos, perguntas e opções do arquivo.
 */
const CATALOGS = [
  {
    name: 'minimal',
    file: 'checklist-v1.json',
    versionType: 0,
    expected: { groups: 9, questions: 51, options: 31 },
  },
  {
    name: 'complete',
    file: 'checklist-v1-complete.json',
    versionType: 1,
    expected: { groups: 14, questions: 186, options: 91 },
  },
].map((entry) => ({
  ...entry,
  frontendPath: resolve(FRONTEND_SCHEMA_DIR, entry.file),
  backendPath: resolve(BACKEND_SCHEMA_DIR, entry.file),
}));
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

/** Contagem corrente dos quantitativos esperados, definida por catálogo antes de validar. */
let expectedCounts = CATALOGS[0].expected;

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

/** Grupo de ordenação esperado pelas perguntas: com alguma escala é `scale_choice`; senão, `multiple_choice`. */
function expectedOrderGroup(items) {
  return items.some((item) => item.type === QUESTION_TYPE_MAP.scale_matrix)
    ? ORDER_GROUP_MAP.scale_choice
    : ORDER_GROUP_MAP.multiple_choice;
}

/** Ícones iniciais de um grupo de escala novo, pelo par de papéis. */
const DEFAULT_SCALE_ICONS = {
  [ROLE_PAIR_MAP.general]: { primary: 'self' },
  [ROLE_PAIR_MAP.giving_receiving]: { primary: 'give', secondary: 'receive' },
  [ROLE_PAIR_MAP.dominant_submissive]: { primary: 'dominant', secondary: 'submissive' },
  [ROLE_PAIR_MAP.self_partner]: { primary: 'self', secondary: 'partner' },
};

/** Ícones do grupo: os declarados (`null` é "sem ícone") ou, se faltar o campo, os iniciais do tipo do grupo. */
function groupIcons(icons, orderGroup, rolePairId) {
  if (icons !== undefined) return icons;
  return orderGroup === ORDER_GROUP_MAP.scale_choice ? DEFAULT_SCALE_ICONS[rolePairId] : null;
}

/** Acusa ícones inválidos: chave ou nome desconhecido, objeto vazio, papel sem ícone ou ícone sem papel e `null` em pergunta. */
function validateGroupIcons(group) {
  for (const node of [group, ...group.items]) {
    const entries = Object.entries(node.icons ?? {});
    if (node.icons && entries.length === 0) problems.push(`${node.id}: icons must not be empty`);
    for (const [key, name] of entries) {
      if (key !== 'primary' && key !== 'secondary')
        problems.push(`${node.id}: unknown icons key "${key}"`);
      if (!ICON_NAMES.includes(name)) problems.push(`${node.id}: unknown icon "${name}"`);
    }
  }
  for (const item of group.items) {
    const hasTwoRoles =
      item.type === QUESTION_TYPE_MAP.scale_matrix && (item.dualRole ?? group.defaultDualRole);
    if (item.icons && !item.icons.primary && !hasTwoRoles)
      problems.push(`${item.id}: questions without two roles must declare icons.primary`);
    if (item.icons?.secondary && !hasTwoRoles)
      problems.push(`${item.id}: icons.secondary requires a question with two roles`);
    if (item.icons === null) problems.push(`${item.id}: omit icons instead of using null`);
  }
  const { primary, secondary } = group.icons ?? {};
  if (group.orderGroup !== ORDER_GROUP_MAP.scale_choice) return;
  if (!primary || (group.defaultDualRole && !secondary))
    problems.push(`${group.id}: scale groups must declare the icon of each role`);
}

/** Retorna uma cópia do catálogo com UIDs (`versionType` é gravado só na raiz), `languageStringKey`, ordem, origem e elegibilidade ao perfil. */
function enrichCatalog(source, versionType) {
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
        profileEligible: profileEligibleIds.has(item.id),
        ...(options ? { options } : {}),
      };
    });
    const {
      groupUid: _g,
      languageStringKey: _l,
      origin: _orig,
      items: _items,
      id,
      order,
      orderGroup = expectedOrderGroup(items),
      icons,
      ...groupRest
    } = group;
    return {
      groupUid,
      id,
      order,
      orderGroup,
      icons: groupIcons(icons, orderGroup, group.rolePairId),
      ...groupRest,
      languageStringKey: group.id,
      origin: ORIGIN_BASE,
      items,
    };
  });

  return {
    schemaVersion: TARGET_VERSION,
    supersedes: SUPERSEDED_VERSIONS,
    versionType,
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

/** Valida duplicidades, vínculos entre pai e filho, contagens e elegibilidade; retorna as contagens e o total de UIDs. */
function validateCatalog(catalog) {
  const seen = new Set();
  const counts = { groups: 0, questions: 0, options: 0 };
  const track = (uid, label) => {
    if (seen.has(uid)) problems.push(`Duplicated UID ${uid} at ${label}`);
    seen.add(uid);
  };
  for (const group of catalog.groups) {
    counts.groups++;
    validateGroupIcons(group);
    if (group.orderGroup !== expectedOrderGroup(group.items))
      problems.push(`${group.id}: orderGroup ${group.orderGroup} does not match its questions`);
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
  for (const key of Object.keys(expectedCounts)) {
    if (counts[key] !== expectedCounts[key]) {
      problems.push(`Unexpected ${key} count: ${counts[key]} (expected ${expectedCounts[key]})`);
    }
  }
  const groupOrders = catalog.groups.map((g) => g.order);
  if (new Set(groupOrders).size !== groupOrders.length) {
    problems.push('Group order values must be unique inside a catalog');
  }
  const eligibleItems = catalog.groups.flatMap((g) => g.items).filter((i) => i.profileEligible);
  const eligible = eligibleItems.map((i) => i.id);
  if (
    eligible.length !== profileEligibleIds.size ||
    !eligible.every((id) => profileEligibleIds.has(id))
  ) {
    problems.push(
      `profileEligible questions differ from the approved set (${profileEligibleIds.size}): ${eligible.join(',')}`,
    );
  }
  for (const item of eligibleItems) {
    const isException =
      LEGACY_PROFILE_ELIGIBLE_IDS.has(item.id) || MULTIPLE_CHOICE_ELIGIBLE_IDS.has(item.id);
    if (!isException && !NEW_ELIGIBLE_ALLOWED_TYPES.has(item.type)) {
      problems.push(`${item.id}: only single choice or text questions can be profileEligible`);
    }
  }
  return { counts, total: seen.size };
}

/** Serializa o objeto como JSON formatado conforme a configuração do Prettier do projeto. */
async function format(object, filePath) {
  const options = (await prettier.resolveConfig(filePath)) ?? {};
  return prettier.format(JSON.stringify(object), { ...options, filepath: filePath });
}

/** Copia, nos nós sem UID, o UID do mesmo `id` na Mínima (a Completa só gera UIDs para o que é novo). */
function inheritUids(source, base) {
  const known = {};
  for (const group of base.groups) {
    known[group.id] = group.groupUid;
    for (const item of group.items) {
      known[item.id] = item.questionUid;
      for (const option of item.options ?? []) known[option.id] = option.optionUid;
    }
  }
  const heir = structuredClone(source);
  for (const group of heir.groups) {
    group.groupUid ??= known[group.id];
    for (const item of group.items) {
      item.questionUid ??= known[item.id];
      for (const option of item.options ?? []) option.optionUid ??= known[option.id];
    }
  }
  return heir;
}

/** Remove os campos de um nó que podem divergir entre as versões (`order` do grupo) ou que são comparados à parte. */
function structuralView(node, omit) {
  const copy = { ...node };
  for (const key of omit) delete copy[key];
  return JSON.stringify(copy);
}

/**
 * Tudo o que é comum à Mínima e à Completa deve ser idêntico nos dois arquivos: UID, id, tipo, opções e demais campos
 * estruturais (inclusive o `order` das perguntas e das opções). Só o `order` do grupo pode divergir (decisão do PO, Q6).
 */
function validateCommon(base, other) {
  const rootOf = (c) => structuralView(c, ['schemaVersion', 'supersedes', 'versionType', 'groups']);
  if (rootOf(base) !== rootOf(other))
    problems.push('Root fields differ between minimal and complete');
  if (JSON.stringify(base.supersedes) !== JSON.stringify(other.supersedes))
    problems.push('supersedes differs between minimal and complete');
  if (base.schemaVersion !== other.schemaVersion)
    problems.push('schemaVersion differs between minimal and complete');
  const groupsById = new Map(other.groups.map((g) => [g.id, g]));
  for (const group of base.groups) {
    const twin = groupsById.get(group.id);
    if (!twin) {
      problems.push(`Group ${group.id} is missing in the complete catalog`);
      continue;
    }
    if (structuralView(group, ['items', 'order']) !== structuralView(twin, ['items', 'order']))
      problems.push(`Group ${group.id} differs between minimal and complete`);
    const itemsById = new Map(twin.items.map((i) => [i.id, i]));
    for (const item of group.items) {
      const itemTwin = itemsById.get(item.id);
      if (!itemTwin) problems.push(`Question ${item.id} is missing in the complete catalog`);
      else if (JSON.stringify(item) !== JSON.stringify(itemTwin))
        problems.push(`Question ${item.id} differs between minimal and complete`);
    }
  }
}

/** Monta o golden único (união dos catálogos, Mínima primeiro) e acusa `id` com UIDs diferentes entre arquivos. */
function buildMergedGolden(catalogs) {
  const merged = {};
  for (const catalog of catalogs) {
    for (const [id, uid] of Object.entries(buildGolden(catalog))) {
      if (Object.hasOwn(merged, id) && merged[id] !== uid)
        problems.push(`UID of ${id} differs between catalogs`);
      merged[id] ??= uid;
    }
  }
  return merged;
}

/** Verifica um arquivo de catálogo (modo `--check`); devolve o catálogo enriquecido e as contagens. */
async function checkCatalog(entry, source, golden) {
  const label = entry.name;
  expectedCounts = entry.expected;
  profileEligibleIds = PROFILE_ELIGIBLE_BY_CATALOG[entry.name];
  if (source.schemaVersion !== TARGET_VERSION) {
    problems.push(
      `[${label}] schemaVersion is ${source.schemaVersion}, expected ${TARGET_VERSION}`,
    );
  }
  if (source.versionType !== entry.versionType) {
    problems.push(
      `[${label}] root versionType is ${source.versionType}, expected ${entry.versionType}`,
    );
  }
  for (const item of source.groups.flatMap((g) => g.items)) {
    if (Object.hasOwn(item, 'versionType'))
      problems.push(
        `[${label}] ${item.id}: versionType belongs to the catalog root, not to the question`,
      );
  }
  if (!existsSync(entry.backendPath)) {
    problems.push(`[${label}] backend catalog not found: ${entry.backendPath}`);
  } else if (readFileSync(entry.backendPath, 'utf8') !== readFileSync(entry.frontendPath, 'utf8')) {
    problems.push(`[${label}] frontend and backend catalog copies differ`);
  }
  const catalog = enrichCatalog(source, entry.versionType);
  // Idempotência: o catálogo existente deve ser igual ao que o script produziria.
  const formatted = await format(catalog, entry.frontendPath);
  if (problems.length === 0 && formatted !== readFileSync(entry.frontendPath, 'utf8')) {
    problems.push(`[${label}] frontend catalog is not in the canonical generated form`);
  }
  validateEnums(source);
  const result = validateCatalog(catalog);
  if (golden) {
    for (const [id, uid] of Object.entries(buildGolden(catalog))) {
      if (golden[id] !== uid) problems.push(`[${label}] golden diverges at ${id}`);
    }
  }
  return { catalog, ...result };
}

/** Executa a verificação (`--check`) ou a geração, gravando cada catálogo nas duas cópias e o golden. */
async function main() {
  const sources = CATALOGS.map((entry) => readJson(entry.frontendPath));

  if (checkOnly) {
    const golden = existsSync(GOLDEN_FILE) ? readJson(GOLDEN_FILE) : null;
    if (!golden) problems.push(`Golden file not found: ${GOLDEN_FILE}`);
    const results = [];
    for (const [index, entry] of CATALOGS.entries()) {
      results.push(await checkCatalog(entry, sources[index], golden));
    }
    validateCommon(sources[0], sources[1]);
    const merged = buildMergedGolden(results.map((r) => r.catalog));
    if (golden && JSON.stringify(golden) !== JSON.stringify(merged)) {
      problems.push('Golden file diverges from the catalogs');
    }
    if (problems.length > 0) {
      console.error(`catalog:uids --check FAILED\n - ${problems.join('\n - ')}`);
      process.exit(1);
    }
    const summary = results
      .map((r, i) => `${CATALOGS[i].name}: ${r.total} UIDs ${JSON.stringify(r.counts)}`)
      .join('; ');
    console.log(`catalog:uids --check OK (${summary}; golden ${Object.keys(merged).length})`);
    return;
  }

  const golden = existsSync(GOLDEN_FILE) ? readJson(GOLDEN_FILE) : null;
  const catalogs = [];
  const summaries = [];
  for (const [index, entry] of CATALOGS.entries()) {
    const source = index === 0 ? sources[0] : inheritUids(sources[index], catalogs[0]);
    expectedCounts = entry.expected;
    profileEligibleIds = PROFILE_ELIGIBLE_BY_CATALOG[entry.name];
    const catalog = enrichCatalog(source, entry.versionType);
    const { counts, total } = validateCatalog(catalog);
    catalogs.push(catalog);
    summaries.push(`${entry.name}: ${total} UIDs ${JSON.stringify(counts)}`);
  }
  validateCommon(catalogs[0], catalogs[1]);
  const newGolden = buildMergedGolden(catalogs);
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

  mkdirSync(BACKEND_SCHEMA_DIR, { recursive: true });
  for (const [index, entry] of CATALOGS.entries()) {
    const output = await format(catalogs[index], entry.frontendPath);
    writeFileSync(entry.frontendPath, output, 'utf8');
    writeFileSync(entry.backendPath, output, 'utf8');
  }
  mkdirSync(dirname(GOLDEN_FILE), { recursive: true });
  writeFileSync(GOLDEN_FILE, await format(newGolden, GOLDEN_FILE), 'utf8');
  console.log(`catalog:uids OK (${summaries.join('; ')}; golden ${Object.keys(newGolden).length})`);
}

await main();
