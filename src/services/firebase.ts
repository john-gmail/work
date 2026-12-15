import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  BackupSnapshot,
  ClipItem,
  FocusSession,
  HabitItem,
  KeyResultItem,
  KnowledgeArticle,
  ObjectiveItem,
  QuickNote,
  ReviewEntry,
  ScheduleEvent,
  SubscriptionItem,
  TaskItem,
  WorkspaceData,
} from '../types/workspace';
import { LIMITS } from '../utils/validation';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isFirestoreNetworkError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const combined = `${code} ${raw}`.toLowerCase();
  return (
    combined.includes('unavailable') ||
    combined.includes('the client is offline') ||
    combined.includes('network-request-failed') ||
    combined.includes('could not reach cloud firestore backend') ||
    combined.includes('failed to fetch')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  if (isFirestoreNetworkError(error)) {
    console.warn('Firestore Network Unavailable:', path, errInfo.error);
  } else {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

// Connectivity validation invoked when cloud sync is active and browser is online
export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isFirestoreNetworkError(error)) {
      console.warn('Firestore backend currently unreachable; operating in local offline mode.');
      return false;
    }
    // Permission denied on test/connection confirms the backend IS reachable
    return true;
  }
}

export { onAuthStateChanged };
export type { User };

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await ensureUserWorkspace(result.user);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function timestampToIso(ts: unknown): string {
  if (ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export async function ensureUserWorkspace(user: User, theme: 'light' | 'dark' = 'light'): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      await setDoc(doc(db, 'users', uid), {
        ownerId: uid,
        displayName: (user.displayName || '工作台用户').slice(0, 80),
        theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (user.email) {
      const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      if (!privSnap.exists()) {
        await setDoc(doc(db, 'users', uid, 'private', 'info'), {
          ownerId: uid,
          email: user.email.slice(0, 160),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export function subscribeUserCollections(
  uid: string,
  callbacks: {
    onTasks: (items: TaskItem[]) => void;
    onEvents: (items: ScheduleEvent[]) => void;
    onArticles: (items: KnowledgeArticle[]) => void;
    onNotes: (items: QuickNote[]) => void;
    onFocusSessions: (items: FocusSession[]) => void;
    onHabits: (items: HabitItem[]) => void;
    onReviews: (items: ReviewEntry[]) => void;
    onObjectives: (items: ObjectiveItem[]) => void;
    onClips: (items: ClipItem[]) => void;
    onSubscriptions: (items: SubscriptionItem[]) => void;
    onBackups: (items: BackupSnapshot[]) => void;
    onError: (err: Error) => void;
  },
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  const attach = <T>(
    colName: string,
    maxDocs: number,
    mapper: (id: string, data: Record<string, unknown>) => T,
    deliver: (items: T[]) => void,
  ) => {
    const colPath = `users/${uid}/${colName}`;
    const q = query(collection(db, colPath), where('ownerId', '==', uid), limit(maxDocs));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => mapper(d.id, d.data() as Record<string, unknown>));
        deliver(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          callbacks.onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      },
    );
    unsubs.push(unsub);
  };

  attach<TaskItem>(
    'tasks',
    200,
    (id, d) => ({
      id,
      title: String(d.title ?? ''),
      description: String(d.description ?? ''),
      status: (d.status as TaskItem['status']) ?? 'todo',
      priority: (d.priority as TaskItem['priority']) ?? 'medium',
      category: String(d.category ?? '常规'),
      dueDate: String(d.dueDate ?? ''),
      objectiveId: typeof d.objectiveId === 'string' ? d.objectiveId : '',
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onTasks,
  );

  attach<ScheduleEvent>(
    'events',
    200,
    (id, d) => ({
      id,
      title: String(d.title ?? ''),
      date: String(d.date ?? ''),
      startTime: String(d.startTime ?? '09:00'),
      endTime: String(d.endTime ?? '10:00'),
      location: String(d.location ?? ''),
      reminderMinutes: Number(d.reminderMinutes ?? 15),
      notes: String(d.notes ?? ''),
      completed: Boolean(d.completed),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onEvents,
  );

  attach<KnowledgeArticle>(
    'articles',
    120,
    (id, d) => ({
      id,
      title: String(d.title ?? ''),
      folder: String(d.folder ?? '未分类'),
      content: String(d.content ?? ''),
      tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
      pinned: Boolean(d.pinned),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onArticles,
  );

  attach<QuickNote>(
    'notes',
    150,
    (id, d) => ({
      id,
      title: String(d.title ?? ''),
      content: String(d.content ?? ''),
      pinned: Boolean(d.pinned),
      tone: (d.tone as QuickNote['tone']) ?? 'neutral',
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onNotes,
  );

  attach<FocusSession>(
    'focusSessions',
    150,
    (id, d) => ({
      id,
      mode: (d.mode as FocusSession['mode']) ?? 'focus',
      durationMinutes: Number(d.durationMinutes ?? 25),
      taskId: String(d.taskId ?? ''),
      taskTitle: String(d.taskTitle ?? ''),
      completedAt: String(d.completedAt ?? ''),
      createdAt: timestampToIso(d.createdAt),
    }),
    callbacks.onFocusSessions,
  );

  attach<HabitItem>(
    'habits',
    50,
    (id, d) => ({
      id,
      name: String(d.name ?? ''),
      targetPerWeek: Number(d.targetPerWeek ?? 5),
      completedDates: Array.isArray(d.completedDates) ? (d.completedDates as string[]) : [],
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onHabits,
  );

  attach<ReviewEntry>(
    'reviews',
    120,
    (id, d) => ({
      id,
      periodType: (d.periodType as ReviewEntry['periodType']) ?? 'daily',
      periodKey: String(d.periodKey ?? ''),
      periodLabel: String(d.periodLabel ?? ''),
      rating: Number(d.rating ?? 4),
      wins: String(d.wins ?? ''),
      blockers: String(d.blockers ?? ''),
      nextFocus: String(d.nextFocus ?? ''),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onReviews,
  );

  attach<ObjectiveItem>(
    'objectives',
    60,
    (id, d) => ({
      id,
      title: String(d.title ?? ''),
      cycle: String(d.cycle ?? '2026 Q4'),
      scope: (d.scope as ObjectiveItem['scope']) ?? 'quarterly',
      description: String(d.description ?? ''),
      status: (d.status as ObjectiveItem['status']) ?? 'on_track',
      keyResults: Array.isArray(d.keyResults) ? (d.keyResults as KeyResultItem[]) : [],
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onObjectives,
  );

  attach<ClipItem>(
    'clips',
    200,
    (id, d) => ({
      id,
      title: String(d.title ?? ''),
      sourceType: (d.sourceType as ClipItem['sourceType']) ?? 'web',
      sourceUrl: String(d.sourceUrl ?? ''),
      sourceName: String(d.sourceName ?? ''),
      excerpt: String(d.excerpt ?? ''),
      takeaway: String(d.takeaway ?? ''),
      tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
      status: (d.status as ClipItem['status']) ?? 'unread',
      archivedArticleId: String(d.archivedArticleId ?? ''),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onClips,
  );

  attach<SubscriptionItem>(
    'subscriptions',
    100,
    (id, d) => ({
      id,
      name: String(d.name ?? ''),
      category: String(d.category ?? '效率工具'),
      price: Number(d.price ?? 0),
      currency: (d.currency as SubscriptionItem['currency']) ?? 'CNY',
      billingCycle: (d.billingCycle as SubscriptionItem['billingCycle']) ?? 'monthly',
      nextRenewalDate: String(d.nextRenewalDate ?? ''),
      reminderDays: Number(d.reminderDays ?? 7),
      autoRenew: Boolean(d.autoRenew),
      status: (d.status as SubscriptionItem['status']) ?? 'active',
      notes: String(d.notes ?? ''),
      createdAt: timestampToIso(d.createdAt),
      updatedAt: timestampToIso(d.updatedAt),
    }),
    callbacks.onSubscriptions,
  );

  attach<BackupSnapshot>(
    'backups',
    30,
    (id, d) => ({
      id,
      label: String(d.label ?? ''),
      summary: String(d.summary ?? ''),
      payloadSize: Number(d.payloadSize ?? 0),
      createdAt: timestampToIso(d.createdAt),
    }),
    callbacks.onBackups,
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// -----------------------------------------------------------------------------
// Cloud CRUD Helpers (Strictly synchronized with firestore.rules blueprints)
// -----------------------------------------------------------------------------

export async function cloudCreateTask(uid: string, item: TaskItem): Promise<void> {
  const path = `users/${uid}/tasks/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', item.id), {
      ownerId: uid,
      title: item.title.slice(0, LIMITS.TASK_TITLE_MAX),
      description: item.description.slice(0, LIMITS.TASK_DESC_MAX),
      status: item.status,
      priority: item.priority,
      category: item.category.slice(0, LIMITS.TASK_CATEGORY_MAX),
      dueDate: item.dueDate.slice(0, 20),
      objectiveId: (item.objectiveId ?? '').slice(0, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateTask(
  uid: string,
  taskId: string,
  patch: Partial<Pick<TaskItem, 'title' | 'description' | 'status' | 'priority' | 'category' | 'dueDate' | 'objectiveId'>>,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteDoc(uid: string, subcollection: string, docId: string): Promise<void> {
  const path = `users/${uid}/${subcollection}/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, subcollection, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudCreateEvent(uid: string, item: ScheduleEvent): Promise<void> {
  const path = `users/${uid}/events/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'events', item.id), {
      ownerId: uid,
      title: item.title.slice(0, LIMITS.EVENT_TITLE_MAX),
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      location: item.location.slice(0, LIMITS.EVENT_LOCATION_MAX),
      reminderMinutes: Math.round(item.reminderMinutes),
      notes: item.notes.slice(0, LIMITS.EVENT_NOTES_MAX),
      completed: item.completed,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateEvent(
  uid: string,
  eventId: string,
  patch: Partial<Pick<ScheduleEvent, 'title' | 'date' | 'startTime' | 'endTime' | 'location' | 'reminderMinutes' | 'notes' | 'completed'>>,
): Promise<void> {
  const path = `users/${uid}/events/${eventId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'events', eventId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateArticle(uid: string, item: KnowledgeArticle): Promise<void> {
  const path = `users/${uid}/articles/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'articles', item.id), {
      ownerId: uid,
      title: item.title.slice(0, LIMITS.ARTICLE_TITLE_MAX),
      folder: item.folder.slice(0, LIMITS.ARTICLE_FOLDER_MAX),
      content: item.content.slice(0, LIMITS.ARTICLE_CONTENT_MAX),
      tags: item.tags.slice(0, LIMITS.ARTICLE_TAGS_MAX),
      pinned: item.pinned,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateArticle(
  uid: string,
  articleId: string,
  patch: Partial<Pick<KnowledgeArticle, 'title' | 'folder' | 'content' | 'tags' | 'pinned'>>,
): Promise<void> {
  const path = `users/${uid}/articles/${articleId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'articles', articleId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateNote(uid: string, item: QuickNote): Promise<void> {
  const path = `users/${uid}/notes/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notes', item.id), {
      ownerId: uid,
      title: item.title.slice(0, LIMITS.NOTE_TITLE_MAX),
      content: item.content.slice(0, LIMITS.NOTE_CONTENT_MAX),
      pinned: item.pinned,
      tone: item.tone,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateNote(
  uid: string,
  noteId: string,
  patch: Partial<Pick<QuickNote, 'title' | 'content' | 'pinned' | 'tone'>>,
): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateFocusSession(uid: string, item: FocusSession): Promise<void> {
  const path = `users/${uid}/focusSessions/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'focusSessions', item.id), {
      ownerId: uid,
      mode: item.mode,
      durationMinutes: Math.round(item.durationMinutes),
      taskId: item.taskId.slice(0, 128),
      taskTitle: item.taskTitle.slice(0, LIMITS.TASK_TITLE_MAX),
      completedAt: item.completedAt.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudCreateHabit(uid: string, item: HabitItem): Promise<void> {
  const path = `users/${uid}/habits/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'habits', item.id), {
      ownerId: uid,
      name: item.name.slice(0, LIMITS.HABIT_NAME_MAX),
      targetPerWeek: Math.round(item.targetPerWeek),
      completedDates: item.completedDates.slice(-LIMITS.HABIT_DATES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateHabit(
  uid: string,
  habitId: string,
  patch: Partial<Pick<HabitItem, 'name' | 'targetPerWeek' | 'completedDates'>>,
): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateBackupSnapshot(uid: string, snap: BackupSnapshot): Promise<void> {
  const path = `users/${uid}/backups/${snap.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'backups', snap.id), {
      ownerId: uid,
      label: snap.label.slice(0, LIMITS.BACKUP_LABEL_MAX),
      summary: snap.summary.slice(0, LIMITS.BACKUP_SUMMARY_MAX),
      payloadSize: Math.round(snap.payloadSize),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudCreateReview(uid: string, item: ReviewEntry): Promise<void> {
  const path = `users/${uid}/reviews/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'reviews', item.id), {
      ownerId: uid,
      periodType: item.periodType,
      periodKey: item.periodKey,
      periodLabel: item.periodLabel.slice(0, LIMITS.REVIEW_LABEL_MAX),
      rating: Math.max(1, Math.min(5, Math.round(item.rating))),
      wins: item.wins.slice(0, LIMITS.REVIEW_WINS_MAX),
      blockers: item.blockers.slice(0, LIMITS.REVIEW_BLOCKERS_MAX),
      nextFocus: item.nextFocus.slice(0, LIMITS.REVIEW_NEXT_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateReview(
  uid: string,
  reviewId: string,
  patch: Pick<ReviewEntry, 'periodLabel' | 'rating' | 'wins' | 'blockers' | 'nextFocus'>,
): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reviews', reviewId), {
      periodLabel: patch.periodLabel.slice(0, LIMITS.REVIEW_LABEL_MAX),
      rating: Math.max(1, Math.min(5, Math.round(patch.rating))),
      wins: patch.wins.slice(0, LIMITS.REVIEW_WINS_MAX),
      blockers: patch.blockers.slice(0, LIMITS.REVIEW_BLOCKERS_MAX),
      nextFocus: patch.nextFocus.slice(0, LIMITS.REVIEW_NEXT_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateObjective(uid: string, item: ObjectiveItem): Promise<void> {
  const path = `users/${uid}/objectives/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'objectives', item.id), {
      ownerId: uid,
      title: item.title.slice(0, LIMITS.OKR_TITLE_MAX),
      cycle: item.cycle.slice(0, LIMITS.OKR_CYCLE_MAX),
      scope: item.scope,
      description: item.description.slice(0, LIMITS.OKR_DESC_MAX),
      status: item.status,
      keyResults: item.keyResults.slice(0, LIMITS.OKR_KR_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateObjective(
  uid: string,
  objectiveId: string,
  patch: Partial<Pick<ObjectiveItem, 'title' | 'cycle' | 'scope' | 'description' | 'status' | 'keyResults'>>,
): Promise<void> {
  const path = `users/${uid}/objectives/${objectiveId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'objectives', objectiveId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateClip(uid: string, item: ClipItem): Promise<void> {
  const path = `users/${uid}/clips/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'clips', item.id), {
      ownerId: uid,
      title: item.title.slice(0, LIMITS.CLIP_TITLE_MAX),
      sourceType: item.sourceType,
      sourceUrl: item.sourceUrl.slice(0, LIMITS.CLIP_URL_MAX),
      sourceName: item.sourceName.slice(0, LIMITS.CLIP_SOURCE_NAME_MAX),
      excerpt: item.excerpt.slice(0, LIMITS.CLIP_EXCERPT_MAX),
      takeaway: item.takeaway.slice(0, LIMITS.CLIP_TAKEAWAY_MAX),
      tags: item.tags.slice(0, LIMITS.ARTICLE_TAGS_MAX),
      status: item.status,
      archivedArticleId: item.archivedArticleId.slice(0, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateClip(
  uid: string,
  clipId: string,
  patch: Partial<
    Pick<
      ClipItem,
      'title' | 'sourceType' | 'sourceUrl' | 'sourceName' | 'excerpt' | 'takeaway' | 'tags' | 'status' | 'archivedArticleId'
    >
  >,
): Promise<void> {
  const path = `users/${uid}/clips/${clipId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'clips', clipId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateSubscription(uid: string, item: SubscriptionItem): Promise<void> {
  const path = `users/${uid}/subscriptions/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'subscriptions', item.id), {
      ownerId: uid,
      name: item.name.slice(0, LIMITS.SUB_NAME_MAX),
      category: item.category.slice(0, LIMITS.SUB_CATEGORY_MAX),
      price: Math.round(item.price * 100) / 100,
      currency: item.currency,
      billingCycle: item.billingCycle,
      nextRenewalDate: item.nextRenewalDate,
      reminderDays: Math.round(item.reminderDays),
      autoRenew: item.autoRenew,
      status: item.status,
      notes: item.notes.slice(0, LIMITS.SUB_NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateSubscription(
  uid: string,
  subscriptionId: string,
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
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subscriptionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'subscriptions', subscriptionId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Push local workspace items into the user's cloud Firestore collections in safe batches.
 */
export async function pushLocalWorkspaceToCloud(uid: string, data: WorkspaceData): Promise<number> {
  const path = `users/${uid}/batchSync`;
  let count = 0;
  try {
    const batch = writeBatch(db);
    for (const t of data.tasks.slice(0, 60)) {
      batch.set(doc(db, 'users', uid, 'tasks', t.id), {
        ownerId: uid,
        title: t.title.slice(0, LIMITS.TASK_TITLE_MAX),
        description: t.description.slice(0, LIMITS.TASK_DESC_MAX),
        status: t.status,
        priority: t.priority,
        category: t.category.slice(0, LIMITS.TASK_CATEGORY_MAX),
        dueDate: t.dueDate.slice(0, 20),
        objectiveId: (t.objectiveId ?? '').slice(0, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const e of data.events.slice(0, 60)) {
      batch.set(doc(db, 'users', uid, 'events', e.id), {
        ownerId: uid,
        title: e.title.slice(0, LIMITS.EVENT_TITLE_MAX),
        date: e.date,
        startTime: e.startTime,
        endTime: e.endTime,
        location: e.location.slice(0, LIMITS.EVENT_LOCATION_MAX),
        reminderMinutes: Math.round(e.reminderMinutes),
        notes: e.notes.slice(0, LIMITS.EVENT_NOTES_MAX),
        completed: e.completed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const a of data.articles.slice(0, 40)) {
      batch.set(doc(db, 'users', uid, 'articles', a.id), {
        ownerId: uid,
        title: a.title.slice(0, LIMITS.ARTICLE_TITLE_MAX),
        folder: a.folder.slice(0, LIMITS.ARTICLE_FOLDER_MAX),
        content: a.content.slice(0, LIMITS.ARTICLE_CONTENT_MAX),
        tags: a.tags.slice(0, LIMITS.ARTICLE_TAGS_MAX),
        pinned: a.pinned,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const n of data.notes.slice(0, 60)) {
      batch.set(doc(db, 'users', uid, 'notes', n.id), {
        ownerId: uid,
        title: n.title.slice(0, LIMITS.NOTE_TITLE_MAX),
        content: n.content.slice(0, LIMITS.NOTE_CONTENT_MAX),
        pinned: n.pinned,
        tone: n.tone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const s of data.focusSessions.slice(0, 40)) {
      batch.set(doc(db, 'users', uid, 'focusSessions', s.id), {
        ownerId: uid,
        mode: s.mode,
        durationMinutes: Math.round(s.durationMinutes),
        taskId: s.taskId.slice(0, 128),
        taskTitle: s.taskTitle.slice(0, LIMITS.TASK_TITLE_MAX),
        completedAt: s.completedAt.slice(0, 40),
        createdAt: serverTimestamp(),
      });
      count++;
    }
    for (const h of data.habits.slice(0, 30)) {
      batch.set(doc(db, 'users', uid, 'habits', h.id), {
        ownerId: uid,
        name: h.name.slice(0, LIMITS.HABIT_NAME_MAX),
        targetPerWeek: Math.round(h.targetPerWeek),
        completedDates: h.completedDates.slice(-LIMITS.HABIT_DATES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const r of (data.reviews ?? []).slice(0, 40)) {
      batch.set(doc(db, 'users', uid, 'reviews', r.id), {
        ownerId: uid,
        periodType: r.periodType,
        periodKey: r.periodKey,
        periodLabel: r.periodLabel.slice(0, LIMITS.REVIEW_LABEL_MAX),
        rating: Math.max(1, Math.min(5, Math.round(r.rating))),
        wins: r.wins.slice(0, LIMITS.REVIEW_WINS_MAX),
        blockers: r.blockers.slice(0, LIMITS.REVIEW_BLOCKERS_MAX),
        nextFocus: r.nextFocus.slice(0, LIMITS.REVIEW_NEXT_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const o of (data.objectives ?? []).slice(0, 30)) {
      batch.set(doc(db, 'users', uid, 'objectives', o.id), {
        ownerId: uid,
        title: o.title.slice(0, LIMITS.OKR_TITLE_MAX),
        cycle: o.cycle.slice(0, LIMITS.OKR_CYCLE_MAX),
        scope: o.scope,
        description: o.description.slice(0, LIMITS.OKR_DESC_MAX),
        status: o.status,
        keyResults: o.keyResults.slice(0, LIMITS.OKR_KR_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const c of (data.clips ?? []).slice(0, 40)) {
      batch.set(doc(db, 'users', uid, 'clips', c.id), {
        ownerId: uid,
        title: c.title.slice(0, LIMITS.CLIP_TITLE_MAX),
        sourceType: c.sourceType,
        sourceUrl: c.sourceUrl.slice(0, LIMITS.CLIP_URL_MAX),
        sourceName: c.sourceName.slice(0, LIMITS.CLIP_SOURCE_NAME_MAX),
        excerpt: c.excerpt.slice(0, LIMITS.CLIP_EXCERPT_MAX),
        takeaway: c.takeaway.slice(0, LIMITS.CLIP_TAKEAWAY_MAX),
        tags: c.tags.slice(0, LIMITS.ARTICLE_TAGS_MAX),
        status: c.status,
        archivedArticleId: c.archivedArticleId.slice(0, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    for (const sub of (data.subscriptions ?? []).slice(0, 40)) {
      batch.set(doc(db, 'users', uid, 'subscriptions', sub.id), {
        ownerId: uid,
        name: sub.name.slice(0, LIMITS.SUB_NAME_MAX),
        category: sub.category.slice(0, LIMITS.SUB_CATEGORY_MAX),
        price: Math.round(sub.price * 100) / 100,
        currency: sub.currency,
        billingCycle: sub.billingCycle,
        nextRenewalDate: sub.nextRenewalDate,
        reminderDays: Math.round(sub.reminderDays),
        autoRenew: sub.autoRenew,
        status: sub.status,
        notes: sub.notes.slice(0, LIMITS.SUB_NOTES_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
