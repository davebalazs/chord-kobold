// Keeps the whole app on the phone, so it opens without the Mac and without internet. fbd7e1e32d4a is filled in by build.sh.
const V = 'ck-fbd7e1e32d4a';
const FILES = ['./', 'app.css', 'manifest.webmanifest', 'kobold-180.png', 'kobold-512.png', 'sounds/orchestra.m4a', 'sounds/orchestra.json', 'fonts/VT323-Regular.ttf', 'fonts/Silkscreen-Regular.ttf', 'fonts/Silkscreen-Bold.ttf',
  ...['main', 'theory', 'patterns', 'song', 'suggest', 'synth', 'kobold', 'knob', 'smoglin', 'smogpanel', 'link', 'performer', 'scene', 'looks', 'skins', 'solo', 'drums', 'kits', 'compose', 'tracks', 'chamber'].map((f) => `js/${f}.js`)];
/* Fetches what is missing, a few at a time, each up to three times: one lost request must not cost the whole copy. Returns how many are still missing. */
async function fill() {
  const c = await caches.open(V), left = []; for (const f of FILES) if (!(await c.match(f))) left.push(f); let bad = 0;
  const work = async () => { for (let f; (f = left.shift());) { let ok = false; for (let i = 0; i < 3 && !ok; i++) try { const r = await fetch(`${f}?v=${V}`, { cache: 'reload' }); if (r.ok && !r.redirected) { await c.put(f, r); ok = true; } } catch { await new Promise((r) => setTimeout(r, 300 * (i + 1))); } if (!ok) bad++; } };
  await Promise.all([work(), work(), work(), work()]); return bad;
}
self.addEventListener('install', (e) => e.waitUntil(fill().then((bad) => { if (bad) throw new Error(`${bad} files missing`); return self.skipWaiting(); })));   // incomplete: the version already on the phone stays
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ck-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'check') e.waitUntil(fill().catch(() => FILES.length).then((missing) => e.ports[0].postMessage({ missing, of: FILES.length }))); });
self.addEventListener('fetch', (e) => {
  const r = e.request, here = r.url.startsWith(self.registration.scope); if (r.method !== 'GET' || !here) return;
  e.respondWith(caches.open(V).then((c) => c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true })).then((x) => x || fetch(r)));
});
