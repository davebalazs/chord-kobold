// Live chords, transport, song playback and recording. Sends every note to the phone synth and the Mac.
import { buildChord, voice } from './theory.js';
import { stepLen, stepNotes, stepped, strokes, attack, swung, lined, bassNote, bassSwung } from './patterns.js';
import { renderSong, renderList, keyBase, stamp, lay, bakeDrums, TRACK, heardTrack } from './song.js';
import { padNote } from './kits.js';
/* The bass that follows the chords, written out as notes of your own. */
export const bakeBass = (cards, S, bpm) => renderSong(cards, S, bpm).events.filter((e) => e.ch === 1).map((e) => ({ b: +e.beat.toFixed(4), n: e.note - keyBase(S.key), d: +e.dur.toFixed(3), v: +e.vel.toFixed(2) }));

export class Performer {
  constructor(S, synth, link, on) {
    Object.assign(this, { S, synth, link, on });
    this.live = null; this.prev = null; this.count = 0; this.ends = new Map();
    this.tr = { run: false, ext: false, t0: 0, b0: 0, bpm: S.bpm }; this.rec = null; this.song = null; this.arm = false; this.over = null; this.fresh = new Map(); this.pending = []; this.free = null;
    setInterval(() => this.tickLoop(), 20);
  }
  /* ---- notes ---- */
  loud(ch) { return ch === 9 ? 1 : 0.45 + this.S.velocity / 200; }
  chan(ch) { return ch === 9 ? 9 : this.S.split ? ch : 0; } // chords 1, bass 2, melody 3, drums always 10
  noteOn(ch, note, vel, ms) {
    const key = ch * 128 + note, i = this.pending.findIndex((p) => p.ch === ch && p.note === note);
    if (i >= 0) { const [p] = this.pending.splice(i, 1); this.noteOff(ch, note, Math.min(p.end, ms - 1)); }
    ms = Math.max(ms, (this.ends.get(key) || 0) + 1);
    const v = Math.max(1, Math.min(127, Math.round(vel * (ch === 9 ? 110 : this.S.velocity))));
    this.synth.on(ch, note, vel * this.loud(ch), ms); this.link.midi(ms, 0x90 | this.chan(ch), note, v);
    this.on.note(ch, note, ms, this.root, v); return ms;
  }
  noteOff(ch, note, ms) { this.ends.set(ch * 128 + note, ms); this.synth.off(ch, note, ms); this.link.midi(ms, 0x80 | this.chan(ch), note, 0); this.on.noteEnd(ch, note, ms); }
  /* Note-offs are held back until nearly due, so stopping can cut long notes short. */
  timed(ch, note, vel, ms, durMs, live) { const t = this.noteOn(ch, note, vel, ms); this.pending.push({ ch, note, on: t, end: Math.max(t + 15, ms + durMs), live }); }
  flush(now, all) {
    const due = this.pending.filter((p) => all || p.end < now + 140); if (!due.length) return;
    this.pending = this.pending.filter((p) => !due.includes(p));
    for (const p of due) this.noteOff(p.ch, p.note, all ? Math.max(now, p.on + 15) : p.end);
  }
  cc(n, v) { this.link.midi(0, 0xb0, n, v); if (this.S.split) for (const s of [0xb1, 0xb2]) this.link.midi(0, s, n, v); }
  /* one melody note at a time, tied from one to the next; ch 1 plays the bass instead */
  melody(note, vel = 0.9, ch = 2, now = performance.now()) {
    if (this.solo && this.solo.note === note && this.solo.ch === ch) return; const was = this.solo; if (note !== null && this.arm) this.cut(ch, now);
    this.solo = note === null ? null : { note, ch, vel, on: this.noteOn(ch, note, vel, now) }; if (was) { const end = Math.max(now, was.on + 15); this.noteOff(was.ch, was.note, end); this.keepNote(was.ch, was, was.on, end); }
  }
  /* You take over from the loop: what it has sounding there stops. */
  cut(ch, now) { for (const p of this.pending) if (p.ch === ch) p.end = Math.min(p.end, Math.max(now, p.on + 15)); this.flush(now); }

