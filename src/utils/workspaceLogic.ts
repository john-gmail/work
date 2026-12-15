import type {
  BillingCycle,
  ClipItem,
  FocusSession,
  HabitItem,
  KeyResultItem,
  KnowledgeArticle,
  ObjectiveItem,
  QuickNote,
  ReviewEntry,
  ReviewPeriodType,
  ScheduleEvent,
  SubscriptionItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceBackupPayload,
  WorkspaceData,
} from '../types/workspace';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatDateISO(dt);
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const STATUS_WEIGHT: Record<TaskStatus, number> = {
  in_progress: 0,
  todo: 1,
  done: 2,
};

export function filterAndSortTasks(
  tasks: TaskItem[],
  opts: {
    status: 'all' | TaskStatus;
    priority: 'all' | TaskPriority;
    search: string;
  },
): TaskItem[] {
  const q = opts.search.trim().toLowerCase();
  return tasks
    .filter((t) => {
      if (opts.status !== 'all' && t.status !== opts.status) return false;
      if (opts.priority !== 'all' && t.priority !== opts.priority) return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (STATUS_WEIGHT[a.status] !== STATUS_WEIGHT[b.status]) {
        return STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status];
      }
      if (PRIORITY_WEIGHT[b.priority] !== PRIORITY_WEIGHT[a.priority]) {
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      }
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export interface CalendarCell {
  dateIso: string;
  day: number;
  inCurrentMonth: boolean;
}

export function buildMonthGrid(year: number, monthZeroIndexed: number): CalendarCell[] {
  const firstDay = new Date(year, monthZeroIndexed, 1);
  // Monday-first grid (0 = Mon ... 6 = Sun)
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthZeroIndexed, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const dt = new Date(year, monthZeroIndexed - 1, prevMonthDays - i);
    cells.push({
      dateIso: formatDateISO(dt),
      day: dt.getDate(),
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthZeroIndexed, d);
    cells.push({
      dateIso: formatDateISO(dt),
      day: d,
      inCurrentMonth: true,
    });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const dt = new Date(year, monthZeroIndexed + 1, i);
    cells.push({
      dateIso: formatDateISO(dt),
      day: i,
      inCurrentMonth: false,
    });
  }

  return cells;
}

export function getUpcomingEvents(events: ScheduleEvent[], todayIso: string, maxItems = 6): ScheduleEvent[] {
  return events
    .filter((e) => !e.completed && e.date >= todayIso)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startTime.localeCompare(b.startTime);
    })
    .slice(0, maxItems);
}

export function calculateHabitStreak(completedDates: string[], todayIso: string): number {
  if (completedDates.length === 0) return 0;
  const dateSet = new Set(completedDates);
  let cursor = dateSet.has(todayIso) ? todayIso : addDaysISO(todayIso, -1);
  if (!dateSet.has(cursor)) return 0;

  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function getWeeklyHabitProgress(habit: HabitItem, todayIso: string): number {
  const dateSet = new Set(habit.completedDates);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    if (dateSet.has(addDaysISO(todayIso, -i))) {
      count += 1;
    }
  }
  return count;
}

export function summarizeFocusStats(sessions: FocusSession[], todayIso: string): {
  todayMinutes: number;
  todayCount: number;
  totalMinutes: number;
  totalCount: number;
} {
  let todayMinutes = 0;
  let todayCount = 0;
  let totalMinutes = 0;
  let totalCount = 0;

  for (const s of sessions) {
    if (s.mode !== 'focus') continue;
    totalMinutes += s.durationMinutes;
    totalCount += 1;
    if (s.completedAt.startsWith(todayIso)) {
      todayMinutes += s.durationMinutes;
      todayCount += 1;
    }
  }
  return { todayMinutes, todayCount, totalMinutes, totalCount };
}

export type MarkdownBlock =
  | { type: 'h1'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'checkbox'; checked: boolean; text: string }
  | { type: 'quote'; text: string }
  | { type: 'code'; code: string }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string };

/**
 * Safe, deterministic Markdown block parser (renders via React nodes, never dangerouslySetInnerHTML).
 */
