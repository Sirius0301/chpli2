# CHPLI Roadmap

> 维护规则：每完成一个垂直切片更新本文档；已决策事项注明日期，未决策项标注「待定」，不写入未确认的设想。
>
> 2026-12-18：已完成的切片任务书与过期走查记录已从仓库清理；决策要点保留在本文「已决策事项」，实现以代码为准。

## 当前状态（2026-12-29）

- **Host R10 移动端壳层（2026-12-29）**：390px 下 Host 侧栏改为可横向滚动的模块条（隐藏滚动条）、顶栏隐藏语言标签并截断用户名、顶栏允许换行；首页价值行收窄、模块卡改为 2 列并隐藏描述与箭头；新增 `host-mobile` e2e 验证首页与六个模块在 390px 无页面级横向溢出；所有 e2e 的 Host 导航点击统一经 `host-nav` 作用域；顺带修复 `notes-n3` 大列表分页 e2e 与 IntersectionObserver 自动加载的竞态（轮询等待加载完成，按钮仅作回退）。验证：`pnpm verify:test` 530、`pnpm test:e2e:test` 110（新增 `host-mobile`）；`trip-mobile` 仍通过。

- **Notes N-05 出链/反链上下文（2026-12-29）**：反链 API 返回 `snippet` 与 `occurrences`（共享纯函数 `notePlainText`/`noteWikiLinkIds`/`countNoteWikiLinks`/`noteLinkSnippet`）；Notes 编辑器新增“出链”面板，从当前正文解析 `[[id]]`、解析标题（失效链接标注）并展示上下文片段；反链抽屉同样展示片段与多处引用计数；中英德文案；OpenAPI 快照已更新。验证：`pnpm verify:test` 530（shared 71、ui 34、API 271、bookmarks 5、calendar 35、growth 8、host 23、lifefolder 4、notes 46、travel 33）；`notes-n2` e2e 4 项通过。

- **e2e 选择器全量迁移与 800px 日历工具栏修复（2026-12-29）**：223 处存量私有 class 定位全部迁移为 role/label/text/`data-testid` 或 `data-*` 业务键，`e2e/legacy-class-selectors.json` 基线清零（守卫 0）；为 Calendar、Notes、Host、LifeFolder 与共享 `SidePanel` 补充稳定测试钩子（含 `data-priority`/`data-completed`/`data-today` 状态属性）；修复 800px 下宿主侧栏挤压日历工具栏导致标题竖排、详情面板入口不可达的真实响应式缺陷（工具栏换行断点 720→900）。验证：`pnpm verify:test` 526 全绿、`pnpm test:e2e:test` 109 全绿、`check:e2e-selectors` OK(0)。

