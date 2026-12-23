import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { answerGroupQuestion, answerGroupWithDocument, splitGroupGeometry, splitGroupMood, stripMarkdown, PH_CHAT_MODEL, vilaoCaller, type GroupMood } from './_assistant-ph-hs-chat.js';
import { fetchPhotoBuffer, solveGroupImage } from './_assistant-ph-hs-image-solve.js';
import { attachmentFailureReply, readAttachment, type AttachmentRef } from './_assistant-zalo-attachment.js';
import { drainGroupQueue, enqueueGroupMessage, groupQueueId, isPrivateGroupQuestion, privateGroupReply, requestedFileFormat, type GroupConversationTurn, type GroupQueueMessage, type GroupQueueReceipt } from './_assistant-zalo-group-queue.js';
import { sendSticker, sendTyping, splitZaloMessage } from './_assistant-zalo-send.js';
import { buildGroupArtifact, sendGroupArtifact, type GroupArtifact } from './_assistant-zalo-artifact.js';
import { renderMathAnswerPng } from './_assistant-math-image.js';
import { geometrySvg } from './_assistant-geometry-svg.js';
import { latexToUnicodeMath } from './_assistant-math-text.js';
import { generateGroupImage, requestedAiImage } from './_assistant-zalo-ai-image.js';
import { classifyGroupIntent, clarifyReply, worthClassifying } from './_assistant-zalo-intent.js';
import { claimGroupJob, runGroupJob, sweepInterruptedJobs, teacherOnlyReply, type GroupJob } from './_assistant-zalo-jobs.js';
import { allowGroupDriveFolder, findKeywords, findQuery, formatMemory, groupDriveFolders, rememberGroupItem, searchGroupMemory } from './_assistant-zalo-memory.js';
import { DRIVE_SCOPE, driveFolderId, formatFiles, searchDrive, searchSharedDrive } from './_assistant-google-workspace.js';
import { googleGrantedScopes } from './_assistant-google-oauth.js';
import { teacherGoogleAnswer } from './_assistant-zalo-teacher-google.js';
import { resolveChannelActor } from './_assistant-auth.js';
import { googleAccessToken } from './_assistant-google-oauth.js';
import { acknowledgeGoogleEdit, confirmGoogleEdit, describeSheet, PendingGoogleEditOutcome, planGoogleEdit, prepareGoogleEdit } from './_assistant-google-edit.js';
import { mergeExamSourceText } from '../src/lib/examTemplateContract.js';

const groupBusyReply = 'Mình đang xử lý nhiều câu hỏi trong nhóm. Bạn gửi lại sau ít phút nhé!';
const aiBusyReply = 'Mình chưa xử lý được câu này vì dịch vụ AI đang bận. Bạn thử lại sau ít phút nhé!';
const ORIGIN = 'https://bot-api.zaloplatforms.com';
const ARTIFACT_PREFIX = '\u0001artifact:';
const ARTIFACT_MARK = /^\u0001artifact:(docx|pdf|xlsx)\n/;
const wantsGeometry = (question: string): boolean => /\b(?:ve|draw)\b.{0,80}\b(?:hinh|do thi|bieu do|chop|lang tru|hinh tru|hinh non|hinh cau)\b/.test(question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase());
const wantsFigure = (question: string): boolean => wantsGeometry(question) || isGeometryProblem(question);
const AI_IMAGE_READY = '\u0001aiimage\n';
const JOB_READY = '\u0001job\n';
const fold = (value: string): string => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
/** Bài hình học (chủ máy 11/12: bài hình phải có hình + lời giải dạng ảnh) — bật quy tắc vẽ hình cho AI. */
export const isGeometryProblem = (question: string): boolean => /\b(?:tam giac|tu giac|hinh vuong|hinh chu nhat|hinh thoi|hinh binh hanh|hinh thang|duong tron|nua duong tron|tiep tuyen|hinh chop|lang tru|hinh hop|hinh lap phuong|duong cao|trung tuyen|phan giac|trung truc|noi tiep|vuong goc|song song)\b/.test(fold(question));
/** Zalo không hiện markdown/LaTeX: bỏ dấu in đậm, đổi công thức sang ký hiệu đọc được (file Word/PDF/ảnh vẫn dựng công thức chuẩn). */
const chatText = (text: string): string => stripMarkdown(latexToUnicodeMath(text)).replace(/\n{3,}/g, '\n\n').trim();
const FORMULA = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|(?<!\\)\$([^$\n]+?)(?<!\\)\$|\\\(([\s\S]+?)\\\)/g;
/**
 * Gửi ảnh thay chữ khi chữ sẽ dài và vỡ công thức (chủ máy 11/12): có công thức đứng riêng dòng,
 * từ 3 công thức trở lên, hoặc công thức xếp tầng (phân số, căn, tích phân, hệ, vectơ, góc...).
 * Phép tính đơn giản (một hai công thức phẳng) vẫn gửi chữ.
 */
