// Layouts 3D: posições dos robôs e ângulos de câmera dos 4 modos
// (podio = pódio de corrida por effort, escritorio, parede em fila única horizontal, arena).
import { RACE_TIERS, RACE_SPACING_X } from "./constants.js";
import { effortOf } from "./formatters.js";

// Ângulos de câmera padrão de cada modo de visualização.
export const VIEW_CAMERA = {
  podio: { theta: 0.0, phi: 0.66 },
  escritorio: { theta: 0.1, phi: 1.04 },
  parede: { theta: 0.0, phi: 1.2 },
  arena: { theta: 0.55, phi: 0.92 },
};

// Arena: anéis concêntricos ao redor do orquestrador.
export function layoutArena(agents) {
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

/* ===== Modos de visualização: Pódio (corrida por effort) / Escritório / Parede / Arena ===== */

export function podiumLayout(orchs, others, pos) {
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


// Pódio de corrida: degraus por effort (HIGH no topo, MEDIUM no meio, LOW embaixo), sem mesas.

export function effortTierOf(a) {
const e = String(effortOf(a) || "").trim().toLowerCase();
if (!e) return "medium";
if (/^(low|minimal|none|min|baixo|lowest)$/.test(e)) return "low";
if (/^(high|xhigh|x-high|max|ultra|highest|alto|maximum)$/.test(e)) return "high";
if (/^(medium|med|médio|medio|normal|default)$/.test(e)) return "medium";
if (e.includes("high") || e.includes("ultra") || e.includes("max")) return "high";
if (e.includes("low") || e.includes("min")) return "low";
return "medium";
}

export function racePriority(a) {
if (a.role === "orchestrator") return 0;
if (a.status === "working") return 1;
if (a.status === "waiting" || a.status === "waiting_user") return 2;
if (a.status === "done") return 3;
return 4;
}

// Ordem de preenchimento dos lugares: centro primeiro, depois alternando esquerda/direita.
export function centerOutSlots(n) {
if (n <= 0) return [];
const mid = (n - 1) / 2;
const idx = Array.from({ length: n }, (_, i) => i);
idx.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
return idx;
}

export function racePodiumLayout(agents, pos) {
const meta = new Map();
const groups = { high: [], medium: [], low: [] };
agents.forEach((a, i) => groups[effortTierOf(a)].push({ a, i }));
const tiers = [];
for (const def of RACE_TIERS) {
  const list = groups[def.key].slice().sort((p, q) => racePriority(p.a) - racePriority(q.a) || p.i - q.i).map((p) => p.a);
  const n = list.length;
  const width = Math.max(5.0, Math.max(n, 1) * RACE_SPACING_X + 1.7);
  const slots = centerOutSlots(n);
  list.forEach((a, k) => {
    const slot = slots[k];
    const x = (slot - (n - 1) / 2) * RACE_SPACING_X;
    pos.set(a.id, new THREE.Vector3(x, def.y, def.z));
    meta.set(a.id, { tier: def.key, slot, count: n, podium: a.role === "orchestrator" });
  });
  tiers.push({ key: def.key, label: def.label, x: 0, y: def.y, z: def.z, depth: def.depth, width, count: n, color: def.color, css: def.css, body: def.body });
}
// degraus vazios ou com poucos robôs mantêm proporção de pódio em relação ao degrau mais largo
const widest = Math.max(...tiers.map((t) => t.width));
for (const t of tiers) t.width = Math.max(t.width, Math.min(widest * 0.55, widest - 2));
return { meta, tiers };
}

export function wallLayout(orchs, others, pos) {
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

// Escolhe o layout conforme o modo atual e devolve as posições e as informações do cenário (layoutInfo).
export function computeLayout(agents, view) {
  const orchestrators = agents.filter((a) => a.role === "orchestrator");
  const others = agents.filter((a) => a.role !== "orchestrator");
  const pos = new Map();
  let layoutInfo;
  if (view === "podio") {
    layoutInfo = racePodiumLayout(agents, pos);
    layoutInfo.mode = "podio";
  } else if (view === "escritorio") {
    layoutInfo = podiumLayout(orchestrators, others, pos);
    layoutInfo.mode = "escritorio";
  } else if (view === "parede") {
    layoutInfo = wallLayout(orchestrators, others, pos);
    layoutInfo.mode = "parede";
  } else {
    layoutInfo = { meta: new Map(), mode: "arena" };
    for (const [id, p] of layoutArena(agents)) pos.set(id, p);
  }
  return { pos, layoutInfo };
}
