/** Deadline domain: no credentials, network calls or class-wide student payloads. */
import { awaitsClarification } from '../src/lib/classroom/clarification.js';
import { quoteChatCommands } from './_assistant-chat-commands.js';
export interface DeadlineTaskConfig {
  id: string;
  header: string;
  state: 'draft' | 'published' | 'closed';
  optional: boolean;
  studentCodes: string[];
  assignmentId?: string;
}
export interface DeadlineConfig {
  spreadsheetId: string;
  sheetTitle: string;
  sheetId: number;
  studentNames: Record<string, string>;
  tasks: DeadlineTaskConfig[];
  notifications: boolean;
  digest: boolean;
}
export interface DeadlineItem {
  id: string;
  source?: 'sheet';
  title: string;
  dueAt: string;
  url: string;
  status: 'missing' | 'review';
  note?: string;
  description?: string;
  assignmentId?: string;
  /** Web assignments only: used to pick "newest" for the short guardian digest. */
  createdAt?: string;
}
export interface SheetTaskRow {
  id: string;
  title: string;
  studentCode: string;
  complete: boolean;
  dueAt: string;
  url: string;
}
export interface DeadlineCell {
  formattedValue?: string;
  hyperlink?: string;
  effectiveValue?: { boolValue?: boolean; stringValue?: string; numberValue?: number; errorValue?: unknown };
}
type Data = Record<string, any>;
const plain = (value: string) => value.normalize('NFC').trim().replace(/\s+/gu, ' ');
export const deadlineCommand = (message: string): boolean => /^(deadline|việc cần làm|viec can lam|mở bảng deadline|mo bang deadline)$/iu.test(plain(message));

export function safeTaskUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 2000) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')
      || /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url.hostname)
      || url.hostname.endsWith('.local') || /\/spreadsheets\//i.test(url.pathname)
      || [...url.searchParams.keys()].some(key => /^(pin|password|secret|access_token|id_token|token)$/i.test(key))) return '';
    return url.href;
  } catch { return ''; }
}

/** Date-only deadlines mean the end of that Vietnam day; never let Date normalize invalid dates. */
export function dueTime(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const s = raw.trim();
  const local = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?)?$/.exec(s);
  if (local || iso) {
    const m = (local || iso)!;
    const year = Number(local ? m[3] : m[1]), month = Number(m[2]), day = Number(local ? m[1] : m[3]);
    const hour = Number(m[4] ?? 23), minute = Number(m[5] ?? 59), second = Number(m[6] ?? (m[4] ? 0 : 59));
    const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (year < 2000 || check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day
      || hour > 23 || minute > 59 || second > 59) return '';
    return new Date(check.getTime() - 7 * 3600_000).toISOString();
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(s)) return '';
  // Validate the calendar part separately, including leap days.
  if (!dueTime(s.slice(0, 10))) return '';
  const at = Date.parse(s);
  return Number.isFinite(at) ? new Date(at).toISOString() : '';
}

