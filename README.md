# Visual Kit

`visual-kit` 是一个**视觉美学与后期调色知识沉淀 + 工具转化**一体化仓库。一方面以结构化方式积累色彩科学、影调理论、风格 DNA、排障 SOP 与经典案例；另一方面将可算法化、可交互化、可数据化的知识点转化为配套工具与应用。

## 顶层目录职责

仓库采用**数据与应用解耦、单一前端工程收敛**的顶层结构，将纯静态知识内容层（`content/`）与统一前端工程（根目录 `src/`、`scripts/`、`public/`）并列组织：

```text
./
├── README.md
├── DESIGN.md                      # 视觉与交互设计规范（Modan Visual）
├── FEATURE-BACKLOG.md             # 工具化需求演进清单
├── package.json                   # 统一前端与微前端构建工程（React + TypeScript + Vite + Tailwind CSS v4）
├── tsconfig.json                  # 路径别名：@/* -> ./src/*，@tools/* -> ./src/tools/*
├── tsconfig.micro.json            # 微前端类型声明构建配置
├── vite.config.ts                 # 独立站点（dist/standalone）与微前端（dist/micro）双模式构建配置
├── index.html
├── content/                       # 纯静态数据源（Markdown / JSON / 媒体资源）
│   ├── 00-templates/              # 标准化文档模板（含 tpl-prompt.md / tpl-skill-meta.json / tpl-tool-dossier.md / meta-prompt-ingest.md）
│   ├── 01-theory-foundation/      # 底层视觉与色彩理论
│   ├── 02-aesthetics-style-dna/   # 胶片乳剂、色彩搭配与光影物理风格基因库
│   ├── 03-parameters-recipes/     # 参数 Schema、原始预设与标准化调色配方（JSON）
│   │   ├── recipes/               # 标准化调色配方（JSON）
│   │   ├── prompts/               # 参数化提示词模板（<kebab-case>.md，遵循 tpl-prompt.md）
│   │   └── skills/<skill-name>/   # Agent Skill 包：SKILL.md + skill.meta.json（+ 可选 references/、scripts/）
│   ├── 04-troubleshooting-sop/    # 画面诊断、题材 SOP 与前期到后期工作流
│   ├── 05-engineering-output/     # 色彩管理、导出规格与交付工程规范
│   ├── 06-case-studies/           # 电影、摄影与绘画艺术的拉片与视觉拆解
│   ├── 07-gear-and-hardware/      # 摄影设备科普、光学滤镜、控光与校色硬件指南
│   ├── tools-archive/             # 工具档案库（_comparison-matrix.md 全局选型矩阵 + <tool_id>.md 单工具使用指南与边界，不计入 01~07 知识树）
│   └── assets/                    # 统一静态图片资源目录（cases / film / diagrams / gear）
├── scripts/
│   └── build-content-index.ts     # 扫描 ./content/ 生成 public/content-index.json（docs / recipes / prompts / skills / toolArchive）并同步静态内容
├── public/                        # 静态公共资源（构建期生成 content-index.json 与 content/，不入库）
└── src/
    ├── entry-standalone.tsx       # 独立站点入口
    ├── entry-micro.tsx            # 微前端 ESM 与 Web Component（<visual-kit-app>）入口
    ├── core/
    │   └── content-tool-bridge.ts # content/ ↔ src/tools/ 基于 ID 的双向关联与上下文装配桥梁
    ├── tools/                     # 衍生工具与核心算法模块（按需分层演进）
    │   ├── types.ts               # ToolManifest / ToolViewProps / ToolLaunchContext 统一契约 + PromptTemplateMeta / SkillAssetMeta / AssetSource
    │   ├── registry.ts            # 轻量工具注册表（React.lazy 按需注册）
    │   ├── shared/                # （按需扩展）无框架依赖公共算法与引擎层
    │   └── modules/<tool-id>/     # （按需扩展）独立工具切片（入口 View.tsx）
    ├── components/                # UI 组件
    ├── pages/                     # 概览、知识库、配方库与工具箱页面
    ├── lib/                       # 路径解析、Markdown 处理与路由
    ├── styles/                    # .vk-root / --vk-* 作用域隔离设计令牌
    └── types/                     # 内容索引与宿主通信契约（VisualKitProps）
```

