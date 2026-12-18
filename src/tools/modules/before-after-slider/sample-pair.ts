/**
 * Procedural Before / After Proofing Sample Pair Generator
 *
 * Generates a pixel-aligned 1200×800 (3:2) studio & landscape reference pair
 * entirely in-browser via HTMLCanvasElement so the proofing workbench works
 * offline and under any micro-frontend `assetBaseUrl` with zero broken images.
 *
 * - Before (A): Flat, slightly cool ungraded Log/RAW-style tonal curve
 * - After  (B): Calibrated editorial film grade with deep blacks, warm highlight
 *   roll-off, accurate skin-tone separation, and neutral 18% gray reference strip
 */

export interface ProofingImageAsset {
  url: string;
  name: string;
  width: number;
  height: number;
  isDefault: boolean;
  /** True when backed by a Blob ObjectURL that must be revoked on replace/unmount. */
  isObjectUrl: boolean;
}

interface PaletteSpec {
  skyStops: [string, string, string, string];
  sunStops: [string, string, string];
  mountain: string;
  foliageTop: string;
  foliageBottom: string;
  groundStops: [string, string, string];
  pillarStops: [string, string, string];
  pillarShadow: string;
  skinSphere: [string, string, string];
  crimsonSphere: [string, string, string];
  cobaltSphere: [string, string, string];
  stripBg: string;
  grays: string[];
  hues: string[];
  gridLine: string;
}

const BEFORE_PALETTE: PaletteSpec = {
  // Flat, lifted-shadow, slightly cool ungraded RAW look
  skyStops: ["#3c5268", "#6f8da3", "#b8bdc2", "#cfd2d4"],
  sunStops: [
    "rgba(232, 236, 240, 0.72)",
    "rgba(216, 224, 230, 0.36)",
    "rgba(205, 214, 222, 0)",
  ],
  mountain: "#4f6466",
  foliageTop: "#607360",
  foliageBottom: "#425046",
  groundStops: ["#7e8286", "#585c60", "#383b3f"],
  pillarStops: ["#45484c", "#8c9094", "#c4c8cc"],
  pillarShadow: "rgba(38, 42, 48, 0.36)",
  skinSphere: ["#dfc9be", "#b89584", "#665148"],
  crimsonSphere: ["#c98b88", "#965858", "#4f3234"],
  cobaltSphere: ["#a6c7d4", "#55829c", "#324457"],
  stripBg: "#2e3134",
  grays: [
    "#303336",
    "#474a4e",
    "#63666a",
    "#808387",
    "#9ea1a5",
    "#bbbec2",
    "#d6d9dc",
  ],
  hues: [
    "#a8605e",
    "#b58059",
    "#b3a15c",
    "#648564",
    "#578f94",
    "#567499",
    "#756496",
    "#996082",
  ],
  gridLine: "rgba(255, 255, 255, 0.08)",
};

const AFTER_PALETTE: PaletteSpec = {
  // Calibrated editorial print grade: crisp contrast, warm golden roll-off, pure neutral grays
  skyStops: ["#153050", "#3e739e", "#c9b39c", "#ecc294"],
  sunStops: [
    "rgba(255, 249, 234, 0.96)",
    "rgba(255, 224, 178, 0.56)",
    "rgba(255, 200, 148, 0)",
  ],
  mountain: "#2c4c48",
  foliageTop: "#496d3f",
  foliageBottom: "#1f301e",
  groundStops: ["#736e68", "#3c3937", "#121212"],
  pillarStops: ["#1b1918", "#8b8277", "#dfd4c6"],
  pillarShadow: "rgba(10, 11, 14, 0.58)",
  skinSphere: ["#f7d5be", "#cb8762", "#3e2115"],
  crimsonSphere: ["#ec7a70", "#aa2924", "#260809"],
  cobaltSphere: ["#bee8f5", "#236f9c", "#0c1b33"],
  stripBg: "#121212",
  grays: [
    "#0f0f0f",
    "#2d2d2d",
    "#525252",
    "#808080",
    "#adadad",
    "#d4d4d4",
    "#f2f2f2",
  ],
  hues: [
    "#cf3832",
    "#de7b2c",
    "#d9b634",
    "#498d45",
    "#2d9a9e",
    "#2b63ab",
    "#6b47ab",
    "#b53e83",
  ],
  gridLine: "rgba(255, 255, 255, 0.12)",
};

