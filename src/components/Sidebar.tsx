import {
  BookOpen,
  Bookmark,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  CloudCog,
  CreditCard,
  LayoutDashboard,
  StickyNote,
  Target,
  Timer,
  X,
} from 'lucide-react';
import type { User } from '../services/firebase';
import type { NavSection, SyncState } from '../types/workspace';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  counts: {
    objectives: number;
    pendingTasks: number;
    todayEvents: number;
    unreadClips: number;
    articles: number;
    notes: number;
    reviews: number;
    upcomingRenewals: number;
  };
  user: User | null;
  syncState: SyncState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: '今日概览', icon: LayoutDashboard },
  { id: 'okr', label: '目标 OKR', icon: Target },
  { id: 'tasks', label: '任务管理', icon: CheckSquare },
  { id: 'schedule', label: '日程提醒', icon: CalendarClock },
  { id: 'inbox', label: '剪藏箱', icon: Bookmark },
  { id: 'knowledge', label: '知识库', icon: BookOpen },
  { id: 'notes', label: '记事本', icon: StickyNote },
  { id: 'focus', label: '专注模式', icon: Timer },
  { id: 'reviews', label: '极速复盘', icon: ClipboardCheck },
  { id: 'finance', label: '订阅与精力', icon: CreditCard },
  { id: 'sync', label: '同步备份', icon: CloudCog },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  counts,
  user,
  syncState,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const getCount = (id: NavSection): number | null => {
    if (id === 'okr') return counts.objectives;
    if (id === 'tasks') return counts.pendingTasks;
    if (id === 'schedule') return counts.todayEvents;
    if (id === 'inbox') return counts.unreadClips;
    if (id === 'knowledge') return counts.articles;
    if (id === 'notes') return counts.notes;
    if (id === 'reviews') return counts.reviews;
    if (id === 'finance') return counts.upcomingRenewals;
    return null;
  };

  const syncLabel =
    syncState === 'synced'
      ? '云端已同步'
      : syncState === 'syncing'
        ? '正在同步'
        : syncState === 'error'
          ? '同步异常'
          : '本地离线模式';

  const navContent = (
    <div className="flex flex-col h-full bg-[#F1F3F5] dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 w-[248px]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSection('overview');
            onCloseMobile();
          }}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
        >
          方寸工作台
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="关闭侧边导航"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="主导航" className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const badgeCount = getCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                active
                  ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {badgeCount !== null && badgeCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    item.id === 'finance'
                      ? 'text-[#D97706] dark:text-amber-400 font-medium'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSection('sync');
            onCloseMobile();
          }}
          className="w-full text-left px-3 py-2.5 rounded-lg bg-white/80 dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
            {user ? user.displayName || user.email || '已登录云端' : '本地工作空间'}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {syncLabel}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