export function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let inCode = false;
  let codeBuffer: string[] = [];

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        blocks.push({ type: 'code', code: codeBuffer.join('\n') });
        codeBuffer = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuffer.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
    } else if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.slice(4) });
    } else if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.slice(3) });
    } else if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'h1', text: trimmed.slice(2) });
    } else if (/^- \[x\] /i.test(trimmed)) {
      blocks.push({ type: 'checkbox', checked: true, text: trimmed.slice(6) });
    } else if (/^- \[ \] /.test(trimmed)) {
      blocks.push({ type: 'checkbox', checked: false, text: trimmed.slice(6) });
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      blocks.push({ type: 'bullet', text: trimmed.slice(2) });
    } else if (trimmed.startsWith('> ')) {
      blocks.push({ type: 'quote', text: trimmed.slice(2) });
    } else {
      blocks.push({ type: 'paragraph', text: trimmed });
    }
  }

  if (inCode && codeBuffer.length > 0) {
    blocks.push({ type: 'code', code: codeBuffer.join('\n') });
  }

  return blocks;
}

export type InlineSegment =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string };

export function parseInlineMarkdown(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ type: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ type: 'code', text: token.slice(1, -1) });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) });
  }
  return segments.length > 0 ? segments : [{ type: 'text', text }];
}

export function buildBackupPayload(data: WorkspaceData): WorkspaceBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: '方寸个人工作台',
    data,
  };
}

export function buildKnowledgeMarkdownBundle(articles: KnowledgeArticle[]): string {
  return articles
    .map((a) => {
      const tagLine = a.tags.length > 0 ? `标签：${a.tags.join(' / ')}` : '标签：无';
      return `# ${a.title}\n\n目录：${a.folder} · ${tagLine} · 更新于 ${a.updatedAt.slice(0, 10)}\n\n${a.content}\n`;
    })
    .join('\n---\n\n');
}

export interface SearchHit {
  id: string;
  kind: 'task' | 'event' | 'article' | 'note' | 'review' | 'objective' | 'clip' | 'subscription';
  title: string;
  subtitle: string;
}

export function globalSearchWorkspace(data: WorkspaceData, rawQuery: string): SearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];

  for (const t of data.tasks) {
    if (`${t.title} ${t.description} ${t.category}`.toLowerCase().includes(q)) {
      hits.push({
        id: t.id,
        kind: 'task',
        title: t.title,
        subtitle: `任务 · ${t.category}${t.dueDate ? ` · ${t.dueDate}` : ''}`,
      });
    }
  }
  for (const e of data.events) {
    if (`${e.title} ${e.location} ${e.notes}`.toLowerCase().includes(q)) {
      hits.push({
        id: e.id,
        kind: 'event',
        title: e.title,
        subtitle: `日程 · ${e.date} ${e.startTime}`,
      });
    }
  }
  for (const a of data.articles) {
    if (`${a.title} ${a.folder} ${a.content} ${a.tags.join(' ')}`.toLowerCase().includes(q)) {
      hits.push({
        id: a.id,
        kind: 'article',
        title: a.title,
        subtitle: `知识库 · ${a.folder}`,
      });
    }
  }
  for (const n of data.notes) {
    if (`${n.title} ${n.content}`.toLowerCase().includes(q)) {
      hits.push({
        id: n.id,
        kind: 'note',
        title: n.title || n.content.slice(0, 28),
        subtitle: `记事本 · ${n.content.slice(0, 42)}`,
      });
    }
  }
  for (const r of data.reviews ?? []) {
    if (`${r.periodLabel} ${r.wins} ${r.blockers} ${r.nextFocus}`.toLowerCase().includes(q)) {
      hits.push({
        id: r.id,
        kind: 'review',
        title: `${r.periodType === 'weekly' ? '周复盘' : '日复盘'} · ${r.periodLabel}`,
        subtitle: `复盘 · ${r.wins.slice(0, 36) || r.nextFocus.slice(0, 36)}`,
      });
    }
  }
  for (const o of data.objectives ?? []) {
    const krText = o.keyResults.map((k) => k.title).join(' ');
    if (`${o.title} ${o.cycle} ${o.description} ${krText}`.toLowerCase().includes(q)) {
      hits.push({
        id: o.id,
        kind: 'objective',
        title: o.title,
        subtitle: `OKR · ${o.cycle} · ${calculateObjectiveProgress(o)}%`,
      });
    }
  }
  for (const c of data.clips ?? []) {
    if (`${c.title} ${c.sourceName} ${c.excerpt} ${c.takeaway} ${c.tags.join(' ')}`.toLowerCase().includes(q)) {
      hits.push({
        id: c.id,
        kind: 'clip',
        title: c.title,
        subtitle: `剪藏箱 · ${c.sourceName || c.sourceType}`,
      });
    }
  }
  for (const sub of data.subscriptions ?? []) {
    if (`${sub.name} ${sub.category} ${sub.notes}`.toLowerCase().includes(q)) {
      hits.push({
        id: sub.id,
        kind: 'subscription',
        title: sub.name,
        subtitle: `订阅 · ${sub.category} · 下次续费 ${sub.nextRenewalDate}`,
      });
    }
  }

  return hits.slice(0, 14);
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function sortQuickNotes(notes: QuickNote[]): QuickNote[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export interface WeekWindow {
  weekKey: string; // e.g. 2026-W50
  startDate: string; // Monday YYYY-MM-DD
  endDate: string; // Sunday YYYY-MM-DD
  label: string; // e.g. 2026-12-07 ~ 12-13
}

export function getWeekWindowForDate(dateIso: string): WeekWindow {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dayOffset = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
  const monday = new Date(y, m - 1, d - dayOffset);
  const sunday = new Date(y, m - 1, d - dayOffset + 6);

  // ISO week number calculation
  const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3);
  const isoYear = thursday.getFullYear();
  const jan4 = new Date(isoYear, 0, 4);
  const jan4Offset = (jan4.getDay() + 6) % 7;
  const week1Mon = new Date(isoYear, 0, 4 - jan4Offset);
  const diffDays = Math.round((monday.getTime() - week1Mon.getTime()) / 86400000);
  const weekNum = Math.floor(diffDays / 7) + 1;

  const startDate = formatDateISO(monday);
  const endDate = formatDateISO(sunday);
  return {
    weekKey: `${isoYear}-W${String(weekNum).padStart(2, '0')}`,
    startDate,
    endDate,
    label: `${startDate} ~ ${endDate.slice(5)}`,
  };
}

