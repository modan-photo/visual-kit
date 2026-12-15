---
tool_id: "preset-parser"
title: "Style / Look Designer"
category: preset-data
status: beta
one_liner: "双向 .xmp / .costyle / JSON 调色预设转换与风格工作台：在 18% 标准中性灰背板上实时 WebGL2 调色并导出可入库配方。"
similar_tools:
  - webgl-previewer
  - wb-mixed-light-sim
related_docs:
  - ENG-OUT-001
  - DNA-CLR-001
  - SOP-P2P-001
---

## 1. 核心定位与边界

### 核心作用

- 实现 **Lightroom (`.xmp`)、Capture One (`.costyle`) 与 Modan Visual 标准 JSON 配方**的双向解析、归一化映射与诊断提示（自动识别内嵌 3D LUT、局部蒙版、未映射厂商字段及异常曲线点）。
- 在 18% 标准中性灰校色舞台上提供实时 WebGL2 调色工作台：涵盖基础光影、RGB/单通道参数与点曲线（Tone Curve）、8 色 HSL、三区色彩分级（Color Grading）以及颗粒/暗角效果。
- 支持加载档案库系列配方（Fujifilm / Sony / Cinema / Film）、保存本地草稿、复制标准 JSON 或生成符合仓库 Schema 的 `.json` 文件直接入库至 `content/03-parameters-recipes/recipes/`。

### 明确不做什么（防重叠红线）

- **不承担专业信号诊断实验室职责**：不内置 False Color 曝光区带、Squint Test 模糊块面分析、R/G/B 单通道隔离或实时矢量示波器。
- **不承担双光源空间混合偏色模拟**：仅提供全局白平衡偏移（Temperature / Tint），不模拟双物理光源的线性/径向/明暗分区混合。
- **防重叠原则**：凡需要“编辑、转换、保存或导出调色配方”都在本工具完成；若需对调色结果做假彩色或肤色矢量示波器审计，请将配方载入 `webgl-previewer`。

## 2. 适用场景与使用方法

### 典型适用场景

- **跨软件预设迁移与标准化**：将 Lightroom `.xmp` 或 Capture One `.costyle` 拖入工作台，转换为可版本管理、可跨端复用的 Modan Visual 标准 JSON 配方，并检查是否有无法参数化的 LUT/蒙版提示。
- **从既有配方派生新风格**：从 `Style Library` 载入某一系列基准预设，微调曲线、HSL 与三区调色，记录 `derived_from` 血缘后下载新 `.json` 入库。
- **快速试片与草稿对比**：上传本地样片，通过 `Before / After` 分屏与 `Hold Original` 实时评估不同风格配方在 18% 灰背板上的真实观感。

### 操作流程（输入 → 核心步骤 → 输出）

1. **输入**：拖拽或导入 `.xmp` / `.costyle` / `.json` 文件、直接粘贴预设文本，或从顶部下拉菜单 / `Style Library` 选择既有档案配方；按需上传本地测试样片。
2. **核心步骤**：
   - 查看解析诊断条（若有 `WARNING` 或未映射字段，确认是否含 LUT/局部蒙版）；
   - 在右侧 `LOOK PARAMETERS` 面板依次调整 `Light & Tone`、`Tone Curve`、`Color & HSL`、`Color Grading` 与 `Effects`；
   - 使用画布上方工具条切换 `BEFORE / AFTER` 分屏、`HOLD ORIGINAL` 或 `B&W LUMA` 检查影调层次。
3. **输出与下游去向**：
   - 点击 `SAVE` 存为本地草稿或直达 `Recipes` 页面查看；
   - 点击 `COPY JSON` 复制标准配方，或点击 `SAVE .JSON` 填写 `meta`（名称、ID、系列、标签）下载标准文件放入 `content/03-parameters-recipes/recipes/` 并运行 `npm run build:content` 入库。

## 3. 相似工具区分

| 对比维度 | Style / Look Designer (`preset-parser`) | Visual Diagnostics & Shader Lab (`webgl-previewer`) | White Balance & Mixed-Light Cast Simulator (`wb-mixed-light-sim`) |
| :--- | :--- | :--- | :--- |
| **核心职责** | 预设解析转换、全参数风格创作与标准 JSON 导出 | 只读视觉诊断、示波器分析与黑白通道滤镜实验 | 双光源空间偏色物理模拟与白平衡取舍教学 |
| **输入资产** | `.xmp` / `.costyle` / `.json` 预设 + 样片 | 样片 + 只读档案配方 | 样片 + 双光源 Kelvin/Duv 与空间混合几何 |
| **核心输出** | 标准化 `.json` 配方、本地草稿、诊断报告 | False Color / 示波器读数与客观问题定位 | 混光白平衡取舍策略 |
| **何时优先选它** | 需要导入转换外部预设、精细调色并保存/导出配方 | 需要客观审计曝光、肤色线、单通道噪点或眯眼块面 | 需要研究双光源混合偏色成因与相机白平衡增益 |

## 4. 关联理论与进阶阅读

- **ENG-OUT-001（面向目标媒介的导出与交付规格）**：了解色彩空间、交付规格与标准化参数契约。
- **DNA-CLR-001（黑白影调与通道映射美学）**：结合 `B&W LUMA` 预览检验调色配方的明度骨架。
- **SOP-P2P-001（可重复的 RAW 后期处理流程 SOP）**：遵循“校正 → 影调 → 风格化”的顺序构建可复用配方。
