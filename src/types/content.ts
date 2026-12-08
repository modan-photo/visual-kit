export type FeaturePotential = "none" | "ui-helper" | "shader-algo" | "preset-data";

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
}

export interface ContentModuleMeta {
  key: string;
  title: string;
  shortTitle: string;
  description: string;
  docCount: number;
}

export interface ContentIndex {
  generatedAt: string;
  totalDocs: number;
  totalRecipes: number;
  modules: ContentModuleMeta[];
  docs: ContentDocItem[];
  recipes: ContentRecipeItem[];
}
