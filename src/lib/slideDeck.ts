/**
 * Lõi dựng slide trình chiếu từ giáo án — dùng chung giữa web (src/utils/exportUtils) và bot Zalo
 * trên máy chủ. Tách nguyên văn khỏi exportUtils (14/12/2026); AI và bộ vẽ công thức được truyền vào.
 */
import pptxgen from 'pptxgenjs';
import { parseLooseJson } from '../utils/jsonRepair';
import { extractDisplayFormulas, replaceInlineFormulasWithText } from '../utils/mathToImage';
import { auditSlides, buildSlideRepairBrief } from './slideQuality';

export type SlideAiCall = (prompt: string) => Promise<string>;
/** Công thức LaTeX (display) → data URL PNG; null nếu không vẽ được. */
export type FormulaRenderer = (latex: string) => Promise<string | null>;
type Notify = (msg: string, type?: any) => void;

// ── Sinh slide 2 lượt: DÀN Ý (1 call nhẹ) → CHI TIẾT từng phần (nhiều call nhỏ) ───────
// Sinh toàn bộ trong 1 lần gọi từng bị trần output token của model bó hẹp, ra chỉ 9-10
// slide dù prompt xin 12-18 (quan sát thực tế). Tách dàn ý trước rồi sinh CHI TIẾT từng
// phần riêng (mỗi call chỉ cần trả vài slide) để không đụng trần token — ra 16-24 slide
// bám đúng 5 hoạt động của giáo án thay vì gộp chung chung.

interface SlideOutlineSection {
  id: string;
  type: 'walt' | 'content' | 'wrapup';
  title: string;
  contentBrief: string;
  slideCount: number;
}

const DEFAULT_SLIDE_OUTLINE: SlideOutlineSection[] = [
  { id: 'walt', type: 'walt', title: 'MỤC TIÊU BÀI HỌC', contentBrief: 'Mục tiêu, WALT/WILF của bài học', slideCount: 1 },
  { id: 'hd1', type: 'content', title: 'HĐ1: MỞ ĐẦU', contentBrief: 'Phần khởi động, đặt vấn đề trong giáo án', slideCount: 2 },
  { id: 'hd2', type: 'content', title: 'HĐ2: HÌNH THÀNH KIẾN THỨC', contentBrief: 'Toàn bộ kiến thức mới, định nghĩa, định lý, công thức, ví dụ mẫu trong giáo án', slideCount: 6 },
  { id: 'hd3', type: 'content', title: 'HĐ3: LUYỆN TẬP', contentBrief: 'Bài tập luyện tập phân hóa 3 mức độ trong giáo án', slideCount: 4 },
  { id: 'hd4', type: 'content', title: 'HĐ4: VẬN DỤNG', contentBrief: 'Bài toán vận dụng thực tế trong giáo án', slideCount: 3 },
  { id: 'hd5', type: 'content', title: 'HĐ5: TỔNG KẾT', contentBrief: 'Tóm tắt kiến thức trọng tâm, dặn dò bài tập về nhà', slideCount: 2 },
  { id: 'wrapup', type: 'wrapup', title: 'GHI NHỚ & BÀI TẬP VỀ NHÀ', contentBrief: 'Tổng kết bài học và bài tập về nhà', slideCount: 1 },
];

const clampSectionCount = (section: SlideOutlineSection): SlideOutlineSection => ({
  ...section,
  slideCount: section.type === 'content'
    ? Math.min(6, Math.max(2, Math.round(Number(section.slideCount)) || 3))
    : 1,
});

