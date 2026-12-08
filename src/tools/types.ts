import type { ComponentType, LazyExoticComponent } from "react";

export type ToolCategory = "ui-helper" | "shader-algo" | "preset-data";

export type ToolStatus = "planned" | "beta" | "stable";

/** Context passed when launching a tool from a knowledge document. */
export interface ToolLaunchContext {
  sourceDocId?: string;
  recipeIds?: string[];
  palette?: string[];
  referenceImages?: string[];
}

/** Unified props contract for both standalone workbench and embedded doc views. */
export interface ToolViewProps {
  mode: "full" | "embed";
  context?: ToolLaunchContext;
  onNavigateDoc?: (docId: string) => void;
}

/** Declarative manifest registered in `src/tools/registry.ts`. */
export interface ToolManifest {
  id: string;
  category: ToolCategory;
  titleKey: string;
  summaryKey: string;
  status: ToolStatus;
  supportsEmbed?: boolean;
  relatedDocIds?: string[];
  component: LazyExoticComponent<ComponentType<ToolViewProps>>;
}
