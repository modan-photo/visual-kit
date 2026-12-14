/**
 * Modan Visual — Unified Preset Data Contract (`PRESET_001.json` aligned)
 *
 * Pure TypeScript, zero React dependencies.
 * Source of truth: `content/03-parameters-recipes/recipes/PRESET_001.json`
 * and `content/03-parameters-recipes/skills/image-style-grader/references/schema-guardrails.md`.
 */

export type CurvePoint = [number, number];

export type HslColorKey =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "aqua"
  | "blue"
  | "purple"
  | "magenta";

export const HSL_COLOR_KEYS: readonly HslColorKey[] = [
  "red",
  "orange",
  "yellow",
  "green",
  "aqua",
  "blue",
  "purple",
  "magenta",
] as const;

export interface HslChannel {
  /** -100 ~ +100 */
  hue: number;
  /** -100 ~ +100 */
  saturation: number;
  /** -100 ~ +100 */
  luminance: number;
}

export interface ColorGradingWheel {
  /** 0 ~ 360 degrees */
  hue: number;
  /** 0 ~ 100 */
  saturation: number;
  /** -100 ~ +100 */
  luminance: number;
}

export interface UnifiedPreset {
  schema_version: string;
  process_version: string;
  meta: {
    id: string;
    name: string;
    category: string;
    description: string;
    tags: string[];
    author: string;
    created_at: string;
    series_id?: string;
    series_name?: string;
    series_order?: number;
    derived_from?: string;
  };
  profile: {
    name: string;
    amount: number;
  };
  light: {
    /** -5.0 ~ +5.0 EV */
    exposure: number;
    /** -100 ~ +100 */
    contrast: number;
    /** -100 ~ +100 */
    highlights: number;
    /** -100 ~ +100 */
    shadows: number;
    /** -100 ~ +100 */
    whites: number;
    /** -100 ~ +100 */
    blacks: number;
    tone_curve: {
      parametric: {
        highlights: number;
        lights: number;
        darks: number;
        shadows: number;
      };
      point_rgb: CurvePoint[];
      point_red?: CurvePoint[];
      point_green?: CurvePoint[];
      point_blue?: CurvePoint[];
    };
  };
  color: {
    white_balance: {
      mode: "as_shot" | "custom" | "auto";
      /** -100 ~ +100 relative warm/cool shift */
      temperature: number;
      /** -100 ~ +100 relative green/magenta shift */
      tint: number;
    };
    /** -100 ~ +100 */
    vibrance: number;
    /** -100 ~ +100 */
    saturation: number;
    hsl: Record<HslColorKey, HslChannel>;
    color_grading: {
      shadows: ColorGradingWheel;
      midtones: ColorGradingWheel;
      highlights: ColorGradingWheel;
      /** 0 ~ 100 */
      blending: number;
      /** -100 ~ +100 */
      balance: number;
    };
    calibration: {
      shadows_tint: number;
      red_primary: { hue: number; saturation: number };
      green_primary: { hue: number; saturation: number };
      blue_primary: { hue: number; saturation: number };
    };
  };
  detail: {
    sharpening: {
      amount: number;
      radius: number;
      detail: number;
      masking: number;
    };
    noise_reduction: {
      luminance: number;
      color: number;
    };
  };
  effects: {
    texture: number;
    clarity: number;
    dehaze: number;
    vignette: {
      /** -100 ~ +100 */
      amount: number;
      /** 0 ~ 100 */
      midpoint: number;
      /** -100 ~ +100 */
      roundness: number;
      /** 0 ~ 100 */
      feather: number;
      /** 0 ~ 100 */
      highlights: number;
    };
    grain: {
      /** 0 ~ 100 */
      amount: number;
      /** 0 ~ 100 */
      size: number;
      /** 0 ~ 100 */
      roughness: number;
    };
  };
  optics_geometry: {
    remove_chromatic_aberration: boolean;
    enable_profile_corrections: boolean;
    distortion: number;
    upright: string;
  };
  local_masks: unknown[];
  export: {
    color_space: string;
    format: string;
    quality: number;
    bit_depth: number;
    resize: {
      enabled: boolean;
      long_edge_px: number;
    };
  };
}

export type PresetSourceFormat = "xmp" | "costyle" | "json";

export type PresetWarningCode =
  | "has_embedded_lut"
  | "has_local_masks"
  | "has_unmapped_fields"
  | "absolute_kelvin_converted"
  | "malformed_curve_clamped"
  | "partial_json_normalized";