function renderScene(
  palette: PaletteSpec,
  width: number,
  height: number,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // 1. Atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  skyGrad.addColorStop(0, palette.skyStops[0]);
  skyGrad.addColorStop(0.45, palette.skyStops[1]);
  skyGrad.addColorStop(0.82, palette.skyStops[2]);
  skyGrad.addColorStop(1, palette.skyStops[3]);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height * 0.62);

  // Soft solar highlight glow
  const sunGrad = ctx.createRadialGradient(
    width * 0.72,
    height * 0.34,
    8,
    width * 0.72,
    height * 0.34,
    width * 0.25,
  );
  sunGrad.addColorStop(0, palette.sunStops[0]);
  sunGrad.addColorStop(0.28, palette.sunStops[1]);
  sunGrad.addColorStop(1, palette.sunStops[2]);
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height * 0.65);

  // 2. Distant mountain silhouette
  ctx.fillStyle = palette.mountain;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.56);
  ctx.lineTo(width * 0.22, height * 0.43);
  ctx.lineTo(width * 0.44, height * 0.52);
  ctx.lineTo(width * 0.68, height * 0.45);
  ctx.lineTo(width, height * 0.55);
  ctx.lineTo(width, height * 0.66);
  ctx.lineTo(0, height * 0.66);
  ctx.closePath();
  ctx.fill();

  // Midground foliage band
  const foliageGrad = ctx.createLinearGradient(
    0,
    height * 0.54,
    0,
    height * 0.74,
  );
  foliageGrad.addColorStop(0, palette.foliageTop);
  foliageGrad.addColorStop(1, palette.foliageBottom);
  ctx.fillStyle = foliageGrad;
  ctx.fillRect(0, height * 0.57, width, height * 0.16);

  // 3. Foreground studio table
  const groundGrad = ctx.createLinearGradient(0, height * 0.7, 0, height);
  groundGrad.addColorStop(0, palette.groundStops[0]);
  groundGrad.addColorStop(0.5, palette.groundStops[1]);
  groundGrad.addColorStop(1, palette.groundStops[2]);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  // Architectural concrete pillar (tests neutral midtones & deep shadows)
  const pillarGrad = ctx.createLinearGradient(width * 0.08, 0, width * 0.27, 0);
  pillarGrad.addColorStop(0, palette.pillarStops[0]);
  pillarGrad.addColorStop(0.55, palette.pillarStops[1]);
  pillarGrad.addColorStop(1, palette.pillarStops[2]);
  ctx.fillStyle = pillarGrad;
  ctx.fillRect(width * 0.08, height * 0.16, width * 0.19, height * 0.62);

  // Fine architectural seam lines on pillar (tests sharpness & 1:1 pixel alignment)
  ctx.strokeStyle = palette.gridLine;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const y = Math.round(height * (0.16 + i * 0.1)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.08, y);
    ctx.lineTo(width * 0.27, y);
    ctx.stroke();
  }

  // Cast shadow
  ctx.fillStyle = palette.pillarShadow;
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.78);
  ctx.lineTo(width * 0.27, height * 0.78);
  ctx.lineTo(width * 0.42, height * 0.85);
  ctx.lineTo(width * 0.04, height * 0.85);
  ctx.closePath();
  ctx.fill();

  // 4. Studio reference spheres (Skin-tone, Crimson, Cobalt)
  const drawSphere = (
    cx: number,
    cy: number,
    r: number,
    stops: [string, string, string],
  ) => {
    const g = ctx.createRadialGradient(
      cx - r * 0.32,
      cy - r * 0.32,
      r * 0.08,
      cx,
      cy,
      r,
    );
    g.addColorStop(0, stops[0]);
    g.addColorStop(0.48, stops[1]);
    g.addColorStop(1, stops[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  drawSphere(width * 0.44, height * 0.59, height * 0.145, palette.skinSphere);
  drawSphere(
    width * 0.61,
    height * 0.63,
    height * 0.105,
    palette.crimsonSphere,
  );
  drawSphere(width * 0.76, height * 0.61, height * 0.12, palette.cobaltSphere);

  // 5. Bottom Calibration Strip (7-step Grayscale + 8-Hue Macbeth-style patches)
  const stripY = height * 0.88;
  const stripH = height * 0.08;
  const marginX = width * 0.06;
  const stripW = width - marginX * 2;

  ctx.fillStyle = palette.stripBg;
  ctx.fillRect(marginX - 4, stripY - 4, stripW + 8, stripH + 8);

  const totalPatches = palette.grays.length + palette.hues.length;
  const patchW = stripW / totalPatches;

  palette.grays.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(marginX + idx * patchW, stripY, patchW + 0.5, stripH);
  });
  palette.hues.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(
      marginX + (palette.grays.length + idx) * patchW,
      stripY,
      patchW + 0.5,
      stripH,
    );
  });

  return canvas.toDataURL("image/png");
}