export const needsMathImage = (text: string): boolean => {
  const found = [...String(text || '').matchAll(FORMULA)];
  if (!found.length) return false;
  if (found.some(m => m[1] !== undefined || m[2] !== undefined)) return true;
  if (found.length >= 3) return true;
  return found.some(m => /\\(?:d?frac|tfrac|sqrt|int|lim|sum|prod|begin|overrightarrow|vec|widehat|hat|overline|binom|log_|cases)/.test(m[0]));
};
/** Tên file theo nội dung câu hỏi (bỏ phần "tạo file pdf…"), thay cho "Tai_lieu". */
export const artifactTitle = (question: string, format: string): string => {
  const cleaned = question.replace(/\b(?:tạo|làm|xuất|soạn|gửi|chuyển)\b|\b(?:file|tệp|word|docx|excel|xlsx|pdf)\b|\b(?:giúp|giùm|cho|mình|tôi|em|nhé|nha)\b|[:,.!?]/giu, ' ')
    .replace(/\s+/g, ' ').trim();
  return (cleaned || (format === 'xlsx' ? 'Bang tinh' : 'Tai lieu')).slice(0, 60);
};
const markArtifact = (message: GroupQueueMessage, answer: string, format = requestedFileFormat(message.question)): string =>
  format ? `${ARTIFACT_PREFIX}${format}\n${answer}` : answer;

/* ---------------- Dòng trích câu hỏi ---------------- */

/**
 * Zalo Bot chưa có trả lời trích dẫn/tag thật (đã thử 7 kiểu tham số ngày 10/12, đều bị bỏ qua).
 * Thay bằng dòng đầu "↩️ Tên: câu hỏi" (tên đậm xanh, câu hỏi nghiêng) để nhóm biết bot trả lời ai, câu nào.
 */
export const buildQuoteHeader = (senderName: string, question: string, fallback: string): { text: string; styles: Array<{ start: number; len: number; st: string[] }> } => {
  const name = senderName.trim() || 'Bạn';
  const oneLine = question.replace(/\s+/g, ' ').trim() || fallback;
  const q = oneLine.length > 90 ? `${oneLine.slice(0, 89)}…` : oneLine;
  const lead = '↩️ ';
  const head = `${lead}${name}: `;
  return {
    text: `${head}${q}`,
    styles: [
      { start: lead.length, len: name.length, st: ['b', 'c_15a85f'] },
      { start: head.length, len: q.length, st: ['i', 'f_13'] },
    ],
  };
};

