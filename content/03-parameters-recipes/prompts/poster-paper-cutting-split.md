---
id: PRM-POSTER-002
title: "50/50 写实摄影与手工多层剪纸编辑海报"
summary: "将单张上传照片严格 1:1 上下分割，上半部保留杂志级写实原图，下半部转译为极简手工多层剪纸/纸雕并配以精炼英文编辑排版。"
module: 03-parameters-recipes
category: image-editing
input_mode: image-to-image
prompt_lang: en
aspect_ratio: "3:4"
status: draft
tags: [poster, editorial, paper-cutting, split-layout, photo-to-craft]
linked_tools: [prompt-studio]
source:
  type: collected
  platform: ""
  author: ""
  url: ""
  collected_at: ""
  note: ""
variables:
  - key: aspect_ratio
    label: 画幅与构图
    type: select
    default: "3:4 landscape"
    options: ["3:4 landscape", "3:4 portrait", "4:5 portrait", "2:3 portrait", "1:1 square"]
    group: composition
  - key: split_ratio
    label: 上下分割比例
    type: select
    default: "1:1, each taking up 50% of the screen"
    options:
      - "1:1, each taking up 50% of the screen"
      - "3:2, upper photo 60% and lower craft 40%"
      - "2:3, upper photo 40% and lower craft 60%"
    group: composition
  - key: paper_medium
    label: 下部纸艺媒介风格
    type: select
    default: "minimalist handmade layered paper cutting and paper carving"
    options:
      - "minimalist handmade layered paper cutting and paper carving"
      - "origami geometric folded cardstock relief"
      - "hand-torn layered paper collage with deckle edges"
      - "laser-cut shadowbox paper diorama"
    group: style
  - key: base_paper_tone
    label: 底纸色调
    type: select
    default: "warm ivory-colored paper"
    options:
      - "warm ivory-colored paper"
      - "unbleached cotton rag paper"
      - "cool archival off-white paper"
      - "soft sand-tinted textured cardstock"
    group: style
  - key: paper_texture
    label: 纸张与光影质感
    type: text
    default: "matte cardstock, fine paper fibers, sharp edges, real depth and soft shading, using natural light reflection"
    group: style
  - key: auxiliary_copy
    label: 辅助文案类型
    type: text
    default: "sequence numbers, material words, category labels or extremely short poems"
    group: typography
  - key: text_constraints
    label: 文案负向约束
    type: text
    default: "Do not add the year or fictional locations and coordinates."
    group: constraints
---

<!--
使用说明：
1. 适用于支持参考图上传的图像编辑模型（image-to-image）；每次上传单张照片独立出图，不做拼贴重叠。
2. 上半部保持原照主体与自然光影，仅做杂志级微调色；下半部以三层纸艺重塑主体轮廓与空间层次。
3. 可通过 paper_medium 与 base_paper_tone 快速切换剪纸/折纸/撕纸风格与底纸色温，同时保留英文原版艺术指导骨架。
-->

Please create a high-end editorial poster using the only source image I uploaded. Each photo should be output independently, no overlapping images.
The overall composition is {{aspect_ratio}}. The height of the upper and lower two sections is strictly {{split_ratio}}, with the boundary in the center, no frame, no gap.
The original photo retains its identity, posture, architectural structure, natural light and shadow, and real texture and color atmosphere, with only subtle magazine-level color grading. If necessary, the natural environment background will be naturally extended to adapt to the banner area, without stretching the main body, changing the ratio, or cutting out important narrative elements.
Extract the most recognizable theme, outline, posture, and narrative relationship from the photo, and reconstruct it into a {{paper_medium}}. Use a core main subject as the visual focal point, then simplify the environment into a foreground, middle ground, and background paper layer.
Use cutting, folding, stacking, shading, positive and negative shapes, and negative space to establish layers, while retaining the main subject's recognizability and avoiding mechanical reproduction of all details.
Extract limited and harmonious colors from the original photo, using {{base_paper_tone}} as the base, paired with the main color, deep structure, and a small amount of accent color. It presents {{paper_texture}}.
Only add text in the lower half. Based on the photo theme, refine the short English title, paired with 2-4 small auxiliary words, can use {{auxiliary_copy}}. {{text_constraints}}
