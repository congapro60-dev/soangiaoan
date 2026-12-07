import fs from 'node:fs';
import { LESSON } from './lesson.mjs';
let g = fs.readFileSync('game.base.js', 'utf8'), p = fs.readFileSync('page.base.html', 'utf8');
const n = (t, s) => t.split(s).length - 1, die = (m, s) => { console.error('VA3', m, '|', String(s).slice(0, 220)); process.exit(1); };
const sub = (a, b, k = 1) => { if (n(g, a) !== k) die('game ' + n(g, a), a); g = g.split(a).join(b); };
const psub = (a, b, k = 1) => { if (n(p, a) !== k) die('page ' + n(p, a), a); p = p.split(a).join(b); };
const cut = (a, z, b) => { const i = g.indexOf(a); if (i < 0 || n(g, a) !== 1) die('cut ' + n(g, a), a); const j = g.indexOf(z, i + a.length); if (j < 0) die('cut end', z); g = g.slice(0, i) + b + g.slice(j); };
sub("    function syncBrokers() {\n      const q = new URLSearchParams(location.search).get('mqtt');", "    function syncBrokers() {\n      if (new URLSearchParams(location.search).get('mode') === 'class') return [];\n      const q = new URLSearchParams(location.search).get('mqtt');");
sub('    function syncStatusUI() {\n', "    function syncStatusUI() {\n      if (typeof classConnectionStatus === 'function') { classConnectionStatus(); return; }\n");
sub('    function renderQuestPanel() {\n', "    function renderQuestPanel() {\n      if (typeof classRenderPlan === 'function') { classRenderPlan(); return; }\n");
sub("      document.getElementById('tag-player-name').textContent = state.playerName;", "      const playerTag = document.getElementById('tag-player-name'); if (playerTag) playerTag.textContent = state.playerName;", 2);
// trạm
sub('      if (stationId === 1) renderStation1(body); else if (stationId === 2)', "      if (state.classPlanMode === 'B' && stationId > 1) renderPlanB(stationId, body);\n      else if (stationId === 1) renderStation1(body); else if (stationId === 2)");
sub('      if (!state.unlockedStations[stationId]) { sfxError(); showToast(`Khu vực', "      if (state.converged) { showToast('Cả lớp đã hội tụ — em nhìn lên bảng nhé!', 'warn'); return; }\n      if (!state.unlockedStations[stationId]) { sfxError(); showToast(`Khu vực", 2);
sub('            state.completedStations[stId] = true;\n            if (stId <= 3)', "            if (state.classPlanMode === 'B') { showToast('⏰ Hết thời gian gợi ý của chặng này. Em ưu tiên phần chính rồi đi tiếp.', 'info'); return; }\n            state.completedStations[stId] = true;\n            if (stId <= 3)");
sub('stationDurations: { 1: 300, 2: 600, 3: 420, 4: 780, 5: 300 }', 'stationDurations: { 1: 300, 2: 300, 3: 600, 4: 420, 5: 180 }');
sub('stationTimers: { 1: 300, 2: 600, 3: 420, 4: 780, 5: 300 }', "route: 'explore', converged: false, lz: null, stationTimers: { 1: 300, 2: 300, 3: 600, 4: 420, 5: 180 }");
sub('      if (state.completedStations[3]) state.mscAchieved.m = true;', "      if (state.classPlanMode === 'B') lzGoals(); else {\n      if (state.completedStations[3]) state.mscAchieved.m = true;");
sub('Object.keys(state.s4DebateSolved).length >= 2) state.mscAchieved.c = true;', 'Object.keys(state.s4DebateSolved).length >= 2) state.mscAchieved.c = true;\n      }');
sub('      if (state.mscAchieved.m && !state.mscShown.m) triggerPopup', "      if (state.classPlanMode === 'B') return;\n      if (state.mscAchieved.m && !state.mscShown.m) triggerPopup");
// mục tiêu (bỏ WALT/WILF với Phương án B)
sub("      if (type === 'objectives') {\n", "      if (type === 'objectives' && state.classPlanMode === 'B') { title.textContent = 'Mục tiêu của em'; body.innerHTML = `<div class=\"lz-goals\">${goalTexts().map((x, i) => `<div><b>${['Cơ bản', 'Trọng tâm', 'Nâng cao'][i]}</b> ${escapeHtml(x)}${state.mscAchieved[['m', 's', 'c'][i]] ? ' ✓ đã có bài làm độc lập' : ''}</div>`).join('')}</div>`; document.getElementById('info-modal').classList.remove('hidden'); return; }\n      if (type === 'objectives') {\n");
sub("mustTag: '🌶️ Must (Cần đạt)', shouldTag: '🌶️🌶️ Should (Nên đạt)', couldTag: '🌶️🌶️🌶️ Could (Mở rộng)'", "mustTag: 'Cơ bản', shouldTag: 'Trọng tâm', couldTag: 'Nâng cao'");
// bộ slide
cut('    function getLiveSlideSummary() {\n', "      if (s === 'intro') return { tag: 'SLIDE TV", "    function getLiveSlideSummary() {\n      const s = state.tvSlide || 'deck';\n      if (s === 'deck' || (state.mode === 'student' && state.classPlanMode === 'B')) return slideSummary();\n");
cut('          const totalSlides = 14;', '          spot.innerHTML = `\n            <div id="tv-deck-area"', "          const totalSlides = LESSON.SLIDES.length;\n          const idx = Math.max(0, Math.min(totalSlides - 1, state.tvDeckIdx || 0));\n          const cur = LESSON.SLIDES[idx];\n          tag.textContent = `${cur.id} • ${cur.t}`;\n          const bodyHtml = deckHtml(cur);\n");
{ const a = g.indexOf('${SLIDE_NAMES.map((nm, i) =>'); if (a < 0) die('SLIDE_NAMES', ''); const b = g.indexOf("`).join('')}", a); g = g.slice(0, a) + '<select id="deck-jump" class="px-2 py-1 rounded-lg bg-slate-800 text-slate-100 text-xs">${LESSON.SLIDES.map((x, i) => `<option value="${i}" ${i === idx ? \'selected\' : \'\'}>${i + 1}/${totalSlides} • ${x.id} ${x.title}</option>`).join(\'\')}</select><span class="dk-tools"><button type="button" id="btn-deck-edit">${deckEditing ? \'✔ Xong\' : \'✏️ Sửa chữ\'}</button>${deckEditing ? \'<button type="button" id="btn-deck-gap-">− Giãn dòng</button><button type="button" id="btn-deck-gap+">+ Giãn dòng</button><button type="button" id="btn-deck-restore">↺ Bỏ sửa</button>\' : \'\'}</span>' + g.slice(b + "`).join('')}".length); }
sub("          const dp = document.getElementById('btn-deck-prev');", "          document.getElementById('deck-jump').addEventListener('change', (e) => deckSet(Number(e.target.value), 0));\n          wireDeckEdit(cur);\n          const dp = document.getElementById('btn-deck-prev');");
sub("if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;\n      if (['ArrowRight'", "if (e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;\n      if (['ArrowRight'");
sub('lines(e) > base.get(e) + 1)', "lines(e) > base.get(e) + (e.textContent.trim().length > 70 ? 1 : 0))");
sub('    function deckSet(idx, step) {\n', "    function deckSet(idx, step) {\n      if (typeof classSetCtrl === 'function' && LESSON.SLIDES[idx]?.id === 'E04' && !classSession.ctrl.collected) { showToast('Thầy thu E03 trước khi mở E04.', 'warn'); return; }\n      if (idx !== state.tvDeckIdx) deckEditing = false;\n");
sub("      sfxClick(); updateTvDockHighlight('deck'); renderTVMode(); updateAcademyBoardTex(); syncPublishCtrl();", "      sfxClick(); updateTvDockHighlight('deck'); renderTVMode(); updateAcademyBoardTex(); syncPublishCtrl();\n      if (typeof classSetCtrl === 'function' && classSession.role === 'teacher') classSetCtrl({ deckIdx: state.tvDeckIdx, deckStep: state.tvDeckStep });");
sub('Math.max(0, Math.min(13, m.deckIdx))', 'Math.max(0, Math.min(LAST_SLIDE, m.deckIdx))');
sub('    const DECK_STEPS = [1, 2, 0, 0, 0, 0, 0, 0, 2, 4, 3, 1, 1, 0];', `    const DECK_STEPS = ${JSON.stringify(LESSON.SLIDES.map((s) => s.body.length - s.lead))};`);
sub('state.tvDeckIdx = Math.max(0, Math.min(13, idx));', 'state.tvDeckIdx = Math.max(0, Math.min(LAST_SLIDE, idx));');
sub('else if (state.tvDeckIdx < 13) deckSet', 'else if (state.tvDeckIdx < LAST_SLIDE) deckSet');
sub("      updateAcademyBoardTex();\n      if (!document.getElementById('student-slide-modal')", "      updateAcademyBoardTex(); if (state.converged) paintConverge();\n      if (!document.getElementById('student-slide-modal')");
sub("      if (n) n.textContent = info.note;\n", "      if (n) n.textContent = info.note;\n      if (info.html && m) { m.innerHTML = info.html; if (s) s.textContent = ''; if (n) n.textContent = ''; }\n");
// hội tụ: không dùng cờ tạm dừng, đồng hồ vẫn chạy
sub("    document.getElementById('btn-stop-checkpoint2').addEventListener('click', () => {", "    document.getElementById('btn-stop-checkpoint2').addEventListener('click', () => {\n      if (state.classPlanMode === 'B') { convergeNow(); return; }");
sub("isB ? '⏸ Khóa máy Hội tụ (32\\')'", "isB ? (state.converged ? '🏁 Đã hội tụ' : '🏁 HỘI TỤ (32\\')')");
sub('        run: !!state.timerRunning, elapsed,', '        sid: state.sid || \'\', conv: !!state.converged, run: !!state.timerRunning, elapsed,');
sub('      applyTugState(m, lag);\n      if (m.locks)', "      applyTugState(m, lag); applySid(m.sid);\n      if (typeof m.conv === 'boolean') applyConverged(m.conv && state.classPlanMode === 'B');\n      if (m.locks)");
sub('      state.autoPauseEnabled = !!m.autoPause; state.autoPausedCp1', "      applySid(m.sid); if (typeof m.conv === 'boolean') state.converged = m.conv;\n      state.autoPauseEnabled = !!m.autoPause; state.autoPausedCp1");
sub("    document.getElementById('btn-teacher-timer-reset').addEventListener('click', () => {\n", "    document.getElementById('btn-teacher-timer-reset').addEventListener('click', () => {\n      if (state.timerRunning && state.timerSeconds < 2340 && !confirm('Tiết đang chạy. Bắt đầu lại sẽ XÓA bài làm của HS trong phiên này, về 40:00 và slide đầu. Tiếp tục?')) return;\n      state.sid = `${SYNC.clientId}.${Date.now().toString(36)}`; state.peers = {};\n      state.converged = false; state.teacherPaused = false; state.tvSlide = 'deck'; state.tvDeckIdx = 0; state.tvDeckStep = 0;\n");
sub("paintTimers(); highlightTeacherPhase(0); sfxClick(); syncPublishCtrl();", "paintTimers(); paintPlanUI(); renderTeacherRoom(); if (state.mode === 'tv') renderTVMode(); updateAcademyBoardTex(); sfxClick(); syncPublishCtrl();");
// đồng hồ chỉ chạy khi GV bấm Bắt đầu
sub("sfxClick(); state.timerRunning = true; if (state.classPlanMode === 'B') { state.tvSlide = 'deck'; state.tvBoardOpen = true; }", "sfxClick(); if (state.classPlanMode === 'B') { state.tvSlide = 'deck'; state.tvBoardOpen = true; state.tvFullscreen = true; } else state.timerRunning = true;");
sub("      if (m === 'student') { state.timerRunning = true; updateHUD();", "      showRoutePanels();\n      if (m === 'student') { if (!state.roomCode) state.timerRunning = true; updateHUD();");
// tiến độ gửi GV
sub('sig: state.mySignal, ts: Date.now() }), false);', "sig: state.mySignal, route: state.route, ready: !!lz().ready, miss: state.classPlanMode === 'B' ? ['C-FWD', 'C-REV', 'POS', 'NEG', 'FRAC', 'DK-A', 'DK-ONE', 'DK-B', 'PROP'].filter(c => ['wrong', 'shown', 'help'].includes(lz().ev[c])) : [], arg: !!lz().ev.ARG, sid: state.sid || '', ts: Date.now() }), false);");
sub("        sig: ['green', 'yellow', 'red'].includes(m.sig) ? m.sig : 'green', seen: Date.now()", "        route: m.route === 'accel' ? 'accel' : 'explore', ready: !!m.ready, arg: !!m.arg, miss: Array.isArray(m.miss) ? m.miss.slice(0, 9).map(x => clip(x, 8)) : [],\n        sig: ['green', 'yellow', 'red'].includes(m.sig) ? m.sig : 'green', seen: Date.now()");
{ const a = '<div class="text-amber-300">${escapeHtml(tierName[p.tier] || p.tier)} • đang ở '; if (n(g, a) !== 1) die('tier ' + n(g, a), a); g = g.replace(a, () => "<div class=\"text-sky-200\">${state.classPlanMode === 'B' ? escapeHtml(evShort(p)) : ''}</div>" + a); }
// Tăng tốc: không hiện nhân vật, không vẽ 3D
sub("if (state.syncRole !== 'student' || !SYNC.connected || state.mode !== 'student') return;\n      SYNC.lastPosAt", "if (state.syncRole !== 'student' || !SYNC.connected || state.mode !== 'student' || state.route === 'accel') return;\n      SYNC.lastPosAt");
sub('        if (world.threeActive) render3D(dt);\n        updateLabels();', "        if (state.route === 'accel' && state.mode === 'student') { world.rafId = requestAnimationFrame(tick); return; }\n        if (world.threeActive) render3D(dt);\n        updateLabels();");
sub('          classPlanMode: state.classPlanMode, s1aDone', '          sid: state.sid || \'\', lz: state.lz, route: state.route, classPlanMode: state.classPlanMode, s1aDone');
sub("'showFrames','lang','season','timePreset','classPlanMode'].forEach", "'showFrames','lang','season','timePreset','classPlanMode','lz','route','sid'].forEach");
sub("(snap.roomCode || '') === rc &&", "(snap.roomCode || '') === rc && (snap.route || 'explore') === state.route &&");
// đồng hồ độc lập với khóa máy; khóa A/B khi đang chạy; TV không mở Phòng GV khi điện thoại GV đang nối
sub("state.timerSeconds > 0 && !state.teacherPaused) {", "state.timerSeconds > 0 && (!state.teacherPaused || state.classPlanMode === 'B')) {");
sub("(m.run && !m.paused ? lag", "(m.run && (!m.paused || state.classPlanMode === 'B') ? lag");
sub("    function setClassPlanMode(mode) {\n", "    function setClassPlanMode(mode) {\n      if ((state.sid || (state.timerRunning && state.timerSeconds < 2400)) && mode !== state.classPlanMode) { showToast('Tiết đã bắt đầu nên không đổi phương án. Muốn đổi, tạo mã phòng mới.', 'warn'); return; }\n");
sub("SYNC.lastCtrlAt = now; if (m.tv) SYNC.tvSeenAt = now;", "SYNC.lastCtrlAt = now; if (m.tv) SYNC.tvSeenAt = now; else SYNC.hostSeenAt = now;");
sub("document.getElementById('btn-tv-to-teacher').addEventListener('click', () => switchMode('teacher'));", "document.getElementById('btn-tv-to-teacher').addEventListener('click', () => { if (Date.now() - (SYNC.hostSeenAt || 0) < 30000) { showToast('Máy điều khiển của GV đang nối — dùng máy đó.', 'warn'); return; } switchMode('teacher'); });");
sub("        document.getElementById('hud-timer').textContent = t;\n", "        document.getElementById('hud-timer').textContent = hudClock();\n");
sub("if (el) el.textContent = t; });\n    }\n    function applyCtrlTimer", "if (el) el.textContent = id === 'hud-timer' ? hudClock() : t; });\n    }\n    function applyCtrlTimer");
sub("      updateHUD();\n    }\n    function applyCtrlTeacher", "      paintTimers(); updateHUD();\n    }\n    function applyCtrlTeacher");
sub("      if (state.syncRole !== 'teacher') return;\n      const isNew", "      if (state.syncRole !== 'teacher') return;\n      if (m.sid && state.sid && m.sid !== state.sid) return;\n      const isNew");
sub("      state.roomCode = room; state.syncRole = role;", "      if (role === 'teacher') { state.sid = ''; state.converged = false; }\n      state.roomCode = room; state.syncRole = role;");
sub("    setInterval(() => {\n      if (state.timerRunning && state.timerSeconds > 0", "    setInterval(() => {\n      const tickNow = Date.now(), tickGap = Math.round((tickNow - (state.tickAt || tickNow)) / 1000); state.tickAt = tickNow;\n      if (state.timerRunning && state.timerSeconds > 0");
sub("        state.timerSeconds--;\n        const t = formatTime", "        state.timerSeconds = Math.max(0, state.timerSeconds - (tickGap > 2 && tickGap < 2400 ? tickGap : 1));\n        const t = formatTime");
sub("if (Math.abs(sec - state.timerSeconds) > 2) { state.timerSeconds = sec;", "if (Math.abs(sec - state.timerSeconds) > 2) { state.timerSeconds = sec; state.tickAt = Date.now();");
// nhắc GV
cut("            { k: 'b7', from: 7", "          ] : [\n            { k: 'm5'", `            { k: 'b7', from: 7, to: 10, t: '🔔 Phút 07:', d: 'Ba lộ trình mở. Khám phá vào game, Tăng tốc vào trang riêng. Dạy Chắc gốc từ slide F01.' },
            { k: 'b22', from: 22, to: 25, t: '🔔 Phút 22:', d: 'Chắc gốc tự luyện (F22). Đi xem vở cả ba nhóm, ưu tiên em bật 🟡/🔴.' },
            { k: 'b29', from: 29, to: 31, t: '🔔 Phút 29:', d: 'Chặng kiểm tra lại (F26). Nhắc hoàn thiện vở II, III, IV.' },
            { k: 'b31', from: 31.5, to: 32, t: '🔔 Phút 31:30:', d: 'Báo cả lớp còn 30 giây.' },
            { k: 'b32', from: 32, to: 40, t: '🔔 Phút 32:', d: 'Bấm HỘI TỤ: game và Tăng tốc dừng, màn chiếu mở E01, đồng hồ vẫn chạy.', act: 'btn-stop-checkpoint2', btn: 'HỘI TỤ ngay' }
`);
sub('!(r.act && state.teacherPaused)', '!(r.act && state.converged)');
sub("{ k: '🌶️ Must', short: 'Hiểu khái niệm lôgarit'", "{ k: 'Cơ bản', short: 'Đổi hai chiều'");
sub("{ k: '🌶️🌶️ Should', short: 'Tính lôgarit đơn giản'", "{ k: 'Trọng tâm', short: 'Kiểm tra điều kiện và tính'");
sub("{ k: '🌶️🌶️🌶️ Could', short: 'ĐKXĐ & bài nâng cao'", "{ k: 'Nâng cao', short: 'Giải thích đúng sai'");
sub("title: 'Gặp William Oughtred công bố Lab & Vé rời'", "title: 'Gặp William Oughtred hoàn thiện hồ sơ'");
sub("title: 'Gặp GS. Henry Briggs chuẩn hóa Logarit'", "title: 'Gặp GS. Henry Briggs: điều kiện và bốn quy luật'");
sub("title: 'Gặp Adriaan Vlacq luyện tập Phân hóa'", "title: 'Gặp Adriaan Vlacq luyện tập'");
g = g.replace(/ — Mời em vào thẳng Trạm 2 \(Kéo thanh trượt 2ˣ\) và chép vở trước phút 32\./, '. Em bắt đầu ở Trạm 2, nhớ ghi vở.');
g = g.replace('✍️ Em nhập tên thật của mình trước nhé!', '✍️ Em nhập tên hoặc bí danh trước nhé!');
let eng = fs.readFileSync('engine.js', 'utf8').replace('/*LESSON_JSON*/null', () => JSON.stringify(LESSON));
eng = eng.replace("    function routesOpen() {", "    function routesOpen() { if (typeof classRoutesOpen === 'function') return classRoutesOpen();");
eng = eng.replace("    function hudClock() {", "    function hudClock() { if (typeof classRoutesOpen === 'function') return formatTime(state.timerSeconds);");
eng = eng.replace("          const ind = !helped && tries === 1;\n          evSet(item.code, ind ? 'ind' : (H.shown ? 'shown' : 'help'));", "          const ind = !helped && tries === 1;\n          if (typeof classRecordAnswer === 'function') classRecordAnswer(item, H.shown ? 'miss' : (helped ? 'hint' : (ind ? 'ind' : 'retry')), true, H.ans.at(-1));\n          evSet(item.code, ind ? 'ind' : (H.shown ? 'shown' : 'help'));");
eng = eng.replace("          sfxError(); recordWrongAttempt(); evSet(item.code, end ? 'shown' : 'wrong');", "          sfxError(); recordWrongAttempt(); if (typeof classRecordAnswer === 'function') classRecordAnswer(item, 'miss', false, H.ans.at(-1)); evSet(item.code, end ? 'shown' : 'wrong');");
eng = eng.replace("          fb(msg + (end ?", "          fb(msg + (end && typeof classRecordAnswer !== 'function' ?");
eng = eng.replace("          const end = tries >= 3; if (end) H.shown = true;", "          const end = tries >= 3 || (typeof classRecordAnswer === 'function' && item.helperPid); if (end && typeof classRecordAnswer !== 'function') H.shown = true;");
eng = eng.replace("        z('next').onclick = next; if (z('skip')) z('skip').onclick = next;", "        z('next').onclick = () => { if (typeof classRecord === 'function') classRecord('move', item.code, item.id); next(); }; if (z('skip')) z('skip').onclick = next;");
eng = eng.replace("        if (z('h')) z('h').onclick = () => { helped = true;", "        if (z('h')) z('h').onclick = () => { if (typeof classRecord === 'function') classRecord('hint', item.code, item.id, 'hint'); helped = true;");
eng = eng.replace("        if (z('show')) z('show').onclick = () => { H.shown = true;", "        if (z('show')) z('show').onclick = () => { if (typeof classRecord === 'function') classRecord('shown', item.code, item.id, 'miss'); H.shown = true;");
const browserModule = (file, names, globalName) => {
  const source = fs.readFileSync(file, 'utf8').replace(/^export\s+/gm, '');
  return `(function(){${source}\nwindow[${JSON.stringify(globalName)}] = {${names.map((name) => `${name}:${name}`).join(',')}};})();`;
};
const classModules = [
  browserModule('class/evidence.mjs', ['newLog', 'add', 'merge', 'levelOf', 'summary'], 'ClassEvidence'),
  browserModule('class/flow.mjs', ['newFlow', 'onAnswer', 'queue', 'gate'], 'ClassFlow'),
  browserModule('class/help.mjs', ['newHelp', 'request', 'accept', 'decline', 'tick', 'finish'], 'ClassHelp'),
  browserModule('class/arena.mjs', ['TEMPLATES', 'make', 'next', 'verify'], 'ClassArena'),
  browserModule('class/sync.mjs', ['connect'], 'ClassSync'),
  fs.readFileSync('class/sync-client.js', 'utf8'),
  fs.existsSync('class/places.js') ? fs.readFileSync('class/places.js', 'utf8') : '',
  fs.existsSync('teacher-class.js') ? fs.readFileSync('teacher-class.js', 'utf8') : ''
].join('\n');
g = g.trimEnd() + '\n' + eng + '\n' + classModules + '\n  ';
for (const [a, b] of [['Bước 3A • 5–15 phút', '7–12 phút'], ['Bước 3B • 15–22 phút', '12–22 phút'], ['Bước 4 • 22–35 phút', '22–29 phút'], ['Bước 5 • 35–40 phút', '29–32 phút']]) sub(`stepLabel: '${a}'`, `stepLabel: '${b}'`);
// ----- trang
psub('🎯 WALT &amp; WILF', '🎯 Mục tiêu');
psub('<strong class="text-amber-300">WALT:</strong> Khái niệm, kí hiệu &amp; ĐKXĐ lôgarit', 'Tỉ lệ HS đã có bài làm độc lập');
psub('✍️ <strong>Quy định Trạm 4:</strong> Viết đủ bước <em>aˣ = b</em> vào vở giấy (phút 35 chấm chéo bút xanh lá!) &nbsp;•&nbsp; 🤝 <strong>Cố vấn 2 phút:</strong> Chỉ gợi ý, không đọc đáp án.', '✍️ Làm vào vở: ghi bước đổi dạng trước khi kết luận.');
psub('Nhập tên của bạn', 'Tên hoặc bí danh thầy cho'); psub('placeholder="Họ tên thật của em, VD: Minh Anh"', 'placeholder="VD: Minh Anh"');
psub('🧭 <strong>Nhóm 1 (Đã khởi động cùng lớp)</strong> — Vào thẳng Trạm 2', '🧭 <strong>Khi mất mạng:</strong> vào thẳng Trạm 2, học độc lập');
psub('          Vào Lâu đài Merchiston 3D\n        </button>', '          🎮 Khám phá: vào Lâu đài 3D\n        </button>\n        <button id="btn-enter-accel" type="button" class="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm cursor-pointer">🚀 Tăng tốc: trang tự nghiên cứu</button>');
psub('            <div id="remote-now"', '            <button id="btn-open-routes" type="button" class="w-full py-1.5 rounded-lg bg-slate-800 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold cursor-pointer">▶ CHO HS VÀO HỌC — bắt đầu 25 phút</button>\n            <div id="remote-now"');
psub('📽️ Mở Slide Bài giảng từng bước (1–14 • Phương án B)', '📽️ Mở bộ slide bài giảng'); psub('📽️ Slide Bài giảng (1–14)', '📽️ Slide bài giảng'); p = p.replace('Bấm ▶ để mở bộ 14 slide', 'Bấm ▶ để mở bộ slide'); g = g.replace("'Bấm ▶ để mở bộ 14 slide'", "'Bấm ▶ để mở bộ slide'");
{
  const a = p.indexOf('          <div id="teacher-playbook-b"'), b = p.indexOf('          <div id="teacher-playbook-list"'); if (a < 0 || b < 0) die('playbook', '');
  const ph = (id, c, t, ls) => `<div data-phase="${id}" class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1"><div class="font-bold ${c}">${t}</div>${ls.map((x) => `<div>• ${x}</div>`).join('')}</div>`;
  p = `${p.slice(0, a)}          <div id="teacher-playbook-b" class="space-y-2 text-[11px] text-slate-200 leading-relaxed">${[
    ph('b1', 'text-amber-300', "0–7' • Cả lớp (C01–C11)", ['<b>Ấn:</b> Tạo mã phòng → laptop mở TV cùng mã → bấm <b>▶ Bắt đầu 40:00</b> lúc vào tiết.', '<b>0–3:</b> 32 × 16 → 2ˣ = 10 → câu hỏi định hướng → x = log₂10.', '<b>3–4:</b> hỏi "Cuối tiết em muốn làm được gì?" rồi mới hiện mục tiêu.', '<b>4–6:</b> D1–D4 vào vở, không gợi ý. <b>6–7:</b> đối chiếu, chọn lộ trình.']),
    ph('b2', 'text-violet-300', "7–22' • Dạy Chắc gốc (F01–F21)", ['Khám phá và Tăng tốc tự mở lúc phút 7; máy các em không thấy slide F.', '<b>7–12</b> khái niệm · <b>12–17</b> điều kiện, ghi vở 90 giây · <b>17–22</b> bốn tính chất, ghi vở 75 giây.', 'Chậm thì bớt ví dụ F05–F06; không bỏ điều kiện và thời gian ghi vở.', 'Lúc HS ghi vở, liếc màn này: em bật 🟡/🔴 và lỗi chưa vững.']),
    ph('b3', 'text-sky-300', "22–32' • Tự luyện (F22–F27)", ['Đi xem vở cả ba nhóm, không chỉ nhìn máy.', 'Phút 31:30 báo còn 30 giây.']),
    ph('b4', 'text-rose-300', "32–40' • Hội tụ (E01–E06)", ["<b>Ấn 🏁 HỘI TỤ (32').</b> Game và Tăng tốc dừng, đồng hồ vẫn chạy.", '<b>E01–E02:</b> x chính xác rồi gần đúng. <b>E03:</b> 3 phút làm một mình. <b>E04:</b> đáp án.', '<b>E05:</b> HS ghi ✓ △ ○ —. <b>E06:</b> một lỗi thật, giao bài về nhà.']),
  ].join('')}</div>\n${p.slice(b)}`;
}
psub('<div id="toast-container"></div>', `<div id="accel-panel" class="hidden"><header><b>🚀 Tăng tốc</b><span id="accel-name"></span><span id="accel-clock"></span><span class="asig"><button type="button" data-asig="green" class="on" aria-label="Đang ổn">🟢</button><button type="button" data-asig="yellow" aria-label="Hơi vướng">🟡</button><button type="button" data-asig="red" aria-label="Cần thầy">🔴</button></span></header><div id="accel-status"></div><nav id="accel-tabs"></nav><main id="accel-body"></main></div>
  <div id="converge-overlay" class="hidden"><div class="lz-card"><div class="lz-top"><b>🏁 Cả lớp hội tụ — nhìn lên bảng, làm vào vở</b></div><div id="converge-slide"></div></div></div>
  <div id="toast-container"></div>`);
