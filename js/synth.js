// Sound on the phone: synths in audio worklets (the kobold's own instruments and Smoglin), then reverb, volume and a peak limiter.
import { PRESETS } from './smoglin.js';
import { SPACE, defaults } from './kobold.js';
import { KITS, PADS, kitDefaults } from './kits.js';
export const SOUNDS = { ep: 'Dusty EP', keys: 'Felt piano', pad: 'Fog pad', pluck: 'Pluck', guitar: 'Strings', organ: 'Cave organ', bells: 'Glass bells', chamber: 'Orchestra', smog: 'Smoglin' };
const HALL = { pad: 1, bells: 1, chamber: 1 };                     // the others play in a smaller room

/* The orchestra's recordings: fetched when first wanted, then kept. The click at the front tells where this decoder starts counting. */
let bank = null; export const bankFor = (ctx) => bank ||= (async () => {
  const at = (f) => new URL(`../sounds/orchestra.${f}`, import.meta.url), [ix, raw] = await Promise.all([fetch(at('json')).then((r) => r.json()), fetch(at('m4a')).then((r) => r.arrayBuffer())]), b = await new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); p?.catch?.(no); }), d = b.getChannelData(0), k = b.sampleRate / ix.rate; let c = 0; for (let i = 1; i < 0.095 * b.sampleRate; i++) if (Math.abs(d[i]) > Math.abs(d[c])) c = i;
  if (Math.abs(d[c]) < 0.02) throw new Error('orchestra'); const off = c - ix.click * k, data = new Int16Array(d.length); for (let i = 0; i < d.length; i++) data[i] = Math.max(-32768, Math.min(32767, d[i] * 32767)); return { data, rate: b.sampleRate, notes: ix.notes.map(([p, n, a, l, s, e, ct]) => [p, n, Math.round(a * k + off), Math.floor(l * k), s * k, e * k, ct]) };
})().catch((e) => { bank = null; throw e; });
/* One player: a sound, its knobs, and the synths that make it. The chords have one; the melody gets its own when it is given a sound. */
class Rack {
  constructor(hub, gain) { Object.assign(this, { hub, gain, id: 'ep', tone: {}, smog: PRESETS[0].v, nodes: {}, wait: [] }); }
  get kind() { return this.id === 'smog' ? 'smoglin' : this.id === 'chamber' ? 'chamber' : 'kobold'; }
  knobs() { return this.tone[this.id] || defaults(this.id); }
  async need(kind) {                                   // the synth starts when it is first wanted
    const h = this.hub, c = h.ctx; if (!c || this.nodes[kind]) return; this.nodes[kind] = 'soon';
    if (!this.bus) { const hp = c.createBiquadFilter(), pre = c.createDelay(0.1); this.bus = h.amp(1.2 * this.gain, h.master); this.smogOut = h.amp(2.4 * this.gain, h.master); hp.type = 'highpass'; hp.frequency.value = 170; hp.Q.value = 0.5; pre.delayTime.value = 0.014; this.bus.connect(hp).connect(pre); this.send = h.halls.map((v) => { const g = h.amp(0, v); pre.connect(g); return g; }); }
    try {
      const opt = kind === 'chamber' ? { bank: await bankFor(c) } : {}; await h.module(kind); const first = [{ k: 'bpm', v: h.bpm }, { k: 'mod', v: h.mod }]; if (this === h.main) first.push({ k: 'mix', v: h.mix }); if (kind === 'smoglin') first.push({ k: 'set', v: [...this.smog] }); else if (kind === this.kind) first.push({ k: 'set', s: this.id, v: [...this.knobs()] });
      for (const [k, m] of this.wait) if (k === kind) first.push(m); this.wait = this.wait.filter(([k]) => k !== kind);
      const n = this.nodes[kind] = new AudioWorkletNode(c, kind, { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { first, ...opt } }); n.connect(kind === 'smoglin' ? this.smogOut : this.bus); this.setSpace();
    } catch (e) { delete this.nodes[kind]; h.failed = String(e); console.error('Sound', e); }
  }
  tell(kind, m) { const n = this.nodes[kind]; if (n?.port) n.port.postMessage(m); else return false; return true; }
  post(m) { if (!this.tell(this.kind, m) && (this.wait.length < 200 || this.hub.offline)) this.wait.push([this.kind, m]); }
  all(m) { this.tell('kobold', m); this.tell('smoglin', m); this.tell('chamber', m); }
  setSmog(v) { this.smog = v; this.tell('smoglin', { k: 'set', v }); }
  setTone() { if (this.id === 'smog') return this.setSpace(); this.tell(this.kind, { k: 'set', s: this.id, v: [...this.knobs()] }); this.setSpace(); }
  setSpace() { if (!this.send) return; const t = this.hub.ctx.currentTime, w = this.id === 'smog' ? 0 : 1.15 * this.knobs()[SPACE] ** 1.5 + this.hub.mod * 0.12, hall = HALL[this.id] ? 1 : 0; this.send.forEach((g, i) => { const v = i === hall ? w : 0; if (this.hub.offline) g.gain.value = v; else g.gain.setTargetAtTime(v, t, 0.05); }); }
  setGain(v) { this.gain = v; if (this.bus) { const t = this.hub.ctx.currentTime; this.bus.gain.setTargetAtTime(1.2 * v, t, 0.02); this.smogOut.gain.setTargetAtTime(2.4 * v, t, 0.02); } }
}

