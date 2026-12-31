# 方寸 · 超级个人工作台

集目标 OKR、任务管理、日程提醒、剪藏箱、知识库、随手记事本、专注番茄钟、极速复盘、订阅与精力追踪，以及本地/云端同步备份于一体的现代个人效率工作台。

- **在线预览**：https://john-gmail.github.io/work/
- **仓库地址**：https://github.com/john-gmail/work

## 核心功能

### 极简 5 空间工作台架构

- **今日（今日驾驶舱）**：聚焦优先推进任务、近期日程时间轴、每日习惯打卡与随手速记，并将 OKR、未读剪藏、续费预警、复盘进度收拢为底部轻量状态提醒条。
- **计划空间**（页内二级 Tab 切换）：
  - **任务管理**：状态流转、优先级/分类筛选、截止日期、关联 OKR 及一键启动专注。
  - **日程提醒**：日期、起止时间、地点、提前提醒时长与完成状态管理。
  - **目标 OKR**：年度与季度目标管理、关键结果（KR）进度追踪与关联任务拆解。
- **专注空间**：内置番茄钟（专注 / 短休 / 长休）、任务关联计时、专注统计与基于 Web Audio API 合成的本地环境音（细雨声、深棕白噪），支持跨空间不中断计时与顶栏迷你倒计时胶囊。
- **知识空间**（页内二级 Tab 切换）：
  - **随手记**：轻量级灵感卡片，支持置顶与多种卡片色调区分。
  - **剪藏箱**：收集网页书签、书籍摘录与播客笔记，一键整理归档至知识库。
  - **知识库**：按文件夹与标签组织 Markdown 笔记，支持置顶与批量导出。
- **洞察空间**（页内二级 Tab 切换）：
  - **极速复盘**：日复盘与周复盘，支持将行动项一键转为任务或归档到知识库。
  - **精力周报**：7 日深度专注柱状图、OKR 主线专注占比与精力投向分布。
  - **订阅账单**：追踪周期性订阅服务（CNY / USD、月付 / 年付、自动续费标记与到期提醒，可一键加入日程）。
- **同步与备份**（侧边栏底部统一入口）：
  - 默认 **本地离线模式**（`localStorage` 持久化），开箱即用。
  - 支持 Google 账号登录并通过 Cloud Firestore 实现跨设备实时同步。
  - 支持本地/云端快照创建、恢复与删除，以及全量 JSON 导入导出、知识库 Markdown 打包导出与示例数据重置。

### 全局体验

- **全局检索与速记面板**：支持 `⌘K` / `Ctrl+K` 快捷键打开命令面板，全局搜索内容或快速新建任务与笔记。
- **深色 / 浅色主题切换**：内置浅色与深色两套界面外观并本地持久化。
- **响应式布局**：适配桌面端固定侧边栏与移动端抽屉导航。

## 技术栈

- **前端框架**：React 19、TypeScript、Vite 8
- **样式与动效**：Tailwind CSS v4（`@tailwindcss/vite`）、`lucide-react`、`motion`
- **认证与云端存储**：Firebase Authentication（Google 登录）、Cloud Firestore
- **音频合成**：Web Audio API（零外部音频资源依赖）
- **包管理**：Bun（含 `bun.lock`）

## 目录结构

```text
.
├── index.html                      # 应用入口 HTML
├── package.json                    # 依赖与脚本配置
├── vite.config.ts                  # Vite 构建配置
├── firestore.rules                 # Cloud Firestore 安全规则
├── firebase-applet-config.json     # Firebase 应用连接配置
├── firebase-blueprint.json         # Firebase 数据模型蓝图
├── security_spec.md                # 安全规格与攻击用例说明
├── .env.example                    # 环境变量示例
└── src/
    ├── main.tsx                    # React 挂载入口
    ├── App.tsx                     # 工作台主壳层与模块路由
    ├── index.css                   # 全局样式
    ├── components/                 # 各功能模块视图、侧边栏、命令面板与错误边界
    ├── hooks/
    │   └── useWorkspace.ts         # 工作台状态管理、本地持久化与云端同步 Hook
    ├── services/
    │   ├── firebase.ts             # Firebase 认证、Firestore 订阅与 CRUD 封装
    │   └── ambientAudio.ts         # Web Audio 环境白噪音引擎
    ├── data/
    │   └── seedWorkspace.ts        # 初始演示数据
    ├── types/
    │   └── workspace.ts            # 全局 TypeScript 数据类型定义
    └── utils/
        ├── validation.ts           # 输入校验与安全边界限制
        ├── workspaceLogic.ts       # 业务逻辑、统计聚合与 Markdown/备份处理
        └── workspaceLogic.test.ts  # 核心逻辑与校验单元测试
```

## 快速开始

### 1. 安装依赖

项目使用 Bun 管理锁文件（也可使用兼容的 Node.js 包管理器）：

```bash
bun install
```

### 2. 环境与配置（可选）

- 如需使用环境变量配置，可复制 `.env.example` 为 `.env` 并填写对应配置项：
  ```bash
  cp .env.example .env
  ```
- 云端同步依赖 `firebase-applet-config.json` 与 `firestore.rules` 中的 Firebase 项目配置；未登录或离线时应用会自动运行在本地离线模式。

### 3. 启动本地开发

```bash
bun run dev
```

开发服务器默认监听 `http://localhost:3000`。

### 4. 常用脚本

| 命令 | 说明 |
| --- | --- |
| `bun run dev` | 启动 Vite 开发服务器（端口 `3000`） |
| `bun run build` | 构建生产版本至 `dist/` |
| `bun run preview` | 本地预览生产构建产物 |
| `bun run lint` | 运行 TypeScript 类型检查（`tsc --noEmit`） |
| `bun run clean` | 清理构建产物 |

## 数据安全与权限设计

云端存储基于严格的租户隔离原则设计，详细约束见 [`security_spec.md`](./security_spec.md) 与 [`firestore.rules`](./firestore.rules)：

- 所有用户业务数据均挂载在 `/users/{userId}/...` 路径下，仅允许已验证邮箱的所有者本人读写。
- 个人敏感信息（如邮箱）拆分隔离于 `/users/{userId}/private/info`。
- `focusSessions` 与 `backups` 为只增不改的不可变审计记录，并针对字段白名单、字符串长度、数组上限与路径 ID 格式做严格校验。
