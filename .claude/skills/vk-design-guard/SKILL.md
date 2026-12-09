---
name: vk-design-guard
description: >-
  Enforce Modan Visual (visual-kit) broadsheet editorial visual standards,
  .vk-root CSS isolation, zero-shadow/0%-saturation neutral surfaces, serif/sans
  typography separation, proofing canvas rules, dark mode, and EN/ZH i18n.
  Trigger whenever creating, refactoring, or styling any UI under src/ (pages,
  components, tool workbenches, .vk-prose Markdown renderer, src/index.css,
  src/styles/tokens.css, or module CSS/Tailwind classes). Do NOT trigger for
  pure non-UI logic in src/tools/shared/, build scripts, or content/ Markdown
  and JSON authoring that does not touch UI or CSS.
---

# Modan Visual Design Guard (`vk-design-guard`)

本 Skill 约束 `visual-kit`（对外品牌 `Modan Visual`）所有前端 UI、样式与排版改动，确保独立期刊模式与微前端嵌入模式均保持纯白零偏色大报美学与宿主样式安全。

## 1. 强制前置动作

动手修改任何 UI 或样式前，必须先读取并核对以下单一事实来源：

1. `./DESIGN.md`：核对组件形态、字体分工与禁令条款。
2. `src/styles/tokens.css`：核对所有可用 `--vk-*` 语义令牌（亮/暗主题及 `standalone` / `embedded` 覆盖）。
3. `src/index.css`：核对 Tailwind v4 `@theme inline` 映射（如 `bg-vk-base`、`text-vk-ink`、`border-vk-rule`、`font-vk-serif`）及现有 `.vk-*` 原语类，优先复用而非重复造轮子。

**品牌与技术命名边界**：
- 对外文案、报头与 `aria-label` 统一使用 `Modan Visual`（报头大写 `MODAN VISUAL`，窄栏极简标 `MV`）。
- CSS 命名空间（`.vk-root`、`--vk-*`、`data-vk-theme`、`data-vk-mode`）与工程包名保持 `visual-kit` / `vk-*` 不变。

## 2. 样式隔离红线（微前端安全）

- **严格作用域**：所有 CSS 变量、重置与组件规则必须挂载在 `.vk-root`、`.vk-root[data-vk-theme="light" | "dark"]` 或 `.vk-root[data-vk-mode="standalone" | "embedded"]` 下。
- **严禁污染全局**：禁止向 `:root`、`html`、`body` 写入任何变量、字体或基础重置；Tailwind v4 令牌只允许通过 `src/index.css` 中的 `@theme inline` 绑定到 `--vk-*`。
- **禁止裸色值**：组件 CSS 与内联样式禁止写死脱离令牌的裸 Hex/RGB 色值；所有表面、墨色、栏线与状态色必须引用 `--vk-*` 令牌或对应 `vk-*` Tailwind 工具类。
- **工具模块样式**：若工具切片需要独立样式文件（如 `src/tools/modules/<id>/*.css`），所有选择器必须以 `.vk-root` 为根前缀，并由 `src/index.css` 统一 `@import` 以确保 Shadow DOM 内联打包生效。

## 3. 视觉与排版硬红线

### 3.1 零阴影、4 级纯中性灰与 `1px` 栏线
- **全局零阴影**：严禁使用 `box-shadow` 与 `drop-shadow`（含卡片、按钮、弹窗、下拉菜单与悬浮态）。`src/index.css` 已对 `.vk-root *` 强制 `box-shadow: none`。
- **0% 饱和度纯中性灰表面**：依靠 4 级表面色阶建立层次（`R = G = B`，无暖/冷偏色）：
  - 亮色：`--vk-bg-base` (`#ffffff`) → `--vk-bg-surface` (`#f8f8f8`) → `--vk-bg-featured` (`#f4f4f4`) → `--vk-bg-recessed` (`#ebebeb`)
  - 暗色：`#121212` → `#1a1a1a` → `#202020` → `#262626`
- **`1px` 细栏线**：使用 `1px solid var(--vk-border-default)`（亮 `#e0e0e0` / 暗 `#2e2e2e`）划分列、卡片与区块；强调框线/聚焦轮廓使用 `--vk-border-strong`（亮 `#211d1c` / 暗 `#4a4a4a`）。

### 3.2 圆角上限与直角规范
- **默认绝对直角（`0px` / `--vk-radius-none`）**：工具栏、主导航、分类标签（`.vk-tag-rule`）、所有按钮、编辑文章卡、侧栏卡、输入框、弹窗面板必须保持 `0px` 直角。
- **矩形圆角上限 `8px`（`--vk-radius-card`）**：全站**仅允许**指定图片容器（如 4 列 Hero 视觉专题行 `.vk-feature-media`）使用 `8px`，严禁出现 `> 8px` 的矩形圆角或胶囊按钮。
- **正圆（`9999px` / `--vk-radius-full`）**：仅限大师专栏圆形头像与 `24px` 信号黄工具/配方关联角标（`.vk-tool-badge`）。