/* The drums: one kit at a time, on their own bus. */
const PAD = Object.fromEntries(PADS.map((p, i) => [p[2], i]));
class Drums {
  constructor(hub) { Object.assign(this, { hub, gain: 1, id: 'dusty', tone: {}, node: null, wait: [] }); }
  knobs() { return this.tone[this.id] || kitDefaults(this.id); }
  kit() { return { k: 'kit', kit: KITS[this.id], v: [...this.knobs()] }; }
  async need() {
    const h = this.hub, c = h.ctx; if (!c || this.node) return this.made; this.node = 'soon'; this.bus = h.amp(1.25 * this.gain, h.master);
    return this.made = (async () => { try { await h.module('drums'); const n = this.node = new AudioWorkletNode(c, 'drums', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { first: [{ k: 'bpm', v: h.bpm }, this.kit(), ...this.wait] } }); this.wait = []; n.connect(this.bus); } catch (e) { this.node = null; h.failed = String(e); console.error('Drums', e); } })();
  }
  post(m) { if (this.node?.port) this.node.port.postMessage(m); else if (this.hub.ctx) { if (this.wait.length < 64 || this.hub.offline) this.wait.push(m); this.need(); } }
  tell(m) { if (this.node?.port) this.node.port.postMessage(m); }
  setKit(id) { this.id = id; this.tell(this.kit()); }
  setTone() { this.tell({ k: 'set', v: [...this.knobs()] }); }
  setGain(v) { this.gain = v; if (this.bus) this.bus.gain.setTargetAtTime(1.25 * v, this.hub.ctx.currentTime, 0.02); }
}

