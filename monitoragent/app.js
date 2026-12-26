(() => {
  "use strict";

  const STATUS = {
    idle: { label: "Inativo", color: "#6b7280", hex: 0x6b7280 },
    working: { label: "Trabalhando", color: "#f97316", hex: 0xf97316 },
    done: { label: "Concluído", color: "#22c55e", hex: 0x22c55e },
    waiting: { label: "Aguardando", color: "#a855f7", hex: 0xa855f7 },
    waiting_user: { label: "Aguardando usuário", color: "#eab308", hex: 0xeab308 },
  };
  const ROLE = { orchestrator: "Orquestrador", subagent: "Subagente", agent: "Agente" };

  const state = {
    data: null,
    agents: [],
    filter: "all",
    query: "",
    selectedId: null,
    intervalMs: 2000,
    timer: null,
    lastFetch: null,
    source: "arquivo",
    demo: false,
    definitions: null,
    lastStatusRaw: null,
    demoTick: 0,
    demoSeq: 1,
    localLock: false,
    webgl: false,
    view: "podium",
  };

  const VIEW_KEY = "kcm-monitor-view";
  const VIEWS = ["podium", "wall", "arena"];
  const VIEW_LABEL = { podium: "Pódio", wall: "Parede", arena: "Arena" };
  function readSavedView() {
    try {
      const q = new URLSearchParams(location.search).get("view");
      if (VIEWS.includes(q)) return q;
    } catch (e) { /* sem URL */ }
    try {
      const v = localStorage.getItem(VIEW_KEY);
      if (VIEWS.includes(v)) return v;
    } catch (e) { /* localStorage indisponível */ }
    return "podium";
  }
  state.view = readSavedView();

  function refreshViewButtons() {
    document.querySelectorAll(".view-switch [data-view]").forEach((b) => {
      const on = b.getAttribute("data-view") === state.view;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

  const els = {
    scene: document.getElementById("scene"),
    labels: document.getElementById("labels"),
    cards: document.getElementById("cards"),
    search: document.getElementById("search"),
    filters: document.getElementById("filters"),
    inspector: document.getElementById("inspector"),
    inspName: document.getElementById("inspName"),
    inspBody: document.getElementById("inspBody"),
    toast: document.getElementById("toast"),
    fallback: document.getElementById("fallback"),
    interval: document.getElementById("interval"),
    liveState: document.getElementById("liveState"),
    liveText: document.getElementById("liveText"),
    fileInput: document.getElementById("fileInput"),
  };

  function toast(msg) {
    els.toast.hidden = false;
    els.toast.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { els.toast.hidden = true; }, 3200);
  }

  function normStatus(s) {
    const v = String(s || "idle").toLowerCase().trim();
    if (v === "waiting-user" || v === "waitinguser" || v === "awaiting_user") return "waiting_user";
    if (v === "completed" || v === "finished" || v === "success") return "done";
    if (v === "running" || v === "in_progress" || v === "busy") return "working";
    if (STATUS[v]) return v;
    return "idle";
  }

  function normRole(r) {
    const v = String(r || "agent").toLowerCase();
    if (v === "orchestrator" || v === "orquestrador") return "orchestrator";
    if (v === "subagent" || v === "subagente" || v === "sub-agent") return "subagent";
    return "agent";
  }

  function parseTime(value) {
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

  function fmtTime(value) {
    if (value == null || value === "") return "—";
    const d = parseTime(value);
    if (!d) return String(value);
    const raw = String(value);
    const hasDate = /\d{4}-\d{2}-\d{2}/.test(raw) || /\d{2}\/\d{2}\/\d{4}/.test(raw);
    const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    if (!hasDate && /^\d{2}:\d{2}/.test(raw.trim())) return time;
    return d.toLocaleDateString("pt-BR") + " " + time;
  }

  function fmtDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) ms = 0;
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return (h > 0 ? pad(h) + ":" : "") + pad(m) + ":" + pad(s);
  }

  function elapsedText(start, end) {
    const a = parseTime(start);
    if (!a) return "—";
    const b = end ? parseTime(end) : new Date();
    if (!b) return "—";
    return fmtDuration(b.getTime() - a.getTime());
  }

  function clampProgress(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(100, Math.round(v)));
  }

  function normalizePayload(raw) {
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

  function counts(agents) {
    const c = { idle: 0, working: 0, done: 0, waiting: 0, waiting_user: 0 };
    for (const a of agents) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }

  function matchesFilter(agent) {
    if (state.filter === "all") return true;
    if (state.filter === "waiting") return agent.status === "waiting" || agent.status === "waiting_user";
    return agent.status === state.filter;
  }

  function matchesQuery(agent) {
    const q = state.query.trim().toLowerCase();
    if (!q) return true;
    const blob = [agent.id, agent.name, agent.mainTask, agent.currentStep, ROLE[agent.role], STATUS[agent.status].label]
      .join(" ").toLowerCase();
    return blob.includes(q);
  }

  function setFilter(filter) {
    state.filter = filter;
    document.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-filter") === filter);
    });
    renderCards();
    if (window.MonitorScene) window.MonitorScene.highlightFilter();
  }

  function renderMission() {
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

  function cardHtml(a) {
    const st = STATUS[a.status];
    const end = a.finishedAt ? fmtTime(a.finishedAt) : (a.startedAt ? "em andamento · " + elapsedText(a.startedAt, null) : "—");
    return (
      '<button type="button" class="card ' + a.status + (state.selectedId === a.id ? " selected" : "") + '" data-id="' + escapeHtml(a.id) + '">' +
        '<div class="card-top"><div><div class="card-name">' + escapeHtml(a.name) + '</div><div class="card-role">' + escapeHtml(ROLE[a.role]) + " · " + escapeHtml(a.id) + '</div></div>' +
        '<span class="badge ' + a.status + '">' + escapeHtml(st.label) + "</span></div>" +
        "<p><strong>Tarefa principal:</strong> " + escapeHtml(a.mainTask || "—") + "</p>" +
        '<p class="step"><strong>Passo:</strong> ' + escapeHtml(a.currentStep || "—") + "</p>" +
        '<div class="mini"><i style="width:' + a.progress + '%"></i></div>' +
        '<div class="meta"><span>Início: ' + escapeHtml(fmtTime(a.startedAt)) + "</span><span>" + a.progress + "%</span></div>" +
        '<div class="meta"><span>Fim: ' + escapeHtml(end) + "</span></div>" +
      "</button>"
    );
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function renderCards() {
    const visible = state.agents.filter((a) => matchesFilter(a) && matchesQuery(a));
    if (!visible.length) {
      els.cards.innerHTML = '<div class="empty">Nenhum agente neste filtro.</div>';
    } else {
      els.cards.innerHTML = visible.map(cardHtml).join("");
    }
    renderInspector();
  }

  function renderInspector() {
    const a = state.agents.find((x) => x.id === state.selectedId);
    if (!a) {
      els.inspector.hidden = true;
      return;
    }
    els.inspector.hidden = false;
    els.inspName.textContent = a.name;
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
      "</div>" + steps;
  }

  function selectAgent(id, focus) {
    state.selectedId = id;
    renderCards();
    if (focus && window.MonitorScene) window.MonitorScene.focusAgent(id);
    if (window.MonitorScene) window.MonitorScene.markSelected(id);
  }

  const DONE_GRACE_MS = 60 * 1000;

  // done (verde) por 60 s após finishedAt; depois idle (cinza), preservando horários e último passo.
  function applyDoneGrace(agent, now) {
    if (agent.status !== "done" || !agent.finishedAt) return agent;
    const end = parseTime(agent.finishedAt);
    if (end && now - end.getTime() >= DONE_GRACE_MS) agent.status = "idle";
    return agent;
  }

  function statusEntryId(a) {
    return String(a.agentId ?? a.id ?? a.name ?? "");
  }

  // Junta agents-definitions.json (agentes predefinidos) com agents-status.json (status dinâmico + extras).
  function mergeDefinitions(defs, status) {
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
      };
    });
    const extras = Array.isArray(st.subagents) ? st.subagents : [];
    for (const x of extras) merged.push({ ...x, id: x.id ?? x.agentId });
    if (!Array.isArray(st.subagents)) {
      for (const e of entries) if (!defIds.has(statusEntryId(e))) merged.push({ ...e, id: e.id ?? e.agentId });
    }
    return { updatedAt: st.updatedAt || null, mission: st.mission || {}, agents: merged };
  }

  function applyData(raw, source) {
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
    updateLive();
  }

  function updateLive() {
    els.liveState.classList.remove("paused", "demo", "error");
    if (state.demo) {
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
  }

  async function poll() {
    if (state.demo || state.localLock) return;
    try {
      try {
        const dres = await fetch("agents-definitions.json?t=" + Date.now(), { cache: "no-store" });
        if (dres.ok) state.definitions = await dres.json();
      } catch (e) { /* sem definições: usa só o status */ }
      const res = await fetch("agents-status.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const raw = await res.json();
      applyData(raw, state.definitions ? "agents-definitions.json + agents-status.json" : "agents-status.json");
    } catch (err) {
      els.liveState.classList.add("error");
      els.liveText.textContent = "Sem leitura do JSON";
      if (!state.data) {
        toast("Não consegui ler agents-status.json. Abra pelo servidor local ou use “Carregar JSON local”.");
      }
    }
  }

  function schedule() {
    clearInterval(state.timer);
    state.timer = null;
    if (state.intervalMs > 0 && !state.demo) {
      state.timer = setInterval(poll, state.intervalMs);
    }
    updateLive();
  }

  function readFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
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

  function setDemoButtons(on) {
    document.getElementById("btnDemo").classList.toggle("on", on);
    document.getElementById("btnDemo").textContent = on ? "Parar Demo" : "Simular Ao Vivo (Demo)";
    document.getElementById("btnAddDemo").hidden = !on;
    document.getElementById("btnRemoveDemo").hidden = !on;
  }

  const DEMO_NAMES = [
    ["Subagente i18n", "subagent", "Traduzir textos do formulário", "Revisando es-ES"],
    ["Subagente E-mail", "subagent", "Template de e-mail de contato", "Montando versão HTML"],
    ["Agente Cache", "agent", "Cache multi-tier do bloqueio", "Gravando contadores"],
    ["Agente Acessibilidade", "agent", "Revisar contraste e teclado", "Checando foco visível"],
    ["Orquestrador QA", "orchestrator", "Coordenar testes finais", "Distribuindo cenários"],
    ["Subagente Logs", "subagent", "Logs do envio de contato", "Conferindo correlação"],
    ["Agente Privacidade", "agent", "Checagem LGPD do formulário", "Validando retenção"],
    ["Subagente Protótipo", "subagent", "Ajustar tela protótipo", "Alinhando categorias"],
  ];
  const DEMO_STATUSES = ["working", "done", "waiting", "waiting_user", "idle"];

  function cloneData() {
    return JSON.parse(JSON.stringify(state.data || { mission: { title: "Demo" }, agents: [] }));
  }

  function startDemo() {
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

  function stopDemo() {
    state.demo = false;
    setDemoButtons(false);
    schedule();
    poll();
  }

  function demoStep() {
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

  function addDemoAgent() {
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

  function removeDemoAgent() {
    const data = cloneData();
    const idx = [...data.agents].map((a, i) => [a, i]).reverse().find(([a]) => a.role !== "orchestrator");
    if (!idx) { toast("Não há agente para remover."); return; }
    data.agents.splice(idx[1], 1);
    applyData(data, "demo");
    if (window.MonitorScene) window.MonitorScene.frameAll(true);
  }

  // ---------- 3D ----------
  function roundedBoxGeometry(w, h, d, r, seg) {
    const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
    const pos = geo.attributes.position;
    const hw = Math.max(0, w / 2 - r);
    const hh = Math.max(0, h / 2 - r);
    const hd = Math.max(0, d / 2 - r);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const cx = THREE.MathUtils.clamp(v.x, -hw, hw);
      const cy = THREE.MathUtils.clamp(v.y, -hh, hh);
      const cz = THREE.MathUtils.clamp(v.z, -hd, hd);
      let dx = v.x - cx, dy = v.y - cy, dz = v.z - cz;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-6) {
        dx = dx / len * r; dy = dy / len * r; dz = dz / len * r;
        pos.setXYZ(i, cx + dx, cy + dy, cz + dz);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function glowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.28, "rgba(255,255,255,0.55)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function floorTexture() {
    const size = 1024;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size / 2);
    grd.addColorStop(0, "#14203a");
    grd.addColorStop(0.55, "#0b1224");
    grd.addColorStop(1, "#060814");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    g.strokeStyle = "rgba(94, 234, 212, 0.10)";
    g.lineWidth = 1;
    for (let i = 0; i <= 48; i++) {
      const p = (i / 48) * size;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, size); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(size, p); g.stroke();
    }
    for (let r = 36; r < 520; r += 42) {
      g.beginPath();
      g.strokeStyle = r % 84 === 0 ? "rgba(103, 232, 249, 0.28)" : "rgba(167, 139, 250, 0.16)";
      g.lineWidth = r % 84 === 0 ? 2 : 1;
      g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function createScene() {
    if (!window.THREE) {
      els.fallback.hidden = false;
      document.getElementById("fallbackText").textContent = "A biblioteca Three.js local não carregou.";
      return;
    }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch (e) {
      els.fallback.hidden = false;
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    els.scene.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070914);
    scene.fog = new THREE.FogExp2(0x070914, 0.018);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 400);
    const glow = glowTexture();

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x243044, 1.25));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(6, 12, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x67e8f9, 0.45);
    rim.position.set(-8, 6, -6);
    scene.add(rim);
    const warm = new THREE.PointLight(0xf97316, 8, 28, 2);
    warm.position.set(0, 4.5, 2);
    scene.add(warm);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(70, 80),
      new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.85, metalness: 0.15 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const horizon = new THREE.Mesh(
      new THREE.RingGeometry(18, 18.25, 96),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    horizon.rotation.x = -Math.PI / 2;
    horizon.position.y = 0.02;
    scene.add(horizon);

    const particlesGeo = new THREE.BufferGeometry();
    const pCount = 420;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 70;
      pPos[i * 3 + 1] = Math.random() * 16 + 0.4;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    particlesGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(particlesGeo, new THREE.PointsMaterial({
      color: 0x9be7ff, size: 0.12, map: glow, transparent: true, opacity: 0.7,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(particles);


    // ---------- Cenários por modo ----------
    const scenery = {
      podium: { group: new THREE.Group(), opacity: 0, mats: [] },
      wall: { group: new THREE.Group(), opacity: 0, mats: [] },
      arena: { group: new THREE.Group(), opacity: 0, mats: [] },
    };
    function trackMat(mode, mat, baseOpacity) {
      mat.transparent = true;
      mat.userData.baseOpacity = baseOpacity == null ? (mat.opacity == null ? 1 : mat.opacity) : baseOpacity;
      mat.opacity = 0;
      scenery[mode].mats.push(mat);
      return mat;
    }
    scene.add(scenery.podium.group, scenery.wall.group, scenery.arena.group);

    // Arena: o anel de horizonte existente passa a pertencer ao cenário da arena
    scene.remove(horizon);
    horizon.material = trackMat("arena", horizon.material, 0.35);
    scenery.arena.group.add(horizon);
    for (const rr of [6.2, 9.9, 13.6]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rr, rr + 0.06, 128),
        trackMat("arena", new THREE.MeshBasicMaterial({ color: 0x3b4a6b, side: THREE.DoubleSide }), 0.55)
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      scenery.arena.group.add(ring);
    }

    // Pódio (estilo game dark/sci-fi, inspirado na referência clara)
    const podiumParts = {};
    {
      const g = scenery.podium.group;
      const px = -9.6;
      const slabMat = () => trackMat("podium", new THREE.MeshStandardMaterial({ color: 0x1a2236, roughness: 0.55, metalness: 0.35 }), 1);
      const edgeMat = (col, op) => trackMat("podium", new THREE.MeshBasicMaterial({ color: col }), op);

      const base = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.42, 7.2), slabMat());
      base.position.set(px, 0.21, 0.2);
      g.add(base);
      const baseEdge = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.06, 7.3), edgeMat(0x67e8f9, 0.85));
      baseEdge.position.set(px, 0.4, 0.2);
      g.add(baseEdge);

      const top = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.2, 4.0), trackMat("podium", new THREE.MeshStandardMaterial({ color: 0x232d45, roughness: 0.45, metalness: 0.4 }), 1));
      top.position.set(px, 0.42 + 0.6, 0.2);
      g.add(top);
      podiumParts.topHeight = 1.62;

      const topEdge = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.07, 4.1), edgeMat(0xf97316, 0.9));
      topEdge.position.set(px, 1.6, 0.2);
      g.add(topEdge);

      const band = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.12, 4.04), edgeMat(0x67e8f9, 0.7));
      band.position.set(px, 1.05, 0.2);
      g.add(band);

      const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 2.2), slabMat());
      step.position.set(px + 2.9, 0.42 + 0.15, 1.2);
      g.add(step);

      const glowPad = new THREE.Mesh(
        new THREE.CircleGeometry(1.7, 48),
        trackMat("podium", new THREE.MeshBasicMaterial({ color: 0x67e8f9, side: THREE.DoubleSide }), 0.22)
      );
      glowPad.rotation.x = -Math.PI / 2;
      glowPad.position.set(px, 1.635, 0.2);
      g.add(glowPad);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: 0x67e8f9, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      trackMat("podium", halo.material, 0.35);
      halo.scale.set(7, 7, 1);
      halo.position.set(px, 2.4, 0.2);
      g.add(halo);
      podiumParts.halo = halo;

      podiumParts.conveyors = new THREE.Group();
      g.add(podiumParts.conveyors);
      podiumParts.desks = new Map();
      podiumParts.deskRoot = new THREE.Group();
      g.add(podiumParts.deskRoot);
      podiumParts.sig = "";
    }

    function makeDesk() {
      const g = new THREE.Group();
      const bodyMat = trackMat("podium", new THREE.MeshStandardMaterial({ color: 0x4a5878, roughness: 0.45, metalness: 0.3 }), 1);
      const topM = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 0.86), bodyMat);
      topM.position.y = 0.66;
      g.add(topM);
      const legGeo = new THREE.BoxGeometry(0.08, 0.62, 0.08);
      for (const [x, z] of [[-0.52, -0.3], [0.52, -0.3], [-0.52, 0.3], [0.52, 0.3]]) {
        const leg = new THREE.Mesh(legGeo, bodyMat);
        leg.position.set(x, 0.31, z);
        g.add(leg);
      }
      const edge = new THREE.Mesh(new THREE.BoxGeometry(1.27, 0.025, 0.8), trackMat("podium", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.55));
      edge.position.y = 0.615;
      edge.scale.x = 1.16;
      g.add(edge);
      const cubeMat = trackMat("podium", new THREE.MeshStandardMaterial({
        color: 0x6b7280, emissive: 0x6b7280, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.2,
      }), 0.92);
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), cubeMat);
      cube.position.y = 0.98;
      cube.rotation.y = Math.PI / 5;
      g.add(cube);
      const cubeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: 0x6b7280, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      trackMat("podium", cubeGlow.material, 0.5);
      cubeGlow.scale.set(1.3, 1.3, 1);
      cubeGlow.position.y = 1.0;
      g.add(cubeGlow);
      return { group: g, cube, cubeGlow, edge };
    }

    function rebuildPodiumScenery() {
      const info = layoutInfo;
      if (!info || info.mode !== "podium") return;
      const sig = JSON.stringify([info.desks.map((d) => [d.id, d.x, d.y, d.z]), info.rows]);
      if (sig === podiumParts.sig) return;
      podiumParts.sig = sig;
      // mesinhas
      const wanted = new Set(info.desks.map((d) => d.id));
      for (const [id, desk] of podiumParts.desks) {
        if (!wanted.has(id)) {
          podiumParts.deskRoot.remove(desk.group);
          podiumParts.desks.delete(id);
        }
      }
      for (const d of info.desks) {
        let desk = podiumParts.desks.get(d.id);
        if (!desk) {
          desk = makeDesk();
          podiumParts.desks.set(d.id, desk);
          podiumParts.deskRoot.add(desk.group);
        }
        desk.group.position.set(d.x, d.y, d.z);
      }
      // esteiras por fileira
      while (podiumParts.conveyors.children.length) {
        podiumParts.conveyors.remove(podiumParts.conveyors.children[0]);
      }
      if (info.desks.length) {
        const xs = info.desks.map((d) => d.x);
        const minX = Math.min(...xs) - 1.6;
        const maxX = Math.max(Math.max(...xs) + 1.6, -4.2);
        for (let r = 0; r < info.rows; r++) {
          const z = info.frontZ - r * info.spacingZ;
          const y = r * 0.28;
          const belt = new THREE.Mesh(
            new THREE.BoxGeometry(maxX - minX, 0.06, 0.34),
            trackMat("podium", new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 }), 1)
          );
          belt.position.set((minX + maxX) / 2, y + 0.03, z + 0.15);
          podiumParts.conveyors.add(belt);
          const line = new THREE.Mesh(
            new THREE.BoxGeometry(maxX - minX, 0.02, 0.06),
            trackMat("podium", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.8)
          );
          line.position.set((minX + maxX) / 2, y + 0.07, z + 0.15);
          podiumParts.conveyors.add(line);
          if (r > 0) {
            const riser = new THREE.Mesh(
              new THREE.BoxGeometry(maxX - minX + 0.4, y, 3.6),
              trackMat("podium", new THREE.MeshStandardMaterial({ color: 0x141b2d, roughness: 0.6, metalness: 0.3 }), 1)
            );
            riser.position.set((minX + maxX) / 2, y / 2, z);
            podiumParts.conveyors.add(riser);
          }
        }
      }
    }

    // Parede / arquibancada
    const wallParts = { tiers: new THREE.Group(), sig: "" };
    scenery.wall.group.add(wallParts.tiers);
    function rebuildWallScenery() {
      const info = layoutInfo;
      if (!info || info.mode !== "wall") return;
      const sig = JSON.stringify([info.tiers, info.orchY, info.orchCount]);
      if (sig === wallParts.sig) return;
      wallParts.sig = sig;
      while (wallParts.tiers.children.length) wallParts.tiers.remove(wallParts.tiers.children[0]);
      const slab = () => trackMat("wall", new THREE.MeshStandardMaterial({ color: 0x182033, roughness: 0.55, metalness: 0.35 }), 1);
      for (const t of info.tiers) {
        const h = t.y + 0.12;
        const block = new THREE.Mesh(new THREE.BoxGeometry(t.width, h, 3.9), slab());
        block.position.set(0, h / 2 - 0.12, t.z - 0.2);
        wallParts.tiers.add(block);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(t.width + 0.04, 0.05, 0.08), trackMat("wall", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.75));
        edge.position.set(0, t.y + 0.005, t.z + 1.72);
        wallParts.tiers.add(edge);
      }
      if (info.orchCount) {
        const h = info.orchY + 0.12;
        const w = Math.max(5.2, info.orchCount * 3.4 + 2);
        const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3.8), trackMat("wall", new THREE.MeshStandardMaterial({ color: 0x222c44, roughness: 0.5, metalness: 0.4 }), 1));
        block.position.set(0, h / 2 - 0.12, info.orchZ - 0.2);
        wallParts.tiers.add(block);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, 0.08), trackMat("wall", new THREE.MeshBasicMaterial({ color: 0xf97316 }), 0.85));
        edge.position.set(0, info.orchY + 0.005, info.orchZ + 1.68);
        wallParts.tiers.add(edge);
      }
    }

    function updateScenery(dt, t) {
      for (const mode of VIEWS) {
        const sc = scenery[mode];
        const target = state.view === mode ? 1 : 0;
        sc.opacity += (target - sc.opacity) * Math.min(1, dt * 4.5);
        if (Math.abs(target - sc.opacity) < 0.01) sc.opacity = target;
        sc.group.visible = sc.opacity > 0.005;
        for (const m of sc.mats) m.opacity = m.userData.baseOpacity * sc.opacity;
      }
      if (state.view === "podium") rebuildPodiumScenery();
      if (state.view === "wall") rebuildWallScenery();
      // cubinhos das mesinhas acendem na cor do status
      for (const [id, desk] of podiumParts.desks) {
        const robot = robots.get(id);
        const st = robot ? robot.agent.status : "idle";
        const col = robot ? robot.statusColor : new THREE.Color(STATUS.idle.hex);
        desk.cube.material.emissive.copy(col);
        desk.cube.material.color.copy(col).multiplyScalar(0.8);
        desk.cube.material.emissiveIntensity = st === "idle" ? 0.55 : st === "working" ? 1.5 + Math.sin(t * 5) * 0.4 : 1.15;
        desk.cubeGlow.material.color.copy(col);
        desk.cubeGlow.material.userData.baseOpacity = st === "idle" ? 0.12 : st === "working" ? 0.7 : 0.45;
        desk.cube.rotation.y += dt * (st === "working" ? 1.6 : 0.3);
        desk.group.visible = !robot || !robot.leaving;
      }
      if (podiumParts.halo) podiumParts.halo.material.userData.baseOpacity = 0.28 + Math.sin(t * 1.3) * 0.06;
    }

    const robots = new Map();
    let lastCount = -1;
    const beams = new Map();
    const labelLayer = els.labels;

    const headGeo = roundedBoxGeometry(1.28, 1.02, 1.05, 0.28, 6);
    const visorGeo = roundedBoxGeometry(0.98, 0.62, 0.12, 0.16, 4);
    const torsoGeo = roundedBoxGeometry(0.78, 0.62, 0.58, 0.16, 4);
    const earGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.16, 18);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b3348, roughness: 0.34, metalness: 0.42 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.3, metalness: 0.4 });

    function makeRobot(agent) {
      const root = new THREE.Group();
      root.userData.id = agent.id;

      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.28, 0.18, 6),
        new THREE.MeshStandardMaterial({ color: 0x1b2438, roughness: 0.45, metalness: 0.4, emissive: 0x111827, emissiveIntensity: 0.4 })
      );
      platform.position.y = 0.09;
      platform.rotation.y = Math.PI / 6;
      root.add(platform);

      const rimRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.035, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0x6b7280, emissive: 0x6b7280, emissiveIntensity: 0.6, roughness: 0.3 })
      );
      rimRing.rotation.x = Math.PI / 2;
      rimRing.rotation.z = Math.PI / 6;
      rimRing.position.y = 0.2;
      root.add(rimRing);

      const holo = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.025, 8, 40),
        new THREE.MeshBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.85 })
      );
      holo.rotation.x = Math.PI / 2;
      holo.position.y = 0.28;
      root.add(holo);

      const holo2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.015, 8, 36),
        new THREE.MeshBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.55 })
      );
      holo2.rotation.x = Math.PI / 2;
      holo2.position.y = 0.3;
      root.add(holo2);

      const floater = new THREE.Group();
      floater.position.y = 0.55;
      root.add(floater);

      const torso = new THREE.Mesh(torsoGeo, bodyMat.clone());
      torso.position.y = 0.42;
      floater.add(torso);

      const chest = new THREE.Mesh(
        new THREE.CircleGeometry(0.12, 20),
        new THREE.MeshStandardMaterial({ color: 0x6b7280, emissive: 0x6b7280, emissiveIntensity: 0.8 })
      );
      chest.position.set(0, 0.44, 0.3);
      floater.add(chest);

      function arm(side) {
        const g = new THREE.Group();
        g.position.set(side * 0.48, 0.58, 0);
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), bodyMat);
        g.add(shoulder);
        const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.28, 4, 8), bodyMat);
        upper.position.y = -0.22;
        g.add(upper);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), darkMat);
        hand.position.y = -0.46;
        g.add(hand);
        g.rotation.z = side * 0.35;
        floater.add(g);
        return g;
      }
      const armL = arm(-1);
      const armR = arm(1);

      const head = new THREE.Group();
      head.position.y = 1.18;
      floater.add(head);

      const skull = new THREE.Mesh(headGeo, bodyMat.clone());
      head.add(skull);

      const visor = new THREE.Mesh(visorGeo, new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.2, metalness: 0.6 }));
      visor.position.set(0, 0.02, 0.5);
      head.add(visor);

      const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.2 });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), eyeMat);
      const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), eyeMat.clone());
      eyeL.position.set(-0.23, 0.08, 0.60);
      eyeR.position.set(0.23, 0.08, 0.60);
      head.add(eyeL, eyeR);

      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.022, 8, 18, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35 })
      );
      smile.position.set(0, -0.1, 0.58);
      smile.rotation.z = Math.PI;
      head.add(smile);

      const earMat = bodyMat.clone();
      const earL = new THREE.Mesh(earGeo, earMat);
      const earR = new THREE.Mesh(earGeo, earMat);
      earL.rotation.z = Math.PI / 2;
      earR.rotation.z = Math.PI / 2;
      earL.position.set(-0.72, 0, 0);
      earR.position.set(0.72, 0, 0);
      head.add(earL, earR);

      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 }));
      antenna.position.y = 0.66;
      head.add(antenna);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x6b7280, emissiveIntensity: 0.6 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), bulbMat);
      bulb.position.y = 0.86;
      head.add(bulb);

      const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: 0x6b7280, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      glowSprite.scale.set(2.4, 2.4, 1);
      glowSprite.position.y = 1.3;
      floater.add(glowSprite);

      const badge = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: 0x22c55e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      badge.scale.set(0.55, 0.55, 1);
      badge.position.set(0.55, 1.85, 0.2);
      floater.add(badge);

      let crown = null;
      if (agent.role === "orchestrator") {
        crown = new THREE.Mesh(
          new THREE.TorusGeometry(0.42, 0.035, 8, 28),
          new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.25 })
        );
        crown.rotation.x = Math.PI / 2.4;
        crown.position.y = 0.62;
        head.add(crown);
        root.scale.setScalar(1.18);
        platform.scale.set(1.25, 1.4, 1.25);
      }

      const label = document.createElement("div");
      label.className = "robot-label";
      labelLayer.appendChild(label);

      root.traverse((obj) => { obj.userData.agentId = agent.id; });

      scene.add(root);
      return {
        id: agent.id,
        agent,
        root, floater, head, platform, rimRing, holo, holo2, armL, armR,
        eyeL, eyeR, smile, bulb, chest, glowSprite, badge, crown, label,
        target: new THREE.Vector3(),
        born: performance.now(),
        leaving: false,
        leaveAt: 0,
        phase: Math.random() * Math.PI * 2,
        statusColor: new THREE.Color(STATUS[agent.status].hex),
      };
    }

    function disposeRobot(robot) {
      scene.remove(robot.root);
      robot.label.remove();
      robot.root.traverse((obj) => {
        if (obj.geometry && obj.geometry !== headGeo && obj.geometry !== visorGeo && obj.geometry !== torsoGeo && obj.geometry !== earGeo) {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose && m.dispose());
        }
      });
    }

    function applyStatusLook(robot, status, t) {
      const info = STATUS[status] || STATUS.idle;
      const col = new THREE.Color(info.hex);
      robot.statusColor.lerp(col, 0.08);
      const c = robot.statusColor;
      const idle = status === "idle";
      const working = status === "working";
      const done = status === "done";
      const waiting = status === "waiting" || status === "waiting_user";

      robot.rimRing.material.color.copy(c);
      robot.rimRing.material.emissive.copy(c);
      robot.rimRing.material.emissiveIntensity = idle ? 0.25 : working ? 1.6 : 1.1;
      robot.holo.material.color.copy(c);
      robot.holo2.material.color.copy(c);
      robot.holo.material.opacity = idle ? 0.28 : 0.9;
      robot.chest.material.color.copy(c);
      robot.chest.material.emissive.copy(c);
      robot.chest.material.emissiveIntensity = idle ? 0.2 : 1.3;

      const eyeGlow = idle ? 0.15 : working ? 1.8 : done ? 1.4 : 1.2;
      robot.eyeL.material.emissive.copy(idle ? new THREE.Color(0x9ca3af) : c);
      robot.eyeR.material.emissive.copy(idle ? new THREE.Color(0x9ca3af) : c);
      robot.eyeL.material.color.set(idle ? 0xcbd5e1 : 0xffffff);
      robot.eyeR.material.color.set(idle ? 0xcbd5e1 : 0xffffff);
      robot.eyeL.material.emissiveIntensity = eyeGlow;
      robot.eyeR.material.emissiveIntensity = eyeGlow;
      robot.smile.material.emissive.copy(idle ? new THREE.Color(0x6b7280) : c);
      robot.smile.material.emissiveIntensity = idle ? 0.15 : done ? 1.2 : 0.7;
      robot.smile.scale.setScalar(done ? 1.25 : 1);

      robot.bulb.material.emissive.copy(c);
      robot.glowSprite.material.color.copy(c);
      robot.glowSprite.material.opacity = idle ? 0.05 : working ? 0.38 : 0.22;
      robot.badge.material.opacity = done ? 0.95 : 0;
    }

    function updateLabel(robot) {
      const a = robot.agent;
      const st = STATUS[a.status];
      const compact = robots.size > 12 || state.view === "podium" || state.view === "wall";
      robot.label.className = "robot-label " + a.status + (compact ? " compact" : "") + (state.selectedId === a.id ? " selected" : "");
      robot.label.innerHTML =
        '<div class="ln">' + escapeHtml(a.name) + "</div>" +
        '<div class="lr">' + escapeHtml(ROLE[a.role]) + "</div>" +
        '<div class="ls">' + escapeHtml(st.label) + (a.status === "done" ? " ✓" : "") + "</div>" +
        '<div class="lp">' + escapeHtml(a.currentStep || a.mainTask || "") + "</div>";
    }

    function layoutArena(agents) {
      const orchestrators = agents.filter((a) => a.role === "orchestrator");
      const others = agents.filter((a) => a.role !== "orchestrator");
      const pos = new Map();

      if (orchestrators.length === 1) {
        pos.set(orchestrators[0].id, new THREE.Vector3(0, 0.42, 0));
      } else if (orchestrators.length > 1) {
        const R = Math.max(3.2, orchestrators.length * 1.7);
        orchestrators.forEach((o, i) => {
          const ang = -Math.PI / 2 + (i / orchestrators.length) * Math.PI * 2;
          pos.set(o.id, new THREE.Vector3(Math.cos(ang) * R, 0.42, Math.sin(ang) * R));
        });
      }

      let start = 5.4;
      if (orchestrators.length > 1) start = Math.max(6.2, orchestrators.length * 1.7 + 4.2);
      if (orchestrators.length === 0) start = 0.2;

      let i = 0;
      let ring = 0;
      let radius = start;
      const spacing = 3.35;
      while (i < others.length) {
        const cap = radius < 1 ? 1 : Math.max(6, Math.floor((Math.PI * 2 * radius) / spacing));
        const count = Math.min(cap, others.length - i);
        const offset = -Math.PI / 2 + (ring % 2) * (Math.PI / Math.max(count, 1));
        for (let k = 0; k < count; k++) {
          const ang = offset + (k / count) * Math.PI * 2;
          const ag = others[i++];
          pos.set(ag.id, new THREE.Vector3(Math.cos(ang) * radius, 0, Math.sin(ang) * radius));
        }
        ring++;
        radius += 3.7;
      }
      return pos;
    }


