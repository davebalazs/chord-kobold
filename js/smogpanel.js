// The Smoglin synth panel, laid out for a phone: same controls, names, colours and scope as the plugin.
import { PARAMS, PRESETS, WAVES, TEXTURES, wave, texture } from './smoglin.js';
import { knob as dial, svg } from './knob.js';
const GOLD = '#d9b777', PEARL = '#eee2c5', at = (id) => PARAMS.indexOf(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const icon = (fn, n) => svg('0 0 48 30', { class: 'ln', d: Array.from({ length: n }, (_, i) => `${i ? 'L' : 'M'}${(5 + (38 * i) / (n - 1)).toFixed(1)} ${(15 - fn(i / n)).toFixed(1)}`).join('') });
const same = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 0.0005);

/* api: st = {v, last, mine}, set(v) sends to the synth and saves, listen() plays a short chord, back(), toast(), note() = a line when the phone is quiet */
export function smogPanel(st, api) {
  const v = st.v, paint = []; let base = [...v]; const sync = () => paint.forEach((f) => f()); const put = (i, x) => { v[i] = x; api.set(v); sync(); };
  const all = () => [...PRESETS, ...st.mine.map((m) => ({ cat: 'MY SOUNDS', ...m }))];
  const load = (i) => { const p = all()[i]; if (!p) return; st.last = i; p.v.forEach((x, j) => { v[j] = x; }); base = [...p.v]; api.set(v); list(); sync(); api.listen(); };

  const head = el('div', 'sg-head'), sel = el('select'), btn = (t, name, fn) => { const b = el('button', 'sg-b', t); b.setAttribute('aria-label', name); api.press(b, fn); return b; };
  sel.setAttribute('aria-label', 'Smoglin sound');
  function list() {
    sel.innerHTML = ''; const A = all(), hit = A[st.last] && same(A[st.last].v, v) ? st.last : A.findIndex((p) => same(p.v, v)); if (hit >= 0) st.last = hit; else sel.append(new Option('Custom sound', '-'));
    let g, cat; A.forEach((p, i) => { if (p.cat !== cat) { g = el('optgroup'); g.label = cat = p.cat; sel.append(g); } g.append(new Option(p.name, i)); });
    g = el('optgroup'); g.label = 'EDIT'; g.append(new Option('Save as my sound', 'save')); if (hit >= PRESETS.length) g.append(new Option(`Delete ${A[hit].name}`, 'del')); sel.append(g); sel.value = hit >= 0 ? hit : '-';
  }
  sel.onchange = () => {
    if (sel.value === 'save') { let n = 1; while (st.mine.some((m) => m.name === `My sound ${n}`)) n++; st.mine.push({ name: `My sound ${n}`, v: [...v] }); st.last = PRESETS.length + st.mine.length - 1; base = [...v]; api.set(v); api.toast(`Saved as My sound ${n}`); list(); }
    else if (sel.value === 'del') { const [m] = st.mine.splice(st.last - PRESETS.length, 1); st.last = 0; api.set(v); api.toast(`${m.name} deleted`); list(); } else if (sel.value !== '-') load(+sel.value);
  };
  const step = (d) => { const n = all().length; load((st.last + d + n) % n); };
  head.append(btn('Sounds', 'Back to the sounds', api.back), btn('‹', 'Previous sound', () => step(-1)), sel, btn('›', 'Next sound', () => step(1)), api.test());

  const knob = (id, name, cls = '') => { const i = at(id), [k, p] = dial(name, cls, { get: () => v[i], set: (x) => put(i, x), base: () => base[i], done: (m) => { list(); if (m) api.listen(); } }); paint.push(p); return k; };
  const picks = (id, names, order, draw) => { const g = el('div', 'sg-w'); order.forEach((t) => { const b = el('button', 'sg-b'); b.append(draw(t)); b.setAttribute('aria-label', names[t]); api.press(b, () => { put(at(id), t); list(); api.listen(); }); paint.push(() => b.setAttribute('aria-pressed', v[at(id)] === t)); g.append(b); }); return g; };
  const cv = el('canvas', 'sg-scope'), name = el('div', 'sg-name'); cv.setAttribute('aria-hidden', 'true'); paint.push(() => { name.textContent = TEXTURES[v[at('texture')]]; });
  const row = (...k) => { const r = el('div', 'sg-row'); r.append(...k); return r; };
  const big = el('div', 'sg-big'); big.append(...[['bloom', 'Bloom'], ['tail', 'Tail'], ['glow', 'Glow'], ['charStack', 'Stack'], ['charWidth', 'Width'], ['space', 'Portal']].map(([i, n]) => knob(i, n)));
  const out = [head, row(knob('wave', 'Wave', 'sm'), picks('oscShape', WAVES, [0, 1, 2, 3, 4, 5, 6, 7], (t) => icon((x) => wave(x, 0.004, t, t === 3 ? 1 : 0.75) * 6.5, 49)), knob('detune', 'Detune', 'sm')), cv, row(knob('textureMix', 'Texture', 'sm'), picks('texture', TEXTURES, [1, 2, 3, 4, 0, 5, 6, 7], (t) => icon((x) => texture(t, x) * 7, 25)), knob('glide', 'Glide', 'sm')), name, big];
  const quiet = api.note(); if (quiet) out.push(el('p', '', quiet));
  let last = 0, was = ''; function scope(ms) {
    if (!cv.isConnected) return; requestAnimationFrame(scope); if (ms - last < 33) return; const W = cv.clientWidth * 2, H = cv.clientHeight * 2, m = v[at('textureMix')], now = `${v[at('oscShape')]} ${v[at('wave')]} ${v[at('texture')]} ${m} ${W} ${H}`; if (!W || (m === 0 && now === was)) return; was = now; last = ms; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'), n = 280, y = new Float32Array(n), sh = v[at('oscShape')], ty = v[at('texture')], b = v[at('wave')]; let pk = 0.001;
    for (let i = 0; i < n; i++) { const x = (i * 384) / n, t = texture(ty, ((ms / 1000) * (0.08 + ty * 0.017) + (x / 384) * 0.08) % 1), ph = (x / 86) % 1, al = Math.min(1, Math.max(0, b + t * m * 0.35)); y[i] = 0.5 * (wave(ph, 1 / 86, sh, al) + wave(ph, 1 / 86, sh, b)) * (1 + t * m * 0.18); pk = Math.max(pk, Math.abs(y[i])); }
    g.clearRect(0, 0, W, H); g.beginPath(); for (let i = 0; i < n; i++) g.lineTo((i * W) / (n - 1), H / 2 - (y[i] / pk) * H * 0.41); g.strokeStyle = '#e0c48c'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.lineTo(W, H / 2); g.lineTo(0, H / 2); g.fillStyle = GOLD + '1c'; g.fill();
  }
  requestAnimationFrame(scope); list(); sync(); return out;
}
