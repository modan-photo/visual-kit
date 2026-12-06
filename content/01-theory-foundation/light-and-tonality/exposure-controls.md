---
id: "TH-TON-001"
title: "曝光控制：光圈、快门与 ISO"
summary: "明确光圈、曝光时间与 ISO 的物理职责：先决定运动呈现与景深控制，再通过合理的采光与标定匹配画面亮度。"
module: "01-theory-foundation/light-and-tonality"
status: draft
tags: ["exposure", "aperture", "shutter-speed", "iso", "tonality"]
feature_potential: ui-helper
target_feature: "曝光参数等效换算与 EV 模拟器"
linked_recipes: []
---

# 曝光控制：光圈、快门与 ISO

## 核心原理

曝光控制的核心原则是**先决定运动状态与景深，再匹配最终亮度**。三要素在物理层面扮演截然不同的角色：

- **光圈（Aperture）**：光圈值（f-number）定义为镜头焦距与入瞳直径之比。其他条件固定时，从 f/2.8 收缩至 f/4，进光量约减半（−1 EV），同时改变景深范围。
- **快门速度（Shutter Speed）**：控制传感器曝光持续时间。从 1/125 s 缩短至 1/250 s，曝光时间减半（−1 EV），同时改变对主体运动与相机抖动的凝固程度。
- **ISO 感光度**：本质是曝光标定（Exposure Rating）与机内信号放大/处理响应，**不会凭空增加传感器采集到的光子数量**。
- **同亮不同质**：最终呈现相同亮度的两张照片，背后可能隐藏着完全不同的动态模糊、景深落差与信噪比表现。

## 后期实战中的表现（误区/正确做法）

### 常见误区

- 将 ISO 误解为“第三种进光来源”，在光线不足时盲目拉高 ISO 而未意识到物理采光量减少带来的噪声与动态范围损失。
- 试图为特定题材（如所有人像）套用一套固定不变的曝光参数公式。
- 仅在 100% 像素级放大下评判清晰度，或混淆相机抖动（Camera Shake）与主体自身运动模糊（Subject Motion）。

### 正确做法

- 在拍摄阶段即明确单张画面的核心取舍（优先凝固运动、控制景深还是最大化采光信噪比），例如固定光圈以 1/60 s 与 1/250 s 拍摄运动物体并用 ISO 匹配亮度，直观评估高速快门下采光减少对画质的影响。
- 静态场景对比不同光圈（如 f/2.8 与 f/5.6）时，使用对应档位快门时间补偿（两档）以保持实际采光量一致。
- 始终在目标输出尺寸（Output Size）下检验曝光噪点与清晰度，并将机震与主体运动分开排查。

## 工具/产品转化构想

可转化为「曝光参数等效换算与 EV 模拟器」（`ui-helper`）：输入光圈、快门与 ISO，实时计算 EV 值、互易律等效组合，并标注进光量变化对信噪比与运动模糊的权衡提示。已同步登记至 [FEATURE-BACKLOG.md](../../../FEATURE-BACKLOG.md)。

## 参考资料

- [A basic look at exposure / 曝光基础](https://www.nikonusa.com/learn-and-explore/c/tips-and-techniques/a-basic-look-at-the-basics-of-exposure) — Nikon
- [Photography glossary / 摄影术语](https://www.nikonusa.com/learn-and-explore/photography-glossary) — Nikon
