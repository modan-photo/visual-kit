---
id: PRM-TRAVEL-001
title: "复古城市旅行杂志封面海报（日系胶片 × 瑞士大字）"
summary: "仅输入城市名称即可生成的 2:3 复古旅行海报：融合 35mm 模拟街拍、穿插空间景深的超大瑞士无衬线主标题与朱红书法笔触。"
module: 03-parameters-recipes
category: image-generation
input_mode: text-to-image
prompt_lang: zh-CN
aspect_ratio: "2:3"
status: draft
tags: [旅行海报, 复古杂志, 35mm胶片, 瑞士排版, 街头摄影]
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
  - key: city
    label: 目的地城市
    type: text
    default: "京都"
    required: true
    group: core
  - key: aspect_ratio
    label: 画幅比例
    type: select
    default: "竖版 2:3 画幅"
    options:
      - "竖版 2:3 画幅"
      - "竖版 3:4 画幅"
      - "竖版 4:5 画幅"
      - "竖版 9:16 画幅"
    group: composition
  - key: headline_color
    label: 主标题配色
    type: select
    default: "深石油蓝绿色"
    options:
      - "深石油蓝绿色"
      - "普鲁士靛蓝色"
      - "深炭灰黑色"
      - "深松针墨绿色"
      - "暖陶土砖红色"
    group: typography
  - key: kicker_text
    label: 眉标副标题（画面保留英文）
    type: text
    default: "Into The"
    group: typography
  - key: calligraphy_color
    label: 书法笔触色
    type: select
    default: "朱红色"
    options:
      - "朱红色"
      - "绯红漆色"
      - "钴蓝墨色"
      - "赭石金色"
      - "松烟墨黑色"
    group: style
  - key: lighting_time
    label: 光线时段
    type: select
    default: "温暖的午后夕阳，带有真实自然阴影。"
    options:
      - "温暖的午后夕阳，带有真实自然阴影。"
      - "柔和的清晨黄金时刻光线，带有修长利落的阴影。"
      - "柔和漫射的阴天日光，影调过渡自然克制。"
      - "蓝调黄昏暮色，搭配街边小店温暖灯光。"
    group: style
  - key: film_stock
    label: 胶片质感
    type: select
    default: "真实 35mm 胶片摄影。"
    options:
      - "真实 35mm 胶片摄影。"
      - "中画幅 120 彩色负片摄影。"
      - "复古柯达克罗姆反转片摄影。"
      - "带有轻微过期质感的 35mm 模拟胶片摄影。"
    group: style
  - key: negative_rules
    label: 禁止风格项
    type: tags
    default:
      - "插画或手绘渲染"
      - "3D 视觉效果"
      - "拼贴分格"
      - "悬浮抠图地标"
      - "过度做旧破损"
      - "装饰性边框"
      - "品牌 Logo"
      - "水印"
    group: constraints
---

<!--
使用说明：
1. 纯文生图模板（text-to-image），只需修改核心必填项 city（如「京都」「里斯本」「上海」「雷克雅未克」）即可自动适配当地真实地标、街景与本地文字。
2. 完整保留原版六大分节艺术指导骨架，并保护画面中指定渲染的英文眉标 "Into The" 与英文主标题设定。
3. 底部完整保留原始英文提示词原文，便于需要直接用英文指令生图时一键复制。
-->

创作一张具有电影感的{{city}}复古杂志编辑风旅行海报。
{{aspect_ratio}}，全出血满版，无边框。

仅以该城市名称作为唯一输入。独立选择一座该城市极具代表性的真实地标，并选取一个地理上合情合理、能自然框住地标的街道人眼视角。使画面中的所有建筑、车辆、街道设施、招牌、人物衣着与当地文字均真实贴合该目的地。

