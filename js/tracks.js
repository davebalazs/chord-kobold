// The full-screen Song view: six parts, four tracks each, the order they play in, and an editor for every track.
import { KEY_NAMES, SCALES } from './theory.js';
import { BASS } from './patterns.js';
import { TRACKS, CH, renderPart, partBeats, partName, keyBase, filled, newPart, lay, bakeDrums, fullDrums, heardTrack } from './song.js';
import { KITS, FILL, PADS, DRUM_KNOBS, kitDefaults, padName, padNote, makeBeat, drumSwung } from './kits.js';
import { writeSolo, writeBass, fitNotes } from './compose.js';
import { bakeBass } from './performer.js';
import { knob } from './knob.js';
export const NAMES = { chord: 'Chords', solo: 'Solo', bass: 'Bass', drum: 'Drums' };
const TOP = 16, PARTS = ['Intro', 'Verse', 'Pre', 'Chorus', 'Bridge', 'Break', 'Drop', 'Outro'], LENGTHS = [[0.25, '1/16'], [0.5, '1/8'], [1, '1/4'], [2, '1/2'], [4, '1 bar']], STEPS = [[0.5, '1/8'], [0.25, '1/16'], [1 / 3, '1/8T'], [1, '1/4']], QUANT = [[0.25, '1/16'], [0.5, '1/8'], [1 / 3, '1/8T'], [0, 'Off']], pix = (s) => s.replace(/♭/g, 'b').replace(/♯/g, '#');
export class Tracks {
  /* x: everything it borrows from main.js */
  constructor(x) { Object.assign(this, x); this.lane = null; this.step = 0.5; this.view = null; this.tool = 'draw'; this.more = false; this.partView = false; this.what = new Set(TRACKS); this.sel = new Set(); this.pen = 0.95; this.busy = 0.5; this.pick = -1; this.kitView = false; this.heads = []; }
  get part() { return this.S.trk[this.S.slot]; }
  get cards() { return this.S.songs[this.S.slot]; }
  get beats() { return partBeats(this.cards, this.part) || this.part.len; }
  draw() { return renderPart(this.cards, this.part, this.S, this.S.bpm); }
  /* The slots that play: this part, or the whole song in order. */
  list() { const { S } = this, l = S.whole ? S.order.filter((i) => filled(S, i)) : []; return l.length ? l : filled(S, S.slot) ? [S.slot] : []; }
  done(redraw = true) { this.save(); this.perf.refresh(); if (redraw) this.render(); }
  edit(fn) { this.mark(); fn(this.part); this.done(); }
  go(lane) { this.lane = lane; this.fresh(); this.kitView = this.partView = false; this.render(); }
  fresh() { this.view = null; this.sel.clear(); }
  /* ---- the frame ---- */
  top() {
    const { S, perf, el, opt } = this, r = el('div', 'row sv-top'), play = opt('', perf.tr.run && !perf.rec, this.play, 'fix sv-play'), rec = opt('', !!perf.rec || perf.arm, this.rec, 'fix sv-rec'); play.setAttribute('aria-label', 'Play or stop'); rec.setAttribute('aria-label', 'Record');
    const back = () => { if (this.kitView || this.partView) { this.kitView = this.partView = false; this.render(); } else if (this.lane) this.go(null); else this.close(); };
    r.append(opt(this.lane || this.partView ? 'Back' : 'Close', null, back, 'fix sv-back'), play, rec); if (this.lane) r.append(...TRACKS.map((t) => { const b = opt(NAMES[t], this.lane === t && !this.kitView, () => this.go(t), 'sv-tab'); b.style.setProperty('--dot', t === 'chord' ? 'var(--text)' : `var(--n-${{ solo: 'hi', bass: 'low', drum: 'mid' }[t]})`); return b; })); else r.append(...this.parts(), opt('More', this.partView, () => { this.partView = !this.partView; this.render(); }, 'fix')); return r;
  }
  parts() { const { S } = this; return S.songs.map((_, i) => { const n = S.trk[i].name, b = this.opt(partName(S, i), S.slot === i, () => this.slot(i), 'sv-part' + (filled(S, i) ? ' full' : '') + (n ? ' named' : '')); b.setAttribute('aria-label', `Part ${i + 1}${n ? ` ${n}` : ''}`); return b; }); }
  slot(i) { const { S, perf } = this; if (S.slot !== i) { S.slot = i; this.fresh(); if (!S.whole && perf.song) { const l = this.list(); if (l.length) { perf.queue(l); this.toast(`${S.trk[i].name || `Part ${i + 1}`} is next`); } } } this.changed(); }
  view_() { return this.partView ? this.partMenu() : this.kitView ? this.kits() : this.lane === 'chord' ? this.chordRows() : this.lane === 'drum' ? this.drums() : this.lane ? this.notes(this.lane) : this.lanes(); }
  panel() { this.heads = []; const out = [this.top(), ...this.view_()]; if (this.lane && !this.kitView) out.push(this.bottom()); requestAnimationFrame(() => this.tick()); return out; }
  bottom() { const r = this.el('div', 'row sv-bottom'), w = this.opt('Write', null, () => this.write(), 'fix go sv-write'); w.setAttribute('aria-label', `Write ${NAMES[this.lane]}`); r.append(...this.parts(), this.opt('Undo', null, this.undo, 'fix'), w); return r; }
  /* The app's own idea for this track. Press again for another. */
  write() {
    const { S } = this, t = this.lane, L = this.beats, p = this.part, kicks = fullDrums(p, L).filter((h) => h.p === 0).map((h) => h.b); this.sel.clear();
    if (t === 'chord') return this.idea(); if (t === 'drum') return this.writeBeat(); const marks = this.draw().marks; if (t === 'bass' && !marks.length) return this.toast('The bass needs chords first');
    this.edit((q) => { if (t === 'solo') q.solo = writeSolo(marks, L, S, undefined, { hits: fullDrums(p, L).filter((h) => h.p < 2 && h.v > 0.5).map((h) => h.b) }); else q.bass = writeBass(marks, L, S, undefined, { kicks }); this.view = null; }); if (!this.perf.tr.run) this.play();
  }
  writeBeat() { const { S } = this, n = KITS[S.kit].beats.length, i = this.part.bt >= 0 && Math.random() < 0.5 ? this.part.bt : Math.floor(Math.random() * n); this.busy = 0.4 + Math.random() * 0.25; this.beat(i, false, 1 + Math.floor(Math.random() * 9999)); }
  /* Names, copying and the feel of the whole song. */
  partMenu() {
    const { S, el, opt, row, part } = this, me = S.slot, all = this.what.size === 4, has = [...this.what], title = part.name || `Part ${me + 1}`, box = el('div', 'part-menu');
    const name = (n) => { this.mark(); part.name = n; this.done(); }; const tracks = has.length ? (all ? 'everything' : has.map((t) => NAMES[t].toLowerCase()).join(', ')) : 'nothing';
    const put = (p, src, cards) => { for (const t of has) if (t === 'chord') { S.songs[p] = structuredClone(cards); } else if (t === 'drum') for (const k of ['drums', 'dl', 'sw', 'bt', 'fill', 'fw']) S.trk[p][k] = structuredClone(src[k]); else S.trk[p][t] = structuredClone(src[t]); if (!S.songs[p].length || has.includes('chord')) S.trk[p].len = src.len; };
    const copy = (i) => () => { if (!has.length) return this.toast('Choose what to copy'); this.mark(i); put(i, part, this.cards); this.done(); this.toast(`Copied to ${partName(S, i)}`); };
    box.append(row('Name', opt('None', !part.name, () => name('')), ...PARTS.map((n) => opt(n, part.name === n, () => name(n)))),
      row('Take', ...TRACKS.map((t) => opt(NAMES[t], this.what.has(t), () => { if (!this.what.delete(t)) this.what.add(t); this.render(); }))),
      row('Copy to', ...S.songs.flatMap((_, i) => (i === me ? [] : [opt(partName(S, i), null, copy(i), filled(S, i) ? 'sv-part full' : 'sv-part')])), opt('Clear', null, () => { if (!has.length) return; this.mark(); put(me, newPart(), []); this.done(); this.toast(`Cleared ${tracks}`); }, 'fix warn'), opt('Undo', null, this.undo, 'fix')),
      this.slider('Human', 0, 1, 0.05, () => S.human, (v) => { S.human = v; this.perf.refresh(); this.save(); }, (v) => (v ? Math.round(v * 100) + '%' : 'off'), true), row('Snap', ...QUANT.map(([q, n]) => opt(n, S.quant === q, () => { S.quant = q; this.done(); }))),
      el('p', '', `You are in ${title}. Take ${tracks}, then tap the part it goes to. Human loosens timing and touch, in the MIDI file too.`)); return [box];
  }
  lanes() {
    const { S, el, opt, press } = this, box = el('div', 'lanes');
    for (const t of TRACKS) {
      const l = el('div', 'lane' + (heardTrack(S.mix, t) ? '' : ' quiet')), h = el('div', 'lane-h'), name = opt(NAMES[t], null, () => this.go(t), 'lane-n'), c = el('canvas'), flag = (k, txt) => { const b = opt(txt, S.mix[t][k], () => { S.mix[t][k] = !S.mix[t][k]; this.done(); }, 'fix ms'); b.setAttribute('aria-label', `${k === 'm' ? 'Mute' : 'Solo'} ${NAMES[t]}`); return b; };
      h.append(name, flag('m', 'M'), flag('s', 'S')); const w = el('button', 'lane-c'); w.setAttribute('aria-label', `Edit ${NAMES[t]}`); w.append(c, this.head()); press(w, () => this.go(t)); l.append(h, w); box.append(l); this.paint(c, (g, W, H, col) => this.lanePic(t, g, W, H, col));
    }
    const o = el('div', 'row order'), chips = el('div', 'chips'); S.order.forEach((s, i) => { const b = opt(partName(S, s), this.pick === i, () => { this.pick = this.pick === i ? -1 : i; this.render(); }, 'fix chip' + (filled(S, s) ? '' : ' none')); b.dataset.i = i; chips.append(b); });
    const move = (d) => () => { const i = this.pick, j = i + d, a = S.order; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; this.pick = j; this.done(); };
    const add = opt(`+ ${partName(S, S.slot)}`, null, () => { if (S.order.length >= 64) return; const i = this.pick < 0 ? S.order.length : this.pick + 1; S.order.splice(i, 0, S.slot); if (this.pick >= 0) this.pick = i; this.orderChanged(); this.done(); }, 'fix go add'); add.setAttribute('aria-label', `Add part ${S.slot + 1} to the order`);
    o.append(opt('Part', !S.whole, () => this.mode(false), 'fix'), opt('Song', S.whole, () => this.mode(true), 'fix'), chips, ...(this.pick >= 0 && this.pick < S.order.length ? [opt('<', null, move(-1), 'fix'), opt('>', null, move(1), 'fix'), opt('Del', null, () => { S.order.splice(this.pick, 1); this.pick = -1; this.orderChanged(); this.done(); }, 'fix warn')] : []), add);
    const f = el('div', 'row foot'); f.append(opt(S.name, null, this.songs, 'title idea'), opt('Loop', S.loop, () => { S.loop = !S.loop; this.done(); }, 'fix'), opt('Click', S.metro, this.metro, 'fix'), opt('Undo', null, this.undo, 'fix'), ...this.exports()); return [box, o, f];
  }
  mode(whole) { const { S, perf } = this; if (whole && !S.order.length) S.order = S.songs.map((_, i) => i).filter((i) => filled(S, i)); if (whole && !S.order.length) return this.toast('Fill a part first'); S.whole = whole; this.orderChanged(); this.done(); }
  orderChanged() { const l = this.list(); if (this.perf.song && l.length) this.perf.queue(l); }
  head() { const h = this.el('i', 'ph'); this.heads.push(h); return h; }
  level(t) { const { S } = this, l = this.slider('Level', 0, 1, 0.01, () => S.mix[t].v, (v) => { S.mix[t].v = v; this.levels(); }, (v) => Math.round(v * 100) + '%', true); l.className = 'level'; return l; }
  /* ---- pictures ---- */
  paint(c, fn) {
    const go = () => { const w = c.clientWidth, h = c.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w || !c.isConnected) return; c.width = Math.round(w * d); c.height = Math.round(h * d); const g = c.getContext('2d'), s = getComputedStyle(document.documentElement), col = (n) => s.getPropertyValue('--' + n).trim(); g.setTransform(d, 0, 0, d, 0, 0); g.font = '15px Term, monospace'; g.textBaseline = 'middle'; fn(g, w, h, col); }; c.redraw = go; requestAnimationFrame(go);
  }
  lanePic(t, g, W, H, col) {
    const r = this.draw(), L = this.beats, x = (b) => (b / L) * W; g.globalAlpha = 0.25; g.fillStyle = col('dim'); for (let b = 0; b < L; b += 4) if (b) g.fillRect(Math.round(x(b)), 0, 1, H); g.globalAlpha = 1;
    if (t === 'chord') { for (const m of r.marks) { g.fillStyle = col('card'); g.fillRect(x(m.beat) + 1, 2, x(m.end) - x(m.beat) - 2, H - 4); g.fillStyle = col('text'); g.save(); g.beginPath(); g.rect(x(m.beat), 0, x(m.end) - x(m.beat) - 3, H); g.clip(); g.font = '20px Term, monospace'; g.fillText(pix(m.chord.name), x(m.beat) + 6, H / 2); g.restore(); } if (!r.marks.length) this.hint(g, H, col, 'Tap to choose chords, or press record and play'); return; }
    const ev = r.events.filter((e) => e.ch === CH[t]); if (!ev.length) return this.hint(g, H, col, { solo: 'Tap to draw a melody or have one written', bass: 'The bass is off', drum: 'Tap to pick a kit and a beat' }[t]);
    if (t === 'drum') { for (const e of ev) { const p = PADS.findIndex((q) => q[2] === e.note), y = H - 3 - (p + 1) * ((H - 6) / 8); g.fillStyle = col(p === 0 ? 'n-hi' : p < 3 ? 'n-mid' : 'n-low'); g.globalAlpha = 0.45 + 0.55 * Math.min(1, e.vel); g.fillRect(x(e.beat), y, Math.max(2, x(0.2)), Math.max(2, (H - 6) / 8 - 1)); } g.globalAlpha = 1; return; }
    const lo = Math.min(...ev.map((e) => e.note)) - 1, hi = Math.max(...ev.map((e) => e.note)) + 1, k = Math.min(6, (H - 6) / Math.max(4, hi - lo)); g.fillStyle = col(t === 'solo' ? 'n-hi' : 'n-low'); if (t === 'bass' && !this.part.bass) g.globalAlpha = 0.6; for (const e of ev) g.fillRect(x(e.beat), H - 3 - (H - 6) * ((e.note - lo) / Math.max(4, hi - lo)) - k / 2, Math.max(2, x(e.dur) - 1), Math.max(2.5, k)); g.globalAlpha = 1;
    if (t === 'bass' && !this.part.bass) { g.fillStyle = col('dim'); g.textAlign = 'right'; g.fillText('auto', W - 5, 9); g.textAlign = 'left'; }
  }
  hint(g, H, col, s) { g.fillStyle = col('dim'); g.fillText(s, 8, H / 2); }
  /* Playheads, moved by hand so nothing is laid out again while it plays. */
  tick() {
    const w = this.perf.where(), here = w && w.beat >= 0 && w.slot === this.S.slot; for (const h of this.heads) { if (!h.isConnected) continue; const win = h.win?.() || [0, this.beats], on = here && w.beat >= win[0] && w.beat < win[1]; h.style.opacity = on ? 1 : 0; if (on) h.style.transform = `translateX(${((w.beat - win[0]) / (win[1] - win[0])) * h.parentNode.clientWidth}px)`; }
    if (this.heads.length && this.S.whole && w?.secs) { const i = w.secs.findIndex((s) => w.all >= s.beat && w.all < s.end); if (i !== this.lit) { this.lit = i; const full = this.S.order.map((s, j) => (filled(this.S, s) ? j : -1)).filter((j) => j >= 0); document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('now', +c.dataset.i === full[i])); } }
  }
  /* ---- editors ---- */
  /* What the editor shows: beats across, rows up. */
  look(rows, most) { const L = this.beats; const v = this.view ||= { from: 0, span: Math.min(most, L), n: this.tall ? 18 : 11, low: null }; v.span = Math.max(1, Math.min(L, v.span)); v.from = Math.max(0, Math.min(L - v.span, v.from)); return v; }
  pager(v, close) {
    const { opt, el } = this, L = this.beats, fit = v.span >= L - 0.01, turn = (d) => () => { const n = v.from + d * v.span; v.from = Math.max(0, Math.min(L - v.span, n >= L - 0.01 ? 0 : n < -0.01 && v.from < 0.01 ? L : n)); this.render(); }, a = Math.floor(v.from / 4 + 0.01) + 1, z = Math.ceil((v.from + v.span) / 4 - 0.01), P = el('span', 'pg', a >= z ? `Bar ${a}` : `Bar ${a}-${z}`); v.say = () => { const a = Math.floor(v.from / 4 + 0.01) + 1, z = Math.ceil((v.from + v.span) / 4 - 0.01); P.textContent = a >= z ? `Bar ${a}` : `Bar ${a}-${z}`; };
    const Z = opt(fit ? 'Zoom' : 'Fit', null, () => { if (v.span >= L - 0.01) v.span = Math.min(close, L); else { v.span = L; v.from = 0; v.low = null; v.n = this.tall ? 18 : 11; } this.render(); }, 'fix'); const step = (t, d) => { const b = opt(t, null, turn(d), 'fix'); b.disabled = fit; b.setAttribute('aria-label', d < 0 ? 'Earlier' : 'Later'); return b; }; return [step('<', -1), P, step('>', 1), Z];
  }
  get tall() { return innerHeight > innerWidth; }
  /* One finger edits, two fingers zoom and move the view. The first touch waits a moment, so a pinch never leaves a note behind. */
  board(cls, v, draw, touch) {
    const { el } = this, w = el('div', 'board ' + cls), c = el('canvas'), h = this.head(), pts = new Map(); h.win = () => [v.from, v.from + v.span]; w.append(c, h); this.paint(c, draw); let wait = 0, on = false, base = null, first = null, W = 1, H = 1;
    const at = (e) => { const r = c.getBoundingClientRect(); W = r.width; H = r.height; return [Math.max(0, Math.min(W - 0.01, e.clientX - r.left)), Math.max(0, Math.min(H - 0.01, e.clientY - r.top))]; }, begin = () => { clearTimeout(wait); wait = 0; if (on || !first) return; on = true; touch.down(...first, W, H); c.redraw(); };
    const pair = () => { const [a, b] = [...pts.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, dx: Math.abs(a[0] - b[0]), dy: Math.abs(a[1] - b[1]) }; }, seen = () => { v.say?.(); c.redraw(); this.tick(); };
    const zoom = (k, x0, x) => { const L = this.beats, b = base.from + (x0 / W) * base.span; v.span = Math.max(Math.min(1, L), Math.min(L, base.span / k)); v.from = Math.max(0, Math.min(L - v.span, b - (x / W) * v.span)); };
    c.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    c.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); this.synth.unlock(); if (pts.size > 1) return; try { c.setPointerCapture(e.pointerId); } catch {} const p = at(e); pts.set(e.pointerId, p); if (pts.size === 1 && !base) { first = p; wait = setTimeout(begin, 60); } else if (pts.size === 2) { clearTimeout(wait); wait = 0; first = null; if (on) { on = false; touch.cancel?.(); } base = { ...v, p: pair(), i: touch.index?.() }; c.redraw(); } });
    c.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; const p = at(e); pts.set(e.pointerId, p); if (base) { if (pts.size < 2) return; const q = pair(), b = base.p; zoom(b.dx > 45 ? Math.max(20, q.dx) / b.dx : 1, b.x, q.x); if (touch.rows) { const n = b.dy > 60 ? Math.round(Math.max(5, Math.min(30, (base.n * b.dy) / Math.max(20, q.dy)))) : base.n; touch.rows(base.i + (1 - b.y / H) * base.n - (1 - q.y / H) * n, n); } return seen(); }
      if (!on) { if (!first || Math.hypot(p[0] - first[0], p[1] - first[1]) < 7) return; begin(); } if (touch.move(...p, W, H)) c.redraw();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(ev, (e) => { if (!pts.delete(e.pointerId)) return; if (base) { if (!pts.size) { base = null; this.render(); } return; } if (ev === 'pointercancel') { clearTimeout(wait); wait = 0; if (on) touch.cancel?.(); on = false; first = null; c.redraw(); return; } begin(); on = false; first = null; touch.up?.(); });
    c.addEventListener('wheel', (e) => { e.preventDefault(); const [x] = at(e); base = { ...v }; if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) zoom(1, e.deltaX, 0); else zoom(Math.exp(-e.deltaY / 300), x, x); base = null; seen(); }, { passive: false }); return w;
  }
  hear(ch, note, vel = 0.85) { if (!this.synth.audible) return; const now = performance.now(); this.synth.on(ch, note, vel, now); if (ch !== 9) this.synth.off(ch, note, now + 220); }
  notes(t) {
    const { S, el, opt, row, part } = this, bass = t === 'bass', own = !bass || !!part.bass, base = keyBase(S.key), r = this.draw(), L = this.beats, list = () => (bass ? part.bass : part.solo) || [], set = (l) => { if (bass) part.bass = l; else part.solo = l; }, v = this.look(0, this.tall ? 8 : 16), sel = this.sel, pc = (n) => ((n % 12) + 12) % 12;
    for (const e of sel) if (!list().includes(e)) sel.delete(e); const picked = () => [...sel].sort((a, b) => a.b - b.b), snap = (b) => Math.floor(b / this.step + 0.001) * this.step;
    // rows: the scale, plus any other note that is used
    const scale = SCALES[S.scale].iv.map((x) => pc(x + S.key)), pitches = () => (own ? list().map((e) => e.n + base) : r.events.filter((e) => e.ch === 1).map((e) => e.note)); let all = []; const rebuild = () => { const used = new Set(pitches()); all = []; for (let n = bass ? 16 : 36; n < (bass ? 76 : 106); n++) if (scale.includes(pc(n)) || used.has(n)) all.push(n); }; rebuild();
    if (v.low === null) { const u = pitches().sort((a, b) => a - b), mid = bass ? 33 : 64 + 12 * S.voicing.oct; if (u.length) { const a = all.indexOf(u[0]), z = all.indexOf(u[u.length - 1]); v.n = Math.max(v.n, Math.min(this.tall ? 24 : 16, z - a + 3)); v.low = all[Math.max(0, Math.round((a + z) / 2 - v.n / 2 + 0.5))]; } else v.low = all.find((n) => n >= mid - 4); }
    const index = () => Math.max(0, Math.min(all.length - v.n, all.findIndex((n) => n >= v.low))), rows = () => { const i = index(); return all.slice(i, i + v.n); }, room = (e) => { let z = L; for (const x of list()) if (x !== e && x.b > e.b + 0.01) z = Math.min(z, x.b); return z - e.b; };
    /* tools: for the notes you picked, or for the grid */
    const tools = row(''); tools.classList.add('tools'); const change = (fn) => () => { this.mark(); fn(picked()); this.done(); };
    if (sel.size && own) {
      const one = picked(), len = one[0].d; tools.classList.add('picked');
      const up = (k) => change((l) => { for (const e of l) { const i = all.indexOf(e.n + base) + k; if (all[i] !== undefined) e.n = all[i] - base; } this.hear(CH[t], l[0].n + base); }), loud = (k) => change((l) => { for (const e of l) e.v = +Math.max(0.2, Math.min(1.1, e.v + k)).toFixed(2); this.hear(CH[t], l[0].n + base, l[0].v); });
      tools.append(...LENGTHS.map(([d, n]) => opt(n, Math.abs(len - d) < d * 0.13, change((l) => { for (const e of l) e.d = Math.max(0.08, Math.min(d * 0.96, room(e) - 0.01)); }), 'len')), opt('Softer', null, loud(-0.12)), opt('Louder', null, loud(0.12)), opt('Up', null, up(1)), opt('Down', null, up(-1)), opt('Copy', null, () => this.copyNotes(list, set)), opt('Del', null, change((l) => { set(list().filter((e) => !l.includes(e))); sel.clear(); }), 'warn'), opt('Done', null, () => { sel.clear(); this.render(); }));
    } else {
      const g = STEPS.findIndex(([s]) => s === this.step); if (own) tools.append(opt('Draw', this.tool === 'draw', () => { this.tool = 'draw'; this.render(); }, 'fix'), opt('Select', this.tool === 'pick', () => { this.tool = 'pick'; this.render(); }, 'fix')); else tools.append(opt('Make it mine', null, () => this.edit((p) => { p.bass = bakeBass(this.cards, S, S.bpm); }), 'fix go'));
      tools.append(opt(`Grid ${STEPS[g][1]}`, null, () => { this.step = STEPS[(g + 1) % 4][0]; this.render(); }, 'fix'), opt('Click', S.metro, this.metro, 'fix'), ...this.pager(v, 4), opt('More', this.more, () => { this.more = !this.more; this.render(); }, 'fix'));
    }
    const out = [tools]; if (this.more && !sel.size) {
      const more = row(''); more.classList.add('tools'); if (bass) { const b = el('select'); b.setAttribute('aria-label', 'Bass line'); if (own) b.append(new Option('My own bass', '')); for (const [id, [n]] of Object.entries(BASS)) b.append(new Option(`Follows chords: ${n}`, id)); b.value = own ? '' : S.play.bassline; b.onchange = () => { if (!b.value) return; this.mark(); S.voicing.bass = true; S.play.bassline = b.value; part.bass = null; this.done(); }; more.append(b); }
      if (own) more.append(opt('Fit to chords', null, () => this.edit(() => set(fitNotes(list(), r.marks, S))), 'fix'), opt('Pick all', null, () => { list().forEach((e) => sel.add(e)); this.render(); }, 'fix'), opt('Clear', null, () => this.edit(() => set([])), 'fix warn')); more.append(this.level(t)); out.push(more);
    }
    const evs = () => (own ? list().map((e) => ({ e, b: e.b, d: e.d, note: e.n + base, v: e.v })) : r.events.filter((e) => e.ch === 1).map((e) => ({ b: e.beat, d: e.dur, note: e.note, v: 0.8 }))); let act = null; const grip = (W) => { if (sel.size !== 1) return null; const [e] = sel, x = ((e.b + e.d - v.from) / v.span) * W; return { e, x: Math.min(W - 26, x) }; };
    const draw = (g, W, H, col) => {
      const R = rows(), rh = (H - TOP) / R.length, x = (b) => ((b - v.from) / v.span) * W, y = (i) => H - (i + 1) * rh, to = v.from + v.span; g.fillStyle = col('well'); g.fillRect(0, 0, W, H);
      for (const m of r.marks) if (m.end > v.from && m.beat < to) { const tones = m.chord.tones.map((q) => pc(q + m.chord.root)), a = Math.max(0, x(m.beat)), z = Math.min(W, x(m.end)); R.forEach((n, i) => { const root = pc(n) === m.chord.root; if (!tones.includes(pc(n))) return; g.globalAlpha = root ? 0.95 : 0.55; g.fillStyle = col('opt'); g.fillRect(a, y(i) + 0.5, z - a, rh - 1); }); }
      g.fillStyle = col('dim'); const st = (this.step / v.span) * W < 7 ? 1 : this.step; for (let b = Math.floor(v.from / st) * st; b < to; b += st) { g.globalAlpha = Math.abs(b % 4) < 0.01 ? 0.7 : Math.abs(b % 1) < 0.01 ? 0.35 : 0.14; g.fillRect(Math.round(x(b)), 0, 1, H); } g.globalAlpha = 1;
      for (const m of r.marks) if (m.end > v.from && m.beat < to) { g.fillStyle = col('dim'); g.fillText(pix(m.chord.name), Math.max(0, x(m.beat)) + 4, 8); }
      for (const n of evs()) { const i = R.indexOf(n.note), a = x(n.b), w = Math.max(4, (n.d / v.span) * W - 1); if (n.b + n.d < v.from || n.b >= to) continue; if (i < 0) { g.fillStyle = col('n-hi'); g.fillRect(a, n.note > R[0] ? TOP : H - 3, w, 3); continue; } const on = sel.has(n.e); g.globalAlpha = on ? 1 : 0.5 + 0.5 * Math.min(1, n.v); g.fillStyle = on ? col('cream') : own ? col(bass ? 'n-low' : 'n-hi') : col('dim'); g.fillRect(a, y(i) + 1, w, rh - 2); g.globalAlpha = 1; if (rh > 13 && w > 24) { g.fillStyle = on ? '#2a1a08' : col('n-txt'); g.fillText(pix(KEY_NAMES[pc(n.note)]).split('/')[0], Math.max(0, a) + 4, y(i) + rh / 2 + 1); } }
      const k = grip(W); if (k) { const i = R.indexOf(k.e.n + base); if (i >= 0 && k.x > -10) { const h = Math.max(rh, 26), Y = Math.max(TOP, Math.min(H - h, y(i) + rh / 2 - h / 2)); g.fillStyle = col('amber'); g.fillRect(k.x + 1, Y, 24, h); g.fillStyle = '#2a1a08'; for (const q of [9, 13, 17]) g.fillRect(k.x + q - 1, Y + h * 0.25, 2, h * 0.5); } }
      if (act?.box) { const [a, b, c, d] = act.box; g.strokeStyle = col('cream'); g.lineWidth = 2; g.strokeRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)); }
    };
    const cell = (X, Y, W, H) => { const R = rows(); return [v.from + (X / W) * v.span, R[Math.min(R.length - 1, Math.max(0, R.length - 1 - Math.floor(((Y - TOP) / (H - TOP)) * R.length)))]]; };
    const find = (b, n) => list().filter((e) => e.n + base === n && b >= e.b - 0.02 && b < Math.max(e.b + e.d, e.b + Math.min(this.step, v.span / 24))).pop(), undo = () => { if (act?.keep) set(act.keep); if (act?.marked) this.unmark(); act = null; };
    const stamp = () => { if (!act.marked) { this.mark(); act.marked = true; } }, touch = {
      index, rows: (i, n) => { v.n = Math.min(all.length, n); v.low = all[Math.max(0, Math.min(all.length - v.n, Math.round(i)))]; }, cancel: () => { undo(); rebuild(); },
      down: (X, Y, W, H) => {
        const [b, n] = cell(X, Y, W, H); if (!own) return this.toast('Tap Make it mine to change it'); const keep = list().map((e) => ({ ...e })), k = grip(W), kr = k && rows().indexOf(k.e.n + base), rh = (H - TOP) / rows().length;
        if (k && kr >= 0 && X > k.x - 4 && X < k.x + 34 && Math.abs(Y - (H - (kr + 0.5) * rh)) < Math.max(rh / 2, 22)) { act = { kind: 'len', e: k.e, keep, off: k.x - X }; return; }
        const hit = find(b, n); if (hit) { act = { kind: 'move', e: hit, keep, off: b - hit.b, X, Y, was: sel.has(hit), at: performance.now() }; if (!act.was && this.tool === 'draw') { sel.clear(); sel.add(hit); } this.hear(CH[t], n); return; }
        if (this.tool === 'pick' || (sel.size > 1)) { act = { kind: 'box', keep, X, Y }; return; } if (b >= L) return;
        act = { kind: 'len', fresh: true, keep }; stamp(); const e = { b: snap(b), n: n - base, d: this.step * 0.94, v: 0.88 }; set(lay(list(), e)); act.e = e; sel.clear(); sel.add(e); this.hear(CH[t], n);
      },
      move: (X, Y, W, H) => {
        if (!act) return false; const [b, n] = cell(X, Y, W, H), e = act.e;
        if (act.kind === 'box') { act.box = [act.X, act.Y, X, Y]; return true; }
        if (act.kind === 'len') { const z = act.fresh ? snap(b) + this.step : Math.round((v.from + ((X + act.off) / W) * v.span) / this.step) * this.step, d = Math.max(Math.min(this.step, 0.25) * 0.94, Math.min(room(e) - 0.01, z - e.b - this.step * 0.06)); if (Math.abs(d - e.d) < 0.001) return false; stamp(); e.d = d; act.moved = true; return true; }
        if (!act.moved && Math.hypot(X - act.X, Y - act.Y) < 8) return false; stamp(); if (!act.group) { if (!sel.has(e)) { if (this.tool === 'draw') sel.clear(); sel.add(e); } act.group = picked().map((x) => ({ x, b: x.b, i: all.indexOf(x.n + base) })); act.i = all.indexOf(e.n + base); act.b = e.b; } act.moved = true;
        const lo = Math.min(...act.group.map((q) => q.b)), hi = Math.max(...act.group.map((q) => q.b)), db = Math.max(-lo, Math.min(L - Math.min(this.step, 0.25) - hi, Math.round((b - act.off - act.b) / this.step) * this.step)), di = all.indexOf(n) - act.i; if (db === act.db && di === act.di) return false; if (di !== act.di) this.hear(CH[t], n); act.db = db; act.di = di; for (const q of act.group) { q.x.b = q.b + db; q.x.n = all[Math.max(0, Math.min(all.length - 1, q.i + di))] - base; } return true;
      },
      up: () => {
        if (!act) return; const a = act; act = null; if (a.kind === 'box') { if (!a.box) sel.clear(); else { const [x0, y0, x1, y1] = a.box, W = this.bw, H = this.bh, p = cell(Math.min(x0, x1), Math.max(y0, y1), W, H), q = cell(Math.max(x0, x1), Math.min(y0, y1), W, H); sel.clear(); for (const e of list()) if (e.b < q[0] && e.b + e.d > p[0] && e.n + base >= p[1] && e.n + base <= q[1]) sel.add(e); } return this.render(); }
        if (a.kind === 'move' && !a.moved) { if (this.tool === 'pick') { if (a.was) sel.delete(a.e); else sel.add(a.e); } else if (a.was && a.at - (this.tapped || 0) < 450) { this.mark(); set(list().filter((x) => x !== a.e)); sel.clear(); this.done(); this.tapped = 0; return; } this.tapped = a.at; return this.render(); }
        if (a.kind === 'move') { const moved = a.group.map((q) => q.x); set(moved.reduce((l, e) => lay(l, e), list().filter((x) => !moved.includes(x)))); for (const e of moved) e.d = Math.max(0.05, Math.min(e.d, L - e.b)); }
        if (a.marked) this.done(); else this.render();
      },
    };
    const box = this.board('roll', v, (g, W, H, col) => { this.bw = W; this.bh = H; draw(g, W, H, col); }, touch); out.push(box); return out;
  }
  /* A copy right after what is picked, on the beat, and picked itself: tap again for more. */
  copyNotes(list, set) {
    const l = [...this.sel].sort((a, b) => a.b - b.b), L = this.beats, a = l[0].b, z = Math.max(...l.map((e) => e.b + e.d)), u = this.step, len = Math.max(u, Math.ceil((z - a) / u - 0.05) * u), by = len > 2 ? Math.ceil(len / 4 - 0.01) * 4 : len > 1 ? 2 : len > 0.5 ? 1 : len; if (a + by >= L - 0.01) return this.toast('No room after them'); this.mark(); const n = l.filter((e) => e.b + by < L - 0.01).map((e) => ({ ...e, b: e.b + by, d: Math.min(e.d, L - e.b - by) }));
    set(n.reduce((q, e) => lay(q, e), list())); this.sel.clear(); n.forEach((e) => this.sel.add(e)); if (this.view && a + by >= this.view.from + this.view.span) this.view.from = Math.min(L - this.view.span, Math.floor((a + by) / 4) * 4); this.done();
  }
  drums() {
    const { S, el, opt, row, part } = this, L = this.beats, v = this.look(0, this.tall ? 4 : 8), kit = KITS[S.kit], ROW = [0, 1, 2, 3, 4, 5, 6, 7], tools = row(''), more = row(''); tools.classList.add('tools'); more.classList.add('tools');
    tools.append(opt(kit.name, null, () => { this.kitView = true; this.render(); }, 'title idea kitname'), ...kit.beats.map((b, i) => opt(b.n, part.bt === i, () => this.beat(i), 'beat')), opt(this.pen > 0.9 ? 'Loud' : this.pen > 0.6 ? 'Soft' : 'Ghost', null, () => { this.pen = this.pen > 0.9 ? 0.72 : this.pen > 0.6 ? 0.4 : 0.95; this.render(); }, 'fix'), ...this.pager(v, 4), opt('More', this.more, () => { this.more = !this.more; this.render(); }, 'fix'));
    if (this.more) {
      const busy = this.slider('Busy', 0, 1, 0.05, () => this.busy, (x) => { this.busy = x; }, (x) => (x < 0.25 ? 'bare' : x < 0.45 ? 'thin' : x < 0.6 ? 'as is' : x < 0.8 ? 'full' : 'busy')), sw = this.slider('Swing', 0, 1, 0.02, () => part.sw, (x) => { part.sw = x; }, (x) => Math.round(x * 100) + '%'); busy.className = sw.className = 'level'; busy.querySelector('input').onchange = () => { if (part.bt >= 0) this.beat(part.bt, true, this.seed); };
      const f = el('select', 'fill'); f.setAttribute('aria-label', 'Drum fill'); f.append(new Option('Fill: auto', '-1:change'), new Option('No fill', '0:loop')); for (const [w, n] of [['loop', 'Every time round'], ['change', 'Before another part']]) { const g = el('optgroup'); g.label = n; FILL.forEach((x, i) => { if (i) g.append(new Option(x.n, `${i}:${w}`)); }); f.append(g); } f.value = part.fill < 0 ? '-1:change' : part.fill === 0 ? '0:loop' : `${part.fill}:${part.fw}`; f.onchange = () => { const [i, w] = f.value.split(':'); this.edit((p) => { p.fill = +i; p.fw = w; }); if (+i > 0) this.demoFill(+i); };
      more.append(f, busy, sw, opt('Click', S.metro, this.metro, 'fix'), ...(v.span < L ? [opt('Repeat', null, () => this.edit((p) => { bakeDrums(p, L); const a0 = Math.round(v.from), n = Math.max(1, Math.round(v.span)), src = p.drums.filter((h) => h.b >= a0 && h.b < a0 + n); p.drums = []; for (let a = a0 % n; a < L + n; a += n) for (const h of src) { const b = a - n + h.b - a0 + (a0 % n ? 0 : n); if (b >= 0 && b < L) p.drums.push({ ...h, b }); } p.bt = -1; }), 'fix')] : []), opt('Clear', null, () => this.edit((p) => { p.drums = []; p.dl = 0; p.bt = -1; }), 'fix warn'), this.level('drum'));
    }
    let act = null, marked = false; const hits = () => fullDrums(part, L), near = (b, s) => Math.abs(b - s) < 0.124, names = el('div', 'pad-names'); for (const p of [...ROW].reverse()) { const b = el('button', '', padName(S.kit, p)); this.tap(b, () => this.hear(9, padNote(p), 0.95)); names.append(b); }
    const draw = (g, W, H, col) => {
      const rh = H / 8, cw = W / (v.span * 4), x = (b) => ((b - v.from) / v.span) * W; g.fillStyle = col('well'); g.fillRect(0, 0, W, H); const gap = cw > 6 ? 1 : 0.4; for (let k = Math.floor(v.from * 4); k < (v.from + v.span) * 4; k++) for (let i = 0; i < 8; i++) { if (k / 4 >= L) continue; g.fillStyle = col(Math.floor(k / 4) % 2 ? 'opt' : 'card'); g.globalAlpha = 0.75; g.fillRect(x(k / 4) + gap, i * rh + 1, cw - 2 * gap, rh - 2); } g.globalAlpha = 1;
      const F = part.fill > 0 && part.drums.length ? FILL[part.fill] : null, z = F && F.len < L ? L - F.len : L, bar = (h, ghost) => { if (h.b < v.from - 0.2 || h.b >= v.from + v.span) return; const y = H - (h.p + 1) * rh, w = Math.max(3, cw - 4), q = Math.min(1, h.v), t = (rh - 4) * (0.3 + 0.7 * q); g.fillStyle = col(h.p === 0 ? 'n-hi' : h.p < 3 ? 'n-mid' : 'n-low'); g.globalAlpha = (0.5 + 0.5 * q) * (ghost ? 0.45 : 1); g.fillRect(x(h.b) + 2, y + rh - 2 - t, w, t); };
      for (const h of hits()) bar(h, h.b >= z - 0.01); if (F && z < L) { g.globalAlpha = 0.5; g.strokeStyle = col('amber'); g.lineWidth = 2; g.strokeRect(x(z) + 1, 1, x(L) - x(z) - 2, H - 2); for (const h of F.hits) bar({ ...h, b: z + h.b }); g.globalAlpha = 1; g.fillStyle = col('text'); g.fillText(`${F.n}${part.fw === 'change' ? ' >' : ''}`, Math.max(0, x(z)) + 6, 10); } g.globalAlpha = 1;
    };
    const put = (X, Y, W, H) => { const s = Math.floor((v.from + (X / W) * v.span) * 4), p = 7 - Math.floor((Y / H) * 8), b = s / 4; if (b >= L) return false; const id = s * 8 + p; if (act.last === id) return false; act.last = id; if (!marked) { this.mark(); marked = true; } bakeDrums(part, L); part.bt = -1; const on = part.drums.some((h) => h.p === p && near(h.b, b)); act.on ??= !on; if (act.on === on) return false; part.drums = part.drums.filter((h) => !(h.p === p && near(h.b, b))); if (act.on) { part.drums.push({ b, p, v: this.pen }); this.hear(9, padNote(p), this.pen); } this.perf.refresh(); return true; };
    const g = el('div', 'drum-grid'); g.append(names, this.board('steps', v, draw, { down: (...a) => { act = { keep: structuredClone([part.drums, part.dl, part.bt]) }; put(...a); }, move: (...a) => !!act && put(...a), up: () => { if (!act) return; act = null; marked = false; this.done(); }, cancel: () => { if (act) [part.drums, part.dl, part.bt] = act.keep; if (marked) this.unmark(); act = null; marked = false; this.perf.refresh(); } })); return [tools, ...(this.more ? [more] : []), g];
  }
  demoFill(i) { if (this.perf.tr.run || !this.synth.audible) return; const t = performance.now() + 30, k = 60000 / this.S.bpm; for (const h of FILL[i].hits) this.synth.on(9, padNote(h.p), h.v, t + h.b * k); this.synth.on(9, padNote(0), 0.95, t + FILL[i].len * k); }
  beat(i, quiet, vary = 0) { const { S } = this; this.mark(); const p = this.part, L = this.beats; p.drums = makeBeat(S.kit, i, L, { busy: this.busy, seed: S.slot + 1, fill: false, vary }); this.seed = vary; p.dl = L; p.sw = KITS[S.kit].beats[i].sw; p.bt = i; this.done(); if (!quiet && !this.perf.tr.run) this.play(); }
  setKit(id) { const { S } = this; S.kit = id; this.synth.drums.setKit(id); this.kitChanged(); for (const [i, p] of S.trk.entries()) if (p.bt >= 0) { const L = partBeats(S.songs[i], p); p.drums = makeBeat(id, p.bt, L, { busy: this.busy, seed: i + 1, fill: false }); p.dl = L; p.sw = KITS[id].beats[p.bt].sw; } }
  /* a bar of the kit, on the phone only */
  demo() { if (this.perf.tr.run || !this.synth.audible) return; this.synth.unlock(); const t = performance.now() + 30, k = 60000 / Math.min(130, Math.max(80, this.S.bpm)), b = KITS[this.S.kit].beats[0]; for (const h of makeBeat(this.S.kit, 0, 4)) this.synth.on(9, padNote(h.p), h.v, t + drumSwung(h.b, b.sw) * k); }
  kits() {
    const { S, el, opt, press, row } = this, g = el('div', 'kit-list'), all = S.drum.tone, base = kitDefaults(S.kit), v = () => all[S.kit] || base, send = () => { this.synth.drums.setTone(); this.save(); }, paint = [];
    for (const [id, k] of Object.entries(KITS)) { const b = opt(k.name, S.kit === id, () => { this.synth.drums.tell({ k: 'all' }); this.setKit(id); this.done(); this.demo(); }); b.append(el('small', '', k.about)); g.append(b); }
    const reset = opt('Reset', null, () => { delete all[S.kit]; send(); this.render(); this.demo(); }, 'fix'), head = row('', el('b', 'tone-name', KITS[S.kit].name), opt('Hear it', null, () => this.demo(), 'fix go'), reset), t = el('div', 'tone kit-tone'); reset.disabled = !all[S.kit]; head.classList.add('tone-head');
    DRUM_KNOBS.forEach((n, i) => { const [k, p] = knob(n, '', { get: () => v()[i], set: (x) => { (all[S.kit] ||= [...base])[i] = x; reset.disabled = false; send(); }, base: () => base[i], done: (m) => { if (m) this.demo(); } }); paint.push(p); p(); t.append(k); }); const w = el('div', 'kit-view'), side = el('div', 'kit-side'); side.append(head, t); w.append(g, side); return [w];
  }
}
/* The drum pads that take the place of the chord keys. */
export function padBoard(box, x) {
  const order = [3, 4, 7, 6, 0, 1, 2, 5], head = x.el('div', 'dp-head'), name = x.el('b'), ids = Object.keys(KITS), step = (d) => () => { x.kit(ids[(ids.indexOf(x.S.kit) + d + ids.length) % ids.length]); }; const L = x.el('button', 'cap sm', '<'), R = x.el('button', 'cap sm', '>'); L.setAttribute('aria-label', 'Previous kit'); R.setAttribute('aria-label', 'Next kit'); x.tap(L, step(-1)); x.tap(R, step(1)); head.append(L, name, R); box.append(head);
  const pads = order.map((p) => { const b = x.el('button', 'cap dp'); b.dataset.p = p; b.append(x.el('b')); box.append(b); b.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = b.getBoundingClientRect(), v = x.S.touch && e.pointerType !== undefined && e.clientY ? 0.55 + 0.5 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) : 0.95; b.classList.add('down'); x.hit(p, v); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('down')); return b; });
  box.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); const paint = () => { name.textContent = KITS[x.S.kit].name; pads.forEach((b) => { b.firstChild.textContent = padName(x.S.kit, +b.dataset.p); }); }; paint(); return { paint, flash: (p) => { const b = pads[order.indexOf(p)]; b.classList.add('lit'); setTimeout(() => b.classList.remove('lit'), 90); } };
}
