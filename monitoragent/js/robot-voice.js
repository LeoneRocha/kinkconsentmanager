// Duplo clique em um robô: ele fala o que está fazendo com voz robótica (Web Speech API, pt-BR),
// a música de fundo abaixa enquanto fala e um balão mostra a tarefa.
// Cliques repetidos no mesmo robô em poucos segundos deixam o robô bravo.
import { state } from "./state.js";
import { soundFX } from "./sound.js";

const CLICK_WINDOW_MS = 4000;
const ANGER_CLICKS = 6; // um duplo clique normal são só 2 cliques
const ANGER_COOLDOWN_MS = 6000;
const ESCALATE_WINDOW_MS = 20000;
const BALLOON_AFTER_MS = 1800;
const DOUBLE_MS = 450;
const DOUBLE_DIST = 12;

const ANGRY_LINES = [
  ["Ei! Para de me cutucar! Estou ocupado!", "Ei, já chega de clique! Deixa eu trabalhar!", "Ô, humano! Assim eu perco a linha de código!"],
  ["De novo?! Eu já falei que estou trabalhando!", "Bip bop! Minha paciência está acabando!", "Mais cliques? Meus circuitos estão esquentando!"],
  ["Chega! Vou fingir que estou em modo de espera. Não clique mais!", "Último aviso: robô bravo em três, dois... já estou bravo!", "Pronto, agora eu vou ficar vermelho de raiva. Satisfeito?"],
];

let balloon = null;
let balloonFor = null;
let balloonTimer = null;
let followTimer = null;
let speechToken = 0;
let speaking = false;
let safetyTimer = null;
let voicesReady = false;
const clickLog = new Map(); // id -> [timestamps]
const anger = new Map(); // id -> { until, level, lastAt }
const lastTap = new Map(); // alvo -> { t, x, y }

