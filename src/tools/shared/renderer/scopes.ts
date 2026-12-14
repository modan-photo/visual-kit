/**
 * Unified Single-Pass Diagnostic Scopes & Telemetry Sampler
 *
 * Pure TypeScript, zero React dependencies.
 * Reads a clean, low-resolution offscreen rendered canvas in a SINGLE `getImageData`
 * call to simultaneously compute:
 * - RGB + Rec.709 Luma Histogram (64 bins)
 * - Rec.709 YCbCr Vectorscope density cloud (112x112 grid)
 * - Quantitative Image Telemetry (Mean IRE, P1-P99 Dynamic Range, Highlight/Shadow Clip %)
 */

import type { HistogramData } from "./histogram";
import type { VectorscopeData } from "./vectorscope";

export interface ImageTelemetry {
  /** Mean Rec.709 luminance in IRE (0..100). */
  meanIre: number;
  /** Effective dynamic range span P99 - P1 in % (0..100). */
  dynamicRangePct: number;
  /** 1st percentile luminance IRE (0..100). */
  p1Ire: number;
  /** 99th percentile luminance IRE (0..100). */
  p99Ire: number;
  /** Percentage of pixels with any channel > 99% (>= 253). */
  clipHighPct: number;
  /** Percentage of pixels with any channel < 1% (<= 2). */
  clipLowPct: number;
}

export interface PixelProbeResult {
  r: number;
  g: number;
  b: number;
  ire: number;
  zone: string;
}

export interface UnifiedScopesSample {
  histogram: HistogramData;
  vectorscope: VectorscopeData;
  telemetry: ImageTelemetry;
}

function lumaToZoneLabel(ire: number): string {
  if (ire < 2) return "Zone 0";
  if (ire < 10) return "Zone I";
  if (ire < 20) return "Zone II";
  if (ire < 30) return "Zone III";
  if (ire < 42) return "Zone IV";
  if (ire < 52) return "Zone V";
  if (ire < 64) return "Zone VI";
  if (ire < 76) return "Zone VII";
  if (ire < 87) return "Zone VIII";
  if (ire < 98) return "Zone IX";
  return "Zone X";
}

export class UnifiedScopesSampler {
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchCtx: CanvasRenderingContext2D | null = null;
  private cachedPixels: Uint8ClampedArray | null = null;
  private cachedW = 0;
  private cachedH = 0;

