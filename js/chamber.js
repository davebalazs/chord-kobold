// The orchestra: a small set of recorded notes (VSCO 2 Community Edition, CC0) played by an engine that thinks in parts.
// Each player looks for the nearest note it can reach from the last chord and slides over; notes two chords share are simply held.
// Runs in an audio worklet. The recordings come in with the options: { data: Int16Array, rate, notes: [part, note, at, length, loop start, loop end, cents] }.
const TAU = Math.PI * 2, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, x) => a + (b - a) * x, smooth = (x) => x * x * (3 - 2 * x);
const FLOW = 0, SWELL = 1, BRIGHT = 2, WINDS = 3, HORN = 4, HARP = 5, BASS = 7, LEVEL = 0.68;
/* part: place in the room -1..1, loudness, heads (two read heads make one recording a section) */
const PART = { violins: [-0.45, 1, 2], violins2: [-0.15, 0.85, 2], viola: [0.22, 1.05, 2], cello: [0.42, 1.1, 2], bass: [0.3, 1, 1], horn: [-0.28, 0.95, 1], flute: [0.08, 0.85, 1], harp: [-0.6, 0.9, 1] };
class Player {
  constructor() { this.on = false; this.key = -1; }
  start(e, part, note, vel, o) {
    const src = part === 'violins2' ? 'violins' : part, s = e.bank[src].reduce((a, x) => (Math.abs(x.note - note) < Math.abs(a.note - note) ? x : a)), [pan, loud, heads] = PART[part], sr = e.sr;
    Object.assign(this, { on: true, gate: true, s, part, note, vel, key: o.key, born: e.now, ended: 0, taken: false, heads, bend: o.from === undefined ? 0 : clamp(o.from - note, -5, 5), slide: 1 - Math.exp(-1 / (sr / 32 * (o.slide || 0.05))), target: 0, inc: (2 ** ((note - s.note) / 12 - s.cents / 1200) * e.rate) / sr, loud: loud * o.gain });
    this.pos = [s.at + o.skip * e.rate, s.at + Math.max(0, o.skip - 0.013) * e.rate]; if (o.skip > 0.5) this.pos[1] = s.at + s.s + ((this.pos[0] - s.at - s.s + (s.e - s.s) * 0.41) % (s.e - s.s)); this.det = [1.0006, 0.9993];
    this.g = 0; this.rise = 1 / Math.max(1, o.rise * sr / 32); this.fall = 0; this.x = 0; this.swell = o.swell; this.lp = [0, 0, 0, 0]; const a = ((pan * 0.8 + 1) * Math.PI) / 4; this.pl = Math.cos(a) * 1.3; this.pr = Math.sin(a) * 1.3; this.first = true;
  }
  /* The fade starts from where the bow is, whether it is still swelling or not; hold() is the way back. */
  release(e, secs) { if (this.gate) { this.gate = false; this.ended = e.now; this.x = Math.sqrt(Math.max(1e-4, Math.sin((this.x * Math.PI) / 2))); } this.fall = 1 / Math.max(1, (secs * e.sr) / 32); }
  hold(e, secs) { this.gate = true; this.x = (Math.asin(Math.min(1, this.x * this.x)) * 2) / Math.PI; this.rise = 1 / ((secs * e.sr) / 32); }
  run(e, L, R, n) {
    const { data } = e, s = this.s, a = s.at + s.s, z = s.at + s.e, end = s.at + s.len - 3; if (this.gate) { if (this.x < 1) this.x = Math.min(1, this.x + this.rise); } else if ((this.x -= this.fall) <= 0) { this.on = false; return; }
    const env = this.gate ? Math.sin((this.x * Math.PI) / 2) : this.x * this.x, t = (e.now - this.born) / e.sr, P = e.P; this.bend += (this.target - this.bend) * this.slide;
    const sw = this.swell ? lerp(1, lerp(0.5, 1, smooth(clamp(t / lerp(1, 2.6, P[SWELL]), 0, 1))) * (1 - 0.16 * smooth(clamp((t - 3.5) / 5, 0, 1))), P[SWELL]) : 1, to = env * this.loud * sw * (0.45 + 0.55 * this.vel) * (1 + 0.35 * e.mod), g0 = this.first ? to : this.g, dg = (to - g0) / n; this.first = false; this.g = to;
    const cut = clamp(500 * 2 ** (P[BRIGHT] * 3.4 + this.vel * 0.9 + (sw - 0.6) * 1.6 + e.mod * 1.1 + (this.note - 60) / 26), 200, e.sr * 0.4), k = 1 - Math.exp((-TAU * cut) / e.sr), inc = this.inc * 2 ** (this.bend / 12), two = this.heads === 2, lp = this.lp; let g = g0;
    for (let h = 0; h < this.heads; h++) {
      let p = this.pos[h]; const di = inc * (two ? this.det[h] : 1), gl = two ? this.pl * (h ? 0.35 : 1) : this.pl, gr = two ? this.pr * (h ? 1 : 0.35) : this.pr, m = two ? 0.82 : 1; let u = lp[h * 2], v = lp[h * 2 + 1]; g = g0;
      for (let i = 0; i < n; i++) {
        if (s.e) { if (p >= z) p -= z - a; } else if (p >= end) { if (!h) this.on = false; break; }
        const j = p | 0, f = p - j, y0 = data[j - 1], y1 = data[j], y2 = data[j + 1], y3 = data[j + 2], c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2), y = (((c3 * f + c2) * f + c1) * f + y1) / 32768;
        u += k * (y - u); v += k * (u - v); g += dg; const q = v * g * m; L[i] += q * gl; R[i] += q * gr; p += di;
      }
      this.pos[h] = p; lp[h * 2] = u; lp[h * 2 + 1] = v;
    }
  }
}
export class Orchestra {
  constructor(sr, bank, players = 44) {
    this.sr = sr; this.data = bank.data; this.rate = bank.rate; this.bank = {}; for (const [part, note, at, len, s, e, cents] of bank.notes) (this.bank[part] ||= []).push({ note, at, len, s, e, cents });
    this.V = Array.from({ length: players }, () => new Player()); this.P = [0.5, 0.45, 0.5, 0.35, 0.35, 0.3, 0.55, 0.5]; this.to = [...this.P]; this.ev = []; this.now = 0; this.mod = this.modTo = 0; this.cg = [1, 1, 1]; this.cgTo = [1, 1, 1]; this.last = {}; this.wait = null; this.held = new Map(); this.L = new Float32Array(32); this.R = new Float32Array(32); this.bpm = 90; this.quiet = 1e9;
  }
  set(v) { this.to = [...v]; }
  post(e) { let i = this.ev.length; while (i && this.ev[i - 1].t > e.t) i--; this.ev.splice(i, 0, e); }
  free() { let b = null, low = 1e9; for (const v of this.V) { if (!v.on) return v; const s = v.g * (v.gate ? 4 : 1) + (v.part === 'bass' ? 1 : 0); if (s < low) { low = s; b = v; } } return b; }
  /* One player for one note. quick: a run or a rhythm, so the bow speaks at once. */
  play(part, note, vel, key, ch, quick, gain, late) {
    const flow = this.P[FLOW]; let old = null; if (!quick && part !== 'harp') for (const v of this.V) if (v.on && v.part === part && !v.taken && !v.gate && v.ch === ch && this.now - v.ended < 0.22 * this.sr && Math.abs(v.note - note) <= 5 && (!old || Math.abs(v.note - note) < Math.abs(old.note - note))) old = v;
    if (old && old.note === note) { old.hold(this, 0.4); old.key = key; old.vel = lerp(old.vel, vel, 0.5); old.born = Math.max(old.born, this.now - 1.2 * this.sr); return; }
    const v = this.free(), x = quick ? 0.012 : old ? lerp(0.07, 0.5, flow) : late ? lerp(0.35, 1.3, flow) : lerp(0.03, 0.75, flow); let skip = quick ? 0.05 : old ? 1.27 + 0.4 * Math.abs(Math.sin(this.now)) : 0; if (part === 'harp') skip = 0;
    if (old) { old.taken = true; old.target = clamp(note - old.note, -5, 5); old.slide = 1 - Math.exp(-1 / ((this.sr / 32) * 0.06)); old.release(this, x * 1.15); }
    v.start(this, part, note, vel, { key, gain, skip, rise: part === 'harp' ? 0.002 : x, from: old ? old.note : undefined, slide: 0.055, swell: !quick && part !== 'harp' }); v.ch = ch;
  }
  off(key) {
    for (const v of this.V) if (v.on && v.gate && v.key === key) { const flow = this.P[FLOW], short = this.now - v.born < 0.4 * this.sr && !v.swell; v.release(this, v.part === 'harp' ? 1.8 : short ? 0.14 : lerp(0.18, 1.5, flow)); }
  }
  do(e) {
    if (e.k === 'on') {
      const key = e.ch * 128 + e.note, P = this.P, gap = (this.now - (this.last[e.ch] ?? -1e9)) / this.sr, quick = (gap > 0.055 && gap < 0.42) || (this.run_ === e.ch && gap < 0.055); if (gap > 0.055) this.run_ = quick ? e.ch : -1; if (gap > 0.055) this.last[e.ch] = this.now; const n = e.note, v = e.vel; this.held.set(key, { n, v, ch: e.ch, t: this.now }); this.off(key);
      if (e.ch === 1) { const g = 0.4 + 1.2 * P[BASS]; let b = n; while (b < 26) b += 12; if (b <= 47) this.play('bass', b, v, key, 1, quick, g, false); this.play('cello', b <= 40 ? b + 12 : b, v, key, 1, quick, g * 0.55, false); }
      else if (e.ch === 2) { this.play(n < 55 ? 'cello' : 'violins', n, v, key, 2, quick, 1.5, false); if (n >= 55 && P[WINDS] > 0.02) this.play('flute', n < 62 ? n + 12 : n, v, key, 2, quick, P[WINDS] * 1.1, false); }
      else { const part = n < 52 ? 'cello' : n < 62 ? 'viola' : n < 72 ? 'violins2' : 'violins'; this.play(part, n, v, key, 0, quick, 1, false); if (!quick) this.wait = this.wait || this.now + 0.06 * this.sr; }
      if (e.ch !== 1 && P[HARP] > 0.02) this.play('harp', n, v, key, e.ch, false, P[HARP] * 0.95, false);
    } else if (e.k === 'off') { const key = e.ch * 128 + e.note; this.held.delete(key); this.off(key); }
    else if (e.k === 'all') { this.ev.length = 0; this.held.clear(); this.wait = null; for (const v of this.V) if (v.on) { v.taken = true; v.release(this, 0.04); } }
  }
  /* A chord has arrived: the horn takes its foot, the flute its top, both a little after the strings. */
  colour() {
    const c = [...this.held].filter(([, h]) => h.ch === 0).sort((a, b) => a[1].n - b[1].n); if (c.length < 2) return; const [lk, l] = c[0], [hk, h] = c[c.length - 1], P = this.P; let r = l.n, f = h.n; while (r > 60) r -= 12; while (r < 41) r += 12; while (f < 72) f += 12; while (f > 91) f -= 12;
    for (const v of this.V) if (v.on && v.gate && (v.part === 'horn' || v.part === 'flute') && v.ch === 0 && !this.held.has(v.key)) v.release(this, 0.4);
    if (P[HORN] > 0.02) this.play('horn', r, l.v, lk, 0, false, P[HORN] * 1.4, true); if (P[WINDS] > 0.02) this.play('flute', f, h.v, hk, 0, false, P[WINDS] * 1.4, true);
  }
  render(oL, oR, n) {
    for (let o = 0; o < n; o += 32) {
      const m = Math.min(32, n - o); while (this.ev.length && this.ev[0].t <= this.now + m - 1) this.do(this.ev.shift()); if (this.wait && this.now >= this.wait) { this.wait = null; this.colour(); }
      for (let i = 0; i < 8; i++) this.P[i] += (this.to[i] - this.P[i]) * 0.02; this.mod += (this.modTo - this.mod) * 0.01; for (let i = 0; i < 3; i++) this.cg[i] += (this.cgTo[i] - this.cg[i]) * 0.02;
      for (const v of this.V) if (v.on) { const { L, R } = this, g = this.cg[v.ch] * LEVEL; L.fill(0); R.fill(0); v.run(this, L, R, m); for (let i = 0; i < m; i++) { oL[o + i] += L[i] * g; oR[o + i] += R[i] * g; } } this.now += m;
    }
  }
}
if (globalThis.registerProcessor) registerProcessor('chamber', class extends AudioWorkletProcessor {
  constructor(o) { super(); const e = this.e = new Orchestra(sampleRate, o.processorOptions.bank); e.now = currentFrame; const take = (d) => { if (d.k === 'set') { e.set(d.v); if (d.now) e.P = [...d.v]; } else if (d.k === 'bpm') e.bpm = d.v; else if (d.k === 'mod') e.modTo = d.v; else if (d.k === 'mix') e.cgTo = d.v; else if (d.k === 'all') e.do(d); else e.post({ ...d, t: Math.max(e.now, Math.round(d.t * sampleRate)) }); }; this.port.onmessage = ({ data }) => take(data); for (const m of o.processorOptions.first || []) take(m); e.P = [...e.to]; e.cg = [...e.cgTo]; }
  process(_, [out]) { const e = this.e; e.now = currentFrame; e.render(out[0], out[1] || out[0], out[0].length); return true; }
});
