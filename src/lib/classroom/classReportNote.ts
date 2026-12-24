import type { ParentReportNote } from './teacherService';

/**
 * Nhận xét dùng khi xuất hoặc công bố báo cáo cả lớp. Không đọc được bản đã lưu thì dừng em đó: coi như chưa có
 * nhận xét sẽ làm phiếu thiếu lời giáo viên, và bản AI soạn sẽ ghi đè lên bản đã lưu.
 */
export const classReportNote = async (
  load: () => Promise<ParentReportNote>,
  draft: (() => Promise<ParentReportNote>) | null,
  save: (note: ParentReportNote) => Promise<unknown>,
): Promise<ParentReportNote> => {
  let saved: ParentReportNote;
  try {
    saved = await load();
  } catch (error) {
    throw new Error(`Chưa đọc được nhận xét đã lưu nên chưa làm báo cáo của em này, hãy thử lại. ${error instanceof Error ? error.message : ''}`.trim());
  }
  if (saved.text || !draft) return saved;
  const note = await draft();
  if (note.warnings?.length) {
    throw new Error(`Bản nháp AI chưa đủ nội dung: ${note.warnings.join(' ')} Mở báo cáo từng học sinh để đối chiếu trước khi xuất hoặc công bố.`);
  }
  await save(note).catch(() => undefined);
  return note;
};

/** Tên tệp không trùng trong một ZIP (Windows không phân biệt hoa thường). */
export const uniqueName = (fileName: string, taken: Set<string>): string => {
  const [, base, ext] = fileName.match(/^(.*?)(\.[^.]*)?$/)!;
  let name = fileName;
  for (let i = 2; taken.has(name.toLowerCase()); i += 1) name = `${base} (${i})${ext ?? ''}`;
  taken.add(name.toLowerCase());
  return name;
};
