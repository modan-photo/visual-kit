# Modan Visual Design System (`DESIGN.md`)

> **版本定位**：本文档是 **Modan Visual**（摄影美学知识库与后期调色工具箱）的唯一视觉与交互设计规范。
>
> **品牌与技术命名边界**：
> - **对外品牌名称**：全站面向用户的界面标识、浏览器标题、页脚署名及中英文文案统一使用 **`Modan Visual`**（不强行音译；窄屏或微前端嵌入式侧栏下可收敛为极简取景框图标 + `MV` 简写，并保留 `aria-label="Modan Visual"`）。
> - **底层技术命名**：代码仓库与包名（`visual-kit`）、CSS 作用域与令牌前缀（`.vk-root`、`--vk-*`、`data-vk-theme`、`data-vk-mode`）、微前端 Custom Element（`<visual-kit-app>`）、事件名（`vk-apply-preset`、`vk-topic-change`）及 TypeScript 契约接口（`VisualKitProps`）保持不变，以确保宿主集成稳定性。
>
> **核心融合原则**：
> - **配色与隔离底座**：100% 保留原有的 **青蓝色阶（Cyan-Teal Brand Scale）+ 0% 饱和度纯中性灰防偏色系统 + 亮/暗双模式 + 微前端 `.vk-root` 作用域隔离**。
> - **视觉气质与排版语言**：全面对齐 **ARTS&SCIENCE** 的画廊式极简设计语言——衬线标题主导、字重上限 `500`、零阴影扁平层级、近乎无按钮的文本链接 UI（Buttonless UI）、大留白与阅读呼吸感。

---

## 1. Visual Theme & Atmosphere（视觉主题与氛围）

### 设计理念：画廊般的静谧感（Gallery-like Tranquility）

**Modan Visual** 服务于摄影美学研究、胶片风格拆解、电影拉片与后期调色工程。界面本身不应成为视觉噪音，而应像一座光影克制、墙面纯净的当代摄影画廊：

- **内容主角化**：让摄影样片、胶片对比图、色卡与视觉原理图成为页面的绝对焦点，UI 控件与导航退居幕后，不与画面争抢注意力。
- **零干扰校色环境**：所有背景、文字与分割线均采用 0% 饱和度纯中性灰（`R = G = B`），避免冷灰或暖灰带来的同时对比效应（Simultaneous Contrast），确保摄影师与调色师在查阅案例或使用后期工具时不产生偏色误判。
- **信息密度与按需披露（Progressive Disclosure）**：首屏与阅读区保持极低视觉噪点；Frontmatter 技术元数据（如 `id`、`feature_potential`、`tags`）、JSON 配方明细与工具调节参数面板默认收敛，仅在用户主动悬停、展开或进入对应视图时按需披露。

### 气质关键词

`画廊感` · `静谧` · `克制` · `衬线格调` · `极简扁平` · `零干扰校色`

### 双运行模式适配

**Modan Visual** 通过 `.vk-root[data-vk-mode="..."]` 原生支持两种形态，共享同一套色彩、排版与无阴影原则，仅在空间节奏上差异化缩放：

| 运行模式 | 属性标记 | 典型场景 | 空间策略 |
| :--- | :--- | :--- | :--- |
| **独立站点模式** | `data-vk-mode="standalone"` | 知识库阅读、案例画廊浏览、独立工具页 | 保留 ARTS&SCIENCE 式大留白画廊节奏（`XL: 80px` 区块呼吸感、宽幅样片呈现） |
| **微前端嵌入模式** | `data-vk-mode="embedded"` | 宿主调色/修图应用侧边栏面板（`320px–480px`） | 按比例收紧内外间距与标题尺度，折叠次要装饰留白，确保窄栏阅读与一键回传预设流畅 |

---

## 2. Color Palette & Roles（色彩体系与角色）

> **作用域铁律（微前端安全红线）**：
> 所有 CSS Custom Properties **必须严格收敛在 `.vk-root` 及 `.vk-root[data-vk-theme="light" | "dark"]` 作用域内**（并配合 Shadow DOM 隔离），**严禁向宿主全局 `:root`、`html` 或 `body` 写入任何变量或重置样式**。

### 2.1 Brand Primitives（原有青蓝色阶）

完整保留 **Modan Visual**（`vk-` 命名空间）品牌青蓝色阶（Cyan-Teal）：

