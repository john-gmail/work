import { useMemo, useState } from 'react';
import {
  Check,
  Minus,
  Pencil,
  Plus,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  KeyResultItem,
  ObjectiveItem,
  ObjectiveScope,
  ObjectiveStatus,
  TaskItem,
  TaskPriority,
} from '../types/workspace';
import { generateSafeId } from '../utils/validation';
import {
  calculateKeyResultProgress,
  calculateObjectiveProgress,
  formatDateISO,
} from '../utils/workspaceLogic';

interface OKRViewProps {
  objectives: ObjectiveItem[];
  tasks: TaskItem[];
  onAddObjective: (input: {
    title: string;
    cycle: string;
    scope?: ObjectiveScope;
    description?: string;
    status?: ObjectiveStatus;
    keyResults?: Array<Partial<KeyResultItem>>;
  }) => { ok: boolean; error?: string };
  onUpdateObjective: (
    id: string,
    patch: Partial<Pick<ObjectiveItem, 'title' | 'cycle' | 'scope' | 'description' | 'status' | 'keyResults'>>,
  ) => void;
  onDeleteObjective: (id: string) => void;
  onAddLinkedTask: (input: {
    title: string;
    objectiveId: string;
    priority?: TaskPriority;
    category?: string;
    dueDate?: string;
  }) => { ok: boolean; error?: string };
  onToggleTaskDone: (task: TaskItem) => void;
  onStartFocusWithTask: (taskId: string) => void;
}

interface DraftKR {
  id: string;
  title: string;
  currentValue: string;
  targetValue: string;
  unit: string;
}

const STATUS_LABELS: Record<ObjectiveStatus, string> = {
  on_track: '正常推进',
  at_risk: '存在风险',
  completed: '已达成',
};

const SCOPE_LABELS: Record<'all' | ObjectiveScope, string> = {
  all: '全部目标',
  quarterly: '季度 OKR',
  annual: '年度 OKR',
};

function makeEmptyKR(): DraftKR {
  return {
    id: generateSafeId('kr'),
    title: '',
    currentValue: '0',
    targetValue: '100',
    unit: '%',
  };
}

