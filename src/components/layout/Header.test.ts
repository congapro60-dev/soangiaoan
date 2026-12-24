import { describe, expect, it } from 'vitest';
import { filterHeaderFeatures } from './Header';

describe('header feature search', () => {
  it('returns navigation matches for a typed feature name', () => {
    expect(filterHeaderFeatures('soạn')).toContainEqual({ id: 'creator', label: 'Soạn giáo án' });
  });

  it('gõ không dấu vẫn ra tính năng', () => {
    expect(filterHeaderFeatures('soan giao an')).toContainEqual({ id: 'creator', label: 'Soạn giáo án' });
    expect(filterHeaderFeatures('  ')).toEqual([]);
  });

  it('returns no matches for unknown features', () => {
    expect(filterHeaderFeatures('không tồn tại')).toEqual([]);
  });
});
