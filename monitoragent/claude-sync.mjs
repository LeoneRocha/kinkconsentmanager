#!/usr/bin/env node
// claude-sync.mjs — sincroniza o Monitor 3D com a sessão real do Claude Code.
// Node.js puro, sem dependências.
//
// Gera dois arquivos em monitoragent/:
//   agents-definitions.json  agentes predefinidos do projeto (.claude/agents/*.md)
//   agents-status.json       status dinâmico por agentId + subagentes extras da sessão
//
// Lê apenas metadados seguros (títulos, descrições, nomes de ferramentas, status e
// horários). Nunca copia comandos, prompts, saídas ou segredos.
//
// Regra de conclusão: ao terminar, o agente fica "done" (verde) por 60 s a partir de
// finishedAt; depois volta para "idle" (cinza), preservando horários e último passo.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATUS_FILE = path.join(HERE, "agents-status.json");
const DEFINITIONS_FILE = path.join(HERE, "agents-definitions.json");
const REPO_ROOT = path.resolve(HERE, "..");
const AGENT_DEFS_DIR = process.env.CLAUDE_AGENTS_DIR || path.join(REPO_ROOT, ".claude", "agents");
const PROJECT_HINT = "kinkconsentmanager";
const ACTIVE_MS = 90 * 1000;
const STALE_MS = 30 * 60 * 1000;
export const DONE_GRACE_MS = 60 * 1000;

// ---------------------------------------------------------------- utilidades

const fileCache = new Map();

function readJsonl(file) {
  let st;
  try { st = fs.statSync(file); } catch { return { rows: [], mtimeMs: 0 }; }
  const cached = fileCache.get(file);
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
  fileCache.set(file, entry);
  return entry;
}

function readJson(file) {
  try {
    let t = fs.readFileSync(file, "utf8");
    if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
    return JSON.parse(t);
  } catch { return null; }
}

function readText(file) {
  let t = fs.readFileSync(file, "utf8");
  if (t.charCodeAt(0) === 0xfeff) t = t.slice(1);
  return t;
}

function tsMs(v) {
  if (!v) return 0;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : 0;
}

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

function clean(text, max = 150) {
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

function baseName(fp) {
  if (!fp) return "";
  const b = path.basename(String(fp).replace(/\\/g, "/"));
  return /sensiveo/i.test(b) ? "arquivo" : clean(b, 60);
}

function blocks(row) {
  const c = row && row.message && row.message.content;
  if (Array.isArray(c)) return c;
  if (typeof c === "string") return [{ type: "text", text: c }];
  return [];
}

function resultText(b) {
  if (!b) return "";
  if (typeof b.content === "string") return b.content;
  if (Array.isArray(b.content)) return b.content.map((x) => (x && x.text) || "").join(" ");
  return "";
}

// Passo legível e seguro: "Bash · descrição", "Read · arquivo", etc.
function describeTool(name, input) {
  const i = input || {};
  const desc = i.description ? clean(i.description, 110) : "";
  const n = name || "Ferramenta";
  switch (n) {
    case "Bash":
    case "PowerShell":
      return n + (desc ? " · " + desc : " · executando comando") + (i.run_in_background ? " (em segundo plano)" : "");
    case "Read": return "Read · lendo " + (baseName(i.file_path) || "arquivo");
    case "Edit":
    case "MultiEdit": return "Edit · editando " + (baseName(i.file_path) || "arquivo");
    case "Write": return "Write · escrevendo " + (baseName(i.file_path) || "arquivo");
    case "NotebookEdit": return "NotebookEdit · " + (baseName(i.notebook_path) || "notebook");
    case "Grep": return "Grep · pesquisando texto no código";
    case "Glob": return "Glob · localizando arquivos";
    case "Agent":
    case "Task": return n + " · delegando subagente" + (desc ? " " + desc : "");
    case "SendMessage": return "SendMessage · mensagem a um subagente";
    case "SubagentHandback": return "Entregando o relatório final";
    case "ToolSearch": return "ToolSearch · preparando ferramentas";
    case "WebFetch":
    case "WebSearch": return n + " · consultando a web";
    case "AskUserQuestion": return "Aguardando resposta do usuário";
    case "TodoWrite": return "TodoWrite · atualizando a lista de tarefas";
    default: return clean(n, 40) + (desc ? " · " + desc : "");
  }
}

// ---------------------------------------------------------------- definições

function displayName(id) {
  const special = { qa: "QA", ux: "UX" };
  if (special[id]) return special[id];
  return id.charAt(0).toUpperCase() + id.slice(1);
}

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

export function buildDefinitions() {
  let files = [];
  try { files = fs.readdirSync(AGENT_DEFS_DIR).filter((f) => f.toLowerCase().endsWith(".md")).sort(); } catch { files = []; }
  const agents = [];
  for (const f of files) {
    const fm = parseFrontmatter(readText(path.join(AGENT_DEFS_DIR, f)));
    const id = (fm.name || f.replace(/\.md$/i, "")).trim().toLowerCase();
    const isOrch = id === "orquestrador";
    agents.push({
      id,
      name: displayName(id),
      role: isOrch ? "orchestrator" : "agent",
      description: clean(fm.description || "", 300),
      sourceFile: ".claude/agents/" + f,
      parentId: isOrch ? null : "orquestrador",
      model: fm.model || null,
    });
  }
  agents.sort((a, b) => (a.role === "orchestrator" ? -1 : b.role === "orchestrator" ? 1 : a.id.localeCompare(b.id)));
  return agents;
}

// ---------------------------------------------------------------- localização

function listDirs(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return []; }
}

