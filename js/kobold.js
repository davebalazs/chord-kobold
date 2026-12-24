// The phone's own instruments, computed live in an audio worklet. No samples: every note is a small physical or circuit model.
//   ep      tine in front of a magnetic pickup       keys   hammer, two strings per partial, soundboard
//   pad     six drifting saws, stereo 24 dB filter   pluck  four oscillators, fast 24 dB filter
//   guitar  two string polarisations and a body      organ  nine drawbars, key contacts, rotating speaker
//   bells   struck bars and glass, beating in pairs
/* Every sound has eight knobs: [name, default 0..1]. The last two are always Space (reverb, set up in synth.js) and Bass. */
export const KNOBS = {
  ep: [['Bark', 0.45], ['Bell', 0.4], ['Decay', 0.5], ['Drive', 0.2], ['Tremolo', 0.3], ['Chorus', 0.3], ['Space', 0.3], ['Bass', 0.5]],
  keys: [['Hammer', 0.35], ['Body', 0.5], ['Decay', 0.5], ['Noise', 0.35], ['Age', 0.2], ['Width', 0.5], ['Space', 0.35], ['Bass', 0.5]],
  pad: [['Bright', 0.4], ['Rise', 0.35], ['Fade', 0.45], ['Detune', 0.45], ['Motion', 0.4], ['Air', 0.25], ['Space', 0.5], ['Bass', 0.5]],
  pluck: [['Bright', 0.45], ['Snap', 0.5], ['Decay', 0.4], ['Reso', 0.3], ['Detune', 0.4], ['Echo', 0.25], ['Space', 0.35], ['Bass', 0.5]],
  guitar: [['Pick', 0.45], ['Bright', 0.5], ['Decay', 0.55], ['Body', 0.5], ['Drive', 0], ['Chorus', 0.15], ['Space', 0.35], ['Bass', 0.5]],
  organ: [['Low', 0.7], ['Mid', 0.55], ['High', 0.25], ['Click', 0.35], ['Rotor', 0.3], ['Drive', 0.25], ['Space', 0.35], ['Bass', 0.5]],
  chamber: [['Flow', 0.5], ['Swell', 0.45], ['Bright', 0.5], ['Winds', 0.35], ['Horn', 0.35], ['Harp', 0.3], ['Space', 0.55], ['Bass', 0.5]],   // the orchestra lives in chamber.js
  bells: [['Strike', 0.4], ['Glass', 0.35], ['Decay', 0.5], ['Shimmer', 0.4], ['Sub', 0.3], ['Echo', 0.2], ['Space', 0.5], ['Bass', 0.5]],
};
export const defaults = (id) => KNOBS[id].map((k) => k[1]);
export const SPACE = 6; const BASS = 7, TAU = Math.PI * 2, B = 32, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), hz = (n) => 440 * 2 ** ((n - 69) / 12), lerp = (a, b, x) => a + (b - a) * x;
/* Loudness match between the sounds, measured with tests/sounds.html. */
const LEVEL = { ep: 0.65, keys: 0.47, pad: 1.1, pluck: 1.02, guitar: 1.2, organ: 0.31, bells: 0.257 };
const SIN = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((i / 4096) * TAU));
const sn = (p) => { const x = (p - Math.floor(p)) * 4096, i = x | 0; return SIN[i] + (SIN[i + 1] - SIN[i]) * (x - i); };
const blep = (p, w) => { if (p < w) { const t = p / w; return t + t - t * t - 1; } if (p > 1 - w) { const t = (p - 1) / w; return t * t + t + t + 1; } return 0; };
const lnc = (x) => { const a = Math.abs(x); return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2; };
let seed = 22222; const rnd = () => { seed = (seed * 1664525 + 1013904223) | 0; return seed / 2147483648; };   // -1..1

/* Tube-like saturation with first-order antiderivative anti-aliasing. A small bias adds even harmonics. */
class Drive {
  constructor() { this.x = this.F = 0; }
  run(b, n, amt) {
    const g = 1 + amt * amt * 14, bias = 0.18 * amt, off = Math.tanh(bias), out = 1 / g ** 0.72; let x1 = this.x, F1 = this.F;
    for (let i = 0; i < n; i++) { const x = b[i] * g + bias, F = lnc(x), d = x - x1; b[i] = ((Math.abs(d) > 1e-4 ? (F - F1) / d : Math.tanh((x + x1) / 2)) - off) * out; x1 = x; F1 = F; }
    this.x = x1; this.F = F1;
  }
}
class Line {                                            // delay line with smooth (Hermite) reading
  constructor(len) { let n = 1; while (n < len + 8) n <<= 1; this.b = new Float32Array(n); this.m = n - 1; this.w = 0; }
  put(x) { this.w = (this.w + 1) & this.m; this.b[this.w] = x; }
  get(d) { const i = Math.floor(d), f = d - i, b = this.b, m = this.m, w = this.w, y0 = b[(w - i + 1) & m], y1 = b[(w - i) & m], y2 = b[(w - i - 1) & m], y3 = b[(w - i - 2) & m], c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2); return ((c3 * f + c2) * f + c1) * f + y1; }
}
class Pole { constructor() { this.y = 0; } lp(b, n, k) { let y = this.y; for (let i = 0; i < n; i++) b[i] = y += k * (b[i] - y); this.y = Math.abs(y) < 1e-15 ? 0 : y; } hp(b, n, k) { let y = this.y; for (let i = 0; i < n; i++) { y += k * (b[i] - y); b[i] -= y; } this.y = Math.abs(y) < 1e-15 ? 0 : y; } }

