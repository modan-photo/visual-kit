/**
 * Tone Curve LUT Builder (Monotone Cubic Hermite + Parametric Curve)
 * Pure TypeScript, zero React dependencies.
 */

import {
  clamp,
  sanitizeCurvePoints,
  type CurvePoint,
  type UnifiedPreset,
} from "../parsers/types";

/**
 * Evaluates a monotone cubic Hermite spline (Fritsch-Carlson) for 0..255 input
 * values, producing a 256-entry Uint8Array lookup table.
 */
export function buildCurveLut1D(
  rawPoints: readonly CurvePoint[] | undefined,
): Uint8Array {
  const { points } = sanitizeCurvePoints(rawPoints);
  const lut = new Uint8Array(256);
  const n = points.length;

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);

  // Compute secant slopes
  const d: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    d[i] = dx > 0 ? (ys[i + 1] - ys[i]) / dx : 0;
  }

  // Compute tangents with Fritsch-Carlson monotonicity preservation
  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (d[i - 1] + d[i]) * 0.5;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const tau = 3 / h;
        m[i] = tau * a * d[i];
        m[i + 1] = tau * b * d[i];
      }
    }
  }

  let seg = 0;
  for (let x = 0; x < 256; x++) {
    if (x <= xs[0]) {
      lut[x] = Math.round(clamp(ys[0], 0, 255));
      continue;
    }
    if (x >= xs[n - 1]) {
      lut[x] = Math.round(clamp(ys[n - 1], 0, 255));
      continue;
    }
    while (seg < n - 2 && x > xs[seg + 1]) {
      seg += 1;
    }
    const x0 = xs[seg];
    const x1 = xs[seg + 1];
    const h = x1 - x0;
    const t = h > 0 ? (x - x0) / h : 0;
    const t2 = t * t;
    const t3 = t2 * t;

    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    const y =
      h00 * ys[seg] +
      h10 * h * m[seg] +
      h01 * ys[seg + 1] +
      h11 * h * m[seg + 1];
    lut[x] = Math.round(clamp(y, 0, 255));
  }

  return lut;
}

function applyParametricOffset(
  xNorm: number,
  para: UnifiedPreset["light"]["tone_curve"]["parametric"],
): number {
  // Smooth bell weights across 4 tonal regions: shadows (0.15), darks (0.35), lights (0.65), highlights (0.85)
  const wSh = Math.exp(-((xNorm - 0.15) ** 2) / 0.03);
  const wDa = Math.exp(-((xNorm - 0.36) ** 2) / 0.04);
  const wLi = Math.exp(-((xNorm - 0.64) ** 2) / 0.04);
  const wHi = Math.exp(-((xNorm - 0.85) ** 2) / 0.03);

  // Pin endpoints 0 and 1 so black/white don't detach unnaturally
  const pin = Math.sin(xNorm * Math.PI);
  const delta =
    (para.shadows * wSh +
      para.darks * wDa +
      para.lights * wLi +
      para.highlights * wHi) *
    0.0014 *
    pin;

  return clamp(xNorm + delta, 0, 1);
}

/**
 * Builds a packed 256×4 RGBA Uint8Array LUT texture combining:
 * 1. Parametric tone curve (shadows/darks/lights/highlights)
 * 2. Master RGB point curve (`point_rgb`)
 * 3. Per-channel point curves (`point_red`, `point_green`, `point_blue`)
 */
export function buildCombinedCurveLutRgba(
  toneCurve: UnifiedPreset["light"]["tone_curve"],
): Uint8Array {
  const rgbLut = buildCurveLut1D(toneCurve.point_rgb);
  const redLut = toneCurve.point_red
    ? buildCurveLut1D(toneCurve.point_red)
    : null;
  const greenLut = toneCurve.point_green
    ? buildCurveLut1D(toneCurve.point_green)
    : null;
  const blueLut = toneCurve.point_blue
    ? buildCurveLut1D(toneCurve.point_blue)
    : null;

  const hasParametric =
    toneCurve.parametric.shadows !== 0 ||
    toneCurve.parametric.darks !== 0 ||
    toneCurve.parametric.lights !== 0 ||
    toneCurve.parametric.highlights !== 0;

  const rgba = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    let idx = i;
    if (hasParametric) {
      idx = Math.round(
        applyParametricOffset(i / 255, toneCurve.parametric) * 255,
      );
    }
    const master = rgbLut[idx];
    rgba[i * 4 + 0] = redLut ? redLut[master] : master;
    rgba[i * 4 + 1] = greenLut ? greenLut[master] : master;
    rgba[i * 4 + 2] = blueLut ? blueLut[master] : master;
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}
