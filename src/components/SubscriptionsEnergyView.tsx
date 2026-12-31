import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BellPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BillingCycle,
  SubscriptionCurrency,
  SubscriptionItem,
  SubscriptionStatus,
  WorkspaceData,
} from '../types/workspace';
import {
  USD_TO_CNY_RATE,
  addDaysISO,
  advanceRenewalDate,
  daysUntilDate,
  formatDateISO,
  getMonthlyCnyEquivalent,
  summarizeSubscriptions,
  summarizeWeeklyEnergyReport,
} from '../utils/workspaceLogic';

interface SubscriptionsEnergyViewProps {
  data: WorkspaceData;
  viewMode?: 'all' | 'subscriptions' | 'energy';
  onAddSubscription: (input: {
    name: string;
    category?: string;
    price: number;
    currency?: SubscriptionCurrency;
    billingCycle?: BillingCycle;
    nextRenewalDate: string;
    reminderDays?: number;
    autoRenew?: boolean;
    status?: SubscriptionStatus;
    notes?: string;
  }) => { ok: boolean; error?: string };
  onUpdateSubscription: (
    id: string,
    patch: Partial<
      Pick<
        SubscriptionItem,
        | 'name'
        | 'category'
        | 'price'
        | 'currency'
        | 'billingCycle'
        | 'nextRenewalDate'
        | 'reminderDays'
        | 'autoRenew'
        | 'status'
        | 'notes'
      >
    >,
  ) => void;
  onDeleteSubscription: (id: string) => void;
  onAddRenewalEvent: (sub: SubscriptionItem) => { ok: boolean; error?: string };
  onNavigateFocus: () => void;
  onNavigateReviews: () => void;
}

const CATEGORIES = ['效率工具', '云存储', '内容阅读', '开发服务', 'AI 服务', '影音生活'];