export function createDefaultSamplePair(
  width = 1200,
  height = 800,
): { before: ProofingImageAsset; after: ProofingImageAsset } {
  return {
    before: {
      url: renderScene(BEFORE_PALETTE, width, height),
      name: "sample-raw-flat.png",
      width,
      height,
      isDefault: true,
      isObjectUrl: false,
    },
    after: {
      url: renderScene(AFTER_PALETTE, width, height),
      name: "sample-editorial-grade.png",
      width,
      height,
      isDefault: true,
      isObjectUrl: false,
    },
  };
}

const SUPPORTED_EXT_RE = /\.(jpe?g|png|webp|avif)$/i;

export function isSupportedCompareImage(file: File): boolean {
  if (file.type && file.type.startsWith("image/")) {
    return true;
  }
  return SUPPORTED_EXT_RE.test(file.name);
}

/**
 * Loads a local image file as an ObjectURL and reads its natural dimensions.
 * Caller owns the returned ObjectURL and must revoke it on replacement/unmount.
 */
export function loadProofingImageFile(file: File): Promise<ProofingImageAsset> {
  return new Promise((resolve, reject) => {
    if (!isSupportedCompareImage(file)) {
      reject(new Error(`Unsupported format: ${file.name}`));
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width > 0 && height > 0) {
        resolve({
          url: objectUrl,
          name: file.name,
          width,
          height,
          isDefault: false,
          isObjectUrl: true,
        });
      } else {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Image has zero dimensions."));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to decode image file."));
    };
    img.src = objectUrl;
  });
}

/** Computes a clean simplified aspect ratio label (e.g. "3:2", "16:9", "4:5", "2.39:1"). */
export function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "—";
  const ratio = width / height;
  const known: [number, string][] = [
    [1, "1:1"],
    [4 / 3, "4:3"],
    [3 / 4, "3:4"],
    [3 / 2, "3:2"],
    [2 / 3, "2:3"],
    [5 / 4, "5:4"],
    [4 / 5, "4:5"],
    [16 / 9, "16:9"],
    [9 / 16, "9:16"],
    [16 / 10, "16:10"],
    [10 / 16, "10:16"],
    [21 / 9, "21:9"],
    [2.39, "2.39:1"],
    [65 / 24, "65:24"],
  ];
  for (const [target, label] of known) {
    if (Math.abs(ratio - target) < 0.015) {
      return label;
    }
  }
  return ratio >= 1 ? `${ratio.toFixed(2)}:1` : `1:${(1 / ratio).toFixed(2)}`;
}
