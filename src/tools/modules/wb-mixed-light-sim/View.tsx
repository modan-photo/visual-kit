import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Columns2,
  Eye,
  ImagePlus,
  Pipette,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import type { MessageKey } from "@/i18n/messages";
import type {
  ImageSource,
  RendererBackend,
} from "@tools/shared/renderer/grading-renderer";
import {
  isSupportedImageFile,
  loadLocalImageFile,
} from "@tools/shared/renderer/image-loader";
import { createDefaultSampleImage } from "@tools/shared/renderer/sample-image";
import type { ToolViewProps } from "@tools/types";
import { KelvinSpectrumBar } from "./KelvinSpectrumBar";
import { LightGuideOverlay } from "./LightGuideOverlay";
import {
  clamp,
  getScenarioState,
  KELVIN_MAX,
  KELVIN_MIN,
  KELVIN_NEUTRAL,
  kelvinToCssRgb,
  solveCameraWbFromLinearSample,
  TINT_MAX,
  TINT_MIN,
  WB_SCENARIO_PRESETS,
  type ScenarioId,
  type SpatialBlendMode,
  type WbSimState,
} from "./wb-optics";
import { WbMixedLightRenderer } from "./wb-renderer";

const BLEND_MODES: readonly { id: SpatialBlendMode; labelKey: MessageKey }[] = [
  { id: "gradient", labelKey: "wbs.blend.gradient" },
  { id: "radial", labelKey: "wbs.blend.radial" },
  { id: "luma", labelKey: "wbs.blend.luma" },
] as const;

const RELATED_DOCS = [
  { id: "TH-COL-001", labelKey: "wbs.doc.thCol001" as const },
  { id: "DNA-LGT-001", labelKey: "wbs.doc.dnaLgt001" as const },
  { id: "DNA-LGT-002", labelKey: "wbs.doc.dnaLgt002" as const },
  { id: "SOP-GNR-009", labelKey: "wbs.doc.sopGnr009" as const },
] as const;

interface SliderRowProps {
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  signed?: boolean;
  resetHint: string;
  onChange: (next: number) => void;
  onReset: () => void;
}

