// Interface: missão, cards laterais, filtros multi-select, busca, inspetor, toast, badge ao vivo e botões da demo.
import { STATUS, ROLE } from "./constants.js";
import { state, els } from "./state.js";
import {
  fmtTime, elapsedText, escapeHtml, modelSuffix, agentHeading, modelText, effortOf,
} from "./formatters.js";

export function toast(msg) {
  els.toast.hidden = false;
  els.toast.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { els.toast.hidden = true; }, 3200);
}

export function counts(agents) {
  const c = { idle: 0, working: 0, done: 0, waiting: 0, waiting_user: 0 };
  for (const a of agents) c[a.status] = (c[a.status] || 0) + 1;
  return c;
}

export function matchesStatus(status) {
  if (state.filters.size === 0) return true;
  if (state.filters.has("waiting") && (status === "waiting" || status === "waiting_user")) return true;
  return state.filters.has(status);
}

export function matchesFilter(agent) {
  return matchesStatus(agent.status);
}

export function matchesQuery(agent) {
  const q = state.query.trim().toLowerCase();
  if (!q) return true;
  const blob = [agent.id, agent.name, agent.mainTask, agent.currentStep, agent.model, agent.agentAlias, agent.effort, ROLE[agent.role], STATUS[agent.status].label]
    .join(" ").toLowerCase();
  return blob.includes(q);
}

