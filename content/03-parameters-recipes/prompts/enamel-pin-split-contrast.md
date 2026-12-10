---
id: PRM-BADGE-001
title: "原照 × 收藏級硬質搪瓷徽章上下對比圖"
summary: "以參考照片製作 3:4 直式上下滿版對比圖，上方保留原照主體與姿態，下方轉譯為平放於襯卡上的微距硬質搪瓷徽章商品攝影。"
module: 03-parameters-recipes
category: image-editing
input_mode: image-to-image
prompt_lang: zh-TW
aspect_ratio: "3:4"
status: draft
tags: [enamel-pin, badge, split-contrast, product-macro, photo-to-craft]
linked_tools: [prompt-studio]
source:
  type: collected
  platform: ""
  author: ""
  url: ""
  collected_at: ""
  note: ""
variables:
  - key: label_text
    label: 紙標文字
    type: text
    default: "LIMITED EDITION No. 07"
    required: true
    group: typography
  - key: metal_finish
    label: 金屬邊框材質
    type: select
    default: "拋光金線"
    options: ["拋光金線", "拉絲古銅線", "亮面銀線", "黑鎳金屬線", "玫瑰金線"]
    group: style
  - key: main_color_count
    label: 主色數量
    type: select
    default: "4 至 5 種"
    options: ["3 至 4 種", "4 至 5 種", "5 至 6 種"]
    group: style
  - key: backing_card_color
    label: 襯卡底色
    type: select
    default: "柔和的奶油色"
    options:
      [
        "柔和的奶油色",
        "溫潤象牙白",
        "淺霧灰棉紙色",
        "復古牛皮紙色",
        "深炭黑絨面",
      ]
    group: style
  - key: accessory_detail
    label: 配件細節
    type: text
    default: "一枚小巧的金色蝴蝶扣，從徽章略微抬起的側緣露出一小段金屬針柱"
    group: composition
  - key: lighting_style
    label: 拍攝光線
    type: select
    default: "微距商品攝影、柔和漫射光與自然投影"
    options:
      - "微距商品攝影、柔和漫射光與自然投影"
      - "棚拍柔光箱側逆光與細膩高光"
      - "自然窗光微距攝影與輕柔陰影"
    group: style
---

<!--
使用說明：
1. 適用於支持參考圖上傳的圖像編輯模型（image-to-image），完整保留繁體中文原始指令骨架與 1086 × 1448 畫幅分區。
2. 下半部將原照主體轉譯為異形硬質搪瓷徽章，建議搭配清晰的單主體人像、寵物、建築或靜物照片。
3. 可直接客製紙標編號（label_text）、金屬描邊材質（metal_finish）與襯卡底色（backing_card_color）。
-->

請以我上傳的照片為參考，製作一張 1086 × 1448 像素、比例為 3:4 的直式上下對比圖。兩幅畫面合併在同一張成品中，上下緊貼、左右滿版。

【上半部｜原始照片】
將原照放在上方 1086 × 707 像素的區域。保留主體原本的姿態、朝向、比例、色彩及辨識特徵。若原照為直幅，請優先向左右自然延伸背景，維持主體完整，避免拉伸變形或裁掉重要細節。

【下半部｜搪瓷徽章】
在下方 1086 × 741 像素的區域，呈現一枚以同一主體製成的收藏級硬質搪瓷徽章。沿用原照中主體的朝向、姿態與主要元素的相對位置，將造型簡化為可愛、俐落的平面插畫，讓人一眼就能對照上下兩幅。

沿主體輪廓製作異形金屬外框，以微微凸起的{{metal_finish}}分隔色塊。從原照挑選 {{main_color_count}}主色，搭配白色、黑色與金色。每個色塊填入平滑飽滿的亮面琺瑯，讓柔和高光落在釉面與金屬邊緣。從原照挑選一兩個小細節作為裝飾，例如把雪粒化成金點、用刻紋描出葉脈，或用細金線勾勒水波。

【陳列與光線】
將徽章平放在{{backing_card_color}}襯卡上，旁邊放{{accessory_detail}}。採用{{lighting_style}}，讓徽章、配件和紙標都完整入鏡，四周保留適度空間。

紙標上的文字必須精確寫成「{{label_text}}」，保留英文大小寫、空格與句點。整張圖只出現這行文字，不加標題、浮水印或上下對比標籤。
