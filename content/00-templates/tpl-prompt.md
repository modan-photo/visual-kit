---
id: PRM-000 # 全局唯一且不可变，命名约定 PRM-<主题大写缩写>-<三位序号>，如 PRM-POSTER-001
title: "" # 提示词名称
summary: "" # 一句话摘要，供索引卡片与检索结果展示
module: 03-parameters-recipes
category: image-editing # image-editing | image-generation | style-analysis | diagnosis
input_mode: image-to-image # 可选：image-to-image（需参考图）| text-to-image（纯文生图）
prompt_lang: zh-CN # 默认统一为简体中文 zh-CN（原文语言记录于 source.original_lang）
aspect_ratio: "3:4" # 可选：默认画幅比例，如 "3:4"、"2:3"、"1:1"，用于目录卡片展示与筛选
status: draft # draft | verified | archived
tags: [] # 推荐使用简洁的简体中文标签
linked_tools: [prompt-studio] # 关联 src/tools/registry.ts 中的工具 id
source: # 结构化来源记录，所有子字段均可选填；未知信息保留空字符串，禁止臆造
  type: collected # original（原创）| collected（收集原文）| adapted（基于他人改编）
  original_lang: "" # 可选：原始提示词语言代码，如 en | zh-TW | zh-CN | ja
  platform: "" # 如 Xiaohongshu / X / GitHub / Midjourney / Internal
  author: "" # 原作者名称或账号
  url: "" # 原始链接
  collected_at: "" # 收集日期 YYYY-MM-DD
  note: "" # 来源补充说明或改编记录
variables: # 参数槽位：每个 key 必须在正文中以 {{key}} 至少出现一次，正文中的每个 {{key}} 也必须在此声明
  - key: subject_hint
    label: 主体描述
    type: text
    default: ""
    required: true # 可选：true 标识核心必填槽位（如旅行海报的 city），工作台将置顶并高亮标注
    group: core # 可选：core | composition | style | typography | constraints（变量较多时分组展示）
  - key: aspect_ratio # snake_case 英文键名
    label: 画幅比例 # 表单展示名称
    type: select # select | text | number | tags
    default: "3:4竖版" # select 的默认值必须属于 options
    options: ["3:4竖版", "4:5竖版", "1:1方形"]
    group: composition
  - key: max_colors
    label: 最大颜色数
    type: number
    default: 4 # number 的默认值需落在 [min, max] 区间
    min: 2
    max: 6
    group: style
  - key: mood
    label: 氛围关键词
    type: tags # tags 默认值为字符串数组，渲染时以「、」连接
    default: ["安静", "诗意"]
    group: style
---

<!--
使用说明：
1. 正文（去除 HTML 注释及 <!-- ORIGINAL_PROMPT --> 之后的原文保留区后）即为 Prompt 模板本体，prompt-studio 会将 {{variable_key}} 替换为变量取值后输出；不要在正文中添加多余标题或代码块包裹。
2. 所有参数化正文、变量标签与默认值统一为简体中文；若原文要求画面渲染特定外文字面文本（如 "Into The"），须保留原字面不被误译。
3. 若原始提示词非简体中文，请在正文末尾空一行添加 <!-- ORIGINAL_PROMPT --> 分隔标记，并在其下方原封不动保留原语言全文（编译与一键复制会自动截断该区域，工作台底部提供折叠对照）。
4. 文件存放于 content/03-parameters-recipes/prompts/<kebab-case>.md，文件名与 id 解耦。
-->

为每张上传的照片生成独立作品，严格采用{{aspect_ratio}}。
主体：{{subject_hint}}。
颜色最多从原照片中选取{{max_colors}}种。
氛围：{{mood}}。

<!-- ORIGINAL_PROMPT -->

(Optional: paste the unmodified original-language prompt text here when the source prompt is not in Simplified Chinese.)