| Token | Hex | 角色定位 |
| :--- | :--- | :--- |
| `--vk-brand-50` | `#f1fafa` | 亮色模式极浅激活底色（如激活态 Pill Filter） |
| `--vk-brand-100` | `#dbf2f2` | 亮色模式轻度交互悬停底 |
| `--vk-brand-200` | `#bbe5e6` | 亮色模式极细激活指示线 / 下划线 |
| `--vk-brand-300` | `#85ced1` | 暗色模式交互悬停文字 / 锚点 |
| `--vk-brand-400` | `#56b4ba` | 暗色模式主交互色（`--vk-primary`） |
| `--vk-brand-500` | `#3b989f` | 品牌中阶基准色（图表 / 色标锚点） |
| `--vk-brand-600` | `#337d87` | 亮色模式主交互色（`--vk-primary`） |
| `--vk-brand-700` | `#2f666f` | 亮色模式交互悬停文字（`--vk-primary-hover`） |
| `--vk-brand-800` | `#2e555c` | 暗色模式极细激活指示线 / 边框 |
| `--vk-brand-900` | `#2a484f` | 暗色模式次级交互悬停底 |
| `--vk-brand-950` | `#172f35` | 暗色模式极浅激活底色（如激活态 Pill Filter） |

**克制使用原则**：
呼应画廊极简风格，青蓝色在页面中占比应极低，**仅允许用于**：
1. 激活态或悬停态的纯文本链接（`--vk-primary-text` / `--vk-primary-hover`）；
2. `1px` 极细指示线、当前目录/路由高亮与激活态 Pill Filter 的极浅底色；
3. 后期工具面板中的滑块进度、焦点轮廓（`focus-visible`）及关键交互锚点。

**严禁**使用青蓝色进行大面积背景铺色、通栏 Banner 填充或高饱和实心 CTA 按钮。

### 2.2 Pure Achromatic Neutrals（0% 饱和度纯中性灰，摄影防偏色）

所有中性色严格保持 `R = G = B`（HSL 饱和度严格为 `0%`），严禁混入 Tailwind `slate` / `zinc` / `stone` 等带冷暖色偏的灰阶。

| 语义角色 | CSS Token | 亮色模式（默认，知识库阅读） | 暗色模式（WebGL 调色预览 / 宿主侧栏） | 使用场景 |
| :--- | :--- | :--- | :--- | :--- |
| 主背景 | `--vk-bg-base` | `#ffffff` | `#111111` | 页面主画布、阅读区底色 |
| 次级表面 | `--vk-bg-surface` | `#f8f8f8` | `#171717` | 区块交替背景、代码块、引用块、表头 |
| 浮层表面 | `--vk-bg-elevated` | `#ffffff` | `#1e1e1e` | 弹窗面板、下拉列表、轻提示（配合 1px 边框，无阴影） |
| 主文字 | `--vk-text-primary` | `#171717` | `#ededed` | 标题、正文、条目名称 |
| 次文字 | `--vk-text-secondary` | `#525252` | `#a3a3a3` | 摘要、导航默认态、副标题、引用文字 |
| 弱文字 | `--vk-text-muted` | `#737373` | `#737373` | 分类元数据、时间戳、禁用说明、占位符 |
| 默认边框 | `--vk-border-default` | `#e5e5e5` | `#262626` | 1px 极细分割线、表格线、浮层轮廓 |
| 强调边框 | `--vk-border-strong` | `#d4d4d4` | `#3a3a3a` | 输入框聚焦前轮廓、暗色浮层分隔 |
| 主交互色 | `--vk-primary` | `#337d87` (`600`) | `#56b4ba` (`400`) | 链接、激活态指示线、工具交互锚点 |
| 主交互悬停 | `--vk-primary-hover` | `#2f666f` (`700`) | `#85ced1` (`300`) | 文本链接与工具锚点 Hover 态 |
| 主交互极浅底 | `--vk-primary-subtle` | `#f1fafa` (`50`) | `#172f35` (`950`) | 激活态 Pill Filter 底色、当前目录轻高亮 |
| 主交互文字 | `--vk-primary-text` | `#337d87` (`600`) | `#56b4ba` (`400`) | 激活态导航、激活态 Pill 文字、交互链接 |
| 检视中性灰 | `--vk-canvas-proof` | `#808080` | `#777777` | 摄影样片/调色对比图的 18%/中灰校色画布底衬 |

### 2.3 低噪点功能状态色

状态色采用低饱和、克制明度的摄影暗房/印刷色阶，仅用于表单校验、诊断 SOP 标记或预设导入状态提示：

| 状态语义 | CSS Token | 亮色模式（Light） | 暗色模式（Dark） | 典型场景 |
| :--- | :--- | :--- | :--- | :--- |
| Success | `--vk-status-success` | `#2e7d5b` | `#4fb384` | 预设应用成功、色彩空间校验通过、已发布标记 |
| Warning | `--vk-status-warning` | `#b87314` | `#e0a243` | 高光溢出警告、色域裁剪提醒、草稿状态 |
| Danger | `--vk-status-danger` | `#c43e3e` | `#e66a6a` | Schema 校验失败、文件解析错误、危险操作提示 |

### 2.4 作用域化 CSS Token 定义参考

