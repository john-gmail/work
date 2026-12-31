export type WorkspaceSpace = 'today' | 'plan' | 'focus' | 'library' | 'insights' | 'sync';

export type NavSection =
  | 'overview'
  | 'okr'
  | 'tasks'
  | 'schedule'
  | 'inbox'
  | 'knowledge'
  | 'notes'
  | 'focus'
  | 'reviews'
  | 'energy'
  | 'finance'
  | 'sync';

export type ReviewPeriodType = 'daily' | 'weekly';
export type ObjectiveScope = 'quarterly' | 'annual';
export type ObjectiveStatus = 'on_track' | 'at_risk' | 'completed';
export type ClipSourceType = 'web' | 'book' | 'podcast';
export type ClipStatus = 'unread' | 'distilled' | 'archived';
export type SubscriptionCurrency = 'CNY' | 'USD';
export type BillingCycle = 'monthly' | 'yearly';
export type SubscriptionStatus = 'active' | 'paused';

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type NoteTone = 'neutral' | 'slate' | 'warm' | 'cool';
export type FocusModeType = 'focus' | 'short_break' | 'long_break';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  dueDate: string; // YYYY-MM-DD or ''
  objectiveId?: string; // Optional linked ObjectiveItem.id ('' when unlinked)
  createdAt: string;
  updatedAt: string;
}

export interface KeyResultItem {
  id: string;
  title: string;
  currentValue: number;
  targetValue: number;
  unit: string;
}

export interface ObjectiveItem {
  id: string;
  title: string;
  cycle: string; // e.g. '2026 Q4', '2026 年度'
  scope: ObjectiveScope;
  description: string;
  status: ObjectiveStatus;
  keyResults: KeyResultItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ClipItem {
  id: string;
  title: string;
  sourceType: ClipSourceType;
  sourceUrl: string;
  sourceName: string;
  excerpt: string;
  takeaway: string;
  tags: string[];
  status: ClipStatus;
  archivedArticleId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  category: string;
  price: number;
  currency: SubscriptionCurrency;
  billingCycle: BillingCycle;
  nextRenewalDate: string; // YYYY-MM-DD
  reminderDays: number;
  autoRenew: boolean;
  status: SubscriptionStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location: string;
  reminderMinutes: number; // 0, 5, 15, 30, 60
  notes: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  folder: string;
  content: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  tone: NoteTone;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  mode: FocusModeType;
  durationMinutes: number;
  taskId: string;
  taskTitle: string;
  completedAt: string;
  createdAt: string;
}

export interface HabitItem {
  id: string;
  name: string;
  targetPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: string;
  updatedAt: string;
}

export interface BackupSnapshot {
  id: string;
  label: string;
  summary: string;
  payloadSize: number;
  createdAt: string;
  data?: WorkspaceData;
}

export interface ReviewEntry {
  id: string;
  periodType: ReviewPeriodType;
  periodKey: string; // YYYY-MM-DD for daily, YYYY-Www for weekly
  periodLabel: string;
  rating: number; // 1..5
  wins: string;
  blockers: string;
  nextFocus: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceData {
  tasks: TaskItem[];
  events: ScheduleEvent[];
  articles: KnowledgeArticle[];
  notes: QuickNote[];
  focusSessions: FocusSession[];
  habits: HabitItem[];
  reviews: ReviewEntry[];
  objectives: ObjectiveItem[];
  clips: ClipItem[];
  subscriptions: SubscriptionItem[];
}

export interface WorkspaceBackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  data: WorkspaceData;
}

export type SyncState = 'local' | 'syncing' | 'synced' | 'error';
