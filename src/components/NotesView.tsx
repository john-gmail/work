import { useMemo, useState } from 'react';
import { Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import type { NoteTone, QuickNote } from '../types/workspace';
import { sortQuickNotes } from '../utils/workspaceLogic';

interface NotesViewProps {
  notes: QuickNote[];
  onAddNote: (input: {
    title?: string;
    content: string;
    tone?: NoteTone;
    pinned?: boolean;
  }) => { ok: boolean; error?: string };
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<QuickNote, 'title' | 'content' | 'pinned' | 'tone'>>,
  ) => void;
  onDeleteNote: (id: string) => void;
}

const TONE_SURFACE: Record<NoteTone, string> = {
  neutral: 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800',
  slate: 'bg-slate-50 dark:bg-[#131C2E] border-slate-200 dark:border-slate-800',
  warm: 'bg-[#FAFAF7] dark:bg-[#171614] border-stone-200 dark:border-stone-800',
  cool: 'bg-[#F5F8FC] dark:bg-[#101929] border-slate-200 dark:border-slate-800',
};

const TONE_LABELS: Record<NoteTone, string> = {
  neutral: '纯白',
  slate: '浅灰',
  warm: '暖纸',
  cool: '浅蓝',
};

export function NotesView({ notes, onAddNote, onUpdateNote, onDeleteNote }: NotesViewProps) {
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tone, setTone] = useState<NoteTone>('neutral');
  const [formError, setFormError] = useState('');

  const [editingNote, setEditingNote] = useState<QuickNote | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTone, setEditTone] = useState<NoteTone>('neutral');

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortQuickNotes(notes).filter((n) => {
      if (!q) return true;
      return `${n.title} ${n.content}`.toLowerCase().includes(q);
    });
  }, [notes, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddNote({ title, content, tone });
    if (!res.ok) {
      setFormError(res.error ?? '保存失败');
      return;
    }
    setTitle('');
    setContent('');
    setTone('neutral');
    setFormError('');
  };

  const openEdit = (note: QuickNote) => {
    setEditingNote(note);
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditTone(note.tone);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNote || !editContent.trim()) return;
    onUpdateNote(editingNote.id, {
      title: editTitle.trim(),
      content: editContent.trim(),
      tone: editTone,
    });
    setEditingNote(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            随手记事本
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            零摩擦捕捉灵感、会议片段与临时清单，支持置顶与全文速查
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索记事内容..."
            aria-label="搜索记事本"
            className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      {/* Instant Capture Card */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="记事标题（可选）"
            aria-label="新记事标题"
            className="w-full text-sm font-semibold bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <textarea
            rows={3}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (formError) setFormError('');
            }}
            placeholder="写下你的想法、清单或临时片段..."
            aria-label="新记事正文"
            className="w-full text-sm bg-transparent text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none resize-none"
          />
          {formError && (
            <p role="alert" className="text-xs text-[#DC2626]">
              {formError}
            </p>
          )}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">纸面风格</span>
              {(['neutral', 'slate', 'warm', 'cool'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    tone === t
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {TONE_LABELS[t]}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              保存记事
            </button>
          </div>
        </form>
      </section>

      {/* Edit Modal */}
      {editingNote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="编辑记事"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setEditingNote(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={saveEdit}
            className="relative z-10 w-full max-w-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">编辑记事</h2>
              <button
                type="button"
                onClick={() => setEditingNote(null)}
                aria-label="关闭编辑窗口"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="标题（可选）"
              aria-label="编辑记事标题"
              className="w-full px-3 py-2 text-sm font-medium bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
            />
            <textarea
              rows={6}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              aria-label="编辑记事正文"
              className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB] resize-none"
            />
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-1">
                {(['neutral', 'slate', 'warm', 'cool'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setEditTone(t)}
                    className={`px-2 py-1 text-xs rounded ${
                      editTone === t
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {TONE_LABELS[t]}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                >
                  保存
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Notes Grid */}
      {visibleNotes.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl py-14 text-center text-sm text-slate-500 dark:text-slate-400">
          暂无记事条目，在上方输入框即可随时记录。
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleNotes.map((note) => (
            <article
              key={note.id}
              className={`border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${TONE_SURFACE[note.tone]}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                    {note.title || '无标题记事'}
                  </h2>
                  {note.pinned && (
                    <span className="text-[11px] text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                      已置顶
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed break-words">
                  {note.content}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {note.updatedAt.slice(0, 10)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                    aria-label={`${note.pinned ? '取消置顶' : '置顶'}记事「${note.title || '无标题'}」`}
                    className={`p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 ${
                      note.pinned ? 'text-[#2563EB]' : 'text-slate-400'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(note)}
                    aria-label={`编辑记事「${note.title || '无标题'}」`}
                    className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label={`删除记事「${note.title || '无标题'}」`}
                    className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-slate-200/60 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
