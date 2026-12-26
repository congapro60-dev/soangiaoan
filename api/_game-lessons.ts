import crypto from 'node:crypto';
import type { VercelResponse } from '@vercel/node';
import { getAuth } from 'firebase-admin/auth';
import { verifyStudentBotLink } from './_assistant-web-handoff.js';
import { teacherContext } from './_classroom-teacher.js';
import { CLOUD_RUN_APP_ORIGIN } from '../src/config/appOrigin.js';
import {
  GAME_ROOMS_COL,
  OPEN_GAME_BANNER_MS,
  gameAlias,
  gameLesson,
  gameSkillName,
  summarizeGameEvents,
  type GameEvent,
  type GameRoomView,
  type GameStudentResult,
  type OpenGameLesson,
  type StudentGameRoom,
} from '../src/lib/classroom/gameLessons.js';

/**
 * Nối lớp học với game MathVerse. Khoá máy chủ game chỉ nằm ở đây; trình duyệt chỉ nhận đường dẫn có vé dùng một lần.
 * Máy chủ game không nhận họ tên, mã học sinh hay PIN: chỉ mã riêng của từng phòng và tên gọi ngắn.
 */
type Db = FirebaseFirestore.Firestore;
type Body = Record<string, unknown>;

interface GameRoomDoc {
  classId: string;
  lessonId: string;
  status: 'open' | 'ended';
  salt: string;
  createdAt: string;
  createdBy: string;
  endedAt?: string;
  syncedAt?: string;
  eventCount?: number;
  results?: Record<string, GameStudentResult>;
}

class GameServerError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const config = () => ({
  api: (process.env.MATHVERSE_API_URL || 'https://mathverse-lop.mathverse-lop.workers.dev').replace(/\/+$/, ''),
  pages: (process.env.MATHVERSE_PAGES_URL || 'https://congapro60-dev.github.io/soangiaoan/mathverse-1614/toan').replace(/\/+$/, ''),
  key: process.env.MATHVERSE_CREATE_KEY || '',
});

