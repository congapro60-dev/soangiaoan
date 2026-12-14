// Dùng chung cho bộ xuất Word phía máy chủ (api/render-word-core) và trình duyệt (src/utils/renderWordCore).
/**
 * mathml2omml dựng sai toán tử lớn (tích phân, tổng, tích) khi phần biểu thức không nằm trong ngoặc nhọn:
 * `\int_0^1 (2x+1)\,dx` mất thân, `\sum_{k=1}^n k^2` thân rỗng. Bọc thân tới dấu quan hệ cấp ngoài cùng
 * (=, <, >, dấu phẩy, \le, \Rightarrow...) trong {{}...}; bỏ \displaystyle, \limits (làm vỡ OMML).
 */
const NARY = /\\(?:iiint|iint|oint|int|sum|prod|bigcup|bigcap)(?![A-Za-z])/g;
const STOP_COMMANDS = /^\\(?:le|leq|ge|geq|ne|neq|approx|equiv|Rightarrow|Leftrightarrow|Longrightarrow|iff|implies|quad|qquad|right|end)(?![A-Za-z])/;
const readGroup = (tex: string, at: number): number => {
  if (tex[at] === '{') {
    let depth = 0;
    for (let i = at; i < tex.length; i++) {
      if (tex[i] === '\\') { i++; continue; }
      if (tex[i] === '{') depth++;
      else if (tex[i] === '}' && --depth === 0) return i + 1;
    }
    return tex.length;
  }
  if (tex[at] === '\\') { const m = /^\\(?:[A-Za-z]+|.)/.exec(tex.slice(at)); return at + (m ? m[0].length : 1); }
  return at + 1;
};
export const braceNaryOperands = (input: string): string => {
  let tex = input.replace(/\\(?:displaystyle|textstyle|limits|nolimits)(?![A-Za-z])\s*/g, '');
  NARY.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = NARY.exec(tex)) !== null) {
    let i = match.index + match[0].length;
    for (let k = 0; k < 2; k++) {
      while (tex[i] === ' ') i++;
      if (tex[i] === '_' || tex[i] === '^') { i++; while (tex[i] === ' ') i++; i = readGroup(tex, i); }
    }
    while (tex[i] === ' ') i++;
    const start = i;
    let depth = 0;
    let end = start;
    for (; end < tex.length; end++) {
      const ch = tex[end];
      if (ch === '\\') {
        if (depth === 0 && STOP_COMMANDS.test(tex.slice(end))) break;
        if (tex[end + 1] === '\\' && depth === 0) break;
        end++; continue;
      }
      if (ch === '{' || ch === '(' || ch === '[') depth++;
      else if (ch === '}' || ch === ')' || ch === ']') { if (depth === 0) break; depth--; }
      else if (depth === 0 && /[=<>,;&]/.test(ch)) break;
    }
    let stop = end;
    while (stop > start && tex[stop - 1] === ' ') stop--;
    if (stop <= start) continue;
    const body = tex.slice(start, stop);
    // KaTeX bỏ ngoặc của nhóm một phần tử ({k} → <mi>), nên chèn nhóm rỗng {} để luôn ra <mrow>.
    const inner = body.startsWith('{') && readGroup(body, 0) === body.length ? body.slice(1, -1) : body;
    if (inner.startsWith('{}')) continue;
    tex = `${tex.slice(0, start)}{{}${inner}}${tex.slice(stop)}`;
    NARY.lastIndex = start + 1;
  }
  return tex;
};
