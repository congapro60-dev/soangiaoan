import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { competencyById } from '../../../lib/classroom/competency/framework';
import { PortfolioEntryEditor, PortfolioLoPanel } from './PortfolioEntryEditor';

const competency = competencyById('g10-ham-so-bac-hai')!;
const months = ['tháng 10/2026', 'tháng 11/2026'];

describe('PortfolioEntryEditor', () => {
  it('HS: hiện 4 mức kèm mô tả file mẫu, hướng dẫn từng ô, nút Gợi ý; không có ô của GV', () => {
    const html = renderToStaticMarkup(
      <PortfolioEntryEditor competency={competency} entry={{ selfLevel: 'Tốt', teacherComment: 'Cố lên em' }} role="student" months={months} onChange={() => {}} />,
    );
    expect(html).toContain('Vẽ chính xác Parabola và giải quyết đúng bài toán thực tiễn');
    expect(html).toContain('HS tự đánh giá');
    expect(html).toContain('Viết theo SMART');
    expect(html).toContain('Gợi ý');
    expect(html).toContain('tháng 11/2026');
    expect(html).toContain('Ý kiến thầy cô:');
    expect(html).not.toContain('GV chốt mức này');
    expect(html).not.toContain('Ý kiến của giáo viên hướng dẫn');
  });

  it('GV: có nút chốt mức, ô ý kiến; mức đề xuất từ bài đã chấm được đánh dấu', () => {
    const html = renderToStaticMarkup(
      <PortfolioEntryEditor competency={competency} entry={{}} role="teacher" suggestedLevel="Đạt yêu cầu" months={months} onChange={() => {}} />,
    );
    expect(html).toContain('GV chốt mức này');
    expect(html).toContain('Ý kiến của giáo viên hướng dẫn');
    expect(html).toContain('Đề xuất từ bài đã chấm');
  });
});

it('đúng điểm đợt được chọn ngay dưới tên bài, không lấy điểm SE1 thay F2', () => {
  const render = (period: 'F2' | 'SE1' | 'F3') => renderToStaticMarkup(
    <PortfolioLoPanel grade={12} scope={{academicYear:2026,period}} role="student" entries={{}} onChange={() => {}}
      history={[{loCode:'LO_DIS_TO_34383',lessons:['Bài 1','Bài 5'],description:'Đơn điệu',count:2,
        best:3.5,family:{best:3.5,questions:4,periods:{F2:0,SE1:3.5}},latest:{day:'2026-12-03',mark:3.5},periods:{F2:0,SE1:3.5,F3:'N'}}]} />
  ).split('Bài 1. ')[1].split('Bài 2. ')[0];
  expect(render('F2')).toContain('Tháng 11 · 0/4');
  expect(render('SE1')).toContain('Cuối kì I · 3,5/4');
  expect(render('F3')).toContain('Đầu kì II · Chưa có điểm');
  expect(render('F2')).not.toMatch(/so với Q1|SE1 3|03\/12\/2026|Cao nhất năm/);
});

it('giải thích vì sao điểm trên thẻ bài khác bảng giáo viên cùng đợt', () => {
  const html = renderToStaticMarkup(
    <PortfolioLoPanel grade={12} scope={{ academicYear: 2026, period: 'F2' }} role="teacher" entries={{}} onChange={() => {}}
      history={[{ loCode: 'LO_DIS_TO_34383', lessons: ['Bài 1'], description: 'Đơn điệu', count: 2,
        best: 4, periods: { F2: 4 }, family: { best: 3, questions: 4, periods: { F2: 3 } } }]} />);
  expect(html).toContain('F2 · 3/4');
  expect(html).toContain('F2 4');
  expect(html).toContain('ít nhất 3 câu cùng tiêu chí');
  expect(html).toContain('kể cả bài có ít hơn 3 câu');
});

it('không gán điểm F2 cho tiêu chí chỉ đánh giá trong Q1', () => {
  const html = renderToStaticMarkup(
    <PortfolioLoPanel grade={10} scope={{academicYear:2026,period:'F2'}} role="teacher" entries={{}} onChange={() => {}}
      history={[{loCode:'LO_DIS_TO_34344',lessons:['Bài 1'],description:'Mệnh đề',count:1,
        best:3,periods:{F2:3}}]} />);
  expect(html).not.toContain('F2 · 3/4');
  expect(html).toContain('Không thuộc F2');
});

it('HS và GV có đúng ô riêng từng LO, hiển thị đủ nhóm ôn tập và hoạt động trải nghiệm', () => {
  const render = (grade: 11 | 12, role: 'student' | 'teacher') => renderToStaticMarkup(
    <PortfolioLoPanel grade={grade} scope={{ academicYear: 2024, period: 'F2' }} role={role} history={[]}
      entries={{ LO_DIS_TO_34383: { selfLevel: 'Tốt', teacherLevel: 'Đạt yêu cầu' } }} onChange={() => {}} />);
  expect(render(11, 'teacher')).toContain('LO_DIS_TO_34764');
  const html = render(12, 'student');
  expect(html).toContain('Tính đơn điệu và cực trị của hàm số');
  expect(html).toContain('Công thức tính góc trong không gian');
  expect(html.match(/aria-label="Em tự đánh giá LO_DIS_TO_34383 F2"/g)).toHaveLength(1);
  expect(html).toContain('Giáo viên chốt · Đạt yêu cầu');
  expect(html).toContain('Em tự đánh giá LO_DIS_TO_34383 F2');
  expect(html).not.toContain('Giáo viên chốt LO_DIS_TO_34383 F2');
  expect(html).toContain('chưa có tiêu chí SSM tương ứng cùng khối');
  expect(render(12, 'teacher')).toContain('HS tự đánh giá · Tốt');
});
