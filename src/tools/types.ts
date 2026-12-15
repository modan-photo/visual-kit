import type { ComponentType, LazyExoticComponent } from "react";

export type ToolCategory =
  | "ui-helper"
  | "shader-algo"
  | "preset-data"
  | "ai-workflow";

export type ToolStatus = "planned" | "beta" | "stable";

/** Context passed when launching a tool from a knowledge document or Recipes page. */
export interface ToolLaunchContext {
  sourceDocId?: string;
  sourceTab?: "recipes";
  recipeIds?: string[];
  /** Optional full JSON preset object (supports both built-in and local custom recipes). */
  initialPreset?: Record<string, unknown>;
  palette?: string[];
  referenceImages?: string[];
  /** Optional target prompt ID for direct deep-linking into Prompt Studio workbench. */
  promptId?: string;
  /** Optional target skill ID (or name) for direct deep-linking into Skill Studio workbench. */
  skillId?: string;
}

/** Unified props contract for both standalone workbench and embedded doc views. */
export interface ToolViewProps {
  mode: "full" | "embed";
  context?: ToolLaunchContext;
  onNavigateDoc?: (docId: string) => void;
  onNavigateRecipes?: (recipeId?: string) => void;
  onBackToStudio?: () => void;
  onOpenGuide?: () => void;
}

/** Declarative manifest registered in `src/tools/registry.ts`. */
export interface ToolManifest {
  id: string;
  category: ToolCategory;
  titleKey: string;
  summaryKey: string;
  status: ToolStatus;
  supportsEmbed?: boolean;
  /** When true, mounts edge-to-edge without outer page padding/footer so the workbench owns its 100dvh frame & top bar. */
  fullViewport?: boolean;
  relatedDocIds?: string[];
  component: LazyExoticComponent<ComponentType<ToolViewProps>>;
}

/* -------------------------------------------------------------------------- */
/* AI Workflow assets: content/03-parameters-recipes/{prompts,skills}/         */
/* -------------------------------------------------------------------------- */

/** How an asset entered the repository. */
export type AssetSourceType = "original" | "collected" | "adapted";

/** Structured provenance record shared by prompt templates and skills. */
export interface AssetSource {
  type: AssetSourceType;
  /** Original language of the source prompt before zh-CN normalization (e.g. en, zh-TW, zh-CN, ja). */
  original_lang?: string;
  /** e.g. Xiaohongshu / X / GitHub / Midjourney / Internal */
  platform: string;
  author: string;
  url: string;
  /** YYYY-MM-DD */
  collected_at: string;
  note: string;
}

export type PromptVariableType = "select" | "text" | "number" | "tags";

export type PromptVariableGroup =
  | "core"
  | "composition"
  | "style"
  | "typography"
  | "constraints";

export type PromptInputMode = "image-to-image" | "text-to-image";

export type PromptLang = "en" | "zh-CN" | "zh-TW";

interface PromptVariableBase {
  key: string;
  label: string;
  /** Marks a core required slot (e.g. destination city in a travel poster). */
  required?: boolean;
  /** Optional grouping key for structured multi-slot forms. */
  group?: PromptVariableGroup;
}

export interface PromptSelectVariable extends PromptVariableBase {
  type: "select";
  default: string;
  options: string[];
}

export interface PromptTextVariable extends PromptVariableBase {
  type: "text";
  default: string;
}

export interface PromptNumberVariable extends PromptVariableBase {
  type: "number";
  default: number;
  min?: number;
  max?: number;
}

/** Rendered by joining items with "、". */
export interface PromptTagsVariable extends PromptVariableBase {
  type: "tags";
  default: string[];
  options?: string[];
}

/** Parameter slot referenced as `{{key}}` in a prompt body or SKILL.md. */
export type PromptVariable =
  | PromptSelectVariable
  | PromptTextVariable
  | PromptNumberVariable
  | PromptTagsVariable;

export type PromptCategory =
  | "image-editing"
  | "image-generation"
  | "style-analysis"
  | "diagnosis";

export type AiAssetStatus = "draft" | "verified" | "archived";

/** Frontmatter contract of `content/03-parameters-recipes/prompts/*.md` (see `tpl-prompt.md`). */
export interface PromptTemplateMeta {
  id: string;
  title: string;
  summary: string;
  module: string;
  category: PromptCategory | string;
  input_mode?: PromptInputMode;
  prompt_lang?: PromptLang;
  aspect_ratio?: string;
  status: AiAssetStatus | string;
  tags: string[];
  linked_tools: string[];
  source: AssetSource;
  variables: PromptVariable[];
}

/** Mountable `content/` knowledge for a skill package. */
export interface SkillKnowledgeSlot {
  key: string;
  label: string;
  default_doc_ids: string[];
  allowed_modules: string[];
}

/** Script that can be toggled into a skill package. */
export interface SkillOptionalScript {
  id: string;
  label: string;
  /** Relative to the skill directory, e.g. `scripts/measure.py`. */
  path: string;
  default_enabled: boolean;
}

/** Contract of `content/03-parameters-recipes/skills/<name>/skill.meta.json` (see `tpl-skill-meta.json`). */
export interface SkillAssetMeta {
  id: string;
  /** kebab-case, must match SKILL.md `name` and the directory name. */
  name: string;
  title: string;
  summary: string;
  version: string;
  status: AiAssetStatus | string;
  tags: string[];
  linked_tools: string[];
  source: AssetSource;
  variables: PromptVariable[];
  knowledge_slots: SkillKnowledgeSlot[];
  optional_scripts: SkillOptionalScript[];
}
