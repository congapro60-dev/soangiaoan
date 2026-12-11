// Kiểm nhanh một máy chủ lớp học đang chạy (wrangler dev hoặc Cloudflare thật).
// node server/smoke.mjs <origin> <create-key>
const [origin, key] = process.argv.slice(2);
const room = `SMOKE${Date.now().toString(36).toUpperCase()}`;
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const call = async (path, { method = 'GET', token, body, headers = {} } = {}) => {
  const response = await fetch(`${origin}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await response.json(); } catch {}
  return { status: response.status, data };
};
const roomBody = { id: room, teacherCode: 'GV-SMOKE', studentCode: 'HS-SMOKE', sid: 'smoke', retentionDays: 1 };

check('tạo phòng không có khoá bị chặn', (await call('/rooms', { method: 'POST', body: roomBody })).status === 403);
const created = await call('/rooms', { method: 'POST', body: roomBody, headers: { 'x-create-key': key } });
check('tạo phòng có khoá', created.status === 201, String(created.status));
const teacher = await call(`/rooms/${room}/join`, { method: 'POST', body: { role: 'teacher', code: 'GV-SMOKE' } });
check('GV vào phòng', teacher.status === 200 && Boolean(teacher.data?.token));
check('mã sai bị chặn', (await call(`/rooms/${room}/join`, { method: 'POST', body: { role: 'student', code: 'SAI', alias: 'X' } })).status === 403);
const a = await call(`/rooms/${room}/join`, { method: 'POST', body: { role: 'student', code: 'HS-SMOKE', alias: 'Ong Vang' } });
const b = await call(`/rooms/${room}/join`, { method: 'POST', body: { role: 'student', code: 'HS-SMOKE', alias: 'Ca Heo' } });
check('2 HS vào phòng', a.status === 200 && b.status === 200 && a.data.pid !== b.data.pid);
const again = await call(`/rooms/${room}/join`, { method: 'POST', body: { role: 'student', code: 'HS-SMOKE', alias: 'Ong Vang', pid: a.data.pid, deviceKey: a.data.deviceKey } });
check('HS vào lại bằng khoá máy', again.status === 200 && again.data.pid === a.data.pid);

const posted = await call(`/rooms/${room}/events`, { method: 'POST', token: a.data.token, body: { events: [{ id: 'e1', code: 'K1', level: 'ind', item: 'q1', t: 1 }, { id: 'e1', code: 'K1', level: 'ind', item: 'q1', t: 1 }] } });
check('gửi bài, bỏ bản trùng', posted.status === 200 && posted.data.added === 1, JSON.stringify(posted.data?.events?.map((e) => e.seq)));
await call(`/rooms/${room}/events`, { method: 'POST', token: b.data.token, body: { events: [{ id: 'e2', code: 'K1', level: 'miss', item: 'q1', t: 2 }] } });
const stateA = await call(`/rooms/${room}/state?cursor=0`, { method: 'GET', token: a.data.token });
check('HS chỉ thấy bài của mình', stateA.status === 200 && stateA.data.events.length === 1 && stateA.data.events[0].pid === a.data.pid);
const stateT = await call(`/rooms/${room}/state?cursor=0`, { token: teacher.data.token });
check('GV thấy cả lớp, seq tăng dần', stateT.data.events.length === 2 && stateT.data.events[0].seq < stateT.data.events[1].seq);

const help = await call(`/rooms/${room}/help`, { method: 'POST', token: b.data.token, body: { action: 'request', code: 'K1', requestId: 'r1' } });
check('HS nhờ bạn', help.status === 201, String(help.status));
const boardA = await call(`/rooms/${room}/board`, { token: a.data.token });
const open = boardA.data?.requests?.find((r) => r.id === help.data?.help?.id);
check('bạn đã làm được thấy lời nhờ, không lộ tên', Boolean(open) && open.alias === '');
const accepted = await call(`/rooms/${room}/help`, { method: 'POST', token: a.data.token, body: { action: 'accept', id: help.data.help.id } });
check('nhận giúp', accepted.status === 200 && accepted.data.help.state === 'talking');
await call(`/rooms/${room}/events`, { method: 'POST', token: b.data.token, body: { events: [{ id: 'e3', code: 'K1', level: 'ind', item: 'q2', t: 3 }] } });
const boardT = await call(`/rooms/${room}/board`, { token: teacher.data.token });
const helper = boardT.data.helpers.find((h) => h.pid === a.data.pid);
check('máy chủ tự ghi xong khi em được giúp tự làm đúng', !boardT.data.requests.some((r) => r.id === help.data.help.id) && helper && true);
check('CORS cho trang game', (await fetch(`${origin}/rooms/${room}/state`, { method: 'OPTIONS', headers: { origin: process.env.ORIGIN || 'https://congapro60-dev.github.io', 'access-control-request-method': 'GET' } })).headers.get('access-control-allow-origin') !== null);

console.log(`${results.filter(Boolean).length}/${results.length} — phòng ${room}`);
process.exit(results.every(Boolean) ? 0 : 1);
