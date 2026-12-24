import { SCALES, KEY_NAMES, buildChord, voice, soloNotes } from './theory.js';
import { WILD, suggest, colours, generate, carryOn, partB, dress, caught } from './suggest.js';
import { RATES, ARPS, GROOVES, STROKES, SPREADS, RHYTHMS, BASS, lined, stepped } from './patterns.js';
import { VIBES, PRESETS, songBeats, parse, cardChord, renderPart, renderList, midiFile, newPart, newMix, fitSong, filled, hasNotes, heardTrack, trackGain, TRACK } from './song.js';
import { KITS, VIBE_KIT, PADS, kitDefaults } from './kits.js';
import { Tracks, padBoard, NAMES } from './tracks.js';
import { Synth, SOUNDS, bounce } from './synth.js';
import { KNOBS, defaults } from './kobold.js';
import { knob } from './knob.js';
import { smogPanel } from './smogpanel.js';
import { PRESETS as SMOG } from './smoglin.js';
import { Link, fromMac, macAddress } from './link.js';
import { Performer } from './performer.js';
import { Scene } from './scene.js';
import { SKINS, setSkin } from './skins.js';
import { Solo } from './solo.js';

const $ = (id) => document.getElementById(id);
const pt = (e) => ({ x: e.clientX, y: e.clientY }), boxOf = (el) => el.getBoundingClientRect();
const pix = (s) => s.replace(/♭/g, 'b').replace(/♯/g, '#');     // the pixel fonts have no accidentals
const DEF = { key: 0, scale: 'major', rich: 7, voicing: { spread: 'close', inv: -1, oct: 0, bass: true }, play: { mode: 'play', rate: '1/8', arp: 'up', gate: 0.8, octs: 1, swing: 0, rhythm: 'Lazy push', strum: 24, strumDir: 'up', bassline: 'hold', time: true, start: 0.25, over: 0.125, strokes: 'once', groove: 'even' },
  sound: 'ep', volume: 0.8, phone: 'auto', velocity: 100, touch: true, split: true, bpm: 80, loop: true, follow: true, songFollow: true, ctl: 'stick', hold: false, hint: true, vibe: 'lofi', wild: WILD.lofi, tone: Object.fromEntries(Object.keys(KNOBS).map((id) => [id, defaults(id)])), smog: { v: [...SMOG[0].v], last: 0, mine: [] }, slot: 0, songs: [[], [], [], [], [], []], code: '', skin: 'workshop', solo: false, leadSound: 'same', mac: '', pair: '', back: false, lead: { level: 0.6, tone: Object.fromEntries(Object.keys(KNOBS).map((id) => [id, defaults(id)])), smog: { v: [...SMOG[0].v], last: 0 } }, lib: [], song: '', name: '', trk: Array.from({ length: 6 }, newPart), order: [], whole: false, mix: newMix(), kit: 'dusty', quant: 0.25, drum: { tone: {} }, keys: 'chords', strip: 'solo', line: false, metro: false, human: 0 };
const S = structuredClone(DEF);
try { const o = JSON.parse(localStorage.getItem('chordkobold') || '{}'); if (o.play) o.play.time ??= false; for (const k in o) if (k in S) S[k] = DEF[k] && typeof DEF[k] === 'object' && !Array.isArray(DEF[k]) ? { ...DEF[k], ...o[k] } : o[k]; } catch {}
fitSong(S); if (!(S.quant >= 0 && S.quant <= 1)) S.quant = 0.25; const cleanKits = (t) => Object.fromEntries(Object.entries(t || {}).filter(([k, v]) => KITS[k] && Array.isArray(v) && v.length === 8 && v.every((x) => x >= 0 && x <= 1))); S.drum = { tone: cleanKits(S.drum?.tone) };
for (const t of [S.tone, S.lead.tone ||= {}]) for (const id in KNOBS) if (t[id]?.length !== KNOBS[id].length) t[id] = defaults(id);
if (S.leadSound !== 'same' && !SOUNDS[S.leadSound]) S.leadSound = 'same'; if (S.lead.smog?.v?.length !== SMOG[0].v.length) S.lead.smog = structuredClone(DEF.lead.smog);
let saveT; const store = () => { clearTimeout(saveT); stash(); try { localStorage.setItem('chordkobold', JSON.stringify(S)); } catch { toast('Phone storage is full'); } keepSoon(); }, save = () => { clearTimeout(saveT); saveT = setTimeout(store, 200); };
/* Songs: S holds the open one, S.lib a copy of every one, the open one included. */
const SONG = ['key', 'scale', 'rich', 'voicing', 'play', 'sound', 'leadSound', 'bpm', 'vibe', 'wild', 'slot', 'songs', 'trk', 'order', 'whole', 'mix', 'kit', 'human'], newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const songBody = (o) => JSON.stringify(SONG.map((k) => o[k]).concat(o.name));
function stash() { const o = structuredClone({ id: S.song, name: S.name, ...Object.fromEntries(SONG.map((k) => [k, S[k]])) }), i = S.lib.findIndex((x) => x.id === S.song); if (i < 0) S.lib.push({ ...o, at: Date.now() }); else if (songBody(S.lib[i]) !== songBody(o)) S.lib[i] = { ...o, at: Date.now() }; }
const freeName = () => { for (let i = 1; ; i++) if (!S.lib.some((x) => x.name === `Song ${i}`)) return `Song ${i}`; };
if (!S.song) { S.song = newId(); S.name = freeName(); }
const q = new URLSearchParams(location.search).get('k'); if (q) { S.code = q.toUpperCase(); save(); }
{ const h = new URLSearchParams(location.hash.slice(1)), k = h.get('k'), m = macAddress(h.get('m')); if (k && m && location.hash !== S.pair) { S.code = k.toUpperCase().slice(0, 8); S.mac = m; S.pair = location.hash; save(); } }   // after #, so it is never sent to the web server; the icon keeps it, and a code typed later still counts

const synth = new Synth(); synth.sound = S.sound; synth.volume = S.volume; synth.smog = [...S.smog.v]; synth.tone = S.tone; synth.bpm = S.bpm; synth.drums.tone = S.drum.tone; synth.drums.id = S.kit;
const leadGain = () => synth.setMix(trackGain(S.mix, 'chord'), trackGain(S.mix, 'bass'), trackGain(S.mix, 'solo'), trackGain(S.mix, 'drum'), (S.lead.level / DEF.lead.level) ** 1.5), dressLead = () => { synth.lead.tone = S.lead.tone; synth.lead.setSmog([...S.lead.smog.v]); leadGain(); synth.setLead(S.leadSound); }; dressLead();
const scene = new Scene($('scene')); const dress12 = (id) => { setSkin(id); scene.setLook(id); }; dress12(S.skin);
const link = new Link({ state: linkState, daw: () => linkState(link.state), clock: (...a) => perf.clock(...a), saved: (n) => toast(n ? `On your Mac: ${n}` : 'The Mac could not save it'), have: (n) => { if (!n || !blankPhone()) return; if (S.back) toast('Your songs are on the Mac: Song, name, From Mac'); else link.raw({ t: 'songs' }); }, songs: songsBack });
/* The Mac keeps a copy of every song with chords in it. Only what changed since the last time is sent. */
let keepT, wasLinked = false; const onMac = new Map(); function keepSoon(now) { clearTimeout(keepT); if (now) keepSongs(); else keepT = setTimeout(keepSongs, 1500); }
const hasMusic = (o) => o.songs.some((_, i) => filled(o, i)), blankPhone = () => !S.lib.some(hasMusic);
function keepSongs() {
  if (!link?.linked || blankPhone()) return; const news = S.lib.filter((o) => onMac.get(o.id) !== o.at && hasMusic(o)), rest = { drum: S.drum, tone: S.tone, lead: S.lead, smog: S.smog, skin: S.skin, song: S.song }, r = JSON.stringify(rest); if (!news.length && onMac.get('') === r) return;
  const b64 = (r, o) => { let t = ''; for (const x of midiFile(r, o.bpm, S.split, o.name)) t += String.fromCharCode(x); return btoa(t); };
  const pack = (o) => ({ id: o.id, name: o.name, at: o.at, info: `${pix(KEY_NAMES[o.key])} ${SCALES[o.scale].name}, ${Math.round(o.bpm)} bpm`, doc: o, parts: [...(new Set(o.order).size > 1 ? [{ n: 0, chords: `Parts ${o.order.map((x) => x + 1).join(' ')}`, b64: b64(renderList(o.order, o, o.bpm), o) }] : []), ...o.songs.flatMap((c, i) => (filled(o, i) ? [{ n: i + 1, chords: c.map((x) => pix(cardChord(x, o).name)).join('  ') || 'Drums and notes', b64: b64(renderPart(c, o.trk?.[i], o, o.bpm), o) }] : []))] });
  for (let i = 0; i < Math.max(1, news.length); i += 10) link.raw({ t: 'keep', songs: news.slice(i, i + 10).map(pack), ...(i ? {} : { rest }) }); for (const o of news) onMac.set(o.id, o.at); onMac.set('', r);
}
function songsBack(doc) { try { const had = new Set(S.smog.mine.map((x) => JSON.stringify(x))), n = restoreFrom(JSON.stringify(doc), true); for (const x of doc.smog?.mine || []) if (!had.has(JSON.stringify(x)) && !S.smog.mine.some((y) => JSON.stringify(y) === JSON.stringify(x))) S.smog.mine.push(x); S.back = true; store(); toast(n ? `${n} song${n === 1 ? '' : 's'} back from the Mac` : 'Everything is here already'); } catch (e) { console.error(e); toast('The Mac sent something unreadable'); } }
const perf = new Performer(S, synth, link, {
  chord: (c, v) => showChord(c, v), note: (...a) => scene.note(...a), noteEnd: (ch, n, ms) => scene.noteEnd(ch, n, ms),
  transport: () => { drawTransport(); status(); }, beat: (b) => { if (b < 0) toast(`${-b}`); else if (b === 0) toast('Recording'); },
  mark: (m) => { nowCard = prop || m.slot === S.slot ? m.i : -1; showChord(m.chord, m.v, true); drawStrip(); const c = (prop ? prop.all : S.songs[m.slot])?.[m.i]; if (c) heard(c.d, c.m); }, list: () => tracks.list(), press: hush, take,
  recorded: (g) => { undoScale(); const p = S.trk[S.slot]; if (g.cards.length) S.songs[S.slot] = g.cards; if (g.hits.length) { p.drums = g.hits; p.dl = g.beats; p.bt = -1; } if (g.solo.length) p.solo = g.solo; if (g.bass.length) p.bass = g.bass; p.len = g.beats; sel = 0; save(); think(); drawBar(); const n = [g.cards.length && `${g.cards.length} chords`, g.hits.length && `${g.hits.length} hits`, (g.solo.length + g.bass.length) && `${g.solo.length + g.bass.length} notes`].filter(Boolean); toast(`Got ${n.join(', ')}`); if (panel) render(); },
});
window.ck = { S, perf, link, synth, get tips() { return tips; }, get cards() { return cards(); }, get prop() { return prop; }, get solo() { return solo; }, get tracks() { return tracks; }, restoreFrom, setSkin: dress12, scene, exportWav, bounce };
/* Something was played into the loop. One undo step for each time round. */
let passKey = ''; function take(slot, pass, fn) { const k = `${slot}:${pass}:${perf.song?.what}`; if (k !== passKey) { passKey = k; undoScale(slot); } fn(S.trk[slot]); save(); if (panel === 'song') softRender(); }
const OFF = { saving: 'saving a copy on this phone', ready: 'saved on this phone, works without Mac or wifi' }; let offline = 'saving';
let mods = [], cur = null, sel = 0, prop = null, nowCard = -1, panel = null; const undo = [];

