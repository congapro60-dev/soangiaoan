import { describe, expect, it } from 'vitest';
import { classOpenPercent, openProgressByStudent } from './openAssignmentProgress';

const bai = [{ id: 'a', isOpen: true }, { id: 'b', isOpen: true }, { id: 'c', isOpen: false }];

describe('tiến độ bài đang mở', () => {
  it('nộp lại chỉ tính một bài; bài đã đóng và em đã rời lớp không tính', () => {
    const map = openProgressByStudent(['1', '2'], bai, [
      { assignmentId: 'a', studentId: '1' }, { assignmentId: 'a', studentId: '1' }, { assignmentId: 'b', studentId: '1' },
      { assignmentId: 'c', studentId: '2' }, { assignmentId: 'b', studentId: 'cu' }, { assignmentId: null, studentId: '2' },
    ]);
    expect(map.get('1')).toEqual({ daNop: 2, tongBai: 2 });
    expect(map.get('2')).toEqual({ daNop: 0, tongBai: 2 });
    expect(classOpenPercent(map)).toBe(50);
  });
  it('không có bài mở hoặc chưa có học sinh thì không ra 0%', () => {
    expect(classOpenPercent(openProgressByStudent(['1'], [bai[2]], []))).toBeNull();
    expect(classOpenPercent(openProgressByStudent([], bai, []))).toBeNull();
  });
});
