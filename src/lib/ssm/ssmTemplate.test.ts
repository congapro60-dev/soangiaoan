import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { readCommentWorkbook, fillCommentWorkbook, readLoWorkbook, fillLoWorkbook } from './loWorkbook';

const students = ['01', '02', '03'].map(code => ({ code }));
const scope = { className: 'Lớp thử', academicYear: 2026, students };
const quarter = { ...scope, quarter: 2 };
const score = { ...scope, period: 'SE1' as const, loCodes: ['LO_DIS_TO_34383'] };
const sheet = 'xl/worksheets/sheet1.xml';

const sample = async (comments = true, edit = (s: string) => s) => {
  const zip = new JSZip();
  const label = comments ? 'lớp học' : 'lớp';
  const values = [
    comments ? ['Tên quarter: Quarter 2', 'Mã quarter: quarter2'] : ['Tên bài đánh giá: SE1'],
    ['Tên môn học: VN TOÁN', 'Mã môn học: TO'],
    [`Tên ${label}: Lớp thử`, `Mã ${label}: 2627_TEST`],
    ['Mã học sinh', 'Tên học sinh', 'Giới tính', ...(comments
      ? ['Điểm trung bình môn', 'Nhận xét môn học', 'Kết quả tải dữ liệu'] : [])],
    ...comments ? [] : [[], ['', '', '', 'LO_DIS_TO_34383: Đồng biến']],
  ];
  const headers = values.map((row, i) => row.map((v, j) =>
    `<c r="${'ABCDEF'[j]}${i + 1}" t="inlineStr"><is><t>${v}</t></is></c>`).join('')).join('');
  const rows = students.map(({ code }, i) => {
    const r = i + values.length + 1;
    const d = comments ? ['<v>0</v>', '<v>3.25</v>', '<f>1+2</f><v>3</v>'][i] : i === 0 ? '<v>N</v>' : '';
    const e = ['<f>1+2</f>', '', '<v>Giữ</v>'][i];
    return `<c r="A${r}" t="str"><v>${code}</v></c><c r="D${r}">${d}</c><c r="E${r}" s="11">${e}</c>`;
  });
  zip.file(sheet, edit(`<worksheet><sheetData>${headers}${rows.join('')}</sheetData></worksheet>`));
  return zip.generateAsync({ type: 'uint8array' });
};

describe('mẫu SSM VN Toán', () => {
  const comments = students.map(({ code }) => ({ code, approved: true, text: '=Mẫu $& <x>' }));
  it('đọc đúng ô số D và chỉ sửa E trống của mã đã duyệt', async () => {
    const file = await sample();
    expect((await readCommentWorkbook(file, quarter)).map(r => r.average)).toEqual([0, 3.25, null]);
    const out = await fillCommentWorkbook(file, { ...quarter, comments: [...comments].reverse() });
    expect([out.written, out.preserved]).toEqual([1, 2]);
    const xml = await (await JSZip.loadAsync(out.bytes)).file(sheet)!.async('string');
    expect(xml).toContain('<c r="E6" s="11" t="inlineStr"><is><t xml:space="preserve">=Mẫu $&amp; &lt;x&gt;');
    expect(xml).toContain('<c r="E5" s="11"><f>1+2</f></c>');
    expect(xml).toContain('<c r="E7" s="11"><v>Giữ</v></c>');
    const partial = comments.map(c => ({ ...c, approved: c.code !== '02' }));
    expect((await fillCommentWorkbook(file, { ...quarter, comments: partial })).written).toBe(0);
  });
  it('loại ô trống, số ngoài thang và số dạng chữ', async () => {
    const file = await sample(true, s => s.replace('<v>0</v>', '').replace('3.25','4.5')
      .replace('<c r="D7"><f>1+2</f>', '<c r="D7" t="str">'));
    expect((await readCommentWorkbook(file, quarter)).map(r => r.average)).toEqual([null, null, null]);
  });
  it('chặn nhầm quý, năm, lớp, mã trùng hoặc thiếu', async () => {
    const file = await sample();
    for (const change of [{ quarter: 3 }, { academicYear: 2025 }, { className: 'Khác' },
      { students: students.slice(1) }, { students: [...students, students[0]] }])
      await expect(readCommentWorkbook(file, { ...quarter, ...change })).rejects.toThrow();
    await expect(fillCommentWorkbook(file, { ...quarter, comments: [...comments, comments[0]] })).rejects.toThrow();
    await expect(readCommentWorkbook(await sample(true, s => s.replace('>02<', '>01<')), quarter)).rejects.toThrow();
  });
  it('chặn sai đợt hoặc sai LO, giữ N', async () => {
    const file = await sample(false);
    await expect(readLoWorkbook(file, { ...score, period: 'F2' })).rejects.toThrow(/đợt/);
    await expect(readLoWorkbook(file, { ...score, loCodes: ['LO_DIS_TO_34384'] })).rejects.toThrow(/tiêu chí/);
    const result = await fillLoWorkbook(file, new Map([['01', new Map([[score.loCodes[0], 4 as const]])]]), score);
    expect(result.written).toBe(0);
    expect(result.sheetXml).toContain('<v>N</v>');
  });
});