/* ---------- display ---------- */
let toastT; function toast(t) { $('toast').textContent = pix(t); $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 1600); }
let onChord = null; function showChord(c) { if (c) { onChord = c; solo?.retune(); $('chord').textContent = pix(c.name); $('chord').classList.toggle('long', c.name.length > 8); $('sub').textContent = `${pix(c.roman)}  ${pix(KEY_NAMES[S.key])} ${SCALES[S.scale].name}`; } else if (!perf.tr.run) $('sub').textContent = `${pix(KEY_NAMES[S.key])} ${SCALES[S.scale].name}`; }
const solo = new Solo($('solo'), { chord: () => onChord?.key === S.key && onChord.scale === S.scale ? onChord : buildChord(S.key, S.scale, 0, [], S.rich), bass: () => S.strip === 'bass', oct: () => S.voicing.oct, low: () => (S.strip === 'bass' ? 28 : 60 + 12 * S.voicing.oct), line: () => S.line, pace: (x) => (x < 0.33 ? 1 : x < 0.7 ? 0.5 : 0.25), clock: () => ({ run: perf.tr.run, beat: (ms) => perf.beatAt(ms), ms: (b) => perf.timeAt(b), len: 60000 / S.bpm }), touch: () => S.touch, play: (n, v, ms) => { hush(); perf.root = solo.root; perf.melody(n, v, S.strip === 'bass' ? 1 : 2, ms); }, unlock: () => synth.unlock() });
function showSolo() { $('solo').hidden = !S.solo; $('btnSolo').setAttribute('aria-pressed', S.solo); $('btnBass').hidden = !S.solo; $('btnBass').setAttribute('aria-pressed', S.strip === 'bass'); $('btnLine').hidden = !S.solo; $('btnLine').setAttribute('aria-pressed', S.line); document.querySelector('.tv').classList.toggle('solo-on', S.solo); if (S.solo) solo.retune(); else solo.lift(); }
const LINK = { off: '', nocode: 'phone only', searching: 'looking for Mac', linked: 'Mac linked', badcode: 'wrong code' };
function linkState(s) { if (s === 'linked' && !wasLinked) { onMac.clear(); setTimeout(keepSoon, 0); } wasLinked = s === 'linked'; $('linkline').textContent = s === 'linked' && link.daw ? `${link.daw} plays` : LINK[s]; $('linkline').className = s === 'linked' ? 'on' : s === 'badcode' ? 'bad' : ''; audible(); if (panel === 'setup') softRender(); }
function status() { synth.setBpm(perf.tr.bpm); scene.setTempo(perf.tr.bpm); $('tempo').textContent = `${Math.round(S.bpm * 10) / 10} bpm${perf.tr.ext ? ' Logic' : ''}${S.voicing.oct ? `  oct${S.voicing.oct > 0 ? '+' : ''}${S.voicing.oct}` : ''}`; if (panel === 'mode' && !document.activeElement?.matches('input')) softRender(); }
function audible() { if (testing) return; synth.audible = S.phone === 'on' || (S.phone === 'auto' && !(link.linked && link.daw)); if (!synth.audible) synth.allOff(); synth.applyVolume(); }
function drawTransport() { $('btnPlay').classList.toggle('on', perf.tr.run && !perf.rec); $('btnRec').classList.toggle('on', !!perf.rec || perf.arm); $('loop').hidden = !perf.song; $('loop').classList.toggle('arm', perf.arm); document.querySelector('.sv-play')?.classList.toggle('on', perf.tr.run && !perf.rec); document.querySelector('.sv-rec')?.classList.toggle('on', !!perf.rec || perf.arm); if (perf.song) turn(); if (!perf.song) { nowCard = -1; drawStrip(); } }

/* The thin line over the keys shows where the loop is. It runs only while something plays. */
let turning = false, segs = ''; function turn() { if (turning) return; turning = true; requestAnimationFrame(function f() { if (!perf.song) { turning = false; tracks.tick(); return; } requestAnimationFrame(f); const w = perf.where(), L = $('loop'); if (!w) return; const k = w.secs?.length > 1 ? w.secs.map((x) => x.beat / w.beats).join() : ''; if (k !== segs) { segs = k; L.querySelectorAll('u').forEach((u) => u.remove()); if (k) for (const x of k.split(',').slice(1)) { const u = el('u'); u.style.left = x * 100 + '%'; L.append(u); } } L.firstChild.style.transform = `scaleX(${w.beat < 0 && w.abs < 0 ? 0 : w.all / w.beats})`; if (panel === 'song') tracks.tick(); }); }
/* ---------- chord keys ---------- */
const padEls = [];
function buildPads() {
  [4, 5, 6, 0, 1, 2, 3].forEach((d, i) => {
    const b = document.createElement('button'); b.className = 'cap pad' + (i < 3 ? ' top' : ''); b.innerHTML = '<i class="tags"></i><b></b><small></small>'; padEls[d] = b; $('pads').append(b);
  });
  for (let i = 0; i < 3; i++) { const b = document.createElement('button'); b.className = 'cap spice'; b.style.gridColumn = `${1 + i * 4} / span 4`; b.innerHTML = '<b></b><small></small>'; padEls[7 + i] = b; $('pads').append(b); }
  /* The whole area is one surface: gaps belong to the nearest key, and a finger can slide from chord to chord. */
  const P = $('pads'); let box = null; const measure = () => (box = padEls.map((b) => { const x = b.offsetLeft, y = b.offsetTop; return [x, y, x + b.offsetWidth, y + b.offsetHeight]; }));
  addEventListener('resize', () => { box = null; });
  const far = (r, x, y) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3]));
  const at = (e) => { const r = boxOf(P), q = pt(e); return [q.x - r.left + P.offsetLeft, q.y - r.top + P.offsetTop]; };
  const near = (x, y) => (box || measure()).reduce((a, r, d) => (far(r, x, y) < far(box[a], x, y) ? d : a), 0);
  P.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { P.setPointerCapture(e.pointerId); } catch {}
    box = null; const [x, y] = at(e), d = near(x, y), r = box[d];
    if (S.touch) S.velocity = Math.round(72 + 48 * Math.min(1, Math.max(0, (y - r[1]) / (r[3] - r[1])))); down(d, e.pointerId);
  });
  P.addEventListener('pointermove', (e) => {
    if (!cur || cur.id !== e.pointerId) return; const [x, y] = at(e); if (far((box || measure())[cur.d], x, y) < 7) return;   // a little stickiness, so a shaky thumb does not flicker
    const d = near(x, y); if (d !== cur.d) down(d, e.pointerId);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) P.addEventListener(ev, (e) => up(e.pointerId));
}
/* k is the key: 0..6 the scale's chords, 7..9 the Spice keys, whose chord changes. */
const specOf = (k) => (k < 7 ? k : tips.spice[k - 7]?.d ?? 0);
function down(k, id) {
  synth.unlock(); const again = S.hold && cur && cur.id === null && cur.d === k && cur.spec === specOf(k);
  if (again) { cur = null; perf.release(); return think(); }
  const now = performance.now(), spec = specOf(k); ended(now); cur = { d: k, id, spec }; perf.press(spec, mods);
  played.push({ d: spec, m: [...mods], t: now, end: 0 }); if (played.length > 64) played.shift(); heard(spec, mods);
}
function up(id) { if (!cur || cur.id !== id) return; ended(performance.now()); if (S.hold) cur.id = null; else { cur = null; perf.release(); } think(); }
const ended = (t) => { const p = played[played.length - 1]; if (p && !p.end) p.end = t; };

