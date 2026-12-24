import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { beforeAll, describe, expect, it } from 'vitest';
import { mathLos } from '../../ssm/loCatalog';
import type { ClassAssignment, ClassSubmission } from '../../ssm/loClassScores';
import { buildLoHistory, type LoHistoryRow } from '../../ssm/loHistory';
import { competenciesByGrade } from './framework';
import {
  buildClassPortfolioZip, fillPortfolioFile, fillSheetXml, portfolioCells, portfolioFileName, portfolioTemplate,
  type ClassPortfolioInput, type PortfolioFileInput,
} from './classPortfolioExport';

let template: ArrayBuffer;
beforeAll(async () => {
  const buf = await readFile('public/mau/ho-so-nang-luc-toan-thpt.xlsx');
  template = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
});

const lo = (code: string, periods: LoHistoryRow['periods'], best: LoHistoryRow['best']): LoHistoryRow =>
  ({ loCode: `LO_DIS_TO_${code}`, description: '', lessons: [], periods, best, count: 1 });
const row11 = (ma: string) => portfolioTemplate.lop[11].dong.find(r => r.ma === ma)!;

// Học sinh hư cấu.
const input = (patch: Partial<PortfolioFileInput> = {}): PortfolioFileInput => ({
  name: 'Học sinh <A> & B', code: '0012345', grade: 11, className: '11 Thử', teacherName: 'Giáo viên A',
  scope: { academicYear: 2026 }, today: '2026-12-22', entries: {}, history: [], exams: [], ...patch,
});
const open = async (patch: Partial<PortfolioFileInput> = {}) => {
  const { bytes, unplaced } = await fillPortfolioFile(template, input(patch));
  const book = XLSX.read(bytes, { type: 'array', cellFormula: true });
  return { bytes, unplaced, book, at: (tab: string, ref: string) => book.Sheets[tab][ref]?.v };
};

describe('mẫu hồ sơ', () => {
  it('vị trí ô khớp file Excel, đủ tiêu chí của ba khối', async () => {
    const book = XLSX.read(template, { type: 'array' });
    expect(book.SheetNames).toEqual(Object.keys(portfolioTemplate.tep));
    for (const grade of [10, 11, 12] as const) {
      const rows = portfolioTemplate.lop[grade].dong;
      expect(rows.flatMap(r => r.los).sort()).toEqual(mathLos(grade).map(l => l.loCode).sort());
      for (const r of rows) {
        expect(book.Sheets[`Lớp ${grade}`][`A${r.hang}`].v).toBe(r.ten);
        for (const code of r.los) expect(book.Sheets['Tiêu chí SSM'][`O${portfolioTemplate.tieuChi[code]}`].v).toBe(code);
      }
      const ids = new Set(competenciesByGrade(grade).map(c => c.id));
      expect(rows.filter(r => r.id && !ids.has(r.id))).toEqual([]);
    }
  });
});

