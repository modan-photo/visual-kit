import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, X } from "lucide-react";
import type { Locale } from "../config/modules";
import { t } from "../i18n";

interface RecipeModalProps {
  preset: Record<string, unknown> | null;
  presetLabel?: string;
  locale?: Locale;
  onClose: () => void;
  onApplyPreset?: (preset: Record<string, unknown>) => void;
}

interface MetricItem {
  label: string;
  value: string;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return null;
}

function formatNum(val: unknown, suffix = ""): string {
  if (typeof val === "number") {
    const sign = val > 0 ? "+" : "";
    return `${sign}${val}${suffix}`;
  }
  if (typeof val === "string") return val;
  return "—";
}

export function extractRecipeMetrics(
  preset: Record<string, unknown>,
  locale: Locale = "en",
): {
  light: MetricItem[];
  color: MetricItem[];
  finishing: MetricItem[];
} {
  const light = asRecord(preset.light);
  const color = asRecord(preset.color);
  const wb = asRecord(color?.white_balance);
  const grading = asRecord(color?.color_grading);
  const shadowsGrade = asRecord(grading?.shadows);
  const highlightsGrade = asRecord(grading?.highlights);
  const effects = asRecord(preset.effects);
  const grain = asRecord(effects?.grain);
  const vignette = asRecord(effects?.vignette);
  const exportCfg = asRecord(preset.export);

  return {
    light: [
      {
        label: t(locale, "recipe.metric.exposure"),
        value: formatNum(light?.exposure, " EV"),
      },
      {
        label: t(locale, "recipe.metric.contrast"),
        value: formatNum(light?.contrast),
      },
      {
        label: t(locale, "recipe.metric.highlights"),
        value: formatNum(light?.highlights),
      },
      {
        label: t(locale, "recipe.metric.shadows"),
        value: formatNum(light?.shadows),
      },
      {
        label: t(locale, "recipe.metric.whites"),
        value: formatNum(light?.whites),
      },
      {
        label: t(locale, "recipe.metric.blacks"),
        value: formatNum(light?.blacks),
      },
    ],
    color: [
      {
        label: t(locale, "recipe.metric.wb"),
        value: typeof wb?.mode === "string" ? wb.mode : "—",
      },
      {
        label: t(locale, "recipe.metric.vibrance"),
        value: formatNum(color?.vibrance),
      },
      {
        label: t(locale, "recipe.metric.saturation"),
        value: formatNum(color?.saturation),
      },
      {
        label: t(locale, "recipe.metric.shadowsTint"),
        value: shadowsGrade
          ? `H ${shadowsGrade.hue ?? 0}° / S ${shadowsGrade.saturation ?? 0}`
          : "—",
      },
      {
        label: t(locale, "recipe.metric.highlightsTint"),
        value: highlightsGrade
          ? `H ${highlightsGrade.hue ?? 0}° / S ${highlightsGrade.saturation ?? 0}`
          : "—",
      },
    ],
    finishing: [
      {
        label: t(locale, "recipe.metric.grain"),
        value: grain ? `${grain.amount ?? 0} (Size ${grain.size ?? 0})` : "—",
      },
      {
        label: t(locale, "recipe.metric.vignette"),
        value: vignette ? formatNum(vignette.amount) : "—",
      },
      {
        label: t(locale, "recipe.metric.colorSpace"),
        value:
          typeof exportCfg?.color_space === "string"
            ? exportCfg.color_space
            : "—",
      },
      {
        label: t(locale, "recipe.metric.format"),
        value:
          typeof exportCfg?.format === "string"
            ? `${exportCfg.format.toUpperCase()} Q${exportCfg.quality ?? ""}`
            : "—",
      },
    ],
  };
}

