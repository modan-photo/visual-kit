/**
 * UI message dictionaries for tool groups and AI workflow tools.
 * EN is the source of truth for keys; ZH must provide every key (type-checked).
 */

const en = {
  /* ---- Top navigation & utility chrome ---- */
  "nav.frontPage": "FRONT PAGE",
  "nav.archive": "ARCHIVE",
  "nav.recipes": "RECIPES",
  "nav.studio": "STUDIO",
  "nav.search": "SEARCH",
  "nav.searchLabel": "Search archive",
  "nav.switchToZh": "Switch language to Chinese",
  "nav.switchToEn": "Switch language to English",
  "nav.darkMode": "Switch to dark mode",
  "nav.lightMode": "Switch to light mode",
  "nav.modulesLabel": "Knowledge modules",
  "nav.primaryLabel": "Primary section navigation",
  "nav.utilitiesLabel": "Utilities and settings",
  "nav.mastheadEdition": "CURATED VISUAL EDITION",
  "nav.mastheadStandards": "STANDARDS & TOOLS",
  "nav.mastheadIndex": "INDEX · {docs} NOTES · {recipes} RECIPES",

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
  "tools.backToNote": "BACK TO NOTE ({id})",
  "tools.loading": "LOADING WORKBENCH…",
  "tools.notFound": 'Tool "{id}" is not registered.',
  "tools.embedReady": "EMBED READY",
  "tools.eyebrow": "MODAN STUDIO · WORKBENCH",
  "tools.title": "Interactive Workbench",
  "tools.deck":
    "Interactive utilities, prompt compilers, and optical tools directly bridged with the Modan Visual editorial archive.",
  "tools.proofingBandTitle": "18% NEUTRAL PROOFING STANDARD",
  "tools.proofingBandDeck":
    "{active} interactive tools ready · {planned} upcoming modules. Every photo comparison and grading canvas mounts on a 0% saturation neutral gray surround to preserve accurate tonal and white-balance judgment.",
  "tools.activeHeading": "INTERACTIVE TOOLS",
  "tools.plannedHeading": "UPCOMING MODULES",
  "tools.sourceNotePrefix": "RELATED NOTE:",
  "tools.slot.preset-parser.title": ".xmp / .costyle Preset Parser & Normalizer",
  "tools.slot.preset-parser.desc":
    "Parse Lightroom (.xmp) and Capture One (.costyle) presets into standardized Modan Visual JSON grading recipes with schema validation.",
  "tools.slot.preset-parser.topic":
    "Export Delivery & Standard Parameter Contract",
  "tools.slot.webgl-previewer.title":
    "WebGL / Shader Live Grading & B&W Channel Mixer",
  "tools.slot.webgl-previewer.desc":
    "GPU-accelerated 8-channel RGB monochrome mixing, S-curve tonal mapping, and 18% neutral gray proofing driven directly by standard JSON recipes.",
  "tools.slot.webgl-previewer.topic":
    "Monochrome Tonal & Channel Mapping Aesthetics",
  "tools.slot.wb-simulator.title": "White Balance & Mixed-Light Cast Simulator",
  "tools.slot.wb-simulator.desc":
    "Interactive 2D Temperature / Tint coordinate pad with standard illuminant spectra presets showing real-time RGB channel gain and clipping warnings.",
  "tools.slot.wb-simulator.topic": "Color Temperature & White Balance",
  "tools.slot.exposure-dof-calc.title":
    "Exposure Reciprocity, DoF & Equivalence Calculator",
  "tools.slot.exposure-dof-calc.desc":
    "Calculate aperture/shutter/ISO reciprocity EV steps, cross-format focal length equivalence, hyperfocal depth of field, and NPF astro shutter limits.",
  "tools.slot.exposure-dof-calc.topic":
    "Exposure Control: Aperture, Shutter & ISO",
  "tools.slot.before-after-slider.title":
    "Before / After Neutral-Gray Proofing Compare Slider",
  "tools.slot.before-after-slider.desc":
    "Keyboard and touch-accessible split-screen grading comparator framed on an 18% neutral gray proofing surround with aspect-ratio verification.",
  "tools.slot.before-after-slider.topic":
    "Repeatable RAW Development Workflow",
  "tools.slot.recipe-verifier.title": "Agent Output & Recipe Verifier",
  "tools.slot.recipe-verifier.desc":
    "Compare Prompt and Skill visual outputs against reference stills and checklists to graduate assets from draft to verified status.",
  "tools.slot.recipe-verifier.topic":
    "Monochrome Tonal & Channel Mapping Aesthetics",

  /* ---- Recipe parameter inspector ---- */
  "recipe.group.light": "LIGHT",
  "recipe.group.color": "COLOR",
  "recipe.group.finishing": "FINISHING",
  "recipe.metric.exposure": "Exposure",
  "recipe.metric.contrast": "Contrast",
  "recipe.metric.highlights": "Highlights",
  "recipe.metric.shadows": "Shadows",
  "recipe.metric.whites": "Whites",
  "recipe.metric.blacks": "Blacks",
  "recipe.metric.wb": "White Balance",
  "recipe.metric.vibrance": "Vibrance",
  "recipe.metric.saturation": "Saturation",
  "recipe.metric.shadowsTint": "Shadows Tint",
  "recipe.metric.highlightsTint": "Highlights Tint",
  "recipe.metric.grain": "Grain",
  "recipe.metric.vignette": "Vignette",
  "recipe.metric.colorSpace": "Color Space",
  "recipe.metric.format": "Export Format",

  /* ---- prompt-studio manifest ---- */
  "tools.prompt-studio.title": "Prompt Studio",
  "tools.prompt-studio.summary":
    "Parameterized prompt workbench: tune variable slots, preview live with change highlights and copy a clean prompt to any AI agent.",

  /* ---- skill-studio manifest ---- */
  "tools.skill-studio.title": "Skill Studio",
  "tools.skill-studio.summary":
    "Customize Agent Skills, mount sliced knowledge notes, toggle Python scripts, lint conflicts and export as .zip, System Prompt or IDE Rules.",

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
  "ps.variantDeleted": 'Deleted variant "{name}"',
  "ps.variantDefaultName": "Variant {n}",
  "ps.storageError": "Could not save locally (storage unavailable or full).",
  "ps.confirmDelete": "Confirm?",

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
  "ps.kb.replaced": "Replaced {label} with archive summary",
  "ps.kb.alreadyPresent": "All items are already in {label}",
  "ps.kb.close": "Close archive panel",
  "ps.varType.text": "text",
  "ps.varType.tags": "tags",
  "ps.varType.select": "select",
  "ps.varType.number": "number",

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

  /* ---- skill-studio ---- */
  "ss.eyebrow": "MODAN STUDIO · SKILL PACKAGING",
  "ss.deck":
    "Configure a base visual skill or compose one from scratch, mount sliced archive knowledge, toggle scripts and export for any Agent or IDE.",
  "ss.libraryCount": "{count} SKILLS",
  "ss.customComposer": "CUSTOM COMPOSER",
  "ss.customTitle": "Custom Skill Composer",
  "ss.customDesc":
    "Assemble a fresh Agent Skill from scratch by naming it, writing instructions and mounting sliced archive notes.",
  "ss.customNameLabel": "Skill name (kebab-case)",
  "ss.customNamePlaceholder": "e.g. portrait-film-grader",
  "ss.customDescLabel": "Trigger description",
  "ss.customDescPlaceholder":
    "Describe what this skill does and when an Agent should trigger it…",
  "ss.customBodyLabel": "Workflow instructions (Markdown)",
  "ss.version": "v{version}",
  "ss.presets": "SAVED CONFIGS",
  "ss.presetName": "Config name…",
  "ss.savePreset": "SAVE CONFIG",
  "ss.noPresets": "No saved configurations for this skill yet.",
  "ss.presetSaved": 'Saved config "{name}"',
  "ss.presetApplied": 'Applied config "{name}"',
  "ss.presetDeleted": 'Deleted config "{name}"',
  "ss.presetDefaultName": "Config {n}",
  "ss.applyPreset": "Apply config {name}",
  "ss.deletePreset": "Delete config {name}",
  "common.retry": "RETRY",
  "common.closeLightbox": "Close image preview",
  "common.zoomImage": "Click to inspect on 18% neutral gray",
  "ss.knowledge": "KNOWLEDGE MOUNTING",
  "ss.knowledgeCount": "{count} MOUNTED",
  "ss.knowledgeSearch": "Search notes in allowed modules…",
  "ss.knowledgeEmpty": "No matching notes in allowed modules.",
  "ss.knowledgeAllModules": "ALL ARCHIVE NOTES",
  "ss.viewSourceNote": "Open note",
  "ss.scripts": "OPTIONAL SCRIPTS",
  "ss.scriptsCount": "{enabled} / {total} ENABLED",
  "ss.noScripts": "This skill has no optional scripts.",
  "ss.buildSummary": "BUILD INSPECTOR",
  "ss.filesCount": "{count} FILES",
  "ss.totalTokens": "~{count} TOTAL TOKENS",
  "ss.lintClean": "0 ISSUES",
  "ss.lintIssues": "{errors} ERR · {warnings} WARN",
  "ss.lintToggle": "INSPECT LINT",
  "ss.tree": "VIRTUAL PACKAGE TREE",
  "ss.downloadZip": "DOWNLOAD .ZIP",
  "ss.downloading": "PACKAGING…",
  "ss.copySystemPrompt": "SYSTEM PROMPT",
  "ss.copyIdeRules": "IDE RULES",
  "ss.copiedSystemPrompt": "COPIED SYSTEM PROMPT",
  "ss.copiedIdeRules": "COPIED IDE RULES",
  "ss.loadingAssets": "Loading skill assets…",
  "ss.assetLoadError": "Failed to load {count} required asset(s): {paths}",
  "ss.retryAssets": "RETRY LOAD",
  "ss.zipDownloaded": "Downloaded {filename}",
  "ss.zipFailed": "Failed to build .zip archive: {message}",
  "ss.customDefaultDesc":
    "Analyze photographs and generate visual recommendations grounded in mounted Modan Visual archive slices.",
  "ss.customDefaultBody":
    "## Overview\n\nPerform visual analysis and provide actionable parameter recommendations grounded in the mounted Modan Visual archive slices.\n\n## Workflow Steps\n\n1. **[Reason]** Read all mounted knowledge slices under `references/` and extract core principles and red lines.\n2. **[Reason]** Diagnose the input photograph or creative brief systematically.\n3. **[Reason]** Output repeatable grading steps and calibrated parameter suggestions.",
  "ss.autoMounted": "Auto-mounted from source note {id}",
  "ss.ingest.button": "INGEST NEW SKILL",
  "ss.ingest.title": "Generate a new Skill skeleton",
  "ss.ingest.deck":
    "Copy the Skill-architecture meta-prompt, paste it with your visual workflow description, then commit SKILL.md + skill.meta.json.",
  "ss.ingest.step1":
    "Copy the meta-prompt below and paste your retouching or visual workflow steps.",
  "ss.ingest.step2":
    "Keep SKILL.md frontmatter pure (name + description only) and verify source attribution in skill.meta.json.",
  "ss.ingest.step3":
    "Save files under the directory below and run npm run build:content (expect 0 warnings).",

  /* ---- ai-compiler linter messages ---- */
  "ss.lint.missingName": "SKILL.md frontmatter is missing a `name` field.",
  "ss.lint.invalidName":
    "SKILL.md `name` (\"{name}\") must be lowercase kebab-case.",
  "ss.lint.missingDescription":
    "SKILL.md frontmatter is missing a `description` trigger field.",
  "ss.lint.missingReference":
    "SKILL.md references `{path}`, which is not in the current bundle.",
  "ss.lint.missingScript":
    "SKILL.md mentions `{path}`, currently disabled in Optional Scripts (Agent will fall back to visual inspection).",
  "ss.lint.conflictIntensitySkin":
    "Aesthetic conflict: grading intensity ({intensity}/100) exceeds 85 while strict skin/memory-color protection is active.",
  "ss.lint.conflictStyleSkin":
    "Aesthetic conflict: mounted note tag \"{tag}\" implies strong stylization while strict skin/memory-color protection is active.",
  "ss.lint.tokenBudget":
    "SKILL.md is ~{tokens} tokens (recommended <= {limit}). Move detailed guidelines into references/ for progressive disclosure.",
} as const;