- **文档基线修复与 TripEditor 首帧空日程修复（2026-12-29）**：恢复被 Travel 任务书覆盖的根 `README.md` 并更新到 R9；修正 Travel 任务书“多币种不换算”的过期基线、ROADMAP 日期、`.env.example`/`apps/host/.env.example` 中未实现的 `LIFE_ASSIST_*` 说明；按用户指令解冻 Host（R10）与 LifeFolder（L2）。全量复核时 `TripEditor` 单测偶发失败：`selectedDate` 仅由 effect 在 trip 加载后设置，首帧以空日期渲染日程；改为渲染期派生 `activeDate`（state 无效时回退 `initialDay`），Travel 单测连续 5 次 33 通过。验证：`pnpm verify:test` 526（shared 67、ui 34、API 271、bookmarks 5、calendar 35、growth 8、host 23、lifefolder 4、notes 46、travel 33）；`check:e2e-selectors` 223 未增加、`check:i18n` OK。
- **Travel R6 高清离线瓦片包（2026-12-21 决定不做）**：用户决定不做高分辨率离线瓦片包；保留 z0–4 低清离线底图与 R5 在线底图。原因：高 zoom 数据量增长、OSM 公共瓦片禁止批量/离线下载、商业/自建源的许可与分发条款需逐项确认。
- **Travel R9 多币种费用（2026-12-22）**：Trip 预算币种为基准；默认在线当前汇率（6 小时内存缓存），Trip 级手动汇率优先；费用保存原币与 `baseCurrency/baseAmountMinor/exchangeRate/rateSource/rateAt` 快照；展示页基准币种合计与汇率管理弹窗；预算币种变更清空快照和手动汇率。验证：API 271、Travel 33、`pnpm verify:test` 526、目标 e2e 27。
- **Travel R7b-3 CSV/Excel 费用导入（2026-12-22）**：新增 `xlsx` 依赖，支持 `.csv/.xls/.xlsx` 第一张工作表；中英文字段别名、Trip 币种回退、类别映射、日期/金额校验、1000 行上限与行号错误；每行写入 Expense 并复用 ImportBatch 预览/确认/撤销。验证：API 269、Travel 32、`pnpm verify:test` 523、目标 e2e 26。
- **Travel R7b-2 PDF/长图导出（2026-12-22）**：服务端按行程数据生成自包含 SVG，再通过本机 `rsvg-convert` 输出 PDF/PNG；支持 PDF/PNG 格式、当前语言、照片/费用/价格隐藏选项；不引入 Headless Chromium。新增 `rsvg-convert` 与 CJK 字体运行时要求。验证：API 267、Travel 32、`pnpm verify:test` 521、目标 e2e 25。
- **Travel R7b-1 扫描 PDF OCR（2026-12-21）**：既有 `pdftotext` 无文字时改用 `pdfinfo`/`pdftoppm` 渲染页面并由本机 Tesseract OCR，最多 10 页；无文字页跳过、全部无文字报错；复用文本分段预览/确认。验证：API 267、Travel 32、`pnpm verify:test` 521、目标 e2e 24。
- **Travel R7a 导入批次撤销（2026-12-21）**：ImportBatch 确认时记录本批创建的实体 ID；新增 undo API，按依赖顺序删除本批次创建条目并保留批次为 UNDONE；旧批次无追踪记录时不可撤销；失败/已删除条目幂等跳过；contentHash 改写允许同内容重新导入。UI 增加二次确认的撤销入口。验证：API 266、Travel 32、`pnpm verify:test` 520、目标 e2e 23。
- **Travel R5 在线底图（2026-12-21）**：地图 Tab 增加离线/在线底图切换，默认离线；在线瓦片使用 Web Mercator 与节点/路线对齐；provider URL/归属通过 `.env.example` 配置，不在前端 env 放密钥；瓦片失败自动回退离线并提示。验证：Travel 32、`pnpm verify:test` 518、目标 e2e 22。
- **Travel R4 行程模板（2026-12-21）**：内置城市短途（3 天）、海边度假（5 天）、商务出差（2 天）三个模板，创建时预填标题/日期并生成真实活动与笔记骨架（复用现有 Activity/TripNote API）；天数不足阻止提交、骨架失败清理临时行程。验证：Travel 31、`pnpm verify:test` 517、目标 e2e 21。
- **Travel R3 首页封面与新行程导入（2026-12-21）**：`TripSummaryDto` 增加 `coverPhotoId`，列表取未隐藏封面或最近未隐藏照片；首页行程行显示鉴权封面。首页导入扩展为 PDF/Markdown/文本/图片：弹窗填写标题/起止日期，解析预览后确认；取消预览清理临时行程；JSON 备份仍走 R1 回读。验证：Travel 31、`pnpm verify:test` 517、目标 e2e 20。
- **Travel R2 图片 OCR 导入（2026-12-21）**：`ImportSourceType` 增加 `IMAGE`；支持 PNG/JPEG/WebP/GIF，魔数与大小校验后沿用 ImportBatch 幂等/对象存储/预览/确认；本地 Tesseract 提取文本并经既有 Day/日期分段生成笔记，默认请求 `chi_sim+eng` 并过滤未安装语言（当前开发机仅 `eng`）。验证：API 264、Travel 31、`pnpm verify:test` 517；目标 e2e 19（新增 `trip-import-ocr`）。
- **Travel R1 首页 JSON 备份导入（2026-12-21）**：首页“导入行程”读取 `chpli2-travel-backup` v1 的 trip 元数据，创建新行程后复用现有导入预览/确认；失败清理新行程；不新增后端/API。当时仅支持 JSON 备份；PDF/Markdown 新行程导入与封面由 R3、图片 OCR 由 R2 补齐。验证：Travel 31、目标 e2e 18、`pnpm verify:test` 515。剩余任务见 [Travel-Remaining-Taskbook.md](.kimi-code/agents/docs/Travel-Remaining-Taskbook.md)。
- **Travel I7 P1 离线地图切片（2026-12-21）**：打包 Natural Earth 110m 数据生成的等距圆柱低清瓦片（z0–4、256×128、171 张、约 1.1MB），地图 Tab 按当前行程视口裁剪显示，不请求在线瓦片；保留三层、节点/路线、计数与规则卡；无坐标时仍用确定性兜底。更高清瓦片包 2026-12-21 决定不做；协作与更多导入源仍待另立任务（图片 OCR、模板与在线底图分别由 R2/R4/R5 补齐）。验证：`pnpm verify:test` 514；Travel + user-journey 目标 e2e 17 通过。
- **Travel I6 费用与收口（2026-12-21）**：新增 `Expense` CRUD 与 `EXPENSE_NOT_FOUND`，类别/金额/币种/日期校验、Trip 日期守卫；编辑器和导入导出接入费用；展示页新增笔记费用 Tab（预算、类别统计、费用列表）；首页统计补照片；Trip 表单补预算/币种；修复 Travel Remote 入口未引入 `styles.css` 导致 Host 挂载无样式的问题。390px 评估：Travel 模块与长 Tab 条不横向溢出，Host 壳层仍为桌面优先。验证：`pnpm verify:test` 514（API 262、travel 30）；目标的 Travel + user-journey e2e 17 通过（运行在已有本地 dev 服务上）；开发库已生成费用/预算样本。
- **Travel I5 地图（2026-12-21）**：沿用 TripPlace 坐标与同级 Transport；展示页新增地图 Tab，支持国家 / 城市 / 市内三层、市内城市选择、节点/路线计数、节点与路线列表、同级规则提示和示意地图声明；无坐标时使用确定性兜底布局；样本数据补齐坐标。验证：`pnpm verify:test` 510（API 260、travel 28、其余按模块回归）；`trip-calendar` 4 + `trip-display` 1 + `trip-map` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `trip-transfer` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）。
- **Travel I4 导入导出（2026-12-21）**：新增 `ImportBatch` 与内容哈希幂等；支持 PDF（`pdftotext` 提取）/Markdown/文本/JSON 导入，文本按 Day/日期分段生成笔记，JSON 备份可还原地点、交通、条目与照片；导入先预览后确认，重复上传返回原批次；导出 JSON 备份、行程表 Markdown、回忆册 Markdown，支持包含照片、隐藏确认号与价格；展示页新增导入导出 Tab。验证：`pnpm verify:test` 509（API 260、travel 27、其余按模块回归）；`trip-calendar` 4 + `trip-display` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `trip-transfer` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库已导入三份参考 PDF 样本。
- **Travel I3 照片（2026-12-21）**：新增 `Photo` 表与对象存储上传（MIME/大小校验、用户隔离、封面唯一、隐藏、上传批次），照片元数据与文件分离；Trip 详情聚合照片，首页最近照片接口；编辑器类型选择新增照片管理器（多选上传队列、取消当前、自动编辑最新、取消/删除确认），展示页新增照片相册，首页新增最近回忆轮播；删除 Trip 清理对象，日期缩小守卫覆盖照片日期。验证：`pnpm verify:test` 505（API 257、travel 26、其余按模块回归）；`trip-calendar` 4 + `trip-display` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库已应用 I3 迁移并生成含照片的样本数据。
- **Travel I2 住宿与展示（2026-12-21）**：新增 `Stay` 表与 CRUD API、行程日期范围守卫和 `STAY_NOT_FOUND`；B 风格只读展示页上线（概览 / 日程 / 住宿交通），首页进入展示页、展示页“编辑”进入编辑页；展示页含住宿卡片、时间轴住宿条目、当天住宿和计划/回忆切换；编辑器类型选择新增住宿。验证：`pnpm verify:test` 498（API 255、travel 21、其余按模块回归）；`trip-calendar` 4 + `trip-display` 1 + `trip-itinerary` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库已应用 I2 迁移并生成含住宿的样本数据。
- **Travel I1 时间轴与日常条目（2026-12-21）**：新增 `Activity`、`Meal`、`TripNote` 三张分类表与 CRUD API；`TripDto` 聚合活动/餐饮/笔记；行程日期缩小会拒绝排除已有条目；B 风格编辑页增加“日程/路线”切换、日期轨、计划/实际表、右侧属性栏、类型选择与三类编辑器；TripHeader 提供计划/回忆切换和实际为空时沿用计划的视图。验证：`pnpm verify:test` 491（API 252、travel 17、其余按模块回归）；`trip-calendar` 4 + `trip-itinerary` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库已应用 I1 迁移并生成含活动/餐饮/笔记的样本数据。
- **Travel I0 新行程与路线底座（2026-12-21）**：按已确认的无迁移方案删除旧 `Trip`/`Transport`/`Country`/`City`/`Location` 及 Travel 来源的日历/outbox 行，落地新 `Trip`、`TripDay`、`TripPlace`、`Transport`；API 改为 Trip/Place/Transport CRUD，支持同级与同城校验、端点时区、用户隔离与日历投影；Option B 首页（服务器列表/筛选/统计/下一程/概览/创建）与路线编辑壳（地点树/路线表/三套弹窗/删除确认）上线；旧 localStorage trip id、旧 geo API 与 `Trip.type` 全部移除。`scripts/create-test-data.mjs` 已生成三趟新模型样本；旧 geo seed 删除。验证：`pnpm verify:test` 480（shared 67、ui 34、API 248、host 23、calendar 35、notes 46、travel 10、bookmarks 5、growth 8、lifefolder 4）；`pnpm test:e2e:test` 92 通过；开发库迁移与新版规则测试数据已写入。
- **Travel 解冻与无迁移重建决策（2026-12-19）**：用户确认保留并采用 **Option B · 行程工作台** UI 设计，明确解冻 Travel；旧 Travel 未实际使用，明确**不做旧数据迁移**，旧测试数据可删除。设计依据：[travel-mockups/README.md](.kimi-code/agents/docs/travel-mockups/README.md)（总览 `gallery-b.html`）；计划：[Travel-Iteration-Plan.md](.kimi-code/agents/docs/Travel-Iteration-Plan.md)（v2，已确认；I0–I6、I7 P1 离线地图、R1–R5、R7a、R7b-1/R7b-2/R7b-3、R9 已交付）；剩余优先级：[Travel-Remaining-Taskbook.md](.kimi-code/agents/docs/Travel-Remaining-Taskbook.md)。
- **Host 侧边栏导航（2026-12-19）**：按用户本轮指令解冻 Host（仅调整侧边栏顺序与点击重置导航，未修改其他冻结 app）；顺序调整为 首页 → 日历 → 行程 → 笔记 → 书签 → 成长 → 人生文件夹。每次点击模块项都会递增导航 nonce 并重新挂载对应 remote，点击当前 app 也会回到其主页（如 Notes 编辑器 → NotesHome、Travel 详情 → 行程列表、Growth 子页 → 目标页）。新增 Host 单测与 `host-nav` e2e（顺序、Notes 回主页）。测试：Host 23、`host-nav` e2e 2 项通过；全量 e2e 91 通过、1 项 `user-journey` 日历用例因周六无「次日列」而失败（与本次无关）。
- **Notes 预览换行保留（2026-12-19）**：预览/分屏/阅读视图新增本地 `remark-hard-breaks` 插件，使 Markdown 文本中的单个换行显示为 `<br>`，`\n\n` 仍为独立段落，长文连续行与编辑器行结构一致；段落间距由 0.4em 调整为 1.5em，源文空行在预览中有可见间隔；代码块/行内代码不受影响。新增单元测试覆盖单换行与空行分段，Notes 测试 46、Notes 相关 e2e 37 通过。
- **Notes 抽屉折叠（2026-12-19）**：左侧搜索与标签栏的抽屉按钮放在侧栏头部「新建笔记」旁边，仅保留图标（保留 `aria-label`，无可见文字/tooltip）；收起后仅保留顶部窄工具栏（含图标展开按钮与「新建笔记」），主区域随之扩展；窄屏默认收起，与 Calendar 筛选栏一致。编辑器标题/发布信息区新增向下抽屉按钮，收起后正文 canvas 占用释放出的高度。中/英/德文案齐全；新增 `notes-drawers` e2e 覆盖侧栏宽度变化、仅图标按钮、窄屏默认状态与正文高度增长。测试：Notes 45、`pnpm check:i18n`、Notes 相关 e2e 全部通过。
- **Memo 周视图标题（2026-12-19）**：周视图工具栏标题由「11月22日 – 2026年11月28日」改为「2026年：11月22日 – 11月28日, 第47周」；周数按周日为首日计算（年内第 N 个周日即第 N 周，年标签取周起始年，跨年周显示「2026–2027年」），中/英/德三语模板；窄屏标题在空格处换行、不拆日期 token，e2e 标题高度断言调整为 <45（工具栏高度 <90 不变）。测试：Calendar 35、`pnpm check:i18n`、`memo-jump-date` + `memo-day-notes` e2e 8 项通过。
- **UI 视觉升级（2026-12-18，用户选择「品牌蓝 · 轻玻璃」，解冻全部 app）**：`packages/ui` token 扩展为轻玻璃蓝色体系（保留品牌蓝 `#1677ff`；新增浅蓝渐变页底、可选玻璃 chrome、柔和阴影、较大圆角、`on-primary/focus-ring/overlay/shadow-lg/radius-xl/accent/hero` token）；新增 `Icon` 原子组件（内联 SVG 线图标，`tsx+test`）；清理 ui 组件中的硬编码颜色（`#fff`、焦点环、遮罩、抽屉阴影）并改引用 token；Host 壳层改版：玻璃侧栏/顶栏、图标导航与选中态、原创矢量山景 hero（`hero-mountains.svg`）、图标模块卡、笔记卡片缩略图；首页笔记卡片 DTO 增加 `coverImageId`（取正文首张 `note-image://`），Host 经鉴权接口加载真实缩略图，无图时回退图标。信息架构与现有交互不变（仍是真实模块：旅行/书签；未新增「写笔记」悬浮入口）。测试：shared 67、ui 34、API 257、Host 21、Calendar 28、Notes 43、Travel 6、Bookmarks 5、Growth 8、LifeFolder 4，`pnpm verify:test` 473、e2e 全套见本轮交付。用户已明确本轮 UI 设计解冻全部 app；落地按 AGENTS.md 逐 app 迁移并跑受影响测试。**续（同日）**：其余 6 个 app 的 `src/styles.css` 硬编码颜色全部改引用 token（新增 `success-text` / `warning-text` / `tag-*` token），并移除 Notes 的 7 处 `var(--chpli-x, 兜底)`；`apps/*/src/styles.css` 硬编码颜色与颜色兜底均为 0，其余 app 通过共享 token 自动跟随新视觉。
- **Harness/流程治理（2026-11-27）**：规则改为单一事实源（`AGENTS.md` 10 条强制规则 / harness 工作流与陷阱 / checklist 验证矩阵 / clean-code 台账 / UI README / e2e 选择器规范）；新增 `pnpm verify:test`（自动使用独立 `chpli2_test`）、`pnpm test:e2e:test`（隔离库且不复用 dev 服务）、`check:e2e-selectors`（私有 class 基线只减不增）、`check:i18n`（三语 key 一致性）；新增 GitHub Actions CI。当时冻结 Host/Travel/Bookmarks/Growth/LifeFolder，只推进 Memo/Notes（Travel 已于 2026-12-19 解冻）。
- **Mermaid 思维导图主题（2026-11-30，N-11 后续）**：思维导图提供「彩色 / 极简」两种 XMind 风格；中央主题深色、分支独立色板、根边粗渐变细、圆角节点与无硬边框；主题切换持久化；通过注入 SVG 样式绕过 Mermaid 内置 id 选择器。Mermaid 原生径向布局与 XMind 自由布局仍有差异。测试：Notes 43、e2e 60、`pnpm verify:test` 469。
- **Notes 侧栏标题计数（2026-11-30）**：标签、分类标题右侧分别显示各自候选数量（不同标签/分类数，非笔记总数），与行内单值计数互补；筛选/别名更新后随聚合刷新。测试：Notes 42、e2e 60、`pnpm verify:test` 468。
- **Memo 日视图 Notes 栏对齐（2026-11-30）**：桌面日视图的「当天笔记」栏默认右边与工具栏 `Day` 按钮右边对齐（16px 工具栏内边距）；打开 Memo 编辑面板时主区域收缩，Notes 栏随之左移，关闭后恢复。新增几何 e2e 断言。测试：Memo/Notes e2e 60、`pnpm verify:test` 467。
- **Memo 日视图 due-card 可见性修复（2026-11-30）**：点击「即将到期」卡片时，若当前标签/优先级筛选或搜索排除了目标 Memo，会先清理这些排除条件，再跳日视图并打开编辑面板；若目标本来就匹配筛选则保留筛选。新增 e2e 覆盖筛选/搜索两种排除场景。测试：Memo/Notes e2e 59、`pnpm verify:test` 467。
- **Notes 版本 Diff（2026-11-27，N-04 已交付）**：版本历史保留编辑器工具栏图标入口；移除提示行文字「历史」按钮与仅作提示的「已备份」文字（保存中/失败状态仍保留）。「对比」Modal 支持“当前草稿 / 上一版”切换、新增/删除行数与标题变化，行级 LCS Diff 着色；版本抽屉说明自动保存生成版本、仅保留最近 50 个并显示数量。测试：Notes 41、e2e 59、`pnpm verify:test` 467。
- **Notes 侧栏/标签编辑与列表分页（2026-11-27）**：Notes 左侧栏移除整体滚动/横向滚动，标签与分类分区各自竖向滚动；搜索框宽度修正；标签/分类整行点击打开编辑 Modal（保存/删除/关闭），不再内联编辑。NotesHome 改为 `/api/notes/page` 服务端分页 + 滚动/按钮加载更多；Memo 搜索增加 `limit/offset` 分页和加载更多。Memo 标签也改为整行点击 Modal 编辑（与 Notes 统一，复用 `EditNameModal`）；Notes 卡片/列表模式均补齐标题、摘要、完整更新日期、分类与全部标签。测试：API 257、UI 32、Notes 38、e2e 58、`pnpm verify:test` 464、`pnpm build` 成功。
- **Memo 跳转到日期（2026-11-27，M-04 已交付）**：工具栏新增原生日期选择器，直接跳转到指定日期并保留当前月/周/日视图；跳转清理搜索、走未保存草稿保护并关闭旧详情面板。首版日期输入因共享 `Input` 的 `width:100%` 覆盖而压垮工具栏（标题竖排、视图 tabs 0 宽），已用 `.cal-toolbar__period` 包装与高特异性宽度修复，并补桌面/390px 几何回归断言；窄屏默认隐藏筛选栏、按需展开，让日历占满宽度。测试：Memo/Notes e2e 57（新增跳转 + 几何回归 + 窄屏筛选切换）、`pnpm verify:test` 458。
- **Notes 搜索高亮/摘要（2026-11-27，N-03 已交付）**：NotesHome 搜索结果对标题、正文摘要、命中标签做安全 `<mark>` 高亮；正文摘要以首个命中为中心截取，Markdown 先转纯文本；无 `dangerouslySetInnerHTML`；`OverflowTooltip` 支持富文本子内容但 tooltip 仍显示完整标题。测试：Notes 37、e2e 54、`pnpm verify:test` 458。
- **Notes 标签/分类管理（2026-11-27，N-02 已交付）**：侧栏标签/分类行支持内联重命名、两次点击删除；重命名到已有名字自动合并，删除标签只移除标签、删除分类变为未分类；跨所有笔记（含回收站）事务更新，不写正文版本；当前草稿与筛选同步更新，避免保存旧值。测试：API 254、Notes 33、e2e 54（新增 2 条管理用例）、`pnpm verify:test` 454。
- **Memo 搜索（2026-11-27，M-01 已交付）**：侧栏新增搜索框；`GET /api/memos?q=` 全局搜索标题/备注/标签（排除已删除、包含已完成且弱化显示），可叠加标签/优先级；主区域展示结果，点击跳到对应日视图并打开编辑面板，清除搜索返回日历。测试：API 250、Memo/Notes e2e 52（新增 2 条搜索用例）、`pnpm verify:test` 450。
- **Memo 通知深链接（2026-11-27，M-03 已交付）**：通知携带 `memoId/date`；点击聚焦窗口并直达对应日视图/编辑面板；Calendar 已挂载时直接打开并清理 `chpli2-pending-open`，未挂载时经信箱 + `chpli2-navigate` 回到 Memo 再由挂载 mailbox 打开；保留未保存草稿保护。测试：Memo/Notes e2e 50（新增 2 条：直接点击、跨模块点击），`pnpm verify:test` 448。
- **Notes 回收站（2026-11-27，N-01 已交付）**：左侧栏底部新增“回收站 + 数量”入口，主区域切换为 `NotesTrash` 视图；`GET /notes/trash`、`POST /notes/:id/restore`、`DELETE /notes/trash` 全部用户隔离；删除仍为软删并永久保留，恢复幂等，清空需 `alertdialog` 二次确认并永久删除（清理对象存储）；普通列表/搜索/首页/反链继续过滤已删除笔记。测试：API 248、Notes 33、e2e 48（新增 2 条回收站用例）、`pnpm verify:test` 448。
- **Notes Mermaid 图表/思维导图（2026-11-27，N-11 提前项）**：笔记支持 `mermaid` fenced block，渲染 Mermaid 11 的 mindmap/flowchart/sequence/class/state/ER/gantt/pie；编辑器提供“插入图表…”模板选择器；Mermaid 按需动态加载、`securityLevel: strict`，解析失败保留源码并显示错误；预览/分屏/阅读视图共用同一渲染。测试：Notes 33、e2e 48（新增 Mermaid + 回收站用例）、`pnpm verify:test` 448、`pnpm build` 成功。
- **UI 复用治理 + Memo/Notes Clean Code 试点已交付（2026-11-27）**：`packages/ui` 新增 `Workspace` / `SidePanel` / `Field` / `TagInput` / `FilterRow` / `Tabs` / `Alert` / `Loading`，`Modal`/`Chip` 的可访问标签改为必填；Calendar（Memo）与 Notes 迁移到共享工作区、右侧面板、Tabs、字段与标签输入；组件库优先、三件套、垂直切片和 Clean Code 台账规则写入 `AGENTS.md`、`chpli-harness.md`、`DELIVERY_CHECKLIST.md`，台账见 `how-to-write-clean-code.md`。Host/Travel/Bookmarks/Growth/LifeFolder 尚未迁移，按垂直切片继续。测试：`pnpm verify` 437（独立 `chpli2_test` 库）、UI 27、Calendar 27、Notes 31、Memo+Notes e2e 39、Travel+user-journey 10。
- **Memo/Notes UI 增强（2026-11-27）**：Memo 侧栏/详情面板与 Notes 侧栏/右侧抽屉支持手动拖拽调宽并持久化（`ResizeHandle` + `useStoredWidth`）；新增 `Tooltip`/`OverflowTooltip`，Notes 卡片、Memo 即将到期/标签、Host 首页笔记标题溢出时可查看完整文本；Memo 日视图右侧新增当天笔记模块（`GET /api/notes?createdFrom&createdTo`），点击经 sessionStorage 信箱 + `chpli2-navigate` 打开 Notes 编辑视图；Notes 抽屉迁移到 contained `SidePanel`，版本/图片/反链在抽屉内完整展示；阅读视图抽为 `NoteReading`（portal/焦点陷阱/滚动锁/移动端间距）；Memo 移动端工具栏改为 nav+tabs 一行、标题整行。测试：`pnpm verify:test` 469、UI 32、Calendar 28、Notes 43、Memo+Notes e2e 60、Travel+user-journey 10。
- **笔记模块信息架构重组已交付（2026-11-26）**：侧栏移除笔记列表（NoteList 组件退役），标签/分类/发布状态/优先级筛选 + 搜索框全部与右侧 NotesHome 联动（同一过滤数据链路）；NotesHome 增加无匹配提示（区分"没有笔记"与"筛选无结果"）；编辑器新增「关闭」按钮（flush 草稿后返回浏览视图，替代原"侧栏再点取消选中"路径）；选中笔记查找回退未过滤全集（筛选打开时编辑器不卸载）。**连带修复三个真实缺陷**：①工具栏 rAF 选区恢复无时效校验，高负载下过期恢复破坏用户输入（rAF 回调先校验值再执行）；②防抖自动保存与发布按钮 PATCH 并发同版本 409 → 写操作 promise 队列串行化（队列内禁再入队，否则自死锁）；③e2e 时序 flake 三连（焦点/rAF/fill 事件丢失）沉淀为 harness 陷阱 #13–#15。测试：notes 31、e2e 66 项全绿。
- **N3 续：首页展示与 NotesHome 已交付（2026-11-26，需求直接迭代）**：`GET /api/notes/home` 卡片端点（published + showOnHome，置顶优先，摘要自动从正文剥离 Markdown 派生，shared `noteExcerpt`）；Host 首页 hero 与价值观区之间新增横向滚动笔记卡片区，点击卡片经 sessionStorage 信箱 + `chpli2-navigate` 深链接直达 notes 阅读视图（信箱载荷扩展 `mode:'reading'`）；笔记模块新增 NotesHome 浏览视图（未选中笔记时）：置顶栏（无置顶不渲染）+ 全部笔记卡片网格 + 加载更多（客户端分页 20/页）；侧栏点选当前笔记再点一次取消选中返回 NotesHome（取消前自动 flush 草稿）。测试：后端 +1（共 13）、shared +4、notes e2e +3（共 12）；verify 428 项全绿、e2e 全套通过。
- **Notes N3（博客园风格编辑器）已交付（2026-11-25/26，需求直接迭代，无任务书）**：编辑器重构——提示行（编辑器下拉 + 自动备份状态标签）、编辑/预览 Tab（蓝色下划线、默认单栏）、14+ 紧凑图标工具栏（加粗/链接/代码/表格/列表/引用/任务/TeX/目录/保存/阅读/全屏/传图/分屏）、细边框编辑画布与右下角轻量开关（数学公式/自动换行/自动补全）；**可选左右分屏**（可拖分割条 + 同步滚动）；图片拖拽/粘贴上传自动插入 `note-image://` 语法（渲染期经鉴权 API 解析，刷新不失效）；**防抖自动备份 + localStorage 兜底**（未保存恢复）；**发布表单真实持久化**（分类/摘要/标签胶囊/高级面板：评论开关、置顶、密码、首页展示、优先级 + 保存草稿/定时发布/发布随笔）；**发布生命周期** draft/published/scheduled（进程内 30s 清扫到点自动翻转，幂等可补扫）；**访问密码 scrypt+盐哈希**（API 只回传 `hasAccessPassword`）；**阅读视图**（沉浸全屏渲染 + 分类/状态/发布时间元信息）；列表置顶排序与状态角标；TeX 数学公式（KaTeX）。保留 N2 全部能力（双链/版本/反链/附件，移至抽屉）。测试：后端 240、notes 26、e2e 60 项全绿；新增 `e2e/user-journey.spec.ts`（用户视角六模块 UI 创建数据并验证）与 `scripts/create-test-data.mjs` 修订（custom 重复回归样例、trips 计数修正）。
- **时区修正（2026-11-26）**：日历到期标签（Sidebar dueLabel）与成长回顾默认日期（reviews todayKey）由 UTC 日改本地日——东八区每天 00:00–08:00 窗口内「今天到期」曾错显「还有 1 天」、零点刚过创建的回顾被记成昨天。回归中发现并修复（e2e/集成测试在午夜窗口暴露）。
- **Bug 修复轮已交付（2026-11-24）**：首页 Netflix 风 hero + 核心价值观与模块卡片；Host 高度收敛 100vh 各模块内部滚动；月视图整格单击建备忘 + 灰色提示；编辑备忘未保存切换弹「保存并打开/不保存/取消」+ toast；重复规则 `custom`（勾选星期）与预选项清理；标签侧边栏重命名/删除与 header 总数。测试：e2e `memo-bugfix.spec.ts` 5 项。
- **Life Folder L1 已交付（2026-11-14，M2' 第五个/最后一个模块）**：新 remote `apps/lifefolder`（端口 3006）；文件分类体系（七类内置种子 + 自定义分类，树深 ≤2，非空分类删除拦截）、文件记录（PDF+四图 magic bytes 白名单、≤10MB、`life-files/{userId}/{id}.{ext}` 进 MinIO、DB 只存元数据）、**敏感文件默认私有**（sensitive 默认 true 徽标警示 + 跨用户 404）、模板（12 项内置）与推荐（未补齐推荐模板推导 + 按模板预填上传）；移动/删除两步确认（未经确认不动数据）。**对话协助后置 L2**：OpenAI 兼容网关抽象（`LIFE_ASSIST_*` 全环境变量、未配置 503 降级不伪造），设计见 L1 决策，L1 无假入口。测试：后端 221、lifefolder 4、e2e 42 项全绿。
- **Growth G2 已交付（2026-11-14）**：技能节点（熟练度 0–5、可选从属目标 SetNull、每用户唯一名）、学习资源=技能↔书签关联、实践证据=技能↔笔记关联、定期回顾（回顾日期/内容/可选从属目标、既有 Memo 关联、「安排下次回顾」经 MemoService 生成纯日期 Memo 且幂等——悬挂自愈）；**G1 goal_links 统一迁移为 growth_links(ownerType×module×refId)**（迁移内 INSERT…SELECT 无损复制），校验/解析注册表扩至 MemoService。growth remote 增加技能/回顾两页 + calendar 消费 memos 深链接。
- **Growth G1 已交付（2026-11-13，M2' 第四个模块）**：新 remote `apps/growth`（端口 3005）；职业目标+里程碑+**派生进度**（done/total，单一事实源）四态手动流转（无自动变更）；**跨模块关联机制**：`goal_links(goalId,module,refId)` 唯一约束幂等，归属校验与标题解析只经属主模块 Service（Notes/Bookmarks，不直读数据表），悬挂链接读取时省略；「打开」经 sessionStorage 信箱 + `chpli2-navigate` host 事件 + 目标 remote 挂载消费（规避懒加载时序）。
- **Bookmarks B1 已交付（2026-11-13，M2' 第三个模块）**：新 remote `apps/bookmarks`（端口 3004）；分类（复用 Memo 标签约束）、描述封面图（对象存储 `bookmark-covers/` + 行上元数据/存储键、替换删旧对象、书签删除清理对象）、卡片/列表视图与四种排序（localStorage 持久化）、点击统计（`POST /:id/click` 打开新标签同时计数）、**30 天不活跃灰色精简降级**（服务端 `inactive` 标志，COALESCE(lastClickedAt, createdAt) ≥ 30 天，前端灰色精简列表仅名称/分类/域名、点击复活闭环）。
- **Notes N2 已交付（2026-11-12）**：全文搜索（标题/正文 ILIKE 大小写不敏感 + 标签精确，与筛选组合）；双链 `[[uuid]]`（稳定 ID，渲染期解析标题，失效链接降级；反链按字面量实时计算、软删自动消失）；版本历史（每次保存同事务快照、每篇保留 50 版、恢复=新修订不改写历史）；附件（note_images 同构 memo_images，ObjectStorageService 提升 SharedModule 全局共用）。e2e 定位并修复真实并发缺陷：保存竞态 409 自动重取版本重试一次。
- **Notes N1 已交付（2026-11-12，M2' 首个模块）**：新 remote `apps/notes`（MF，端口 3003，Host 导航/认证/多语言复用）；笔记 CRUD + Markdown 安全渲染（react-markdown 默认转义原始 HTML）+ 标签/优先级（复用 Memo 模式：text[]、AND/OR 两级筛选、聚合端点）+ 防抖 1.5s 自动保存与 Cmd/Ctrl+S（乐观锁 409 冲突态）+ 三语文案。数据按用户隔离。
- **M5 Portal 集成已交付（2026-11-12）**：仓库内无 Portal 规格（已调研），按主流 postMessage 协议出 CHPLI 侧最小约定（`chpli:portal:ready/init/logout/login-request/navigate`，origin 白名单=同源+`PORTAL_ORIGINS`，**待与 Portal 方核对**）。统一登录：Portal 下发 JWT 经 fetchMe 校验后进入应用，Portal 模式不渲染本地登录卡（401/登出→「等待 Portal 登录」+ login-request）；返回首页/logout 经 postMessage 通知 Portal；独立运行（无父帧）行为与 M0–M4 完全一致（本地账号并存，不迁移令牌存储）。协议常量与类型守卫入 shared；同源模拟器（portal-simulator.html）支撑 e2e。
- **M4 即将到期与通知已交付（2026-11-12）**：即将到期卡片（今天+未来 3 天+逾期未完成，点击直达实例）、月视图格内「今」角标与周/日视图今日列红点、浏览器通知（60s 轮询复用 memo 窗口查询、无后端变更；按实例会话级去重；Notification 不可用/被拒静默降级为纯 UI，default 权限由卡片按钮触发授权）。
- **M3 图片与响应式已交付（2026-11-12）**：Memo 图片上传（MinIO 本地 docker-compose，文件体进对象存储、DB 只存元数据+存储键，magic bytes 嗅探，≤5MB，客户端 id 幂等，鉴权代理下载）；DetailPanel 响应式（≥901px 右栏 / ≤900px 抽屉 / ≤600px 底部弹层，遮罩+Esc 关闭）。MinIO 镜像实施修正：本机 docker 镜像源拒绝 `minio/minio`，改用 `bitnamilegacy/minio`（同一 MinIO 服务端）。
- **M2 标签与农历已交付（2026-11-12）**：Memo 标签（`tags text[]`，≤10 个/每个 ≤32 字符）、两级筛选（`GET /api/memos?tags=` AND / `?priorities=` OR，两维之间 AND）、标签聚合端点 `GET /api/memos/tags`（筛选栏候选不受筛选影响）、筛选条件 localStorage 持久化；农历节气月视图采用 `lunar-javascript`（MIT，1900–2100，仅 zh-CN 渲染，范围外静默缺省）。
- **M1 日历备忘录核心已交付（2026-11-12）**：Memo CRUD（纯日期、优先级、备注）、月/周/日三视图改造（周日起、周视图默认、视图偏好 localStorage 持久化）、9 种重复规则（前端 `expandMemoToRange` 展开）、双轨完成机制（非重复 `completed_at` / 重复 `memo_completions` 按实例）、DetailPanel。旧 Event UI（多日历/事件/提醒/节假日）随本切片退役，后端 events API 与 Travel 日历投影保留至后续切片退役。
- **产品方向调整（2026-11-11）**：Calendar 合并进「Portal 内的日历备忘录（Memo）」定位——以 Memo（纯日期、优先级、完成状态、标签、图片、重复规则）为核心对象，周日起周视图默认、中英（德保留）双语、农历节气、按实例完成、即将到期/通知/角标三重提醒。既有 Event 时刻/时区（F4）、多日历、节假日订阅能力将随 Memo 化逐步退役；F3（RRULE）作废，重复规则按 Memo 规格（9 种 + 前端展开）实现。
- **M0 用户与认证已交付（2026-11-11）**：本地账号 + JWT，全模块按用户隔离（跨用户访问 404），默认用户 `chpli` 承载旧数据；Host 登录/注册三语界面，remote 统一携带令牌、401 自动回登录。测试：后端 116 项、e2e 16 项。
- **M0 增强已交付（2026-11-11 同日追加）**：登录标识支持用户名/邮箱/手机（单字段自动识别），凭据支持密码或 6 位验证码（`login_codes` 表持久化，10 分钟有效、60s 重发冷却、5 次试错作废，投递通道可插拔，当前 `log` 通道输出 devCode 供联调/e2e）；注册可绑定邮箱/手机（唯一约束，冲突 409）。测试：后端 127 项、e2e 17 项。
- 已交付：Travel 计划/回忆与日历同步投影（e2e 已改为 API 级断言）。
- 工程协作文件已就位：`AGENTS.md`、`PROJECT_INSTRUCTIONS.md`、`.kimi-code/agents/chpli-harness.md`。

