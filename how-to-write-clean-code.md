# CHPLI Clean Code 实践手册

> 目的：把“能跑”提升为“可读、可测、可改、可回归”，并让 `@chpli2/ui` 成为前端视觉与交互的唯一复用入口。
> 适用范围：`apps/*` 前端、`packages/ui`、以及任何新增 UI 组件的 PR。
> 维护规则：每次基于 Clean Code 原则的优化，必须在第 9 节台账追加一行；没有台账的重构视为未完成。

---

## 1. 我们说的 Clean Code 是什么

不是“代码短”，也不是“多抽组件”。本项目的判断标准只有四个：

1. **可读**：新人能在 5 分钟内看懂组件职责、数据流和边界。
2. **可测**：行为能用组件测试/e2e 锁定，不依赖私有 CSS 类名。
3. **可改**：增加一个字段、换一个布局、改一个文案，只需要改一处。
4. **可回归**：重构不改变行为；有测试、有截图、有回滚路径。

三个自检问题：

- 这个知识（校验、布局、交互）在仓库里出现了几次？第二次出现就该评估抽取，第三次必须抽取。
- 改这个需求时，我是否只改了一个文件？如果不是，边界可能错了。
- 失败时，测试/日志/错误码能否直接告诉我在哪一层？如果不能，异常处理不合格。

边界先行：

| 层 | 负责 | 不负责 |
|---|---|---|
| `packages/ui` 原子/布局/模式 | 视觉、交互、布局槽位、无障碍语义、可复用 API | API 请求、路由、localStorage、固定业务文案 |
| app 业务组件 | 业务数据、i18n 文案、业务卡片（MemoChip/GoalCard/TripCard） | 重写 Button/Input/Modal/Tabs/Field/Workspace |
| 后端/shared | 领域规则、DTO、错误码 | 前端布局和展示细节 |

---

## 2. 硬规则（本项目）

1. **先查 `@chpli2/ui`，再写 app 组件。**
   Button、Input、Select、Textarea、Modal、Tabs、Field、TagInput、FilterRow、Workspace、SidePanel、Alert、Loading 已有能力，不得在 app 内复制实现或重写样式。
2. **库不足先补库。**
   新控件/新布局先在 `packages/ui` 提供可复用 API + `*.module.css` + 测试，再迁移调用方；禁止先在 app 里写一版“以后再说”。
3. **业务复合组件留在 app。**
   只有当第二个 app 需要同一模式时，才抽象进库；不要为了“统一”把 MemoChip、GoalCard 这类业务语义搬进库。
4. **组件受控、纯展示、无副作用。**
   组件不自行发请求、不读写 storage、不硬编码中文；文案、关闭标签、空态内容由调用方传入。
5. **命名表达意图。**
   组件 PascalCase；布尔值 `is/has/can/should`；事件 `onX`；纯函数动词开头；常量 `UPPER_SNAKE_CASE`；避免 `data`、`info`、`tmp` 这类空泛命名。
6. **函数和组件保持单一职责。**
   一个函数只做一件事；组件超过 250 行、JSX 嵌套超过 3 层、或同一段状态/事件逻辑出现第二次时，评估拆分（例外写入台账）。拆分不是目的，降低修改半径才是。
7. **类型即契约。**
   跨模块类型放 `packages/shared`；边界用 `unknown` 收敛，不用 `any`；联合类型用判别字段；可空/可选要显式；导出函数写清返回类型。
8. **错误必须显式。**
   不吞异常；UI 用 `Alert` / `Field error`；保留稳定 `errorCode`；错误文案由 app 翻译，库不写死。
9. **样式只用 token。**
   不硬编码颜色/阴影/圆角；组件样式用 CSS Modules；app 全局 CSS 不得用通用类名（`.loading`、`.field`）污染其他 MF 应用；不要写 `var(--chpli-x, #兜底值)`。
10. **无障碍是组件 API 的一部分。**
    角色、`aria-*`、键盘行为、焦点管理随组件一起交付；图标按钮必须有 `label`；Tab 必须有 `role=tablist/tab` 与 `aria-selected`。
11. **测试行为，不测实现。**
    用 role/text/testid 定位；不依赖私有 class；重构必须保持测试绿；修 bug 先补能复现的失败用例。
12. **每次优化写台账。**
    见第 9 节；纯格式化、纯改名不算 Clean Code 优化，除非它消除了真实歧义。

---

## 3. 组件设计：什么时候抽，什么时候不抽

### 该抽的信号

- 同一段 JSX/逻辑在第二个 app 出现（如右侧面板、标签输入、Tab）。
- 同一套 CSS 布局在第二个文件复制（如 `display:contents + backdrop + @media 900`）。
- 一个组件同时承担“布局 + 表单 + 请求 + 错误处理”多种职责。
- JSX 中出现三层以上嵌套三元表达式，或一个 prop 里有 30 行 JSX。
- 组件对外暴露的 props 超过 10 个且多数只是透传（先检查是否该拆 slot）。

### 不该抽的信号

- 只有一处使用、且没有明确的第二次使用场景（业务卡片、一次性页面区块）。
- 抽象后需要大量布尔 props/`renderX` 才能适配，说明边界还没稳定。
- 为了“统一”而抹掉业务差异（MemoChip 的优先级、GoalCard 的进度、TripCard 的类型徽标）。

