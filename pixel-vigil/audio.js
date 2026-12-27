// Tidelight Vigil's sound: a small chiptune synth on the Web Audio API.
// Every effect, and the title, victory and defeat music, is generated as it plays from a score written for this page.
// The battle and boss music are recorded CC0 tracks from OpenGameArt (see music/SOURCE.md). Until a track has
// loaded, or if it can't load, the synthesized battle and boss themes below play in its place.

let ctx = null, master, musicBus, sfxBus, noiseBuf, pulse25, pulse12;
let enabled = (() => { try { return localStorage.getItem("vigil-sound") !== "off"; } catch { return true; } })();
const lastAt = {};

function init() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = 0.75;
  musicBus = ctx.createGain(); musicBus.gain.value = 0.4;
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.72;
  musicBus.connect(master); sfxBus.connect(master); master.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  pulse25 = pulseWave(0.25); pulse12 = pulseWave(0.125);
  loadTracks();
  document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (enabled) ctx.resume(); });
  if (!enabled) ctx.suspend();
  return ctx;
}
// a pulse wave of the given duty, the NES-style lead
function pulseWave(duty) {
  const n = 48, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ctx.createPeriodicWave(re, im);
}
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function hz(name, transpose = 0) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  const midi = 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + transpose;
  return 440 * 2 ** ((midi - 69) / 12);
}

/* ---------- voices ---------- */
function voice(dest, { wave = "square", f, f1, t, dur, gain = 0.1, attack = 0.004, release = 0.06, vib = 0, vibRate = 6, curve }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (wave === "p25") o.setPeriodicWave(pulse25); else if (wave === "p12") o.setPeriodicWave(pulse12); else o.type = wave;
  if (curve) o.frequency.setValueCurveAtTime(curve, t, dur);
  else {
    o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  }
  if (vib) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = vibRate; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * vib, t + Math.min(0.25, dur * 0.6));
    l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + release + 0.05);
  }
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setTargetAtTime(gain * 0.7, t + attack, dur * 0.5);
  g.gain.setTargetAtTime(0, t + dur, release / 3);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + release + 0.05);
}
// a decaying tone: bells, pings, thumps
function ping(dest, { wave = "sine", f, f1, t, dur, gain = 0.1, attack = 0.002 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  if (wave === "p25") o.setPeriodicWave(pulse25); else if (wave === "p12") o.setPeriodicWave(pulse12); else o.type = wave;
  o.frequency.setValueAtTime(f, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dest, { t, dur, gain = 0.2, type = "bandpass", f = 1000, f1, q = 1, attack = 0.002, swell = false }) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0, t);
  if (swell) { g.gain.linearRampToValueAtTime(gain, t + dur * 0.45); g.gain.linearRampToValueAtTime(0, t + dur); }
  else { g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); }
  s.connect(fl); fl.connect(g); g.connect(dest);
  s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
const jitter = (n, lo, hi) => Float32Array.from({ length: n }, () => lo + Math.random() * (hi - lo));

/* ---------- drums ---------- */
function kick(dest, t, g = 0.55) { ping(dest, { f: 150, f1: 42, t, dur: 0.16, gain: g }); }
function snare(dest, t, g = 0.22) { noise(dest, { t, dur: 0.12, gain: g, type: "bandpass", f: 1900, q: 0.8 }); ping(dest, { wave: "triangle", f: 190, f1: 120, t, dur: 0.07, gain: g * 0.8 }); }
function hat(dest, t, g = 0.06, open = false) { noise(dest, { t, dur: open ? 0.16 : 0.035, gain: g, type: "highpass", f: 7500 }); }

