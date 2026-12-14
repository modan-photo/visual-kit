/**
 * LocalStorage persistence for Style Designer user drafts.
 */

import type { UnifiedPreset } from "@tools/shared/parsers";

const DRAFTS_STORAGE_KEY = "visual-kit:style-designer:drafts";
const MAX_DRAFTS = 16;

export interface StyleDraft {
  id: string;
  name: string;
  savedAt: string;
  preset: UnifiedPreset;
}

export function listStyleDrafts(): StyleDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StyleDraft =>
        item !== null &&
        typeof item === "object" &&
        typeof (item as StyleDraft).id === "string" &&
        typeof (item as StyleDraft).name === "string" &&
        typeof (item as StyleDraft).preset === "object",
    );
  } catch {
    return [];
  }
}

export function saveStyleDraft(
  name: string,
  preset: UnifiedPreset,
): StyleDraft[] | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = listStyleDrafts();
    const draft: StyleDraft = {
      id: `draft_${Date.now().toString(36)}`,
      name: name.trim() || preset.meta.name || "Untitled Look",
      savedAt: new Date().toISOString(),
      preset: JSON.parse(JSON.stringify(preset)) as UnifiedPreset,
    };
    const next = [draft, ...existing].slice(0, MAX_DRAFTS);
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export function deleteStyleDraft(id: string): StyleDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const next = listStyleDrafts().filter((d) => d.id !== id);
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
