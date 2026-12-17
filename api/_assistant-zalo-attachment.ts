/**
 * Đọc file / đường link người dùng gửi cho bot Zalo (chủ máy duyệt 10/12/2026).
 *
 * - File Zalo (`message.file.received`): `file_url` chỉ sống ngắn, phải tải ngay.
 * - Link (`message.link.received` hoặc link trong câu hỏi): trang web công khai, Google Docs/Sheets/
 *   Slides/Drive đã mở quyền "ai có link cũng xem được".
 * Trả về chữ đã trích (tối đa MAX_TEXT ký tự) hoặc ảnh (để đường đọc ảnh xử lý).
 *
 * An toàn: chỉ http(s), chặn địa chỉ nội bộ/loopback/metadata ở MỌI bước chuyển hướng, giới hạn
 * dung lượng và thời gian. Không gửi cookie hay khoá nào theo yêu cầu.
 */
import dns from 'node:dns/promises';
import net from 'node:net';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { Readable } from 'node:stream';

export interface AttachmentRef { kind: 'file' | 'link'; url: string; name?: string }
export type AttachmentRead =
  | { ok: true; kind: 'text'; title: string; text: string; truncated: boolean }
  | { ok: true; kind: 'image'; title: string; buffer: Buffer; mimeType: string }
  | { ok: false; reason: AttachmentFailure; title: string };
export type AttachmentFailure = 'blocked' | 'unreachable' | 'too_large' | 'unsupported' | 'private' | 'empty' | 'scanned_pdf';

export const MAX_TEXT = 30_000;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;
const FETCH_TIMEOUT_MS = 20_000;

class AttachmentError extends Error {
  constructor(readonly reason: AttachmentFailure) { super(reason); }
}

/* ---------------- Địa chỉ an toàn ---------------- */

const privateAddresses = new net.BlockList();
for (const [base, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16],
  ['192.0.2.0', 24], ['192.88.99.0', 24], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) privateAddresses.addSubnet(base, bits, 'ipv4');
const globalV6 = new net.BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
for (const [base, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) {
  privateAddresses.addSubnet(base, bits, 'ipv6');
}

export const isPrivateAddress = (address: string): boolean => {
  const ip = address.replace(/^\[|\]$/g, '').toLowerCase();
  const family = net.isIP(ip);
  if (family === 4) return privateAddresses.check(ip, 'ipv4');
  return family !== 6 || !globalV6.check(ip, 'ipv6') || privateAddresses.check(ip, 'ipv6');
};

const resolvePublicUrl = async (raw: string, signal: AbortSignal) => {
  const url = new URL(raw);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new AttachmentError('blocked');
  if (url.username || url.password) throw new AttachmentError('blocked');
  if (url.port && !['80', '443'].includes(url.port)) throw new AttachmentError('blocked');
  const host = url.hostname;
  if (!host || /\.(local|internal|localhost)$/i.test(host) || host.toLowerCase() === 'localhost') throw new AttachmentError('blocked');
  const literal = host.replace(/^\[|\]$/g, '');
  const family = net.isIP(literal);
  let onTimeout: (() => void) | undefined;
  try {
    signal.throwIfAborted();
    const addresses = family ? [{ address: literal, family }] : await Promise.race([
      dns.lookup(host, { all: true }),
      new Promise<never>((_, reject) => {
        onTimeout = () => reject(new AttachmentError('unreachable'));
        signal.addEventListener('abort', onTimeout, { once: true });
      }),
    ]);
    if (!addresses.length) throw new AttachmentError('unreachable');
    if (addresses.some(item => isPrivateAddress(item.address))) throw new AttachmentError('blocked');
    return { url, addresses };
  } catch (err) {
    throw err instanceof AttachmentError ? err : new AttachmentError('unreachable');
  } finally {
    if (onTimeout) signal.removeEventListener('abort', onTimeout);
  }
};

/** Fetch a public URL while pinning the validated DNS result for this request.
 * The URL hostname remains the TLS SNI/certificate name, so HTTPS verification is intact.
 */
const downloadHeaders = { 'user-agent': 'Mozilla/5.0 (compatible; SmartPlanBot/1.0)', accept: '*/*', 'accept-encoding': 'identity' };
const fetchPinned = (target: Awaited<ReturnType<typeof resolvePublicUrl>>, signal: AbortSignal): Promise<Response> => {
  const { url, addresses } = target;
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
  const lookup: net.LookupFunction = (_host, options, callback) => options.all
    ? callback(null, addresses)
    : callback(null, addresses[0].address, addresses[0].family);
  return new Promise((resolve, reject) => {
    const req = request(url, { lookup, headers: downloadHeaders, signal, agent: false });
    req.once('error', reject);
    req.once('response', incoming => {
      const status = incoming.statusCode || 502;
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      }
      if (status < 200 || status >= 300 || status === 204 || status === 205) {
        incoming.destroy();
        resolve(new Response(null, { status: status < 200 ? 502 : status, headers }));
      } else {
        resolve(new Response(Readable.toWeb(incoming) as ReadableStream<Uint8Array>, { status, headers }));
      }
    });
    req.end();
  });
};