const X = new Float32Array(B), Y = new Float32Array(B), E = new Float32Array(B);
/* ---- voices: start() reads the knobs once, render() adds one block to L and R and returns false when silent ---- */
class Voice {
  constructor(sr) { this.sr = sr; this.kind = ''; this.key = -1; this.c = new Float64Array(200); this.w = new Float64Array(200); this.r = new Float64Array(200); this.y1 = new Float64Array(200); this.y2 = new Float64Array(200); this.g = new Float64Array(200); this.l = new Float64Array(200); this.q = new Float64Array(200); this.dl = [new Line(sr / 25), new Line(sr / 25)]; this.ph = new Float64Array(16); this.z = new Float64Array(16); }
  on(kind, key, note, vel, P, ticks) {
    Object.assign(this, { kind, key, note, vel, gate: true, t: 0, f: hz(note), cut: 1, cutTo: 1, pan: clamp((note - 62) / 40, -1, 1), a: 0, peak: 1, age: ticks }); this.z.fill(0); for (let i = 0; i < 16; i++) this.ph[i] = (rnd() + 1) / 2; this['on_' + kind](P);
  }
  off() { this.gate = false; this.t1 = this.t; if (this.kind === 'modal') this.damp(); if (this.kind === 'string') this.tune(this.mute, 0.55); }
  kill() { this.cutTo = 0; }
  render(P, L, R, n, bend) {
    const c0 = this.cut; if (this.cutTo < 1) { this.cut = Math.max(0, this.cut - n / (this.sr * 0.03)); }
    const live = this['do_' + this.kind](P, L, R, n, bend, c0, (this.cut - c0) / n); this.t += n / this.sr; if (!live || this.cut <= 0) { this.key = -1; this.gate = false; }
  }

  /* tine piano: the tine swings before a pickup, so hard notes bark and settle into a round tone */
  on_tine() { this.amp = 0.35 * this.vel ** 1.15; this.long = 2 ** ((60 - this.note) / 22); this.ph.fill(0); this.f *= 2 ** ((rnd() * 1.4) / 1200); this.e = 1; this.b1 = this.b2 = 1; this.th = 1; this.rel = 1; this.last = 0; }
  flux(u, off) { u += off; return 1 / (1 + u * u); }
  do_tine(P, L, R, n, bend, cut, dc) {
    const { sr, f, vel } = this, w = (f / sr) * bend, T = 5.5 * this.long * 2 ** ((P[2] - 0.5) * 3.2), de = Math.exp(-6.9 / (sr * T)), fast = Math.exp(-1 / (sr * 0.32 * this.long)), d1 = Math.exp(-1 / (sr * 0.22 * this.long * (0.6 + P[1]))), d2 = Math.exp(-1 / (sr * 0.045)), dt = Math.exp(-1 / (sr * 0.006)), r0 = this.rel, dr = this.gate ? 1 : Math.exp(-1 / (sr * (0.055 + 0.03 * this.long)));
    const off = 0.48 - 0.18 * P[0], hot = (0.32 + 2.2 * P[0] * (0.2 + 0.8 * vel * vel)) * clamp(this.long, 0.6, 1.2), slope = (2 * off) / (1 + off * off) ** 2, norm = this.amp / (hot * slope) / (TAU * w), w1 = w * (f * 6.27 < 9500 ? 6.27 : 4.02), w2 = w * (f * 17.5 < 13000 ? 17.55 : 11.3), b1 = 0.07 * P[1] * (0.3 + vel), b2 = 0.02 * P[1] * vel, gl = Math.cos((0.5 + this.pan * 0.22) * Math.PI / 2) * 1.41, gr = Math.sin((0.5 + this.pan * 0.22) * Math.PI / 2) * 1.41, ph = this.ph; if (!this.t) this.last = this.flux(0, off);
    for (let i = 0; i < n; i++) {
      this.e *= de; this.a = this.a * fast; const atk = 1 - Math.exp(-(this.t + i / sr) / 0.0012), A = this.e * (0.62 + 0.38 * Math.exp(-(this.t + i / sr) / (0.35 * this.long))); ph[0] += w; ph[1] += w1; ph[2] += w2; this.b1 *= d1; this.b2 *= d2; this.th *= dt; this.rel *= dr; if (ph[0] > 1) ph[0] -= 1; if (ph[1] > 1) ph[1] -= 1; if (ph[2] > 1) ph[2] -= 1;
      const s = sn(ph[0]), u = hot * A * atk * s, y = this.flux(u, off), out = ((this.last - y) * norm + this.amp * (0.22 * A * s * atk + atk * (b1 * 2.2 * this.b1 * sn(ph[1]) + b2 * 3 * this.b2 * sn(ph[2])) + this.th * 0.05 * rnd() * (1 - this.th))) * this.rel * cut; this.last = y; cut += dc; L[i] += out * gl; R[i] += out * gr;
    } return this.e * this.rel * this.amp > 2e-5;
  }