function cleanText(value, max = 110) {
  let s = String(value || "");
  s = s.replace(/<[^>]+>/g, " ");
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  s = s.replace(/[*_\x60#>|]+/g, " ");
  s = s.replace(/[A-Za-z]:\\[^\s,;]+/g, " ");
  s = s.replace(/(?:[\w.-]+\/){1,}[\w.-]+/g, (m) => m.split("/").pop());
  s = s.replace(/\b[0-9a-f]{7,}\b/gi, " ");
  s = s.replace(/\b[\w-]{24,}\b/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/[\s.;:,-]+$/, "");
  if (s.length > max) {
    const cut = s.slice(0, max);
    const sp = cut.lastIndexOf(" ");
    s = (sp > 40 ? cut.slice(0, sp) : cut).trim() + "";
  }
  return s;
}

function agentName(a) {
  const name = cleanText(a.name || a.id, 40) || "robô";
  const alias = cleanText(a.agentAlias, 20);
  return alias ? name + ", " + alias : name;
}

function taskOf(a) {
  return cleanText(a.mainTask, 100);
}

function stepOf(a) {
  const step = cleanText(a.currentStep, 90);
  if (!step || /^(inativo|concluído|concluido)$/i.test(step)) return "";
  const task = taskOf(a).toLowerCase();
  if (task && step.toLowerCase() === task) return "";
  return step;
}

export function speechForAgent(a) {
  const who = agentName(a);
  const task = taskOf(a);
  const step = stepOf(a);
  switch (a.status) {
    case "working": {
      let s = "Ei, estou trabalhando" + (task ? " na tarefa " + task : "") + ".";
      if (step) s += " Agora: " + step + ".";
      return s;
    }
    case "waiting":
      return "Estou aguardando" + (step ? ": " + step : " outro agente terminar") + "." + (task ? " Minha tarefa é " + task + "." : "");
    case "waiting_user":
      return "Estou aguardando a sua resposta" + (task ? " sobre " + task : "") + ".";
    case "done":
      return "Terminei" + (task ? " a tarefa " + task : " meu trabalho") + ". Está tudo pronto!";
    default:
      return "Oi, eu sou " + who + ". Estou descansando agora, sem tarefa em andamento.";
  }
}

function balloonTextFor(a) {
  const task = taskOf(a);
  const step = stepOf(a);
  if (a.status === "working") return (task || "Trabalhando") + (step ? " · " + step : "");
  if (a.status === "waiting") return "Aguardando" + (step ? " · " + step : "") + (task ? " · " + task : "");
  if (a.status === "waiting_user") return "Aguardando você" + (task ? " · " + task : "");
  if (a.status === "done") return "Concluído" + (task ? " · " + task : "");
  return "Descansando · sem tarefa agora";
}

function pickVoice() {
  if (!window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const pt = voices.filter((v) => /^pt[-_]BR/i.test(v.lang || ""));
  const anyPt = pt.length ? pt : voices.filter((v) => /^pt/i.test(v.lang || ""));
  if (!anyPt.length) return null;
  return anyPt.find((v) => v.localService) || anyPt[0];
}

if (window.speechSynthesis) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener("voiceschanged", () => { voicesReady = true; });
  } catch (e) { /* sem vozes */ }
}

function removeBalloon() {
  if (balloonTimer) clearTimeout(balloonTimer);
  balloonTimer = null;
  if (followTimer) clearInterval(followTimer);
  followTimer = null;
  if (balloon) balloon.remove();
  balloon = null;
  balloonFor = null;
}

function placeBalloon() {
  if (!balloon || !balloonFor) return;
  const sceneApi = window.MonitorScene;
  const anchor = sceneApi && sceneApi.robotAnchor ? sceneApi.robotAnchor(balloonFor) : null;
  const w = balloon.offsetWidth || 220;
  const h = balloon.offsetHeight || 60;
  let x;
  let y;
  if (anchor && anchor.visible) {
    x = anchor.x;
    y = anchor.top - h - 14;
    if (y < 8) y = anchor.bottom + 14;
  } else {
    x = (window.innerWidth - 360) / 2;
    y = window.innerHeight * 0.28;
  }
  const sideW = window.innerWidth > 820 ? 370 : 8;
  x = Math.max(w / 2 + 8, Math.min(x, window.innerWidth - sideW - w / 2));
  y = Math.max(8, Math.min(y, window.innerHeight - h - 8));
  balloon.style.left = Math.round(x) + "px";
  balloon.style.top = Math.round(y) + "px";
}

function showBalloon(id, text, angry) {
  removeBalloon();
  const el = document.createElement("div");
  el.className = "speech-balloon" + (angry ? " angry" : "");
  el.id = "speechBalloon";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  const agent = state.agents.find((a) => a.id === id);
  const head = document.createElement("div");
  head.className = "speech-who";
  head.textContent = (angry ? "😠 " : "🤖 ") + (agent ? agentName(agent) : "Robô");
  const body = document.createElement("div");
  body.className = "speech-text";
  body.textContent = text;
  el.appendChild(head);
  el.appendChild(body);
  document.body.appendChild(el);
  balloon = el;
  balloonFor = id;
  placeBalloon();
  followTimer = setInterval(placeBalloon, 120);
}

function hideBalloonLater(token) {
  if (balloonTimer) clearTimeout(balloonTimer);
  balloonTimer = setTimeout(() => {
    if (token === speechToken) removeBalloon();
  }, BALLOON_AFTER_MS);
}

function endSpeech(token) {
  if (token !== speechToken) return;
  if (safetyTimer) clearTimeout(safetyTimer);
  safetyTimer = null;
  speaking = false;
  soundFX.duckMusic(false);
  hideBalloonLater(token);
}

function cancelSpeech() {
  speechToken++;
  if (safetyTimer) clearTimeout(safetyTimer);
  safetyTimer = null;
  speaking = false;
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignora */ }
  soundFX.duckMusic(false);
  removeBalloon();
}

function speak(id, text, angry, balloonText) {
  const token = ++speechToken;
  if (safetyTimer) clearTimeout(safetyTimer);
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignora */ }
  showBalloon(id, balloonText, angry);
  const canSpeak = soundFX.isAudible() && window.speechSynthesis && typeof SpeechSynthesisUtterance === "function";
  speaking = true;
  soundFX.duckMusic(true);
  const estMs = Math.min(20000, 2500 + text.length * 75);
  safetyTimer = setTimeout(() => endSpeech(token), estMs + 4000);

  const say = () => {
    if (token !== speechToken) return;
    if (!canSpeak) {
      safetyTimer && clearTimeout(safetyTimer);
      safetyTimer = setTimeout(() => endSpeech(token), 2600);
      return;
    }
    let u;
    try {
      u = new SpeechSynthesisUtterance(text);
    } catch (e) {
      endSpeech(token);
      return;
    }
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = "pt-BR";
    u.pitch = angry ? 0.35 : 0.55;
    u.rate = angry ? 1.18 : 0.96;
    u.volume = soundFX.speechVolume();
    u.onend = () => {
      if (token !== speechToken) return;
      soundFX.robotChirp(angry ? "angry" : "end");
      setTimeout(() => endSpeech(token), 260);
    };
    u.onerror = () => endSpeech(token);
    try {
      window.speechSynthesis.speak(u);
    } catch (e) {
      endSpeech(token);
    }
  };

  if (canSpeak) {
    soundFX.robotChirp(angry ? "angry" : "start");
    setTimeout(say, angry ? 260 : 320);
  } else {
    say();
  }
}

