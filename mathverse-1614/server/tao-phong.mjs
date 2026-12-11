// Tạo một phòng lớp học trên máy chủ Cloudflare, ghi đường dẫn GV/HS vào phong/<PHÒNG>.json.
// node server/tao-phong.mjs [TÊN-PHÒNG] [số-ngày-lưu]
// Cần server/.cloudflare.json: { "api": "https://...workers.dev", "createKey": "...", "game": "https://.../mathverse-1614/" }
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const cfg = JSON.parse(fs.readFileSync(path.join(here, '.cloudflare.json'), 'utf8'));
const digits = (n) => String(crypto.randomInt(10 ** (n - 1), 10 ** n));
const room = (process.argv[2] || `LOP${digits(4)}`).toUpperCase().replace(/[^A-Z0-9-]/g, '');
const retentionDays = Number(process.argv[3] || 30);
const teacherCode = `GV${digits(6)}`;
const studentCode = `HS${digits(6)}`;
const sid = `${room.toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;

const response = await fetch(`${cfg.api}/rooms`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-create-key': cfg.createKey },
  body: JSON.stringify({ id: room, teacherCode, studentCode, screenCode: teacherCode, sid, retentionDays }),
});
if (response.status !== 201) { console.error(`Không tạo được phòng ${room}: mã ${response.status}. Tên phòng có thể đã có, hãy chọn tên khác.`); process.exit(1); }
const link = (code) => `${cfg.game}?${new URLSearchParams({ mode: 'class', api: cfg.api, room, code })}`;
const out = { origin: cfg.api, room, teacherCode, studentCode, retentionDays, teacher: link(teacherCode), student: link(studentCode) };
fs.mkdirSync(path.join(here, '..', 'phong'), { recursive: true });
const file = path.join(here, '..', 'phong', `${room}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Phòng ${room}: mã GV ${teacherCode}, mã HS ${studentCode}, lưu ${retentionDays} ngày`);
console.log(`GV: ${out.teacher}`);
console.log(`HS: ${out.student}`);
console.log(`Đã ghi ${file}`);
