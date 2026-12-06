# Visual Kit

`visual-kit` 是一个**视觉美学与后期调色知识沉淀 + 工具转化**一体化仓库。一方面以结构化方式积累色彩科学、影调理论、风格 DNA、排障 SOP 与经典案例；另一方面将可算法化、可交互化、可数据化的知识点转化为配套工具与应用。

## 顶层目录职责

仓库采用**数据与应用解耦**的顶层结构，分为纯静态知识内容层（`content/`）与工具应用层（`tools/`）：

```text
./
├── README.md
├── FEATURE-BACKLOG.md
├── content/                       # 纯静态数据源（Markdown / JSON / 媒体资源）
│   ├── 00-templates/              # 标准化 Markdown 文档模板
│   ├── 01-theory-foundation/      # 底层视觉与色彩理论
│   ├── 02-aesthetics-style-dna/   # 胶片乳剂、色彩搭配与光影物理风格基因库
│   ├── 03-parameters-recipes/     # 参数 Schema、原始预设与标准化调色配方（JSON）
│   ├── 04-troubleshooting-sop/    # 画面诊断、题材 SOP 与前期到后期工作流
│   ├── 05-engineering-output/     # 色彩管理、导出规格与交付工程规范
│   ├── 06-case-studies/           # 电影、摄影与绘画艺术的拉片与视觉拆解
│   ├── 07-gear-and-hardware/      # 摄影设备科普、光学滤镜、控光与校色硬件指南
│   └── assets/                    # 统一静态图片资源目录（cases / film / diagrams / gear）
├── site/                          # 前端站点与微前端子模块工程（React + TypeScript + Vite + Tailwind CSS v4）
└── tools/                         # 衍生工具与核心算法模块（按独立子目录演进）
```

- **`content/`（纯静态内容与参数资产）**：仅包含 Markdown 文档、JSON Schema/配方与静态媒体资源，不混入任何前端构建产物或业务代码。
- **`tools/`（配套工具与应用）**：承载由 `content/` 衍生开发的工具与微前端应用项目（如预设解析器、WebGL/Shader 预览器、知识库独立/嵌入式子应用等）。当前保持为空目录，后续按需以独立子目录形式新增。
- **`FEATURE-BACKLOG.md`**：追踪从 `content/` 提炼并计划落地到 `tools/` 的工具化需求清单。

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
feature_potential: none # none | ui-helper | shader-algo | preset-data
target_feature: ""
linked_recipes: [] # 关联 content/03-parameters-recipes/recipes/ 下的标准预设 ID 或文件名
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
- `target_feature`：若 `feature_potential` 非 `none`，填写对应的目标功能名并同步登记到 [FEATURE-BACKLOG.md](./FEATURE-BACKLOG.md)。
- `linked_recipes`：关联 `content/03-parameters-recipes/recipes/` 下的标准预设 ID 或文件名，用于在点击案例/风格时触发预设应用回调。

## 微前端适配与内容组织规范

本仓库在内容组织层面对未来的**微前端架构**进行前置约束，确保后续应用既可作为独立前端运行预览，也可无缝嵌入其他宿主项目作为子应用或侧边面板：

1. **数据与应用解耦**：`content/` 保持为纯静态内容源（仅含 Markdown、JSON Schema/配方与静态媒体资源）。未来通过构建期脚本扫描 `content/` 自动生成静态索引（`content-index.json`），无需后端数据库即可独立或嵌入运行。
2. **资源路径隔离约定**：所有媒体资源集中存放于 `content/assets/` 下且使用全小写 `kebab-case` 扁平路径；Markdown 正文仅书写标准相对路径，禁用绝对路径或外链图床。微前端渲染器在运行时统一拦截相对图片路径并注入 `assetBaseUrl` 前缀，确保嵌入不同宿主域名/子路径时资源稳定加载。
3. **宿主通信契约预留**：
   - **宿主 → 子应用（知识定位）**：宿主传入 `activeTopic` 参数，与文档 Frontmatter 中的全局唯一 `id`（如 `TH-COL-001`、`SOP-DGN-001`）精确匹配，实现从业务界面直达对应知识卡片或排障文档。
   - **子应用 → 宿主（预设回传）**：文档通过 `linked_recipes` 绑定 `content/03-parameters-recipes/recipes/` 下的标准 JSON 预设；用户在子应用中点击案例或风格预设时，触发 `onApplyPreset(standardJson)` 回调将标准参数传递给宿主执行渲染或调色。
4. **`tools/` 演进约定**：`tools/` 目录当前保持干净，不预先初始化脚手架；后续按需按职责分层创建独立子目录：
   - `tools/core/`：无前端框架依赖的核心逻辑层（纯 TypeScript 参数 Schema 校验、预设解析/转换器、WebGL/Shader 调色引擎等）。
   - `tools/kb-app/`：支持「独立运行预览」与「微前端子应用 / 侧边面板」双入口的视图应用层。

## 前端开发与构建（`site/`）

前端工程收敛在 `site/` 目录下，默认作为**独立项目**维护与构建，同时支持构建为自包含的**微前端 ESM 子模块**嵌入其他宿主工程（默认启用 Shadow DOM 样式隔离）。

### 安装依赖

```bash
cd site
npm install
```

### 独立运行与构建（默认模式）

```bash
cd site
npm run dev        # 启动本地开发服务器（入口：site/src/entry-standalone.tsx）
npm run typecheck  # 执行 TypeScript 类型检查（tsc --noEmit）
npm run build      # 构建独立静态站点到 site/dist/standalone/
npm run preview    # 本地预览 site/dist/standalone/ 构建产物
```

### 微前端 / 子模块构建与嵌入

```bash
cd site
npm run build:micro  # 构建自包含 ESM 与类型声明到 site/dist/micro/
```

宿主工程将本仓库作为子模块（如 Git Submodule / Workspace / 本地依赖 `"visual-kit": "file:./submodules/visual-kit/site"`）引入后，可通过以下任一方式挂载（无需额外引入独立 CSS）：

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