- **`content/`（纯静态内容与参数资产）**：仅包含 Markdown 文档、JSON Schema/配方与静态媒体资源，不混入任何前端构建产物或业务代码。其中 `content/tools-archive/` 独立沉淀工具使用说明书、相似工具区分与全局选型边界矩阵，由构建脚本单独索引至 `content-index.json` 的 `toolArchive` 字段，不计入 `01~07` 知识库正文目录树。
- **`src/tools/`（衍生工具与算法扩展层）**：承载由 `content/` 衍生开发的交互控件、算法与预设工具；当前仅落盘最小化契约（`types.ts`）与空注册表（`registry.ts`），后续按 `shared/`（公共引擎）+ `modules/<tool-id>/`（独立工具切片）增量扩展。
- **`FEATURE-BACKLOG.md`**：追踪从 `content/` 提炼并计划落地到 `src/tools/` 的工具化需求清单。

## 文件命名规范

- `content/` 下的目录、文档、静态资源与配方文件路径统一采用 **全小写英文 + 短横线（`kebab-case`）**，禁止使用中文、空格或大写字母，且保持 `content/assets/` 与 `content/03-parameters-recipes/` 路径扁平，例如：
  - 文档：`color-harmony-basics.md`、`kodak-portra-400.md`
  - 图片：`case-blade-runner-2049-palette.jpg`、`diagram-s-curve-contrast.png`
  - 配方文件：`preset-001.json`
- 文档与配方的逻辑 `id`（Markdown Frontmatter `id` 或 JSON `meta.id`）采用全局唯一且不可变的规范编码（如 `TH-COL-001`、`DNA-FILM-001`、`SOP-DGN-001`、`CASE-CINE-001`、`GEAR-BODY-001`、`PRESET_001`），与物理文件名解耦。

## 图文分离规范

- 所有视觉参考图、胶片样片、原理示意图与设备对比图统一存放在 `content/assets/` 对应子目录（`cases/`、`film/`、`diagrams/`、`gear/`）中，**禁止**将图片直接散落在知识文档目录内。
- 正文引用图片时，统一使用指向 `content/assets/...` 的标准相对路径，**禁止**使用绝对路径或外链图床，例如：

  ```markdown
  ![示例示意图](../../assets/diagrams/s-curve-contrast.png)
  ```

## YAML Frontmatter 元数据规范

`content/` 下的所有 Markdown 文档顶部均需包含机器可解析的 YAML Frontmatter，用于静态索引生成、微前端路由定位、检索与工具转化追踪。标准必含字段如下：

```yaml
---
id: "" # 全局唯一且不可变，如 TH-COL-001 | DNA-FILM-001 | SOP-DGN-001 | CASE-CINE-001 | GEAR-BODY-001
title: ""
summary: "" # 一句话摘要，供侧边栏卡片或全文检索结果展示
module: ""
status: draft # draft | review | published | archived
tags: []
feature_potential: none # none | ui-helper | shader-algo | preset-data | ai-workflow
target_feature: ""
linked_recipes: [] # 关联 content/03-parameters-recipes/recipes/ 下的标准预设 ID 或文件名
linked_tools: [] # 关联 src/tools/registry.ts 中的工具 id，如 [squint-test, preset-compare]
---
```

- `id`：全局唯一且不可变的标识符（如 `TH-COL-001`、`SOP-DGN-001`、`CASE-CINE-001`），作为微前端路由定位键（对应宿主传入的 `activeTopic`）。
- `title`：文档主标题的**唯一数据源**。正文不再重复书写 `#` 一级标题（由渲染器或卡片组件统一读取 `title` 展示）；正文章节标题从 `##` 开始，允许在首个 `##` 章节前撰写导语或背景概要段落。
- `summary`：一句话摘要，供微前端侧边栏卡片或全文检索结果展示。
- `module`：所属模块路径（如 `01-theory-foundation/color-science`）。
- `status`：文档维护状态（默认 `draft`）。
- `tags`：关键词标签列表。
- `feature_potential`：工具化潜力评估：
  - `none`：纯认知/理论类内容，暂无工具化计划
  - `ui-helper`：可转化为可视化辅助控件或交互组件
  - `shader-algo`：可转化为着色器/图像处理算法
  - `preset-data`：可转化为结构化参数/预设数据
  - `ai-workflow`：可转化为参数化提示词或 Agent Skill（见下文「AI 视觉工作流资产规范」）
