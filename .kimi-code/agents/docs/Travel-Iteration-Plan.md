# Travel 迭代开发计划 v2（无迁移重建）

> 2026-12-19 规划 · 2026-12-21/22 I0–I6 交付、I7 P1 离线地图切片、R1–R5、R7a、R7b-1/R7b-2/R7b-3、R9 · 状态：**I0–I6、离线地图、R1–R5、R7a、R7b-1/R7b-2/R7b-3、R9 已实施；R6 高清离线瓦片包决定不做；其余任务见 [Travel-Remaining-Taskbook.md](Travel-Remaining-Taskbook.md)**。
>
> 用户决定：旧 Travel 未实际使用，**不做旧数据迁移**；旧测试数据可以删除；按新功能直接建新表、新测试数据。
> UI 设计已确认：**Option B · 行程工作台**。设计依据：`.kimi-code/agents/docs/travel-mockups/README.md`、`gallery-b.html`。
> Travel 已于 2026-12-19 按用户指令解冻；Host、Bookmarks、Growth、LifeFolder 仍冻结。

## 0. 已交付迭代（2026-12-21）

### I0 新行程与路线底座

- **旧数据清理**：migration `20261219000000_travel_rebuild` 删除旧 `Trip`/`Transport`/`Country`/`City`/`Location`，并清理 Travel 来源的 `CalendarEvent` 与 `Transport*` outbox 行为；其他模块数据不动。
- **新底座**：`Trip`（手动状态、必填起止日期、同行人/预算）、`TripDay`、`TripPlace`（国家/城市/地点树，坐标/时区）、`Transport`（同级端点、端点时区、计划/实际时间、日历同步开关）与手写 DTO/OpenAPI。
- **API**：Trip 列表/创建/详情/更新/删除；TripPlace 创建/更新/删除；Transport 创建/更新/删除；同级、同城、时间顺序、时区与用户隔离校验；计划时间经 outbox 投影到 Calendar，删行程/删交通段同步移除投影。
- **Travel UI**：Option B 风格首页（服务器列表、状态筛选、搜索、统计、下一程、概览、创建弹窗）与路线编辑壳（地点树、路线表、Trip/Place/Transport 弹窗、删除确认、三语）。I0 只展示已实现的边界；时间轴由 I1 加入，展示页由 I2 加入。
- **验证与数据**：`scripts/create-test-data.mjs` 的 Travel 部分改为三趟新模型样本；API 集成/契约、Travel 组件和 Travel e2e 全部按新接口重写；旧 geo seed 已移除。验证记录见 ROADMAP 与提交说明。

### I1 时间轴与日常条目（2026-12-21）

- **数据**：新增 `Activity`、`Meal`、`TripNote`（与 Notes 模块的 `Note` 区分）三张分类表；活动/餐饮保存计划日期、时段与可选实际记录，笔记为可选日期的本地 Markdown；实际日期只能在 Trip 日期范围内。
- **API**：Activity / Meal / TripNote 的创建、更新、删除；`TripDto` 增加 `activities/meals/notes`；日期越界、行程缩范围、地点归属、评分与枚举校验；用户隔离与 `*_NOT_FOUND` 错误码。
- **UI**：B 风格编辑页新增“日程 / 路线”切换；日程页含左侧日期轨、当天计划/实际表、右侧只读属性栏、类型选择弹层和 Activity/Meal/TripNote 编辑器；`TripHeader` 增加计划/回忆切换；实际为空时显示“沿用计划”；属性栏支持编辑和带确认的删除。路线标签页保留地点树与交通表。
- **验证**：`pnpm verify:test` 491；`trip-calendar` 4 + `trip-itinerary` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库迁移和新版样本数据已更新。

### I2 住宿与展示（2026-12-21）

