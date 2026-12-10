---
id: TPL-META-INGEST-001
title: "入库元提示词：Prompt 参数化与 Skill 骨架生成"
summary: "两段可直接复制给外部 AI 的标准化元提示词，用于把原始 Prompt 转为 prompts/*.md 参数化模板，以及把视觉工作流拆解为 SKILL.md + skill.meta.json。"
module: 00-templates
status: draft
tags: [ai-workflow, prompt, skill, ingest]
---

<!-- 本文档位于 00-templates/，不参与内容索引。使用方式：复制对应代码块全文到外部 AI 对话中，替换末尾「输入」区块后发送；产出物按指引落库后运行 npm run build:content 校验。 -->

## 使用约定

| 元提示词 | 输入 | 产出 | 落库位置 |
| :--- | :--- | :--- | :--- |
| 一：原始 Prompt → 参数化模板 | 原始 Prompt 文本 + 来源信息 | 符合 `tpl-prompt.md` 的完整 Markdown | `content/03-parameters-recipes/prompts/<kebab-case>.md` |
| 二：视觉工作流 → Skill 骨架 | 工作流描述 / 操作步骤 + 来源信息 | `SKILL.md` + `skill.meta.json`（+ 可选 `references/`、`scripts/`） | `content/03-parameters-recipes/skills/<skill-name>/` |

- 产出物入库前需人工复核：骨架是否被改写、变量默认值能否还原原文语义、`source` 是否如实填写。
- `source` 未知的字段保留空字符串 `""`，**禁止**由 AI 臆造作者、链接或日期。

## 元提示词一：原始 Prompt → 标准参数化模板

````text
你是「visual-kit」提示词资产入库助手。请把我在文末提供的【原始 Prompt】转换为一个符合 tpl-prompt.md 规范的参数化模板 Markdown 文件。

# 一、拆分骨架与槽位（统一简体中文化 + 原文无损保留）
1. 不可变视觉骨架与精准汉化：无论原始 Prompt 是英文、繁体中文、日文还是其他语言，必须将所有指令、构图、光影、材质、分节结构与硬性约束精准转译并参数化为专业、流畅的**简体中文**，100% 保留原有视觉骨架、分节标题与约束条件，不得擅自缩水、改写意图或遗漏负向约束。
2. 画面内嵌字面文字保护：若原始 Prompt 明确指定了画面中必须渲染的外文或特定字面文本（例如 `"Into The"`、`"LIMITED EDITION No. 07"` 或“生成简短英文标题”等），仅翻译周边的指令说明，**严禁**翻译或篡改要求渲染的字面文本本身；可将此类画面文案抽离为 `text` 类型变量并在 `label` 中注明（如“纸标文字（画面保留英文）”）。
3. 显式占位符优先：若原始 Prompt 中已包含 `[CITY]`、`<SUBJECT>`、`{TOPIC}` 等显式占位符，必须优先转换为 `{{key}}`（snake_case），并在 `variables` 中标记 `required: true`、`group: core`，为其提供贴合语境的简体中文默认值（如 `"京都"`）。
4. 核心可变槽位：区分“高频定制槽位”与“不可变视觉骨架”，仅将用户真正会按场景与审美偏好高频替换的维度（如主体/城市、画幅比例、分割版式、媒介/材质、配色倾向、文案排版、光线时段、负向约束）抽离为 `{{variable_key}}` 占位符，直接嵌入简体中文正文原句位置，避免过度碎片化。
5. 原语言原文无损保留区：在参数化简体中文正文的末尾，空一行写入固定分隔标记 `<!-- ORIGINAL_PROMPT -->`，并在其下方再空一行，**原封不动地完整保留原始语言的提示词原文**（不做任何翻译、删减或 `{{key}}` 占位符替换）；若原始 Prompt 本身已是简体中文，可省略该区块。
6. 一致性：简体中文参数化正文（`<!-- ORIGINAL_PROMPT -->` 之前）中的每个 `{{key}}` 必须在 `variables` 中有且仅有一个声明；`variables` 中声明的每个 `key` 必须在参数化正文中至少出现一次。

# 二、变量规范（variables）
每个变量包含 `key`、`label`、`type`、`default`，按需包含 `options` / `min` / `max` / `required` / `group`：
- key：snake_case 英文，语义化（如 `city`、`aspect_ratio`、`art_medium`、`negative`）。
- label：简短、地道的**简体中文**标签。
- type：
  - select：有限离散候选，必须提供 options（3~6 项），且 default 必须属于 options；
  - number：数值，必须提供 min / max，default 落在区间内；
  - tags：多个并列词，default 为字符串数组（渲染时以「、」连接）；
  - text：其余自由文本。