const buildSlideOutlinePrompt = (content: string): string => `
BẠN LÀ GIÁO VIÊN TOÁN THPT DÀY DẠN KINH NGHIỆM, đang lập DÀN Ý cho bài trình chiếu PowerPoint từ giáo án dưới đây — TRƯỚC KHI soạn chi tiết từng slide.

GIÁO ÁN:
---
${content}
---

NHIỆM VỤ: Chia bài trình chiếu thành các PHẦN bám sát ĐÚNG cấu trúc hoạt động thật của giáo án này (Mở đầu, Hình thành kiến thức — có thể chia nhiều phần con nếu bài có nhiều đơn vị kiến thức, Luyện tập, Vận dụng, Tổng kết). Với MỖI PHẦN, xác định số lượng slide CẦN THIẾT để trình bày ĐẦY ĐỦ, KHÔNG rút gọn, KHÔNG bỏ sót ví dụ mẫu/công thức/bài tập.

QUY TẮC BẮT BUỘC:
1. Tổng số slide NỘI DUNG (không tính slide Mục tiêu đầu và slide Tổng kết cuối) phải trong khoảng 14-22 slide.
2. Phần Hình thành kiến thức: MỖI ví dụ mẫu (worked example) trong giáo án phải được tính là 2 slide riêng (1 slide "Đề bài", 1 slide "Lời giải từng bước") — không gộp chung.
3. Phần Luyện tập: tối thiểu 3 slide tương ứng 3 mức độ 🌶️ Cơ bản / 🌶️🌶️ Nâng cao / 🌶️🌶️🌶️ Thách thức nếu giáo án có phân hóa; cộng 1 slide "⚠️ Sai lầm thường gặp" nếu giáo án có dữ liệu về lỗi học sinh hay mắc.
4. contentBrief PHẢI cụ thể — trích tên hoạt động, số liệu, tên công thức/định lý THẬT có trong giáo án. TUYỆT ĐỐI KHÔNG viết chung chung kiểu "nội dung bài học".
5. Phần đầu tiên LUÔN là type "walt", phần cuối cùng LUÔN là type "wrapup".

CHỈ TRẢ VỀ JSON MẢNG theo đúng schema sau, KHÔNG bọc \`\`\`json, KHÔNG giải thích thêm:
[
  {"id":"walt","type":"walt","title":"MỤC TIÊU BÀI HỌC","contentBrief":"...","slideCount":1},
  {"id":"hd1","type":"content","title":"HĐ1: [tên hoạt động thật]","contentBrief":"[mô tả cụ thể lấy từ giáo án]","slideCount":2},
  {"id":"wrapup","type":"wrapup","title":"GHI NHỚ & BÀI TẬP VỀ NHÀ","contentBrief":"...","slideCount":1}
]
`.trim();

