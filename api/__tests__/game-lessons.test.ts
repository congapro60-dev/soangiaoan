import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type DocData = Record<string, unknown>;
const h = vi.hoisted(() => ({ claims: {} as Record<string, unknown>, store: {} as Record<string, Record<string, Record<string, unknown>>> }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async () => h.claims, getUser: async (uid: string) => ({ uid, email: h.claims.email }) }) }));
vi.mock('../_exam-core.js', () => ({ getAdminDb: () => fakeDb(), getAdminStorage: () => ({}) }));

const snapOf = (col: string, id: string) => { const data = h.store[col]?.[id]; return { id, exists: data !== undefined, data: () => (data ? structuredClone(data) : undefined) }; };
const fakeDb = () => {
  const docRef = (col: string, id: string): Record<string, any> => ({
    id, get: async () => snapOf(col, id),
    set: async (data: DocData) => { (h.store[col] ||= {})[id] = structuredClone(data); },
    update: async (data: DocData) => { h.store[col][id] = { ...h.store[col][id], ...structuredClone(data) }; },
    collection: (sub: string) => queryOf(`${col}/${id}/${sub}`),
  });
  const queryOf = (col: string, filter: (data: DocData) => boolean = () => true): Record<string, any> => ({
    doc: (id: string) => docRef(col, id),
    where: (field: string, _op: string, value: unknown) => queryOf(col, data => filter(data) && data[field] === value),
    get: async () => ({ docs: Object.entries(h.store[col] ?? {}).filter(([, data]) => filter(data)).map(([id]) => snapOf(col, id)) }),
  });
  return { collection: (col: string) => queryOf(col) };
};

import handler from '../classroom';
import { openGameLessons } from '../_game-lessons';

const call = async (body: DocData) => {
  const res = { statusCode: 0, payload: {} as Record<string, any>, status(code: number) { res.statusCode = code; return res; }, json(data: Record<string, any>) { res.payload = data; return res; } };
  await handler({ method: 'POST', body: { idToken: 't', ...body } } as never, res as never);
  return res;
};
const TEACHER = { uid: 'gv', email: 'gv@example.test' };
const AN = { uid: 'anon-a', firebase: { sign_in_provider: 'anonymous' } };
const KHAC = { uid: 'anon-c', firebase: { sign_in_provider: 'anonymous' } };

/** Máy chủ game giả: ghi lại mọi thứ web gửi sang. */
let sent: Array<{ path: string; body?: any; key: string | null }>;
let results: { people: DocData[]; events: DocData[] };
let down: 'no' | 'mạng' | 404;
const lesson = '11-c9-b31-t1';

