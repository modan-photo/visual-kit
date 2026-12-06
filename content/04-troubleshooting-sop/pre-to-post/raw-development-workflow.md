---
id: "SOP-P2P-001"
title: "可重复的 RAW 后期处理流程 SOP"
summary: "建立“中性基线 → 几何校正 → 全局影调 → 局部蒙版 → 命名终版”的可回溯 RAW 显影流程，避免盲目套预设与过度拉直方图。"
module: "04-troubleshooting-sop/pre-to-post"
status: draft
tags: ["raw-processing", "workflow", "tone-mapping", "color-correction", "baseline"]
feature_potential: preset-data
target_feature: "RAW 中性基底初始化预设与检查清单"
linked_recipes: ["PRESET_001"]
---

# 可重复的 RAW 后期处理流程 SOP

## 症状识别（When）

- 拿到 RAW 文件后直接套用重风格预设，导致人物肤色发黄发绿、中性白墙严重偏色却不知从何调起。
- 先精细裁切再打开镜头畸变或透视校正，导致构图边缘被意外二次切掉。
- 强行拉满黑白色阶让每张图的直方图强占 0–255 两端，破坏原本柔和的雾气或低反差氛围；或试图硬拉死白区声称“恢复”从未记录的高光细节。
- 局部蒙版越加越乱，最终失去参照基准，无法评估调色究竟是变好了还是变脏了。

## 根因分析（Why）

- **RAW 预览非“未经中介的现实”**：RAW 文件保存的是传感器采集数据，软件中看到的初始预览图已经经过相机配置文件（Profile）、去马赛克（Demosaicing）与默认影调曲线解释。
- **操作顺序耦合**：配置文件、白平衡与镜头/透视几何校正会系统性改变画面色相、亮度分布与边界形态，必须置于全局影调和局部蒙版之前。
- **校色与风格混为一谈**：在未建立客观中性基线之前就叠加风格化调色，会让色彩偏差层层放大难以排查。

## 决策路径（If-Then）

- **If** 导入 RAW 准备开始精修 → **Then** 保留原始文件与独立编辑指令，在 Camera Raw / Lightroom 中先创建虚拟副本/快照，按固定顺序推进：
  1. **选定色彩配置文件（Profile）**（可参考中性基底预设 [`PRESET_001`](../../03-parameters-recipes/recipes/PRESET_001.json) 的初始化思路）；
  2. **决定镜头校正与透视校正**（明确影响画面边缘的几何动作后再执行最终裁切）；
  3. **设定白平衡与影调黑白端点**，检查重要高光与暗部余量，保存为**中性基线版本（Baseline）**。
- **If** 需要增强主体突出度或气氛 → **Then** 先评估并调优全局反差（Global Contrast），确认全局关系成立后，再**仅添加说明主体所必需的局部蒙版（Local Masks）**。
- **If** 对比基线与风格终版或套用了外部预设 → **Then** 务必在**相同整体亮度与相同目标输出尺寸**下切换对比（避免“更亮看起来更好”的心理错觉），并重点核验皮肤与中性灰表面色偏，最后保存独立命名的终版（Named Final Variant）。

## 校验红线

- 不强迫每一张照片的直方图都顶满左右两端，影调端点服从场景光比与氛围。
- 不宣称恢复了拍摄时已经单通道/全通道物理溢出而未记录的细节。
- 套用任何风格预设后，必须完成**人物肤色、中性灰表面与重要高光过渡**三项复查。

## 工具/产品转化构想

可转化为「RAW 中性基底初始化预设与检查清单」（`preset-data`），配合 [`PRESET_001.json`](../../03-parameters-recipes/recipes/PRESET_001.json) 提供一键中性起手参数及五步显影核对项。已同步登记至 [FEATURE-BACKLOG.md](../../../FEATURE-BACKLOG.md)。

## 参考资料

- [Introduction to Camera Raw / Camera Raw 简介](https://helpx.adobe.com/camera-raw/desktop/get-started/overview-and-setup/introduction-camera-raw.html) — Adobe