  public sample(
    sourceCanvas: HTMLCanvasElement,
    maxEdge = 180,
    histBins = 64,
    vecGridSize = 112,
  ): UnifiedScopesSample | null {
    const srcW = sourceCanvas.width;
    const srcH = sourceCanvas.height;
    if (srcW <= 0 || srcH <= 0) return null;

    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));

    if (!this.scratchCanvas) {
      this.scratchCanvas = document.createElement("canvas");
      this.scratchCtx = this.scratchCanvas.getContext("2d", {
        willReadFrequently: true,
      });
    }
    if (!this.scratchCtx) return null;

    if (this.scratchCanvas.width !== w || this.scratchCanvas.height !== h) {
      this.scratchCanvas.width = w;
      this.scratchCanvas.height = h;
    }

    this.scratchCtx.drawImage(sourceCanvas, 0, 0, w, h);
    const pixels = this.scratchCtx.getImageData(0, 0, w, h).data;
    this.cachedPixels = pixels;
    this.cachedW = w;
    this.cachedH = h;

    // Histogram accumulators
    const rBins = new Uint32Array(histBins);
    const gBins = new Uint32Array(histBins);
    const bBins = new Uint32Array(histBins);
    const lBins = new Uint32Array(histBins);
    const luma256 = new Uint32Array(256);
    const binScale = (histBins - 1) / 255;

    // Vectorscope accumulators
    const totalCells = vecGridSize * vecGridSize;
    const counts = new Uint32Array(totalCells);
    const sumR = new Uint32Array(totalCells);
    const sumG = new Uint32Array(totalCells);
    const sumB = new Uint32Array(totalCells);
    const half = (vecGridSize - 1) * 0.5;
    const radiusScale = half * 0.88;

    const totalPixels = w * h;
    let clipHigh = 0;
    let clipLow = 0;
    let lumaSum = 0;
    let maxVecCount = 1;

    // Single pass over all pixels
    for (let i = 0; i < pixels.length; i += 4) {
      const r8 = pixels[i];
      const g8 = pixels[i + 1];
      const b8 = pixels[i + 2];

      const lumaF = 0.2126 * r8 + 0.7152 * g8 + 0.0722 * b8;
      const luma8 = Math.min(255, Math.max(0, Math.round(lumaF)));
      lumaSum += lumaF;
      luma256[luma8]++;

      rBins[Math.round(r8 * binScale)]++;
      gBins[Math.round(g8 * binScale)]++;
      bBins[Math.round(b8 * binScale)]++;
      lBins[Math.round(luma8 * binScale)]++;

      if (r8 >= 253 || g8 >= 253 || b8 >= 253) clipHigh++;
      if (r8 <= 2 || g8 <= 2 || b8 <= 2) clipLow++;

      // Rec.709 Cb / Cr
      const r = r8 / 255;
      const g = g8 / 255;
      const b = b8 / 255;
      const cb = -0.1146 * r - 0.3854 * g + 0.5 * b;
      const cr = 0.5 * r - 0.4542 * g - 0.0458 * b;

      const gx = Math.round(half + cb * 2 * radiusScale);
      const gy = Math.round(half - cr * 2 * radiusScale);
      if (gx >= 0 && gx < vecGridSize && gy >= 0 && gy < vecGridSize) {
        const idx = gy * vecGridSize + gx;
        const nextCount = counts[idx] + 1;
        counts[idx] = nextCount;
        sumR[idx] += r8;
        sumG[idx] += g8;
        sumB[idx] += b8;

        const distCenter = Math.abs(gx - half) + Math.abs(gy - half);
        if (distCenter > 3 && nextCount > maxVecCount) {
          maxVecCount = nextCount;
        }
      }
    }

    // Histogram peak normalization (ignoring extreme clipping bins unless solid)
    let maxRgb = 1;
    let maxLuma = 1;
    const startIdx = histBins > 8 ? 1 : 0;
    const endIdx = histBins > 8 ? histBins - 1 : histBins;
    for (let i = startIdx; i < endIdx; i++) {
      if (rBins[i] > maxRgb) maxRgb = rBins[i];
      if (gBins[i] > maxRgb) maxRgb = gBins[i];
      if (bBins[i] > maxRgb) maxRgb = bBins[i];
      if (lBins[i] > maxLuma) maxLuma = lBins[i];
    }
    if (maxRgb <= 1) {
      for (let i = 0; i < histBins; i++) {
        maxRgb = Math.max(maxRgb, rBins[i], gBins[i], bBins[i]);
        maxLuma = Math.max(maxLuma, lBins[i]);
      }
    }

    // P1 & P99 luminance percentiles from 256-bin luma histogram
    const p1Target = totalPixels * 0.01;
    const p99Target = totalPixels * 0.99;
    let running = 0;
    let p1Bin = 0;
    let p99Bin = 255;
    let foundP1 = false;
    for (let i = 0; i < 256; i++) {
      running += luma256[i];
      if (!foundP1 && running >= p1Target) {
        p1Bin = i;
        foundP1 = true;
      }
      if (running >= p99Target) {
        p99Bin = i;
        break;
      }
    }

    const clipHighPct = (clipHigh / totalPixels) * 100;
    const clipLowPct = (clipLow / totalPixels) * 100;
    const meanIre = (lumaSum / (totalPixels * 255)) * 100;
    const p1Ire = (p1Bin / 255) * 100;
    const p99Ire = (p99Bin / 255) * 100;

    return {
      histogram: {
        bins: histBins,
        r: rBins,
        g: gBins,
        b: bBins,
        luma: lBins,
        maxRgb: Math.max(1, maxRgb),
        maxLuma: Math.max(1, maxLuma),
        totalPixels,
        clipHighPct,
        clipLowPct,
      },
      vectorscope: {
        gridSize: vecGridSize,
        counts,
        sumR,
        sumG,
        sumB,
        maxCount: Math.max(1, maxVecCount),
      },
      telemetry: {
        meanIre,
        dynamicRangePct: Math.max(0, p99Ire - p1Ire),
        p1Ire,
        p99Ire,
        clipHighPct,
        clipLowPct,
      },
    };
  }

  /**
   * Zero-readback pure-signal pixel probe from the latest offscreen buffer.
   * Normalized coordinates u, v in [0, 1].
   */
  public probeNormalized(u: number, v: number): PixelProbeResult | null {
    const pixels = this.cachedPixels;
    if (!pixels || this.cachedW <= 0 || this.cachedH <= 0) return null;
    const x = Math.min(
      this.cachedW - 1,
      Math.max(0, Math.round(u * (this.cachedW - 1))),
    );
    const y = Math.min(
      this.cachedH - 1,
      Math.max(0, Math.round(v * (this.cachedH - 1))),
    );
    const idx = (y * this.cachedW + x) * 4;
    const r = pixels[idx];
    const g = pixels[idx + 1];
    const b = pixels[idx + 2];
    const ire = Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 100);
    return {
      r,
      g,
      b,
      ire,
      zone: lumaToZoneLabel(ire),
    };
  }

  public dispose(): void {
    this.scratchCanvas = null;
    this.scratchCtx = null;
    this.cachedPixels = null;
    this.cachedW = 0;
    this.cachedH = 0;
  }
}
