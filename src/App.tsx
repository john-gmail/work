import { useCallback, useEffect, useState } from 'react';
import { Menu, Moon, Pause, Play, Search, Sun } from 'lucide-react';
import { ClipsInboxView } from './components/ClipsInboxView';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusView } from './components/FocusView';
import { KnowledgeView } from './components/KnowledgeView';
import { NotesView } from './components/NotesView';
import { OKRView } from './components/OKRView';
import { OverviewView } from './components/OverviewView';
import { ReviewsView } from './components/ReviewsView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { SubscriptionsEnergyView } from './components/SubscriptionsEnergyView';
import { SyncBackupView } from './components/SyncBackupView';
import { TasksView } from './components/TasksView';
import { useFocusTimer } from './hooks/useFocusTimer';
import { useWorkspace } from './hooks/useWorkspace';
import type { NavSection, WorkspaceSpace } from './types/workspace';
import { formatDateISO, formatTimerClock, summarizeSubscriptions } from './utils/workspaceLogic';

type PlanTab = 'tasks' | 'schedule' | 'okr';
type LibraryTab = 'notes' | 'inbox' | 'knowledge';
type InsightsTab = 'reviews' | 'energy' | 'finance';

const SPACE_META: Record<WorkspaceSpace, { label: string; dotClass: string }> = {
  today: { label: '今日', dotClass: 'bg-[#2563EB]' },
  plan: { label: '计划', dotClass: 'bg-[#2563EB]' },
  focus: { label: '专注', dotClass: 'bg-[#2563EB]' },
  library: { label: '知识', dotClass: 'bg-[#0D9488]' },
  insights: { label: '洞察', dotClass: 'bg-[#7C3AED]' },
  sync: { label: '系统', dotClass: 'bg-slate-400' },
};

const SECTION_LABEL: Record<NavSection, string> = {
  overview: '今日驾驶舱',
  tasks: '任务管理',
  schedule: '日程提醒',
  okr: '目标 OKR',
  focus: '番茄钟与环境音',
  notes: '随手记',
  inbox: '剪藏箱',
  knowledge: '知识库',
  reviews: '极速复盘',
  energy: '精力周报',
  finance: '订阅账单',
  sync: '同步与备份',
};

