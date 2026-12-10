import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import type { CompileResult } from "@tools/shared/ai-compiler/template-engine";
import type { PromptVariable } from "@tools/types";

interface LivePreviewProps {
  promptId: string;
  variables: readonly PromptVariable[];
  compiled: CompileResult | null;
  originalPrompt?: string | null;
  originalLang?: string;
  loading: boolean;
  error: string | null;
  locale: Locale;
  onRetry: () => void;
  onFocusField: (key: string) => void;
}

async function copyPlainText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy selection copy
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function LivePreview({
  promptId,
  variables,
  compiled,
  originalPrompt,
  originalLang,
  loading,
  error,
  locale,
  onRetry,
  onFocusField,
}: LivePreviewProps) {
  const [showChanges, setShowChanges] = useState(true);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const [origOpen, setOrigOpen] = useState(false);
  const [origCopyState, setOrigCopyState] = useState<
    "idle" | "copied" | "failed"
  >("idle");
  const copyTimerRef = useRef<number | null>(null);
  const origCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOrigOpen(false);
    setOrigCopyState("idle");
  }, [promptId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (origCopyTimerRef.current !== null) {
        window.clearTimeout(origCopyTimerRef.current);
      }
    };
  }, []);

  const handleCopyOriginal = async () => {
    if (!originalPrompt) return;
    const ok = await copyPlainText(originalPrompt);
    setOrigCopyState(ok ? "copied" : "failed");
    if (origCopyTimerRef.current !== null) {
      window.clearTimeout(origCopyTimerRef.current);
    }
    origCopyTimerRef.current = window.setTimeout(() => {
      setOrigCopyState("idle");
      origCopyTimerRef.current = null;
    }, 2200);
  };

  const origLangLabel = originalLang
    ? tDynamic(locale, `ps.lang.${originalLang}`, originalLang.toUpperCase())
    : null;

  const labelByKey = new Map(variables.map((v) => [v.key, v.label]));

  const handleCopy = async () => {
    if (!compiled) return;
    const ok = await copyPlainText(compiled.plainText);
    setCopyState(ok ? "copied" : "failed");
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      copyTimerRef.current = null;
    }, 2200);
  };

  const handleDownload = () => {
    if (!compiled || typeof document === "undefined") return;
    const blob = new Blob([`${compiled.plainText}\n`], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${promptId.toLowerCase()}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="vk-ps-preview-sticky flex flex-col gap-3">
      <div className="vk-ps-pane-head">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h3 className="vk-eyebrow">{t(locale, "ps.preview")}</h3>
          {compiled && (
            <div className="vk-ps-stats">
              <span>
                {t(locale, "ps.modifiedCount", {
                  count: compiled.modifiedCount,
                })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(locale, "ps.chars", { count: compiled.stats.chars })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(locale, "ps.tokens", {
                  count: compiled.stats.estimatedTokens,
                })}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowChanges((prev) => !prev)}
          data-active={showChanges ? "true" : "false"}
          className="vk-tag-rule"
          aria-pressed={showChanges}
        >
          {showChanges ? (
            <Eye size={12} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <EyeOff size={12} strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>{t(locale, "ps.highlight")}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          disabled={!compiled || loading}
          className="vk-ps-primary"
        >
          {copyState === "copied" ? (
            <Check size={13} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            {copyState === "copied"
              ? t(locale, "ps.copied")
              : t(locale, "ps.copy")}
          </span>
        </button>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!compiled || loading}
          className="vk-action-btn"
        >
          <Download size={13} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "ps.download")}</span>
        </button>

        {copyState === "failed" && (
          <span
            role="status"
            className="vk-ps-status"
            style={{ color: "var(--vk-status-danger)" }}
          >
            {t(locale, "ps.copyFailed")}
          </span>
        )}
      </div>

      {loading && (
        <div
          className="flex min-h-[320px] flex-col gap-3 border p-5"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
          aria-busy="true"
        >
          <span className="vk-eyebrow">{t(locale, "ps.loadingBody")}</span>
          <div
            className="h-3 w-4/5"
            style={{ backgroundColor: "var(--vk-bg-featured)" }}
          />
          <div
            className="h-3 w-full"
            style={{ backgroundColor: "var(--vk-bg-featured)" }}
          />
          <div
            className="h-3 w-2/3"
            style={{ backgroundColor: "var(--vk-bg-featured)" }}
          />
        </div>
      )}

      {!loading && error && (
        <div
          className="flex flex-col items-start gap-3 border p-4"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-strong)",
          }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle
              size={14}
              strokeWidth={1.6}
              style={{ color: "var(--vk-status-danger)" }}
              aria-hidden="true"
            />
            <span className="vk-ui-label">
              {t(locale, "ps.loadError", { message: error })}
            </span>
          </div>
          <button type="button" onClick={onRetry} className="vk-action-btn">
            <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "ps.retry")}</span>
          </button>
        </div>
      )}

      {!loading && !error && compiled && (
        <>
          {compiled.unresolvedKeys.length > 0 && (
            <div
              className="vk-ps-status border px-3 py-2"
              style={{
                borderColor: "var(--vk-border-default)",
                backgroundColor: "var(--vk-bg-featured)",
                color: "var(--vk-status-warning)",
              }}
            >
              <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>
                {t(locale, "ps.unresolved", {
                  keys: compiled.unresolvedKeys.join(", "),
                })}
              </span>
            </div>
          )}

          <div
            className="vk-ps-preview"
            data-highlight={showChanges ? "true" : "false"}
            aria-label={t(locale, "ps.preview")}
          >
            {compiled.segments.map((segment, index) => {
              if (segment.type === "text") {
                return <span key={index}>{segment.content}</span>;
              }
              const key = segment.key ?? "";
              const label = labelByKey.get(key) ?? key;
              if (!segment.content && !segment.isUnresolved) {
                return null;
              }
              return (
                <span
                  key={`${key}-${index}`}
                  role={
                    showChanges && !segment.isUnresolved ? "button" : undefined
                  }
                  tabIndex={
                    showChanges && !segment.isUnresolved ? 0 : undefined
                  }
                  title={
                    !segment.isUnresolved
                      ? t(locale, "ps.jumpToField", { label })
                      : undefined
                  }
                  data-modified={segment.isModified ? "true" : "false"}
                  data-unresolved={segment.isUnresolved ? "true" : undefined}
                  className="vk-ps-slot"
                  onClick={() => {
                    if (showChanges && !segment.isUnresolved && key) {
                      onFocusField(key);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (
                      showChanges &&
                      !segment.isUnresolved &&
                      key &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault();
                      onFocusField(key);
                    }
                  }}
                >
                  {segment.content}
                </span>
              );
            })}
          </div>

          {originalPrompt && (
            <div className="vk-ps-orig-box">
              <div className="vk-ps-orig-head">
                <button
                  type="button"
                  onClick={() => setOrigOpen((prev) => !prev)}
                  aria-expanded={origOpen}
                  className="vk-ps-orig-toggle"
                >
                  {origOpen ? (
                    <ChevronDown
                      size={13}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      size={13}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {origLangLabel
                      ? t(locale, "ps.orig.toggleWithLang", {
                          lang: origLangLabel,
                        })
                      : t(locale, "ps.orig.toggle")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyOriginal}
                  className="vk-ps-ingest-btn-sm shrink-0"
                >
                  {origCopyState === "copied" ? (
                    <Check size={11} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Copy size={11} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>
                    {origCopyState === "copied"
                      ? t(locale, "ps.orig.copied")
                      : t(locale, "ps.orig.copy")}
                  </span>
                </button>
              </div>

              {origOpen && (
                <div className="vk-ps-orig-body">
                  <p className="vk-meta">{t(locale, "ps.orig.note")}</p>
                  <pre className="vk-ps-orig-text">{originalPrompt}</pre>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
