// The TV: a kobold in his smoky den, playing whatever is sounding.
// Everything is drawn into one 192x116 pixel buffer (no canvas calls, no strings per frame), then put on the canvas once.
import { fnOf } from './theory.js';
import { LOOKS } from './looks.js';
export const FN = { root: '#e8a04a', third: '#8fb35c', fifth: '#6f9cb0', seven: '#a583c9', nine: '#d489a4', six: '#d489a4', sus: '#5fb39a' };
const W = 192, H = 116, KEYY = 99, LOW = 33, HIGH = 96, CX = 96;
const { min, max, round, floor, ceil, sin, cos, sqrt, abs, exp, hypot, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const isBlack = (n) => ((1 << n % 12) & 0b10101001010) !== 0;
const fold = (n) => { while (n < LOW) n += 12; while (n > HIGH) n -= 12; return n; };
const KX = []; { let x = 1; for (let n = LOW; n <= HIGH; n++) { if (isBlack(n)) KX[n] = { x: x - 1, w: 3 }; else { KX[n] = { x, w: 4 }; x += 5; } } }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5), dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/* Colours are 0xAABBGGRR integers. */
const hex = (s) => { const v = parseInt(s.slice(1), 16); return (0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0; };
const mix = (a, b, k) => { const j = 256 - k; return (0xff000000 | (((a & 0xff00ff) * j + (b & 0xff00ff) * k) >>> 8 & 0xff00ff) | (((a & 0xff00) * j + (b & 0xff00) * k) >>> 8 & 0xff00)) >>> 0; };
// add light instead of mixing, so coloured light on green skin does not turn grey
const glowOn = (a, b, k) => (0xff000000 | min(255, (a >> 16 & 255) + ((b >> 16 & 255) * k >> 8)) << 16 | min(255, (a >> 8 & 255) + ((b >> 8 & 255) * k >> 8)) << 8 | min(255, (a & 255) + ((b & 255) * k >> 8))) >>> 0;
const pal = (s) => s.split(' ').map((c) => hex('#' + c));
const FNC = {}; for (const k in FN) FNC[k] = hex(FN[k]);
const INK = hex('#17131c');
// materials, dark to light: shadows lean cool, highlights warm; setVibe tints them with the lamp
const SKIN = 0, HOODIE = 1, ROSE = 2, INNER = 3, BELLY = 4, HAIR = 5, OCHRE = 6, SCALE = 7, TEAL = 8, DYE = [HOODIE, ROSE, OCHRE, TEAL, HOODIE, OCHRE, ROSE];   // DYE: the tie-dye bands of his hoodie
const BASE = [
  pal('1f2f2b 2c4631 3e6138 547d40 6d994b 8bb558 a9cd70 cde499'), pal('1b1530 292045 3a2d5e 4c3b77 624d92 7b64ac 987fc4 b9a4dc'),
  pal('2e1628 48203a 672d4c 87405c a6566b c1727b d79491 e9b9ac'), pal('3a2230 573239 774641 965c4d b1775f c89276 dcae90 ecc8ab'),
  pal('2a3b2b 41573a 5d7845 7a964f 98b35f b5ca77 cfdd95 e6edb8'), pal('1d1216 2e1a18 43261c 5c3622 764a2b 936238 b17f4b cc9f66'),
  pal('35201f 543223 78492a 9c6632 bb853d d3a350 e5c070 f3dc98'), pal('1a2928 253b2d 34522f 456a37 5a8340 73a04b 92bd60 b8d885'),
  pal('13232e 1a3640 234c54 2f656a 418080 5b9b95 7db6aa a4d0c0')];
const RAMP = BASE.map((r) => new Uint32Array(r)), INNERLID = SCALE, BASE0 = BASE.map((r) => [...r]);
const rampOf = (c) => { const m = hex(c), d = hex('#160f22'), l = hex('#fff0d0'); return [0.14, 0.3, 0.48, 0.7, 0.9].map((k) => mix(d, m, k * 256 | 0)).concat([0.1, 0.32, 0.58].map((k) => mix(m, l, k * 256 | 0))); };   // eight steps from one colour
const C = {}; for (const [k, v] of Object.entries({ white: '#efe3cf', whiteD: '#d6ab98', red: '#c98a7c', iris: '#a9dc4e', irisD: '#4f7a28', irisL: '#d6f486', pupil: '#121a0d', spec: '#fbffe8', mouth: '#2a1218', tongue: '#b85f58', tongueL: '#d58476', tooth: '#f6eed6', toothD: '#c9b993', gold: '#e8c561', goldD: '#a67f2e', goldL: '#fff0b0', paper: '#e8dfc4', paperD: '#b8ad8c', ember: '#e0702f', emberL: '#ffc46a', cord: '#e0d3ad', cordD: '#a4946c', cup: '#c9853a', cupL: '#f2bd70', cupD: '#7a4a1e', black: '#1c1914', blackL: '#3b362c', smoke: '#b9b7a6', z: '#cfc6a4', claw: '#ebe6bd', wire: '#0b0907', bulb: '#5c4527', glow: '#f0c070', wood: '#2a2118', woodL: '#5a4630', woodLL: '#7d6340', key: '#b9ae8c', keyL: '#d2c8a6', keyD: '#8d8365', blk: '#1a1510', blkL: '#3a3026', led: '#54402a', ledOn: '#e8a04a', lava: '#c0709a', lavaL: '#eaa0b8', lavaBg: '#3a2348', flash: '#cdd6e6', rain: '#b6c2d4', moth: '#d9cba6', mothD: '#8f7c5c', steam: '#cfcabb', flame: '#ffd76a', leaf: '#587d42', leafD: '#3f5f34', leafL: '#7a9f55', bubble: '#a8cfd0', grille: '#3b3226', cone: '#0f0c09', coneL: '#2a241c', mug: '#5f8f86', bandR: '#b4483a', bandY: '#e6b64c', bandG: '#4f8a4c', bandD: '#6e2a2a', petal: '#f3ead0', petalD: '#cdbf9e', wire2: '#d9b25a', wire2D: '#8f6a2c', lens: '#e88a6a', beadB: '#4fa3a0', beadR: '#c4553f', beadY: '#e3b04a', beadW: '#ece2c2' })) C[k] = hex(v);
const C0 = { ...C };
let LOOK = LOOKS.workshop, SLEEVE = null, WRIST = null;                // who sits here: see looks.js

/* Vibe: lamp, window, and a small lean in his temper. */
const MOOD = {
  lofi: { lamp: '#e8944a', sky: 'rain', val: 0.1, bite: 0 }, ambient: { lamp: '#5f9cb8', sky: 'aurora', val: 0.05, bite: 0 }, hiphop: { lamp: '#a060d0', sky: 'city', val: 0, bite: 0.25 },
  pop: { lamp: '#e0709a', sky: 'sunset', val: 0.3, bite: 0 }, indie: { lamp: '#d8b050', sky: 'sunset', val: 0.15, bite: 0 }, altrock: { lamp: '#c8503a', sky: 'storm', val: 0, bite: 0.7 }, darkpop: { lamp: '#7060c8', sky: 'snow', val: -0.3, bite: 0.1 } };

/* ---- pixel tools; they write into `B` ---- */
let B = new Uint32Array(W * H), TONE = 0, RA = 0, UA = 0, AMB = 0;   // chord colour, its strength from the side and from the keys, overall light
const put = (c, x, y) => { x = round(x); y = round(y); if (x >= 0 && x < W && y >= 0 && y < H) B[y * W + x] = c; };
const rect = (c, x, y, w = 1, h = 1) => { x = round(x); y = round(y); const x1 = min(W, x + w), y1 = min(H, y + h); x = max(0, x); if (x < x1) for (let j = max(0, y); j < y1; j++) B.fill(c, j * W + x, j * W + x1); };
const veil = (c, a, x, y, w = 1, h = 1) => { const k = round(a * 256); if (k <= 0) return; x = round(x); y = round(y); const x1 = min(W, x + w), y1 = min(H, y + h); x = max(0, x); for (let j = max(0, y); j < y1; j++) for (let i = x; i < x1; i++) { const o = j * W + i; if (B[o]) B[o] = mix(B[o], c, k); } };   // empty scratch pixels stay empty
const puff = (c, a, cx, cy, r) => { const r2 = r * r, k = a * 256; for (let y = max(0, floor(cy - r)); y <= min(H - 1, cy + r); y++) for (let x = max(0, floor(cx - r)); x <= min(W - 1, cx + r); x++) { const d = ((x - cx) ** 2 + (y - cy) ** 2) / r2; if (d < 1 + dith(x, y) * 0.5) { const o = y * W + x; if (B[o]) B[o] = mix(B[o], c, max(0, k * (1.15 - d * 0.75)) | 0); } } };
const shade = (m, l) => RAMP[m][l < 0 ? 0 : l > 7 ? 7 : l | 0];
// light on a surface with normal nx, ny: lamp from the upper left, chord light from the right and from the keys below
const lit = (m, nx, ny, bias, x, y) => {
  const nz = sqrt(max(0, 1 - nx * nx - ny * ny)); let c = shade(m, 1.9 + AMB + bias + (nx * -0.5 + ny * -0.62 + nz * 0.6) * 4.3 + dith(x, y) * 0.7);
  if (RA && nx > 0.8) c = mix(c, TONE, min(1, (nx - 0.8) * 9) * RA | 0); if (UA && ny > 0.45) c = glowOn(c, TONE, min(1, (ny - 0.45) * 1.8) * UA | 0); return c;
};
const plot = (m, nx, ny, bias, x, y) => { if (x >= 0 && x < W && y >= 0 && y < H) B[y * W + x] = lit(m, nx, ny, bias, x, y); };
const ball = (m, cx, cy, rx, ry, bias = 0) => { for (let y = round(cy - ry); y <= cy + ry; y++) for (let x = round(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / (rx + 0.35), v = (y - cy) / (ry + 0.35); if (u * u + v * v < 1) plot(m, u * 0.95, v * 0.95, bias, x, y); } };
// a round limb from a to b; cloth folds gather at the end (folds > 0) or at the start (folds < 0)
const limb = (m, ax, ay, bx, by, r0, r1, folds, bias = 0, dye = -1) => {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, L = sqrt(L2), R = max(r0, r1);
  for (let y = round(min(ay, by) - R); y <= max(ay, by) + R; y++) for (let x = round(min(ax, bx) - R); x <= max(ax, bx) + R; x++) {
    const k = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), ex = x - ax - dx * k, ey = y - ay - dy * k, r = r0 + (r1 - r0) * k, d2 = ex * ex + ey * ey;
    if (d2 < r * r) { const s = (ex * -dy + ey * dx) / L / r, w = folds > 0 ? k : 1 - k, f = folds ? sin(k * L * 0.95 + s * s * 2.2 + s) * w * w : 0; const e = dye < 0 ? 0 : 7 + dye + k * L / 5.2 - s * s * 0.5 + dith(x, y) * 0.45; plot(dye < 0 ? m : SLEEVE ? SLEEVE(dye * 5.2 + k * L, s) : DYE[floor(e) % 7], ex / r, ey / r, bias + (dye >= 0 && !SLEEVE && e % 1 > 0.8 ? 0.6 : 0) + (f > 0.4 ? 0.5 : f < -0.42 ? -1 : 0), x, y); }
  }
};

/* ---- sprites: a height field is shaded into light levels once, coloured live ---- */
function sculpt(w, h, z, inside, mat, bias) {
  const n = w * h, s = { w, h, m: new Uint8Array(n), lv: new Float32Array(n), rim: new Uint8Array(n), und: new Uint8Array(n) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue; const i = y * w + x, gx = (z(x + 0.6, y) - z(x - 0.6, y)) / 1.2, gy = (z(x, y + 0.6) - z(x, y - 0.6)) / 1.2, q = 1 / sqrt(1 + gx * gx + gy * gy), nx = -gx * q, ny = -gy * q;
    s.m[i] = mat(x, y) + 1; s.lv[i] = 1.9 + (nx * -0.5 + ny * -0.62 + q * 0.6) * 4.3 + dith(x, y) * 0.7 + bias(x, y);
    s.rim[i] = clamp((nx - 0.84) * 11 + dith(x, y) * 0.4, 0, 1) * 255; s.und[i] = clamp((ny - 0.45) * 1.8, 0, 1) * 255;
  }
  return s;
}
// lean shifts the upper rows sideways, rise lifts the rows above `seam` (breath)
function stamp(s, ox, oy, lean = 0, rise = 0, seam = 0) {
  for (let y = -rise; y < s.h; y++) {
    const sy = y < seam - rise ? y + rise : max(y, seam), Y = oy + y; if (Y < 0 || Y >= H || sy >= s.h) continue; const X = ox + round(lean * (1 - sy / s.h));
    for (let x = 0, i = sy * s.w; x < s.w; x++, i++) { const m = s.m[i]; if (!m || X + x < 0 || X + x >= W) continue; let c = shade(m - 1, s.lv[i] + AMB); if (RA && s.rim[i]) c = mix(c, TONE, (s.rim[i] * RA) >> 8); if (UA && s.und[i]) c = glowOn(c, TONE, (s.und[i] * UA) >> 8); B[Y * W + X + x] = c; }
  }
}
const HW = 50, HH = 43, HC = 24.5, bump = (x, y, cx, cy, sx, sy, a) => a * exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const headHalf = (y) => { const v = (y + 0.5) / HH; return v < 0.45 ? 23.4 * sqrt(1 - ((0.45 - v) / 0.45) ** 2.4) : 23.4 * max(0, 1 - ((v - 0.45) / 0.55) ** 2.35) ** 0.8; };
function headSprite(turn) {
  const t = turn * 1.1, half = []; for (let y = 0; y < HH; y++) half[y] = headHalf(y);
  const z = (x, y) => 19 * sqrt(max(0.004, 1 - ((x - HC) / 24.2) ** 2 - ((y - 19.5) / 23.8) ** 2)) + bump(x, y, HC + t * 1.5, 28.5, 8.5, 4.6, 5.2) + bump(x, y, HC + t * 1.4, 20, 3, 6, 1.6)
    + [-1, 1].reduce((a, d) => a + bump(x, y, HC + d * 15.5 + t, 28, 4.5, 4, 2.2) + bump(x, y, HC + d * 11 + t, 10.5, 7.5, 2.3, 2) + bump(x, y, HC + d * 11.5 + t, 18, 7, 4.5, -2.6), 0) + bump(x, y, HC + t, 38, 4.5, 2.6, 1.8);
  const inside = (x, y) => abs(x - HC) < half[y];
  const muzzle = (x, y) => ((x - HC - t * 1.5) / 10) ** 2 + ((y - 32) / (y < 32 ? 7.5 : 11)) ** 2 < 1 + dith(x, y) * 0.35;
  // small scales on the forehead and temples, freckles on the cheeks
  const scale = (x, y) => { const X = x - round(t), row = floor(y / 3), a = (X + (row & 1) * 2) % 4, spot = hypot((X - HC) / 9, (y - 6) / 4.2) < 0.9 || hypot((abs(X - HC) - 19.5) / 4, (y - 18) / 9) < 0.9; return spot && ((y % 3 === 2 && a !== 0) || (y % 3 === 1 && a === 0)); };
  const FR = [[7, 25], [10, 27], [8, 30], [39, 27], [42, 25], [41, 30], [36, 30], [12, 31]];
  return sculpt(HW, HH, z, inside, (x, y) => {
    const cheek = min(hypot((x - HC - t + 15.5) / 5, (y - 27) / 3), hypot((x - HC - t - 15.5) / 5, (y - 27) / 3));
    if (cheek < 0.85 + dith(x, y) * 0.9) return INNER; return muzzle(x, y) ? BELLY : scale(x, y) ? SCALE : SKIN;
  }, (x, y) => (FR.some(([a, b]) => a + round(t) === x && b === y) ? -1.4 : 0) + (y > 36 ? (36 - y) * 0.12 : 0) + (y < 3 ? -0.6 : 0));
}
const BW = 66, BH = 44, BC = 32.5, BT = 8;   // body sprite: BT rows of hood above the shoulders
function bodySprite() {
  const half = (y) => min(28.5, 13 + sqrt(max(0, y - BT + 1)) * 4.4);
  const hood = (x, y) => { const u = (x - BC) / 22.5, v = (y - 7) / 7.6; return u * u + v * v; }, hole = (x, y) => { const u = (x - BC) / 14, v = (y - 5.5) / 5.6; return u * u + v * v; };
  const isHood = (x, y) => hood(x, y) < 1, isHole = (x, y) => hole(x, y) < 1;
  const z = (x, y) => {
    if (isHood(x, y) && !isHole(x, y)) return 7 * sqrt(max(0.02, (1 - hood(x, y)) * min(1, hole(x, y) - 0.96) * 4)) + 8;
    const h = half(max(y, BT)), u = (x - BC) / h, side = abs(x - BC);
    return 15 * sqrt(max(0.01, 1 - u * u)) + (y > BT + 4 ? 0.75 * sin(side * 0.42 + (y - BT) * 0.5) * max(0, (side - 10) / 14) : 0) + bump(x, y, BC, BT + 27, 15, 7, 1.6) + bump(x, y, BC, BT + 33, 26, 2.4, -1.2);
  };
  const spiral = (x, y) => (Math.atan2(y - BT - 16, x - BC) / (2 * PI) + 2 + hypot(x - BC, y - BT - 16) / 30) * 7 + dith(x, y) * 0.5;
  return sculpt(BW, BH, z, (x, y) => isHood(x, y) || (y >= BT && abs(x - BC) < half(y)), (x, y) => (LOOK.cloth ? LOOK.cloth(x - BC, y - BT) : LOOK.vest && abs(x - BC) > 13 + (y - BT) * 0.1 ? HAIR : DYE[floor(spiral(x, y)) % 7]), (x, y) => {
    if (isHole(x, y)) return -3.2; if (isHood(x, y)) return 0.15 - (hole(x, y) < 1.25 ? 0.9 : 0); const Y = y - BT, X = abs(x - BC); let b = -0.2;
    if (Y < 9) b -= max(0, 1.9 - hypot((x - BC) / 13, Y / 6) * 1.4);                                                     // shadow under his chin
    if (LOOK.pocket !== false) { if (Y === 26 && X < 11) b -= 1.6; if (Y > 26 && Y < 35 && abs(X - 11 - (Y - 26) * 0.55) < 0.6) b -= 1.6; if (Y === 28 && X < 10 && x & 1) b += 1.1; }   // pocket and stitches
    if (X < 0.6 && Y > 24) b -= 0.4; if (!LOOK.cloth && spiral(x, y) % 1 > 0.82) b += 0.7; return b;
  });
}
// hair: loose tufts on top, and long locks [x, y, length, outwards, thickness, bead row]
const TUFTS = [[-17, 1, 4, -4], [-9, -4, 4, -3], [-2, -6, 3, -2], [5, -5, 4, 3], [13, -2, 4, 4], [19, 3, 3, 3]];
const BACK = [[-15, 22, 30, -3, 2.2, 21], [-10, 26, 24, -2, 2, 0], [15, 22, 31, 3, 2.2, 0], [10, 26, 24, 2, 2, 17]], FRONT = [[-22, 8, 41, -2, 2.4, 30], [-18.5, 9, 30, -5, 1.8, 0], [22, 8, 38, 2, 2.4, 0], [18.5, 9, 32, 5, 1.8, 24]];
const PLANT = [[-1, -4, 8, -1.1, 0], [1, -6, 9, 1.05, 0], [-1, -9, 9, -0.75, 1], [1, -11, 9, 0.7, 1], [0, -14, 9, -0.35, 1], [0, -15, 9, 0.3, 2], [0, -16, 8, 0, 2]];
const ACTS = [['drag', 3, 6200], ['scratch', 2, 2600], ['yawn', 1.2, 3000], ['drum', 1.8, 2600], ['neck', 1.4, 3200], ['you', 1.6, 2600], ['window', 1.8, 4200], ['groove', 2, 6400], ['cough', 0.6, 1700], ['moth', 1.6, 4200], ['ears', 1.2, 1300], ['peace', 2.2, 3000]];
const BEADS = [C.beadR, C.beadW, C.beadB, C.beadY, C.beadW, C.beadB];
/* What looks.js draws with. */
const T = { put, rect, veil, puff, plot, ball, shade, dith, mix, hex: (() => { const m = new Map(); return (c) => { let v = m.get(c); if (v === undefined) m.set(c, v = hex(c)); return v; }; })(), C, INK, W, H }; T.R = (c, x, y, w, h) => rect(T.hex(c), x, y, w, h);
const near = (v, to, rate, dt) => v + (to - v) * (1 - exp(-rate * dt));

export class Scene {
  constructor(cv) {
    this.cv = cv; cv.width = W; cv.height = H; this.g = cv.getContext('2d', { alpha: false, willReadFrequently: true });
    this.img = this.g.createImageData(W, H); this.px = new Uint32Array(this.img.data.buffer); this.bg = new Uint32Array(W * H); this.layer = new Uint32Array(W * H); this.wall = new Uint8Array(W * H); this.cols = new Int8Array(W);
    this.heads = [-2, -1, 0, 1, 2].map(headSprite); this.body = bodySprite(); this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.rnd = Math.random;
    this.smoke = Array.from({ length: 160 }, () => ({ n: 60, on: 0, off: 0, c: 0, pc: 0, vel: 0.65, live: false, seen: true })); this.si = 0; this.keys = new Map(); this.playing = [];
    this.parts = Array.from({ length: 96 }, () => ({ k: 0, x: 0, y: 0, vx: 0, vy: 0, a: 1, m: 0, r: 1 })); this.pi = 0;
    // pose: all of these glide towards targets, so nothing snaps
    this.q = { open: 0.5, low: 0, lookX: 0, lookY: 0, turn: 0, dil: 0.5, browL: 0, browR: 0, sad: 0, smile: 0.6, gape: 0, skew: 0.5, bow: 0, tilt: 0, lean: 0, sleep: 0, tone: 0, headX: 0, puffed: 0 };
    this.sp = { head: [0, 0], earL: [0, 0], earR: [0, 0], hair: [0, 0], cord: [0, 0], cone: [0, 0] };          // springs: [offset, speed]
    this.hand = [0, 1].map((i) => ({ x: i ? 122 : 70, y: KEYY, vx: 0, tx: 0, ty: 0, up: 0, fx: [0, 0, 0, 0], fy: [0, 0, 0, 0], key: [0, 0, 0, 0], on: [0, 0, 0, 0] }));
    this.act = { id: '', t0: 0, dur: 1, p: 0 }; this.moth = { x: 140, y: 30, tx: 150, ty: 30, next: 0, sit: 0 }; this.nx = {};
    this.hit = -1e6; this.str = 0; this.energy = 0; this.val = 0; this.tens = 0; this.rich = 0; this.breath = 0; this.joint = 8; this.last = performance.now(); this.setVibe('lofi');
    let f = 0; const loop = () => { requestAnimationFrame(loop); if (!document.hidden && !this.manual && f++ % 2 === 0) this.draw(performance.now()); }; loop();
  }
  /** The kobold, room and instrument of a style from skins.js. */
  setLook(id) {
    if (this.lookId === id) return; this.lookId = id; const L = LOOK = LOOKS[id] || LOOKS.workshop; SLEEVE = L.sleeve || null; Object.assign(C, C0); for (const k in L.c) C[k] = hex(L.c[k]);
    BASE.forEach((r, m) => { const n = L.mats?.[m] ? rampOf(L.mats[m]) : BASE0[m]; for (let i = 0; i < 8; i++) r[i] = n[i]; }); WRIST = L.wrist === null ? null : (L.wrist || ['beadR', 'beadW', 'beadB', 'beadY', 'beadW', 'beadB']).map((k) => C[k]);
    this.body = bodySprite(); this.setVibe(this.vibe);
  }
  setVibe(id) {
    this.vibe = id; this.mood = MOOD[id] || MOOD.lofi; this.lamp = hex(this.mood.lamp);
    BASE.forEach((r, m) => r.forEach((c, i) => { RAMP[m][i] = mix(c, this.lamp, i > 3 ? (i - 3) * 13 : (3 - i) * 7); })); this.ramps = RAMP.map((r) => r.slice());
    this.paintDen();
  }
  /** Optional: tempo in bpm, so he nods in time between the notes. */
  setTempo(bpm) { this.bpm = bpm > 0 ? bpm : 0; }
  /** vel is optional: 1..127 (or 0..1). */
  note(ch, note, ms, root, vel) {
    const id = ch * 128 + note, was = this.keys.get(id); if (was && was.off === null) was.off = ms;
    let s; for (let i = 0; i < this.smoke.length; i++) { s = this.smoke[this.si]; this.si = (this.si + 1) % this.smoke.length; if (!s.live || s.off !== null) break; }   // never reuse a held note
    s.n = fold(note); s.on = ms; s.off = null; s.c = FNC[fnOf(note, root)]; s.pc = (((note - root) % 12) + 12) % 12; s.vel = vel > 1 ? min(1, vel / 127) : vel > 0 ? vel : 0.65; s.live = true; s.seen = false;
    this.keys.set(id, s); this.last = max(this.last, ms);
  }
  noteEnd(ch, note, ms) { const id = ch * 128 + note, s = this.keys.get(id); if (s) { if (s.off === null) s.off = max(ms, s.on + 30); this.keys.delete(id); } }

  /* ---- the den, painted once per vibe ---- */
  paintDen() {
    const keep = B; B = this.bg; const { lamp } = this, { sky } = this.mood, c = hex, R = (k, x, y, w, h) => rect(c(k), x, y, w, h);
    let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const L = LOOK, own = !!L.wall; if (own) L.wall(T); else {
    R('#0f0c0a', 0, 0, W, H);
    for (let y = 0; y < 88; y += 8) for (let x = -((y / 8) % 2) * 7; x < W; x += 14) { const k = r(); R(k < 0.3 ? '#221c16' : k < 0.7 ? '#1e1914' : '#262018', x, y, 13, 7); R(k < 0.5 ? '#2b241b' : '#29221a', x, y, 13, 1); R('#17130f', x, y + 6, 13, 1); if (k > 0.86) { R('#2d3520', x + 2, y + 5, 6, 2); R('#38432a', x + 3, y + 5, 2, 1); } if (k < 0.12) { R('#15110d', x + 5, y + 1, 1, 3); R('#15110d', x + 6, y + 3, 1, 2); } }
    R('#120f0b', 0, 88, W, 28); for (let x = 0; x < W; x += 24) R('#1b1610', x, 89, 22, 10); }
    // lamp light on the wall, and how much of the chord's light each wall pixel takes
    for (let y = 0; y < 95; y++) for (let x = 0; x < W; x++) { const d = hypot((x - CX) / 84, (y - 42) / 56), k = max(0, 1 - d), q = max(0, floor(k * 6 + dith(x, y) + 0.4)), o = y * W + x; B[o] = mix(B[o], lamp, q * (L.light ?? 11)); this.wall[o] = min(4, q); }
    // window
    const wx = 149, SKY = { rain: '#131a26 #1b2533 #243142 #30405a', aurora: '#0b1220 #10202c #173140 #1f4450', city: '#130d20 #20143a #352050 #552a5e', sunset: '#38234a #6d3a50 #b8603f #eaa050', storm: '#12141a #1b1e25 #272a32 #363a44', snow: '#121426 #1c1f3c #2a2f54 #3c4270' }[sky].split(' ').map(c);
    const F = L.frame || ['#1a120c', '#3a2c1e', '#5a4630']; R(F[0], wx - 4, 13, 38, 34); R(F[1], wx - 3, 14, 36, 32); R(F[2], wx - 3, 14, 36, 1);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 30; x++) put(SKY[clamp(round((y / 26) * 3 + dith(x, y) * 0.9), 0, 3)], wx + x, 17 + y);
    if (sky === 'sunset') { for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y < 24) put(c(y < 0 ? '#ffd98a' : '#f6b65e'), wx + 22 + x, 31 + y); R('#d98a5a', wx + 2, 24, 9, 1); R('#d98a5a', wx + 5, 23, 4, 1); R('#8f4a56', wx + 17, 27, 11, 1); }
    else if (sky !== 'rain' && sky !== 'storm') { for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y < 11 && (x + 2) ** 2 + (y + 1) ** 2 > 8) put(c('#e2dab2'), wx + 23 + x, 22 + y); for (const [x, y] of [[3, 4], [9, 8], [26, 13], [6, 13], [11, 3], [18, 9]]) put(c('#8e97a6'), wx + x, 17 + y); }
    if (sky === 'city') for (const [x, h, w] of [[0, 9, 6], [6, 14, 5], [12, 7, 5], [17, 12, 6], [23, 17, 6]]) { R('#0c0914', wx + x, 43 - h, w, h); R('#2a1c3c', wx + x, 43 - h, w, 1); for (let j = 2; j < h - 1; j += 3) for (let i = 1; i < w - 1; i += 2) if (r() < 0.55) R(r() < 0.5 ? '#e8a04a' : '#c070b0', wx + x + i, 43 - h + j, 1, 1); }
    else for (const [x, h] of [[0, 8], [5, 13], [11, 7], [18, 11], [24, 9]]) for (let i = 0; i < h; i++) { const w = floor(i / 4) + (i % 4 > 1 ? 1 : 0); R('#0a0f0c', wx + x + 2 - w, 43 - h + i, 1 + 2 * w, 1); if (sky === 'snow' && i % 4 === 3) R('#a9b4d0', wx + x + 2 - w, 43 - h + i, 2, 1); }
    R(F[1], wx + 14, 17, 2, 26); R(own ? F[0] : '#241a11', wx + 15, 17, 1, 26); R(own ? F[2] : '#5f4a32', wx - 5, 46, 40, 1); R(F[1], wx - 5, 47, 40, 2); R(F[0], wx - 4, 49, 38, 1);
    if (L.round) for (const [x, y, n] of [[0, 0, 5], [0, 1, 3], [0, 2, 2], [0, 3, 1], [0, 4, 1]]) for (const a of [0, 1]) for (const b of [0, 1]) R(F[1], a ? wx + 30 - n : wx, b ? 42 - y : 17 + y, n, 1);
    // curtain, and a cactus on the sill
    if (!own || L.curtain) for (let y = 0; y < 34; y++) for (let x = 0; x < 6 - (y > 12 ? 1 : 0); x++) put(c((L.curtain || ['#4a2f3a', '#5c3a46', '#3a2530', '#523442', '#33202a', '#2a1a22'])[x]), wx - 5 + x, 13 + y);
    const seat = () => {
    for (let y = 60; y < 96; y++) { const h = min(35, 22 + sqrt(y - 60) * 6.5) | 0; for (let x = -h; x <= h; x++) { const u = x / h, b = ((x + 60) % 12 === 0 && (y - 60) % 11 === 6) ? -1 : 0, l = 2.2 - u * 1.3 - (y - 60) / 22 + dith(x + 64, y) + (y < 63 ? 1 : 0) + b * 2; put(mix(c((L.chair || ['#1f1412', '#2c1b17', '#3a241d', '#4a2f25', '#5f3f30'])[clamp(round(l), 0, 4)]), lamp, 26), CX + x, y); } } };
    if (own) { L.props(T); if (L.chair) seat(); B = keep; return; }
    R('#8a4f33', wx + 24, 42, 6, 4); R('#a8643f', wx + 23, 41, 8, 1); R('#4d7a44', wx + 25, 35, 4, 6); R('#76a35a', wx + 25, 35, 1, 6); R('#4d7a44', wx + 29, 37, 2, 1); R('#4d7a44', wx + 30, 35, 1, 2); R('#e08aa0', wx + 26, 34, 2, 1);
    // shelf: jars, books, mushroom, little skull
    R('#54402a', 10, 38, 42, 1); R('#3f2f20', 10, 39, 42, 2); R('#120e0a', 11, 41, 40, 1); R('#2a1f15', 12, 41, 2, 4); R('#2a1f15', 47, 41, 2, 4);
    R('#33503f', 12, 30, 7, 8); R('#6d9550', 13, 33, 5, 4); R('#8fb964', 14, 34, 2, 1); R('#5d8a70', 13, 31, 1, 6); R('#6b5a3a', 13, 28, 5, 2); R('#8f7a50', 13, 28, 5, 1);
    R('#7a4640', 21, 29, 3, 9); R('#c9a45a', 21, 31, 3, 1); R('#4a5a70', 24, 31, 3, 7); R('#7488a0', 24, 31, 1, 7); R('#7a6a3a', 27, 30, 2, 8);
    R('#d8cba4', 33, 33, 3, 5); R('#a89a74', 35, 33, 1, 5); R('#a8483c', 30, 30, 9, 3); R('#c9665a', 32, 28, 5, 2); R('#a8483c', 35, 28, 3, 2); R('#f0e2c0', 32, 30, 2, 1); R('#f0e2c0', 36, 31, 1, 1); R('#f0e2c0', 35, 28, 1, 1);
    R('#cfc3a0', 42, 32, 6, 4); R('#cfc3a0', 43, 36, 4, 2); R('#eee4c4', 42, 32, 4, 1); R('#1c1712', 43, 34, 1, 1); R('#1c1712', 46, 34, 1, 1); R('#1c1712', 45, 37, 1, 1);
    // poster: moon over a mushroom
    R('#120e0a', 21, 45, 16, 19); R('#2c2740', 22, 46, 14, 17); R('#4a3f63', 22, 46, 14, 1); R('#d9b45a', 26, 48, 4, 5); R('#d9b45a', 25, 49, 6, 3); R('#f2dc92', 26, 49, 1, 2); R('#a8843e', 28, 51, 1, 1); for (const [x, y] of [[23, 48], [33, 50], [32, 47]]) R('#8e86a8', x, y, 1, 1); R('#c06a50', 25, 55, 8, 2); R('#c06a50', 27, 54, 4, 1); R('#d8cba4', 28, 57, 2, 4); R('#6f7f4a', 23, 61, 12, 1); R('#c9b98a', 23, 45, 2, 1); R('#c9b98a', 33, 45, 2, 1);
    seat();                                                                // old armchair behind him
    // amp, with cassettes and a mug on top
    R('#120e0a', 159, 61, 32, 35); R('#30271d', 160, 62, 30, 34); R('#5f4d36', 160, 62, 30, 1); R('#463828', 160, 63, 1, 32); R('#191510', 162, 70, 26, 24); R('#6d5a3e', 162, 64, 26, 5); R('#836d4c', 162, 64, 26, 1);
    for (let i = 0; i < 4; i++) { R('#2a2118', 164 + i * 5, 65, 3, 3); R('#d8c08a', 165 + i * 5, 65, 1, 1); } R('#d8c08a', 164, 90, 8, 1); R('#d8c08a', 166, 91, 4, 1);
    R('#2b3a44', 176, 58, 12, 3); R('#d8cba4', 178, 59, 6, 1); R('#5a3040', 177, 55, 11, 3); R('#d8cba4', 179, 56, 5, 1);
    R('#4b746d', 164, 55, 7, 6); R('#7fb0a5', 164, 55, 1, 6); R('#2c1a10', 165, 55, 5, 1); R('#4b746d', 171, 56, 2, 1); R('#4b746d', 172, 57, 1, 2); R('#4b746d', 171, 59, 1, 1);
    // plant pot, lava lamp stand
    R('#6b3f28', 26, 87, 12, 9); R('#8f5a3a', 26, 87, 3, 9); R('#a86c46', 25, 84, 14, 3); R('#c48a5c', 25, 84, 14, 1); R('#5a3520', 25, 87, 14, 1);
    R('#4a3d2c', 8, 83, 9, 4); R('#6d5a3e', 8, 83, 9, 1); R('#4a3d2c', 10, 61, 5, 3); R('#6d5a3e', 10, 61, 5, 1);
    B = keep;
  }

  /* ---- one frame ---- */
  draw(t) {
    if (this.pt === undefined || t < this.pt - 500) { for (const k in this.nx) delete this.nx[k]; this.act.id = ''; this.pt = t - 16; }
    const dt = clamp(t - this.pt, 0, 60) / 1000; this.pt = t; const still = this.calm.matches; RAMP.forEach((r, i) => r.set(this.ramps[i]));
    this.sense(t, dt); this.feel(t, dt, still); this.move(t, dt, still);
    B = this.px; B.set(this.bg); this.den(t, still); this.bars(t, still, 0, 1);
    this.torso(t); this.face(t, dt, still); this.bars(t, still, 68, 0.22);
    this.synth(t, still); this.arms(t); this.particles(dt, still); if (!still) this.fly(t, dt);
    if (LOOK.post) this.print(LOOK.post); this.g.putImageData(this.img, 0, 0);
  }
  // looks that are printed with few inks: 'dot' has four greens, 'ink' four greys and leaves strong colours alone
  print(kind) {
    const D = this.px, dot = kind === 'dot', ink = dot ? DOT : GREY; for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) {
      const c = D[o], r = c & 255, g = c >> 8 & 255, b = c >> 16 & 255, hi = max(r, g, b); if (!dot && hi - min(r, g, b) > 70) { D[o] = r > 200 && g > 140 ? YELLOW : r > g ? RED : ink[1]; continue; }
      D[o] = ink[clamp(floor((r * 0.3 + g * 0.55 + b * 0.15) / 64 + dith(x, y) * 0.55), 0, 3)];
    }
  }
  due(k, t, a, b) { const n = this.nx[k]; if (n === undefined || n > t + b * 4) { this.nx[k] = t + (a + this.rnd() * (b - a)) * 0.6; return false; } if (t < n) return false; this.nx[k] = t + a + this.rnd() * (b - a); return true; }
  kick(k, v) { this.sp[k][1] += v; }

  // what is sounding, how hard, and what kind of chord it is
  sense(t, dt) {
    const P = this.playing; P.length = 0; let set = 0, newest = 0, fresh = 0, vel = 0;
    for (const s of this.smoke) {
      if (!s.live || s.on > t) continue; if (s.off !== null && t - s.off > 4400) { s.live = false; continue; }
      if (!s.seen) { s.seen = true; if (t - s.on < 400) { fresh++; vel = max(vel, s.vel); } }
      if (s.off === null || s.off > t) { P.push(s); set |= 1 << s.pc; if (s.on >= newest) { newest = s.on; this.tone = s.c; } }
    }
    this.since = P.length ? t - newest : 0;
    if (fresh) {
      const first = t - this.hit > 90; if (first) this.str = 0; const s = clamp(vel * 0.9 + min(6, P.length) * 0.05, 0.2, 1.2), add = max(0, s - this.str);
      if (first) { this.hit = t; this.anchor = t; this.onHit(t, s); }
      this.str = max(this.str, s); this.energy = min(1, this.energy + add * 0.28); this.kick('head', add * 75); this.kick('earL', -add * 130); this.kick('earR', -add * 145); this.kick('hair', add * 60 * (this.rnd() < 0.5 ? -1 : 1)); this.kick('cone', add * 90);
    }
    this.energy *= exp(-dt * 0.35); this.beat = max(0, 1 - (t - this.hit) / 260) * min(1.1, this.str + 0.15);
    if (P.length > 1) {
      const has = (n) => (set >> n) & 1, m = this.mood; let v = m.val, k = 0, n = 0; for (let i = 0; i < 12; i++) n += has(i);
      if (has(4)) v += 0.6; else if (has(3)) v -= 0.55; if (has(6) && !has(7)) { v -= 0.3; k += 0.7; } if (has(8) && has(4) && !has(7)) k += 0.6; if (has(4) && has(10)) k += 0.35; if (has(1)) k += 0.4; if (has(3) && has(4)) k += 0.3;
      this.val = near(this.val, clamp(v, -1, 1), 5, dt); this.tens = near(this.tens, min(1, k), 5, dt); this.rich = near(this.rich, clamp((n - 3) / 2, 0, 1), 5, dt);
    } else { this.val = near(this.val, this.mood.val, 0.5, dt); this.tens = near(this.tens, 0, 1, dt); this.rich = near(this.rich, 0, 1, dt); }
  }
  onHit(t, s) {
    if (this.q.sleep > 0.5) { this.startle = t; this.kick('head', -120); this.kick('earL', -420); this.kick('earR', -420); this.kick('hair', 200); }
    this.act.id = ''; this.phrase = (this.phrase || 3 + floor(this.rnd() * 5)) - 1; if (!this.phrase) this.blow = t + 220 + this.rnd() * 300;
    if (s > 0.75) this.moth.sit = 0;
  }

  // targets for his face and body
  feel(t, dt, still) {
    const q = this.q, P = this.playing, quiet = P.length ? 0 : t - this.last, bite = this.mood.bite, near1 = (k, to, rate) => { q[k] = near(q[k], to, rate, dt); };
    const dozy = still ? (quiet > 45000 ? 1 : 0) : ease((quiet - 40000) / 14000), startled = this.startle && t - this.startle < 1100; near1('sleep', startled || P.length ? 0 : dozy > 0.98 ? 1 : dozy * 0.6 * (0.55 + 0.45 * sin(t / 1300)), P.length ? 9 : 1.6);
    const asleep = this.asleep = q.sleep > 0.85, bliss = this.bliss = P.length && this.since > 2200 ? ease((this.since - 2200) / 900) : 0, beat = this.beat;
    // blinking: uneven, sometimes twice, sometimes slow
    if (this.due('blink', t, 1400, 6200)) { this.blinkT = t; const r = this.rnd(); this.blinkLen = r < 0.2 ? 420 : 130; if (r > 0.8) this.nx.blink = t + 260; }
    const bk = this.blinkT ? (t - this.blinkT) / this.blinkLen : 9, blink = bk < 1 ? sin(bk * PI) : 0;
    // where he looks
    if (this.due('glance', t, P.length ? 900 : 1500, P.length ? 3400 : 5200)) { const r = this.rnd(); this.gaze = P.length ? (r < 0.5 ? 'hands' : r < 0.7 ? 'you' : r < 0.85 ? 'up' : 'side') : (r < 0.3 ? 'you' : r < 0.5 ? 'window' : r < 0.65 ? 'moth' : r < 0.8 ? 'hands' : 'side'); this.side = this.rnd() < 0.5 ? -1 : 1; }
    let avg = 0; for (const s of P) avg += KX[s.n].x; avg = P.length ? avg / P.length : CX; const m = this.moth, A = this.act;
    // idle habits
    if (!P.length && !still && !asleep && dozy < 0.3 && quiet > 2200 && !A.id && this.due('act', t, 1800, 6500)) this.begin(t);
    if (A.id) { A.p = (t - A.t0) / A.dur; if (A.p >= 1 || P.length) { if (A.id === 'light') this.joint = 8; A.id = ''; } } const id = A.id, p = A.p, during = (a, b) => ease((p - a) / 0.08) * ease((b - p) / 0.08);
    const g = id === 'peace' ? 'you' : id === 'window' ? 'window' : id === 'moth' ? 'moth' : id === 'you' ? 'you' : id === 'drum' ? 'hands' : this.gaze;
    let lx = 0, ly = 0, turn = 0; if (g === 'hands') { lx = clamp((avg - CX) / 14, -3, 3); ly = 1.6; turn = lx * 0.35; } else if (g === 'window') { lx = 3; ly = -0.4; turn = 2; } else if (g === 'moth') { lx = clamp((m.x - CX) / 14, -3, 3); ly = clamp((m.y - 44) / 9, -2, 2); turn = lx * 0.6; } else if (g === 'up') { ly = -2; lx = this.side; } else if (g === 'side') { lx = this.side * 2.4; ly = 0.4; turn = this.side; }
    if (P.length && g !== 'hands') turn += clamp((avg - CX) / 50, -1, 1) * 0.5;
    near1('lookX', lx, 16); near1('lookY', ly, 16); near1('turn', still ? 0 : turn, 5);
    // lids, brows, mouth
    let open = 0.47 - this.val * -0.05 + beat * 0.42 - bliss * (this.val < -0.2 ? 0.34 : 0.52) - q.sleep * 0.6, low = max(0, this.val) * 0.18 + bliss * 0.25, bl = beat * 2.4, br = beat * 2.8 + 0.8, sad = max(0, -this.val) * 2 - bite * 1.5 * (P.length ? 1 : 0.5) * (1 - bliss);
    let smile = 0.95 + this.val * 0.75 + bliss * 0.3 - this.tens * 0.5, gape = beat > 0.45 ? (beat - 0.35) * (3 + bite * 4) : 0, skew = 0.55 + this.tens * 0.8, tilt = this.tens * 0.09 - max(0, -this.val) * 0.05, bow = max(0, -this.val) * 1.4 + bliss * 1.5, hx = 0, puffed = 0, dil = 0.35 + this.rich * 0.4 + bliss * 0.3;
    br += this.tens * 2.2; bl -= this.tens * 1; if (g === 'up') { bow -= 1; bl += 1; br += 1; }
    if (!still) { const s = bliss ? 1100 : 2300; tilt += sin(t / s) * (0.015 + bliss * 0.05 + this.energy * 0.02) + sin(t / 3700) * 0.02; hx = sin(t / s + 0.6) * (bliss * 2 + 0.6); }
    if (startled) { open = 1.05; bl = br = 4; smile = -0.3; gape = 2.5; sad = 1; low = 0; dil = 0; bow = -2; }
    if (asleep) { smile = 0.1; gape = 1.6 + sin(this.breath) * 0.8; bow = 9 + sin(this.breath) * 0.8; tilt = 0.13 + (still ? 0 : sin(t / 9000) * 0.05); low = 0; sad = 0.6; } else bow += q.sleep * 9;
    if (id === 'drag') { const pull = during(0.13, 0.36), out = during(0.5, 0.78); open -= pull * 0.3; puffed = pull; gape += out * 2; smile = smile * (1 - out) - pull * 0.2; low += pull * 0.2; bow -= out * 2.5; tilt += out * -0.06; bl += pull; br += pull; if (out > 0.5) open = 0.3; }
    if (id === 'light') { const f = during(0.2, 0.7); open -= f * 0.2; bow += f * 1.5; puffed = f * 0.7; }
    if (id === 'scratch') { const k = during(0.12, 0.85); open -= k * 0.55; tilt -= k * 0.13; smile += k * 0.6; hx -= k * 2; low += k * 0.2; }
    if (id === 'yawn') { const k = during(0.1, 0.75); open -= k * 0.6; gape += k * 8; bow -= k * 3; bl += k * 3; br += k * 3; low += k * 0.3; smile *= 1 - k; }
    if (id === 'peace') { const k = during(0.14, 0.86); smile += k * 0.7; low += k * 0.25; tilt -= k * 0.08; br += k * 1.5; hx -= k * 2; }
    if (id === 'neck') { tilt += (p < 0.48 ? -during(0.05, 0.48) : during(0.52, 0.95)) * 0.2; open -= 0.3; }
    if (id === 'you') { const k = during(0.15, 0.8); br += k * 3.2 * (0.5 + 0.5 * sin(p * 26)); smile += k * 0.5; skew += k * 0.5; tilt += k * 0.05; if (p > 0.6 && p < 0.72) this.wink = t; }
    if (id === 'groove') { const b = sin((t - A.t0) / 1000 * PI * 2 * ((this.bpm || 84) > 110 ? (this.bpm || 84) / 2 : this.bpm || 84) / 60); bow += b * 1.7 + 1; open -= 0.4; smile += 0.4; hx += sin((t - A.t0) / 1400) * 2; }
    if (id === 'cough') { const b = p < 0.75 ? abs(sin(p * 14)) : 0; open -= b * 0.6; gape += b * 4; bow += b * 3; low += b * 0.3; puffed = b * 0.5; }
    if (id === 'moth' && !m.sit) { open += 0.12; bl += 1; br += 1; }
    // in time between the notes, when the app tells the tempo
    if (this.bpm && P.length && !still) { const per = 60000 / this.bpm * (this.bpm > 110 ? 2 : 1), ph = ((t - (this.anchor || t)) % per) / per; bow += exp(-ph * 5) * (0.8 + this.energy * 1.4) * (1 - bliss * 0.4); }
    if (still) { bow = asleep ? 9 : bliss; tilt = asleep ? 0.13 : 0; }
    near1('open', clamp(open, 0, 1.1) - (open < 0.06 ? 0.1 : 0), beat > 0.3 ? 30 : 9); near1('low', low, 8); near1('browL', bl, 14); near1('browR', br, 14); near1('sad', sad, 7); near1('smile', clamp(smile, -0.8, 1.6), 8); near1('gape', gape, 20); near1('skew', skew, 6); near1('bow', bow, id === 'cough' || this.bpm ? 18 : 6); near1('tilt', tilt, 5); near1('headX', hx, 5); near1('puffed', puffed, 10); near1('dil', clamp(dil, 0, 1), 5);
    if (this.due('shift', t, 5000, 14000)) this.weight = (this.rnd() - 0.5) * 7; near1('lean', still ? 0 : clamp((avg - CX) * 0.07, -5, 5) + (this.weight || 0) * (P.length ? 0.4 : 1) * (asleep ? 0 : 1), 2.2);
    this.lid = max(0, q.open * (1 - blink)); this.wk = this.wink && t - this.wink < 160 ? 0 : 1; near1('tone', P.length ? 0.45 + beat * 0.55 : 0, P.length ? 14 : 2.5);
  }
  begin(t) {
    let sum = 0; for (const a of ACTS) if (a[0] !== this.a1 && a[0] !== this.a2) sum += a[1]; let r = this.rnd() * sum, pick = ACTS[0]; for (const a of ACTS) if (a[0] !== this.a1 && a[0] !== this.a2 && (r -= a[1]) <= 0) { pick = a; break; }
    this.play(this.joint < 4 ? 'light' : pick[0], t);
  }
  play(id, t) { const A = this.act; A.id = id; A.t0 = t; A.p = 0; A.dur = (ACTS.find((a) => a[0] === id)?.[2] || 3200) * (0.9 + this.rnd() * 0.25); this.a2 = this.a1; this.a1 = id; this.rings = this.rnd() < 0.4; this.ringN = 0; if (id === 'moth') this.moth.sit = 0; }

  // springs, breath, hands
  move(t, dt, still) {
    const spring = (k, to, stiff, damp) => { const s = this.sp[k]; s[1] += ((to - s[0]) * stiff - s[1] * damp) * dt; s[0] = clamp(s[0] + s[1] * dt, -14, 14); }, q = this.q, id = this.act.id, p = this.act.p;
    if (!still && !this.asleep && this.due('earL', t, 2500, 9000)) this.kick('earL', this.rnd() < 0.5 ? 170 : -170); if (!still && this.due('earR', t, 3000, 11000)) this.kick('earR', this.rnd() < 0.5 ? 170 : -170); if (id === 'ears' && !still) { this.kick(p < 0.5 ? 'earL' : 'earR', sin(t / 28) * 60); }
    const droop = q.sleep * 11 + max(0, -this.val) * 4 + this.bliss * 3 - this.energy * 2; spring('head', 0, 190, 15); spring('earL', droop, 120, 9); spring('earR', droop + 1, 105, 8.5); spring('hair', still ? 0 : sin(t / 700) * 0.6, 90, 6); spring('cord', q.lean * -0.4, 60, 4); spring('cone', 0, 260, 12);
    this.breath += dt * (still ? 0 : this.asleep ? 1.7 : 2 + this.energy * 1.5); this.rise = still ? 0 : sin(this.breath) > 0.25 || (id === 'drag' && p > 0.13 && p < 0.5) || (id === 'yawn' && p < 0.6) ? 1 : 0;
    this.hx = CX + q.headX + q.lean * 0.9 + q.turn * 0.6; this.hy = 23 - this.rise * (sin(this.breath - 0.5) > 0.2 ? 1 : 0) + q.bow + (still ? this.beat * 2 : this.sp.head[0] * 1.1);
    // split the chord at its widest gap, one part per hand
    const P = this.playing, xs = this.xs || (this.xs = []), [L, R] = this.hand; xs.length = 0; for (const s of P) { const x = KX[s.n].x + (KX[s.n].w >> 1); let i = xs.length; while (i && xs[i - 1] > x) { xs[i] = xs[i - 1]; i--; } xs[i] = x; }
    let cut = 0; if (xs.length > 1) { let g = -1; for (let i = 1; i < xs.length; i++) { const d = xs[i] - xs[i - 1] - abs(i - xs.length / 2) * 1.5; if (d > g) { g = d; cut = i; } } } else if (xs.length) cut = xs[0] < CX ? 1 : 0;
    const mean = (a, b, d) => { if (b <= a) return d; return (xs[a] + xs[b - 1]) / 2; }; const rest = !P.length && t - this.last > 900;   // between notes the hands wait where they are
    L.tx = clamp(mean(0, cut, rest ? 66 : L.tx || 66), 28, 128); R.tx = clamp(mean(cut, xs.length, rest ? 126 : R.tx || 126), 62, 170); if (R.tx < L.tx + 17) { const mid = (L.tx + R.tx) / 2; L.tx = mid - 8.5; R.tx = mid + 8.5; }
    this.aim(L, 0, cut, dt, t, 0); this.aim(R, cut, xs.length, dt, t, 1);
    // joint burns down slowly
    if (!still && !this.asleep) this.joint = max(3, this.joint - dt * (id === 'drag' && p < 0.36 && p > 0.13 ? 0.35 : 0.018));
  }
  aim(h, a, b, dt, t, side) {
    const id = this.act.id, p = this.act.p, xs = this.xs, n = min(4, b - a), d = side ? 1 : -1; let x = h.tx, y = KEYY + (this.playing.length ? 0 : 0.6), up = 0;
    const lift = (k, X, Y) => { x += (X - x) * k; y += (Y - y) * k; up = max(up, k); }, hx = this.hx, hy = this.hy;
    if (id === 'drag' && side) { const k = ease(p / 0.1) * ease((1 - p) / 0.1), away = ease((p - 0.36) / 0.08) * ease((0.86 - p) / 0.07); lift(k, hx + 17 + away * 15, hy + 34 + away * 6); }
    if (id === 'light' && !side) { const k = ease(p / 0.16) * ease((1 - p) / 0.2); lift(k, hx + 14, hy + 42); }
    if (id === 'scratch' && !side) { const k = ease(p / 0.14) * ease((1 - p) / 0.16); lift(k, hx - 22 + sin(t / 45) * 1.5 * k, hy + 7 + cos(t / 45) * 1.5 * k); }
    if (id === 'peace' && side) { const k = ease(p / 0.13) * ease((1 - p) / 0.13); lift(k, hx + 33 + sin(t / 260) * 1.2, hy + 32); }
    if (id === 'cough' && side) { const k = ease(p / 0.14) * ease((1 - p) / 0.16); lift(k, hx + 6, hy + 36); }
    const rate = up ? 14 : n ? 28 : 9; h.vx = x - h.x; h.x = near(h.x, x, rate, dt); h.y = near(h.y, y - (up ? 0 : min(5, abs(h.vx) * 0.18)), up ? 14 : 18, dt); h.up = up > 0.25 && h.y < KEYY - 8 ? 1 : h.y < KEYY - 10 ? 1 : 0;
    for (let i = 0; i < 4; i++) { h.on[i] = 0; let tx = (i - 1.5) * 3.7, ty = 5.5 + (i === (side ? 0 : 3) ? -1.4 : i === 1 || i === 2 ? 0.8 : 0); if (id === 'drum') ty += max(0, sin(t / 62 - (side ? i : 3 - i) * 0.9 - side)) * -3; h.fx[i] = near(h.fx[i], tx, 16, dt); h.key[i] = ty; }
    for (let j = 0; j < n; j++) { const i = n === 1 ? (side ? 1 : 2) : round(j * 3 / (n - 1)), k = xs[a + round(j * (b - a - 1) / max(1, n - 1))]; h.on[i] = 1; h.fx[i] = near(h.fx[i], clamp(k - h.x, -9, 9), 22, dt); h.key[i] = 8.6 - (this.beat > 0.75 ? 2.5 : 0); }
    // keep the fingers in order and apart
    for (let i = 1; i < 4; i++) if (h.fx[i] < h.fx[i - 1] + 3) { const m = (h.fx[i] + h.fx[i - 1]) / 2; h.fx[i - 1] = m - 1.5; h.fx[i] = m + 1.5; } for (let i = 0; i < 4; i++) h.fy[i] = near(h.fy[i], h.key[i], 30, dt);
  }

  /* ---- painting ---- */
  // put the scratch layer on the screen, turned a little about (cx, cy), with an ink outline
  compose(x0, y0, x1, y1, cx = 0, cy = 0, tilt = 0) {
    const S = this.layer, D = this.px, cols = this.cols; x0 = max(1, floor(x0)); y0 = max(1, floor(y0)); x1 = min(W - 2, x1 | 0); y1 = min(H - 2, y1 | 0); for (let x = x0; x <= x1; x++) cols[x] = round(tilt * (x - cx));
    for (let y = y0; y <= y1; y++) { const sh = round(tilt * (y - cy)); for (let x = x0; x <= x1; x++) { const sx = x + sh, sy = y - cols[x]; if (sx < 1 || sx >= W - 1 || sy < 1 || sy >= H - 1) continue; const o = sy * W + sx, c = S[o]; if (c) D[y * W + x] = c; else if (S[o - 1] || S[o + 1] || S[o - W] || S[o + W]) D[y * W + x] = INK; } }
    S.fill(0); B = D;
  }
  den(t, still) {
    const sec = t / 1000, P = this.playing, q = this.q, { sky } = this.mood, D = this.px, wall = this.wall;
    // the chord colours the wall behind him
    const glow = q.tone * (0.5 + this.beat) * 26 | 0; if (glow > 1 && this.tone) for (let y = 0, o = 0; y < 95; y++) for (let x = 0; x < W; x++, o++) { const w = wall[o]; if (w) D[o] = mix(D[o], this.tone, (glow * w) >> 2); }
    // string lights, one per pitch class
    for (let i = 0; i < 12; i++) {
      const x = 4 + i * 17, y = 6 + round(sin((i % 4) / 3 * PI) * 3); let on = null; for (const s of P) if (s.n % 12 === i) on = s;
      const y2 = 6 + round(sin(((i + 1) % 4) / 3 * PI) * 3); for (let j = 0; j < 17; j++) put(C.wire, x + 1 + j, y - 1 + (y2 - y) * j / 17 + sin(j / 17 * PI) * 2);
      if (on) { puff(on.c, 0.35, x + 0.5, y + 1.5, 6); rect(on.c, x, y, 2, 3); put(C.spec, x, y); } else if (LOOK.bulb === 'shroom') { rect(C.bulb, x - 1, y, 4, 2); put(C.spec, x, y); rect(C.cord, x, y + 2, 2, 2); } else { rect(C.bulb, x, y, 2, 3); if (!still && sin(sec * 0.7 + i * 2.4) > 0.8) put(C.cup, x, y + 1); } put(C.wire, x, y - 1);
    }
    // weather
    if (!still) {
      if (sky === 'rain' || sky === 'storm') for (let i = 0; i < 18; i++) { const y = (i * 7.3 + sec * (36 + (i % 3) * 8)) % 26, x = (i * 11.7 - y * 0.2 + 60) % 30; if (x < 13.4 || x > 16) veil(C.rain, 0.22 + (i % 3) * 0.12, 149 + x, 17 + min(y, 23), 1, 3); }
      if (sky === 'snow') for (let i = 0; i < 20; i++) { const y = (i * 7.3 + sec * (4 + i % 3)) % 26, x = (i * 11.7 + sin(sec * 0.8 + i) * 2 + 30) % 30; if (x < 13.4 || x > 16) veil(C.rain, 0.8, 149 + x, 17 + y); }
      if (sky === 'aurora') for (let x = 0; x < 30; x++) { if (x === 14 || x === 15) continue; const y = 23 + sin(x * 0.3 + sec * 0.35) * 3 + sin(x * 0.13 - sec * 0.21) * 2, h = 4 + sin(x * 0.7 + sec) * 2 | 0; veil(FNC.sus, 0.5, 149 + x, y, 1, 3); veil(FNC.sus, 0.22, 149 + x, y - h, 1, h); veil(FNC.seven, 0.2, 149 + x, y + 3, 1, 2); }
      if (sky === 'city' && this.due('lamp', t, 700, 3800)) this.lampOff = floor(this.rnd() * 5); if (sky === 'city' && this.lampOff !== undefined) rect(hex2, 149 + [1, 7, 13, 18, 24][this.lampOff], 35, 1, 1);
      if (sky === 'sunset') { const x = (sec * 2.2) % 70; if (x < 28 && (x < 12.5 || x > 16)) { const f = floor(sec * 5) % 2; put(INK, 149 + x, 22 + sin(sec) * 1.5); put(INK, 148 + x, 21 + f + sin(sec) * 1.5); put(INK, 150 + x, 21 + f + sin(sec) * 1.5); } }
      if (sky === 'storm' && this.due('bolt', t, 5000, 17000)) { this.bolt = t; this.boltX = floor(this.rnd() * 9); }
    }
    const b = this.bolt ? t - this.bolt : 1e9, fl = this.flash = sky === 'storm' && (b < 70 || (b > 130 && b < 240)) ? 1 : 0; if (fl) { veil(C.flash, 0.4, 149, 17, 14, 26); veil(C.flash, 0.4, 165, 17, 14, 26); let x = 151 + this.boltX; for (let i = 0; i < 18; i++) { x += [1, 0, -1, 1, 0, 1, -1][(i * 3 + this.boltX) % 7]; put(C.spec, x, 17 + i); } }
    const own = !!LOOK.wall; if (LOOK.anim) LOOK.anim(T, { t, sec, still, P, tone: this.tone || this.lamp, beat: this.beat, cone: this.sp.cone[0], rnd: this.rnd, spawn: (...a) => this.spawn(...a) });
    // lava lamp
    if (!own || LOOK.lava) { rect(C.lavaBg, 9, 64, 7, 19); for (let i = 0; i < 4; i++) { const y = 73.5 + sin(sec * (0.23 + i * 0.09) + i * 2) * 7.5, r = 1.3 + (i % 3) * 0.45; for (let yy = -3; yy < 4; yy++) for (let xx = 9; xx < 16; xx++) { const Y = round(y + yy), d = hypot(xx - 12 - sin(sec * 0.3 + i * 1.7) * 1.4, Y - y); if (d < r + 0.4 && Y > 63 && Y < 83) put(d < r - 0.9 ? C.lavaL : C.lava, xx, Y); } } veil(C.lava, 0.09, 4, 58, 17, 30); veil(C.spec, 0.25, 10, 65, 1, 15); }
    // plant; the leaves move with the air and shake on loud hits
    const air = still ? 0 : sin(sec * 0.8) * 0.05 + this.sp.cone[0] * 0.02; if (!own || LOOK.plant) { for (let i = 0; i < 17; i++) put(C.leafD, 32 + air * i * 1.2, 84 - i);
    for (const [px, py, n, a0, c] of PLANT) { const a = a0 + air * 2.2; for (let i = 0; i < n; i++) { const k = i / n, x = 32 + px + sin(a) * i * 1.15 + air * -py, y = 84 + py - cos(a) * i * 0.85 + k * k * abs(a0) * 4, w = k < 0.2 || k > 0.8 ? 1 : 2; rect(c === 2 ? C.leaf : c ? C.leaf : C.leafD, x, y, w, 1); put(c ? C.leafL : C.leaf, x, y - 1); } } }
    // amp: the cone moves with the sound
    if (own && !LOOK.cone) return;
    const pump = clamp(abs(this.sp.cone[0]) * 0.8 + (P.length && !still ? 0.4 + sin(t / 26) * 0.4 : 0), 0, 3); for (let y = 71; y < 93; y++) for (let x = 163; x < 187; x++) { const d = hypot(x - 174.5, y - 81.5); if (d < 10.5) D[y * W + x] = d < 3 + pump * 0.5 ? C.blackL : d < 8 - pump * 0.4 ? C.coneL : C.cone; if ((x + y) & 1 && y & 1) D[y * W + x] = C.grille; }
    rect(P.length ? C.ledOn : C.led, 185, 65, 2, 2); if (P.length) veil(C.ledOn, 0.16, 182, 62, 8, 8);
    if (!still && !own && this.rnd() < 0.05) this.spawn('t', 167 + this.rnd() * 2, 53, 0, -0.16, 70, 1);
  }
  bars(t, still, from, dim) {
    const V = 0.026, sec = t / 1000;
    for (const s of this.smoke) {
      if (!s.live || s.on > t) continue; const k = KX[s.n], bot = KEYY - (s.off !== null && s.off < t ? (t - s.off) * V : 0), top = max(2, from, KEYY - (t - s.on) * V);
      for (let y = floor(bot) - 1; y >= top; y--) { const up = (KEYY - y) / KEYY, sway = still ? 0 : sin(y * 0.09 + sec * 1.3 + s.n) * up * 4 + sin(y * 0.21 - sec * 0.9 + s.n) * up * 1.5, a = (0.62 + s.vel * 0.35 - up * 0.88) * dim; if (a > 0.03) { const w = k.w + (up > 0.5 ? 1 : 0), x = k.x + sway - (up > 0.5 ? 1 : 0); veil(s.c, a * 0.6, x, y, 1); veil(s.c, a, x + 1, y, w - 2); veil(s.c, a * 0.6, x + w - 1, y, 1); } }
    }
  }
  torso(t) {
    const q = this.q; B = this.layer; TONE = this.flash ? C.flash : this.playing.length || q.tone > 0.05 ? this.tone : this.lamp; RA = this.flash ? 220 : 80 + q.tone * 110 | 0; UA = q.tone * (45 + this.beat * 70) | 0; AMB = this.flash ? 1 : 0;
    const by = 62, lean = q.lean, ry = -this.rise, at = (y) => CX + lean * (1 - (y + BT) / BH); stamp(this.body, CX - 32, by - BT, lean, this.rise, BT + 19);
    if (LOOK.neck) { LOOK.neck(T, { at, by: by + ry, sw: clamp(this.sp.cord[0] + this.sp.hair[0] * 0.3, -3, 3), t }); return this.compose(50, 48, 144, 98); }
    // bead necklace with a peace sign; it swings
    const sw = clamp(this.sp.cord[0] + this.sp.hair[0] * 0.3, -3, 3), px = at(18) + sw, py = by + 21 + ry + abs(sw) * -0.3;
    for (let i = 0; i <= 26; i++) { const u = i / 13 - 1, x = at(4) + u * 13 + sw * (1 - u * u), y = by + 2 + ry + (1 - u * u) * 13; put(INK, x, y + 1); put(BEADS[i % 6], x, y); }
    for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const d = hypot(u, v), leg = v > 0 && abs(abs(u) - v * 0.8) < 0.75, X = round(px) + u, Y = round(py) + v; if (d < 6.9) put(d > 5.9 ? INK : d > 4.4 ? (u + v < -2 ? C.goldL : u + v > 4 ? C.goldD : C.gold) : u === 0 || leg ? (u + v < 0 ? C.goldL : C.gold) : INK, X, Y); }
    this.compose(50, 48, 144, 98);
  }
  face(t, dt, still) {
    const q = this.q, hx = round(this.hx), y = round(this.hy), ox = hx - 25, tf = round(q.turn), beat = this.beat, asleep = this.asleep; B = this.layer; const ear = [this.sp.earL[0], this.sp.earR[0]];
    // ears bend like leaves; the left one has a bite missing, the right one rings
    for (let s = 0; s < 2; s++) { const d = s ? 1 : -1, e = still && !asleep ? ear[s] * 0.5 : ear[s]; for (let i = 0; i < 28; i++) {
      const k = i / 27, bend = e * k * k; let top = round(11 - 13 * k + bend), bot = max(top + 1, round(29 - 28 * k ** 0.8 + bend)); if (!s && i > 13 && i < 18) bot -= i === 14 || i === 17 ? 1 : 3; const x = hx + (s ? 21 + i : -22 - i) - round(tf * 0.5); bot = max(top + 1, bot);
      for (let j = top; j < bot; j++) { const m = (j - top) / (bot - top), inner = i > 1 && i < 23 && m > 0.26 && m < 0.8 && bot - top > 4, vein = inner && ((abs(m - 0.5) < 0.06 && k < 0.7) || (i % 7 === 4 && m > 0.5 && m < 0.72)); plot(inner ? INNER : SKIN, (s ? 0.25 : -0.25) + (inner ? -(m - 0.5) * 0.5 : 0) + (s && m > 0.8 ? 0.4 : 0), inner ? (m < 0.4 ? 0.65 : 0.1 - m * 0.4) : m < 0.3 ? -0.65 : 0.5, (vein ? -1.1 : 0) - (inner ? 0.5 : 0) - (1 - k) * 0.5, x, y + j); }
    } }
    const ex = hx + 34 - round(tf * 0.5), ey = y + 11 + round(ear[1] * 0.27), sw = round(clamp(this.sp.hair[0] * 0.5, -1, 1)); rect(C.gold, ex, ey, 3, 1); rect(C.gold, ex - 1, ey + 1, 1, 3); rect(C.goldD, ex + 3, ey + 1, 1, 3); rect(C.goldD, ex + sw, ey + 4, 3, 1); put(C.goldL, ex, ey); put(C.gold, ex + 6, ey - 5); put(C.goldL, ex - 6, ey + 1);
    const hv = clamp(this.sp.hair[0], -5, 5), jump = clamp(-this.sp.head[1] * 0.02, -1, 2), hc = hx - round(tf * 0.3); const L = LOOK, o = L.hair ? this.o || (this.o = {}) : null; if (o) { Object.assign(o, { x: hc, y, cx: hx + tf, mx: hx + round(q.turn * 1.5), gy: y + 19 + (beat > 0.55 ? -1 : 0), hv, lift: round(jump), t, still }); o.tint = (c) => (q.tone > 0.05 ? mix(c, TONE, min(1, q.tone * 1.4) * 180 | 0) : c); L.back?.(T, o); } else for (const l of BACK) this.lock(hc, y, l, hv, t, still);
    stamp(this.heads[clamp(tf, -2, 2) + 2], ox, y);
    if (o) L.hair(T, o); else { this.hair(hc, y, hv, jump, tf); for (const l of FRONT) this.lock(hc, y, l, hv, t, still); }
    this.eyes(hx + tf, y, t); this.mouth(hx + round(q.turn * 1.5), y, t, dt, still);
    if (o) { L.extra?.(T, o); L.glasses(T, o); this.brows(hx + tf, y); } else { this.shades(hx + tf, y); this.brows(hx + tf, y); this.flower(hc - 19, y + 5 - round(jump * 0.5)); } this.compose(hx - 54, y - 18, hx + 56, y + 62, hx, y + 38, -q.tilt);
  }
  // one dreadlock: it hangs, sways with the hair spring and may carry a bead
  lock(hx, y, l, hv, t, still) {
    const n = l[2], air = still ? 0 : sin(t / 900 + l[0]) * 0.7;
    for (let i = 0; i < n; i++) {
      const k = i / n, x = hx + l[0] + l[3] * sin(k * 1.8) + (hv * 1.1 + air) * k * k + sin(i * 0.5 + l[0]) * 0.5, w = l[4] * (k > 0.88 ? 0.55 : 1), Y = y + l[1] + i, bead = l[5] && i >= l[5] && i < l[5] + 3;
      for (let j = floor(-w); j <= w; j++) { const X = round(x) + j; if (bead) put(i === l[5] + 1 ? C.beadW : l[0] < 0 ? C.beadB : C.beadR, X, Y); else plot(HAIR, clamp(j / (w + 0.6), -0.9, 0.9), 0, (i + (j > 0 ? 1 : 0)) % 4 === 3 ? -1.5 : 0.35, X, Y); }
    }
  }
  // the top of his hair with a middle parting, and the woven headband
  hair(hx, y, hv, jump, tf) {
    const lift = round(jump);
    for (let j = -4; j <= 7; j++) { const w = 23 * sqrt(max(0, 1 - ((j - 7) / 12.5) ** 2)); for (let i = -ceil(w); i <= w; i++) plot(HAIR, i / 26, (j - 7) / 17, -0.8, hx + i, y + j); }
    for (let n = 0; n < 15; n++) {
      const a = (n - 7) / 7, d = a < 0 ? -1 : 1, m = abs(a), h = 13.5 * sqrt(1 - m * m * 0.72) + (n * 5 % 4) * 0.8 - 1, ex = a * 27 + (n % 2 ? d * 1.5 : 0) + hv * 0.5;
      for (let i = 0; i <= 18; i++) { const k = i / 18, x = hx + tf * (1 - k) + ex * sin(k * PI / 2) * (0.62 + 0.38 * k), Y = round(y + 6 - h * sin(min(1, k * 1.25) * PI / 2) * (1 - 0.12 * k) + m * k * k * 6) - (k > 0.4 ? lift : 0); for (let j = -2; j <= 2; j++) plot(HAIR, clamp(j / 2.6 + a * 0.25, -0.9, 0.9), -0.35, (i + n) % 4 === 3 ? -1.1 : n % 2 ? 0.5 : 0, round(x) + j, Y); }
    }
    for (const [bx, by, n, l] of TUFTS) for (let i = 0; i < n; i++) plot(HAIR, -0.3, -0.4, 0.4, round(hx + bx + (l + hv) * i / n), y + by - i - lift);
    for (let i = -23; i <= 23; i++) { const Y = y + 4 + round((i / 23) ** 2 * 3.4), z = abs(((i - tf + 48) % 8) - 4), sh = i > 16 || i < -21; for (let j = 0; j < 5; j++) put(j === 0 || j === 4 ? (sh ? C.bandD : C.bandR) : j - 1 === (z > 2 ? 0 : z > 0 ? 1 : 2) ? C.bandY : sh ? C.bandD : C.bandG, hx + i, Y + j); }
  }
  flower(x, y) { for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const d = hypot(u, v), a = Math.atan2(v, u); if (d < 3 + cos(a * 5 + 0.6) * 1.3) put(d < 1.5 ? C.bandY : u + v > 2 ? C.petalD : C.petal, x + u, y + v); } put(C.ember, x + 1, y + 1); }
  // round wire glasses; the tinted glass takes the colour of the chord
  shades(cx, y) {
    const cy = y + 19 + (this.beat > 0.55 ? -1 : 0), tint = this.q.tone > 0.05 ? mix(C.lens, TONE, min(1, this.q.tone * 1.4) * 200 | 0) : C.lens;
    for (const d of [-1, 1]) { const x = cx + (d < 0 ? -12 : 11); for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) { const r = hypot(u, v), X = x + u, Y = cy + v, o = Y * W + X; if (r >= 9.1 || X < 0 || X >= W || Y < 0 || Y >= H) continue; if (r > 8.05) B[o] = u + v < 0 ? C.wire2 : C.wire2D; else { const g = u - v; B[o] = mix(B[o], tint, 24 + (v + 8) * 2); if (u + v < -4 && (g === 1 || g === 2 || g === 5)) B[o] = mix(B[o], C.spec, 95); } } }
    rect(C.wire2, cx - 3, cy - 2, 6, 1); put(C.wire2D, cx - 3, cy - 1); put(C.wire2D, cx + 2, cy - 1);
  }
  brows(cx, y) {
    const q = this.q, sad = q.sad; for (const d of [-1, 1]) {
      const ex = cx + (d < 0 ? -12 : 11), brow = d < 0 ? q.browL : q.browR;
      for (let i = -6; i <= 6; i++) { const Y = round(y + 10 - brow * 1.1 + i * d * sad * 0.28 + (i * d > 3 ? 1 : 0)), X = ex + i + (d > 0 ? 1 : 0), n = abs(i) > 5 ? 1 : i * d < 0 ? 3 : 2; for (let j = 0; j < n; j++) plot(HAIR, 0, -0.4, j ? -1.6 : -0.3, X, Y + j); }
    }
  }
  eyes(cx, y, t) {
    const q = this.q, lx = q.lookX, ly = q.lookY, sad = q.sad, ph = 0.7 + q.dil * 1.3;
    for (const d of [-1, 1]) {
      const ex = cx + (d < 0 ? -12 : 11), ey = y + 18, open = this.lid * (d > 0 ? 0.9 * this.wk : 1), up = open * 9.6;
      for (let i = -7; i <= 7; i++) {
        const X = ex + i, h = 5.1 * sqrt(max(0, 1 - (i / 7.6) ** 2)), top = round(ey - h), bot = round(ey + h * 0.92), slope = i * d * (sad * 0.12 + 0.06), shut = open < 0.2, lid = shut ? bot : clamp(round(ey + 4.6 - up + slope), top, bot + 1), low = bot - round(q.low * 9 * (1 - (i / 9) ** 2) * min(1, open * 3));
        for (let Y = top - 1; Y <= bot + 1; Y++) {
          if (shut && Y === bot && abs(i) < 7) put(INK, X, Y); else if (Y < lid - 1 || Y > low || shut) plot(INNERLID, i / 11, Y > low ? 0.45 : (Y - ey) / 8 - 0.1, Y > low ? 0.4 : Y === lid - 3 && open > 0.12 ? -0.8 : 0.5, X, Y);       // lids
          else if (Y === lid - 1) put(INK, X, Y);
          else { const u = X - ex - lx, v = Y - ey - ly, r = u * u + v * v * 0.85; let c = Y === lid ? C.whiteD : abs(i) > 5 || Y === low ? C.red : C.white; if (r < 13) c = r > 8 ? C.irisD : v > 0.8 ? C.irisL : C.iris; if (abs(u) < ph * (1 - abs(v) * 0.16) && abs(v) < 3.2) c = C.pupil; if (c === C.iris && Y === lid) c = C.irisD; put(c, X, Y); }
        }
      }
      if (open > 0.22) { const gx = round(ex + lx) - 2, gy = max(round(ey + ly) - 2, round(ey + 4.6 - up) + 1); put(C.spec, gx, gy); if (open > 0.6) { put(C.spec, gx + 1, gy); put(C.spec, gx + 3, gy + 4); } }
      if (open < 0.2) for (const i of [-5, -1, 3]) put(INK, ex + i + (d > 0 ? 1 : 0), ey + (i === -5 ? 5 : 6));                                                                                     // lashes
      put(INK, ex + d * 8, round(ey + 3.6 - up * 0.8)); for (let i = -4; i <= 4; i++) if (abs(i) < 4 || !q.low) plot(SKIN, 0, 0.5, -1.4, ex + i, ey + 7 + (abs(i) < 3 ? 1 : 0));   // tired bags
    }
  }
  mouth(cx, y, t, dt, still) {
    const q = this.q, my = y + 32, gape = q.gape, o = gape > 0.6 ? gape : 0, wide = 10 - min(3, o * 0.35) + (q.smile > 0.8 ? 1 : 0), asleep = this.asleep, id = this.act.id, p = this.act.p;
    // nostrils
    for (const d of [-1, 1]) { put(INK, cx + d * 3 - (d > 0 ? 1 : 0), y + 26); put(INK, cx + d * 4 - (d > 0 ? 1 : 0), y + 25); plot(BELLY, 0, -0.9, 1, cx + d * 3 - (d > 0 ? 1 : 0), y + 24); }
    if (LOOK.goatee !== false) for (let i = 0; i < 9; i++) { const w = i < 3 ? 2 : i < 6 ? 1 : 0; if (i === 5) rect(C.beadB, cx - 1, y + 41 + gape * 0.5 + i, 3, 1); else for (let j = -w; j <= w; j++) plot(HAIR, j * 0.3, 0, i % 2 ? -0.5 : 0.5, cx + j, round(y + 41 + gape * 0.5) + i); }
    let cornerY = my;
    for (let i = -round(wide); i <= wide; i++) {
      const u = i / wide, X = cx + i, line = round(my + 1.2 + q.smile * 1.2 - u * u * q.smile * 3.4 - u * q.skew * 2), h = round(o * sqrt(max(0, 1 - u * u))); put(INK, X, line);
      for (let j = 1; j <= h; j++) put(j === 1 && abs(i) < wide - 2 && i % 3 !== 0 ? C.tooth : j > h - max(1, h * 0.45) && abs(u) < 0.7 ? (j === h ? C.tongue : C.tongueL) : C.mouth, X, line + j); if (h > 0) put(INK, X, line + h + 1);
      if (abs(u) < 0.6) plot(BELLY, 0, -0.6, 1, X, line + h + (h ? 2 : 1)); if (i === 5 || i === 6) { put(C.tooth, X, line + 1); if (i === 5) { put(C.tooth, X, line + 2); put(C.toothD, X, line + 3); } } if (i === -5) { put(C.tooth, X, line + 1); put(C.toothD, X, line + 2); } if (i > wide - 1) cornerY = line;
    }
    plot(SKIN, 0, 0.6, -1.5, cx - round(wide) - 1, my - round(q.smile * 1.4)); if (q.puffed > 0.2) for (const d of [-1, 1]) ball(SKIN, cx + d * 15, y + 30, 3.4, 2.6 * q.puffed + 0.6, 0.4);
    // the joint hangs from the right corner, unless it is in his hand or he sleeps
    const held = id === 'drag' && p > 0.36 && p < 0.86; if (!asleep && !held) { const L = round(this.joint), hot = id === 'drag' && p > 0.13 && p < 0.36, jx = cx + 8, bob = q.gape > 1 ? 1 : 0; for (let i = 0; i < L; i++) { const Y = cornerY + 1 + bob + (i > 4 ? 1 : 0) - (i > 6 ? 0 : 0); put(C.paper, jx + i, Y); put(i % 3 ? C.paperD : C.cordD, jx + i, Y + 1); } this.tip(jx + L, cornerY + 1 + bob + (L > 4 ? 1 : 0), hot, t, still); } else if (!held) this.ember = null;
    if (!still) {
      if (this.blow && t > this.blow) { this.blow = 0; const n = 8 + this.rnd() * 10; for (let i = 0; i < n; i++) this.spawn('s', cx - 6, my + 2, -0.3 - this.rnd() * 0.7, -0.06 - this.rnd() * 0.24, 90 + this.rnd() * 70, 1.6); }
      if (id === 'drag' && p > 0.52 && p < 0.76) { if (this.rings) { const n = floor((p - 0.52) / 0.08); if (n >= this.ringN) { this.ringN = n + 1; this.spawn('o', cx, my + 3, -0.95 - n * 0.2, -0.3, 120, 2); } } else if (this.rnd() < dt * 32) this.spawn('s', cx - 2, my + 3, -0.6 - this.rnd() * 0.5, 0.1 - this.rnd() * 0.25, 110 + this.rnd() * 60, 1.8); }
      if (id === 'cough' && p < 0.75 && this.rnd() < dt * 26) this.spawn('s', cx, my + 2, (this.rnd() - 0.5) * 1.6, -0.1 - this.rnd() * 0.4, 70, 1.6);
      if (asleep) { if (this.due('z', t, 1500, 3200)) this.spawn('z', cx + 21, y + 2, 0.12, -0.2, 130, 1); const s = (sin(this.breath) + 1) * 1.75; if (floor(this.breath / 21) % 2 === 0 && s > 0.8) this.snot = s; else this.snot = 0; } else this.snot = 0;
      if (this.snot) { const r = this.snot, bx = cx + 5 + r * 0.6, by = y + 27; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const e = hypot(u, v) / r, X = round(bx) + u, Y = round(by) + v, o = Y * W + X; if (e < 1.1 && X > 0 && X < W && Y > 0 && Y < H) B[o] = mix(B[o], C.bubble, e > 0.72 ? 190 : 80); } put(C.spec, bx - r * 0.4, by - r * 0.4); }
    }
  }
  tip(x, y, hot, t, still) {
    const f = floor(t / 90) % 7; put(hot || f < 2 ? C.emberL : C.ember, x, y); put(C.ember, x, y + 1); if (hot) put(C.emberL, x + 1, y); this.ember = this.emberP || (this.emberP = { x: 0, y: 0, hot: 0 }); this.ember.x = x; this.ember.y = y; this.ember.hot = hot ? 1 : 0;
    if (!still && this.rnd() < (hot ? 0.3 : 0.13)) this.spawn('s', x + 1, y - 1, 0.2, -0.34, 120, 0.8);
  }
  synth(t, still) {
    const P = this.playing, D = this.px, sec = t / 1000; if (this.ember) puff(C.emberL, this.ember.hot ? 0.3 : 0.13, this.ember.x, this.ember.y, this.ember.hot ? 8 : 4);
    rect(C.wood, 0, KEYY - 5, W, 22); rect(C.woodLL, 0, KEYY - 5, W, 1); rect(C.woodL, 0, KEYY - 4, W, 1); veil(INK, 0.35, 66, KEYY - 4, 60, 3);
    const lit1 = P.length ? floor(sec * (this.bpm ? this.bpm / 30 : 4)) % 8 : -1; for (let i = 0; i < 8; i++) rect(i === lit1 ? C.ledOn : C.led, 77 + i * 5, KEYY - 3, 3, 1); for (const x of [8, 15, 22, 170, 177, 184]) { rect(C.black, x, KEYY - 4, 3, 3); put(C.cordD, x + 1, KEYY - 4); }
    for (let n = LOW; n <= HIGH; n++) if (!isBlack(n)) { const x = KX[n].x; rect(C.key, x, KEYY, 4, 17); rect(C.keyL, x, KEYY, 1, 16); rect(C.keyD, x, H - 1, 4, 1); rect(C.keyD, x, KEYY, 4, 1); }
    for (const s of P) if (!isBlack(s.n)) { const x = KX[s.n].x; rect(s.c, x, KEYY, 4, 17); rect(mix(s.c, C.spec, 90), x, KEYY + 2, 1, 15); rect(INK, x, KEYY, 4, 1); veil(INK, 0.3, x, KEYY + 1, 4, 1); }
    for (let n = LOW; n <= HIGH; n++) if (isBlack(n)) { const x = KX[n].x; rect(C.blk, x, KEYY, 3, 10); rect(C.blkL, x, KEYY + 1, 1, 7); rect(C.blkL, x, KEYY + 8, 3, 1); }
    for (const s of P) if (isBlack(s.n)) { const x = KX[s.n].x; rect(s.c, x, KEYY, 3, 11); rect(mix(s.c, C.spec, 90), x, KEYY + 2, 1, 8); }
  }
  arms(t) {
    const q = this.q, by = 62 - this.rise; UA = UA * 0.6 | 0;
    for (let side = 0; side < 2; side++) {
      const h = this.hand[side], d = side ? 1 : -1, sx = CX + d * 23.5 + q.lean * 0.7, sy = by + 16, hx = h.x, hy = h.y, up = h.up, wx = hx + (up ? d * 3 : 0), wy = up ? hy + 5 : hy - 4; B = this.layer;
      // elbow: two bones, bent outwards
      const U = 17, F = up ? 24 : 18, dx = wx - sx, dy = wy - sy, D = max(8, hypot(dx, dy)), D2 = min(D, U + F - 0.5), a = (D2 * D2 + U * U - F * F) / (2 * D2), b = sqrt(max(4, U * U - a * a)), nx = -dy / D * d, ny = dx / D * d, s = nx * d > 0 ? 1 : -1, ex = sx + dx * a / D + nx * b * s * (up ? 1 : 0.8), ey = min(91, sy + dy * a / D + ny * b * s + (up ? 3 : 1));
      limb(HOODIE, sx, sy, ex, ey, 6.4, 5, 1, -0.2, side ? 2 : 0); limb(HOODIE, ex, ey, wx, wy, 5, 4.3, -1, 0.1, side ? 5.3 : 3.3);
      // ribbed cuff
      const L = max(1, hypot(wx - ex, wy - ey)), ux = (wx - ex) / L, uy = (wy - ey) / L; limb(HOODIE, wx - ux, wy - uy, wx + ux * 1.5, wy + uy * 1.5, 4.8, 4.6, 0, -1.3);
      if (up) this.fist(h, side, t); else this.fingers(h, side);
      this.compose(min(sx, ex, hx) - 14, min(sy, ey, hy) - 14, max(sx, ex, hx) + 16, H);
    }
  }
  fingers(h, side) {
    const x = h.x, y = h.y, thumb = side ? 0 : 3; ball(SKIN, x, y + 0.6, 7, 3.4, 0.3);
    if (WRIST) for (let i = -5; i <= 5; i++) { put(WRIST[(i + 8 + side * 2) % WRIST.length], x + i, y - 3); if (!side) put(WRIST[(i + 6) % WRIST.length], x + i, y - 5); }
    for (let i = 0; i < 4; i++) {
      const bx = x + (i - 1.5) * 3.4, tx = x + h.fx[i], n = max(3, round(h.fy[i])), Y = round(y) + 2; for (let j = 0; j < n; j++) { const k = j / n, X = round(bx + (tx - bx) * ease(k * 1.5) - 0.5), b = j === 0 ? 1 : j === (n >> 1) ? 0.6 : j === n - 1 ? 0.2 : -0.3; plot(SKIN, -0.4, -0.2, b, X, Y + j); plot(SKIN, 0.45, 0.1, b - (i === thumb ? 0.4 : 0), X + 1, Y + j); }
      const X = round(tx - 0.5); rect(C.claw, X, Y + n, 2, 1); if (h.on[i]) put(C.claw, X, Y + n + 1); plot(SCALE, 0, 0, 0, round(bx), Y - 2);
    }
  }
  // a raised hand: pinching the joint, holding the lighter, or scratching
  fist(h, side, t) {
    const id = this.act.id, p = this.act.p, x = round(h.x), y = round(h.y), d = side ? 1 : -1; ball(SKIN, x + d * 2, y + 1, 4.6, 4, 0.2); if (WRIST) for (let i = -4; i <= 4; i++) put(WRIST[(i + 6) % WRIST.length], x + d * 3 + i, y + 5);
    if (id === 'peace') { for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { const X = x + 2 + e * (1.5 + i * 0.42); plot(SKIN, -0.4, -0.2, 0.7, round(X), y - 2 - i); plot(SKIN, 0.4, 0, -0.2, round(X) + 1, y - 2 - i); if (i === 8) rect(C.claw, X, y - 11, 2, 1); } rect(shade(SKIN, 5.4), x - 2, y, 6, 1); rect(shade(SKIN, 3), x - 2, y + 1, 6, 1); rect(shade(SKIN, 5), x - 1, y + 2, 4, 1); return; }
    if (id === 'scratch') { const w = round(sin(t / 45)); for (let i = 0; i < 3; i++) { const X = x + 4 + (i === 1 ? 1 : 0), Y = y - 3 + i * 3 + w; rect(shade(SKIN, 5.5), X - 4, Y, 5, 1); rect(shade(SKIN, 3.5), X - 4, Y + 1, 5, 1); put(C.claw, X + 1, Y); } return; }
    for (let i = 0; i < 3; i++) { const Y = y - 2 + i * 3, l = i === 0 ? 4 : 3; rect(shade(SKIN, 5.4 - i * 0.5), x - (d > 0 ? l : -1), Y, l, 1); rect(shade(SKIN, 3.6 - i * 0.4), x - (d > 0 ? l : -1), Y + 1, l, 1); put(C.claw, d > 0 ? x - l - 1 : x + l + 1, Y); }
    if (id === 'drag' && p > 0.36 && p < 0.86) { const L = round(this.joint); for (let i = 0; i < L; i++) { put(C.paper, x - 5 + i, y - 4 - (i >> 1)); put(C.paperD, x - 5 + i, y - 3 - (i >> 1)); } this.tip(x - 5 + L, y - 4 - (L >> 1), false, t, false); }
    if (id === 'light') { rect(C.cup, x + 2, y - 6, 3, 6); rect(C.cupL, x + 2, y - 6, 1, 6); rect(C.keyL, x + 2, y - 7, 3, 1); if (p > 0.24 && p < 0.68) { const f = round(sin(t / 40)); rect(C.ember, x + 2, y - 10, 3, 3); rect(C.flame, x + 3, y - 12 + (f > 0 ? 1 : 0), 1, 4); put(C.spec, x + 3, y - 9); this.flameT = t; if (p > 0.55) this.joint = 8; } }
  }
  spawn(k, x, y, vx, vy, m, r) { const q = this.parts[this.pi]; this.pi = (this.pi + 1) % this.parts.length; q.k = k; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.a = 0; q.m = m; q.r = r; }
  particles(dt, still) {
    if (still) return; const f = dt * 30, drag = 0.985 ** f; if (this.flameT === this.pt) puff(C.flame, 0.2, this.hand[0].x + 3, this.hand[0].y - 10, 15);
    for (const q of this.parts) {
      if (q.a >= q.m) continue; q.a += f; q.x += (q.vx + sin(q.a / 14 + q.m) * 0.09) * f; q.y += q.vy * f; q.vx *= drag; const k = 1 - q.a / q.m; if (k <= 0) continue;
      if (q.k === 'z') { const b = q.a > 40 ? 5 : 4; veil(C.z, k, q.x, q.y, b, 1); for (let i = 1; i < b - 1; i++) veil(C.z, k, q.x + b - 1 - i, q.y + i); veil(C.z, k, q.x, q.y + b - 1, b, 1); }
      else if (q.k === 'o') { const r = q.r + (1 - k) * 7; for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; veil(C.smoke, k * 0.6, q.x + cos(a) * r, q.y + sin(a) * r * 0.75, 1 + (k < 0.6 ? 1 : 0), 1); } }
      else puff(q.k === 't' ? C.steam : C.smoke, k * (q.k === 't' ? 0.2 : 0.27), q.x, q.y, q.r + (1 - k) * (q.k === 't' ? 1.5 : 3.6));
    }
  }
  // a moth that lives in the den; sometimes it sits on his flower
  fly(t, dt) {
    const m = this.moth; if (t > m.next || m.next > t + 60000) { const r = this.rnd(); if (!m.sit && r < 0.22 && this.energy < 0.4) { m.sit = 1; m.next = t + 4000 + this.rnd() * 9000; } else { m.sit = 0; m.next = t + 500 + this.rnd() * 1700; const w = r < 0.7; m.tx = w ? 134 + this.rnd() * 22 : 62 + this.rnd() * 66; m.ty = w ? 16 + this.rnd() * 40 : 9 + this.rnd() * 5; } }
    if (m.sit) { m.tx = this.hx - 19 + this.q.tilt * 33; m.ty = this.hy + 1 + this.q.tilt * 19; } const there = m.sit && hypot(m.tx - m.x, m.ty - m.y) < 2.5; m.x = near(m.x, m.tx, there ? 30 : 1.7, dt); m.y = near(m.y, m.ty, there ? 30 : 1.7, dt);
    const x = m.x + (there ? 0 : sin(t / 170) * 3), y = m.y + (there ? 0 : cos(t / 230) * 3 + sin(t / 90)), f = there ? (t % 2600 < 200 ? 1 : 0) : floor(t / 45) % 2; put(C.mothD, x, y); put(C.mothD, x, y + 1); if (f) { rect(C.moth, x - 3, y - 1, 3, 2); rect(C.moth, x + 1, y - 1, 3, 2); put(C.mothD, x - 2, y + 1); put(C.mothD, x + 2, y + 1); } else { put(C.moth, x - 1, y - 1); put(C.moth, x + 1, y - 1); put(C.moth, x - 2, y - 2); put(C.moth, x + 2, y - 2); }
  }
}
const hex2 = hex('#0c0914'), DOT = ['#17301a', '#46671f', '#8a9b28', '#c8d650'].map(hex), GREY = ['#141414', '#686662', '#b8b5ab', '#f6f3ea'].map(hex), YELLOW = hex('#ffe14a'), RED = hex('#d5362c');
