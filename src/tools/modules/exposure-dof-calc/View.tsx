import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Unlock,
  X,
} from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import { getDocsForTool } from "@/core/content-tool-bridge";
import type { ToolViewProps } from "@tools/types";
import {
  CAMERA_POSTURE_PRESETS,
  CUSTOM_SENSOR_ID,
  LIGHTING_SCENE_PRESETS,
  MAX_CAMERA_HEIGHT_M,
  MAX_PITCH_DEG,
  MAX_SENSOR_DIM_MM,
  MIN_CAMERA_HEIGHT_M,
  MIN_PITCH_DEG,
  MIN_SENSOR_DIM_MM,
  ND_FILTER_PRESETS,
  SENSOR_FORMATS,
  SUBJECT_POSTURE_PRESETS,
  calculateBackgroundBlur,
  calculateCameraGeometry,
  calculateDof,
  calculateEquivalence,
  calculateEv100,
  calculateForegroundBlur,
  calculateFramingPerspective,
  calculateNdCompensation,
  calculateNormalizedBlurDisc,
  calculateTStop,
  createCustomSensorFormat,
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
  getSubjectPosturePreset,
  matchCameraPosture,
  matchLightingSceneId,
  solveReciprocity,
  type ExposureParam,
  type SensorFormat,
  type StepGranularity,
  type SubjectPostureId,
} from "./logic";
import DofSceneCanvas, {
  MiniViewfinderSvg,
  computeMaxFocusScaleM,
  focusToSlider,
  sliderToFocus,
  type DofViewMode,
} from "./DofSceneCanvas";

type CalcTab = "reciprocity" | "dof" | "equivalence";

const DOF_PANEL_STORAGE_KEY = "vk-edc-dof-panel-collapsed";
const COMPACT_FOCAL_PRESETS = [24, 35, 50, 85, 135, 200] as const;

const DOF_QUICK_SETUPS = [
  { id: "street35", label: "35 f/5.6", focal: 35, aperture: 5.6, dist: 3.0, bg: 18 },
  { id: "port50", label: "50 f/1.4", focal: 50, aperture: 1.4, dist: 2.0, bg: 10 },
  { id: "head85", label: "85 f/1.8", focal: 85, aperture: 1.8, dist: 2.5, bg: 12 },
  { id: "land24", label: "24 f/11", focal: 24, aperture: 11, dist: 1.8, bg: 40 },
] as const;

