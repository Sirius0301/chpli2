# @chpli2/e2e

CHPLI2 的端到端测试（Playwright + Chromium），覆盖 Travel ↔ Calendar 垂直切片的主流程。

## 选择器规范

新增/修改 spec 必须遵守 [`SELECTOR_CONVENTIONS.md`](SELECTOR_CONVENTIONS.md)：优先 role/label/text/testid，禁止新增私有 class 定位；存量类名由 `legacy-class-selectors.json` 基线守护，2027-01-31 前逐步清零。

## 覆盖范围

- `memo-day-notes.spec.ts`（2026-11-27/30）：Memo 日视图 Notes 栏默认与 Day 按钮右边缘对齐、打开编辑面板时左移；当天 Notes 列表与编辑视图跳转、tooltip、侧栏/抽屉调宽持久化。
- `notes-mermaid.spec.ts`（2026-11-27/30）：Mermaid 思维导图/流程图渲染、彩色/极简主题切换、图表模板插入、解析失败回退源码。
- `notes-trash.spec.ts`（2026-11-27）：Notes 回收站入口、恢复、清空二次确认与永久删除。
- `memo-m4.spec.ts`（M-03/M-04 追加）：通知点击直达实例、跨模块返回打开；due 卡片在筛选/搜索排除目标时仍能在日视图显示 Memo。
- `memo-search.spec.ts`（M-01）：标题/备注/标签全局搜索、已完成弱化、结果跳转与清除；Memo 搜索 `limit/offset` 加载更多。
- `memo-jump-date.spec.ts`（M-04）：工具栏日期选择器跳转、保留视图；桌面/390px toolbar 不溢出与标题/日期/tabs 几何回归；窄屏默认全宽日历、筛选栏按需展开。
- `notes-taxonomy.spec.ts`（N-02）：标签/分类整行打开 Modal 编辑/合并/删除、草稿/筛选同步，以及侧栏分区滚动/无横向溢出。
- `memo-bugfix.spec.ts`（Memo 标签追加）：Memo 标签行点击打开统一 Modal，重命名/删除。
- `notes-n2.spec.ts`（N-03/N-04 追加）：全量搜索标题/摘要/命中标签 `<mark>` 高亮；工具栏历史图标、版本保留说明、版本「对比」当前/上一版行级 Diff。
- `notes-n3.spec.ts`（分页/卡片追加）：NotesHome `/api/notes/page` 首屏 20 条 + 滚动/按钮继续加载；卡片/列表标题、摘要、日期、分类、标签。

单规格文件 `trip-itinerary.spec.ts`：

1. **时间轴编辑** — B 风格日程页按天显示位置、活动、餐饮、笔记、住宿；通过“添加条目”类型选择新建 Activity / Meal / TripNote / Stay。
2. **计划/回忆** — Plan/Recall 切换；实际为空时显示沿用计划。
3. **条目操作** — 点选条目后在右侧属性栏编辑活动标题；从属性栏删除活动，覆盖取消和确认两条路径。

单规格文件 `trip-display.spec.ts`：

1. **展示页** — 首页进入只读展示页，覆盖概览、日程、住宿交通、照片标签；住宿卡片、当天住宿和相册。
2. **计划/回忆** — 实际入住/退房日期改变日程分组；无实际日期时显示“沿用计划”。
3. **编辑入口** — 展示页的“编辑”进入路线/日程编辑页。

单规格文件 `trip-photos.spec.ts`：

1. **多选上传** — 一次选择两张照片，缩略图进入上传队列，上传成功后自动编辑最新一张。
2. **元数据与删除** — 修改说明、设为封面、保存；选择另一张并删除，确认对话框覆盖取消/确认语义。
3. **展示闭环** — 关闭编辑器返回展示页，照片 Tab 显示相册；回首页显示最近回忆轮播。

单规格文件 `trip-templates.spec.ts`：

1. **行程模板** — 新建行程选择城市短途模板，预填标题并生成可编辑的活动/笔记骨架。

单规格文件 `trip-import-undo.spec.ts`：

1. **导入撤销** — 确认 Markdown 导入后通过二次确认撤销，批次变为 Undone 且导入的笔记消失。

单规格文件 `trip-import-ocr.spec.ts`：

1. **图片 OCR 导入** — 上传 PNG 行程截图，Tesseract 生成笔记预览，确认后在日程中可见图片里的 Day 内容。
2. **扫描 PDF OCR** — 无文字层 PDF 通过页面渲染 + Tesseract 预览并导入。

单规格文件 `trip-home-import.spec.ts`：

1. **首页 JSON 备份导入** — 首页“导入行程”把 Travel JSON 备份创建成新行程并打开展示页。
2. **首页 Markdown 新行程导入** — 选择 Markdown，填写标题/日期，解析预览后确认导入。

单规格文件 `trip-expenses.spec.ts`：

1. **费用记录** — 编辑器通过费用管理器新增一笔费用（金额、币种、类别、日期）。
2. **费用统计** — 展示页“笔记费用”Tab 同时显示笔记、预算使用率、类别汇总与费用行。

单规格文件 `trip-mobile.spec.ts`：

