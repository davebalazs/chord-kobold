// What could come next, and how to colour it. Pure functions: no DOM, no audio.
// ctx: { scale, vibe, wild 0..1, rich }. A chord is { d, m }: d is a degree 0..6 or an outside chord like 'x4:7' (see theory.js).
import { SCALES, buildChord, voice, nextWeights, isMinorish, mod12 } from './theory.js';

export const WILD = { lofi: 0.55, ambient: 0.5, hiphop: 0.45, pop: 0.25, indie: 0.45, altrock: 0.4, darkpop: 0.55 };
// How much each style likes landing on each degree
const DEG = {
  lofi: [[1.1, 1.5, 1.2, 1.3, 0.9, 1.2, 0.5], [1.1, 1.1, 1, 1.3, 1, 1.2, 1]], ambient: [[1.2, 0.9, 1.2, 1.5, 0.6, 1.3, 0.2], [1.2, 0.3, 1.2, 1.1, 0.5, 1.5, 1.3]],
  hiphop: [[1, 1.2, 1.2, 1.2, 0.8, 1.4, 0.3], [1.3, 0.7, 0.8, 1.2, 1, 1.6, 1]], pop: [[1.2, 0.8, 0.7, 1.4, 1.4, 1.4, 0.1], [1.2, 0.1, 1.4, 1, 0.7, 1.5, 1.5]],
  indie: [[1.3, 1, 1.2, 1.5, 1, 1.2, 0.1], [1.2, 0.2, 1.3, 1.2, 0.7, 1.3, 1.3]], altrock: [[1.3, 0.8, 0.9, 1.4, 1.2, 1.2, 0.3], [1.3, 0.2, 1.3, 1.2, 0.7, 1.4, 1.5]],
  darkpop: [[1, 1, 1.3, 1.1, 0.8, 1.5, 0.5], [1.4, 0.7, 0.9, 1.2, 1, 1.5, 1]],
};
// ...each colour
const COL = {
  lofi: { 9: 3, 7: 2, maj7: 2.5, 6: 1.7, sus4: 1.1, flip: 0.9, dim: 0.4, aug: 0.7 }, ambient: { sus4: 3, 9: 3, maj7: 2.2, 6: 1.2, flip: 0.6, 7: 0.3, dim: 0.1, aug: 0.3 },
  hiphop: { 9: 2.5, 7: 2, maj7: 1.6, flip: 1, dim: 0.6, aug: 0.6, 6: 0.7, sus4: 0.9 }, pop: { sus4: 2.4, 9: 2.5, maj7: 1.1, 6: 0.8, 7: 0.7, flip: 0.6, dim: 0.1, aug: 0.3 },
  indie: { maj7: 3, sus4: 2, 9: 1.6, 6: 1.6, flip: 1.4, 7: 0.7, aug: 0.4, dim: 0.2 }, altrock: { sus4: 2.6, flip: 1.9, 7: 1.3, 9: 1.3, maj7: 0.5, 6: 0.5, dim: 0.3, aug: 0.2 },
  darkpop: { 9: 2.3, flip: 1.6, sus4: 1.3, maj7: 1.3, dim: 0.8, 7: 0.7, 6: 0.9, aug: 0.6 },
};
// ...and each way of leaving the key
const CAT = {
  lofi: { dom: 2.4, dim: 1.5, tri: 1.8, borrow: 1.6, med: 0.3 }, ambient: { dom: 0.35, dim: 0.1, tri: 0.1, borrow: 1.6, med: 2.2 }, hiphop: { dom: 1.4, dim: 1, tri: 1.3, borrow: 1.6, med: 0.6 },
  pop: { dom: 1.4, dim: 0.2, tri: 0.1, borrow: 1.7, med: 0.3 }, indie: { dom: 1.5, dim: 0.3, tri: 0.1, borrow: 2.2, med: 0.5 }, altrock: { dom: 0.9, dim: 0.2, tri: 0.1, borrow: 2.6, med: 0.9 },
  darkpop: { dom: 1.2, dim: 0.7, tri: 0.5, borrow: 2, med: 1.3 },
};
// Borrowed chords: semitones above the key, quality, where they like to go, feeling, weight
const BORROW = [
  [[5, 'min', 0, 'sad', 1.5], [10, 'maj', 3, 'open', 1.2], [8, 'maj', 4, 'epic', 1], [3, 'maj', 3, 'bold', 0.9], [7, 'min', 3, 'drifting', 0.6], [1, 'maj', 0, 'dark', 0.45]],
  [[5, 'maj', 0, 'hopeful', 1.1], [1, 'maj', 4, 'dark', 0.9], [2, 'min', 4, 'cool', 0.6], [0, 'maj', 3, 'sunrise', 0.5], [10, 'maj', 5, 'open', 0.7], [8, 'maj', 4, 'epic', 0.7]],
];
const start = (scale) => (isMinorish(scale) ? [6, 0, 1, 2, 0, 3, 1] : [5, 2, 1, 4, 0, 3, 0]);
const col = (v, t) => t[v] || t.lofi, side = (s) => (isMinorish(s) ? 1 : 0);
export const chordOf = (c, ctx) => buildChord(0, ctx.scale, c.d, c.m || [], ctx.rich);
const pcs = (ch) => [...new Set(ch.tones.map((t) => mod12(ch.root + t)))];
const degAt = (scale, off) => SCALES[scale].iv.indexOf(mod12(off));
/* Average distance the voices travel, 0 = nothing moves. */
function travel(a, b) { const A = pcs(a), B = pcs(b), near = (x, S) => Math.min(...S.map((y) => { const d = mod12(x - y); return Math.min(d, 12 - d); })); return (A.reduce((s, x) => s + near(x, B), 0) / A.length + B.reduce((s, x) => s + near(x, A), 0) / B.length) / 2; }
const isDom = (c) => c.t === 4 && c.s === 10, isDim = (c) => c.t === 3 && c.f === 6;
const plain = (d, ctx, c) => { if (typeof d !== 'number') return false; const p = buildChord(0, ctx.scale, d, [], 3); return p.t === c.t && p.f === c.f; };

