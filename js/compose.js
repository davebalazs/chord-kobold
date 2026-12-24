// Writes melodies and bass lines over a progression. Many are drafted, each is judged like a listener would, and the best one is kept.
import { soloNotes, SCALES, mod12 } from './theory.js';
import { keyBase } from './song.js';
const RHY = {                                          // [beat, length] inside a bar of four
  calm: [[[0, 1.5], [2, 1.5]], [[0.5, 1], [1.5, 2]], [[0, 0.75], [1, 2.5]], [[1, 1], [2, 0.5], [2.5, 1.25]], [[0, 2.5]], [[0, 1], [1.5, 2]], [[0.5, 0.5], [1, 0.5], [1.5, 2]], [[1.5, 0.5], [2, 1.5]]],
  mid: [[[0, 0.5], [0.5, 0.5], [1.5, 1], [3, 0.75]], [[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2.5, 1.25]], [[0.5, 0.5], [1, 0.5], [1.5, 1.25], [3, 0.5]], [[0, 1], [1.5, 0.5], [2, 0.5], [2.5, 1]], [[0, 0.5], [1, 0.5], [1.5, 0.5], [2, 1.5]], [[0.5, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 0.5], [3, 0.75]], [[0, 0.75], [1.5, 0.75], [2.25, 1.25]], [[0, 0.5], [0.5, 1], [2, 0.5], [2.5, 1]]],
  busy: [[[0, 0.25], [0.25, 0.25], [0.5, 0.5], [1.5, 0.5], [2, 0.25], [2.25, 0.25], [2.5, 1]], [[0, 0.5], [0.75, 0.25], [1, 0.5], [1.75, 0.75], [2.5, 0.25], [2.75, 0.25], [3, 0.75]], [[0.5, 0.25], [0.75, 0.25], [1, 0.5], [1.5, 0.5], [2.25, 0.5], [3, 0.25], [3.25, 0.5]], [[0, 0.5], [0.5, 0.25], [0.75, 0.5], [1.5, 0.5], [2, 0.5], [2.75, 0.75]], [[0, 0.75], [0.75, 0.25], [1, 0.25], [1.25, 0.75], [2.5, 0.5], [3, 0.25], [3.25, 0.5]]],
};
const FEEL = { ambient: ['calm'], lofi: ['calm', 'mid', 'mid'], hiphop: ['mid', 'busy'], pop: ['mid', 'mid', 'busy'], indie: ['mid'], altrock: ['mid', 'calm'], darkpop: ['calm', 'mid'] }, WANT = { calm: 2.1, mid: 3.7, busy: 5.8 };
const SHAPES = [[0, 1, 2, 1, 0, -1, 0], [2, 1, 0, 1, 0, -1, -2], [0, 2, 1, 3, 2, 0, 1], [0, -1, 1, 0, 2, 1, 0], [3, 2, 0, 1, -1, 0, 1], [0, 1, 0, 2, 1, 2, 3], [0, 0, 1, 0, -1, 1, 0], [0, 3, 2, 1, 2, 0, 1], [-1, 0, 1, 3, 2, 1, 0]];
const FORMS = { 1: ['A'], 2: ['Aa', 'AB'], 3: ['AaB', 'ABa'], 4: ['AaBC', 'ABAC', 'AABC', 'ABaC'], 8: ['ABACABDC', 'AaBCAaDC', 'ABABDDAC'] };
const rng = (seed) => { let q = (Math.floor(seed) | 1) >>> 0; return () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }; };
const homeOf = (S) => ({ root: S.key, key: S.key, scale: S.scale, tones: [0, SCALES[S.scale].iv[2], 7] }), near = (list, n, f = () => true) => list.reduce((a, x, i) => (f(x) && (a < 0 || Math.abs(x.note - n) < Math.abs(list[a].note - n)) ? i : a), -1);
/* what: { feel: 'auto' | calm | mid | busy, hits: beats the drums stress, tries } */
export function writeSolo(marks, beats, S, seed = Math.random() * 1e9, what = {}) {
  const rnd = rng(seed), pick = (a) => a[Math.floor(rnd() * a.length)], base = keyBase(S.key), low = 62 + 12 * S.voicing.oct, home = homeOf(S), rows = new Map(), rowAt = (b) => { const m = marks.find((x) => b >= x.beat - 0.001 && b < x.end - 0.001), k = m || home; if (!rows.has(k)) rows.set(k, { row: soloNotes(m ? m.chord : home, low - 4, 17), end: m ? m.end : beats, m }); return rows.get(k); };
  let best = null, top = -1e9; for (let i = 0; i < (what.tries || 160); i++) { const feel = what.feel && RHY[what.feel] ? what.feel : pick(FEEL[S.vibe] || ['mid']), l = draft(feel), s = l.length ? judge(l, feel) : -1e9; if (s > top) { top = s; best = l; } }
  return best.map((e) => ({ b: e.b, n: e.x.note - base, d: +e.d.toFixed(3), v: e.v }));

  function draft(feel) {
    const bars = Math.ceil(beats / 4), form = FORMS[bars] ? pick(FORMS[bars]) : Array.from({ length: bars }, (_, i) => pick(FORMS[4])[i % 4]).join(''), cell = {}, out = [], reg = low + 3 + Math.floor(rnd() * 6), peak = 0.5 + rnd() * 0.3, rise = 2 + rnd() * 5;
    let prev = null; [...form].forEach((ch, bar) => {
      const id = ch.toUpperCase(), c = (cell[id] ||= { r: pick(RHY[feel === 'busy' && rnd() < 0.3 ? 'mid' : feel]), s: pick(SHAPES), push: rnd() < 0.25 }), last = bar === bars - 1, answer = ch !== id || last; let rh = c.r; if (answer && rh.length > 2) rh = rh.slice(0, rh.length - 1);
      const t = (bar + 0.5) / bars, arch = rise * (t < peak ? t / peak : (1 - t) / (1 - peak)), first = rowAt(bar * 4 + rh[0][0]).row; let a = near(first, prev && rnd() < 0.7 ? prev.x.note * 0.5 + (reg + arch) * 0.5 : reg + arch, (x) => x.kind); if (a < 0) a = 0; const aim = first[a].note;
      rh.forEach(([b, d], i) => {
        const at = bar * 4 + b - (c.push && i === rh.length - 1 && b % 1 === 0 && b > 0 && rh.length > 2 ? 0.5 : 0); if (at >= beats - 0.1 || (out.length && at < out[out.length - 1].b + 0.2)) return; const R = rowAt(at), row = R.row, o = near(row, aim), end = i === rh.length - 1; let k = Math.max(0, Math.min(row.length - 1, o + c.s[i % c.s.length]));
        if (b % 2 === 0 || d >= 1 || end) { const g = near(row, row[k].note, (x) => (last && end ? x.kind === 'root' || (rnd() < 0.3 && x.kind === 'in') : x.kind)); if (g >= 0) k = g; }
        let len = end && answer ? Math.min(2, 3.75 - b) : d; if (len > 1 && R.m && at + len > R.end) { const n = rowAt(R.end + 0.01).row; if (!n.some((x) => x.note === row[k].note && x.kind)) len = R.end - at; }
        const e = { b: at, x: row[k], d: Math.min(len * 0.94, beats - at), v: +((b % 2 === 0 ? 0.94 : b % 1 === 0 ? 0.86 : 0.75) + (rnd() - 0.5) * 0.06 + (i === 0 ? 0.03 : 0)).toFixed(2), bar, id }; const p = out[out.length - 1]; if (p && p.b + p.d > e.b) p.d = Math.max(0.12, (e.b - p.b) * 0.96); out.push(e); prev = e;
      });
    }); return out;
  }
  function judge(l, feel) {
    let s = 0; const n = l.length, ns = l.map((e) => e.x.note), hi = Math.max(...ns), lo = Math.min(...ns), bars = beats / 4; let moves = 0, rep = 0;
    for (let i = 1; i < n; i++) {
      const d = ns[i] - ns[i - 1], a = Math.abs(d), nx = i + 1 < n ? ns[i + 1] - ns[i] : 0; moves += a; if (a === 0) { rep++; if (rep > 1) s -= 0.8; } else rep = 0;
      if (a > 0 && a <= 2) s += 1.6 / n; if (a > 7) s -= 1.1; if (a > 12) s -= 3; if (a === 6) s -= 0.7; if (a > 4 && i + 1 < n) s += nx && Math.sign(nx) !== Math.sign(d) && Math.abs(nx) <= 4 ? 0.35 : -0.6;
      if (l[i].x !== l[i - 1].x && rowAt(l[i].b).m !== rowAt(l[i - 1].b).m) s += a <= 2 ? 0.35 : a > 5 ? -0.3 : 0;   // the line leads into the new chord
    }
    let good = 0, all = 0, on = 0, off = 0, sung = 0; for (const e of l) { const w = e.d * (e.b % 2 === 0 ? 2 : e.b % 1 === 0 ? 1.4 : 1), R = rowAt(e.b); all += w; if (e.x.kind) good += w; if (R.m) { const iv = mod12(e.x.note - R.m.chord.root); if (e.b - R.m.beat < 0.6 && (iv === 3 || iv === 4 || iv === 10 || iv === 11 || iv === 2)) s += 0.3; if (!e.x.kind && e.d > 0.9) s -= 0.7; } if (e.b % 1) off++; sung += e.d; if (what.hits?.some((h) => Math.abs(h - e.b) < 0.05)) on++; }
    s += 3 * Math.min(0.85, good / all); const range = hi - lo; s -= range < 5 ? (5 - range) * 0.5 : range > 15 ? (range - 15) * 0.35 : 0; const dens = n / bars; s -= Math.abs(dens - WANT[feel]) * 0.55; const air = 1 - sung / beats; s -= air < 0.15 ? 1.5 : air > 0.6 ? (air - 0.6) * 4 : 0; const sy = off / n; s -= Math.abs(sy - (feel === 'busy' ? 0.55 : 0.36)) * 1.2; if (what.hits?.length) s += on / n;
    const tops = ns.filter((x) => x === hi).length, at = l[ns.indexOf(hi)].b / beats; if (tops === 1) s += 0.7; if (at > 0.35 && at < 0.85) s += 0.7; const z = l[n - 1]; s += z.x.kind === 'root' ? 0.9 : z.x.kind ? 0.5 : -1.5; const seam = Math.abs(ns[0] - ns[n - 1]); s += seam <= 5 ? 0.5 : seam > 9 ? -0.6 : 0; if (n > 2 && Math.abs(ns[n - 1] - ns[n - 2]) <= 4 && ns[n - 1] !== ns[n - 2]) s += 0.4;
    if (moves / Math.max(1, n - 1) < 1) s -= 1.5; return s + rnd() * 0.35;
  }
}
/* Bass: the root when the chord comes, the kick drum's rhythm if there is one, and steps that lead to the next chord. */
const BRHY = { ambient: [[0]], lofi: [[0, 1.5, 2.5], [0, 2.5, 3.5], [0, 0.75, 2.5]], hiphop: [[0, 1.5, 2.5], [0, 0.75, 2.5, 3.25], [0, 2.75]], pop: [[0, 1.5, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], [0, 1.5, 2, 3.5]], indie: [[0, 1, 1.5, 2.5, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], [0, 1.5, 2, 3]], altrock: [[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], [0, 1.5, 2, 3, 3.5]], darkpop: [[0, 2.5], [0, 1.5, 3], [0, 0.5, 1.5, 2.5]] };
export function writeBass(marks, beats, S, seed = Math.random() * 1e9, what = {}) {
  if (!marks.length) return []; const rnd = rng(seed), pick = (a) => a[Math.floor(rnd() * a.length)], base = keyBase(S.key), LOW = 28, TOP = 46, lib = BRHY[S.vibe] || BRHY.lofi, kick = [...new Set((what.kicks || []).map((b) => Math.round(b * 4) / 4))].filter((b) => b < beats).sort((a, b) => a - b), scale = SCALES[S.scale].iv.map((v) => mod12(v + S.key));
  const roots = []; let was = 36; for (const m of marks) { const pc = m.chord.bass ?? m.chord.root, opts = [24, 36, 48].map((o) => o + mod12(pc)).filter((n) => n >= LOW && n <= 43); was = opts.reduce((a, n) => (Math.abs(n - was) + Math.abs(n - 35) * 0.25 < Math.abs(a - was) + Math.abs(a - 35) * 0.25 ? n : a)); roots.push(was); }
  let best = null, top = -1e9; for (let t = 0; t < (what.tries || 90); t++) {
    const A = pick(lib), B = rnd() < 0.5 ? A : pick(lib), useKick = kick.length > 0 && rnd() < 0.7, out = [], gate = pick([0.55, 0.82, 0.95]); let s = useKick ? 0.8 : 0;
    marks.forEach((m, i) => {
      const r = roots[i], nx = roots[(i + 1) % roots.length], tones = m.chord.tones.map(mod12), on = new Set([m.beat]); if (useKick) for (const b of kick) { if (b > m.beat && b < m.end - 0.1) on.add(b); } else for (let bar = Math.floor(m.beat / 4); bar * 4 < m.end; bar++) for (const q of bar % 2 ? B : A) { const b = bar * 4 + q; if (b > m.beat && b < m.end - 0.1) on.add(b); }
      const lead = nx !== r && m.end - m.beat >= 2 && rnd() < 0.6; if (lead) on.add(m.end - 0.5); const l = [...on].sort((a, b) => a - b);
      l.forEach((b, k) => { let n = r; const z = l[k + 1] ?? m.end, lastOne = k === l.length - 1 && k > 0; if (k && lead && lastOne) { const up = nx > r ? nx - 1 : nx + 1, st = [nx - 2, nx - 1, nx + 1, nx + 2].filter((x) => x >= LOW && scale.includes(mod12(x))); n = rnd() < 0.3 ? up : st.length ? st.reduce((a, x) => (Math.abs(x - r) < Math.abs(a - r) ? x : a)) : up; s += 0.35; } else if (k) { const q = rnd(); const fifth = tones.includes(7) ? 7 : tones.includes(6) ? 6 : 12; n = q < 0.5 ? r : q < 0.72 ? r + fifth : q < 0.88 ? r + 12 : r + (tones.includes(10) ? 10 : tones.includes(11) ? 7 : fifth); if (n > TOP) n -= 12; if (n < LOW) n = r; }
        const e = { b, n: n - base, d: Math.max(0.12, Math.min(z - b, k ? 2 : 4) * (z - b > 2 ? 0.96 : gate)), v: +(k ? (b % 1 ? 0.78 : 0.86) : 0.98).toFixed(2) }; if (out.length) { const j = Math.abs(out[out.length - 1].n - e.n); s -= j > 12 ? 1 : j > 7 ? 0.12 : 0; if (j === 6) s -= 0.3; } out.push(e); });
    });
    const dens = (out.length / beats) * 4, want = S.vibe === 'ambient' ? 1.2 : ['pop', 'indie', 'altrock'].includes(S.vibe) ? 4.6 : 3; s -= Math.abs(dens - want) * 0.6; const own = out.filter((e) => roots.includes(e.n + base)).length / out.length; s -= Math.abs(own - 0.68) * 2.2; if (kick.length) s += out.filter((e) => kick.some((k) => Math.abs(k - e.b) < 0.05)).length / out.length; s += rnd() * 0.5; if (s > top) { top = s; best = out; }
  } return best.filter((e) => e.b < beats).map((e) => ({ ...e, d: +Math.min(e.d, beats - e.b).toFixed(3) }));
}
/* Moves every note to the nearest one that suits the chord under it. */
export function fitNotes(list, marks, S) {
  const base = keyBase(S.key); return list.map((e) => { const c = marks.find((m) => e.b >= m.beat - 0.001 && e.b < m.end)?.chord; if (!c) return e; const n = e.n + base, row = soloNotes(c, n - 6, 12); return { ...e, n: row.reduce((a, x) => (Math.abs(x.note - n) < Math.abs(a - n) ? x.note : a), 999) - base }; });
}
