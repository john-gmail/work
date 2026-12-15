import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITS,
  generateSafeId,
  parseBackupPayload,
  validateArticleInput,
  validateClipInput,
  validateEventInput,
  validateNoteInput,
  validateObjectiveInput,
  validateReviewInput,
  validateSubscriptionInput,
  validateTaskInput,
} from './validation';
import {
  addDaysISO,
  advanceRenewalDate,
  aggregateReviewMetrics,
  buildBackupPayload,
  buildClipMarkdownArchive,
  buildMonthGrid,
  buildQuickReviewSummaryDraft,
  calculateHabitStreak,
  calculateObjectiveProgress,
  filterAndSortTasks,
  formatTimerClock,
  getWeekWindowForDate,
  globalSearchWorkspace,
  parseInlineMarkdown,
  parseMarkdownBlocks,
  summarizeFocusStats,
  summarizeSubscriptions,
  summarizeWeeklyEnergyReport,
} from './workspaceLogic';
import type { ClipItem, ObjectiveItem, SubscriptionItem, TaskItem, WorkspaceData } from '../types/workspace';

function emptyWorkspace(): WorkspaceData {
  return {
    tasks: [],
    events: [],
    articles: [],
    notes: [],
    focusSessions: [],
    habits: [],
    reviews: [],
    objectives: [],
    clips: [],
    subscriptions: [],
  };
}

test('generateSafeId matches Firestore path ID regex and max length', () => {
  const id = generateSafeId('task');
  assert.match(id, LIMITS.ID_PATTERN);
  assert.ok(id.length <= 128);
});

test('validateTaskInput rejects empty title, oversized title, and invalid date', () => {
  assert.equal(validateTaskInput({ title: '   ' }).ok, false);
  assert.equal(validateTaskInput({ title: 'a'.repeat(LIMITS.TASK_TITLE_MAX + 1) }).ok, false);
  assert.equal(validateTaskInput({ title: '设计架构', dueDate: '2026/12/06' }).ok, false);

  const valid = validateTaskInput({
    title: '完成季度复盘',
    priority: 'high',
    dueDate: '2026-12-10',
    objectiveId: 'okr_1',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.title, '完成季度复盘');
    assert.equal(valid.value.priority, 'high');
    assert.equal(valid.value.objectiveId, 'okr_1');
  }
});

test('validateEventInput enforces endTime >= startTime and valid date format', () => {
  assert.equal(
    validateEventInput({
      title: '产品评审会',
      date: '2026-12-07',
      startTime: '15:00',
      endTime: '14:00',
    }).ok,
    false,
  );
  const ok = validateEventInput({
    title: '产品评审会',
    date: '2026-12-07',
    startTime: '14:00',
    endTime: '15:30',
    reminderMinutes: 15,
  });
  assert.equal(ok.ok, true);
});

test('validateArticleInput caps tags at blueprint maximum (8) and deduplicates', () => {
  const res = validateArticleInput({
    title: '系统设计笔记',
    folder: '工程架构',
    content: '# 概述',
    tags: ['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g', 'h', 'i'],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.tags.length, 8);
    assert.deepEqual(res.value.tags, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  }
});

test('validateNoteInput rejects blank content', () => {
  assert.equal(validateNoteInput({ content: '   ' }).ok, false);
  assert.equal(validateNoteInput({ content: '随手记一条灵感' }).ok, true);
});

test('filterAndSortTasks prioritizes active tasks and higher priority first', () => {
  const tasks: TaskItem[] = [
    {
      id: 't1',
      title: '低优先级已完成',
      description: '',
      status: 'done',
      priority: 'high',
      category: '工作',
      dueDate: '2026-12-06',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 't2',
      title: '低优先级待办',
      description: '',
      status: 'todo',
      priority: 'low',
      category: '工作',
      dueDate: '2026-12-08',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 't3',
      title: '高优先级进行中',
      description: '',
      status: 'in_progress',
      priority: 'high',
      category: '产品',
      dueDate: '2026-12-07',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-02T00:00:00Z',
    },
  ];
  const sorted = filterAndSortTasks(tasks, { status: 'all', priority: 'all', search: '' });
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['t3', 't2', 't1'],
  );
});