const buildSlideSectionPrompt = (
  content: string,
  section: SlideOutlineSection,
  isFirst: boolean,
  isLast: boolean
): string => `
BẠN LÀ GIÁO VIÊN TOÁN THPT DÀY DẠN KINH NGHIỆM, đang soạn CHI TIẾT một phần của bài trình chiếu PowerPoint bám sát giáo án dưới đây. Đây CHỈ LÀ MỘT PHẦN của bài trình chiếu lớn hơn — chỉ soạn đúng phần được giao, không lặp lại phần khác.

GIÁO ÁN (đầy đủ, dùng để lấy dữ kiện/công thức chính xác):
---
${content}
---

PHẦN CẦN SOẠN: "${section.title}"
NỘI DUNG PHẦN NÀY (bám sát, không lệch sang phần khác): ${section.contentBrief}
SỐ SLIDE CẦN TẠO CHO PHẦN NÀY: ĐÚNG ${section.slideCount} slide.

QUAN ĐIỂM GIÁO VIÊN TOÁN — BẮT BUỘC:
- Ví dụ mẫu (worked example): nếu phần này có ví dụ mẫu, TÁCH thành slide "Đề bài" riêng và slide "Lời giải từng bước" riêng (từng bước một, không dồn cục).
- Bài tập luyện tập: ghi RÕ mức độ 🌶️/🌶️🌶️/🌶️🌶️🌶️ trong tiêu đề hoặc points nếu có phân hóa.
- Nếu có slide "Sai lầm thường gặp": nêu CỤ THỂ lỗi sai + vì sao sai + cách sửa, không viết chung chung.
- CÔNG THỨC TOÁN HỌC: ĐƯỢC PHÉP và BẮT BUỘC giữ nguyên LaTeX chuẩn trong "points" — công thức ngắn dùng $...$ (inline), công thức chính/quan trọng dùng $$...$$ (hệ thống sẽ tự render thành ảnh sắc nét khi xuất PPTX). KHÔNG viết công thức bằng ký tự thường thay cho LaTeX.
- Mỗi slide tối đa 4-5 points, ngắn gọn, KHÔNG chép nguyên văn cả đoạn dài.

${isFirst ? 'Đây là phần ĐẦU của bài trình chiếu.' : ''}${isLast ? 'Đây là phần CUỐI của bài trình chiếu.' : ''}

CHỈ TRẢ VỀ JSON MẢNG ĐÚNG ${section.slideCount} PHẦN TỬ theo schema sau, KHÔNG bọc \`\`\`json:
[
  {
    "type": "${section.type}",
    "title": "TIÊU ĐỀ SLIDE (VIẾT HOA)",
    "icon": "📐",
    "points": ["Nội dung chính 1 (có thể chứa $...$ hoặc $$...$$)", "Nội dung chính 2"],
    "imageUrls": ["https://link-anh-neu-co-trong-giao-an.jpg"],
    "speakerNotes": "Lời dẫn chi tiết cho GV...",
    "visualSuggestion": "Gợi ý ảnh minh họa bằng tiếng Việt..."
  }
]

QUAN TRỌNG: TUYỆT ĐỐI KHÔNG đưa "gợi ý hình ảnh"/"gợi ý lời thoại" vào "points" — tách riêng vào "visualSuggestion"/"speakerNotes".
`.trim();

export const parseSlideArrayResponse = (response: string): any[] => {
  const match = response.match(/\[[\s\S]*\]/);
  const jsonStr = match ? match[0] : response.replace(/```json/g, '').replace(/```/g, '').trim();
  const parsed = parseLooseJson(jsonStr);
  if (!Array.isArray(parsed)) throw new Error('Không phải mảng JSON hợp lệ');
  return parsed;
};

/** Chạy các task bất đồng bộ với giới hạn số luồng song song (an toàn rate-limit AI). */
async function runWithConcurrency<T>(tasks: (() => Promise<T>)[], concurrency: number): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const i = cursor++;
      results[i] = await tasks[i]();
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Cổng chất lượng slide: chấm deterministic, nếu có lỗi blocking thì gọi AI sửa ĐÚNG các slide
 * lỗi một lượt (audit → repair → audit lại). Chỉ nhận bản sửa khi JSON hợp lệ và giữ đúng số
 * lượng slide; ngược lại trả bản gốc. Không fatal — mọi lỗi đều nuốt và giữ nguyên bản thảo.
 */

/**
 * Cổng chất lượng slide: chấm deterministic, nếu có lỗi blocking thì gọi AI sửa ĐÚNG các slide
 * lỗi một lượt (audit → repair → audit lại). Chỉ nhận bản sửa khi JSON hợp lệ và giữ đúng số
 * lượng slide; ngược lại trả bản gốc. Không fatal — mọi lỗi đều nuốt và giữ nguyên bản thảo.
 */
export const applySlideQualityGate = async (slidesData: any[], call: SlideAiCall, notify: Notify = () => undefined): Promise<any[]> => {
  try {
    const { blocking } = auditSlides(slidesData);
    if (blocking.length === 0) return slidesData;

    const slidesWithIssues = new Set(blocking.map((f) => f.slideIndex)).size;
    notify(`Đang tự rà soát & tinh chỉnh bố cục ${slidesWithIssues} slide...`, 'info');

    const repaired = await call(buildSlideRepairBrief(slidesData, blocking));
    if (!repaired) return slidesData;

    const parsed = parseSlideArrayResponse(repaired);
    // Chỉ nhận bản sửa nếu giữ đúng số lượng slide (tránh AI cắt/nhân bản).
    if (parsed.length !== slidesData.length) return slidesData;

    const after = auditSlides(parsed).blocking.length;
    if (after < blocking.length) {
      notify('Đã tinh chỉnh bố cục slide theo chuẩn thiết kế.', 'success');
      return parsed;
    }
    return slidesData;
  } catch (err) {
    console.warn('Bỏ qua cổng chất lượng slide:', err);
    return slidesData;
  }
};

