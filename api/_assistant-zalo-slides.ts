/**
 * Slide dạy Toán cho bot Zalo theo chuẩn của chủ máy (tasks/chuan-slide-toan-tu-chatgpt-2026-12-14.md,
 * Tiêu chuẩn bài dạy Toán V1.0 mục 9–11): Student View, tách câu hỏi/đáp án, trạng thái QUAN SÁT/GHI VỞ/
 * LÀM VÀO VỞ/ĐỐI CHIẾU, 3 mục tiêu "Em có thể…", chữ lớn, Speaker Notes cho GV.
 * Mỗi slide dựng bằng HTML/CSS + KaTeX rồi chụp 1920×1080 để công thức hiển thị chuẩn ở mọi chỗ.
 */
import katex from 'katex';
import pptxgen from 'pptxgenjs';
import { parseLooseJson } from '../src/utils/jsonRepair.js';
import { katexCss } from './_assistant-math-image.js';
import { withChromium } from './_assistant-zalo-artifact.js';

export type DeckMode = 'QUAN SÁT' | 'GHI VỞ' | 'LÀM VÀO VỞ' | 'ĐỐI CHIẾU';
export type DeckSlide = {
  kind: 'cover' | 'goals' | 'situation' | 'question' | 'answer' | 'notebook' | 'table' | 'practice' | 'exit';
  title: string;
  phase?: string;
  mode?: DeckMode;
  minutes?: number;
  lead?: string;
  bullets?: string[];
  formula?: string;
  table?: { head: string[]; rows: string[][] };
  columns?: Array<{ label: string; text: string }>;
  goals?: Array<{ level: string; text: string }>;
  notes?: string;
};
type Call = (prompt: string) => Promise<string>;

const MODES: DeckMode[] = ['QUAN SÁT', 'GHI VỞ', 'LÀM VÀO VỞ', 'ĐỐI CHIẾU'];
const KINDS = new Set(['cover', 'goals', 'situation', 'question', 'answer', 'notebook', 'table', 'practice', 'exit']);

const RULES = `CHUẨN SLIDE (bắt buộc):
- Slide là màn hình cho HỌC SINH. Lời dẫn GV, câu hỏi gợi mở, dự kiến trả lời, đáp án chưa chiếu, cách xử lý lỗi, thời gian → đưa vào "notes".
- Mỗi nhiệm vụ: một slide "question" (đủ dữ kiện, yêu cầu, thời gian, KHÔNG có đáp án) rồi một slide "answer" riêng (nhắc lại câu hỏi ngắn + lời giải từng bước).
- "mode" là một trong: QUAN SÁT, GHI VỞ, LÀM VÀO VỞ, ĐỐI CHIẾU.
- Mục tiêu: đúng 3 mục "Em có thể…" mức Cơ bản – Trọng tâm – Nâng cao (kind "goals").
- Chữ ngắn, to (HS cuối lớp đọc được): title ≤ 8 từ; lead 1 câu, tối đa 2; bullets tối đa 3 dòng, mỗi dòng ≤ 12 từ; bảng ≤ 4 hàng × 3 cột; mỗi cột phân hoá ≤ 25 từ. Quá tải thì TÁCH thành nhiều slide.
- MỌI công thức viết LaTeX: $...$ trong câu, "formula" là công thức chính đứng riêng (không bọc $). Dùng \\dfrac, \\sqrt{}, \\overrightarrow{}, \\widehat{}, ^\\circ.
- Không ghi tên lớp, ngày, năm học, tên giáo viên. Không icon/emoji trang trí.`;

export const buildDeckOutlinePrompt = (lesson: string, topic: string): string => `Bạn là giáo viên Toán THPT giỏi thiết kế bài trình chiếu. Từ giáo án dưới đây, lập DÀN Ý bộ slide cho bài "${topic}" theo tiến trình tiết học 40 phút: khởi động có vấn đề → mục tiêu → tối đa 2 chu kỳ hình thành kiến thức (dự đoán → hình thành công thức → kiểm tra nhanh) → luyện tập phân hoá MUST/SHOULD/COULD → kiểm tra nhanh, sửa lỗi → bảng so sánh/tổng kết → đối chiếu mục tiêu + exit ticket.
${RULES}
GIÁO ÁN:
---
${lesson}
---
CHỈ TRẢ JSON mảng các phần, tổng 16–26 slide: [{"phase":"Khởi động","brief":"nội dung cụ thể lấy từ giáo án","slides":3}, ...]`;