type Post = (body: Record<string, unknown>) => Promise<GroupQueueReceipt>;
const zaloPost = (token: string): Post => async body => {
  try {
    const response = await fetch(`${ORIGIN}/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.ok === true) return 'sent';
    if (response.status >= 400 && response.status < 500 || response.ok && result?.ok === false) return 'rejected';
    return 'unknown';
  } catch { return 'unknown'; }
};

/** Gửi câu trả lời có dòng trích. Kết quả theo tin ĐẦU (tin chứa câu trả lời chính); phần dư gửi tiếp, lỗi phần dư không làm lặp tin đầu. */
export const sendQuotedReply = async (post: Post, chatId: string, message: GroupQueueMessage, body: string): Promise<GroupQueueReceipt> => {
  const fallback = message.kind === 'image' ? '[gửi ảnh]' : message.attachment ? `[gửi ${message.attachment.kind === 'link' ? 'link' : 'file'}: ${message.attachment.name || 'không tên'}]` : '[nhắc bot]';
  const header = buildQuoteHeader(message.senderName, message.question, fallback);
  const parts = splitZaloMessage(body, 1950 - header.text.length);
  const [first = '', ...rest] = parts;
  const receipt = await post({ chat_id: chatId, text: `${header.text}\n\n${first}`, text_styles: header.styles });
  if (receipt !== 'sent') return receipt;
  for (const part of rest) await post({ chat_id: chatId, text: part });
  return 'sent';
};

/* ---------------- Sticker ---------------- */

/** Bộ "Zapy Vui Vẻ" (stickers.zaloapp.com, miễn phí). Mỗi sticker tính 1 tin vào hạn mức tháng của bot. */
export const GROUP_STICKERS: Partial<Record<GroupMood, string>> = {
  chao: '6075a81795527c0c2543', // Xin chào
  khen: 'a96a6d08504db913e05c', // Được đó
  xong: '2b4aec28d16d3833617c', // Done
  cam_on: '2005fc67c122287c7133', // Cảm ơn nha
  de_tui: '6fb9b2db8f9e66c03f8f', // Để tui
  xin_anh: 'a09661f45cb1b5efeca0', // Xin ảnh đi
};
/** Tối đa 1 sticker / nhóm / 10 phút để không loãng nhóm và giữ hạn mức tin. */
export const STICKER_GAP_MS = 10 * 60_000;

const maybeSticker = async (db: Firestore, queueId: string, token: string, chatId: string, mood: GroupMood, now = Date.now()): Promise<void> => {
  const sticker = GROUP_STICKERS[mood];
  if (!sticker) return;
  // Tài liệu riêng: tài liệu hàng đợi bị ghi đè toàn bộ mỗi lần xếp câu mới, mốc sticker đặt ở đó sẽ mất.
  const ref = db.collection('assistantZaloGroupMeta').doc(queueId);
  const allowed = await db.runTransaction(async tx => {
    const last = Number((await tx.get(ref)).data()?.lastStickerAt || 0);
    if (now - last < STICKER_GAP_MS) return false;
    tx.set(ref, { lastStickerAt: now }, { merge: true });
    return true;
  }).catch(() => false);
  if (allowed) await sendSticker(token, chatId, sticker);
};

/* ---------------- Nhớ file/ảnh vừa gửi ---------------- */

const MEMORY_COLLECTION = 'assistantZaloGroupAttachments';
export const MEMORY_TTL_MS = 15 * 60_000;
type Memory = { kind: 'text'; title: string; text: string; truncated: boolean; at: number } | { kind: 'image'; title: string; photoUrl: string; at: number };

const memoryRef = (db: Firestore, queueId: string, senderId: string) =>
  db.collection(MEMORY_COLLECTION).doc(`${queueId}_${crypto.createHash('sha256').update(senderId).digest('hex').slice(0, 24)}`);

export const rememberAttachment = async (db: Firestore, queueId: string, senderId: string, memory: Memory): Promise<void> => {
  if (!senderId) return;
  const ref = memoryRef(db, queueId, senderId);
  const previous = (await ref.get().catch(() => null))?.data() as Memory | undefined;
  const merged = previous?.kind === 'text' && memory.kind === 'text' && memory.at - Number(previous.at) <= MEMORY_TTL_MS
    ? mergeExamSourceText(previous, memory)
    : memory;
  await ref.set({ kind: memory.kind, ...merged, at: memory.at, expiresAt: new Date(memory.at + MEMORY_TTL_MS) }).catch(() => undefined);
};

const recallAttachment = async (db: Firestore, queueId: string, senderId: string, now = Date.now()): Promise<Memory | null> => {
  if (!senderId) return null;
  const data = (await memoryRef(db, queueId, senderId).get().catch(() => null))?.data() as Memory | undefined;
  return data && now - Number(data.at) <= MEMORY_TTL_MS ? data : null;
};

/* ---------------- Trả lời ---------------- */

const chatCaller = (maxTokens: number) => {
  const key = String(process.env.PH_CHAT_VILAO_KEY || '').trim();
  return key ? vilaoCaller(key, PH_CHAT_MODEL, maxTokens) : null;
};

const answerImage = async (photoUrl: string, question: string, history: GroupConversationTurn[]) => {
  const image = await fetchPhotoBuffer(photoUrl);
  if (!image) return null;
  return solveGroupImage(image, question, history, true);
};

/** Lý do cụ thể cho người dùng (chỉ các thông điệp do bot tự đặt, không lộ chi tiết kỹ thuật). */
export const googleEditFailureReply = (reason: string): string => {
  if (reason === 'Teacher link required') return 'Chỉ tài khoản Zalo đã liên kết vai giáo viên mới sửa được tài liệu Google.';
  if (/Chưa kết nối Google|Quyền Google đã được thu hồi/.test(reason)) return 'Tài khoản SmartPlan của bạn chưa kết nối Google. Vào Cài đặt → Tài khoản Google cho trợ lý để kết nối.';
  if (/chưa có quyền mở Sheet|Không đọc được (?:Sheet|vùng Sheets|tài liệu)/.test(reason)) return `Mình chưa mở được tài liệu này: ${reason.toLowerCase()}. Bạn kiểm tra tài khoản Google đã kết nối có quyền sửa file nhé.`;
  if (/Yêu cầu chưa đủ thông tin|Giá trị chưa khớp|Invalid sheet update|Unexpected token|JSON/.test(reason)) return 'Mình chưa hiểu chính xác cần ghi vào ô nào. Bạn nói rõ hơn (ví dụ: điền cột Điểm cho từng tên) rồi gửi lại nhé.';
  return 'Mình chưa thể chuẩn bị hoặc xác nhận thay đổi. Hãy kiểm tra liên kết Zalo, quyền Google và nội dung yêu cầu.';
};

export const groupReplyFor = (db: Firestore, queueId: string) => async (message: GroupQueueMessage, history: GroupConversationTurn[]): Promise<string> => {
  if (message.kind === 'private' || isPrivateGroupQuestion(message.question)) return privateGroupReply;
  if (Date.now() - message.queuedAt > 60 * 60_000) return 'Câu hỏi trước đã chờ quá lâu. Bạn nhắn lại giúp mình nhé!';
  const normalized = message.question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
  const confirmation = /^xac nhan\s+([a-f0-9]{10})$/.exec(normalized);
  const checked = /^da kiem tra\s+([a-f0-9]{10})$/.exec(normalized);
  let googleLink = '';
  try {
    const url = new URL(message.attachment?.url || '');
    if (url.protocol === 'https:' && url.hostname === 'docs.google.com' && /^\/(?:document|spreadsheets)\/d\//.test(url.pathname)) googleLink = url.toString();
  } catch { /* no Google link */ }
  // "soạn đề theo mẫu <link>" là dùng link làm đề mẫu, không phải sửa tài liệu đó.
  const usesLinkAsTemplate = /\b(?:theo mau|mau de|de mau|soan de|de kiem tra|giao an|slide)\b/.test(normalized);
  const wantsGoogleEdit = googleLink && !usesLinkAsTemplate && !requestedFileFormat(message.question) && /\b(?:them|sua|viet|xoa|thay|cap nhat|dien|ghi|chen|soan)\b/.test(normalized);
  if (confirmation || checked || wantsGoogleEdit) {
    try {
      const linked = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db);
      if (linked.role !== 'teacher') throw new Error('Teacher link required');
      const actor = { uid: linked.firebaseUid, botId: message.botId, chatId: message.chatId, senderId: message.senderId };
      const token = (uid: string) => googleAccessToken(db, uid);
      if (checked) {
        await acknowledgeGoogleEdit(db, actor, checked[1]);
        return 'Đã ghi nhận bạn đã kiểm tra tài liệu. Bạn có thể gửi yêu cầu mới.';
      }
      if (confirmation) {
        const result = await confirmGoogleEdit(db, actor, confirmation[1], token);
        if (result === 'sent') return 'Google đã cập nhật theo nội dung bạn xác nhận.';
        if (result === 'conflict') return 'Vùng Sheets đã thay đổi sau khi xem trước. Hãy gửi lại yêu cầu để xem trước lần nữa.';
        if (result === 'unchanged') return 'Không tìm thấy nội dung cần thay, tài liệu chưa thay đổi.';
        if (result === 'rejected') return 'Google từ chối thay đổi. Bạn kiểm tra quyền và nội dung rồi thử lại.';
        return `Chưa xác định được kết quả cập nhật. Hãy kiểm tra tài liệu rồi nhắn @bot đã kiểm tra ${confirmation[1]}.`;
      }
      const call = chatCaller(1200);
      if (!call) throw new Error('AI unavailable');
      const sheetContext = googleLink.includes('/spreadsheets/')
        ? await describeSheet(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/.exec(googleLink)![1], await token(actor.uid))
        : '';
      const edit = await planGoogleEdit(message.question, googleLink, call, sheetContext);
      return (await prepareGoogleEdit(db, actor, edit, token)).text;
    } catch (error) {
      if (error instanceof PendingGoogleEditOutcome) return error.message;
      const reason = error instanceof Error ? error.message : '';
      console.error('[zalo-group] google edit failed:', reason.slice(0, 200));
      return googleEditFailureReply(reason);
    }
  }
  if (message.kind === 'image' && message.photoUrl) {
    await rememberAttachment(db, queueId, message.senderId, { kind: 'image', title: 'ảnh', photoUrl: message.photoUrl, at: Date.now() });
    const answer = await answerImage(message.photoUrl, message.question, history);
    return answer ? markArtifact(message, answer) : 'Ảnh này mình chưa đọc được. Bạn gửi lại ảnh rõ hơn kèm @ mình nhé! 📸';
  }
  if (/\bcho phep thu muc\b/.test(normalized)) return allowFolderReply(db, queueId, message);
  if (message.attachment) return answerAttachment(db, queueId, message, message.attachment, history);
  const recalled = await recallAttachment(db, queueId, message.senderId);
  if (recalled?.kind === 'image' && message.question) {
    const answer = await answerImage(recalled.photoUrl, message.question, history);
    if (answer) return markArtifact(message, answer);
  }
  if (!message.question) return 'Bạn muốn hỏi gì? Nhắn câu hỏi, gửi ảnh đề hoặc file kèm @ mình nhé!';
  // Đường nhanh: mail/lịch (gửi riêng cho GV) và tìm lại link — không để AI chat tự trả lời "không truy cập được".
  if (/\b(?:mail|email|gmail|hop thu)\b/.test(normalized)) return privateGoogleRelay(db, message, 'gmail');
  if (/\blich (?:day|hop|lam viec|cong tac|cua toi|ngay mai|hom nay|tuan)\b|\b(?:ngay mai|hom nay) (?:toi|minh|thay|co) (?:co )?(?:lich|tiet|day|hop)\b/.test(normalized)) return privateGoogleRelay(db, message, 'calendar');
  if (/\b(?:tim lai|tim giup|tim link|gui lai link)\b|\blink (?:drive|folder|thu muc)\b/.test(normalized)) return findReply(db, queueId, findQuery(message.question) || message.question, { preferFolder: /\b(?:folder|thu muc)\b/.test(normalized) });
  let format = requestedFileFormat(message.question);
  if (!format && requestedAiImage(message.question)) return AI_IMAGE_READY + message.question;
  if (!format && worthClassifying(message.question)) {
    const classifier = chatCaller(300);
    const intent = classifier ? await classifyGroupIntent(classifier, message.question, history, { attachmentName: recalled?.kind === 'text' ? recalled.title : undefined }) : { kind: 'answer' as const };
    if (intent.kind === 'ai_image') return AI_IMAGE_READY + intent.prompt;
    if (intent.kind === 'clarify') return clarifyReply(intent);
    if (intent.kind === 'find') return findReply(db, queueId, intent.query);
    if (intent.kind === 'remember') {
      await rememberGroupItem(db, queueId, { kind: 'note', title: intent.text.slice(0, 80), text: intent.text, by: message.senderName || 'Thành viên', at: Date.now() });
      return `Mình đã ghi nhớ: "${intent.text.slice(0, 200)}". Khi cần, nhắn "@bot tìm lại …" là mình tra ra ngay 📌`;
    }
    if (intent.kind === 'calendar' || intent.kind === 'gmail') return 'Lịch và hộp thư là thông tin riêng của thầy cô nên mình không đọc trong nhóm. Thầy cô nhắn riêng cho bot: "lịch" hoặc "mail <từ khoá>" nhé.';
    if (intent.kind === 'file') format = intent.format;
    if (intent.kind === 'lesson_plan') {
      const linked = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db).catch(() => null);
      if (linked?.role !== 'teacher') return teacherOnlyReply('soạn giáo án');
      const job: GroupJob = { kind: 'lesson', topic: intent.topic, grade: intent.grade, format: intent.format, request: message.question.slice(0, 600) };
      return JOB_READY + JSON.stringify(job);
    }
    if (intent.kind === 'slides') {
      const linked = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db).catch(() => null);
      if (linked?.role !== 'teacher') return teacherOnlyReply('làm slide');
      const job: GroupJob = { kind: 'slides', topic: intent.topic, grade: intent.grade, request: message.question.slice(0, 600), fromAttachment: recalled?.kind === 'text' };
      return JOB_READY + JSON.stringify(job);
    }
    if (intent.kind === 'exam_from_template') return examJobReply(db, message, intent.request, recalled?.kind === 'text' ? recalled.title : '');
  }
  const call = chatCaller(recalled?.kind === 'text' ? 3500 : 3000);
  if (!call) return aiBusyReply;
  const answer = recalled?.kind === 'text'
    ? await answerGroupWithDocument(call, message.question, recalled, history, AbortSignal.timeout(60_000), Boolean(format), !format && wantsFigure(message.question))
    : await answerGroupQuestion(call, message.question, history, AbortSignal.timeout(35_000), Boolean(format), !format && wantsFigure(message.question));
  return answer ? markArtifact(message, answer, format) : aiBusyReply;
};

/** Soạn đề theo mẫu: chỉ giáo viên, cần đề mẫu vừa gửi (nhớ 15 phút). */
/** Tên đề gọn từ câu yêu cầu: bỏ nhãn [..], link, động từ "soạn/làm/tạo …" ở đầu và "theo mẫu …" ở cuối. */
export const examTopic = (text: string): string => text
  .replace(/https?:\/\/\S+/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim()
  .replace(/^(?:(?:hãy|giúp|nhờ|bot|mình|tôi|em|cho)\s+)*(?:soạn|làm|tạo|ra|viết)\s+(?:(?:giúp|hộ|cho)\s+(?:mình|tôi|em|cô|thầy)\s+)?/iu, '')
  // Cắt từ "theo mẫu/form/định dạng …" trở đi (AI phân loại hay ghép thêm tên mẫu phía sau).
  .replace(/\s+(?:theo|như|giống)\s+(?:(?:đúng|cùng)\s+)?(?:mẫu|form|định dạng|file|đề mẫu)(?=\s|$|[.,:;!?]).*$/isu, '')
  .replace(/\s*(?:theo|như|giống)(?:\s+(?:đúng|định dạng|form|mẫu|file|đề))*\s*(?:này|trên|sau|dưới)?\s*$/iu, '')
  .replace(/[\s.,:;!?]+$/u, '')
  .replace(/^\p{Ll}/u, c => c.toUpperCase())
  .replace(/^(.{0,60})(?:\s.*)?$/su, (_m, head: string) => head) // cắt ở ranh giới từ, không cụt giữa chữ
  .trim();

const examJobReply = async (db: Firestore, message: GroupQueueMessage, request: string, templateName: string): Promise<string> => {
  const linked = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db).catch(() => null);
  if (linked?.role !== 'teacher') return teacherOnlyReply('soạn đề theo mẫu');
  if (!templateName) return 'Zalo không chuyển cho mình file gửi riêng không kèm tag. Thầy cô dán link Google Drive/Docs của đề mẫu ngay trong tin tag mình, ví dụ: "@bot soạn đề giữa kì Toán 10 theo mẫu https://docs.google.com/… chủ đề hàm số bậc hai". File trong Drive của thầy cô không cần mở công khai.';
  const topic = examTopic(request || message.question) || 'De kiem tra';
  const job: GroupJob = { kind: 'exam', topic, grade: '', request: (request ? `${request}\n` : '') + message.question.slice(0, 600), templateName: templateName.slice(0, 120) };
  return JOB_READY + JSON.stringify(job);
};

/** Mail/lịch hỏi trong nhóm: chỉ GV đã liên kết; câu trả lời gửi vào chat riêng, nhóm chỉ thấy thông báo. */
const PRIVATE_SENT = '\u0001private\n';
const privateGoogleRelay = async (db: Firestore, message: GroupQueueMessage, kind: 'calendar' | 'gmail'): Promise<string> => {
  const linked = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db).catch(() => null);
  if (linked?.role !== 'teacher' || !(linked as any).firebaseUid) return 'Lịch và hộp thư là thông tin riêng của giáo viên. Thầy cô đã liên kết tài khoản thì hỏi lại, mình sẽ gửi câu trả lời vào tin nhắn riêng nhé.';
  try {
    const answer = await teacherGoogleAnswer(db, (linked as any).firebaseUid, kind, message.question, chatCaller(1200) ?? undefined);
    return PRIVATE_SENT + JSON.stringify({ to: message.senderId, text: answer, kind });
  } catch (error) {
    console.error('[zalo-group] google relay failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown');
    return 'Mình chưa đọc được dữ liệu Google lúc này. Thầy cô thử lại sau ít phút nhé.';
  }
};

/** Chủ bot (Drive của ai được tìm trong nhóm). */
const botOwnerUid = (): string => String(process.env.ZALO_BOT_OWNER_UID || process.env.OPS_ALERT_FIREBASE_UID || '').trim();

/** "@bot cho phép thư mục <link Drive>" — chỉ giáo viên; bot chỉ chia sẻ file trong các thư mục này cho nhóm. */
const allowFolderReply = async (db: Firestore, queueId: string, message: GroupQueueMessage): Promise<string> => {
  const linked = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db).catch(() => null);
  if (linked?.role !== 'teacher') return teacherOnlyReply('cho phép thư mục Drive');
  const folder = driveFolderId(message.attachment?.url || '') || driveFolderId(message.question.match(/https?:\/\/\S+/)?.[0] || '');
  if (!folder) return 'Thầy cô gửi kèm link thư mục Google Drive, ví dụ: "@bot cho phép thư mục https://drive.google.com/drive/folders/…".';
  const count = await allowGroupDriveFolder(db, queueId, folder);
  return `Đã cho phép nhóm này tìm file trong thư mục đó (${count} thư mục). Ai hỏi "@bot tìm lại …", mình sẽ tìm trong các thư mục được phép và những link đã gửi cho mình.`;
};

/**
 * Tìm lại link: trí nhớ nhóm (link/file từng gửi cho bot) → thư mục GV cho phép → Drive của chủ bot nhưng CHỈ
 * file/thư mục đã chia sẻ bằng link. Zalo không gửi cho bot tin không tag và không có API đọc lịch sử/tin ghim.
 */
export const findReply = async (db: Firestore, queueId: string, query: string, options: { preferFolder?: boolean } = {}): Promise<string> => {
  const [memory, folders] = await Promise.all([searchGroupMemory(db, queueId, query).catch(() => []), groupDriveFolders(db, queueId).catch(() => [])]);
  let files: Awaited<ReturnType<typeof searchDrive>> = [];
  let shared: Awaited<ReturnType<typeof searchSharedDrive>> = [];
  const owner = botOwnerUid();
  const canDrive = !!owner && (await googleGrantedScopes(db, owner).catch((): string[] => [])).includes(DRIVE_SCOPE);
  const token = canDrive ? await googleAccessToken(db, owner!).catch(() => null) : null;
  const logFail = (what: string) => (error: unknown) => { console.error(`[zalo-group] ${what} failed:`, error instanceof Error ? error.message.slice(0, 120) : 'unknown'); return []; };
  if (token && folders.length) files = await searchDrive(token, query, { folderIds: folders, limit: 5 }).catch(logFail('drive search'));
  if (token && !memory.length && !files.length) shared = await searchSharedDrive(token, findKeywords(query), 5, fetch, options).catch(logFail('shared drive search'));
  const parts: string[] = [];
  if (memory.length) parts.push(`Trong những gì nhóm đã gửi cho mình:\n${formatMemory(memory)}`);
  if (files.length) parts.push(`Trong Drive (thư mục được phép):\n${formatFiles(files)}`);
  if (shared.length) parts.push(`Trong Drive (các file/thư mục đã chia sẻ bằng link):\n${formatFiles(shared)}`);
  if (parts.length) return parts.join('\n\n');
  return [`Mình chưa tìm thấy "${query}" trong những link nhóm đã gửi cho mình${token ? ' và trong Drive đã chia sẻ' : ''}.`,
    'Zalo chỉ chuyển cho bot tin có @bot hoặc trả lời bot (không đọc được tin ghim, tin cũ). Thầy cô thử từ khoá khác (đúng tên file/thư mục), hoặc gửi lại link đó kèm @bot để mình lưu cho lần sau.'].join('\n');
};

const answerAttachment = async (db: Firestore, queueId: string, message: GroupQueueMessage, ref: AttachmentRef, history: GroupConversationTurn[]): Promise<string> => {
  // Chỉ giáo viên được dùng quyền Drive; thử tài khoản của chính người gửi trước, rồi tới tài khoản chủ bot.
  const read = await readAttachment(ref, undefined, async function* () {
    const sender = await resolveChannelActor('zalo_bot', message.botId, message.senderId, message.senderId, db).catch(() => null);
    if (sender?.role !== 'teacher' || !sender.firebaseUid) return;
    for (const uid of new Set([sender.firebaseUid, botOwnerUid()])) {
      const token = uid ? await googleAccessToken(db, uid).catch(() => null) : null;
      if (token) yield token;
    }
  });
  if (read.ok === false) return attachmentFailureReply(read as Extract<typeof read, { ok: false }>);
  if (read.kind === 'image') {
    const answer = await solveGroupImage({ buffer: read.buffer, mimeType: read.mimeType }, message.question, history, true);
    return answer ? markArtifact(message, answer) : aiBusyReply;
  }
  await rememberAttachment(db, queueId, message.senderId, { kind: 'text', title: read.title, text: read.text, truncated: read.truncated, at: Date.now() });
  await rememberGroupItem(db, queueId, { kind: ref.kind === 'link' ? 'link' : 'file', title: read.title || ref.name || 'Tài liệu', url: ref.kind === 'link' ? ref.url : undefined, text: read.text.slice(0, 300), by: message.senderName || 'Thành viên', at: Date.now() }).catch(() => undefined);
  // Chỉ tốn lượt phân loại khi câu hỏi kèm file có ý soạn đề theo mẫu.
  if (/\b(?:de|mau|soan|form)\b/.test(fold(message.question)) && !requestedFileFormat(message.question)) {
    const classifier = chatCaller(300);
    const intent = classifier ? await classifyGroupIntent(classifier, message.question, history, { attachmentName: read.title || ref.name }) : null;
    if (intent?.kind === 'exam_from_template') return examJobReply(db, message, intent.request, read.title || ref.name || 'de-mau');
  }
  const call = chatCaller(3500);
  if (!call) return aiBusyReply;
  const answer = await answerGroupWithDocument(call, message.question, read, history, AbortSignal.timeout(60_000), Boolean(requestedFileFormat(message.question)), !requestedFileFormat(message.question) && wantsFigure(message.question));
  return answer ? markArtifact(message, answer) : aiBusyReply;
};

/* ---------------- Hàng đợi ---------------- */

export async function enqueueAndDrainGroupMessage(db: Firestore, input: {
  token: string; botId: string; chatId: string; messageId: string; senderId: string; senderName: string;
  kind: 'text' | 'image'; question: string; photoUrl?: string; attachment?: AttachmentRef; now?: number;
}): Promise<'duplicate' | 'accepted' | 'full'> {
  const privateQuestion = isPrivateGroupQuestion(input.question);
  const queued = await enqueueGroupMessage(db, {
    botId: input.botId, chatId: input.chatId, messageId: input.messageId, senderId: input.senderId, senderName: input.senderName, sourceMessageId: input.messageId,
    kind: privateQuestion ? 'private' : input.kind, question: privateQuestion ? '' : input.question,
    ...(privateQuestion ? {} : input.photoUrl ? { photoUrl: input.photoUrl } : {}),
    ...(privateQuestion || !input.attachment ? {} : { attachment: input.attachment }), now: input.now,
  });
  if (queued.duplicate) {
    // A duplicate webhook can be the first request after a crashed worker. Let it attempt recovery.
    await drainQueue(db, queued.queueId, input.token);
    return 'duplicate';
  }
  if (!queued.accepted) return 'full';
  sendTyping(input.token, input.chatId);
  await drainQueue(db, queued.queueId, input.token);
  return 'accepted';
}

/**
 * File/ảnh/link gửi vào nhóm KHÔNG kèm @bot (nếu Zalo có chuyển sự kiện đó): không trả lời để khỏi làm phiền nhóm,
 * chỉ ghi nhớ 15 phút cho đúng người gửi; lần @bot kế tiếp của người đó sẽ dùng nội dung này.
 */
export async function rememberUnmentionedAttachment(db: Firestore, input: { botId: string; chatId: string; senderId: string; photoUrl?: string; attachment?: AttachmentRef }): Promise<void> {
  const queueId = groupQueueId(input.botId, input.chatId);
  if (input.photoUrl) { await rememberAttachment(db, queueId, input.senderId, { kind: 'image', title: 'ảnh', photoUrl: input.photoUrl, at: Date.now() }); return; }
  if (!input.attachment) return;
  const read = await readAttachment(input.attachment);
  if (read.ok && read.kind === 'text') await rememberAttachment(db, queueId, input.senderId, { kind: 'text', title: read.title, text: read.text, truncated: read.truncated, at: Date.now() });
}

const drainQueue = async (db: Firestore, queueId: string, token: string): Promise<void> => {
  const post = zaloPost(token);
  // Việc dài (soạn giáo án/slide): báo "đang soạn" để nhả hàng chờ, rồi chạy sau khi hàng chờ rảnh,
  // vẫn trong cùng request webhook (Cloud Run giữ CPU tới khi trả lời, trần 900 giây).
  const jobs: Array<{ message: GroupQueueMessage; job: GroupJob }> = [];
  await drainGroupQueue(db, queueId, groupReplyFor(db, queueId), async (message, reply): Promise<GroupQueueReceipt> => {
    if (reply.startsWith(AI_IMAGE_READY)) return sendAiImage(db, queueId, token, post, message);
    if (reply.startsWith(PRIVATE_SENT)) {
      let data: { to: string; text: string; kind: string } | null = null;
      try { data = JSON.parse(reply.slice(PRIVATE_SENT.length)); } catch { /* bỏ qua */ }
      if (!data) return sendQuotedReply(post, message.chatId, message, aiBusyReply);
      let privateOk = true;
      for (const part of splitZaloMessage(data.text, 1900)) {
        if (await post({ chat_id: data.to, text: part }) !== 'sent') { privateOk = false; break; }
      }
      return sendQuotedReply(post, message.chatId, message, privateOk
        ? `Mình đã gửi ${data.kind === 'gmail' ? 'tóm tắt việc từ mail' : 'lịch'} vào tin nhắn riêng cho thầy cô 📩 (thông tin riêng nên không đăng trong nhóm).`
        : 'Mình chưa gửi được tin riêng cho thầy cô. Thầy cô nhắn riêng cho bot "lịch" hoặc "mail" nhé.');
    }
    if (reply.startsWith(JOB_READY)) {
      let job: GroupJob | null = null;
      try { job = JSON.parse(reply.slice(JOB_READY.length)) as GroupJob; } catch { /* hỏng thì báo bận */ }
      if (!job) return sendQuotedReply(post, message.chatId, message, aiBusyReply);
      const startText = job.kind === 'exam'
        ? `Mình bắt đầu soạn đề theo đúng mẫu "${job.templateName}" (giữ đầu đề, các phần, cách đánh số, điểm và đáp án). Khoảng 2–4 phút xong, mình gửi file Word (để sửa) kèm PDF (xem trên điện thoại) ngay trong nhóm nhé ⏳`
        : job.kind === 'lesson'
        ? `Mình bắt đầu soạn giáo án "${job.topic}" theo mẫu Ban Toán của web SmartPlan. Khoảng 3–6 phút xong, mình gửi file Word (để sửa) kèm PDF (xem trên điện thoại) ngay trong nhóm nhé ⏳`
        : `Mình bắt đầu làm slide "${job.topic}" ${job.fromAttachment ? 'từ giáo án bạn vừa gửi' : '(soạn giáo án theo mẫu Ban Toán trước rồi dựng slide)'}. Khoảng ${job.fromAttachment ? '2–4' : '6–10'} phút xong, mình gửi file PowerPoint ngay trong nhóm nhé ⏳`;
      const receipt = await sendQuotedReply(post, message.chatId, message, startText);
      // Giữ chỗ ngay khi đã hứa: máy chủ tắt trước lúc chạy vẫn còn dấu vết để báo lại.
      if (receipt === 'sent' && await claimGroupJob(db, queueId, message, job)) jobs.push({ message, job });
      return receipt;
    }
    const artifactMark = ARTIFACT_MARK.exec(reply);
    const parsed = splitGroupGeometry(artifactMark ? reply.slice(artifactMark[0].length) : reply);
    const { text, mood } = splitGroupMood(parsed.text);
    const format = artifactMark?.[1] as 'docx' | 'pdf' | 'xlsx' | undefined;
    if (format) {
      let artifact: GroupArtifact | undefined;
      try {
        artifact = await buildGroupArtifact({ format, title: artifactTitle(message.question, format), content: text });
      } catch (error) {
        console.error('[zalo-group] artifact build failed:', error instanceof Error ? error.name : 'unknown');
      }
      if (!artifact) return sendQuotedReply(post, message.chatId, message, `Mình chưa tạo được file. Nội dung đã soạn:\n\n${chatText(text)}`);
      // Zalo không hiện chú thích của tin file: gửi trước 1 tin có dòng trích câu hỏi để nhóm biết file trả lời ai.
      const intro = await sendQuotedReply(post, message.chatId, message, `Mình gửi file ${format === 'docx' ? 'Word' : format === 'xlsx' ? 'Excel' : 'PDF'} "${artifact.filename}" ngay bên dưới nhé 👇`);
      if (intro !== 'sent') return intro;
      const fileReceipt = await sendGroupArtifact(token, message.chatId, artifact, '').catch(() => 'unknown' as const);
      if (fileReceipt === 'sent') await maybeSticker(db, queueId, token, message.chatId, mood).catch(() => undefined);
      if (fileReceipt !== 'rejected') return fileReceipt === 'sent' ? 'sent' : 'unknown';
      await post({ chat_id: message.chatId, text: `Mình chưa gửi được file. Nội dung đã soạn:\n\n${chatText(text)}`.slice(0, 1990) });
      return 'sent';
    }
    const figure = parsed.geometry ? geometrySvg(parsed.geometry) : null;
    if (figure || needsMathImage(text)) {
      // Lời giải nhiều công thức / bài hình: một ảnh gồm hình vẽ (nếu có) + lời giải dựng KaTeX.
      const png = await renderMathAnswerPng(text, { figureSvg: figure || undefined, maxRatio: 2.2 }).catch(() => null);
      if (png) {
        const caption = `${buildQuoteHeader(message.senderName, message.question, message.kind === 'image' ? '[gửi ảnh]' : '[nhắc bot]').text}\n\n${figure ? 'Hình vẽ và lời giải' : 'Lời giải'} trong ảnh 👇`;
        const receipt = await sendGroupArtifact(token, message.chatId, { format: 'png', filename: 'loi-giai.png', mimeType: 'image/png', bytes: png }, caption).catch(() => 'unknown' as const);
        if (receipt === 'sent') await maybeSticker(db, queueId, token, message.chatId, mood).catch(() => undefined);
        if (receipt !== 'rejected') return receipt;
      }
    }
    const receipt = await sendQuotedReply(post, message.chatId, message, chatText(text));
    if (receipt === 'sent') await maybeSticker(db, queueId, token, message.chatId, mood).catch(() => undefined);
    return receipt;
  });
  for (const { message, job } of jobs) {
    const loadLesson = async () => { const doc = await recallAttachment(db, queueId, message.senderId); return doc?.kind === 'text' ? doc.text : null; };
    await runGroupJob(db, { token, queueId, message, job, post: body => post(body), quote: text => sendQuotedReply(post, message.chatId, message, text), loadLesson })
      .catch(error => console.error('[zalo-group] job failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown'));
  }
};

/** Ảnh minh hoạ AI (không dùng cho hình Toán chính xác). Trần lượt/ngày nằm ở generateGroupImage. */
const sendAiImage = async (db: Firestore, queueId: string, token: string, post: Post, message: GroupQueueMessage): Promise<GroupQueueReceipt> => {
  const result = await generateGroupImage(db, queueId, message.question);
  if (result.ok === false) return sendQuotedReply(post, message.chatId, message, (result as Extract<typeof result, { ok: false }>).reply);
  const caption = `${buildQuoteHeader(message.senderName, message.question, '[nhắc bot]').text}\n\nẢnh minh hoạ của bạn đây 🎨`;
  const receipt = await sendGroupArtifact(token, message.chatId, { format: 'png', filename: 'anh-minh-hoa.png', mimeType: 'image/png', bytes: result.bytes }, caption).catch(() => 'unknown' as const);
  if (receipt !== 'rejected') return receipt;
  return sendQuotedReply(post, message.chatId, message, 'Mình đã tạo ảnh nhưng Zalo chưa nhận. Bạn thử lại sau ít phút nhé!');
};

/** Existing 15-minute scheduler also recovers a worker that died between webhook calls. */
export async function drainPendingGroupQueues(db: Firestore, botId: string, token: string, limit = 10): Promise<number> {
  if (!botId || !token) return 0;
  const snapshot = await db.collection('assistantZaloGroupQueues').where('pending', '==', true).limit(limit).get();
  let processed = 0;
  for (const doc of snapshot.docs) {
    const value = doc.data() as { botId?: string; chatId?: string };
    if (value.botId !== botId || !value.chatId || doc.id !== groupQueueId(botId, value.chatId)) continue;
    await drainQueue(db, doc.id, token);
    processed++;
  }
  return processed;
}

/** Cùng lịch 15 phút: báo người nhờ khi việc soạn đề/giáo án/slide bị đứt. */
export const reportInterruptedGroupJobs = (db: Firestore, botId: string, token: string): Promise<number> => {
  const post = zaloPost(token);
  return sweepInterruptedJobs(db, botId, (message, text) => sendQuotedReply(post, message.chatId, message, text));
};

export { groupBusyReply };
