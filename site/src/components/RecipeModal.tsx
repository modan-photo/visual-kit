import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, X } from "lucide-react";

interface RecipeModalProps {
  preset: Record<string, unknown> | null;
  presetLabel?: string;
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

export function extractRecipeMetrics(preset: Record<string, unknown>): {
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
      { label: "曝光 Exposure", value: formatNum(light?.exposure, " EV") },
      { label: "对比度 Contrast", value: formatNum(light?.contrast) },
      { label: "高光 Highlights", value: formatNum(light?.highlights) },
      { label: "阴影 Shadows", value: formatNum(light?.shadows) },
      { label: "白色 Whites", value: formatNum(light?.whites) },
      { label: "黑色 Blacks", value: formatNum(light?.blacks) },
    ],
    color: [
      {
        label: "白平衡模式 WB",
        value: typeof wb?.mode === "string" ? wb.mode : "—",
      },
      { label: "自然饱和度 Vibrance", value: formatNum(color?.vibrance) },
      { label: "饱和度 Saturation", value: formatNum(color?.saturation) },
      {
        label: "暗部色偏 Shadows",
        value: shadowsGrade
          ? `H ${shadowsGrade.hue ?? 0}° / S ${shadowsGrade.saturation ?? 0}`
          : "—",
      },
      {
        label: "高光色偏 Highlights",
        value: highlightsGrade
          ? `H ${highlightsGrade.hue ?? 0}° / S ${highlightsGrade.saturation ?? 0}`
          : "—",
      },
    ],
    finishing: [
      {
        label: "颗粒 Grain",
        value: grain ? `${grain.amount ?? 0} (Size ${grain.size ?? 0})` : "—",
      },
      {
        label: "暗角 Vignette",
        value: vignette ? formatNum(vignette.amount) : "—",
      },
      {
        label: "输出色彩空间",
        value:
          typeof exportCfg?.color_space === "string"
            ? exportCfg.color_space
            : "—",
      },
      {
        label: "导出格式",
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
  onClose,
  onApplyPreset,
}: RecipeModalProps) {
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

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
  const metrics = extractRecipeMetrics(preset);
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
      aria-label={`配方预览 ${name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--vk-scrim)" }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden border"
        style={{
          backgroundColor: "var(--vk-bg-elevated)",
          borderColor: "var(--vk-border-default)",
          borderRadius: "var(--vk-radius-none)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 border-b"
          style={{
            borderColor: "var(--vk-border-default)",
            padding: "var(--vk-space-m)",
          }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="vk-module-label"
                style={{ color: "var(--vk-primary-text)" }}
              >
                RECIPE
              </span>
              <span className="vk-meta-label font-mono">{id}</span>
              {typeof preset.schema_version === "string" && (
                <span className="vk-meta-label font-mono">
                  v{preset.schema_version}
                </span>
              )}
            </div>
            <h2 className="vk-section-title mt-2">{name}</h2>
            {description && (
              <p className="vk-body-text mt-1.5">{description}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配方弹窗"
            className="vk-link-subtle vk-touch-target shrink-0 px-1"
          >
            <X size={16} strokeWidth={1.35} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div
          className="flex-1 overflow-y-auto"
          style={{
            padding: "var(--vk-space-m)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--vk-space-m)",
          }}
        >
          {/* Parameter summary grids on surface contrast */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { title: "LIGHT · 光影基线", items: metrics.light },
              { title: "COLOR · 色彩关系", items: metrics.color },
              { title: "FINISHING · 质感交付", items: metrics.finishing },
            ].map((group) => (
              <div
                key={group.title}
                style={{
                  backgroundColor: "var(--vk-bg-surface)",
                  padding: "var(--vk-space-s)",
                }}
              >
                <div className="vk-meta-label mb-3">{group.title}</div>
                <dl className="space-y-2">
                  {group.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-baseline justify-between gap-2"
                    >
                      <dt className="vk-meta-label">{item.label}</dt>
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
              <span className="vk-meta-label">标准配方原始 JSON</span>
              <button
                type="button"
                onClick={handleCopy}
                className="vk-link-subtle"
                style={
                  copied ? { color: "var(--vk-status-success)" } : undefined
                }
              >
                {copied ? (
                  <>
                    <Check size={13} strokeWidth={1.5} aria-hidden="true" />
                    <span>已复制</span>
                  </>
                ) : (
                  <>
                    <Copy size={13} strokeWidth={1.5} aria-hidden="true" />
                    <span>复制 JSON</span>
                  </>
                )}
              </button>
            </div>
            <pre
              className="max-h-72 overflow-auto border p-4 font-mono text-[13px] leading-[1.7] tracking-normal"
              style={{
                backgroundColor: "var(--vk-code-bg)",
                borderColor: "var(--vk-border-default)",
                color: "var(--vk-text-primary)",
                borderRadius: "var(--vk-radius-none)",
              }}
            >
              {rawJson}
            </pre>
          </div>
        </div>

        {/* Footer buttonless actions */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 border-t"
          style={{
            borderColor: "var(--vk-border-default)",
            backgroundColor: "var(--vk-bg-surface)",
            padding: "var(--vk-space-s) var(--vk-space-m)",
          }}
        >
          <span
            className="vk-meta-label"
            style={applied ? { color: "var(--vk-status-success)" } : undefined}
          >
            {applied
              ? "已触发 onApplyPreset 预设回传事件。"
              : "将标准参数对象传递给宿主调色引擎。"}
          </span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={onClose} className="vk-link-subtle">
              关闭
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="vk-link vk-link-accent"
              style={
                applied ? { color: "var(--vk-status-success)" } : undefined
              }
            >
              {applied ? (
                <>
                  <Check size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>已应用预设</span>
                </>
              ) : (
                <>
                  <span>应用预设</span>
                  <ArrowRight size={14} strokeWidth={1.35} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
