import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Columns2,
  Eye,
  HelpCircle,
  ImagePlus,
  RotateCcw,
} from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t } from "@/i18n";
import type { MessageKey } from "@/i18n/messages";
import { resolveContentUrl } from "@/lib/paths";
import {
  clamp,
  clonePreset,
  createNeutralPreset,
  normalizeJsonPreset,
  type UnifiedPreset,
} from "@tools/shared/parsers";
import {
  BUILTIN_SEED_ENTRIES,
  buildPresetLibraryEntries,
} from "@tools/shared/preset-library";
import {
  GradingRenderer,
  type GradingViewMode,
  type ImageSource,
  type RendererBackend,
} from "@tools/shared/renderer/grading-renderer";
import type { HistogramData } from "@tools/shared/renderer/histogram";
import {
  isSupportedImageFile,
  loadLocalImageFile,
} from "@tools/shared/renderer/image-loader";
import { createDefaultSampleImage } from "@tools/shared/renderer/sample-image";
import {
  UnifiedScopesSampler,
  type ImageTelemetry,
} from "@tools/shared/renderer/scopes";
import type { VectorscopeData } from "@tools/shared/renderer/vectorscope";
import type { ToolViewProps } from "@tools/types";
import {
  BW_FILTER_PRESETS,
  DEFAULT_BW_MIXER,
  matchBwPresetId,
  resolveBwWeights,
  type BwFilterPreset,
  type BwMixerState,
} from "./bw-presets";
import { ScopesPanel } from "./ScopesPanel";

const DEFAULT_ASIDE_WIDTH = 348;
const MIN_ASIDE_WIDTH = 280;
const MAX_ASIDE_WIDTH = 560;
const MIN_STAGE_WIDTH = 420;
const ASIDE_WIDTH_STORAGE_KEY = "vk:webgl-previewer:aside-width";

function computeMaxAsideWidth(containerWidth: number): number {
  if (containerWidth <= 0) return MAX_ASIDE_WIDTH;
  const halfCap = Math.floor(containerWidth * 0.5);
  const stageCap = Math.floor(containerWidth - MIN_STAGE_WIDTH);
  return Math.max(MIN_ASIDE_WIDTH, Math.min(MAX_ASIDE_WIDTH, halfCap, stageCap));
}

function clampAsideWidth(candidate: number, containerWidth: number): number {
  const maxW = computeMaxAsideWidth(containerWidth);
  return Math.round(clamp(candidate, MIN_ASIDE_WIDTH, maxW));
}

function readStoredAsideWidth(): number {
  if (typeof window === "undefined") return DEFAULT_ASIDE_WIDTH;
  try {
    const raw = window.localStorage.getItem(ASIDE_WIDTH_STORAGE_KEY);
    if (!raw) return DEFAULT_ASIDE_WIDTH;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= MIN_ASIDE_WIDTH) {
      return Math.round(clamp(parsed, MIN_ASIDE_WIDTH, MAX_ASIDE_WIDTH));
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_ASIDE_WIDTH;
}

function writeStoredAsideWidth(width: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ASIDE_WIDTH_STORAGE_KEY, String(Math.round(width)));
  } catch {
    // Ignore storage access errors
  }
}

const VIEW_MODES: readonly {
  id: GradingViewMode;
  labelKey: MessageKey;
  badgeKey: MessageKey;
}[] = [
  { id: "color", labelKey: "wp.mode.color", badgeKey: "wp.badge.color" },
  {
    id: "false-color",
    labelKey: "wp.mode.falseColor",
    badgeKey: "wp.badge.falseColor",
  },
  {
    id: "squint-test",
    labelKey: "wp.mode.squint",
    badgeKey: "wp.badge.squint",
  },
  { id: "bw-luma", labelKey: "wp.mode.bwLuma", badgeKey: "wp.badge.bwLuma" },
  { id: "bw-mixer", labelKey: "wp.mode.bwMixer", badgeKey: "wp.badge.bwMixer" },
  { id: "channel-r", labelKey: "wp.mode.channelR", badgeKey: "wp.badge.chR" },
  { id: "channel-g", labelKey: "wp.mode.channelG", badgeKey: "wp.badge.chG" },
  { id: "channel-b", labelKey: "wp.mode.channelB", badgeKey: "wp.badge.chB" },
] as const;

const FALSE_COLOR_ZONES: readonly {
  ire: string;
  zone: string;
  swatch: string;
  labelKey: MessageKey;
  tipKey: MessageKey;
  highlight?: boolean;
}[] = [
  {
    ire: ">98%",
    zone: "X",
    swatch: "#f51a1a",
    labelKey: "wp.fc.clipWhite",
    tipKey: "wp.fc.tipClipWhite",
  },
  {
    ire: "85–98%",
    zone: "IX",
    swatch: "#fa9b1a",
    labelKey: "wp.fc.hiWarn",
    tipKey: "wp.fc.tipHiWarn",
  },
  {
    ire: "52–68%",
    zone: "VI–VII",
    swatch: "#f2a3b8",
    labelKey: "wp.fc.skin",
    tipKey: "wp.fc.tipSkin",
    highlight: true,
  },
  {
    ire: "42–48%",
    zone: "V",
    swatch: "#24c747",
    labelKey: "wp.fc.midGray",
    tipKey: "wp.fc.tipMidGray",
    highlight: true,
  },
  {
    ire: "2–20%",
    zone: "I–III",
    swatch: "#1a9edb",
    labelKey: "wp.fc.shadows",
    tipKey: "wp.fc.tipShadows",
  },
  {
    ire: "<2%",
    zone: "0",
    swatch: "#5c128f",
    labelKey: "wp.fc.clipBlack",
    tipKey: "wp.fc.tipClipBlack",
  },
];

interface SliderRowProps {
  label: string;
  value: number;
  defaultValue?: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  decimals?: number;
  accent?: "r" | "g" | "b";
  resetHint: string;
  onChange: (next: number) => void;
  onReset: () => void;
}