### 已确立的基础设施（直接复用，不受“三次才抽象”限制）

`Workspace`、`SidePanel`、`Field`、`TagInput`、`FilterRow`、`Tabs`、`Modal`、`Alert`、`Loading`、`Button`。

### API 设计约定

- 布局用 **slots**（`toolbar/sidebar/aside/children`），不用大量布尔开关。
- 表单用 **受控值 + onChange**，不在组件内部保存业务状态。
- 展示组件用 **props 传文案**，不内置 i18n key。
- 需要逃生舱时提供 `className`，但必须在 PR 说明原因；不要用全局选择器覆盖库内部。
- 兼容旧测试的类名（如 `cal-main`、`detail-panel`）是**临时钩子**，新测试优先用 `data-testid`/role。

---

## 4. 函数、状态与副作用

- 纯逻辑抽成纯函数（`toggle`、`formatX`、`validateX`），放在组件外，便于单测。
- 事件处理器命名 `handleSubmit` / `handleDelete`，对外回调 `onSubmit` / `onDelete`。
- 能派生就不要同步：`const filtered = useMemo(...)` 优于 `useEffect(() => setFiltered(...))`。
- `useEffect` 只用于外部同步（订阅、定时器、DOM 副作用）；必须写 cleanup；异步请求必须防竞态（`cancelled` 标志）。
- 不要为了“性能”给所有函数套 `useCallback`；只在依赖稳定性能/引用相等时使用。
- 复杂条件用早返回；避免嵌套 if 和嵌套三元。
- 一个函数超过约 40 行或参数超过 4 个，评估拆分/参数对象。

---

## 5. 类型与接口

- 跨模块共享类型放 `packages/shared`；不要从 app 的 `App.tsx` 导出领域类型给别的组件（会造成组件→App 的反向依赖）。
- 边界数据用 `unknown` + 类型守卫；不要 `as any` 绕过。
- 用判别联合表达状态：
  ```ts
  type PanelState = { kind: 'create'; date: string } | { kind: 'edit'; instance: Memo } | null;
  ```
- 可选与可空分开：`field?: string`（缺省）vs `field: string | null`（显式无值）。
- 只读输入用 `readonly T[]`；不要修改传入数组。
- 导出组件的 props 接口必须导出，调用方可组合。

---

## 6. 样式、设计与 i18n

- 只使用 `var(--chpli-*)`；新增语义色先加 token（如 `--chpli-success-bg`）。
- 组件样式用 CSS Modules；app 级全局 CSS 只保留业务类名，通用类名收敛到库。
- 断点统一向 600 / 900 / 1200 靠拢；新组件不得引入 620/720/760 等新断点。
- MF 场景下 CSS 会共存：不要写 `.loading` 这类全局通用类；需要时用 app 根作用域或 CSS Modules。
- 时间/日期/时区分为三件事：时刻、day key、展示格式；不要把 UTC 截取当“今天”。
- 库组件不内置中文/英文文案；所有用户可见文本由调用方传入。

---

## 7. 无障碍与交互

- 图标按钮必须有 `aria-label`；可用 `IconButton`（后续统一）。
- Tab 必须 `role=tablist` + `role=tab` + `aria-selected`；禁用时同时设置 `disabled` 与 `aria-disabled`（本项目 e2e 已踩过一次）。
- Dialog 必须有可访问名称（`aria-labelledby`）；`Esc` 关闭；`alertdialog` 用于打断式确认。
- 表单错误用 `role=alert`，并让错误文本与控件可关联；Field 的 label 必须保留隐式关联。
- 侧栏/面板在移动端进入 overlay 时，后续应补焦点陷阱与 body 滚动锁；未实现前必须在文档/PR 标注。

---

## 8. 测试与验证

- 组件测试：行为、状态、错误、键盘；用 role/label/testid，不查私有 class。
- 页面测试：真实交互、空态、错误态、刷新持久化、窄屏、三语言。
- 重构门槛：`pnpm typecheck` + 受影响包测试 + 相关 e2e；共享 UI 变更追加 `packages/ui` 测试。
- 涉及数据库的 `pnpm verify:test` 会执行 `resetDatabase()`；使用独立 `chpli2_test` 库；**不得在有真实数据的开发库上直接跑**。e2e 用 `pnpm test:e2e:test`。
- 未运行的检查不得在交付说明中声称通过。

---

## 9. Clean Code 优化台账

> 记录规则：**一个切片/PR 一条**，只记结构性优化（去重、抽组件、依赖方向、状态边界、命名体系），不记纯改名/格式化/一次性文案。大范围重构另写决策记录到 `.kimi-code/agents/docs/`，这里只留摘要与验证。
> 没有台账的结构性重构不合并；旧条目不再按文件拆成多行。