export type MessageKey = keyof typeof en;

const zh: Record<MessageKey, string> = {
  "nav.frontPage": "头版",
  "nav.archive": "知识档案",
  "nav.recipes": "参数配方",
  "nav.studio": "工具箱",
  "nav.search": "检索",
  "nav.searchLabel": "搜索知识库",
  "nav.switchToZh": "切换至中文",
  "nav.switchToEn": "切换至英文",
  "nav.darkMode": "切换至暗色模式",
  "nav.lightMode": "切换至亮色模式",
  "nav.modulesLabel": "知识内容模块导航",
  "nav.primaryLabel": "主模块导航",
  "nav.utilitiesLabel": "检索与显示设置",
  "nav.mastheadEdition": "策展型视觉工程刊",
  "nav.mastheadStandards": "美学与调色标准",
  "nav.mastheadIndex": "收录 · {docs} 篇文档 · {recipes} 组配方",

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
  "tools.backToNote": "返回来源文档（{id}）",
  "tools.loading": "正在加载工作台…",
  "tools.notFound": "未注册的工具：「{id}」。",
  "tools.embedReady": "支持内嵌",
  "tools.eyebrow": "MODAN STUDIO · 后期工作台",
  "tools.title": "摄影与调色交互工作台",
  "tools.deck":
    "与 Modan Visual 摄影美学档案双向联动的交互式调色、光学与 AI 工作流工具集。",
  "tools.proofingBandTitle": "18% 中性灰防偏色观片标准",
  "tools.proofingBandDeck":
    "当前已上线 {active} 项交互工具 · 规划中 {planned} 项扩展模块。所有照片对比与实时调色画布均强制挂载于 0% 饱和度 18% 标准中性灰背板，确保色温与影调评判零偏色。",
  "tools.activeHeading": "可用交互工具",
  "tools.plannedHeading": "规划中的工具模块",
  "tools.sourceNotePrefix": "关联理论：",
  "tools.slot.preset-parser.title": ".xmp / .costyle 预设解析与转换器",
  "tools.slot.preset-parser.desc":
    "解析 Lightroom (.xmp) 与 Capture One (.costyle) 原始调色文件，归一化为 Modan Visual 标准 JSON 配方并校验参数完整性。",
  "tools.slot.preset-parser.topic": "导出交付与标准参数契约",
  "tools.slot.webgl-previewer.title": "WebGL / Shader 实时调色与黑白通道预览器",
  "tools.slot.webgl-previewer.desc":
    "基于 GPU Shader 实现 8 通道 RGB 灰阶混合、S 曲线影调映射与中性灰防偏色检视画布，实时响应标准 JSON 配方参数。",
  "tools.slot.webgl-previewer.topic": "黑白影调与通道映射美学",
  "tools.slot.wb-simulator.title": "白平衡与混合光源偏色模拟控件",
  "tools.slot.wb-simulator.desc":
    "提供色温（Temperature）与绿—洋红（Tint）二维交互坐标与典型光源光谱预设，实时演示 RGB 通道增益与溢出预警。",
  "tools.slot.wb-simulator.topic": "色温与白平衡",
  "tools.slot.exposure-dof-calc.title": "曝光互易律与景深等效视角计算器",
  "tools.slot.exposure-dof-calc.desc":
    "覆盖光圈/快门/ISO 等效 EV 换算、不同画幅等效焦距视角、超焦距景深边界以及无跟踪星野安全快门（NPF 法则）。",
  "tools.slot.exposure-dof-calc.topic": "曝光控制：光圈、快门与 ISO",
  "tools.slot.before-after-slider.title": "Before / After 中性灰检视滑块对比组件",
  "tools.slot.before-after-slider.desc":
    "支持键盘与触控交互的前后调色效果叠层对比组件，内置宽高比校验与 18% 中性灰防偏色观片背景框。",
  "tools.slot.before-after-slider.topic": "可重复 RAW 显影工作流",
  "tools.slot.recipe-verifier.title": "Agent 产出验效台",
  "tools.slot.recipe-verifier.desc":
    "对照参考图与验收清单比对 Prompt / Skill 产出效果，辅助资产从草稿演进至已验证状态。",
  "tools.slot.recipe-verifier.topic": "黑白影调与通道映射美学",

  "recipe.group.light": "光影基线",
  "recipe.group.color": "色彩关系",
  "recipe.group.finishing": "质感交付",
  "recipe.metric.exposure": "曝光",
  "recipe.metric.contrast": "对比度",
  "recipe.metric.highlights": "高光",
  "recipe.metric.shadows": "阴影",
  "recipe.metric.whites": "白色",
  "recipe.metric.blacks": "黑色",
  "recipe.metric.wb": "白平衡模式",
  "recipe.metric.vibrance": "自然饱和度",
  "recipe.metric.saturation": "饱和度",
  "recipe.metric.shadowsTint": "暗部色偏",
  "recipe.metric.highlightsTint": "高光色偏",
  "recipe.metric.grain": "颗粒",
  "recipe.metric.vignette": "暗角",
  "recipe.metric.colorSpace": "输出色彩空间",
  "recipe.metric.format": "导出格式",

  "tools.prompt-studio.title": "参数化提示词工作台",
  "tools.prompt-studio.summary":
    "调整提示词模板的审美参数槽位，实时预览并高亮改动，一键复制无占位符的纯净 Prompt 交付给任意 AI Agent。",

  "tools.skill-studio.title": "Skill 定制与打包台",
  "tools.skill-studio.summary":
    "定制 Agent Skill 参数、挂载知识库切片、开关确定性脚本、检测冲突与 Token 预算，一键导出 .zip / System Prompt / IDE Rules。",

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
  "ps.variantDeleted": "已删除变体「{name}」",
  "ps.variantDefaultName": "变体 {n}",
  "ps.storageError": "无法写入本地存储（存储受限或空间已满）。",
  "ps.confirmDelete": "确认删除？",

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
  "ps.kb.replaced": "已用知识摘要替换「{label}」",
  "ps.kb.alreadyPresent": "「{label}」中已包含全部内容",
  "ps.kb.close": "关闭知识库面板",
  "ps.varType.text": "文本",
  "ps.varType.tags": "标签",
  "ps.varType.select": "单选",
  "ps.varType.number": "数值",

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

  "ss.eyebrow": "MODAN STUDIO · SKILL 打包台",
  "ss.deck":
    "选择技能基座或从空白组装，挂载精炼后的知识库切片与确定性脚本，一键导出给任意 Agent 或 IDE。",
  "ss.libraryCount": "{count} 个技能",
  "ss.customComposer": "空白组装模式",
  "ss.customTitle": "空白 Skill 组装器",
  "ss.customDesc":
    "从零填写技能名称、触发描述与执行步骤，并挑选知识库切片快速拼装标准 Skill 包。",
  "ss.customNameLabel": "技能名称（kebab-case）",
  "ss.customNamePlaceholder": "例如：portrait-film-grader",
  "ss.customDescLabel": "触发描述（description）",
  "ss.customDescPlaceholder": "说明该技能做什么、在什么场景下触发…",
  "ss.customBodyLabel": "执行步骤（Markdown）",
  "ss.version": "v{version}",
  "ss.presets": "常用定制方案",
  "ss.presetName": "方案名称…",
  "ss.savePreset": "保存方案",
  "ss.noPresets": "该技能暂无已保存的定制方案。",
  "ss.presetSaved": "已保存方案「{name}」",
  "ss.presetApplied": "已应用方案「{name}」",
  "ss.presetDeleted": "已删除方案「{name}」",
  "ss.presetDefaultName": "方案 {n}",
  "ss.applyPreset": "应用方案「{name}」",
  "ss.deletePreset": "删除方案「{name}」",
  "common.retry": "重试",
  "common.closeLightbox": "关闭大图检视",
  "common.zoomImage": "点击在 18% 中性灰画布上放大检视",
  "ss.knowledge": "知识库动态挂载",
  "ss.knowledgeCount": "已挂载 {count} 篇",
  "ss.knowledgeSearch": "检索允许模块内的文档…",
  "ss.knowledgeEmpty": "允许模块内没有匹配的文档。",
  "ss.knowledgeAllModules": "全库知识文档",
  "ss.viewSourceNote": "查看原文",
  "ss.scripts": "随包脚本开关",
  "ss.scriptsCount": "已启用 {enabled} / {total}",
  "ss.noScripts": "该技能没有可选随包脚本。",
  "ss.buildSummary": "构建与规范检视",
  "ss.filesCount": "{count} 个文件",
  "ss.totalTokens": "总计约 {count} Tokens",
  "ss.lintClean": "0 预警",
  "ss.lintIssues": "{errors} 错误 · {warnings} 预警",
  "ss.lintToggle": "查看明细",
  "ss.tree": "虚拟打包目录树",
  "ss.downloadZip": "下载 Skill .ZIP",
  "ss.downloading": "正在打包…",
  "ss.copySystemPrompt": "复制 System Prompt",
  "ss.copyIdeRules": "复制 IDE Rules",
  "ss.copiedSystemPrompt": "已复制 System Prompt",
  "ss.copiedIdeRules": "已复制 IDE Rules",
  "ss.loadingAssets": "正在加载技能资产…",
  "ss.assetLoadError": "有 {count} 项依赖资产加载失败：{paths}",
  "ss.retryAssets": "重试加载",
  "ss.zipDownloaded": "已下载 {filename}",
  "ss.zipFailed": "打包 .zip 失败：{message}",
  "ss.customDefaultDesc":
    "基于挂载的 Modan Visual 知识切片分析照片并输出可复现的视觉调整建议。",
  "ss.customDefaultBody":
    "## 概述\n\n基于挂载的 Modan Visual 知识切片执行视觉分析与参数建议。\n\n## 执行步骤\n\n1. **[推理]** 查阅 `references/` 目录下的全部知识切片，提炼核心原则与红线。\n2. **[推理]** 对用户输入的照片或需求进行结构化诊断。\n3. **[推理]** 输出可复现的调整步骤与参数建议。",
  "ss.autoMounted": "已从来源文档自动预挂载 {id}",
  "ss.ingest.button": "生成新 Skill 骨架",
  "ss.ingest.title": "拆解并生成新 Skill 骨架",
  "ss.ingest.deck":
    "复制 Skill 拆解元提示词，连同你的修图/视觉工作流步骤发送给任意 AI，再将 SKILL.md 与 skill.meta.json 落库。",
  "ss.ingest.step1": "复制下方元提示词，并在末尾粘贴你的工作流描述或步骤清单。",
  "ss.ingest.step2":
    "保持 SKILL.md 顶部 Frontmatter 纯净（仅 name / description），并在 skill.meta.json 中补全 source 来源。",
  "ss.ingest.step3":
    "保存到下方目录并执行 npm run build:content（应输出 0 warnings）。",

  "ss.lint.missingName": "SKILL.md 顶部 Frontmatter 缺少 `name` 字段。",
  "ss.lint.invalidName":
    "SKILL.md 的 `name`（\"{name}\"）必须为小写 kebab-case。",
  "ss.lint.missingDescription":
    "SKILL.md 顶部 Frontmatter 缺少 `description` 触发描述。",
  "ss.lint.missingReference":
    "SKILL.md 引用了 `{path}`，但当前打包清单中不包含该文件。",
  "ss.lint.missingScript":
    "SKILL.md 提及 `{path}`，当前未在随包脚本中勾选（Agent 将回退至纯视觉判断）。",
  "ss.lint.conflictIntensitySkin":
    "审美冲突预警：风格化调色强度（{intensity}/100）超过 85，同时启用了「严格锁定记忆色红线」。",
  "ss.lint.conflictStyleSkin":
    "审美冲突预警：已挂载文档标签「{tag}」包含强风格化/偏色倾向，与「严格锁定记忆色红线」可能冲突。",
  "ss.lint.tokenBudget":
    "SKILL.md 估算约 {tokens} Tokens（建议 ≤ {limit}），建议将长细则下沉至 references/ 实现渐进式披露。",
};

export const MESSAGES: Record<"en" | "zh", Record<MessageKey, string>> = {
  en,
  zh,
};
