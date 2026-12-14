import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Columns2,
  Contrast,
  Eye,
  ImagePlus,
  RotateCcw,
} from "lucide-react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import { clamp, type UnifiedPreset } from "@tools/shared/parsers";
import {
  GradingRenderer,
  type ImageSource,
  type RendererBackend,
} from "@tools/shared/renderer/grading-renderer";
import type { ToolLaunchContext } from "@tools/types";

export interface PreviewImageMeta {
  name: string;
  width: number;
  height: number;
}

interface ProofingCanvasProps {
  locale: Locale;
  preset: UnifiedPreset;
  imageSource: ImageSource | null;
  imageVersion: number;
  imageMeta: PreviewImageMeta;
  imageError: string | null;
  context?: ToolLaunchContext;
  onNavigateDoc?: (docId: string) => void;
  onDropFiles: (files: FileList) => void;
  onUploadPhotoClick: () => void;
  onResetSamplePhoto: () => void;
}

export function ProofingCanvas({
  locale,
  preset,
  imageSource,
  imageVersion,
  imageMeta,
  imageError,
  context,
  onNavigateDoc,
  onDropFiles,
  onUploadPhotoClick,
  onResetSamplePhoto,
}: ProofingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<GradingRenderer | null>(null);

  const [backend, setBackend] = useState<RendererBackend>("webgl2");
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [monochromeLuminance, setMonochromeLuminance] = useState(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Keep latest render inputs in refs so StrictMode remounts immediately draw
  const latestRef = useRef({
    preset,
    imageSource,
    splitEnabled,
    splitRatio,
    compareOriginal,
    monochromeLuminance,
  });
  latestRef.current = {
    preset,
    imageSource,
    splitEnabled,
    splitRatio,
    compareOriginal,
    monochromeLuminance,
  };

  // Mount single-instance WebGL2 / Canvas2D renderer and dispose cleanly on unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new GradingRenderer(canvas);
    rendererRef.current = renderer;
    setBackend(renderer.getBackend());

    const cur = latestRef.current;
    if (cur.imageSource) {
      renderer.setImage(cur.imageSource);
      renderer.render(cur.preset, {
        splitRatio: cur.splitEnabled ? cur.splitRatio : 0,
        compareOriginal: cur.compareOriginal,
        monochromeLuminance: cur.monochromeLuminance,
      });
    }

    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  // Re-upload GPU texture & force immediate redraw whenever imageSource or imageVersion changes
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !imageSource) return;
    const cur = latestRef.current;
    renderer.setImage(imageSource);
    renderer.render(cur.preset, {
      splitRatio: cur.splitEnabled ? cur.splitRatio : 0,
      compareOriginal: cur.compareOriginal,
      monochromeLuminance: cur.monochromeLuminance,
    });
  }, [imageSource, imageVersion]);

  // Re-render on every preset or view option change via requestAnimationFrame
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !imageSource) return;
    const rafId = window.requestAnimationFrame(() => {
      renderer.render(preset, {
        splitRatio: splitEnabled ? splitRatio : 0,
        compareOriginal,
        monochromeLuminance,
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
    monochromeLuminance,
  ]);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0.02, 0.98);
    setSplitRatio(ratio);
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

  const handleSplitPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingSplit) return;
      updateSplitFromClientX(e.clientX);
    },
    [isDraggingSplit, updateSplitFromClientX],
  );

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

  const hasContextBanner = Boolean(
    context?.sourceDocId || (context?.palette && context.palette.length > 0),
  );

  return (
    <section
      className="vk-sd-stage-col"
      aria-label={t(locale, "sd.canvas.ariaLabel")}
    >
      {/* Optional Source Document Context & Reference Palette Strip */}
      {hasContextBanner && (
        <div className="vk-sd-context-bar">
          <div className="vk-sd-context-left">
            {context?.sourceDocId && (
              <>
                <span className="vk-eyebrow">
                  {t(locale, "sd.context.fromDoc", { id: context.sourceDocId })}
                </span>
                {onNavigateDoc && (
                  <button
                    type="button"
                    className="vk-action-link"
                    onClick={() => onNavigateDoc(context.sourceDocId!)}
                  >
                    <ArrowLeft size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "sd.context.backDoc")}</span>
                  </button>
                )}
              </>
            )}
          </div>

          {context?.palette && context.palette.length > 0 && (
            <div className="vk-sd-context-palette">
              <span className="vk-meta">{t(locale, "sd.context.palette")}</span>
              <div className="vk-proof-frame vk-sd-swatches">
                {context.palette.map((hex) => (
                  <span
                    key={hex}
                    className="vk-sd-swatch"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mandatory 0% Saturation 18% Neutral Gray Proofing Canvas (--vk-canvas-proof) */}
      <div
        ref={stageRef}
        className="vk-sd-proof-stage"
        data-drag-over={isDragOver ? "true" : "false"}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onDropFiles(e.dataTransfer.files);
          }
        }}
      >
        {imageError && (
          <div className="vk-sd-canvas-error" role="alert">
            <AlertTriangle size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>{imageError}</span>
          </div>
        )}

        <div className="vk-sd-canvas-stage-inner">
          <div
            className="vk-sd-canvas-frame"
            data-split-active={splitEnabled ? "true" : "false"}
            onPointerDown={handleSplitPointerDown}
            onPointerMove={handleSplitPointerMove}
            onPointerUp={handleSplitPointerUp}
            onPointerCancel={handleSplitPointerUp}
          >
            <canvas ref={canvasRef} className="vk-sd-canvas" />

            {/* Before / After Split Line Overlay */}
            {splitEnabled && !compareOriginal && (
              <>
                <div
                  className="vk-sd-split-line"
                  style={{ left: `${(splitRatio * 100).toFixed(2)}%` }}
                  aria-hidden="true"
                >
                  <span className="vk-sd-split-handle" />
                </div>
                <span className="vk-sd-badge vk-sd-badge-left font-mono">
                  {t(locale, "sd.canvas.before")}
                </span>
                <span className="vk-sd-badge vk-sd-badge-right font-mono">
                  {t(locale, "sd.canvas.after")}
                </span>
              </>
            )}

            {compareOriginal && (
              <span className="vk-sd-badge vk-sd-badge-left font-mono">
                {t(locale, "sd.canvas.originalPreview")}
              </span>
            )}
          </div>
        </div>

        {/* Neutral Proofing Footer Strip */}
        <div className="vk-sd-proof-footer font-mono">
          <span>PROOFING CANVAS · 0% SAT · --vk-canvas-proof</span>
          {splitEnabled && (
            <label className="vk-sd-split-slider-label">
              <span>{Math.round(splitRatio * 100)}%</span>
              <input
                type="range"
                min={2}
                max={98}
                value={Math.round(splitRatio * 100)}
                aria-label={t(locale, "sd.canvas.splitSlider")}
                className="vk-sd-split-range"
                onChange={(e) => setSplitRatio(Number(e.target.value) / 100)}
              />
            </label>
          )}
        </div>

        {isDragOver && (
          <div className="vk-sd-drop-overlay">
            <span className="vk-ui-label">{t(locale, "sd.drop.hint")}</span>
          </div>
        )}
      </div>

      {/* Sample Photo & Canvas Inspection Control Bar (Anchored Directly Below Proofing Canvas) */}
      <div
        className="vk-sd-photo-bar"
        role="toolbar"
        aria-label={t(locale, "sd.photoBar.ariaLabel")}
      >
        <div className="vk-sd-photo-bar-row">
          <div className="vk-sd-photo-actions">
            <button
              type="button"
              className="vk-action-btn vk-sd-touch-btn"
              onClick={onUploadPhotoClick}
            >
              <ImagePlus size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "sd.io.uploadPhoto")}</span>
            </button>

            <button
              type="button"
              className="vk-tag-rule vk-sd-touch-btn"
              onClick={onResetSamplePhoto}
              title={t(locale, "sd.io.defaultSample")}
            >
              <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "sd.io.defaultSample")}</span>
            </button>
          </div>

          <div className="vk-sd-stage-meta font-mono">
            <span>
              {imageMeta.name} · {imageMeta.width}×{imageMeta.height}
            </span>
            <span aria-hidden="true">·</span>
            <span>{backend === "webgl2" ? "WEBGL2" : "CANVAS 2D"}</span>
          </div>
        </div>

        <div className="vk-sd-photo-bar-inspect">
          <button
            type="button"
            className="vk-tag-rule vk-sd-touch-btn"
            data-active={splitEnabled ? "true" : "false"}
            onClick={() => setSplitEnabled((v) => !v)}
          >
            <Columns2 size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.canvas.split")}</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule vk-sd-touch-btn"
            data-active={compareOriginal ? "true" : "false"}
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
            <Eye size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.canvas.holdOriginal")}</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule vk-sd-touch-btn"
            data-active={monochromeLuminance ? "true" : "false"}
            onClick={() => setMonochromeLuminance((v) => !v)}
          >
            <Contrast size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.canvas.monochrome")}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