- **数据**：新增 `Stay`（入住/退房纯日期、房型、预订/价格/取消政策、实际入住退房、评分、备注）；`TripDto` 增加 `stays`；住宿日期必须落在 Trip 范围且退房晚于入住；行程缩范围会阻止排除已有住宿日期。
- **API**：Stay 创建/更新/删除；地点归属、日期顺序、实际日期、用户隔离与 `STAY_NOT_FOUND`；交通日历投影保持原样，住宿不产生新日历规则。
- **UI**：新增 B 风格只读展示页（概览 / 日程 / 住宿交通），首页打开展示页、展示页“编辑”进入编辑页；概览统计和按天摘要、住宿卡片、时间轴住宿条目与“当天住宿”，并支持计划/回忆切换；编辑页类型选择新增住宿，属性栏与其他条目一样支持编辑和带确认的删除。
- **验证**：`pnpm verify:test` 498；`trip-calendar` 4 + `trip-display` 1 + `trip-itinerary` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库迁移及含住宿的样本数据已更新。

### I3 照片（2026-12-21）

- **数据**：新增 `Photo`（对象存储 key、文件元数据、说明、拍摄时间、日期、地点、封面、隐藏、上传批次）；图片体存入现有对象存储；数据库只存元数据；`TripDto` 增加 `photos`，`TripSummaryDto` 增加 `photoCount`。
- **API**：照片 multipart 上传（客户端 id、批次、MIME/大小嗅探、用户隔离）、更新元数据、删除（元数据先删、对象 best-effort 清理）、鉴权文件读取、最近可见照片列表；封面设置会清掉同 Trip 其他封面；删除 Trip 时清理对象；Trip 日期缩小会阻止排除已有照片日期。
- **UI**：编辑器类型选择新增“照片”并打开照片管理器；多选文件进入上传队列，逐张上传并自动选中最新一张，支持取消当前选择、移除队列项、元数据编辑、封面/隐藏与带确认的删除；展示页新增“照片”相册轮播；首页增加最近回忆轮播与照片统计。
- **验证**：`pnpm verify:test` 505；`trip-calendar` 4 + `trip-display` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库迁移及含照片的样本数据已更新。

### I4 导入导出（2026-12-21）

- **数据**：新增 `ImportBatch`（明细/预览 JSON、源文件对象 key、内容哈希、状态、导入结果），按 `tripId + contentHash` 去重；删除 Trip 时同时清理导入对象。
- **导入**：支持 PDF / Markdown / 文本 / JSON。PDF 通过本机 `pdftotext` 提取文本，文本类按 Day/日期分段生成待确认的行程笔记；JSON 备份可还原地点、交通、活动、餐饮、笔记、住宿与照片（目标 Trip 日期需一致）。先保存 `PREVIEW`，确认后才写入，重复上传同一内容返回原批次。
- **导出**：JSON 备份（地点/交通/条目/照片，可含照片 base64）、行程表 Markdown、回忆册 Markdown；支持包含照片、隐藏确认号、隐藏价格；JSON 备份可回读导入。
- **UI**：展示页新增“导入导出”Tab，显示批次、解析计数、字段映射、预览条目与确认导入；导出区提供三种格式与隐私选项。
- **验证**：`pnpm verify:test` 509；`trip-calendar` 4 + `trip-display` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `trip-transfer` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库已导入三份参考 PDF 样本。

### I5 地图（2026-12-21）

- **数据**：沿用 `TripPlace.latitude/longitude` 与 `Transport` 同级端点；样本数据补齐国家/城市/地点坐标；不新增表或迁移。
- **UI**：展示页新增“地图”Tab；国家 / 城市 / 市内三层切换，市内层可按城市选择；节点来自 TripPlace，路线只取当前层级的同级 Transport；提供节点列表、路线列表、节点/路线计数、同级规则提示与“非真实地图”声明；无坐标时使用确定性环形兜底布局。
- **验证**：`pnpm verify:test` 510；`trip-calendar` 4 + `trip-display` 1 + `trip-map` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `trip-transfer` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；样本数据的 TripPlace 坐标已写入。