```css
.vk-root,
.vk-root[data-vk-theme="light"] {
  /* Brand Cyan-Teal Primitives */
  --vk-brand-50: #f1fafa;
  --vk-brand-100: #dbf2f2;
  --vk-brand-200: #bbe5e6;
  --vk-brand-300: #85ced1;
  --vk-brand-400: #56b4ba;
  --vk-brand-500: #3b989f;
  --vk-brand-600: #337d87;
  --vk-brand-700: #2f666f;
  --vk-brand-800: #2e555c;
  --vk-brand-900: #2a484f;
  --vk-brand-950: #172f35;

  /* Light Mode - 0% Saturation Neutral Grays */
  --vk-bg-base: #ffffff;
  --vk-bg-surface: #f8f8f8;
  --vk-bg-elevated: #ffffff;
  --vk-text-primary: #171717;
  --vk-text-secondary: #525252;
  --vk-text-muted: #737373;
  --vk-border-default: #e5e5e5;
  --vk-border-strong: #d4d4d4;

  /* Semantic Interactive */
  --vk-primary: var(--vk-brand-600);
  --vk-primary-hover: var(--vk-brand-700);
  --vk-primary-subtle: var(--vk-brand-50);
  --vk-primary-text: var(--vk-brand-600);
  --vk-canvas-proof: #808080;

  /* Functional Status */
  --vk-status-success: #2e7d5b;
  --vk-status-warning: #b87314;
  --vk-status-danger: #c43e3e;

  color-scheme: light;
}

.vk-root[data-vk-theme="dark"] {
  /* Dark Mode - 0% Saturation Neutral Grays */
  --vk-bg-base: #111111;
  --vk-bg-surface: #171717;
  --vk-bg-elevated: #1e1e1e;
  --vk-text-primary: #ededed;
  --vk-text-secondary: #a3a3a3;
  --vk-text-muted: #737373;
  --vk-border-default: #262626;
  --vk-border-strong: #3a3a3a;

  /* Semantic Interactive */
  --vk-primary: var(--vk-brand-400);
  --vk-primary-hover: var(--vk-brand-300);
  --vk-primary-subtle: var(--vk-brand-950);
  --vk-primary-text: var(--vk-brand-400);
  --vk-canvas-proof: #777777;

  /* Functional Status */
  --vk-status-success: #4fb384;
  --vk-status-warning: #e0a243;
  --vk-status-danger: #e66a6a;

  color-scheme: dark;
}
```

---

## 3. Typography Rules（排版体系，全面对齐 ARTS&SCIENCE）

排版是画廊氛围的核心骨架。**Modan Visual** 摒弃互联网产品常见的“超大黑体加粗 + 负字距”视觉冲击路线，转而通过**古典衬线体主导、克制的字号级差、宽舒的正向字距与轻盈字重**建立沉静的策展级阅读体验。

### 3.1 字体栈（Font Stacks）

| 字体角色 | CSS Token | 字体栈定义 | 设计说明 |
| :--- | :--- | :--- | :--- |
| **标题与导航（衬线主导）** | `--vk-font-serif` | `"EB Garamond", Georgia, "Songti SC", "Noto Serif SC", serif` | 致敬 ARTS&SCIENCE 所用 SabonNext 的 Garamond 系古典比例，中文回退宋体/思源宋体以延续书卷与画册感 |
| **正文与 UI 文本** | `--vk-font-sans` | `"Nunito Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", serif` | 人文无衬线 + 清晰中文黑体保障长文与参数表的易读性；最终兜底回退至 `serif`，维持品牌衬线气质倾向 |
| **代码与 JSON 配方** | `--vk-font-mono` | `"JetBrains Mono", ui-monospace, monospace` | 用于 `03-parameters-recipes` JSON 配方、Shader 片段、文档唯一 `id` 与色彩数值（建议开启 `font-variant-numeric: tabular-nums`） |

### 3.2 字号、字重、行高与字距层级表

> **字重铁律**：全站最大字重严格锁定为 **`500`**（Medium），**严禁使用 `600`、`700` 及以上的粗体**。标题全部使用 `400`（Regular），依靠衬线字形、字号差异、大写宽字距与留白建立层级。

