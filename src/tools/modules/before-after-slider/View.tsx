import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Columns2,
  Eye,
  EyeOff,
  GripHorizontal,
  GripVertical,
  HelpCircle,
  ImagePlus,
  RotateCcw,
  Rows2,
} from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t } from "@/i18n";
import type { MessageKey } from "@/i18n/messages";
import type { ToolViewProps } from "@tools/types";
import {
  createDefaultSamplePair,
  formatAspectRatio,
  isSupportedCompareImage,
  loadProofingImageFile,
  type ProofingImageAsset,
} from "./sample-pair";

type CompareMode = "split" | "side-by-side" | "blink" | "diff";
type SplitOrientation = "horizontal" | "vertical";
type ProofingMat = "gray18" | "dark" | "black" | "white";
type ZoomMode = "fit" | "manual";

const COMPARE_MODES: readonly { id: CompareMode; labelKey: MessageKey }[] = [
  { id: "split", labelKey: "bas.mode.split" },
  { id: "side-by-side", labelKey: "bas.mode.sideBySide" },
  { id: "blink", labelKey: "bas.mode.blink" },
  { id: "diff", labelKey: "bas.mode.diff" },
] as const;

const PROOFING_MATS: readonly { id: ProofingMat; labelKey: MessageKey }[] = [
  { id: "gray18", labelKey: "bas.mat.gray18" },
  { id: "dark", labelKey: "bas.mat.dark" },
  { id: "black", labelKey: "bas.mat.black" },
  { id: "white", labelKey: "bas.mat.white" },
] as const;