  /* bank of ringing modes struck by a short push: piano and bells */
  mode(f, amp, sig, pan, dampSig) { const i = this.m; if (i >= 200 || f > this.sr * 0.42 || f < 20) return; const w = (TAU * f) / this.sr, r = Math.exp(-sig / this.sr); this.w[i] = Math.cos(w); this.r[i] = r; this.c[i] = 2 * r * Math.cos(w); this.q[i] = dampSig; const g = amp * Math.sin(w); this.y1[i] = this.y2[i] = 0; this.g[i] = g; const a = (0.5 + pan * 0.5) * Math.PI / 2; this.l[i] = Math.cos(a) * 1.41; this.ph2[i] = Math.sin(a) * 1.41; this.m++; }
  damp() { for (let i = 0; i < this.m; i++) { this.r[i] *= Math.exp(-this.q[i] / this.sr); this.c[i] = 2 * this.r[i] * this.w[i]; } this.offN = 1; }
  on_keys(P) {
    this.kind = 'modal'; this.ph2 ||= new Float64Array(200); this.m = 0; const { note: n, vel, f } = this, S = 0.00022 * 2 ** ((n - 60) / 9), hard = clamp(0.12 + 0.75 * P[0] + 0.35 * (vel - 0.6), 0, 1.1), s0 = 0.62 * 2 ** ((n - 60) / 15) * 2 ** ((0.5 - P[2]) * 4), s1 = lerp(5e-7, 1.6e-7, P[0]) * 2 ** ((0.5 - P[2]) * 2), age = 0.25 + 2.6 * P[4], damper = n > 90 ? 1.5 : 6.9 / (0.16 + 0.18 * 2 ** ((48 - n) / 16));
    for (let k = 1; k <= 60; k++) { const fk = k * f * Math.sqrt((1 + S * k * k) / (1 + S)); if (fk > 11000) break; const amp = Math.sin(Math.PI * k * 0.122) * (fk / (fk + 70)) / Math.sqrt(1 + (fk / 3000) ** 2) * (1 + 0.25 * Math.sin(k * 2.3 + n * 1.7)), sig = s0 + s1 * fk * fk + 0.05 * k, det = 2 ** ((age * (0.35 + 0.25 * Math.sin(k * 1.3 + n))) / 1200), side = P[5] * 1.7 * (0.55 + 0.45 * Math.min(1, k / 6)), p = Math.sin(k * 2.7 + n * 0.9) * side + this.pan * 0.4 * P[5], p2 = Math.sin(k * 4.1 + n * 1.9 + 2) * side + this.pan * 0.4 * P[5]; this.mode(fk / det, amp * 0.7, sig * 2.9, clamp(p, -0.95, 0.95), damper * (1 + k * 0.12)); this.mode(fk * det, amp * 0.4, sig * 0.75, clamp(p2, -0.95, 0.95), damper * (1 + k * 0.12)); }
    [[74, 26, 0.5], [112, 30, 0.8], [178, 38, 0.7], [246, 45, 0.6], [372, 60, 0.45], [530, 80, 0.3]].forEach(([bf, sg, a], i) => this.mode(bf, a * 0.55 * P[1], sg, (i % 2 ? 0.5 : -0.5) * P[5], 5));
    this.len = lerp(0.0036, 0.0004, Math.min(1, hard) ** 0.7) * 2 ** ((60 - n) / 22); this.level = 1.05 * vel ** 1.25; this.noise = P[3] * (0.25 + 0.75 * vel) * 2.6; this.nt = 0.014; this.key2 = P[3] * 1.6; this.end = this.m; this.offN = 0; this.quiet = 0;
  }
  on_bells(P) {
    this.kind = 'modal'; this.ph2 ||= new Float64Array(200); this.m = 0; const { note: n, vel, f } = this, g = P[1], T = [1, 2, 3, 4, 5, 6, 8], G = [1, 2.32, 2.756, 4.25, 5.404, 6.8, 8.933], A = [1, 0.34, 0.5, 0.22, 0.3, 0.13, 0.15], base = (6.9 / 5.5) * 2 ** ((n - 60) / 28) * 2 ** ((0.5 - P[2]) * 4), rel = 1.8 * 2 ** ((0.5 - P[2]) * 2.5);
    T.forEach((r, k) => { const fk = f * lerp(r, G[k], g), c = 0.4 + 5.5 * P[3] * (1 + k * 0.25), d = 2 ** (c / 2400), sg = base * (1 + 0.7 * (r - 1) ** 1.15), p = k ? (k % 2 ? 0.7 : -0.7) : 0.45; this.mode(fk / d, A[k], sg, -p, rel * (1 + k * 0.3)); this.mode(fk * d, A[k] * 0.85, sg * 0.9, p, rel * (1 + k * 0.3)); });
    this.mode(f / 2, 1.1 * P[4], base * 0.8, 0, rel * 1.5); this.len = lerp(0.0014, 0.0001, P[0] ** 0.6) * (1.25 - 0.45 * vel) * 2 ** ((60 - n) / 26); this.level = 0.42 * vel ** 1.2; this.noise = 0.05 * P[0] * vel; this.nt = 0.0025; this.key2 = 0; this.end = this.m; this.offN = 0; this.quiet = 0;
  }
  do_modal(P, L, R, n, bend, cut, dc) {
    const sr = this.sr, H = this.len * 0.2, on = this.t < H * 14, t0 = this.t, area = H * sr, { y1, y2, c, r, g, l, ph2 } = this; X.fill(0); Y.fill(0);
    if (on) for (let i = 0; i < n; i++) { const u = (t0 + i / sr) / H; E[i] = (u * Math.exp(-u)) / area; }
    let sum = 0;
    for (let k = 0; k < this.end; k++) {
      let a = y1[k], b = y2[k]; if (!on && a === 0 && b === 0) continue; const cc = c[k], rr = r[k] * r[k], gg = g[k], gl = l[k], gr = ph2[k];
      if (on) for (let i = 0; i < n; i++) { const y = cc * a - rr * b + gg * E[i]; b = a; a = y; X[i] += y * gl; Y[i] += y * gr; } else for (let i = 0; i < n; i++) { const y = cc * a - rr * b; b = a; a = y; X[i] += y * gl; Y[i] += y * gr; }
      const m = Math.abs(a) + Math.abs(b); if (!on && m < 2e-6) a = b = 0; sum += m; y1[k] = a; y2[k] = b;
    }
    const nz = this.noise, dn = Math.exp(-1 / (sr * this.nt)); let e = this.gate ? Math.exp(-t0 / this.nt) * nz : this.key2 * Math.exp(-(t0 - this.t1) / 0.018), z = this.z[0], z2 = this.z[1]; const kd = this.gate ? 0.3 : 0.07;
    for (let i = 0; i < n; i++) { let q = 0; if (e > 1e-6) { z += kd * (rnd() - z); z2 += kd * (z - z2); q = z2 * e * 3; e *= dn; } const k = this.level * cut; cut += dc; L[i] += (X[i] + q) * k; R[i] += (Y[i] + q * 0.8) * k; } this.z[0] = z; this.z[1] = z2;
    this.quiet = sum < 2e-4 ? this.quiet + 1 : 0; return this.quiet < 40;
  }

