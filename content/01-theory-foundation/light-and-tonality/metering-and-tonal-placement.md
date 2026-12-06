---
id: "TH-TON-002"
title: "测光与影调定位"
summary: "阐明反射式测光表的中灰基准局限、曝光补偿逻辑及 JPEG 直方图与 RAW 宽容度余量之间的差异。"
module: "01-theory-foundation/light-and-tonality"
status: draft
tags: ["metering", "tonal-placement", "histogram", "exposure-compensation", "raw-headroom"]
feature_potential: ui-helper
target_feature: "曝光参数等效换算与 EV 模拟器"
linked_recipes: []
---

# 测光与影调定位

## 核心原理

机内反射式测光表（Reflected-Light Meter）仅能响应场景反射进入镜头的光量，它并不知道被摄体在真实视觉中应当呈现为洁白的雪地还是深色织物，因此测光建议值必须结合创作意图进行人为诠释与影调定位（Tonal Placement）。

- **测光模式与权重**：评价/矩阵、中央重点或点测光模式改变的是采样区域大小与权重分布，而非改变测光表将目标归中为中灰的底层逻辑。
- **曝光补偿行为差异**：曝光补偿（Exposure Compensation）用于偏移自动/半自动曝光决策；在固定 ISO 的手动模式（M 档）下，它通常仅移动测光指示标尺，而在启用自动 ISO（Auto ISO）时则可能直接改变实际感光度行为。
- **JPEG 直方图与 RAW 余量**：相机回放中看到的直方图与高光溢出警告基于机内 JPEG 渲染生成，受机内曲线、对比度与白平衡影响，并不能直接等同于 RAW 原始数据的真实高光余量（RAW Headroom）。

## 后期实战中的表现（误区/正确做法）

### 常见误区

- 将测光标尺归零（Centered Meter）等同于曝光正确，导致拍白墙发灰、拍黑布过亮。
- 为了消灭画面中每一处微小的镜面高光（Specular Highlights）而过度压暗整张照片，造成主体与暗部信噪比严重恶化。
- 盲目迷信机背 JPEG 警告，未对比实际 RAW 解码后的可恢复空间。

### 正确做法

- 在同一光线下分别拍摄浅色墙面与深色织物，先按测光表建议拍摄，再通过曝光补偿将两者定位到符合视觉预期的影调区间。
- 面对高反差同框场景时，明确哪一处高光是必须保留纹理细节的“重要高光”，围绕选定曝光进行包围曝光（Bracketing），并在 RAW 后期中核对机背警告与真实溢出边界。
- 复盘每张作品时，能够清晰说明本次曝光重点保护了哪一段影调及其理由。

## 工具/产品转化构想

可与 [曝光控制](./exposure-controls.md) 合并转化为「曝光参数等效换算与 EV 模拟器」（`ui-helper`），增加反射率（如白雪 +2 EV、深色织物 −1.5 EV）影调定位演示与直方图偏移反馈。已同步登记至 [FEATURE-BACKLOG.md](../../../FEATURE-BACKLOG.md)。

## 参考资料

- [Photography glossary / 摄影术语](https://www.nikonusa.com/learn-and-explore/photography-glossary) — Nikon
