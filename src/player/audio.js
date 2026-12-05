// Built-in sounds are ORIGINAL compositions synthesized live in the browser with the Web Audio API.
// They contain no recordings or samples, so there is no copyright issue, and they work offline.
// Uploaded audio (the host's own files) plays through an <audio> element instead.

const BPM_DEFAULT = 120;
const C = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'A3' / 'C#5' / 'Bb2' -> MIDI number */
const m = (n) => {
  const [, l, acc, o] = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  return 12 * (+o + 1) + C[l] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0);
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// [beat, lengthInBeats, note|null, instrument, velocity]
const seq = (...parts) => parts.flat().sort((a, b) => a[0] - b[0]);
const arp = (start, step, notes, inst, len = step, vel = 0.5) =>
  notes.map((n, i) => [start + i * step, len, n && m(n), inst, vel]);
const chord = (start, len, notes, inst, vel = 0.3) => notes.map((n) => [start, len, m(n), inst, vel]);
const hits = (start, step, count, inst, vel = 0.4, accent = 0) =>
  Array.from({ length: count }, (_, i) => [start + i * step, step, null, inst, accent && i % accent === 0 ? vel * 1.6 : vel]);

export const BUILTIN_TRACKS = {
  'opening-bell': {
    name: 'Opening Bell', kind: 'sting', bpm: 140, length: 8,
    notes: seq(
      arp(0, 0.5, ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'], 'bell', 0.5, 0.45),
      [[3, 3, m('E6'), 'lead', 0.35]],
      chord(3, 3.5, ['C4', 'E4', 'G4', 'B4'], 'pad', 0.18),
      [[3, 3.5, m('C2'), 'bass', 0.6], [0, 1, null, 'kick', 0.8], [3, 1, null, 'kick', 0.9]],
      hits(2, 0.125, 8, 'snare', 0.12),
    ),
  },
  'ticking-clock': {
    name: 'Ticking Clock', kind: 'loop', bpm: 116, length: 16,
    notes: seq(
      hits(0, 0.5, 32, 'tick', 0.22, 2),
      arp(0, 0.5, ['A3', 'E4', 'A4', 'E4', 'C4', 'E4', 'A4', 'E4'], 'pluck', 0.5, 0.35),
      arp(4, 0.5, ['F3', 'C4', 'F4', 'C4', 'A3', 'C4', 'F4', 'C4'], 'pluck', 0.5, 0.35),
      arp(8, 0.5, ['D3', 'A3', 'D4', 'A3', 'F3', 'A3', 'D4', 'A3'], 'pluck', 0.5, 0.35),
      arp(12, 0.5, ['E3', 'B3', 'E4', 'B3', 'G#3', 'B3', 'E4', 'B3'], 'pluck', 0.5, 0.38),
      [[0, 4, m('A1'), 'bass', 0.5], [4, 4, m('F1'), 'bass', 0.5], [8, 4, m('D2'), 'bass', 0.5], [12, 4, m('E1'), 'bass', 0.55]],
      [[3.5, 0.5, m('E5'), 'bell', 0.18], [7.5, 0.5, m('C5'), 'bell', 0.18], [11.5, 0.5, m('F5'), 'bell', 0.18], [15, 1, m('G#5'), 'bell', 0.22]],
    ),
  },
  'lounge-wait': {
    name: 'Lounge Wait', kind: 'loop', bpm: 92, length: 16,
    notes: seq(
      chord(0, 3.8, ['F3', 'A3', 'C4', 'E4'], 'pad', 0.13), chord(4, 3.8, ['E3', 'G3', 'B3', 'D4'], 'pad', 0.13),
      chord(8, 3.8, ['D3', 'F3', 'A3', 'C4'], 'pad', 0.13), chord(12, 3.8, ['E3', 'G#3', 'B3', 'D4'], 'pad', 0.14),
      arp(0, 1, ['D2', 'F2', 'A2', 'C3', 'G2', 'B2', 'D3', 'F3', 'C2', 'E2', 'G2', 'B2', 'A1', 'C#2', 'E2', 'G2'], 'bass', 0.9, 0.5),
      hits(0, 1, 16, 'brush', 0.12), hits(0.66, 1, 16, 'tick', 0.08),
      arp(1.5, 0.5, ['A4', 'C5', 'E5', null, 'D5'], 'bell', 0.4, 0.14),
      arp(9.5, 0.5, ['F4', 'A4', 'D5', null, 'C5', 'B4'], 'bell', 0.4, 0.14),
    ),
  },
  'spotlight': {
    name: 'Spotlight', kind: 'sting', bpm: 150, length: 7,
    notes: seq(
      arp(0, 0.125, ['C4', 'E4', 'G4', 'C5', 'D4', 'F#4', 'A4', 'D5', 'E4', 'G#4', 'B4', 'E5', 'F#4', 'A#4', 'C#5', 'F#5', 'G4', 'B4', 'D5', 'G5'], 'pluck', 0.2, 0.32),
      chord(2.5, 3, ['G4', 'B4', 'D5', 'F#5', 'A5'], 'lead', 0.12), chord(2.5, 3.5, ['G2', 'D3'], 'bass', 0.5),
      [[2.5, 1, null, 'kick', 1], [2.5, 2, m('G6'), 'bell', 0.35]], hits(1.5, 0.125, 8, 'snare', 0.15),
    ),
  },
  'ding-ding': {
    name: 'Ding Ding', kind: 'sting', bpm: 120, length: 3,
    notes: seq([[0, 1, m('E6'), 'bell', 0.5], [0.4, 2, m('B6'), 'bell', 0.5], [0.4, 1.5, m('E5'), 'pluck', 0.2]]),
  },
  'buzzer': {
    name: 'Buzzer', kind: 'sting', bpm: 120, length: 2,
    notes: seq([[0, 1.4, m('A#1'), 'saw', 0.5], [0, 1.4, m('B1'), 'saw', 0.5]]),
  },
  'times-up': {
    name: "Time's Up", kind: 'sting', bpm: 120, length: 4,
    notes: seq(arp(0, 0.5, ['G5', 'G5', 'G5'], 'lead', 0.3, 0.3), [[1.5, 1.5, m('C5'), 'lead', 0.32], [1.5, 1.5, m('C3'), 'bass', 0.5]]),
  },
  'victory-lap': {
    name: 'Victory Lap', kind: 'sting', bpm: 150, length: 10,
    notes: seq(
      arp(0, 0.5, ['G4', 'C5', 'E5', 'G5'], 'lead', 0.45, 0.3), [[2, 1, m('E5'), 'lead', 0.3], [3, 0.5, m('G5'), 'lead', 0.3]],
      [[3.5, 4, m('C6'), 'lead', 0.32], [3.5, 4, m('C6'), 'bell', 0.3]],
      chord(3.5, 4.5, ['C4', 'E4', 'G4', 'C5'], 'pad', 0.16), chord(0, 3.5, ['E3', 'G3', 'C4'], 'pad', 0.1),
      arp(0, 1, ['C2', 'G2', 'C2', 'G2'], 'bass', 0.9, 0.5), [[3.5, 4, m('C2'), 'bass', 0.6]],
      hits(0, 1, 4, 'kick', 0.7), hits(2.5, 0.125, 8, 'snare', 0.14), [[3.5, 1, null, 'kick', 1], [3.5, 1, null, 'snare', 0.4]],
    ),
  },
  'quiz-groove': {
    name: 'Quiz Groove', kind: 'loop', bpm: 108, length: 16,
    notes: seq(
      hits(0, 1, 16, 'kick', 0.5), hits(0.5, 1, 16, 'tick', 0.2), hits(1, 2, 8, 'snare', 0.22),
      arp(0, 0.5, ['C2', null, 'C3', 'C2', null, 'C2', 'Bb2', 'C3'], 'bass', 0.45, 0.5),
      arp(4, 0.5, ['Ab1', null, 'Ab2', 'Ab1', null, 'Ab1', 'G2', 'Ab2'], 'bass', 0.45, 0.5),
      arp(8, 0.5, ['F1', null, 'F2', 'F1', null, 'F1', 'Eb2', 'F2'], 'bass', 0.45, 0.5),
      arp(12, 0.5, ['G1', null, 'G2', 'G1', null, 'G1', 'B1', 'D2'], 'bass', 0.45, 0.5),
      chord(1, 0.4, ['Eb4', 'G4', 'C5'], 'pluck', 0.12), chord(2.5, 0.4, ['Eb4', 'G4', 'C5'], 'pluck', 0.12),
      chord(5, 0.4, ['Eb4', 'Ab4', 'C5'], 'pluck', 0.12), chord(6.5, 0.4, ['Eb4', 'Ab4', 'C5'], 'pluck', 0.12),
      chord(9, 0.4, ['C4', 'F4', 'Ab4'], 'pluck', 0.12), chord(10.5, 0.4, ['C4', 'F4', 'Ab4'], 'pluck', 0.12),
      chord(13, 0.4, ['B3', 'D4', 'G4'], 'pluck', 0.12), chord(14.5, 0.4, ['B3', 'D4', 'G4'], 'pluck', 0.12),
    ),
  },
};

export const builtinList = () =>
  Object.entries(BUILTIN_TRACKS).map(([id, t]) => ({ id, name: t.name, kind: t.kind }));

let noiseBuf = null;
function noise(ctx) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function env(ctx, dest, t, { a = 0.005, peak, hold, r }) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
  g.connect(dest);
  return { g, end: t + a + hold + r + 0.05 };
}