- default / options：统一使用**简体中文**（摄影/设计通用术语如 `35mm`、`Risograph`、`2:3` 可按中文行业习惯保留；画面内嵌指定外文字面文案如 `"Into The"`、`"LIMITED EDITION No. 07"` 必须保留原字面）；用全部默认值渲染后，文本必须与原始 Prompt 语义等价。
- required（可选，布尔值）：核心必填槽位（尤其是原 Prompt 中的显式占位符如 `[CITY]`）标为 `true`，其余可省略。
- group（可选）：用于在变量较多时分组展示，取值为 `core`（核心主体）| `composition`（构图画幅）| `style`（风格材质与色彩）| `typography`（文案排版）| `constraints`（约束与负向词）。

# 三、元数据（YAML Frontmatter）
- id：PRM-<主题大写缩写>-<三位序号>（如 PRM-POSTER-002）；若我未指定序号，填 PRM-<主题>-XXX 并在文末提醒我确认全局唯一。
- title：地道简洁的**简体中文**名称；summary：一句**简体中文**说明适用场景与产出效果。
- module：固定为 03-parameters-recipes。
- category：从 image-editing | image-generation | style-analysis | diagnosis 中选择一个最贴切的值。
- input_mode：自动识别原始 Prompt 是否依赖上传参考图——需要上传照片/参考图填 `image-to-image`，纯文本直接生成填 `text-to-image`。
- prompt_lang：固定填写 `zh-CN`（入库参数化正文统一为简体中文）。
- aspect_ratio：从原文提取默认画幅比例（如 `"3:4"`、`"2:3"`、`"1:1"`、`"16:9"`），若原文未指定可省略或留空字符串 `""`。
- status：draft；linked_tools：[prompt-studio]；tags：3~6 个简洁的**简体中文**标签（如 `[旅行海报, 复古胶片, 瑞士排版]`）。
- source：根据我提供的来源信息填写——
  - type：original（我原创）| collected（收集原文，未改动）| adapted（在他人作品基础上改编）；
  - original_lang：准确记录原始提示词的语言代码（如 `en` / `zh-TW` / `zh-CN` / `ja`）；
  - platform / author / url / collected_at（YYYY-MM-DD）/ note：未知时保留空字符串 ""，禁止臆造；若为 adapted，在 note 中简述改编点。
- 含冒号、#、方括号等特殊字符的 YAML 字符串一律使用双引号。

# 四、正文
Frontmatter 之后先写一段简体中文 HTML 注释形式的使用说明（2~4 行：适用的模型/输入、关键变量的调节建议），然后直接写参数化后的简体中文 Prompt 骨架。若原文非简体中文，在正文末尾空一行添加 `<!-- ORIGINAL_PROMPT -->` 分隔标记并完整粘贴未修改的原语言原文。除上述 HTML 注释与分隔标记外，正文不得包含多余标题、解释文字或代码块包裹。

# 五、输出格式
1. 将完整文件内容放在一个 ```markdown 代码块中输出，结构如下：
---
id: PRM-XXX-000
title: ""
summary: ""
module: 03-parameters-recipes
category: image-editing
input_mode: image-to-image
prompt_lang: zh-CN
aspect_ratio: "3:4"
status: draft
tags: [海报设计, 风格转译]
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
  - key: example_key
    label: 示例参数
    type: select
    default: "选项甲"
    options: ["选项甲", "选项乙", "选项丙"]
    required: true
    group: core
---

<!-- 使用说明 -->

（参数化后的简体中文 Prompt 骨架）

<!-- ORIGINAL_PROMPT -->

（若原文非简体中文，此处原封不动保留原始语言提示词全文）

2. 代码块之后另起一行，以「⚠️ 来源待补全：」列出 source 中仍为空的字段名，提醒我补全；若全部已填写则写「✅ 来源字段完整」。
3. 若文末一次提供多条原始 Prompt，按序号依次为每条输出独立标注 `<!-- FILE: content/03-parameters-recipes/prompts/<kebab-case>.md -->` 的 ```markdown 代码块，并确保每条的 `id` 与文件名互不冲突。
4. 不要输出其他解释。

# 输入
<!-- RAW_PROMPTS_INPUT -->
- 来源信息（可选）：类型=；平台=；作者=；链接=；收集日期=；备注=
- 建议文件名（可选）：
- 原始 Prompt：
<<<
（在此粘贴原始 Prompt）
>>>
````

## 元提示词二：修图 / 视觉工作流 → 标准 Skill 骨架

