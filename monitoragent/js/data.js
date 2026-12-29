// Dados: merge de agents-definitions.json + agents-status.json, normalização do payload,
// regra de 1 minuto done -> idle, polling, agendamento e leitura de JSON local.
import { DONE_GRACE_MS } from "./constants.js";
import { state, els } from "./state.js";
import { normStatus, normRole, clampProgress, optText, inheritModel, parseTime } from "./formatters.js";
import { soundFX } from "./sound.js";
import { fetchFinalSignal, observeFinalSignal, resetCelebration } from "./celebration.js";
import { stopRobotSpeech } from "./robot-voice.js";
import { toast, renderMission, renderCards, updateLive, setDemoButtons } from "./ui.js";

export function normalizePayload(raw) {
  if (!raw || typeof raw !== "object") throw new Error("JSON inválido");
  const list = Array.isArray(raw) ? raw : (raw.agents || raw.agentes || []);
  if (!Array.isArray(list)) throw new Error("O JSON precisa ter uma lista \"agents\".");
  const missionSrc = raw.mission || raw.missao || {};
  const agents = list.map((a, i) => {
    const id = String(a.id ?? a.name ?? ("agente-" + (i + 1)));
    return {
      id,
      name: String(a.name || a.nome || id),
      role: normRole(a.role || a.papel),
      status: normStatus(a.status),
      mainTask: String(a.mainTask || a.tarefaPrincipal || a.task || ""),
      currentStep: String(a.currentStep || a.passoAtual || a.step || ""),
      startedAt: a.startedAt ?? a.horaIniciada ?? null,
      finishedAt: a.finishedAt ?? a.horaFinalizada ?? null,
      progress: clampProgress(a.progress ?? a.progresso ?? 0),
      parentId: a.parentId == null || a.parentId === "" ? null : String(a.parentId),
      model: optText(a.model ?? a.modelo),
      agentAlias: optText(a.agentAlias ?? a.modelAlias ?? a.apelidoModelo),
      effort: optText(a.effort),
      steps: Array.isArray(a.steps) ? a.steps.map((st) => ({
        name: String(st.name || st.nome || st.title || "Passo"),
        status: normStatus(st.status),
        startedAt: st.startedAt ?? null,
        finishedAt: st.finishedAt ?? null,
      })) : [],
    };
  });
  const mission = {
    title: String(missionSrc.title || missionSrc.titulo || raw.mainTask || raw.tarefaPrincipal || "Missão dos agentes"),
    description: String(missionSrc.description || missionSrc.descricao || ""),
    startedAt: missionSrc.startedAt ?? raw.startedAt ?? null,
    finishedAt: missionSrc.finishedAt ?? raw.finishedAt ?? null,
    progress: missionSrc.progress ?? missionSrc.progresso ?? raw.progress,
  };
  if (mission.progress == null) {
    mission.progress = agents.length ? Math.round(agents.reduce((s, a) => s + a.progress, 0) / agents.length) : 0;
  }
  mission.progress = clampProgress(mission.progress);
  return { updatedAt: raw.updatedAt || null, mission, agents };
}

// done (verde) por 60 s após finishedAt; depois idle (cinza), preservando horários e último passo.
export function applyDoneGrace(agent, now) {
  if (agent.status !== "done" || !agent.finishedAt) return agent;
  const end = parseTime(agent.finishedAt);
  if (end && now - end.getTime() >= DONE_GRACE_MS) agent.status = "idle";
  return agent;
}

export function statusEntryId(a) {
  return String(a.agentId ?? a.id ?? a.name ?? "");
}

// Junta agents-definitions.json (agentes predefinidos) com agents-status.json (status dinâmico + extras).
export function mergeDefinitions(defs, status) {
  if (!defs || !Array.isArray(defs.agents) || !defs.agents.length) return status;
  const st = status && typeof status === "object" ? status : {};
  const entries = Array.isArray(st.agents) ? st.agents : [];
  const byId = new Map();
  for (const e of entries) byId.set(statusEntryId(e), e);
  const defIds = new Set(defs.agents.map((d) => String(d.id)));
  const merged = defs.agents.map((d) => {
    const e = byId.get(String(d.id)) || {};
    return {
      id: String(d.id),
      name: d.name || d.id,
      role: d.role || "agent",
      status: e.status || "idle",
      mainTask: e.mainTask || d.description || "",
      currentStep: e.currentStep || "Inativo",
      startedAt: e.startedAt ?? null,
      finishedAt: e.finishedAt ?? null,
      progress: e.progress ?? 0,
      parentId: d.parentId ?? null,
      steps: Array.isArray(e.steps) ? e.steps : [],
      description: d.description || "",
      sourceFile: d.sourceFile || "",
      // status de execução sobrescreve; se não trouxer, herda o padrão de agents-definitions.json
      ...inheritModel(d, e),
    };
  });
  const extras = Array.isArray(st.subagents) ? st.subagents : [];
  for (const x of extras) {
    const key = [x.agentType, x.parentId, x.id].map((k) => (k == null ? "" : String(k))).find((k) => defIds.has(k));
    const d = key ? defs.agents.find((dd) => String(dd.id) === key) : {};
    merged.push({ ...x, id: x.id ?? x.agentId, ...inheritModel(d || {}, x) });
  }
  if (!Array.isArray(st.subagents)) {
    for (const e of entries) if (!defIds.has(statusEntryId(e))) merged.push({ ...e, id: e.id ?? e.agentId });
  }
  return { updatedAt: st.updatedAt || null, mission: st.mission || {}, agents: merged };
}

