// Chord cards: presets, idea generator, rendering, MIDI file.
import { buildChord, voice } from './theory.js';
import { renderChord, bassRoot, RATES, ARPS, GROOVES, STROKES, SPREADS } from './patterns.js';
import { KITS, FILL, padNote, drumSwung } from './kits.js';

/* Vibes: voicing and playing defaults for the music the app is made for. */
export const VIBES = {
  lofi: { name: 'Lofi / neo-soul', rich: 9, spread: 'close', mode: 'strum', strum: 22, sound: 'ep', bpm: 78 },
  ambient: { name: 'Ambient / film', rich: 9, spread: 'wide', mode: 'play', sound: 'pad', bpm: 66 },
  hiphop: { name: 'Hiphop / trap / R&B', rich: 7, spread: 'close', mode: 'play', sound: 'keys', bpm: 142 },
  pop: { name: 'Pop / electronic', rich: 3, spread: 'open', mode: 'rhythm', rhythm: 'Tresillo', sound: 'pluck', bpm: 116 },
  indie: { name: 'Indie', rich: 3, spread: 'open', mode: 'strum', strum: 34, sound: 'guitar', bpm: 118 },
  altrock: { name: 'Alt rock', rich: 3, spread: 'wide', mode: 'rhythm', rhythm: 'Eighths', sound: 'organ', bpm: 132 },
  darkpop: { name: 'Dark pop', rich: 3, spread: 'close', mode: 'play', sound: 'pad', bpm: 98 },
};
/* degree[.mod+mod][*beats]; default 4 beats */
export const PRESETS = {
  lofi: [['Sunday smoke', 'major', '2 5 1 6'], ['Couch drift', 'major', '4 3.7 6 1.7'], ['Rain on tape', 'minor', '4 7 3 6'], ['Late bus', 'major', '4 4.min 3 6.7'], ['Two-chord nod', 'dorian', '1*8 4*8']],
  ambient: [['Slow fog', 'major', '1*8 4*8 6*8 4*8'], ['Moss cathedral', 'lydian', '1*8 2*8 1*8 7*8'], ['Far window', 'minor', '6*8 7*8 1*8 1.sus4*8'], ['Tide', 'major', '4*8 1*8 5.sus4*8 6*8']],
  hiphop: [['Basement', 'minor', '1*8 6*8'], ['Cold chain', 'harmonic', '1 4 5 1'], ['Half moon', 'minor', '1 6 4 5.min'], ['Night shift', 'phrygian', '1*8 2*4 7*4'], ['Velvet', 'major', '4 3 2 1']],
  pop: [['Big four', 'major', '1 5 6 4'], ['Lift', 'major', '6 4 1 5'], ['Skyline', 'major', '4 5 6 1'], ['Neon', 'minor', '1 6 3 7']],
  indie: [['Bedroom window', 'major', '1.maj7 3 4 4.min'], ['Bike home', 'major', '1 4 6 5'], ['Old jumper', 'mixolydian', '1 7 4 1'], ['Creek', 'major', '1 3.maj 4 4.min']],
  altrock: [['Static', 'minor', '1 3 7 4.maj'], ['Garage door', 'minor', '1 6 3 7'], ['Rust', 'mixolydian', '1 7 4 4'], ['Slow burn', 'minor', '1 1.sus4 6 7']],
  darkpop: [['Black glitter', 'minor', '1 6 4 5.maj'], ['Red room', 'harmonic', '1 6 1 5'], ['Mirror', 'minor', '6 7 1 1'], ['Wolf hour', 'phrygian', '1 2 1 7']],
};
export function parse(str, rich) {
  return str.split(' ').map((tok) => {
    const m = /^(\d)(?:\.([^*]+))?(?:\*(\d+))?$/.exec(tok);
    return { d: +m[1] - 1, m: m[2] ? m[2].split('+') : [], r: rich, b: +(m[3] || 4), lock: false };
  });
}
export const songBeats = (cards) => cards.reduce((a, c) => a + c.b, 0);
export const cardChord = (c, S) => buildChord(S.key, S.scale, c.d, c.m, c.r);
export function renderSong(cards, S, bpm) {
  let prev = null, at = 0; const events = [], marks = [];
  const vs = cards.map((c) => { const chord = cardChord(c, S), v = voice(chord, prev, S.voicing); prev = v.notes; return { chord, v }; });
  cards.forEach((c, i) => {
    const { chord, v } = vs[i], nx = vs[(i + 1) % vs.length].v;
    marks.push({ beat: at, end: at + c.b, chord, v, i });
    for (const e of renderChord(v, S.play, at, c.b, bpm, i, nx.bass === null ? null : bassRoot(nx))) events.push({ ...e, root: chord.root }); at += c.b;
  });
  events.sort((a, b) => a.beat - b.beat);
  return { events, marks, beats: at };
}

