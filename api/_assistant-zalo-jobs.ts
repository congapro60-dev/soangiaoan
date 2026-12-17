/**
 * Việc dài của bot nhóm (giáo án, slide): chạy SAU khi hàng chờ nhóm đã báo "đang soạn",
 * mỗi tin chỉ chạy một lần (tài liệu assistantZaloGroupJobs tạo bằng create() — webhook gửi lại thì bỏ qua).
 */
import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { GroupQueueMessage, GroupQueueReceipt } from './_assistant-zalo-group-queue.js';
import { buildGroupArtifact, pptxArtifact, sendGroupArtifact } from './_assistant-zalo-artifact.js';
import { generateDeck, renderDeckPptx } from './_assistant-zalo-slides.js';
import { buildExamGeneratePrompt } from '../src/lib/examPrompt.js';
import { createDocumentSkeleton } from '../src/lib/documentSkeleton.js';
import { applyExamRequest, parseExamTemplateContract, validateExamOutput } from '../src/lib/examTemplateContract.js';
import { preprocessExamMarkdown, preprocessOptionGridsForWord } from '../src/utils/examMarkdown.js';
import { renderWordNodeBuffer } from '../src/utils/renderWordCore.js';
import { generateToanLessonMarkdown, lessonDocx, lessonInvoke, lessonPdf } from './_assistant-zalo-lesson.js';

export type GroupJob =
  | { kind: 'lesson'; topic: string; grade: string; format: 'docx' | 'pdf'; request: string }
  | { kind: 'slides'; topic: string; grade: string; request: string; fromAttachment: boolean }
  | { kind: 'exam'; topic: string; grade: string; request: string; templateName: string };
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const teacherOnlyReply = (what: string): string =>
  `Việc ${what} dùng khoá AI của thầy cô nên chỉ tài khoản Zalo đã liên kết vai giáo viên mới yêu cầu được. Thầy cô liên kết trong Cài đặt của web SmartPlan nhé.`;

export const lessonFilename = (topic: string, grade: string, ext: string): string => {
  // Tên đề thường đã bắt đầu bằng "Đề …" → không thêm tiền tố "De kiem tra" lặp lại.
  const prefix = ext === 'pptx' ? 'Slide' : ext === 'exam' ? (/^\s*đề(?=\s|$)/iu.test(topic) ? '' : 'De kiem tra') : 'Giao an';
  const base = `${prefix} ${topic}${grade ? ` lop ${grade}` : ''}`.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^[a-z]/, c => c.toUpperCase()).slice(0, 80) || 'Giao_an';
  return `${base}.${ext}`;
};

type RunInput = {
  token: string;
  queueId: string;
  message: GroupQueueMessage;
  job: GroupJob;
  post: (body: Record<string, unknown>) => Promise<GroupQueueReceipt>;
  quote: (text: string) => Promise<GroupQueueReceipt>;
  /** Giáo án người hỏi vừa gửi (nhớ 15 phút) để làm slide, nếu có. */
  loadLesson?: () => Promise<string | null>;
};

type ArtifactSender = (token: string, chatId: string, artifact: { format: 'docx' | 'pdf' | 'pptx'; filename: string; mimeType: string; bytes: Buffer }, caption?: string) => Promise<GroupQueueReceipt>;
export type CompanionReceipts = { docx: GroupQueueReceipt; pdf: GroupQueueReceipt | 'unavailable' };

/** Gửi độc lập hai bản để lỗi Word không chặn bản PDF xem trên điện thoại. */
export const sendWordAndPdf = async (
  input: Pick<RunInput, 'token' | 'message'>,
  docx: Buffer,
  pdf: Buffer | null,
  filename: string,
  sendArtifact: ArtifactSender = sendGroupArtifact,
): Promise<CompanionReceipts> => {
  const docxReceipt = await sendArtifact(input.token, input.message.chatId, { format: 'docx', filename, mimeType: DOCX_MIME, bytes: docx }, '').catch(() => 'unknown' as const);
  const pdfReceipt = pdf?.length
    ? await sendArtifact(input.token, input.message.chatId, { format: 'pdf', filename: filename.replace(/\.docx$/, '.pdf'), mimeType: 'application/pdf', bytes: pdf }, '').catch(() => 'unknown' as const)
    : 'unavailable' as const;
  if (pdfReceipt !== 'sent') console.error('[zalo-job] pdf send', pdfReceipt);
  return { docx: docxReceipt, pdf: pdfReceipt };
};

