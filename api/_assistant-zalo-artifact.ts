import { readFileSync } from 'node:fs';
import { buildTikzKrokiUrl } from '../src/lib/krokiRender.js';
import { join } from 'node:path';
import katex from 'katex';
import { marked } from 'marked';
import XLSX from 'xlsx';
import { renderWordBuffer } from './render-word-core.js';
import { geometrySvg, GEOMETRY_SVG_SIZE } from './_assistant-geometry-svg.js';
import { parseGeometrySpec, type GeometrySpec } from './_assistant-geometry.js';
import { katexCss } from './_assistant-math-image.js';
import { latexToUnicodeMath } from './_assistant-math-text.js';

const ORIGIN = 'https://bot-api.zaloplatforms.com';
const MAX_ARTIFACT_BYTES = 20 * 1024 * 1024;
const BUILD_TIMEOUT_MS = 55_000;
const SEND_TIMEOUT_MS = 20_000;
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

export type GroupArtifactFormat = 'docx' | 'xlsx' | 'pdf' | 'png' | 'pptx';
export interface GroupArtifact {
  format: GroupArtifactFormat;
  filename: string;
  mimeType: string;
  bytes: Buffer;
}

type BuildInput = {
  /** 'exam': đầu đề canh giữa, có số trang, đáp án sang trang mới. */
  layout?: 'exam';
  format: GroupArtifactFormat;
  title: string;
  content: string;
  geometry?: unknown;
};

type ArtifactReceipt = 'sent' | 'rejected' | 'unknown';
type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

const safeFilename = (title: string, extension: string): string => {
  const clean = String(title || 'tai-lieu')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd').replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '').slice(0, 80) || 'tai-lieu';
  return `${clean}.${extension}`;
};

const checkedBytes = (bytes: Buffer): Buffer => {
  if (bytes.length === 0) throw new Error('Artifact is empty');
  if (bytes.length > MAX_ARTIFACT_BYTES) throw new Error('Artifact exceeds 20 MB');
  return bytes;
};

const withBuildTimeout = async <T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(controller.signal),
      new Promise<T>((_, reject) => { timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Artifact build timed out'));
      }, BUILD_TIMEOUT_MS); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const buildDocx = async (title: string, content: string): Promise<Buffer> => {
  return renderWordBuffer({ title, content, disableRemoteImages: true });
};

const parseTableRows = (content: string): string[][] => {
  const rows = String(content || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return rows
    .filter(line => !/^\|\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|$/.test(line))
    .map(line => /^\|.*\|$/.test(line)
      ? line.slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
      : line.includes('\t') ? line.split('\t').map(cell => cell.trim()) : [line]);
};

const buildXlsx = (content: string): Buffer => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(parseTableRows(latexToUnicodeMath(content))), 'Nội dung');
  return Buffer.from(XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }));
};

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));

const launchBrowser = async (signal: AbortSignal) => {
  const [{ default: puppeteer }, { default: chromium }] = await Promise.all([
    import('puppeteer-core'),
    import('@sparticuz/chromium'),
  ]);
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || await chromium.executablePath();
  signal.throwIfAborted();
  const browser = await puppeteer.launch({
    args: chromium.args,
    executablePath,
    headless: true,
    defaultViewport: { width: 794, height: 1123 },
  });
  if (signal.aborted) {
    await browser.close().catch(() => undefined);
    signal.throwIfAborted();
  }
  signal.addEventListener('abort', () => { void browser.close().catch(() => undefined); }, { once: true });
  return browser;
};

const fontCss = (): string => {
  const font = readFileSync(join(process.cwd(), 'node_modules', 'pdfjs-dist', 'standard_fonts', 'LiberationSans-Regular.ttf')).toString('base64');
  const math = readFileSync(join(process.cwd(), 'node_modules', 'katex', 'dist', 'fonts', 'KaTeX_Main-Regular.ttf')).toString('base64');
  return `@font-face{font-family:Document;src:url(data:font/ttf;base64,${font})}@font-face{font-family:Math;src:url(data:font/ttf;base64,${math})}@font-face{font-family:KaTeX_Main;src:url(data:font/ttf;base64,${math})}`;
};

const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|(?<!\\)\$([^$\n]+?)(?<!\\)\$|\\\(([\s\S]+?)\\\)/g;

