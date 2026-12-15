import { useState } from 'react';
import { ArrowRight, Check, Plus, Timer } from 'lucide-react';
import type { NavSection, TaskItem, WorkspaceData } from '../types/workspace';
import {
  calculateHabitStreak,
  calculateObjectiveProgress,
  filterAndSortTasks,
  formatDateISO,
  getUpcomingEvents,
  getWeekWindowForDate,
  getWeeklyHabitProgress,
  summarizeFocusStats,
  summarizeSubscriptions,
} from '../utils/workspaceLogic';

interface OverviewViewProps {
  data: WorkspaceData;
  onNavigate: (section: NavSection) => void;
  onQuickAddTask: (title: string) => { ok: boolean; error?: string };
  onToggleTaskDone: (task: TaskItem) => void;
  onQuickAddNote: (content: string) => { ok: boolean; error?: string };
  onToggleHabitToday: (habitId: string) => void;
  onAddHabit: (name: string) => { ok: boolean; error?: string };
  onStartFocusWithTask: (taskId: string) => void;
}

const PRIORITY_TEXT: Record<TaskItem['priority'], string> = {
  high: '高优先级',
  medium: '中优先级',
  low: '低优先级',
};

export function OverviewView({
  data,
  onNavigate,
  onQuickAddTask,
  onToggleTaskDone,
  onQuickAddNote,
  onToggleHabitToday,
  onAddHabit,
  onStartFocusWithTask,
}: OverviewViewProps) {
  const todayIso = formatDateISO(new Date());
  const [quickTask, setQuickTask] = useState('');
  const [quickTaskErr, setQuickTaskErr] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [quickNoteSaved, setQuickNoteSaved] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [showHabitForm, setShowHabitForm] = useState(false);

  const pendingTasks = filterAndSortTasks(data.tasks, { status: 'all', priority: 'all', search: '' }).filter(
    (t) => t.status !== 'done',
  );
  const completedCount = data.tasks.filter((t) => t.status === 'done').length;
  const upcomingEvents = getUpcomingEvents(data.events, todayIso, 5);
  const todayEventsCount = data.events.filter((e) => e.date === todayIso && !e.completed).length;
  const focusStats = summarizeFocusStats(data.focusSessions, todayIso);
  const currentWeek = getWeekWindowForDate(todayIso);
  const hasTodayReview = (data.reviews ?? []).some((r) => r.periodType === 'daily' && r.periodKey === todayIso);
  const hasWeekReview = (data.reviews ?? []).some(
    (r) => r.periodType === 'weekly' && r.periodKey === currentWeek.weekKey,
  );
  const okrAvgProgress =
    (data.objectives?.length ?? 0) > 0
      ? Math.round(
          data.objectives.reduce((acc, o) => acc + calculateObjectiveProgress(o), 0) / data.objectives.length,
        )
      : 0;
  const unreadClipsCount = (data.clips ?? []).filter((c) => c.status === 'unread').length;
  const subSummary = summarizeSubscriptions(data.subscriptions ?? [], todayIso);

  const dateDisplay = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onQuickAddTask(quickTask);
    if (!res.ok) {
      setQuickTaskErr(res.error ?? '请输入任务标题');
      return;
    }
    setQuickTask('');
    setQuickTaskErr('');
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onQuickAddNote(quickNote);
    if (!res.ok) return;
    setQuickNote('');
    setQuickNoteSaved(true);
    setTimeout(() => setQuickNoteSaved(false), 1800);
  };

  const handleHabitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddHabit(newHabitName);
    if (!res.ok) return;
    setNewHabitName('');
    setShowHabitForm(false);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Day Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{dateDisplay}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            今日工作台概览
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('focus')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Timer className="w-4 h-4" aria-hidden="true" />
          进入专注模式
        </button>
      </section>

      {/* 4-Column Flat KPI Strip */}
      <section
        aria-label="今日关键指标"
        className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">待办任务</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {pendingTasks.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              已完成 {completedCount}
            </span>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">今日日程</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {todayEventsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              后续共 {upcomingEvents.length} 项
            </span>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">今日专注时长</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {focusStats.todayMinutes}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              分钟 · {focusStats.todayCount} 次
            </span>
          </div>
        </div>
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">知识库与记事</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {data.articles.length + data.notes.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {data.articles.length} 文档 · {data.notes.length} 记事
            </span>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left 7 Columns: Priority Tasks + Daily Habits */}
        <div className="xl:col-span-7 space-y-8">
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                优先推进任务
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                管理全部任务
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleTaskSubmit} className="mb-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={quickTask}
                  onChange={(e) => {
                    setQuickTask(e.target.value);
                    if (quickTaskErr) setQuickTaskErr('');
                  }}
                  placeholder="快速添加一条新任务，按回车保存..."
                  aria-label="快速添加任务"
                  className="flex-1 px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
                >
                  添加
                </button>
              </div>
              {quickTaskErr && (
                <p role="alert" className="mt-1.5 text-xs text-[#DC2626]">
                  {quickTaskErr}
                </p>
              )}
            </form>

            {pendingTasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                当前待办任务已全部清空，保持专注节奏。
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {pendingTasks.slice(0, 6).map((task) => (
                  <li key={task.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleTaskDone(task)}
                        aria-label={`标记「${task.title}」为已完成`}
                        className="mt-0.5 w-4 h-4 rounded border border-slate-300 dark:border-slate-600 hover:border-[#2563EB] flex items-center justify-center shrink-0 transition-colors"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={
                              task.priority === 'high'
                                ? 'text-[#DC2626] dark:text-red-400 font-medium'
                                : task.priority === 'medium'
                                  ? 'text-[#D97706] dark:text-amber-400'
                                  : ''
                            }
                          >
                            {PRIORITY_TEXT[task.priority]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{task.category}</span>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">截止 {task.dueDate}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartFocusWithTask(task.id)}
                      aria-label={`针对「${task.title}」开启专注`}
                      className="text-xs font-medium text-slate-500 hover:text-[#2563EB] dark:text-slate-400 dark:hover:text-[#60A5FA] whitespace-nowrap shrink-0 py-1 px-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      专注
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Daily Habits Tracker (Recommended Personal OS Extension) */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  每日习惯打卡
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  追踪长期复利动作与连续坚持天数
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHabitForm((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#2563EB] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                新增习惯
              </button>
            </div>

            {showHabitForm && (
              <form onSubmit={handleHabitSubmit} className="mb-4 flex gap-2">
                <input
                  type="text"
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  placeholder="例如：每日英语听力 20 分钟"
                  aria-label="新习惯名称"
                  className="flex-1 px-3 py-1.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  保存
                </button>
              </form>
            )}

            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {data.habits.map((habit) => {
                const doneToday = habit.completedDates.includes(todayIso);
                const streak = calculateHabitStreak(habit.completedDates, todayIso);
                const weeklyCount = getWeeklyHabitProgress(habit, todayIso);
                return (
                  <li key={habit.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleHabitToday(habit.id)}
                        aria-label={`${doneToday ? '取消' : '完成'}今日习惯「${habit.name}」`}
                        aria-pressed={doneToday}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          doneToday
                            ? 'bg-[#16A34A] border-[#16A34A] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-[#2563EB]'
                        }`}
                      >
                        {doneToday && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                      <span
                        className={`text-sm font-medium truncate ${
                          doneToday
                            ? 'text-slate-400 dark:text-slate-500 line-through'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {habit.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                      连续 {streak} 天 · 本周 {weeklyCount}/{habit.targetPerWeek}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Right 5 Columns: Upcoming Schedule + Quick Scratchpad */}
        <div className="xl:col-span-5 space-y-8">
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                近期日程提醒
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                查看日历
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                近期暂无待办日程安排。
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {upcomingEvents.map((evt) => (
                  <li key={evt.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {evt.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {evt.location || '未填写地点'} · 提前 {evt.reminderMinutes} 分钟提醒
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {evt.date === todayIso ? '今日' : evt.date.slice(5)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {evt.startTime}–{evt.endTime}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                随手速记
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                打开记事本
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleNoteSubmit} className="space-y-3">
              <textarea
                rows={4}
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="记录一闪而过的灵感、会议片段或临时备忘..."
                aria-label="随手速记内容"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] resize-none"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#16A34A] dark:text-emerald-400">
                  {quickNoteSaved ? '已存入记事本' : ''}
                </span>
                <button
                  type="submit"
                  disabled={!quickNote.trim()}
                  className="px-4 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  存入记事本
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  极速复盘进度
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  今日复盘：{hasTodayReview ? '已完成' : '待记录'} · 本周复盘：{hasWeekReview ? '已完成' : '待记录'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reviews')}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0"
              >
                去复盘
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>

          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              主线目标与输入盘点
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-600 dark:text-slate-300">
                  季度 / 年度 OKR 平均进度
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('okr')}
                  className="font-mono tabular-nums font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                >
                  {okrAvgProgress}% · {data.objectives?.length ?? 0} 目标
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-600 dark:text-slate-300">
                  剪藏箱待消化内容
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('inbox')}
                  className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 hover:text-[#2563EB] whitespace-nowrap"
                >
                  {unreadClipsCount} 条待阅读
                </button>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-600 dark:text-slate-300">
                  订阅续费与精力周报
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('finance')}
                  className={`font-mono tabular-nums font-medium hover:underline whitespace-nowrap ${
                    subSummary.upcomingRenewals.length > 0
                      ? 'text-[#D97706] dark:text-amber-400'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  ¥{subSummary.monthlyCnyTotal.toFixed(0)}/月 · {subSummary.upcomingRenewals.length} 近期续费
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
