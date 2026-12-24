// The melody surface on the kobold's screen. Keys: the notes stay where they are, a new chord only recolours them.
// Line: you draw how high and how fast, the kobold finds the notes.
import { soloNotes, SCALES, mod12, pcName } from './theory.js';
const N = 14, nearest = (l, n) => l.reduce((a, x) => (Math.abs(x.note - n) < Math.abs(a.note - n) ? x : a));
/* Two octaves of the key, low row first. A chord from outside the key bends the one note it needs by a semitone; the key stays in its place. */
export function fixedNotes(chord, bass, oct = 0) {
  const k = chord.key > 6 ? chord.key - 12 : chord.key, low = bass ? 24 + k + (k < 4 ? 12 : 0) : 60 + k + 12 * oct, own = new Set(chord.tones.map((t) => mod12(chord.root + t))), pcs = SCALES[chord.scale].iv.map((v) => mod12(v + chord.key)), bend = Array(7).fill(0), dim = chord.tones.includes(6) && chord.tones.includes(9);
  for (const t of chord.tones.map(mod12)) { const p = mod12(chord.root + t); if (pcs.includes(p)) continue; const up = pcs.indexOf(mod12(p - 1)), dn = pcs.indexOf(mod12(p + 1)), free = (i) => i >= 0 && !own.has(pcs[i]) && !bend[i]; const raise = [4, 11, 8].includes(t) || (t === 0 && dim); if (free(up) && (raise || !free(dn))) bend[up] = 1; else if (free(dn)) bend[dn] = -1; }
  return Array.from({ length: N }, (_, i) => { const d = i % 7, note = low + 12 * Math.floor(i / 7) + SCALES[chord.scale].iv[d] + bend[d], p = mod12(note); return { note, kind: p === chord.root ? 'root' : own.has(p) ? 'in' : own.has(mod12(p - 1)) ? 'no' : '', name: pcName(p, chord.key, chord.scale) }; });
}
export class Solo {
  /* on: chord() the chord to follow, bass(), oct(), low() lowest note, touch() velocity by height, line() draw mode, pace() in beats, clock() => { at(ms) beat, ms(beat) } or null, play(note or null, velocity, ms), unlock() */
  constructor(box, on) {
    this.on = on; this.box = box; this.now = null; this.down = new Map(); this.trail = []; this.cells = [];
    const rows = [1, 0].map((r) => { const d = document.createElement('div'); d.className = 'sr'; for (let i = 0; i < 7; i++) this.cells[r * 7 + i] = d.appendChild(document.createElement('i')); return d; }); this.cv = document.createElement('canvas'); box.append(...rows, this.cv);
    box.addEventListener('pointerdown', (e) => { e.preventDefault(); on.unlock(); try { box.setPointerCapture(e.pointerId); } catch {} this.r = box.getBoundingClientRect(); this.down.delete(e.pointerId); this.down.set(e.pointerId, { at: -1 }); this.move(e, true); });
    box.addEventListener('pointermove', (e) => { if (this.down.has(e.pointerId)) this.move(e); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(ev, (e) => this.up(e.pointerId));
  }
  get id() { return [...this.down.keys()].pop(); }
  /* ---- both ---- */
  move(e, first) {
    const f = this.down.get(e.pointerId), r = this.r, x = Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(0.999, (e.clientY - r.top) / r.height)); f.x = x; f.y = y; if (this.on.line()) return this.lead(f, first, e.pointerId === this.id);
    const row = y < 0.5 ? 1 : 0, c = x * 7; let i = Math.floor(c) + row * 7; const n = this.notes;
    if (first) { const q = c % 1, to = q < 0.16 && i % 7 ? i - 1 : q > 0.84 && i % 7 < 6 ? i + 1 : i; if (n[to].kind && n[to].kind !== 'no' && (!n[i].kind || n[i].kind === 'no')) i = to; f.v = this.on.touch() ? 0.66 + 0.34 * ((y * 2) % 1) : 0.9; }   // on the edge, the note that suits wins
    else if (f.at >= 0) { const a = f.at % 7, same = Math.floor(f.at / 7) === row; if (same && Math.abs(c - a - 0.5) < 0.62) i = f.at; else if (!same && Math.abs(y - 0.5) < 0.05) i = Math.floor(f.at / 7) * 7 + Math.floor(c); }   // a shaky thumb stays on its note
    if (i === f.at) return; f.at = i; if (e.pointerId === this.id) this.sound(n[i].note, f.v);
  }
  up(id) {                                             // the finger that was there before takes over again
    if (!this.down.delete(id)) return; const f = this.down.get(this.id); if (!f) { clearTimeout(this.timer); this.timer = 0; return this.sound(null); } if (!this.on.line()) this.sound(this.notes[f.at].note, f.v);
  }
  sound(n, v = 0.9, ms) { if (n === this.now) return; this.now = n; this.on.play(n, v, ms); this.paint(); }
  lift() { this.down.clear(); clearTimeout(this.timer); this.timer = 0; this.sound(null); }
  /* The chord changed: a held note stays if it still fits, otherwise it moves to the nearest one that does. */
  retune() {
    if (this.box.hidden) return; const c = this.on.chord(), bass = this.on.bass(); this.root = c.root; this.notes = fixedNotes(c, bass, this.on.oct()); this.row = soloNotes(c, this.on.low(), 20); this.box.classList.toggle('line', this.on.line());
    if (this.now !== null) { const f = this.down.get(this.id); if (!this.on.line()) { if (f?.at >= 0) this.sound(this.notes[f.at].note, f.v); } else if (!this.row.some((n) => n.note === this.now && n.kind)) this.sound(nearest(this.row.filter((n) => n.kind), this.now).note); }
    this.paint();
  }
  paint() { if (this.on.line()) return this.sketch(); this.notes?.forEach((n, i) => { const c = this.cells[i], t = n.name.replace('♭', 'b').replace('♯', '#'); if (c.textContent !== t) c.textContent = t; c.className = n.kind + (n.note === this.now ? ' on' : ''); }); }
  /* ---- line ---- */
  aim(f) { const l = this.row, a = l[0].note, z = Math.min(l[l.length - 1].note, a + 26); return a + (1 - f.y) * (z - a); }
  lead(f, first, mine) { f.t = this.aim(f); if (!mine) return; if (first) { this.t0 = performance.now(); this.step(f, true, this.t0, true); this.wait(this.t0); } this.trail.push([f.x, f.y, performance.now(), 0]); this.sketch(); }
  /* Strong beats get chord notes, the ones between may pass. A still finger holds its note. */
  step(f, strong, ms, first) {
    const to = f.t, moved = first || Math.abs(to - (this.was ?? to)) > 1.3; if (!moved && this.row.some((n) => n.note === this.now && (n.kind || !strong))) return; const l = this.row.filter((n) => !strong || n.kind); if (!l.length || (!first && nearest(l, to).note === this.now)) return;
    let n = nearest(l, to).note; if (this.now !== null && !first && Math.abs(n - this.now) > 9 && Math.abs(to - this.now) < 14) n = nearest(l, this.now + Math.sign(to - this.now) * 7).note; this.was = to; this.trail.push([f.x, f.y, performance.now(), 1]); this.sound(n, first ? 0.95 : strong ? 0.9 : 0.76, ms);
  }
  wait(from) {
    clearTimeout(this.timer); const p = this.on.pace(this.down.get(this.id)?.x ?? 0.5), c = this.on.clock(), b = c.run ? c.beat(from) : (from - this.t0) / c.len, g = Math.floor(b / p + 0.35) + 1, at = c.run ? c.ms(g * p) : this.t0 + g * p * c.len;
    this.timer = setTimeout(() => { const f = this.down.get(this.id); if (!f) return; const due = Math.max(performance.now(), at); this.step(f, Math.abs((g * p) % 1) < 0.01, due); this.wait(Math.max(at, performance.now() - 5)); }, Math.max(0, at - performance.now() - 14));
  }
  sketch() {
    if (this.busy || !this.on.line() || this.box.hidden) return; this.busy = true; requestAnimationFrame(() => {
      this.busy = false; const c = this.cv, w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio || 1), now = performance.now(); if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      const l = this.row || [], a = l[0]?.note || 0, z = Math.min(l[l.length - 1]?.note || 1, a + 26); g.font = '15px Term, monospace'; g.textBaseline = 'middle'; let was = 1e9; for (const n of l) { if (!n.kind || n.note > z) continue; const y = h * (1 - (n.note - a) / (z - a)), on = n.note === this.now; g.fillStyle = on ? '#fff6d8' : n.kind === 'root' ? '#f0a23c' : '#d9b46a'; g.globalAlpha = on ? 1 : n.kind === 'root' ? 0.55 : 0.28; g.fillRect(26, Math.min(h - 3, y), w, on ? 4 : 2); g.globalAlpha = on ? 1 : 0.8; const ty = Math.max(8, Math.min(h - 8, y)); if (was - ty > 13) { g.fillText(n.name.replace('♭', 'b').replace('♯', '#'), 5, ty); was = ty; } }
      g.globalAlpha = 0.6; g.fillStyle = '#ddd3b0'; g.textAlign = 'center'; [['1/4', 0.19], ['1/8', 0.52], ['1/16', 0.85]].forEach(([t, x]) => g.fillText(t, x * w, 9)); g.textAlign = 'left'; g.globalAlpha = 0.2; for (const x of [0.33, 0.7]) g.fillRect(x * w, 0, 1, h);
      this.trail = this.trail.filter((p) => now - p[2] < 1400).slice(-160); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#f0a23c'; for (let i = 1; i < this.trail.length; i++) { const [x, y, t] = this.trail[i], q = this.trail[i - 1]; if (t - q[2] > 200 && !this.down.size) continue; g.globalAlpha = 1 - (now - t) / 1400; g.beginPath(); g.moveTo(q[0] * w, q[1] * h); g.lineTo(x * w, y * h); g.stroke(); } g.fillStyle = '#fff6d8'; for (const [x, y, t, dot] of this.trail) if (dot) { g.globalAlpha = 1 - (now - t) / 1400; g.beginPath(); g.arc(x * w, y * h, 7, 0, 7); g.fill(); } g.globalAlpha = 1; if (this.trail.length) this.sketch();
    });
  }
}
