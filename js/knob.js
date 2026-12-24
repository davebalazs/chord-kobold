// One rotary control for a finger: drag up or down, double tap for the starting value. Used by the sound and Smoglin panels.
const NS = 'http://www.w3.org/2000/svg';
export const svg = (vb, ...paths) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); for (const a of paths) { const p = document.createElementNS(NS, 'path'); for (const k in a) p.setAttribute(k, a[k]); s.append(p); } return s; };
const pol = (deg, r) => `${(32 + Math.sin((deg * Math.PI) / 180) * r).toFixed(2)} ${(32 - Math.cos((deg * Math.PI) / 180) * r).toFixed(2)}`, ARC = `M${pol(-140.4, 27)}A27 27 0 1 1 ${pol(140.4, 27)}`;
/* get() and base() give 0..1, set(x) stores it, done() runs when a turn ends. Returns [element, paint]. */
export function knob(name, cls, { get, set, base, done }) {
  const k = document.createElement('div'), cap = document.createElement('span'), s = svg('0 0 64 64', { d: 'M32 5a27 27 0 1 0 .01 0z', class: 'bg' }, { d: ARC, class: 'tr' }, { d: ARC, class: 'ar', pathLength: 100 }, { d: 'M32 20V10', class: 'pt' }); k.className = 'sg-k ' + cls; cap.textContent = name; k.append(cap, s);
  k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', name); k.setAttribute('aria-valuemin', 0); k.setAttribute('aria-valuemax', 100); let p = null, tap = 0;
  const paint = () => { const x = get(); s.children[2].setAttribute('stroke-dasharray', `${x * 100} 200`); s.children[2].style.visibility = x > 0.002 ? '' : 'hidden'; s.children[3].setAttribute('transform', `rotate(${-140.4 + 280.8 * x} 32 32)`); k.setAttribute('aria-valuenow', Math.round(x * 100)); cap.textContent = p ? Math.round(x * 100) + '%' : name; };
  k.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  k.addEventListener('pointerdown', (e) => { if (p) return; e.preventDefault(); try { k.setPointerCapture(e.pointerId); } catch {} const now = performance.now(); p = { id: e.pointerId, x: e.clientX, y: e.clientY, v: get(), moved: false }; if (now - tap < 320) { set(base()); p.v = get(); p.moved = true; tap = 0; } else tap = now; paint(); });
  k.addEventListener('pointermove', (e) => { if (!p || p.id !== e.pointerId) return; const d = p.y - e.clientY + (e.clientX - p.x); if (!p.moved && Math.abs(d) < 3) return; p.moved = true; tap = 0; set(Math.round(Math.min(1, Math.max(0, p.v + d / 170)) * 1000) / 1000); paint(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) k.addEventListener(ev, (e) => { if (!p || p.id !== e.pointerId) return; const m = p.moved; p = null; paint(); if (m) done(true); });
  k.addEventListener('keydown', (e) => { const d = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02 }[e.key]; if (d) { e.preventDefault(); set(Math.min(1, Math.max(0, get() + d))); paint(); done(false); } }); return [k, paint];
}
