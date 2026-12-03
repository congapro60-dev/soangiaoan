import fs from 'node:fs';
import { startBroker, startServer, launch, client, enterStudent, enterTeacher, enterTV, waitFor, check, summary, sleep } from './harness.mjs';
fs.mkdirSync('shots', { recursive: true });
const broker = startBroker(9121), server = await startServer('out.html', 8781), browser = await launch();
const q = `?mqtt=${encodeURIComponent(broker.url)}`;
const solve = async (c, root, wrongFirst) => c.ev(async (root, wrongFirst) => {
  const log = []; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let guard = 0; guard < 90; guard++) {
    const box = document.querySelector(`${root} .lz-box`); if (!box || !box.offsetParent) break;
    const qh = box.querySelector('.lz-q').innerHTML; const re = box.querySelector('.lz-count').textContent.includes('kiểm tra lại');
    const it = Object.values(ITEM_BY_ID).find((x) => mathParse(x.q) === document.createRange().createContextualFragment(qh) || (() => { const d = document.createElement('div'); d.innerHTML = mathParse(x.q); return d.innerHTML === qh; })());
    const z = (k) => box.querySelector(`[data-z="${k}"]`);
    if (!it) { log.push('KHONG NHAN RA: ' + qh); break; }
    log.push(it.id);
    const ans = (good) => {
      if (it.type === 'mc') { const k = it.opts.findIndex((o) => o.ok === good); box.querySelector(`[data-o="${k}"]`).click(); z('ok').click(); }
      if (it.type === 'num') { [...box.querySelectorAll('[data-f]')].forEach((e, i) => { e.value = good ? it.fields[i].v.replace('-', '−') : '99'; }); z('ok').click(); }
      if (it.type === 'pick') { it.items.forEach((x, i) => { const r = box.querySelector(`.lz-ch[data-i="${i}"]`); r.querySelector(`[data-c="${good ? x.a : (x.a + 1) % it.choices.length}"]`).click(); }); z('ok').click(); }
    };
    if (it.type === 'slider') { const R = box.querySelector('#lz-x'); for (const v of [3.32, 3.33]) { R.value = v; R.oninput(); R.onchange(); } }
    else if (it.type === 'open') z('show').click();
    else if (['mc', 'num', 'pick'].includes(it.type)) { if (wrongFirst === it.id && !re) { ans(false); if (!box.querySelector('.lz-fb.no')) log.push('SAI MA KHONG BAO'); } ans(true); if (!box.querySelector('.lz-fb.ok')) log.push('DUNG MA KHONG NHAN ' + it.id); }
    if (z('next').hidden) { log.push('KET ' + it.id); break; }
    z('next').click(); await wait(25);
  }
  return log;
}, root, wrongFirst);
const step = async (nm, f) => { try { await f(); } catch (e) { check(nm, false, e.message.split('\n').slice(0, 2).join(' ')); } };
try {
  const gv = await client(browser, server.url, { query: q, width: 390, height: 844 });
  await enterTeacher(gv, 'B14'); await waitFor(gv, () => SYNC.ready, 8000);
  const tv = await client(browser, server.url, { query: q, width: 1366, height: 768 });
  await enterTV(tv, 'B14'); await waitFor(tv, () => SYNC.ready, 8000);
  const a = await client(browser, server.url, { query: q, width: 390, height: 844, mobile: true }); await enterStudent(a, 'An', 'B14');
  const b = await client(browser, server.url, { query: q + '&route=tangtoc&room=B14', width: 390, height: 844, mobile: true });
  await b.ev(() => { document.documentElement.requestFullscreen = undefined; document.getElementById('input-student-name').value = 'Bình'; document.getElementById('btn-enter-accel').click(); });
  await waitFor(b, () => SYNC.connected, 8000); await sleep(1500);
  check('Vào TV, HS không tự chạy đồng hồ', await gv.ev(() => !state.timerRunning) && await a.ev(() => !state.timerRunning));
  await a.ev(() => openStationModal(2));
  check('Trước phút 7: Khám phá chờ', await a.ev(() => document.getElementById('modal-body').textContent.includes('phút 7')));
  check('Trước phút 7: Tăng tốc chờ', await b.ev(() => document.getElementById('accel-body').textContent.includes('phút 7')));
  await gv.ev(() => document.getElementById('btn-teacher-timer-reset').click());
  check('GV bấm Bắt đầu: đồng hồ HS chạy', (await waitFor(a, () => state.timerRunning, 4000)).ok);
  await gv.ev(() => { state.timerSeconds = 1979; syncPublishCtrl(); });
  check('Phút 7: Tăng tốc tự mở', (await waitFor(b, () => !!document.querySelector('#accel-body .lz-box'), 5000)).ok);
  check('Phút 7: Khám phá tự mở', (await waitFor(a, () => !!document.querySelector('#modal-body .lz-box'), 5000)).ok);
  await a.page.screenshot({ path: 'shots/m_T2.png' }); await b.page.screenshot({ path: 'shots/m_accel.png' });
  await step('slide', async () => {
    await tv.ev(() => deckSet(LESSON.SLIDES.findIndex((s) => s.id === 'F13'), 0)); await sleep(700);
    const leak = await a.ev(() => JSON.stringify(slideSummary())); check('Khám phá không thấy slide F13 của Chắc gốc', !leak.includes('duy nhất'), leak.slice(0, 60));
    await gv.ev(() => document.getElementById('btn-remote-next').click()); check('Bấm lần 1: hiện thêm dòng, chưa sang slide', (await waitFor(tv, () => LESSON.SLIDES[state.tvDeckIdx].id === 'F13' && state.tvDeckStep === 1, 4000)).ok); await sleep(700); for (let i = 0; i < 3; i++) { await gv.ev(() => document.getElementById('btn-remote-next').click()); await sleep(500); }
    check('Điện thoại GV chuyển slide TV', (await waitFor(tv, () => LESSON.SLIDES[state.tvDeckIdx].id === 'F14', 4000)).ok);
  });
  await step('Khám phá', async () => {
    for (const s of [2, 3, 4, 5]) {
      await a.ev((s) => openStationModal(s), s); await sleep(150);
      const l = await solve(a, '#modal-body', s === 2 ? 'T2.3a' : null); const bad = l.filter((x) => /KHONG|KET|SAI MA/.test(x));
      check(`Khám phá Trạm ${s}: làm trọn`, !bad.length && await a.ev((s) => state.completedStations[s], s), bad.join(';') + ' ' + l.length + ' màn');
      if (s === 2) check('Sai lần đầu → được câu mới để kiểm tra lại', l.includes('L-CFWD') || l.includes('R-CFWD'), l.join(','));
    }
    check('Mục tiêu tính theo bài độc lập', await a.ev(() => JSON.stringify(state.mscAchieved)) === '{"m":true,"s":true,"c":false}', await a.ev(() => JSON.stringify([state.mscAchieved, state.lz.ev])));
  });
  await step('Tăng tốc', async () => {
    const l = []; for (let i = 0; i < 5; i++) { l.push(...await solve(b, '#accel-body', i === 0 ? 'T2.3b' : null)); await sleep(150); }
    const bad = l.filter((x) => /KHONG|KET|SAI MA/.test(x)); check('Tăng tốc: làm trọn 5 chặng', !bad.length && await b.ev(() => state.lz.ready), bad.join(';') + ' ' + l.length + ' màn');
    check('Tăng tốc không có nhân vật trên bản đồ của An', await a.ev(() => Object.keys(world.labPeerMeshes).length === 0));
    const r = await waitFor(gv, () => /Tăng tốc.*sẵn sàng/s.test(document.getElementById('teacher-groups-table').textContent), 13000); check('GV thấy tiến độ Tăng tốc', r.ok);
  });
  await step('gian', async () => {
    const c = await client(browser, server.url, { query: q }); await enterStudent(c, 'Chi', 'B14'); await waitFor(c, () => routesOpen() && SYNC.lastCtrlAt, 6000);
    await c.ev(() => { openStationModal(2); state.stationTimers[2] = 1; }); await sleep(2300);
    check('Hết giờ trạm KHÔNG tự cấp hoàn thành', await c.ev(() => !state.completedStations[2]));
    await c.close();
  });
  await step('Hội tụ', async () => {
    await tv.ev(() => deckSet(LESSON.SLIDES.findIndex(s => s.id === 'E04'), 9)); await sleep(1200);
    check('TV mở nhầm đáp án E04: máy HS không thấy', await a.ev(() => { const x = JSON.stringify(slideSummary()); return LESSON.SLIDES[state.tvDeckIdx].id === 'E04' && !x.includes('343') && !x.includes('64') && x.includes('ĐANG HỌC'); }));
    await tv.ev(() => deckSet(10, 0)); await sleep(600);
    const s0 = await gv.ev(() => { state.tickAt = Date.now() - 20000; return state.timerSeconds; }); await sleep(1300);
    check('Máy GV ngủ 20 giây: đồng hồ bù đúng', await gv.ev((s0) => s0 - state.timerSeconds >= 19 && s0 - state.timerSeconds <= 23, s0));
    await gv.ev(() => { state.timerRunning = false; }); check('Dừng đồng hồ cũng không đổi được phương án', await gv.ev(() => { setClassPlanMode('A'); return state.classPlanMode === 'B'; })); await gv.ev(() => { state.timerRunning = true; syncPublishCtrl(); });
    check('Hết 25 phút, mất mạng: không mở lại nhiệm vụ', await a.ev(() => { const k = [state.timerSeconds, SYNC.connected]; state.timerSeconds = 470; SYNC.connected = false; const r = routesOpen(); state.timerSeconds = k[0]; SYNC.connected = k[1]; return r === false; }));
    check('GV bỏ tiến độ của phiên khác', await gv.ev(() => { applyProgress({ cid: 'oldsid', name: 'Cu', sid: 'khac', done: [] }); return !state.peers.oldsid; }));
    await b.ev(() => {});
    await gv.ev(() => { state.timerSeconds = 481; syncPublishCtrl(); }); await sleep(2500);
    check('Phút 32 không tự hội tụ khi GV chưa bấm', await a.ev(() => !state.converged));
    check('Phút 32: Khám phá và Tăng tốc dừng, chờ thầy', await a.ev(() => state.late && document.getElementById('converge-slide').textContent.includes('đã được lưu')) && await b.ev(() => state.late));
    check('Đang chạy thì không đổi được phương án', await gv.ev(() => { setClassPlanMode('A'); return state.classPlanMode === 'B'; }));
    check('TV không mở được Phòng GV khi điện thoại GV đang nối', await tv.ev(() => { document.getElementById('btn-tv-to-teacher').click(); return state.mode === 'tv'; }));
    await gv.ev(() => document.getElementById('btn-stop-checkpoint2').click());
    const r = await waitFor(a, () => state.converged && !document.getElementById('converge-overlay').classList.contains('hidden'), 4000); check('GV hội tụ: Khám phá dừng', r.ok);
    check('Tăng tốc dừng', (await waitFor(b, () => state.converged, 4000)).ok);
    check('TV mở E01', (await waitFor(tv, () => LESSON.SLIDES[state.tvDeckIdx].id === 'E01', 4000)).ok);
    check('HS xem được câu hỏi E01, chưa thấy đáp án', await a.ev(() => { const t = document.getElementById('converge-slide').textContent; return t.includes('chính xác') && !t.includes('3,32'); }));
    const t1 = await gv.ev(() => state.timerSeconds); await sleep(2300); check('Đồng hồ vẫn chạy sau hội tụ', await gv.ev(() => state.timerSeconds) < t1 && await a.ev(() => state.timerRunning));
    await a.ev(() => openStationModal(4)); check('Không mở lại được trạm', await a.ev(() => document.getElementById('station-modal').classList.contains('hidden')));
    await tv.ev(() => deckNext()); await sleep(1200); check('E02: chưa bấm thì HS chưa thấy 3,321928', await a.ev(() => !document.getElementById('converge-slide').textContent.includes('3,321928'))); await tv.ev(() => deckNext()); check('HS theo E02', (await waitFor(a, () => document.getElementById('converge-slide').textContent.includes('3,321928'), 4000)).ok);
    await a.page.screenshot({ path: 'shots/m_conv.png' }); await gv.page.screenshot({ path: 'shots/m_gv.png' });
    await a.page.reload({ waitUntil: 'load' }); await a.page.waitForFunction(() => !!world.scene); await enterStudent(a, 'An', 'B14');
    check('HS tải lại sau hội tụ vẫn ở hội tụ', (await waitFor(a, () => state.mode === 'student' && state.converged && !document.getElementById('converge-overlay').classList.contains('hidden'), 12000)).ok);
    check('HS tải lại không mất bài', await a.ev(() => Object.keys(state.lz.ev).length > 5));
  });
  await step('phien', async () => { await gv.ev(() => document.getElementById('btn-teacher-timer-reset').click()); check('Bắt đầu phiên mới: máy HS xóa bài phiên cũ', (await waitFor(a, () => Object.keys(lz().ev).length === 0 && !state.converged && !state.late && document.getElementById('converge-overlay').classList.contains('hidden'), 5000)).ok); });
  await step('mo', async () => { const seen = []; await tv.ev(() => deckSet(0, 0)); await sleep(300); for (let i = 0; i < 11; i++) { seen.push(await tv.ev(() => LESSON.SLIDES[state.tvDeckIdx].id + '.' + state.tvDeckStep + ':' + [...document.querySelectorAll('#tv-deck-fit .dk-body > div')].filter(d => getComputedStyle(d).visibility !== 'hidden').length)); await sleep(350); await tv.page.screenshot({ path: `shots/s_${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 60 }); await tv.ev(() => deckNext()); await sleep(250); } check('Mở bài hiện đúng từng bước', seen.join(' ').startsWith('C01.0:2 C01.1:3 C01.2:4 C03.0:1 C03.1:2 C03.2:3 C04.0:1 C04.1:2 C04.2:3 C07.0:1 C07.1:2'), seen.join(' ')); });
  const ig = (e) => !/WebSocket|ERR_|404|wikimedia/.test(e);
  for (const [k, c] of [['GV', gv], ['TV', tv], ['Khám phá', a], ['Tăng tốc', b]]) check('Không lỗi JavaScript: ' + k, !c.errors.filter(ig).length, c.errors.filter(ig).slice(0, 2).join('|'));
  for (const c of [a, b, gv]) await c.close();
  await step('khung', async () => {
    for (const [w, h] of [[1366, 768], [1280, 720], [1920, 1080]]) {
      await tv.page.setViewport({ width: w, height: h }); const bad = []; let minF = 99;
      for (let i = 0; i < (await tv.ev(() => LESSON.SLIDES.length)); i++) {
        await tv.ev((i) => { state.tvFullscreen = true; deckSet(i, 9); }, i); await sleep(480);
        const r = await tv.ev(() => { const ar = document.getElementById('tv-deck-area'), f = document.getElementById('tv-deck-fit'); const o = []; if (ar.scrollHeight > ar.clientHeight + 2) o.push('cao'); if (ar.scrollWidth > ar.clientWidth + 2) o.push('ngang'); f.querySelectorAll('div').forEach((d) => { if (d.scrollWidth > d.clientWidth + 2) o.push('tràn ' + d.textContent.slice(0, 20)); }); return { o, z: 23 * Number(f.style.zoom || 1) }; });
        if (r.o.length) bad.push(LESSON_ID(i) + ':' + r.o[0]); minF = Math.min(minF, r.z);
        if (w === 1366) await tv.page.screenshot({ path: `shots/d_${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 55 });
      }
      check(`Mọi slide vừa khung ${w}x${h}`, !bad.length, bad.join(', ') + ` chữ nhỏ nhất ~${Math.round(minF)}px`);
    }
  });
} catch (e) { check('chạy hết', false, e.stack); } finally { await browser.close(); await server.stop(); await broker.stop(); }
function LESSON_ID(i) { return i + 1; }
summary();
