// Composição original de vitória, sintetizada em Web Audio.
// Notas em MIDI. Progressão: Em -> C -> G/D -> A -> D (sem citar melodias existentes).
export const FANFARE_DURATION = 4.9;

const freq = (n) => 440 * Math.pow(2, (n - 69) / 12);

// [início, nota, duração]
const LEAD = [
  [0.00, 71, 0.13], [0.14, 76, 0.13], [0.28, 74, 0.13], [0.42, 79, 0.30],
  [0.78, 76, 0.18], [0.98, 72, 0.18],
  [1.20, 76, 0.12], [1.32, 79, 0.12], [1.44, 84, 0.12], [1.56, 83, 0.36],
  [1.98, 79, 0.12], [2.10, 78, 0.12], [2.22, 74, 0.24],
  [2.52, 73, 0.10], [2.62, 76, 0.10], [2.72, 81, 0.10],
  [2.82, 78, 0.10], [2.92, 81, 0.10], [3.02, 85, 0.10],
  [3.12, 81, 0.10], [3.22, 83, 0.10], [3.32, 85, 0.12],
  [3.48, 86, 1.38],
];

// Baixo em saltos rítmicos, acompanhando a harmonia.
const BASS = [
  [0.00, 40, 0.26], [0.28, 47, 0.12], [0.42, 52, 0.30],
  [0.78, 36, 0.18], [0.98, 43, 0.18],
  [1.20, 48, 0.22], [1.44, 43, 0.22], [1.68, 36, 0.26],
  [1.98, 43, 0.24], [2.22, 38, 0.26],
  [2.52, 45, 0.28], [2.82, 40, 0.28], [3.12, 45, 0.32],
  [3.48, 38, 1.38], [3.48, 50, 1.38],
];

const CHORDS = [
  [0.00, [64, 67], 0.36],
  [0.42, [64, 67, 71], 0.30],
  [0.78, [60, 64, 67], 0.36],
  [1.20, [60, 64, 67], 0.30],
  [1.56, [62, 67, 71], 0.36],
  [1.98, [62, 66, 69], 0.48],
  [2.52, [64, 69, 73], 0.28],
  [2.82, [66, 69, 73], 0.28],
  [3.12, [64, 69, 73], 0.30],
  [3.48, [62, 66, 69, 74, 78], 1.38],
];

function voiceGroup(ac, destination) {
  const out = ac.createGain();
  out.gain.setValueAtTime(1, ac.currentTime);
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(3200, ac.currentTime);
  filter.Q.setValueAtTime(0.5, ac.currentTime);
  filter.connect(out);
  out.connect(destination);
  const nodes = [];
  let stopped = false;

  function note(midiOrFreq, offset, duration, gainValue, type, sustain = false, isFreq = false) {
    const t = ac.currentTime + 0.03 + offset;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(isFreq ? midiOrFreq : freq(midiOrFreq), t);
    const peak = Math.max(0.0002, gainValue);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (sustain ? 0.025 : 0.012));
    if (sustain) {
      g.gain.setValueAtTime(peak, t + Math.max(0.03, duration * 0.55));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    }
    osc.connect(g);
    g.connect(filter);
    osc.start(t);
    osc.stop(t + duration + 0.03);
    nodes.push(osc);
  }

  return {
    note,
    stop() {
      if (stopped) return;
      stopped = true;
      const t = ac.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 0.04);
      for (const n of nodes) {
        try { n.stop(t + 0.05); } catch (e) { /* já encerrada */ }
      }
    },
    disconnect() {
      try { filter.disconnect(); out.disconnect(); } catch (e) { /* ignora */ }
    },
    onEnd(fn) {
      const last = nodes[nodes.length - 1];
      if (last) last.addEventListener("ended", fn, { once: true });
    },
  };
}

export function scheduleFanfare(ac, destination, volume) {
  const group = voiceGroup(ac, destination);
  const level = volume * 1.15;
  for (const [t, n, d] of LEAD) {
    const held = d > 1;
    group.note(n, t, d, 0.20 * level, "square", held);
    group.note(n, t, d, 0.25 * level, "triangle", held);
  }
  for (const [t, n, d] of BASS) group.note(n, t, d, 0.34 * level, "triangle", d > 1);
  for (const [t, chord, d] of CHORDS) {
    for (const n of chord) group.note(n, t, d, (d > 1 ? 0.09 : 0.065) * level, "triangle", d > 1);
  }
  // Brilho final discreto.
  [90, 93].forEach((n, i) => group.note(n, 3.62 + i * 0.12, 0.65, 0.045 * level, "sine"));
  return group;
}

export function scheduleSoftDone(ac, destination, volume) {
  const group = voiceGroup(ac, destination);
  const level = volume * 2.4;
  // Duas notas macias de marimba, com um brilho leve na segunda.
  // Sol -> dó agudo: resolução curta e suave em Dó maior.
  const notes = [[0, 79, 0.38, 0.17], [0.14, 84, 0.62, 0.16]];
  for (const [t, n, d, v] of notes) {
    group.note(n, t, d, v * level, "sine");
    group.note(n + 12, t, d * 0.45, v * 0.16 * level, "sine");
    group.note(n, t, d * 0.55, v * 0.30 * level, "triangle");
  }
  group.note(72, 0.14, 0.62, 0.08 * level, "sine");
  return group;
}
