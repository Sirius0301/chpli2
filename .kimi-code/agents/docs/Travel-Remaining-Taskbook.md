# Travel 剩余任务书（I7+）

> 2026-12-21 · 前置：I0–I6 已交付；I7 P1 低清离线瓦片底图已交付；R1–R5、R7a、R7b-1/R7b-2/R7b-3、R9 已交付；R6 高清离线瓦片包已决定不做。
> 目的：把 Travel 剩余工作拆成可独立交付的垂直切片，明确验收、依赖与风险；本任务书不预先把 P1/P2 全部承诺为同一轮交付。

## 1. 已完成基线

- 主流程：Trip / Day / TripPlace / Transport / Activity / Meal / TripNote / Stay / Photo / ImportBatch / Expense。
- 主要页面：B 首页、只读展示页（日程/地图/住宿/照片/笔记费用/导入导出）、路线与日程编辑器。
- 离线地图：z0–4 低清等距圆柱瓦片（171 张、约 1.1MB），按当前行程视口裁剪，不请求在线瓦片。
- 现有约束：不迁移旧 Travel 数据；Host R10 移动端壳层已于 2026-12-29 交付（Host 随后回到冻结）；Travel 桌面优先，390px 已通过 Host 壳层与模块级 e2e；金额不浮点，多币种按 R9 以 Trip 预算币种为基准换算（见 4.10）。

## 2. 待补口与优先级

| 编号 | 优先级 | 切片 | 范围 | 验收 | 依赖/风险 |
|---|---|---|---|---|---|
| R1 | P1（已交付 2026-12-21） | 首页新建行程导入（首期 JSON 备份） | 首页增加“导入备份”；读取 Travel 导出的 JSON 备份，创建新行程后复用现有导入预览/确认；失败清理新行程；不新增 API | 首页可直接把备份回读成新行程并打开展示页；无孤立空行程；e2e 覆盖；不破坏现有序号 | 仅 JSON 备份；PDF/Markdown 新行程导入需单独解析目标行程元数据 |
| R2 | P1（已交付 2026-12-21） | 图片 OCR 导入 | ImportBatch 支持图片源；本地 `tesseract` 提取文本；沿用预览/确认/导入批次与对象存储；限制大小与类型 | 图片可生成笔记预览并确认导入；错误可见；API/UI/e2e | 当前机器只有 `eng`/`osd` 语言包；中文 OCR 需部署语言包；不得默认调用在线服务 |
| R3 | P1（已交付 2026-12-21） | 首页 B 收口与封面 | 首页行程行显示首张照片封面；补齐首页导入入口的 PDF/Markdown 新行程版本；补齐 B 首页剩余视觉细节 | 行程行有封面/无照片正常；首页导入覆盖至少 PDF/Markdown/JSON；e2e | 需要 TripSummary 增加 cover 元数据或小接口；保持权限/签名 URL 私有 |
| R4 | P1（已交付 2026-12-21） | 行程模板 | 内置少量旅行模板（如城市短途、海边度假、商务出差），创建时预填标题/天数/条目骨架；不伪造已存在行程 | 从模板创建可编辑行程；模板是真实预填数据，不是死入口；i18n/e2e | 模板的产品形态与条数需先确认；避免模板市场范围膨胀 |
| R5 | P1/P2（已交付 2026-12-21） | 真实在线底图 | 地图 Tab 可切换在线瓦片源；provider 配置化；离线瓦片仍为首选，不改变 TripPlace/Transport 数据 | 在线源不可用时降级到离线瓦片；不泄露密钥；无网络时不阻塞编辑器 | 外部网络/配额/隐私；需用户明确接受运行时外部请求 |
| R6 | P2（2026-12-21 决定不做） | 高分辨率离线瓦片包 | 在 z0–4 低清包之上，为指定区域生成/下载更高清离线包；明确包范围、更新与存储 | 不做；保留 z0–4 低清包与 R5 在线底图 | 数据量与许可门槛过高；OSM 公共瓦片禁止批量/离线下载；不采用 |
| R7a | P1（已交付 2026-12-21） | 导入批次撤销 | 确认导入时记录本批次创建的实体 ID；撤销时删除这些条目，保留批次记录，并允许同内容重新导入 | 文本/JSON 导入均可撤销；状态 UNDONE；不删除用户后续新增数据；e2e/API 覆盖 | 新建实体追踪；删除顺序/对象存储；旧批次无追踪记录时不可撤销 |
| R7b-1 | P1（已交付 2026-12-21） | 扫描 PDF OCR 导入 | PDF 无文字层时用 pdftotext → pdfinfo/pdftoppm 渲染 → Tesseract OCR → 复用文本分段；最多 10 页 | 扫描 PDF 可预览/确认；文字 PDF 仍优先文本提取；页数限制错误可见 | 依赖 Poppler 与 tesseract；当前语言包 eng |
| R7b-2 | P1（已交付 2026-12-22） | PDF/长图导出 | 服务端 SVG → `rsvg-convert` → PDF/PNG；支持语言、照片、费用与价格隐藏选项 | PDF/PNG 可下载；SVG 内容/文件签名/尺寸有测试；UI 有格式入口 | 依赖 `rsvg-convert` 与 CJK 字体；长图高度需控制 |
| R7b-3 | P1（已交付 2026-12-22） | CSV/Excel 费用导入 | 仅 CSV / Excel（.xls/.xlsx）费用表；首行表头，title/amount/date 必填，category/currency/notes 可选；复用 ImportBatch 预览/确认/撤销 | 中文表头/类别、币种回退、日期校验、Excel 日期单元格；API/e2e 覆盖 | 新增 `xlsx` 依赖；第一张工作表；不支持模板/多工作表 |
| R8 | P2 | 协作 | 行程共享、角色/权限、邀请与审计；跨用户隔离；实时协作后置 | 共享后权限可验证；默认私有；撤销共享生效；e2e/API 安全测试 | 需新的授权模型与产品决策，单独立项，不在本轮顺手扩展 |
| R9 | P1（已交付 2026-12-22） | 费用与多币种 | Trip 预算币种为基准；默认在线当前汇率 + 6 小时缓存；Trip 级手动汇率优先；保存原币金额与 base 换算快照；2 位小数；预算币种变更清空快照与手动汇率 | 在线缓存、手动回退/优先、快照不随汇率变化、预算币种变更清理；API/UI/e2e | 新增 `TripExchangeRate` 表与 Expense 快照字段；外部在线汇率源；当前未把手动汇率写入 JSON 备份 |
| R10 | P1（已交付 2026-12-29） | 移动端 Host 壳层 | Host 顶部导航/侧栏在 390px 的溢出；Travel 模块移动端扩展 | 390px 整页无横向溢出（首页 + 六个模块） | 已交付；Host 随后回到冻结 |

