# Modan Visual Design System (`DESIGN.md`)

> **版本定位**：本文档是 **Modan Visual**（摄影美学知识库、标准化调色配方库与后期工具箱）的唯一视觉与交互设计规范。
>
> **品牌与工程命名边界**：
> - **对外品牌名称**：全站面向用户的期刊报头、浏览器标题、页脚署名及中英文文案统一使用 **`Modan Visual`**（报头大写呈现为 `MODAN VISUAL`；窄屏或微前端嵌入式侧栏下可收敛为极简取景框图标 + `MV`，并保留 `aria-label="Modan Visual"`）。
> - **底层技术命名与双入口契约**：代码仓库与包名（`visual-kit`）、双入口架构（`src/entry-standalone.tsx` 与 `src/entry-micro.tsx`）、CSS 作用域与令牌前缀（`.vk-root`、`--vk-*`、`[data-vk-theme="light" | "dark"]`、`[data-vk-mode="standalone" | "embedded"]`）、微前端 Custom Element（`<visual-kit-app>`）、事件名（`vk-apply-preset`、`vk-topic-change`）及 TypeScript 契约接口（`VisualKitProps`）全部保持不变。
> - **根目录工程结构**：所有样式与组件路径均以仓库根目录为基准（如 `index.html`、`src/styles/tokens.css`、`src/index.css`、`src/tools/registry.ts`、`src/core/content-tool-bridge.ts`、`content/`）。

---

## 1. Visual Theme & Atmosphere（视觉主题与氛围）

### 设计理念：暖米纸高质量大报 / 策展型视觉期刊（Quality Broadsheet on Cream Paper）

**Modan Visual** 以当代高质量印刷大报与策展型摄影期刊为视觉隐喻：界面本身不是花哨的 SaaS 仪表盘，而是一份每一栏都经过严格编排的摄影美学与调色工程刊物——克制、致密、信息密度高而不杂乱，让读者在浏览理论、拆解电影拉片、检索配方与启动工具时，始终感受到出版物般的秩序与权威。

- **近乎单色的印刷编辑美学**：主画面由纯黑油墨（`#000000`）、多层次暖白纸面（`#fdfcf3` / `#ffffff` / `#fdfbe4`）、`1px` 印刷栏线（`#d9d9d9`）构成；全站仅保留一枚**信号黄（`#ffc500`）**作为稀缺强视觉锚点。
- **紧凑结构与零阴影秩序**：摒弃卡片悬浮阴影与多余装饰，依靠 4 级暖白/浅灰纸面层级、出版物式三栏/四栏网格与 `1px` 细线构筑清晰的阅读动线。
- **编辑阅读与专业校色的物理隔离**：暖米新闻纸底色（`#fdfcf3`）专属于文字排版与期刊浏览体验；一旦进入摄影样片精审、前后对比视图或 WebGL 调色画布，必须强制切换至 0% 饱和度中性灰（`--vk-canvas-proof`），避免暖底色引发同时对比效应（Simultaneous Contrast）导致偏色误判。

### 气质关键词

`暖米新闻纸` · `大报编辑部` · `纯黑油墨` · `一色一钮` · `零阴影栏线` · `严格排版二分`

### 双运行模式适配

**Modan Visual** 通过 `.vk-root[data-vk-mode="..."]` 原生支持两种形态，共享同一套纸面色阶、印刷字体二分与零阴影栏线原则：

| 运行模式 | 属性标记 | 典型场景 | 布局与空间策略 |
| :--- | :--- | :--- | :--- |
| **独立期刊模式** | `data-vk-mode="standalone"` | 知识库阅读、案例拉片大报首页、配方库与独立工具工作台 | `max-width: 1200px` 居中大报骨架：粘性顶栏 → 居中刊头 → 竖线分隔主导航 → 3 列编辑主网格 → 4 列视觉专题行（区块间距 `80px`） |
| **微前端嵌入模式** | `data-vk-mode="embedded"` | 宿主调色/修图应用侧边栏面板（`320px–480px`） | 隐藏期刊报头与宽幅多栏，转为单栏紧凑大报流式列表与顶部精简工具条（区块间距收紧至 `32px`），确保窄栏阅读与一键回传预设流畅 |

---

## 2. Color Palette, Surfaces & Elevation（纸面层级 + 唯一信号黄）

> **作用域铁律（微前端安全红线）**：
> 所有 CSS Custom Properties **必须严格收敛在 `.vk-root` 及 `.vk-root[data-vk-theme="light" | "dark"]` 作用域内**（并配合 Shadow DOM 隔离），**严禁向宿主全局 `:root`、`html` 或 `body` 写入任何变量或样式重置**。

### 2.1 亮色模式（`[data-vk-theme="light"]`，默认）

| 语义角色 | 色值 | Token 映射 | 用途说明 |
| :--- | :---: | :--- | :--- |
| **Newsprint Cream（新闻纸米白）** | `#fdfcf3` | `--vk-bg-base` / `--vk-newsprint-cream` | 页面主画布（Level 0），区别于冷白 SaaS 网站的印刷质感来源 |
| **Broadsheet White（大报纯白）** | `#ffffff` | `--vk-bg-surface` / `--vk-broadsheet-white` | 顶部工具栏、独立卡片表面、深色块上的反白文字（Level 1） |
| **Margin White（边栏暖白）** | `#fdfbe4` | `--vk-bg-featured` / `--vk-margin-white` | 次级高亮/精选表面（Level 2），专用于右侧常驻工具栏卡片与大师专栏底色 |
| **Pull Quote Gray（引文浅灰）** | `#e7e7e7` | `--vk-bg-recessed` / `--vk-pull-quote-gray` | 退后型辅助面板、圆形大师头像底色、代码/参数退后块（Level 3） |
| **Folio Black（版面黑墨）** | `#000000` | `--vk-text-primary` / `--vk-folio-black` | 主标题、正文、分类导航、图标、实心强调栏（如 `MODAN STUDIO` 顶条） |
| **Charcoal（暖炭黑）** | `#211d1c` | `--vk-border-strong` / `--vk-charcoal` | 按钮描边与装饰性深色外框 |
| **Rule Gray（栏线灰）** | `#d9d9d9` | `--vk-border-default` / `--vk-rule-gray` | 所有 `1px` 分栏线、区块分割线与输入框边框 |
| **Caption Gray（图注灰）** | `#6e6e6e` | `--vk-text-secondary` / `--vk-caption-gray` | 摘要（Deck）、元数据、阅读时长、作者与参数标注 |
| **Mute Gray（弱化灰）** | `#b3b3b3` | `--vk-text-muted` / `--vk-mute-gray` | 三级提示文本、禁用态、弱导航辅助 |
| **Signal Yellow（信号黄）** | `#ffc500` | `--vk-accent-signal` / `--vk-signal-yellow` | **全站唯一强彩色**：仅限顶栏唯一主操作按钮、常驻工具侧栏标识、工具/配方关联角标及编辑插画填充；严禁泛滥 |
| **Desk Blue（编辑蓝）** | `#64d5ff` | `--vk-accent-illustration` / `--vk-desk-blue` | **仅限**平面编辑原理插画内部点缀，严禁用于任何 UI 控件、按钮或链接 |
| **Proofing Canvas（检视中性灰）** | `#808080` | `--vk-canvas-proof` | 摄影校色/预览画布专用 0% 饱和度中性灰（18% 灰基准），隔离暖米纸偏色干扰 |

