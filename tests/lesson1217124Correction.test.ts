import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '12-17-124';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('12-17-124 sửa diện tích tam giác Oxyz', () => {
  it('dùng đúng độ dài tích có hướng', () => {
    const answer = source().exercises[4].answer;
    expect(answer).toContain('|AB×AC|²=50');
    expect(answer).toContain('5\\sqrt{2}/2');
    expect(answer).not.toContain('\\sqrt{35}/2');
  });
});
