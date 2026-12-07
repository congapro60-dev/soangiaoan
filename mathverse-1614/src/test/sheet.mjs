import fs from 'node:fs'; import path from 'node:path'; import { launch } from './harness.mjs';
const [dir, pat, out, cols = '3', w = '620'] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => f.includes(pat)).sort();
const html = `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px">${files.map(f => `<img style="width:${w}px;display:block" src="data:image/jpeg;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}">`).join('')}</body>`;
const b = await launch(); const p = await b.newPage(); await p.setViewport({ width: cols * w + 6 * (cols - 1), height: 600 }); await p.setContent(html, { waitUntil: 'load' });
await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 72 }); await b.close(); console.log(files.length, 'anh');
