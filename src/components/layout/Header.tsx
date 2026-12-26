import { useState, useRef, useEffect, useMemo, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Search, History, BookOpen, FileText, GraduationCap, X } from 'lucide-react';
import { AppData } from '../../types';
import type { TeacherClass } from '../../types';
import { filterHeaderStudents } from './headerStudentSearch';
import { matchesSearch } from '../../utils/vietnameseSearch';

type ActiveTab = 'dashboard' | 'classes' | 'creator' | 'library' | 'chat' | 'templates' | 'testing' | 'grading' | 'exams' | 'adaptiveLessons' | 'aiTools' | 'lessonSchedule' | 'aiBilling' | 'admin' | 'lessonUpgrade' | 'duGio';

const HEADER_FEATURES: { id: ActiveTab; label: string }[] = [
  { id: 'dashboard', label: 'Tổng quan' },
  { id: 'classes', label: 'Lớp học' },
  { id: 'lessonSchedule', label: 'Lịch báo giảng' },
  { id: 'creator', label: 'Soạn giáo án' },
  { id: 'lessonUpgrade', label: 'Nâng cấp giáo án' },
  { id: 'testing', label: 'Bảng kiểm tra' },
  { id: 'exams', label: 'Thi online' },
  { id: 'grading', label: 'Chấm điểm AI' },
  { id: 'duGio', label: 'Dự giờ' },
  { id: 'adaptiveLessons', label: 'Quản lý bài học' },
  { id: 'aiTools', label: 'Công cụ AI' },
  { id: 'library', label: 'Thư viện' },
  { id: 'templates', label: 'Mẫu giáo án' },
  { id: 'chat', label: 'AI Tutor' },
  { id: 'aiBilling', label: 'Chi phí AI' },
  { id: 'admin', label: 'Quản trị' },
];

export const filterHeaderFeatures = (query: string) => {
  if (!query.trim()) return [];
  return HEADER_FEATURES.filter(feature => matchesSearch(feature.label, query)).slice(0, 6);
};

interface HeaderProps {
  activeTab: string;
  data: AppData;
  userId?: string | null;
  setIsSettingsOpen: (val: boolean) => void;
  setActiveTab: (tab: ActiveTab) => void;
  onStudentSearchSelect?: (classId: string, studentId: string) => void;
  loadStudentSearchClasses?: () => Promise<TeacherClass[]>;
  /** Chip Ví AI (chỉ có khi giáo viên đã đăng nhập). */
  aiChip?: ReactNode;
  isAdmin?: boolean;
}

