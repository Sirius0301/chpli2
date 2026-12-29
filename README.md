# CHPLI

**A Personal System for Life and Growth**

> Be confident. Be honest. Be polite. Keep learning. Keep iterating.

CHPLI is an extensible personal management system for organizing everyday life, preserving meaningful experiences, and supporting long-term growth. It brings calendars, travel plans and memories, bookmarks, connected notes, career roadmaps, and personal document management into one modular workspace.

CHPLI 不仅存储信息，也帮助用户理解经历、做出有意识的选择，并持续迭代自己。

## 产品价值观

- **Confidence**：保持自信。
- **Honesty**：坦诚面对自己和他人。
- **Politeness**：尊重他人与边界。
- **Learning**：持续学习。
- **Iteration**：持续回顾、调整和更新。

## 模块范围

| 模块 | 核心方向 |
| --- | --- |
| Calendar（日历备忘录） | Memo 备忘（纯日期、优先级、重复规则、按实例完成）、月/周/日视图；旧 Event 日程能力随 Memo 化逐步退役 |
| Travel | 行程工作台：TripPlace 树、同级交通、计划/实际时间、日程/住宿/照片/费用、导入导出、离线地图与日历投影；Option B UI（I0–I6 + I7 P1 已交付） |
| Bookmarks | 分类书签、点击统计、卡片与列表、不活跃降级 |
| Notes | Markdown、附件、双链、反链、搜索与版本历史 |
| Growth & Career | 成长路径、职业规划、里程碑、实践证据与回顾 |
| Life Folder | 人生文件夹模板、分类推荐、文件元数据与到期提醒 |
| Daily Records | 身体指标、锻炼、饮食、影音阅读和日常支出记录 |

## 工程基线

- 前端：React、TypeScript、Module Federation。
- 后端：先采用模块化单体，不过早拆分微服务。
- 数据：统一数据库，按模块明确数据所有权；文件进入对象存储。
- 协作：跨模块使用稳定 API 和领域事件，同步必须幂等且可追溯。
- 国际化：至少支持中文、英文、德文；语言、日期格式与时区独立处理。

## 当前状态

- **Host R10 移动端壳层（2026-12-29）**：390px 下 Host 壳层与六个模块无页面级横向溢出；模块导航改为可横向滚动的条带，顶栏收窄，首页卡片移动端重排。
- **Travel I0–I6 + I7 P1 离线地图 + R1–R5 + R7a + R7b-1/R7b-2/R7b-3 + R9（2026-12-22）**：旧 Travel 表和 API 已移除；新 `Trip`、`TripDay`、`TripPlace`、`Transport`、`Activity`、`Meal`、`TripNote`、`Stay`、`Photo`、`ImportBatch`、`Expense` 落地；B 首页、只读展示页、路线编辑、日程时间轴、计划/回忆切换、类型编辑器、住宿卡片、照片上传队列/相册、首页最近回忆轮播、首页封面、PDF/图片 OCR（含扫描 PDF）与新行程导入导出、导入撤销、行程模板、离线/在线地图、笔记费用、CSV/Excel 费用导入、PDF/长图导出与多币种费用换算上线；日历同步按 Transport 的计划时间与端点时区投影；测试数据脚本已切换到新模型。R6 高清离线瓦片包决定不做；剩余优先级见 [Travel-Remaining-Taskbook.md](.kimi-code/agents/docs/Travel-Remaining-Taskbook.md)。详见 [ROADMAP.md](ROADMAP.md) 与 [Travel-Iteration-Plan.md](.kimi-code/agents/docs/Travel-Iteration-Plan.md)。
- Calendar（Memo）、Notes、Bookmarks、Growth、LifeFolder 等模块的已交付切片见 [ROADMAP.md](ROADMAP.md)；冻结与解冻范围见 [AGENTS.md](AGENTS.md)。

本地运行（数据库使用 Docker，首次自动初始化）：

```bash
pnpm install
pnpm dev:db             # 启动 PostgreSQL 容器（chpli2-postgres，端口 5432）
pnpm -C services/api db:migrate                    # 仅需首次（PDF 导入需要本机 Poppler 的 pdftotext / pdftoppm / pdfinfo；文字或扫描 PDF OCR 与图片 OCR 需要 tesseract，中文需 chi_sim 语言包）
pnpm dev                # 一键启动 API :4000 + Host :3000 + 各 Remote
```

浏览器打开 http://localhost:3000 即可体验完整闭环。在线底图默认使用 OpenStreetMap；如需自定义公开瓦片源，可复制 `apps/travel/.env.example` 配置 URL 与归属，但不要把密钥放进浏览器 env。其他命令：

```bash
pnpm verify:test        # 隔离测试库：selector/i18n/typecheck/单元/集成/契约
pnpm test:e2e:test      # 隔离测试库 + 自动拉起 e2e 服务（先停 dev）
pnpm check:e2e-selectors # e2e 私有 class 基线守卫
pnpm check:i18n         # 中英德 key 一致性
pnpm build && pnpm typecheck
```

## 当前迭代范围（2026-12-29 更新）

Memo（Calendar）、Notes、Travel 可按各自计划推进；**LifeFolder（L2 对话协助）于 2026-12-29 按用户明确指令解冻**；Host（R10 已交付）与 Bookmarks、Growth 冻结，解冻需明确指令。Travel 于 2026-12-19 按用户指令解冻，UI 采用 Option B；I0–I6、I7 P1 离线地图、R1–R5、R7a、R7b-1/R7b-2/R7b-3 与 R9 已交付；R6 高清离线瓦片包决定不做；后续按 Travel-Remaining-Taskbook 推进。冻结范围以 [AGENTS.md](AGENTS.md) 为准。

## 迭代约定

1. 每轮先明确用户价值、范围、异常情况和验收标准。
2. 每次完成真实可用的端到端流程，不交付空入口或无效按钮。
3. 重要数据操作必须具备持久化、失败反馈和防重复提交能力。
4. 数据库变更不得破坏已有数据。
5. 每轮同步考虑单元、集成、契约和端到端测试。

详细约束见 `PROJECT_INSTRUCTIONS.md`，实施顺序见 `ROADMAP.md`。
新手入门与 8 周学习计划见 [`Developer-Tutorial.md`](Developer-Tutorial.md)（模块/架构/路由详解 + 从零到部署的路线图）。
前端组件复用与 Clean Code 规范见 [`how-to-write-clean-code.md`](how-to-write-clean-code.md)，组件库边界与 API 见 [`packages/ui/README.md`](packages/ui/README.md)。

## Kimi Code Harness Agent

仓库提供项目级 `chpli-harness` Agent，并通过根目录 `AGENTS.md` 注入持续生效的工程约束。Agent 定义位于 `.kimi-code/agents/chpli-harness.md`，保留 Kimi Code 默认提示词和工具能力。

在仓库根目录启动新会话：

```bash
kimi --agent chpli-harness
```

该配置遵循 [Kimi Code 自定义 Agent 规范](https://github.com/MoonshotAI/kimi-code/blob/main/docs/zh/customization/agents.md)。本地 Kimi 配置、凭证和会话数据不应提交到仓库。