export const buildDeckSectionPrompt = (lesson: string, topic: string, section: { phase: string; brief: string; slides: number }, isFirst: boolean): string => `Soạn CHI TIẾT phần "${section.phase}" của bộ slide bài "${topic}" (đúng ${section.slides} slide${isFirst ? ', slide đầu tiên là kind "cover" rồi "goals"' : ''}). Nội dung phần: ${section.brief}
${RULES}
GIÁO ÁN (lấy đúng dữ kiện, số liệu, công thức):
---
${lesson}
---
CHỈ TRẢ JSON mảng, mỗi phần tử:
{"kind":"cover|goals|situation|question|answer|notebook|table|practice|exit","title":"...","phase":"${section.phase}","mode":"QUAN SÁT|GHI VỞ|LÀM VÀO VỞ|ĐỐI CHIẾU","minutes":3,"lead":"câu chính (có thể chứa $...$)","bullets":["..."],"formula":"LaTeX công thức chính hoặc rỗng","table":{"head":["..."],"rows":[["..."]]},"columns":[{"label":"MUST","text":"..."}],"goals":[{"level":"Cơ bản","text":"Em có thể ..."}],"notes":"kịch bản GV: lời dẫn, thời gian, đáp án dự kiến, xử lý lỗi"}
Bỏ các trường không dùng.`;

const arr = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const str = (value: unknown, max: number): string => String(value ?? '').trim().slice(0, max);

export const normalizeSlide = (raw: unknown): DeckSlide | null => {
  const s = (raw ?? {}) as Record<string, unknown>;
  const kind = KINDS.has(String(s.kind)) ? s.kind as DeckSlide['kind'] : 'situation';
  const title = str(s.title, 120);
  if (!title) return null;
  const mode = MODES.includes(s.mode as DeckMode) ? s.mode as DeckMode : undefined;
  const table = s.table && typeof s.table === 'object' ? {
    head: arr((s.table as any).head).map(h => str(h, 80)).slice(0, 6),
    rows: arr((s.table as any).rows).slice(0, 8).map(r => arr(r).map(c => str(c, 160)).slice(0, 6)),
  } : undefined;
  return {
    kind, title, mode,
    phase: str(s.phase, 40) || undefined,
    minutes: Number.isFinite(Number(s.minutes)) && Number(s.minutes) > 0 ? Math.min(40, Math.round(Number(s.minutes))) : undefined,
    lead: str(s.lead, 400) || undefined,
    bullets: arr(s.bullets).map(b => str(b, 220)).filter(Boolean).slice(0, 5),
    formula: str(s.formula, 400).replace(/^\$+|\$+$/g, '') || undefined,
    table: table && table.head.length && table.rows.length ? table : undefined,
    columns: arr(s.columns).map(c => ({ label: str((c as any)?.label, 30), text: str((c as any)?.text, 260) })).filter(c => c.label && c.text).slice(0, 3),
    goals: arr(s.goals).map(g => ({ level: str((g as any)?.level, 20), text: str((g as any)?.text, 200) })).filter(g => g.text).slice(0, 3),
    notes: str(s.notes, 3000) || undefined,
  };
};

const parseArray = (text: string): unknown[] => {
  const match = String(text || '').match(/\[[\s\S]*\]/);
  const parsed = parseLooseJson(match ? match[0] : text);
  if (!Array.isArray(parsed)) throw new Error('Không phải mảng JSON');
  return parsed;
};

/** Dàn ý → chi tiết từng phần (2 luồng) → chuẩn hoá. */
export async function generateDeck(lesson: string, topic: string, call: Call): Promise<DeckSlide[]> {
  let outline: Array<{ phase: string; brief: string; slides: number }>;
  try {
    outline = parseArray(await call(buildDeckOutlinePrompt(lesson, topic)))
      .map(o => ({ phase: str((o as any)?.phase, 40), brief: str((o as any)?.brief, 600), slides: Math.min(8, Math.max(1, Math.round(Number((o as any)?.slides) || 2))) }))
      .filter(o => o.phase);
    if (outline.length < 3) throw new Error('Dàn ý quá ngắn');
  } catch {
    outline = [
      { phase: 'Khởi động', brief: 'Tình huống có vấn đề, câu hỏi định hướng, mục tiêu', slides: 4 },
      { phase: 'Hình thành kiến thức', brief: 'Các đơn vị kiến thức chính, công thức, kiểm tra nhanh', slides: 8 },
      { phase: 'Luyện tập', brief: 'Bài tập phân hoá MUST/SHOULD/COULD kèm đáp án', slides: 6 },
      { phase: 'Tổng kết', brief: 'Bảng so sánh, ghi vở, đối chiếu mục tiêu, exit ticket', slides: 4 },
    ];
  }
  const results: DeckSlide[][] = new Array(outline.length);
  let cursor = 0;
  await Promise.all([0, 1].map(async () => {
    while (cursor < outline.length) {
      const i = cursor++;
      try { results[i] = parseArray(await call(buildDeckSectionPrompt(lesson, topic, outline[i], i === 0))).map(normalizeSlide).filter((s): s is DeckSlide => Boolean(s)); }
      catch { results[i] = []; }
    }
  }));
  const slides = results.flat();
  if (!slides.length) throw new Error('AI chưa trả về slide hợp lệ');
  if (slides[0].kind !== 'cover') slides.unshift({ kind: 'cover', title: topic });
  return slides;
}