export interface ReviewPeriodMetrics {
  startDate: string;
  endDate: string;
  completedTasks: TaskItem[];
  focusMinutes: number;
  focusSessionsCount: number;
  habitCheckins: number;
  completedEvents: number;
}

export function aggregateReviewMetrics(
  data: WorkspaceData,
  periodType: ReviewPeriodType,
  anchorDateIso: string,
): ReviewPeriodMetrics {
  const range =
    periodType === 'weekly'
      ? (() => {
          const w = getWeekWindowForDate(anchorDateIso);
          return { startDate: w.startDate, endDate: w.endDate };
        })()
      : { startDate: anchorDateIso, endDate: anchorDateIso };

  const inRange = (isoDatePrefix: string): boolean => {
    const day = isoDatePrefix.slice(0, 10);
    return day >= range.startDate && day <= range.endDate;
  };

  const completedTasks = data.tasks.filter(
    (t) => t.status === 'done' && (inRange(t.updatedAt) || (t.dueDate && inRange(t.dueDate))),
  );

  let focusMinutes = 0;
  let focusSessionsCount = 0;
  for (const s of data.focusSessions) {
    if (s.mode === 'focus' && inRange(s.completedAt)) {
      focusMinutes += s.durationMinutes;
      focusSessionsCount += 1;
    }
  }

  let habitCheckins = 0;
  for (const h of data.habits) {
    for (const d of h.completedDates) {
      if (inRange(d)) habitCheckins += 1;
    }
  }

  const completedEvents = data.events.filter((e) => e.completed && inRange(e.date)).length;

  return {
    startDate: range.startDate,
    endDate: range.endDate,
    completedTasks,
    focusMinutes,
    focusSessionsCount,
    habitCheckins,
    completedEvents,
  };
}

export function buildQuickReviewSummaryDraft(
  metrics: ReviewPeriodMetrics,
  periodType: ReviewPeriodType,
): string {
  const lines: string[] = [];
  const label = periodType === 'weekly' ? '本周' : '今日';
  if (metrics.completedTasks.length > 0) {
    lines.push(`${label}完成任务（${metrics.completedTasks.length} 项）：`);
    for (const t of metrics.completedTasks.slice(0, 6)) {
      lines.push(`- ${t.title}`);
    }
  }
  if (metrics.focusMinutes > 0) {
    lines.push(`${label}累计深度专注 ${metrics.focusMinutes} 分钟（${metrics.focusSessionsCount} 个专注周期）。`);
  }
  if (metrics.habitCheckins > 0) {
    lines.push(`${label}习惯打卡完成 ${metrics.habitCheckins} 次。`);
  }
  if (lines.length === 0) {
    return `${label}完成了核心事项梳理，整体节奏保持稳定。`;
  }
  return lines.join('\n');
}

