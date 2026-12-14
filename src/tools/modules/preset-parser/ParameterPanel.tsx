import { useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Library,
  Trash2,
  Upload,
} from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import {
  clamp,
  HSL_COLOR_KEYS,
  type CurvePoint,
  type HslColorKey,
  type PresetParseResult,
  type PresetSourceFormat,
  type UnifiedPreset,
} from "@tools/shared/parsers";
import {
  resolveSeriesLabel,
  StyleLibraryPanel,
  type PresetLibraryEntry,
} from "@tools/shared/preset-library";
import type { StyleDraft } from "./drafts";
import { ToneCurveEditor, type CurveChannel } from "./ToneCurveEditor";

interface ParameterPanelProps {
  locale: Locale;
  preset: UnifiedPreset;
  drafts: StyleDraft[];
  libraryEntries: readonly PresetLibraryEntry[];
  activeEntryId: string | null;
  activeSeriesId: string;
  activeSeriesName?: string;
  activeSeriesPosition?: { index: number; total: number };
  libraryOpen: boolean;
  parseInfo: PresetParseResult | null;
  diagnosticsOpen: boolean;
  copiedJson: boolean;
  onToggleLibrary: () => void;
  onSelectLibraryEntry: (entry: PresetLibraryEntry) => void;
  onStepSeries: (delta: -1 | 1) => void;
  onToggleDiagnostics: () => void;
  onImportPresetClick: () => void;
  onImportPastedText: (text: string) => void;
  onExportPreset: (format: PresetSourceFormat) => void;
  onCopyJson: () => void;
  onChangePreset: (updater: (prev: UnifiedPreset) => UnifiedPreset) => void;
  onSaveDraft: (
    name: string,
    options?: { seriesId?: string; tags?: string[] },
  ) => void;
  derivedFromId?: string | null;
  lastSavedRecipeId?: string | null;
  onNavigateRecipes?: (recipeId?: string) => void;
  onLoadDraft: (draft: StyleDraft) => void;
  onDeleteDraft: (id: string) => void;
}

type GroupKey = "light" | "curve" | "hsl" | "grading" | "effects";
type GradingZone = "shadows" | "midtones" | "highlights";

const HSL_SWATCH: Record<HslColorKey, string> = {
  red: "#c93b36",
  orange: "#d97d32",
  yellow: "#d4b43a",
  green: "#4f8a4b",
  aqua: "#35989c",
  blue: "#3366a8",
  purple: "#6c4ca6",
  magenta: "#b04484",
};

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  onChange: (value: number) => void;
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  defaultValue = 0,
  onChange,
}: SliderRowProps) {
  const isModified = Math.abs(value - defaultValue) > 1e-4;
  return (
    <div className="vk-sd-slider-row">
      <div className="vk-sd-slider-head">
        <label htmlFor={id} className="vk-sd-slider-label">
          {label}
          {isModified && <span className="vk-sd-mod-dot" aria-hidden="true" />}
        </label>
        <div className="vk-sd-num-wrap">
          <input
            type="number"
            aria-label={label}
            className="vk-sd-num-input font-mono"
            min={min}
            max={max}
            step={step}
            value={step < 1 ? Number(value.toFixed(2)) : Math.round(value)}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (Number.isFinite(num)) {
                onChange(clamp(num, min, max));
              }
            }}
          />
          {unit && <span className="vk-sd-unit font-mono">{unit}</span>}
        </div>
      </div>
      <input
        id={id}
        type="range"
        className="vk-sd-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(defaultValue)}
      />
    </div>
  );
}

const IO_OPEN_STORAGE_KEY = "visual-kit:style-designer:io-open";

function readIoOpen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(IO_OPEN_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeIoOpen(open: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(IO_OPEN_STORAGE_KEY, open ? "1" : "0");
  } catch {
    // Ignore storage errors in sandboxed/private hosts
  }
}

