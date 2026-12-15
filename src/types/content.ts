import type {
  PromptTemplateMeta,
  SkillAssetMeta,
  ToolCategory,
  ToolStatus,
} from "../tools/types";

export type FeaturePotential =
  | "none"
  | "ui-helper"
  | "shader-algo"
  | "preset-data"
  | "ai-workflow";

export interface ContentDocItem {
  id: string;
  title: string;
  summary: string;
  module: string;
  sub_module: string;
  module_path: string;
  status: string;
  tags: string[];
  linked_recipes: string[];
  linked_tools: string[];
  dominant_palette: string[];
  reference_images?: string[];
  feature_potential: FeaturePotential | string;
  target_feature: string;
  path: string;
}

export interface ContentRecipeItem {
  preset_id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  path: string;
  series_id?: string;
  series_name?: string;
  series_order?: number;
  derived_from?: string;
}

/** Indexed prompt template (`content/03-parameters-recipes/prompts/*.md`). */
export interface ContentPromptItem extends PromptTemplateMeta {
  /** Path relative to `content/`, e.g. `03-parameters-recipes/prompts/poster-split-50-50.md`. */
  path: string;
}

/** Indexed skill package (`content/03-parameters-recipes/skills/<name>/`). */
export interface ContentSkillItem extends SkillAssetMeta {
  /** Skill directory relative to `content/`. */
  dir: string;
  /** `skill.meta.json` path relative to `content/`. */
  path: string;
  /** `SKILL.md` path relative to `content/`, or null when missing. */
  skill_md_path: string | null;
  /** Files under `references/`, relative to `content/`. */
  reference_files: string[];
  /** Files under `scripts/`, relative to `content/`. */
  script_files: string[];
}

export interface ContentModuleMeta {
  key: string;
  title: string;
  shortTitle: string;
  description: string;
  docCount: number;
}

export interface ToolArchiveMatrixItem {
  is_matrix: true;
  title: string;
  summary: string;
  /** Path relative to `content/`, e.g. `tools-archive/_comparison-matrix.md`. */
  path: string;
}

export interface ToolArchiveDossierItem {
  tool_id: string;
  title: string;
  category: ToolCategory;
  status: ToolStatus;
  one_liner: string;
  similar_tools: string[];
  related_docs: string[];
  /** Path relative to `content/`, e.g. `tools-archive/webgl-previewer.md`. */
  path: string;
}

export interface ToolArchiveIndex {
  matrix: ToolArchiveMatrixItem | null;
  dossiers: ToolArchiveDossierItem[];
}

export interface ContentIndex {
  generatedAt: string;
  totalDocs: number;
  totalRecipes: number;
  totalPrompts: number;
  totalSkills: number;
  modules: ContentModuleMeta[];
  docs: ContentDocItem[];
  recipes: ContentRecipeItem[];
  prompts: ContentPromptItem[];
  skills: ContentSkillItem[];
  toolArchive: ToolArchiveIndex;
}
