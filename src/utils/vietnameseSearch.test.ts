import { describe, expect, it } from 'vitest';
import { matchesSearch } from './vietnameseSearch';

describe('matchesSearch', () => {
  it('gõ không dấu vẫn ra chữ có dấu, kể cả đ', () => {
    expect(matchesSearch('Nguyên hàm của hàm số mũ', 'nguyen ham')).toBe(true);
    expect(matchesSearch('Đạo hàm', 'dao ham')).toBe(true);
    expect(matchesSearch('Đạo hàm', 'DAO')).toBe(true);
  });
  it('chữ gõ có dấu thì phải đúng dấu, không kéo theo tên khác', () => {
    expect(matchesSearch('Nguyễn Hà', 'hà')).toBe(true);
    expect(matchesSearch('Trần Hạ', 'hà')).toBe(false);
    expect(matchesSearch('Phan Thanh', 'hà')).toBe(false);
    expect(matchesSearch('Dao động', 'đao')).toBe(false);
  });
  it('gõ nửa có dấu nửa không, hoặc đang gõ dở dấu, vẫn ra', () => {
    expect(matchesSearch('Nguyên hàm', 'nguyên ham')).toBe(true);
    expect(matchesSearch('Tiến', 'tiê')).toBe(true);
  });
  it('không phân biệt cách mã hoá dấu, hoa thường, khoảng trắng thừa', () => {
    expect(matchesSearch('Nguyên  hàm'.normalize('NFD'), '  NGUYÊN hàm ')).toBe(true);
  });
  it('ô tìm trống thì giữ tất cả; nội dung thiếu thì không lỗi', () => {
    expect(matchesSearch('Bài 1', '   ')).toBe(true);
    expect(matchesSearch(undefined, '')).toBe(true);
    expect(matchesSearch(undefined, 'a')).toBe(false);
  });
  it('mã số, ký hiệu vẫn tìm đúng nguyên văn', () => {
    expect(matchesSearch('Bài 2.5 (x²)', '2.5')).toBe(true);
    expect(matchesSearch('HS-012', '12')).toBe(true);
    expect(matchesSearch('HS-012', '13')).toBe(false);
  });
});