export function OKRView({
  objectives,
  tasks,
  onAddObjective,
  onUpdateObjective,
  onDeleteObjective,
  onAddLinkedTask,
  onToggleTaskDone,
  onStartFocusWithTask,
}: OKRViewProps) {
  const [scopeFilter, setScopeFilter] = useState<'all' | ObjectiveScope>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [cycle, setCycle] = useState('2026 Q4');
  const [scope, setScope] = useState<ObjectiveScope>('quarterly');
  const [status, setStatus] = useState<ObjectiveStatus>('on_track');
  const [description, setDescription] = useState('');
  const [draftKRs, setDraftKRs] = useState<DraftKR[]>([makeEmptyKR()]);
  const [formError, setFormError] = useState('');

  // Per-objective inline task breakdown draft state
  const [taskDrafts, setTaskDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2600);
  };

  const filteredObjectives = useMemo(() => {
    return objectives.filter((o) => (scopeFilter === 'all' ? true : o.scope === scopeFilter));
  }, [objectives, scopeFilter]);

  const metrics = useMemo(() => {
    const avgProgress =
      objectives.length > 0
        ? Math.round(objectives.reduce((acc, o) => acc + calculateObjectiveProgress(o), 0) / objectives.length)
        : 0;
    const objIds = new Set(objectives.map((o) => o.id));
    const linkedTasks = tasks.filter((t) => Boolean(t.objectiveId && objIds.has(t.objectiveId)));
    const activeLinked = linkedTasks.filter((t) => t.status !== 'done').length;
    return {
      totalObjectives: objectives.length,
      avgProgress,
      linkedTotal: linkedTasks.length,
      activeLinked,
    };
  }, [objectives, tasks]);

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setCycle('2026 Q4');
    setScope('quarterly');
    setStatus('on_track');
    setDescription('');
    setDraftKRs([makeEmptyKR(), makeEmptyKR()]);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (obj: ObjectiveItem) => {
    setEditingId(obj.id);
    setTitle(obj.title);
    setCycle(obj.cycle);
    setScope(obj.scope);
    setStatus(obj.status);
    setDescription(obj.description);
    setDraftKRs(
      obj.keyResults.length > 0
        ? obj.keyResults.map((kr) => ({
            id: kr.id,
            title: kr.title,
            currentValue: String(kr.currentValue),
            targetValue: String(kr.targetValue),
            unit: kr.unit,
          }))
        : [makeEmptyKR()],
    );
    setFormError('');
    setShowForm(true);
  };

  const handleDraftKRChange = (idx: number, field: keyof DraftKR, val: string) => {
    setDraftKRs((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKRs = draftKRs
      .filter((kr) => kr.title.trim().length > 0)
      .map((kr) => ({
        id: kr.id,
        title: kr.title.trim(),
        currentValue: Math.max(0, Number(kr.currentValue) || 0),
        targetValue: Math.max(1, Number(kr.targetValue) || 100),
        unit: kr.unit.trim() || '%',
      }));

    if (editingId) {
      if (!title.trim()) {
        setFormError('请输入目标名称（Objective）');
        return;
      }
      if (!cycle.trim()) {
        setFormError('请输入所属周期');
        return;
      }
      onUpdateObjective(editingId, {
        title: title.trim(),
        cycle: cycle.trim(),
        scope,
        status,
        description: description.trim(),
        keyResults: cleanedKRs,
      });
      setShowForm(false);
      setEditingId(null);
      notify('已更新 OKR 目标与关键结果');
      return;
    }

    const res = onAddObjective({
      title,
      cycle,
      scope,
      status,
      description,
      keyResults: cleanedKRs,
    });
    if (!res.ok) {
      setFormError(res.error ?? '保存失败');
      return;
    }
    setShowForm(false);
    notify('已创建新的 OKR 目标');
  };

  const handleAdjustKR = (obj: ObjectiveItem, krId: string, delta: number) => {
    const nextKRs = obj.keyResults.map((kr) => {
      if (kr.id !== krId) return kr;
      const step = kr.unit === '%' ? 5 : 1;
      const nextVal = Math.max(0, Math.min(kr.targetValue, Math.round((kr.currentValue + delta * step) * 100) / 100));
      return { ...kr, currentValue: nextVal };
    });
    const nextProgress = calculateObjectiveProgress({ keyResults: nextKRs, status: obj.status });
    const nextStatus: ObjectiveStatus =
      nextProgress >= 100 ? 'completed' : obj.status === 'completed' ? 'on_track' : obj.status;
    onUpdateObjective(obj.id, { keyResults: nextKRs, status: nextStatus });
  };

  const handleCreateLinkedTask = (e: React.FormEvent, obj: ObjectiveItem) => {
    e.preventDefault();
    const draftTitle = (taskDrafts[obj.id] ?? '').trim();
    if (!draftTitle) return;
    const res = onAddLinkedTask({
      title: draftTitle,
      objectiveId: obj.id,
      priority: 'high',
      category: obj.cycle,
      dueDate: formatDateISO(new Date()),
    });
    if (res.ok) {
      setTaskDrafts((prev) => ({ ...prev, [obj.id]: '' }));
      notify(`已将「${draftTitle.slice(0, 20)}」拆解至日常任务并关联当前 OKR`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            OKR 与季度目标拆解
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            将年度与季度主线拆解为可量化关键结果（KR），并与日常待办任务直接联动
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          新建 OKR 目标
        </button>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <section
        aria-label="OKR 核心指标"
        className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">当前管理目标</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.totalObjectives}
            <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">个</span>
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">平均关键结果达成率</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
            {metrics.avgProgress}%
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">已关联主线任务</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.linkedTotal}
            <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">项</span>
          </p>
        </div>
        <div className="p-5 bg-white dark:bg-[#111827]">
          <p className="text-xs text-slate-500 dark:text-slate-400">待推进主线任务</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.activeLinked}
            <span className="ml-1.5 text-xs font-sans font-normal text-slate-500 dark:text-slate-400">项</span>
          </p>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-[#16A34A] dark:text-emerald-300"
        >
          {feedback}
        </div>
      )}

      {/* Create / Edit Objective Panel */}
      {showForm && (
        <section
          aria-label={editingId ? '编辑 OKR 目标' : '新建 OKR 目标'}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? '编辑 OKR 目标' : '新建 OKR 目标'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="取消 OKR 表单"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="okr-title" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                目标名称（Objective）
              </label>
              <input
                id="okr-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="例如：打造稳定可复用的个人知识与创作输出系统"
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="okr-scope" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  周期维度
                </label>
                <select
                  id="okr-scope"
                  value={scope}
                  onChange={(e) => {
                    const next = e.target.value as ObjectiveScope;
                    setScope(next);
                    if (!editingId) {
                      setCycle(next === 'annual' ? '2026 年度' : '2026 Q4');
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="quarterly">季度目标</option>
                  <option value="annual">年度目标</option>
                </select>
              </div>
              <div>
                <label htmlFor="okr-cycle" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  所属周期
                </label>
                <input
                  id="okr-cycle"
                  type="text"
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value)}
                  placeholder="例如：2026 Q4"
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="okr-status" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  当前状态
                </label>
                <select
                  id="okr-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ObjectiveStatus)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="on_track">正常推进</option>
                  <option value="at_risk">存在风险</option>
                  <option value="completed">已达成</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="okr-desc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                目标背景与主线原则
              </label>
              <textarea
                id="okr-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="说明为什么该目标在本季度最重要，以及需要拒绝哪些低价值干扰..."
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            {/* Key Results Editor */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  关键结果（Key Results，最多 6 项）
                </span>
                {draftKRs.length < 6 && (
                  <button
                    type="button"
                    onClick={() => setDraftKRs((prev) => [...prev, makeEmptyKR()])}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    增加一条 KR
                  </button>
                )}
              </div>

              {draftKRs.map((kr, idx) => (
                <div key={kr.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={kr.title}
                    onChange={(e) => handleDraftKRChange(idx, 'title', e.target.value)}
                    placeholder={`KR ${idx + 1}：输入可量化结果...`}
                    aria-label={`关键结果 ${idx + 1} 标题`}
                    className="col-span-12 sm:col-span-6 px-3 py-1.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={kr.currentValue}
                    onChange={(e) => handleDraftKRChange(idx, 'currentValue', e.target.value)}
                    aria-label={`关键结果 ${idx + 1} 当前值`}
                    placeholder="当前"
                    className="col-span-4 sm:col-span-2 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                  />
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={kr.targetValue}
                    onChange={(e) => handleDraftKRChange(idx, 'targetValue', e.target.value)}
                    aria-label={`关键结果 ${idx + 1} 目标值`}
                    placeholder="目标"
                    className="col-span-4 sm:col-span-2 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                  />
                  <div className="col-span-4 sm:col-span-2 flex items-center gap-1">
                    <input
                      type="text"
                      value={kr.unit}
                      onChange={(e) => handleDraftKRChange(idx, 'unit', e.target.value)}
                      aria-label={`关键结果 ${idx + 1} 单位`}
                      placeholder="单位"
                      className="w-full px-2.5 py-1.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                    />
                    {draftKRs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftKRs((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`移除关键结果 ${idx + 1}`}
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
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
                {editingId ? '保存修改' : '创建 OKR'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Scope Filter Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#111827] border border-transparent dark:border-slate-800 rounded-lg">
          {(['all', 'quarterly', 'annual'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScopeFilter(sc)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scopeFilter === sc
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {SCOPE_LABELS[sc]}
            </button>
          ))}
        </div>
      </div>

      {/* Objectives List */}
      {filteredObjectives.length === 0 ? (
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl py-14 px-6 text-center space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">当前维度下暂无 OKR 目标。</p>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
          >
            设定第一个季度目标
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {filteredObjectives.map((obj) => {
            const progress = calculateObjectiveProgress(obj);
            const linkedTasks = tasks.filter((t) => t.objectiveId === obj.id);
            const doneLinked = linkedTasks.filter((t) => t.status === 'done').length;

            return (
              <article
                key={obj.id}
                className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                {/* Objective Header */}
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-medium text-[#2563EB] dark:text-[#60A5FA]">
                          {obj.cycle}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{obj.scope === 'annual' ? '年度目标' : '季度目标'}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            obj.status === 'completed'
                              ? 'text-[#16A34A] dark:text-emerald-400 font-medium'
                              : obj.status === 'at_risk'
                                ? 'text-[#DC2626] dark:text-red-400 font-medium'
                                : ''
                          }
                        >
                          {STATUS_LABELS[obj.status]}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <Target className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                        <span>{obj.title}</span>
                      </h2>
                      {obj.description && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {obj.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start">
                      <span className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {progress}%
                      </span>
                      <button
                        type="button"
                        onClick={() => openEdit(obj)}
                        aria-label={`编辑目标「${obj.title}」`}
                        className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteObjective(obj.id)}
                        aria-label={`删除目标「${obj.title}」`}
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Overall Progress Bar */}
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        progress >= 100
                          ? 'bg-[#16A34A]'
                          : obj.status === 'at_risk'
                            ? 'bg-[#D97706]'
                            : 'bg-[#2563EB]'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Key Results + Linked Daily Tasks 2-Column Body */}
                <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800">
                  {/* Key Results (7 cols) */}
                  <div className="lg:col-span-7 p-5 space-y-3.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      关键结果（Key Results · {obj.keyResults.length}）
                    </h3>
                    {obj.keyResults.length === 0 ? (
                      <p className="text-xs text-slate-400">尚未拆解关键结果，点击右上角编辑即可补充。</p>
                    ) : (
                      <ul className="space-y-3.5">
                        {obj.keyResults.map((kr, idx) => {
                          const krPct = calculateKeyResultProgress(kr);
                          return (
                            <li key={kr.id} className="space-y-1.5">
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                                  <span className="font-mono text-xs text-slate-400 mr-1.5">
                                    KR{idx + 1}
                                  </span>
                                  {kr.title}
                                </p>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleAdjustKR(obj, kr.id, -1)}
                                    aria-label={`降低「${kr.title}」进度`}
                                    className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 min-w-[78px] text-center">
                                    {kr.currentValue}/{kr.targetValue} {kr.unit}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleAdjustKR(obj, kr.id, 1)}
                                    aria-label={`推进「${kr.title}」进度`}
                                    className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-[#2563EB] hover:border-[#2563EB] hover:bg-blue-50/40 dark:hover:bg-blue-950/30"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <div className="flex-1 h-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#2563EB] dark:bg-[#60A5FA] rounded-full transition-all"
                                    style={{ width: `${krPct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-mono tabular-nums text-slate-400 w-8 text-right">
                                  {krPct}%
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Linked Daily Tasks (5 cols) */}
                  <div className="lg:col-span-5 p-5 space-y-3 bg-[#F8F9FA]/50 dark:bg-[#0B1120]/30">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        联动日常任务（{doneLinked}/{linkedTasks.length}）
                      </h3>
                    </div>

                    <form onSubmit={(e) => handleCreateLinkedTask(e, obj)} className="flex gap-1.5">
                      <input
                        type="text"
                        value={taskDrafts[obj.id] ?? ''}
                        onChange={(e) =>
                          setTaskDrafts((prev) => ({ ...prev, [obj.id]: e.target.value }))
                        }
                        placeholder="拆解一条关联该目标的任务..."
                        aria-label={`为「${obj.title}」拆解日常任务`}
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
                      />
                      <button
                        type="submit"
                        disabled={!(taskDrafts[obj.id] ?? '').trim()}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        拆解添加
                      </button>
                    </form>

                    {linkedTasks.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">
                        暂无关联任务，可直接在上方拆解执行项，或在「任务管理」中关联本目标。
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {linkedTasks.map((t) => {
                          const isDone = t.status === 'done';
                          return (
                            <li key={t.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleTaskDone(t)}
                                  aria-label={isDone ? `重新开启「${t.title}」` : `完成关联任务「${t.title}」`}
                                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                    isDone
                                      ? 'bg-[#16A34A] border-[#16A34A] text-white'
                                      : 'border-slate-300 dark:border-slate-600 hover:border-[#2563EB]'
                                  }`}
                                >
                                  {isDone && <Check className="w-3 h-3" aria-hidden="true" />}
                                </button>
                                <span
                                  className={`text-xs truncate ${
                                    isDone
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  {t.title}
                                </span>
                              </div>
                              {!isDone && (
                                <button
                                  type="button"
                                  onClick={() => onStartFocusWithTask(t.id)}
                                  aria-label={`专注推进「${t.title}」`}
                                  className="p-1 text-slate-400 hover:text-[#2563EB] rounded shrink-0"
                                >
                                  <Timer className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
