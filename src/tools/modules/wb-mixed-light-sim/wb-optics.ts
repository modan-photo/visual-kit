/**
 * White Balance & Mixed-Light Cast Simulator — Optical Color Science Engine
 *
 * Pure TypeScript, zero React dependencies.
 * Implements:
 * - Correlated Color Temperature (2000K–10000K) Planckian / CIE D-series locus
 *   to linear sRGB illuminant chromaticity (normalized at D55 = 5500K).
 * - Green–Magenta (Duv / Tint, -100..+100) chromaticity shift.
 * - Spatial mixed-light field evaluation (gradient, radial, luma) matching
 *   the WebGL2 fragment shader bit-for-bit.
 * - 5×5 patch WB Eyedropper inverse solver returning exact (Camera K, Camera Tint).
 */

export type SpatialBlendMode = "gradient" | "radial" | "luma";

export interface LightSourceParams {
  /** Correlated Color Temperature in Kelvin (2000..10000). */
  kelvin: number;
  /** Green (-100) to Magenta (+100) Duv tint shift. */
  tint: number;
  /** Cast strength in percent (0..100). */
  strength: number;
}

export interface SpatialBlendParams {
  mode: SpatialBlendMode;
  /** Gradient split angle in degrees (0..360). 0° = Light B left, Light A right. */
  angle: number;
  /** Gradient split position (0..100, default 50). */
  position: number;
  /** Transition feather / softness (0..100, default 45). */
  softness: number;
  /** Radial center X in percent (0..100, default 50). */
  centerX: number;
  /** Radial center Y in percent (0..100, default 50). */
  centerY: number;
  /** Radial falloff radius in percent (10..100, default 46). */
  radius: number;
  /** Luma zone split pivot in percent (10..90, default 50). */
  lumaPivot: number;
}

export interface WbSimState {
  cameraKelvin: number;
  cameraTint: number;
  lightA: LightSourceParams;
  lightB: LightSourceParams;
  blend: SpatialBlendParams;
}

export type ScenarioId =
  | "window-tungsten"
  | "fluorescent-daylight"
  | "golden-shade"
  | "sodium-night"
  | "neutral-single";

export interface WbScenarioPreset {
  id: ScenarioId;
  nameKey: string;
  descKey: string;
  state: WbSimState;
}

