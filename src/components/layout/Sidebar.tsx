import { motion } from 'motion/react';
import {
  Sparkles,
  LayoutDashboard,
  Plus,
  FileText,
  Layout,
  MessageSquare,
  Settings,
  X,
  Menu,
  LogOut,
  GraduationCap,
  ClipboardCheck,
  Eye,
  Globe,
  WandSparkles,
  Users,
  ShieldCheck,
  CalendarRange,
  Wallet,
  LibraryBig,
  Wrench
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  onCreatorTabClick: () => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (val: boolean) => void;
  setIsSettingsOpen: (val: boolean) => void;
  handleLogout: () => void;
  /** Tài khoản chủ dự án — hiện thêm mục Quản trị (quyền thật kiểm ở máy chủ). */
  isAdmin?: boolean;
}

export const Sidebar = ({
  activeTab,
  setActiveTab,
  onCreatorTabClick,
  isSidebarOpen,
  setIsSidebarOpen,
  setIsSettingsOpen,
  handleLogout,
  isAdmin = false
}: SidebarProps) => {
  const menuItems = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'classes', label: 'Lớp học', icon: Users },
    { id: 'lessonSchedule', label: 'Lịch báo giảng', icon: CalendarRange },
    { id: 'creator', label: 'Soạn giáo án', icon: Plus },
    { id: 'lessonUpgrade', label: 'Nâng cấp giáo án', icon: WandSparkles },
    { id: 'testing', label: 'Bảng Kiểm tra', icon: GraduationCap },
    { id: 'exams', label: 'Thi online', icon: Globe },
    { id: 'grading', label: 'Chấm điểm AI', icon: ClipboardCheck },
    // Icon khác 'Chấm điểm AI' ngay trên: khi sidebar thu gọn chỉ còn biểu
    // tượng, trùng icon là hai mục không phân biệt được.
    { id: 'duGio', label: 'Dự giờ', icon: Eye },
    { id: 'adaptiveLessons', label: 'Quản lý bài học', icon: FileText },
    { id: 'aiTools', label: 'Công cụ AI', icon: Wrench },
    { id: 'library', label: 'Thư viện', icon: LibraryBig },
    { id: 'templates', label: 'Mẫu giáo án', icon: Layout },
    { id: 'chat', label: 'AI Tutor', icon: MessageSquare },
    { id: 'aiBilling', label: 'Chi phí AI', icon: Wallet },
    ...(isAdmin ? [{ id: 'admin', label: 'Quản trị', icon: ShieldCheck }] : []),
  ];

  // Trên điện thoại menu đè lên nội dung, chọn xong phải tự đóng.
  const closeOnPhone = () => {
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  return (
    <motion.aside
      initial={false}
      animate={{ width: isSidebarOpen ? 280 : 80 }}
      className={cn(
        'flex flex-col h-full bg-white border-r border-slate-200 shadow-sm z-50 md:z-30',
        'fixed inset-y-0 left-0 md:relative md:inset-auto',
        'transition-transform duration-300',
        !isSidebarOpen ? '-translate-x-full md:translate-x-0' : 'translate-x-0'
      )}
    >
      <div className="px-4 py-4 flex items-center gap-3 overflow-hidden">
        <div className="w-9 h-9 rounded-xl gradient-bg flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-200">
          <Sparkles className="text-white w-5 h-5" />
        </div>
        {isSidebarOpen && (
          <div className="flex flex-col">
            <span className="font-bold text-xl text-slate-900 whitespace-nowrap tracking-tight">SmartPlan <span className="text-blue-600">AI</span></span>
            <span className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">Trợ lý sư phạm</span>
          </div>
        )}
      </div>

      {/* overflow-y-auto: menu dài thì cuộn trong vùng này, KHÔNG đẩy mất nút Thu gọn/Đăng xuất ở footer */}
      <nav className="flex-1 overflow-y-auto px-3 space-y-1 mt-2">
        {menuItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                item.id === 'creator' ? onCreatorTabClick() : setActiveTab(item.id as any);
                closeOnPhone();
              }}
              aria-label={item.label}
              title={isSidebarOpen ? undefined : item.label}
              className={cn(
                'w-full min-h-11 lg:min-h-0 flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all duration-200 group relative',
                isActive
                  ? 'bg-blue-600 text-white shadow-xl shadow-blue-100'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <item.icon className={cn('w-4.5 h-4.5 flex-shrink-0', isActive ? 'text-white' : 'group-hover:text-blue-500')} />
              {isSidebarOpen && <span className="text-sm font-semibold">{item.label}</span>}

              {isActive && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute left-0 w-1 h-5 bg-white rounded-r-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 space-y-1 border-t border-slate-50 mt-auto">
        <button
          onClick={() => { setIsSettingsOpen(true); closeOnPhone(); }}
          aria-label="Cài đặt"
          title={isSidebarOpen ? undefined : 'Cài đặt'}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-500 hover:bg-slate-50 transition-all group"
        >
          <Settings className="w-4.5 h-4.5 flex-shrink-0 group-hover:rotate-45 transition-transform" />
          {isSidebarOpen && <span className="text-sm font-medium">Cài đặt</span>}
        </button>

        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          aria-label={isSidebarOpen ? 'Thu gọn menu' : 'Mở rộng menu'}
          title={isSidebarOpen ? undefined : 'Mở rộng menu'}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-500 hover:bg-slate-50 transition-all"
        >
          {isSidebarOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
          {isSidebarOpen && <span className="text-sm font-medium">Thu gọn menu</span>}
        </button>

        <button
          onClick={handleLogout}
          aria-label="Đăng xuất"
          title={isSidebarOpen ? undefined : 'Đăng xuất'}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-red-500 hover:bg-red-50 transition-all group mt-2 bg-red-50/10"
        >
          <LogOut className="w-4.5 h-4.5 flex-shrink-0 group-hover:-translate-x-1 transition-transform" />
          {isSidebarOpen && <span className="text-sm font-bold">Đăng xuất</span>}
        </button>
      </div>
    </motion.aside>
  );
};