1. **390px 评估** — 首页与“笔记费用”Tab 在 390px 下 Travel 模块内容不横向溢出；Host 壳层保持桌面优先。

单规格文件 `trip-map.spec.ts`：

1. **地图图层** — 默认城市图层显示城市节点与城市间同级路线；切到国家图层显示国家节点且无同级路线；市内图层按城市显示地点与路线；离线低清瓦片节点/路线不变；可切换在线底图并显示归属。
2. **在线底图降级** — 拦截在线瓦片失败时自动回到离线底图并显示提示。

单规格文件 `trip-exchange-rates.spec.ts`：

1. **多币种费用** — 设置 Trip 级手动汇率，展示基准币种合计，修改汇率后已保存快照不变。

单规格文件 `trip-import-spreadsheet.spec.ts`：

1. **CSV/Excel 费用导入** — 上传 CSV 与 XLSX 费用表，预览、确认并在笔记费用页看到金额与分类。

单规格文件 `trip-export-render.spec.ts`：

1. **PDF/长图导出** — 选择 PDF/长图 PNG 并下载，校验 `%PDF` 与 PNG 文件签名。

单规格文件 `trip-transfer.spec.ts`：

1. **导入预览** — 上传 Markdown，展示解析计数/映射/预览条目，确认导入后笔记进入当前行程。
2. **导出回读** — 点击导出 JSON 备份，下载后检查格式与导入的笔记标题。

单规格文件 `trip-calendar.spec.ts`：

1. **完整闭环** — B 风格首页新建行程 → 添加国家/城市地点 → 添加同级交通段（同步开关默认开）→
   Calendar 出现恰好一个事件 → 修改计划时间后仍只有一个事件且时间已更新（幂等）→
   `page.reload()` 后行程与事件仍在（持久化）→ 删除交通段（先取消确认对话框不删，再确认删除）→ 日历事件消失。
2. **校验** — 同端点线路：TransportModal 即时提示错误且提交被阻止；
   跨层级、跨城市地点路线由 API 直接断言 400 与稳定 errorCode
   （`ROUTE_LEVEL_MISMATCH` / `ROUTE_CITY_MISMATCH`）。
3. **同步默认值** — ENDED 行程的交通段同步开关默认关闭且不产生日历事件。
4. **i18n** — 语言切换器在 中文 / English / Deutsch 间切换导航文案。
测试自包含：每个用例自己创建行程与交通段；globalSetup 会幂等执行
`pnpm -C services/api db:migrate`；Travel 行程与地点由用例自行创建。

## 前置条件

- Node 24 + pnpm 11；PostgreSQL 已在 `localhost:5432` 运行（`pnpm dev:db` 用 Docker 启动；
  `DATABASE_URL` 默认为 `postgresql://chpli2:chpli2@localhost:5432/chpli2`）。
- Chromium 浏览器：`npx playwright install chromium`（只需一次）。

## 运行

```bash
# 在仓库根目录；先停止占用 3000–3006/4000 的 dev server
pnpm install
npx playwright install chromium   # 首次
pnpm test:e2e:test                # 独立 chpli2_test 库，Playwright 自己拉起服务
# 直接跑现有 dev 服务/库（不隔离）：pnpm test:e2e
```

`test:e2e:test` 设置 `E2E_ISOLATED_DB=1`，Playwright 不复用已有服务器；如果 dev server 占着端口会启动失败，这是有意的隔离保护。

`playwright.config.ts` 的 `webServer` 会自动启动 8 个服务（API :4000、host :3000、
travel :3001、calendar :3002），本地已占用对应端口时直接复用
（`reuseExistingServer = !CI && !E2E_ISOLATED_DB`；`test:e2e:test` 下要求端口空闲并强制自己起服务）。服务 stdout/stderr 被
`e2e/scripts/dev-server.mjs` 同时输出到控制台与 `e2e/.logs/<name>.log`，调试时先看日志。

强制重启所有服务：

```bash
lsof -ti:3000,3001,3002,3003,3004,3005,3006,4000 | xargs kill
pnpm test:e2e:test
```

失败时查看报告：`pnpm -C e2e report`（HTML report）。

## 与根测试体系的关系

- 本包**同时**提供 `test` 与 `test:e2e` 两个等价脚本（`playwright test`）。
- 仓库根 `package.json` 提供 `test:e2e`（现有 dev 库）和 `test:e2e:test`（独立 `chpli2_test`）。
- 根 `pnpm -r test` / `pnpm test` 通过 `--filter '!./e2e'` **排除**本包，避免在没有
  浏览器环境时因缺 Chromium 而挂掉；端到端测试请显式使用 `pnpm test:e2e:test`；只有明确要复用 dev 服务/库时才用 `pnpm test:e2e`。

## 已知限制

- 单 worker 串行（`workers: 1`）。`test:e2e:test` 使用隔离数据库；旧的 `test:e2e` 复用 dev 服务/库。
- 断言中的时间显示依赖浏览器与 Node 处于同一时区（配置固定为 `Asia/Shanghai`）。
- 运行结束后 Playwright 会自动关闭它启动的服务；复用已有服务时不会代为关闭。
