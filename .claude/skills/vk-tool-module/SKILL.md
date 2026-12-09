---
name: vk-tool-module
description: >-
  Enforce visual-kit (Modan Visual) tool module architecture, ToolManifest
  registration, content-tool bidirectional bridging, micro-frontend contract
  safety, assetBaseUrl resolution, WebGL cleanup, and dual-entry build checks.
  Trigger whenever adding or refactoring tools under src/tools/, extending
  engines in src/tools/shared/, wiring src/core/content-tool-bridge.ts, adding
  skill assets under content/03-parameters-recipes/skills/, or editing
  src/types/contract.ts, src/entry-micro.tsx, src/lib/paths.ts, or routing. Do
  NOT trigger for pure CSS/visual polish without contract or engine changes
  (use vk-design-guard) or standalone Markdown knowledge writing unrelated to
  tools or skill assets.
---

# Visual Kit Tool Module & Micro-Frontend Guard (`vk-tool-module`)

本 Skill 约束 `visual-kit` 衍生工具模块开发、公共引擎沉淀、`content/` 双向联动及微前端嵌入契约，防止破坏双入口构建或宿主隔离。

## 1. 强制前置动作

动手新增工具或调整微前端逻辑前，必须先读取并核对以下事实来源：

1. `src/tools/types.ts`：核对 `ToolCategory`、`ToolStatus`、`ToolLaunchContext`、`ToolViewProps`、`ToolManifest` 与 `SkillAssetMeta` 契约。
2. `src/tools/registry.ts`：核对现有 `TOOL_REGISTRY` 注册方式与 `React.lazy` 入口约定。
3. `src/core/content-tool-bridge.ts`：核对文档与工具的双向解析函数与上下文构造。
4. `src/types/contract.ts` 与 `src/entry-micro.tsx`：核对 `VisualKitProps`、`<visual-kit-app>` 与自定义事件契约。
5. `package.json`：核对最新索引构建与双入口构建脚本。

## 2. 目录切片与分层约束

- **纯逻辑引擎下沉 `src/tools/shared/`**：
  - 所有无 React / DOM 依赖的算法、编译器、解析器与图形引擎统一沉淀到 `src/tools/shared/`（如现有的 `ai-compiler/`，以及后续扩展的 `parsers/`、`webgl/`）。
  - 禁止在 `src/tools/shared/` 中引入 React hooks、组件或直接耦合某个具体工具的 UI 状态。
- **独立工具 UI 切片 `src/tools/modules/<tool-id>/`**：
  - 目录名与 `manifest.id` 统一使用 `kebab-case`（如 `prompt-studio`、`skill-studio`）。
  - 入口视图文件为 `View.tsx`（默认导出），严格实现 `ToolViewProps`（`src/tools/types.ts`）：
    - `mode: "full" | "embed"`：同时适配全屏工作台与窄栏嵌入态；
    - `context?: ToolLaunchContext`：消费由文档传入的 `sourceDocId`、`recipeIds`、`palette`、`referenceImages`；
    - `onNavigateDoc?: (docId: string) => void`：点击关联文档时通过回调跳转，而非自行操纵路由。
  - 若工具包含独立样式表，须在 `.vk-root` 作用域下编写并通过 `src/index.css` 引入（遵循 `vk-design-guard`）。

## 3. 声明式注册与双向联动

- **在 `src/tools/registry.ts` 声明式注册**：
  - 在 `TOOL_REGISTRY` 中新增 `ToolManifest`，必须通过 `lazy(() => import("./modules/<tool-id>/View"))` 实现代码分割。
  - `category` 必须严格属于 `ToolCategory` 联合类型：`"ui-helper" | "shader-algo" | "preset-data" | "ai-workflow"`；如需新类别必须先更新 `src/tools/types.ts` 并同步更新过滤 UI 与 i18n。
  - `status` 必须属于 `ToolStatus`：`"planned" | "beta" | "stable"`。
  - `titleKey` 与 `summaryKey` 必须在 `src/i18n/messages.ts` 中同步补齐中英文词条。
  - 按需声明 `supportsEmbed?: boolean`（是否允许嵌入文档或窄栏侧边栏）与 `relatedDocIds?: string[]`。
- **统一双向联动桥接**：
  - 文档 → 工具关联解析使用 `getToolsForDoc(doc)`；
  - 工具 → 文档反向解析使用 `getDocsForTool(toolId, allDocs)`；
  - 文档启动工具上下文构造使用 `buildToolLaunchContext(doc, assetBaseUrl)`（自动按 `assetBaseUrl` 解析 `referenceImages`）。
  - **严禁在工具模块内部硬编码 `content/` Markdown 文件路径**；所有关联均通过文档 `id`（Frontmatter `linked_tools` 或清单 `relatedDocIds`）经由 `src/core/content-tool-bridge.ts` 解析。