/* ===== Modos de visualização: Pódio / Parede / Arena ===== */

function podiumLayout(orchs, others, pos) {
  const meta = new Map();
  const podiumX = -9.6;
  orchs.forEach((o, i) => {
    pos.set(o.id, new THREE.Vector3(podiumX + (i - (orchs.length - 1) / 2) * 2.6, 1.62, 0.2));
    meta.set(o.id, { row: -1, rows: 1, podium: true });
  });
  const n = others.length;
  const perRow = n <= 6 ? Math.max(n, 1) : Math.ceil(n / Math.ceil(n / 5));
  const rows = Math.ceil(n / perRow) || 1;
  const spacingX = 3.9;
  const spacingZ = 5.0;
  const startX = -4.0;
  const frontZ = rows > 1 ? 2.6 : 0.6;
  const desks = [];
  others.forEach((a, i) => {
    const row = Math.floor(i / perRow); // 0 = frente
    const col = i % perRow;
    const inRow = Math.min(perRow, n - row * perRow);
    const x = startX + col * spacingX + ((perRow - inRow) * spacingX) / 2;
    const z = frontZ - row * spacingZ;
    const y = row * 0.28;
    pos.set(a.id, new THREE.Vector3(x, y, z));
    meta.set(a.id, { row, rows });
    desks.push({ id: a.id, x, y, z: z + 2.15 });
  });
  return { meta, desks, rows, perRow, podiumX, frontZ, spacingZ, startX, spacingX, n };
}