function osc(ctx, type, f, t, end, dest, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  o.connect(dest); o.start(t); o.stop(end);
  return o;
}

function noiseHit(ctx, dest, t, vel, filterType, freq, dur) {
  const src = ctx.createBufferSource(); src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
  const { g, end } = env(ctx, dest, t, { a: 0.001, peak: vel, hold: 0, r: dur });
  src.connect(f).connect(g); src.start(t); src.stop(end);
}

function playNote(ctx, dest, [, len, midi, inst, vel], t, spb) {
  const dur = len * spb;
  const f = midi != null ? hz(midi) : 0;
  switch (inst) {
    case 'bell': {
      const { g, end } = env(ctx, dest, t, { peak: vel * 0.5, hold: 0.01, r: Math.max(0.6, dur * 1.5) });
      osc(ctx, 'sine', f, t, end, g); osc(ctx, 'sine', f * 2.01, t, end, env(ctx, g, t, { peak: 0.3, hold: 0, r: 0.4 }).g);
      break;
    }
    case 'pluck': {
      const { g, end } = env(ctx, dest, t, { peak: vel * 0.45, hold: 0, r: Math.min(0.5, dur + 0.15) });
      osc(ctx, 'triangle', f, t, end, g);
      break;
    }
    case 'lead': {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(dest);
      const { g, end } = env(ctx, lp, t, { a: 0.02, peak: vel * 0.3, hold: Math.max(0, dur - 0.08), r: 0.15 });
      osc(ctx, 'square', f, t, end, g); osc(ctx, 'sawtooth', f, t, end, g, 6);
      break;
    }
    case 'pad': {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(dest);
      const { g, end } = env(ctx, lp, t, { a: Math.min(0.3, dur / 3), peak: vel * 0.35, hold: Math.max(0, dur - 0.4), r: 0.5 });
      osc(ctx, 'sawtooth', f, t, end, g, -8); osc(ctx, 'sawtooth', f, t, end, g, 8);
      break;
    }
    case 'bass': {
      const { g, end } = env(ctx, dest, t, { a: 0.01, peak: vel * 0.6, hold: Math.max(0, dur - 0.1), r: 0.12 });
      osc(ctx, 'sine', f, t, end, g); osc(ctx, 'triangle', f, t, end, env(ctx, g, t, { peak: 0.4, hold: 0, r: 0.2 }).g);
      break;
    }
    case 'saw': {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(dest);
      const { g, end } = env(ctx, lp, t, { a: 0.01, peak: vel * 0.35, hold: Math.max(0, dur - 0.1), r: 0.1 });
      osc(ctx, 'sawtooth', f, t, end, g);
      break;
    }
    case 'kick': {
      const { g, end } = env(ctx, dest, t, { a: 0.002, peak: vel * 0.9, hold: 0, r: 0.25 });
      const o = osc(ctx, 'sine', 150, t, end, g);
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
      break;
    }
    case 'snare': noiseHit(ctx, dest, t, vel * 0.6, 'bandpass', 1800, 0.12); break;
    case 'brush': noiseHit(ctx, dest, t, vel * 0.5, 'highpass', 3000, 0.18); break;
    case 'tick': noiseHit(ctx, dest, t, vel * 0.7, 'highpass', 6000, 0.03); break;
    default: break;
  }
}