| 日期 | 范围 | 发现的问题 | 优化 | 验证 | 对应原则 |
|---|---|---|---|---|---|
| 2026-11-27 | UI 基座 + Memo/Notes 首次迁移 | 每个 app 各写工作区壳、右侧面板、字段、标签输入、Tabs、筛选行；`label + span + error` 重复 7 处；`NoteFiltersState` 反向依赖 `App.tsx` | 新增/接入 `Workspace`、`SidePanel`、`Field`、`TagInput`、`FilterRow`、`Tabs`、`Alert`、`Loading`；`Modal`/`Chip` 可访问标签必填；`Modal` 补焦点陷阱、body 滚动锁和焦点归还；新增 `NotesSidebar`，迁移 `NoteFilters` 类型；Calendar 提取 `detailPanel` 变量 | `pnpm verify:test` 469；UI 32；Calendar 28；Notes 43；Memo+Notes e2e 60；Travel+user-journey 10 | DRY、SRP、依赖方向、显式契约 |
| 2026-11-27 | 布局、抽屉与阅读体验 | 侧栏/抽屉固定宽度无持久化；Notes 抽屉自定义 absolute 样式且窄宽度溢出；阅读层无 portal/焦点管理/滚动锁；截断标题/tag 无法查看全文；Memo 窄屏工具栏标题挤成多行 | 新增 `ResizeHandle` + `useStoredWidth`（受控宽度 + 防抖持久化）；Notes 抽屉改 contained `SidePanel`（版本换行/图片自适应/反链断行）；抽取 `NoteReading`（portal、焦点陷阱、滚动锁、焦点归还）；新增 `Tooltip`/`OverflowTooltip`（portal、仅溢出显示、自动翻转）；Memo 工具栏 nav+tabs 一行、标题整行 | e2e 58（含 390px 工具栏、tooltip、拖拽持久化、阅读视图、Mermaid、回收站、通知深链接、Memo 搜索、标签/分类管理、搜索高亮、日期跳转、工具栏几何回归、窄屏筛选切换、侧栏滚动）；桌面/窄屏截图 | SRP、可访问性、响应式、可读性 |
| 2026-11-27 | Memo 日视图 Notes 模块 | 日视图右侧空白；Notes 只能手动切换；无按创建日的查询 | 新增 `DayNotes` 卡片列表；Notes API 增加 `createdFrom/createdTo`（左闭右开）；点击经 sessionStorage 信箱 + `chpli2-navigate` 打开编辑视图，不 import 另一 Remote | API 244；e2e `memo-day-notes` 43 全套；`createdAt` 窗口集成测试 | 模块边界、可追溯、幂等入口 |
| 2026-11-27 | P0 测试稳定性 | e2e 依赖 `cal-main`、`detail-panel`、`tag-editor` 等私有类名；新 spec 也复制 class 定位 | 保留兼容类名；补 `calendar-app`/`notes-app`/`workspace-main`/`side-panel`/`side-panel-panel` 等稳定钩子；新增选择器基线与 `check:e2e-selectors` 守卫，新 spec 改为 role/testid | 选择器守卫 246 存量且不增加；e2e 43 | 可测试性、渐进迁移 |
| 2026-11-27 | Notes Mermaid 图表 | 笔记无法插入图表/思维导图；Mermaid 体积大，不能在编辑器首屏加载 | 新增 `MermaidDiagram` 懒加载 + strict 安全渲染；Markdown 代码块识别 mermaid；新增 8 类模板选择器；错误回退保留源码 | Notes 33；e2e 3（mindmap/picker/error）；`pnpm verify:test` 444；`pnpm build` 成功 | 按需加载、安全、可扩展、单一事实源 |
| 2026-11-27 | Notes 回收站（N-01） | 删除是软删但无恢复入口；清空会漏删对象存储 | 左侧栏底部“回收站 + 数量”入口；`NotesTrash` 视图；`listTrash/restore/empty` API；恢复幂等；清空二次确认并先收集图片键再删对象；普通查询继续过滤已删除 | API 248；Notes 33；e2e 48；`pnpm verify:test` 448 | SRP、数据安全、可追溯、可测试 |
| 2026-11-27 | Memo 通知深链接（M-03） | 通知点击只聚焦窗口，用户仍需自己找实例 | 通知带 `memoId/date`；点击直达日视图/编辑面板；已挂载时直接打开并清理信箱，未挂载时经 `chpli2-pending-open` + `chpli2-navigate` 由挂载 mailbox 恢复；保留未保存草稿保护 | e2e 50（直接点击 + 跨模块）；`pnpm verify:test` 448；`pnpm build` 成功 | 可追溯、跨模块边界、可测试 |
| 2026-11-27 | Memo 搜索（M-01） | 只能按日期/标签翻找，标题与备注不可检索；搜索不应受当前月周窗口限制 | 侧栏搜索框 + `GET /memos?q=` 全局搜索标题/备注/标签；排除已删除、含已完成并弱化；结果主区域展示，点击跳日视图/编辑面板；保留标签/优先级组合 | API 250；e2e 52；`pnpm verify:test` 450；`pnpm build` 成功 | SRP、查询复用、可测试、数据边界 |
| 2026-11-27 | Notes 标签/分类管理（N-02） | 标签/分类只能逐篇改；侧栏无管理入口，合并/清理成本高 | 新增 `NotesManageableFilterRow` 内联重命名/两次确认删除；服务端事务跨笔记重命名/删除（含回收站）；重命名合并、分类删除变未分类；同步筛选/草稿，不写正文版本 | API 254；Notes 33；e2e 54；`pnpm verify:test` 454；`pnpm build` 成功 | DRY、事务边界、数据一致性、可测试 |
| 2026-11-27 | Notes 搜索高亮/摘要（N-03） | 搜索结果只有卡片，正文命中位置不可见；标题富文本与 tooltip 截断冲突 | 新增纯函数 `highlightParts`/`searchSnippet`；安全 React `<mark>` 高亮标题/摘要/命中标签，Markdown 先转纯文本；`OverflowTooltip` 支持 children 但 tooltip 仍用完整 text | Notes 37；e2e 54；`pnpm verify:test` 458；`pnpm build` 成功 | 无 HTML 注入、纯函数、可测试、渐进增强 |
| 2026-11-27 | Memo 跳转到日期（M-04） | 只能逐页/今天导航，跨月查找成本高 | 工具栏原生日期输入；保留视图模式；跳转时清理搜索、走 dirty guard 并关闭旧详情面板 | e2e 55；`pnpm verify:test` 458；`pnpm build` 成功 | 复用平台控件、状态边界、可测试 |
| 2026-11-27 | M-04 日期跳转布局回归修复 | `@chpli2/ui` `Input` 的 `width:100%` 与 app 日期宽度同特异性，载入顺序导致日期输入 1140px、标题竖排、视图 tabs 0 宽；原 e2e 只断言 tab/文本，未发现 | 将标题+日期包进 `.cal-toolbar__period`；用 `.cal-toolbar .cal-toolbar__date` 提高特异性锁定 140/132/120px；补桌面/390px toolbar scrollWidth、标题/日期/tabs bounding box 回归断言 | e2e 57（新增几何 + 窄屏筛选切换用例）；桌面/390px 截图复核；`pnpm verify:test` 458 | CSS 层叠边界、共享组件契约、布局可测试性 |
| 2026-11-27 | Notes 侧栏分区 + 标签/分类 Modal | 侧栏整体滚动且横向溢出；标签/分类内联编辑占宽，整行点击不能编辑 | 侧栏改为固定头/搜索 + 标签/分类分区各自竖向滚动；搜索宽度用 `.notes-side .notes-search` 限定；整行点击打开 `NotesTaxonomyModal`（保存/删除/关闭） | e2e 58（侧栏滚动/Modal 管理）；`pnpm verify:test` 461 | SRP、可读性、可访问性、布局边界 |
| 2026-11-27 | NotesHome + Memo 搜索分页 | 首屏一次请求全部数据；已有“加载更多”只是客户端切片 | NotesHome 新增 `/api/notes/page`（items+total）与 IntersectionObserver/按钮；Memo 搜索增加 `limit/offset` 与加载更多；筛选/查询重置分页；旧接口保留 | API 257；Notes 37；e2e 58；`pnpm verify:test` 461；`pnpm build` 成功 | 分页边界、首屏性能、兼容性 |
| 2026-11-27 | Memo 标签 Modal（复用 UI） | Memo 标签仍内联改名/删除，与 Notes 交互分裂；Modal 内联实现重复 | 抽出 `@chpli2/ui` `EditNameModal`（名称/保存/删除/关闭，文案由 app 传入）；Notes 分类/标签与 Memo 标签统一使用；Memo 行改为 checkbox 筛选 + 整行点击编辑 | UI 32；e2e 58；`pnpm verify:test` 463；`pnpm build` 成功 | DRY、模式复用、交互一致性 |
| 2026-11-27 | Notes 卡片/列表信息密度 | 卡片/列表只有标题/粗粒度日期，标签不可见 | `NoteDto` 卡片与列表渲染补齐完整更新日期、分类、全部标签；标签换行；日期 title 提供精确更新时间；列表使用 excerpt + 侧栏 meta；保留搜索高亮 | Notes 38；e2e 58；`pnpm verify:test` 464；`pnpm build` 成功 | 信息完整性、可扫描性、无布局回归 |
| 2026-11-27 | Notes 历史入口可发现性 | 自动保存显示“已备份”，但历史只在图标工具栏中，用户看不到管理入口 | 保留工具栏历史图标（移除重复文字按钮）；删除仅提示的“已备份”文字，保留保存中/失败状态；版本抽屉说明保留策略与数量；对比支持当前/上一版 | Notes 41；e2e 59；`pnpm verify:test` 467 | 可发现性、信息架构、可测试 |
| 2026-11-27 | Notes 版本 Diff（N-04） | 版本历史只能整版恢复，用户不知道改了什么 | 新增纯函数行级 LCS Diff（前缀/后缀裁剪、大文本降级）；版本行「对比」打开 `VersionDiff` Modal；新增/删除行 token 着色；版本对比支持当前草稿/上一版、摘要与标题变化；版本行加稳定 testid 替换私有类选择器 | Notes 41；e2e 59；`pnpm verify:test` 467；`pnpm build` 成功 | 纯函数、可测试、无重型依赖、渐进降级 |
| 2026-11-30 | Mermaid 思维导图主题 | Mermaid 内置 mindmap 只渲染灰色方框，与 XMind 的视觉差距大；主题变量无法覆盖内置 id 选择器 | 新增 `mermaid-theme.ts` 生成两种主题 CSS（彩色/极简）并注入 SVG；中央主题深色、分支色板、根边粗、圆角节点；主题持久化 + 切换条；e2e 验证填充色切换 | Notes 43；e2e 60；`pnpm verify:test` 469；`pnpm build` 成功 | 视觉设计、渐进增强、可测试 |
| 2026-11-30 | Notes 侧栏标题计数 | 标签/分类标题只有名称，缺少候选总量；行内计数只说明单个值 | `NoteFilters` 在标题右侧渲染不同标签/分类数；新增 `notes-filters__count`；计数随聚合刷新；补单元与 e2e 断言 | Notes 42；e2e 60；`pnpm verify:test` 468 | 信息完整性、口径一致、可测试 |
| 2026-11-30 | Memo 日视图 Notes 栏对齐 | Notes 栏与主区域同宽，默认右边比工具栏 Day 按钮多 16px，视觉未对齐 | 桌面 `.day-view` 增加右侧 16px 内边距，使 Notes 栏与 toolbar 内容右边缘一致；编辑面板打开时随主区域收缩；几何 e2e 覆盖默认对齐和面板打开位移 | Calendar 28；e2e 60；`pnpm verify:test` 467 | 视觉对齐、受控布局、可测试 |
| 2026-11-30 | Memo due-card 跳转可见性 | due 卡片使用全局未过滤数据，日视图使用标签/优先级筛选数据；点击后编辑器打开但目标 Memo 不在列表 | `openDueInstance` 在目标不匹配当前筛选时清空筛选，并始终清空搜索；匹配时保留筛选；e2e 覆盖筛选与搜索排除 | Calendar 28；e2e 59；`pnpm verify:test` 467 | 数据一致性、状态边界、可测试 |
| 2026-11-27 | 验证基础设施 | `resetDatabase()` 与开发库冲突；e2e 私有 class 无门禁；i18n 只靠人工 | 新增 `verify:test` / `test:e2e:test`（隔离库）；selector 基线与 `check:e2e-selectors`；`check:i18n`；GitHub Actions CI | `pnpm verify:test` 448；selector 246 不增加；i18n parity OK | 可测试性、反馈闭环 |
| 2026-12-22 | Travel R9 多币种费用 | 多币种费用缺少统一预算口径；在线/手动汇率与快照需要明确 | 以 Trip 预算币种为基准；在线 6h 缓存 + Trip 手动优先；费用快照、2 位舍入、预算币种变更清理；新增 `TripExchangeRate` 与展示页汇率弹窗 | API 271、Travel 33、目标 e2e 27；`pnpm verify:test` 526；详见 ROADMAP | 外部汇率源；手动汇率不进 JSON 备份；预算币种变更清空快照；汇率缺失时阻止外币费用 |
| 2026-12-22 | Travel R7b-3 CSV/Excel 费用导入 | 已有 PDF/图片/JSON 等来源，但费用表只能用 JSON；表格需复用预览/撤销与日期/币种校验 | 新增 `xlsx` 依赖与 `travel-import-spreadsheet.ts`；首表头识别/中英文字段别名/币种回退/类别映射/日期金额校验；每行 Expense 进入既有 ImportBatch；API/e2e 覆盖 | API 269、Travel 32、目标 e2e 26；`pnpm verify:test` 523；详见 ROADMAP | 第三方表格解析依赖、表头/编码/日期边界、导入幂等、1000 行上限 |
| 2026-12-22 | Travel R7b-2 PDF/长图导出 | 只有 JSON/Markdown 导出；长图/PDF 若用浏览器渲染会引入重运行时；导出选项可能不一致 | 服务端生成自包含 SVG，`rsvg-convert` 输出 PDF/PNG；提取 `travel-export-svg.ts` 排版器；语言、照片、费用、价格选项接入；无 Headless Chromium | API 267、Travel 32、目标 e2e 25；`pnpm verify:test` 521；详见 ROADMAP | 轻量依赖、离线渲染、选项一致、CJK 字体与许可证边界 |
| 2026-12-21 | Travel R7b-1 扫描 PDF OCR | 无文字层 PDF 只返回空文本，无法进入预览；OCR 只覆盖图片；PDF 页数可能放大外部 OCR 开销 | `pdfinfo` 检查页数上限（10）；`pdftoppm` 渲染页面后复用 Tesseract OCR；文字层优先，无文字页跳过；临时目录清理；复用现有文本分段/预览 | API 267、Travel 32、目标 e2e 24；`pnpm verify:test` 521；详见 ROADMAP | 外部工具依赖、页数上限、临时文件、错误诊断 |
| 2026-12-21 | Travel R7a 导入批次撤销 | 导入确认后无撤销入口；删除导入条目缺少归属记录；直接删除可能破坏用户后续引用 | 确认时把本批创建实体 ID 写入 ImportBatch.result；undo API 按依赖顺序删除、忽略已缺失、地点冲突保留；旧批次无记录不显示撤销；状态 UNDONE + contentHash 改写允许重新导入；UI 二次确认 | API 266、Travel 32、目标 e2e 23；`pnpm verify:test` 520；详见 ROADMAP | 批次归属、幂等删除、用户数据保护、可重新导入 |
| 2026-12-21 | Travel R5 在线底图 | 地图只有离线瓦片；真实底图需外部网络；节点投影与在线瓦片投影不一致 | 增加离线/在线切换，默认离线；Mercator 与等距圆柱双投影；在线瓦片按视口裁剪；provider URL/归属 env 配置；失败 onError 回退离线并提示 | Travel 32、目标 e2e 22；`pnpm verify:test` 518；详见 ROADMAP | 外部依赖降级、投影一致性、归属、无密钥 |
| 2026-12-21 | Travel R4 行程模板 | 新建行程只有空白表单；旅行者需要手动搭建常见骨架；模板容易变成广告/死入口 | 内置 3 个三语模板；仅创建模式可选；创建后通过既有 API 写入真实 Activity/TripNote 骨架；日期不足拒绝、失败清理 | Travel 31、目标 e2e 21；`pnpm verify:test` 517；详见 ROADMAP | 真实数据、文案 i18n、失败清理、范围克制 |
| 2026-12-21 | Travel R3 首页封面与新行程导入 | 首页行程行只有图标，没有照片封面；导入新行程只支持 JSON；PDF/Markdown 需要先有目标行程 | TripSummary 增加 coverPhotoId，列表取封面/最近可见照片，首页行用鉴权 URL 展示；新增 HomeImportModal 填写标题/日期后复用入预览/确认；预览取消清理临时行程；JSON 保持 R1 回读 | `pnpm verify:test` 517；目标 e2e 20；详见 ROADMAP | 私有资源鉴权、受控弹窗、失败清理、复用导入链 |
| 2026-12-21 | Travel R2 图片 OCR 导入 | 导入只支持文本类；图片参考行程无法进入预览；OCR 语言包/外部依赖边界未落地 | 新增 `IMAGE` source；`travel-ocr.ts` 本机 Tesseract 封装（语言过滤/无文本报错）；图片魔数/大小校验；OCR 文本复用文本分段并加映射标签；API 集成 +2、e2e +1 | `pnpm verify:test` 517；目标 e2e 19；详见 ROADMAP | 本机工具依赖、降级边界、导入幂等、错误可诊断性 |
| 2026-12-21 | Travel R1 首页 JSON 备份导入 | 首页没有新行程导入入口；JSON 备份只能在既有行程内回读；导入失败可能留下空行程 | 首页增加隐藏文件输入 + 导入状态/错误反馈；`homeImport` 读取 backuptrip 元数据后复用 `createTrip → createImport → confirmImport`；失败删除新行程；无后端变更；单测 + e2e | Travel 31、目标 e2e 18；`pnpm verify:test` 515；详见 ROADMAP | 复用现有导入链、失败清理、受控状态、边界说明 |
| 2026-12-21 | Travel I7 P1 离线地图 | 地图只有示意背景，无离线底图；在线瓦片会引入网络/第三方依赖；城市级与国家级需要复用同一投影 | 打包 Natural Earth 110m 数据生成 z0–4 低清瓦片（171 张、约 1.1MB）；`map.ts` 暴露投影 bounds；独立 `OfflineTileBasemap` 做视口裁剪与等距圆柱瓦片叠加；无坐标保留兜底布局；资产说明留 README | `pnpm verify:test` 514；目标 e2e 17；详见 ROADMAP | 离线优先、纯展示、资产归属、可测试性 |
| 2026-12-21 | Travel I6 费用与收口 | 费用没有数据模型/管理入口；展示页缺笔记费用 Tab；首页没有照片统计；预算无法在表单设置；Travel Remote 挂载时未加载样式 | 新增 `Expense` 表/服务/校验与导入导出兼容；`ExpenseManagerModal` + `ExpenseForm`；`DisplayNotesExpenses` 统一币种分组、预算与类别统计；TripFormModal 补预算；HomeStats 补照片；`App.tsx` 引入 `styles.css`；长 Tab 条窄屏滚动；390px e2e | `pnpm verify:test` 514；目标 e2e 17；详见 ROADMAP | SRP、金额表示、隐私、可测试性、响应式风险确认 |
| 2026-12-21 | Travel I5 地图 | 数据已有 TripPlace 坐标与同级交通，但展示页没有地图层；地图节点/路线若混层会破坏领域约束；缺少城市/市内切换与无坐标兜底 | 新增 `map.ts` 统一层级筛选、同级路线过滤与确定性投影；`TravelMap` 组件实现三层切换、市内城市选择、节点/路线计数、列表与规则卡；样本数据补坐标 | `pnpm verify:test` 510；目标 e2e 15；详见 ROADMAP | 领域不变量、纯展示、可测试性 |
| 2026-12-21 | Travel I4 导入导出 | 导入没有批次/幂等模型；文本/PDF 内容无法预览与确认；JSON 无法回读地点/交通/条目；导出没有隐私与照片选项 | 新增 `ImportBatch` 与内容哈希去重；拆 `travel-import-parser.ts`（PDF/文本/JSON 预览）和 `travel-imports.service.ts`（批次生命周期/恢复）；拆 `TravelExportsService` 生成 JSON/Markdown 与隐私选项；UI 拆 `TripTransfer` 与 `TripImportPreview` | `pnpm verify:test` 509；目标 e2e 14；详见 ROADMAP | SRP、幂等、可测试性、隐私边界 |
| 2026-12-21 | Travel I3 照片 | 照片没有数据模型；无法多选上传、取消和编辑最新图；展示页与首页没有相册；文件体与元数据没有分开；封面/隐藏语义缺失 | 新增 `Photo` 表、对象存储 Service/Mapper/日期与 MIME 校验；`PhotoUploadQueue` 独立处理队列、取消和失败；拆 `PhotoCarousel`、`PhotoModal`、`PhotoEditForm`、`DisplayPhotos`、`HomeRecentPhotos`；首页/展示页/编辑器统一按更新时间排序 | `pnpm verify:test` 505；目标 e2e 13；详见 ROADMAP | SRP、DRY、状态边界、可测试性 |
| 2026-12-21 | Travel I2 住宿与展示 | 首页直达编辑壳，缺少只读展示层；没有住宿数据模型与住宿编辑入口；住宿和交通的计划/实际缺少统一的只读视图 | 新增 `Stay` 表/Service/Mapper 与日期范围守卫；拆 `TripDisplayHeader`、`DisplayOverview`、`DisplaySchedule`、`DisplayScheduleLine`、`DisplayStayTransport`、`DisplayTransportCard`、`StayCard`、`DisplayStats`、`StayModal`；抽出共享 `ViewModeTabs`；首页→展示→编辑导航 | `pnpm verify:test` 498；目标 e2e 12；详见 ROADMAP | SRP、DRY、信息分层、可测试性 |
| 2026-12-21 | Travel I1 时间轴与日常条目 | 路线编辑壳没有日期时间轴；计划/实际只有交通；Activity/Meal/TripNote 表单、排序与回退逻辑容易重复；日期缩小可能留下不可见条目 | 新增 Activity/Meal/TripNote 分类表与三个 Service；`schedule.ts` 统一有效日期/排序，`schedule-labels.ts` 统一展示；拆 DayRail、SchedulePanel、ScheduleRow、ItemInspector、ItemTypePickerModal、ActivityModal、MealModal、TripNoteModal；`TripEditor` 切换日程/路线与计划/回忆；日期缩小在服务层校验已有条目 | `pnpm verify:test` 491；目标 e2e 11；详见 ROADMAP | SRP、DRY、领域不变量、可测试性 |
| 2026-12-21 | Travel I0 无迁移重建 | 旧 Travel 依赖全局 Country/City/Location、localStorage trip id、Trip.type 与 calendars tripType；UI 列表/详情/表单耦合；服务层按对象混在一起 | 新 Trip/TripDay/TripPlace/Transport；API 拆 TravelTripsService / TravelPlacesService / TravelTransportsService + TravelMapper；UI 拆 TravelHome、HomeStats、HomeSide、HomeTripRow、TripEditor、TripHeader、PlacesPanel、RoutesPanel、TripFormModal、PlaceModal、TransportModal、StatusBadge；删除旧组件与 geo/seed；TransportModal 保留单个受控表单（348 行，I1 统一类型编辑器时评估再拆） | `pnpm verify:test` 480；`pnpm test:e2e:test` 92；详见 ROADMAP | SRP、模块边界、单一事实源、去兼容层 |
| 2026-12-18 | UI 视觉升级（Design System + Host 首页） | 7 个导航按钮/6 个模块卡逐个手写重复；ui 组件散落 `#fff`、焦点环、遮罩、抽屉阴影硬编码；首页笔记卡片没有缩略图数据 | 新增 `Icon` 原子组件（内联 SVG + test）；Host 导航与模块卡改数据驱动渲染；ui 组件硬编码色收口为 `on-primary`/`focus-ring`/`overlay`/`shadow-lg` token；`NoteHomeCardDto` 增加 `coverImageId` 由正文首图派生并由 Host 经鉴权接口加载；其余 6 个 app 源码 CSS 硬编码色归零并移除 Notes 颜色兜底 | `pnpm verify:test` 473；`pnpm test:e2e:test` 全套 | 组件库优先、DRY、数据驱动、单一事实源、无硬编码 |

