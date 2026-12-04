import snapshotText from '../../../data/liveLessonPackages/banToan-w5-w6.snapshot.json?raw';
import batch2Text from '../../../data/liveLessonPackages/banToan-w11-batch2.snapshot.json?raw';
import type {
  AiErrorOfTheWeek,
  Checkpoint,
  CurriculumBridge,
  EvidenceRule,
  GlossaryItem,
  LanguageDemand,
  LiveLessonV4Contract,
  PublicTvScreen,
  Objective,
  ScaffoldSet,
  TaskVariant,
  TimelineBlock,
  V4SourceContent,
  V4LessonMode,
  V4Route,
} from './types';

type SourceLessonKind = 'formation' | 'practice';
type SourceExerciseLevel = 'NB' | 'TH' | 'VD';

interface SourceExample {
  question: string;
  solution: string;
  sourceRef?: string;
}

interface SourceExercise {
  level: SourceExerciseLevel;
  question: string;
  answer: string;
  sourceRef?: string;
}

interface SourceLessonSpec {
  key: string;
  grade: number;
  week: number;
  period: number;
  lessonSequence?: number;
  kind: SourceLessonKind;
  selfChoice: boolean;
  title: string;
  focus: string;
  boardKnowledge?: string | string[];
  formulas: string[];
  examples: SourceExample[];
  exercises: SourceExercise[];
  quick: SourceExample[];
  mistakes: string[];
  /** Override timeline theo Gate D từng bài (thầy duyệt dải phút riêng). Không có → TIMELINE chung. */
  timelineKey?: string;
  guidingQuestion?: string;
  languageObjective?: string;
  globalCompetency?: string;
  digitalCompetency?: string;
  boardPlan?: Array<{ section: string; content: string; phase?: string; persistent?: boolean }>;
  screenPlan?: {
    teacher: string;
    student: string;
    activities?: Array<{ phase: string; teacher: string; student: string; prompt: string; tv: string; fallback: string }>;
  };
  languageSupport?: {
    coreTerms: string[];
    languageObjective: string;
    frames: string[];
    motherTongueBridge: string;
    fading: string;
  };
}

type SourceScreenActivity = NonNullable<NonNullable<SourceLessonSpec['screenPlan']>['activities']>[number];

interface SourceAiError {
  key: string;
  category: 'Lỗi khái niệm' | 'Lỗi đại số' | 'Lỗi logic' | 'Thiếu điều kiện';
  wrongSolution: string;
  correction: string;
  proof: string;
  whyAiError: string;
  teacherPrompt: string;
  studentProduct: string;
  boardPrompt: string;
  libraryTitle: string;
}

interface SourceSnapshot {
  schemaVersion: 1;
  generatedAt: string;
  source: { directoryHint: string; files: Record<string, string>; fingerprint: string };
  lessonSpecs: SourceLessonSpec[];
  aiErrors: Record<string, SourceAiError>;
}

export interface BanToanV4PackageMetadata {
  packageId: string;
  sourceKey: string;
  title: string;
  grade: number;
  week: number;
  period: number;
  kind: SourceLessonKind;
  selfChoice: boolean;
  lessonMode: V4LessonMode;
  sourceFingerprint: string;
  releaseStatus: 'candidate';
}

const TIMELINE: ReadonlyArray<readonly [string, number, number, string, string]> = [
  ['P00', 0, 180, 'S0', 'opening'],
  ['P03', 180, 300, 'S1', 'guidingQuestion'],
  ['P05', 300, 480, 'S2', 'goals'],
  ['P08', 480, 960, 'S3', 'knowledgeCycle'],
  ['P16', 960, 1140, 'S4', 'aiError'],
  ['P19', 1140, 1200, 'S5', 'grouping'],
  ['P20', 1200, 1620, 'S6', 'differentiatedPractice'],
  ['P27', 1620, 1800, 'S7', 'postCheck'],
  ['P30', 1800, 2100, 'S8', 'quickCheck'],
  ['P35', 2100, 2280, 'S9', 'summary'],
  ['P38', 2280, 2400, 'S10', 'exitTicket'],
];