/** Markdown → HTML, công thức LaTeX dựng sẵn bằng KaTeX (trang PDF tắt JS nên phải dựng phía máy chủ). */
export const documentHtml = async (content: string): Promise<string> => {
  const formulas: string[] = [];
  const figureUrls: string[] = [];
  const withFigures = String(content || '').replace(/```(?:tikz|latex|tex)[ \t]*\n([\s\S]*?)\n?```/g, (all, code: string) => {
    const url = buildTikzKrokiUrl(code);
    if (!url) return all;
    return `\n\n@@FIG${figureUrls.push(url) - 1}@@\n\n`;
  });
  // Tải hình trước rồi nhúng thẳng: trang in không phải gọi mạng.
  const figures = await Promise.all(figureUrls.map(async url => {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      const svg = res.ok ? await res.text() : '';
      if (/<svg[\s>]/i.test(svg)) return `<p class="figure"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" alt=""></p>`;
    } catch { /* rơi xuống lời nhắc */ }
    return '<p class="figure"><em>[Hình này máy chưa vẽ được, thầy cô bổ sung]</em></p>';
  }));
  const marked_ = withFigures.replace(MATH_PATTERN, (_all, d1, d2, i1, i2) => {
    const display = d1 !== undefined || d2 !== undefined;
    const tex = String(d1 ?? d2 ?? i1 ?? i2 ?? '').trim();
    let rendered: string;
    try { rendered = katex.renderToString(tex, { displayMode: display, throwOnError: false, output: 'html' }); }
    catch { rendered = `<code>${escapeHtml(tex)}</code>`; }
    formulas.push(display ? `<div class="math-block">${rendered}</div>` : rendered);
    return `@@MATH${formulas.length - 1}@@`;
  });
  const html = await marked.parse(escapeHtml(marked_), { gfm: true, breaks: true });
  return html.replace(/(?:<p>)?@@FIG(\d+)@@(?:<\/p>)?/g, (_m, index) => figures[Number(index)] ?? '')
    .replace(/@@MATH(\d+)@@/g, (_m, index) => formulas[Number(index)] ?? '')
    // Bảng lưới 4 phương án A-D: chia cột, không kẻ khung.
    .replace(/<table>(?=\s*<thead>\s*<tr>\s*<th[^>]*>\s*(?:<strong>)?A\.)/g, '<table class="options">');
};

/** Đề kiểm tra: các dòng đầu đề canh giữa, tên phần in đậm. */
export const examLayoutHtml = (html: string): string => {
  const start = html.search(/<(?:p|h\d)>(?:<strong>)?(?:Họ\s|PHẦN\s)/u);
  const body = start > 0 ? `<div class="exam-head">${html.slice(0, start)}</div>${html.slice(start)}` : html;
  return body.replace(/<p>(PHẦN\s+[IVX]+\b[^<]*)/gu, '<p><strong>$1</strong>').replace(/<p>((?:<strong>)?[-–—\s]*HẾT[-–—\s]*(?:<\/strong>)?<\/p>)/gu, '<p style="text-align:center">$1');
};

