import { LessonPlan, AppData } from '../types';
import { callAI, getActiveApiKey, isMissingApiKeyError } from '../lib/aiProviders';
import { safeFilename } from './fileUtils';
import { parseLooseJson } from './jsonRepair';
import { renderLatexToPng } from './mathToImage';
import { applySlideQualityGate as applySharedSlideQualityGate, buildSlideDeck, generateSlidesFromLesson } from '../lib/slideDeck';

export type PdfOrientation = 'portrait' | 'landscape';

/** Chờ mọi thẻ img trong khối in tải xong hoặc lỗi; quá hạn thì in luôn. */
const waitForImages = (root: HTMLElement, timeoutMs: number): Promise<void> => {
  const pending = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete);
  if (pending.length === 0) return Promise.resolve();
  const loaded = Promise.all(pending.map((img) => new Promise<void>((resolve) => {
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
  })));
  return Promise.race([loaded.then(() => undefined), new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))]);
};

// API Server exports have been removed. All exports are now Local-first.

export const exportToPDF = async (
  currentPlan: Partial<LessonPlan>,
  showToast: (msg: string, type?: any) => void,
  orientation: PdfOrientation = 'portrait'
) => {
  try {
    // Giáo án ban Toán: dựng trang in SOI GƯƠNG form Word (cùng ToanLessonModel, cùng bộ màu
    // và tỉ lệ cột) để PDF giống bản .docx, thay vì chụp lại khung markdown trên màn hình.
    // Lỗi bất kỳ ở khâu parse → rơi về đường cũ để không mất bản in.
    let schoolForm: { html: string; css: string } | null = null;
    if (currentPlan.builtinFormat === 'toan' && currentPlan.content) {
      try {
        const [{ parseToanLesson }, { buildSchoolFormHtml, SCHOOL_FORM_PRINT_CSS }] = await Promise.all([
          import('../lib/toanSchoolForm/parseToanLesson'),
          import('../lib/toanSchoolForm/buildSchoolFormHtml'),
        ]);
        schoolForm = {
          html: buildSchoolFormHtml(parseToanLesson(currentPlan.content)),
          css: SCHOOL_FORM_PRINT_CSS,
        };
      } catch (formErr) {
        console.warn('Dựng trang in form trường thất bại, in theo bản xem trên màn hình:', formErr);
      }
    }

    const selector = '.wmde-markdown, .markdown-body';
    const element = schoolForm ? null : document.querySelector(selector);

    if (!schoolForm && !element) {
      throw new Error('Vui lòng mở giáo án (bấm Xem) trước khi xuất file PDF.');
    }

    const pdfName = safeFilename(currentPlan.title);
    showToast(`Đang chuẩn bị "${pdfName}.pdf"... Vui lòng chọn "Save as PDF" trong hộp thoại in.`, 'info');

    // KHỔ GIẤY DO NGƯỜI DÙNG CHỌN TRONG HỘP THOẠI IN.
    // `@page { size: A4 }` ở index.css khoá cứng khổ giấy — Chrome khoá luôn ô "Paper size"
    // nên giáo viên không đổi sang Letter/A3 được. Ở đây chỉ khai HƯỚNG giấy (khớp nút chọn
    // trên thanh công cụ) và bỏ trống khổ, để ô chọn khổ trong hộp thoại in hoạt động lại.
    // Không dùng !important trong @page — một số bản Chromium loại bỏ cả khai báo khi gặp
    // !important. Rule này chèn sau index.css nên đã thắng theo thứ tự cascade.
    const pageStyle = document.createElement('style');
    // Trang form Toán mang sẵn @page riêng (lề đúng template, luôn nằm ngang như bản Word).
    pageStyle.textContent = schoolForm
      ? schoolForm.css
      : `@page { size: ${orientation}; margin: 20mm; }`;
    document.head.appendChild(pageStyle);

    // Khối in tạm: form Toán thì dựng mới, còn lại nhân bản khung xem trên màn hình.
    let clone: HTMLElement;
    if (schoolForm) {
      clone = document.createElement('div');
      clone.innerHTML = schoolForm.html;
      clone.className = 'school-form';
    } else {
      clone = element!.cloneNode(true) as HTMLElement;
      clone.className = 'markdown-body report-paper'; // Ensure styling
    }
    clone.id = 'print-temp-container';

    // Hide original content and show clone
    document.body.classList.add('is-printing-temp');
    document.body.appendChild(clone);

    // Chrome/Edge/Firefox lấy TÊN FILE PDF từ `document.title` tại lúc mở hộp thoại in.
    // Không đổi thì mọi giáo án đều lưu thành "Smart Lesson Plan AI.pdf" (tiêu đề trang web).
    // Dùng đúng `safeFilename` mà đường xuất Word dùng để hai file trùng tên nhau.
    const previousTitle = document.title;
    document.title = pdfName;

    // Hình (Kroki SVG / ảnh AI đã cache) tải từ xa: chờ tải xong (tối đa 10s) rồi mới in,
    // không thì trang in ra ô hình trống.
    await waitForImages(clone, 10_000);

    // Wait for any async rendering
    setTimeout(() => {
      try {
        // window.print() chặn luồng JS tới khi người dùng đóng hộp thoại, nên tới lúc trả
        // tiêu đề về thì trình duyệt đã lấy xong tên file.
        window.print();
      } finally {
        document.title = previousTitle;
        document.body.classList.remove('is-printing-temp');
        document.body.removeChild(clone);
        document.head.removeChild(pageStyle);
      }
      showToast('Đã hoàn tất hộp thoại in PDF.', 'success');
    }, 500);
    
  } catch (err: any) {
    console.error(err);
    showToast(err.message || 'Lỗi xuất PDF. Vui lòng thử lại.', 'error');
  }
};

