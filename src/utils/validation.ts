import type {
  BillingCycle,
  ClipItem,
  ClipSourceType,
  ClipStatus,
  FocusModeType,
  HabitItem,
  KeyResultItem,
  KnowledgeArticle,
  NoteTone,
  ObjectiveItem,
  ObjectiveScope,
  ObjectiveStatus,
  QuickNote,
  ReviewEntry,
  ReviewPeriodType,
  ScheduleEvent,
  SubscriptionCurrency,
  SubscriptionItem,
  SubscriptionStatus,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceBackupPayload,
  WorkspaceData,
} from '../types/workspace';

/**
 * Verbatim volumetric limits & regex patterns mirrored from firebase-blueprint.json
 * and firestore.rules to guarantee client/server validation synchronicity.
 */
export const LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^\d{2}:\d{2}$/,
  TASK_TITLE_MAX: 160,
  TASK_DESC_MAX: 2000,
  TASK_CATEGORY_MAX: 40,
  EVENT_TITLE_MAX: 140,
  EVENT_LOCATION_MAX: 120,
  EVENT_NOTES_MAX: 1000,
  ARTICLE_TITLE_MAX: 160,
  ARTICLE_FOLDER_MAX: 48,
  ARTICLE_CONTENT_MAX: 30000,
  ARTICLE_TAGS_MAX: 8,
  ARTICLE_TAG_LEN_MAX: 32,
  NOTE_TITLE_MAX: 120,
  NOTE_CONTENT_MAX: 8000,
  HABIT_NAME_MAX: 80,
  HABIT_DATES_MAX: 366,
  BACKUP_LABEL_MAX: 100,
  BACKUP_SUMMARY_MAX: 300,
  REVIEW_KEY_PATTERN: /^[a-zA-Z0-9_-]{8,24}$/,
  REVIEW_LABEL_MAX: 60,
  REVIEW_WINS_MAX: 3000,
  REVIEW_BLOCKERS_MAX: 2000,
  REVIEW_NEXT_MAX: 1000,
  OKR_TITLE_MAX: 140,
  OKR_CYCLE_MAX: 24,
  OKR_DESC_MAX: 1000,
  OKR_KR_MAX: 6,
  OKR_KR_TITLE_MAX: 140,
  OKR_KR_UNIT_MAX: 16,
  CLIP_TITLE_MAX: 160,
  CLIP_URL_MAX: 500,
  CLIP_SOURCE_NAME_MAX: 80,
  CLIP_EXCERPT_MAX: 4000,
  CLIP_TAKEAWAY_MAX: 2000,
  SUB_NAME_MAX: 100,
  SUB_CATEGORY_MAX: 40,
  SUB_NOTES_MAX: 400,
  SUB_PRICE_MAX: 100000,
} as const;

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateTaskInput(input: {
  title: string;
  description?: string;
  category?: string;
  dueDate?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  objectiveId?: string;
}): { ok: true; value: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: '请输入任务标题' };
  }
  if (title.length > LIMITS.TASK_TITLE_MAX) {
    return { ok: false, error: `任务标题不能超过 ${LIMITS.TASK_TITLE_MAX} 个字符` };
  }
  const dueDate = (input.dueDate ?? '').trim();
  if (dueDate && !LIMITS.DATE_PATTERN.test(dueDate)) {
    return { ok: false, error: '截止日期格式应为 YYYY-MM-DD' };
  }
  const objectiveId = (input.objectiveId ?? '').trim().slice(0, 128);
  return {
    ok: true,
    value: {
      title,
      description: (input.description ?? '').trim().slice(0, LIMITS.TASK_DESC_MAX),
      category: (input.category ?? '常规').trim().slice(0, LIMITS.TASK_CATEGORY_MAX) || '常规',
      dueDate,
      priority: input.priority ?? 'medium',
      status: input.status ?? 'todo',
      objectiveId,
    },
  };
}

