import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '12-18-131';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('12-18-131 sửa diện tích tam giác Oxyz', () => {
  it('giữ kết quả đúng khi ôn vectơ và tọa độ học kỳ 1', () => {
    const answer = source().exercises[4].answer;
    expect(answer).toContain('|AB×AC|²=50');
    expect(answer).toContain('5\\sqrt{2}/2');
    expect(answer).not.toContain('\\sqrt{35}/2');
  });
});