export function syncFilterButtons() {
  const isAll = state.filters.size === 0;
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    const f = btn.getAttribute("data-filter");
    const active = f === "all" ? isAll : state.filters.has(f);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

export function toggleFilter(filter) {
  if (filter === "all") {
    state.filters.clear();
  } else if (state.filters.has(filter)) {
    state.filters.delete(filter);
  } else {
    state.filters.add(filter);
  }
  syncFilterButtons();
  renderCards();
  if (window.MonitorScene) window.MonitorScene.highlightFilter();
}

export function renderMission() {
  const m = state.data ? state.data.mission : null;
  if (!m) return;
  document.getElementById("missionTitle").textContent = m.title;
  document.getElementById("missionDesc").textContent = m.description || "";
  document.getElementById("missionBar").style.width = m.progress + "%";
  document.getElementById("missionPct").textContent = m.progress + "%";
  document.getElementById("missionBarWrap").setAttribute("aria-valuenow", String(m.progress));
  document.getElementById("missionStart").textContent = fmtTime(m.startedAt);
  const endLabel = document.getElementById("missionEndLabel");
  const endEl = document.getElementById("missionEnd");
  if (m.finishedAt) {
    endLabel.textContent = "Hora finalizada";
    endEl.textContent = fmtTime(m.finishedAt);
  } else {
    endLabel.textContent = "Tempo decorrido";
    endEl.textContent = m.startedAt ? elapsedText(m.startedAt, null) + " · em andamento" : "em andamento";
  }
  const c = counts(state.agents);
  document.getElementById("cntWorking").textContent = String(c.working);
  document.getElementById("cntWaiting").textContent = String(c.waiting + c.waiting_user);
  document.getElementById("cntDone").textContent = String(c.done);
  document.getElementById("cntIdle").textContent = String(c.idle);
  document.getElementById("agentCount").textContent = String(state.agents.length);
  const lu = document.getElementById("lastUpdate");
  lu.textContent = state.lastFetch ? state.lastFetch.toLocaleTimeString("pt-BR") : "—";
}

export function cardHtml(a) {
  const st = STATUS[a.status];
  const end = a.finishedAt ? fmtTime(a.finishedAt) : (a.startedAt ? "em andamento · " + elapsedText(a.startedAt, null) : "—");
  return (
    '<button type="button" class="card ' + a.status + (state.selectedId === a.id ? " selected" : "") + '" data-id="' + escapeHtml(a.id) + '">' +
      '<div class="card-top"><div><div class="card-name">' + escapeHtml(a.name) + (modelSuffix(a) ? '<span class="model-tag">' + escapeHtml(modelSuffix(a)) + '</span>' : '') + '</div><div class="card-role">' + escapeHtml(ROLE[a.role]) + " · " + escapeHtml(a.id) + '</div></div>' +
      '<span class="badge ' + a.status + '">' + escapeHtml(st.label) + "</span></div>" +
      "<p><strong>Tarefa principal:</strong> " + escapeHtml(a.mainTask || "—") + "</p>" +
      '<p class="step"><strong>Passo:</strong> ' + escapeHtml(a.currentStep || "—") + "</p>" +
      '<div class="mini"><i style="width:' + a.progress + '%"></i></div>' +
      '<div class="meta"><span>Início: ' + escapeHtml(fmtTime(a.startedAt)) + "</span><span>" + a.progress + "%</span></div>" +
      '<div class="meta"><span>Fim: ' + escapeHtml(end) + "</span></div>" +
      (modelText(a) ? '<div class="meta model-meta"><span>Modelo: ' + escapeHtml(modelText(a)) + "</span>" + (effortOf(a) ? "<span>Effort: " + escapeHtml(effortOf(a)) + "</span>" : "") + "</div>" : (effortOf(a) ? '<div class="meta model-meta"><span>Effort: ' + escapeHtml(effortOf(a)) + "</span></div>" : "")) +
    "</button>"
  );
}


export function renderCards() {
  const visible = state.agents.filter((a) => matchesFilter(a) && matchesQuery(a));
  if (!visible.length) {
    els.cards.innerHTML = '<div class="empty">Nenhum agente neste filtro.</div>';
  } else {
    els.cards.innerHTML = visible.map(cardHtml).join("");
  }
  renderInspector();
}

export function renderInspector() {
  const a = state.agents.find((x) => x.id === state.selectedId);
  if (!a) {
    els.inspector.hidden = true;
    return;
  }
  els.inspector.hidden = false;
  els.inspName.textContent = agentHeading(a);
  const steps = a.steps.length
    ? '<ul class="steps">' + a.steps.map((st) => (
        '<li class="' + st.status + '"><i></i><div>' + escapeHtml(st.name) +
        "<small>" + escapeHtml(STATUS[st.status].label) + " · início " + escapeHtml(fmtTime(st.startedAt)) +
        " · fim " + escapeHtml(st.finishedAt ? fmtTime(st.finishedAt) : "—") + "</small></div></li>"
      )).join("") + "</ul>"
    : '<p class="step">Sem lista de passos.</p>';
  els.inspBody.innerHTML =
    '<div class="kv">' +
      "<span>ID</span><b>" + escapeHtml(a.id) + "</b>" +
      "<span>Papel</span><b>" + escapeHtml(ROLE[a.role]) + "</b>" +
      "<span>Status</span><b>" + escapeHtml(STATUS[a.status].label) + "</b>" +
      "<span>Tarefa principal</span><b>" + escapeHtml(a.mainTask || "—") + "</b>" +
      "<span>Passo em que está</span><b>" + escapeHtml(a.currentStep || "—") + "</b>" +
      "<span>Hora iniciada</span><b>" + escapeHtml(fmtTime(a.startedAt)) + "</b>" +
      "<span>Hora finalizada</span><b>" + escapeHtml(a.finishedAt ? fmtTime(a.finishedAt) : (a.startedAt ? "em andamento" : "—")) + "</b>" +
      "<span>Duração</span><b>" + escapeHtml(a.startedAt ? elapsedText(a.startedAt, a.finishedAt) : "—") + "</b>" +
      "<span>Progresso</span><b>" + a.progress + "%</b>" +
      "<span>Superior</span><b>" + escapeHtml(a.parentId || "—") + "</b>" +
      (modelText(a) ? "<span>Modelo</span><b>" + escapeHtml(modelText(a)) + "</b>" : "") +
      (effortOf(a) ? "<span>Effort</span><b>" + escapeHtml(effortOf(a)) + "</b>" : "") +
    "</div>" + steps;
}

export function selectAgent(id, focus) {
  state.selectedId = id;
  renderCards();
  if (focus && window.MonitorScene) window.MonitorScene.focusAgent(id);
  if (window.MonitorScene) window.MonitorScene.markSelected(id);
}

export function syncMonitorButton() {
  const btn = document.getElementById("btnToggleMonitor");
  if (!btn) return;
  btn.textContent = state.monitoringStopped ? "Retomar monitoramento" : "Parar monitoramento";
  btn.setAttribute("aria-pressed", String(state.monitoringStopped));
  btn.classList.toggle("active", state.monitoringStopped);
}

export function updateLive() {
  els.liveState.classList.remove("paused", "demo", "error");
  if (state.monitoringStopped) {
    els.liveState.classList.add("paused");
    els.liveText.textContent = "Monitoramento parado";
  } else if (state.demo) {
    els.liveState.classList.add("demo");
    els.liveText.textContent = "Demo ao vivo";
  } else if (state.intervalMs === 0) {
    els.liveState.classList.add("paused");
    els.liveText.textContent = "Pausado";
  } else if (state.localLock) {
    els.liveText.textContent = "JSON local";
  } else {
    els.liveText.textContent = "Ao vivo · " + state.source;
  }
  syncMonitorButton();
}

export function setDemoButtons(on) {
  document.getElementById("btnDemo").classList.toggle("on", on);
  document.getElementById("btnDemo").textContent = on ? "Parar Demo" : "Simular Ao Vivo (Demo)";
  document.getElementById("btnAddDemo").hidden = !on;
  document.getElementById("btnRemoveDemo").hidden = !on;
}