/* ---------- ideas: what next, how to colour it ---------- */
const played = [], hist = []; let tips = { next: [], spice: [] }, good = [];
const ctx = () => ({ scale: S.scale, vibe: S.vibe, wild: S.wild, rich: S.rich });
function heard(d, m) { hist.push({ d, m: [...m] }); if (hist.length > 32) hist.shift(); think(); }
function think() {
  const t = suggest(hist, ctx()); if (cur && cur.id !== null && cur.d > 6) t.spice = tips.spice; tips = t;      // a Spice key never changes under the finger
  good = (cur ? colours(cur.spec, hist[hist.length - 2], ctx()) : tips.next[0]?.cols || []).map((c) => c.m); lightColours(); paintPads();
}
function paintPads() {
  padEls.forEach((b, k) => {
    const sp = k > 6 ? tips.spice[k - 7] : null; b.classList.toggle('down', !!cur && cur.d === k && (k < 7 || cur.spec === sp?.d)); if (k > 6 && !sp) return;
    const c = buildChord(S.key, S.scale, k < 7 ? k : sp.d, mods, S.rich), nm = pix(c.name), tx = b.querySelector('b'), sm = b.querySelector('small'); tx.textContent = nm;
    if (k > 6) { tx.style.fontSize = nm.length > 7 ? '21px' : ''; sm.textContent = mods.length ? pix(c.roman) : `${sp.mood} > ${pix(buildChord(S.key, S.scale, sp.to, [], 3).name)}`; return; }
    tx.style.fontSize = nm.length > 8 ? '23px' : nm.length > 5 ? '29px' : '';
    const at = S.hint && !(cur && cur.d === k) ? tips.next.findIndex((n) => n.d === k) : -1, tip = tips.next[at];
    b.dataset.hint = at < 0 ? '' : at + 1; b.firstChild.textContent = tip ? tip.cols.map((x) => x.label).join(' ') : ''; sm.textContent = tip && !mods.length ? `${c.roman} ${tip.mood}` : c.roman;
  });
}
function lightColours() { document.querySelectorAll('#color [data-m]').forEach((e) => { const m = e.dataset.m; e.classList.toggle('good', S.hint && good.some((g) => g === m || (g === 'flip' && (m === 'min' || m === 'maj') && m === flipTo()))); }); }
function flipTo() { const d = cur ? cur.spec : tips.next[0]?.d ?? 0; return buildChord(0, S.scale, d, ['flip'], 3).t === 3 ? 'min' : 'maj'; }
function setMods(m) {
  if (m.join() === mods.join()) return; mods = m;
  if (cur && (cur.id !== null || m.length)) { perf.recolor(m); if (m.length) { const p = played[played.length - 1]; if (p) p.m = [...m]; if (hist.length) hist[hist.length - 1].m = [...m]; } return think(); }
  paintPads();
}
function catchIt() {
  const c = caught(played, S.bpm, perf.tr.run).map((x) => ({ ...x, r: S.rich, lock: false })); if (c.length < 2) return toast('Play a few chords first');
  if (cards().length) { const free = S.songs.findIndex((s) => !s.length); if (free >= 0) S.slot = free; }
  setCards(c); sel = 0; played.length = 0; prop = null; panel = 'song'; tracks.lane = 'chord'; tracks.fresh(); render(); drawBar(); toast(`Caught ${c.length} chords in part ${S.slot + 1}`);
}

/* ---------- colour control ---------- */
const DIRS = [['flip', 'min/maj'], ['7', '7'], ['maj7', 'maj7'], ['9', '9'], ['sus4', 'sus4'], ['6', '6'], ['dim', 'dim'], ['aug', 'aug']];
const GRID = [['7', 1], ['min'], ['9', 1], ['maj'], null, ['sus4'], ['dim', 1], ['maj7'], ['6', 1]];
function buildColor() {
  const box = $('color'); box.innerHTML = ''; queueMicrotask(lightColours);
  if (S.ctl === 'stick') {
    const s = document.createElement('div'); s.className = 'stick'; s.innerHTML = '<div class="ring"></div>'; const labs = DIRS.map(([, t], i) => { const e = document.createElement('span'), a = (i * Math.PI) / 4; e.textContent = t; e.dataset.m = DIRS[i][0]; e.style.left = 50 + Math.sin(a) * 39 + '%'; e.style.top = 50 - Math.cos(a) * 41 + '%'; s.append(e); return e; });
    const k = document.createElement('div'); k.className = 'knob'; s.append(k); box.append(s); let id = null;
    const move = (e) => {
      const r = boxOf(s), q = pt(e), R = r.width / 2; let x = (q.x - r.left) / R - 1, y = (q.y - r.top) / R - 1; const m = Math.hypot(x, y), c = Math.min(1, 0.52 / (m || 1)); k.style.transform = `translate(${x * c * R}px,${y * c * R}px)`;
      const i = m < 0.3 ? -1 : Math.round((Math.atan2(x, -y) / Math.PI) * 4 + 8) % 8; labs.forEach((l, j) => l.classList.toggle('on', j === i)); setMods(i < 0 ? [] : [DIRS[i][0]]);
    };
    s.addEventListener('pointerdown', (e) => { e.preventDefault(); synth.unlock(); id = e.pointerId; s.setPointerCapture?.(id); move(e); });
    s.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    for (const ev of ['pointerup', 'pointercancel']) s.addEventListener(ev, (e) => { if (e.pointerId !== id) return; id = null; k.style.transform = ''; labs.forEach((l) => l.classList.remove('on')); setMods([]); });
  } else {
    const p = document.createElement('div'); p.className = 'dpad'; const cells = GRID.map((g) => { const e = document.createElement(g ? 'b' : 'i'); if (g) { e.textContent = e.dataset.m = g[0]; if (g[1]) e.className = 'c'; } p.append(e); return e; }); box.append(p);
    const pts = new Map(), calc = () => {               // a thumb on the edge between two keys presses both
      const on = new Set(); for (const [x, y] of pts.values()) GRID.forEach((g, i) => { if (!g) return; const cx = (i % 3) + 0.5, cy = Math.floor(i / 3) + 0.5; if (Math.abs(x - cx) < 0.64 && Math.abs(y - cy) < 0.64) on.add(g[0]); });
      cells.forEach((c, i) => GRID[i] && c.classList.toggle('on', on.has(GRID[i][0]))); setMods([...on].sort());
    };
    const at = (e) => { const r = boxOf(p), q = pt(e); pts.set(e.pointerId, [((q.x - r.left) / r.width) * 3, ((q.y - r.top) / r.height) * 3]); calc(); };
    p.addEventListener('pointerdown', (e) => { e.preventDefault(); synth.unlock(); p.setPointerCapture?.(e.pointerId); at(e); }); p.addEventListener('pointermove', (e) => pts.has(e.pointerId) && at(e));
    for (const ev of ['pointerup', 'pointercancel']) p.addEventListener(ev, (e) => { pts.delete(e.pointerId); calc(); });
  }
}