// Timeline theo Gate D từng bài — thầy duyệt dải phút riêng (bản ghi nằm trong
// mục "Kiểm nhanh trước khi nộp" của Gate D). Bài không khai báo timelineKey
// thì chạy TIMELINE chung phía trên.
const TIMELINE_BY_KEY: Readonly<Record<string, ReadonlyArray<readonly [string, number, number, string, string]>>> = {
  // gateD78 — "Hai mặt phẳng song song" (11-11-78): phân bổ 1-2-3-5-3-1-7-3-5-8-2 phút.
  gateD78: [
    ['P00', 0, 60, 'S0', 'opening'],
    ['P01', 60, 180, 'S1', 'guidingQuestion'],
    ['P03', 180, 300, 'S2', 'goals'],
    ['P05', 300, 600, 'S3', 'knowledgeCycle'],
    ['P10', 600, 780, 'S4', 'aiError'],
    ['P13', 780, 840, 'S5', 'grouping'],
    ['P14', 840, 1260, 'S6', 'differentiatedPractice'],
    ['P21', 1260, 1440, 'S7', 'postCheck'],
    ['P24', 1440, 1740, 'S8', 'quickCheck'],
    ['P29', 1740, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD79 — "Hai mặt phẳng song song — Tiết 3" (11-11-79): phân bổ 1-4-2-5-3-1-8-5-6-3-2 phút.
  gateD79: [
    ['P00', 0, 60, 'S0', 'opening'],
    ['P01', 60, 300, 'S1', 'guidingQuestion'],
    ['P03', 300, 420, 'S2', 'goals'],
    ['P05', 420, 720, 'S3', 'knowledgeCycle'],
    ['P10', 720, 900, 'S4', 'aiError'],
    ['P13', 900, 960, 'S5', 'grouping'],
    ['P14', 960, 1440, 'S6', 'differentiatedPractice'],
    ['P21', 1440, 1740, 'S7', 'postCheck'],
    ['P24', 1740, 2100, 'S8', 'quickCheck'],
    ['P29', 2100, 2280, 'S9', 'summary'],
    ['P37', 2280, 2400, 'S10', 'exitTicket'],
  ],
  // gateD77 — "Nguyên hàm — Tiết 2" (12-11-77): phân bổ 1-5-3-4-3-1-5-4-7-5-2 phút.
  gateD77: [
    ['P00', 0, 60, 'S0', 'opening'],
    ['P01', 60, 360, 'S1', 'guidingQuestion'],
    ['P03', 360, 540, 'S2', 'goals'],
    ['P05', 540, 780, 'S3', 'knowledgeCycle'],
    ['P10', 780, 960, 'S4', 'aiError'],
    ['P13', 960, 1020, 'S5', 'grouping'],
    ['P14', 1020, 1320, 'S6', 'differentiatedPractice'],
    ['P21', 1320, 1560, 'S7', 'postCheck'],
    ['P24', 1560, 1980, 'S8', 'quickCheck'],
    ['P29', 1980, 2280, 'S9', 'summary'],
    ['P37', 2280, 2400, 'S10', 'exitTicket'],
  ],
  // gateD1278 — "Khoảng biến thiên và khoảng tứ phân vị" (12-11-78): phân bổ 1-4-3-4-3-1-8-5-6-3-2 phút.
  gateD1278: [
    ['P00', 0, 60, 'S0', 'opening'],
    ['P01', 60, 300, 'S1', 'guidingQuestion'],
    ['P03', 300, 480, 'S2', 'goals'],
    ['P05', 480, 720, 'S3', 'knowledgeCycle'],
    ['P10', 720, 900, 'S4', 'aiError'],
    ['P13', 900, 960, 'S5', 'grouping'],
    ['P14', 960, 1440, 'S6', 'differentiatedPractice'],
    ['P21', 1440, 1740, 'S7', 'postCheck'],
    ['P24', 1740, 2100, 'S8', 'quickCheck'],
    ['P29', 2100, 2340, 'S9', 'summary'],
    ['P37', 2340, 2400, 'S10', 'exitTicket'],
  ],
  // gateD1279 — "Các số đặc trưng đo mức độ phân tán — Tiết 2" (12-11-79): phân bổ 1-4-2-5-2-1-8-2-7-4-4 phút.
  gateD1279: [
    ['P00', 0, 60, 'S0', 'opening'],
    ['P01', 60, 300, 'S1', 'guidingQuestion'],
    ['P03', 300, 420, 'S2', 'goals'],
    ['P05', 420, 720, 'S3', 'knowledgeCycle'],
    ['P10', 720, 840, 'S4', 'aiError'],
    ['P13', 840, 900, 'S5', 'grouping'],
    ['P14', 900, 1380, 'S6', 'differentiatedPractice'],
    ['P21', 1380, 1500, 'S7', 'postCheck'],
    ['P24', 1500, 1920, 'S8', 'quickCheck'],
    ['P29', 1920, 2160, 'S9', 'summary'],
    ['P37', 2160, 2400, 'S10', 'exitTicket'],
  ],
  // gateD101288 — "Các số đặc trưng đo xu thế trung tâm — Tiết 2: Tứ phân vị và Mốt" (10-12-88):
  // Phân bổ 3-2-3-8-3-1-7-3-5-3-2 phút (P0–P40).
  gateD101288: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 300, 'S1', 'guidingQuestion'],
    ['P05', 300, 480, 'S2', 'goals'],
    ['P08', 480, 960, 'S3', 'knowledgeCycle'],
    ['P16', 960, 1140, 'S4', 'aiError'],
    ['P19', 1140, 1200, 'S5', 'grouping'],
    ['P20', 1200, 1620, 'S6', 'differentiatedPractice'],
    ['P27', 1620, 1800, 'S7', 'postCheck'],
    ['P30', 1800, 2100, 'S8', 'quickCheck'],
    ['P35', 2100, 2280, 'S9', 'summary'],
    ['P38', 2280, 2400, 'S10', 'exitTicket'],
  ],
  // gateD111282 — "Các số đặc trưng đo xu thế trung tâm — Tiết 2: Tứ phân vị và Mốt của mẫu số liệu ghép nhóm" (11-12-82):
  // Phân bổ 3-4-2-5-3-1-8-3-5-3-3 phút (P0–P40).
  gateD111282: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 840, 'S3', 'knowledgeCycle'],
    ['P14', 840, 1020, 'S4', 'aiError'],
    ['P17', 1020, 1080, 'S5', 'grouping'],
    ['P18', 1080, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD121283 — "Nguyên hàm — Tiết 4: Nguyên hàm của hàm số lũy thừa" (12-12-83):
  // Phân bổ 3-4-2-6-3-1-7-3-5-3-3 phút (P0–P40).
  gateD121283: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 900, 'S3', 'knowledgeCycle'],
    ['P15', 900, 1080, 'S4', 'aiError'],
    ['P18', 1080, 1140, 'S5', 'grouping'],
    ['P19', 1140, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD121284 — "Nguyên hàm — Tiết 5: Nguyên hàm của hàm số mũ" (12-12-84):
  // Phân bổ 3-4-2-6-3-1-7-3-5-3-3 phút (P0–P40).
  gateD121284: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 900, 'S3', 'knowledgeCycle'],
    ['P15', 900, 1080, 'S4', 'aiError'],
    ['P18', 1080, 1140, 'S5', 'grouping'],
    ['P19', 1140, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD121285 — "Nguyên hàm — Tiết 6: Nguyên hàm của hàm số lượng giác" (12-12-85):
  // Phân bổ 3-4-2-6-3-1-7-3-5-3-3 phút (P0–P40).
  gateD121285: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 900, 'S3', 'knowledgeCycle'],
    ['P15', 900, 1080, 'S4', 'aiError'],
    ['P18', 1080, 1140, 'S5', 'grouping'],
    ['P19', 1140, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD121286 — "Phương sai và độ lệch chuẩn — Tiết 2: Sử dụng phương sai, độ lệch chuẩn đo độ rủi ro" (12-12-86):
  // Phân bổ 3-4-2-6-3-1-7-3-5-3-3 phút (P0–P40).
  gateD121286: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 900, 'S3', 'knowledgeCycle'],
    ['P15', 900, 1080, 'S4', 'aiError'],
    ['P18', 1080, 1140, 'S5', 'grouping'],
    ['P19', 1140, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD121287 — "Phương sai và độ lệch chuẩn — Tiết 3: Luyện tập" (12-12-87):
  // Phân bổ 3-4-2-6-3-1-7-3-5-3-3 phút (P0–P40).
  gateD121287: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 900, 'S3', 'knowledgeCycle'],
    ['P15', 900, 1080, 'S4', 'aiError'],
    ['P18', 1080, 1140, 'S5', 'grouping'],
    ['P19', 1140, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
  // gateD121282 — "Nguyên hàm — Tiết 3: Tính chất cơ bản của nguyên hàm" (12-12-82):
  // Phân bổ 3-4-2-6-3-1-7-3-5-3-3 phút (P0–P40).
  gateD121282: [
    ['P00', 0, 180, 'S0', 'opening'],
    ['P03', 180, 420, 'S1', 'guidingQuestion'],
    ['P07', 420, 540, 'S2', 'goals'],
    ['P09', 540, 900, 'S3', 'knowledgeCycle'],
    ['P15', 900, 1080, 'S4', 'aiError'],
    ['P18', 1080, 1140, 'S5', 'grouping'],
    ['P19', 1140, 1560, 'S6', 'differentiatedPractice'],
    ['P26', 1560, 1740, 'S7', 'postCheck'],
    ['P29', 1740, 2040, 'S8', 'quickCheck'],
    ['P34', 2040, 2220, 'S9', 'summary'],
    ['P37', 2220, 2400, 'S10', 'exitTicket'],
  ],
};

// V7.2 keeps the lesson at 40 minutes but gives practice its own questions
// and enough time to move from core work to extension.
const V72_TIMELINE: ReadonlyArray<readonly [string, number, number, string, string]> = [
  ['P00', 0, 180, 'S0', 'opening'],
  ['P02', 180, 300, 'S1', 'prediction'],
  ['P04', 300, 420, 'S2', 'goals'],
  ['P07', 420, 660, 'S3', 'explore'],
  ['P09', 660, 780, 'S4', 'quick1'],
  ['P11', 780, 960, 'S5', 'generalize'],
  ['P13', 960, 1080, 'S6', 'quick2'],
  ['P15', 1080, 1320, 'S7', 'verify'],
  ['P18', 1320, 1500, 'S8', 'anchor'],
  ['P20', 1500, 1620, 'S9', 'example'],
  ['P22', 1620, 2040, 'S10', 'practice'],
  ['P34', 2040, 2160, 'S11', 'compare'],
  ['P36', 2160, 2340, 'S12', 'exit'],
  ['P39', 2340, 2400, 'S13', 'selfAssessment'],
];

// V7.2 is the activity-first classroom contract for the two rollout weeks.
// P31 still has a separate hand-authored runtime contract; this predicate only
// controls the generic adapter used by the other source packages.
const isV72 = (spec: SourceLessonSpec): boolean => spec.week === 5 || spec.week === 6;

