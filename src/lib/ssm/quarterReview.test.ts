import { expect, it } from 'vitest';
import { mathLos } from './loCatalog';
import { achievement, classKpi, reviewQuarter, draftFeedback, teaching } from './quarterReview';

it('tính PR theo từng lớp, giữ điểm không và ô chưa đánh giá riêng', () => {
  expect([0, 1, 1.1, 1.6, 2.1, 2.59, 2.6, 3.1, 3.6, 4, null, 4.5].map(achievement))
    .toEqual(['NV','NV','NV/EM','EM','EM/PR','EM/PR','PR','PR/AD','AD','AD',null,null]);
  expect(classKpi([null, 0, 2.6, 3.5])).toEqual({target:3, known:3, pass:2, missing:1});
  expect(classKpi(Array(25).fill(3)).target).toBe(18);
});

it('bảo toàn điểm bài, lấy mức tốt nhất mỗi tiêu chí trong quý và so cùng nội dung', () => {
  const assignments = ['09', '11', '12'].map((month, i) => ({
    id: String(i), createdAt: '2026-' + month + '-09', competencyRubricApproved:true,
    questionCatalog: [{questionNumber:'1', content:'', competencyLinks:[{competencyId:'g12-khao-sat-ham-so', loCode:'LO_DIS_TO_34383'}]}],
  }));
  const submissions = assignments.map(({createdAt,id}, i) => ({
    id, createdAt, assignmentId:id, studentId:'a', status:'graded',
    grade:{teacherApproved:true, score:i + 1, maxScore:4, questionResults:[{
      questionNumber:'1', status:'partially_correct' as const, score:i + 1, maxScore:4, studentAnswer:'', expectedAnswer:'', errorType:'', explanation:'', correction:'', nextPractice:'', needsTeacherReview:false,
    }]},
  }));
  const row = reviewQuarter(12, 'a', submissions, assignments, 2, '2026-12-18');
  expect(row.average10).toBe(6.25);
  expect(row.average4).toBe(3);
  expect(row.skills).toHaveLength(1);
  expect(row.skills[0]).toMatchObject({mark:3, previous:1});
  expect(row.skills[0].sources).toHaveLength(2);
  const comment = draftFeedback(row.skills, 'a');
  expect(comment).toMatch(/đồng biến/);
  expect(comment).not.toMatch(/\d|Nhìn chung|SSM|điểm|PR/);
  expect(comment.length).toBeGreaterThan(180);
  expect(draftFeedback([], 'a')).toBe('');
  expect(reviewQuarter(12, 'b', submissions, assignments, 2, '2026-12-18').average10).toBeNull();
  const q = submissions[2].grade.questionResults[0];
  q.needsTeacherReview = true;
  const pending = reviewQuarter(12, 'a', submissions, assignments, 2, '2026-12-18');
  expect(pending).toMatchObject({average4:2, pending:[{questions:['1']}]});
  Object.assign(q, {teacherEdited:true});
  expect(reviewQuarter(12, 'a', submissions, assignments, 2, '2026-12-18')).toMatchObject({average4:3, pending:[]});
  submissions[2].grade.score=4;
  submissions[1].grade.teacherApproved=false;
  const blocked=reviewQuarter(12, 'a', submissions, assignments, 2, '2026-12-18');
  expect(blocked).toMatchObject({average10:10, average4:null, conflicts:1});
});

it('có gợi ý chuyên biệt cho đủ danh mục, không đưa mã vào lời nhận xét', () => {
  for (const grade of [10,11,12] as const) for (const lo of mathLos(grade)) {
    expect(teaching[lo.loCode.slice(-5)]).toBeDefined();
    for (const mark of [0,1.5,2.5,3,4]) {
      const text = draftFeedback([{...lo,mark,previous:null,sources:[]}],lo.loCode);
      expect(text).not.toMatch(/undefined|\d|SSM|Nhìn chung/);
      expect(text.length).toBeGreaterThan(160);
    }
  }
});

it('gợi lại nội dung đã từng làm tốt khi minh chứng quý này còn hạn chế', () => {
  const skills = ['34388','34385','34397'].map((code,i) => ({
    ...mathLos(12).find(l => l.loCode.endsWith(code))!, mark:i ? 0 : 1, previous:i===1 ? 4 : null, sources:[],
  }));
  const text = draftFeedback(skills, 'a');
  expect(text).toContain('giá trị lớn nhất và nhỏ nhất');
  expect(text).not.toMatch(/\d|điểm|Nhìn chung/);
  expect(text).not.toEqual(draftFeedback(skills.map(s => ({...s, previous:null})), 'a'));
});