### 2.2 暗色模式（`[data-vk-theme="dark"]`，适配 WebGL 调色预览与暗色宿主嵌入）

暗色模式延续单色印刷期刊逻辑，同时以 0% 饱和度纯暗灰作为防偏色底座，确保在暗色宿主或调色预览场景下零色偏干扰：

| 语义角色 | 色值 | Token 映射 | 用途说明 |
| :--- | :---: | :--- | :--- |
| **Dark Folio Base（暗房主画布）** | `#121212` | `--vk-bg-base` | 页面主画布（Level 0，0% 饱和度中性暗灰） |
| **Dark Surface（暗色卡片面）** | `#1a1a1a` | `--vk-bg-surface` | 顶部工具栏、独立卡片与浮层表面（Level 1） |
| **Dark Margin（微暖精选面）** | `#21201a` | `--vk-bg-featured` | 右侧常驻 `MODAN STUDIO` 工具栏与大师专栏底色（Level 2，极微暖暗调） |
| **Dark Recessed（退后辅助面）** | `#262626` | `--vk-bg-recessed` | 退后型辅助面板、头像底衬、代码块（Level 3） |
| **Ink Light（纸白主文字）** | `#f2f0e6` | `--vk-text-primary` | 主标题、正文、分类导航与主要图标 |
| **Caption Dark（暗色图注灰）** | `#9e9e9e` | `--vk-text-secondary` | 摘要、元数据、阅读时长与参数标注 |
| **Mute Dark（暗色弱化灰）** | `#6e6e6e` | `--vk-text-muted` | 三级辅助文本、禁用态 |
| **Rule Dark（暗色栏线）** | `#2e2e2e` | `--vk-border-default` | 所有 `1px` 分栏线、分割线与输入框边框 |
| **Strong Border Dark（强调框线）** | `#4a4a4a` | `--vk-border-strong` | 按钮描边与聚焦轮廓 |
| **Signal Yellow（信号黄）** | `#ffc500` | `--vk-accent-signal` | 与亮色模式保持一致，始终搭配 `#000000` 纯黑文字/图标以确保最高可读性 |
| **Desk Blue（编辑蓝）** | `#64d5ff` | `--vk-accent-illustration` | 仅限原理插画内部点缀 |
| **Proofing Canvas（检视中性灰）** | `#777777` | `--vk-canvas-proof` | 暗色模式 0% 饱和度中性灰校色底衬 |

### 2.3 低噪点功能状态色（仅限校验与回传反馈）

| 状态语义 | CSS Token | 亮色模式 | 暗色模式 | 使用边界 |
| :--- | :--- | :---: | :---: | :--- |
| Success | `--vk-status-success` | `#1e6b48` | `#4fb384` | 预设回传成功、Schema 校验通过 |
| Warning | `--vk-status-warning` | `#9a6008` | `#e0a243` | 高光溢出预警、色域裁剪提醒 |
| Danger | `--vk-status-danger` | `#b82e2e` | `#e66a6a` | 文件解析错误、索引加载失败 |

### 2.4 摄影防偏色检视画布铁律（Proofing Canvas Contract）

由于亮色模式主画布 `#fdfcf3` 带有暖米纸色调，为防止人眼在评估照片白平衡、肤色或胶片偏色时产生蓝偏错觉，所有以下场景**必须**在容器层显式包裹 `--vk-canvas-proof`（亮色 `#808080` / 暗色 `#777777`，0% 饱和度 `R = G = B`）：

1. 调色前后对比滑块（Before / After Compare）与样片精审大图；
2. 案例拆解中的 `dominant_palette` 检视色卡与胶片样片对比框；
3. WebGL / Shader 实时调色预览工作台画布背板。

### 2.5 Elevation（零阴影原则）

**全站彻底拒绝 `box-shadow` 与 `drop-shadow`**。一切空间层级与信息分组仅通过以下两种印刷手段建立：

1. **4 级表面色阶切换**：
   - 亮色：`Level 0 (#fdfcf3)` → `Level 1 (#ffffff)` → `Level 2 (#fdfbe4)` → `Level 3 (#e7e7e7)`
   - 暗色：`Level 0 (#121212)` → `Level 1 (#1a1a1a)` → `Level 2 (#21201a)` → `Level 3 (#262626)`
2. **`1px` 印刷栏线**：使用 `1px solid var(--vk-border-default)` 划分列间竖线、卡片横线与区块顶底边界；浮层弹窗仅用 `1px solid var(--vk-border-strong)` + 纯中性半透明遮罩分离前景。

---

## 3. Typography Rules & Type Scale（编辑衬线 + 功能无衬线严格二分）

排版是新闻纸大报气质的核心支柱。**Modan Visual** 严格执行**编辑内容与界面控件（UI Chrome）的字体二分制度**，严禁混用。

### 3.1 字体栈与职责边界（严禁混用）

| 字体角色 | CSS Token | 字体栈定义 | 字重范围 | 严格职责边界 |
| :--- | :--- | :--- | :---: | :--- |
| **编辑衬线体（Editorial Serif）** | `--vk-font-serif` | `'Plantin', 'Source Serif 4', 'Source Serif Pro', 'Spectral', 'Playfair Display', "Songti SC", "Noto Serif SC", Georgia, serif` | `400`, `700` | **承担全部编辑内容**：`MODAN VISUAL` 刊头、全部文章/案例/SOP 标题、Markdown 正文、卡片标题、创作者署名、竖线主导航与 `13px` 大写宽字距眉标（Eyebrow）。 |
| **功能无衬线体（UI Sans）** | `--vk-font-sans` | `'Helvetica Neue', 'Inter', Helvetica, Arial, "PingFang SC", "Noto Sans SC", sans-serif` | `400`, `700` | **仅用于 UI Chrome**：顶部工具栏链接、信号黄主按钮文案、搜索输入、图标旁小标签、语言（`EN / 中`）与主题切换。**严禁用于文章正文或编辑标题**。 |
| **技术等宽体（Technical Mono）** | `--vk-font-mono` | `'JetBrains Mono', ui-monospace, monospace` | `400`, `500` | **仅用于技术数据**：`content/03-parameters-recipes/` 的 JSON 调色配方、Shader 公式、文档唯一 `id`（如 `TH-COL-001`）与色彩 Hex/RGB 数值（配合 `font-variant-numeric: tabular-nums`）。 |