## 3. 建议执行顺序

1. **R1（已交付 2026-12-21）**：首页 JSON 备份导入；这是 I6 “B 首页完整收口”的明确缺口，范围小、无后端变更。
2. **R2（已交付 2026-12-21）**：图片 OCR 导入；复用 ImportBatch 预览/确认，OCR 通过本机 Tesseract；默认请求 `chi_sim+eng`，只使用已安装语言包，当前机器仅 `eng`。
3. **R3（已交付 2026-12-21）**：首页行程封面与 PDF/Markdown/文本/图片新行程导入；与 R1 共用首页导入入口。
4. **R4（已交付 2026-12-21）**：3 个内置模板（城市短途 3 天 / 海边度假 5 天 / 商务出差 2 天），创建时预填标题、日期并生成可编辑活动/笔记骨架。
5. **R5（已交付 2026-12-21）**：在线底图；用户已明确接受运行时外部网络请求；离线仍为默认，可切换在线，失败自动降级。
6. **R6（2026-12-21 决定不做）**：高分辨率离线瓦片包；保留 z0–4 低清离线底图与 R5 在线底图。
7. **R7a（已交付 2026-12-21）**：导入批次撤销，保留批次记录并支持重新导入。
8. **R7b-1（已交付 2026-12-21）**：扫描 PDF OCR 导入。
9. **R7b-2（已交付 2026-12-22）**：PDF/长图导出（SVG + `rsvg-convert`），语言与导出选项接入。
10. **R7b-3（已交付 2026-12-22）**：CSV/Excel 费用导入；其余来源按用户要求不做。
11. **R9（已交付 2026-12-22）**：多币种费用；Trip 预算币种为基准，在线汇率默认 + 缓存，Trip 级手动汇率优先。
12. **R10（已交付 2026-12-29）**：Host 390px 移动端壳层与模块导航条。
7. **R8**：协作单独任务书；不与常规迭代混做。

## 4. R1 已交付范围（2026-12-21）

- 做：首页“导入备份”按钮/文件输入；`chpli2-travel-backup` JSON 的解析与 `createTrip → createImport → confirmImport` 编排；失败删除刚创建的空行程；导入成功后打开新行程展示页。
- 不做：PDF/Markdown 新行程导入、封面缩略图、导入撤销、OCR。
- 验证：Travel 单测 31、目标 e2e 18、`pnpm verify:test` 515；实现仅 Travel 前端与文档，无后端/API 变更。