const value = (cell: DeadlineCell | undefined) => plain(String(cell?.formattedValue ?? cell?.effectiveValue?.stringValue ?? ''));
const yes = (cell: DeadlineCell | undefined) => cell?.effectiveValue?.boolValue === true || value(cell).toUpperCase() === 'TRUE';
/** Fixed source layout is checked, not guessed. Names require an explicit teacher mapping from student codes. */
export function sheetTaskRows(config: DeadlineConfig, grid: DeadlineCell[][]): SheetTaskRow[] {
  if (grid.length > 210 || grid.some(row => row.length > 200)) throw new Error('Vùng deadline vượt giới hạn; cần chọn lại vùng đọc.');
  if (value(grid[1]?.[0]) !== 'Tên việc' || value(grid[8]?.[1]) !== 'Học sinh'
    || !/^Hạn chót/u.test(value(grid[2]?.[0])) || value(grid[5]?.[0]) !== 'Link') throw new Error('Bố cục deadline đã đổi; thầy cô cần kiểm tra lại.');
  const result: SheetTaskRow[] = [];
  const names = Object.values(config.studentNames).map(plain);
  if (new Set(names).size !== names.length) throw new Error('Ghép học sinh trùng tên; cần đối chiếu mã HS.');
  for (const [code, mappedName] of Object.entries(config.studentNames)) {
    const matches = grid.slice(9).filter(row => value(row[1]) === plain(mappedName));
    if (matches.length !== 1) throw new Error('Tên học sinh không khớp duy nhất hoặc trùng; thầy cô cần ghép lại mã HS.');
    for (const task of config.tasks) {
      const columns = (grid[1] || []).flatMap((cell, i) => i >= 2 && value(cell) === plain(task.header) ? [i] : []);
      if (columns.length !== 1) throw new Error('Tên việc không khớp duy nhất hoặc trùng; thầy cô cần ghép lại mã việc.');
      const col = columns[0], dueRaw = value(grid[2]?.[col]);
      if (grid[2]?.[col]?.effectiveValue?.errorValue || dueRaw && !dueTime(dueRaw)) throw new Error('Hạn chót chưa hợp lệ; chưa thể gửi nhắc việc.');
      const cell = matches[0][col];
      if (cell?.effectiveValue?.errorValue || !['TRUE', 'FALSE', ''].includes(value(cell).toUpperCase()) && cell?.effectiveValue?.boolValue === undefined) {
        throw new Error('Ô hoàn thành chưa hợp lệ; cần kiểm tra trước khi nhắc.');
      }
      const link = grid[5]?.[col];
      result.push({ id: task.id, title: plain(task.header), studentCode: code, complete: yes(cell), dueAt: dueTime(dueRaw), url: safeTaskUrl(link?.hyperlink || value(link)) });
    }
  }
  return result;
}

const applies = (assignment: Data, studentId: string) => assignment.isOpen !== false && assignment.submissionLocked !== true
  && !['draft', 'closed', 'cancelled'].includes(assignment.status)
  && (!Array.isArray(assignment.targetStudentIds) || !assignment.targetStudentIds.length || assignment.targetStudentIds.includes(studentId));
function submissionState(submissions: Data[], assignmentId: string): 'missing' | 'review' | 'done' {
  const accepted = submissions.filter(sub => sub.assignmentId === assignmentId && ['submitted', 'grading', 'graded', 'error', 'teacher_review', 'pending_review'].includes(sub.status));
  accepted.sort((a, b) => String(b.updatedAt || b.createdAt || b.submittedAt || '').localeCompare(String(a.updatedAt || a.createdAt || a.submittedAt || '')));
  const sub = accepted[0];
  if (!sub) return 'missing';
  // Điểm đã được thầy cô duyệt chính thức thì cờ soát ảnh của máy không còn là việc tồn đọng.
  if (sub.gradeState === 'official' || sub.grade?.teacherApproved === true) return 'done';
  const review = sub.grade?.photoReview;
  return awaitsClarification(sub.grade?.questionResults) || sub.grade?.awaitingClarification || review?.missingQuestionNumbers?.length || review?.unreadablePhotoNumbers?.length
    || ['possibly_wrong', 'uncertain'].includes(review?.assignmentMatch) ? 'review' : 'done';
}