export function validateEventInput(input: {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location?: string;
  reminderMinutes?: number;
  notes?: string;
  completed?: boolean;
}): { ok: true; value: Omit<ScheduleEvent, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: '请输入日程主题' };
  }
  if (title.length > LIMITS.EVENT_TITLE_MAX) {
    return { ok: false, error: `日程主题不能超过 ${LIMITS.EVENT_TITLE_MAX} 个字符` };
  }
  if (!LIMITS.DATE_PATTERN.test(input.date)) {
    return { ok: false, error: '请选择有效日期' };
  }
  if (!LIMITS.TIME_PATTERN.test(input.startTime) || !LIMITS.TIME_PATTERN.test(input.endTime)) {
    return { ok: false, error: '请选择有效的起止时间' };
  }
  if (input.endTime < input.startTime) {
    return { ok: false, error: '结束时间不能早于开始时间' };
  }
  const reminderMinutes = Math.max(0, Math.min(1440, Math.round(input.reminderMinutes ?? 15)));
  return {
    ok: true,
    value: {
      title,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      location: (input.location ?? '').trim().slice(0, LIMITS.EVENT_LOCATION_MAX),
      reminderMinutes,
      notes: (input.notes ?? '').trim().slice(0, LIMITS.EVENT_NOTES_MAX),
      completed: Boolean(input.completed),
    },
  };
}

export function sanitizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of tags) {
    const t = raw.trim().slice(0, LIMITS.ARTICLE_TAG_LEN_MAX);
    if (t && !seen.has(t)) {
      seen.add(t);
      clean.push(t);
    }
    if (clean.length >= LIMITS.ARTICLE_TAGS_MAX) break;
  }
  return clean;
}

export function validateArticleInput(input: {
  title: string;
  folder: string;
  content: string;
  tags: string[];
  pinned?: boolean;
}): { ok: true; value: Omit<KnowledgeArticle, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: '请输入文档标题' };
  }
  const folder = input.folder.trim() || '未分类';
  return {
    ok: true,
    value: {
      title: title.slice(0, LIMITS.ARTICLE_TITLE_MAX),
      folder: folder.slice(0, LIMITS.ARTICLE_FOLDER_MAX),
      content: input.content.slice(0, LIMITS.ARTICLE_CONTENT_MAX),
      tags: sanitizeTags(input.tags),
      pinned: Boolean(input.pinned),
    },
  };
}

export function validateNoteInput(input: {
  title?: string;
  content: string;
  tone?: NoteTone;
  pinned?: boolean;
}): { ok: true; value: Omit<QuickNote, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const content = input.content.trim();
  if (!content) {
    return { ok: false, error: '记事内容不能为空' };
  }
  const validTones: NoteTone[] = ['neutral', 'slate', 'warm', 'cool'];
  const tone = validTones.includes(input.tone ?? 'neutral') ? (input.tone ?? 'neutral') : 'neutral';
  return {
    ok: true,
    value: {
      title: (input.title ?? '').trim().slice(0, LIMITS.NOTE_TITLE_MAX),
      content: content.slice(0, LIMITS.NOTE_CONTENT_MAX),
      tone,
      pinned: Boolean(input.pinned),
    },
  };
}

export function validateHabitInput(input: {
  name: string;
  targetPerWeek?: number;
}): { ok: true; value: Omit<HabitItem, 'id' | 'completedDates' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const name = input.name.trim();
  if (!name) {
    return { ok: false, error: '请输入习惯名称' };
  }
  const target = Math.max(1, Math.min(7, Math.round(input.targetPerWeek ?? 5)));
  return {
    ok: true,
    value: {
      name: name.slice(0, LIMITS.HABIT_NAME_MAX),
      targetPerWeek: target,
    },
  };
}

export function validateReviewInput(input: {
  periodType: ReviewPeriodType;
  periodKey: string;
  periodLabel: string;
  rating: number;
  wins: string;
  blockers?: string;
  nextFocus?: string;
}): { ok: true; value: Omit<ReviewEntry, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const wins = input.wins.trim();
  const blockers = (input.blockers ?? '').trim();
  const nextFocus = (input.nextFocus ?? '').trim();
  if (!wins && !blockers && !nextFocus) {
    return { ok: false, error: '请至少填写一项复盘内容（进展、卡点或下一步行动）' };
  }
  const periodKey = input.periodKey.trim();
  if (!LIMITS.REVIEW_KEY_PATTERN.test(periodKey)) {
    return { ok: false, error: '复盘周期标识无效' };
  }
  const periodLabel = input.periodLabel.trim().slice(0, LIMITS.REVIEW_LABEL_MAX) || periodKey;
  const rating = Math.max(1, Math.min(5, Math.round(input.rating || 4)));

  return {
    ok: true,
    value: {
      periodType: input.periodType === 'weekly' ? 'weekly' : 'daily',
      periodKey,
      periodLabel,
      rating,
      wins: wins.slice(0, LIMITS.REVIEW_WINS_MAX),
      blockers: blockers.slice(0, LIMITS.REVIEW_BLOCKERS_MAX),
      nextFocus: nextFocus.slice(0, LIMITS.REVIEW_NEXT_MAX),
    },
  };
}