// Fix2: mọi liên kết nhiệm vụ (checkpoint, aiError, evidence, fading, language,
// grouping) suy theo PHASE của timeline đang chạy thay vì id chặng cứng của
// template. Bài Gate D có dải phút riêng (timelineKey) đổi id chặng (vd 78:
// aiError là P10 chứ không phải P16) nên id cứng làm nhiệm vụ biến mất khỏi
// màn hình HS. Fallback luôn là id template ⇒ template giữ hành vi 100% cũ.
const timelineBeatsFor = (spec: SourceLessonSpec): ReadonlyArray<readonly [string, number, number, string, string]> => {
  if (isV72(spec)) return V72_TIMELINE;
  return (spec.timelineKey ? TIMELINE_BY_KEY[spec.timelineKey] : undefined) ?? TIMELINE;
};

const beatIdForPhase = (spec: SourceLessonSpec, phase: string, templateFallback: string): string =>
  timelineBeatsFor(spec).find((beat) => beat[4] === phase)?.[0] ?? templateFallback;

const TERM_LIBRARY: ReadonlyArray<{
  id: string;
  vietnamese: string;
  translations: { en: string; ja: string; ko: string; zh: string };
  explanation: string;
}> = [
  { id: 'du-kien', vietnamese: 'dữ kiện', translations: { en: 'given information', ja: '与えられた情報', ko: '주어진 정보', zh: '已知条件' }, explanation: 'Thông tin đã cho trong đề hoặc tình huống.' },
  { id: 'dieu-kien', vietnamese: 'điều kiện', translations: { en: 'condition', ja: '条件', ko: '조건', zh: '条件' }, explanation: 'Điều phải được giữ đúng khi giải hoặc mô hình hóa.' },
  { id: 'lap-luan', vietnamese: 'lập luận', translations: { en: 'reasoning', ja: '推論', ko: '추론', zh: '推理' }, explanation: 'Chuỗi lý do nối dữ kiện, phép làm và kết luận.' },
  { id: 'phep-kiem', vietnamese: 'phép kiểm', translations: { en: 'verification', ja: '検証', ko: '검증', zh: '验证' }, explanation: 'Cách thử độc lập để biết kết quả hoặc kết luận có đúng không.' },
  { id: 'nghiem', vietnamese: 'nghiệm', translations: { en: 'solution', ja: '解', ko: '해', zh: '解' }, explanation: 'Giá trị hoặc đối tượng làm mệnh đề/toán tử cần xét trở thành đúng.' },
  { id: 'ket-luan', vietnamese: 'kết luận', translations: { en: 'conclusion', ja: '結論', ko: '결론', zh: '结论' }, explanation: 'Điều được khẳng định sau khi dựa trên dữ kiện và lập luận.' },
  { id: 'cong-thuc', vietnamese: 'công thức', translations: { en: 'formula', ja: '公式', ko: '공식', zh: '公式' }, explanation: 'Biểu thức khái quát dùng để tính hoặc suy luận.' },
];

function parseSnapshot(raw: string, label: string, expectedCount: number | null): SourceSnapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error(`Không đọc được snapshot Ban Toán ${label}.`);
  }
  if (!parsed || typeof parsed !== 'object') throw new Error(`Snapshot Ban Toán ${label} không hợp lệ.`);
  const snapshot = parsed as Partial<SourceSnapshot>;
  if (snapshot.schemaVersion !== 1
    || !snapshot.source?.fingerprint
    || !Array.isArray(snapshot.lessonSpecs)
    || (expectedCount !== null && snapshot.lessonSpecs.length !== expectedCount)
    || !snapshot.aiErrors) {
    throw new Error(`Snapshot Ban Toán ${label} phải có schema 1${expectedCount === null ? '' : `, ${expectedCount} bài`} và AI error tương ứng.`);
  }
  const seen = new Set<string>();
  for (const spec of snapshot.lessonSpecs) {
    if (!spec.key || seen.has(spec.key)) throw new Error(`Snapshot ${label} có key trùng hoặc rỗng: ${spec.key}.`);
    seen.add(spec.key);
    if (spec.examples?.length !== 2 || spec.exercises?.length !== 6 || !(spec.quick?.length === 2 || spec.quick?.length === 3)) {
      throw new Error(`Snapshot ${label} sai số lượng nội dung ở ${spec.key}.`);
    }
    if (!snapshot.aiErrors[spec.key]) throw new Error(`Snapshot ${label} thiếu AI error ở ${spec.key}.`);
  }
  return snapshot as SourceSnapshot;
}

const MAIN_SNAPSHOT = parseSnapshot(snapshotText, 'W5–W6', 51);
const BATCH2_SNAPSHOT = parseSnapshot(batch2Text, 'W11 batch2', null);

// `source` của SNAPSHOT giữ của MAIN (fingerprint provenance W5–W6): fingerprint
// batch2 không dùng được cho contract — validateContract bắt buộc hex-64.
const SNAPSHOT: SourceSnapshot = {
  ...MAIN_SNAPSHOT,
  lessonSpecs: [...MAIN_SNAPSHOT.lessonSpecs, ...BATCH2_SNAPSHOT.lessonSpecs],
  aiErrors: { ...MAIN_SNAPSHOT.aiErrors, ...BATCH2_SNAPSHOT.aiErrors },
};

// Chống trùng key XUYÊN file (mỗi file tự kiểm trong parseSnapshot ở trên).
// Duyệt cả aiErrors để bắt "aiError mồ côi" trong batch2 ghi đè im lặng của MAIN:
// key aiErrors của mỗi file phải khớp spec của CHÍNH file đó, nếu không khi merge
// sẽ clobber aiError hợp lệ của file kia.
{
  const globalKeys = new Set<string>();
  for (const key of SNAPSHOT.lessonSpecs.map((spec) => spec.key)) {
    if (globalKeys.has(key)) throw new Error(`Key trùng giữa 2 snapshot: ${key}.`);
    globalKeys.add(key);
  }
  for (const snapshot of [MAIN_SNAPSHOT, BATCH2_SNAPSHOT]) {
    const specKeys = new Set(snapshot.lessonSpecs.map((spec) => spec.key));
    for (const key of Object.keys(snapshot.aiErrors)) {
      if (!specKeys.has(key)) throw new Error(`AI error mồ côi không khớp spec trong cùng snapshot: ${key}.`);
    }
  }
}

const SPECS_BY_KEY = new Map(SNAPSHOT.lessonSpecs.map((spec) => [spec.key, spec]));

/** Tên hiển thị ngắn, cùng kiểu với bài demo; sourceKey vẫn là định danh kỹ thuật. */
export function getBanToanV4DisplayTitle(sourceKey: string): string {
  const spec = SPECS_BY_KEY.get(sourceKey);
  if (!spec) throw new Error(`Không tìm thấy sourceKey Ban Toán: ${sourceKey}.`);
  const sequence = SNAPSHOT.lessonSpecs
    .filter((item) => item.grade === spec.grade && item.week === spec.week)
    .sort((left, right) => left.period - right.period)
    .findIndex((item) => item.key === sourceKey);
  return `${spec.title} — Tiết ${sequence + 1}`;
}

function modeFor(spec: SourceLessonSpec): V4LessonMode {
  return spec.selfChoice ? 'elective-practice' : spec.kind;
}

/**
 * Hai bài này mang mã 79/80 nhưng PPCT 2026–2027 là tiết 81/82. Chỉ đổi số tiết hiển thị;
 * mã bài và packageId giữ nguyên để không mất liên kết với bài làm đã lưu.
 */
export const PPCT_PERIOD_OVERRIDE: Readonly<Record<string, number>> = {
  '10-11-79': 81,
  '10-11-80': 82,
};

export function getBanToanV4PpctPeriod(sourceKey: string): number | undefined {
  return PPCT_PERIOD_OVERRIDE[sourceKey] ?? SPECS_BY_KEY.get(sourceKey)?.period;
}

function packageIdFor(spec: SourceLessonSpec): string {
  return `g${spec.grade}_w${spec.week}_p${spec.period}_v4`;
}