## 里程碑

### M0：用户与认证（已交付 2026-11-11）

| 内容 | 状态 |
|---|---|
| users 表、注册/登录/me、JWT 认证、全模块数据按用户隔离、Host 登录界面 | 已交付 |
| 邮箱/手机绑定、标识符自动识别登录、验证码登录（login_codes + 可插拔投递） | 已交付（同日增强） |

### M1：Memo 核心（Calendar → Memo 化）

| 切片 | 内容 | 状态 |
|---|---|---|
| M1 | Memo CRUD + 三视图改造（周日起、周默认、偏好持久化）+ 9 种重复（前端展开 expandMemoToRange）+ 完成机制（非重复直接勾选，重复用 MemoCompletion 按日期实例）+ DetailPanel | 已交付（2026-11-12） |
| M2 | 标签 + 两级筛选（标签 AND / 优先级 OR）+ 农历节气月视图 | 已交付（2026-11-12） |
| M3 | 图片上传（MinIO 对象存储）+ DetailPanel 响应式（抽屉/底部弹层） | 已交付（2026-11-12） |
| M4 | 即将到期卡片 + 格内紧急角标 + 浏览器通知（轮询） | 已交付（2026-11-12） |
| M5 | Portal 集成：统一登录、postMessage（返回首页/登录/登出）、按用户隔离验收 | 已交付（2026-11-12，协议待与 Portal 方核对） |

