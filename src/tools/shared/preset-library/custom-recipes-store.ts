/**
 * Unified Local Custom Recipes Store (Single Source of Truth)
 *
 * Shared by both Style / Look Designer (Library + Save to Recipes) and
 * RecipesPage / RecipeModal (Display + Import JSON + Remix + Delete).
 * Reuses the existing `visual-kit:style-designer:drafts` localStorage key so
 * previously saved user looks migrate seamlessly with zero data loss.
 */

import {
  clonePreset,
  normalizeJsonPreset,
  type UnifiedPreset,
} from "@tools/shared/parsers";

export const CUSTOM_RECIPES_STORAGE_KEY = "visual-kit:style-designer:drafts";
export const CUSTOM_RECIPES_CHANGED_EVENT = "vk-custom-recipes-changed";
const MAX_CUSTOM_RECIPES = 48;

export interface CustomRecipeRecord {
  /** Matches `preset.meta.id` */
  id: string;
  name: string;
  savedAt: string;
  preset: UnifiedPreset;
}

export interface SaveCustomRecipeOptions {
  name?: string;
  seriesId?: string;
  seriesName?: string;
  tags?: string[];
  derivedFrom?: string;
  /** Keep existing ID when explicitly importing an external JSON with its own ID */
  preserveId?: boolean;
}

export type SaveRecipeResult =
  | { ok: true; record: CustomRecipeRecord; records: CustomRecipeRecord[] }
  | { ok: false; error: string };

function emitChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(CUSTOM_RECIPES_CHANGED_EVENT));
  } catch {
    // Ignore event dispatch failures
  }
}

export function generateCustomPresetId(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, "0");
  return `PRESET_CUSTOM_${stamp}_${rand}`;
}

function persistRecords(records: CustomRecipeRecord[]): boolean {
  if (typeof window === "undefined") return false;
  try {
    const serialized = JSON.stringify(records);
    window.localStorage.setItem(CUSTOM_RECIPES_STORAGE_KEY, serialized);
    // Verify write succeeded (guards against restricted/quota-capped iframes)
    const verify = window.localStorage.getItem(CUSTOM_RECIPES_STORAGE_KEY);
    if (verify === null) return false;
    emitChanged();
    return true;
  } catch {
    return false;
  }
}

export function listCustomRecipes(): CustomRecipeRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_RECIPES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CustomRecipeRecord =>
          item !== null &&
          typeof item === "object" &&
          typeof (item as CustomRecipeRecord).id === "string" &&
          typeof (item as CustomRecipeRecord).name === "string" &&
          typeof (item as CustomRecipeRecord).preset === "object" &&
          (item as CustomRecipeRecord).preset !== null,
      )
      .map((item) => {
        // Ensure legacy draft records have consistent meta.id
        const preset = item.preset;
        if (preset.meta && !preset.meta.id) {
          preset.meta.id = item.id;
        }
        return item;
      });
  } catch {
    return [];
  }
}

export function getCustomRecipeById(
  id: string,
): CustomRecipeRecord | undefined {
  const lower = id.trim().toLowerCase();
  if (!lower) return undefined;
  return listCustomRecipes().find(
    (r) =>
      r.id.toLowerCase() === lower ||
      r.preset.meta?.id?.toLowerCase() === lower,
  );
}

/**
 * Saves a standardized `UnifiedPreset` into the unified local Recipes store.
 * Automatically generates a fresh `PRESET_CUSTOM_*` ID for remixes so built-in
 * or source presets are never overwritten.
 */
export function saveCustomRecipe(
  sourcePreset: UnifiedPreset,
  options?: SaveCustomRecipeOptions,
): SaveRecipeResult {
  const existing = listCustomRecipes();
  const nextPreset = clonePreset(sourcePreset);
  const today = new Date().toISOString().slice(0, 10);

  nextPreset.schema_version = nextPreset.schema_version || "1.0.0";
  nextPreset.process_version = nextPreset.process_version || "acr-2024";
  nextPreset.meta.created_at = nextPreset.meta.created_at || today;

  const cleanName =
    options?.name?.trim() || nextPreset.meta.name?.trim() || "Untitled Look";
  nextPreset.meta.name = cleanName;

  if (options?.seriesId !== undefined) {
    if (options.seriesId.trim()) {
      nextPreset.meta.series_id = options.seriesId.trim();
    } else {
      delete nextPreset.meta.series_id;
    }
  }
  if (options?.seriesName !== undefined) {
    if (options.seriesName.trim()) {
      nextPreset.meta.series_name = options.seriesName.trim();
    } else {
      delete nextPreset.meta.series_name;
    }
  }
  if (options?.tags !== undefined) {
    nextPreset.meta.tags = options.tags
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  if (options?.derivedFrom?.trim()) {
    nextPreset.meta.derived_from = options.derivedFrom.trim();
  }

  let targetId =
    options?.preserveId && nextPreset.meta.id?.trim()
      ? nextPreset.meta.id.trim()
      : generateCustomPresetId();

  // Avoid colliding with an existing local record unless preserveId explicitly updates it
  if (!options?.preserveId) {
    while (
      existing.some((r) => r.id.toLowerCase() === targetId.toLowerCase())
    ) {
      targetId = generateCustomPresetId();
    }
  }

  nextPreset.meta.id = targetId;

  const record: CustomRecipeRecord = {
    id: targetId,
    name: cleanName,
    savedAt: new Date().toISOString(),
    preset: nextPreset,
  };

  const deduped = existing.filter(
    (r) => r.id.toLowerCase() !== targetId.toLowerCase(),
  );
  const nextRecords = [record, ...deduped].slice(0, MAX_CUSTOM_RECIPES);

  if (!persistRecords(nextRecords)) {
    return { ok: false, error: "storage_unavailable" };
  }
  return { ok: true, record, records: nextRecords };
}

/**
 * Validates and imports an external JSON preset text into the unified local Recipes store.
 */
export function importCustomRecipeJson(
  rawText: string,
  fallbackName?: string,
): SaveRecipeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid JSON syntax",
    };
  }

  try {
    const normalized = normalizeJsonPreset(parsed, fallbackName);
    const hasExplicitId = Boolean(
      normalized.preset.meta.id && normalized.preset.meta.id !== "CUSTOM_LOOK",
    );
    return saveCustomRecipe(normalized.preset, {
      name: normalized.preset.meta.name,
      preserveId: hasExplicitId,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Schema normalization failed",
    };
  }
}

export function deleteCustomRecipe(id: string): {
  ok: boolean;
  records: CustomRecipeRecord[];
} {
  const existing = listCustomRecipes();
  const next = existing.filter((r) => r.id !== id);
  const ok = persistRecords(next);
  return { ok, records: ok ? next : existing };
}

export function subscribeCustomRecipes(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (e: StorageEvent) => {
    if (e.key === CUSTOM_RECIPES_STORAGE_KEY) listener();
  };
  window.addEventListener(CUSTOM_RECIPES_CHANGED_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CUSTOM_RECIPES_CHANGED_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}