function aiErrorCategory(category: SourceAiError['category']): AiErrorOfTheWeek['category'] {
  const map: Record<SourceAiError['category'], AiErrorOfTheWeek['category']> = {
    'Lỗi khái niệm': 'Conceptual',
    'Lỗi đại số': 'Algebraic',
    'Lỗi logic': 'Logical',
    'Thiếu điều kiện': 'Missing condition',
  };
  return map[category];
}

function activityFor(spec: SourceLessonSpec, phase: string): SourceScreenActivity | undefined {
  return spec.screenPlan?.activities?.find((activity) => activity.phase === phase);
}

function normalizeBoardKnowledge(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return (trimmed.length > 1800 ? trimmed.slice(0, 1800) : trimmed) || undefined;
  }
  if (Array.isArray(value)) {
    const text = value.filter((line): line is string => typeof line === 'string' && Boolean(line.trim())).join('\n').trim();
    return (text.length > 1800 ? text.slice(0, 1800) : text) || undefined;
  }
  return undefined;
}

function boardTextFor(spec: SourceLessonSpec, section: string, phase: string | undefined, fallback: string): string {
  const rows = (spec.boardPlan ?? [])
    .filter((item) => item.section === section && (!phase || !item.phase || item.phase === phase))
    .map((item) => item.content.trim())
    .filter(Boolean);
  if (rows.length > 0) return rows.slice(0, 4).join('\n');
  const boardKnowledgeText = normalizeBoardKnowledge(spec.boardKnowledge);
  if (section === 'BẢNG LỚN' && boardKnowledgeText) {
    if (!phase || phase === 'explore' || phase === 'generalize' || phase === 'verify' || phase === 'anchor' || phase === 'knowledgeCycle') {
      return boardKnowledgeText;
    }
  }
  return fallback;
}

function sourceExerciseFor(spec: SourceLessonSpec, level: SourceExerciseLevel, index: number): SourceExercise {
  return spec.exercises.find((exercise) => exercise.level === level) ?? spec.exercises[index] ?? spec.exercises[0];
}

function commonSuccessCriteria(spec: SourceLessonSpec): string[] {
  return [
    `Xác định đúng công cụ hoặc điều kiện cần dùng cho ${spec.focus}.`,
    'Trình bày ít nhất một bước có căn cứ bằng ký hiệu, hình hoặc lời nói.',
    'Kiểm tra kết quả bằng phép thử, trường hợp đặc biệt hoặc điều kiện của đề.',
  ];
}

function buildSourceContent(spec: SourceLessonSpec): V4SourceContent {
  return {
    formulas: spec.formulas.map((formula) => formula.trim()).filter(Boolean),
    boardKnowledge: normalizeBoardKnowledge(spec.boardKnowledge),
    examples: spec.examples.map((example, index) => ({
      question: example.question,
      solution: example.solution,
      sourceRef: example.sourceRef ?? `ban-toan:${spec.key}:example-${index + 1}`,
    })),
    exercises: spec.exercises.map((exercise, index) => ({
      level: exercise.level,
      question: exercise.question,
      answer: exercise.answer,
      sourceRef: exercise.sourceRef ?? `ban-toan:${spec.key}:exercise-${index + 1}`,
    })),
    quickChecks: spec.quick.map((quick, index) => ({
      question: quick.question,
      solution: quick.solution,
      sourceRef: quick.sourceRef ?? `ban-toan:${spec.key}:quick-${index + 1}`,
    })),
    mistakes: [...spec.mistakes],
  };
}

function buildGlossary(spec: SourceLessonSpec): GlossaryItem[] {
  const requested = new Set(['dữ kiện', 'điều kiện', 'lập luận', 'phép kiểm', 'nghiệm', 'kết luận', 'công thức']);
  for (const term of spec.languageSupport?.coreTerms ?? []) {
    const normalized = term.toLowerCase();
    for (const item of TERM_LIBRARY) if (normalized.includes(item.vietnamese)) requested.add(item.vietnamese);
  }
  return TERM_LIBRARY
    .filter((item) => requested.has(item.vietnamese))
    .map((item) => ({
      id: item.id,
      vietnamese: item.vietnamese,
      translations: item.translations,
      plainExplanationVi: item.explanation,
      plainExplanationByLanguage: {
        en: item.explanation,
        ja: item.explanation,
        ko: item.explanation,
        zh: item.explanation,
      },
      sourceRef: `ban-toan:${spec.key}:glossary-baseline`,
      reviewer: 'v4-source-structure-review',
      version: '2026-08-30',
      status: 'approved',
    }));
}

function buildTimeline(spec: SourceLessonSpec, error: SourceAiError, postCheckId: string): TimelineBlock[] {
  const beats = timelineBeatsFor(spec);
  return beats.map(([id, startSeconds, endSeconds, tvScreenId, phase]) => {
    const sourcePhase: Record<string, string> = {
      opening: 'Khởi động', prediction: 'Khởi động', goals: 'Xác định mục tiêu',
      explore: 'HĐ1', quick1: 'Kiểm tra nhanh', generalize: 'HĐ1', quick2: 'Kiểm tra nhanh',
      verify: 'HĐ1', anchor: 'HĐ1', example: 'HĐ2', practice: 'HĐ2', compare: 'Kiểm tra nhanh',
      exit: 'Sơ kết', selfAssessment: 'Sơ kết',
    };
    const activity = activityFor(spec, sourcePhase[phase] ?? phase);
    const phaseLabel = phase === 'aiError' ? 'THINK → AI → VERIFY' : phase;
    const teacherScript = phase === 'aiError'
      ? `${error.teacherPrompt} ${error.studentProduct}`
      : activity?.teacher ?? spec.screenPlan?.teacher ?? `GV dẫn dắt hoạt động ${phaseLabel} cho ${spec.focus}.`;
    const studentAction = phase === 'aiError'
      ? 'Dự đoán trước, tìm lỗi, phân loại, sửa và chứng minh vào vở; sau đó trao đổi với bạn.'
      : activity?.student ?? spec.screenPlan?.student ?? `HS thực hiện ${phaseLabel}, nói căn cứ và ghi bằng chứng ngắn.`;
    const boardLarge = phase === 'aiError'
      ? boardTextFor(spec, 'BẢNG LỚN', undefined, error.boardPrompt)
      : boardTextFor(spec, 'BẢNG LỚN', phase, phase === 'goals' ? 'MỤC TIÊU CHUNG DO LỚP TỔNG HỢP' : spec.focus);
    const boardSide = phase === 'aiError'
      ? boardTextFor(spec, 'BẢNG PHỤ', undefined, error.boardPrompt)
      : boardTextFor(spec, 'BẢNG PHỤ', phase, phase === 'goals' ? 'CÂU HỎI ĐỊNH HƯỚNG\nMỤC TIÊU CỦA HS' : 'TỪ KHÓA / KHUNG CÂU');
    let checkpointId: string | undefined;
    let checkpointIds: string[] | undefined;
    if (isV72(spec)) {
      if (id === 'P02') checkpointId = 'cp-guiding-question';
      if (id === 'P04') checkpointId = 'cp-student-goal';
      if (id === 'P09') checkpointId = 'cp-diagnostic-1';
      if (id === 'P13') checkpointId = 'cp-diagnostic-2';
      if (id === 'P15') checkpointId = 'cp-ai-error';
      if (id === 'P18') checkpointId = 'cp-route-choice';
      if (id === 'P22') checkpointIds = ['cp-practice-a', 'cp-practice-b', 'cp-practice-c', 'cp-practice-d', 'cp-practice-challenge'];
      if (id === 'P34') checkpointId = 'cp-compare';
      if (id === 'P36') checkpointId = 'cp-exit-ticket';
      if (id === 'P39') checkpointId = 'cp-self-assessment';
    } else {
      // Gate D từng bài: id chặng suy theo phase của timeline đang chạy
      // (template ⇒ trả đúng id cũ P03/P05/…; gateD78 ⇒ P01/P03/P05/P10/P13/P14/P21/P24/P37).
      const phaseBeat = (phaseName: string, templateFallback: string): string =>
        beats.find((beat) => beat[4] === phaseName)?.[0] ?? templateFallback;
      if (id === phaseBeat('guidingQuestion', 'P03')) checkpointId = 'cp-guiding-question';
      if (id === phaseBeat('goals', 'P05')) checkpointId = 'cp-student-goal';
      if (id === phaseBeat('knowledgeCycle', 'P08')) checkpointId = 'cp-diagnostic';
      if (id === phaseBeat('aiError', 'P16')) checkpointId = 'cp-ai-error';
      if (id === phaseBeat('grouping', 'P19')) checkpointId = 'cp-route-choice';
      if (id === phaseBeat('differentiatedPractice', 'P20')) checkpointId = 'cp-group-product';
      if (id === phaseBeat('postCheck', 'P27')) checkpointId = postCheckId;
      if (id === phaseBeat('quickCheck', 'P30')) checkpointId = 'cp-quick-check';
      if (id === phaseBeat('exitTicket', 'P38')) checkpointId = 'cp-exit-ticket';
    }
    return {
      id,
      label: `${id} · ${phaseLabel}`,
      startSeconds,
      endSeconds,
      teacherScript,
      tvScreenId,
      phase,
      studentAction,
      boardLarge,
      boardSide,
      ...(checkpointId ? { checkpointId } : {}),
      ...(checkpointIds ? { checkpointIds } : {}),
    };
  });
}

