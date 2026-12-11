import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { decryptGoogleEditPayload, encryptGoogleEditPayload } from './_assistant-google-oauth.js';

export type GoogleEditActor = { uid: string; botId: string; chatId: string; senderId: string };
export type GoogleEdit = { kind: 'documentAppend'; fileId: string; text: string }
  | { kind: 'documentReplace'; fileId: string; find: string; text: string }
  | { kind: 'sheetUpdate'; fileId: string; range: string; values: string[][] };
type TokenProvider = (uid: string) => Promise<string>;
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
export type GoogleEditResult = 'sent' | 'unchanged' | 'rejected' | 'unknown' | 'conflict';
export class PendingGoogleEditOutcome extends Error {}
const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
const refFor = (db: Firestore, actor: GoogleEditActor) => db.collection('assistantGoogleEdits').doc(hash(JSON.stringify([actor.botId, actor.chatId, actor.senderId])));

function validateEdit(edit: GoogleEdit): void {
  if (!edit || !/^[A-Za-z0-9_-]{20,200}$/.test(edit.fileId)) throw new Error('Invalid file');
  if (JSON.stringify(edit).length > 1000) throw new Error('Edit preview is too long');
  if (edit.kind === 'documentAppend' || edit.kind === 'documentReplace') {
    if (typeof edit.text !== 'string' || edit.text.length > 1200 || (edit.kind === 'documentAppend' && !edit.text)) throw new Error('Invalid text');
    if (edit.kind === 'documentReplace' && (typeof edit.find !== 'string' || !edit.find || edit.find.length > 500)) throw new Error('Invalid replacement');
    return;
  }
  if (edit.kind !== 'sheetUpdate' || typeof edit.range !== 'string' || !/^[^!\r\n]{1,100}![A-Z]{1,3}[1-9]\d{0,6}(?::[A-Z]{1,3}[1-9]\d{0,6})?$/.test(edit.range) || !Array.isArray(edit.values) || edit.values.length < 1 || edit.values.length > 20 || edit.values.some(row => !Array.isArray(row) || row.length < 1 || row.length > 20 || row.some(value => typeof value !== 'string' || value.length > 300))) throw new Error('Invalid sheet update');
  const cells = edit.range.split('!')[1].split(':');
  const coords = (cell: string) => { const parts = /^([A-Z]+)(\d+)$/.exec(cell)!; return [Number(parts[2]), [...parts[1]].reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0)]; };
  const [row1, col1] = coords(cells[0]), [row2, col2] = coords(cells[1] || cells[0]);
  if (row2 - row1 + 1 !== edit.values.length || edit.values.some(row => col2 - col1 + 1 !== row.length)) throw new Error('Giá trị chưa khớp kích thước vùng chọn');
}

