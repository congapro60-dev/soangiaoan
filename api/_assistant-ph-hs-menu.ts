/**
 * Phase 2 — Menu 1–7 cho PH/HS ĐÃ liên kết.
 *
 * Nguyên tắc (chốt 25/10):
 * - Menu CHỈ hiện cho người đã có link role=parent|student active. Người chưa từng liên kết
 *   (bạn bè, người lạ, PH thật nhưng chưa nhập PIN) KHÔNG bao giờ thấy menu — chỉ nhận hướng dẫn
 *   nhập PIN, tối đa 1 tin/5 phút (cooldown người lạ đã có ở Phase 1).
 * - Mọi số liệu đều đọc theo (classId, studentId) lấy TỪ LINK, không nhận tham số từ người nhắn —
 *   không có đường nào để xem dữ liệu em khác.
 * - Báo cáo dùng `buildParentSafeReport` (đã lọc theo ngôn ngữ PH, không lộ nội dung lớp).
 */
import { buildParentSafeReport } from '../src/lib/classroom/parentSafeReport.js';
import type { ParentSafeReport } from '../src/lib/classroom/parentSafeReport.js';
import { latexToUnicodeMath } from './_assistant-math-text.js';
import { switchRoleGuideReply } from './_assistant-ph-hs-link.js';

export const MENU_REPLIES = {
  header: '📋 Chọn mục cần xem (nhắn số):',
  needChoice: '👉 Nhắn số mục để chọn.\n\nNhắn 0 để xem lại menu.',
  invalid: '⚠️ Chưa có mục này trong danh sách.\n\nNhắn 0 để xem lại menu.',
  noData: 'ℹ️ Chưa có dữ liệu cho mục này.',
} as const;

export const MENU_ITEMS = [
  { key: '1', label: 'Tổng quan học tập' },
  { key: '2', label: 'Điểm / bài đã chấm' },
  { key: '3', label: 'Bài chưa nộp / đang chờ' },
  { key: '4', label: 'Điểm mạnh & cần luyện' },
  { key: '5', label: 'Việc phụ huynh làm ở nhà' },
  { key: '6', label: 'Liên kết & trạng thái tài khoản' },
  { key: '7', label: 'Bài kiểm tra định kì' },
] as const;

export type MenuKey = typeof MENU_ITEMS[number]['key'];
export type MenuRole = 'parent' | 'student';

/** Nhãn mục 5 theo vai trò: PH nhận việc cần làm ở nhà, HS nhận gợi ý tự học. */
export const menuItem5Label = (role: MenuRole): string => (role === 'student' ? 'Gợi ý tự học ở nhà' : MENU_ITEMS[4].label);

// ponytail: this Sheet is approved for one class; replace with an admin allowlist for additional classes.
export const deadlineAvailable = (role: MenuRole, classId: string): boolean => role === 'student' && classId === 'class-1787188523562';

export const menuText = (studentName: string, className: string, role: MenuRole = 'parent', classId = ''): string =>
  [`Xin chào! Đây là trợ lý lớp ${className} — hồ sơ của ${studentName}.`,
    MENU_REPLIES.header,
    ...MENU_ITEMS.map(item => `${item.key}. ${item.key === '5' ? menuItem5Label(role) : item.label}`),
    // Việc 4 — mục 8: HS nộp bài, PH nộp bài hộ con.
    role === 'student'
      ? '8. Nộp bài bằng ảnh (chọn bài → gửi ảnh → nhắn xong)'
      : '8. Nộp bài bằng ảnh (chụp bài làm nộp hộ con)',
    // Mục 9 "Đổi vai trò" (chốt chủ dự án 29/10): hướng dẫn chuyển HS/PH/GV, mỗi lần đổi bắt nhập mã.
    '9. Đổi vai trò (HS/PH/GV)',
    '10. Hướng dẫn sử dụng các tính năng',
    ...(deadlineAvailable(role, classId) ? ['11. File deadline của lớp (nhắn "deadline")'] : []),
    ...(role === 'parent' ? ['11. Việc và bài tập của con'] : []),
    '0. Xem lại menu'].join('\n');