### 3.2 完整字阶表（Type Scale）

| Role | Font Family | Size | Weight | Line Height | Letter Spacing | CSS Token | 典型应用场景 |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `caption` / Eyebrow | Serif / UI Sans | `13px` | `400` / `700` | `1.2` | `0.65px` (`0.05em–0.075em`) | `--vk-text-caption` | 分类眉标（`CASE STUDY`）、主导航栏项、顶栏工具链、阅读时长与元数据 |
| `body` | Editorial Serif | `16px` | `400` | `1.38` | `0.16px` (`0.01em`) | `--vk-text-body` | 文章摘要（Deck）、Markdown 编辑正文、卡片说明、创作者姓名（`700`） |
| `subheading` | Editorial Serif | `18px` | `400` / `700` | `1.3` | `0.18px` (`0.01em`) | `--vk-text-subheading` | 正文 `<h3>` 小节标题、侧栏分组标题、配方参数组名 |
| `heading-sm` | Editorial Serif | `20px` | `400` | `1.25` | `-0.4px` (`-0.02em`) | `--vk-text-heading-sm` | 中栏次级文章/SOP 卡片标题、大师专栏拆解标题、4 列专题卡标题 |
| `heading` | Editorial Serif | `24px` | `400` | `1.2` | `-0.48px` (`-0.02em`) | `--vk-text-heading` | 区块主标题、Markdown `<h2>` 章节标题、窄屏头条标题 |
| `heading-lg` | Editorial Serif | `28px` | `400` | `1.2` | `-0.56px` (`-0.02em`) | `--vk-text-heading-lg` | 桌面端左栏头条案例/文章标题（Lead Article Title） |
| `heading-xl` | Editorial Serif | `32px` | `400` | `1.15` | `-0.64px` (`-0.02em`) | `--vk-text-heading-xl` | 独立文章详情页 Frontmatter `title` 主标题、专题页大标题 |
| `display` (Masthead) | Editorial Serif | `40px` | `700` | `1.0` | `-0.8px` (`-0.02em`) | `--vk-text-display` | 顶部居中期刊报头 `MODAN VISUAL` |

### 3.3 排印约束（Typography Constraints）

1. **三段式字距律**：
   - **大标题（`20px–40px`）**：统一采用 `-0.02em` 负字距收紧，呈现经典铅印大报标题的凝练张力；
   - **正文与 UI Chrome（`16px–18px` 及无衬线控件）**：统一采用 `+0.01em` 微正字距；
   - **眉标与大写导览（`13px` Eyebrow / Primary Nav）**：采用 `+0.05em ~ +0.075em` 宽字距配 `text-transform: uppercase`。
2. **左对齐铁律**：所有文章、案例、SOP 与卡片标题**必须左对齐**（仅报头 `MODAN VISUAL` 与大师专栏圆形头像卡除外），保持严格大报栏线垂直基准。
3. **长文阅读行高微调**：在列表/卡片摘要中严格使用 `1.38` 紧凑大报行高；进入 `.vk-prose` 独立长文阅读区时，允许针对中文长段落适度舒展至 `1.65`，兼顾印刷质感与长篇阅读舒适度。

---

## 4. Tokens — Spacing, Shapes & Layout Grid（间距、圆角与网格令牌）

### 4.1 间距系统（`4px` Base · Compact Density）

全站以 `4px` 为最小节奏单元，整体密度为 **Compact（紧凑结构化）**，严格从以下 10 档刻度取值：

| 级别 | 值 | CSS Token | 典型用途 |
| :--- | :---: | :--- | :--- |
| `1` | `4px` | `--vk-space-1` | 图标与紧邻标签间距、行内微调 |
| `2` | `8px` | `--vk-space-2` | `element-gap`：眉标 → 标题 → 摘要 → 元数据之间的标准垂直间距、顶栏按钮垂直内边距 |
| `3` | `12px` | `--vk-space-3` | 紧凑列表项间距、输入框内边距、嵌入态卡片内边距 |
| `4` | `16px` | `--vk-space-4` | `card-padding`、4 列专题行槽宽（Gutter）、顶栏按钮水平内边距、移动端页面水平边距 |
| `5` | `20px` | `--vk-space-5` | 三栏编辑网格栏间距、栏线两侧呼吸内距 |
| `6` | `24px` | `--vk-space-6` | 报头上下内距、侧栏内部区块间隔、桌面端页面水平内边距 |
| `8` | `32px` | `--vk-space-8` | 子板块间距、`embedded` 模式下的 `section-gap` |
| `10` | `40px` | `--vk-space-10` | 详情页章节间距、页脚上下内距 |
| `20` | `80px` | `--vk-space-20` | `standalone` 模式标准 `section-gap`（大报各专题横带之间的留白） |
| `54` | `216px` | `--vk-space-54` | 宽屏特辑页首部/尾部戏剧化留白上限（按需使用，不用于常规流） |

### 4.2 布局常量（Layout Constants）

| 常量 | Standalone 默认值 | Embedded 紧凑值 | CSS Token |
| :--- | :---: | :---: | :--- |
| 页面最大宽度 | `1200px` | `100%` | `--vk-page-max-width` |
| 大分区垂直间距 | `80px` | `32px` | `--vk-section-gap` |
| 卡片内边距 | `16px` | `12px` | `--vk-card-padding` |
| 卡片内元素间距 | `8px` | `6px` | `--vk-element-gap` |
| 网格列槽宽 | `16px` / `20px` | `12px` | `--vk-grid-gutter` |
| 粘性工具栏高度 | `44px` | `40px` | `--vk-utility-bar-h` |

### 4.3 圆角约束（Border Radius Ceiling）

| 形态 | 值 | CSS Token | 允许使用范围 |
| :--- | :---: | :--- | :--- |
| **绝对直角（Sharp）** | `0px` | `--vk-radius-none` | 顶部工具栏、主导航栏、所有分类标签、所有按钮（含信号黄主按钮）、主编辑文章卡、中栏 SOP 卡、右侧 `MODAN STUDIO` 常驻工具卡、分割线、输入框、弹窗面板 |
| **上限圆角（Card Cap）** | `8px` | `--vk-radius-card` | **仅允许**用于指定的独立图片容器卡片（如 4 列 Hero 视觉专题行的图片容器）。全站**严禁出现 `> 8px` 的矩形圆角** |
| **正圆（Full Circle）** | `9999px` | `--vk-radius-full` | 仅限大师专栏圆形头像与 `24px` 直径的信号黄工具/配方关联圆形角标 |