  /* ---- in time ----
     Arps, rhythms and strums keep to one clock: Logic's or the loop's when that runs, otherwise your first chord starts one, which goes on until you have been silent for two bars. */
  get inTime() { return !!this.S.play.time && this.S.play.mode !== 'play'; }
  clockAt(now) { if (this.tr.run) return { b: this.beatAt(now), t: (x) => this.timeAt(x) }; const ms = 60000 / this.tr.bpm; if (!this.free || (!this.live && now - this.free.last > 8 * ms)) this.free = { t0: now, last: now, tick: 0 }; const f = this.free; f.last = now; return { b: (now - f.t0) / ms, t: (x) => f.t0 + x * ms }; }
  /* The next place a chord may start. A hair late starts at once; a bit later than that it goes on the next sixteenth, instead of waiting for a whole beat or bar. */
  startAt(now) { const c = this.clockAt(now), g = this.S.play.start || 0.25, hair = (40 * this.tr.bpm) / 60000, due = Math.ceil(c.b / g - 0.3) * g, b = Math.max(this.tr.run ? -1e9 : 0, due < c.b - hair ? Math.ceil((c.b - hair) * 4) / 4 : due); return { b, t: Math.max(now, c.t(b)), c }; }
  /* What rings goes on until then. */
  handOver(t) { for (const h of this.live.held) this.noteOff(h.ch, h.note, Math.max(t, h.on + 15)); this.live.held = []; for (const p of this.pending) if (p.live) p.end = Math.min(p.end, Math.max(t, p.on + 15)); }

  /* ---- live playing ---- */
  chordFor(deg, mods) { return buildChord(this.S.key, this.S.scale, deg, mods, this.S.rich); }
  press(deg, mods) {
    const now = performance.now(); this.on.press?.(); this.endChord();
    const st = this.inTime ? this.startAt(now) : null; if (this.live) { if (st) this.handOver(st.t); else this.stopNotes(now); } if (this.arm) { const w = this.where(this.meant(now)); if (w?.slot !== undefined && w.abs > -0.5) { this.over = { ...w, deg, mods }; this.cut(0, now); if (!this.S.trk[w.slot].bass) this.cut(1, now); } }
    const chord = this.chordFor(deg, mods), v = voice(chord, this.prev, this.S.voicing); this.prev = v.notes;
    this.live = { deg, chord, v, held: [], k: 0, mods, at: now }; this.capture(deg, mods, now);
    this.root = chord.root; this.on.chord(chord, v);
    if (st) this.live.wait = st.t;
    if (this.stepped) {
      const len = stepLen(this.S.play);
      if (st) { if (!this.tr.run) this.live.t0 = this.free.t0; this.live.g0 = Math.ceil(st.b / len - 0.01); }
      else if (this.tr.run) this.live.g0 = Math.ceil(this.beatAt(now) / len - 0.35);
      else { this.live.t0 = now; this.live.g0 = 0; }
      this.liveSteps(now);
    } else if (st) this.waited(now); else this.strike(now);
    if (this.lined) { const L = this.live; L.bk = 0; if (this.tr.run) L.bg = Math.ceil(this.beatAt(now) * 4 - 0.35); else if (st) { L.t0 = this.free.t0; L.bg = Math.ceil(st.b * 4 - 0.01); } else { L.t0 = now; L.bg = 0; } this.liveBass(now); }
  }
  waited(now) { const L = this.live; if (L?.wait === undefined || L.struck || this.stepped || L.wait > now + 60) return; L.struck = true; this.strike(L.wait); }
  get lined() { return lined(this.S.play) && this.S.voicing.bass; }
  top(v) { return this.lined ? { ...v, bass: null } : v; }              // the bass line plays the bass on its own
  liveBass(now, until = now + 70) {
    const L = this.live, p = this.S.play, msBeat = 60000 / this.tr.bpm; if (L.bk === undefined || L.v.bass === null) return;
    for (;;) {
      const g = L.bg + L.bk, beat = bassSwung(g / 4, p), t = this.tr.run ? this.timeAt(beat) : L.t0 + beat * msBeat; if (t > until) return;
      const n = t > now - 60 && bassNote(L.v, p.bassline, L.bk, g, 16, null); if (n) { this.root = L.chord.root; for (const q of this.pending) if (q.live && q.ch === 1) q.end = Math.min(q.end, Math.max(q.on + 15, t - 3)); this.timed(1, n.note, n.vel, Math.max(now, t), n.dur * msBeat, true); }
      L.bk++;
    }
  }
  strike(now) { for (const n of attack(this.top(this.live.v), this.S.play, this.count++, 60000 / this.tr.bpm)) this.live.held.push({ ch: n.ch, note: n.note, on: this.noteOn(n.ch, n.note, n.vel, now + n.ms) }); }
  get stepped() { return stepped(this.S.play); }
  recolor(mods) {                                      // joystick or D-pad moved while a chord rings
    const L = this.live; if (!L || L.mods.join() === mods.join()) return;
    const now = performance.now(), chord = this.chordFor(L.deg, mods), old = L.v, v = voice(chord, old.notes, this.S.voicing);
    Object.assign(L, { chord, v, mods }); this.prev = v.notes; this.capture(L.deg, mods, now); if (this.over) this.over.mods = mods; this.root = chord.root; this.on.chord(chord, v);
    if (this.stepped || (L.wait !== undefined && !L.struck)) return;
    const keep = [];                                   // common tones keep ringing
    for (const h of L.held) { const still = h.ch === 1 ? v.bass === h.note : v.notes.includes(h.note); if (still) keep.push(h); else this.noteOff(h.ch, h.note, Math.max(now, h.on + 15)); }
    for (const n of attack(this.top(v), { ...this.S.play, mode: 'play' })) if (!keep.some((h) => h.ch === n.ch && h.note === n.note)) keep.push({ ch: n.ch, note: n.note, on: this.noteOn(n.ch, n.note, n.vel * 0.9, now) });
    L.held = keep;
  }
  stopNotes(now) { for (const h of this.live.held) this.noteOff(h.ch, h.note, Math.max(now, h.on + 15)); this.live.held = []; for (const p of this.pending) if (p.live) p.end = Math.min(p.end, Math.max(now, p.on + 15)); this.flush(now); }
  release() {
    if (!this.live) return; this.endChord(); const L = this.live, now = performance.now(); if (this.free) this.free.last = now;
    if (L.wait > now) { const long = Math.max(140, now - (L.at || now)); if (this.stepped) this.liveSteps(now, L.wait + 5); else { L.struck = true; this.strike(L.wait); } if (this.lined && !L.bk) this.liveBass(now, L.wait + 5); this.handOver(L.wait + long); }   // let go before its beat: it still sounds, for as long as it was held
    else this.stopNotes(now); this.live = null; this.on.chord(null); }
  liveSteps(now, until = now + 70) {
    this.root = this.live.chord.root;
    const L = this.live, p = this.S.play, len = stepLen(p), msBeat = 60000 / this.tr.bpm;
    for (;;) {
      const g = L.g0 + L.k, beat = swung(g * len, p), t = this.tr.run ? this.timeAt(beat) : L.t0 + beat * msBeat;
      if (t > until) return;
      if (t > now - 60) for (const n of stepNotes(this.top(L.v), p, L.k, g, msBeat)) {
        if (n.dur === 'chord') { for (const h of L.held.filter((h) => h.ch === 1)) this.noteOff(1, h.note, Math.max(t, h.on + 15)); L.held = L.held.filter((h) => h.ch !== 1); L.held.push({ ch: 1, note: n.note, on: this.noteOn(1, n.note, n.vel, Math.max(now, t, L.wait || 0)) }); }
        else if (this.inTime && (this.ends.get(n.ch * 128 + n.note) || 0) > Math.max(now, t) + n.off * msBeat + 8) continue;   // the last chord is still sounding that very note, and its end is already on its way: tied, not late
        else this.timed(n.ch, n.note, n.vel, Math.max(now, t) + n.off * msBeat, n.dur * msBeat, strokes(p));
      }
      L.k++;
    }
  }