test('buildMonthGrid always produces full 7-column weeks', () => {
  const dec2026 = buildMonthGrid(2026, 11);
  assert.equal(dec2026.length % 7, 0);
  const inMonth = dec2026.filter((c) => c.inCurrentMonth);
  assert.equal(inMonth.length, 31);
  assert.equal(inMonth[0].dateIso, '2026-12-01');
  assert.equal(inMonth[30].dateIso, '2026-12-31');
});

test('calculateHabitStreak counts consecutive check-ins up to today or yesterday', () => {
  const today = '2026-12-06';
  const dates = [addDaysISO(today, -3), addDaysISO(today, -2), addDaysISO(today, -1), today];
  assert.equal(calculateHabitStreak(dates, today), 4);
  assert.equal(calculateHabitStreak([addDaysISO(today, -2), addDaysISO(today, -1)], today), 2);
  assert.equal(calculateHabitStreak([addDaysISO(today, -5)], today), 0);
});

test('summarizeFocusStats counts only focus mode minutes accurately', () => {
  const summary = summarizeFocusStats(
    [
      { id: '1', mode: 'focus', durationMinutes: 25, taskId: '', taskTitle: '', completedAt: '2026-12-06T10:00:00Z', createdAt: '' },
      { id: '2', mode: 'short_break', durationMinutes: 5, taskId: '', taskTitle: '', completedAt: '2026-12-06T10:30:00Z', createdAt: '' },
      { id: '3', mode: 'focus', durationMinutes: 45, taskId: '', taskTitle: '', completedAt: '2026-12-05T14:00:00Z', createdAt: '' },
    ],
    '2026-12-06',
  );
  assert.equal(summary.todayMinutes, 25);
  assert.equal(summary.todayCount, 1);
  assert.equal(summary.totalMinutes, 70);
  assert.equal(summary.totalCount, 2);
});

test('parseMarkdownBlocks parses headings, checklists, quotes, and fenced code safely', () => {
  const blocks = parseMarkdownBlocks('# 标题\n- [x] 已完成\n- [ ] 待完成\n> 引用\n```\nconst x = 1;\n```');
  assert.equal(blocks[0].type, 'h1');
  assert.equal(blocks[1].type, 'checkbox');
  assert.equal(blocks[1].type === 'checkbox' && blocks[1].checked, true);
  assert.equal(blocks[2].type === 'checkbox' && blocks[2].checked, false);
  assert.equal(blocks[3].type, 'quote');
  assert.equal(blocks[4].type, 'code');
});

test('parseInlineMarkdown splits bold and inline code segments cleanly', () => {
  const segs = parseInlineMarkdown('前缀 **加粗重点** 以及 `code()` 结尾');
  assert.deepEqual(segs, [
    { type: 'text', text: '前缀 ' },
    { type: 'bold', text: '加粗重点' },
    { type: 'text', text: ' 以及 ' },
    { type: 'code', text: 'code()' },
    { type: 'text', text: ' 结尾' },
  ]);
});

