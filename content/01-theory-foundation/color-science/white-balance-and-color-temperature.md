---
id: "TH-COL-001"
title: "色温与白平衡"
summary: "理解白平衡如何通过通道关系还原中性灰，以及色温、绿—洋红偏色与混合光源光谱对校色与风格调色的边界影响。"
module: "01-theory-foundation/color-science"
status: draft
tags: ["color-science", "white-balance", "color-temperature", "mixed-lighting", "raw"]
feature_potential: ui-helper
target_feature: "白平衡与混合光源偏色模拟控件"
linked_recipes: []
---

# 色温与白平衡

## 核心原理

白平衡（White Balance, WB）的本质是通过调整 RGB 通道之间的增益关系，使选定的中性表面在特定照明光源下呈现视觉中性（无偏色）。

- **双维度校正**：相关色温（Correlated Color Temperature, CCT，蓝—黄轴）只是白平衡的一个维度；绿—洋红偏色（Tint 轴）以及光源自身的光谱分布（如不连续光谱的 LED、荧光灯）同样决定最终显色结果。
- **混合光源局限**：在存在多种不同色温或光谱光源的场景中，单一全局白平衡设置无法让所有表面同时呈现中性，必须在全局取舍与局部校正之间做出明确决策。
- **RAW 调节边界**：RAW 文件允许在后期重新解释白平衡渲染，但无法凭空恢复在拍摄时已经单通道溢出（Clipping）或光源本身缺失的光谱信息。
- **校色与调色分离**：技术性校色（建立客观中性基线）与表达性调色（主动引入暖/冷氛围倾向）属于两个独立决策阶段，应先中性后风格。

## 后期实战中的表现（误区/正确做法）

### 常见误区

- 将本身带有明显色相的物体误当作中性灰进行吸管取样，导致画面整体反方向严重偏色。
- 认为开尔文（Kelvin）色温数值能够完整描述所有 LED 或人工光源的显色特性，忽略 Tint 偏移与显色指数缺陷。
- 在混合光源场景中执着于追求一个“放之四海而皆准”的通用色温数值，或在未保留中性基线前直接叠加风格化色偏。

### 正确做法

- 在单一光源下固定曝光，通过中性灰参考物对比自动、固定与取样白平衡，确认通道均衡。
- 面对双光源或混合光环境时，先明确策略：物理移除干扰光源、在后期通过蒙版局部校正，或有意识地保留冷暖混合以服务画面氛围，并清晰记录取舍依据。
- 进入风格化调色前，始终先保存一个中性白平衡基线版本（Baseline），便于对比与回溯。

## 工具/产品转化构想

可转化为「白平衡与混合光源偏色模拟控件」（`ui-helper`）：提供色温（Temperature）与色调（Tint）二维坐标滑块及典型光源光谱预设（日光、阴影、钨丝灯、常见 LED），实时展示 RGB 通道增益变化及单通道溢出预警。已同步登记至 [FEATURE-BACKLOG.md](../../../FEATURE-BACKLOG.md)。

## 参考资料

- [Introduction to Camera Raw / Camera Raw 简介](https://helpx.adobe.com/camera-raw/desktop/get-started/overview-and-setup/introduction-camera-raw.html) — Adobe
- [Photography glossary / 摄影术语](https://www.nikonusa.com/learn-and-explore/photography-glossary) — Nikon
