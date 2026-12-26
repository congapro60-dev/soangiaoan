import { expect, it, vi } from 'vitest';

vi.mock('../lib/firebase', () => ({ db: {} }));
// fileUtils kéo theo pdfjs (cần DOMMatrix, không có trong môi trường test).
vi.mock('../utils/fileUtils', () => ({ normalizePlanTitle: (s: string) => s }));

import { appendNewById } from './useAppState';

it('tải trùng một trang không làm giáo án hiện hai lần', () => {
  const a = { id: 'a', title: 'bản đang sửa' };
  expect(appendNewById([a], [{ id: 'a', title: 'bản cũ' }, { id: 'b', title: 'b' }])).toEqual([a, { id: 'b', title: 'b' }]);
});