export const exportToLaTeX = async (
  currentPlan: Partial<LessonPlan>,
  data: AppData,
  setIsLoading: (val: boolean) => void,
  setIsSettingsOpen: (val: boolean) => void,
  showToast: (msg: string, type?: any) => void,
  setLatexContent: (val: string) => void,
  setIsLatexModalOpen: (val: boolean) => void
) => {
  if (!currentPlan.content) return;
  if (!getActiveApiKey(data.settings)) {
    setIsSettingsOpen(true);
    showToast('Vui lòng nhập API Key!', 'warning');
    return;
  }
  setIsLoading(true);
  showToast('Đang chuyển đổi giáo án sang LaTeX...', 'info');
  try {
    const prompt = `
Bạn là chuyên gia LaTeX. Hãy chuyển đổi CHÍNH XÁC nội dung giáo án Markdown sau sang mã nguồn LaTeX (.tex) hoàn chỉnh, có thể biên dịch trực tiếp trên Overleaf.

NỘI DUNG GIÁO ÁN:
---
${currentPlan.content}
---

YÊU CẦU BẮT BUỘC:
1. TUYỆT ĐỐI KHÔNG ĐƯỢC TÓM TẮT MỘT TỪ NÀO. Bắt buộc giữ nguyên 100% nội dung chữ, độ dài, toàn bộ các luồng hội thoại của GV/HS và bảng biểu.
2. Tạo file .tex hoàn chỉnh với \\documentclass{article}, sử dụng \\usepackage{longtable} vì bảng giáo án rất dài và cần ngắt trang tự động.
3. Mọi BẢNG BIỔU phải dùng môi trường \\begin{longtable} với đầy đủ cột, hàng, đường kẻ (\\hline).
4. Công thức Toán phải bọc trong $ hoặc \\[ \\].
4. Tiêu đề sử dụng \\section, \\subsection, \\subsubsection.
5. Danh sách dùng \\begin{itemize} hoặc \\begin{enumerate}.
6. Hình ảnh (nếu có URL) dùng \\includegraphics hoặc ghi chú URL.
7. Sử dụng tiếng Việt với \\usepackage[vietnamese]{babel} hoặc \\usepackage{fontspec} nếu cần.
8. CHỈ TRẢ VỀ MÃ NGUỒN LATEX THUẦN TÚY, không bọc trong markdown code block, không kèm giải thích.
    `;
    const result = await callAI(prompt, data.settings);
    if (result) {
      const cleanLatex = result.replace(/^```(?:latex|tex)?\n?/i, '').replace(/\n?```$/i, '').trim();
      setLatexContent(cleanLatex);
      setIsLatexModalOpen(true);
      showToast('Đã chuyển đổi sang LaTeX thành công!');
    }
  } catch (error) {
    console.error(error);
    showToast('Lỗi khi chuyển đổi sang LaTeX', 'error');
  } finally {
    setIsLoading(false);
  }
};

const applySlideQualityGate = (slidesData: any[], data: AppData, showToast: (msg: string, type?: any) => void): Promise<any[]> =>
  applySharedSlideQualityGate(slidesData, prompt => callAI(prompt, data.settings), showToast);