export function ParameterPanel({
  locale,
  preset,
  drafts,
  libraryEntries,
  activeEntryId,
  activeSeriesId,
  activeSeriesName,
  activeSeriesPosition,
  libraryOpen,
  parseInfo,
  diagnosticsOpen,
  copiedJson,
  onToggleLibrary,
  onSelectLibraryEntry,
  onStepSeries,
  onToggleDiagnostics,
  onImportPresetClick,
  onImportPastedText,
  onExportPreset,
  onCopyJson,
  onChangePreset,
  onSaveDraft,
  derivedFromId,
  lastSavedRecipeId,
  onNavigateRecipes,
  onLoadDraft,
  onDeleteDraft,
}: ParameterPanelProps) {
  const [openGroups, setOpenGroups] = useState<Record<GroupKey, boolean>>({
    light: true,
    curve: false,
    hsl: false,
    grading: false,
    effects: false,
  });
  const [ioOpen, setIoOpen] = useState<boolean>(() => readIoOpen());
  const [activeHsl, setActiveHsl] = useState<HslColorKey>("orange");
  const [activeZone, setActiveZone] = useState<GradingZone>("shadows");
  const [draftName, setDraftName] = useState("");
  const [draftSeries, setDraftSeries] = useState("");
  const [draftTags, setDraftTags] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

  const toggleIoOpen = () => {
    setIoOpen((prev) => {
      const next = !prev;
      writeIoOpen(next);
      return next;
    });
  };

  const hasDiagnostics = Boolean(
    parseInfo &&
      (parseInfo.warnings.length > 0 || parseInfo.unmappedFields.length > 0),
  );
  const diagnosticCount = parseInfo
    ? parseInfo.warnings.length + parseInfo.unmappedFields.length
    : 0;

  const toggleGroup = (key: GroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCurvePoints = (channel: CurveChannel, points: CurvePoint[]) => {
    onChangePreset((prev) => {
      const next = structuredClone(prev);
      if (channel === "rgb") next.light.tone_curve.point_rgb = points;
      else if (channel === "red") next.light.tone_curve.point_red = points;
      else if (channel === "green") next.light.tone_curve.point_green = points;
      else next.light.tone_curve.point_blue = points;
      return next;
    });
  };

  const activeHslValues = preset.color.hsl[activeHsl];
  const activeZoneValues = preset.color.color_grading[activeZone];

  const currentSeriesLabel = resolveSeriesLabel(
    locale,
    activeSeriesId,
    activeSeriesName,
  );
  const canStepSeries = (activeSeriesPosition?.total ?? 0) > 1;

  return (
    <aside
      className="vk-sd-panel"
      aria-label={
        libraryOpen ? t(locale, "pl.ariaLabel") : t(locale, "sd.panel.ariaLabel")
      }
    >
      {/* A. Always-Visible, Fixed-Height Active Look Bar (Never Unmounts Across Library <-> Sliders) */}
      <div
        className="vk-sd-existing-presets"
        role="region"
        aria-label={t(locale, "sd.existing.ariaLabel")}
      >
        <div className="vk-sd-look-bar-top">
          <div className="vk-sd-look-meta">
            <span className="vk-sd-series-tag">
              {currentSeriesLabel}
              {activeSeriesPosition && activeSeriesPosition.total > 0 && (
                <span className="font-mono">
                  {" "}
                  · {activeSeriesPosition.index + 1}/{activeSeriesPosition.total}
                </span>
              )}
            </span>
            <strong className="vk-sd-look-name" title={preset.meta.name}>
              {preset.meta.name}
            </strong>
          </div>

          <div
            className="vk-sd-stepper"
            role="group"
            aria-label={t(locale, "sd.stepper.groupLabel")}
          >
            <button
              type="button"
              className="vk-sd-step-btn vk-sd-touch-btn"
              disabled={!canStepSeries}
              aria-label={t(locale, "sd.stepper.prev")}
              title={t(locale, "sd.stepper.prev")}
              onClick={() => onStepSeries(-1)}
            >
              <ChevronLeft size={14} strokeWidth={1.7} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="vk-sd-step-btn vk-sd-touch-btn"
              disabled={!canStepSeries}
              aria-label={t(locale, "sd.stepper.next")}
              title={t(locale, "sd.stepper.next")}
              onClick={() => onStepSeries(1)}
            >
              <ChevronRight size={14} strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>

        <button
          type="button"
          className="vk-action-btn vk-sd-library-trigger vk-sd-touch-btn"
          aria-pressed={libraryOpen}
          data-active={libraryOpen ? "true" : "false"}
          onClick={onToggleLibrary}
        >
          <span className="vk-sd-library-trigger-left">
            <Library size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>
              {libraryOpen
                ? t(locale, "pl.backToSliders")
                : t(locale, "sd.library.open")}
            </span>
          </span>
          <span className="vk-sd-library-count font-mono">
            {libraryEntries.length}
          </span>
        </button>
      </div>

      {/* Panel Body: Fixed-Height Independent Scroll Area (Swaps Library vs Sliders with 0px Outer Shift) */}
      {libraryOpen ? (
        <div className="vk-sd-panel-body vk-sd-panel-body-library">
          <StyleLibraryPanel
            locale={locale}
            entries={libraryEntries}
            activeEntryId={activeEntryId}
            onSelectEntry={onSelectLibraryEntry}
            onDeleteDraft={onDeleteDraft}
          />
        </div>
      ) : (
        <div className="vk-sd-panel-body vk-scrollbar-hidden">

      {/* B. Collapsible Section: Preset Import & Export */}
      <section
        className="vk-sd-io-section"
        aria-label={t(locale, "sd.presetIo.ariaLabel")}
      >
        <button
          type="button"
          className="vk-sd-io-toggle vk-sd-touch-btn"
          aria-expanded={ioOpen}
          aria-controls="vk-sd-io-body"
          aria-label={
            ioOpen
              ? t(locale, "sd.presetIo.collapseLabel")
              : t(locale, "sd.presetIo.expandLabel")
          }
          onClick={toggleIoOpen}
        >
          <span className="vk-eyebrow">{t(locale, "sd.presetIo.title")}</span>
          <span className="vk-sd-io-toggle-right">
            {hasDiagnostics && (
              <span className="vk-sd-io-warn-badge font-mono">
                <AlertTriangle size={11} strokeWidth={1.7} aria-hidden="true" />
                <span>{diagnosticCount}</span>
              </span>
            )}
            {parseInfo && !hasDiagnostics && (
              <span className="vk-meta font-mono uppercase">
                {parseInfo.sourceFormat}
              </span>
            )}
            {ioOpen ? (
              <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" />
            )}
          </span>
        </button>

        {ioOpen && (
          <div id="vk-sd-io-body" className="vk-sd-preset-io">
            {/* Row 1: Import (.xmp / .costyle / .json) + Paste JSON */}
            <div className="vk-sd-io-row">
              <button
                type="button"
                className="vk-action-btn vk-sd-touch-btn vk-sd-io-primary"
                onClick={onImportPresetClick}
              >
                <Upload size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "sd.io.importPreset")}</span>
              </button>

              <button
                type="button"
                className="vk-tag-rule vk-sd-touch-btn"
                data-active={pasteOpen ? "true" : "false"}
                onClick={() => setPasteOpen((v) => !v)}
              >
                <Code2 size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "sd.io.pasteJson")}</span>
              </button>
            </div>

            {/* Inline Paste JSON / XML Box */}
            {pasteOpen && (
              <div className="vk-sd-paste-box">
                <div className="vk-sd-paste-head">
                  <span className="vk-ui-label">
                    {t(locale, "sd.paste.title")}
                  </span>
                  <button
                    type="button"
                    className="vk-action-link"
                    onClick={() => setPasteOpen(false)}
                  >
                    {t(locale, "sd.paste.close")}
                  </button>
                </div>
                <textarea
                  className="vk-sd-textarea font-mono"
                  rows={5}
                  placeholder={t(locale, "sd.paste.placeholder")}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <div className="vk-sd-paste-actions">
                  <button
                    type="button"
                    className="vk-action-btn vk-sd-touch-btn"
                    onClick={() => {
                      if (!pasteText.trim()) return;
                      onImportPastedText(pasteText);
                      setPasteOpen(false);
                      setPasteText("");
                    }}
                  >
                    {t(locale, "sd.paste.apply")}
                  </button>
                </div>
              </div>
            )}

            {/* Row 2: Export (.XMP / .COSTYLE / .JSON / Copy JSON) */}
            <div className="vk-sd-export-grid">
              <button
                type="button"
                className="vk-tag-rule vk-sd-touch-btn"
                onClick={() => onExportPreset("xmp")}
              >
                <Download size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>.XMP</span>
              </button>

              <button
                type="button"
                className="vk-tag-rule vk-sd-touch-btn"
                onClick={() => onExportPreset("costyle")}
              >
                <Download size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>.COSTYLE</span>
              </button>

              <button
                type="button"
                className="vk-tag-rule vk-sd-touch-btn"
                onClick={() => onExportPreset("json")}
              >
                <Download size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>.JSON</span>
              </button>

              <button
                type="button"
                className="vk-tag-rule vk-sd-touch-btn"
                onClick={onCopyJson}
              >
                {copiedJson ? (
                  <Check size={12} strokeWidth={1.7} aria-hidden="true" />
                ) : (
                  <Copy size={12} strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>
                  {copiedJson
                    ? t(locale, "sd.io.copied")
                    : t(locale, "sd.io.copyJson")}
                </span>
              </button>
            </div>

            {/* Collapsible Parser Diagnostics (Directly Coupled Inside Import/Export) */}
            {hasDiagnostics && parseInfo && (
              <div className="vk-sd-diag">
                <button
                  type="button"
                  className="vk-sd-diag-toggle"
                  aria-expanded={diagnosticsOpen}
                  onClick={onToggleDiagnostics}
                >
                  <span className="vk-sd-diag-title">
                    <AlertTriangle
                      size={13}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span>
                      {t(locale, "sd.diag.heading", {
                        warnings: parseInfo.warnings.length,
                        unmapped: parseInfo.unmappedFields.length,
                      })}
                    </span>
                  </span>
                  {diagnosticsOpen ? (
                    <ChevronDown
                      size={13}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      size={13}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  )}
                </button>

                {diagnosticsOpen && (
                  <div className="vk-sd-diag-body">
                    {parseInfo.warnings.length > 0 && (
                      <ul className="vk-sd-diag-list">
                        {parseInfo.warnings.map((code) => (
                          <li key={code}>
                            <code className="vk-inline-code">{code}</code>:{" "}
                            {tDynamic(locale, `sd.warn.${code}`, code)}
                          </li>
                        ))}
                      </ul>
                    )}
                    {parseInfo.unmappedFields.length > 0 && (
                      <div className="vk-sd-unmapped">
                        <span className="vk-meta">
                          {t(locale, "sd.diag.unmappedLabel")}:
                        </span>
                        <code className="vk-inline-code">
                          {parseInfo.unmappedFields.join(", ")}
                        </code>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Parameter Section Sub-Header */}
      <div className="vk-sd-panel-head">
        <span className="vk-eyebrow">{t(locale, "sd.panel.title")}</span>
        <span className="vk-meta font-mono truncate">{preset.meta.name}</span>
      </div>

      {/* Group 1: Light & Tone */}
      <section className="vk-sd-group">
        <button
          type="button"
          className="vk-sd-group-toggle"
          aria-expanded={openGroups.light}
          onClick={() => toggleGroup("light")}
        >
          <span>{t(locale, "sd.group.light")}</span>
          {openGroups.light ? (
            <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
        {openGroups.light && (
          <div className="vk-sd-group-body">
            <SliderRow
              id="sd-wb-temp"
              label={t(locale, "sd.param.temperature")}
              value={preset.color.white_balance.temperature}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.white_balance.mode = "custom";
                  n.color.white_balance.temperature = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-wb-tint"
              label={t(locale, "sd.param.tint")}
              value={preset.color.white_balance.tint}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.white_balance.mode = "custom";
                  n.color.white_balance.tint = v;
                  return n;
                })
              }
            />
            <div className="vk-sd-divider" />
            <SliderRow
              id="sd-exposure"
              label={t(locale, "recipe.metric.exposure")}
              value={preset.light.exposure}
              min={-3}
              max={3}
              step={0.05}
              unit="EV"
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.exposure = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-contrast"
              label={t(locale, "recipe.metric.contrast")}
              value={preset.light.contrast}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.contrast = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-highlights"
              label={t(locale, "recipe.metric.highlights")}
              value={preset.light.highlights}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.highlights = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-shadows"
              label={t(locale, "recipe.metric.shadows")}
              value={preset.light.shadows}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.shadows = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-whites"
              label={t(locale, "recipe.metric.whites")}
              value={preset.light.whites}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.whites = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-blacks"
              label={t(locale, "recipe.metric.blacks")}
              value={preset.light.blacks}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.blacks = v;
                  return n;
                })
              }
            />
          </div>
        )}
      </section>

      {/* Group 2: Tone Curve */}
      <section className="vk-sd-group">
        <button
          type="button"
          className="vk-sd-group-toggle"
          aria-expanded={openGroups.curve}
          onClick={() => toggleGroup("curve")}
        >
          <span>{t(locale, "sd.group.curve")}</span>
          {openGroups.curve ? (
            <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
        {openGroups.curve && (
          <div className="vk-sd-group-body">
            <ToneCurveEditor
              locale={locale}
              toneCurve={preset.light.tone_curve}
              onChangePoints={handleCurvePoints}
            />
            <div className="vk-sd-divider" />
            <SliderRow
              id="sd-para-hi"
              label={t(locale, "sd.param.paraHighlights")}
              value={preset.light.tone_curve.parametric.highlights}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.tone_curve.parametric.highlights = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-para-li"
              label={t(locale, "sd.param.paraLights")}
              value={preset.light.tone_curve.parametric.lights}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.tone_curve.parametric.lights = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-para-da"
              label={t(locale, "sd.param.paraDarks")}
              value={preset.light.tone_curve.parametric.darks}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.tone_curve.parametric.darks = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-para-sh"
              label={t(locale, "sd.param.paraShadows")}
              value={preset.light.tone_curve.parametric.shadows}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.light.tone_curve.parametric.shadows = v;
                  return n;
                })
              }
            />
          </div>
        )}
      </section>

      {/* Group 3: Color & HSL */}
      <section className="vk-sd-group">
        <button
          type="button"
          className="vk-sd-group-toggle"
          aria-expanded={openGroups.hsl}
          onClick={() => toggleGroup("hsl")}
        >
          <span>{t(locale, "sd.group.hsl")}</span>
          {openGroups.hsl ? (
            <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
        {openGroups.hsl && (
          <div className="vk-sd-group-body">
            <SliderRow
              id="sd-vibrance"
              label={t(locale, "recipe.metric.vibrance")}
              value={preset.color.vibrance}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.vibrance = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-saturation"
              label={t(locale, "recipe.metric.saturation")}
              value={preset.color.saturation}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.saturation = v;
                  return n;
                })
              }
            />
            <div className="vk-sd-divider" />
            <div
              className="vk-sd-hsl-grid"
              role="tablist"
              aria-label={t(locale, "sd.hsl.channelsLabel")}
            >
              {HSL_COLOR_KEYS.map((key) => {
                const ch = preset.color.hsl[key];
                const modified =
                  ch.hue !== 0 || ch.saturation !== 0 || ch.luminance !== 0;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeHsl === key}
                    data-active={activeHsl === key ? "true" : "false"}
                    className="vk-sd-chip"
                    onClick={() => setActiveHsl(key)}
                  >
                    <span
                      className="vk-sd-dot"
                      style={{ backgroundColor: HSL_SWATCH[key] }}
                      aria-hidden="true"
                    />
                    <span>{tDynamic(locale, `sd.hsl.${key}`, key)}</span>
                    {modified && (
                      <span className="vk-sd-mod-dot" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
            <SliderRow
              id={`sd-hsl-${activeHsl}-h`}
              label={t(locale, "sd.param.hue")}
              value={activeHslValues.hue}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.hsl[activeHsl].hue = v;
                  return n;
                })
              }
            />
            <SliderRow
              id={`sd-hsl-${activeHsl}-s`}
              label={t(locale, "recipe.metric.saturation")}
              value={activeHslValues.saturation}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.hsl[activeHsl].saturation = v;
                  return n;
                })
              }
            />
            <SliderRow
              id={`sd-hsl-${activeHsl}-l`}
              label={t(locale, "sd.param.luminance")}
              value={activeHslValues.luminance}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.hsl[activeHsl].luminance = v;
                  return n;
                })
              }
            />
          </div>
        )}
      </section>

      {/* Group 4: Color Grading */}
      <section className="vk-sd-group">
        <button
          type="button"
          className="vk-sd-group-toggle"
          aria-expanded={openGroups.grading}
          onClick={() => toggleGroup("grading")}
        >
          <span>{t(locale, "sd.group.grading")}</span>
          {openGroups.grading ? (
            <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
        {openGroups.grading && (
          <div className="vk-sd-group-body">
            <div
              className="vk-sd-zone-tabs"
              role="tablist"
              aria-label={t(locale, "sd.grading.zonesLabel")}
            >
              {(["shadows", "midtones", "highlights"] as const).map((zone) => {
                const z = preset.color.color_grading[zone];
                return (
                  <button
                    key={zone}
                    type="button"
                    role="tab"
                    aria-selected={activeZone === zone}
                    data-active={activeZone === zone ? "true" : "false"}
                    className="vk-sd-chip"
                    onClick={() => setActiveZone(zone)}
                  >
                    <span
                      className="vk-sd-dot"
                      style={{
                        backgroundColor:
                          z.saturation > 0
                            ? `hsl(${z.hue}deg, ${Math.min(100, z.saturation + 20)}%, 50%)`
                            : "var(--vk-border-default)",
                      }}
                      aria-hidden="true"
                    />
                    <span>{tDynamic(locale, `sd.grading.${zone}`, zone)}</span>
                  </button>
                );
              })}
            </div>

            <SliderRow
              id={`sd-cg-${activeZone}-h`}
              label={t(locale, "sd.param.hueAngle")}
              value={activeZoneValues.hue}
              min={0}
              max={360}
              unit="°"
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.color_grading[activeZone].hue = v;
                  return n;
                })
              }
            />
            <SliderRow
              id={`sd-cg-${activeZone}-s`}
              label={t(locale, "recipe.metric.saturation")}
              value={activeZoneValues.saturation}
              min={0}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.color_grading[activeZone].saturation = v;
                  return n;
                })
              }
            />
            <SliderRow
              id={`sd-cg-${activeZone}-l`}
              label={t(locale, "sd.param.luminance")}
              value={activeZoneValues.luminance}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.color_grading[activeZone].luminance = v;
                  return n;
                })
              }
            />
            <div className="vk-sd-divider" />
            <SliderRow
              id="sd-cg-blending"
              label={t(locale, "sd.param.blending")}
              value={preset.color.color_grading.blending}
              min={0}
              max={100}
              defaultValue={50}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.color_grading.blending = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-cg-balance"
              label={t(locale, "sd.param.balance")}
              value={preset.color.color_grading.balance}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.color.color_grading.balance = v;
                  return n;
                })
              }
            />
          </div>
        )}
      </section>

      {/* Group 5: Effects */}
      <section className="vk-sd-group">
        <button
          type="button"
          className="vk-sd-group-toggle"
          aria-expanded={openGroups.effects}
          onClick={() => toggleGroup("effects")}
        >
          <span>{t(locale, "sd.group.effects")}</span>
          {openGroups.effects ? (
            <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
        </button>
        {openGroups.effects && (
          <div className="vk-sd-group-body">
            <SliderRow
              id="sd-clarity"
              label={t(locale, "sd.param.clarity")}
              value={preset.effects.clarity}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.clarity = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-dehaze"
              label={t(locale, "sd.param.dehaze")}
              value={preset.effects.dehaze}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.dehaze = v;
                  return n;
                })
              }
            />
            <div className="vk-sd-divider" />
            <SliderRow
              id="sd-vig-amt"
              label={t(locale, "recipe.metric.vignette")}
              value={preset.effects.vignette.amount}
              min={-100}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.vignette.amount = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-vig-mid"
              label={t(locale, "sd.param.vignetteMidpoint")}
              value={preset.effects.vignette.midpoint}
              min={0}
              max={100}
              defaultValue={50}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.vignette.midpoint = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-vig-fea"
              label={t(locale, "sd.param.vignetteFeather")}
              value={preset.effects.vignette.feather}
              min={0}
              max={100}
              defaultValue={50}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.vignette.feather = v;
                  return n;
                })
              }
            />
            <div className="vk-sd-divider" />
            <SliderRow
              id="sd-grain-amt"
              label={t(locale, "recipe.metric.grain")}
              value={preset.effects.grain.amount}
              min={0}
              max={100}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.grain.amount = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-grain-size"
              label={t(locale, "sd.param.grainSize")}
              value={preset.effects.grain.size}
              min={0}
              max={100}
              defaultValue={25}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.grain.size = v;
                  return n;
                })
              }
            />
            <SliderRow
              id="sd-grain-rough"
              label={t(locale, "sd.param.grainRoughness")}
              value={preset.effects.grain.roughness}
              min={0}
              max={100}
              defaultValue={50}
              onChange={(v) =>
                onChangePreset((p) => {
                  const n = structuredClone(p);
                  n.effects.grain.roughness = v;
                  return n;
                })
              }
            />
          </div>
        )}
      </section>

      {/* Save to Recipes / Local Custom Presets Section */}
      <section className="vk-sd-drafts">
        <div className="vk-sd-drafts-head">
          <span className="vk-eyebrow">{t(locale, "sd.saveRecipes.title")}</span>
          <span className="vk-meta font-mono">{drafts.length}</span>
        </div>

        {derivedFromId && (
          <p className="vk-meta font-mono">
            {t(locale, "sd.saveRecipes.derivedHint", { id: derivedFromId })}
          </p>
        )}

        <div className="vk-sd-draft-form">
          <input
            type="text"
            className="vk-sd-text-input"
            placeholder={
              derivedFromId && !preset.meta.name.endsWith("(Remix)")
                ? `${preset.meta.name} (Remix)`
                : t(locale, "sd.drafts.placeholder")
            }
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const parsedTags = draftTags
                  .split(/[,，]+/)
                  .map((s) => s.trim())
                  .filter(Boolean);
                onSaveDraft(draftName, {
                  seriesId: draftSeries || undefined,
                  tags: parsedTags.length > 0 ? parsedTags : undefined,
                });
                setDraftName("");
                setDraftTags("");
              }
            }}
          />
          <button
            type="button"
            className="vk-sd-mini-btn"
            onClick={() => {
              const parsedTags = draftTags
                .split(/[,，]+/)
                .map((s) => s.trim())
                .filter(Boolean);
              onSaveDraft(draftName, {
                seriesId: draftSeries || undefined,
                tags: parsedTags.length > 0 ? parsedTags : undefined,
              });
              setDraftName("");
              setDraftTags("");
            }}
          >
            <Bookmark size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.saveRecipes.button")}</span>
          </button>
        </div>

        <div className="vk-sd-draft-form">
          <select
            aria-label={t(locale, "sd.saveRecipes.seriesLabel")}
            className="vk-sd-select"
            value={draftSeries}
            onChange={(e) => setDraftSeries(e.target.value)}
          >
            <option value="">{t(locale, "sd.saveRecipes.seriesDefault")}</option>
            <option value="fujifilm-sim">{t(locale, "pl.series.fujifilm-sim")}</option>
            <option value="sony-creative-look">{t(locale, "pl.series.sony-creative-look")}</option>
            <option value="cinema-look">{t(locale, "pl.series.cinema-look")}</option>
            <option value="classic-film">{t(locale, "pl.series.classic-film")}</option>
          </select>
          <input
            type="text"
            className="vk-sd-text-input"
            placeholder={t(locale, "sd.saveRecipes.tagsPlaceholder")}
            value={draftTags}
            onChange={(e) => setDraftTags(e.target.value)}
          />
        </div>

        {lastSavedRecipeId && onNavigateRecipes && (
          <button
            type="button"
            className="vk-action-link"
            onClick={() => onNavigateRecipes(lastSavedRecipeId)}
          >
            <span>{t(locale, "sd.actions.viewInRecipes")}</span>
          </button>
        )}

        {drafts.length === 0 ? (
          <p className="vk-meta">{t(locale, "sd.drafts.empty")}</p>
        ) : (
          <ul className="vk-sd-draft-list">
            {drafts.map((draft) => (
              <li key={draft.id} className="vk-sd-draft-item">
                <button
                  type="button"
                  className="vk-sd-draft-load"
                  onClick={() => onLoadDraft(draft)}
                >
                  <span className="truncate">{draft.name}</span>
                </button>
                <button
                  type="button"
                  className="vk-sd-draft-del"
                  aria-label={t(locale, "sd.drafts.delete", {
                    name: draft.name,
                  })}
                  onClick={() => onDeleteDraft(draft.id)}
                >
                  <Trash2 size={12} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
        </div>
      )}
    </aside>
  );
}
