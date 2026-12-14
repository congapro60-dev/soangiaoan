import crypto from 'node:crypto';
import { deadlineCommand } from './_assistant-deadline.js';
import { deadlineMenuReply, deadlineParentReply } from './_assistant-deadline-runtime.js';
import { kickHomeworkReconcile } from './_assistant-homework-sheet.js';
import { issueWebHandoff, confirmWebHandoff } from './_assistant-web-handoff.js';
import { homeworkGroupsContext, loadGroupHomework, groupHomeworkSummary } from './_classroom-group-homework.js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { claimAssistantRequestNonce, consumeLinkCode, resolveChannelActor } from './_assistant-auth.js';
import { cancelAssistantConfirmation, executeAssistantConfirmation, inspectAssistantConfirmation } from './_assistant-confirmations.js';
import { deactivateStudentParentLinks, dualRoleAllowed, linkByPin, parsePinLinkMessage, PIN_LINK_REPLIES, switchBotRole } from './_assistant-ph-hs-link.js';

import { recoveryReply } from './_assistant-ph-hs-recovery.js';
import { parentMenuReply, parseMenuChoice, loadParentReport, menuText, deadlineAvailable, MENU_REPLIES, MENU_HINT, practiceTopics, withWebPortalLink } from './_assistant-ph-hs-menu.js';
import { AI_CHAT_REPLIES, answerParentQuestionDetailed, PH_CHAT_MODEL } from './_assistant-ph-hs-chat.js';
import { billedVilaoCaller, runForClassTeacher } from './_assistant-ph-hs-billing.js';
import { AiKeyRequiredError } from './_ai-keys.js';
import { SkipTierError } from './_grading-core.js';
import { canReplyToStranger } from './_bot-pin-guard.js';import { getAssistantJobStatus } from './_assistant-jobs.js';
import { runAssistantReadTool } from './_assistant-tools.js';
import { getAdminDb } from './_exam-core.js';
import { quoteChatCommands, secretEqual, sendPhoto, sendStyled, sendTyping } from './_assistant-zalo-send.js';
import { splitForChat } from './_assistant-natural-reply.js';
import { sendGeometryPhoto, sendMathFormulaPhoto } from './_assistant-geometry-render.js';
import { PHOTO_REPLIES, revisionReply, requestPhotoCancellation, assistChooseReply, assistFreeTextReply, assistOpenReply, assistStartReply, cancelPhotoSession, exitPhotoSelection, finishPhotoSession, hasExpiredAssignmentSession, hasLiveAssignmentSession, hasPhotoSubmissionIntent, isPendingListQuestion, listPendingReply, openPhotoSession, parsePhotoCommand, pendingAssignmentsForStudent, photoListReply, photoReceivedReply, pickAssignmentByNumber, PICK_MISS } from './_assistant-ph-hs-photo.js';
import { IMAGE_SOLVE_REPLIES, fetchPhotoBuffer, solveProblemFromImage } from './_assistant-ph-hs-image-solve.js';
import { requestRegrade } from './_assistant-ph-hs-regrade.js';
import { enqueueAndDrainGroupMessage, groupBusyReply, rememberUnmentionedAttachment } from './_assistant-zalo-group.js';
import { holdGroupQuestion, takeGroupQuestion, wantsLaterAttachment } from './_assistant-zalo-followup.js';
import { isPrivateGroupQuestion } from './_assistant-zalo-group-queue.js';
import { addInstruction, finishPhoto, readRecent, recentPromptContext, refersToProblem, saveEarlyText, savePractice, startPhoto, waitPhotoDone, waitPhotoStart, type RecentContext } from './_assistant-ph-hs-recent.js';
import { teacherBotReply } from './_assistant-ph-hs-teacher.js';
import { teacherGoogleReply } from './_assistant-zalo-teacher-google.js';

const ORIGIN = 'https://bot-api.zaloplatforms.com';
const MAX_BODY = 16_384;
const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const set = (v: string | undefined) => new Set((v || '').split(',').map(x => x.trim()).filter(Boolean));
const h = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] || '' : v || '';
const output = (value: unknown): string => {
  let s = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  s = s.replace(/https?:\/\/\S+/gi, '[đã ẩn liên kết]').replace(/(?:token|secret|password|api[-_ ]?key)["']?\s*[=:]\s*["']?[^\s,}"']+/gi, '[đã ẩn]').replace(/("(?:privateToken|accessToken|apiKey|secret|password)"\s*:\s*)"[^"]*"/gi, '$1"[đã ẩn]"').replace(/\b[^\s"',}]{0,64}(?:token|secret|password|api[-_ ]?key)[^\s"',}]{0,64}\b/gi, '[đã ẩn]');
  return s.slice(0, 2000);
};
const send = async (token: string, chatId: string, message: string) => {
  try {
    await fetch(`${ORIGIN}/bot${encodeURIComponent(token)}/sendMessage`, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: output(quoteChatCommands(message)) }) });
  } catch { /* ambiguous send: never retry or expose credentials */ }
};
const identity = (botId: string, userId: string) => ({ channel: 'zalo_bot' as any, channelAccountId: botId, channelUserId: userId, channelChatId: userId, verifiedChannelAccountId: botId });
const TEACHER_COMMANDS = new Set(['/classes', '/confirm', '/cancel', '/status']);