  /* ---- transport ---- */
  beatAt(ms) { return this.tr.b0 + ((ms - this.tr.t0) * this.tr.bpm) / 60000; }
  timeAt(beat) { return this.tr.t0 + ((beat - this.tr.b0) * 60000) / this.tr.bpm; }
  setBpm(b) { if (this.tr.ext) return; if (this.free && !this.tr.run) { const n = performance.now(), f = this.free, was = f.t0; f.t0 = n - ((n - was) * this.tr.bpm) / b; if (this.live && this.live.t0 === was) this.live.t0 = f.t0; } if (this.tr.run) { const n = performance.now(), at = this.beatAt(n); this.tr.t0 = n; this.tr.b0 = at; } this.tr.bpm = b; }
  /* what: slot numbers to play in order, or { cards } to try a progression that is not kept yet */
  play(what, from = 0, when = performance.now() + 60) {
    this.stop(true); const s = this.make(what); if (!s) return; s.done = from; s.base = Math.floor(from / s.r.beats) * s.r.beats;
    Object.assign(this.tr, { run: true, t0: when, b0: from }); this.song = s; this.on.transport();
  }
  make(what) { const s = { what, mark: '', base: 0, done: 0, prev: null, next: null, pass: 0 }; s.r = this.draw(s); return s.r.beats > 0 ? s : null; }
  draw(s) { return Array.isArray(s.what) ? renderList(s.what, this.S, this.tr.bpm, !!s.next) : renderSong(s.what.cards, this.S, this.tr.bpm); }
  refresh() {
    const s = this.song; if (!s) return; const r = this.draw(s); if (!r.beats) return this.stop(); const L = s.r.beats; s.r = r;
    if (r.beats !== L) { const b = this.beatAt(performance.now()); if (b >= s.base + r.beats) { s.base += Math.floor((b - s.base) / r.beats) * r.beats; s.prev = null; } }
  }
  /* Another part, or the whole song: takes over when this one has come round. */
  queue(list) { const s = this.song; if (!s) return; s.next = list.join() === String(s.what) ? null : list; this.refresh(); }
  /* Where the ear is: slot, beat in the part, and beat in everything that loops. */
  where(ms = performance.now()) {
    const s = this.song; if (!s || !this.tr.run) return null; const at = this.beatAt(ms); let { r, base } = s; if (at < base && s.prev) ({ r, base } = s.prev); const L = r.beats, b = at < 0 ? at : (((at - base) % L) + L) % L; if (at < 0) return { beat: b, all: b, beats: L, abs: at, slot: r.secs?.[0]?.slot, len: r.secs?.[0]?.end ?? L };
    const c = r.secs?.find((x) => b >= x.beat && b < x.end); return { slot: c?.slot, beat: b - (c?.beat || 0), len: c ? c.end - c.beat : L, all: b, beats: L, abs: at, secs: r.secs };
  }
  record(list) {
    if (this.song && Array.isArray(this.song.what)) { this.arm = !this.arm; this.endChord(); if (this.arm) this.song.pass++; this.on.transport(); return; }
    this.stop(true); this.release(); const beatMs = 60000 / this.tr.bpm, t0 = performance.now() + 120 + 4 * beatMs; if (list.length) this.play(list, 0, t0);
    if (this.song) { this.arm = true; this.song.tick = -4; this.song.pass = 1; } else { Object.assign(this.tr, { run: true, t0, b0: 0 }); this.rec = { ev: [], hits: [], notes: { 1: [], 2: [] }, tick: -4 }; } this.on.transport();
  }
  /* The moment you meant: what you hear is a little late, and so are your fingers. */
  meant(ms) { return ms - (this.synth.audible && this.synth.ctx ? Math.min(0.12, this.synth.ctx.outputLatency || 0) * 1000 : 0); }
  q(b) { const g = this.S.quant; return g ? Math.round(b / g) * g : Math.max(0, b); }
  /* A drum pad. It sounds at once, goes to Logic on channel 10 like any other note, and into the loop when recording. */
  hit(pad, vel = 0.9) {
    const now = performance.now(), note = padNote(pad); this.on.press?.(); this.noteOn(9, note, vel, now); this.pending.push({ ch: 9, note, on: now, end: now + 90 }); const t = this.meant(now), v = +Math.min(1.1, vel).toFixed(2);
    if (this.rec) { const b = this.beatAt(t); if (b > -0.3) this.rec.hits.push({ b: this.q(Math.max(0, b)), p: pad, v }); return; }
    if (!this.arm) return; const w = this.where(t); if (w?.slot === undefined || w.abs < -0.3) return; const raw = this.q(Math.max(0, w.beat)), b = raw >= w.len - 0.001 ? 0 : raw, h = { b, p: pad, v };
    this.on.take(w.slot, this.song.pass, (part) => { bakeDrums(part, w.len); part.bt = -1; part.drums = part.drums.filter((x) => x.p !== pad || Math.abs(x.b - b) > 0.02); part.drums.push(h); }); this.newly(h, w.abs + (raw - w.beat));
  }
  /* What was just played is not played back at once, only from the next time round. */
  newly(e, abs) { if (this.fresh.size > 400) this.fresh.clear(); this.fresh.set(e, abs); this.refresh(); }
  keepNote(ch, n, on, end) {
    const v = +n.vel.toFixed(2), base = keyBase(this.S.key), z0 = this.meant(end), a0 = this.meant(on), g = this.S.quant || 0; const span = (a, z, len) => { let s = this.q(a), e = g ? Math.round(z / g) * g : z; if (s >= len - 0.001) { s = 0; e = g || z - a; } if (e <= s) e = s + (g || 0.1); return { b: s, d: +(Math.min(e, len) - s - 0.02).toFixed(3), n: n.note - base, v }; };
    if (this.rec) { const a = this.beatAt(a0), z = this.beatAt(z0); if (z > 0) this.rec.notes[ch].push(span(Math.max(0, a), z, 1e6)); return; }
    const w = this.where(a0); if (!this.arm || w?.slot === undefined || w.abs < -0.3) return; const len = this.beatAt(z0) - w.abs, e = span(Math.max(0, w.beat), Math.max(0, w.beat) + len, w.len);
    this.on.take(w.slot, this.song.pass, (part) => { if (ch === 2) part.solo = lay(part.solo, e); else { part.bass ||= bakeBass(this.S.songs[w.slot], this.S, this.tr.bpm); part.bass = lay(part.bass, e); } }); this.newly(e, w.abs + (e.b - w.beat));
  }
  endChord() {                                         // a chord played into the loop takes the place of what was there
    const c = this.over; this.over = null; if (!c || !this.song) return; const len = this.beatAt(this.meant(performance.now())) - c.abs, a = Math.min(c.len - 1, Math.max(0, Math.round(c.beat * 2) / 2)), b = Math.min(c.len, Math.max(a + 1, Math.round((c.beat + len) * 2) / 2)); if (a < 0) return;
    this.on.take(c.slot, this.song.pass, () => { const card = { d: c.deg, m: [...c.mods], r: this.S.rich, b: 1, lock: false }, l = this.S.songs[c.slot]; this.S.songs[c.slot] = stamp(l.length ? l : [{ ...card, b: c.len }], a, b, card); }); this.refresh();
  }
  capture(deg, mods, now) { if (!this.rec) return; const b = Math.round(this.beatAt(now) * 2) / 2; if (b < -0.5) return; const at = Math.max(0, b), ev = this.rec.ev; if (ev.length && ev[ev.length - 1].at >= at) ev.pop(); ev.push({ at, d: deg, m: [...mods] }); }
  stop(quiet) {
    let got = null; this.endChord(); if (this.solo && (this.rec || this.arm)) { this.keepNote(this.solo.ch, this.solo, this.solo.on, performance.now()); this.solo.on = performance.now(); }
    if (this.rec && (this.rec.ev.length || this.rec.hits.length || this.rec.notes[1].length || this.rec.notes[2].length)) {              // played chords become cards, rounded up to whole bars
      const { ev, hits, notes } = this.rec, last = Math.max(0, ...ev.map((e) => e.at), ...[...hits, ...notes[1], ...notes[2]].map((e) => e.b - 0.45)), end = Math.max(Math.ceil((last + 0.5) / 4) * 4, Math.ceil((this.beatAt(performance.now()) - 0.75) / 4) * 4);
      if (ev.length) ev[0].at = 0; got = { beats: end, hits: hits.filter((h) => h.b < end), solo: notes[2].reduce(lay, []), bass: notes[1].reduce(lay, []) }; got.cards = ev.map((e, i) => ({ d: e.d, m: e.m, r: this.S.rich, b: (i + 1 < ev.length ? ev[i + 1].at : end) - e.at, lock: false }));
    }
    if (this.song) this.flush(performance.now(), true);
    const was = this.tr.run; this.rec = null; this.song = null; this.arm = false; this.fresh.clear(); this.tr.run = false; this.tr.ext = false;
    if (was) this.tr.bpm = this.S.bpm;
    this.free = null; if (this.live && this.stepped) { this.free = this.inTime ? { t0: performance.now(), last: performance.now(), tick: 0 } : null; this.live.t0 = this.free?.t0 ?? performance.now(); this.live.g0 = 0; this.live.k = 0; }
    if (this.live && this.lined) { this.live.t0 = performance.now(); this.live.bg = 0; this.live.bk = 0; }
    if (got) this.on.recorded(got);
    if (!quiet || was) this.on.transport();
  }
  clock(kind, ms, beat, bpm) {                         // Logic's MIDI clock, relayed by the Mac
    if (kind === 'stop') { if (this.tr.ext) this.stop(); return; }
    if (bpm) { this.extBpm = Math.round(bpm * 10) / 10; }
    if (!this.S.follow) return;
    if (kind === 'start' && !this.rec) {
      if (bpm) this.S.bpm = this.extBpm;
      const list = this.on.list(); this.stop(true); this.tr.bpm = this.S.bpm;
      Object.assign(this.tr, { run: true, ext: true, t0: ms, b0: beat });
      if (this.S.songFollow && list.length) { this.song = this.make(list); if (this.song) { this.song.done = beat; this.song.base = Math.floor(beat / this.song.r.beats) * this.song.r.beats; } }
      this.on.transport();
    } else if (this.tr.ext) {
      const changed = bpm && Math.abs(this.tr.bpm - this.extBpm) > 0.15;
      if (changed) { this.tr.bpm = this.S.bpm = this.extBpm; this.refresh(); this.on.transport(); }
      const err = ms - this.timeAt(beat); if (Math.abs(err) > 200) { this.tr.t0 = ms; this.tr.b0 = beat; } else this.tr.t0 += err * 0.3;
    } else if (bpm && !this.tr.run && Math.abs(this.S.bpm - this.extBpm) > 0.15) { this.S.bpm = this.tr.bpm = this.extBpm; this.on.transport(); }
  }
  tickLoop() {
    const now = performance.now();
    this.flush(now); if (this.live && this.stepped) this.liveSteps(now); if (this.live && this.lined) this.liveBass(now); if (this.live) this.waited(now);
    if (!this.tr.run) { const f = this.free; if (f && this.inTime && this.S.metro && (this.live || now - f.last < 480000 / this.tr.bpm)) { const ms = 60000 / this.tr.bpm; f.tick = Math.max(f.tick, Math.ceil((now - f.t0) / ms - 0.2)); while (f.t0 + f.tick * ms < now + 80) { this.synth.tick(f.t0 + f.tick * ms, f.tick % 4 === 0); f.tick++; } } return; }
    if (this.rec) while (this.timeAt(this.rec.tick) < now + 80) { this.synth.tick(this.timeAt(this.rec.tick), this.rec.tick % 4 === 0); this.on.beat(this.rec.tick); this.rec.tick++; }
    const s = this.song; if (!s) return;
    if (this.arm || this.S.metro) { s.tick ??= Math.ceil(this.beatAt(now) - 0.2); while (this.timeAt(s.tick) < now + 80) { const b = s.tick - (s.tick >= s.base ? s.base : s.prev?.base || 0); if (s.tick < 0 || this.S.metro) this.synth.tick(this.timeAt(s.tick), Math.abs((b % s.r.beats) % 4) < 0.01); if (this.arm && s.tick <= 0) this.on.beat(s.tick); s.tick++; } } else s.tick = undefined;
    const to = this.beatAt(now + 110);
    while (to > s.done) {
      const end = s.base + s.r.beats, upto = Math.min(to, end);
      for (const e of s.r.events) { const b = s.base + e.beat; if (b >= s.done && b < upto && this.wanted(e, b)) { const t = Math.max(now, this.timeAt(b)); if (e.ch !== 9) this.root = e.root; this.timed(e.ch, e.note, e.vel, t, (e.dur * 60000) / this.tr.bpm); } }
      s.done = Math.max(s.done, upto); if (to < end) break;
      if (!this.S.loop && !s.next) { if (this.beatAt(now) >= end) this.stop(); break; }
      s.prev = { r: s.r, base: s.base }; s.base = end; if (this.arm) s.pass++; if (s.next) { s.what = s.next; s.next = null; s.r = this.draw(s); if (!s.r.beats) return this.stop(); this.on.transport(); }
    }
    if (this.song !== s) return; const w = this.where(now); if (!w || w.abs < 0) return; const r = w.abs < s.base && s.prev ? s.prev.r : s.r, m = r.marks.findIndex((k) => w.all >= k.beat && w.all < k.end);
    if (m >= 0) { const id = `${Math.floor((w.abs - w.all) * 4)}:${m}`; if (id !== s.mark) { s.mark = id; this.on.mark(r.marks[m]); } }
  }
  /* Muted tracks are silent, and while you play into the loop it leaves you room. */
  wanted(e, b) {
    if (Array.isArray(this.song.what) && !heardTrack(this.S.mix, TRACK[e.ch])) return false;
    if (e.src && this.fresh.has(e.src)) { const near = Math.abs(this.fresh.get(e.src) - b) < 0.6; if (near) return false; if (b > this.fresh.get(e.src)) this.fresh.delete(e.src); }
    if (this.arm) { if (this.over && (e.ch === 0 || (e.ch === 1 && !e.src))) return false; if (this.solo && this.solo.ch === e.ch) return false; } return true;
  }
  panic() { this.solo = null; this.stop(); this.flush(performance.now(), true); this.live = null; this.synth.allOff(); this.ends.clear(); this.link.raw({ t: 'panic' }); this.on.chord(null); }
}
