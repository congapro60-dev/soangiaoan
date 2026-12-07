import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { SubmissionDoc } from '../../../lib/classroom/types';

vi.mock('../../../services/gradingApi', () => ({ rewriteFeedback: vi.fn() }));
vi.mock('../../../services/submissionActorsApi', () => ({ annotateSubmissionPhotos: vi.fn() }));
vi.mock('./NhanXetMarkdown', () => ({ NhanXetMarkdown: ({ children }: { children?: ReactNode }) => <div>{children}</div> }));
vi.mock('./SubmissionPhotoReview', () => ({ SubmissionPhotoReview: () => <div /> }));
vi.mock('./QuestionResultsEditor', () => ({ QuestionResultsEditor: () => <div /> }));

import { GradeReviewModal } from './GradeReviewModal';

const submission = {
  id: 'submission-1',
  classId: 'class-1',
  studentId: 'student-1',
  status: 'graded',
  fileUrls: ['https://example.test/work.jpg'],
  grade: {
    score: 1,
    maxScore: 1,
    feedback: '',
    weakTopics: [],
    teacherApproved: true,
    questionResults: [{
      questionNumber: 'Câu 1',
      status: 'correct',
      score: 1,
      maxScore: 1,
      studentAnswer: 'x',
      expectedAnswer: 'x',
      errorType: '',
      explanation: '',
      correction: '',
      nextPractice: '',
      needsTeacherReview: false,
    }],
  },
} as SubmissionDoc;

it('hộp sửa điểm có đủ hai chế độ bổ sung dấu ảnh', () => {
  const markup = renderToStaticMarkup(<GradeReviewModal
    classId="class-1"
    studentName="Em A"
    submission={submission}
    dangLuu={false}
    onClose={() => undefined}
    onSubmit={() => undefined}
  />);

  expect(markup).toContain('Bổ sung dấu chấm trên ảnh');
  expect(markup).toContain('Vẽ bút đỏ từng bước');
});