/* ---------------- Google: đổi link xem thành link tải ---------------- */

/** Link Google Docs/Sheets/Slides/Drive → link tải nội dung (cần chế độ "ai có link cũng xem được"). */
export const googleExportUrl = (raw: string): string | null => {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  const id = /\/d\/([A-Za-z0-9_-]{10,})/.exec(url.pathname)?.[1] || url.searchParams.get('id') || '';
  if (!id) return null;
  if (url.hostname === 'docs.google.com') {
    if (url.pathname.startsWith('/document/')) return `https://docs.google.com/document/d/${id}/export?format=txt`;
    if (url.pathname.startsWith('/spreadsheets/')) return `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`;
    if (url.pathname.startsWith('/presentation/')) return `https://docs.google.com/presentation/d/${id}/export/txt`;
    return null;
  }
  if (url.hostname === 'drive.google.com') return `https://drive.google.com/uc?export=download&id=${id}`;
  return null;
};

/* ---------------- Tải về có giới hạn ---------------- */

interface Downloaded { buffer: Buffer; contentType: string; finalUrl: string; fileName: string }

const fileNameFrom = (disposition: string, url: URL): string => {
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition)?.[1];
  const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  const raw = star || plain || decodeURIComponent(url.pathname.split('/').pop() || '');
  try { return decodeURIComponent(raw).slice(0, 200); } catch { return raw.slice(0, 200); }
};

export const safeDownload = async (raw: string, maxBytes: number, fetchImpl?: typeof fetch): Promise<Downloaded> => {
  let current = raw;
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const target = await resolvePublicUrl(current, signal);
    const { url } = target;
    const response = fetchImpl
      ? fetchImpl(url.toString(), { redirect: 'manual', signal, headers: downloadHeaders })
      : fetchPinned(target, signal);
    const res = await response.catch(() => { throw new AttachmentError('unreachable'); });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location');
      if (res.body) await res.body.cancel().catch(() => undefined);
      if (!next) throw new AttachmentError('unreachable');
      const nextUrl = new URL(next, url);
      // Google chuyển sang trang đăng nhập = file chưa mở quyền xem.
      if (nextUrl.hostname === 'accounts.google.com') throw new AttachmentError('private');
      current = nextUrl.toString();
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      if (res.body) await res.body.cancel().catch(() => undefined);
      throw new AttachmentError('private');
    }
    if (!res.ok || !res.body) {
      if (res.body) await res.body.cancel().catch(() => undefined);
      throw new AttachmentError('unreachable');
    }
    const declared = Number(res.headers.get('content-length') || 0);
    if (declared > maxBytes) {
      await res.body.cancel().catch(() => undefined);
      throw new AttachmentError('too_large');
    }
    const chunks: Buffer[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read().catch(() => { throw new AttachmentError('unreachable'); });
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel().catch(() => undefined); throw new AttachmentError('too_large'); }
      chunks.push(Buffer.from(value));
    }
    return {
      buffer: Buffer.concat(chunks), contentType: (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(),
      finalUrl: url.toString(), fileName: fileNameFrom(res.headers.get('content-disposition') || '', url),
    };
  }
  throw new AttachmentError('unreachable');
};

/* ---------------- Trích chữ ---------------- */

const clip = (text: string): { text: string; truncated: boolean } => {
  const clean = text.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return clean.length > MAX_TEXT ? { text: clean.slice(0, MAX_TEXT), truncated: true } : { text: clean, truncated: false };
};

const decodeEntities = (s: string) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

export const htmlToText = (html: string): { title: string; text: string } => {
  const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').replace(/\s+/g, ' ').trim();
  const body = html
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/t[dh]>/gi, '\t')
    .replace(/<[^>]+>/g, ' ');
  return { title, text: decodeEntities(body).replace(/[ \t ]+/g, ' ').replace(/\n /g, '\n') };
};

const sniffImage = (b: Buffer): string => {
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (b.subarray(0, 3).toString('ascii') === 'GIF') return 'image/gif';
  return '';
};

const extOf = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] || '').toLowerCase();

const pdfText = async (buffer: Buffer): Promise<{ text: string; pages: number }> => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0 }).promise;
  const pages = Math.min(doc.numPages, 80);
  const out: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    out.push(content.items.map(item => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '')).join(''));
    if (out.join('\n').length > MAX_TEXT * 1.2) break;
  }
  await doc.destroy().catch(() => undefined);
  return { text: out.map((t, i) => `--- Trang ${i + 1} ---\n${t.trim()}`).join('\n'), pages: doc.numPages };
};