  /* string: a pick displaces it at one point; two polarisations decay at different speeds and beat slowly */
  tune(T60, dampK) {
    const { sr, f } = this, w = (TAU * f) / sr; this.d = clamp(dampK * Math.sqrt(220 / f), 0.015, 0.75); const d = this.d, mag = (1 - d) / Math.sqrt(1 - 2 * d * Math.cos(w) + d * d), lag = Math.atan2(d * Math.sin(w), 1 - d * Math.cos(w)) / w; this.fb = [1, 0.62].map((x) => Math.min(0.99998, 10 ** (-3 / (f * T60 * x)) / mag)); this.D = [0.25, -0.35].map((ct) => sr / (f * 2 ** (ct / 1200)) - lag);
  }
  on_guitar(P) { const br = P[1]; this.pos = lerp(0.42, 0.07, P[0]); this.mute = 0.16; this.tune(6.5 * 2 ** ((52 - this.note) / 26) * 2 ** ((P[2] - 0.55) * 6), 0.06 + 0.34 * (1 - br) + 0.3 * clamp(0.3 - P[2], 0, 1)); this.soft = clamp((TAU * lerp(900, 9000, br * 0.65 + this.vel * 0.35)) / this.sr, 0, 0.9); this.level = 0.16 * this.vel ** 1.1; this.scr = 0.03 + 0.05 * P[0]; this.slope = 1.6 + 2.5 * br; this.raw = 0.02 + 0.1 * br * br; this.ks(0.9); }
  on_bstring(P) { this.pos = 0.21; this.mute = 0.09; this.tune(5, 0.42); this.soft = (TAU * lerp(420, 1100, this.vel)) / this.sr; this.level = 0.2 * this.vel; this.scr = 0.012; this.slope = 1.3; this.raw = 0.04; this.ks(0); this.bass = true; }
  ks(w) { this.kind = 'string'; this.bass = false; for (const l of this.dl) l.b.fill(0); this.wide = w; this.quiet = 0; this.pk = Math.max(2, Math.round((this.sr / this.f) * this.pos)); this.i = 0; this.push = 0.11 * Math.sqrt(this.sr / this.f); }
  do_string(P, L, R, n, bend, cut, dc) {
    const [a, b] = this.dl, z = this.z, { sr, d, soft, pk, scr } = this, D0 = this.D[0] / bend, D1 = this.D[1] / bend, f0 = this.fb[0], f1 = this.fb[1], gl = 1 - this.pan * 0.25, gr = 1 + this.pan * 0.25, wd = this.wide, br = 1 - Math.exp((-TAU * this.f * this.slope) / sr), raw = this.raw, k = this.level * (this.bass ? P[BASS] * 2 : 1), stop = pk + 60 + 8 / soft; let sum = 0;
    for (let i = 0; i < n; i++) {
      let e = 0; if (this.i < stop) { const im = (this.i === 0 ? 1 : 0) - (this.i === pk ? 1 : 0); z[0] += soft * (im / soft * 0.35 - z[0]); z[1] += soft * (z[0] - z[1]); e = (z[1] * 6 + rnd() * scr * Math.exp(-this.i / 90)) * this.push * 3; } this.i++;
      const x = a.get(D0 - 1), y = b.get(D1 - 1); z[2] = (1 - d) * x + d * z[2]; z[3] = (1 - d) * y + d * z[3]; a.put(z[2] * f0 + e); b.put(z[3] * f1 + e * 0.8);
      z[4] += br * (x - z[4]); z[5] += br * (y - z[5]); const xo = z[4] + raw * x, yo = (z[5] + raw * y) * 0.8, m = (xo + yo) * k * cut, s = (xo - yo) * wd * k * cut; cut += dc; L[i] += m * gl + s; R[i] += m * gr - s; sum += Math.abs(x) + Math.abs(y);
    } this.quiet = sum / n < 5e-5 && this.i > stop + this.D[0] ? this.quiet + 1 : 0; return this.quiet < 60;
  }