| 2026-12-29 | e2e 选择器迁移 + 800px 日历工具栏 | 223 处私有 class 定位绑定实现且临近截止日；800px 宿主侧栏下日历工具栏标题被压成竖排、详情面板入口不可达 | 全部 e2e spec 改为 role/label/text/`data-testid` 或 `data-*` 业务键；为 Calendar、Notes、Host、LifeFolder 与共享 `SidePanel` 补稳定测试钩子；工具栏换行断点 720→900；基线清零 | `pnpm verify:test` 526；`pnpm check:e2e-selectors` 0；`pnpm test:e2e:test` 109 | 可测试性、响应式、可访问性、DRY |

| 2026-12-29 | Notes N-05 出链/反链上下文 | 反链只有标题、无法判断链接所在段落；出链不可见；Markdown 纯文本剥离逻辑只服务摘要 | 共享纯函数 `notePlainText`/`noteWikiLinkIds`/`countNoteWikiLinks`/`noteLinkSnippet` 复用 Markdown 剥离并生成上下文；反链 DTO 增加 `snippet`/`occurrences`；编辑器新增“出链”面板（解析正文、标题解析/失效标注、片段与计数），反链抽屉复用片段渲染；中英德文案；OpenAPI 快照更新 | `pnpm verify:test` 530；`notes-n2` e2e 4 项；`check:i18n` OK；`check:e2e-selectors` 0 | 单一事实源、DRY、模块边界、可测试性 |