const companionReply = (label: string, receipts: CompanionReceipts): string => {
  if (receipts.docx === 'sent' && receipts.pdf === 'sent') return `${label} đã xong: file Word để chỉnh sửa và file PDF để xem trên điện thoại (công thức hiển thị đầy đủ) ở trên. Thầy cô soát lại trước khi dùng nhé ✅`;
  if (receipts.docx === 'sent') return `${label} đã gửi file Word. Bản PDF chưa gửi được, thầy cô thử yêu cầu lại sau ít phút nhé.`;
  if (receipts.pdf === 'sent') return `${label} đã gửi file PDF để xem trên điện thoại. Bản Word chưa gửi được, thầy cô thử yêu cầu lại sau ít phút nhé.`;
  return `${label} soạn xong nhưng Zalo chưa nhận được file. Thầy cô thử lại sau ít phút nhé.`;
};

/** Giữ chỗ chạy: false khi tin này đã (hoặc đang) được chạy ở request khác. */
export const claimGroupJob = async (db: Firestore, queueId: string, messageId: string, job: GroupJob): Promise<boolean> => {
  const id = crypto.createHash('sha256').update(`${queueId}:${messageId}`).digest('hex').slice(0, 40);
  try {
    await db.collection('assistantZaloGroupJobs').doc(id).create({ kind: job.kind, topic: job.topic, status: 'running', startedAt: Date.now(), ttlAt: new Date(Date.now() + 7 * 86_400_000) });
    return true;
  } catch { return false; }
};

export async function runGroupJob(db: Firestore, input: RunInput): Promise<void> {
  const { message, job } = input;
  if (!await claimGroupJob(db, input.queueId, message.id, job)) return;
  const invoke = lessonInvoke();
  if (!invoke) { await input.quote('Máy chủ chưa cấu hình AI soạn giáo án. Thầy cô báo quản trị giúp mình nhé.'); return; }
  const started = Date.now();
  if (job.kind === 'slides') return runSlidesJob(input, invoke, started);
  if (job.kind === 'exam') return runExamJob(input, invoke, started);
  try {
    const markdown = await generateToanLessonMarkdown({ topic: job.topic, grade: job.grade, requirement: job.request, invoke });
    // Luôn gửi cả Word (để sửa) và PDF (điện thoại/Zalo không hiển thị được công thức trong Word).
    const docx = Buffer.from(await lessonDocx(job.topic, markdown));
    const pdf = await lessonPdf(markdown).then(b => Buffer.from(b)).catch(error => { console.error('[zalo-job] lesson pdf failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown'); return null; });
    const filename = lessonFilename(job.topic, job.grade, 'docx');
    const receipts = await sendWordAndPdf(input, docx, pdf, filename);
    console.log('[zalo-job] lesson', job.format, Math.round((Date.now() - started) / 1000), 's', receipts);
    await input.quote(companionReply(`Giáo án "${job.topic}"`, receipts));
  } catch (error) {
    console.error('[zalo-job] lesson failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown');
    await input.quote(`Mình chưa soạn xong giáo án "${job.topic}" do dịch vụ AI gặp lỗi. Thầy cô gửi lại yêu cầu sau ít phút nhé.`);
  }
}

/** Slide theo chuẩn slide Toán của chủ máy (_assistant-zalo-slides): dàn ý → chi tiết → HTML+KaTeX → PPTX. */
async function runSlidesJob(input: RunInput, invoke: NonNullable<ReturnType<typeof lessonInvoke>>, started: number): Promise<void> {
  const job = input.job as Extract<GroupJob, { kind: 'slides' }>;
  try {
    let lesson = job.fromAttachment && input.loadLesson ? await input.loadLesson() : null;
    if (!lesson) lesson = await generateToanLessonMarkdown({ topic: job.topic, grade: job.grade, requirement: job.request, invoke });
    const slides = await generateDeck(lesson.slice(0, 60_000), job.topic, invoke);
    const bytes = await renderDeckPptx(slides, job.topic);
    const filename = lessonFilename(job.topic, job.grade, 'pptx');
    const receipt = await sendGroupArtifact(input.token, input.message.chatId, pptxArtifact(filename, bytes), '');
    console.log('[zalo-job] slides', slides.length, Math.round((Date.now() - started) / 1000), 's', receipt);
    if (receipt === 'sent') await input.quote(`Slide "${job.topic}" (${slides.length} trang, kèm ghi chú cho GV) đã xong, file ${filename} ở trên ✅`);
    else if (receipt === 'rejected') await input.quote('Mình làm xong slide nhưng Zalo chưa nhận file. Thầy cô thử lại sau ít phút nhé.');
  } catch (error) {
    console.error('[zalo-job] slides failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown');
    await input.quote(`Mình chưa làm xong slide "${job.topic}" do dịch vụ AI gặp lỗi. Thầy cô gửi lại yêu cầu sau ít phút nhé.`);
  }
}

/**
 * Đề kiểm tra theo đề mẫu GV gửi — đúng chuỗi "Bảng Kiểm tra" của web: buildExamGeneratePrompt (đề mẫu + bộ khung
 * createDocumentSkeleton) → AI → <exam_content> → preprocessExamMarkdown → Word renderWordCore (đáp án sang trang riêng).
 */