### I6 费用与收口（2026-12-21）

- **数据**：新增 `Expense`（标题、类别、金额最小单位整数、币种、日期、备注）；Trip 预算字段接入编辑表单；费用日期受 Trip 范围约束；导入/导出包含费用。
- **API**：Expense 创建/更新/删除；类别、金额、币种、日期校验；用户隔离与 `EXPENSE_NOT_FOUND`；Trip 日期缩小守卫覆盖费用。
- **UI**：编辑器类型选择新增“费用”管理器；展示页新增“笔记费用”Tab（笔记列表 + 币种分组、预算使用率、类别汇总、费用列表）；首页统计补齐照片卡；旅程表单新增预算/币种；修复 Travel Remote 直接入口未加载 `styles.css` 的问题。
- **移动端评估**：390px 下 Travel 模块内容与长 Tab 条不再横向溢出；Host 壳层仍为桌面优先（Host 冻结，未改），完整移动端收口留 P1；已加 390px e2e 回归。
- **验证**：`pnpm verify:test` 514；`trip-calendar` 4 + `trip-display` 1 + `trip-map` 1 + `trip-itinerary` 1 + `trip-photos` 1 + `trip-transfer` 1 + `trip-expenses` 1 + `trip-mobile` 1 + `user-journey` 6 通过（运行在已有本地 dev 服务上）；开发库已生成费用/预算样本。

### I7 P1 离线地图切片（2026-12-21）

- **离线底图**：打包 Natural Earth 110m 数据生成的等距圆柱低清瓦片（z0–4，256×128，171 张，约 1.1MB），不请求在线瓦片；地图只按当前行程视口裁剪显示瓦片，节点/路线仍叠加矢量层；无坐标时退回原确定性示意布局。
- **UI**：地图 Tab 保留三层切换、节点/路线、规则卡与计数；底图仅作背景，节点/路线仍来自 TripPlace/Transport；图例更新为“离线低清瓦片 · z0–4”，资产说明见 `apps/travel/src/assets/README.md`。
- **范围**：本次仅交付 z0–4 低清离线瓦片（限定缩放范围、当前视口裁剪）；真实在线底图、更高清瓦片包下载、协作、模板市场、更多导入源仍为 I7 其余 P1/P2；图片 OCR 与行程模板分别由 R2/R4 交付，更高清离线瓦片包由 R6 决定不做。
- **验证**：`pnpm verify:test` 514；Travel + user-journey 目标 e2e 17 通过；开发库样本与坐标保持可直接查看离线底图。

### R1 首页 JSON 备份导入（2026-12-21）

- **入口**：首页新增“导入备份”；仅接受 Travel 导出的 JSON 备份（`chpli2-travel-backup` v1）。
- **流程**：读取备份 trip 元数据 → 创建新 Trip → 复用现有 JSON 导入预览/确认 → 打开展示页；导入失败时清理刚创建的空行程。
- **边界**：不新增后端/API；PDF/Markdown 新行程导入与封面缩略图由 R3 补齐，图片 OCR 由 R2 补齐，导入撤销仍待后续；完整优先级见 [Travel-Remaining-Taskbook.md](Travel-Remaining-Taskbook.md)。
- **验证**：Travel 31、目标 e2e 18；`pnpm verify:test` 515。

### R2 图片 OCR 导入（2026-12-21）

- **导入源**：`ImportSourceType` 增加 `IMAGE`；支持 `.png/.jpg/.jpeg/.webp/.gif`，校验图片大小与魔数；沿用 ImportBatch 内容哈希幂等、对象存储、预览与确认流程。
- **OCR**：新增本机 Tesseract 封装（`travel-ocr.ts`）；默认请求 `chi_sim+eng` 并过滤未安装语言，当前开发机仅 `eng`；OCR 文本按既有 Day/日期分段解析为待确认笔记，映射标记为 `image_ocr_to_notes`。
- **边界**：不做扫描 PDF OCR、在线 OCR 服务、导入撤销；PDF/Markdown 新行程导入仍在 R3。
- **验证**：API 集成测试 +2、目标 e2e 19、`pnpm verify:test` 517。