function buildScreens(spec: SourceLessonSpec, error: SourceAiError): { tv: LiveLessonV4Contract['projections']['tv']; screens: Array<{ id: string; title: string; body: string }>; studentScreens: Array<{ id: string; label: string; action: string }> } {
  const screens = [
    ['S0', 'BẮT ĐẦU KHI SẴN SÀNG', `Hôm nay: ${spec.title}\nQuan sát tình huống và đặt câu hỏi. Chưa cần biết đáp án.`],
    ['S1', 'CÂU HỎI ĐỊNH HƯỚNG', spec.guidingQuestion ?? `Làm thế nào giải thích được ${spec.focus}?`],
    ['S2', 'MỤC TIÊU DO LỚP TỔNG HỢP', 'Mỗi HS chọn mục tiêu và minh chứng phù hợp; GV tổng hợp mục tiêu chung.'],
    ['S3', 'CÔNG CỤ TOÁN HỌC', normalizeBoardKnowledge(spec.boardKnowledge) ?? (spec.formulas.slice(0, 3).join('\n') || spec.focus)],
    ['S4', 'THINK → AI → VERIFY', `${error.wrongSolution}\n\nTìm lỗi · phân loại · sửa · chứng minh.`],
    ['S5', 'CÂU HỎI NHÓM', `Cùng kiểm chứng: ${spec.focus}\nKhông công khai nhãn năng lực.`],
    ['S6', 'NHIỆM VỤ CÓ LỰA CHỌN', 'M — Củng cố · S — Chuẩn · C — Thử thách\nTiêu chí đích đến giống nhau.'],
    ['S7', 'POST-CHECK CÁ NHÂN', 'Mỗi HS tự làm một dữ kiện mới; không nhận câu trả lời thay từ nhóm.'],
    ['S8', 'KIỂM TRA NHANH', (spec.quick ?? []).map((item, index) => `${index + 1}. ${item.question}`).join('\n')],
    ['S9', 'ĐỐI CHIẾU MỤC TIÊU', 'Em đã có bằng chứng nào? Điều gì cần kiểm chứng tiếp?'],
    ['S10', 'EXIT TICKET', `Viết một kết luận có căn cứ về ${spec.focus}.`],
  ].map(([id, title, body]) => ({ id, title, body }));
  const studentScreens = [
    ['HS0', 'Sẵn sàng', 'Đọc tình huống; chưa cần gửi đáp án.'],
    ['HS1', 'Câu hỏi định hướng', 'Chọn hoặc viết điều em muốn biết.'],
    ['HS2', 'Mục tiêu cá nhân', 'Chọn 1–2 mục tiêu và minh chứng.'],
    ['HS3', 'Hình thành', 'Trả lời ngắn; mở glossary khi cần.'],
    ['HS4', 'AI Error', 'Tìm lỗi, sửa và chứng minh vào vở.'],
    ['HS5', 'Nhóm', 'Nhận câu hỏi chung; thiết bị đặt xuống khi trao đổi.'],
    ['HS6', 'Tuyến M/S/C', 'Tự chọn cửa vào; có thể đổi tuyến.'],
    ['HS7', 'Post-check', 'Tự giải dữ kiện mới và gửi bằng chứng cá nhân.'],
    ['HS8', 'Quick check', 'Trả lời nhanh rồi sửa một lỗi nếu có.'],
    ['HS9', 'Tự đánh giá', 'Đối chiếu mục tiêu và sản phẩm.'],
    ['HS10', 'Exit ticket', 'Viết kết luận có căn cứ.'],
  ].map(([id, label, action]) => ({ id, label, action }));
  return {
    tv: {
      screenIds: screens.map((screen) => screen.id),
      fields: ['cueId', 'screenId', 'status', 'showStats', 'participantCount', 'submittedCount', 'routeCounts', 'errorCategoryCounts', 'groupProgress', 'updatedAt'],
      maxStatCards: 4,
    },
    screens,
    studentScreens,
  };
}