| 2026-12-29 | Host R10 移动端壳层 | 390px 下七模块导航溢出到 773px、顶栏过长、首页模块卡 6 列挤压重叠 | 模块条横向滚动（隐藏滚动条）、顶栏换行/隐藏语言标签/截断用户、首页 2 列模块卡与价值行收窄、`host-nav` 稳定钩子、导航点击统一经 `host-nav` 作用域；新增 `host-mobile` e2e | `pnpm verify:test` 530；`pnpm test:e2e:test` 110；`trip-mobile` 仍通过 | 响应式、可访问性、可测试性 |

验证口径（2026-12-21）：`pnpm verify:test` 已在独立 `chpli2_test` 库通过（526 tests，未触碰开发库）；另运行 `pnpm check:e2e-selectors`、`pnpm check:i18n`、`pnpm typecheck`。Travel 相关目标 e2e 27 通过（`trip-calendar` 4、`trip-display` 1、`trip-map` 2、`trip-itinerary` 1、`trip-photos` 1、`trip-transfer` 1、`trip-expenses` 1、`trip-mobile` 1、`trip-home-import` 2、`trip-import-ocr` 2、`trip-import-undo` 1、`trip-import-spreadsheet` 1、`trip-exchange-rates` 1、`trip-templates` 1、`trip-export-render` 1、`user-journey` 6，复用了正在运行的本地 dev 服务）；未重新跑全量 e2e，具体数字以命令输出为准。

