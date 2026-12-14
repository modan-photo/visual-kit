/**
 * Procedural Zero-Dependency Calibration & Editorial Sample Image Generator
 *
 * Produces a 1200×800 (3:2) studio reference frame containing:
 * - Sky-to-horizon twilight gradient (tests WB, Blue/Aqua HSL, Highlights)
 * - Architectural warm concrete & deep shadow geometry (tests Contrast, Shadows, Color Grading)
 * - Skin-tone & botanical studio spheres/blocks (tests Orange/Red/Green/Yellow HSL & Vibrance)
 * - 7-step neutral grayscale + 6-patch Macbeth-style color reference bar along the lower margin
 */

export function createDefaultSampleImage(
  width = 1200,
  height = 800,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // 1. Atmospheric sky gradient (cool zenith -> warm golden horizon)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  skyGrad.addColorStop(0, "#1d3a5c");
  skyGrad.addColorStop(0.45, "#4f7fa3");
  skyGrad.addColorStop(0.82, "#c6b7a6");
  skyGrad.addColorStop(1, "#e6c39c");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height * 0.62);

  // Soft solar highlight glow (tests highlight recovery & roll-off)
  const sunGrad = ctx.createRadialGradient(
    width * 0.72,
    height * 0.34,
    8,
    width * 0.72,
    height * 0.34,
    width * 0.24,
  );
  sunGrad.addColorStop(0, "rgba(255, 250, 238, 0.96)");
  sunGrad.addColorStop(0.25, "rgba(255, 230, 192, 0.55)");
  sunGrad.addColorStop(1, "rgba(255, 210, 165, 0)");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height * 0.65);

  // 2. Distant mountain / foliage silhouettes (tests Aqua, Green, Dehaze)
  ctx.fillStyle = "#36544f";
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

  // Midground warm foliage band
  const foliageGrad = ctx.createLinearGradient(
    0,
    height * 0.54,
    0,
    height * 0.74,
  );
  foliageGrad.addColorStop(0, "#4e6d44");
  foliageGrad.addColorStop(1, "#2a3b28");
  ctx.fillStyle = foliageGrad;
  ctx.fillRect(0, height * 0.57, width, height * 0.16);

  // 3. Foreground studio concrete table & deep architectural shadow
  const groundGrad = ctx.createLinearGradient(0, height * 0.7, 0, height);
  groundGrad.addColorStop(0, "#75716c");
  groundGrad.addColorStop(0.5, "#42403e");
  groundGrad.addColorStop(1, "#181818");
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  // Architectural warm stone pillar on the left (tests neutral/warm midtones & deep shadows)
  const pillarGrad = ctx.createLinearGradient(width * 0.08, 0, width * 0.27, 0);
  pillarGrad.addColorStop(0, "#232120");
  pillarGrad.addColorStop(0.55, "#8a8279");
  pillarGrad.addColorStop(1, "#d8cfc4");
  ctx.fillStyle = pillarGrad;
  ctx.fillRect(width * 0.08, height * 0.16, width * 0.19, height * 0.62);

  // Cast shadow on table
  ctx.fillStyle = "rgba(12, 13, 16, 0.52)";
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.78);
  ctx.lineTo(width * 0.27, height * 0.78);
  ctx.lineTo(width * 0.42, height * 0.85);
  ctx.lineTo(width * 0.04, height * 0.85);
  ctx.closePath();
  ctx.fill();

  // 4. Portrait skin-tone reference sphere (center-left)
  const drawSphere = (
    cx: number,
    cy: number,
    r: number,
    highlight: string,
    mid: string,
    shadow: string,
  ) => {
    const g = ctx.createRadialGradient(
      cx - r * 0.32,
      cy - r * 0.32,
      r * 0.08,
      cx,
      cy,
      r,
    );
    g.addColorStop(0, highlight);
    g.addColorStop(0.48, mid);
    g.addColorStop(1, shadow);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Warm skin-tone sphere (Orange/Red memory color reference)
  drawSphere(
    width * 0.44,
    height * 0.59,
    height * 0.145,
    "#f4d2bc",
    "#c98a68",
    "#47291c",
  );

  // Crimson ceramic vessel sphere (Red/Magenta reference)
  drawSphere(
    width * 0.61,
    height * 0.63,
    height * 0.105,
    "#e57c73",
    "#a8322d",
    "#2e0d0e",
  );

  // Cobalt / cyan glass sphere (Blue/Aqua/Purple reference)
  drawSphere(
    width * 0.76,
    height * 0.61,
    height * 0.12,
    "#b8e4f0",
    "#2c729c",
    "#101f36",
  );

  // 5. Bottom Calibration Strip (7-step Grayscale + 8-Hue Reference Patches)
  const stripY = height * 0.88;
  const stripH = height * 0.08;
  const marginX = width * 0.06;
  const stripW = width - marginX * 2;

  ctx.fillStyle = "#141414";
  ctx.fillRect(marginX - 4, stripY - 4, stripW + 8, stripH + 8);

  const grays = [
    "#0f0f0f",
    "#2d2d2d",
    "#525252",
    "#808080",
    "#adadad",
    "#d4d4d4",
    "#f2f2f2",
  ];
  const hues = [
    "#c93b36", // red
    "#d97d32", // orange
    "#d4b43a", // yellow
    "#4f8a4b", // green
    "#35989c", // aqua
    "#3366a8", // blue
    "#6c4ca6", // purple
    "#b04484", // magenta
  ];

  const totalPatches = grays.length + hues.length;
  const patchW = stripW / totalPatches;

  grays.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(marginX + idx * patchW, stripY, patchW + 0.5, stripH);
  });
  hues.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(
      marginX + (grays.length + idx) * patchW,
      stripY,
      patchW + 0.5,
      stripH,
    );
  });

  return canvas;
}
