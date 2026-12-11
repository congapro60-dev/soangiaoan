import { describe, expect, it } from 'vitest';
import { braceNaryOperands } from '../render-word-core.js';

describe('bọc thân tích phân/tổng trước khi đổi sang equation Word', () => {
  it('bọc thân tới dấu quan hệ cấp ngoài', () => {
    expect(braceNaryOperands('\\int_0^1 (2x+1)\\,dx')).toBe('\\int_0^1 {{}(2x+1)\\,dx}');
    expect(braceNaryOperands('\\displaystyle\\int_{0}^{1} x^2\\,dx = \\dfrac{1}{3}')).toBe('\\int_{0}^{1} {{}x^2\\,dx} = \\dfrac{1}{3}');
    expect(braceNaryOperands('\\sum_{k=1}^{n} k^2=\\dfrac{n(n+1)(2n+1)}{6}')).toBe('\\sum_{k=1}^{n} {{}k^2}=\\dfrac{n(n+1)(2n+1)}{6}');
  });
  it('không đụng thân đã có ngoặc, không bọc rỗng, xử lý lồng nhau', () => {
    expect(braceNaryOperands('\\int_0^1 {x\\,dx}')).toBe('\\int_0^1 {{}x\\,dx}');
    expect(braceNaryOperands('\\int_0^1 {{}x}')).toBe('\\int_0^1 {{}x}');
    expect(braceNaryOperands('a=\\sum_{i=1}^{n}')).toBe('a=\\sum_{i=1}^{n}');
    expect(braceNaryOperands('\\int_0^1\\int_0^x y\\,dy\\,dx')).toBe('\\int_0^1{{}\\int_0^x {{}y\\,dy\\,dx}}');
    expect(braceNaryOperands('\\left(\\sum_{i} a_i\\right)^2')).toBe('\\left(\\sum_{i} {{}a_i}\\right)^2');
  });
});