| 层级角色 | 字体栈 | 字号（Desktop） | 字重（Weight） | 行高（Line-Height） | 字距（Letter-Spacing） | 典型应用场景 |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Hero / 页面主标题** | 衬线栈 (`--vk-font-serif`) | `26px` | `400` | `1.3` | `0.03em` | 首页主标、文档 Frontmatter `title`、模块页主标题 |
| **Section Title（模块标题）** | 衬线栈 (`--vk-font-serif`) | `21px` | `400` | `1.5` | `0.063em` | 页面分区标题、Markdown `<h2>` 章节标题 |
| **Brand Wordmark（品牌标识）** | 衬线栈 (`--vk-font-serif`) | `18px` | `400` | `1.3` | `0.05em` | 顶栏 `Modan Visual` 标识（配 `16px` 细线取景框图标；窄屏/嵌入态收敛为 `17px` 简写 `MV`） |
| **Nav Link（顶栏/目录主导航）** | 衬线栈 (`--vk-font-serif`) | `17px` | `400` | `1.3` | `0.03em` | 顶部主导航项、侧栏一级模块标题 |
| **Sub Link（二级链接/文档列表）** | 衬线栈 (`--vk-font-serif`) | `15px` | `400` | `1.3` | `0.03em` | 二级目录、页脚链接、相关文档跳转、Markdown `<h3>` |
| **Section / Module Label** | 衬线栈 (`--vk-font-serif`) | `14px` | `400` | `1.3` | `0.15em` | 大写分类眉标（如 `THEORY`、`STYLE DNA`、`RECIPE`、`CASE STUDY`、`SOP`），配合 `text-transform: uppercase` |
| **文档条目 / 配方名称** | 正文栈 (`--vk-font-sans`) | `15px` | `500` | `1.8` | `0.05em` | 案例画廊作品名、风格基因卡片名、配方条目名、正文 `<strong>` 强调上限 |
| **Markdown 正文 / 下拉项** | 正文栈 (`--vk-font-sans`) | `14px` | `400` | `1.8` | `0.05em` | 知识库正文段落、列表、引用块、下拉菜单项、工具说明 |
| **元数据 / 分类标签** | 正文栈 (`--vk-font-sans`) | `13px` | `400` | `1.3` | `0.05em` | 画廊卡片分类标签、文档摘要辅助信息、参数单位、页码 |
| **Pill Filter（筛选胶囊）** | 正文栈 (`--vk-font-sans`) | `14px` | `400` | `1.3` | `0.042em` | 案例库/配方库分类筛选器、状态筛选标签 |

### 3.3 排印约束（Typography Constraints）

1. **两级行高体系**：
   - **紧凑级 `1.3`**：用于衬线标题、导航、眉标、元数据与筛选胶囊，保持标题块如画册铭牌般凝练（`Section Title` 适度放宽至 `1.5` 以照顾中英混排呼吸感）。
   - **宽松级 `1.8`**：用于 Markdown 正文、文档条目名与下拉选项，赋予长篇色彩理论与拉片拆解充足的纵深阅读舒适度。
2. **三级正向字距体系**：
   - **标题级 `0.03em`**：Hero、Nav Link、Sub Link（Section Title 为 `0.063em`），始终使用正向字距，拒绝紧缩负字距。
   - **正文级 `0.05em`**：正文、文档条目名与元数据（Pill Filter 为 `0.042em`），提升中文与拉丁字母混排时的通透感。
   - **标签级 `0.15em`**：大写英文模块眉标（`THEORY` / `RECIPE` / `CASE STUDY`），复刻画廊展签的仪式感。
3. **禁用 `palt`**：全局严禁设置 `font-feature-settings: "palt"`，完全依赖 `EB Garamond`、`Nunito Sans` 与中文字体的原生字距度量，避免标点与假名/汉字被过度挤压。
4. **Markdown 正文强调约定**：`.vk-prose strong` 与表头 `th` 统一使用 `font-weight: 500` + `--vk-text-primary`，不通过 `700` 粗黑体破坏页面灰阶平衡。

---

## 4. Component Stylings（近乎无按钮 UI / Buttonless UI）

借鉴 ARTS&SCIENCE 的克制交互哲学：页面上不再堆砌高存在感的按钮盒与卡片框，而是让**文字本身与留白成为交互媒介**。

### 4.1 交互动线：去按钮化（Text-Link First）

- **主/次操作统一文本链接化**：摒弃实心填充大按钮（Primary Solid CTA）与重边框按钮。诸如「应用预设」「查看完整拆解」「切换主题」「重置参数」「返回列表」等核心操作，均以**纯文本链接**呈现。
- **状态规范**：
  - **Default**：无背景、无边框、无下划线，文字使用 `--vk-text-primary`（主要操作）或 `--vk-text-secondary`（次要操作），可搭配极简细线图标（`stroke-width: 1.25–1.5`）或方向字符 `→`。
  - **Hover**：平滑过渡（`150ms ease`）至 `--vk-primary-text` / `--vk-primary-hover`，或浮现 `1px` 极细下划线（`text-decoration-thickness: 1px; text-underline-offset: 4px;`）。
  - **Active / Current**：文字锁定为 `--vk-primary-text`，在导航或目录侧栏可配 `1px` 极细青蓝底线或左侧 `2px` 指示线。
  - **Focus Visible**：`outline: 1px solid var(--vk-primary); outline-offset: 4px;`（无模糊光晕）。
- **工具箱极少数表单动作例外**：在 WebGL 调色工具或配方导入弹窗中，如必须存在明确边界的操作锚点，仅允许使用**无填充极细线框（`1px solid var(--vk-border-default)`、`border-radius: 0px`）**，悬停时边框与文字转为 `--vk-primary`。

### 4.2 Pill Filter（标签/分类筛选器）

全站**唯一保留类按钮胶囊形态**的交互控件，用于 `06-case-studies`、`02-aesthetics-style-dna` 与 `03-parameters-recipes` 的多维筛选：

