/**
 * Exposure Reciprocity, Depth of Field & Format Equivalence — Pure Calculation Engine
 *
 * Zero React/DOM dependencies. Implements ISO 12232 / ISO 2720 exposure value
 * math, thin-lens depth of field & hyperfocal optics, and cross-format sensor
 * equivalence.
 */

export type StepGranularity = "third" | "full";
export type ExposureLockTarget = "aperture" | "shutter" | "iso";
export type ExposureParam = "aperture" | "shutter" | "iso";

export interface ShutterStop {
  seconds: number;
  label: string;
  isFullStop: boolean;
}

export interface NdFilterPreset {
  id: string;
  label: string;
  stops: number;
  factor: number;
  opticalDensity: string;
}

export interface LightingScenePreset {
  id: string;
  ev100: number;
  aperture: number;
  shutterSeconds: number;
  iso: number;
}

export interface SensorFormat {
  id: string;
  widthMm: number;
  heightMm: number;
  cropFactor: number;
  /** Default Circle of Confusion (mm), approx. diagonal / 1500 (Zeiss standard). */
  defaultCocMm: number;
}

/* -------------------------------------------------------------------------- */
/* Standard Photographic Scales (1/3-stop and Full-stop)                      */
/* -------------------------------------------------------------------------- */

export const APERTURE_STOPS_THIRD: readonly number[] = [
  1.0, 1.1, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.5, 2.8, 3.2, 3.5, 4.0, 4.5, 5.0,
  5.6, 6.3, 7.1, 8.0, 9.0, 10, 11, 13, 14, 16, 18, 20, 22, 25, 29, 32,
];

export const APERTURE_STOPS_FULL: readonly number[] = [
  1.0, 1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11, 16, 22, 32,
];

export const SHUTTER_STOPS_THIRD: readonly ShutterStop[] = [
  { seconds: 1 / 8000, label: "1/8000s", isFullStop: true },
  { seconds: 1 / 6400, label: "1/6400s", isFullStop: false },
  { seconds: 1 / 5000, label: "1/5000s", isFullStop: false },
  { seconds: 1 / 4000, label: "1/4000s", isFullStop: true },
  { seconds: 1 / 3200, label: "1/3200s", isFullStop: false },
  { seconds: 1 / 2500, label: "1/2500s", isFullStop: false },
  { seconds: 1 / 2000, label: "1/2000s", isFullStop: true },
  { seconds: 1 / 1600, label: "1/1600s", isFullStop: false },
  { seconds: 1 / 1250, label: "1/1250s", isFullStop: false },
  { seconds: 1 / 1000, label: "1/1000s", isFullStop: true },
  { seconds: 1 / 800, label: "1/800s", isFullStop: false },
  { seconds: 1 / 640, label: "1/640s", isFullStop: false },
  { seconds: 1 / 500, label: "1/500s", isFullStop: true },
  { seconds: 1 / 400, label: "1/400s", isFullStop: false },
  { seconds: 1 / 320, label: "1/320s", isFullStop: false },
  { seconds: 1 / 250, label: "1/250s", isFullStop: true },
  { seconds: 1 / 200, label: "1/200s", isFullStop: false },
  { seconds: 1 / 160, label: "1/160s", isFullStop: false },
  { seconds: 1 / 125, label: "1/125s", isFullStop: true },
  { seconds: 1 / 100, label: "1/100s", isFullStop: false },
  { seconds: 1 / 80, label: "1/80s", isFullStop: false },
  { seconds: 1 / 60, label: "1/60s", isFullStop: true },
  { seconds: 1 / 50, label: "1/50s", isFullStop: false },
  { seconds: 1 / 40, label: "1/40s", isFullStop: false },
  { seconds: 1 / 30, label: "1/30s", isFullStop: true },
  { seconds: 1 / 25, label: "1/25s", isFullStop: false },
  { seconds: 1 / 20, label: "1/20s", isFullStop: false },
  { seconds: 1 / 15, label: "1/15s", isFullStop: true },
  { seconds: 1 / 13, label: "1/13s", isFullStop: false },
  { seconds: 1 / 10, label: "1/10s", isFullStop: false },
  { seconds: 1 / 8, label: "1/8s", isFullStop: true },
  { seconds: 1 / 6, label: "1/6s", isFullStop: false },
  { seconds: 1 / 5, label: "1/5s", isFullStop: false },
  { seconds: 1 / 4, label: "1/4s", isFullStop: true },
  { seconds: 0.3, label: "0.3s", isFullStop: false },
  { seconds: 0.4, label: "0.4s", isFullStop: false },
  { seconds: 0.5, label: "0.5s", isFullStop: true },
  { seconds: 0.6, label: "0.6s", isFullStop: false },
  { seconds: 0.8, label: "0.8s", isFullStop: false },
  { seconds: 1, label: "1s", isFullStop: true },
  { seconds: 1.3, label: "1.3s", isFullStop: false },
  { seconds: 1.6, label: "1.6s", isFullStop: false },
  { seconds: 2, label: "2s", isFullStop: true },
  { seconds: 2.5, label: "2.5s", isFullStop: false },
  { seconds: 3.2, label: "3.2s", isFullStop: false },
  { seconds: 4, label: "4s", isFullStop: true },
  { seconds: 5, label: "5s", isFullStop: false },
  { seconds: 6, label: "6s", isFullStop: false },
  { seconds: 8, label: "8s", isFullStop: true },
  { seconds: 10, label: "10s", isFullStop: false },
  { seconds: 13, label: "13s", isFullStop: false },
  { seconds: 15, label: "15s", isFullStop: true },
  { seconds: 20, label: "20s", isFullStop: false },
  { seconds: 25, label: "25s", isFullStop: false },
  { seconds: 30, label: "30s", isFullStop: true },
];

