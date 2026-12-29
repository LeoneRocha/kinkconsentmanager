// Web Audio: barramento master com compressor, alertas (início, aguardando usuário, conclusão),
// música de fundo enquanto algum agente trabalha (um tema próprio por agente, alternando a cada ciclo),
// slider de volume e botões Som / Música.
import { SOUND_KEY, SOUND_VOL_KEY, MUSIC_KEY } from "./constants.js";
import { scheduleFanfare, scheduleSoftDone, FANFARE_DURATION } from "./fanfare.js";

// ---------------------------------------------------------------------------
// Catálogo de temas: um por agente conhecido. Notas em MIDI (60 = C4), 0 = pausa.
// Cada tema tem 4 acordes (um por compasso), baixo de 8 notas (uma a cada 2 passos),
// melodia de 16 passos, timbres suaves (sine/triangle) e andamento próprio (stepMs).
// ---------------------------------------------------------------------------
const THEME_ORDER = [
  "orquestrador", "arquiteto", "implementador", "especialista", "qa", "revisor",
  "ux", "auxiliar", "redator", "pacotes", "sonar",
];

const THEMES = {
  // 1. lo-fi tranquilo em Cmaj7 (Cmaj7 -> Am7 -> Fmaj7 -> G6)
  orquestrador: {
    label: "lo-fi tranquilo em Cmaj7",
    stepMs: 320,
    chordType: "sine", bassType: "triangle", melodyType: "triangle",
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]],
    bass: [36, 43, 33, 40, 29, 36, 31, 38],
    melody: [72, 0, 76, 74, 72, 0, 69, 72, 69, 0, 72, 76, 74, 0, 71, 67],
    chordDur: 1.15, bassDur: 0.5, melodyDur: 0.36,
    chordGain: 0.16, bassGain: 0.28, melodyGain: 0.32,
  },
  // 2. jazz / Rhodes elegante em Dm9 (Dm7 -> G7 -> Cmaj7 -> A7)
  arquiteto: {
    label: "jazz Rhodes em Dm9",
    stepMs: 360,
    chordType: "triangle", bassType: "sine", melodyType: "sine",
    chords: [[62, 65, 69, 72], [59, 65, 67, 71], [60, 64, 67, 71], [57, 61, 64, 67]],
    bass: [38, 45, 43, 38, 36, 43, 45, 40],
    melody: [77, 0, 74, 72, 0, 71, 74, 0, 76, 74, 0, 71, 73, 0, 69, 0],
    chordDur: 1.3, bassDur: 0.55, melodyDur: 0.42,
    chordGain: 0.15, bassGain: 0.3, melodyGain: 0.3,
    chordSteps: [0, 3, 6, 8, 11, 14], // levadas sincopadas de bossa/jazz
  },
  // 3. synth-pop animado em G maior (G -> D -> Em -> C)
  implementador: {
    label: "synth-pop animado em G maior",
    stepMs: 250,
    chordType: "triangle", bassType: "triangle", melodyType: "triangle",
    chords: [[55, 59, 62], [54, 57, 62], [52, 55, 59], [52, 55, 60]],
    bass: [43, 43, 38, 38, 40, 40, 36, 36],
    melody: [71, 74, 79, 74, 78, 74, 69, 74, 76, 79, 83, 79, 72, 76, 79, 76],
    chordDur: 0.85, bassDur: 0.22, melodyDur: 0.2,
    chordGain: 0.14, bassGain: 0.26, melodyGain: 0.28,
    bassEveryStep: true,
  },
  // 4. pulso focado / misterioso em Am (Am -> F -> C -> E7)
  especialista: {
    label: "pulso focado em Am",
    stepMs: 300,
    chordType: "sine", bassType: "sine", melodyType: "triangle",
    chords: [[57, 60, 64], [53, 57, 60], [55, 60, 64], [56, 59, 62, 64]],
    bass: [33, 33, 29, 29, 36, 36, 28, 28],
    melody: [69, 0, 0, 69, 72, 0, 69, 0, 67, 0, 0, 67, 68, 0, 71, 0],
    chordDur: 1.1, bassDur: 0.26, melodyDur: 0.3,
    chordGain: 0.15, bassGain: 0.34, melodyGain: 0.28,
    bassEveryStep: true,
  },
  // 5. ritmo preciso / saltitante em Em (Em -> C -> G -> D)
  qa: {
    label: "ritmo saltitante em Em",
    stepMs: 230,
    chordType: "triangle", bassType: "triangle", melodyType: "sine",
    chords: [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]],
    bass: [40, 47, 36, 43, 43, 50, 38, 45],
    melody: [76, 0, 79, 76, 0, 72, 76, 0, 74, 0, 79, 74, 0, 78, 81, 78],
    chordDur: 0.5, bassDur: 0.2, melodyDur: 0.18,
    chordGain: 0.15, bassGain: 0.26, melodyGain: 0.3,
    chordSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  // 6. bossa / chill suave em Fmaj7 (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
  revisor: {
    label: "bossa suave em Fmaj7",
    stepMs: 340,
    chordType: "sine", bassType: "sine", melodyType: "sine",
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
    bass: [41, 48, 40, 47, 38, 45, 36, 43],
    melody: [69, 0, 72, 0, 71, 0, 67, 0, 65, 0, 69, 0, 67, 71, 0, 64],
    chordDur: 0.9, bassDur: 0.5, melodyDur: 0.45,
    chordGain: 0.16, bassGain: 0.28, melodyGain: 0.3,
    chordSteps: [0, 3, 4, 7, 8, 11, 12, 15],
  },
  // 7. ambiente sonhador em D maior (Dmaj7 -> Bm7 -> Gmaj7 -> A6)
  ux: {
    label: "ambiente sonhador em D maior",
    stepMs: 400,
    chordType: "sine", bassType: "sine", melodyType: "sine",
    chords: [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 66]],
    bass: [38, 0, 35, 0, 31, 0, 33, 0],
    melody: [78, 0, 0, 81, 0, 0, 74, 0, 79, 0, 0, 83, 0, 78, 0, 0],
    chordDur: 1.7, bassDur: 1.2, melodyDur: 0.9,
    chordGain: 0.15, bassGain: 0.26, melodyGain: 0.28,
  },
  // 8. marimba leve e ágil em F (F -> C -> Dm -> Bb)
  auxiliar: {
    label: "marimba leve em F",
    stepMs: 210,
    chordType: "triangle", bassType: "triangle", melodyType: "sine",
    chords: [[53, 57, 60], [52, 55, 60], [50, 53, 57], [53, 58, 62]],
    bass: [41, 48, 36, 43, 38, 45, 34, 41],
    melody: [77, 81, 84, 81, 79, 76, 79, 84, 81, 77, 74, 77, 82, 77, 74, 70],
    chordDur: 0.35, bassDur: 0.18, melodyDur: 0.16,
    chordGain: 0.13, bassGain: 0.24, melodyGain: 0.32,
    chordSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  // 9. piano suave reflexivo em A maior (A -> F#m -> D -> E)
  redator: {
    label: "piano reflexivo em A maior",
    stepMs: 350,
    chordType: "sine", bassType: "sine", melodyType: "sine",
    chords: [[57, 61, 64], [54, 57, 61], [50, 54, 57], [52, 56, 59]],
    bass: [45, 0, 42, 0, 38, 0, 40, 0],
    melody: [73, 0, 76, 0, 74, 73, 0, 69, 74, 0, 78, 0, 76, 0, 71, 68],
    chordDur: 1.4, bassDur: 1.0, melodyDur: 0.6,
    chordGain: 0.16, bassGain: 0.26, melodyGain: 0.32,
  },
  // 10. groove leve / mecânico em C menor (Cm -> Ab -> Eb -> Bb)
  pacotes: {
    label: "groove mecânico em C menor",
    stepMs: 270,
    chordType: "triangle", bassType: "triangle", melodyType: "triangle",
    chords: [[48, 51, 55], [48, 51, 56], [51, 55, 58], [50, 53, 58]],
    bass: [36, 36, 32, 32, 39, 39, 34, 34],
    melody: [72, 72, 0, 75, 72, 0, 70, 0, 67, 67, 0, 70, 70, 0, 74, 72],
    chordDur: 0.4, bassDur: 0.2, melodyDur: 0.18,
    chordGain: 0.15, bassGain: 0.3, melodyGain: 0.28,
    chordSteps: [2, 6, 10, 14], // acordes no contratempo
    bassEveryStep: true,
  },
  // 11. sonar / espacial limpo em Bm (Bm -> G -> D -> A)
  sonar: {
    label: "sonar espacial em Bm",
    stepMs: 380,
    chordType: "sine", bassType: "sine", melodyType: "sine",
    chords: [[47, 50, 54], [43, 47, 50], [50, 54, 57], [45, 49, 52]],
    bass: [35, 0, 31, 0, 38, 0, 33, 0],
    melody: [83, 0, 0, 0, 78, 0, 0, 0, 81, 0, 0, 0, 76, 0, 0, 0],
    chordDur: 1.6, bassDur: 1.3, melodyDur: 1.1,
    chordGain: 0.15, bassGain: 0.26, melodyGain: 0.3,
    echo: true, // cada nota da melodia ganha um eco suave (ping de sonar)
  },
};

