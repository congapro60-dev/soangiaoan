import { applyReportOverrides } from '../src/lib/classroom/reportOverrides.js';
import { mergeLiveInput } from '../src/lib/classroom/parentReportLive.js';
import { asProgram } from '../src/lib/classroom/reportStage.js';
import { MIN_REQUIREMENT_EVIDENCE } from '../src/lib/classroom/parentRequirements.js';
import { isRealDay, type ReportPeriod } from '../src/lib/classroom/reportPeriod.js';
import { LO_PERIODS } from '../src/lib/ssm/loClassScores.js';
import { lessonNumbers } from '../src/lib/ssm/loCatalog.js';
import type { LoHistoryRow } from '../src/lib/ssm/loHistory.js';
import type { LoMark } from '../src/lib/ssm/loScore.js';
import { buildLiveReport, type LiveSource } from './_parent-live.js';

const isMark = (mark: unknown): mark is LoMark => mark === 'N'
  || (typeof mark === 'number' && mark >= 0 && mark <= 4 && Number.isInteger(mark * 2));

/** Chỉ chuyển trường công khai. Không mang theo bài giải hoặc ghi chú nội bộ gắn vào từng tiêu chí. */
export const publicLoHistory = ({ loHistory, loHistoryThrough, pendingReview }: { loHistory?: unknown; loHistoryThrough?: unknown; pendingReview?: unknown }) => {
  if (typeof loHistoryThrough !== 'string' || !isRealDay(loHistoryThrough)) return {};
  const rows: LoHistoryRow[] = [];
  const pending = Array.isArray(pendingReview) ? pendingReview.flatMap(p =>
    typeof p?.title === 'string' && p.title.trim() && typeof p.day === 'string' && isRealDay(p.day) && p.day <= loHistoryThrough
      ? [{title:p.title.trim().slice(0,240), day:p.day}] : []) : [];
  for (const row of Array.isArray(loHistory) ? loHistory : []) {
    if (!row || typeof row.loCode !== 'string' || typeof row.description !== 'string'
      || !Array.isArray(row.lessons) || !row.lessons.every((lesson: unknown) => typeof lesson === 'string')
      || !Number.isSafeInteger(row.count) || row.count < 1 || !isMark(row.best)
      || !row.periods || typeof row.periods !== 'object' || Array.isArray(row.periods)) continue;
    const periods: LoHistoryRow['periods'] = {};
    for (const key of LO_PERIODS) {
      const mark: unknown = row.periods[key];
      if (isMark(mark) && (mark === 'N' || (row.best !== 'N' && mark <= row.best))) periods[key] = mark;
    }
    const allowed = new Set(row.lessons.flatMap(lessonNumbers).map((n:number) => 'Bài ' + n));
    const lessonEvidence = [];
    if (Array.isArray(row.lessonEvidence)) for (const p of row.lessonEvidence) {
      if (!p || !allowed.delete(p.lesson) || !Number.isSafeInteger(p.questions) || p.questions < 0
        || !Number.isFinite(p.earned) || !Number.isFinite(p.possible) || p.earned < 0
        || p.possible <= 0 || p.earned > p.possible) continue;
      lessonEvidence.push({ lesson:p.lesson, questions:p.questions, earned:p.earned, possible:p.possible });
    }
    const result: LoHistoryRow = { loCode: row.loCode, description: row.description, lessons: row.lessons, periods, best: row.best, count: row.count };
    if (lessonEvidence.length) result.lessonEvidence = lessonEvidence;
    const family = row.family;
    if (family && Number.isSafeInteger(family.questions) && family.questions > 0 && isMark(family.best)
      && (family.best === 'N' || (family.questions >= MIN_REQUIREMENT_EVIDENCE && row.best !== 'N' && family.best <= row.best))) {
      const filtered: LoHistoryRow['periods'] = {};
      for (const key of LO_PERIODS) {
        const mark = family.periods?.[key], max = periods[key];
        if (isMark(mark) && mark !== 'N' && typeof max === 'number' && mark <= max
          && family.best !== 'N' && mark <= family.best) filtered[key] = mark;
      }
      result.family = {questions:family.questions, best:family.best, periods:filtered};
    }
    const latest = row.latest;
    if (typeof latest?.day === 'string' && isRealDay(latest.day) && latest.day <= loHistoryThrough
      && isMark(latest.mark) && latest.mark !== 'N' && row.best !== 'N' && latest.mark <= row.best) {
      result.latest = { day: latest.day, mark: latest.mark };
      if (result.family && Number.isSafeInteger(latest.questions) && latest.questions > 0
        && latest.questions <= result.family.questions) result.latest.questions = latest.questions;
    }
    rows.push(result);
  }
  return rows.length || pending.length ? { loHistory: rows, loHistoryThrough, ...(pending.length ? {pendingReview:pending} : {}) } : {};
};

/** Both portals use the same published snapshot, live data, fallback and final teacher overrides. */
export const publishedReportInput = (data: FirebaseFirestore.DocumentData, live: LiveSource | null): unknown => {
  let input: unknown = null;
  try { input = JSON.parse(String(data.inputJson || 'null')); } catch { /* broken snapshot is omitted */ }
  if (!data.studentId || (input as { report?: { studentId?: unknown } } | null)?.report?.studentId !== data.studentId
    || (live && live.studentId !== data.studentId)) return null;
  if (input && live && data.live === true) {
    try {
      const period: ReportPeriod = { kind: data.kind, from: data.from, to: data.to, ...(typeof data.hk2From === 'string' ? { hk2From: data.hk2From } : {}) };
      input = mergeLiveInput(input as never, buildLiveReport(live, period, asProgram(data.program)).printInput);
    } catch (error) { console.error('[parent-portal] không dựng lại được báo cáo, dùng bản đã công bố:', error); }
  }
  if (input && typeof data.overridesJson === 'string') {
    try { input = applyReportOverrides(input as never, JSON.parse(data.overridesJson)); } catch { /* malformed override leaves published snapshot */ }
  }
  const { loHistory, loHistoryThrough, pendingReview, ...rest } = input as Record<string, unknown>;
  return { ...rest, ...publicLoHistory({ loHistory, loHistoryThrough, pendingReview }) };
};