test('backup round-trip serializes and restores all workspace modules cleanly', () => {
  const sample: WorkspaceData = {
    ...emptyWorkspace(),
    tasks: [
      {
        id: 'task_1',
        title: '验证备份恢复',
        description: '确保完整还原',
        status: 'todo',
        priority: 'high',
        category: '同步',
        dueDate: '2026-12-07',
        objectiveId: 'okr_1',
        createdAt: '2026-12-06T00:00:00Z',
        updatedAt: '2026-12-06T00:00:00Z',
      },
    ],
    reviews: [
      {
        id: 'rev_1',
        periodType: 'daily',
        periodKey: '2026-12-06',
        periodLabel: '2026-12-06',
        rating: 5,
        wins: '完成每日复盘功能开发',
        blockers: '',
        nextFocus: '测试每周复盘统计',
        createdAt: '2026-12-06T00:00:00Z',
        updatedAt: '2026-12-06T00:00:00Z',
      },
    ],
    objectives: [
      {
        id: 'okr_1',
        title: '构建个人核心知识与产出闭环',
        cycle: '2026 Q4',
        scope: 'quarterly',
        description: '减少无效忙碌，聚焦高复利产出',
        status: 'on_track',
        keyResults: [{ id: 'kr_1', title: '输出深度长文', currentValue: 3, targetValue: 6, unit: '篇' }],
        createdAt: '2026-12-06T00:00:00Z',
        updatedAt: '2026-12-06T00:00:00Z',
      },
    ],
    clips: [
      {
        id: 'clip_1',
        title: '卡片笔记写作法核心摘录',
        sourceType: 'book',
        sourceUrl: '',
        sourceName: '申克·阿伦斯',
        excerpt: '写作不是思考的结果，而是思考的媒介。',
        takeaway: '每天用自己的语言改写两条笔记',
        tags: ['阅读', '写作'],
        status: 'distilled',
        archivedArticleId: '',
        createdAt: '2026-12-06T00:00:00Z',
        updatedAt: '2026-12-06T00:00:00Z',
      },
    ],
    subscriptions: [
      {
        id: 'sub_1',
        name: 'Readwise Reader',
        category: '内容阅读',
        price: 9.99,
        currency: 'USD',
        billingCycle: 'monthly',
        nextRenewalDate: '2026-12-12',
        reminderDays: 7,
        autoRenew: true,
        status: 'active',
        notes: '深度阅读与摘录同步',
        createdAt: '2026-12-06T00:00:00Z',
        updatedAt: '2026-12-06T00:00:00Z',
      },
    ],
  };
  const json = JSON.stringify(buildBackupPayload(sample));
  const restored = parseBackupPayload(json);
  assert.equal(restored.ok, true);
  if (restored.ok) {
    assert.equal(restored.data.tasks[0].objectiveId, 'okr_1');
    assert.equal(restored.data.reviews[0].rating, 5);
    assert.equal(restored.data.objectives.length, 1);
    assert.equal(restored.data.clips.length, 1);
    assert.equal(restored.data.subscriptions.length, 1);
    assert.equal(restored.data.subscriptions[0].price, 9.99);
  }
  assert.equal(parseBackupPayload('{invalid json').ok, false);
});

test('globalSearchWorkspace searches tasks, objectives, clips, and subscriptions deterministically', () => {
  const data: WorkspaceData = {
    ...emptyWorkspace(),
    tasks: [
      {
        id: 't1',
        title: '季度路线图评审',
        description: '',
        status: 'todo',
        priority: 'high',
        category: '产品',
        dueDate: '',
        createdAt: '',
        updatedAt: '',
      },
    ],
    objectives: [
      {
        id: 'o1',
        title: 'Q4 系统架构升级路线图',
        cycle: '2026 Q4',
        scope: 'quarterly',
        description: '',
        status: 'on_track',
        keyResults: [],
        createdAt: '',
        updatedAt: '',
      },
    ],
    clips: [
      {
        id: 'c1',
        title: '路线图制定指南',
        sourceType: 'web',
        sourceUrl: 'https://example.com',
        sourceName: 'Blog',
        excerpt: '重点对齐季度目标',
        takeaway: '',
        tags: [],
        status: 'unread',
        archivedArticleId: '',
        createdAt: '',
        updatedAt: '',
      },
    ],
    subscriptions: [
      {
        id: 's1',
        name: 'Linear 路线图工具',
        category: '效率工具',
        price: 10,
        currency: 'USD',
        billingCycle: 'monthly',
        nextRenewalDate: '2026-12-20',
        reminderDays: 7,
        autoRenew: true,
        status: 'active',
        notes: '',
        createdAt: '',
        updatedAt: '',
      },
    ],
  };
  const hits = globalSearchWorkspace(data, '路线图');
  assert.equal(hits.length, 4);
  assert.deepEqual(
    hits.map((h) => h.kind),
    ['task', 'objective', 'clip', 'subscription'],
  );
  assert.equal(formatTimerClock(1505), '25:05');
});