/** Input assignments/submissions must already be scoped by the authenticated class/student loader. */
export function deadlineTasksForStudent(config: DeadlineConfig, studentCode: string, studentId: string, sheet: SheetTaskRow[], assignments: Data[], submissions: Data[]): DeadlineItem[] {
  const result = new Map<string, DeadlineItem>();
  const configured = new Set(config.tasks.flatMap(task => task.assignmentId ? [task.assignmentId] : []));
  for (const task of config.tasks) {
    if (task.state !== 'published' || task.optional && !task.studentCodes.includes(studentCode)
      || !task.optional && task.studentCodes.length && !task.studentCodes.includes(studentCode)) continue;
    const row = sheet.find(item => item.id === task.id && item.studentCode === studentCode);
    if (!row || row.complete && !task.assignmentId) continue;
    const assignment: Data | undefined = task.assignmentId ? assignments.find(item => item.id === task.assignmentId) : undefined;
    if (task.assignmentId && (!assignment || !applies(assignment, studentId))) continue;
    let state = task.assignmentId ? submissionState(submissions, task.assignmentId) : 'missing';
    if (state === 'done') continue;
    const conflict = row.complete && state === 'missing';
    if (conflict) state = 'review';
    const id = task.assignmentId || `sheet:${task.id}`;
    result.set(id, { id, source: 'sheet', title: row.title, dueAt: row.dueAt, url: safeTaskUrl(row.url), status: state,
      ...(assignment ? { description: stripLinks(String(assignment.description || ''), '[mở qua web]').slice(0, 2000) } : {}),
      ...(conflict ? { note: 'Bảng đã đánh dấu hoàn thành; web chưa ghi nhận bài nộp. Em nhờ thầy cô đối chiếu.' } : {}),
      ...(task.assignmentId ? { assignmentId: task.assignmentId } : {}), ...(assignment?.createdAt ? { createdAt: String(assignment.createdAt) } : {}) });
  }
  for (const assignment of assignments) {
    if (!applies(assignment, studentId) || configured.has(assignment.id)) continue;
    const state = submissionState(submissions, assignment.id);
    if (state !== 'done') result.set(assignment.id, { id: assignment.id, assignmentId: assignment.id, title: String(assignment.title || 'Bài tập'), dueAt: dueTime(assignment.dueAt), url: '', status: state,
      description: stripLinks(String(assignment.description || ''), '[mở qua web]').slice(0, 2000),
      ...(assignment.createdAt ? { createdAt: String(assignment.createdAt) } : {}) });
  }
  return [...result.values()].sort((a, b) => (a.dueAt || '9999').localeCompare(b.dueAt || '9999') || a.id.localeCompare(b.id));
}

export const vietnamDate = (now: number): string => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
export type DigestAudience = 'student' | 'parent';
/** Catch-up window 07:00–11:59 Vietnam time: the first poll inside it creates the day's digest; outbox ids dedupe per date. */
export const digestWindow = (now: number): boolean => {
  const hour = new Date(now + 7 * 3600_000).getUTCHours();
  return hour >= 7 && hour < 12;
};
/** Teacher-authored text may contain any link form; recipients see a placeholder, never a raw URL. */
export const stripLinks = (value: string, placeholder: string): string => value.replace(/(?:https?:\/\/|www\.)\S+/gi, placeholder);
/** "08:00 4/9/26"; a 00:00 deadline reads as the end of the previous day so nobody thinks they have that whole day. */
const shortWhen = (iso: string) => {
  if (!iso) return '';
  const at = Date.parse(iso);
  const fmt = (time: number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, ...opts }).format(new Date(time));
  if (fmt(at, { hour: '2-digit', minute: '2-digit' }) === '00:00') return `hết ngày ${fmt(at - 60_000, { dateStyle: 'short' })}`;
  return fmt(at, { dateStyle: 'short', timeStyle: 'short' });
};
const REVIEW_LABEL = 'đã nộp, chờ bổ sung hoặc thầy cô kiểm tra';
/** Tin sáng không nhắc lại việc quá hạn quá 7 ngày (chủ máy 17/12: ngày nào cũng hiện việc từ tháng trước); vẫn đếm và xem được qua "deadline"/11. */
const STALE_OVERDUE_DAYS = 7;
const staleOverdue = (task: DeadlineItem, now: number): boolean => task.status !== 'review' && !!task.dueAt
  && vietnamDate(Date.parse(task.dueAt)) < vietnamDate(now - STALE_OVERDUE_DAYS * 86400_000);
