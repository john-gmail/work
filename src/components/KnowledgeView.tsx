import { useEffect, useMemo, useState } from 'react';
import { Folder, Pin, Plus, Search, Trash2 } from 'lucide-react';
import type { KnowledgeArticle } from '../types/workspace';
import { parseInlineMarkdown, parseMarkdownBlocks } from '../utils/workspaceLogic';

interface KnowledgeViewProps {
  articles: KnowledgeArticle[];
  initialArticleId?: string | null;
  onAddArticle: (input: {
    title: string;
    folder: string;
    content: string;
    tags: string[];
    pinned?: boolean;
  }) => { ok: boolean; error?: string; item?: KnowledgeArticle };
  onUpdateArticle: (
    id: string,
    patch: Partial<Pick<KnowledgeArticle, 'title' | 'folder' | 'content' | 'tags' | 'pinned'>>,
  ) => void;
  onDeleteArticle: (id: string) => void;
}

export function KnowledgeView({
  articles,
  initialArticleId,
  onAddArticle,
  onUpdateArticle,
  onDeleteArticle,
}: KnowledgeViewProps) {
  const [selectedFolder, setSelectedFolder] = useState<string>('全部');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialArticleId ?? articles[0]?.id ?? null);
  const [editorMode, setEditorMode] = useState<'preview' | 'edit' | 'split'>('split');

  // Local draft fields for clean editing without spamming cloud writes on every keystroke
  const [draftTitle, setDraftTitle] = useState('');
  const [draftFolder, setDraftFolder] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (initialArticleId) {
      setSelectedId(initialArticleId);
    }
  }, [initialArticleId]);

  const folders = useMemo(() => {
    const set = new Set<string>(['方法论', '效率手册', '数字资产']);
    for (const a of articles) {
      if (a.folder) set.add(a.folder);
    }
    return ['全部', ...Array.from(set)];
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...articles]
      .filter((a) => {
        if (selectedFolder !== '全部' && a.folder !== selectedFolder) return false;
        if (q) {
          const hay = `${a.title} ${a.folder} ${a.content} ${a.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [articles, selectedFolder, search]);

  const activeArticle = useMemo(
    () => articles.find((a) => a.id === selectedId) ?? filteredArticles[0] ?? null,
    [articles, selectedId, filteredArticles],
  );

  useEffect(() => {
    if (activeArticle) {
      setDraftTitle(activeArticle.title);
      setDraftFolder(activeArticle.folder);
      setDraftTags(activeArticle.tags.join(', '));
      setDraftContent(activeArticle.content);
    }
  }, [activeArticle?.id]);

  const parsedBlocks = useMemo(() => parseMarkdownBlocks(draftContent), [draftContent]);

  const handleCreateNew = () => {
    const folder = selectedFolder === '全部' ? '方法论' : selectedFolder;
    const res = onAddArticle({
      title: '新建知识文档',
      folder,
      tags: ['沉淀'],
      content: '# 新建知识文档\n\n在此记录结构化思考、项目复盘或技术方案。\n\n## 关键要点\n- 待补充要点 1\n- 待补充要点 2\n',
    });
    if (res.ok && res.item) {
      setSelectedId(res.item.id);
      setEditorMode('split');
    }
  };

  const handleSaveDraft = () => {
    if (!activeArticle) return;
    const cleanTitle = draftTitle.trim();
    if (!cleanTitle) return;
    const tags = draftTags
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
    onUpdateArticle(activeArticle.id, {
      title: cleanTitle,
      folder: draftFolder.trim() || '未分类',
      tags,
      content: draftContent,
    });
    setSavedNotice('已保存');
    setTimeout(() => setSavedNotice(''), 1600);
  };

  const handleDeleteCurrent = () => {
    if (!activeArticle) return;
    const next = filteredArticles.find((a) => a.id !== activeArticle.id);
    onDeleteArticle(activeArticle.id);
    setSelectedId(next?.id ?? null);
  };

  const wordCount = draftContent.replace(/\s+/g, '').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            个人知识库
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            按主题目录沉淀长期可复用知识，支持 Markdown 双栏编辑与实时预览
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          新建文档
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Pane: Folder + Document Index */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索文档标题、正文或标签..."
                aria-label="搜索知识库"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(folder)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    selectedFolder === folder
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Folder className="w-3 h-3" aria-hidden="true" />
                  {folder}
                </button>
              ))}
            </div>
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[560px] overflow-y-auto">
            {filteredArticles.length === 0 ? (
              <li className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                暂无匹配文档
              </li>
            ) : (
              filteredArticles.map((article) => {
                const isActive = activeArticle?.id === article.id;
                return (
                  <li key={article.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(article.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors ${
                        isActive
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-medium truncate ${
                            isActive
                              ? 'text-[#2563EB] dark:text-[#60A5FA]'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {article.title}
                        </span>
                        {article.pinned && (
                          <Pin className="w-3 h-3 text-slate-400 shrink-0" aria-label="已置顶" />
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{article.folder}</span>
                        {article.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{article.tags.join(' / ')}</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        {/* Right Pane: Editor + Live Preview */}
        <section className="lg:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {!activeArticle ? (
            <div className="py-20 px-6 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">选择左侧文档或新建一篇 Markdown 知识笔记。</p>
              <button
                type="button"
                onClick={handleCreateNew}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
              >
                创建首篇文档
              </button>
            </div>
          ) : (
            <>
              {/* Document Meta Toolbar */}
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1120] border border-transparent dark:border-slate-800 rounded-lg">
                  {(['edit', 'split', 'preview'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEditorMode(m)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        editorMode === m
                          ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {m === 'edit' ? '编辑' : m === 'split' ? '双栏' : '预览'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {wordCount} 字
                  </span>
                  {savedNotice && (
                    <span className="text-xs text-[#16A34A] dark:text-emerald-400">{savedNotice}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => onUpdateArticle(activeArticle.id, { pinned: !activeArticle.pinned })}
                    aria-label={activeArticle.pinned ? '取消置顶文档' : '置顶文档'}
                    className={`p-1.5 rounded-md transition-colors ${
                      activeArticle.pinned
                        ? 'text-[#2563EB] bg-blue-50 dark:bg-blue-950/40'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCurrent}
                    aria-label={`删除文档「${activeArticle.title}」`}
                    className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-md"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
                  >
                    保存文档
                  </button>
                </div>
              </div>

              {/* Editable Title & Metadata Row */}
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 space-y-3">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onBlur={handleSaveDraft}
                  aria-label="文档标题"
                  className="w-full text-lg font-bold bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <label htmlFor="doc-folder" className="text-slate-500 dark:text-slate-400 shrink-0">
                      所属目录
                    </label>
                    <input
                      id="doc-folder"
                      type="text"
                      value={draftFolder}
                      onChange={(e) => setDraftFolder(e.target.value)}
                      onBlur={handleSaveDraft}
                      className="flex-1 px-2.5 py-1 bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="doc-tags" className="text-slate-500 dark:text-slate-400 shrink-0">
                      主题标签
                    </label>
                    <input
                      id="doc-tags"
                      type="text"
                      value={draftTags}
                      onChange={(e) => setDraftTags(e.target.value)}
                      onBlur={handleSaveDraft}
                      placeholder="用逗号分隔，如：架构, 复盘"
                      className="flex-1 px-2.5 py-1 bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              </div>

              {/* Editor / Preview Area */}
              <div
                className={`grid ${
                  editorMode === 'split' ? 'grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800' : 'grid-cols-1'
                } min-h-[420px]`}
              >
                {(editorMode === 'edit' || editorMode === 'split') && (
                  <textarea
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    onBlur={handleSaveDraft}
                    aria-label="Markdown 正文编辑器"
                    placeholder="使用 Markdown 编写文档：# 标题、- 列表、- [ ] 待办、> 引用..."
                    className="w-full h-[460px] p-5 text-sm font-mono leading-relaxed bg-[#F8F9FA]/60 dark:bg-[#0B1120]/60 text-slate-800 dark:text-slate-200 focus:outline-none resize-none"
                  />
                )}

                {(editorMode === 'preview' || editorMode === 'split') && (
                  <article className="p-5 h-[460px] overflow-y-auto space-y-3 text-sm leading-7 text-slate-700 dark:text-slate-300">
                    {parsedBlocks.length === 0 ? (
                      <p className="text-slate-400">暂无正文内容</p>
                    ) : (
                      parsedBlocks.map((block, idx) => {
                        const renderInline = (raw: string) =>
                          parseInlineMarkdown(raw).map((seg, segIdx) => {
                            if (seg.type === 'bold') {
                              return (
                                <strong key={segIdx} className="font-semibold text-slate-900 dark:text-slate-100">
                                  {seg.text}
                                </strong>
                              );
                            }
                            if (seg.type === 'code') {
                              return (
                                <code
                                  key={segIdx}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200"
                                >
                                  {seg.text}
                                </code>
                              );
                            }
                            return <span key={segIdx}>{seg.text}</span>;
                          });

                        if (block.type === 'h1') {
                          return (
                            <h1 key={idx} className="text-xl font-bold text-slate-900 dark:text-slate-100 pt-1">
                              {block.text}
                            </h1>
                          );
                        }
                        if (block.type === 'h2') {
                          return (
                            <h2 key={idx} className="text-base font-semibold text-slate-900 dark:text-slate-100 pt-3">
                              {block.text}
                            </h2>
                          );
                        }
                        if (block.type === 'h3') {
                          return (
                            <h3 key={idx} className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-2">
                              {block.text}
                            </h3>
                          );
                        }
                        if (block.type === 'bullet') {
                          return (
                            <div key={idx} className="flex items-start gap-2 pl-1">
                              <span className="text-slate-400 select-none">•</span>
                              <span>{renderInline(block.text)}</span>
                            </div>
                          );
                        }
                        if (block.type === 'checkbox') {
                          return (
                            <div key={idx} className="flex items-start gap-2 pl-1">
                              <span className="font-mono text-xs mt-1 text-slate-500">
                                {block.checked ? '[✓]' : '[ ]'}
                              </span>
                              <span className={block.checked ? 'line-through text-slate-400' : ''}>
                                {renderInline(block.text)}
                              </span>
                            </div>
                          );
                        }
                        if (block.type === 'quote') {
                          return (
                            <blockquote
                              key={idx}
                              className="px-4 py-2.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 italic"
                            >
                              {renderInline(block.text)}
                            </blockquote>
                          );
                        }
                        if (block.type === 'code') {
                          return (
                            <pre
                              key={idx}
                              className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto"
                            >
                              <code>{block.code}</code>
                            </pre>
                          );
                        }
                        if (block.type === 'hr') {
                          return <hr key={idx} className="border-slate-200 dark:border-slate-800 my-3" />;
                        }
                        return <p key={idx}>{renderInline(block.text)}</p>;
                      })
                    )}
                  </article>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
