import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListPlus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ReviewEntry, ReviewPeriodType, WorkspaceData } from '../types/workspace';
import {
  addDaysISO,
  aggregateReviewMetrics,
  buildQuickReviewSummaryDraft,
  buildReviewMarkdownArchive,
  formatDateISO,
  getWeekWindowForDate,
} from '../utils/workspaceLogic';

interface ReviewsViewProps {
  data: WorkspaceData;
  onSaveReview: (input: {
    periodType: ReviewPeriodType;
    periodKey: string;
    periodLabel: string;
    rating: number;
    wins: string;
    blockers?: string;
    nextFocus?: string;
  }) => { ok: true; item: ReviewEntry } | { ok: false; error: string };
  onDeleteReview: (id: string) => void;
  onConvertNextFocusToTask: (title: string) => { ok: boolean; error?: string };
  onArchiveToKnowledge: (input: { title: string; folder: string; content: string; tags: string[] }) => {
    ok: boolean;
    error?: string;
  };
}

const RATING_LABELS: Record<number, string> = {
  1: '低迷',
  2: '偏累',
  3: '平稳',
  4: '高效',
  5: '巅峰',
};

export function ReviewsView({
  data,
  onSaveReview,
  onDeleteReview,
  onConvertNextFocusToTask,
  onArchiveToKnowledge,
}: ReviewsViewProps) {
  const todayIso = formatDateISO(new Date());
  const [periodType, setPeriodType] = useState<ReviewPeriodType>('daily');
  const [anchorDate, setAnchorDate] = useState<string>(todayIso);
  const [historyFilter, setHistoryFilter] = useState<'all' | ReviewPeriodType>('all');

  const periodMeta = useMemo(() => {
    if (periodType === 'weekly') {
      const w = getWeekWindowForDate(anchorDate);
      return { key: w.weekKey, label: w.label, subtitle: `${w.weekKey} · 周一至周日` };
    }
    return {
      key: anchorDate,
      label: anchorDate,
      subtitle: anchorDate === todayIso ? '今日复盘' : '历史日复盘',
    };
  }, [periodType, anchorDate, todayIso]);

  const existingReview = useMemo(
    () =>
      data.reviews.find(
        (r) => r.periodType === periodType && r.periodKey === periodMeta.key,
      ) ?? null,
    [data.reviews, periodType, periodMeta.key],
  );

  const metrics = useMemo(
    () => aggregateReviewMetrics(data, periodType, anchorDate),
    [data, periodType, anchorDate],
  );

  const [rating, setRating] = useState<number>(4);
  const [wins, setWins] = useState<string>('');
  const [blockers, setBlockers] = useState<string>('');
  const [nextFocus, setNextFocus] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Sync editor form when switching period type or date
  useEffect(() => {
    if (existingReview) {
      setRating(existingReview.rating);
      setWins(existingReview.wins);
      setBlockers(existingReview.blockers);
      setNextFocus(existingReview.nextFocus);
    } else {
      setRating(4);
      setWins('');
      setBlockers('');
      setNextFocus('');
    }
    setFormError('');
  }, [existingReview?.id, periodType, periodMeta.key]);

  const notify = (text: string) => {
    setStatusNotice(text);
    setTimeout(() => setStatusNotice(''), 2800);
  };

  const shiftPeriod = (direction: -1 | 1) => {
    setAnchorDate((prev) => addDaysISO(prev, periodType === 'weekly' ? direction * 7 : direction));
  };

  const handleImportPeriodMetrics = () => {
    const draft = buildQuickReviewSummaryDraft(metrics, periodType);
    setWins((prev) => (prev.trim() ? `${prev.trim()}\n\n${draft}` : draft));
    if (formError) setFormError('');
    notify('已汇总本周期任务、专注与习惯数据');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSaveReview({
      periodType,
      periodKey: periodMeta.key,
      periodLabel: periodMeta.label,
      rating,
      wins,
      blockers,
      nextFocus,
    });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setFormError('');
    notify(periodType === 'weekly' ? '已保存本周极速复盘' : '已保存当日极速复盘');
  };

  const handleConvertToTask = () => {
    const clean = nextFocus.trim().split('\n')[0]?.replace(/^[-•*\d.\s]+/, '').trim();
    if (!clean) {
      setFormError('请先在「下一步优先行动」中填写行动内容');
      return;
    }
    const res = onConvertNextFocusToTask(clean);
    if (res.ok) {
      notify(`已将「${clean.slice(0, 24)}」转为高优先级待办任务`);
    }
  };

  const handleArchive = () => {
    const res = onSaveReview({
      periodType,
      periodKey: periodMeta.key,
      periodLabel: periodMeta.label,
      rating,
      wins,
      blockers,
      nextFocus,
    });
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    const md = buildReviewMarkdownArchive(res.item, metrics);
    const archived = onArchiveToKnowledge({
      title: md.title,
      folder: '复盘归档',
      content: md.content,
      tags: [periodType === 'weekly' ? '周复盘' : '日复盘', '复盘沉淀'],
    });
    if (archived.ok) {
      notify('已保存并归档至知识库「复盘归档」目录');
    }
  };

  const sortedHistory = useMemo(() => {
    return [...data.reviews]
      .filter((r) => (historyFilter === 'all' ? true : r.periodType === historyFilter))
      .sort((a, b) => b.periodKey.localeCompare(a.periodKey));
  }, [data.reviews, historyFilter]);

  const loadHistoryItem = (entry: ReviewEntry) => {
    setPeriodType(entry.periodType);
    if (entry.periodType === 'daily') {
      setAnchorDate(entry.periodKey);
    } else {
      // periodLabel starts with YYYY-MM-DD (Monday of that week)
      const startMatch = entry.periodLabel.slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(startMatch)) {
        setAnchorDate(startMatch);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Daily/Weekly Segmented Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            每日 / 每周极速复盘
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            自动汇总任务、专注与习惯实绩，用三分钟完成结构化反思并生成下一步行动
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#111827] border border-transparent dark:border-slate-800 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setPeriodType('daily')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              periodType === 'daily'
                ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            每日极速复盘
          </button>
          <button
            type="button"
            onClick={() => setPeriodType('weekly')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              periodType === 'weekly'
                ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            每周极速复盘
          </button>
        </div>
      </div>

      {/* Period Selector & Live Auto-Aggregated Metrics Strip */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <CalendarDays className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold font-mono tabular-nums whitespace-nowrap text-slate-900 dark:text-slate-100">
              {periodMeta.label}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              · {periodMeta.subtitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label={periodType === 'weekly' ? '上一周' : '前一天'}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(todayIso)}
              className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-[#2563EB]"
            >
              {periodType === 'weekly' ? '本周' : '今日'}
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label={periodType === 'weekly' ? '下一周' : '后一天'}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800">
          <div className="p-4 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">完成任务</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.completedTasks.length} 项
            </p>
          </div>
          <div className="p-4 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">深度专注时长</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.focusMinutes} 分钟
            </p>
          </div>
          <div className="p-4 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">习惯打卡次数</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.habitCheckins} 次
            </p>
          </div>
          <div className="p-4 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">已完结日程</p>
            <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.completedEvents} 项
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: 3-Minute Structured Review Form */}
        <section className="xl:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {periodType === 'weekly' ? '本周复盘记录' : '当日复盘记录'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {existingReview ? `上次更新于 ${existingReview.updatedAt.slice(0, 16).replace('T', ' ')}` : '尚未保存本周期复盘'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleImportPeriodMetrics}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#2563EB] hover:text-[#2563EB] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              一键导入本周期实绩
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            {/* Energy & Execution Rating 1..5 */}
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                状态与执行评分
              </span>
              <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="状态与执行评分">
                {[1, 2, 3, 4, 5].map((score) => {
                  const selected = rating === score;
                  return (
                    <button
                      key={score}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRating(score)}
                      className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors flex flex-col items-center gap-0.5 ${
                        selected
                          ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="font-mono tabular-nums font-semibold">{score} 分</span>
                      <span className="text-[11px]">{RATING_LABELS[score]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="review-wins" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                01. 核心进展与收获（{periodType === 'weekly' ? '本周最关键的突破是什么？' : '今天推进最扎实的事是什么？'}）
              </label>
              <textarea
                id="review-wins"
                rows={4}
                value={wins}
                onChange={(e) => {
                  setWins(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="记录已完成的关键交付、有效习惯或值得保持的做法..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            <div>
              <label htmlFor="review-blockers" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                02. 卡点与反思（哪里消耗了多余精力？如何改进？）
              </label>
              <textarea
                id="review-blockers"
                rows={3}
                value={blockers}
                onChange={(e) => {
                  setBlockers(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="记录打断专注的原因、低估难度的事项或流程摩擦..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="review-next" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  03. 下一步优先行动（{periodType === 'weekly' ? '下周必须攻克的一号目标' : '明天上午最先启动的一件事'}）
                </label>
                <button
                  type="button"
                  onClick={handleConvertToTask}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                >
                  <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  转为待办任务
                </button>
              </div>
              <textarea
                id="review-next"
                rows={2}
                value={nextFocus}
                onChange={(e) => {
                  setNextFocus(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="写下具体可执行的第一步动作，可直接一键转为待办任务..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {formError}
              </p>
            )}

            {statusNotice && (
              <p role="status" className="text-xs text-[#16A34A] dark:text-emerald-400">
                {statusNotice}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleArchive}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                归档至知识库
              </button>

              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                {existingReview ? '更新本周期复盘' : '保存复盘'}
              </button>
            </div>
          </form>
        </section>

        {/* Right 5 Cols: Historical Review Timeline */}
        <section className="xl:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              复盘历史档案
            </h2>
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-transparent dark:border-slate-800 rounded-lg">
              {(['all', 'daily', 'weekly'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHistoryFilter(f)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    historyFilter === f
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {f === 'all' ? '全部' : f === 'daily' ? '日复盘' : '周复盘'}
                </button>
              ))}
            </div>
          </div>

          {sortedHistory.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              当前筛选下暂无历史复盘记录。
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
              {sortedHistory.map((item) => {
                const isSelected =
                  item.periodType === periodType && item.periodKey === periodMeta.key;
                return (
                  <li key={item.id} className="py-3.5 first:pt-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadHistoryItem(item)}
                        className="text-left flex-1 min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-medium ${
                              isSelected
                                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {item.periodType === 'weekly' ? '每周复盘' : '每日复盘'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.periodLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.rating}/5 分</span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 line-clamp-2 group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                          {item.wins || item.nextFocus || item.blockers}
                        </p>
                        {item.nextFocus && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                            下一步：{item.nextFocus}
                          </p>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReview(item.id)}
                        aria-label={`删除复盘「${item.periodLabel}」`}
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
