---
tool_id: "skill-studio"
title: "Skill Studio"
category: ai-workflow
status: beta
one_liner: "Agent Skill 装配与打包工作台：配置基础或自定义 Skill，按需挂载知识库切片与 Python 脚本，执行冲突 Lint 并导出 .zip / System Prompt / IDE Rules。"
similar_tools:
  - prompt-studio
related_docs:
  - SOP-P2P-001
  - ENG-OUT-002
---

## 1. 核心定位与边界

### 核心作用

- 消费 `content/03-parameters-recipes/skills/<name>/`（`SKILL.md` + `skill.meta.json` + 可选 `references/` / `scripts/`），或通过 `Custom Skill Composer` 从零装配新的 Agent Skill。
- 支持**渐进式披露知识挂载（Knowledge Mounting）**：按模块白名单将 `content/01~07` 的知识文档切片挂载到 Skill 的 `references/` 目录中；支持按需开关确定性计算脚本（`scripts/`）。
- 内置实时 **Build Inspector 与美学/结构冲突 Linter**（检测 `name` 规范、缺失引用、脚本开关一致性、强风格化与肤色保护冲突以及 Token 预算），最终导出标准 `.zip` 包、System Prompt 或 IDE Rules。

### 明确不做什么（防重叠红线）

- **不承担单次生图/修图提示词填槽**：不针对单张海报或一次性修图提供细粒度 `image-generation` 变体微调与原文对照。
- **不执行本地脚本或调用外部大模型 API**：本工具为纯静态打包与校验工作台，脚本与 Skill 包由用户在目标 Agent / IDE 环境中执行。
- **防重叠原则**：凡需要“即填即拷的单次任务提示词”，使用 `prompt-studio`；凡需要“装配可复用的多步骤 Agent 能力、挂载知识切片与脚本并打包分发”，使用 `skill-studio`。

## 2. 适用场景与使用方法

### 典型适用场景

- **打造专属视觉审片 / 调色 Agent**：基于仓库现有 Skill 或空白模板，挂载特定题材的拍摄 SOP（如人像/夜景）与风格 DNA，打包为 `.zip` 安装到 AI Agent 中。
- **团队 IDE Rules 统一分发**：将知识库中的工程交付规范与美学红线装配成 Skill，一键复制为 `IDE Rules` 或 `System Prompt` 共享给团队成员。
- **发布前静态体检**：利用内置 Linter 提前发现 `SKILL.md` 体积超标、断链引用或“高风格化强度 vs 严格肤色保护”等参数矛盾。

### 操作流程（输入 → 核心步骤 → 输出）

1. **输入**：在 Skill 目录中选择一个既有基础 Skill，或点击 `COMPOSE FROM SCRATCH` 进入自定义装配模式（也可从知识文档上下文一键带入自动挂载）。
2. **核心步骤**：
   - 在 `Configure` 区域调整 Skill 参数变量（或编辑自定义 Skill 的名称、触发描述与 Markdown 工作流）；
   - 在 `KNOWLEDGE MOUNTING` 中勾选需要随包挂载的 `content/` 文档切片；
   - 在 `OPTIONAL SCRIPTS` 中按需启用/禁用确定性计算脚本；
   - 在 `BUILD INSPECTOR` 中查看虚拟文件树、总 Token 估算与 `INSPECT LINT` 冲突报告，消除错误与警告。
3. **输出与下游去向**：点击 `DOWNLOAD .ZIP` 导出完整可安装的 Skill 压缩包，或一键复制 `SYSTEM PROMPT` / `IDE RULES` 粘贴至目标 Agent 或代码编辑器；如需保存常用组合，可使用 `SAVED CONFIGS` 留存本地配置。

## 3. 相似工具区分

| 对比维度 | Skill Studio (`skill-studio`) | Prompt Studio (`prompt-studio`) |
| :--- | :--- | :--- |
| **核心职责** | 多步骤 Agent 能力装配、知识切片挂载、冲突 Lint 与跨端打包 | 单次生图/修图/分析提示词的变量填槽与纯净拷贝 |
| **底层数据源** | `content/03-parameters-recipes/skills/<name>/` + `content/01~07` 切片 | `content/03-parameters-recipes/prompts/*.md` |
| **工程校验能力** | 结构 Lint + 引用完整性检查 + 美学参数冲突检测 + Token 预算 | 占位符完整性校验 + 改动高亮 + Token/字符估算 |
| **交付形态** | `.zip` Skill 包（含 `references/`、`scripts/`）、System Prompt、IDE Rules | 单段纯净 Prompt 文本或 `.md` 文件 |
| **何时优先选它** | 需要组装长期复用、带参考知识与脚本的 Agent 工作流 | 需要快速改参数并复制单条提示词立即生图或分析 |

## 4. 关联理论与进阶阅读

- **SOP-P2P-001（可重复的 RAW 后期处理流程 SOP）**：为后期审片与调色类 Skill 提供可复现的步骤骨架。
- **ENG-OUT-002（文件命名、元数据与可靠交付规范）**：遵循规范化的目录命名与可追溯交付原则。
