import { describe, expect, it, vi } from 'vitest';
import { digestHasNews, digestNewsKeys, type DeadlineItem } from '../_assistant-deadline';
import { drainDeadlineOutbox, enqueueDeadlineDigest } from '../_assistant-deadline-notify';
import { memoryDb } from './assistant-deadline-notify.test';

const at = (date: string, time = '07:00') => Date.parse(`${date}T${time}:00+07:00`);
const item = (id: string, date: string, patch: Partial<DeadlineItem> = {}): DeadlineItem =>
  ({ id, title: `Việc ${id}`, dueAt: date ? `${date}T20:00:00+07:00` : '', url: '', status: 'missing', ...patch });
const policy = { enabled: true, botId: 'bot', testUserIds: ['test-chat'], parentTestUserIds: ['test-chat'] };
const target = { linkId: 'l1', userId: 'test-chat', studentId: 's1', classId: 'c1', teacherId: 'owner', role: 'student' as const };
const setup = () => {
  const h = memoryDb();
  h.data.set('channelLinks/l1', { active: true, channel: 'zalo_bot', channelAccountId: 'bot', channelUserId: 'test-chat', channelChatId: 'test-chat', role: 'student', classId: 'c1', studentId: 's1' });
  h.data.set('classes/c1', { teacherId: 'owner' });
  h.data.set('classes/c1/students/s1', { code: 'HS01' });
  return h;
};
/** Một buổi sáng: xếp tin rồi gửi. Trả về đã gửi hay chưa. */
const morning = async (h: ReturnType<typeof memoryDb>, items: DeadlineItem[], date: string, receipt: 'sent' | 'rejected' | 'unknown' = 'sent', current = true) => {
  const send = vi.fn(async () => ({ state: receipt }));
  const id = await enqueueDeadlineDigest(h.db, target, items, policy, at(date));
  if (id) await drainDeadlineOutbox(h.db, [id], policy, send, async () => current, at(date));
  return send.mock.calls.length > 0;
};

describe('tin sáng HS/PH chỉ gửi khi có việc mới', () => {
  const old = [item('cu', '2026-12-01'), item('khonghan', '')];
  it('nội dung y nguyên thì im, đủ 7 ngày mới nhắc lại một lần', async () => {
    const h = setup(), sent: string[] = [];
    for (let d = 14; d <= 29; d++) if (await morning(h, old, `2026-12-${d}`)) sent.push(String(d));
    expect(sent).toEqual(['14', '21', '28']);
  });
  it('bài có hạn: nhắc khi còn 3 ngày, hôm trước, đúng ngày và ngay sau khi quá hạn; không nhắc thêm', async () => {
    const h = setup(), sent: string[] = [];
    await morning(h, [item('a', '2026-12-20')], '2026-12-14');
    for (let d = 15; d <= 27; d++) if (await morning(h, [item('a', '2026-12-20')], `2026-12-${d}`)) sent.push(String(d));
    // 28 mới tới hạn nhắc tuần (7 ngày sau 21).
    expect(sent).toEqual(['17', '19', '20', '21']);
  });
  it('bài mới, đổi hạn, chờ bổ sung là tin mới; làm xong bớt việc hoặc việc cũ quá 7 ngày thì không', () => {
    const now = at('2026-12-15'), state = { keys: digestNewsKeys(old, now), sentAt: at('2026-12-14') };
    expect(digestHasNews(old, state, now)).toBe(false);
    expect(digestHasNews([old[0]], state, now)).toBe(false);
    expect(digestHasNews([...old, item('moi', '')], state, now)).toBe(true);
    expect(digestHasNews([old[0], item('khonghan', '2026-12-30')], state, now)).toBe(true);
    expect(digestHasNews([old[0], item('khonghan', '', { status: 'review' })], state, now)).toBe(true);
    expect(digestHasNews([...old, item('nhaplai', '2026-11-02')], state, now)).toBe(false);
  });
  it('không còn việc nào thì không gửi', () => expect(digestHasNews([], null, at('2026-12-15'))).toBe(false));
  it('tin bị huỷ hoặc Zalo từ chối thì chưa tính là đã báo, sáng sau gửi lại', async () => {
    const h = setup();
    expect(await morning(h, old, '2026-12-14', 'sent', false)).toBe(false);
    expect(await morning(h, old, '2026-12-15', 'rejected')).toBe(true);
    expect(await morning(h, old, '2026-12-16')).toBe(true);
    expect(await morning(h, old, '2026-12-17')).toBe(false);
  });
  it('phụ huynh và học sinh cùng em được theo dõi riêng', async () => {
    const h = setup();
    expect(await morning(h, old, '2026-12-14')).toBe(true);
    expect(await enqueueDeadlineDigest(h.db, { ...target, linkId: 'p1', role: 'parent' }, old, policy, at('2026-12-15'))).toBeTruthy();
    expect(await enqueueDeadlineDigest(h.db, target, old, policy, at('2026-12-15'))).toBeNull();
  });
});