### M2'：Notes / Bookmarks / Growth & Career / Life Folder

| 模块 | 切片 | 内容 | 状态 |
|---|---|---|---|
| Notes | N1 | CRUD + Markdown 安全渲染 + 标签/优先级（复用 Memo 模式）+ 自动保存 + 两级筛选 | 已交付（2026-11-12） |
| Notes | N2 | 全文搜索 + 双链/反链（`[[id]]` 稳定 ID）+ 版本历史 + 附件（复用 M3 模式） | 已交付（2026-11-12） |
| Notes | N3 | 博客园风格编辑器（Tab/图标工具栏/分屏/自动备份/图片拖拽粘贴/TeX）+ 发布表单九字段与生命周期（定时调度/密码哈希）+ 阅读视图 + 列表角标置顶排序 | 已交付（2026-11-26，需求直接迭代；用户确认当前形态达标，后续持续优化） |
| Bookmarks | B1 | 分类/描述图片/卡片与列表/点击统计与排序/30 天不活跃灰色精简降级 | 已交付（2026-11-13） |
| Growth & Career | G1 | 职业目标 + 里程碑 + 派生进度 + 跨模块关联（notes/bookmarks，属主 Service 校验） | 已交付（2026-11-13） |
| Growth & Career | G2 | 技能节点 + 学习资源/实践证据（书签/笔记关联）+ 定期回顾（Memo 关联 + 安排下次回顾幂等） | 已交付（2026-11-14） |
| Life Folder | L1 | 分类体系 + 文件记录（MinIO）+ 模板 + 推荐；敏感默认私有 | 已交付（2026-11-14） |
| Life Folder | L2 | 对话协助（OpenAI 兼容网关，env 配置，未配置 503 降级） | 待启动（网关设计见 L1 决策） |

