import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import { clamp, kelvinToCssRgb, type WbSimState } from "./wb-optics";

interface LightGuideOverlayProps {
  locale: Locale;
  state: WbSimState;
  aspect: number;
}

function formatLightTag(
  prefix: "A" | "B",
  kelvin: number,
  tint: number,
): string {
  const tStr =
    Math.abs(tint) >= 1 ? ` ${tint > 0 ? "+" : ""}${Math.round(tint)}` : "";
  return `${prefix}: ${Math.round(kelvin)}K${tStr}`;
}

export function LightGuideOverlay({
  locale,
  state,
  aspect,
}: LightGuideOverlayProps) {
  const { blend, lightA, lightB } = state;
  const isNeutral = lightA.strength <= 0 && lightB.strength <= 0;

  if (isNeutral) {
    return (
      <div className="vk-wbs-guide-overlay" aria-hidden="true">
        <span className="vk-wbs-guide-badge vk-wbs-guide-corner-tl font-mono">
          {t(locale, "wbs.guide.singleLight")}
        </span>
      </div>
    );
  }

  const labelA = formatLightTag("A", lightA.kelvin, lightA.tint);
  const labelB = formatLightTag("B", lightB.kelvin, lightB.tint);
  const swatchA = kelvinToCssRgb(lightA.kelvin, lightA.tint);
  const swatchB = kelvinToCssRgb(lightB.kelvin, lightB.tint);

  if (blend.mode === "gradient") {
    const rad = (blend.angle * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const pos = clamp(blend.position, 0, 100) / 100;

    // Point on the split line in normalized [0..100] SVG space
    const px = 50 + (pos - 0.5) * dx * 100;
    const py = 50 + (pos - 0.5) * dy * 100;
    // Perpendicular direction along the split boundary
    const tx = -dy;
    const ty = dx;

    const x1 = px - tx * 160;
    const y1 = py - ty * 160;
    const x2 = px + tx * 160;
    const y2 = py + ty * 160;

    // Label anchors placed on Light A (+dir) and Light B (-dir) sides
    const ax = clamp(px + dx * 24, 14, 86);
    const ay = clamp(py + dy * 24, 12, 88);
    const bx = clamp(px - dx * 24, 14, 86);
    const by = clamp(py - dy * 24, 12, 88);

    return (
      <div className="vk-wbs-guide-overlay" aria-hidden="true">
        <svg
          className="vk-wbs-guide-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="rgba(0, 0, 0, 0.55)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="6 4"
          />
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="rgba(255, 255, 255, 0.92)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="6 4"
          />
        </svg>

        <span
          className="vk-wbs-guide-badge vk-wbs-guide-float font-mono"
          style={{ left: `${ax}%`, top: `${ay}%` }}
        >
          <span
            className="vk-wbs-guide-swatch"
            style={{ backgroundColor: swatchA }}
          />
          {labelA}
        </span>

        <span
          className="vk-wbs-guide-badge vk-wbs-guide-float font-mono"
          style={{ left: `${bx}%`, top: `${by}%` }}
        >
          <span
            className="vk-wbs-guide-swatch"
            style={{ backgroundColor: swatchB }}
          />
          {labelB}
        </span>
      </div>
    );
  }

  if (blend.mode === "radial") {
    const cx = clamp(blend.centerX, 0, 100);
    const cy = clamp(blend.centerY, 0, 100);
    const safeAspect = Math.max(0.25, aspect);
    const radiusNorm =
      (clamp(blend.radius, 10, 100) / 100) *
      0.72 *
      Math.max(1, safeAspect * 0.75);
    const rx = (radiusNorm / safeAspect) * 100;
    const ry = radiusNorm * 100;

    // Place B label away from radial center
    const bx = cx > 50 ? 14 : 86;
    const by = cy > 50 ? 12 : 88;

    return (
      <div className="vk-wbs-guide-overlay" aria-hidden="true">
        <svg
          className="vk-wbs-guide-svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill="none"
            stroke="rgba(0, 0, 0, 0.55)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="6 4"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill="none"
            stroke="rgba(255, 255, 255, 0.92)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="6 4"
          />
          {/* Minimal 1px center crosshair */}
          <line
            x1={cx - 1.6}
            y1={cy}
            x2={cx + 1.6}
            y2={cy}
            stroke="rgba(255, 255, 255, 0.9)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={cx}
            y1={cy - 1.6}
            x2={cx}
            y2={cy + 1.6}
            stroke="rgba(255, 255, 255, 0.9)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <span
          className="vk-wbs-guide-badge vk-wbs-guide-float font-mono"
          style={{
            left: `${clamp(cx, 16, 84)}%`,
            top: `${clamp(cy + 7, 14, 88)}%`,
          }}
        >
          <span
            className="vk-wbs-guide-swatch"
            style={{ backgroundColor: swatchA }}
          />
          {labelA}
        </span>

        <span
          className="vk-wbs-guide-badge vk-wbs-guide-float font-mono"
          style={{ left: `${bx}%`, top: `${by}%` }}
        >
          <span
            className="vk-wbs-guide-swatch"
            style={{ backgroundColor: swatchB }}
          />
          {labelB}
        </span>
      </div>
    );
  }

  // "luma" mode: non-intrusive top-left tonal zone indicator
  return (
    <div className="vk-wbs-guide-overlay" aria-hidden="true">
      <div className="vk-wbs-guide-luma-box font-mono">
        <span className="vk-wbs-guide-luma-item">
          <span
            className="vk-wbs-guide-swatch"
            style={{ backgroundColor: swatchA }}
          />
          {t(locale, "wbs.guide.lumaHi")} · {labelA}
        </span>
        <span className="vk-wbs-guide-luma-sep" />
        <span className="vk-wbs-guide-luma-item">
          <span
            className="vk-wbs-guide-swatch"
            style={{ backgroundColor: swatchB }}
          />
          {t(locale, "wbs.guide.lumaSh")} · {labelB}
        </span>
      </div>
    </div>
  );
}