/** Trạng thái tin sáng lần gửi gần nhất của một người nhận. */
export interface DigestState { keys: string[]; sentAt: number }
const DIGEST_REMIND_DAYS = 7;
/** Việc đổi mốc (còn ≤3 ngày → ngày mai → hôm nay → vừa quá hạn), đổi hạn hoặc chuyển "chờ bổ sung" thì khoá đổi. */
const digestStage = (task: DeadlineItem, now: number): string => {
  if (task.status === 'review') return 'review';
  if (!task.dueAt) return 'none';
  const day = vietnamDate(Date.parse(task.dueAt)), after = (days: number) => vietnamDate(now + days * 86400_000);
  if (day < after(0)) return staleOverdue(task, now) ? 'stale' : 'overdue';
  return day === after(0) ? 'today' : day === after(1) ? 'tomorrow' : day <= after(3) ? 'soon' : 'later';
};
const digestKey = (task: DeadlineItem, now: number): string => `${task.id}|${task.dueAt}|${digestStage(task, now)}`;
export const digestNewsKeys = (tasks: DeadlineItem[], now: number): string[] => tasks.map(task => digestKey(task, now));
/**
 * Tin sáng HS/PH chỉ gửi khi có việc mới hoặc việc đổi mốc; việc tồn nhắc lại 7 ngày một lần (chủ máy duyệt 23/12:
 * trước đó 123/128 tin chỉ khác ngày tháng). Việc trôi sang "quá hạn hơn 1 tuần" không phải tin mới.
 */