export const SHUTTER_STOPS_FULL: readonly ShutterStop[] =
  SHUTTER_STOPS_THIRD.filter((s) => s.isFullStop);

export const ISO_STOPS_THIRD: readonly number[] = [
  50, 64, 80, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250,
  1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800, 16000, 20000,
  25600, 32000, 40000, 51200, 64000, 80000, 102400,
];

export const ISO_STOPS_FULL: readonly number[] = [
  50, 100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600, 51200, 102400,
];

export const ND_FILTER_PRESETS: readonly NdFilterPreset[] = [
  { id: "none", label: "NONE", stops: 0, factor: 1, opticalDensity: "0.0" },
  { id: "nd2", label: "ND2", stops: 1, factor: 2, opticalDensity: "0.3" },
  { id: "nd4", label: "ND4", stops: 2, factor: 4, opticalDensity: "0.6" },
  { id: "nd8", label: "ND8", stops: 3, factor: 8, opticalDensity: "0.9" },
  { id: "nd16", label: "ND16", stops: 4, factor: 16, opticalDensity: "1.2" },
  { id: "nd32", label: "ND32", stops: 5, factor: 32, opticalDensity: "1.5" },
  { id: "nd64", label: "ND64", stops: 6, factor: 64, opticalDensity: "1.8" },
  { id: "nd256", label: "ND256", stops: 8, factor: 256, opticalDensity: "2.4" },
  {
    id: "nd1000",
    label: "ND1000",
    stops: 10,
    factor: 1024,
    opticalDensity: "3.0",
  },
  {
    id: "nd32000",
    label: "ND32000",
    stops: 15,
    factor: 32768,
    opticalDensity: "4.5",
  },
];

export const LIGHTING_SCENE_PRESETS: readonly LightingScenePreset[] = [
  { id: "snow", ev100: 16, aperture: 16, shutterSeconds: 1 / 250, iso: 100 },
  {
    id: "sunny16",
    ev100: 15,
    aperture: 16,
    shutterSeconds: 1 / 125,
    iso: 100,
  },
  {
    id: "overcast",
    ev100: 12,
    aperture: 5.6,
    shutterSeconds: 1 / 125,
    iso: 100,
  },
  {
    id: "blueHour",
    ev100: 9,
    aperture: 2.8,
    shutterSeconds: 1 / 60,
    iso: 100,
  },
  { id: "indoor", ev100: 6, aperture: 2.0, shutterSeconds: 1 / 60, iso: 400 },
  {
    id: "cityNight",
    ev100: 3,
    aperture: 2.0,
    shutterSeconds: 1 / 30,
    iso: 1600,
  },
  { id: "starry", ev100: -3, aperture: 1.8, shutterSeconds: 15, iso: 3200 },
];

export const SENSOR_FORMATS: readonly SensorFormat[] = [
  {
    id: "mf-44x33",
    widthMm: 44.0,
    heightMm: 33.0,
    cropFactor: 0.79,
    defaultCocMm: 0.038,
  },
  {
    id: "ff-35mm",
    widthMm: 36.0,
    heightMm: 24.0,
    cropFactor: 1.0,
    defaultCocMm: 0.03,
  },
  {
    id: "apsc-15",
    widthMm: 23.5,
    heightMm: 15.6,
    cropFactor: 1.5,
    defaultCocMm: 0.02,
  },
  {
    id: "apsc-16",
    widthMm: 22.3,
    heightMm: 14.9,
    cropFactor: 1.6,
    defaultCocMm: 0.019,
  },
  {
    id: "mft-20",
    widthMm: 17.3,
    heightMm: 13.0,
    cropFactor: 2.0,
    defaultCocMm: 0.015,
  },
  {
    id: "inch-1",
    widthMm: 13.2,
    heightMm: 8.8,
    cropFactor: 2.7,
    defaultCocMm: 0.011,
  },
];