const css = `
    .lz-card{background:#0f172a;border:1px solid #334155;border-radius:18px;padding:16px;color:#f1f5f9;max-width:860px;margin:0 auto;width:100%}.lz-name{color:#fbbf24;font-weight:800;font-size:16px;margin:0 auto 6px;max-width:860px}
    .lz-top{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px}.lz-cue{color:#0f172a;font-weight:800;font-size:14px;padding:3px 10px;border-radius:999px;display:inline-block}.lz-count{color:#94a3b8;font-size:15px}
    .lz-q{font-size:21px;font-weight:700;line-height:1.5;margin:6px 0 12px}.lz-lines{font-size:19px;line-height:1.65;text-align:left}.lz-lines>div{margin:4px 0}.ml{white-space:nowrap}.lz-card sub,.lz-card sup,.dk-body sub,.dk-body sup,.dk-title sup,.dk-title sub,#ssm-main sub,#ssm-main sup{font-size:.7em;line-height:0}
    .lz-card [hidden]{display:none!important}.lz-opts{display:grid;gap:8px}.lz-opts button,.lz-ch button{min-height:46px;text-align:left;padding:8px 14px;border-radius:12px;border:1px solid #475569;background:#1e293b;font-size:18px;cursor:pointer}.lz-ch button{font-size:16px;padding:6px 10px;min-height:44px}.lz-opts .on,.lz-ch .on{border-color:#fbbf24;background:#78350f}
    .lz-prow{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;font-size:21px;padding:6px 0;border-bottom:1px solid #1e293b}.lz-ch{display:flex;flex-wrap:wrap;gap:6px}
    .lz-row{display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:18px}.lz-row input{width:96px;min-height:44px;font-size:20px;text-align:center;border-radius:10px;border:1px solid #fbbf24;background:#020617;color:#fde68a;margin-left:4px}.lz-tip{color:#94a3b8;font-size:15px;margin-top:6px}
    .lz-hint{margin-top:10px;background:#422006;border:1px solid #f59e0b;border-radius:12px;padding:10px;font-size:17px}.lz-fb{font-size:18px;line-height:1.5;margin-top:10px;min-height:8px}.lz-fb.ok{color:#a7f3d0}.lz-fb.no{color:#fecdd3}
    .lz-btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:14px}.lz-pri,.lz-sec{min-height:46px;padding:8px 18px;border-radius:12px;font-size:17px;font-weight:800;cursor:pointer}.lz-pri{background:#fbbf24;color:#0f172a}.lz-sec{background:#1e293b;color:#fde68a;border:1px solid #f59e0b}
    .lz-goals{display:grid;gap:8px;margin-top:10px;font-size:18px}.lz-goals>div{background:#082f49;border-left:4px solid #38bdf8;border-radius:10px;padding:8px 12px;color:#e0f2fe}.lz-goals b{color:#fbbf24;margin-right:6px}
    .lz-strip{display:flex;flex-wrap:wrap;gap:2px 14px;max-width:860px;margin:0 auto 8px;font-size:13px;line-height:1.35;color:#94a3b8}.lz-strip b{color:#fbbf24;font-weight:700}.lz-opt{background:#334155;color:#e2e8f0;font-size:13px;border-radius:999px;padding:2px 10px}.lz-pow{border-collapse:collapse;margin:4px 0;max-width:100%}.lz-pow th,.lz-pow td{border:1px solid #64748b;padding:6px 12px;text-align:center}.lz-pow th{background:#1e293b;color:#fbbf24}#converge-slide .lz-pow,#ssm-main .lz-pow{font-size:12px}#ssm-main .lz-pow th,#ssm-main .lz-pow td{padding:2px 4px}.dk-body .lz-pow{font-size:20px}.dk-body .lz-pow th,.dk-body .lz-pow td{padding:4px 9px}
    .lz-prog{height:6px;background:#1e293b;border-radius:9px;margin:0 auto 10px;max-width:860px}.lz-prog i{display:block;height:100%;background:#34d399;border-radius:9px}.lz-slide input[type=range]{width:100%;height:40px;accent-color:#fbbf24}.lz-big{font-size:24px;font-weight:700}.lz-track{position:relative;height:14px;background:#1e293b;border-radius:9px;margin-top:12px}.lz-track i{position:absolute;top:-4px;width:3px;height:22px;background:#f87171}.lz-track em{position:absolute;top:1px;width:12px;height:12px;border-radius:50%;background:#34d399;transform:translateX(-6px)}
    #accel-panel{position:fixed;inset:0;z-index:30;background:#020617;overflow:auto;padding:12px}#accel-panel.hidden,#converge-overlay.hidden{display:none}#accel-panel header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;color:#fff;font-size:18px;max-width:860px;margin:0 auto}#accel-clock{font-family:monospace;color:#7dd3fc;font-weight:800}.asig{margin-left:auto}.asig button{font-size:20px;min-width:44px;min-height:44px;opacity:.45;cursor:pointer}.asig .on{opacity:1;background:#1e293b;border-radius:10px}#accel-status{color:#94a3b8;font-size:14px;max-width:860px;margin:2px auto 8px}
    #accel-tabs{display:flex;gap:6px;overflow-x:auto;max-width:860px;margin:0 auto 12px}#accel-tabs button{flex:1;min-width:92px;min-height:46px;border-radius:12px;background:#1e293b;color:#e2e8f0;font-size:15px;font-weight:700;cursor:pointer}#accel-tabs small{display:block;color:#94a3b8;font-weight:400}#accel-tabs .on{background:#065f46}#accel-tabs button:disabled{opacity:.4}
    #converge-overlay{position:fixed;inset:0;z-index:62;background:#020617f2;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto}
    .dk-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.dk-cue{color:#0f172a;font-weight:800;font-size:16px;padding:4px 12px;border-radius:999px;white-space:nowrap}.dk-title{font-size:26px;font-weight:800;color:#fff}.dk-body{border-left:6px solid;background:#0f172a;border-radius:16px;padding:14px 20px;font-size:28px;line-height:1.5;color:#f8fafc;font-weight:600}.dk-body.dk-long{font-size:23px}.dk-body>div{margin:var(--gap,.34em) 0}.dk-line{display:flex;gap:.45em;align-items:baseline;line-height:1.35}.dk-t{flex:1;min-width:0;text-wrap:pretty}.dk-lab{color:#fbbf24;font-weight:800;white-space:nowrap}.dk-opts{display:grid;grid-template-columns:auto auto;gap:.35em 3em;white-space:nowrap}.dk-opts b{color:#fbbf24}.dk-tools button{margin-left:6px;padding:3px 9px;border-radius:8px;background:#1e293b;color:#fde68a;font-size:12px;font-weight:700;cursor:pointer}.dk-head [contenteditable],.dk-body [contenteditable]{outline:2px dashed #fbbf24;outline-offset:3px;border-radius:6px;cursor:text;user-select:text;-webkit-user-select:text}
`;
{ const i = p.lastIndexOf('</style>'); p = p.slice(0, i) + css + p.slice(i); }
fs.writeFileSync('game.js', g); fs.writeFileSync('page.html', p); console.log('vá 3 xong', g.length);