  /* circuit synths: band-limited saws into a stereo 24 dB filter */
  saw(k, w) { let p = this.ph[k] + w; if (p >= 1) p -= 1; this.ph[k] = p; return 2 * p - 1 - blep(p, w); }
  filt(b, n, at, g0, g1, res) { const z = this.z, dg = (g1 - g0) / n; let a = z[at], c = z[at + 1], e = z[at + 2], h = z[at + 3], g = g0; const k1 = 1.85, k2 = 0.77 * (1 - res * 0.86); for (let i = 0; i < n; i += 8) { const m = Math.min(n, i + 8), q1 = 1 / (1 + g * (g + k1)), q2 = 1 / (1 + g * (g + k2)); for (let j = i; j < m; j++) { let v3 = b[j] - c, v1 = (a + g * v3) * q1, v2 = c + g * v1; a = 2 * v1 - a; c = 2 * v2 - c; v3 = Math.tanh(v2) - h; v1 = (e + g * v3) * q2; v2 = h + g * v1; e = 2 * v1 - e; h = 2 * v2 - h; b[j] = v2; } g += dg * 8; } z[at] = a; z[at + 1] = c; z[at + 2] = e; z[at + 3] = h; }
  warp(f) { return Math.tan(Math.PI * clamp(f / this.sr, 0.0004, 0.42)); }
  on_pad() { this.g0 = 0; this.sl = Array.from({ length: 6 }, () => [rnd(), 0.13 + 0.09 * rnd()]); this.lf = (rnd() + 1) / 2; this.fe = 0; this.hiss = 0; }
  do_pad(P, L, R, n, bend, cut, dc) {
    const { sr, f, vel, z } = this, dt = n / sr, rise = 0.012 + 2.4 * P[1] ** 2, fade = 0.06 + 3.2 * P[2] ** 2, w = (f / sr) * bend, spread = 3 + 21 * P[3], drift = 1 + 3.5 * P[4]; this.lf += dt * (0.07 + 0.35 * P[4]); this.fe += (1 - Math.exp(-dt / (rise * 1.6 + 0.15))) * (1 - this.fe);
    const a0 = this.a; this.a = this.gate ? this.a + (1.02 - this.a) * (1 - Math.exp(-dt / (rise * 0.5))) : this.a * Math.exp(-dt / (fade * 0.42)); const sway = sn(this.lf) * P[4], fc = clamp((260 + 5200 * P[0] ** 1.7 + f * (0.8 + 2.4 * P[0])) * (0.3 + 0.7 * this.fe) * (0.72 + 0.4 * vel) * 2 ** (sway * 0.85), 90, 15000), g1 = this.warp(fc), g0 = this.g0 || g1; this.g0 = g1;
    const inc = [-1, -0.55, -0.18, 0.21, 0.6, 1].map((s, i) => { const q = this.sl[i]; q[0] += q[1] * dt; return w * 2 ** ((s * spread + sn(q[0]) * drift) / 1200); }), air = P[5], s0 = this.a * 0;
    for (let i = 0; i < n; i++) { const v0 = this.saw(0, inc[0]), v1 = this.saw(1, inc[1]), v2 = this.saw(2, inc[2]), v3 = this.saw(3, inc[3]), v4 = this.saw(4, inc[4]), v5 = this.saw(5, inc[5]); let p = this.ph[6] + w / 2; if (p >= 1) p -= 1; this.ph[6] = p; const sub = sn(p) * 0.75; X[i] = 0.26 * (v0 + 0.8 * v2 + 0.55 * v4 + 0.3 * v3 + sub); Y[i] = 0.26 * (v5 + 0.8 * v3 + 0.55 * v1 + 0.3 * v2 + sub); }
    this.filt(X, n, 0, g0, g1, 0.12); this.filt(Y, n, 4, g0, g1, 0.12); const da = (this.a - a0) / n, bal = sway * 0.16; let a = a0;
    for (let i = 0; i < n; i++) { let p = this.ph[7] + w * 2.0015, q = this.ph[8] + w * 1.9985; if (p >= 1) p -= 1; if (q >= 1) q -= 1; this.ph[7] = p; this.ph[8] = q; const nz = rnd(); z[8] += 0.32 * (nz - z[8]); z[9] += 0.1 * (z[8] - z[9]); const br = (z[8] - z[9]) * air * air * 0.32, k = a * cut * vel * 0.3; a += da; cut += dc; L[i] += (X[i] * (1 - bal) + sn(p) * air * 0.3 + br) * k; R[i] += (Y[i] * (1 + bal) + sn(q) * air * 0.3 + br * 0.7 - z[9] * air * air * 0.05) * k; }
    return this.gate || this.a > 2e-4;
  }
  on_pluck() { this.g0 = 0; this.lf = (rnd() + 1) / 2; }
  do_pluck(P, L, R, n, bend, cut, dc) {
    const { sr, f, vel, t } = this, dt = n / sr, w = (f / sr) * bend, T = 0.09 * 2 ** (P[2] * 5.2) * 2 ** ((60 - this.note) / 60), a0 = this.a, sp = 2 ** ((2 + 16 * P[4]) / 1200); this.lf += dt * 0.4;
    this.a = this.gate ? 0.13 * P[2] + (1 - 0.13 * P[2]) * Math.exp(-t / T) : this.a * Math.exp(-dt / (0.05 + 0.25 * P[2] ** 2)); const fe = Math.exp(-t / (0.02 + T * 0.38)), fc = clamp(f * (1 + 2.6 * P[0]) + 180 + (f * 5 + 2600) * (0.25 + P[0] * 1.5) * P[1] * 1.6 * fe * (0.25 + vel), 100, 17000), g1 = this.warp(fc), g0 = this.g0 || this.warp(fc * 1.02); this.g0 = g1; const pw = 0.5 + 0.17 * sn(this.lf), w1 = w * sp, w2 = w / sp;
    for (let i = 0; i < n; i++) { const a = this.saw(0, w1), b = this.saw(1, w2); let p = this.ph[2] + w; if (p >= 1) p -= 1; this.ph[2] = p; let q = p + pw; if (q >= 1) q -= 1; const sq = p - blep(p, w) / 2 - (q - blep(q, w) / 2) + pw - 0.5 , c = sq * 0.9; let s = this.ph[3] + w / 2; if (s >= 1) s -= 1; this.ph[3] = s; const sub = sn(s) * 0.3; X[i] = 0.42 * (a + 0.35 * b + c + sub); Y[i] = 0.42 * (b + 0.35 * a + c + sub); }
    this.filt(X, n, 0, g0, g1, P[3]); this.filt(Y, n, 4, g0, g1, P[3]); const da = (this.a - a0) / n; let a = a0, ta = t;
    for (let i = 0; i < n; i++) { const k = a * cut * vel * 0.42; a += da; cut += dc; ta += 1 / sr; L[i] += X[i] * k; R[i] += Y[i] * k; } return this.gate ? this.a > 1e-4 : this.a > 1e-4;
  }

  /* tonewheels: nine drawbars whose contacts close a moment apart, which is the key click */
  on_organ(P) { this.lag = Array.from({ length: 9 }, () => (0.5 + rnd() * 0.5) * 0.0045); this.pc = 1; this.o = new Float64Array(9); this.ph.fill(0); }
  do_organ(P, L, R, n, bend, cut, dc) {
    const { sr, f, t, o } = this, W = [0.5, 1.5, 1, 2, 3, 4, 5, 6, 8], lo = P[0], mi = P[1], hi = P[2], A = [0.95 * lo, 0.5 * lo * lo, 0.85 * (0.35 + 0.65 * lo), 0.75 * mi, 0.5 * mi, 0.5 * (mi * 0.4 + hi * 0.6), 0.22 * hi, 0.3 * hi, 0.45 * hi], gain = 0.17 * (0.72 + 0.28 * this.vel), snap = 1 - Math.exp(-1 / (sr * lerp(0.0045, 0.00012, P[3] ** 0.5))), slow = 1 - Math.exp(-1 / (sr * 0.004)); let lev = 0;
    for (let k = 0; k < 9; k++) {
      let fk = f * W[k] * bend; while (fk > 6200) fk /= 2; const w = fk / sr, sh = 1 / (1 + (fk / 4500) ** 2); let p = this.ph[k], e = o[k]; const d = this.lag[k] * sr, i0 = t * sr, off = this.gate ? 0 : 1e9, goal = this.gate ? A[k] * sh : 0, q = this.gate ? snap : slow; if (!t) p = (this.age / sr * fk) % 1;
      for (let i = 0; i < n; i++) { if (off || i0 + i > d) e += q * (goal - e); p += w; if (p >= 1) p -= 1; X[i] = (k ? X[i] : 0) + e * sn(p); } this.ph[k] = p; o[k] = e; lev += e;
    }
    const wp = (f * 3 * bend) / sr, dp = Math.exp(-1 / (sr * 0.2)); for (let i = 0; i < n; i++) { let p = this.ph[9] + wp; if (p >= 1) p -= 1; this.ph[9] = p; this.pc *= dp; const x = (X[i] + (this.gate || this.pc > 1e-4 ? sn(p) * this.pc * P[3] * 1.5 * this.vel * Math.min(1, (t * sr + i) / 60) * (this.gate ? 1 : Math.exp(-(t - this.t1) * 200)) : 0)) * gain * cut; cut += dc; L[i] += x; R[i] += x; } return this.gate || lev > 1e-4;
  }

