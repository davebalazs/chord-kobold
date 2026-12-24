// The Smoglin plugin's synth, ported from Smoglin/Source (SynthEngine.h, CharacterFX.h, the voice in Main.cpp).
// One file on purpose: the page imports it for the panel, and the same text runs as the audio worklet.
export const PARAMS = ['family', 'oscShape', 'wave', 'detune', 'glide', 'texture', 'textureMix', 'glow', 'bloom', 'tail', 'space', 'charStack', 'charWidth'];
const [FAMILY, SHAPE, WAVE, DETUNE, GLIDE, TEXTURE, MIX, GLOW, BLOOM, TAIL, SPACE, STACK, WIDTH] = PARAMS.keys();
export const WAVES = ['Triangle Fold', 'Sine / Saw', 'Pulse Cloud', 'Soft Triangle', 'Pulse Width', 'Twin Saw', 'Organ Bloom', 'Phase Sine'];
export const TEXTURES = ['Tape Dust', 'Velvet Breath', 'Wood Spores', 'Glass Pollen', 'Moss Current', 'Ember Grain', 'Spore Dust', 'Cinder Flecks'];
export const PRESETS = [
  { cat: 'PAD', name: 'Warm Analog Haze', v: [0, 0, 0.45, 0.35, 0, 1, 0.2, 0.45, 0.6, 0.6, 0.45, 0.2, 0.55] },
  { cat: 'PAD', name: 'Dark Breathing Drone', v: [0, 3, 0.3, 0.15, 0, 4, 0.55, 0.22, 0.8, 0.8, 0.6, 0.55, 0.2] },
  { cat: 'PAD', name: 'Shimmering Glass Choir', v: [0, 7, 0.55, 0.2, 0, 3, 0.4, 0.78, 0.7, 0.9, 0.85, 0.7, 0.8] },
  { cat: 'PAD', name: 'Wide Supersaw Sunrise', v: [0, 5, 0.7, 0.55, 0, 0, 0.12, 0.62, 0.45, 0.65, 0.5, 0.35, 1] },
  { cat: 'PAD', name: 'Dusty Tape Strings', v: [0, 1, 0.85, 0.3, 0, 0, 0.5, 0.4, 0.55, 0.55, 0.35, 0, 0.45] },
  { cat: 'PAD', name: 'Slow Hollow Pulse Swell', v: [4, 4, 0.6, 0.25, 0, 4, 0.35, 0.5, 0.95, 0.75, 0.55, 0.15, 0.6] },
  { cat: 'PAD', name: 'Gliding Ghost Organ', v: [0, 6, 0.7, 0.12, 0.35, 6, 0.25, 0.55, 0.35, 0.7, 0.7, 0.45, 0.3] },
  { cat: 'PAD', name: 'Crackling Ember Cloud', v: [0, 2, 0.4, 0.45, 0, 7, 0.6, 0.35, 0.65, 0.85, 0.75, 0, 0.7] },
  { cat: 'KEYS', name: 'Mellow Electric Piano', v: [1, 7, 0.35, 0.06, 0, 1, 0.1, 0.5, 0.02, 0.3, 0.2, 0, 0.25] },
  { cat: 'KEYS', name: 'Bright Bell Piano', v: [1, 7, 0.85, 0.1, 0, 3, 0.2, 0.8, 0, 0.45, 0.4, 0.6, 0.35] },
  { cat: 'KEYS', name: 'Full Drawbar Organ', v: [1, 6, 0.95, 0.02, 0, 0, 0.05, 0.7, 0.05, 0.2, 0.55, 0.8, 0.1] },
  { cat: 'KEYS', name: 'Funky Square Clav', v: [2, 2, 0.9, 0.03, 0, 2, 0.25, 0.7, 0, 0.08, 0.05, 0.25, 0] },
  { cat: 'KEYS', name: 'Wobbly Cassette Keys', v: [1, 3, 0.6, 0.22, 0, 0, 0.6, 0.38, 0.03, 0.35, 0.25, 0, 0.3] },
  { cat: 'KEYS', name: 'Soft Felt Upright', v: [4, 0, 0.15, 0.04, 0, 5, 0.15, 0.3, 0.04, 0.4, 0.3, 0.2, 0.15] },
  { cat: 'KEYS', name: 'Wide Poly Stabs', v: [1, 5, 0.55, 0.3, 0, 6, 0.15, 0.6, 0, 0.15, 0.3, 0.4, 0.85] },
  { cat: 'PLUCK', name: 'Crisp Glass Harp', v: [2, 7, 0.65, 0.05, 0, 3, 0.35, 0.82, 0, 0.3, 0.5, 0.5, 0.4] },
  { cat: 'PLUCK', name: 'Muted Wooden Kalimba', v: [2, 3, 0.25, 0.02, 0, 2, 0.55, 0.35, 0.005, 0.15, 0.2, 0.3, 0] },
  { cat: 'PLUCK', name: 'Snappy Saw Pluck', v: [2, 1, 1, 0.12, 0, 5, 0.1, 0.72, 0, 0.12, 0.15, 0.2, 0.5] },
  { cat: 'PLUCK', name: 'Hollow Square Marimba', v: [2, 2, 0.55, 0, 0, 2, 0.2, 0.45, 0, 0.2, 0.3, 0, 0.2] },
  { cat: 'PLUCK', name: 'Wide Supersaw Pluck', v: [2, 5, 0.8, 0.4, 0, 0, 0.1, 0.78, 0, 0.25, 0.55, 0.45, 1] },
  { cat: 'PLUCK', name: 'Gritty Narrow Pulse', v: [2, 4, 0.85, 0.08, 0, 7, 0.45, 0.6, 0, 0.1, 0.1, 0.15, 0.15] },
  { cat: 'PLUCK', name: 'Dreamy Echo Pluck', v: [2, 0, 0.5, 0.15, 0, 1, 0.3, 0.55, 0, 0.5, 1, 0.3, 0.6] },
  { cat: 'PLUCK', name: 'Rubbery Gliding Sub', v: [2, 1, 0.6, 0.05, 0.25, 4, 0.3, 0.42, 0, 0.18, 0.2, 0.6, 0] },
  { cat: 'ARP', name: 'Bubbling Resonant Steps', v: [2, 1, 0.9, 0.02, 0.18, 4, 0.4, 0.6, 0, 0.08, 0.2, 0.3, 0] },
  { cat: 'ARP', name: 'Sparkling Bell Cascade', v: [2, 7, 0.9, 0.07, 0, 3, 0.3, 0.85, 0, 0.35, 0.7, 0.75, 0.5] },
  { cat: 'ARP', name: 'Tight Clean Square', v: [2, 4, 0.5, 0, 0, 0, 0, 0.55, 0, 0.05, 0.05, 0.35, 0] },
  { cat: 'ARP', name: 'Sliding Saw Runner', v: [3, 5, 0.65, 0.2, 0.4, 6, 0.2, 0.58, 0.03, 0.2, 0.45, 0.2, 0.55] },
  { cat: 'ARP', name: 'Deep Rolling Sub', v: [4, 3, 0.75, 0.03, 0, 5, 0.2, 0.3, 0, 0.1, 0, 0.9, 0] },
  { cat: 'ARP', name: 'Twinkling Music Box', v: [2, 6, 0.5, 0.04, 0, 3, 0.45, 0.9, 0, 0.45, 0.6, 1, 0.2] },
  { cat: 'ARP', name: 'Hazy Washed-Out Arp', v: [0, 0, 0.35, 0.25, 0, 1, 0.35, 0.45, 0.3, 0.7, 0.9, 0.25, 0.9] },
];

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap1 = (x) => (x >= 1 ? x - 1 : x);
const SN = Float64Array.from({ length: 4098 }, (_, i) => Math.sin((TAU * i) / 4096));   // sine by table, error under 3e-7
const sin1 = (p) => { p = (p - Math.floor(p)) * 4096; const i = p | 0; return SN[i] + (p - i) * (SN[i + 1] - SN[i]); };
function blep(t, d) { if (t < d) { t /= d; return 2 * t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + 2 * t + 1; } return 0; }
export function wave(p, d, shape, mix) {
  if (shape === 4) { const w = 0.5 - 0.43 * mix; return (p < w ? 1 : -1) + blep(p, d) - blep(wrap1(p + 1 - w), d) - (2 * w - 1); }
  if (shape === 5) { const q = wrap1(p + 0.05 + mix * 0.45); return 0.5 * (2 * p - 1 - blep(p, d) + 2 * q - 1 - blep(q, d)); }
  const s = sin1(p);
  if (shape === 6) { let sum = s, norm = 1, prev = s; const c2 = 2 * sin1(p + 0.25); let cur = c2 * s; for (let h = 2; h <= 8; h++) { if (h * d < 0.47) { const a = mix / (h * 0.65); sum += a * cur; norm += a; } const n = c2 * cur - prev; prev = cur; cur = n; } return sum / norm; }
  if (shape === 7) return sin1(p + (mix * clamp((0.47 / d - 1) / 8, 0, 1) * 2.5 * s) / TAU);
  if (shape === 1) return s * (1 - mix) + (2 * p - 1 - blep(p, d)) * mix;
  if (shape === 2) return s * (1 - mix) + ((p < 0.5 ? 1 : -1) + blep(p, d) - blep(wrap1(p + 0.5), d)) * mix;
  let tri = 0; const s2 = s * s; if (d < 0.47) tri += s; if (3 * d < 0.47) tri -= (s * (3 - 4 * s2)) / 9; if (5 * d < 0.47) tri += (s * (5 + s2 * (-20 + 16 * s2))) / 25; if (7 * d < 0.47) tri -= (s * (7 + s2 * (-56 + s2 * (112 - 64 * s2)))) / 49; tri *= 0.81;
  return shape === 3 ? s * (1 - mix) + tri * mix : tri * (1 - mix) + (2 * p - 1 - blep(p, d)) * mix;
}
const TEX = (() => {                                   // the plugin's eight movement tables, same seeds
  const N = 4096, T = Array.from({ length: 8 }, () => new Float32Array(N)), f = Math.fround; let seed = 7193, gs = 19471, low = 0, soft = 0, fl = 0;
  const next = (s) => (Math.imul(1664525, s) + 1013904223) >>> 0, noise = (s) => f(s >>> 8) / 8388608 - 1;
  for (let i = 0; i < N; i++) {
    seed = next(seed); const n = noise(seed), t = (TAU * i) / N; low += 0.03 * (n - low);
    T[0][i] = 0.35 * n + 0.65 * Math.sin(13 * t); T[1][i] = low * 3; T[2][i] = Math.sin(31 * t) * Math.sin(7 * t); T[3][i] = 0.5 * Math.sin(67 * t) + 0.3 * Math.sin(113 * t); T[4][i] = Math.sin(3 * t) * Math.sin(5 * t); T[5][i] = Math.tanh(n * 2) * 0.6;
    gs = next(gs); const g = noise(gs); soft += 0.22 * (g - soft); T[6][i] = Math.tanh(soft * 2.4) * 0.75; fl = 0.91 * fl + ((gs & 255) < 4 ? g * 0.9 : 0); T[7][i] = Math.tanh(fl * 3) * 0.8;
  }
  for (const x of T) { const seam = x[0] - x[N - 1]; for (let i = 0; i < 128; i++) x[N - 1 - i] += seam * (1 - i / 128); }
  return T;
})();
export function texture(type, phase) { const p = phase * 4096, i = p & 4095, fr = p - Math.floor(p), T = TEX[type]; return T[i] + fr * (T[(i + 1) & 4095] - T[i]); }