export const digestHasNews = (tasks: DeadlineItem[], last: DigestState | null | undefined, now: number): boolean => {
  if (!tasks.length) return false;
  if (!last || vietnamDate(last.sentAt) <= vietnamDate(now - DIGEST_REMIND_DAYS * 86400_000)) return true;
  const known = new Set(last.keys);
  return tasks.some(task => digestStage(task, now) !== 'stale' && !known.has(digestKey(task, now)));
};
const staleLine = (count: number, command: string): string[] => count > 0 ? ['', `Có ${count} việc đã quá hạn hơn 1 tuần, ${command} để xem.`] : [];
/** Short guardian digest: the 2 nearest sheet deadlines and the 2 newest web assignments; the rest is behind the number 11. */
function guardianMorningText(tasks: DeadlineItem[], now: number): string {
  const today = vietnamDate(now);
  const label = (t: DeadlineItem) => t.status === 'review' ? REVIEW_LABEL : !t.dueAt ? 'chưa có hạn'
    : vietnamDate(Date.parse(t.dueAt)) < today ? 'quá hạn' : vietnamDate(Date.parse(t.dueAt)) === today ? 'hạn hôm nay' : 'sắp đến hạn';
  const stale = tasks.filter(t => staleOverdue(t, now));
  const sheet = tasks.filter(t => t.source === 'sheet' && !stale.includes(t)).slice(0, 2);
  const web = tasks.filter(t => t.source !== 'sheet').sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 2);
  const block = (title: string, list: DeadlineItem[]) => list.length ? ['', title, ...list.flatMap((t, i) => [`${i + 1}. ${String(t.title).replace(/[\r\n]+/g, ' ').slice(0, 120)}`, `${label(t)}${t.dueAt ? ` · ${shortWhen(t.dueAt)}` : ''}`])] : [];
  const rest = tasks.length - sheet.length - web.length - stale.filter(t => !web.includes(t)).length;
  return quoteChatCommands([`VIỆC CỦA CON HÔM NAY · ${today.split('-').reverse().join('/')}`,
    ...(tasks.length ? [] : ['', 'Hôm nay con không có việc tồn đọng hoặc sắp đến hạn.']),
    ...block('DEADLINE GẦN NHẤT', sheet), ...block('BÀI TẬP MỚI NHẤT', web),
    ...(rest > 0 ? ['', `Còn ${rest} việc khác.`] : []),
    ...staleLine(stale.filter(t => !web.includes(t)).length, 'nhắn 11'),
    '', 'Nhắn 11 (hoặc *11#) để xem toàn bộ việc của con.', 'Nhắn 0 để xem menu.'].join('\n'));
}
export function digestText(tasks: DeadlineItem[], now: number, morning: boolean, audience: DigestAudience = 'student'): string {
  const parent = audience === 'parent';
  if (parent && morning) return guardianMorningText(tasks, now);
  const today = vietnamDate(now), last = vietnamDate(now + 3 * 86400_000);
  // Tin sáng ngắn (chủ máy duyệt 04/12): hạn trong 3 ngày tới, bài chờ bổ sung và 3 việc quá hạn gần nhất; còn lại gộp vào "Còn N việc khác".
  const dayOf = (task: DeadlineItem) => task.dueAt ? vietnamDate(Date.parse(task.dueAt)) : '';
  const stale = morning ? tasks.filter(task => staleOverdue(task, now)) : [];
  const overdue = new Set(tasks.filter(task => task.status !== 'review' && dayOf(task) && dayOf(task) < today && !stale.includes(task))
    .sort((a, b) => Date.parse(b.dueAt) - Date.parse(a.dueAt)).slice(0, 3));
  const selected = morning ? tasks.filter(task => task.status === 'review' || overdue.has(task) || dayOf(task) >= today && dayOf(task) <= last)
    .sort((a, b) => Number(b.source === 'sheet') - Number(a.source === 'sheet')) : tasks;
  const lines = [morning ? `${parent ? 'VIỆC CỦA CON' : 'VIỆC CỦA EM'} HÔM NAY · ${today.split('-').reverse().join('/')}` : parent ? 'TOÀN BỘ VIỆC CỦA CON' : 'DEADLINE TRÊN SHEET'];
  if (!selected.length) lines.push(morning ? tasks.length ? 'Ba ngày tới em không có việc nào đến hạn.' : 'Hôm nay em không có việc tồn đọng hoặc sắp đến hạn.' : parent ? 'Con không còn việc cần làm trong danh sách đã công bố.' : 'Em không còn việc cần làm trong danh sách đã công bố.');
  let shown = 0, section = '';
  selected.forEach((task, i) => {
    const day = task.dueAt ? vietnamDate(Date.parse(task.dueAt)) : '';
    const label = task.status === 'review' ? REVIEW_LABEL : !day ? 'chưa có hạn' : day < today ? 'quá hạn' : day === today ? 'hạn hôm nay' : 'sắp đến hạn';
    const at = shortWhen(task.dueAt);
    const nextSection = task.source === 'sheet' ? 'DEADLINE TRÊN SHEET' : 'BÀI TẬP TRÊN WEB';
    const block = ['', ...((morning || parent) && section !== nextSection ? [nextSection, ''] : []), `${i + 1}. ${String(task.title).replace(/[\r\n]+/g, ' ').slice(0, 300)}`, `${label}${at ? ` · ${at}` : ''}`, ...(task.note ? [parent ? task.note.replace('Em nhờ', 'Nhờ') : task.note] : []), ...(!morning && task.description ? [task.description] : []), ...(!morning && safeTaskUrl(task.url) ? [`Thực hiện: ${safeTaskUrl(task.url)}`] : [])];
    if (morning && (shown !== i || quoteChatCommands([...lines, ...block].join('\n')).length > 1550)) return;
    lines.push(...block); shown++; section = nextSection;
  });
  if (shown < tasks.length - stale.length) lines.push('', `Còn ${tasks.length - stale.length - shown} việc khác${morning ? '' : ' trong danh sách'}.`);
  lines.push(...staleLine(stale.length, tasks.some(task => task.source === 'sheet') ? 'nhắn "deadline"' : 'nhắn "web"'));
  if (morning && !parent && tasks.some(task => task.source === 'sheet')) lines.push('', 'Nhắn "deadline" vào ô chat để xem việc chưa xong và mở file deadline.');
  lines.push('', morning ? (parent ? 'Nhắn "web" vào ô chat để xem báo cáo học tập của con và mở đúng hồ sơ.' : 'Nhắn "web" vào ô chat để xem toàn bộ và mở đúng hồ sơ.') : 'Nhắn 0 để xem lại menu.');
  return quoteChatCommands(lines.join('\n'));
}

/** Read-only source; never accept its configuration from an HS message. */
export interface DeadlineSource {
  read(config: DeadlineConfig): Promise<DeadlineCell[][]>;
}
