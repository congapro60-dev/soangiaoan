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
import { checkTikzWithKroki } from '../src/lib/krokiRender.js';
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

const JOBS = 'assistantZaloGroupJobs';
const jobRef = (db: Firestore, queueId: string, messageId: string) =>
  db.collection(JOBS).doc(crypto.createHash('sha256').update(`${queueId}:${messageId}`).digest('hex').slice(0, 40));

/** Giữ chỗ chạy: false khi tin này đã (hoặc đang) được chạy ở request khác. Lưu người nhờ để báo lại nếu việc bị đứt. */
export const claimGroupJob = async (db: Firestore, queueId: string, message: Pick<GroupQueueMessage, 'id' | 'botId' | 'chatId' | 'senderName' | 'question'>, job: GroupJob, now = Date.now()): Promise<boolean> => {
  try {
    await jobRef(db, queueId, message.id).create({ kind: job.kind, topic: job.topic, status: 'running', startedAt: now, ttlAt: new Date(now + 7 * 86_400_000),
      botId: message.botId, chatId: message.chatId, senderName: message.senderName, question: message.question.slice(0, 300) });
    return true;
  } catch (error) {
    if ((error as { code?: number })?.code === 6 || /exist/i.test(error instanceof Error ? error.message : '')) return false;
    // Lỗi mạng khi ghi sổ không được làm mất việc đã báo "đang soạn".
    console.error('[zalo-job] claim failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown');
    return true;
  }
};

export const finishGroupJob = async (db: Firestore, queueId: string, messageId: string): Promise<void> => {
  await jobRef(db, queueId, messageId).update({ status: 'done', finishedAt: Date.now() })
    .catch(error => console.error('[zalo-job] finish failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown'));
};

/** Cloud Run cắt request sau 900 giây nên quá mốc này việc còn "running" chắc chắn đã đứt. */
export const JOB_DEAD_MS = 20 * 60_000;
const JOB_NAME = { exam: 'soạn đề', lesson: 'soạn giáo án', slides: 'làm slide' } as const;

/** Lịch 15 phút gọi: báo người nhờ đúng một lần khi việc dài bị đứt. Không tự soạn lại vì tốn tiền AI. */
export const sweepInterruptedJobs = async (
  db: Firestore, botId: string, notify: (message: GroupQueueMessage, text: string) => Promise<GroupQueueReceipt>, now = Date.now(),
): Promise<number> => {
  const running = await db.collection(JOBS).where('status', '==', 'running').limit(50).get();
  let notified = 0;
  for (const doc of running.docs) {
    const seen = doc.data();
    if (now - seen.startedAt < JOB_DEAD_MS || seen.botId && seen.botId !== botId) continue;
    // Bản ghi trước 23/12 không có người nhờ; việc đứt quá một ngày báo cũng không còn ích.
    const worth = Boolean(seen.chatId) && now - seen.startedAt < 86_400_000;
    const claimed = await db.runTransaction(async tx => {
      if ((await tx.get(doc.ref)).data()?.status !== 'running') return false;
      tx.update(doc.ref, { status: worth ? 'interrupted' : 'expired', finishedAt: now });
      return true;
    });
    if (!claimed || !worth) continue;
    const text = `Việc ${JOB_NAME[seen.kind as GroupJob['kind']]} "${seen.topic}" bị dừng giữa chừng do máy chủ gặp sự cố, nên có thể chưa gửi đủ file. Thầy cô gửi lại yêu cầu giúp mình nhé${seen.kind === 'exam' ? ' (nhớ gửi lại file đề mẫu, vì mình chỉ giữ file 15 phút)' : ''}.`;
    const receipt = await notify({ id: doc.id, botId, chatId: seen.chatId, senderId: '', senderName: seen.senderName, sourceMessageId: doc.id, kind: 'text', question: seen.question, queuedAt: seen.startedAt }, text)
      .catch(() => 'unknown' as const);
    console.warn('[zalo-job] interrupted', seen.kind, receipt);
    notified++;
  }
  return notified;
};

/** Nơi gọi đã giữ chỗ bằng claimGroupJob. Nếu ném lỗi thì việc vẫn là "running" để lịch 15 phút báo người nhờ. */
export async function runGroupJob(db: Firestore, input: RunInput): Promise<void> {
  await runJob(input);
  await finishGroupJob(db, input.queueId, input.message.id);
}

async function runJob(input: RunInput): Promise<void> {
  const { job } = input;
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
  return (match ? match[1] : raw.replace(/<thinking>[\s\S]*?<\/thinking>/g, '')).replace(/<\/?(?:thinking|audit_report|exam_content|answer_key)>/g, '').trim();
};