````text
你是「visual-kit」Agent Skill 架构师。请把我在文末描述的【修图 / 视觉工作流】拆解为一个可被 Agent 加载执行的标准 Skill，分别输出纯净的 SKILL.md 与符合 tpl-skill-meta.json 的定制清单 skill.meta.json。

# 一、拆解原则：推理归 Prompt，计算归 Script
1. 推理（写入 SKILL.md 的执行步骤）：需要视觉判断、审美取舍、意图理解、方案选择、结果评估的环节，以清晰的祈使句指令描述“看什么、依据什么标准、如何决策”。
2. 计算（拆为 scripts/ 下的脚本）：确定性、可重复、可量化的环节——像素/直方图统计、色彩空间转换、尺寸裁切与缩放、批量重命名、EXIF/元数据读写、格式转换、参数文件生成等，一律交给脚本，禁止让模型“心算”。
3. 知识（放入 references/）：篇幅较长、按需查阅的参考资料（评判标准、参数对照表、风格说明），SKILL.md 中只写“何时去读哪个文件”。
4. 每个执行步骤必须标注 [推理] 或 [脚本]；脚本步骤写明调用命令、输入与输出文件。

# 二、SKILL.md 规范（保持纯净）
- YAML Frontmatter 仅包含两个字段：
  - name：kebab-case 技能名，与目录名一致；
  - description：第三人称，说明“做什么 + 何时触发（触发关键词/场景）”，不超过 1024 字符。
- 禁止在 SKILL.md 中写入 id、version、tags、source 等 visual-kit 管理字段（这些全部归 skill.meta.json）。
- 正文章节：## 概述 / ## 输入 / ## 执行步骤（编号列表，逐步标注 [推理] 或 [脚本]）/ ## 输出格式 / ## 异常与回退。
- 可定制参数在正文中以 {{variable_key}} 占位，并在 skill.meta.json 的 variables 中声明（同 tpl-prompt.md 参数槽位规范）。
- 引用可挂载知识时，使用 references/<slot_key>/ 路径描述（打包时由 skill-studio 将所选文档放入该目录）。

# 三、skill.meta.json 规范
严格输出合法 JSON（无注释、无尾逗号），字段如下：
{
  "id": "SKL-<主题大写缩写>-<三位序号>",
  "name": "<与 SKILL.md name 一致>",
  "title": "<中文/英文展示名称>",
  "summary": "<一句话说明>",
  "version": "1.0.0",
  "status": "draft",
  "tags": ["<kebab-case 标签>"],
  "linked_tools": ["skill-studio"],
  "source": { "type": "original | collected | adapted", "platform": "", "author": "", "url": "", "collected_at": "YYYY-MM-DD", "note": "" },
  "variables": [
    { "key": "snake_case", "label": "中文标签", "type": "select | text | number | tags", "default": "...", "options": ["仅 select 必填"], "min": 0, "max": 0 }
  ],
  "knowledge_slots": [
    { "key": "snake_case", "label": "中文标签", "default_doc_ids": ["visual-kit 文档 id，如 TH-COL-001"], "allowed_modules": ["如 01-theory-foundation"] }
  ],
  "optional_scripts": [
    { "id": "kebab-case", "label": "中文标签", "path": "scripts/<file>", "default_enabled": true }
  ]
}
- source：未知字段保留空字符串 ""，禁止臆造作者、链接或日期；type 为 adapted 时在 note 中简述改编点。
- optional_scripts.path 必须与第四部分输出的脚本路径一一对应；SKILL.md 中引用的必需脚本也须列入并设 default_enabled: true。
- variables 中每个 key 必须在 SKILL.md 正文中出现，反之亦然。

# 四、输出格式（依次输出，不要额外解释）
1. 目录树：
skills/<skill-name>/
├── SKILL.md
├── skill.meta.json
├── references/   （如有）
└── scripts/      （如有）
2. ```markdown 代码块：完整 SKILL.md。
3. ```json 代码块：完整 skill.meta.json。
4. 每个脚本一个代码块：首行注释写明相对路径、用途、命令行签名与输入/输出约定；优先 Python 3 标准库，必要时仅使用 Pillow / numpy。
5. 最后另起一行，以「⚠️ 来源待补全：」列出 source 中仍为空的字段名；若全部已填写则写「✅ 来源字段完整」。

# 输入
- 来源信息（可选）：类型=；平台=；作者=；链接=；收集日期=；备注=
- 期望技能名（可选，kebab-case）：
- 工作流描述 / 操作步骤：
<<<
（在此粘贴修图或视觉工作流的描述、截图说明或步骤清单）
>>>
````
