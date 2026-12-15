/**
 * Lightweight Histogram Computation & Canvas Renderer
 *
 * Pure TypeScript, zero React dependencies.
 * Samples any WebGL2 or 2D <canvas> via a tiny offscreen staging canvas (<= 160px)
 * so histogram updates never stall 60fps interactive grading.
 */

export interface HistogramData {
  bins: number;
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxRgb: number;
  maxLuma: number;
  totalPixels: number;
  clipHighPct: number;
  clipLowPct: number;
}

export class CanvasHistogramSampler {
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchCtx: CanvasRenderingContext2D | null = null;

  public sample(
    sourceCanvas: HTMLCanvasElement,
    maxEdge = 160,
    bins = 64,
  ): HistogramData | null {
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

    const rBins = new Uint32Array(bins);
    const gBins = new Uint32Array(bins);
    const bBins = new Uint32Array(bins);
    const lBins = new Uint32Array(bins);

    const binScale = (bins - 1) / 255;
    const totalPixels = w * h;
    let clipHigh = 0;
    let clipLow = 0;

    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);

      rBins[Math.round(r * binScale)]++;
      gBins[Math.round(g * binScale)]++;
      bBins[Math.round(b * binScale)]++;
      lBins[Math.round(luma * binScale)]++;

      if (r >= 253 || g >= 253 || b >= 253) clipHigh++;
      if (r <= 2 || g <= 2 || b <= 2) clipLow++;
    }

    let maxRgb = 1;
    let maxLuma = 1;
    // Ignore extreme edge bins slightly when scaling peak so clipping spikes don't crush midtones
    const startIdx = bins > 8 ? 1 : 0;
    const endIdx = bins > 8 ? bins - 1 : bins;
    for (let i = startIdx; i < endIdx; i++) {
      if (rBins[i] > maxRgb) maxRgb = rBins[i];
      if (gBins[i] > maxRgb) maxRgb = gBins[i];
      if (bBins[i] > maxRgb) maxRgb = bBins[i];
      if (lBins[i] > maxLuma) maxLuma = lBins[i];
    }
    // Fallback if image is solid black or white
    if (maxRgb <= 1) {
      for (let i = 0; i < bins; i++) {
        maxRgb = Math.max(maxRgb, rBins[i], gBins[i], bBins[i]);
        maxLuma = Math.max(maxLuma, lBins[i]);
      }
    }

    return {
      bins,
      r: rBins,
      g: gBins,
      b: bBins,
      luma: lBins,
      maxRgb: Math.max(1, maxRgb),
      maxLuma: Math.max(1, maxLuma),
      totalPixels,
      clipHighPct: (clipHigh / totalPixels) * 100,
      clipLowPct: (clipLow / totalPixels) * 100,
    };
  }

  public dispose(): void {
    this.scratchCanvas = null;
    this.scratchCtx = null;
  }
}

export type HistogramDisplayMode = "rgb" | "luma";

export function drawHistogramToCanvas(
  canvas: HTMLCanvasElement,
  data: HistogramData | null,
  displayMode: HistogramDisplayMode,
  isDark: boolean,
  cssWidth = canvas.width,
  cssHeight = canvas.height,
): void {
  const dpr =
    typeof window !== "undefined"
      ? Math.min(window.devicePixelRatio || 1, 2)
      : 1;
  const targetW = Math.max(1, Math.round(cssWidth * dpr));
  const targetH = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const w = cssWidth;
  const h = cssHeight;
  ctx.clearRect(0, 0, w, h);

  // Flush with broadsheet --vk-bg-base (light #ffffff) / --vk-bg-surface (dark #1a1a1a)
  ctx.fillStyle = isDark ? "#1a1a1a" : "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Quarter-tone vertical reference hairlines (25%, 50%, 75%)
  ctx.strokeStyle = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  for (let q = 1; q <= 3; q++) {
    const x = Math.round((w * q) / 4) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  if (!data) return;

  const { bins } = data;
  const plotH = h - 4;

  const drawCurve = (
    series: Uint32Array,
    maxVal: number,
    fillStyle: string,
    strokeStyle: string,
  ) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < bins; i++) {
      const x = (i / (bins - 1)) * w;
      const norm = Math.min(1, series[i] / maxVal);
      const y = h - norm * plotH;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < bins; i++) {
      const x = (i / (bins - 1)) * w;
      const norm = Math.min(1, series[i] / maxVal);
      const y = h - norm * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };

  if (displayMode === "rgb") {
    drawCurve(
      data.r,
      data.maxRgb,
      "rgba(220, 62, 62, 0.24)",
      "rgba(220, 62, 62, 0.85)",
    );
    drawCurve(
      data.g,
      data.maxRgb,
      "rgba(52, 168, 92, 0.24)",
      "rgba(52, 168, 92, 0.85)",
    );
    drawCurve(
      data.b,
      data.maxRgb,
      "rgba(56, 122, 224, 0.24)",
      "rgba(56, 122, 224, 0.85)",
    );
    // Subtle luminance outline on top
    drawCurve(
      data.luma,
      data.maxLuma,
      "rgba(0,0,0,0)",
      isDark ? "rgba(242,242,242,0.55)" : "rgba(0,0,0,0.45)",
    );
  } else {
    drawCurve(
      data.luma,
      data.maxLuma,
      isDark ? "rgba(242,242,242,0.34)" : "rgba(0,0,0,0.22)",
      isDark ? "rgba(242,242,242,0.9)" : "rgba(0,0,0,0.85)",
    );
  }
}