/* ---------- the score ---------- */
// Bars are 8 eighth notes. In a part, "-" holds the note before it and "." rests.
// Drums per eighth: k kick, s snare, h hat, x kick + hat, o open hat, "." nothing.
const BATTLE = {
  A: {
    lead: "E5 - A5 - B5 C6 B5 A5 | C6 - - A5 F5 - A5 - | B5 - G5 - D5 - G5 B5 | G#5 - - - E5 - - -",
    bass: "A2 A3 A2 A3 A2 A3 G2 G3 | F2 F3 F2 F3 F2 F3 F2 F3 | G2 G3 G2 G3 G2 G3 G2 G3 | E2 E3 E2 E3 E2 E3 G#2 B2",
    chord: "A4 C5 E5 | F4 A4 C5 | G4 B4 D5 | E4 G#4 B4",
    drum: "xhshxxsh | xhshxxsh | xhshxxsh | xhshxsss",
  },
  B: {
    lead: "A5 - C6 - E6 - D6 C6 | D6 - C6 A5 F5 - - - | F5 - A5 - D6 - C6 A5 | B5 - G#5 - E5 - B4 -",
    bass: "A2 A3 A2 A3 A2 A3 A2 A3 | F2 F3 F2 F3 F2 F3 F2 F3 | D2 D3 D2 D3 D2 D3 D2 D3 | E2 E3 E2 E3 E2 E3 E2 E3",
    chord: "A4 C5 E5 | F4 A4 C5 | D4 F4 A4 | E4 G#4 B4",
    drum: "xhshxxsh | xhshxxsh | xhshxxsh | xhshxsss",
  },
  C: {
    lead: "G5 - - - E5 - C5 - | D5 - - - B4 - G4 - | A4 - C5 - F5 - A5 - | G#5 - - - B5 - - -",
    bass: "C3 C3 C3 C3 C3 C3 C3 C3 | G2 G2 G2 G2 G2 G2 G2 G2 | F2 F2 F2 F2 F2 F2 F2 F2 | E2 E2 E2 E2 E2 E2 E2 E2",
    chord: "C5 E5 G5 | G4 B4 D5 | F4 A4 C5 | E4 G#4 B4",
    drum: "k.h.k.h. | k.h.k.h. | k.h.khkh | xsxsssss",
  },
};
const BOSS = {
  A: {
    lead: "D5 - - F5 Eb5 - D5 - | G5 - F5 - Eb5 - Bb4 - | D5 - - F5 A5 - G5 F5 | E5 - G5 - - - - -",
    bass: "D2 D2 D3 D2 D2 D2 D3 D2 | Eb2 Eb2 Eb3 Eb2 Eb2 Eb2 Eb3 Eb2 | D2 D2 D3 D2 D2 D2 D3 D2 | C2 C2 C3 C2 C2 C2 C3 C2",
    chord: "D4 F4 A4 | Eb4 G4 Bb4 | D4 F4 A4 | C4 E4 G4",
    drum: "xhshxhsh | xhshxhsh | xhshxhsh | xhsxxsss",
  },
  B: {
    lead: "F5 - Bb5 - A5 - F5 - | G5 - C6 - Bb5 - G5 - | A5 - - - C#6 - E6 - | D6 - C#6 - A5 - - -",
    bass: "Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 | C2 C2 C3 C2 C2 C2 C3 C2 | A1 A1 A2 A1 A1 A1 A2 A1 | A1 A2 A1 A2 C#2 E2 A2 C#3",
    chord: "Bb4 D5 F5 | C5 E5 G5 | A4 C#5 E5 | A4 C#5 E5",
    drum: "xhshxhsh | xhshxhsh | xhshxhsh | xsxsssss",
  },
  R: {
    lead: ". . . . . . . . | . . . . . . . . | A4 - - - Bb4 - - - | C5 - - - C#5 - - -",
    bass: "D2 D2 F2 D2 Eb2 D2 C2 D2 | D2 D2 F2 D2 Eb2 D2 C2 D2 | D2 D2 F2 D2 G2 F2 Eb2 D2 | A1 A1 A2 A1 A1 A2 C#2 E2",
    chord: "D4 F4 A4 | D4 F4 A4 | Eb4 G4 Bb4 | A4 C#5 E5",
    drum: "x.h.s.h. | x.h.s.hx | x.h.s.h. | xsxsxsss",
  },
};
const SONGS = {
  vigil: { bpm: 76, lead: "triangle", leadGain: 0.13, arpRate: 2, arpWave: "triangle", arpGain: 0.05, bassGain: 0.16, loop: true, parts: {
    A: {
      lead: "E5 - - - - - D5 - | C5 - - - - - - - | E5 - - - G5 - - - | D5 - - - - - - - | E5 - - - - - A5 - | G5 - - - E5 - - - | D5 - - - C5 - B4 - | A4 - - - - - - -",
      bass: "A2 - - - - - - - | F2 - - - - - - - | C3 - - - - - - - | G2 - - - - - - - | A2 - - - - - - - | F2 - - - - - - - | D2 - - - - - - - | E2 - - - - - - -",
      chord: "A4 C5 E5 B5 | F4 A4 C5 E5 | C5 E5 G5 B5 | G4 B4 D5 F#5 | A4 C5 E5 B5 | F4 A4 C5 E5 | D4 F4 A4 C5 | E4 G#4 B4 D5",
    } }, order: ["A"] },
  battle: { bpm: 150, parts: BATTLE, order: ["A", "B", "A", "C"], loop: true, arpRate: 1, arpGain: 0.028 },
  boss: { bpm: 164, parts: BOSS, order: ["A", "B", "R", "A", "B"], loop: true, arpRate: 1, arpGain: 0.03, leadVib: 0.012 },
  boss2: { bpm: 180, parts: BOSS, order: ["A", "B", "R", "A", "B"], loop: true, transpose: 1, arpRate: 1, arpGain: 0.045, hat16: true, bassPulse: true, leadVib: 0.02 },
  victory: { bpm: 138, then: "vigil", arpRate: 1, arpGain: 0.03, parts: {
    V: {
      lead: "G4 C5 E5 G5 - - E5 G5 | C6 - - - - - - - | A5 - F5 - G5 - E5 - | D5 - G5 - C6 - - - | C6 - - - - - - -",
      bass: "C3 . C3 . C3 . C3 . | C3 G2 C3 G2 C3 G2 C3 G2 | F2 . F2 . C3 . C3 . | G2 . G2 . C3 G2 C2 . | C3 - - - - - - -",
      chord: "C5 E5 G5 | C5 E5 G5 | F4 A4 C5 | G4 B4 D5 | C5 E5 G5",
      drum: "x.s.x.s. | x.s.x.s. | x.s.x.s. | x.s.xsss | x.......",
    } }, order: ["V"] },
  defeat: { bpm: 70, lead: "triangle", leadGain: 0.14, bassGain: 0.16, parts: {
    D: {
      lead: "E5 - D5 - C5 - B4 - | A4 - - - G#4 - - - | A4 - - - - - - - | . . . . . . . .",
      bass: "A2 - - - - - - - | F2 - - - E2 - - - | A1 - - - - - - - | . . . . . . . .",
    } }, order: ["D"] },
};
// parse each song into a flat list of bars
const split = (s) => (s ?? "").split("|").map((b) => b.trim().split(/\s+/).filter(Boolean));
for (const song of Object.values(SONGS)) {
  song.bars = [];
  for (const key of song.order) {
    const p = song.parts[key], lead = split(p.lead), bass = split(p.bass), chord = split(p.chord), drum = (p.drum ?? "").split("|").map((b) => b.trim());
    for (let i = 0; i < lead.length; i++) song.bars.push({ lead: lead[i], bass: bass[i] ?? [], chord: chord[i] ?? [], drum: drum[i] ?? "" });
  }
}