/** Dàn ý → chi tiết từng phần (2 luồng song song) → cổng chất lượng. Ném lỗi khi không có slide nào. */
export const generateSlidesFromLesson = async (
  content: string,
  title: string | undefined,
  call: SlideAiCall,
  options: { onProgress?: (status: string) => void; notify?: Notify } = {},
): Promise<any[]> => {
  const { onProgress, notify = () => undefined } = options;
  let outline: SlideOutlineSection[];
  try {
    const outlineResponse = await call(buildSlideOutlinePrompt(content));
    if (!outlineResponse) throw new Error('Không có phản hồi');
    const rawOutline = parseSlideArrayResponse(outlineResponse) as SlideOutlineSection[];
    if (!Array.isArray(rawOutline) || rawOutline.length < 3) throw new Error('Dàn ý quá ngắn');
    outline = rawOutline.map(clampSectionCount);
    if (outline[0]?.type !== 'walt') {
      outline.unshift(clampSectionCount({ id: 'walt', type: 'walt', title: 'MỤC TIÊU BÀI HỌC', contentBrief: 'Mục tiêu bài học', slideCount: 1 }));
    }
    if (outline[outline.length - 1]?.type !== 'wrapup') {
      outline.push(clampSectionCount({ id: 'wrapup', type: 'wrapup', title: 'GHI NHỚ & BÀI TẬP VỀ NHÀ', contentBrief: 'Tổng kết và bài tập về nhà', slideCount: 1 }));
    }
  } catch (outlineError) {
    console.warn('Lập dàn ý slide thất bại, dùng cấu trúc mặc định 5 hoạt động', outlineError);
    outline = DEFAULT_SLIDE_OUTLINE.map(clampSectionCount);
  }

  let completedSections = 0;
  const tasks = outline.map((section, idx) => async () => {
    try {
      const prompt = buildSlideSectionPrompt(content, section, idx === 0, idx === outline.length - 1);
      const response = await call(prompt);
      if (!response) throw new Error('Không có phản hồi');
      const slides = parseSlideArrayResponse(response);
      completedSections++;
      onProgress?.(`Đã soạn xong phần ${completedSections}/${outline.length}: ${section.title}`);
      return slides.length > 0 ? slides : null;
    } catch (sectionError) {
      console.error(`Lỗi soạn phần "${section.title}":`, sectionError);
      completedSections++;
      onProgress?.(`Phần ${completedSections}/${outline.length} gặp lỗi, đang tiếp tục các phần còn lại...`);
      return null;
    }
  });

  const sectionResults = await runWithConcurrency(tasks, 2);
  const slidesData = sectionResults.flat().filter(Boolean);

  if (slidesData.length === 0) {
    throw new Error('AI chưa trả về cấu trúc slide hợp lệ. Vui lòng thử tạo lại bài trình chiếu.');
  }
  if (slidesData[0]?.type !== 'walt') {
    slidesData.unshift({ type: 'walt', title: title || 'MỤC TIÊU BÀI HỌC', icon: '🎯', points: [], imageUrls: [], speakerNotes: '', visualSuggestion: '' });
  }
  return applySlideQualityGate(slidesData, call, notify);
};

const PALETTE = {
  primary:   '4A4A4A', // Dark Slate
  accent:    'D97757', // Terracotta (Claude accent)
  light:     'F9F6F0', // Cream background
  white:     'FFFFFF',
  dark:      '2C2C2C',
  gray:      '7A7A7A',
  green:     '3B6B5E',
  orange:    'D97757',
  lightGray: 'E5E5E5',
};
const FONT = 'Times New Roman';

