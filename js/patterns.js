// Turns a voicing into timed notes. Used by live play, song playback and MIDI export alike.
export const RATES = { '1/4': 1, '1/8.': 0.75, '1/8': 0.5, '1/8T': 1 / 3, '1/16': 0.25, '1/16T': 1 / 6, '1/32': 0.125 };
/* Which note comes at hit i of a chord with L notes. */
const ORDER = {
  up: (i, L) => i % L, down: (i, L) => L - 1 - (i % L), 'up-down': (i, L) => { const c = Math.max(1, 2 * L - 2), m = i % c; return m < L ? m : c - m; }, broken: (i, L) => [0, 2, 1, 3][i % 4] % L, random: (i, L) => Math.floor(rand(i + 1) * L),
  converge: (i, L) => { const m = i % L; return m % 2 ? L - 1 - (m >> 1) : m >> 1; }, thumb: (i, L) => (i % 2 ? 1 + ((i >> 1) % Math.max(1, L - 1)) : 0) % L, rolling: (i, L) => [0, 1, 2, 1, 3, 2, 1, 2][i % 8] % L, echo: (i, L) => (i >> 1) % L, pendulum: (i, L) => (i % 2 ? L - 1 - ((i >> 1) % 2) : (i >> 1) % 2) % L, skip: (i, L) => (i * 2 + Math.floor(i / L) * (L % 2 ? 0 : 1)) % L,
};
export const ARPS = Object.keys(ORDER);
/* The arp's rhythm: x a note, . the one before rings on. */
export const GROOVES = { even: ['Even', 'x'], gallop: ['Gallop', 'x.xx'], tresillo: ['3 3 2', 'x..x..x.'], bounce: ['Bounce', 'x.xxx.x.'], push: ['Push', 'xx.xx.xx'], drops: ['Drops', 'x..xx...x.x.....'] };
/* Strum strokes on a bar of 1/16: D down, U up, d soft. Once is a single stroke when the chord comes. */
export const STROKES = { once: ['Once'], bar: ['Each bar', 'D...............'], half: ['Halves', 'D.......D.......'], beat: ['Beats', 'D...d...D...d...'], folk: ['Folk', 'D...D.U...U.D.U.'], eighth: ['Eighths', 'D.U.D.U.D.U.D.U.'], island: ['Island', '..D...D...D...DU'], ballad: ['Ballad', 'D.....d.U.D...U.'] };
export const SPREADS = [[0.0625, '1/64'], [0.125, '1/32'], [0.25, '1/16'], [0.5, '1/8'], [1, '1/4']];
// 16 steps of 1/16: x accent, o soft, - hold previous, . silence
export const RHYTHMS = {
  'Lazy push': 'x---..o-..x-o---',
  'Offbeat': '..x-..x-..x-..x-',
  'Eighths': 'x-o-o-o-x-o-o-o-',
  'Tresillo': 'x--x--x-x--x--x-',
  'Trap stab': 'x-....x-..o-....',
  'Indie down': 'x---x-o-..o-x-o-',
  'Dotted': 'x--o--x--o--x-o-',
  'Heartbeat': 'x-o-....x-o-....',
};
const rand = (k) => { const s = Math.sin(k * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

export const strokes = (p) => p.mode === 'strum' && !!STROKES[p.strokes]?.[1];
export const stepped = (p) => p.mode === 'arp' || p.mode === 'rhythm' || strokes(p);
export const stepLen = (p) => (p.mode === 'arp' ? RATES[p.rate] : 0.25);
export function swung(beat, p) {                       // delay off-beat 1/16s (or 1/8s at a 1/8 rate)
  const r = p.mode === 'arp' ? RATES[p.rate] : 0.25, u = r === 0.5 ? 0.5 : 0.25; if (r !== 0.25 && r !== 0.5 && r !== 1) return beat;
  return Math.round(beat / u) % 2 ? beat + u * p.swing * 0.5 : beat;
}
/* Beats between the notes of one stroke of n notes. In time it is a note value, otherwise milliseconds. */
const gapOf = (p, n, msBeat) => (p.time ? (p.over || 0.125) / Math.max(1, n - 1) : p.strum / msBeat);
const mod = (a, n) => ((a % n) + n) % n;
/* Notes for grid step k. localK counts from the chord's start, gridK from the bar.
   In time, the arp counts from the bar too, so its pattern flows on when the chord changes.
   Each note: { off beats after the step, dur beats, note, vel, ch } */
export function stepNotes(v, p, localK, gridK, msBeat = 500) {
  if (p.mode === 'arp') {
    let ns = v.notes; for (let o = 1; o < p.octs; o++) ns = [...ns, ...v.notes.map((n) => n + 12 * o)]; ns = ns.filter((n) => n < 116);
    const L = ns.length, len = RATES[p.rate], G = (GROOVES[p.groove] || GROOVES.even)[1], k = p.time ? mod(gridK, 3840) : localK, g = k % G.length, bar = Math.round(4 / len), out = [], hit = G[g] === 'x';
    if (hit || !localK) { let n = 1; while (n < G.length && G[(g + n) % G.length] === '.') n++; let i = Math.floor(k / G.length) * [...G].filter((c) => c === 'x').length; for (let q = 0; q < g; q++) if (G[q] === 'x') i++; if (!hit) i--; const strong = Math.abs(((k * len) % 1)) < 0.01; out.push({ off: 0, dur: len * (n - 1 + p.gate), note: ns[mod((ORDER[p.arp] || ORDER.up)(mod(i, 3840), L), L)], vel: g === 0 && strong ? 0.95 : strong ? 0.86 : 0.76, ch: 0 }); }
    if (v.bass !== null && (p.time ? !localK || gridK % bar === 0 : localK % bar === 0)) out.push({ off: 0, dur: 'chord', max: 4 - 0.06, note: v.bass, vel: 0.9, ch: 1 });
    return out;
  }
  const pat = p.mode === 'strum' ? STROKES[p.strokes][1] : RHYTHMS[p.rhythm], at = mod(gridK, 16); let c = pat[at];
  if (p.mode === 'strum') {
    if (c === '.' && !localK) c = 'D'; if (c === '.') return []; let n = 1; while (n < 16 && pat[(at + n) % 16] === '.') n++; const up = c === 'U', ns = up ? [...v.notes].reverse().slice(0, 3) : v.notes, gap = Math.min(gapOf(p, v.notes.length, msBeat), (n * 0.25 * 0.6) / Math.max(1, ns.length - 1)), vel = c === 'D' ? 0.92 : up ? 0.68 : 0.76;
    const out = ns.map((note, i) => ({ off: i * gap, dur: Math.max(0.06, n * 0.25 - i * gap - 0.03), note, vel: vel - i * 0.02, ch: 0 })); if (v.bass !== null && !up) out.push({ off: 0, dur: n * 0.25 * 0.95, note: v.bass, vel, ch: 1 }); return out;
  }
  if (c !== 'x' && c !== 'o') return [];
  let n = 1; while (n < 16 && pat[(at + n) % 16] === '-') n++;
  const dur = n * 0.25 * 0.92, vel = c === 'x' ? 0.95 : 0.66;
  const out = v.notes.map((note) => ({ off: 0, dur, note, vel, ch: 0 }));
  if (v.bass !== null && c === 'x') out.push({ off: 0, dur, note: v.bass, vel, ch: 1 });
  return out;
}
/* Whole-chord attack (play and strum). ms counts from the stroke's start. */
export function attack(v, p, count = 0, msBeat = 500) {
  let ns = v.notes.map((note) => ({ note, ch: 0 }));
  const gap = p.mode === 'strum' ? gapOf(p, ns.length, msBeat) * msBeat : 0;
  if (gap && (p.strumDir === 'down' || (p.strumDir === 'alt' && count % 2))) ns.reverse();
  ns = ns.map((n, i) => ({ ...n, ms: i * gap, vel: 0.9 - (gap ? i * 0.03 : 0) }));
  if (v.bass !== null) ns.unshift({ note: v.bass, ch: 1, ms: 0, vel: 0.92 });
  return ns;
}
/* Bass lines, a bar of 1/16 steps on the grid: R root, 8 octave, 5 fifth, T third, - hold, . silence. 'walk' is worked out beat by beat. */
export const BASS = {
  hold: ['Held'], pulse: ['Pulse', 'R-R-R-R-R-R-R-R-'], octave: ['Octaves', 'R-8-R-8-R-8-R-8-'], fifth: ['Root + 5th', 'R---5---R---5---'],
  sync: ['Syncopated', 'R--R--8-..R-5-8-'], walk: ['Walking'], dub: ['Dub', 'R-----R-..5-8...'], trap: ['808', 'R------...R--5..'],
};
/* The root, low enough to leave room for its octave under the chord. */
export const bassRoot = (v) => (v.bass + 12 >= v.notes[0] && v.bass - 12 >= 28 ? v.bass - 12 : v.bass);
/* Bass notes for 1/16 step k of a chord. gridK counts from the bar, steps is the chord's length, next the root that follows (or null). */
export function bassNote(v, line, k, gridK, steps, next) {
  const R = bassRoot(v), at = (iv) => { const n = R + iv; return v.notes.includes(n) ? R : n; };
  if (line === 'walk') {
    if (k % 4) return null; const i = k / 4, n = Math.max(1, Math.round(steps / 4)); let note = R;
    if (i && i % n === n - 1) { const to = next ?? R; note = to > R ? to - 1 : to + 1; if (note === R) note = to > R ? to + 1 : to - 1; }
    else if (i % n) note = at([v.t, v.f, 12, v.f][(i % n - 1) % 4]);
    return { note, dur: 0.92, vel: i % 2 ? 0.8 : 0.92 };
  }
  const pat = BASS[line][1], g = ((gridK % 16) + 16) % 16, c = pat[g]; if (k && (c === '-' || c === '.')) return null;      // a chord always starts on its root
  let n = 1; while (n < 16 && pat[(g + n) % 16] === '-') n++;
  return { note: !k || c === 'R' ? R : at(c === '8' ? 12 : c === 'T' ? v.t : v.f), dur: n * 0.25 * 0.9, vel: g % 4 ? 0.8 : 0.94 };
}
export function bassSwung(beat, p) { const u = p.mode === 'arp' && p.rate === '1/8' ? 0.5 : 0.25; return Math.abs(beat / u - Math.round(beat / u)) < 0.01 ? swung(beat, p) : beat; }
export const lined = (p) => !!p.bassline && p.bassline !== 'hold';
/* A chord lasting `beats`, starting at `start`: absolute-beat events for songs and files. */
export function renderChord(v, p, start, beats, bpm, count, next = null) {
  if (lined(p) && v.bass !== null) {
    const out = renderChord({ ...v, bass: null }, p, start, beats, bpm, count), steps = Math.round(beats * 4), g0 = Math.round(start * 4); let last = null;
    for (let k = 0; k < steps; k++) { const n = bassNote(v, p.bassline, k, g0 + k, steps, next); if (!n) continue; const at = bassSwung(start + k / 4, p), dur = Math.min(n.dur, start + beats - at - 0.03); if (last) last.dur = Math.min(last.dur, at - last.beat - 0.01); if (dur > 0.02) out.push(last = { beat: at, dur, note: n.note, vel: n.vel, ch: 1 }); }
    return out;
  }
  const out = [], end = start + beats;
  if (!stepped(p)) {
    for (const n of attack(v, p, count, 60000 / bpm)) {
      const b = start + (n.ms * bpm) / 60000;
      out.push({ beat: b, dur: Math.max(0.05, end - b - 0.04), note: n.note, vel: n.vel, ch: n.ch });
    }
    return out;
  }
  const len = stepLen(p), g0 = p.time ? Math.ceil(start / len - 0.01) : Math.round(start / len), steps = p.time ? Math.ceil(end / len - 0.01) - g0 : Math.round(beats / len); let bass = null;
  for (let k = 0; k < steps; k++) {
    const at = p.time ? swung((g0 + k) * len, p) : swung(start + k * len, p);
    for (const n of stepNotes(v, p, k, g0 + k, 60000 / bpm)) {
      const low = n.dur === 'chord', b = low && !k ? start : at + n.off, dur = Math.min(low ? n.max : n.dur, end - b - 0.03);
      if (low) { if (bass) bass.dur = Math.min(bass.dur, b - bass.beat - 0.04); } if (dur > 0.02) { const e = { beat: b, dur, note: n.note, vel: n.vel, ch: n.ch }; out.push(e); if (low) bass = e; }
    }
  }
  return out;
}
