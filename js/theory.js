// Keys, scales, chord building, naming, voicing. No DOM, no audio.
export const SCALES = {
  major: { name: 'Major', iv: [0, 2, 4, 5, 7, 9, 11], rel: 0 },
  minor: { name: 'Minor', iv: [0, 2, 3, 5, 7, 8, 10], rel: 3 },
  dorian: { name: 'Dorian', iv: [0, 2, 3, 5, 7, 9, 10], rel: 10 },
  phrygian: { name: 'Phrygian', iv: [0, 1, 3, 5, 7, 8, 10], rel: 8 },
  lydian: { name: 'Lydian', iv: [0, 2, 4, 6, 7, 9, 11], rel: 7 },
  mixolydian: { name: 'Mixolydian', iv: [0, 2, 4, 5, 7, 9, 10], rel: 5 },
  harmonic: { name: 'Harm. minor', iv: [0, 2, 3, 5, 7, 8, 11], rel: 3 },
  melodic: { name: 'Mel. minor', iv: [0, 2, 3, 5, 7, 9, 11], rel: 3 },
};
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const FLAT_KEYS = new Set([5, 10, 3, 8, 1, 6]);
export const KEY_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const mod12 = (n) => ((n % 12) + 12) % 12;
export const isMinorish = (scale) => SCALES[scale].iv[2] === 3;
export function pcName(pc, key, scale) {
  return (FLAT_KEYS.has(mod12(key + SCALES[scale].rel)) ? FLAT : SHARP)[mod12(pc)];
}

// Interval from degree d up n scale steps.
function step(iv, d, n) { return iv[(d + n) % 7] + 12 * Math.floor((d + n) / 7) - iv[d]; }

/* mods: any of flip maj min dim aug sus2 sus4 6 7 maj7 9
   rich: 3 triads, 7 diatonic sevenths, 9 diatonic ninths */
