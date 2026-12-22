# Travel UI Mockups（2026-12-19）

本目录保留为 Travel **Option B · 行程工作台** 的 UI 设计依据。Travel 已于 2026-12-19 按用户指令解冻；应用代码 I0–I6、I7 P1 离线地图、R1–R5、R7a、R7b-1/R7b-2/R7b-3、R9 已于 2026-12-21/22 落地；R6 高清离线瓦片包决定不做，迭代计划见 [Travel-Iteration-Plan.md](../Travel-Iteration-Plan.md)（已确认）。

素材来源：

- `references/2025-七夕.pdf`
- `references/2026欧洲之旅备忘录.pdf`
- `references/202505:26-31 日本福冈.pdf`

封面/照片取自上述 PDF 内的图片；江南水乡、路线图为 Mock 用的矢量示意，不代表真实地理地图。Mock 中的费用、照片数量、部分住宿价格、交通时间、笔记内容为占位示例，福冈 PDF 本身没有完整的城际交通记录；B 首页列表中的长野/乌镇为多行列表占位行程。示例日期沿用参考 PDF，不一定与当前系统日期一致。

B 首页和编辑示例主要使用 `2026 欧洲之旅`（计划样本）；B 展示与各 Tab 使用 `2025 福冈`（回忆样本，照片来自 PDF），这样可以直接看到计划编辑与回忆展示两种状态。

## 已确认方案

用户已选择 **B · 行程工作台（Workspace）**；本轮按 B 继续细化，A 的初版保留在仓库中做对比。

### 1. B 首页：最近回忆轮播

`screenshots/option-b-home.png`

- “最近回忆”改为轮播：上方一张大图，左右箭头切换；
- 下方固定 **5 张缩略图**，当前图片高亮；
- 排序文案为“最近更新”，下方标注“按更新时间 / 创建时间排序”；
- 展示逻辑按 `updated_at DESC, created_at DESC` 排序（Mock 里用五张福冈 PDF 裁图演示）；
- 查看全部照片入口保留。

### 2. B 编辑：7 种条目类型编辑器（含照片两态，支持删除）

`screenshots/option-b-edit-*.png`

在 B 编辑页（`option-b-edit.png`）背景上打开条目编辑器，左侧是 7 种类型，右侧是类型专属表单；每类同时展示“计划”和“实际记录”。已补充：

| 类型 | 文件 | 主要字段 |
|---|---|---|
| 交通 | `option-b-edit-transport.png` | 方式/车次、出发/到达、计划与实际时间、状态、延误、预订、确认号、日历同步、票价、备注 |
| 住宿 | `option-b-edit-stay.png` | 酒店/城市/地址、房型、入住/退房、平台、确认号、价格、取消政策、实际入住、评分、照片 |
| 活动 | `option-b-edit-activity.png` | 名称/类别、日期/时段、时长、费用、地点、预约链接、参与人、实际到访与评分 |
| 餐饮 | `option-b-edit-meal.png` | 餐厅/餐次、日期/时段、地址、预约链接、菜品、人均、人数、实际到访/评分/支出 |
| 地点 | `option-b-edit-place.png` | 名称/类别、国家/城市、地址、坐标、开放时间、链接、状态、优先级、实际到访 |
| 笔记 | `option-b-edit-note.png` | 标题、日期、关联日程/地点、标签、Markdown 正文 |
| 照片 | `option-b-edit-photo.png` / `option-b-edit-photo-empty.png` / `option-b-edit-photo-new.png` | 支持一次上传多张；图片队列切换当前编辑；可取消当前选择并上传新图；上传成功后自动进入新图信息编辑 |

所有 7 类编辑器底部左侧都增加了危险色“删除”按钮；主编辑页已有删除入口。照片未选择图片的状态没有当前图片，不提供删除。删除实现时需要二次确认，本轮 Mock 只展示入口。

照片编辑逻辑拆成三种状态：

- `option-b-edit-photo-empty.png`：**未选择图片**。步骤 1 选择/拖入图片，支持一次选择多张；步骤 2 图片信息区置灰，选择图片后才可编辑。取消当前选择结束后也会回到该状态。
- `option-b-edit-photo.png`：**已上传多张，编辑当前图片**。步骤 1 显示缩略图队列，当前图片高亮并可切换；支持“取消当前选择”、缩略图 × 取消单张、继续添加图片。步骤 2 编辑当前图片的信息。当前 Mock 里每张图片各自有独立信息。
- `option-b-edit-photo-new.png`：**上传新图片成功**。取消当前选择后上传新图片，成功后新图片自动加入队列并成为当前编辑对象；步骤 2 的字段同步切换到新图片。

7 个类型表单都通过同一个“条目类型”入口切换；底部为删除/取消/保存，实际字段为空时提示沿用计划。实现时可以在新增条目时选择类型、编辑已有条目时锁定类型；Mock 用左侧类型列表把 7 类放在一起展示。

### 3. B 展示：补充各 Tab + 回忆相册轮播

`screenshots/option-b-display.png` 的“回忆相册”已改为与首页一致的轮播；同时补了各二级 Tab：

- `option-b-display-schedule.png`：按天日程时间轴（交通/住宿/活动/餐饮 + 当天住宿、照片、花费）
- `option-b-display-map.png`：城市级路线图 + 国家/城市/市内图层切换、节点、路线列表、地图规则提示
- `option-b-display-stay-transport.png`：住宿卡片 + 交通列表、停留分布、确认号隐藏
- `option-b-display-notes-expenses.png`：旅行笔记列表 + 费用总览/分类/最近消费
- `option-b-display-import-export.png`：导入批次、字段映射预览、导出格式/隐私选项、导出历史
- `option-b-display-photos.png`：额外补的独立照片 Tab，使用同款轮播 + 照片网格 + 筛选/排序

## 文件

- `screenshots/`：1440×1000 渲染图（共 21 张）
  - A 初版：`option-a-home.png` / `option-a-edit.png` / `option-a-display.png`
  - B 核心：`option-b-home.png` / `option-b-edit.png` / `option-b-display.png`
  - B 类型编辑器：`option-b-edit-transport.png`、`...-stay.png`、`...-activity.png`、`...-meal.png`、`...-place.png`、`...-note.png`、`...-photo.png`、`option-b-edit-photo-empty.png`、`option-b-edit-photo-new.png`
  - B 展示 Tab：`option-b-display-schedule.png`、`...-map.png`、`...-stay-transport.png`、`...-photos.png`、`...-notes-expenses.png`、`...-import-export.png`
- `option-*.html`：静态 HTML 源文件，可直接在浏览器打开或用浏览器改样式
- `gallery.html`：A/B 初版总览
- `gallery-b.html`：B 的完整更新版总览
- `assets/`：Mock 使用的 logo、PDF 裁图和矢量示意
- `styles.css`：所有 Mock 共用样式

## 设计确认状态

- 用户已确认保留并采用 **Option B** UI 设计（2026-12-19）。
- Travel 已解冻；本轮 Mock 作为后续实现的设计依据。
- 实施中的待确认决策（数据模型、照片/删除语义、时区、地图、导入等）集中记录在 [Travel-Iteration-Plan.md](../Travel-Iteration-Plan.md)。