- **默认态**：`border-radius: 60px`、`background: transparent`、`border: none`、`padding: 6px 14px`、文字 `--vk-text-secondary`（`14px` / weight `400` / line-height `1.3` / letter-spacing `0.042em`）。
- **悬停态**：文字转为 `--vk-text-primary`，不增加边框或阴影。
- **激活态**：`background: var(--vk-primary-subtle)`（亮 `#f1fafa` / 暗 `#172f35`）、文字 `--vk-primary-text`（亮 `#337d87` / 暗 `#56b4ba`），依旧保持**无边框、无阴影**。

### 4.3 Cards（画廊式无框卡片）

用于案例库（`06-case-studies`）、风格基因（`02-aesthetics-style-dna`）与调色配方展示（`03-parameters-recipes`）：

- **容器样式**：`background: transparent`、`border: none`、`border-radius: 0px`、`box-shadow: none`、`padding: 0`。
- **内容排布结构（自上而下）**：
  1. **视觉画幅区**：直角（`0px`）大幅摄影样片、电影拉片帧或色卡条；如需防偏色校色展示，可包裹在无圆角中性灰底衬（`--vk-canvas-proof`）中。Hover 时仅允许图片产生极轻微不透明度变化（`opacity: 0.92`）或安静静止，**禁止**夸张上浮（`translateY`）与卡片阴影扩散。
  2. **分类元数据（间距 `XS: 8px` ~ `12px`）**：`13px` / weight `400` / line-height `1.3` / letter-spacing `0.05em` / `--vk-text-muted`（如 `CINEMA · 2017`、`FILM DNA · KODAK`）。
  3. **条目/配方名称（间距 `4px` ~ `XS: 8px`）**：`15px` / weight `500` / line-height `1.8` / letter-spacing `0.05em` / `--vk-text-primary`；卡片 Hover 时名称切换为 `--vk-primary-text`。
  4. **可选一句话摘要（按需披露）**：`14px` / weight `400` / line-height `1.8` / `--vk-text-secondary`，严格限制 1–2 行，避免信息堆砌。

### 4.4 Section Surfaces（区块表面划分）

页面区块不使用外包框线或悬浮卡片来分组，而是依靠**背景色阶的自然交替**与充足留白建立秩序：

- 主阅读与画廊区：`--vk-bg-base`（亮 `#ffffff` / 暗 `#111111`）。
- 专题推荐区、配方参数对照区、页脚或次级索引区：`--vk-bg-surface`（亮 `#f8f8f8` / 暗 `#171717`）。
- 当两个同色区块需要逻辑分隔时，仅使用一条全宽或居中收敛的 `1px solid var(--vk-border-default)` 极细分割线。

### 4.5 顶部导航栏与浮层（Header & Modal）

- **Top Navigation**：高度固定（Standalone `64px` / Embedded `48px`），背景 `--vk-bg-base`，底边 `1px solid var(--vk-border-default)`，**无阴影**；左侧品牌标识 `Modan Visual` 采用 `18px` 衬线字重 `400`、`letter-spacing: 0.05em` 搭配 `16px × 16px` 极细线取景框 SVG（`strokeWidth={1.25}`，无底色无阴影，Hover 柔和过渡至 `--vk-primary-text`，窄屏/嵌入态自动收敛为图标 + `MV`），主导航采用 `17px` 衬线纯文本链接，当前路由仅以 `--vk-primary-text` + `1px` 极细指示线标示。
- **Modal / Drawer（如配方详情弹窗）**：表面使用 `--vk-bg-elevated` + `1px solid var(--vk-border-default)`、`border-radius: 0px`、`box-shadow: none`，依靠低透明纯黑中性遮罩（亮色 `rgba(17, 17, 17, 0.32)` / 暗色 `rgba(0, 0, 0, 0.64)`）实现视觉前景分离。

---

## 5. Layout Principles（布局与留白节奏）

### 5.1 空间比例与容器收敛

- **画廊与案例画幅区**：允许宽画幅舒展呈现，独立模式下容器上限 `max-width: 1200px`（极宽参考图/双图对比支持扩展至 `1360px`），样片保持原始摄影比例（`3:2`、`16:9`、`4:3`、`2.39:1`），减少破坏构图的强制裁剪。
- **知识库阅读与工具区**：长文阅读区居中收敛在 `max-width: 720px`（约 36–42 个中文字符/行，或 65–75 个英文字符/行），配合 `1.8` 行高实现无疲劳精读；双栏目录+正文布局中，左侧目录栏固定 `240px–260px`，不设重背景盒，仅靠右侧 `1px` 极细线或纯留白分隔。
- **对称与呼吸**：每个大分区均保证上下充足留白，避免首屏塞满仪表盘式统计数字与多行工具条。

### 5.2 Spacing Scale（间距尺度系统）

所有间距严格从以下 5 档令牌取值，确保节奏统一：