/* If the player is going round a loop, the chord that came here last time. */
export function looped(h) {
  let best = null, len = 0;
  for (let p = 2; p <= 8; p++) { let k = 0; while (h.length - 1 - k - p >= 0 && h[h.length - 1 - k].d === h[h.length - 1 - k - p].d) k++; if (k >= (p <= 3 ? 3 : 2) && k > len) { len = k; best = h[h.length - p]; } }
  return best;
}
/* Weight of each scale degree as the next chord. */
export function degreeWeights(hist, ctx) {
  const { scale, vibe, wild } = ctx, last = hist[hist.length - 1]; let w;
  if (!last) w = [...start(scale)];
  else {
    const c = chordOf(last, ctx), o = c.root, add = (off, n) => { const d = degAt(scale, o + off); if (d >= 0) w[d] += n; };
    if (plain(last.d, ctx, c) || c.t === 5 || c.t === 2) w = typeof last.d === 'number' ? [...nextWeights(scale, last.d)] : Array(7).fill(0.5);
    else { w = Array(7).fill(0.5); const b = BORROW[side(scale)].find((x) => x[0] === o && (x[1] === 'min') === (c.t === 3)); if (b) { w[b[2]] += 5; w[0] += 2.5; } }
    if (isDom(c) && !(last.d === 0 && !isMinorish(scale) && !last.m?.length)) { add(5, 7); add(11, 2); add(7, 0.8); } else if (c.t === 4 && !plain(last.d, ctx, c)) add(5, 3);
    if (isDim(c)) add(1, 6); if (c.f === 8) { add(5, 4); add(9, 2); } if (c.t === 5) w[typeof last.d === 'number' ? last.d : 0] += 2;
    const sig = { mixolydian: [6, 3], dorian: [3, 2], lydian: [1, 3], phrygian: [1, 3] }[scale]; if (sig && sig[0] !== last.d) w[sig[0]] += sig[1];
    w = w.map((x, d) => { const t = buildChord(0, scale, d, [], ctx.rich); return (x + 0.4 * wild) * (1.35 - 0.25 * travel(c, t)); });
    if (!(c.t === 5)) if (typeof last.d === 'number') w[last.d] = 0;
  }
  w = w.map((x, d) => { const t = buildChord(0, scale, d, [], 3); return Math.max(0, x) * col(vibe, DEG)[side(scale)][d] * (t.f === 6 ? 0.4 + 0.3 * wild : 1); });
  if (wild > 0.3) { const seen = new Set(hist.slice(-5).map((h) => h.d)); w = w.map((x, d) => (seen.has(d) ? x : x * (1 + 0.7 * wild))); }
  w = w.map((x) => x ** (1.3 - 0.75 * wild));
  const lp = looped(hist); if (lp && typeof lp.d === 'number') w[lp.d] = Math.max(...w) * (2 - 1.3 * wild);
  return w;
}
/* Three chords from outside the key that lead somewhere good. */
export function spice(hist, ctx, n = 3) {
  const { scale, vibe, wild, rich } = ctx, last = hist[hist.length - 1] || { d: 0, m: [] }, c = chordOf(last, ctx), iv = SCALES[scale].iv, min = isMinorish(scale), cats = col(vibe, CAT);
  const w = degreeWeights(hist, ctx), top = Math.max(...w) || 1, out = [], easy = rich < 7 && ['altrock', 'ambient', 'pop'].includes(vibe);
  const put = (off, q, to, cat, mood, x) => {
    off = mod12(off); const d = `x${off}:${q}`, ch = buildChord(0, scale, d, [], rich), dg = iv.indexOf(off);
    if (dg >= 0) { const p = buildChord(0, scale, dg, [], 7); if (p.t === ch.t && p.f === ch.f && (ch.s !== 10 || p.s === 10)) return; }
    if (off === c.root && ch.t === c.t && ch.f === c.f) return;
    if (hist.slice(-4).some((h) => h.d === d)) x *= 0.55;
    out.push({ d, m: [], to, cat, mood, off, score: x * cats[cat] * (cat === 'dom' || cat === 'borrow' ? 1 : cat === 'dim' ? 0.35 + 1.2 * wild : 0.1 + 1.6 * wild) * (1.5 - 0.3 * travel(c, ch)) });
  };
  for (let d = 0; d < 7; d++) {
    const t = buildChord(0, scale, d, [], 3); if (t.f === 6) continue; const p = 0.25 + 0.75 * (w[d] / top) + (d === last.d ? 0.1 : 0);
    put(iv[d] + 7, easy ? 'maj' : t.t === 3 && rich >= 7 && ['lofi', 'hiphop', 'darkpop'].includes(vibe) ? '7b9' : '7', d, 'dom', 'tension', p * (d === 0 ? 1.3 : 1));
    put(iv[d] - 1, 'dim7', d, 'dim', 'sliding', p * (mod12(iv[d] - 1 - c.root) === 1 ? 2.2 : 0.7)); put(iv[d] + 1, '7', d, 'tri', 'slick', p * (mod12(c.root - iv[d]) === 2 ? 1.6 : 0.8));
  }
  for (const [off, q, to, mood, x] of BORROW[side(scale)]) put(off, q, to, 'borrow', mood, 0.62 * x * (mod12(off - c.root) === 0 ? 2 : 1) * (off === 1 ? 0.5 + wild : 1) * (vibe === 'altrock' && off === 10 ? 1.6 : 1));
  for (const k of c.t === 3 ? [3, 4, 8, 9] : [3, 4, 8, 9]) put(c.root + k, c.t === 3 ? 'min' : 'maj', 0, 'med', 'dreamy', 0.6);
  out.sort((a, b) => b.score - a.score);
  const lp = looped(hist); if (lp && typeof lp.d === 'string') { const i = out.findIndex((x) => x.d === lp.d); if (i > 0) out.unshift(...out.splice(i, 1)); }
  const pick = []; for (const o of out) { if (pick.length === n) break; if (pick.some((p) => p.off === o.off) || pick.filter((p) => p.cat === o.cat).length >= 2) continue; pick.push(o); }
  return pick;
}
/* Colours that suit chord d right after prev. Single joystick directions only. */
export function colours(d, prev, ctx, n = 3) {
  const { scale, vibe, wild, rich } = ctx, iv = new Set(SCALES[scale].iv), base = buildChord(0, scale, d, [], rich), was = new Set(pcs(base)), old = prev ? pcs(chordOf(prev, ctx)) : [], min = isMinorish(scale), out = [];
  for (const [m, like] of Object.entries(col(vibe, COL))) {
    const ch = buildChord(0, scale, d, [m], rich), now = pcs(ch), fresh = now.filter((x) => !was.has(x)); if (ch.suffix === base.suffix) continue;
    let s = like * (0.13 + 0.6 * wild) ** fresh.filter((x) => !iv.has(x)).length; if (!fresh.length) s *= 0.35;
    if (fresh.some((x) => old.includes(x))) s *= 1.3;                          // the new note was already ringing
    if (m === 'flip' && typeof d === 'number') s *= min ? { 3: scale === 'minor' ? 2.2 : 1, 4: 4 }[d] || 0.6 : { 3: 5, 1: 1.5, 2: 1.6, 5: 1.2 }[d] || 0.5;
    if (m === 'aug') s *= base.t === 4 && (d === 4 || d === 0) ? 2 : 0.4; if (m === 'dim') s *= 0.5;
    if (m === 'maj7' && (base.t === 3 || base.s === 10 || d === 4)) s *= 0.3; if (m === '7' && base.t === 4 && d === 0) s *= 1.4; if (m === 'sus4' && (d === 4 || d === 0)) s *= 1.35;
    if (m === 'sus4' && prev?.m?.includes('sus4')) s *= 0.35;                 // one suspension after another never lands
    out.push({ m, score: s, label: m === 'flip' ? (ch.t === 3 ? 'min' : 'maj') : m });
  }
  out.sort((a, b) => b.score - a.score); return out.filter((o, i) => i < 2 || o.score >= out[0].score * 0.3).slice(0, n);
}
export function mood(d, prev, ctx) {
  const min = isMinorish(ctx.scale), c = buildChord(0, ctx.scale, d, [], 3), p = prev && chordOf(prev, ctx);
  if (typeof d === 'number' && c.f === 6) return 'uneasy';
  if (d === 0 && p && (isDom(p) || prev.d === 4)) return 'resolve';
  if (!min && d === 5 && prev?.d === 4) return 'surprise';
  return (min ? ['home', 'dark', 'bright', 'deep', c.t === 4 ? 'tension' : 'drifting', 'epic', 'driving'] : ['home', c.t === 4 ? 'dreamy' : 'warm', 'tender', 'lift', c.t === 4 ? 'tension' : 'drifting', 'sad', 'open'])[d];
}
/* Everything the screen shows. */
export function suggest(hist, ctx) {
  const prev = hist[hist.length - 1], w = degreeWeights(hist, ctx), top = Math.max(...w);
  const next = w.map((x, d) => ({ d, x })).filter((o) => o.x > top * 0.42).sort((a, b) => b.x - a.x).slice(0, 3).map(({ d }) => ({ d, mood: mood(d, prev, ctx), cols: colours(d, prev, ctx) }));
  return { next, spice: spice(hist, ctx) };
}