## 4.1 R2 已交付范围（2026-12-21）

- 做：`ImportSourceType` 增加 `IMAGE`；`.png/.jpg/.jpeg/.webp/.gif` 通过魔数/大小校验后进入现有 ImportBatch；Tesseract 本地 OCR 文本进入 `parseTextImport`，预览/确认后建行程笔记；批次与对象存储沿用现有模型。
- 语言：`TRAVEL_OCR_LANGUAGES` 默认 `chi_sim+eng`，自动过滤未安装语言；当前开发机仅 `eng`，中文需部署 `chi_sim` 语言包。
- 不做：扫描 PDF OCR、在线 OCR 服务、导入撤销。
- 验证：API 图片 OCR 集成测试 2、目标 e2e 19（新增 `trip-import-ocr`）；`pnpm verify:test` 517。


## 4.2 R3 已交付范围（2026-12-21）

- 封面：`TripSummaryDto` 增加 `coverPhotoId`；列表优先取未隐藏的 cover，否则取最近未隐藏照片；首页行程行通过鉴权照片 URL 显示封面，无照片退回原占位图标。
- 首页导入：JSON 备份仍走 R1 直接回读；PDF/Markdown/文本/图片改为“填写行程标题/日期 → 解析预览 → 确认导入”的弹窗流程；预览阶段取消会清理刚创建的空行程。
- 验证：Travel 31、目标 e2e 20、`pnpm verify:test` 517；未新增数据库迁移。


## 4.3 R4 已交付范围（2026-12-21）

- 内置 3 个通用模板：城市短途（3 天）、海边度假（5 天）、商务出差（2 天）；模板提供标题、天数和活动/笔记骨架，不含伪造数据。
- 仅创建模式可选模板；选择后预填标题与起止日期，生成 Trip 后通过现有 Activity/TripNote API 写入真实骨架，再打开展示/编辑。
- 若行程天数被改短到放不下骨架，会阻止提交；骨架创建失败会删除临时 Trip；空模板保持原空白流程。
- 验证：Travel 31、目标 e2e 21（新增 `trip-templates`）；`pnpm verify:test` 517；无 API/数据库变更。


## 4.4 R5 已交付范围（2026-12-21）

- 在线底图：地图 Tab 增加“离线 / 在线”底图切换，默认离线；在线瓦片使用 Web Mercator 单独投影，节点/路线同步重投影；不改变 TripPlace/Transport 数据。
- Provider：默认 OpenStreetMap 公共瓦片；`apps/travel/.env.example` 提供 `PUBLIC_TRAVEL_ONLINE_TILE_URL`、`PUBLIC_TRAVEL_ONLINE_TILE_ATTRIBUTION`、`PUBLIC_TRAVEL_ONLINE_TILE_ATTRIBUTION_URL` 覆盖项；不在前端 env 放密钥。
- 失败降级：在线瓦片加载失败触发 `onError`，自动切回离线瓦片并显示状态提示；重新选择在线可重试；归属链接随在线底图显示。
- 验证：Travel 32、目标 e2e 22、`pnpm verify:test` 518；无 API/数据库变更。


## 4.5 R6 决策记录（2026-12-21）

- 用户决定：**R6 高分辨率离线瓦片包不做**。
- 原因：高 zoom 离线包的数据量随 zoom 约 4 倍增长；OSM 公共瓦片服务明确禁止批量下载和离线预取；商业/自建瓦片源的许可、配额与分发条款需要逐项评估。
- 保留方案：现有 z0–4 低清离线底图继续作为默认；R5 在线底图按当前视口加载；不再打包高清离线瓦片包。


## 4.6 R7a 导入撤销已交付范围（2026-12-21）

- 确认导入时把本批次创建的 places/transports/activities/meals/notes/stays/photos/expenses ID 写入 `ImportBatch.result`；旧批次无记录时 `canUndo=false`。
- 新增 `POST /api/travel/imports/:id/undo`：按依赖顺序删除本批次创建条目（places 最后，且保留被用户后续引用而返回冲突的地点）；批次状态改为 UNDONE、保留源文件，并改写 contentHash 让同内容可以重新导入。
- UI 在已导入且可撤销的批次上显示“撤销导入”，二次确认后刷新条目与批次状态。
- 验证：API 266、Travel 32、目标 e2e 23、`pnpm verify:test` 520；无数据库迁移。


## 4.7 R7b-1 扫描 PDF OCR 已交付范围（2026-12-21）