| 级别 | CSS Token | Standalone 基准（独立站） | Embedded 紧凑（微前端侧栏） | 典型用途 |
| :--- | :--- | :---: | :---: | :--- |
| **XS** | `--vk-space-xs` | `8px` | `6px` | 分类标签与标题间距、图文铭牌内距、图标与文字间距 |
| **S** | `--vk-space-s` | `16px` | `12px` | 列表项间距、导航链接间距、筛选胶囊行内距 |
| **M** | `--vk-space-m` | `24px` | `16px` | 区块内边距、容器水平边距、画廊栅格列间距 |
| **L** | `--vk-space-l` | `40px` | `24px` | 页面内各子模块间距、筛选栏与画廊网格间距 |
| **XL** | `--vk-space-xl` | `80px` | `40px` | 首屏 Hero 与正文区间距、主分区上下留白 |

---

## 6. Depth & Elevation（完全扁平层级）

### Level 0：`box-shadow: none`（全局绝对扁平）

**Modan Visual** 采用与 ARTS&SCIENCE 一致的**零投影平面架构**——如同翻阅一本印在哑光艺术纸上的摄影集，所有元素处于同一物理平面：

- **全站禁止任何 `box-shadow` 与 `drop-shadow`**：包括但不限于导航栏、卡片、弹窗、下拉菜单、Tooltip、图片框与交互按钮。
- **层级构建的四项纯平面手段**：
  1. **表面灰阶切换**：`--vk-bg-base` ↔ `--vk-bg-surface` ↔ `--vk-bg-elevated`（0% 饱和度纯中性灰）；
  2. **1px 极细分割线**：`1px solid var(--vk-border-default)` 界定顶栏、表格、代码块与浮层边界；
  3. **负空间（留白）**：通过 `L (40px)` / `XL (80px)` 的空间隔离自然区分视觉组块；
  4. **中性遮罩（仅限模态层）**：弹窗或大图检视开启时，仅通过纯中性半透明背板（Scrim）退后背景，前景面板本身依然保持 `box-shadow: none` + `1px` 边框。

---

## 7. Do's and Don'ts（设计红线）

### Do（必须遵循）

- **衬线领衔**：页面主标题、章节标题、导航与大写英文分类眉标一律使用 `--vk-font-serif`（`EB Garamond` 体系）。
- **严控字重**：全站文字仅使用 `400`（默认）与 `500`（条目名称与必要强调），字重上限严格不超过 `500`。
- **宽舒阅读**：Markdown 正文、条目说明与列表保持 `1.8` 行高与 `0.05em` 正向字距。
- **纯粹扁平**：坚持 `box-shadow: none` 与文本链接动线，仅 Pill Filter 使用 `60px` 无框胶囊。
- **零偏色校色**：严格使用 0% 饱和度纯中性灰（`R = G = B`），样片对比区按需衬以 `--vk-canvas-proof`（`#808080` / `#777777`）。
- **青蓝克制点睛**：青蓝色仅作为交互激活态文字、极细指示线、激活态 Pill 极浅底与工具焦点锚点。
- **作用域隔离**：所有样式规则与变量前缀均挂载于 `.vk-root` 内，确保微前端嵌入零污染。

### Don't（严格禁止）

- **禁止粗体**：严禁使用 `font-weight: 600`、`700`、`800`、`bold`（含 Tailwind `font-semibold` / `font-bold`）。
- **禁止阴影**：严禁在任何组件或悬停态添加 `box-shadow` 或 `filter: drop-shadow(...)`。
- **禁止传统卡片盒**：严禁为案例、风格 DNA 或配方项绘制带背景填充、圆角（如 `rounded-xl`）和外边框的传统卡片容器。
- **禁止实心大按钮**：严禁使用高饱和青蓝实心填充的 CTA 大按钮或悬浮 FAB 按钮。
- **禁止 `palt`**：严禁声明 `font-feature-settings: "palt"`，不得破坏字体原生字距。
- **禁止污染宿主 `:root`**：严禁在全局 `:root`、`body` 或非 `.vk-root` 选择器下声明 CSS 变量与基础样式重置。
- **禁止有色灰阶**：严禁使用蓝灰（Slate）、暖灰（Stone）等饱和度 `> 0%` 的灰色作为界面背景或边框。

---

## 8. Responsive Behavior & Embedded Mode（响应式与微前端嵌入规范）

### 8.1 响应式断点定义

| 断点名称 | 视口宽度 | 栅格列数（画廊 / 案例） | 导航形态 |
| :--- | :--- | :--- | :--- |
| **Mobile** | `≤ 767px` | 单列（`1fr`），垂直流式画幅 | 极简顶栏 + 全屏纯平衬线菜单抽屉 |
| **Tablet** | `768px – 1024px` | 双列（`repeat(2, minmax(0, 1fr))`） | 精简顶栏导航，知识库目录可折叠 |
| **Desktop** | `> 1024px` | 2–3 列（案例画廊推荐 `2–3` 列大画幅，避免 4 列过度拥挤） | 完整衬线顶栏 + 知识库左栏目录 + 居中阅读区 |

