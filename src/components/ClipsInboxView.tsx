import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookMarked,
  BookOpen,
  ExternalLink,
  Globe,
  Headphones,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ClipItem, ClipSourceType, ClipStatus } from '../types/workspace';
import { isSafeHttpUrl } from '../utils/validation';
import { buildClipMarkdownArchive } from '../utils/workspaceLogic';

interface ClipsInboxViewProps {
  clips: ClipItem[];
  onAddClip: (input: {
    title: string;
    sourceType?: ClipSourceType;
    sourceUrl?: string;
    sourceName?: string;
    excerpt: string;
    takeaway?: string;
    tags?: string[];
  }) => { ok: boolean; item?: ClipItem; error?: string };
  onUpdateClip: (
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
  ) => void;
  onDeleteClip: (id: string) => void;
  onArchiveClipToKnowledge: (input: {
    title: string;
    folder: string;
    content: string;
    tags: string[];
  }) => { ok: boolean; item?: { id: string }; error?: string };
  onOpenKnowledgeArticle: (articleId: string) => void;
}

const SOURCE_LABELS: Record<'all' | ClipSourceType, string> = {
  all: '全部来源',
  web: '网页链接',
  book: '书籍摘录',
  podcast: '播客要点',
};

const STATUS_LABELS: Record<'all' | ClipStatus, string> = {
  all: '全部',
  unread: '待阅读',
  distilled: '已提炼',
  archived: '已归档',
};

function SourceIcon({ type, className = 'w-4 h-4' }: { type: ClipSourceType; className?: string }) {
  if (type === 'book') return <BookMarked className={className} aria-hidden="true" />;
  if (type === 'podcast') return <Headphones className={className} aria-hidden="true" />;
  return <Globe className={className} aria-hidden="true" />;
}

