import { useId, useRef, useState } from "react";
import { t } from "@/i18n";
import {
  MAX_CAMERA_HEIGHT_M,
  MIN_CAMERA_HEIGHT_M,
  formatDistanceMeters,
  getSubjectPosturePreset,
  matchCameraPosture,
  type BackgroundBlurResult,
  type CameraPostureId,
  type FramingPerspectiveResult,
  type SubjectPostureId,
} from "./logic";

export type DofViewMode = "scene" | "scale";

export const MIN_FOCUS_M = 0.3;
export const DEFAULT_MAX_FOCUS_M = 100;
const SCALE_CEILINGS_M = [100, 200, 500, 1000, 2000, 5000, 10000] as const;

export function computeMaxFocusScaleM(
  hyperfocalM: number,
  focusDistanceM: number,
): number {
  const needed = Math.max(
    DEFAULT_MAX_FOCUS_M,
    Number.isFinite(hyperfocalM) ? hyperfocalM * 1.35 : DEFAULT_MAX_FOCUS_M,
    Number.isFinite(focusDistanceM) ? focusDistanceM * 1.15 : DEFAULT_MAX_FOCUS_M,
  );
  for (const cap of SCALE_CEILINGS_M) {
    if (needed <= cap) return cap;
  }
  return Math.ceil(needed / 5000) * 5000;
}

export function focusToSlider(
  meters: number,
  maxFocusM: number = DEFAULT_MAX_FOCUS_M,
): number {
  const safeMax = Math.max(DEFAULT_MAX_FOCUS_M, maxFocusM);
  const logMin = Math.log10(MIN_FOCUS_M);
  const logMax = Math.log10(safeMax);
  const clamped = Math.max(MIN_FOCUS_M, Math.min(safeMax, meters));
  return (Math.log10(clamped) - logMin) / (logMax - logMin);
}

export function sliderToFocus(
  norm: number,
  maxFocusM: number = DEFAULT_MAX_FOCUS_M,
): number {
  const safeMax = Math.max(DEFAULT_MAX_FOCUS_M, maxFocusM);
  const logMin = Math.log10(MIN_FOCUS_M);
  const logMax = Math.log10(safeMax);
  const clamped = Math.max(0, Math.min(1, norm));
  const raw = Math.pow(10, logMin + clamped * (logMax - logMin));
  if (raw < 1) return Math.round(raw * 100) / 100;
  if (raw < 10) return Math.round(raw * 10) / 10;
  if (raw < 1000) return Math.round(raw);
  return Math.round(raw / 10) * 10;
}

