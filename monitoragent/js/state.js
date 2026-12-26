// Estado central, cache de elementos do DOM e modo de visualização.
import { VIEW_KEY, VIEWS, VIEW_ALIASES } from "./constants.js";

export const state = {
  data: null,
  agents: [],
  filters: new Set(["working", "waiting"]),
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
  monitoringStopped: false,
  webgl: false,
  view: "podio",
};

export function normalizeView(v) {
  const k = VIEW_ALIASES[v] || v;
  return VIEWS.includes(k) ? k : null;
}
export function readSavedView() {
  try {
    const q = new URLSearchParams(location.search).get("view");
    const nq = normalizeView(q);
    if (nq) return nq;
  } catch (e) { /* sem URL */ }
  try {
    const v = localStorage.getItem(VIEW_KEY);
    const nv = normalizeView(v);
    if (nv) return nv;
  } catch (e) { /* localStorage indisponível */ }
  return "podio";
}
state.view = readSavedView();
try {
  state.monitoringStopped = localStorage.getItem("kcm-monitor-stopped") === "1";
} catch (e) { /* localStorage indisponível */ }

export function refreshViewButtons() {
  document.querySelectorAll(".view-switch [data-view]").forEach((b) => {
    const on = b.getAttribute("data-view") === state.view;
    b.classList.toggle("active", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
}

export const els = {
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