test('validateReviewInput rejects completely blank reviews and clamps ratings 1..5', () => {
  assert.equal(
    validateReviewInput({
      periodType: 'daily',
      periodKey: '2026-12-07',
      periodLabel: '2026-12-07',
      rating: 4,
      wins: '   ',
      blockers: '',
      nextFocus: '',
    }).ok,
    false,
  );
  const valid = validateReviewInput({
    periodType: 'weekly',
    periodKey: '2026-W50',
    periodLabel: '2026-12-07 ~ 12-13',
    rating: 9,
    wins: '完成核心迭代与代码审查',
    blockers: '会议略多',
    nextFocus: '推进下周发布',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.rating, 5);
    assert.equal(valid.value.periodType, 'weekly');
  }
});

test('getWeekWindowForDate and aggregateReviewMetrics compute weekly totals accurately', () => {
  const win = getWeekWindowForDate('2026-12-09'); // Wednesday
  assert.equal(win.startDate, '2026-12-07'); // Monday
  assert.equal(win.endDate, '2026-12-13'); // Sunday
  assert.match(win.weekKey, /^2026-W\d{2}$/);

  const data: WorkspaceData = {
    ...emptyWorkspace(),
    tasks: [
      {
        id: 't1',
        title: '完成文档',
        description: '',
        status: 'done',
        priority: 'high',
        category: '产品',
        dueDate: '2026-12-08',
        createdAt: '2026-12-07T00:00:00Z',
        updatedAt: '2026-12-08T10:00:00Z',
      },
    ],
    events: [
      {
        id: 'e1',
        title: '复盘会',
        date: '2026-12-09',
        startTime: '10:00',
        endTime: '11:00',
        location: '',
        reminderMinutes: 15,
        notes: '',
        completed: true,
        createdAt: '',
        updatedAt: '',
      },
    ],
    focusSessions: [
      {
        id: 'f1',
        mode: 'focus',
        durationMinutes: 45,
        taskId: 't1',
        taskTitle: '完成文档',
        completedAt: '2026-12-08T12:00:00Z',
        createdAt: '',
      },
      {
        id: 'f2',
        mode: 'focus',
        durationMinutes: 25,
        taskId: '',
        taskTitle: '',
        completedAt: '2026-11-01T12:00:00Z',
        createdAt: '',
      },
    ],
    habits: [
      {
        id: 'h1',
        name: '阅读',
        targetPerWeek: 5,
        completedDates: ['2026-12-07', '2026-12-08', '2026-12-09'],
        createdAt: '',
        updatedAt: '',
      },
    ],
  };

  const weekly = aggregateReviewMetrics(data, 'weekly', '2026-12-09');
  assert.equal(weekly.completedTasks.length, 1);
  assert.equal(weekly.focusMinutes, 45);
  assert.equal(weekly.habitCheckins, 3);
  assert.equal(weekly.completedEvents, 1);

  const draft = buildQuickReviewSummaryDraft(weekly, 'weekly');
  assert.ok(draft.includes('完成文档'));
  assert.ok(draft.includes('45 分钟'));
});