export const extractExamContent = (raw: string): string => {
  const match = raw.match(/<exam_content>([\s\S]*?)(?:<\/exam_content>|$)/i);
  return (match ? match[1] : raw).replace(/<\/?(?:thinking|audit_report|exam_content|answer_key)>/g, '').trim();
};

export const splitExamSources = (text: string): { template: string; markingGuide: string } => {
  const marker = /(?:^|\n)\s*=====\s*HƯỚNG DẪN CHẤM KÈM\s*=====\s*/iu;
  const match = marker.exec(text);
  if (!match || match.index === undefined) return { template: text, markingGuide: '' };
  return { template: text.slice(0, match.index).trim(), markingGuide: text.slice(match.index + match[0].length).trim() };
};

async function runExamJob(input: RunInput, invoke: NonNullable<ReturnType<typeof lessonInvoke>>, started: number): Promise<void> {
  const job = input.job as Extract<GroupJob, { kind: 'exam' }>;
  try {
    const sources = splitExamSources(input.loadLesson ? await input.loadLesson() || '' : '');
    if (!sources.template) { await input.quote('Mình không còn giữ đề mẫu (chỉ nhớ 15 phút). Thầy cô gửi lại file đề mẫu rồi tag mình kèm yêu cầu nhé.'); return; }
    const template = sources.template.slice(0, 40_000);
    const sample = { id: 'zalo-sample', name: job.templateName, type: job.templateName.split('.').pop() || 'docx', content: template, category: 'sample' as const, skeleton: createDocumentSkeleton(template, job.templateName) };
    const contract = applyExamRequest(parseExamTemplateContract(template), job.request);
    const prompt = buildExamGeneratePrompt(null, job.request, sample as any, undefined, sources.markingGuide || null);
    let raw = await invoke(prompt);
    let markdown = preprocessExamMarkdown(extractExamContent(raw), { listifyOptions: false })
      .replace(/^(#{1,6}[ \t]*)\*\*([^*\n]+)\*\*[ \t]*$/gm, '$1$2');
    let validation = validateExamOutput(markdown, contract);
    if (!validation.ok) {
      raw = await invoke(`${prompt}\n\nBẢN NHÁP TRƯỚC KHÔNG ĐẠT: ${validation.issues.join('; ')}. Hãy sửa toàn bộ và trả lại một bản hoàn chỉnh duy nhất trong <exam_content>.\nBẢN NHÁP:\n${markdown.slice(0, 40_000)}`);
      markdown = preprocessExamMarkdown(extractExamContent(raw), { listifyOptions: false })
        .replace(/^(#{1,6}[ \t]*)\*\*([^*\n]+)\*\*[ \t]*$/gm, '$1$2');
      validation = validateExamOutput(markdown, contract);
    }
    if (markdown.length < 200) throw new Error('Đề quá ngắn');
    if (!validation.ok) {
      console.error('[zalo-job] exam rejected:', validation.issues.slice(0, 6).join('; '));
      await input.quote(`Mình đã soạn hai lần nhưng đề vẫn còn lỗi nên chưa gửi: ${validation.issues.slice(0, 4).join('; ')}. Thầy cô gửi lại yêu cầu, ghi rõ số câu và thời gian mong muốn nhé.`);
      return;
    }
    if (validation.warnings.length) console.warn('[zalo-job] exam warnings:', validation.warnings.slice(0, 6).join('; '));
    const title = job.topic || 'De kiem tra';
    const renderMarkdown = preprocessOptionGridsForWord(markdown);
    const bytes = Buffer.from(await renderWordNodeBuffer({ title: '', content: renderMarkdown, orientation: 'portrait' }));
    const pdf = await buildGroupArtifact({ format: 'pdf', title, content: renderMarkdown }).then(a => a.bytes).catch(error => { console.error('[zalo-job] exam pdf failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown'); return null; });
    const filename = lessonFilename(title, job.grade, 'exam').replace(/\.exam$/, '.docx');
    const receipts = await sendWordAndPdf(input, bytes, pdf, filename);
    console.log('[zalo-job] exam', Math.round((Date.now() - started) / 1000), 's', receipts);
    await input.quote(companionReply(`Đề "${title}" theo mẫu ${job.templateName} (đáp án ở trang cuối)`, receipts) + (validation.warnings.length ? `\nCần soát thêm: ${validation.warnings.slice(0, 4).join('; ')}.` : ''));
  } catch (error) {
    console.error('[zalo-job] exam failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown');
    await input.quote('Mình chưa soạn xong đề do dịch vụ AI gặp lỗi. Thầy cô gửi lại yêu cầu sau ít phút nhé.');
  }
}
