import {
  BookOpen,
  CheckSquare,
  CloudCog,
  LayoutDashboard,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type { User } from '../services/firebase';
import type { SyncState, WorkspaceSpace } from '../types/workspace';

interface SidebarProps {
  activeSpace: WorkspaceSpace;
  onSelectSpace: (space: WorkspaceSpace) => void;
  counts: {
    pendingTasks: number;
    unreadClips: number;
    upcomingRenewals: number;
  };
  focusRunning: boolean;
  user: User | null;
  syncState: SyncState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SPACE_ITEMS: Array<{
  id: Exclude<WorkspaceSpace, 'sync'>;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
  activeIconClass: string;
}> = [
  {
    id: 'today',
    label: '今日',
    subtitle: '概览与习惯',
    icon: LayoutDashboard,
    activeIconClass: 'text-[#2563EB] dark:text-[#60A5FA]',
  },
  {
    id: 'plan',
    label: '计划',
    subtitle: '任务 · 日程 · OKR',
    icon: CheckSquare,
    activeIconClass: 'text-[#2563EB] dark:text-[#60A5FA]',
  },
  {
    id: 'focus',
    label: '专注',
    subtitle: '番茄钟与环境音',
    icon: Timer,
    activeIconClass: 'text-[#2563EB] dark:text-[#60A5FA]',
  },
  {
    id: 'library',
    label: '知识',
    subtitle: '速记 · 剪藏 · 知识库',
    icon: BookOpen,
    activeIconClass: 'text-[#0D9488] dark:text-[#2DD4BF]',
  },
  {
    id: 'insights',
    label: '洞察',
    subtitle: '复盘 · 精力 · 订阅',
    icon: Sparkles,
    activeIconClass: 'text-[#7C3AED] dark:text-[#A78BFA]',
  },
];

export function Sidebar({
  activeSpace,
  onSelectSpace,
  counts,
  focusRunning,
  user,
  syncState,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const getBadge = (id: Exclude<WorkspaceSpace, 'sync'>): { count: number; warn?: boolean } | null => {
    if (id === 'plan' && counts.pendingTasks > 0) return { count: counts.pendingTasks };
    if (id === 'library' && counts.unreadClips > 0) return { count: counts.unreadClips };
    if (id === 'insights' && counts.upcomingRenewals > 0) {
      return { count: counts.upcomingRenewals, warn: true };
    }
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

  const syncDotClass =
    syncState === 'synced'
      ? 'bg-emerald-500'
      : syncState === 'syncing'
        ? 'bg-[#2563EB] animate-pulse'
        : syncState === 'error'
          ? 'bg-red-500'
          : 'bg-slate-400';

  const navContent = (
    <div className="flex flex-col h-full bg-[#F1F3F5] dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 w-[232px]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSpace('today');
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

      <nav aria-label="主导航" className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {SPACE_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSpace === item.id;
          const badge = getBadge(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSpace(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                active
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.06)] border border-slate-200/70 dark:border-slate-700/80'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? item.activeIconClass : 'text-slate-400 dark:text-slate-500'}`}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight truncate">{item.label}</span>
                  <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                    {item.subtitle}
                  </span>
                </span>
              </span>

              {item.id === 'focus' && focusRunning ? (
                <span
                  aria-label="专注计时运行中"
                  className="w-2 h-2 rounded-full bg-[#2563EB] animate-pulse shrink-0"
                />
              ) : badge ? (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    badge.warn
                      ? 'px-1.5 py-0.5 rounded-full bg-amber-500/15 text-[#D97706] dark:text-amber-400 font-semibold'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {badge.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Bottom Unified Sync & Backup Entry */}
      <div className="p-3.5 border-t border-slate-200/80 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSpace('sync');
            onCloseMobile();
          }}
          aria-current={activeSpace === 'sync' ? 'page' : undefined}
          className={`w-full text-left px-3 py-2.5 rounded-xl bg-white/85 dark:bg-[#111827] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
            activeSpace === 'sync'
              ? 'border-[#2563EB] dark:border-[#60A5FA] shadow-[0_1px_2px_rgba(37,99,235,0.12)]'
              : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              <CloudCog
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeSpace === 'sync' ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">
                {user ? user.displayName || user.email || '已登录云端' : '同步与备份'}
              </span>
            </span>
            <span className={`w-2 h-2 rounded-full shrink-0 ${syncDotClass}`} aria-hidden="true" />
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate pl-5.5">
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
