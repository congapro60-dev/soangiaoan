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
