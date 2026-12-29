#!/usr/bin/env node
// gemini-sync.mjs — adapter do Gemini / Antigravity para o Monitor 3D de agentes.
// Node.js puro, sem dependências. Usa o núcleo sync-core.mjs.
//
// Fontes (somente metadados seguros: tipos de subagente, papéis curtos, nomes de ferramentas e horários):
//   1. Sessões do Antigravity em %USERPROFILE%\.gemini\antigravity\brain\<conversa>\.system_generated\logs\transcript.jsonl
//      (o orquestrador é a conversa que chama invoke_subagent; cada "Created the following subagent" traz o conversationId)
//   2. monitoragent/gemini-status.json, gravado pela CLI abaixo ou pelo próprio orquestrador do Gemini
//   3. agents-status.json gravado direto pelo Gemini com "source": "gemini" (ou "manual"/sem source)
//
// CLI (atualização simples, UTF-8 sem BOM):
//   node monitoragent/gemini-sync.mjs --agent implementador --status working --task "Implementar BE-1" --step "Editando controller"
//   node monitoragent/gemini-sync.mjs --agent implementador --status done
//   node monitoragent/gemini-sync.mjs --agent implementador --status working --model "gemini-neon" --agent-alias "Neon" --effort "medium" --task "..." --step "..."
//     (--model, --agent-alias e --effort são opcionais; sem --agent valem para o orquestrador; use "-" para limpar)
//   node monitoragent/gemini-sync.mjs --mission "FormularioContato" [--orchestrator-status waiting]
//   node monitoragent/gemini-sync.mjs --reset          (todos voltam a idle em gemini-status.json)
//   node monitoragent/gemini-sync.mjs --once | --print
//
// Publica em agents-status.json com "source": "gemini" somente quando a atividade do Gemini for a mais recente.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { markFinalCompletion } from "./final-completion.mjs";
import {
  HERE, STATUS_FILE, DONE_GRACE_MS, readJson, readJsonl, statMs, tsMs, toLocalIso, clean, displayName,
  loadDefinitions, buildDefinitions, syncDefinitions, idleAgent, normalizeStatus, statusAfterFinish,
  writeAtomic, registerActivityProvider, publishStatus, modelFields, loadModelAliases,
} from "./sync-core.mjs";

export const SOURCE = "gemini";
const GEMINI_STATUS_FILE = path.join(HERE, "gemini-status.json");
const BRAIN_DIR = process.env.GEMINI_BRAIN_DIR || path.join(os.homedir(), ".gemini", "antigravity", "brain");
const PROJECT_HINT = "kinkconsentmanager";
const ACTIVE_MS = 90 * 1000;
const STALE_MS = 30 * 60 * 1000;
const SESSION_WINDOW_MS = 12 * 60 * 60 * 1000;
const cache = new Map();

function transcriptPath(id) {
  return path.join(BRAIN_DIR, id, ".system_generated", "logs", "transcript.jsonl");
}

function listBrainIds() {
  try {
    return fs.readdirSync(BRAIN_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== "tempmediaStorage")
      .map((d) => d.name);
  } catch { return []; }
}

function unquote(v) {
  return String(v ?? "").trim().replace(/^"|"$/g, "");
}

function toolCalls(row) {
  return Array.isArray(row && row.tool_calls) ? row.tool_calls.filter(Boolean) : [];
}

function describeGeminiTool(tc) {
  const n = tc.name || "ferramenta";
  const a = tc.args || {};
  const labels = {
    read_file: "lendo arquivo", write_file: "escrevendo arquivo", edit_file: "editando arquivo",
    run_command: "executando comando", send_message: "mensagem a outro agente", invoke_subagent: "delegando subagente",
    ask_question: "Aguardando resposta do usuário", update_steps: "atualizando etapas", update_focus: "atualizando foco",
    enter_plan_mode: "planejando", exit_plan_mode: "saindo do planejamento",
  };
  if (n === "invoke_subagent") return "invoke_subagent · delegando " + (unquote(a.TypeName) || "subagente") + (a.Role ? " · " + clean(unquote(a.Role), 80) : "");
  if (n === "ask_question") return labels.ask_question;
  return n + (labels[n] ? " · " + labels[n] : "");
}