test('validateObjectiveInput and calculateObjectiveProgress compute KR completion accurately', () => {
  assert.equal(validateObjectiveInput({ title: '  ', cycle: '2026 Q4' }).ok, false);
  const res = validateObjectiveInput({
    title: '完成个人产品发布',
    cycle: '2026 Q4',
    scope: 'quarterly',
    keyResults: [
      { title: '核心功能交付', currentValue: 3, targetValue: 4, unit: '项' },
      { title: '深度测试覆盖', currentValue: 100, targetValue: 100, unit: '%' },
    ],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    const mockObj: ObjectiveItem = { id: 'o1', ...res.value, createdAt: '', updatedAt: '' };
    assert.equal(calculateObjectiveProgress(mockObj), 88); // avg(75, 100) = 87.5 -> 88
  }
});

test('validateClipInput rejects unsafe URLs and buildClipMarkdownArchive formats structured Markdown', () => {
  assert.equal(
    validateClipInput({
      title: '恶意链接测试',
      sourceUrl: 'javascript:alert(1)',
      excerpt: '摘录内容',
    }).ok,
    false,
  );
  const valid = validateClipInput({
    title: '深度工作方法摘录',
    sourceType: 'podcast',
    sourceUrl: 'https://example.com/ep1',
    sourceName: '效率播客 #42',
    excerpt: '连续 90 分钟的免打扰区块胜过碎片化忙碌一整天。',
    takeaway: '上午固定保留一个无会议时段',
    tags: ['专注力'],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    const clip: ClipItem = { id: 'c1', ...valid.value, createdAt: '2026-12-07T00:00:00Z', updatedAt: '' };
    const md = buildClipMarkdownArchive(clip);
    assert.ok(md.content.includes('> 连续 90 分钟'));
    assert.ok(md.content.includes('效率播客 #42'));
    assert.ok(md.tags.includes('剪藏沉淀'));
  }
});

test('validateSubscriptionInput, advanceRenewalDate, and summarizeSubscriptions calculate billing & alerts', () => {
  assert.equal(
    validateSubscriptionInput({ name: 'Test', price: -5, nextRenewalDate: '2026-12-10' }).ok,
    false,
  );
  assert.equal(advanceRenewalDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(advanceRenewalDate('2026-12-07', 'yearly'), '2027-12-07');

  const subs: SubscriptionItem[] = [
    {
      id: 's1',
      name: 'Cloud Pro',
      category: '云存储',
      price: 68,
      currency: 'CNY',
      billingCycle: 'monthly',
      nextRenewalDate: '2026-12-10',
      reminderDays: 5,
      autoRenew: true,
      status: 'active',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 's2',
      name: 'Annual Tool',
      category: '效率工具',
      price: 120,
      currency: 'CNY',
      billingCycle: 'yearly',
      nextRenewalDate: '2027-05-01',
      reminderDays: 7,
      autoRenew: true,
      status: 'active',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 's3',
      name: 'Paused App',
      category: '影音生活',
      price: 50,
      currency: 'CNY',
      billingCycle: 'monthly',
      nextRenewalDate: '2026-12-08',
      reminderDays: 7,
      autoRenew: false,
      status: 'paused',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
  ];

  const summary = summarizeSubscriptions(subs, '2026-12-07');
  assert.equal(summary.activeCount, 2);
  assert.equal(summary.monthlyCnyTotal, 78); // 68 + 120/12
  assert.equal(summary.yearlyCnyTotal, 936);
  assert.equal(summary.upcomingRenewals.length, 1);
  assert.equal(summary.upcomingRenewals[0].daysLeft, 3);
});

test('summarizeWeeklyEnergyReport computes 7-day bars and OKR alignment ratio', () => {
  const data: WorkspaceData = {
    ...emptyWorkspace(),
    tasks: [
      {
        id: 't_okr',
        title: '推进主线架构',
        description: '',
        status: 'in_progress',
        priority: 'high',
        category: '产品研发',
        dueDate: '2026-12-08',
        objectiveId: 'okr_1',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 't_misc',
        title: '日常杂项处理',
        description: '',
        status: 'todo',
        priority: 'low',
        category: '行政事务',
        dueDate: '2026-12-08',
        objectiveId: '',
        createdAt: '',
        updatedAt: '',
      },
    ],
    focusSessions: [
      {
        id: 'f1',
        mode: 'focus',
        durationMinutes: 60,
        taskId: 't_okr',
        taskTitle: '推进主线架构',
        completedAt: '2026-12-07T10:00:00Z',
        createdAt: '',
      },
      {
        id: 'f2',
        mode: 'focus',
        durationMinutes: 20,
        taskId: 't_misc',
        taskTitle: '日常杂项处理',
        completedAt: '2026-12-08T14:00:00Z',
        createdAt: '',
      },
    ],
  };

  const report = summarizeWeeklyEnergyReport(data, '2026-12-07');
  assert.equal(report.totalMinutes, 80);
  assert.equal(report.okrAlignedMinutes, 60);
  assert.equal(report.okrAlignedPct, 75);
  assert.equal(report.dailyBars.length, 7);
  assert.equal(report.dailyBars[0].minutes, 60);
  assert.equal(report.dailyBars[1].minutes, 20);
});