/* ---- tracks: a part is its chord cards plus solo, bass and drums ----
   Notes are { b beat, n semitones from the song's key, d beats, v }, so a new key moves them along. bass null follows the chords.
   Hits are { b, p pad, v }; dl is how long the drum loop is, and it repeats until the part ends. len is the length of a part without chords. */
export const TRACKS = ['chord', 'solo', 'bass', 'drum'], CH = { chord: 0, bass: 1, solo: 2, drum: 9 }, TRACK = { 0: 'chord', 1: 'bass', 2: 'solo', 9: 'drum' };
export const newPart = () => ({ solo: [], bass: null, drums: [], dl: 0, sw: 0, bt: -1, len: 16, name: '', fill: -1, fw: 'loop' });
export const newMix = () => Object.fromEntries(TRACKS.map((t) => [t, { v: 0.75, m: false, s: false }]));
export const hasNotes = (p) => !!p && (p.solo.length > 0 || !!p.bass?.length || p.drums.length > 0);
export const filled = (o, i) => o.songs[i].length > 0 || hasNotes(o.trk?.[i]);
export const partBeats = (cards, part) => songBeats(cards) || (hasNotes(part) ? part.len : 0);
export const keyBase = (k) => (k > 6 ? k - 12 : k);
export const heardTrack = (mix, t) => !mix || (!mix[t].m && (mix[t].s || !TRACKS.some((x) => mix[x].s)));
export const trackGain = (mix, t) => (mix ? (mix[t].v / 0.75) ** 1.5 : 1);
/* Whatever was saved, by any version: fill in what is missing, drop what makes no sense. */
/* How an arp, strum or rhythm was set, by any version. Songs from before In time keep playing as they were. */
function fitPlay(p) { if (!p || typeof p !== 'object') return; p.time ??= false; if (![0.25, 0.5, 1, 4].includes(p.start)) p.start = 0.25; if (!SPREADS.some(([v]) => v === p.over)) p.over = 0.125; if (!STROKES[p.strokes]) p.strokes = 'once'; if (!GROOVES[p.groove]) p.groove = 'even'; if (!RATES[p.rate]) p.rate = '1/8'; if (!ARPS.includes(p.arp)) p.arp = 'up'; }
export function fitSong(o) {
  fitPlay(o.play);
  const num = (x, a, b, d) => (typeof x === 'number' && x >= a && x <= b ? x : d), arr = (x) => (Array.isArray(x) ? x : []);
  const notes = (l) => arr(l).filter((e) => e && e.b >= 0 && e.b < 512 && e.d > 0 && Number.isInteger(e.n) && e.n > -13 && e.n < 128).map((e) => ({ b: e.b, n: e.n, d: Math.min(e.d, 64), v: num(e.v, 0.05, 1.2, 0.85) }));
  o.trk = Array.from({ length: 6 }, (_, i) => { const p = o.trk?.[i], q = newPart(); if (!p) return q; const drums = arr(p.drums).filter((e) => e && e.b >= 0 && e.b < 512 && Number.isInteger(e.p) && e.p >= 0 && e.p < 8).map((e) => ({ b: e.b, p: e.p, v: num(e.v, 0.05, 1.2, 0.85) })); return { solo: notes(p.solo), bass: Array.isArray(p.bass) ? notes(p.bass) : null, drums, dl: num(p.dl, 0.5, 512, drums.length ? 16 : 0), sw: num(p.sw, 0, 1, 0), bt: num(p.bt, -1, 2, -1), len: num(p.len, 1, 512, 16), name: typeof p.name === 'string' ? p.name.slice(0, 12) : '', fill: Number.isInteger(p.fill) && p.fill >= -1 && p.fill < FILL.length ? p.fill : 0, fw: p.fw === 'change' ? 'change' : 'loop' }; }); o.human = num(o.human, 0, 1, 0);
  o.order = arr(o.order).filter((x) => Number.isInteger(x) && x >= 0 && x < 6).slice(0, 64); o.whole = o.whole === true;
  const m = newMix(); for (const t of TRACKS) { const x = o.mix?.[t]; if (x) m[t] = { v: num(x.v, 0, 1, 0.75), m: x.m === true, s: x.s === true }; } o.mix = m; if (!KITS[o.kit]) o.kit = 'dusty'; return o;
}
/* The drum hits of a part, repeated to fill it. */
export function fullDrums(part, beats) { if (!part.dl || part.dl >= beats) return part.drums; const out = []; for (let a = 0; a < beats; a += part.dl) for (const h of part.drums) if (h.b < part.dl && a + h.b < beats) out.push({ ...h, b: a + h.b }); return out; }
export function bakeDrums(part, beats) { if (part.dl !== beats) { part.drums = part.dl && part.dl < beats ? fullDrums(part, beats) : part.drums; part.dl = Math.max(beats, part.dl); } }
export const partName = (o, i) => o.trk?.[i]?.name || String(i + 1);
/* A little looseness, the same every time, so what you hear is what the MIDI file holds. The band leans together, each player a bit on their own. */
const dice = (a, b) => { const x = Math.sin(a * 91.7 + b * 47.3 + 1.3) * 24634.6345; return (x - Math.floor(x)) * 2 - 1; }, LOOSE = { 0: 9, 1: 7, 2: 13, 9: 6 };
function humanize(r, S, bpm) {
  const h = S.human; if (!h) return; const ms = bpm / 60000, late = ['lofi', 'hiphop'].includes(S.vibe) ? 7 : 0, L = r.beats;
  for (const e of r.events) { const at = Math.round(e.beat * 8), k = e.ch === 9 ? e.note : e.ch, w = e.ch === 9 && e.note === 36 ? 0.4 : 1, t = (dice(at, 0) * 0.45 + dice(at, k + 1) * 0.55 * w) * LOOSE[e.ch] * 1.6 + (e.ch === 2 || (e.ch === 9 && e.note === 38) ? late : 0); const b = Math.max(0, Math.min(L - 0.03, e.beat + t * h * ms)); e.dur = Math.max(0.03, Math.min(e.dur, L - b)); e.beat = b; e.vel = Math.max(0.05, Math.min(1.1, e.vel * (1 + dice(at + e.note * 3, k + 7) * 0.17 * h))); }
}
/* change: another part comes next, so a fill that waits for that is played. */
export function renderPart(cards, part, S, bpm, change) {
  const r = renderSong(cards, S, bpm), k = keyBase(S.key); if (!part) return r; const L = r.beats = partBeats(cards, part); if (part.bass) r.events = r.events.filter((e) => e.ch !== 1);
  const rootAt = (b) => r.marks.find((m) => b >= m.beat && b < m.end)?.chord.root ?? S.key;
  for (const [list, ch] of [[part.solo, 2], [part.bass || [], 1]]) for (const e of list) if (e.b < L) r.events.push({ beat: e.b, dur: Math.min(e.d, L - e.b), note: Math.max(0, Math.min(127, e.n + k)), vel: e.v, ch, root: rootAt(e.b), src: e });
  const fi = part.fill < 0 ? 1 + (part.drums.length % 5) : part.fill, f = part.drums.length && fi > 0 && (change || (part.fill > 0 && part.fw === 'loop')) ? FILL[fi] : null, z = f && f.len < L ? L - f.len : L, long = part.dl >= L, put = (h, b, src) => r.events.push({ beat: b, dur: Math.min(0.2, L - b), note: padNote(h.p), vel: h.v, ch: 9, root: rootAt(h.b), src }); if (z < L) for (const h of f.hits) put(h, z + h.b);
  for (const h of fullDrums(part, L)) if (h.b < z - 0.01) { const b = drumSwung(h.b, part.sw); if (b < L) put(h, b, long ? h : undefined); }
  humanize(r, S, bpm); r.events.sort((a, b) => a.beat - b.beat); return r;
}
/* Parts one after the other. list: slot numbers. leave: something else is waiting to follow. */
export function renderList(list, S, bpm, leave) {
  const out = { events: [], marks: [], beats: 0, secs: [] };
  for (const [i, slot] of list.entries()) { const next = i + 1 < list.length ? list[i + 1] : leave ? -1 : S.loop === false ? slot : list[0], r = renderPart(S.songs[slot], S.trk?.[slot], S, bpm, next !== slot), at = out.beats; if (!r.beats) continue; for (const e of r.events) out.events.push({ ...e, beat: e.beat + at }); for (const m of r.marks) out.marks.push({ ...m, beat: m.beat + at, end: m.end + at, slot }); out.beats += r.beats; out.secs.push({ slot, beat: at, end: out.beats }); }
  return out;
}
/* Plays over a stretch of the progression: the new chord takes [a, b), the old ones keep what is left of them. */
export function stamp(cards, a, b, card) {
  const out = []; let at = 0, put = false; for (const c of cards) { const z = at + c.b; if (at < a) out.push({ ...c, b: Math.min(z, a) - at }); if (!put && z > a) { put = true; out.push({ ...card, b: b - a }); } if (z > b && at < b) out.push({ ...c, b: z - b }); else if (at >= b) out.push(c); at = z; } return out;
}
/* A new note on a one-voice track: what it covers goes. */
export function lay(list, note) { const a = note.b, z = a + note.d, out = []; for (const e of list) { if (e.b >= a - 0.001 && e.b < z - 0.02) continue; if (e.b < a && e.b + e.d > a) e.d = Math.max(0.05, a - e.b - 0.01); out.push(e); } out.push(note); return out.sort((x, y) => x.b - y.b); }

