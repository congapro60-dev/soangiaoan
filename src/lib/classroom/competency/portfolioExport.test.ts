import { describe, expect, it } from 'vitest';
import { buildPortfolioLoRequests, portfolioMarks, buildPortfolioExportRequests, type PortfolioMark } from './portfolioExport';


// Ảnh cột A rút gọn của file mẫu: có mốc khối + area + header + chủ đề (trùng chủ đề giữa 2 khối để thử gate).
const columnA = [
  'Mã học sinh:',          // 0
  'Họ và tên:',            // 1
  'Học sinh tự bôi vàng…', // 2
  'Lớp 10',                // 3
  'Đại số',                // 4
  'Nội dung',              // 5
  'Hàm số bậc hai',        // 6
  'Hình học',              // 7
  'Nội dung',              // 8
  'Vectơ và các phép toán',// 9
  'Lớp 11',                // 10
  'Đại số và Giải tích',   // 11
  'Nội dung',              // 12
  'Vectơ và các phép toán',// 13  (trùng tên, thuộc khối 11 — không được khớp khi xuất khối 10)
];

const marks: PortfolioMark[] = [
  { topic: 'Hàm số bậc hai', selfLevel: 'Xuất sắc' },
  { topic: 'Vectơ và các phép toán', selfLevel: 'Đạt yêu cầu' },
];

describe('buildPortfolioExportRequests', () => {
  it('điền Mã HS + Họ tên vào B1/B2, chú thích màu vào ô hướng dẫn', () => {
    const { requests } = buildPortfolioExportRequests({ sheetId: 7, columnA, grade: 10, studentCode: 'S001', studentName: 'Trần A', marks: [] });
    const cells = requests.map(r => (r as any).updateCells).filter(Boolean);
    expect(cells).toHaveLength(3);
    expect(cells[2].rows[0].values[0].note).toMatch(/Nền vàng: HS tự đánh giá/);
    expect(cells[0].range).toMatchObject({ sheetId: 7, startRowIndex: 0, startColumnIndex: 1, endColumnIndex: 2 });
    expect(cells[0].rows[0].values[0].userEnteredValue.stringValue).toBe('S001');
    expect(cells[1].rows[0].values[0].userEnteredValue.stringValue).toBe('Trần A');
  });

  it('mức HS: bôi vàng đúng ô, đúng cột theo thứ tự Xuất sắc/Tốt/Đạt/Chưa đạt', () => {
    const { requests, matched } = buildPortfolioExportRequests({ sheetId: 7, columnA, grade: 10, studentCode: 'S1', studentName: 'A', marks });
    const paints = requests.map(r => (r as any).repeatCell).filter(Boolean);
    // Hàm số bậc hai (dòng 6) -> Xuất sắc = cột 2; Vectơ (dòng 9, khối 10) -> Đạt yêu cầu = cột 4.
    expect(paints).toHaveLength(2);
    expect(paints[0].range).toMatchObject({ startRowIndex: 6, endRowIndex: 7, startColumnIndex: 2, endColumnIndex: 3 });
    expect(paints[0].cell.userEnteredFormat.backgroundColor).toEqual({ red: 1, green: 1, blue: 0 });
    expect(paints[1].range).toMatchObject({ startRowIndex: 9, startColumnIndex: 4, endColumnIndex: 5 });
    expect(matched).toEqual(['Hàm số bậc hai', 'Vectơ và các phép toán']);
  });

  it('chỉ khớp trong đúng khối — chủ đề trùng ở khối khác không bị bôi', () => {
    const { requests } = buildPortfolioExportRequests({
      sheetId: 7, columnA, grade: 11, studentCode: 'S1', studentName: 'A',
      marks: [{ topic: 'Vectơ và các phép toán', selfLevel: 'Tốt' }],
    });
    const paints = requests.map(r => (r as any).repeatCell).filter(Boolean);
    expect(paints).toHaveLength(1);
    expect(paints[0].range.startRowIndex).toBe(13); // dòng khối 11, không phải 9
    expect(paints[0].range.startColumnIndex).toBe(3); // Tốt = cột 3
  });

  it('chủ đề không có trong file mẫu -> báo unmatched, không sinh lệnh bôi', () => {
    const { unmatched, requests } = buildPortfolioExportRequests({
      sheetId: 7, columnA, grade: 10, studentCode: 'S1', studentName: 'A',
      marks: [{ topic: 'Chủ đề lạ', selfLevel: 'Tốt' }],
    });
    expect(unmatched).toEqual(['Chủ đề lạ']);
    expect(requests.filter(r => (r as any).repeatCell)).toHaveLength(0);
  });
});

// Cột A giống file mẫu thật: khối 10 chỉ có 8 năng lực gốc.
const templateA = [
  'Mã học sinh:', 'Họ và tên:', 'Học sinh tự bôi vàng…',
  'Lớp 10',
  'Đại số', 'Nội dung', 'Tập hợp và mệnh đề', 'Phép toán trên tập hợp', 'Bất phương trình bậc nhất hai ẩn', 'Hàm số bậc hai',
  'Hình học', 'Nội dung', 'Hệ thức lượng trong tam giác', 'Vectơ và các phép toán',
  'Thống kê - Xác suất', 'Nội dung', 'Số gần đúng và sai số', 'Xác suất cổ điển',
  'Lớp 11', 'Đại số và Giải tích', 'Nội dung', 'Hàm số lượng giác và phương trình lượng giác',
];

