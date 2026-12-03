// Bộ thử: máy chủ MQTT giả (chạy trên máy này) + máy chủ trang + nhiều trình duyệt ẩn
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:/Users/ADMIN/Downloads/smart-lesson-plan-ai/package.json');
const { WebSocketServer } = require('ws');
const puppeteer = require('puppeteer-core');

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- MQTT 3.1.1 rút gọn qua WebSocket ----------
const encLen = (n) => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 0x80; o.push(b); } while (n > 0); return o; };
const str = (s) => { const e = Buffer.from(s, 'utf8'); return [e.length >> 8, e.length & 255, ...e]; };
const match = (f, t) => { const a = f.split('/'), b = t.split('/'); if (a.length !== b.length) return false; return a.every((x, i) => x === '+' || x === b[i]); };

export function startBroker(port, opts = {}) {
  const retained = opts.retained || new Map();
  const clients = new Set();
  const log = [];
  const wss = new WebSocketServer({ port, host: '127.0.0.1', handleProtocols: (p) => (p.has('mqtt') ? 'mqtt' : false) });
  const pub = (topic, payload, retain) => {
    const body = [...str(topic), ...payload];
    return Buffer.from([0x30 | (retain ? 1 : 0), ...encLen(body.length), ...body]);
  };
  wss.on('connection', (ws) => {
    const c = { ws, subs: [], id: '' };
    clients.add(c);
    let buf = Buffer.alloc(0);
    ws.on('message', (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 2) {
        let mult = 1, len = 0, i = 1;
        while (i < buf.length) { const b = buf[i++]; len += (b & 127) * mult; mult *= 128; if (!(b & 128)) break; }
        if (buf.length < i + len) break;
        const head = buf[0], type = head >> 4, body = buf.subarray(i, i + len);
        buf = buf.subarray(i + len);
        if (type === 1) { const n = (body[10] << 8) | body[11]; c.id = body.subarray(12, 12 + n).toString(); ws.send(Buffer.from([0x20, 2, 0, 0])); }
        else if (type === 8) {
          let p = 2; const granted = [];
          while (p < body.length) {
            const n = (body[p] << 8) | body[p + 1]; const f = body.subarray(p + 2, p + 2 + n).toString(); p += 3 + n; granted.push(0); c.subs.push(f);
            for (const [t, pl] of retained) if (match(f, t)) ws.send(pub(t, pl, true));
          }
          ws.send(Buffer.from([0x90, 2 + granted.length, body[0], body[1], ...granted]));
        } else if (type === 3) {
          const n = (body[0] << 8) | body[1]; const t = body.subarray(2, 2 + n).toString(); const pl = Buffer.from(body.subarray(2 + n));
          log.push({ at: Date.now(), from: c.id, topic: t, text: pl.toString(), retain: !!(head & 1) });
          if (head & 1) { if (pl.length) retained.set(t, pl); else retained.delete(t); }
          for (const o of clients) if (o.ws.readyState === 1 && o.subs.some((f) => match(f, t))) o.ws.send(pub(t, pl, false));
        } else if (type === 12) ws.send(Buffer.from([0xd0, 0]));
      }
    });
    ws.on('close', () => clients.delete(c));
    ws.on('error', () => clients.delete(c));
  });
  return {
    port, retained, clients, log, url: `ws://127.0.0.1:${port}`,
    inject: (topic, obj, retain = false) => { const pl = Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)); if (retain) retained.set(topic, pl); for (const o of clients) if (o.subs.some((f) => match(f, topic))) o.ws.send(pub(topic, pl, false)); },
    dropAll: () => { for (const o of clients) o.ws.terminate(); },
    stop: () => new Promise((r) => { for (const o of clients) o.ws.terminate(); wss.close(() => r()); }),
  };
}

// ---------- máy chủ trang ----------
export function startServer(file, port) {
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    if (p === '/' || p.endsWith('index.html') || p.endsWith('/')) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); fs.createReadStream(file).pipe(r); } else { r.writeHead(404); r.end(); }
  });
  return new Promise((ok) => s.listen(port, '127.0.0.1', () => ok({ port, url: `http://127.0.0.1:${port}/`, stop: () => new Promise((z) => { s.closeAllConnections?.(); s.close(() => z()); }) })));
}

// ---------- trình duyệt ----------
export async function launch(extra = []) {
  return puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    protocolTimeout: 120000,
    args: ['--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--enable-unsafe-swiftshader', ...extra],
  });
}

export async function client(browser, baseUrl, { width = 480, height = 320, mobile = false, query = '', label = '', scale = 1 } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: scale });
  page.on('dialog', (d) => d.accept());
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto(baseUrl + query, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => typeof state !== 'undefined' && typeof world !== 'undefined' && !!world.scene, { timeout: 60000 });
  return { ctx, page, errors, label, ev: (fn, ...a) => page.evaluate(fn, ...a), close: () => ctx.close() };
}

// vào vai
export async function enterStudent(c, name, room) {
  await c.ev((n, r) => { document.getElementById('input-student-name').value = n; const rc = document.getElementById('input-room-code'); if (rc) rc.value = r || ''; document.documentElement.requestFullscreen = undefined; document.getElementById('btn-enter-student').click(); }, name, room);
}
export async function enterTeacher(c, room) {
  await c.ev((r) => { const rc = document.getElementById('input-room-code'); if (rc) rc.value = r || ''; document.getElementById('btn-enter-teacher').click(); }, room);
}
export async function enterTV(c, room) {
  await c.ev((r) => { const rc = document.getElementById('input-room-code'); if (rc) rc.value = r || ''; document.getElementById('btn-enter-tv').click(); }, room);
}
export async function waitFor(c, fn, ms = 8000, ...a) {
  const t0 = Date.now();
  for (;;) {
    const v = await c.ev(fn, ...a);
    if (v) return { ok: true, ms: Date.now() - t0, v };
    if (Date.now() - t0 > ms) return { ok: false, ms: Date.now() - t0, v };
    await sleep(150);
  }
}

const results = [];
export function check(name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} | ${name}${detail !== '' ? ' | ' + detail : ''}`); }
export function summary() { const bad = results.filter((r) => !r.ok); console.log(`\nTỔNG: ${results.length - bad.length}/${results.length} đạt`); return bad; }
