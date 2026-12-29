// Monitor 3D de Agentes · entrypoint (módulo ES).
// Conecta os módulos de js/, registra os listeners da toolbar, filtros, câmera, som e música e inicia a aplicação.
import { VIEW_KEY } from "./js/constants.js";
import { state, els, refreshViewButtons } from "./js/state.js";
import { soundFX } from "./js/sound.js";
import {
  syncFilterButtons, toggleFilter, renderMission, renderCards, selectAgent,
} from "./js/ui.js";
import {
  normalizePayload, mergeDefinitions, applyDoneGrace, poll, schedule, readFile, setMonitoringStopped,
} from "./js/data.js";
import { startDemo, stopDemo, demoStep, addDemoAgent, removeDemoAgent } from "./js/demo.js";
import { createMonitorScene } from "./js/scene.js";
import { previewCelebration, resetCelebration } from "./js/celebration.js";
import { toast } from "./js/ui.js";
import { installRobotSpeech } from "./js/robot-voice.js";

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
  if (btn) toggleFilter(btn.getAttribute("data-filter"));
});
document.getElementById("counters").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-filter]");
  if (btn) toggleFilter(btn.getAttribute("data-filter"));
});
syncFilterButtons();
els.interval.addEventListener("change", () => {
  state.intervalMs = Number(els.interval.value);
  schedule();
});
const btnSoundEl = document.getElementById("btnSound");
const btnMusicEl = document.getElementById("btnMusic");
const soundVolEl = document.getElementById("soundVolume");
if (btnMusicEl && btnMusicEl.dataset.soundBound !== "1") {
  btnMusicEl.dataset.soundBound = "1";
  btnMusicEl.addEventListener("click", () => soundFX.toggleMusic());
}
if (btnSoundEl && btnSoundEl.dataset.soundBound !== "1") {
  btnSoundEl.dataset.soundBound = "1";
  btnSoundEl.addEventListener("click", () => soundFX.toggle());
}
if (soundVolEl) {
  soundVolEl.addEventListener("input", () => soundFX.setVolume(soundVolEl.value, false));
  soundVolEl.addEventListener("change", () => soundFX.setVolume(soundVolEl.value, true));
}
soundFX.syncButton();
const btnToggleMonitorEl = document.getElementById("btnToggleMonitor");
if (btnToggleMonitorEl) {
  btnToggleMonitorEl.addEventListener("click", () => {
    if (state.demo) stopDemo();
    setMonitoringStopped(!state.monitoringStopped);
  });
}
document.getElementById("btnReload").addEventListener("click", () => {
  if (state.localLock) resetCelebration(true);
  state.localLock = false;
  if (state.monitoringStopped) setMonitoringStopped(false);
  else if (state.demo) stopDemo();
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
document.getElementById("btnPreviewFinal").addEventListener("click", () => {
  if (!previewCelebration()) toast("Retome o monitoramento para ver a prévia da conclusão.");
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
  if (!state.demo && !state.monitoringStopped && state.lastStatusRaw) {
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

setInterval(() => { if (state.demo) demoStep(); }, 4500);

createMonitorScene();
installRobotSpeech();
poll();
schedule();