export const COMMON_FOCAL_LENGTHS: readonly number[] = [
  14, 24, 28, 35, 50, 85, 135, 200,
];

/* -------------------------------------------------------------------------- */
/* Helpers: Nearest Stop & Formatting                                         */
/* -------------------------------------------------------------------------- */

export const CUSTOM_SENSOR_ID = "custom";
export const MIN_SENSOR_DIM_MM = 2;
export const MAX_SENSOR_DIM_MM = 150;
const FULL_FRAME_DIAGONAL_MM = Math.hypot(36, 24);

export function createCustomSensorFormat(
  widthMm: number,
  heightMm: number,
): SensorFormat {
  const w = Math.max(
    MIN_SENSOR_DIM_MM,
    Math.min(MAX_SENSOR_DIM_MM, Number.isFinite(widthMm) ? widthMm : 36),
  );
  const h = Math.max(
    MIN_SENSOR_DIM_MM,
    Math.min(MAX_SENSOR_DIM_MM, Number.isFinite(heightMm) ? heightMm : 24),
  );
  const diag = Math.hypot(w, h);
  const cropFactor = FULL_FRAME_DIAGONAL_MM / Math.max(diag, 1e-3);
  const defaultCocMm = Math.max(0.002, Math.round((diag / 1500) * 10000) / 10000);
  return {
    id: CUSTOM_SENSOR_ID,
    widthMm: Math.round(w * 100) / 100,
    heightMm: Math.round(h * 100) / 100,
    cropFactor,
    defaultCocMm,
  };
}

export function getSensorFormatById(
  id: string,
  customFormat?: SensorFormat,
): SensorFormat {
  if (id === CUSTOM_SENSOR_ID && customFormat) {
    return customFormat;
  }
  return SENSOR_FORMATS.find((f) => f.id === id) ?? SENSOR_FORMATS[1];
}

export function getApertureStops(
  granularity: StepGranularity,
): readonly number[] {
  return granularity === "full" ? APERTURE_STOPS_FULL : APERTURE_STOPS_THIRD;
}

export function getShutterStops(
  granularity: StepGranularity,
): readonly ShutterStop[] {
  return granularity === "full" ? SHUTTER_STOPS_FULL : SHUTTER_STOPS_THIRD;
}

export function getIsoStops(granularity: StepGranularity): readonly number[] {
  return granularity === "full" ? ISO_STOPS_FULL : ISO_STOPS_THIRD;
}