/* ---- writing progressions ---- */
const roll = (ws) => { let r = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r < 0) return i; } return 0; };
function tint(d, prev, ctx, chance) { if (Math.random() >= chance) return []; const c = colours(d, prev, ctx); return c.length ? [c[roll(c.map((x) => x.score))].m] : []; }
const card = (d, m, ctx, b) => ({ d, m, r: ctx.rich, b, lock: false });
const out1 = (h) => typeof h[h.length - 1].d === 'number';     // never two outside chords in a row
function step(hist, ctx, goal, b, avoid) {
  const w = degreeWeights(hist, ctx).map((x, d) => (avoid === d ? 0 : x));
  if (goal) { if (out1(hist) && Math.random() < 0.15 + 0.35 * ctx.wild) { const a = approach(goal, hist, ctx); if (a) return card(a.d, [], ctx, b); } if (typeof goal.d === 'number') w.forEach((x, d) => { w[d] = d === goal.d ? 0 : x * (0.3 + degreeWeights([...hist, { d, m: [] }], ctx)[goal.d]); }); }
  else if (out1(hist) && Math.random() < 0.4 * ctx.wild) { const s = spice(hist, ctx); if (s.length) return card(s[roll(s.map((x) => x.score))].d, [], ctx, b); }
  const d = w.some((x) => x > 0) ? roll(w) : 0, prev = hist[hist.length - 1]; return card(d, tint(d, prev, ctx, 0.2 + 0.4 * ctx.wild), ctx, b);
}
/* An outside chord that pulls into goal. */
function approach(goal, hist, ctx) { return typeof goal.d === 'number' ? spice(hist, ctx, 12).find((s) => s.to === goal.d && s.cat !== 'med') : null; }
/* Turns that have carried many songs. They are starting points: drafts made from them are changed, then judged with the rest. */
const TURNS = [
  ['1 5 6 4', '6 4 1 5', '4 5 3 6', '2 5 1 6', '1 6 2 5', '1 3 4 4m', '1 4 6 5', '4 3 2 1', '4 1 5 6', '6 5 4 5', '1 5 2 4', '4 5 6 6', '1 3 6 4', '2 4 1 5', '6 2 4 1', '4 4m 3 6', '1 2 4 1', '6 3 4 1', '4 6 5 1', '2 3 4 5'],
  ['1 6 3 7', '1 7 6 7', '1 4 7 3', '6 7 1 1', '1 3 7 4', '4 6 1 5M', '1 6 4 5M', '1 5 6 4', '6 4 1 7', '4 1 6 7', '1 6 1 7', '4 7 3 6', '6 3 7 1', '1 7 4 6', '3 7 1 6', '1 4 6 5M', '6 7 5 1', '1 3 6 7'],
];
const FEET = { ambient: [[8, 8, 8, 8], [8, 8]], lofi: [[4, 4, 4, 4], [4, 4, 4, 4], [4, 4, 4, 2, 2]], hiphop: [[4, 4, 4, 4], [8, 8], [8, 4, 4]], darkpop: [[4, 4, 4, 4], [8, 4, 4]] };
/* How good is this to go round and round? Written for a loop, since that is how it will be heard. from: only what comes after is new. */
export function judge(cards, ctx, from = 0) {
  const n = cards.length, ch = cards.map((c) => chordOf(c, ctx)); if (n < 2) return 0; let s = 0, out = 0, prev = null, tops = []; const wild = ctx.wild;
  for (const c of [...ch, ch[0]]) { const v = voice(c, prev, { spread: 'close', inv: -1, oct: 0, bass: true }); prev = v.notes; tops.push(prev[prev.length - 1]); }
  for (let i = 0; i < n; i++) {
    const a = cards[i], b = cards[(i + 1) % n], x = ch[i], y = ch[(i + 1) % n], num = typeof b.d === 'number', hist = [cards[(i - 1 + n) % n], a], w = degreeWeights(hist, { ...ctx, wild: Math.min(wild, 0.4) }), step = mod12(y.root - x.root), k = i + 1 >= from ? 1 : 0.4;
    s += k * (num ? Math.log(w[b.d] / Math.max(...w) + 0.1) * 0.8 : -0.35); s += k * (1 - travel(x, y)) * 0.6; s += k * ({ 5: 0.35, 7: 0.25, 0: -0.7, 6: -0.5 }[step] ?? 0.12); const d = Math.abs(tops[i + 1] - tops[i]); s -= k * Math.max(0, d - 2) * 0.22;
    if (typeof a.d !== 'number') { out++; const goal = spice([cards[(i - 1 + n) % n]], ctx, 14).find((o) => o.d === a.d)?.to; s += goal === undefined ? 0 : goal === b.d ? 0.9 : -0.9; if (!num) s -= 1.5; if (i === 0) s -= 0.8; }
    if (typeof a.d === 'number' && x.f === 6 && !a.m.length) s -= ['lofi', 'hiphop', 'darkpop'].includes(ctx.vibe) ? 0.3 : 1;
  }
  const kinds = new Set(cards.map((c) => c.d)).size, want = Math.min(n, n <= 2 ? 2 : n <= 5 ? n - 0.4 : 4.5), home = cards.some((c) => c.d === 0); s -= Math.abs(kinds - want) * 0.6; if (!home && n > 2) s -= 0.9; s -= Math.abs(out - n * 0.32 * Math.max(0, wild - 0.2)) * 0.55;
  const back = mod12(ch[0].root - ch[n - 1].root); s += { 5: 0.7, 7: 0.4, 2: 0.4, 11: 0.35, 1: 0.3, 10: 0.25, 0: -0.8, 6: -0.4 }[back] ?? 0.15; const tinted = cards.filter((c) => c.m.length).length / n; s -= Math.abs(tinted - (0.12 + 0.35 * wild)) * 0.7; if (new Set(tops).size < 2) s -= 0.5; return s / Math.sqrt(n / 4);
}
const lately = []; const nameOf = (l) => l.map((c) => `${c.d}${c.m.join('+')}`).join(' ');
/* Many drafts, one winner. What was offered a moment ago is not offered again. */
function best(make, score, tries = 70) { let win = null, top = -1e9; for (let i = 0; i < tries; i++) { const c = make(i); if (!c?.length) continue; const s = score(c) + Math.random() * 0.5 - (lately.includes(nameOf(c)) ? 4 : 0); if (s > top) { top = s; win = c; } } if (win) { lately.push(nameOf(win)); if (lately.length > 12) lately.shift(); } return win; }
function turn(src, ctx) {
  const list = TURNS[side(ctx.scale)], t = list[Math.floor(Math.random() * list.length)].split(' '), n = src.length, two = n > 4 ? list[Math.floor(Math.random() * list.length)].split(' ') : t, out = [];
  for (let i = 0; i < n; i++) { const c = src[i]; if (c.lock) { out.push({ ...c, m: [...c.m] }); continue; } const x = (i < 4 || Math.random() < 0.5 ? t : two)[i % 4], m = /[mM]$/.test(x) && buildChord(0, ctx.scale, +x[0] - 1, [], 3).t !== (x.endsWith('M') ? 4 : 3) ? ['flip'] : []; out.push(card(+x[0] - 1, m, ctx, c.b)); }
  out.forEach((c, i) => { if (c.lock) return; const prev = out[i - 1] || null, nx = out[(i + 1) % n]; if (i && i < n - 1 + (Math.random() < 0.5) && Math.random() < 0.3 * ctx.wild && typeof nx.d === 'number') { const a = approach(nx, [prev], ctx); if (a) { c.d = a.d; c.m = []; return; } } if (!c.m.length) c.m = tint(c.d, prev, ctx, 0.15 + 0.4 * ctx.wild); }); return out;
}
export function generate(cards, ctx) {                     // new idea; locked cards stay
  const feet = FEET[ctx.vibe] || [[4, 4, 4, 4]], src = cards.length ? cards : feet[Math.floor(Math.random() * feet.length)].map((b) => card(0, [], ctx, b)); return best((i) => (i % 2 ? turn(src, ctx) : draft(src, ctx)), (c) => judge(c, ctx));
}
function draft(src, ctx) {
  const out = [];
  src.forEach((c, i) => {
    if (c.lock) { out.push({ ...c, m: [...c.m] }); return; }
    if (!i) { const d = roll(start(ctx.scale).map((x, d) => x * col(ctx.vibe, DEG)[side(ctx.scale)][d])); out.push(card(d, tint(d, null, ctx, 0.3), ctx, c.b)); return; }
    out.push(step(out, ctx, src[i + 1]?.lock ? src[i + 1] : i === src.length - 1 ? out[0] : null, c.b));
  }); return out;
}
export const carryOn = (cards, ctx) => best(() => more(cards, ctx), (c) => judge([...cards, ...c], ctx, cards.length), 50);
function more(cards, ctx) {                      // new chords for the end that lead back to the start
  const n = Math.min(4, Math.max(2, cards.length)), out = [...cards]; for (let i = 0; i < n; i++) out.push(step(out, ctx, i === n - 1 ? cards[0] : null, cards[i % cards.length].b)); return out.slice(cards.length);
}
export const partB = (cards, ctx) => best(() => other(cards, ctx), (c) => judge(c, ctx) - 1.6 * (c.filter((x, i) => x.d === cards[i % cards.length].d).length / c.length), 60);
function other(cards, ctx) {                        // starts somewhere the first part does not
  const n = Math.max(4, Math.min(8, cards.length)), first = cards[0].d, from = (isMinorish(ctx.scale) ? [0.5, 0, 3, 3, 0, 3, 1] : [0.5, 2, 1, 4, 0, 3, 0]).map((x, d) => (d === first ? 0 : x * (cards.some((c) => c.d === d) ? 0.5 : 1)));
  const d = roll(from), out = [card(d, tint(d, cards[cards.length - 1], ctx, 0.4), ctx, cards[0].b)]; for (let i = 1; i < n; i++) out.push(step(out, ctx, i === n - 1 ? cards[0] : null, cards[i % cards.length].b)); return out;
}
export const dress = (cards, ctx) => best(() => richer(cards, ctx), (c) => judge(c, ctx) + 0.25 * Math.min(3, c.filter((x) => x.m.length).length + c.length - cards.length), 50);
function richer(cards, ctx) {                        // same chords, richer: colours, and short lead-ins on long chords
  const out = [];
  cards.forEach((c, i) => {
    const prev = cards[i - 1] || cards[cards.length - 1], nx = cards[(i + 1) % cards.length], n = { ...c, m: [...c.m] }; out.push(n); if (c.lock) return;
    if (!n.m.length && typeof c.d === 'number') n.m = tint(c.d, prev, ctx, 0.55 + 0.35 * ctx.wild);
    if (c.b >= 4 && nx.d !== c.d && Math.random() < 0.15 + 0.4 * ctx.wild) { const a = approach(nx, [...cards.slice(0, i), c], ctx); if (a) { const len = c.b >= 8 ? 4 : c.b === 4 && Math.random() < 0.4 ? 1 : 2; n.b = c.b - len; out.push(card(a.d, [], ctx, len)); } }
  }); return out;
}
/* Turns what was just played into cards. played: [{ d, m, t, end }] in ms. */
export function caught(played, bpm, steady) {
  let p = played.filter((x, i) => i === played.length - 1 || played[i + 1].t - x.t > 170);        // chords only brushed while sliding do not count
  for (let i = p.length - 1; i > 0; i--) if (p[i].t - (p[i - 1].end || p[i - 1].t) > 6000) { p = p.slice(i); break; }
  const gaps = p.slice(1).map((x, i) => x.t - p[i].t); let key = (x) => x.d + '.' + x.m.join('+');
  for (let n = 2; n <= 8; n++) { if (p.length < n * 2) break; let k = 0; while (k < p.length - n && key(p[p.length - 1 - k]) === key(p[p.length - 1 - k - n])) k++; if (k >= n) { const at = (p.length - n * 2); return build(p.slice(at, at + n), gaps.slice(at, at + n)); } }
  p = p.slice(-8); return build(p, gaps.slice(-Math.max(1, p.length - 1)));
  function build(q, g) {
    if (!q.length) return []; const mid = [...g].sort((a, b) => a - b)[g.length >> 1] || 0, beat = steady || !mid ? 60000 / bpm : mid / 4;
    const snap = (ms) => [1, 2, 3, 4, 6, 8, 12, 16].reduce((a, b) => (Math.abs(b - ms / beat) < Math.abs(a - ms / beat) ? b : a));
    return q.map((x, i) => ({ d: x.d, m: [...x.m], b: g[i] && i < g.length ? snap(g[i]) : 4 }));
  }
}
