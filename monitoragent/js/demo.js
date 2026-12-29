// Simulador "Ao Vivo (Demo)": liga/desliga a simulação, avança os estados e adiciona/remove agentes demo.
import { DEMO_NAMES, DEMO_STATUSES } from "./constants.js";
import { state } from "./state.js";
import { toast, setDemoButtons } from "./ui.js";
import { applyData, poll, schedule } from "./data.js";
import { resetCelebration } from "./celebration.js";

export function cloneData() {
  return JSON.parse(JSON.stringify(state.data || { mission: { title: "Demo" }, agents: [] }));
}

export function startDemo() {
  resetCelebration(true);
  state.demo = true;
  state.localLock = false;
  state.demoTick = 0;
  setDemoButtons(true);
  schedule();
  if (!state.data) {
    applyData({ mission: { title: "Simulação de agentes", startedAt: new Date().toISOString(), progress: 10 }, agents: [] }, "demo");
  }
  toast("Demo ligada. Os estados mudam sozinhos e você pode adicionar agentes.");
  demoStep();
}

export function stopDemo() {
  resetCelebration(true);
  state.demo = false;
  setDemoButtons(false);
  schedule();
  poll();
}

export function demoStep() {
  if (!state.demo || !state.data) return;
  state.demoTick++;
  const data = cloneData();
  const pool = data.agents.filter((a) => a.role !== "orchestrator");
  if (pool.length) {
    const a = pool[state.demoTick % pool.length];
    const order = ["idle", "working", "waiting", "working", "waiting_user", "done"];
    const next = order[state.demoTick % order.length];
    a.status = next;
    if (next === "working") {
      a.progress = Math.min(96, (a.progress || 10) + 8);
      a.currentStep = a.currentStep || "Executando passo";
      if (!a.startedAt) a.startedAt = new Date().toISOString();
      a.finishedAt = null;
    } else if (next === "done") {
      a.progress = 100;
      a.finishedAt = new Date().toISOString();
      a.currentStep = "Trabalho finalizado";
    } else if (next === "idle") {
      a.finishedAt = null;
    } else {
      a.finishedAt = null;
      a.currentStep = next === "waiting_user" ? "Aguardando resposta do usuário" : "Aguardando dependência";
    }
  }
  const avg = data.agents.length ? Math.round(data.agents.reduce((s, a) => s + (a.progress || 0), 0) / data.agents.length) : 0;
  data.mission = data.mission || {};
  data.mission.progress = avg;
  applyData(data, "demo");
}

export function addDemoAgent() {
  if (!state.demo) startDemo();
  const data = cloneData();
  const spec = DEMO_NAMES[(state.demoSeq - 1) % DEMO_NAMES.length];
  const n = state.demoSeq++;
  const orch = data.agents.find((a) => a.role === "orchestrator");
  const status = DEMO_STATUSES[n % DEMO_STATUSES.length];
  data.agents.push({
    id: "demo-" + n,
    name: spec[0] + " " + n,
    role: spec[1],
    status,
    mainTask: spec[2],
    currentStep: spec[3],
    startedAt: new Date(Date.now() - n * 60000).toISOString(),
    finishedAt: status === "done" ? new Date().toISOString() : null,
    progress: status === "done" ? 100 : status === "idle" ? 0 : 20 + (n * 7) % 70,
    parentId: spec[1] === "orchestrator" ? null : (orch ? orch.id : null),
    steps: [
      { name: "Preparar contexto", status: "done", startedAt: new Date(Date.now() - 120000).toISOString(), finishedAt: new Date(Date.now() - 60000).toISOString() },
      { name: spec[3], status, startedAt: new Date().toISOString(), finishedAt: null },
    ],
  });
  applyData(data, "demo");
  if (window.MonitorScene) window.MonitorScene.frameAll(true);
}

export function removeDemoAgent() {
  const data = cloneData();
  const idx = [...data.agents].map((a, i) => [a, i]).reverse().find(([a]) => a.role !== "orchestrator");
  if (!idx) { toast("Não há agente para remover."); return; }
  data.agents.splice(idx[1], 1);
  applyData(data, "demo");
  if (window.MonitorScene) window.MonitorScene.frameAll(true);
}