export interface PresetParseResult {
  preset: UnifiedPreset;
  sourceFormat: PresetSourceFormat;
  warnings: PresetWarningCode[];
  unmappedFields: string[];
  mappedCount: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function createNeutralPreset(
  overrides?: Partial<
    Pick<UnifiedPreset["meta"], "id" | "name" | "description">
  >,
): UnifiedPreset {
  const today = new Date().toISOString().slice(0, 10);
  return {
    schema_version: "1.0.0",
    process_version: "acr-2024",
    meta: {
      id: overrides?.id ?? "CUSTOM_LOOK",
      name: overrides?.name ?? "Neutral Base",
      category: "custom",
      description: overrides?.description ?? "",
      tags: [],
      author: "Modan Visual",
      created_at: today,
    },
    profile: {
      name: "Adobe Color",
      amount: 100,
    },
    light: {
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
      tone_curve: {
        parametric: {
          highlights: 0,
          lights: 0,
          darks: 0,
          shadows: 0,
        },
        point_rgb: [
          [0, 0],
          [255, 255],
        ],
      },
    },
    color: {
      white_balance: {
        mode: "as_shot",
        temperature: 0,
        tint: 0,
      },
      vibrance: 0,
      saturation: 0,
      hsl: {
        red: { hue: 0, saturation: 0, luminance: 0 },
        orange: { hue: 0, saturation: 0, luminance: 0 },
        yellow: { hue: 0, saturation: 0, luminance: 0 },
        green: { hue: 0, saturation: 0, luminance: 0 },
        aqua: { hue: 0, saturation: 0, luminance: 0 },
        blue: { hue: 0, saturation: 0, luminance: 0 },
        purple: { hue: 0, saturation: 0, luminance: 0 },
        magenta: { hue: 0, saturation: 0, luminance: 0 },
      },
      color_grading: {
        shadows: { hue: 0, saturation: 0, luminance: 0 },
        midtones: { hue: 0, saturation: 0, luminance: 0 },
        highlights: { hue: 0, saturation: 0, luminance: 0 },
        blending: 50,
        balance: 0,
      },
      calibration: {
        shadows_tint: 0,
        red_primary: { hue: 0, saturation: 0 },
        green_primary: { hue: 0, saturation: 0 },
        blue_primary: { hue: 0, saturation: 0 },
      },
    },
    detail: {
      sharpening: {
        amount: 0,
        radius: 1.0,
        detail: 25,
        masking: 0,
      },
      noise_reduction: {
        luminance: 0,
        color: 0,
      },
    },
    effects: {
      texture: 0,
      clarity: 0,
      dehaze: 0,
      vignette: {
        amount: 0,
        midpoint: 50,
        roundness: 0,
        feather: 50,
        highlights: 0,
      },
      grain: {
        amount: 0,
        size: 25,
        roughness: 50,
      },
    },
    optics_geometry: {
      remove_chromatic_aberration: false,
      enable_profile_corrections: false,
      distortion: 0,
      upright: "off",
    },
    local_masks: [],
    export: {
      color_space: "sRGB",
      format: "jpeg",
      quality: 90,
      bit_depth: 8,
      resize: {
        enabled: false,
        long_edge_px: 2048,
      },
    },
  };
}

export function clonePreset(preset: UnifiedPreset): UnifiedPreset {
  return JSON.parse(JSON.stringify(preset)) as UnifiedPreset;
}

/**
 * Sanitizes a 0..255 point curve so X is monotonically non-decreasing,
 * values stay in [0, 255], and at least 2 points exist.
 */
export function sanitizeCurvePoints(
  rawPoints: readonly CurvePoint[] | undefined,
): { points: CurvePoint[]; clamped: boolean } {
  if (!Array.isArray(rawPoints) || rawPoints.length < 2) {
    return {
      points: [
        [0, 0],
        [255, 255],
      ],
      clamped: false,
    };
  }

  let clamped = false;
  const cleaned: CurvePoint[] = [];
  for (const pt of rawPoints) {
    if (!Array.isArray(pt) || pt.length < 2) {
      clamped = true;
      continue;
    }
    const rx = Number(pt[0]);
    const ry = Number(pt[1]);
    if (!Number.isFinite(rx) || !Number.isFinite(ry)) {
      clamped = true;
      continue;
    }
    const cx = Math.round(clamp(rx, 0, 255));
    const cy = Math.round(clamp(ry, 0, 255));
    if (cx !== rx || cy !== ry) clamped = true;
    cleaned.push([cx, cy]);
  }

  if (cleaned.length < 2) {
    return {
      points: [
        [0, 0],
        [255, 255],
      ],
      clamped: true,
    };
  }

  cleaned.sort((a, b) => a[0] - b[0]);

  // Deduplicate identical X by keeping the latest Y
  const deduped: CurvePoint[] = [];
  for (const pt of cleaned) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev[0] === pt[0]) {
      prev[1] = pt[1];
      clamped = true;
    } else {
      deduped.push(pt);
    }
  }

  if (deduped.length < 2) {
    return {
      points: [
        [0, 0],
        [255, 255],
      ],
      clamped: true,
    };
  }

  return { points: deduped, clamped };
}

export function isLinearCurve(
  points: readonly CurvePoint[] | undefined,
): boolean {
  if (!points || points.length === 0) return true;
  if (points.length === 2) {
    return (
      points[0][0] === 0 &&
      points[0][1] === 0 &&
      points[1][0] === 255 &&
      points[1][1] === 255
    );
  }
  return points.every(([x, y]) => Math.abs(x - y) < 1);
}
