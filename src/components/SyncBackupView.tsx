import { useRef, useState } from 'react';
import {
  Cloud,
  CloudUpload,
  Download,
  FileText,
  History,
  LogIn,
  LogOut,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from '../services/firebase';
import type { BackupSnapshot, SyncState, WorkspaceData } from '../types/workspace';
import { buildBackupPayload, buildKnowledgeMarkdownBundle } from '../utils/workspaceLogic';

interface SyncBackupViewProps {
  data: WorkspaceData;
  user: User | null;
  syncState: SyncState;
  lastSyncedAt: string | null;
  syncError: string | null;
  localSnapshots: BackupSnapshot[];
  cloudSnapshots: BackupSnapshot[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPushLocalToCloud: () => Promise<{ ok: boolean; count: number; error?: string }>;
  onCreateSnapshot: (label?: string) => BackupSnapshot;
  onRestoreSnapshot: (id: string) => { ok: boolean; error?: string };
  onDeleteSnapshot: (id: string) => void;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string };
  onResetDemo: () => void;
}

const RECOMMENDED_MODULES = [
  {
    title: '01. 每日习惯与连续打卡（已内置于概览）',
    detail: '把阅读、运动、复盘等长期复利动作量化为每周达成率与连续天数。',
  },
  {
    title: '02. OKR 与季度目标拆解（已内置）',
    detail: '建立「年度愿景 → 季度目标 → 关键结果 → 每日任务」的自顶向下对齐链路。',
  },
  {
    title: '03. 稍后阅读与灵感剪藏箱（已内置）',
    detail: '集中保存网页书签、书籍摘录与播客笔记，定期提炼归档至知识库。',
  },
  {
    title: '04. 订阅账单与时间精力复盘（已内置）',
    detail: '追踪周期性工具订阅续费提醒，结合专注时长周报评估个人精力投入回报。',
  },
];

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function SyncBackupView({
  data,
  user,
  syncState,
  lastSyncedAt,
  syncError,
  localSnapshots,
  cloudSnapshots,
  onSignIn,
  onSignOut,
  onPushLocalToCloud,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onImportJson,
  onResetDemo,
}: SyncBackupViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [snapLabel, setSnapLabel] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pushing, setPushing] = useState(false);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleExportJson = () => {
    const payload = buildBackupPayload(data);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `fangcun-workspace-backup-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    showNotice('ok', '已导出完整 JSON 工作台备份文件');
  };

  const handleExportMarkdown = () => {
    const md = buildKnowledgeMarkdownBundle(data.articles);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`fangcun-knowledge-${stamp}.md`, md, 'text/markdown;charset=utf-8');
    showNotice('ok', `已导出 ${data.articles.length} 篇知识库文档为 Markdown`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      if (res.ok) {
        showNotice('ok', '已从备份文件成功恢复全部工作台数据');
      } else {
        showNotice('err', res.error ?? '恢复失败');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const snap = onCreateSnapshot(snapLabel);
    setSnapLabel('');
    showNotice('ok', `已创建快照「${snap.label}」`);
  };

  const handlePushCloud = async () => {
    setPushing(true);
    const res = await onPushLocalToCloud();
    setPushing(false);
    if (res.ok) {
      showNotice('ok', `已将本地 ${res.count} 条记录同步上传至云端`);
    } else {
      showNotice('err', res.error ?? '云端推送失败');
    }
  };

  const totalItems =
    data.tasks.length +
    data.events.length +
    data.articles.length +
    data.notes.length +
    data.focusSessions.length +
    data.habits.length +
    (data.reviews?.length ?? 0) +
    (data.objectives?.length ?? 0) +
    (data.clips?.length ?? 0) +
    (data.subscriptions?.length ?? 0);

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          跨平台同步与备份
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          通过云端账号在桌面与移动设备间实时同步，并随时保留离线 JSON / Markdown 归档
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-[#16A34A] dark:text-emerald-300'
              : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-[#DC2626] dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Section 1: Real-time Cloud Sync (Firebase Auth + Firestore) */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cloud className="w-5 h-5 text-[#2563EB] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Firebase 云端跨设备实时同步
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {user
                  ? `当前已登录 ${user.email || user.displayName} · 状态：${
                      syncState === 'synced' ? '实时同步中' : syncState === 'syncing' ? '同步连接中' : '同步受限'
                    }${lastSyncedAt ? ` · 最近同步 ${lastSyncedAt.slice(11, 19)}` : ''}`
                  : '当前使用浏览器本地离线存储，登录 Google 账号即可开启多端云端实时同步'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => void handlePushCloud()}
                  disabled={pushing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
                >
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                  {pushing ? '正在上传...' : '推送当前数据至云端'}
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  退出登录
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                使用 Google 账号登录同步
              </button>
            )}
          </div>
        </div>

        {syncError && (
          <p role="alert" className="text-xs text-[#DC2626] dark:text-red-400 break-words">
            云端同步提示：{syncError}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">当前数据总量</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {totalItems} 条
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">任务 / 日程</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {data.tasks.length} / {data.events.length}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">知识库 / 记事本</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {data.articles.length} / {data.notes.length}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">OKR / 剪藏 / 订阅</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {data.objectives?.length ?? 0} / {data.clips?.length ?? 0} / {data.subscriptions?.length ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Portable Export / Import & Snapshots */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            便携导出与文件恢复
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            遵循 3-2-1 个人数字资产备份策略，可随时导出开放格式文件，无平台锁定风险。
          </p>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleExportJson}
              className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                导出完整工作台备份 (.json)
              </span>
              <span className="text-xs text-slate-400">可完整还原</span>
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                导出知识库合集 (.md)
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {data.articles.length} 篇
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              aria-label="选择 JSON 备份文件导入"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Upload className="w-4 h-4 text-slate-500" aria-hidden="true" />
                从 JSON 备份文件恢复
              </span>
              <span className="text-xs text-slate-400">自动校验格式</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetDemo();
                showNotice('ok', '已重置为初始示例工作台数据');
              }}
              className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="flex items-center gap-2">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                恢复默认示例数据
              </span>
            </button>
          </div>
        </section>

        {/* Versioned Snapshots */}
        <section className="xl:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              版本快照时间线
            </h2>
          </div>

          <form onSubmit={handleCreateSnapshot} className="flex gap-2">
            <input
              type="text"
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
              placeholder="快照备注，例如：季度规划定稿前"
              aria-label="版本快照名称"
              className="flex-1 px-3.5 py-2 text-sm bg-[#F8F9FA] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
            >
              创建快照
            </button>
          </form>

          {localSnapshots.length === 0 && cloudSnapshots.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              尚未创建版本快照。点击上方按钮可在大改动前留存一键回滚点。
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {localSnapshots.map((snap) => (
                <li key={snap.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {snap.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {snap.createdAt.slice(0, 16).replace('T', ' ')} · {snap.summary} ·{' '}
                      {(snap.payloadSize / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const res = onRestoreSnapshot(snap.id);
                        showNotice(res.ok ? 'ok' : 'err', res.ok ? `已回滚至快照「${snap.label}」` : res.error ?? '回滚失败');
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded"
                    >
                      还原
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label={`删除快照「${snap.label}」`}
                      className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Section 3: Thoughtful Expansion Roadmap Suggestions */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
          超级个人工作台进阶模块建议
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          除核心五大模块外，以下扩展方向能进一步打通个人「目标 → 执行 → 沉淀 → 复盘」闭环：
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          {RECOMMENDED_MODULES.map((item) => (
            <div key={item.title} className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