### Travel 模块（2026-12-19 起无迁移重建）
- **I0 已交付（2026-12-21）**：新 Trip/TripDay/TripPlace/Transport 数据模型、Trip/Place/Transport API、B 首页与路线编辑壳、按 Transport 计划时间与端点时区的日历投影、三语与用户隔离；后续继续 Activity/Meal/Note、住宿、展示页、照片、导入与地图迭代。
- **I1 已交付（2026-12-21）**：Activity/Meal/TripNote 分类入口、计划/回忆切换与实际回退、B 日程表/日期轨/属性栏、类型选择弹层与条目删除。
- **I2 已交付（2026-12-21）**：Stay 分类入口、B 只读展示页（概览 / 日程 / 住宿交通）、住宿卡片与当天住宿、首页→展示→编辑导航。
- **I3 已交付（2026-12-21）**：照片多选上传队列、自动编辑最新、封面/隐藏、删除确认、展示页照片相册与首页最近回忆轮播。
- **I4 已交付（2026-12-21）**：ImportBatch、PDF/文本/JSON 预览与导入、JSON 回读、行程表/回忆册导出与隐私选项。
- **I5 已交付（2026-12-21）**：示意地图、国家/城市/市内图层、TripPlace 节点与同级路线。
- **I6 已交付（2026-12-21）**：Expense/预算、笔记费用 Tab、首页照片统计、Travel Remote 样式入口修复与 390px 评估。
- **I7 P1 离线地图切片（2026-12-21）**：z0–4 低清离线瓦片接入地图 Tab。
- **R1 首页 JSON 备份导入（2026-12-21）**：首页可将 JSON 备份回读为新行程。
- **R2 图片 OCR 导入（2026-12-21）**：图片经本地 OCR 进入导入预览并生成行程笔记。
- **R3 首页封面与新行程导入（2026-12-21）**：首页封面与 PDF/Markdown/文本/图片新行程导入已交付。
- **R4 行程模板（2026-12-21）**：3 个内置模板与真实活动/笔记骨架已交付。
- **R5 在线底图（2026-12-21）**：在线底图切换与离线降级已交付。
- **R7a 导入批次撤销（2026-12-21）**：批次追踪、撤销 API 与 UI 已交付。
- **R7b-1 扫描 PDF OCR（2026-12-21）**：扫描 PDF OCR 导入已交付。
- **R7b-2 PDF/长图导出（2026-12-22）**：SVG + `rsvg-convert` 的 PDF/PNG 导出已交付。
- **R7b-3 CSV/Excel 费用导入（2026-12-22）**：CSV/Excel 费用表导入已交付。
- **R9 多币种费用（2026-12-22）**：在线/手动汇率与费用换算快照已交付；剩余任务见 Travel-Remaining-Taskbook.md。
- **R6 高清离线瓦片包（2026-12-21）**：用户决定不做；剩余任务见 Travel-Remaining-Taskbook.md。
- 旧 Plan/Memory 双形态与全局 Country/City/Location 参考数据已删除；旧 Travel 未实际使用，不迁移旧数据、不保留旧 API/数据兼容。

