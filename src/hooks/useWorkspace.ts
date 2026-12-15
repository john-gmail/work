import { useCallback, useEffect, useRef, useState } from 'react';
import { createSeedWorkspace } from '../data/seedWorkspace';
import {
  auth,
  cloudCreateArticle,
  cloudCreateBackupSnapshot,
  cloudCreateClip,
  cloudCreateEvent,
  cloudCreateFocusSession,
  cloudCreateHabit,
  cloudCreateNote,
  cloudCreateObjective,
  cloudCreateReview,
  cloudCreateSubscription,
  cloudCreateTask,
  cloudDeleteDoc,
  cloudUpdateArticle,
  cloudUpdateClip,
  cloudUpdateEvent,
  cloudUpdateHabit,
  cloudUpdateNote,
  cloudUpdateObjective,
  cloudUpdateReview,
  cloudUpdateSubscription,
  cloudUpdateTask,
  ensureUserWorkspace,
  isFirestoreNetworkError,
  onAuthStateChanged,
  pushLocalWorkspaceToCloud,
  signInWithGoogle,
  signOutAccount,
  subscribeUserCollections,
  testConnection,
  type User,
} from '../services/firebase';
import type {
  BackupSnapshot,
  BillingCycle,
  ClipItem,
  ClipSourceType,
  ClipStatus,
  FocusModeType,
  FocusSession,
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
  SyncState,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceData,
} from '../types/workspace';
import {
  LIMITS,
  generateSafeId,
  parseBackupPayload,
  validateArticleInput,
  validateClipInput,
  validateEventInput,
  validateHabitInput,
  validateNoteInput,
  validateObjectiveInput,
  validateReviewInput,
  validateSubscriptionInput,
  validateTaskInput,
} from '../utils/validation';
import { buildBackupPayload, formatDateISO } from '../utils/workspaceLogic';

const STORAGE_KEY = 'fangcun_workspace_v1';
const SNAPSHOTS_KEY = 'fangcun_snapshots_v1';
const THEME_KEY = 'fangcun_theme_v1';

function loadInitialWorkspace(): WorkspaceData {
  if (typeof window === 'undefined') return createSeedWorkspace();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedWorkspace();
    const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
    const seed = createSeedWorkspace();
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : seed.tasks,
      events: Array.isArray(parsed.events) ? parsed.events : seed.events,
      articles: Array.isArray(parsed.articles) ? parsed.articles : seed.articles,
      notes: Array.isArray(parsed.notes) ? parsed.notes : seed.notes,
      focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : seed.focusSessions,
      habits: Array.isArray(parsed.habits) ? parsed.habits : seed.habits,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : seed.reviews,
      objectives: Array.isArray(parsed.objectives) ? parsed.objectives : seed.objectives,
      clips: Array.isArray(parsed.clips) ? parsed.clips : seed.clips,
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : seed.subscriptions,
    };
  } catch {
    return createSeedWorkspace();
  }
}

function loadInitialSnapshots(): BackupSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BackupSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