---

## 10. 例外与待办

- **业务卡片不迁移**：MemoChip、GoalCard、TripCard、BookmarkItem 等保留在 app；出现第二个 app 同模式时再抽。
- **一次性布局不抽象**：只出现一次、且没有明确复用场景的页面区块，不强行组件化。
- **兼容类名是临时债**：`cal-main`、`detail-panel`、`tag-editor` 等保留到对应 e2e 迁移到 role/testid 后再删。
- **未完成的无障碍项**：`SidePanel` 在移动端 overlay 时仍缺焦点陷阱/滚动锁；Modal 已补齐。Notes 阅读视图已抽为 `NoteReading`，抽屉已用 `SidePanel` contained 模式。
- **Lint 基线未启用**：仓库原本没有 ESLint/Biome 配置，直接全量启用会在冻结 app 上产生大量无关改动。当前先用 selector/i18n/typecheck/build/CI 作为门禁；下一步单独解冻一个 lint 切片，先只对 `packages/ui` 与 Memo/Notes 启用。
- **未迁移的 app**：Host、Travel、Bookmarks、Growth、LifeFolder 仍使用各自布局，按垂直切片逐个迁移；迁移前先补库能力，不要在 app 里临时复制。
- **有意的例外**：`DetailPanel` 仍有约 350 行、12 个表单状态；它共享校验、dirty snapshot 和 imperative submit handle，拆分会增加跨组件状态传递。保留单组件并在下次引入表单 reducer 时再拆分，属于“评估后暂不拆”，不是遗漏。
- **Travel I0 表单例外**：`TransportModal` 约 348 行，保留路线字段、端点选择、时区换算、校验与提交的单一受控状态；I1 引入通用类型编辑器表单模型时再拆，当前拆分会增加大量透传 props。
- **Travel R7a 导入导出面板例外**：`TripTransfer` 约 300 行，集中批次列表/预览/确认/撤销与导出选项；两者共享错误状态与 trip 重载，后续再按导入/导出分区拆分。
- **Travel R7b-2 导出渲染例外**：`TravelExportsService` 约 324 行、`travel-export-svg.ts` 约 291 行，前者负责数据/照片/格式，后者负责单一 SVG 版式；两者拆分后仍是两个独立职责，后续版式扩展再拆页眉/日条目/照片区块。
- **Travel I4 导入服务例外**：`TravelImportsService` 约 391 行，涵盖批次生命周期与 JSON 全量恢复；解析已拆到 `travel-import-parser.ts`，后续再把恢复执行器拆成独立服务。
- **Travel I1/I2/I3/I6 编辑页例外**：`TripEditor` 约 452 行，集中页面数据加载、视图模式、选中条目、四类弹窗/删除确认与路线/日程切换；子组件已拆分，后续再抽 modal controller hook，当前保留单一页面状态边界。

---

## 11. 新优化台账模板

```markdown
| YYYY-MM-DD | 范围 | 发现的问题（具体到重复/依赖/复杂度） | 优化（新增/抽取/改名/边界） | 实际运行过的验证 | 对应原则（SRP/DRY/KISS/可读性/可测试性等） |
```