### 8.2 移动端排版与触控适配（`≤ 767px`）

- **衬线标题比例缩放**：移动端衬线标题缩至 PC 端的 **`70%–80%`**，避免折行过碎：
  - Hero / 页面主标题：`26px` → `20px`（`77%`）
  - Section Title：`21px` → `17px`（`81%`）
  - Nav Link：`17px` → `15px`
- **正文稳定可读**：正文保持 `14px–15px`（行高 `1.8`、字距 `0.05em` 不缩水），保障手机端长文阅读舒适度。
- **无按钮链接的触控热区**：由于大量操作采用纯文本链接，移动端必须通过内边距（如 `padding: 12px 8px` 或 `min-height: 44px; display: inline-flex; align-items: center;`）确保所有可点击链接与 Pill Filter 的触控热区 **≥ `44px × 44px`**。
- **画廊网格单列化**：所有多列案例网格、色卡矩阵在移动端收拢为单列，留白水平内边距收至 `16px`，区块间距适度收至 `L: 32px` / `XL: 48px`。

### 8.3 微前端嵌入模式（`mode="embedded"`）约定

当 **Modan Visual**（微前端组件 `<visual-kit-app>`）以侧边栏面板嵌入宿主应用（常见容器宽 `320px – 480px`，挂载 `.vk-root[data-vk-mode="embedded"]`）时，优先依据容器上下文而非整页视口布局：

1. **强制单列流式排布**：无论宿主窗口多宽，侧边栏内文档列表、案例画廊与配方清单均收拢为**单列**，避免窄栏挤压变形。
2. **间距按比例收紧**：自动切换为 Embedded Spacing Scale（`XS: 6px`、`S: 12px`、`M: 16px`、`L: 24px`、`XL: 40px`），取消独立站首屏的大幅上下留白。
3. **标题尺度对齐移动档**：Hero 标题收敛至 `20px`、Section Title `17px`，保留衬线格调与 `≤ 500` 字重红线。
4. **导航与披露极简化**：顶栏高度收至 `48px`，仅保留「当前模块切换（下拉或水平滑动链接）+ 返回/检索」；长文档目录折叠为顶部的按需展开文本链（`目录 ▾`）。
5. **宿主通信静默融入**：响应宿主 `activeTopic` 自动定位文档时不弹出喧宾夺主的 Toast；案例或风格项关联的 `linked_recipes` 以极简文本链接 `应用预设 →` 触发 `onApplyPreset(standardJson)`，并在激活后通过 `--vk-status-success` 极简行内文字反馈状态。
6. **主题协同**：默认跟随宿主传入的 `theme="dark" | "light"` 切换 `[data-vk-theme]`；当宿主为暗色调色工作台时，自然落入 `#111111` / `#171717` 零饱和暗房灰与 `#56b4ba` 青蓝交互色。

---

## 9. Agent Prompt Guide（AI 开发速查卡片与提示词模板）

### 9.1 Quick Reference（速查卡片）