function buildV72PublicScreens(spec: SourceLessonSpec, error: SourceAiError): PublicTvScreen[] {
  const activity = (phase: string): SourceScreenActivity | undefined => activityFor(spec, phase);
  const practice = [0, 1, 2, 4].map((index, itemIndex) => {
    const exercise = spec.exercises[index] ?? spec.exercises[itemIndex];
    return `${String.fromCharCode(65 + itemIndex)} · ${exercise?.question ?? spec.focus}`;
  });
  const challenge = spec.exercises[5]?.question ?? 'Thử một dữ kiện mới và nêu điều kiện cần kiểm.';
  const firstPrompt = activity('Khởi động')?.prompt ?? spec.guidingQuestion ?? `Em dự đoán bước đầu cho ${spec.focus} là gì?`;
  const goalPrompt = activity('Xác định mục tiêu')?.prompt ?? 'Em muốn tự làm được điều gì và sẽ tạo bằng chứng nào?';
  const explorePrompt = activity('HĐ1')?.prompt ?? spec.formulas.slice(0, 2).join('\n');
  const quickPrompt = activity('Kiểm tra nhanh')?.prompt ?? spec.quick[0]?.question ?? 'Trả lời nhanh rồi tự kiểm.';
  const groupPrompt = activity('HĐ2')?.prompt ?? `Cùng kiểm chứng ${spec.focus} bằng một sản phẩm có căn cứ.`;
  const summaryPrompt = activity('Sơ kết')?.prompt ?? `Đối chiếu bằng chứng cuối tiết với ${spec.focus}.`;
  const screens: PublicTvScreen[] = [
    { screenId: 'S0', label: 'KHỞI ĐỘNG · TÌNH HUỐNG', title: spec.title, body: firstPrompt, action: 'Quan sát, dự đoán và nói với bạn một căn cứ ban đầu.' },
    { screenId: 'S1', label: 'DỰ ĐOÁN', title: 'Em dự đoán điều gì?', body: firstPrompt, action: 'Gửi một dự đoán ngắn; chưa cần biết đáp án.' },
    { screenId: 'S2', label: 'MỤC TIÊU · TIẾNG NÓI HỌC SINH', title: 'Em muốn tự làm được gì?', body: goalPrompt, action: 'Chọn một mục tiêu và một sản phẩm sẽ chứng minh mục tiêu đó.' },
    { screenId: 'S3', label: 'KHÁM PHÁ', title: 'Nhìn dữ kiện trước khi dùng công thức', body: explorePrompt, action: 'Nêu dữ kiện, công cụ và điều kiện cần giữ.' },
    { screenId: 'S4', label: 'KIỂM TRA NHANH 1', title: 'Chọn bước tiếp theo', body: quickPrompt, action: 'Trả lời riêng rồi nói vì sao em chọn bước đó.' },
    { screenId: 'S5', label: 'KHÁI QUÁT', title: 'Từ ví dụ đến quy tắc', body: spec.formulas.slice(0, 3).join('\n') || spec.focus, action: 'Nói điều luôn đúng và điều kiện đi kèm.' },
    { screenId: 'S6', label: 'KIỂM TRA NHANH 2', title: 'Kiểm tra điều kiện', body: spec.quick[1]?.question ?? quickPrompt, action: 'Thế một trường hợp hoặc kiểm miền xác định.' },
    { screenId: 'S7', label: 'THINK → AI → VERIFY', title: 'Lời giải AI cần được kiểm chứng', body: `${error.wrongSolution}\n\n${error.teacherPrompt}`, action: 'Tìm lỗi, sửa, rồi ghi phép chứng minh.' },
    { screenId: 'S8', label: 'CHỐT CÔNG CỤ', title: 'Chọn cửa vào phù hợp', body: 'M · Củng cố\nS · Chuẩn\nC · Mở rộng\n\nCùng một chuẩn đích; mức hỗ trợ khác nhau.', action: 'Chọn theo nhu cầu hiện tại, không phải nhãn năng lực.' },
    { screenId: 'S9', label: 'VÍ DỤ NHANH', title: 'Thử một ví dụ có hướng dẫn', body: spec.examples[0]?.question ?? spec.focus, action: 'Làm từng bước; dừng để kiểm tra căn cứ.' },
    { screenId: 'S10', label: 'LUYỆN TẬP · 7 PHÚT', title: 'A → B → C → D', body: `${practice.join('\n')}\nChallenge · ${challenge}`, action: 'A và B là cốt lõi; xong thì sang C, sẵn sàng thì mở D và Challenge.' },
    { screenId: 'S11', label: 'SO SÁNH · PHẢN BIỆN', title: 'Hai cách viết có cùng ý nghĩa không?', body: spec.quick[0]?.question ?? spec.formulas[0] ?? spec.focus, action: 'Đối chiếu điều kiện, phép biến đổi và kết luận.' },
    { screenId: 'S12', label: 'EXIT TICKET', title: 'Bằng chứng cuối tiết', body: summaryPrompt, action: 'Viết một kết luận có căn cứ và một điều cần hỗ trợ.' },
    { screenId: 'S13', label: 'TỰ ĐÁNH GIÁ', title: 'Em đã tiến được bước nào?', body: 'Đọc lại MUST · SHOULD · COULD và chọn mức phù hợp với bằng chứng của em.', action: 'Chọn mức tự đánh giá; giữ nguyên câu mục tiêu để đối chiếu.' },
  ];
  return screens;
}