export class Synth {
  constructor() { Object.assign(this, { ctx: null, volume: 0.8, audible: true, voices: new Map(), mod: 0, bpm: 90, mods: {}, held: 0 }); this.main = new Rack(this, 1); this.lead = new Rack(this, 1); this.own = false; this.drums = new Drums(this); this.mix = [1, 1, 1]; }
  get sound() { return this.main.id; } set sound(v) { this.main.id = v; }
  get tone() { return this.main.tone; } set tone(v) { this.main.tone = v; }
  get smog() { return this.main.smog; } set smog(v) { this.main.smog = v; }
  get racks() { return [this.main, this.lead]; }
  amp(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  unlock() {                                           // must run inside a touch
    if (!this.ctx) this.build();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  build(ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}   // play with the mute switch on
    const c = this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.master = this.amp(0); const lim = c.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 5; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14; this.master.connect(lim).connect(c.destination);
    this.halls = [this.room(1.7, 0.6), this.room(3.8, 1.2)].map((b) => { const v = c.createConvolver(); v.normalize = false; v.buffer = b; v.connect(this.master); return v; });
    this.click = this.amp(0.35, c.destination); this.applyVolume();
    return this.ready = Promise.all([this.main.need('kobold'), this.main.need('smoglin'), this.main.need(this.main.kind), this.own && this.lead.need(this.lead.kind), this.offline && this.drums.wait.length && this.drums.need()]);
  }
  module(name) {                                       // loaded once, as a blob, so it also starts from the offline copy
    return this.mods[name] ||= (async () => { const url = URL.createObjectURL(new Blob([await (await fetch(new URL(`./${name}.js`, import.meta.url))).text()], { type: 'text/javascript' })); try { await this.ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); } })().catch((e) => { delete this.mods[name]; throw e; });
  }
  all(m) { for (const r of this.racks) r.all(m); this.drums.tell(m); }
  /* Track levels: chords, bass, solo, drums. A solo with its own sound has its own output. */
  setMix(chord, bass, solo, drum, lead = 1) { this.mix = [chord, bass, solo]; this.main.all({ k: 'mix', v: this.mix }); this.lead.setGain(lead * solo); this.drums.setGain(drum); }
  setSmog(v) { this.main.setSmog(v); }
  setTone() { this.main.setTone(); }
  setBpm(v) { if (v === this.bpm) return; this.bpm = v; this.all({ k: 'bpm', v }); }
  setSound(id) { if (id === this.sound) return; this.allOff(); this.sound = id; this.main.need(this.main.kind); this.main.setTone(); }
  /* The melody's sound: 'same' plays it with the chords' sound. */
  setLead(id) {
    const L = this.lead, own = id !== 'same'; if (own === this.own && (!own || id === L.id)) return;
    for (const [k, r] of this.voices) if (r === L || k >= 256) this.voices.delete(k) && r.post({ k: 'off', ch: 2, note: k - 256, t: 0 });
    L.all({ k: 'all' }); L.wait = []; this.own = own; if (!own) return; L.id = id; L.setTone(); L.need(L.kind);
  }
  setMod(v) { this.mod = v; for (const r of this.racks) r.setSpace(); this.all({ k: 'mod', v }); }
  room(sec, size) {                                    // early reflections, then a thickening tail in three bands: highs die first, lows last
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sec * sr), b = c.createBuffer(2, n, sr), k1 = 1 - Math.exp((-6.283 * 320) / sr), k2 = 1 - Math.exp((-6.283 * 3200) / sr), rnd = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }, T = [1.15, 1, 0.42].map((x) => Math.exp(-6.9 / (sr * sec * 0.86 * x))); let sum = 0, q = 4711;   // the same room every time, so the same song gives the same file
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lo = 0, mid = 0, e0 = 0.9, e1 = 1, e2 = 0.75;
      for (let i = 0; i < n; i++) { const t = i / sr, dens = Math.min(1, 0.02 + (t / (0.07 * size)) ** 2), x = rnd() < dens ? (rnd() * 2 - 1) / Math.sqrt(dens) : 0; lo += k1 * (x - lo); mid += k2 * (x - mid); d[i] = (lo * 2.2 * e0 + (mid - lo) * e1 + (x - mid) * 0.55 * e2) * Math.min(1, t / (0.012 * size)) * Math.min(1, (n - i) / 4000); e0 *= T[0]; e1 *= T[1]; e2 *= T[2]; }
      [[5.3, 0.9], [9.1, -0.7], [13.7, 0.6], [19.9, -0.45], [27.1, 0.4], [36.7, -0.3]].forEach(([ms, g], j) => { const at = ((ms * size * (1 + (ch ? 1 : -1) * 0.045 * (j % 2 ? 1 : -1))) / 1000) * sr; for (let q = 0; q < 24; q++) d[Math.floor(at) + q] += g * 1.6 * Math.exp(-q / 6) * 0.4; });
      for (let i = 0; i < n; i++) sum += d[i] * d[i];
    }
    const g = 1 / Math.sqrt(sum / 2); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= g; } return b;
  }
  applyVolume() { if (this.offline) this.master.gain.value = this.volume * 0.93; else if (this.ctx) this.master.gain.setTargetAtTime(this.audible ? this.volume * 0.93 : 0, this.ctx.currentTime, 0.02); }
  time(ms) { return Math.max(this.ctx.currentTime, this.ctx.currentTime + (ms - performance.now()) / 1000); }
  on(ch, note, vel, ms) {
    if (!this.ctx || !this.audible) return; this.held = !this.offline && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') ? this.held + 1 : 0; if (this.held > 64) return; if (ch === 9) { const pad = PAD[note]; if (pad !== undefined) this.drums.post({ k: 'hit', pad, vel, t: this.time(ms) }); return; }   // while the phone holds the sound back, notes must not pile up
    const r = ch === 2 && this.own ? this.lead : this.main; r.post({ k: 'on', ch, note, vel, t: this.time(ms) }); this.voices.set(ch * 128 + note, r);
  }
  off(ch, note, ms) { const k = ch * 128 + note, r = this.voices.get(k); if (r) { this.voices.delete(k); r.post({ k: 'off', ch, note, t: this.time(ms) }); } }
  allOff() { this.voices.clear(); for (const r of this.racks) r.wait = []; this.drums.wait = []; this.all({ k: 'all' }); }
  tick(ms, strong) { if (!this.ctx) return; const c = this.ctx, t = this.time(ms), o = c.createOscillator(), g = c.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g).connect(this.click); o.start(t); o.stop(t + 0.06); }
}

