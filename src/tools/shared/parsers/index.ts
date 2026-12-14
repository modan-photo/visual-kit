/**
 * Unified Preset Parser & Exporter Entrypoint
 * Supports Lightroom (.xmp), Capture One (.costyle / .copreset), and Modan Visual (.json).
 */

import { parseCostyle, serializeCostyle } from "./costyle-codec";
import {
  clamp,
  createNeutralPreset,
  HSL_COLOR_KEYS,
  roundTo,
  sanitizeCurvePoints,
  type CurvePoint,
  type PresetParseResult,
  type PresetSourceFormat,
  type PresetWarningCode,
  type UnifiedPreset,
} from "./types";
import { parseXmp, serializeXmp } from "./xmp-codec";

export * from "./types";
export { parseXmp, serializeXmp } from "./xmp-codec";
export { parseCostyle, serializeCostyle } from "./costyle-codec";

type UnknownRecord = Record<string, unknown>;

function asRecord(val: unknown): UnknownRecord | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as UnknownRecord)
    : null;
}

function asNum(
  val: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return clamp(n, min, max);
}

function asStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}

/**
 * Normalizes any partial or complete JSON object into a valid `UnifiedPreset`.
 */
export function normalizeJsonPreset(
  raw: unknown,
  fallbackName?: string,
): PresetParseResult {
  const obj = asRecord(raw);
  if (!obj) {
    throw new Error("Preset JSON must be an object.");
  }

  const base = createNeutralPreset({
    name: fallbackName?.replace(/\.[^.]+$/, "") || "Imported Recipe",
  });
  const warnings: PresetWarningCode[] = [];
  let mappedCount = 0;

  if (typeof obj.schema_version === "string") {
    base.schema_version = obj.schema_version;
  }
  if (typeof obj.process_version === "string") {
    base.process_version = obj.process_version;
  }

  const meta = asRecord(obj.meta);
  if (meta) {
    base.meta.id = asStr(meta.id, base.meta.id);
    base.meta.name = asStr(meta.name, base.meta.name);
    base.meta.category = asStr(meta.category, base.meta.category);
    base.meta.description = asStr(meta.description, base.meta.description);
    base.meta.author = asStr(meta.author, base.meta.author);
    base.meta.created_at = asStr(meta.created_at, base.meta.created_at);
    if (typeof meta.series_id === "string" && meta.series_id.trim()) {
      base.meta.series_id = meta.series_id.trim();
    }
    if (typeof meta.series_name === "string" && meta.series_name.trim()) {
      base.meta.series_name = meta.series_name.trim();
    }
    if (typeof meta.series_order === "number" && Number.isFinite(meta.series_order)) {
      base.meta.series_order = meta.series_order;
    }
    if (typeof meta.derived_from === "string" && meta.derived_from.trim()) {
      base.meta.derived_from = meta.derived_from.trim();
    }
    if (Array.isArray(meta.tags)) {
      base.meta.tags = meta.tags
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim())
        .filter(Boolean);
    }
    mappedCount += 1;
  } else {
    warnings.push("partial_json_normalized");
  }

  const profile = asRecord(obj.profile);
  if (profile) {
    base.profile.name = asStr(profile.name, base.profile.name);
    base.profile.amount = Math.round(asNum(profile.amount, 100, 0, 200));
  }

  const light = asRecord(obj.light);
  if (light) {
    base.light.exposure = roundTo(asNum(light.exposure, 0, -5, 5), 2);
    base.light.contrast = Math.round(asNum(light.contrast, 0, -100, 100));
    base.light.highlights = Math.round(asNum(light.highlights, 0, -100, 100));
    base.light.shadows = Math.round(asNum(light.shadows, 0, -100, 100));
    base.light.whites = Math.round(asNum(light.whites, 0, -100, 100));
    base.light.blacks = Math.round(asNum(light.blacks, 0, -100, 100));
    mappedCount += 6;

    const tc = asRecord(light.tone_curve);
    if (tc) {
      const para = asRecord(tc.parametric);
      if (para) {
        base.light.tone_curve.parametric.highlights = Math.round(
          asNum(para.highlights, 0, -100, 100),
        );
        base.light.tone_curve.parametric.lights = Math.round(
          asNum(para.lights, 0, -100, 100),
        );
        base.light.tone_curve.parametric.darks = Math.round(
          asNum(para.darks, 0, -100, 100),
        );
        base.light.tone_curve.parametric.shadows = Math.round(
          asNum(para.shadows, 0, -100, 100),
        );
      }
      if (Array.isArray(tc.point_rgb)) {
        const clean = sanitizeCurvePoints(tc.point_rgb as CurvePoint[]);
        base.light.tone_curve.point_rgb = clean.points;
        if (clean.clamped) warnings.push("malformed_curve_clamped");
        mappedCount += 1;
      }
      if (Array.isArray(tc.point_red)) {
        base.light.tone_curve.point_red = sanitizeCurvePoints(
          tc.point_red as CurvePoint[],
        ).points;
      }
      if (Array.isArray(tc.point_green)) {
        base.light.tone_curve.point_green = sanitizeCurvePoints(
          tc.point_green as CurvePoint[],
        ).points;
      }
      if (Array.isArray(tc.point_blue)) {
        base.light.tone_curve.point_blue = sanitizeCurvePoints(
          tc.point_blue as CurvePoint[],
        ).points;
      }
    }
  }

  const color = asRecord(obj.color);
  if (color) {
    const wb = asRecord(color.white_balance);
    if (wb) {
      const mode = wb.mode;
      if (mode === "as_shot" || mode === "custom" || mode === "auto") {
        base.color.white_balance.mode = mode;
      }
      base.color.white_balance.temperature = Math.round(
        asNum(wb.temperature, 0, -100, 100),
      );
      base.color.white_balance.tint = Math.round(asNum(wb.tint, 0, -100, 100));
      mappedCount += 2;
    }

    base.color.vibrance = Math.round(asNum(color.vibrance, 0, -100, 100));
    base.color.saturation = Math.round(asNum(color.saturation, 0, -100, 100));
    mappedCount += 2;

    const hsl = asRecord(color.hsl);
    if (hsl) {
      for (const key of HSL_COLOR_KEYS) {
        const ch = asRecord(hsl[key]);
        if (ch) {
          base.color.hsl[key] = {
            hue: Math.round(asNum(ch.hue, 0, -100, 100)),
            saturation: Math.round(asNum(ch.saturation, 0, -100, 100)),
            luminance: Math.round(asNum(ch.luminance, 0, -100, 100)),
          };
          mappedCount += 1;
        }
      }
    }

    const cg = asRecord(color.color_grading);
    if (cg) {
      for (const zone of ["shadows", "midtones", "highlights"] as const) {
        const z = asRecord(cg[zone]);
        if (z) {
          base.color.color_grading[zone] = {
            hue: Math.round(asNum(z.hue, 0, 0, 360)),
            saturation: Math.round(asNum(z.saturation, 0, 0, 100)),
            luminance: Math.round(asNum(z.luminance, 0, -100, 100)),
          };
          mappedCount += 1;
        }
      }
      base.color.color_grading.blending = Math.round(
        asNum(cg.blending, 50, 0, 100),
      );
      base.color.color_grading.balance = Math.round(
        asNum(cg.balance, 0, -100, 100),
      );
    }

    const cal = asRecord(color.calibration);
    if (cal) {
      base.color.calibration.shadows_tint = Math.round(
        asNum(cal.shadows_tint, 0, -100, 100),
      );
      for (const prim of [
        "red_primary",
        "green_primary",
        "blue_primary",
      ] as const) {
        const p = asRecord(cal[prim]);
        if (p) {
          base.color.calibration[prim] = {
            hue: Math.round(asNum(p.hue, 0, -100, 100)),
            saturation: Math.round(asNum(p.saturation, 0, -100, 100)),
          };
        }
      }
    }
  }

  const detail = asRecord(obj.detail);
  if (detail) {
    const sh = asRecord(detail.sharpening);
    if (sh) {
      base.detail.sharpening = {
        amount: Math.round(asNum(sh.amount, 0, 0, 150)),
        radius: roundTo(asNum(sh.radius, 1.0, 0.5, 3.0), 2),
        detail: Math.round(asNum(sh.detail, 25, 0, 100)),
        masking: Math.round(asNum(sh.masking, 0, 0, 100)),
      };
    }
    const nr = asRecord(detail.noise_reduction);
    if (nr) {
      base.detail.noise_reduction = {
        luminance: Math.round(asNum(nr.luminance, 0, 0, 100)),
        color: Math.round(asNum(nr.color, 0, 0, 100)),
      };
    }
  }

  const effects = asRecord(obj.effects);
  if (effects) {
    base.effects.texture = Math.round(asNum(effects.texture, 0, -100, 100));
    base.effects.clarity = Math.round(asNum(effects.clarity, 0, -100, 100));
    base.effects.dehaze = Math.round(asNum(effects.dehaze, 0, -100, 100));
    const vig = asRecord(effects.vignette);
    if (vig) {
      base.effects.vignette = {
        amount: Math.round(asNum(vig.amount, 0, -100, 100)),
        midpoint: Math.round(asNum(vig.midpoint, 50, 0, 100)),
        roundness: Math.round(asNum(vig.roundness, 0, -100, 100)),
        feather: Math.round(asNum(vig.feather, 50, 0, 100)),
        highlights: Math.round(asNum(vig.highlights, 0, 0, 100)),
      };
      mappedCount += 1;
    }
    const grain = asRecord(effects.grain);
    if (grain) {
      base.effects.grain = {
        amount: Math.round(asNum(grain.amount, 0, 0, 100)),
        size: Math.round(asNum(grain.size, 25, 0, 100)),
        roughness: Math.round(asNum(grain.roughness, 50, 0, 100)),
      };
      mappedCount += 1;
    }
  }

  const optics = asRecord(obj.optics_geometry);
  if (optics) {
    base.optics_geometry = {
      remove_chromatic_aberration: Boolean(optics.remove_chromatic_aberration),
      enable_profile_corrections: Boolean(optics.enable_profile_corrections),
      distortion: Math.round(asNum(optics.distortion, 0, -100, 100)),
      upright: asStr(optics.upright, "off"),
    };
  }

  if (Array.isArray(obj.local_masks)) {
    base.local_masks = obj.local_masks;
    if (obj.local_masks.length > 0) warnings.push("has_local_masks");
  }

  const exp = asRecord(obj.export);
  if (exp) {
    const resize = asRecord(exp.resize);
    base.export = {
      color_space: asStr(exp.color_space, "sRGB"),
      format: asStr(exp.format, "jpeg"),
      quality: Math.round(asNum(exp.quality, 90, 1, 100)),
      bit_depth: Math.round(asNum(exp.bit_depth, 8, 8, 16)),
      resize: {
        enabled: Boolean(resize?.enabled),
        long_edge_px: Math.round(asNum(resize?.long_edge_px, 2048, 256, 16384)),
      },
    };
  }

  return {
    preset: base,
    sourceFormat: "json",
    warnings: Array.from(new Set(warnings)),
    unmappedFields: [],
    mappedCount,
  };
}

