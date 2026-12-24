/** Tách từng chữ thành [chữ gốc, ...dấu]; đ không tự tách theo Unicode nên coi như d có thêm một dấu gạch. */
const splitMarks = (value: string): string[] =>
  Array.from(value.normalize('NFC').toLowerCase().replace(/\s+/g, ' '), char => (char === 'đ' ? 'd\u0335' : char.normalize('NFD')));

/**
 * Tìm kiếm cho người gõ tiếng Việt: chữ gõ KHÔNG dấu khớp mọi dấu ("nguyen ham" ra "Nguyên hàm"),
 * chữ gõ CÓ dấu phải đúng dấu ("hà" không kéo theo "Hạ", "Phan"). Ô tìm trống thì khớp tất cả.
 */
export const matchesSearch = (text: string | null | undefined, query: string | null | undefined): boolean => {
  const needle = splitMarks((query ?? '').trim());
  if (!needle.length) return true;
  const chars = splitMarks(text ?? '');
  const matchesChar = (char: string, typed: string) => char[0] === typed[0] && Array.from(typed).every(mark => char.includes(mark));
  return chars.some((_, start) => start + needle.length <= chars.length
    && needle.every((typed, offset) => matchesChar(chars[start + offset], typed)));
};