---

## 5. Components（组件规范 — 映射至 `Modan Visual` 业务）

### 5.1 Utility Bar（顶部粘性工具栏）

- **表面与边界**：`position: sticky; top: 0; z-index: 40;`，背景 `var(--vk-bg-surface)`（亮色 `#ffffff` / 暗色 `#1a1a1a`），底边 `1px solid var(--vk-border-default)`，**零阴影**，高度 `44px`（嵌入态 `40px`）。
- **字体**：严格使用 UI 无衬线体 `var(--vk-font-sans)`、`13px`、`font-weight: 700`、`letter-spacing: 0.01em`。
- **结构排布**：
  - **左侧轻入口**：无底色纯文本快捷链（`ARCHIVE` / `RECIPES` / `TOOLS`），`#000000` 文字（暗色 `#f2f0e6`），Hover 下划线 `1px`。
  - **右侧控制组**：极简检索入口（`1px` 细线图标或行内搜索触发）、语言切换（`EN / 中`）、亮/暗模式切换，以及**全站唯一的信号黄直角主按钮**：
    - 背景 `var(--vk-accent-signal)`（`#ffc500`）、文字 `#000000`、`border-radius: 0px`、`padding: 8px 16px`、`border: none`、`box-shadow: none`；
    - 文案示例：`STUDIO` 或 `LAUNCH TOOLS`（点击进入工具箱或呼出常驻工具面板）；
    - Hover 态仅做克制明度收紧（`#eab500`）或底线聚焦，严禁添加阴影与缩放。

### 5.2 Wordmark Masthead（居中期刊报头）

- **表面与边界**：坐落于主画布 `var(--vk-bg-base)`（`#fdfcf3`）上，无独立边框与底色；仅在 `mode="standalone"` 展示（`mode="embedded"` 下自动隐藏）。
- **居中刊头**：`MODAN VISUAL` 使用编辑衬线体 `var(--vk-font-serif)`、`40px`（`--vk-text-display`）、`font-weight: 700`、`line-height: 1.0`、`letter-spacing: -0.02em`、`color: var(--vk-text-primary)`。
- **左右对称小标（可选按需呈现）**：
  - 左侧：极简收录索引期号（如 `INDEX · 34 NOTES`）或当前期精选胶片色卡微缩条；
  - 右侧：极简单线取景框视觉徽标（`#000000` 细线）与一行 `13px` 衬线副标语（如 `PHOTOGRAPHY AESTHETICS & COLOR ENGINEERING`）。

### 5.3 Primary Section Nav（竖线分隔主导航）

- **模块映射**：直接对应 `content/` 7 大核心模块：
  ```text
  THEORY | AESTHETICS | RECIPES | DIAGNOSIS | ENGINEERING | CASES | GEAR
  ```
  （中文语境下对应：`基础理论 | 风格美学 | 参数配方 | 诊断 SOP | 工程交付 | 经典案例 | 器材硬件`）
- **排版与边界**：编辑衬线体 `var(--vk-font-serif)`、`13px`、`font-weight: 400`、大写、`letter-spacing: 0.075em`、`color: var(--vk-text-primary)`；各模块间以 `|` 竖线（`var(--vk-border-default)`）分隔；导航栏上下各一条 `1px solid var(--vk-border-default)`（顶线或底线可加强为 `1px solid var(--vk-text-primary)` 以强化报头收束感），无背景填充、无胶囊边框。
- **激活态**：当前模块文字切换为 `font-weight: 700` 并配底部 `2px solid var(--vk-text-primary)` 印刷下划线（不使用信号黄铺底）。

### 5.4 Lead Article / Case Card（左栏头条卡片）

- **容器**：直接坐落在 `#fdfcf3` 新闻纸主画布上，**无外框、无独立背景、无圆角、无阴影**。
- **内容堆叠（严格左对齐，`8px` 间距）**：
  1. **眉标（Eyebrow）**：`13px` 衬线 `400` 大写、`letter-spacing: 0.06em`、`color: var(--vk-text-primary)`（如 `CASE STUDY · CINEMA` 或 `THEORY · COLOR`）；
  2. **头条标题**：`24px–28px` 衬线 `400`、`line-height: 1.20`、`letter-spacing: -0.56px`、`color: var(--vk-text-primary)`；
  3. **摘要（Deck）**：`16px` 衬线 `400`、`line-height: 1.38`、`color: var(--vk-text-secondary)`（`#6e6e6e`），限制 2–3 行；
  4. **元数据行**：`13px` 衬线 `400`、`color: var(--vk-text-muted)`（`#b3b3b3`），展示文档唯一 `id`（等宽体）、阅读时长或关联配方计数；
  5. **视觉主图 / 校色条**：下方紧贴满幅无遮罩摄影静帧或 `dominant_palette` 色卡条（涉及校色对比时外衬 `var(--vk-canvas-proof)` 中性灰框），直角 `0px`。

### 5.5 Secondary Article / SOP Card（中栏次级卡片）

- **容器**：用于 3 列网格中栏的垂直叠列（如画面诊断 SOP、调色配方拆解、器材原理条目）；无底色无圆角，相邻卡片以水平 `1px solid var(--vk-border-default)` 栏线分隔，与左右相邻列以垂直 `1px solid var(--vk-border-default)` 栏线分隔。
- **内容堆叠（`element-gap: 8px`）**：
  1. 上方方形（`1:1`）或横幅（`16:10` / `3:2`）无遮罩摄影样片/原理插画；
  2. `13px` 大写衬线眉标（如 `DIAGNOSIS SOP` / `STYLE DNA`）；
  3. `20px` 衬线 `400` 左对齐标题（`line-height: 1.25`、`letter-spacing: -0.4px`）；
  4. `13px` `#b3b3b3` 元数据行。

### 5.6 Master / Creator Spotlight Card（大师/专栏卡片）

- **场景**：用于 `06-case-studies` 摄影大师/导演视觉风格专栏，或特定胶片/色彩学派专题导览。
- **样式**：
  - 居中排布，左右两侧以 `1px solid var(--vk-border-default)` 竖线分隔；
  - 顶部居中圆形头像/视觉徽章（`border-radius: 9999px`、底色 `var(--vk-bg-recessed)` `#e7e7e7` 或 `var(--vk-bg-featured)` `#fdfbe4`）；
  - `16px` 衬线 `700` 创作者/学派姓名（`color: var(--vk-text-primary)`）；
  - `20px` 衬线 `400` 拆解主题标题；
  - 底部 `13px` `#b3b3b3` 分类与时期标签（如 `CINEMA · 2.39:1`）。