const timeAgo = (ts: number) => {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.floor(h / 24)} ngày trước`;
};

export const Header = ({ activeTab, data, userId, setIsSettingsOpen, setActiveTab, onStudentSearchSelect, loadStudentSearchClasses, aiChip, isAdmin = false }: HeaderProps) => {
  const [showHistory, setShowHistory] = useState(false);
  const [featureSearch, setFeatureSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Dưới cỡ máy tính, ô tìm phủ lên đầu trang khi bấm nút kính lúp.
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const closeSearch = () => { setFeatureSearch(''); setIsSearchOpen(false); };
  const [accessibleClasses, setAccessibleClasses] = useState<TeacherClass[] | null>(null);
  const searchData = useMemo(() => {
    if (!accessibleClasses) return data;
    const accessibleIds = new Set(accessibleClasses.map(cls => cls.id));
    return { ...data, classes: [...accessibleClasses, ...data.classes.filter(cls => !accessibleIds.has(cls.id))] };
  }, [accessibleClasses, data]);
  const studentResults = useMemo(() => filterHeaderStudents(featureSearch, searchData), [featureSearch, searchData]);

  const searchUserId = useRef(userId);
  searchUserId.current = userId;
  useEffect(() => { setAccessibleClasses(null); }, [userId]);
  const loadAccessibleClasses = () => {
    if (!loadStudentSearchClasses || accessibleClasses) return;
    const requestedFor = userId;
    void loadStudentSearchClasses().then(loaded => { if (searchUserId.current === requestedFor) setAccessibleClasses(loaded); }).catch(() => {});
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setShowHistory(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) closeSearch();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const activityFeed = useMemo(() => {
    const items: { id: string; title: string; timestamp: number; tab: string; badge: string; color: string; icon: React.ReactNode }[] = [];

    data.lessonPlans.slice(0, 10).forEach(p => {
      items.push({
        id: p.id,
        title: p.title,
        timestamp: new Date(p.updatedAt || p.createdAt).getTime(),
        tab: 'creator',
        badge: 'Giáo án',
        color: 'bg-blue-100 text-blue-700',
        icon: <BookOpen className="w-3.5 h-3.5" />,
      });
    });

    (data.gradingSessions || []).slice(0, 5).forEach(s => {
      items.push({
        id: s.id,
        title: s.title,
        timestamp: new Date(s.createdAt).getTime(),
        tab: 'grading',
        badge: 'Chấm bài',
        color: 'bg-purple-100 text-purple-700',
        icon: <GraduationCap className="w-3.5 h-3.5" />,
      });
    });

    try {
      const raw = localStorage.getItem(`testing_history:${userId || 'anonymous'}`);
      if (raw) {
        const entries = JSON.parse(raw) as { id: string; timestamp: number; title: string; mode: string }[];
        entries.slice(0, 5).forEach(e => {
          const modeLabel = e.mode === 'create' ? 'Soạn đề' : e.mode === 'audit' ? 'Soát lỗi' : 'Trộn đề';
          const modeColor = e.mode === 'create' ? 'bg-green-100 text-green-700' : e.mode === 'audit' ? 'bg-orange-100 text-orange-700' : 'bg-amber-100 text-amber-700';
          items.push({
            id: e.id,
            title: e.title,
            timestamp: e.timestamp,
            tab: 'testing',
            badge: modeLabel,
            color: modeColor,
            icon: <FileText className="w-3.5 h-3.5" />,
          });
        });
      }
    } catch {}

    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 15);
  }, [data.lessonPlans, data.gradingSessions, userId]);

  const getTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Bảng điều khiển';
      case 'classes': return 'Quản lý lớp học';
      case 'creator': return 'Trình soạn thảo AI';
      case 'library': return 'Thư viện';
      case 'lessonUpgrade': return 'Nâng cấp giáo án';
      case 'testing': return 'Bảng kiểm tra';
      case 'grading': return 'Chấm điểm AI';
      case 'duGio': return 'Dự giờ';
      case 'templates': return 'Mẫu tài liệu';
      case 'chat': return 'AI Tutor';
      case 'exams': return 'Thi online';
      case 'adaptiveLessons': return 'Quản lý bài học';
      case 'aiTools': return 'Công cụ AI';
      case 'lessonSchedule': return 'Lịch báo giảng';
      case 'aiBilling': return 'Chi phí AI';
      case 'admin': return 'Quản trị hệ thống';
      default: return 'SmartPlan AI';
    }
  };

  return (
    <header className="h-16 shrink-0 sm:h-20 bg-white border-b border-slate-100 flex items-center justify-between gap-2 px-3 sm:px-8 sticky top-0 z-20 backdrop-blur-md bg-white/80">
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <h1 className="line-clamp-2 text-base leading-tight sm:line-clamp-1 sm:text-xl font-black text-slate-800 tracking-tight">{getTitle()}</h1>
        {activeTab === 'creator' && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-green-50 text-green-600 rounded-full text-[10px] font-bold uppercase tracking-widest border border-green-100">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> AI Online
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-6">
        <div ref={searchRef} className={`${isSearchOpen ? 'absolute inset-0 z-30 flex gap-2 bg-white px-3 sm:px-8' : 'hidden'} items-center group lg:relative lg:inset-auto lg:z-auto lg:flex lg:gap-0 lg:bg-transparent lg:px-0`}>
          <Search className="absolute left-6 sm:left-11 lg:left-3 w-4 h-4 text-slate-400 group-focus-within:text-blue-500" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder={isSearchOpen ? 'Tên, mã học sinh hoặc tính năng...' : 'Tìm tính năng...'}
            onKeyDown={e => { if (e.key === 'Escape') closeSearch(); }}
            value={featureSearch}
            onFocus={loadAccessibleClasses}
            onChange={e => { setFeatureSearch(e.target.value); loadAccessibleClasses(); }}
            className="pl-10 pr-4 py-2 min-h-11 lg:min-h-0 bg-slate-50 border border-slate-50 rounded-xl text-base lg:text-xs outline-none focus:ring-2 focus:ring-blue-500/10 focus:bg-white transition-all w-full lg:w-48"
          />
          <button type="button" onClick={closeSearch} aria-label="Đóng tìm kiếm" className="shrink-0 p-3 text-slate-500 hover:bg-slate-50 rounded-xl lg:hidden">
            <X className="w-5 h-5" />
          </button>
          {featureSearch.trim() && (
            <div className="absolute inset-x-3 top-[3.75rem] sm:top-[4.5rem] max-h-[60dvh] overflow-y-auto sm:inset-x-8 lg:inset-x-auto lg:right-0 lg:top-11 lg:max-h-none lg:w-72 rounded-2xl border border-slate-100 bg-white p-2 shadow-xl z-50">
              {studentResults.length > 0 && (
                <div className="mb-1 border-b border-slate-100 pb-1">
                  <p className="px-3 py-2 text-[10px] font-black uppercase tracking-wider text-slate-400">Học sinh</p>
                  {studentResults.map(result => (
                    <button key={`${result.classId}-${result.student.id}`} type="button" onClick={() => { onStudentSearchSelect?.(result.classId, result.student.id); closeSearch(); }} className="w-full rounded-xl px-3 py-2.5 lg:py-2 text-left text-sm lg:text-xs text-slate-700 hover:bg-slate-50">
                      <span className="block font-semibold">{result.student.name} · Mã HS {result.student.code}</span>
                      <span className="block text-xs lg:text-[10px] text-slate-400">{result.className}</span>
                    </button>
                  ))}
                </div>
              )}
              {(filterHeaderFeatures(featureSearch).filter(feature => isAdmin || feature.id !== 'admin').length === 0 && studentResults.length === 0) ? (
                <p className="px-3 py-2 text-xs text-slate-400">Không tìm thấy tính năng</p>
              ) : (
                filterHeaderFeatures(featureSearch).filter(feature => isAdmin || feature.id !== 'admin').map(feature => (
                  <button
                    key={feature.id}
                    type="button"
                    onClick={() => { setActiveTab(feature.id); closeSearch(); }}
                    className="w-full rounded-xl px-3 py-3 lg:py-2 text-left text-sm lg:text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {feature.label}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          {aiChip}
          <button
            type="button"
            onClick={() => { flushSync(() => setIsSearchOpen(true)); searchInputRef.current?.focus(); }}
            className="p-2.5 text-slate-500 hover:bg-slate-50 rounded-xl transition-all lg:hidden"
            aria-label="Tìm học sinh, tính năng"
          >
            <Search className="w-5 h-5" />
          </button>
          {/* History button */}
          <div className="relative" ref={ref}>
            <button
              onClick={() => setShowHistory(v => !v)}
              className="p-2.5 text-slate-400 hover:bg-slate-50 rounded-xl transition-all relative"
              title="Lịch sử hoạt động"
            >
              <History className="w-5 h-5" />
              {activityFeed.length > 0 && (
                <div className="absolute top-2 right-2 w-2 h-2 bg-blue-500 rounded-full" />
              )}
            </button>

            {showHistory && (
              <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-50 flex items-center justify-between">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-500" />
                    Lịch sử hoạt động
                  </h3>
                  <span className="text-[10px] text-slate-400">{activityFeed.length} mục</span>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {activityFeed.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">Chưa có hoạt động nào</p>
                  ) : (
                    activityFeed.map(item => (
                      <button
                        key={item.id}
                        onClick={() => { setActiveTab(item.tab as ActiveTab); setShowHistory(false); }}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0"
                      >
                        <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${item.color}`}>
                          {item.icon}{item.badge}
                        </span>
                        <span className="text-xs text-slate-700 font-medium flex-1 truncate">{item.title}</span>
                        <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">{timeAgo(item.timestamp)}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="hidden sm:block h-8 w-[1px] bg-slate-100 mx-2" />

          <button
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-3 p-1 sm:pl-4 rounded-xl hover:bg-slate-50 transition-all border border-transparent hover:border-slate-100"
          >
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-700">{data.authorName || 'Thầy Cô'}</p>
              <p className="text-[10px] text-slate-400 font-medium">Giáo viên</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-blue-100">
              {data.authorName?.charAt(0) || 'G'}
            </div>
          </button>
        </div>
      </div>
    </header>
  );
};
