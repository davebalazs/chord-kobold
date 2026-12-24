// Connection to the Mac app: pairing, clock sync, timed MIDI.
/* The app comes either from the Mac itself, or from its internet address and then has to be told the Mac's name. Only names on the own network count: a link from elsewhere cannot send the songs away. */
export const fromMac = /(\.local|^localhost|^127\.0\.0\.1)$/.test(location.hostname);
export function macAddress(t) { const m = /^(?:https?:\/\/)?([a-z0-9-]{1,63})(?:\.local)?\.?(:\d{2,5})?\/?$/.exec(String(t || '').trim().toLowerCase()); return m ? `${m[1]}.local${m[2] || ''}` : ''; }
export class Link {
  constructor(on) { this.got = new Set(); this.on = on; this.ws = null; this.state = 'off'; this.samples = []; this.offset = 0; this.wait = 800; this.queue = []; this.wanted = false; this.daw = ''; }
  start(code, mac) { this.code = code; this.at = fromMac ? `${location.hostname}:${+(location.port || 443) + 1}` : mac && (mac.includes(':') ? mac : `${mac}:8444`); this.wanted = !!(code && this.at); this.wait = 800; if (this.wanted) this.open(); else { clearTimeout(this.timer); if (this.ws) { this.ws.onclose = null; this.ws.close(); this.ws = null; } this.set('nocode'); } }
  set(s) { if (s !== this.state) { this.state = s; this.on.state(s); } }
  open() {
    clearTimeout(this.timer); clearInterval(this.pinger); if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.set('searching');
    let ws; try { ws = this.ws = new WebSocket(`wss://${this.at}/`); } catch { return this.retry(); }
    const slow = setTimeout(() => { if (ws.readyState !== 0 || ws !== this.ws) return; ws.onclose = ws.onopen = null; this.ws = null; ws.close(); this.retry(); }, 4000);   // iOS may never report a Mac that is not there
    ws.onopen = () => { clearTimeout(slow); ws.send(JSON.stringify({ t: 'hello', k: this.code })); };
    ws.onmessage = (e) => this.msg(JSON.parse(e.data));
    ws.onclose = () => { clearTimeout(slow); clearInterval(this.pinger); if (ws !== this.ws) return; this.ws = null; if (this.state !== 'badcode') { this.set('searching'); this.retry(); } };
  }
  retry() { if (this.wanted) this.timer = setTimeout(() => this.open(), this.wait = Math.min(8000, this.wait * 1.6)); }
  wake() { if (this.wanted && !this.ws && this.state !== 'badcode') { this.wait = 800; this.open(); } }
  ping() { this.raw({ t: 'ping', c: performance.now() }); }
  raw(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  get linked() { return this.state === 'linked'; }
  msg(m) {
    if (m.t === 'ok') { this.wait = 800; this.samples = []; this.host = m.host; for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 60); clearInterval(this.pinger); this.pinger = setInterval(() => this.ping(), 2000); }
    else if (m.t === 'bad') { this.set('badcode'); }
    else if (m.t === 'pong') {
      const now = performance.now(), rtt = now - m.c;
      this.samples.push({ rtt, off: m.s - (m.c + rtt / 2) }); if (this.samples.length > 12) this.samples.shift();
      const b = this.samples.reduce((a, s) => (s.rtt < a.rtt ? s : a)); this.offset = b.off; this.rtt = b.rtt; this.set('linked');
    } else if (m.t === 'beat' || m.t === 'start') this.on.clock(m.t, m.s - this.offset, m.beat, m.bpm);
    else if (m.t === 'stop') this.on.clock('stop');
    else if (m.t === 'daw') { this.daw = m.name; this.on.daw(); }
    else if (m.t === 'saved' || m.t === 'failed') { this.on.saved(m.t === 'saved' ? m.name : null); this.got.add(m.id); }
    else if (m.t === 'have') this.on.have(m.n); else if (m.t === 'songs') this.on.songs(m.doc);
  }
  /* ms is in performance.now() time; notes due now go out as "at once" */
  midi(ms, a, b, c) {
    if (!this.linked) return;
    this.queue.push([ms <= performance.now() + 1.5 ? 0 : ms + this.offset, a, b, c]);
    if (this.queue.length === 1) queueMicrotask(() => { this.raw({ t: 'm', e: this.queue }); this.queue = []; });
  }
  /* In pieces, and never more than a little in flight, so notes still get through. True when the Mac has the whole file. */
  async file(name, bytes, tell = () => {}) {
    const ws = this.ws, id = Math.random().toString(36).slice(2), P = 240000, of = Math.max(1, Math.ceil(bytes.length / P)), rest = (ms) => new Promise((r) => setTimeout(r, ms)); 
    for (let i = 0; i < of; i++) {
      while (ws === this.ws && ws?.bufferedAmount > 500000) await rest(20); if (!ws || ws !== this.ws || !this.linked) return false;
      let s = ''; const b = bytes.subarray(i * P, (i + 1) * P); for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode.apply(null, b.subarray(k, k + 8192)); this.raw({ t: 'file', id, name, i, of, b64: btoa(s) }); tell((i + 1) / of); if (i % 4 === 3) await rest(0);
    }
    for (let k = 0; k < 400 && !this.got.has(id) && ws === this.ws; k++) await rest(25); return this.got.delete(id);
  }
}
