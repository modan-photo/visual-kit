/**
 * Built-in Curated Seed Series for Style / Filter Library
 *
 * Pure TypeScript, zero React dependencies.
 * Provides representative looks for Fujifilm Film Simulations, Sony Creative
 * Look, and Classic Cinema so users can step through series immediately.
 */

import { createNeutralPreset, type UnifiedPreset } from "@tools/shared/parsers";
import { derivePresetSwatches, type PresetLibraryEntry } from "./types";

function makeSeed(
  meta: {
    id: string;
    name: string;
    series_id: string;
    series_name: string;
    series_order: number;
    description: string;
    tags: string[];
  },
  configure: (p: UnifiedPreset) => void,
): PresetLibraryEntry {
  const preset = createNeutralPreset({
    id: meta.id,
    name: meta.name,
    description: meta.description,
  });
  preset.meta.series_id = meta.series_id;
  preset.meta.series_name = meta.series_name;
  preset.meta.series_order = meta.series_order;
  preset.meta.tags = meta.tags;
  preset.meta.category = meta.series_id;
  configure(preset);

  return {
    id: meta.id,
    name: meta.name,
    description: meta.description,
    tags: meta.tags,
    seriesId: meta.series_id,
    seriesName: meta.series_name,
    seriesOrder: meta.series_order,
    source: "seed",
    swatches: derivePresetSwatches(preset),
    preset,
  };
}

