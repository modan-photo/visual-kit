/**
 * Strips leading YAML frontmatter block (`--- ... ---`) from a Markdown file
 * so only the document body is passed to the Markdown renderer.
 */
export function stripFrontmatter(markdown: string): string {
  const normalized = markdown.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return normalized;
  }
  return normalized.slice(match[0].length).replace(/^\s*\r?\n/, "");
}

/** Friendly Chinese/English labels for sub-modules under content/. */
const SUB_MODULE_LABELS: Record<string, string> = {
  "color-science": "色彩科学",
  "composition-geometry": "构图与几何",
  "light-and-tonality": "光影与影调",
  "optics-and-texture": "光学与质感",
  "visual-psychology": "视觉心理学",
  "color-palettes": "色彩搭配",
  "film-emulsions": "胶片乳剂",
  "lighting-physics": "布光物理",
  diagnosis: "画面诊断",
  "genre-sops": "题材拍摄 SOP",
  "pre-to-post": "前期到后期工作流",
  cinema: "电影拉片",
  "fine-art": "绘画艺术",
  photography: "摄影作品",
  "camera-bodies": "机身系统",
  "display-and-calibration": "显示与校色",
  "lenses-and-filters": "镜头与滤镜",
  "lighting-and-modifiers": "灯光与控光附件",
  "support-and-storage": "脚架与存储",
};

export function formatSubModuleLabel(subModule: string): string {
  if (!subModule) return "通用文档";
  return SUB_MODULE_LABELS[subModule] ?? subModule;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "草稿 Draft",
  review: "评审中 Review",
  published: "已发布 Published",
  archived: "已归档 Archived",
};

export function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

const FEATURE_POTENTIAL_LABELS: Record<string, string> = {
  none: "纯理论认知",
  "ui-helper": "UI 辅助控件潜力",
  "shader-algo": "Shader 算法潜力",
  "preset-data": "标准预设数据潜力",
};

export function formatFeaturePotential(potential: string): string {
  return FEATURE_POTENTIAL_LABELS[potential] ?? potential;
}
