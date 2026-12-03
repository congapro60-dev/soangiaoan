
    // ===================== BÀI HỌC 3 LỘ TRÌNH (Phương án B) — sinh từ lesson.mjs =====================
    const LESSON = /*LESSON_JSON*/null;
    const E01_IDX = LESSON.SLIDES.findIndex(s => s.id === 'E01');
    const LAST_SLIDE = LESSON.SLIDES.length - 1;
    const ROUTES = { explore: '🎮 Khám phá', accel: '🚀 Tăng tốc' };
    // log[a|b] và ^[x] -> chữ có chỉ số trên, dưới (lồng nhau được)
    function mathParse(s) {
      s = String(s); let i = 0;
      const until = (stop) => {
        let out = '';
        while (i < s.length && s[i] !== stop) {
          if (s.startsWith('log[', i)) { i += 4; const a = until('|'); i++; const b = until(']'); i++; out += `<span class="ml">log<sub>${a}</sub>${b}</span>`; }
          else if (s.startsWith('^[', i)) { i += 2; const x = until(']'); i++; out += `<sup>${x}</sup>`; }
          else { out += escapeHtml(s[i]); i++; }
        }
        return out;
      };
      return until(null);
    }
    const SUBD = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', a: 'ₐ' };
    const mathPlain = (s) => String(s).replace(/\n/g, ' ').replace(/log\[([^|\[\]]*)\|/g, (m, a) => 'log' + ([...a].every(c => SUBD[c]) ? [...a].map(c => SUBD[c]).join('') : `_${a} `)).replace(/\^\[/g, '^').replace(/\]/g, '');
    // ----- Minh chứng theo từng HS -----
    function lz() { if (!state.lz) state.lz = { sid: state.sid || '', hist: {}, ev: {}, pos: {}, done: {}, draft: {}, goal: 'G0', prac: null, accelTab: 0, ready: false }; return state.lz; }
    function evSet(code, level) { if (!code) return; const r = { self: 0.5, wrong: 1, shown: 1, help: 2, ind: 3 }; const e = lz().ev; if ((r[level] || 0) >= (r[e[code]] || 0)) e[code] = level; }
    function evInd(code) { return lz().ev[code] === 'ind'; }
    function lzGoals() {
      const m = { m: evInd('C-FWD') && evInd('C-REV'), s: ['POS', 'NEG', 'FRAC', 'DK-A', 'DK-ONE', 'DK-B', 'PROP'].every(evInd), c: false };   // Nâng cao cần thầy xem lập luận trong vở
      state.mscAchieved = m; return m;
    }
    function goalTexts() { return LESSON.GOALS[lz().goal] || LESSON.GOALS.G0; }
    function parseNum(t) {
      const s = String(t).trim().replace(/[−–]/g, '-').replace(/\s+/g, '').replace(/,/g, '.');
      const m = s.match(/^([+-]?\d*\.?\d+)(?:\/([+-]?\d*\.?\d+))?$/); if (!m) return NaN;
      const d = m[2] === undefined ? 1 : Number(m[2]); return d === 0 ? NaN : Number(m[1]) / d;
    }
    const sameNum = (a, b) => { const x = parseNum(a), y = parseNum(b); return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < 1e-9; };
    const ITEM_BY_ID = {};
    (function () {
      const add = (x) => { if (!x || ITEM_BY_ID[x.id]) return; ITEM_BY_ID[x.id] = x; if (x.re) add(x.re); };
      Object.values(LESSON.BANK).forEach(v => { v[0].re = v[0].re || v[1]; v.forEach(add); }); LESSON.ADV.forEach(add);
      Object.values(LESSON.CHAPTERS).forEach(c => Array.isArray(c) && c.forEach(add)); LESSON.ACCEL.forEach(c => Array.isArray(c.items) && c.items.forEach(add));
    })();
    function buildPractice() {
      const L = lz(); if (L.prac) return L.prac;
      const need = ['C-FWD', 'C-REV', 'POS', 'NEG', 'FRAC', 'DK-A', 'DK-ONE', 'DK-B', 'PROP'].filter(c => !evInd(c));
      L.prac = [...need.map(c => LESSON.BANK[c][0].id), ...LESSON.ADV.map(x => x.id)];
      return L.prac;
    }
    function chapterItems(items) { return items === 'PRACTICE' ? buildPractice().map(id => ITEM_BY_ID[id]).filter(Boolean) : items; }
    function seededOrder(n, seed) { const a = [...Array(n).keys()]; let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; for (let i = n - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = (h >>> 16) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    function routesOpen() { // phút 7 mới mở nhiệm vụ riêng (khi đang ở trong phòng có GV)
      if (!state.roomCode) return true;
      if (state.converged || (SYNC.lastCtrlAt && state.timerRunning && state.timerSeconds <= 480)) return false;   // hết 25 phút: đóng cả khi mất mạng
      if (!SYNC.lastCtrlAt) return Date.now() - SYNC.joinAt > 14000;   // chưa nghe GV: chờ 14 giây rồi cho học độc lập
      if (!SYNC.connected || !syncTeacherHere()) return true;
      return state.timerRunning && state.timerSeconds <= 1980 && state.timerSeconds > 480 && !state.converged;
    }
    const CUE_COLOR = { 'GHI VỞ': '#34d399', 'LÀM VÀO VỞ': '#fbbf24', 'TỰ KIỂM TRA': '#fbbf24', 'ĐỐI CHIẾU': '#38bdf8', 'QUAN SÁT': '#c4b5fd', 'VÍ DỤ MẪU': '#38bdf8' };
    const cueTag = (c) => `<span class="lz-cue" style="background:${CUE_COLOR[c] || '#fbbf24'}">${c}</span>`;
    // ----- Trình chạy nhiệm vụ: mỗi màn hình 1 việc -----
    function runChapter(body, key, items, onFinish, header) {
      const L = lz(); const total = items.length; const idx = Math.min(L.pos[key] || 0, total - 1); const it0 = items[idx];
      const save = () => { lzGoals(); saveProgressLocal(); syncSendProgress(); };
      const next = () => { if (idx >= total - 1) { L.done[key] = true; save(); onFinish(); } else { L.pos[key] = idx + 1; save(); sfxClick(); runChapter(body, key, items, onFinish, header); } };
      const draw = (item, isRe, box) => {
        const cue = item.cue || 'LÀM VÀO VỞ';
        const H = (L.hist = L.hist || {})[item.id] = L.hist[item.id] || { tries: 0, hints: 0, ans: [], ok: false };
        let tries = H.tries, hint = 0, helped = H.hints > 0 || H.shown, solved = false;
        const note = (v, ok) => { H.tries = tries; H.ans.push(String(v).slice(0, 40)); if (H.ans.length > 8) H.ans.shift(); if (ok) H.ok = true; };
        if (item.goal) L.goal = item.goal;
        const order = item.type === 'mc' ? seededOrder(item.opts.length, item.id) : [];
        const gbox = item.goal ? `<div class="lz-goals">${LESSON.GOALS[item.goal].map((x, i) => `<div><b>${['Cơ bản', 'Trọng tâm', 'Nâng cao'][i]}</b> ${escapeHtml(x)}</div>`).join('')}</div>` : '';
        let inner = '';
        if (item.type === 'say' || item.type === 'note') inner = `<div class="lz-lines">${item.body.map(b => `<div>${mathParse(b)}</div>`).join('')}</div>${gbox}`;
        else if (item.type === 'slider') inner = '<div class="lz-slide"><input id="lz-x" type="range" min="3" max="4" step="0.01" value="3.5"><div class="lz-row"><label>x = <input id="lz-xn" inputmode="decimal" value="3,50"></label><span class="lz-big">2<sup id="lz-e">3,50</sup> ≈ <b id="lz-v">11,3137</b></span></div><div class="lz-track"><i style="left:25%"></i><em id="lz-dot"></em></div><div class="lz-tip">Vạch đỏ là 10.</div><div id="lz-sides" class="lz-fb">Chưa thử phía nào.</div></div>';
        else if (item.type === 'mc') inner = `<div class="lz-opts">${order.map(k => `<button type="button" data-o="${k}">${mathParse(item.opts[k].t)}</button>`).join('')}</div>`;
        else if (item.type === 'pick') inner = `<div class="lz-pick">${item.items.map((x, i) => `<div class="lz-prow"><span>${mathParse(x.t)}</span><span class="lz-ch" data-i="${i}">${item.choices.map((c, k) => `<button type="button" data-c="${k}">${c}</button>`).join('')}</span></div>`).join('')}</div>`;
        else if (item.type === 'num') inner = `<div class="lz-row">${item.fields.map((f, i) => `<label>${f.l} <input data-f="${i}" inputmode="text" autocomplete="off"></label>`).join('')}</div><div class="lz-tip">Nhập số, ví dụ: 3; −2; 1/2; 0,5</div>`;
        else if (item.type === 'open') inner = '<div class="lz-tip">Viết vào vở trước. Sau đó bấm để đối chiếu.</div>';
        const canSubmit = ['num', 'pick', 'mc'].includes(item.type);
        box.innerHTML = `<div class="lz-card">
          <div class="lz-top">${cueTag(cue)}${item.opt ? '<span class="lz-opt">Thử thách tùy chọn</span>' : ''}<span class="lz-count">${isRe ? 'Câu mới để kiểm tra lại' : `${idx + 1}/${total}`}</span></div>
          <div class="lz-q">${mathParse(item.q)}</div>${inner}
          <div data-z="hint" class="lz-hint" hidden></div><div data-z="fb" class="lz-fb" aria-live="polite"></div><div data-z="lab"></div>
          <div class="lz-btns">
            ${item.hints && item.hints.length ? '<button type="button" data-z="h" class="lz-sec">💡 Gợi ý</button>' : ''}
            ${item.opt ? '<button type="button" data-z="skip" class="lz-sec">Bỏ qua</button>' : ''}
            ${canSubmit ? '<button type="button" data-z="ok" class="lz-pri">Nộp</button>' : ''}
            ${item.type === 'open' ? '<button type="button" data-z="show" class="lz-pri">Em đã viết vào vở — Đối chiếu</button>' : ''}
            <button type="button" data-z="next" class="lz-pri" ${['say', 'note'].includes(item.type) ? '' : 'hidden'}>${item.last ? item.last : (item.type === 'note' ? 'Đã ghi vào vở — Tiếp →' : 'Tiếp tục →')}</button>
          </div></div>`;
        const z = (k) => box.querySelector(`[data-z="${k}"]`);
        const fb = (t, ok) => { const e = z('fb'); e.className = `lz-fb ${ok ? 'ok' : 'no'}`; e.innerHTML = t; };
        const toRetest = () => { z('next').textContent = 'Làm một câu mới để kiểm tra lại →'; z('next').onclick = () => { sfxClick(); draw(item.re, true, box); }; };
        const finish = () => {
          solved = true;
          const ind = !helped && tries === 1;
          evSet(item.code, ind ? 'ind' : (H.shown ? 'shown' : 'help'));
          if (item.code === 'DK-ALL' && ind) ['DK-A', 'DK-ONE', 'DK-B'].forEach(c => evSet(c, 'ind'));
          save(); sfxSuccess(); fb(`✅ ${mathParse(item.why || '')}`, true);
          ['ok', 'h'].forEach(k => { if (z(k)) z(k).hidden = true; });
          box.querySelectorAll('.lz-opts button,.lz-ch button,.lz-row input').forEach(b => { b.disabled = true; });
          if (item.lab) labSlider(z('lab'));
          z('next').hidden = false;
          if (!ind && item.re && !isRe) toRetest();
        };
        const wrong = (msg) => {
          const end = tries >= 3; if (end) H.shown = true;
          sfxError(); recordWrongAttempt(); evSet(item.code, end ? 'shown' : 'wrong');
          fb(msg + (end ? `<br>Đối chiếu: ${mathParse(item.why || '')}` : ' Xem lại vở hoặc bấm 💡 Gợi ý.'), false);
          if (end) { solved = true; if (z('ok')) z('ok').hidden = true; z('next').hidden = false; if (item.re && !isRe) toRetest(); }
          save();
        };
        z('next').onclick = next; if (z('skip')) z('skip').onclick = next;
        if (z('h')) z('h').onclick = () => { helped = true; H.hints++; hint = Math.min(item.hints.length, hint + 1); z('hint').hidden = false; z('hint').innerHTML = `💡 Gợi ý ${hint}/${item.hints.length}: ${mathParse(item.hints[hint - 1])}`; sfxClick(); };
        if (z('show')) z('show').onclick = () => { H.shown = true; evSet(item.code, 'self'); fb(mathParse(item.why), true); z('show').hidden = true; z('next').hidden = false; save(); };
        if (item.type === 'mc') {
          let sel = null; const bs = [...box.querySelectorAll('[data-o]')];
          bs.forEach(b => { b.onclick = () => { if (solved) return; sel = Number(b.dataset.o); bs.forEach(q => q.classList.toggle('on', q === b)); }; });
          z('ok').onclick = () => { if (solved) return; if (sel === null) { fb('Em chọn một phương án trước.', false); return; } tries++; note(item.opts[sel].t, item.opts[sel].ok); if (item.opts[sel].ok) finish(); else wrong('Chưa đúng.'); };
        }
        if (item.type === 'pick') {
          const ans = item.items.map(() => null);
          box.querySelectorAll('.lz-ch').forEach(r => r.querySelectorAll('button').forEach(b => { b.onclick = () => { if (solved) return; ans[Number(r.dataset.i)] = Number(b.dataset.c); r.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); }; }));
          z('ok').onclick = () => { if (solved) return; if (ans.some(a => a === null)) { fb('Em trả lời đủ các dòng trước.', false); return; } tries++; const k = ans.filter((a, i) => a !== item.items[i].a).length; note(ans.join(','), !k); if (!k) finish(); else wrong(`Còn ${k} dòng chưa đúng.`); };
        }
        if (item.type === 'num') {
          const ins = [...box.querySelectorAll('[data-f]')];
          ins.forEach(e => { e.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') z('ok').click(); }; });
          z('ok').onclick = () => {
            if (solved) return;
            if (ins.some(e => !e.value.trim())) { fb('Em điền đủ các ô trước.', false); return; }
            if (ins.some(e => !Number.isFinite(parseNum(e.value)))) { fb('Ô này cần một số. Ví dụ: 3; −2; 1/2; 0,5.', false); return; }
            tries++; const k = ins.filter((e, i) => !sameNum(e.value, item.fields[i].v)).length; note(ins.map(e => e.value).join(';'), !k);
            if (!k) finish(); else wrong(item.fields.length > 1 ? `Còn ${k} ô chưa đúng.` : 'Chưa đúng.');
          };
        }
        if (item.type === 'slider') {
          let lo = false, hi = false; const $ = (s) => box.querySelector(s); const R = $('#lz-x'), N = $('#lz-xn');
          const set = (x, fromN) => { x = Math.max(3, Math.min(4, x)); const v = Math.pow(2, x); R.value = x; const t = x.toFixed(2).replace('.', ','); if (!fromN) N.value = t; $('#lz-e').textContent = t; $('#lz-v').textContent = v.toFixed(4).replace('.', ','); $('#lz-dot').style.left = `${(v - 8) / 8 * 100}%`; };
          const tried = () => { const v = Math.pow(2, Number(R.value)), near = Math.abs(v - 10) <= 0.15; if (near && v < 10) lo = true; if (near && v > 10) hi = true; $('#lz-sides').innerHTML = `${lo ? '✅' : '▫️'} nhỏ hơn 10, lệch ≤ 0,15 &nbsp; ${hi ? '✅' : '▫️'} lớn hơn 10, lệch ≤ 0,15`; if (lo && hi && !solved) { solved = true; fb(mathParse(item.why), true); z('next').hidden = false; } };
          R.oninput = () => set(Number(R.value)); R.onchange = tried;
          N.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') N.blur(); };
          N.onchange = () => { const x = parseNum(N.value); if (Number.isFinite(x)) { set(x); tried(); } };
          set(3.5);
        }
      };
      const strip = `<div class="lz-strip">${goalTexts().map((x, i) => `<span><b>${['Cơ bản', 'Trọng tâm', 'Nâng cao'][i]}</b> ${escapeHtml(x.replace('Em có thể ', ''))}</span>`).join('')}</div>`;
      body.innerHTML = `${header || ''}${strip}<div class="lz-prog"><i style="width:${Math.round(idx / total * 100)}%"></i></div><div class="lz-box"></div>`;
      draw(it0, false, body.querySelector('.lz-box'));
      const sc = body.closest('#accel-panel') || body; sc.scrollTop = 0;
    }
    function labSlider(el) {
      el.innerHTML = '<div class="lz-slide"><div class="lz-tip">Quan sát thêm: kéo x từ −10 đến 4.</div><input type="range" min="-10" max="4" step="0.5" value="0"><div class="lz-big">2<sup>0</sup> = 1</div></div>';
      const r = el.querySelector('input'); r.oninput = () => { const x = Number(r.value), v = Math.pow(2, x); el.querySelector('.lz-big').innerHTML = `2<sup>${String(x).replace('-', '−').replace('.', ',')}</sup> ${Number.isInteger(x) && x >= 0 ? '=' : '≈'} ${(v < 0.1 ? v.toPrecision(3) : String(Math.round(v * 1e4) / 1e4)).replace('.', ',')} &gt; 0`; };
    }
    function waitCard(body) { body.innerHTML = `<div class="lz-card"><div class="lz-q">${state.timerSeconds <= 480 ? 'Hết giờ nhiệm vụ riêng.' : 'Nhiệm vụ mở lúc phút 7.'}</div><div class="lz-lines"><div>Em nhìn lên bảng và học chung với cả lớp.</div></div></div>`; }
    function renderPlanB(stationId, body) {
      if (!routesOpen()) { waitCard(body); return; }
      const names = { 2: 'Phòng Thí nghiệm Số mũ', 3: 'Ba cánh cửa điều kiện và bốn quy luật', 4: 'Luyện tập theo lỗi của em', 5: 'Hồ sơ nghiên cứu' };
      runChapter(body, 'S' + stationId, chapterItems(LESSON.CHAPTERS[stationId]), () => {
        if (stationId === 5) { lz().ready = true; showToast('📘 Em đã sẵn sàng. Chờ hiệu lệnh hội tụ ở phút 32.', 'success'); }
        if (!state.completedStations[stationId]) markStationComplete(stationId); else syncSendProgress();
        closeStationModal();
        if (stationId < 5) startAutoPathToStation(stationId + 1);
      }, `<div class="lz-name">${names[stationId]}</div>`);
    }
    // ----- Trang Tăng tốc (không vào bản đồ 3D) -----
    function renderAccel() {
      const body = document.getElementById('accel-body'); const L = lz(); const tabs = document.getElementById('accel-tabs');
      tabs.innerHTML = LESSON.ACCEL.map((c, i) => `<button type="button" data-at="${i}" class="${i === L.accelTab ? 'on' : ''}" ${i > 0 && !L.done['A' + (i - 1)] ? 'disabled' : ''}>${L.done['A' + i] ? '✓ ' : ''}${c.name}<small>${c.t}'</small></button>`).join('');
      tabs.querySelectorAll('[data-at]').forEach(b => { b.onclick = () => { L.accelTab = Number(b.dataset.at); renderAccel(); }; });
      if (!routesOpen()) { waitCard(body); return; }
      runChapter(body, 'A' + L.accelTab, chapterItems(LESSON.ACCEL[L.accelTab].items), () => {
        if (L.accelTab < LESSON.ACCEL.length - 1) { L.accelTab++; saveProgressLocal(); renderAccel(); return; }
        L.ready = true; saveProgressLocal(); syncSendProgress();
        body.innerHTML = '<div class="lz-card"><div class="lz-q">Em đã đi hết lộ trình.</div><div class="lz-lines"><div>Xem lại vở, chờ hiệu lệnh hội tụ ở phút 32.</div></div></div>';
      });
    }
    setInterval(() => {
      if (state.mode !== 'student') return;
      const open = routesOpen();
      if (state.routeOpenSeen !== open) { state.routeOpenSeen = open; if (state.route === 'accel') renderAccel(); else if (state.activeModalStation > 1 && state.classPlanMode === 'B') openStationModal(state.activeModalStation); else if (open && state.roomCode) showToast('▶ Nhiệm vụ đã mở. Em bắt đầu ở Trạm 2.', 'success'); }
      const ck = document.getElementById('accel-clock'); if (ck) ck.textContent = hudClock();
      const st = document.getElementById('accel-status'); if (st) st.textContent = document.getElementById('sync-status-student').textContent;
      const late = state.classPlanMode === 'B' && !!state.roomCode && !state.converged && !!SYNC.lastCtrlAt && state.timerRunning && state.timerSeconds <= 480;
      if (late !== !!state.late) { state.late = late; if (late) { saveProgressLocal(); syncSendProgress(); closeStationModal(); cancelAutoPath(); } applyConverged(state.converged); }
    }, 1000);
    // ----- Hội tụ: dừng học riêng, đồng hồ vẫn chạy, xem được slide chung -----
    function applyConverged(on) {
      const changed = state.converged !== on; state.converged = on;
      if (state.mode === 'student') document.getElementById('converge-overlay').classList.toggle('hidden', !on && !state.late);
      if (on || state.late) paintConverge();
      if (on && changed) { saveProgressLocal(); closeStationModal(); ['lab-modal', 'tug-modal', 'mathpad-popup', 'student-slide-modal', 'info-modal', 'goal-popup'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hidden'); }); cancelAutoPath(); }
    }
    const POW_N = [1,2,3,4,5,6,7,8,9,10];
    const POW_HTML = `<table class="lz-pow"><tr><th>n</th>${POW_N.map(n => `<td>${n}</td>`).join('')}</tr><tr><th>2<sup>n</sup></th>${POW_N.map(n => `<td>${2 ** n}</td>`).join('')}</tr></table>`;
    const lineHtml = (b) => b === '#POW2' ? POW_HTML : b.split('\n').map(mathParse).join('<br>');
    const visBody = (s) => s.body.slice(0, s.lead + (LESSON.SLIDES[state.tvDeckIdx] === s ? state.tvDeckStep : 0));
    function slideHtml(s) { return `${cueTag(s.cue)}<div class="lz-q">${mathParse(s.title)}</div><div class="lz-lines">${visBody(s).map(b => `<div>${lineHtml(b)}</div>`).join('')}</div>`; }
    function paintConverge() {
      if (!state.converged) { document.getElementById('converge-slide').innerHTML = '<div class="lz-q">Hết giờ nhiệm vụ riêng. Bài của em đã được lưu. Em chờ thầy bắt đầu phần chung.</div>'; return; }
      const s = LESSON.SLIDES[state.tvDeckIdx];
      document.getElementById('converge-slide').innerHTML = s && s.id[0] === 'E' ? slideHtml(s) : '<div class="lz-q">Nhìn lên bảng.</div>';
    }
    // ----- Slide được phép xem trên máy HS: không lộ bài của nhóm Chắc gốc -----
    function slideSummary() {
      const s = LESSON.SLIDES[Math.min(LAST_SLIDE, state.tvDeckIdx || 0)];
      if (state.mode === 'student' && (s.aud !== 'all' || (s.id[0] === 'E' && !state.converged && state.classPlanMode === 'B') || (state.tvSlide || 'deck') !== 'deck')) return { tag: 'ĐANG HỌC THEO LỘ TRÌNH', main: '2ˣ = 10  ⇒  x = ?', sub: 'Làm thế nào để tìm số mũ khi biết cơ số và kết quả?', note: 'Làm vào vở • Phút 32 cả lớp quay lại' };
      const q = visBody(s).map(b => b === '#POW2' ? 'Bảng lũy thừa của 2' : mathPlain(b));
      return { tag: `${s.id} • ${s.cue}`, main: q[0] || s.title, sub: q.slice(1, 3).join('   •   ') || s.title, note: q.slice(3).join('   •   ') || s.title, html: slideHtml(s) };
    }
    // ----- Trình bày dòng trên màn chiếu + sửa chữ trực tiếp (lưu trên máy chiếu này) -----
    const EDIT_KEY = 'mv1614_deck_edits_v1';
    let deckEdits = {}, deckEditing = false;
    try { deckEdits = JSON.parse(localStorage.getItem(EDIT_KEY) || '{}') || {}; } catch (e) {}
    function cleanHtml(h) {
      const d = new DOMParser().parseFromString('<div>' + h + '</div>', 'text/html').body.firstChild;
      const go = (n) => [...n.childNodes].map(c => {
        if (c.nodeType === 3) return escapeHtml(c.nodeValue);
        if (c.nodeType !== 1) return '';
        const t = c.tagName.toLowerCase(), x = go(c);
        if (t === 'br') return '<br>';
        if (['sub', 'sup', 'b', 'i', 'u'].includes(t)) return '<' + t + '>' + x + '</' + t + '>';
        if (t === 'strong') return '<b>' + x + '</b>'; if (t === 'em') return '<i>' + x + '</i>';
        if (t === 'span' && c.classList.contains('ml')) return '<span class="ml">' + x + '</span>';
        return t === 'div' || t === 'p' ? '<br>' + x : x;
      }).join('');
      return go(d);
    }
    function lineParts(b) { if (/^Điều kiện: as/.test(b)) return ['', b];
      const m = b.match(/^(D\d:|[a-d]\)|\d\)|[ABC]\.(?! x)|Cơ bản:|Trọng tâm:|Nâng cao:|Khám phá:|Tăng tốc:|Chắc gốc:|Đổi dạng:|Số mũ dương:|Số mũ âm:|Số mũ phân số:|Điều kiện:|Thử thách:|Chính xác:|Gần đúng:)\s*/);
      return m ? [m[1], b.slice(m[0].length)] : ['', b];
    }
    const brMath = (b) => b.split('\n').map(mathParse).join('<br>');
    function deckHtml(s) {
      const ed = deckEdits[s.id] && deckEdits[s.id].lines && deckEdits[s.id].lines.length === s.body.length ? deckEdits[s.id] : null;
      const shown = deckEditing ? s.body.length : visBody(s).length, ce = deckEditing ? ' contenteditable="true" spellcheck="false"' : '';
      const labW = Math.max(0, ...s.body.map(b => lineParts(b)[0].length));
      const rows = s.body.map((b, i) => {
        const hide = i < shown ? '' : ' style="visibility:hidden" aria-hidden="true"';
        if (b === '#POW2') return `<div class="dk-line">${i < shown ? POW_HTML : ''}</div>`;
        if (ed) { const [l] = lineParts(b); return `<div class="dk-line"${hide}>${l ? `<b class="dk-lab" style="min-width:${(labW * 0.56).toFixed(1)}em">${l}</b>` : ''}<span class="dk-t" data-li="${i}"${ce}>${cleanHtml(ed.lines[i])}</span></div>`; }
        if (/^A. x/.test(b) && !deckEditing) return `<div class="dk-line"${hide}><span class="dk-opts">${b.split(/\u2003+/).map(o => `<span><b>${o.slice(0, 2)}</b> ${mathParse(o.slice(2))}</span>`).join('')}</span></div>`;
        const [l, t] = lineParts(b);
        return `<div class="dk-line"${hide}>${l ? `<b class="dk-lab" style="min-width:${(labW * 0.56).toFixed(1)}em">${l}</b>` : ''}<span class="dk-t" data-li="${i}"${ce}>${brMath(t)}</span></div>`;
      }).join('');
      const long = s.body.some(b => mathPlain(b).length > 46), gap = ed && ed.gap ? ed.gap : 0.34;
      return `<div class="dk-head"><span class="dk-cue" style="background:${CUE_COLOR[s.cue]}">${s.cue}</span><span class="dk-title"${ce}>${ed ? cleanHtml(ed.title) : mathParse(s.title)}</span></div><div class="dk-body ${long ? 'dk-long' : ''}" style="border-color:${CUE_COLOR[s.cue]};--gap:${gap}em">${rows}</div>`;
    }
    function deckRead(s) {
      const f = document.getElementById('tv-deck-fit'); if (!f) return null;
      const old = deckEdits[s.id] || {};
      return { title: cleanHtml(f.querySelector('.dk-title').innerHTML), lines: s.body.map((b, i) => { const x = f.querySelector(`[data-li="${i}"]`); return x ? cleanHtml(x.innerHTML) : ''; }), gap: old.gap || 0.34 };
    }
    function deckSaveEdits() { try { localStorage.setItem(EDIT_KEY, JSON.stringify(deckEdits)); } catch (e) { showToast('Máy không lưu được chữ đã sửa. Giữ nguyên trang này, đừng tải lại.', 'warn'); } }
    function wireDeckEdit(s) {
      const $ = (id) => document.getElementById(id);
      if (!$('btn-deck-edit')) return;
      $('btn-deck-edit').onclick = () => { deckEditing = !deckEditing; renderTVMode(); };
      ['gap-', 'gap+'].forEach(k => { const b = $('btn-deck-' + k); if (b) b.onclick = () => { const d = deckRead(s); d.gap = Math.max(0.1, Math.min(1.6, d.gap + (k === 'gap+' ? 0.15 : -0.15))); deckEdits[s.id] = d; deckSaveEdits(); renderTVMode(); }; });
      const r = $('btn-deck-restore'); if (r) r.onclick = () => { if (!confirm('Bỏ phần đã sửa của slide này?')) return; delete deckEdits[s.id]; deckSaveEdits(); renderTVMode(); };
      if (!deckEditing) return;
      $('tv-deck-fit').querySelectorAll('[contenteditable]').forEach(el => {
        el.addEventListener('input', () => { deckEdits[s.id] = deckRead(s); deckSaveEdits(); fitDeck(); });
        el.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); document.execCommand('insertLineBreak'); } if (ev.key === 'Escape') { deckEditing = false; renderTVMode(); } });
        el.addEventListener('paste', (ev) => { ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain')); });
      });
    }
    // Phiên học mới (GV bấm Bắt đầu 40:00): xóa bài của phiên cũ trên máy HS
    function applySid(sid) {
      if (typeof sid !== 'string' || !sid || sid === state.sid) return;
      const old = state.sid || (state.lz && state.lz.sid) || ''; state.sid = sid;
      if (state.mode !== 'student' && state.syncRole !== 'student') { state.peers = {}; return; }
      if (old && old !== sid) {
        state.lz = null; state.late = false; state.completedStations = { 1: state.classPlanMode === 'B' }; state.mscAchieved = { m: false, s: false, c: false };
        closeStationModal(); if (state.route === 'accel' && state.mode === 'student') renderAccel(); showToast('▶ Thầy đã bắt đầu tiết mới.', 'info');
      }
      lz().sid = sid; saveProgressLocal(); updateHUD();
    }
    function convergeNow() {
      if (state.converged) return;
      const el = 2400 - state.timerSeconds;
      if (el < 31 * 60 && !confirm(`Mới phút ${Math.floor(el / 60)}. Hội tụ sẽ dừng game và Tăng tốc, không quay lại được. Tiếp tục?`)) return;
      state.converged = true; state.autoPausedCp2 = true; state.tvSlide = 'deck'; state.tvBoardOpen = true; state.tvDeckIdx = E01_IDX; state.tvDeckStep = 0;
      state.teacherPaused = false; document.getElementById('teacher-pause-overlay').classList.add('hidden');
      updateTvDockHighlight('deck'); updateAcademyBoardTex(); sfxBadge(); paintPlanUI(); renderTeacherRoom(); if (state.mode === 'tv') renderTVMode(); syncPublishCtrl();
      showToast('🏁 Đã hội tụ. Đồng hồ vẫn chạy tới phút 40.', 'success');
    }
    // Đồng hồ trên máy HS (Phương án B, trong phòng): chỉ đếm 25 phút học riêng, rồi 8 phút phần chung
    function hudClock() {
      if (state.mode !== 'student' || state.classPlanMode !== 'B' || !state.roomCode) return formatTime(state.timerSeconds);
      return formatTime(state.timerSeconds > 480 ? Math.min(1500, state.timerSeconds - 480) : state.timerSeconds);
    }
    function openRoutesNow() {
      if (state.converged) { showToast('Cả lớp đã hội tụ.', 'warn'); return; }
      if (state.timerRunning && state.timerSeconds < 1980) { if (!confirm(`HS còn ${formatTime(Math.max(0, state.timerSeconds - 480))}. Cho HS học lại ĐỦ 25 phút tính từ bây giờ? Bài đã làm vẫn giữ. Tiết sẽ kết thúc muộn hơn.`)) return; }
      state.timerSeconds = 1980; state.teacherPaused = false;
      if (!state.sid) state.sid = `${SYNC.clientId}.${Date.now().toString(36)}`;
      state.timerStartAt = Date.now() - 420000; state.timerRunning = true; paintTimers(); syncPublishCtrl(); showToast('▶ HS bắt đầu 25 phút.', 'success'); renderTeacherRoom(); }
    function evShort(q) { return `${ROUTES[q.route] || ''}${q.ready ? ' • 📘 sẵn sàng' : ''}${q.arg ? ' • 📓 xem vở Nâng cao' : ''}${(q.miss || []).length ? ` • chưa vững: ${q.miss.join(', ')}` : ''}`; }
    function showRoutePanels() {
      const on = state.mode === 'student' && state.route === 'accel';
      document.getElementById('accel-panel').classList.toggle('hidden', !on);
      document.getElementById('overlay-labels').style.display = on ? 'none' : '';
      document.getElementById('converge-overlay').classList.toggle('hidden', !(state.mode === 'student' && (state.converged || state.late)));
      if (on) { document.getElementById('accel-name').textContent = state.playerName; renderAccel(); }
    }
    document.getElementById('btn-enter-accel').addEventListener('click', () => { state.route = 'accel'; document.getElementById('btn-enter-student').click(); if (state.mode !== 'student') state.route = 'explore'; });
    document.getElementById('btn-open-routes').addEventListener('click', openRoutesNow);
    document.querySelectorAll('#accel-panel [data-asig]').forEach(b => b.addEventListener('click', () => { setStudentSignal(b.dataset.asig); document.querySelectorAll('#accel-panel [data-asig]').forEach(q => q.classList.toggle('on', q === b)); }));
    if (new URLSearchParams(location.search).get('route') === 'tangtoc') document.getElementById('btn-enter-student').classList.add('hidden');
