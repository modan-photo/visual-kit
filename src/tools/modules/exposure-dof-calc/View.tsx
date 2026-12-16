import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Lock,
  RotateCcw,
  Sliders,
  Unlock,
} from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import { getDocsForTool } from "@/core/content-tool-bridge";
import type { ToolViewProps } from "@tools/types";
import {
  COMMON_FOCAL_LENGTHS,
  LIGHTING_SCENE_PRESETS,
  ND_FILTER_PRESETS,
  SENSOR_FORMATS,
  calculateDof,
  calculateEquivalence,
  calculateEv100,
  calculateNdCompensation,
  calculateTStop,
  findNearestAperture,
  findNearestIso,
  findNearestShutter,
  formatAperture,
  formatDistanceMeters,
  formatShutterDuration,
  formatSignedEv,
  getApertureStops,
  getIsoStops,
  getSensorFormatById,
  getShutterStops,
  matchLightingSceneId,
  solveReciprocity,
  type ExposureParam,
  type SensorFormat,
  type StepGranularity,
} from "./logic";

type CalcTab = "reciprocity" | "dof" | "equivalence";

const MIN_FOCUS_M = 0.3;
const MAX_FOCUS_M = 100;
const LOG_MIN_FOCUS = Math.log10(MIN_FOCUS_M);
const LOG_MAX_FOCUS = Math.log10(MAX_FOCUS_M);

function focusToSlider(meters: number): number {
  const clamped = Math.max(MIN_FOCUS_M, Math.min(MAX_FOCUS_M, meters));
  return (
    (Math.log10(clamped) - LOG_MIN_FOCUS) / (LOG_MAX_FOCUS - LOG_MIN_FOCUS)
  );
}

function sliderToFocus(norm: number): number {
  const clamped = Math.max(0, Math.min(1, norm));
  const raw = Math.pow(
    10,
    LOG_MIN_FOCUS + clamped * (LOG_MAX_FOCUS - LOG_MIN_FOCUS),
  );
  if (raw < 1) return Math.round(raw * 100) / 100;
  if (raw < 10) return Math.round(raw * 10) / 10;
  return Math.round(raw);
}

/* -------------------------------------------------------------------------- */
/* SVG Diagram 1: Ambient EV Scale & ND/T-Stop Shift                          */
/* -------------------------------------------------------------------------- */

