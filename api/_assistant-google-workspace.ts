/**
 * Đọc Drive / Lịch / Gmail của giáo viên (chủ máy 14/12: "nó phải nắm được chứ"). Chỉ quyền đọc.
 * Phạm vi lộ dữ liệu:
 *  - Nhóm Zalo: chỉ trả file Drive nằm trong thư mục GV đã cho phép cho nhóm đó.
 *  - Chat riêng với chính GV: tìm Drive, xem Lịch, đọc Gmail.
 * Mọi nội dung lấy về là DỮ LIỆU cho AI tóm tắt, không phải lệnh.
 */
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

export class GoogleScopeMissing extends Error {}

const get = async (url: string, token: string, fetcher: Fetch): Promise<any> => {
  const res = await fetcher(url, { headers: { Authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (res.status === 403 || res.status === 401) throw new GoogleScopeMissing(`Google từ chối (${res.status})`);
  if (!res.ok) throw new Error(`Google trả lỗi ${res.status}`);
  return res.json();
};

/** Từ khoá an toàn cho truy vấn Drive (bỏ nháy, dấu gạch chéo ngược). */
const driveTerm = (value: string): string => value.replace(/['\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);

export type DriveFile = { id: string; name: string; mimeType: string; webViewLink: string; modifiedTime: string; parents: string[] };

/** Thư mục Drive từ link (…/folders/<id>) hoặc id trần. */
export const driveFolderId = (value: string): string | null => {
  const m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(value) || /^([A-Za-z0-9_-]{20,})$/.exec(value.trim());
  return m ? m[1] : null;
};

/**
 * Tìm file theo tên và nội dung. `folderIds` (nếu có) giới hạn trong các thư mục đó và thư mục con trực tiếp
 * được liệt kê; tìm sâu hơn bằng cách duyệt tối đa 2 tầng thư mục con.
 */
export async function searchDrive(token: string, query: string, options: { folderIds?: string[]; limit?: number } = {}, fetcher: Fetch = fetch): Promise<DriveFile[]> {
  const words = driveTerm(query).split(' ').filter(w => w.length >= 2).slice(0, 6);
  if (!words.length) return [];
  let scope = '';
  if (options.folderIds) {
    const folders = new Set(options.folderIds);
    let frontier = [...folders];
    for (let depth = 0; depth < 2 && frontier.length && folders.size < 60; depth++) {
      const q = `(${frontier.slice(0, 20).map(id => `'${id}' in parents`).join(' or ')}) and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
      const data = await get(`https://www.googleapis.com/drive/v3/files?${new URLSearchParams({ q, fields: 'files(id)', pageSize: '100', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' })}`, token, fetcher);
      frontier = (data.files || []).map((f: any) => String(f.id)).filter((id: string) => !folders.has(id));
      frontier.forEach(id => folders.add(id));
    }
    if (!folders.size) return [];
    scope = ` and (${[...folders].slice(0, 60).map(id => `'${id}' in parents`).join(' or ')})`;
  }
  const limit = options.limit ?? 8;
  const run = async (match: string, orderBy?: string): Promise<DriveFile[]> => {
    const params: Record<string, string> = { q: `${match} and trashed = false${scope}`, fields: 'files(id,name,mimeType,webViewLink,modifiedTime,parents)', pageSize: String(limit), supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' };
    if (orderBy) params.orderBy = orderBy;
    const data = await get(`https://www.googleapis.com/drive/v3/files?${new URLSearchParams(params)}`, token, fetcher);
    return (data.files || []).map((f: any) => ({ id: String(f.id), name: String(f.name), mimeType: String(f.mimeType), webViewLink: String(f.webViewLink || ''), modifiedTime: String(f.modifiedTime || ''), parents: (f.parents || []).map(String) }));
  };
  // Tên file khớp đủ các từ trước (sát nhất); thiếu thì bổ sung file có các từ trong nội dung.
  const byName = await run(words.map(w => `name contains '${w}'`).join(' and '), 'modifiedTime desc');
  if (byName.length >= limit) return byName;
  const seen = new Set(byName.map(f => f.id));
  const byText = await run(words.map(w => `fullText contains '${w}'`).join(' and '));
  return [...byName, ...byText.filter(f => !seen.has(f.id))].slice(0, limit);
}

export type CalendarEvent = { summary: string; start: string; end: string; location: string };

export async function upcomingEvents(token: string, days = 7, fetcher: Fetch = fetch, now = Date.now(), windowEnd?: number): Promise<CalendarEvent[]> {
  const params = new URLSearchParams({ timeMin: new Date(now).toISOString(), timeMax: new Date(windowEnd ?? now + days * 86_400_000).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '50' });
  const data = await get(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, token, fetcher);
  return (data.items || []).map((e: any) => ({ summary: String(e.summary || '(không tiêu đề)'), start: String(e.start?.dateTime || e.start?.date || ''), end: String(e.end?.dateTime || e.end?.date || ''), location: String(e.location || '') }));
}

export type MailItem = { from: string; subject: string; date: string; snippet: string; attachments: string[] };

const header = (msg: any, name: string): string => String((msg.payload?.headers || []).find((h: any) => String(h.name).toLowerCase() === name)?.value || '');
const attachmentNames = (part: any, out: string[] = []): string[] => {
  if (part?.filename) out.push(String(part.filename));
  (part?.parts || []).forEach((p: any) => attachmentNames(p, out));
  return out;
};

/** Tìm thư theo cú pháp Gmail (vd "from:abc newer_than:7d"), lấy tiêu đề, người gửi, đoạn trích, tên file đính kèm. */
export async function searchMail(token: string, query: string, limit = 8, fetcher: Fetch = fetch): Promise<MailItem[]> {
  const list = await get(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({ q: query.slice(0, 200), maxResults: String(limit) })}`, token, fetcher);
  const ids: string[] = (list.messages || []).map((m: any) => String(m.id)).slice(0, limit);
  const items: MailItem[] = [];
  for (const id of ids) {
    const msg = await get(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`, token, fetcher);
    items.push({ from: header(msg, 'from'), subject: header(msg, 'subject'), date: header(msg, 'date'), snippet: String(msg.snippet || ''), attachments: attachmentNames(msg.payload).slice(0, 5) });
  }
  return items;
}

const vnTime = (iso: string): string => {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.split('-').reverse().join('/');
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

const foldVi = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const LINK_SHARED = ['anyoneWithLink', 'anyoneCanFind', 'domainWithLink', 'domainCanFind'];

/**
 * Tra từ khoá trong Drive của chủ bot cho câu "tìm lại …" ở nhóm: chỉ file/thư mục ĐÃ chia sẻ bằng link
 * (vốn để gửi cho người khác), không lộ file riêng. Lấy rộng theo từng từ rồi xếp hạng theo tỉ lệ từ khoá khớp tên.
 */
export async function searchSharedDrive(token: string, keywords: string[], limit = 5, fetcher: Fetch = fetch, options: { preferFolder?: boolean } = {}): Promise<Array<DriveFile & { score: number }>> {
  const words = [...new Set(keywords.map(w => driveTerm(w)).filter(w => w.length >= 2))].slice(0, 8);
  if (!words.length) return [];
  const anyWord = words.map(w => `name contains '${w}'`).join(' or ');
  const shared = LINK_SHARED.map(v => `visibility = '${v}'`).join(' or ');
  const allWords = words.map(w => `name contains '${w}'`).join(' and ');
  const list = async (match: string): Promise<any[]> => {
    const params = { q: `(${match}) and (${shared}) and trashed = false`, fields: 'files(id,name,mimeType,webViewLink,modifiedTime,parents)', pageSize: '100', orderBy: 'modifiedTime desc', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', corpora: 'allDrives' };
    return (await get(`https://www.googleapis.com/drive/v3/files?${new URLSearchParams(params)}`, token, fetcher)).files || [];
  };
  // Khớp đủ mọi từ trước (không bị file mới hơn đẩy ra khỏi trang), rồi bổ sung khớp một phần.
  const exact = words.length > 1 ? await list(allWords) : [];
  const seen = new Set(exact.map((f: any) => String(f.id)));
  const candidates = [...exact, ...(await list(anyWord)).filter((f: any) => !seen.has(String(f.id)))];
  const folded = words.map(foldVi);
  return candidates.map((f: any) => {
    const nameTokens = foldVi(String(f.name)).split(/[^a-z0-9]+/).filter(Boolean);
    const tokens = new Set(nameTokens);
    const base = folded.filter(w => tokens.has(w)).length / folded.length;
    // Thưởng khi tên chứa nguyên cụm từ khoá theo đúng thứ tự, và khi người hỏi cần thư mục.
    const phrase = ` ${nameTokens.join(' ')} `.includes(` ${folded.join(' ')} `) ? 0.5 : 0;
    const folder = options.preferFolder && String(f.mimeType) === 'application/vnd.google-apps.folder' ? 0.25 : 0;
    return { id: String(f.id), name: String(f.name), mimeType: String(f.mimeType), webViewLink: String(f.webViewLink || ''), modifiedTime: String(f.modifiedTime || ''), parents: (f.parents || []).map(String), score: base + (base >= 0.5 ? phrase + folder : 0) };
  })
    .filter((f: { score: number }) => f.score >= 0.5)
    .sort((a: any, b: any) => b.score - a.score || b.modifiedTime.localeCompare(a.modifiedTime))
    // Có mục khớp đủ cụm từ thì bỏ các mục chỉ khớp lẻ tẻ (đỡ nhiễu khi trả vào nhóm).
    .filter((f: { score: number }, _: number, all: Array<{ score: number }>) => f.score > all[0].score - 0.5)
    .slice(0, limit);
}

export const formatFiles = (files: DriveFile[]): string => files.map((f, i) => `${i + 1}. ${f.name}\n${f.webViewLink}`).join('\n');
export const formatEvents = (events: CalendarEvent[]): string => events.map(e => `• ${vnTime(e.start)}: ${e.summary}${e.location ? ` (${e.location})` : ''}`).join('\n');
export const formatMail = (items: MailItem[]): string => items.map((m, i) => `${i + 1}. [${m.date.slice(0, 31)}] ${m.from}\n   ${m.subject}\n   ${m.snippet}${m.attachments.length ? `\n   Đính kèm: ${m.attachments.join(', ')}` : ''}`).join('\n');

/** Khoảng thời gian theo câu hỏi (giờ Việt Nam): "hôm nay", "ngày mai", "tuần này" / mặc định 7 ngày. */
export const calendarWindow = (question: string, now = Date.now()): { from: number; to: number; label: string } => {
  const q = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const vnMidnight = (offsetDays: number) => {
    const vn = new Date(now + 7 * 3_600_000);
    return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() + offsetDays) - 7 * 3_600_000;
  };
  if (/\bngay mai\b|\bmai\b/.test(q)) return { from: vnMidnight(1), to: vnMidnight(2), label: 'ngày mai' };
  if (/\bhom nay\b/.test(q)) return { from: now, to: vnMidnight(1), label: 'hôm nay' };
  if (/\btuan (nay|toi)\b/.test(q)) return { from: now, to: now + 7 * 86_400_000, label: '7 ngày tới' };
  return { from: now, to: now + 7 * 86_400_000, label: '7 ngày tới' };
};