/* ---------------- Dựng HTML ---------------- */

const esc = (value: string): string => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const tex = (latex: string, display: boolean): string => katex.renderToString(latex, { displayMode: display, throwOnError: false, output: 'html' });
/** Chữ có công thức $...$ → HTML an toàn với KaTeX. */
export const richText = (text: string): string => {
  const out: string[] = [];
  const re = /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(esc(text.slice(last, m.index)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'));
    out.push(tex((m[1] ?? m[2]).trim(), m[1] !== undefined));
    last = m.index + m[0].length;
  }
  out.push(esc(text.slice(last)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'));
  return out.join('');
};

const MODE_COLOR: Record<DeckMode, string> = { 'QUAN SÁT': '#2563EB', 'GHI VỞ': '#059669', 'LÀM VÀO VỞ': '#D97706', 'ĐỐI CHIẾU': '#7C3AED' };

export const DECK_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden}
body{font-family:'DejaVu Sans','Liberation Sans',Arial,sans-serif;color:#1E293B;background:#F8FAFC;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(circle at 92% 8%,#DBEAFE 0,rgba(219,234,254,0) 34%),radial-gradient(circle at 4% 96%,#FEF3C7 0,rgba(254,243,199,0) 30%)}
.frame{position:absolute;inset:48px 90px 70px 90px;display:flex;flex-direction:column}
.top{display:flex;align-items:center;gap:20px;margin-bottom:28px}
.phase{font-size:40px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#64748B}
.mode{margin-left:auto;font-size:40px;font-weight:800;color:#fff;padding:12px 34px;border-radius:999px}
.min{font-size:40px;font-weight:700;color:#475569;background:#E2E8F0;padding:12px 30px;border-radius:999px}
h1{font-size:84px;line-height:1.12;font-weight:800;color:#0F172A;margin-bottom:34px}
h1 .bar{display:inline-block;width:20px;height:72px;border-radius:8px;background:#2563EB;margin-right:22px;vertical-align:-6px}
.lead{font-size:76px;line-height:1.35;font-weight:500;margin-bottom:30px}
.formula{margin:18px 0 26px;padding:34px 40px;background:#fff;border-radius:28px;box-shadow:0 10px 30px rgba(15,23,42,.08);text-align:center;font-size:100px}
.formula .katex-display{margin:0}
ul{list-style:none;display:flex;flex-direction:column;gap:26px}
li{font-size:68px;line-height:1.3;padding-left:64px;position:relative}
li:before{content:'';position:absolute;left:8px;top:32px;width:26px;height:26px;border-radius:50%;background:#F59E0B}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:52px;background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 10px 30px rgba(15,23,42,.08)}
th{background:#1E3A8A;color:#fff;text-align:left;padding:22px 30px;font-weight:700}
td{padding:20px 30px;border-top:2px solid #E2E8F0;vertical-align:top;line-height:1.35}
tr:nth-child(even) td{background:#F1F5F9}
.cols{display:grid;gap:28px;flex:1}
.col{background:#fff;border-radius:28px;padding:32px;box-shadow:0 10px 30px rgba(15,23,42,.08);border-top:14px solid #2563EB}
.col h3{font-size:52px;font-weight:800;margin-bottom:16px}
.col p{font-size:56px;line-height:1.3}
.goal{display:flex;gap:28px;align-items:center;background:#fff;border-radius:26px;padding:28px 34px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
.goal .lv{flex:0 0 300px;font-size:48px;font-weight:800;text-align:center;padding:14px 0;border-radius:18px;color:#fff}
.goal p{font-size:62px;line-height:1.25}
.goals{display:flex;flex-direction:column;gap:26px}
.cover{position:absolute;inset:0;background:linear-gradient(135deg,#1E3A8A 0%,#2563EB 55%,#38BDF8 100%);color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 140px}
.cover .tag{font-size:44px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.85;margin-bottom:28px}
.cover h1{color:#fff;font-size:128px;max-width:1600px}
.cover .sub{font-size:64px;opacity:.9;margin-top:10px}
.cover .ring{position:absolute;right:-120px;top:-120px;width:620px;height:620px;border-radius:50%;border:60px solid rgba(255,255,255,.12)}
.exit-key{display:flex;flex-wrap:wrap;gap:20px;margin-top:auto;font-size:40px;color:#334155}
.exit-key span{background:#fff;border-radius:16px;padding:12px 22px;box-shadow:0 6px 18px rgba(15,23,42,.06)}
.foot{position:absolute;left:90px;right:90px;bottom:20px;display:flex;justify-content:space-between;font-size:28px;color:#94A3B8}
`;

const GOAL_COLORS = ['#059669', '#2563EB', '#7C3AED'];
const COL_COLORS = ['#059669', '#D97706', '#DC2626'];

export const slideHtml = (s: DeckSlide, index: number, total: number, topic: string): string => {
  if (s.kind === 'cover') {
    return `<div class="cover"><div class="ring"></div><div class="tag">Toán · Bài giảng</div><h1>${richText(s.title)}</h1>${s.lead ? `<div class="sub">${richText(s.lead)}</div>` : ''}</div>`;
  }
  const top = `<div class="top">${s.phase ? `<div class="phase">${esc(s.phase)}</div>` : ''}${s.minutes ? `<div class="min">${s.minutes} phút</div>` : ''}${s.mode ? `<div class="mode" style="background:${MODE_COLOR[s.mode]}">${esc(s.mode)}</div>` : ''}</div>`;
  const parts: string[] = [];
  if (s.lead) parts.push(`<div class="lead">${richText(s.lead)}</div>`);
  if (s.formula) parts.push(`<div class="formula">${tex(s.formula, true)}</div>`);
  if (s.goals?.length) parts.push(`<div class="goals">${s.goals.map((g, i) => `<div class="goal"><div class="lv" style="background:${GOAL_COLORS[i % 3]}">${esc(g.level || ['Cơ bản', 'Trọng tâm', 'Nâng cao'][i])}</div><p>${richText(g.text)}</p></div>`).join('')}</div>`);
  if (s.columns?.length) parts.push(`<div class="cols" style="grid-template-columns:repeat(${s.columns.length},1fr)">${s.columns.map((c, i) => `<div class="col" style="border-top-color:${COL_COLORS[i % 3]}"><h3 style="color:${COL_COLORS[i % 3]}">${esc(c.label)}</h3><p>${richText(c.text)}</p></div>`).join('')}</div>`);
  if (s.table) parts.push(`<table><thead><tr>${s.table.head.map(h => `<th>${richText(h)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(r => `<tr>${r.map(c => `<td>${richText(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  if (s.bullets?.length) parts.push(`<ul>${s.bullets.map(b => `<li>${richText(b)}</li>`).join('')}</ul>`);
  if (s.kind === 'exit') parts.push('<div class="exit-key"><span>✓ Tự làm được</span><span>△ Làm được khi có hỗ trợ</span><span>○ Chưa làm được</span><span>— Chưa có minh chứng</span></div>');
  return `<div class="bg"></div><div class="frame" id="frame">${top}<h1><span class="bar"></span>${richText(s.title)}</h1>${parts.join('')}</div><div class="foot"><span>${esc(topic)}</span><span>${index + 1} / ${total}</span></div>`;
};

/** Chụp từng slide 1920×1080 (thu nhỏ chữ đến 70% nếu tràn) rồi ghép PPTX 16:9 kèm Speaker Notes. */
export async function renderDeckPptx(slides: DeckSlide[], topic: string): Promise<Buffer> {
  const images = await withChromium(async browser => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', request => { void (request.url().startsWith('data:') ? request.continue() : request.abort()); });
    const shots: string[] = [];
    for (let i = 0; i < slides.length; i++) {
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>${katexCss()}</style><style>${DECK_CSS}</style>${slideHtml(slides[i], i, slides.length, topic)}`, { waitUntil: 'load', timeout: 20_000 });
      await page.evaluate(() => {
        const frame = document.getElementById('frame');
        if (!frame) return;
        let scale = 1;
        while (frame.scrollHeight > frame.clientHeight + 2 && scale > 0.75) {
          scale -= 0.05;
          (frame.style as any).zoom = String(scale);
        }
      });
      shots.push(`data:image/png;base64,${Buffer.from(await page.screenshot({ type: 'png' })).toString('base64')}`);
    }
    return shots;
  });
  const pptx = new pptxgen();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = topic;
  images.forEach((data, i) => {
    const slide = pptx.addSlide();
    slide.addImage({ data, x: 0, y: 0, w: 13.333, h: 7.5 });
    if (slides[i].notes) slide.addNotes(slides[i].notes!);
  });
  return Buffer.from(await pptx.write({ outputType: 'nodebuffer' }) as ArrayBuffer);
}