export const splitExamSources = (text: string): { template: string; markingGuide: string } => {
  const marker = /(?:^|\n)\s*=====\s*HƯỚNG DẪN CHẤM KÈM\s*=====\s*/iu;
  const match = marker.exec(text);
  if (!match || match.index === undefined) return { template: text, markingGuide: '' };
  return { template: text.slice(0, match.index).trim(), markingGuide: text.slice(match.index + match[0].length).trim() };
};

/** Quy tắc riêng cho đề soạn qua bot: có chỗ nháp riêng, đề mới thật sự, đáp án ghi một lần, hình vẽ được. */
export const ZALO_EXAM_RULES = `
QUY TẮC BỔ SUNG (ưu tiên hơn mọi quy tắc phía trên nếu khác nhau):
1. TỰ KIỂM TRA TRƯỚC KHI VIẾT (không viết nháp ra ngoài, gọn để còn chỗ viết đề): giải nhanh từng câu, kiểm tra trắc nghiệm có đúng một phương án đúng, từng ý Đúng/Sai có kết luận chắc chắn. Câu nào số liệu xấu thì đổi số liệu trước khi viết. Chỉ viết ra bản đề và đáp án cuối cùng trong <exam_content>.
2. ĐỀ MỚI: giữ chủ đề, dạng và mức độ của từng câu mẫu nhưng phải đổi số liệu VÀ đổi đối tượng hoặc cách hỏi. Không chép nguyên câu nào của mẫu, kể cả câu lý thuyết; không chép số liệu của bài tự luận.
3. ĐÁP ÁN GHI MỘT LẦN: một bảng cho mỗi phần trắc nghiệm, rồi lời giải ngắn từng câu, tự luận có thang điểm từng bước. Phải trùng với kết quả đã chốt trong nháp. Không có lời tự sửa, không có bảng thứ hai, không viết "chốt", "xem lại", "chính thức". Đáp án đúng phân bố đều A, B, C, D.
4. ĐẦU ĐỀ: giữ các dòng như mẫu, mỗi dòng một đoạn. Mã đề ghi "........" để giáo viên điền; không chép số thứ tự đề và không ghi số trang của mẫu.
5. HÌNH VẼ: mỗi hình là một khối \`\`\`tikz chứa đúng một môi trường tikzpicture hoàn chỉnh, đặt ngay sau câu hỏi. Chữ trong hình chỉ dùng kí hiệu toán ($x$, $y$, $O$, $A$, $40^\\circ$), không viết chữ tiếng Việt. Hình phải khớp số liệu của câu và không để lộ đáp án.
`;

const TIKZ_LIBRARIES = '\\usetikzlibrary{patterns,calc,angles,quotes,arrows.meta,intersections}';
const TIKZ_BLOCK = /```(?:tikz|latex|tex)?[ \t]*\n([\s\S]*?\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}[\s\S]*?)\n?```/g;

/** Vẽ thử từng hình TikZ; hình lỗi trả về kèm lí do để AI sửa, hình tốt được thêm thư viện cần dùng. */
export const prepareExamFigures = async (markdown: string, check: typeof checkTikzWithKroki = checkTikzWithKroki): Promise<{ markdown: string; errors: string[]; withoutBroken: string }> => {
  // AI đôi khi quên khối ```: bọc lại để không in mã thô ra đề.
  const fenced = markdown.replace(/(```[\s\S]*?```)|(\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\})/g, (_all, block?: string, bare?: string) => block ?? `\n\n\`\`\`tikz\n${bare}\n\`\`\`\n\n`);
  const blocks = [...fenced.matchAll(TIKZ_BLOCK)].map(match => ({ all: match[0], code: `${TIKZ_LIBRARIES}\n${match[1].trim()}` }));
  const results = await Promise.all(blocks.map(block => check(block.code)));
  let ready = fenced, withoutBroken = fenced;
  const errors: string[] = [];
  blocks.forEach((block, index) => {
    const good = `\`\`\`tikz\n${block.code}\n\`\`\``;
    ready = ready.replace(block.all, () => good);
    withoutBroken = withoutBroken.replace(block.all, () => results[index].ok ? good : '*[Hình này máy chưa vẽ được, thầy cô bổ sung]*');
    if (!results[index].ok) errors.push(`hình ${index + 1} không vẽ được (${results[index].error.slice(0, 160)})`);
  });
  return { markdown: ready, errors, withoutBroken };
};

/** Bản PDF: dòng đầu "ĐỀ KIỂM TRA …" làm tiêu đề, khỏi in thêm tên đề lặp lại phía trên. */
export const examPdfContent = (markdown: string): string => markdown.replace(/^\s*(?:\*\*)?(ĐỀ\s[^\n*]{3,110})(?:\*\*)?[ \t]*(?=\n|$)/u, '# $1');

