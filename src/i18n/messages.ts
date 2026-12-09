/**
 * UI message dictionaries for tool groups and AI workflow tools.
 * EN is the source of truth for keys; ZH must provide every key (type-checked).
 */

const en = {
  /* ---- Tool groups (ToolCategory) ---- */
  "tools.group.all": "ALL",
  "tools.group.ui-helper": "UI-HELPER",
  "tools.group.shader-algo": "SHADER-ALGO",
  "tools.group.preset-data": "PRESET-DATA",
  "tools.group.ai-workflow": "AI WORKFLOW",
  "tools.status.planned": "PLANNED",
  "tools.status.beta": "BETA",
  "tools.status.stable": "STABLE",
  "tools.open": "OPEN WORKBENCH",
  "tools.backToStudio": "BACK TO STUDIO",
  "tools.loading": "LOADING WORKBENCH…",
  "tools.notFound": 'Tool "{id}" is not registered.',
  "tools.embedReady": "EMBED READY",

  /* ---- prompt-studio manifest ---- */
  "tools.prompt-studio.title": "Prompt Studio",
  "tools.prompt-studio.summary":
    "Parameterized prompt workbench: tune variable slots, preview live with change highlights and copy a clean prompt to any AI agent.",

  /* ---- prompt-studio: header & library ---- */
  "ps.eyebrow": "MODAN STUDIO · AI WORKFLOW",
  "ps.deck":
    "Pick a curated prompt template, adjust its aesthetic slots and deliver a clean, placeholder-free prompt.",
  "ps.library": "TEMPLATE LIBRARY",
  "ps.libraryCount": "{count} TEMPLATES",
  "ps.filterPlaceholder": "Filter by title, tag or id…",
  "ps.filterLabel": "Filter prompt templates",
  "ps.allCategories": "ALL",
  "ps.noMatch": "No templates match this filter.",
  "ps.empty":
    "No prompt templates indexed yet. Add Markdown files under content/03-parameters-recipes/prompts/ and run npm run build:content.",
  "ps.category.image-editing": "IMAGE EDITING",
  "ps.category.image-generation": "IMAGE GENERATION",
  "ps.category.style-analysis": "STYLE ANALYSIS",
  "ps.category.diagnosis": "DIAGNOSIS",
  "ps.status.draft": "DRAFT",
  "ps.status.verified": "VERIFIED",
  "ps.status.archived": "ARCHIVED",

  /* ---- prompt-studio: source attribution ---- */
  "ps.source": "SOURCE",
  "ps.sourceType.original": "ORIGINAL",
  "ps.sourceType.collected": "COLLECTED",
  "ps.sourceType.adapted": "ADAPTED",
  "ps.platform": "Platform",
  "ps.author": "Author",
  "ps.collectedAt": "Collected",
  "ps.note": "Note",
  "ps.openSource": "Original link",
  "ps.sourceUnknown": "Not recorded",

  /* ---- prompt-studio: launch context banner ---- */
  "ps.banner.from": "LAUNCHED FROM NOTE",
  "ps.banner.back": "BACK TO NOTE",
  "ps.banner.palette": "Dominant palette",

  /* ---- prompt-studio: parameters form ---- */
  "ps.params": "PARAMETERS",
  "ps.slots": "{count} SLOTS",
  "ps.modifiedCount": "{count} MODIFIED",
  "ps.modified": "MODIFIED",
  "ps.reset": "RESET DEFAULTS",
  "ps.resetField": "Reset",
  "ps.resetFieldLabel": "Reset {label} to default",
  "ps.addTagPlaceholder": "Add tag, press Enter…",
  "ps.addTag": "Add",
  "ps.removeTag": "Remove {tag}",
  "ps.noTags": "No tags — this slot renders empty.",
  "ps.range": "Range {min}–{max}",
  "ps.decrease": "Decrease {label}",
  "ps.increase": "Increase {label}",
  "ps.defaultHint": "Default: {value}",

  /* ---- prompt-studio: variants ---- */
  "ps.variants": "MY VARIANTS",
  "ps.variantName": "Variant name…",
  "ps.saveVariant": "SAVE VARIANT",
  "ps.noVariants": "No saved variants for this template yet.",
  "ps.applyVariant": "Apply variant {name}",
  "ps.deleteVariant": "Delete variant {name}",
  "ps.variantSaved": 'Saved variant "{name}"',
  "ps.variantApplied": 'Applied variant "{name}"',
  "ps.variantDefaultName": "Variant {n}",

  /* ---- prompt-studio: knowledge base binding ---- */
  "ps.kb.toggle": "INJECT FROM ARCHIVE",
  "ps.kb.open": "Archive",
  "ps.kb.openFor": "Inject archive style into {label}",
  "ps.kb.title": "STYLE DNA & CASE STUDIES",
  "ps.kb.deck":
    "Inject a note's style summary or tags into a text / tags slot.",
  "ps.kb.search": "Search style notes…",
  "ps.kb.target": "Target slot",
  "ps.kb.injectSummary": "INJECT SUMMARY",
  "ps.kb.injectTags": "INJECT TAGS",
  "ps.kb.empty": "No matching notes in Aesthetics / Case Studies.",
  "ps.kb.noTargets": "This template has no text or tags slots.",
  "ps.kb.injected": "Injected into {label}",
  "ps.kb.close": "Close archive panel",

  /* ---- prompt-studio: preview & delivery ---- */
  "ps.preview": "LIVE PREVIEW",
  "ps.chars": "{count} CHARS",
  "ps.tokens": "~{count} TOKENS",
  "ps.highlight": "SHOW CHANGES",
  "ps.copy": "COPY PROMPT",
  "ps.copied": "COPIED",
  "ps.copyFailed": "Copy failed — select the text manually.",
  "ps.download": "DOWNLOAD .MD",
  "ps.unresolved": "Unresolved placeholders: {keys}",
  "ps.loadingBody": "Loading template body…",
  "ps.loadError": "Failed to load template: {message}",
  "ps.retry": "RETRY",
  "ps.jumpToField": "Edit {label}",

  /* ---- prompt-studio: ingest dialog ---- */
  "ps.ingest.button": "INGEST NEW PROMPT",
  "ps.ingest.title": "Ingest a new prompt",
  "ps.ingest.deck":
    "Copy the standardized meta-prompt, paste it into any AI chat together with the raw prompt and its source, then commit the returned Markdown.",
  "ps.ingest.step1":
    "Copy the meta-prompt below and fill in the raw prompt and source fields.",
  "ps.ingest.step2":
    "Review the skeleton, variable defaults and source attribution returned by the AI.",
  "ps.ingest.step3":
    "Save it under the path below and run npm run build:content (expect 0 warnings).",
  "ps.ingest.path": "TARGET PATH",
  "ps.ingest.copy": "COPY META-PROMPT",
  "ps.ingest.copied": "META-PROMPT COPIED",
  "ps.ingest.loading": "Loading meta-prompt…",
  "ps.ingest.builtin": "Using built-in fallback meta-prompt.",
  "ps.ingest.sourceDoc": "Source: content/00-templates/meta-prompt-ingest.md",
  "ps.ingest.close": "Close",
} as const;