- `target_feature`：若 `feature_potential` 非 `none`，填写对应的目标功能名并同步登记到 [FEATURE-BACKLOG.md](./FEATURE-BACKLOG.md)。
- `linked_recipes`：关联 `content/03-parameters-recipes/recipes/` 下的标准预设 ID 或文件名，用于在点击案例/风格时触发预设应用回调。
- `linked_tools`：关联 `src/tools/registry.ts` 中注册的工具 `id` 列表（如 `[squint-test, preset-compare]`），用于与工具注册表建立双向索引。

## AI 视觉工作流资产规范（Prompt / Skill）

`content/03-parameters-recipes/` 下的 `prompts/` 与 `skills/` 用于沉淀可复用的 AI 视觉工作流资产，由构建脚本单独索引为 `content-index.json` 的 `prompts` / `skills` 数组（不计入知识文档 `docs`），供 `ai-workflow` 类工具（`prompt-studio`、`skill-studio`、`recipe-verifier`）消费。

### Prompt：`prompts/<kebab-case>.md`

- 严格遵循 [`tpl-prompt.md`](./content/00-templates/tpl-prompt.md)：Frontmatter 含 `id`（如 `PRM-POSTER-001`）、`title`、`summary`、`module: 03-parameters-recipes`、`category`（`image-editing` | `image-generation` | `style-analysis` | `diagnosis`）、`status`（`draft` | `verified` | `archived`）、`tags`、`linked_tools: [prompt-studio]`、`source` 与 `variables`。
- `variables` 为参数槽位数组，每项含 `key`（snake_case）、`label`、`type`（`select` | `text` | `number` | `tags`）、`default`，按需含 `options`（`select` 必填）/ `min` / `max`（`number`）；`tags` 默认值为字符串数组，渲染时以「、」连接。
- 正文去除 HTML 注释后即为 Prompt 模板本体，以 `{{variable_key}}` 占位；正文占位符与 `variables` 声明必须一一对应（构建脚本会对不一致项输出警告）。

### Skill：`skills/<skill-name>/`

```text
skills/<skill-name>/
├── SKILL.md          # 纯净的 Agent 规范：Frontmatter 仅含 name / description，正文为执行步骤
├── skill.meta.json   # visual-kit 定制清单（遵循 tpl-skill-meta.json）
├── references/       # （可选）按需查阅的参考资料
└── scripts/          # （可选）确定性计算脚本
```

- `SKILL.md` 不写入任何 visual-kit 管理字段；`id`（如 `SKL-XXX-001`）、`version`、`tags`、`source`、`variables`、`knowledge_slots`（可挂载的 `content/` 文档：`key` / `label` / `default_doc_ids` / `allowed_modules`）与 `optional_scripts`（可选随包脚本：`id` / `label` / `path` / `default_enabled`）全部归 [`tpl-skill-meta.json`](./content/00-templates/tpl-skill-meta.json) 规范的 `skill.meta.json`。
- `skill.meta.json` 的 `name` 必须与目录名及 `SKILL.md` 的 `name` 一致（kebab-case）；拆解原则为「推理归 Prompt、计算归 Script」。
- 构建期 `prompts/*.md` 与 `skills/` 下所有文件（含脚本）会原样同步到 `public/content/`，前端可通过索引中的 `path` 直接读取模板正文或打包；`__pycache__/`、`*.pyc`、`.DS_Store`、`Thumbs.db` 等缓存/临时文件会被自动过滤，不进入索引与同步产物。

### `source` 来源追踪字段

所有 Prompt 与 Skill 均通过结构化 `source` 对象记录出处，子字段均可选填，未知信息保留空字符串，**禁止臆造**：