### R3 首页封面与新行程导入（2026-12-21）

- **封面**：`TripSummaryDto` 增加 `coverPhotoId`；Trip 列表取未隐藏的封面（否则最近未隐藏照片）；首页行程行以鉴权照片 URL 显示封面，无照片保留图标占位。
- **新行程导入**：JSON 备份沿用 R1 回读；PDF/Markdown/文本/图片通过首页弹窗填写标题/起止日期，先解析预览再确认导入；预览阶段取消会删除临时行程。
- **验证**：Travel 31、目标 e2e 20、`pnpm verify:test` 517。

### R4 行程模板（2026-12-21）

- **模板**：3 个内置模板（城市短途 3 天、海边度假 5 天、商务出差 2 天），含标题、天数、活动与笔记骨架；模板数据与文案三语。
- **创建**：仅“新建行程”弹窗可选模板；选择后预填标题/日期，创建 Trip 后通过既有 Activity/TripNote API 写入真实骨架；天数不足阻止提交，骨架失败清理临时 Trip。
- **验证**：Travel 31、目标 e2e 21、`pnpm verify:test` 517；无 API/数据库变更。

### R5 在线底图（2026-12-21）

- **在线底图**：地图 Tab 增加离线/在线底图切换，默认离线；在线瓦片按 Web Mercator 投影并与节点/路线对齐；provider URL/归属可通过 `apps/travel/.env.example` 配置。
- **降级**：在线瓦片失败自动切回离线并提示；重新选择在线可重试；不引入 API 或数据库变更。
- **验证**：Travel 32、目标 e2e 22、`pnpm verify:test` 518。

### R7a 导入批次撤销（2026-12-21）

- **记录**：导入确认时写入本批次创建的实体 ID；旧批次无记录时不显示撤销。
- **撤销**：新增 API 按依赖顺序删除本批次创建的条目，批次保留为 UNDONE；地点被用户后续引用时保留，不删除用户新增数据；源文件保留，contentHash 改写后允许同内容重新导入。
- **验证**：API 266、Travel 32、目标 e2e 23、`pnpm verify:test` 520；无数据库迁移。

### R7b-1 扫描 PDF OCR（2026-12-21）

- PDF 有文字层时继续使用 `pdftotext`；无文字层时检查页数上限（10），用 `pdftoppm` 渲染、Tesseract OCR，再复用文本分段预览/确认。
- 不新增 API/数据库字段；沿用 R2 的 Tesseract 语言包配置；无文字页跳过，全部无文字报错。
- 验证：API 267、Travel 32、目标 e2e 24、`pnpm verify:test` 521。

### R7b-2 PDF/长图导出（2026-12-21）

- **渲染**：服务端按行程数据生成自包含 SVG，再用本机 `rsvg-convert` 输出 PDF/PNG；不引入 Headless Chromium。
- **内容与选项**：标题/日期/状态/同行人/预算、每天条目、费用和照片；语言跟随界面；`includePhotos`、`includeExpenses`、`hidePrices` 生效。
- **依赖**：新增 `rsvg-convert` 与 CJK 字体；无 API schema 变化、无数据库迁移。
- **验证**：API 267、Travel 32、目标 e2e 25、`pnpm verify:test` 521。

### R7b-3 CSV/Excel 费用导入（2026-12-22）

