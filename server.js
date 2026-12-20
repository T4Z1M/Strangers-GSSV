// Govt Shah Sultan College's Strangers: zero-dependency server (Node 18+).
// Live updates use Server-Sent Events; actions are small JSON POSTs. Nothing is written to disk.
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
const CODE = (process.env.GSSC_CODE || '').trim().toLowerCase(); // optional college access code
const PUB = path.join(__dirname, 'public') + path.sep;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const clients = new Map(), queue = [], bans = new Map(), reports = new Map(), perIp = new Map();

const ipOf = r => (r.headers['x-forwarded-for'] || r.socket.remoteAddress || '').split(',')[0].trim();
const send = (c, ev, d = {}) => { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch {} };
const banned = ip => (bans.get(ip) || 0) > Date.now();
const unqueue = c => { const i = queue.indexOf(c); if (i > -1) queue.splice(i, 1); };
const ok = (a, b) => !(a.avoid === b && a.avoidT > Date.now()) && !(b.avoid === a && b.avoidT > Date.now());

function unpair(c, notify = true) {
  const p = c.partner; if (!p) return;
  c.partner = p.partner = null; c.msgs = p.msgs = 0; c.kin = p.kin = false;
  c.avoid = p; p.avoid = c; c.avoidT = p.avoidT = Date.now() + 30000; // don't rematch the same two right away
  if (notify) send(p, 'left');
}
function pair(a, b) {
  a.partner = b; b.partner = a; a.msgs = b.msgs = 0; a.kin = b.kin = false;
  send(a, 'matched'); send(b, 'matched');
}

const act = {
  seek(c, b) {
    if (CODE && String(b.code || '').trim().toLowerCase() !== CODE) return send(c, 'error', { code: 'bad_code' });
    if (banned(c.ip)) return send(c, 'banned');
    unpair(c); unqueue(c);
    const q = queue.find(x => ok(c, x));
    if (q) { unqueue(q); pair(c, q); } else { queue.push(c); send(c, 'waiting'); }
  },
  cancel(c) { unqueue(c); },
  leave(c) { unpair(c); },
  msg(c, b) {
    const p = c.partner, t = String(b.text || '').trim().slice(0, 500);
    if (!p || !t) return;
    const now = Date.now(); c.stamps = (c.stamps || []).filter(s => now - s < 10000);
    if (c.stamps.length >= 12) return send(c, 'error', { code: 'slow' });
    c.stamps.push(now); c.msgs++; p.msgs++;
    send(p, 'msg', { text: t });
  },
  typ(c) { if (c.partner) send(c.partner, 'typ'); },
  kin(c) { // both people must agree, and only after 10 messages
    const p = c.partner; if (!p || c.msgs < 10) return;
    c.kin = true;
    if (p.kin) { send(c, 'kin', { both: true }); send(p, 'kin', { both: true }); } else send(p, 'kin', { both: false });
  },
  report(c) { // 3 different reporters in a row: that address is blocked for 30 minutes
    const p = c.partner; if (!p) return;
    const r = reports.get(p.ip) || new Set(); r.add(c.ip); reports.set(p.ip, r);
    if (r.size >= 3) { bans.set(p.ip, Date.now() + 30 * 60000); reports.delete(p.ip); send(p, 'banned'); }
    unpair(c); send(c, 'reported');
  }
};

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'");

  if (u.pathname === '/events') {
    const id = u.searchParams.get('id') || '', ip = ipOf(req);
    if (!/^[a-z0-9]{8,32}$/.test(id)) { res.writeHead(400); return res.end(); }
    if ((perIp.get(ip) || 0) >= 5) { res.writeHead(429); return res.end(); }
    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
    const c = { id, res, ip, partner: null, msgs: 0, kin: false };
    clients.set(id, c);
    send(c, 'hello', { online: clients.size, needCode: !!CODE });
    req.on('close', () => {
      perIp.set(ip, Math.max(0, (perIp.get(ip) || 1) - 1));
      unqueue(c); unpair(c);
      if (clients.get(id) === c) clients.delete(id);
    });
    return;
  }

  if (req.method === 'POST' && u.pathname.startsWith('/api/')) {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 2048) req.destroy(); });
    req.on('end', () => {
      let b = {}; try { b = JSON.parse(body || '{}'); } catch {}
      const name = u.pathname.slice(5), c = clients.get(String(b.id));
      if (c && Object.hasOwn(act, name)) act[name](c, b);
      res.writeHead(204); res.end();
    });
    return;
  }

  const f = path.join(PUB, path.normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    res.end(d);
  });
}).listen(PORT, () => console.log(`GSSC Strangers running on http://localhost:${PORT}`));

setInterval(() => { for (const c of clients.values()) { send(c, 'online', { n: clients.size }); try { c.res.write(': ping\n\n'); } catch {} } }, 5000);
setInterval(() => { const t = Date.now(); for (const [k, v] of bans) if (v < t) bans.delete(k); }, 60000);