function SliderRow({
  label,
  value,
  defaultValue,
  min,
  max,
  step = 1,
  suffix = "",
  signed = false,
  resetHint,
  onChange,
  onReset,
}: SliderRowProps) {
  const isModified = Math.abs(value - defaultValue) > 1e-4;
  const rounded = Math.round(value);
  const formatted = `${signed && rounded > 0 ? "+" : ""}${rounded}${suffix}`;

  return (
    <div
      className="vk-wbs-slider-row"
      data-modified={isModified ? "true" : "false"}
    >
      <div className="vk-wbs-slider-head">
        <span
          className="vk-wbs-slider-label"
          title={resetHint}
          onDoubleClick={onReset}
        >
          {label}
        </span>
        <button
          type="button"
          className="vk-wbs-slider-val font-mono"
          data-modified={isModified ? "true" : "false"}
          title={resetHint}
          onDoubleClick={onReset}
        >
          {formatted}
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        className="vk-wbs-range"
        onDoubleClick={onReset}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

interface SampleMarker {
  u: number;
  v: number;
  kelvin: number;
  tint: number;
}

export default function WbMixedLightSimView({
  mode,
  context,
  onNavigateDoc,
  onBackToStudio,
  onOpenGuide,
}: ToolViewProps) {
  const { locale } = useToolEnvironment();

  // Simulation state (defaults to Window + Tungsten classic mixed-light scene)
  const [activeScenario, setActiveScenario] = useState<ScenarioId | null>(
    "window-tungsten",
  );
  const [simState, setSimState] = useState<WbSimState>(() =>
    getScenarioState("window-tungsten"),
  );

  // Proofing & inspection overlays
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [sampleMarker, setSampleMarker] = useState<SampleMarker | null>(null);

  // Collapsible right-panel groups
  const [openLightA, setOpenLightA] = useState(true);
  const [openLightB, setOpenLightB] = useState(true);
  const [openBlend, setOpenBlend] = useState(true);

  // Image source state
  const [imageSource, setImageSource] = useState<ImageSource>(() =>
    createDefaultSampleImage(1200, 800),
  );
  const [imageVersion, setImageVersion] = useState(1);
  const [imageAspect, setImageAspect] = useState(1.5);
  const [isCustomPhoto, setIsCustomPhoto] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [backend, setBackend] = useState<RendererBackend>("webgl2");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<WbMixedLightRenderer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const animRafRef = useRef<number | null>(null);
  const statusTimerRef = useRef<number | null>(null);
  const simStateRef = useRef<WbSimState>(simState);
  simStateRef.current = simState;

  const resetHint = t(locale, "wbs.doubleClickReset");

  const showStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 2800);
  }, []);

  const cancelWbAnimation = useCallback(() => {
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
  }, []);

  // Initialize WebGL2 / Canvas 2D renderer once and dispose cleanly on unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new WbMixedLightRenderer(canvas);
    rendererRef.current = renderer;
    setBackend(renderer.getBackend());

    return () => {
      cancelWbAnimation();
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [cancelWbAnimation]);

  // Upload image source to GPU texture & CPU sample buffer
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setImage(imageSource);
    const dims = renderer.getDimensions();
    if (dims.width > 0 && dims.height > 0) {
      setImageAspect(dims.width / dims.height);
    }
  }, [imageSource, imageVersion]);

  // Real-time 60fps render on every state or view toggle change
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const raf = window.requestAnimationFrame(() => {
      renderer.render(simState, {
        splitRatio: splitEnabled ? splitRatio : 0,
        compareOriginal,
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [simState, splitEnabled, splitRatio, compareOriginal, imageVersion]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "\\" && !e.repeat) {
        setCompareOriginal(true);
      } else if (e.key === "Escape") {
        setEyedropperActive(false);
      } else if ((e.key === "s" || e.key === "S") && !e.metaKey && !e.ctrlKey) {
        setSplitEnabled((prev) => !prev);
      } else if ((e.key === "g" || e.key === "G") && !e.metaKey && !e.ctrlKey) {
        setShowGuide((prev) => !prev);
      } else if ((e.key === "i" || e.key === "I") && !e.metaKey && !e.ctrlKey) {
        setEyedropperActive((prev) => !prev);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "\\") {
        setCompareOriginal(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Scenario selection & reset
  const applyScenario = useCallback(
    (id: ScenarioId) => {
      cancelWbAnimation();
      setActiveScenario(id);
      setSimState(getScenarioState(id));
      setSampleMarker(null);
      setEyedropperActive(false);
      const preset = WB_SCENARIO_PRESETS.find((p) => p.id === id);
      if (preset) {
        showStatus(
          t(locale, "wbs.status.scenarioApplied", {
            name: tDynamic(locale, preset.nameKey, preset.id),
          }),
        );
      }
    },
    [cancelWbAnimation, locale, showStatus],
  );

  const handleResetAll = useCallback(() => {
    const targetId = activeScenario ?? "window-tungsten";
    cancelWbAnimation();
    setActiveScenario(targetId);
    setSimState(getScenarioState(targetId));
    setSampleMarker(null);
    setEyedropperActive(false);
    showStatus(t(locale, "wbs.status.reset"));
  }, [activeScenario, cancelWbAnimation, locale, showStatus]);

  // Smoothly animate Camera WB sliders when Eyedropper picks a neutral point
  const animateCameraWbTo = useCallback(
    (targetKelvin: number, targetTint: number) => {
      cancelWbAnimation();
      const startK = simStateRef.current.cameraKelvin;
      const startT = simStateRef.current.cameraTint;
      const durationMs = 180;
      const startTime = performance.now();

      const tick = (now: number) => {
        const progress = clamp((now - startTime) / durationMs, 0, 1);
        // Ease-out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextK =
          Math.round((startK + (targetKelvin - startK) * eased) / 10) * 10;
        const nextT = Math.round(startT + (targetTint - startT) * eased);

        setSimState((prev) => ({
          ...prev,
          cameraKelvin: progress >= 1 ? targetKelvin : nextK,
          cameraTint: progress >= 1 ? targetTint : nextT,
        }));

        if (progress < 1) {
          animRafRef.current = window.requestAnimationFrame(tick);
        } else {
          animRafRef.current = null;
        }
      };

      animRafRef.current = window.requestAnimationFrame(tick);
    },
    [cancelWbAnimation],
  );

  // Canvas pointer click for WB Eyedropper
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!eyedropperActive) return;
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (!canvas || !renderer) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const u = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const v = clamp((e.clientY - rect.top) / rect.height, 0, 1);

      const patch = renderer.samplePreWbLinearPatch(u, v, simStateRef.current);
      if (!patch) return;

      const solved = solveCameraWbFromLinearSample(patch.r, patch.g, patch.b);
      setSampleMarker({
        u,
        v,
        kelvin: solved.cameraKelvin,
        tint: solved.cameraTint,
      });
      animateCameraWbTo(solved.cameraKelvin, solved.cameraTint);
      setEyedropperActive(false);

      showStatus(
        t(locale, "wbs.status.wbPicked", {
          kelvin: solved.cameraKelvin,
          tint:
            solved.cameraTint > 0
              ? `+${solved.cameraTint}`
              : `${solved.cameraTint}`,
        }),
      );
    },
    [animateCameraWbTo, eyedropperActive, locale, showStatus],
  );

  // Split comparison drag handler
  const handleSplitPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);

      const updateRatio = (clientX: number) => {
        const frame = frameRef.current;
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        if (rect.width <= 0) return;
        setSplitRatio(clamp((clientX - rect.left) / rect.width, 0.04, 0.96));
      };

      updateRatio(e.clientX);

      const onMove = (ev: PointerEvent) => updateRatio(ev.clientX);
      const onUp = () => {
        target.releasePointerCapture(e.pointerId);
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerup", onUp);
        target.removeEventListener("pointercancel", onUp);
      };

      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerup", onUp);
      target.addEventListener("pointercancel", onUp);
    },
    [],
  );

  // Local image upload & drag-drop
  const handleFileLoad = useCallback(
    async (file: File) => {
      if (!isSupportedImageFile(file)) {
        showStatus(t(locale, "wbs.error.unsupportedFormat"));
        return;
      }
      try {
        const loaded = await loadLocalImageFile(file);
        setImageSource(loaded.canvas);
        setImageVersion((v) => v + 1);
        setIsCustomPhoto(true);
        setSampleMarker(null);
        showStatus(t(locale, "wbs.status.photoLoaded", { name: file.name }));
      } catch {
        showStatus(t(locale, "wbs.error.decode"));
      }
    },
    [locale, showStatus],
  );

  const handleRestoreSample = useCallback(() => {
    setImageSource(createDefaultSampleImage(1200, 800));
    setImageVersion((v) => v + 1);
    setIsCustomPhoto(false);
    setSampleMarker(null);
    showStatus(t(locale, "wbs.status.sampleRestored"));
  }, [locale, showStatus]);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        void handleFileLoad(file);
      }
    },
    [handleFileLoad],
  );

  // Parameter update helpers
  const updateCameraWb = useCallback(
    (patch: Partial<Pick<WbSimState, "cameraKelvin" | "cameraTint">>) => {
      cancelWbAnimation();
      setSimState((prev) => ({ ...prev, ...patch }));
    },
    [cancelWbAnimation],
  );

  const updateLightA = useCallback((patch: Partial<WbSimState["lightA"]>) => {
    setActiveScenario(null);
    setSimState((prev) => ({ ...prev, lightA: { ...prev.lightA, ...patch } }));
  }, []);

  const updateLightB = useCallback((patch: Partial<WbSimState["lightB"]>) => {
    setActiveScenario(null);
    setSimState((prev) => ({ ...prev, lightB: { ...prev.lightB, ...patch } }));
  }, []);

  const updateBlend = useCallback((patch: Partial<WbSimState["blend"]>) => {
    setActiveScenario(null);
    setSimState((prev) => ({ ...prev, blend: { ...prev.blend, ...patch } }));
  }, []);

  const lightASwatch = useMemo(
    () => kelvinToCssRgb(simState.lightA.kelvin, simState.lightA.tint),
    [simState.lightA.kelvin, simState.lightA.tint],
  );

  const lightBSwatch = useMemo(
    () => kelvinToCssRgb(simState.lightB.kelvin, simState.lightB.tint),
    [simState.lightB.kelvin, simState.lightB.tint],
  );

  const isSingleLight =
    simState.lightA.strength <= 0 && simState.lightB.strength <= 0;

  return (
    <div className="vk-wbs" data-mode={mode}>
      <div className="vk-wbs-shell">
        {/* Top Single-Row Workbench Bar */}
        <header className="vk-wbs-topbar">
          <div className="vk-wbs-topbar-left">
            {onBackToStudio && (
              <button
                type="button"
                onClick={onBackToStudio}
                className="vk-action-link vk-wbs-back-btn"
              >
                <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="vk-wbs-back-text">
                  {t(locale, "tools.backToStudio")}
                </span>
              </button>
            )}
            {onBackToStudio && (
              <span aria-hidden="true" className="vk-pipe-sep">
                |
              </span>
            )}
            <h1 className="vk-wbs-topbar-title">
              {t(locale, "tools.wb-mixed-light-sim.title")}
            </h1>
            {context?.sourceDocId && onNavigateDoc && (
              <button
                type="button"
                onClick={() => onNavigateDoc(context.sourceDocId!)}
                className="vk-wbs-doc-link font-mono"
              >
                {context.sourceDocId}
              </button>
            )}
          </div>

          {/* Center: Spatial Blend Mode Quick Switch */}
          <div
            className="vk-wbs-mode-scroll vk-nav-scroll"
            role="group"
            aria-label={t(locale, "wbs.blend.groupLabel")}
          >
            <div className="vk-wbs-mode-group">
              {BLEND_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="vk-wbs-mode-btn vk-wbs-touch-btn"
                  data-active={simState.blend.mode === m.id ? "true" : "false"}
                  disabled={isSingleLight}
                  onClick={() => updateBlend({ mode: m.id })}
                >
                  {t(locale, m.labelKey)}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Split / Hold / Light Guide / Pick WB / Upload */}
          <div className="vk-wbs-topbar-right">
            <button
              type="button"
              className="vk-wbs-tool-btn vk-wbs-touch-btn"
              data-active={splitEnabled ? "true" : "false"}
              title={t(locale, "wbs.toolbar.splitTitle")}
              onClick={() => setSplitEnabled((v) => !v)}
            >
              <Columns2 size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wbs-tool-label">
                {t(locale, "wbs.toolbar.split")}
              </span>
            </button>

            <button
              type="button"
              className="vk-wbs-tool-btn vk-wbs-touch-btn"
              data-active={compareOriginal ? "true" : "false"}
              title={t(locale, "wbs.toolbar.holdTitle")}
              onPointerDown={() => setCompareOriginal(true)}
              onPointerUp={() => setCompareOriginal(false)}
              onPointerLeave={() => setCompareOriginal(false)}
              onPointerCancel={() => setCompareOriginal(false)}
            >
              <Eye size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wbs-tool-label">
                {t(locale, "wbs.toolbar.hold")}
              </span>
            </button>

            <button
              type="button"
              className="vk-wbs-tool-btn vk-wbs-touch-btn"
              data-active={showGuide ? "true" : "false"}
              title={t(locale, "wbs.toolbar.guideTitle")}
              onClick={() => setShowGuide((v) => !v)}
            >
              <ScanLine size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wbs-tool-label">
                {t(locale, "wbs.toolbar.guide")}
              </span>
            </button>

            <button
              type="button"
              className="vk-wbs-tool-btn vk-wbs-touch-btn"
              data-active={eyedropperActive ? "true" : "false"}
              title={t(locale, "wbs.toolbar.pickWbTitle")}
              onClick={() => setEyedropperActive((v) => !v)}
            >
              <Pipette size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wbs-tool-label">
                {t(locale, "wbs.toolbar.pickWb")}
              </span>
            </button>

            <button
              type="button"
              className="vk-wbs-tool-btn vk-wbs-touch-btn"
              title={t(locale, "wbs.toolbar.uploadTitle")}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wbs-tool-label">
                {t(locale, "wbs.toolbar.upload")}
              </span>
            </button>

            {onOpenGuide && (
              <button
                type="button"
                className="vk-wbs-tool-btn vk-wbs-touch-btn"
                title={t(locale, "tools.archive.guideTitle")}
                aria-label={t(locale, "tools.archive.guideTitle")}
                onClick={onOpenGuide}
              >
                <BookOpen size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="vk-wbs-tool-label">
                  {t(locale, "tools.archive.guideButton")}
                </span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileLoad(file);
                e.target.value = "";
              }}
            />
          </div>
        </header>

        {/* Main Workspace Body */}
        <div className="vk-wbs-body">
          {/* Left: Mandatory 0% Saturation Neutral Gray Proofing Canvas */}
          <section
            className="vk-wbs-stage"
            data-dragover={isDragOver ? "true" : "false"}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            aria-label={t(locale, "wbs.stage.aria")}
          >
            <div
              ref={frameRef}
              className="vk-wbs-canvas-frame"
              style={{ aspectRatio: `${imageAspect}` }}
            >
              <canvas
                ref={canvasRef}
                className="vk-wbs-canvas"
                data-eyedropper={eyedropperActive ? "true" : "false"}
                onClick={handleCanvasClick}
              />

              {/* Minimalist 1px Dashed Light Guide Overlay */}
              {showGuide && !compareOriginal && (
                <LightGuideOverlay
                  locale={locale}
                  state={simState}
                  aspect={imageAspect}
                />
              )}

              {/* Eyedropper Sample Reticle */}
              {sampleMarker && !compareOriginal && (
                <div
                  className="vk-wbs-sample-reticle"
                  style={{
                    left: `${sampleMarker.u * 100}%`,
                    top: `${sampleMarker.v * 100}%`,
                  }}
                  aria-hidden="true"
                >
                  <span className="vk-wbs-sample-box" />
                </div>
              )}

              {/* Split Screen Comparison Handle */}
              {splitEnabled && !compareOriginal && (
                <>
                  <div
                    className="vk-wbs-split-line"
                    style={{ left: `${splitRatio * 100}%` }}
                    onPointerDown={handleSplitPointerDown}
                    role="slider"
                    aria-label={t(locale, "wbs.toolbar.split")}
                    aria-valuemin={4}
                    aria-valuemax={96}
                    aria-valuenow={Math.round(splitRatio * 100)}
                    tabIndex={0}
                  >
                    <span className="vk-wbs-split-knob" />
                  </div>
                  <span className="vk-wbs-split-tag vk-wbs-split-tag-left font-mono">
                    {t(locale, "wbs.stage.original")}
                  </span>
                  <span className="vk-wbs-split-tag vk-wbs-split-tag-right font-mono">
                    {t(locale, "wbs.stage.simulated")}
                  </span>
                </>
              )}

              {/* Hold Original Indicator */}
              {compareOriginal && (
                <span className="vk-wbs-hold-badge font-mono">
                  {t(locale, "wbs.stage.holdingOriginal")}
                </span>
              )}

              {/* Eyedropper Prompt Banner */}
              {eyedropperActive && (
                <span className="vk-wbs-eyedropper-hint font-mono">
                  {t(locale, "wbs.stage.pickHint")}
                </span>
              )}
            </div>

            {/* Subtle Proofing Footer Strip */}
            <div className="vk-wbs-stage-footer">
              <span className="vk-wbs-stage-meta font-mono">
                {backend === "webgl2"
                  ? "WEBGL2 · LINEAR"
                  : "CANVAS 2D · LINEAR"}{" "}
                · 18% NEUTRAL
              </span>
              <div className="vk-wbs-stage-footer-right">
                {statusMessage && (
                  <span className="vk-wbs-status-pill font-mono" role="status">
                    {statusMessage}
                  </span>
                )}
                {isCustomPhoto && (
                  <button
                    type="button"
                    className="vk-wbs-restore-btn font-mono"
                    onClick={handleRestoreSample}
                  >
                    {t(locale, "wbs.stage.restoreSample")}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Right: Parameter Panel (Sticky Kelvin Bar -> Scenarios -> Camera WB -> Mixed Lights) */}
          <aside className="vk-wbs-panel">
            {/* 1. Sticky Kelvin Spectrum Bar */}
            <div className="vk-wbs-sticky-top">
              <KelvinSpectrumBar
                locale={locale}
                cameraKelvin={simState.cameraKelvin}
                cameraTint={simState.cameraTint}
                lightAKelvin={simState.lightA.kelvin}
                lightAStrength={simState.lightA.strength}
                lightBKelvin={simState.lightB.kelvin}
                lightBStrength={simState.lightB.strength}
              />
            </div>

            {/* Scrollable Parameter Body */}
            <div className="vk-wbs-panel-scroll vk-scrollbar-hidden">
              {/* 2. Classic Mixed-Light Scenarios + Reset */}
              <section className="vk-wbs-section">
                <div className="vk-wbs-section-head">
                  <h2 className="vk-eyebrow vk-wbs-section-title">
                    {t(locale, "wbs.section.scenarios")}
                  </h2>
                  <button
                    type="button"
                    className="vk-wbs-reset-btn"
                    onClick={handleResetAll}
                  >
                    <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "wbs.action.reset")}</span>
                  </button>
                </div>

                <div className="vk-wbs-scenario-grid">
                  {WB_SCENARIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="vk-wbs-scenario-btn vk-wbs-touch-btn"
                      data-active={
                        activeScenario === preset.id ? "true" : "false"
                      }
                      title={tDynamic(locale, preset.descKey, "")}
                      onClick={() => applyScenario(preset.id)}
                    >
                      <span className="vk-wbs-scenario-name">
                        {tDynamic(locale, preset.nameKey, preset.id)}
                      </span>
                      <span className="vk-wbs-scenario-meta font-mono">
                        {preset.id === "neutral-single"
                          ? "5500K"
                          : `${preset.state.lightA.kelvin / 1000}K / ${preset.state.lightB.kelvin / 1000}K`}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* 3. Camera White Balance Correction */}
              <section className="vk-wbs-section vk-wbs-section-featured">
                <div className="vk-wbs-section-head">
                  <h2 className="vk-eyebrow vk-wbs-section-title">
                    {t(locale, "wbs.section.cameraWb")}
                  </h2>
                  <button
                    type="button"
                    className="vk-wbs-pick-btn vk-wbs-touch-btn"
                    data-active={eyedropperActive ? "true" : "false"}
                    onClick={() => setEyedropperActive((v) => !v)}
                  >
                    <Pipette size={12} strokeWidth={1.7} aria-hidden="true" />
                    <span>{t(locale, "wbs.action.pickNeutral")}</span>
                  </button>
                </div>

                <div className="vk-wbs-sliders">
                  <SliderRow
                    label={t(locale, "wbs.param.cameraKelvin")}
                    value={simState.cameraKelvin}
                    defaultValue={KELVIN_NEUTRAL}
                    min={KELVIN_MIN}
                    max={KELVIN_MAX}
                    step={50}
                    suffix="K"
                    resetHint={resetHint}
                    onChange={(v) => updateCameraWb({ cameraKelvin: v })}
                    onReset={() =>
                      updateCameraWb({ cameraKelvin: KELVIN_NEUTRAL })
                    }
                  />
                  <SliderRow
                    label={t(locale, "wbs.param.cameraTint")}
                    value={simState.cameraTint}
                    defaultValue={0}
                    min={TINT_MIN}
                    max={TINT_MAX}
                    step={1}
                    signed
                    resetHint={resetHint}
                    onChange={(v) => updateCameraWb({ cameraTint: v })}
                    onReset={() => updateCameraWb({ cameraTint: 0 })}
                  />
                </div>
              </section>

              {/* 4A. Light A (Key / Indoor) */}
              <section className="vk-wbs-section">
                <button
                  type="button"
                  className="vk-wbs-collapse-head"
                  aria-expanded={openLightA}
                  onClick={() => setOpenLightA((v) => !v)}
                >
                  <span className="vk-wbs-collapse-left">
                    <span
                      className="vk-wbs-swatch-dot"
                      style={{ backgroundColor: lightASwatch }}
                      aria-hidden="true"
                    />
                    <span className="vk-eyebrow vk-wbs-section-title">
                      {t(locale, "wbs.section.lightA")}
                    </span>
                  </span>
                  <span className="vk-wbs-collapse-right">
                    <span className="vk-wbs-collapse-meta font-mono">
                      {Math.round(simState.lightA.kelvin)}K ·{" "}
                      {Math.round(simState.lightA.strength)}%
                    </span>
                    <ChevronDown
                      size={14}
                      strokeWidth={1.6}
                      className="vk-wbs-chevron"
                      data-open={openLightA ? "true" : "false"}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {openLightA && (
                  <div className="vk-wbs-sliders vk-wbs-collapse-body">
                    <SliderRow
                      label={t(locale, "wbs.param.kelvin")}
                      value={simState.lightA.kelvin}
                      defaultValue={KELVIN_NEUTRAL}
                      min={KELVIN_MIN}
                      max={KELVIN_MAX}
                      step={50}
                      suffix="K"
                      resetHint={resetHint}
                      onChange={(v) => updateLightA({ kelvin: v })}
                      onReset={() => updateLightA({ kelvin: KELVIN_NEUTRAL })}
                    />
                    <SliderRow
                      label={t(locale, "wbs.param.tint")}
                      value={simState.lightA.tint}
                      defaultValue={0}
                      min={TINT_MIN}
                      max={TINT_MAX}
                      step={1}
                      signed
                      resetHint={resetHint}
                      onChange={(v) => updateLightA({ tint: v })}
                      onReset={() => updateLightA({ tint: 0 })}
                    />
                    <SliderRow
                      label={t(locale, "wbs.param.strength")}
                      value={simState.lightA.strength}
                      defaultValue={0}
                      min={0}
                      max={100}
                      step={1}
                      suffix="%"
                      resetHint={resetHint}
                      onChange={(v) => updateLightA({ strength: v })}
                      onReset={() => updateLightA({ strength: 0 })}
                    />
                  </div>
                )}
              </section>

              {/* 4B. Light B (Ambient / Window) */}
              <section className="vk-wbs-section">
                <button
                  type="button"
                  className="vk-wbs-collapse-head"
                  aria-expanded={openLightB}
                  onClick={() => setOpenLightB((v) => !v)}
                >
                  <span className="vk-wbs-collapse-left">
                    <span
                      className="vk-wbs-swatch-dot"
                      style={{ backgroundColor: lightBSwatch }}
                      aria-hidden="true"
                    />
                    <span className="vk-eyebrow vk-wbs-section-title">
                      {t(locale, "wbs.section.lightB")}
                    </span>
                  </span>
                  <span className="vk-wbs-collapse-right">
                    <span className="vk-wbs-collapse-meta font-mono">
                      {Math.round(simState.lightB.kelvin)}K ·{" "}
                      {Math.round(simState.lightB.strength)}%
                    </span>
                    <ChevronDown
                      size={14}
                      strokeWidth={1.6}
                      className="vk-wbs-chevron"
                      data-open={openLightB ? "true" : "false"}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {openLightB && (
                  <div className="vk-wbs-sliders vk-wbs-collapse-body">
                    <SliderRow
                      label={t(locale, "wbs.param.kelvin")}
                      value={simState.lightB.kelvin}
                      defaultValue={KELVIN_NEUTRAL}
                      min={KELVIN_MIN}
                      max={KELVIN_MAX}
                      step={50}
                      suffix="K"
                      resetHint={resetHint}
                      onChange={(v) => updateLightB({ kelvin: v })}
                      onReset={() => updateLightB({ kelvin: KELVIN_NEUTRAL })}
                    />
                    <SliderRow
                      label={t(locale, "wbs.param.tint")}
                      value={simState.lightB.tint}
                      defaultValue={0}
                      min={TINT_MIN}
                      max={TINT_MAX}
                      step={1}
                      signed
                      resetHint={resetHint}
                      onChange={(v) => updateLightB({ tint: v })}
                      onReset={() => updateLightB({ tint: 0 })}
                    />
                    <SliderRow
                      label={t(locale, "wbs.param.strength")}
                      value={simState.lightB.strength}
                      defaultValue={0}
                      min={0}
                      max={100}
                      step={1}
                      suffix="%"
                      resetHint={resetHint}
                      onChange={(v) => updateLightB({ strength: v })}
                      onReset={() => updateLightB({ strength: 0 })}
                    />
                  </div>
                )}
              </section>

              {/* 4C. Spatial Blend Geometry */}
              <section className="vk-wbs-section">
                <button
                  type="button"
                  className="vk-wbs-collapse-head"
                  aria-expanded={openBlend}
                  onClick={() => setOpenBlend((v) => !v)}
                >
                  <span className="vk-wbs-collapse-left">
                    <span className="vk-eyebrow vk-wbs-section-title">
                      {t(locale, "wbs.section.spatialBlend")}
                    </span>
                  </span>
                  <span className="vk-wbs-collapse-right">
                    <span className="vk-wbs-collapse-meta font-mono">
                      {tDynamic(
                        locale,
                        `wbs.blend.${simState.blend.mode}`,
                        simState.blend.mode,
                      )}
                    </span>
                    <ChevronDown
                      size={14}
                      strokeWidth={1.6}
                      className="vk-wbs-chevron"
                      data-open={openBlend ? "true" : "false"}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {openBlend && (
                  <div className="vk-wbs-sliders vk-wbs-collapse-body">
                    <div
                      className="vk-wbs-seg-row"
                      role="group"
                      aria-label={t(locale, "wbs.blend.groupLabel")}
                    >
                      {BLEND_MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className="vk-wbs-seg-btn vk-wbs-touch-btn"
                          data-active={
                            simState.blend.mode === m.id ? "true" : "false"
                          }
                          onClick={() => updateBlend({ mode: m.id })}
                        >
                          {t(locale, m.labelKey)}
                        </button>
                      ))}
                    </div>

                    {simState.blend.mode === "gradient" && (
                      <>
                        <SliderRow
                          label={t(locale, "wbs.param.angle")}
                          value={simState.blend.angle}
                          defaultValue={0}
                          min={0}
                          max={360}
                          step={1}
                          suffix="°"
                          resetHint={resetHint}
                          onChange={(v) => updateBlend({ angle: v })}
                          onReset={() => updateBlend({ angle: 0 })}
                        />
                        <SliderRow
                          label={t(locale, "wbs.param.position")}
                          value={simState.blend.position}
                          defaultValue={50}
                          min={5}
                          max={95}
                          step={1}
                          suffix="%"
                          resetHint={resetHint}
                          onChange={(v) => updateBlend({ position: v })}
                          onReset={() => updateBlend({ position: 50 })}
                        />
                      </>
                    )}

                    {simState.blend.mode === "radial" && (
                      <>
                        <SliderRow
                          label={t(locale, "wbs.param.centerX")}
                          value={simState.blend.centerX}
                          defaultValue={50}
                          min={0}
                          max={100}
                          step={1}
                          suffix="%"
                          resetHint={resetHint}
                          onChange={(v) => updateBlend({ centerX: v })}
                          onReset={() => updateBlend({ centerX: 50 })}
                        />
                        <SliderRow
                          label={t(locale, "wbs.param.centerY")}
                          value={simState.blend.centerY}
                          defaultValue={50}
                          min={0}
                          max={100}
                          step={1}
                          suffix="%"
                          resetHint={resetHint}
                          onChange={(v) => updateBlend({ centerY: v })}
                          onReset={() => updateBlend({ centerY: 50 })}
                        />
                        <SliderRow
                          label={t(locale, "wbs.param.radius")}
                          value={simState.blend.radius}
                          defaultValue={46}
                          min={10}
                          max={100}
                          step={1}
                          suffix="%"
                          resetHint={resetHint}
                          onChange={(v) => updateBlend({ radius: v })}
                          onReset={() => updateBlend({ radius: 46 })}
                        />
                      </>
                    )}

                    {simState.blend.mode === "luma" && (
                      <SliderRow
                        label={t(locale, "wbs.param.lumaPivot")}
                        value={simState.blend.lumaPivot}
                        defaultValue={50}
                        min={10}
                        max={90}
                        step={1}
                        suffix="%"
                        resetHint={resetHint}
                        onChange={(v) => updateBlend({ lumaPivot: v })}
                        onReset={() => updateBlend({ lumaPivot: 50 })}
                      />
                    )}

                    <SliderRow
                      label={t(locale, "wbs.param.softness")}
                      value={simState.blend.softness}
                      defaultValue={46}
                      min={0}
                      max={100}
                      step={1}
                      suffix="%"
                      resetHint={resetHint}
                      onChange={(v) => updateBlend({ softness: v })}
                      onReset={() => updateBlend({ softness: 46 })}
                    />
                  </div>
                )}
              </section>

              {/* Related Knowledge Archive Links */}
              {onNavigateDoc && (
                <section className="vk-wbs-section vk-wbs-docs-section">
                  <h2 className="vk-eyebrow vk-wbs-section-title">
                    {t(locale, "wbs.section.relatedNotes")}
                  </h2>
                  <div className="vk-wbs-doc-list">
                    {RELATED_DOCS.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        className="vk-wbs-related-link"
                        onClick={() => onNavigateDoc(doc.id)}
                      >
                        <span className="font-mono vk-wbs-related-id">
                          {doc.id}
                        </span>
                        <span className="vk-wbs-related-title">
                          {t(locale, doc.labelKey)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
