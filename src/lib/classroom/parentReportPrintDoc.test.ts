import { describe, expect, it } from 'vitest';
import { buildParentReportPrintDoc, keyTakeaways, parentReportFileName } from './parentReportPrintDoc';
import type { ParentSafeReport } from './parentSafeReport';

const report: ParentSafeReport = {
  studentId: 'student-1',
  studentName: 'Nguyễn Minh An',
  className: '11 Columbus',
  results: [
    { assignmentId: 'a1', title: 'Hàm số', status: 'official', score: 8, maxScore: 10 },
    { assignmentId: 'a2', title: 'Xác suất', status: 'pending', score: null, maxScore: null },
  ],
  officialCount: 1,
  officialAveragePercent: 80,
  pendingCount: 1,
  missingCount: 0,
  strengths: ['Hàm số'],
  areasToPractice: ['Xác suất'],
  progress: { trend: 'up', firstPercent: 60, latestPercent: 80 },
  overallSummary: 'Con học rất tốt, tiếp tục phát huy.',
  parentActions: ['Hỏi con mỗi ngày'],
  teacherActions: ['Giao bài luyện đúng phần yếu'],
};

describe('buildParentReportPrintDoc', () => {
  it('mục Điểm mạnh không báo thiếu bài khi con chỉ giảm gần đây, xưng hô theo người đọc', () => {
    const input = { report: { ...report, strengths: [], areasToPractice: [], parentActions: [] }, studentName: '', className: '12', loHistory: [{
      loCode: 'LO_DIS_TO_34383', lessons: ['Bài 1'], description: 'Đơn điệu', count: 2, periods: { SE1: 4 as const }, best: 4 as const,
      family: { best: 4 as const, questions: 4, periods: { SE1: 4 as const } }, latest: { day: '2026-12-14', mark: 2, questions: 4 },
      lessonEvidence: [{ lesson: 'Bài 1', questions: 8, earned: 7, possible: 10 }] }] };
    expect(buildParentReportPrintDoc(input, 'web')).toContain('Có bài con từng làm tốt, nhưng gần đây chưa giữ được mức đó.');
    expect(buildParentReportPrintDoc(input, 'web', 'student')).toContain('Có bài em từng làm tốt, nhưng gần đây chưa giữ được mức đó.');
    expect(buildParentReportPrintDoc(input, 'web')).not.toContain('Cần thêm bài làm để xác định');
  });

  it.each(['web', 'print'] as const)('ẩn mục rỗng khi đã có bản đồ bài học trên %s', variant => {
    const input = { report: { ...report, strengths: [], areasToPractice: [] }, studentName: '', className: '12' };
    const history = [{ loCode: 'LO_DIS_TO_34383', lessons: ['Bài 1'], description: 'Đơn điệu',
      count: 1, periods: {}, best: 3 as const, lessonEvidence: [{ lesson: 'Bài 1', questions: 4, earned: 9, possible: 10 }] }];
    const html = buildParentReportPrintDoc({ ...input, loHistory: history }, variant);
    expect(html).toContain('Kết quả và tiến bộ theo bài học');
    expect(html).not.toContain('Điểm mạnh &amp; phần cần rèn');
    expect(html).not.toContain('Chưa đủ bằng chứng chính thức.');
    expect(html).not.toContain('Chưa có nội dung cần rèn được xác nhận.');
    expect(buildParentReportPrintDoc(input, variant)).toContain('Điểm mạnh &amp; phần cần rèn');
    expect(buildParentReportPrintDoc({ ...input, loHistory: history, report }, variant)).toContain('Điểm mạnh &amp; phần cần rèn');
  });

  it.each(['web', 'print'] as const)('hiện đúng tiêu chí và mốc trên bản %s, giữ cả điểm 0 và thoát HTML', variant => {
    const html = buildParentReportPrintDoc({
      report, studentName: 'An', className: '12', loHistoryThrough: '2026-12-31',
      loHistory: [{ loCode: 'LO_DIS_TO_34383', description: 'Đồng biến <script>', lessons: ['Bài 1'],
        family:{questions:4,periods:{ F1: 0, SE1: 3 },best:3},periods: { F1: 0, SE1: 3 }, best: 3, count: 2 }],
    }, variant);
    expect(html).toContain('LO_DIS_TO_34383');
    expect(html).toContain('Tính đơn điệu và cực trị của hàm số');
    expect(html).toContain('Chưa có dữ liệu riêng cho bài này');
    expect(html).toContain('Chưa có dữ liệu bài gần nhất');
    expect(html).toContain('Đồng biến &lt;script&gt;');
    expect(html).toContain('31/12/2026');
    const card = html.split('class="lm-card ')[1];
    expect(card).toContain('Q2 · 3/4');
    expect(card).toContain('Mức cao nhất tăng 3 điểm so với Q1');
    expect(card).toContain('Đầu kì I 0');
    expect(card).toContain('Cuối kì I 3');
    expect(card).toContain('Chưa có điểm');
    expect(html).toContain('đối chiếu dấu của đạo hàm');
    expect(html).toContain('Luyện tập');
    expect(html).not.toContain('Tiến bộ theo tiêu chí SSM');
    expect(html).not.toContain('Q3 · F3');
  });

  it.each(['web', 'print'] as const)('giữ mức hiểu bài và gắn đúng tiêu chí dưới tên bài trên %s', variant => {
    const html = buildParentReportPrintDoc({report, studentName:'An', className:'12',
      requirements:[{id:'T12.01',level:'vung',percent:90,evidence:4,note:'Đã biết xét dấu.'}],
      loHistory:[{loCode:'LO_DIS_TO_34383',lessons:['Bài 1','Bài 5'],description:'Tính đơn điệu',count:1,best:1,family:{questions:4,best:1,periods:{F1:1}},periods:{F1:1}}]
    },variant);
    const first = html.split('class="lm-card ')[1];
    expect(first).toContain('Tính đơn điệu và cực trị của hàm số');
    expect(first).toContain('Đã nắm chắc kiến thức');
    expect(first).toContain('Q1 · 1/4');
    expect(first).toContain('Điểm chung của Bài 1 và Bài 5');
    expect(html.split('class="lm-card ')[2]).toContain('Q1 · 1/4');
    expect(first).toContain('90%');
    expect(first).toContain('LO_DIS_TO_34383');
    expect(first).toContain('LO_DIS_TO_34384');
    expect(first).not.toContain('LO_DIS_TO_34385');
  });

  it('vẫn hiện hoạt động không có số bài và phân biệt điểm mới với mức cao nhất năm', () => {
    const html = buildParentReportPrintDoc({report,studentName:'An',className:'11',
      loHistory:[{loCode:'LO_DIS_TO_34764',lessons:['Hoạt động thực hành và trải nghiệm'],description:'Thực hành',count:2,best:3,family:{questions:4,best:3,periods:{IA1:3,F2:'N',SE1:2.5}},periods:{IA1:3,F2:'N',SE1:2.5}}]
    },'web');
    expect(html).toContain('Q2 · 2,5/4');
    expect(html).toContain('Mức cao nhất giảm 0,5 điểm so với Q1');
    expect(html).toContain('Cao nhất năm 3/4');
    expect(html).not.toContain('F2 0');
  });

  it('bản cũ không suy số câu từ số lượt, không gán điểm cao nhất cho gia đình', () => {
    const html = buildParentReportPrintDoc({report, studentName:'',className:'12',loHistory:[{
      loCode:'LO_DIS_TO_34383',lessons:['Bài 1'],description:'Hàm số',count:9,best:4,periods:{F1:4}
    }]}, 'web');
    expect(html).toContain('Chưa rõ số câu, chưa kết luận');
    expect(html).not.toContain('4/4');
  });

  it('điểm ngoài đợt chỉ hiện là điểm cao nhất năm, kể cả điểm 0', () => {
    const html = buildParentReportPrintDoc({report,studentName:'An',className:'12',
      loHistory:[{loCode:'LO_DIS_TO_34383',lessons:['Bài 1'],description:'Đơn điệu',count:1,best:0,family:{questions:4,best:0,periods:{F1:'N'}},periods:{F1:'N'}}]
    },'web');
    const score = html.split('class="lm-pair"')[1].split('</div>')[0];
    expect(score).toContain('Cao nhất năm 0/4');
    expect(score).not.toContain('Q1');
  });

  it.each(['web', 'print'] as const)('điểm cao nhất tăng nhưng bài mới nhất thấp hơn, dùng chung một lịch sử trên %s', variant => {
    const html = buildParentReportPrintDoc({report,studentName:'An',className:'12',teacherComment:'Lời nhận xét',
      loHistory:[{loCode:'LO_DIS_TO_34383',lessons:['Bài 1','Bài 5'],description:'Đơn điệu',count:3,
        family:{questions:4,best:4,periods:{F1:3,F2:4,SE1:2}},periods:{F1:3,F2:4,SE1:2},best:4,latest:{questions:4,day:'2026-12-03',mark:2},
        lessonEvidence:[{lesson:'Bài 5',questions:3,earned:3,possible:4}]}]
    },variant);
    const [,one,five] = html.split('class="lm-card ');
    for (const card of [one,five]) {
      expect(card).toContain('Q2 · 4/4');
      expect(card).toContain('Điểm chung của Bài 1 và Bài 5');
    }
    expect(one).toContain('Chưa có dữ liệu riêng cho bài này');
    expect(one).toContain('Xem diễn biến ở Bài 5');
    if (variant === 'web') {
      expect(html.match(/id="report-LO_DIS_TO_34383"/g)).toHaveLength(1);
      expect(html.match(/href="#report-LO_DIS_TO_34383"/g)).toHaveLength(2);
    }
    expect(one).not.toContain('F2 4');
    expect(five).toContain('Cần luyện tập thêm · 75%');
    expect(five).toContain('Bài gần nhất (03/12/2026) · 2/4');
    expect(five).toContain('3 lượt nộp');
    expect(html.match(/Mức cao nhất tăng 1 điểm/g)).toHaveLength(1);
    expect(html.match(/class="lm-quarters"/g)).toHaveLength(1);
    expect(html.indexOf('Luyện tập · Bài 5')).toBeLessThan(html.indexOf('Lời nhận xét'));
    expect(html).not.toContain('Bài gần đây chưa giữ được mức đó');
    expect(html).not.toContain('thành thạo trở lên');
    expect(html).not.toContain('Tải Excel');
  });

  it('tiêu chí lượng giác có một diễn biến ở ba bài, không so sánh khi thiếu quý liền trước', () => {
    const html = buildParentReportPrintDoc({report, studentName:'An',className:'11',
      loHistory:[{loCode:'LO_DIS_TO_34745',lessons:['Bài 1','Bài 2','Bài 3'],description:'Lượng giác',count:2,
        family:{questions:4,best:3,periods:{F1:1,SE1:3}},periods:{F1:1,SE1:3},best:3,latest:{questions:4,day:'2026-12-01',mark:3}}]
    },'web');
    expect(html.match(/Điểm chung của Bài 1, Bài 2 và Bài 3/g)).toHaveLength(3);
    expect(html.match(/Đầu kì I 1 · Cuối kì I 3/g)).toHaveLength(1);
    const gap = buildParentReportPrintDoc({report,studentName:'An',className:'12',
      loHistory:[{loCode:'LO_DIS_TO_34384',lessons:['Bài 1'],description:'Cực trị',count:3,
        family:{questions:4,best:4,periods:{F1:2,SE1:'N',F3:4}},periods:{F1:2,SE1:'N',F3:4},best:4,latest:{questions:4,day:'2027-02-02',mark:0}}]
    },'web');
    expect(gap).toContain('Q2 <b>—</b>');
    expect(gap).not.toContain('so với Q');
    expect(gap).toContain('Bài gần nhất (02/02/2027) · 0/4');
    expect(gap).toContain('Q3 · 4/4');
  });

  it('điểm theo bài sát ngưỡng 80% hiển thị đúng mức, không làm tròn thành 80%', () => {
    const html = buildParentReportPrintDoc({report,studentName:'An',className:'12',
      requirements:[{id:'T12.01',level:'dang',percent:79.9,evidence:5,note:''}]
    },'web');
    expect(html.split('class="lm-card ')[1].split('class="lm-criteria"')[0]).toContain('79,9%');
  });

  it('bỏ qua điểm sai đợt và không suy ra gợi ý từ mã lạ trùng đuôi', () => {
    const html = buildParentReportPrintDoc({report,studentName:'An',className:'10',
      loHistory:[{loCode:'LO_DIS_TO_34344',lessons:['Bài 1'],description:'Mệnh đề',count:2,best:4,family:{questions:4,best:4,periods:{F1:2,F2:4}},periods:{F1:2,F2:4}},
        {loCode:'OLD_34383',lessons:[],description:'Nội dung khác',count:1,best:1,family:{questions:4,best:1,periods:{F2:1}},periods:{F2:1}}]
    },'web');
    expect(html).toContain('Q1 · 2/4');
    expect(html).not.toContain('Q2 · 4/4');
    expect(html).not.toContain('F2 4');
    expect(html).not.toContain('đối chiếu dấu của đạo hàm');
  });

  it('dựng nội dung báo cáo với thông tin học sinh và mọi mục an toàn', () => {
    const html = buildParentReportPrintDoc({ report, studentName: 'Nguyễn Minh An', className: '11 Columbus', studentCode: 'GB0117', generatedOn: '18/09/2026' });
    expect(html).toContain('parent-report-pdf-root'); // style đã scope
    expect(html).toContain('Nguyễn Minh An');
    expect(html).toContain('GB0117');
    expect(html).toContain('18/09/2026');
    expect(html).toContain('Con học rất tốt, tiếp tục phát huy.');
    expect(html).toContain('Hỏi con mỗi ngày');
    expect(html).toContain('Giao bài luyện đúng phần yếu');
    expect(html).toContain('Mới có 1 bài đã chấm'); // mới 1 bài → không nhận định xu hướng
    expect(html).not.toContain('Đang tiến bộ');
    expect(html).toContain('8/10'); // điểm bài official
    expect(html).toContain('80,0%'); // điểm trung bình
  });

  it('escape ký tự HTML trong dữ liệu động để không vỡ trang', () => {
    const html = buildParentReportPrintDoc({
      report: { ...report, strengths: ['<script>alert(1)</script>'] },
      studentName: 'A & B <x>',
      className: '11',
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B &lt;x&gt;');
  });

  it('không kèm ghi chú nội bộ hay đáp án (chỉ nhận ParentSafeReport)', () => {
    const html = buildParentReportPrintDoc({ report, studentName: 'Nguyễn Minh An', className: '11 Columbus' });
    expect(html).not.toContain('noteForTeacher');
    expect(html).not.toContain('expectedAnswer');
  });

  it('hiện mục Năng lực Toán học khi có hồ sơ, nhóm theo mức', () => {
    const html = buildParentReportPrintDoc({
      report, studentName: 'Nguyễn Minh An', className: '11 Columbus',
      competency: {
        grade: '11', assessed: 2, total: 5,
        items: [
          { area: 'Đại số', topic: 'Hàm số', level: 'Tốt' },
          { area: 'Xác suất', topic: 'Biến cố', level: 'Đạt yêu cầu' },
        ],
      },
    });
    expect(html).toContain('Năng lực Toán học');
    expect(html).toContain('2/5'); // tiến độ đánh giá
    expect(html).toContain('Tốt');
    expect(html).toContain('Hàm số');
    expect(html).toContain('Đạt yêu cầu');
  });

  it('bỏ mục Năng lực Toán học khi không có hồ sơ (competency vắng)', () => {
    const html = buildParentReportPrintDoc({ report, studentName: 'Nguyễn Minh An', className: '11 Columbus' });
    expect(html).not.toContain('Năng lực Toán học');
  });

  it('hiện mục Điểm thi định kì với MOET (thang 10) + TDS (kèm điểm chữ)', () => {
    const html = buildParentReportPrintDoc({
      report, studentName: 'Nguyễn Minh An', className: '11 Columbus',
      exams: {
        moet: [{ label: 'Khảo sát đầu năm', score: 2.35 }, { label: 'Giữa học kì I', score: 6 }],
        tds: [{ label: 'Quý 1', score: 7, letter: 'B' }],
      },
    });
    expect(html).toContain('Điểm thi định kì');
    expect(html).toContain('Khảo sát đầu năm');
    expect(html).toContain('2,35/10');
    expect(html).toContain('Quý 1');
    expect(html).toContain('>B<'); // điểm chữ
  });

  it('bỏ mục Điểm thi định kì khi không có điểm', () => {
    const html = buildParentReportPrintDoc({ report, studentName: 'Nguyễn Minh An', className: '11 Columbus', exams: { moet: [], tds: [] }, hs1: [] });
    expect(html).not.toContain('Điểm thi định kì');
    expect(html).not.toContain('hệ số 1');
  });

  it('điểm hệ số 1 vào cùng mục, kèm ngày và điểm trung bình — kể cả khi chưa có điểm thi', () => {
    const html = buildParentReportPrintDoc({
      report, studentName: 'Nguyễn Minh An', className: '11 Columbus',
      hs1: [{ label: 'KT 15 phút lần 1', date: '2026-09-20', score: 8 }, { label: 'Miệng', date: '2026-09-22', score: 9.5 }],
    });
    expect(html).toContain('Điểm kiểm tra &amp; thi định kì');
    expect(html).toContain('Điểm trên lớp (thang 10, có hệ số) · Trung bình 8,75');
    expect(html).toContain('KT 15 phút lần 1');
    expect(html).toContain('20/09/2026');
    expect(html).toContain('9,5/10');
  });

  it('báo cáo theo kì: tiêu đề + khoảng, nhận xét giáo viên (đã escape), so sánh, biểu đồ theo tháng', () => {
    const html = buildParentReportPrintDoc({
      report,
      studentName: 'An',
      className: '10A',
      period: { title: 'Báo cáo cuối học kì I — năm học 2026–2027', range: 'Từ 01/09/2026 đến 15/01/2027', kind: 'ck1' },
      comparison: { before: { label: 'Nửa đầu', avgPercent: 60, count: 3 }, after: { label: 'Nửa sau', avgPercent: 75, count: 4 } },
      monthly: [{ month: '2026-09', label: 'T9', avgPercent: 60, count: 3 }, { month: '2026-10', label: 'T10', avgPercent: 75, count: 4 }],
      teacherComment: 'Con tiến bộ <rõ>.' + String.fromCharCode(10) + 'Cần luyện thêm.',
    });
    expect(html).toContain('Báo cáo cuối học kì I — năm học 2026–2027');
    expect(html).toContain('Từ 01/09/2026 đến 15/01/2027');
    expect(html).toContain('Nhận xét của giáo viên');
    expect(html).toContain('Con tiến bộ &lt;rõ&gt;.<br/>Cần luyện thêm.');
    expect(html).toContain('Tiến bộ 15,0 điểm phần trăm');
    expect(html).toContain('Điểm trung bình theo tháng');
  });

  it('không có kì / nhận xét thì giữ bản chung như trước', () => {
    const html = buildParentReportPrintDoc({ report, studentName: 'An', className: '10A' });
    expect(html).toContain('Báo cáo học tập môn Toán');
    expect(html).not.toContain('Nhận xét của giáo viên');
    expect(html).not.toContain('So sánh để thấy tiến bộ');
  });

  it('có kết quả theo YCCĐ thì thay danh sách chủ đề: nhóm theo chủ đề, mức, ghi chú đã escape, số câu căn cứ', () => {
    const html = buildParentReportPrintDoc({
      report, studentName: 'An', className: '10A',
      requirements: [
        { id: 'T10.03', level: 'chua', evidence: 3, percent: 33.3, note: 'Nhầm giao với hợp <b>' },
        { id: 'T10.01', level: 'vung', evidence: 2, percent: 100, note: '' },
      ],
    });
    expect(html).toContain('Kết quả theo yêu cầu cần đạt');
    expect(html).not.toContain('✅ Điểm mạnh');
    expect(html.indexOf('Đại số · Mệnh đề')).toBeLessThan(html.indexOf('Đại số · Tập hợp và các phép toán trên tập hợp'));
    expect(html).toContain('Nhầm giao với hợp &lt;b&gt;');
    expect(html).toContain('Căn cứ: 3 câu');
    expect(html.match(/33,3%/g)).toHaveLength(1);
    expect(html.split('Kết quả theo yêu cầu cần đạt').at(-1)).not.toContain('Nhầm giao với hợp');
    expect(html).toContain('Cần củng cố kiến thức cơ bản: 1');
  });

  it('chưa có kết quả theo YCCĐ: danh sách chủ đề cũ, mỗi cột tối đa 6 dòng', () => {
    const many = { ...report, strengths: Array.from({ length: 10 }, (_, i) => `Mạnh ${i}`), areasToPractice: [] };
    const html = buildParentReportPrintDoc({ report: many, studentName: 'An', className: '10A', requirements: [] });
    expect(html).toContain('Mạnh 5');
    expect(html).not.toContain('Mạnh 6');
  });
});


describe('báo cáo phụ huynh — bản web, tóm tắt nhanh, nhận diện trường, minh họa', () => {
  const base = { studentName: 'An', className: '10A' };
  const requirements = [
    { id: 'T10.01', level: 'vung', evidence: 3, percent: 92, note: 'Phát biểu đúng mệnh đề đảo.' },
    { id: 'T10.04', level: 'dang', evidence: 4, percent: 65, note: 'Còn nhầm khi tìm phần bù.' },
    { id: 'T10.05', level: 'chua', evidence: 2, percent: 30, note: 'Chưa lập được sơ đồ Ven.' },
  ] as const;

  it('tóm tắt nhanh: điểm mạnh = dòng Vững cao nhất, cần chú ý = dòng yếu nhất, việc nhà = gợi ý đầu', () => {
    expect(keyTakeaways(report, requirements)).toEqual([
      { tone: 'good', label: 'Điểm mạnh', text: 'Phát biểu đúng mệnh đề đảo.' },
      // dòng "Chưa đạt" chỉ có 2 câu căn cứ nên không được lấy làm kết luận; lấy dòng yếu nhất ĐỦ căn cứ
      { tone: 'focus', label: 'Cần chú ý', text: 'Còn nhầm khi tìm phần bù.' },
      { tone: 'home', label: 'Phụ huynh có thể làm', text: 'Hỏi con mỗi ngày' },
    ]);
  });

  it('chưa có yêu cầu cần đạt thì lấy chủ đề chung của báo cáo; thiếu dữ liệu thì bỏ ô đó', () => {
    expect(keyTakeaways(report, null).map(item => item.text)).toEqual(['Hàm số', 'Cần rèn thêm: Xác suất.', 'Hỏi con mỗi ngày']);
    expect(keyTakeaways({ strengths: [], areasToPractice: [], parentActions: [] }, null)).toEqual([]);
  });

  it('bản in có ô ký tên; bản web thì không, và có luật co giãn cho điện thoại', () => {
    const print = buildParentReportPrintDoc({ ...base, report });
    const web = buildParentReportPrintDoc({ ...base, report }, 'web');
    expect(print).toContain('class="signature"');
    expect(print).toContain('padding: 30px 34px 0;'); // Lề PDF đã dành chỗ sau chữ ký, tránh trang trắng.
    expect(print).not.toContain('@media (max-width: 640px)');
    expect(web).not.toContain('class="signature"');
    expect(web).toContain('@media (max-width: 640px)');
    expect(web).toContain('Tóm tắt nhanh');
  });

  it('yêu cầu cần đạt: nhận xét dễ hiểu đứng trước, câu chữ chương trình đứng sau', () => {
    const html = buildParentReportPrintDoc({ ...base, report, requirements: [...requirements] });
    expect(html.indexOf('Phát biểu đúng mệnh đề đảo.')).toBeLessThan(html.indexOf('Theo chương trình:'));
  });

  it('nhận diện trường: tên trường, giáo viên, logo hợp lệ hiện ra; logo lạ bị bỏ, không chèn được mã', () => {
    const logo = 'data:image/png;base64,iVBORw0KGgo=';
    const ok = buildParentReportPrintDoc({ ...base, report, branding: { schoolName: 'Trường <A>', teacherName: 'Cô Lan', logoDataUrl: logo } });
    expect(ok).toContain('Trường &lt;A&gt;');
    expect(ok).toContain('<div class="sig-name">Cô Lan</div>');
    expect(ok.indexOf('Trường &lt;A&gt;')).toBeLessThan(ok.indexOf('Cô Lan'));
    expect(ok).toContain(`src="${logo}"`);
    const bad = buildParentReportPrintDoc({ ...base, report, branding: { schoolName: 'T', logoDataUrl: 'javascript:alert(1)' } });
    expect(bad).not.toContain('<img');
    const evil = buildParentReportPrintDoc({ ...base, report, branding: { logoDataUrl: 'data:image/png;base64,AAA" onerror="x' } });
    expect(evil).not.toContain('<img');
  });

  it('có dải minh họa đầu báo cáo và biểu tượng ở đầu mục; không còn emoji', () => {
    const html = buildParentReportPrintDoc({ ...base, report, teacherComment: 'Tốt' });
    expect(html).toContain('class="hero"');
    expect(html).toContain('class="ico"');
    expect(html).not.toMatch(/[✅🎯🤝🎓]/u);
  });

  it('hai tầng: tóm tắt ở trên, chi tiết ở dưới; web thu gọn bằng <details>, bản in có dải ngăn cách', () => {
    const web = buildParentReportPrintDoc({ ...base, report, teacherComment: 'Tốt' }, 'web');
    const print = buildParentReportPrintDoc({ ...base, report, teacherComment: 'Tốt' });
    for (const html of [web, print]) {
      expect(html.indexOf('Tóm tắt nhanh')).toBeLessThan(html.indexOf('Chi tiết báo cáo'));
      expect(html.indexOf('Nhận xét của giáo viên')).toBeLessThan(html.indexOf('Chi tiết báo cáo'));
      expect(html.indexOf('Chi tiết báo cáo')).toBeLessThan(html.indexOf('Tổng quan bằng số'));
      expect(html.indexOf('Chi tiết báo cáo')).toBeLessThan(html.indexOf('Kết quả từng bài'));
    }
    expect(web).toContain('<details class="more"');
    expect(print).not.toContain('<details');
    expect(print).toContain('more-banner');
  });

  it('tên giáo viên đứng CUỐI báo cáo (web: thẻ có chữ cái đầu; in: dưới dòng ký), không còn ở đầu trang', () => {
    const input = { ...base, report, branding: { schoolName: 'Trường A', teacherName: 'Vũ Việt Cường' } };
    const web = buildParentReportPrintDoc(input, 'web');
    const print = buildParentReportPrintDoc(input);
    expect(web).toContain('class="avatar">VC<');
    expect(web.lastIndexOf('Vũ Việt Cường')).toBeGreaterThan(web.indexOf('Chi tiết báo cáo'));
    expect(web.indexOf('Vũ Việt Cường')).toBeGreaterThan(web.indexOf('Cùng đồng hành với con'));
    expect(print.indexOf('<div class="sig-name">')).toBeGreaterThan(print.indexOf('Kết quả từng bài'));
    expect(buildParentReportPrintDoc({ ...base, report }, 'web')).not.toContain('<div class="teacher-foot">');
  });

  it('diễn biến có đảo chiều, đúng cách xưng hô, không đổi nhận xét đã lưu', () => {
    const results = [7,8,9,8].map(score=>({...report.results[0],score}));
    const input = {...base,teacherComment:'Con biết dùng tập con.',report:{...report,results,officialCount:4}};
    const parent = buildParentReportPrintDoc(input,'web');
    const student = buildParentReportPrintDoc(input,'web','student');
    expect(parent).toContain('cao hơn bài đầu kì nhưng thấp hơn bài liền trước');
    expect(student).toContain('Con biết dùng tập con.');
    expect(input.teacherComment).toBe('Con biết dùng tập con.');
    expect(parent).not.toMatch(/\b[Ee]m\b/);
    expect(student.replace('Con biết dùng tập con.','')).not.toMatch(/\b[Cc]on\b/);
  });

  it('nhận xét của giáo viên in nguyên văn cho cả phụ huynh và học sinh', () => {
    const teacherComment = 'Các em trong nhóm đều nhận ra con số chẵn khi gieo một con xúc xắc.';
    for (const audience of ['parent','student'] as const) {
      expect(buildParentReportPrintDoc({...base,report,teacherComment},'web',audience)).toContain(teacherComment);
    }
  });

  it('chỉ đổi từ xưng hô, giữ danh từ và nhóm người trong phần giáo viên chỉnh tay', () => {
    const edited = {...report,overallSummary:'Con nhầm con số khi gieo một con xúc xắc. Các em khác cũng vậy, em nên xem lại.'};
    expect(buildParentReportPrintDoc({...base,report:edited},'web','student'))
      .toContain('Em nhầm con số khi gieo một con xúc xắc. Các em khác cũng vậy, em nên xem lại.');
    expect(buildParentReportPrintDoc({...base,report:edited},'web'))
      .toContain('Con nhầm con số khi gieo một con xúc xắc. Các em khác cũng vậy, con nên xem lại.');
  });

  it('bài cũ nộp muộn không bị coi là bài gần nhất', () => {
    const results = [[1,'09-02','12-20'],[3,'10-02','10-02'],[4,'11-06','11-06'],[4,'12-14','12-14']]
      .map(([score,due,nop]) => ({...report.results[0],dueAt:'2026-'+due,submittedAt:'2026-'+nop,score:Number(score),maxScore:4}));
    const html = buildParentReportPrintDoc({...base,report:{...report,results}});
    expect(html).toContain('25% và 100%');
    expect(html).not.toContain('thấp hơn bài đầu kì');
  });

  it('hai em trùng tên có tên tệp khác nhau', () => {
    const file = (studentCode?: string) => parentReportFileName({...base,report,studentName:'An',className:'11A',studentCode});
    expect(file('001')).toBe('Bao cao PH - An - 001 - 11A.pdf');
    expect(file('002')).not.toBe(file('001'));
    expect(file()).toBe('Bao cao PH - An - 11A.pdf');
  });

  it('phần cuối bỏ ô không có dữ liệu thay vì phủ nhận đầu phiếu; đủ bài thì không đòi thêm bài', () => {
    const loHistory = [{loCode:'LO_DIS_TO_34383',lessons:['Bài 1'],description:'Đơn điệu',count:4,periods:{SE1:2 as const},best:2 as const,
      family:{best:2 as const,questions:4,periods:{SE1:2 as const}},latest:{day:'2026-12-14',mark:2,questions:4},
      lessonEvidence:[{lesson:'Bài 1',questions:16,earned:8,possible:16}]}];
    const make = (strengths:string[],areasToPractice:string[],n=4) => buildParentReportPrintDoc({...base,loHistory,
      report:{...report,strengths,areasToPractice,results:Array(n).fill({...report.results[0],status:'official',score:2,maxScore:4})}},'web');
    expect(make(['Hàm số'],[])).not.toContain('Chưa có nội dung cần rèn được xác nhận.');
    expect(make([],['Hàm số'])).not.toContain('Chưa đủ bằng chứng chính thức.');
    expect(make([],['Hàm số'])).toContain('<h3>Cần rèn thêm</h3>');
    expect(make([],[])).toContain('Kết quả các bài đã chấm chưa đủ để nêu riêng nội dung nổi bật.');
    expect(make([],[],1)).toContain('Cần thêm bài làm để xác định nội dung nổi bật.');
  });

  it('xếp điểm theo ngày nộp trên cả đồ thị và tóm tắt, tôn trọng điểm hiển thị và giữ nguyên danh sách', () => {
    const results = [3,1,2].map((n) => ({...report.results[0], submittedAt:'2026-12-0' + n, score:n, maxScore:3}));
    const html = buildParentReportPrintDoc({ ...base, report:{...report, results} });
    expect(html).toContain('33,3% và 100%');
    expect(html).toContain('Điểm bài gần nhất cao hơn bài đầu kì');
    expect(html.indexOf('>33%</text>')).toBeLessThan(html.indexOf('>100%</text>'));
    expect(results.map(r => r.score)).toEqual([3,1,2]);
  });

  it('độ tin cậy: ghi số bài; dưới 3 bài không nhận định xu hướng; yêu cầu dưới 3 câu căn cứ ghi "Chưa đủ số câu để đánh giá"', () => {
    const one = { ...report, results: [report.results[0]], officialCount: 1 };
    const few = buildParentReportPrintDoc({ ...base, report: one });
    expect(few).toContain('Mới có 1 bài đã chấm');
    expect(few).toContain('Cần thêm bài để nhận định');
    expect(few).toContain('Cần ít nhất 3 bài đã chấm để vẽ xu hướng');
    const three = buildParentReportPrintDoc({ ...base, report: { ...report, results: [report.results[0], report.results[0], report.results[0]] } });
    expect(three).toContain('Dựa trên 3 bài đã chấm');
    expect(three).toContain('Bài đầu và bài gần nhất');
    expect(three).not.toContain('Đang tiến bộ');
    const thin = buildParentReportPrintDoc({ ...base, report, requirements: [{ id: 'T10.05', level: 'chua', evidence: 2, percent: 30, note: 'Chưa lập được sơ đồ Ven.' }] });
    expect(thin).toContain('Chưa đủ số câu để đánh giá');
    expect(thin).not.toContain('Cần củng cố kiến thức cơ bản: 1');
    expect(keyTakeaways(report, [{ id: 'T10.05', level: 'chua', evidence: 2, percent: 30, note: 'x' }]).find(item => item.tone === 'focus')?.text).toBe('Cần rèn thêm: Xác suất.');
  });

  it('mục đồng hành không nhắc lại gợi ý đã có ở Tóm tắt nhanh', () => {
    const two = { ...report, parentActions: ['Gợi ý A', 'Gợi ý B'] };
    const html = buildParentReportPrintDoc({ ...base, report: two });
    expect(html.split('Gợi ý A').length - 1).toBe(1);
    expect(html).toContain('Gợi ý B');
  });

  it('bản đồ theo bài SGK: sau tổng quan và nhận xét; thay "Tóm tắt nhanh"; ưu tiên ôn + thẻ từng bài', () => {
    for (const variant of ['web', 'print'] as const) {
      const html = buildParentReportPrintDoc({ ...base, report, teacherComment: 'Tốt', requirements: [...requirements] }, variant);
      expect(html).toContain('Kết quả và tiến bộ theo bài học');
      expect(html.indexOf('class="lead"')).toBeLessThan(html.indexOf('Kết quả và tiến bộ theo bài học'));
      expect(html.indexOf('Nhận xét của giáo viên')).toBeLessThan(html.indexOf('Kết quả và tiến bộ theo bài học'));
      expect(html).not.toContain('Tóm tắt nhanh');
      expect(html).toContain('SGK Toán 10</span>');
      expect(html.match(/class="lm-card /g)).toHaveLength(2);
      expect(html).toContain('<span class="lm-bai nw">Bài 2</span><span class="lm-lv">Cần luyện tập thêm · ');
      if (variant === 'web') expect(html).toContain('href="#lesson-Bài-2">Bài 2</a>');
      else expect(html).toMatch(/Bài nên ôn trước<\/p><ol><li><b class="nw">Bài 2<\/b> — Tập hợp/);
      // Gợi ý đầu không còn bị chuyển lên "Tóm tắt nhanh" → mục đồng hành in đủ.
      expect(html).toContain('Hỏi con mỗi ngày');
    }
  });

  it('không lặp lời khen khi thẻ đã ghi mức hiểu bài, không có dữ liệu thì ẩn mục này', () => {
    const html = buildParentReportPrintDoc({ ...base, report, requirements: [requirements[0]] }, 'web');
    expect(html).not.toContain('Chưa có bài nào cần ôn gấp');
    expect(html).toContain('Đã nắm chắc kiến thức · 92%');
    const none = buildParentReportPrintDoc({ ...base, report, requirements: [] }, 'web');
    expect(none).not.toContain('Kết quả và tiến bộ theo bài học');
    expect(none).toContain('Tóm tắt nhanh');
  });

  it('xuống dòng theo cụm: nhãn dài có thể xuống dòng, mã học sinh không ngắt; chú thích mỗi mức một mục riêng', () => {
    const html = buildParentReportPrintDoc({ ...base, studentCode: 'GB0231', report, requirements: [...requirements] }, 'web');
    expect(html).toContain('<span class="nw">Mã HS GB0231</span>');
    expect(html).toContain('<span class="nw">Cần luyện tập thêm từ 50% đến dưới 80%</span>');
    expect(html).toContain('<li><i class="lm-d lm-dang"></i>Cần luyện tập thêm · từ 50% đến dưới 80%</li>');
    expect(html).toContain('.lm-legend li { display:flex; align-items:center; gap:7px; margin:0; white-space:nowrap;');
    expect(html).toContain('.lm-legend { flex-direction:column;');
    expect(html).toContain('.nw { white-space:nowrap; }');
  });

  it('thẻ bài ghi rõ số câu đến từ bài kiểm tra định kì', () => {
    const html = buildParentReportPrintDoc({ ...base, report, requirements: [{ id: 'T10.04', level: 'dang', evidence: 3, percent: 66.7, note: '', questions: [
      { code: 'b1q1', score: 1, max: 1 }, { code: 'b1q2', score: 1, max: 1 }, { code: 'b2q1', score: 0, max: 1, test: true },
    ] }] }, 'web');
    expect(html).toContain('<span class="nw">3&nbsp;câu làm căn cứ</span><span class="nw">trong đó 1&nbsp;câu bài kiểm tra</span>');
  });
});