// Modelo registrado pelo Antigravity em cada PLANNER_RESPONSE (campo "model",
// ex.: "gemini-4-neon-medium", "gemini-helium-high"). O effort vem do sufixo do nome.
function lastGeminiModel(rows) {
  for (let i = (rows || []).length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r && typeof r.model === "string" && r.model.trim()) return r.model.trim();
  }
  return "";
}

// ---------------------------------------------------------------- sessões do Antigravity

function scanOrchestrators() {
  const out = [];
  for (const id of listBrainIds()) {
    const file = transcriptPath(id);
    const t = readJsonl(file, cache);
    if (!t.rows.length) continue;
    let invokes = 0;
    let project = false;
    const created = [];
    for (const r of t.rows) {
      for (const tc of toolCalls(r)) if (tc.name === "invoke_subagent") invokes++;
      const c = typeof r.content === "string" ? r.content : "";
      if (!project && c.toLowerCase().includes(PROJECT_HINT)) project = true;
      const m = c.match(/Created the following subagent:\s*\{[\s\S]*?"conversationId":\s*"([0-9a-f-]{36})"/);
      if (m) created.push({ conversationId: m[1], step: r.step_index, ts: tsMs(r.created_at) });
    }
    if (!invokes || !project) continue;
    out.push({ id, file, rows: t.rows, mtimeMs: t.mtimeMs, created });
  }
  return out;
}

function subagentActivity(orch) {
  let m = 0;
  for (const c of orch.created) m = Math.max(m, statMs(transcriptPath(c.conversationId)));
  return m;
}

export function locateGeminiSession() {
  const forced = process.env.GEMINI_CONVERSATION_ID;
  const list = scanOrchestrators();
  if (forced) return list.find((o) => o.id === forced) || null;
  let best = null;
  for (const o of list) {
    const activity = Math.max(o.mtimeMs, subagentActivity(o));
    if (!best || activity > best.activity) best = { ...o, activity };
  }
  if (best && Date.now() - best.activity > SESSION_WINDOW_MS) return null;
  return best;
}

// Liga cada subagente criado ao invoke_subagent anterior mais próximo ainda não pareado.
function mapSubagents(orch) {
  const invokes = [];
  for (const r of orch.rows) {
    for (const tc of toolCalls(r)) {
      if (tc.name === "invoke_subagent") {
        invokes.push({ step: r.step_index, ts: tsMs(r.created_at), type: unquote(tc.args && tc.args.TypeName).toLowerCase(), role: clean(unquote(tc.args && tc.args.Role), 120), used: false });
      }
    }
  }
  const subs = [];
  for (const c of orch.created) {
    let pick = null;
    for (const inv of invokes) {
      if (inv.used) continue;
      if (c.step != null && inv.step != null && inv.step > c.step) continue;
      pick = inv;
    }
    if (pick) pick.used = true;
    subs.push({ conversationId: c.conversationId, type: pick ? pick.type : "", role: pick ? pick.role : "", launchedMs: pick ? pick.ts : c.ts });
  }
  return subs;
}

function analyzeSub(sub, now) {
  const file = transcriptPath(sub.conversationId);
  const t = readJsonl(file, cache);
  const rows = t.rows;
  const times = rows.map((r) => tsMs(r.created_at)).filter(Boolean);
  const lastMs = Math.max(t.mtimeMs || 0, times.length ? Math.max(...times) : 0);
  const startedMs = sub.launchedMs || (times.length ? Math.min(...times) : lastMs);
  const last = rows[rows.length - 1] || null;
  const lastPlanner = [...rows].reverse().find((r) => r.type === "PLANNER_RESPONSE") || null;
  const running = !!last && (last.status === "RUNNING" || (lastPlanner && toolCalls(lastPlanner).length > 0 && lastPlanner === last));
  let status;
  let step;
  let finishedMs = null;
  const tools = lastPlanner ? toolCalls(lastPlanner) : [];
  const ended = !!lastPlanner && !tools.length && lastPlanner === last;
  if (!ended && now - lastMs < STALE_MS && (running || now - lastMs < ACTIVE_MS || tools.length)) {
    status = "working";
    step = tools.length ? describeGeminiTool(tools[tools.length - 1]) : "Trabalhando";
  } else if (lastPlanner && !tools.length) {
    finishedMs = lastMs;
    status = statusAfterFinish(finishedMs, now);
    step = (status === "done" ? "Concluído" : "Inativo · concluído") + (sub.role ? " · " + sub.role : "");
  } else {
    finishedMs = lastMs || null;
    status = finishedMs ? statusAfterFinish(finishedMs, now) : "idle";
    if (status === "done" && now - finishedMs >= DONE_GRACE_MS) status = "idle";
    step = "Inativo" + (sub.role ? " · último: " + sub.role : "");
  }
  return { ...sub, model: lastGeminiModel(rows), status, step, startedMs, lastMs, finishedMs, progress: finishedMs && status !== "working" ? 100 : Math.min(90, 10 + rows.length) };
}

export function buildGeminiTranscriptStatus(now = Date.now()) {
  const definitions = loadDefinitions();
  const aliases = loadModelAliases();
  const defIds = new Set(definitions.map((d) => d.id));
  const orch = locateGeminiSession();
  if (!orch) return null;
  const agents = definitions.map(idleAgent);
  const byId = new Map(agents.map((a) => [a.agentId, a]));
  const subs = mapSubagents(orch).map((s) => analyzeSub(s, now));

  const groups = new Map();
  for (const s of subs) {
    const key = s.type || "(sem tipo)";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const extras = [];
  const rank = (s) => (s.status === "working" ? 0 : s.status === "waiting" || s.status === "waiting_user" ? 1 : s.status === "done" ? 2 : 3);
  for (const [type, list] of groups) {
    const known = defIds.has(type) && type !== "orquestrador";
    const runningList = list.filter((s) => s.status === "working").sort((a, b) => a.startedMs - b.startedMs);
    const finishedList = list.filter((s) => s.status !== "working").sort((a, b) => b.lastMs - a.lastMs);
    const toExtra = (s, suffix) => ({
      id: known ? type + "-" + suffix : "gemini-" + s.conversationId.slice(0, 8),
      agentId: s.conversationId,
      agentType: type,
      name: known ? displayName(type) + " " + suffix : (s.role || "Subagente"),
      role: "subagent",
      status: s.status,
      mainTask: s.role || s.type,
      currentStep: clean(s.step, 150),
      startedAt: toLocalIso(s.startedMs),
      finishedAt: s.status === "working" ? null : toLocalIso(s.finishedMs || s.lastMs),
      progress: s.progress,
      parentId: known ? type : "orquestrador",
      ...modelFields(s.model, "", "", aliases),
    });
    if (known) {
      let primary = null;
      if (runningList.length) {
        primary = runningList[0];
        runningList.slice(1).forEach((s, i) => extras.push(toExtra(s, i + 2)));
      } else if (finishedList.length) primary = finishedList[0];
      if (primary) {
        Object.assign(byId.get(type), {
          status: primary.status,
          mainTask: primary.role || primary.type,
          currentStep: clean(primary.step, 150),
          startedAt: toLocalIso(primary.startedMs),
          finishedAt: primary.status === "working" ? null : toLocalIso(primary.finishedMs || primary.lastMs),
          progress: primary.progress,
          instanceId: primary.conversationId,
          ...modelFields(primary.model, "", "", aliases),
        });
      }
    } else {
      for (const s of list.sort((a, b) => rank(a) - rank(b) || b.lastMs - a.lastMs)) extras.push(toExtra(s, 0));
    }
  }

  // orquestrador
  const rows = orch.rows;
  const times = rows.map((r) => tsMs(r.created_at)).filter(Boolean);
  const startMs = times.length ? Math.min(...times) : orch.mtimeMs;
  const lastMs = Math.max(orch.mtimeMs || 0, times.length ? Math.max(...times) : 0);
  const lastPlanner = [...rows].reverse().find((r) => r.type === "PLANNER_RESPONSE") || null;
  const tools = lastPlanner ? toolCalls(lastPlanner) : [];
  const workingSubs = subs.filter((s) => s.status === "working");
  let status;
  let step;
  let finished = null;
  const askIdx = lastPlanner ? rows.lastIndexOf(lastPlanner) : -1;
  const answeredAfterAsk = askIdx >= 0 && rows.slice(askIdx + 1).some((r) => r.type === "USER_INPUT");
  const lastIsAsk = tools.some((t) => t.name === "ask_question") && !answeredAfterAsk;
  if (lastIsAsk) {
    status = "waiting_user";
    step = "Aguardando resposta do usuário";
  } else if ((tools.length || (rows.length && rows[rows.length - 1].status === "RUNNING")) && now - lastMs < STALE_MS) {
    status = "working";
    step = tools.length ? describeGeminiTool(tools[tools.length - 1]) : "Processando";
  } else if (workingSubs.length) {
    status = "waiting";
    step = "Aguardando subagente" + (workingSubs.length > 1 ? "s" : "") + ": " + workingSubs.map((s) => s.role || s.type).slice(0, 3).join(", ");
  } else if (now - lastMs < STALE_MS) {
    finished = lastMs;
    status = statusAfterFinish(lastMs, now);
    step = status === "done" ? "Turno concluído" : "Inativo · aguardando comando";
    if (status === "idle" && now - lastMs < 10 * 60 * 1000) { status = "waiting_user"; step = "Aguardando resposta do usuário"; }
  } else {
    status = "idle";
    finished = lastMs || null;
    step = "Inativo";
  }
  const doneCount = subs.filter((s) => s.status !== "working").length;
  const progress = subs.length ? Math.round((doneCount / subs.length) * 100) : 0;
  if (byId.has("orquestrador")) {
    Object.assign(byId.get("orquestrador"), {
      status, currentStep: clean(step, 160), mainTask: "Sessão do Gemini (Antigravity)",
      startedAt: toLocalIso(startMs), finishedAt: finished ? toLocalIso(finished) : null, progress,
      ...modelFields(lastGeminiModel(rows), "", "", aliases),
    });
  }
  const order = definitions.map((d) => d.id);
  agents.sort((a, b) => order.indexOf(a.agentId) - order.indexOf(b.agentId));
  extras.sort((a, b) => rank(a) - rank(b));
  const activityMs = Math.max(orch.mtimeMs || 0, ...subs.map((s) => s.lastMs || 0));
  return {
    activityMs,
    data: {
      updatedAt: toLocalIso(now),
      source: SOURCE,
      sessionId: orch.id,
      mission: {
        title: "Sessão do Gemini (Antigravity)",
        description: "Sessão do Gemini · " + subs.length + " subagente" + (subs.length === 1 ? "" : "s") + " iniciado" + (subs.length === 1 ? "" : "s") +
          " (" + doneCount + " sem atividade agora) · " + workingSubs.length + " trabalhando agora",
        startedAt: toLocalIso(startMs),
        finishedAt: null,
        progress,
      },
      agents,
      subagents: extras,
    },
  };
}

// ---------------------------------------------------------------- estado explícito do Gemini

function fileState(file, requireGeminiSource) {
  const doc = readJson(file);
  if (!doc || typeof doc !== "object") return null;
  const src = doc.source;
  if (requireGeminiSource && src === "claude-code") return null;
  if (!requireGeminiSource && src && src !== SOURCE) return null;
  return { doc, activityMs: Math.max(statMs(file), tsMs(doc.updatedAt)), source: src || "manual" };
}

let ownWriteMs = 0; // mtime da última gravação deste processo em agents-status.json

// Atividade de um agents-status.json gravado fora do CLI. O que este adapter gravou não é
// atividade nova (senão o próprio mtime o faria regravar a cada tick): vale o activityAt.
function directActivityMs(doc) {
  const written = statMs(STATUS_FILE);
  if (written === ownWriteMs && doc.activityAt) return tsMs(doc.activityAt);
  return Math.max(written, tsMs(doc.updatedAt));
}

export function geminiLatestActivityMs() {
  let m = 0;
  const t = buildGeminiTranscriptStatusSafe();
  if (t) m = Math.max(m, t.activityMs || 0);
  const g = fileState(GEMINI_STATUS_FILE, false);
  if (g) m = Math.max(m, g.activityMs);
  const cur = readJson(STATUS_FILE);
  if (cur && cur.source !== "claude-code") m = Math.max(m, directActivityMs(cur));
  return m;
}

let transcriptMemo = { at: 0, value: null };
function buildGeminiTranscriptStatusSafe(now = Date.now()) {
  if (now - transcriptMemo.at < 1000 && transcriptMemo.value !== undefined && transcriptMemo.nowBucket === Math.floor(now / 1000)) return transcriptMemo.value;
  let v = null;
  try { v = buildGeminiTranscriptStatus(now); } catch { v = null; }
  transcriptMemo = { at: now, value: v, nowBucket: Math.floor(now / 1000) };
  return v;
}

export function buildGeminiStatus(now = Date.now()) {
  const definitions = loadDefinitions();
  const candidates = [];
  const t = buildGeminiTranscriptStatusSafe(now);
  if (t) candidates.push({ kind: "transcript", activityMs: t.activityMs, data: t.data });
  const g = fileState(GEMINI_STATUS_FILE, false);
  if (g) candidates.push({ kind: "gemini-status", activityMs: g.activityMs, data: g.doc });
  const cur = readJson(STATUS_FILE);
  if (cur && typeof cur === "object" && cur.source !== "claude-code") {
    candidates.push({ kind: "direct", activityMs: directActivityMs(cur), data: cur });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.activityMs - a.activityMs);
  const best = candidates[0];
  const data = normalizeStatus(best.data, definitions, SOURCE, now);
  data.source = SOURCE;
  // Estado gravado pela CLI ou direto pelo orquestrador pode não trazer modelo:
  // completa com o modelo detectado na sessão do Antigravity (mesma sessão), sem sobrescrever o informado.
  if (best.kind !== "transcript" && t && (!data.sessionId || !t.data.sessionId || data.sessionId === t.data.sessionId)) {
    const fill = (target, src) => {
      if (!target || !src || target.model || target.agentAlias || target.effort) return;
      for (const k of ["model", "agentAlias", "effort"]) if (src[k]) target[k] = src[k];
    };
    const tAgents = new Map((t.data.agents || []).map((x) => [x.agentId, x]));
    for (const x of data.agents || []) {
      const src = tAgents.get(x.agentId);
      if (!src) continue;
      if (x.instanceId && src.instanceId && x.instanceId !== src.instanceId) continue;
      fill(x, src);
    }
    const tSubs = [...(t.data.agents || []), ...(t.data.subagents || [])];
    for (const x of data.subagents || []) {
      const src = tSubs.find((y) => (x.instanceId && y.instanceId === x.instanceId) || (x.agentId && (y.agentId === x.agentId || y.instanceId === x.agentId)) || (x.id && y.id === x.id));
      fill(x, src);
    }
  }
  return { kind: best.kind, activityMs: best.activityMs, data, definitions };
}

export function syncGeminiOnce(options = {}) {
  const now = Date.now();
  const definitions = buildDefinitions();
  const defsChanged = definitions.length ? syncDefinitions(definitions, now, false) : false;
  const built = buildGeminiStatus(now);
  if (!built) return { ok: true, changed: defsChanged, skipped: true, reason: "nenhuma atividade do Gemini encontrada" };
  const r = publishStatus({ source: SOURCE, data: built.data, activityMs: built.activityMs, now, force: options.force, outFile: options.outFile || STATUS_FILE });
  if (r.changed && !options.outFile) ownWriteMs = statMs(STATUS_FILE);
  return { ok: true, kind: built.kind, data: built.data, definitions: built.definitions, ...r, changed: r.changed || defsChanged };
}

export function startGeminiSync(intervalMs = 2000, log = console.log) {
  registerActivityProvider(SOURCE, () => geminiLatestActivityMs());
  let lastError = "";
  const tick = () => {
    try {
      const r = syncGeminiOnce();
      if (r.skipped && r.reason && r.reason !== lastError && !/preservado/.test(r.reason)) { lastError = r.reason; }
      else if (!r.skipped) lastError = "";
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (msg !== lastError) { lastError = msg; log("[gemini-sync] erro: " + msg); }
    }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return timer;
}

// ---------------------------------------------------------------- CLI

function argValue(name) {
  const i = process.argv.indexOf(name);
  if (i < 0 || i + 1 >= process.argv.length) return null;
  return process.argv[i + 1];
}

function cliUpdate(now = Date.now()) {
  const definitions = loadDefinitions();
  const prev = readJson(GEMINI_STATUS_FILE);
  const base = prev && typeof prev === "object" ? prev : (buildGeminiTranscriptStatusSafe(now) || {}).data;
  const data = normalizeStatus(base, definitions, SOURCE, now);
  if (process.argv.includes("--reset")) {
    data.agents = definitions.map(idleAgent);
    data.subagents = [];
  }
  const mission = argValue("--mission");
  if (mission) {
    data.mission.title = clean(mission, 120);
    if (!data.mission.startedAt) data.mission.startedAt = toLocalIso(now);
  }
  const orchStatus = argValue("--orchestrator-status");
  const agentId = argValue("--agent");
  const status = argValue("--status");
  const task = argValue("--task");
  const step = argValue("--step");
  const model = argValue("--model");
  const agentAlias = argValue("--agent-alias") ?? argValue("--model-alias");
  const effort = argValue("--effort");
  const apply = (target, st) => {
    if (st) {
      if (!["idle", "working", "waiting", "waiting_user", "done"].includes(st)) throw new Error("status inválido: " + st);
      target.status = st;
      if (st === "working" && (!target.startedAt || target.finishedAt)) { target.startedAt = toLocalIso(now); target.finishedAt = null; }
      if (st === "done") { target.finishedAt = toLocalIso(now); target.progress = 100; }
      if (st === "idle") target.finishedAt = target.finishedAt || null;
    }
    if (task) target.mainTask = clean(task, 160);
    if (step) target.currentStep = clean(step, 160);
    if (model != null || agentAlias != null || effort != null) {
      // "--model -" (ou vazio) limpa os campos de modelo do agente
      if (model === "-" || agentAlias === "-") { delete target.model; delete target.agentAlias; delete target.effort; }
      const nextModel = model != null && model !== "-" ? model : (model != null ? "" : target.model);
      const nextAlias = agentAlias != null && agentAlias !== "-" ? agentAlias : (model != null ? "" : target.agentAlias);
      const nextEffort = effort != null ? (effort === "-" ? "" : effort) : (model != null ? "" : target.effort);
      if (effort === "-") delete target.effort;
      Object.assign(target, modelFields(nextModel, nextAlias, nextEffort));
    }
  };
  const orch = data.agents.find((a) => a.agentId === "orquestrador");
  if (orchStatus && orch) apply(orch, orchStatus);
  else if (!agentId && orch && (model != null || agentAlias != null || effort != null)) apply(orch, null);
  if (agentId) {
    const target = data.agents.find((a) => a.agentId === agentId) || data.subagents.find((a) => a.id === agentId || a.agentId === agentId);
    if (!target) throw new Error("agente não encontrado em agents-definitions.json: " + agentId);
    apply(target, status);
  }
  const progress = argValue("--progress");
  if (progress != null && agentId) {
    const target = data.agents.find((a) => a.agentId === agentId) || data.subagents.find((a) => a.id === agentId);
    if (target) target.progress = Math.max(0, Math.min(100, Number(progress) || 0));
  }
  data.source = SOURCE;
  data.updatedAt = toLocalIso(now);
  data.activityAt = toLocalIso(now);
  writeAtomic(GEMINI_STATUS_FILE, data);
  return data;
}

registerActivityProvider(SOURCE, () => geminiLatestActivityMs());

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  try {
    if (process.argv.includes("--final") && !process.argv.includes("--print")) {
      const f = markFinalCompletion(SOURCE);
      console.log(f.changed ? "Conclusão final da demanda sinalizada." : "Conclusão final da demanda já sinalizada agora há pouco.");
    }
    const wantsUpdate = ["--agent", "--mission", "--orchestrator-status", "--reset", "--model", "--agent-alias", "--model-alias", "--effort"].some((f) => process.argv.includes(f));
    if (wantsUpdate) cliUpdate();
    if (process.argv.includes("--print")) {
      const b = buildGeminiStatus();
      process.stdout.write(JSON.stringify(b ? { kind: b.kind, activityAt: toLocalIso(b.activityMs), status: b.data } : null, null, 2) + "\n");
    } else {
      const r = syncGeminiOnce({ force: process.argv.includes("--force") });
      const d = r.data;
      const counts = {};
      if (d) for (const a of [...(d.agents || []), ...(d.subagents || [])]) counts[a.status] = (counts[a.status] || 0) + 1;
      console.log("Gemini · fonte " + (r.kind || "-") + " · " + JSON.stringify(counts) + (r.skipped ? " · não publicado (" + r.reason + ")" : r.changed ? " · agents-status.json atualizado" : " · sem mudanças"));
    }
  } catch (e) {
    console.error("[gemini-sync] " + ((e && e.message) || e));
    process.exit(1);
  }
}
