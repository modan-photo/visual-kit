/**
 * Lightweight Rec.709 YCbCr Vectorscope Sampler & Renderer
 *
 * Pure TypeScript, zero React dependencies.
 * Samples a rendered <canvas> onto a compact offscreen buffer (<= 160px) and
 * accumulates a colorized Cb/Cr chroma scatter cloud with broadcast graticule:
 * - 6 primary/secondary targets (R, Yl, G, Cy, B, Mg)
 * - Signature 123° I-Line Skin-Tone reference axis
 */

export interface VectorscopeData {
  gridSize: number;
  counts: Uint32Array;
  sumR: Uint32Array;
  sumG: Uint32Array;
  sumB: Uint32Array;
  maxCount: number;
}

const REC709_TARGETS: readonly {
  label: string;
  cb: number;
  cr: number;
  color: string;
}[] = [
  { label: "R", cb: -0.1146, cr: 0.5, color: "#e04848" },
  { label: "Yl", cb: -0.5, cr: 0.0458, color: "#d6b02e" },
  { label: "G", cb: -0.3854, cr: -0.4542, color: "#3aa65c" },
  { label: "Cy", cb: 0.1146, cr: -0.5, color: "#2ea8b8" },
  { label: "B", cb: 0.5, cr: -0.0458, color: "#447be0" },
  { label: "Mg", cb: 0.3854, cr: 0.4542, color: "#c94ca8" },
];

// Broadcast I-Line skin-tone axis (~123° counter-clockwise from +Cb)
const SKIN_LINE_RAD = (123 * Math.PI) / 180;

export class CanvasVectorscopeSampler {
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchCtx: CanvasRenderingContext2D | null = null;

  public sample(
    sourceCanvas: HTMLCanvasElement,
    maxEdge = 160,
    gridSize = 128,
  ): VectorscopeData | null {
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

    const totalCells = gridSize * gridSize;
    const counts = new Uint32Array(totalCells);
    const sumR = new Uint32Array(totalCells);
    const sumG = new Uint32Array(totalCells);
    const sumB = new Uint32Array(totalCells);

    const half = (gridSize - 1) * 0.5;
    const radiusScale = half * 0.88;
    let maxCount = 1;

    for (let i = 0; i < pixels.length; i += 4) {
      const r8 = pixels[i];
      const g8 = pixels[i + 1];
      const b8 = pixels[i + 2];

      const r = r8 / 255;
      const g = g8 / 255;
      const b = b8 / 255;

      // Rec.709 Cb (-0.5..0.5) & Cr (-0.5..0.5)
      const cb = -0.1146 * r - 0.3854 * g + 0.5 * b;
      const cr = 0.5 * r - 0.4542 * g - 0.0458 * b;

      const gx = Math.round(half + cb * 2 * radiusScale);
      const gy = Math.round(half - cr * 2 * radiusScale);
      if (gx < 0 || gx >= gridSize || gy < 0 || gy >= gridSize) continue;

      const idx = gy * gridSize + gx;
      const nextCount = counts[idx] + 1;
      counts[idx] = nextCount;
      sumR[idx] += r8;
      sumG[idx] += g8;
      sumB[idx] += b8;

      // Ignore exact dead-center neutral pileup when scaling max density
      const distCenter = Math.abs(gx - half) + Math.abs(gy - half);
      if (distCenter > 3 && nextCount > maxCount) {
        maxCount = nextCount;
      }
    }

    return {
      gridSize,
      counts,
      sumR,
      sumG,
      sumB,
      maxCount: Math.max(1, maxCount),
    };
  }

  public dispose(): void {
    this.scratchCanvas = null;
    this.scratchCtx = null;
  }
}

export function drawVectorscopeToCanvas(
  canvas: HTMLCanvasElement,
  data: VectorscopeData | null,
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
  const size = Math.min(w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const outerR = size * 0.44;

  ctx.clearRect(0, 0, w, h);

  // Flush with broadsheet --vk-bg-base (light #ffffff) / --vk-bg-surface (dark #1a1a1a)
  ctx.fillStyle = isDark ? "#1a1a1a" : "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Subtle graticule rings
  const ringStroke = isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.13)";
  const axisStroke = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.09)";

  ctx.strokeStyle = ringStroke;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Orthogonal Cb / Cr axes
  ctx.strokeStyle = axisStroke;
  ctx.beginPath();
  ctx.moveTo(cx - outerR, cy);
  ctx.lineTo(cx + outerR, cy);
  ctx.moveTo(cx, cy - outerR);
  ctx.lineTo(cx, cy + outerR);
  ctx.stroke();

  // Signature 123° I-Line (Skin-Tone Reference Line)
  const skinX = cx + Math.cos(SKIN_LINE_RAD) * outerR;
  const skinY = cy - Math.sin(SKIN_LINE_RAD) * outerR;
  ctx.strokeStyle = isDark
    ? "rgba(242, 114, 98, 0.85)"
    : "rgba(204, 62, 48, 0.82)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(skinX, skinY);
  ctx.stroke();

  // Skin-tone axis micro-label
  ctx.fillStyle = isDark ? "#f27262" : "#b82e2e";
  ctx.font = "600 9px ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("SKIN", skinX - 2, skinY + 2);

  // 6 Primary / Secondary Target Boxes (R / Yl / G / Cy / B / Mg)
  ctx.font = "600 9px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const target of REC709_TARGETS) {
    // 75% broadcast target box position inside outer ring
    const tx = cx + target.cb * 2 * outerR * 0.78;
    const ty = cy - target.cr * 2 * outerR * 0.78;
    ctx.strokeStyle = target.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(tx - 3.5, ty - 3.5, 7, 7);

    const lx = cx + target.cb * 2 * outerR * 0.94;
    const ly = cy - target.cr * 2 * outerR * 0.94;
    ctx.fillStyle = isDark ? "rgba(242,242,242,0.72)" : "rgba(0,0,0,0.68)";
    ctx.fillText(target.label, lx, ly);
  }

  // Render colorized chroma scatter density cloud
  if (data) {
    const { gridSize, counts, sumR, sumG, sumB, maxCount } = data;
    const logMax = Math.log1p(maxCount);
    const cellW = (outerR * 2) / (gridSize * 0.88);
    const cellH = cellW;
    const half = (gridSize - 1) * 0.5;
    const scale = outerR / (half * 0.88);

    for (let gy = 0; gy < gridSize; gy++) {
      for (let gx = 0; gx < gridSize; gx++) {
        const idx = gy * gridSize + gx;
        const c = counts[idx];
        if (c === 0) continue;

        const r = Math.round(sumR[idx] / c);
        const g = Math.round(sumG[idx] / c);
        const b = Math.round(sumB[idx] / c);
        const alpha = Math.min(0.95, 0.24 + (Math.log1p(c) / logMax) * 0.72);

        const px = cx + (gx - half) * scale;
        const py = cy + (gy - half) * scale;
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
        ctx.fillRect(px - cellW * 0.5, py - cellH * 0.5, cellW, cellH);
      }
    }
  }
}
