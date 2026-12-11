import { describe, expect, it } from 'vitest';
import { parseGeometrySpec } from '../_assistant-geometry.js';
import { geometrySvg } from '../_assistant-geometry-svg.js';
import { artifactTitle } from '../_assistant-zalo-group.js';

const triangle = {
  shape: 'plane',
  points: { A: [0, 0], B: [4, 0], C: [0, 3], H: [1.44, 1.92] },
  segments: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['A', 'H', true]],
  right: [['B', 'A', 'C'], ['A', 'H', 'B']],
};

describe('hình phẳng (tên đỉnh, không trục toạ độ)', () => {
  it('đọc đúng DSL hợp lệ', () => {
    const spec = parseGeometrySpec(triangle);
    expect(spec).toMatchObject({ shape: 'plane', segments: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['A', 'H', true]] });
  });
  it.each([
    ['điểm sai tên', { ...triangle, points: { a: [0, 0], B: [1, 1] } }],
    ['đoạn nối điểm không có', { ...triangle, segments: [['A', 'Z']] }],
    ['góc vuông trùng điểm', { ...triangle, right: [['A', 'A', 'B']] }],
    ['quá nhiều điểm', { ...triangle, points: Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`P${i}`, [i, i]])) }],
    ['bán kính âm', { ...triangle, circles: [{ center: 'A', r: -1 }] }],
  ])('từ chối %s', (_name, value) => {
    expect(parseGeometrySpec(value)).toBeNull();
  });
  it('SVG có nhãn mọi đỉnh, dấu góc vuông, nét đứt, không có trục x/y', () => {
    const svg = geometrySvg(parseGeometrySpec({ ...triangle, circles: [{ center: 'A', r: 1 }] }))!;
    for (const name of ['A', 'B', 'C', 'H']) expect(svg).toMatch(new RegExp(`>${name}</text>`));
    expect(svg.match(/<polyline/g)).toHaveLength(2);
    expect(svg).toContain('stroke-dasharray');
    expect(svg).toContain('<circle cx=');
    expect(svg).not.toMatch(/>x<\/text>|>y<\/text>/);
  });
});

describe('tên file theo câu hỏi', () => {
  it('bỏ phần lệnh tạo file, giữ nội dung', () => {
    expect(artifactTitle('tạo file PDF gồm 3 câu tính đạo hàm cơ bản, có đáp án', 'pdf')).toBe('gồm 3 câu tính đạo hàm cơ bản có đáp án');
    expect(artifactTitle('làm file excel giúp mình', 'xlsx')).toBe('Bang tinh');
  });
});