const SAT = Float64Array.from({ length: 129 }, (_, i) => Math.tanh(-5 + (Math.min(i, 127) * 10) / 127));
const sat = (x) => { const p = 12.7 * clamp(x, -5, 5) + 63.5, i = p | 0; return SAT[i] + (p - i) * (SAT[i + 1] - SAT[i]); };
class Ramp {                                           // JUCE SmoothedValue
  constructor(steps, v) { this.steps = steps; this.v = this.to = v; this.n = 0; this.d = 0; }
  set(x) { if (Math.abs(x - this.to) < 1e-9) return; this.to = x; this.n = this.steps; this.d = (x - this.v) / this.n; }
  next() { if (this.n <= 0) return this.to; if (--this.n > 0) this.v += this.d; else this.v = this.to; return this.v; }
  snap() { this.v = this.to; this.n = 0; }
}
class Adsr {
  constructor(sr) { this.sr = sr; this.st = 0; this.v = 0; }
  on(a, d, s, r) { this.a = 1 / (a * this.sr); this.d = (1 - s) / (d * this.sr); this.s = s; this.r = r; this.v = 0; this.st = 1; }
  off(r) { if (!this.st) return; this.rr = this.v / (r * this.sr); this.st = 4; }
  next() {
    if (this.st === 1) { this.v += this.a; if (this.v >= 1) { this.v = 1; this.st = 2; } } else if (this.st === 2) { this.v -= this.d; if (this.v <= this.s) { this.v = this.s; this.st = 3; } } else if (this.st === 4) { this.v -= this.rr; if (this.v <= 0) { this.v = 0; this.st = 0; } }
    return this.v;
  }
}
const bassGuard = (hz) => { const x = clamp((hz - 35) / 55, 0, 1); return x * x * (3 - 2 * x); }, widthGuard = (hz) => clamp((hz - 60) / 160, 0, 1);
class Voice {
  constructor(sr) { this.sr = sr; this.amp = new Adsr(sr); this.con = new Adsr(sr); const n = Math.floor(0.05 * sr); this.sc = -TAU / sr; this.cut = new Ramp(n, Math.exp(200 * this.sc)); this.res = new Ramp(n, 0.1); this.L = new Float64Array(5); this.R = new Float64Array(5); Object.assign(this, { a: 0, b: 0, tex: 0, g: 0.4, m: 0.15, w: 0.22, dt: 0.18, key: -1 }); }
  start(key, note, vel, P, from, secs) {
    Object.assign(this, { key, note, vel, from, secs, el: 0, gate: true, stack: 0, width: 0, low: 0, lp: 0.17, rp: 0.63, age: 0, e0: -1 });
    this.L.fill(0); this.R.fill(0); this.cut.snap(); this.res.snap(); const at = 0.002 + 2 * P[BLOOM] ** 2;
    this.amp.on(at, 0.12 + P[FAMILY] * 0.09, P[FAMILY] === 2 ? 0 : 0.72); this.con.on(at, 0.25, 0.15);
  }
  stop(P, fast) { this.gate = false; const r = fast || 0.05 + 5 * P[TAIL] ** 2; this.amp.off(r); this.con.off(fast || 0.2); }
  render(P, L, R, from, to, bend) {
    const sr = this.sr, sm = 1 - Math.exp(-1 / (sr * 0.02)), shape = P[SHAPE], tx = P[TEXTURE], gT = 0.07 + 0.93 * P[GLOW], A = this.L, B = this.R, top = sr * 0.42, tstep = (0.08 + tx * 0.017) / sr; let { a, b, tex, g, m, w, dt, stack, width, low, lp, rp, age } = this;
    for (let i = from; i < to; i++) {
      g += sm * (gT - g); m += sm * (P[MIX] - m); w += sm * (P[WAVE] - w); dt += sm * (P[DETUNE] - dt); stack += sm * (P[STACK] - stack); width += sm * (P[WIDTH] - width);
      let n = this.note; if (this.el < this.secs) { this.el += 1 / sr; const t = Math.min(1, this.el / this.secs); n = this.from + (this.note - this.from) * t * t * (3 - 2 * t); }
      if (((i - from) & 15) === 0 || this.el < this.secs) { this.hz = 440 * 2 ** ((n + bend - 69) / 12); this.det = 2 ** ((dt * 32) / 1200); this.ratio = width > 0.0001 ? 2 ** ((2 + 12 * width * width) / 1200) : 1; this.gc = 100 * 100 ** g * 2 ** ((n - 60) / 48); }
      const hz = this.hz, d = Math.min(0.44, hz / sr), d2 = Math.min(0.44, d * this.det); a += d; if (a >= 1) a -= 1; b += d2; if (b >= 1) b -= 1; tex += tstep; if (tex >= 1) tex -= 1;
      const t = texture(tx, tex), alt = clamp(w + t * m * 0.35, 0, 1), raw = 0.5 * (wave(a, d, shape, alt) + wave(b, d2, shape, w)) * (1 + t * m * 0.18);
      // Stack and Width: octave layers and stereo unison, narrow in the bass
      low += d * 0.5; if (low >= 1) low -= 1; const dl = d / this.ratio, dr = Math.min(0.44, d * this.ratio); lp += dl; if (lp >= 1) lp -= 1; rp += dr; if (rp >= 1) rp -= 1;
      const lo = 0.65 * stack * bassGuard(hz * 0.5), hi = 0.5 * stack * clamp((top - hz * 2 * this.ratio) / (sr * 0.08), 0, 1), spread = 0.8 * width * (0.5 + 0.5 * width) * (age < 0.6 ? 1 - Math.exp(-age / 0.015) : 1); age += 1 / sr; let l = raw, r = raw;
      const ms = spread * widthGuard(hz), us = spread * widthGuard(hz * 2);
      if (ms > 0.0001) { const k = 1 / Math.sqrt(1 + ms * ms); l = (raw + ms * wave(lp, dl, shape, alt)) * k; r = (raw + ms * wave(rp, dr, shape, alt)) * k; }
      if (hi > 0.0001) { const u = wave(wrap1(a * 2), Math.min(0.44, d * 2), shape, alt); let ul = u, ur = u; if (us > 0.0001) { const k = 1 / Math.sqrt(1 + us * us); ul = (u + us * wave(wrap1(lp * 2), Math.min(0.44, dl * 2), shape, alt)) * k; ur = (u + us * wave(wrap1(rp * 2), Math.min(0.44, dr * 2), shape, alt)) * k; } l += hi * ul; r += hi * ur; }
      if (lo > 0.0001) { const s = lo * wave(low, d * 0.5, shape, alt); l += s; r += s; }
      const k = 1 / Math.sqrt(1 + lo * lo + hi * hi), lev = this.amp.next(), env = this.con.next(); l = Math.tanh(l * k); r = Math.tanh(r * k);
      if (env !== this.e0 || this.gc !== this.g0) { this.e0 = env; this.g0 = this.gc; this.cut.set(Math.exp(clamp(this.gc * 2 ** (env * 1.5), 35, top) * this.sc)); } this.res.set(0.1 + (0.08 + g * 0.28) * 0.9); const a1 = this.cut.next(), q = this.res.next(), v = lev * this.vel * 0.12;
      L[i] += ladder(l, A, a1, q) * v; R[i] += ladder(r, B, a1, q) * v;
      if (!this.amp.st) { this.key = -1; break; }
    }
    Object.assign(this, { a, b, tex, g, m, w, dt, stack, width, low, lp, rp, age });
  }
}
function ladder(x, s, a1, k) {
  const g = 1 - a1, b0 = g * 0.76923076923, b1 = g * 0.23076923076, dx = sat(x), a = dx - 4 * k * (sat(s[4]) - dx * 0.5), b = b1 * s[0] + a1 * s[1] + b0 * a, c = b1 * s[1] + a1 * s[2] + b0 * b, d = b1 * s[2] + a1 * s[3] + b0 * c, e = b1 * s[3] + a1 * s[4] + b0 * d;
  s[0] = a; s[1] = b; s[2] = c; s[3] = d; s[4] = e; return e * 1.2;
}
class Room {                                           // JUCE Reverb (Freeverb), wet only, width 0.8
  constructor(sr) { const S = (n) => new Float32Array(Math.floor((Math.floor(sr) * n) / 44100)); this.c = [0, 23].map((o) => [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => ({ b: S(n + o), i: 0, z: 0 }))); this.p = [0, 23].map((o) => [556, 441, 341, 225].map((n) => ({ b: S(n + o), i: 0 }))); }
  clear() { for (const x of [...this.c.flat(), ...this.p.flat()]) { x.b.fill(0); x.z = 0; } }
  run(ch, x, damp, fb) {
    let o = 0; const C = this.c[ch], A = this.p[ch];
    for (let j = 0; j < 8; j++) { const c = C[j], y = c.b[c.i]; c.z = y * (1 - damp) + c.z * damp; c.b[c.i] = x + c.z * fb; if (++c.i >= c.b.length) c.i = 0; o += y; }
    for (let j = 0; j < 4; j++) { const c = A[j], y = c.b[c.i]; c.b[c.i] = o + y * 0.5; if (++c.i >= c.b.length) c.i = 0; o = y - o; }
    return o;
  }
}
class Portal {                                         // dotted-eighth cross echoes into a room
  constructor(sr) { this.sr = sr; this.e = [0, 1].map(() => new Float32Array(Math.floor(sr * 3) + 8)); this.room = new Room(sr); this.clear(); }
  clear() { this.e.forEach((x) => x.fill(0)); this.room.clear(); Object.assign(this, { h: 0, p: 0, rf: 0, rs: 0, duck: 1, lag: 0, h0: 0, h1: 0, t0: 0, t1: 0, off: true, quiet: 0 }); }
  read(v) { const n = v.length; let p = this.h - this.lag; if (p < 0) p += n; const i = p | 0, f = p - i; return v[i] * (1 - f) + v[i + 1 >= n ? 0 : i + 1] * f; }
  run(L, R, n, to, bpm) {
    if (to <= 0 && this.p < 1e-4) { if (!this.off) this.clear(); return; } this.off = false;
    const sr = this.sr, co = (s) => 1 - Math.exp(-1 / (sr * s)), sm = co(0.035), ts = co(0.15), hp = 1 - Math.exp((-TAU * 180) / sr), fa = co(0.008), fr = co(0.04), sl = co(0.12), da = co(0.005), dr = co(0.14), [E0, E1] = this.e, want = clamp((sr * 60 / Math.max(30, bpm)) * 0.75, 1, E0.length - 2); if (!this.lag) this.lag = want;
    const damp = (0.45 + 0.43 * to) * 0.4, fb = (0.2 + 0.75 * to) * 0.28 + 0.7, tone = 1 - Math.exp((-TAU * Math.min(sr * 0.42, 6800 - 4000 * this.p)) / sr), cap = 0.001 ** (this.lag / sr / 12);
    for (let i = 0; i < n; i++) {
      this.p += sm * (to - this.p); this.lag += ts * (want - this.lag); const p = this.p, l = L[i], r = R[i], mid = (l + r) * 0.5, side = (l - r) * 0.175, pw = (l * l + r * r) * 0.5;
      this.rf += (pw > this.rf ? fa : fr) * (pw - this.rf); this.rs += sl * (pw - this.rs); const lev = Math.sqrt(this.rf), on = Math.max(0, lev - Math.sqrt(this.rs)), td = 1 - 0.5 * (1 - 1 / (1 + p * (9 * lev + 20 * on))); this.duck += (td < this.duck ? da : dr) * (td - this.duck);
      const gate = to > 0 ? 1 : p, fbk = Math.min(0.14 + 0.64 * p, cap); this.h0 += hp * (mid + side - this.h0); this.h1 += hp * (mid - side - this.h1); const s0 = (mid + side - this.h0) * gate, s1 = (mid - side - this.h1) * gate;
      this.t0 += tone * (this.read(E0) - this.t0); this.t1 += tone * (this.read(E1) - this.t1); const d0 = this.t0, d1 = this.t1; E0[this.h] = Math.tanh(s0 * 0.85 + d1 * fbk); E1[this.h] = Math.tanh(s1 * 0.5 + d0 * fbk); if (++this.h >= E0.length) this.h = 0;
      const wg = 0.12 + 0.36 * p, x = (d0 + d1) * wg * 0.015, o0 = this.room.run(0, x, damp, fb), o1 = this.room.run(1, x, damp, fb), am = p * (0.35 + 0.65 * p) * this.duck, y0 = am * (d0 * 0.65 + (o0 * 2.7 + o1 * 0.3) * 0.28), y1 = am * (d1 * 0.65 + (o1 * 2.7 + o0 * 0.3) * 0.28);
      L[i] += y0; R[i] += y1; this.quiet = Math.abs(y0) + Math.abs(y1) + Math.abs(s0) + Math.abs(s1) + Math.abs(d0) + Math.abs(d1) > 1e-5 ? 0 : this.quiet + 1;
    }
  }
}
export class Engine {
  constructor(sr, voices = 16) { this.sr = sr; this.V = Array.from({ length: voices }, () => new Voice(sr)); this.portal = new Portal(sr); this.P = [...PRESETS[0].v]; this.bpm = 90; this.ev = []; this.mod = this.modTo = 0; this.lfo = 0; this.lane = [0, 1, 2].map(() => ({ last: -9, now: [], old: [], gap: 9 })); this.idle = true; this.cg = [1, 1, 1]; this.cgTo = [1, 1, 1]; this.tl = new Float32Array(256); this.tr = new Float32Array(256); }
  post(e) { let i = this.ev.length; while (i > 0 && this.ev[i - 1].t > e.t) i--; this.ev.splice(i, 0, e); this.idle = false; }
  do(e, now) {
    const P = this.P;
    if (e.k === 'on') {
      const L = this.lane[e.ch] || this.lane[0]; if (now - L.last > 0.1) { L.gap = now - L.last; L.old = L.now; L.now = []; } L.last = now; L.now.push(e.note);
      let from = e.note, secs = 0; if (P[GLIDE] >= 0.001 && L.old.length && L.gap < 12) { from = L.old.reduce((a, n) => (Math.abs(n - e.note) < Math.abs(a - e.note) ? n : a)); secs = Math.min(0.008 + 0.892 * P[GLIDE] ** 1.65, L.gap * 0.9); }
      const key = e.ch * 128 + e.note; for (const v of this.V) if (v.key === key && v.gate) v.stop(P, 0.02);
      let v = this.V.find((x) => x.key < 0); if (!v) { v = this.V.reduce((a, x) => (x.amp.v + (x.gate ? 2 : 0) < a.amp.v + (a.gate ? 2 : 0) ? x : a)); } v.start(key, e.note, e.vel, P, from, secs);
    } else if (e.k === 'off') { for (const v of this.V) if (v.key === e.ch * 128 + e.note && v.gate) v.stop(P); }
    else if (e.k === 'all') { this.ev.length = 0; for (const v of this.V) if (v.key >= 0) v.stop(P, 0.04); }
  }
  render(L, R, n, time) {
    if (this.idle) return; let at = 0; const w = 1 - Math.exp(-n / (this.sr * 0.05)); this.mod += w * (this.modTo - this.mod); this.lfo = (this.lfo + (5.1 * n) / this.sr) % 1; const bend = this.mod * 0.3 * Math.sin(TAU * this.lfo);
    const g = this.cg.map((x, i) => (this.cg[i] = x + w * (this.cgTo[i] - x))), own = g.some((x) => Math.abs(x - 1) > 0.002) && n <= 256;
    const run = (to) => { if (to > at) for (const v of this.V) if (v.key >= 0) { if (!own) { v.render(this.P, L, R, at, to, bend); continue; } const { tl, tr } = this, k = g[v.key >> 7] ?? 1; tl.fill(0, at, to); tr.fill(0, at, to); v.render(this.P, tl, tr, at, to, bend); for (let i = at; i < to; i++) { L[i] += tl[i] * k; R[i] += tr[i] * k; } } at = to; };
    while (this.ev.length && this.ev[0].t < time + n / this.sr) { const e = this.ev.shift(); run(clamp(Math.round((e.t - time) * this.sr), at, n)); this.do(e, Math.max(e.t, time)); }
    run(n); this.portal.run(L, R, n, this.P[SPACE], this.bpm);
    if (!this.ev.length && this.V.every((v) => v.key < 0) && (this.portal.off || this.portal.quiet > this.sr * 4)) { this.idle = true; this.portal.clear(); }   // asleep: costs nothing
  }
}
if (globalThis.registerProcessor) registerProcessor('smoglin', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.e = new Engine(sampleRate); const take = (d) => { if (d.k === 'set') this.e.P = d.v; else if (d.k === 'bpm') this.e.bpm = d.v; else if (d.k === 'mod') this.e.modTo = d.v; else if (d.k === 'mix') this.e.cgTo = d.v; else if (d.k === 'all') this.e.do(d, 0); else this.e.post(d); }; this.port.onmessage = ({ data }) => take(data); for (const m of o?.processorOptions?.first || []) { take(m); if (m.k === 'set') this.e.P = [...m.v]; } }
  process(_, [o]) { this.e.render(o[0], o[1] || o[0], o[0].length, currentTime); return true; }
});