/**
 * PPTX không hỗ trợ LaTeX trực tiếp. Với mỗi slide: tách khối công thức display ($$...$$)
 * ra khỏi text và render thành ảnh PNG (KaTeX) gộp vào "imageUrls" của CHÍNH slide đó —
 * tái dùng nguyên khung hiển thị ảnh sẵn có nên công thức luôn đi cùng đúng slide đã tách
 * (kể cả sau khi bị chia "Phần 1/2" ở bước MAX_POINTS). Công thức inline ($...$) còn sót
 * lại được thay bằng xấp xỉ Unicode dễ đọc thay vì để lộ backslash LaTeX thô.
 */
const resolveSlideFormulas = async (slide: any, renderFormula: FormulaRenderer): Promise<any> => {
  if (!Array.isArray(slide.points) || slide.points.length === 0) return slide;

  const nextPoints: string[] = [];
  const formulaImageUrls: string[] = [];

  for (const rawPoint of slide.points) {
    if (typeof rawPoint !== 'string') { nextPoints.push(rawPoint); continue; }
    const { remainingText, formulas } = extractDisplayFormulas(rawPoint);

    for (const formula of formulas) {
      try {
        const rendered = await renderFormula(formula);
        if (rendered) formulaImageUrls.push(rendered);
      } catch {
        // Rớt ảnh công thức thì bỏ qua — không chặn cả slide
      }
    }

    const finalText = replaceInlineFormulasWithText(remainingText);
    if (finalText.trim()) nextPoints.push(finalText);
  }

  if (formulaImageUrls.length === 0) return { ...slide, points: nextPoints };

  const existingImages = Array.isArray(slide.imageUrls) ? slide.imageUrls.filter(Boolean) : [];
  return { ...slide, points: nextPoints, imageUrls: [...existingImages, ...formulaImageUrls] };
};