## 4. 微前端与浏览器生命周期红线

### 4.1 路由与宿主隔离
- **严禁直接读写 `window.location`、`window.location.hash` 或调用 `history.pushState` / `replaceState`**。
- 应用内导航统一通过 `useVisualKitRouter`（`src/lib/router.ts`）或 `ToolViewProps.onNavigateDoc` 完成，确保 `embedded` 模式下保持纯内存状态（兼容宿主 `MemoryRouter` 或任意前端框架路由），不污染宿主 URL。
- 保持 `VisualKitProps`（`mode`、`theme`、`assetBaseUrl`、`activeTopic`、`onTopicChange`、`onApplyPreset`）、`<visual-kit-app>` Custom Element（`mount` / `unmount`）及 `vk-topic-change` / `vk-apply-preset` 冒泡事件（`bubbles: true, composed: true`）向后兼容。

### 4.2 静态资源与 `assetBaseUrl` 解析
- 所有对 `content-index.json`、`content/` 文档、配方 JSON、图片或静态资源的 `fetch` 与 `src` 路径，**必须**通过 `src/lib/paths.ts` 统一拼接 `assetBaseUrl`：
  - `resolveBasePrefix(assetBaseUrl)`
  - `resolveIndexUrl(assetBaseUrl)`
  - `resolveContentUrl(relPath, assetBaseUrl)`
  - `resolveMarkdownImageSrc(rawSrc, docRelPath, assetBaseUrl)`
- 严禁硬编码 `/content/...` 根绝对路径，避免在微前端非根路径或静态相对部署（`base: "./"`）下 404。

### 4.3 WebGL 与浏览器资源生命周期
- 凡涉及 WebGL / Canvas 实时渲染的工具模块，在 `useEffect` 清理函数及组件卸载时，**必须**主动释放所有已创建的纹理（`deleteTexture`）、缓冲区（`deleteBuffer`）、帧缓冲（`deleteFramebuffer`）、着色器/程序（`deleteShader` / `deleteProgram`），取消 `requestAnimationFrame`，并调用 `gl.getExtension("WEBGL_lose_context")?.loseContext()` 主动归还 GPU 上下文，防止微前端反复 `mount` / `unmount` 导致上下文耗尽。
- 涉及 `URL.createObjectURL`、事件监听、ResizeObserver 或 Worker 的工具，卸载时必须成对清理。

### 4.4 `content/` Skill 资产元数据分离
- 若任务涉及在 `content/03-parameters-recipes/skills/<name>/` 新增或更新 Skill 资产：
  - 资产目录内的 `SKILL.md` 顶层 YAML Frontmatter **必须保持纯净**（仅保留标准 `name` 与 `description`，`name` 为 `kebab-case` 且与目录名一致）；
  - 所有前端展示、溯源与编译参数元数据（契约见 `src/tools/types.ts` 的 `SkillAssetMeta`：`id`、`name`、`title`、`summary`、`version`、`status`、`tags`、`linked_tools`、`source`、`variables`、`knowledge_slots`、`optional_scripts`）统一写入同级 `skill.meta.json`。

## 5. 强制构建与验收命令

每次完成改动后，必须按顺序执行验收，确保零 TypeScript 错误且双入口构建全部通过：

1. 若改动了 `content/` 下任意资产或 `scripts/build-content-index.ts`，先执行索引构建确认无解析报错：
   ```bash
   npm run build:content
   ```
2. 执行独立站点构建（含 `prebuild` 索引构建与 `tsc --noEmit`）：
   ```bash
   npm run build
   ```
3. 执行微前端库构建（含 `prebuild:micro` 索引构建、`vite build --mode micro` 与 `tsc -p tsconfig.micro.json` 类型声明产物）：
   ```bash
   npm run build:micro
   ```
4. **交付前快速核对**：
   - [ ] 纯逻辑位于 `src/tools/shared/`，UI 切片位于 `src/tools/modules/<tool-id>/View.tsx` 且完整实现 `ToolViewProps`。
   - [ ] 已在 `src/tools/registry.ts` 使用 `React.lazy` 注册，且 `category` / `status` / i18n 键全部有效。
   - [ ] 文档与工具联动走 `src/core/content-tool-bridge.ts`，无硬编码 `content/` 路径。
   - [ ] 无 `window.location` / `history.pushState` 直操，静态资源均经 `src/lib/paths.ts` 拼接 `assetBaseUrl`，WebGL 已正确释放上下文。
   - [ ] `npm run build` 与 `npm run build:micro` 均零错误通过。