- `pdftotext` 有文字时仍走原文本提取；文字层为空时用 `pdfinfo` 检查页数（最多 10 页）、`pdftoppm` 渲染页面、Tesseract OCR，再复用文本分段/预览/确认。
- 单页无文字跳过，全部无文字报错；不新增 API/数据库字段；Tesseract 语言包沿用 R2 配置。
- 验证：API 267、Travel 32、目标 e2e 24、`pnpm verify:test` 521。


## 4.8 R7b-2 PDF/长图导出已交付范围（2026-12-22）

- 服务端将行程数据渲染为自包含 SVG，再通过本机 `rsvg-convert` 生成 PDF 与长图 PNG；不依赖 Headless Chromium。
- SVG 支持标题/日期/同行人/预算、每天条目、费用、照片；语言跟随当前界面语言；`includePhotos`、`includeExpenses`、`hidePrices` 生效；不展示确认号。
- 导出格式增加 PDF/PNG；文件名分别为 `-itinerary.pdf`、`-itinerary.png`；`rsvg-convert` 缺失或转换失败返回可诊断错误。
- 运行时依赖：新增 `rsvg-convert`（librsvg）与 CJK 字体；已在本机验证中文可渲染，生产 Linux/Docker 需安装对应包与字体。
- 验证：API 267、Travel 32、目标 e2e 25、`pnpm verify:test` 521；无数据库迁移。


## 4.9 R7b-3 CSV/Excel 导入已交付范围（2026-12-22）

- 新增 `xlsx` 运行时依赖；支持 `.csv`、`.xls`、`.xlsx`，读取第一张工作表。
- 表头别名支持中英文字段：title/amount/date 必填；category/currency/notes 可选；未填币种回退到 Trip 预算币种，再回退 CNY；类别支持中文与代码。
- 每行按 `Expense` 写入；日期校验 Trip 范围；金额按主要单位转最小整数；最多 1000 行；错误带行号。
- 复用 ImportBatch 预览/确认/撤销；映射标签 `spreadsheet_expenses`；未新增 API 路径/数据库迁移。
- 验证：API 269、Travel 32、目标 e2e 26、`pnpm verify:test` 523。


## 4.10 R9 多币种费用已交付范围（2026-12-22）

- **基准与快照**：基准币种 = Trip 预算币种；每笔费用保留原币种/原金额，并保存 `baseCurrency`、`baseAmountMinor`、`exchangeRate`、`rateSource`、`rateAt`。金额换算四舍五入到 2 位小数。
- **汇率来源**：默认请求 `api.frankfurter.dev` 当前汇率，内存缓存 6 小时；Trip 级手动汇率存在时优先；在线不可用且无手动汇率时，新增外币费用返回 `EXCHANGE_RATE_UNAVAILABLE`。
- **手工维护**：新增 `TripExchangeRate` 表与 `/api/travel/trips/:id/exchange-rates` 的 GET/PUT/DELETE；展示页“汇率”弹窗可查看来源、保存或清除手动汇率、添加币种。
- **显示**：笔记费用页以基准币种显示合计/分类/预算进度；每行保留原币金额并显示换算值；缺汇率费用有明确提示。
- **边界**：修改 Trip 预算币种会清空已有换算快照与手动汇率（原始费用保留）；Trip 表单会保存预算币种作为基准；JSON/CSV/Excel 导入的费用仍经过同一转换逻辑。
- **迁移**：`20261222130000_travel_r9_exchange_rates`；新增 `TripExchangeRate` 表和 Expense 快照字段。
- **验证**：API 271、Travel 33、`pnpm verify:test` 526、目标 e2e 27（含 `trip-exchange-rates`）。


## 4.11 R10 移动端 Host 壳层已交付范围（2026-12-29）

- Host 在 390px 下：侧栏变为可横向滚动的模块条（隐藏滚动条，七个模块可达）；顶栏隐藏语言标签、截断用户名并允许换行；首页模块卡改 2 列、隐藏描述/箭头，价值行收窄。
- 新增 `e2e/host-mobile.spec.ts`：390px 首页与 Calendar/Travel/Notes/Bookmarks/Growth/LifeFolder 均无文档级横向溢出；`host-nav` 作为稳定导航钩子。
- 验证：`pnpm verify:test` 530、`pnpm test:e2e:test` 110；`trip-mobile` 仍通过。

## 5. 风险与决策记录

- 首页导入先做 JSON，是因为它已有完整行程元数据（标题/日期/预算/状态）与现有备份解析规范；PDF/Markdown 需要额外的目标行程日期策略，避免猜测。
- 离线地图已限定为低清 z0–4；高清包与在线源不在 R1 内混做。
- 所有新导入仍默认用户私有，文件进入对象存储，DB 只存元数据；不改变 I4 幂等规则。
