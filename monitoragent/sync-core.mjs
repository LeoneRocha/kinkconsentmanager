// sync-core.mjs — núcleo genérico do Monitor 3D de agentes.
// Node.js puro, sem dependências.
//
// Responsabilidades comuns a todos os adapters (claude-sync.mjs, gemini-sync.mjs e futuros):
//   - leitura/geração de agents-definitions.json
//   - montagem do contrato de agents-status.json
//   - regra de 1 minuto (done -> idle)
//   - timestamps ISO-8601 no fuso de São Paulo (-03:00)
//   - escrita atômica em UTF-8 sem BOM
//   - guarda de concorrência: prevalece quem teve a atividade real mais recente
//
// Cada adapter registra um provedor de atividade com registerActivityProvider(source, fn)
// e publica seu estado com publishStatus({ source, data, activityMs }).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const STATUS_FILE = path.join(HERE, "agents-status.json");
export const DEFINITIONS_FILE = path.join(HERE, "agents-definitions.json");
export const REPO_ROOT = path.resolve(HERE, "..");
export const DONE_GRACE_MS = 60 * 1000;
export const TOLERANCE_MS = 2000;
export const VALID_STATUSES = ["idle", "working", "waiting", "waiting_user", "done"];

// ---------------------------------------------------------------- leitura

export function readJson(file) {
  try {
    let t = fs.readFileSync(file, "utf8");
    if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
    return JSON.parse(t);
  } catch { return null; }
}

export function readText(file) {
  let t = fs.readFileSync(file, "utf8");
  if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
  return t;
}

export function readJsonl(file, cache = null) {
  let st;
  try { st = fs.statSync(file); } catch { return { rows: [], mtimeMs: 0 }; }
  const cached = cache && cache.get(file);
  if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) return cached;
  let text = "";
  try { text = fs.readFileSync(file, "utf8"); } catch { return { rows: [], mtimeMs: st.mtimeMs }; }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    try { rows.push(JSON.parse(t)); } catch { /* linha incompleta (sendo escrita) */ }
  }
  const entry = { rows, mtimeMs: st.mtimeMs, size: st.size };
  if (cache) cache.set(file, entry);
  return entry;
}

export function statMs(file) {
  try { return fs.statSync(file).mtimeMs; } catch { return 0; }
}

export function tsMs(v) {
  if (!v) return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : 0;
}

// ---------------------------------------------------------------- tempo

const tzFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
});

// ISO-8601 no fuso de São Paulo (ex.: 2026-12-26T15:04:34-03:00)
export function toLocalIso(ms) {
  if (!ms) return null;
  const p = Object.fromEntries(tzFmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const hh = +p.hour % 24;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, hh, +p.minute, +p.second);
  const offMin = Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  const sign = offMin < 0 ? "-" : "+";
  const abs = Math.abs(offMin);
  const off = sign + String(Math.floor(abs / 60)).padStart(2, "0") + ":" + String(abs % 60).padStart(2, "0");
  return p.year + "-" + p.month + "-" + p.day + "T" + String(hh).padStart(2, "0") + ":" + p.minute + ":" + p.second + off;
}

// done (verde) por 60 s após finishedAt; depois idle (cinza)
export function statusAfterFinish(finishedMs, now = Date.now()) {
  if (!finishedMs) return "idle";
  return now - finishedMs < DONE_GRACE_MS ? "done" : "idle";
}

export function applyDoneGrace(agent, now = Date.now()) {
  if (!agent || agent.status !== "done" || !agent.finishedAt) return agent;
  const end = tsMs(agent.finishedAt);
  if (end && now - end >= DONE_GRACE_MS) return { ...agent, status: "idle" };
  return agent;
}

export function applyDoneGraceAll(data, now = Date.now()) {
  if (!data || typeof data !== "object") return data;
  const out = { ...data };
  if (Array.isArray(data.agents)) out.agents = data.agents.map((a) => applyDoneGrace(a, now));
  if (Array.isArray(data.subagents)) out.subagents = data.subagents.map((a) => applyDoneGrace(a, now));
  return out;
}