function buildContract(spec: SourceLessonSpec): LiveLessonV4Contract {
  const error = SNAPSHOT.aiErrors[spec.key];
  const postCheckId = isV72(spec) ? 'cp-exit-ticket' : 'cp-post-check';
  const successCriteria = commonSuccessCriteria(spec);
  const screens = buildScreens(spec, error);
  const v72Screens = isV72(spec) ? buildV72PublicScreens(spec, error) : undefined;
  const taskVariants: TaskVariant[] = (['M', 'S', 'C'] as const).map((route, index) => {
    const level: SourceExerciseLevel = route === 'M' ? 'NB' : route === 'S' ? 'TH' : 'VD';
    const exercise = sourceExerciseFor(spec, level, index);
    return {
      id: `task-${route.toLowerCase()}`,
      route,
      prompt: exercise.question,
      scaffoldSetId: `scaffold-${route.toLowerCase()}`,
      successCriteria: [...successCriteria],
      postCheckId,
      extension: route === 'C' ? spec.examples[1]?.question : undefined,
    };
  });
  const scaffoldSets: ScaffoldSet[] = (['M', 'S', 'C'] as const).map((route) => ({
    id: `scaffold-${route.toLowerCase()}`,
    route,
    hints: route === 'M'
      ? ['Đọc lại dữ kiện và khoanh đại lượng cần tìm.', 'Viết một bước theo khung câu trước khi tính.']
      : route === 'S'
        ? ['Nêu công cụ/công thức và lý do chọn.', 'Kiểm tra một trường hợp hoặc điều kiện sau khi làm.']
        : ['Tìm một phản ví dụ hoặc điều kiện biên.', 'Giải thích vì sao cách làm vẫn đúng khi dữ kiện thay đổi.'],
    sentenceFrames: spec.languageSupport?.frames?.slice(0, 2),
    glossaryRefs: TERM_LIBRARY.map((item) => item.id),
  }));
  const aiError: AiErrorOfTheWeek = {
    id: `ai-error-${spec.key}`,
    stepId: isV72(spec) ? 'P15' : beatIdForPhase(spec, 'aiError', 'P16'),
    category: aiErrorCategory(error.category),
    faultyStatement: error.wrongSolution,
    correction: error.correction,
    proof: error.proof,
  };
  const mathObjectives: Objective[] = isV72(spec) ? [
    { id: 'math-must', kind: 'math', text: `MUST · Tôi có thể nhận diện công cụ và dữ kiện cần dùng cho ${spec.focus}.` },
    { id: 'math-should', kind: 'math', text: `SHOULD · Tôi có thể giải quyết một nhiệm vụ về ${spec.focus} và trình bày một bước có căn cứ.` },
    { id: 'math-could', kind: 'math', text: 'COULD · Tôi có thể kiểm chứng kết quả, phát hiện một điều kiện bị bỏ sót và giải thích kết luận.' },
  ] : [
    { id: 'math-1', kind: 'math', text: `Nhận diện dữ kiện và công cụ cần dùng trong ${spec.focus}.` },
    { id: 'math-2', kind: 'math', text: `Vận dụng kiến thức để giải quyết một nhiệm vụ về ${spec.focus}.` },
    { id: 'math-3', kind: 'math', text: 'Kiểm chứng kết quả và giải thích kết luận bằng căn cứ.' },
  ];
  const languageDemands: LanguageDemand[] = [
    { stepId: isV72(spec) ? 'P02' : beatIdForPhase(spec, 'guidingQuestion', 'P03'), terms: ['dữ kiện', 'điều kiện'], sentenceFrames: spec.languageSupport?.frames?.slice(0, 2) ?? ['Em nhận thấy ___ vì ___.'] },
    { stepId: isV72(spec) ? 'P15' : beatIdForPhase(spec, 'aiError', 'P16'), terms: ['lập luận', 'phép kiểm'], sentenceFrames: ['Bước ___ chưa đúng vì ___.', 'Em kiểm chứng bằng ___.'] },
    { stepId: isV72(spec) ? 'P22' : beatIdForPhase(spec, 'postCheck', 'P27'), terms: ['nghiệm', 'kết luận'], sentenceFrames: ['Kết quả ___ đúng/sai vì ___.'] },
  ];
  const v72Practice = [
    ['cp-practice-a', 'A · CỐT LÕI', spec.exercises[0]?.question ?? spec.focus],
    ['cp-practice-b', 'B · CỐT LÕI', spec.exercises[1]?.question ?? spec.focus],
    ['cp-practice-c', 'C · TRƯỜNG HỢP ĐẶC BIỆT', spec.exercises[2]?.question ?? spec.focus],
    ['cp-practice-d', 'D · MỞ RỘNG', spec.exercises[4]?.question ?? spec.focus],
    ['cp-practice-challenge', 'CHALLENGE', spec.exercises[5]?.question ?? spec.focus],
  ] as const;
  const checkpoints: Checkpoint[] = isV72(spec) ? [
    { id: 'cp-guiding-question', stepId: 'P02', kind: 'in_class', prompt: spec.guidingQuestion ?? `Câu hỏi nào giúp giải thích ${spec.focus}?`, responseType: 'text', evidenceSignal: 'HS nêu dự đoán/câu hỏi gắn với nội dung Toán.', teacherNextActions: ['Chọn 2–3 câu hỏi để tổng hợp thành câu hỏi chung.'] },
    { id: 'cp-student-goal', stepId: 'P04', kind: 'in_class', prompt: 'Em muốn tự làm được điều gì và sẽ chứng minh bằng sản phẩm nào?', responseType: 'text', evidenceSignal: 'HS chọn mục tiêu cá nhân và minh chứng.', teacherNextActions: ['Tổng hợp mục tiêu chung sau lượt HS tự đặt mục tiêu.'] },
    { id: 'cp-diagnostic-1', stepId: 'P09', kind: 'in_class', prompt: `Bước đầu tiên nào giúp xử lý ${spec.focus}? Viết một lý do ngắn.`, responseType: 'text', evidenceSignal: 'HS bộc lộ điểm xuất phát về khái niệm/quy trình.', teacherNextActions: ['Đọc tín hiệu và chọn scaffold phù hợp.'] },
    { id: 'cp-diagnostic-2', stepId: 'P13', kind: 'in_class', prompt: spec.quick[0]?.question ?? `Kiểm tra một trường hợp của ${spec.focus}.`, responseType: 'text', evidenceSignal: 'HS kiểm một trường hợp trước khi khái quát.', teacherNextActions: ['Mở thảo luận ngắn về điều kiện hoặc bước hay nhầm.'] },
    { id: 'cp-ai-error', stepId: 'P15', kind: 'in_class', prompt: error.teacherPrompt, responseType: 'choice', evidenceSignal: 'HS phân loại lỗi, sửa lời giải và nêu phép chứng minh.', teacherNextActions: ['Ghi thẻ lỗi vào thư viện AI Error; hỏi vì sao AI có thể mắc lỗi.'] },
    { id: 'cp-route-choice', stepId: 'P18', kind: 'in_class', prompt: 'Chọn cửa vào M/S/C phù hợp với bằng chứng hiện tại; em có thể đổi tuyến.', responseType: 'route', evidenceSignal: 'HS tự chọn tuyến theo nhu cầu hiện tại, không bị gắn nhãn năng lực.', teacherNextActions: ['Dùng dữ liệu để điều phối hỗ trợ, không xếp hạng HS.'] },
    ...v72Practice.map(([id, label, prompt]) => ({ id, stepId: 'P22', kind: 'in_class' as const, prompt: `${label}: ${prompt}`, responseType: 'text' as const, evidenceSignal: `Sản phẩm ${label} được chấm riêng; ghi nhận Hint/Tool/revision.`, teacherNextActions: ['Xem đúng/sai theo từng bài; mời HS giải thích khi cần.'] })),
    { id: 'cp-compare', stepId: 'P34', kind: 'in_class', prompt: 'Hai cách viết có cùng ý nghĩa không? Nêu điều kiện cần kiểm.', responseType: 'text', evidenceSignal: 'HS phản biện cách viết và kiểm điều kiện.', teacherNextActions: ['Chốt một điểm giống và một điểm cần phân biệt.'] },
    { id: 'cp-exit-ticket', stepId: 'P36', kind: 'post_check', prompt: `Viết một kết luận có căn cứ về ${spec.focus}.`, responseType: 'exit_ticket', evidenceSignal: 'Exit ticket nối mục tiêu cá nhân với bằng chứng cuối tiết.', teacherNextActions: ['Lưu bằng chứng cho tiết sau hoặc phản hồi ngắn.'] },
    { id: 'cp-self-assessment', stepId: 'P39', kind: 'post_check', prompt: 'Đọc lại MUST · SHOULD · COULD và chọn mức phù hợp với bằng chứng của em.', responseType: 'exit_ticket', evidenceSignal: 'Tự đánh giá được đối chiếu với bài A–D và exit ticket.', teacherNextActions: ['Gắn cờ trường hợp tự đánh giá lệch với bằng chứng.'] },
  ] : [
    { id: 'cp-guiding-question', stepId: beatIdForPhase(spec, 'guidingQuestion', 'P03'), kind: 'in_class', prompt: spec.guidingQuestion ?? `Câu hỏi nào giúp giải thích ${spec.focus}?`, responseType: 'text', evidenceSignal: 'HS nêu một câu hỏi hoặc điều muốn biết gắn với nội dung Toán.', teacherNextActions: ['Chọn 2–3 câu hỏi để tổng hợp thành câu hỏi chung.'] },
    { id: 'cp-student-goal', stepId: beatIdForPhase(spec, 'goals', 'P05'), kind: 'in_class', prompt: 'Em muốn tự làm được điều gì và sẽ chứng minh bằng sản phẩm nào?', responseType: 'choice', evidenceSignal: 'HS chọn mục tiêu cá nhân và minh chứng, không bắt buộc giống nhau.', teacherNextActions: ['Tổng hợp mục tiêu chung trên bảng phụ.'] },
    { id: 'cp-diagnostic', stepId: beatIdForPhase(spec, 'knowledgeCycle', 'P08'), kind: 'in_class', prompt: `Chọn công cụ/bước đầu tiên để xử lý ${spec.focus}.`, responseType: 'choice', evidenceSignal: 'Tín hiệu điểm xuất phát về khái niệm hoặc quy trình.', teacherNextActions: ['Đọc thống kê ẩn danh và chọn scaffold.'] },
    { id: 'cp-ai-error', stepId: beatIdForPhase(spec, 'aiError', 'P16'), kind: 'in_class', prompt: error.teacherPrompt, responseType: 'text', evidenceSignal: 'HS phân loại lỗi, sửa lời giải và nêu phép chứng minh.', teacherNextActions: ['Ghi thẻ lỗi vào thư viện AI Error; hỏi vì sao AI có thể mắc lỗi.'] },
    { id: 'cp-route-choice', stepId: beatIdForPhase(spec, 'grouping', 'P19'), kind: 'in_class', prompt: 'Chọn cửa vào M/S/C phù hợp với bằng chứng hiện tại; em có thể đổi tuyến.', responseType: 'route', evidenceSignal: 'HS tự chọn tuyến theo nhu cầu hiện tại, không bị gắn nhãn năng lực.', teacherNextActions: ['Đọc thống kê ẩn danh và duyệt đề xuất nhóm trước khi giao nhiệm vụ.'] },
    { id: 'cp-group-product', stepId: beatIdForPhase(spec, 'differentiatedPractice', 'P20'), kind: 'in_class', prompt: `Cùng giải thích và kiểm chứng ${spec.focus} bằng sản phẩm nhóm.`, responseType: 'text', evidenceSignal: 'Sản phẩm nhóm có bước làm, lý do và phép kiểm; không thay post-check cá nhân.', teacherNextActions: ['Duyệt/đổi đề xuất nhóm theo evidence; mời một nhóm giải thích.'] },
    { id: postCheckId, stepId: beatIdForPhase(spec, 'postCheck', 'P27'), kind: 'post_check', prompt: `Với dữ kiện mới, hãy tự giải một nhiệm vụ ngắn về ${spec.focus} và nêu căn cứ.`, responseType: 'text', evidenceSignal: 'Sản phẩm cá nhân sau can thiệp để đánh giá lại skill gap.', teacherNextActions: ['Đối chiếu tiêu chí chung và ghi bước hỗ trợ tiết sau.'] },
    { id: 'cp-quick-check', stepId: beatIdForPhase(spec, 'quickCheck', 'P30'), kind: 'in_class', prompt: 'Trả lời nhanh rồi sửa một lỗi nếu phát hiện.', responseType: 'choice', evidenceSignal: 'Tỷ lệ đúng và loại lỗi sau luyện tập.', teacherNextActions: ['Chọn một lỗi chung để chốt, không công khai cá nhân.'] },
    { id: 'cp-exit-ticket', stepId: beatIdForPhase(spec, 'exitTicket', 'P38'), kind: 'post_check', prompt: `Viết một kết luận có căn cứ về ${spec.focus}.`, responseType: 'exit_ticket', evidenceSignal: 'Exit ticket nối mục tiêu cá nhân với bằng chứng cuối tiết.', teacherNextActions: ['Lưu bằng chứng cho tiết sau hoặc phản hồi ngắn.'] },
  ];
  const routePolicy = {
    enabled: isV72(spec) || spec.selfChoice,
    prompt: 'Chọn cửa vào phù hợp với bằng chứng hiện tại; đây không phải nhãn năng lực và có thể đổi tuyến.',
    allowedRoutes: ['M', 'S', 'C'] as V4Route[],
    commonSuccessCriteria: [...successCriteria],
    commonPostCheckId: postCheckId,
  };
  return {
    schemaVersion: 4,
    id: packageIdFor(spec),
    lessonId: packageIdFor(spec),
    title: spec.title,
    durationSeconds: 2400,
    lessonMode: modeFor(spec),
    sourceKey: spec.key,
    sourceFingerprint: SNAPSHOT.source.fingerprint,
    source: {
      sourceKey: spec.key,
      grade: spec.grade,
      week: spec.week,
      period: spec.period,
      kind: spec.kind,
      selfChoice: spec.selfChoice,
      sourceFingerprint: SNAPSHOT.source.fingerprint,
      sourceRef: `ban-toan-rebuild:${spec.key}`,
    },
    sourceContent: buildSourceContent(spec),
    selfChoice: spec.selfChoice,
    ...(v72Screens ? { publicTvScreens: v72Screens } : {}),
    choicePolicy: routePolicy,
    timeline: buildTimeline(spec, error, postCheckId),
    objectives: {
      math: mathObjectives,
      language: [{ id: 'language-1', kind: 'language', text: spec.languageObjective ?? spec.languageSupport?.languageObjective ?? 'Dùng từ khóa Toán học và nêu kết luận có căn cứ.' }],
      studentGoalPrompt: 'Em muốn sau tiết học mình làm được điều gì? Em sẽ dùng bằng chứng nào?',
      teacherSynthesisPrompt: spec.guidingQuestion ?? `Câu hỏi chung: làm thế nào giải thích và kiểm chứng ${spec.focus}?`,
    },
    languageDemands,
    glossary: buildGlossary(spec),
    curriculumBridges: [{
      id: `bridge-${spec.key}`,
      priorNotation: 'Ký hiệu/thuật ngữ HS đã gặp ở chương trước hoặc chương trình khác',
      vietnameseEquivalent: spec.focus,
      example: spec.formulas[0] ?? spec.examples[0].question,
      nonExample: 'Một kết quả không có điều kiện hoặc không có phép kiểm chưa đủ để kết luận.',
      selfCheckQuestion: 'Em có thể nói lại dữ kiện, công cụ và điều kiện bằng lời của mình không?',
    } satisfies CurriculumBridge],
    scaffoldSets,
    fading: [
      { stepId: isV72(spec) ? 'P22' : beatIdForPhase(spec, 'differentiatedPractice', 'P20'), maxHints: 2, note: spec.languageSupport?.fading ?? 'Giảm dần gợi ý sau khi HS nêu được bước có căn cứ.' },
      { stepId: isV72(spec) ? 'P36' : beatIdForPhase(spec, 'postCheck', 'P27'), maxHints: 1, note: 'Post-check cá nhân chỉ mở tối đa một gợi ý ngắn.' },
    ],
    evidenceRules: [
      { id: 'evidence-diagnostic', sourceStepId: isV72(spec) ? 'P09' : beatIdForPhase(spec, 'knowledgeCycle', 'P08'), dimension: 'concept', minConfidence: 0.6 },
      { id: 'evidence-ai-error', sourceStepId: isV72(spec) ? 'P15' : beatIdForPhase(spec, 'aiError', 'P16'), dimension: 'reasoning', minConfidence: 0.6 },
      { id: 'evidence-group', sourceStepId: isV72(spec) ? 'P22' : beatIdForPhase(spec, 'differentiatedPractice', 'P20'), dimension: 'autonomyCollaboration', minConfidence: 0.6 },
      { id: 'evidence-post-check', sourceStepId: isV72(spec) ? 'P36' : beatIdForPhase(spec, 'postCheck', 'P27'), dimension: 'procedure', minConfidence: 0.6 },
    ],
    checkpoints,
    taskVariants,
    groupingCheckpoints: [{
      id: 'group-checkpoint',
      stepId: isV72(spec) ? 'P22' : beatIdForPhase(spec, 'differentiatedPractice', 'P20'),
      purpose: 'same_need_workshop',
      minGroupSize: 3,
      maxGroupSize: 4,
      sharedQuestion: `Cùng kiểm chứng ${spec.focus}; nhóm khác nhau ở scaffold, không ở chuẩn đích.`,
      rubric: [...successCriteria],
      postCheckId,
    }],
    aiError,
    projections: {
      teacher: { fields: ['cueId', 'teacherScript', 'boardLarge', 'boardSide', 'evidence', 'groupProposal', 'privateResponseSummary'] },
      tv: screens.tv,
      student: { fields: ['task', 'scaffold', 'glossary', 'ownResponse', 'languagePreference'] },
    },
    offline: {
      tvCuesIncluded: true,
      glossaryPrintIncluded: true,
      boardPlanIncluded: true,
      aiErrorAnswerKeyIncluded: true,
      routeCards: ['M', 'S', 'C'],
      manualGroupingSheet: true,
      paperExitTicket: true,
    },
    publication: {
      glossaryApproved: true,
      aiErrorReviewed: true,
      offlineReady: true,
      reviewedBy: 'v4-source-structure-review',
    },
    version: isV72(spec) ? `2026-09-18-v7.2-${SNAPSHOT.source.fingerprint.slice(0, 12)}` : `2026-08-30-${SNAPSHOT.source.fingerprint.slice(0, 12)}`,
  };
}

export function getBanToanV4Contract(sourceKey: string): LiveLessonV4Contract {
  const spec = SPECS_BY_KEY.get(sourceKey);
  if (!spec) throw new Error(`Không có gói V4 Ban Toán cho sourceKey ${sourceKey}.`);
  return buildContract(spec);
}

export function getAllBanToanV4Contracts(): LiveLessonV4Contract[] {
  return SNAPSHOT.lessonSpecs.map((spec) => buildContract(spec));
}

export function getBanToanV4PackageMetadata(): BanToanV4PackageMetadata[] {
  return SNAPSHOT.lessonSpecs.map((spec) => ({
    packageId: packageIdFor(spec),
    sourceKey: spec.key,
    title: spec.title,
    grade: spec.grade,
    week: spec.week,
    period: PPCT_PERIOD_OVERRIDE[spec.key] ?? spec.period,
    kind: spec.kind,
    selfChoice: spec.selfChoice,
    lessonMode: modeFor(spec),
    sourceFingerprint: SNAPSHOT.source.fingerprint,
    releaseStatus: 'candidate',
  }));
}

export function getBanToanV4SourceFingerprint(): string {
  return SNAPSHOT.source.fingerprint;
}
