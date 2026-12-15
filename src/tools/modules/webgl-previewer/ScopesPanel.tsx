import { memo, useEffect, useRef, useState } from "react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import {
  drawHistogramToCanvas,
  type HistogramData,
  type HistogramDisplayMode,
} from "@tools/shared/renderer/histogram";
import {
  drawVectorscopeToCanvas,
  type VectorscopeData,
} from "@tools/shared/renderer/vectorscope";

type ScopeTab = "dual" | "histogram" | "vectorscope";

interface ScopesPanelProps {
  locale: Locale;
  histogram: HistogramData | null;
  vectorscope: VectorscopeData | null;
  activeViewLabel: string;
  forceLuma?: boolean;
}

export const ScopesPanel = memo(function ScopesPanel({
  locale,
  histogram,
  vectorscope,
  activeViewLabel,
  forceLuma = false,
}: ScopesPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vecCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [scopeTab, setScopeTab] = useState<ScopeTab>("dual");
  const [histMode, setHistMode] = useState<HistogramDisplayMode>("rgb");
  const [isDark, setIsDark] = useState(false);

  const effectiveHistMode: HistogramDisplayMode = forceLuma ? "luma" : histMode;
  const showHist = scopeTab === "dual" || scopeTab === "histogram";
  const showVec = scopeTab === "dual" || scopeTab === "vectorscope";

  const histCssW = scopeTab === "dual" ? 174 : 316;
  const histCssH = scopeTab === "dual" ? 104 : 112;
  const vecCssSize = scopeTab === "dual" ? 124 : 124;

  // Observe .vk-root theme changes cleanly in state
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const rootEl = el.closest(".vk-root");
    if (!rootEl) return;

    const syncTheme = () => {
      setIsDark(rootEl.getAttribute("data-vk-theme") === "dark");
    };
    syncTheme();

    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(syncTheme);
    observer.observe(rootEl, {
      attributes: true,
      attributeFilter: ["data-vk-theme"],
    });
    return () => observer.disconnect();
  }, []);

  // HiDPI redraw strictly gated on scope data, mode, layout tab, and theme
  useEffect(() => {
    if (showHist && histCanvasRef.current) {
      drawHistogramToCanvas(
        histCanvasRef.current,
        histogram,
        effectiveHistMode,
        isDark,
        histCssW,
        histCssH,
      );
    }
    if (showVec && vecCanvasRef.current) {
      drawVectorscopeToCanvas(
        vecCanvasRef.current,
        vectorscope,
        isDark,
        vecCssSize,
        vecCssSize,
      );
    }
  }, [
    histogram,
    vectorscope,
    effectiveHistMode,
    scopeTab,
    isDark,
    showHist,
    showVec,
    histCssW,
    histCssH,
    vecCssSize,
  ]);

  const clipHigh = histogram ? histogram.clipHighPct : 0;
  const clipLow = histogram ? histogram.clipLowPct : 0;

  return (
    <div
      ref={containerRef}
      className="vk-wp-scopes"
      aria-label={t(locale, "wp.scopes.ariaLabel")}
    >
      {/* Top Bar: Broadsheet Eyebrow + Active Mode + Dual/Hist/Vec Switcher */}
      <div className="vk-wp-scopes-head">
        <div className="vk-wp-hist-title-group">
          <span className="vk-eyebrow vk-wp-scope-eyebrow">
            {t(locale, "wp.scopes.title")}
          </span>
          <span className="vk-wp-hist-mode-tag font-mono">
            {activeViewLabel}
          </span>
        </div>

        <div
          className="vk-wp-hist-toggle"
          role="group"
          aria-label={t(locale, "wp.scopes.switchAria")}
        >
          <button
            type="button"
            className="vk-wp-mini-tab"
            data-active={scopeTab === "dual" ? "true" : "false"}
            onClick={() => setScopeTab("dual")}
          >
            {t(locale, "wp.scopes.dual")}
          </button>
          <button
            type="button"
            className="vk-wp-mini-tab"
            data-active={scopeTab === "histogram" ? "true" : "false"}
            onClick={() => setScopeTab("histogram")}
          >
            {t(locale, "wp.scopes.histShort")}
          </button>
          <button
            type="button"
            className="vk-wp-mini-tab"
            data-active={scopeTab === "vectorscope" ? "true" : "false"}
            onClick={() => setScopeTab("vectorscope")}
          >
            {t(locale, "wp.scopes.vecShort")}
          </button>
        </div>
      </div>

      {/* Scope Canvases (Compact Dual Side-by-Side or Expanded Single) */}
      <div className="vk-wp-scopes-grid" data-layout={scopeTab}>
        {showHist && (
          <div className="vk-wp-scope-cell">
            <div className="vk-wp-scope-subhead font-mono">
              <span>{t(locale, "wp.hist.title")}</span>
              <div className="vk-wp-inline-switch">
                <button
                  type="button"
                  className="vk-wp-micro-btn"
                  data-active={effectiveHistMode === "rgb" ? "true" : "false"}
                  disabled={forceLuma}
                  onClick={() => setHistMode("rgb")}
                >
                  RGB
                </button>
                <button
                  type="button"
                  className="vk-wp-micro-btn"
                  data-active={effectiveHistMode === "luma" ? "true" : "false"}
                  onClick={() => setHistMode("luma")}
                >
                  {t(locale, "wp.hist.luma")}
                </button>
              </div>
            </div>

            <canvas
              ref={histCanvasRef}
              className="vk-wp-hist-canvas"
              style={{ height: `${histCssH}px` }}
            />

            <div className="vk-wp-hist-metrics font-mono">
              <span
                className="vk-wp-clip-stat"
                data-alert={clipLow > 1 ? "shadow" : "none"}
              >
                {t(locale, "wp.hist.clipLow")} {clipLow.toFixed(1)}%
              </span>
              <span
                className="vk-wp-clip-stat"
                data-alert={clipHigh > 1 ? "highlight" : "none"}
              >
                {t(locale, "wp.hist.clipHigh")} {clipHigh.toFixed(1)}%
              </span>
            </div>
          </div>
        )}

        {showVec && (
          <div className="vk-wp-scope-cell vk-wp-scope-vec-cell">
            <div className="vk-wp-scope-subhead font-mono">
              <span>{t(locale, "wp.vec.title")}</span>
              <span className="vk-wp-skin-tag">I-123°</span>
            </div>

            <div className="vk-wp-vec-wrap" data-layout={scopeTab}>
              <canvas
                ref={vecCanvasRef}
                className="vk-wp-vec-canvas"
                style={{ width: `${vecCssSize}px`, height: `${vecCssSize}px` }}
              />
              {scopeTab === "vectorscope" && (
                <p className="vk-wp-vec-hint font-mono">
                  {t(locale, "wp.vec.skinHint")}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
