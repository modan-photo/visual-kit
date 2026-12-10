---
id: PRM-POSTER-001
title: "50/50 摄影与手工插画编辑版海报"
summary: "将每张上传照片拆分为上半部写实摄影、下半部极简手工纸插画并配以艺术书风格排版的高端编辑版海报。"
module: 03-parameters-recipes
category: image-editing
input_mode: image-to-image
prompt_lang: zh-CN
aspect_ratio: "3:4"
status: draft
tags: [poster, editorial, split-layout, illustration, photo-to-art]
linked_tools: [prompt-studio]
source:
  type: collected
  original_lang: "zh-CN"
  platform: ""
  author: ""
  url: ""
  collected_at: ""
  note: "初始种子模板"
variables:
  - key: aspect_ratio
    label: 画幅比例
    type: select
    default: "3:4竖版"
    options: ["3:4竖版", "4:5竖版", "2:3竖版", "1:1方形", "9:16竖版"]
  - key: split_layout
    label: 分割布局
    type: text
    default: "水平分割50/50"
  - key: photo_grading
    label: 照片调色
    type: text
    default: "微妙的高端编辑调色"
  - key: art_medium
    label: 插画媒介与质感
    type: text
    default: "简单的丙烯颜料风格色彩，不完美的笔触和纸张纹理"
  - key: max_colors
    label: 插画最大颜色数
    type: number
    default: 4
    min: 2
    max: 6
  - key: title_hint
    label: 标题文案提示
    type: text
    default: "一个与照片相关的情感短标题，加上一个极小的副标题"
  - key: mood
    label: 氛围关键词
    type: tags
    default: ["安静", "诗意", "精致", "纯真", "高端艺术书美学"]
  - key: negative
    label: 负面关键词
    type: tags
    default: ["卡通", "蜡笔", "水彩", "3D", "高光数字艺术", "繁复的装饰"]
---

<!--
使用说明：
1. 适用于支持多图上传的图像编辑模型；每张照片独立出图，不做合并拼贴。
2. 上半部保真、下半部转译：如需更强的插画感，可调整 art_medium 并降低 max_colors；如需更商业的观感，可替换 photo_grading 与 mood。
3. negative 中的词条用于压制常见的廉价数字插画质感，建议保留核心项。
-->

为每张上传的照片创建单独的高端编辑版海报，不要合并照片。
严格采用{{aspect_ratio}}，{{split_layout}}。
上部：保持原照片的忠实和写实感。保留人脸、人物、姿势、服装和物体。添加{{photo_grading}}。
下部：将同一场景转化为小型极简风格的手工纸插画，居中排列，大量使用温暖的白色负空间。采用{{art_medium}}。颜色最多从原照片中选取{{max_colors}}种。
在插画下方添加简约优雅的编辑版文字排版：{{title_hint}}。手写体/现代艺术书风格。
氛围：{{mood}}。
不要使用{{negative}}。
