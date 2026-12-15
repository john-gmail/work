import { useMemo, useState } from 'react';
import { Bell, Check, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { ScheduleEvent } from '../types/workspace';
import { buildMonthGrid, formatDateISO, getUpcomingEvents } from '../utils/workspaceLogic';

interface ScheduleViewProps {
  events: ScheduleEvent[];
  onAddEvent: (input: {
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    location?: string;
    reminderMinutes?: number;
    notes?: string;
  }) => { ok: boolean; error?: string };
  onUpdateEvent: (
    id: string,
    patch: Partial<
      Pick<ScheduleEvent, 'title' | 'date' | 'startTime' | 'endTime' | 'location' | 'reminderMinutes' | 'notes' | 'completed'>
    >,
  ) => void;
  onDeleteEvent: (id: string) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export function ScheduleView({
  events,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
}: ScheduleViewProps) {
  const todayIso = formatDateISO(new Date());
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [notifyStatus, setNotifyStatus] = useState<string>('');

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>();
    for (const evt of events) {
      const list = map.get(evt.date) ?? [];
      list.push(evt);
      map.set(evt.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [events]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];
  const upcomingReminders = useMemo(() => getUpcomingEvents(events, todayIso, 6), [events, todayIso]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const openNewEvent = () => {
    setTitle('');
    setDate(selectedDate);
    setStartTime('10:00');
    setEndTime('11:00');
    setLocation('');
    setReminderMinutes(15);
    setNotes('');
    setFormError('');
    setShowForm(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddEvent({
      title,
      date,
      startTime,
      endTime,
      location,
      reminderMinutes,
      notes,
    });
    if (!res.ok) {
      setFormError(res.error ?? '创建日程失败');
      return;
    }
    setSelectedDate(date);
    setShowForm(false);
    setFormError('');
  };

  const requestBrowserReminder = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifyStatus('当前浏览器不支持桌面通知');
      return;
    }
    if (Notification.permission === 'granted') {
      setNotifyStatus('桌面日程提醒已开启');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifyStatus(perm === 'granted' ? '已授权桌面日程提醒' : '未授予桌面通知权限，将使用工作台内提醒');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            日程与提醒
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            规划每日时间块与关键会议，设置提前提醒避免遗漏
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void requestBrowserReminder()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            开启提醒通知
          </button>
          <button
            type="button"
            onClick={openNewEvent}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            新建日程
          </button>
        </div>
      </div>

      {notifyStatus && (
        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 px-3.5 py-2 rounded-lg">
          {notifyStatus}
        </p>
      )}

      {showForm && (
        <section
          aria-label="新建日程表单"
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">新建日程与提醒</h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="关闭日程表单"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="evt-title" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  日程主题
                </label>
                <input
                  id="evt-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="例如：架构方案评审、牙科复诊"
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="evt-location" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  地点或链接
                </label>
                <input
                  id="evt-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="会议室、书房或线上链接"
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="evt-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  日期
                </label>
                <input
                  id="evt-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="evt-start" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  开始时间
                </label>
                <input
                  id="evt-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="evt-end" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  结束时间
                </label>
                <input
                  id="evt-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="evt-reminder" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  提前提醒
                </label>
                <select
                  id="evt-reminder"
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value={0}>准时提醒</option>
                  <option value={5}>提前 5 分钟</option>
                  <option value={15}>提前 15 分钟</option>
                  <option value={30}>提前 30 分钟</option>
                  <option value={60}>提前 1 小时</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="evt-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                日程备注
              </label>
              <input
                id="evt-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="会前准备事项或补充说明..."
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2">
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
                保存日程
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Month Calendar */}
        <section className="xl:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {viewYear} 年 {String(viewMonth + 1).padStart(2, '0')} 月
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="上个月"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = new Date();
                  setViewYear(t.getFullYear());
                  setViewMonth(t.getMonth());
                  setSelectedDate(todayIso);
                }}
                className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#2563EB] rounded"
              >
                今天
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="下个月"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400 dark:text-slate-500 mb-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1 font-medium">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const isSelected = cell.dateIso === selectedDate;
              const isToday = cell.dateIso === todayIso;
              const count = eventsByDate.get(cell.dateIso)?.length ?? 0;
              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateIso)}
                  aria-label={`选择日期 ${cell.dateIso}${count > 0 ? `，共 ${count} 项日程` : ''}`}
                  aria-pressed={isSelected}
                  className={`h-10 rounded-lg flex flex-col items-center justify-center font-mono tabular-nums text-xs transition-colors ${
                    isSelected
                      ? 'bg-[#2563EB] text-white font-semibold'
                      : isToday
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                        : cell.inCurrentMonth
                          ? 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'text-slate-400 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span>{cell.day}</span>
                  <span
                    className={`mt-0.5 text-[10px] leading-none ${
                      count > 0
                        ? isSelected
                          ? 'text-white/90'
                          : 'text-[#2563EB] dark:text-[#60A5FA]'
                        : 'invisible'
                    }`}
                    aria-hidden="true"
                  >
                    •
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Agenda + Upcoming Queue */}
        <div className="xl:col-span-7 space-y-6">
          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedDate} 日程安排
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  共 {selectedDayEvents.length} 项日程
                </p>
              </div>
              <button
                type="button"
                onClick={openNewEvent}
                className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                + 添加至当日
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                当日暂无日程安排，点击右上角即可添加时间块。
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedDayEvents.map((evt) => (
                  <li key={evt.id} className="py-3.5 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onUpdateEvent(evt.id, { completed: !evt.completed })}
                        aria-label={`${evt.completed ? '恢复' : '完成'}日程「${evt.title}」`}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          evt.completed
                            ? 'bg-[#16A34A] border-[#16A34A] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-[#2563EB]'
                        }`}
                      >
                        {evt.completed && <Check className="w-3 h-3" aria-hidden="true" />}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            evt.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {evt.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {evt.startTime}–{evt.endTime}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{evt.location || '未指定地点'}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {evt.reminderMinutes === 0
                              ? '准时提醒'
                              : `提前 ${evt.reminderMinutes} 分钟提醒`}
                          </span>
                        </div>
                        {evt.notes && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{evt.notes}</p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(evt.id)}
                      aria-label={`删除日程「${evt.title}」`}
                      className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              即将触发的提醒队列
            </h2>
            {upcomingReminders.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">暂无待触发的后续提醒。</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingReminders.map((evt) => (
                  <li key={evt.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {evt.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {evt.date} {evt.startTime} · 提前 {evt.reminderMinutes}m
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