```yaml
brand_name: "Modan Visual"
technical_namespace: "visual-kit / .vk-root / --vk-*"
design_system: Modan Visual (Gallery-like Tranquility / ARTS&SCIENCE x Cyan-Teal Neutral System)
scope:
  root_selector: ".vk-root"
  themes: '.vk-root[data-vk-theme="light" | "dark"]'
  modes: '.vk-root[data-vk-mode="standalone" | "embedded"]'
  rule: "NEVER declare CSS variables or resets on global :root or body."

colors:
  brand_cyan_teal:
    50: "#f1fafa", 100: "#dbf2f2", 200: "#bbe5e6", 300: "#85ced1",
    400: "#56b4ba", 500: "#3b989f", 600: "#337d87", 700: "#2f666f",
    800: "#2e555c", 900: "#2a484f", 950: "#172f35"
  light_default: # 0% saturation pure grays (R=G=B)
    bg_base: "#ffffff"
    bg_surface: "#f8f8f8"
    bg_elevated: "#ffffff"
    text_primary: "#171717"
    text_secondary: "#525252"
    text_muted: "#737373"
    border_default: "#e5e5e5"
    primary: "#337d87"        # 600
    primary_hover: "#2f666f"  # 700
    primary_subtle: "#f1fafa" # 50
    canvas_proof: "#808080"
    status: { success: "#2e7d5b", warning: "#b87314", danger: "#c43e3e" }
  dark_mode: # 0% saturation pure grays (R=G=B)
    bg_base: "#111111"
    bg_surface: "#171717"
    bg_elevated: "#1e1e1e"
    text_primary: "#ededed"
    text_secondary: "#a3a3a3"
    text_muted: "#737373"
    border_default: "#262626"
    primary: "#56b4ba"        # 400
    primary_hover: "#85ced1"  # 300
    primary_subtle: "#172f35" # 950
    canvas_proof: "#777777"
    status: { success: "#4fb384", warning: "#e0a243", danger: "#e66a6a" }
  accent_rule: "Cyan-teal is strictly reserved for active text, 1px indicator lines, active pill subtle bg, and tool anchors. NO large fills."

typography:
  serif: '"EB Garamond", Georgia, "Songti SC", "Noto Serif SC", serif'
  sans: '"Nunito Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", serif'
  mono: '"JetBrains Mono", ui-monospace, monospace'
  max_weight: 500 # STRICT: NO 600/700+ bold anywhere
  disable_features: 'NO font-feature-settings: "palt"'
  line_height_tiers: { tight_headings_ui: 1.3, section_title: 1.5, relaxed_body: 1.8 }
  tracking_tiers: { headings: "0.03em", body: "0.05em", uppercase_labels: "0.15em" }
  scale_desktop:
    hero_title:    "serif 26px / 400 / lh 1.3 / ls 0.03em"
    section_title: "serif 21px / 400 / lh 1.5 / ls 0.063em"
    nav_link:      "serif 17px / 400 / lh 1.3 / ls 0.03em"
    sub_link:      "serif 15px / 400 / lh 1.3 / ls 0.03em"
    module_label:  "serif 14px / 400 / lh 1.3 / ls 0.15em (uppercase)"
    item_title:    "sans  15px / 500 / lh 1.8 / ls 0.05em"
    body_text:     "sans  14px / 400 / lh 1.8 / ls 0.05em"
    meta_label:    "sans  13px / 400 / lh 1.3 / ls 0.05em"
    pill_filter:   "sans  14px / 400 / lh 1.3 / ls 0.042em"

components_and_depth:
  elevation: "STRICT Level 0: box-shadow: none everywhere (cards, modals, headers, tooltips)."
  buttonless_ui: "Use plain text links (hover -> --vk-primary-text / 1px underline). NO solid CTA buttons."
  pill_filter: "border-radius: 60px; bg: transparent; border: none; active -> bg: --vk-primary-subtle + color: --vk-primary-text."
  gallery_card: "bg: transparent; border: none; border-radius: 0; box-shadow: none; stack: raw image -> 13px meta -> 15px weight-500 title."
  spacing_standalone: { XS: "8px", S: "16px", M: "24px", L: "40px", XL: "80px" }
  spacing_embedded:   { XS: "6px", S: "12px", M: "16px", L: "24px", XL: "40px" }
  mobile_rule: "≤767px: serif headings 70-80%, body 14-15px, 1-col grid, text-link touch target ≥ 44px."
```

### 9.2 可复用开发提示词示例

> 复制以下提示词给开发 Agent，即可按本规范生成风格高度一致的页面或组件：

```markdown
请严格依据仓库根目录的 `DESIGN.md` 设计系统规范，为 **Modan Visual**（代码命名空间 `visual-kit` / `.vk-root`）实现 `06-case-studies`（经典电影与摄影案例拉片画廊页）组件：

1. **氛围与布局**：
   - 保持 ARTS&SCIENCE 式的画廊静谧感与大留白；顶部以 `14px` 大写衬线眉标 `CASE STUDIES`（`letter-spacing: 0.15em`）搭配 `26px` 衬线主标题（weight `400`、`line-height: 1.3`、`letter-spacing: 0.03em`），首屏下方保留 `XL (80px)` 间距。
   - 使用无边框 `border-radius: 60px` 的 Pill Filter 行实现题材筛选（全部 / 电影 / 摄影 / 绘画），默认 `background: transparent`，激活态仅使用 `--vk-primary-subtle` 与 `--vk-primary-text`。

2. **画廊式无框卡片**：
   - 桌面端采用 2–3 列大画幅网格，移动端（`≤ 767px`）与微前端嵌入模式（`[data-vk-mode="embedded"]`）自动收拢为单列。
   - 每张案例卡严格遵循「无背景色、无边框、`border-radius: 0px`、`box-shadow: none`」：上方直角呈现拉片样片（可切换 `--vk-canvas-proof` 中性灰防偏色底衬），下方按 `XS (8px)` 间距排布 `13px` 分类元数据与 `15px`（weight `500`）案例名称；若存在 `linked_recipes`，仅在卡片底部或详情抽屉中以纯文本链接 `应用关联预设 →` 触发 `onApplyPreset`，禁止使用实心填充大按钮。

3. **硬性约束检查**：
   - 所有样式与变量仅作用在 `.vk-root` 内，同时兼容 `[data-vk-theme="light"]` 与 `[data-vk-theme="dark"]` 的 0% 饱和度纯中性灰。
   - 全组件严禁出现 `font-weight >= 600`、`box-shadow`、`font-feature-settings: "palt"` 及偏色灰阶。
   - 移动端通过 `padding` 保证筛选胶囊与所有文本链接的点击热区 ≥ `44px`。
```