### 3.3 严格字体二分与数字对齐
- **编辑衬线体 `--vk-font-serif`（字重 `400` / `700`）**：承担全部编辑内容——报头、文章/案例/SOP 标题、`.vk-prose` 正文、卡片摘要、主导航与 `13px` 大写眉标。
  - 大标题（`20px–40px`）：字重 `400`（报头 `40px / 700`）、字距 `-0.02em`（`--vk-tracking-display`），**严格左对齐**（仅报头与大师圆形卡允许居中）。
  - 正文（`16px`）：字距 `+0.01em`，列表摘要行高 `1.38`（`--vk-leading-body`），长文 `.vk-prose` 行高 `1.65`（`--vk-leading-prose`）。
  - 眉标与主导航（`13px` 大写）：字距 `+0.06em` / `+0.075em`。
- **功能无衬线体 `--vk-font-sans`（字重 `400` / `700`）**：**仅用于 UI Chrome**（顶栏链接、按钮、输入框、标签、工具控件、语言/主题切换），严禁用于文章正文或编辑标题。
- **技术等宽体 `--vk-font-mono`（字重 `400` / `500`）**：**仅用于技术数据**（JSON 配方、Shader 公式、文档 `id`、Hex/RGB 参数数值），必须配合 `font-variant-numeric: tabular-nums` 保持数值列对齐。

### 3.4 强调色克制（一色一钮）
- **唯一 UI 强调色 `--vk-accent-signal`（`#ffc500` + `#000000` 纯黑墨）**：仅限顶栏唯一主操作按钮（`.vk-signal-btn`）、`MODAN STUDIO` 侧栏标识、`24px` 工具/配方圆形角标与原理插画；严禁在正文或页面内滥放第二个信号黄主按钮。
- **编辑蓝 `--vk-accent-illustration`（`#64d5ff`）**：**仅限**平面几何原理插画内部点缀，严禁用于任何按钮、链接、徽章或边框。
- **禁止装饰渐变与杂色图标**：全站禁止渐变背景；UI 图标仅允许使用主墨色（亮 `#000000` / 暗 `#f2f2f2`）与信号黄 `#ffc500`。

### 3.5 摄影防偏色检视画布（Proofing Canvas）
- 摄影样片前后对比（Before / After）、`dominant_palette` 检视色卡、胶片样片对比框及 WebGL / Shader 实时调色画布，**必须**包裹 `--vk-canvas-proof`（`.vk-proof-frame`，亮 `#808080` / 暗 `#777777`，0% 饱和度 18% 标准灰）以防高亮度纯白压低暗部判断。
- 纪实与编辑摄影样片禁止叠加文字暗角渐变（Scrim Overlay）或装饰滤镜。

## 4. 双主题、双模式与国际化约束

- **亮/暗双主题**：新增组件必须同时核对 `[data-vk-theme="light"]` 与 `[data-vk-theme="dark"]`，确保文本对比度、栏线清晰度与反白按钮（`--vk-bg-inverse` 暗色反转 `#f2f2f2` / `--vk-text-inverse` `#121212`；固定黑顶条使用 `--vk-studio-bar-bg` / `--vk-studio-bar-ink`）在暗色下均无失效。
- **双运行模式与窄屏适配**：
  - `standalone`：最大宽度 `1200px`（`--vk-page-max-width`），桌面多栏布局；移动端 `<= 767px` 收拢为单列，交互触控热区 `>= 44px`。
  - `embedded`：面向宿主 `320px–480px` 侧栏，隐藏居中报头与宽幅多栏，转为单栏流式布局且**零横向溢出**（长文本、代码块、参数表需支持换行或容器内滚动）。
- **EN/ZH 国际化**：默认语言为英文（`en`）；所有新增可见 UI 文案、工具标题、摘要、空状态与按钮标签必须统一写入 `src/i18n/messages.ts` 并通过 `src/i18n/index.ts` 消费，严禁在 TSX 中硬编码未国际化的中英文字符串。

## 5. 交付前自检清单

- [ ] **前置溯源**：已核对 `./DESIGN.md` 与 `src/styles/tokens.css`，未新增裸色值，未污染 `:root` / `html` / `body`。
- [ ] **零阴影与圆角**：全局无 `box-shadow` / `drop-shadow`；非 Hero 图片容器均为 `0px` 直角，无 `> 8px` 矩形圆角。
- [ ] **字体与数字对齐**：编辑标题/正文为 `--vk-font-serif` 且左对齐，UI 控件为 `--vk-font-sans`，参数/ID 为 `--vk-font-mono` + `tabular-nums`。
- [ ] **一色一钮与防偏色**：信号黄未滥用，`#64d5ff` 未用于 UI 控件；摄影预览/色卡/调色画布已使用 `--vk-canvas-proof`。
- [ ] **双主题与双模式**：亮/暗模式、`standalone`/`embedded`（`320px–480px` 窄栏）及移动端单栏均无错位与横向溢出。
- [ ] **国际化完整**：EN/ZH 词条已同步补齐至 `src/i18n/messages.ts`，英文默认渲染自然无缺失键。
- [ ] **构建验证**：通过 `npm run typecheck`（涉及双入口样式改动时同步运行 `npm run build` 与 `npm run build:micro`）。
