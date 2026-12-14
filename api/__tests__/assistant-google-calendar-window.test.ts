import { describe, expect, it } from 'vitest';
import { calendarWindow } from '../_assistant-google-workspace.js';

describe('calendarWindow', () => {
  // 14/12/2026 15:30 giờ VN = 08:30 UTC
  const now = Date.UTC(2026, 11, 14, 8, 30);
  it('ngày mai = trọn ngày 15/12 giờ VN', () => {
    const w = calendarWindow('lịch dạy ngày mai của tôi thế nào?', now);
    expect(new Date(w.from).toISOString()).toBe('2026-12-14T17:00:00.000Z');
    expect(new Date(w.to).toISOString()).toBe('2026-12-15T17:00:00.000Z');
    expect(w.label).toBe('ngày mai');
  });
  it('hôm nay = từ bây giờ tới hết ngày VN', () => {
    const w = calendarWindow('hôm nay tôi có lịch gì', now);
    expect(w.from).toBe(now);
    expect(new Date(w.to).toISOString()).toBe('2026-12-14T17:00:00.000Z');
  });
  it('mặc định 7 ngày', () => {
    expect(calendarWindow('lịch', now).label).toBe('7 ngày tới');
  });
});