/* ---------- the sequencer ---------- */
let cur = null, timer = null;
function holdOf(row, i) { let n = 1; while (row[i + n] === "-") n++; return n; }
function scheduleSub(c) {
  const { song } = c, bar = song.bars[c.bar], s = c.sub, t = c.next, eighth = 60 / song.bpm / 2, tr = song.transpose ?? 0, out = c.bus;
  if (s % 2 === 0) {
    const i = s / 2, L = bar.lead[i], B = bar.bass[i], D = bar.drum[i];
    if (L && L !== "-" && L !== ".") voice(out, { wave: song.lead ?? "p25", f: hz(L, tr), t, dur: holdOf(bar.lead, i) * eighth * 0.9, gain: song.leadGain ?? 0.1, vib: song.leadVib ?? 0.008, release: 0.08 });
    if (B && B !== "-" && B !== ".") {
      const dur = holdOf(bar.bass, i) * eighth * 0.85;
      voice(out, { wave: "triangle", f: hz(B, tr), t, dur, gain: song.bassGain ?? 0.24, release: 0.04 });
      if (song.bassPulse) voice(out, { wave: "p12", f: hz(B, tr), t, dur: dur * 0.6, gain: 0.035, release: 0.03 });
    }
    if (D === "k" || D === "x") kick(out, t);
    if (D === "s") snare(out, t);
    if (D === "h" || D === "x") hat(out, t);
    if (D === "o") hat(out, t, 0.07, true);
  }
  if (song.hat16 && s % 2 === 1) hat(out, t, 0.035);
  if (song.arpRate && bar.chord.length && s % song.arpRate === 0) {
    const k = s / song.arpRate, n = bar.chord.length, idx = Math.floor(k) % (n * 2 - 2 || 1), note = bar.chord[idx < n ? idx : n * 2 - 2 - idx];
    voice(out, { wave: song.arpWave ?? "p12", f: hz(note, tr), t, dur: eighth * (song.arpRate / 2) * 0.7, gain: song.arpGain ?? 0.03, release: 0.03 });
  }
}
function tick() {
  if (!ctx) return;
  let guard = 0;
  while (cur && !cur.rec && cur.next < ctx.currentTime + 0.15 && guard++ < 64) {
    scheduleSub(cur);
    cur.next += 60 / cur.song.bpm / 4;
    if (++cur.sub >= 16) {
      cur.sub = 0;
      if (++cur.bar >= cur.song.bars.length) {
        if (cur.song.loop) cur.bar = 0;
        else { const then = cur.song.then, at = cur.next; cur = null; if (then) startSong(then, at + 0.4); }
      }
    }
  }
}
/* ---------- recorded tracks ---------- */
// loopStart/loopEnd are in seconds of the decoded file; "len" is its true length, used to skip any encoder padding.
const TRACKS = {
  battle: { file: "battle", loopStart: 8.0, len: 152.0, gain: 0.85 },
  boss: { file: "boss", loopStart: 1.62395, len: 115.29288, gain: 0.5 },
  boss2: { file: "boss", loopStart: 1.62395, len: 115.29288, gain: 0.5 },
};
const buffers = {};
function loadTracks() {
  for (const file of new Set(Object.values(TRACKS).map((t) => t.file))) {
    fetch(new URL(`music/${file}.mp3`, import.meta.url))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((a) => ctx.decodeAudioData(a))
      .then((b) => {
        buffers[file] = b;
        // a synthesized stand-in is playing: cross-fade to the recording
        if (cur && !cur.rec && TRACKS[cur.name]?.file === file) { const n = cur.name; stopMusic(0.8); startSong(n, ctx.currentTime + 0.1); }
      })
      .catch(() => {});
  }
}
function startSong(name, at) {
  const bus = ctx.createGain(), tr = TRACKS[name], buf = tr && buffers[tr.file];
  if (buf) {
    const off = Math.max(0, Math.min(0.06, buf.duration - tr.len)), src = ctx.createBufferSource(), t0 = Math.max(at ?? 0, ctx.currentTime + 0.06);
    src.buffer = buf; src.loop = true; src.loopStart = off + tr.loopStart; src.loopEnd = off + tr.len;
    bus.gain.setValueAtTime(0, t0); bus.gain.linearRampToValueAtTime(tr.gain, t0 + 0.6); bus.connect(musicBus);
    src.connect(bus); src.start(t0, off);
    cur = { name, rec: true, file: tr.file, src, bus };
    return;
  }
  const song = SONGS[name];
  bus.gain.value = 1; bus.connect(musicBus);
  cur = { name, song, bar: 0, sub: 0, next: Math.max(at ?? 0, ctx.currentTime + 0.06), bus };
  if (!timer) timer = setInterval(tick, 25);
  tick();
}
function stopMusic(fade = 0.5) {
  if (!cur || !ctx) { cur = null; return; }
  const b = cur.bus, src = cur.src; cur = null;
  if (b.gain.cancelAndHoldAtTime) b.gain.cancelAndHoldAtTime(ctx.currentTime); else b.gain.cancelScheduledValues(ctx.currentTime);
  b.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
  if (src) src.stop(ctx.currentTime + fade + 0.3);
  setTimeout(() => b.disconnect(), fade * 1000 + 400);
}