function WorkspaceShell() {
  const ws = useWorkspace();
  const [activeSpace, setActiveSpace] = useState<WorkspaceSpace>('today');
  const [planTab, setPlanTab] = useState<PlanTab>('tasks');
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('notes');
  const [insightsTab, setInsightsTab] = useState<InsightsTab>('reviews');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [knowledgeTargetId, setKnowledgeTargetId] = useState<string | null>(null);

  const focusTimer = useFocusTimer({
    tasks: ws.data.tasks,
    onLogSession: ws.logFocusSession,
  });

  // Global Cmd/Ctrl + K shortcut for command palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateToSection = useCallback((nextSection: NavSection) => {
    if (nextSection === 'overview') {
      setActiveSpace('today');
      return;
    }
    if (nextSection === 'tasks' || nextSection === 'schedule' || nextSection === 'okr') {
      setPlanTab(nextSection);
      setActiveSpace('plan');
      return;
    }
    if (nextSection === 'focus') {
      setActiveSpace('focus');
      return;
    }
    if (nextSection === 'notes' || nextSection === 'inbox' || nextSection === 'knowledge') {
      setLibraryTab(nextSection);
      setActiveSpace('library');
      return;
    }
    if (nextSection === 'reviews' || nextSection === 'energy' || nextSection === 'finance') {
      setInsightsTab(nextSection);
      setActiveSpace('insights');
      return;
    }
    setActiveSpace('sync');
  }, []);

  const currentSection: NavSection =
    activeSpace === 'today'
      ? 'overview'
      : activeSpace === 'plan'
        ? planTab
        : activeSpace === 'focus'
          ? 'focus'
          : activeSpace === 'library'
            ? libraryTab
            : activeSpace === 'insights'
              ? insightsTab
              : 'sync';

  const todayIso = formatDateISO(new Date());
  const pendingTasks = ws.data.tasks.filter((t) => t.status !== 'done').length;
  const todayEvents = ws.data.events.filter((e) => e.date === todayIso && !e.completed).length;
  const unreadClips = (ws.data.clips ?? []).filter((c) => c.status === 'unread').length;
  const upcomingRenewals = summarizeSubscriptions(ws.data.subscriptions ?? [], todayIso).upcomingRenewals.length;

  const handleStartFocusWithTask = (taskId: string) => {
    focusTimer.selectTaskAndPrepare(taskId);
    setActiveSpace('focus');
  };

  const handleOpenKnowledgeArticle = (articleId: string) => {
    setKnowledgeTargetId(articleId);
    setLibraryTab('knowledge');
    setActiveSpace('library');
  };

  const handlePaletteNavigate = (nextSection: NavSection, itemId?: string) => {
    if (nextSection === 'knowledge' && itemId) {
      setKnowledgeTargetId(itemId);
    }
    navigateToSection(nextSection);
  };

  const renderSpaceSubNav = () => {
    if (activeSpace === 'plan') {
      const tabs: Array<{ id: PlanTab; label: string; count?: number }> = [
        { id: 'tasks', label: '任务管理', count: pendingTasks },
        { id: 'schedule', label: '日程提醒', count: todayEvents },
        { id: 'okr', label: '目标 OKR' },
      ];
      return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">计划空间</span>
          </div>
          <div
            role="tablist"
            aria-label="计划空间子模块"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
          >
            {tabs.map((tab) => {
              const active = planTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlanTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#2563EB]/10 dark:bg-[#3B82F6]/20 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span className="font-mono tabular-nums text-[11px] opacity-80">{tab.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeSpace === 'library') {
      const tabs: Array<{ id: LibraryTab; label: string; count?: number }> = [
        { id: 'notes', label: '随手记' },
        { id: 'inbox', label: '剪藏箱', count: unreadClips },
        { id: 'knowledge', label: '知识库' },
      ];
      return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">知识空间</span>
          </div>
          <div
            role="tablist"
            aria-label="知识空间子模块"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
          >
            {tabs.map((tab) => {
              const active = libraryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLibraryTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0D9488]/12 dark:bg-[#14B8A6]/20 text-[#0D9488] dark:text-[#2DD4BF]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span className="font-mono tabular-nums text-[11px] opacity-80">{tab.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeSpace === 'insights') {
      const tabs: Array<{ id: InsightsTab; label: string; count?: number; warn?: boolean }> = [
        { id: 'reviews', label: '极速复盘' },
        { id: 'energy', label: '精力周报' },
        { id: 'finance', label: '订阅账单', count: upcomingRenewals, warn: true },
      ];
      return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#7C3AED]" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">洞察空间</span>
          </div>
          <div
            role="tablist"
            aria-label="洞察空间子模块"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
          >
            {tabs.map((tab) => {
              const active = insightsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInsightsTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#7C3AED]/12 dark:bg-[#8B5CF6]/20 text-[#7C3AED] dark:text-[#C4B5FD]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        tab.warn
                          ? 'px-1.5 rounded-full bg-amber-500/15 text-[#D97706] dark:text-amber-400 font-semibold'
                          : 'opacity-80'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]">
      <Sidebar
        activeSpace={activeSpace}
        onSelectSpace={setActiveSpace}
        counts={{
          pendingTasks,
          unreadClips,
          upcomingRenewals,
        }}
        focusRunning={focusTimer.running}
        user={ws.user}
        syncState={ws.syncState}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="h-14 sticky top-0 z-30 bg-[#F8F9FA]/90 dark:bg-[#0B1120]/90 backdrop-blur-sm border-b border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开导航菜单"
              className="lg:hidden p-2 -ml-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span
                className={`w-2 h-2 rounded-full hidden sm:inline-block shrink-0 ${SPACE_META[activeSpace].dotClass}`}
                aria-hidden="true"
              />
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                {SPACE_META[activeSpace].label}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {SECTION_LABEL[currentSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Persistent Mini Focus Capsule */}
            {focusTimer.isActive && (
              <div className="inline-flex items-center rounded-full border border-[#2563EB]/25 dark:border-[#3B82F6]/35 bg-[#2563EB]/10 dark:bg-[#3B82F6]/15 text-[#2563EB] dark:text-[#60A5FA] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setActiveSpace('focus')}
                  aria-label="查看当前专注计时"
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 text-xs font-mono tabular-nums font-medium hover:bg-[#2563EB]/10 transition-colors"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA] ${
                      focusTimer.running ? 'animate-pulse' : 'opacity-50'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{formatTimerClock(focusTimer.remainingSeconds)}</span>
                </button>
                <button
                  type="button"
                  onClick={focusTimer.toggleRunning}
                  aria-label={focusTimer.running ? '暂停专注计时' : '继续专注计时'}
                  className="pr-2 pl-1 py-1 hover:bg-[#2563EB]/15 transition-colors border-l border-[#2563EB]/15"
                >
                  {focusTimer.running ? (
                    <Pause className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Play className="w-3 h-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="全局搜索与快速新建"
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span className="hidden sm:inline">检索与速记</span>
              <kbd className="hidden md:inline font-mono text-[11px] text-slate-400">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={ws.toggleTheme}
              aria-label={ws.theme === 'dark' ? '切换至浅色外观' : '切换至深色外观'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              {ws.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {renderSpaceSubNav()}

          {currentSection === 'overview' && (
            <OverviewView
              data={ws.data}
              onNavigate={navigateToSection}
              onQuickAddTask={(title) => ws.addTask({ title })}
              onToggleTaskDone={(task) =>
                ws.updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })
              }
              onQuickAddNote={(content) => ws.addNote({ content })}
              onToggleHabitToday={(habitId) => ws.toggleHabitToday(habitId)}
              onAddHabit={(name) => ws.addHabit({ name })}
              onStartFocusWithTask={handleStartFocusWithTask}
            />
          )}

          {currentSection === 'okr' && (
            <OKRView
              objectives={ws.data.objectives}
              tasks={ws.data.tasks}
              onAddObjective={ws.addObjective}
              onUpdateObjective={ws.updateObjective}
              onDeleteObjective={ws.deleteObjective}
              onAddLinkedTask={(input) => ws.addTask(input)}
              onToggleTaskDone={(task) =>
                ws.updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })
              }
              onStartFocusWithTask={handleStartFocusWithTask}
            />
          )}

          {currentSection === 'tasks' && (
            <TasksView
              tasks={ws.data.tasks}
              objectives={ws.data.objectives}
              onAddTask={ws.addTask}
              onUpdateTask={ws.updateTask}
              onDeleteTask={ws.deleteTask}
              onStartFocusWithTask={handleStartFocusWithTask}
            />
          )}

          {currentSection === 'schedule' && (
            <ScheduleView
              events={ws.data.events}
              onAddEvent={ws.addEvent}
              onUpdateEvent={ws.updateEvent}
              onDeleteEvent={ws.deleteEvent}
            />
          )}

          {currentSection === 'inbox' && (
            <ClipsInboxView
              clips={ws.data.clips}
              onAddClip={ws.addClip}
              onUpdateClip={ws.updateClip}
              onDeleteClip={ws.deleteClip}
              onArchiveClipToKnowledge={(input) => ws.addArticle(input)}
              onOpenKnowledgeArticle={handleOpenKnowledgeArticle}
            />
          )}

          {currentSection === 'knowledge' && (
            <KnowledgeView
              articles={ws.data.articles}
              initialArticleId={knowledgeTargetId}
              onAddArticle={ws.addArticle}
              onUpdateArticle={ws.updateArticle}
              onDeleteArticle={ws.deleteArticle}
            />
          )}

          {currentSection === 'notes' && (
            <NotesView
              notes={ws.data.notes}
              onAddNote={ws.addNote}
              onUpdateNote={ws.updateNote}
              onDeleteNote={ws.deleteNote}
            />
          )}

          {currentSection === 'focus' && (
            <FocusView
              tasks={ws.data.tasks}
              sessions={ws.data.focusSessions}
              timer={focusTimer}
            />
          )}

          {currentSection === 'reviews' && (
            <ReviewsView
              data={ws.data}
              onSaveReview={ws.saveReview}
              onDeleteReview={ws.deleteReview}
              onConvertNextFocusToTask={(title) =>
                ws.addTask({
                  title,
                  priority: 'high',
                  category: '复盘行动',
                  dueDate: todayIso,
                })
              }
              onArchiveToKnowledge={(input) => ws.addArticle(input)}
            />
          )}

          {(currentSection === 'energy' || currentSection === 'finance') && (
            <SubscriptionsEnergyView
              data={ws.data}
              viewMode={currentSection === 'energy' ? 'energy' : 'subscriptions'}
              onAddSubscription={ws.addSubscription}
              onUpdateSubscription={ws.updateSubscription}
              onDeleteSubscription={ws.deleteSubscription}
              onAddRenewalEvent={(sub) =>
                ws.addEvent({
                  title: `订阅续费提醒：${sub.name}`,
                  date: sub.nextRenewalDate,
                  startTime: '10:00',
                  endTime: '10:30',
                  location: sub.autoRenew ? '自动扣费核对' : '手动续费确认',
                  reminderMinutes: 60,
                  notes: `${sub.currency === 'USD' ? '$' : '¥'}${sub.price} / ${sub.billingCycle === 'yearly' ? '年' : '月'}${sub.notes ? ` · ${sub.notes}` : ''}`,
                })
              }
              onNavigateFocus={() => setActiveSpace('focus')}
              onNavigateReviews={() => {
                setInsightsTab('reviews');
                setActiveSpace('insights');
              }}
            />
          )}

          {currentSection === 'sync' && (
            <SyncBackupView
              data={ws.data}
              user={ws.user}
              syncState={ws.syncState}
              lastSyncedAt={ws.lastSyncedAt}
              syncError={ws.syncError}
              localSnapshots={ws.localSnapshots}
              cloudSnapshots={ws.cloudSnapshots}
              onSignIn={ws.handleSignIn}
              onSignOut={ws.handleSignOut}
              onPushLocalToCloud={ws.syncLocalToCloud}
              onCreateSnapshot={ws.createSnapshot}
              onRestoreSnapshot={ws.restoreSnapshot}
              onDeleteSnapshot={ws.deleteSnapshot}
              onImportJson={ws.importBackupJson}
              onResetDemo={ws.resetToDemoData}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        data={ws.data}
        onNavigate={handlePaletteNavigate}
        onQuickCreateTask={(title) => {
          ws.addTask({ title });
          navigateToSection('tasks');
        }}
        onQuickCreateNote={(content) => {
          ws.addNote({ content });
          navigateToSection('notes');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceShell />
    </ErrorBoundary>
  );
}
