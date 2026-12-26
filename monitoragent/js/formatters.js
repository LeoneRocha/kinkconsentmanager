// Funções de formatação e normalização: status, papel, datas/horas/durações, modelo/apelido/effort e escape de HTML.
import { STATUS, DEFAULT_MODEL_ALIASES, EFFORT_LEVELS } from "./constants.js";
import { state } from "./state.js";

export function normStatus(s) {
  const v = String(s || "idle").toLowerCase().trim();
  if (v === "waiting-user" || v === "waitinguser" || v === "awaiting_user") return "waiting_user";
  if (v === "completed" || v === "finished" || v === "success") return "done";
  if (v === "running" || v === "in_progress" || v === "busy") return "working";
  if (STATUS[v]) return v;
  return "idle";
}

export function normRole(r) {
  const v = String(r || "agent").toLowerCase();
  if (v === "orchestrator" || v === "orquestrador") return "orchestrator";
  if (v === "subagent" || v === "subagente" || v === "sub-agent") return "subagent";
  return "agent";
}

export function parseTime(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number") return new Date(value);
  const s = String(value).trim();
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    const [h, m, sec] = s.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, sec || 0, 0);
    return d;
  }
  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (br) {
    return new Date(+br[3], +br[2] - 1, +br[1], +(br[4] || 0), +(br[5] || 0), +(br[6] || 0));
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtTime(value) {
  if (value == null || value === "") return "—";
  const d = parseTime(value);
  if (!d) return String(value);
  const raw = String(value);
  const hasDate = /\d{4}-\d{2}-\d{2}/.test(raw) || /\d{2}\/\d{2}\/\d{4}/.test(raw);
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  if (!hasDate && /^\d{2}:\d{2}/.test(raw.trim())) return time;
  return d.toLocaleDateString("pt-BR") + " " + time;
}

export function fmtDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return (h > 0 ? pad(h) + ":" : "") + pad(m) + ":" + pad(s);
}

export function elapsedText(start, end) {
  const a = parseTime(start);
  if (!a) return "—";
  const b = end ? parseTime(end) : new Date();
  if (!b) return "—";
  return fmtDuration(b.getTime() - a.getTime());
}

export function clampProgress(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

// ---- Modelo, apelido e effort (opcionais) ----

export function optText(v) {
  if (v == null || typeof v === "object") return "";
  const s = String(v).trim();
  return s === "undefined" || s === "null" ? "" : s;
}

export function aliasLookup(map, key) {
  if (!map || !key) return "";
  const k = String(key).toLowerCase();
  for (const mk of Object.keys(map)) {
    if (mk.toLowerCase() === k && typeof map[mk] === "string" && map[mk].trim()) return map[mk].trim();
  }
  return "";
}

// Mesma regra de resolveModelAlias do sync-core.mjs (apelido explícito > mapa > extração limpa).
export function resolveModelAlias(model, explicitAlias) {
  const explicit = optText(explicitAlias);
  if (explicit) return explicit;
  const raw = optText(model);
  if (!raw) return "";
  const custom = state.definitions && state.definitions.modelAliases && typeof state.definitions.modelAliases === "object" ? state.definitions.modelAliases : {};
  const lower = raw.toLowerCase();
  const direct = aliasLookup(custom, lower) || aliasLookup(DEFAULT_MODEL_ALIASES, lower);
  if (direct) return direct;
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const t of tokens) { const hit = aliasLookup(custom, t); if (hit) return hit; }
  for (const t of tokens) { const hit = aliasLookup(DEFAULT_MODEL_ALIASES, t); if (hit) return hit; }
  const skip = new Set(["claude", "gemini", "anthropic", "google", "models", "tiered", ...EFFORT_LEVELS]);
  const rest = tokens.filter((t) => !skip.has(t) && !/^\d+$/.test(t));
  if (rest.length) return rest.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return raw;
}

export function effortFromModel(model) {
  const tokens = optText(model).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = tokens.length - 1; i >= 0; i--) if (EFFORT_LEVELS.includes(tokens[i])) return tokens[i];
  return "";
}

export function inheritModel(d, e) {
  d = d || {};
  e = e || {};
  const runModel = optText(e.model);
  const runAlias = optText(e.agentAlias ?? e.modelAlias);
  const runEffort = optText(e.effort);
  const defModel = optText(d.model);
  const model = runModel || defModel;
  let alias = runAlias;
  if (!alias && runModel) alias = resolveModelAlias(runModel, "");
  if (!alias && !runModel) alias = optText(d.agentAlias ?? d.modelAlias) || (defModel ? resolveModelAlias(defModel, "") : "");
  let effort = runEffort;
  if (!effort && runModel) effort = effortFromModel(runModel);
  if (!effort && !runModel) effort = optText(d.effort) || effortFromModel(defModel);
  return { model, agentAlias: alias, effort };
}

export function modelAliasOf(a) {
  return resolveModelAlias(a.model, a.agentAlias ?? a.modelAlias);
}

export function effortOf(a) {
  return optText(a.effort) || effortFromModel(a.model);
}

// Sufixo do balão: " - Neon (medium)" | " - Neon" | " (medium)" | ""
export function modelSuffix(a) {
  const alias = modelAliasOf(a);
  const eff = effortOf(a);
  if (alias && eff) return " - " + alias + " (" + eff + ")";
  if (alias) return " - " + alias;
  if (eff) return " (" + eff + ")";
  return "";
}

export function agentHeading(a) {
  return String(a.name || "Agente") + modelSuffix(a);
}

// "Neon (gemini-4-neon-medium)" ou só o que existir.
export function modelText(a) {
  const alias = modelAliasOf(a);
  const model = optText(a.model);
  if (alias && model && alias.toLowerCase() !== model.toLowerCase()) return alias + " (" + model + ")";
  return alias || model;
}

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