export function buildReviewMarkdownArchive(
  review: ReviewEntry,
  metrics: ReviewPeriodMetrics,
): { title: string; content: string } {
  const typeText = review.periodType === 'weekly' ? '每周复盘' : '每日复盘';
  const title = `${typeText} · ${review.periodLabel}`;
  const content = `# ${title}

- 复盘周期：${metrics.startDate}${metrics.endDate !== metrics.startDate ? ` 至 ${metrics.endDate}` : ''}
- 状态评分：${review.rating} / 5
- 数据快照：完成任务 ${metrics.completedTasks.length} 项 · 专注 ${metrics.focusMinutes} 分钟 · 习惯打卡 ${metrics.habitCheckins} 次

## 核心进展与收获
${review.wins || '（暂无记录）'}

## 卡点与反思
${review.blockers || '（暂无记录）'}

## 下一步优先行动
${review.nextFocus || '（暂无记录）'}
`;
  return { title, content };
}

// -----------------------------------------------------------------------------
// OKR Progress Calculations
// -----------------------------------------------------------------------------

export function calculateKeyResultProgress(kr: Pick<KeyResultItem, 'currentValue' | 'targetValue'>): number {
  if (!Number.isFinite(kr.targetValue) || kr.targetValue <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, kr.currentValue / kr.targetValue));
  return Math.round(ratio * 100);
}

export function calculateObjectiveProgress(objective: Pick<ObjectiveItem, 'keyResults' | 'status'>): number {
  if (objective.keyResults.length === 0) {
    return objective.status === 'completed' ? 100 : 0;
  }
  const sum = objective.keyResults.reduce((acc, kr) => acc + calculateKeyResultProgress(kr), 0);
  return Math.round(sum / objective.keyResults.length);
}

// -----------------------------------------------------------------------------
// Clipping Inbox -> Knowledge Base Archiving
// -----------------------------------------------------------------------------

const CLIP_SOURCE_LABELS: Record<ClipItem['sourceType'], string> = {
  web: '网页链接',
  book: '书籍摘录',
  podcast: '播客要点',
};

export function buildClipMarkdownArchive(clip: ClipItem): { title: string; content: string; tags: string[] } {
  const sourceTypeLabel = CLIP_SOURCE_LABELS[clip.sourceType];
  const metaLines = [
    `- 来源类型：${sourceTypeLabel}`,
    clip.sourceName ? `- 出处 / 作者：${clip.sourceName}` : null,
    clip.sourceUrl ? `- 原始链接：${clip.sourceUrl}` : null,
    `- 收录日期：${clip.createdAt.slice(0, 10)}`,
  ].filter(Boolean);

  const excerptBlock = clip.excerpt
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');

  const content = `# ${clip.title}

${metaLines.join('\n')}

## 核心摘录
${excerptBlock}

## 个人提炼与思考
${clip.takeaway.trim() || '（待进一步补充提炼观点）'}
`;

  const tags = Array.from(new Set([...clip.tags, sourceTypeLabel, '剪藏沉淀'])).slice(0, 8);
  return { title: clip.title, content, tags };
}

// -----------------------------------------------------------------------------
// Subscriptions Billing & Renewal Helpers
// -----------------------------------------------------------------------------

export const USD_TO_CNY_RATE = 7.2;

export function getMonthlyCnyEquivalent(sub: Pick<SubscriptionItem, 'price' | 'currency' | 'billingCycle'>): number {
  const cnyAmount = sub.currency === 'USD' ? sub.price * USD_TO_CNY_RATE : sub.price;
  const monthly = sub.billingCycle === 'yearly' ? cnyAmount / 12 : cnyAmount;
  return Math.round(monthly * 100) / 100;
}

export function daysUntilDate(targetIso: string, todayIso: string): number {
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [cy, cm, cd] = todayIso.split('-').map(Number);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  const todayUtc = Date.UTC(cy, cm - 1, cd);
  return Math.round((targetUtc - todayUtc) / 86400000);
}

export function advanceRenewalDate(dateIso: string, cycle: BillingCycle): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (cycle === 'yearly') {
    const nextYear = y + 1;
    const maxDay = new Date(nextYear, m, 0).getDate();
    return formatDateISO(new Date(nextYear, m - 1, Math.min(d, maxDay)));
  }
  const nextMonthZero = m; // m is 1-based, so next month 0-indexed is m
  const targetYear = y + Math.floor(nextMonthZero / 12);
  const targetMonth = nextMonthZero % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return formatDateISO(new Date(targetYear, targetMonth, Math.min(d, maxDay)));
}