function detectFormat(filename: string, content: string): PresetSourceFormat {
  const lowerName = filename.trim().toLowerCase();
  if (lowerName.endsWith(".xmp")) return "xmp";
  if (lowerName.endsWith(".costyle") || lowerName.endsWith(".copreset")) {
    return "costyle";
  }
  if (lowerName.endsWith(".json")) return "json";

  const trimmed = content.trim();
  if (trimmed.startsWith("{")) return "json";
  if (trimmed.includes("<SL") || trimmed.includes("<E K=")) return "costyle";
  if (
    trimmed.includes("x:xmpmeta") ||
    trimmed.includes("rdf:Description") ||
    trimmed.includes("crs:")
  ) {
    return "xmp";
  }

  throw new Error(
    `Unsupported preset file format (${filename || "unknown"}). Expected .xmp, .costyle, .copreset, or .json.`,
  );
}

/**
 * Unified import entrypoint: auto-detects `.xmp`, `.costyle`/`.copreset`, or `.json`.
 */
export function importPresetFile(
  filename: string,
  content: string,
): PresetParseResult {
  const format = detectFormat(filename, content);
  if (format === "xmp") {
    return parseXmp(content, filename);
  }
  if (format === "costyle") {
    return parseCostyle(content, filename);
  }
  const parsed: unknown = JSON.parse(content);
  return normalizeJsonPreset(parsed, filename);
}

/**
 * Unified export entrypoint: serializes `UnifiedPreset` to `.json`, `.xmp`, or `.costyle`.
 */
export function exportPreset(
  preset: UnifiedPreset,
  format: PresetSourceFormat,
): { content: string; mimeType: string; extension: string } {
  if (format === "xmp") {
    return {
      content: serializeXmp(preset),
      mimeType: "application/rdf+xml;charset=utf-8",
      extension: "xmp",
    };
  }
  if (format === "costyle") {
    return {
      content: serializeCostyle(preset),
      mimeType: "application/xml;charset=utf-8",
      extension: "costyle",
    };
  }
  return {
    content: `${JSON.stringify(preset, null, 2)}\n`,
    mimeType: "application/json;charset=utf-8",
    extension: "json",
  };
}