/* A progression as a stereo 24-bit WAV, with the live synth's sound. events: {t, end, ch, note, vel} in seconds. The limiter looks 6 ms ahead; that much is cut, so the first note starts at zero. */
export async function bounce(live, events, secs, sr = 44100) {
  const skip = Math.round(0.006 * sr), c = new OfflineAudioContext(2, Math.ceil((secs + 6) * sr) + skip, sr), s = new Synth(); s.offline = true; s.sound = live.sound; s.tone = live.tone; s.smog = [...live.smog]; s.bpm = live.bpm; s.mix = [...live.mix]; s.own = live.own; Object.assign(s.lead, { id: live.lead.id, tone: live.lead.tone, smog: [...live.lead.smog], gain: live.lead.gain }); Object.assign(s.drums, { id: live.drums.id, tone: live.drums.tone, gain: live.drums.gain }); s.time = (ms) => ms / 1000;
  const list = events.flatMap((e) => { const n = events.filter((x) => x !== e && x.ch === e.ch && x.note === e.note && x.t > e.t).reduce((a, x) => Math.min(a, x.t), Infinity), end = Math.max(e.t + 0.01, Math.min(e.end, n - 0.001)); return [{ ...e, at: e.t, on: 1 }, { ...e, at: end, on: 0 }]; }).sort((a, b) => a.at - b.at || a.on - b.on);
  s.ctx = c; s.drums.need = () => {}; for (const e of list) if (e.on && e.ch === 9) s.on(9, e.note, e.vel, e.at * 1000); delete s.drums.need; const ready = s.build(c); for (const e of list) if (e.ch === 9) continue; else if (e.on) s.on(e.ch, e.note, e.vel, e.at * 1000); else s.off(e.ch, e.note, e.at * 1000);
  await ready; if (s.failed) throw new Error(s.failed); const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1); let n = L.length; const least = Math.ceil(secs * sr) + skip; while (n > least && Math.abs(L[n - 1]) < 1e-4 && Math.abs(R[n - 1]) < 1e-4) n--;
  const len = n - skip, fade = Math.min(len, sr * 0.4 | 0), out = new Uint8Array(44 + len * 6), v = new DataView(out.buffer), str = (o, t) => { for (let i = 0; i < 4; i++) out[o + i] = t.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + len * 6, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true); str(36, 'data'); v.setUint32(40, len * 6, true);
  for (let i = 0, o = 44; i < len; i++) { const g = Math.min(1, (len - i) / fade); for (const ch of [L, R]) { const x = Math.round(Math.max(-1, Math.min(1, ch[i + skip] * g)) * 8388607); out[o++] = x & 255; out[o++] = (x >> 8) & 255; out[o++] = (x >> 16) & 255; } }
  return out;
}
