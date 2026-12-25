import { ClipboardCheck, LayoutDashboard, Menu, Plus, Users } from 'lucide-react';
import { cn } from '../../lib/utils';

const ITEMS = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'classes', label: 'Lớp học', icon: Users },
  { id: 'creator', label: 'Soạn bài', icon: Plus },
  { id: 'grading', label: 'Chấm điểm', icon: ClipboardCheck },
] as const;

interface TeacherBottomNavProps {
  activeTab: string;
  onSelect: (tab: (typeof ITEMS)[number]['id']) => void;
  onOpenMenu: () => void;
}

/** Thanh mục ở đáy màn hình điện thoại, cùng kiểu với cổng học sinh. */
export const TeacherBottomNav = ({ activeTab, onSelect, onOpenMenu }: TeacherBottomNavProps) => {
  const inBar = ITEMS.some(item => item.id === activeTab);
  const buttonClass = (active: boolean) => cn(
    'flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl py-1 text-[11px] font-bold min-[360px]:text-xs focus-visible:outline-2 focus-visible:outline-blue-600',
    active ? 'bg-blue-50 text-blue-700' : 'text-slate-500',
  );
  return (
    <nav aria-label="Mục chính" className="no-print z-20 grid shrink-0 grid-cols-5 gap-1 border-t border-slate-200 bg-white px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden">
      {ITEMS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined} onClick={() => onSelect(id)} className={buttonClass(activeTab === id)}>
          <Icon className="h-5 w-5 shrink-0" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" aria-current={inBar ? undefined : 'page'} onClick={onOpenMenu} className={buttonClass(!inBar)}>
        <Menu className="h-5 w-5 shrink-0" />
        <span>Menu</span>
      </button>
    </nav>
  );
};