export function SubscriptionsEnergyView({
  data,
  viewMode = 'all',
  onAddSubscription,
  onUpdateSubscription,
  onDeleteSubscription,
  onAddRenewalEvent,
  onNavigateFocus,
  onNavigateReviews,
}: SubscriptionsEnergyViewProps) {
  const showSubscriptions = viewMode !== 'energy';
  const showEnergy = viewMode !== 'subscriptions';
  const todayIso = formatDateISO(new Date());
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>('all');
  const [energyAnchorDate, setEnergyAnchorDate] = useState(todayIso);

  // Create / Edit Form State
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('效率工具');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<SubscriptionCurrency>('CNY');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [nextRenewalDate, setNextRenewalDate] = useState(addDaysISO(todayIso, 7));
  const [reminderDays, setReminderDays] = useState('7');
  const [autoRenew, setAutoRenew] = useState(true);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2800);
  };

  const subSummary = useMemo(
    () => summarizeSubscriptions(data.subscriptions, todayIso),
    [data.subscriptions, todayIso],
  );

  const energyReport = useMemo(
    () => summarizeWeeklyEnergyReport(data, energyAnchorDate),
    [data, energyAnchorDate],
  );

  const filteredSubs = useMemo(() => {
    return [...data.subscriptions]
      .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        return a.nextRenewalDate.localeCompare(b.nextRenewalDate);
      });
  }, [data.subscriptions, statusFilter]);

  const maxDailyMins = useMemo(
    () => Math.max(30, ...energyReport.dailyBars.map((d) => d.minutes)),
    [energyReport.dailyBars],
  );

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setCategory('效率工具');
    setPrice('');
    setCurrency('CNY');
    setBillingCycle('monthly');
    setNextRenewalDate(addDaysISO(todayIso, 7));
    setReminderDays('7');
    setAutoRenew(true);
    setNotes('');
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (sub: SubscriptionItem) => {
    setEditingId(sub.id);
    setName(sub.name);
    setCategory(sub.category);
    setPrice(String(sub.price));
    setCurrency(sub.currency);
    setBillingCycle(sub.billingCycle);
    setNextRenewalDate(sub.nextRenewalDate);
    setReminderDays(String(sub.reminderDays));
    setAutoRenew(sub.autoRenew);
    setNotes(sub.notes);
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    if (price.trim() === '' || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setFormError('请输入有效的订阅金额');
      return;
    }

    if (editingId) {
      if (!name.trim()) {
        setFormError('请输入订阅服务名称');
        return;
      }
      onUpdateSubscription(editingId, {
        name: name.trim(),
        category: category.trim() || '效率工具',
        price: Math.round(numericPrice * 100) / 100,
        currency,
        billingCycle,
        nextRenewalDate,
        reminderDays: Math.max(0, Math.min(60, Math.round(Number(reminderDays) || 7))),
        autoRenew,
        notes: notes.trim(),
      });
      setShowForm(false);
      setEditingId(null);
      notify('已更新订阅账单信息');
      return;
    }

    const res = onAddSubscription({
      name,
      category,
      price: numericPrice,
      currency,
      billingCycle,
      nextRenewalDate,
      reminderDays: Number(reminderDays) || 7,
      autoRenew,
      notes,
    });
    if (!res.ok) {
      setFormError(res.error ?? '保存失败');
      return;
    }
    setShowForm(false);
    notify(`已添加订阅「${name.trim()}」`);
  };

  const handleMarkRenewed = (sub: SubscriptionItem) => {
    const nextDate = advanceRenewalDate(sub.nextRenewalDate, sub.billingCycle);
    onUpdateSubscription(sub.id, { nextRenewalDate: nextDate });
    notify(`已将「${sub.name}」下次续费顺延至 ${nextDate}`);
  };

  const handleScheduleReminder = (sub: SubscriptionItem) => {
    const res = onAddRenewalEvent(sub);
    if (res.ok) {
      notify(`已在 ${sub.nextRenewalDate} 创建「${sub.name}」续费日程提醒`);
    }
  };

  const formatCountdown = (daysLeft: number): { text: string; urgent: boolean } => {
    if (daysLeft < 0) return { text: `已过期 ${Math.abs(daysLeft)} 天`, urgent: true };
    if (daysLeft === 0) return { text: '今日续费', urgent: true };
    if (daysLeft <= 7) return { text: `${daysLeft} 天后续费`, urgent: true };
    return { text: `${daysLeft} 天后续费`, urgent: false };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {viewMode === 'energy'
              ? '精力周报'
              : viewMode === 'subscriptions'
                ? '订阅账单'
                : '订阅账单与时间精力复盘'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {viewMode === 'energy'
              ? '结合每周深度专注时长与 OKR 主线占比，评估个人时间与精力投入回报'
              : viewMode === 'subscriptions'
                ? '追踪周期性工具续费提醒与年度开销，提前核对自动扣费项'
                : '追踪周期性工具续费提醒与年度开销，并结合每周深度专注周报评估个人精力投入回报'}
          </p>
        </div>
        {showSubscriptions ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            新增订阅项
          </button>
        ) : (
          <button
            type="button"
            onClick={onNavigateFocus}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Timer className="w-4 h-4" aria-hidden="true" />
            进入专注模式
          </button>
        )}
      </div>

      {/* Contextual KPI Strip */}
      {viewMode === 'energy' ? (
        <section
          aria-label="精力投入核心指标"
          className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">本周深度专注投入</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#7C3AED] dark:text-[#C4B5FD]">
              {energyReport.totalMinutes}
              <span className="ml-1 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                分钟 · {(energyReport.totalMinutes / 60).toFixed(1)}h
              </span>
            </p>
          </div>
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">OKR 主线专注占比</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {energyReport.okrAlignedPct}%
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                {energyReport.okrAlignedMinutes} 分钟
              </span>
            </p>
          </div>
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">本周日均专注</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {Math.round(energyReport.totalMinutes / 7)}
              <span className="ml-1 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">分钟 / 天</span>
            </p>
          </div>
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">活跃精力方向</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {energyReport.categoryBreakdown.length}
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">个分类</span>
            </p>
          </div>
        </section>
      ) : (
        <section
          aria-label="订阅账单核心指标"
          className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">月均折合支出</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              ¥{subSummary.monthlyCnyTotal.toFixed(0)}
              <span className="ml-1 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">/ 月</span>
            </p>
          </div>
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">年度预计总支出</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              ¥{subSummary.yearlyCnyTotal.toFixed(0)}
              <span className="ml-1 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                · {subSummary.activeCount} 项生效
              </span>
            </p>
          </div>
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">近期续费提醒</p>
            <p
              className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
                subSummary.upcomingRenewals.length > 0
                  ? 'text-[#D97706] dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {subSummary.upcomingRenewals.length}
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">项待核对</span>
            </p>
          </div>
          <div className="p-5 bg-white dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {viewMode === 'subscriptions' ? '订阅分类数' : '本周深度专注投入'}
            </p>
            {viewMode === 'subscriptions' ? (
              <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {subSummary.categoryBreakdown.length}
                <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                  类 · 共 {data.subscriptions.length} 项
                </span>
              </p>
            ) : (
              <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                {energyReport.totalMinutes}
                <span className="ml-1 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                  分钟 · {(energyReport.totalMinutes / 60).toFixed(1)}h
                </span>
              </p>
            )}
          </div>
        </section>
      )}

      {feedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-[#16A34A] dark:text-emerald-300"
        >
          {feedback}
        </div>
      )}

      {/* Create / Edit Subscription Panel */}
      {showSubscriptions && showForm && (
        <section
          aria-label={editingId ? '编辑订阅项' : '新增订阅项'}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? '编辑订阅服务' : '新增周期性订阅'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="取消订阅表单"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="sub-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  服务名称
                </label>
                <input
                  id="sub-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="例如：Notion Plus / 1Password"
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="sub-category" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  分类
                </label>
                <select
                  id="sub-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sub-renewal" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  下次续费日期
                </label>
                <input
                  id="sub-renewal"
                  type="date"
                  value={nextRenewalDate}
                  onChange={(e) => setNextRenewalDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="sub-price" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  金额
                </label>
                <input
                  id="sub-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => {
                    setPrice(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="68"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="sub-currency" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  币种
                </label>
                <select
                  id="sub-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as SubscriptionCurrency)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="CNY">CNY (¥)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label htmlFor="sub-cycle" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  扣费周期
                </label>
                <select
                  id="sub-cycle"
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="monthly">按月订阅</option>
                  <option value="yearly">按年订阅</option>
                </select>
              </div>
              <div>
                <label htmlFor="sub-remind" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  提前提醒天数
                </label>
                <input
                  id="sub-remind"
                  type="number"
                  min="0"
                  max="60"
                  value={reminderDays}
                  onChange={(e) => setReminderDays(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <label htmlFor="sub-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  使用价值与备注
                </label>
                <input
                  id="sub-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="记录核心用途、绑定卡号或续费评估建议..."
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 sm:pt-5 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={autoRenew}
                  onChange={(e) => setAutoRenew(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-[#2563EB] focus:ring-[#2563EB]"
                />
                已开启自动扣费
              </label>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
              >
                {editingId ? '保存修改' : '保存订阅'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main Content Layout */}
      <div className={viewMode === 'all' ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start' : 'space-y-6'}>
        {/* Subscriptions & Renewal Reminders */}
        {showSubscriptions && (
        <div className={viewMode === 'all' ? 'xl:col-span-7 space-y-6' : 'space-y-6'}>
          {subSummary.upcomingRenewals.length > 0 && (
            <section className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                近期续费提醒（{subSummary.upcomingRenewals.length} 项）
              </div>
              <ul className="divide-y divide-amber-200/50 dark:divide-amber-900/50">
                {subSummary.upcomingRenewals.map((sub) => {
                  const cd = formatCountdown(sub.daysLeft);
                  return (
                    <li key={sub.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{sub.name}</span>
                        <span className="ml-2 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {sub.currency === 'USD' ? '$' : '¥'}
                          {sub.price} / {sub.billingCycle === 'yearly' ? '年' : '月'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums font-medium text-amber-800 dark:text-amber-300">
                          {cd.text} ({sub.nextRenewalDate})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMarkRenewed(sub)}
                          className="px-2 py-1 rounded bg-white dark:bg-[#111827] border border-amber-300/80 dark:border-amber-800 text-slate-700 dark:text-slate-200 hover:border-[#2563EB] hover:text-[#2563EB]"
                        >
                          标记已续费
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Subscription Ledger */}
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">订阅账单清单</h2>
              </div>
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-[#0B1120] border border-transparent dark:border-slate-800 rounded-md">
                {(
                  [
                    ['all', '全部'],
                    ['active', '生效中'],
                    ['paused', '已暂停'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setStatusFilter(val)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      statusFilter === val
                        ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredSubs.length === 0 ? (
              <div className="py-12 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
                当前状态下暂无订阅服务记录。
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredSubs.map((sub) => {
                  const daysLeft = daysUntilDate(sub.nextRenewalDate, todayIso);
                  const countdown = formatCountdown(daysLeft);
                  const monthlyCny = getMonthlyCnyEquivalent(sub);
                  const isPaused = sub.status === 'paused';

                  return (
                    <li
                      key={sub.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-medium ${
                              isPaused
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {sub.name}
                          </span>
                          <span className="text-xs text-slate-400 dark:text-slate-500">{sub.category}</span>
                          {sub.autoRenew && !isPaused && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">· 自动续费</span>
                          )}
                          {isPaused && <span className="text-xs text-slate-400">· 已暂停</span>}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                            {sub.currency === 'USD' ? '$' : '¥'}
                            {sub.price} / {sub.billingCycle === 'yearly' ? '年' : '月'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">折合 ¥{monthlyCny.toFixed(1)}/月</span>
                          {!isPaused && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-mono tabular-nums ${
                                  countdown.urgent
                                    ? 'text-[#D97706] dark:text-amber-400 font-medium'
                                    : ''
                                }`}
                              >
                                {countdown.text} ({sub.nextRenewalDate})
                              </span>
                            </>
                          )}
                        </div>
                        {sub.notes && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{sub.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                        {!isPaused && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMarkRenewed(sub)}
                              aria-label={`标记「${sub.name}」已续费并顺延`}
                              title="标记已续费（顺延一周期）"
                              className="p-1.5 text-slate-400 hover:text-[#16A34A] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleScheduleReminder(sub)}
                              aria-label={`将「${sub.name}」续费加入日程提醒`}
                              title="加入日程提醒"
                              className="p-1.5 text-slate-400 hover:text-[#2563EB] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <BellPlus className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSubscription(sub.id, { status: isPaused ? 'active' : 'paused' })
                          }
                          aria-label={isPaused ? `恢复订阅「${sub.name}」` : `暂停订阅「${sub.name}」`}
                          title={isPaused ? '恢复订阅' : '暂停订阅'}
                          className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {isPaused ? <PlayCircle className="w-3.5 h-3.5" /> : <PauseCircle className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(sub)}
                          aria-label={`编辑订阅「${sub.name}」`}
                          className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSubscription(sub.id)}
                          aria-label={`删除订阅「${sub.name}」`}
                          className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Category Spend Breakdown */}
            {subSummary.categoryBreakdown.length > 0 && (
              <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-[#F8F9FA]/50 dark:bg-[#0B1120]/30 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium">月均支出分类结构</span>
                  <span className="font-mono">参考汇率 1 USD ≈ ¥{USD_TO_CNY_RATE}</span>
                </div>
                <div className="space-y-2">
                  {subSummary.categoryBreakdown.map((row) => (
                    <div key={row.category} className="flex items-center gap-3 text-xs">
                      <span className="w-16 text-slate-600 dark:text-slate-300 truncate">{row.category}</span>
                      <div className="flex-1 h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-700 dark:bg-slate-400 rounded-full"
                          style={{ width: `${Math.max(4, row.sharePct)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 w-24 text-right">
                        ¥{row.monthlyCny.toFixed(0)} ({row.sharePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
        )}

        {/* Weekly Focus & Energy Allocation Audit */}
        {showEnergy && (
        <div className={viewMode === 'all' ? 'xl:col-span-5 space-y-6' : 'space-y-6'}>
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  专注时长周报与精力投入
                </h2>
                <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {energyReport.week.label} · {energyReport.week.weekKey}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEnergyAnchorDate((prev) => addDaysISO(prev, -7))}
                  aria-label="查看上一周精力周报"
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEnergyAnchorDate(todayIso)}
                  className="px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-[#2563EB]"
                >
                  本周
                </button>
                <button
                  type="button"
                  onClick={() => setEnergyAnchorDate((prev) => addDaysISO(prev, 7))}
                  aria-label="查看下一周精力周报"
                  className="p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 7-Day Focus Bar Chart */}
            <div className="pt-2">
              <div className="grid grid-cols-7 gap-2 items-end h-36">
                {energyReport.dailyBars.map((bar) => {
                  const pct = bar.minutes > 0 ? Math.max(10, Math.round((bar.minutes / maxDailyMins) * 100)) : 0;
                  const isToday = bar.dateIso === todayIso;
                  return (
                    <div key={bar.dateIso} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {bar.minutes > 0 ? `${bar.minutes}m` : '·'}
                      </span>
                      <div className="w-full h-24 bg-slate-100 dark:bg-slate-800/80 rounded-md flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-md transition-all ${
                            isToday ? 'bg-[#2563EB]' : 'bg-slate-400 dark:bg-slate-500'
                          }`}
                          style={{ height: `${pct}%` }}
                          title={`${bar.dateIso}：${bar.minutes} 分钟`}
                        />
                      </div>
                      <span
                        className={`text-[11px] ${
                          isToday
                            ? 'font-semibold text-[#2563EB] dark:text-[#60A5FA]'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {bar.weekday}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* OKR Main-Line Energy Alignment */}
            <div className="p-4 rounded-lg bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">OKR 主线任务专注占比</span>
                <span className="font-mono tabular-nums font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  {energyReport.okrAlignedPct}% ({energyReport.okrAlignedMinutes}/{energyReport.totalMinutes} 分钟)
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] rounded-full transition-all"
                  style={{ width: `${energyReport.okrAlignedPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {energyReport.totalMinutes === 0
                  ? '本周尚未产生专注记录，在专注模式中绑定 OKR 关联任务即可自动追踪主线投入度。'
                  : energyReport.okrAlignedPct >= 60
                    ? '主线聚焦度良好，大部分深度专注时间精准投入在季度 OKR 关联任务上。'
                    : '建议下周优先为 OKR 关联任务安排上午第一个专注时段，减少琐碎事务对主线的稀释。'}
              </p>
            </div>

            {/* Category Energy Distribution */}
            {energyReport.categoryBreakdown.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">本周精力投向分布</h3>
                <div className="space-y-2">
                  {energyReport.categoryBreakdown.map((item) => (
                    <div key={item.category} className="flex items-center gap-3 text-xs">
                      <span className="w-20 text-slate-700 dark:text-slate-300 truncate">{item.category}</span>
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2563EB] dark:bg-[#60A5FA] rounded-full"
                          style={{ width: `${Math.max(5, item.sharePct)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 w-24 text-right">
                        {item.minutes}m ({item.sharePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onNavigateFocus}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                去积累专注时长
              </button>
              <button
                type="button"
                onClick={onNavigateReviews}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
              >
                进入每周复盘
              </button>
            </div>
          </section>
        </div>
        )}
      </div>
    </div>
  );
}
