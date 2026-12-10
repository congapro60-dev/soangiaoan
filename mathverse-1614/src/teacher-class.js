(function installClassTeacherView() {
  if (new URLSearchParams(location.search).get('mode') !== 'class') return;

  const getSession = () => globalThis.classSession;
  const getEvents = (session) => Array.isArray(session?.events) ? session.events : [];
  const text = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const button = (label, action, tone = '', disabled = false) => `<button type="button" class="class-teacher-action ${tone}" data-class-teacher-action="${text(action)}"${disabled ? ' disabled' : ''}>${label}</button>`;
  const placeNames = { path: 'Đường khám phá', desk: 'Bàn thầy', arena: 'Đấu trường', check: 'Vé rời' };
  const style = () => {
    if (document.getElementById('class-teacher-style')) return;
    const node = document.createElement('style');
    node.id = 'class-teacher-style';
    node.textContent = `
      #class-teacher-panel{margin:0 0 12px;padding:12px;border:1px solid #35516c;border-radius:16px;background:#071526;color:#e7f0fb}
      #class-teacher-panel h3{margin:0 0 8px;font-size:15px;color:#fbbf24}
      #class-teacher-panel h3:first-child{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .class-teacher-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .class-teacher-card{padding:9px;border:1px solid #233d57;border-radius:12px;background:#0b1e32}
      .class-teacher-card b{color:#fff}.class-teacher-muted{color:#9db1c6;font-size:12px}
      .class-teacher-progress{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0;color:#f1f5f9;font-size:14px}
      .class-teacher-progress>div{display:flex;flex-direction:column;justify-content:space-between;padding:6px 8px;border-radius:8px;background:#122b46}
      .class-teacher-progress dd{margin:2px 0 0;color:#fff;font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}
      .class-teacher-queue-names{color:#e7f0fb;font-size:14px;overflow-wrap:anywhere}
      .class-teacher-action{min-height:36px;padding:6px 10px;border:1px solid #42617d;border-radius:9px;background:#122b46;color:#e7f0fb;font-weight:700;cursor:pointer}
      .class-teacher-action:hover{background:#1b3e60}.class-teacher-action.warn{border-color:#f59e0b;color:#fde68a}
      .class-teacher-action:disabled{opacity:.6;cursor:default}
      .class-teacher-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
      body.class-mode-teacher #teacher-mode>.flex-1{display:flex!important;flex-direction:column!important}
      body.class-mode-teacher #teacher-mode>.flex-1>div:first-child{display:none!important}
      body.class-mode-teacher #teacher-mode>.flex-1>div:last-child{width:100%!important;max-width:none!important}
      body.class-mode-teacher #btn-sync-new-room,body.class-mode-teacher #btn-sync-hints,body.class-mode-teacher #teacher-reminder-bar,body.class-mode-teacher .class-legacy-teacher{display:none!important}
      @media(max-width:700px){.class-teacher-grid{grid-template-columns:1fr}}
    `;
    document.head.append(node);
  };
  const csv = (session) => {
    const events = getEvents(session);
    const rows = [['pid','sid','t','kind','code','item','level','place','ans'], ...events.map((e) => [e.pid, e.sid, e.t, e.kind, e.code, e.item, e.level, e.place, e.ans])];
    const body = rows.map((row) => row.map((value) => {
      const field = String(value ?? '');
      return `"${/^[\t\r\n]|^\s*[=+@-]/.test(field) ? "'" : ''}${field.replaceAll('"', '""')}"`;
    }).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }));
    a.download = `lop-hoc-${session?.sid || 'session'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const derive = (session) => {
    const byPid = new Map();
    const student = ({ pid, alias }) => {
      if (!pid) return;
      if (!byPid.has(pid)) byPid.set(pid, { pid, name: pid, events: [] });
      const row = byPid.get(pid);
      if (alias) row.name = alias;
      return row;
    };
    for (const peer of session.board?.helpers || []) student(peer);
    for (const request of session.board?.requests || []) {
      student(request);
      student({ pid: request.helperPid, alias: request.helperAlias });
    }
    for (const event of getEvents(session)) {
      if (event.sid && session.sid && event.sid !== session.sid) continue;
      student(event)?.events.push(event);
    }
    return [...byPid.values()].map(({ events, ...row }) => {
      events.sort((a, b) => Number(a.t || 0) - Number(b.t || 0));
      const evidence = events.filter(({ kind }) => ['answer', 'ask', 'shown', 'self', 'e03'].includes(kind));
      const misses = new Map();
      for (const event of evidence) {
        if (event.kind === 'ask') misses.set(event.code, 2);
        else if (event.kind === 'answer' && (event.level === 'miss' || event.correct === false)) misses.set(event.code, (misses.get(event.code) || 0) + 1);
        else if (event.kind === 'answer' && ['ind', 'retry'].includes(event.level)) misses.delete(event.code);
      }
      return {
        ...row,
        ...ClassEvidence.summary(evidence),
        queue: [...misses].filter(([code, count]) => code && count >= 2).map(([code]) => code),
        place: placeNames[events.findLast(({ place }) => Object.hasOwn(placeNames, place))?.place] || placeNames.path,
      };
    });
  };
  const render = () => {
    if (typeof state === 'undefined' || state.mode !== 'teacher') return;
    const host = document.getElementById('teacher-groups-table');
    if (!host) return;
    style();
    const session = getSession();
    let panel = document.getElementById('class-teacher-panel');
    if (!panel) {
      const legacyPanel = host.parentElement;
      const headingLabel = document.querySelector('#teacher-mode h1')?.previousElementSibling;
      if (headingLabel) headingLabel.textContent = 'Phòng điều hành lớp học';
      panel = document.createElement('section');
      panel.id = 'class-teacher-panel';
      panel.innerHTML = '<h3><span>Lớp học</span></h3><div id="class-teacher-content"></div>';
      const timer = document.getElementById('teacher-timer');
      if (timer) panel.firstElementChild.append(timer);
      legacyPanel.before(panel);
      legacyPanel.classList.add('class-legacy-teacher');
      document.getElementById('teacher-signals-list')?.parentElement?.parentElement?.classList.add('class-legacy-teacher');
    }
    const title = panel.firstElementChild.firstElementChild;
    const sessionLabel = session?.sid ? `Lớp học · phiên ${session.sid}` : 'Lớp học';
    if (title.textContent !== sessionLabel) title.textContent = sessionLabel;

    const rows = session?.role === 'teacher' ? derive(session) : [];
    const grouped = new Map();
    for (const row of rows) for (const code of row.queue) {
      if (!grouped.has(code)) grouped.set(code, []);
      grouped.get(code).push(row.pid);
    }
    const requests = session?.role === 'teacher' ? session.board?.requests || [] : [];
    const pairs = requests.filter(({ helperPid, state }) => helperPid && ['talking', 'check'].includes(state));
    const namesByPid = new Map(rows.map(({ pid, name }) => [pid, name]));
    const queueHtml = grouped.size ? [...grouped].sort((a, b) => b[1].length - a[1].length).map(([code, pids]) => {
      const names = pids.map((pid) => text(namesByPid.get(pid))).join(', ');
      const suggestion = pids.length >= 8 ? 'Có thể dừng cả lớp 3 phút.' : 'Có thể giảng theo nhóm.';
      return `<div class="class-teacher-card" data-class-queue="${text(code)}"><b>${text(code)}</b><div class="class-teacher-muted">${pids.length} em cần xem lại</div><div class="class-teacher-queue-names">${names}</div>${pids.length >= 4 ? `<div class="class-teacher-muted">${suggestion}</div>` : ''}<div class="class-teacher-actions">${button('Gọi nhóm', `call:${code}`, 'warn')}</div></div>`;
    }).join('') : '<div class="class-teacher-muted">Chưa có lỗi cần gom nhóm.</div>';
    const pairHtml = pairs.length ? pairs.map((pair) => `<div class="class-teacher-card" data-class-pair="${text(pair.id)}"><b>${text(pair.code)}</b><div class="class-teacher-muted">${text(pair.alias || pair.pid)} ↔ ${text(pair.helperAlias || pair.helperPid)}</div></div>`).join('') : '<div class="class-teacher-muted">Chưa có cặp đang giúp.</div>';
    const studentHtml = rows.length ? rows.map((row) => {
      const advanced = session.ctrl?.advanced?.[row.pid] === true;
      return `<div class="class-teacher-card" data-class-student="${text(row.pid)}"><b>${text(row.name)}</b><div class="class-teacher-muted">${text(row.place)}</div><dl class="class-teacher-progress"><div><dt>Đã làm xong</dt><dd>${row.done.length}</dd></div><div><dt>Đã kiểm chứng</dt><dd>${row.verified.length}</dd></div><div><dt>Cần hỗ trợ</dt><dd>${row.need.length}</dd></div></dl><div class="class-teacher-actions">${button(advanced ? 'Đã xác nhận Nâng cao' : 'Xác nhận Nâng cao', `advanced:${row.pid}`, '', advanced)}</div></div>`;
    }).join('') : '<div class="class-teacher-muted">Chưa có dữ liệu từ học sinh.</div>';
    const content = document.getElementById('class-teacher-content');
    const routesOpen = session?.ctrl?.routesOpen === true;
    const html = `<div class="class-teacher-actions">${button('▶ Bắt đầu lớp', 'start', 'warn')}${button(routesOpen ? 'Đã mở lộ trình' : 'Mở lộ trình', 'routes', '', routesOpen || state.converged)}${button('🏁 Hội tụ', 'converge', 'warn')}${button('Dừng cả lớp', 'stop', 'warn')}${button('Thu E03 · mở E04', 'collect', 'warn')}${button('Xuất CSV', 'csv')}</div><div class="class-teacher-actions" role="group" aria-label="Điều khiển màn chiếu">${button('◀ Slide trước', 'previous-slide')}${button('Slide tiếp ▶', 'next-slide')}</div><div class="class-teacher-grid"><div><h3>Hàng theo lỗi</h3>${queueHtml}</div><div><h3>Cặp đang giúp</h3>${pairHtml}</div></div><h3 style="margin-top:10px">Tiến độ từng em</h3><div class="class-teacher-grid">${studentHtml}</div>`;
    if (content.classTeacherHtml === html) return;
    content.classTeacherHtml = html;
    content.innerHTML = html;
    content.querySelectorAll('[data-class-teacher-action]').forEach((el) => el.onclick = () => {
      const action = el.dataset.classTeacherAction;
      if (action === 'csv') return csv(session);
      if (action === 'routes') return classSetCtrl({ routesOpen: true }).then(render);
      if (action === 'previous-slide') return deckPrev();
      if (action === 'next-slide') return deckNext();
      if (action === 'start') {
        if (typeof classTeacherStart === 'function') classTeacherStart();
        return;
      }
      if (action === 'converge') {
        if (typeof classTeacherConverge === 'function') classTeacherConverge();
        return;
      }
      if (action === 'collect') {
        if (typeof classSetCtrl === 'function') classSetCtrl({ collected: true });
        else if (session) session.ctrl = { ...(session.ctrl || {}), collected: true };
        if (typeof classRecord === 'function') classRecord('shown', 'E04', '', 'teacher', { by: session?.pid || '' });
        render();
        return;
      }
      if (action === 'stop') {
        if (typeof classTeacherStop === 'function') classTeacherStop();
        else if (typeof classSetCtrl === 'function') classSetCtrl({ pausedUntil: Date.now() + 180000 });
        else if (typeof convergeNow === 'function') convergeNow();
        return;
      }
      if (action.startsWith('call:')) {
        const code = action.slice(5);
        const pids = grouped.get(code) || [];
        classSetCtrl({ call: { id: `call-${Date.now()}`, pids, code } });
        classRecord('call', code, '', '', { pids, place: 'desk' });
      }
      if (action.startsWith('advanced:')) {
        const pid = action.slice(9);
        classSetCtrl({ advanced: { ...session.ctrl?.advanced, [pid]: true } });
      }
    });
  };
  globalThis.classTeacherUpdate = render;
  window.addEventListener('load', () => {
    style();
    document.body.classList.add('class-mode-teacher');
    document.getElementById('btn-enter-teacher')?.addEventListener('click', render);
    let boardPending = false;
    setInterval(async () => {
      const session = getSession();
      if (typeof state === 'undefined' || state.mode !== 'teacher' || session?.role !== 'teacher' || !session.token || boardPending) return;
      boardPending = true;
      try { await classBoard(); } finally { boardPending = false; }
      render();
    }, 5000);
  });
})();
