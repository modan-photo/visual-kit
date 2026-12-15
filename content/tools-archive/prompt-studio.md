---
tool_id: "prompt-studio"
title: "Prompt Studio"
category: ai-workflow
status: beta
one_liner: "参数化视觉提示词工作台：挑选策展模板、调校变量槽位并注入知识库风格摘要，实时高亮改动并复制纯净 Prompt。"
similar_tools:
  - skill-studio
related_docs:
  - TH-PSY-001
  - SOP-P2P-001
---

## 1. 核心定位与边界

### 核心作用

- 消费 `content/03-parameters-recipes/prompts/*.md` 中的结构化提示词模板，将散落的生图/修图/风格分析提示词转化为带强类型表单（`select` / `text` / `number` / `tags`）的参数化工作台。
- 支持**实时渲染预览 + 改动高亮（Show Changes）**、未解析占位符校验、Token/字符数估算、一键从知识库（`02-aesthetics-style-dna` / `06-case-studies`）注入风格摘要或标签、保存个人参数变体（Variants）。
- 内置 `Ingest New Prompt` 编排器，可将原始提示词批量编译为标准元提示词，辅助将新提示词规范化入库。

### 明确不做什么（防重叠红线）

- **不承担多文件 Agent Skill 打包**：不挂载完整 `references/` 知识切片目录、不开关可执行 Python 脚本、不执行跨文件 Skill Lint 或导出 `.zip` / IDE Rules。
- **不承担图像像素级调色**：不处理 `.xmp` / `.costyle` 或 WebGL 实时像素渲染。
- **防重叠原则**：凡目标是“产出一段即拷贝即用的单次生图/修图/单图分析提示词”，使用 `prompt-studio`；若目标是“构建一套带参考文档、脚本与多步 SOP 的可复用 Agent 能力包”，请转向 `skill-studio`。

## 2. 适用场景与使用方法

### 典型适用场景

- **高频生图/修图复用**：在海报排版、人像修图、风格迁移等任务中，固定经过验证的提示词骨架，仅替换主体、构图、色彩与约束变量。
- **知识库风格联动**：从美学笔记或电影拉片案例中直接注入风格摘要/标签到提示词的 `style` 槽位，避免手工反复改写术语。
- **团队提示词资产入库**：通过 `Ingest New Prompt` 将收集到的优秀原始 Prompt 标准化为带 `source` 出处追踪与 `variables` 声明的 Markdown 模板。

### 操作流程（输入 → 核心步骤 → 输出）

1. **输入**：在模板库按分类（`Image Editing` / `Image Generation` / `Style Analysis` / `Diagnosis`）、输入模式（图生图 / 文生图）或语言筛选并选中一个模板。
2. **核心步骤**：
   - 在 `PARAMETERS` 表单中修改各分组变量（`Core` / `Composition` / `Style` / `Typography` / `Constraints`），或点击 `Inject from Archive` 从知识库注入风格摘要/标签；
   - 在 `LIVE PREVIEW` 区开启 `SHOW CHANGES` 核对变量替换结果，确认无未解析的 `{{placeholder}}`；
   - 按需点击 `SAVE VARIANT` 将常用参数组合保存为本地变体。
3. **输出与下游去向**：点击 `COPY PROMPT` 复制纯净无占位符的最终提示词粘贴到任意 AI 生图/对话工具，或点击 `DOWNLOAD .MD` 归档保存。

## 3. 相似工具区分

| 对比维度 | Prompt Studio (`prompt-studio`) | Skill Studio (`skill-studio`) |
| :--- | :--- | :--- |
| **核心职责** | 单次任务的提示词参数化编译与变体管理 | 多步骤 Agent Skill 的知识挂载、脚本编排与打包导出 |
| **底层数据源** | `content/03-parameters-recipes/prompts/*.md` | `content/03-parameters-recipes/skills/<name>/` |
| **知识库集成方式** | 将单篇笔记的摘要或标签**插入**到某个文本/标签槽位 | 将多篇完整知识切片作为 `references/` **挂载**进 Skill 目录树 |
| **交付形态** | 单段纯净 Prompt 文本或 `.md` 文件 | `.zip` 完整 Skill 包、System Prompt 或 IDE Rules |
| **何时优先选它** | 需要快速微调参数并复制一段提示词给图像/文本模型立即执行 | 需要为 Agent / IDE 装配长期复用的多步骤视觉审片或调色工作流 |

## 4. 关联理论与进阶阅读

- **TH-PSY-001（以证据为起点的作品分析框架）**：在编写或微调 `style-analysis` / `diagnosis` 类提示词时，确保输出维度具备可验证视觉证据。
- **SOP-P2P-001（可重复的 RAW 后期处理流程 SOP）**：为修图类提示词定义清晰的步骤顺序与约束边界。