describe('tiết học qua game', () => {
  beforeEach(() => {
    vi.stubEnv('MATHVERSE_CREATE_KEY', 'khoa-bi-mat');
    vi.stubEnv('MATHVERSE_API_URL', 'https://game.test');
    vi.stubEnv('MATHVERSE_PAGES_URL', 'https://trang.test/toan');
    vi.stubEnv('APP_ORIGIN', 'https://web.test/');
    sent = []; results = { people: [], events: [] }; down = 'no';
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (down === 'mạng') throw new Error('mất mạng');
      const path = url.replace('https://game.test', '');
      sent.push({ path, body: init.body ? JSON.parse(String(init.body)) : undefined, key: new Headers(init.headers).get('x-create-key') });
      if (down === 404) return new Response('{}', { status: 404 });
      if (path.endsWith('/tickets')) return Response.json({ ticket: 'abc123' }, { status: 201 });
      if (path.includes('/results')) return Response.json({ ...results, cursor: results.events.length, more: false });
      return Response.json({ room: 'x' }, { status: 201 });
    });
    h.claims = TEACHER;
    h.store = {
      classes: { l1: { name: '11A', teacherId: 'gv', joinCode: 'ABC234' }, l2: { name: '11B', teacherId: 'gv-khac' } },
      'classes/l1/students': { a: { name: 'Nguyễn Anh Minh', code: 'HS0099', pin: '1234' }, b: { name: 'Lê Bình', code: 'HS0100' } },
      'classes/l2/students': { c: { name: 'Vũ Chi', code: 'HS0200' } },
      studentLinks: { 'anon-a': { classId: 'l1', studentId: 'a', teacherId: 'gv' }, 'anon-c': { classId: 'l2', studentId: 'c', teacherId: 'gv-khac' } },
    };
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const open = async () => (await call({ action: 'createGameRoom', classId: 'l1', lessonId: lesson })).payload.room.id as string;

  it('mở tiết: bấm hai lần vẫn một phòng, sai bài hoặc sai lớp thì từ chối, không lộ khoá', async () => {
    const id = await open();
    expect(await open()).toBe(id);
    expect(sent.filter(one => one.path === '/rooms')).toHaveLength(1);
    expect(sent[0].key).toBe('khoa-bi-mat');
    expect((await call({ action: 'createGameRoom', classId: 'l1', lessonId: 'bia' })).statusCode).toBe(400);
    expect((await call({ action: 'createGameRoom', classId: 'l2', lessonId: lesson })).statusCode).toBe(403);
    const list = await call({ action: 'teacherGameRooms', classId: 'l1' });
    expect(list.payload.rooms).toEqual([expect.objectContaining({ id, lessonId: lesson, status: 'open' })]);
    expect(JSON.stringify(list.payload)).not.toMatch(/salt|khoa-bi-mat|createdBy/);
  });
  it('em vào đúng phòng lớp mình; máy chủ game chỉ nhận mã riêng và tên gọi ngắn', async () => {
    const id = await open();
    h.claims = AN;
    const rooms = await call({ action: 'studentGameRooms' });
    expect(rooms.payload.rooms).toEqual([expect.objectContaining({ id, title: 'Đạo hàm của hàm số tại một điểm', result: null })]);
    const enter = await call({ action: 'studentEnterGame', roomId: id });
    expect(enter.payload.url).toBe(`https://trang.test/toan/${lesson}/index.html?mode=class&api=https%3A%2F%2Fgame.test&room=${id}&back=https%3A%2F%2Fweb.test%2Flop%2FABC234#ve=abc123`);
    const ticket = sent.at(-1)!;
    expect(ticket.body).toEqual({ role: 'student', key: expect.stringMatching(/^[0-9a-f]{32}$/), alias: 'Minh A.' });
    expect(JSON.stringify(sent)).not.toMatch(/Nguyễn|HS0099|1234|"a"/);
    await call({ action: 'studentEnterGame', roomId: id });
    expect(sent.at(-1)!.body.key).toBe(ticket.body.key);
  });
  it('em lớp khác, em đã rời lớp và em chưa đăng nhập đều không vào được', async () => {
    const id = await open();
    h.claims = KHAC;
    expect((await call({ action: 'studentGameRooms' })).payload.rooms).toEqual([]);
    expect((await call({ action: 'studentEnterGame', roomId: id })).statusCode).toBe(404);
    h.claims = { uid: 'la' };
    expect((await call({ action: 'studentEnterGame', roomId: id })).statusCode).toBe(403);
    h.claims = AN; delete h.store['classes/l1/students'].a;
    expect((await call({ action: 'studentEnterGame', roomId: id })).statusCode).toBe(403);
    // Học sinh không gọi được việc của giáo viên.
    expect((await call({ action: 'gameRoomResults', classId: 'l1', roomId: id })).statusCode).toBe(403);
  });
  it('lấy kết quả nhiều lần không cộng dồn; mất kết nối vẫn giữ bản cũ; kết thúc thì khoá lối vào', async () => {
    const id = await open();
    h.claims = AN; await call({ action: 'studentEnterGame', roomId: id });
    const key = sent.at(-1)!.body.key;
    results = { people: [{ pid: 'w-1', key }, { pid: 'w-2', key: 'nguoi-la' }], events: [
      { id: 'e1', pid: 'w-1', t: 1, kind: 'answer', code: 'P1_RATE', correct: false, level: 'miss' },
      { id: 'e2', pid: 'w-1', t: 2, kind: 'answer', code: 'P1_RATE', correct: true, level: 'ind' },
      { id: 'e3', pid: 'w-2', t: 3, kind: 'answer', code: 'P1_RATE', correct: true, level: 'ind' },
    ] };
    h.claims = TEACHER;
    const first = await call({ action: 'gameRoomResults', classId: 'l1', roomId: id });
    const again = await call({ action: 'gameRoomResults', classId: 'l1', roomId: id });
    expect(first.payload.results).toEqual({ a: expect.objectContaining({ answered: 2, right: 1, skills: [{ code: 'P1_RATE', status: 'alone', right: 1, total: 2 }] }) });
    expect(again.payload.results).toEqual(first.payload.results);
    for (const broken of ['mạng', 404] as const) {
      down = broken;
      const kept = await call({ action: 'gameRoomResults', classId: 'l1', roomId: id });
      expect(kept.statusCode).toBe(200); expect(kept.payload.results).toEqual(first.payload.results); expect(kept.payload.warning).toBeTruthy();
    }
    down = 'no'; results = { people: [], events: [] };
    expect((await call({ action: 'endGameRoom', classId: 'l1', roomId: id })).payload).toMatchObject({ room: { status: 'ended' }, results: first.payload.results });
    h.claims = AN;
    expect((await call({ action: 'studentEnterGame', roomId: id })).statusCode).toBe(409);
    expect((await call({ action: 'studentGameRooms' })).payload.rooms[0].result).toEqual({ answered: 2, right: 1, skills: [{ name: 'Tốc độ thay đổi trung bình', status: 'alone' }] });
  });
  it('đếm em đã vào: chỉ đọc, không kéo diễn biến giờ học, không ghi gì', async () => {
    const id = await open();
    h.claims = AN; await call({ action: 'studentEnterGame', roomId: id });
    results = { people: [{ pid: 'w-1', key: sent.at(-1)!.body.key, alias: 'Minh A.' }, { pid: 'w-2', key: 'nguoi-la' }], events: [] };
    const before = structuredClone(h.store);
    expect((await call({ action: 'gameRoomEntered', classId: 'l1', roomId: id, studentIds: ['a', 'b'] })).statusCode).toBe(403);
    h.claims = TEACHER;
    const seen = await call({ action: 'gameRoomEntered', classId: 'l1', roomId: id, studentIds: ['a', 'b', 5] });
    expect(seen).toMatchObject({ statusCode: 200, payload: { entered: ['a'] } });
    expect(sent.at(-1)!.path).toBe(`/rooms/${id}/results?cursor=${Number.MAX_SAFE_INTEGER}`);
    expect(h.store).toEqual(before);
    down = 'mạng';
    expect(await call({ action: 'gameRoomEntered', classId: 'l1', roomId: id, studentIds: ['a'] })).toMatchObject({ statusCode: 502, payload: { error: expect.stringContaining('Máy chủ game không trả lời') } });
  });
  it('giáo viên lấy được mã vào lớp; đường quay về chỉ gắn cho học sinh', async () => {
    const id = await open();
    expect((await call({ action: 'teacherGameRooms', classId: 'l1' })).payload.joinCode).toBe('ABC234');
    for (const role of ['teacher', 'screen']) expect((await call({ action: 'enterGameRoom', classId: 'l1', roomId: id, role })).payload.url).not.toContain('back=');
    delete h.store.classes.l1.joinCode; h.claims = AN;
    expect((await call({ action: 'studentEnterGame', roomId: id })).payload.url).not.toContain('back=');
  });
  it('phòng quên kết thúc từ hôm trước: thôi nhắc ở đầu trang, mở lại bài đó thì có phòng mới', async () => {
    const id = await open();
    expect(await openGameLessons(fakeDb() as never, 'l1')).toEqual([{ id, name: expect.any(String), title: 'Đạo hàm của hàm số tại một điểm' }]);
    expect(await openGameLessons(fakeDb() as never, 'l2')).toEqual([]);
    h.store.gameRooms[id].createdAt = new Date(Date.now() - 25 * 3_600_000).toISOString();
    expect(await openGameLessons(fakeDb() as never, 'l1')).toEqual([]);
    expect(await open()).not.toBe(id);
    h.claims = AN;
    expect((await call({ action: 'studentEnterGame', roomId: id })).statusCode).toBe(200);
  });
  it('chưa đặt khoá hoặc máy chủ game nghỉ: báo rõ lí do, không tạo phòng ma', async () => {
    down = 'mạng';
    expect((await call({ action: 'createGameRoom', classId: 'l1', lessonId: lesson }))).toMatchObject({ statusCode: 502, payload: { error: expect.stringContaining('Máy chủ game không trả lời') } });
    vi.stubEnv('MATHVERSE_CREATE_KEY', '');
    expect((await call({ action: 'createGameRoom', classId: 'l1', lessonId: lesson })).statusCode).toBe(503);
    expect(h.store.gameRooms).toBeUndefined();
  });
});