function readSavedPanelCollapsed(): boolean {
  try {
    return window.localStorage.getItem(DOF_PANEL_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getShortFormatCode(fmt: SensorFormat): string {
  switch (fmt.id) {
    case "mf-44x33":
      return "MF 44×33";
    case "ff-35mm":
      return "FF 36×24";
    case "apsc-15":
      return "APS-C 1.5×";
    case "apsc-16":
      return "APS-C 1.6×";
    case "mft-20":
      return "MFT 2×";
    case "inch-1":
      return '1" 2.7×';
    case CUSTOM_SENSOR_ID:
      return `Custom ${fmt.widthMm}×${fmt.heightMm}`;
    default:
      return `${fmt.widthMm}×${fmt.heightMm}`;
  }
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
  const maxRefW = Math.max(44, formatA.widthMm, formatB.widthMm);
  const maxRefH = Math.max(33, formatA.heightMm, formatB.heightMm);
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
  const [customSensorW, setCustomSensorW] = useState<number>(36);
  const [customSensorH, setCustomSensorH] = useState<number>(24);
  const [customWDraft, setCustomWDraft] = useState<string>("36");
  const [customHDraft, setCustomHDraft] = useState<string>("24");
  const [focalLengthMm, setFocalLengthMm] = useState<number>(50);
  const [focusDistanceM, setFocusDistanceM] = useState<number>(2.0);
  const [dofViewMode, setDofViewMode] = useState<DofViewMode>("scene");
  const [cameraHeightM, setCameraHeightM] = useState<number>(1.65);
  const [subjectPosture, setSubjectPosture] =
    useState<SubjectPostureId>("stand");
  const [autoAim, setAutoAim] = useState<boolean>(true);
  const [manualPitchDeg, setManualPitchDeg] = useState<number>(0);
  const [showFgRef, setShowFgRef] = useState<boolean>(true);
  const [fgDistanceM, setFgDistanceM] = useState<number>(0.9);
  const [showBgRef, setShowBgRef] = useState<boolean>(true);
  const [bgDistanceM, setBgDistanceM] = useState<number>(12.0);
  const [customCocMm, setCustomCocMm] = useState<number | null>(null);

  // DoF Studio visual-first layout & 3-tier panel state
  const [dofPanelCollapsed, setDofPanelCollapsed] = useState<boolean>(() =>
    readSavedPanelCollapsed(),
  );
  const [vfOpen, setVfOpen] = useState<boolean>(true);
  const [stagingOpen, setStagingOpen] = useState<boolean>(true);
  const [setupOpen, setSetupOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DOF_PANEL_STORAGE_KEY,
        dofPanelCollapsed ? "1" : "0",
      );
    } catch {
      // ignore storage errors in restricted micro-frontend hosts
    }
  }, [dofPanelCollapsed]);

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
  const customSensorFormat = useMemo(
    () => createCustomSensorFormat(customSensorW, customSensorH),
    [customSensorW, customSensorH],
  );
  const formatA = useMemo(
    () => getSensorFormatById(formatId, customSensorFormat),
    [formatId, customSensorFormat],
  );
  const formatB = useMemo(
    () => getSensorFormatById(targetFormatId, customSensorFormat),
    [targetFormatId, customSensorFormat],
  );

  const commitCustomSensorW = () => {
    const parsed = Number(customWDraft.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      const clamped =
        Math.round(
          Math.max(MIN_SENSOR_DIM_MM, Math.min(MAX_SENSOR_DIM_MM, parsed)) *
            100,
        ) / 100;
      setCustomSensorW(clamped);
      setCustomWDraft(String(clamped));
    } else {
      setCustomWDraft(String(customSensorW));
    }
  };

  const commitCustomSensorH = () => {
    const parsed = Number(customHDraft.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      const clamped =
        Math.round(
          Math.max(MIN_SENSOR_DIM_MM, Math.min(MAX_SENSOR_DIM_MM, parsed)) *
            100,
        ) / 100;
      setCustomSensorH(clamped);
      setCustomHDraft(String(clamped));
    } else {
      setCustomHDraft(String(customSensorH));
    }
  };

  const activeCamPosture = useMemo(
    () => matchCameraPosture(cameraHeightM),
    [cameraHeightM],
  );
  const activeSubjectPreset = useMemo(
    () => getSubjectPosturePreset(subjectPosture),
    [subjectPosture],
  );

  const cameraGeo = useMemo(
    () =>
      calculateCameraGeometry({
        groundDistanceM: focusDistanceM,
        cameraHeightM,
        subjectAimHeightM: activeSubjectPreset.aimHeightM,
        autoAim,
        manualPitchDeg,
      }),
    [
      focusDistanceM,
      cameraHeightM,
      activeSubjectPreset.aimHeightM,
      autoAim,
      manualPitchDeg,
    ],
  );

  const dofResult = useMemo(
    () =>
      calculateDof({
        format: formatA,
        focalLengthMm,
        aperture,
        focusDistanceM: cameraGeo.effectiveFocusDistanceM,
        cocMm: customCocMm ?? undefined,
      }),
    [
      formatA,
      focalLengthMm,
      aperture,
      cameraGeo.effectiveFocusDistanceM,
      customCocMm,
    ],
  );

  const framingResult = useMemo(
    () =>
      calculateFramingPerspective({
        fovVerticalDeg: dofResult.fovVerticalDeg,
        pitchDeg: cameraGeo.effectivePitchDeg,
        cameraHeightM,
        subjectHeightM: activeSubjectPreset.heightM,
        groundDistanceM: focusDistanceM,
      }),
    [
      dofResult.fovVerticalDeg,
      cameraGeo.effectivePitchDeg,
      cameraHeightM,
      activeSubjectPreset.heightM,
      focusDistanceM,
    ],
  );

  const maxFocusScaleM = useMemo(
    () => computeMaxFocusScaleM(dofResult.hyperfocalM, focusDistanceM),
    [dofResult.hyperfocalM, focusDistanceM],
  );

  const maxAllowedFgM = Math.max(
    0.15,
    Math.round((focusDistanceM - 0.05) * 100) / 100,
  );
  const effectiveFgDistanceM = Math.max(
    0.15,
    Math.min(maxAllowedFgM, fgDistanceM),
  );
  const effectiveBgDistanceM = Math.max(focusDistanceM, bgDistanceM);

  const fgBlurResult = useMemo(
    () =>
      calculateForegroundBlur({
        focalLengthMm,
        aperture,
        focusDistanceM: cameraGeo.effectiveFocusDistanceM,
        fgDistanceM: effectiveFgDistanceM,
        cocMm: dofResult.cocMm,
        nearLimitM: dofResult.nearLimitM,
      }),
    [
      focalLengthMm,
      aperture,
      cameraGeo.effectiveFocusDistanceM,
      effectiveFgDistanceM,
      dofResult.cocMm,
      dofResult.nearLimitM,
    ],
  );

  const bgBlurResult = useMemo(
    () =>
      calculateBackgroundBlur({
        focalLengthMm,
        aperture,
        focusDistanceM: cameraGeo.effectiveFocusDistanceM,
        bgDistanceM: effectiveBgDistanceM,
        cocMm: dofResult.cocMm,
        farLimitM: dofResult.farLimitM,
        isInfinite: dofResult.isInfinite,
      }),
    [
      focalLengthMm,
      aperture,
      cameraGeo.effectiveFocusDistanceM,
      effectiveBgDistanceM,
      dofResult.cocMm,
      dofResult.farLimitM,
      dofResult.isInfinite,
    ],
  );

  // Normalized multi-plane blur discs for MiniViewfinderSvg (background bokeh + foreground edge)
  const vfBgBlurNorm = useMemo(
    () =>
      calculateNormalizedBlurDisc({
        focalLengthMm,
        aperture,
        focusDistanceM: cameraGeo.effectiveFocusDistanceM,
        planeDistanceM: effectiveBgDistanceM,
        sensorHeightMm: formatA.heightMm,
        cocMm: dofResult.cocMm,
      }),
    [
      focalLengthMm,
      aperture,
      cameraGeo.effectiveFocusDistanceM,
      effectiveBgDistanceM,
      formatA.heightMm,
      dofResult.cocMm,
    ],
  );

  const vfFgBlurNorm = useMemo(
    () =>
      calculateNormalizedBlurDisc({
        focalLengthMm,
        aperture,
        focusDistanceM: cameraGeo.effectiveFocusDistanceM,
        planeDistanceM: effectiveFgDistanceM,
        sensorHeightMm: formatA.heightMm,
        cocMm: dofResult.cocMm,
      }),
    [
      focalLengthMm,
      aperture,
      cameraGeo.effectiveFocusDistanceM,
      effectiveFgDistanceM,
      formatA.heightMm,
      dofResult.cocMm,
    ],
  );

  const safeShutterDenom = Math.max(1, Math.round(dofResult.equivalent35mmFocal));
  const hasHandheldShakeRisk = shutterSeconds > 1 / safeShutterDenom + 1e-6;

  const handleFocusDistanceChange = (nextMeters: number) => {
    setFocusDistanceM(nextMeters);
    setBgDistanceM((prev) => Math.max(prev, nextMeters));
    setFgDistanceM((prev) =>
      Math.max(
        0.15,
        Math.min(prev, Math.max(0.15, Math.round((nextMeters - 0.05) * 100) / 100)),
      ),
    );
  };

  const handleSnapHyperfocal = () => {
    // Use ceil so rounding never falls below H and always satisfies s >= H (Df = ∞)
    const snapped = Math.ceil(dofResult.hyperfocalM * 100) / 100;
    handleFocusDistanceChange(snapped);
  };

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

  const handleResetDofParams = () => {
    setAperture(2.8);
    setFormatId("ff-35mm");
    setCustomSensorW(36);
    setCustomSensorH(24);
    setCustomWDraft("36");
    setCustomHDraft("24");
    setFocalLengthMm(50);
    setFocusDistanceM(2.0);
    setCameraHeightM(1.65);
    setSubjectPosture("stand");
    setAutoAim(true);
    setManualPitchDeg(0);
    setShowFgRef(true);
    setFgDistanceM(0.9);
    setBgDistanceM(12.0);
    setShowBgRef(true);
    setCustomCocMm(null);
  };

  const handleResetAll = () => {
    setClampWarning(null);
    setEvLocked(false);
    setShutterSeconds(1 / 125);
    setIso(100);
    setNdStops(0);
    setTStopOffsetEv(0);
    setTargetFormatId("mft-20");
    handleResetDofParams();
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
      {/* TAB 2: DOF & HYPERFOCAL (VISUAL-FIRST STUDIO WORKBENCH)            */}
      {/* ================================================================== */}
      {activeTab === "dof" && (
        <div
          className="vk-edc-dof-studio"
          data-panel-collapsed={dofPanelCollapsed}
        >
          {/* MAIN VISUAL STAGE (>=70% width on desktop, 100% when collapsed) */}
          <section className="vk-edc-dof-stage">
            {/* Compact Stage Micro-Toolbar */}
            <div className="vk-edc-stage-bar vk-scrollbar-hidden">
              <div className="vk-edc-stage-bar-left">
                <span className="vk-edc-section-label">
                  {t(locale, "edc.dof.diagramTitle")}
                </span>
                <span className="vk-edc-mono vk-edc-stage-meta">
                  {`${getShortFormatCode(formatA)} · CoC ${dofResult.cocMm.toFixed(3)}mm`}
                </span>
                <span
                  className="vk-edc-char-pill"
                  aria-label={tDynamic(
                    locale,
                    `edc.dof.character.${dofResult.dofCharacter}`,
                    dofResult.dofCharacter,
                  )}
                >
                  {tDynamic(
                    locale,
                    `edc.dof.character.${dofResult.dofCharacter}`,
                    dofResult.dofCharacter,
                  )}
                </span>
                {dofResult.diffractionLimited && (
                  <span
                    className="vk-edc-diff-pill"
                    aria-label={t(locale, "edc.dof.diffractionLimit", {
                      limit: dofResult.diffractionLimitFStop.toFixed(1),
                    })}
                    title={`${t(locale, "edc.dof.diffractionBody", {
                      airy: dofResult.airyDiskMm.toFixed(3),
                      coc: dofResult.cocMm.toFixed(3),
                    })} (${t(locale, "edc.dof.diffractionLimit", {
                      limit: dofResult.diffractionLimitFStop.toFixed(1),
                    })})`}
                  >
                    {`${t(locale, "edc.dof.diffractionBadge")} >f/${dofResult.diffractionLimitFStop.toFixed(0)}`}
                  </span>
                )}
                {hasHandheldShakeRisk && (
                  <span
                    className="vk-edc-shake-pill"
                    aria-label={t(locale, "edc.dof.shakeTip", {
                      shutter: formatShutterDuration(shutterSeconds),
                      limit: String(safeShutterDenom),
                      eq: String(Math.round(dofResult.equivalent35mmFocal)),
                    })}
                    title={t(locale, "edc.dof.shakeTip", {
                      shutter: formatShutterDuration(shutterSeconds),
                      limit: String(safeShutterDenom),
                      eq: String(Math.round(dofResult.equivalent35mmFocal)),
                    })}
                  >
                    {t(locale, "edc.dof.shakeBadge")}
                  </span>
                )}
              </div>

              <div className="vk-edc-stage-bar-right">
                <div
                  className="vk-edc-view-switch"
                  role="group"
                  aria-label={t(locale, "edc.dof.viewModeLabel")}
                >
                  <button
                    type="button"
                    className="vk-edc-view-btn"
                    data-active={dofViewMode === "scene"}
                    aria-pressed={dofViewMode === "scene"}
                    onClick={() => setDofViewMode("scene")}
                  >
                    {t(locale, "edc.dof.viewScene")}
                  </button>
                  <button
                    type="button"
                    className="vk-edc-view-btn"
                    data-active={dofViewMode === "scale"}
                    aria-pressed={dofViewMode === "scale"}
                    onClick={() => setDofViewMode("scale")}
                  >
                    {t(locale, "edc.dof.viewScale")}
                  </button>
                </div>

                <button
                  type="button"
                  className="vk-edc-stage-btn"
                  data-active={vfOpen}
                  aria-pressed={vfOpen}
                  aria-label={
                    vfOpen
                      ? t(locale, "edc.dof.vfHide")
                      : t(locale, "edc.dof.vfShow")
                  }
                  onClick={() => setVfOpen((v) => !v)}
                >
                  {vfOpen ? (
                    <Eye size={12} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <EyeOff size={12} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{t(locale, "edc.dof.vfToggle")}</span>
                </button>

                <button
                  type="button"
                  className="vk-edc-stage-btn vk-edc-panel-toggle-btn"
                  data-active={!dofPanelCollapsed}
                  aria-expanded={!dofPanelCollapsed}
                  aria-label={
                    dofPanelCollapsed
                      ? t(locale, "edc.dof.panelShow")
                      : t(locale, "edc.dof.panelHide")
                  }
                  onClick={() => setDofPanelCollapsed((v) => !v)}
                >
                  {dofPanelCollapsed ? (
                    <PanelRightOpen
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <PanelRightClose
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <span>{t(locale, "edc.dof.panelToggle")}</span>
                </button>
              </div>
            </div>

            {/* Main SVG Canvas Viewport + Docked PiP Mini Viewfinder */}
            <div className="vk-edc-stage-viewport">
              <DofSceneCanvas
                viewMode={dofViewMode}
                maxScaleM={maxFocusScaleM}
                groundDistanceM={focusDistanceM}
                effectiveFocusDistanceM={cameraGeo.effectiveFocusDistanceM}
                nearLimitM={dofResult.nearLimitM}
                farLimitM={dofResult.farLimitM}
                hyperfocalM={dofResult.hyperfocalM}
                isInfinite={dofResult.isInfinite}
                frontPercent={dofResult.frontPercent}
                rearPercent={dofResult.rearPercent}
                fovVerticalDeg={dofResult.fovVerticalDeg}
                focalLengthMm={focalLengthMm}
                aperture={aperture}
                cameraHeightM={cameraHeightM}
                subjectPosture={subjectPosture}
                pitchDeg={cameraGeo.effectivePitchDeg}
                autoAim={autoAim}
                showFgRef={showFgRef}
                fgDistanceM={effectiveFgDistanceM}
                fgBlur={fgBlurResult}
                showBgRef={showBgRef}
                bgDistanceM={effectiveBgDistanceM}
                bgBlur={bgBlurResult}
                locale={locale}
                onChangeGroundDistance={handleFocusDistanceChange}
                onChangeCameraHeight={setCameraHeightM}
                onChangeFgDistance={(m) =>
                  setFgDistanceM(Math.max(0.15, Math.min(maxAllowedFgM, m)))
                }
                onChangeBgDistance={(m) =>
                  setBgDistanceM(Math.max(focusDistanceM, m))
                }
                onSnapHyperfocal={handleSnapHyperfocal}
              />

              {/* Docked Picture-in-Picture Mini Viewfinder */}
              {vfOpen && (
                <div className="vk-edc-pip-vf">
                  <div className="vk-edc-pip-head">
                    <span className="vk-edc-mono vk-edc-pip-title">
                      {tDynamic(
                        locale,
                        `edc.dof.shot.${framingResult.shotScaleId}`,
                        framingResult.shotScaleId,
                      )}
                    </span>
                    <button
                      type="button"
                      className="vk-edc-pip-close"
                      aria-label={t(locale, "edc.dof.vfHide")}
                      onClick={() => setVfOpen(false)}
                    >
                      <X size={11} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <MiniViewfinderSvg
                    aspectRatio={formatA.widthMm / formatA.heightMm}
                    framing={framingResult}
                    subjectPosture={subjectPosture}
                    showFgRef={showFgRef}
                    bgBlurNorm={showBgRef ? vfBgBlurNorm : 0}
                    fgBlurNorm={showFgRef ? vfFgBlurNorm : 0}
                    locale={locale}
                  />
                  <div className="vk-edc-pip-foot">
                    <span className="vk-edc-pip-persp">
                      {tDynamic(
                        locale,
                        `edc.dof.perspective.${framingResult.perspectiveId}`,
                        framingResult.perspectiveId,
                      )}
                    </span>
                    <span className="vk-edc-mono vk-edc-pip-angle">
                      {`${cameraGeo.effectivePitchDeg > 0.05 ? "+" : ""}${cameraGeo.effectivePitchDeg.toFixed(1)}°`}
                    </span>
                  </div>
                </div>
              )}

              {/* Subtle Bottom-Left Direct Manipulation Hint */}
              <div className="vk-edc-stage-hint-row">
                <span className="vk-edc-stage-hint">
                  {t(locale, "edc.dof.stageHint")}
                </span>
                {showBgRef && (
                  <span
                    className="vk-edc-stage-bg-pill"
                    data-level={bgBlurResult.level}
                  >
                    <span>
                      {tDynamic(
                        locale,
                        `edc.dof.bgStatus.${bgBlurResult.level}`,
                        bgBlurResult.level,
                      )}
                    </span>
                    <span className="vk-edc-mono">
                      {`${bgBlurResult.cocRatio.toFixed(1)}×`}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Single-Row Optical Telemetry Strip (5 Core Readouts) */}
            <div className="vk-edc-telemetry">
              <div className="vk-edc-tel-cell">
                <span className="vk-edc-tel-label">
                  {t(locale, "edc.dof.telDof")}
                </span>
                <span className="vk-edc-tel-val">
                  {formatDistanceMeters(dofResult.totalDofM)}
                </span>
                <span className="vk-edc-tel-sub">
                  {dofResult.isInfinite
                    ? `${t(locale, "edc.dof.front")} ${formatDistanceMeters(dofResult.frontDofM)}`
                    : `${dofResult.frontPercent.toFixed(0)}% / ${dofResult.rearPercent.toFixed(0)}%`}
                </span>
              </div>

              <div className="vk-edc-tel-cell">
                <span className="vk-edc-tel-label">
                  {t(locale, "edc.dof.telNear")}
                </span>
                <span className="vk-edc-tel-val">
                  {formatDistanceMeters(dofResult.nearLimitM)}
                </span>
                <span className="vk-edc-tel-sub">
                  {`s ${formatDistanceMeters(cameraGeo.effectiveFocusDistanceM)}`}
                </span>
              </div>

              <div className="vk-edc-tel-cell">
                <span className="vk-edc-tel-label">
                  {t(locale, "edc.dof.telFar")}
                </span>
                <span className="vk-edc-tel-val">
                  {formatDistanceMeters(dofResult.farLimitM)}
                </span>
                <span className="vk-edc-tel-sub">
                  {dofResult.isInfinite
                    ? t(locale, "edc.dof.hyperfocalReached")
                    : `Δ +${formatDistanceMeters(dofResult.rearDofM)}`}
                </span>
              </div>

              <button
                type="button"
                className="vk-edc-tel-cell vk-edc-tel-btn"
                title={t(locale, "edc.dof.snapHyperTitle", {
                  dist: formatDistanceMeters(dofResult.hyperfocalM),
                })}
                onClick={handleSnapHyperfocal}
              >
                <span className="vk-edc-tel-label">
                  {t(locale, "edc.dof.telHyper")}
                </span>
                <span className="vk-edc-tel-val">
                  {formatDistanceMeters(dofResult.hyperfocalM)}
                </span>
                <span className="vk-edc-tel-sub">
                  {`${formatDistanceMeters(dofResult.hyperfocalM / 2)} – ∞`}
                </span>
              </button>

              <div className="vk-edc-tel-cell">
                <span className="vk-edc-tel-label">
                  {t(locale, "edc.dof.telFovPitch")}
                </span>
                <span className="vk-edc-tel-val">
                  {`${dofResult.fovHorizontalDeg.toFixed(0)}°×${dofResult.fovVerticalDeg.toFixed(0)}°`}
                </span>
                <span className="vk-edc-tel-sub">
                  {`${cameraGeo.effectivePitchDeg > 0.05 ? "+" : ""}${cameraGeo.effectivePitchDeg.toFixed(1)}° · ≈${Math.round(dofResult.equivalent35mmFocal)}mm`}
                </span>
              </div>
            </div>
          </section>

          {/* COMPACT RIGHT PARAMETER SIDEBAR (3-Tier Hierarchical) */}
          {!dofPanelCollapsed && (
            <aside className="vk-edc-dof-sidebar vk-scrollbar-hidden">
              <div className="vk-edc-sidebar-head">
                <span className="vk-edc-section-label">
                  {t(locale, "edc.dof.paramsTitle")}
                </span>
                <button
                  type="button"
                  className="vk-edc-micro-btn"
                  onClick={handleResetDofParams}
                >
                  <RotateCcw size={11} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t(locale, "edc.reset")}</span>
                </button>
              </div>

              {/* TIER 1: CORE OPTICS (Always Expanded) */}
              <div className="vk-edc-tier">
                <div className="vk-edc-tier-head-static">
                  <span className="vk-edc-tier-title">
                    {t(locale, "edc.dof.tierCore")}
                  </span>
                </div>

                {/* 1.1 Aperture */}
                <div
                  className="vk-edc-param-row"
                  data-modified={Math.abs(aperture - 2.8) > 0.01}
                >
                  <div
                    className="vk-edc-param-head"
                    title={t(locale, "edc.dof.dblClickReset")}
                    onDoubleClick={() => setAperture(2.8)}
                  >
                    <label
                      htmlFor="edc-dof-aperture"
                      className="vk-edc-param-label"
                    >
                      {t(locale, "edc.param.aperture")}
                    </label>
                    <div className="vk-edc-param-right">
                      <button
                        type="button"
                        className="vk-edc-mini-step"
                        aria-label={t(locale, "edc.rec.decreaseAperture")}
                        disabled={apertureIdx <= 0}
                        onClick={() =>
                          setAperture(
                            apertureStops[Math.max(0, apertureIdx - 1)],
                          )
                        }
                      >
                        −
                      </button>
                      <span className="vk-edc-param-val">
                        {formatAperture(aperture)}
                      </span>
                      <button
                        type="button"
                        className="vk-edc-mini-step"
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
                    className="vk-edc-range-thin"
                    min={0}
                    max={apertureStops.length - 1}
                    step={1}
                    value={apertureIdx}
                    onChange={(e) =>
                      setAperture(apertureStops[Number(e.target.value)])
                    }
                  />
                </div>

                {/* 1.2 Focal Length */}
                <div
                  className="vk-edc-param-row"
                  data-modified={focalLengthMm !== 50}
                >
                  <div
                    className="vk-edc-param-head"
                    title={t(locale, "edc.dof.dblClickReset")}
                    onDoubleClick={() => setFocalLengthMm(50)}
                  >
                    <label
                      htmlFor="edc-dof-focal"
                      className="vk-edc-param-label"
                    >
                      {t(locale, "edc.param.focalLength")}
                    </label>
                    <span className="vk-edc-param-val">{`${focalLengthMm} mm`}</span>
                  </div>
                  <input
                    id="edc-dof-focal"
                    type="range"
                    className="vk-edc-range-thin"
                    min={10}
                    max={400}
                    step={1}
                    value={focalLengthMm}
                    onChange={(e) => setFocalLengthMm(Number(e.target.value))}
                  />
                  <div className="vk-edc-seg-row vk-edc-focal-row">
                    {COMPACT_FOCAL_PRESETS.map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        className="vk-edc-seg-btn vk-edc-mono"
                        data-active={focalLengthMm === fl}
                        onClick={() => setFocalLengthMm(fl)}
                      >
                        {fl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1.3 Subject Distance + H Snap */}
                <div
                  className="vk-edc-param-row"
                  data-modified={Math.abs(focusDistanceM - 2.0) > 0.01}
                >
                  <div
                    className="vk-edc-param-head"
                    title={t(locale, "edc.dof.dblClickReset")}
                    onDoubleClick={() => handleFocusDistanceChange(2.0)}
                  >
                    <label
                      htmlFor="edc-dof-distance"
                      className="vk-edc-param-label"
                    >
                      {t(locale, "edc.param.focusDistance")}
                    </label>
                    <div className="vk-edc-param-right">
                      <input
                        type="number"
                        aria-label={t(locale, "edc.param.focusDistance")}
                        className="vk-edc-input vk-edc-input-compact"
                        min={0.1}
                        max={Math.max(500, maxFocusScaleM)}
                        step={0.1}
                        value={focusDistanceM}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v > 0) {
                            handleFocusDistanceChange(v);
                          }
                        }}
                      />
                      <span
                        className="vk-edc-mono"
                        style={{
                          fontSize: "11px",
                          color: "var(--vk-text-secondary)",
                        }}
                      >
                        m
                      </span>
                      <button
                        type="button"
                        className="vk-edc-h-snap-btn"
                        title={t(locale, "edc.dof.snapHyperTitle", {
                          dist: formatDistanceMeters(dofResult.hyperfocalM),
                        })}
                        onClick={handleSnapHyperfocal}
                      >
                        H
                      </button>
                    </div>
                  </div>
                  <input
                    id="edc-dof-distance"
                    type="range"
                    className="vk-edc-range-thin"
                    min={0}
                    max={1}
                    step={0.005}
                    value={focusToSlider(focusDistanceM, maxFocusScaleM)}
                    onChange={(e) =>
                      handleFocusDistanceChange(
                        sliderToFocus(Number(e.target.value), maxFocusScaleM),
                      )
                    }
                  />
                </div>
              </div>

              {/* TIER 2: STAGING & PITCH (Compactly Expanded, Collapsible) */}
              <div className="vk-edc-tier">
                <button
                  type="button"
                  className="vk-edc-tier-head"
                  aria-expanded={stagingOpen}
                  onClick={() => setStagingOpen((v) => !v)}
                >
                  <span className="vk-edc-tier-title">
                    {t(locale, "edc.dof.tierStaging")}
                  </span>
                  <span className="vk-edc-tier-right">
                    {!stagingOpen && (
                      <span className="vk-edc-mono vk-edc-tier-summary">
                        {`${cameraHeightM.toFixed(2)}m · ${cameraGeo.effectivePitchDeg > 0.05 ? "+" : ""}${cameraGeo.effectivePitchDeg.toFixed(0)}°`}
                      </span>
                    )}
                    {stagingOpen ? (
                      <ChevronUp
                        size={13}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        size={13}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>

                {stagingOpen && (
                  <div className="vk-edc-tier-body">
                    {/* Camera Posture */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={Math.abs(cameraHeightM - 1.65) > 0.01}
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => setCameraHeightM(1.65)}
                      >
                        <span className="vk-edc-param-label">
                          {t(locale, "edc.dof.cameraHeight")}
                        </span>
                        <span className="vk-edc-param-val">
                          {`${cameraHeightM.toFixed(2)} m`}
                        </span>
                      </div>
                      <div className="vk-edc-seg-row" role="group">
                        {CAMERA_POSTURE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            className="vk-edc-seg-btn"
                            data-active={activeCamPosture === preset.id}
                            onClick={() => setCameraHeightM(preset.heightM)}
                          >
                            {tDynamic(
                              locale,
                              `edc.dof.camPosture.${preset.id}`,
                              preset.id,
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Subject Posture */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={subjectPosture !== "stand"}
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => setSubjectPosture("stand")}
                      >
                        <span className="vk-edc-param-label">
                          {t(locale, "edc.dof.subjectPosture")}
                        </span>
                        <span className="vk-edc-param-val">
                          {`${activeSubjectPreset.heightM.toFixed(2)} m`}
                        </span>
                      </div>
                      <div className="vk-edc-seg-row" role="group">
                        {SUBJECT_POSTURE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            className="vk-edc-seg-btn"
                            data-active={subjectPosture === preset.id}
                            onClick={() => setSubjectPosture(preset.id)}
                          >
                            {tDynamic(
                              locale,
                              `edc.dof.subjPosture.${preset.id}`,
                              preset.id,
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Lens Pitch + Inline Auto-Aim */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={!autoAim}
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => {
                          setAutoAim(true);
                          setManualPitchDeg(0);
                        }}
                      >
                        <label
                          htmlFor="edc-dof-pitch"
                          className="vk-edc-param-label"
                        >
                          {t(locale, "edc.dof.pitchLabel")}
                        </label>
                        <div className="vk-edc-param-right">
                          <button
                            type="button"
                            className="vk-edc-micro-chip"
                            data-active={autoAim}
                            aria-pressed={autoAim}
                            onClick={() => {
                              if (autoAim) {
                                setManualPitchDeg(
                                  Math.round(cameraGeo.autoPitchDeg * 10) / 10,
                                );
                                setAutoAim(false);
                              } else {
                                setAutoAim(true);
                              }
                            }}
                          >
                            {t(locale, "edc.dof.autoAim")}
                          </button>
                          <span className="vk-edc-param-val">
                            {`${cameraGeo.effectivePitchDeg > 0.05 ? "+" : ""}${cameraGeo.effectivePitchDeg.toFixed(1)}°`}
                          </span>
                        </div>
                      </div>
                      <input
                        id="edc-dof-pitch"
                        type="range"
                        className="vk-edc-range-thin"
                        data-auto={autoAim}
                        min={MIN_PITCH_DEG}
                        max={MAX_PITCH_DEG}
                        step={0.5}
                        value={cameraGeo.effectivePitchDeg}
                        onChange={(e) => {
                          setAutoAim(false);
                          setManualPitchDeg(Number(e.target.value));
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* TIER 3: CAMERA SETUP & SCENE (Collapsed by Default + Summary) */}
              <div className="vk-edc-tier">
                <button
                  type="button"
                  className="vk-edc-tier-head"
                  aria-expanded={setupOpen}
                  onClick={() => setSetupOpen((v) => !v)}
                >
                  <span className="vk-edc-tier-title">
                    {t(locale, "edc.dof.tierSetup")}
                  </span>
                  <span className="vk-edc-tier-right">
                    <span className="vk-edc-mono vk-edc-tier-summary">
                      {`${getShortFormatCode(formatA)} · ${showBgRef ? `BG ${formatDistanceMeters(effectiveBgDistanceM)}` : t(locale, "edc.dof.bgOff")}`}
                    </span>
                    {setupOpen ? (
                      <ChevronUp
                        size={13}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        size={13}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>

                {setupOpen && (
                  <div className="vk-edc-tier-body">
                    {/* Quick Optical Setups */}
                    <div className="vk-edc-param-row">
                      <div className="vk-edc-param-head">
                        <span className="vk-edc-param-label">
                          {t(locale, "edc.dof.quickSetups")}
                        </span>
                      </div>
                      <div className="vk-edc-seg-row vk-edc-focal-row">
                        {DOF_QUICK_SETUPS.map((setup) => {
                          const isMatch =
                            focalLengthMm === setup.focal &&
                            Math.abs(aperture - setup.aperture) < 0.05;
                          return (
                            <button
                              key={setup.id}
                              type="button"
                              className="vk-edc-seg-btn vk-edc-mono"
                              data-active={isMatch}
                              aria-pressed={isMatch}
                              title={tDynamic(
                                locale,
                                `edc.dof.preset.${setup.id}`,
                                setup.label,
                              )}
                              onClick={() => {
                                setFocalLengthMm(setup.focal);
                                setAperture(setup.aperture);
                                handleFocusDistanceChange(setup.dist);
                                setBgDistanceM(setup.bg);
                              }}
                            >
                              {setup.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sensor Format + Custom W x H (mm) */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={formatId !== "ff-35mm"}
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => {
                          setFormatId("ff-35mm");
                          setCustomCocMm(null);
                        }}
                      >
                        <label
                          htmlFor="edc-dof-format"
                          className="vk-edc-param-label"
                        >
                          {t(locale, "edc.param.format")}
                        </label>
                        <span className="vk-edc-param-val">
                          {`${formatA.cropFactor.toFixed(2)}×`}
                        </span>
                      </div>
                      <select
                        id="edc-dof-format"
                        className="vk-edc-select vk-edc-select-compact"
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
                        <option value={CUSTOM_SENSOR_ID}>
                          {`${t(locale, "edc.format.custom")} (${customSensorFormat.widthMm}×${customSensorFormat.heightMm}mm)`}
                        </option>
                      </select>

                      {formatId === CUSTOM_SENSOR_ID && (
                        <div className="vk-edc-custom-sensor-grid">
                          <label className="vk-edc-custom-dim">
                            <span>{t(locale, "edc.format.customWidth")}</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              className="vk-edc-input vk-edc-input-compact"
                              value={customWDraft}
                              onChange={(e) => setCustomWDraft(e.target.value)}
                              onBlur={commitCustomSensorW}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  commitCustomSensorW();
                                  e.currentTarget.blur();
                                }
                              }}
                            />
                          </label>
                          <label className="vk-edc-custom-dim">
                            <span>{t(locale, "edc.format.customHeight")}</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              className="vk-edc-input vk-edc-input-compact"
                              value={customHDraft}
                              onChange={(e) => setCustomHDraft(e.target.value)}
                              onBlur={commitCustomSensorH}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  commitCustomSensorH();
                                  e.currentTarget.blur();
                                }
                              }}
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Custom Circle of Confusion */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={customCocMm !== null}
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => setCustomCocMm(null)}
                      >
                        <label
                          htmlFor="edc-coc-input"
                          className="vk-edc-param-label"
                        >
                          {t(locale, "edc.dof.cocLabel")}
                        </label>
                        <div className="vk-edc-param-right">
                          <input
                            id="edc-coc-input"
                            type="number"
                            className="vk-edc-input vk-edc-input-compact"
                            min={0.005}
                            max={0.1}
                            step={0.001}
                            value={dofResult.cocMm}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v) && v >= 0.003)
                                setCustomCocMm(v);
                            }}
                          />
                          <span
                            className="vk-edc-mono"
                            style={{
                              fontSize: "11px",
                              color: "var(--vk-text-secondary)",
                            }}
                          >
                            mm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Precision Camera Height Slider */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={Math.abs(cameraHeightM - 1.65) > 0.01}
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => setCameraHeightM(1.65)}
                      >
                        <label
                          htmlFor="edc-dof-cam-height"
                          className="vk-edc-param-label"
                        >
                          {t(locale, "edc.dof.cameraHeight")}
                        </label>
                        <span className="vk-edc-param-val">
                          {`${cameraHeightM.toFixed(2)} m`}
                        </span>
                      </div>
                      <input
                        id="edc-dof-cam-height"
                        type="range"
                        className="vk-edc-range-thin"
                        min={MIN_CAMERA_HEIGHT_M}
                        max={MAX_CAMERA_HEIGHT_M}
                        step={0.05}
                        value={cameraHeightM}
                        onChange={(e) =>
                          setCameraHeightM(Number(e.target.value))
                        }
                      />
                    </div>

                    {/* Foreground Reference Distance */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={
                        !showFgRef ||
                        Math.abs(effectiveFgDistanceM - 0.9) > 0.05
                      }
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => {
                          setShowFgRef(true);
                          setFgDistanceM(
                            Math.max(
                              0.15,
                              Math.min(
                                maxAllowedFgM,
                                Math.round(focusDistanceM * 0.45 * 100) / 100,
                              ),
                            ),
                          );
                        }}
                      >
                        <label
                          htmlFor="edc-dof-fg-distance"
                          className="vk-edc-param-label"
                        >
                          {t(locale, "edc.dof.fgDistance")}
                        </label>
                        <div className="vk-edc-param-right">
                          <button
                            type="button"
                            className="vk-edc-micro-chip"
                            data-active={showFgRef}
                            aria-pressed={showFgRef}
                            onClick={() => setShowFgRef((v) => !v)}
                          >
                            {showFgRef ? "ON" : "OFF"}
                          </button>
                          {showFgRef && (
                            <span className="vk-edc-param-val">
                              {formatDistanceMeters(effectiveFgDistanceM)}
                            </span>
                          )}
                        </div>
                      </div>
                      {showFgRef && (
                        <input
                          id="edc-dof-fg-distance"
                          type="range"
                          className="vk-edc-range-thin"
                          min={0.15}
                          max={maxAllowedFgM}
                          step={0.05}
                          value={effectiveFgDistanceM}
                          onChange={(e) =>
                            setFgDistanceM(
                              Math.max(
                                0.15,
                                Math.min(maxAllowedFgM, Number(e.target.value)),
                              ),
                            )
                          }
                        />
                      )}
                    </div>

                    {/* Background Reference Distance */}
                    <div
                      className="vk-edc-param-row"
                      data-modified={
                        !showBgRef || Math.abs(bgDistanceM - 12.0) > 0.05
                      }
                    >
                      <div
                        className="vk-edc-param-head"
                        title={t(locale, "edc.dof.dblClickReset")}
                        onDoubleClick={() => {
                          setShowBgRef(true);
                          setBgDistanceM(12.0);
                        }}
                      >
                        <label
                          htmlFor="edc-dof-bg-distance"
                          className="vk-edc-param-label"
                        >
                          {t(locale, "edc.dof.bgDistance")}
                        </label>
                        <div className="vk-edc-param-right">
                          <button
                            type="button"
                            className="vk-edc-micro-chip"
                            data-active={showBgRef}
                            aria-pressed={showBgRef}
                            onClick={() => setShowBgRef((v) => !v)}
                          >
                            {showBgRef ? "ON" : "OFF"}
                          </button>
                          {showBgRef && (
                            <span className="vk-edc-param-val">
                              {formatDistanceMeters(effectiveBgDistanceM)}
                            </span>
                          )}
                        </div>
                      </div>
                      {showBgRef && (
                        <input
                          id="edc-dof-bg-distance"
                          type="range"
                          className="vk-edc-range-thin"
                          min={focusToSlider(focusDistanceM, maxFocusScaleM)}
                          max={1}
                          step={0.005}
                          value={focusToSlider(
                            effectiveBgDistanceM,
                            maxFocusScaleM,
                          )}
                          onChange={(e) =>
                            setBgDistanceM(
                              Math.max(
                                focusDistanceM,
                                sliderToFocus(
                                  Number(e.target.value),
                                  maxFocusScaleM,
                                ),
                              ),
                            )
                          }
                        />
                      )}
                    </div>

                    {/* View Mode (Scene / Scale) */}
                    <div className="vk-edc-param-row">
                      <div className="vk-edc-param-head">
                        <span className="vk-edc-param-label">
                          {t(locale, "edc.dof.viewModeShort")}
                        </span>
                      </div>
                      <div className="vk-edc-seg-row" role="group">
                        <button
                          type="button"
                          className="vk-edc-seg-btn"
                          data-active={dofViewMode === "scene"}
                          onClick={() => setDofViewMode("scene")}
                        >
                          {t(locale, "edc.dof.viewScene")}
                        </button>
                        <button
                          type="button"
                          className="vk-edc-seg-btn"
                          data-active={dofViewMode === "scale"}
                          onClick={() => setDofViewMode("scale")}
                        >
                          {t(locale, "edc.dof.viewScale")}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}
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
                <option value={CUSTOM_SENSOR_ID}>
                  {`${t(locale, "edc.format.custom")} (${customSensorFormat.widthMm}×${customSensorFormat.heightMm}mm · ${customSensorFormat.cropFactor.toFixed(2)}×)`}
                </option>
              </select>
              {formatId === CUSTOM_SENSOR_ID && (
                <div className="vk-edc-custom-sensor-grid">
                  <label className="vk-edc-custom-dim">
                    <span>{t(locale, "edc.format.customWidth")}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="vk-edc-input vk-edc-input-compact"
                      value={customWDraft}
                      onChange={(e) => setCustomWDraft(e.target.value)}
                      onBlur={commitCustomSensorW}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          commitCustomSensorW();
                          e.currentTarget.blur();
                        }
                      }}
                    />
                  </label>
                  <label className="vk-edc-custom-dim">
                    <span>{t(locale, "edc.format.customHeight")}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="vk-edc-input vk-edc-input-compact"
                      value={customHDraft}
                      onChange={(e) => setCustomHDraft(e.target.value)}
                      onBlur={commitCustomSensorH}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          commitCustomSensorH();
                          e.currentTarget.blur();
                        }
                      }}
                    />
                  </label>
                </div>
              )}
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
                <option value={CUSTOM_SENSOR_ID}>
                  {`${t(locale, "edc.format.custom")} (${customSensorFormat.widthMm}×${customSensorFormat.heightMm}mm · ${customSensorFormat.cropFactor.toFixed(2)}×)`}
                </option>
              </select>
              {targetFormatId === CUSTOM_SENSOR_ID && (
                <div className="vk-edc-custom-sensor-grid">
                  <label className="vk-edc-custom-dim">
                    <span>{t(locale, "edc.format.customWidth")}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="vk-edc-input vk-edc-input-compact"
                      value={customWDraft}
                      onChange={(e) => setCustomWDraft(e.target.value)}
                      onBlur={commitCustomSensorW}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          commitCustomSensorW();
                          e.currentTarget.blur();
                        }
                      }}
                    />
                  </label>
                  <label className="vk-edc-custom-dim">
                    <span>{t(locale, "edc.format.customHeight")}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="vk-edc-input vk-edc-input-compact"
                      value={customHDraft}
                      onChange={(e) => setCustomHDraft(e.target.value)}
                      onBlur={commitCustomSensorH}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          commitCustomSensorH();
                          e.currentTarget.blur();
                        }
                      }}
                    />
                  </label>
                </div>
              )}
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
