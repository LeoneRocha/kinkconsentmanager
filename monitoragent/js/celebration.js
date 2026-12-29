// Conclusão final explícita do orquestrador: fanfarra + balão, independentes dos filtros e da visualização.
import { state } from "./state.js";
import { soundFX } from "./sound.js";

let initialized = false;
let epoch = 0;
let requestSeq = 0;
let appliedSeq = 0;
const seen = new Set();
let balloon = null;
let balloonTimer = null;

export function clearBalloon() {
  if (balloonTimer) clearTimeout(balloonTimer);
  balloonTimer = null;
  if (balloon) balloon.remove();
  balloon = null;
}

function showBalloon() {
  clearBalloon();
  const root = document.createElement("div");
  root.id = "finalCelebration";
  root.className = "final-celebration";
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");

  const colors = ["#fb7185", "#facc15", "#38bdf8", "#a78bfa", "#4ade80", "#fb923c"];
  for (let i = 0; i < 22; i++) {
    const c = document.createElement("span");
    c.className = "final-confetti";
    c.setAttribute("aria-hidden", "true");
    c.style.left = (8 + ((i * 37) % 84)) + "%";
    c.style.top = (8 + ((i * 23) % 54)) + "%";
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = ((i % 7) * -0.18) + "s";
    root.appendChild(c);
  }

  const float = document.createElement("div");
  float.className = "final-float";
  // SVG estático; não contém dados externos.
  float.innerHTML = `<svg class="final-balloons" viewBox="0 0 280 230" aria-hidden="true">
    <g fill="none" stroke="rgba(255,255,255,.8)" stroke-width="2">
      <path d="M65 139 C55 172 110 185 140 224"/>
      <path d="M215 135 C224 171 174 187 140 224"/>
      <path d="M140 154 C151 180 129 198 140 224"/>
    </g>
    <g>
      <path d="M65 132 L57 145 L73 145 Z" fill="#f59e0b"/>
      <ellipse cx="64" cy="82" rx="43" ry="53" transform="rotate(-15 64 82)" fill="#fbbf24"/>
      <ellipse cx="48" cy="61" rx="9" ry="18" transform="rotate(20 48 61)" fill="#fff" opacity=".55"/>
      <path d="M215 128 L207 141 L223 141 Z" fill="#0891b2"/>
      <ellipse cx="216" cy="78" rx="43" ry="53" transform="rotate(15 216 78)" fill="#22d3ee"/>
      <ellipse cx="202" cy="57" rx="9" ry="18" transform="rotate(25 202 57)" fill="#fff" opacity=".55"/>
      <path d="M140 147 L130 160 L150 160 Z" fill="#be185d"/>
      <ellipse cx="140" cy="82" rx="61" ry="70" fill="#f43f7e"/>
      <ellipse cx="116" cy="51" rx="12" ry="25" transform="rotate(28 116 51)" fill="#fff" opacity=".55"/>
      <path d="M140 65 L147 80 L164 82 L151 94 L155 111 L140 102 L125 111 L129 94 L116 82 L133 80 Z" fill="#fff7ed"/>
    </g>
  </svg>`;
  const label = document.createElement("div");
  label.className = "final-label";
  label.textContent = "Demanda concluída";
  float.appendChild(label);
  root.appendChild(float);
  document.body.appendChild(root);
  balloon = root;
  balloonTimer = setTimeout(() => {
    if (balloon === root) clearBalloon();
  }, 6500);
}

function celebrate() {
  showBalloon();
  soundFX.playFanfare();
}

export function previewCelebration() {
  if (state.monitoringStopped) return false;
  celebrate();
  return true;
}

export function resetCelebration(clear = true) {
  epoch++;
  initialized = false;
  if (clear) {
    clearBalloon();
    soundFX.stopCompletions();
  }
}

export function celebrationEpoch() {
  return epoch;
}

export async function fetchFinalSignal() {
  const seq = ++requestSeq;
  const startedEpoch = epoch;
  try {
    const res = await fetch("final-completion.json?t=" + Date.now(), { cache: "no-store" });
    if (res.status === 404) return { ok: true, signal: null, seq, epoch: startedEpoch };
    if (!res.ok) return { ok: false };
    const doc = await res.json();
    const signal = doc && typeof doc.finalDone === "string" && doc.finalDone ? doc.finalDone : null;
    return { ok: true, signal, seq, epoch: startedEpoch };
  } catch (e) {
    return { ok: false };
  }
}

// Retorna true somente quando uma nova conclusão final deve ser comemorada agora.
export function observeFinalSignal(result) {
  if (!result || !result.ok || state.monitoringStopped || state.demo || state.localLock) return false;
  if (result.epoch !== epoch || result.seq < appliedSeq) return false;
  appliedSeq = result.seq;
  const signal = result.signal;
  if (!initialized) {
    initialized = true;
    if (signal) seen.add(signal);
    return false;
  }
  if (!signal || seen.has(signal)) return false;
  seen.add(signal);
  // A CLI gera um identificador novo para cada demanda concluída, sem depender dos estados dos agentes.
  celebrate();
  return true;
}
