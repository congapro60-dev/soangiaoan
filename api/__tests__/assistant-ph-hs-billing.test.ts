import { describe, expect, it } from 'vitest';
import { runForClassTeacher } from '../_assistant-ph-hs-billing';
import { currentAiUsageContext } from '../_ai-usage';

describe('bot chung — người chịu phí AI là giáo viên chủ lớp', () => {
  it('trong lượt bot, ngữ cảnh AI mang đúng giáo viên chủ lớp và mã lớp/học sinh', async () => {
    const seen = await runForClassTeacher('teacher-A', 'zaloBotChat', { classId: 'c-1', studentId: 's-1' }, async () => {
      const ctx = currentAiUsageContext();
      return { owner: ctx?.keyOwnerUid, feature: ctx?.feature, uid: (await ctx?.identity())?.uid };
    });
    expect(seen).toEqual({ owner: 'teacher-A', feature: 'zaloBotChat', uid: 'teacher-A' });
    expect(currentAiUsageContext()).toBeNull();
  }, 30_000);

  it('lớp không rõ chủ → không có người chịu (bị chặn khi bật kiểm soát, không rơi vào khoá chung của người khác)', async () => {
    const owner = await runForClassTeacher('  ', 'zaloBotChat', {}, async () => currentAiUsageContext()?.keyOwnerUid);
    expect(owner).toBeNull();
  }, 30_000);
});