/**
 * The audio engine for one game.
 * tracks: { eventKey: {type:'builtin', id} | {type:'media', id} | {type:'none'} }
 * media:  { mediaId: dataURL or object URL }
 */
export function createAudio({ tracks = {}, volume = 0.7, media = {}, loops = ['think', 'final'] } = {}) {
  let ctx = null, master = null, vol = volume, muted = false;
  const playing = new Map(); // event -> handle

  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    master.gain.value = muted ? 0 : vol;
    return ctx;
  };

  function playBuiltin(def, loop) {
    const c = ensure(); if (!c) return null;
    const out = c.createGain(); out.connect(master);
    const spb = 60 / (def.bpm || BPM_DEFAULT);
    const t0 = c.currentTime + 0.05;
    let idx = 0, cycle = 0, stopped = false, done = false;
    const tick = () => {
      if (stopped || done) return;
      const horizon = c.currentTime + 0.35;
      for (;;) {
        const n = def.notes[idx];
        const start = t0 + (cycle * def.length + n[0]) * spb;
        if (start > horizon) break;
        if (start >= c.currentTime - 0.02) playNote(c, out, n, start, spb);
        if (++idx >= def.notes.length) {
          if (!loop) { done = true; break; }
          idx = 0; cycle++;
        }
      }
    };
    const iv = setInterval(tick, 50); tick();
    const total = (def.length * spb + 2) * 1000;
    const endTimer = loop ? null : setTimeout(() => clearInterval(iv), total);
    return {
      stop() {
        if (stopped) return; stopped = true; clearInterval(iv); clearTimeout(endTimer);
        try { out.gain.setTargetAtTime(0, c.currentTime, 0.06); } catch (e) { /* closed */ }
        setTimeout(() => out.disconnect(), 500);
      },
    };
  }

  function playMedia(src, loop) {
    const el = new Audio(src);
    el.loop = loop; el.volume = muted ? 0 : vol;
    el.play().catch(() => {});
    return {
      el,
      stop() {
        const start = el.volume; let i = 0;
        const iv = setInterval(() => { el.volume = Math.max(0, start * (1 - ++i / 6)); if (i >= 6) { clearInterval(iv); el.pause(); } }, 40);
      },
    };
  }

  function play(event, override) {
    const tr = override || tracks[event];
    stop(event);
    if (!tr || tr.type === 'none') return;
    const loop = loops.includes(event);
    if (loop) for (const l of loops) stop(l); // only one music bed at a time
    let h = null;
    if (tr.type === 'builtin' && BUILTIN_TRACKS[tr.id]) h = playBuiltin(BUILTIN_TRACKS[tr.id], loop);
    else if (tr.type === 'media' && media[tr.id]) h = playMedia(media[tr.id], loop);
    if (h) playing.set(event, h);
  }

  function stop(event) {
    const h = playing.get(event);
    if (h) { h.stop(); playing.delete(event); }
  }

  return {
    play, stop,
    stopAll() { for (const k of [...playing.keys()]) stop(k); },
    stopMusic() { for (const l of loops) stop(l); },
    unlock: ensure,
    get volume() { return vol; },
    get muted() { return muted; },
    setVolume(v) {
      vol = Math.min(1, Math.max(0, v));
      if (master) master.gain.value = muted ? 0 : vol;
      for (const h of playing.values()) if (h.el) h.el.volume = muted ? 0 : vol;
    },
    setMuted(mu) { muted = !!mu; this.setVolume(vol); },
  };
}
