/**
 * Saved parameter variants for prompt-studio, persisted in localStorage and
 * grouped by prompt `id`. All storage access is defensive (private mode,
 * quota errors and sandboxed hosts must never break the workbench).
 */

import type { TemplateValues } from "@tools/shared/ai-compiler/template-engine";

export interface PromptVariant {
  id: string;
  name: string;
  values: TemplateValues;
  savedAt: string;
}

type VariantStore = Record<string, PromptVariant[]>;

export const VARIANT_STORAGE_KEY = "visual-kit:prompt-studio:variants";

function getStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isVariant(value: unknown): value is PromptVariant {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.values === "object" &&
    v.values !== null &&
    !Array.isArray(v.values)
  );
}

function readStore(): VariantStore {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const parsed: unknown = JSON.parse(
      storage.getItem(VARIANT_STORAGE_KEY) ?? "{}",
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
    const store: VariantStore = {};
    for (const [promptId, list] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (Array.isArray(list)) store[promptId] = list.filter(isVariant);
    }
    return store;
  } catch {
    return {};
  }
}

function writeStore(store: VariantStore): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(VARIANT_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function listVariants(promptId: string): PromptVariant[] {
  return readStore()[promptId] ?? [];
}

/** Returns a map of `promptId -> saved variant count` for catalog cards. */
export function countVariantsByPrompt(): Record<string, number> {
  const store = readStore();
  const counts: Record<string, number> = {};
  for (const [promptId, list] of Object.entries(store)) {
    if (list.length > 0) {
      counts[promptId] = list.length;
    }
  }
  return counts;
}

export interface VariantMutationResult {
  variants: PromptVariant[];
  persisted: boolean;
}

/** Saves (or overwrites a same-named) variant and returns the updated list + persistence status. */
export function saveVariant(
  promptId: string,
  name: string,
  values: TemplateValues,
): VariantMutationResult {
  const store = readStore();
  const list = store[promptId] ?? [];
  const trimmed = name.trim();
  const variant: PromptVariant = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    values: JSON.parse(JSON.stringify(values)) as TemplateValues,
    savedAt: new Date().toISOString(),
  };
  const existingIndex = list.findIndex((item) => item.name === trimmed);
  const next =
    existingIndex >= 0
      ? list.map((item, i) =>
          i === existingIndex ? { ...variant, id: item.id } : item,
        )
      : [...list, variant];
  store[promptId] = next;
  const persisted = writeStore(store);
  return { variants: persisted ? next : list, persisted };
}

export function deleteVariant(
  promptId: string,
  variantId: string,
): VariantMutationResult {
  const store = readStore();
  const prev = store[promptId] ?? [];
  const next = prev.filter((item) => item.id !== variantId);
  if (next.length) {
    store[promptId] = next;
  } else {
    delete store[promptId];
  }
  const persisted = writeStore(store);
  return { variants: persisted ? next : prev, persisted };
}