```yaml
source:
  type: collected   # original（原创）| collected（收集原文）| adapted（基于他人改编）
  platform: ""      # 如 Xiaohongshu / X / GitHub / Midjourney / Internal
  author: ""        # 原作者名称或账号
  url: ""           # 原始链接
  collected_at: ""  # 收集日期 YYYY-MM-DD
  note: ""          # 来源补充说明或改编记录
```

### 入库流程

1. 复制 [`meta-prompt-ingest.md`](./content/00-templates/meta-prompt-ingest.md) 中对应的元提示词给外部 AI，生成参数化 Prompt 或 Skill 骨架；
2. 人工复核骨架、默认值与 `source` 后落库到 `prompts/` 或 `skills/<skill-name>/`；
3. 运行 `npm run build:content`，确认输出 `0 warnings`。

## `content/` 与 `src/tools/` 双向关联规范

为实现知识文档与交互工具的松耦合联动，仓库通过 **ID 契约 + 桥梁层** 建立双向关联：

1. **文档侧声明（`linked_tools`）**：在 Markdown 文档 Frontmatter 中通过 `linked_tools` 声明关联的工具 `id`；构建期由 `scripts/build-content-index.ts` 提取并标准化为 `string[]` 写入 `public/content-index.json`。
2. **工具侧注册（`ToolManifest`）**：在 `src/tools/registry.ts` 的 `TOOL_REGISTRY` 中通过 `React.lazy` 注册每个工具的 `ToolManifest`（位于 `src/tools/modules/<tool-id>/View.tsx`），并在 `relatedDocIds` 中声明反向关联的文档 `id`（如 `TH-COL-001`）。
3. **桥梁层聚合与上下文装配（`src/core/content-tool-bridge.ts`）**：
   - `getToolsForDoc(doc)`：合并文档自身的 `linked_tools` 与注册表中 `relatedDocIds` 命中该文档的工具，去重后返回 `ToolManifest[]`。
   - `getDocsForTool(toolId, allDocs)`：合并目标工具的 `relatedDocIds` 与所有 `linked_tools` 包含 `toolId` 的文档，去重后返回文档列表。
   - `buildToolLaunchContext(doc, assetBaseUrl?)`：将文档的 `id`、`linked_recipes`、`dominant_palette` 及经 `assetBaseUrl` 解析后的参考图组装为 `ToolLaunchContext`，支持以全屏（`mode="full"`）或文档内嵌（`mode="embed"`）形态启动工具。

## 微前端适配与内容组织规范

本仓库在内容组织层面对未来的**微前端架构**进行前置约束，确保后续应用既可作为独立前端运行预览，也可无缝嵌入其他宿主项目作为子应用或侧边面板：

1. **数据与应用解耦**：`content/` 保持为纯静态内容源（仅含 Markdown、JSON Schema/配方与静态媒体资源）。未来通过构建期脚本扫描 `content/` 自动生成静态索引（`content-index.json`），无需后端数据库即可独立或嵌入运行。
2. **资源路径隔离约定**：所有媒体资源集中存放于 `content/assets/` 下且使用全小写 `kebab-case` 扁平路径；Markdown 正文仅书写标准相对路径，禁用绝对路径或外链图床。微前端渲染器在运行时统一拦截相对图片路径并注入 `assetBaseUrl` 前缀，确保嵌入不同宿主域名/子路径时资源稳定加载。
3. **宿主通信契约预留**：
   - **宿主 → 子应用（知识定位）**：宿主传入 `activeTopic` 参数，与文档 Frontmatter 中的全局唯一 `id`（如 `TH-COL-001`、`SOP-DGN-001`）精确匹配，实现从业务界面直达对应知识卡片或排障文档。
   - **子应用 → 宿主（预设回传）**：文档通过 `linked_recipes` 绑定 `content/03-parameters-recipes/recipes/` 下的标准 JSON 预设；用户在子应用中点击案例或风格预设时，触发 `onApplyPreset(standardJson)` 回调将标准参数传递给宿主执行渲染或调色。
