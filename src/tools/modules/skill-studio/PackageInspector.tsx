import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FolderOpen,
  RotateCcw,
} from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import { copyPlainText } from "@/lib/clipboard";
import type { LintSkillResult } from "@tools/shared/ai-compiler/linter-token";
import {
  buildSkillZip,
  exportAsIdeRules,
  exportAsSystemPrompt,
  type SkillPackageFile,
} from "@tools/shared/ai-compiler/skill-packager";
import type { CompileResult } from "@tools/shared/ai-compiler/template-engine";
import type { PromptVariable } from "@tools/types";

interface FailedAssetItem {
  path: string;
  message: string;
}

interface PackageInspectorProps {
  skillName: string;
  files: readonly SkillPackageFile[];
  compiledSkillMd: string;
  compiledBodyResult: CompileResult | null;
  frontmatterHeader: string;
  variables: readonly PromptVariable[];
  lint: LintSkillResult;
  loading: boolean;
  failedAssets?: readonly FailedAssetItem[];
  onRetryAssets?: () => void;
  locale: Locale;
  onFocusField: (key: string) => void;
}

export function PackageInspector({
  skillName,
  files,
  compiledSkillMd,
  compiledBodyResult,
  frontmatterHeader,
  variables,
  lint,
  loading,
  failedAssets = [],
  onRetryAssets,
  locale,
  onFocusField,
}: PackageInspectorProps) {
  const [selectedPath, setSelectedPath] = useState("SKILL.md");
  const [showChanges, setShowChanges] = useState(true);
  const [lintExpanded, setLintExpanded] = useState(true);
  const [packaging, setPackaging] = useState(false);
  const [copyKind, setCopyKind] = useState<"idle" | "system" | "ide">("idle");
  const [actionNotice, setActionNotice] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const timerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedPath("SKILL.md");
  }, [skillName]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = (tone: "ok" | "error", text: string) => {
    setActionNotice({ tone, text });
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setActionNotice(null);
      noticeTimerRef.current = null;
    }, 3200);
  };

  const hasAssetErrors = failedAssets.length > 0;
  const exportBlocked = loading || hasAssetErrors;

  const activeFile =
    files.find((f) => f.path === selectedPath) ?? files[0] ?? null;

  const mountedRefs = files.filter((f) => f.path.startsWith("references/"));
  const tokenByPath = new Map(
    lint.fileStats.map((stat) => [stat.path, stat.estimatedTokens]),
  );
  const labelByKey = new Map(variables.map((v) => [v.key, v.label]));
  const totalIssues = lint.errors.length + lint.warnings.length;

  const triggerCopied = (kind: "system" | "ide") => {
    setCopyKind(kind);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopyKind("idle");
      timerRef.current = null;
    }, 2200);
  };

  const handleDownloadZip = async () => {
    if (exportBlocked || files.length === 0 || packaging) return;
    setPackaging(true);
    try {
      const filename = `${skillName || "custom-skill"}.zip`;
      const blob = await buildSkillZip(skillName, files);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotice("ok", t(locale, "ss.zipDownloaded", { filename }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      showNotice("error", t(locale, "ss.zipFailed", { message }));
    } finally {
      setPackaging(false);
    }
  };

  const handleCopySystemPrompt = async () => {
    if (exportBlocked || !compiledSkillMd) return;
    const output = exportAsSystemPrompt(compiledSkillMd, mountedRefs);
    if (await copyPlainText(output)) {
      triggerCopied("system");
      showNotice("ok", t(locale, "ss.copiedSystemPrompt"));
    } else {
      showNotice("error", t(locale, "ps.copyFailed"));
    }
  };

  const handleCopyIdeRules = async () => {
    if (exportBlocked || !compiledSkillMd) return;
    const output = exportAsIdeRules(compiledSkillMd, mountedRefs, skillName);
    if (await copyPlainText(output)) {
      triggerCopied("ide");
      showNotice("ok", t(locale, "ss.copiedIdeRules"));
    } else {
      showNotice("error", t(locale, "ps.copyFailed"));
    }
  };

  return (
    <div className="vk-ps-preview-sticky flex flex-col gap-3">
      {/* Build summary & lint toggle */}
      <div className="vk-ps-pane-head">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h3 className="vk-eyebrow">{t(locale, "ss.buildSummary")}</h3>
          <div className="vk-ps-stats">
            <span>
              {t(locale, "ss.filesCount", { count: lint.totalFiles })}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t(locale, "ss.totalTokens", { count: lint.totalTokens })}
            </span>
          </div>
        </div>

        {totalIssues > 0 ? (
          <button
            type="button"
            onClick={() => setLintExpanded((prev) => !prev)}
            data-active="true"
            className="vk-tag-rule"
            aria-expanded={lintExpanded}
          >
            <AlertTriangle size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>
              {t(locale, "ss.lintIssues", {
                errors: lint.errors.length,
                warnings: lint.warnings.length,
              })}
            </span>
            {lintExpanded ? (
              <ChevronUp size={12} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <ChevronDown size={12} strokeWidth={1.6} aria-hidden="true" />
            )}
          </button>
        ) : (
          <span className="vk-ps-chip font-mono">
            <Check size={12} strokeWidth={1.75} aria-hidden="true" />
            <span className="ml-1">{t(locale, "ss.lintClean")}</span>
          </span>
        )}
      </div>

      {/* 3 One-Click Delivery Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={exportBlocked || files.length === 0 || packaging}
          className="vk-ps-primary"
        >
          <Download size={13} strokeWidth={1.75} aria-hidden="true" />
          <span>
            {packaging
              ? t(locale, "ss.downloading")
              : t(locale, "ss.downloadZip")}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopySystemPrompt}
          disabled={exportBlocked || !compiledSkillMd}
          className="vk-action-btn"
        >
          {copyKind === "system" ? (
            <Check size={13} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Copy size={13} strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>
            {copyKind === "system"
              ? t(locale, "ss.copiedSystemPrompt")
              : t(locale, "ss.copySystemPrompt")}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopyIdeRules}
          disabled={exportBlocked || !compiledSkillMd}
          className="vk-action-btn"
        >
          {copyKind === "ide" ? (
            <Check size={13} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Copy size={13} strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>
            {copyKind === "ide"
              ? t(locale, "ss.copiedIdeRules")
              : t(locale, "ss.copyIdeRules")}
          </span>
        </button>
      </div>

      {/* Inline Delivery Status Notice */}
      {actionNotice && (
        <div
          role="status"
          aria-live="polite"
          className="vk-ps-status"
          style={{
            color:
              actionNotice.tone === "error"
                ? "var(--vk-status-danger)"
                : "var(--vk-status-success)",
          }}
        >
          {actionNotice.tone === "error" ? (
            <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Check size={13} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{actionNotice.text}</span>
        </div>
      )}

      {/* Asset Fetch Failure Banner with Retry */}
      {hasAssetErrors && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border p-3"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-status-danger)",
          }}
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertTriangle
              size={14}
              strokeWidth={1.6}
              className="mt-0.5 shrink-0"
              style={{ color: "var(--vk-status-danger)" }}
              aria-hidden="true"
            />
            <span
              className="vk-meta"
              style={{ color: "var(--vk-status-danger)" }}
            >
              {t(locale, "ss.assetLoadError", {
                count: failedAssets.length,
                paths: failedAssets.map((a) => a.path).join(", "),
              })}
            </span>
          </div>
          {onRetryAssets && (
            <button
              type="button"
              onClick={onRetryAssets}
              className="vk-action-btn shrink-0"
            >
              <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "ss.retryAssets")}</span>
            </button>
          )}
        </div>
      )}

      {/* Expandable Linter Details */}
      {lintExpanded && totalIssues > 0 && (
        <div className="vk-ss-lint-list" role="status" aria-live="polite">
          {[...lint.errors, ...lint.warnings].map((issue, idx) => {
            const msg = tDynamic(locale, issue.messageKey, issue.code);
            const interpolated = issue.params
              ? msg.replace(/\{(\w+)\}/g, (m, k: string) =>
                  k in issue.params! ? String(issue.params![k]) : m,
                )
              : msg;
            return (
              <div
                key={`${issue.code}-${idx}`}
                className="vk-ss-lint-item"
                data-severity={issue.severity}
              >
                <AlertTriangle
                  size={13}
                  strokeWidth={1.6}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{interpolated}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Virtual Directory Tree */}
      <div className="vk-ss-tree">
        <div className="vk-ss-tree-head">
          <span
            className="flex items-center gap-1.5 font-mono text-[13px] font-bold normal-case"
            style={{ color: "var(--vk-text-primary)" }}
          >
            <FolderOpen size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>{skillName || "custom-skill"}/</span>
          </span>
          <span className="vk-meta font-mono">{t(locale, "ss.tree")}</span>
        </div>

        <div
          role="listbox"
          aria-label={t(locale, "ss.tree")}
          onKeyDown={(e) => {
            if (files.length === 0) return;
            const idx = files.findIndex((f) => f.path === activeFile?.path);
            let nextIdx = -1;
            if (e.key === "ArrowDown") {
              nextIdx = (idx + 1) % files.length;
            } else if (e.key === "ArrowUp") {
              nextIdx = (idx - 1 + files.length) % files.length;
            } else if (e.key === "Home") {
              nextIdx = 0;
            } else if (e.key === "End") {
              nextIdx = files.length - 1;
            }
            if (nextIdx >= 0) {
              e.preventDefault();
              setSelectedPath(files[nextIdx].path);
              const items =
                e.currentTarget.querySelectorAll<HTMLButtonElement>(
                  'button[role="option"]',
                );
              items[nextIdx]?.focus();
            }
          }}
        >
          {files.map((file) => {
            const isSelected = activeFile?.path === file.path;
            const isScript = file.path.startsWith("scripts/");
            const tokens = tokenByPath.get(file.path) ?? 0;
            return (
              <button
                key={file.path}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-active={isSelected ? "true" : "false"}
                onClick={() => setSelectedPath(file.path)}
                className="vk-ss-tree-item"
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  {isScript ? (
                    <FileCode2
                      size={13}
                      strokeWidth={1.6}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <FileText
                      size={13}
                      strokeWidth={1.6}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{file.path}</span>
                </span>
                <span className="vk-meta shrink-0 font-mono">
                  ~{tokens} tok
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active File Preview */}
      {loading ? (
        <div
          className="border p-5"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <span className="vk-eyebrow">{t(locale, "ss.loadingAssets")}</span>
        </div>
      ) : activeFile?.path === "SKILL.md" && compiledBodyResult ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="vk-ps-key">SKILL.md</span>
            {variables.length > 0 && (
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
            )}
          </div>

          <div
            className="vk-ss-skill-preview"
            data-highlight={showChanges ? "true" : "false"}
          >
            {frontmatterHeader && (
              <span className="vk-meta block font-mono">
                {frontmatterHeader}
                {"\n\n"}
              </span>
            )}
            {compiledBodyResult.segments.map((segment, index) => {
              if (segment.type === "text") {
                return <span key={index}>{segment.content}</span>;
              }
              const key = segment.key ?? "";
              const label = labelByKey.get(key) ?? key;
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
        </div>
      ) : activeFile ? (
        <div className="flex flex-col gap-2">
          <span className="vk-ps-key">{activeFile.path}</span>
          <pre className="vk-ss-file-code">{activeFile.content}</pre>
        </div>
      ) : null}
    </div>
  );
}