const callGame = async <T>(path: string, body?: Body): Promise<T> => {
  const { api, key } = config();
  if (!key) throw new GameServerError(503, 'Web chưa được nối với máy chủ game (thiếu khoá MATHVERSE_CREATE_KEY). Báo người quản trị đặt khoá này.');
  let response: Response;
  try {
    response = await fetch(api + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-create-key': key, ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new GameServerError(502, 'Máy chủ game không trả lời. Đợi một phút rồi bấm lại; kết quả trong game vẫn còn.');
  }
  if (response.ok) return await response.json() as T;
  if (response.status === 404) throw new GameServerError(410, 'Phòng game này không còn trên máy chủ game. Kết quả đã lấy về trước đó vẫn giữ trên web.');
  if (response.status === 403) throw new GameServerError(502, 'Máy chủ game từ chối khoá của web. Báo người quản trị kiểm tra khoá MATHVERSE_CREATE_KEY.');
  throw new GameServerError(502, `Máy chủ game gặp lỗi (mã ${response.status}). Đợi một phút rồi bấm lại.`);
};

const roomView = (id: string, data: GameRoomDoc): GameRoomView => ({
  id,
  lessonId: data.lessonId,
  status: data.status,
  createdAt: data.createdAt,
  ...(data.endedAt ? { endedAt: data.endedAt } : {}),
  ...(data.syncedAt ? { syncedAt: data.syncedAt } : {}),
});

const classRooms = async (db: Db, classId: string): Promise<Array<{ id: string; data: GameRoomDoc }>> => {
  const snap = await db.collection(GAME_ROOMS_COL).where('classId', '==', classId).get();
  return snap.docs.map(doc => ({ id: doc.id, data: doc.data() as GameRoomDoc }))
    .sort((a, b) => b.data.createdAt.localeCompare(a.data.createdAt));
};

const isFresh = (room: GameRoomDoc): boolean => Date.now() - Date.parse(room.createdAt) < OPEN_GAME_BANNER_MS;

/** Chỉ đọc phòng đang mở: phòng cũ mang theo kết quả cả lớp, không kéo về mỗi lần trang học sinh tự làm mới. */
export const openGameLessons = async (db: Db, classId: string): Promise<OpenGameLesson[]> => {
  const snap = await db.collection(GAME_ROOMS_COL).where('classId', '==', classId).where('status', '==', 'open').get();
  return snap.docs.map(doc => ({ id: doc.id, data: doc.data() as GameRoomDoc }))
    .filter(({ data }) => isFresh(data))
    .sort((a, b) => b.data.createdAt.localeCompare(a.data.createdAt))
    .map(({ id, data }) => ({ id, name: gameLesson(data.lessonId)?.name ?? '', title: gameLesson(data.lessonId)?.title ?? 'Tiết học qua game' }));
};

/** Phòng phải thuộc đúng lớp người gọi đã được kiểm quyền. */
const roomOfClass = async (db: Db, roomId: unknown, classId: string): Promise<GameRoomDoc | null> => {
  if (typeof roomId !== 'string' || !/^W[0-9a-f]{24}$/.test(roomId)) return null;
  const snap = await db.collection(GAME_ROOMS_COL).doc(roomId).get();
  const data = snap.data() as GameRoomDoc | undefined;
  return data?.classId === classId ? data : null;
};

/** Mã riêng của em trong đúng phòng này; hai phòng khác nhau thì không ghép được với nhau. */
const studentKey = (room: GameRoomDoc, studentId: string): string =>
  crypto.createHmac('sha256', room.salt).update(studentId).digest('hex').slice(0, 32);

/** Trang lớp để game có đường quay về. Địa chỉ web lấy từ cấu hình máy chủ, không lấy từ yêu cầu gửi lên. */
const classPageUrl = (joinCode: unknown): string =>
  typeof joinCode === 'string' && joinCode ? `${new URL(process.env.APP_ORIGIN || CLOUD_RUN_APP_ORIGIN).origin}/lop/${encodeURIComponent(joinCode)}` : '';

const enterUrl = async (roomId: string, lessonId: string, person: Body, back = ''): Promise<string> => {
  const { ticket } = await callGame<{ ticket: string }>(`/rooms/${roomId}/tickets`, person);
  const { api, pages } = config();
  return `${pages}/${lessonId}/index.html?${new URLSearchParams({ mode: 'class', api, room: roomId, ...(back ? { back } : {}) })}#ve=${ticket}`;
};

/**
 * Em nào đã vào phòng. Chỉ đọc: không ghi Firestore, không đọc danh sách lớp vì trình duyệt giáo viên đã có sẵn.
 * Con trỏ đặt ở cuối nên máy chủ game trả đủ người vào mà không kèm diễn biến giờ học.
 */
const enteredStudents = async (roomId: string, room: GameRoomDoc, studentIds: unknown): Promise<string[]> => {
  const { people } = await callGame<{ people: Array<{ key: string }> }>(`/rooms/${roomId}/results?cursor=${Number.MAX_SAFE_INTEGER}`);
  const keys = new Set(people.map(person => person.key));
  const ids = Array.isArray(studentIds) ? studentIds.filter((id): id is string => typeof id === 'string').slice(0, 200) : [];
  return ids.filter(id => keys.has(studentKey(room, id)));
};

const syncResults = async (db: Db, roomId: string, room: GameRoomDoc, classRef: FirebaseFirestore.DocumentReference): Promise<GameRoomDoc> => {
  const events: GameEvent[] = [];
  const keyOfPid = new Map<string, string>();
  for (let cursor = 0, more = true; more;) {
    const page = await callGame<{ people: Array<{ pid: string; key: string }>; events: GameEvent[]; cursor: number; more: boolean }>(`/rooms/${roomId}/results?cursor=${cursor}`);
    page.people.forEach(person => keyOfPid.set(person.pid, person.key));
    events.push(...page.events);
    more = page.more && page.cursor > cursor;
    cursor = page.cursor;
  }
  // Máy chủ game trả ít hơn lần trước nghĩa là nó đã mất dữ liệu: giữ bản đang có.
  if (events.length < (room.eventCount ?? 0)) return room;
  const students = await classRef.collection('students').get();
  const studentOfKey = new Map(students.docs.map(doc => [studentKey(room, doc.id), doc.id]));
  const eventsOf = new Map<string, GameEvent[]>();
  for (const event of events) {
    const studentId = studentOfKey.get(keyOfPid.get(event.pid) ?? '');
    if (studentId) eventsOf.set(studentId, [...(eventsOf.get(studentId) ?? []), event]);
  }
  // Em đã chuyển khỏi lớp vẫn giữ kết quả cũ của tiết này.
  const results = { ...room.results };
  for (const [studentId, own] of eventsOf) {
    const summary = summarizeGameEvents(own);
    if (summary) results[studentId] = summary;
  }
  const patch = { results, eventCount: events.length, syncedAt: new Date().toISOString() };
  await db.collection(GAME_ROOMS_COL).doc(roomId).update(patch);
  return { ...room, ...patch };
};

const handleTeacher = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const { classId, classRef, classData, uid } = context;

  if (body.action === 'teacherGameRooms') {
    return void res.status(200).json({ rooms: (await classRooms(db, classId)).map(({ id, data }) => roomView(id, data)), joinCode: typeof classData.joinCode === 'string' ? classData.joinCode : '' });
  }
  if (body.action === 'createGameRoom') {
    const lesson = gameLesson(body.lessonId);
    if (!lesson) return void res.status(400).json({ error: 'Bài game này không có trong danh mục. Tải lại trang rồi chọn lại.' });
    // Bấm hai lần hoặc hai thầy cô cùng mở: dùng lại phòng đang mở của đúng bài đó. Phòng quên kết thúc từ hôm trước thì để riêng.
    const opened = (await classRooms(db, classId)).find(({ data }) => data.lessonId === lesson.id && data.status === 'open' && isFresh(data));
    if (opened) return void res.status(200).json({ room: roomView(opened.id, opened.data) });
    const id = `W${crypto.randomBytes(12).toString('hex')}`;
    const secret = () => crypto.randomBytes(24).toString('hex');
    await callGame('/rooms', { id, sid: id, teacherCode: secret(), studentCode: secret(), screenCode: secret(), observerCode: secret() });
    const data: GameRoomDoc = { classId, lessonId: lesson.id, status: 'open', salt: secret(), createdAt: new Date().toISOString(), createdBy: uid };
    await db.collection(GAME_ROOMS_COL).doc(id).set(data);
    return void res.status(200).json({ room: roomView(id, data) });
  }

  const roomId = String(body.roomId || '');
  const room = await roomOfClass(db, roomId, classId);
  if (!room) return void res.status(404).json({ error: 'Không tìm thấy tiết game này trong lớp. Tải lại trang rồi thử lại.' });
  if (body.action === 'enterGameRoom') {
    const role = body.role === 'screen' ? 'screen' : 'teacher';
    return void res.status(200).json({ url: await enterUrl(roomId, room.lessonId, { role }) });
  }
  if (body.action === 'gameRoomEntered') {
    return void res.status(200).json({ entered: await enteredStudents(roomId, room, body.studentIds) });
  }
  if (body.action === 'endGameRoom') {
    const patch = { status: 'ended' as const, endedAt: new Date().toISOString() };
    if (room.status === 'open') { await db.collection(GAME_ROOMS_COL).doc(roomId).update(patch); Object.assign(room, patch); }
  }
  // Kết thúc tiết hoặc mở trang kết quả: lấy bản mới; máy chủ game trục trặc thì vẫn hiện bản đã lưu và nói rõ.
  let current = room;
  let warning = '';
  try {
    current = await syncResults(db, roomId, room, classRef);
  } catch (error) {
    if (!(error instanceof GameServerError)) throw error;
    warning = error.message;
  }
  res.status(200).json({ room: roomView(roomId, current), results: current.results ?? {}, ...(warning ? { warning } : {}) });
};