/* ---------- the effects ---------- */
const N = (n) => hz(n);
const FX = {
  move: (t, o) => ping(o, { wave: "p25", f: 1320, t, dur: 0.035, gain: 0.03 }),
  select: (t, o) => { ping(o, { wave: "p25", f: 880, t, dur: 0.05, gain: 0.05 }); ping(o, { wave: "p25", f: 1320, t: t + 0.05, dur: 0.07, gain: 0.05 }); },
  back: (t, o) => { ping(o, { wave: "p25", f: 990, t, dur: 0.05, gain: 0.05 }); ping(o, { wave: "p25", f: 660, t: t + 0.05, dur: 0.07, gain: 0.05 }); },
  slash: (t, o) => { noise(o, { t, dur: 0.13, gain: 0.3, type: "bandpass", f: 4200, f1: 900, q: 1.4 }); ping(o, { wave: "triangle", f: 200, f1: 90, t: t + 0.02, dur: 0.08, gain: 0.25 }); },
  blunt: (t, o) => { ping(o, { f: 140, f1: 40, t, dur: 0.2, gain: 0.6 }); noise(o, { t, dur: 0.1, gain: 0.3, type: "lowpass", f: 1100 }); },
  heavy: (t, o) => { ping(o, { f: 110, f1: 32, t, dur: 0.32, gain: 0.7 }); noise(o, { t, dur: 0.22, gain: 0.4, type: "lowpass", f: 1600, f1: 300 }); noise(o, { t, dur: 0.1, gain: 0.2, type: "bandpass", f: 3000 }); },
  crit: (t, o) => { FX.slash(t, o); ping(o, { wave: "p25", f: 1760, f1: 2640, t: t + 0.03, dur: 0.16, gain: 0.06 }); ping(o, { f: 90, f1: 40, t, dur: 0.2, gain: 0.5 }); },
  zap: (t, o) => { voice(o, { wave: "square", f: 800, t, dur: 0.16, gain: 0.05, curve: jitter(24, 300, 1800) }); noise(o, { t, dur: 0.14, gain: 0.12, type: "highpass", f: 4500 }); },
  thunder: (t, o) => { noise(o, { t, dur: 0.06, gain: 0.5, type: "highpass", f: 2500 }); noise(o, { t, dur: 1.3, gain: 0.45, type: "lowpass", f: 2600, f1: 120 }); ping(o, { f: 70, f1: 32, t, dur: 1.0, gain: 0.4 }); },
  redbolt: (t, o) => { noise(o, { t, dur: 0.05, gain: 0.35, type: "highpass", f: 2200 }); noise(o, { t, dur: 0.7, gain: 0.3, type: "lowpass", f: 2000, f1: 140 }); ping(o, { f: 60, f1: 30, t, dur: 0.6, gain: 0.3 }); },
  bell: (t, o) => { for (const [m, g] of [[1, 0.12], [2.01, 0.07], [3.02, 0.05], [4.2, 0.03]]) ping(o, { f: 784 * m, t, dur: 1.1 / Math.sqrt(m), gain: g }); noise(o, { t, dur: 0.4, gain: 0.06, type: "highpass", f: 6000 }); },
  boom: (t, o) => { noise(o, { t, dur: 0.75, gain: 0.55, type: "lowpass", f: 1800, f1: 90 }); ping(o, { f: 95, f1: 28, t, dur: 0.55, gain: 0.6 }); },
  starfall: (t, o) => { for (let i = 0; i < 4; i++) ping(o, { f: 2400 - i * 200, f1: 320, t: t + i * 0.22, dur: 0.6, gain: 0.04 }); for (const n of ["C6", "E6", "G6", "C7"]) voice(o, { wave: "p12", f: N(n), t, dur: 1.2, gain: 0.025, attack: 0.3, vib: 0.01 }); },
  cast: (t, o) => { voice(o, { wave: "sine", f: 300, f1: 1400, t, dur: 0.3, gain: 0.07 }); noise(o, { t, dur: 0.3, gain: 0.08, type: "bandpass", f: 2500, f1: 6000, q: 3 }); },
  holycast: (t, o) => { ["E5", "A5", "C#6", "E6"].forEach((n, i) => ping(o, { wave: "triangle", f: N(n), t: t + i * 0.05, dur: 0.5, gain: 0.07 })); },
  glint: (t, o) => { ping(o, { f: 2600, t, dur: 0.25, gain: 0.05 }); ping(o, { f: 3900, t: t + 0.06, dur: 0.2, gain: 0.04 }); },
  heal: (t, o) => { ["C6", "E6", "G6", "C7"].forEach((n, i) => ping(o, { wave: "triangle", f: N(n), t: t + i * 0.06, dur: 0.35, gain: 0.08 })); noise(o, { t, dur: 0.5, gain: 0.04, type: "highpass", f: 7000 }); },
  guard: (t, o) => { ping(o, { wave: "p25", f: 520, f1: 780, t, dur: 0.12, gain: 0.05 }); ping(o, { f: 1560, t: t + 0.04, dur: 0.25, gain: 0.04 }); },
  block: (t, o) => { noise(o, { t, dur: 0.06, gain: 0.25, type: "bandpass", f: 3200, q: 2 }); ping(o, { f: 1900, t, dur: 0.4, gain: 0.07 }); ping(o, { f: 2850, t, dur: 0.3, gain: 0.04 }); },
  aegis: (t, o) => { for (const n of ["A5", "E6", "A6"]) voice(o, { wave: "sine", f: N(n), t, dur: 0.9, gain: 0.05, attack: 0.12, vib: 0.01, vibRate: 7, release: 0.4 }); },
  raise: (t, o) => { ["A4", "C#5", "E5", "A5", "C#6", "E6"].forEach((n, i) => voice(o, { wave: "triangle", f: N(n), t: t + i * 0.1, dur: 0.6, gain: 0.06, release: 0.3 })); },
  hurt: (t, o) => { noise(o, { t, dur: 0.12, gain: 0.32, type: "bandpass", f: 1300, q: 0.9 }); ping(o, { wave: "square", f: 240, f1: 100, t, dur: 0.12, gain: 0.05 }); },
  down: (t, o) => { voice(o, { wave: "p25", f: 440, f1: 110, t, dur: 0.5, gain: 0.06 }); },
  shatter: (t, o) => { noise(o, { t, dur: 0.4, gain: 0.22, type: "highpass", f: 3500 }); voice(o, { wave: "p25", f: 700, f1: 140, t, dur: 0.35, gain: 0.05 }); for (let i = 0; i < 6; i++) ping(o, { f: 2000 + Math.random() * 2600, t: t + 0.05 + i * 0.05, dur: 0.15, gain: 0.04 }); },
  poison: (t, o) => { for (let i = 0; i < 3; i++) ping(o, { f: 520 - i * 60, f1: 220, t: t + i * 0.08, dur: 0.1, gain: 0.08 }); },
  burn: (t, o) => { for (let i = 0; i < 5; i++) noise(o, { t: t + i * 0.045 + Math.random() * 0.02, dur: 0.04, gain: 0.16, type: "bandpass", f: 1500 + Math.random() * 2500, q: 2 }); noise(o, { t, dur: 0.35, gain: 0.08, type: "lowpass", f: 900 }); },
  sleep: (t, o) => { voice(o, { wave: "triangle", f: 660, f1: 440, t, dur: 0.35, gain: 0.07 }); voice(o, { wave: "triangle", f: 550, f1: 330, t: t + 0.38, dur: 0.45, gain: 0.06 }); },
  drain: (t, o) => { voice(o, { wave: "sine", f: 1000, f1: 260, t, dur: 0.5, gain: 0.08, vib: 0.05, vibRate: 14 }); },
  danger: (t, o) => { ping(o, { wave: "p25", f: 1760, t, dur: 0.07, gain: 0.05 }); ping(o, { wave: "p25", f: 1760, t: t + 0.11, dur: 0.07, gain: 0.05 }); },
  sting: (t, o) => { voice(o, { wave: "square", f: 500, t, dur: 0.14, gain: 0.05, curve: jitter(18, 220, 900) }); noise(o, { t, dur: 0.08, gain: 0.15, type: "bandpass", f: 2400 }); },
  foxfire: (t, o) => { noise(o, { t, dur: 0.8, gain: 0.16, type: "bandpass", f: 700, f1: 2800, q: 2, swell: true }); voice(o, { wave: "sine", f: 320, f1: 640, t, dur: 0.8, gain: 0.04, vib: 0.06, vibRate: 11 }); },
  toll: (t, o) => { for (const [m, g] of [[1, 0.16], [2.4, 0.08], [3.0, 0.05], [4.5, 0.03]]) ping(o, { f: 196 * m, t, dur: 1.9 / Math.sqrt(m), gain: g }); },
  slam: (t, o) => { FX.blunt(t, o); noise(o, { t, dur: 0.4, gain: 0.18, type: "bandpass", f: 900, f1: 300, q: 1 }); },
  dive: (t, o) => { noise(o, { t, dur: 0.4, gain: 0.2, type: "bandpass", f: 3200, f1: 500, q: 1.5 }); voice(o, { wave: "sine", f: 900, f1: 250, t, dur: 0.4, gain: 0.04 }); },
  wave: (t, o) => { noise(o, { t, dur: 1.6, gain: 0.4, type: "lowpass", f: 300, f1: 2400, swell: true }); noise(o, { t: t + 0.5, dur: 1.1, gain: 0.16, type: "highpass", f: 3000 }); },
  geyser: (t, o) => { noise(o, { t, dur: 1.5, gain: 0.35, type: "bandpass", f: 250, f1: 3200, q: 0.7, swell: true }); ping(o, { f: 55, f1: 30, t, dur: 1.4, gain: 0.35 }); },
  roar: (t, o) => {
    for (const [f, g] of [[82, 0.14], [86, 0.12], [123, 0.06]]) {
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(1300, t + 0.4); lp.frequency.linearRampToValueAtTime(300, t + 1.4); lp.connect(o);
      voice(lp, { wave: "sawtooth", f, f1: f * 0.8, t, dur: 1.3, gain: g, attack: 0.08, vib: 0.03, vibRate: 9, release: 0.3 });
    }
    noise(o, { t, dur: 1.4, gain: 0.22, type: "lowpass", f: 700, swell: true });
  },
  bite: (t, o) => { for (const d of [0, 0.12]) { noise(o, { t: t + d, dur: 0.12, gain: 0.35, type: "lowpass", f: 2200 }); ping(o, { wave: "square", f: 130, f1: 55, t: t + d, dur: 0.1, gain: 0.08 }); } },
  lull: (t, o) => { ["E5", "C5", "A4", "B4"].forEach((n, i) => voice(o, { wave: "triangle", f: N(n), t: t + i * 0.22, dur: 0.3, gain: 0.07, vib: 0.02, release: 0.2 })); },
  sink: (t, o) => { ping(o, { f: 70, f1: 28, t, dur: 2.2, gain: 0.45 }); noise(o, { t, dur: 2.2, gain: 0.22, type: "lowpass", f: 500, f1: 120, swell: true }); },
  levelup: (t, o) => { ["C5", "E5", "G5", "C6", "E6", "G6"].forEach((n, i) => ping(o, { wave: "p25", f: N(n), t: t + i * 0.05, dur: 0.14, gain: 0.05 })); },
  chest: (t, o) => { ping(o, { wave: "triangle", f: 180, f1: 120, t, dur: 0.12, gain: 0.2 }); ["G5", "C6", "E6", "G6", "C7"].forEach((n, i) => ping(o, { f: N(n), t: t + 0.25 + i * 0.07, dur: 0.4, gain: 0.06 })); },
  unity: (t, o) => { for (const n of ["C5", "G5", "E6"]) voice(o, { wave: "p12", f: N(n), t, dur: 0.8, gain: 0.04, attack: 0.15, vib: 0.01, release: 0.4 }); },
  mp: (t, o) => { ["A5", "C#6", "E6"].forEach((n, i) => ping(o, { wave: "sine", f: N(n), t: t + i * 0.06, dur: 0.3, gain: 0.05 })); },
};

/* ---------- the API the page uses ---------- */
export const audio = {
  get on() { return enabled; },
  // call from a user gesture: browsers only let sound start from one
  unlock() { if (!init()) return; if (enabled && ctx.state !== "running") ctx.resume(); },
  sfx(name, delay = 0) {
    if (!ctx || !enabled || !FX[name]) return;
    const now = ctx.currentTime;
    if (lastAt[name] && now - lastAt[name] < 0.04 && !delay) return; // three blows landing together sound as one
    lastAt[name] = now;
    FX[name](now + 0.005 + delay, sfxBus);
  },
  music(name) {
    if (!init() || !SONGS[name]) return;
    if (cur?.name === name) return;
    // the boss's second form keeps the same recording going rather than restarting it
    if (cur?.rec && buffers[TRACKS[name]?.file] && TRACKS[name].file === cur.file) { cur.name = name; return; }
    stopMusic(0.4);
    startSong(name, ctx.currentTime + 0.15);
  },
  stop(fade = 0.6) { stopMusic(fade); },
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem("vigil-sound", enabled ? "on" : "off"); } catch {}
    if (init()) { if (enabled) ctx.resume(); else ctx.suspend(); }
    return enabled;
  },
};