function newestSessionIn(dir) {
  let best = null;
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return null; }
  for (const n of names) {
    if (!n.endsWith(".jsonl")) continue;
    const f = path.join(dir, n);
    let st; try { st = fs.statSync(f); } catch { continue; }
    if (!st.isFile()) continue;
    let m = st.mtimeMs;
    const sub = path.join(dir, n.slice(0, -6), "subagents");
    try {
      for (const s of fs.readdirSync(sub)) {
        if (s.endsWith(".jsonl") || s.endsWith(".meta.json")) m = Math.max(m, fs.statSync(path.join(sub, s)).mtimeMs);
      }
    } catch { /* sem subagentes */ }
    if (!best || m > best.activity) best = { id: n.slice(0, -6), file: f, activity: m };
  }
  return best;
}

export function locateSession() {
  const projectsRoot = path.join(os.homedir(), ".claude", "projects");
  const wantedId = process.env.CLAUDE_SESSION_ID ? process.env.CLAUDE_SESSION_ID.replace(/\.jsonl$/, "") : null;
  const candidates = [];
  if (process.env.CLAUDE_PROJECT_DIR) candidates.push(process.env.CLAUDE_PROJECT_DIR);
  const dirs = listDirs(projectsRoot);
  candidates.push(...dirs.filter((d) => d.toLowerCase().includes(PROJECT_HINT)).map((d) => path.join(projectsRoot, d)));

  if (wantedId) {
    const search = candidates.length ? candidates : dirs.map((d) => path.join(projectsRoot, d));
    for (const d of search) {
      const f = path.join(d, wantedId + ".jsonl");
      if (fs.existsSync(f)) return { projectDir: d, id: wantedId, file: f };
    }
  }
  for (const d of candidates) {
    const s = newestSessionIn(d);
    if (s) return { projectDir: d, ...s };
  }
  let best = null;
  for (const d of dirs) {
    const full = path.join(projectsRoot, d);
    const s = newestSessionIn(full);
    if (s && (!best || s.activity > best.activity)) best = { projectDir: full, ...s };
  }
  return best;
}

// ---------------------------------------------------------------- análise