const percent = (value: number | null): string => (value == null ? 'chưa đủ dữ liệu' : `${Math.round(value)}%`);

const trendText = (report: ParentSafeReport): string => {
  switch (report.progress.trend) {
    case 'up': return 'đang tiến bộ';
    case 'down': return 'đang giảm so với trước';
    case 'flat': return 'giữ mức ổn định';
    default: return 'chưa đủ lần chấm để so sánh';
  }
};

/** Điểm dạng "9.5/10" — KHÔNG kèm % (chủ dự án chốt 25/10: % làm tin nhắn rối). */
const scoreText = (score: number | null | undefined, maxScore: number | null | undefined): string =>
  `${score ?? '-'}/${maxScore ?? '-'}`;

/** Nhận xét rút gọn cho tin nhắn: bỏ ký hiệu định dạng, gọn 1 dòng, tối đa ~200 ký tự (chốt 3/11: hiện đầy đủ hơn). */
const shortFeedback = (feedback: string): string => {
  // GV có thể gõ công thức LaTeX trong nhận xét; Zalo không render nên phải đổi sang Unicode.
  const flat = latexToUnicodeMath(feedback).replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();
  return flat.length > 120 ? `${flat.slice(0, 119).trimEnd()}…` : flat;
};
const uniqueText = (items: string[]): string[] => [...new Map(items.map(item => [item.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi-VN'), item.trim().replace(/\s+/g, ' ')])).values()];

/** Preserve complete lists; the send layer splits them into platform-sized messages. */
export const fitZaloList = (header: string[], lines: string[], footer: string[] = []): string => {
  return [...header, ...lines, ...(footer.length ? ['', ...footer] : []), '', MENU_HINT].join('\n');
};

/** Hạn theo giờ Việt Nam, dạng 05/11/2026 (không cắt chuỗi UTC: hạn trước 07:00 sẽ lệch một ngày). */
const dueDate = (dueAt: string | null | undefined): string => {
  const at = Date.parse(String(dueAt ?? ''));
  if (!Number.isFinite(at)) return '';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(at));
};
const byDue = <T extends { dueAt?: string | null }>(items: T[]): T[] =>
  [...items].sort((a, b) => (Date.parse(String(a.dueAt ?? '')) || Infinity) - (Date.parse(String(b.dueAt ?? '')) || Infinity));
const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase('vi-VN') + text.slice(1);

/** Nhận xét tổng quan cho HS, xưng "em" (bản PH viết cho phụ huynh, gọi "con"). */
const studentSummary = (report: ParentSafeReport): string => {
  const average = report.officialAveragePercent;
  if (average == null || !report.officialCount) return 'Chưa đủ bài được chấm chính thức để nhận định tổng quan.';
  const base = average >= 80 ? 'Nhìn chung em đang học rất tốt, nắm vững phần lớn kiến thức.'
    : average >= 65 ? 'Nhìn chung em nắm được kiến thức cơ bản, còn một vài phần cần củng cố cho chắc hơn.'
      : average >= 50 ? 'Em đã có nền tảng nhưng còn một số phần chưa vững, cần luyện thêm đều đặn.'
        : 'Em đang gặp khó ở khá nhiều phần, hãy hỏi thầy cô và luyện lại các phần ở mục 4.';
  const trend = report.progress.trend === 'up' ? ' Gần đây em đang tiến bộ, cố gắng giữ nhịp nhé.'
    : report.progress.trend === 'down' ? ' Gần đây kết quả có phần đi xuống, em chú ý ôn lại nhé.' : '';
  return base + trend;
};

/** Nhắc xem lại menu — LUÔN ở cuối mỗi tin để PH không phải nhớ cú pháp. */
export const MENU_HINT = 'Nhắn 0 để xem lại menu.';

/**
 * Link web gửi qua bot phải là tin THUẦN (không markdown) để URL render thành link bấm được.
 * PH → cổng phụ huynh /ph/<mã lớp>; HS → cổng học sinh /lop/<mã lớp>. Vào bằng mã lớp + PIN,
 * giống hệt cách liên kết bot — không cần tài khoản.
 */
// Web chính: Cloud Run đặt APP_ORIGIN (Vercel bị khoá từ 14/11/2026); mặc định giữ địa chỉ cũ cho test.
export const WEB_PORTAL_BASE = (process.env.APP_ORIGIN || 'https://giaoandewey.vercel.app').replace(/\/+$/, '');
export const webLinkText = (role: MenuRole, joinCode: string): string => (role === 'student'
  ? [`Nộp bài / làm bài tập trên web:`,
    `${WEB_PORTAL_BASE}/lop/${joinCode}`,
    '',
    'Mở link, chọn tên của em và nhập mã PIN học sinh (do thầy cô cấp).',
    '',
    MENU_HINT].join('\n')
  : [`Xem báo cáo học tập của con trên web:`,
    `${WEB_PORTAL_BASE}/ph/${joinCode}`,
    '',
    'Mở link, chọn tên con và nhập mã PIN phụ huynh (do thầy cô cấp).',
    '',
    MENU_HINT].join('\n'));

/**
 * URL cổng web theo vai. Trả '' khi không có mã lớp — thà không có link còn hơn
 * gửi link sai lớp. `joinCode` LUÔN lấy từ `classes/{classId}` của chính link
 * người nhắn (xem loadParentReport), không bao giờ nhận từ nội dung tin nhắn.
 */
export const webPortalUrl = (role: MenuRole, joinCode: string): string => {
  const code = String(joinCode ?? '').trim();
  if (!code) return '';
  return `${WEB_PORTAL_BASE}/${role === 'student' ? 'lop' : 'ph'}/${encodeURIComponent(code)}`;
};

/**
 * Chèn link lớp vào NGAY TRƯỚC câu "Nhắn 0 để xem lại menu" của câu trả lời AI,
 * để HS luôn bấm được vào web. Không có mã lớp thì trả nguyên văn (không link sai).

 */
export const withWebPortalLink = (text: string, role: MenuRole, joinCode: string): string => {
  const url = webPortalUrl(role, joinCode);
  if (!url) return text;
  // Link chuẩn cần mã PIN do thầy cô cấp: nói rõ để HS/PH không kẹt ở ô PIN.
  const pinHint = role === 'student'
    ? 'Chọn tên của em và nhập mã PIN do thầy cô cấp.'
    : 'Chọn tên con và nhập mã PIN phụ huynh do thầy cô cấp.';
  const block = role === 'student'
    ? `Xem bài và nộp bài trên web:\n${url}\n${pinHint}`
    : `Xem báo cáo học tập trên web:\n${url}\n${pinHint}`;
  const tail = `\n\n${block}\n\n${MENU_HINT}`;
  const body = text;
  const idx = body.lastIndexOf(MENU_HINT);
  if (idx === -1) return `${body}${tail}`;
  return `${body.slice(0, idx).trimEnd()}${tail}`;
};

/** Sinh nội dung 1 mục menu từ báo cáo PH an toàn (không cần thêm truy vấn). */
// '8' (việc 4) chỉ tới được từ parseMenuChoice của HS — menuSectionBody tự trả lời theo vai trò.
export const menuSectionText = (key: MenuKey | '8', report: ParentSafeReport, periodicIds: ReadonlySet<string> = new Set(), role: MenuRole = 'parent'): string => {
  const body = menuSectionBody(key, report, periodicIds, role);
  return body.endsWith(MENU_HINT) ? body : `${body}\n\n${MENU_HINT}`;
};

/** Phần cần rèn, đánh số cố định — "ôn N" ở bot dùng đúng thứ tự này. */
export const practiceTopics = (report: ParentSafeReport): string[] => uniqueText(report.areasToPractice).map(capitalize).slice(0, 10);

type ResultItem = ParentSafeReport['results'][number];
const isLow = (item: ResultItem) => item.status === 'official' && typeof item.score === 'number' && typeof item.maxScore === 'number' && item.maxScore > 0 && item.score / item.maxScore < 0.5;
const isOverdue = (item: ResultItem, now: number) => item.status === 'not_submitted' && Date.parse(String(item.dueAt ?? '')) < now;
const NEXT = '👉 Nên làm tiếp:';

const menuSectionBody = (key: MenuKey | '8', report: ParentSafeReport, periodicIds: ReadonlySet<string>, role: MenuRole): string => {
  const name = report.studentName;
  const isPeriodic = (assignmentId: string) => periodicIds.has(assignmentId);
  const student = role === 'student';
  const low = report.results.filter(isLow);
  const lowList = low.slice(0, 3).map(item => `${item.title} (${scoreText(item.score, item.maxScore)})`).join(', ');
  switch (key) {
    case '1': {
      // Tách số bài để khớp mục 2 (bài tập) và mục 7 (kiểm tra định kì); GV sửa tay số tổng thì giữ nguyên số đó.
      const official = report.results.filter(item => item.status === 'official');
      const tests = official.filter(item => isPeriodic(item.assignmentId)).length;
      const split = tests && official.length === report.officialCount ? ` (${official.length - tests} bài tập, ${tests} bài kiểm tra định kì)` : '';
      return [`📊 Tổng quan của ${name} — lớp ${report.className}`,
        `• Đã chấm: ${report.officialCount} bài${split}`,
        `• Đang chờ chấm: ${report.pendingCount} bài`,
        `• Chưa nộp: ${report.missingCount} bài`,
        `• Xu hướng: ${trendText(report)}`,
        '',
        student ? studentSummary(report) : report.overallSummary,
        '',
        NEXT,
        ...(report.missingCount > 0 ? [student
          ? `• Em còn ${report.missingCount} bài chưa nộp: nhắn 3 xem danh sách, nhắn 8 để nộp bằng ảnh.`
          : `• Con còn ${report.missingCount} bài chưa nộp: nhắn 3 xem danh sách, nhắn 8 để chụp bài nộp hộ con.`] : []),
        ...(low.length ? [student
          ? `• Bài dưới 5 điểm: ${lowList}. Chụp ảnh câu làm sai gửi mình để chữa từng câu.`
          : `• Bài dưới 5 điểm: ${lowList}. Hỏi con câu nào chưa làm được; nhắn 4 xem phần con cần rèn.`] : []),
        student ? '• Nhắn 5 rồi ôn 1 để luyện phần cần rèn đầu tiên.' : '• Nhắn 5 xem phụ huynh nên làm gì ở nhà.'].join('\n');
    }
    case '2': {
      // Mục 2 = BTVN các ngày (KHÔNG gồm bài kiểm tra định kì — bài đó ở mục 7).
      const graded = report.results.filter(item => item.status === 'official' && !isPeriodic(item.assignmentId));
      if (!graded.length) return `ℹ️ Chưa có bài tập nào được chấm cho ${name}.`;
      // Bản HS: kèm nhận xét GV cho từng bài đã duyệt (chỉ có trên báo cáo role=student).
      // Chốt 3/11: hiện ĐỦ mọi bài đã chấm (chỉ chặn khi vượt trần ký tự Zalo, có ghi số còn ẩn).
      const forStudent = role === 'student';
      const lines = graded.map(item => {
        const score = `• ${item.title}: ${scoreText(item.score, item.maxScore)}`;
        return forStudent && item.feedback ? `${score} · Nhận xét: ${shortFeedback(item.feedback)}` : score;
      });
      return fitZaloList(
        [`📝 Bài tập đã chấm của ${name} (${graded.length} bài):`],
        lines,
        [NEXT,
          ...(graded.some(isLow) ? [forStudent
            ? `• Bài dưới 5 điểm: ${graded.filter(isLow).slice(0, 3).map(item => item.title).join(', ')}. Chụp ảnh câu làm sai gửi mình để chữa.`
            : `• Bài dưới 5 điểm: ${graded.filter(isLow).slice(0, 3).map(item => item.title).join(', ')}. Hỏi con câu nào chưa làm được; con có thể chụp câu đó gửi bot để được chữa.`] : []),
          ...(forStudent && graded.some(item => item.feedback) ? ['• Nhắn web để đọc đầy đủ nhận xét của thầy cô.'] : []),
          '• Xem bài kiểm tra định kì: nhắn 7.'],
      );
    }
    case '3': {
      const todo = report.results.filter(item => item.status === 'not_submitted' || item.status === 'pending' || item.status === 'grading' || item.status === 'error');
      if (!todo.length) return `🎉 ${name} không còn bài nào đang chờ nộp hay chờ chấm.`;
      const lines = byDue(todo).map(item => {
        const tag = item.status === 'not_submitted' ? 'chưa nộp' : item.status === 'grading' ? 'đang chấm' : item.status === 'error' ? 'lỗi xử lý' : 'chờ chấm';
        const due = dueDate(item.dueAt);
        return `• ${item.title} — ${tag}${due ? `, hạn ${due}` : ''}`;
      });
      const overdue = todo.filter(item => isOverdue(item, Date.now())).length;
      const missing = todo.some(item => item.status === 'not_submitted');
      return fitZaloList([`⏳ Bài đang chờ của ${name} (${todo.length} bài):`], lines, [NEXT,
        ...(missing ? [student ? '• Nộp ngay: nhắn 8, chọn số bài rồi gửi ảnh bài làm.' : '• Nộp hộ con: nhắn 8, chọn số bài rồi gửi ảnh bài làm của con.'] : []),
        ...(overdue ? [student
          ? `• ${overdue} bài đã quá hạn: hỏi thầy cô bài nào còn nhận và làm bài đó trước.`
          : `• ${overdue} bài đã quá hạn: nên hỏi thầy cô bài nào còn nhận để con ưu tiên làm trước.`] : []),
        ...(todo.some(item => item.status === 'error') ? ['• Bài "lỗi xử lý": nhắn 8 để nộp lại ảnh rõ hơn.'] : [])]);
    }
    case '4': {
      const strong = report.strengths.length ? uniqueText(report.strengths).map(item => `• ${capitalize(item)}`) : ['• Chưa đủ dữ liệu để xác định điểm mạnh.'];
      const weak = report.areasToPractice.length ? uniqueText(report.areasToPractice).map(item => `• ${capitalize(item)}`) : ['• Chưa đủ dữ liệu để xác định phần cần luyện.'];
      // "Cần rèn thêm" trùng tên mục trên báo cáo web và câu gợi ý ở mục 5.
      return fitZaloList([`🌟 Điểm mạnh của ${name}:`], strong, ['🎯 Cần rèn thêm:', ...weak, '',
        report.areasToPractice.length
          ? (student ? '👉 Nhắn 5 để chọn phần ôn: mình tóm tắt kiến thức, ra bài luyện và chấm cho em.' : '👉 Nhắn 5 xem phụ huynh nên làm gì ở nhà để con rèn các phần này.')
          : '👉 Nhắn 2 xem điểm từng bài.']);
    }
    case '5': {
      // HS tự luyện: dùng `areasToPractice` (dữ liệu có thật, cùng nguồn mục 4) thay cho
      // `parentActions` vốn viết theo góc nhìn người lớn ("nhắc con...").
      if (role === 'student') {
        const topics = practiceTopics(report);
        if (!topics.length) return 'ℹ️ Chưa có phần cần ôn từ các bài đã chấm. Em gửi ảnh đề hoặc gõ câu hỏi bất kì, mình giải cùng em.';
        return fitZaloList([`💡 Gợi ý tự học của ${name}`, 'Các phần em cần rèn (từ bài đã chấm):'],
          topics.map((item, i) => `${i + 1}. ${item}`),
          ['👉 Cách ôn mỗi tối, khoảng 20 phút:',
            '• Nhắn ôn 1 (hoặc ôn 2, ôn 3…): mình tóm tắt kiến thức, giải 1 ví dụ và ra 3 câu cho em làm.',
            '• Làm xong nhắn đáp án hoặc gửi ảnh bài làm, mình chấm và chỉ chỗ sai.',
            '• Nên bắt đầu từ phần 1; mỗi tối 1 phần.']);
      }
      if (!report.parentActions.length) return 'ℹ️ Chưa có gợi ý riêng — phụ huynh nhắn thầy cô để được tư vấn thêm.';
      return fitZaloList([`🏡 Việc phụ huynh có thể làm ở nhà (${name}):`],
        report.parentActions.map(item => `• ${item.replace('mục “Cần rèn thêm”', 'mục “Cần rèn thêm” (nhắn 4)')}`),
        ['👉 Tối nay có thể bắt đầu:',
          '• Nhắn 4, chọn 1 phần con cần rèn và hỏi con phần đó đang vướng ở đâu.',
          '• Con dùng Zalo của con nhắn bot: ôn 1 — bot tóm tắt kiến thức, ra 3 câu luyện và chấm đáp án cho con.',
          '• Nhắn 3 xem con còn bài nào chưa nộp.']);
    }
    case '6':
      return [`🔗 Tài khoản Zalo này đang liên kết với ${name} — lớp ${report.className}.`,
        role === 'student' ? '• Mục 1–5 và 7: xem dữ liệu học tập của em.' : '• Mục 1–5, 7 và 11: xem dữ liệu học tập của con.',
        role === 'student'
          ? '• Gửi ảnh bài làm để tự chấm: nhắn 8.'
          : '• Gửi ảnh bài làm nộp hộ con: nhắn 8.',
        '• Xem báo cáo hoặc nộp bài trên web: nhắn web.',
        role === 'student' ? '• Đổi vai trò: nhắn 9 để xem cách làm.' : '• Đổi sang con khác: nhắn 9 để xem cách làm.',
        '• Quên mã PIN: nhắn /khoiphuc <mã học sinh> <số điện thoại>.'].join('\n');
    case '7': {
      // Bài kiểm tra định kì — nhận diện bằng `assignment.periodicTest`, cùng cờ app và portal HS đang dùng.
      const periodic = report.results.filter(item => isPeriodic(item.assignmentId));
      if (!periodic.length) return `ℹ️ Chưa có bài kiểm tra định kì nào cho ${name}.`;
      const lines = periodic.map(item => {
        if (item.status === 'official') {
          return `• ${item.title}: ${scoreText(item.score, item.maxScore)}`;
        }
        const tag = item.status === 'not_submitted' ? 'chưa nộp' : item.status === 'grading' ? 'đang chấm' : item.status === 'error' ? 'lỗi xử lý' : 'chờ chấm';
        const due = dueDate(item.dueAt);
        return `• ${item.title} — ${tag}${due ? `, hạn ${due}` : ''}`;
      });
      return fitZaloList([`📑 Bài kiểm tra định kì của ${name} (${periodic.length} bài):`], lines, [NEXT,
        ...(periodic.some(isLow) ? [student
          ? '• Bài dưới 5 điểm: chụp ảnh câu làm sai gửi mình để chữa, rồi nhắn 5 để ôn phần còn yếu.'
          : '• Bài dưới 5 điểm: nhắn 4 xem phần con cần rèn, nhắn 5 xem cách đồng hành ở nhà.'] : []),
        '• Nhắn web để xem bài làm và nhận xét chi tiết.']);
    }
    case '8':
      // Việc 4 — nộp bài bằng ảnh. Cả HS và PH nộp bài hộ con.
      return role === 'student'
        ? ['📸 Nộp bài bằng ảnh: nhắn chấm để xem danh sách bài cần nộp.', '👥 Nộp hộ bạn cùng lớp: nhắn "nộp hộ".', '', MENU_HINT].join('\n')
        : ['📸 Nộp bài bằng ảnh cho con: nhắn chấm để xem danh sách bài cần nộp.', '', MENU_HINT].join('\n');
  }
};

export type MenuChoice = { kind: 'menu' } | { kind: 'section'; key: MenuKey } | { kind: 'link' } | { kind: 'switchRole' } | { kind: 'help' } | { kind: 'status' } | { kind: 'invalid' };

/** Chỉ nhận đúng 1 ký tự số; '0' = xem lại menu; 'web'/'link' = nhận link web portal; '8' = nộp bài bằng ảnh (HS); hỗ trợ các từ khóa cứu cánh: help, huy, status. */
export const parseMenuChoice = (raw: string): MenuChoice => {
  const token = raw.normalize('NFC').trim();
  if (token === '0' || token === '' || /^(menu|m|hủy|huy)$/i.test(token)) return { kind: 'menu' };
  if (/^(web|website|link)$/i.test(token)) return { kind: 'link' };
  // Mục 9 "Đổi vai trò" (chốt chủ dự án 29/10) — nhận cả số 9 lệnh gõ "đổi vai"/"doi vai"/"đổi con"/"doi con".
  if (token === '9' || /^(đổi vai|doi vai|đổi con|doi con)$/i.test(token)) return { kind: 'switchRole' };
  // Mục 10 "Hướng dẫn sử dụng" — nhận cả số 10 hoặc từ khóa hd/help/hướng dẫn/trợ giúp.
  if (token === '10' || /^(trợ giúp|tro giup|help|\/help|hướng dẫn|huong dan|hd)$/i.test(token)) return { kind: 'help' };
  if (/^(kiểm tra|kiem tra|status|\/status)$/i.test(token)) return { kind: 'status' };
  if (/^[1-8]$/.test(token)) return { kind: 'section', key: token as MenuKey };
  return { kind: 'invalid' };
};

/** Nạp dữ liệu cần cho báo cáo — toàn bộ theo (classId, studentId) từ link. */
export interface ParentReportBundle { report: ParentSafeReport; periodicIds: Set<string>; joinCode: string; /** Giáo viên chủ lớp — người chịu phí AI của bot cho lớp này. */ teacherId: string }
export const loadParentReport = async (
  db: FirebaseFirestore.Firestore,
  classId: string,
  studentId: string,
  role: MenuRole = 'parent',
): Promise<ParentReportBundle | null> => {
  const classSnap = await db.collection('classes').doc(classId).get();
  const cls = (classSnap.data() as any) ?? {};
  const studentSnap = await db.collection('classes').doc(classId).collection('students').doc(studentId).get();
  const student = (studentSnap.data() as any) ?? null;
  if (!student) return null;
  const [assignmentsSnap, submissionsSnap, profileSnap] = await Promise.all([
    db.collection('assignments').where('classId', '==', classId).get(),
    db.collection('submissions').where('classId', '==', classId).where('studentId', '==', studentId).get(),
    db.collection('studentProfiles').doc(studentId).get(),
  ]);
  const assignments = assignmentsSnap.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
  const submissions = submissionsSnap.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
  // Bài kiểm tra định kì = assignment có `periodicTest` (cùng cờ app/portal HS dùng), KHÔNG đoán theo tên.
  const periodicIds = new Set(assignments.filter((item: any) => item.periodicTest).map((item: any) => String(item.id)));
  const report = buildParentSafeReport({
    studentId,
    studentName: String(student.name ?? ''),
    className: String(cls.name ?? ''),
    assignments,
    submissions,
    profile: (profileSnap.data() as any) ?? null,
    // Bản HS được kèm nhận xét GV cho từng bài đã duyệt; bản PH giữ nguyên (không có feedback).
    includeFeedback: role === 'student',
  });
  return { report, periodicIds, joinCode: String(cls.joinCode ?? ''), teacherId: String(cls.teacherId ?? '') };
};

/** Trả lời đầy đủ cho 1 tin nhắn của người đã liên kết (menu hoặc mục 1–7). */
export const parentMenuReply = async (
  db: FirebaseFirestore.Firestore,
  classId: string,
  studentId: string,
  raw: string,
  role: MenuRole = 'parent',
): Promise<string> => {
  const choice = parseMenuChoice(raw);
  const bundle = await loadParentReport(db, classId, studentId, role);
  if (!bundle) return MENU_REPLIES.noData;
  const { report, periodicIds, joinCode } = bundle;
  if (choice.kind === 'menu') return menuText(report.studentName, report.className, role, classId);
  // Tin link web: URL phải nằm trong text THUẦN để Zalo render thành link bấm được.
  if (choice.kind === 'link') return joinCode ? webLinkText(role, joinCode) : MENU_REPLIES.noData;
  // Mục 9 "Đổi vai trò": hướng dẫn mẫu xác nhận — KHÔNG cần dữ liệu báo cáo, trả trước cho gọn.
  if (choice.kind === 'switchRole') return switchRoleGuideReply(role);
  if (choice.kind === 'invalid' || choice.kind === 'help' || choice.kind === 'status') return MENU_REPLIES.invalid;
  return menuSectionText(choice.key, report, periodicIds, role);
};