// ---------------------------------------------------------------- texto seguro

export function clean(text, max = 150) {
  let s = String(text || "");
  s = s.replace(/<[^>]+>/g, " ");
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  s = s.replace(/[*_\x60#>]+/g, "");
  s = s.replace(/\b(bearer|token|senha|password|secret|api[_-]?key|chave de api)\b\s*[:=]?\s*\S+/gi, "$1 [oculto]");
  s = s.replace(/\b[A-Za-z0-9_\-]{32,}\b/g, "[oculto]");
  s = s.replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, "[e-mail]");
  s = s.replace(/[A-Za-z]:\\[^\s"']*sensiveo[^\s"']*/gi, "[arquivo privado]");
  s = s.replace(/\s+/g, " ").trim();
  if (s.length > max) s = s.slice(0, max - 1).trimEnd() + "…";
  return s;
}

export function displayName(id) {
  const special = { qa: "QA", ux: "UX" };
  if (special[id]) return special[id];
  return id.charAt(0).toUpperCase() + id.slice(1);
}


// ---------------------------------------------------------------- modelo, apelido e effort (opcionais)

// Apelidos padrão por família de modelo. Podem ser sobrescritos/estendidos por
// "agentAliases" (objeto opcional) em agents-definitions.json.
export const DEFAULT_MODEL_ALIASES = {
  opus: "Opus",
  sonnet: "Sonnet",
  haiku: "Haiku",
  hydrogen: "Hydrogen",
  neon: "Neon",
  helium: "Helium",
  pro: "Pro",
  flash: "Flash",
};

export const EFFORT_LEVELS = ["low", "medium", "high", "max", "xhigh", "minimal"];

export function loadModelAliases() {
  const defs = readJson(DEFINITIONS_FILE);
  return defs && defs.agentAliases && typeof defs.agentAliases === "object" && !Array.isArray(defs.agentAliases) ? defs.agentAliases : {};
}

function aliasLookup(map, key) {
  if (!map || !key) return "";
  const k = String(key).toLowerCase();
  for (const [mk, mv] of Object.entries(map)) {
    if (String(mk).toLowerCase() === k && typeof mv === "string" && mv.trim()) return mv.trim();
  }
  return "";
}

function titleCase(s) {
  return String(s || "").split(/[\s_-]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

// Apelido curto do modelo:
//   1. explicitAlias, se informado;
//   2. mapa configurável (agentAliases de agents-definitions.json) e depois os padrões;
//   3. apelido limpo extraído do próprio nome do modelo (sem prefixo do fornecedor, versão e effort).
export function resolveModelAlias(model, explicitAlias, aliasMap) {
  const explicit = String(explicitAlias ?? "").trim();
  if (explicit) return clean(explicit, 40);
  const raw = String(model ?? "").trim();
  if (!raw) return "";
  const custom = aliasMap && typeof aliasMap === "object" ? aliasMap : {};
  const lower = raw.toLowerCase();
  const direct = aliasLookup(custom, lower) || aliasLookup(DEFAULT_MODEL_ALIASES, lower);
  if (direct) return direct;
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const t of tokens) {
    const hit = aliasLookup(custom, t);
    if (hit) return hit;
  }
  for (const t of tokens) {
    const hit = aliasLookup(DEFAULT_MODEL_ALIASES, t);
    if (hit) return hit;
  }
  const skip = new Set(["claude", "gemini", "anthropic", "google", "models", "tiered", ...EFFORT_LEVELS]);
  const rest = tokens.filter((t) => !skip.has(t) && !/^\d+$/.test(t));
  if (rest.length) return titleCase(rest.join(" "));
  return clean(raw, 40);
}

// Effort embutido no nome do modelo (ex.: "gemini-4-neon-medium" -> "medium").
export function effortFromModel(model) {
  const tokens = String(model ?? "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = tokens.length - 1; i >= 0; i--) if (EFFORT_LEVELS.includes(tokens[i])) return tokens[i];
  return "";
}

// Campos opcionais model / agentAlias / effort; só devolve os que existem.
export function modelFields(model, explicitAlias, effort, aliasMap) {
  const out = {};
  const m = clean(String(model ?? "").trim(), 80);
  const alias = resolveModelAlias(m, explicitAlias, aliasMap === undefined ? loadModelAliases() : aliasMap);
  const eff = clean(String(effort ?? "").trim().toLowerCase(), 20) || effortFromModel(m);
  if (m) out.model = m;
  if (alias) out.agentAlias = alias;
  if (eff) out.effort = eff;
  return out;
}

// "Agente - Neon (medium)" | "Agente - Neon" | "Agente (medium)" | "Agente"
export function formatAgentHeading(name, agentAlias, model, effort) {
  const base = String(name ?? "").trim() || "Agente";
  const alias = String(agentAlias ?? "").trim() || (String(model ?? "").trim() ? resolveModelAlias(model, "", {}) : "");
  const eff = String(effort ?? "").trim();
  if (alias && eff) return base + " - " + alias + " (" + eff + ")";
  if (alias) return base + " - " + alias;
  if (eff) return base + " (" + eff + ")";
  return base;
}

// ---------------------------------------------------------------- definições

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (kv) out[kv[1].trim()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

// Agentes predefinidos: .claude/agents (padrão atual) ou, se não existir, .agents/agents (Gemini).
export function resolveDefinitionsDir() {
  if (process.env.CLAUDE_AGENTS_DIR) return { dir: process.env.CLAUDE_AGENTS_DIR, label: ".claude/agents" };
  const claude = path.join(REPO_ROOT, ".claude", "agents");
  if (fs.existsSync(claude)) return { dir: claude, label: ".claude/agents" };
  return { dir: path.join(REPO_ROOT, ".agents", "agents"), label: ".agents/agents" };
}

export function buildDefinitions() {
  const { dir, label } = resolveDefinitionsDir();
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".md")).sort(); } catch { files = []; }
  const agents = [];
  for (const f of files) {
    const fm = parseFrontmatter(readText(path.join(dir, f)));
    const id = (fm.name || f.replace(/\.md$/i, "")).trim().toLowerCase();
    const isOrch = id === "orquestrador";
    agents.push({
      id,
      name: displayName(id),
      role: isOrch ? "orchestrator" : "agent",
      description: clean(fm.description || "", 300),
      sourceFile: label + "/" + f,
      parentId: isOrch ? null : "orquestrador",
      model: fm.model ? String(fm.model).trim() : null,
      agentAlias: (fm.agentAlias || fm.agent_alias || fm.alias) ? clean(fm.agentAlias || fm.agent_alias || fm.alias, 40) : (fm.model ? resolveModelAlias(fm.model, "", loadModelAliases()) || null : null),
      effort: fm.effort ? String(fm.effort).trim().toLowerCase() : (fm.model ? effortFromModel(fm.model) || null : null),
    });
  }
  agents.sort((a, b) => (a.role === "orchestrator" ? -1 : b.role === "orchestrator" ? 1 : a.id.localeCompare(b.id)));
  return agents;
}

export function loadDefinitions() {
  const prev = readJson(DEFINITIONS_FILE);
  if (prev && Array.isArray(prev.agents) && prev.agents.length) return prev.agents;
  return buildDefinitions();
}

// ---------------------------------------------------------------- contrato de status

export function idleAgent(def) {
  return {
    agentId: def.id,
    status: "idle",
    mainTask: def.description || "",
    currentStep: "Inativo · ainda não acionado nesta sessão",
    startedAt: null,
    finishedAt: null,
    progress: 0,
  };
}

export function emptyStatus(definitions, source, now = Date.now()) {
  return {
    updatedAt: toLocalIso(now),
    source,
    sessionId: null,
    mission: { title: "Nenhuma sessão encontrada", description: "", startedAt: null, finishedAt: null, progress: 0 },
    agents: definitions.map(idleAgent),
    subagents: [],
  };
}

// Garante todos os agentes predefinidos, na ordem das definições, e status válidos.
export function normalizeStatus(data, definitions, source, now = Date.now()) {
  const src = data && typeof data === "object" ? data : {};
  const byId = new Map();
  for (const a of Array.isArray(src.agents) ? src.agents : []) {
    if (a && a.agentId) byId.set(String(a.agentId), a);
  }
  const agents = definitions.map((d) => {
    const a = byId.get(d.id);
    if (!a) return idleAgent(d);
    byId.delete(d.id);
    return { ...a, status: VALID_STATUSES.includes(a.status) ? a.status : "idle" };
  });
  const extras = [
    ...(Array.isArray(src.subagents) ? src.subagents : []),
    ...byId.values(),
  ].filter((a) => a && typeof a === "object").map((a) => ({ ...a, status: VALID_STATUSES.includes(a.status) ? a.status : "idle" }));
  const mission = src.mission && typeof src.mission === "object" ? src.mission : {};
  return applyDoneGraceAll({
    ...src,
    updatedAt: src.updatedAt || toLocalIso(now),
    source: source || src.source,
    sessionId: src.sessionId ?? null,
    mission: {
      title: mission.title || "",
      description: mission.description || "",
      startedAt: mission.startedAt ?? null,
      finishedAt: mission.finishedAt ?? null,
      progress: Number.isFinite(+mission.progress) ? +mission.progress : 0,
    },
    agents,
    subagents: extras,
  }, now);
}


// Renomeia o campo antigo modelAlias -> agentAlias (fallback silencioso para JSON antigo).
export function migrateAliasField(a) {
  if (!a || typeof a !== "object") return a;
  if (a.modelAlias != null && (a.agentAlias == null || a.agentAlias === "")) a.agentAlias = a.modelAlias;
  delete a.modelAlias;
  return a;
}

// Herança: o status de execução (model / agentAlias / effort) sobrescreve o padrão da definição;
// o que o status não trouxer vem de agents-definitions.json.
export function inheritDefinitionDefaults(data, definitions = loadDefinitions()) {
  if (!data || typeof data !== "object") return data;
  const defs = new Map((definitions || []).map((d) => [String(d.id), d]));
  const aliases = loadModelAliases();
  const has = (v) => v != null && String(v).trim() !== "";
  const apply = (a, def) => {
    if (!a || typeof a !== "object") return a;
    const out = migrateAliasField({ ...a });
    const runModel = has(out.model) ? String(out.model).trim() : "";
    const runAlias = has(out.agentAlias) ? String(out.agentAlias).trim() : "";
    const runEffort = has(out.effort) ? String(out.effort).trim() : "";
    const model = runModel || (def && has(def.model) ? String(def.model).trim() : "");
    let alias = runAlias;
    if (!alias && runModel) alias = resolveModelAlias(runModel, "", aliases);
    if (!alias && !runModel && def) alias = has(def.agentAlias) ? String(def.agentAlias).trim() : (has(def.model) ? resolveModelAlias(def.model, "", aliases) : "");
    let effort = runEffort;
    if (!effort && runModel) effort = effortFromModel(runModel);
    if (!effort && !runModel && def) effort = has(def.effort) ? String(def.effort).trim() : (has(def.model) ? effortFromModel(def.model) : "");
    if (model) out.model = model; else delete out.model;
    if (alias) out.agentAlias = alias; else delete out.agentAlias;
    if (effort) out.effort = effort; else delete out.effort;
    return out;
  };
  const out = { ...data };
  if (Array.isArray(data.agents)) out.agents = data.agents.map((a) => apply(a, a && defs.get(String(a.agentId ?? a.id))));
  if (Array.isArray(data.subagents)) {
    out.subagents = data.subagents.map((a) => {
      if (!a) return a;
      const key = [a.agentType, a.parentId, a.id].map((k) => (k == null ? "" : String(k))).find((k) => defs.has(k));
      return apply(a, key ? defs.get(key) : null);
    });
  }
  return out;
}


// agents-status.json enxuto: só agentes com atividade/mudança, sem repetir a parte fixa
// (name, role, description) nem model/agentAlias/effort iguais ao agents-definitions.json.
// O app.js assume idle + metadados da definição para qualquer agente ausente.
export function compactStatus(data, definitions = loadDefinitions()) {
  if (!data || typeof data !== "object") return data;
  const defs = new Map((definitions || []).map((d) => [String(d.id), d]));
  const aliases = loadModelAliases();
  const norm = (v) => String(v ?? "").trim().toLowerCase();
  const has = (v) => v != null && String(v).trim() !== "";
  const defAlias = (d) => !d ? "" : (has(d.agentAlias) ? d.agentAlias : (has(d.modelAlias) ? d.modelAlias : (has(d.model) ? resolveModelAlias(d.model, "", aliases) : "")));
  const defEffort = (d) => !d ? "" : (has(d.effort) ? d.effort : (has(d.model) ? effortFromModel(d.model) : ""));
  const slim = (a, def) => {
    const out = migrateAliasField({ ...a });
    if (def) {
      for (const k of ["name", "role", "description"]) delete out[k];
      if (has(out.mainTask) && norm(out.mainTask) === norm(def.description)) delete out.mainTask;
      const sameModel = !has(out.model) || norm(out.model) === norm(def.model);
      if (sameModel) {
        delete out.model;
        if (has(out.agentAlias) && norm(out.agentAlias) === norm(defAlias(def))) delete out.agentAlias;
        if (has(out.effort) && norm(out.effort) === norm(defEffort(def))) delete out.effort;
      } else {
        // modelo diferente do padrão: mantém model; apelido/effort só se não forem os derivados do próprio model
        if (has(out.agentAlias) && norm(out.agentAlias) === norm(resolveModelAlias(out.model, "", aliases))) delete out.agentAlias;
        if (has(out.effort) && norm(out.effort) === norm(effortFromModel(out.model))) delete out.effort;
      }
    }
    if (out.progress === 0 && (!out.status || out.status === "idle") && !out.startedAt) delete out.progress;
    if (out.finishedAt === null && !out.startedAt) delete out.finishedAt;
    if (out.startedAt === null) delete out.startedAt;
    return out;
  };
  const active = (a) => {
    if (!a) return false;
    if (a.status && a.status !== "idle") return true;
    if (a.startedAt || a.finishedAt || a.instanceId) return true;
    const step = String(a.currentStep || "");
    return !!step && !/^Inativo · ainda não acionado/.test(step) && step !== "Inativo";
  };
  const out = { ...data };
  if (Array.isArray(data.agents)) {
    out.agents = data.agents.filter((a) => a && (active(a) || !defs.has(String(a.agentId ?? a.id)))).map((a) => slim(a, defs.get(String(a.agentId ?? a.id))));
  }
  if (Array.isArray(data.subagents)) {
    out.subagents = data.subagents.filter(Boolean).map((a) => {
      const key = [a.agentType, a.parentId, a.id].map((k) => (k == null ? "" : String(k))).find((k) => defs.has(k));
      const s = slim(a, key ? defs.get(key) : null);
      return s;
    });
    if (!out.subagents.length) delete out.subagents;
  }
  return out;
}

// ---------------------------------------------------------------- escrita

export function comparable(obj) {
  if (!obj) return "";
  const c = JSON.parse(JSON.stringify(obj));
  delete c.updatedAt;
  return JSON.stringify(c);
}

export function writeAtomic(file, obj) {
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + "\n", { encoding: "utf8" });
  try {
    fs.renameSync(tmp, file);
  } catch {
    fs.copyFileSync(tmp, file);
    try { fs.unlinkSync(tmp); } catch { /* */ }
  }
}

export function syncDefinitions(definitions, now = Date.now(), force = false) {
  const prev = readJson(DEFINITIONS_FILE);
  // agents-definitions.json é gerado uma única vez no início; o sync em segundo plano não o regrava.
  // Para regenerar de propósito: node monitoragent/claude-sync.mjs --definitions
  if (prev && Array.isArray(prev.agents) && prev.agents.length && !force) return false;
  const { label } = resolveDefinitionsDir();
  const next = { updatedAt: toLocalIso(now), sourceDir: label, agents: definitions };
  // preserva o mapa opcional de apelidos configurado pelo usuário
  if (prev && prev.agentAliases && typeof prev.agentAliases === "object") next.agentAliases = prev.agentAliases;
  if (prev && comparable(prev) === comparable(next) && !force) return false;
  writeAtomic(DEFINITIONS_FILE, next);
  return true;
}

// ---------------------------------------------------------------- concorrência

const activityProviders = new Map();

// fn() deve devolver o instante (ms) da atividade real mais recente daquela fonte.
export function registerActivityProvider(source, fn) {
  if (typeof fn === "function") activityProviders.set(source, fn);
}

export function providerActivityMs(source) {
  const fn = activityProviders.get(source);
  if (!fn) return 0;
  try { return fn() || 0; } catch { return 0; }
}

// Instante da atividade real representada pelo agents-status.json atual.
export function currentActivityMs(file = STATUS_FILE) {
  let st;
  try { st = fs.statSync(file); } catch { return { source: null, ms: 0, exists: false }; }
  const doc = readJson(file);
  if (!doc || typeof doc !== "object") return { source: null, ms: 0, exists: true, invalid: true };
  const source = doc.source || "manual";
  const stored = tsMs(doc.activityAt);
  const written = Math.max(st.mtimeMs || 0, tsMs(doc.updatedAt));
  if (source === "claude-code") {
    // o mtime do arquivo escrito pelo claude-sync não é atividade real; usa activityAt ou a sessão
    return { source, ms: stored || providerActivityMs(source), exists: true };
  }
  // gemini / manual / sem source: gravação direta conta pelo mtime e updatedAt
  return { source, ms: Math.max(stored, written), exists: true };
}

// Decide se "source" pode gravar agents-status.json agora.
export function canPublish(source, activityMs, file = STATUS_FILE, toleranceMs = TOLERANCE_MS) {
  const cur = currentActivityMs(file);
  if (!cur.exists || cur.invalid) return { ok: true, current: cur };
  if (cur.source !== source) {
    // outra fonte no arquivo: só assume se a atividade desta fonte for mais nova (tolerância de 2 s)
    if (cur.ms + toleranceMs >= activityMs && cur.ms > 0) return { ok: false, current: cur, reason: "agents-status.json preservado: " + cur.source + " tem gravação mais recente" };
    if (cur.source !== "claude-code" && cur.source !== "gemini" && cur.ms === 0) return { ok: false, current: cur, reason: "agents-status.json manual preservado" };
  }
  for (const [peer, fn] of activityProviders) {
    if (peer === source) continue;
    let p = 0;
    try { p = fn() || 0; } catch { p = 0; }
    if (p > activityMs + toleranceMs) return { ok: false, current: cur, reason: "agents-status.json preservado: " + peer + " teve atividade mais recente" };
  }
  return { ok: true, current: cur };
}

// Publica o estado de um adapter em agents-status.json respeitando a concorrência.
export function publishStatus({ source, data, activityMs, now = Date.now(), force = false, outFile = STATUS_FILE }) {
  const decision = force ? { ok: true } : canPublish(source, activityMs || 0, outFile);
  if (!decision.ok) return { changed: false, skipped: true, reason: decision.reason };
  // grava o status enxuto; a herança dos padrões da definição acontece na leitura (app.js)
  const next = { ...compactStatus(data), source, activityAt: toLocalIso(activityMs) || null };
  const prev = readJson(outFile);
  if (prev && comparable(prev) === comparable(next) && !force) return { changed: false, skipped: false };
  next.updatedAt = toLocalIso(now);
  writeAtomic(outFile, next);
  return { changed: true, skipped: false };
}