function analyzeTranscript(rows) {
  const events = [];
  const toolCalls = new Map();
  const toolResults = new Map();
  for (const r of rows) {
    if (r.type !== "assistant" && r.type !== "user") continue;
    const ts = tsMs(r.timestamp);
    const ev = { type: r.type, ts, isMeta: !!r.isMeta, stop: r.message && r.message.stop_reason, tools: [], results: [], texts: [] };
    for (const b of blocks(r)) {
      if (!b) continue;
      if (b.type === "tool_use") {
        ev.tools.push(b);
        toolCalls.set(b.id, { name: b.name, input: b.input || {}, ts });
      } else if (b.type === "tool_result") {
        ev.results.push(b);
        toolResults.set(b.tool_use_id, { ts, text: resultText(b) });
      } else if (b.type === "text" && typeof b.text === "string") {
        ev.texts.push(b.text);
      }
    }
    events.push(ev);
  }
  events.sort((a, b) => a.ts - b.ts);
  return { events, toolCalls, toolResults };
}

function lastAction(events) {
  for (let k = events.length - 1; k >= 0; k--) {
    const ev = events[k];
    if (ev.type !== "assistant") continue;
    if (ev.tools.length) {
      const t = ev.tools[ev.tools.length - 1];
      return { text: describeTool(t.name, t.input), tool: t.name, ts: ev.ts };
    }
    const txt = ev.texts.filter((x) => x.trim()).pop();
    if (txt) return { text: clean(txt, 140), tool: null, ts: ev.ts };
  }
  return null;
}

function pendingTools(a) {
  const out = [];
  for (const [id, c] of a.toolCalls) if (!a.toolResults.has(id)) out.push({ id, ...c });
  return out;
}

// done por 60 s após finishedAt, depois idle
function afterFinish(finishedMs, now) {
  return now - finishedMs < DONE_GRACE_MS ? "done" : "idle";
}

function collectSubagents(loc, rows, A, now) {
  const subDir = path.join(loc.projectDir, loc.id, "subagents");
  const ids = new Set();
  try {
    for (const n of fs.readdirSync(subDir)) {
      const m = n.match(/^agent-(.+)\.(?:jsonl|meta\.json)$/);
      if (m) ids.add(m[1]);
    }
  } catch { /* sem subagentes */ }

  const doneNotice = new Map();
  const interrupted = new Set();
  for (const r of rows) {
    const c = typeof r.content === "string" ? r.content : "";
    if (r.type === "queue-operation" && c.includes("<task-notification>")) {
      const id = (c.match(/<task-id>(a[0-9a-f]{8,})</) || [])[1];
      const st = (c.match(/<status>([^<]+)</) || [])[1];
      // agente parado ou com falha também terminou; sem isso ficaria "working" para sempre
      if (id && ["completed", "killed", "stopped", "failed"].includes(st)) {
        doneNotice.set(id, Math.max(doneNotice.get(id) || 0, tsMs(r.timestamp)));
        if (st === "completed") interrupted.delete(id);
        else interrupted.add(id);
      }
    }
  }

  const subs = [];
  for (const agentId of ids) {
    const meta = readJson(path.join(subDir, "agent-" + agentId + ".meta.json")) || {};
    const sub = readJsonl(path.join(subDir, "agent-" + agentId + ".jsonl"));
    const S = analyzeTranscript(sub.rows);
    const launch = meta.toolUseId ? A.toolCalls.get(meta.toolUseId) : null;
    const launchInput = launch ? launch.input : {};
    const type = String(meta.agentType || launchInput.subagent_type || "").trim().toLowerCase();
    const description = clean(meta.description || launchInput.description || ("Subagente " + type), 120);

    const subTimes = sub.rows.map((r) => tsMs(r.timestamp)).filter(Boolean);
    let startedMs = launch ? launch.ts : 0;
    if (!startedMs) {
      const firstUser = S.events.find((e) => e.type === "user" && e.texts.length);
      startedMs = firstUser ? firstUser.ts : (subTimes.length ? Math.min(...subTimes) : sub.mtimeMs);
    }
    const lastMs = Math.max(sub.mtimeMs || 0, subTimes.length ? Math.max(...subTimes) : 0);
    const notice = doneNotice.get(agentId) || 0;
    const finished = meta.finished === true || (notice > 0 && notice >= lastMs - 5000);
    const pend = pendingTools(S);
    const last = lastAction(S.events);

    let status;
    let step;
    if (finished) {
      status = afterFinish(lastMs, now);
      step = (interrupted.has(agentId) ? "Interrompido" : "Concluído") + (description ? " · " + description : "");
    } else {
      status = now - lastMs > STALE_MS && !pend.length ? "idle" : "working";
      if (pend.length) {
        const t = pend[pend.length - 1];
        step = describeTool(t.name, t.input);
      } else step = last ? last.text : "Iniciando";
      if (status === "idle") step = "Sem atividade recente · " + step;
    }
    subs.push({
      agentId, type, description, status, finished, step,
      startedMs, lastMs,
      progress: finished ? 100 : Math.min(90, 10 + S.toolCalls.size * 2),
    });
  }
  return subs;
}

