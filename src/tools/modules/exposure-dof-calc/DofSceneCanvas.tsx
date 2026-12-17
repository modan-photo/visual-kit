import { useId, useRef, useState } from "react";
import { t } from "@/i18n";
import {
  formatDistanceMeters,
  type BackgroundBlurResult,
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

function buildFovConePath(
  lensX: number,
  lensY: number,
  verticalFovDeg: number,
  sceneTop: number,
  groundY: number,
  axisEnd: number,
): string {
  const halfAngleDeg = Math.max(1.5, Math.min(72, verticalFovDeg / 2));
  const halfRad = (halfAngleDeg * Math.PI) / 180;
  const tanHalf = Math.tan(halfRad);
  const maxDx = axisEnd - lensX;

  const dyTop = lensY - sceneTop;
  const dxTopHit = dyTop / tanHalf;

  const dyBot = groundY - lensY;
  const dxBotHit = dyBot / tanHalf;

  let d = `M ${lensX} ${lensY - 2}`;

  if (dxTopHit < maxDx) {
    d += ` L ${(lensX + dxTopHit).toFixed(1)} ${sceneTop} L ${axisEnd} ${sceneTop}`;
  } else {
    const topY = lensY - maxDx * tanHalf;
    d += ` L ${axisEnd} ${topY.toFixed(1)}`;
  }

  if (dxBotHit < maxDx) {
    d += ` L ${axisEnd} ${groundY} L ${(lensX + dxBotHit).toFixed(1)} ${groundY}`;
  } else {
    const botY = lensY + maxDx * tanHalf;
    d += ` L ${axisEnd} ${botY.toFixed(1)}`;
  }

  d += ` L ${lensX} ${lensY + 2} Z`;
  return d;
}

export interface DofSceneCanvasProps {
  viewMode: DofViewMode;
  maxScaleM: number;
  focusDistanceM: number;
  nearLimitM: number;
  farLimitM: number;
  hyperfocalM: number;
  isInfinite: boolean;
  frontPercent: number;
  rearPercent: number;
  fovVerticalDeg: number;
  focalLengthMm: number;
  aperture: number;
  showBgRef: boolean;
  bgDistanceM: number;
  bgBlur: BackgroundBlurResult;
  locale: string;
  onChangeFocusDistance: (meters: number) => void;
  onChangeBgDistance: (meters: number) => void;
  onSnapHyperfocal: () => void;
}

type DragTarget = "subject" | "bg" | null;

export default function DofSceneCanvas({
  viewMode,
  maxScaleM,
  focusDistanceM,
  nearLimitM,
  farLimitM,
  hyperfocalM,
  isInfinite,
  frontPercent,
  rearPercent,
  fovVerticalDeg,
  focalLengthMm,
  aperture,
  showBgRef,
  bgDistanceM,
  bgBlur,
  locale,
  onChangeFocusDistance,
  onChangeBgDistance,
  onSnapHyperfocal,
}: DofSceneCanvasProps) {
  const uid = useId().replace(/:/g, "");
  const blurFilterId = `vk-dof-bg-blur-${uid}`;
  const sceneClipId = `vk-dof-scene-clip-${uid}`;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);

  const vbW = 600;
  const vbH = viewMode === "scene" ? 268 : 150;
  const axisStart = 78;
  const axisEnd = 568;
  const axisW = axisEnd - axisStart;

  const sceneTop = 36;
  const groundY = 194;
  const rulerY = viewMode === "scene" ? 214 : 84;
  const lensX = 72;
  const lensY = 114;

  const safeMaxScaleM = Math.max(DEFAULT_MAX_FOCUS_M, maxScaleM);
  const rulerTicks = getRulerTicks(safeMaxScaleM);

  const toX = (meters: number): number => {
    if (!Number.isFinite(meters)) return axisEnd;
    return axisStart + focusToSlider(meters, safeMaxScaleM) * axisW;
  };

  const clientXToMeters = (clientX: number): number => {
    const svg = svgRef.current;
    if (!svg) return focusDistanceM;
    let svgX: number;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = 0;
      svgX = pt.matrixTransform(ctm.inverse()).x;
    } else {
      const rect = svg.getBoundingClientRect();
      svgX = ((clientX - rect.left) / Math.max(rect.width, 1)) * vbW;
    }
    const norm = Math.max(0, Math.min(1, (svgX - axisStart) / axisW));
    return sliderToFocus(norm, safeMaxScaleM);
  };

  const handlePointerDown = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<SVGGElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragTarget(target);
    const meters = clientXToMeters(e.clientX);
    if (target === "subject") {
      onChangeFocusDistance(meters);
    } else {
      onChangeBgDistance(Math.max(focusDistanceM, meters));
    }
  };

  const handlePointerMove = (
    target: Exclude<DragTarget, null>,
    e: React.PointerEvent<SVGGElement>,
  ) => {
    if (dragTarget !== target) return;
    e.preventDefault();
    const meters = clientXToMeters(e.clientX);
    if (target === "subject") {
      onChangeFocusDistance(meters);
    } else {
      onChangeBgDistance(Math.max(focusDistanceM, meters));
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

  const handleSubjectKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.06 : 0.015;
    const curNorm = focusToSlider(focusDistanceM, safeMaxScaleM);
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChangeFocusDistance(
        sliderToFocus(Math.min(1, curNorm + step), safeMaxScaleM),
      );
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChangeFocusDistance(
        sliderToFocus(Math.max(0, curNorm - step), safeMaxScaleM),
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeFocusDistance(MIN_FOCUS_M);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeFocusDistance(safeMaxScaleM);
    }
  };

  const handleBgKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 0.06 : 0.015;
    const effectiveBg = Math.max(focusDistanceM, bgDistanceM);
    const curNorm = focusToSlider(effectiveBg, safeMaxScaleM);
    const minNorm = focusToSlider(focusDistanceM, safeMaxScaleM);
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChangeBgDistance(
        sliderToFocus(Math.min(1, curNorm + step), safeMaxScaleM),
      );
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChangeBgDistance(
        Math.max(
          focusDistanceM,
          sliderToFocus(Math.max(minNorm, curNorm - step), safeMaxScaleM),
        ),
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      onChangeBgDistance(focusDistanceM);
    } else if (e.key === "End") {
      e.preventDefault();
      onChangeBgDistance(safeMaxScaleM);
    }
  };

  // Mapped X positions
  const xNear = toX(nearLimitM);
  const xFocus = toX(focusDistanceM);
  const xFar = isInfinite ? axisEnd : toX(farLimitM);
  const hyperInView = hyperfocalM <= safeMaxScaleM;
  const xHyper = hyperInView ? toX(hyperfocalM) : axisEnd;
  const effectiveBgM = Math.max(focusDistanceM, bgDistanceM);
  const xBg = toX(effectiveBgM);

  const zoneW = Math.max(2, xFar - xNear);
  const frontW = Math.max(0, xFocus - xNear);
  const rearW = Math.max(0, xFar - xFocus);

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
  const sPillHalfW = 46;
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

  const fovConePath =
    viewMode === "scene"
      ? buildFovConePath(
          lensX,
          lensY,
          fovVerticalDeg,
          sceneTop,
          groundY,
          axisEnd,
        )
      : "";

  const bgOpacity =
    bgBlur.level === "sharp" ? 1 : bgBlur.level === "mild" ? 0.76 : 0.56;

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
          {/* Subtle scene frame background & ground baseline */}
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

          {/* Dynamic Field of View Cone (Desk Blue editorial auxiliary) */}
          <path
            d={fovConePath}
            fill="var(--vk-accent-illustration)"
            fillOpacity="0.11"
            stroke="var(--vk-accent-illustration)"
            strokeWidth="1"
            strokeDasharray="4 3"
          />

          {/* Optical center axis hairline */}
          <line
            x1={lensX}
            y1={lensY}
            x2={axisEnd}
            y2={lensY}
            stroke="var(--vk-accent-illustration)"
            strokeOpacity="0.45"
            strokeWidth="0.85"
            strokeDasharray="3 4"
          />

          {/* Dynamic In-Focus Zone (Signal Yellow band: Dn -> Df) */}
          <rect
            x={xNear}
            y={sceneTop}
            width={zoneW}
            height={groundY - sceneTop}
            fill="var(--vk-accent-signal)"
            fillOpacity="0.24"
          />

          {/* Ground baseline */}
          <line
            x1={12}
            y1={groundY}
            x2={axisEnd + 10}
            y2={groundY}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.2"
          />

          {/* Left Anchor: Minimalist Geometric Photographer + Camera + Lens */}
          <g aria-hidden="true">
            {/* Standing photographer geometric silhouette (1px ink linework) */}
            {/* Head */}
            <circle
              cx="35"
              cy="104"
              r="7.5"
              fill="var(--vk-bg-base)"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.25"
            />
            {/* Torso */}
            <path
              d="M 27 115 L 43 115 L 46 148 L 24 148 Z"
              fill="var(--vk-bg-featured)"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.25"
              strokeLinejoin="miter"
            />
            {/* Arms holding camera */}
            <path
              d="M 41 119 L 53 122 L 56 116"
              fill="none"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.25"
            />
            {/* Legs */}
            <line
              x1="31"
              y1="148"
              x2="26"
              y2={groundY}
              stroke="var(--vk-text-primary)"
              strokeWidth="1.35"
            />
            <line
              x1="39"
              y1="148"
              x2="44"
              y2={groundY}
              stroke="var(--vk-text-primary)"
              strokeWidth="1.35"
            />
            {/* Camera body */}
            <rect
              x="49"
              y="107"
              width="15"
              height="13"
              fill="var(--vk-bg-base)"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.25"
            />
            {/* Viewfinder prism */}
            <rect
              x="53"
              y="103"
              width="7"
              height="4"
              fill="var(--vk-text-primary)"
            />
            {/* Lens barrel */}
            <rect
              x="64"
              y="109"
              width="8"
              height="9"
              fill="var(--vk-text-primary)"
            />
            {/* Optical focal spec label under photographer */}
            <text
              x="42"
              y={groundY - 70}
              textAnchor="middle"
              fill="var(--vk-text-secondary)"
              fontSize="9"
              fontFamily="var(--vk-font-mono)"
            >
              {`${focalLengthMm}mm`}
            </text>
            <text
              x="42"
              y={groundY - 58}
              textAnchor="middle"
              fill="var(--vk-text-secondary)"
              fontSize="9"
              fontFamily="var(--vk-font-mono)"
            >
              {`f/${aperture >= 10 && Number.isInteger(aperture) ? aperture : aperture.toFixed(1)}`}
            </text>
          </g>

          {/* Dn & Df boundary vertical dashed lines */}
          <line
            x1={xNear}
            y1={sceneTop}
            x2={xNear}
            y2={rulerY + 6}
            stroke="var(--vk-text-primary)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {!isInfinite && (
            <line
              x1={xFar}
              y1={sceneTop}
              x2={xFar}
              y2={rulerY + 6}
              stroke="var(--vk-text-primary)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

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
                points={`${axisEnd + 9},${lensY} ${axisEnd + 1},${lensY - 5} ${axisEnd + 1},${lensY + 5}`}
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

          {/* Background Reference Silhouette (Draggable & Dynamically Blurred) */}
          {showBgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "bg"}
              transform={`translate(${xBg}, ${groundY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.bgSliderLabel")}
              aria-valuemin={focusDistanceM}
              aria-valuemax={safeMaxScaleM}
              aria-valuenow={effectiveBgM}
              aria-valuetext={`${formatDistanceMeters(effectiveBgM)} (${t(locale, `edc.dof.bgStatus.${bgBlur.level}`)})`}
              onPointerDown={(e) => handlePointerDown("bg", e)}
              onPointerMove={(e) => handlePointerMove("bg", e)}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleBgKeyDown}
            >
              {/* >=44px invisible touch/drag hit target */}
              <rect
                x={-24}
                y={-114}
                width={48}
                height={136}
                fill="transparent"
              />
              {/* Focus ring highlight for keyboard navigation */}
              <rect
                className="vk-edc-focus-ring"
                x={-20}
                y={-96}
                width={40}
                height={98}
                fill="none"
              />
              {/* Background geometric building + tree silhouette */}
              <g
                filter={
                  bgBlur.svgBlurStdDev > 0
                    ? `url(#${blurFilterId})`
                    : undefined
                }
                opacity={bgOpacity}
              >
                {/* Minimalist geometric building */}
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
                {/* Minimalist geometric tree */}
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
              {/* Ruler alignment tick */}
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

          {/* Background distance tag (kept unblurred for crisp legibility) */}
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
            aria-valuenow={focusDistanceM}
            aria-valuetext={formatDistanceMeters(focusDistanceM)}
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
            {/* Keyboard focus-visible ring */}
            <rect
              className="vk-edc-focus-ring"
              x={-16}
              y={-82}
              width={32}
              height={84}
              fill="none"
            />
            {/* Focus plane vertical axis */}
            <line
              x1="0"
              y1={-(groundY - sceneTop)}
              x2="0"
              y2={rulerY - groundY}
              stroke="var(--vk-text-primary)"
              strokeWidth="1.5"
            />
            {/* Minimalist geometric human silhouette (1px black ink outline) */}
            <circle
              cx="0"
              cy="-68"
              r="7"
              fill="var(--vk-bg-base)"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.35"
            />
            <path
              d="M -9 -57 L 9 -57 L 11 -26 L -11 -26 Z"
              fill="var(--vk-bg-base)"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.35"
              strokeLinejoin="miter"
            />
            <line
              x1="-4.5"
              y1="-26"
              x2="-5.5"
              y2="0"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.5"
            />
            <line
              x1="4.5"
              y1="-26"
              x2="5.5"
              y2="0"
              stroke="var(--vk-text-primary)"
              strokeWidth="1.5"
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
            {/* Bottom ruler drag handle cursor */}
            <polygon
              points={`0,${rulerY - groundY - 6} -5,${rulerY - groundY - 13} 5,${rulerY - groundY - 13}`}
              fill="var(--vk-text-primary)"
            />
          </g>

          {/* Anti-overlap Dn & Df tags (Row 2 inside scene top) */}
          <g pointerEvents="none">
            {/* Dn badge + leader */}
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

            {/* Df badge + leader (only when finite) */}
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
          {/* Compact camera icon block on left */}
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

          {/* Dn / Df boundaries & anti-overlap labels */}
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

          {/* Hyperfocal marker line */}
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

          {/* Background tick in scale mode */}
          {showBgRef && (
            <g
              className="vk-edc-draggable"
              data-active={dragTarget === "bg"}
              transform={`translate(${xBg}, ${rulerY})`}
              role="slider"
              tabIndex={0}
              aria-label={t(locale, "edc.dof.bgSliderLabel")}
              aria-valuemin={focusDistanceM}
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
        {/* Subject focus pill */}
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
            {`s = ${formatDistanceMeters(focusDistanceM)}`}
          </text>
        </g>

        {/* Clickable Hyperfocal H Snap Button */}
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
        {/* Base optical axis */}
        <line
          x1={axisStart}
          y1={rulerY}
          x2={axisEnd}
          y2={rulerY}
          stroke="var(--vk-border-strong)"
          strokeWidth="1.5"
        />

        {/* In-focus ruler band (Front + Rear DoF) */}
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

        {/* Scale-mode draggable focus handle on the ruler */}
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
            aria-valuenow={focusDistanceM}
            aria-valuetext={formatDistanceMeters(focusDistanceM)}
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

        {/* Logarithmic ticks & labels */}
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

        {/* Compact Front / Rear DoF percentage legend */}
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
