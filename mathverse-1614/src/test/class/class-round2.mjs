import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startLocalServer } from '../../../server/local.mjs';
import { createWorker } from '../../../server/worker.mjs';
import { launch, client, enterStudent, enterTeacher, enterTV, waitFor } from '../harness.mjs';

const root = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const shotDir = path.join(root, 'src', 'shots');
fs.mkdirSync(shotDir, { recursive: true });

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
};
const post = async (api, route, data, token) => {
  const response = await fetch(api.url + route, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(route + ': ' + response.status);
  return response.json();
};
const queryFor = (api, room) => '?' + new URLSearchParams({ mode: 'class', api: api.url, room, code: 'class-code' });
const click = (browserPage, selector) => browserPage.ev((target) => document.querySelector(target)?.click(), selector);
const waitBoard = (browserPage, id, status) => waitFor(browserPage, async (helpId, expected) => {
  const board = await classBoard();
  return board?.requests?.find((entry) => entry.id === helpId && entry.state === expected);
}, 5000, id, status);
const answerArena = async (browserPage, correct) => {
  const count = await browserPage.ev(() => classSession.events.length);
  const id = await browserPage.ev((isCorrect) => {
    const items = state.classArenaItems || [];
    const item = items[Math.min(lz().pos[state.classArenaKey] || 0, items.length - 1)];
    const box = document.querySelector('#modal-body .lz-box');
    const submit = box?.querySelector('[data-z="ok"]:not([hidden])');
    if (!item || !submit) return '';
    if (item.type === 'mc') {
      const selected = item.opts.findIndex((option) => option.ok === isCorrect);
      const button = box.querySelector('[data-o="' + selected + '"]');
      if (!button) return '';
      button.click();
    } else {
      item.fields.forEach((field, index) => {
        const input = box.querySelector('[data-f="' + index + '"]');
        if (input) input.value = isCorrect ? field.v : '999999';
      });
    }
    submit.click();
    return item.id;
  }, correct);
  if (!id) return '';
  const recorded = await waitFor(browserPage, (item, start) =>
    classSession.events.slice(start).some((event) => event.kind === 'answer' && event.place === 'arena' && event.item === item),
  2000, id, count);
  return recorded.ok ? id : '';
};
const nextArena = (browserPage) => click(browserPage, '#modal-body [data-z="next"]:not([hidden])');
const desk = (browserPage) => click(browserPage, '[data-cp="desk"]');

const startClassPageServer = (file, api, port) => new Promise((resolve) => {
  const server = http.createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent((request.url || '/').split('?')[0]);
      if (pathname.startsWith('/rooms')) {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const upstream = await fetch(`${api.url}${request.url}`, { method: request.method, headers: { 'content-type': request.headers['content-type'] || 'application/json', authorization: request.headers.authorization || '' }, body: chunks.length ? Buffer.concat(chunks) : undefined });
        response.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json' });
        response.end(Buffer.from(await upstream.arrayBuffer()));
        return;
      }
      if (pathname === '/' || pathname.endsWith('index.html')) {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        fs.createReadStream(file).pipe(response);
        return;
      }
      response.writeHead(404); response.end();
    } catch (error) { response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); response.end(error.message); }
  });
  server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${port}`, stop: () => new Promise((done) => server.close(done)) }));
});

let clockOffset = 0;
const worker = createWorker({ now: () => Date.now() + clockOffset });
const api = await startLocalServer({ port: 8991, worker });
const room = 'A2-' + Date.now().toString(36).slice(-6);
let pageServer, browser;
const pages = [];

try {
  await post(api, '/rooms', { id: room, teacherCode: 'class-code', studentCode: 'class-code', screenCode: 'class-code', sid: 'lesson-a2' });
  pageServer = await startClassPageServer(path.join(root, 'src', 'out.html'), api, 9391);
  browser = await launch();
  const query = queryFor(pageServer, room);
  const student = await client(browser, pageServer.url, { query, width: 390, height: 844, mobile: true, label: 'student-390' }); pages.push(student);
  const helper = await client(browser, pageServer.url, { query, width: 320, height: 568, mobile: true, label: 'student-320' }); pages.push(helper);
  const teacher = await client(browser, pageServer.url, { query, width: 390, height: 844, mobile: true, label: 'teacher-390' }); pages.push(teacher);
  const projector = await client(browser, pageServer.url, { query, width: 1366, height: 768, label: 'projector-1366' }); pages.push(projector);

  const sockets = [];
  for (const clientPage of pages) {
    const network = await clientPage.page.createCDPSession();
    await network.send('Network.enable');
    network.on('Network.webSocketCreated', ({ url }) => sockets.push(url));
    clientPage.page.on('pageerror', (error) => console.error(clientPage.label, error.stack));
  }

  await enterStudent(student, 'An', room);
  await enterStudent(helper, 'Binh', room);
  await enterTeacher(teacher, room);
  await enterTV(projector, room);
  check('student starts inside real game', (await waitFor(student, () => state.mode === 'student' && state.classPlanMode === 'B' && world.threeActive && classSession.online)).ok);
  check('helper joins from a separate browser context', (await waitFor(helper, () => !!classSession.pid && classSession.online)).ok);
  check('teacher joins existing teacher room', (await waitFor(teacher, () => state.mode === 'teacher' && classSession.online && !!document.getElementById('class-teacher-panel'))).ok);
  const identity = await student.ev(() => ({ pid: classSession.pid, sid: classSession.sid }));
  const helperPid = await helper.ev(() => classSession.pid);
  check('clients share SID and receive distinct server PIDs', !!identity.pid && !!helperPid && identity.pid !== helperPid && await helper.ev((sid) => classSession.sid === sid, identity.sid));
  check('students await teacher start', await student.ev(() => !state.timerRunning) && await helper.ev(() => !state.timerRunning));
  await click(teacher, '[data-class-teacher-action="start"]');
  for (const clientPage of [student, helper]) {
    check('teacher start reaches ' + clientPage.label, (await waitFor(clientPage, () => state.timerRunning && classSession.ctrl?.run === true && classSession.online, 12000)).ok);
  }
  await teacher.ev(() => classSetCtrl({ routesOpen: true }));
  for (const clientPage of [student, helper]) {
    check('teacher opens practice for ' + clientPage.label, (await waitFor(clientPage, () =>
      classSession.ctrl?.routesOpen === true && document.querySelector('[data-cp="arena"]')?.disabled === false, 12000)).ok);
    check('place bar and toasts clear the HUD at ' + clientPage.label, await clientPage.ev(() => {
      const hud = document.getElementById('student-hud')?.firstElementChild?.getBoundingClientRect();
      const bar = document.getElementById('class-place-bar')?.getBoundingClientRect();
      const toast = document.getElementById('toast-container');
      return !!hud && !!bar && bar.height > 0 && bar.top >= hud.bottom - 1 &&
        bar.left >= 0 && bar.right <= innerWidth + 1 && toast.getBoundingClientRect().top >= bar.bottom;
    }));
    if (clientPage === helper) {
      check('320px clock is fully visible', await helper.ev(() => {
        const clock = document.getElementById('hud-timer');
        const rect = clock?.getBoundingClientRect();
        return !!clock && !!rect && rect.width >= clock.scrollWidth && rect.left >= 0 && rect.right <= innerWidth + 1 && rect.height > 0;
      }));
    }
  }
  check('three places are reachable', await student.ev(() => ['path', 'desk', 'arena'].every((key) => document.querySelector('[data-cp="' + key + '"]'))));
  check('desk and arena have scene objects', await student.ev(() =>
    ['desk', 'arena'].every((place) => world.classPlaceMeshes?.[place]?.parent === world.scene)));
  await student.page.screenshot({ path: path.join(shotDir, 'class-student-390.png') });
  await helper.page.screenshot({ path: path.join(shotDir, 'class-student-320.png') });

  await click(helper, '[data-cp="arena"]');
  check('arena renders real answer controls', await helper.ev(() => !!document.querySelector('#modal-body [data-z="ok"]')));
  check('arena has no self-declared pass button', await helper.ev(() => !/Kiểm tra cửa|Trượt cửa/.test(document.getElementById('modal-body')?.innerText || '')));
  const helperGateItems = [];
  for (let i = 0; i < 3; i++) {
    helperGateItems.push(await answerArena(helper, true));
    await nextArena(helper);
  }
  check('three independent arena answers open the gate', helperGateItems.every(Boolean) && new Set(helperGateItems).size === 3 && await helper.ev(() => state.classArenaGate === true));
  await helper.ev(() => classSession.client?.flush());

  await click(student, '[data-cp="arena"]');
  await answerArena(student, true);
  await nextArena(student);
  const missedItem = await answerArena(student, false);
  check('first miss invites peer', !!missedItem && (await waitFor(student, () => /nhờ bạn/i.test(document.getElementById('toast-container')?.textContent || ''), 3500)).ok);
  check('wrong answers keep gate locked', await student.ev(() => !state.classArenaGate && !!document.querySelector('#modal-body [data-z="fb"].no')));
  await answerArena(student, false);
  check('second miss alerts teacher', (await waitFor(student, () => /thầy đã được báo/i.test(document.getElementById('toast-container')?.textContent || ''), 3500)).ok);
  await student.ev(() => classSession.client?.flush());
  check('teacher queue counts one student for repeated POS misses', (await waitFor(teacher, () => {
    const row = document.querySelector('#class-teacher-panel [data-class-queue="POS"]');
    return /(^|\D)1\s+em/.test(row?.innerText || '');
  })).ok);
  await click(teacher, '[data-class-teacher-action="call:POS"]');
  check('teacher call reaches the student in the POS queue', (await waitFor(student, (pid) =>
    classSession.ctrl?.call?.code === 'POS' && classSession.ctrl.call.pids?.includes(pid) &&
    /đến bàn thầy/i.test(document.getElementById('toast-container')?.textContent || ''), 12000, identity.pid)).ok);

  const requestHelp = async () => {
    await desk(student);
    await click(student, '#class-help-peer');
    const request = await waitFor(student, async () => (await classBoard())?.requests?.find((entry) =>
      entry.pid === classSession.pid && entry.code === 'POS' && entry.state === 'invited'));
    return request.v?.id || '';
  };
  const acceptHelp = async (id) => {
    if (!id) return { ok: false };
    await desk(helper);
    await waitBoard(helper, id, 'invited');
    await click(helper, '[data-class-help-accept="' + id + '"]');
    return waitBoard(student, id, 'talking');
  };

  const helpId = await requestHelp();
  const offer = helpId ? await waitBoard(helper, helpId, 'invited') : {};
  check('eligible helper sees the skill without requester alias', offer.ok && offer.v.code === 'POS' && !offer.v.alias);
  const accepted = await acceptHelp(helpId);
  check('requester sees assigned helper after acceptance', accepted.ok && accepted.v.helperPid === helperPid && accepted.v.helperAlias === 'Binh');
  check('helper sees guiding questions without an answer', !!helpId && (await waitFor(helper, (id) => {
    const guide = document.querySelector('[data-class-help-guide="' + id + '"]');
    return !!guide && guide.getClientRects().length > 0 && guide.querySelectorAll('li').length === 3 &&
      !guide.querySelector('[data-z="ok"]') && !/đáp án\s*:/i.test(guide.innerText);
  }, 8000, helpId)).ok);
  check('teacher shows the active pair', !!helpId && (await waitFor(teacher, (id) => !!document.querySelector('[data-class-pair="' + id + '"]'), 8000, helpId)).ok);
  await teacher.page.screenshot({ path: path.join(shotDir, 'class-teacher-390.png') });

  const getCredit = async () => (await worker.storage.getIdentityByPid(room, helperPid))?.helpCount;
  const helpState = async (id) => id ? (await worker.storage.getHelp(room, id))?.state : undefined;
  check('accepting help awards no credit', accepted.ok && (await getCredit()) === 0);
  if (accepted.ok) await click(student, '[data-class-help-check="' + helpId + '"]');
  const freshItem = accepted.ok ? await answerArena(student, true) : '';
  await student.ev(() => classSession.client?.flush());
  const completed = (await worker.storage.listEvents(room, 0)).find((event) =>
    event.pid === identity.pid && event.item === freshItem && event.code === 'POS' && event.place === 'arena' && event.kind === 'answer' && ['ind', 'retry'].includes(event.level));
  check('fresh independent answer completes help and awards one credit', !!freshItem && freshItem !== missedItem && !!completed && (await helpState(helpId)) === 'done' && (await getCredit()) === 1);

  const declined = await requestHelp();
  if (declined) await click(student, '[data-class-help-decline="' + declined + '"]');
  const declineGone = declined && (await waitFor(student, async (id) => !(await classBoard())?.requests?.some((entry) => entry.id === id), 5000, declined)).ok;
  check('requester can decline without awarding credit', declineGone && (await helpState(declined)) === 'failed' && (await getCredit()) === 1);

  const expired = await requestHelp();
  clockOffset += 181000;
  await student.ev(() => classBoard());
  check('help expires on the server after three minutes', !!expired && (await helpState(expired)) === 'expired' && (await getCredit()) === 1);

  const failed = await requestHelp();
  const failedAccepted = await acceptHelp(failed);
  if (failedAccepted.ok) {
    await click(student, '[data-class-help-check="' + failed + '"]');
    await answerArena(student, false);
    await student.ev(() => classSession.client?.flush());
  }
  check('incorrect fresh answer fails help without credit', failedAccepted.ok && (await helpState(failed)) === 'failed' && (await getCredit()) === 1);

  await click(teacher, '[data-class-teacher-action="advanced:' + helperPid + '"]');
  check('teacher confirms advanced level for the selected student', (await waitFor(helper, (pid) =>
    classSession.ctrl?.advanced?.[pid] === true, 12000, helperPid)).ok);
  const csv = await teacher.ev(async () => {
    const originalUrl = URL.createObjectURL;
    const originalClick = HTMLAnchorElement.prototype.click;
    let report;
    try {
      URL.createObjectURL = (blob) => {
        report = blob;
        return originalUrl(blob);
      };
      HTMLAnchorElement.prototype.click = () => {};
      document.querySelector('[data-class-teacher-action="csv"]')?.click();
    } finally {
      URL.createObjectURL = originalUrl;
      HTMLAnchorElement.prototype.click = originalClick;
    }
    if (!report) return null;
    const data = new Uint8Array(await report.arrayBuffer());
    return { bom: [239, 187, 191].every((byte, index) => data[index] === byte), text: await report.text() };
  });
  check('teacher exports a UTF-8 CSV with real student evidence', !!csv?.bom && csv.text.includes(identity.pid) && csv.text.includes('"POS"'));

  await click(teacher, '[data-class-teacher-action="stop"]');
  check('teacher pauses practice for three minutes', (await waitFor(student, () =>
    classSession.ctrl?.pausedUntil > Date.now() && !classSession.ctrl?.converged &&
    document.querySelector('[data-cp="arena"]')?.disabled === true, 12000)).ok);
  await teacher.ev(() => classSetCtrl({ pausedUntil: 0 }));
  await waitFor(student, () => classSession.ctrl?.pausedUntil === 0 && !document.querySelector('[data-cp="arena"]')?.disabled, 12000);
  await click(student, '[data-cp="arena"]');
  await teacher.ev(() => classSetCtrl({ run: true, timerStartAt: Date.now() - 32 * 60000 }));
  check('minute 32 closes practice and locks arena from teacher time', (await waitFor(student, () =>
    state.timerSeconds <= 480 && document.getElementById('station-modal')?.classList.contains('hidden') &&
    document.querySelector('[data-cp="arena"]')?.disabled, 12000)).ok);
  await desk(student);
  await click(student, '#class-open-exit');
  check('E04 stays hidden before teacher collection', await student.ev(() => !document.getElementById('class-e04-open') && /E04 · Chưa mở/.test(document.getElementById('modal-body')?.innerText || '')));
  await student.ev(() => {
    const a = document.getElementById('class-e03-a'), b = document.getElementById('class-e03-b');
    if (a && b) {
      a.value = '3';
      b.value = '2';
      document.getElementById('class-e03-submit')?.click();
    }
  });
  await click(teacher, '[data-class-teacher-action="converge"]');
  check('teacher convergence reaches student by API', (await waitFor(student, () => state.converged && classSession.ctrl?.converged, 12000)).ok);
  await click(teacher, '[data-class-teacher-action="collect"]');
  check('teacher collection reaches student by API', (await waitFor(student, () => classSession.ctrl?.collected === true, 12000)).ok);
  await desk(student);
  await click(student, '#class-open-exit');
  check('E04 opens after teacher collection', await student.ev(() => !!document.getElementById('class-e04-open')));
  await click(student, '#class-e04-open');
  await click(student, '#class-e05-submit');
  await student.ev(() => classSession.client?.flush());
  const evidenceCodes = new Set((await worker.storage.listEvents(room, 0)).filter((event) => event.pid === identity.pid).map((event) => event.code));
  check('E03, E04 and E05 each write evidence to the server', ['E03', 'E04', 'E05'].every((code) => evidenceCodes.has(code)));

  await student.page.reload({ waitUntil: 'load' });
  await student.page.waitForFunction(() => typeof state !== 'undefined' && !!window.classSession);
  check('reload reconnects with the same PID and SID and preserves submitted work', (await waitFor(student, ({ pid, sid }) =>
    !!pid && !!sid && state.mode === 'student' && classSession.online && classSession.sid === sid && classSession.pid === pid &&
    classSession.events.some((event) => event.code === 'E03' && event.pid === pid), 12000, identity)).ok);
  check('student 390x844 has no horizontal overflow', await student.ev(() => document.documentElement.scrollWidth <= innerWidth + 2));
  check('student 320x568 has no horizontal overflow', await helper.ev(() => document.documentElement.scrollWidth <= innerWidth + 2));
  check('teacher 390x844 has no horizontal overflow', await teacher.ev(() => document.documentElement.scrollWidth <= innerWidth + 2));

  await Promise.all(Array.from({ length: 24 }, async (_, index) => {
    const alias = 'QA ' + (index + 1);
    const route = '/rooms/' + encodeURIComponent(room);
    const { token } = await post(api, route + '/join', { role: 'student', code: 'class-code', alias });
    await post(api, route + '/events', { events: [{ id: 'sim-' + index, t: Date.now(), kind: 'answer', code: 'POS', item: 'qa-pos-' + index, level: 'ind', place: 'path' }] }, token);
  }));
  check('teacher receives data for two browser students and 24 simulated HTTP clients', (await waitFor(teacher, () =>
    document.querySelectorAll('#class-teacher-panel [data-class-student]').length === 26, 12000)).ok);
  await teacher.page.setViewport({ width: 1366, height: 768, isMobile: true, hasTouch: true });
  await teacher.page.screenshot({ path: path.join(shotDir, 'class-teacher-1366.png') });
  check('teacher 1366x768 has no horizontal overflow', await teacher.ev(() => document.documentElement.scrollWidth <= innerWidth + 2));
  await projector.page.screenshot({ path: path.join(shotDir, 'class-projector-1366.png') });
  check('projector renders the deck without exposing student aliases', await projector.ev(() =>
    state.mode === 'tv' && !document.getElementById('tv-mode')?.classList.contains('hidden') &&
    !/\b(?:An|Binh|QA \d+)\b/.test(document.body.innerText)));
  check('class roles open no WebSocket connections on entry or during class', sockets.length === 0, sockets.join(' | '));
  const errors = pages.flatMap((page) => page.errors.map((error) => page.label + ': ' + error));
  check('browser pages have no JavaScript errors', errors.length === 0, errors.join(' | '));
} finally {
  await Promise.allSettled(pages.map((page) => page.close()));
  await browser?.close();
  await pageServer?.stop();
  await api.stop();
}

const bad = checks.filter((entry) => !entry.ok);
console.log(`TOTAL ${checks.length - bad.length}/${checks.length}`);
if (bad.length) process.exitCode = 1;