function SliderRow({
  label,
  value,
  defaultValue = 0,
  min,
  max,
  step = 1,
  suffix = "",
  decimals = 0,
  accent,
  resetHint,
  onChange,
  onReset,
}: SliderRowProps) {
  const isModified = Math.abs(value - defaultValue) > 1e-4;
  const formatted =
    decimals > 0
      ? `${value > 0 ? "+" : ""}${value.toFixed(decimals)}${suffix}`
      : `${value > 0 && min < 0 ? "+" : ""}${Math.round(value)}${suffix}`;

  return (
    <div
      className="vk-wp-slider-row"
      data-modified={isModified ? "true" : "false"}
    >
      <div className="vk-wp-slider-head">
        <span
          className="vk-wp-slider-label"
          data-channel={accent}
          title={resetHint}
          onDoubleClick={onReset}
        >
          {label}
        </span>
        <button
          type="button"
          className="vk-wp-slider-val font-mono"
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
        className="vk-wp-range"
        onDoubleClick={onReset}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/**
 * Resolves the clean signal view mode for scopes so False Color, Clipping,
 * and Split overlays never pollute Histogram, Vectorscope, or Telemetry.
 */
function resolveScopeViewMode(
  viewMode: GradingViewMode,
  squintMonochrome: boolean,
): GradingViewMode {
  if (viewMode === "false-color") return "color";
  if (viewMode === "squint-test") {
    return squintMonochrome ? "bw-luma" : "color";
  }
  return viewMode;
}

export default function WebglPreviewerView({
  mode,
  context,
  onNavigateDoc,
  onBackToStudio,
  onOpenGuide,
}: ToolViewProps) {
  const { index, locale, assetBaseUrl } = useToolEnvironment();
  const recipes = useMemo(() => index?.recipes ?? [], [index]);

  const libraryEntries = useMemo(
    () => buildPresetLibraryEntries(BUILTIN_SEED_ENTRIES, recipes, []),
    [recipes],
  );

  // Read-only Recipe & Lightweight Diagnostic Controls
  const [preset, setPreset] = useState<UnifiedPreset>(() =>
    createNeutralPreset({ id: "NEUTRAL_BASE", name: "Neutral Base" }),
  );
  const [activeRecipeId, setActiveRecipeId] = useState<string>("");
  const [testExposure, setTestExposure] = useState<number>(0);

  // Diagnostic View Mode & Mode-Specific Params
  const [viewMode, setViewMode] = useState<GradingViewMode>("color");
  const [squintRadius, setSquintRadius] = useState<number>(12);
  const [squintMonochrome, setSquintMonochrome] = useState<boolean>(false);
  const [bwMixer, setBwMixer] = useState<BwMixerState>(DEFAULT_BW_MIXER);

  // Proofing & Comparison Overlays
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showClipping, setShowClipping] = useState(false);

  // Image Source State
  const [imageSource, setImageSource] = useState<ImageSource | null>(() =>
    createDefaultSampleImage(1200, 800),
  );
  const [imageVersion, setImageVersion] = useState(1);
  const [isCustomPhoto, setIsCustomPhoto] = useState(false);
  const [imageMeta, setImageMeta] = useState({
    name: "SAMPLE",
    width: 1200,
    height: 800,
  });
  const [imageError, setImageError] = useState<string | null>(null);
  const [backend, setBackend] = useState<RendererBackend>("webgl2");
  const [histogram, setHistogram] = useState<HistogramData | null>(null);
  const [vectorscope, setVectorscope] = useState<VectorscopeData | null>(null);
  const [telemetry, setTelemetry] = useState<ImageTelemetry | null>(null);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [selectedFcZone, setSelectedFcZone] = useState<string>("42–48%");
  const [asideWidth, setAsideWidth] = useState<number>(readStoredAsideWidth);
  const [isResizingAside, setIsResizingAside] = useState(false);
  const [asideMaxWidth, setAsideMaxWidth] = useState<number>(MAX_ASIDE_WIDTH);

  // Refs
  const shellRef = useRef<HTMLDivElement | null>(null);
  const topbarRef = useRef<HTMLElement | null>(null);
  const splitterRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const probeSpanRef = useRef<HTMLSpanElement | null>(null);
  const metaSpanRef = useRef<HTMLSpanElement | null>(null);
  const containerWidthRef = useRef<number>(0);
  const asideWidthRef = useRef<number>(asideWidth);
  asideWidthRef.current = asideWidth;
  const resizeDragRef = useRef<{ startX: number; startWidth: number } | null>(
    null,
  );
  const rendererRef = useRef<GradingRenderer | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeRendererRef = useRef<GradingRenderer | null>(null);
  const scopesSamplerRef = useRef<UnifiedScopesSampler | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSeqRef = useRef(0);
  const scopeTimerRef = useRef<number | null>(null);
  const lastScopeTimeRef = useRef(0);

  const bwWeights = useMemo(() => resolveBwWeights(bwMixer), [bwMixer]);
  const activeBwPresetId = useMemo(() => matchBwPresetId(bwMixer), [bwMixer]);
  const scopeViewMode = useMemo(
    () => resolveScopeViewMode(viewMode, squintMonochrome),
    [viewMode, squintMonochrome],
  );

  const activeViewMeta = useMemo(
    () => VIEW_MODES.find((m) => m.id === viewMode) ?? VIEW_MODES[0],
    [viewMode],
  );
  const activeViewBadge = t(locale, activeViewMeta.badgeKey);

  const hasAnyResettableState =
    activeRecipeId !== "" ||
    Math.abs(testExposure) > 1e-4 ||
    squintRadius !== 12 ||
    squintMonochrome ||
    bwMixer.red !== DEFAULT_BW_MIXER.red ||
    bwMixer.green !== DEFAULT_BW_MIXER.green ||
    bwMixer.blue !== DEFAULT_BW_MIXER.blue;

  const latestRef = useRef({
    preset,
    imageSource,
    splitEnabled,
    splitRatio,
    compareOriginal,
    viewMode,
    scopeViewMode,
    bwWeights,
    showClipping,
    testExposure,
    squintRadius,
    squintMonochrome,
  });
  latestRef.current = {
    preset,
    imageSource,
    splitEnabled,
    splitRatio,
    compareOriginal,
    viewMode,
    scopeViewMode,
    bwWeights,
    showClipping,
    testExposure,
    squintRadius,
    squintMonochrome,
  };

  // Sync sticky topbar height & re-clamp resizable aside width when container resizes
  useEffect(() => {
    const topbar = topbarRef.current;
    const shell = shellRef.current;
    if (!topbar || !shell) return;

    const syncLayoutMetrics = () => {
      shell.style.setProperty(
        "--vk-wp-topbar-h",
        `${Math.round(topbar.getBoundingClientRect().height)}px`,
      );
      const cw = Math.round(shell.getBoundingClientRect().width);
      if (cw > 0) {
        containerWidthRef.current = cw;
        const nextMax = computeMaxAsideWidth(cw);
        setAsideMaxWidth(nextMax);
        if (cw >= 960) {
          const clamped = clampAsideWidth(asideWidthRef.current, cw);
          if (clamped !== asideWidthRef.current) {
            asideWidthRef.current = clamped;
            shell.style.setProperty("--vk-wp-aside-w", `${clamped}px`);
            setAsideWidth(clamped);
          }
        }
      }
    };
    syncLayoutMetrics();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncLayoutMetrics);
    observer.observe(topbar);
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  // Keep CSS custom property synced with React asideWidth state
  useEffect(() => {
    shellRef.current?.style.setProperty("--vk-wp-aside-w", `${asideWidth}px`);
  }, [asideWidth]);

  // Single-pass throttled pure-signal scope + telemetry sampling (never polluted by False Color / Clipping / Split)
  const scheduleScopeSample = useCallback(() => {
    const runSample = () => {
      const sRenderer = scopeRendererRef.current;
      const sCanvas = scopeCanvasRef.current;
      const sampler = scopesSamplerRef.current;
      const cur = latestRef.current;
      if (!sRenderer || !sCanvas || !sampler || !cur.imageSource) return;

      lastScopeTimeRef.current = performance.now();
      sRenderer.render(cur.preset, {
        splitRatio: 0,
        compareOriginal: cur.compareOriginal,
        viewMode: cur.scopeViewMode,
        bwWeights: cur.bwWeights,
        showClipping: false,
        testExposure: cur.testExposure,
      });

      const sampled = sampler.sample(sCanvas, 180, 64, 112);
      if (sampled) {
        setHistogram(sampled.histogram);
        setVectorscope(sampled.vectorscope);
        setTelemetry(sampled.telemetry);
      }
    };

    const now = performance.now();
    const elapsed = now - lastScopeTimeRef.current;
    if (scopeTimerRef.current !== null) {
      window.clearTimeout(scopeTimerRef.current);
      scopeTimerRef.current = null;
    }

    if (elapsed >= 90) {
      runSample();
    } else {
      scopeTimerRef.current = window.setTimeout(() => {
        scopeTimerRef.current = null;
        runSample();
      }, 90 - elapsed);
    }
  }, []);

  // Mount main WebGL2 renderer + low-res offscreen scope renderer and dispose cleanly on unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new GradingRenderer(canvas);
    const scopeCanvas = document.createElement("canvas");
    const scopeRenderer = new GradingRenderer(scopeCanvas);
    const sampler = new UnifiedScopesSampler();

    rendererRef.current = renderer;
    scopeCanvasRef.current = scopeCanvas;
    scopeRendererRef.current = scopeRenderer;
    scopesSamplerRef.current = sampler;
    setBackend(renderer.getBackend());

    const cur = latestRef.current;
    if (cur.imageSource) {
      renderer.setImage(cur.imageSource);
      renderer.render(cur.preset, {
        splitRatio: cur.splitEnabled ? cur.splitRatio : 0,
        compareOriginal: cur.compareOriginal,
        viewMode: cur.viewMode,
        bwWeights: cur.bwWeights,
        showClipping: cur.showClipping,
        testExposure: cur.testExposure,
        squintRadius: cur.squintRadius,
        squintMonochrome: cur.squintMonochrome,
      });

      scopeRenderer.setImage(cur.imageSource, 200);
      scopeRenderer.render(cur.preset, {
        splitRatio: 0,
        compareOriginal: cur.compareOriginal,
        viewMode: cur.scopeViewMode,
        bwWeights: cur.bwWeights,
        showClipping: false,
        testExposure: cur.testExposure,
      });
      const initial = sampler.sample(scopeCanvas, 180, 64, 112);
      if (initial) {
        setHistogram(initial.histogram);
        setVectorscope(initial.vectorscope);
        setTelemetry(initial.telemetry);
      }
    }

    return () => {
      if (scopeTimerRef.current !== null) {
        window.clearTimeout(scopeTimerRef.current);
        scopeTimerRef.current = null;
      }
      renderer.dispose();
      scopeRenderer.dispose();
      sampler.dispose();
      rendererRef.current = null;
      scopeRendererRef.current = null;
      scopeCanvasRef.current = null;
      scopesSamplerRef.current = null;
    };
  }, []);

  // Re-upload texture to both main and offscreen scope renderers when image changes
  useEffect(() => {
    const renderer = rendererRef.current;
    const scopeRenderer = scopeRendererRef.current;
    if (!renderer || !imageSource) return;
    const cur = latestRef.current;
    renderer.setImage(imageSource);
    renderer.render(cur.preset, {
      splitRatio: cur.splitEnabled ? cur.splitRatio : 0,
      compareOriginal: cur.compareOriginal,
      viewMode: cur.viewMode,
      bwWeights: cur.bwWeights,
      showClipping: cur.showClipping,
      testExposure: cur.testExposure,
      squintRadius: cur.squintRadius,
      squintMonochrome: cur.squintMonochrome,
    });
    if (scopeRenderer) {
      scopeRenderer.setImage(imageSource, 200);
    }
    scheduleScopeSample();
  }, [imageSource, imageVersion, scheduleScopeSample]);

  // Main display canvas render (60fps rAF)
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !imageSource) return;
    const rafId = window.requestAnimationFrame(() => {
      renderer.render(preset, {
        splitRatio: splitEnabled ? splitRatio : 0,
        compareOriginal,
        viewMode,
        bwWeights,
        showClipping,
        testExposure,
        squintRadius,
        squintMonochrome,
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    preset,
    imageSource,
    imageVersion,
    splitEnabled,
    splitRatio,
    compareOriginal,
    viewMode,
    bwWeights,
    showClipping,
    testExposure,
    squintRadius,
    squintMonochrome,
  ]);

  // Pure-signal scope sampling (intentionally decoupled from splitEnabled, splitRatio, showClipping, squintRadius)
  useEffect(() => {
    if (!imageSource) return;
    scheduleScopeSample();
  }, [
    preset,
    imageSource,
    imageVersion,
    compareOriginal,
    scopeViewMode,
    bwWeights,
    testExposure,
    scheduleScopeSample,
  ]);

  // Load archive recipe (read-only diagnostic inspection)
  const loadRecipeById = useCallback(
    async (recipeId: string) => {
      if (!recipeId) {
        setPreset(
          createNeutralPreset({ id: "NEUTRAL_BASE", name: "Neutral Base" }),
        );
        setActiveRecipeId("");
        return;
      }

      const entry = libraryEntries.find(
        (e) => e.id.toLowerCase() === recipeId.toLowerCase(),
      );
      if (entry?.preset) {
        setPreset(clonePreset(entry.preset));
        setActiveRecipeId(entry.id);
        setImageError(null);
        return;
      }

      const relPath =
        entry?.recipePath ?? `03-parameters-recipes/recipes/${recipeId}.json`;
      try {
        const url = resolveContentUrl(relPath, assetBaseUrl);
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: unknown = await res.json();
        const normalized = normalizeJsonPreset(json, entry?.name ?? recipeId);
        setPreset(normalized.preset);
        setActiveRecipeId(entry?.id ?? recipeId);
        setImageError(null);
      } catch {
        setImageError(t(locale, "wp.error.recipeLoad", { id: recipeId }));
      }
    },
    [assetBaseUrl, libraryEntries, locale],
  );

  // Auto-select diagnostic mode or recipe based on launch context
  useEffect(() => {
    const docId = context?.sourceDocId?.toUpperCase();
    if (docId === "DNA-CLR-001") {
      setViewMode("bw-mixer");
    } else if (docId === "TH-LGT-001" || docId === "TH-TON-001") {
      setViewMode("false-color");
    } else if (docId === "TH-PSY-001") {
      setViewMode("squint-test");
    }

    if (context?.initialPreset) {
      try {
        const normalized = normalizeJsonPreset(
          context.initialPreset,
          context.recipeIds?.[0],
        );
        setPreset(normalized.preset);
        setActiveRecipeId(normalized.preset.meta.id);
      } catch {
        // ignore invalid initialPreset
      }
    } else if (context?.recipeIds?.[0]) {
      void loadRecipeById(context.recipeIds[0]);
    }

    const refUrl = context?.referenceImages?.[0];
    if (refUrl) {
      let cancelled = false;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (cancelled || img.naturalWidth <= 0) return;
        setImageSource(img);
        setImageVersion((v) => v + 1);
        setIsCustomPhoto(true);
        setImageMeta({
          name: "REFERENCE",
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      };
      img.src = refUrl;
      return () => {
        cancelled = true;
      };
    }
  }, [
    context?.initialPreset,
    context?.recipeIds,
    context?.referenceImages,
    context?.sourceDocId,
    loadRecipeById,
  ]);

  // Local image upload handler (auto-downsampled to <= 2048px long edge)
  const handleLoadImageFile = useCallback(
    async (file: File) => {
      if (!isSupportedImageFile(file)) {
        setImageError(t(locale, "wp.error.unsupportedFormat"));
        return;
      }
      const seq = ++uploadSeqRef.current;
      setImageError(null);
      try {
        const decoded = await loadLocalImageFile(file, 2048);
        if (seq !== uploadSeqRef.current) return;
        setImageSource(decoded.canvas);
        setImageVersion((v) => v + 1);
        setIsCustomPhoto(true);
        setImageMeta({
          name: file.name.slice(0, 22),
          width: decoded.width,
          height: decoded.height,
        });
      } catch (err) {
        if (seq !== uploadSeqRef.current) return;
        setImageError(
          err instanceof Error ? err.message : t(locale, "wp.error.decode"),
        );
      }
    },
    [locale],
  );

  const handleResetSample = useCallback(() => {
    uploadSeqRef.current += 1;
    setImageError(null);
    setIsCustomPhoto(false);
    setImageSource(createDefaultSampleImage(1200, 800));
    setImageVersion((v) => v + 1);
    setImageMeta({ name: "SAMPLE", width: 1200, height: 800 });
  }, []);

  const handleResetAll = useCallback(() => {
    setPreset(
      createNeutralPreset({ id: "NEUTRAL_BASE", name: "Neutral Base" }),
    );
    setActiveRecipeId("");
    setTestExposure(0);
    setSquintRadius(12);
    setSquintMonochrome(false);
    setBwMixer(DEFAULT_BW_MIXER);
  }, []);

  // Darkroom keyboard shortcuts (1-8 modes, Hold Space/\, S Split, C Clip, R Reset, ? Help)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;

      if (e.key === "Escape") {
        setShortcutsOpen(false);
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key >= "1" && e.key <= "8") {
        const idx = Number(e.key) - 1;
        const nextMode = VIEW_MODES[idx];
        if (nextMode) {
          e.preventDefault();
          setViewMode(nextMode.id);
        }
        return;
      }

      if (e.code === "Space" || e.key === "\\") {
        e.preventDefault();
        if (!e.repeat) setCompareOriginal(true);
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === "s" && !e.repeat) {
        e.preventDefault();
        setSplitEnabled((v) => !v);
      } else if (lower === "c" && !e.repeat) {
        e.preventDefault();
        if (latestRef.current.viewMode !== "false-color") {
          setShowClipping((v) => !v);
        }
      } else if (lower === "r" && !e.repeat) {
        e.preventDefault();
        handleResetAll();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "\\") {
        setCompareOriginal(false);
      }
    };

    const onBlur = () => {
      setCompareOriginal(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [handleResetAll]);

  const applyBwPreset = useCallback((p: BwFilterPreset) => {
    setBwMixer((prev) => ({
      ...prev,
      red: p.red,
      green: p.green,
      blue: p.blue,
    }));
  }, []);

  // Split curtain pointer & keyboard handlers
  const updateSplitFromClientX = useCallback((clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    setSplitRatio(clamp((clientX - rect.left) / rect.width, 0.02, 0.98));
  }, []);

  const handleSplitPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!splitEnabled) return;
      setIsDraggingSplit(true);
      updateSplitFromClientX(e.clientX);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [splitEnabled, updateSplitFromClientX],
  );

  // Zero-re-render live pixel / IRE / Zone probe on canvas pointer hover
  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isDraggingSplit) {
        updateSplitFromClientX(e.clientX);
      }
      const canvas = canvasRef.current;
      const sampler = scopesSamplerRef.current;
      const probeEl = probeSpanRef.current;
      const metaEl = metaSpanRef.current;
      if (!canvas || !sampler || !probeEl || !metaEl) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      if (u < 0 || u > 1 || v < 0 || v > 1) return;

      const sample = sampler.probeNormalized(u, v);
      if (!sample) return;

      const rStr = String(sample.r).padStart(3, " ");
      const gStr = String(sample.g).padStart(3, " ");
      const bStr = String(sample.b).padStart(3, " ");
      const ireStr = String(sample.ire).padStart(2, " ");
      probeEl.textContent = `R ${rStr} G ${gStr} B ${bStr} · ${ireStr}% IRE · ${sample.zone}`;
      probeEl.hidden = false;
      metaEl.hidden = true;
    },
    [isDraggingSplit, updateSplitFromClientX],
  );

  const handleCanvasPointerLeave = useCallback(() => {
    if (probeSpanRef.current) probeSpanRef.current.hidden = true;
    if (metaSpanRef.current) metaSpanRef.current.hidden = false;
  }, []);

  const handleSplitPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingSplit) return;
      setIsDraggingSplit(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    },
    [isDraggingSplit],
  );

  const handleSplitKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 0.1 : 0.01;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSplitRatio((prev) => clamp(prev - step, 0.02, 0.98));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSplitRatio((prev) => clamp(prev + step, 0.02, 0.98));
      } else if (e.key === "Home") {
        e.preventDefault();
        setSplitRatio(0.02);
      } else if (e.key === "End") {
        e.preventDefault();
        setSplitRatio(0.98);
      }
    },
    [],
  );

  // Resizable vertical splitter handlers (60fps CSS-var drag + commit on pointer-up)
  const commitAsideWidth = useCallback((nextWidth: number) => {
    const clamped = clampAsideWidth(nextWidth, containerWidthRef.current);
    asideWidthRef.current = clamped;
    shellRef.current?.style.setProperty("--vk-wp-aside-w", `${clamped}px`);
    setAsideWidth(clamped);
    writeStoredAsideWidth(clamped);
  }, []);

  const handleSplitterPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      resizeDragRef.current = {
        startX: e.clientX,
        startWidth: asideWidthRef.current,
      };
      setIsResizingAside(true);
      if (probeSpanRef.current) probeSpanRef.current.hidden = true;
      if (metaSpanRef.current) metaSpanRef.current.hidden = false;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [],
  );

  const handleSplitterPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = resizeDragRef.current;
      if (!drag) return;
      // Dragging left increases aside width; dragging right decreases aside width
      const deltaX = drag.startX - e.clientX;
      const next = clampAsideWidth(
        drag.startWidth + deltaX,
        containerWidthRef.current,
      );
      if (next !== asideWidthRef.current) {
        asideWidthRef.current = next;
        shellRef.current?.style.setProperty("--vk-wp-aside-w", `${next}px`);
        splitterRef.current?.setAttribute("aria-valuenow", String(next));
      }
    },
    [],
  );

  const handleSplitterPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!resizeDragRef.current) return;
      resizeDragRef.current = null;
      setIsResizingAside(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      commitAsideWidth(asideWidthRef.current);
    },
    [commitAsideWidth],
  );

  const handleSplitterDoubleClick = useCallback(() => {
    commitAsideWidth(DEFAULT_ASIDE_WIDTH);
  }, [commitAsideWidth]);

  const handleSplitterKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 40 : 16;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        commitAsideWidth(asideWidthRef.current + step);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        commitAsideWidth(asideWidthRef.current - step);
      } else if (e.key === "Home") {
        e.preventDefault();
        commitAsideWidth(MIN_ASIDE_WIDTH);
      } else if (e.key === "End") {
        e.preventDefault();
        commitAsideWidth(computeMaxAsideWidth(containerWidthRef.current));
      } else if (e.key === "Enter") {
        e.preventDefault();
        commitAsideWidth(DEFAULT_ASIDE_WIDTH);
      }
    },
    [commitAsideWidth],
  );

  const isMonochromeOutput =
    scopeViewMode === "bw-luma" ||
    scopeViewMode === "bw-mixer" ||
    scopeViewMode === "channel-r" ||
    scopeViewMode === "channel-g" ||
    scopeViewMode === "channel-b";

  const isClipDisabled = viewMode === "false-color";
  const resetHint = t(locale, "wp.slider.doubleClickReset");

  return (
    <div className="vk-wp" data-mode={mode}>
      <div
        ref={shellRef}
        className="vk-wp-shell"
        data-resizing={isResizingAside ? "true" : "false"}
      >
        {/* Hidden local photo input */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleLoadImageFile(file);
            e.target.value = "";
          }}
        />

        {/* Single-Row Compact Workbench Top Bar (Sticky on Narrow/Mobile) */}
        <header
          ref={topbarRef}
          className="vk-wp-topbar"
          role="toolbar"
          aria-label={t(locale, "wp.toolbar.ariaLabel")}
        >
          {/* Left: Back to Studio (aligned with ToolsPage .vk-action-link) + Pipe + Serif Title */}
          <div className="vk-wp-topbar-left">
            {onBackToStudio && (
              <button
                type="button"
                className="vk-action-link vk-wp-back-btn vk-wp-touch-btn"
                onClick={onBackToStudio}
                aria-label={t(locale, "tools.backToStudio")}
              >
                <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="vk-wp-back-text">
                  {t(locale, "wp.topbar.back")}
                </span>
              </button>
            )}

            <span aria-hidden="true" className="vk-pipe-sep shrink-0">
              |
            </span>

            <h1 className="vk-wp-topbar-title">
              {t(locale, "wp.topbar.shortTitle")}
            </h1>

            {context?.sourceDocId && onNavigateDoc && (
              <>
                <span aria-hidden="true" className="vk-pipe-sep shrink-0">
                  |
                </span>
                <button
                  type="button"
                  className="vk-wp-doc-link font-mono"
                  onClick={() => onNavigateDoc(context.sourceDocId!)}
                  title={t(locale, "wp.context.backDoc")}
                >
                  {context.sourceDocId}
                </button>
              </>
            )}
          </div>

          {/* Center Anchor: Diagnostic Mode Segmented Bar */}
          <div
            className="vk-wp-mode-scroll vk-nav-scroll"
            role="radiogroup"
            aria-label={t(locale, "wp.mode.ariaLabel")}
          >
            <div className="vk-wp-mode-group">
              {VIEW_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={viewMode === m.id}
                  data-active={viewMode === m.id ? "true" : "false"}
                  className="vk-wp-mode-btn vk-wp-touch-btn"
                  onClick={() => setViewMode(m.id)}
                >
                  {t(locale, m.labelKey)}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Proofing & Sample Switches (Consistent 14px strokeWidth=1.6 icons) */}
          <div className="vk-wp-topbar-right">
            <button
              type="button"
              className="vk-wp-tool-btn vk-wp-touch-btn"
              data-active={splitEnabled ? "true" : "false"}
              onClick={() => setSplitEnabled((v) => !v)}
              title={t(locale, "wp.inspect.split")}
              aria-label={t(locale, "wp.inspect.split")}
            >
              <Columns2 size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wp-tool-label">
                {t(locale, "wp.inspect.splitShort")}
              </span>
            </button>

            <button
              type="button"
              className="vk-wp-tool-btn vk-wp-touch-btn"
              data-active={compareOriginal ? "true" : "false"}
              title={t(locale, "wp.inspect.holdOriginal")}
              aria-label={t(locale, "wp.inspect.holdOriginal")}
              onPointerDown={() => setCompareOriginal(true)}
              onPointerUp={() => setCompareOriginal(false)}
              onPointerLeave={() => setCompareOriginal(false)}
              onPointerCancel={() => setCompareOriginal(false)}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  setCompareOriginal(true);
                }
              }}
              onKeyUp={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  setCompareOriginal(false);
                }
              }}
            >
              <Eye size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wp-tool-label">
                {t(locale, "wp.inspect.holdShort")}
              </span>
            </button>

            <button
              type="button"
              className="vk-wp-tool-btn vk-wp-touch-btn"
              data-active={showClipping && !isClipDisabled ? "true" : "false"}
              disabled={isClipDisabled}
              onClick={() => setShowClipping((v) => !v)}
              title={t(locale, "wp.inspect.clippingHint")}
              aria-label={t(locale, "wp.inspect.clipping")}
            >
              <AlertTriangle size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wp-tool-label">
                {t(locale, "wp.inspect.clipShort")}
              </span>
            </button>

            <span aria-hidden="true" className="vk-pipe-sep shrink-0">
              |
            </span>

            <button
              type="button"
              className="vk-wp-tool-btn vk-wp-touch-btn"
              onClick={() => photoInputRef.current?.click()}
              title={t(locale, "wp.photo.upload")}
              aria-label={t(locale, "wp.photo.upload")}
            >
              <ImagePlus size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-wp-tool-label">
                {t(locale, "wp.photo.uploadShort")}
              </span>
            </button>

            {isCustomPhoto && (
              <button
                type="button"
                className="vk-wp-tool-btn vk-wp-icon-only vk-wp-touch-btn"
                onClick={handleResetSample}
                title={t(locale, "wp.photo.defaultSample")}
                aria-label={t(locale, "wp.photo.defaultSample")}
              >
                <RotateCcw size={14} strokeWidth={1.6} aria-hidden="true" />
              </button>
            )}

            {onOpenGuide && (
              <button
                type="button"
                className="vk-wp-tool-btn vk-wp-touch-btn"
                onClick={onOpenGuide}
                title={t(locale, "tools.archive.guideTitle")}
                aria-label={t(locale, "tools.archive.guideTitle")}
              >
                <BookOpen size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="vk-wp-tool-label">
                  {t(locale, "tools.archive.guideButton")}
                </span>
              </button>
            )}

            <div className="vk-wp-shortcut-anchor">
              <button
                type="button"
                className="vk-wp-tool-btn vk-wp-icon-only vk-wp-touch-btn"
                data-active={shortcutsOpen ? "true" : "false"}
                onClick={() => setShortcutsOpen((v) => !v)}
                title={t(locale, "wp.keys.title")}
                aria-label={t(locale, "wp.keys.title")}
                aria-expanded={shortcutsOpen}
              >
                <HelpCircle size={14} strokeWidth={1.6} aria-hidden="true" />
              </button>

              {shortcutsOpen && (
                <div
                  className="vk-wp-shortcut-popover font-mono"
                  role="dialog"
                  aria-label={t(locale, "wp.keys.title")}
                >
                  <div className="vk-wp-shortcut-head">
                    <span>{t(locale, "wp.keys.title")}</span>
                    <span className="vk-wp-shortcut-esc">ESC</span>
                  </div>
                  <div className="vk-wp-shortcut-list">
                    <div className="vk-wp-shortcut-row">
                      <kbd>1–8</kbd>
                      <span>{t(locale, "wp.keys.modes")}</span>
                    </div>
                    <div className="vk-wp-shortcut-row">
                      <kbd>Space / \</kbd>
                      <span>{t(locale, "wp.keys.hold")}</span>
                    </div>
                    <div className="vk-wp-shortcut-row">
                      <kbd>S</kbd>
                      <span>{t(locale, "wp.keys.split")}</span>
                    </div>
                    <div className="vk-wp-shortcut-row">
                      <kbd>C</kbd>
                      <span>{t(locale, "wp.keys.clip")}</span>
                    </div>
                    <div className="vk-wp-shortcut-row">
                      <kbd>R</kbd>
                      <span>{t(locale, "wp.keys.reset")}</span>
                    </div>
                    <div className="vk-wp-shortcut-row">
                      <kbd>?</kbd>
                      <span>{t(locale, "wp.keys.help")}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Split Body: Fixed Neutral Proofing Canvas (0px shift) | Fixed-Width Diagnostics Panel */}
        <div className="vk-wp-body">
          {/* Left / Top: 0% Saturation Neutral Gray Proofing Stage (--vk-canvas-proof) */}
          <section
            className="vk-wp-stage"
            aria-label={t(locale, "wp.canvas.ariaLabel")}
            data-drag-over={isDragOver ? "true" : "false"}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleLoadImageFile(file);
            }}
          >
            {imageError && (
              <div className="vk-wp-error-toast" role="alert">
                <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>{imageError}</span>
              </div>
            )}

            {/* Subtle Top Corner Badges (Never Obscuring Center) */}
            {(splitEnabled || compareOriginal) && (
              <span className="vk-wp-corner-badge vk-wp-corner-tl font-mono">
                {t(locale, "wp.canvas.original")}
              </span>
            )}
            {(splitEnabled || (!compareOriginal && viewMode !== "color")) && (
              <span className="vk-wp-corner-badge vk-wp-corner-tr font-mono">
                {activeViewBadge}
              </span>
            )}

            {/* Centered Matted Photo Frame */}
            <div className="vk-wp-canvas-wrap">
              <div
                className="vk-wp-canvas-frame"
                data-split-active={splitEnabled ? "true" : "false"}
                onPointerDown={handleSplitPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleSplitPointerUp}
                onPointerCancel={handleSplitPointerUp}
                onPointerLeave={handleCanvasPointerLeave}
              >
                <canvas ref={canvasRef} className="vk-wp-canvas" />

                {splitEnabled && !compareOriginal && (
                  <div
                    className="vk-wp-split-line"
                    style={{ left: `${(splitRatio * 100).toFixed(2)}%` }}
                  >
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label={t(locale, "wp.inspect.splitSlider")}
                      aria-valuemin={2}
                      aria-valuemax={98}
                      aria-valuenow={Math.round(splitRatio * 100)}
                      className="vk-wp-split-handle"
                      onKeyDown={handleSplitKeyDown}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Unified Single-Row Bottom Stage Bar (Zero Overlap) */}
            <div className="vk-wp-stage-bottom font-mono">
              <div className="vk-wp-stage-bottom-left">
                {showClipping && !isClipDisabled && (
                  <div className="vk-wp-bottom-pill">
                    <span className="vk-wp-clip-item">
                      <span className="vk-wp-swatch-hi" aria-hidden="true" />
                      &gt;99%
                    </span>
                    <span className="vk-wp-clip-item">
                      <span className="vk-wp-swatch-lo" aria-hidden="true" />
                      &lt;1%
                    </span>
                  </div>
                )}

                {viewMode === "false-color" && (
                  <div
                    className="vk-wp-fc-canvas-strip"
                    aria-label={t(locale, "wp.fc.legendTitle")}
                  >
                    <span
                      className="vk-wp-fc-chip"
                      style={{ borderBottomColor: "#5c128f" }}
                    >
                      &lt;2%
                    </span>
                    <span
                      className="vk-wp-fc-chip"
                      style={{ borderBottomColor: "#1a9edb" }}
                    >
                      2–20%
                    </span>
                    <span
                      className="vk-wp-fc-chip"
                      style={{ borderBottomColor: "#24c747" }}
                    >
                      18% GRAY
                    </span>
                    <span
                      className="vk-wp-fc-chip"
                      style={{ borderBottomColor: "#f2a3b8" }}
                    >
                      SKIN 52–68%
                    </span>
                    <span
                      className="vk-wp-fc-chip"
                      style={{ borderBottomColor: "#fa9b1a" }}
                    >
                      85–98%
                    </span>
                    <span
                      className="vk-wp-fc-chip"
                      style={{ borderBottomColor: "#f51a1a" }}
                    >
                      &gt;98%
                    </span>
                  </div>
                )}
              </div>

              <div className="vk-wp-corner-meta">
                <span ref={probeSpanRef} className="vk-wp-probe-readout" hidden />
                <span ref={metaSpanRef}>
                  {splitEnabled && !compareOriginal && (
                    <span>SPLIT {Math.round(splitRatio * 100)}% · </span>
                  )}
                  {Math.abs(testExposure) > 1e-4 && (
                    <span>
                      EV {testExposure > 0 ? "+" : ""}
                      {testExposure.toFixed(2)} ·{" "}
                    </span>
                  )}
                  <span>
                    {imageMeta.name} · {imageMeta.width}×{imageMeta.height} ·{" "}
                    {backend === "webgl2" ? "GL2" : "2D"}
                  </span>
                </span>
              </div>
            </div>

            {/* Drag & Drop Subtle 1px Dashed Frame Overlay */}
            {isDragOver && (
              <div className="vk-wp-drop-overlay">
                <span className="font-mono">{t(locale, "wp.drop.hint")}</span>
              </div>
            )}
          </section>

          {/* Desktop Broadsheet 1px Hairline Resizable Splitter (Hidden on Narrow / Embedded) */}
          <div
            ref={splitterRef}
            role="separator"
            aria-orientation="vertical"
            tabIndex={0}
            aria-label={t(locale, "wp.splitter.ariaLabel")}
            aria-valuemin={MIN_ASIDE_WIDTH}
            aria-valuemax={asideMaxWidth}
            aria-valuenow={asideWidth}
            title={t(locale, "wp.splitter.hint")}
            className="vk-wp-splitter"
            data-dragging={isResizingAside ? "true" : "false"}
            onPointerDown={handleSplitterPointerDown}
            onPointerMove={handleSplitterPointerMove}
            onPointerUp={handleSplitterPointerUp}
            onPointerCancel={handleSplitterPointerUp}
            onDoubleClick={handleSplitterDoubleClick}
            onKeyDown={handleSplitterKeyDown}
          />

          {/* Right / Bottom Diagnostics Panel: Scopes -> Recipe & Test EV -> Mode Inspector -> Telemetry */}
          <aside
            className="vk-wp-panel"
            aria-label={t(locale, "wp.panel.ariaLabel")}
          >
            {/* 1. Sticky Top Dual Scopes (Pure-Signal Histogram + Vectorscope w/ Skin-Tone Line) */}
            <ScopesPanel
              locale={locale}
              histogram={histogram}
              vectorscope={vectorscope}
              activeViewLabel={activeViewBadge}
              forceLuma={isMonochromeOutput}
            />

            {/* 2. Read-Only Archive Recipe Selector + Reset */}
            <div className="vk-wp-recipe-row">
              <select
                id="vk-wp-recipe-select"
                aria-label={t(locale, "wp.recipe.label")}
                className="vk-wp-select"
                value={activeRecipeId}
                onChange={(e) => void loadRecipeById(e.target.value)}
              >
                <option value="">{t(locale, "wp.recipe.neutral")}</option>
                {libraryEntries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name} ({entry.id})
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="vk-wp-reset-btn vk-wp-touch-btn"
                disabled={!hasAnyResettableState}
                onClick={handleResetAll}
                title={t(locale, "wp.action.resetAll")}
              >
                <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "wp.action.resetAll")}</span>
              </button>
            </div>

            {/* 3. Independently Scrollable Diagnostic Inspector */}
            <div className="vk-wp-panel-scroll vk-scrollbar-hidden">
              {/* Always-Available Lightweight Test Exposure Offset (-2.0 .. +2.0 EV) */}
              <section className="vk-wp-section vk-wp-section-pad">
                <SliderRow
                  label={t(locale, "wp.diag.testEv")}
                  value={testExposure}
                  defaultValue={0}
                  min={-2}
                  max={2}
                  step={0.05}
                  decimals={2}
                  suffix=" EV"
                  resetHint={resetHint}
                  onChange={setTestExposure}
                  onReset={() => setTestExposure(0)}
                />
                <p className="vk-wp-diag-note">
                  {t(locale, "wp.diag.testEvHint")}
                </p>
              </section>

              {/* Mode-Specific Inspector A: False Color IRE / Zone System Legend */}
              {viewMode === "false-color" && (
                <section className="vk-wp-section vk-wp-section-featured">
                  <div className="vk-wp-section-head">
                    <span className="vk-eyebrow">
                      {t(locale, "wp.fc.legendTitle")}
                    </span>
                    <span className="vk-wp-meta-tag font-mono">ISO 2720</span>
                  </div>
                  <div className="vk-wp-fc-table">
                    {FALSE_COLOR_ZONES.map((row) => (
                      <button
                        key={row.ire}
                        type="button"
                        className="vk-wp-fc-row"
                        data-highlight={row.highlight ? "true" : "false"}
                        data-selected={
                          selectedFcZone === row.ire ? "true" : "false"
                        }
                        onMouseEnter={() => setSelectedFcZone(row.ire)}
                        onClick={() => setSelectedFcZone(row.ire)}
                      >
                        <span
                          className="vk-wp-fc-swatch"
                          style={{ backgroundColor: row.swatch }}
                          aria-hidden="true"
                        />
                        <span className="vk-wp-fc-ire font-mono">
                          {row.ire}
                        </span>
                        <span className="vk-wp-fc-zone font-mono">
                          Z-{row.zone}
                        </span>
                        <span className="vk-wp-fc-label">
                          {t(locale, row.labelKey)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="vk-wp-fc-tip">
                    {t(
                      locale,
                      (
                        FALSE_COLOR_ZONES.find(
                          (z) => z.ire === selectedFcZone,
                        ) ?? FALSE_COLOR_ZONES[3]
                      ).tipKey,
                    )}
                  </p>
                </section>
              )}

              {/* Mode-Specific Inspector B: Squint Test (Gaussian Blur + Mono Toggle) */}
              {viewMode === "squint-test" && (
                <section className="vk-wp-section vk-wp-section-featured">
                  <div className="vk-wp-section-head">
                    <span className="vk-eyebrow">
                      {t(locale, "wp.squint.title")}
                    </span>
                    <label className="vk-wp-check">
                      <input
                        type="checkbox"
                        checked={squintMonochrome}
                        onChange={(e) => setSquintMonochrome(e.target.checked)}
                      />
                      <span>{t(locale, "wp.squint.monoToggle")}</span>
                    </label>
                  </div>

                  <SliderRow
                    label={t(locale, "wp.squint.radius")}
                    value={squintRadius}
                    defaultValue={12}
                    min={0}
                    max={24}
                    step={1}
                    suffix=" px"
                    resetHint={resetHint}
                    onChange={setSquintRadius}
                    onReset={() => setSquintRadius(12)}
                  />

                  <p className="vk-wp-diag-note">
                    {t(locale, "wp.squint.desc")}
                  </p>
                </section>
              )}

              {/* Mode-Specific Inspector C: B&W Channel Mixer */}
              {viewMode === "bw-mixer" && (
                <section className="vk-wp-section vk-wp-section-featured">
                  <div className="vk-wp-section-head">
                    <span className="vk-eyebrow">
                      {t(locale, "wp.bw.title")}
                    </span>
                    <label className="vk-wp-check">
                      <input
                        type="checkbox"
                        checked={bwMixer.autoNormalize}
                        onChange={(e) =>
                          setBwMixer((prev) => ({
                            ...prev,
                            autoNormalize: e.target.checked,
                          }))
                        }
                      />
                      <span>{t(locale, "wp.bw.autoNormalize")}</span>
                    </label>
                  </div>

                  <div
                    className="vk-wp-bw-grid"
                    role="group"
                    aria-label={t(locale, "wp.bw.presetsAria")}
                  >
                    {BW_FILTER_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="vk-wp-bw-cell vk-wp-touch-btn"
                        data-active={
                          activeBwPresetId === p.id ? "true" : "false"
                        }
                        title={t(locale, p.descKey)}
                        onClick={() => applyBwPreset(p)}
                      >
                        {t(locale, p.labelKey)}
                      </button>
                    ))}
                  </div>

                  <div className="vk-wp-sliders">
                    <SliderRow
                      label={t(locale, "wp.bw.red")}
                      value={bwMixer.red}
                      defaultValue={DEFAULT_BW_MIXER.red}
                      min={-50}
                      max={150}
                      suffix="%"
                      accent="r"
                      resetHint={resetHint}
                      onChange={(v) =>
                        setBwMixer((prev) => ({ ...prev, red: v }))
                      }
                      onReset={() =>
                        setBwMixer((prev) => ({
                          ...prev,
                          red: DEFAULT_BW_MIXER.red,
                        }))
                      }
                    />
                    <SliderRow
                      label={t(locale, "wp.bw.green")}
                      value={bwMixer.green}
                      defaultValue={DEFAULT_BW_MIXER.green}
                      min={-50}
                      max={150}
                      suffix="%"
                      accent="g"
                      resetHint={resetHint}
                      onChange={(v) =>
                        setBwMixer((prev) => ({ ...prev, green: v }))
                      }
                      onReset={() =>
                        setBwMixer((prev) => ({
                          ...prev,
                          green: DEFAULT_BW_MIXER.green,
                        }))
                      }
                    />
                    <SliderRow
                      label={t(locale, "wp.bw.blue")}
                      value={bwMixer.blue}
                      defaultValue={DEFAULT_BW_MIXER.blue}
                      min={-50}
                      max={150}
                      suffix="%"
                      accent="b"
                      resetHint={resetHint}
                      onChange={(v) =>
                        setBwMixer((prev) => ({ ...prev, blue: v }))
                      }
                      onReset={() =>
                        setBwMixer((prev) => ({
                          ...prev,
                          blue: DEFAULT_BW_MIXER.blue,
                        }))
                      }
                    />
                  </div>

                  <div className="vk-wp-bw-effective font-mono">
                    <span>{t(locale, "wp.bw.effective")}</span>
                    <span>
                      R {(bwWeights.red * 100).toFixed(0)}% · G{" "}
                      {(bwWeights.green * 100).toFixed(0)}% · B{" "}
                      {(bwWeights.blue * 100).toFixed(0)}%
                    </span>
                  </div>
                </section>
              )}

              {/* Mode-Specific Inspector D: Single-Channel Isolation Guide */}
              {(viewMode === "channel-r" ||
                viewMode === "channel-g" ||
                viewMode === "channel-b") && (
                <section className="vk-wp-section vk-wp-section-featured">
                  <div className="vk-wp-section-head">
                    <span className="vk-eyebrow">{activeViewBadge}</span>
                    <span className="vk-wp-meta-tag font-mono">GRAYSCALE</span>
                  </div>
                  <p className="vk-wp-diag-note">
                    {t(
                      locale,
                      viewMode === "channel-r"
                        ? "wp.channel.descR"
                        : viewMode === "channel-g"
                          ? "wp.channel.descG"
                          : "wp.channel.descB",
                    )}
                  </p>
                </section>
              )}

              {/* Live Quantitative Image Telemetry (2x2 Grid from Single-Pass Sampler) */}
              <section className="vk-wp-section vk-wp-section-pad">
                <div className="vk-wp-section-head">
                  <span className="vk-eyebrow">
                    {t(locale, "wp.metrics.title")}
                  </span>
                  <span className="vk-wp-meta-tag font-mono">REC.709</span>
                </div>

                <div className="vk-wp-telemetry-grid font-mono">
                  <div className="vk-wp-tele-cell">
                    <span className="vk-wp-tele-k">
                      {t(locale, "wp.metrics.meanIre")}
                    </span>
                    <span className="vk-wp-tele-v">
                      {telemetry ? `${telemetry.meanIre.toFixed(1)}%` : "—"}
                    </span>
                  </div>
                  <div className="vk-wp-tele-cell">
                    <span className="vk-wp-tele-k">
                      {t(locale, "wp.metrics.dynamicRange")}
                    </span>
                    <span className="vk-wp-tele-v">
                      {telemetry
                        ? `${telemetry.dynamicRangePct.toFixed(0)}% · ${telemetry.p1Ire.toFixed(0)}–${telemetry.p99Ire.toFixed(0)}`
                        : "—"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="vk-wp-tele-cell vk-wp-tele-interactive"
                    disabled={isClipDisabled}
                    data-active={
                      showClipping && !isClipDisabled ? "true" : "false"
                    }
                    title={t(locale, "wp.metrics.clipToggleHint")}
                    onClick={() => setShowClipping((v) => !v)}
                  >
                    <span className="vk-wp-tele-k">
                      {t(locale, "wp.metrics.clipHigh")}
                    </span>
                    <span
                      className="vk-wp-tele-v"
                      data-alert={
                        telemetry && telemetry.clipHighPct > 1
                          ? "highlight"
                          : "none"
                      }
                    >
                      {telemetry ? `${telemetry.clipHighPct.toFixed(2)}%` : "—"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="vk-wp-tele-cell vk-wp-tele-interactive"
                    disabled={isClipDisabled}
                    data-active={
                      showClipping && !isClipDisabled ? "true" : "false"
                    }
                    title={t(locale, "wp.metrics.clipToggleHint")}
                    onClick={() => setShowClipping((v) => !v)}
                  >
                    <span className="vk-wp-tele-k">
                      {t(locale, "wp.metrics.clipLow")}
                    </span>
                    <span
                      className="vk-wp-tele-v"
                      data-alert={
                        telemetry && telemetry.clipLowPct > 1
                          ? "shadow"
                          : "none"
                      }
                    >
                      {telemetry ? `${telemetry.clipLowPct.toFixed(2)}%` : "—"}
                    </span>
                  </button>
                </div>
              </section>

              {/* Read-Only Active Recipe Telemetry */}
              <section className="vk-wp-section vk-wp-section-pad">
                <div className="vk-wp-section-head">
                  <span className="vk-eyebrow">
                    {t(locale, "wp.telemetry.title")}
                  </span>
                  <span className="vk-wp-meta-tag font-mono">
                    {activeRecipeId || "NEUTRAL"}
                  </span>
                </div>

                <div className="vk-wp-telemetry-grid font-mono">
                  <div className="vk-wp-tele-cell">
                    <span className="vk-wp-tele-k">
                      {t(locale, "recipe.metric.exposure")}
                    </span>
                    <span className="vk-wp-tele-v">
                      {preset.light.exposure >= 0 ? "+" : ""}
                      {preset.light.exposure.toFixed(2)} EV
                    </span>
                  </div>
                  <div className="vk-wp-tele-cell">
                    <span className="vk-wp-tele-k">
                      {t(locale, "recipe.metric.contrast")}
                    </span>
                    <span className="vk-wp-tele-v">
                      {preset.light.contrast > 0 ? "+" : ""}
                      {preset.light.contrast}
                    </span>
                  </div>
                  <div className="vk-wp-tele-cell">
                    <span className="vk-wp-tele-k">
                      {t(locale, "wp.param.temp")} /{" "}
                      {t(locale, "wp.param.tint")}
                    </span>
                    <span className="vk-wp-tele-v">
                      {preset.color.white_balance.temperature} /{" "}
                      {preset.color.white_balance.tint}
                    </span>
                  </div>
                  <div className="vk-wp-tele-cell">
                    <span className="vk-wp-tele-k">
                      {t(locale, "recipe.metric.saturation")}
                    </span>
                    <span className="vk-wp-tele-v">
                      {preset.color.saturation > 0 ? "+" : ""}
                      {preset.color.saturation}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
