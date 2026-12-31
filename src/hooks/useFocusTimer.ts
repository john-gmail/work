import { useCallback, useEffect, useState } from 'react';
import { ambientAudio, type AmbientSoundKind } from '../services/ambientAudio';
import type { FocusModeType, TaskItem } from '../types/workspace';

export const FOCUS_DEFAULT_MINUTES: Record<FocusModeType, number> = {
  focus: 25,
  short_break: 5,
  long_break: 15,
};

export const FOCUS_MODE_LABELS: Record<FocusModeType, string> = {
  focus: '深度专注',
  short_break: '短时休息',
  long_break: '长时恢复',
};

interface UseFocusTimerOptions {
  tasks: TaskItem[];
  onLogSession: (input: {
    mode: FocusModeType;
    durationMinutes: number;
    taskId?: string;
    taskTitle?: string;
  }) => void;
}

export interface FocusTimerController {
  mode: FocusModeType;
  focusPreset: number;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  selectedTaskId: string;
  soundKind: AmbientSoundKind;
  volume: number;
  statusMessage: string;
  isActive: boolean;
  setSelectedTaskId: (taskId: string) => void;
  selectTaskAndPrepare: (taskId: string) => void;
  toggleRunning: () => void;
  switchMode: (nextMode: FocusModeType) => void;
  applyFocusPreset: (mins: number) => void;
  reset: () => void;
  manualLog: () => void;
  setSound: (kind: AmbientSoundKind) => void;
  updateVolume: (next: number) => void;
}

/**
 * 全局专注番茄钟 Hook：将计时与环境音状态提升至应用外壳层，
 * 确保在 5 个工作空间间切换时不中断计时，并驱动顶栏迷你专注胶囊。
 */
export function useFocusTimer({ tasks, onLogSession }: UseFocusTimerOptions): FocusTimerController {
  const [mode, setMode] = useState<FocusModeType>('focus');
  const [focusPreset, setFocusPreset] = useState<number>(25);
  const [totalSeconds, setTotalSeconds] = useState<number>(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(() => {
    const firstActive = tasks.find((t) => t.status !== 'done');
    return firstActive?.id ?? '';
  });
  const [soundKind, setSoundKind] = useState<AmbientSoundKind>('off');
  const [volume, setVolume] = useState<number>(0.22);
  const [statusMessage, setStatusMessage] = useState<string>('');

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
          setStatusMessage(`已完成 ${durationMin} 分钟${FOCUS_MODE_LABELS[mode]}并自动记入统计`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, mode, totalSeconds, selectedTaskId, tasks, onLogSession]);

  const switchMode = useCallback(
    (nextMode: FocusModeType) => {
      setRunning(false);
      setMode(nextMode);
      const mins = nextMode === 'focus' ? focusPreset : FOCUS_DEFAULT_MINUTES[nextMode];
      setTotalSeconds(mins * 60);
      setRemainingSeconds(mins * 60);
      setStatusMessage('');
    },
    [focusPreset],
  );

  const applyFocusPreset = useCallback(
    (mins: number) => {
      setFocusPreset(mins);
      if (mode === 'focus') {
        setRunning(false);
        setTotalSeconds(mins * 60);
        setRemainingSeconds(mins * 60);
      }
    },
    [mode],
  );

  const reset = useCallback(() => {
    setRunning(false);
    setRemainingSeconds(totalSeconds);
    setStatusMessage('');
  }, [totalSeconds]);

  const manualLog = useCallback(() => {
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
    setStatusMessage(`已记录 ${durationMin} 分钟${FOCUS_MODE_LABELS[mode]}`);
  }, [mode, totalSeconds, selectedTaskId, tasks, onLogSession]);

  const setSound = useCallback(
    (kind: AmbientSoundKind) => {
      setSoundKind(kind);
      if (kind === 'off') {
        ambientAudio.stop();
      } else {
        ambientAudio.start(kind, volume);
      }
    },
    [volume],
  );

  const updateVolume = useCallback((next: number) => {
    setVolume(next);
    ambientAudio.setVolume(next);
  }, []);

  const toggleRunning = useCallback(() => {
    setRunning((prev) => {
      if (!prev && remainingSeconds === 0) {
        setRemainingSeconds(totalSeconds);
      }
      return !prev;
    });
  }, [remainingSeconds, totalSeconds]);

  const selectTaskAndPrepare = useCallback((taskId: string) => {
    setSelectedTaskId(taskId);
    setStatusMessage('');
  }, []);

  const isActive = running || (remainingSeconds > 0 && remainingSeconds < totalSeconds);

  return {
    mode,
    focusPreset,
    totalSeconds,
    remainingSeconds,
    running,
    selectedTaskId,
    soundKind,
    volume,
    statusMessage,
    isActive,
    setSelectedTaskId,
    selectTaskAndPrepare,
    toggleRunning,
    switchMode,
    applyFocusPreset,
    reset,
    manualLog,
    setSound,
    updateVolume,
  };
}
