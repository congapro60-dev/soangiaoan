import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, Dispatch, ReactNode, SetStateAction } from 'react';
import { useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Camera,
  CheckCircle2,
  Clock3,
  Key,
  LibraryBig,
  Lightbulb,
  Loader2,
  Route,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  UploadCloud,
  UserRound,
} from 'lucide-react';
import { db, storage, removeUndefinedFields } from '../lib/firebase';
import { dichLoiNopBai, nenAnhBaiLam } from '../utils/imageCompress';
import { ExternalToolWidget } from '../components/adaptive/ExternalToolWidget';
import { sampleAdaptiveLesson } from '../lib/adaptive/sampleAdaptiveLesson';
import { adaptiveLessonToDeweyContent } from '../lib/adaptive/adaptiveToDewey';
import { renderDeweyLesson } from '../lib/dewey/template';
import { loadDeweyAssets } from '../lib/adaptive/deweyAssets';
import { getLessonFromFirestore } from '../services/adaptiveLessonService';
import {
  openStudentAdaptiveAssignment,
  openStudentAdaptiveLibraryLesson,
  submitStudentAdaptiveLibraryAssessment,
  submitStudentAdaptiveAssessment,
} from '../services/studentPortalApi';
import { getPersonalizedLesson } from '../lib/adaptive/personalizationEngine';
import { GEMINI_MODELS } from '../lib/aiProviders';
import {
  callStudentGemini,
  getStudentAiKey,
  isStudentKeyMissingError,
  setStudentAiKey,
  STUDENT_KEY_GUIDE,
} from '../lib/adaptive/studentAiKey';
import { getToolsByIds } from '../data/externalTools';
import {
  createProgressFromDiagnostic,
  decideNextUnitAction,
  gradeAssessment,
} from '../lib/adaptive/diagnosticEngine';
import {
  AdaptiveLesson,
  AssessmentAttempt,
  LearningRoute,
  StudentLearningProfile,
  StudentSessionProgressRecord,
} from '../lib/adaptive/types';
import { averageMastery, countMisconceptions, mergeObjectiveMemory } from '../lib/adaptive/learningProfile';
import { cn } from '../lib/utils';
import {
  saveAdaptiveProgressOffline,
  saveAdaptiveProgressViaApi,
  syncOfflineAdaptiveProgress,
} from '../services/adaptiveProgressApi';
import { classifyFallbackError, logFallbackEvent, syncQueuedFallbackEvents } from '../services/telemetry';
import { ensureMathWrapped } from '../utils/examScoring';
import { sanitizeDisplayText } from '../lib/adaptive/mathText';
import { getLearningPurposePlan, learningPurposeOptions, type LearningPurpose } from '../lib/adaptive/learningPurpose';
import { createDeweyCheckpoint, isTrustedDeweyMessage } from '../lib/dewey/checkpoint';

type PortalStage = 'loading' | 'not_found' | 'identify' | 'diagnostic' | 'personalizing' | 'dewey-lesson' | 'exit-ticket' | 'complete';
type NoticeTone = 'info' | 'warning' | 'error';

type WorkedExample = AdaptiveLesson['knowledgeUnits'][number]['routes'][number]['workedExamples'][number];

interface WorkedExampleInteraction {
  answer: string;
  submitted: boolean;
  hintRevealed: boolean;
  imageName?: string;
  imagePreviewUrl?: string;
  imageBase64?: string;
  imageMimeType?: string;
  imageStoragePath?: string;
  imageDownloadUrl?: string;
  aiFeedback?: string;
  isGrading?: boolean;
  gradingError?: string;
  submittedAt?: string;
  durationSeconds?: number;
}

interface AdaptiveLessonDocument {
  lesson: AdaptiveLesson;
  userId: string;
  teacherId: string;
  title: string;
  updatedAt: string;
}

const routeLabel: Record<LearningRoute, string> = {
  foundation: 'Củng cố',
  standard: 'Chuẩn',
  challenge: 'Thử thách',
};

const routeClass: Record<LearningRoute, string> = {
  foundation: 'border-amber-200 bg-amber-50 text-amber-700',
  standard: 'border-blue-200 bg-blue-50 text-blue-700',
  challenge: 'border-purple-200 bg-purple-50 text-purple-700',
};

const noticeClass: Record<NoticeTone, string> = {
  info: 'border-blue-100 bg-blue-50 text-blue-700',
  warning: 'border-amber-100 bg-amber-50 text-amber-700',
  error: 'border-red-100 bg-red-50 text-red-700',
};

const routeToneClass: Record<LearningRoute, string> = {
  foundation: 'from-amber-50 to-orange-50 text-amber-800 ring-amber-100',
  standard: 'from-blue-50 to-indigo-50 text-blue-800 ring-blue-100',
  challenge: 'from-purple-50 to-fuchsia-50 text-purple-800 ring-purple-100',
};

const portalStepDescriptions = [
  'Nhập thông tin',
  'Test đầu giờ',
  'Học theo tuyến',
  'Luyện tập',
  'Lưu kết quả',
];

const normalizeStudentCode = (value: string) => value.trim().toUpperCase().replace(/\s+/g, '-');
const buildStudentId = (teacherId: string, studentCode: string) => `${teacherId}_${normalizeStudentCode(studentCode)}`;
const buildProgressId = (teacherId: string, lessonId: string, studentCode: string) => `${teacherId}_${lessonId}_${normalizeStudentCode(studentCode)}`;
const DEFAULT_PERSONALIZATION_MODEL = GEMINI_MODELS[0]?.id || 'gemini-3.5-flash';

const getQuestionAnswer = (questionId: string, answers: Record<string, string>) => answers[questionId] || '';
const formatDuration = (seconds: number) => {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
};

// F1 (QA đợt 9): sanitizeDisplayText vá `$` lẻ/lệnh LaTeX trần TRƯỚC khi ensureMathWrapped —
// option kiểu "M\left(...\right)$" từng bị bọc từng lệnh rời ($\left$…) → KaTeX đỏ.
const improveLongMathText = (text: string) => ensureMathWrapped(sanitizeDisplayText(text))
  .replace(/\.\s+(?=(Ta|Vậy|Suy ra|Do đó|Các|Điểm|Không|Câu hỏi|Từ)\b)/g, '.\n\n');