describe('điền một hồ sơ', () => {
  it('ghi đúng ô, giữ mã có số 0 đầu và ký tự đặc biệt', async () => {
    const r = row11('11.01');
    const { at, unplaced } = await open({
      entries: { [r.id!]: { selfLevel: 'Tốt', teacherLevel: 'Đạt yêu cầu', goal: 'Làm 5 < 8 câu', plan: 'Dòng 1\nDòng 2', timeframe: 'tháng 1/2027', difficulty: 'x', progress: 'Đang thực hiện', teacherComment: 'Tốt & đều' } },
      exams: [{ label: 'Khảo sát đầu năm', score: 6.5 }, { label: 'Giữa học kì I', score: 7.5 }, { label: 'Cuối học kì I', score: 8 }, { label: 'Giữa học kì II', score: 8.5 }, { label: 'Cuối học kì II', score: 9 }, { label: 'Quý 1', score: 90 }],
    });
    expect(unplaced).toEqual([]);
    expect(['B3', 'B4', 'B5', 'C8', 'C9', 'C10', 'B8'].map(c => at('Tổng quan', c)))
      .toEqual(['Học sinh <A> & B', '0012345', 'Ngày 22/12/2026', '2026–2027', '11 Thử', 'Giáo viên A', undefined]);
    expect('GJKLMNOP'.split('').map(c => at('Lớp 11', `${c}${r.hang}`)))
      .toEqual(['Tốt', 'Đạt yêu cầu', 'Làm 5 < 8 câu', 'Dòng 1\nDòng 2', 'Tháng 1', 'x', 'Đang thực hiện', 'Tốt & đều']);
    expect(at('Tổng quan', 'C15')).toBe(1);
    expect(at('Tổng quan', 'C17')).toBe(10);
    expect([4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => at('Điểm theo dõi', `C${n}`))).toEqual([6.5, 7.5, undefined, 8, undefined, undefined, 8.5, undefined, 9]);
  });

  it('tính sẵn gợi ý theo trung bình các tiêu chí và vẫn giữ công thức', async () => {
    const r = portfolioTemplate.lop[11].dong.find(x => x.los.length === 2)!;
    const [a, b] = r.los.map(code => code.slice(-5));
    const { at, book } = await open({ history: [lo(a, {}, 4), lo(b, {}, 2.5)] });
    expect(at('Lớp 11', `H${r.hang}`)).toBe('Tốt');
    expect(at('Lớp 11', `I${r.hang}`)).toBe(`Đã có điểm 2/2 tiêu chí. Thấp nhất: ${r.nganLo[1]} (2,5)`);
    expect(at('Lớp 11', `R${r.hang}`)).toBe(3.25);
    expect(book.Sheets['Lớp 11'][`H${r.hang}`].f).toContain('Hướng dẫn');
    // Bài ngoài đợt vẫn vào điểm cao nhất, công thức còn tính lại được khi sửa điểm.
    const n = portfolioTemplate.tieuChi[r.los[0]];
    expect(book.Sheets['Tiêu chí SSM'][`N${n}`].f).toBe(`MAX(F${n}:M${n},4)`);
  });

  it('chưa có điểm: đợt đã tới ghi N, đợt chưa tới để trống, ngoài đợt giữ dấu —', async () => {
    const first = mathLos(11)[0];
    const { at } = await open();
    const n = portfolioTemplate.tieuChi[first.loCode];
    for (const [key, { cot }] of Object.entries(portfolioTemplate.dot)) {
      const want = !(first.periods as readonly string[]).includes(key) ? '—' : ['F1', 'IA1', 'F2', 'SE1'].includes(key) ? 'N' : undefined;
      expect(at('Tiêu chí SSM', `${cot}${n}`), key).toBe(want);
    }
    expect(at('Lớp 11', `H${row11('11.01').hang}`)).toBe('Chưa đủ dữ liệu');
    expect(at('Lớp 11', `I${row11('11.01').hang}`)).toBe('Chưa có điểm tiêu chí');
  });

  it('ưu tiên ba nội dung thấp nhất, bỏ nội dung đã từ mức Tốt', () => {
    const [x, y, z] = portfolioTemplate.lop[11].dong.filter(r => r.los.length);
    const all = (r: typeof x, best: number) => r.los.map(code => lo(code.slice(-5), {}, best as LoHistoryRow['best']));
    const { cells } = portfolioCells(input({ history: [...all(x, 2.5), ...all(y, 1), ...all(z, 3)] }));
    expect([21, 22, 23].map(r => cells['Tổng quan'][`C${r}`])).toEqual([{ v: y.ten }, { v: x.ten }, undefined]);
  });

  it('mức theo tiêu chí chỉ lấy khi chọn đợt', () => {
    const code = mathLos(11)[0].loCode, n = portfolioTemplate.tieuChi[code];
    const entries = { [code]: { selfLevel: 'Tốt', teacherLevel: 'Xuất sắc' } } as const;
    expect(portfolioCells(input({ entries })).cells['Tiêu chí SSM'][`P${n}`]).toBeUndefined();
    const { cells } = portfolioCells(input({ entries, scope: { academicYear: 2026, period: 'SE1' } }));
    expect([cells['Tiêu chí SSM'][`P${n}`], cells['Tiêu chí SSM'][`Q${n}`]]).toEqual(['Tốt', 'Xuất sắc']);
    expect(cells['Tổng quan'].B5).toBe('SE1 · Cuối kì I');
  });

  it('nội dung không có dòng trong mẫu thì báo, không bỏ im lặng', () => {
    const placed = new Set(portfolioTemplate.lop[12].dong.map(r => r.id));
    const lost = competenciesByGrade(12).filter(c => !placed.has(c.id));
    expect(lost.length).toBeGreaterThan(0);
    const { unplaced } = portfolioCells(input({ grade: 12, entries: { [lost[0].id]: { goal: 'Ôn lại' } } }));
    expect(unplaced).toEqual([lost[0].topic]);
  });

  it('chữ dài thì dòng cao lên', () => {
    const r = row11('11.01');
    const { heights } = portfolioCells(input({ entries: { [r.id!]: { goal: 'a '.repeat(250) } } }));
    expect(heights['Lớp 11'][r.hang]).toBeGreaterThan(r.cao);
  });

  it('mẫu đổi mà thiếu ô thì dừng với lỗi rõ', () => {
    expect(() => fillSheetXml('<row r="1"><c r="A1" s="2"/></row>', { Z9: 'x' })).toThrow('Z9');
  });
});

