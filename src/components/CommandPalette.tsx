import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  CreditCard,
  Plus,
  Search,
  StickyNote,
  Target,
  X,
} from 'lucide-react';
import type { NavSection, WorkspaceData } from '../types/workspace';
import { globalSearchWorkspace, type SearchHit } from '../utils/workspaceLogic';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceData;
  onNavigate: (section: NavSection, itemId?: string) => void;
  onQuickCreateTask: (title: string) => void;
  onQuickCreateNote: (content: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  data,
  onNavigate,
  onQuickCreateTask,
  onQuickCreateNote,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const hits = useMemo(() => globalSearchWorkspace(data, query), [data, query]);

  if (!open) return null;

  const trimmed = query.trim();

  const iconForKind = (kind: SearchHit['kind']) => {
    if (kind === 'task') return <CheckSquare className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    if (kind === 'event') return <CalendarClock className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    if (kind === 'article') return <BookOpen className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    if (kind === 'review') return <ClipboardCheck className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    if (kind === 'objective') return <Target className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    if (kind === 'clip') return <Bookmark className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    if (kind === 'subscription') return <CreditCard className="w-4 h-4 text-slate-500" aria-hidden="true" />;
    return <StickyNote className="w-4 h-4 text-slate-500" aria-hidden="true" />;
  };

  const sectionForKind = (kind: SearchHit['kind']): NavSection => {
    if (kind === 'task') return 'tasks';
    if (kind === 'event') return 'schedule';
    if (kind === 'article') return 'knowledge';
    if (kind === 'review') return 'reviews';
    if (kind === 'objective') return 'okr';
    if (kind === 'clip') return 'inbox';
    if (kind === 'subscription') return 'finance';
    return 'notes';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="全局检索与快速命令"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
    >
      <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 h-13 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索任务、日程、知识库文档、记事，或直接输入快速新建..."
            aria-label="搜索工作台内容"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭命令面板"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {trimmed.length > 0 && (
            <div className="pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 space-y-1">
              <button
                type="button"
                onClick={() => {
                  onQuickCreateTask(trimmed);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <Plus className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span className="truncate">新建任务：「{trimmed}」</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickCreateNote(trimmed);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <Plus className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span className="truncate">记入随手记事本：「{trimmed}」</span>
              </button>
            </div>
          )}

          {trimmed.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              输入关键词检索全部工作台内容，或直接键入标题快速创建任务与记事。
            </div>
          ) : hits.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              未找到匹配条目，可直接使用上方快捷操作新建。
            </div>
          ) : (
            hits.map((hit) => (
              <button
                key={`${hit.kind}_${hit.id}`}
                type="button"
                onClick={() => {
                  onNavigate(sectionForKind(hit.kind), hit.id);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {iconForKind(hit.kind)}
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {hit.title}
                  </span>
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px] shrink-0">
                  {hit.subtitle}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