- 新增 `xlsx` 运行时依赖；支持 `.csv/.xls/.xlsx` 第一张工作表，表头支持中英文字段别名。
- 将每行映射为 `Expense`（title/amount/date 必填；category/currency/notes 可选），复用 ImportBatch 预览/确认/撤销；日期与金额校验、1000 行上限、错误带行号。
- 用户明确仅做 CSV/Excel，其他更多导入来源不考虑。
- 验证：API 269、Travel 32、目标 e2e 26、`pnpm verify:test` 523。

### R9 多币种费用（2026-12-22）

- 基准币种为 Trip 预算币种；默认在线当前汇率（`api.frankfurter.dev`，内存缓存 6 小时），Trip 级手动汇率优先；每笔费用保存原币金额与 `baseAmountMinor`/`exchangeRate`/`rateSource`/`rateAt` 快照，按 2 位小数舍入。
- 新增 `TripExchangeRate` 表、Expense 快照字段与汇率 GET/PUT/DELETE 接口；展示页增加基准币种合计和“汇率”管理弹窗。
- 在线不可用且无手动汇率时，新增外币费用返回错误；Trip 预算币种变更会清空快照和手动汇率。
- 验证：API 271、Travel 33、目标 e2e 27、`pnpm verify:test` 526。

## 1. 目标

把 Travel 直接重建为“同一份行程数据 + 计划/回忆双视图”的个人旅行工作台：

- 行程、地点、交通、住宿、活动、餐饮、笔记、照片、费用、导入导出、地图都落在同一套新的 Travel 数据模型上；
- 计划与实际分开保存；回忆视图的实际字段为空时回退计划内容；
- 保持同级路线约束、日历投影、用户隔离、三语；
- 视觉与信息结构按 Option B 实现；
- 不兼容旧 Travel 的 API、localStorage 列表、`Trip.type`、旧测试与旧测试数据。

本轮不做：协作编辑、离线地图包、模板市场、图片 OCR、邮件解析，以及任何旧 Travel 数据导入。

## 2. 旧 Travel 的处理

旧 Travel 不再迁移，也不保留兼容层：

- 删除旧的 Travel 表和数据：`Trip`、`Transport`、`Country`、`City`、`Location`；
- 删除旧 Travel 产生的 outbox 事件和 Travel 来源的日历投影行；
- 不保留旧 `Trip.type=PLAN|MEMORY`、旧 localStorage trip id、旧 geo 接口；
- 旧 Travel 的组件、测试、e2e、`scripts/create-test-data.mjs` 里的行程数据全部按新模型重写；
- 旧 Travel 代码只作为功能参考，不作为兼容约束；
- 迁移按“只重建 Travel 模块”的范围执行，不触碰其他模块的数据。具体 destructive migration 在 I0 代码切片中显式列出。

当前旧实现的事实仅用于排雷：Trip 只有 `title/type`；列表依赖 localStorage；Transport 是唯一实际对象；日历时区硬编码 UTC；全球参考数据只有少量国家/城市。这些问题在新方案里直接改掉，不做兼容。

## 3. 新的核心设计

### 3.1 Trip 与视图

- `Trip` 不再有 `type`。`status` 手动取值：`PLANNED / ONGOING / ENDED`，不随时间自动切换。
- 新 Trip 创建时要求起止日期；日期是 Day 时间轴的基础。
- 计划/回忆是视图模式，不写入 Trip 身份；默认按 status 选择初始视图，用户可随时切换。
- 行为原则：计划不自动变回忆；实际字段为空时回退计划并标记“沿用计划”。

### 3.2 地点与路线：TripPlace 树

旧 `Country/City/Location` 参考数据不够用（只有 Beijing/Shanghai、Berlin/Munich、Tokyo/Osaka，而参考行程要用 Frankfurt、Basel、福冈、由布院、阿苏等），且没有坐标/时区。新方案建议：