const sheetSnapshot = async (edit: Extract<GoogleEdit, { kind: 'sheetUpdate' }>, token: string, fetcher: Fetch): Promise<string> => {
  const result = await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${edit.fileId}/values/${encodeURIComponent(edit.range)}?valueRenderOption=FORMULA`, { headers: { Authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!result.ok) throw new Error('Không đọc được vùng Sheets');
  const data = await result.json();
  if (typeof data.range !== 'string' || (data.values !== undefined && !Array.isArray(data.values))) throw new Error('Vùng Sheets không hợp lệ');
  return hash(JSON.stringify([data.range, data.values || []]));
};

const staleExecution = (item: Record<string, any> | undefined): boolean => item?.status === 'executing' && Number(item.executionStartedAt) > 0 && Date.now() - Number(item.executionStartedAt) > 120_000;

export async function acknowledgeGoogleEdit(db: Firestore, actor: GoogleEditActor, code: string): Promise<void> {
  const ref = refFor(db, actor);
  await db.runTransaction(async tx => {
    const item = (await tx.get(ref)).data();
    if (!item || !(item.status === 'unknown' || staleExecution(item)) || item.actor?.uid !== actor.uid || item.codeHash !== hash(code)) throw new Error('Không có yêu cầu cần đối chiếu');
    tx.set(ref, { status: 'checked', finishedAt: Date.now() });
  });
}

export async function planGoogleEdit(question: string, link: string, call: (system: string, user: string, signal?: AbortSignal) => Promise<string>): Promise<GoogleEdit> {
  const url = new URL(link);
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' || url.username || url.password) throw new Error('Invalid Google document URL');
  const match = /^\/(document|spreadsheets)\/d\/([A-Za-z0-9_-]{20,200})(?:\/|$)/.exec(url.pathname);
  if (!match) throw new Error('Invalid Google document URL');
  const instruction = 'Chuyển yêu cầu thành đúng một JSON, không markdown. Google Docs chỉ hỗ trợ {"kind":"documentAppend","text":"..."} hoặc {"kind":"documentReplace","find":"...","text":"..."}. Google Sheets chỉ hỗ trợ {"kind":"sheetUpdate","range":"Sheet1!A1","values":[["..."]]}. Không tự đoán nội dung chưa được yêu cầu. Nếu không đủ thông tin trả {}.';
  const raw = await call(instruction, question, AbortSignal.timeout(30_000));
  const parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')) as Record<string, unknown>;
  let edit: GoogleEdit;
  if (match[1] === 'document' && parsed.kind === 'documentAppend') edit = { kind: 'documentAppend', fileId: match[2], text: parsed.text as string };
  else if (match[1] === 'document' && parsed.kind === 'documentReplace') edit = { kind: 'documentReplace', fileId: match[2], find: parsed.find as string, text: parsed.text as string };
  else if (match[1] === 'spreadsheets' && parsed.kind === 'sheetUpdate') edit = { kind: 'sheetUpdate', fileId: match[2], range: parsed.range as string, values: parsed.values as string[][] };
  else throw new Error('Yêu cầu chưa đủ thông tin');
  validateEdit(edit);
  return edit;
}

export async function prepareGoogleEdit(db: Firestore, actor: GoogleEditActor, edit: GoogleEdit, token: TokenProvider, fetcher: Fetch = fetch): Promise<{ code: string; text: string }> {
  validateEdit(edit);
  let revision = '';
  let title = 'Google Sheets';
  if (edit.kind === 'sheetUpdate') revision = await sheetSnapshot(edit, await token(actor.uid), fetcher);
  else {
    const result = await fetcher(`https://docs.googleapis.com/v1/documents/${edit.fileId}?fields=title,revisionId`, { headers: { Authorization: `Bearer ${await token(actor.uid)}` }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
    const data = await result.json();
    if (!result.ok || typeof data.revisionId !== 'string' || !data.revisionId) throw new Error('Không đọc được tài liệu');
    revision = data.revisionId;
    title = String(data.title || 'Google Docs').replace(/[\r\n]+/g, ' ').slice(0, 100);
  }
  const code = crypto.randomBytes(5).toString('hex');
  const payload = { actor, edit, revision };
  const ref = refFor(db, actor);
  await db.runTransaction(async tx => {
    const existing = (await tx.get(ref)).data();
    if (existing?.status === 'unknown' || staleExecution(existing)) throw new PendingGoogleEditOutcome('Yêu cầu trước chưa rõ kết quả. Kiểm tra tài liệu rồi nhắn “đã kiểm tra” kèm mã xác nhận cũ.');
    if (existing?.status === 'executing') throw new Error('Đang thực hiện thay đổi trước');
    const expiresAt = Date.now() + 10 * 60_000;
    tx.set(ref, { actor, payload: encryptGoogleEditPayload(JSON.stringify(payload), `${ref.id}:${hash(code)}`), digest: hash(JSON.stringify(payload)), codeHash: hash(code), status: 'pending', expiresAt, ttlAt: new Date(expiresAt) });
  });
  const detail = edit.kind === 'documentAppend' ? `Thêm vào cuối: ${edit.text}` : edit.kind === 'documentReplace' ? `Thay mọi chỗ khớp chính xác: ${edit.find}\nBằng: ${edit.text}` : `Ghi đè vùng ${edit.range} bằng ${JSON.stringify(edit.values)}. Nếu người khác sửa đồng thời, thay đổi đó có thể bị ghi đè.`;
  const type = edit.kind === 'sheetUpdate' ? 'spreadsheets' : 'document';
  return { code, text: `${title}\nhttps://docs.google.com/${type}/d/${edit.fileId}/edit\n${detail}\nNhắn @bot xác nhận ${code} trong 10 phút để thực hiện.` };
}