export const BUILTIN_SEED_ENTRIES: readonly PresetLibraryEntry[] = [
  /* ---- Fujifilm Film Simulations ---- */
  makeSeed(
    {
      id: "FUJI_CLASSIC_CHROME",
      name: "Classic Chrome",
      series_id: "fujifilm-sim",
      series_name: "Fujifilm Film Simulations",
      series_order: 1,
      description:
        "Documentary magazine tone with subdued reds, deep shadow contrast, and cool cyan skies.",
      tags: ["documentary", "street", "muted"],
    },
    (p) => {
      p.light.contrast = 16;
      p.light.highlights = -18;
      p.light.shadows = -12;
      p.light.blacks = -10;
      p.light.tone_curve.point_rgb = [
        [0, 6],
        [64, 54],
        [128, 126],
        [192, 198],
        [255, 248],
      ];
      p.color.white_balance.temperature = -4;
      p.color.vibrance = -10;
      p.color.saturation = -14;
      p.color.hsl.red = { hue: 4, saturation: -18, luminance: -4 };
      p.color.hsl.green = { hue: 10, saturation: -22, luminance: -6 };
      p.color.hsl.blue = { hue: -14, saturation: -10, luminance: -8 };
      p.color.color_grading.shadows = { hue: 205, saturation: 9, luminance: 0 };
      p.color.color_grading.highlights = {
        hue: 44,
        saturation: 5,
        luminance: 0,
      };
      p.effects.grain.amount = 14;
      p.effects.vignette.amount = -8;
    },
  ),
  makeSeed(
    {
      id: "FUJI_CLASSIC_NEG",
      name: "Classic Neg.",
      series_id: "fujifilm-sim",
      series_name: "Fujifilm Film Simulations",
      series_order: 2,
      description:
        "High-contrast negative film character with copper-amber highlights and cyan-green shadows.",
      tags: ["negative", "contrast", "nostalgic"],
    },
    (p) => {
      p.light.contrast = 26;
      p.light.highlights = -10;
      p.light.shadows = -16;
      p.light.whites = 8;
      p.light.blacks = -14;
      p.light.tone_curve.point_rgb = [
        [0, 10],
        [58, 46],
        [128, 130],
        [196, 206],
        [255, 249],
      ];
      p.color.white_balance.temperature = 6;
      p.color.white_balance.tint = 4;
      p.color.vibrance = -6;
      p.color.saturation = -8;
      p.color.hsl.red = { hue: 8, saturation: -8, luminance: -6 };
      p.color.hsl.orange = { hue: -5, saturation: 8, luminance: 4 };
      p.color.hsl.green = { hue: -16, saturation: -26, luminance: -10 };
      p.color.hsl.blue = { hue: -18, saturation: -14, luminance: -6 };
      p.color.color_grading.shadows = {
        hue: 178,
        saturation: 12,
        luminance: 0,
      };
      p.color.color_grading.highlights = {
        hue: 36,
        saturation: 10,
        luminance: 0,
      };
      p.effects.grain.amount = 18;
      p.effects.vignette.amount = -10;
    },
  ),
  makeSeed(
    {
      id: "FUJI_PROVIA",
      name: "PROVIA / Standard",
      series_id: "fujifilm-sim",
      series_name: "Fujifilm Film Simulations",
      series_order: 3,
      description:
        "Faithful daylight slide baseline with balanced skin tones and crisp micro-contrast.",
      tags: ["standard", "balanced", "slide"],
    },
    (p) => {
      p.light.contrast = 10;
      p.light.highlights = -6;
      p.light.shadows = 8;
      p.light.whites = 6;
      p.light.blacks = -4;
      p.color.vibrance = 8;
      p.color.saturation = 4;
      p.color.hsl.blue = { hue: -4, saturation: 6, luminance: -4 };
      p.effects.clarity = 6;
    },
  ),

  /* ---- Sony Creative Look ---- */
  makeSeed(
    {
      id: "SONY_FL",
      name: "FL · Film",
      series_id: "sony-creative-look",
      series_name: "Sony Creative Look",
      series_order: 1,
      description:
        "Calm, matte film look with lifted blacks, restrained greens, and clear azure skies.",
      tags: ["film", "matte", "editorial"],
    },
    (p) => {
      p.light.contrast = 14;
      p.light.highlights = -16;
      p.light.shadows = 12;
      p.light.blacks = 10;
      p.light.tone_curve.point_rgb = [
        [0, 14],
        [64, 62],
        [128, 128],
        [192, 198],
        [255, 246],
      ];
      p.color.white_balance.temperature = -5;
      p.color.vibrance = -4;
      p.color.saturation = -12;
      p.color.hsl.green = { hue: 14, saturation: -18, luminance: -4 };
      p.color.hsl.blue = { hue: -10, saturation: 8, luminance: -6 };
      p.color.color_grading.shadows = {
        hue: 218,
        saturation: 10,
        luminance: 0,
      };
      p.color.color_grading.highlights = {
        hue: 40,
        saturation: 6,
        luminance: 0,
      };
      p.effects.grain.amount = 10;
    },
  ),
  makeSeed(
    {
      id: "SONY_IN",
      name: "IN · Instant",
      series_id: "sony-creative-look",
      series_name: "Sony Creative Look",
      series_order: 2,
      description:
        "Soft matte instant-film mood with gentle contrast and faded nostalgic chroma.",
      tags: ["instant", "soft", "matte"],
    },
    (p) => {
      p.light.contrast = -14;
      p.light.highlights = -22;
      p.light.shadows = 24;
      p.light.blacks = 18;
      p.light.tone_curve.point_rgb = [
        [0, 22],
        [64, 72],
        [128, 130],
        [192, 188],
        [255, 240],
      ];
      p.color.white_balance.temperature = 8;
      p.color.vibrance = -12;
      p.color.saturation = -18;
      p.color.color_grading.shadows = {
        hue: 165,
        saturation: 10,
        luminance: 0,
      };
      p.color.color_grading.highlights = {
        hue: 48,
        saturation: 9,
        luminance: 0,
      };
      p.effects.grain.amount = 16;
    },
  ),
  makeSeed(
    {
      id: "SONY_VV",
      name: "VV · Vivid",
      series_id: "sony-creative-look",
      series_name: "Sony Creative Look",
      series_order: 3,
      description:
        "Crisp modern digital punch with clean highlights, rich skies, and lively saturation.",
      tags: ["vivid", "crisp", "travel"],
    },
    (p) => {
      p.light.contrast = 20;
      p.light.highlights = -6;
      p.light.shadows = 10;
      p.light.whites = 10;
      p.light.blacks = -8;
      p.color.vibrance = 18;
      p.color.saturation = 12;
      p.color.hsl.blue = { hue: -4, saturation: 12, luminance: -6 };
      p.color.hsl.green = { hue: 4, saturation: 10, luminance: 0 };
      p.effects.clarity = 12;
      p.effects.dehaze = 6;
    },
  ),

  /* ---- Cinema & Monochrome ---- */
  makeSeed(
    {
      id: "CINE_TEAL_AMBER",
      name: "Teal & Amber 2383",
      series_id: "cinema-look",
      series_name: "Cinema & Print",
      series_order: 1,
      description:
        "2383 theatrical print-curve separation with deep teal shadows and warm amber highlights.",
      tags: ["cinema", "2383", "split-tone"],
    },
    (p) => {
      p.light.contrast = 22;
      p.light.highlights = -18;
      p.light.shadows = 6;
      p.light.blacks = -12;
      p.light.tone_curve.point_rgb = [
        [0, 10],
        [56, 48],
        [128, 128],
        [200, 206],
        [255, 246],
      ];
      p.color.vibrance = 6;
      p.color.saturation = -8;
      p.color.hsl.orange = { hue: -4, saturation: 10, luminance: 4 };
      p.color.hsl.aqua = { hue: 8, saturation: 12, luminance: -4 };
      p.color.hsl.blue = { hue: -16, saturation: 6, luminance: -10 };
      p.color.color_grading.shadows = {
        hue: 196,
        saturation: 18,
        luminance: 0,
      };
      p.color.color_grading.highlights = {
        hue: 38,
        saturation: 16,
        luminance: 0,
      };
      p.effects.vignette.amount = -14;
      p.effects.grain.amount = 16;
    },
  ),
  makeSeed(
    {
      id: "MONO_TRI_X",
      name: "Tri-X 400 Mono",
      series_id: "cinema-look",
      series_name: "Cinema & Print",
      series_order: 2,
      description:
        "Gritty black-and-white reportage tonal curve with deep blacks and classic silver grain.",
      tags: ["monochrome", "bw", "grain"],
    },
    (p) => {
      p.light.contrast = 32;
      p.light.highlights = 10;
      p.light.shadows = -18;
      p.light.whites = 14;
      p.light.blacks = -22;
      p.light.tone_curve.point_rgb = [
        [0, 4],
        [60, 44],
        [128, 128],
        [196, 210],
        [255, 252],
      ];
      p.color.saturation = -100;
      p.effects.clarity = 18;
      p.effects.grain.amount = 28;
      p.effects.grain.size = 38;
      p.effects.vignette.amount = -16;
    },
  ),
];