## 已决策事项

- 2026-12-29 **文档基线修复与迭代解冻**：恢复被 Travel 任务书覆盖的根 `README.md`；修正 Travel 任务书“多币种不换算”的过期基线、ROADMAP 当前状态日期、`.env.example` 中未实现的 `LIFE_ASSIST_*` 说明；按用户明确指令解冻 Host（R10 移动端壳层）与 LifeFolder（L2 对话协助），Bookmarks/Growth 仍冻结；后续按“文档基线 → e2e 选择器迁移（截止 2027-01-31）→ Notes N-05”顺序推进。
- 2026-12-21 **Travel R6 决策**：高清离线瓦片包不做，保留低清离线与在线底图。
- 2026-12-22 **Travel R9 多币种费用**：在线/手动汇率与费用换算快照已交付；验证 526 tests、目标 e2e 27。
- 2026-12-22 **Travel R7b-3 CSV/Excel 费用导入**：CSV/Excel 费用导入已交付；验证 523 tests、目标 e2e 26。
- 2026-12-22 **Travel R7b-2 PDF/长图导出**：PDF/长图导出已交付；验证 521 tests、目标 e2e 25。
- 2026-12-21 **Travel R7b-1 扫描 PDF OCR**：扫描 PDF OCR 导入已交付；验证 521 tests、目标 e2e 24。
- 2026-12-21 **Travel R7a 导入撤销**：导入批次撤销已交付；验证 520 tests、目标 e2e 23。
- 2026-12-21 **Travel R5 在线底图**：在线底图切换与失败降级已交付；验证 518 tests、目标 e2e 22。
- 2026-12-21 **Travel R4 行程模板**：3 个内置模板与骨架创建已交付；验证 517 tests、目标 e2e 21。
- 2026-12-21 **Travel R3 首页封面与新行程导入**：封面与首页新行程预览导入已交付；验证 517 tests、目标 e2e 20。
- 2026-12-21 **Travel R2 图片 OCR 导入**：图片 OCR 导入已交付；验证 517 tests、目标 e2e 19。
- 2026-12-21 **Travel R1 首页 JSON 备份导入**：首页备份回读已交付；验证 515 tests、目标 e2e 18。
- 2026-12-21 **Travel I7 P1 离线地图**：Natural Earth 离线矢量底图已接入地图 Tab；验证 514 tests、目标 e2e 17。
- 2026-12-21 **Travel I6 费用与收口**：Expense、笔记费用 Tab、首页/展示页收口与 390px 评估已交付；验证 514 tests、目标 e2e 17。
- 2026-12-21 **Travel I5 地图**：示意地图与三层路线图已交付；验证 510 tests、目标 e2e 15。
- 2026-12-21 **Travel I4 导入导出**：ImportBatch、PDF/Markdown/文本/JSON 导入、JSON 回读与三种导出格式已交付；验证 509 tests、目标 e2e 14。
- 2026-12-21 **Travel I3 照片**：Photo、对象存储、上传队列、相册与首页最近回忆已交付；验证 505 tests、目标 e2e 13。
- 2026-12-21 **Travel I2 住宿与展示**：Stay、只读展示页与首页→展示→编辑导航已交付；验证 498 tests、目标 e2e 12。
- 2026-12-21 **Travel I1 时间轴**：三张新表、日程/路线切换、计划/回忆切换与属性栏编辑/删除已交付；验证 491 tests、目标 e2e 11。
- 2026-12-19 **Travel 无迁移重建**：旧 Travel 未实际使用；用户确认不迁移旧数据、旧测试数据可删除，按新的 TripPlace/分类对象模型和新测试数据直接重建；计划 v2 见 `.kimi-code/agents/docs/Travel-Iteration-Plan.md`。**2026-12-21 I0 已交付**：新表/新 API/Option B 首页与路线壳/日历投影；旧 geo seed 删除，三趟样本由 `scripts/create-test-data.mjs` 生成。
- 2026-12-19 **Travel 解冻与 UI 设计确认**：用户确认保留/采用 Option B UI（见 `.kimi-code/agents/docs/travel-mockups/`），明确解冻 Travel，进入迭代开发计划讨论；计划见 `.kimi-code/agents/docs/Travel-Iteration-Plan.md`，已确认，I0 于 2026-12-21 交付。
- 2026-12-18 **UI 视觉升级方向（用户选择 + 全 app 解冻）**：用户确认方向四「玻璃拟态」的品牌蓝轻量版——保留 CHPLI 蓝色 Logo 与 C/H/P/L/I 价值观、浅蓝渐变背景、玻璃质感卡片、柔和阴影、山景 hero、图标导航/模块卡、笔记缩略图；**保留现有信息架构与操作习惯**，不改导航模块、不新增悬浮入口。用户明确「UI 设计可以解冻所有 app」，本轮 UI 设计覆盖 Host 及 6 个 remote；产品仍保留逐 app 迁移、逐 app 跑测试的纪律。实现落点：`packages/ui` token + `Icon`、Host 壳层/首页、HomeNotes 缩略图、`NoteHomeCardDto.coverImageId`（共享契约 + API + 快照）。
- 2026-11-27 **Memo/Notes 功能排期确认**：N-11 Mermaid、N-01 Notes 回收站、M-03 通知深链接、M-01 Memo 搜索、N-02 标签/分类管理、N-03 搜索高亮/摘要、M-04 跳转到指定日期、N-04 版本 Diff 均已交付；下一刀为 N-05 出链/反链上下文。M-02 单次实例编辑暂不做（需“实例例外”模型）；N-09 评论/公开分享继续 Hold；N-08 通用附件、N-10 富文本大改、M-08 通知时间配置暂缓。详见 `.kimi-code/agents/docs/CHPLI-Memo-Notes-Feature-Backlog.md`。
- 2026-11-27 **迭代冻结**：只允许修改 Memo（Calendar）/Notes 及其依赖；Host/Travel/Bookmarks/Growth/LifeFolder 冻结，按用户明确指令单个解冻。解冻前不得以“统一 UI”为由批量修改。
- 2026-11-27 **Memo/Notes UI 增强**：可拖拽侧栏/面板宽度持久化；溢出标题/tag 使用 portal tooltip；Memo 日视图嵌入当天 Notes 列表并深链接到编辑视图；Notes 抽屉统一使用 `SidePanel` contained 模式。日期窗口查询使用 ISO `createdFrom/createdTo`（左闭右开），跨模块打开仍走 sessionStorage 信箱 + `chpli2-navigate`，不直接 import 另一 Remote。
- 2026-11-27 **UI 组件库优先与 Clean Code 治理**：app 组件优先使用 `@chpli2/ui`；库不足时先补 `tsx + module.css + test` 再迁移；业务复合卡片（MemoChip/GoalCard/TripCard）留在 app；布局按 `Workspace`（Remote 工作区）/`SidePanel`（右侧面板）分层，Host 全局壳另做。每次 Clean Code 优化登记到 `how-to-write-clean-code.md`，无台账不合并；迁移按垂直切片，保留 e2e 兼容选择器直到测试迁移完成。
- 2026-11-26 **首页展示/置顶栏/评论探索结论（用户确认）**：①首页展示=Host 首页卡片区 + 深链接直达阅读视图（已实施）；②置顶=NotesHome 置顶栏 + 加载更多，卡片点击进**编辑视图**（用户拍板，与首页卡片的阅读视图入口区分）；③评论系统**暂不实施**，需单独架构讨论——其跨用户可读性构成 M0 数据隔离规则的首次例外（已发布笔记对登录用户开放 id 直达读路径、密码门生效、无发现信息流，均为待定决策）。
- 2026-11-26 **N3 编辑器核心决策（用户确认，需求直接迭代）**：技术栈沿用项目现状（CSS Modules + react-markdown + 等宽 textarea），**不引入 Tailwind/@uiw/react-md-editor**（与全仓样式体系、Module Federation 构建、AGENTS.md「复用现有模式」冲突）；**富文本备选模式留待后续迭代**（编辑器下拉链暂只含 Markdown）；发布表单九字段真实入库（迁移 `note_publish_fields`，空串归一 null、DTO 超长 400/服务层语义 422）；发布生命周期由发布按钮显式触发（draft/published/scheduled），**内容自动保存只发内容字段、不触碰发布元数据**（否则空密码会被自动清除、publishedAt 会被刷新）；定时发布=进程内 30s 清扫（`publishDue` 条件 UPDATE 幂等、重启补扫，不上外部 cron）；访问密码 scrypt+每笔记盐哈希、列 VARCHAR(160)、API 只回传 `hasAccessPassword`（undefined=不变/null=清除/''=保持/字符串=替换）；正文图片以 `note-image://<id>` 入 Markdown、预览自定义 img 组件经鉴权 API 解析为 blob URL；自动备份=1.5s 防抖服务端保存 + 800ms localStorage 快照（保存成功即清除；切换笔记时残留快照优先恢复并标记未保存）；**模块类构造器注入同样必须显式 `@Inject`**（tsx/esbuild 不发射 decorator metadata，NotesModule 定时器曾因此拿到 undefined 崩溃）；OpenAPI 快照随契约变更重生成（`test/contracts/openapi.snapshot.json`）。
- 2026-11-26 **时区口径修正**：日历到期标签（`Sidebar.dueLabel`）与成长回顾默认日期（`reviews.service todayKey`）统一用**服务器/浏览器本地日历日**——day key 全链路无时区语义，UTC 截取会在本地时区 ahead-of-UTC 的 00:00–08:00 窗口错位一天；纯日期算术（due.ts shiftKey 等）不受影响的保持 UTC 实现。
- 2026-11-25 **测试策略补充**：新增 `e2e/user-journey.spec.ts` 用户视角验证（注册→六模块 UI 创建数据→页面显示断言），与 API 级 `create-test-data.mjs` 互补；到期/重复类断言必须相对化（实例数随星期与时区窗口变化，禁止硬编码总数）。
- 2026-11-25 **重复规则精简为六选（用户规格）**：UI 预选项 = 不重复/每天/每周/每月/每季度/每年/自定义（`MEMO_REPEAT_UI_OPTIONS`）；**每季度语义重定义为「每季度的第 N 天」**（如 11-25=Q4 第 56 天 → 每季度第 56 天：02-25、05-26、08-25、11-25），季度不足 N 天收拢到季末；每月=每月同日（短月收拢）、每年=同年月日（2/29→2/28）、每周=同星期几、自定义=勾选星期（开始日期始终首次出现）。`monthlyByWeekday`/`semiannual` 转为存量兼容值（数据照常展开、编辑时可见，不再出现在新建选项）。
- 2026-11-25 **重复备忘按实例删除**：`memos.excludedDates date[]` 记录被单独删除的实例日期，`expandMemoToRange` 双端统一跳过（完成切换对已排除日期按 E50 拒绝）；`DELETE /api/memos/:id/instances/:date` 幂等（已排除日期返回 200 不变），非重复备忘 422；编辑面板删除重复备忘时提供「仅删除当天 / 删除全部重复 / 取消」三选，非重复备忘保持两步确认。同日：**custom 重复的开始日期始终为首次出现**（即使其星期未被勾选），修复「创建的重复备忘在视图中看不到」；表单星期选择下加提示文案。同日：日历模块字号下限 14px（`.cal-app` 覆盖 `--chpli-font-sm`，共享包不改），周视图「今天」日期由 28px 正圆改自适应胶囊（修竖排换行）。
- 2026-11-24 **Bug 修复轮（首页 + 日历）**：首页改 Netflix 风 hero + 核心价值观（C/H/P/L/I）与六模块卡片；Host `.shell` 高度收敛为 100vh（各模块内部滚动，日历三视图匹配窗口无整页滚动条）；月视图整格单击可建备忘并加灰色提示；编辑备忘未保存切换时弹「保存并打开 / 不保存 / 取消」并 toast 已保存；**重复规则新增 `custom`（`repeatDays` 0=周日…6=周六 + 沿用 repeatEnd 截止），预选项清理为 不重复/每天/每月(两种)/每季/每半年/每年/自定义**——`weekly`/`weekdays` 迁移为 custom（迁移 SQL 保序等价），`biweekly` 保留为存量兼容值不再出现在 UI；标签支持侧边栏重命名（跨备忘合并去重）与删除（`PATCH/DELETE /api/memos/tags`），标签与即将到期 header 显示总数。
- 2026-11-12 **M1 核心决策**：Memo 纯日期（无时区/时刻，日期键 UTC 算术）；重复由前端 `expandMemoToRange` 展开；完成双轨（非重复 `completed_at` / 重复 `memo_completions`，后者 `@@unique(memo_id, date)` 幂等）；旧 Event UI 随 M1 退役（后端 events API 与 Travel 投影保留）；视图偏好存 localStorage、周起始固定周日；9 种重复短月/缺序数日一律收拢。
- 2026-11-14 **Life Folder L1 核心决策**：分类内置种子（七类，迁移幂等）+ 自定义（树深 ≤2、同级唯一服务层校验、非空删除拦截）；文件白名单=PDF+四图 magic bytes、≤10MB、`life-files/{userId}/{id}.{ext}`；**敏感默认 true**；移动/删除前端两步确认；对话协助 L2=OpenAI 兼容网关（`LIFE_ASSIST_*` env、未配置 503 不伪造）；模板推荐=未补齐 recommended 模板前端推导。
- 2026-11-14 **Growth G2 核心决策**：技能 goalId 可空 SetNull（删目标技能保留并置空）；熟练度 0–5 越界 422；**统一关联表 growth_links(ownerType: goal|skill|review × module: notes|bookmarks|memos, refId)** 取代 goal_links（迁移无损复制），多态无 FK、属主删除同事务自清；GoalsService 改造而契约不变；回顾 reviewedAt 纯日期默认今天、nextMemoId 唯一；**安排下次回顾=先落 nextMemoId 再经 MemoService.create（幂等），重复调用直接返回、悬挂（Memo 被删）换新 id 自愈**；memos 深链接由 calendar 挂载消费（宽窗口查询锚定日视图）。
- 2026-11-13 **Growth G1 核心决策**：G1=目标+里程碑+派生进度+关联（notes/bookmarks）；进度=派生值不设手动（单一事实源）；状态四态手动切换、里程碑全完成不自动流转；目标日期纯日期；跨模块关联=goal_links 唯一约束幂等 + 属主 Service 校验/解析（不直读表）+ 悬挂链接读取省略 + sessionStorage 信箱/`chpli2-navigate` 事件/目标 remote 挂载消费；里程碑 completedAt 随 done/open 维护；连续变更 last-write-wins 防陈旧响应覆盖。
- 2026-11-13 **Bookmarks B1 核心决策**：分类=categories text[]（Memo 标签约束复用，B1 不做筛选）；封面图=1:1 行内元数据+存储键（`bookmark-covers/{userId}/{bookmarkId}.{ext}`，替换删旧、删除清理对象）；URL 仅 http/https、domain 保存时落列；点击=每次 API 调用计一次（事件语义，不去重）；inactive 服务端计算（COALESCE ≥ 30 天含整 30 天）；排序四态白名单服务端执行；视图+排序 localStorage 持久化。
- 2026-11-12 **Notes N2 核心决策**：双链= `[[uuid]]` 稳定 ID、渲染期解析标题、失效链接降级；反链=字面量实时计算不存储；搜索=Postgres ILIKE（标题/正文）+标签精确 has，组合既有筛选；版本=保存同事务快照、保留 50 版、恢复即新修订不改写历史；附件=note_images 同构 memo_images、ObjectStorageService 提升为 SharedModule 全局（Memo/Notes 共用，module 边界不破）；保存竞态 409 自动重取重试一次再提示冲突。
- 2026-11-12 **Notes N1 核心决策**：新 remote apps/notes（端口 3003，Host 导航/认证复用）；Markdown 渲染用 react-markdown 默认配置（原始 HTML 转义，不引 rehype-raw，根上规避 XSS）；自动保存=1.5s 防抖+Cmd/Ctrl+S+乐观锁冲突态；标签/优先级/幂等/隔离/筛选/聚合全部复用 Memo 成熟模式不重新设计；双链与版本历史不加列不建表（各自切片迁移引入）；无日历/时区语义。
- 2026-11-12 **M5 核心决策（协议待与 Portal 方核对）**：本地账号与 Portal 并存（落实 M0 H1）；令牌存储不迁移（M0 D4 评估结论）；父帧检测=parent!==window+500ms 握手超时回退独立模式；origin 白名单=同源+PORTAL_ORIGINS（rsbuild source.define 注入）；Portal 模式 401/登出→等待态+login-request，不渲染本地登录卡；登出双向消息两种入站均处理；navigate 仅 target:'home'；协议常量与类型守卫入 shared。
- 2026-11-12 **M4 核心决策**：到期=实例日期≤今天且未完成，窗口=未来 3 天（+7 天逾期回看）；重复备忘按实例提醒（用户确认）、已通知判据 `memoId:date`、sessionStorage 会话去重；Notification 能力检测静默降级（用户确认），default 权限由用户手势授权；无后端变更（复用 memo 窗口查询）；轮询 60s；角标仅「今天到期」。
- 2026-11-12 **M3 核心决策**：MinIO 本地 docker-compose（镜像实施修正为 bitnamilegacy/minio）；存储键 `memo-images/{userId}/{memoId}/{id}.{ext}`；下载走鉴权代理不做预签名；上传幂等（客户端 id）；删除先元数据后对象、对象失败不回滚；响应式断点 900/600px CSS media query；mime 白名单 4 类 + magic bytes 嗅探 + 单张 ≤5MB。
- 2026-11-12 **M2 核心决策**：农历库选 `lunar-javascript`（MIT，1900–2100；排除 GPL 的 lunisolar），仅 zh-CN 渲染农历层、en/de 不渲染，范围外静默缺省；标签存 `text[]`（无独立标签表）；筛选语义=标签 AND/优先级 OR/两维 AND；标签候选走聚合端点不受筛选影响；筛选条件存 localStorage。
- 2026-11-12 **校验分层**：DTO 形态错误（class-validator）一律 400 `VALIDATION_ERROR`，服务层领域校验 422（与既有 travel/auth 行为一致）。
- 2026-11-11 **Memo 合并六项默认**：时刻/时区语义退役（Memo 纯日期）；节假日订阅随多日历退役；德语保留（中英德三语为规格超集）；用户隔离先做 user_id + mock 用户、Portal 登录留待 M5；图片用 MinIO 对象存储；旧 events 演示数据直接废弃不迁移。
- 2026-11-11 **认证方案**：本地账号（用户名 + 密码，bcrypt 哈希）+ JWT Bearer；全局 AuthGuard，`/api/auth/*` 与文档端点公开；每用户至少保留一个自建日历等既有规则升级为按用户生效。
- 2026-11-11 Calendar 交互对标 Apple Calendar 网页版（Memo 化前的历史决策，视图框架复用）。
- 2026-11-11 多日历 / 节假日订阅 / 到期提醒（F1+F2 决策）：随 Memo 化退役，实现保留在代码库中直至退役迁移。
- 2026-11-11 F4 时间语义与 API 兼容决策：随 Memo 化退役，实现与测试保留在代码库中直至退役迁移。
- 2026-11-11 节假日内置数据（CN 2025 含调休；DE 16 州、CH 26 州 2024–2028）：随节假日订阅一并退役。

## 待决策事项

- Life Folder L2 对话协助设计已出（[LifeFolder-L2-Design.md](.kimi-code/agents/docs/LifeFolder-L2-Design.md)）：待确认单轮/上下文、是否把分类/模板名发给模型、限流与上游协议后实现。
- Portal 平台接口规范——CHPLI 侧最小约定已出（见 `packages/shared/src/portal.ts` 与 `apps/host/src/portal/bridge.ts`，含消息格式与 origin 白名单），**待与 Portal 方核对**生产来源清单、login-request 后的登录呈现流程与 navigate 路由语义。