4. **`src/tools/` 演进约定**：前端通过 `@tools/*` 别名映射至 `./src/tools/*`，保持与静态内容源解耦演进：
   - `src/tools/types.ts` & `src/tools/registry.ts`：统一工具清单契约（`ToolManifest`、`ToolViewProps`、`ToolLaunchContext`）与按需懒加载注册表。
   - `src/tools/shared/`：无前端框架依赖的核心逻辑与算法层（纯 TypeScript 参数 Schema 校验、预设解析/转换器、WebGL/Shader 调色引擎等）。
   - `src/tools/modules/<tool-id>/`：独立衍生工具切片，实现全屏工作台与文档内嵌双形态视图（`View.tsx`）。

## 前端开发与构建

前端工程位于仓库根目录，默认作为**独立项目**维护与构建，同时支持构建为自包含的**微前端 ESM 子模块**嵌入其他宿主工程（默认启用 Shadow DOM 样式隔离）。

### 安装依赖

```bash
npm install
```

### 独立运行与构建（默认模式）

```bash
npm run dev       # 自动构建内容索引并启动本地开发服务器（入口：src/entry-standalone.tsx）
npm run typecheck # 执行 TypeScript 类型检查（tsc --noEmit）
npm run build     # 构建内容索引并输出独立静态站点到 dist/standalone/
npm run preview   # 本地预览 dist/standalone/ 构建产物
npm run deploy    # 构建独立静态站点并通过 Wrangler CLI 一键部署至 Cloudflare
```

### Cloudflare 静态部署（Workers Static Assets）

本项目支持纯静态托管部署至 **Cloudflare Workers Static Assets**（零服务端运行时，不引入任何后端代码）：

- **Git 集成自动构建部署**：在 Cloudflare Dashboard（Workers & Pages → Import a repository）关联本仓库后，按以下参数配置即可：
  - **Build command**：`npm run build`（自动触发 `prebuild` 生成内容索引并输出至 `dist/standalone/`）
  - **Deploy command**：`npx wrangler deploy`（自动读取根目录 `wrangler.toml` 中的 `[assets]` 目录 `./dist/standalone`）
  - **Node.js 版本**：由根目录 `.node-version`（`22`）自动锁定
- **Wrangler CLI 本地一键部署**：根目录已配置轻量 `wrangler.toml`（仅声明静态资产目录，不含任何账号密钥），首次执行 `npx wrangler login` 登录后即可运行：
  ```bash
  npm run deploy
  ```
- **缓存与跨域响应头**：`public/_headers` 会在构建时自动复制到 `dist/standalone/_headers`，为 `/assets/*` 配置强缓存、为 `/`、`/index.html` 与 `/content-index.json` 配置协商缓存，并为 `/content/*` 与 `/content-index.json` 开启 `Access-Control-Allow-Origin: *` 便于外部宿主通过 `assetBaseUrl` 跨域加载。
- **路由说明**：独立站点采用 Hash 路由（`window.location.hash`），静态部署天然兼容，无需 `_redirects` SPA 回退规则。

### 微前端 / 子模块构建与嵌入

```bash
npm run build:micro  # 构建自包含 ESM 与类型声明到 dist/micro/
```

宿主工程将本仓库作为子模块（如 Git Submodule / Workspace / 本地依赖 `"visual-kit": "file:./submodules/visual-kit"`）引入后，可通过以下任一方式挂载（无需额外引入独立 CSS）：

```ts
// 方式 A：命令式 API（使用预构建产物，自带 TypeScript 类型）
import { mount, unmount } from 'visual-kit';

mount(container, {
  assetBaseUrl: '/assets/visual-kit',
  activeTopic: 'TH-COL-001',
});

unmount(container);
```

```html
<!-- 方式 B：Web Component（宿主中执行 import 'visual-kit' 完成注册） -->
<visual-kit-app
  asset-base-url="/assets/visual-kit"
  active-topic="TH-COL-001"
></visual-kit-app>
```

> 若宿主工程本身基于 Vite / TypeScript 并希望直接源码联调，可改用 `import { mount, unmount } from 'visual-kit/source'`。