const MathText = ({ children, className }: { children: string; className?: string }) => (
  <span className={cn('adaptive-math-text break-words', className)}>
    <ReactMarkdown
      remarkPlugins={[remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{ p: ({ children: paragraphChildren }) => <span>{paragraphChildren}</span> }}
    >
      {ensureMathWrapped(sanitizeDisplayText(children))}
    </ReactMarkdown>
  </span>
);

const MathBlock = ({ children, className }: { children: string; className?: string }) => (
  <div className={cn('adaptive-math-block space-y-3 break-words text-sm font-semibold leading-7 text-slate-600 [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-2 [&_p]:mb-3 [&_p:last-child]:mb-0', className)}>
    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
      {improveLongMathText(children)}
    </ReactMarkdown>
  </div>
);

const CONIC_KEYWORDS = ['conic', 'elip', 'parabol', 'hyperbol', 'hypebol', 'đường chuẩn', 'tiêu điểm', 'tiêu cự'];
const isConiLesson = (title: string) => CONIC_KEYWORDS.some(kw => title.toLowerCase().includes(kw));

const conicFallbackCards = [
  {
    title: 'Phòng thì thầm St. Paul',
    caption: 'Âm thanh hội tụ tại một tiêu điểm của Elip',
    src: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#1d4ed8"/><stop offset="1" stop-color="#7c3aed"/></linearGradient><radialGradient id="glow"><stop stop-color="#fef3c7"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></radialGradient></defs><rect width="640" height="420" rx="36" fill="url(#g)"/><ellipse cx="320" cy="230" rx="230" ry="118" fill="none" stroke="#dbeafe" stroke-width="12" opacity=".9"/><ellipse cx="205" cy="230" rx="58" ry="58" fill="url(#glow)"/><ellipse cx="435" cy="230" rx="58" ry="58" fill="url(#glow)"/><circle cx="205" cy="230" r="12" fill="#fde68a"/><circle cx="435" cy="230" r="12" fill="#fde68a"/><path d="M205 230Q320 95 435 230M205 230Q320 365 435 230" fill="none" stroke="#bfdbfe" stroke-width="5" stroke-dasharray="10 12"/><text x="42" y="70" font-family="Arial" font-size="30" font-weight="800" fill="white">Whispering Gallery</text><text x="42" y="108" font-family="Arial" font-size="18" fill="#dbeafe">Một lời thì thầm đi qua đường Elip</text></svg>')}`,
  },
  {
    title: 'Ba đường conic',
    caption: 'Tiêu điểm, tiêu cự và đường chuẩn tạo nên hình dạng',
    src: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#0f766e"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs><rect width="640" height="420" rx="36" fill="url(#g)"/><ellipse cx="170" cy="225" rx="92" ry="58" fill="none" stroke="#ccfbf1" stroke-width="10"/><path d="M325 315Q420 220 325 125" fill="none" stroke="#fef3c7" stroke-width="10"/><path d="M470 105C520 170 520 250 470 315M548 105C498 170 498 250 548 315" fill="none" stroke="#fbcfe8" stroke-width="10"/><circle cx="145" cy="225" r="10" fill="#fde68a"/><circle cx="195" cy="225" r="10" fill="#fde68a"/><circle cx="358" cy="225" r="10" fill="#fde68a"/><line x1="275" y1="88" x2="275" y2="340" stroke="#dbeafe" stroke-width="5" stroke-dasharray="9 10"/><text x="42" y="70" font-family="Arial" font-size="30" font-weight="800" fill="white">Conic trong hệ tọa độ</text><text x="42" y="108" font-family="Arial" font-size="18" fill="#dbeafe">Elip · Parabol · Hyperbol</text></svg>')}`,
  },
  {
    title: 'Chảo thu sóng parabol',
    caption: 'Tín hiệu song song phản xạ về tiêu điểm',
    src: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#7c2d12"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs><rect width="640" height="420" rx="36" fill="url(#g)"/><path d="M158 86Q320 352 482 86" fill="none" stroke="#fff7ed" stroke-width="16" stroke-linecap="round"/><circle cx="320" cy="212" r="15" fill="#fde68a"/><path d="M112 64L260 192M220 52L305 196M532 64L380 192M425 52L335 196" stroke="#fed7aa" stroke-width="6" stroke-linecap="round"/><path d="M320 228L320 330M260 352H380" stroke="#ffedd5" stroke-width="10" stroke-linecap="round"/><text x="42" y="70" font-family="Arial" font-size="30" font-weight="800" fill="white">Ứng dụng parabol</text><text x="42" y="108" font-family="Arial" font-size="18" fill="#ffedd5">Vì sao tín hiệu tập trung rất mạnh?</text></svg>')}`,
  },
  {
    title: 'Định vị bằng hyperbol',
    caption: 'Chênh lệch khoảng cách giúp xác định vị trí',
    src: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#312e81"/><stop offset="1" stop-color="#0891b2"/></linearGradient></defs><rect width="640" height="420" rx="36" fill="url(#g)"/><path d="M165 65C260 135 260 285 165 355M475 65C380 135 380 285 475 355" fill="none" stroke="#bae6fd" stroke-width="10"/><circle cx="230" cy="210" r="16" fill="#fde68a"/><circle cx="410" cy="210" r="16" fill="#fde68a"/><path d="M230 210L320 150L410 210M230 210L320 292L410 210" fill="none" stroke="#cffafe" stroke-width="5" stroke-dasharray="10 10"/><path d="M320 150l18 52h55l-45 32 17 52-45-32-45 32 17-52-45-32h55z" fill="#facc15" opacity=".9"/><text x="42" y="70" font-family="Arial" font-size="30" font-weight="800" fill="white">Định vị hàng hải</text><text x="42" y="108" font-family="Arial" font-size="18" fill="#cffafe">Hyperbol biến dữ liệu thành vị trí</text></svg>')}`,
  },
];

const buildExampleKey = (unitId: string, exampleId: string) => `example-${unitId}-${exampleId}`;
const getExamplePlannedSeconds = (example: WorkedExample, unitSeconds: number, exampleCount: number) => (
  example.timeLimitSeconds || Math.max(90, Math.floor(unitSeconds / Math.max(exampleCount + 2, 3)))
);
const getExampleHintDelaySeconds = (example: WorkedExample, plannedSeconds: number) => (
  example.hintDelaySeconds || Math.min(90, Math.max(45, Math.floor(plannedSeconds / 2)))
);

const hashStudentCode = async (studentCode: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(studentCode.toUpperCase().trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.slice(0, 8).map(byte => byte.toString(16).padStart(2, '0')).join('');
};

const uploadWorkedExampleImage = async ({
  teacherId,
  studentCode,
  imageDataUrl,
  imageMimeType,
}: {
  teacherId: string;
  studentCode: string;
  imageDataUrl: string;
  imageMimeType: string;
}) => {
  const extension = imageMimeType.includes('png') ? 'png' : imageMimeType.includes('webp') ? 'webp' : 'jpg';
  const uploadedAt = Date.now();
  const studentHash = await hashStudentCode(studentCode);
  const path = `student-uploads/${teacherId}/${studentHash}/${uploadedAt}.${extension}`;
  const imageRef = ref(storage, path);

  await uploadString(imageRef, imageDataUrl, 'data_url', { contentType: imageMimeType });
  const downloadUrl = await getDownloadURL(imageRef);

  return { downloadUrl, path };
};

const buildProfile = ({
  existingProfile,
  teacherId,
  studentId,
  studentCode,
  studentName,
  studentClass,
  lesson,
  attempts,
  route,
}: {
  existingProfile: StudentLearningProfile | null;
  teacherId: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  studentClass?: string;
  lesson: AdaptiveLesson;
  attempts: AssessmentAttempt[];
  route: LearningRoute;
}): StudentLearningProfile => {
  const now = new Date().toISOString();
  const previousMemory = existingProfile?.objectiveMemory || [];
  // Tính mastery dùng chung với máy chủ (src/lib/adaptive/learningProfile.ts) để bảng GV
  // và hồ sơ trình duyệt không lệch nhau.
  const objectiveMemory = mergeObjectiveMemory(lesson, attempts, previousMemory);
  const misconceptionCounts = countMisconceptions(attempts, existingProfile?.misconceptionCounts || {});

  const sessionMastery = averageMastery(attempts);
  const totalSessions = (existingProfile?.totalSessions || 0) + 1;
  const previousAverage = existingProfile?.averageMastery || 0;

  return {
    id: studentId,
    teacherId,
    studentId,
    studentCode: normalizeStudentCode(studentCode),
    studentName: studentName.trim(),
    studentClass: studentClass?.trim() || undefined,
    totalSessions,
    averageMastery: Number((((previousAverage * (totalSessions - 1)) + sessionMastery) / totalSessions).toFixed(2)),
    routeHistory: [...(existingProfile?.routeHistory || []), route].slice(-20),
    objectiveMemory,
    misconceptionCounts,
    lastLessonId: lesson.id,
    lastLessonTitle: lesson.title,
    lastActiveAt: now,
    createdAt: existingProfile?.createdAt || now,
    updatedAt: now,
  };
};

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : String(error || 'unknown');

export const AdaptiveStudentPortalPage = () => {
  const { id, teacherId, assignmentId, libraryLessonId } = useParams<{ id?: string; teacherId?: string; assignmentId?: string; libraryLessonId?: string }>();
  // Chế độ học lại từ Thư viện: máy chấm qua server (bản đã bỏ đáp án) nhưng KHÔNG ghi điểm.
  const libraryMode = Boolean(libraryLessonId);
  const [stage, setStage] = useState<PortalStage>('loading');
  const [lesson, setLesson] = useState<AdaptiveLesson | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [learningPurpose, setLearningPurpose] = useState<LearningPurpose>(() => {
    const value = new URLSearchParams(window.location.search).get('purpose');
    return value === 'preparation' || value === 'remediation' ? value : 'self_paced';
  });
  const [studentAiKeyInput, setStudentAiKeyInput] = useState(() => getStudentAiKey());
  const [aiKeySaved, setAiKeySaved] = useState(false);
  const [profile, setProfile] = useState<StudentLearningProfile | null>(null);
  const [diagnosticAnswers, setDiagnosticAnswers] = useState<Record<string, string>>({});
  const [quickCheckAnswers, setQuickCheckAnswers] = useState<Record<string, string>>({});
  const [exitTicketAnswers, setExitTicketAnswers] = useState<Record<string, string>>({});
  const [workedExampleInteractions, setWorkedExampleInteractions] = useState<Record<string, WorkedExampleInteraction>>({});
  const [diagnosticAttempt, setDiagnosticAttempt] = useState<AssessmentAttempt | null>(null);
  const [quickCheckAttempts, setQuickCheckAttempts] = useState<AssessmentAttempt[]>([]);
  const [exitTicketAttempt, setExitTicketAttempt] = useState<AssessmentAttempt | null>(null);
  const [remediationAttemptsByUnit, setRemediationAttemptsByUnit] = useState<Record<string, number>>({});
  const [needsTeacherSupport, setNeedsTeacherSupport] = useState(false);
  const [currentUnitIndex, setCurrentUnitIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(null);
  const [sectionStarts, setSectionStarts] = useState<Record<string, number>>({});
  const [nowTick, setNowTick] = useState(Date.now());
  const [showRealisticCover, setShowRealisticCover] = useState(false);
  const [deweyHtml, setDeweyHtml] = useState<string>('');

  useEffect(() => {
    const loadLesson = async () => {
      setStage('loading');
      setPortalError(null);
      setLesson(null);

      try {
        // Thư viện học lại: mở bài TỰ HỌC công khai qua máy chủ (bản đã bỏ đáp án, không ghi điểm).
        if (libraryLessonId) {
          const opened = await openStudentAdaptiveLibraryLesson(libraryLessonId);
          setLesson(opened.lesson);
          setStage('identify');
          setNotice({ tone: 'info', message: 'Chế độ học lại — máy vẫn chấm giúp em nhưng không ghi điểm hay lên bảng lớp.' });
          return;
        }

        // Bài THẦY CÔ GIAO cho lớp: mở qua máy chủ để em không đọc được đáp án trong mạng.
        if (assignmentId) {
          const opened = await openStudentAdaptiveAssignment(assignmentId);
          setLesson(opened.lesson);
          setStage('identify');
          setNotice({ tone: 'info', message: 'Bài này thầy cô đã giao cho em. Máy sẽ chấm giúp em khi em nộp.' });
          return;
        }

        if (teacherId) {
          const snapshot = await getDoc(doc(db, 'adaptiveLessons', teacherId));
          if (!snapshot.exists()) {
            setPortalError('Liên kết cũ theo giáo viên chưa có bài học đã phát.');
            setStage('not_found');
            return;
          }
          const data = snapshot.data() as AdaptiveLessonDocument;
          setLesson(data.lesson);
          setStage('identify');
          return;
        }

        if (!id || id === 'sample') {
          setLesson(sampleAdaptiveLesson);
          setStage('identify');
          return;
        }

        const found = await getLessonFromFirestore(id);
        if (!found) {
          setPortalError('Không tìm thấy bài học phân hoá theo mã trong liên kết.');
          setStage('not_found');
          return;
        }
        setLesson(found);
        setStage('identify');
      } catch (err) {
        console.error('Không tải được cổng học sinh', err);
        const message = err instanceof Error ? err.message : '';
        // Thư viện học lại: HS chưa đăng nhập lớp → dẫn sang trang đăng nhập (/lop).
        if (libraryLessonId && /Phiên học sinh chưa được xác nhận|đăng nhập học sinh/.test(message)) {
          setPortalError('Em cần đăng nhập lớp trước khi học lại bài này. Bấm nút bên dưới, nhập mã lớp và mã học sinh của em.');
          setStage('not_found');
          return;
        }
        setPortalError('Không tải được bài học phân hoá từ hệ thống.');
        setStage('not_found');
      }
    };

    void loadLesson();
  }, [id, teacherId, assignmentId, libraryLessonId]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const runSync = async () => {
      void syncQueuedFallbackEvents();

      const result = await syncOfflineAdaptiveProgress();
      if (result.synced > 0) {
        setNotice({
          tone: 'info',
          message: `Đã đồng bộ ${result.synced} kết quả học tập lưu tạm lên hệ thống.`,
        });
      }
    };

    runSync();
    window.addEventListener('online', runSync);
    window.addEventListener('storage', runSync);
    const intervalId = window.setInterval(runSync, 60_000);
    return () => {
      window.removeEventListener('online', runSync);
      window.removeEventListener('storage', runSync);
      window.clearInterval(intervalId);
    };
  }, []);

  const activeSectionKey = useMemo(() => {
    if (stage === 'diagnostic' || stage === 'personalizing') return 'diagnostic';
    if (stage === 'dewey-lesson') return 'dewey-lesson';
    return null;
  }, [stage]);

  useEffect(() => {
    if (!activeSectionKey) return;
    setSectionStarts(prev => (prev[activeSectionKey] ? prev : { ...prev, [activeSectionKey]: Date.now() }));
  }, [activeSectionKey]);

  const activeTeacherId = teacherId || lesson?.teacherId || '';
  const currentUnit = lesson?.knowledgeUnits[currentUnitIndex] || null;
  const recommendedRoute = diagnosticAttempt?.recommendedRoute || 'standard';
  const learningPurposePlan = getLearningPurposePlan(learningPurpose);
  const routeContent = currentUnit?.routes.find(item => item.route === recommendedRoute) || currentUnit?.routes[1] || currentUnit?.routes[0];
  const totalDiagnosticScore = diagnosticAttempt?.answers.reduce((sum, item) => sum + item.score, 0) || 0;
  const maxDiagnosticScore = lesson?.diagnosticTest.questions.reduce((sum, item) => sum + item.points, 0) || 0;
  const totalRemediationAttempts = Object.values(remediationAttemptsByUnit).reduce((sum, value) => sum + value, 0);
  const currentWorkedExamplesReady = currentUnit && routeContent
    ? routeContent.workedExamples.every(example => workedExampleInteractions[buildExampleKey(currentUnit.id, example.id)]?.submitted)
    : true;

  const elapsedSecondsFor = (key: string) => {
    const startedAt = sectionStarts[key];
    return startedAt ? Math.max(0, Math.floor((nowTick - startedAt) / 1000)) : 0;
  };

  const remainingSecondsFor = (key: string, plannedSeconds: number) => Math.max(0, plannedSeconds - elapsedSecondsFor(key));
  const measuredDurationFor = (key: string, fallbackSeconds: number) => Math.max(1, elapsedSecondsFor(key) || fallbackSeconds);
  const timestampFor = (key: string) => new Date(sectionStarts[key] || Date.now()).toISOString();

  const learnerSummary = useMemo(() => {
    if (!profile) return null;
    const weakest = [...profile.objectiveMemory]
      .sort((a, b) => a.masteryEstimate - b.masteryEstimate)
      .slice(0, 2);
    return { weakest };
  }, [profile]);

  const handleSaveStudentAiKey = () => {
    setStudentAiKey(studentAiKeyInput);
    setAiKeySaved(true);
    setTimeout(() => setAiKeySaved(false), 2500);
  };

  const handleIdentify = async () => {
    if (!activeTeacherId || !studentName.trim() || !studentCode.trim()) {
      setNotice({ tone: 'error', message: 'Em cần nhập họ tên và mã học sinh để hệ thống lưu đúng hồ sơ học tập.' });
      return;
    }

    setNotice(null);
    const studentId = buildStudentId(activeTeacherId, studentCode);

    if (!activeTeacherId) return;

    try {
      const response = await fetch(`/api/adaptive-progress?teacherId=${encodeURIComponent(activeTeacherId)}&studentId=${encodeURIComponent(studentId)}`);
      if (response.ok) {
        const data = await response.json().catch(() => null);
        setProfile(data?.profile || null);
      } else {
        setProfile(null);
      }
      setStage('diagnostic');
    } catch (err) {
      console.warn('Chưa tải được hồ sơ học sinh qua API bảo mật', err);
      setProfile(null);
      setStage('diagnostic');
    }
  };

  const updateWorkedExampleInteraction = (key: string, patch: Partial<WorkedExampleInteraction>) => {
    setWorkedExampleInteractions(prev => {
      const current = prev[key] || { answer: '', submitted: false, hintRevealed: false };
      return {
        ...prev,
        [key]: { ...current, ...patch },
      };
    });
  };

  const handleWorkedExampleImage = async (key: string, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      updateWorkedExampleInteraction(key, { gradingError: 'Tệp được chọn không phải ảnh. Em hãy chụp hoặc tải ảnh bài làm.' });
      return;
    }

    try {
      // Nén trước khi lưu: ảnh điện thoại thường vượt 5MB mà storage.rules cho `student-uploads`.
      const dataUrl = await nenAnhBaiLam(file);
      const [, base64 = ''] = dataUrl.split(',');
      // Bản gốc dưới ngưỡng được giữ nguyên nên đọc mime từ chính data URL, đừng giả định JPEG.
      const mimeType = /^data:([^;,]+);/.exec(dataUrl)?.[1] || 'image/jpeg';
      updateWorkedExampleInteraction(key, {
        imageName: file.name,
        imagePreviewUrl: dataUrl,
        imageBase64: base64,
        imageMimeType: mimeType,
        gradingError: undefined,
        aiFeedback: undefined,
      });
    } catch (error) {
      console.error('Không đọc được ảnh bài làm tự luận', error);
      updateWorkedExampleInteraction(key, { gradingError: dichLoiNopBai(error) });
    }
  };

  const handleWorkedExampleSubmit = (key: string, durationSeconds: number) => {
    updateWorkedExampleInteraction(key, {
      submitted: true,
      submittedAt: new Date().toISOString(),
      durationSeconds,
      gradingError: undefined,
    });
  };

  const handleGradeWorkedExampleImage = async (key: string, example: WorkedExample) => {
    const interaction = workedExampleInteractions[key];
    if (!interaction?.imageBase64 || !interaction.imageMimeType || !interaction.imagePreviewUrl) {
      updateWorkedExampleInteraction(key, { gradingError: 'Em cần tải ảnh bài làm trước khi nhờ AI chấm tham khảo.' });
      return;
    }

    if (!activeTeacherId || !studentCode.trim()) {
      updateWorkedExampleInteraction(key, { gradingError: 'Thiếu thông tin học sinh để lưu ảnh bài làm. Em hãy nhập mã học sinh rồi thử lại.' });
      return;
    }

    updateWorkedExampleInteraction(key, { isGrading: true, gradingError: undefined });

    try {
      const uploadedImage = interaction.imageDownloadUrl && interaction.imageStoragePath
        ? { downloadUrl: interaction.imageDownloadUrl, path: interaction.imageStoragePath }
        : await uploadWorkedExampleImage({
          teacherId: activeTeacherId,
          studentCode,
          imageDataUrl: interaction.imagePreviewUrl,
          imageMimeType: interaction.imageMimeType,
        });

      updateWorkedExampleInteraction(key, {
        imageDownloadUrl: uploadedImage.downloadUrl,
        imageStoragePath: uploadedImage.path,
      });
      const prompt = [
        'Bạn là trợ lý chấm bài Toán phổ thông. Hãy chấm ảnh bài làm của học sinh theo hướng phản hồi học tập, không chỉ cho điểm.',
        `Đề bài: ${example.problem}`,
        `Đáp án/lời giải chuẩn: ${example.solution}`,
        `Tiêu chí riêng: ${example.aiRubric || example.explanation}`,
        'Trả lời ngắn gọn bằng tiếng Việt theo 4 dòng: Điểm tham khảo / Nhận xét đúng / Lỗi cần sửa / Gợi ý bước tiếp theo. Nếu ảnh mờ hoặc thiếu dữ kiện, nói rõ không đủ cơ sở chấm.',
      ].join('\n');

      const aiText = await callStudentGemini(prompt, {
        imageBase64: interaction.imageBase64,
        imageMimeType: interaction.imageMimeType,
      });
      const aiFeedback = aiText || 'AI chưa trả về nhận xét rõ ràng. Em hãy đối chiếu lời giải chuẩn bên dưới.';

      updateWorkedExampleInteraction(key, {
        aiFeedback,
        imageDownloadUrl: uploadedImage.downloadUrl,
        imageStoragePath: uploadedImage.path,
        isGrading: false,
      });
    } catch (error) {
      console.error('Không chấm được ảnh bài làm bằng AI', error);
      updateWorkedExampleInteraction(key, {
        isGrading: false,
        gradingError: isStudentKeyMissingError(error)
          ? (error as Error).message
          : 'AI chưa chấm được ảnh lúc này. Em vẫn có thể xem lời giải chuẩn và báo giáo viên kiểm tra bài viết tay.',
      });
    }
  };

  const handleDiagnosticSubmit = async () => {
    if (!lesson) return;
    const plannedSeconds = lesson.diagnosticTest.durationMinutes * 60;
    // Bài được giao: MÁY CHỦ chấm bài đầu, rồi mới gửi đáp án phần luyện tập (bài cuối vẫn giấu). Link công khai: chấm tại
    // trình duyệt như cũ để bản demo của GV vẫn chạy được.
    const submitted = assignmentId
      ? await submitStudentAdaptiveAssessment(assignmentId, {
        kind: 'diagnostic',
        answers: diagnosticAnswers,
        durationSeconds: measuredDurationFor('diagnostic', plannedSeconds),
      })
      : libraryMode
      ? await submitStudentAdaptiveLibraryAssessment(libraryLessonId!, {
        kind: 'diagnostic',
        answers: diagnosticAnswers,
        durationSeconds: measuredDurationFor('diagnostic', plannedSeconds),
      })
      : { attempt: gradeAssessment(lesson.diagnosticTest, diagnosticAnswers, measuredDurationFor('diagnostic', plannedSeconds)), practiceLesson: lesson };
    const { attempt, practiceLesson } = submitted;
    if (!practiceLesson) {
      setNotice({ tone: 'error', message: 'Máy chủ chưa gửi đáp án phần luyện tập nên bài chưa mở được. Em hãy tải lại trang rồi nộp lại bài kiểm tra đầu giờ.' });
      return;
    }
    setDiagnosticAttempt(attempt);
    setQuickCheckAttempts([]);
    setQuickCheckAttemptStateForNextUnit(0);
    setExitTicketAttempt(null);
    setNeedsTeacherSupport(false);
    setRemediationAttemptsByUnit({});
    setCurrentUnitIndex(0);

    const deweyRoute = attempt.recommendedRoute || 'standard';
    const weakObjectiveIds = attempt.objectiveScores
      .filter(s => s.masteryEstimate < 0.4)
      .map(s => s.objectiveId);

    setStage('personalizing');
    setNotice({ tone: 'info', message: `Hệ thống đã xếp em vào tuyến ${routeLabel[deweyRoute]}. Đang cá nhân hóa nội dung...` });

    // Call PA3 Engine — falls back to original lesson if it times out or fails.
    // G3: không cần key AI trên máy — có key riêng (Gemini/Vilao) thì ưu tiên, không thì AI của thầy qua server.
    const callApiFn = async (prompt: string) =>
      callStudentGemini(prompt, { model: DEFAULT_PERSONALIZATION_MODEL });

    const personalizedLesson = await getPersonalizedLesson(practiceLesson, deweyRoute, weakObjectiveIds, callApiFn);

    const deweyAssets = await loadDeweyAssets(personalizedLesson);
    const deweyContent = adaptiveLessonToDeweyContent(personalizedLesson, deweyRoute, deweyAssets, learningPurpose);
    const html = renderDeweyLesson(deweyContent, 'classic', { studentCode });
    setDeweyHtml(html);
    setStage('dewey-lesson');
    setNotice(null);
  };

  const setQuickCheckAttemptStateForNextUnit = (nextIndex: number) => {
    setCurrentUnitIndex(nextIndex);
    setQuickCheckAnswers({});
  };

  const handleDeweyComplete = useCallback(async (data: { olympiaScore: number; unitIds: string[]; durationSeconds: number; notebookEntries?: string[] }) => {
    if (!lesson || !activeTeacherId || !diagnosticAttempt) return;

    const checkpoint = createDeweyCheckpoint(lesson.id, studentCode, data);
    try {
      window.localStorage.setItem(`adaptive-checkpoint-${lesson.id}-${normalizeStudentCode(studentCode)}`, JSON.stringify(checkpoint));
    } catch {
      // A full/private storage area must not turn a partial lesson into a completed one.
    }
    // Vừa học xong bài → sang BƯỚC CUỐI (bài kiểm tra cuối). Không chuyển thì em mắc màn
    // bài học vĩnh viễn và bài không bao giờ được chốt là hoàn thành (lỗi P1 của Codex review).
    setStage('exit-ticket');
    setNotice({ tone: 'info', message: 'Đã lưu vị trí học. Làm bài kiểm tra cuối để khép lại bài này nhé.' });
    setIsSaving(false);
    return;

  }, [lesson, studentCode, diagnosticAttempt]);

  const handleExitTicketSubmit = async () => {
    if (!lesson || !activeTeacherId || !diagnosticAttempt) return;

    const plannedSeconds = lesson.exitTicket.durationMinutes * 60;
    const finalExitTicketAttempt = assignmentId
      ? (await submitStudentAdaptiveAssessment(assignmentId, {
        kind: 'exitTicket',
        answers: exitTicketAnswers,
        durationSeconds: measuredDurationFor('exit-ticket', plannedSeconds),
      })).attempt
      : libraryMode
      ? (await submitStudentAdaptiveLibraryAssessment(libraryLessonId!, {
        kind: 'exitTicket',
        answers: exitTicketAnswers,
        durationSeconds: measuredDurationFor('exit-ticket', plannedSeconds),
      })).attempt
      : gradeAssessment(lesson.exitTicket, exitTicketAnswers, measuredDurationFor('exit-ticket', plannedSeconds));
    setExitTicketAttempt(finalExitTicketAttempt);

    // Bài được giao: máy chủ đã ghi tiến độ + hồ sơ (có classId) trong lúc chấm.
    // Không ghi thêm từ trình duyệt để không tạo bản tiến độ trùng lớp.
    if (assignmentId) {
      setStage('complete');
      setNotice({ tone: 'info', message: 'Em đã hoàn thành bài. Thầy cô sẽ xem kết quả trên bảng lớp.' });
      return;
    }

    const attempts = [diagnosticAttempt, ...quickCheckAttempts, finalExitTicketAttempt];
    const studentId = buildStudentId(activeTeacherId, studentCode);
    const progressId = buildProgressId(activeTeacherId, lesson.id, studentCode);
    const now = new Date().toISOString();
    const progress = createProgressFromDiagnostic(lesson, `lesson-${lesson.id}`, studentId, diagnosticAttempt);
    const uploadedImageUrls = Array.from(new Set(Object.values(workedExampleInteractions)
      .map(interaction => interaction.imageDownloadUrl)
      .filter((url): url is string => Boolean(url))));
    const workedExampleProgress = Object.fromEntries(Object.entries(workedExampleInteractions).map(([key, interaction]) => [key, {
      answer: interaction.answer,
      submitted: interaction.submitted,
      hintRevealed: interaction.hintRevealed,
      imageName: interaction.imageName,
      imageStoragePath: interaction.imageStoragePath,
      imageDownloadUrl: interaction.imageDownloadUrl,
      hasImage: Boolean(interaction.imageBase64 || interaction.imageDownloadUrl),
      aiFeedback: interaction.aiFeedback,
      submittedAt: interaction.submittedAt,
      durationSeconds: interaction.durationSeconds,
    }]));
    const progressRecord: StudentSessionProgressRecord = {
      id: progressId,
      teacherId: activeTeacherId,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      studentId,
      studentCode: normalizeStudentCode(studentCode),
      studentName: studentName.trim(),
      studentClass: studentClass.trim() || undefined,
      learningPurpose,
      route: recommendedRoute,
      status: needsTeacherSupport ? 'needs_support' : 'completed',
      diagnosticAttempt,
      quickCheckAttempts,
      exitTicketAttempt: finalExitTicketAttempt,
      objectiveStates: progress.objectiveStates,
      remediationAttempts: totalRemediationAttempts,
      completedUnitIds: lesson.knowledgeUnits.slice(0, currentUnitIndex + 1).map(unit => unit.id),
      uploadedImageUrls,
      timings: {
        diagnostic: {
          startedAt: timestampFor('diagnostic'),
          completedAt: diagnosticAttempt.submittedAt,
          durationSeconds: diagnosticAttempt.durationSeconds,
          plannedSeconds: lesson.diagnosticTest.durationMinutes * 60,
        },
        ...Object.fromEntries(lesson.knowledgeUnits.map((unit, index) => {
          const learnKey = `learn-${index}`;
          const quickKey = `quick-${index}`;
          return [unit.id, {
            learnStartedAt: timestampFor(learnKey),
            learnDurationSeconds: elapsedSecondsFor(learnKey),
            learnPlannedSeconds: unit.estimatedMinutes * 60,
            quickCheckDurationSeconds: quickCheckAttempts.find(attempt => attempt.assessmentId === unit.quickCheck.id)?.durationSeconds || 0,
            quickCheckPlannedSeconds: unit.quickCheck.durationMinutes * 60,
            quickCheckStartedAt: timestampFor(quickKey),
          }];
        })),
        workedExamples: workedExampleProgress,
        exitTicket: {
          startedAt: timestampFor('exit-ticket'),
          completedAt: finalExitTicketAttempt.submittedAt,
          durationSeconds: finalExitTicketAttempt.durationSeconds,
          plannedSeconds: lesson.exitTicket.durationMinutes * 60,
        },
      },
      startedAt: timestampFor('diagnostic'),
      completedAt: now,
      updatedAt: now,
    };
    const nextProfile = buildProfile({
      existingProfile: profile,
      teacherId: activeTeacherId,
      studentId,
      studentCode,
      studentName,
      studentClass,
      lesson,
      attempts,
      route: recommendedRoute,
    });

    setIsSaving(true);
    setNotice(null);

    try {
      const result = await saveAdaptiveProgressViaApi({
        teacherId: activeTeacherId,
        lessonId: lesson.id,
        progressId,
        studentId,
        progressRecord,
        profileRecord: nextProfile,
      });
      setProfile(result.profile || nextProfile);
      setStage('complete');
    } catch (apiError) {
      console.warn('API bảo mật chưa lưu được kết quả học sinh, thử fallback Firestore client', apiError);
      void logFallbackEvent({
        teacherId: activeTeacherId,
        studentId,
        lessonId: lesson.id,
        stage: 'api',
        timestamp: new Date().toISOString(),
        errorCode: classifyFallbackError(apiError),
        source: 'student_portal',
      });

      try {
        await setDoc(doc(db, 'adaptiveSessionProgress', progressId), removeUndefinedFields(progressRecord), { merge: true });

        try {
          await setDoc(doc(db, 'studentLearningProfiles', studentId), removeUndefinedFields(nextProfile), { merge: true });
        } catch (profileError) {
          console.warn('Không lưu được hồ sơ dài hạn bằng client, nhưng đã lưu tiến trình tiết học', profileError);
        }

        setProfile(nextProfile);
        setStage('complete');
        setNotice({ tone: 'warning', message: 'Kết quả đã lưu qua kênh dự phòng. Nếu thông báo này xuất hiện nhiều lần, giáo viên cần kiểm tra biến môi trường Firebase Admin của API.' });
      } catch (firestoreError) {
        console.error('Không lưu được tiến trình học sinh bằng cả API và Firestore client', firestoreError);
        void logFallbackEvent({
          teacherId: activeTeacherId,
          studentId,
          lessonId: lesson.id,
          stage: 'firestore',
          timestamp: new Date().toISOString(),
          errorCode: classifyFallbackError(firestoreError),
          source: 'student_portal',
        });

        try {
          saveAdaptiveProgressOffline({
            teacherId: activeTeacherId,
            lessonId: lesson.id,
            progressId,
            studentId,
            progressRecord,
            profileRecord: nextProfile,
          }, getErrorMessage(firestoreError), now);
          void logFallbackEvent({
            teacherId: activeTeacherId,
            studentId,
            lessonId: lesson.id,
            stage: 'localStorage',
            timestamp: new Date().toISOString(),
            errorCode: classifyFallbackError(firestoreError),
            source: 'student_portal',
          });
          setProfile(nextProfile);
          setStage('complete');
          setNotice({ tone: 'warning', message: 'Kết quả đã được lưu tạm trên thiết bị này. API lưu kết quả hoặc kết nối mạng chưa đồng bộ được lên hệ thống.' });
        } catch (fallbackError) {
          console.error('Không lưu được cả bản dự phòng tiến trình học sinh', fallbackError);
          setNotice({ tone: 'error', message: 'Không lưu được kết quả học tập. Em hãy báo giáo viên kiểm tra kết nối hoặc quyền Firestore.' });
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeweyGradeImageRequest = useCallback(async (data: {
    requestId: string;
    stepId: string;
    imageBase64: string;
    imageMimeType: string;
    problem: string;
    solution: string;
    aiRubric: string;
  }) => {
    const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Bài học Dewey"]');
    const sendResult = (result: { requestId: string; feedback?: string; error?: string }) => {
      iframe?.contentWindow?.postMessage({ type: 'dewey:gradeImageResult', data: result }, '*');
    };

    if (!data.requestId || !data.imageBase64 || !data.imageMimeType) {
      sendResult({ requestId: data.requestId, error: 'Dữ liệu ảnh không hợp lệ.' });
      return;
    }

    // G3: không yêu cầu key ở máy em nữa — có key riêng thì ưu tiên, không thì AI của thầy qua server.

    try {
      const prompt = [
        'Bạn là trợ lý chấm bài Toán phổ thông. Hãy chấm ảnh bài làm của học sinh theo hướng phản hồi học tập, không chỉ cho điểm.',
        `Đề bài: ${data.problem}`,
        `Đáp án/lời giải chuẩn: ${data.solution}`,
        data.aiRubric ? `Tiêu chí riêng: ${data.aiRubric}` : '',
        'Trả lời ngắn gọn bằng tiếng Việt theo 4 dòng: Điểm tham khảo / Nhận xét đúng / Lỗi cần sửa / Gợi ý bước tiếp theo. Nếu ảnh mờ hoặc thiếu dữ kiện, nói rõ không đủ cơ sở chấm.',
      ].filter(Boolean).join('\n');

      const aiText = await callStudentGemini(prompt, {
        imageBase64: data.imageBase64,
        imageMimeType: data.imageMimeType,
      });
      sendResult({ requestId: data.requestId, feedback: aiText || 'AI chưa trả về nhận xét rõ ràng. Em hãy đối chiếu lời giải chuẩn bên dưới.' });
    } catch (error) {
      sendResult({
        requestId: data.requestId,
        error: isStudentKeyMissingError(error)
          ? (error as Error).message
          : 'AI chưa chấm được ảnh lúc này. Em vẫn có thể xem lời giải chuẩn và báo giáo viên kiểm tra bài viết tay.',
      });
    }
  }, []);

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const iframe = document.querySelector<HTMLIFrameElement>('iframe[title="Bài học Dewey"]');
      if (!iframe || !isTrustedDeweyMessage(e, iframe.contentWindow)) return;
      if (e.data?.type === 'dewey:complete') {
        void handleDeweyComplete(e.data.data as { olympiaScore: number; unitIds: string[]; durationSeconds: number; notebookEntries?: string[] });
      }
      if (e.data?.type === 'dewey:gradeImageRequest') {
        void handleDeweyGradeImageRequest(e.data.data);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [handleDeweyComplete, handleDeweyGradeImageRequest]);

  if (stage === 'loading') return <FullPageState icon={<Loader2 className="h-8 w-8 animate-spin text-blue-600" />} title="Đang mở lớp học phân hoá" message="Hệ thống đang tải bài học giáo viên đã phát." />;
  if (stage === 'personalizing') return <FullPageState icon={<Loader2 className="h-8 w-8 animate-spin text-purple-600" />} title="Đang chuẩn bị bài học cho em..." message="AI đang cá nhân hoá nội dung theo tuyến và điểm yếu của em." />;
  if (stage === 'not_found' || !lesson) return (
    <FullPageState
      icon={<AlertTriangle className="h-8 w-8 text-amber-500" />}
      title="Chưa tìm thấy bài học"
      message={portalError || 'Liên kết này chưa có bài học phân hoá đã lưu hoặc giáo viên chưa phát bài.'}
      action={portalError?.includes('đăng nhập lớp') ? <Link to="/lop" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-5 text-sm font-black text-blue-800 transition hover:bg-blue-100">Đăng nhập lớp của em</Link> : undefined}
    />
  );

  const stepNames = lesson.fiveStepFlow.steps.map(step => step.name);
  const activeStepIndex = stage === 'identify'
    ? 0
    : stage === 'diagnostic'
      ? 1
      : stage === 'dewey-lesson'
        ? 2
        : stage === 'exit-ticket'
          ? 3
          : 4;

  return (
    <div className={cn(
      'min-h-screen bg-slate-50 text-slate-900 overflow-x-hidden',
      stage === 'dewey-lesson'
        ? 'px-3 pb-6 pt-5 sm:px-5 sm:pb-8 sm:pt-7'
        : 'px-3 pb-8 pt-6 sm:px-4 sm:pt-8'
    )}>
      <div className={cn('mx-auto min-h-0 overflow-visible', stage === 'dewey-lesson' ? 'flex max-w-7xl flex-col gap-4 sm:gap-5' : stage === 'identify' ? 'max-w-6xl space-y-5' : 'max-w-5xl space-y-5')}>
        <section className={cn(
          'relative z-10 shrink-0 overflow-hidden rounded-[2rem] border border-white/20 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 px-5 pb-5 pt-7 text-white shadow-xl shadow-blue-100 sm:px-7 sm:pb-7 sm:pt-9',
          stage === 'dewey-lesson' && 'mt-1'
        )}>
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-black uppercase tracking-widest leading-none ring-1 ring-white/20">
                  <BookOpenCheck className="h-4 w-4" /> Cổng học sinh · học từng bước
                </span>
                <Link to="/adaptive-library" className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-black text-blue-800 ring-1 ring-white/40 transition hover:bg-white">
                  <LibraryBig className="h-3.5 w-3.5" /> Thư viện học lại — chọn bài tự học
                </Link>
              </div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{lesson.title}</h1>
              <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-blue-50">
                Hoàn thành từng phần theo thứ tự. Hệ thống chỉ hiện đúng việc cần làm ở mỗi bước để em không bị rối.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 overflow-visible rounded-3xl bg-white/10 p-2 text-center ring-1 ring-white/15 sm:gap-3 sm:p-3">
              <MiniStat icon={<Clock3 className="h-5 w-5" />} value={`${lesson.durationMinutes}'`} label="Tiết học" />
              <MiniStat icon={<Target className="h-5 w-5" />} value={lesson.objectives.length} label="Mục tiêu" />
              <MiniStat icon={<Route className="h-5 w-5" />} value="3" label="Tuyến học" />
            </div>
          </div>
          <div className="relative mt-5 grid gap-2 md:grid-cols-5">
            {stepNames.map((stepName, index) => (
              <div key={stepName} className={cn('rounded-2xl px-3 py-2 text-xs font-black ring-1 transition', index <= activeStepIndex ? 'bg-white text-indigo-700 ring-white' : 'bg-white/10 text-blue-50 ring-white/10')}>
                <span className="block text-[10px] uppercase tracking-widest opacity-70">Bước {index + 1}</span>
                <span className="block truncate">{portalStepDescriptions[index] || stepName}</span>
              </div>
            ))}
          </div>
        </section>

        {notice && (
          <div className={cn('rounded-2xl border px-4 py-3 text-sm font-bold', noticeClass[notice.tone])}>
            {notice.message}
          </div>
        )}

        {stage === 'identify' && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
            <div>
              <div className="p-5 sm:p-6">
                <div className="mb-5 flex items-start gap-3">
                  <div className="rounded-2xl bg-blue-50 p-3 text-blue-600"><UserRound className="h-5 w-5" /></div>
                  <div>
                    <h2 className="text-xl font-black text-slate-800">Bước 1. Kết nối với lớp học</h2>
                    <p className="text-sm font-semibold leading-6 text-slate-500">Nhập đúng thông tin một lần để giáo viên theo dõi tiến trình và hệ thống nhớ tuyến học của em.</p>
                  </div>
                </div>

                <div className="grid gap-3 rounded-3xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                    <ShieldCheck className="mb-2 h-5 w-5 text-emerald-600" />
                    <p className="text-xs font-black uppercase tracking-wide text-slate-400">An toàn</p>
                    <p className="mt-1 text-sm font-bold text-slate-700">Chỉ dùng mã học sinh để lưu kết quả học tập.</p>
                  </div>
                  <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                    <BookOpen className="mb-2 h-5 w-5 text-blue-600" />
                    <p className="text-xs font-black uppercase tracking-wide text-slate-400">Dễ học</p>
                    <p className="mt-1 text-sm font-bold text-slate-700">Mỗi màn hình chỉ tập trung vào một nhiệm vụ.</p>
                  </div>
                  <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                    <Award className="mb-2 h-5 w-5 text-amber-600" />
                    <p className="text-xs font-black uppercase tracking-wide text-slate-400">Tiến bộ</p>
                    <p className="mt-1 text-sm font-bold text-slate-700">Kết quả sau tiết học giúp cá nhân hoá bài sau.</p>
                  </div>
                </div>
              </div>

              {(() => {
                const aiCards = lesson.preparation.engage?.visualCards || [];
                const coverSrcs = [lesson.coverImageTextbook, lesson.coverImageRealistic].filter(Boolean) as string[];
                const fallbackCards = isConiLesson(lesson.title) ? conicFallbackCards : [];
                const cards: Array<{ title: string; caption?: string; src: string }> =
                  aiCards.length > 0
                    ? aiCards.map(c => ({ title: c.title, caption: c.caption, src: c.imageDataUrl }))
                    : coverSrcs.length > 0
                    ? coverSrcs.map((src, i) => ({ title: i === 0 ? 'Ảnh bìa sách giáo khoa' : 'Ảnh thực tế', src }))
                    : fallbackCards;

                if (cards.length === 0) return null;

                const gridColsClass = cards.length === 3
                  ? 'sm:grid-cols-2 lg:grid-cols-3'
                  : 'sm:grid-cols-2';
                return (
                  <div className="border-t border-slate-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-5 sm:p-7">
                    <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-xl font-black text-blue-700 sm:text-2xl">Hình ảnh khởi động</p>
                        <p className="text-sm font-semibold text-blue-500">Quan sát các tình huống trực quan để tò mò trước khi vào bài.</p>
                      </div>
                      <span className="text-xs font-black uppercase tracking-widest text-blue-400">Kết nối thực tế</span>
                    </div>
                    <div className={cn('grid gap-5', gridColsClass)}>
                      {cards.map(card => (
                        <figure key={card.title} className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-blue-100 transition hover:-translate-y-1 hover:shadow-xl">
                          <img src={card.src} alt={card.title} className="aspect-[3/2] w-full object-cover" loading="lazy" />
                          <figcaption className="flex-1 p-4 sm:p-5">
                            <p className="text-base font-black leading-snug text-blue-950 sm:text-lg">{card.title}</p>
                            {card.caption && <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">{card.caption}</p>}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="border-t border-slate-100 p-5 sm:p-6">
              <div className="grid gap-4 md:grid-cols-3">
                <label className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-wide text-slate-400">Họ và tên</span>
                  <input value={studentName} onChange={event => setStudentName(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold outline-none focus:border-blue-400 focus:bg-white" placeholder="VD: Nguyễn Minh Anh" />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-wide text-slate-400">Lớp</span>
                  <input value={studentClass} onChange={event => setStudentClass(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold outline-none focus:border-blue-400 focus:bg-white" placeholder="VD: 11A1" />
                </label>
                <label className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-wide text-slate-400">Mã học sinh cố định</span>
                  <input value={studentCode} onChange={event => setStudentCode(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold uppercase outline-none focus:border-blue-400 focus:bg-white" placeholder="VD: 11A1-025" />
                </label>
              </div>

              <div className="mt-5 rounded-2xl border border-purple-100 bg-purple-50/60 p-4">
                <label className="space-y-2">
                  <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-purple-700">
                    <Key className="h-3.5 w-3.5" /> API key AI (để AI chấm bài & cá nhân hóa)
                  </span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      value={studentAiKeyInput}
                      onChange={event => setStudentAiKeyInput(event.target.value)}
                      className="w-full rounded-2xl border border-purple-200 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-purple-400"
                      placeholder="Dán API key vào đây..."
                    />
                    <button
                      type="button"
                      onClick={handleSaveStudentAiKey}
                      className="shrink-0 rounded-2xl bg-purple-600 px-5 py-3 text-sm font-black text-white transition hover:bg-purple-700 sm:w-auto"
                    >
                      {aiKeySaved ? 'Đã lưu ✓' : 'Lưu key'}
                    </button>
                  </div>
                </label>
                <p className="mt-2 text-xs font-semibold leading-5 text-purple-600">
                  {STUDENT_KEY_GUIDE} Không có key AI vẫn học bình thường — chỉ không dùng được tính năng AI chấm ảnh/cá nhân hóa.{' '}
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="underline">
                    Lấy key miễn phí tại đây
                  </a>
                  . Key chỉ lưu trên máy của em, không gửi cho ai khác.
                </p>
              </div>

              <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-sm font-black text-blue-950">Em muốn học theo cách nào?</p>
                <div className="mt-3 grid gap-2 md:grid-cols-3">
                  {learningPurposeOptions.map(option => (
                    <button
                      key={option.purpose}
                      type="button"
                      onClick={() => setLearningPurpose(option.purpose)}
                      className={cn(
                        'rounded-2xl border px-3 py-3 text-left transition',
                        learningPurpose === option.purpose ? 'border-blue-500 bg-white ring-2 ring-blue-200' : 'border-blue-100 bg-blue-50 hover:bg-white',
                      )}
                    >
                      <span className="block text-sm font-black text-slate-800">{option.label}</span>
                      <span className="mt-1 block text-xs font-semibold leading-5 text-slate-500">{option.description}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs font-bold text-blue-700">{learningPurposePlan.description}</p>
              </div>

              <button onClick={handleIdentify} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-blue-100 transition hover:bg-blue-700 sm:w-auto">
                Bắt đầu học <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === 'diagnostic' && (
          <>
            {(lesson.coverImageRealistic || lesson.coverImageTextbook) && (
              <div className="mb-4 overflow-hidden rounded-xl shadow-sm">
                <img
                  src={lesson.coverImageTextbook || lesson.coverImageRealistic}
                  alt={`Minh họa: ${lesson.title}`}
                  className="max-h-56 w-full object-cover"
                />
                {lesson.coverImageRealistic && lesson.coverImageTextbook && (
                  <div className="flex justify-end gap-2 bg-gray-50 p-2 text-xs text-gray-500">
                    <span>Xem ảnh:</span>
                    <button className="underline" onClick={() => setShowRealisticCover(true)}>
                      Cinematic
                    </button>
                  </div>
                )}
              </div>
            )}
              <StudentAssessmentCard
                title="Bước 2. Test đầu giờ"
                description={`Hoàn thành trong khoảng ${lesson.diagnosticTest.durationMinutes} phút để hệ thống xác định tuyến học phù hợp.`}
                questions={lesson.diagnosticTest.questions}
                answers={diagnosticAnswers}
                setAnswers={setDiagnosticAnswers}
                submitLabel="Nộp test và nhận tuyến học"
                onSubmit={handleDiagnosticSubmit}
                timer={{
                  plannedSeconds: lesson.diagnosticTest.durationMinutes * 60,
                  elapsedSeconds: elapsedSecondsFor('diagnostic'),
                  remainingSeconds: remainingSecondsFor('diagnostic', lesson.diagnosticTest.durationMinutes * 60),
                }}
              />
            </>
        )}

        {stage === 'exit-ticket' && (
          <StudentAssessmentCard
            title="Bước 3. Bài kiểm tra cuối"
            description={`Làm trong khoảng ${lesson.exitTicket.durationMinutes} phút để khép lại bài học này.`}
            questions={lesson.exitTicket.questions}
            answers={exitTicketAnswers}
            setAnswers={setExitTicketAnswers}
            submitLabel="Nộp bài kiểm tra cuối"
            onSubmit={handleExitTicketSubmit}
            timer={{
              plannedSeconds: lesson.exitTicket.durationMinutes * 60,
              elapsedSeconds: elapsedSecondsFor('exit-ticket'),
              remainingSeconds: remainingSecondsFor('exit-ticket', lesson.exitTicket.durationMinutes * 60),
            }}
          />
        )}

        {stage === 'dewey-lesson' && deweyHtml && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex min-h-0 flex-col gap-3 overflow-visible sm:gap-4">
            {/* Mô phỏng theo từng mảnh đã nằm TRONG iframe bài học Dewey (khối .unit-simulation).
                Bỏ khối LessonSimulationViewer ngoài vì nó kẹt ở mảnh #1 (currentUnitIndex đứng yên = 0). */}
            <iframe
              srcDoc={deweyHtml}
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              className="min-h-[72vh]"
              scrolling="auto"
              style={{ width: '100%', height: 'calc(100dvh - 18rem)', minHeight: '72vh', border: 'none', borderRadius: 16, display: 'block' }}
              title="Bài học Dewey"
            />
            {isSaving && (
              <div className="mt-3 rounded-2xl bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">
                Đang lưu kết quả…
              </div>
            )}
          </motion.section>
        )}

        {stage === 'complete' && diagnosticAttempt && exitTicketAttempt && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-green-100 bg-white p-6 text-center shadow-sm">
            <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
            <h2 className="mt-3 text-2xl font-black text-slate-800">Đã lưu kết quả học tập</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm font-semibold leading-6 text-slate-500">
              Kết quả tiết học đã được lưu vào tiến trình cá nhân và hồ sơ học tập dài hạn của em. Các tiết sau hệ thống có thể dùng dữ liệu này để đề xuất tuyến học phù hợp hơn.
            </p>
            <div className="mx-auto mt-5 grid max-w-2xl gap-3 md:grid-cols-3">
              <ResultTile label="Tuyến học" value={routeLabel[recommendedRoute]} />
              <ResultTile label="Test đầu giờ" value={`${totalDiagnosticScore}/${maxDiagnosticScore}`} />
              <ResultTile label="Hồ sơ đã học" value={`${profile?.totalSessions || 1} tiết`} />
            </div>

            {lesson.completionReward && (() => {
              const tool = getToolsByIds([lesson.completionReward.toolId])[0];
              if (!tool) return null;
              return (
                <div className="mt-6 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-6 text-left">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="text-2xl">🎮</span>
                    <h3 className="font-bold text-slate-800">Phần thưởng cho em</h3>
                  </div>
                  <p className="mb-4 text-sm text-slate-700">{lesson.completionReward.message}</p>
                  <a
                    href={tool.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-2 rounded-2xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
                  >
                    Mở {tool.name} →
                  </a>
                </div>
              );
            })()}
          </motion.section>
        )}
      </div>

      {showRealisticCover && lesson.coverImageRealistic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setShowRealisticCover(false)}
        >
          <img
            src={lesson.coverImageRealistic}
            alt={`Minh họa cinematic: ${lesson.title}`}
            className="max-h-[85vh] max-w-5xl rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};

const InteractiveWorkedExampleCard = ({
  example,
  index,
  interaction,
  plannedSeconds,
  hintDelaySeconds,
  elapsedSeconds,
  remainingSeconds,
  onStart,
  onAnswerChange,
  onRevealHint,
  onImageChange,
  onSubmit,
  onGradeImage,
}: {
  example: WorkedExample;
  index: number;
  interaction?: WorkedExampleInteraction;
  plannedSeconds: number;
  hintDelaySeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  onStart: () => void;
  onAnswerChange: (answer: string) => void;
  onRevealHint: () => void;
  onImageChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: () => void;
  onGradeImage: () => void;
}) => {
  const state = interaction || { answer: '', submitted: false, hintRevealed: false };
  const hasStarted = elapsedSeconds > 0;
  const canShowTimedHint = elapsedSeconds >= hintDelaySeconds || remainingSeconds <= 0;
  const shouldShowHint = state.hintRevealed || canShowTimedHint;
  const isImageMode = example.responseMode === 'image_upload';
  const hasResponse = isImageMode ? Boolean(state.imageBase64 || state.answer.trim()) : Boolean(state.answer.trim());
  const hints = example.hints?.length ? example.hints : [example.explanation];

  return (
    <div className="flex h-full flex-col rounded-3xl border border-blue-100 bg-blue-50/60 p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-wide text-blue-600">Ví dụ tương tác {index + 1}</p>
          <h4 className="mt-1 text-base font-black text-slate-800">{example.title}</h4>
        </div>
        <SectionTimer plannedSeconds={plannedSeconds} elapsedSeconds={elapsedSeconds} remainingSeconds={remainingSeconds} compact />
      </div>

      <div className="mt-4 rounded-2xl bg-white p-4 text-sm font-bold leading-7 text-slate-800">
        <MathBlock className="text-slate-800">{example.problem}</MathBlock>
      </div>

      {!hasStarted ? (
        <button onClick={onStart} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-blue-100 transition hover:bg-blue-700 sm:w-fit">
          <Clock3 className="h-4 w-4" /> Bắt đầu suy nghĩ
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <label className="block space-y-2">
            <span className="text-xs font-black uppercase tracking-wide text-slate-500">Ý tưởng/lời giải nháp của em</span>
            <textarea
              value={state.answer}
              onChange={event => onAnswerChange(event.target.value)}
              disabled={state.submitted}
              rows={isImageMode ? 3 : 5}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold leading-6 outline-none transition focus:border-blue-400 disabled:bg-slate-100"
              placeholder="Viết cách làm của em trước. Hệ thống chỉ hiện lời giải sau khi em nộp."
            />
          </label>

          {isImageMode && (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-4">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl bg-blue-50 px-4 py-4 text-center text-sm font-black text-blue-700 transition hover:bg-blue-100">
                <Camera className="h-5 w-5" /> Chụp/tải ảnh bài làm viết tay
                <input type="file" accept="image/*" capture="environment" onChange={onImageChange} className="hidden" disabled={state.submitted} />
              </label>
              {state.imagePreviewUrl && (
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <img src={state.imagePreviewUrl} alt={state.imageName || 'Ảnh bài làm'} className="max-h-64 w-full object-contain" />
                </div>
              )}
              {state.imageName && <p className="mt-2 text-xs font-bold text-slate-500"><UploadCloud className="mr-1 inline h-3 w-3" />{state.imageName}</p>}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              onClick={onRevealHint}
              disabled={state.submitted || !hasStarted || !canShowTimedHint}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-black text-amber-700 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Lightbulb className="h-4 w-4" /> {canShowTimedHint ? 'Xem gợi ý' : `Gợi ý mở sau ${formatDuration(Math.max(0, hintDelaySeconds - elapsedSeconds))}`}
            </button>
            <button
              onClick={onSubmit}
              disabled={!hasResponse || state.submitted}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-indigo-100 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              <Send className="h-4 w-4" /> Nộp để xem lời giải
            </button>
          </div>

          {!shouldShowHint && !state.submitted && (
            <p className="rounded-2xl bg-white/70 px-4 py-3 text-xs font-bold text-slate-500">
              Em hãy tự thử trước. Gợi ý sẽ tự mở khi hết thời gian chờ, lúc đó em mới có thể bấm xem gợi ý.
            </p>
          )}

          {shouldShowHint && !state.submitted && (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
              <p className="mb-2 text-xs font-black uppercase tracking-wide text-amber-600">Gợi ý</p>
              <ul className="list-disc space-y-2 pl-4">
                {hints.map(hint => <li key={hint}><MathBlock className="text-amber-900">{hint}</MathBlock></li>)}
              </ul>
            </div>
          )}

          {state.submitted && (
            <div className="space-y-3 rounded-2xl border border-green-100 bg-green-50 p-4">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-green-700"><CheckCircle2 className="h-4 w-4" /> Đã nộp sau {formatDuration(state.durationSeconds || elapsedSeconds)}</p>
              <div>
                <p className="text-sm font-black text-slate-800">Lời giải chuẩn</p>
                <MathBlock className="mt-2 text-slate-700">{example.solution}</MathBlock>
              </div>
              <div>
                <p className="text-sm font-black text-blue-800">Chữa/gợi ý đối chiếu</p>
                <MathBlock className="mt-2 text-blue-800">{example.explanation}</MathBlock>
              </div>
              {isImageMode && (
                <div className="rounded-2xl border border-purple-100 bg-white p-4">
                  <button
                    onClick={onGradeImage}
                    disabled={state.isGrading || !state.imageBase64}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-purple-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-purple-100 transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-fit"
                  >
                    <Sparkles className="h-4 w-4" /> {state.isGrading ? 'AI đang chấm ảnh...' : 'Nhờ AI chấm ảnh tham khảo'}
                  </button>
                  {state.imageDownloadUrl && (
                    <a href={state.imageDownloadUrl} target="_blank" rel="noreferrer" className="mt-3 block rounded-2xl bg-blue-50 p-3 text-xs font-black text-blue-700 underline">
                      Ảnh gốc đã lưu để giáo viên phúc khảo
                    </a>
                  )}
                  {state.aiFeedback && <MathBlock className="mt-3 rounded-2xl bg-purple-50 p-3 text-purple-900">{state.aiFeedback}</MathBlock>}
                </div>
              )}
            </div>
          )}

          {state.gradingError && <p className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">{state.gradingError}</p>}
        </div>
      )}
    </div>
  );
};

const StudentAssessmentCard = ({
  title,
  description,
  questions,
  answers,
  setAnswers,
  submitLabel,
  disabled,
  onSubmit,
  timer,
}: {
  title: string;
  description: string;
  questions: AdaptiveLesson['diagnosticTest']['questions'];
  answers: Record<string, string>;
  setAnswers: Dispatch<SetStateAction<Record<string, string>>>;
  submitLabel: string;
  disabled?: boolean;
  onSubmit: () => void;
  timer?: {
    plannedSeconds: number;
    elapsedSeconds: number;
    remainingSeconds: number;
  };
}) => (
  <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
    <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div>
        <h2 className="text-xl font-black text-slate-800">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      {timer && <SectionTimer {...timer} />}
    </div>
    <div className="space-y-4">
      {questions.map((question, index) => (
        <div key={question.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <div className="font-bold text-slate-800">
            Câu {index + 1}. <MathBlock className="mt-1 text-slate-800">{question.prompt}</MathBlock>
          </div>
          {question.options ? (
            <div className="mt-3 grid gap-2">
              {question.options.map(option => (
                <label key={option} className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold text-slate-700 transition hover:border-blue-300">
                  <input
                    type="radio"
                    name={question.id}
                    value={option}
                    checked={getQuestionAnswer(question.id, answers) === option}
                    onChange={() => setAnswers(prev => ({ ...prev, [question.id]: option }))}
                    className="mt-1"
                  />
                  <span><MathText>{option}</MathText></span>
                </label>
              ))}
            </div>
          ) : (
            <textarea
              value={getQuestionAnswer(question.id, answers)}
              onChange={event => setAnswers(prev => ({ ...prev, [question.id]: event.target.value }))}
              rows={3}
              className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-blue-400"
              placeholder="Nhập câu trả lời của em..."
            />
          )}
        </div>
      ))}
    </div>
    <button disabled={disabled} onClick={onSubmit} className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-blue-100 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
      <Send className="h-4 w-4" /> {submitLabel}
    </button>
  </motion.section>
);

const SectionTimer = ({ plannedSeconds, elapsedSeconds, remainingSeconds, compact = false }: { plannedSeconds: number; elapsedSeconds: number; remainingSeconds: number; compact?: boolean }) => {
  const isOvertime = remainingSeconds <= 0;
  const isNearlyOutOfTime = remainingSeconds > 0 && remainingSeconds <= 30;
  return (
    <div className={cn(
      'rounded-2xl border px-4 py-3 text-sm font-black',
      isOvertime ? 'border-red-100 bg-red-50 text-red-700' : 'border-blue-100 bg-blue-50 text-blue-700',
      compact && 'px-3 py-2 text-xs'
    )}>
      <div className="flex items-center gap-2">
        <Clock3 className="h-4 w-4" />
        <span className={`font-black tabular-nums ${
          isNearlyOutOfTime ? 'text-red-600 animate-pulse' : isOvertime ? 'text-red-700' : 'text-slate-700'
        }`}>
          {isOvertime ? 'Quá giờ' : 'Còn lại'}: {formatDuration(remainingSeconds)}
        </span>
      </div>
      {!compact && (
        <p className="mt-1 text-xs font-bold opacity-75">Đã dùng {formatDuration(elapsedSeconds)} / dự kiến {formatDuration(plannedSeconds)}</p>
      )}
    </div>
  );
};

const TaskPanel = ({ title, tasks = [], tone }: { title: string; tasks?: AdaptiveLesson['knowledgeUnits'][number]['supportTasks']; tone: 'blue' | 'amber' | 'purple' }) => {
  const toneClass = {
    blue: 'border-blue-100 bg-blue-50 text-blue-800',
    amber: 'border-amber-100 bg-amber-50 text-amber-800',
    purple: 'border-purple-100 bg-purple-50 text-purple-800',
  }[tone];

  return (
    <div className={cn('rounded-2xl border p-4', toneClass)}>
      <p className="text-xs font-black uppercase tracking-wide">{title}</p>
      <div className="mt-3 space-y-3">
        {tasks.map(task => (
          <div key={task.id} className="rounded-xl bg-white/70 p-3 text-sm font-semibold leading-6">
            <MathText>{task.prompt}</MathText>
            {task.hints.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs font-bold opacity-80">
                {task.hints.slice(0, 2).map(hint => <li key={hint}><MathText>{hint}</MathText></li>)}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const MiniStat = ({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) => (
  <div className="overflow-visible rounded-2xl bg-white/15 px-3.5 pb-4 pt-5 backdrop-blur sm:px-4 sm:pb-4 sm:pt-5">
    <div className="mx-auto mb-2 flex justify-center leading-none">{icon}</div>
    <p className="text-2xl font-black">{value}</p>
    <p className="text-[10px] font-bold uppercase text-blue-100">{label}</p>
  </div>
);

const ResultTile = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-slate-50 p-4">
    <p className="text-lg font-black text-slate-800">{value}</p>
    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p>
  </div>
);

const FullPageState = ({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
    <div className="w-full max-w-md rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-50">{icon}</div>
      <h1 className="text-xl font-black text-slate-800">{title}</h1>
      <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  </div>
);