describe('mức GV + kế hoạch', () => {
  const run = (mark: PortfolioMark, months: string[] = []) =>
    buildPortfolioExportRequests({ sheetId: 7, columnA, grade: 10, studentCode: 'S1', studentName: 'A', marks: [mark], months }).requests;

  it('GV khác mức HS: ô GV nền xanh; trùng mức: giữ vàng, thêm viền xanh', () => {
    const differ = run({ topic: 'Hàm số bậc hai', selfLevel: 'Tốt', teacherLevel: 'Đạt yêu cầu' }).map(r => (r as any).repeatCell).filter(Boolean);
    expect(differ).toHaveLength(2);
    expect(differ[1].range.startColumnIndex).toBe(4);
    expect(differ[1].cell.userEnteredFormat.backgroundColor).not.toEqual({ red: 1, green: 1, blue: 0 });
    const same = run({ topic: 'Hàm số bậc hai', selfLevel: 'Tốt', teacherLevel: 'Tốt' }).map(r => (r as any).repeatCell).filter(Boolean);
    expect(same[1].fields).toBe('userEnteredFormat.borders');
    expect(same[1].range.startColumnIndex).toBe(3);
  });

  it('điền cột G..L theo thứ tự Mục tiêu/Phương án/Thời gian/Khó khăn/Tiến độ/Ý kiến GV; ô trống để nguyên', () => {
    const requests = run({ topic: 'Hàm số bậc hai', goal: 'Đạt Tốt', timeframe: 'tháng 11/2026', progress: 'Đang thực hiện', teacherComment: 'Cố lên' }, ['tháng 8/2026', 'tháng 11/2026']);
    const plan = requests.map(r => (r as any).updateCells).filter(Boolean).find((c: any) => c.range.startColumnIndex === 6);
    expect(plan.range).toMatchObject({ startRowIndex: 6, startColumnIndex: 6, endColumnIndex: 12 });
    expect(plan.rows[0].values.map((v: any) => v.userEnteredValue?.stringValue ?? null))
      .toEqual(['Đạt Tốt', null, 'tháng 11/2026', null, 'Đang thực hiện', 'Cố lên']);
    const validation = requests.map(r => (r as any).setDataValidation).filter(Boolean)[0];
    expect(validation.range).toMatchObject({ startRowIndex: 6, startColumnIndex: 8 });
    expect(validation.rule.condition.values.map((v: any) => v.userEnteredValue)).toEqual(['tháng 8/2026', 'tháng 11/2026']);
  });
});

it('giữ nguyên dòng mẫu, đặt chủ đề bổ sung trong phụ lục', () => {
  const { requests, unmatched } = buildPortfolioExportRequests({sheetId:3, columnA:templateA, grade:10,
    studentCode:'A', studentName:'HS',marks:[{topic:'Ba đường conic',selfLevel:'Tốt'}]});
  expect(requests.some(r => 'insertDimension' in r)).toBe(false);
  const tab = buildPortfolioLoRequests(7, {grade:10,scope:{academicYear:2026},history:[],entries:{},extraTopics:unmatched});
  expect(JSON.stringify(tab)).toContain('Chủ đề bổ sung');
});

describe('Đánh giá năng lực SSM', () => {
  it('đủ 56 LO độc lập, không suy điểm từ mức của nhóm, không gắn LO lớp 11 vào ôn tập lớp 12', () => {
    const ids = new Set<string>();
    for (const grade of [10, 11, 12] as const) {
      const requests = buildPortfolioLoRequests(17, { grade, scope: { academicYear: 2025, period: 'F2' },
        entries: { 'g12-khao-sat-ham-so': { selfLevel: 'Tốt' }, LO_DIS_TO_34383: { selfLevel: 'Đạt yêu cầu' } },
        history: [{ loCode: 'LO_DIS_TO_34383', description: '', lessons: [], periods: { F2: 0, SE1: 2 }, best: 2, count: 2 }],
      });
      expect(requests[0]).toMatchObject({ addSheet: { properties: { sheetId: 17, title: 'Đánh giá năng lực SSM' } } });
      if (!('updateCells' in requests[1])) throw new Error('Thiếu lệnh ghi tiêu chí');
      const rows = requests[1].updateCells!.rows.map(row => row.values.map(c => c.userEnteredValue.stringValue ?? c.userEnteredValue.numberValue));
      for (const row of rows) {
        if (String(row[4]).startsWith('LO_')) ids.add(String(row[4]));
      }
      if (grade === 12) {
        const slope = rows.find(row => row[4] === 'LO_DIS_TO_34383')!;
        expect(slope[1]).toContain('Bài 1. Tính đơn điệu và cực trị của hàm số · Chưa có dữ liệu riêng cho bài này');
        expect(slope[1]).toContain('Bài 5. Ứng dụng đạo hàm');
        expect(slope.slice(8, 10)).toEqual(['Đạt yêu cầu', '']);
        expect(slope.slice(12, 14)).toEqual([0, 2]);
        expect(rows.find(row => row[4] === 'LO_DIS_TO_34384')?.slice(8, 10)).toEqual(['', '']);
        expect(rows.filter(row => row[1] === 'Ôn tập')).toHaveLength(2);
      }
    }
    expect(ids.size).toBe(56);
    expect(ids.has('LO_DIS_TO_34764')).toBe(true);
  });
  it('xuất mức đã lưu, để trống khi chưa chốt', () => {
    expect(portfolioMarks(12, {})).toEqual([]);
    const marks = portfolioMarks(12, { 'g12-khao-sat-ham-so': { selfLevel: 'Tốt' } });
    expect(marks[0].teacherLevel).toBeUndefined();
  });
});
