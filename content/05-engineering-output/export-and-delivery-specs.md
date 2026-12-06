---
id: "ENG-OUT-001"
title: "面向目标媒介的导出与交付规格"
summary: "明确导出交付副本与可编辑母版的边界，建立色彩空间标记、像素尺寸、锐化验收与隐私元数据脱敏的标准化导出契约。"
module: "05-engineering-output"
status: draft
tags: ["engineering-output", "export", "color-space", "srgb", "metadata", "delivery"]
feature_potential: preset-data
target_feature: "导出交付规格校验与配置生成器"
linked_recipes: ["PRESET_001"]
---

# 面向目标媒介的导出与交付规格

## 症状识别（When）

- 导出的图片在浏览器、微信或外部看图器打开时色彩明显发灰、偏暗或过饱和（色彩空间未正确标记或错用广色域）。
- 导出文件直接覆盖原始文件或可编辑母版，导致无法二次无损修改。
- 误以为在导出框里把 `PPI` 从 72 改成 300 就能“提高分辨率”，或导出 JPEG 时盲目锁定画质 100 造成体积暴涨却无可见画质收益。
- 公开分享的作品意外携带了家庭住址 GPS 坐标、机身序列号或个人身份元数据。

## 根因分析（Why）

- **交付物定位**：导出文件（Export）只是面向特定接收渠道的**交付表现副本**，绝不替代原始 RAW 与可编辑母版（Editable Master）；文件格式、像素尺寸、ICC 色彩配置文件与元数据保留策略均应由**最终接收者与展示媒介**倒推决定。
- **常见媒介差异**：嵌入 ICC 标记的 **sRGB JPEG** 是常规 SDR 网页与社交平台的稳妥基线；而印刷服务商、广色域 HDR 屏幕或归档用途可能明确要求 Adobe RGB / Display P3 / TIFF 等不同规格。
- **PPI 误区**：`PPI` 元数据仅描述打印物理映射密度，**本身不改变图像的实际像素宽高尺寸**。

## 决策路径（If-Then）

- **If** 准备面向网页、客户或印刷渠道导出成品 → **Then** 先拟定一份简明**输出契约（Output Contract）**，明确四项指标：目标媒介、最大长边像素尺寸、目标色彩空间与元数据保留/剥离策略（可参照 [`PRESET_001.json`](../03-parameters-recipes/recipes/PRESET_001.json) 中的 `export` 字段结构）。
- **If** 执行软件导出落盘 → **Then** 始终使用新文件名导出至独立的**交付文件夹（Delivery Folder）**，与原片目录和母版目录物理隔离。
- **If** 导出任务完成 → **Then** **在修图软件之外**的独立看图器或浏览器中重新打开实际交付文件，逐项核查嵌入的 ICC 色彩配置、实际像素尺寸、输出锐化强度与文件体积；若对外公开或客户要求脱敏，核验 GPS 与敏感身份元数据已彻底清除。

## 校验红线

- **绝不覆盖原片与可编辑母版**。
- 不把“输出锐化（Output Sharpening）”当作修复前期失焦的手段。
- 质量参数不盲从 100，一切以**脱离编辑器后的实际交付文件视觉核验**为准。

## 工具/产品转化构想

可转化为「导出交付规格校验与配置生成器」（`preset-data`）：按目标平台（Web SDR / 印刷 / 归档）生成标准化 `export` JSON 配置，并检查待发布图像的 ICC 标记、长边像素与 EXIF 隐私字段。已同步登记至 [FEATURE-BACKLOG.md](../../FEATURE-BACKLOG.md)。

## 参考资料

- [Export photos: basic workflow / 导出照片：基础流程](https://helpx.adobe.com/lightroom-classic/help/exporting-photos-basic-workflow.html) — Adobe