export function sanitizeKeyResults(krs: Array<Partial<KeyResultItem>>): KeyResultItem[] {
  return krs
    .filter((kr) => Boolean(kr && typeof kr.title === 'string' && kr.title.trim().length > 0))
    .slice(0, LIMITS.OKR_KR_MAX)
    .map((kr) => {
      const targetRaw = Number(kr.targetValue);
      const targetValue = Number.isFinite(targetRaw) ? Math.max(1, Math.min(1000000, Math.round(targetRaw * 100) / 100)) : 100;
      const currentRaw = Number(kr.currentValue);
      const currentValue = Number.isFinite(currentRaw)
        ? Math.max(0, Math.min(1000000, Math.round(currentRaw * 100) / 100))
        : 0;
      return {
        id: typeof kr.id === 'string' && LIMITS.ID_PATTERN.test(kr.id) ? kr.id.slice(0, 64) : generateSafeId('kr'),
        title: clampString(kr.title!, LIMITS.OKR_KR_TITLE_MAX),
        currentValue,
        targetValue,
        unit: clampString(typeof kr.unit === 'string' ? kr.unit : '%', LIMITS.OKR_KR_UNIT_MAX) || '%',
      };
    });
}

export function validateObjectiveInput(input: {
  title: string;
  cycle: string;
  scope?: ObjectiveScope;
  description?: string;
  status?: ObjectiveStatus;
  keyResults?: Array<Partial<KeyResultItem>>;
}): { ok: true; value: Omit<ObjectiveItem, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: '请输入目标名称（Objective）' };
  }
  if (title.length > LIMITS.OKR_TITLE_MAX) {
    return { ok: false, error: `目标名称不能超过 ${LIMITS.OKR_TITLE_MAX} 个字符` };
  }
  const cycle = input.cycle.trim().slice(0, LIMITS.OKR_CYCLE_MAX);
  if (!cycle) {
    return { ok: false, error: '请输入所属周期，例如 2026 Q4 或 2026 年度' };
  }
  const scope: ObjectiveScope = input.scope === 'annual' ? 'annual' : 'quarterly';
  const validStatuses: ObjectiveStatus[] = ['on_track', 'at_risk', 'completed'];
  const status: ObjectiveStatus = validStatuses.includes(input.status ?? 'on_track')
    ? (input.status ?? 'on_track')
    : 'on_track';
  const keyResults = sanitizeKeyResults(input.keyResults ?? []);

  return {
    ok: true,
    value: {
      title,
      cycle,
      scope,
      description: (input.description ?? '').trim().slice(0, LIMITS.OKR_DESC_MAX),
      status,
      keyResults,
    },
  };
}