function getRulerTicks(maxScaleM: number): readonly number[] {
  if (maxScaleM <= 100) return [0.3, 0.5, 1, 2, 5, 10, 20, 50, 100];
  if (maxScaleM <= 200) return [0.3, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];
  if (maxScaleM <= 500) return [0.3, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  if (maxScaleM <= 1000) return [0.3, 1, 3, 10, 30, 100, 300, 1000];
  if (maxScaleM <= 2000) return [0.3, 1, 3, 10, 30, 100, 300, 1000, 2000];
  if (maxScaleM <= 5000) return [0.3, 1, 5, 20, 100, 500, 2000, 5000];
  return [0.3, 1, 5, 20, 100, 500, 2000, maxScaleM];
}

function formatTickLabel(m: number): string {
  if (m >= 1000) {
    const km = m / 1000;
    return Number.isInteger(km) ? `${km}km` : `${km.toFixed(1)}km`;
  }
  return `${m}m`;
}

function buildTiltedFovPolygon(
  lensX: number,
  lensY: number,
  pitchRad: number,
  verticalFovDeg: number,
): string {
  const halfFovRad =
    (Math.max(2, Math.min(130, verticalFovDeg)) * Math.PI) / 360;
  const radius = 920;
  const topAngle = pitchRad + halfFovRad;
  const botAngle = pitchRad - halfFovRad;

  const xTop = lensX + Math.cos(topAngle) * radius;
  const yTop = lensY - Math.sin(topAngle) * radius;
  const xBot = lensX + Math.cos(botAngle) * radius;
  const yBot = lensY - Math.sin(botAngle) * radius;

  // Include a far midpoint along optical axis so wide FoV angles stay convex
  const xMid = lensX + Math.cos(pitchRad) * radius;
  const yMid = lensY - Math.sin(pitchRad) * radius;

  return `${lensX.toFixed(1)},${lensY.toFixed(1)} ${xTop.toFixed(1)},${yTop.toFixed(1)} ${xMid.toFixed(1)},${yMid.toFixed(1)} ${xBot.toFixed(1)},${yBot.toFixed(1)}`;
}

/**
 * Computes two endpoints of a focal plane line perpendicular to the optical axis
 * at angle `pitchRad`, passing through the optical axis at horizontal coordinate `planeX`.
 */
function getTiltedPlaneSegment(
  planeX: number,
  lensX: number,
  lensY: number,
  pitchRad: number,
  halfSpan = 420,
): { ax: number; ay: number; bx: number; by: number } {
  // Optical axis point at horizontal coordinate planeX:
  // clamp tan(pitchRad) slightly for extreme angles so math stays finite
  const tanP = Math.tan(pitchRad);
  const cx = planeX;
  const cy = lensY - (planeX - lensX) * tanP;

  // Unit vector perpendicular to optical axis (cosP, -sinP) is (sinP, cosP)
  const nx = Math.sin(pitchRad);
  const ny = Math.cos(pitchRad);

  return {
    ax: cx - nx * halfSpan,
    ay: cy - ny * halfSpan,
    bx: cx + nx * halfSpan,
    by: cy + ny * halfSpan,
  };
}

/* -------------------------------------------------------------------------- */
/* Minimalist Geometric Photographer Silhouettes (1px Ink Broadsheet Style)   */
/* -------------------------------------------------------------------------- */

function PhotographerFigure({
  posture,
  lensX,
  lensY,
  groundY,
  pitchDeg,
}: {
  posture: CameraPostureId;
  lensX: number;
  lensY: number;
  groundY: number;
  pitchDeg: number;
}) {
  const camX = lensX - 18;
  const camY = lensY - 6;

  return (
    <g>
      {posture === "low" && (
        <g>
          {/* Low prone / kneeling-low silhouette */}
          <circle
            cx={camX - 9}
            cy={Math.min(groundY - 12, lensY - 2)}
            r="6.5"
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <path
            d={`M ${camX - 38} ${groundY} L ${camX - 16} ${Math.min(groundY - 8, lensY + 4)} L ${camX - 6} ${Math.min(groundY - 4, lensY + 8)} L ${camX - 24} ${groundY} Z`}
            fill="var(--vk-bg-featured)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
            strokeLinejoin="miter"
          />
          {/* Support arm */}
          <path
            d={`M ${camX - 8} ${Math.min(groundY - 4, lensY + 7)} L ${camX + 2} ${lensY + 5}`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
        </g>
      )}

      {posture === "crouch" && (
        <g>
          {/* Crouching / kneeling silhouette */}
          <circle
            cx={camX - 10}
            cy={lensY - 5}
            r="7"
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <path
            d={`M ${camX - 19} ${lensY + 5} L ${camX - 4} ${lensY + 5} L ${camX - 8} ${lensY + 34} L ${camX - 24} ${lensY + 34} Z`}
            fill="var(--vk-bg-featured)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          {/* Bent crouching legs */}
          <polyline
            points={`${camX - 19},${lensY + 34} ${camX - 26},${Math.min(groundY - 6, lensY + 48)} ${camX - 16},${groundY}`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <polyline
            points={`${camX - 10},${lensY + 34} ${camX + 1},${Math.min(groundY - 12, lensY + 42)} ${camX - 2},${groundY}`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          {/* Arm to camera */}
          <path
            d={`M ${camX - 5} ${lensY + 10} L ${camX + 4} ${lensY + 4}`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
        </g>
      )}

      {posture === "stand" && (
        <g>
          {/* Standing silhouette */}
          <circle
            cx={camX - 12}
            cy={lensY - 6}
            r="7.2"
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <path
            d={`M ${camX - 20} ${lensY + 4} L ${camX - 5} ${lensY + 4} L ${camX - 2} ${lensY + 38} L ${camX - 23} ${lensY + 38} Z`}
            fill="var(--vk-bg-featured)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <path
            d={`M ${camX - 6} ${lensY + 9} L ${camX + 4} ${lensY + 6}`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <line
            x1={camX - 16}
            y1={lensY + 38}
            x2={camX - 21}
            y2={groundY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <line
            x1={camX - 9}
            y1={lensY + 38}
            x2={camX - 4}
            y2={groundY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
        </g>
      )}

      {posture === "high" && (
        <g>
          {/* High-angle overhead / raised-arm silhouette */}
          <circle
            cx={camX - 14}
            cy={Math.min(groundY - 78, lensY + 20)}
            r="7"
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <path
            d={`M ${camX - 22} ${Math.min(groundY - 68, lensY + 30)} L ${camX - 7} ${Math.min(groundY - 68, lensY + 30)} L ${camX - 5} ${Math.min(groundY - 34, lensY + 64)} L ${camX - 24} ${Math.min(groundY - 34, lensY + 64)} Z`}
            fill="var(--vk-bg-featured)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          {/* Raised arms holding camera high */}
          <polyline
            points={`${camX - 8},${Math.min(groundY - 64, lensY + 34)} ${camX - 1},${lensY + 12} ${camX + 4},${lensY + 5}`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.25"
          />
          <line
            x1={camX - 18}
            y1={Math.min(groundY - 34, lensY + 64)}
            x2={camX - 22}
            y2={groundY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <line
            x1={camX - 11}
            y1={Math.min(groundY - 34, lensY + 64)}
            x2={camX - 6}
            y2={groundY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
        </g>
      )}

      {/* Rotatable Camera Body & Lens Barrel anchored at (lensX, lensY) */}
      <g transform={`rotate(${(-pitchDeg).toFixed(1)} ${lensX} ${lensY})`}>
        <rect
          x={camX}
          y={camY}
          width="14"
          height="12"
          fill="var(--vk-bg-base)"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <rect
          x={camX + 3}
          y={camY - 3.5}
          width="6.5"
          height="3.5"
          fill="var(--vk-text-primary)"
        />
        <rect
          x={camX + 14}
          y={camY + 2}
          width="7"
          height="8"
          fill="var(--vk-text-primary)"
        />
      </g>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* Minimalist Geometric Subject Silhouettes (Stand / Sit / Crouch)            */
/* -------------------------------------------------------------------------- */

function SubjectFigure({
  posture,
  totalPxHeight,
  aimPxHeight,
}: {
  posture: SubjectPostureId;
  totalPxHeight: number;
  aimPxHeight: number;
}) {
  const headR = 6.8;
  const headCy = -(totalPxHeight - headR);

  return (
    <g>
      {posture === "stand" && (
        <>
          <circle
            cx="0"
            cy={headCy}
            r={headR}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <path
            d={`M -9 ${headCy + headR + 3} L 9 ${headCy + headR + 3} L 11 ${-totalPxHeight * 0.42} L -11 ${-totalPxHeight * 0.42} Z`}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
            strokeLinejoin="miter"
          />
          <line
            x1="-4.5"
            y1={-totalPxHeight * 0.42}
            x2="-5.5"
            y2="0"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.5"
          />
          <line
            x1="4.5"
            y1={-totalPxHeight * 0.42}
            x2="5.5"
            y2="0"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.5"
          />
        </>
      )}

      {posture === "sit" && (
        <>
          {/* Minimalist geometric stool / seat */}
          <line
            x1="-12"
            y1={-totalPxHeight * 0.34}
            x2="12"
            y2={-totalPxHeight * 0.34}
            stroke="var(--vk-text-secondary)"
            strokeWidth="1.2"
          />
          <line
            x1="-8"
            y1={-totalPxHeight * 0.34}
            x2="-9"
            y2="0"
            stroke="var(--vk-text-secondary)"
            strokeWidth="1.1"
          />
          <line
            x1="8"
            y1={-totalPxHeight * 0.34}
            x2="9"
            y2="0"
            stroke="var(--vk-text-secondary)"
            strokeWidth="1.1"
          />
          {/* Seated figure facing left toward camera */}
          <circle
            cx="2"
            cy={headCy}
            r={headR}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <path
            d={`M -6 ${headCy + headR + 3} L 10 ${headCy + headR + 3} L 10 ${-totalPxHeight * 0.35} L -6 ${-totalPxHeight * 0.35} Z`}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          {/* Bent knees & lower legs */}
          <polyline
            points={`-5,${-totalPxHeight * 0.35} -16,${-totalPxHeight * 0.31} -15,0`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.5"
          />
        </>
      )}

      {posture === "crouch" && (
        <>
          {/* Crouching figure */}
          <circle
            cx="-2"
            cy={headCy}
            r={headR}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <path
            d={`M -10 ${headCy + headR + 2} L 8 ${headCy + headR + 2} L 11 ${-totalPxHeight * 0.34} L -7 ${-totalPxHeight * 0.34} Z`}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.35"
          />
          <polyline
            points={`-5,${-totalPxHeight * 0.34} -14,${-totalPxHeight * 0.22} -6,0`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.5"
          />
          <polyline
            points={`6,${-totalPxHeight * 0.34} 13,${-totalPxHeight * 0.16} 5,0`}
            fill="none"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.5"
          />
        </>
      )}

      {/* Eye / Aim Target Benchmark Dot */}
      <circle
        cx="0"
        cy={-aimPxHeight}
        r="2.6"
        fill="var(--vk-accent-illustration)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1"
      />

      {/* Base foot anchor dot */}
      <circle
        cx="0"
        cy="0"
        r="2.5"
        fill="var(--vk-accent-signal)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.1"
      />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/* Mini Viewfinder SVG (Framing & Horizon Preview)                            */
/* -------------------------------------------------------------------------- */

export function MiniViewfinderSvg({
  aspectRatio,
  framing,
  subjectPosture,
  showFgRef = true,
  bgBlurNorm = 0,
  fgBlurNorm = 0,
  locale,
}: {
  aspectRatio: number;
  framing: FramingPerspectiveResult;
  subjectPosture: SubjectPostureId;
  showFgRef?: boolean;
  /** Physical background blur-disc diameter normalized to sensor height (0..0.45). */
  bgBlurNorm?: number;
  /** Physical foreground blur-disc diameter normalized to sensor height (0..0.45). */
  fgBlurNorm?: number;
  locale: string;
}) {
  const uid = useId().replace(/:/g, "");
  const clipId = `vk-vf-clip-${uid}`;
  const bgBlurId = `vk-vf-bg-blur-${uid}`;
  const fgBlurId = `vk-vf-fg-blur-${uid}`;

  const frameW = 108;
  const safeAspect = Math.max(1.1, Math.min(2.4, aspectRatio));
  const frameH = Math.round(frameW / safeAspect);
  const pad = 6;
  const vbW = frameW + pad * 2;
  const vbH = frameH + pad * 2;

  const horizonY = pad + framing.horizonNormY * frameH;
  const subjTopY = pad + framing.subjectTopNormY * frameH;
  const subjBotY = pad + framing.subjectBottomNormY * frameH;
  const subjH = Math.max(4, subjBotY - subjTopY);
  const cx = pad + frameW / 2;

  // Sensor-normalized blur discs converted into viewfinder SVG pixels
  const bgBlurPx = Math.min(24, bgBlurNorm * frameH);
  const fgBlurPx = Math.min(18, fgBlurNorm * frameH);
  const bgStdDev = bgBlurPx > 0.35 ? bgBlurPx / 2.6 : 0;
  const fgStdDev = fgBlurPx > 0.35 ? fgBlurPx / 2.6 : 0;

  // Editorial Signal Yellow point-light bokeh discs (radius scales with optical blur)
  const bokehRadius = Math.max(1.1, Math.min(11, bgBlurPx * 0.48));
  const bokehOpacity = Math.max(0.2, Math.min(0.85, (1.8 / bokehRadius) * 1.15));
  const bokehPoints = [
    { x: pad + frameW * 0.16, y: horizonY - frameH * 0.18 },
    { x: pad + frameW * 0.32, y: horizonY - frameH * 0.11 },
    { x: pad + frameW * 0.68, y: horizonY - frameH * 0.16 },
    { x: pad + frameW * 0.84, y: horizonY - frameH * 0.09 },
  ];

  // Proportional geometric silhouette inside viewfinder
  const headR = Math.max(1.5, Math.min(subjH * 0.11, 14));
  const headCy = subjTopY + headR;
  const shoulderW = Math.max(
    2.5,
    subjH * (subjectPosture === "stand" ? 0.14 : 0.18),
  );
  const torsoBotY =
    subjTopY + subjH * (subjectPosture === "stand" ? 0.56 : 0.68);

  // AF bracket box around subject head/upper torso
  const afW = Math.max(10, Math.min(frameW * 0.65, shoulderW * 2.6));
  const afH = Math.max(10, Math.min(frameH * 0.5, subjH * 0.36));
  const afX = cx - afW / 2;
  const afY = Math.max(pad + 2, Math.min(pad + frameH - afH - 2, subjTopY - 2));

  return (
    <svg
      className="vk-edc-vf-svg"
      viewBox={`0 0 ${vbW} ${vbH}`}
      role="img"
      aria-label={t(locale, "edc.dof.viewfinderAria")}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={pad} y={pad} width={frameW} height={frameH} />
        </clipPath>
        {bgStdDev > 0 && (
          <filter
            id={bgBlurId}
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
          >
            <feGaussianBlur stdDeviation={bgStdDev.toFixed(2)} />
          </filter>
        )}
        {fgStdDev > 0 && (
          <filter
            id={fgBlurId}
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
          >
            <feGaussianBlur stdDeviation={fgStdDev.toFixed(2)} />
          </filter>
        )}
      </defs>

      {/* Frame background */}
      <rect
        x={pad}
        y={pad}
        width={frameW}
        height={frameH}
        fill="var(--vk-bg-surface)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.2"
      />

      <g clipPath={`url(#${clipId})`}>
        {/* Subtle ground tint below horizon */}
        <rect
          x={pad}
          y={horizonY}
          width={frameW}
          height={Math.max(0, pad + frameH - horizonY + 80)}
          fill="var(--vk-bg-featured)"
        />

        {/* Background Skyline Layer (dynamically blurred by bgBlurNorm) */}
        <g
          filter={bgStdDev > 0 ? `url(#${bgBlurId})` : undefined}
          opacity={bgStdDev > 0 ? 0.65 : 0.85}
        >
          <rect
            x={pad + 8}
            y={horizonY - 18}
            width="12"
            height="18"
            fill="var(--vk-border-default)"
            stroke="var(--vk-text-secondary)"
            strokeWidth="0.7"
          />
          <polygon
            points={`${pad + 27},${horizonY - 15} ${pad + 21},${horizonY} ${pad + 33},${horizonY}`}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-secondary)"
            strokeWidth="0.7"
          />
          <rect
            x={pad + frameW - 28}
            y={horizonY - 22}
            width="14"
            height="22"
            fill="var(--vk-border-default)"
            stroke="var(--vk-text-secondary)"
            strokeWidth="0.7"
          />
          <polygon
            points={`${pad + frameW - 9},${horizonY - 13} ${pad + frameW - 14},${horizonY} ${pad + frameW - 4},${horizonY}`}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-secondary)"
            strokeWidth="0.7"
          />
        </g>

        {/* Optical Background Bokeh Discs (Signal Yellow, radius grows with blur disc) */}
        <g>
          {bokehPoints.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={bokehRadius}
              fill="var(--vk-accent-signal)"
              fillOpacity={bokehOpacity}
              stroke="var(--vk-accent-signal)"
              strokeOpacity={Math.min(0.9, bokehOpacity + 0.15)}
              strokeWidth="0.5"
            />
          ))}
        </g>

        {/* Rule of thirds hairlines */}
        <line
          x1={pad + frameW / 3}
          y1={pad}
          x2={pad + frameW / 3}
          y2={pad + frameH}
          stroke="var(--vk-border-default)"
          strokeWidth="0.55"
        />
        <line
          x1={pad + (frameW * 2) / 3}
          y1={pad}
          x2={pad + (frameW * 2) / 3}
          y2={pad + frameH}
          stroke="var(--vk-border-default)"
          strokeWidth="0.55"
        />
        <line
          x1={pad}
          y1={pad + frameH / 3}
          x2={pad + frameW}
          y2={pad + frameH / 3}
          stroke="var(--vk-border-default)"
          strokeWidth="0.55"
        />
        <line
          x1={pad}
          y1={pad + (frameH * 2) / 3}
          x2={pad + frameW}
          y2={pad + (frameH * 2) / 3}
          stroke="var(--vk-border-default)"
          strokeWidth="0.55"
        />

        {/* Horizon line (Desk Blue editorial auxiliary) */}
        <line
          x1={pad}
          y1={horizonY}
          x2={pad + frameW}
          y2={horizonY}
          stroke="var(--vk-accent-illustration)"
          strokeWidth="1.15"
          strokeDasharray="3 2"
        />

        {/* Subject framing silhouette (always sharp on focus plane) */}
        <g>
          <circle
            cx={cx}
            cy={headCy}
            r={headR}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.15"
          />
          <path
            d={`M ${cx - shoulderW} ${headCy + headR + 1} L ${cx + shoulderW} ${headCy + headR + 1} L ${cx + shoulderW * 1.15} ${torsoBotY} L ${cx - shoulderW * 1.15} ${torsoBotY} Z`}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.15"
          />
          <line
            x1={cx - shoulderW * 0.45}
            y1={torsoBotY}
            x2={cx - shoulderW * 0.55}
            y2={subjBotY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.2"
          />
          <line
            x1={cx + shoulderW * 0.45}
            y1={torsoBotY}
            x2={cx + shoulderW * 0.55}
            y2={subjBotY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.2"
          />
        </g>

        {/* Foreground Frame-Edge Reference (blurred when closer than Dn) */}
        {showFgRef && (
          <g
            filter={fgStdDev > 0 ? `url(#${fgBlurId})` : undefined}
            opacity={fgStdDev > 0 ? 0.55 : 0.78}
          >
            <path
              d={`M ${pad - 2} ${pad + frameH * 0.76} L ${pad + 13} ${pad + frameH * 0.68} L ${pad + 10} ${pad + frameH + 2} L ${pad - 2} ${pad + frameH + 2} Z`}
              fill="var(--vk-text-primary)"
            />
          </g>
        )}

        {/* AF Focus Corner Brackets (Signal Yellow) */}
        <g stroke="var(--vk-accent-signal)" strokeWidth="1.1" fill="none">
          <polyline points={`${afX},${afY + 3.5} ${afX},${afY} ${afX + 3.5},${afY}`} />
          <polyline
            points={`${afX + afW - 3.5},${afY} ${afX + afW},${afY} ${afX + afW},${afY + 3.5}`}
          />
          <polyline
            points={`${afX},${afY + afH - 3.5} ${afX},${afY + afH} ${afX + 3.5},${afY + afH}`}
          />
          <polyline
            points={`${afX + afW - 3.5},${afY + afH} ${afX + afW},${afY + afH} ${afX + afW},${afY + afH - 3.5}`}
          />
        </g>
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Interactive DoF Scene / Scale SVG Canvas                              */
/* -------------------------------------------------------------------------- */

export interface DofSceneCanvasProps {
  viewMode: DofViewMode;
  maxScaleM: number;
  /** Horizontal ground distance from camera to subject (m). */
  groundDistanceM: number;
  /** Effective optical focus distance (slant distance when autoAim is ON). */
  effectiveFocusDistanceM: number;
  nearLimitM: number;
  farLimitM: number;
  hyperfocalM: number;
  isInfinite: boolean;
  frontPercent: number;
  rearPercent: number;
  fovVerticalDeg: number;
  focalLengthMm: number;
  aperture: number;
  cameraHeightM: number;
  subjectPosture: SubjectPostureId;
  pitchDeg: number;
  autoAim: boolean;
  showFgRef: boolean;
  fgDistanceM: number;
  fgBlur: BackgroundBlurResult;
  showBgRef: boolean;
  bgDistanceM: number;
  bgBlur: BackgroundBlurResult;
  locale: string;
  onChangeGroundDistance: (meters: number) => void;
  onChangeCameraHeight: (heightM: number) => void;
  onChangeFgDistance: (meters: number) => void;
  onChangeBgDistance: (meters: number) => void;
  onSnapHyperfocal: () => void;
}

type DragTarget = "subject" | "bg" | "fg" | "camera" | null;

export default function DofSceneCanvas({
  viewMode,
  maxScaleM,
  groundDistanceM,
  effectiveFocusDistanceM,
  nearLimitM,
  farLimitM,
  hyperfocalM,
  isInfinite,
  frontPercent,
  rearPercent,
  fovVerticalDeg,
  focalLengthMm,
  aperture,
  cameraHeightM,
  subjectPosture,
  pitchDeg,
  autoAim,
  showFgRef,
  fgDistanceM,
  fgBlur,
  showBgRef,
  bgDistanceM,
  bgBlur,
  locale,
  onChangeGroundDistance,
  onChangeCameraHeight,
  onChangeFgDistance,
  onChangeBgDistance,
  onSnapHyperfocal,
}: DofSceneCanvasProps) {
  const uid = useId().replace(/:/g, "");
  const blurFilterId = `vk-dof-bg-blur-${uid}`;
  const fgBlurFilterId = `vk-dof-fg-blur-${uid}`;
  const sceneClipId = `vk-dof-scene-clip-${uid}`;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);

  const vbW = 600;
  const vbH = viewMode === "scene" ? 280 : 150;
  const axisStart = 84;
  const axisEnd = 568;
  const axisW = axisEnd - axisStart;

  const sceneTop = 36;
  const groundY = 204;
  const rulerY = viewMode === "scene" ? 226 : 84;
  const lensX = 76;

  // Vertical height scale: 0m -> groundY (204), 2.6m -> sceneTop + 16 (52)
  const heightTopY = sceneTop + 16;
  const pxPerMeterY = (groundY - heightTopY) / MAX_CAMERA_HEIGHT_M;
  const heightToY = (hM: number) =>
    groundY - Math.max(0, Math.min(MAX_CAMERA_HEIGHT_M, hM)) * pxPerMeterY;
  const yToHeight = (svgY: number) => {
    const raw = (groundY - svgY) / pxPerMeterY;
    const clamped = Math.max(
      MIN_CAMERA_HEIGHT_M,
      Math.min(MAX_CAMERA_HEIGHT_M, raw),
    );
    return Math.round(clamped * 20) / 20; // 0.05m steps
  };

  const lensY = heightToY(cameraHeightM);
  const camPosture = matchCameraPosture(cameraHeightM);
  const subjPreset = getSubjectPosturePreset(subjectPosture);
  const subjTotalPx = subjPreset.heightM * pxPerMeterY;
  const subjAimPx = subjPreset.aimHeightM * pxPerMeterY;
  const subjAimY = groundY - subjAimPx;

  const safeMaxScaleM = Math.max(DEFAULT_MAX_FOCUS_M, maxScaleM);
  const rulerTicks = getRulerTicks(safeMaxScaleM);

  const toX = (meters: number): number => {
    if (!Number.isFinite(meters)) return axisEnd;
    return axisStart + focusToSlider(meters, safeMaxScaleM) * axisW;
  };

  const clientToSvgPoint = (
    clientX: number,
    clientY: number,
  ): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: axisStart, y: lensY };
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const mapped = pt.matrixTransform(ctm.inverse());
      return { x: mapped.x, y: mapped.y };
    }
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(rect.width, 1)) * vbW,
      y: ((clientY - rect.top) / Math.max(rect.height, 1)) * vbH,
    };
  };

  const clientXToMeters = (clientX: number): number => {
    const { x } = clientToSvgPoint(clientX, 0);
    const norm = Math.max(0, Math.min(1, (x - axisStart) / axisW));
    return sliderToFocus(norm, safeMaxScaleM);
  };

  const maxAllowedFgM = Math.max(
    0.15,
    Math.round((groundDistanceM - 0.05) * 100) / 100,
  );
  const clampFgMeters = (m: number) =>
    Math.max(0.15, Math.min(maxAllowedFgM, Math.round(m * 100) / 100));

  const handlePointerDown = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<SVGGElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragTarget(target);
    if (target === "camera") {
      const { y } = clientToSvgPoint(e.clientX, e.clientY);
      onChangeCameraHeight(yToHeight(y));
    } else if (target === "subject") {
      onChangeGroundDistance(clientXToMeters(e.clientX));
    } else if (target === "fg") {
      onChangeFgDistance(clampFgMeters(clientXToMeters(e.clientX)));
    } else {
      onChangeBgDistance(Math.max(groundDistanceM, clientXToMeters(e.clientX)));
    }
  };

  const handlePointerMove = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<SVGGElement>,
  ) => {
    if (dragTarget !== target) return;
    e.preventDefault();
    if (target === "camera") {
      const { y } = clientToSvgPoint(e.clientX, e.clientY);
      onChangeCameraHeight(yToHeight(y));
    } else if (target === "subject") {
      onChangeGroundDistance(clientXToMeters(e.clientX));
    } else if (target === "fg") {
      onChangeFgDistance(clampFgMeters(clientXToMeters(e.clientX)));
    } else {
      onChangeBgDistance(Math.max(groundDistanceM, clientXToMeters(e.clientX)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (dragTarget !== null) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDragTarget(null);
    }
  };

  const handleCameraKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.2 : 0.05;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      onChangeCameraHeight(
        Math.min(
          MAX_CAMERA_HEIGHT_M,
          Math.round((cameraHeightM + step) * 20) / 20,
        ),
      );
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      onChangeCameraHeight(
        Math.max(
          MIN_CAMERA_HEIGHT_M,
          Math.round((cameraHeightM - step) * 20) / 20,
        ),
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeCameraHeight(MIN_CAMERA_HEIGHT_M);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeCameraHeight(MAX_CAMERA_HEIGHT_M);
    }
  };

  const handleSubjectKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.06 : 0.015;
    const curNorm = focusToSlider(groundDistanceM, safeMaxScaleM);
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChangeGroundDistance(
        sliderToFocus(Math.min(1, curNorm + step), safeMaxScaleM),
      );
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChangeGroundDistance(
        sliderToFocus(Math.max(0, curNorm - step), safeMaxScaleM),
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeGroundDistance(MIN_FOCUS_M);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeGroundDistance(safeMaxScaleM);
    }
  };

  const handleFgKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.05 : 0.015;
    const effectiveFg = clampFgMeters(fgDistanceM);
    const curNorm = focusToSlider(Math.max(MIN_FOCUS_M, effectiveFg), safeMaxScaleM);
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      if (effectiveFg < MIN_FOCUS_M) {
        onChangeFgDistance(clampFgMeters(effectiveFg + (e.shiftKey ? 0.1 : 0.03)));
      } else {
        onChangeFgDistance(
          clampFgMeters(sliderToFocus(Math.min(1, curNorm + step), safeMaxScaleM)),
        );
      }
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      if (effectiveFg <= MIN_FOCUS_M) {
        onChangeFgDistance(clampFgMeters(effectiveFg - (e.shiftKey ? 0.1 : 0.03)));
      } else {
        onChangeFgDistance(
          clampFgMeters(sliderToFocus(Math.max(0, curNorm - step), safeMaxScaleM)),
        );
      }
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeFgDistance(0.15);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeFgDistance(maxAllowedFgM);
    }
  };

  const handleBgKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.06 : 0.015;
    const effectiveBg = Math.max(groundDistanceM, bgDistanceM);
    const curNorm = focusToSlider(effectiveBg, safeMaxScaleM);
    const minNorm = focusToSlider(groundDistanceM, safeMaxScaleM);
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChangeBgDistance(
        sliderToFocus(Math.min(1, curNorm + step), safeMaxScaleM),
      );
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChangeBgDistance(
        Math.max(
          groundDistanceM,
          sliderToFocus(Math.max(minNorm, curNorm - step), safeMaxScaleM),
        ),
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeBgDistance(groundDistanceM);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeBgDistance(safeMaxScaleM);
    }
  };

  // Horizontal positions along the log ruler
  const xNear = toX(nearLimitM);
  const xFocus = toX(groundDistanceM);
  const xFar = isInfinite ? axisEnd : toX(farLimitM);
  const hyperInView = hyperfocalM <= safeMaxScaleM;
  const xHyper = hyperInView ? toX(hyperfocalM) : axisEnd;
  const effectiveFgM = clampFgMeters(fgDistanceM);
  const xFg = toX(Math.max(MIN_FOCUS_M, effectiveFgM));
  const effectiveBgM = Math.max(groundDistanceM, bgDistanceM);
  const xBg = toX(effectiveBgM);

  const frontW = Math.max(0, xFocus - xNear);
  const rearW = Math.max(0, xFar - xFocus);

  // Visual pitch angle in SVG screen space:
  // When Auto-Aim is ON, aim directly through subject's eye/aim point on the log axis;
  // when manual, follow the user's exact pitchDeg slider.
  const visualPitchRad = autoAim
    ? Math.atan2(lensY - subjAimY, Math.max(24, xFocus - lensX))
    : (pitchDeg * Math.PI) / 180;
  const visualPitchDeg = (visualPitchRad * 180) / Math.PI;

  // Tilted FoV cone & tilted DoF planes (strictly perpendicular to optical axis)
  const fovPolyPoints =
    viewMode === "scene"
      ? buildTiltedFovPolygon(lensX, lensY, visualPitchRad, fovVerticalDeg)
      : "";

  const nearSeg = getTiltedPlaneSegment(xNear, lensX, lensY, visualPitchRad);
  const focusSeg = getTiltedPlaneSegment(xFocus, lensX, lensY, visualPitchRad);
  const farSeg = getTiltedPlaneSegment(
    isInfinite ? axisEnd + 240 : xFar,
    lensX,
    lensY,
    visualPitchRad,
  );

  const tiltedZonePoints = `${nearSeg.ax.toFixed(1)},${nearSeg.ay.toFixed(1)} ${farSeg.ax.toFixed(1)},${farSeg.ay.toFixed(1)} ${farSeg.bx.toFixed(1)},${farSeg.by.toFixed(1)} ${nearSeg.bx.toFixed(1)},${nearSeg.by.toFixed(1)}`;

  // Optical axis far endpoint
  const axisRayEndX = lensX + Math.cos(visualPitchRad) * 900;
  const axisRayEndY = lensY - Math.sin(visualPitchRad) * 900;

  // Anti-overlap label positioning for Dn / Df
  const minDnDfGap = 92;
  let dnLabelX = Math.max(axisStart + 32, Math.min(axisEnd - 32, xNear));
  let dfLabelX = Math.max(axisStart + 32, Math.min(axisEnd - 32, xFar));
  if (!isInfinite && dfLabelX - dnLabelX < minDnDfGap) {
    const mid = (dnLabelX + dfLabelX) / 2;
    dnLabelX = Math.max(axisStart + 32, mid - minDnDfGap / 2);
    dfLabelX = Math.min(axisEnd - 32, dnLabelX + minDnDfGap);
    dnLabelX = Math.max(axisStart + 32, dfLabelX - minDnDfGap);
  }

  // Anti-overlap for top row: Subject s pill vs Hyperfocal H button
  const sPillHalfW = 48;
  const sLabelX = Math.max(
    axisStart + sPillHalfW,
    Math.min(axisEnd - sPillHalfW, xFocus),
  );

  const hPillW = hyperInView ? 78 : 88;
  let hLabelX = hyperInView
    ? Math.max(axisStart + hPillW / 2, Math.min(axisEnd - hPillW / 2, xHyper))
    : axisEnd - hPillW / 2;

  if (Math.abs(hLabelX - sLabelX) < sPillHalfW + hPillW / 2 + 8) {
    const tryRight = sLabelX + sPillHalfW + hPillW / 2 + 8;
    const tryLeft = sLabelX - sPillHalfW - hPillW / 2 - 8;
    if (tryRight <= axisEnd - hPillW / 2 + 12) {
      hLabelX = Math.min(axisEnd - hPillW / 2 + 10, tryRight);
    } else if (tryLeft >= axisStart + hPillW / 2) {
      hLabelX = tryLeft;
    }
  }

  const bgLabelX = Math.max(axisStart + 34, Math.min(axisEnd - 34, xBg));
  let fgLabelX = Math.max(axisStart + 32, Math.min(axisEnd - 32, xFg));
  if (showFgRef && showBgRef && Math.abs(bgLabelX - fgLabelX) < 68) {
    fgLabelX = Math.max(axisStart + 32, bgLabelX - 68);
  }

  const bgOpacity =
    bgBlur.level === "sharp" ? 1 : bgBlur.level === "mild" ? 0.76 : 0.56;
  const fgOpacity =
    fgBlur.level === "sharp" ? 1 : fgBlur.level === "mild" ? 0.76 : 0.56;

  return (
    <svg
      ref={svgRef}
      className="vk-edc-dof-svg"
      data-dragging={dragTarget ?? "none"}
      viewBox={`0 0 ${vbW} ${vbH}`}
      role="group"
      aria-label={
        viewMode === "scene"
          ? t(locale, "edc.svg.dofSceneLabel")
          : t(locale, "edc.svg.dofRulerLabel")
      }
    >
      <defs>
        {bgBlur.svgBlurStdDev > 0 && (
          <filter
            id={blurFilterId}
            x="-35%"
            y="-20%"
            width="170%"
            height="140%"
          >
            <feGaussianBlur stdDeviation={bgBlur.svgBlurStdDev.toFixed(2)} />
          </filter>
        )}
        {fgBlur.svgBlurStdDev > 0 && (
          <filter
            id={fgBlurFilterId}
            x="-35%"
            y="-25%"
            width="170%"
            height="150%"
          >
            <feGaussianBlur stdDeviation={fgBlur.svgBlurStdDev.toFixed(2)} />
          </filter>
        )}
        <clipPath id={sceneClipId}>
          <rect
            x={axisStart}
            y={sceneTop}
            width={axisW}
            height={groundY - sceneTop}
          />
        </clipPath>
      </defs>

      {/* ================================================================== */}
      {/* SCENE SIDE-VIEW LAYER (only in "scene" mode)                       */}
      {/* ================================================================== */}
      {viewMode === "scene" && (
        <g>
          {/* Scene frame background */}
          <rect
            x={axisStart}
            y={sceneTop}
            width={axisW}
            height={groundY - sceneTop}
            fill="var(--vk-bg-surface)"
            stroke="var(--vk-border-default)"
            strokeWidth="1"
          />

          {/* Subtle vertical distance gridlines */}
          {rulerTicks.map((tick) => {
            const tx = toX(tick);
            return (
              <line
                key={`grid-${tick}`}
                x1={tx}
                y1={sceneTop}
                x2={tx}
                y2={groundY}
                stroke="var(--vk-border-default)"
                strokeWidth="0.75"
                strokeDasharray="2 3"
              />
            );
          })}

          {/* Clipped Optical Geometry: Tilted FoV Cone, Optical Axis & Tilted DoF Band */}
          <g clipPath={`url(#${sceneClipId})`}>
            {/* Tilted Vertical FoV Cone (Desk Blue editorial auxiliary) */}
            <polygon
              points={fovPolyPoints}
              fill="var(--vk-accent-illustration)"
              fillOpacity="0.1"
              stroke="var(--vk-accent-illustration)"
              strokeWidth="1"
              strokeDasharray="4 3"
            />

            {/* Tilted Signal Yellow In-Focus Band (strictly perpendicular to optical axis) */}
            <polygon
              points={tiltedZonePoints}
              fill="var(--vk-accent-signal)"
              fillOpacity="0.25"
            />

            {/* Tilted Dn & Df boundary dashed lines */}
            <line
              x1={nearSeg.ax}
              y1={nearSeg.ay}
              x2={nearSeg.bx}
              y2={nearSeg.by}
              stroke="var(--vk-text-primary)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {!isInfinite && (
              <line
                x1={farSeg.ax}
                y1={farSeg.ay}
                x2={farSeg.bx}
                y2={farSeg.by}
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}

            {/* Tilted Focus Plane solid line */}
            <line
              x1={focusSeg.ax}
              y1={focusSeg.ay}
              x2={focusSeg.bx}
              y2={focusSeg.by}
              stroke="var(--vk-text-primary)"
              strokeWidth="1.4"
            />

            {/* Optical center axis dashed line (Desk Blue) */}
            <line
              x1={lensX}
              y1={lensY}
              x2={axisRayEndX}
              y2={axisRayEndY}
              stroke="var(--vk-accent-illustration)"
              strokeOpacity="0.75"
              strokeWidth="1.1"
              strokeDasharray="4 3"
            />
          </g>

          {/* Ground baseline */}
          <line
            x1={10}
            y1={groundY}
            x2={axisEnd + 10}
            y2={groundY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.2"
          />

          {/* Left Camera Height Guide Hairline */}
          <line
            x1="14"
            y1={heightTopY}
            x2="14"
            y2={groundY}
            stroke="var(--vk-border-default)"
            strokeWidth="1"
          />
          <line
            x1="11"
            y1={lensY}
            x2="20"
            y2={lensY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.2"
          />
          <text
            x="16"
            y={Math.max(sceneTop + 10, lensY - 6)}
            fill="var(--vk-text-secondary)"
            fontSize="8.5"
            fontFamily="var(--vk-font-mono)"
          >
            {`${cameraHeightM.toFixed(2)}m`}
          </text>

          {/* Left Draggable Anchor: Photographer + Camera (Vertical Height Drag) */}
          <g
            className="vk-edc-draggable-y"
            data-active={dragTarget === "camera"}
            role="slider"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={t(locale, "edc.dof.cameraSliderLabel")}
            aria-valuemin={MIN_CAMERA_HEIGHT_M}
            aria-valuemax={MAX_CAMERA_HEIGHT_M}
            aria-valuenow={cameraHeightM}
            aria-valuetext={`${cameraHeightM.toFixed(2)} m`}
            onPointerDown={(e) => handlePointerDown("camera", e)}
            onPointerMove={(e) => handlePointerMove("camera", e)}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleCameraKeyDown}
          >
            {/* >=44px invisible touch/drag hit target */}
            <rect
              x={16}
              y={sceneTop}
              width={66}
              height={groundY - sceneTop}
              fill="transparent"
            />
            <rect
              className="vk-edc-focus-ring"
              x={20}
              y={Math.max(sceneTop + 2, lensY - 22)}
              width={60}
              height={Math.min(groundY - sceneTop - 4, groundY - Math.max(sceneTop + 2, lensY - 22))}
              fill="none"
            />
            <PhotographerFigure
              posture={camPosture}
              lensX={lensX}
              lensY={lensY}
              groundY={groundY}
              pitchDeg={visualPitchDeg}
            />
          </g>

          {/* Compact lens spec & pitch badge below left ground */}
          <text
            x="44"
            y={groundY + 15}
            textAnchor="middle"
            fill="var(--vk-text-secondary)"
            fontSize="9"
            fontFamily="var(--vk-font-mono)"
          >
            {`${focalLengthMm}mm f/${aperture >= 10 && Number.isInteger(aperture) ? aperture : aperture.toFixed(1)}`}
          </text>
          <text
            x="44"
            y={groundY + 27}
            textAnchor="middle"
            fill="var(--vk-text-secondary)"
            fontSize="8.5"
            fontFamily="var(--vk-font-mono)"
          >
            {`${pitchDeg > 0.05 ? "+" : ""}${pitchDeg.toFixed(1)}°`}
          </text>

          {/* Hyperfocal vertical dashed line when inside scale */}
          {hyperInView && (
            <line
              x1={xHyper}
              y1={sceneTop}
              x2={xHyper}
              y2={rulerY + 6}
              stroke="var(--vk-text-secondary)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          )}

          {/* Infinity indicator when s >= H */}
          {isInfinite && (
            <g>
              <line
                x1={axisEnd}
                y1={sceneTop}
                x2={axisEnd}
                y2={groundY}
                stroke="var(--vk-accent-signal)"
                strokeWidth="2.5"
              />
              <polygon
                points={`${axisEnd + 9},${(sceneTop + groundY) / 2} ${axisEnd + 1},${(sceneTop + groundY) / 2 - 5} ${axisEnd + 1},${(sceneTop + groundY) / 2 + 5}`}
                fill="var(--vk-text-primary)"
              />
              <rect
                x={axisEnd - 102}
                y={sceneTop + 6}
                width="96"
                height="16"
                fill="var(--vk-accent-signal)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
              <text
                x={axisEnd - 54}
                y={sceneTop + 17}
                textAnchor="middle"
                fill="var(--vk-accent-signal-ink)"
                fontSize="9"
                fontWeight="700"
                fontFamily="var(--vk-font-mono)"
              >
                {t(locale, "edc.dof.hyperfocalReached")}
              </text>
            </g>
          )}

          {/* Foreground Reference Silhouette (Draggable & Dynamically Blurred when < Dn) */}
          {showFgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "fg"}
              transform={`translate(${xFg}, ${groundY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.fgSliderLabel")}
              aria-valuemin={0.15}
              aria-valuemax={maxAllowedFgM}
              aria-valuenow={effectiveFgM}
              aria-valuetext={`${formatDistanceMeters(effectiveFgM)} (${t(locale, `edc.dof.bgStatus.${fgBlur.level}`)})`}
              onPointerDown={(e) => handlePointerDown("fg", e)}
              onPointerMove={(e) => handlePointerMove("fg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleFgKeyDown}
            >
              {/* >=44px invisible touch/drag hit target */}
              <rect
                x={-24}
                y={-64}
                width={48}
                height={88}
                fill="transparent"
              />
              <rect
                className="vk-edc-focus-ring"
                x={-16}
                y={-50}
                width={32}
                height={52}
                fill="none"
              />
              <g
                filter={
                  fgBlur.svgBlurStdDev > 0
                    ? `url(#${fgBlurFilterId})`
                    : undefined
                }
                opacity={fgOpacity}
              >
                {/* Minimalist geometric low foliage / foreground frame reference */}
                <line
                  x1="0"
                  y1="-42"
                  x2="0"
                  y2="0"
                  stroke="var(--vk-text-primary)"
                  strokeWidth="1.2"
                />
                <polygon
                  points="0,-44 -11,-22 11,-22"
                  fill="var(--vk-bg-base)"
                  stroke="var(--vk-text-primary)"
                  strokeWidth="1.1"
                />
                <polygon
                  points="0,-29 -14,-10 14,-10"
                  fill="var(--vk-bg-featured)"
                  stroke="var(--vk-text-primary)"
                  strokeWidth="1.1"
                />
              </g>
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={rulerY - groundY + 6}
                stroke="var(--vk-text-secondary)"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <polygon
                points={`0,${rulerY - groundY + 6} -3.5,${rulerY - groundY + 12} 3.5,${rulerY - groundY + 12}`}
                fill="var(--vk-bg-base)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
            </g>
          )}

          {/* Foreground distance tag (unblurred, collision-avoided with BG) */}
          {showFgRef && (
            <g pointerEvents="none">
              <rect
                x={fgLabelX - 31}
                y={sceneTop + 42}
                width="62"
                height="15"
                fill="var(--vk-bg-base)"
                stroke="var(--vk-border-strong)"
                strokeWidth="0.85"
              />
              <text
                x={fgLabelX}
                y={sceneTop + 53}
                textAnchor="middle"
                fill="var(--vk-text-secondary)"
                fontSize="9"
                fontFamily="var(--vk-font-mono)"
              >
                {`${t(locale, "edc.dof.fgShort")} ${formatDistanceMeters(effectiveFgM)}`}
              </text>
            </g>
          )}

          {/* Background Reference Silhouette (Draggable & Dynamically Blurred) */}
          {showFgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "fg"}
              transform={`translate(${xFg}, ${rulerY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.fgSliderLabel")}
              aria-valuemin={0.15}
              aria-valuemax={maxAllowedFgM}
              aria-valuenow={effectiveFgM}
              aria-valuetext={formatDistanceMeters(effectiveFgM)}
              onPointerDown={(e) => handlePointerDown("fg", e)}
              onPointerMove={(e) => handlePointerMove("fg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleFgKeyDown}
            >
              <rect x={-22} y={-20} width={44} height={44} fill="transparent" />
              <rect
                className="vk-edc-focus-ring"
                x={-8}
                y={-14}
                width={16}
                height={28}
                fill="none"
              />
              <line
                x1="0"
                y1="-12"
                x2="0"
                y2="14"
                stroke="var(--vk-text-secondary)"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <polygon
                points="0,12 -3.5,18 3.5,18"
                fill="var(--vk-bg-base)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
            </g>
          )}

          {showBgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "bg"}
              transform={`translate(${xBg}, ${groundY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.bgSliderLabel")}
              aria-valuemin={groundDistanceM}
              aria-valuemax={safeMaxScaleM}
              aria-valuenow={effectiveBgM}
              aria-valuetext={`${formatDistanceMeters(effectiveBgM)} (${t(locale, `edc.dof.bgStatus.${bgBlur.level}`)})`}
              onPointerDown={(e) => handlePointerDown("bg", e)}
              onPointerMove={(e) => handlePointerMove("bg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleBgKeyDown}
            >
              <rect
                x={-24}
                y={-114}
                width={48}
                height={136}
                fill="transparent"
              />
              <rect
                className="vk-edc-focus-ring"
                x={-20}
                y={-96}
                width={40}
                height={98}
                fill="none"
              />
              <g
                filter={
                  bgBlur.svgBlurStdDev > 0
                    ? `url(#${blurFilterId})`
                    : undefined
                }
                opacity={bgOpacity}
              >
                <rect
                  x="-15"
                  y="-76"
                  width="18"
                  height="76"
                  fill="var(--vk-bg-featured)"
                  stroke="var(--vk-text-primary)"
                  strokeWidth="1.1"
                />
                <line
                  x1="-11"
                  y1="-64"
                  x2="-1"
                  y2="-64"
                  stroke="var(--vk-text-secondary)"
                  strokeWidth="0.9"
                />
                <line
                  x1="-11"
                  y1="-52"
                  x2="-1"
                  y2="-52"
                  stroke="var(--vk-text-secondary)"
                  strokeWidth="0.9"
                />
                <line
                  x1="-11"
                  y1="-40"
                  x2="-1"
                  y2="-40"
                  stroke="var(--vk-text-secondary)"
                  strokeWidth="0.9"
                />
                <line
                  x1="-11"
                  y1="-28"
                  x2="-1"
                  y2="-28"
                  stroke="var(--vk-text-secondary)"
                  strokeWidth="0.9"
                />
                <line
                  x1="10"
                  y1="-22"
                  x2="10"
                  y2="0"
                  stroke="var(--vk-text-primary)"
                  strokeWidth="1.2"
                />
                <polygon
                  points="10,-62 1,-24 19,-24"
                  fill="var(--vk-bg-base)"
                  stroke="var(--vk-text-primary)"
                  strokeWidth="1.1"
                />
              </g>
              <line
                x1="0"
                y1="0"
                x2="0"
                y2={rulerY - groundY + 6}
                stroke="var(--vk-text-secondary)"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <polygon
                points={`0,${rulerY - groundY + 6} -4,${rulerY - groundY + 12} 4,${rulerY - groundY + 12}`}
                fill="var(--vk-bg-base)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
            </g>
          )}

          {/* Background distance tag */}
          {showFgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "fg"}
              transform={`translate(${xFg}, ${rulerY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.fgSliderLabel")}
              aria-valuemin={0.15}
              aria-valuemax={maxAllowedFgM}
              aria-valuenow={effectiveFgM}
              aria-valuetext={formatDistanceMeters(effectiveFgM)}
              onPointerDown={(e) => handlePointerDown("fg", e)}
              onPointerMove={(e) => handlePointerMove("fg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleFgKeyDown}
            >
              <rect x={-22} y={-20} width={44} height={44} fill="transparent" />
              <rect
                className="vk-edc-focus-ring"
                x={-8}
                y={-14}
                width={16}
                height={28}
                fill="none"
              />
              <line
                x1="0"
                y1="-12"
                x2="0"
                y2="14"
                stroke="var(--vk-text-secondary)"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <polygon
                points="0,12 -3.5,18 3.5,18"
                fill="var(--vk-bg-base)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
            </g>
          )}

          {showBgRef && (
            <g pointerEvents="none">
              <rect
                x={bgLabelX - 31}
                y={sceneTop + 42}
                width="62"
                height="15"
                fill="var(--vk-bg-base)"
                stroke="var(--vk-border-strong)"
                strokeWidth="0.85"
              />
              <text
                x={bgLabelX}
                y={sceneTop + 53}
                textAnchor="middle"
                fill="var(--vk-text-secondary)"
                fontSize="9"
                fontFamily="var(--vk-font-mono)"
              >
                {`${t(locale, "edc.dof.bgShort")} ${formatDistanceMeters(effectiveBgM)}`}
              </text>
            </g>
          )}

          {/* Interactive Subject Silhouette (Draggable + Keyboard Slider) */}
          <g
            className="vk-edc-draggable"
            data-active={dragTarget === "subject"}
            transform={`translate(${xFocus}, ${groundY})`}
            role="slider"
            tabIndex={0}
            aria-label={t(locale, "edc.dof.subjectSliderLabel")}
            aria-valuemin={MIN_FOCUS_M}
            aria-valuemax={safeMaxScaleM}
            aria-valuenow={groundDistanceM}
            aria-valuetext={formatDistanceMeters(effectiveFocusDistanceM)}
            onPointerDown={(e) => handlePointerDown("subject", e)}
            onPointerMove={(e) => handlePointerMove("subject", e)}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleSubjectKeyDown}
          >
            {/* >=44px invisible touch/drag hit target */}
            <rect
              x={-26}
              y={-(groundY - sceneTop)}
              width={52}
              height={groundY - sceneTop + 28}
              fill="transparent"
            />
            <rect
              className="vk-edc-focus-ring"
              x={-18}
              y={-subjTotalPx - 6}
              width={36}
              height={subjTotalPx + 8}
              fill="none"
            />
            <SubjectFigure
              posture={subjectPosture}
              totalPxHeight={subjTotalPx}
              aimPxHeight={subjAimPx}
            />
            {/* Ground-to-ruler alignment tick */}
            <line
              x1="0"
              y1="2"
              x2="0"
              y2={rulerY - groundY - 6}
              stroke="var(--vk-text-primary)"
              strokeWidth="1.2"
            />
            <polygon
              points={`0,${rulerY - groundY - 6} -5,${rulerY - groundY - 13} 5,${rulerY - groundY - 13}`}
              fill="var(--vk-text-primary)"
            />
          </g>

          {/* Anti-overlap Dn & Df tags (Row 2 inside scene top) */}
          <g pointerEvents="none">
            {Math.abs(dnLabelX - xNear) > 2 && (
              <line
                x1={xNear}
                y1={sceneTop + 24}
                x2={dnLabelX}
                y2={sceneTop + 20}
                stroke="var(--vk-text-secondary)"
                strokeWidth="0.8"
              />
            )}
            <rect
              x={dnLabelX - 31}
              y={sceneTop + 5}
              width="62"
              height="15"
              fill="var(--vk-bg-base)"
              stroke="var(--vk-border-default)"
              strokeWidth="1"
            />
            <text
              x={dnLabelX}
              y={sceneTop + 16}
              textAnchor="middle"
              fill="var(--vk-text-primary)"
              fontSize="9.5"
              fontFamily="var(--vk-font-mono)"
            >
              {`Dn ${formatDistanceMeters(nearLimitM)}`}
            </text>

            {!isInfinite && (
              <>
                {Math.abs(dfLabelX - xFar) > 2 && (
                  <line
                    x1={xFar}
                    y1={sceneTop + 24}
                    x2={dfLabelX}
                    y2={sceneTop + 20}
                    stroke="var(--vk-text-secondary)"
                    strokeWidth="0.8"
                  />
                )}
                <rect
                  x={dfLabelX - 31}
                  y={sceneTop + 5}
                  width="62"
                  height="15"
                  fill="var(--vk-bg-base)"
                  stroke="var(--vk-border-default)"
                  strokeWidth="1"
                />
                <text
                  x={dfLabelX}
                  y={sceneTop + 16}
                  textAnchor="middle"
                  fill="var(--vk-text-primary)"
                  fontSize="9.5"
                  fontFamily="var(--vk-font-mono)"
                >
                  {`Df ${formatDistanceMeters(farLimitM)}`}
                </text>
              </>
            )}
          </g>
        </g>
      )}

      {/* ================================================================== */}
      {/* COMPACT SCALE MODE LAYER (only in "scale" mode)                    */}
      {/* ================================================================== */}
      {viewMode === "scale" && (
        <g>
          <rect
            x="16"
            y={rulerY - 12}
            width="28"
            height="24"
            fill="var(--vk-bg-featured)"
            stroke="var(--vk-text-primary)"
            strokeWidth="1.4"
          />
          <rect
            x="44"
            y={rulerY - 7}
            width="8"
            height="14"
            fill="var(--vk-text-primary)"
          />
          <text
            x="30"
            y={rulerY + 25}
            textAnchor="middle"
            fill="var(--vk-text-secondary)"
            fontSize="9"
            fontFamily="var(--vk-font-mono)"
          >
            {`${focalLengthMm}mm`}
          </text>

          <line
            x1={xNear}
            y1={rulerY - 22}
            x2={xNear}
            y2={rulerY + 14}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.1"
            strokeDasharray="3 2"
          />
          <text
            x={dnLabelX}
            y={rulerY - 27}
            textAnchor="middle"
            fill="var(--vk-text-primary)"
            fontSize="9.5"
            fontFamily="var(--vk-font-mono)"
          >
            {`Dn ${formatDistanceMeters(nearLimitM)}`}
          </text>

          {!isInfinite ? (
            <>
              <line
                x1={xFar}
                y1={rulerY - 22}
                x2={xFar}
                y2={rulerY + 14}
                stroke="var(--vk-text-primary)"
                strokeWidth="1.1"
                strokeDasharray="3 2"
              />
              <text
                x={dfLabelX}
                y={rulerY - 27}
                textAnchor="middle"
                fill="var(--vk-text-primary)"
                fontSize="9.5"
                fontFamily="var(--vk-font-mono)"
              >
                {`Df ${formatDistanceMeters(farLimitM)}`}
              </text>
            </>
          ) : (
            <g>
              <polygon
                points={`${axisEnd + 9},${rulerY} ${axisEnd},${rulerY - 5} ${axisEnd},${rulerY + 5}`}
                fill="var(--vk-text-primary)"
              />
              <text
                x={axisEnd - 2}
                y={rulerY - 27}
                textAnchor="end"
                fill="var(--vk-text-primary)"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--vk-font-mono)"
              >
                Df = ∞
              </text>
            </g>
          )}

          {hyperInView && (
            <line
              x1={xHyper}
              y1={30}
              x2={xHyper}
              y2={rulerY + 14}
              stroke="var(--vk-text-secondary)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
          )}

          {showFgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "fg"}
              transform={`translate(${xFg}, ${rulerY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.fgSliderLabel")}
              aria-valuemin={0.15}
              aria-valuemax={maxAllowedFgM}
              aria-valuenow={effectiveFgM}
              aria-valuetext={formatDistanceMeters(effectiveFgM)}
              onPointerDown={(e) => handlePointerDown("fg", e)}
              onPointerMove={(e) => handlePointerMove("fg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleFgKeyDown}
            >
              <rect x={-22} y={-20} width={44} height={44} fill="transparent" />
              <rect
                className="vk-edc-focus-ring"
                x={-8}
                y={-14}
                width={16}
                height={28}
                fill="none"
              />
              <line
                x1="0"
                y1="-12"
                x2="0"
                y2="14"
                stroke="var(--vk-text-secondary)"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <polygon
                points="0,12 -3.5,18 3.5,18"
                fill="var(--vk-bg-base)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
            </g>
          )}

          {showBgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "bg"}
              transform={`translate(${xBg}, ${rulerY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.bgSliderLabel")}
              aria-valuemin={groundDistanceM}
              aria-valuemax={safeMaxScaleM}
              aria-valuenow={effectiveBgM}
              aria-valuetext={formatDistanceMeters(effectiveBgM)}
              onPointerDown={(e) => handlePointerDown("bg", e)}
              onPointerMove={(e) => handlePointerMove("bg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleBgKeyDown}
            >
              <rect x={-22} y={-20} width={44} height={44} fill="transparent" />
              <rect
                className="vk-edc-focus-ring"
                x={-8}
                y={-14}
                width={16}
                height={28}
                fill="none"
              />
              <line
                x1="0"
                y1="-12"
                x2="0"
                y2="14"
                stroke="var(--vk-text-secondary)"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <polygon
                points="0,12 -4,18 4,18"
                fill="var(--vk-bg-base)"
                stroke="var(--vk-text-primary)"
                strokeWidth="1"
              />
            </g>
          )}
        </g>
      )}

      {/* ================================================================== */}
      {/* SHARED TOP BAR: SUBJECT FOCUS PILL & CLICKABLE HYPERFOCAL (H)      */}
      {/* ================================================================== */}
      <g>
        <g pointerEvents="none">
          <rect
            x={sLabelX - sPillHalfW}
            y={6}
            width={sPillHalfW * 2}
            height={20}
            fill="var(--vk-bg-inverse)"
          />
          <text
            x={sLabelX}
            y={19.5}
            textAnchor="middle"
            fill="var(--vk-text-inverse)"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="var(--vk-font-mono)"
          >
            {`s = ${formatDistanceMeters(effectiveFocusDistanceM)}`}
          </text>
        </g>

        <g
          className="vk-edc-hyper-btn"
          role="button"
          tabIndex={0}
          aria-label={t(locale, "edc.dof.snapHyperTitle", {
            dist: formatDistanceMeters(hyperfocalM),
          })}
          onClick={onSnapHyperfocal}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSnapHyperfocal();
            }
          }}
        >
          <title>
            {t(locale, "edc.dof.snapHyperTitle", {
              dist: formatDistanceMeters(hyperfocalM),
            })}
          </title>
          <rect
            x={hLabelX - hPillW / 2}
            y={6}
            width={hPillW}
            height={20}
            fill="var(--vk-bg-base)"
            stroke="var(--vk-border-strong)"
            strokeWidth="1"
          />
          <text
            x={hLabelX}
            y={19.5}
            textAnchor="middle"
            fill="var(--vk-text-primary)"
            fontSize="10"
            fontWeight="600"
            fontFamily="var(--vk-font-mono)"
          >
            {hyperInView
              ? `H ${formatDistanceMeters(hyperfocalM)}`
              : `H → ${formatDistanceMeters(hyperfocalM)}`}
          </text>
        </g>
      </g>

      {/* ================================================================== */}
      {/* SHARED BOTTOM LOGARITHMIC OPTICAL RULER                            */}
      {/* ================================================================== */}
      <g>
        <line
          x1={axisStart}
          y1={rulerY}
          x2={axisEnd}
          y2={rulerY}
          stroke="var(--vk-border-strong)"
          strokeWidth="1.5"
        />

        <rect
          x={xNear}
          y={rulerY - 6}
          width={Math.max(1, frontW)}
          height={12}
          fill="var(--vk-accent-illustration)"
          fillOpacity="0.48"
          stroke="var(--vk-text-primary)"
          strokeWidth="1"
        />
        <rect
          x={xFocus}
          y={rulerY - 6}
          width={Math.max(1, rearW)}
          height={12}
          fill="var(--vk-accent-signal)"
          fillOpacity="0.72"
          stroke="var(--vk-text-primary)"
          strokeWidth="1"
        />

        {viewMode === "scale" && (
          <g
            className="vk-edc-draggable"
            data-active={dragTarget === "subject"}
            transform={`translate(${xFocus}, ${rulerY})`}
            role="slider"
            tabIndex={0}
            aria-label={t(locale, "edc.dof.subjectSliderLabel")}
            aria-valuemin={MIN_FOCUS_M}
            aria-valuemax={safeMaxScaleM}
            aria-valuenow={groundDistanceM}
            aria-valuetext={formatDistanceMeters(effectiveFocusDistanceM)}
            onPointerDown={(e) => handlePointerDown("subject", e)}
            onPointerMove={(e) => handlePointerMove("subject", e)}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleSubjectKeyDown}
          >
            <rect x={-24} y={-24} width={48} height={48} fill="transparent" />
            <rect
              className="vk-edc-focus-ring"
              x={-10}
              y={-18}
              width={20}
              height={36}
              fill="none"
            />
            <line
              x1="0"
              y1="-16"
              x2="0"
              y2="16"
              stroke="var(--vk-text-primary)"
              strokeWidth="2"
            />
            <circle
              cx="0"
              cy="0"
              r="4"
              fill="var(--vk-bg-base)"
              stroke="var(--vk-text-primary)"
              strokeWidth="2"
            />
          </g>
        )}

        {rulerTicks.map((tick) => {
          const tx = toX(tick);
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={tx}
                y1={rulerY - 3}
                x2={tx}
                y2={rulerY + 7}
                stroke="var(--vk-text-secondary)"
                strokeWidth="1"
              />
              <text
                x={tx}
                y={rulerY + 19}
                textAnchor="middle"
                fill="var(--vk-text-secondary)"
                fontSize="9"
                fontFamily="var(--vk-font-mono)"
              >
                {formatTickLabel(tick)}
              </text>
            </g>
          );
        })}

        <g transform={`translate(${axisStart}, ${vbH - 12})`}>
          <rect
            x="0"
            y="-8"
            width="9"
            height="9"
            fill="var(--vk-accent-illustration)"
            fillOpacity="0.6"
            stroke="var(--vk-text-primary)"
            strokeWidth="1"
          />
          <text
            x="14"
            y="0"
            fill="var(--vk-text-secondary)"
            fontSize="9.5"
            fontFamily="var(--vk-font-mono)"
          >
            {`${t(locale, "edc.dof.front")} ${isInfinite ? "<1%" : `${frontPercent.toFixed(0)}%`}`}
          </text>

          <rect
            x="124"
            y="-8"
            width="9"
            height="9"
            fill="var(--vk-accent-signal)"
            fillOpacity="0.8"
            stroke="var(--vk-text-primary)"
            strokeWidth="1"
          />
          <text
            x="138"
            y="0"
            fill="var(--vk-text-secondary)"
            fontSize="9.5"
            fontFamily="var(--vk-font-mono)"
          >
            {`${t(locale, "edc.dof.rear")} ${isInfinite ? "∞" : `${rearPercent.toFixed(0)}%`}`}
          </text>
        </g>
      </g>
    </svg>
  );
}