- 每个 Trip 拥有自己的 `TripPlace` 树：`level = COUNTRY | CITY | LOCATION`，`parentId` 指向上一级（国家无父级）；
- `TripPlace` 同时承担路线端点、地点收藏/想去清单、地图节点和 POI；
- 可带 `name`、`lat/lng`、`timezone`、`address`、`category`、`openHours`、`bookingUrl`、访问状态、备注；
- 交通只连接同级端点；地点到地点必须属于同一城市；
- 删除全局 Country/City/Location 硬依赖；以后若需要全球自动补全，作为独立建议数据源，不作为路线 ID。

### 3.3 数据对象

数据库按业务对象建分类表，时间线由 API 聚合为 `TripItemDto` 读模型，不把所有类型塞进一张宽表：

| 对象 | 关键字段 / 说明 |
|---|---|
| `Trip` | 标题、起止日期、状态、同行人、预算（可选；最小单位+币种）、创建/更新时间 |
| `TripDay` | `tripId + date`、城市（TripPlace CITY）、日标题/备注；按 Trip 日期生成 |
| `TripPlace` | 上述地点树；坐标、时区、地址、分类、开放时间、预约链接、状态 |
| `Transport` | 方式、车次/航班号、同级出发/到达 TripPlace、计划/实际时刻、端点时区、预订信息、状态/延误、价格、`syncToCalendar` |
| `Stay` | 名称、城市/地址、入住/退房纯日期、房型、预订、价格、取消政策、实际入住、评分、备注 |
| `Activity` | Day、标题/类别、时段/时长、地点、预约链接、参与人、费用、实际到访/评分/备注、排序 |
| `Meal` | Day、餐厅/餐次、时段、地址、预约、菜品、人均/人数、实际到访/评分/备注、排序 |
| `Note` | Day 可选、标题、Markdown 正文、日期、标签、关联地点 |
| `Photo` | 每张图片一条记录；对象存储 key、文件元数据、说明、拍摄时间、定位、日/地点关联、封面、隐藏、上传批次；排序用更新时间/创建时间 |
| `Expense` | 金额最小单位整数、币种、类别、标题、日期、关联 Day；预算汇总可选 |
| `ImportBatch` | 来源类型、文件名/对象 key、解析结果、字段映射、导入状态、错误、撤销信息 |

补充：

- 活动/餐饮/笔记使用实际与计划字段；笔记/照片不强行套计划状态；
- 计划时间与时间分离保存；实际为空不写默认值；
- 多张照片上传：每张独立 Photo，可有 `uploadBatchId`；`取消当前选择` 与 `×` 取消本次选择，不等于删除已保存照片；删除仍单独确认；
- 图片进对象存储，数据库只存元数据/存储键；用户隔离、MIME/大小白名单；
- 照片轮播按 `updated_at DESC, created_at DESC`；由接口保证排序；
- 费用金额不浮点；多币种换算到 P1 再决定。

### 3.4 时间

- TripDay、住宿入住/退房、活动与餐饮日期：本地日历日；
- Transport 的出发/到达：**端点当地时间 + 端点时区**，Calendar 投影使用 UTC 时刻；
- 日历事件不再硬编码 `UTC`；端点时间由 TripPlace 时区或 Transport 覆盖值推导；
- 活动/餐饮先用时段（上午/下午/晚上），精确到时刻后再扩展；
- 日历 P0 只同步 Transport 的计划时间；活动/住宿是否同步以后单独决策。

### 3.5 UI 实现

- 保持 B：首页、行程编辑/展示、7 类条目编辑器、展示 Tab。
- 使用 `@chpli2/ui` 的 `Workspace`、`Tabs`、`SidePanel`/`Modal`、`Field`、`TagInput`、`Select`、`Modal` 等；业务卡片留在 Travel。
- 需评估/补齐共享能力：`SegmentedControl`（计划/回忆、图层切换）和 `Carousel`（相册）；若只服务 Travel 且不稳定，先留 app、后抽象。
- 只展示已交付的功能入口：I3 前不显示照片轮播，I4 前不显示导入/导出入口，I5 前不显示地图 Tab；不交付空按钮/空页面。
- 桌面优先；I6 已做 390px 评估：Travel 模块与长 Tab 条不横向溢出，Host 壳层仍为桌面优先，完整移动端收口留 P1。