export function findNearestLogIndex(
  values: readonly number[],
  target: number,
): number {
  const safeTarget = Math.max(target, 1e-9);
  const logTarget = Math.log2(safeTarget);
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < values.length; i++) {
    const diff = Math.abs(Math.log2(values[i]) - logTarget);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function findNearestAperture(
  target: number,
  granularity: StepGranularity = "third",
): { value: number; index: number; outOfRange: "low" | "high" | null } {
  const list = getApertureStops(granularity);
  const outOfRange =
    target < list[0] * 0.96
      ? "low"
      : target > list[list.length - 1] * 1.04
        ? "high"
        : null;
  const index = findNearestLogIndex(list, target);
  return { value: list[index], index, outOfRange };
}

export function findNearestShutter(
  targetSeconds: number,
  granularity: StepGranularity = "third",
): { stop: ShutterStop; index: number; outOfRange: "low" | "high" | null } {
  const list = getShutterStops(granularity);
  const values = list.map((s) => s.seconds);
  const outOfRange =
    targetSeconds < values[0] * 0.94
      ? "low"
      : targetSeconds > values[values.length - 1] * 1.06
        ? "high"
        : null;
  const index = findNearestLogIndex(values, targetSeconds);
  return { stop: list[index], index, outOfRange };
}

export function findNearestIso(
  target: number,
  granularity: StepGranularity = "third",
): { value: number; index: number; outOfRange: "low" | "high" | null } {
  const list = getIsoStops(granularity);
  const outOfRange =
    target < list[0] * 0.94
      ? "low"
      : target > list[list.length - 1] * 1.06
        ? "high"
        : null;
  const index = findNearestLogIndex(list, target);
  return { value: list[index], index, outOfRange };
}

export function formatAperture(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "f/—";
  if (n >= 10) {
    const rounded = Math.round(n * 10) / 10;
    return Number.isInteger(rounded)
      ? `f/${rounded}`
      : `f/${rounded.toFixed(1)}`;
  }
  return `f/${n.toFixed(1)}`;
}

export function formatShutterDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  if (seconds < 0.28) {
    const denom = Math.round(1 / seconds);
    return `1/${Math.max(1, denom)}s`;
  }
  if (seconds < 10) {
    const rounded = Math.round(seconds * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}s` : `${rounded.toFixed(1)}s`;
  }
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const totalSec = Math.round(seconds);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m ${secs}s`;
  }
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m 0s`;
}

export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters)) return "∞";
  if (meters < 1) {
    return `${(meters * 100).toFixed(1)} cm`;
  }
  if (meters < 10) {
    return `${meters.toFixed(2)} m`;
  }
  if (meters < 100) {
    return `${meters.toFixed(1)} m`;
  }
  return `${Math.round(meters)} m`;
}

export function formatSignedEv(ev: number): string {
  const rounded = Math.abs(ev) < 0.005 ? 0 : ev;
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
  return `${sign}${Math.abs(rounded).toFixed(2)} EV`;
}

/* -------------------------------------------------------------------------- */
/* 1. Exposure Reciprocity & EV100 (ISO 12232 / ISO 2720)                     */
/* -------------------------------------------------------------------------- */

/**
 * Computes EV100 = log2(N^2 / t) - log2(ISO / 100).
 * Higher EV100 = brighter ambient light required for middle-gray exposure.
 */
export function calculateEv100(
  aperture: number,
  shutterSeconds: number,
  iso: number,
): number {
  const safeN = Math.max(aperture, 0.5);
  const safeT = Math.max(shutterSeconds, 1e-6);
  const safeIso = Math.max(iso, 1);
  return Math.log2((safeN * safeN) / safeT) - Math.log2(safeIso / 100);
}

/**
 * Matches an EV100 reading to a canonical scene lighting bracket ID.
 */
export function matchLightingSceneId(ev100: number): string {
  if (ev100 >= 15.5) return "snow";
  if (ev100 >= 13.5) return "sunny16";
  if (ev100 >= 10.5) return "overcast";
  if (ev100 >= 7.5) return "blueHour";
  if (ev100 >= 4.5) return "indoor";
  if (ev100 >= 0.5) return "cityNight";
  return "starry";
}

export interface ReciprocityResult {
  aperture: number;
  shutterSeconds: number;
  iso: number;
  exactTargetValue: number;
  clamped: "low" | "high" | null;
}

/**
 * Solves for `adjustParam` to preserve `lockedEv100` when another parameter
 * changes. Snaps the solved parameter to the nearest standard scale stop.
 */
export function solveReciprocity(params: {
  lockedEv100: number;
  aperture: number;
  shutterSeconds: number;
  iso: number;
  adjustParam: ExposureParam;
  granularity?: StepGranularity;
}): ReciprocityResult {
  const {
    lockedEv100,
    aperture,
    shutterSeconds,
    iso,
    adjustParam,
    granularity = "third",
  } = params;
  const evFactor = Math.pow(2, lockedEv100);

  if (adjustParam === "shutter") {
    // EV100 = log2(N^2 / t) - log2(ISO / 100) => t = N^2 / (2^EV100 * (ISO / 100))
    const exactT = (aperture * aperture) / (evFactor * (iso / 100));
    const snapped = findNearestShutter(exactT, granularity);
    return {
      aperture,
      shutterSeconds: snapped.stop.seconds,
      iso,
      exactTargetValue: exactT,
      clamped: snapped.outOfRange,
    };
  }

  if (adjustParam === "aperture") {
    // N = sqrt(t * 2^EV100 * (ISO / 100))
    const exactN = Math.sqrt(shutterSeconds * evFactor * (iso / 100));
    const snapped = findNearestAperture(exactN, granularity);
    return {
      aperture: snapped.value,
      shutterSeconds,
      iso,
      exactTargetValue: exactN,
      clamped: snapped.outOfRange,
    };
  }

  // adjustParam === "iso"
  // ISO = 100 * (N^2 / t) / 2^EV100
  const exactIso = (100 * ((aperture * aperture) / shutterSeconds)) / evFactor;
  const snapped = findNearestIso(exactIso, granularity);
  return {
    aperture,
    shutterSeconds,
    iso: snapped.value,
    exactTargetValue: exactIso,
    clamped: snapped.outOfRange,
  };
}

export interface NdCompensationResult {
  baseShutterSeconds: number;
  ndStops: number;
  filterFactor: number;
  targetShutterSeconds: number;
  nearestStandardLabel: string;
  formattedTarget: string;
}

/**
 * Computes long-exposure shutter speed after stacking an ND filter of `ndStops`.
 * Uses standard 2^stops factor; for standard ND1000 (10 stops) at 1/125s,
 * exact = 8.192s and nearest standard shutter is 8s.
 */
export function calculateNdCompensation(
  baseShutterSeconds: number,
  ndStops: number,
  tStopLossEv = 0,
): NdCompensationResult {
  const safeStops = Math.max(0, ndStops);
  const lossStops = Math.max(0, Math.abs(tStopLossEv));
  const totalStops = safeStops + lossStops;
  const filterFactor = Math.pow(2, totalStops);
  const targetShutterSeconds = baseShutterSeconds * filterFactor;

  const nearest =
    targetShutterSeconds <= 30
      ? findNearestShutter(targetShutterSeconds, "third").stop.label
      : formatShutterDuration(targetShutterSeconds);

  return {
    baseShutterSeconds,
    ndStops: safeStops,
    filterFactor,
    targetShutterSeconds,
    nearestStandardLabel: nearest,
    formattedTarget: formatShutterDuration(targetShutterSeconds),
  };
}

/**
 * Converts physical f-stop to effective T-stop given transmission loss in EV
 * (e.g., lossEv = -0.5 means half a stop of light lost in lens elements).
 */
export function calculateTStop(
  aperture: number,
  tStopOffsetEv: number,
): number {
  const lossStops = Math.max(0, Math.abs(tStopOffsetEv));
  return aperture * Math.pow(2, lossStops / 2);
}

/* -------------------------------------------------------------------------- */
/* 2. Depth of Field, Hyperfocal Distance & Field of View                     */
/* -------------------------------------------------------------------------- */

export interface DofInput {
  format: SensorFormat;
  focalLengthMm: number;
  aperture: number;
  focusDistanceM: number;
  /** Optional override for Circle of Confusion in mm. */
  cocMm?: number;
}

export type DofCharacterId =
  | "macro"
  | "portrait"
  | "group"
  | "street"
  | "landscape";

export interface DofResult {
  cocMm: number;
  hyperfocalM: number;
  nearLimitM: number;
  farLimitM: number;
  isInfinite: boolean;
  totalDofM: number;
  frontDofM: number;
  rearDofM: number;
  frontPercent: number;
  rearPercent: number;
  fovHorizontalDeg: number;
  fovVerticalDeg: number;
  fovDiagonalDeg: number;
  /** Equivalent 35mm full-frame focal length for quick reference. */
  equivalent35mmFocal: number;
  /** Diffraction Airy disk diameter in mm (approx. 2.44 * 550nm * N). */
  airyDiskMm: number;
  /** F-stop threshold where Airy disk reaches selected CoC (c / 0.001342). */
  diffractionLimitFStop: number;
  diffractionLimited: boolean;
  /** Photographic DoF regime classification based on total sharp depth. */
  dofCharacter: DofCharacterId;
}

export function calculateDof(input: DofInput): DofResult {
  const f = Math.max(input.focalLengthMm, 1);
  const N = Math.max(input.aperture, 0.5);
  const sMm = Math.max(input.focusDistanceM * 1000, f + 1);
  const c = Math.max(input.cocMm ?? input.format.defaultCocMm, 0.001);

  // Hyperfocal distance: H = f + f^2 / (N * c)
  const hMm = f + (f * f) / (N * c);

  // Near limit: Dn = s * (H - f) / (H + s - 2f)
  const dnMm = (sMm * (hMm - f)) / (hMm + sMm - 2 * f);

  // Far limit: Df = s * (H - f) / (H - s), infinity when s >= H
  const isInfinite = sMm >= hMm;
  const dfMm = isInfinite ? Infinity : (sMm * (hMm - f)) / (hMm - sMm);

  const hyperfocalM = hMm / 1000;
  const nearLimitM = dnMm / 1000;
  const farLimitM = isInfinite ? Infinity : dfMm / 1000;
  const totalDofM = isInfinite ? Infinity : farLimitM - nearLimitM;
  const frontDofM = input.focusDistanceM - nearLimitM;
  const rearDofM = isInfinite ? Infinity : farLimitM - input.focusDistanceM;

  let frontPercent = 0;
  let rearPercent = 100;
  if (!isInfinite && totalDofM > 0) {
    frontPercent = Math.max(0, Math.min(100, (frontDofM / totalDofM) * 100));
    rearPercent = 100 - frontPercent;
  }

  // Field of View (rectilinear): 2 * atan(dim / (2f))
  const radToDeg = 180 / Math.PI;
  const diagonalMm = Math.hypot(input.format.widthMm, input.format.heightMm);
  const fovHorizontalDeg =
    2 * Math.atan(input.format.widthMm / (2 * f)) * radToDeg;
  const fovVerticalDeg =
    2 * Math.atan(input.format.heightMm / (2 * f)) * radToDeg;
  const fovDiagonalDeg = 2 * Math.atan(diagonalMm / (2 * f)) * radToDeg;

  const equivalent35mmFocal = f * input.format.cropFactor;
  // Airy disk diameter at 550nm green light: d = 2.44 * 0.00055 * N ≈ 0.001342 * N mm
  const airyDiskMm = 0.001342 * N;
  const diffractionLimitFStop = c / 0.001342;
  const diffractionLimited = airyDiskMm >= c;

  const dofCharacter: DofCharacterId =
    isInfinite || totalDofM >= 10
      ? "landscape"
      : totalDofM < 0.15
        ? "macro"
        : totalDofM < 1.0
          ? "portrait"
          : totalDofM < 3.0
            ? "group"
            : "street";

  return {
    cocMm: c,
    hyperfocalM,
    nearLimitM,
    farLimitM,
    isInfinite,
    totalDofM,
    frontDofM,
    rearDofM,
    frontPercent,
    rearPercent,
    fovHorizontalDeg,
    fovVerticalDeg,
    fovDiagonalDeg,
    equivalent35mmFocal,
    airyDiskMm,
    diffractionLimitFStop,
    diffractionLimited,
    dofCharacter,
  };
}

export type BackgroundBlurLevel = "sharp" | "mild" | "strong";

export interface BackgroundBlurResult {
  /** Optical blur circle diameter on sensor in mm. */
  blurCircleMm: number;
  /** Dimensionless ratio of blur circle to allowable CoC (<= 1 means sharp). */
  cocRatio: number;
  /** Categorical separation state for editorial UI readout. */
  level: BackgroundBlurLevel;
  /** Suggested SVG feGaussianBlur stdDeviation (0 when sharp). */
  svgBlurStdDev: number;
}

/**
 * Computes thin-lens defocus blur for a background plane at `bgDistanceM`
 * relative to the current focus plane and Circle of Confusion.
 */
export function calculateBackgroundBlur(params: {
  focalLengthMm: number;
  aperture: number;
  focusDistanceM: number;
  bgDistanceM: number;
  cocMm: number;
  farLimitM: number;
  isInfinite: boolean;
}): BackgroundBlurResult {
  const f = Math.max(params.focalLengthMm, 1);
  const N = Math.max(params.aperture, 0.5);
  const sMm = Math.max(params.focusDistanceM * 1000, f + 1);
  const dMm = Math.max(params.bgDistanceM * 1000, sMm);
  const c = Math.max(params.cocMm, 0.001);

  // Thin-lens blur disc on sensor: b = (f^2 / N) * |d - s| / (d * (s - f))
  const blurCircleMm =
    ((f * f) / N) * (Math.abs(dMm - sMm) / (dMm * Math.max(sMm - f, 1)));
  const cocRatio = blurCircleMm / c;

  if (params.isInfinite || params.bgDistanceM <= params.farLimitM || cocRatio <= 1) {
    return {
      blurCircleMm,
      cocRatio,
      level: "sharp",
      svgBlurStdDev: 0,
    };
  }

  const excess = cocRatio - 1;
  if (cocRatio <= 2.5) {
    return {
      blurCircleMm,
      cocRatio,
      level: "mild",
      svgBlurStdDev: Math.min(1.6, 0.5 + excess * 0.75),
    };
  }

  return {
    blurCircleMm,
    cocRatio,
    level: "strong",
    svgBlurStdDev: Math.min(4.2, 1.6 + Math.log1p(cocRatio - 2.5) * 1.15),
  };
}

/**
 * Computes thin-lens defocus blur for a foreground plane at `fgDistanceM` (< s)
 * relative to the near DoF limit and Circle of Confusion.
 */
export function calculateForegroundBlur(params: {
  focalLengthMm: number;
  aperture: number;
  focusDistanceM: number;
  fgDistanceM: number;
  cocMm: number;
  nearLimitM: number;
}): BackgroundBlurResult {
  const f = Math.max(params.focalLengthMm, 1);
  const N = Math.max(params.aperture, 0.5);
  const sMm = Math.max(params.focusDistanceM * 1000, f + 1);
  const dMm = Math.max(Math.min(params.fgDistanceM * 1000, sMm), f + 1);
  const c = Math.max(params.cocMm, 0.001);

  const blurCircleMm =
    ((f * f) / N) * (Math.abs(sMm - dMm) / (dMm * Math.max(sMm - f, 1)));
  const cocRatio = blurCircleMm / c;

  if (params.fgDistanceM >= params.nearLimitM || cocRatio <= 1) {
    return {
      blurCircleMm,
      cocRatio,
      level: "sharp",
      svgBlurStdDev: 0,
    };
  }

  const excess = cocRatio - 1;
  if (cocRatio <= 2.5) {
    return {
      blurCircleMm,
      cocRatio,
      level: "mild",
      svgBlurStdDev: Math.min(1.6, 0.5 + excess * 0.75),
    };
  }

  return {
    blurCircleMm,
    cocRatio,
    level: "strong",
    svgBlurStdDev: Math.min(4.2, 1.6 + Math.log1p(cocRatio - 2.5) * 1.15),
  };
}

/* -------------------------------------------------------------------------- */
/* 2b. Camera Posture, Subject Posture, Pitch & Framing Perspective           */
/* -------------------------------------------------------------------------- */

export type CameraPostureId = "low" | "crouch" | "stand" | "high";
export type SubjectPostureId = "stand" | "sit" | "crouch";
export type PerspectiveAngleId = "lowAngle" | "eyeLevel" | "highAngle";
export type ShotScaleId = "closeUp" | "medium" | "fullBody" | "wide";

export interface CameraPosturePreset {
  id: CameraPostureId;
  heightM: number;
}

export interface SubjectPosturePreset {
  id: SubjectPostureId;
  heightM: number;
  /** Eye / upper-chest target height used for auto-aim pitch calculation. */
  aimHeightM: number;
}

export const MIN_CAMERA_HEIGHT_M = 0.2;
export const MAX_CAMERA_HEIGHT_M = 2.6;
export const MIN_PITCH_DEG = -45;
export const MAX_PITCH_DEG = 45;

export const CAMERA_POSTURE_PRESETS: readonly CameraPosturePreset[] = [
  { id: "low", heightM: 0.35 },
  { id: "crouch", heightM: 1.05 },
  { id: "stand", heightM: 1.65 },
  { id: "high", heightM: 2.3 },
];

export const SUBJECT_POSTURE_PRESETS: readonly SubjectPosturePreset[] = [
  { id: "stand", heightM: 1.7, aimHeightM: 1.48 },
  { id: "sit", heightM: 1.2, aimHeightM: 1.02 },
  { id: "crouch", heightM: 1.0, aimHeightM: 0.84 },
];

export function matchCameraPosture(heightM: number): CameraPostureId {
  if (heightM < 0.7) return "low";
  if (heightM < 1.35) return "crouch";
  if (heightM < 1.98) return "stand";
  return "high";
}

export function getSubjectPosturePreset(
  id: SubjectPostureId,
): SubjectPosturePreset {
  return (
    SUBJECT_POSTURE_PRESETS.find((p) => p.id === id) ??
    SUBJECT_POSTURE_PRESETS[0]
  );
}

export interface CameraGeometryResult {
  /** Auto-aim pitch angle in degrees (+ = upward / low-angle, - = downward / high-angle). */
  autoPitchDeg: number;
  /** Active pitch angle in degrees (auto or manual). */
  effectivePitchDeg: number;
  /** Slant (Euclidean) distance from camera lens to subject aim point in meters. */
  slantDistanceM: number;
  /** Effective focus distance passed to thin-lens DoF optics. */
  effectiveFocusDistanceM: number;
}

export function calculateCameraGeometry(params: {
  groundDistanceM: number;
  cameraHeightM: number;
  subjectAimHeightM: number;
  autoAim: boolean;
  manualPitchDeg: number;
}): CameraGeometryResult {
  const d = Math.max(params.groundDistanceM, 0.1);
  const deltaH = params.subjectAimHeightM - params.cameraHeightM;
  const rawAutoDeg = (Math.atan2(deltaH, d) * 180) / Math.PI;
  const autoPitchDeg = Math.max(
    MIN_PITCH_DEG,
    Math.min(MAX_PITCH_DEG, rawAutoDeg),
  );
  const effectivePitchDeg = params.autoAim
    ? autoPitchDeg
    : Math.max(MIN_PITCH_DEG, Math.min(MAX_PITCH_DEG, params.manualPitchDeg));

  const slantDistanceM = Math.hypot(d, deltaH);
  const effectiveFocusDistanceM = params.autoAim ? slantDistanceM : d;

  return {
    autoPitchDeg,
    effectivePitchDeg,
    slantDistanceM,
    effectiveFocusDistanceM,
  };
}

export interface FramingPerspectiveResult {
  /** Normalized horizon Y inside viewfinder (0 = top, 0.5 = center, 1 = bottom). */
  horizonNormY: number;
  /** Normalized subject head Y inside viewfinder. */
  subjectTopNormY: number;
  /** Normalized subject feet Y inside viewfinder. */
  subjectBottomNormY: number;
  /** Subject vertical height as a fraction of total viewfinder height. */
  subjectHeightRatio: number;
  perspectiveId: PerspectiveAngleId;
  shotScaleId: ShotScaleId;
}

export function calculateFramingPerspective(params: {
  fovVerticalDeg: number;
  pitchDeg: number;
  cameraHeightM: number;
  subjectHeightM: number;
  groundDistanceM: number;
}): FramingPerspectiveResult {
  const halfFovRad =
    (Math.max(2, Math.min(140, params.fovVerticalDeg)) * Math.PI) / 360;
  const tanHalfFov = Math.max(Math.tan(halfFovRad), 1e-4);
  const pitchRad = (params.pitchDeg * Math.PI) / 180;
  const d = Math.max(params.groundDistanceM, 0.1);

  const projectElevationRad = (elevRad: number): number => {
    const rel = Math.max(-1.42, Math.min(1.42, elevRad - pitchRad));
    return 0.5 - Math.tan(rel) / (2 * tanHalfFov);
  };

  // Horizon is at elevation 0 rad
  const horizonNormY = projectElevationRad(0);
  const topElevRad = Math.atan2(params.subjectHeightM - params.cameraHeightM, d);
  const botElevRad = Math.atan2(-params.cameraHeightM, d);

  const subjectTopNormY = projectElevationRad(topElevRad);
  const subjectBottomNormY = projectElevationRad(botElevRad);
  const subjectHeightRatio = Math.max(0, subjectBottomNormY - subjectTopNormY);

  const perspectiveId: PerspectiveAngleId =
    params.pitchDeg > 6
      ? "lowAngle"
      : params.pitchDeg < -6
        ? "highAngle"
        : "eyeLevel";

  const shotScaleId: ShotScaleId =
    subjectHeightRatio >= 1.65
      ? "closeUp"
      : subjectHeightRatio >= 0.95
        ? "medium"
        : subjectHeightRatio >= 0.42
          ? "fullBody"
          : "wide";

  return {
    horizonNormY,
    subjectTopNormY,
    subjectBottomNormY,
    subjectHeightRatio,
    perspectiveId,
    shotScaleId,
  };
}

/**
 * Computes physical blur-disc diameter normalized to sensor height (0..1)
 * for any object plane at `planeDistanceM`, enabling accurate multi-plane
 * background bokeh and foreground defocus inside the mini viewfinder.
 */
export function calculateNormalizedBlurDisc(params: {
  focalLengthMm: number;
  aperture: number;
  focusDistanceM: number;
  planeDistanceM: number;
  sensorHeightMm: number;
  cocMm: number;
}): number {
  const f = Math.max(params.focalLengthMm, 1);
  const N = Math.max(params.aperture, 0.5);
  const sMm = Math.max(params.focusDistanceM * 1000, f + 1);
  const xMm = Math.max(params.planeDistanceM * 1000, f + 1);
  const bMm =
    ((f * f) / N) * (Math.abs(xMm - sMm) / (xMm * Math.max(sMm - f, 1)));
  if (bMm <= params.cocMm) return 0;
  return Math.min(0.45, bMm / Math.max(params.sensorHeightMm, 1));
}

/* -------------------------------------------------------------------------- */
/* 3. Cross-Format Equivalence (System A <-> System B)                        */
/* -------------------------------------------------------------------------- */

export interface EquivalenceInput {
  formatA: SensorFormat;
  formatB: SensorFormat;
  focalLengthA: number;
  apertureA: number;
  isoA: number;
}

export interface EquivalenceResult {
  /** Ratio k = cropA / cropB. */
  cropRatio: number;
  /** Equivalent focal length on System B for identical FoV. */
  focalLengthB: number;
  /** Equivalent aperture on System B for identical DoF & total light gathered. */
  apertureB: number;
  /** Equivalent ISO on System B at the same shutter speed & SNR. */
  isoB: number;
  /** Stop difference (positive = System B is larger sensor / +EV total light at same f-stop). */
  stopDifference: number;
  /** Sensor area ratio (Area B / Area A). */
  areaRatio: number;
  fovDiagonalA: number;
  fovDiagonalB: number;
}

export function calculateEquivalence(
  input: EquivalenceInput,
): EquivalenceResult {
  const { formatA, formatB, focalLengthA, apertureA, isoA } = input;
  const cropRatio = formatA.cropFactor / formatB.cropFactor;

  const focalLengthB = focalLengthA * cropRatio;
  const apertureB = apertureA * cropRatio;
  const isoB = isoA * cropRatio * cropRatio;
  const stopDifference = 2 * Math.log2(cropRatio);

  const areaA = formatA.widthMm * formatA.heightMm;
  const areaB = formatB.widthMm * formatB.heightMm;
  const areaRatio = areaB / Math.max(areaA, 1);

  const radToDeg = 180 / Math.PI;
  const diagA = Math.hypot(formatA.widthMm, formatA.heightMm);
  const diagB = Math.hypot(formatB.widthMm, formatB.heightMm);
  const fovDiagonalA =
    2 * Math.atan(diagA / (2 * Math.max(focalLengthA, 1))) * radToDeg;
  const fovDiagonalB =
    2 * Math.atan(diagB / (2 * Math.max(focalLengthB, 1))) * radToDeg;

  return {
    cropRatio,
    focalLengthB,
    apertureB,
    isoB,
    stopDifference,
    areaRatio,
    fovDiagonalA,
    fovDiagonalB,
  };
}
