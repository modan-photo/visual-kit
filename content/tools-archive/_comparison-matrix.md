---
is_matrix: true
title: "Tool Selection & Comparison Matrix"
summary: "Modan Visual 工具箱全局选型指南、四大分类任务路由与高频易混工具防重叠边界总表。"
---

本矩阵用于帮助创作者与调色师在进入具体工作台前快速完成**任务到工具的精准路由**，并明确界定相近工具之间的职责边界，防止功能重叠与误用。

## 1. 按任务选工具（“我想做 X → 打开 Y”）

| 所属分类 | 我想完成的任务（X） | 推荐打开的工具（Y） | 状态 |
| :--- | :--- | :--- | :---: |
| **`shader-algo`** | 检查样片曝光区带（False Color / IRE）、眯眼明暗块面（Squint Test）、单通道噪点、直方图与肤色矢量示波器，或调校黑白通道混合 | **Visual Diagnostics & Shader Lab** (`webgl-previewer`) | `beta` |
| **`shader-algo`** | 理解或复现双光源混合偏色（如暖钨丝灯 + 冷窗光、荧光灯绿偏 + 日光），演示 Kelvin / Duv 白平衡校正的物理取舍 | **White Balance & Mixed-Light Cast Simulator** (`wb-mixed-light-sim`) | `beta` |
| **`preset-data`** | 导入/转换 Lightroom `.xmp`、Capture One `.costyle` 与 Modan Visual 标准 JSON 配方，并在 18% 灰背板上做完整风格调色与导出入库 | **Style / Look Designer** (`preset-parser`) | `beta` |
| **`ai-workflow`** | 从参数化提示词模板库挑选模板，填槽微调构图/风格/约束变量，实时对比改动并复制纯净 Prompt 给生图或修图模型 | **Prompt Studio** (`prompt-studio`) | `beta` |
| **`ai-workflow`** | 定制可复用的 Agent Skill 包，挂载 `content/` 知识切片、开关 Python 校验脚本、执行美学冲突 Lint 并导出 `.zip` / System Prompt / IDE Rules | **Skill Studio** (`skill-studio`) | `beta` |
| **`ui-helper`** | 计算曝光倒易律（光圈/快门/ISO 等效 EV）、跨画幅等效焦距、超焦距景深与星空 NPF 安全快门 | *Exposure Reciprocity, DoF & Equivalence Calculator* (`exposure-dof-calc`) | `planned` |
| **`ui-helper`** | 在 18% 标准中性灰背板上进行双图前后对比（卷帘/并排/闪烁/差异）、同时对比背景切换与 1:1 同步缩放检视 | **Before / After Neutral-Gray Proofing Compare** (`before-after-slider`) | `beta` |
| **`ai-workflow`** | 将 Prompt / Skill 的 AI 产出与参考静帧和检查清单对照，推动资产从 `draft` 晋级为 `verified` | *Agent Output & Recipe Verifier* (`recipe-verifier`) | `planned` |

## 2. 高频易混工具边界表

### A. 图像与色彩类三大工作台：`Style / Look Designer` vs `Visual Diagnostics & Shader Lab` vs `White Balance & Mixed-Light Cast Simulator`

| 对比维度 | Style / Look Designer (`preset-parser`) | Visual Diagnostics & Shader Lab (`webgl-previewer`) | White Balance & Mixed-Light Cast Simulator (`wb-mixed-light-sim`) |
| :--- | :--- | :--- | :--- |
| **一句话定位** | **风格创作与预设转换台**（编辑、转换、导出调色配方） | **客观视觉诊断实验室**（只读检视曝光、色度、块面与通道质量） | **混合光源物理模拟台**（教学与预演双光源偏色与白平衡取舍） |
| **核心操作对象** | 全局调色参数（曝光、曲线、HSL、三区调色、颗粒/暗角）与 `.xmp`/`.costyle`/`.json` 预设 | 样片本身的光学与信号指标（False Color、Squint、R/G/B 隔离、直方图/矢量示波器、B&W 通道混合） | 两个物理光源（Light A / Light B）的 Kelvin/Duv 光谱、空间混合几何与相机白平衡增益 |
| **是否导出可入库配方** | **是**（支持下载 `.json` 入库、保存本地草稿、回传 Recipes） | **否**（配方仅只读载入用于诊断，不提供曲线/HSL 编辑与导出） | **否**（专注物理光学模拟与吸管取样验证，不产出风格滤镜） |
| **典型误用红线** | 不要用它来查肤色矢量偏移或做假彩色 IRE 曝光审计 | 不要用它来替代完整调色台做 HSL/三区色彩风格化 | 不要用它来做常规照片后期调色或导出 Lightroom 预设 |

### B. AI 工作流双工作台：`Prompt Studio` vs `Skill Studio`

| 对比维度 | Prompt Studio (`prompt-studio`) | Skill Studio (`skill-studio`) |
| :--- | :--- | :--- |
| **一句话定位** | **单次任务提示词编译器**（面向具体生图/修图/单图分析任务） | **多步骤 Agent 能力打包器**（面向可复用工作流与知识挂载） |
| **底层资产目录** | `content/03-parameters-recipes/prompts/*.md` | `content/03-parameters-recipes/skills/<name>/` |
| **核心定制项** | 填充 `{{variable}}` 参数槽位、注入风格摘要/标签、保存个人变体 | 配置规则变量、挂载 `content/` 知识切片（`references/`）、开关可选脚本（`scripts/`） |
| **交付产物** | 一段纯净、无占位符的最终 Prompt 文本（或 `.md` 文件） | 完整 Agent Skill `.zip` 压缩包、System Prompt 或 IDE Rules |
| **防重叠红线** | 不打包脚本与多文件知识目录；一次交付即用即走 | 不用于拼装单张海报/单次修图的临时生图提示词 |