const sheetText = async (buffer: Buffer): Promise<string> => {
  const XLSX = await import('xlsx');
  const book = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  return book.SheetNames.map(name => {
    const rows = XLSX.utils.sheet_to_csv(book.Sheets[name], { blankrows: false }).split('\n').slice(0, 400);
    return `=== Trang tính: ${name} ===\n${rows.join('\n')}`;
  }).join('\n\n');
};

const slidesText = async (buffer: Buffer): Promise<string> => {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buffer);
  const slides = Object.keys(zip.files).filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1]) - Number(/(\d+)\.xml$/.exec(b)?.[1]));
  const out: string[] = [];
  for (const [index, path] of slides.entries()) {
    const xml = await zip.files[path].async('string');
    const words = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => decodeEntities(m[1]));
    out.push(`--- Slide ${index + 1} ---\n${words.join(' ')}`);
  }
  return out.join('\n');
};

/** Trích nội dung từ dữ liệu đã tải. `name` dùng để đoán định dạng khi content-type mơ hồ. */
export const extractContent = async (data: Downloaded, name: string): Promise<AttachmentRead> => {
  const title = (name || data.fileName || data.finalUrl).slice(0, 200);
  const { buffer, contentType } = data;
  if (!buffer.length) return { ok: false, reason: 'empty', title };
  const image = sniffImage(buffer);
  if (image) return { ok: true, kind: 'image', title, buffer, mimeType: image };
  const ext = extOf(name) || extOf(data.fileName) || extOf(new URL(data.finalUrl).pathname);
  const is = (types: string[], exts: string[]) => types.some(t => contentType.includes(t)) || exts.includes(ext);
  let text = '';
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    const pdf = await pdfText(buffer);
    if (pdf.text.replace(/--- Trang \d+ ---/g, '').replace(/\s+/g, '').length < 30 * Math.min(pdf.pages, 5)) return { ok: false, reason: 'scanned_pdf', title };
    text = pdf.text;
  } else if (is(['wordprocessingml'], ['docx'])) {
    const mammoth = await import('mammoth');
    text = (await (mammoth.default ?? mammoth).extractRawText({ buffer })).value;
  } else if (is(['spreadsheetml', 'ms-excel', 'opendocument.spreadsheet'], ['xlsx', 'xls', 'ods'])) {
    text = await sheetText(buffer);
  } else if (is(['presentationml'], ['pptx'])) {
    text = await slidesText(buffer);
  } else if (is(['text/html', 'application/xhtml'], ['html', 'htm'])) {
    const page = htmlToText(buffer.toString('utf8'));
    text = page.text;
    if (page.title) return finish(page.title, text);
  } else if (is(['text/', 'application/json', 'application/csv'], ['txt', 'csv', 'md', 'json', 'tsv'])) {
    text = buffer.toString('utf8');
  } else {
    return { ok: false, reason: 'unsupported', title };
  }
  return finish(title, text);
};

const finish = (title: string, text: string): AttachmentRead => {
  const clipped = clip(text);
  if (!clipped.text) return { ok: false, reason: 'empty', title };
  return { ok: true, kind: 'text', title, ...clipped };
};

/** Tải và đọc một file/link. Không bao giờ ném lỗi: thất bại trả `{ ok: false, reason }`. */
/**
 * File Google chưa mở công khai: đọc bằng quyền Drive (chỉ đọc) của tài khoản Google đã liên kết, nếu đã cấp.
 * Docs/Slides xuất chữ, Sheets xuất xlsx, file Drive tải nguyên bản. Giới hạn dung lượng như file thường.
 */