/* ---------- panels ---------- */
const TABS = [['key', 'Key', '#4f7d86', () => `${pix(KEY_NAMES[S.key])} ${SCALES[S.scale].name}`], ['vibe', 'Vibe', '#6b5288', () => VIBES[S.vibe].name.split(' /')[0]], ['mode', 'Mode', '#8a6a34', () => S.play.mode], ['sound', 'Sound', '#96526a', () => (S.sound === 'chamber' ? 'Orch.' : SOUNDS[S.sound])], ['song', 'Song', '#56733c', () => S.name], ['setup', 'Setup', '#565443', () => S.ctl]];
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function opt(text, on, fn, cls = '') { const b = el('button', 'opt ' + cls + (on ? ' on' : ''), text); press(b, fn, cls.includes('share')); if (on !== undefined && on !== null) b.setAttribute('aria-pressed', !!on); return b; }
function row(label, ...kids) { const r = el('div', 'row'); if (label) r.append(el('span', 'lab', label)); r.append(...kids); return r; }
function choice(label, list, get, set) { return row(label, ...list.map(([v, t]) => opt(t, get() === v, () => { set(v); changed(); }))); }
function slider(label, min, max, stepV, get, set, fmt, quietly) { const i = el('input'); Object.assign(i, { type: 'range', min, max, step: stepV, value: get() }); i.setAttribute('aria-label', label); const v = el('span', 'val', fmt(get())); i.oninput = () => { set(+i.value); v.textContent = fmt(+i.value); if (!quietly) changed(true); }; return row(label, i, v); }
function grid(n, kids) { const g = el('div', 'grid'); g.style.gridTemplateColumns = `repeat(${n}, minmax(0,1fr))`; g.append(...kids); return g; }
function changed(light) { save(); if (!prop) perf.refresh(); think(); solo.retune(); drawBar(); showChord(null); if (!light) render(); }
function drawBar() { $('bar').querySelectorAll('button').forEach((b, i) => { b.children[1].textContent = TABS[i][3](); b.setAttribute('aria-expanded', isOpen(TABS[i][0])); }); }
/* Redraws that the user did not ask for wait until no finger is on the glass, or a slider would be replaced under the thumb. */
let fingers = 0, stale = false;
function softRender() { if (fingers) stale = true; else render(); }
const count = (e) => { fingers = e.touches.length; if (!fingers && stale) setTimeout(() => { if (!fingers && stale) { stale = false; render(); } }, 60); };
for (const ev of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(ev, count, { capture: true, passive: true });
/* iOS sends no click while another finger is down, so the hardware keys act on touch-down. detail 0 is a keyboard or scripted click. */
function tap(b, fn) { b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); b.classList.add('down'); synth.unlock(); fn(); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => b.classList.remove('down')); b.addEventListener('click', (e) => { if (e.detail === 0) { synth.unlock(); fn(); } }); }
/* Panel buttons act when the finger lifts and forgive a small slip; scrolling the panel cancels them. The share sheet needs a true click. */
function press(b, fn, click) {
  const go = () => { synth.unlock(); fn(); }; if (click) { b.onclick = go; return; }
  let from = null; b.addEventListener('pointerdown', (e) => { if (!e.button) from = [e.clientX, e.clientY]; }); b.addEventListener('pointercancel', () => { from = null; });
  b.addEventListener('pointerup', (e) => { const f = from; from = null; if (f && Math.hypot(e.clientX - f[0], e.clientY - f[1]) < 18) go(); });
  b.addEventListener('touchend', (e) => { count(e); synth.unlock(); if (e.cancelable) e.preventDefault(); });   // the button may already be redrawn, so the page will not see this
  b.addEventListener('click', (e) => { if (e.detail === 0) go(); });
}
const isOpen = (id) => panel === id || (panel === 'smog' && id === 'sound') || (panel === 'songs' && id === 'song') || (panel === 'looks' && id === 'setup');
function showKeys() { const d = S.keys === 'drums'; $('pads').style.visibility = panel || d ? 'hidden' : ''; $('drums').hidden = !d; $('drums').style.visibility = panel ? 'hidden' : ''; $('btnDrum').setAttribute('aria-pressed', d); if (d) synth.drums.need(); }
function open(id) { if (id === 'song') { tracks.lane = null; tracks.kitView = tracks.partView = false; tracks.fresh(); } testOff(); if (prop) { prop = null; perf.stop(); } panel = panel === id && id !== 'song' ? null : id; render(); drawBar(); }
function shut() { testOff(); if (prop) { prop = null; perf.stop(); } panel = null; render(); drawBar(); }
function render() {
  const p = $('panel'), top = p.scrollTop, sx = p.querySelector('.strip')?.scrollLeft; p.hidden = !panel; showKeys(); p.className = 'panel ' + (panel || ''); p.innerHTML = ''; if (panel) { p.append(...PANELS[panel]()); p.scrollTop = top; const s = p.querySelector('.strip'); if (s && sx) s.scrollLeft = sx; }
}
const toggle = (label, get, set) => choice(label, [[true, 'On'], [false, 'Off']], get, set);
const PANELS = {
  key: () => [grid(6, KEY_NAMES.map((n, i) => opt(pix(n), S.key === i, () => { S.key = i; changed(); }))), grid(4, Object.entries(SCALES).map(([id, s]) => opt(s.name, S.scale === id, () => { S.scale = id; changed(); })))],
  vibe: () => [grid(4, Object.entries(VIBES).map(([id, v]) => opt(v.name.replace('Hiphop / trap / R&B', 'Hiphop / R&B').replace('Lofi / neo-soul', 'Lofi / soul').replace('Pop / electronic', 'Pop / elec.'), S.vibe === id, () => setVibe(id)))),
    slider('Ideas', 0, 1, 0.05, () => S.wild, (v) => { S.wild = v; }, (v) => (v < 0.2 ? 'safe' : v < 0.4 ? 'mild' : v < 0.6 ? 'spicy' : v < 0.8 ? 'bold' : 'wild')),
    choice('Chords', [[3, 'Triads'], [7, '7ths'], [9, '9ths']], () => S.rich, (v) => { S.rich = v; }), choice('Spread', [['close', 'Close'], ['open', 'Open'], ['wide', 'Wide']], () => S.voicing.spread, (v) => { S.voicing.spread = v; }),
    choice('Inversion', [[-1, 'Auto'], [0, 'Root'], [1, '1st'], [2, '2nd'], [3, '3rd']], () => S.voicing.inv, (v) => { S.voicing.inv = v; }), toggle('Bass note', () => S.voicing.bass, (v) => { S.voicing.bass = v; })],
  mode: () => {
    const P = S.play, out = [choice('', [['play', 'Play'], ['strum', 'Strum'], ['arp', 'Arp'], ['rhythm', 'Rhythm']], () => P.mode, (v) => { perf.release(); cur = null; P.mode = v; })];
    const redo = (fn) => (v) => { perf.release(); cur = null; fn(v); }, many = (label, list, get, set, cols = 4) => [el('p', '', label), grid(cols, list.map(([v, t]) => opt(t, get() === v, () => { set(v); changed(); })))];
    if (P.mode !== 'play') { const r = choice('In time', [[true, 'On'], [false, 'Off']], () => P.time, redo((v) => { P.time = v; })); if (P.time) r.append(el('i', 'brk'), el('span', 'lab', 'Starts on'), ...[[0.25, '1/16'], [0.5, '1/8'], [1, '1/4'], [4, 'Bar']].map(([v, t]) => opt(t, P.start === v, () => { redo(() => { P.start = v; })(); changed(); }))); r.classList.add('time'); out.push(r); }
    if (P.mode === 'strum') out.push(...many('Strokes', Object.entries(STROKES).map(([k, [n]]) => [k, n]), () => P.strokes, redo((v) => { P.strokes = v; })), P.time ? choice('Spread', SPREADS, () => P.over, (v) => { P.over = v; }) : slider('Speed', 5, 90, 1, () => P.strum, (v) => { P.strum = v; }, (v) => v + ' ms'));
    if (P.mode === 'strum' && P.strokes === 'once') out.push(choice('Direction', [['up', 'Up'], ['down', 'Down'], ['alt', 'Both']], () => P.strumDir, (v) => { P.strumDir = v; }));
    if (P.mode === 'arp') out.push(choice('Rate', Object.keys(RATES).map((a) => [a, a]), () => P.rate, redo((v) => { P.rate = v; })), ...many('Pattern', ARPS.map((a) => [a, a]), () => P.arp, (v) => { P.arp = v; }), ...many('Groove', Object.entries(GROOVES).map(([k, [n]]) => [k, n]), () => P.groove, (v) => { P.groove = v; }, 3), choice('Octaves', [[1, '1'], [2, '2'], [3, '3']], () => P.octs, (v) => { P.octs = v; }), slider('Length', 0.2, 1, 0.05, () => P.gate, (v) => { P.gate = v; }, (v) => Math.round(v * 100) + '%'));
    if (P.mode === 'rhythm') out.push(grid(4, Object.keys(RHYTHMS).map((r) => opt(r, P.rhythm === r, () => { P.rhythm = r; changed(); }))));
    const L = S.voicing.bass ? P.bassline : ''; out.push(el('p', '', 'Bass line'), grid(4, Object.entries(BASS).map(([id, [n]]) => opt(n, L === id, () => { perf.release(); cur = null; S.voicing.bass = true; P.bassline = id; changed(); }))));
    if (stepped(P) || lined(P)) out.push(slider('Swing', 0, 0.7, 0.05, () => P.swing, (v) => { P.swing = v; }, (v) => Math.round(v * 100) + '%'));
    if (perf.tr.ext) out.push(row('Tempo', el('span', '', `${S.bpm} from Logic`)));
    else out.push(slider('Tempo', 50, 180, 1, () => S.bpm, (v) => { S.bpm = v; perf.setBpm(v); status(); }, (v) => String(Math.round(v))));
    return out;
  },
  sound: () => [soundGrid(Object.entries(SOUNDS).map(([id, n]) => opt(n, (forSolo ? S.leadSound : S.sound) === id, () => { if (forSolo) { S.leadSound = id; synth.setLead(id); } else { S.sound = id; synth.setSound(id); } if (id === 'smog') panel = 'smog'; changed(); listen(); }))), ...tonePanel()],
  smog: () => smogPanel(forSolo ? soloSmog : S.smog, { press, toast, set: (v) => { (forSolo ? synth.lead : synth).setSmog([...v]); save(); }, listen, test: testKey, back: () => { panel = 'sound'; render(); drawBar(); }, note: quiet }),
  song: () => (prop ? propPanel() : tracks.panel()), songs: songsPanel,
  looks: () => [row('', el('b', 'tone-name', 'Style'), opt('Back', null, () => { panel = 'setup'; render(); }, 'fix')), (() => { const g = el('div', 'look-grid'); g.append(...Object.entries(SKINS).map(([id, k]) => { const b = el('button', 'look' + (S.skin === id ? ' on' : '')), i = el('i'); i.style.background = k.sw[0]; for (const c of [1, 1, 2, 3]) { const u = el('u'); u.style.background = k.sw[c]; i.append(u); } b.append(i, el('span', '', k.name)); b.setAttribute('aria-pressed', S.skin === id); press(b, () => { S.skin = id; dress12(id); save(); render(); }); return b; })); return g; })()],
  setup: () => {
    const code = el('input', 'code'); Object.assign(code, { value: S.code, maxLength: 8, placeholder: 'code', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false }); code.setAttribute('aria-label', 'Link code');
    const mac = el('input', 'code mac'); Object.assign(mac, { value: S.mac.replace('.local', ''), maxLength: 70, placeholder: 'mac name', autocapitalize: 'none', autocomplete: 'off', spellcheck: false }); mac.setAttribute('aria-label', 'Mac name');
    return [row('Style', opt(SKINS[S.skin]?.name || 'Workshop', null, () => { panel = 'looks'; render(); })), slider('Volume', 0, 1, 0.01, () => S.volume, (v) => { S.volume = synth.volume = v; synth.applyVolume(); }, (v) => Math.round(v * 100) + '%'),
      choice('Phone', [['auto', 'Auto'], ['on', 'Always'], ['off', 'Silent']], () => S.phone, (v) => { S.phone = v; audible(); }), el('p', '', 'Auto: the phone goes quiet while Logic is open on the linked Mac.'), ...(fromMac ? [] : [row('Mac name', mac)]), row(fromMac ? 'Mac' : 'Mac code', code, opt('Link', null, () => { S.code = code.value.trim().toUpperCase(); if (!fromMac) { S.mac = macAddress(mac.value); if (mac.value.trim() && !S.mac) toast('That is not a Mac name'); } save(); link.start(S.code, S.mac); }, 'fix go')), row('Link', el('span', '', link.linked ? `linked, ${Math.round(link.rtt / 2)} ms` : LINK[link.state])), row('Offline', el('span', 'offline', OFF[offline] || offline)), ...(fromMac ? [el('p', '', 'This copy comes from the Mac. There is a new one that opens anywhere: scan the code in the Mac app.')] : []),
      choice('Colour', [['stick', 'Joystick'], ['pad', 'D-pad']], () => S.ctl, (v) => { S.ctl = v; setMods([]); buildColor(); }), choice('Bass', [[true, 'MIDI ch 2'], [false, 'With chords']], () => S.split, (v) => { perf.panic(); S.split = v; }),
      choice('Velocity', [[true, 'Low on key = loud'], [false, 'Fixed']], () => S.touch, (v) => { S.touch = v; S.velocity = 100; }), toggle('Tempo sync', () => S.follow, (v) => { S.follow = v; }), choice('Logic play', [[true, 'Starts song'], [false, 'Clock only']], () => S.songFollow, (v) => { S.songFollow = v; }),
      toggle('Next hint', () => S.hint, (v) => { S.hint = v; }), row('', opt('Stop all notes', null, () => { cur = null; solo.lift(); perf.panic(); think(); }, 'warn'))];
  },
};
/* The knobs of the chosen sound. Every sound remembers its own. Most act on ringing notes; those that shape the stroke itself act on the next one. */
const quiet = () => (synth.audible ? '' : S.phone === 'off' ? 'The phone is silent: Setup > Phone.' : `${link.daw} plays, so the phone is quiet. To hear it here: Setup > Phone > Always.`);
const soundGrid = (list) => { const g = grid(5, list); g.style.gridTemplateColumns = ''; g.classList.add('sounds'); return g; };   // the columns are the style sheet's, so turning the phone is enough
let forSolo = false; const soloSmog = { get v() { return S.lead.smog.v; }, get last() { return S.lead.smog.last; }, set last(x) { S.lead.smog.last = x; }, get mine() { return S.smog.mine; } };   // own settings, one shared list of saved sounds
function tonePanel() {
  const id = forSolo ? S.leadSound : S.sound, note = quiet(), out = note ? [el('p', '', note)] : [], who = (t, solo) => opt(t, forSolo === solo, () => { forSolo = solo; render(); }, 'fix who'), head = row('', who('Chords', false), who('Solo', true)); head.classList.add('tone-head'); head.append(testKey());
  if (forSolo) { head.append(opt('As chords', id === 'same', () => { S.leadSound = 'same'; synth.setLead('same'); changed(); listen(); }, 'fix')); if (id !== 'same') { const l = slider('Level', 0, 1, 0.01, () => S.lead.level, (x) => { S.lead.level = x; leadGain(); }, (x) => Math.round(x * 100) + '%'); l.className = 'level'; l.querySelector('input').onchange = listen; head.append(l); } }
  else head.append(el('b', 'tone-name', SOUNDS[id]));
  if (id === 'same') return [head, el('p', '', "The solo plays with the chords' sound. Pick a sound above to give it its own."), ...out];
  if (id === 'smog') return [head, opt('Open the Smoglin panel', null, () => { panel = 'smog'; render(); }, 'fix go'), ...out];
  const v = (forSolo ? S.lead.tone : S.tone)[id], base = defaults(id), paint = [], send = () => { (forSolo ? synth.lead : synth).setTone(); save(); reset.disabled = v.every((x, i) => x === base[i]); };
  const reset = opt('Reset', null, () => { base.forEach((x, i) => { v[i] = x; }); send(); paint.forEach((f) => f()); listen(); }, 'fix'); reset.disabled = v.every((x, i) => x === base[i]);
  const g = el('div', 'tone'); KNOBS[id].forEach(([name], i) => { const [k, p] = knob(name, '', { get: () => v[i], set: (x) => { v[i] = x; send(); }, base: () => base[i], done: (m) => { if (m) listen(); } }); paint.push(p); p(); g.append(k); });
  head.append(reset); return [head, g, ...out];
}
function setVibe(id) { const v = VIBES[id]; perf.release(); cur = null; S.vibe = id; S.wild = WILD[id]; S.rich = v.rich; S.voicing.spread = v.spread; Object.assign(S.play, { mode: v.mode }, v.strum && { strum: v.strum }, v.rhythm && { rhythm: v.rhythm }); if (S.sound !== 'smog') { S.sound = v.sound; synth.setSound(v.sound); } scene.setVibe(id); if (!S.trk.some((t) => t.drums.length)) { S.kit = VIBE_KIT[id]; synth.drums.setKit(S.kit); board.paint(); } if (!perf.tr.ext) { S.bpm = v.bpm; perf.setBpm(v.bpm); } changed(); status(); }

