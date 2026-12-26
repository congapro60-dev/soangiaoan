import type { StudentAssignmentView, SubmissionDoc } from './types.js';
import type { ExamSubmission } from '../../types.js';
import type { PublishedParentReport } from './parentAccess.js';
import type { ParentReportPrintInput } from './parentReportTypes.js';
import type { OpenGameLesson } from './gameLessons.js';

/** Metadata only; photos and question results arrive when the student opens a work. */
export interface StudentWorkspaceSubmission extends SubmissionDoc {
  clarificationCount: number;
  clarificationRegrading: boolean;
}

export interface StudentWorkspaceIndex {
  assignments: StudentAssignmentView[];
  submissions: StudentWorkspaceSubmission[];
  onlineSubmissions: ExamSubmission[];
  /** Thiếu khi máy chủ chưa đọc được phòng game: trang giữ danh sách đang có. */
  openGames?: OpenGameLesson[];
}

export interface StudentAssignmentDetail {
  assignment?: StudentAssignmentView;
  submissions: SubmissionDoc[];
  onlineSubmissions: ExamSubmission[];
}

export type StudentReportSummary = Omit<PublishedParentReport, 'input'>;
export interface PublishedStudentReport extends StudentReportSummary {
  input: ParentReportPrintInput;
}