export function validateClipInput(input: {
  title: string;
  sourceType?: ClipSourceType;
  sourceUrl?: string;
  sourceName?: string;
  excerpt: string;
  takeaway?: string;
  tags?: string[];
  status?: ClipStatus;
  archivedArticleId?: string;
}): { ok: true; value: Omit<ClipItem, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: '请输入剪藏标题' };
  }
  const excerpt = input.excerpt.trim();
  if (!excerpt) {
    return { ok: false, error: '请输入核心摘录或要点内容' };
  }
  const sourceUrl = (input.sourceUrl ?? '').trim().slice(0, LIMITS.CLIP_URL_MAX);
  if (sourceUrl && !isSafeHttpUrl(sourceUrl)) {
    return { ok: false, error: '来源链接需以 http:// 或 https:// 开头' };
  }
  const validTypes: ClipSourceType[] = ['web', 'book', 'podcast'];
  const sourceType: ClipSourceType = validTypes.includes(input.sourceType ?? 'web')
    ? (input.sourceType ?? 'web')
    : 'web';
  const validStatuses: ClipStatus[] = ['unread', 'distilled', 'archived'];
  const status: ClipStatus = validStatuses.includes(input.status ?? 'unread')
    ? (input.status ?? 'unread')
    : 'unread';

  return {
    ok: true,
    value: {
      title: title.slice(0, LIMITS.CLIP_TITLE_MAX),
      sourceType,
      sourceUrl,
      sourceName: (input.sourceName ?? '').trim().slice(0, LIMITS.CLIP_SOURCE_NAME_MAX),
      excerpt: excerpt.slice(0, LIMITS.CLIP_EXCERPT_MAX),
      takeaway: (input.takeaway ?? '').trim().slice(0, LIMITS.CLIP_TAKEAWAY_MAX),
      tags: sanitizeTags(input.tags ?? []),
      status,
      archivedArticleId: (input.archivedArticleId ?? '').trim().slice(0, 128),
    },
  };
}

export function validateSubscriptionInput(input: {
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
}): { ok: true; value: Omit<SubscriptionItem, 'id' | 'createdAt' | 'updatedAt'> } | { ok: false; error: string } {
  const name = input.name.trim();
  if (!name) {
    return { ok: false, error: '请输入订阅服务名称' };
  }
  if (name.length > LIMITS.SUB_NAME_MAX) {
    return { ok: false, error: `订阅名称不能超过 ${LIMITS.SUB_NAME_MAX} 个字符` };
  }
  const priceNum = Number(input.price);
  if (!Number.isFinite(priceNum) || priceNum < 0 || priceNum > LIMITS.SUB_PRICE_MAX) {
    return { ok: false, error: '请输入有效的订阅金额（0 ~ 100000）' };
  }
  if (!LIMITS.DATE_PATTERN.test(input.nextRenewalDate)) {
    return { ok: false, error: '请选择有效的下次续费日期' };
  }
  const category = (input.category ?? '效率工具').trim().slice(0, LIMITS.SUB_CATEGORY_MAX) || '效率工具';
  const currency: SubscriptionCurrency = input.currency === 'USD' ? 'USD' : 'CNY';
  const billingCycle: BillingCycle = input.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const status: SubscriptionStatus = input.status === 'paused' ? 'paused' : 'active';
  const reminderDays = Math.max(0, Math.min(60, Math.round(input.reminderDays ?? 7)));

  return {
    ok: true,
    value: {
      name,
      category,
      price: Math.round(priceNum * 100) / 100,
      currency,
      billingCycle,
      nextRenewalDate: input.nextRenewalDate,
      reminderDays,
      autoRenew: input.autoRenew ?? true,
      status,
      notes: (input.notes ?? '').trim().slice(0, LIMITS.SUB_NOTES_MAX),
    },
  };
}

