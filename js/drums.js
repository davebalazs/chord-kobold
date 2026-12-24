// The drum machine, computed live in an audio worklet. No samples: a hit is a handful of small models played together.
//   b  tuned skin: a sine that falls to its pitch     n  noise through a filter, in one or more bursts
//   m  struck wood, metal or glass: ringing modes     c  cymbal: dozens of stretched modes, spread left to right
//   h  square-wave metal, as in the old machines      f  two-operator FM        g  crackle: single grains
// The kits themselves are in kits.js and arrive as messages. d is always the time to fall by 60 dB.
const TAU = Math.PI * 2, B = 32, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const SIN = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((i / 4096) * TAU)), sn = (p) => { const x = (p - Math.floor(p)) * 4096, i = x | 0; return SIN[i] + (SIN[i + 1] - SIN[i]) * (x - i); };
const blep = (p, w) => { if (p < w) { const t = p / w; return t + t - t * t - 1; } if (p > 1 - w) { const t = (p - 1) / w; return t * t + t + t + 1; } return 0; };
const lnc = (x) => { const a = Math.abs(x); return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2; };
const dice = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return s / 2147483648; };      // -1..1
const rnd = dice(777), M = new Float32Array(B), S = new Float32Array(B);
class Svf {                                             // state-variable filter, stable at any setting
  constructor() { this.a = this.b = 0; }
  run(x, n, type, w, q) {
    const g = Math.tan(Math.PI * clamp(w, 1e-4, 0.47)), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2; let { a, b } = this;
    for (let i = 0; i < n; i++) { const v3 = x[i] - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b; x[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : x[i] - k * v1 - v2; }
    this.a = Math.abs(a) < 1e-15 ? 0 : a; this.b = Math.abs(b) < 1e-15 ? 0 : b;
  }
}
/* What the knobs do to every layer. */
const shape = (P) => ({ tune: 2 ** ((P[0] - 0.5) * 1.2), len: 2 ** ((P[1] - 0.5) * 3), punch: 2 ** ((P[2] - 0.5) * 2.6), bright: 2 ** ((P[3] - 0.5) * 2) });
class Layer {
  constructor(sr, l, vel, K, wob) {
    const o = Object.assign(this, { a: 0, at: 0, h: 0, q: 0.7, w: 0, pan: 0 }, l); o.sr = sr; o.t = -Math.round(o.at * sr); o.o = vel; const hard = 2 ** ((vel - 0.75) * 1.1);
    o.dec = Math.exp(-6.9 / (sr * Math.max(0.004, o.d * K.len))); o.e = 1; o.hold = Math.round(o.h * K.len * sr); o.att = Math.max(1, Math.round(o.a * sr)); o.f = l.f * wob;
    if (o.k === 'b' || o.k === 'f') { o.f *= K.tune; o.p = 0; o.p2 = 0; o.e1 = (o.s1 || 0) * (o.s1 > 0 ? K.punch : 1); o.e2 = (o.s2 || 0) * K.punch * hard; o.k1 = Math.exp(-1 / (sr * (o.t1 || 0.03))); o.k2 = Math.exp(-1 / (sr * (o.t2 || 0.004))); if (o.d2) { o.e3 = o.mx || 0.3; o.dec2 = Math.exp(-6.9 / (sr * o.d2 * K.len)); } }
    if (o.k === 'f') { o.ie = o.i * hard * Math.sqrt(K.bright); o.ik = Math.exp(-6.9 / (sr * (o.id || o.d) * K.len)); o.fbk = 0; }
    if (o.k === 'n' || o.k === 'g') { o.f *= Math.sqrt(K.tune) * K.bright * hard; o.fl = [new Svf(), new Svf(), new Svf(), new Svf()]; o.fv = o.fe || 0; o.fk = Math.exp(-B / (sr * (o.ft || 0.03))); if (o.b) { o.nx = 0; o.e = 0; } }
    if (o.k === 'h') { o.f *= K.tune; o.ph = (o.r || [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523]).map(() => (rnd() + 1) / 2); o.fl = [new Svf(), new Svf()]; }
    if (o.k === 'm' || o.k === 'c') {
      let md = l.m; if (o.k === 'c') { const D = dice(o.sd || 5); o.g *= 2.1 / Math.sqrt(o.n || 30); md = Array.from({ length: o.n || 30 }, (_, i) => { const u = (i + 0.5 + D() * 0.45) / (o.n || 30), f = l.lo * (l.hi / l.lo) ** u ** 0.85; return [f, (0.55 + 0.45 * D()) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08))), o.d * (0.45 + 0.55 * Math.abs(D())) * (l.lo / f) ** 0.45, D()]; }); }
      md = md.filter((x) => x[0] * K.tune < sr * 0.45); const N = md.length; o.N = N; o.y1 = new Float64Array(N); o.y2 = new Float64Array(N); o.c = new Float64Array(N); o.r2 = new Float64Array(N); o.gl = new Float64Array(N); o.gr = new Float64Array(N); let top = 0;
      md.forEach(([f, g, d, pn = 0], i) => { const w = (TAU * f * K.tune * wob) / sr, T = Math.max(0.006, d * K.len), r = Math.exp(-6.9 / (sr * T)), hi = (f / md[0][0]) ** ((hard - 1) * 0.5 + (K.bright - 1) * 0.35), G = g * hi * (1 + 0.22 * rnd()); top = Math.max(top, T); o.c[i] = 2 * r * Math.cos(w); o.r2[i] = r * r; const ph = o.k === 'c' ? rnd() * Math.PI : 0; o.y1[i] = Math.sin(ph); o.y2[i] = Math.sin(ph - w) / r; const s = o.k === 'c' ? pn * 0.7 : 0; o.gl[i] = G * (1 - s); o.gr[i] = G * (1 + s); }); o.end = top * sr * 1.1; o.fade = 1;
    }
  }
  /* Adds n samples to L and R; false when it has died away. */
  run(L, R, n, gain) {
    if (this.t < 0) { const w = Math.min(n, -this.t); this.t += w; if (w === n) return true; L = L.subarray(w); R = R.subarray(w); n -= w; }
    const o = this, { sr } = o, g = o.g * gain, gl = g * (1 - Math.max(0, o.pan)), gr = g * (1 + Math.min(0, o.pan)), env = (i) => { const t = o.t + i; if (t < o.att) return (t + 1) / o.att; if (t > o.att + o.hold) o.e *= o.dec; return o.e; };
    if (o.k === 'b') {
      const w = o.f / sr, D = o.dr || 0, nd = D ? 1 / Math.tanh(D) : 1; for (let i = 0; i < n; i++) { o.p += w * Math.max(0.05, 1 + o.e1 + o.e2); o.e1 *= o.k1; o.e2 *= o.k2; let a = env(i); if (o.dec2) { o.e3 *= o.dec2; a = a * (1 - (o.mx || 0.3)) + o.e3 * Math.min(1, (o.t + i + 1) / o.att); } let y = sn(o.p); if (o.w) y += o.w * (sn(o.p * 2) * 0.5 + sn(o.p * 3) * 0.33); y *= a; if (D) y = Math.tanh(y * D) * nd; L[i] += y * gl; R[i] += y * gr; } if (o.p > 1e6) o.p %= 1;
    } else if (o.k === 'f') {
      const w = o.f / sr; for (let i = 0; i < n; i++) { const m = w * Math.max(0.05, 1 + o.e1 + o.e2); o.p += m; o.p2 += m * o.r; o.e1 *= o.k1; o.e2 *= o.k2; o.ie *= o.ik; o.fbk = sn(o.p2 + (o.fb || 0) * o.fbk); const y = sn(o.p + o.ie * o.fbk) * env(i); L[i] += y * gl; R[i] += y * gr; }
    } else if (o.k === 'n' || o.k === 'g') {
      o.fv *= o.fk; const wide = o.w; if (o.k === 'g') { const pr = (o.rate * 2) / sr; M.fill(0); S.fill(0); for (let i = 0; i < n; i++) if (Math.abs(rnd()) < pr / 2) { const x = rnd() * 9; M[i] += x; S[i] += x * rnd(); o.jump = 2 ** (rnd() * (o.oct ?? 1)); } }
      else for (let i = 0; i < n; i++) { M[i] = rnd(); if (wide) S[i] = rnd(); }
      const f = (o.f * 2 ** o.fv * (o.jump || 1)) / sr; o.fl[0].run(M, n, o.ty, f, o.q); if (o.x2) o.fl[1].run(M, n, o.ty, f, 0.7); if (wide) { o.fl[2].run(S, n, o.ty, f, o.q); if (o.x2) o.fl[3].run(S, n, o.ty, f, 0.7); }
      for (let i = 0; i < n; i++) { let a; if (o.b) { while (o.nx < o.b.length && o.t + i >= o.b[o.nx] * sr) { o.nx++; o.e = 1 - 0.12 * (o.b.length - o.nx) * (rnd() + 1) / 2; } o.e *= o.nx < o.b.length ? Math.exp(-1 / (sr * 0.006)) : o.dec; a = o.e; } else a = env(i); const x = M[i] * a, s = wide ? S[i] * a * wide : 0; L[i] += (x + s) * gl; R[i] += (x - s) * gr; }
    } else if (o.k === 'h') {
      const r = o.r || [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523], P = o.ph; for (let i = 0; i < n; i++) { let x = 0; for (let j = 0; j < P.length; j++) { const w = Math.min(0.45, (o.f * r[j]) / sr); let p = P[j] + w; if (p >= 1) p -= 1; P[j] = p; let q = p + 0.5; if (q >= 1) q -= 1; x += (p < 0.5 ? 1 : -1) + blep(p, w) - blep(q, w); } M[i] = x / P.length; }
      if (o.bp) o.fl[0].run(M, n, 'bp', o.bp / sr, o.q); if (o.hp) o.fl[1].run(M, n, 'hp', o.hp / sr, 0.8); for (let i = 0; i < n; i++) { const y = M[i] * env(i); L[i] += y * gl; R[i] += y * gr; }
    } else {
      const { N, y1, y2, c, r2 } = o; for (let i = 0; i < n; i++) { let l = 0, r = 0; for (let j = 0; j < N; j++) { const y = c[j] * y1[j] - r2[j] * y2[j]; y2[j] = y1[j]; y1[j] = y; l += y * o.gl[j]; r += y * o.gr[j]; } const a = o.t + i < o.att ? (o.t + i + 1) / o.att : 1; L[i] += l * a * gl; R[i] += r * a * gr; } o.t += n; return o.t < o.end;
    }
    o.t += n; return o.b && o.nx < o.b.length ? true : o.e + (o.dec2 ? o.e3 : 0) > 4e-4;
  }
}
class Line { constructor(len) { this.b = new Float32Array(Math.max(8, Math.ceil(len) + 2)); this.i = 0; this.n = this.b.length; } get(d) { let j = this.i - d; if (j < 0) j += this.n; return this.b[j | 0]; } put(x) { this.b[this.i] = x; if (++this.i >= this.n) this.i = 0; } }
const MS = [29.7, 37.1, 41.1, 43.7, 53.1, 59.3, 61.7, 71.9];
class Room {                                            // eight crossed delay lines behind two diffusers per side; can be gated
  constructor(sr) { this.sr = sr; this.d = MS.map((m) => new Line((m * 2.2 * sr) / 1000)); this.z = new Float64Array(8); this.ap = [4.7, 11.3, 5.3, 12.7].map((m) => new Line((m * sr) / 1000 + 4)); this.pre = new Line(sr * 0.06); this.hp = 0; this.g = 0; this.set({}); }
  set({ t = 0.5, size = 0.7, damp = 0.4, gate = 0, pre = 0.006 }) { const sr = this.sr; this.n = MS.map((m) => Math.round((m * size * sr) / 1000)); this.k = this.n.map((n) => 0.001 ** (n / sr / t)); this.dm = damp; this.gate = gate; this.pd = Math.round(pre * sr); }
  hit() { this.g = 1; this.left = this.gate * this.sr; }
  run(X, L, R, n, wet) {
    const { d, z, k, ap, dm } = this, q = [0, 0, 0, 0].map((_, j) => Math.round(([4.7, 11.3, 5.3, 12.7][j] * this.sr) / 1000)), hk = (TAU * 130) / this.sr; const v = this.v ||= new Float64Array(8);
    for (let i = 0; i < n; i++) {
      this.pre.put(X[i]); let x = this.pre.get(this.pd + 1); this.hp += hk * (x - this.hp); x -= this.hp; let a = x, b = x; for (let j = 0; j < 4; j++) { const s = ap[j].get(q[j]), y = j < 2 ? a : b, w = y + 0.6 * s; ap[j].put(w); if (j < 2) a = s - 0.6 * w; else b = s - 0.6 * w; }
      let sum = 0; for (let j = 0; j < 8; j++) { const y = d[j].get(this.n[j]); z[j] += (1 - dm) * (y - z[j]); v[j] = z[j] * k[j]; sum += v[j]; } sum *= 0.25; for (let j = 0; j < 8; j++) d[j].put((j & 1 ? b : a) * (j & 2 ? -0.5 : 0.5) + v[j] - sum);
      let g = wet; if (this.gate) { if (this.left > 0) this.left--; else this.g *= 0.9988; g *= this.g; } L[i] += (v[0] - v[2] + v[4] + v[6]) * g; R[i] += (v[1] - v[3] + v[5] + v[7]) * g;
    } for (let j = 0; j < 8; j++) if (Math.abs(z[j]) < 1e-15) z[j] = 0;
  }
}
export class Engine {
  constructor(sr) { this.sr = sr; this.V = []; this.ev = []; this.idle = true; this.quiet = 0; this.bpm = 90; this.P = this.to = [0.5, 0.5, 0.5, 0.5, 0.5, 0.3, 0.4, 0.5]; this.room = new Room(sr); this.echo = [new Line(sr * 1.6), new Line(sr * 1.6)]; for (const k of ['L', 'R', 'X', 'E']) this[k] = new Float32Array(B); this.dx = [0, 0]; this.dF = [0, 0]; this.sh = [0, 0, 0]; this.lp = new Float64Array(4); this.tl = new Float64Array(4); this.cg = 1; this.ce = 0; this.ed = 0; this.ef = new Float64Array(4); }
  setKit(kit, v) { this.kit = kit; this.P = [...v]; this.to = [...v]; this.room.set(kit.bus.room || {}); for (const x of this.V) x.cut = -1 / 0.02; }
  post(e) { let i = this.ev.length; while (i > 0 && this.ev[i - 1].t > e.t) i--; this.ev.splice(i, 0, e); this.idle = false; }
  do(e) {
    if (e.k === 'all') { this.ev.length = 0; for (const x of this.V) x.cut = -1 / 0.02; return; } const p = this.kit?.pads[e.pad]; if (!p) return;
    for (const x of this.V) if (x.pad === e.pad ? p.mono || x.hits++ > 2 : p.ch && x.ch === p.ch) x.cut = -1 / (p.mono ? 0.006 : 0.018);
    const K = shape(this.to), vel = clamp(e.vel, 0.02, 1.15), wob = 1 + rnd() * (p.wob ?? 0.006); if (p.r) this.room.hit();
    if (this.V.length > 26) this.V.shift(); this.V.push({ pad: e.pad, ch: p.ch, p, hits: 0, g: 0.42 * (p.g ?? 1) * vel ** 1.35 * (1 + rnd() * 0.05), cut: 0, x: 1, l: p.l.map((l) => new Layer(this.sr, l, vel, K, wob)) });
  }
  render(L, R, n, time) {
    if (this.idle || !this.kit) return;
    for (let at = 0; at < n;) {                         // hits start on their exact sample
      const t = time + at / this.sr; while (this.ev.length && this.ev[0].t <= t + 0.5 / this.sr) this.do(this.ev.shift()); let m = Math.min(B, n - at); if (this.ev.length) m = clamp(Math.ceil((this.ev[0].t - t) * this.sr), 1, m);
      this.block(m); for (let i = 0; i < m; i++) { L[at + i] += this.L[i]; R[at + i] += this.R[i]; } at += m;
    }
    if (!this.ev.length && !this.V.length && this.quiet > this.sr) this.idle = true;                              // asleep: costs nothing
  }
  block(n) {
    const { L, R, X, E, P, sr, kit } = this, bus = kit.bus, hats = this.H ||= [new Float32Array(B), new Float32Array(B)]; L.fill(0); R.fill(0); X.fill(0); E.fill(0); for (let i = 0; i < 8; i++) P[i] += Math.min(1, n / (sr * 0.03)) * (this.to[i] - P[i]);
    const [T, U] = hats; for (const x of this.V) {
      T.fill(0); U.fill(0); let live = false; const pan = x.p.pan || 0, g = x.g * (x.p.hat ? (P[4] * 2) ** 1.6 : 1); for (const l of x.l) if (!l.dead) { if (l.run(T, U, n, g)) live = true; else l.dead = true; }
      const s = x.p.r ?? 0.3, e = x.p.e || 0; for (let i = 0; i < n; i++) { if (x.cut) x.x = Math.max(0, x.x + x.cut / sr); const l = T[i] * x.x * (1 - Math.max(0, pan)), r = U[i] * x.x * (1 + Math.min(0, pan)); L[i] += l; R[i] += r; X[i] += (l + r) * s; E[i] += (l + r) * e; } x.dead = !live || x.x <= 0;
    } if (this.V.some((x) => x.dead)) this.V = this.V.filter((x) => !x.dead);
    this.dirt(n, P[5], bus); this.glue(n, P[6]); if (bus.echo) this.echoes(n, bus.echo); this.room.run(X, L, R, n, (bus.wet ?? 0.5) * (P[7] * 2) ** 1.6);
    const sk = 1 - Math.exp((-TAU * 3800) / sr), sg = 10 ** (((P[3] - 0.5) * 9) / 20) - 1, tl = this.tl; let e = 0; const lvl = kit.lv || 1;
    for (let i = 0; i < n; i++) { let l = L[i], r = R[i]; tl[0] += sk * (l - tl[0]); tl[1] += sk * (r - tl[1]); l = (l + (l - tl[0]) * sg) * lvl; r = (r + (r - tl[1]) * sg) * lvl; const al = Math.abs(l), ar = Math.abs(r); if (al > 0.7) l = Math.sign(l) * (0.7 + 0.28 * Math.tanh((al - 0.7) / 0.28)); if (ar > 0.7) r = Math.sign(r) * (0.7 + 0.28 * Math.tanh((ar - 0.7) / 0.28)); L[i] = l; R[i] = r; e += al + ar; }
    this.quiet = e / n < 1e-5 ? this.quiet + n : 0;
  }
  dirt(n, amt, bus) {                                   // valve or fuzz drive without aliasing, then an old converter and tape
    const g = 1 + amt * amt * (bus.fuzz ? 11 : 6), bias = 0.16 * amt, off = Math.tanh(bias), out = 1 / g ** (bus.fuzz ? 0.7 : 0.62), w = bus.sr ? Math.min(1, amt * 2.4) : 0, step = bus.sr / this.sr, q = 2 ** ((bus.bits || 12) - 1), k = bus.lp ? 1 - Math.exp((-TAU * Math.min(this.sr * 0.4, bus.lp * 2 ** ((0.45 - amt) * 1.4))) / this.sr) : 1, { sh, lp } = this;
    [this.L, this.R].forEach((b, c) => { let x1 = this.dx[c], F1 = this.dF[c]; for (let i = 0; i < n; i++) { const x = b[i] * g + bias, F = lnc(x), d = x - x1; b[i] = ((Math.abs(d) > 1e-4 ? (F - F1) / d : Math.tanh((x + x1) / 2)) - off) * out; x1 = x; F1 = F; } this.dx[c] = x1; this.dF[c] = F1; });
    if (!w && k === 1) return; const { L, R } = this; for (let i = 0; i < n; i++) { if (w) { sh[2] += step; if (sh[2] >= 1) { sh[2] -= 1; sh[0] = Math.round(L[i] * q) / q; sh[1] = Math.round(R[i] * q) / q; } L[i] += (sh[0] - L[i]) * w; R[i] += (sh[1] - R[i]) * w; } lp[0] += k * (L[i] - lp[0]); lp[1] += k * (R[i] - lp[1]); lp[2] += k * (lp[0] - lp[2]); lp[3] += k * (lp[1] - lp[3]); L[i] = lp[2]; R[i] = lp[3]; }
  }
  glue(n, amt) {                                        // bus compressor: lets the attack through, then pulls the tail up
    if (amt < 0.01) return; const { L, R, sr } = this, a = 1 - Math.exp(-1 / (sr * 0.012)), r = 1 - Math.exp(-1 / (sr * 0.11)), th = 0.32 - 0.24 * amt, ex = 0.82 * amt, mk = 1 + amt * 0.9; for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); this.ce += (x > this.ce ? a : r) * (x - this.ce); const g = (this.ce > th ? (th / this.ce) ** ex : 1) * mk; L[i] *= g; R[i] *= g; }
  }
  echoes(n, o) {                                        // dub delay: dotted eighth, each repeat darker and thinner
    const { L, R, E, X, sr, echo, ef } = this, d = clamp((60 / this.bpm) * (o.beat || 0.75) * sr, 200, sr * 1.55), k = 1 - Math.exp((-TAU * (o.lp || 2400)) / sr), h = (TAU * 260) / sr; if (!this.ed) this.ed = d; for (let i = 0; i < n; i++) { this.ed += (d - this.ed) * 0.0003; const a = echo[0].get(this.ed), b = echo[1].get(this.ed); ef[0] += k * (a - ef[0]); ef[1] += k * (b - ef[1]); ef[2] += h * (ef[0] - ef[2]); ef[3] += h * (ef[1] - ef[3]); const y = ef[0] - ef[2], z = ef[1] - ef[3]; echo[0].put(Math.tanh(E[i] + z * o.fb)); echo[1].put(y); L[i] += (y + z * 0.25) * o.g; R[i] += (z + y * 0.25) * o.g; X[i] += (y + z) * 0.25; }
  }
}
if (globalThis.registerProcessor) registerProcessor('drums', class extends AudioWorkletProcessor {
  constructor(o) { super(); const e = this.e = new Engine(sampleRate), take = (d) => { if (d.k === 'kit') e.setKit(d.kit, d.v); else if (d.k === 'set') e.to = d.v; else if (d.k === 'bpm') e.bpm = d.v; else if (d.k === 'all') e.do(d); else if (d.k === 'hit') e.post(d); }; this.port.onmessage = ({ data }) => take(data); for (const m of o?.processorOptions?.first || []) take(m); }
  process(_, [o]) { this.e.render(o[0], o[1] || o[0], o[0].length, currentTime); return true; }
});