export function buildChord(key, scale, deg, mods = [], rich = 3) {
  const out = typeof deg === 'string' ? outside(deg) : null, iv = SCALES[scale].iv, root = mod12(key + (out ? out.off : iv[deg]));
  const has = new Set(mods);
  if (has.has('maj') && has.has('dim')) { has.delete('maj'); has.delete('dim'); has.add('aug'); }
  if (has.has('sus4') && has.has('6')) { has.delete('sus4'); has.delete('6'); has.add('sus2'); }
  let t = out ? out.t : step(iv, deg, 2), f = out ? out.f : step(iv, deg, 4), dia7 = out ? out.s : step(iv, deg, 6), s = rich >= 7 || out?.always ? dia7 : null, n = null, x = null;
  if (rich >= 9 && f !== 6 && (out || step(iv, deg, 8) === 14)) n = 14;
  if (out?.n) n = out.n;
  const base = t + ':' + f;
  if (has.has('flip')) { t = t === 4 ? 3 : 4; f = 7; }
  if (has.has('maj')) { t = 4; f = 7; }
  if (has.has('min')) { t = 3; f = 7; }
  if (has.has('dim')) { t = 3; f = 6; n = null; }
  if (has.has('aug')) { t = 4; f = 8; n = null; }
  if (base !== t + ':' + f) { dia7 = f === 6 ? 9 : 10; if (s !== null) s = dia7; }
  if (has.has('sus4') || has.has('sus2')) { t = has.has('sus4') ? 5 : 2; if (f === 6 || f === 8) f = 7; n = null; if (s === 11) s = null; }
  if (has.has('6')) { x = 9; s = null; }
  if (has.has('9')) { n = 14; if (x === null) s = dia7; }
  if (has.has('maj7')) s = 11;
  if (has.has('7')) s = 10;
  if (f === 6 && s === 9 && x === 9) x = null;
  if (t === 2) n = null;
  const tones = [0, t, f, x, s, n].filter((v) => v !== null);
  const rom = out ? outRoman(out, iv, t, f) : roman(deg, t, f);
  const spelled = !out || rom.startsWith('V') ? pcName(root, key, scale) : (rom.startsWith('vii°') || rom.startsWith('♯') ? SHARP : rom.startsWith('♭') || rom.startsWith('sub') ? FLAT : [pcName(root, key, scale)])[rom.match(/^(vii°|♯|♭|sub)/) ? root : 0];
  return { root, t, f, s, x, n, tones, deg, key, scale, suffix: suffix(t, f, s, x, n), roman: rom, name: spelled + suffix(t, f, s, x, n) };
}
/* Chords from outside the key: 'x4:7' is a dominant seventh four semitones above the key note. */
const QUAL = { maj: [4, 7, 11], min: [3, 7, 10], 7: [4, 7, 10], '7b9': [4, 7, 10], dim7: [3, 6, 9] };
function outside(d) { const [o, q] = d.slice(1).split(':'), [t, f, s] = QUAL[q]; return { off: +o, q, t, f, s, n: q === '7b9' ? 13 : null, always: q === '7' || q === '7b9' || q === 'dim7' }; }
const CHROM = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
function outRoman(o, iv, t, f) {
  const to = (n) => { const d = iv.indexOf(mod12(o.off + n)); return d < 0 || step(iv, d, 4) === 6 ? null : roman(d, step(iv, d, 2), 7); };
  if (o.q === 'dim7' && t === 3 && f === 6) return to(1) ? 'vii°/' + to(1) : CHROM[o.off].toLowerCase() + '°';
  if (o.s === 10 && o.t === 4 && t === 4) { if (to(5)) return iv[0] === mod12(o.off + 5) ? 'V' : 'V/' + to(5); if (to(11)) return 'sub/' + to(11); }
  return t === 3 ? CHROM[o.off].toLowerCase() : CHROM[o.off];
}
function suffix(t, f, s, x, n) {
  if (n === 13) return suffix(t, f, s, x, null).replace(/7(?=sus|$)/, '7♭9');
  const nine = n !== null;
  if (t === 5 || t === 2) {
    const sus = t === 5 ? 'sus4' : 'sus2';
    if (s === 10) return (nine ? '9' : '7') + sus;
    if (s === 11) return 'maj7' + sus;
    return sus + (nine ? 'add9' : '');
  }
  if (t === 3 && f === 6) return s === 9 ? 'dim7' : s === 10 ? 'm7♭5' : s === 11 ? 'dim(maj7)' : 'dim';
  if (f === 8) return s === 10 ? '7♯5' : s === 11 ? 'maj7♯5' : (t === 3 ? 'm♯5' : 'aug');
  const m = t === 3 ? 'm' : '', b5 = f === 6 ? '♭5' : '';
  if (x !== null && s === 10) return m + '13' + b5;
  if (x !== null) return m + (nine ? '6/9' : '6') + b5;
  if (s === 10) return m + (nine ? '9' : '7') + b5;
  if (s === 11) return m ? (nine ? 'm(maj9)' : 'm(maj7)') : (nine ? 'maj9' : 'maj7') + b5;
  if (nine) return m ? 'm(add9)' : 'add9' + b5;
  return m + b5;
}
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
function roman(d, t, f) {
  if (t === 3) return ROM[d].toLowerCase() + (f === 6 ? '°' : '');
  return ROM[d] + (f === 8 ? '+' : '');
}
export function fnOf(note, root) {
  return ['root', 'nine', 'nine', 'third', 'third', 'sus', 'fifth', 'fifth', 'fifth', 'six', 'seven', 'seven'][mod12(note - root)];
}

/* Upper-structure voicing with voice leading.
   opt: { spread:'close'|'open'|'wide', inv:-1 auto | 0..3, oct:-2..2, bass:true|false } */