export function parseBackupPayload(jsonText: string): { ok: true; data: WorkspaceData; exportedAt: string } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Partial<WorkspaceBackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return { ok: false, error: '备份文件格式无效：缺少核心数据节点' };
    }
    const raw = parsed.data as Partial<WorkspaceData>;
    const nowIso = new Date().toISOString();

    const tasks: TaskItem[] = Array.isArray(raw.tasks)
      ? raw.tasks
          .filter((t): t is TaskItem => Boolean(t && typeof t.title === 'string' && t.title.trim().length > 0))
          .slice(0, 500)
          .map((t) => ({
            id: typeof t.id === 'string' && LIMITS.ID_PATTERN.test(t.id) ? t.id : generateSafeId('task'),
            title: clampString(t.title, LIMITS.TASK_TITLE_MAX),
            description: clampString(typeof t.description === 'string' ? t.description : '', LIMITS.TASK_DESC_MAX),
            status: (['todo', 'in_progress', 'done'].includes(t.status) ? t.status : 'todo') as TaskStatus,
            priority: (['low', 'medium', 'high'].includes(t.priority) ? t.priority : 'medium') as TaskPriority,
            category: clampString(typeof t.category === 'string' ? t.category : '常规', LIMITS.TASK_CATEGORY_MAX) || '常规',
            dueDate: typeof t.dueDate === 'string' && LIMITS.DATE_PATTERN.test(t.dueDate) ? t.dueDate : '',
            objectiveId: typeof t.objectiveId === 'string' ? t.objectiveId.slice(0, 128) : '',
            createdAt: typeof t.createdAt === 'string' ? t.createdAt : nowIso,
            updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : nowIso,
          }))
      : [];

    const events: ScheduleEvent[] = Array.isArray(raw.events)
      ? raw.events
          .filter((e): e is ScheduleEvent => Boolean(e && typeof e.title === 'string' && typeof e.date === 'string' && LIMITS.DATE_PATTERN.test(e.date)))
          .slice(0, 500)
          .map((e) => ({
            id: typeof e.id === 'string' && LIMITS.ID_PATTERN.test(e.id) ? e.id : generateSafeId('evt'),
            title: clampString(e.title, LIMITS.EVENT_TITLE_MAX),
            date: e.date,
            startTime: typeof e.startTime === 'string' && LIMITS.TIME_PATTERN.test(e.startTime) ? e.startTime : '09:00',
            endTime: typeof e.endTime === 'string' && LIMITS.TIME_PATTERN.test(e.endTime) ? e.endTime : '10:00',
            location: clampString(typeof e.location === 'string' ? e.location : '', LIMITS.EVENT_LOCATION_MAX),
            reminderMinutes: typeof e.reminderMinutes === 'number' ? Math.max(0, Math.min(1440, Math.round(e.reminderMinutes))) : 15,
            notes: clampString(typeof e.notes === 'string' ? e.notes : '', LIMITS.EVENT_NOTES_MAX),
            completed: Boolean(e.completed),
            createdAt: typeof e.createdAt === 'string' ? e.createdAt : nowIso,
            updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : nowIso,
          }))
      : [];

    const articles: KnowledgeArticle[] = Array.isArray(raw.articles)
      ? raw.articles
          .filter((a): a is KnowledgeArticle => Boolean(a && typeof a.title === 'string' && a.title.trim().length > 0))
          .slice(0, 300)
          .map((a) => ({
            id: typeof a.id === 'string' && LIMITS.ID_PATTERN.test(a.id) ? a.id : generateSafeId('doc'),
            title: clampString(a.title, LIMITS.ARTICLE_TITLE_MAX),
            folder: clampString(typeof a.folder === 'string' ? a.folder : '未分类', LIMITS.ARTICLE_FOLDER_MAX) || '未分类',
            content: typeof a.content === 'string' ? a.content.slice(0, LIMITS.ARTICLE_CONTENT_MAX) : '',
            tags: Array.isArray(a.tags) ? sanitizeTags(a.tags.filter((x): x is string => typeof x === 'string')) : [],
            pinned: Boolean(a.pinned),
            createdAt: typeof a.createdAt === 'string' ? a.createdAt : nowIso,
            updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : nowIso,
          }))
      : [];

    const notes: QuickNote[] = Array.isArray(raw.notes)
      ? raw.notes
          .filter((n): n is QuickNote => Boolean(n && typeof n.content === 'string' && n.content.trim().length > 0))
          .slice(0, 500)
          .map((n) => ({
            id: typeof n.id === 'string' && LIMITS.ID_PATTERN.test(n.id) ? n.id : generateSafeId('note'),
            title: clampString(typeof n.title === 'string' ? n.title : '', LIMITS.NOTE_TITLE_MAX),
            content: n.content.trim().slice(0, LIMITS.NOTE_CONTENT_MAX),
            pinned: Boolean(n.pinned),
            tone: (['neutral', 'slate', 'warm', 'cool'].includes(n.tone) ? n.tone : 'neutral') as NoteTone,
            createdAt: typeof n.createdAt === 'string' ? n.createdAt : nowIso,
            updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : nowIso,
          }))
      : [];

    const focusSessions = Array.isArray(raw.focusSessions)
      ? raw.focusSessions
          .filter((s) => Boolean(s && typeof s.durationMinutes === 'number'))
          .slice(0, 500)
          .map((s) => ({
            id: typeof s.id === 'string' && LIMITS.ID_PATTERN.test(s.id) ? s.id : generateSafeId('focus'),
            mode: (['focus', 'short_break', 'long_break'].includes(s.mode) ? s.mode : 'focus') as FocusModeType,
            durationMinutes: Math.max(1, Math.min(180, Math.round(s.durationMinutes))),
            taskId: typeof s.taskId === 'string' ? s.taskId.slice(0, 128) : '',
            taskTitle: typeof s.taskTitle === 'string' ? s.taskTitle.slice(0, LIMITS.TASK_TITLE_MAX) : '',
            completedAt: typeof s.completedAt === 'string' ? s.completedAt.slice(0, 40) : nowIso,
            createdAt: typeof s.createdAt === 'string' ? s.createdAt : nowIso,
          }))
      : [];

    const habits: HabitItem[] = Array.isArray(raw.habits)
      ? raw.habits
          .filter((h): h is HabitItem => Boolean(h && typeof h.name === 'string' && h.name.trim().length > 0))
          .slice(0, 100)
          .map((h) => ({
            id: typeof h.id === 'string' && LIMITS.ID_PATTERN.test(h.id) ? h.id : generateSafeId('habit'),
            name: clampString(h.name, LIMITS.HABIT_NAME_MAX),
            targetPerWeek: typeof h.targetPerWeek === 'number' ? Math.max(1, Math.min(7, Math.round(h.targetPerWeek))) : 5,
            completedDates: Array.isArray(h.completedDates)
              ? Array.from(new Set(h.completedDates.filter((d): d is string => typeof d === 'string' && LIMITS.DATE_PATTERN.test(d)))).slice(-LIMITS.HABIT_DATES_MAX)
              : [],
            createdAt: typeof h.createdAt === 'string' ? h.createdAt : nowIso,
            updatedAt: typeof h.updatedAt === 'string' ? h.updatedAt : nowIso,
          }))
      : [];

    const reviews: ReviewEntry[] = Array.isArray(raw.reviews)
      ? raw.reviews
          .filter((r): r is ReviewEntry => Boolean(r && typeof r.periodKey === 'string' && LIMITS.REVIEW_KEY_PATTERN.test(r.periodKey)))
          .slice(0, 365)
          .map((r) => ({
            id: typeof r.id === 'string' && LIMITS.ID_PATTERN.test(r.id) ? r.id : generateSafeId('rev'),
            periodType: r.periodType === 'weekly' ? 'weekly' : 'daily',
            periodKey: r.periodKey,
            periodLabel: clampString(typeof r.periodLabel === 'string' ? r.periodLabel : r.periodKey, LIMITS.REVIEW_LABEL_MAX) || r.periodKey,
            rating: typeof r.rating === 'number' ? Math.max(1, Math.min(5, Math.round(r.rating))) : 4,
            wins: clampString(typeof r.wins === 'string' ? r.wins : '', LIMITS.REVIEW_WINS_MAX),
            blockers: clampString(typeof r.blockers === 'string' ? r.blockers : '', LIMITS.REVIEW_BLOCKERS_MAX),
            nextFocus: clampString(typeof r.nextFocus === 'string' ? r.nextFocus : '', LIMITS.REVIEW_NEXT_MAX),
            createdAt: typeof r.createdAt === 'string' ? r.createdAt : nowIso,
            updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : nowIso,
          }))
      : [];

    const objectives: ObjectiveItem[] = Array.isArray(raw.objectives)
      ? raw.objectives
          .filter((o): o is ObjectiveItem => Boolean(o && typeof o.title === 'string' && o.title.trim().length > 0))
          .slice(0, 60)
          .map((o) => ({
            id: typeof o.id === 'string' && LIMITS.ID_PATTERN.test(o.id) ? o.id : generateSafeId('okr'),
            title: clampString(o.title, LIMITS.OKR_TITLE_MAX),
            cycle: clampString(typeof o.cycle === 'string' ? o.cycle : '2026 Q4', LIMITS.OKR_CYCLE_MAX) || '2026 Q4',
            scope: o.scope === 'annual' ? 'annual' : 'quarterly',
            description: clampString(typeof o.description === 'string' ? o.description : '', LIMITS.OKR_DESC_MAX),
            status: (['on_track', 'at_risk', 'completed'].includes(o.status) ? o.status : 'on_track') as ObjectiveStatus,
            keyResults: Array.isArray(o.keyResults) ? sanitizeKeyResults(o.keyResults) : [],
            createdAt: typeof o.createdAt === 'string' ? o.createdAt : nowIso,
            updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : nowIso,
          }))
      : [];

    const clips: ClipItem[] = Array.isArray(raw.clips)
      ? raw.clips
          .filter((c): c is ClipItem => Boolean(c && typeof c.title === 'string' && c.title.trim().length > 0))
          .slice(0, 300)
          .map((c) => {
            const rawUrl = typeof c.sourceUrl === 'string' ? c.sourceUrl.trim().slice(0, LIMITS.CLIP_URL_MAX) : '';
            return {
              id: typeof c.id === 'string' && LIMITS.ID_PATTERN.test(c.id) ? c.id : generateSafeId('clip'),
              title: clampString(c.title, LIMITS.CLIP_TITLE_MAX),
              sourceType: (['web', 'book', 'podcast'].includes(c.sourceType) ? c.sourceType : 'web') as ClipSourceType,
              sourceUrl: isSafeHttpUrl(rawUrl) ? rawUrl : '',
              sourceName: clampString(typeof c.sourceName === 'string' ? c.sourceName : '', LIMITS.CLIP_SOURCE_NAME_MAX),
              excerpt: clampString(typeof c.excerpt === 'string' ? c.excerpt : c.title, LIMITS.CLIP_EXCERPT_MAX) || c.title,
              takeaway: clampString(typeof c.takeaway === 'string' ? c.takeaway : '', LIMITS.CLIP_TAKEAWAY_MAX),
              tags: Array.isArray(c.tags) ? sanitizeTags(c.tags.filter((x): x is string => typeof x === 'string')) : [],
              status: (['unread', 'distilled', 'archived'].includes(c.status) ? c.status : 'unread') as ClipStatus,
              archivedArticleId: typeof c.archivedArticleId === 'string' ? c.archivedArticleId.slice(0, 128) : '',
              createdAt: typeof c.createdAt === 'string' ? c.createdAt : nowIso,
              updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : nowIso,
            };
          })
      : [];

    const subscriptions: SubscriptionItem[] = Array.isArray(raw.subscriptions)
      ? raw.subscriptions
          .filter((s): s is SubscriptionItem => Boolean(s && typeof s.name === 'string' && s.name.trim().length > 0))
          .slice(0, 120)
          .map((s) => ({
            id: typeof s.id === 'string' && LIMITS.ID_PATTERN.test(s.id) ? s.id : generateSafeId('sub'),
            name: clampString(s.name, LIMITS.SUB_NAME_MAX),
            category: clampString(typeof s.category === 'string' ? s.category : '效率工具', LIMITS.SUB_CATEGORY_MAX) || '效率工具',
            price: typeof s.price === 'number' && Number.isFinite(s.price) ? Math.max(0, Math.min(LIMITS.SUB_PRICE_MAX, Math.round(s.price * 100) / 100)) : 0,
            currency: s.currency === 'USD' ? 'USD' : 'CNY',
            billingCycle: s.billingCycle === 'yearly' ? 'yearly' : 'monthly',
            nextRenewalDate: typeof s.nextRenewalDate === 'string' && LIMITS.DATE_PATTERN.test(s.nextRenewalDate)
              ? s.nextRenewalDate
              : nowIso.slice(0, 10),
            reminderDays: typeof s.reminderDays === 'number' ? Math.max(0, Math.min(60, Math.round(s.reminderDays))) : 7,
            autoRenew: s.autoRenew ?? true,
            status: s.status === 'paused' ? 'paused' : 'active',
            notes: clampString(typeof s.notes === 'string' ? s.notes : '', LIMITS.SUB_NOTES_MAX),
            createdAt: typeof s.createdAt === 'string' ? s.createdAt : nowIso,
            updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : nowIso,
          }))
      : [];

    return {
      ok: true,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : nowIso,
      data: { tasks, events, articles, notes, focusSessions, habits, reviews, objectives, clips, subscriptions },
    };
  } catch {
    return { ok: false, error: '无法解析 JSON 文件，请检查备份文件内容是否完整' };
  }
}