### 5.7 Persistent Workbench Sidebar Card（右侧常驻工具/配方卡）

- **定位**：位于桌面端 3 列大报网格的右侧栏，作为 `Modan Visual` 从知识阅读直达交互工具与标准配方的常驻工作台入口。
- **结构与配色**：
  - **顶条 Header**：全宽 `#000000` 纯黑实底条，`padding: 10px 16px`，内嵌 `#ffffff` 反白追踪大写衬线标题（如 `MODAN STUDIO`、`13px`、`font-weight: 700`、`letter-spacing: 0.08em`）；
  - **正文 Surface**：`background: var(--vk-bg-featured)`（亮色 `#fdfbe4` Margin White / 暗色 `#21201a`），`border-radius: 0px`，左侧 `1px solid var(--vk-border-default)` 分栏线，内边距 `16px`；
  - **主启动条**：`#000000` 黑底 + `#ffffff` 无衬线文字（`13px / 700`），左侧配一枚 `#ffc500` 信号黄极简工具图标（如 `OPEN WORKBENCH`）；
  - **清单区**：读取 `src/tools/registry.ts` 中已注册工具清单（`TOOL_REGISTRY`）与高频标准 JSON 配方，以 `1px solid var(--vk-border-default)` 横线分隔的紧凑条目列表呈现，支持点击直达全屏工具或当前文档关联预设。

### 5.8 4-Column Hero Feature Row（4 列满幅视觉专题行）

- **引出边界**：顶部由全宽 `1px solid var(--vk-border-default)` 分割线及可选的 `13px` 衬线大写区块眉标（如 `FEATURED RECIPES & VISUAL STUDIES`）引出。
- **网格**：桌面端 `grid-template-columns: repeat(4, minmax(0, 1fr))`，`gap: 16px`。
- **卡片形态**：
  - 上方为无遮罩满幅摄影样片或 5 段式调色色卡条（此处为全站唯一允许图片容器采用 `border-radius: 8px` 上限的场景，亦可保持 `0px` 直角）；
  - 下方严格遵循 `8px` 间距排布：`13px` 眉标 → `20px` 衬线 `400` 左对齐标题 → `13px` `#b3b3b3` 元数据。

### 5.9 Tool-Linked Indicator Badge & Editorial Illustration（工具关联角标与原理插画）

- **Tool-Linked Indicator Badge（工具/配方关联角标）**：
  - 当文档通过 `src/core/content-tool-bridge.ts`（`getToolsForDoc`）解析出已关联的 `linked_tools`，或存在 `linked_recipes` 时，在卡片样片右下角或右上角叠加一枚 **`24px × 24px` 圆形角标**；
  - 样式：`border-radius: 9999px`、`background: #ffc500`（Signal Yellow）、内部居中 `13px` 纯黑 `#000000` 线框图标（工具/调色滑块图标），**无阴影、无外描边**。
- **Editorial Illustration（原理示意图插画规范）**：
  - 当理论或 SOP 卡片包含光学/色彩/曝光原理示意图时，统一采用**平面几何印刷插画风格**：纯黑 `#000000` 几何细线 + `#ffc500` 信号黄核心高亮填充 + `#64d5ff` 编辑蓝辅助点缀，底色透明直接透出纸面 `#fdfcf3` 或 `#fdfbe4`；严禁引入 3D 渲染、渐变发光或第四种彩色。

---

## 6. Layout, Imagery & Responsive / Embedded Behavior（布局、影像与响应式规范）