export function voice(chord, prev, opt) {
  let tones = [...chord.tones];
  if (tones.length > 4) {
    const drop = opt.bass ? [0, chord.f] : [chord.f];
    for (const d of drop) if (tones.length > 4) tones = tones.filter((v) => v !== d);
  }
  const pcs = [...new Set(tones.map((v) => mod12(chord.root + v)))];
  const order = pcs.sort((a, b) => mod12(a - chord.root) - mod12(b - chord.root));
  const center = 63 + 12 * (opt.oct || 0), low = 46 + 12 * (opt.oct || 0);
  const invs = opt.inv >= 0 ? [opt.inv % order.length] : order.map((_, i) => i);
  let best = null, bestScore = Infinity;
  for (const i of invs) {
    const seq = [...order.slice(i), ...order.slice(0, i)];
    for (let o = 2; o <= 8; o++) {
      let ns = [seq[0] + 12 * o];
      for (let k = 1; k < seq.length; k++) { let v = seq[k] + 12 * o; while (v <= ns[k - 1]) v += 12; ns.push(v); }
      if (opt.spread === 'open' && ns.length > 2) ns[ns.length - 2] -= 12;
      if (opt.spread === 'wide') ns = ns.map((v, k) => (k % 2 ? v + 12 : v));
      ns.sort((a, b) => a - b);
      if (ns[0] < low || ns[ns.length - 1] > 108 || ns[0] < 24) continue;
      const mean = ns.reduce((a, b) => a + b, 0) / ns.length;
      let sc = Math.abs(mean - center) * (prev && prev.length ? 1.1 : 3);
      if (prev && prev.length) {
        for (const v of ns) sc += Math.min(...prev.map((p) => Math.abs(p - v)));
        for (const p of prev) sc += 0.5 * Math.min(...ns.map((v) => Math.abs(p - v)));
        sc += 0.4 * Math.abs(prev[prev.length - 1] - ns[ns.length - 1]);
      } else sc += i * 0.5;
      if (ns[ns.length - 1] - ns[ns.length - 2] === 1) sc += 4;
      if (ns[0] < 52 && ns[1] - ns[0] < 3) sc += 5;
      if (sc < bestScore) { bestScore = sc; best = ns; }
    }
  }
  let bass = null;
  if (opt.bass) { bass = 33 + mod12(chord.root - 33); while (best && bass >= best[0]) bass -= 12; }
  return { notes: best, bass, t: chord.t, f: chord.f, s: chord.s };
}

/* What tends to follow what: weights per degree, major-type and minor-type scales. */
const NEXT_MAJ = [[0, 2, 1, 5, 4, 5, 0], [1, 0, 1, 2, 6, 1, 1], [1, 2, 0, 4, 1, 5, 0], [4, 2, 1, 0, 5, 3, 0], [5, 1, 1, 3, 0, 5, 0], [2, 3, 1, 5, 3, 0, 0], [6, 0, 2, 0, 0, 1, 0]];
const NEXT_MIN = [[0, 1, 2, 4, 2, 5, 4], [2, 0, 0, 0, 6, 0, 0], [2, 0, 0, 3, 1, 5, 4], [5, 1, 1, 0, 3, 2, 3], [6, 0, 1, 2, 0, 4, 1], [2, 1, 4, 3, 2, 0, 5], [5, 0, 4, 2, 1, 4, 0]];
export const nextWeights = (scale, deg) => (isMinorish(scale) ? NEXT_MIN : NEXT_MAJ)[deg];

/* Notes that sound right over a chord, for the melody strip: its own notes, and scale notes that do not rub against them. */
export function soloNotes(chord, low, count) {
  const own = new Set(chord.tones.map((t) => mod12(chord.root + t))), safe = SCALES[chord.scale].iv.map((v) => mod12(chord.key + v)).filter((p) => !own.has(p) && !own.has(mod12(p - 1)) && !own.has(mod12(p + 1)));
  const out = []; for (let n = low; out.length < count; n++) { const p = mod12(n); if (own.has(p) || safe.includes(p)) out.push({ note: n, kind: p === chord.root ? 'root' : own.has(p) ? 'in' : '', name: pcName(p, chord.key, chord.scale) }); }
  return out;
}
