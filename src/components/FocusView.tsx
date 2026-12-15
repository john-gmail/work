import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ambientAudio, type AmbientSoundKind } from '../services/ambientAudio';
import type { FocusModeType, FocusSession, TaskItem } from '../types/workspace';
import { formatDateISO, formatTimerClock, summarizeFocusStats } from '../utils/workspaceLogic';

interface FocusViewProps {
  tasks: TaskItem[];
  sessions: FocusSession[];
  initialTaskId?: string | null;
  onLogSession: (input: {
    mode: FocusModeType;
    durationMinutes: number;
    taskId?: string;
    taskTitle?: string;
  }) => void;
}

const DEFAULT_MINUTES: Record<FocusModeType, number> = {
  focus: 25,
  short_break: 5,
  long_break: 15,
};

const MODE_LABELS: Record<FocusModeType, string> = {
  focus: '深度专注',
  short_break: '短时休息',
  long_break: '长时恢复',
};

export function FocusView({ tasks, sessions, initialTaskId, onLogSession }: FocusViewProps) {
  const [mode, setMode] = useState<FocusModeType>('focus');
  const [focusPreset, setFocusPreset] = useState<number>(25);
  const [totalSeconds, setTotalSeconds] = useState<number>(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);

  const activeTasks = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks]);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTaskId ?? activeTasks[0]?.id ?? '');

  const [soundKind, setSoundKind] = useState<AmbientSoundKind>('off');
  const [volume, setVolume] = useState<number>(0.22);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    if (initialTaskId) {
      setSelectedTaskId(initialTaskId);
    }
  }, [initialTaskId]);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          ambientAudio.playCompletionBell();
          const linked = tasks.find((t) => t.id === selectedTaskId);
          const durationMin = Math.max(1, Math.round(totalSeconds / 60));
          onLogSession({
            mode,
            durationMinutes: durationMin,
            taskId: linked?.id ?? '',
            taskTitle: linked?.title ?? '自由专注时段',
          });
          setStatusMessage(`已完成 ${durationMin} 分钟${MODE_LABELS[mode]}并自动记入统计`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode, totalSeconds, selectedTaskId, tasks, onLogSession]);

  const switchMode = (nextMode: FocusModeType) => {
    setRunning(false);
    setMode(nextMode);
    const mins = nextMode === 'focus' ? focusPreset : DEFAULT_MINUTES[nextMode];
    setTotalSeconds(mins * 60);
    setRemainingSeconds(mins * 60);
    setStatusMessage('');
  };

  const applyFocusPreset = (mins: number) => {
    setFocusPreset(mins);
    if (mode === 'focus') {
      setRunning(false);
      setTotalSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
    }
  };

  const handleReset = () => {
    setRunning(false);
    setRemainingSeconds(totalSeconds);
    setStatusMessage('');
  };

  const handleManualLog = () => {
    const linked = tasks.find((t) => t.id === selectedTaskId);
    const durationMin = Math.max(1, Math.round(totalSeconds / 60));
    onLogSession({
      mode,
      durationMinutes: durationMin,
      taskId: linked?.id ?? '',
      taskTitle: linked?.title ?? '自由专注时段',
    });
    setRunning(false);
    setRemainingSeconds(totalSeconds);
    setStatusMessage(`已记录 ${durationMin} 分钟${MODE_LABELS[mode]}`);
  };

  const handleSoundChange = (kind: AmbientSoundKind) => {
    setSoundKind(kind);
    if (kind === 'off') {
      ambientAudio.stop();
    } else {
      ambientAudio.start(kind, volume);
    }
  };

  const todayIso = formatDateISO(new Date());
  const stats = useMemo(() => summarizeFocusStats(sessions, todayIso), [sessions, todayIso]);
  const progress = totalSeconds > 0 ? 1 - remainingSeconds / totalSeconds : 0;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          专注模式
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          绑定单一目标任务，配合番茄节奏与环境白噪音进入心流状态
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Main Focus Timer */}
        <section className="xl:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col items-center">
          {/* Mode Switcher */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1120] border border-transparent dark:border-slate-800 rounded-lg">
            {(['focus', 'short_break', 'long_break'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mode === m
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>

          {/* SVG Circular Countdown Ring */}
          <div className="relative my-8 w-60 h-60 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="6"
                className="stroke-slate-100 dark:stroke-slate-800"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="stroke-[#2563EB] transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                data-testid="focus-clock"
                className="text-5xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100"
              >
                {formatTimerClock(remainingSeconds)}
              </span>
              <span className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {running ? '专注进行中' : MODE_LABELS[mode]}
              </span>
            </div>
          </div>

          {/* Focus Duration Presets */}
          {mode === 'focus' && (
            <div className="flex items-center gap-2 mb-6">
              {[15, 25, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => applyFocusPreset(mins)}
                  className={`px-3 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                    focusPreset === mins
                      ? 'border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] bg-blue-50/70 dark:bg-blue-950/30 font-medium'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          )}

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  暂停计时
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  开始专注
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="重置计时器"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              重置
            </button>
            <button
              type="button"
              onClick={handleManualLog}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              记录本次专注
            </button>
          </div>

          {statusMessage && (
            <p className="mt-4 text-xs text-[#16A34A] dark:text-emerald-400">{statusMessage}</p>
          )}
        </section>

        {/* Right Column: Task Binding, Ambient Soundscape, Focus History */}
        <div className="xl:col-span-5 space-y-6">
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              绑定当前专注目标
            </h2>
            <div>
              <label htmlFor="focus-task-select" className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                关联待办任务
              </label>
              <select
                id="focus-task-select"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              >
                <option value="">自由专注（不绑定特定任务）</option>
                {activeTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  环境白噪音（本地实时合成）
                </span>
                {soundKind === 'off' ? (
                  <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'off', label: '静音' },
                    { id: 'rain', label: '细雨声' },
                    { id: 'brown', label: '深棕白噪' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSoundChange(item.id)}
                    className={`py-2 text-xs font-medium rounded-lg border transition-colors ${
                      soundKind === item.id
                        ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 text-[#2563EB] dark:text-[#60A5FA]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {soundKind !== 'off' && (
                <div className="flex items-center gap-3">
                  <label htmlFor="ambient-volume" className="text-xs text-slate-500 shrink-0">
                    音量
                  </label>
                  <input
                    id="ambient-volume"
                    type="range"
                    min={0.05}
                    max={0.45}
                    step={0.05}
                    value={volume}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setVolume(next);
                      ambientAudio.setVolume(next);
                    }}
                    className="flex-1 accent-[#2563EB]"
                  />
                </div>
              )}
            </div>
          </section>

          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">专注记录</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                今日 {stats.todayMinutes}m · 累计 {stats.totalMinutes}m
              </span>
            </div>
            {sessions.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">暂无专注记录。</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                {sessions.slice(0, 8).map((s) => (
                  <li key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {s.taskTitle || '自由专注时段'}
                      </p>
                      <p className="text-slate-400 font-mono tabular-nums">
                        {s.completedAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {s.durationMinutes} 分钟
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