export async function confirmGoogleEdit(db: Firestore, actor: GoogleEditActor, code: string, token: TokenProvider, fetcher: Fetch = fetch): Promise<GoogleEditResult> {
  const ref = refFor(db, actor);
  const value = await db.runTransaction(async tx => {
    const item = (await tx.get(ref)).data();
    if (!item || item.status !== 'pending' || item.expiresAt <= Date.now() || item.codeHash !== hash(code) || item.actor.uid !== actor.uid || item.actor.senderId !== actor.senderId || item.actor.botId !== actor.botId || item.actor.chatId !== actor.chatId) throw new Error('Xác nhận không hợp lệ');
    const payload = JSON.parse(decryptGoogleEditPayload(item.payload, `${ref.id}:${item.codeHash}`)) as { actor: GoogleEditActor; edit: GoogleEdit; revision: string };
    validateEdit(payload.edit);
    if (item.digest !== hash(JSON.stringify(payload)) || JSON.stringify(payload.actor) !== JSON.stringify(actor)) throw new Error('Nội dung đã thay đổi');
    const { ttlAt: _ttlAt, ...withoutTtl } = item;
    tx.set(ref, { ...withoutTtl, status: 'executing', executionStartedAt: Date.now() });
    return payload as { actor: GoogleEditActor; edit: GoogleEdit; revision: string };
  });
  let result: GoogleEditResult = 'rejected';
  try {
    const access = await token(actor.uid);
    const edit = value.edit;
    if (edit.kind === 'sheetUpdate' && await sheetSnapshot(edit, access, fetcher) !== value.revision) {
      result = 'conflict';
      throw new Error('Vùng Sheets đã thay đổi');
    }
    const url = edit.kind === 'sheetUpdate' ? `https://sheets.googleapis.com/v4/spreadsheets/${edit.fileId}/values:batchUpdate` : `https://docs.googleapis.com/v1/documents/${edit.fileId}:batchUpdate`;
    const body = edit.kind === 'sheetUpdate' ? { valueInputOption: 'USER_ENTERED', data: [{ range: edit.range, values: edit.values }] } : {
      writeControl: { requiredRevisionId: value.revision },
      requests: [edit.kind === 'documentAppend' ? { insertText: { endOfSegmentLocation: {}, text: edit.text } } : { replaceAllText: { containsText: { text: edit.find, matchCase: true }, replaceText: edit.text } }],
    };
    result = 'unknown';
    const response = await fetcher(url, { method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
    result = response.ok ? 'sent' : response.status >= 400 && response.status < 500 ? 'rejected' : 'unknown';
    if (response.ok && edit.kind === 'documentReplace') {
      const reply = await response.json();
      const count = reply?.replies?.[0]?.replaceAllText?.occurrencesChanged;
      result = count === 0 ? 'unchanged' : Number.isInteger(count) && count > 0 ? 'sent' : 'unknown';
    }
  } catch { /* A lost response must never trigger an automatic retry. */ }
  await db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data();
    if (current?.status === 'executing' && current.codeHash === hash(code)) tx.set(ref, { status: result, finishedAt: Date.now(), ...(result === 'unknown' ? { actor, codeHash: current.codeHash } : {}) });
  }).catch(() => undefined);
  return result;
}