/** Bot có bị @mention trong tin nhóm không? Ưu tiên mảng `mentions` của Zalo; thiếu thì dò `@Tên bot` trong text. */
const mentionsBot = (m: Record<string, unknown>, botId: string, botName = ''): boolean => {
  const list = m.mentions;
  if (Array.isArray(list)) {
    for (const item of list) {
      const entry = item as Record<string, unknown> | null;
      if (text(entry?.user_id) === botId || text(entry?.id) === botId) return true;
      if (botName && text(entry?.display_name) === botName) return true;
    }
  }
  return Boolean(botName) && msgTextOf(m).includes(`@${botName}`);
};
const msgTextOf = (m: Record<string, unknown>): string => text(m.text) || text(m.caption);
/** Link http(s) đầu tiên trong tin chữ (bỏ dấu câu dính đuôi). */
export const firstLinkIn = (value: string): string => (/https?:\/\/[^\s<>"']+/i.exec(value)?.[0] || '').replace(/[),.;!?\]]+$/, '').slice(0, 2048);
/** Cắt @mention khỏi tin nhóm: ưu tiên offset/length trong mảng mentions (chuẩn Zalo Bot), fallback theo `@Tên bot`. */
const stripMentions = (m: Record<string, unknown>, value: string, botName = ''): string => {
  let s = value.normalize('NFC');
  const list = Array.isArray(m.mentions) ? (m.mentions as Array<Record<string, unknown> | null>) : [];
  const spans = list
    .map(item => ({ offset: Number(item?.offset), length: Number(item?.length) }))
    .filter(x => Number.isInteger(x.offset) && x.offset >= 0 && x.offset < s.length && x.length > 0)
    .sort((a, b) => b.offset - a.offset);
  if (spans.length) {
    for (const span of spans) s = s.slice(0, span.offset) + ' ' + s.slice(Math.min(s.length, span.offset + span.length));
  } else if (botName) {
    s = s.replace(new RegExp(`@${botName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'), ' ');
  }
  return s.replace(/\s+/g, ' ').trim();
};
export const STRANGER_HINT = [
  '👋 Chào bạn! Đây là Trợ lý học tập SmartPlan AI.',
  '',
  '🌟 CÁC TÍNH NĂNG CỦA BOT:',
  '• 📊 Tra cứu điểm số & tiến độ học tập (bài tập, điểm định kì, nhận xét của GV).',
  '• 📸 Nộp bài bằng ảnh: Chụp bài làm gửi trực tiếp qua Zalo (Học sinh hoặc Phụ huynh nộp hộ).',
  '• 🤖 Trợ lý AI học tập: Hỏi đáp giải đề, hướng dẫn bài tập và gợi ý tự học ở nhà.',
  '• 🔔 Thông báo tự động: Nhận tin nhắn ngay khi giáo viên chấm xong hoặc giao bài mới.',
  '',
  '👉 CÁCH LIÊN KẾT ĐỂ BẮT ĐẦU SỬ DỤNG:',
  '• Phụ huynh: Nhắn tin theo mẫu "phụ huynh <mã lớp> <mã PIN>"',
  '• Học sinh: Nhắn tin theo mẫu "học sinh <mã lớp> <mã PIN>"',
  '• Thầy cô giáo: Nhắn "/link <mã liên kết>" (lấy trong Cài đặt trên web)',
  '',
  'ℹ️ Mã lớp và mã PIN do thầy cô giáo bộ môn hoặc nhà trường cung cấp.',
  'Sau khi liên kết, bạn chỉ cần nhắn 0 để mở menu, hoặc nhắn 10 để xem hướng dẫn sử dụng.',
].join('\n');
type ZaloActor = Awaited<ReturnType<typeof resolveChannelActor>>;
/**
 * Gửi đúng 1 câu hướng dẫn mỗi 5 phút với người chưa liên kết; còn lại im lặng.
 * Lỗi "Ambiguous channel links" nghĩa là người đó ĐÃ liên kết (vd PH có 2 con)
 * — không được coi như người lạ.
 * GV-1: thử PH/HS TRƯỚC teacher — tài khoản giữ song song vai GV + PH/HS (test) vẫn
 * thấy menu PH/HS với tin thường; lệnh GV có resolve teacher riêng ở teacherBotReply.
 */
const resolveAnyActor = async (botId: string, userId: string, chatId: string): Promise<ZaloActor | 'ambiguous' | null> => {
  let ambiguous = false;
  for (const preferredRole of ['parent', 'student', 'teacher'] as const) {
    try { return await resolveChannelActor('zalo_bot' as any, botId, userId, chatId, undefined, { preferredRole }); }
    catch (error) { if (/Ambiguous channel links/i.test((error as Error).message ?? '')) ambiguous = true; /* thử vai kế tiếp */ }
  }
  return ambiguous ? 'ambiguous' : null;
};
const pinLinkReply = async (botId: string, userId: string, message: string): Promise<string> => {
  try {
    // Mục 9 "Đổi vai trò" (chốt 29/10): tin có tiền tố "đổi vai" được chuyển vai —
    // linkByPin vẫn bắt xác thực PIN vai ĐÍCH, sai thì không đổi gì.
    const parsed = parsePinLinkMessage(message);
    const allowSwitch = parsed.status === 'ok' && parsed.switch === true;
    const result = await linkByPin(getAdminDb(), botId, userId, message, new Date(), { allowSwitch });
    // LIÊN KẾT XONG PHẢI HIỆN MENU NGAY (lỗi thật 29/10: HS liên kết xong chỉ thấy "thành công",
    // phải tự nhắn 0 mới có menu). Chỉ ghép khi link thực sự thành công.
    if (result.status !== 'linked' && result.status !== 'switched') return result.reply;
    const menu = await menuForLinkedUser(botId, userId);
    return menu ? `${result.reply}\n\n${menu}` : result.reply;
  } catch (error) {
    const reason = error instanceof Error ? error.message : '';
    if (/PIN_LOCKED/i.test(reason)) return PIN_LINK_REPLIES.throttled;
    throw error;
  }
};

/**
 * Menu của người VỪA liên kết — đọc lại link vừa ghi để lấy đúng (classId, studentId).
 * Lỗi bất kỳ → null: caller vẫn gửi tin "liên kết thành công", không làm hỏng luồng liên kết.
 */
const menuForLinkedUser = async (botId: string, userId: string): Promise<string | null> => {
  try {
    const actor = await resolveChannelActor('zalo_bot' as any, botId, userId, userId);
    const role = (actor as any).role ?? 'teacher';
    if (role !== 'parent' && role !== 'student') return null;
    const classId = String((actor as any).classId ?? '');
    const studentId = String((actor as any).studentId ?? '');
    if (!classId || !studentId) return null;
    const bundle = await loadParentReport(getAdminDb(), classId, studentId, role);
    if (!bundle) return null;
    return menuText(bundle.report.studentName, bundle.report.className, role, classId);
  } catch {
    return null;
  }
};
/**
 * Việc 4 — HS chọn bài rồi mở phiên nhận ảnh. Trả nội dung tin để caller sendStyled một chỗ.
 * 'chấm'/'cham' = xem danh sách bài chờ nộp; 'chấm <số>' = chọn bài đó.
 */
const chooseAndOpen = async (
  botId: string, userId: string, classId: string, studentId: string,
  cmd: { kind: 'list' } | { kind: 'pick'; n: number }, role?: 'student' | 'parent',
): Promise<string> => {
  if (cmd.kind === 'list') return listPendingReply(botId, userId, classId, studentId, role);
  const picked = await pickAssignmentByNumber(botId, userId, classId, studentId, cmd.n, role);
  return picked ?? `Nhắn chấm để xem danh sách, rồi nhắn số thứ tự bài muốn nộp.`;
};
/**
 * Ảnh HS gửi — HAI Ý ĐỊNH KHÁC NHAU, phải phân biệt (lỗi thật 29/10):
 *   (a) ĐANG trong phiên nộp bài (đã chọn bài) → ảnh là BÀI LÀM, đếm ảnh chờ "xong".
 *   (b) KHÔNG có phiên → ảnh là ĐỀ BÀI nhờ giải → đưa qua vision đọc đề và giải.
 * Trước đây mọi ảnh đều đi đường (a) nên HS gửi đề nhờ giải lại nhận câu về dữ liệu báo cáo.
 * Trả '' khi hàm ĐÃ tự gửi tin (nhánh giải đề), ngược lại trả nội dung để caller gửi.
 */
const dispatchPhotoMessage = async (token: string, botId: string, userId: string, chatId: string, photoUrl: string, caption = '', sentAt?: number): Promise<string> => {
  const linked = await resolveAnyActor(botId, userId, chatId);
  // HS hay gửi ảnh bài làm trước cả khi liên kết — im lặng khiến bot có vẻ "chết".
  if (!linked) return (await canReplyToStranger(getAdminDb(), botId, userId)) ? STRANGER_HINT : '';
  if (linked === 'ambiguous') return '';
  const role = (linked as any).role ?? 'teacher';
  if (role !== 'student' && role !== 'parent') return 'Gửi ảnh bài làm là chức năng của học sinh. Nhắn: gv để xem menu thầy cô.';
  const classId = String((linked as any).classId ?? ''); const studentId = String((linked as any).studentId ?? '');
  if (!classId || !studentId) return MENU_REPLIES.noData;
  // (a) Đang nộp bài → giữ nguyên luồng nhận ảnh bài làm.
  if (await hasPhotoSubmissionIntent(botId, userId)) return photoReceivedReply(botId, userId, photoUrl, { classId, studentId, role, linkId: linked.linkId }, sentAt);
  // (a2) Phiên nộp vừa hết hạn (HS làm bài lâu) → nhắc chọn lại bài, KHÔNG đem ảnh đi giải đề
  // (sự cố 3–4/11: ảnh bài làm bị coi là đề nhờ giải nên web không có bài nộp nào).
  if (await hasExpiredAssignmentSession(botId, userId)) return PHOTO_REPLIES.expiredSession;
  // (b) Không có phiên nộp → GIẢI ĐỀ TỪ ẢNH (HS nhờ giải bài).
  await solvePhotoAsQuestion(token, botId, userId, chatId, classId, studentId, role, photoUrl, caption);
  return '';
};

/** Lời nhắn chữ gửi ngay sau ảnh (Zalo tách 2 webhook) tới trong vài giây; tin chữ dò ảnh mỗi 1,5 giây. */
const PHOTO_CAPTION_GRACE_MS = 5_000;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Giải đề trong ảnh rồi gửi: hình vẽ > ảnh công thức > text (giống nhánh chat text).
 * Mọi bước lỗi → vẫn gửi text đầy đủ, không bao giờ im lặng.
 */
const solvePhotoAsQuestion = async (
  token: string, botId: string, userId: string, chatId: string, classId: string, studentId: string,
  role: 'student' | 'parent', photoUrl: string, caption = '',
): Promise<void> => {
  const scope = { classId, studentId, role };
  const startedAt = Date.now();
  const merged = await startPhoto(botId, userId, scope, caption, startedAt);
  const image = await fetchPhotoBuffer(photoUrl);
  if (!image) { await finishPhoto(botId, userId, scope, '', caption); await sendStyled(token, chatId, IMAGE_SOLVE_REPLIES.unreadable); return; }
  const bundle = await loadParentReport(getAdminDb(), classId, studentId, role);
  if (!bundle) { await finishPhoto(botId, userId, scope, '', caption); await sendStyled(token, chatId, MENU_REPLIES.noData); return; }
  sendTyping(token, chatId);
  // Chờ lời nhắn đi kèm ("chữa câu 1-2") rồi mới đọc ảnh, để giải đúng yêu cầu ngay lần đầu.
  const wait = PHOTO_CAPTION_GRACE_MS - (Date.now() - startedAt);
  if (wait > 0) await sleep(wait);
  const latest = async () => (await readRecent(botId, userId, scope))?.instruction ?? merged;
  const instruction = await latest();
  const answer = await runForClassTeacher(bundle.teacherId, 'zaloBotImageSolve', { classId, studentId },
    () => solveProblemFromImage(image, bundle.report, bundle.periodicIds, role, instruction, latest));
  await finishPhoto(botId, userId, scope, answer?.mathSource ?? '', answer?.usedCaption ?? instruction);
  if (!answer) { await sendStyled(token, chatId, IMAGE_SOLVE_REPLIES.busy); return; }
  // Link chuẩn giaoandewey + PIN; câu trả lời AI không mang link đăng nhập một lần.
  const fullCaption = withWebPortalLink(answer.text, role, bundle.joinCode);
  let photoSent = false;
  if (answer.geometry) photoSent = await sendGeometryPhoto(token, chatId, answer.geometry, fullCaption, classId, sendPhoto);
  else if (answer.hasMath) photoSent = await sendMathFormulaPhoto(token, chatId, answer.mathSource, fullCaption, classId, sendPhoto);
  if (!photoSent) await sendStyled(token, chatId, fullCaption, false);
};

/**
 * Gửi câu trả lời AI theo NHỊP NGƯỜI THẬT (hướng A — gợi ý của Phát 4/11): chia 2–3 tin ngắn,
 * hiện "đang nhập…" trước mỗi tin như người đang gõ. Chỉ dùng cho tin text (tin có ảnh thì ảnh
 * đã mang nội dung). Lỗi ở một tin không làm mất các tin khác.
 */
const sendChatty = async (token: string, chatId: string, text: string): Promise<void> => {
  const parts = splitForChat(text, 3);
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) {
      sendTyping(token, chatId);
      // Nhịp gõ ngắn: đủ để tin trước kịp hiện, không giữ function lâu (webhook ~90s).
      await new Promise(resolve => setTimeout(resolve, 450));
    }
    await sendStyled(token, chatId, parts[i], false);
  }
};
const readBody = async (req: VercelRequest): Promise<string> => {
  const raw = (req as VercelRequest & { rawBody?: string | Buffer }).rawBody;
  if (Buffer.isBuffer(raw)) return raw.toString('utf8');
  if (typeof raw === 'string') return raw;
  if (typeof req.body === 'string') return req.body;
  const stream = req as unknown as AsyncIterable<Buffer | string>;
  if (typeof stream[Symbol.asyncIterator] === 'function') {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return Buffer.concat(chunks).toString('utf8');
  }
  return req.body && typeof req.body === 'object' ? JSON.stringify(req.body) : '';
};

async function dispatch(token: string, botId: string, userId: string, chatId: string, message: string): Promise<string> {
  const id = identity(botId, userId);
  const [command, ...args] = message.trim().split(/\s+/);
  if (command === '/help') return 'Lệnh: /link CODE, /classes, /confirm ID HASH, /cancel ID HASH, /status ID\nPH quên mã PIN: /khoiphuc <mã học sinh> <số điện thoại>\nLệnh thầy cô: gv (menu), lop, chua nop, web';
  if (command === '/link') {
    if (!args[0]) return 'Cần mã liên kết.';
    await consumeLinkCode(args[0], id as any);
    // Mục 9 — chuyển sang GIÁO VIÊN: gỡ link PH/HS đang active (chuyển vai = 1 vai active duy nhất).
    const hadOtherRole = await deactivateStudentParentLinks(getAdminDb(), botId, userId);
    return hadOtherRole
      ? 'Đã chuyển sang vai GIÁO VIÊN. Nhắn: gv để xem menu thầy cô.'
      : 'Đã liên kết tài khoản giáo viên.';
  }
  if (!command.startsWith('/') && parsePinLinkMessage(message).status === 'ok') return pinLinkReply(botId, userId, message);
  if (command === '/khoiphuc') {
    // Cooldown người lạ do recoveryReply tự quản — callback chỉ cung cấp nội dung hướng dẫn.
    return recoveryReply(getAdminDb(), botId, userId, args, async () => STRANGER_HINT);
  }
  if (TEACHER_COMMANDS.has(command)) {
    let teacherActor: ZaloActor;
    try { teacherActor = await resolveChannelActor('zalo_bot' as any, botId, userId, chatId, undefined, { preferredRole: 'teacher' }); }
    catch { return 'Chỉ thầy cô mới dùng được lệnh này.'; }
    if (((teacherActor as any).role ?? 'teacher') !== 'teacher') return 'Chỉ thầy cô mới dùng được lệnh này.';
    const actor = teacherActor;
    if (command === '/classes') return output(await runAssistantReadTool('listClasses', {}, actor));
  if (command === '/confirm' || command === '/cancel') {
    if (!args[0] || !/^[0-9a-f]{64}$/i.test(args[1] || '')) return 'Cú pháp: /confirm ID HASH hoặc /cancel ID HASH';
    const confirmationId = args[0]; const requestHash = args[1];
    if (command === '/cancel') return output(await cancelAssistantConfirmation({ actor, confirmationId, requestHash }));
    const confirmation = await inspectAssistantConfirmation({ actor, confirmationId });
    if (confirmation.requestHash !== requestHash) return 'Mã xác nhận không khớp.';
    return output(await executeAssistantConfirmation({ actor, confirmationId, requestHash, execute: async ({ confirmationId: confirmedId, toolName, payload, actor: confirmedActor }) => {
      const { executeAssistantTool } = await import('./_assistant-executors.js');
      return executeAssistantTool({ actor: confirmedActor, confirmationId: confirmedId, toolName, payload });
    } }));
  }
  if (command === '/status') return output(await getAssistantJobStatus({ actor, jobId: args[0] || '' }));
  }
  // Tài khoản test trong danh sách cho phép được giữ song song 2 vai — đổi qua lại ngay trong chat.
  // Đặt TRƯỚC resolveAnyActor để lệnh chạy được bất kể người gửi đang ở vai nào.
  const plain = message.normalize('NFC').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
  if (plain === 'doi vai' && dualRoleAllowed(userId)) return (await switchBotRole(getAdminDb(), botId, userId)).reply;
  // GV-1 — lệnh thầy cô (gv/lop/chua nop/web): resolve link teacher riêng nên tài khoản test
  // giữ song song vai GV + PH/HS vẫn dùng được; ai không có link teacher nhận câu chặn.
  // Lịch / Gmail / Drive của chính GV (chỉ chat riêng, chỉ vai giáo viên).
  const googleReply = await teacherGoogleReply(getAdminDb(), botId, userId, chatId, message).catch(() => null);
  if (googleReply !== null) return googleReply;
  const teacherReply = await teacherBotReply(getAdminDb(), botId, userId, chatId, token, message);
  if (teacherReply !== null) return teacherReply;
  const linked = await resolveAnyActor(botId, userId, chatId);
  if (!linked) {
    if (!(await canReplyToStranger(getAdminDb(), botId, userId))) return '';
    return STRANGER_HINT;
  }
  if (linked === 'ambiguous') return 'Tài khoản đã liên kết nhiều hồ sơ học sinh. Vui lòng liên hệ thầy cô để chọn đúng hồ sơ cần xem.';
  // Phase 2 — chỉ người ĐÃ liên kết role=parent|student mới tới được đây và thấy menu.
  // Chọn link PH/HS; GV (hoặc chỉ có link teacher) giữ câu trả lời cũ.
  const linkedActor: any = linked;
  const role = linkedActor.role ?? 'teacher';
  if (role === 'parent' || role === 'student') {
    const classId = String(linkedActor.classId ?? ''); const studentId = String(linkedActor.studentId ?? '');
    if (!classId || !studentId) return MENU_REPLIES.noData;
    message = message.trim().replace(/^\*(\d{1,2})#$/, '$1'); // USSD-style "*11#" is the same as "11".
    if (/^(tổ|to|theo dõi tổ|theo doi to)$/i.test(message.trim().normalize('NFC'))) {
      if (role !== 'student') { await sendStyled(token, chatId, 'Chức năng này dành cho tổ trưởng đã được thầy cô phân công.'); return ''; }
      try {
        const context = await homeworkGroupsContext(getAdminDb(), classId);
        const view = context ? await loadGroupHomework(getAdminDb(), context, studentId) : null;
        await sendStyled(token, chatId, view ? groupHomeworkSummary(view) : 'Em chưa được phân quyền tổ trưởng. Nếu thầy cô đã phân công, em nhờ thầy cô kiểm tra tài khoản liên kết.', false);
      } catch { await sendStyled(token, chatId, 'Chưa xác minh được dữ liệu tổ. Em thử lại sau; thông báo này chưa xác nhận các bạn đã nộp đủ.'); }
      return '';
    }
    const handoffConfirmation = await confirmWebHandoff(getAdminDb(), botId, userId, message);
    if (handoffConfirmation !== null) { await sendStyled(token, chatId, handoffConfirmation, false); return ''; }
    if (/^(web|link)$/i.test(message.trim())) {
      try {
        const url = await issueWebHandoff(getAdminDb(), botId, userId, role, classId, studentId);
        await sendStyled(token, chatId, `Mở web đúng hồ sơ của bạn:\n${url}\nTrang web sẽ hướng dẫn xác nhận trong chat.`, false);
      } catch { await sendStyled(token, chatId, 'Chưa tạo được link mở web. Bạn thử lại sau hoặc dùng mã PIN trên web.'); }
      return '';
    }
    // Việc 4 — mục 8 của HS & PH (nộp bài bằng ảnh): bắt trước parse menu thường.
    if ((role === 'student' || role === 'parent') && message.trim() === '8') {
      const picked = await pickAssignmentByNumber(botId, userId, classId, studentId, 8, role);
      if (picked !== null) { await sendStyled(token, chatId, picked); return ''; }
      const listReply = await listPendingReply(botId, userId, classId, studentId, role);
      await sendStyled(token, chatId, listReply);
      return '';
    }
    // CHẤM LẠI (29/10): HS thấy điểm lượt đầu sai thì xin chấm lại — chạy chế độ `thorough`
    // (đọc kỹ toàn bài trước khi chấm). Giới hạn 1 lần/bài, khoá nếu GV đã duyệt.
    if (/^(cham lai|chấm lại)$/i.test(message.trim().normalize('NFC'))) {
      console.log(`[regrade] nhan lenh cham lai | role=${role} | classId=${classId} | studentId=${studentId}`);
      if (role !== 'student') {
        await sendStyled(token, chatId, 'ℹ️ Chấm lại là chức năng dành cho học sinh.\n\nPhụ huynh nhắn 0 để xem lại menu.');
        return '';
      }
      const outcome = await requestRegrade(botId, userId, chatId, classId, studentId, token);
      console.log(`[regrade] ket qua: ${outcome.kind}`);
      await sendStyled(token, chatId, outcome.kind === 'started'
        ? `⏳ Đang chấm lại bài "${outcome.title}" ở chế độ đọc kỹ, em chờ khoảng 1–2 phút nhé.\n\n⚠️ Đang load vui lòng đợi — không nhắn thêm câu lệnh để tránh bị gián đoạn nhé.`
        : outcome.reply);
      return '';
    }
    // Đang CHỜ CHỌN BÀI (vừa nhắn 8): số thuần "1".."9" = chọn bài đó, KHÔNG rơi vào menu
    // mục 1–7 (lỗi thật 29/10: HS chọn bài 1 lại nhận "Tổng quan học tập").
    if ((role === 'student' || role === 'parent') && /^[1-9][0-9]*$/.test(message.trim())) {
      const n = Number(message.trim());
      const picked = await pickAssignmentByNumber(botId, userId, classId, studentId, n, role);
      // "11" outside the pending list is the deadline menu where it is enabled; it must not be consumed here.
      const menuEleven = picked === PICK_MISS && n === 11 && (deadlineAvailable(role, classId) || role === 'parent');
      if (picked !== null && !menuEleven) { await sendStyled(token, chatId, picked); return ''; }
    }
    // Upload numbers win over menu 11; deadline never mutates a photo session.
    if (role === 'student' && (message.trim() === '11' || deadlineCommand(message))) {
      await sendStyled(token, chatId, deadlineAvailable(role, classId) ? await deadlineMenuReply(getAdminDb(), classId, studentId) : MENU_REPLIES.invalid, false);
      return '';
    }
    if (role === 'parent' && message.trim() === '11') {
      await sendStyled(token, chatId, await deadlineParentReply(getAdminDb(), classId, studentId), false);
      return '';
    }
    // Cancellation must precede menu aliases such as "hủy".
    if ((role === 'student' || role === 'parent') && parsePhotoCommand(message)?.kind === 'cancel') {
      await sendStyled(token, chatId, await requestPhotoCancellation(botId, userId, /^xác nhận hủy$|^xac nhan huy$/i.test(message.trim())));
      return '';
    }
    // Menu (0–8) + 'web' đi trước; tin không khớp thì chuyển cho trợ lý AI trả lời tự do.
    const choice = parseMenuChoice(message);
    if (choice.kind !== 'invalid') {
      if (choice.kind === 'menu') await exitPhotoSelection(botId, userId, classId, studentId);
      // Xem menu không làm mất ảnh đã nhận; hủy cần xác nhận riêng.
      // Menu preserves accepted photos. Explicit cancellation is confirmed separately.
      if (choice.kind === 'help') {
        const helpText = [
          '💡 HƯỚNG DẪN SỬ DỤNG CÁC TÍNH NĂNG SMARTPLAN AI:',
          '',
          '1️⃣ Tra cứu học tập (Menu chính):',
          '• Nhắn 0 hoặc menu: Mở lại danh mục tra cứu.',
          '• Nhắn số 1–7: Xem tổng quan, điểm, bài chưa nộp, điểm mạnh và phần cần rèn.',
          '• Nhắn web: Nhận link mở cổng thông tin chi tiết trên web.',
          ...(deadlineAvailable(role, classId) ? ['• Nhắn 11 hoặc deadline: Mở file deadline và xem việc trên Sheet chưa hoàn thành.'] : []),
          ...(role === 'parent' ? ['• Nhắn 11 (hoặc *11#): Xem toàn bộ việc và bài tập của con.'] : []),
          '',
          '2️⃣ Nộp bài bằng ảnh (Học sinh & Phụ huynh nộp hộ):',
          '• Nhắn 8 hoặc chấm: Xem danh sách bài cần nộp.',
          '• Nhắn số thứ tự bài (ví dụ: 1): Bắt đầu gửi ảnh bài làm.',
          '• Nhắn xong: Hoàn tất nộp bài và chờ máy chấm.',
          '• Nhắn hủy rồi xác nhận hủy: Bỏ phiên hiện tại. Nhắn 0 giữ ảnh.',
          '• Nhắn bổ sung hoặc nộp lại: Thêm ảnh hoặc thay bộ ảnh cho bài đã nộp.',
          ...(role === 'student'
            ? ['', '3️⃣ Chấm lại bài (Dành cho Học sinh):', '• Nhắn: chấm lại (khi thấy kết quả chưa chính xác để máy đọc kỹ lại).']
            : ['', '3️⃣ Chuyển đổi con (Phụ huynh có nhiều con):', '• Nhắn 9 hoặc đổi con: Xem cách chuyển sang hồ sơ con khác (cần mã lớp và mã PIN của con).']),
          '',
          '4️⃣ Hỏi bài tập & Trợ lý AI:',
          '• Gửi ảnh đề bài hoặc gõ câu hỏi trực tiếp: Trợ lý AI sẽ hướng dẫn giải chi tiết.',
          '• Gửi ảnh đề kèm lời nhắn (ví dụ: chữa câu 1-2): trợ lý chữa đúng các câu đó.',
          '• Nhắn ôn 1, ôn 2…: ôn phần cần rèn ở mục 5, có bài luyện và chấm đáp án.',
          '',
          '5️⃣ Khôi phục mã PIN & Kiểm tra:',
          '• Quên mã PIN: Nhắn /khoiphuc <mã học sinh> <số điện thoại>.',
          '• Nhắn kiểm tra hoặc status: Xem trạng thái kết nối tài khoản.',
          '',
          MENU_HINT,
        ].join('\n');
        await sendStyled(token, chatId, helpText, false);
        return '';
      }
      if (choice.kind === 'status') {
        const bundle = await loadParentReport(getAdminDb(), classId, studentId, role);
        const statusText = [
          '✅ Trợ lý SmartPlan đang hoạt động bình thường.',
          `• Tài khoản liên kết: ${bundle?.report.studentName ?? 'Học sinh'} (Lớp: ${bundle?.report.className ?? '---'}).`,
          `• Vai trò: ${role === 'student' ? 'Học sinh' : 'Phụ huynh'}.`,
          '• Máy chấm AI: Sẵn sàng.',
          '',
          MENU_HINT,
        ].join('\n');
        await sendStyled(token, chatId, statusText, false);
        return '';
      }
      let menuReply = await parentMenuReply(getAdminDb(), classId, studentId, message, role);
      if (role === 'student' && choice.kind === 'menu') {
        try {
          const context = await homeworkGroupsContext(getAdminDb(), classId);
          if (context?.groups.some(g => g.leaderStudentId === studentId)) menuReply += '\n\nTổ trưởng: nhắn "tổ" vào ô chat để kiểm tra tình trạng nộp BTVN của tổ mình.';
        } catch { /* Optional group access must not interrupt the student's own menu. */ }
      }
      // Cả hai đường đều KHÔNG qua output() (che link) vì nội dung do hệ tự dựng:
      // link web gửi THUẦN để URL render được.
      // MENU gửi THUẦN, KHÔNG markdown: Zalo markdown tự đánh số lại danh sách 1..10 nên
      // "0. Xem lại menu" hiện thành "10. Xem lại menu" (lỗi thật 29/10, chủ dự án báo).
      if (choice.kind === 'link') await sendStyled(token, chatId, menuReply, false);
      else await sendStyled(token, chatId, menuReply, false);
      return '';
    }
    // Lệnh chấm bài qua ảnh (HS & PH nộp hộ): chấm / chấm <số> / xong / đổi bài / hủy.
    // Với HS có thêm: nộp hộ (hộ bạn cùng lớp). PH nộp bài cho chính con của mình (studentId).
    if (role === 'student' || role === 'parent') {
      const photoCmd = parsePhotoCommand(message);
      if (photoCmd) {
        if (photoCmd.kind === 'cancel') return '';
        const photoReply = photoCmd.kind === 'revision' ? await revisionReply(botId, userId, classId, studentId, role, photoCmd.mode, photoCmd.n)
          : photoCmd.kind === 'done' ? await finishPhotoSession(botId, userId, { classId, studentId, role, linkId: linked.linkId })
          : photoCmd.kind === 'assist' ? (role === 'student' ? await assistStartReply(botId, userId, classId, studentId) : null)
          : photoCmd.kind === 'assistPick' ? (role === 'student' ? await assistOpenReply(botId, userId, classId, studentId, photoCmd.n) : null)
          : photoCmd.kind === 'assistChoose' ? (role === 'student' ? await assistChooseReply(botId, userId, classId, photoCmd.n) : null)
          : await chooseAndOpen(botId, userId, classId, studentId, photoCmd, role);
        if (photoReply !== null) {
          await sendStyled(token, chatId, photoReply);
          return '';
        }
      }
      if (role === 'student') {
        // Luồng nộp hộ chưa xong: tên bạn gõ tự do → bot tra danh sách lớp (không rơi vào AI chat).
        const assistReply = await assistFreeTextReply(botId, userId, classId, message);
        if (assistReply !== null) {
          await sendStyled(token, chatId, assistReply);
          return '';
        }
      }
    }
    // TAY CHÂN cho AI (hướng A, 4/11): HS/PH hỏi "còn bài nào chưa nộp" → trả DỮ LIỆU THẬT
    // thay vì để AI đáp "chưa có thông tin". Dùng lại listPendingReply nên vẫn ghi cờ chờ chọn
    // bài — em nhắn số là nộp được ngay. Không tốn token AI.
    if ((role === 'student' || role === 'parent') && isPendingListQuestion(message)) {
      await sendStyled(token, chatId, await listPendingReply(botId, userId, classId, studentId, role), false);
      return '';
    }
    // Ảnh và chữ tới bằng 2 webhook riêng (lỗi 13/11): nối tin chữ với ảnh đề vừa gửi.
    const scope = { classId, studentId, role };
    let recent: RecentContext | null = await readRecent(botId, userId, scope);
    // Zalo tải ảnh lên trước nên webhook ảnh có thể tới SAU tin chữ ~5 giây (đo thật 13/11).
    const earlyText = !recent && refersToProblem(message);
    if (earlyText) recent = await waitPhotoStart(botId, userId, scope);
    if (recent?.kind === 'photo' && recent.status === 'solving') {
      await addInstruction(botId, userId, scope, message);
      await sendStyled(token, chatId, `⏳ Mình đang đọc ảnh đề ${role === 'student' ? 'em' : 'anh/chị'} vừa gửi, sẽ làm theo yêu cầu "${message.trim().slice(0, 60)}" ngay trong lời giải nhé.`, false);
      const done = await waitPhotoDone(botId, userId, scope);
      // Lời giải ảnh đã dùng lời nhắn này, hoặc ảnh lỗi (đã báo riêng) → không trả lời lặp.
      if (!done || done.status !== 'done' || done.instructionUsed || !done.text) return '';
      recent = done;
    } else if (earlyText) {
      // Vẫn chưa thấy ảnh: trả lời như thường (xin đề), và giữ lời nhắn để ảnh tới muộn vẫn được chữa đúng yêu cầu.
      await saveEarlyText(botId, userId, scope, message);
    }
    const bundle = await loadParentReport(getAdminDb(), classId, studentId, role);
    if (!bundle) return MENU_REPLIES.noData;
    // "ôn N": ôn phần thứ N của mục 5 — tóm tắt, ví dụ mẫu, 3 câu luyện; tin sau được chấm theo bài này.
    const practiceMatch = /^(?:ôn|on|luyện|luyen)\s*(\d{1,2})$/iu.exec(message.trim().normalize('NFC'));
    let question = message;
    if (practiceMatch) {
      const topics = practiceTopics(bundle.report);
      const topic = topics[Number(practiceMatch[1]) - 1];
      if (!topic) {
        await sendStyled(token, chatId, topics.length
          ? `Mục ôn tập hiện có ${topics.length} phần. Nhắn ôn 1 đến ôn ${topics.length}, hoặc nhắn 5 để xem danh sách.`
          : 'Chưa có phần nào cần ôn từ các bài đã chấm. Em có thể gửi ảnh đề hoặc gõ câu hỏi để mình giải cùng.');
        return '';
      }
      question = [`Mình muốn ôn phần "${topic}" (Toán, lớp ${bundle.report.className}). Lần này được viết dài hơn giới hạn 6 câu (tối đa khoảng 20 dòng). Hãy:`,
        '1. Tóm tắt kiến thức cần nhớ trong 2–4 gạch đầu dòng.',
        '2. Giải 1 ví dụ mẫu ngắn, trình bày từng bước.',
        '3. Ra 3 câu luyện từ dễ đến khó, đánh số Câu 1–3, CHƯA đưa đáp án.',
        '4. Kết bằng: làm xong nhắn đáp án (ví dụ "1) x=2  2) ...") hoặc gửi ảnh bài làm để được chấm.'].join('\n');
      recent = null;
    }
    // AI CHAT PH dùng key chat (PH_CHAT_VILAO_KEY), tách khỏi key chấm bài để theo dõi chi phí độc lập.
    // BOT CHUNG (26/11): mỗi lượt tính cho giáo viên chủ lớp — khoá Vilao riêng của GV, hoặc trừ ví; không thì chặn.
    const apiKey = String(process.env.PH_CHAT_VILAO_KEY || '');
    if (!apiKey) return AI_CHAT_REPLIES.unavailable;
    sendTyping(token, chatId); // "đang nhập..." trong lúc AI suy nghĩ — lỗi thì bỏ qua
    try {
      // Bài ôn (tóm tắt + ví dụ + 3 câu) dài hơn hẳn câu hỏi thường; model suy luận cần trần cao hơn.
      const caller = billedVilaoCaller(apiKey, PH_CHAT_MODEL, practiceMatch ? 5000 : 3000);
      const detail = await runForClassTeacher(bundle.teacherId, 'zaloBotChat', { classId, studentId },
        () => answerParentQuestionDetailed(caller, question, bundle.report, bundle.periodicIds, role, undefined, recentPromptContext(recent)));
      if (detail && practiceMatch) await savePractice(botId, userId, scope, detail.mathSource);
      if (!detail) return MENU_REPLIES.invalid;
      // Link cổng web lấy từ `joinCode` của CHÍNH lớp HS này (bundle vừa nạp theo link),
      // chèn ngay trước "Nhắn 0 để xem lại menu" để em luôn bấm được vào web.
      // Gửi THUẦN (không qua output() che link) như nhánh menu-link, nếu không URL
      // bị đổi thành "[đã ẩn liên kết]" và HS không bấm được.
      // Link chuẩn giaoandewey + PIN; câu trả lời AI không mang link đăng nhập một lần.
      const fullCaption = withWebPortalLink(detail.text, role, bundle.joinCode);
      // Thứ tự ưu tiên (chốt 28/10, bổ sung 29/10):
      // 1. AI vẽ được hình (khối geometry) → gửi ẢNH HÌNH kèm caption LỜI GIẢI ĐẦY ĐỦ
      //    (ảnh chỉ chứa hình vẽ, lời giải nằm ở caption — không phải lặp).
      // 2. Câu trả lời có công thức LaTeX → gửi ẢNH CÔNG THỨC KaTeX. Ảnh đã chứa TOÀN BỘ
      //    lời giải render đẹp nên caption CHỈ là lời nhắn ngắn + link lớp — KHÔNG lặp
      //    lại lời giải (chủ dự án 29/10: "đã đưa ảnh rồi thì không cần đưa text nữa").
      // 3. Không có gì → tin text như cũ.
      // Mọi bước render/upload/sendPhoto hỏng → fallback tin text đầy đủ (bot không im lặng).
      let photoSent = false;
      if (detail.geometry) {
        photoSent = await sendGeometryPhoto(token, chatId, detail.geometry, fullCaption, classId, sendPhoto);
      } else if (detail.hasMath) {
        // PHẢI truyền mathSource (còn LaTeX) — không phải text đã convert Unicode.
        const photoCaption = withWebPortalLink('Em xem lời giải trình bày đẹp trong ảnh nhé 👆', role, bundle.joinCode);
        photoSent = await sendMathFormulaPhoto(token, chatId, detail.mathSource, photoCaption, classId, sendPhoto);
      }
      if (!photoSent) await sendChatty(token, chatId, fullCaption);
      return '';
    } catch (error) {
      // Chỉ loại lỗi, không log nội dung tin nhắn.
      console.error(`[zalo-bot] ai chat failed practice=${Boolean(practiceMatch)} error=${error instanceof Error ? error.message.slice(0, 160) : 'unknown'}`);
      if (error instanceof AiKeyRequiredError || error instanceof SkipTierError) return AI_CHAT_REPLIES.teacherOff;
      return AI_CHAT_REPLIES.unavailable;
    }
  }
  return 'Tính năng trò chuyện tự nhiên chưa khả dụng. Dùng /help để xem lệnh.';
}

export async function handleZaloBotWebhook(req: VercelRequest, res: VercelResponse): Promise<boolean> {
  const token = text(process.env.ZALO_BOT_TOKEN); const botId = text(process.env.ZALO_BOT_ID);
  const allowedBots = set(process.env.ZALO_BOT_ALLOWED_IDS); const allowedUsers = set(process.env.ZALO_BOT_ALLOWED_USER_IDS);
  const configuredSecret = text(process.env.ZALO_BOT_WEBHOOK_SECRET);
  if (!token || !botId || !allowedBots.has(botId) || !configuredSecret) { console.error(`[zalo-bot] env check failed: missing=${!token ? 'token ' : ''}${!botId ? 'botId ' : ''}${!allowedBots.has(botId) ? 'allowedBots ' : ''}${!configuredSecret ? 'secret' : ''}`.trimEnd()); res.status(503).json({ kind: 'error', code: 'ZALO_BOT_UNAVAILABLE' }); return true; }
  const providedSecret = h(req.headers['x-bot-api-secret-token']);
  if (!secretEqual(providedSecret, configuredSecret)) { res.status(401).json({ kind: 'error', code: 'UNAUTHORIZED' }); return true; }
  let raw = '';
  // Zalo gọi webhook để VERIFY ngay sau setWebhook: body rỗng hoặc không phải JSON.
  // Trả 2xx để verify đạt; chỉ 400 khi body có nội dung mà sai cấu trúc (rác thật).
  try { raw = await readBody(req); } catch { res.status(200).json({ ok: true }); return true; }
  if (!raw.trim()) { res.status(200).json({ ok: true }); return true; }
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY) { res.status(400).json({ kind: 'error', code: 'INVALID_REQUEST' }); return true; }
  let body: any;
  try { body = JSON.parse(raw); } catch { res.status(400).json({ kind: 'error', code: 'INVALID_REQUEST' }); return true; }
  // Zalo verify webhook bằng event riêng `webhook.test` (body KHÔNG có `ok`/`result` như tin nhắn).
  // Đúng yêu cầu của Zalo: trả 200. Không phải tin nhắn người dùng nên không xử lý gì thêm.
  if (body?.event_name === 'webhook.test') { res.status(200).json({ ok: true }); return true; }
  // Lịch GitHub thực tế chạy cách nhau nhiều giờ: mỗi tin nhắn hợp lệ cũng kích một lượt đối soát BTVN có giới hạn 2 phút.
  try { kickHomeworkReconcile(getAdminDb()); } catch { /* scheduler vẫn là đường dự phòng */ }
  // Zalo Bot Platform (cấu trúc THẬT, đã xác minh bằng log): { event_name, message } ở cấp gốc.
  // Bản cũ đọc body.result.message (cấu trúc Zalo OA) nên không bao giờ khớp → mọi tin nhắn bị
  // coi là INVALID_REQUEST. Hỗ trợ cả hai để không phá client khác.
  const eventName = text(body?.event_name || body?.result?.event_name);
  const m = body?.message ?? body?.result?.message;
  const fromId = text(m?.from?.id); const chatId = text(m?.chat?.id ?? m?.chat_id);
  const msgDate = Number(m?.date); const msgId = text(m?.message_id);
  const msgText = text(m?.text);
  const chatType = text(m?.chat?.chat_type);
  const isGroupChat = chatType === 'GROUP';
  // Việc 4 — Zalo gửi ảnh (message.image.received): URL TẠM THỜI nằm ở m.photo (chuỗi) hoặc
  // m.photo.url / m.photo.attach_url (đối tượng), HOẶC m.photo_url (chuỗi, phiên bản payload mới).
  // URL này dùng 1 lần để tải về Storage ngay, không lưu lại.
  const rawPhoto: unknown = m?.photo ?? m?.photo_url;
  const photoUrl = eventName === 'message.image.received'
    ? (typeof rawPhoto === 'string' ? rawPhoto.trim()
      : rawPhoto && typeof rawPhoto === 'object' ? text((rawPhoto as Record<string, unknown>).url) || text((rawPhoto as Record<string, unknown>).attach_url) : '')
    : '';
  const isTextEvent = eventName === 'message.text.received';
  const isImageEvent = eventName === 'message.image.received';
  // Sticker/voice/unsupported: event hợp lệ theo docs Zalo Bot nhưng không có nội dung lệnh —
  // chấp nhận để không 400 (bot bị coi "im lặng" trước đây), chỉ trả lời hướng dẫn.
  // File/link (Zalo bổ sung 2026): nhóm đọc nội dung; chat riêng tạm trả hướng dẫn như sticker/voice.
  const isFileEvent = eventName === 'message.file.received';
  const isLinkEvent = eventName === 'message.link.received';
  const attachmentUrl = isFileEvent ? text(m?.file_url) : isLinkEvent ? text(m?.link_url) : '';
  const attachmentOk = (!isFileEvent && !isLinkEvent) || (/^https?:\/\//i.test(attachmentUrl) && attachmentUrl.length <= 2048);
  const isOtherEvent = eventName === 'message.sticker.received'
    || eventName === 'message.voice.received' || eventName === 'message.unsupported.received'
    || (!isGroupChat && (isFileEvent || isLinkEvent));
  if ((!isTextEvent && !isImageEvent && !isOtherEvent && !isFileEvent && !isLinkEvent) || !m || m.from?.is_bot !== false
    || (chatType !== 'PRIVATE' && !isGroupChat)
    || (chatType === 'PRIVATE' && fromId !== chatId)
    || (isGroupChat && (!fromId || !chatId || (!isTextEvent && !isImageEvent && !isFileEvent && !isLinkEvent) || !attachmentOk)) // nhóm: text, ảnh, file, link
    || !msgId || !Number.isInteger(msgDate) || msgDate < 1e12
    || Date.now() - msgDate > 300000 || msgDate - Date.now() > 60000
    || (isTextEvent && (!msgText || msgText.length > 2000))
    || (isImageEvent && (!/^https?:\/\//i.test(photoUrl) || photoUrl.length > 2048))) {
    // Không log nội dung/định danh — chỉ lý do + kiểu dữ liệu để chẩn đoán payload Zalo mới.
    const why = !m ? 'no-message' : (!isTextEvent && !isImageEvent && !isOtherEvent && !isFileEvent && !isLinkEvent) ? `event:${eventName.slice(0, 40)}`
      : m.from?.is_bot !== false ? 'is-bot' : (chatType !== 'PRIVATE' && !isGroupChat) ? `chat:${chatType.slice(0, 20)}`
      : (chatType === 'PRIVATE' && fromId !== chatId) ? 'from-chat-mismatch' : !msgId ? 'no-id'
      : (!Number.isInteger(msgDate) || msgDate < 1e12) ? 'bad-date' : (Date.now() - msgDate > 300000 || msgDate - Date.now() > 60000) ? `stale:${Date.now() - msgDate}`
      : isTextEvent ? `text-len:${msgText.length}` : `photo:type=${Array.isArray(rawPhoto) ? 'array' : typeof rawPhoto},len=${photoUrl.length},keys=${Object.keys(m).join('|').slice(0, 160)}`;
    console.error(`[zalo-bot] invalid event: ${why}`);
    res.status(400).json({ kind: 'error', code: 'INVALID_REQUEST' }); return true;
  }
  const me = await fetch(`${ORIGIN}/bot${encodeURIComponent(token)}/getMe`, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => null);
  const meBody = me && await me.json().catch(() => null);
  if (!me?.ok || meBody?.ok !== true || text(meBody?.result?.id) !== botId) { console.error(`[zalo-bot] getMe failed: http=${me ? me.status : 'fetch-error'} apiOk=${meBody?.ok === true} idMatch=${text(meBody?.result?.id) === botId}`); res.status(503).json({ kind: 'error', code: 'ZALO_BOT_UNAVAILABLE' }); return true; }
  // Nhóm Zalo (phương án B, chốt 3/11): chỉ trả lời khi ĐƯỢC @MENTION bot; chỉ giải toán/
  // kiến thức chung — KHÔNG dùng dữ liệu cá nhân nào (mọi thành viên nhóm cùng đọc được).
  if (isGroupChat) {
    const botName = text(meBody?.result?.display_name) || text(meBody?.result?.name);
    // Zalo thường gửi "câu hỏi + link" dạng TIN CHỮ (QA 10/12), không phải message.link.received: lấy link đầu tiên trong chữ.
    const linkInText = isTextEvent ? firstLinkIn(msgText) : '';
    const attachment = isFileEvent || isLinkEvent
      ? { kind: isFileEvent ? 'file' as const : 'link' as const, url: attachmentUrl, name: text(isFileEvent ? m?.file_name : m?.title).slice(0, 200) }
      : linkInText ? { kind: 'link' as const, url: linkInText } : undefined;
    const mentioned = mentionsBot(m as Record<string, unknown>, botId, botName);
    const question = stripMentions(m as Record<string, unknown>, msgTextOf(m as Record<string, unknown>), botName).slice(0, 1000);
    try {
      if (mentioned && isTextEvent && !attachment && !isPrivateGroupQuestion(question) && wantsLaterAttachment(question)) {
        await holdGroupQuestion(getAdminDb(), { botId, chatId, senderId: fromId, messageId: msgId, senderName: text(m?.from?.display_name ?? m?.from?.name), question });
        res.status(200).json({ ok: true }); return true;
      }
      if ((isImageEvent || isFileEvent) && !question.trim()) {
        const held = await takeGroupQuestion(getAdminDb(), { botId, chatId, senderId: fromId, eventId: msgId });
        if (held) {
          const queued = await enqueueAndDrainGroupMessage(getAdminDb(), {
            token, botId, chatId, messageId: msgId, senderId: fromId, senderName: held.senderName,
            kind: isImageEvent ? 'image' : 'text', question: held.question,
            ...(isImageEvent ? { photoUrl } : {}), ...(attachment ? { attachment } : {}),
          });
          if (queued === 'full') await sendStyled(token, chatId, groupBusyReply, false);
          res.status(200).json({ ok: true }); return true;
        }
      }
    } catch (error) {
      console.error(`[zalo-bot] group follow-up failed: ${error instanceof Error ? error.name : 'unknown'}`);
      res.status(503).json({ kind: 'error', code: 'ZALO_BOT_UNAVAILABLE' }); return true;
    }
    if (!mentioned) {
      // Không @bot: không trả lời (khỏi làm phiền nhóm). File/ảnh/link thì nhớ 15 phút cho đúng người gửi.
      // Ghi tên trường (không ghi nội dung) để biết Zalo gửi sự kiện "trả lời tin của bot" ra sao.
      console.log(`[zalo-group] no-mention event=${eventName.slice(0, 40)} keys=${Object.keys(m).join('|').slice(0, 200)}`);
      if (isImageEvent || attachment) await rememberUnmentionedAttachment(getAdminDb(), { botId, chatId, senderId: fromId, ...(isImageEvent ? { photoUrl } : {}), ...(attachment ? { attachment } : {}) }).catch(() => undefined);
      res.status(200).json({ ok: true }); return true;
    }
    try {
      const queued = await enqueueAndDrainGroupMessage(getAdminDb(), {
        token, botId, chatId, messageId: msgId, senderId: fromId,
        senderName: text(m?.from?.display_name ?? m?.from?.name),
        kind: isImageEvent ? 'image' : 'text', question, ...(isImageEvent ? { photoUrl } : {}), ...(attachment ? { attachment } : {}),
      });
      if (queued === 'full') await sendStyled(token, chatId, groupBusyReply, false);
    } catch (error) {
      console.error(`[zalo-bot] group queue failed: ${(error instanceof Error ? `${error.name}: ${error.message.slice(0, 160)}` : 'unknown')}`);
      res.status(503).json({ kind: 'error', code: 'ZALO_BOT_UNAVAILABLE' }); return true;
    }
    res.status(200).json({ ok: true }); return true;
  }
  const senderId = fromId;
  const command = msgText.split(/\s+/, 1)[0];
  if (allowedUsers.size && !allowedUsers.has(senderId)) { res.status(200).json({ ok: true }); return true; }
  if (!allowedUsers.size && command.startsWith('/') && command !== '/link' && command !== '/khoiphuc') {
    try { await resolveChannelActor('zalo_bot' as any, botId, senderId, chatId); }
    catch (error) {
      // Ambiguous = người gửi ĐÃ liên kết (vd PH 2 con) — cho vào dispatch xử lý bình thường.
      if (!/Ambiguous channel links/i.test((error as Error).message ?? '')) {
        // Người lạ nhắn /start hay lệnh gì cũng phải nhận hướng dẫn liên kết (guard 1 tin/5 phút
        // chống spam), không được im lặng — HS mới bấm vào bot thường gửi /start trước tiên.
        if (await canReplyToStranger(getAdminDb(), botId, senderId)) await send(token, chatId, STRANGER_HINT);
        res.status(200).json({ ok: true }); return true;
      }
    }
  }
  // CHỐNG GỬI TRÙNG 2 LỚP (lỗi thật 29/10: nhắn "0" nhận menu 2 lần, log cho thấy 2 request
  // cách nhau 1,2 giây nhưng message_id khác nhau → khoá theo msgId không bắt được):
  // 1. Theo message_id — đúng khi Zalo gửi lại NGUYÊN payload (retry).
  // 2. Theo (bot, người gửi, nội dung) trong 10 GIÂY — bắt trường hợp Zalo gửi 2 event cho cùng
  //    một tin. Chọn 10s (không phải 90s): đủ gộp bản trùng cách nhau ~1s, vẫn cho HS cố ý
  //    nhắn lại "0" hay hỏi lại cùng câu ngay sau đó.
  const contentKey = `zalo_bot_c_${crypto.createHash('sha256').update(`${botId}:${senderId}:${chatId}:${isTextEvent ? msgText : photoUrl}`).digest('hex')}`;
  const nonce = `zalo_bot_${crypto.createHash('sha256').update(`${botId}:${senderId}:${chatId}:${msgId}`).digest('hex')}`;
  try {
    await claimAssistantRequestNonce(nonce);
    await claimAssistantRequestNonce(contentKey, Date.now(), undefined, 10_000);
  } catch (error) {
    if (/replay/i.test(error instanceof Error ? error.message : '')) { res.status(200).json({ ok: true }); return true; }
    console.error(`[zalo-bot] nonce claim failed: ${(error instanceof Error ? error.message : 'unknown').slice(0, 200)}`);
    res.status(503).json({ kind: 'error', code: 'ZALO_BOT_UNAVAILABLE' }); return true;
  }  let reply = 'Tính năng chưa khả dụng.';
  try {
    if (isImageEvent) {
      // Ảnh HS gửi: nội dung do hệ tự dựng → gửi sendStyled (không qua output() che nội dung).
      reply = await dispatchPhotoMessage(token, botId, senderId, chatId, photoUrl, msgText, msgDate);
      if (reply) await sendStyled(token, chatId, reply);
      res.status(200).json({ ok: true }); return true;
    }
    if (isOtherEvent) {
      // HS bấm vào bot thường gửi sticker/voice trước. Người lạ nhận gợi ý liên kết
      // (giữ guard 1 tin/5 phút); đã liên kết → hướng dẫn dùng văn bản/ảnh; không chạy dispatch lệnh.
      const linked = await resolveAnyActor(botId, senderId, chatId);
      reply = '';
      if (linked === 'ambiguous') reply = 'Tài khoản đã liên kết nhiều hồ sơ học sinh. Vui lòng liên hệ thầy cô để chọn đúng hồ sơ cần xem.';
      else if (linked) reply = 'Bot chỉ xử lý tin nhắn văn bản và hình ảnh. Nhắn 0 để xem menu.';
      else if (await canReplyToStranger(getAdminDb(), botId, senderId)) reply = STRANGER_HINT;
      if (reply) await send(token, chatId, reply);
      res.status(200).json({ ok: true }); return true;
    }
    reply = await dispatch(token, botId, senderId, chatId, msgText);
  } catch (error) {
    // Log CHỈ loại lỗi + message ngắn (không log nội dung tin nhắn/URL ảnh — có định danh).
    console.error(`[zalo-bot] dispatch failed event=${eventName} image=${isImageEvent} error=${error instanceof Error ? `${error.name}: ${error.message.slice(0, 160)}` : 'unknown'}`);
    reply = 'Không thể thực hiện yêu cầu. Dùng /help để xem lệnh.';
  }
  if (reply) await send(token, chatId, reply); res.status(200).json({ ok: true }); return true;
}
