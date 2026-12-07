(function classModeUi() {
  'use strict';
  const params = new URLSearchParams(location.search);
  if (params.get('mode') !== 'class') return;

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = () => Date.now();
  const id = () => `e-${now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const KEY = 'mv1614-class-v1';
  const arena = window.__MV_CLASS_ARENA || {
    TEMPLATES: [{ id: 'FWD', code: 'FWD', level: 1 }, { id: 'POS', code: 'POS', level: 1 }, { id: 'COND_ARG', code: 'COND_ARG', level: 2 }],
    make: (code, seed) => ({ id: `${code}-${seed}`, code, level: 1, q: 'Đổi 2^[3] = 8 sang dạng lôgarit.', answer: '3', why: 'Số mũ là giá trị lôgarit.', hints: ['Đổi về a^x = b.'] }),
    next: (log, seed) => ({ id: `FWD-${seed}`, code: 'FWD', level: 1, q: 'Đổi 2^[3] = 8 sang dạng lôgarit.', answer: '3', why: 'Số mũ là giá trị lôgarit.', hints: ['Đổi về a^x = b.'] }),
    verify: (item) => item && item.answer === '3',
  };
  const syncApi = window.__MV_CLASS_SYNC;
  const state = { role: params.get('role') === 'teacher' ? 'teacher' : 'student', sid: params.get('room') || '', name: '', room: params.get('room') || '', place: 'path', route: 'explore', events: [], item: null, gate: 0, attempts: 0, help: null, collected: false, e03: { a: '', b: '', c: null }, eval: '', students: {}, conn: null, teacherAdvanced: false };

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...state, conn: undefined })); } catch {} };
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.sid === state.sid) Object.assign(state, v); } catch {} };
  const event = (kind, code, itemId, extra = {}) => {
    const ev = { id: id(), sid: state.sid || state.name || 'local', pid: state.name || 'local', t: now(), kind, code, item: itemId || '', level: extra.level || 'ind', place: state.place, ...extra };
    state.events.push(ev); save(); state.conn?.send?.([ev]);
    return ev;
  };
  const csv = (rows) => rows.map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const download = (name, text, type = 'text/csv;charset=utf-8') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };

  function shell() {
    document.querySelectorAll('#login-screen,#student-hud,#tv-mode,#teacher-mode,#teacher-pause-overlay,#converge-overlay,#accel-panel').forEach((x) => x.classList.add('hidden'));
    const root = document.createElement('main'); root.id = 'class-app'; root.className = 'fixed inset-0 z-[100] overflow-auto bg-slate-950 text-slate-100 p-3 sm:p-5';
    document.body.append(root); return root;
  }
  function login(root) {
    root.innerHTML = `<section class="max-w-xl mx-auto mt-5 sm:mt-12 rounded-3xl bg-slate-900 border border-slate-700 p-5 space-y-4"><h1 class="text-2xl font-extrabold text-amber-300">Lớp học Logarit · 40 phút</h1><p class="text-sm text-slate-300">Mỗi em tự làm. Khi kẹt, chọn Nhờ bạn hoặc Gặp thầy.</p><label class="block text-sm">Tên hoặc bí danh<input id="class-name" maxlength="30" class="mt-1 w-full rounded-xl bg-slate-950 border border-slate-700 p-3" autocomplete="off"></label><label class="block text-sm">Mã phòng (tuỳ chọn)<input id="class-room" maxlength="20" value="${esc(state.room)}" class="mt-1 w-full rounded-xl bg-slate-950 border border-slate-700 p-3 uppercase"></label><div class="grid grid-cols-2 gap-2"><button id="class-student" class="rounded-xl bg-amber-400 text-slate-950 p-3 font-bold">Vào góc học sinh</button><button id="class-teacher" class="rounded-xl bg-violet-400 text-slate-950 p-3 font-bold">Vào bàn thầy</button></div><p class="text-xs text-slate-400">Không có `?api=`: dữ liệu chỉ ở máy này.</p></section>`;
    root.querySelector('#class-student').onclick = () => { state.role = 'student'; state.name = root.querySelector('#class-name').value.trim() || 'Em'; state.room = root.querySelector('#class-room').value.trim().toUpperCase(); state.sid = state.room || state.name; load(); startSync(); renderStudent(root); };
    root.querySelector('#class-teacher').onclick = () => { state.role = 'teacher'; state.name = root.querySelector('#class-name').value.trim() || 'GV'; state.room = root.querySelector('#class-room').value.trim().toUpperCase() || `L${Math.random().toString(36).slice(2, 6).toUpperCase()}`; state.sid = state.room; startSync(); renderTeacher(root); };
    if (state.role === 'teacher') root.querySelector('#class-teacher').focus();
  }
  function startSync() {
    if (!params.get('api') || !syncApi?.connect || !state.room) return;
    const token = params.get('token') || sessionStorage.getItem('mv1614-class-token');
    if (!token) return;
    try { state.conn = syncApi.connect({ base: params.get('api'), room: state.room, token, role: state.role === 'teacher' ? 'teacher' : 'student' }); state.conn.onState((v) => { (v?.events || []).forEach((e) => { if (!state.events.some((x) => x.id === e.id)) state.events.push(e); }); if (v?.control?.collect) state.collected = true; save(); }); } catch {}
  }
  function card(title, body, cls = '') { return `<section class="rounded-2xl border border-slate-700 bg-slate-900 p-3 ${cls}"><h2 class="font-bold text-amber-200 mb-2">${title}</h2>${body}</section>`; }
  function studentNav() { return `<nav class="grid grid-cols-3 gap-2" aria-label="Chọn nơi học"><button data-place="path" class="class-place rounded-xl p-3 font-bold">🧭 Đường khám phá</button><button data-place="desk" class="class-place rounded-xl p-3 font-bold">🧑‍🏫 Bàn thầy</button><button data-place="arena" class="class-place rounded-xl p-3 font-bold">⚔️ Đấu trường</button></nav>`; }
  function nextItem() { state.item = arena.next(state.events, (now() ^ state.events.length) >>> 0); return state.item; }
  function question(item) {
    const opts = item.opts?.map((o) => `<button data-answer="${esc(o.v)}" class="class-answer rounded-xl border border-slate-600 bg-slate-800 p-3 text-left">${esc(o.t)}</button>`).join('') || `<input id="class-answer" class="w-full rounded-xl bg-slate-950 border border-slate-600 p-3" aria-label="Đáp án">`;
    return `<div class="space-y-3"><div class="text-lg font-bold">${esc(item.q)}</div><div class="grid gap-2">${opts}</div><div class="flex flex-wrap gap-2"><button id="class-check" class="rounded-xl bg-emerald-400 text-slate-950 px-4 py-2 font-bold">Kiểm tra</button><button id="class-hint" class="rounded-xl bg-slate-800 px-4 py-2">Xin gợi ý</button><button id="class-help" class="rounded-xl bg-sky-500/30 border border-sky-400 px-4 py-2">Nhờ bạn</button><button id="class-teacher-help" class="rounded-xl bg-violet-500/30 border border-violet-400 px-4 py-2">Gặp thầy</button></div><div id="class-feedback" class="min-h-6 text-sm"></div></div>`;
  }
  function renderStudent(root) {
    root.innerHTML = `<div class="max-w-3xl mx-auto space-y-3"><header class="flex flex-wrap items-center justify-between gap-2"><div><div class="text-xs text-slate-400">${esc(state.room || 'học độc lập')}</div><h1 class="text-xl font-extrabold text-amber-300">Xin chào ${esc(state.name)}</h1></div><div id="class-clock" class="font-mono text-sky-300">40:00</div></header>${studentNav()}<div id="class-map" class="grid grid-cols-2 gap-2 text-center text-xs"><div class="rounded-xl border border-amber-400/40 p-3">🏛️ Bản đồ lớp<br><span class="text-slate-400">Đường · Bàn · Đấu trường</span></div><div id="class-status" class="rounded-xl border border-slate-700 p-3">Chưa có lời mời</div></div><div id="class-main"></div><div id="class-e03"></div></div>`;
    root.querySelectorAll('.class-place').forEach((b) => b.onclick = () => { state.place = b.dataset.place; renderStudentBody(root); });
    renderStudentBody(root); renderE03(root); tick(root);
  }
  function renderStudentBody(root) {
    const main = root.querySelector('#class-main');
    if (state.place === 'desk') { main.innerHTML = card('Bàn thầy', `<p class="text-sm text-slate-300">Xếp theo lỗi. Thầy quyết định gọi nhóm.</p><button id="class-call" class="mt-3 rounded-xl bg-violet-400 text-slate-950 px-4 py-2 font-bold">Xin gặp thầy</button>`); root.querySelector('#class-call').onclick = () => { event('ask', 'TEACHER', '', { level: 'need' }); state.help = 'teacher'; updateStatus(root, 'Đã gửi lời mời gặp thầy.'); }; return; }
    if (state.place === 'arena') { if (!state.item || state.item.code === 'GATE') nextItem(); main.innerHTML = card('Đấu trường · cửa 3 câu', `${state.gate}/3 câu đúng${question(state.item)}`); bindQuestion(root, true); return; }
    if (!state.item) nextItem(); main.innerHTML = card('Đường khám phá', question(state.item)); bindQuestion(root, false);
  }
  function bindQuestion(root, gate) {
    let selected = '';
    root.querySelectorAll('.class-answer').forEach((b) => b.onclick = () => { selected = b.dataset.answer; root.querySelectorAll('.class-answer').forEach((x) => x.classList.toggle('ring-2', x === b)); });
    root.querySelector('#class-check').onclick = () => {
      const answer = selected || root.querySelector('#class-answer')?.value.trim() || '';
      const ok = arena.verify({ ...state.item, answer });
      state.attempts += 1; event('answer', state.item.code, state.item.id, { ans: answer, correct: ok, level: ok ? (state.attempts > 1 ? 'retry' : 'ind') : 'miss' });
      const fb = root.querySelector('#class-feedback'); fb.textContent = ok ? 'Đúng. Ghi lập luận vào vở.' : 'Chưa đúng. Em chọn Nhờ bạn hoặc Gặp thầy nếu cần.'; fb.className = `min-h-6 text-sm ${ok ? 'text-emerald-300' : 'text-rose-300'}`;
      if (ok) { if (gate) state.gate += 1; setTimeout(() => { if (gate && state.gate >= 3) { state.place = 'path'; state.gate = 0; } nextItem(); renderStudentBody(root); }, 450); }
      else if (state.attempts > 1) state.help = 'teacher'; save();
    };
    root.querySelector('#class-hint').onclick = () => { event('hint', state.item.code, state.item.id, { level: 'hint' }); root.querySelector('#class-feedback').textContent = state.item.hints?.[0] || 'Đặt log bằng x rồi đổi về dạng lũy thừa.'; };
    root.querySelector('#class-help').onclick = () => { event('ask', state.item.code, state.item.id, { level: 'peer' }); state.help = 'peer'; updateStatus(root, 'Đã gửi lời mời Nhờ bạn.'); };
    root.querySelector('#class-teacher-help').onclick = () => { event('ask', state.item.code, state.item.id, { level: 'teacher' }); state.help = 'teacher'; updateStatus(root, 'Đã gửi lời mời gặp thầy.'); };
  }
  function updateStatus(root, text) { const el = root.querySelector('#class-status'); if (el) el.textContent = text; }
  function renderE03(root) {
    const box = root.querySelector('#class-e03'); if (!box) return;
    box.innerHTML = card('E03–E05 · cuối tiết', `<div class="grid gap-2 sm:grid-cols-2"><label>E03 A<input id="e03-a" class="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2" value="${esc(state.e03.a)}"></label><label>E03 B<input id="e03-b" class="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2" value="${esc(state.e03.b)}"></label></div><label class="block mt-2">E03 C · ảnh câu làm trên giấy<input id="e03-c" type="file" accept="image/*" class="mt-1 w-full text-sm"></label><div class="flex flex-wrap gap-2 mt-2"><button id="e03-save" class="rounded-lg bg-slate-800 px-3 py-2">Lưu E03</button><button id="e04-open" class="rounded-lg bg-amber-400 text-slate-950 px-3 py-2 font-bold" ${state.collected ? '' : 'disabled'}>E04 · ${state.collected ? 'Mở' : 'Chờ GV thu'}</button></div><label class="block mt-3">E05 tự đánh giá<select id="e05" class="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 p-2"><option value="">Chọn</option><option>✓ Tự làm được</option><option>△ Cần luyện thêm</option><option>○ Cần thầy hỗ trợ</option></select></label>`);
    box.querySelector('#e03-save').onclick = () => { state.e03.a = box.querySelector('#e03-a').value; state.e03.b = box.querySelector('#e03-b').value; const f = box.querySelector('#e03-c').files[0]; if (f) { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); const scale = Math.min(1, 800 / img.width, 600 / img.height); c.width = Math.max(1, img.width * scale); c.height = Math.max(1, img.height * scale); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); state.e03.c = { type: 'image/jpeg', data: c.toDataURL('image/jpeg', .6) }; save(); }; img.src = r.result; }; r.readAsDataURL(f); } else save(); event('e03', 'E03', '', { level: 'self' }); };
    box.querySelector('#e04-open').onclick = () => { if (state.collected) { event('shown', 'E04', '', { level: 'shown' }); alert('E04 đã được GV thu và mở.'); } };
    box.querySelector('#e05').value = state.eval; box.querySelector('#e05').onchange = (e) => { state.eval = e.target.value; event('self', 'E05', '', { level: 'self', ans: state.eval }); save(); };
  }
  function tick(root) { const clock = root.querySelector('#class-clock'); if (clock) clock.textContent = '40:00'; setTimeout(() => tick(root), 1000); }
  function renderTeacher(root) {
    root.innerHTML = `<div class="max-w-6xl mx-auto space-y-3"><header class="flex flex-wrap justify-between gap-2"><div><div class="text-xs text-slate-400">Phòng ${esc(state.room)}</div><h1 class="text-xl font-extrabold text-violet-300">Bàn thầy · lớp học Logarit</h1></div><div class="flex gap-2"><button id="teacher-sim" class="rounded-xl bg-sky-400 text-slate-950 px-3 py-2 font-bold">Nạp 26 HS giả lập</button><button id="teacher-stop" class="rounded-xl bg-rose-400 text-slate-950 px-3 py-2 font-bold">Dừng cả lớp</button><button id="teacher-csv" class="rounded-xl bg-emerald-400 text-slate-950 px-3 py-2 font-bold">Xuất CSV</button></div></header><div id="teacher-alert" class="rounded-xl border border-slate-700 bg-slate-900 p-3">Chưa có cảnh báo.</div><div class="grid lg:grid-cols-3 gap-3"><div id="teacher-done"></div><div id="teacher-verified"></div><div id="teacher-need"></div></div><div id="teacher-groups"></div><div class="rounded-2xl border border-slate-700 bg-slate-900 p-3"><h2 class="font-bold text-amber-200">E04</h2><button id="teacher-collect" class="rounded-xl bg-amber-400 text-slate-950 px-4 py-2 font-bold">Thu và mở E04</button><button id="teacher-advanced" class="ml-2 rounded-xl bg-slate-800 px-4 py-2">Xác nhận Nâng cao</button></div></div>`;
    root.querySelector('#teacher-sim').onclick = () => { for (let i = 1; i <= 26; i++) state.students[`hs-${i}`] = { sid: `hs-${i}`, pid: `Em ${i}`, place: 'path', code: i % 3 ? 'FWD' : 'COND_ARG', level: i % 4 ? 'ind' : 'need', help: i % 5 === 0 ? 'peer' : '' }; renderTeacherBody(root); };
    root.querySelector('#teacher-stop').onclick = () => { event('call', 'CLASS', '', { level: 'teacher' }); state.teacherStopped = true; root.querySelector('#teacher-alert').textContent = 'Đã dừng cả lớp. HS chờ GV hội tụ.'; state.conn?.setCtrl?.({ stop: true }); };
    root.querySelector('#teacher-csv').onclick = () => { const rows = [['sid', 'pid', 't', 'kind', 'code', 'item', 'level', 'place', 'ans'], ...state.events.map((e) => [e.sid, e.pid, e.t, e.kind, e.code, e.item, e.level, e.place, e.ans || ''])]; download(`mathverse-${state.room || 'local'}.csv`, csv(rows)); };
    root.querySelector('#teacher-collect').onclick = () => { state.collected = true; state.conn?.setCtrl?.({ collect: true }); window.dispatchEvent(new StorageEvent('storage', { key: KEY })); renderTeacherBody(root); };
    root.querySelector('#teacher-advanced').onclick = () => { state.teacherAdvanced = true; renderTeacherBody(root); };
    renderTeacherBody(root);
  }
  function renderTeacherBody(root) {
    const all = Object.values(state.students); const done = all.filter((s) => s.level === 'ind' || s.level === 'retry'); const verified = all.filter((s) => s.level === 'hint' || s.level === 'peer' || s.level === 'teacher'); const need = all.filter((s) => s.level === 'need' || s.help);
    root.querySelector('#teacher-done').innerHTML = card(`Đã làm xong · ${done.length}`, done.map((s) => `<div class="text-sm">${esc(s.pid)}</div>`).join('') || '<span class="text-slate-400">Chưa có</span>');
    root.querySelector('#teacher-verified').innerHTML = card(`Đã kiểm chứng · ${verified.length}`, verified.map((s) => `<div class="text-sm">${esc(s.pid)} · ${esc(s.level)}</div>`).join('') || '<span class="text-slate-400">Chưa có</span>');
    root.querySelector('#teacher-need').innerHTML = card(`Còn cần hỗ trợ · ${need.length}`, need.map((s) => `<div class="text-sm">${esc(s.pid)} · ${esc(s.code)} <button data-call="${esc(s.sid)}" class="text-violet-300 underline">Gọi nhóm</button></div>`).join('') || '<span class="text-slate-400">Chưa có</span>');
    root.querySelector('#teacher-groups').innerHTML = card('Hàng theo lỗi · cặp đang giúp', `<div class="grid sm:grid-cols-2 gap-2">${['FWD', 'COND_ARG', 'POS'].map((code) => `<div class="rounded-xl border border-slate-700 p-2"><b>${code}</b><div>${all.filter((s) => s.code === code).length} em</div></div>`).join('')}</div>`);
    root.querySelectorAll('[data-call]').forEach((b) => b.onclick = () => { state.students[b.dataset.call].level = 'teacher'; renderTeacherBody(root); });
  }
  window.addEventListener('storage', (e) => { if (e.key !== KEY || state.role !== 'student') return; try { const v = JSON.parse(e.newValue || '{}'); if (v.collected) { state.collected = true; const root = document.getElementById('class-app'); if (root) renderStudent(root); } } catch {} });
  window.addEventListener('beforeunload', () => { state.conn?.close?.(); save(); });
  const root = shell(); login(root);
})();