  /* bass under the synths and under the organ */
  on_bsub() { this.kind = 'sub'; this.slow = false; this.g0 = 0; this.ph.fill(0); } on_bslow() { this.on_bsub(); this.slow = true; } on_bpedal() { this.on_bsub(); this.kind = 'pedal'; }
  do_sub(P, L, R, n, bend, cut, dc) {
    const { sr, f, t, vel } = this, dt = n / sr, w = (f / sr) * bend, a0 = this.a; this.a = this.gate ? this.a + ((this.slow ? 0.9 : 0.55 + 0.45 * Math.exp(-t / 0.5)) - this.a) * (1 - Math.exp(-dt / (this.slow ? 0.12 : 0.004))) : this.a * Math.exp(-dt / (this.slow ? 0.35 : 0.06)); const g1 = this.warp(f * 2.2 + (this.slow ? 60 : 90 + 900 * vel * Math.exp(-t / 0.13))), g0 = this.g0 || g1; this.g0 = g1;
    for (let i = 0; i < n; i++) X[i] = 0.55 * this.saw(1, w); this.filt(X, n, 0, g0, g1, 0.1); let a = a0; const da = (this.a - a0) / n; for (let i = 0; i < n; i++) { let p = this.ph[0] + w; if (p >= 1) p -= 1; this.ph[0] = p; const y = (sn(p) * 0.8 + X[i]) * a * vel * (this.slow ? 0.52 : 0.66) * P[BASS] * cut; a += da; cut += dc; L[i] += y; R[i] += y; } return this.gate || this.a > 2e-4;
  }
  do_pedal(P, L, R, n, bend, cut, dc) { const { sr, f, vel } = this, w = (f / sr) * bend, q = 1 - Math.exp(-1 / (sr * (this.gate ? 0.003 : 0.012))); let a = this.a; for (let i = 0; i < n; i++) { a += q * ((this.gate ? 1 : 0) - a); let p = this.ph[0] + w; if (p >= 1) p -= 1; this.ph[0] = p; const y = (sn(p) + 0.42 * sn(2 * p) + 0.12 * sn(3 * p) + 0.07 * sn(4 * p)) * a * (0.6 + 0.4 * vel) * 0.24 * P[BASS] * cut; cut += dc; L[i] += y; R[i] += y; } this.a = a; return this.gate || a > 1e-4; }
}
const CHORD = { ep: 'tine', keys: 'keys', pad: 'pad', pluck: 'pluck', guitar: 'guitar', organ: 'organ', bells: 'bells' }, LOW = { ep: 'bstring', keys: 'bstring', pad: 'bslow', pluck: 'bsub', guitar: 'bstring', organ: 'bpedal', bells: 'bslow' };
/* wooden body of the plucked string: frequency, ring, left and right weight */
const WOOD = [[98, 13, 1, 0.9], [196, 17, 0.8, 1], [262, 20, 0.55, 0.75], [394, 22, 0.6, 0.35], [548, 24, 0.3, 0.55], [815, 24, 0.32, 0.2], [1180, 22, 0.16, 0.28], [2350, 9, 0.2, 0.2]];