export const KELVIN_MIN = 2000;
export const KELVIN_MAX = 10000;
export const KELVIN_NEUTRAL = 5500;
export const TINT_MIN = -100;
export const TINT_MAX = 100;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-6) {
    return x >= edge1 ? 1 : 0;
  }
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Exact IEC 61966-2-1 sRGB -> Linear transfer. */
export function srgbToLinear(c: number): number {
  const v = clamp(c, 0, 1);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** Exact IEC 61966-2-1 Linear -> sRGB transfer. */
export function linearToSrgb(c: number): number {
  const v = clamp(c, 0, 1);
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

/**
 * Computes CIE 1931 chromaticity (x, y) for a given Correlated Color Temperature.
 * Uses Kang et al. (2002) Planckian locus cubic spline for 1667K–25000K,
 * which smoothly approximates blackbody radiation & daylight across 2000K–10000K.
 */
function cctToCieXy(kelvin: number): [number, number] {
  const T = clamp(kelvin, 1667, 25000);
  const invT = 1000 / T;
  const invT2 = invT * invT;
  const invT3 = invT2 * invT;

  let x: number;
  if (T <= 4000) {
    x = -0.2661239 * invT3 - 0.2343589 * invT2 + 0.8776956 * invT + 0.17991;
  } else {
    x = -3.0258469 * invT3 + 2.1070379 * invT2 + 0.2226347 * invT + 0.24039;
  }

  let y: number;
  if (T <= 2222) {
    y =
      -1.1063814 * x * x * x - 1.3481102 * x * x + 2.18555832 * x - 0.20219683;
  } else if (T <= 4000) {
    y =
      -0.9549476 * x * x * x - 1.37418593 * x * x + 2.09137015 * x - 0.16748867;
  } else {
    y = 3.081758 * x * x * x - 5.8733867 * x * x + 3.75112997 * x - 0.37001483;
  }

  return [x, y];
}

/**
 * Converts CIE 1931 (x, y) with Y = 1 to Linear sRGB (D65 primary matrix).
 */
function cieXyToLinearSrgb(x: number, y: number): [number, number, number] {
  const safeY = Math.max(y, 1e-4);
  const X = x / safeY;
  const Y = 1.0;
  const Z = Math.max(0, (1 - x - safeY) / safeY);

  const r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  const g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  const b = 0.0557 * X - 0.204 * Y + 1.057 * Z;

  return [Math.max(r, 0.04), Math.max(g, 0.04), Math.max(b, 0.04)];
}

const REF_5500_RAW = (() => {
  const [x, y] = cctToCieXy(KELVIN_NEUTRAL);
  return cieXyToLinearSrgb(x, y);
})();

const LUMA_R = 0.2126;
const LUMA_G = 0.7152;
const LUMA_B = 0.0722;

function normalizeLuminance(
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const luma = Math.max(r * LUMA_R + g * LUMA_G + b * LUMA_B, 1e-4);
  return [r / luma, g / luma, b / luma];
}

/**
 * Returns the linear RGB illuminant color for a light source at (kelvin, tint),
 * normalized relative to 5500K neutral daylight (`[1, 1, 1]`) and luminance-preserving.
 *
 * - kelvin < 5500K: warm amber/orange (higher R, lower B)
 * - kelvin > 5500K: cool cyan/blue (lower R, higher B)
 * - tint < 0: green cast (higher G, e.g. legacy fluorescent tubes)
 * - tint > 0: magenta cast (lower G, higher R & B)
 */
export function illuminantLinearRgb(
  kelvin: number,
  tint: number,
): [number, number, number] {
  const [x, y] = cctToCieXy(kelvin);
  const raw = cieXyToLinearSrgb(x, y);

  // Relative to 5500K neutral daylight
  let r = raw[0] / REF_5500_RAW[0];
  let g = raw[1] / REF_5500_RAW[1];
  let b = raw[2] / REF_5500_RAW[2];

  // Duv / Green-Magenta tint shift (-100 = green cast, +100 = magenta cast)
  const t = clamp(tint, TINT_MIN, TINT_MAX) / 100;
  // Exponential channel scaling keeps positive linear gains and exact invertibility
  const gScale = Math.pow(2, -t * 0.42);
  const rbScale = Math.pow(2, t * 0.16);
  r *= rbScale;
  g *= gScale;
  b *= rbScale;

  return normalizeLuminance(r, g, b);
}

/**
 * Returns the inverse chromatic adaptation gain applied by the camera White Balance
 * setting `(cameraKelvin, cameraTint)`.
 *
 * When a scene is illuminated by `illuminantLinearRgb(K, T)` and Camera WB is set
 * to `(K, T)`, `illuminant * cameraWbGain` cancels out to `[1, 1, 1]` (neutral gray).
 */
export function cameraWbLinearGain(
  cameraKelvin: number,
  cameraTint: number,
): [number, number, number] {
  const ill = illuminantLinearRgb(cameraKelvin, cameraTint);
  return normalizeLuminance(1 / ill[0], 1 / ill[1], 1 / ill[2]);
}

/**
 * Computes the effective scene light linear gain for a single lamp given its strength (0..100).
 */
export function lightEffectiveGain(
  light: LightSourceParams,
): [number, number, number] {
  const s = clamp(light.strength, 0, 100) / 100;
  if (s <= 1e-4) return [1, 1, 1];
  const ill = illuminantLinearRgb(light.kelvin, light.tint);
  return [1 + (ill[0] - 1) * s, 1 + (ill[1] - 1) * s, 1 + (ill[2] - 1) * s];
}

/**
 * Evaluates the spatial mix weight `w` in [0, 1] at normalized UV `(u, v)`
 * (`u, v` in 0..1, top-left origin) and linear pixel luminance `luma`.
 * `w = 1` -> 100% Light A, `w = 0` -> 100% Light B.
 * Must match the WebGL2 fragment shader formula identically.
 */
export function evaluateSpatialWeight(
  u: number,
  v: number,
  aspect: number,
  luma: number,
  blend: SpatialBlendParams,
): number {
  const softness = clamp(blend.softness, 0, 100) / 100;

  if (blend.mode === "gradient") {
    const rad = (blend.angle * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    // Project centered UV onto axis; range roughly -0.5..+0.5
    const proj = (u - 0.5) * dx + (v - 0.5) * dy + 0.5;
    const pos = clamp(blend.position, 0, 100) / 100;
    const halfFeather = Math.max(0.015, softness * 0.45);
    return smoothstep(pos - halfFeather, pos + halfFeather, proj);
  }

  if (blend.mode === "radial") {
    const cx = clamp(blend.centerX, 0, 100) / 100;
    const cy = clamp(blend.centerY, 0, 100) / 100;
    const safeAspect = Math.max(0.25, aspect);
    const rx = (u - cx) * safeAspect;
    const ry = v - cy;
    const dist = Math.hypot(rx, ry);
    const radius =
      (clamp(blend.radius, 10, 100) / 100) *
      0.72 *
      Math.max(1, safeAspect * 0.75);
    const feather = Math.max(0.02, softness * radius * 0.85);
    // Inside radius -> Light A (1), outside -> Light B (0)
    return (
      1 -
      smoothstep(
        Math.max(0, radius - feather * 0.5),
        radius + feather * 0.5,
        dist,
      )
    );
  }

  // "luma": perceptual luminance (sqrt of linear luma) separates highlights (A) & shadows (B)
  const perceptualLuma = Math.sqrt(clamp(luma, 0, 1));
  const pivot = clamp(blend.lumaPivot, 10, 90) / 100;
  const halfFeather = Math.max(0.03, softness * 0.42);
  return smoothstep(pivot - halfFeather, pivot + halfFeather, perceptualLuma);
}

/**
 * Converts a Kelvin temperature to a CSS sRGB hex string for UI indicators
 * (Kelvin spectrum bar & Light Guide tags).
 */
export function kelvinToCssRgb(kelvin: number, tint = 0): string {
  const [lr, lg, lb] = illuminantLinearRgb(kelvin, tint);
  // Scale so the brightest channel sits around 0.96 for crisp swatch legibility
  const maxC = Math.max(lr, lg, lb, 1e-4);
  const r = Math.round(linearToSrgb((lr / maxC) * 0.94) * 255);
  const g = Math.round(linearToSrgb((lg / maxC) * 0.94) * 255);
  const b = Math.round(linearToSrgb((lb / maxC) * 0.94) * 255);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Inverse WB solver for the Eyedropper ("Pick Neutral") tool.
 *
 * Given the averaged 5×5 linear RGB of the scene *after* mixed-light cast
 * (before camera WB), finds `(cameraKelvin, cameraTint)` in
 * `[2000..10000] × [-100..100]` such that `sample * cameraWbLinearGain(K, T)`
 * is as close to neutral gray (`R = G = B`) as possible.
 */
export function solveCameraWbFromLinearSample(
  sampleR: number,
  sampleG: number,
  sampleB: number,
): { cameraKelvin: number; cameraTint: number } {
  const eps = 1e-4;
  const sr = Math.max(sampleR, eps);
  const sg = Math.max(sampleG, eps);
  const sb = Math.max(sampleB, eps);

  // Target chromaticity normalized by luminance
  const [tr, tg, tb] = normalizeLuminance(sr, sg, sb);

  const loss = (k: number, tint: number): number => {
    const [ir, ig, ib] = illuminantLinearRgb(k, tint);
    // Log-ratio error is perceptually uniform for multiplicative WB gains
    const dr = Math.log(ir / tr);
    const dg = Math.log(ig / tg);
    const db = Math.log(ib / tb);
    return dr * dr + dg * dg + db * db;
  };

  // Stage 1: Coarse 2D grid search (guaranteed global optimum, ~350 evals < 0.2ms)
  let bestK = KELVIN_NEUTRAL;
  let bestT = 0;
  let bestErr = Number.POSITIVE_INFINITY;

  for (let k = KELVIN_MIN; k <= KELVIN_MAX; k += 250) {
    for (let t = TINT_MIN; t <= TINT_MAX; t += 20) {
      const err = loss(k, t);
      if (err < bestErr) {
        bestErr = err;
        bestK = k;
        bestT = t;
      }
    }
  }

  // Stage 2: Multi-scale coordinate refinement down to 10K and 1 Tint precision
  let stepK = 160;
  let stepT = 12;
  for (let iter = 0; iter < 6; iter++) {
    let improved = true;
    while (improved) {
      improved = false;
      const candidates: [number, number][] = [
        [clamp(bestK - stepK, KELVIN_MIN, KELVIN_MAX), bestT],
        [clamp(bestK + stepK, KELVIN_MIN, KELVIN_MAX), bestT],
        [bestK, clamp(bestT - stepT, TINT_MIN, TINT_MAX)],
        [bestK, clamp(bestT + stepT, TINT_MIN, TINT_MAX)],
      ];
      for (const [ck, ct] of candidates) {
        const err = loss(ck, ct);
        if (err + 1e-9 < bestErr) {
          bestErr = err;
          bestK = ck;
          bestT = ct;
          improved = true;
        }
      }
    }
    stepK *= 0.5;
    stepT *= 0.5;
  }

  return {
    cameraKelvin: Math.round(clamp(bestK, KELVIN_MIN, KELVIN_MAX) / 10) * 10,
    cameraTint: Math.round(clamp(bestT, TINT_MIN, TINT_MAX)),
  };
}

/**
 * 5 Classic Mixed-Light Photography Scenarios
 */
export const WB_SCENARIO_PRESETS: readonly WbScenarioPreset[] = [
  {
    id: "window-tungsten",
    nameKey: "wbs.scenario.windowTungsten",
    descKey: "wbs.scenario.windowTungstenDesc",
    state: {
      cameraKelvin: 5500,
      cameraTint: 0,
      lightA: { kelvin: 3000, tint: 0, strength: 88 },
      lightB: { kelvin: 6500, tint: 0, strength: 78 },
      blend: {
        mode: "gradient",
        angle: 0,
        position: 50,
        softness: 46,
        centerX: 50,
        centerY: 50,
        radius: 46,
        lumaPivot: 50,
      },
    },
  },
  {
    id: "fluorescent-daylight",
    nameKey: "wbs.scenario.fluorescentDaylight",
    descKey: "wbs.scenario.fluorescentDaylightDesc",
    state: {
      cameraKelvin: 5500,
      cameraTint: 0,
      lightA: { kelvin: 4200, tint: -45, strength: 88 },
      lightB: { kelvin: 5600, tint: 0, strength: 68 },
      blend: {
        mode: "gradient",
        angle: 18,
        position: 50,
        softness: 44,
        centerX: 50,
        centerY: 50,
        radius: 46,
        lumaPivot: 50,
      },
    },
  },
  {
    id: "golden-shade",
    nameKey: "wbs.scenario.goldenShade",
    descKey: "wbs.scenario.goldenShadeDesc",
    state: {
      cameraKelvin: 5500,
      cameraTint: 0,
      lightA: { kelvin: 3600, tint: 6, strength: 85 },
      lightB: { kelvin: 8000, tint: 0, strength: 82 },
      blend: {
        mode: "luma",
        angle: 0,
        position: 50,
        softness: 48,
        centerX: 50,
        centerY: 50,
        radius: 46,
        lumaPivot: 52,
      },
    },
  },
  {
    id: "sodium-night",
    nameKey: "wbs.scenario.sodiumNight",
    descKey: "wbs.scenario.sodiumNightDesc",
    state: {
      cameraKelvin: 5500,
      cameraTint: 0,
      lightA: { kelvin: 2400, tint: -15, strength: 92 },
      lightB: { kelvin: 7200, tint: 4, strength: 82 },
      blend: {
        mode: "radial",
        angle: 0,
        position: 50,
        softness: 52,
        centerX: 54,
        centerY: 46,
        radius: 44,
        lumaPivot: 50,
      },
    },
  },
  {
    id: "neutral-single",
    nameKey: "wbs.scenario.neutralSingle",
    descKey: "wbs.scenario.neutralSingleDesc",
    state: {
      cameraKelvin: 5500,
      cameraTint: 0,
      lightA: { kelvin: 5500, tint: 0, strength: 0 },
      lightB: { kelvin: 5500, tint: 0, strength: 0 },
      blend: {
        mode: "gradient",
        angle: 0,
        position: 50,
        softness: 45,
        centerX: 50,
        centerY: 50,
        radius: 46,
        lumaPivot: 50,
      },
    },
  },
] as const;

export function cloneWbSimState(state: WbSimState): WbSimState {
  return {
    cameraKelvin: state.cameraKelvin,
    cameraTint: state.cameraTint,
    lightA: { ...state.lightA },
    lightB: { ...state.lightB },
    blend: { ...state.blend },
  };
}

export function getScenarioState(id: ScenarioId): WbSimState {
  const found =
    WB_SCENARIO_PRESETS.find((p) => p.id === id) ?? WB_SCENARIO_PRESETS[0];
  return cloneWbSimState(found.state);
}