export const readGoogleWithToken = async (rawUrl: string, token: string, fetchImpl: typeof fetch = fetch): Promise<Downloaded | null> => {
  let url: URL;
  try { url = new URL(rawUrl); } catch { return null; }
  const id = /\/d\/([A-Za-z0-9_-]{10,})/.exec(url.pathname)?.[1] || url.searchParams.get('id') || '';
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return null;
  const headers = { Authorization: `Bearer ${token}` };
  const meta = await fetchImpl(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,mimeType&supportsAllDrives=true`, { headers, redirect: 'error', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!meta.ok) return null;
  const info = await meta.json() as { name?: string; mimeType?: string };
  const google = String(info.mimeType || '');
  // Docs xuất Markdown để giữ bảng, đề mục, in đậm (quan trọng khi dùng làm đề mẫu); Slides xuất chữ.
  const exportType = google === 'application/vnd.google-apps.spreadsheet' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    : google === 'application/vnd.google-apps.document' ? 'text/markdown'
    : google.startsWith('application/vnd.google-apps.') ? 'text/plain' : '';
  const target = exportType
    ? `https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=${encodeURIComponent(exportType)}`
    : `https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`;
  const res = await fetchImpl(target, { headers, redirect: 'error', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) return null;
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_FILE_BYTES) throw new AttachmentError('too_large');
  const ext = exportType === 'text/plain' ? '.txt' : exportType === 'text/markdown' ? '.md' : exportType ? '.xlsx' : '';
  return { buffer, contentType: exportType || res.headers.get('content-type') || 'application/octet-stream', finalUrl: rawUrl, fileName: `${info.name || 'tai-lieu'}${ext && !String(info.name || '').endsWith(ext) ? ext : ''}` };
};

/** Lần lượt các access token Google được phép dùng cho file này. */
export type GoogleTokens = () => AsyncIterable<string>;

const viaDriveOr = async (ref: AttachmentRef, title: string, fetchImpl?: typeof fetch, googleTokens?: GoogleTokens): Promise<AttachmentRead> => {
  try {
    // Mỗi tài khoản thấy một tập file khác nhau: tài khoản trước không mở được thì thử tài khoản sau.
    for await (const token of googleTokens?.() ?? []) {
      const viaDrive = await readGoogleWithToken(ref.url, token, fetchImpl).catch(error => { if (error instanceof AttachmentError) throw error; return null; });
      if (viaDrive) return await extractContent(viaDrive, viaDrive.fileName);
    }
  } catch (error) {
    if (error instanceof AttachmentError) return { ok: false, reason: error.reason, title };
  }
  return { ok: false, reason: 'private', title };
};

export const readAttachment = async (ref: AttachmentRef, fetchImpl?: typeof fetch, googleTokens?: GoogleTokens): Promise<AttachmentRead> => {
  const title = (ref.name || ref.url).slice(0, 200);
  try {
    const source = ref.kind === 'link' ? googleExportUrl(ref.url) ?? ref.url : ref.url;
    const data = await safeDownload(source, ref.kind === 'link' && !googleExportUrl(ref.url) ? MAX_HTML_BYTES : MAX_FILE_BYTES, fetchImpl);
    // Google trả trang HTML đăng nhập/cảnh báo thay cho nội dung = chưa mở quyền xem.
    if (googleExportUrl(ref.url) && data.contentType.includes('text/html') && /accounts\.google\.com|ServiceLogin/i.test(data.buffer.subarray(0, 20_000).toString('utf8'))) {
      return await viaDriveOr(ref, title, fetchImpl, googleTokens);
    }
    return await extractContent(data, ref.name || '');
  } catch (error) {
    // Google trả 401/403 hoặc chuyển sang trang đăng nhập = file riêng: thử quyền Drive của giáo viên.
    if (error instanceof AttachmentError && error.reason === 'private' && googleExportUrl(ref.url)) return viaDriveOr(ref, title, fetchImpl, googleTokens);
    const reason = error instanceof AttachmentError ? error.reason : 'unsupported';
    if (!(error instanceof AttachmentError)) console.error(`[zalo-attachment] extract failed: ${(error instanceof Error ? error.message : 'unknown').slice(0, 160)}`);
    return { ok: false, reason, title };
  }
};

/** Câu báo lỗi đọc file/link cho người dùng — nói rõ lí do và việc cần làm. */
export const attachmentFailureReply = (failure: { reason: AttachmentFailure; title: string }): string => {
  const name = failure.title.length > 60 ? `${failure.title.slice(0, 57)}…` : failure.title;
  switch (failure.reason) {
    case 'private': return `Mình chưa đọc được "${name}" vì file riêng tư hoặc tài khoản Google đã liên kết chưa có quyền. Bạn kiểm tra file được chia sẻ cho đúng tài khoản trường hoặc kết nối lại Google có quyền Drive rồi gửi lại nhé.`;
    case 'too_large': return `File "${name}" lớn quá giới hạn 20 MB mình đọc được. Bạn gửi bản nhỏ hơn hoặc tách bớt trang nhé.`;
    case 'scanned_pdf': return `"${name}" là PDF dạng ảnh scan nên mình chưa đọc được chữ. Bạn chụp ảnh từng trang cần hỏi rồi gửi kèm @ mình nhé.`;
    case 'unsupported': return `Mình chưa đọc được định dạng của "${name}". Mình đọc được PDF, Word (.docx), Excel, PowerPoint (.pptx), file chữ, ảnh và trang web.`;
    case 'blocked': return 'Đường link này trỏ vào địa chỉ nội bộ nên mình không mở được.';
    case 'empty': return `"${name}" không có nội dung chữ nào để mình đọc.`;
    default: return `Mình chưa tải được "${name}". Có thể link đã hết hạn hoặc trang đang lỗi — bạn gửi lại giúp mình nhé.`;
  }
};