export function applyData(raw, source, finalSignal = null) {
  const mergedRaw = state.demo ? raw : mergeDefinitions(state.definitions, raw);
  const data = normalizePayload(mergedRaw);
  const now = Date.now();
  if (!state.demo) data.agents.forEach((a) => applyDoneGrace(a, now));
  if (!state.demo) state.lastStatusRaw = raw;
  state.data = data;
  state.agents = data.agents;
  state.source = source || state.source;
  state.lastFetch = new Date();
  if (state.selectedId && !state.agents.some((a) => a.id === state.selectedId)) state.selectedId = null;
  renderMission();
  renderCards();
  if (window.MonitorScene) window.MonitorScene.sync(state.agents);
  const finalDone = finalSignal ? observeFinalSignal(finalSignal, state.agents) : false;
  soundFX.onAgentsUpdate(state.agents, { finalDone });
  updateLive();
}

function buildAllIdlePayload() {
  const baseAgents = (state.definitions && Array.isArray(state.definitions.agents))
    ? state.definitions.agents
    : state.agents;
  return {
    mission: {
      title: "Monitoramento parado",
      description: "Todos os agentes foram colocados em repouso. Clique em Retomar monitoramento para voltar ao vivo.",
      progress: 0,
      startedAt: null,
      finishedAt: null,
    },
    agents: baseAgents.map((a) => ({
      id: a.id,
      status: "idle",
      mainTask: "",
      currentStep: "",
      startedAt: null,
      finishedAt: null,
    })),
  };
}

export function setMonitoringStopped(stopped) {
  state.monitoringStopped = Boolean(stopped);
  try {
    localStorage.setItem("kcm-monitor-stopped", state.monitoringStopped ? "1" : "0");
  } catch (e) { /* ignora */ }
  resetCelebration(true);
  if (state.monitoringStopped) {
    stopRobotSpeech();
    state.demo = false;
    state.localLock = false;
    state.lastStatusRaw = null;
    clearInterval(state.timer);
    state.timer = null;
    applyData(buildAllIdlePayload(), "monitoramento parado");
  } else {
    state.localLock = false;
    poll();
    schedule();
  }
}

export async function poll() {
  if (state.demo || state.localLock) return;
  try {
    try {
      const dres = await fetch("agents-definitions.json?t=" + Date.now(), { cache: "no-store" });
      if (dres.ok) state.definitions = await dres.json();
    } catch (e) { /* sem definições: usa só o status */ }
    if (state.monitoringStopped) {
      applyData(buildAllIdlePayload(), "monitoramento parado");
      return;
    }
    const finalPromise = fetchFinalSignal();
    const res = await fetch("agents-status.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const raw = await res.json();
    const finalSignal = await finalPromise;
    const celebrationSignal = !state.monitoringStopped && !state.demo && !state.localLock ? finalSignal : null;
    applyData(raw, state.definitions ? "agents-definitions.json + agents-status.json" : "agents-status.json", celebrationSignal);
  } catch (err) {
    els.liveState.classList.add("error");
    els.liveText.textContent = "Sem leitura do JSON";
    if (!state.data) {
      toast("Não consegui ler agents-status.json. Abra pelo servidor local ou use “Carregar JSON local”.");
    }
  }
}

export function schedule() {
  clearInterval(state.timer);
  state.timer = null;
  if (!state.monitoringStopped && state.intervalMs > 0 && !state.demo) {
    state.timer = setInterval(poll, state.intervalMs);
  }
  updateLive();
}

export function readFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const raw = JSON.parse(String(reader.result));
      resetCelebration(true);
      state.demo = false;
      state.localLock = true;
      setDemoButtons(false);
      applyData(raw, file.name);
      toast("JSON local carregado: " + file.name);
    } catch (e) {
      toast("Arquivo JSON inválido.");
    }
  };
  reader.readAsText(file, "utf-8");
}