## 4. 数据重置与测试数据

- I0 用显式 destructive migration 重建 Travel 表；同步清理旧 Travel 来源的 `CalendarEvent` 投影行和 Travel outbox 事件；不动其他模块数据。
- 新测试数据直接按新结构创建，不再兼容旧 Trip/Transport：
  - 以 B Mock 的三趟示例为形状：`2026 欧洲之旅`（计划）、`2025 福冈`（回忆）、`2025 七夕`（回忆）；
  - I0–I6 样本包含 TripPlace 树（含坐标）、同级交通、活动、餐饮、笔记、住宿、照片、费用、导入批次；
  - 参考 PDF 作为本地导入验收样例（本机需安装 Poppler `pdftotext`）；自动化测试使用不依赖个人敏感信息的合成内容或脱敏内容；
  - 重写 `scripts/create-test-data.mjs` 的 Travel 部分、`apps/travel` 测试、Travel 相关 API 集成测试、`e2e/trip-calendar.spec.ts`、清理旧 geo 契约快照。
- 旧测试数据可在开发库/测试库中直接删除；不写兼容旧 DTO、旧 API、旧数据库列的测试。

## 5. 迭代顺序（建议）

| 迭代 | 范围 | 主要交付 / 验收 |
|---|---|---|
| **I0 新行程与路线底座** | 旧表清理；新 `Trip`、`TripDay`、`TripPlace`、`Transport`；Trip/Place/Transport API；B 首页与路线编辑壳；日历同步 | 创建 Trip 与 TripPlace 树；同级交通校验；B 首页从服务器读行程；新的日历投影；旧 Travel 表和入口消失；没有 localStorage trip id |
| **I1 时间轴与日常条目（已交付 2026-12-21）** | `Activity`、`Meal`、`TripNote`；计划/回忆切换；实际回退；B 编辑壳和类型编辑器；条目删除 | 3 天行程可编辑活动/餐饮/笔记；计划/回忆切换；带确认的删除；B 编辑页含完整类型入口 |
| **I2 住宿与展示（已交付 2026-12-21）** | `Stay`；展示页行程/住宿交通；住宿和交通实际字段；日历回归 | 住宿卡片、日程时间轴展示、实际/计划显示；真实住宿条目与 Calendar 回归 |
| **I3 照片（已交付 2026-12-21）** | 照片多队列上传、取消当前/上传新图、缩略图、轮播、删除；对象存储 | 多选上传后自动编辑最新图；取消/删除；首页最近回忆轮播；展示页照片 Tab |
| **I4 导入导出（已交付 2026-12-21）** | `ImportBatch`；文本/Markdown/JSON；参考 PDF 文本提取；映射预览；JSON/行程表/回忆册导出 | 三份参考 PDF 可解析/预览/导入；重复导入幂等；导出回读与隐私选项 |
| **I5 地图（已交付 2026-12-21）** | TripPlace 坐标、三层图层、路线图；B 地图 Tab | 国家/城市/市内切换；节点/路线与 TripPlace 一致；同级约束可见 |
| **I6 费用与收口（已交付 2026-12-21）** | `Expense`、费用统计；笔记费用 Tab；B 首页/展示页完整收口；移动端评估 | 费用记录/汇总；首页/展示页各模块闭环；移动端范围确认 |
| **I7 P1/P2** | 真实底图、OCR、离线地图、协作、模板、更多导入源 | **P1 低清离线瓦片已交付（2026-12-21）**；其余切片见剩余任务书，不预先承诺 |
| **R1 首页导入（已交付 2026-12-21）** | 首页 JSON 备份回读为新行程 | 首页导入备份并可打开展示页；失败清理；不新增后端 |
| **R2 图片 OCR（已交付 2026-12-21）** | 图片 OCR 文本进入现有 ImportBatch 预览/确认 | 图片可 OCR 预览并确认成笔记；语言包缺失时错误可见；无在线服务 |
| **R3 首页封面与导入（已交付 2026-12-21）** | 首页封面、PDF/Markdown/文本/图片新行程导入 | 行程行显示封面；导入先预览后确认；e2e 覆盖 |
| **R4 行程模板（已交付 2026-12-21）** | 3 个内置模板，创建时预填标题/骨架 | 从模板创建可编辑行程；真实活动/笔记骨架；e2e |
| **R5 在线底图（已交付 2026-12-21）** | 在线瓦片切换、Provider 配置与失败降级 | 在线/离线可切；外部失败回退；归属可见；e2e |
| **R6 高清离线瓦片包（2026-12-21 决定不做）** | 高分辨率离线瓦片包 | 不做；保留低清离线与在线底图 |
| **R7a 导入批次撤销（已交付 2026-12-21）** | 批次实体追踪、撤销 API、UI 二次确认 | 文本/JSON 导入可撤销；状态 UNDONE；重新导入可用 |
| **R7b-1 扫描 PDF OCR（已交付 2026-12-21）** | 无文字层 PDF 走页面渲染 + Tesseract | 扫描 PDF 可预览/确认；文本 PDF 不回退 |
| **R7b-2 PDF/长图导出（已交付 2026-12-22）** | SVG → `rsvg-convert` → PDF/PNG | 文件可下载；内容/签名/尺寸有测试；依赖与选项可配置 |
| **R7b-3 CSV/Excel 费用导入（已交付 2026-12-22）** | xlsx + ImportBatch 预览/确认 | CSV/Excel 费用表可导入；校验与日期处理有测试 |
| **R9 多币种费用（已交付 2026-12-22）** | 在线/手动汇率、费用换算快照、基准币种合计 | 在线缓存与手动优先；快照/舍入/清理有测试 |

