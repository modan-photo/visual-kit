---
id: "TH-CMP-002"
title: "透视、遮挡与纵深"
summary: "厘清移动机位与转动相机的几何差异，掌握前景遮挡、尺度建立与后期透视校正的裁切代价及纪实披露边界。"
module: "01-theory-foundation/composition-geometry"
status: draft
tags: ["perspective", "depth-cues", "foreground", "geometry-correction", "composition"]
feature_potential: none
target_feature: ""
linked_recipes: []
---

# 透视、遮挡与纵深

## 核心原理

画面中的三维空间纵深感主要由机位几何关系与遮挡线索决定，需严格区分两种相机运动：

- **移动相机（Translation）**：改变机位（升高、降低、前后或横移）会直接改变前景与背景之间的**遮挡关系（Overlap）与相对尺度比例**，从而真正改变透视。
- **转动相机（Rotation）**：原地俯仰或水平摇移仅改变取景包含范围，以及像平面与被摄结构（如建筑立面）之间的夹角关系。
- **前景双刃剑**：前景既可以建立空间尺度参照，也可能意外遮挡主体；更大的前景面积并不自动等同于更强的纵深感。
- **垂线汇聚（Converging Verticals）**：仰拍或俯拍产生的垂线汇聚既可用于夸张表达，也可能在建筑/记录场景中形成干扰；后期校正本质是几何拉伸与裁切，无法重建未拍到的表面。

## 后期实战中的表现（误区/正确做法）

### 常见误区

- 将所有空间压缩或纵深变化错误归因于“镜头焦距”，忽视真正起作用的是机位移动。
- 前期拍摄建筑或规整结构时未留余量，后期执行透视校正（Upright / Transform）后被迫大幅裁切，丢失关键结构信息。
- 在记录性或建筑调查类作品中执行大幅几何变形校正却不做说明，且覆盖丢弃未校正原片。

### 正确做法

- 在安全位置分别以站立、低机位与横向平移拍摄同一场景，对照观察遮挡关系和纵深线索的变化，在前期就选定最合理的空间关系。
- 若预期后期需要进行垂直/水平透视校正，拍摄时主动留出足够的边缘裁切余量；在 RAW 处理流程中先决定几何校正，再执行最终裁切。
- 对纪实/调查类影像实施显著透视校正时，保留未校正原片并在说明中予以披露。

## 工具/产品转化构想

本篇侧重空间几何认知与前期取景约束，当前 `feature_potential: none`；后期几何参数已对应标准配方中的 `optics_geometry.upright` 字段。

## 参考资料

- [Photography glossary / 摄影术语](https://www.nikonusa.com/learn-and-explore/photography-glossary) — Nikon
