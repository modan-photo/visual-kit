/**
 * Shared Style / Filter Library Data Model & Grouping Utilities
 * Pure TypeScript, zero React dependencies.
 */

import type { ContentRecipeItem } from "@/types/content";
import type { UnifiedPreset } from "@tools/shared/parsers";

export type PresetEntrySource = "seed" | "archive" | "draft";

export interface LocalDraftInput {
  id: string;
  name: string;
  savedAt: string;
  preset: UnifiedPreset;
}

export interface PresetLibraryEntry {
  /** Unique entry ID across archive, seed, and local drafts */
  id: string;
  name: string;
  description: string;
  tags: string[];
  seriesId: string;
  seriesName?: string;
  seriesOrder: number;
  source: PresetEntrySource;
  /** 4-patch visual tonal/color summary strip (no extra WebGL contexts needed) */
  swatches: [string, string, string, string];
  /** Present for seed & draft entries; archive recipes are fetched on demand */
  preset?: UnifiedPreset;
  /** Relative path for archive recipes in `content-index.json` */
  recipePath?: string;
}

export interface PresetSeriesGroup {
  seriesId: string;
  seriesName?: string;
  entries: PresetLibraryEntry[];
}

export const KNOWN_SERIES_ORDER: readonly string[] = [
  "fujifilm-sim",
  "sony-creative-look",
  "cinema-look",
  "classic-film",
  "uncategorized",
  "local-drafts",
] as const;

function hslToHex(hDeg: number, sPct: number, lPct: number): string {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(100, sPct)) / 100;
  const l = Math.max(0, Math.min(100, lPct)) / 100;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const toChan = (tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    let v = p;
    if (t < 1 / 6) v = p + (q - p) * 6 * t;
    else if (t < 0.5) v = q;
    else if (t < 2 / 3) v = p + (q - p) * (2 / 3 - t) * 6;
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${toChan(h + 1 / 3)}${toChan(h)}${toChan(h - 1 / 3)}`;
}

/**
 * Derives a compact 4-swatch tonal/chromatic signature directly from a
 * `UnifiedPreset` without allocating any WebGL context.
 */
export function derivePresetSwatches(
  preset: UnifiedPreset,
): [string, string, string, string] {
  const cg = preset.color.color_grading;
  const satScale = Math.max(0, 1 + preset.color.saturation / 100);
  const temp = preset.color.white_balance.temperature;

  // 1. Shadow tone swatch
  const shL = Math.max(10, Math.min(34, 18 + (preset.light.blacks / 100) * 10));
  const shS = Math.min(55, cg.shadows.saturation * 1.4 * satScale);
  const shHex = hslToHex(cg.shadows.hue || 215, shS, shL);

  // 2. Midtone / WB swatch
  const midHue =
    cg.midtones.saturation > 2 ? cg.midtones.hue : temp >= 0 ? 34 : 210;
  const midS =
    cg.midtones.saturation > 2
      ? Math.min(48, cg.midtones.saturation * 1.3 * satScale)
      : Math.min(36, Math.abs(temp) * 0.9 * satScale);
  const midHex = hslToHex(midHue, midS, 46);

  // 3. Signature chromatic accent (most shifted HSL or warm accent)
  const accentSat = Math.min(62, Math.max(8, 38 * satScale));
  const accentHue =
    Math.abs(preset.color.hsl.orange.hue) > 4
      ? 28 + preset.color.hsl.orange.hue * 0.4
      : Math.abs(preset.color.hsl.blue.hue) > 4
        ? 215 + preset.color.hsl.blue.hue * 0.5
        : cg.highlights.saturation > 2
          ? cg.highlights.hue
          : 38;
  const accentHex = hslToHex(accentHue, accentSat, 58);

  // 4. Highlight tone swatch
  const hiL = Math.max(
    70,
    Math.min(92, 84 + (preset.light.highlights / 100) * 8),
  );
  const hiS = Math.min(42, cg.highlights.saturation * 1.2 * satScale);
  const hiHex = hslToHex(cg.highlights.hue || 42, hiS, hiL);

  return [shHex, midHex, accentHex, hiHex];
}

export function buildPresetLibraryEntries(
  seedEntries: readonly PresetLibraryEntry[],
  archiveRecipes: readonly ContentRecipeItem[],
  drafts: readonly LocalDraftInput[],
): PresetLibraryEntry[] {
  const result: PresetLibraryEntry[] = [...seedEntries];
  const seenIds = new Set(seedEntries.map((e) => e.id.toLowerCase()));

  archiveRecipes.forEach((recipe, idx) => {
    const key = recipe.preset_id.toLowerCase();
    if (seenIds.has(key)) return;
    seenIds.add(key);
    result.push({
      id: recipe.preset_id,
      name: recipe.name,
      description: recipe.description,
      tags: recipe.tags,
      seriesId: recipe.series_id?.trim() || "uncategorized",
      seriesName: recipe.series_name?.trim() || undefined,
      seriesOrder: recipe.series_order ?? idx + 1,
      source: "archive",
      swatches: ["#262a30", "#6e6d6a", "#a39887", "#dfd9ce"],
      recipePath: recipe.path,
    });
  });

  drafts.forEach((draft, idx) => {
    result.push({
      id: draft.id,
      name: draft.name,
      description: draft.preset.meta.description || "",
      tags: draft.preset.meta.tags ?? [],
      seriesId: "local-drafts",
      seriesOrder: idx + 1,
      source: "draft",
      swatches: derivePresetSwatches(draft.preset),
      preset: draft.preset,
    });
  });

  return result;
}

export function groupLibraryBySeries(
  entries: readonly PresetLibraryEntry[],
): PresetSeriesGroup[] {
  const map = new Map<string, PresetSeriesGroup>();

  for (const entry of entries) {
    const existing = map.get(entry.seriesId);
    if (existing) {
      existing.entries.push(entry);
      if (!existing.seriesName && entry.seriesName) {
        existing.seriesName = entry.seriesName;
      }
    } else {
      map.set(entry.seriesId, {
        seriesId: entry.seriesId,
        seriesName: entry.seriesName,
        entries: [entry],
      });
    }
  }

  const groups = Array.from(map.values());
  for (const group of groups) {
    group.entries.sort(
      (a, b) => a.seriesOrder - b.seriesOrder || a.name.localeCompare(b.name),
    );
  }

  groups.sort((a, b) => {
    const ia = KNOWN_SERIES_ORDER.indexOf(a.seriesId);
    const ib = KNOWN_SERIES_ORDER.indexOf(b.seriesId);
    const wa = ia === -1 ? 99 : ia;
    const wb = ib === -1 ? 99 : ib;
    if (wa !== wb) return wa - wb;
    return a.seriesId.localeCompare(b.seriesId);
  });

  return groups;
}