export function buildStatus(now = Date.now()) {
  const definitions = buildDefinitions();
  const defIds = new Set(definitions.map((d) => d.id));
  const loc = locateSession();

  const baseAgents = definitions.map((d) => ({
    agentId: d.id,
    status: "idle",
    mainTask: d.description,
    currentStep: "Inativo · ainda não acionado nesta sessão",
    startedAt: null,
    finishedAt: null,
    progress: 0,
  }));
  const byId = new Map(baseAgents.map((a) => [a.agentId, a]));

  if (!loc) {
    return { definitions, sessionId: null, data: { updatedAt: toLocalIso(now), source: "claude-code", sessionId: null, mission: { title: "Nenhuma sessão do Claude Code encontrada", description: "", startedAt: null, finishedAt: null, progress: 0 }, agents: baseAgents, subagents: [] } };
  }

  const main = readJsonl(loc.file);
  const rows = main.rows;
  let title = "";
  let custom = "";
  for (const r of rows) {
    if (r.type === "ai-title" && r.aiTitle) title = r.aiTitle;
    if (r.type === "custom-title" && r.customTitle) custom = r.customTitle;
  }
  title = clean(custom || title || "Sessão do Claude Code", 120);

  const A = analyzeTranscript(rows);
  const mainTimes = rows.map((r) => tsMs(r.timestamp)).filter(Boolean);
  const sessionStart = mainTimes.length ? Math.min(...mainTimes) : main.mtimeMs;
  const subs = collectSubagents(loc, rows, A, now);
  const running = subs.filter((s) => !s.finished && s.status !== "idle");

  // ---- agente principal = orquestrador predefinido
  const ev = A.events;
  const lastConvTs = ev.length ? ev[ev.length - 1].ts : 0;
  const pendMain = pendingTools(A);
  const lastMain = lastAction(ev);
  const lastAssistant = [...ev].reverse().find((e) => e.type === "assistant");
  const endedTurn = !!lastAssistant && lastAssistant.stop === "end_turn" && !pendMain.length;
  const lastText = lastAssistant ? lastAssistant.texts.join(" ") : "";
  const askedUser = /\?\s*$/.test(lastText.trim()) || (lastAssistant && lastAssistant.tools.some((t) => t.name === "AskUserQuestion"));

  let mainStatus;
  let mainStep;
  let mainFinished = null;
  if (pendMain.length && now - lastConvTs < STALE_MS) {
    mainStatus = "working";
    mainStep = describeTool(pendMain[pendMain.length - 1].name, pendMain[pendMain.length - 1].input);
  } else if (!endedTurn && now - lastConvTs < ACTIVE_MS) {
    mainStatus = "working";
    mainStep = lastMain ? lastMain.text : "Processando";
  } else if (running.length) {
    mainStatus = "waiting";
    const names = running.map((s) => s.description);
    mainStep = "Aguardando subagente" + (names.length > 1 ? "s" : "") + ": " + names.slice(0, 3).join(", ");
  } else if (endedTurn && askedUser) {
    mainStatus = "waiting_user";
    mainStep = "Aguardando resposta do usuário" + (lastText ? " · " + clean(lastText, 110) : "");
  } else if (endedTurn && now - lastConvTs < DONE_GRACE_MS) {
    mainStatus = "done";
    mainFinished = lastConvTs;
    mainStep = "Turno concluído" + (lastText ? " · " + clean(lastText, 110) : "");
  } else if (endedTurn && now - lastConvTs < 10 * 60 * 1000) {
    mainStatus = "waiting_user";
    mainFinished = lastConvTs;
    mainStep = "Aguardando resposta do usuário" + (lastText ? " · " + clean(lastText, 110) : "");
  } else {
    mainStatus = "idle";
    mainFinished = lastConvTs || null;
    mainStep = "Inativo" + (lastText ? " · último: " + clean(lastText, 110) : "");
  }

  const orchId = defIds.has("orquestrador") ? "orquestrador" : (definitions.find((d) => d.role === "orchestrator") || {}).id;
  const extras = [];
  if (orchId) {
    Object.assign(byId.get(orchId), {
      status: mainStatus,
      mainTask: title,
      currentStep: clean(mainStep, 160),
      startedAt: toLocalIso(sessionStart),
      finishedAt: mainFinished ? toLocalIso(mainFinished) : null,
    });
  } else {
    extras.push({ id: "claude-main", agentId: null, name: title, role: "orchestrator", status: mainStatus, mainTask: title, currentStep: clean(mainStep, 160), startedAt: toLocalIso(sessionStart), finishedAt: mainFinished ? toLocalIso(mainFinished) : null, progress: 0, parentId: null });
  }

  // ---- subagentes: mapeia pelo tipo para o agente predefinido
  const groups = new Map();
  for (const s of subs) {
    const key = s.type || "(sem tipo)";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const rank = (s) => (s.status === "working" ? 0 : s.status === "waiting" || s.status === "waiting_user" ? 1 : s.status === "done" ? 2 : 3);

  for (const [type, list] of groups) {
    const known = defIds.has(type) && type !== orchId;
    const runningList = list.filter((s) => !s.finished && s.status !== "idle").sort((a, b) => a.startedMs - b.startedMs);
    const finishedList = list.filter((s) => s.finished || s.status === "idle").sort((a, b) => b.lastMs - a.lastMs);

    const toExtra = (s, suffix) => ({
      id: known ? type + "-" + suffix : "claude-" + s.agentId,
      agentId: s.agentId,
      agentType: type,
      name: known ? displayName(type) + " " + suffix : s.description,
      role: "subagent",
      status: s.status,
      mainTask: s.description,
      currentStep: clean(s.step, 150),
      startedAt: toLocalIso(s.startedMs),
      finishedAt: s.finished ? toLocalIso(s.lastMs) : null,
      progress: s.progress,
      parentId: known ? type : (orchId || "claude-main"),
    });

    if (known) {
      const target = byId.get(type);
      let primary = null;
      if (runningList.length) {
        primary = runningList[0];
        runningList.slice(1).forEach((s, i) => extras.push(toExtra(s, i + 2)));
      } else if (finishedList.length) {
        primary = finishedList[0];
      }
      if (primary) {
        Object.assign(target, {
          status: primary.status,
          mainTask: primary.description,
          currentStep: clean(primary.step, 150),
          startedAt: toLocalIso(primary.startedMs),
          finishedAt: primary.finished ? toLocalIso(primary.lastMs) : null,
          progress: primary.progress,
          instanceId: primary.agentId,
        });
      }
    } else {
      // tipo desconhecido: um robô dinâmico por instância da sessão
      for (const s of list.sort((a, b) => rank(a) - rank(b) || b.lastMs - a.lastMs)) extras.push(toExtra(s, 0));
    }
  }

  const total = subs.length;
  const doneCount = subs.filter((s) => s.finished).length;
  const progress = total ? Math.round((doneCount / total) * 100) : 0;
  if (orchId) byId.get(orchId).progress = progress;

  const order = definitions.map((d) => d.id);
  const agents = [...byId.values()].sort((a, b) => order.indexOf(a.agentId) - order.indexOf(b.agentId));
  extras.sort((a, b) => rank(a) - rank(b));

  const working = [...agents, ...extras].filter((a) => a.status === "working").length;
  return {
    definitions,
    sessionId: loc.id,
    data: {
      updatedAt: toLocalIso(now),
      source: "claude-code",
      sessionId: loc.id,
      mission: {
        title,
        description: "Sessão do Claude Code · " + total + " subagente" + (total === 1 ? "" : "s") + " iniciado" + (total === 1 ? "" : "s") +
          " (" + doneCount + " concluído" + (doneCount === 1 ? "" : "s") + ") · " + working + " trabalhando agora",
        startedAt: toLocalIso(sessionStart),
        finishedAt: null,
        progress,
      },
      agents,
      subagents: extras,
    },
  };
}

// ---------------------------------------------------------------- gravação

function comparable(obj) {
  if (!obj) return "";
  const c = JSON.parse(JSON.stringify(obj));
  delete c.updatedAt;
  return JSON.stringify(c);
}

function writeAtomic(file, obj) {
  const tmp = file + ".tmp";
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
  const next = { updatedAt: toLocalIso(now), sourceDir: ".claude/agents", agents: definitions };
  if (prev && comparable(prev) === comparable(next) && !force) return false;
  writeAtomic(DEFINITIONS_FILE, next);
  return true;
}

export function syncOnce(options = {}) {
  const now = Date.now();
  const built = buildStatus(now);
  const defsChanged = syncDefinitions(built.definitions, now, options.force);
  const out = options.outFile || STATUS_FILE;
  const prev = readJson(out);
  if (prev && comparable(prev) === comparable(built.data) && !options.force) {
    return { ok: true, changed: defsChanged, sessionId: built.sessionId, data: prev, definitions: built.definitions };
  }
  writeAtomic(out, built.data);
  return { ok: true, changed: true, sessionId: built.sessionId, data: built.data, definitions: built.definitions };
}

export function startClaudeSync(intervalMs = 2000, log = console.log) {
  let lastError = "";
  const tick = () => {
    try {
      const r = syncOnce();
      if (!r.ok && r.reason !== lastError) { lastError = r.reason; log("[claude-sync] " + r.reason); }
      else if (r.ok) lastError = "";
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (msg !== lastError) { lastError = msg; log("[claude-sync] erro: " + msg); }
    }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return timer;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  if (process.argv.includes("--print")) {
    const b = buildStatus();
    process.stdout.write(JSON.stringify({ definitions: b.definitions, status: b.data }, null, 2) + "\n");
  } else if (process.argv.includes("--definitions")) {
    const changed = syncDefinitions(buildDefinitions(), Date.now(), true);
    console.log("agents-definitions.json " + (changed ? "atualizado" : "sem mudanças"));
  } else {
    const r = syncOnce({ force: process.argv.includes("--force") });
    const counts = {};
    for (const a of [...r.data.agents, ...r.data.subagents]) counts[a.status] = (counts[a.status] || 0) + 1;
    console.log("Sessão " + r.sessionId + " · " + r.definitions.length + " agentes predefinidos · " + r.data.subagents.length + " extras · " + JSON.stringify(counts) + (r.changed ? " · JSON atualizado" : " · sem mudanças"));
  }
}