export const generateSlideData = async (
  currentPlan: Partial<LessonPlan>,
  data: AppData,
  setIsLoading: (val: boolean) => void,
  showToast: (msg: string, type?: any) => void,
  onProgress?: (status: string) => void
) => {
  const content = currentPlan.content || '';
  try {
    setIsLoading(true);
    onProgress?.('Đang phân tích giáo án và lập dàn ý bài trình chiếu...');
    showToast('Đang thiết kế bản thảo Slide bằng AI, vui lòng đợi...', 'info');
    const gated = await generateSlidesFromLesson(content, currentPlan.title, prompt => callAI(prompt, data.settings), { onProgress, notify: showToast });
    showToast(`Đã thiết kế xong ${gated.length} slide!`);
    return gated;
  } catch (e: any) {
    console.error(e);
    showToast(isMissingApiKeyError(e) ? e.message : 'Lỗi cấu trúc hoặc kết nối AI, vui lòng thử lại', 'error');
    return null;
  } finally {
    setIsLoading(false);
    onProgress?.('');
  }
};

// ── Text-to-Slide: 2 lượt (outline → expand) ─────────────────────────────────
// Cùng lý do như generateSlideData: 1 call đơn bị trần output token bó hẹp,
// deckTitle thường về trống/fallback. Tách phase outline (nhẹ, trả deckTitle chắc)
// rồi phase expand (bám dàn ý) cho kết quả ổn định hơn.

interface TextSlideSection {
  id: string;
  layout: string;
  title: string;
  contentBrief: string;
}

const buildTextSlideOutlinePrompt = (rawText: string): string => `
BẠN LÀ CHUYÊN GIA THIẾT KẾ BÀI TRÌNH CHIẾU SƯ PHẠM ĐẲNG CẤP QUỐC TẾ.
Đọc đoạn văn bản thô sau và lập DÀN Ý ngắn gọn cho bài trình chiếu.

Văn bản thô:
---
${rawText}
---

NHIỆM VỤ:
1. Xác định tiêu đề bài học (deckTitle) — ngắn gọn, đại diện cho toàn bộ nội dung, dùng làm tên file.
2. Chia nội dung thành 5–10 slide theo logic: mở đầu → kiến thức chính → ứng dụng → kết luận.

QUY TẮC layout:
- "title-body": mặc định (slide có danh sách bullet)
- "section-header": slide chuyển tiếp không có bullet (dùng khi bắt đầu phần lớn mới)

CHỈ TRẢ VỀ JSON OBJECT, KHÔNG bọc \`\`\`json:
{"deckTitle":"Tên bài học ngắn gọn","outline":[{"id":"s1","layout":"title-body","title":"TIÊU ĐỀ SLIDE (VIẾT HOA, ≤48 ký tự)","contentBrief":"Tóm tắt nội dung cần trình bày trong slide này"}]}
`.trim();

const buildTextSlideExpandPrompt = (rawText: string, outline: TextSlideSection[]): string => `
BẠN LÀ CHUYÊN GIA THIẾT KẾ BÀI TRÌNH CHIẾU SƯ PHẠM ĐẲNG CẤP QUỐC TẾ.
Soạn CHI TIẾT từng slide theo đúng dàn ý, bám sát văn bản gốc.

Văn bản gốc:
---
${rawText}
---

DÀN Ý (PHẢI tạo đúng ${outline.length} phần tử):
${JSON.stringify(outline, null, 2)}

YÊU CẦU TỪNG SLIDE:
- title: dùng tiêu đề từ dàn ý (được hoàn chỉnh thêm, ≤ 48 ký tự, VIẾT HOA).
- layout: giữ nguyên layout từ dàn ý.
- points: tối đa 4 ý ngắn gọn (≤ 160 ký tự/ý), trích/tóm tắt từ văn bản gốc.
- speakerNotes: lời dẫn chi tiết cho người thuyết trình.
- visualSuggestion: gợi ý hình ảnh minh họa bằng tiếng Việt.
- imageUrls: để là [].
- icon: emoji phù hợp nội dung.
- TUYỆT ĐỐI KHÔNG đưa gợi ý hình ảnh/lời thoại vào "points".
- CÔNG THỨC TOÁN HỌC: PPTX KHÔNG HỖ TRỢ LATEX — dùng ký hiệu text thường, tránh backslash.

CHỈ TRẢ VỀ JSON MẢNG đúng ${outline.length} phần tử, KHÔNG bọc \`\`\`json:
[{"id":"s1","layout":"title-body","title":"...","icon":"🎯","points":["..."],"imageUrls":[],"speakerNotes":"...","visualSuggestion":"..."}]
`.trim();