function wallLayout(orchs, others, pos) {
  const meta = new Map();
  const n = others.length;
  // Parede: uma única fila horizontal contínua da esquerda para a direita
  const rows = 1;
  const spacingX = 3.6;
  const rowZ = 1.6;
  const rowY = 0.3;
  const tiers = [];
  orchs.forEach((o, i) => {
    const x = (i - (orchs.length - 1) / 2) * 3.2;
    pos.set(o.id, new THREE.Vector3(x, 1.75, rowZ - 5.0));
    meta.set(o.id, { row: -1, rows, index: i, podium: true });
  });
  others.forEach((a, i) => {
    const x = (i - (n - 1) / 2) * spacingX;
    pos.set(a.id, new THREE.Vector3(x, rowY, rowZ));
    meta.set(a.id, { row: 0, rows, index: i });
  });
  tiers.push({ z: rowZ, y: rowY, width: Math.max(n, 1) * spacingX + 1.6 });
  return { meta, tiers, rows, cols: n, orchZ: rowZ - 5.0, orchY: 1.75, orchCount: orchs.length };
}

    let layoutInfo = { meta: new Map() };

    function layout(agents) {
      const orchestrators = agents.filter((a) => a.role === "orchestrator");
      const others = agents.filter((a) => a.role !== "orchestrator");
      const pos = new Map();
      if (state.view === "podium") {
        layoutInfo = podiumLayout(orchestrators, others, pos);
        layoutInfo.mode = "podium";
        return pos;
      }
      if (state.view === "wall") {
        layoutInfo = wallLayout(orchestrators, others, pos);
        layoutInfo.mode = "wall";
        return pos;
      }
      layoutInfo = { meta: new Map(), mode: "arena" };
      return layoutArena(agents);
    }

    function parentOf(agent, agents) {
      if (agent.role === "orchestrator") return null;
      if (agent.parentId) {
        const p = agents.find((a) => a.id === agent.parentId);
        if (p) return p;
      }
      const orchs = agents.filter((a) => a.role === "orchestrator");
      if (orchs.length === 1) return orchs[0];
      if (orchs.length > 1) {
        const robot = robots.get(agent.id);
        if (!robot) return orchs[0];
        let best = orchs[0];
        let bestD = Infinity;
        for (const o of orchs) {
          const pr = robots.get(o.id);
          if (!pr) continue;
          const d = pr.root.position.distanceTo(robot.root.position);
          if (d < bestD) { bestD = d; best = o; }
        }
        return best;
      }
      return null;
    }

    function makeBeam(fromId, toId) {
      const group = new THREE.Group();
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0, 2, 0), new THREE.Vector3());
      const geo = new THREE.TubeGeometry(curve, 24, 0.025, 6, false);
      const mat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35 });
      const tube = new THREE.Mesh(geo, mat);
      group.add(tube);
      const pulses = [];
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        group.add(s);
        pulses.push(s);
      }
      scene.add(group);
      return { group, tube, curve, pulses, fromId, toId, key: fromId + "->" + toId };
    }

    function refreshBeams(agents) {
      const wanted = new Set();
      for (const a of agents) {
        const p = parentOf(a, agents);
        if (!p || p.id === a.id) continue;
        const key = p.id + "->" + a.id;
        wanted.add(key);
        if (!beams.has(key)) beams.set(key, makeBeam(p.id, a.id));
      }
      for (const [key, beam] of beams) {
        if (!wanted.has(key)) {
          scene.remove(beam.group);
          beam.tube.geometry.dispose();
          beam.tube.material.dispose();
          beams.delete(key);
        }
      }
    }

    function sync(agents) {
      const ids = new Set(agents.map((a) => a.id));
      for (const a of agents) {
        let robot = robots.get(a.id);
        if (!robot) {
          robot = makeRobot(a);
          robots.set(a.id, robot);
          robot.root.scale.setScalar(0.01);
          robot.fresh = true;
        } else if (robot.leaving) {
          robot.leaving = false;
        }
        robot.agent = a;
        updateLabel(robot);
      }
      for (const [id, robot] of robots) {
        if (!ids.has(id) && !robot.leaving) {
          robot.leaving = true;
          robot.leaveAt = performance.now();
        }
      }
      const positions = layout(agents.filter((a) => ids.has(a.id)));
      for (const [id, p] of positions) {
        const robot = robots.get(id);
        if (robot) {
          robot.target.copy(p);
          if (robot.fresh) {
            robot.root.position.copy(p);
            robot.fresh = false;
          }
        }
      }
      refreshBeams(agents);
      const alive = agents.length;
      if (alive !== lastCount) {
        lastCount = alive;
        frameAll(true);
      }
    }

    // camera orbit
    const orbit = {
      theta: state.view === "podium" ? 0.1 : state.view === "wall" ? 0 : 0.55,
      phi: 1.05,
      radius: 16,
      target: new THREE.Vector3(0, 0.8, 0),
      goalTheta: state.view === "podium" ? 0.1 : state.view === "wall" ? 0 : 0.55,
      goalPhi: 1.05,
      goalRadius: 16,
      goalTarget: new THREE.Vector3(0, 0.8, 0),
    };

    function applyCamera() {
      const side = window.innerWidth > 820 ? 360 : 0;
      const top = 150;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.setViewOffset(window.innerWidth, window.innerHeight, side * 0.28, -top * 0.08, window.innerWidth, window.innerHeight);
      camera.updateProjectionMatrix();
      const sp = Math.sin(orbit.phi);
      camera.position.set(
        orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
        orbit.target.y + orbit.radius * Math.cos(orbit.phi),
        orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta)
      );
      camera.lookAt(orbit.target);
    }

    const VIEW_CAMERA = {
      podium: { theta: 0.1, phi: 1.04 },
      wall: { theta: 0.0, phi: 1.2 },
      arena: { theta: 0.55, phi: 0.92 },
    };

    function frameAll(animate) {
      const cam = VIEW_CAMERA[state.view] || VIEW_CAMERA.arena;
      if (state.view === "arena") {
        let maxR = 5;
        let cx = 0, cz = 0, n = 0;
        for (const robot of robots.values()) {
          if (robot.leaving) continue;
          cx += robot.target.x;
          cz += robot.target.z;
          n++;
        }
        if (n) { cx /= n; cz /= n; }
        for (const robot of robots.values()) {
          if (robot.leaving) continue;
          maxR = Math.max(maxR, Math.hypot(robot.target.x - cx, robot.target.z - cz) + 2.4);
        }
        const fov = THREE.MathUtils.degToRad(camera.fov);
        const aspect = Math.max(0.6, (window.innerWidth - (window.innerWidth > 820 ? 360 : 0)) / window.innerHeight);
        const distV = maxR / Math.tan(fov / 2);
        const distH = maxR / (Math.tan(fov / 2) * aspect);
        const dist = Math.max(distV, distH) * 1.12 + 2.6;
        orbit.goalTarget.set(cx, 0.7, cz);
        orbit.goalRadius = THREE.MathUtils.clamp(dist, 9, 90);
        orbit.goalPhi = cam.phi;
      } else {
        frameBounds(cam);
      }
      if (!animate) {
        orbit.target.copy(orbit.goalTarget);
        orbit.radius = orbit.goalRadius;
        orbit.phi = orbit.goalPhi;
      }
    }

    // Enquadra a caixa que contém todos os robôs (e o cenário do modo), vista do ângulo atual,
    // dentro da área livre entre o cabeçalho, o painel lateral e a barra inferior.
    function frameBounds(cam) {
      const pts = [];
      for (const robot of robots.values()) {
        if (robot.leaving) continue;
        const p = robot.target;
        const tall = robot.agent.role === "orchestrator" ? 4.4 : 3.9;
        for (const x of [p.x - 1.4, p.x + 1.4]) for (const z of [p.z - 1.5, p.z + 2.3]) {
          pts.push(new THREE.Vector3(x, p.y - 0.1, z));
          pts.push(new THREE.Vector3(x, p.y + tall, z));
        }
      }
      if (state.view === "podium") {
        pts.push(new THREE.Vector3(-14.4, 0, -3.8), new THREE.Vector3(-4.8, 3.2, 4.2));
      }
      if (!pts.length) pts.push(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 3, 4));
      const box = new THREE.Box3().setFromPoints(pts);
      const center = box.getCenter(new THREE.Vector3());
      const corners = [];
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));

      const W = window.innerWidth, H = window.innerHeight;
      const sideW = W > 820 ? 360 : 0;
      const area = { left: 24, right: W - sideW - 24, top: 168, bottom: H - (W > 820 ? 118 : H * 0.42 + 70) };
      const saved = { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius, target: orbit.target.clone() };
      orbit.theta = orbit.goalTheta;
      orbit.phi = cam.phi;

      function measure(radius, target) {
        orbit.radius = radius;
        orbit.target.copy(target);
        applyCamera();
        camera.updateMatrixWorld(true);
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const c of corners) {
          const v = c.clone().project(camera);
          const sx = (v.x * 0.5 + 0.5) * W;
          const sy = (-v.y * 0.5 + 0.5) * H;
          minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
          minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
        }
        return { minX, maxX, minY, maxY };
      }

      const target = center.clone();
      let radius = 24;
      for (let iter = 0; iter < 14; iter++) {
        const m = measure(radius, target);
        const scale = Math.max((m.maxX - m.minX) / (area.right - area.left), (m.maxY - m.minY) / (area.bottom - area.top));
        radius = THREE.MathUtils.clamp(radius * scale * 1.02, 6, 160);
        // centraliza o conteúdo na área livre deslocando o alvo no plano da câmera
        const m2 = measure(radius, target);
        const cx = (m2.minX + m2.maxX) / 2, cy = (m2.minY + m2.maxY) / 2;
        const wantX = (area.left + area.right) / 2, wantY = (area.top + area.bottom) / 2;
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        const worldPerPx = (2 * radius * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / H;
        target.addScaledVector(right, (cx - wantX) * worldPerPx);
        target.addScaledVector(up, -(cy - wantY) * worldPerPx);
      }
      orbit.theta = saved.theta; orbit.phi = saved.phi; orbit.radius = saved.radius; orbit.target.copy(saved.target);
      orbit.goalTarget.copy(target);
      orbit.goalRadius = radius;
      orbit.goalPhi = cam.phi;
    }

    function focusAgent(id) {
      const robot = robots.get(id);
      if (!robot) return;
      orbit.goalTarget.copy(robot.root.position).add(new THREE.Vector3(0, 1.1, 0));
      orbit.goalRadius = Math.min(orbit.goalRadius, 11);
      orbit.goalRadius = 10;
    }

    function resetCamera() {
      const cam = VIEW_CAMERA[state.view] || VIEW_CAMERA.arena;
      orbit.goalTheta = cam.theta;
      orbit.goalPhi = cam.phi;
      frameAll(true);
    }

    function setViewMode(mode, persist) {
      if (!VIEWS.includes(mode)) return;
      state.view = mode;
      if (persist !== false) {
        try { localStorage.setItem(VIEW_KEY, mode); } catch (e) { /* ignora */ }
      }
      refreshViewButtons();
      if (state.agents.length) sync(state.agents);
      resetCamera();
    }

    let dragging = false;
    let lastX = 0, lastY = 0;
    let moved = 0;
    const canvas = renderer.domElement;
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      moved = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      orbit.goalTheta -= dx * 0.005;
      orbit.goalPhi = THREE.MathUtils.clamp(orbit.goalPhi + dy * 0.005, 0.35, 1.42);
    });
    canvas.addEventListener("pointerup", (e) => {
      dragging = false;
      if (moved < 6) pick(e);
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      orbit.goalRadius = THREE.MathUtils.clamp(orbit.goalRadius * (e.deltaY > 0 ? 1.08 : 0.92), 5, 110);
    }, { passive: false });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    function pick(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const h of hits) {
        let obj = h.object;
        while (obj && !obj.userData.agentId) obj = obj.parent;
        if (obj && obj.userData.agentId && robots.has(obj.userData.agentId)) {
          selectAgent(obj.userData.agentId, true);
          return;
        }
      }
    }


    function separateLabels() {
      const items = [];
      for (const robot of robots.values()) {
        if (!robot.labelVisible || robot.leaving) continue;
        const w = robot.label.offsetWidth || 140;
        const h = robot.label.offsetHeight || 48;
        items.push({ robot, x: robot.labelX, cy: robot.labelY, w, h, below: !!robot.labelBelow });
      }
      const sideW = window.innerWidth > 820 ? 360 : 0;
      const rightLimit = window.innerWidth - sideW - 8;
      for (const it of items) {
        const half = it.w / 2;
        if (it.x + half > rightLimit) it.x = rightLimit - half;
        if (it.x - half < 8) it.x = 8 + half;
      }
      for (let pass = 0; pass < 6; pass++) {
        let movedAny = false;
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            const a = items[i], b = items[j];
            const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6;
            const overlapY = Math.abs(a.cy - b.cy) < (a.h + b.h) / 2 + 4;
            if (!overlapX || !overlapY) continue;
            movedAny = true;
            const gap = (a.h + b.h) / 2 + 6;
            if (a.below && b.below) {
              if (a.cy <= b.cy) b.cy = a.cy + gap; else a.cy = b.cy + gap;
            } else if (!a.below && !b.below) {
              if (a.cy <= b.cy) a.cy = b.cy - gap; else b.cy = a.cy - gap;
            } else {
              // um acima e outro abaixo: separa cada um para o seu lado
              const mid = (a.cy + b.cy) / 2;
              if (a.below) { a.cy = Math.max(a.cy, mid + gap / 2); b.cy = Math.min(b.cy, mid - gap / 2); }
              else { b.cy = Math.max(b.cy, mid + gap / 2); a.cy = Math.min(a.cy, mid - gap / 2); }
            }
          }
        }
        if (!movedAny) break;
      }
      for (const it of items) {
        it.robot.label.style.left = it.x + "px";
        const top = it.below ? it.cy - it.h / 2 : it.cy + it.h / 2;
        it.robot.label.style.top = top + "px";
      }
    }

    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    const projected = new THREE.Vector3();

    function updateBeams(t) {
      for (const beam of beams.values()) {
        const from = robots.get(beam.fromId);
        const to = robots.get(beam.toId);
        if (!from || !to || from.leaving || to.leaving) {
          beam.group.visible = false;
          continue;
        }
        beam.group.visible = true;
        const a = from.root.position.clone().add(new THREE.Vector3(0, 1.5, 0));
        const b = to.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y += 1.6 + a.distanceTo(b) * 0.08;
        beam.curve.v0.copy(a);
        beam.curve.v1.copy(mid);
        beam.curve.v2.copy(b);
        beam.tube.geometry.dispose();
        beam.tube.geometry = new THREE.TubeGeometry(beam.curve, 28, 0.028, 6, false);
        const st = to.agent.status;
        const col = new THREE.Color(STATUS[st].hex);
        beam.tube.material.color.copy(col);
        const active = st === "working";
        beam.tube.material.opacity = st === "idle" ? 0.12 : active ? 0.75 : 0.4;
        beam.pulses.forEach((p, i) => {
          const speed = active ? 0.55 : st === "idle" ? 0.08 : 0.22;
          const u = (t * speed + i / beam.pulses.length) % 1;
          beam.curve.getPoint(u, tmp);
          p.position.copy(tmp);
          p.material.color.copy(col);
          p.visible = st !== "idle" || i === 0;
          const s = active ? 1.3 : 0.8;
          p.scale.setScalar(s);
        });
      }
    }

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const now = performance.now();

      orbit.theta += (orbit.goalTheta - orbit.theta) * 0.08;
      orbit.phi += (orbit.goalPhi - orbit.phi) * 0.08;
      orbit.radius += (orbit.goalRadius - orbit.radius) * 0.08;
      orbit.target.lerp(orbit.goalTarget, 0.08);
      applyCamera();

      particles.rotation.y = t * 0.015;

      for (const [id, robot] of robots) {
        const a = robot.agent;
        const status = a.status;
        robot.root.position.lerp(robot.target, 0.08);
        let wantYaw = 0;
        if (state.view !== "arena") {
          wantYaw = Math.atan2(camera.position.x - robot.root.position.x, camera.position.z - robot.root.position.z);
          wantYaw += state.view === "podium" ? -0.22 : 0;
        }
        let dyaw = wantYaw - robot.root.rotation.y;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        robot.root.rotation.y += dyaw * 0.08;

        const age = (now - robot.born) / 700;
        let appear = THREE.MathUtils.clamp(age, 0, 1);
        appear = 1 - Math.pow(1 - appear, 3);
        if (appear < 1) appear = appear * (1 + 0.18 * Math.sin(appear * Math.PI));
        let scale = appear;
        if (robot.leaving) {
          const k = 1 - THREE.MathUtils.clamp((now - robot.leaveAt) / 450, 0, 1);
          scale *= k;
          if (k <= 0) {
            disposeRobot(robot);
            robots.delete(id);
            continue;
          }
        }
        const base = a.role === "orchestrator" ? 1.16 : 1;
        robot.root.scale.setScalar(Math.max(0.001, scale * base));

        const working = status === "working";
        const idle = status === "idle";
        const waiting = status === "waiting" || status === "waiting_user";
        const done = status === "done";
        const bobSpeed = idle ? 0.7 : working ? 3.2 : 1.6;
        const bobAmp = idle ? 0.03 : working ? 0.12 : 0.06;
        const rest = idle ? -0.12 : 0.08;
        robot.floater.position.y = 0.62 + rest + Math.sin(t * bobSpeed + robot.phase) * bobAmp;

        robot.holo.rotation.z += dt * (working ? 3.4 : idle ? 0.25 : 0.8);
        robot.holo2.rotation.z -= dt * (working ? 2.2 : 0.4);

        if (working) {
          robot.armL.rotation.x = Math.sin(t * 6 + robot.phase) * 0.55;
          robot.armR.rotation.x = Math.cos(t * 6 + robot.phase) * 0.55;
          robot.armL.rotation.z = -0.55;
          robot.armR.rotation.z = 0.55;
        } else if (done) {
          robot.armL.rotation.z = -1.15;
          robot.armR.rotation.z = 1.15;
          robot.armL.rotation.x = 0;
          robot.armR.rotation.x = 0;
        } else {
          robot.armL.rotation.x *= 0.9;
          robot.armR.rotation.x *= 0.9;
          robot.armL.rotation.z = -0.28;
          robot.armR.rotation.z = 0.28;
        }

        if (waiting) {
          robot.head.rotation.z = Math.sin(t * 1.4 + robot.phase) * 0.18;
          robot.head.rotation.y = Math.sin(t * 0.8) * 0.12;
          const blink = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 5 + robot.phase));
          robot.bulb.material.emissiveIntensity = blink * 2.2;
        } else {
          robot.head.rotation.z += (0 - robot.head.rotation.z) * 0.08;
          robot.head.rotation.y = Math.sin(t * 0.6 + robot.phase) * (working ? 0.15 : 0.05);
          robot.bulb.material.emissiveIntensity = idle ? 0.25 : done ? 1.3 : 1.6;
        }

        const blinkEye = idle ? 0.45 : 1;
        robot.eyeL.scale.y = blinkEye;
        robot.eyeR.scale.y = blinkEye;
        if (done) {
          robot.eyeL.scale.y = 0.72;
          robot.eyeR.scale.y = 0.72;
        }

        applyStatusLook(robot, status, t);

        const dim = state.filter !== "all" && !(state.filter === "waiting" ? (status === "waiting" || status === "waiting_user") : status === state.filter);
        robot.label.style.opacity = dim ? "0.28" : "";

        const x = (() => {
          projected.copy(robot.root.position);
          projected.y += a.role === "orchestrator" ? 3.85 : 3.45;
          projected.project(camera);
          return (projected.x * 0.5 + 0.5) * window.innerWidth;
        })();
        projected.copy(robot.root.position);
        projected.y += a.role === "orchestrator" ? 3.85 : 3.45;
        projected.project(camera);
        const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
        const behind = projected.z > 1;
        robot.label.style.display = behind ? "none" : "block";
        const headerBottom = 156;
        const labelH = robot.label.offsetHeight || 52;
        const meta = layoutInfo && layoutInfo.meta ? layoutInfo.meta.get(id) : null;
        let below = false;
        if (state.view === "podium" && meta && !meta.podium && meta.row === 0) below = true;
        if (state.view === "wall" && meta && !meta.podium && meta.index % 2 === 1) below = true;
        if (!below && y - labelH < headerBottom) below = true;
        if (below) {
          projected.copy(robot.root.position);
          projected.y -= 0.05;
          projected.z += state.view === "podium" ? 2.35 : 1.35;
          projected.project(camera);
          const yBelow = (-projected.y * 0.5 + 0.5) * window.innerHeight + 6;
          robot.label.style.transform = "translate(-50%, 0)";
          robot.label.style.left = x + "px";
          robot.label.style.top = yBelow + "px";
          robot.labelBelow = true;
          robot.labelY = yBelow + labelH / 2;
        } else {
          robot.label.style.transform = "";
          robot.label.style.left = x + "px";
          robot.label.style.top = y + "px";
          robot.labelBelow = false;
          robot.labelY = y - labelH / 2;
        }
        robot.labelX = x;
        robot.labelVisible = !behind;
      }


      updateScenery(dt, t);
      updateBeams(t);
      separateLabels();
      renderer.render(scene, camera);
    }

    window.addEventListener("resize", () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      applyCamera();
    });

    window.MonitorScene = {
      sync,
      frameAll,
      focusAgent,
      resetCamera,
      setViewMode,
      highlightFilter() {},
      markSelected() {},
      robots,
    };

    state.webgl = true;
    frameAll(false);
    animate();
    if (state.agents.length) sync(state.agents);
    setTimeout(() => frameAll(true), 200);
  }

  // events
  els.cards.addEventListener("click", (e) => {
    const card = e.target.closest("[data-id]");
    if (card) selectAgent(card.getAttribute("data-id"), true);
  });
  document.getElementById("inspClose").addEventListener("click", () => {
    state.selectedId = null;
    renderCards();
  });
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderCards();
  });
  document.getElementById("filters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (btn) setFilter(btn.getAttribute("data-filter"));
  });
  document.getElementById("counters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    const f = btn.getAttribute("data-filter");
    setFilter(state.filter === f ? "all" : f);
  });
  els.interval.addEventListener("change", () => {
    state.intervalMs = Number(els.interval.value);
    schedule();
  });
  document.getElementById("btnReload").addEventListener("click", () => {
    state.localLock = false;
    if (state.demo) stopDemo();
    else poll();
  });
  document.getElementById("btnLoad").addEventListener("click", async () => {
    if (window.showOpenFilePicker) {
      try {
        const [handle] = await window.showOpenFilePicker({
          types: [{ description: "JSON", accept: { "application/json": [".json"] } }],
        });
        const file = await handle.getFile();
        readFile(file);
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
    }
    els.fileInput.click();
  });
  els.fileInput.addEventListener("change", () => {
    const file = els.fileInput.files && els.fileInput.files[0];
    if (file) readFile(file);
    els.fileInput.value = "";
  });
  document.getElementById("btnDemo").addEventListener("click", () => {
    if (state.demo) stopDemo();
    else startDemo();
  });
  document.getElementById("btnAddDemo").addEventListener("click", addDemoAgent);
  document.getElementById("btnRemoveDemo").addEventListener("click", removeDemoAgent);
  document.querySelector(".view-switch").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-view]");
    if (!btn) return;
    const mode = btn.getAttribute("data-view");
    if (window.MonitorScene) window.MonitorScene.setViewMode(mode);
    else {
      state.view = mode;
      try { localStorage.setItem(VIEW_KEY, mode); } catch (err) { /* ignora */ }
      refreshViewButtons();
    }
  });
  refreshViewButtons();

  document.getElementById("btnFrame").addEventListener("click", () => {
    if (window.MonitorScene) window.MonitorScene.frameAll(true);
  });
  document.getElementById("btnReset").addEventListener("click", () => {
    if (window.MonitorScene) window.MonitorScene.resetCamera();
  });

  setInterval(() => {
    if (!state.data) return;
    renderMission();
    const before = state.agents.map((a) => a.status).join(",");
    if (!state.demo && state.lastStatusRaw) {
      const data = normalizePayload(mergeDefinitions(state.definitions, state.lastStatusRaw));
      const now = Date.now();
      data.agents.forEach((a) => applyDoneGrace(a, now));
      if (data.agents.map((a) => a.status).join(",") !== before) {
        state.data = data;
        state.agents = data.agents;
        renderCards();
        if (window.MonitorScene) window.MonitorScene.sync(state.agents);
        return;
      }
    }
    if (state.agents.some((a) => !a.finishedAt && a.startedAt)) renderCards();
  }, 1000);

  setInterval(() => { if (state.demo) demoStep(); }, 3500);

  createScene();
  poll();
  schedule();
})();
