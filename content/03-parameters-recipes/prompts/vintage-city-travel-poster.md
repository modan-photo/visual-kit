---
id: PRM-TRAVEL-001
title: "复古城市旅行杂志封面海报（日系胶片 × 瑞士大字）"
summary: "仅输入城市名称即可生成的 2:3 复古旅行海报：融合 35mm 模拟街拍、穿插空间景深的超大瑞士无衬线主标题与朱红书法笔触。"
module: 03-parameters-recipes
category: image-generation
input_mode: text-to-image
prompt_lang: en
aspect_ratio: "2:3"
status: draft
tags: [travel-poster, vintage, editorial, typography, 35mm-film, street-photography]
linked_tools: [prompt-studio]
source:
  type: collected
  platform: ""
  author: ""
  url: ""
  collected_at: ""
  note: ""
variables:
  - key: city
    label: 目的地城市
    type: text
    default: "KYOTO"
    required: true
    group: core
  - key: aspect_ratio
    label: 画幅比例
    type: select
    default: "Vertical 2:3 aspect ratio"
    options:
      - "Vertical 2:3 aspect ratio"
      - "Vertical 3:4 aspect ratio"
      - "Vertical 4:5 aspect ratio"
      - "Vertical 9:16 aspect ratio"
    group: composition
  - key: headline_color
    label: 主标题配色
    type: select
    default: "deep petrol teal"
    options:
      - "deep petrol teal"
      - "Prussian indigo blue"
      - "charcoal slate black"
      - "deep forest pine"
      - "burnt terracotta"
    group: typography
  - key: kicker_text
    label: 眉标副标题
    type: text
    default: "Into The"
    group: typography
  - key: calligraphy_color
    label: 书法笔触色
    type: select
    default: "vermilion-red"
    options:
      - "vermilion-red"
      - "crimson-lacquer"
      - "cobalt-ink"
      - "ochre-gold"
      - "sumi-black"
    group: style
  - key: lighting_time
    label: 光线时段
    type: select
    default: "Warm late-afternoon sunlight with realistic shadows."
    options:
      - "Warm late-afternoon sunlight with realistic shadows."
      - "Soft golden-hour morning light with long crisp shadows."
      - "Overcast diffused daylight with gentle tonal roll-off."
      - "Blue-hour dusk light with warm shopfront glow."
    group: style
  - key: film_stock
    label: 胶片质感
    type: select
    default: "Realistic 35mm film photography."
    options:
      - "Realistic 35mm film photography."
      - "Medium-format 120 color negative film photography."
      - "Vintage Kodachrome slide film photography."
      - "Subtle expired 35mm analog film photography."
    group: style
  - key: negative_rules
    label: 禁止风格项
    type: tags
    default:
      - "illustrated or painted rendering"
      - "3D look"
      - "collage panels"
      - "floating landmark cutouts"
      - "excessive distressing"
      - "decorative frame"
      - "logos"
      - "watermark"
    group: constraints
---

<!--
使用说明：
1. 纯文生图模板（text-to-image），只需修改核心必填项 city（如 KYOTO、LISBON、SHANGHAI、REYKJAVIK）即可自动适配当地地标、街景与本地文字。
2. 完整保留原版六大分节艺术指导骨架，适合对文字排版精度要求较高的现代图像生成模型。
3. 可按城市气质微调 headline_color、calligraphy_color、lighting_time 与 film_stock。
-->

Create a cinematic vintage editorial travel poster of {{city}}.
{{aspect_ratio}}, full bleed, no border.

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
Set the city’s English name in ENORMOUS uppercase, heavy condensed sans-serif lettering across the upper third to upper half of the poster. Use {{headline_color}}. Make the letters almost edge-to-edge, tightly spaced, tall and visually dominant. Adapt the font width and scale intelligently to the length of the city name.

Integrate the headline INTO the photographic depth:
the landmark, foreground pole and selected wires must pass IN FRONT OF portions of the giant letters, while the letters remain in front of the sky. Maintain a clearly readable city name through careful masking.

Place “{{kicker_text}}” in smaller, elegant, narrow italic lettering at the upper right, above the main city name, in dark teal.

Add one oversized {{calligraphy_color}} handwritten calligraphic flourish descending loosely along the left side. Treat it as an energetic abstract ink gesture, partly cropped by the top and left edges and partially hidden behind foreground objects. It should add motion without becoming another readable headline.

Place the city’s correctly written local-language name vertically along the right side in large warm-white lettering. Use natural local writing conventions. If the local name duplicates the English headline, use the country’s local-language name as the secondary label.

Add one discreet three-line poetic caption near the right-center, in small warm-white type, written naturally in the destination’s local language. Keep it understated, readable and secondary.

COLOR AND LIGHT
{{lighting_time}}
Creamy ivory highlights, faded cyan-blue sky, petrol-teal typography, {{calligraphy_color}} accents, warm concrete, muted denim blue and subdued urban grays.

Balance warm sunlit buildings against cooler sky and shadows. Keep colors slightly faded, with rich but restrained reds. Avoid orange-and-teal blockbuster grading.

PRINT AND PHOTOGRAPHIC TEXTURE
{{film_stock}}
Fine visible film grain, gently softened highlights, subtle atmospheric haze, slightly lifted blacks, delicate paper fibers and restrained offset-print imperfections.

Carry a faint warm ivory paper tone through the entire image, especially the sky, while preserving photographic detail. The result should feel like an actual photograph reproduced on high-quality uncoated paper.

OVERALL EFFECT
A lively yet nostalgic city moment: monumental typography above, ordinary street life below, one landmark binding everything together. Dense, confident composition with purposeful overlaps and convincing urban depth.

Do not copy Tokyo-specific objects into other destinations.
Do not invent landmarks, distort recognizable architecture or combine geographically incompatible streets.
No {{negative_rules}}.

Render all requested lettering accurately.