const vlq = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; };
const str = (s) => [...new TextEncoder().encode(s)];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (id, d) => [...str(id), ...u32(d.length), ...d];
/* Type-1 MIDI file: tempo track, chords on channel 1, bass on 2, solo on 3 (or all on 1), drums on 10. */
export function midiFile(song, bpm, split, name) {
  const PPQ = 480, us = Math.round(60000000 / bpm), end = Math.round(song.beats * PPQ);
  const track = (title, evs) => {
    const d = [0, 0xff, 3, ...vlq(str(title).length), ...str(title)]; let t = 0;
    evs.sort((a, b) => a.t - b.t || a.on - b.on);
    for (const e of evs) { d.push(...vlq(e.t - t), ...e.b); t = e.t; }
    d.push(...vlq(Math.max(0, end - t)), 0xff, 0x2f, 0); return chunk('MTrk', d);
  };
  const notes = (test, ch) => song.events.filter(test).flatMap((e) => {
    const a = Math.round(e.beat * PPQ), z = Math.min(end, Math.max(a + 1, Math.round((e.beat + e.dur) * PPQ)));
    return [{ t: a, on: 1, b: [0x90 | ch, e.note, Math.max(1, Math.min(127, Math.round(e.vel * 112)))] }, { t: z, on: 0, b: [0x80 | ch, e.note, 0] }];
  });
  const tempo = track(name, [{ t: 0, on: 0, b: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] }, { t: 0, on: 0, b: [0xff, 0x58, 4, 4, 2, 24, 8] }]);
  const tracks = [tempo];
  if (split) { tracks.push(track('Chords', notes((e) => e.ch === 0, 0))); const b = notes((e) => e.ch === 1, 1); if (b.length) tracks.push(track('Bass', b)); }
  else tracks.push(track('Chords', notes((e) => e.ch < 2, 0)));
  for (const [name, ch, to] of [['Solo', 2, split ? 2 : 0], ['Drums', 9, 9]]) { const l = notes((e) => e.ch === ch, to); if (l.length) tracks.push(track(name, l)); }
  return new Uint8Array([...chunk('MThd', [0, 1, 0, tracks.length, PPQ >> 8, PPQ & 255]), ...tracks.flat()]);
}
