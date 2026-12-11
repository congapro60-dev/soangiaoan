// Thử lại bằng đúng địa chỉ mạng của server/lan-demo.mjs (phải đang chạy).
import fs from 'node:fs';
import { launch, client, enterStudent, enterTeacher, waitFor, sleep } from '../harness.mjs';
const cfg = JSON.parse(fs.readFileSync(new URL('../../../lan-demo.json', import.meta.url)));
const q = (link) => link.slice(link.indexOf('?'));
const b = await launch();
const res = [];
const ok = (n, v, d = '') => { res.push(v); console.log(`${v ? 'PASS' : 'FAIL'} | ${n}${d ? ' | ' + d : ''}`); };
try {
  const gv = await client(b, cfg.origin + '/', { query: q(cfg.teacher), width: 390, height: 844, mobile: true });
  await enterTeacher(gv, cfg.room);
  ok('GV nối máy chủ qua địa chỉ mạng', (await waitFor(gv, () => /Đã kết nối/.test(document.body.innerText), 15000)).ok);
  const hs = [];
  for (const [name, w, h] of [['Thu An', 390, 844], ['Thu Binh', 360, 800]]) {
    const s = await client(b, cfg.origin + '/', { query: q(cfg.student), width: w, height: h, mobile: true });
    await enterStudent(s, name, cfg.room); hs.push(s);
  }
  for (const [i, s] of hs.entries()) ok(`HS ${i + 1} nối máy chủ`, (await waitFor(s, () => /Đã kết nối/.test(document.body.innerText), 15000)).ok);
  await gv.ev(() => { const t = [...document.querySelectorAll('button')].find((x) => /Bắt đầu lớp/.test(x.textContent)); t && t.click(); });
  ok('GV bắt đầu lớp, đồng hồ HS chạy', (await waitFor(hs[0], () => state.timerRunning, 15000)).ok);
  await sleep(6000);
  ok('Màn GV thấy 2 HS', (await waitFor(gv, () => /Thu An/.test(document.body.innerText) && /Thu Binh/.test(document.body.innerText), 15000)).ok);
  await hs[0].page.screenshot({ path: 'shots/lan-hs.png' }); await gv.page.screenshot({ path: 'shots/lan-gv.png' });
  const errs = [gv, ...hs].flatMap((c) => c.errors.filter((e) => !/favicon|wikimedia/.test(e)));
  ok('Không lỗi JavaScript', !errs.length, errs.slice(0, 2).join(' | '));
} catch (e) { ok('chạy hết', false, e.message); } finally { await b.close(); }
console.log(`TOTAL ${res.filter(Boolean).length}/${res.length}`); process.exit();