describe('ZIP cả lớp', () => {
  const run = (patch: Partial<ClassPortfolioInput> = {}) => buildClassPortfolioZip({
    ...input(), template, students: [{ id: 'a', name: 'An', code: 'HS1' }, { id: 'b', name: 'Bình', code: 'HS2' }],
    loadEntries: async () => ({}), historyOf: () => [], examsOf: () => [], examYear: 2026, ...patch,
  });
  const names = async (bytes: Uint8Array) => Object.values((await JSZip.loadAsync(bytes)).files).filter(f => !f.dir).map(f => f.name).sort();

  it('mỗi em một file trong thư mục lớp, không có gì cần xem lại thì không kèm ghi chú', async () => {
    const out = await run();
    expect(await names(out.bytes)).toEqual(['11 Thử/HS1 - An.xlsx', '11 Thử/HS2 - Bình.xlsx']);
    expect(out).toMatchObject({ made: 2, notes: [] });
  });

  it('em lỗi, thiếu mã, trùng mã được ghi rõ; các em khác vẫn có file của mình', async () => {
    const students = [{ id: 'a', name: 'An', code: '' }, { id: 'b', name: 'Bình', code: 'HS2' }, { id: 'c', name: 'Bình', code: 'HS2' }, { id: 'd', name: 'Dũng', code: 'HS4' }];
    const out = await run({ students, loadEntries: async id => { if (id === 'd') throw new Error('Mất mạng.'); return { [row11('11.01').id!]: { goal: `Của ${id}` } }; } });
    expect(await names(out.bytes)).toEqual(['11 Thử/HS2 - Bình (2).xlsx', '11 Thử/HS2 - Bình.xlsx', '11 Thử/Thiếu mã - An.xlsx', 'Cần xem lại.txt']);
    expect(out.made).toBe(3);
    expect(out.notes.join('\n')).toMatch(/An: chưa có mã[\s\S]*Bình: mã HS2 trùng[\s\S]*Dũng: CHƯA CÓ FILE\. Mất mạng\./);
    const zip = await JSZip.loadAsync(out.bytes);
    const goal = async (f: string) => XLSX.read(await zip.file(`11 Thử/${f}`)!.async('uint8array')).Sheets['Lớp 11'][`K${row11('11.01').hang}`].v;
    expect([await goal('Thiếu mã - An.xlsx'), await goal('HS2 - Bình.xlsx'), await goal('HS2 - Bình (2).xlsx')]).toEqual(['Của a', 'Của b', 'Của c']);
  });

  it('sổ điểm của năm khác thì để trống điểm theo dõi và ghi lưu ý', async () => {
    const mark = async (academicYear: number) => {
      const out = await run({ scope: { academicYear, period: 'SE1' }, examsOf: () => [{ label: 'Cuối học kì I', score: 8.5 }] });
      const sheet = XLSX.read(await (await JSZip.loadAsync(out.bytes)).file('11 Thử/HS1 - An.xlsx')!.async('uint8array')).Sheets['Điểm theo dõi'];
      return { hit: Object.values(sheet).some(c => (c as XLSX.CellObject)?.v === 8.5), notes: out.notes.join('\n') };
    };
    expect(await mark(2026)).toEqual({ hit: true, notes: '' });
    const old = await mark(2025);
    expect(old.hit).toBe(false);
    expect(old.notes).toContain('Sổ điểm trên web là của năm học 2026–2027');
  });

  it('chỉ đếm bài lệch điểm của năm học đang xuất', async () => {
    const lech = (id: string, day: string) => ({ id, studentId: 'a', assignmentId: id, createdAt: day, status: 'graded',
      grade: { teacherApproved: true, score: 1, maxScore: 4, questionResults: [{ questionNumber: '1', score: 4, maxScore: 4 }] } }) as unknown as ClassSubmission;
    const subs = [lech('x', '2025-09-10'), lech('y', '2026-09-10')];
    const bai = subs.map(s => ({ id: s.id!, title: `Bài ${s.id}`, dueAt: s.createdAt, createdAt: s.createdAt })) as unknown as ClassAssignment[];
    const out = await run({ students: [{ id: 'a', name: 'An', code: 'HS1' }],
      historyOf: (_, pending) => buildLoHistory(11, subs, bai, 2026, '2026-12-22', undefined, undefined, pending) });
    expect(out.notes).toEqual(['An: 1 bài có điểm từng câu không khớp điểm tổng nên chưa tính vào tiêu chí.']);
  });

  it('tên file bỏ ký tự cấm', () => {
    expect(portfolioFileName({ code: 'HS/1', name: ' Lê: An ' }, new Set())).toBe('HS 1 - Lê An.xlsx');
  });
});