/** Dựng file PPTX (chưa ghi): web gọi writeFile, máy chủ gọi write({ outputType: 'nodebuffer' }). */
export const buildSlideDeck = async (slidesData: any[], title: string, renderFormula: FormulaRenderer) => {

  const pptx = new pptxgen();
  pptx.layout = 'LAYOUT_16x9';

  // ── Title slide ──────────────────────────────────────────────────────────
  const tSlide = pptx.addSlide();
  tSlide.background = { color: 'F8FAFC' };
  tSlide.addShape(pptx.ShapeType.rect, {
    x: 0, y: 2.2, w: '100%', h: 1.6, fill: { color: '1A237E' },
  });
  tSlide.addText(title, {
    x: 0.5, y: 2.4, w: 9, h: 1.2,
    fontSize: 40, color: 'FFFFFF', bold: true,
    align: 'center', valign: 'middle', fontFace: 'Arial',
  });
  tSlide.addText('SmartPlan AI Educational Design', {
    x: 0.5, y: 5.0, w: 9, h: 0.5,
    fontSize: 16, color: '64748B', align: 'center', fontFace: 'Arial', bold: true
  });

  const MAX_POINTS = 4;
  const processedSlides: any[] = [];
  slidesData.forEach(s => {
    const pCount = Array.isArray(s.points) ? s.points.length : 0;
    if (s.type === 'walt' || s.type === 'wrapup') {
      processedSlides.push(s);
      return;
    }
    const partsCount = Math.max(Math.ceil(pCount / MAX_POINTS), 1);
    if (partsCount > 1) {
      for (let j = 0; j < partsCount; j++) {
        processedSlides.push({
          ...s,
          title: `${s.title} (Phần ${j + 1})`,
          points: pCount > 0 ? s.points.slice(j * MAX_POINTS, (j + 1) * MAX_POINTS) : [],
          imageUrls: j === 0 ? s.imageUrls : []
        });
      }
    } else {
      processedSlides.push(s);
    }
  });

  // Render công thức LaTeX → ảnh SAU KHI đã chia Phần 1/2, để ảnh luôn gắn đúng slide cuối cùng
  const resolvedSlides = await Promise.all(processedSlides.map(slide => resolveSlideFormulas(slide, renderFormula)));

  // ── Content slides ────────────────────────────────────────────────────────
  for (let i = 0; i < resolvedSlides.length; i++) {
    const s = resolvedSlides[i];
    const pSlide = pptx.addSlide();
    pSlide.background = { color: 'FFFFFF' };

    pSlide.addShape(pptx.ShapeType.rect, {
      x: 0, y: 0, w: '100%', h: 0.9, fill: { color: '1A237E' }
    });
    
    const headerText = s.icon ? `${s.icon} ${s.title}` : s.title;
    // Co font theo độ dài để tiêu đề luôn nằm 1 dòng trong thanh 0.9in — autofit của
    // pptxgenjs chỉ được PowerPoint tính lại lúc edit, LibreOffice/render tĩnh bỏ qua,
    // nên phải quyết định cỡ chữ deterministic ngay khi xuất (QA thấy title 33 ký tự
    // wrap và tràn khỏi thanh xanh ở fontSize 32 cố định).
    const headerFontSize = headerText.length <= 30 ? 32 : headerText.length <= 38 ? 30 : headerText.length <= 44 ? 28 : 26;
    pSlide.addText(headerText, {
      x: 0.4, y: 0.15, w: 9.2, h: 0.6,
      fontSize: headerFontSize, color: 'FFFFFF', bold: true,
      valign: 'middle', fontFace: 'Arial',
    });

    pSlide.addText(`${i + 1} / ${resolvedSlides.length}`, {
      x: 8.8, y: 5.2, w: 0.9, h: 0.3,
      fontSize: 12, color: '94A3B8', align: 'right', fontFace: 'Arial',
    });

    const images: string[] = Array.isArray(s.imageUrls) ? s.imageUrls.filter(Boolean) : [];
    const hasImages = images.length > 0;
    const contentX = 0.4;
    const contentW = hasImages ? 5.5 : 9.2;
    const contentY = 1.3;

    if (Array.isArray(s.points) && s.points.length > 0) {
      const textObjects = s.points.map((p: string) => ({
        text: p,
        options: { 
          bullet: { color: 'F97316' },
          fontSize: 18,
          color: '334155',
          fontFace: 'Arial',
          breakLine: true
        }
      }));

      pSlide.addText(textObjects, {
        x: contentX, y: contentY, w: contentW, h: 3.8,
        valign: 'top',
        autoFit: true,
        lineSpacing: 26
      });
    }

    if (hasImages) {
      const panelX = 6.2;
      const panelW = 3.4;
      const panelBottomY = 5.15;
      // Chia đều chiều cao khả dụng cho số ảnh thực có (ảnh minh họa + ảnh công thức)
      // để nhiều ảnh trên cùng slide không tràn xuống dưới khung — thay vì bước cố định 2.6in.
      const perImageH = Math.min(2.5, (panelBottomY - contentY) / images.length);
      let imgY = contentY;

      for (const url of images) {
        try {
          pSlide.addImage({
            // Trình duyệt nhận data URL qua path như trước; Node đọc path như đường dẫn file nên dùng data.
            ...(typeof window === 'undefined' && url.startsWith('data:') ? { data: url } : { path: url }),
            x: panelX, y: imgY, w: panelW, h: perImageH - 0.1,
            sizing: { type: 'contain', w: panelW, h: perImageH - 0.1 }
          });
          imgY += perImageH;
        } catch {
          // skip
        }
      }
    }

    let notes = '';
    if (s.visualSuggestion) notes += `[GỢI Ý HÌNH ẢNH]\n${s.visualSuggestion}\n\n`;
    if (s.speakerNotes) notes += `[GỢI Ý LỜI THOẠI]\n${s.speakerNotes}`;
    if (notes) pSlide.addNotes(notes);
  }

  return pptx;
};
