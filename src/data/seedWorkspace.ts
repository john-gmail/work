import type { WorkspaceData } from '../types/workspace';
import { addDaysISO, formatDateISO, getWeekWindowForDate } from '../utils/workspaceLogic';

export function createSeedWorkspace(): WorkspaceData {
  const today = formatDateISO(new Date());
  const tomorrow = addDaysISO(today, 1);
  const inTwoDays = addDaysISO(today, 2);
  const yesterday = addDaysISO(today, -1);
  const twoDaysAgo = addDaysISO(today, -2);
  const threeDaysAgo = addDaysISO(today, -3);
  const nowIso = new Date().toISOString();

  return {
    tasks: [
      {
        id: 'task_seed_1',
        title: '整理 Q4 个人复盘与下季度核心目标',
        description: '汇总项目里程碑、关键学习沉淀，并将下季度 3 个核心目标拆解为可执行周计划。',
        status: 'in_progress',
        priority: 'high',
        category: '规划复盘',
        dueDate: today,
        objectiveId: 'okr_seed_1',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_2',
        title: '完成跨设备同步架构设计文档审阅',
        description: '确认数据导出格式兼容性、冲突合并策略及离线缓存清理机制。',
        status: 'todo',
        priority: 'high',
        category: '产品研发',
        dueDate: tomorrow,
        objectiveId: 'okr_seed_1',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_3',
        title: '整理本周阅读摘录并归档至知识库',
        description: '将《卡片笔记写作法》的核心方法整理成结构化模板，补充双链标签。',
        status: 'todo',
        priority: 'medium',
        category: '知识沉淀',
        dueDate: inTwoDays,
        objectiveId: 'okr_seed_2',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_4',
        title: '预约年度体检并更新日历提醒',
        description: '优先选择周六上午时段，提前一天设置空腹提醒。',
        status: 'todo',
        priority: 'low',
        category: '生活事务',
        dueDate: addDaysISO(today, 4),
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_5',
        title: '清理收件箱并归档已完结项目资料',
        description: '确保桌面与云盘目录一致，完成月度归档。',
        status: 'done',
        priority: 'medium',
        category: '效率整理',
        dueDate: yesterday,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    events: [
      {
        id: 'evt_seed_1',
        title: '上午深度工作时段：核心方案撰写',
        date: today,
        startTime: '09:30',
        endTime: '11:30',
        location: '书房 · 专注模式',
        reminderMinutes: 15,
        notes: '关闭即时通讯通知，配合 45 分钟番茄钟完成初稿。',
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'evt_seed_2',
        title: '周度同步与设计走查',
        date: today,
        startTime: '14:30',
        endTime: '15:30',
        location: '线上会议室',
        reminderMinutes: 10,
        notes: '重点确认交互细节与发布时间节点。',
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'evt_seed_3',
        title: '晚间慢跑与拉伸恢复',
        date: today,
        startTime: '19:30',
        endTime: '20:30',
        location: '滨江步道',
        reminderMinutes: 30,
        notes: '配速 6:00，保持有氧心率区间。',
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'evt_seed_4',
        title: '架构评审与技术债梳理',
        date: tomorrow,
        startTime: '10:00',
        endTime: '11:15',
        location: '3F 会议室 B',
        reminderMinutes: 15,
        notes: '提前准备性能基准报告。',
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'evt_seed_5',
        title: '月度个人财务与订阅项盘点',
        date: inTwoDays,
        startTime: '20:00',
        endTime: '20:45',
        location: '线上',
        reminderMinutes: 15,
        notes: '检查自动续费服务并导出本月账单备份。',
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    articles: [
      {
        id: 'doc_seed_1',
        title: '高效个人知识管理系统搭建指南（PARA 方法）',
        folder: '方法论',
        pinned: true,
        tags: ['知识管理', 'PARA', '工作流'],
        content: `# 高效个人知识管理系统搭建指南

搭建长期可用的知识库，关键不在“收藏了多少文章”，而在**随时能检索并转化为产出**。

## 一、四层目录结构
- **Projects（进行中项目）**：有明确截止日期与交付结果的当前事务。
- **Areas（长期领域）**：需要持续维护的责任区，如健康、财务、工程能力。
- **Resources（主题资料）**：按兴趣沉淀的专题参考，如设计规范、算法笔记。
- **Archives（归档）**：已完成或暂缓的历史内容，保持工作区清爽。

## 二、日常记录清单
- [x] 每天用随手记事本零摩擦捕获灵感
- [x] 每周五晚将高价值碎片提炼至知识库
- [ ] 每月导出一次完整 JSON 与 Markdown 备份

> 好的系统应当服务于思考，而不是增加整理负担。`,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'doc_seed_2',
        title: '深度工作与番茄钟节奏配置笔记',
        folder: '效率手册',
        pinned: false,
        tags: ['专注力', '时间管理'],
        content: `# 深度工作与番茄钟节奏

## 推荐时间配比
- **入门启动**：25 分钟专注 + 5 分钟短休，适合克服拖延。
- **心流深度**：45 分钟专注 + 10 分钟休息，适合编码、写作与复杂分析。
- **长休恢复**：每完成 4 个专注周期后安排 15 分钟彻底离开屏幕。

## 专注前检查项
- [x] 在任务列表中绑定唯一目标任务
- [x] 开启低频雨声或深棕白噪隔离环境干扰
- [x] 将临时冒出的杂念先记入“记事本”，绝不中断当前任务`,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'doc_seed_3',
        title: '个人数据 3-2-1 同步与备份原则',
        folder: '数字资产',
        pinned: false,
        tags: ['备份', '跨平台', '数据安全'],
        content: `# 个人数据 3-2-1 备份原则

确保多年积累的任务、日程与知识库永不丢失：

## 核心策略
- **3 份副本**：本地浏览器离线缓存 + 云端实时数据库 + 定期导出的归档文件。
- **2 种介质**：云端账户实时同步 + 本地硬盘/网盘 JSON & Markdown 快照。
- **1 份离线归档**：每月下载一次完整 JSON 快照包，脱离任何单一平台锁定。

\`\`\`json
{
  "cadence": "weekly-snapshot",
  "formats": ["json-full-restore", "markdown-knowledge"]
}
\`\`\``,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    notes: [
      {
        id: 'note_seed_1',
        title: '本周灵感速记',
        content: '把每日最难的一件事放在上午 09:30–11:30 的第一个深度专注块里完成，其余琐碎沟通全部集中到下午三点之后统一处理。',
        pinned: true,
        tone: 'warm',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_2',
        title: '待购与书单',
        content: '1. 《设计心理学》精装版\n2. 机械键盘静音轴替换装\n3. 补充手冲滤纸与中烘埃塞豆',
        pinned: false,
        tone: 'neutral',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_3',
        title: '会议临时要点',
        content: '下周版本发布前需核对：移动端侧边栏触控区域、夜间模式文字对比度、JSON 备份导入异常提示文案。',
        pinned: false,
        tone: 'cool',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    focusSessions: [
      {
        id: 'focus_seed_1',
        mode: 'focus',
        durationMinutes: 25,
        taskId: 'task_seed_1',
        taskTitle: '整理 Q4 个人复盘与下季度核心目标',
        completedAt: `${today}T09:55:00.000Z`,
        createdAt: nowIso,
      },
      {
        id: 'focus_seed_3',
        mode: 'focus',
        durationMinutes: 45,
        taskId: 'task_seed_2',
        taskTitle: '完成跨设备同步架构设计文档审阅',
        completedAt: `${today}T11:20:00.000Z`,
        createdAt: nowIso,
      },
      {
        id: 'focus_seed_2',
        mode: 'focus',
        durationMinutes: 45,
        taskId: 'task_seed_2',
        taskTitle: '完成跨设备同步架构设计文档审阅',
        completedAt: `${yesterday}T15:20:00.000Z`,
        createdAt: nowIso,
      },
    ],
    habits: [
      {
        id: 'habit_seed_1',
        name: '晨间深度阅读 30 分钟',
        targetPerWeek: 6,
        completedDates: [threeDaysAgo, twoDaysAgo, yesterday, today],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'habit_seed_2',
        name: '有氧运动或拉伸 20 分钟',
        targetPerWeek: 4,
        completedDates: [twoDaysAgo, yesterday],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'habit_seed_3',
        name: '睡前 5 分钟复盘明日三件事',
        targetPerWeek: 7,
        completedDates: [threeDaysAgo, twoDaysAgo, yesterday],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    reviews: [
      {
        id: 'rev_seed_daily_1',
        periodType: 'daily',
        periodKey: yesterday,
        periodLabel: yesterday,
        rating: 4,
        wins: '完成了收件箱归档与已完结项目资料整理，下午连续推进了 45 分钟深度方案审阅。',
        blockers: '午后临时沟通打断了一次心流时段，需要把零散消息集中到固定窗口统一回复。',
        nextFocus: '上午 09:30 启动深度工作块，先攻克 Q4 个人复盘初稿。',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      (() => {
        const lastWeek = getWeekWindowForDate(addDaysISO(today, -7));
        return {
          id: 'rev_seed_weekly_1',
          periodType: 'weekly' as const,
          periodKey: lastWeek.weekKey,
          periodLabel: lastWeek.label,
          rating: 4,
          wins: '搭建完成个人知识库 PARA 目录体系，连续 4 天保持晨间阅读与专注番茄钟习惯。',
          blockers: '周三与周四晚间日程排得过满，压缩了拉伸与恢复时间。',
          nextFocus: '下周控制每日核心重点不超过 3 项，周五晚执行一次完整工作台快照备份。',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      })(),
    ],
    objectives: [
      {
        id: 'okr_seed_1',
        title: '完成核心产品架构升级并稳定交付 Q4 里程碑',
        cycle: '2026 Q4',
        scope: 'quarterly',
        description: '聚焦高价值系统设计与关键评审，确保每周至少 70% 深度专注时间投入核心主线。',
        status: 'on_track',
        keyResults: [
          {
            id: 'kr_seed_1_1',
            title: '完成跨平台同步与离线备份架构评审并上线',
            currentValue: 3,
            targetValue: 4,
            unit: '阶段',
          },
          {
            id: 'kr_seed_1_2',
            title: '核心模块自动化测试覆盖率达到目标线',
            currentValue: 82,
            targetValue: 95,
            unit: '%',
          },
          {
            id: 'kr_seed_1_3',
            title: '累计完成高质量深度工作专注时长',
            currentValue: 18,
            targetValue: 30,
            unit: '小时',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'okr_seed_2',
        title: '建立可持续复利的个人知识体系与阅读输入闭环',
        cycle: '2026 年度',
        scope: 'annual',
        description: '将碎片化网页、书籍与播客输入转化为结构化知识库资产，避免只收藏不消化。',
        status: 'on_track',
        keyResults: [
          {
            id: 'kr_seed_2_1',
            title: '精读专业与方法论书籍并完成结构化书摘',
            currentValue: 14,
            targetValue: 20,
            unit: '本',
          },
          {
            id: 'kr_seed_2_2',
            title: '从剪藏箱提炼并归档至知识库的长文沉淀',
            currentValue: 26,
            targetValue: 40,
            unit: '篇',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    clips: [
      {
        id: 'clip_seed_1',
        title: '《卡片笔记写作法》：用永久笔记替代无效高亮',
        sourceType: 'book',
        sourceUrl: '',
        sourceName: '申克·阿伦斯 · 第 4 章',
        excerpt: '单纯在书页上划线会制造“已经学会”的错觉；只有合上书本、用自己的话重新组织逻辑，并与已有知识建立连接，阅读才真正产生复利。',
        takeaway: '以后每周五晚统一清理剪藏箱，每条摘录至少补写 2 句自己的实践落地动作再归档。',
        tags: ['知识管理', '阅读方法'],
        status: 'distilled',
        archivedArticleId: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'clip_seed_2',
        title: 'Local-First Software：离线优先应用的数据同步模式',
        sourceType: 'web',
        sourceUrl: 'https://www.inkandswitch.com/local-first/',
        sourceName: 'Ink & Switch',
        excerpt: '本地优先架构把用户的浏览器或设备作为主数据副本，云端负责多端同步与容灾备份，即使断网也能零延迟完成全部编辑操作。',
        takeaway: '',
        tags: ['架构设计', '离线优先'],
        status: 'unread',
        archivedArticleId: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'clip_seed_3',
        title: '精力管理而非时间管理：如何在高强度工作中保持心流',
        sourceType: 'podcast',
        sourceUrl: 'https://example.com/podcasts/deep-energy-42',
        sourceName: '深度工作电台 EP.42',
        excerpt: '人体高认知负荷时段通常集中在醒来后 2–5 小时。将决策密集型任务放在上午第一个 90 分钟专注块，下午处理协作与例会，整体产出可提升 40%。',
        takeaway: '结合工作台每周精力复盘，观察自己专注高峰时段分布。',
        tags: ['专注力', '精力管理'],
        status: 'unread',
        archivedArticleId: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    subscriptions: [
      {
        id: 'sub_seed_1',
        name: 'iCloud+ 2TB 云存储',
        category: '云存储',
        price: 68,
        currency: 'CNY',
        billingCycle: 'monthly',
        nextRenewalDate: addDaysISO(today, 3),
        reminderDays: 7,
        autoRenew: true,
        status: 'active',
        notes: '多设备照片与离线归档加密备份',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'sub_seed_2',
        name: 'Readwise Reader',
        category: '内容阅读',
        price: 9.99,
        currency: 'USD',
        billingCycle: 'monthly',
        nextRenewalDate: addDaysISO(today, 6),
        reminderDays: 7,
        autoRenew: true,
        status: 'active',
        notes: 'RSS、Newsletter 与 Kindle 书摘集中同步',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'sub_seed_3',
        name: 'GitHub Copilot / 开发助手',
        category: '开发服务',
        price: 100,
        currency: 'USD',
        billingCycle: 'yearly',
        nextRenewalDate: addDaysISO(today, 42),
        reminderDays: 14,
        autoRenew: true,
        status: 'active',
        notes: '按年订阅，日常编码提效核心工具',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'sub_seed_4',
        name: '得到 / 听书年度会员',
        category: '内容阅读',
        price: 365,
        currency: 'CNY',
        billingCycle: 'yearly',
        nextRenewalDate: addDaysISO(today, 12),
        reminderDays: 14,
        autoRenew: false,
        status: 'active',
        notes: '通勤听书，续费前评估近期实际收听频次',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
  };
}