async function runExamJob(input: RunInput, invoke: NonNullable<ReturnType<typeof lessonInvoke>>, started: number): Promise<void> {
  const job = input.job as Extract<GroupJob, { kind: 'exam' }>;
  try {
    const sources = splitExamSources(input.loadLesson ? await input.loadLesson() || '' : '');
    if (!sources.template) { await input.quote('Mình không còn giữ đề mẫu (chỉ nhớ 15 phút). Thầy cô gửi lại file đề mẫu rồi tag mình kèm yêu cầu nhé.'); return; }
    const template = sources.template.slice(0, 40_000);
    const sample = { id: 'zalo-sample', name: job.templateName, type: job.templateName.split('.').pop() || 'docx', content: template, category: 'sample' as const, skeleton: createDocumentSkeleton(template, job.templateName) };
    const contract = applyExamRequest(parseExamTemplateContract(template), job.request);
    const prompt = `${buildExamGeneratePrompt(null, job.request, sample as any, undefined, sources.markingGuide || null)}\n${ZALO_EXAM_RULES}`;
    const draft = async (input: string) => {
      const text = preprocessExamMarkdown(extractExamContent(await invoke(input)), { listifyOptions: false })
        .replace(/^(#{1,6}[ \t]*)\*\*([^*\n]+)\*\*[ \t]*$/gm, '$1$2');
      const figures = await prepareExamFigures(text);
      return { text, figures, validation: validateExamOutput(text, contract) };
    };
    let result = await draft(prompt);
    const problems = [...result.validation.issues, ...result.figures.errors];
    if (problems.length) {
      console.warn('[zalo-job] exam retry:', problems.slice(0, 6).join('; '));
      const second = await draft(`${prompt}\n\nBẢN NHÁP TRƯỚC KHÔNG ĐẠT: ${problems.join('; ')}. Hãy sửa các lỗi đó và trả lại một bản hoàn chỉnh duy nhất trong <exam_content>.\nBẢN NHÁP:\n${result.text.slice(0, 40_000)}`);
      // Chỉ lấy bản sửa khi không tệ hơn (bản đầu có thể chỉ hỏng hình).
      if (second.validation.ok || !result.validation.ok) result = second;
    }
    const { validation, figures } = result;
    const markdown = figures.withoutBroken;
    validation.warnings.push(...figures.errors.map(error => error.replace(/ \(.*$/s, '')));
    if (markdown.length < 200) throw new Error('Đề quá ngắn');
    if (!validation.ok) {
      console.error('[zalo-job] exam rejected:', validation.issues.slice(0, 6).join('; '));
      await input.quote(`Mình đã soạn hai lần nhưng đề vẫn còn lỗi nên chưa gửi: ${validation.issues.slice(0, 4).join('; ')}. Thầy cô gửi lại yêu cầu, ghi rõ số câu và thời gian mong muốn nhé.`);
      return;
    }
    if (validation.warnings.length) console.warn('[zalo-job] exam warnings:', validation.warnings.slice(0, 6).join('; '));
    const title = job.topic || 'De kiem tra';
    const renderMarkdown = preprocessOptionGridsForWord(markdown.replace(/^(PHẦN\s+[IVX]+\b[^\n*]*)$/gmu, '**$1**'));
    const bytes = Buffer.from(await renderWordNodeBuffer({ title: '', content: renderMarkdown, orientation: 'portrait' }));
    const pdf = await buildGroupArtifact({ format: 'pdf', title, content: examPdfContent(renderMarkdown), layout: 'exam' }).then(a => a.bytes).catch(error => { console.error('[zalo-job] exam pdf failed:', error instanceof Error ? error.message.slice(0, 120) : 'unknown'); return null; });
    const filename = lessonFilename(title, job.grade, 'exam').replace(/\.exam$/, '.docx');
    const receipts = await sendWordAndPdf(input, bytes, pdf, filename);
    console.log('[zalo-job] exam', Math.round((Date.now() - started) / 1000), 's', receipts);
    await input.quote(companionReply(`Đề "${title}" theo mẫu ${job.templateName} (đáp án ở trang cuối)`, receipts) + (validation.warnings.length ? `\nCần soát thêm: ${validation.warnings.slice(0, 4).join('; ')}.` : ''));
  } catch (error) {
    console.error('[zalo-job] exam failed:', error instanceof Error ? error.message.slice(0, 200) : 'unknown');
    await input.quote('Mình chưa soạn xong đề do dịch vụ AI gặp lỗi. Thầy cô gửi lại yêu cầu sau ít phút nhé.');
  }
}