export function ClipsInboxView({
  clips,
  onAddClip,
  onUpdateClip,
  onDeleteClip,
  onArchiveClipToKnowledge,
  onOpenKnowledgeArticle,
}: ClipsInboxViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ClipStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | ClipSourceType>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(clips[0]?.id ?? null);

  // New clip form state
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<ClipSourceType>('web');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [takeaway, setTakeaway] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [formError, setFormError] = useState('');

  // Right-pane takeaway draft for active clip
  const [activeTakeaway, setActiveTakeaway] = useState('');
  const [feedback, setFeedback] = useState('');

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2800);
  };

  const filteredClips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clips.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && c.sourceType !== sourceFilter) return false;
      if (q) {
        const hay = `${c.title} ${c.sourceName} ${c.excerpt} ${c.takeaway} ${c.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clips, statusFilter, sourceFilter, search]);

  const activeClip = useMemo(
    () => filteredClips.find((c) => c.id === selectedId) ?? filteredClips[0] ?? null,
    [filteredClips, selectedId],
  );

  useEffect(() => {
    setActiveTakeaway(activeClip?.takeaway ?? '');
  }, [activeClip?.id, activeClip?.takeaway]);

  const handleCreateClip = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsInput
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const res = onAddClip({
      title,
      sourceType,
      sourceUrl,
      sourceName,
      excerpt,
      takeaway,
      tags,
    });
    if (!res.ok) {
      setFormError(res.error ?? '保存失败');
      return;
    }
    setShowForm(false);
    setTitle('');
    setSourceUrl('');
    setSourceName('');
    setExcerpt('');
    setTakeaway('');
    setTagsInput('');
    setFormError('');
    if (res.item) setSelectedId(res.item.id);
    notify('已收入灵感剪藏箱');
  };

  const handleSaveTakeaway = () => {
    if (!activeClip) return;
    const nextStatus: ClipStatus =
      activeClip.status === 'archived'
        ? 'archived'
        : activeTakeaway.trim().length > 0
          ? 'distilled'
          : 'unread';
    onUpdateClip(activeClip.id, {
      takeaway: activeTakeaway.trim(),
      status: nextStatus,
    });
    notify('已保存个人提炼观点');
  };

  const handleArchiveToKB = () => {
    if (!activeClip) return;
    const updatedClip: ClipItem = {
      ...activeClip,
      takeaway: activeTakeaway.trim(),
    };
    const md = buildClipMarkdownArchive(updatedClip);
    const res = onArchiveClipToKnowledge({
      title: md.title,
      folder: '剪藏提炼',
      content: md.content,
      tags: md.tags,
    });
    if (res.ok && res.item) {
      onUpdateClip(activeClip.id, {
        takeaway: activeTakeaway.trim(),
        status: 'archived',
        archivedArticleId: res.item.id,
      });
      notify('已提炼并归档至知识库「剪藏提炼」目录');
    }
  };

  const unreadCount = clips.filter((c) => c.status === 'unread').length;
  const distilledCount = clips.filter((c) => c.status === 'distilled').length;
  const archivedCount = clips.filter((c) => c.status === 'archived').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            稍后阅读与灵感剪藏箱
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            集中收纳网页链接、书摘与播客要点，写下个人思考后一键提炼归档至知识库
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setShowForm((v) => !v);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          新增剪藏
        </button>
      </div>

      {/* Create Clip Panel */}
      {showForm && (
        <section
          aria-label="新增剪藏内容"
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">收纳新链接 / 摘录</h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="取消新增剪藏"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleCreateClip} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="clip-title" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  标题
                </label>
                <input
                  id="clip-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="文章标题、书摘主题或播客单集名..."
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="clip-source-type" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  来源类型
                </label>
                <select
                  id="clip-source-type"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as ClipSourceType)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="web">网页链接</option>
                  <option value="book">书籍摘录</option>
                  <option value="podcast">播客要点</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="clip-source-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  出处 / 作者 / 频道
                </label>
                <input
                  id="clip-source-name"
                  type="text"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="例如：《原则》、某专栏或播客名"
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="clip-url" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  原始链接（可选）
                </label>
                <input
                  id="clip-url"
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div>
                <label htmlFor="clip-tags" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  主题标签（空格或逗号分隔）
                </label>
                <input
                  id="clip-tags"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="例如：产品思考, 写作"
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="clip-excerpt" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                核心摘录 / 要点记录
              </label>
              <textarea
                id="clip-excerpt"
                rows={3}
                value={excerpt}
                onChange={(e) => {
                  setExcerpt(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="粘贴原文金句、书摘段落或播客时间戳要点..."
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB] resize-y"
              />
            </div>

            <div>
              <label htmlFor="clip-takeaway" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                初步启发（可选）
              </label>
              <textarea
                id="clip-takeaway"
                rows={2}
                value={takeaway}
                onChange={(e) => setTakeaway(e.target.value)}
                placeholder="用自己的话总结启发或准备尝试的行动..."
                className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#DC2626]">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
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
                存入剪藏箱
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter & Summary Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#111827] border border-transparent dark:border-slate-800 rounded-lg self-start">
          {(['all', 'unread', 'distilled', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {STATUS_LABELS[st]}
              {st === 'unread' && unreadCount > 0 ? ` (${unreadCount})` : ''}
              {st === 'distilled' && distilledCount > 0 ? ` (${distilledCount})` : ''}
              {st === 'archived' && archivedCount > 0 ? ` (${archivedCount})` : ''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="按来源类型筛选剪藏"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | ClipSourceType)}
            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]"
          >
            <option value="all">全部来源</option>
            <option value="web">网页链接</option>
            <option value="book">书籍摘录</option>
            <option value="podcast">播客要点</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索标题、摘录或标签..."
              aria-label="搜索剪藏"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-[#16A34A] dark:text-emerald-300"
        >
          {feedback}
        </div>
      )}

      {/* Main Split Reader & Distillation Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left List (5 cols) */}
        <section className="xl:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredClips.length === 0 ? (
            <div className="py-14 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
              当前筛选条件下暂无剪藏条目。
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredClips.map((clip) => {
                const isSelected = activeClip?.id === clip.id;
                return (
                  <li key={clip.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(clip.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors ${
                        isSelected
                          ? 'bg-blue-50/60 dark:bg-blue-950/25'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <SourceIcon type={clip.sourceType} className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                          <span className="truncate">{clip.sourceName || SOURCE_LABELS[clip.sourceType]}</span>
                        </span>
                        <span
                          className={`shrink-0 ${
                            clip.status === 'archived'
                              ? 'text-[#16A34A] dark:text-emerald-400'
                              : clip.status === 'distilled'
                                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                                : 'text-slate-400'
                          }`}
                        >
                          {STATUS_LABELS[clip.status]}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                        {clip.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {clip.excerpt}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Detail & Distillation Pane (7 cols) */}
        <section className="xl:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          {!activeClip ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              从左侧选择一条剪藏开始阅读与提炼。
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top Meta & Actions */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA] font-medium">
                      <SourceIcon type={activeClip.sourceType} className="w-3.5 h-3.5" />
                      {SOURCE_LABELS[activeClip.sourceType]}
                    </span>
                    {activeClip.sourceName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeClip.sourceName}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeClip.createdAt.slice(0, 10)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{STATUS_LABELS[activeClip.status]}</span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {activeClip.title}
                  </h2>
                  {activeClip.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {activeClip.tags.map((tag) => (
                        <span key={tag} className="font-mono">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {activeClip.sourceUrl && isSafeHttpUrl(activeClip.sourceUrl) && (
                    <a
                      href={activeClip.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="打开原始链接"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      原文
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteClip(activeClip.id)}
                    aria-label={`删除剪藏「${activeClip.title}」`}
                    className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Excerpt Block */}
              <div>
                <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">原文摘录与要点</h3>
                <blockquote className="p-4 rounded-lg bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {activeClip.excerpt}
                </blockquote>
              </div>

              {/* Personal Takeaway Distillation */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="clip-active-takeaway"
                    className="text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    个人提炼与落地思考
                  </label>
                  <button
                    type="button"
                    onClick={handleSaveTakeaway}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    保存提炼笔记
                  </button>
                </div>
                <textarea
                  id="clip-active-takeaway"
                  rows={4}
                  value={activeTakeaway}
                  onChange={(e) => setActiveTakeaway(e.target.value)}
                  placeholder="提炼核心结论、反驳观点，或写下准备应用到自己工作流中的具体做法..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] resize-y"
                />
              </div>

              {/* Footer Archive Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  {activeClip.archivedArticleId && (
                    <button
                      type="button"
                      onClick={() => onOpenKnowledgeArticle(activeClip.archivedArticleId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      在知识库中查看
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleArchiveToKB}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                >
                  <Archive className="w-4 h-4" aria-hidden="true" />
                  {activeClip.status === 'archived' ? '重新归档至知识库' : '提炼归档至知识库'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