export function useWorkspace() {
  const [data, setData] = useState<WorkspaceData>(loadInitialWorkspace);
  const [localSnapshots, setLocalSnapshots] = useState<BackupSnapshot[]>(loadInitialSnapshots);
  const [cloudSnapshots, setCloudSnapshots] = useState<BackupSnapshot[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncRetryNonce, setSyncRetryNonce] = useState(0);

  const dataRef = useRef(data);
  dataRef.current = data;

  const formatFriendlySyncError = useCallback((err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    if (isFirestoreNetworkError(err)) {
      return '当前网络暂时无法连接云端数据库，数据已自动保存在本地，网络恢复后将自动重连。';
    }
    if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
      return '已取消 Google 登录。';
    }
    return raw || '云端同步暂时受限，已保留本地数据。';
  }, []);

  // Apply theme to documentElement atomically without button-vs-card transition lag
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('no-theme-transition');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove('no-theme-transition');
      });
    });
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
    return () => window.cancelAnimationFrame(raf);
  }, [theme]);

  // Persist workspace to localStorage whenever data changes
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [data]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(localSnapshots));
    } catch {
      // Ignore storage quota errors
    }
  }, [localSnapshots]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setSyncState('local');
        setSyncError(null);
      }
    });
    return unsub;
  }, []);

  // Auto-retry cloud sync when the browser comes back online
  useEffect(() => {
    const handleOnline = () => {
      if (user) {
        setSyncRetryNonce((n) => n + 1);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user]);

  // Firestore real-time subscription when signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    let active = true;
    let unsubscribe: (() => void) | null = null;

    setSyncState('syncing');
    setSyncError(null);

    void testConnection()
      .then((reachable) => {
        if (!active) return Promise.reject(new Error('__aborted__'));
        if (!reachable) {
          throw new Error('the client is offline');
        }
        return ensureUserWorkspace(user, theme);
      })
      .then(() => {
        if (!active) return;
        const received = {
          tasks: false,
          events: false,
          articles: false,
          notes: false,
          focusSessions: false,
          habits: false,
        };
        const markSynced = () => {
          if (
            received.tasks &&
            received.events &&
            received.articles &&
            received.notes &&
            received.focusSessions &&
            received.habits
          ) {
            setSyncState('synced');
            setLastSyncedAt(new Date().toISOString());
          }
        };

        unsubscribe = subscribeUserCollections(uid, {
          onTasks: (tasks) => {
            received.tasks = true;
            setData((prev) => ({ ...prev, tasks }));
            markSynced();
          },
          onEvents: (events) => {
            received.events = true;
            setData((prev) => ({ ...prev, events }));
            markSynced();
          },
          onArticles: (articles) => {
            received.articles = true;
            setData((prev) => ({ ...prev, articles }));
            markSynced();
          },
          onNotes: (notes) => {
            received.notes = true;
            setData((prev) => ({ ...prev, notes }));
            markSynced();
          },
          onFocusSessions: (focusSessions) => {
            received.focusSessions = true;
            setData((prev) => ({ ...prev, focusSessions }));
            markSynced();
          },
          onHabits: (habits) => {
            received.habits = true;
            setData((prev) => ({ ...prev, habits }));
            markSynced();
          },
          onReviews: (reviews) => {
            setData((prev) => ({ ...prev, reviews }));
          },
          onObjectives: (objectives) => {
            setData((prev) => ({ ...prev, objectives }));
          },
          onClips: (clips) => {
            setData((prev) => ({ ...prev, clips }));
          },
          onSubscriptions: (subscriptions) => {
            setData((prev) => ({ ...prev, subscriptions }));
          },
          onBackups: (backups) => {
            setCloudSnapshots(backups);
          },
          onError: (err) => {
            setSyncState('error');
            setSyncError(formatFriendlySyncError(err));
          },
        });
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof Error && err.message === '__aborted__') return;
        setSyncState('error');
        setSyncError(formatFriendlySyncError(err));
      });

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [authReady, uid, syncRetryNonce, formatFriendlySyncError]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Auth actions
  const handleSignIn = useCallback(async () => {
    setSyncError(null);
    setSyncState('syncing');
    try {
      await signInWithGoogle();
    } catch (err) {
      setSyncState('local');
      setSyncError(formatFriendlySyncError(err));
    }
  }, [formatFriendlySyncError]);

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
    setCloudSnapshots([]);
    setSyncState('local');
  }, []);

  const syncLocalToCloud = useCallback(async (): Promise<{ ok: boolean; count: number; error?: string }> => {
    if (!uid || !user) return { ok: false, count: 0, error: '请先登录云端账号' };
    setSyncState('syncing');
    setSyncError(null);
    try {
      await ensureUserWorkspace(user, theme);
      const count = await pushLocalWorkspaceToCloud(uid, dataRef.current);
      setSyncState('synced');
      setLastSyncedAt(new Date().toISOString());
      return { ok: true, count };
    } catch (err) {
      const msg = formatFriendlySyncError(err);
      setSyncState('error');
      setSyncError(msg);
      return { ok: false, count: 0, error: msg };
    }
  }, [uid, user, theme, formatFriendlySyncError]);

  // ---------------------------------------------------------------------------
  // Task CRUD
  // ---------------------------------------------------------------------------
  const addTask = useCallback(
    (input: {
      title: string;
      description?: string;
      category?: string;
      dueDate?: string;
      priority?: TaskPriority;
      status?: TaskStatus;
      objectiveId?: string;
    }) => {
      const validated = validateTaskInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: TaskItem = {
        id: generateSafeId('task'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, tasks: [item, ...prev.tasks] }));
      if (uid) {
        void cloudCreateTask(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateTask = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<TaskItem, 'title' | 'description' | 'status' | 'priority' | 'category' | 'dueDate' | 'objectiveId'>
      >,
    ) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now } : t)),
      }));
      if (uid) {
        void cloudUpdateTask(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteTask = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'tasks', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Schedule Event CRUD
  // ---------------------------------------------------------------------------
  const addEvent = useCallback(
    (input: {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      location?: string;
      reminderMinutes?: number;
      notes?: string;
    }) => {
      const validated = validateEventInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: ScheduleEvent = {
        id: generateSafeId('evt'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, events: [...prev.events, item] }));
      if (uid) {
        void cloudCreateEvent(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateEvent = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<ScheduleEvent, 'title' | 'date' | 'startTime' | 'endTime' | 'location' | 'reminderMinutes' | 'notes' | 'completed'>
      >,
    ) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now } : e)),
      }));
      if (uid) {
        void cloudUpdateEvent(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteEvent = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'events', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Knowledge Base CRUD
  // ---------------------------------------------------------------------------
  const addArticle = useCallback(
    (input: { title: string; folder: string; content: string; tags: string[]; pinned?: boolean }) => {
      const validated = validateArticleInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: KnowledgeArticle = {
        id: generateSafeId('doc'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, articles: [item, ...prev.articles] }));
      if (uid) {
        void cloudCreateArticle(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateArticle = useCallback(
    (
      id: string,
      patch: Partial<Pick<KnowledgeArticle, 'title' | 'folder' | 'content' | 'tags' | 'pinned'>>,
    ) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        articles: prev.articles.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: now } : a)),
      }));
      if (uid) {
        void cloudUpdateArticle(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteArticle = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, articles: prev.articles.filter((a) => a.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'articles', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Quick Notes CRUD
  // ---------------------------------------------------------------------------
  const addNote = useCallback(
    (input: { title?: string; content: string; tone?: NoteTone; pinned?: boolean }) => {
      const validated = validateNoteInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: QuickNote = {
        id: generateSafeId('note'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, notes: [item, ...prev.notes] }));
      if (uid) {
        void cloudCreateNote(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateNote = useCallback(
    (id: string, patch: Partial<Pick<QuickNote, 'title' | 'content' | 'pinned' | 'tone'>>) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now } : n)),
      }));
      if (uid) {
        void cloudUpdateNote(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteNote = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'notes', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Focus Sessions
  // ---------------------------------------------------------------------------
  const logFocusSession = useCallback(
    (input: { mode: FocusModeType; durationMinutes: number; taskId?: string; taskTitle?: string }) => {
      const now = new Date().toISOString();
      const item: FocusSession = {
        id: generateSafeId('focus'),
        mode: input.mode,
        durationMinutes: Math.max(1, Math.min(180, Math.round(input.durationMinutes))),
        taskId: (input.taskId ?? '').slice(0, 128),
        taskTitle: (input.taskTitle ?? '').slice(0, LIMITS.TASK_TITLE_MAX),
        completedAt: now,
        createdAt: now,
      };
      setData((prev) => ({ ...prev, focusSessions: [item, ...prev.focusSessions] }));
      if (uid) {
        void cloudCreateFocusSession(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return item;
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Daily Habits
  // ---------------------------------------------------------------------------
  const addHabit = useCallback(
    (input: { name: string; targetPerWeek?: number }) => {
      const validated = validateHabitInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: HabitItem = {
        id: generateSafeId('habit'),
        ...validated.value,
        completedDates: [],
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, habits: [...prev.habits, item] }));
      if (uid) {
        void cloudCreateHabit(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const toggleHabitToday = useCallback(
    (id: string, dateIso = formatDateISO(new Date())) => {
      const now = new Date().toISOString();
      let updatedDates: string[] | null = null;
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== id) return h;
          const exists = h.completedDates.includes(dateIso);
          const nextDates = exists
            ? h.completedDates.filter((d) => d !== dateIso)
            : [...h.completedDates, dateIso].slice(-LIMITS.HABIT_DATES_MAX);
          updatedDates = nextDates;
          return { ...h, completedDates: nextDates, updatedAt: now };
        }),
      }));
      if (uid && updatedDates) {
        void cloudUpdateHabit(uid, id, { completedDates: updatedDates }).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteHabit = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'habits', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Daily & Weekly Quick Reviews
  // ---------------------------------------------------------------------------
  const saveReview = useCallback(
    (input: {
      periodType: ReviewPeriodType;
      periodKey: string;
      periodLabel: string;
      rating: number;
      wins: string;
      blockers?: string;
      nextFocus?: string;
    }): { ok: true; item: ReviewEntry } | { ok: false; error: string } => {
      const validated = validateReviewInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const existing = dataRef.current.reviews.find(
        (r) => r.periodType === validated.value.periodType && r.periodKey === validated.value.periodKey,
      );

      if (existing) {
        const updated: ReviewEntry = {
          ...existing,
          ...validated.value,
          updatedAt: now,
        };
        setData((prev) => ({
          ...prev,
          reviews: prev.reviews.map((r) => (r.id === existing.id ? updated : r)),
        }));
        if (uid) {
          void cloudUpdateReview(uid, existing.id, {
            periodLabel: updated.periodLabel,
            rating: updated.rating,
            wins: updated.wins,
            blockers: updated.blockers,
            nextFocus: updated.nextFocus,
          }).catch((e) => setSyncError(formatFriendlySyncError(e)));
        }
        return { ok: true, item: updated };
      }

      const created: ReviewEntry = {
        id: generateSafeId('rev'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, reviews: [created, ...prev.reviews] }));
      if (uid) {
        void cloudCreateReview(uid, created).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true, item: created };
    },
    [uid],
  );

  const deleteReview = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, reviews: prev.reviews.filter((r) => r.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'reviews', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // OKR Objectives CRUD
  // ---------------------------------------------------------------------------
  const addObjective = useCallback(
    (input: {
      title: string;
      cycle: string;
      scope?: ObjectiveScope;
      description?: string;
      status?: ObjectiveStatus;
      keyResults?: Array<Partial<KeyResultItem>>;
    }) => {
      const validated = validateObjectiveInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: ObjectiveItem = {
        id: generateSafeId('okr'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, objectives: [item, ...prev.objectives] }));
      if (uid) {
        void cloudCreateObjective(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateObjective = useCallback(
    (
      id: string,
      patch: Partial<Pick<ObjectiveItem, 'title' | 'cycle' | 'scope' | 'description' | 'status' | 'keyResults'>>,
    ) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        objectives: prev.objectives.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: now } : o)),
      }));
      if (uid) {
        void cloudUpdateObjective(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteObjective = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        objectives: prev.objectives.filter((o) => o.id !== id),
        tasks: prev.tasks.map((t) => (t.objectiveId === id ? { ...t, objectiveId: '' } : t)),
      }));
      if (uid) {
        void cloudDeleteDoc(uid, 'objectives', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Read-Later & Clipping Inbox CRUD
  // ---------------------------------------------------------------------------
  const addClip = useCallback(
    (input: {
      title: string;
      sourceType?: ClipSourceType;
      sourceUrl?: string;
      sourceName?: string;
      excerpt: string;
      takeaway?: string;
      tags?: string[];
      status?: ClipStatus;
    }) => {
      const validated = validateClipInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: ClipItem = {
        id: generateSafeId('clip'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, clips: [item, ...prev.clips] }));
      if (uid) {
        void cloudCreateClip(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateClip = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          ClipItem,
          | 'title'
          | 'sourceType'
          | 'sourceUrl'
          | 'sourceName'
          | 'excerpt'
          | 'takeaway'
          | 'tags'
          | 'status'
          | 'archivedArticleId'
        >
      >,
    ) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: now } : c)),
      }));
      if (uid) {
        void cloudUpdateClip(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteClip = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, clips: prev.clips.filter((c) => c.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'clips', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Subscriptions CRUD
  // ---------------------------------------------------------------------------
  const addSubscription = useCallback(
    (input: {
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
    }) => {
      const validated = validateSubscriptionInput(input);
      if (!validated.ok) return validated;
      const now = new Date().toISOString();
      const item: SubscriptionItem = {
        id: generateSafeId('sub'),
        ...validated.value,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({ ...prev, subscriptions: [item, ...prev.subscriptions] }));
      if (uid) {
        void cloudCreateSubscription(uid, item).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return { ok: true as const, item };
    },
    [uid],
  );

  const updateSubscription = useCallback(
    (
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
    ) => {
      const now = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: now } : s)),
      }));
      if (uid) {
        void cloudUpdateSubscription(uid, id, patch).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  const deleteSubscription = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, subscriptions: prev.subscriptions.filter((s) => s.id !== id) }));
      if (uid) {
        void cloudDeleteDoc(uid, 'subscriptions', id).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
    },
    [uid],
  );

  // ---------------------------------------------------------------------------
  // Snapshots & Portable Backup / Restore
  // ---------------------------------------------------------------------------
  const createSnapshot = useCallback(
    (labelInput?: string) => {
      const current = dataRef.current;
      const payloadJson = JSON.stringify(buildBackupPayload(current));
      const now = new Date().toISOString();
      const label = (labelInput?.trim() || `自动快照 ${now.slice(0, 16).replace('T', ' ')}`).slice(
        0,
        LIMITS.BACKUP_LABEL_MAX,
      );
      const summary = `${current.tasks.length} 任务 · ${current.objectives.length} OKR · ${current.clips.length} 剪藏 · ${current.subscriptions.length} 订阅`;
      const snap: BackupSnapshot = {
        id: generateSafeId('snap'),
        label,
        summary,
        payloadSize: payloadJson.length,
        createdAt: now,
        data: current,
      };
      setLocalSnapshots((prev) => [snap, ...prev].slice(0, 12));
      if (uid) {
        void cloudCreateBackupSnapshot(uid, snap).catch((e) => setSyncError(formatFriendlySyncError(e)));
      }
      return snap;
    },
    [uid],
  );

  const restoreSnapshot = useCallback(
    (snapshotId: string): { ok: boolean; error?: string } => {
      const found = localSnapshots.find((s) => s.id === snapshotId);
      if (!found || !found.data) {
        return { ok: false, error: '该快照不包含本地可还原数据体' };
      }
      setData(found.data);
      return { ok: true };
    },
    [localSnapshots],
  );

  const deleteSnapshot = useCallback(
    (snapshotId: string) => {
      setLocalSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
      if (uid) {
        void cloudDeleteDoc(uid, 'backups', snapshotId).catch(() => {});
      }
    },
    [uid],
  );

  const importBackupJson = useCallback((jsonText: string): { ok: boolean; error?: string } => {
    const parsed = parseBackupPayload(jsonText);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    setData(parsed.data);
    return { ok: true };
  }, []);

  const resetToDemoData = useCallback(() => {
    setData(createSeedWorkspace());
  }, []);

  return {
    data,
    theme,
    toggleTheme,
    user,
    authReady,
    syncState,
    lastSyncedAt,
    syncError,
    localSnapshots,
    cloudSnapshots,
    handleSignIn,
    handleSignOut,
    syncLocalToCloud,
    addTask,
    updateTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    addArticle,
    updateArticle,
    deleteArticle,
    addNote,
    updateNote,
    deleteNote,
    logFocusSession,
    addHabit,
    toggleHabitToday,
    deleteHabit,
    saveReview,
    deleteReview,
    addObjective,
    updateObjective,
    deleteObjective,
    addClip,
    updateClip,
    deleteClip,
    addSubscription,
    updateSubscription,
    deleteSubscription,
    createSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    importBackupJson,
    resetToDemoData,
  };
}
