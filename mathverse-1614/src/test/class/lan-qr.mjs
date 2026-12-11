// Tạo một ảnh có hai mã QR (GV, HS) từ lan-demo.json, hoặc từ file phòng: node lan-qr.mjs phong/LOP1234.json
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { launch } from '../harness.mjs';
const require = createRequire('C:/Users/ADMIN/Downloads/smart-lesson-plan-ai/package.json');
const React = require('react'); const { renderToStaticMarkup } = require('react-dom/server'); const { QRCodeSVG } = require('qrcode.react');
const src = process.argv[2] ? new URL(process.argv[2], 'file:///' + process.cwd().replace(/\\/g, '/') + '/') : new URL('../../../lan-demo.json', import.meta.url);
const cfg = JSON.parse(fs.readFileSync(src));
const svg = (v) => renderToStaticMarkup(React.createElement(QRCodeSVG, { value: v, size: 360, level: 'M', marginSize: 2 }));
const card = (t, sub, v, c) => `<div style="background:#fff;border-radius:18px;padding:18px;text-align:center;width:400px"><div style="font:800 26px sans-serif;color:${c}">${t}</div><div style="font:16px sans-serif;color:#334;margin:6px 0 10px">${sub}</div>${svg(v)}</div>`;
const html = `<body style="margin:0;padding:20px;background:#0f172a;display:flex;gap:20px;font-family:sans-serif">${card('GIÁO VIÊN', 'Mã GV: ' + cfg.teacherCode, cfg.teacher, '#b45309')}${card('HỌC SINH', 'Phòng ' + cfg.room + ' • mã ' + cfg.studentCode, cfg.student, '#047857')}</body>`;
const b = await launch(); const p = await b.newPage(); await p.setViewport({ width: 900, height: 560 }); await p.setContent(html);
const out = new URL(process.argv[2] ? '../../../phong/' + cfg.room + '-qr.png' : '../../../shots/lan-qr.png', import.meta.url); await p.screenshot({ path: out.pathname.replace(/^\//, ''), fullPage: true }); await b.close();
console.log('ok', cfg.room); process.exit();