function EvScaleSvg({
  ev100,
  ndStops,
  tStopOffsetEv,
  locale,
}: {
  ev100: number;
  ndStops: number;
  tStopOffsetEv: number;
  locale: string;
}) {
  const minEv = -4;
  const maxEv = 17;
  const span = maxEv - minEv;
  const padX = 28;
  const width = 460;
  const trackW = width - padX * 2;
  const toX = (ev: number) =>
    padX + ((Math.max(minEv, Math.min(maxEv, ev)) - minEv) / span) * trackW;

  const currentX = toX(ev100);
  const totalShift = Math.max(0, ndStops) + Math.abs(tStopOffsetEv);
  const shiftedEv = ev100 - totalShift;
  const shiftedX = toX(shiftedEv);

  const ticks = [-4, 0, 3, 6, 9, 12, 15, 17];

  return (
    <svg
      viewBox="0 0 460 118"
      role="img"
      aria-label={t(locale, "edc.svg.evScaleLabel")}
    >
      {/* Baseline ruler */}
      <line
        x1={padX}
        y1={56}
        x2={width - padX}
        y2={56}
        stroke="var(--vk-border-strong)"
        strokeWidth="1.5"
      />

      {/* Shift span bar when ND or T-stop loss is active */}
      {totalShift > 0.01 && (
        <>
          <rect
            x={Math.min(shiftedX, currentX)}
            y={49}
            width={Math.max(2, Math.abs(currentX - shiftedX))}
            height={14}
            fill="var(--vk-accent-illustration)"
            fillOpacity="0.45"
            stroke="var(--vk-text-primary)"
            strokeWidth="1"
          />
          <line
            x1={shiftedX}
            y1={36}
            x2={shiftedX}
            y2={74}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
          <text
            x={shiftedX}
            y={28}
            textAnchor="middle"
            fill="var(--vk-text-secondary)"
            fontSize="10"
            fontFamily="var(--vk-font-mono)"
          >
            {`−${totalShift.toFixed(1)} EV`}
          </text>
        </>
      )}

      {/* Ticks */}
      {ticks.map((tick) => {
        const x = toX(tick);
        return (
          <g key={tick}>
            <line
              x1={x}
              y1={51}
              x2={x}
              y2={63}
              stroke="var(--vk-text-secondary)"
              strokeWidth="1"
            />
            <text
              x={x}
              y={78}
              textAnchor="middle"
              fill="var(--vk-text-secondary)"
              fontSize="10"
              fontFamily="var(--vk-font-mono)"
            >
              {tick}
            </text>
          </g>
        );
      })}

      {/* Reference landmarks */}
      <text
        x={toX(3)}
        y={100}
        textAnchor="middle"
        fill="var(--vk-text-muted)"
        fontSize="9"
        fontFamily="var(--vk-font-sans)"
      >
        {t(locale, "edc.scene.cityNight")}
      </text>
      <text
        x={toX(12)}
        y={100}
        textAnchor="middle"
        fill="var(--vk-text-muted)"
        fontSize="9"
        fontFamily="var(--vk-font-sans)"
      >
        {t(locale, "edc.scene.overcast")}
      </text>
      <text
        x={toX(15)}
        y={100}
        textAnchor="middle"
        fill="var(--vk-text-muted)"
        fontSize="9"
        fontFamily="var(--vk-font-sans)"
      >
        {t(locale, "edc.scene.sunny16")}
      </text>

      {/* Active EV marker */}
      <polygon
        points={`${currentX},46 ${currentX - 6},34 ${currentX + 6},34`}
        fill="var(--vk-accent-signal)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.2"
      />
      <line
        x1={currentX}
        y1={46}
        x2={currentX}
        y2={66}
        stroke="var(--vk-text-primary)"
        strokeWidth="2"
      />
      <text
        x={currentX}
        y={22}
        textAnchor="middle"
        fill="var(--vk-text-primary)"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--vk-font-mono)"
      >
        {`EV ${ev100.toFixed(2)}`}
      </text>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* SVG Diagram 2: Depth of Field Optical Ruler                                */
/* -------------------------------------------------------------------------- */

function DofRulerSvg({
  focusDistanceM,
  nearLimitM,
  farLimitM,
  hyperfocalM,
  isInfinite,
  frontPercent,
  rearPercent,
  locale,
}: {
  focusDistanceM: number;
  nearLimitM: number;
  farLimitM: number;
  hyperfocalM: number;
  isInfinite: boolean;
  frontPercent: number;
  rearPercent: number;
  locale: string;
}) {
  const width = 480;
  const height = 166;
  const axisStart = 54;
  const axisEnd = 452;
  const axisW = axisEnd - axisStart;
  const axisY = 86;

  // Dynamic upper scale bound so near, focus, far, and hyperfocal remain readable
  const finiteFar = isInfinite ? focusDistanceM * 2.2 : farLimitM;
  const maxScaleM = Math.max(
    focusDistanceM * 2.1,
    finiteFar * 1.25,
    Math.min(hyperfocalM * 1.15, focusDistanceM * 6),
    1.5,
  );

  const toX = (m: number) => {
    if (!Number.isFinite(m)) return axisEnd;
    const ratio = Math.max(0, Math.min(1, m / maxScaleM));
    return axisStart + ratio * axisW;
  };

  const xNear = toX(nearLimitM);
  const xFocus = toX(focusDistanceM);
  const xFar = isInfinite ? axisEnd : toX(farLimitM);
  const hyperfocalInView = hyperfocalM <= maxScaleM;
  const xHyper = toX(hyperfocalM);

  const frontW = Math.max(1, xFocus - xNear);
  const rearW = Math.max(1, xFar - xFocus);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={t(locale, "edc.svg.dofRulerLabel")}
    >
      {/* Camera icon block on left */}
      <rect
        x="12"
        y={axisY - 12}
        width="26"
        height="24"
        fill="var(--vk-bg-featured)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.5"
      />
      <rect
        x="38"
        y={axisY - 7}
        width="8"
        height="14"
        fill="var(--vk-text-primary)"
      />
      <text
        x="25"
        y={axisY + 26}
        textAnchor="middle"
        fill="var(--vk-text-secondary)"
        fontSize="9"
        fontFamily="var(--vk-font-mono)"
      >
        0m
      </text>

      {/* Optical axis line */}
      <line
        x1={axisStart}
        y1={axisY}
        x2={axisEnd}
        y2={axisY}
        stroke="var(--vk-border-strong)"
        strokeWidth="1.5"
      />

      {/* Front DoF zone (Desk Blue auxiliary) */}
      <rect
        x={xNear}
        y={axisY - 14}
        width={frontW}
        height={28}
        fill="var(--vk-accent-illustration)"
        fillOpacity="0.45"
        stroke="var(--vk-text-primary)"
        strokeWidth="1"
      />

      {/* Rear DoF zone (Signal Yellow core highlight) */}
      <rect
        x={xFocus}
        y={axisY - 14}
        width={rearW}
        height={28}
        fill="var(--vk-accent-signal)"
        fillOpacity="0.55"
        stroke="var(--vk-text-primary)"
        strokeWidth="1"
      />

      {/* Infinity arrow if far limit is infinite */}
      {isInfinite && (
        <g>
          <polygon
            points={`${axisEnd + 8},${axisY} ${axisEnd - 2},${axisY - 6} ${axisEnd - 2},${axisY + 6}`}
            fill="var(--vk-text-primary)"
          />
          <text
            x={axisEnd - 4}
            y={axisY - 22}
            textAnchor="end"
            fill="var(--vk-text-primary)"
            fontSize="11"
            fontWeight="600"
            fontFamily="var(--vk-font-mono)"
          >
            Df: ∞
          </text>
        </g>
      )}

      {/* Near Limit marker */}
      <line
        x1={xNear}
        y1={axisY - 20}
        x2={xNear}
        y2={axisY + 26}
        stroke="var(--vk-text-primary)"
        strokeWidth="1.2"
      />
      <text
        x={Math.max(axisStart + 4, Math.min(xNear, xFocus - 28))}
        y={axisY + 42}
        textAnchor="middle"
        fill="var(--vk-text-primary)"
        fontSize="10"
        fontFamily="var(--vk-font-mono)"
      >
        {`Dn ${formatDistanceMeters(nearLimitM)}`}
      </text>

      {/* Focus Plane marker */}
      <line
        x1={xFocus}
        y1={axisY - 34}
        x2={xFocus}
        y2={axisY + 20}
        stroke="var(--vk-text-primary)"
        strokeWidth="2"
      />
      <circle
        cx={xFocus}
        cy={axisY}
        r="3.5"
        fill="var(--vk-bg-base)"
        stroke="var(--vk-text-primary)"
        strokeWidth="2"
      />
      <text
        x={xFocus}
        y={axisY - 40}
        textAnchor="middle"
        fill="var(--vk-text-primary)"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--vk-font-mono)"
      >
        {`s = ${formatDistanceMeters(focusDistanceM)}`}
      </text>

      {/* Far Limit marker (when finite) */}
      {!isInfinite && (
        <>
          <line
            x1={xFar}
            y1={axisY - 20}
            x2={xFar}
            y2={axisY + 26}
            stroke="var(--vk-text-primary)"
            strokeWidth="1.2"
          />
          <text
            x={Math.min(axisEnd - 24, Math.max(xFar, xFocus + 34))}
            y={axisY + 42}
            textAnchor="middle"
            fill="var(--vk-text-primary)"
            fontSize="10"
            fontFamily="var(--vk-font-mono)"
          >
            {`Df ${formatDistanceMeters(farLimitM)}`}
          </text>
        </>
      )}

      {/* Hyperfocal anchor */}
      {hyperfocalInView ? (
        <g>
          <line
            x1={xHyper}
            y1={axisY - 26}
            x2={xHyper}
            y2={axisY + 18}
            stroke="var(--vk-text-secondary)"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />
          <text
            x={Math.min(axisEnd - 12, xHyper)}
            y={22}
            textAnchor="middle"
            fill="var(--vk-text-secondary)"
            fontSize="10"
            fontFamily="var(--vk-font-mono)"
          >
            {`H ${formatDistanceMeters(hyperfocalM)}`}
          </text>
        </g>
      ) : (
        <text
          x={axisEnd}
          y={22}
          textAnchor="end"
          fill="var(--vk-text-secondary)"
          fontSize="10"
          fontFamily="var(--vk-font-mono)"
        >
          {`H → ${formatDistanceMeters(hyperfocalM)}`}
        </text>
      )}

      {/* Legend / Front-Rear split footer */}
      <g transform="translate(54, 146)">
        <rect
          x="0"
          y="-8"
          width="10"
          height="10"
          fill="var(--vk-accent-illustration)"
          fillOpacity="0.6"
          stroke="var(--vk-text-primary)"
          strokeWidth="1"
        />
        <text
          x="15"
          y="0"
          fill="var(--vk-text-secondary)"
          fontSize="10"
          fontFamily="var(--vk-font-mono)"
        >
          {`${t(locale, "edc.dof.front")} ${isInfinite ? "<1%" : `${frontPercent.toFixed(0)}%`}`}
        </text>

        <rect
          x="130"
          y="-8"
          width="10"
          height="10"
          fill="var(--vk-accent-signal)"
          fillOpacity="0.7"
          stroke="var(--vk-text-primary)"
          strokeWidth="1"
        />
        <text
          x="145"
          y="0"
          fill="var(--vk-text-secondary)"
          fontSize="10"
          fontFamily="var(--vk-font-mono)"
        >
          {`${t(locale, "edc.dof.rear")} ${isInfinite ? "∞" : `${rearPercent.toFixed(0)}%`}`}
        </text>
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* SVG Diagram 3: Cross-Format Physical Sensor Overlay                        */
/* -------------------------------------------------------------------------- */

function SensorOverlaySvg({
  formatA,
  formatB,
  cropRatio,
  locale,
}: {
  formatA: SensorFormat;
  formatB: SensorFormat;
  cropRatio: number;
  locale: string;
}) {
  const vbW = 460;
  const vbH = 220;
  const maxRefW = 44; // Medium format 44mm width
  const maxRefH = 33; // Medium format 33mm height
  const scale = Math.min((vbW - 100) / maxRefW, (vbH - 64) / maxRefH);

  const cx = vbW / 2;
  const cy = vbH / 2 - 4;

  const wA = formatA.widthMm * scale;
  const hA = formatA.heightMm * scale;
  const wB = formatB.widthMm * scale;
  const hB = formatB.heightMm * scale;

  const aIsLarger =
    formatA.widthMm * formatA.heightMm >= formatB.widthMm * formatB.heightMm;

  const renderRect = (w: number, h: number, isA: boolean) => (
    <g key={isA ? "A" : "B"}>
      <rect
        x={cx - w / 2}
        y={cy - h / 2}
        width={w}
        height={h}
        fill={isA ? "var(--vk-accent-illustration)" : "var(--vk-accent-signal)"}
        fillOpacity={isA ? "0.22" : "0.28"}
        stroke="var(--vk-text-primary)"
        strokeWidth={isA ? "1.6" : "1.8"}
        strokeDasharray={isA ? undefined : "5 3"}
      />
      {/* Label inside top-left / bottom-right corner */}
      <text
        x={isA ? cx - w / 2 + 6 : cx + w / 2 - 6}
        y={isA ? cy - h / 2 + 14 : cy + h / 2 - 6}
        textAnchor={isA ? "start" : "end"}
        fill="var(--vk-text-primary)"
        fontSize="10"
        fontWeight="600"
        fontFamily="var(--vk-font-mono)"
      >
        {isA
          ? `A · ${formatA.widthMm}×${formatA.heightMm}mm`
          : `B · ${formatB.widthMm}×${formatB.heightMm}mm`}
      </text>
    </g>
  );

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      role="img"
      aria-label={t(locale, "edc.svg.sensorOverlayLabel")}
    >
      {/* Center crosshair */}
      <line
        x1={cx - 10}
        y1={cy}
        x2={cx + 10}
        y2={cy}
        stroke="var(--vk-border-default)"
        strokeWidth="1"
      />
      <line
        x1={cx}
        y1={cy - 10}
        x2={cx}
        y2={cy + 10}
        stroke="var(--vk-border-default)"
        strokeWidth="1"
      />

      {/* Draw larger sensor first so smaller sits cleanly on top */}
      {aIsLarger ? (
        <>
          {renderRect(wA, hA, true)}
          {renderRect(wB, hB, false)}
        </>
      ) : (
        <>
          {renderRect(wB, hB, false)}
          {renderRect(wA, hA, true)}
        </>
      )}

      {/* Footer scale legend */}
      <text
        x={cx}
        y={vbH - 8}
        textAnchor="middle"
        fill="var(--vk-text-secondary)"
        fontSize="10"
        fontFamily="var(--vk-font-mono)"
      >
        {`${t(locale, "edc.eq.cropRatio")}: ${cropRatio.toFixed(2)}× (${formatA.cropFactor.toFixed(2)}× / ${formatB.cropFactor.toFixed(2)}×)`}
      </text>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Workbench Component                                                   */
/* -------------------------------------------------------------------------- */

export default function ExposureDofCalcView({
  mode,
  context,
  onNavigateDoc,
}: ToolViewProps) {
  const { index, locale } = useToolEnvironment();

  // Active tab
  const [activeTab, setActiveTab] = useState<CalcTab>("reciprocity");

  // Shared optical & exposure state across all 3 tabs
  const [granularity, setGranularity] = useState<StepGranularity>("third");
  const [aperture, setAperture] = useState<number>(2.8);
  const [shutterSeconds, setShutterSeconds] = useState<number>(1 / 125);
  const [iso, setIso] = useState<number>(100);

  // Reciprocity lock state
  const [evLocked, setEvLocked] = useState<boolean>(false);
  const [lockedEv100, setLockedEv100] = useState<number>(() =>
    calculateEv100(2.8, 1 / 125, 100),
  );
  const [fixedParam, setFixedParam] = useState<ExposureParam>("iso");
  const [clampWarning, setClampWarning] = useState<string | null>(null);

  // ND & T-stop panel state
  const [ndPanelOpen, setNdPanelOpen] = useState<boolean>(true);
  const [ndStops, setNdStops] = useState<number>(0);
  const [tStopOffsetEv, setTStopOffsetEv] = useState<number>(0);

  // Shared format & lens state (DoF + Equivalence)
  const [formatId, setFormatId] = useState<string>("ff-35mm");
  const [targetFormatId, setTargetFormatId] = useState<string>("mft-20");
  const [focalLengthMm, setFocalLengthMm] = useState<number>(50);
  const [focusDistanceM, setFocusDistanceM] = useState<number>(2.0);
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);
  const [customCocMm, setCustomCocMm] = useState<number | null>(null);

  // Scale arrays for current granularity
  const apertureStops = useMemo(
    () => getApertureStops(granularity),
    [granularity],
  );
  const shutterStops = useMemo(
    () => getShutterStops(granularity),
    [granularity],
  );
  const isoStops = useMemo(() => getIsoStops(granularity), [granularity]);

  const apertureIdx = useMemo(
    () => findNearestAperture(aperture, granularity).index,
    [aperture, granularity],
  );
  const shutterIdx = useMemo(
    () => findNearestShutter(shutterSeconds, granularity).index,
    [shutterSeconds, granularity],
  );
  const isoIdx = useMemo(
    () => findNearestIso(iso, granularity).index,
    [iso, granularity],
  );

  // Computed exposure values
  const currentEv100 = useMemo(
    () => calculateEv100(aperture, shutterSeconds, iso),
    [aperture, shutterSeconds, iso],
  );
  const matchedSceneId = useMemo(
    () => matchLightingSceneId(currentEv100),
    [currentEv100],
  );
  const ndResult = useMemo(
    () => calculateNdCompensation(shutterSeconds, ndStops, tStopOffsetEv),
    [shutterSeconds, ndStops, tStopOffsetEv],
  );
  const effectiveTStop = useMemo(
    () => calculateTStop(aperture, tStopOffsetEv),
    [aperture, tStopOffsetEv],
  );

  // Computed DoF values
  const formatA = useMemo(() => getSensorFormatById(formatId), [formatId]);
  const formatB = useMemo(
    () => getSensorFormatById(targetFormatId),
    [targetFormatId],
  );

  const dofResult = useMemo(
    () =>
      calculateDof({
        format: formatA,
        focalLengthMm,
        aperture,
        focusDistanceM,
        cocMm: customCocMm ?? undefined,
      }),
    [formatA, focalLengthMm, aperture, focusDistanceM, customCocMm],
  );

  // Computed Equivalence values
  const eqResult = useMemo(
    () =>
      calculateEquivalence({
        formatA,
        formatB,
        focalLengthA: focalLengthMm,
        apertureA: aperture,
        isoA: iso,
      }),
    [formatA, formatB, focalLengthMm, aperture, iso],
  );

  // Related documents from index
  const relatedDocs = useMemo(
    () => (index ? getDocsForTool("exposure-dof-calc", index.docs) : []),
    [index],
  );

  // Handlers with EV-lock reciprocity solver
  const updateExposureParam = (param: ExposureParam, newValue: number) => {
    setClampWarning(null);
    if (!evLocked) {
      if (param === "aperture") setAperture(newValue);
      if (param === "shutter") setShutterSeconds(newValue);
      if (param === "iso") setIso(newValue);
      return;
    }

    // Determine which remaining parameter should compensate
    const allParams: ExposureParam[] = ["aperture", "shutter", "iso"];
    const candidates = allParams.filter((p) => p !== param && p !== fixedParam);
    const adjustParam: ExposureParam =
      candidates[0] ?? (param === "shutter" ? "aperture" : "shutter");

    const nextA = param === "aperture" ? newValue : aperture;
    const nextT = param === "shutter" ? newValue : shutterSeconds;
    const nextIso = param === "iso" ? newValue : iso;

    const solved = solveReciprocity({
      lockedEv100,
      aperture: nextA,
      shutterSeconds: nextT,
      iso: nextIso,
      adjustParam,
      granularity,
    });

    setAperture(solved.aperture);
    setShutterSeconds(solved.shutterSeconds);
    setIso(solved.iso);
    if (solved.clamped) {
      setClampWarning(
        t(locale, "edc.rec.clampedNotice", {
          param: t(locale, `edc.param.${adjustParam}`),
        }),
      );
    }
  };

  const handleToggleLock = () => {
    setClampWarning(null);
    if (!evLocked) {
      setLockedEv100(currentEv100);
      setEvLocked(true);
    } else {
      setEvLocked(false);
    }
  };

  const handleApplyScene = (
    preset: (typeof LIGHTING_SCENE_PRESETS)[number],
  ) => {
    setClampWarning(null);
    setAperture(preset.aperture);
    setShutterSeconds(preset.shutterSeconds);
    setIso(preset.iso);
    if (evLocked) {
      setLockedEv100(
        calculateEv100(preset.aperture, preset.shutterSeconds, preset.iso),
      );
    }
  };

  const handleResetAll = () => {
    setClampWarning(null);
    setEvLocked(false);
    setAperture(2.8);
    setShutterSeconds(1 / 125);
    setIso(100);
    setNdStops(0);
    setTStopOffsetEv(0);
    setFormatId("ff-35mm");
    setTargetFormatId("mft-20");
    setFocalLengthMm(50);
    setFocusDistanceM(2.0);
    setCustomCocMm(null);
  };

  const handleSwapFormats = () => {
    const prevA = formatId;
    setFormatId(targetFormatId);
    setTargetFormatId(prevA);
    setCustomCocMm(null);
  };

  return (
    <div className="vk-edc" data-mode={mode}>
      {/* Optional Launch Context Banner */}
      {context?.sourceDocId && onNavigateDoc && (
        <div className="vk-edc-source-banner">
          <span className="vk-edc-section-label">
            {t(locale, "edc.banner.from", { id: context.sourceDocId })}
          </span>
          <button
            type="button"
            className="vk-action-link"
            onClick={() => onNavigateDoc(context.sourceDocId!)}
          >
            <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>
              {t(locale, "tools.backToNote", { id: context.sourceDocId })}
            </span>
          </button>
        </div>
      )}

      {/* Header */}
      <header className="vk-edc-header">
        <div className="vk-edc-header-top">
          <div>
            <p className="vk-eyebrow">{t(locale, "edc.eyebrow")}</p>
            <h1 className="vk-edc-title">
              {t(locale, "tools.exposure-dof-calc.title")}
            </h1>
            <p className="vk-edc-deck">{t(locale, "edc.deck")}</p>
          </div>
          <button
            type="button"
            className="vk-edc-chip"
            onClick={handleResetAll}
          >
            <RotateCcw size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>{t(locale, "edc.reset")}</span>
          </button>
        </div>
      </header>

      {/* Top Segmented Mode Switch */}
      <div
        className="vk-edc-tabs"
        role="tablist"
        aria-label={t(locale, "edc.tabs.label")}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reciprocity"}
          data-active={activeTab === "reciprocity"}
          className="vk-edc-tab"
          onClick={() => setActiveTab("reciprocity")}
        >
          {t(locale, "edc.tab.reciprocity")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "dof"}
          data-active={activeTab === "dof"}
          className="vk-edc-tab"
          onClick={() => setActiveTab("dof")}
        >
          {t(locale, "edc.tab.dof")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "equivalence"}
          data-active={activeTab === "equivalence"}
          className="vk-edc-tab"
          onClick={() => setActiveTab("equivalence")}
        >
          {t(locale, "edc.tab.equivalence")}
        </button>
      </div>

      {/* ================================================================== */}
      {/* TAB 1: RECIPROCITY & EV                                            */}
      {/* ================================================================== */}
      {activeTab === "reciprocity" && (
        <div className="vk-edc-grid">
          {/* Left Column: Exposure Controls */}
          <section className="vk-edc-panel">
            <div className="vk-edc-section-head">
              <span className="vk-edc-section-label">
                {t(locale, "edc.rec.controlsTitle")}
              </span>
              <div className="vk-edc-chips">
                <button
                  type="button"
                  className="vk-edc-chip"
                  data-active={granularity === "third"}
                  onClick={() => setGranularity("third")}
                >
                  {t(locale, "edc.rec.stepThird")}
                </button>
                <button
                  type="button"
                  className="vk-edc-chip"
                  data-active={granularity === "full"}
                  onClick={() => setGranularity("full")}
                >
                  {t(locale, "edc.rec.stepFull")}
                </button>
              </div>
            </div>

            {/* Lock EV & Fixed Parameter Bar */}
            <div className="vk-edc-lock-bar">
              <button
                type="button"
                className="vk-edc-lock-toggle"
                data-locked={evLocked}
                onClick={handleToggleLock}
              >
                {evLocked ? (
                  <Lock size={12} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Unlock size={12} strokeWidth={2} aria-hidden="true" />
                )}
                <span>
                  {evLocked
                    ? t(locale, "edc.rec.evLocked", {
                        ev: lockedEv100.toFixed(2),
                      })
                    : t(locale, "edc.rec.lockEv")}
                </span>
              </button>

              {evLocked && (
                <div className="vk-edc-chips">
                  <span className="vk-edc-section-label">
                    {t(locale, "edc.rec.fixLabel")}
                  </span>
                  {(["iso", "aperture", "shutter"] as const).map((param) => (
                    <button
                      key={param}
                      type="button"
                      className="vk-edc-chip"
                      data-active={fixedParam === param}
                      onClick={() => setFixedParam(param)}
                    >
                      {t(locale, `edc.param.${param}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Aperture Control */}
            <div
              className="vk-edc-control"
              data-fixed={evLocked && fixedParam === "aperture"}
            >
              <div className="vk-edc-control-row">
                <label
                  htmlFor="edc-aperture-range"
                  className="vk-edc-control-name"
                >
                  {t(locale, "edc.param.aperture")}
                </label>
                <div className="vk-edc-value-group">
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.decreaseAperture")}
                    disabled={apertureIdx <= 0}
                    onClick={() =>
                      updateExposureParam(
                        "aperture",
                        apertureStops[Math.max(0, apertureIdx - 1)],
                      )
                    }
                  >
                    −
                  </button>
                  <span className="vk-edc-value-readout">
                    {formatAperture(aperture)}
                  </span>
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.increaseAperture")}
                    disabled={apertureIdx >= apertureStops.length - 1}
                    onClick={() =>
                      updateExposureParam(
                        "aperture",
                        apertureStops[
                          Math.min(apertureStops.length - 1, apertureIdx + 1)
                        ],
                      )
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="edc-aperture-range"
                type="range"
                className="vk-edc-range"
                min={0}
                max={apertureStops.length - 1}
                step={1}
                value={apertureIdx}
                onChange={(e) =>
                  updateExposureParam(
                    "aperture",
                    apertureStops[Number(e.target.value)],
                  )
                }
              />
            </div>

            {/* Shutter Control */}
            <div
              className="vk-edc-control"
              data-fixed={evLocked && fixedParam === "shutter"}
            >
              <div className="vk-edc-control-row">
                <label
                  htmlFor="edc-shutter-range"
                  className="vk-edc-control-name"
                >
                  {t(locale, "edc.param.shutter")}
                </label>
                <div className="vk-edc-value-group">
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.decreaseShutter")}
                    disabled={shutterIdx <= 0}
                    onClick={() =>
                      updateExposureParam(
                        "shutter",
                        shutterStops[Math.max(0, shutterIdx - 1)].seconds,
                      )
                    }
                  >
                    −
                  </button>
                  <span className="vk-edc-value-readout">
                    {shutterStops[shutterIdx]?.label ??
                      formatShutterDuration(shutterSeconds)}
                  </span>
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.increaseShutter")}
                    disabled={shutterIdx >= shutterStops.length - 1}
                    onClick={() =>
                      updateExposureParam(
                        "shutter",
                        shutterStops[
                          Math.min(shutterStops.length - 1, shutterIdx + 1)
                        ].seconds,
                      )
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="edc-shutter-range"
                type="range"
                className="vk-edc-range"
                min={0}
                max={shutterStops.length - 1}
                step={1}
                value={shutterIdx}
                onChange={(e) =>
                  updateExposureParam(
                    "shutter",
                    shutterStops[Number(e.target.value)].seconds,
                  )
                }
              />
            </div>

            {/* ISO Control */}
            <div
              className="vk-edc-control"
              data-fixed={evLocked && fixedParam === "iso"}
            >
              <div className="vk-edc-control-row">
                <label htmlFor="edc-iso-range" className="vk-edc-control-name">
                  {t(locale, "edc.param.iso")}
                </label>
                <div className="vk-edc-value-group">
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.decreaseIso")}
                    disabled={isoIdx <= 0}
                    onClick={() =>
                      updateExposureParam(
                        "iso",
                        isoStops[Math.max(0, isoIdx - 1)],
                      )
                    }
                  >
                    −
                  </button>
                  <span className="vk-edc-value-readout">{`ISO ${iso}`}</span>
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.increaseIso")}
                    disabled={isoIdx >= isoStops.length - 1}
                    onClick={() =>
                      updateExposureParam(
                        "iso",
                        isoStops[Math.min(isoStops.length - 1, isoIdx + 1)],
                      )
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="edc-iso-range"
                type="range"
                className="vk-edc-range"
                min={0}
                max={isoStops.length - 1}
                step={1}
                value={isoIdx}
                onChange={(e) =>
                  updateExposureParam("iso", isoStops[Number(e.target.value)])
                }
              />
            </div>

            {clampWarning && (
              <div className="vk-edc-callout vk-edc-callout-warn">
                <span className="vk-edc-callout-body">{clampWarning}</span>
              </div>
            )}

            {/* Collapsible ND Filter & T-Stop Compensation */}
            <button
              type="button"
              className="vk-edc-disclosure-btn"
              aria-expanded={ndPanelOpen}
              onClick={() => setNdPanelOpen((v) => !v)}
            >
              <span>{t(locale, "edc.nd.toggle")}</span>
              {ndPanelOpen ? (
                <ChevronUp size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            {ndPanelOpen && (
              <div className="vk-edc-control">
                <div className="vk-edc-control-row">
                  <span className="vk-edc-control-name">
                    {t(locale, "edc.nd.filterLabel")}
                  </span>
                  <span className="vk-edc-value-readout">
                    {ndStops === 0
                      ? "0 EV"
                      : `−${ndStops.toFixed(1)} EV (2^${ndStops})`}
                  </span>
                </div>
                <div className="vk-edc-chips">
                  {ND_FILTER_PRESETS.map((nd) => (
                    <button
                      key={nd.id}
                      type="button"
                      className="vk-edc-chip vk-edc-mono"
                      data-active={Math.abs(ndStops - nd.stops) < 0.01}
                      onClick={() => setNdStops(nd.stops)}
                    >
                      {nd.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  aria-label={t(locale, "edc.nd.customStops")}
                  className="vk-edc-range"
                  min={0}
                  max={16}
                  step={0.5}
                  value={ndStops}
                  onChange={(e) => setNdStops(Number(e.target.value))}
                />

                <div
                  className="vk-edc-control-row"
                  style={{ marginTop: "6px" }}
                >
                  <label
                    htmlFor="edc-tstop-range"
                    className="vk-edc-control-name"
                  >
                    {t(locale, "edc.nd.tStopLoss")}
                  </label>
                  <span className="vk-edc-value-readout">
                    {tStopOffsetEv === 0
                      ? "0.0 EV"
                      : `${tStopOffsetEv.toFixed(1)} EV`}
                  </span>
                </div>
                <input
                  id="edc-tstop-range"
                  type="range"
                  className="vk-edc-range"
                  min={-1.5}
                  max={0}
                  step={0.1}
                  value={tStopOffsetEv}
                  onChange={(e) => setTStopOffsetEv(Number(e.target.value))}
                />
              </div>
            )}
          </section>

          {/* Right Column: Live EV Readout, Scene Presets, ND Result & SVG */}
          <section className="vk-edc-panel vk-edc-panel-base">
            <div className="vk-edc-hero-readout">
              <div>
                <div className="vk-edc-section-label">
                  {t(locale, "edc.rec.ev100Label")}
                </div>
                <div className="vk-edc-hero-num">
                  {`EV ${currentEv100.toFixed(2)}`}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="vk-edc-section-label">
                  {t(locale, "edc.rec.sceneMatch")}
                </div>
                <div
                  className="vk-edc-mono"
                  style={{ fontSize: "13px", marginTop: "4px" }}
                >
                  {tDynamic(
                    locale,
                    `edc.scene.${matchedSceneId}`,
                    matchedSceneId,
                  )}
                </div>
              </div>
            </div>

            {/* Scene Quick Presets */}
            <div>
              <div
                className="vk-edc-section-label"
                style={{ marginBottom: "6px" }}
              >
                {t(locale, "edc.rec.scenePresets")}
              </div>
              <div className="vk-edc-chips">
                {LIGHTING_SCENE_PRESETS.map((scene) => (
                  <button
                    key={scene.id}
                    type="button"
                    className="vk-edc-chip vk-edc-chip-signal"
                    data-active={matchedSceneId === scene.id}
                    onClick={() => handleApplyScene(scene)}
                  >
                    <span>
                      {tDynamic(locale, `edc.scene.${scene.id}`, scene.id)}
                    </span>
                    <span className="vk-edc-mono">{`EV${scene.ev100}`}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* SVG EV Scale */}
            <div className="vk-edc-diagram">
              <EvScaleSvg
                ev100={currentEv100}
                ndStops={ndStops}
                tStopOffsetEv={tStopOffsetEv}
                locale={locale}
              />
            </div>

            {/* ND & T-Stop Output Metrics */}
            <div className="vk-edc-metrics">
              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.nd.targetShutter")}
                </span>
                <span className="vk-edc-metric-value">
                  {ndResult.nearestStandardLabel}
                </span>
                <span className="vk-edc-metric-sub">
                  {`${formatShutterDuration(shutterSeconds)} → ${ndResult.formattedTarget}`}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.nd.effectiveTStop")}
                </span>
                <span className="vk-edc-metric-value">
                  {`T${effectiveTStop.toFixed(2)}`}
                </span>
                <span className="vk-edc-metric-sub">
                  {`${formatAperture(aperture)} (${tStopOffsetEv === 0 ? "0.0" : tStopOffsetEv.toFixed(1)} EV)`}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: DOF & HYPERFOCAL                                            */}
      {/* ================================================================== */}
      {activeTab === "dof" && (
        <div className="vk-edc-grid">
          {/* Left Column: Optical Parameters */}
          <section className="vk-edc-panel">
            <div className="vk-edc-section-head">
              <span className="vk-edc-section-label">
                {t(locale, "edc.dof.controlsTitle")}
              </span>
              <span className="vk-edc-mono" style={{ fontSize: "11px" }}>
                {`${formatA.widthMm}×${formatA.heightMm}mm · ${formatA.cropFactor.toFixed(2)}×`}
              </span>
            </div>

            {/* Sensor Format */}
            <div className="vk-edc-control">
              <label htmlFor="edc-dof-format" className="vk-edc-control-name">
                {t(locale, "edc.param.format")}
              </label>
              <select
                id="edc-dof-format"
                className="vk-edc-select"
                value={formatId}
                onChange={(e) => {
                  setFormatId(e.target.value);
                  setCustomCocMm(null);
                }}
              >
                {SENSOR_FORMATS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {`${tDynamic(locale, `edc.format.${fmt.id}`, fmt.id)} (${fmt.widthMm}×${fmt.heightMm}mm · ${fmt.cropFactor.toFixed(2)}×)`}
                  </option>
                ))}
              </select>
            </div>

            {/* Focal Length */}
            <div className="vk-edc-control">
              <div className="vk-edc-control-row">
                <label htmlFor="edc-dof-focal" className="vk-edc-control-name">
                  {t(locale, "edc.param.focalLength")}
                </label>
                <span className="vk-edc-value-readout">
                  {`${focalLengthMm} mm`}
                </span>
              </div>
              <input
                id="edc-dof-focal"
                type="range"
                className="vk-edc-range"
                min={10}
                max={400}
                step={1}
                value={focalLengthMm}
                onChange={(e) => setFocalLengthMm(Number(e.target.value))}
              />
              <div className="vk-edc-chips">
                {COMMON_FOCAL_LENGTHS.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    className="vk-edc-chip vk-edc-mono"
                    data-active={focalLengthMm === fl}
                    onClick={() => setFocalLengthMm(fl)}
                  >
                    {`${fl}mm`}
                  </button>
                ))}
              </div>
            </div>

            {/* Aperture (Shared) */}
            <div className="vk-edc-control">
              <div className="vk-edc-control-row">
                <label
                  htmlFor="edc-dof-aperture"
                  className="vk-edc-control-name"
                >
                  {t(locale, "edc.param.aperture")}
                </label>
                <div className="vk-edc-value-group">
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.decreaseAperture")}
                    disabled={apertureIdx <= 0}
                    onClick={() =>
                      setAperture(apertureStops[Math.max(0, apertureIdx - 1)])
                    }
                  >
                    −
                  </button>
                  <span className="vk-edc-value-readout">
                    {formatAperture(aperture)}
                  </span>
                  <button
                    type="button"
                    className="vk-edc-step-btn"
                    aria-label={t(locale, "edc.rec.increaseAperture")}
                    disabled={apertureIdx >= apertureStops.length - 1}
                    onClick={() =>
                      setAperture(
                        apertureStops[
                          Math.min(apertureStops.length - 1, apertureIdx + 1)
                        ],
                      )
                    }
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="edc-dof-aperture"
                type="range"
                className="vk-edc-range"
                min={0}
                max={apertureStops.length - 1}
                step={1}
                value={apertureIdx}
                onChange={(e) =>
                  setAperture(apertureStops[Number(e.target.value)])
                }
              />
            </div>

            {/* Focus Distance (Logarithmic 0.3m ~ 100m) */}
            <div className="vk-edc-control">
              <div className="vk-edc-control-row">
                <label
                  htmlFor="edc-dof-distance"
                  className="vk-edc-control-name"
                >
                  {t(locale, "edc.param.focusDistance")}
                </label>
                <div className="vk-edc-value-group">
                  <input
                    type="number"
                    aria-label={t(locale, "edc.param.focusDistance")}
                    className="vk-edc-input vk-edc-input-mono"
                    min={0.1}
                    max={500}
                    step={0.1}
                    value={focusDistanceM}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v > 0) setFocusDistanceM(v);
                    }}
                  />
                  <span className="vk-edc-mono" style={{ fontSize: "12px" }}>
                    m
                  </span>
                </div>
              </div>
              <input
                id="edc-dof-distance"
                type="range"
                className="vk-edc-range"
                min={0}
                max={1}
                step={0.005}
                value={focusToSlider(focusDistanceM)}
                onChange={(e) =>
                  setFocusDistanceM(sliderToFocus(Number(e.target.value)))
                }
              />
              <div className="vk-edc-control-row">
                <span
                  className="vk-edc-mono"
                  style={{ fontSize: "10px", color: "var(--vk-text-muted)" }}
                >
                  0.3m — 100m (log)
                </span>
                <button
                  type="button"
                  className="vk-edc-chip"
                  onClick={() =>
                    setFocusDistanceM(
                      Math.round(dofResult.hyperfocalM * 100) / 100,
                    )
                  }
                >
                  {t(locale, "edc.dof.setHyperfocal")}
                </button>
              </div>
            </div>

            {/* Advanced: Custom Circle of Confusion */}
            <button
              type="button"
              className="vk-edc-disclosure-btn"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((v) => !v)}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Sliders size={12} strokeWidth={1.75} aria-hidden="true" />
                {t(locale, "edc.dof.advancedCoc")}
              </span>
              {advancedOpen ? (
                <ChevronUp size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            {advancedOpen && (
              <div className="vk-edc-control">
                <div className="vk-edc-control-row">
                  <label
                    htmlFor="edc-coc-input"
                    className="vk-edc-control-name"
                  >
                    {t(locale, "edc.dof.cocLabel")}
                  </label>
                  <div className="vk-edc-value-group">
                    <input
                      id="edc-coc-input"
                      type="number"
                      className="vk-edc-input vk-edc-input-mono"
                      min={0.005}
                      max={0.1}
                      step={0.001}
                      value={dofResult.cocMm}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 0.003) setCustomCocMm(v);
                      }}
                    />
                    <span className="vk-edc-mono" style={{ fontSize: "12px" }}>
                      mm
                    </span>
                  </div>
                </div>
                <div className="vk-edc-control-row">
                  <span
                    className="vk-edc-mono"
                    style={{
                      fontSize: "11px",
                      color: "var(--vk-text-secondary)",
                    }}
                  >
                    {`${t(locale, "edc.dof.cocDefault")}: ${formatA.defaultCocMm.toFixed(3)} mm`}
                  </span>
                  {customCocMm !== null && (
                    <button
                      type="button"
                      className="vk-edc-chip"
                      onClick={() => setCustomCocMm(null)}
                    >
                      {t(locale, "edc.reset")}
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Right Column: SVG Optical Ruler & Key Metrics */}
          <section className="vk-edc-panel vk-edc-panel-base">
            <div className="vk-edc-section-head">
              <span className="vk-edc-section-label">
                {t(locale, "edc.dof.diagramTitle")}
              </span>
              <span className="vk-edc-mono" style={{ fontSize: "11px" }}>
                {`CoC ${dofResult.cocMm.toFixed(3)}mm`}
              </span>
            </div>

            <div className="vk-edc-diagram">
              <DofRulerSvg
                focusDistanceM={focusDistanceM}
                nearLimitM={dofResult.nearLimitM}
                farLimitM={dofResult.farLimitM}
                hyperfocalM={dofResult.hyperfocalM}
                isInfinite={dofResult.isInfinite}
                frontPercent={dofResult.frontPercent}
                rearPercent={dofResult.rearPercent}
                locale={locale}
              />
            </div>

            <div className="vk-edc-metrics">
              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.dof.totalDof")}
                </span>
                <span className="vk-edc-metric-value">
                  {formatDistanceMeters(dofResult.totalDofM)}
                </span>
                <span className="vk-edc-metric-sub">
                  {dofResult.isInfinite
                    ? `${t(locale, "edc.dof.front")} ${formatDistanceMeters(dofResult.frontDofM)} · ∞`
                    : `${dofResult.frontPercent.toFixed(0)}% / ${dofResult.rearPercent.toFixed(0)}%`}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.dof.sharpRange")}
                </span>
                <span className="vk-edc-metric-value">
                  {`${formatDistanceMeters(dofResult.nearLimitM)} – ${formatDistanceMeters(dofResult.farLimitM)}`}
                </span>
                <span className="vk-edc-metric-sub">
                  {`s = ${formatDistanceMeters(focusDistanceM)}`}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.dof.hyperfocal")}
                </span>
                <span className="vk-edc-metric-value">
                  {formatDistanceMeters(dofResult.hyperfocalM)}
                </span>
                <span className="vk-edc-metric-sub">
                  {`${t(locale, "edc.dof.hyperNear")}: ${formatDistanceMeters(dofResult.hyperfocalM / 2)} – ∞`}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.dof.fovLabel")}
                </span>
                <span className="vk-edc-metric-value">
                  {`${dofResult.fovHorizontalDeg.toFixed(1)}° × ${dofResult.fovVerticalDeg.toFixed(1)}°`}
                </span>
                <span className="vk-edc-metric-sub">
                  {`${t(locale, "edc.dof.diagFov")} ${dofResult.fovDiagonalDeg.toFixed(1)}° · 35mm≈${Math.round(dofResult.equivalent35mmFocal)}mm`}
                </span>
              </div>
            </div>

            {dofResult.diffractionLimited && (
              <div className="vk-edc-callout vk-edc-callout-warn">
                <span className="vk-edc-callout-title">
                  {t(locale, "edc.dof.diffractionTitle")}
                </span>
                <p className="vk-edc-callout-body">
                  {t(locale, "edc.dof.diffractionBody", {
                    airy: dofResult.airyDiskMm.toFixed(3),
                    coc: dofResult.cocMm.toFixed(3),
                  })}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: CROSS-FORMAT EQUIVALENCE                                    */}
      {/* ================================================================== */}
      {activeTab === "equivalence" && (
        <div className="vk-edc-grid">
          {/* Left Column: System A & Target System B Inputs */}
          <section className="vk-edc-panel">
            <div className="vk-edc-section-head">
              <span className="vk-edc-section-label">
                {t(locale, "edc.eq.systemA")}
              </span>
              <button
                type="button"
                className="vk-edc-chip"
                onClick={handleSwapFormats}
              >
                <ArrowLeftRight
                  size={12}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{t(locale, "edc.eq.swap")}</span>
              </button>
            </div>

            {/* Format A */}
            <div className="vk-edc-control">
              <label htmlFor="edc-eq-format-a" className="vk-edc-control-name">
                {t(locale, "edc.eq.sourceFormat")}
              </label>
              <select
                id="edc-eq-format-a"
                className="vk-edc-select"
                value={formatId}
                onChange={(e) => {
                  setFormatId(e.target.value);
                  setCustomCocMm(null);
                }}
              >
                {SENSOR_FORMATS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {`${tDynamic(locale, `edc.format.${fmt.id}`, fmt.id)} (${fmt.cropFactor.toFixed(2)}×)`}
                  </option>
                ))}
              </select>
            </div>

            {/* Source Focal Length */}
            <div className="vk-edc-control">
              <div className="vk-edc-control-row">
                <label htmlFor="edc-eq-focal-a" className="vk-edc-control-name">
                  {t(locale, "edc.param.focalLength")}
                </label>
                <span className="vk-edc-value-readout">
                  {`${focalLengthMm} mm`}
                </span>
              </div>
              <input
                id="edc-eq-focal-a"
                type="range"
                className="vk-edc-range"
                min={10}
                max={400}
                step={1}
                value={focalLengthMm}
                onChange={(e) => setFocalLengthMm(Number(e.target.value))}
              />
            </div>

            {/* Source Aperture */}
            <div className="vk-edc-control">
              <div className="vk-edc-control-row">
                <label
                  htmlFor="edc-eq-aperture-a"
                  className="vk-edc-control-name"
                >
                  {t(locale, "edc.param.aperture")}
                </label>
                <span className="vk-edc-value-readout">
                  {formatAperture(aperture)}
                </span>
              </div>
              <input
                id="edc-eq-aperture-a"
                type="range"
                className="vk-edc-range"
                min={0}
                max={apertureStops.length - 1}
                step={1}
                value={apertureIdx}
                onChange={(e) =>
                  setAperture(apertureStops[Number(e.target.value)])
                }
              />
            </div>

            {/* Source ISO */}
            <div className="vk-edc-control">
              <div className="vk-edc-control-row">
                <label htmlFor="edc-eq-iso-a" className="vk-edc-control-name">
                  {t(locale, "edc.param.iso")}
                </label>
                <span className="vk-edc-value-readout">{`ISO ${iso}`}</span>
              </div>
              <input
                id="edc-eq-iso-a"
                type="range"
                className="vk-edc-range"
                min={0}
                max={isoStops.length - 1}
                step={1}
                value={isoIdx}
                onChange={(e) => setIso(isoStops[Number(e.target.value)])}
              />
            </div>

            {/* Target System B Format */}
            <div className="vk-edc-control">
              <label htmlFor="edc-eq-format-b" className="vk-edc-control-name">
                {t(locale, "edc.eq.targetFormat")}
              </label>
              <select
                id="edc-eq-format-b"
                className="vk-edc-select"
                value={targetFormatId}
                onChange={(e) => setTargetFormatId(e.target.value)}
              >
                {SENSOR_FORMATS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {`${tDynamic(locale, `edc.format.${fmt.id}`, fmt.id)} (${fmt.cropFactor.toFixed(2)}×)`}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Right Column: Physical Sensor Overlay SVG & Equivalence Metrics */}
          <section className="vk-edc-panel vk-edc-panel-base">
            <div className="vk-edc-section-head">
              <span className="vk-edc-section-label">
                {t(locale, "edc.eq.overlayTitle")}
              </span>
              <span className="vk-edc-mono" style={{ fontSize: "11px" }}>
                {`${t(locale, "edc.eq.areaRatio")}: ${eqResult.areaRatio.toFixed(2)}×`}
              </span>
            </div>

            <div className="vk-edc-diagram">
              <SensorOverlaySvg
                formatA={formatA}
                formatB={formatB}
                cropRatio={eqResult.cropRatio}
                locale={locale}
              />
            </div>

            <div className="vk-edc-metrics">
              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.eq.equivFocal")}
                </span>
                <span className="vk-edc-metric-value">
                  {`${eqResult.focalLengthB.toFixed(1)} mm`}
                </span>
                <span className="vk-edc-metric-sub">
                  {`${t(locale, "edc.dof.diagFov")} ${eqResult.fovDiagonalB.toFixed(1)}°`}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.eq.equivAperture")}
                </span>
                <span className="vk-edc-metric-value">
                  {formatAperture(eqResult.apertureB)}
                </span>
                <span className="vk-edc-metric-sub">
                  {t(locale, "edc.eq.equivApertureSub")}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.eq.equivIso")}
                </span>
                <span className="vk-edc-metric-value">
                  {`ISO ${Math.round(eqResult.isoB)}`}
                </span>
                <span className="vk-edc-metric-sub">
                  {t(locale, "edc.eq.equivIsoSub")}
                </span>
              </div>

              <div className="vk-edc-metric">
                <span className="vk-edc-metric-label">
                  {t(locale, "edc.eq.stopDiff")}
                </span>
                <span className="vk-edc-metric-value">
                  {formatSignedEv(eqResult.stopDifference)}
                </span>
                <span className="vk-edc-metric-sub">
                  {`k = ${eqResult.cropRatio.toFixed(2)}×`}
                </span>
              </div>
            </div>

            {/* Mandatory Clarification Callout: DoF Equivalence vs Physical Exposure */}
            <div className="vk-edc-callout">
              <span className="vk-edc-callout-title">
                {t(locale, "edc.eq.noticeTitle")}
              </span>
              <p className="vk-edc-callout-body">
                {t(locale, "edc.eq.noticeBody", {
                  physF: formatAperture(aperture),
                  equivF: formatAperture(eqResult.apertureB),
                })}
              </p>
            </div>
          </section>
        </div>
      )}

      {/* Related Theory Documents Footer */}
      {relatedDocs.length > 0 && onNavigateDoc && (
        <footer className="vk-edc-related">
          <span className="vk-edc-section-label">
            {t(locale, "edc.relatedDocs")}
          </span>
          <div className="vk-edc-doc-links">
            {relatedDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                className="vk-edc-doc-link"
                onClick={() => onNavigateDoc(doc.id)}
              >
                <span className="vk-edc-mono" style={{ fontSize: "11px" }}>
                  {doc.id}
                </span>
                <span>{doc.title}</span>
                <ArrowUpRight size={12} strokeWidth={1.6} aria-hidden="true" />
              </button>
            ))}
          </div>
        </footer>
      )}
    </div>
  );
}
