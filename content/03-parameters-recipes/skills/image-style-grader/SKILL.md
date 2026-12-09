---
name: image-style-grader
description: Analyze a photograph's exposure, tonal distribution, color palette and memory colors, then produce a structured visual diagnosis and a standardized color grading recipe (preset.schema.json) grounded in mounted style DNA and troubleshooting SOP references. Trigger when the user asks to diagnose a photo, reverse-engineer a film/editorial look, match a reference palette, or generate a Lightroom / Capture One / JSON grading recipe.
---

## 概述

对输入照片执行「客观量化 → 视觉诊断 → 参数处方」三阶段分析，并按以下定制配置交付结果：

- 目标输出形态：`{{output_format}}`
- 肤色与记忆色策略：`{{skin_protection}}`
- 目标画幅约束：`{{target_aspect_ratio}}`
- 风格化调色强度：`{{grading_intensity}}` / 100

## 输入

- 待分析的原始照片路径（JPG / PNG / TIFF / WebP 等常见栅格格式）；
- 可选：用户期望的参考风格描述或目标情绪关键词；
- 已随包挂载的参考资料（位于 `references/`）。

## 执行步骤

1. **[脚本] 客观像素与元数据采样**
   - 若随包包含 `scripts/analyze_image.py`，优先执行：
     `python scripts/analyze_image.py <image_path> --squint`
   - 读取返回的 JSON 指标（画幅与尺寸、EXIF 关键参数、亮度均值、高光/暗部溢出比例、5 色主色卡 Hex），严禁凭主观猜测替代像素统计。
   - 若脚本未随包启用或本地缺少运行环境，在诊断开头明确标注「未执行像素量化，以下为视觉目测判断」。

2. **[推理] 查阅边界与知识参考**
   - 必读 `references/schema-guardrails.md`，确认全部滑块数值范围与记忆色/肤色红线。
   - 按需查阅 `references/` 下挂载的风格 DNA 与诊断 SOP 切片（如 `references/kb-*.md`），提取本次调色需要遵循的影调分布、反差结构与色偏倾向。

3. **[推理] 视觉诊断与问题定位**
   - 结合脚本量化结果（及眯眼测试图的明度块面）诊断画面当前状态：曝光落点、高光/暗部裁切风险、白平衡与混合光源偏色、主体与背景的明度分离度。
   - 检查是否需要按 `{{target_aspect_ratio}}` 给出构图裁切建议。

4. **[推理] 生成分级参数处方**
   - 根据 `{{grading_intensity}}`（1–100）按比例缩放对比度、色彩分级饱和度与 HSL 偏移幅度；数值严格受 `references/schema-guardrails.md` 边界约束。
   - 严格执行 `{{skin_protection}}`：当处于严格保护模式时，橙色/红色通道色相与饱和度偏移不得突破记忆色红线。
   - 按 `{{output_format}}` 组织最终交付内容。

## 输出格式

1. **客观量化摘要**（若已运行脚本）：列出画幅、亮度均值、高光/暗部溢出比与 5 色 Hex 色卡。
2. **诊断与调整路径**：按「曝光与反差 → 白平衡与影调曲线 → 色彩分级与 HSL → 细节与画幅」给出分步依据。
3. **标准配方产出**：依据 `{{output_format}}` 输出合法的 `preset.schema.json` JSON 块和/或 Lightroom / Capture One 参数映射表。

## 异常与回退

- 若图片高光或暗部溢出比例超过 5%，先给出曝光/动态范围补救建议，再提供克制的风格化参数，避免继续拉大反差导致细节彻底丢失。
- 若目标风格与 `{{skin_protection}}` 存在冲突，优先遵守肤色保护约束并在说明中标注妥协项。
