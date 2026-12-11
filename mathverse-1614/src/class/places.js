(function installClassPlaces() {
  var query = new URLSearchParams(location.search);
  if (query.get('mode') !== 'class') return;
  var session = function () { return globalThis.classSession || {}; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var room = function () { return query.get('room') || (document.getElementById('input-room-code') || {}).value || ''; };
  var code = function () { return query.get('code') || (session().token && session().room === room() ? '' : room()); };
  function addClassStyle() {
    var style = document.createElement('style');
    style.textContent = `
      #class-place-bar{position:relative;z-index:26;display:flex;gap:4px;width:min(calc(100% - 16px),560px);margin:0 auto 6px;padding:4px;border:1px solid #35516c;border-radius:12px;background:#071526e8;pointer-events:auto}
      #class-place-bar button{flex:1 1 auto;min-height:40px;padding:4px 5px;border:1px solid #42617d;background:#122b46;color:#e7f0fb;border-radius:8px;font-weight:800;font-size:11px;cursor:pointer}
      #class-place-bar button:disabled{opacity:.5;cursor:default}
      #quest-drawer-wrap.class-plan-b{position:relative;left:8px;top:0;max-width:min(312px,calc(100% - 16px))}
      #quest-drawer-wrap.class-plan-b #quest-panel-body{width:100%;min-width:0}
      #quest-drawer-wrap.class-plan-b #tab-quest-main,#quest-drawer-wrap.class-plan-b #tab-quest-side{display:none}
      body.class-game-active #converge-overlay{display:none}
      body.class-game-active:has(#student-hud:not(.hidden)) #toast-container{top:var(--class-toast-top,12rem)}
      @media(max-width:360px){
        .class-hud-top{position:relative;display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;grid-template-areas:"menu sound goals language" "views views clock notes" "signal signal signal signal";align-items:center;gap:5px}
        .class-hud-top>div,.class-hud-top>div>div:first-child,.class-hud-top>div:nth-child(2)>div:nth-child(2),.class-hud-top>div:nth-child(2)>div:nth-child(2)>div:first-child{display:contents}
        .class-hud-top #btn-toggle-drawer{grid-area:menu}
        .class-hud-top #btn-toggle-sound{grid-area:sound}
        .class-hud-top .hud-pill:has(>.cam-mode-btn){grid-area:views;justify-self:start}
        .class-hud-top #hud-timer{grid-area:clock;justify-content:center;min-width:0;padding-inline:4px}
        .class-hud-top #btn-open-objectives{grid-area:goals}
        .class-hud-top #btn-open-notebook{grid-area:notes;padding-inline:4px}
        .class-hud-top [data-toggle-lang]{grid-area:language;justify-self:end}
        .class-hud-top #btn-toggle-signal{grid-area:signal;justify-self:end;min-height:36px;padding-inline:5px;white-space:nowrap}
        .class-hud-top #signal-box,.class-hud-top #chat-box{position:absolute;top:100%;right:8px;z-index:30}
      }
      #class-e03-c{max-width:100%}
    `;
    document.head.appendChild(style);
  }
  var connectionError = '';
  function connectionStatus() {
    var s = session();
    var text = connectionError || (s.localOnly ? 'Học trên máy này. Giáo viên chưa xem được kết quả.' : s.online ? 'Đã kết nối với máy chủ lớp.' : 'Đang kết nối với máy chủ lớp…');
    ['sync-status-student', 'sync-status-teacher', 'sync-status-tv'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.textContent !== text) el.textContent = text;
    });
    var roomCode = document.getElementById('sync-room-code');
    if (roomCode && s.room) roomCode.textContent = s.room;
  }
  function moveTo(place) {
    if (state.classPlace !== place) classRecord('move', state.classCurrentCode || '', '', '', { place: place, from: state.classPlace || 'path' });
    state.classPlace = place;
    session().place = place;
  }
  function exerciseEnded() { return state.converged || state.timerSeconds <= 480; }
  function routesAreOpen() {
    return !exerciseEnded() && !(session().ctrl?.pausedUntil > Date.now()) &&
      (session().localOnly || (state.timerRunning && (session().ctrl?.routesOpen || state.timerSeconds <= 1800)));
  }
  function addBar() {
    if (document.getElementById('class-place-bar')) return;
    var hud = document.getElementById('student-hud');
    var bar = document.createElement('nav');
    bar.id = 'class-place-bar';
    bar.setAttribute('aria-label', 'Các nơi trong lớp');
    bar.innerHTML = '<button type="button" data-cp="path">Đường khám phá</button><button type="button" data-cp="desk">Bàn thầy</button><button type="button" data-cp="arena">Đấu trường</button>';
    bar.querySelector('[data-cp="path"]').onclick = function () { moveTo('path'); closeStationModal(); };
    bar.querySelector('[data-cp="desk"]').onclick = openDesk;
    bar.querySelector('[data-cp="arena"]').onclick = openArena;
    var header = hud.firstElementChild;
    header.classList.add('class-hud-top');
    header.after(bar);
    bar.after(document.getElementById('quest-drawer-wrap'));
    var placeToast = function () {
      var plan = document.getElementById('quest-drawer-wrap');
      var lower = Math.max(bar.getBoundingClientRect().bottom, plan ? plan.getBoundingClientRect().bottom : 0);
      document.body.style.setProperty('--class-toast-top', Math.ceil(lower + 8) + 'px');
    };
    var sizeObserver = new ResizeObserver(placeToast);
    sizeObserver.observe(header);
    sizeObserver.observe(bar);
    sizeObserver.observe(document.getElementById('quest-drawer-wrap'));
    placeToast();
  }
  function renderClassPlan() {
    var wrap = document.getElementById('quest-drawer-wrap'), list = document.getElementById('quest-list-container');
    if (!wrap || !list) return;
    wrap.classList.add('class-plan-b');
    var next = [2, 3, 4, 5].find(function (id) { return !state.completedStations[id]; });
    list.innerHTML = '<div class="font-bold text-amber-300">Lộ trình B</div>' + (next ? '<button type="button" class="w-full p-2 rounded-lg text-left border border-sky-400/50 bg-sky-500/10 text-sky-100">Đến Trạm ' + next + '</button><div>Ghi bước giải vào vở.</div>' : '<div>Đã hoàn thành Đường khám phá.</div>');
    if (next) list.querySelector('button').onclick = function () { moveTo('path'); startAutoPathToStation(next); };
  }
  function studentEnter(s) {
    if (!s || state.mode !== 'student') return;
    state.classPlanMode = 'B';
    state.route = 'explore';
    state.roomCode = s.room || state.roomCode;
    state.sid = s.sid;
    state.syncRole = 'student';
    state.completedStations[1] = true;
    state.timerRunning = s.localOnly || !!s.ctrl?.run;
    if (state.timerRunning) state.timerStartAt ||= Date.now() - Math.max(0, 2400 - state.timerSeconds) * 1000;
    state.unlockedStations[2] = true;
    state.classPlace = s.place = 'path';
    state.classArenaGate = s.events.some(function (event) { return event.sid === s.sid && event.pid === s.pid && event.gate === true; });
    addBar();
    renderClassPlan();
    paintPlanUI();
    paintTimers();
    connectionStatus();
  }
  function studentUpdate(s) {
    connectionStatus();
    if (!s?.ctrl || state.mode === 'login') return;
    var ctrl = s.ctrl;
    if (typeof ctrl.run === 'boolean') {
      state.timerRunning = ctrl.run;
      if (ctrl.run && ctrl.timerStartAt) {
        state.timerStartAt = Number(ctrl.timerStartAt);
        var seconds = Math.max(0, Math.min(2400, 2400 - Math.floor((Date.now() - state.timerStartAt) / 1000)));
        if (Math.abs(state.timerSeconds - seconds) > 1) state.timerSeconds = seconds;
      }
      paintTimers();
    }
    if (typeof ctrl.converged === 'boolean' && state.converged !== ctrl.converged) applyConverged(ctrl.converged);
    if (Number.isInteger(ctrl.deckIdx) && (ctrl.deckIdx !== state.tvDeckIdx || ctrl.deckStep !== state.tvDeckStep)) {
      state.tvDeckIdx = ctrl.deckIdx;
      state.tvDeckStep = ctrl.deckStep;
      state.tvSlide = 'deck';
      state.tvBoardOpen = true;
      if (state.mode === 'tv') renderTVMode();
      updateAcademyBoardTex();
    }
    if (state.mode !== 'student') return;
    if (ctrl.call?.pids?.includes(s.pid) && state.classLastCall !== ctrl.call.id) {
      state.classLastCall = ctrl.call.id;
      showToast('Thầy mời em đến Bàn thầy để xem lại dạng ' + ctrl.call.code + '.', 'info');
    }
    if (s.board) renderBoard(s.board);
  }
  var skillTemplate = { 'C-FWD': 'FWD', 'C-REV': 'REV', 'DK-A': 'COND_BASE', 'DK-ONE': 'COND_ONE', 'DK-B': 'COND_ARG', 'DK-ALL': 'COND_BASE', COND: 'COND_BASE', PROP: 'PROP_ONE' };
  function renderBoard(b) {
    var el = document.getElementById('class-help-board'); if (!el) return;
    var req = Array.isArray(b && b.requests) ? b.requests : [], me = session().pid || '';
    var offers = req.filter(function (x) { return x.state === 'invited' && x.pid !== me; });
    var helping = req.filter(function (x) { return x.state === 'talking' && x.helperPid === me; });
    var own = req.filter(function (x) { return x.pid === me; });
    var offerHtml = offers.map(function (x) { return '<div class="lz-tip">Có yêu cầu dạng ' + esc(x.code) + ' <button type="button" data-class-help-accept="' + esc(x.id) + '" class="lz-sec">Nhận giúp</button></div>'; }).join('');
    var decline = function (x) { return ' <button type="button" data-class-help-decline="' + esc(x.id) + '" class="lz-sec">Dừng hỗ trợ</button>'; };
    var guideHtml = helping.map(function (x) {
      return '<section class="lz-card" data-class-help-guide="' + esc(x.id) + '"><b>Đang giúp ' + esc(x.alias || 'bạn cùng lớp') + '</b><ul class="lz-lines list-disc pl-5"><li>Em đã đổi dạng nào?</li><li>Điều kiện nào cần kiểm tra?</li><li>Bước tiếp theo là gì?</li></ul>' + decline(x) + '</section>';
    }).join('');
    var ownHtml = own.map(function (x) {
      var label = x.helperPid ? 'Bạn đang giúp em: ' + esc(x.helperAlias) : 'Đang chờ bạn nhận giúp dạng ' + esc(x.code) + '.';
      var check = x.state === 'talking' ? ' <button type="button" data-class-help-check="' + esc(x.id) + '" class="lz-pri">Tự làm câu mới</button>' : '';
      return '<div class="lz-tip">' + label + check + decline(x) + '</div>';
    }).join('');
    var html = offerHtml + guideHtml + ownHtml || '<div class="lz-tip">Chưa có yêu cầu hỗ trợ đang mở.</div>';
    if (el.classBoardHtml === html) return;
    el.classBoardHtml = html;
    el.innerHTML = html;
    el.querySelectorAll('[data-class-help-accept], [data-class-help-decline]').forEach(function (button) {
      button.onclick = async function () {
        var id = button.dataset.classHelpAccept || button.dataset.classHelpDecline;
        var action = button.dataset.classHelpAccept ? 'accept' : 'decline';
        var result = await classHelp({ action: action, id: id });
        if (result?.help) classRecord('help', result.help.code, '', '', { place: 'desk', action: action });
      };
    });
    el.querySelectorAll('[data-class-help-check]').forEach(function (button) {
      button.onclick = function () { openHelpCheck(own.find(function (x) { return x.id === button.dataset.classHelpCheck; })); };
    });
  }
  function openExitTicket() {
    var body = document.getElementById('modal-body'), title = document.getElementById('modal-station-title'); if (!body || !title) return;
    title.textContent = 'Vé rời E03–E05'; document.getElementById('station-modal').classList.remove('hidden');
    var collected = !!(session().ctrl && session().ctrl.collected) || !!(session().board && session().board.ctrl && session().board.ctrl.collected);
    body.innerHTML = '<div class="lz-card"><div class="lz-q">E03 · Làm một mình</div><div class="lz-lines"><div>Nhập đáp án A và B. Chụp câu C nếu có máy.</div></div><div class="lz-row"><label>A <input id="class-e03-a" inputmode="text"></label><label>B <input id="class-e03-b" inputmode="text"></label></div><label class="lz-lines">Ảnh câu C <input id="class-e03-c" type="file" accept="image/*"></label><div class="lz-btns"><button class="lz-pri" id="class-e03-submit">Nộp E03</button></div><div id="class-e03-fb" class="lz-fb"></div></div>' + (collected ? '<div class="lz-card"><div class="lz-q">E04 · Đối chiếu</div><div class="lz-lines">Đáp án E04 chỉ mở sau khi thầy thu bài.</div><button class="lz-pri" id="class-e04-open">Mở E04</button><div id="class-e04-body" class="lz-lines" hidden>Đối chiếu bài làm với lời giải trên màn chiếu. Ghi một điều em sửa được.</div></div>' : '<div class="lz-card"><div class="lz-q">E04 · Chưa mở</div><p>Thầy chưa thu E03. Em làm vào vở và chờ hiệu lệnh.</p></div>') + '<div class="class-place-card"><h3>E05 · Tự đánh giá</h3><div class="lz-row"><label>Mức độ <select id="class-e05-level"><option value="vung">Vững</option><option value="can_on">Cần ôn</option><option value="chua_vung">Chưa vững</option></select></label><label>Điều em sửa <input id="class-e05-note"></label></div><button class="lz-pri" id="class-e05-submit">Lưu E05</button></div>';
    document.getElementById('class-e03-submit').onclick = function () { var a = document.getElementById('class-e03-a').value.trim(), b = document.getElementById('class-e03-b').value.trim(), c = document.getElementById('class-e03-c').files[0]; if (!a || !b) { document.getElementById('class-e03-fb').textContent = 'Em điền A và B trước.'; return; } var save = function (photo) { if (typeof classRecord === 'function') classRecord('e03', 'E03', 'E03', 'self', { a: a.slice(0, 80), b: b.slice(0, 80), photo: photo, place: 'check' }); document.getElementById('class-e03-fb').textContent = photo ? 'Đã lưu A, B và ảnh C nén trên máy này.' : 'Đã lưu A, B. Em ghi câu C vào vở.'; }; if (!c || !globalThis.FileReader || !globalThis.Image) { save(!!c); return; } var reader = new FileReader(); reader.onload = function () { var img = new Image(); img.onload = function () { var canvas = document.createElement('canvas'), scale = Math.min(1, 900 / Math.max(img.width, img.height)); canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale)); canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); try { localStorage.setItem('mv1614-e03-photo', canvas.toDataURL('image/jpeg', .45)); } catch (_) {} save(true); }; img.onerror = function () { save(false); }; img.src = reader.result; }; reader.onerror = function () { save(false); }; reader.readAsDataURL(c); };
    var e04 = document.getElementById('class-e04-open'); if (e04) e04.onclick = function () { document.getElementById('class-e04-body').hidden = false; if (typeof classRecord === 'function') classRecord('shown', 'E04', 'E04', 'teacher', { place: 'check' }); e04.hidden = true; };
    document.getElementById('class-e05-submit').onclick = function () { var level = document.getElementById('class-e05-level').value, note = document.getElementById('class-e05-note').value.trim(); if (typeof classRecord === 'function') classRecord('self', 'E05', 'E05', '', { eval: level, ans: note.slice(0, 120), place: 'check' }); showToast('Đã lưu tự đánh giá E05.', 'success'); };
  }
  function openDesk() {
    moveTo('desk');
    var body = document.getElementById('modal-body'), title = document.getElementById('modal-station-title'); if (!body || !title) return;
    title.textContent = 'Bàn thầy';
    var actions = exerciseEnded() ? '<button class="lz-pri" id="class-open-exit">Vé rời E03–E05</button>' : '<button class="lz-pri" id="class-help-teacher">Gặp thầy</button><button class="lz-sec" id="class-help-peer">Nhờ bạn</button>';
    body.innerHTML = '<div class="lz-card"><div class="lz-btns">' + actions + '</div><div id="class-help-board" aria-live="polite" class="lz-lines"></div></div>';
    document.getElementById('station-modal').classList.remove('hidden');
    var ticket = document.getElementById('class-open-exit');
    if (ticket) { ticket.onclick = openExitTicket; return; }
    renderBoard(session().board);
    void classBoard();
    document.getElementById('class-help-teacher').onclick = function () {
      classRecord('ask', state.classCurrentCode || 'GENERAL', '', 'miss');
      showToast(session().localOnly ? 'Em giơ tay để báo thầy.' : 'Đã ghi yêu cầu gặp thầy.', 'info');
    };
    document.getElementById('class-help-peer').onclick = async function () {
      var code = state.classCurrentCode;
      if (session().localOnly || !code) { showToast('Em cần nối lớp và làm thử một câu trước khi nhờ bạn.', 'info'); return; }
      var result = await classHelp({ action: 'request', code: code });
      if (result?.help) classRecord('help', code, '', '', { action: 'request' });
      else showToast('Chưa gửi được yêu cầu. Em có thể gặp thầy.', 'warn');
    };
  }
  function arenaItem(id, seed) {
    var x = ClassArena.make(id, seed);
    if (x.opts) return { id: x.id, code: id === 'COND_BASE' ? 'COND' : x.code, arenaCode: x.code, q: x.q, type: 'mc', opts: x.opts.map(function (o) { return { t: o.t, ok: o.v === x.answer }; }), why: x.why, hints: x.hints };
    return { id: x.id, code: id === 'COND_BASE' ? 'COND' : x.code, arenaCode: x.code, q: x.q, type: 'num', fields: (x.fields || [{ l: 'Đáp án', v: x.answer }]).map(function (f) { return { l: f.l, v: f.v }; }), why: x.why, hints: x.hints };
  }
  function recordAnswer(item, level, correct, answer) {
    if (state.mode !== 'student' || !item.code) return;
    var event = classRecord('answer', item.code, item.id, level, { correct: correct, ans: answer, ...(item.helperPid ? { by: item.helperPid } : {}) });
    if (!correct) state.classCurrentCode = item.code;
    var flow = state.classFlow || ClassFlow.newFlow({ sid: session().sid, pid: session().pid });
    var result = ClassFlow.onAnswer(flow, event);
    state.classFlow = result.flow;
    result.actions.forEach(function (a) {
      if (a.type === 'invite') showToast('Em có thể nhờ bạn hoặc gặp thầy ở Bàn thầy.', 'info');
      if (a.type === 'alertTeacher') showToast('Thầy đã được báo để xem dạng này.', 'warn');
    });
  }
  function openHelpCheck(help) {
    if (!help || exerciseEnded()) return;
    var template = skillTemplate[help.code] || help.code;
    if (!ClassArena.TEMPLATES.some(function (x) { return x.id === template; })) { showToast('Em gặp thầy để chọn câu kiểm tra lại.', 'info'); return; }
    moveTo('arena');
    var item = arenaItem(template, Date.now());
    item.code = help.code;
    item.helperPid = help.helperPid;
    item.hints = [];
    state.classArenaItems = [item];
    state.classArenaKey = 'CLASS_HELP_' + help.id;
    lz().pos[state.classArenaKey] = 0;
    document.getElementById('modal-station-title').textContent = 'Tự làm câu mới';
    runChapter(document.getElementById('modal-body'), state.classArenaKey, [item], openDesk);
  }
  function openArena() {
    if (!routesAreOpen()) return;
    moveTo('arena');
    var body = document.getElementById('modal-body'), title = document.getElementById('modal-station-title'); if (!body || !title) return;
    title.textContent = 'Đấu trường'; document.getElementById('station-modal').classList.remove('hidden');
    var gate = !state.classArenaGate;
    var key = gate ? 'CLASS_GATE' : 'CLASS_ARENA';
    var seed = Date.now();
    var items = (gate ? ['FWD', 'POS', 'COND_BASE'] : ['FWD', 'REV', 'POS']).map(function (id, i) { return arenaItem(id, seed + i); });
    state.classArenaItems = items;
    state.classArenaKey = key;
    lz().pos[key] = 0;
    runChapter(body, key, items, function () {
      if (!gate) { closeStationModal(); return; }
      var missing = items.find(function (item) {
        var history = lz().hist[item.id];
        return !history?.ok || history.hints || history.shown;
      });
      if (missing) {
        state.classCurrentCode = missing.code;
        showToast('Em cần tự làm đúng cả ba câu cửa. Hãy xem lại dạng ' + missing.code + '.', 'warn');
        openDesk();
        return;
      }
      state.classArenaGate = true;
      classRecord('self', 'ARENA', '', 'ind', { gate: true, place: 'arena' });
      showToast('Đã qua cửa Đấu trường.', 'success');
      closeStationModal();
    }, '<div class="lz-name">Đấu trường · tự làm câu hỏi</div>');
  }
  function addMarkers() {
    if (!world || !world.threeActive || !world.scene || typeof THREE === 'undefined' || world.classPlaceMeshes) return;
    world.classPlaceMeshes = {}; var defs = { desk: { x: -11, z: 25, label: '🧑‍🏫 Bàn thầy', color: 0xf59e0b }, arena: { x: 11, z: 25, label: '🏟️ Đấu trường', color: 0x38bdf8 } };
    var labels = document.getElementById('class-place-labels'); if (!labels) { labels = document.createElement('div'); labels.id = 'class-place-labels'; labels.style.cssText = 'position:fixed;inset:0;z-index:22;pointer-events:none'; document.body.appendChild(labels); }
    Object.keys(defs).forEach(function (key) { var d = defs[key], g = new THREE.Group(); g.position.set(d.x, .1, d.z); var mat = new THREE.MeshStandardMaterial({ color: d.color, emissive: d.color, emissiveIntensity: .45 }); g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.6, .24, 20), mat)); var ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, .08, 8, 24), mat); ring.rotation.x = Math.PI / 2; ring.position.y = .2; g.add(ring); world.scene.add(g); world.classPlaceMeshes[key] = g; var el = document.createElement('button'); el.id = 'class-place-label-' + key; el.textContent = d.label; el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);pointer-events:auto;padding:5px 9px;border:1px solid #fbbf24;border-radius:999px;background:#0f172ee8;color:#fef3c7;font-weight:900;font-size:12px;white-space:nowrap;cursor:pointer'; el.onclick = function () { if (key === 'desk') openDesk(); else openArena(); }; labels.appendChild(el); });
  }
  function positionMarkers() {
    if (!world.classPlaceMeshes || typeof projectToScreen !== 'function') return;
    Object.keys(world.classPlaceMeshes).forEach(function (key) { var g = world.classPlaceMeshes[key], el = document.getElementById('class-place-label-' + key); if (!el) return; var p = projectToScreen(g.position.x, 2.4, g.position.z); el.style.display = p.behind ? 'none' : ''; el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; });
  }
  async function join(mode, alias) {
    if (state.mode !== mode) return;
    try {
      await classJoin(mode === 'tv' ? 'screen' : mode, alias, room(), code());
      connectionError = '';
    } catch {
      connectionError = 'Chưa kết nối được. Em kiểm tra lại mã vào lớp.';
    }
    connectionStatus();
  }
  globalThis.classStudentEnter = studentEnter;
  globalThis.classStudentUpdate = studentUpdate;
  globalThis.classConnectionStatus = connectionStatus;
  globalThis.classRenderPlan = renderClassPlan;
  globalThis.classRoutesOpen = routesAreOpen;
  globalThis.classRecordAnswer = recordAnswer;
  globalThis.classTeacherStart = function () {
    if (session().ctrl.run) return;
    return classSetCtrl({ run: true, timerStartAt: Date.now(), sid: session().sid });
  };
  globalThis.classTeacherConverge = function () {
    return classSetCtrl({ converged: true, deckIdx: E01_IDX, deckStep: 0 });
  };
  globalThis.classTeacherStop = function () {
    return classSetCtrl({ pausedUntil: Date.now() + 180000 });
  };
  globalThis.addEventListener('load', function () {
    var s = document.getElementById('btn-enter-student'), t = document.getElementById('btn-enter-teacher'), v = document.getElementById('btn-enter-tv');
    var name = document.getElementById('input-student-name');
    var roomInput = document.getElementById('input-room-code');
    document.body.classList.add('class-game-active');
    addClassStyle();
    s.addEventListener('click', function () { void join('student', name.value.trim().replace(/\s+/g, ' ')); });
    t.addEventListener('click', function () { void join('teacher', 'GV'); });
    v.addEventListener('click', function () { void join('tv', 'Màn chiếu'); });
    var saved = session();
    if (saved.alias && ['student', 'teacher', 'screen'].includes(saved.role)) {
      name.value = saved.alias;
      roomInput.value = saved.room;
      ({ student: s, teacher: t, screen: v })[saved.role].click();
    }
    globalThis.setInterval(function () {
      if (state.mode !== 'student' || !session().sid) return;
      addMarkers();
      positionMarkers();
      var ended = exerciseEnded();
      var paused = !ended && session().ctrl?.pausedUntil > Date.now();
      document.getElementById('teacher-pause-overlay').classList.toggle('hidden', !paused);
      var arena = document.querySelector('#class-place-bar [data-cp="arena"]');
      if (arena) arena.disabled = !routesAreOpen();
      if (ended && !state.classWorkEnded) {
        state.classWorkEnded = true;
        closeStationModal();
        cancelAutoPath();
        moveTo('path');
        saveProgressLocal();
        showToast('Đã hết giờ luyện tập. Mở Bàn thầy để làm vé rời.', 'info');
      }
    }, 250);
    globalThis.setInterval(function () {
      if (state.mode === 'student' && state.classPlace === 'desk' && document.getElementById('class-help-board') && !document.getElementById('station-modal').classList.contains('hidden')) void classBoard();
    }, 5000);
  });
})();