【视觉方向】
精致的日系旅行杂志封面风格，将真实模拟胶片街拍与超大瑞士风无衬线排版、富有张力的红色书法笔触相结合。兼具摄影真实感、纸面触感与精良艺术指导，呈现印刷精美的复古城市海报怀旧氛围。

【构图层次】
构建一张连续、可信的真实街头摄影画面。
以平视人眼高度沿真实城市街道望向地标，将地标置于画面中轴附近，辨识度高且视觉突出，向海报上半部分挺拔延伸。

构建强烈的三层空间景深：
— 近前景：一侧被不对称裁切的电线杆、路灯、有轨电车电线、树干或其他具有当地真实感的竖向元素。
— 中景：斑马线、红绿灯、汽车、街边小店与普通行人。
— 背景：被该城市真实建筑肌理环绕衬托的核心地标。

让前景竖向元素占据画面一侧主导位置。在符合当地街景特征的前提下，让深色架空电线斜向穿过画面中上部。

在前景下方加入一位自然迈步过街的小比例行人，抓拍行走瞬间。人物须从属于街道与地标，穿着日常便装，绝不摆拍或呈现时尚广告姿态。

【字体排版架构】
在海报上三分之一至上半区域，用超大号全大写、粗重窄体无衬线字体排印该城市的英文名称。主标题采用{{headline_color}}。字母几乎撑满左右边缘，字距紧凑、字形高挑且视觉占主导地位，并根据城市英文名长度智能调整字宽与字号。

将主标题深度融入摄影空间层次：
地标建筑、前景竖杆及部分架空电线必须从巨型字母前方穿过，而字母本身则位于天空之前。通过精细遮罩确保城市名称依然清晰可读。

在主标题右上方的上方位置，以更小巧、优雅的窄体斜体排印英文“{{kicker_text}}”，颜色为深青蓝色。

沿画面左侧松散垂落一笔超大号{{calligraphy_color}}手写书法飞白笔触，将其处理为富有动感的抽象墨迹姿态，部分被顶边与左边裁切、部分隐没于前景物体之后，为画面增添动态张力，但不构成另一行可读标题。

沿画面右侧以大号暖白色文字竖排该城市书写正确的当地语言名称，遵循当地自然书写习惯；若当地名称与英文主标题重复，则改用该国家的当地语言名称作为副标签。

在画面中右附近添加一段克制的三行诗意短注，使用小号暖白色字体，以目的地当地语言自然书写，保持低调、清晰可读且处于次级视觉层级。

【色彩与光线】
{{lighting_time}}
奶油象牙白高光、微褪色的青蓝天空、石油蓝绿排版、{{calligraphy_color}}点缀、暖调混凝土、低饱和丹宁蓝与克制的城市灰调。

在沐浴暖阳的建筑与偏冷的天空阴影之间建立平衡。整体色彩略微褪色，红色浓郁而克制。避免好莱坞大片式的“青橙调色”。

【印刷与胶片质感】
{{film_stock}}
清晰细腻的胶片颗粒、柔和过渡的高光、微妙的大气薄雾感、略微抬起的暗部黑位、细腻纸张纤维以及克制的胶印印刷细微瑕疵。

让整张画面（尤其是天空）透出一层淡淡的暖象牙色纸基色调，同时完整保留摄影细节。最终成品应宛如印制在高品质非涂布艺术纸上的真实摄影海报。

【整体效果】
鲜活而又怀旧的城市瞬间：上方是纪念碑式的巨型排版，下方是日常街头烟火，一座地标将全部元素凝聚为整体。构图致密、笃定，充满有意为之的前后穿插与令人信服的城市纵深感。

不要把东京特有的元素复制到其他目的地。
不要虚构地标、扭曲可辨识建筑或拼凑地理上毫不相容的街道。
禁止出现{{negative_rules}}。

准确无误地渲染所有指定的文字内容。

<!-- ORIGINAL_PROMPT -->

Create a cinematic vintage editorial travel poster of [CITY].
Vertical 2:3 aspect ratio, full bleed, no border.