**建议第一刀是 I0**：先把旧 Travel 彻底清空并用新模型重建 Trip/Place/Transport，再在这套稳定底座上加时间轴、照片、导入和地图。I0 可拆成 schema/API、B 首页、路线编辑三个可验证切片，但属于同一个迭代。

## 6. 验证

- 每个迭代包含：API 单元/集成、共享契约、Travel 组件测试；跨 3 包以上跑 `pnpm verify:test`。
- 新数据模型用新测试数据验证；不写旧 Travel 迁移测试。
- 日历回归：Transport 新增/编辑/删除与 outbox 幂等、时间区正确；不依赖旧 `MEMORY` 类型。
- 同级路线与同城地点校验；用户隔离；照片多文件/权限/MIME；导入幂等与导出回读。
- 入口只随已实现功能出现；zh-CN/en/de 三语。

## 7. 待确认的默认决策

1. **TripPlace 树**取代旧全局 Country/City/Location 作为路线端点与地点来源，是否接受？
2. Trip 创建时起止日期是否强制必填？建议必填。
3. `status` 是否用 `PLANNED / ONGOING / ENDED`（手动，不自动）？
4. 照片是否每张独立条目（当前 Mock 语义）？多选上传是否按批次 ID 关联？
5. 日历 P0 是否只同步 Transport 的计划时间？
6. 地图 P0 是否用示意路线/坐标画布，真实底图后置？
7. Travel 笔记是否先用本地 `Note`（Markdown），后续再做 Notes 模块关联？
8. Trip 本身是否也需要删除入口（二次确认）？
9. 是否接受 I0 作为第一迭代？

## 8. 下一步

- 确认 I0 和上面默认决策后，写 I0 任务书并开始删旧/建新；
- 在 I0 前不改任何应用代码；
- 旧的 Option A UI 仅作历史对照，B UI 是唯一实现依据。
