import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RequirementLinesEditor } from './RequirementLinesEditor';

describe('RequirementLinesEditor', () => {
  it('xem trước bản đồ theo bài SGK mà phụ huynh sẽ thấy, giữ cả tên bài và mức hiểu bài', () => {
    const html = renderToStaticMarkup(
      <RequirementLinesEditor
        lines={[
          { id: 'T11.01', level: 'vung', evidence: 4, percent: 90, note: '' },
          { id: 'T11.05', level: 'chua', evidence: 5, percent: 40, note: '' },
          { id: 'T11.14', level: 'chua', evidence: 1, percent: 0, note: '' },
        ]}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain('Kết quả và tiến bộ theo bài học');
    expect(html).toMatch(/Bài 1\. [^<]+ · Đã nắm chắc kiến thức · 90%/);
    expect(html).toMatch(/Bài 2\. [^<]+ · Cần củng cố kiến thức cơ bản · 40%/);
    expect(html).toMatch(/Bài 4\. [^<]+ · Chưa đủ số câu để đánh giá/);
    expect(html.match(/<li class="rounded-lg border/g)).toHaveLength(3);
  });

  it('gom theo tập, chương và mạch; mỗi yêu cầu ghi rõ chương chứa bài', () => {
    const html = renderToStaticMarkup(
      <RequirementLinesEditor
        lines={[
          { id: 'T11.01', level: 'vung', evidence: 4, percent: 90, note: '' },
          { id: 'T11.29', level: 'chua', evidence: 5, percent: 30, note: '' },
        ]}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain('Tập 1 · Chương I');
    expect(html).toContain('Tập 2 · Chương V');
    expect(html).toContain('Giải tích');
    expect(html).toContain('Đã nắm chắc kiến thức của 1/1 bài');
    expect(html).toContain('0/1 bài đạt từ 80%');
    expect(html).toContain('Tập 2 · Chương V · Bài 15');
  });

  it('không có dòng nào thì không hiện ô xem trước', () => {
    expect(renderToStaticMarkup(<RequirementLinesEditor lines={[]} onChange={() => undefined} />)).not.toContain('Kết quả và tiến bộ theo bài học');
  });
});