Use the city name as the sole input. Independently select one iconic real landmark and a geographically plausible street-level viewpoint that naturally frames it. Adapt all architecture, vehicles, street furniture, signage, clothing and local typography to the destination.

VISUAL DIRECTION
A sophisticated Japanese travel-magazine cover combining realistic analog street photography with oversized Swiss-inspired typography and expressive red calligraphic gestures. Photographic, tactile and art-directed, with the nostalgic atmosphere of a beautifully printed vintage city poster.

COMPOSITION
Build one continuous, believable street photograph.
View the landmark from human eye level, looking along a real urban street toward it. Position the landmark near the center, recognizable and prominent, rising through the upper half of the poster.

Create strong depth with three layers:
— Close foreground: an asymmetrically cropped utility pole, streetlamp, tram wire, tree trunk or another authentic local vertical element.
— Middle ground: street crossings, traffic lights, cars, small shops and ordinary pedestrians.
— Background: the landmark framed by the city’s actual architectural character.

Let the foreground vertical element dominate one side of the composition. Where locally appropriate, stretch dark overhead wires diagonally across the upper and middle portions of the image.

Include one small, naturally posed pedestrian crossing the lower foreground, captured mid-stride. Keep the person subordinate to the street and landmark. Use candid everyday clothing, never fashion-ad posing.

TYPOGRAPHIC ARCHITECTURE
Set the city’s English name in ENORMOUS uppercase, heavy condensed sans-serif lettering across the upper third to upper half of the poster. Use deep petrol teal. Make the letters almost edge-to-edge, tightly spaced, tall and visually dominant. Adapt the font width and scale intelligently to the length of the city name.

Integrate the headline INTO the photographic depth:
the landmark, foreground pole and selected wires must pass IN FRONT OF portions of the giant letters, while the letters remain in front of the sky. Maintain a clearly readable city name through careful masking.

Place “Into The” in smaller, elegant, narrow italic lettering at the upper right, above the main city name, in dark teal.

Add one oversized vermilion-red handwritten calligraphic flourish descending loosely along the left side. Treat it as an energetic abstract ink gesture, partly cropped by the top and left edges and partially hidden behind foreground objects. It should add motion without becoming another readable headline.

Place the city’s correctly written local-language name vertically along the right side in large warm-white lettering. Use natural local writing conventions. If the local name duplicates the English headline, use the country’s local-language name as the secondary label.

Add one discreet three-line poetic caption near the right-center, in small warm-white type, written naturally in the destination’s local language. Keep it understated, readable and secondary.

COLOR AND LIGHT
Warm late-afternoon sunlight with realistic shadows.
Creamy ivory highlights, faded cyan-blue sky, petrol-teal typography, vermilion-red accents, warm concrete, muted denim blue and subdued urban grays.

Balance warm sunlit buildings against cooler sky and shadows. Keep colors slightly faded, with rich but restrained reds. Avoid orange-and-teal blockbuster grading.

PRINT AND PHOTOGRAPHIC TEXTURE
Realistic 35mm film photography.
Fine visible film grain, gently softened highlights, subtle atmospheric haze, slightly lifted blacks, delicate paper fibers and restrained offset-print imperfections.

Carry a faint warm ivory paper tone through the entire image, especially the sky, while preserving photographic detail. The result should feel like an actual photograph reproduced on high-quality uncoated paper.

OVERALL EFFECT
A lively yet nostalgic city moment: monumental typography above, ordinary street life below, one landmark binding everything together. Dense, confident composition with purposeful overlaps and convincing urban depth.

Do not copy Tokyo-specific objects into other destinations.
Do not invent landmarks, distort recognizable architecture or combine geographically incompatible streets.
No illustrated or painted rendering, no 3D look, no collage panels, no floating landmark cutouts, no excessive distressing, no decorative frame, no logos, no watermark.

Render all requested lettering accurately.