const MIN_SCALE = 0.5;
const MAX_SCALE = 4.0;
const FIT_PADDING = 36;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export default function BeforeAfterSliderView({
  mode,
  context,
  onNavigateDoc,
  onBackToStudio,
  onOpenGuide,
}: ToolViewProps) {
  const { locale } = useToolEnvironment();

  // Dual image assets (procedural default pair on mount)
  const initialPair = useMemo(() => createDefaultSamplePair(1200, 800), []);
  const [beforeImg, setBeforeImg] = useState<ProofingImageAsset>(
    initialPair.before,
  );
  const [afterImg, setAfterImg] = useState<ProofingImageAsset>(
    initialPair.after,
  );

  // Track active blob ObjectURLs for guaranteed cleanup on unmount
  const activeUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = activeUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  // Compare & Proofing states
  const [compareMode, setCompareMode] = useState<CompareMode>("split");
  const [orientation, setOrientation] =
    useState<SplitOrientation>("horizontal");
  const [splitPos, setSplitPos] = useState<number>(50);
  const [proofingMat, setProofingMat] = useState<ProofingMat>("gray18");
  const [cleanView, setCleanView] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);

  // Blink / Hold peek state (Space key or pointer hold in Blink mode)
  const [isHoldingBefore, setIsHoldingBefore] = useState<boolean>(false);

  // Synchronized Zoom & Pan
  const [zoomMode, setZoomMode] = useState<ZoomMode>("fit");
  const [manualScale, setManualScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);

  // Drag & Drop state
  const [dragTarget, setDragTarget] = useState<"before" | "after" | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Stage & Pane measured sizes for accurate Fit / 100% / 200% scaling
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: 960,
    h: 600,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const paneARef = useRef<HTMLDivElement | null>(null);
  const inputARef = useRef<HTMLInputElement | null>(null);
  const inputBRef = useRef<HTMLInputElement | null>(null);
  const shortcutAnchorRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragCounterRef = useRef<number>(0);

  // Pointer drag refs
  const panStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Measure active viewport (full stage or single pane in Side-by-Side)
  useEffect(() => {
    const target =
      compareMode === "side-by-side" ? paneARef.current : viewportRef.current;
    if (!target) return;

    const updateSize = () => {
      const rect = target.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(target);
    return () => ro.disconnect();
  }, [compareMode]);

  // Unified reference frame dimensions
  const refWidth = Math.max(beforeImg.width, afterImg.width, 1);
  const refHeight = Math.max(beforeImg.height, afterImg.height, 1);

  const fitScale = useMemo(() => {
    const availW = Math.max(64, viewportSize.w - FIT_PADDING);
    const availH = Math.max(64, viewportSize.h - FIT_PADDING);
    return Math.min(availW / refWidth, availH / refHeight, 1);
  }, [viewportSize.w, viewportSize.h, refWidth, refHeight]);

  const effectiveScale = zoomMode === "fit" ? fitScale : manualScale;
  const zoomPercent = Math.round(effectiveScale * 100);
  const isPannable = zoomMode === "manual" && manualScale > fitScale * 1.01;

  // Resolution / aspect mismatch detection
  const dimsMismatch =
    beforeImg.width !== afterImg.width || beforeImg.height !== afterImg.height;
  const aspectMismatch =
    Math.abs(
      beforeImg.width / Math.max(1, beforeImg.height) -
        afterImg.width / Math.max(1, afterImg.height),
    ) > 0.02;

  const hasCustomImages = !beforeImg.isDefault || !afterImg.isDefault;

  // Replace slot image with strict ObjectURL lifecycle cleanup
  const handleReplaceImage = useCallback(
    async (slot: "before" | "after", file: File) => {
      if (!isSupportedCompareImage(file)) {
        showToast(t(locale, "bas.error.unsupported"));
        return;
      }
      try {
        const nextAsset = await loadProofingImageFile(file);
        if (nextAsset.isObjectUrl) {
          activeUrlsRef.current.add(nextAsset.url);
        }

        if (slot === "before") {
          setBeforeImg((prev) => {
            if (prev.isObjectUrl && prev.url !== nextAsset.url) {
              URL.revokeObjectURL(prev.url);
              activeUrlsRef.current.delete(prev.url);
            }
            return nextAsset;
          });
          showToast(t(locale, "bas.toast.loadedA", { name: file.name }));
        } else {
          setAfterImg((prev) => {
            if (prev.isObjectUrl && prev.url !== nextAsset.url) {
              URL.revokeObjectURL(prev.url);
              activeUrlsRef.current.delete(prev.url);
            }
            return nextAsset;
          });
          showToast(t(locale, "bas.toast.loadedB", { name: file.name }));
        }
      } catch {
        showToast(t(locale, "bas.error.decodeFailed"));
      }
    },
    [locale, showToast],
  );

  const handleSwap = useCallback(() => {
    setBeforeImg(afterImg);
    setAfterImg(beforeImg);
    showToast(t(locale, "bas.toast.swapped"));
  }, [afterImg, beforeImg, locale, showToast]);

  const handleResetSamples = useCallback(() => {
    const fresh = createDefaultSamplePair(1200, 800);
    setBeforeImg((prev) => {
      if (prev.isObjectUrl) {
        URL.revokeObjectURL(prev.url);
        activeUrlsRef.current.delete(prev.url);
      }
      return fresh.before;
    });
    setAfterImg((prev) => {
      if (prev.isObjectUrl) {
        URL.revokeObjectURL(prev.url);
        activeUrlsRef.current.delete(prev.url);
      }
      return fresh.after;
    });
    setZoomMode("fit");
    setPan({ x: 0, y: 0 });
    setSplitPos(50);
    showToast(t(locale, "bas.toast.reset"));
  }, [locale, showToast]);

  const setZoomFit = useCallback(() => {
    setZoomMode("fit");
    setPan({ x: 0, y: 0 });
  }, []);

  const setZoomPreset = useCallback((scale: number) => {
    setZoomMode("manual");
    setManualScale(clamp(scale, MIN_SCALE, MAX_SCALE));
    if (scale <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  // Close shortcuts popover on click outside
  useEffect(() => {
    if (!shortcutsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        shortcutAnchorRef.current &&
        !shortcutAnchorRef.current.contains(e.target as Node)
      ) {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [shortcutsOpen]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;

      if (e.key === "Escape" && shortcutsOpen) {
        e.preventDefault();
        setShortcutsOpen(false);
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) setIsHoldingBefore(true);
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === "h") {
        e.preventDefault();
        setCompareMode("split");
        setOrientation("horizontal");
      } else if (lower === "v") {
        e.preventDefault();
        setCompareMode("split");
        setOrientation("vertical");
      } else if (lower === "s") {
        e.preventDefault();
        handleSwap();
      } else if (e.key === "0") {
        e.preventDefault();
        setZoomFit();
      } else if (e.key === "1") {
        e.preventDefault();
        setZoomPreset(1);
      } else if (e.key === "2") {
        e.preventDefault();
        setZoomPreset(2);
      } else if (lower === "l") {
        e.preventDefault();
        setCleanView((v) => !v);
      } else if (compareMode === "split") {
        const step = e.shiftKey ? 5 : 1;
        if (orientation === "horizontal") {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            setSplitPos((p) => clamp(p - step, 0, 100));
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            setSplitPos((p) => clamp(p + step, 0, 100));
          }
        } else {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setSplitPos((p) => clamp(p - step, 0, 100));
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setSplitPos((p) => clamp(p + step, 0, 100));
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsHoldingBefore(false);
      }
    };

    const onBlur = () => {
      setIsHoldingBefore(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [
    compareMode,
    handleSwap,
    orientation,
    setZoomFit,
    setZoomPreset,
    shortcutsOpen,
  ]);

  // Split divider pointer dragging (60fps via Pointer Capture)
  const updateSplitFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (orientation === "horizontal") {
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setSplitPos(clamp(pct, 0, 100));
      } else {
        const pct = ((clientY - rect.top) / rect.height) * 100;
        setSplitPos(clamp(pct, 0, 100));
      }
    },
    [orientation],
  );

  const handleDividerPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDraggingSplit(true);
      updateSplitFromPointer(e.clientX, e.clientY);
    },
    [updateSplitFromPointer],
  );

  const handleDividerPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isDraggingSplit) return;
      updateSplitFromPointer(e.clientX, e.clientY);
    },
    [isDraggingSplit, updateSplitFromPointer],
  );

  const handleDividerPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isDraggingSplit) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setIsDraggingSplit(false);
    },
    [isDraggingSplit],
  );

  const handleDividerKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 5 : 1;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setSplitPos((p) => clamp(p - step, 0, 100));
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        setSplitPos((p) => clamp(p + step, 0, 100));
      } else if (e.key === "Home") {
        e.preventDefault();
        setSplitPos(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setSplitPos(100);
      } else if (e.key === "Enter") {
        e.preventDefault();
        setSplitPos(50);
      }
    },
    [],
  );

  // Canvas pointer pan & Blink-hold interaction
  const handleViewportPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);

      if (compareMode === "blink") {
        setIsHoldingBefore(true);
      }

      if (isPannable) {
        panStartRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          originX: pan.x,
          originY: pan.y,
          moved: false,
        };
      }
    },
    [compareMode, isPannable, pan.x, pan.y],
  );

  const handleViewportPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const state = panStartRef.current;
      if (!state || state.pointerId !== e.pointerId) return;
      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      if (!state.moved && Math.hypot(dx, dy) > 3) {
        state.moved = true;
        setIsPanning(true);
      }
      if (state.moved) {
        setPan({
          x: state.originX + dx,
          y: state.originY + dy,
        });
      }
    },
    [],
  );

  const handleViewportPointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (compareMode === "blink") {
        setIsHoldingBefore(false);
      }
      panStartRef.current = null;
      setIsPanning(false);
    },
    [compareMode],
  );

  const handleCanvasDoubleClick = useCallback(() => {
    if (compareMode === "split") {
      setSplitPos(50);
    }
    if (zoomMode === "manual") {
      setZoomFit();
    }
  }, [compareMode, setZoomFit, zoomMode]);

  // Mouse wheel synchronized zoom (0.5x ~ 4x)
  const handleWheel = useCallback(
    (e: ReactWheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const current = zoomMode === "fit" ? fitScale : manualScale;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const next = clamp(current * factor, MIN_SCALE, MAX_SCALE);
      setZoomMode("manual");
      setManualScale(next);
    },
    [fitScale, manualScale, zoomMode],
  );

  // Drag & Drop handlers on stage (Left half -> Before A, Right half -> After B)
  const resolveDropSlot = useCallback((clientX: number): "before" | "after" => {
    const stage = stageRef.current;
    if (!stage) return "before";
    const rect = stage.getBoundingClientRect();
    return clientX - rect.left < rect.width / 2 ? "before" : "after";
  }, []);

  const handleDragEnter = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragCounterRef.current += 1;
      setDragTarget(resolveDropSlot(e.clientX));
    },
    [resolveDropSlot],
  );

  const handleDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDragTarget(resolveDropSlot(e.clientX));
    },
    [resolveDropSlot],
  );

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setDragTarget(null);
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      const slot = resolveDropSlot(e.clientX);
      setDragTarget(null);
      const files = Array.from(e.dataTransfer.files).filter(
        isSupportedCompareImage,
      );
      if (files.length === 0) {
        showToast(t(locale, "bas.error.unsupported"));
        return;
      }
      if (files.length >= 2) {
        void handleReplaceImage("before", files[0]);
        void handleReplaceImage("after", files[1]);
      } else {
        void handleReplaceImage(slot, files[0]);
      }
    },
    [handleReplaceImage, locale, resolveDropSlot, showToast],
  );

  const frameStyle = useMemo(
    () => ({
      width: `${refWidth}px`,
      height: `${refHeight}px`,
      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${effectiveScale})`,
    }),
    [effectiveScale, pan.x, pan.y, refHeight, refWidth],
  );

  const splitClipPath = useMemo(() => {
    if (isHoldingBefore) return "inset(0 0 0 0)";
    if (orientation === "horizontal") {
      return `inset(0 ${100 - splitPos}% 0 0)`;
    }
    return `inset(0 0 ${100 - splitPos}% 0)`;
  }, [isHoldingBefore, orientation, splitPos]);

  return (
    <div className="vk-bas" data-mode={mode}>
      <div className="vk-bas-shell">
        {/* Hidden local file inputs for A and B */}
        <input
          ref={inputARef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleReplaceImage("before", file);
            e.target.value = "";
          }}
        />
        <input
          ref={inputBRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleReplaceImage("after", file);
            e.target.value = "";
          }}
        />

        {/* Single-Row Compact Workbench Top Bar */}
        <header
          className="vk-bas-topbar"
          role="toolbar"
          aria-label={t(locale, "bas.toolbar.ariaLabel")}
        >
          {/* Left: Back + Title + optional sourceDocId */}
          <div className="vk-bas-topbar-left">
            {onBackToStudio && (
              <button
                type="button"
                className="vk-action-link vk-bas-back-btn vk-bas-touch-btn"
                onClick={onBackToStudio}
                aria-label={t(locale, "tools.backToStudio")}
              >
                <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="vk-bas-back-text">
                  {t(locale, "bas.topbar.back")}
                </span>
              </button>
            )}

            <span aria-hidden="true" className="vk-pipe-sep shrink-0">
              |
            </span>

            <h1 className="vk-bas-topbar-title">
              {t(locale, "bas.topbar.shortTitle")}
            </h1>

            {context?.sourceDocId && onNavigateDoc && (
              <>
                <span aria-hidden="true" className="vk-pipe-sep shrink-0">
                  |
                </span>
                <button
                  type="button"
                  className="vk-bas-doc-link font-mono"
                  onClick={() => onNavigateDoc(context.sourceDocId!)}
                  title={t(locale, "bas.topbar.backDoc")}
                >
                  {context.sourceDocId}
                </button>
              </>
            )}
          </div>

          {/* Center: Compare Mode Segmented Control + Split Orientation */}
          <div className="vk-bas-mode-scroll vk-nav-scroll">
            <div
              className="vk-bas-seg-group"
              role="radiogroup"
              aria-label={t(locale, "bas.mode.ariaLabel")}
            >
              {COMPARE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={compareMode === m.id}
                  data-active={compareMode === m.id ? "true" : "false"}
                  className="vk-bas-seg-btn vk-bas-touch-btn"
                  onClick={() => setCompareMode(m.id)}
                >
                  {t(locale, m.labelKey)}
                </button>
              ))}
            </div>

            {compareMode === "split" && (
              <div
                className="vk-bas-seg-group"
                role="radiogroup"
                aria-label={t(locale, "bas.orientation.ariaLabel")}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={orientation === "horizontal"}
                  data-active={orientation === "horizontal" ? "true" : "false"}
                  className="vk-bas-seg-btn vk-bas-seg-btn-compact vk-bas-touch-btn"
                  onClick={() => setOrientation("horizontal")}
                  title={t(locale, "bas.orientation.horizontal")}
                  aria-label={t(locale, "bas.orientation.horizontal")}
                >
                  <Columns2 size={13} strokeWidth={1.6} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={orientation === "vertical"}
                  data-active={orientation === "vertical" ? "true" : "false"}
                  className="vk-bas-seg-btn vk-bas-seg-btn-compact vk-bas-touch-btn"
                  onClick={() => setOrientation("vertical")}
                  title={t(locale, "bas.orientation.vertical")}
                  aria-label={t(locale, "bas.orientation.vertical")}
                >
                  <Rows2 size={13} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Mat Swatches, Zoom, Swap, Clean View, Guide, Shortcuts */}
          <div className="vk-bas-topbar-right vk-nav-scroll">
            {/* 4-Step Proofing Mat Background Swatches */}
            <div
              className="vk-bas-mat-group"
              role="radiogroup"
              aria-label={t(locale, "bas.mat.ariaLabel")}
            >
              {PROOFING_MATS.map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  role="radio"
                  aria-checked={proofingMat === mat.id}
                  data-mat={mat.id}
                  data-active={proofingMat === mat.id ? "true" : "false"}
                  className="vk-bas-mat-swatch"
                  onClick={() => setProofingMat(mat.id)}
                  title={t(locale, mat.labelKey)}
                  aria-label={t(locale, mat.labelKey)}
                />
              ))}
            </div>

            {/* Zoom Presets (Fit / 100% / 200%) */}
            <div
              className="vk-bas-seg-group"
              role="group"
              aria-label={t(locale, "bas.zoom.ariaLabel")}
            >
              <button
                type="button"
                className="vk-bas-seg-btn vk-bas-seg-btn-compact font-mono"
                data-active={zoomMode === "fit" ? "true" : "false"}
                onClick={setZoomFit}
                title={t(locale, "bas.zoom.fitHint")}
              >
                {t(locale, "bas.zoom.fit")}
              </button>
              <button
                type="button"
                className="vk-bas-seg-btn vk-bas-seg-btn-compact font-mono"
                data-active={
                  zoomMode === "manual" && Math.abs(manualScale - 1) < 0.02
                    ? "true"
                    : "false"
                }
                onClick={() => setZoomPreset(1)}
                title={t(locale, "bas.zoom.100Hint")}
              >
                100%
              </button>
              <button
                type="button"
                className="vk-bas-seg-btn vk-bas-seg-btn-compact font-mono"
                data-active={
                  zoomMode === "manual" && Math.abs(manualScale - 2) < 0.02
                    ? "true"
                    : "false"
                }
                onClick={() => setZoomPreset(2)}
                title={t(locale, "bas.zoom.200Hint")}
              >
                200%
              </button>
            </div>

            <button
              type="button"
              className="vk-bas-tool-btn vk-bas-touch-btn"
              onClick={handleSwap}
              title={t(locale, "bas.action.swapHint")}
              aria-label={t(locale, "bas.action.swap")}
            >
              <ArrowLeftRight size={14} strokeWidth={1.6} aria-hidden="true" />
              <span className="vk-bas-btn-label">
                {t(locale, "bas.action.swap")}
              </span>
            </button>

            <button
              type="button"
              className="vk-bas-tool-btn vk-bas-touch-btn"
              data-active={cleanView ? "true" : "false"}
              onClick={() => setCleanView((v) => !v)}
              title={t(locale, "bas.action.cleanViewHint")}
              aria-label={t(locale, "bas.action.cleanView")}
            >
              {cleanView ? (
                <EyeOff size={14} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Eye size={14} strokeWidth={1.6} aria-hidden="true" />
              )}
              <span className="vk-bas-btn-label">
                {t(locale, "bas.action.cleanView")}
              </span>
            </button>

            {onOpenGuide && (
              <button
                type="button"
                className="vk-bas-tool-btn vk-bas-touch-btn"
                onClick={onOpenGuide}
                title={t(locale, "tools.archive.guideTitle")}
                aria-label={t(locale, "tools.archive.guideTitle")}
              >
                <BookOpen size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="vk-bas-btn-label">
                  {t(locale, "tools.archive.guideButton")}
                </span>
              </button>
            )}

            <div ref={shortcutAnchorRef} className="vk-bas-shortcut-anchor">
              <button
                type="button"
                className="vk-bas-tool-btn vk-bas-icon-only vk-bas-touch-btn"
                data-active={shortcutsOpen ? "true" : "false"}
                onClick={() => setShortcutsOpen((v) => !v)}
                title={t(locale, "bas.keys.title")}
                aria-label={t(locale, "bas.keys.title")}
                aria-expanded={shortcutsOpen}
              >
                <HelpCircle size={14} strokeWidth={1.6} aria-hidden="true" />
              </button>

              {shortcutsOpen && (
                <div
                  className="vk-bas-shortcut-popover font-mono"
                  role="dialog"
                  aria-label={t(locale, "bas.keys.title")}
                >
                  <div className="vk-bas-shortcut-head">
                    <span>{t(locale, "bas.keys.title")}</span>
                    <span className="vk-bas-shortcut-esc">ESC</span>
                  </div>
                  <div className="vk-bas-shortcut-list">
                    <div className="vk-bas-shortcut-row">
                      <kbd>Space</kbd>
                      <span>{t(locale, "bas.keys.holdBefore")}</span>
                    </div>
                    <div className="vk-bas-shortcut-row">
                      <kbd>H / V</kbd>
                      <span>{t(locale, "bas.keys.orientation")}</span>
                    </div>
                    <div className="vk-bas-shortcut-row">
                      <kbd>S</kbd>
                      <span>{t(locale, "bas.keys.swap")}</span>
                    </div>
                    <div className="vk-bas-shortcut-row">
                      <kbd>0 / 1 / 2</kbd>
                      <span>{t(locale, "bas.keys.zoom")}</span>
                    </div>
                    <div className="vk-bas-shortcut-row">
                      <kbd>L</kbd>
                      <span>{t(locale, "bas.keys.cleanView")}</span>
                    </div>
                    <div className="vk-bas-shortcut-row">
                      <kbd>← → ↑ ↓</kbd>
                      <span>{t(locale, "bas.keys.nudge")}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Neutral-Gray Proofing Stage */}
        <main
          ref={stageRef}
          className="vk-bas-stage"
          data-mat={proofingMat}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {compareMode === "side-by-side" ? (
            <div className="vk-bas-sbs-grid" onWheel={handleWheel}>
              {/* Pane A: Before */}
              <div
                ref={paneARef}
                className="vk-bas-sbs-pane vk-bas-viewport"
                data-pannable={isPannable ? "true" : "false"}
                data-panning={isPanning ? "true" : "false"}
                onPointerDown={handleViewportPointerDown}
                onPointerMove={handleViewportPointerMove}
                onPointerUp={handleViewportPointerUp}
                onPointerCancel={handleViewportPointerUp}
                onDoubleClick={handleCanvasDoubleClick}
              >
                <div className="vk-bas-layer">
                  <div className="vk-bas-frame" style={frameStyle}>
                    <img
                      src={beforeImg.url}
                      alt={t(locale, "bas.label.before")}
                      className="vk-bas-img"
                      draggable={false}
                    />
                  </div>
                </div>
                {!cleanView && (
                  <span className="vk-bas-corner-badge vk-bas-badge-tl">
                    {t(locale, "bas.label.before")}
                  </span>
                )}
              </div>

              {/* Pane B: After */}
              <div
                className="vk-bas-sbs-pane vk-bas-viewport"
                data-pannable={isPannable ? "true" : "false"}
                data-panning={isPanning ? "true" : "false"}
                onPointerDown={handleViewportPointerDown}
                onPointerMove={handleViewportPointerMove}
                onPointerUp={handleViewportPointerUp}
                onPointerCancel={handleViewportPointerUp}
                onDoubleClick={handleCanvasDoubleClick}
              >
                <div className="vk-bas-layer">
                  <div className="vk-bas-frame" style={frameStyle}>
                    <img
                      src={afterImg.url}
                      alt={t(locale, "bas.label.after")}
                      className="vk-bas-img"
                      draggable={false}
                    />
                  </div>
                </div>
                {!cleanView && (
                  <span className="vk-bas-corner-badge vk-bas-badge-tl">
                    {t(locale, "bas.label.after")}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div
              ref={viewportRef}
              className="vk-bas-viewport"
              data-pannable={isPannable ? "true" : "false"}
              data-panning={isPanning ? "true" : "false"}
              data-blink={compareMode === "blink" ? "true" : "false"}
              onWheel={handleWheel}
              onPointerDown={handleViewportPointerDown}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={handleViewportPointerUp}
              onPointerCancel={handleViewportPointerUp}
              onDoubleClick={handleCanvasDoubleClick}
            >
              {/* SPLIT MODE */}
              {compareMode === "split" && (
                <>
                  {/* Base Layer: After (B) */}
                  <div className="vk-bas-layer">
                    <div className="vk-bas-frame" style={frameStyle}>
                      <img
                        src={afterImg.url}
                        alt={t(locale, "bas.label.after")}
                        className="vk-bas-img"
                        draggable={false}
                      />
                    </div>
                  </div>

                  {/* Clipped Top Layer: Before (A) */}
                  <div
                    className="vk-bas-layer"
                    style={{ clipPath: splitClipPath }}
                  >
                    <div className="vk-bas-frame" style={frameStyle}>
                      <img
                        src={beforeImg.url}
                        alt={t(locale, "bas.label.before")}
                        className="vk-bas-img"
                        draggable={false}
                      />
                    </div>
                  </div>

                  {/* Accessible 1px Hairline Split Divider */}
                  {!isHoldingBefore && (
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label={t(locale, "bas.divider.ariaLabel")}
                      aria-orientation={orientation}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(splitPos)}
                      className="vk-bas-divider"
                      data-orientation={orientation}
                      data-dragging={isDraggingSplit ? "true" : "false"}
                      style={
                        orientation === "horizontal"
                          ? { left: `${splitPos}%` }
                          : { top: `${splitPos}%` }
                      }
                      onPointerDown={handleDividerPointerDown}
                      onPointerMove={handleDividerPointerMove}
                      onPointerUp={handleDividerPointerUp}
                      onPointerCancel={handleDividerPointerUp}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setSplitPos(50);
                      }}
                      onKeyDown={handleDividerKeyDown}
                    >
                      <span className="vk-bas-divider-line" />
                      <span className="vk-bas-divider-grip" aria-hidden="true">
                        {orientation === "horizontal" ? (
                          <GripVertical size={13} strokeWidth={1.6} />
                        ) : (
                          <GripHorizontal size={13} strokeWidth={1.6} />
                        )}
                      </span>
                    </div>
                  )}

                  {!cleanView && (
                    <>
                      <span className="vk-bas-corner-badge vk-bas-badge-tl">
                        {t(locale, "bas.label.before")}
                      </span>
                      {!isHoldingBefore && (
                        <span
                          className={`vk-bas-corner-badge ${
                            orientation === "horizontal"
                              ? "vk-bas-badge-tr"
                              : "vk-bas-badge-bl"
                          }`}
                        >
                          {t(locale, "bas.label.after")}
                        </span>
                      )}
                    </>
                  )}
                </>
              )}

              {/* BLINK / HOLD MODE */}
              {compareMode === "blink" && (
                <>
                  <div className="vk-bas-layer">
                    <div className="vk-bas-frame" style={frameStyle}>
                      <img
                        src={isHoldingBefore ? beforeImg.url : afterImg.url}
                        alt={
                          isHoldingBefore
                            ? t(locale, "bas.label.before")
                            : t(locale, "bas.label.after")
                        }
                        className="vk-bas-img"
                        draggable={false}
                      />
                    </div>
                  </div>
                  {!cleanView && (
                    <>
                      <span className="vk-bas-corner-badge vk-bas-badge-tl">
                        {isHoldingBefore
                          ? t(locale, "bas.label.before")
                          : t(locale, "bas.label.after")}
                      </span>
                      <span className="vk-bas-corner-badge vk-bas-badge-tr vk-bas-badge-hint">
                        {t(locale, "bas.blink.hint")}
                      </span>
                    </>
                  )}
                </>
              )}

              {/* DIFFERENCE MODE */}
              {compareMode === "diff" && (
                <>
                  <div className="vk-bas-layer">
                    <div className="vk-bas-frame" style={frameStyle}>
                      {isHoldingBefore ? (
                        <img
                          src={beforeImg.url}
                          alt={t(locale, "bas.label.before")}
                          className="vk-bas-img"
                          draggable={false}
                        />
                      ) : (
                        <div className="vk-bas-diff-box">
                          <img
                            src={beforeImg.url}
                            alt={t(locale, "bas.label.before")}
                            className="vk-bas-img"
                            draggable={false}
                          />
                          <img
                            src={afterImg.url}
                            alt={t(locale, "bas.label.after")}
                            className="vk-bas-img vk-bas-diff-top"
                            draggable={false}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  {!cleanView && (
                    <>
                      <span className="vk-bas-corner-badge vk-bas-badge-tl">
                        {isHoldingBefore
                          ? t(locale, "bas.label.before")
                          : t(locale, "bas.label.diff")}
                      </span>
                      <span className="vk-bas-corner-badge vk-bas-badge-tr vk-bas-badge-hint">
                        {t(locale, "bas.diff.hint")}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* Dual-Zone Drag & Drop Overlay */}
          {dragTarget && (
            <div className="vk-bas-drop-overlay" aria-hidden="true">
              <div
                className="vk-bas-drop-zone"
                data-active={dragTarget === "before" ? "true" : "false"}
              >
                <ImagePlus size={20} strokeWidth={1.6} />
                <span>{t(locale, "bas.drop.before")}</span>
              </div>
              <div
                className="vk-bas-drop-zone"
                data-active={dragTarget === "after" ? "true" : "false"}
              >
                <ImagePlus size={20} strokeWidth={1.6} />
                <span>{t(locale, "bas.drop.after")}</span>
              </div>
            </div>
          )}

          {/* Transient Status Toast */}
          {statusToast && (
            <div className="vk-bas-status-toast" role="status">
              {statusToast}
            </div>
          )}
        </main>

        {/* Bottom Compact Metadata & Dual-Slot Upload Bar */}
        <footer className="vk-bas-footer">
          {/* Slot A Metadata */}
          <div className="vk-bas-slot-meta">
            <span className="vk-bas-slot-tag">A</span>
            <span className="vk-bas-slot-name" title={beforeImg.name}>
              {beforeImg.isDefault
                ? t(locale, "bas.sample.beforeName")
                : beforeImg.name}
            </span>
            <span className="vk-bas-slot-dims font-mono">
              {beforeImg.width}×{beforeImg.height} ·{" "}
              {formatAspectRatio(beforeImg.width, beforeImg.height)}
            </span>
            <button
              type="button"
              className="vk-bas-foot-btn"
              onClick={() => inputARef.current?.click()}
            >
              <ImagePlus size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "bas.upload.a")}</span>
            </button>
          </div>

          {/* Center Telemetry & Dimension Mismatch Notice */}
          <div className="vk-bas-center-meta">
            {compareMode === "split" && (
              <span className="font-mono">
                {orientation === "horizontal" ? "H" : "V"}{" "}
                {Math.round(splitPos)}%
              </span>
            )}
            <span className="font-mono">
              {zoomMode === "fit"
                ? `${t(locale, "bas.zoom.fit")} (${zoomPercent}%)`
                : `${zoomPercent}%`}
            </span>
            {dimsMismatch && (
              <span
                className="vk-bas-mismatch-note"
                title={t(locale, "bas.mismatch.detail")}
              >
                <AlertTriangle size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {aspectMismatch
                    ? t(locale, "bas.mismatch.aspect")
                    : t(locale, "bas.mismatch.resolution")}
                </span>
              </span>
            )}
            {hasCustomImages && (
              <button
                type="button"
                className="vk-bas-foot-btn"
                onClick={handleResetSamples}
                title={t(locale, "bas.action.resetHint")}
              >
                <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "bas.action.reset")}</span>
              </button>
            )}
          </div>

          {/* Slot B Metadata */}
          <div className="vk-bas-slot-meta">
            <span className="vk-bas-slot-tag">B</span>
            <span className="vk-bas-slot-name" title={afterImg.name}>
              {afterImg.isDefault
                ? t(locale, "bas.sample.afterName")
                : afterImg.name}
            </span>
            <span className="vk-bas-slot-dims font-mono">
              {afterImg.width}×{afterImg.height} ·{" "}
              {formatAspectRatio(afterImg.width, afterImg.height)}
            </span>
            <button
              type="button"
              className="vk-bas-foot-btn"
              onClick={() => inputBRef.current?.click()}
            >
              <ImagePlus size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "bas.upload.b")}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
