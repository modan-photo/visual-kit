/**
 * Thin compatibility adapter over the unified Custom Recipes Store
 * (`src/tools/shared/preset-library/custom-recipes-store.ts`).
 */

import {
  deleteCustomRecipe,
  listCustomRecipes,
  saveCustomRecipe,
  type CustomRecipeRecord,
  type SaveCustomRecipeOptions,
  type SaveRecipeResult,
} from "@tools/shared/preset-library";
import type { UnifiedPreset } from "@tools/shared/parsers";

export type StyleDraft = CustomRecipeRecord;

export function listStyleDrafts(): StyleDraft[] {
  return listCustomRecipes();
}

export function saveStyleDraft(
  name: string,
  preset: UnifiedPreset,
  options?: Omit<SaveCustomRecipeOptions, "name">,
): SaveRecipeResult {
  return saveCustomRecipe(preset, { ...options, name });
}

export function deleteStyleDraft(id: string): StyleDraft[] {
  return deleteCustomRecipe(id).records;
}