export class Engine {
  constructor(sr, voices = 18) {
    this.sr = sr; this.V = Array.from({ length: voices }, () => new Voice(sr)); this.id = 'ep'; this.to = defaults('ep'); this.P = [...this.to]; this.bpm = 90; this.ev = []; this.mod = this.modTo = 0; this.idle = true; this.quiet = 0; this.n = 0; this.L = new Float32Array(B); this.R = new Float32Array(B); this.bl = new Float32Array(B); this.br = new Float32Array(B); this.cg = [1, 1, 1]; this.cgTo = [1, 1, 1]; this.tl = new Float32Array(B); this.tr = new Float32Array(B);
    this.wow = [new Line(sr * 0.02), new Line(sr * 0.02)]; this.cho = [new Line(sr * 0.04), new Line(sr * 0.04)]; this.echo = [new Line(sr * 1.6), new Line(sr * 1.6)]; this.ed = 0; this.horn = new Line(sr * 0.01); this.drum = new Line(sr * 0.01); this.dr = [new Drive(), new Drive()]; this.pl = Array.from({ length: 14 }, () => new Pole()); this.bd = new Drive(); this.sm = [[151, 227, 83], [173, 199, 97]].map((q) => q.map((d) => new Line(d + 4))); this.wood = WOOD.map(() => [0, 0]); this.lf = new Float64Array(6); this.spin = 0.8; this.dep = 0; this.trem = 0;
  }
  set(id, v) { this.to = [...v]; if (id !== this.id) { this.id = id; this.P = [...v]; for (const x of this.V) if (x.key >= 0) x.kill(); } }
  post(e) { let i = this.ev.length; while (i > 0 && this.ev[i - 1].t > e.t) i--; this.ev.splice(i, 0, e); this.idle = false; }
  do(e) {
    if (e.k === 'on') {
      const key = e.ch * 128 + e.note, low = e.ch === 1; for (const v of this.V) if (v.key === key) { if (v.gate) v.off(); if (v.kind !== 'pad' && v.kind !== 'modal') v.kill(); v.key = 999; }
      let v = this.V.find((x) => x.key < 0); if (!v) v = this.V.reduce((a, x) => (x.gate - a.gate || a.age - x.age) < 0 ? x : a); v.on((low ? LOW : CHORD)[this.id], key, e.note, clamp(e.vel, 0.02, 1.1), this.to, this.n); v.low = low; v.ch = e.ch;
    } else if (e.k === 'off') { for (const v of this.V) if (v.key === e.ch * 128 + e.note && v.gate) v.off(); }
    else if (e.k === 'all') { this.ev.length = 0; for (const v of this.V) if (v.key >= 0) v.kill(); }
  }
  render(L, R, n, time) {
    if (this.idle) return;
    for (let at = 0; at < n; at += B) {
      const m = Math.min(B, n - at), t = time + at / this.sr; while (this.ev.length && this.ev[0].t < t + m / this.sr) this.do(this.ev.shift()); this.block(m); for (let i = 0; i < m; i++) { L[at + i] += this.L[i] + this.bl[i]; R[at + i] += this.R[i] + this.br[i]; }
    }
    if (!this.ev.length && this.V.every((v) => v.key < 0) && this.quiet > this.sr * 2) this.idle = true;                  // asleep: costs nothing
  }
  block(n) {
    const { sr, L, R, bl, br, P, id, lf } = this, k = 1 - Math.exp(-n / (sr * 0.03)); for (let i = 0; i < 8; i++) P[i] += k * (this.to[i] - P[i]); this.mod += k * (this.modTo - this.mod); this.n += n; const dt = n / sr; L.fill(0); R.fill(0); bl.fill(0); br.fill(0);
    for (let ch = 0; ch < 3; ch++) {                                    // chords, bass and melody each have a level
      const g = this.cg[ch] += k * (this.cgTo[ch] - this.cg[ch]), own = Math.abs(g - 1) > 0.002, { tl, tr } = this; let any = false;
      for (const v of this.V) if (v.key >= 0 && v.ch === ch) { if (own && !any) { tl.fill(0); tr.fill(0); } any = true; v.render(P, own ? tl : v.low ? bl : L, own ? tr : v.low ? br : R, n, 1); }
      if (own && any) { const a = ch === 1 ? bl : L, b = ch === 1 ? br : R; for (let i = 0; i < n; i++) { a[i] += tl[i] * g; b[i] += tr[i] * g; } }
    } let e = 0; this.bd.run(bl, n, 0.3); br.set(bl); const mod = this.mod, p = this.pl, lvl = LEVEL[id];
    if (id === 'ep') { p[0].lp(L, n, 0.62); p[1].lp(R, n, 0.62); this.sat(n, 0.12 + P[3] * 0.88, 1); this.tremolo(n, P[4], 3.2 + 2.8 * P[4]); this.chorus(n, P[5] + mod * 0.4, 0.62); }
    else if (id === 'keys') { this.shelf(n, 260, 0.9 * (P[1] - 0.35)); if (P[4] > 0.01) { const q = lerp(1, 0.22, P[4] ** 0.8); p[0].lp(L, n, q); p[1].lp(R, n, q); } this.sat(n, 0.1 + 0.3 * P[4], 1); this.chorus(n, mod * 0.45, 0.5); }
    else if (id === 'pad') this.chorus(n, 0.28 + P[3] * 0.3 + mod * 0.3, 0.4);
    else if (id === 'pluck') { this.sat(n, 0.16, 1); this.chorus(n, mod * 0.6, 0.6); this.echoes(n, P[5]); }
    else if (id === 'guitar') { this.smear(n); this.body(n, P[3]); this.sat(n, 0.16 + 0.84 * P[4], 1 + 1.2 * Math.min(1, P[4] * 4)); if (P[4] > 0.005) { const q = lerp(1, 0.33, Math.min(1, P[4] * 2.5)); p[0].lp(L, n, q); p[1].lp(R, n, q); p[2].lp(L, n, q); p[3].lp(R, n, q); } this.chorus(n, P[5] + mod * 0.4, 0.7); }
    else if (id === 'organ') { this.sat(n, 0.1 + 0.9 * P[5], 1.1); this.rotor(n, P[4], mod); }
    else if (id === 'bells') { this.chorus(n, mod * 0.6, 0.45); this.echoes(n, P[5]); }
    this.warble(n, id === 'keys' ? P[4] : 0, id === 'organ' ? 0 : mod); p[10].hp(L, n, (TAU * 38) / sr); p[11].hp(R, n, (TAU * 38) / sr);
    for (let i = 0; i < n; i++) { L[i] *= lvl; R[i] *= lvl; e += Math.abs(L[i]) + Math.abs(R[i]) + Math.abs(bl[i]); } this.quiet = e / n < 1e-5 ? this.quiet + n : 0;
  }
  sat(n, amt, pre) { const { L, R } = this; if (pre !== 1) for (let i = 0; i < n; i++) { L[i] *= pre; R[i] *= pre; } this.dr[0].run(L, n, amt); this.dr[1].run(R, n, amt); if (pre !== 1) for (let i = 0; i < n; i++) { L[i] /= pre; R[i] /= pre; } }
  smear(n) { [this.L, this.R].forEach((b, c) => [[151, 227, 83], [173, 199, 97]][c].forEach((d, j) => { const l = this.sm[c][j], g = 0.42; for (let i = 0; i < n; i++) { const z = l.b[(l.w - d + 1) & l.m], v = b[i] + g * z; b[i] = z - g * v; l.put(v); } })); }   // the wood spreads the pick's sharp edge over a few milliseconds
  shelf(n, f, g) { const { L, R, pl } = this, k = (TAU * f) / this.sr; let a = pl[4].y, b = pl[5].y; for (let i = 0; i < n; i++) { a += k * (L[i] - a); b += k * (R[i] - b); L[i] += a * g; R[i] += b * g; } pl[4].y = a; pl[5].y = b; }
  tremolo(n, amt, rate) { const { L, R, lf } = this, d = amt * 0.62; for (let i = 0; i < n; i++) { lf[0] += rate / this.sr; const s = Math.tanh(sn(lf[0]) * 1.6) / 0.92 * d; L[i] *= 1 + s; R[i] *= 1 - s; } lf[0] %= 1; }   // suitcase style: from side to side
  chorus(n, amt, rate) {                                // two bucket-brigade lines moving against each other
    const { L, R, lf, sr, cho, pl } = this; amt = Math.min(1, amt); this.ca = (this.ca || 0) + 0.05 * (amt - (this.ca || 0)); const mix = this.ca * 0.72, dry = 1 - this.ca * 0.22, dep = sr * (0.0009 + 0.0016 * this.ca);
    for (let i = 0; i < n; i++) { lf[1] += rate / sr; const s = sn(lf[1]), q = sn(lf[1] * 1.37 + 0.2) * 0.35; cho[0].put(L[i]); cho[1].put(R[i]); if (mix < 0.002) continue; const a = cho[0].get(sr * 0.0082 + dep * (s + q)), b = cho[1].get(sr * 0.0101 - dep * (s - q)); pl[6].y += 0.6 * (a - pl[6].y); pl[7].y += 0.6 * (b - pl[7].y); L[i] = L[i] * dry + mix * (pl[6].y * 0.85 + pl[7].y * 0.15); R[i] = R[i] * dry + mix * (pl[7].y * 0.85 + pl[6].y * 0.15); } if (lf[1] > 1000) lf[1] -= 1000;
  }
  echoes(n, amt) {                                      // ping-pong on the dotted eighth, a little darker each time
    const { L, R, echo, pl, sr } = this, goal = clamp((45 / this.bpm) * sr, 200, sr * 1.55); if (!this.ed) this.ed = goal; const g = amt * 0.75, fb = 0.3 + 0.32 * amt;
    for (let i = 0; i < n; i++) { this.ed += (goal - this.ed) * 0.0002; const a = echo[0].get(this.ed), b = echo[1].get(this.ed); pl[8].y += 0.34 * (a - pl[8].y); pl[9].y += 0.34 * (b - pl[9].y); echo[0].put((L[i] + R[i]) * 0.5 * g + pl[9].y * fb); echo[1].put(pl[8].y * 0.94); L[i] += pl[8].y; R[i] += pl[9].y; }
  }
  body(n, amt) {
    const { L, R, sr } = this; WOOD.forEach(([f, q, gl, gr], j) => { const w = (TAU * f) / sr, r = Math.exp(-w / (2 * q)), c = 2 * r * Math.cos(w), rr = r * r, g = (1 - rr) * 0.5 * amt * 2.4, z = this.wood[j]; let a = z[0], b = z[1]; if (!j) { X.set(L); Y.set(R); } for (let i = 0; i < n; i++) { const y = c * a - rr * b + (X[i] + Y[i]) * 0.5 * g, o = y - b; b = a; a = y; L[i] += o * gl; R[i] += o * gr; } z[0] = Math.abs(a) < 1e-15 ? 0 : a; z[1] = Math.abs(b) < 1e-15 ? 0 : b; });
  }
  rotor(n, amt, mod) {                                  // horn and drum turn apart and take time to change speed; Mod speeds them up
    const { L, R, sr, lf, horn, drum, pl } = this, v = Math.min(1, amt + mod * 0.9), goal = v < 0.02 ? 0 : 0.5 + 6.4 * v ** 1.7, dt = n / sr; this.spin += (1 - Math.exp(-dt / 0.55)) * (goal - this.spin); this.slow = (this.slow || 0) + (1 - Math.exp(-dt / 1.6)) * (goal * 0.86 - (this.slow || 0)); const wide = Math.min(1, v * 6), k = (TAU * 800) / sr;
    for (let i = 0; i < n; i++) {
      const x = (L[i] + R[i]) * 0.5; pl[0].y += k * (x - pl[0].y); pl[1].y += k * (pl[0].y - pl[1].y); const lo = pl[1].y, hi = x - lo; horn.put(hi); drum.put(lo); lf[2] += this.spin / sr; lf[3] += this.slow / sr; const a = sn(lf[2]), b = sn(lf[2] + 0.3), c = sn(lf[3]), d = sn(lf[3] + 0.3), dh = sr * 0.00042 * wide, dd = sr * 0.00022 * wide;
      const h0 = horn.get(sr * 0.0006 + dh * a), h1 = horn.get(sr * 0.0006 + dh * b); L[i] = h0 * (1 - 0.42 * wide * (0.5 + 0.5 * sn(lf[2] + 0.25))) * 1.15 + drum.get(sr * 0.0004 + dd * c) * (1 - 0.22 * wide * (0.5 + 0.5 * sn(lf[3] + 0.25))); R[i] = h1 * (1 - 0.42 * wide * (0.5 + 0.5 * sn(lf[2] + 0.55))) * 1.15 + drum.get(sr * 0.0004 + dd * d) * (1 - 0.22 * wide * (0.5 + 0.5 * sn(lf[3] + 0.55)));
    } lf[2] %= 1; lf[3] %= 1;
  }
  warble(n, age, mod) {                                 // worn tape (Age) and the Mod wheel's vibrato
    const { L, R, sr, lf, wow } = this, goal = age * age * 0.0016 + mod * 0.00035; for (let i = 0; i < n; i++) { this.dep += 0.0004 * (goal - this.dep); lf[4] += 0.55 / sr; lf[5] += 5.3 / sr; wow[0].put(L[i]); wow[1].put(R[i]); if (this.dep < 1e-7) { this.dep = goal ? this.dep : 0; } const tot = age * age * 0.0016 + mod * 0.00035 + 1e-9, slowPart = (age * age * 0.0016) / tot, s = slowPart * (0.7 * sn(lf[4]) + 0.3 * sn(lf[4] * 2.71) + 0.05 * sn(lf[5] * 1.3)) + (1 - slowPart) * sn(lf[5]), d = 2 + sr * this.dep * (1.06 + s); L[i] = wow[0].get(d); R[i] = wow[1].get(d); } if (lf[4] > 1000) lf[4] -= 1000; if (lf[5] > 1000) lf[5] -= 1000;
  }
}
if (globalThis.registerProcessor) registerProcessor('kobold', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.e = new Engine(sampleRate); const take = (d) => { const e = this.e; if (d.k === 'set') e.set(d.s, d.v); else if (d.k === 'bpm') e.bpm = d.v; else if (d.k === 'mod') e.modTo = d.v; else if (d.k === 'mix') e.cgTo = d.v; else if (d.k === 'all') e.do(d); else e.post(d); }; this.port.onmessage = ({ data }) => take(data); for (const m of o?.processorOptions?.first || []) { take(m); if (m.k === 'set') this.e.P = [...m.v]; } }
  process(_, [o]) { this.e.render(o[0], o[1] || o[0], o[0].length, currentTime); return true; }
});