export const generateTextToSlideData = async (
  rawText: string,
  data: AppData,
  setIsLoading: (val: boolean) => void,
  showToast: (msg: string, type?: any) => void
): Promise<{ slidesData: any[]; deckTitle: string } | null> => {
  try {
    setIsLoading(true);

    // Phase 1: outline — nhẹ, trả deckTitle + danh sách slide ngắn gọn
    showToast('Đang lập dàn ý bài trình chiếu...', 'info');
    const outlineResponse = await callAI(buildTextSlideOutlinePrompt(rawText), data.settings);
    if (!outlineResponse) throw new Error('Không có phản hồi khi lập dàn ý');

    const outlineCleaned = outlineResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const objMatch = outlineCleaned.match(/\{[\s\S]*\}/);
    if (!objMatch) throw new Error('Không phân tích được dàn ý từ AI');
    const outlineParsed = parseLooseJson(objMatch[0]);
    if (!outlineParsed || !Array.isArray(outlineParsed.outline) || outlineParsed.outline.length < 2) {
      throw new Error('Dàn ý slide không hợp lệ, vui lòng thử lại');
    }
    const deckTitle: string = typeof outlineParsed.deckTitle === 'string' ? outlineParsed.deckTitle.trim() : '';
    const outline: TextSlideSection[] = outlineParsed.outline;

    // Phase 2: expand — soạn chi tiết từng slide bám dàn ý
    showToast(`Đang soạn chi tiết ${outline.length} slide...`, 'info');
    const expandResponse = await callAI(buildTextSlideExpandPrompt(rawText, outline), data.settings);
    if (!expandResponse) throw new Error('Không có phản hồi khi soạn chi tiết slide');

    const expandCleaned = expandResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const arrMatch = expandCleaned.match(/\[[\s\S]*\]/);
    if (!arrMatch) throw new Error('AI chưa trả về mảng slide hợp lệ. Vui lòng thử tạo lại bài trình chiếu.');
    let slidesData: any[] = parseLooseJson(arrMatch[0]);
    if (!Array.isArray(slidesData) || slidesData.length === 0) {
      throw new Error('AI chưa trả về cấu trúc slide hợp lệ. Vui lòng thử tạo lại bài trình chiếu.');
    }

    // Post-process type (deterministic — không giao cho AI)
    slidesData[0].type = 'walt';
    slidesData[slidesData.length - 1].type = 'wrapup';
    for (let i = 1; i < slidesData.length - 1; i++) {
      if (!slidesData[i].type) slidesData[i].type = 'content';
    }

    const gated = await applySlideQualityGate(slidesData, data, showToast);
    showToast('Đã thiết kế xong cấu trúc Slide!');
    return { slidesData: gated, deckTitle: deckTitle || 'baigiang' };
  } catch (e: any) {
    console.error(e);
    showToast(isMissingApiKeyError(e) ? e.message : 'Lỗi cấu trúc hoặc kết nối AI, vui lòng thử lại', 'error');
    return null;
  } finally {
    setIsLoading(false);
  }
};

export const downloadPPTX = async (slidesData: any[], title: string) => {
  if (!slidesData || slidesData.length === 0) return;
  const pptx = await buildSlideDeck(slidesData, title, async formula => (await renderLatexToPng(formula, { displayMode: true, scale: 3 }))?.dataUrl ?? null);
  await pptx.writeFile({ fileName: `${safeFilename(title, 'baigiang')}.pptx` });
};

export const openInOverleaf = (latexContent: string, currentPlan: Partial<LessonPlan>, showToast: (msg: string) => void) => {
  if (!latexContent) return;
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = 'https://www.overleaf.com/docs';
  form.target = '_blank';
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'snip_uri';
  input.value = 'data:application/x-tex;base64,' + btoa(unescape(encodeURIComponent(latexContent)));
  form.appendChild(input);
  const nameInput = document.createElement('input');
  nameInput.type = 'hidden';
  nameInput.name = 'snip_name';
  nameInput.value = `${currentPlan.title || 'giao-an'}.tex`;
  form.appendChild(nameInput);
  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
  showToast('Đang mở Overleaf...');
};
