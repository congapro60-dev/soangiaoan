/**
 * Điểm năng lực (thang 10) của TỪNG em trong lớp, từ bài BTVN đã duyệt — tái dùng đúng bộ máy
 * hồ sơ năng lực (`buildStudentCompetencyPortfolio`), chỉ gom theo học sinh. Thuần.
 */
import { buildStudentCompetencyPortfolio, type PortfolioAssignment } from '../classroom/competency/portfolioModel.js';
import { vnDay } from '../classroom/reportPeriod.js';
import type { CompetencyGrade } from '../classroom/competency/framework.js';
import type { StudentCompetencyScores } from './loMapping.js';
import type { SubmissionGrade } from '../classroom/types.js';

export const LO_MONTHS = {
  F1: [8, 9], IA1: [9, 10], F2: [11, 11], SE1: [11, 12],
  F3: [1, 2], IA2: [2, 3], F4: [4, 4], SE2: [4, 5],
} as const;
export type LoPeriodKey = keyof typeof LO_MONTHS;
export const LO_PERIODS = Object.keys(LO_MONTHS) as LoPeriodKey[];

export interface LoScoreOptions {
  period: LoPeriodKey;
  /** Năm bắt đầu học kỳ, vd 2026 cho năm học 2026–2027. */
  academicYear: number;
}

export interface LoPeriodDefinition {
  key: LoPeriodKey;
  from: string;
  to: string;
}

/** Tháng giao nhau thuộc cả hai đợt. Mỗi đợt có danh sách LO riêng. */
export const loPeriodDefinition = (key: LoPeriodKey, academicYear: number): LoPeriodDefinition => {
  const [start, end] = LO_MONTHS[key];
  const year = start >= 8 ? academicYear : academicYear + 1;
  const day = (month: number, date: number) => new Date(Date.UTC(year, month, date)).toISOString().slice(0, 10);
  return { key, from: day(start - 1, 1), to: day(end, 0) };
};

export interface RosterEntry {
  id: string;
  /** Mã học sinh của trường — khoá khớp với file Excel SSM. */
  code: string;
}

export interface ClassSubmission {
  id?: string;
  examCode?: string;
  studentId: string;
  assignmentId: string | null;
  status?: string;
  grade?: Pick<SubmissionGrade, 'score' | 'maxScore'> & Partial<SubmissionGrade> | null;
  createdAt: string;
}

export interface ClassAssignment extends PortfolioAssignment {
  title?: string;
  targetStudentIds?: readonly string[];
  createdAt?: string;
  dueAt?: string;
  examVariants?: readonly { code: string }[];
}

/** Mỗi em → điểm thang 10 của các năng lực em CÓ minh chứng (bài đã duyệt). */
export const buildClassLoScores = (
  grade: CompetencyGrade,
  roster: readonly RosterEntry[],
  submissions: readonly ClassSubmission[],
  assignments: readonly ClassAssignment[],
  options?: LoScoreOptions,
): StudentCompetencyScores[] => {
  const period = options && loPeriodDefinition(options.period, options.academicYear);
  const byId = new Map(assignments.map(a => [a.id, a]));
  const byStudent = new Map<string, ClassSubmission[]>();
  for (const sub of submissions) {
    if (!sub.grade?.teacherApproved) continue;
    if (period) {
      const assignment = sub.assignmentId && byId.get(sub.assignmentId);
      if (!assignment) continue;
      const day = vnDay(assignment.dueAt || assignment.createdAt || sub.createdAt);
      if (day < period.from || day > period.to) continue;
    }
    const list = byStudent.get(sub.studentId) ?? [];
    list.push(sub);
    byStudent.set(sub.studentId, list);
  }

  return roster
    .filter((r) => r.code.trim())
    .map((entry) => {
      const subs = (byStudent.get(entry.id) ?? []).map((s) => ({
        id: s.id,
        ...(s.examCode ? { examCode: s.examCode } : {}),
        assignmentId: s.assignmentId ?? '',
        score: s.grade!.score,
        maxScore: s.grade!.maxScore,
        approved: Boolean(s.grade!.teacherApproved),
        submittedAt: s.createdAt,
        ...(s.grade?.feedback ? { feedback: s.grade.feedback } : {}),
        ...(s.grade?.questionResults ? { questionResults: s.grade.questionResults } : {}),
      }));
      const scoreByCompetency: Record<string, number> = {};
      for (const group of period ? subs.map(sub => [sub]) : [subs]) {
        for (const area of buildStudentCompetencyPortfolio(grade, group, assignments)) {
          for (const row of area.rows) {
            const score = row.result?.scoreOutOf10;
            const id = row.competency.id;
            if (typeof score === 'number') scoreByCompetency[id] = Math.max(scoreByCompetency[id] ?? 0, score);
          }
        }
      }
      return { maHS: entry.code.trim(), scoreByCompetency };
    });
};
