import { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Target, Timer, Trash2, X } from 'lucide-react';
import type { ObjectiveItem, TaskItem, TaskPriority, TaskStatus } from '../types/workspace';
import { filterAndSortTasks, formatDateISO } from '../utils/workspaceLogic';

interface TasksViewProps {
  tasks: TaskItem[];
  objectives: ObjectiveItem[];
  onAddTask: (input: {
    title: string;
    description?: string;
    category?: string;
    dueDate?: string;
    priority?: TaskPriority;
    status?: TaskStatus;
    objectiveId?: string;
  }) => { ok: boolean; error?: string };
  onUpdateTask: (
    id: string,
    patch: Partial<
      Pick<TaskItem, 'title' | 'description' | 'status' | 'priority' | 'category' | 'dueDate' | 'objectiveId'>
    >,
  ) => void;
  onDeleteTask: (id: string) => void;
  onStartFocusWithTask: (taskId: string) => void;
}

const STATUS_LABELS: Record<'all' | TaskStatus, string> = {
  all: '全部',
  todo: '待办',
  in_progress: '进行中',
  done: '已完成',
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: '高优先级',
  medium: '中优先级',
  low: '低优先级',
};

export function TasksView({
  tasks,
  objectives,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onStartFocusWithTask,
}: TasksViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('工作');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [dueDate, setDueDate] = useState(formatDateISO(new Date()));
  const [objectiveId, setObjectiveId] = useState('');
  const [formError, setFormError] = useState('');

  const objectiveMap = useMemo(
    () => new Map(objectives.map((o) => [o.id, o])),
    [objectives],
  );

  const filtered = useMemo(
    () =>
      filterAndSortTasks(tasks, {
        status: statusFilter,
        priority: priorityFilter,
        search,
      }),
    [tasks, statusFilter, priorityFilter, search],
  );

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory('工作');
    setPriority('medium');
    setStatus('todo');
    setDueDate(formatDateISO(new Date()));
    setObjectiveId('');
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setCategory(task.category);
    setPriority(task.priority);
    setStatus(task.status);
    setDueDate(task.dueDate);
    setObjectiveId(task.objectiveId ?? '');
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('请输入任务标题');
      return;
    }
    if (editingId) {
      onUpdateTask(editingId, {
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || '常规',
        priority,
        status,
        dueDate,
        objectiveId,
      });
      setShowForm(false);
      setEditingId(null);
      setFormError('');
      return;
    }
    const res = onAddTask({
      title,
      description,
      category,
      priority,
      status,
      dueDate,
      objectiveId,
    });
    if (!res.ok) {
      setFormError(res.error ?? '保存失败');
      return;
    }
    setShowForm(false);
    setFormError('');
  };

  const cycleStatus = (task: TaskItem) => {
    const next: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    onUpdateTask(task.id, { status: next });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            任务管理
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            按优先级与截止时间拆解行动项，支持一键衔接专注番茄钟
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          新建任务
        </button>
      </div>

      {/* Create / Edit Inline Panel */}
      {showForm && (
        <section
          aria-label={editingId ? '编辑任务' : '新建任务'}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? '编辑任务' : '新建任务'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="取消任务表单"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                任务标题
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="输入清晰、可执行的下一步动作..."
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="task-desc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                备注说明
              </label>
              <textarea
                id="task-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="补充上下文、验收标准或相关链接..."
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="task-status" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  状态
                </label>
                <select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="todo">待办</option>
                  <option value="in_progress">进行中</option>
                  <option value="done">已完成</option>
                </select>
              </div>
              <div>
                <label htmlFor="task-priority" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  优先级
                </label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="high">高优先级</option>
                  <option value="medium">中优先级</option>
                  <option value="low">低优先级</option>
                </select>
              </div>
              <div>
                <label htmlFor="task-category" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  分类领域
                </label>
                <input
                  id="task-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="task-due" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  截止日期
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            {objectives.length > 0 && (
              <div>
                <label htmlFor="task-objective" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  关联 OKR 目标（可选，确保日常执行紧扣主线）
                </label>
                <select
                  id="task-objective"
                  value={objectiveId}
                  onChange={(e) => setObjectiveId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="">暂不关联目标</option>
                  {objectives.map((o) => (
                    <option key={o.id} value={o.id}>
                      [{o.cycle}] {o.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {formError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
              >
                {editingId ? '保存修改' : '创建任务'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#111827] border border-transparent dark:border-slate-800 rounded-lg self-start">
          {(['all', 'todo', 'in_progress', 'done'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === s
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="按优先级筛选"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]"
          >
            <option value="all">全部优先级</option>
            <option value="high">仅高优先级</option>
            <option value="medium">仅中优先级</option>
            <option value="low">仅低优先级</option>
          </select>

          <div className="relative flex-1 sm:w-60">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="筛选任务标题或分类..."
              aria-label="筛选任务"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>
      </div>

      {/* High-Density Task Table / List */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">当前筛选条件下没有匹配的任务。</p>
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 transition-colors"
            >
              添加第一条任务
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((task) => {
              const isDone = task.status === 'done';
              return (
                <li
                  key={task.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => cycleStatus(task)}
                      aria-label={isDone ? `将「${task.title}」重新标记为待办` : `完成任务「${task.title}」`}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        isDone
                          ? 'bg-[#16A34A] border-[#16A34A] text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-[#2563EB]'
                      }`}
                    >
                      {isDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p
                          className={`text-sm font-medium truncate ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                      </div>
                      {task.description && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-[#DC2626] dark:text-red-400 font-medium'
                              : task.priority === 'medium'
                                ? 'text-[#D97706] dark:text-amber-400'
                                : ''
                          }
                        >
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{STATUS_LABELS[task.status]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">截止 {task.dueDate}</span>
                          </>
                        )}
                        {task.objectiveId && objectiveMap.get(task.objectiveId) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA]">
                              <Target className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[200px]">
                                {objectiveMap.get(task.objectiveId)?.title}
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    {!isDone && (
                      <button
                        type="button"
                        onClick={() => onStartFocusWithTask(task.id)}
                        aria-label={`专注处理「${task.title}」`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-[#60A5FA] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                        专注
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      aria-label={`编辑任务「${task.title}」`}
                      className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`删除任务「${task.title}」`}
                      className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
  );
}
