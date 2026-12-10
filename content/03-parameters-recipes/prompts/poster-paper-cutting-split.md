---
id: PRM-POSTER-002
title: "50/50 写实摄影与手工多层剪纸编辑海报"
summary: "将单张上传照片严格 1:1 上下分割，上半部保留杂志级写实原图，下半部转译为极简手工多层剪纸/纸雕并配以精炼英文编辑排版。"
module: 03-parameters-recipes
category: image-editing
input_mode: image-to-image
prompt_lang: zh-CN
aspect_ratio: "3:4"
status: draft
tags: [海报设计, 杂志编辑, 手工剪纸, 上下分割, 照片转译]
linked_tools: [prompt-studio]
source:
  type: collected
  original_lang: "en"
  platform: ""
  author: ""
  url: ""
  collected_at: ""
  note: ""
variables:
  - key: aspect_ratio
    label: 画幅与构图
    type: select
    default: "3:4 横向构图"
    options: ["3:4 横向构图", "3:4 竖向构图", "4:5 竖向构图", "2:3 竖向构图", "1:1 方形构图"]
    group: composition
  - key: split_ratio
    label: 上下分割比例
    type: select
    default: "严格的 1:1，各占画面 50%"
    options:
      - "严格的 1:1，各占画面 50%"
      - "3:2，上半部原照占 60%、下半部纸艺占 40%"
      - "2:3，上半部原照占 40%、下半部纸艺占 60%"
    group: composition
  - key: paper_medium
    label: 下部纸艺媒介风格
    type: select
    default: "极简手工多层剪纸与纸雕"
    options:
      - "极简手工多层剪纸与纸雕"
      - "几何折纸浮雕卡纸工艺"
      - "手工撕边多层纸艺拼贴"
      - "激光精雕立体纸影箱"
    group: style
  - key: base_paper_tone
    label: 底纸色调
    type: select
    default: "温暖的象牙白色纸张"
    options:
      - "温暖的象牙白色纸张"
      - "未漂白棉浆艺术纸"
      - "冷调档案级米白纸张"
      - "柔和沙色肌理卡纸"
    group: style
  - key: paper_texture
    label: 纸张与光影质感
    type: text
    default: "哑光卡纸质感、细腻纸张纤维、利落切边、真实立体景深与柔和阴影，呈现自然光线反射"
    group: style
  - key: auxiliary_copy
    label: 辅助文案类型
    type: text
    default: "序列编号、材质词、分类标签或极短诗句"
    group: typography
  - key: text_constraints
    label: 文案负向约束
    type: text
    default: "不要添加年份、虚构地点或坐标。"
    group: constraints
---

<!--
使用说明：
1. 适用于支持参考图上传的图像编辑模型（image-to-image）；每次上传单张照片独立出图，不做拼贴重叠。
2. 上半部保持原照主体与自然光影，仅做杂志级微调色；下半部以三层纸艺重塑主体轮廓与空间层次。
3. 画面要求在下半部生成简短英文标题与辅助小字；底部保留原始英文原文，可按需一键复制对照。
-->

请仅使用我上传的这张原始照片，创作一张高端杂志编辑风海报。每张照片应独立输出，不得出现画面重叠。
整体构图为{{aspect_ratio}}。上下两部分的高度比例为{{split_ratio}}，分界线位于画面正中央，无边框、无留白缝隙。
上半部原始照片保持原有的人物身份、姿态、建筑结构、自然光影以及真实的质感与色彩氛围，仅施加微妙的杂志级调色。如有需要，可自然延展自然环境背景以适配横幅区域，不得拉伸主体、改变比例或裁切掉重要的叙事元素。
从原照中提取最具辨识度的主题、轮廓、姿态与叙事关系，将其重构为{{paper_medium}}。以一个核心主体作为视觉焦点，再将环境简化为前景、中景与背景三个纸艺层次。
运用剪切、折叠、叠层、投影、正负形与负空间建立立体层次，在保留主体辨识度的同时，避免机械式地复刻所有细节。
从原照中提取有限且和谐的配色，以{{base_paper_tone}}作为底色，搭配主色调、深色结构色以及少量点缀色。整体呈现{{paper_texture}}。
仅在下半部添加文字。基于照片主题提炼简短英文标题，搭配 2 至 4 个小号辅助词，可使用{{auxiliary_copy}}。{{text_constraints}}

<!-- ORIGINAL_PROMPT -->

Please create a high-end editorial poster using the only source image I uploaded. Each photo should be output independently, no overlapping images.
The overall composition is 3:4 landscape. The height of the upper and lower two sections is strictly 1:1, each taking up 50% of the screen, with the boundary in the center, no frame, no gap.
The original photo retains its identity, posture, architectural structure, natural light and shadow, and real texture and color atmosphere, with only subtle magazine-level color grading. If necessary, the natural environment background will be naturally extended to adapt to the banner area, without stretching the main body, changing the ratio, or cutting out important narrative elements.
Extract the most recognizable theme, outline, posture, and narrative relationship from the photo, and reconstruct it into a minimalist handmade layered paper cutting and paper carving. Use a core main subject as the visual focal point, then simplify the environment into a foreground, middle ground, and background paper layer.
Use cutting, folding, stacking, shading, positive and negative shapes, and negative space to establish layers, while retaining the main subject's recognizability and avoiding mechanical reproduction of all details.
Extract limited and harmonious colors from the original photo, using warm ivory-colored paper as the base, paired with the main color, deep structure, and a small amount of accent color. It presents matte cardstock, fine paper fibers, sharp edges, real depth and soft shading, using natural light reflection.
Only add text in the lower half. Based on the photo theme, refine the short English title, paired with 2-4 small auxiliary words, can use sequence numbers, material words, category labels or extremely short poems. Do not add the year or fictional locations and coordinates.