### 6.1 Desktop 大报骨架（`max-width: 1200px` 居中）

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Sticky Utility Bar (#ffffff | 1px #d9d9d9 bottom | [STUDIO] #ffc500 btn) │
├──────────────────────────────────────────────────────────────────────────┤
│                        MODAN VISUAL (40px Serif)                         │  ← #fdfcf3
├──────────────────────────────────────────────────────────────────────────┤
│  THEORY | AESTHETICS | RECIPES | DIAGNOSIS | ENGINEERING | CASES | GEAR  │  ← 1px rules
├───────────────────────────┬──────────────────────┬───────────────────────┤
│                           │  Secondary Card 01   │ [MODAN STUDIO] (#000) │
│   Lead Article / Case     │  ──────────────────  │  Margin White #fdfbe4 │
│   (28px Serif, Deck,      │  Secondary Card 02   │  ■ Launch Workbench   │
│    Full-Bleed Frame)      │  ──────────────────  │  ──────────────────   │
│                           │  Creator Spotlight   │  Tools & Recipes List │
├───────────────────────────┴──────────────────────┴───────────────────────┤
│                    1px solid #d9d9d9 Section Divider                     │
├──────────────────┬──────────────────┬──────────────────┬─────────────────┤
│  Feature Col 01  │  Feature Col 02  │  Feature Col 03  │  Feature Col 04 │
└──────────────────┴──────────────────┴──────────────────┴─────────────────┘
```

- **3 列主编辑网格比例建议**：`minmax(0, 1.55fr) minmax(0, 1fr) 300px`（左栏头条最宽、中栏次级叠列、右栏固定宽常驻 `MODAN STUDIO` 工具卡），列间以 `1px solid var(--vk-border-default)` 竖线配合 `20px` 内距分隔。
- **详情阅读页骨架**：左侧保留 `240px` 极简栏线目录树（`1px solid var(--vk-border-default)` 右边界），右侧正文区收敛在 `max-width: 720px` 居中排版，使用编辑衬线体呈现 Frontmatter `title`（`32px`）与 Markdown 正文（`16px`），关联的 `linked_recipes` 与 `linked_tools` 在页眉或右侧边栏以印刷细线块呈现。

### 6.2 Imagery（纪实与编辑摄影原则）

- **真实无遮罩**：摄影样片、电影拉片静帧与胶片对比图直接满幅贴合网格单元格，**禁止**在图片上叠加文字暗角渐变（Scrim Overlay）、强加装饰滤镜或花哨边框。
- **原始画幅尊重**：保留摄影与电影原生画幅比例（`3:2`、`16:9`、`4:3`、`2.39:1`），仅在 4 列专题行与中栏次级缩略图中使用统一裁切比例以维持大报网格齐整。
- **防偏色隔离**：进入调色对比、色卡检视或 WebGL 预览时，样片必须置于 `var(--vk-canvas-proof)`（`#808080` / `#777777`）中性灰画布内。

### 6.3 Responsive & Embedded Behavior（响应式与微前端嵌入行为）

| 断点 / 模式 | 容器宽度 | 网格行为 | 导航与报头形态 |
| :--- | :--- | :--- | :--- |
| **Desktop** | `> 1024px` | 3 列大报主网格 + 4 列视觉专题行 | 完整 Sticky Utility Bar + 居中 `MODAN VISUAL` 报头 + 7 模块竖线主导航 |
| **Tablet** | `768px – 1024px` | 3 列收拢为 2 列（左栏头条 + 中栏次级；`MODAN STUDIO` 下沉为全宽横带）；4 列专题行收为 2 列 | 保留精简报头，主导航允许水平滚动 |
| **Mobile** | `≤ 767px` | 全站收拢为单列（`1fr`），以水平 `1px` 栏线分隔；区块间距收至 `40px`；标题适度缩放（`display: 28px`、`heading-lg: 22px`） | 紧凑顶栏（保留 `MODAN VISUAL` 简标 + 信号黄主按钮 + 菜单展开），触控热区 `≥ 44px × 44px` |
| **Micro-Frontend Embedded** | `data-vk-mode="embedded"`（宿主侧栏 `320px–480px`） | 强制单列大报流式布局；`section-gap` 收紧至 `32px`，`card-padding` 收至 `12px` | **隐藏居中期刊报头与宽幅多栏**；顶部保留 `40px` 精简工具条（模块切换 + 检索 + 信号黄快捷入口）；长文目录折叠为按需展开栏线抽屉；响应 `activeTopic` 静默定位文档，点击配方静默触发 `onApplyPreset` |

---

## 7. Do's, Don'ts & Signature Choices（四大标志性准则与红线）

### 7.1 Signature Choices（必须捍卫的 4 大标志）

1. **一色一钮（One Color, One Button）**：信号黄 `#ffc500` 是全站唯一的强彩色资产，极度克制地仅用于顶栏唯一主操作按钮、`MODAN STUDIO` 常驻工具栏标识、样片上的 `24px` 工具/配方关联圆形角标以及原理插画。
2. **衬线统领编辑内容（Serif Owns Editorial）**：所有标题、正文、摘要、眉标与主导航均使用编辑衬线体，依靠大小字阶与正负字距（大标题 `-0.02em` / 正文 `+0.01em` / 眉标 `+0.06em`）构筑层次；无衬线体严格限定于 UI Chrome。
3. **暖米新闻纸底色（Warm Newsprint Cream）**：页面默认主画布坚持 `#fdfcf3`，拒绝冷白 SaaS 风格；仅在照片校色、对比滑块与 WebGL 预览区切换至 0% 饱和度中性灰 `--vk-canvas-proof`。
4. **零阴影，全栏线（Zero Shadows, Pure Hairlines）**：全站无任何投影，完全依靠 4 级表面色阶（`#fdfcf3 → #ffffff → #fdfbe4 → #e7e7e7`）与 `1px solid #d9d9d9` 印刷栏线建立清晰结构。

### 7.2 Do（必须遵循）

- 在顶栏与文章区之间坚持编辑衬线与 UI 无衬线的清晰二分。
- 所有卡片与正文标题坚持左对齐（报头与圆形大师卡除外）。
- 所有样式与自定义属性严格挂载于 `.vk-root` 内，同时验证亮/暗双主题与 `standalone` / `embedded` 双模式。
- 涉及色彩评判与图像调色预览的容器，一律提供 `--vk-canvas-proof`（`#808080` / `#777777`）中性灰背板。

### 7.3 Don't（严格禁止）

- **严禁使用 `box-shadow` 或 `drop-shadow`**：包括按钮、卡片、弹窗、下拉菜单与悬浮态。
- **严禁引入第二套 UI 彩色强调色**：`#64d5ff` 仅限原理插画内部，严禁用于按钮、链接、徽章或边框；严禁引入渐变背景。
- **严禁正文或编辑标题使用无衬线体**：无衬线体只能用于工具栏与 UI Chrome。
- **严禁矩形圆角大于 `8px`**：所有导航、按钮、主编辑卡与侧栏卡必须保持 `0px` 直角，仅指定图片容器上限 `8px`。
- **严禁文章标题居中对齐**：头条与次级文章卡片标题必须严格左对齐。
- **严禁在顶栏以外滥放信号黄主按钮**：避免稀释全站“一色一钮”的视觉焦点。
- **严禁图标使用 `#000000` 和 `#ffc500` 之外的填充色**（暗色模式下主墨色对应 `#f2f0e6`）。
- **严禁污染全局 `:root`、`html` 或 `body`**：不得向宿主应用泄漏任何 CSS 变量或基础重置样式。

---

## 8. Agent Prompt Guide & Quick Start（可直接复用的工程代码与提示词）

### 8.1 Quick Color Reference（速查色卡）

```yaml
brand: "Modan Visual"
namespace: "visual-kit / .vk-root / --vk-*"
metaphor: "Quality Broadsheet on Cream Paper"
monochrome_rule: "Pure black ink + warm cream paper steps + 1px #d9d9d9 hairlines + ONE Signal Yellow (#ffc500)."

light_surfaces:
  level_0_base:     "#fdfcf3" # Newsprint Cream (page canvas)
  level_1_surface:  "#ffffff" # Broadsheet White (utility bar, elevated panels)
  level_2_featured: "#fdfbe4" # Margin White (MODAN STUDIO sidebar, spotlight)
  level_3_recessed: "#e7e7e7" # Pull Quote Gray (recessed panels, circular avatars)
  proofing_canvas:  "#808080" # 0% saturation neutral gray for photo/WebGL proofing

light_ink_and_rules:
  text_primary:     "#000000" # Folio Black
  border_strong:    "#211d1c" # Charcoal
  border_default:   "#d9d9d9" # Rule Gray (all 1px dividers)
  text_secondary:   "#6e6e6e" # Caption Gray (decks, metadata)
  text_muted:       "#b3b3b3" # Mute Gray (tertiary hints)

accents:
  signal_yellow:    "#ffc500" # ONLY UI accent (1 utility CTA, studio icon, 24px tool badge, illustration)
  desk_blue:        "#64d5ff" # Illustration-only accent (NEVER UI controls)

dark_mode_core:
  base: "#121212", surface: "#1a1a1a", featured: "#21201a", recessed: "#262626"
  text_primary: "#f2f0e6", text_secondary: "#9e9e9e", text_muted: "#6e6e6e"
  border_default: "#2e2e2e", signal_yellow: "#ffc500", proofing_canvas: "#777777"
```

### 8.2 Example Component Prompts（`Modan Visual` 组件提示词模板）

#### Prompt 1：头条案例拆解卡（Lead Case Study Card）
```markdown
依据 `./DESIGN.md` 为 Modan Visual 实现左栏头条案例拆解卡（LeadCaseCard），代码位于 `src/components/`：
- 坐落在 `var(--vk-bg-base)`（`#fdfcf3`）上，无边框、无独立底色、无圆角（`0px`）、无阴影。
- 严格左对齐，元素间距 `8px`（`var(--vk-space-2)`）：顶部 `13px` 大写衬线眉标（`CASE STUDY · CINEMA`，字距 `0.06em`）→ `28px` 衬线 `400` 标题（行高 `1.20`，字距 `-0.56px`）→ `16px` 衬线 `400` 摘要（`var(--vk-text-secondary)`，行高 `1.38`）→ `13px` 元数据行（`var(--vk-text-muted)`，含文档 `id` 与阅读时长）。
- 下方渲染满幅无遮罩拉片样片；若文章通过 `src/core/content-tool-bridge.ts` 命中了 `linked_tools` 或存在 `linked_recipes`，在样片右上角叠加 `24px` 直径 `#ffc500` 圆形黑标（无阴影）。
```

#### Prompt 2：顶部粘性工具栏与唯一信号黄主按钮（Sticky Utility Bar & Signal CTA）
```markdown
依据 `./DESIGN.md` 实现 `Modan Visual` 顶部粘性工具栏（UtilityBar）：
- 背景 `var(--vk-bg-surface)`（亮色 `#ffffff` / 暗色 `#1a1a1a`），底边 `1px solid var(--vk-border-default)`，高度 `44px`（`mode="embedded"` 下 `40px`），零阴影。
- 全栏使用 UI 无衬线体 `var(--vk-font-sans)` `13px / 700`（`+0.01em`）。左侧放 `ARCHIVE / RECIPES / TOOLS` 纯文本链；右侧放搜索入口、`EN / 中` 切换、亮暗切换与全站唯一的信号黄直角主按钮（`background: var(--vk-accent-signal)`、`color: #000000`、`border-radius: 0px`、`padding: 8px 16px`、文案 `STUDIO`）。
```

#### Prompt 3：右侧 `MODAN STUDIO` 常驻工具与配方侧栏卡（Persistent Workbench Sidebar）
```markdown
依据 `./DESIGN.md` 实现右侧常驻工作台侧栏卡（StudioSidebarCard）：
- 容器 `border-radius: 0px`、`box-shadow: none`，左侧 `1px solid var(--vk-border-default)` 分栏线。
- 顶部为 `#000000` 纯黑实底条，内嵌 `#ffffff` 反白追踪大写衬线标题 `MODAN STUDIO`（`13px / 700 / 0.08em`）。
- 正文区使用 `var(--vk-bg-featured)`（亮色 `#fdfbe4` / 暗色 `#21201a`），内边距 `16px`；顶部提供一条 `#000000` 黑底 `#ffffff` 无衬线字（配 `#ffc500` 信号黄图标）的 `LAUNCH WORKBENCH` 启动条；下方读取 `src/tools/registry.ts` 的 `TOOL_REGISTRY` 与高频标准 JSON 配方，以 `1px solid var(--vk-border-default)` 横线分隔的紧凑列表展示。
```

#### Prompt 4：中栏排障 SOP 次级卡片（Secondary SOP Card）
```markdown
依据 `./DESIGN.md` 实现 3 列编辑网格中栏的 SOP 次级卡片（SecondarySopCard）：
- 无底色、无外框、无阴影、`0px` 圆角；相邻卡片之间仅使用 `1px solid var(--vk-border-default)` 水平栏线分隔。
- 顶部呈现 `16:10` 无遮罩样片或原理插画，下方以 `8px` 间距左对齐排布：`13px` 衬线大写眉标（`DIAGNOSIS SOP`）→ `20px` 衬线 `400` 标题（行高 `1.25`，字距 `-0.4px`）→ `13px` `var(--vk-text-muted)` 元数据（文档 `id` 与核心标签）。
```

#### Prompt 5：光学/色彩原理印刷插画块（Editorial Theory Illustration）
```markdown
依据 `./DESIGN.md` 为 `01-theory-foundation` 文档卡片生成扁平几何印刷风格 SVG 原理插画（如曝光三角、色温轴或景深锥体）：
- 画布背景透明（直接透出 `#fdfcf3` 或 `#fdfbe4` 纸面），仅允许使用三种颜色：`#000000` 几何细线（`stroke-width: 1.5`）、`#ffc500` 信号黄核心高亮填充、`#64d5ff` 编辑蓝辅助标注填充。
- 禁止渐变、阴影、光晕与任何其他色相；文字标注使用衬线体或等宽数字。
```

### 8.3 CSS Custom Properties（`.vk-root` 作用域版，对应 `src/styles/tokens.css`）

> 所有令牌严格收敛在 `.vk-root` 作用域内，绝不写入全局 `:root`。

```css
/* src/styles/tokens.css */
.vk-root,
.vk-root[data-vk-theme="light"] {
  /* Raw Palette Primitives */
  --vk-newsprint-cream: #fdfcf3;
  --vk-broadsheet-white: #ffffff;
  --vk-margin-white: #fdfbe4;
  --vk-pull-quote-gray: #e7e7e7;
  --vk-folio-black: #000000;
  --vk-charcoal: #211d1c;
  --vk-rule-gray: #d9d9d9;
  --vk-caption-gray: #6e6e6e;
  --vk-mute-gray: #b3b3b3;
  --vk-signal-yellow: #ffc500;
  --vk-desk-blue: #64d5ff;

  /* Semantic Surfaces (4-Level Zero-Shadow Hierarchy) */
  --vk-bg-base: var(--vk-newsprint-cream);
  --vk-bg-surface: var(--vk-broadsheet-white);
  --vk-bg-featured: var(--vk-margin-white);
  --vk-bg-recessed: var(--vk-pull-quote-gray);
  --vk-bg-inverse: var(--vk-folio-black);

  /* Semantic Ink & Rules */
  --vk-text-primary: var(--vk-folio-black);
  --vk-text-secondary: var(--vk-caption-gray);
  --vk-text-muted: var(--vk-mute-gray);
  --vk-text-inverse: var(--vk-broadsheet-white);
  --vk-border-default: var(--vk-rule-gray);
  --vk-border-strong: var(--vk-charcoal);

  /* Scarcity Accents & Proofing Canvas */
  --vk-accent-signal: var(--vk-signal-yellow);
  --vk-accent-signal-hover: #eab500;
  --vk-accent-signal-ink: #000000;
  --vk-accent-illustration: var(--vk-desk-blue);
  --vk-canvas-proof: #808080;

  /* Functional Status (Low-Noise Print Tones) */
  --vk-status-success: #1e6b48;
  --vk-status-warning: #9a6008;
  --vk-status-danger: #b82e2e;

  /* Strict Font Separation */
  --vk-font-serif: "Plantin", "Source Serif 4", "Source Serif Pro", "Spectral",
    "Playfair Display", "Songti SC", "Noto Serif SC", Georgia, serif;
  --vk-font-sans: "Helvetica Neue", "Inter", Helvetica, Arial, "PingFang SC",
    "Noto Sans SC", sans-serif;
  --vk-font-mono: "JetBrains Mono", ui-monospace, monospace;

  /* Type Scale */
  --vk-text-caption: 13px;
  --vk-text-body: 16px;
  --vk-text-subheading: 18px;
  --vk-text-heading-sm: 20px;
  --vk-text-heading: 24px;
  --vk-text-heading-lg: 28px;
  --vk-text-heading-xl: 32px;
  --vk-text-display: 40px;

  /* Line Heights & Tracking */
  --vk-leading-display: 1;
  --vk-leading-heading-xl: 1.15;
  --vk-leading-heading: 1.2;
  --vk-leading-heading-sm: 1.25;
  --vk-leading-subheading: 1.3;
  --vk-leading-body: 1.38;
  --vk-leading-prose: 1.65;
  --vk-leading-caption: 1.2;

  --vk-tracking-display: -0.02em;
  --vk-tracking-body: 0.01em;
  --vk-tracking-caption: 0.06em;
  --vk-tracking-nav: 0.075em;

  /* 4px Compact Spacing Scale */
  --vk-space-1: 4px;
  --vk-space-2: 8px;
  --vk-space-3: 12px;
  --vk-space-4: 16px;
  --vk-space-5: 20px;
  --vk-space-6: 24px;
  --vk-space-8: 32px;
  --vk-space-10: 40px;
  --vk-space-20: 80px;
  --vk-space-54: 216px;

  /* Layout & Shape Constants */
  --vk-page-max-width: 1200px;
  --vk-section-gap: var(--vk-space-20);
  --vk-card-padding: var(--vk-space-4);
  --vk-element-gap: var(--vk-space-2);
  --vk-grid-gutter: var(--vk-space-4);
  --vk-utility-bar-h: 44px;

  --vk-radius-none: 0px;
  --vk-radius-card: 8px;
  --vk-radius-full: 9999px;
  --vk-shadow-none: none;

  color-scheme: light;
}

/* Dark Mode Override (0% Saturation Neutral Base for Grading & Dark Hosts) */
.vk-root[data-vk-theme="dark"] {
  --vk-bg-base: #121212;
  --vk-bg-surface: #1a1a1a;
  --vk-bg-featured: #21201a;
  --vk-bg-recessed: #262626;
  --vk-bg-inverse: #000000;

  --vk-text-primary: #f2f0e6;
  --vk-text-secondary: #9e9e9e;
  --vk-text-muted: #6e6e6e;
  --vk-text-inverse: #ffffff;
  --vk-border-default: #2e2e2e;
  --vk-border-strong: #4a4a4a;

  --vk-accent-signal: #ffc500;
  --vk-accent-signal-hover: #ffd133;
  --vk-accent-signal-ink: #000000;
  --vk-accent-illustration: #64d5ff;
  --vk-canvas-proof: #777777;

  --vk-status-success: #4fb384;
  --vk-status-warning: #e0a243;
  --vk-status-danger: #e66a6a;

  color-scheme: dark;
}

/* Embedded Micro-Frontend Mode Override (Narrow Host Sidebars 320px–480px) */
.vk-root[data-vk-mode="embedded"] {
  --vk-page-max-width: 100%;
  --vk-section-gap: var(--vk-space-8);
  --vk-card-padding: var(--vk-space-3);
  --vk-element-gap: 6px;
  --vk-grid-gutter: var(--vk-space-3);
  --vk-utility-bar-h: 40px;

  --vk-text-heading-lg: 22px;
  --vk-text-heading-xl: 24px;
  --vk-text-display: 26px;
}
```

### 8.4 Tailwind v4 `@theme inline` 映射（对应 `src/index.css`）

> 使用 Tailwind v4 `@theme inline` 将工具类直接绑定至 `.vk-root` 内定义的 `--vk-*` 自定义属性，既支持 `bg-vk-base`、`text-vk-primary`、`font-vk-serif` 等原生类名，又避免 Tailwind 向宿主 `:root` 注入默认令牌值。

```css
/* src/index.css */
@import "tailwindcss";
@import "./styles/tokens.css";

@theme inline {
  /* Colors mapped to .vk-root scoped custom properties */
  --color-vk-base: var(--vk-bg-base);
  --color-vk-surface: var(--vk-bg-surface);
  --color-vk-featured: var(--vk-bg-featured);
  --color-vk-recessed: var(--vk-bg-recessed);
  --color-vk-inverse: var(--vk-bg-inverse);

  --color-vk-ink: var(--vk-text-primary);
  --color-vk-caption: var(--vk-text-secondary);
  --color-vk-muted: var(--vk-text-muted);
  --color-vk-rule: var(--vk-border-default);
  --color-vk-charcoal: var(--vk-border-strong);

  --color-vk-signal: var(--vk-accent-signal);
  --color-vk-signal-ink: var(--vk-accent-signal-ink);
  --color-vk-desk-blue: var(--vk-accent-illustration);
  --color-vk-proof: var(--vk-canvas-proof);

  /* Strict Font Families */
  --font-vk-serif: var(--vk-font-serif);
  --font-vk-sans: var(--vk-font-sans);
  --font-vk-mono: var(--vk-font-mono);

  /* Type Scale */
  --text-vk-caption: var(--vk-text-caption);
  --text-vk-body: var(--vk-text-body);
  --text-vk-subheading: var(--vk-text-subheading);
  --text-vk-heading-sm: var(--vk-text-heading-sm);
  --text-vk-heading: var(--vk-text-heading);
  --text-vk-heading-lg: var(--vk-text-heading-lg);
  --text-vk-heading-xl: var(--vk-text-heading-xl);
  --text-vk-display: var(--vk-text-display);

  /* Radius Ceiling (0px Sharp / 8px Max Card) */
  --radius-vk-none: var(--vk-radius-none);
  --radius-vk-card: var(--vk-radius-card);
  --radius-vk-full: var(--vk-radius-full);
}
```