export type MessageKey = keyof typeof en;

const zh: Record<MessageKey, string> = {
  "tools.group.all": "全部",
  "tools.group.ui-helper": "交互控件",
  "tools.group.shader-algo": "着色算法",
  "tools.group.preset-data": "预设数据",
  "tools.group.ai-workflow": "AI 工作流",
  "tools.status.planned": "规划中",
  "tools.status.beta": "测试版",
  "tools.status.stable": "稳定版",
  "tools.open": "打开工作台",
  "tools.backToStudio": "返回工具箱",
  "tools.loading": "正在加载工作台…",
  "tools.notFound": "未注册的工具：「{id}」。",
  "tools.embedReady": "支持内嵌",

  "tools.prompt-studio.title": "参数化提示词工作台",
  "tools.prompt-studio.summary":
    "调整提示词模板的审美参数槽位，实时预览并高亮改动，一键复制无占位符的纯净 Prompt 交付给任意 AI Agent。",

  "ps.eyebrow": "MODAN STUDIO · AI 工作流",
  "ps.deck":
    "选择精选提示词模板，调整审美参数槽位，交付纯净、无占位符残留的完整 Prompt。",
  "ps.library": "模板库",
  "ps.libraryCount": "{count} 个模板",
  "ps.filterPlaceholder": "按标题、标签或 ID 过滤…",
  "ps.filterLabel": "过滤提示词模板",
  "ps.allCategories": "全部",
  "ps.noMatch": "没有符合条件的模板。",
  "ps.empty":
    "尚未索引任何提示词模板。请在 content/03-parameters-recipes/prompts/ 下新增 Markdown 并执行 npm run build:content。",
  "ps.category.image-editing": "图像编辑",
  "ps.category.image-generation": "图像生成",
  "ps.category.style-analysis": "风格分析",
  "ps.category.diagnosis": "诊断",
  "ps.status.draft": "草稿",
  "ps.status.verified": "已验证",
  "ps.status.archived": "已归档",

  "ps.source": "来源",
  "ps.sourceType.original": "原创",
  "ps.sourceType.collected": "收集",
  "ps.sourceType.adapted": "改编",
  "ps.platform": "平台",
  "ps.author": "作者",
  "ps.collectedAt": "收集日期",
  "ps.note": "备注",
  "ps.openSource": "原始链接",
  "ps.sourceUnknown": "未记录",

  "ps.banner.from": "来源文档",
  "ps.banner.back": "返回原文档",
  "ps.banner.palette": "主色调",

  "ps.params": "参数",
  "ps.slots": "{count} 个槽位",
  "ps.modifiedCount": "已改 {count} 项",
  "ps.modified": "已修改",
  "ps.reset": "重置默认值",
  "ps.resetField": "重置",
  "ps.resetFieldLabel": "将「{label}」重置为默认值",
  "ps.addTagPlaceholder": "输入标签后回车…",
  "ps.addTag": "添加",
  "ps.removeTag": "删除「{tag}」",
  "ps.noTags": "暂无标签——该槽位将渲染为空。",
  "ps.range": "范围 {min}–{max}",
  "ps.decrease": "减小{label}",
  "ps.increase": "增大{label}",
  "ps.defaultHint": "默认：{value}",

  "ps.variants": "我的常用变体",
  "ps.variantName": "变体名称…",
  "ps.saveVariant": "保存为变体",
  "ps.noVariants": "该模板暂无已保存的变体。",
  "ps.applyVariant": "应用变体「{name}」",
  "ps.deleteVariant": "删除变体「{name}」",
  "ps.variantSaved": "已保存变体「{name}」",
  "ps.variantApplied": "已应用变体「{name}」",
  "ps.variantDefaultName": "变体 {n}",

  "ps.kb.toggle": "从知识库注入",
  "ps.kb.open": "知识库",
  "ps.kb.openFor": "从知识库为「{label}」注入风格",
  "ps.kb.title": "风格基因与经典案例",
  "ps.kb.deck": "将文档的风格摘要或标签注入到文本 / 标签类参数槽位。",
  "ps.kb.search": "检索风格文档…",
  "ps.kb.target": "目标槽位",
  "ps.kb.injectSummary": "注入摘要",
  "ps.kb.injectTags": "注入标签",
  "ps.kb.empty": "风格美学 / 经典案例中没有匹配的文档。",
  "ps.kb.noTargets": "该模板没有文本或标签类槽位。",
  "ps.kb.injected": "已注入到「{label}」",
  "ps.kb.close": "关闭知识库面板",

  "ps.preview": "实时预览",
  "ps.chars": "{count} 字符",
  "ps.tokens": "约 {count} Tokens",
  "ps.highlight": "显示改动高亮",
  "ps.copy": "一键复制",
  "ps.copied": "已复制",
  "ps.copyFailed": "复制失败，请手动选择文本。",
  "ps.download": "下载 .MD",
  "ps.unresolved": "未解析的占位符：{keys}",
  "ps.loadingBody": "正在加载模板正文…",
  "ps.loadError": "模板加载失败：{message}",
  "ps.retry": "重试",
  "ps.jumpToField": "编辑「{label}」",

  "ps.ingest.button": "解析新 Prompt",
  "ps.ingest.title": "解析并入库新 Prompt",
  "ps.ingest.deck":
    "复制标准化元提示词，连同原始 Prompt 与来源信息一并发送给任意 AI，再将返回的 Markdown 落库。",
  "ps.ingest.step1": "复制下方元提示词，并在末尾填入原始 Prompt 与来源信息。",
  "ps.ingest.step2": "人工复核 AI 返回的骨架、变量默认值与来源署名。",
  "ps.ingest.step3":
    "保存到下方路径并执行 npm run build:content（应输出 0 warnings）。",
  "ps.ingest.path": "落库路径",
  "ps.ingest.copy": "复制元提示词",
  "ps.ingest.copied": "元提示词已复制",
  "ps.ingest.loading": "正在加载元提示词…",
  "ps.ingest.builtin": "正在使用内置的备用元提示词。",
  "ps.ingest.sourceDoc": "来源：content/00-templates/meta-prompt-ingest.md",
  "ps.ingest.close": "关闭",
};

export const MESSAGES: Record<"en" | "zh", Record<MessageKey, string>> = {
  en,
  zh,
};