function findAgent(id) {
  return state.agents.find((a) => a.id === id) || null;
}

function triggerAnger(id, now) {
  const prev = anger.get(id) || { level: 0, lastAt: 0, until: 0 };
  const level = now - prev.lastAt < ESCALATE_WINDOW_MS ? Math.min(2, prev.level + (prev.lastAt ? 1 : 0)) : 0;
  anger.set(id, { level, lastAt: now, until: now + ANGER_COOLDOWN_MS });
  clickLog.set(id, []);
  const lines = ANGRY_LINES[level];
  const line = lines[Math.floor(Math.random() * lines.length)];
  if (window.MonitorScene && window.MonitorScene.setAngry) window.MonitorScene.setAngry(id, 2600 + level * 500);
  speak(id, line, true, line);
}

// Registra um clique (toque) em um robô. Retorna true se o robô ficou bravo.
export function noteRobotClick(id) {
  if (!id || state.monitoringStopped) return false;
  const now = Date.now();
  const list = (clickLog.get(id) || []).filter((t) => now - t < CLICK_WINDOW_MS);
  list.push(now);
  clickLog.set(id, list);
  const a = anger.get(id);
  if (a && now < a.until) return false;
  if (list.length >= ANGER_CLICKS) {
    triggerAnger(id, now);
    return true;
  }
  return false;
}

export function speakAgent(id) {
  if (state.monitoringStopped) return false;
  const agent = findAgent(id);
  if (!agent) return false;
  const a = anger.get(id);
  if (a && Date.now() < a.until && speaking && balloon && balloon.classList.contains("angry")) return false;
  speak(id, speechForAgent(agent), false, balloonTextFor(agent));
  return true;
}

export function stopRobotSpeech() {
  cancelSpeech();
  clickLog.clear();
}

// Detecta duplo toque manualmente (o canvas usa pointer capture, e o dblclick nativo nem sempre dispara).
function handleTap(key, id, e, onDouble) {
  const now = performance.now();
  const prev = lastTap.get(key);
  const isDouble = prev && now - prev.t < DOUBLE_MS && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < DOUBLE_DIST;
  if (isDouble) {
    lastTap.delete(key);
    onDouble(id);
  } else {
    lastTap.set(key, { t: now, x: e.clientX, y: e.clientY });
  }
}

function onRobotTap(id, e) {
  if (!id) return;
  const angry = noteRobotClick(id);
  handleTap("robot:" + id, id, e, (rid) => {
    if (!angry) speakAgent(rid);
  });
}

export function installRobotSpeech() {
  const canvas = document.querySelector("#scene canvas");
  let down = null;
  if (canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      down = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 6) { down = null; return; }
      down = null;
      const id = window.MonitorScene && window.MonitorScene.pickAgent ? window.MonitorScene.pickAgent(e.clientX, e.clientY) : null;
      if (id) onRobotTap(id, e);
    });
  }

  const labels = document.getElementById("labels");
  if (labels) {
    labels.addEventListener("pointerup", (e) => {
      const lab = e.target.closest(".robot-label");
      if (!lab) return;
      const id = lab.getAttribute("data-id");
      if (!id) return;
      // O balão do robô agora recebe o clique; o clique simples continua selecionando, como no robô.
      import("./ui.js").then((ui) => ui.selectAgent(id, true)).catch(() => {});
      onRobotTap(id, e);
    });
  }

  const cards = document.getElementById("cards");
  if (cards) {
    cards.addEventListener("click", (e) => {
      const card = e.target.closest("[data-id]");
      if (!card) return;
      onRobotTap(card.getAttribute("data-id"), e);
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopRobotSpeech();
  });
  window.addEventListener("pagehide", stopRobotSpeech);
}

export function robotSpeechState() {
  return { speaking, balloon: balloon ? balloon.textContent : null, angry: !!(balloon && balloon.classList.contains("angry")) };
}