export interface SubscriptionSummary {
  activeCount: number;
  monthlyCnyTotal: number;
  yearlyCnyTotal: number;
  upcomingRenewals: Array<SubscriptionItem & { daysLeft: number }>;
  categoryBreakdown: Array<{ category: string; monthlyCny: number; sharePct: number }>;
}

export function summarizeSubscriptions(
  subscriptions: SubscriptionItem[],
  todayIso: string,
): SubscriptionSummary {
  const active = subscriptions.filter((s) => s.status === 'active');
  let monthlySum = 0;
  const catMap = new Map<string, number>();
  const upcomingRenewals: Array<SubscriptionItem & { daysLeft: number }> = [];

  for (const sub of active) {
    const monthly = getMonthlyCnyEquivalent(sub);
    monthlySum += monthly;
    catMap.set(sub.category, (catMap.get(sub.category) ?? 0) + monthly);

    const daysLeft = daysUntilDate(sub.nextRenewalDate, todayIso);
    const alertWindow = Math.max(sub.reminderDays, 7);
    if (daysLeft <= alertWindow) {
      upcomingRenewals.push({ ...sub, daysLeft });
    }
  }

  upcomingRenewals.sort((a, b) => a.daysLeft - b.daysLeft);

  const monthlyCnyTotal = Math.round(monthlySum * 100) / 100;
  const yearlyCnyTotal = Math.round(monthlySum * 12 * 100) / 100;

  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, monthlyCny]) => ({
      category,
      monthlyCny: Math.round(monthlyCny * 100) / 100,
      sharePct: monthlyCnyTotal > 0 ? Math.round((monthlyCny / monthlyCnyTotal) * 100) : 0,
    }))
    .sort((a, b) => b.monthlyCny - a.monthlyCny);

  return {
    activeCount: active.length,
    monthlyCnyTotal,
    yearlyCnyTotal,
    upcomingRenewals,
    categoryBreakdown,
  };
}

// -----------------------------------------------------------------------------
// Weekly Focus & Energy Allocation Audit
// -----------------------------------------------------------------------------

const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export interface WeeklyEnergyReport {
  week: WeekWindow;
  totalMinutes: number;
  sessionCount: number;
  okrAlignedMinutes: number;
  okrAlignedPct: number;
  dailyBars: Array<{ dateIso: string; weekday: string; minutes: number }>;
  categoryBreakdown: Array<{ category: string; minutes: number; sharePct: number }>;
}

export function summarizeWeeklyEnergyReport(
  data: WorkspaceData,
  anchorDateIso: string,
): WeeklyEnergyReport {
  const week = getWeekWindowForDate(anchorDateIso);
  const taskById = new Map(data.tasks.map((t) => [t.id, t]));
  const dailyMap = new Map<string, number>();

  for (let i = 0; i < 7; i++) {
    dailyMap.set(addDaysISO(week.startDate, i), 0);
  }

  let totalMinutes = 0;
  let sessionCount = 0;
  let okrAlignedMinutes = 0;
  const catMap = new Map<string, number>();

  for (const s of data.focusSessions) {
    if (s.mode !== 'focus') continue;
    const day = s.completedAt.slice(0, 10);
    if (day < week.startDate || day > week.endDate) continue;

    totalMinutes += s.durationMinutes;
    sessionCount += 1;
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + s.durationMinutes);

    const linkedTask = s.taskId ? taskById.get(s.taskId) : undefined;
    const cat = linkedTask?.category || (s.taskTitle ? '专项任务' : '自由专注');
    catMap.set(cat, (catMap.get(cat) ?? 0) + s.durationMinutes);

    if (linkedTask?.objectiveId) {
      okrAlignedMinutes += s.durationMinutes;
    }
  }

  const dailyBars = WEEKDAY_LABELS.map((weekday, idx) => {
    const dateIso = addDaysISO(week.startDate, idx);
    return {
      dateIso,
      weekday,
      minutes: dailyMap.get(dateIso) ?? 0,
    };
  });

  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, minutes]) => ({
      category,
      minutes,
      sharePct: totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes);

  return {
    week,
    totalMinutes,
    sessionCount,
    okrAlignedMinutes,
    okrAlignedPct: totalMinutes > 0 ? Math.round((okrAlignedMinutes / totalMinutes) * 100) : 0,
    dailyBars,
    categoryBreakdown,
  };
}
