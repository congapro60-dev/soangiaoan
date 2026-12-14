/**
 * Việc dài của bot nhóm (giáo án, slide): chạy SAU khi hàng chờ nhóm đã báo "đang soạn",
 * mỗi tin chỉ chạy một lần (tài liệu assistantZaloGroupJobs tạo bằng create() — webhook gửi lại thì bỏ qua).
 */
import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { GroupQueueMessage, GroupQueueReceipt } from './_assistant-zalo-group-queue.js';
import { sendGroupArtifact } from './_assistant-zalo-artifact.js';
import { generateDeck, renderDeckPptx } from './_assistant-zalo-slides.js';
import { generateToanLessonMarkdown, lessonDocx, lessonInvoke, lessonPdf } from './_assistant-zalo-lesson.js';

export type GroupJob =
  | { kind: 'lesson'; topic: string; grade: string; format: 'docx' | 'pdf'; request: string }
  | { kind: 'slides'; topic: string; grade: string; request: string; fromAttachment: boolean };
const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const teacherOnlyReply = (what: string): string =>
  `Việc ${what} dùng khoá AI của thầy cô nên chỉ tài khoản Zalo đã liên kết vai giáo viên mới yêu cầu được. Thầy cô liên kết trong Cài đặt của web SmartPlan nhé.`;

export const lessonFilename = (topic: string, grade: string, ext: string): string => {
  const base = `${ext === 'pptx' ? 'Slide' : 'Giao an'} ${topic}${grade ? ` lop ${grade}` : ''}`.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'Giao_an';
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
  try {
    const markdown = await generateToanLessonMarkdown({ topic: job.topic, grade: job.grade, requirement: job.request, invoke });
    const bytes = job.format === 'pdf' ? await lessonPdf(markdown) : await lessonDocx(job.topic, markdown);
    const filename = lessonFilename(job.topic, job.grade, job.format);
    const receipt = await sendGroupArtifact(input.token, message.chatId, { format: job.format, filename, mimeType: job.format === 'pdf' ? 'application/pdf' : DOCX_MIME, bytes: Buffer.from(bytes) }, '');
    console.log('[zalo-job] lesson', job.format, Math.round((Date.now() - started) / 1000), 's', receipt);
    if (receipt === 'sent') await input.quote(`Giáo án "${job.topic}" đã xong (file ${filename} ở trên). Thầy cô soát lại trước khi dùng nhé ✅`);
    else if (receipt === 'rejected') await input.quote('Mình soạn xong nhưng Zalo chưa nhận file. Thầy cô thử lại sau ít phút nhé.');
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
    const receipt = await sendGroupArtifact(input.token, input.message.chatId, { format: 'docx', filename, mimeType: PPTX_MIME, bytes }, '');
    console.log('[zalo-job] slides', slides.length, Math.round((Date.now() - started) / 1000), 's', receipt);
    if (receipt === 'sent') await input.quote(`Slide "${job.topic}" (${slides.length} trang, kèm ghi chú cho GV) đã xong, file ${filename} ở trên ✅`);
    else if (receipt === 'rejected') await input.quote('Mình làm xong slide nhưng Zalo chưa nhận file. Thầy cô thử lại sau ít phút nhé.');
  } catch (error) {
    console.error('[zalo-job] slides failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown');
    await input.quote(`Mình chưa làm xong slide "${job.topic}" do dịch vụ AI gặp lỗi. Thầy cô gửi lại yêu cầu sau ít phút nhé.`);
  }
}
