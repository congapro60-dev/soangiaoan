export interface OpenProgress { daNop: number; tongBai: number }

/** Số bài ĐANG MỞ mỗi học sinh đã nộp. Nộp lại nhiều lần chỉ tính một bài. */
export const openProgressByStudent = (
  studentIds: string[],
  assignments: { id: string; isOpen?: boolean }[],
  submissions: { assignmentId?: string | null; studentId: string }[],
): Map<string, OpenProgress> => {
  const open = new Set(assignments.filter(item => item.isOpen).map(item => item.id));
  const done = new Map<string, Set<string>>();
  for (const { assignmentId, studentId } of submissions) {
    if (!assignmentId || !open.has(assignmentId)) continue;
    done.set(studentId, (done.get(studentId) ?? new Set()).add(assignmentId));
  }
  return new Map(studentIds.map(id => [id, { daNop: done.get(id)?.size ?? 0, tongBai: open.size }]));
};

/** Phần trăm bài đang mở mà cả lớp đã nộp; null khi lớp không có bài mở hoặc chưa có học sinh. */
export const classOpenPercent = (progress: Map<string, OpenProgress>): number | null => {
  const rows = [...progress.values()];
  const total = rows.reduce((sum, row) => sum + row.tongBai, 0);
  return total ? Math.round((rows.reduce((sum, row) => sum + row.daNop, 0) / total) * 100) : null;
};