const renderDocumentPdf = async (title: string, content: string, signal: AbortSignal, layout?: 'exam'): Promise<Buffer> => {
  const browser = await launchBrowser(signal);
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', request => { void (request.url().startsWith('data:') ? request.continue() : request.abort()); });
    const html = layout === 'exam' ? examLayoutHtml(await documentHtml(content)) : await documentHtml(content);
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${katexCss()}</style><style>${fontCss()}.math-block{text-align:center;margin:8pt 0}body{font-family:Document,Math,sans-serif;color:#111;font-size:12pt;line-height:1.5;overflow-wrap:anywhere}h1{font-size:20pt;margin:0 0 18pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #555;padding:5px;text-align:left}pre{white-space:pre-wrap;word-break:break-word}img{display:none}.figure{text-align:center;margin:6pt 0;break-inside:avoid}.figure img{display:inline-block;max-width:75%;max-height:75mm}.options{table-layout:fixed;margin:2pt 0 8pt;break-inside:avoid}.options td,.options th{border:0;font-weight:normal;padding:2px 4px}${layout === 'exam' ? 'h1{font-size:15pt;text-align:center;margin:0 0 4pt}h2{break-before:page;text-align:center}p{margin:5pt 0}.exam-head{text-align:center;font-weight:bold}' : ''}</style><h1>${escapeHtml(title)}</h1>${html}`, { waitUntil: 'load', timeout: 15_000 });
    return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, margin: { top: '12mm', right: '16mm', bottom: '16mm', left: '20mm' },
      ...(layout === 'exam' ? { displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;text-align:center;font-size:9px">Trang <span class="pageNumber"></span>/<span class="totalPages"></span></div>' } : {}) }));
  } finally {
    await browser.close().catch(() => undefined);
  }
};

/**
 * In một trang HTML có sẵn (vd form giáo án Toán của web) ra PDF A4. JS tắt; chỉ cho tải data: và
 * ảnh https từ các host được liệt kê (sơ đồ TikZ do kroki.io dựng).
 */
export const renderHtmlPdf = async (html: string, css: string, options: { allowHosts?: string[]; timeoutMs?: number } = {}): Promise<Buffer> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 90_000);
  const browser = await launchBrowser(controller.signal);
  try {
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    const hosts = new Set(options.allowHosts ?? []);
    page.on('request', request => {
      const url = request.url();
      let ok = url.startsWith('data:');
      try { const u = new URL(url); ok ||= u.protocol === 'https:' && hosts.has(u.hostname); } catch { /* bỏ qua */ }
      void (ok ? request.continue() : request.abort());
    });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${katexCss()}</style><style>${fontCss()}body{font-family:Document,Math,'Times New Roman',serif}</style><style>${css}</style>${html}`, { waitUntil: 'networkidle0', timeout: 60_000 });
    return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally {
    clearTimeout(timer);
    await browser.close().catch(() => undefined);
  }
};

/** Chạy một việc với trình duyệt Chromium dùng chung, luôn đóng khi xong (trần thời gian mặc định 5 phút). */
export const withChromium = async <T>(work: (browser: Awaited<ReturnType<typeof launchBrowser>>) => Promise<T>, timeoutMs = 300_000): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const browser = await launchBrowser(controller.signal);
  try { return await work(browser); }
  finally { clearTimeout(timer); await browser.close().catch(() => undefined); }
};

/**
 * Vẽ công thức LaTeX (display) thành data URL PNG cho slide — thay renderLatexToPng (canvas) của web.
 * Mở một trình duyệt dùng chung cho cả bài, gọi close() khi xong.
 */
export const createFormulaRenderer = () => {
  const controller = new AbortController();
  let browserPromise: ReturnType<typeof launchBrowser> | null = null;
  const render = async (latex: string): Promise<string | null> => {
    try {
      browserPromise ??= launchBrowser(controller.signal);
      const page = await (await browserPromise).newPage();
      try {
        await page.setJavaScriptEnabled(false);
        const html = katex.renderToString(latex, { displayMode: true, throwOnError: false, output: 'html' });
        await page.setViewport({ width: 1200, height: 400, deviceScaleFactor: 3 });
        await page.setContent(`<!doctype html><meta charset="utf-8"><style>${katexCss()}html,body{margin:0;background:#fff}#f{display:inline-block;padding:6px 10px;font-size:26px}</style><div id="f">${html}</div>`, { waitUntil: 'load', timeout: 15_000 });
        const box = await page.$('#f');
        if (!box) return null;
        return `data:image/png;base64,${Buffer.from(await box.screenshot({ type: 'png' })).toString('base64')}`;
      } finally { await page.close().catch(() => undefined); }
    } catch { return null; }
  };
  const close = async () => { if (browserPromise) await (await browserPromise).close().catch(() => undefined); };
  return { render, close };
};

const renderGeometryPng = async (spec: GeometrySpec, signal: AbortSignal): Promise<Buffer> => {
  const svg = geometrySvg(spec);
  if (!svg) throw new Error('Invalid geometry');
  const browser = await launchBrowser(signal);
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: GEOMETRY_SVG_SIZE.width, height: GEOMETRY_SVG_SIZE.height });
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', request => { void (request.url().startsWith('data:') ? request.continue() : request.abort()); });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${fontCss()}html,body{margin:0;background:#fff}</style>${svg}`, { waitUntil: 'load', timeout: 15_000 });
    return Buffer.from(await page.screenshot({ type: 'png' }));
  } finally {
    await browser.close().catch(() => undefined);
  }
};