/* ---------- song ---------- */
const cards = () => S.songs[S.slot];
function setCards(c, keepUndo) { if (!keepUndo) undoScale(); S.songs[S.slot] = c; sel = Math.max(0, Math.min(sel, c.length - 1)); if (c.length) S.trk[S.slot].len = songBeats(c); if (!prop) perf.refresh(); save(); if (panel === 'song') render(); }
function edit(fn) { const c = structuredClone(cards()); fn(c); setCards(c); }
/* A short chord on the phone only, to hear a sound while its panel covers the keys. */
let lisT, lisN = []; function hush() { clearTimeout(lisT); for (const [c, x] of lisN) synth.off(c, x, performance.now()); lisN = []; }
function listen() { if (testing || perf.live || perf.tr.run || !synth.audible) return; hush(); synth.unlock(); if (forSolo) { const c = buildChord(S.key, S.scale, 0, [], S.rich), n = soloNotes(c, 64 + 12 * S.voicing.oct, 11)[3].note; lisN = [[2, n]]; synth.on(2, n, 0.85, performance.now()); lisT = setTimeout(hush, 900); return; } const v = voice(buildChord(S.key, S.scale, 0, [], S.rich), null, S.voicing), t = performance.now(); lisN = [...v.notes.map((x) => [0, x]), ...(v.bass != null ? [[1, v.bass]] : [])]; for (const [c, x] of lisN) synth.on(c, x, 0.8, t); lisT = setTimeout(hush, 900); }
/* The I chord, or the solo's sound, to try while its knobs move. Hold it, or tap to keep it going. */
let testT, testN = [], testing = false, testAt = 0, testId = null, testK = 0; const testKey = () => { const c = buildChord(S.key, S.scale, 0, [], S.rich), n = el('button', 'opt fix go test' + (testing ? ' on' : ''), forSolo ? 'Play solo' : `Play ${pix(c.name)}`); n.setAttribute('aria-label', forSolo ? 'Play the solo sound' : 'Play the first chord'); n.setAttribute('aria-pressed', testing); n.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); synth.unlock(); testAt = performance.now(); testId = e.pointerId; if (testing) { testOff(); testAt = 0; } else testOn(); }); n.addEventListener('click', (e) => { if (e.detail === 0) { if (testing) testOff(); else testOn(); } }); return n; };
function testOn() { hush(); testing = true; clearTimeout(testT); synth.audible = true; synth.applyVolume(); testHit(); lightTest(); }
function testHit() { const t = performance.now(), c = buildChord(S.key, S.scale, 0, [], S.rich); testMute(); if (forSolo) testN = [[2, soloNotes(c, 64 + 12 * S.voicing.oct, 11).filter((x) => x.kind)[[0, 2, 1, 3][testK++ % 4]].note]]; else { const v = voice(c, null, S.voicing); testN = [...v.notes.map((x) => [0, x]), ...(v.bass != null ? [[1, v.bass]] : [])]; } for (const [ch, x] of testN) synth.on(ch, x, 0.85, t + 12); testT = setTimeout(testHit, forSolo ? 900 : 2600); }
const testMute = () => { for (const [ch, x] of testN) synth.off(ch, x, performance.now()); testN = []; }, lightTest = () => document.querySelectorAll('.test').forEach((b) => { b.classList.toggle('on', testing); b.setAttribute('aria-pressed', testing); });
function testOff() { if (!testing) return; testing = false; clearTimeout(testT); testMute(); lightTest(); testT = setTimeout(audible, 1500); }
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.pointerId !== testId) return; testId = null; if (testing && testAt && performance.now() - testAt > 350) testOff(); }, true);
let prevT; function preview(c) { if (perf.tr.run) return; clearTimeout(prevT); perf.release(); const r = S.rich; S.rich = c.r; perf.press(c.d, c.m); S.rich = r; prevT = setTimeout(() => { if (!cur) perf.release(); }, 700); }
function strip() {
  const s = el('div', 'strip'); cards().forEach((c, i) => { const ch = cardChord(c, S), b = el('button', 'card' + (i === sel ? ' sel' : '') + (i === nowCard ? ' now' : '') + (c.lock ? ' lock' : '')); b.append(el('b', '', pix(ch.name)), el('small', '', `${pix(ch.roman)}  ${c.b}`)); b.style.minWidth = 58 + Math.min(16, c.b) * 3 + 'px'; press(b, () => { sel = i; preview(c); render(); }); s.append(b); });
  s.append(opt('+', null, () => { edit((c) => c.splice(++sel, 0, { d: suggest(c.slice(0, sel), ctx()).next[0].d, m: [], r: S.rich, b: 4, lock: false })); preview(cards()[sel]); }, 'fix')); s.lastChild.setAttribute('aria-label', 'Add chord'); return s;
}
function drawStrip() { if (panel !== 'song') return; document.querySelectorAll('.card').forEach((c, i) => c.classList.toggle('now', i === nowCard)); }
const MODS = [['min', 'min'], ['maj', 'maj'], ['7', '7'], ['maj7', 'maj7'], ['9', '9'], ['6', '6'], ['sus4', 'sus4'], ['dim', 'dim'], ['aug', 'aug']];
/* Suggested changes to the progression: listen first, then keep or drop. */
const PROPS = { more: ['Continue', carryOn, (b, n) => [...b, ...n]], b: ['B part', partB, (b, n) => n], dress: ['Colour', dress, (b, n) => n] };
function propose(kind) { const base = structuredClone(cards()); if (!base.length) return toast('Add some chords first'); perf.stop(true); const all = PROPS[kind][2](base, PROPS[kind][1](structuredClone(base), ctx())); prop = { kind, all, from: kind === 'more' ? base.length : 0 }; perf.play({ cards: all }); render(); }
function dropProp() { prop = null; perf.stop(); render(); }
function keepProp() {
  const p = prop; prop = null; perf.stop(true); let slot = S.slot;
  if (p.kind === 'b') { const free = S.songs.findIndex((s) => !s.length); if (free < 0) p.all = [...cards(), ...p.all]; else S.slot = free; }
  sel = 0; setCards(p.all); changed(); toast(p.kind === 'b' && S.slot !== slot ? `B part is in part ${S.slot + 1}` : 'Kept');
}
function propPanel() {
  const s = el('div', 'strip'); prop.all.forEach((c, i) => { const ch = cardChord(c, S), b = el('button', 'card' + (i >= prop.from ? ' sel' : '') + (i === nowCard ? ' now' : '')); b.append(el('b', '', pix(ch.name)), el('small', '', `${pix(ch.roman)}  ${c.b}`)); press(b, () => preview(c)); s.append(b); });
  return [row('', el('span', '', `${PROPS[prop.kind][0]}: how about this?`)), s, row('', opt(perf.tr.run ? 'Stop' : 'Listen', null, () => { if (perf.tr.run) perf.stop(); else perf.play({ cards: prop.all }); render(); }), opt('Another', null, () => propose(prop.kind)), opt('Keep', null, keepProp, 'go'), opt('No thanks', null, dropProp))];
}
function chordRows() {
  const cs = cards(), c = cs[sel], out = [];
  const pre = el('select'); pre.setAttribute('aria-label', 'Preset progression'); pre.append(new Option('Presets', '')); for (const [v, list] of Object.entries(PRESETS)) { const g = el('optgroup'); g.label = VIBES[v].name; list.forEach(([n, sc], i) => g.append(new Option(`${n} (${SCALES[sc].name})`, `${v}:${i}`))); pre.append(g); }
  pre.onchange = () => { if (!pre.value) return; const [v, i] = pre.value.split(':'), [n, sc, str] = PRESETS[v][i]; const list = parse(str, S.rich); undoScale(); S.scale = sc; sel = 0; S.songs[S.slot] = list; S.trk[S.slot].len = songBeats(list); changed(); toast(n); };
  out.push(row('', pre, ...(cs.length ? Object.entries(PROPS).map(([k, [n]]) => opt(n, null, () => propose(k), 'idea')) : []), tracks.level('chord')), strip());
  out[0].classList.add('tools');
  if (c) {
    out.push(row('', ...Array.from({ length: 7 }, (_, d) => opt(buildChord(S.key, S.scale, d, [], 3).roman, c.d === d, () => { edit((x) => { x[sel].d = d; }); preview(cards()[sel]); })), ...suggest(cs.slice(0, sel), ctx()).spice.map((p) => opt(pix(buildChord(S.key, S.scale, p.d, [], 3).name), c.d === p.d, () => { edit((x) => { x[sel].d = p.d; x[sel].m = []; }); preview(cards()[sel]); }, 'out'))),
      row('', ...MODS.map(([m, t]) => opt(t, c.m.includes(m), () => { edit((x) => { const k = x[sel]; k.m = k.m.includes(m) ? k.m.filter((v) => v !== m) : [...k.m.filter((v) => !(['min', 'maj', 'dim', 'aug', 'sus4', 'flip'].includes(v) && ['min', 'maj', 'dim', 'aug', 'sus4'].includes(m)) && !(['7', 'maj7'].includes(v) && ['7', 'maj7'].includes(m))), m]; }); preview(cards()[sel]); }))),
      row('', opt('-', null, () => edit((x) => { x[sel].b = Math.max(1, x[sel].b - 1); })), el('span', '', `${c.b} beats`), opt('+', null, () => edit((x) => { x[sel].b = Math.min(16, Math.floor(x[sel].b) + 1); })), opt('<', null, () => { if (sel > 0) edit((x) => { [x[sel - 1], x[sel]] = [x[sel], x[sel - 1]]; sel--; }); }), opt('>', null, () => { if (sel < cs.length - 1) edit((x) => { [x[sel + 1], x[sel]] = [x[sel], x[sel + 1]]; sel++; }); }), opt('Lock', c.lock, () => edit((x) => { x[sel].lock = !x[sel].lock; })), opt('Copy', null, () => edit((x) => { x.splice(sel + 1, 0, structuredClone(x[sel])); sel++; })), opt('Del', null, () => edit((x) => { x.splice(sel, 1); }))));
    out.slice(-3).forEach((r) => r.classList.add('edit'));
  } else out.push(el('p', '', 'No chords yet. Pick a preset, tap Write, or press the red button and play.'));
  return out;
}
function exportKeys() {
  const m = opt('MIDI', null, () => exportMidi(link.linked), 'fix go midi'), w = opt(busy || (wavNow() ? 'Save WAV' : 'WAV'), null, exportWav, 'fix go wav'), sh = opt('Share', null, () => exportMidi(false), 'fix share'); m.setAttribute('aria-label', link.linked ? 'MIDI to Mac' : 'Share MIDI'); w.setAttribute('aria-label', link.linked ? 'WAV to Mac' : 'Make or share WAV'); sh.setAttribute('aria-label', 'Share MIDI file'); w.disabled = !!busy; return [m, w, sh];
}
const tracks = new Tracks({ S, perf, synth, el, opt, row, press, tap, toast, save, render, changed, close: () => shut(), play: playKey, rec: recKey, undo: doUndo, mark: (i) => undoScale(i), unmark: () => undo.pop(), idea: () => { setCards(generate(cards(), ctx())); if (!perf.tr.run) playKey(); }, metro: () => metro(), levels: () => { leadGain(); save(); }, kitChanged: () => board.paint(), slider, chordRows, exports: exportKeys, songs: () => { panel = 'songs'; render(); } });
function metro() { S.metro = !S.metro; $('btnClick').setAttribute('aria-pressed', S.metro); save(); if (panel === 'song') render(); if (S.metro && !perf.tr.run) { synth.unlock(); synth.tick(performance.now() + 30, true); toast('Click is on while something plays'); } }
const board = padBoard($('drums'), { S, el, tap, hit: (p, v) => { synth.unlock(); perf.hit(p, v); }, kit: (id) => { tracks.setKit(id); save(); perf.refresh(); board.paint(); tracks.demo(); } });
const redraw = () => { if (panel === 'song') softRender(); }; addEventListener('resize', redraw); document.fonts?.ready.then(redraw);
/* ---------- song list ---------- */
let sure = '';
function openSong(id) {
  stash(); const o = S.lib.find((x) => x.id === id); if (!o) return; perf.stop(true); perf.release(); cur = null; solo.lift(); undo.length = 0; prop = null; sel = 0; nowCard = -1; onChord = null;
  const c = structuredClone(o); S.song = c.id; S.name = c.name; c.leadSound ??= 'same'; fitSong(c); for (const k of SONG) if (k in c) S[k] = DEF[k] && typeof DEF[k] === 'object' && !Array.isArray(DEF[k]) ? { ...DEF[k], ...c[k] } : c[k];
  synth.setSound(S.sound); synth.setLead(S.leadSound); synth.drums.setKit(S.kit); leadGain(); board.paint(); tracks.pick = -1; tracks.fresh(); passKey = ''; scene.setVibe(S.vibe); perf.setBpm(S.bpm); perf.prev = null; changed(); status();
}
function newSong(from, force) { if (!from && !force && /^Song \d+$/.test(S.name) && !hasMusic(S)) return toast('This one is still empty'); stash(); const id = newId(), o = from ? structuredClone(from) : { ...Object.fromEntries(SONG.map((k) => [k, structuredClone(S[k])])), songs: DEF.songs.map(() => []), slot: 0, trk: DEF.songs.map(newPart), order: [], whole: false, mix: newMix() }; S.lib.push({ ...o, id, name: from ? `${from.name} copy` : freeName(), at: Date.now() }); openSong(id); }
function songsPanel() {
  const i = el('input', 'name'); Object.assign(i, { value: S.name, maxLength: 40, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' }); i.setAttribute('aria-label', 'Song name');
  i.onchange = () => { S.name = i.value.trim() || S.name; i.value = S.name; store(); drawBar(); softRender(); }; i.onkeydown = (e) => { if (e.key === 'Enter') i.blur(); };
  stash(); const list = [...S.lib].sort((a, b) => b.at - a.at), g = el('div', 'song-list');
  for (const o of list) { const n = o.songs.reduce((a, c) => a + c.length, 0), b = opt(o.name, o.id === S.song, () => { sure = ''; if (o.id !== S.song) { openSong(o.id); toast(o.name); } else { panel = 'song'; render(); } }); b.append(el('small', '', `${pix(KEY_NAMES[o.key])} ${SCALES[o.scale].name}  ${Math.round(o.bpm)} bpm  ${n} chord${n === 1 ? '' : 's'}`)); g.append(b); }
  return [row('', i, opt('Back', null, () => { sure = ''; panel = 'song'; render(); }, 'fix')),
    row('', opt('New', null, () => { sure = ''; newSong(); }, 'go'), opt('Copy', null, () => { sure = ''; stash(); newSong(S.lib.find((x) => x.id === S.song)); }), opt(sure === S.song ? 'Really delete?' : 'Delete', null, delSong, 'warn'), opt('Back up', null, backup, 'share'), opt('Restore', null, restore, 'share'), ...(link.linked ? [opt('From Mac', null, () => link.raw({ t: 'songs' }))] : [])), g];
}
function delSong() {
  if (sure !== S.song) { sure = S.song; return render(); } sure = ''; const gone = S.song, nm = S.name; stash(); let to = [...S.lib].filter((x) => x.id !== gone).sort((a, b) => b.at - a.at)[0]; if (!to) { newSong(null, true); to = S.lib.find((x) => x.id === S.song); } else openSong(to.id);
  S.lib = S.lib.filter((x) => x.id !== gone); store(); render(); toast(`Deleted ${nm}`);
}
/* Everything the phone keeps, as one file: a web app loses its storage when its icon is deleted. */
async function shareFile(f) {
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function backup() { store(); const { code, mac, pair, back, ...o } = S; shareFile(new File([JSON.stringify({ chordkobold: 1, ...o })], `Chord Kobold songs ${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' })); }
function restore() { const f = el('input'); f.type = 'file'; f.onchange = async () => { try { toast(`${restoreFrom(await f.files[0].text())} songs restored`); } catch { toast('That is not a Chord Kobold backup'); } }; f.click(); }
function restoreFrom(text, skipBad) {
  const o = JSON.parse(text), good = (x) => { if (typeof x?.id !== 'string' || typeof x.name !== 'string' || !(x.key >= 0 && x.key < 12) || !SCALES[x.scale] || !VIBES[x.vibe] || !SOUNDS[x.sound] || (x.leadSound && x.leadSound !== 'same' && !SOUNDS[x.leadSound]) || !(x.bpm > 0) || x.songs?.length !== 6) return false; for (const c of x.songs.flat()) { if (!(c.b > 0) || !Array.isArray(c.m)) return false; buildChord(0, 'major', c.d, c.m, c.r); } fitSong(x); return true; };
  if (skipBad) o.lib = o.lib.filter((x) => { try { return good(x); } catch { return false; } });
  if (!o.chordkobold || !Array.isArray(o.lib) || !o.lib.every(good)) throw new Error('backup'); stash(); const blank = S.lib.length === 1 && !hasMusic(S) ? S.song : null; let n = 0;
  for (const x of o.lib) { const i = S.lib.findIndex((y) => y.id === x.id); if (i < 0) S.lib.push(x); else if (x.at > S.lib[i].at && x.id !== S.song) S.lib[i] = x; else continue; n++; }
  if (blank) {                                         // a fresh phone also gets its sounds and look back
    for (const id in KNOBS) if (o.tone?.[id]?.length === KNOBS[id].length) o.tone[id].forEach((v, i) => { S.tone[id][i] = +v || 0; });
    for (const id in KNOBS) if (o.lead?.tone?.[id]?.length === KNOBS[id].length) o.lead.tone[id].forEach((v, i) => { S.lead.tone[id][i] = +v || 0; }); Object.assign(S.drum.tone, cleanKits(o.drum?.tone)); if (o.lead?.level >= 0 && o.lead.level <= 1) S.lead.level = o.lead.level; if (o.lead?.smog?.v?.length === S.lead.smog.v.length) S.lead.smog = { v: o.lead.smog.v, last: o.lead.smog.last | 0 }; dressLead();
    if (o.smog?.v?.length === S.smog.v.length && Array.isArray(o.smog.mine)) { S.smog = o.smog; synth.setSmog([...S.smog.v]); } if (SKINS[o.skin]) { S.skin = o.skin; dress12(S.skin); }
    if (S.lib.length > 1) { openSong(S.lib.some((x) => x.id === o.song && x.id !== blank) ? o.song : S.lib.find((x) => x.id !== blank).id); S.lib = S.lib.filter((x) => x.id !== blank); }
  }
  store(); render(); drawBar(); return n;
}
function undoScale(slot = S.slot) { undo.push({ slot, cards: structuredClone(S.songs[slot]), part: structuredClone(S.trk[slot]), scale: S.scale }); if (undo.length > 40) undo.shift(); }
function doUndo() { const u = undo.pop(); if (!u) return toast('Nothing to undo'); S.slot = u.slot; S.scale = u.scale; S.trk[u.slot] = u.part; passKey = ''; tracks.sel.clear(); setCards(u.cards, true); changed(); }
const whole = () => S.whole && tracks.list().length > 0;
const fileName = (ext) => `${/^Song \d+$/.test(S.name) ? 'Chord Kobold' : S.name} ${pix(KEY_NAMES[S.key])} ${SCALES[S.scale].name.replace('.', '')} ${Math.round(S.bpm)}bpm ${whole() ? 'song' : S.slot + 1}.${ext}`;
/* The part, or the whole song, as audio, with the sounds, levels and mutes that are set now. It is made at full speed in the background, not played. */
/* Without the Mac it is made the same way and waits for a second tap: iOS opens the share sheet only right after a touch. */
let busy = '', wavFile = null; const wavKey = () => `${songBody(S)}${JSON.stringify([S.tone, S.lead, S.smog.v, S.drum, tracks.list()])}`, wavNow = () => { if (wavFile && wavFile.key !== wavKey()) wavFile = null; return wavFile; };
async function exportWav() {
  if (!busy && wavNow()) { const f = wavFile.file; if (link.linked) { wavFile = null; } else { await shareFile(f); wavFile = null; if (panel === 'song') render(); return; } }
  const r = renderList(tracks.list(), S, S.bpm), k = 60 / S.bpm, name = fileName('wav'); if (busy) return; if (!r.beats) return toast('Nothing to export yet'); if (r.beats * k > 300) return toast('Too long for a WAV: 5 minutes at most');
  const say = (t) => { busy = t; if (panel === 'song') { const b = document.querySelector('.wav'); if (b) { b.textContent = t || (wavNow() ? 'Save WAV' : 'WAV'); b.disabled = !!t; } } }; say('Making WAV'); const key = wavKey();
  try { const wav = await bounce(synth, r.events.filter((e) => heardTrack(S.mix, TRACK[e.ch])).map((e) => ({ t: e.beat * k, end: (e.beat + e.dur) * k, ch: e.ch, note: e.note, vel: e.vel * perf.loud(e.ch) })), r.beats * k); if (!link.linked || !(await link.file(name, wav, (x) => say(`Sending ${Math.round(x * 100)}%`)))) { wavFile = { key, file: new File([wav], name.replace(/\//g, '-'), { type: 'audio/wav' }) }; toast(wavNow() ? 'WAV is ready: tap Save WAV' : 'The song changed, make the WAV again'); } }
  catch (e) { console.error(e); toast('Could not make the WAV'); } say('');
}
async function exportMidi(toMac) {
  const r = renderList(tracks.list(), S, S.bpm); if (!r.beats) return toast('Nothing to export yet'); const name = fileName('mid'), bytes = midiFile(r, S.bpm, S.split, 'Chord Kobold');
  if (toMac) { link.file(name, bytes); return; }
  shareFile(new File([bytes], name.replace(/\//g, '-'), { type: 'audio/midi' }));
}

/* ---------- wiring ---------- */
for (const [id, name, color] of TABS) { const b = el('button'); b.style.setProperty('--t', color); b.append(el('b', '', name), el('small')); tap(b, () => { if (isOpen(id)) shut(); else open(id); }); $('bar').append(b); }
function playKey() { if (perf.tr.run) return perf.stop(); prop = null; const l = tracks.list(); if (!l.length) { if (panel !== 'song') open('song'); return toast('Nothing in this part yet'); } perf.play(l); }
/* Red: in a running loop it switches recording on and off; from a standstill it counts in. An empty part takes its length from what you play, then goes round. */
function recKey() {
  if (perf.rec) { const g = perf.rec, any = g.ev.length + g.hits.length + g.notes[1].length + g.notes[2].length; perf.stop(); if (!any) return toast('Nothing recorded'); perf.play(tracks.list()); return; }
  if (prop) { prop = null; perf.stop(); } const ran = !!perf.song; cur = null; perf.release(); perf.record(tracks.list()); if (panel && (perf.rec || perf.arm)) shut(); if (ran) toast(perf.arm ? 'Recording what you play' : 'Recording off');
}
tap($('btnPlay'), playKey); tap($('btnRec'), recKey);
tap($('btnDrum'), () => { S.keys = S.keys === 'drums' ? 'chords' : 'drums'; if (cur) { cur = null; perf.release(); think(); } save(); if (panel) shut(); else showKeys(); }); tap($('btnClick'), metro); $('btnClick').setAttribute('aria-pressed', S.metro); tap($('btnLine'), () => { solo.lift(); S.line = !S.line; save(); showSolo(); toast(S.line ? 'Draw high and low, right is faster' : 'Fixed keys, bright ones suit the chord'); }); tap($('btnBass'), () => { solo.lift(); S.strip = S.strip === 'bass' ? 'solo' : 'bass'; save(); showSolo(); });
const holdBtn = () => $('btnHold').setAttribute('aria-pressed', S.hold);
tap($('btnHold'), () => { S.hold = !S.hold; holdBtn(); save(); if (!S.hold && cur && cur.id === null) { cur = null; perf.release(); think(); } });
const octBtn = (d) => () => { S.voicing.oct = Math.max(-2, Math.min(2, S.voicing.oct + d)); perf.prev = null; status(); changed(true); };
tap($('btnSolo'), () => { S.solo = !S.solo; save(); showSolo(); }); tap($('btnCatch'), catchIt); tap($('octUp'), octBtn(1)); tap($('octDn'), octBtn(-1));
/* Mod: every finger on it is tracked and the one that moves steers, so a second finger or the side of the hand resting on it cannot take it away. */
{ const m = $('mod'), k = m.firstChild, on = []; let last = -1, r = null;
  const mv = (e) => { const v = Math.max(0, Math.min(1, 1 - (pt(e).y - r.top - 14) / (r.height - 28))); k.style.transform = `translateY(${-v * (r.height - 28)}px)`; const n = Math.round(v * 127); if (n !== last) { last = n; m.setAttribute('aria-valuenow', n); synth.setMod(v); perf.cc(1, n); } };
  m.addEventListener('pointerdown', (e) => { e.preventDefault(); synth.unlock(); r = boxOf(m); if (!on.includes(e.pointerId)) on.push(e.pointerId); m.classList.add('held'); if (on.length === 1) mv(e); });
  addEventListener('pointermove', (e) => { if (on.includes(e.pointerId)) mv(e); }, true);
  const end = (e) => { const i = on.indexOf(e.pointerId); if (i >= 0) on.splice(i, 1); if (!on.length) m.classList.remove('held'); };
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, end, true);
  document.addEventListener('visibilitychange', () => { on.length = 0; m.classList.remove('held'); });
}
const KEYS = { w: 'flip', e: '7', d: 'maj7', c: '9', s: 'sus4', z: '6', a: 'dim', q: 'aug' }, heldK = new Set();   // for trying it on a computer
addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || e.target.matches('input,select')) return; if (e.key >= '1' && e.key <= '7') down(+e.key - 1, 'k' + e.key); else if (KEYS[e.key]) { heldK.add(KEYS[e.key]); setMods([...heldK]); } else if (e.key === ' ') { e.preventDefault(); $('btnPlay').click(); } });
addEventListener('keyup', (e) => { up('k' + e.key); if (KEYS[e.key]) { heldK.delete(KEYS[e.key]); setMods([...heldK]); } });
document.addEventListener('touchmove', (e) => { if (!e.target.closest('.panel')) e.preventDefault(); }, { passive: false });
for (const id of ['pads', 'color', 'mod', 'solo', 'drums']) $(id).addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });   // no loupe, no double-tap zoom
for (const ev of ['touchend', 'click']) addEventListener(ev, () => synth.unlock(), true);   // iOS only lets sound start when a finger lifts
$('wake').onclick = () => { synth.unlock(); $('wake').hidden = true; };
document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault());
let lock; const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
addEventListener('pointerdown', () => { synth.unlock(); if (!lock || lock.released) wake(); }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) { testOff(); store(); keepSoon(true); solo.lift(); perf.stop(true); if (cur) { cur = null; perf.release(); think(); } } else { link.wake(); if (synth.ctx) synth.ctx.resume(); } });

scene.setVibe(S.vibe); buildPads(); buildColor(); think(); drawBar(); holdBtn(); status(); showChord(null); showSolo(); store(); audible(); showKeys(); link.start(S.code, S.mac); navigator.storage?.persist?.().catch(() => {});
/* The copy on the phone is checked at every start and whatever is missing is fetched again. Setup > Offline says how it stands. */
async function keepCopy() {
  const say = (t) => { offline = t; if (panel === 'setup') softRender(); }; if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return say('This browser cannot keep a copy');
  const sw = navigator.serviceWorker; let had = sw.controller;      // a new version takes over at once, unless you are already playing
  const check = async () => {
    const w = (await sw.ready).active, a = await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = (e) => r(e.data); w.postMessage('check', [c.port2]); setTimeout(() => r(null), 30000); }); if (!a) return;
    if (a.missing) return say(`${a.missing} of ${a.of} files missing, connect and reopen`); say('ready'); let told; try { told = localStorage.getItem('ck-offline'); localStorage.setItem('ck-offline', '1'); } catch {} if (!told) toast('Saved on this phone, opens offline');
  };
  sw.addEventListener('controllerchange', () => { if (had && !$('wake').hidden) return location.reload(); had = sw.controller; check(); });
  try { const r = await sw.register('sw.js'), n = r.installing; if (n && !r.active) n.addEventListener('statechange', () => { if (n.state === 'redundant') say('not saved, connect and reopen'); }); } catch (e) { if (!sw.controller) return say(`not saved: ${e.message}`); }
  check();
}
keepCopy();