function midiToFreq(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

// Hash FNV-1a estável: agentes desconhecidos sempre recebem o mesmo tema.
function hashId(id) {
  let h = 0x811c9dc5;
  const s = String(id || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function agentKey(a) {
  return String((a && (a.id ?? a.agentId ?? a.name)) ?? "").trim();
}

function themeKeyForAgent(a) {
  const id = agentKey(a).toLowerCase();
  if (Object.prototype.hasOwnProperty.call(THEMES, id)) return id;
  // ids derivados (ex.: "demo-3", "implementador-2"): usa o agente conhecido contido no id
  const known = THEME_ORDER.find((k) => id.split(/[^a-z]+/).includes(k));
  if (known) return known;
  return THEME_ORDER[hashId(id) % THEME_ORDER.length];
}

function agentLabel(a) {
  if (a && a.name) return String(a.name);
  const id = agentKey(a);
  return id ? id.charAt(0).toUpperCase() + id.slice(1) : "agente";
}

function createSoundFX() {
  let enabled = true;
  let musicEnabled = true;
  let volume = 0.8;
  try {
    const saved = localStorage.getItem(SOUND_KEY);
    if (saved === "0") enabled = false;
    const savedMusic = localStorage.getItem(MUSIC_KEY);
    if (savedMusic === "0") musicEnabled = false;
    // Sem valor salvo, getItem devolve null e Number(null) === 0: só usa o valor se houver algo salvo.
    const rawVol = localStorage.getItem(SOUND_VOL_KEY);
    if (rawVol !== null && rawVol !== "") {
      const savedVol = Number(rawVol);
      if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) volume = savedVol;
    }
  } catch (e) { /* localStorage indisponível */ }

  let ctx = null;
  let masterOut = null;
  let masterGain = null;
  let musicBus = null;
  const musicVoices = new Set();
  const alertVoices = new Set();
  let waitingTimer = null;
  let musicTimer = null;
  let musicStep = 0;
  let hasWaitingUser = false;
  let hasWorking = false;
  let initialized = false;
  let unlockedOnce = false;
  const prevAgents = new Map();
  let fanfare = null;
  let fanfareUntil = 0;
  let fanfareSeq = 0;
  let doneTimer = null;
  const doneSounds = new Set();
  let completionToken = 0;

  // Agentes em working (ordem estável), agente cujo tema está tocando e prioridade pendente.
  let workingAgents = [];
  const prevWorkingIds = new Set();
  let currentMusicId = null;
  let pendingPriorityId = null;
  // Último tema iniciado: continua até o fim do ciclo mesmo se o agente sair de working.
  let lastMusicAgent = null;

  function currentMusicAgent() {
    if (!workingAgents.length) return null;
    return workingAgents.find((a) => a.id === currentMusicId) || null;
  }

  function pickNextMusicAgent() {
    if (!workingAgents.length) {
      currentMusicId = null;
      pendingPriorityId = null;
      return;
    }
    if (pendingPriorityId && workingAgents.some((a) => a.id === pendingPriorityId)) {
      currentMusicId = pendingPriorityId;
      pendingPriorityId = null;
      return;
    }
    pendingPriorityId = null;
    const idx = workingAgents.findIndex((a) => a.id === currentMusicId);
    if (idx === -1) {
      currentMusicId = workingAgents[0].id;
    } else if (workingAgents.length > 1) {
      currentMusicId = workingAgents[(idx + 1) % workingAgents.length].id;
    }
  }

  function ensureCtx() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) {
      ctx = new Ctor();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.005, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);
      comp.connect(ctx.destination);
      // Ganho mestre: zerar aqui silencia na hora o que já estiver tocando, inclusive a fanfarra.
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(enabled && volume > 0 ? 1 : 0, ctx.currentTime);
      masterGain.connect(comp);
      musicBus = ctx.createGain();
      musicBus.gain.setValueAtTime(musicEnabled && enabled && volume > 0 ? 1 : 0, ctx.currentTime);
      musicBus.connect(masterGain);
      masterOut = masterGain;
      ctx.addEventListener("statechange", syncButton);
    }
    if (ctx.state === "suspended") {
      ctx.resume().then(syncButton).catch(() => {});
    }
    return ctx;
  }

  let musicDuck = 1;

  function applyOutputGains() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const soundOn = enabled && volume > 0;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(soundOn ? 1 : 0, now, 0.04);
    if (musicBus) {
      musicBus.gain.cancelScheduledValues(now);
      // musicDuck abaixa só a música enquanto um robô fala; não muda a preferência de música.
      musicBus.gain.setTargetAtTime(soundOn && musicEnabled ? musicDuck : 0, now, 0.08);
    }
  }

  function duckMusic(on) {
    musicDuck = on ? 0.12 : 1;
    applyOutputGains();
  }

  function robotChirp(kind) {
    if (!enabled || volume <= 0) return;
    const ac = ensureCtx();
    if (!ac || ac.state !== "running") return;
    const notes = kind === "angry" ? [220, 165, 140] : kind === "end" ? [660, 880] : [740, 520, 780];
    notes.forEach((f, i) => scheduleTone(ac, f, i * 0.075, 0.07, 0.16, "square", masterOut, alertVoices));
  }

  function stopVoices(set) {
    for (const osc of set) {
      try { osc.stop(); } catch (e) { /* ainda não começou ou já encerrou */ }
      try { osc.disconnect(); } catch (e) { /* ignora */ }
    }
    set.clear();
  }

  function stopMusicVoices() {
    stopVoices(musicVoices);
  }

  function scheduleTone(ac, freq, startOffset, duration, peakGain, type, dest, bucket) {
    // Ganho mais alto com compressor no barramento master para ficar audível sem distorcer
    const scaled = Math.min(1.4, Math.max(0.0002, peakGain * volume * 2.4));
    const now = ac.currentTime + startOffset;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaled, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(dest || masterOut || ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
    if (bucket) {
      bucket.add(osc);
      osc.addEventListener("ended", () => bucket.delete(osc), { once: true });
    }
  }

  function playTone(freq, startOffset, duration, peakGain, type) {
    if (!enabled || volume <= 0) return;
    const ac = ensureCtx();
    if (!ac) return;
    if (ac.state === "running") {
      scheduleTone(ac, freq, startOffset, duration, peakGain, type, masterOut, alertVoices);
    } else if (ac.state === "suspended") {
      ac.resume().then(() => {
        syncButton();
        if (ac.state === "running" && enabled && volume > 0) {
          scheduleTone(ac, freq, startOffset, duration, peakGain, type, masterOut, alertVoices);
        }
      }).catch(() => {});
    }
  }

  function playStart() {
    // Dois tons curtos ascendentes: tarefa iniciada
    playTone(523.25, 0.00, 0.13, 0.34, "triangle");
    playTone(659.25, 0.09, 0.17, 0.36, "triangle");
  }

  function fanfareActive() {
    return Date.now() < fanfareUntil;
  }

  function clearDoneSounds() {
    if (doneTimer) { clearTimeout(doneTimer); doneTimer = null; }
    completionToken++;
    for (const g of doneSounds) g.stop();
    doneSounds.clear();
  }

  function playDone() {
    // Conclusão individual: curta, macia e distinta da fanfarra final.
    if (!enabled || volume <= 0 || fanfareActive()) return;
    const ac = ensureCtx();
    if (!ac) return;
    const token = completionToken;
    const requested = Date.now();
    const go = () => {
      if (token !== completionToken || !enabled || volume <= 0 || fanfareActive()) return;
      if (ac.state !== "running" || Date.now() - requested > 3000) return;
      const g = scheduleSoftDone(ac, masterOut || ac.destination, volume);
      doneSounds.add(g);
      setTimeout(() => { g.disconnect(); doneSounds.delete(g); }, 1200);
    };
    if (ac.state === "running") go();
    else if (ac.state === "suspended") ac.resume().then(() => { syncButton(); go(); }).catch(() => {});
  }

  function stopFanfare() {
    fanfareSeq++;
    fanfareUntil = 0;
    if (fanfare) {
      const g = fanfare;
      fanfare = null;
      g.stop();
      setTimeout(() => g.disconnect(), 150);
    }
  }

  function playFanfare() {
    clearDoneSounds();
    stopFanfare();
    // Suprime também as conclusões individuais dos agentes que encerram logo depois.
    fanfareUntil = Date.now() + FANFARE_DURATION * 1000 + 200;
    if (!enabled || volume <= 0) return;
    const ac = ensureCtx();
    if (!ac) return;
    const seq = fanfareSeq;
    const requested = Date.now();
    const go = () => {
      if (seq !== fanfareSeq || !enabled || volume <= 0) return;
      if (ac.state !== "running" || Date.now() - requested > 3000) return;
      const g = scheduleFanfare(ac, masterOut || ac.destination, volume);
      fanfare = g;
      setTimeout(() => {
        if (fanfare === g) fanfare = null;
        g.disconnect();
      }, FANFARE_DURATION * 1000 + 300);
    };
    if (ac.state === "running") go();
    else if (ac.state === "suspended") ac.resume().then(() => { syncButton(); go(); }).catch(() => {});
  }

  function playWaitingPip() {
    // Alerta grave e agradável (dois tons quentes estilo marimba/sino grave)
    playTone(293.66, 0.00, 0.26, 0.48, "sine");
    playTone(146.83, 0.00, 0.28, 0.34, "sine");
    playTone(440.00, 0.18, 0.36, 0.44, "triangle");
    playTone(220.00, 0.18, 0.38, 0.32, "sine");
  }

  function playMusicTick() {
    if (!enabled || !musicEnabled || volume <= 0 || !hasWorking) return;
    if (fanfareActive()) return;
    const ac = ensureCtx();
    if (!ac) return;
    if (ac.state !== "running") {
      ac.resume().then(syncButton).catch(() => {});
      return;
    }
    let agent = currentMusicAgent();
    if (!agent && musicStep !== 0 && lastMusicAgent && workingAgents.length) {
      // O agente do tema atual saiu de working no meio do ciclo: termina o ciclo com o mesmo tema.
      agent = lastMusicAgent;
    }
    if (!agent) {
      pickNextMusicAgent();
      agent = currentMusicAgent();
      musicStep = 0;
      syncButton();
    }
    if (!agent) return;
    if (agent !== lastMusicAgent) lastMusicAgent = agent;
    const theme = THEMES[agent.themeKey] || THEMES.orquestrador;
    const step = musicStep % 16;
    const bar = Math.floor(step / 4);
    const duck = hasWaitingUser ? 0.45 : 1.0;

    // Acordes: no início de cada compasso, ou nos passos definidos pelo tema
    const chordHit = theme.chordSteps ? theme.chordSteps.includes(step) : step % 4 === 0;
    if (chordHit) {
      for (const n of theme.chords[bar]) {
        scheduleTone(ac, midiToFreq(n), 0.0, theme.chordDur, theme.chordGain * duck, theme.chordType, musicBus || masterOut, musicVoices);
      }
    }
    // Baixo: a cada passo ou a cada 2 passos
    const bassIdx = theme.bassEveryStep ? step % theme.bass.length : (step % 2 === 0 ? Math.floor(step / 2) : -1);
    if (bassIdx >= 0) {
      const b = theme.bass[bassIdx];
      if (b > 0) scheduleTone(ac, midiToFreq(b), 0.0, theme.bassDur, theme.bassGain * duck, theme.bassType, musicBus || masterOut, musicVoices);
    }
    // Melodia
    const mel = theme.melody[step];
    if (mel > 0) {
      scheduleTone(ac, midiToFreq(mel), 0.0, theme.melodyDur, theme.melodyGain * duck, theme.melodyType, musicBus || masterOut, musicVoices);
      if (theme.echo) {
        scheduleTone(ac, midiToFreq(mel), theme.stepMs / 1000 * 1.5, theme.melodyDur * 0.8, theme.melodyGain * 0.35 * duck, "sine", musicBus || masterOut, musicVoices);
      }
    }

    if (step === 15) {
      // Fim do ciclo de 16 passos: alterna para o próximo agente em working (ou atende a prioridade).
      musicStep = 0;
      const before = currentMusicId;
      pickNextMusicAgent();
      if (currentMusicId !== before) syncButton();
    } else {
      musicStep = step + 1;
    }
  }

  function scheduleMusicTick() {
    const agent = currentMusicAgent();
    const theme = agent ? THEMES[agent.themeKey] : null;
    const delay = theme ? theme.stepMs : 310;
    musicTimer = setTimeout(() => {
      musicTimer = null;
      playMusicTick();
      if (musicTimer === null && enabled && musicEnabled && volume > 0 && hasWorking) scheduleMusicTick();
    }, delay);
  }

  function syncWaitingLoop() {
    if (enabled && volume > 0 && hasWaitingUser) {
      if (!waitingTimer) {
        waitingTimer = setInterval(() => {
          if (enabled && volume > 0 && hasWaitingUser) playWaitingPip();
        }, 4500);
      }
    } else if (waitingTimer) {
      clearInterval(waitingTimer);
      waitingTimer = null;
    }
  }

  function syncMusicLoop() {
    const shouldPlay = enabled && musicEnabled && volume > 0 && hasWorking;
    if (shouldPlay) {
      if (!musicTimer) {
        if (!currentMusicAgent()) pickNextMusicAgent();
        playMusicTick();
        scheduleMusicTick();
      }
    } else if (musicTimer) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
    syncButton();
  }

  function syncButton() {
    const btn = document.getElementById("btnSound");
    const active = enabled && volume > 0;
    const locked = active && (!ctx || ctx.state !== "running");
    if (btn) {
      btn.textContent = !active ? "Som: Mudo" : (locked ? "Som: Clique p/ ativar" : "Som: Ligado");
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("active", active);
    }
    const btnMusic = document.getElementById("btnMusic");
    if (btnMusic) {
      const mOn = musicEnabled && active;
      btnMusic.textContent = musicEnabled ? "Música: Ligada" : "Música: Desligada";
      btnMusic.setAttribute("aria-pressed", String(musicEnabled));
      btnMusic.classList.toggle("active", mOn);
      let playing = currentMusicAgent();
      if (!playing && hasWorking && lastMusicAgent) playing = lastMusicAgent;
      let title = "Ligar ou desligar a música de fundo enquanto algum agente estiver trabalhando";
      if (!musicEnabled) title = "Música desligada · clique para ligar";
      else if (playing && hasWorking && mOn) title = "Música ligada · Tocando tema de: " + playing.name;
      else if (musicEnabled) title = "Música ligada · toca quando algum agente estiver trabalhando";
      btnMusic.title = title;
    }
    const slider = document.getElementById("soundVolume");
    const val = document.getElementById("soundVolumeVal");
    const pct = Math.round(volume * 100);
    if (slider && Number(slider.value) !== pct) slider.value = String(pct);
    if (val) val.textContent = pct + "%";
  }

  function setVolume(pct, preview) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    volume = clamped / 100;
    enabled = volume > 0;
    if (!enabled) { stopFanfare(); clearDoneSounds(); stopMusicVoices(); stopVoices(alertVoices); }
    applyOutputGains();
    try {
      localStorage.setItem(SOUND_VOL_KEY, String(volume));
      localStorage.setItem(SOUND_KEY, enabled ? "1" : "0");
    } catch (e) { /* ignora */ }
    syncButton();
    syncWaitingLoop();
    syncMusicLoop();
    if (preview && enabled) {
      const ac = ensureCtx();
      const ping = () => playTone(440, 0, 0.12, 0.34, "triangle");
      if (ac && ac.state === "suspended") ac.resume().then(ping).catch(() => {});
      else ping();
    }
  }

  function unlock() {
    if (!enabled || volume <= 0) return;
    const ac = ensureCtx();
    if (!ac) return;
    const onRunning = () => {
      syncButton();
      if (!unlockedOnce) {
        unlockedOnce = true;
        if (hasWaitingUser) playWaitingPip();
      }
      syncWaitingLoop();
      syncMusicLoop();
    };
    if (ac.state === "running") {
      onRunning();
    } else if (ac.state === "suspended") {
      ac.resume().then(onRunning).catch(() => {});
    }
  }

  function toggle() {
    if (enabled && volume > 0 && (!ctx || ctx.state !== "running")) {
      unlock();
      return;
    }
    enabled = !enabled;
    if (enabled && volume <= 0) {
      volume = 0.8;
      try { localStorage.setItem(SOUND_VOL_KEY, String(volume)); } catch (e) { /* ignora */ }
    }
    try { localStorage.setItem(SOUND_KEY, enabled ? "1" : "0"); } catch (e) { /* ignora */ }
    applyOutputGains();
    syncButton();
    if (enabled) {
      const ac = ensureCtx();
      const afterUnlock = () => {
        syncButton();
        playTone(440, 0, 0.10, 0.28, "triangle");
        syncWaitingLoop();
        syncMusicLoop();
      };
      if (ac && ac.state === "suspended") {
        ac.resume().then(afterUnlock).catch(() => {});
      } else {
        afterUnlock();
      }
    } else {
      stopFanfare();
      clearDoneSounds();
      stopMusicVoices();
      stopVoices(alertVoices);
      applyOutputGains();
      syncWaitingLoop();
      syncMusicLoop();
    }
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    if (!musicEnabled) stopMusicVoices();
    try { localStorage.setItem(MUSIC_KEY, musicEnabled ? "1" : "0"); } catch (e) { /* ignora */ }
    if (musicEnabled && (!enabled || volume <= 0)) {
      enabled = true;
      if (volume <= 0) volume = 0.8;
      try {
        localStorage.setItem(SOUND_KEY, "1");
        localStorage.setItem(SOUND_VOL_KEY, String(volume));
      } catch (e) { /* ignora */ }
    }
    applyOutputGains();
    syncButton();
    if (musicEnabled) unlock();
    syncMusicLoop();
  }

  function updateWorkingAgents(agents) {
    const seen = new Set();
    const list = [];
    for (const a of agents || []) {
      if (!a || a.status !== "working") continue;
      const id = agentKey(a);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      list.push({ id, name: agentLabel(a), themeKey: themeKeyForAgent(a) });
    }
    const newcomers = list.filter((a) => !prevWorkingIds.has(a.id));
    prevWorkingIds.clear();
    for (const a of list) prevWorkingIds.add(a.id);
    workingAgents = list;
    if (newcomers.length && initialized) {
      // Novo agente em working: prioridade na próxima virada de ciclo (ou já, se a música vai começar).
      pendingPriorityId = newcomers[newcomers.length - 1].id;
      if (!musicTimer) {
        currentMusicId = pendingPriorityId;
        pendingPriorityId = null;
        musicStep = 0;
      }
    }
    if (!workingAgents.length) {
      currentMusicId = null;
      pendingPriorityId = null;
      musicStep = 0;
    } else if (currentMusicId && !workingAgents.some((a) => a.id === currentMusicId) && !musicTimer) {
      currentMusicId = null;
    }
  }

  function onAgentsUpdate(agents, options = {}) {
    let startedAny = false;
    let finishedAny = false;
    let enteredWaitingUser = false;
    let anyWaitingUser = false;
    let anyWorking = false;

    const currentIds = new Set();
    for (const a of agents) {
      currentIds.add(a.id);
      if (a.status === "waiting_user") anyWaitingUser = true;
      if (a.status === "working") anyWorking = true;
      const prev = prevAgents.get(a.id);
      if (initialized) {
        if (a.status === "working") {
          const changedToWorking = !prev || prev.status !== "working";
          const restartedTask = prev && prev.status === "working" && a.startedAt && prev.startedAt && a.startedAt !== prev.startedAt;
          if (changedToWorking || restartedTask) startedAny = true;
        } else if (a.status === "done") {
          const changedToDone = !prev || prev.status !== "done";
          const newFinish = prev && prev.status === "done" && a.finishedAt && prev.finishedAt && a.finishedAt !== prev.finishedAt;
          if (changedToDone || newFinish) finishedAny = true;
        } else if (a.status === "waiting_user") {
          if (!prev || prev.status !== "waiting_user") enteredWaitingUser = true;
        }
      }
      prevAgents.set(a.id, {
        status: a.status,
        startedAt: a.startedAt || null,
        finishedAt: a.finishedAt || null,
      });
    }
    for (const id of Array.from(prevAgents.keys())) {
      if (!currentIds.has(id)) prevAgents.delete(id);
    }

    hasWaitingUser = anyWaitingUser;
    hasWorking = anyWorking;
    updateWorkingAgents(agents);
    if (!initialized) {
      initialized = true;
      syncWaitingLoop();
      syncMusicLoop();
      return;
    }

    if (startedAny) playStart();
    if (finishedAny && !options.finalDone && !fanfareActive()) {
      if (doneTimer) clearTimeout(doneTimer);
      doneTimer = setTimeout(() => { doneTimer = null; playDone(); }, startedAny ? 260 : 0);
    }
    if (enteredWaitingUser) {
      setTimeout(() => playWaitingPip(), (startedAny || finishedAny) ? 520 : 0);
    }
    syncWaitingLoop();
    syncMusicLoop();
  }

  function readStoredPreferences() {
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      enabled = saved !== "0";
      const savedMusic = localStorage.getItem(MUSIC_KEY);
      musicEnabled = savedMusic !== "0";
      const rawVol = localStorage.getItem(SOUND_VOL_KEY);
      if (rawVol !== null && rawVol !== "") {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) volume = savedVol;
      }
      if (volume <= 0) enabled = false;
    } catch (e) { /* localStorage indisponível */ }
  }

  function applyRemotePreferences() {
    const wasSound = enabled && volume > 0;
    const wasMusic = musicEnabled;
    readStoredPreferences();
    const soundOn = enabled && volume > 0;
    if (!soundOn) {
      stopFanfare();
      clearDoneSounds();
      stopMusicVoices();
      stopVoices(alertVoices);
    } else if (wasMusic && !musicEnabled) {
      stopMusicVoices();
    }
    applyOutputGains();
    syncButton();
    syncWaitingLoop();
    syncMusicLoop();
    if (soundOn && !wasSound) unlock();
  }

  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === SOUND_KEY || e.key === MUSIC_KEY || e.key === SOUND_VOL_KEY) applyRemotePreferences();
  });
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });

  return {
    toggle, toggleMusic, setVolume, syncButton, onAgentsUpdate, playFanfare,
    stopCompletions() { stopFanfare(); clearDoneSounds(); },
    duckMusic,
    robotChirp,
    isAudible() { return enabled && volume > 0; },
    speechVolume() { return Math.max(0, Math.min(1, volume)); },
    musicDuckLevel() { return musicDuck; },
  };
}

// Uma única engine por página, mesmo se o módulo for avaliado de novo por outra URL.
const ENGINE_KEY = "__monitor3dSoundFX";
export const soundFX = (typeof window !== "undefined" && window[ENGINE_KEY]) || createSoundFX();
if (typeof window !== "undefined" && !window[ENGINE_KEY]) window[ENGINE_KEY] = soundFX;