/**
 * Chuẩn hoá nội dung tài liệu: công thức $$...$$ thành đoạn riêng (Word/PDF canh giữa như MathType),
 * tiêu đề "# ..." đầu bài dùng làm tiêu đề tài liệu để không lặp hai tiêu đề.
 */
export const prepareDocument = (title: string, content: string): { title: string; content: string } => {
  let body = content
    .replace(/[ \t]*\$\$([\s\S]+?)\$\$[ \t]*/g, (_m, tex: string) => `\n\n$$${tex.trim()}$$\n\n`)
    .replace(/\n{3,}/g, '\n\n');
  const heading = /^\s*#\s+([^\n]+)\n?/.exec(body);
  if (heading) body = body.slice(heading[0].length);
  return { title: heading ? heading[1].trim().slice(0, 120) : title, content: body.trim() };
};

export const buildGroupArtifact = async (input: BuildInput): Promise<GroupArtifact> => {
  const fileTitle = String(input.title || 'Tài liệu').trim().slice(0, 120) || 'Tài liệu';
  const isDocument = input.format === 'docx' || input.format === 'pdf';
  const { title, content } = isDocument
    ? prepareDocument(fileTitle, String(input.content || ''))
    : { title: fileTitle, content: String(input.content || '') };
  if (content.length > 900_000) throw new Error('Artifact content exceeds limit');
  const bytes = await withBuildTimeout(async signal => {
    switch (input.format) {
      case 'docx': return checkedBytes(await buildDocx(title, content));
      case 'xlsx': return checkedBytes(buildXlsx(content));
      case 'pdf': return checkedBytes(await renderDocumentPdf(title, content, signal, input.layout));
      case 'png': {
        let rawGeometry: unknown = input.geometry;
        if (rawGeometry === undefined) {
          try { rawGeometry = JSON.parse(content); } catch { throw new Error('PNG artifact requires valid geometry'); }
        }
        const geometry = parseGeometrySpec(rawGeometry);
        if (!geometry) throw new Error('PNG artifact requires valid geometry');
        return checkedBytes(await renderGeometryPng(geometry, signal));
      }
      case 'pptx': throw new Error('PPTX artifacts must come from the slide renderer');
    }
  });
  const extension = input.format;
  const mimeType = input.format === 'docx' ? DOCX_MIME : input.format === 'xlsx' ? XLSX_MIME : input.format === 'pdf' ? 'application/pdf' : input.format === 'pptx' ? PPTX_MIME : 'image/png';
  return { format: input.format, filename: safeFilename(fileTitle, extension), mimeType, bytes };
};

export const pptxArtifact = (filename: string, bytes: Buffer): GroupArtifact => ({ format: 'pptx', filename, mimeType: PPTX_MIME, bytes });

const formDataFor = (chatId: string, artifact: GroupArtifact, caption: string): FormData => {
  const form = new FormData();
  form.set('chat_id', chatId);
  if (caption.trim()) form.set('caption', caption.slice(0, 2000));
  if (artifact.format !== 'png') form.set('file_name', artifact.filename);
  form.set(artifact.format === 'png' ? 'photo' : 'file', new Blob([Uint8Array.from(artifact.bytes)], { type: artifact.mimeType }), artifact.filename);
  return form;
};

export const sendGroupArtifact = async (
  token: string,
  chatId: string,
  artifact: GroupArtifact,
  caption = '',
  fetchImpl: FetchLike = fetch,
): Promise<ArtifactReceipt> => {
  if (!token || !chatId || !artifact.bytes.length || artifact.bytes.length > MAX_ARTIFACT_BYTES) return 'rejected';
  const endpoint = artifact.format === 'png' ? 'sendPhoto' : 'sendFile';
  try {
    const response = await fetchImpl(`${ORIGIN}/bot${encodeURIComponent(token)}/${endpoint}`, {
      method: 'POST', redirect: 'error', body: formDataFor(chatId, artifact, caption), signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    const body = await response.json().catch(() => null);
    if (response.ok && body?.ok === true) return 'sent';
    if (response.status >= 500) return 'unknown';
    if (response.status >= 400 && response.status < 500 || response.ok && body?.ok === false) return 'rejected';
    return 'unknown';
  } catch {
    return 'unknown';
  }
};


