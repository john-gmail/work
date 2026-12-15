import { useEffect, useState } from 'react';
import { Menu, Moon, Search, Sun } from 'lucide-react';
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
import { useWorkspace } from './hooks/useWorkspace';
import type { NavSection } from './types/workspace';
import { formatDateISO, summarizeSubscriptions } from './utils/workspaceLogic';

const SECTION_BREADCRUMB: Record<NavSection, string> = {
  overview: '今日概览',
  okr: '目标 OKR',
  tasks: '任务管理',
  schedule: '日程提醒',
  inbox: '剪藏箱',
  knowledge: '知识库',
  notes: '记事本',
  focus: '专注模式',
  reviews: '极速复盘',
  finance: '订阅与精力',
  sync: '同步备份',
};

function WorkspaceShell() {
  const ws = useWorkspace();
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusTargetTaskId, setFocusTargetTaskId] = useState<string | null>(null);
  const [knowledgeTargetId, setKnowledgeTargetId] = useState<string | null>(null);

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

  const todayIso = formatDateISO(new Date());
  const pendingTasks = ws.data.tasks.filter((t) => t.status !== 'done').length;
  const todayEvents = ws.data.events.filter((e) => e.date === todayIso && !e.completed).length;
  const unreadClips = (ws.data.clips ?? []).filter((c) => c.status === 'unread').length;
  const upcomingRenewals = summarizeSubscriptions(ws.data.subscriptions ?? [], todayIso).upcomingRenewals.length;

  const handleStartFocusWithTask = (taskId: string) => {
    setFocusTargetTaskId(taskId);
    setSection('focus');
  };

  const handleOpenKnowledgeArticle = (articleId: string) => {
    setKnowledgeTargetId(articleId);
    setSection('knowledge');
  };

  const handlePaletteNavigate = (nextSection: NavSection, itemId?: string) => {
    if (nextSection === 'knowledge' && itemId) {
      setKnowledgeTargetId(itemId);
    }
    setSection(nextSection);
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9]">
      <Sidebar
        activeSection={section}
        onSelectSection={setSection}
        counts={{
          objectives: ws.data.objectives.length,
          pendingTasks,
          todayEvents,
          unreadClips,
          articles: ws.data.articles.length,
          notes: ws.data.notes.length,
          reviews: ws.data.reviews.length,
          upcomingRenewals,
        }}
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
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                个人空间
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {SECTION_BREADCRUMB[section]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
          {section === 'overview' && (
            <OverviewView
              data={ws.data}
              onNavigate={setSection}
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

          {section === 'okr' && (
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

          {section === 'tasks' && (
            <TasksView
              tasks={ws.data.tasks}
              objectives={ws.data.objectives}
              onAddTask={ws.addTask}
              onUpdateTask={ws.updateTask}
              onDeleteTask={ws.deleteTask}
              onStartFocusWithTask={handleStartFocusWithTask}
            />
          )}

          {section === 'schedule' && (
            <ScheduleView
              events={ws.data.events}
              onAddEvent={ws.addEvent}
              onUpdateEvent={ws.updateEvent}
              onDeleteEvent={ws.deleteEvent}
            />
          )}

          {section === 'inbox' && (
            <ClipsInboxView
              clips={ws.data.clips}
              onAddClip={ws.addClip}
              onUpdateClip={ws.updateClip}
              onDeleteClip={ws.deleteClip}
              onArchiveClipToKnowledge={(input) => ws.addArticle(input)}
              onOpenKnowledgeArticle={handleOpenKnowledgeArticle}
            />
          )}

          {section === 'knowledge' && (
            <KnowledgeView
              articles={ws.data.articles}
              initialArticleId={knowledgeTargetId}
              onAddArticle={ws.addArticle}
              onUpdateArticle={ws.updateArticle}
              onDeleteArticle={ws.deleteArticle}
            />
          )}

          {section === 'notes' && (
            <NotesView
              notes={ws.data.notes}
              onAddNote={ws.addNote}
              onUpdateNote={ws.updateNote}
              onDeleteNote={ws.deleteNote}
            />
          )}

          {section === 'focus' && (
            <FocusView
              tasks={ws.data.tasks}
              sessions={ws.data.focusSessions}
              initialTaskId={focusTargetTaskId}
              onLogSession={ws.logFocusSession}
            />
          )}

          {section === 'reviews' && (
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

          {section === 'finance' && (
            <SubscriptionsEnergyView
              data={ws.data}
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
              onNavigateFocus={() => setSection('focus')}
              onNavigateReviews={() => setSection('reviews')}
            />
          )}

          {section === 'sync' && (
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
          setSection('tasks');
        }}
        onQuickCreateNote={(content) => {
          ws.addNote({ content });
          setSection('notes');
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
