// Chạy thử trong mạng nội bộ: một cổng phục vụ cả trang game và máy chủ lớp (cùng nguồn, không cần CORS).
// Dữ liệu chỉ nằm trong bộ nhớ, tắt là mất. Chỉ dùng tên giả hoặc bí danh.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createWorker } from './worker.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const page = fs.readFileSync(path.join(here, '..', 'src', 'out.html'));
const port = Number(process.env.PORT || 8930);
const ip = Object.values(os.networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal && /^(10|192\.168)\./.test(n.address) && !/^192\.168\.(2|206)\./.test(n.address))?.address || '127.0.0.1';
const origin = `http://${ip}:${port}`;
const worker = createWorker({ allowedOrigins: [origin, `http://127.0.0.1:${port}`, `http://localhost:${port}`] });

const room = 'THU' + crypto.randomInt(100, 999);
const teacherCode = 'GV' + crypto.randomInt(100000, 999999);
const studentCode = 'HS' + crypto.randomInt(1000, 9999);

const logFile = path.join(here, '..', 'lan-demo.log');
fs.writeFileSync(logFile, '');
const server = http.createServer(async (req, res) => {
  res.on('finish', () => fs.appendFileSync(logFile, `${new Date().toTimeString().slice(0, 8)} ${req.socket.remoteAddress} ${req.method} ${req.url.split('?')[0]} ${res.statusCode}\n`));
  try {
    if (req.url.startsWith('/rooms')) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const body = Buffer.concat(chunks);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (v) headers.set(k, Array.isArray(v) ? v.join(',') : v);
      const r = await worker.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: body.length ? body : undefined }));
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    if (req.url === '/' || req.url.startsWith('/?')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(page); return; }
    res.writeHead(404); res.end();
  } catch (e) { res.writeHead(500, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: e.message })); }
});

server.listen(port, '0.0.0.0', async () => {
  const r = await worker.fetch(new Request(`${origin}/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: room, teacherCode, studentCode, screenCode: teacherCode, sid: 'thu-dien-thoai', retentionDays: 1 }) }));
  if (!r.ok) { console.error('Không tạo được phòng', r.status); process.exit(1); }
  const link = (code) => `${origin}/?` + new URLSearchParams({ mode: 'class', api: origin, room, code });
  const out = { origin, room, teacherCode, studentCode, teacher: link(teacherCode), student: link(studentCode) };
  fs.writeFileSync(path.join(here, '..', 'lan-demo.json'), JSON.stringify(out, null, 2));
  console.log('READY', JSON.stringify(out));
});
