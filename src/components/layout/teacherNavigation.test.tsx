import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AppData } from '../../types';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { TeacherBottomNav } from './TeacherBottomNav';

type Button = ReactElement<{ onClick: () => void; children: ReactNode; 'aria-label'?: string }>;
const buttons = (node: ReactNode): Button[] => Children.toArray(node).flatMap(child => {
  if (!isValidElement<{ children?: ReactNode }>(child)) return [];
  return child.type === 'button' ? [child as Button] : buttons(child.props.children);
});
const press = (tree: ReactNode, label: string, innerWidth = 1366) => {
  const target = buttons(tree).find(button => renderToStaticMarkup(button).includes(label));
  if (!target) throw new Error(`Không thấy nút ${label}`);
  vi.stubGlobal('window', { innerWidth });
  target.props.onClick();
  vi.unstubAllGlobals();
};
const sidebar = (overrides = {}) => {
  const props = {
    activeTab: 'dashboard', setActiveTab: vi.fn(), onCreatorTabClick: vi.fn(), isSidebarOpen: true,
    setIsSidebarOpen: vi.fn(), setIsSettingsOpen: vi.fn(), handleLogout: vi.fn(), ...overrides,
  };
  return { props, tree: Sidebar(props) };
};

describe('menu giáo viên', () => {
  it.each(['Lớp học', 'Soạn giáo án', 'Cài đặt'])('điện thoại: bấm %s xong menu tự đóng', label => {
    const { props, tree } = sidebar();
    press(tree, label, 375);
    expect(props.setIsSidebarOpen).toHaveBeenCalledWith(false);
  });

  it('máy tính bảng và máy tính: chọn mục không đổi menu', () => {
    const { props, tree } = sidebar();
    press(tree, 'Lớp học', 768);
    expect(props.setActiveTab).toHaveBeenCalledWith('classes');
    expect(props.setIsSidebarOpen).not.toHaveBeenCalled();
  });

  it('menu thu gọn vẫn có tên mục và không trùng biểu tượng', () => {
    const { tree } = sidebar({ isSidebarOpen: false, isAdmin: true });
    const markup = buttons(tree).slice(0, 16).map(button => renderToStaticMarkup(button));
    expect(markup[1]).toContain('aria-label="Lớp học"');
    const icons = markup.map(html => html.match(/<svg.*<\/svg>/)?.[0].replace(/ class="[^"]*"/, ''));
    expect(new Set(icons).size).toBe(16);
  });
});

describe('thanh mục ở đáy màn hình điện thoại', () => {
  it('mở đúng mục, đánh dấu mục đang xem và mở được menu đầy đủ', () => {
    const onSelect = vi.fn(); const onOpenMenu = vi.fn();
    const tree = TeacherBottomNav({ activeTab: 'grading', onSelect, onOpenMenu });
    press(tree, 'Lớp học'); press(tree, 'Menu');
    expect(onSelect).toHaveBeenCalledWith('classes');
    expect(onOpenMenu).toHaveBeenCalledOnce();
    const markup = renderToStaticMarkup(tree);
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
    expect(markup).toMatch(/aria-current="page"[^>]*>.*Chấm điểm/);
  });

  it('đang ở mục ngoài thanh đáy thì nút Menu được đánh dấu', () => {
    const markup = renderToStaticMarkup(<TeacherBottomNav activeTab="library" onSelect={vi.fn()} onOpenMenu={vi.fn()} />);
    expect(markup).toMatch(/aria-current="page"[^>]*>(?:(?!<\/button>).)*Menu/);
  });
});

it('đầu trang có nút tìm học sinh cho điện thoại và máy tính bảng', () => {
  const data = { classes: [], lessonPlans: [], gradingSessions: [] } as unknown as AppData;
  const markup = renderToStaticMarkup(<Header activeTab="dashboard" data={data} setIsSettingsOpen={vi.fn()} setActiveTab={vi.fn()} />);
  expect(markup).toContain('aria-label="Tìm học sinh, tính năng"');
});