const handleStudent = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const idToken = typeof body.idToken === 'string' ? body.idToken : '';
  const uid = idToken ? await getAuth().verifyIdToken(idToken).then(decoded => decoded.uid).catch(() => null) : null;
  if (!uid) return void res.status(401).json({ error: 'Phiên đăng nhập học sinh không hợp lệ. Em đăng nhập lại nhé.' });
  const link = (await db.collection('studentLinks').doc(uid).get()).data() as { classId?: unknown; studentId?: unknown } | undefined;
  const classId = typeof link?.classId === 'string' ? link.classId : '';
  const studentId = typeof link?.studentId === 'string' ? link.studentId : '';
  if (!classId || !studentId || !await verifyStudentBotLink(db, uid, link)) {
    return void res.status(403).json({ error: 'Chỉ học sinh đã đăng nhập bằng mã PIN mới vào được tiết học qua game.' });
  }
  if (body.action === 'studentGameRooms') {
    const rooms = (await classRooms(db, classId)).filter(({ data }) => data.status === 'open' || data.results?.[studentId]);
    return void res.status(200).json({ rooms: rooms.map(({ id, data }): StudentGameRoom => {
      const own = data.results?.[studentId];
      return {
        ...roomView(id, data),
        name: gameLesson(data.lessonId)?.name ?? '',
        title: gameLesson(data.lessonId)?.title ?? 'Tiết học qua game',
        result: own ? { answered: own.answered, right: own.right, skills: own.skills.map(skill => ({ name: gameSkillName(data.lessonId, skill.code), status: skill.status })) } : null,
      };
    }) });
  }
  const roomId = String(body.roomId || '');
  const room = await roomOfClass(db, roomId, classId);
  if (!room) return void res.status(404).json({ error: 'Không tìm thấy tiết game này trong lớp của em.' });
  if (room.status !== 'open') return void res.status(409).json({ error: 'Thầy cô đã kết thúc tiết này nên em không vào được nữa.' });
  const classRef = db.collection('classes').doc(classId);
  const [classDoc, student] = await Promise.all([classRef.get(), classRef.collection('students').doc(studentId).get()]);
  if (!student.exists) return void res.status(403).json({ error: 'Em không còn trong danh sách lớp này. Em báo thầy cô nhé.' });
  const url = await enterUrl(roomId, room.lessonId, { role: 'student', key: studentKey(room, studentId), alias: gameAlias(String(student.data()?.name || '')) }, classPageUrl(classDoc.data()?.joinCode));
  res.status(200).json({ url });
};

const TEACHER_ACTIONS = new Set(['teacherGameRooms', 'createGameRoom', 'enterGameRoom', 'endGameRoom', 'gameRoomResults', 'gameRoomEntered']);
const STUDENT_ACTIONS = new Set(['studentGameRooms', 'studentEnterGame']);

export const handleGameLessonAction = async (db: Db, body: Body, res: VercelResponse): Promise<boolean> => {
  const action = String(body.action || '');
  const handle = TEACHER_ACTIONS.has(action) ? handleTeacher : STUDENT_ACTIONS.has(action) ? handleStudent : null;
  if (!handle) return false;
  try {
    await handle(db, body, res);
  } catch (error) {
    if (!(error instanceof GameServerError)) throw error;
    res.status(error.status).json({ error: error.message });
  }
  return true;
};
