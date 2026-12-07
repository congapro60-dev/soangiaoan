import { startServer, launch, sleep } from '../harness.mjs';
const s = await startServer('out.html', 8988), b = await launch();
for (const [nm, w, h, role] of [['hs', 390, 844, 'student'], ['gv', 1366, 768, 'teacher']]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h });
  await p.goto(s.url + '?mode=class&room=XEM&role=' + role, { waitUntil: 'load' }); await sleep(1500);
  await p.screenshot({ path: `shots/k_${nm}0.jpg`, type: 'jpeg', quality: 70 });
  await p.evaluate(() => { const n = document.getElementById('cm-name'); if (n) n.value = 'An'; document.querySelector('[data-act="start"]')?.click(); }); await sleep(800);
  await p.screenshot({ path: `shots/k_${nm}1.jpg`, type: 'jpeg', quality: 70 });
  if (role === 'student') { await p.evaluate(() => { document.getElementById('cm-answer').value = '9'; document.querySelector('[data-act="answer"]').click(); }); await sleep(500); await p.screenshot({ path: 'shots/k_hs2.jpg', type: 'jpeg', quality: 70 });
    await p.evaluate(() => document.querySelector('[data-act="arena"]').click()); await sleep(400); await p.screenshot({ path: 'shots/k_hs3.jpg', type: 'jpeg', quality: 70 }); }
  console.log(nm, await p.evaluate(() => document.getElementById('class-mode-app')?.innerText.slice(0, 500)));
}
await b.close(); await s.stop(); process.exit();