export function RecipeModal({
  preset,
  presetLabel,
  locale = "zh",
  onClose,
  onApplyPreset,
}: RecipeModalProps) {
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);
  const isEn = locale === "en";

  useEffect(() => {
    if (!preset) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preset, onClose]);

  if (!preset) return null;

  const meta = asRecord(preset.meta);
  const id =
    (typeof meta?.id === "string" && meta.id) || presetLabel || "PRESET";
  const name =
    (typeof meta?.name === "string" && meta.name) || presetLabel || id;
  const description =
    typeof meta?.description === "string" ? meta.description : "";
  const metrics = extractRecipeMetrics(preset, locale);
  const rawJson = JSON.stringify(preset, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleApply = () => {
    onApplyPreset?.(preset);
    setApplied(true);
    setTimeout(() => setApplied(false), 2200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${isEn ? "Recipe preview" : "配方预览"} ${name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--vk-scrim)" }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden border"
        style={{
          backgroundColor: "var(--vk-bg-surface)",
          borderColor: "var(--vk-border-strong)",
          borderRadius: "var(--vk-radius-none)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 border-b p-5"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="vk-eyebrow">RECIPE</span>
              <span className="vk-meta font-mono">{id}</span>
              {typeof preset.schema_version === "string" && (
                <span className="vk-meta font-mono">
                  v{preset.schema_version}
                </span>
              )}
            </div>
            <h2 className="vk-title-md mt-2">{name}</h2>
            {description && <p className="vk-deck mt-1.5">{description}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close modal" : "关闭配方弹窗"}
            className="vk-utility-icon-btn vk-icon-touch shrink-0"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
          {/* Parameter summary grids on Margin White featured surface */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { title: t(locale, "recipe.group.light"), items: metrics.light },
              { title: t(locale, "recipe.group.color"), items: metrics.color },
              {
                title: t(locale, "recipe.group.finishing"),
                items: metrics.finishing,
              },
            ].map((group) => (
              <div
                key={group.title}
                className="border p-4"
                style={{
                  backgroundColor: "var(--vk-bg-featured)",
                  borderColor: "var(--vk-border-default)",
                }}
              >
                <div className="vk-eyebrow mb-3">{group.title}</div>
                <dl className="space-y-2">
                  {group.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-baseline justify-between gap-2 border-b pb-1.5 last:border-b-0 last:pb-0"
                      style={{ borderColor: "var(--vk-border-default)" }}
                    >
                      <dt className="vk-meta">{item.label}</dt>
                      <dd
                        className="font-mono text-[13px] font-medium"
                        style={{ color: "var(--vk-text-primary)" }}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>

          {/* Raw JSON */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="vk-eyebrow">
                {isEn ? "STANDARDIZED RECIPE JSON" : "标准配方原始 JSON"}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="vk-action-link"
                style={
                  copied ? { color: "var(--vk-status-success)" } : undefined
                }
              >
                {copied ? (
                  <>
                    <Check size={13} strokeWidth={1.6} aria-hidden="true" />
                    <span>{isEn ? "COPIED" : "已复制"}</span>
                  </>
                ) : (
                  <>
                    <Copy size={13} strokeWidth={1.6} aria-hidden="true" />
                    <span>{isEn ? "COPY JSON" : "复制 JSON"}</span>
                  </>
                )}
              </button>
            </div>
            <pre
              className="max-h-72 overflow-auto border p-4 font-mono text-[13px] leading-[1.65]"
              style={{
                backgroundColor: "var(--vk-bg-base)",
                borderColor: "var(--vk-border-default)",
                color: "var(--vk-text-primary)",
                borderRadius: "var(--vk-radius-none)",
              }}
            >
              {rawJson}
            </pre>
          </div>
        </div>

        {/* Footer actions (Zero Yellow Buttons — Monochrome Sharp Rule Button) */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-t px-5 py-3.5"
          style={{
            borderColor: "var(--vk-border-default)",
            backgroundColor: "var(--vk-bg-base)",
          }}
        >
          <span
            className="vk-meta"
            style={applied ? { color: "var(--vk-status-success)" } : undefined}
          >
            {applied
              ? isEn
                ? "Triggered onApplyPreset callback."
                : "已触发 onApplyPreset 预设回传事件。"
              : isEn
                ? "Pass standardized JSON preset to host grading engine."
                : "将标准参数对象传递给宿主调色引擎。"}
          </span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={onClose} className="vk-action-link">
              {isEn ? "CLOSE" : "关闭"}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="vk-action-btn"
              style={
                applied
                  ? {
                      borderColor: "var(--vk-status-success)",
                      color: "var(--vk-status-success)",
                    }
                  : undefined
              }
            >
              {applied ? (
                <>
                  <Check size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span>{isEn ? "APPLIED" : "已应用预设"}</span>
                </>
              ) : (
                <>
                  <span>{isEn ? "APPLY PRESET" : "应用预设"}</span>
                  <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
