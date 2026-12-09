import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  Plus,
  Scissors,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import type { Locale } from "@/config/modules";
import {
  loadIngestMetaPrompt,
  PROMPTS_CONTENT_DIR,
  type IngestMetaPrompt,
} from "@/core/content-loader";
import { useToolEnvironment } from "@/core/tool-environment";
import { t } from "@/i18n";
import { copyPlainText } from "@/lib/clipboard";
import {
  canSplitByRule,
  compileIngestPrompt,
  splitPromptByRule,
  type IngestPromptEntry,
  type IngestSourceMeta,
} from "@tools/shared/ai-compiler/ingest-compiler";

interface IngestDrawerProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

interface InlineFeedback {
  tone: "ok" | "error";
  text: string;
}

const ACCEPTED_EXT = /\.(txt|md)$/i;
const ACCEPTED_MIME = new Set(["text/plain", "text/markdown"]);

let entrySeq = 0;
function nextEntryId(): string {
  entrySeq += 1;
  return `ingest-entry-${entrySeq}`;
}

function emptySource(): IngestSourceMeta {
  return { platform: "", author: "", url: "", note: "" };
}

function createEmptyEntry(): IngestPromptEntry {
  return {
    id: nextEntryId(),
    text: "",
    source: emptySource(),
  };
}

function countFilledSource(source: IngestSourceMeta): number {
  let n = 0;
  if (source.platform.trim()) n += 1;
  if (source.author.trim()) n += 1;
  if (source.url.trim()) n += 1;
  if (source.note.trim()) n += 1;
  return n;
}

function isEntryEmpty(entry: IngestPromptEntry): boolean {
  return (
    !entry.text.trim() &&
    !entry.filename &&
    countFilledSource(entry.source) === 0
  );
}

function isSupportedTextFile(file: File): boolean {
  return ACCEPTED_EXT.test(file.name) || ACCEPTED_MIME.has(file.type);
}

export function IngestDrawer({ open, locale, onClose }: IngestDrawerProps) {
  const { hostMode } = useToolEnvironment();
  const [metaPrompt, setMetaPrompt] = useState<IngestMetaPrompt | null>(null);
  const [entries, setEntries] = useState<IngestPromptEntry[]>(() => [
    createEmptyEntry(),
  ]);
  const [expandedSourceIds, setExpandedSourceIds] = useState<
    Record<string, boolean>
  >({});
  const [previewExpanded, setPreviewExpanded] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<InlineFeedback | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    loadIngestMetaPrompt().then((result) => {
      if (active) setMetaPrompt(result);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const compiled = useMemo(() => {
    if (!metaPrompt) return null;
    return compileIngestPrompt(metaPrompt.text, entries);
  }, [metaPrompt, entries]);

  const hasAnyInput = useMemo(
    () => entries.length > 1 || !isEntryEmpty(entries[0]),
    [entries],
  );

  if (!open) return null;

  const updateEntryText = (id: string, text: string) => {
    setEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text } : item)),
    );
  };

  const updateEntrySource = (
    id: string,
    field: keyof IngestSourceMeta,
    value: string,
  ) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, source: { ...item.source, [field]: value } }
          : item,
      ),
    );
  };

  const toggleSourceExpanded = (id: string) => {
    setExpandedSourceIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddEntry = () => {
    setEntries((prev) => [...prev, createEmptyEntry()]);
    setInlineNotice(null);
  };

  const handleClearEntry = (id: string) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, text: "", filename: undefined, source: emptySource() }
          : item,
      ),
    );
    setInlineNotice(null);
  };

  const handleRemoveEntry = (id: string) => {
    setEntries((prev) => {
      const next = prev.filter((item) => item.id !== id);
      return next.length > 0 ? next : [createEmptyEntry()];
    });
    setExpandedSourceIds((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setInlineNotice(null);
  };

  const handleSplitEntry = (id: string) => {
    const target = entries.find((item) => item.id === id);
    if (!target) return;
    const parts = splitPromptByRule(target.text);
    if (parts.length < 2) return;

    const replacement: IngestPromptEntry[] = parts.map((part, idx) => ({
      id: idx === 0 ? target.id : nextEntryId(),
      text: part,
      filename: target.filename
        ? `${target.filename} #${idx + 1}`
        : undefined,
      source: { ...target.source },
    }));

    setEntries((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx < 0) return prev;
      return [
        ...prev.slice(0, idx),
        ...replacement,
        ...prev.slice(idx + 1),
      ];
    });
    setInlineNotice({
      tone: "ok",
      text: t(locale, "ps.ingest.splitDone", { count: parts.length }),
    });
  };

  const handleClearAll = () => {
    setEntries([createEmptyEntry()]);
    setExpandedSourceIds({});
    setInlineNotice(null);
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const unsupported: string[] = [];
    const supported: File[] = [];
    for (const file of files) {
      if (isSupportedTextFile(file)) {
        supported.push(file);
      } else {
        unsupported.push(file.name);
      }
    }

    const settled = await Promise.allSettled(
      supported.map(async (file) => ({
        name: file.name,
        text: await file.text(),
      })),
    );

    const failedNames: string[] = [];
    const emptyNames: string[] = [];
    const loadedEntries: IngestPromptEntry[] = [];

    settled.forEach((result, index) => {
      const fileName = supported[index]?.name ?? "unknown";
      if (result.status === "rejected") {
        failedNames.push(fileName);
        return;
      }
      const trimmed = result.value.text.trim();
      if (!trimmed) {
        emptyNames.push(result.value.name);
        return;
      }
      loadedEntries.push({
        id: nextEntryId(),
        text: trimmed,
        filename: result.value.name,
        source: emptySource(),
      });
    });

    if (loadedEntries.length > 0) {
      setEntries((prev) => {
        if (prev.length === 1 && isEntryEmpty(prev[0])) {
          return loadedEntries;
        }
        return [...prev, ...loadedEntries];
      });
    }

    const errors: string[] = [];
    if (unsupported.length > 0) {
      errors.push(
        t(locale, "ps.ingest.fileErrorUnsupported", {
          names: unsupported.join(", "),
        }),
      );
    }
    if (failedNames.length > 0) {
      errors.push(
        t(locale, "ps.ingest.fileErrorRead", {
          names: failedNames.join(", "),
        }),
      );
    }
    if (emptyNames.length > 0) {
      errors.push(
        t(locale, "ps.ingest.fileErrorEmpty", {
          names: emptyNames.join(", "),
        }),
      );
    }

    if (errors.length > 0) {
      const prefix =
        loadedEntries.length > 0
          ? `${t(locale, "ps.ingest.fileLoaded", { count: loadedEntries.length })}. `
          : "";
      setInlineNotice({ tone: "error", text: `${prefix}${errors.join(" ")}` });
    } else if (loadedEntries.length > 0) {
      setInlineNotice({
        tone: "ok",
        text: t(locale, "ps.ingest.fileLoaded", {
          count: loadedEntries.length,
        }),
      });
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { files } = event.target;
    if (files && files.length > 0) {
      void ingestFiles(files);
    }
    event.target.value = "";
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      void ingestFiles(event.dataTransfer.files);
    }
  };

  const handleCopy = async () => {
    if (!compiled) return;
    const ok = await copyPlainText(compiled.text);
    setCopyState(ok ? "copied" : "failed");
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      copyTimerRef.current = null;
    }, 2400);
  };

  const readyLabel = !compiled
    ? t(locale, "ps.ingest.loading")
    : compiled.mode === "batch"
      ? t(locale, "ps.ingest.readyBatch", { count: compiled.validCount })
      : compiled.mode === "single"
        ? t(locale, "ps.ingest.readyOne")
        : t(locale, "ps.ingest.readyZero");

  const primaryCopyLabel =
    copyState === "copied"
      ? t(locale, "ps.ingest.copied")
      : !compiled || compiled.mode === "empty"
        ? t(locale, "ps.ingest.copy")
        : compiled.mode === "batch"
          ? t(locale, "ps.ingest.copyBatch", { count: compiled.validCount })
          : t(locale, "ps.ingest.copyReady");

  return (
    <DialogShell
      open={open}
      ariaLabel={t(locale, "ps.ingest.title")}
      variant="drawer"
      embedded={hostMode === "embedded"}
      onClose={onClose}
    >
      <div className="vk-ps-drawer">
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 border-b pb-4"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <div className="min-w-0">
            <p className="vk-eyebrow">{t(locale, "ps.eyebrow")}</p>
            <h2 className="vk-title-md mt-1.5">
              {t(locale, "ps.ingest.title")}
            </h2>
            <p className="vk-deck mt-2">{t(locale, "ps.ingest.deck")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="vk-utility-icon-btn vk-icon-touch shrink-0"
            aria-label={t(locale, "ps.ingest.close")}
          >
            <X size={16} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        {/* Raw Prompts Input & Batch Loader */}
        <section
          className="vk-ps-ingest-dropzone"
          data-dragging={isDragging ? "true" : "false"}
          aria-label={t(locale, "ps.ingest.rawSection")}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="vk-ps-ingest-toolbar">
            <span className="vk-eyebrow">
              {t(locale, "ps.ingest.rawSection")}
            </span>
            <div className="vk-ps-ingest-actions">
              <button
                type="button"
                onClick={handleAddEntry}
                className="vk-ps-ingest-btn-sm"
              >
                <Plus size={12} strokeWidth={1.8} aria-hidden="true" />
                <span>{t(locale, "ps.ingest.addPrompt")}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="vk-ps-ingest-btn-sm"
              >
                <Upload size={12} strokeWidth={1.8} aria-hidden="true" />
                <span>{t(locale, "ps.ingest.loadFiles")}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".txt,.md,text/plain,text/markdown"
                onChange={handleFileChange}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              />
            </div>
          </div>

          <p className="vk-meta">
            {isDragging
              ? t(locale, "ps.ingest.dropActive")
              : t(locale, "ps.ingest.dropHint")}
          </p>

          {inlineNotice && (
            <p
              role="status"
              aria-live="polite"
              className="vk-meta"
              style={{
                color:
                  inlineNotice.tone === "error"
                    ? "var(--vk-status-danger)"
                    : "var(--vk-status-success)",
              }}
            >
              {inlineNotice.text}
            </p>
          )}

          <div className="vk-ps-ingest-list">
            {entries.map((entry, index) => {
              const num = String(index + 1).padStart(2, "0");
              const showNumber = entries.length > 1;
              const splittable = canSplitByRule(entry.text);
              const filledSourceCount = countFilledSource(entry.source);
              const sourceExpanded = Boolean(expandedSourceIds[entry.id]);
              const entryDirty = !isEntryEmpty(entry);

              return (
                <div key={entry.id} className="vk-ps-ingest-card">
                  {(showNumber ||
                    entry.filename ||
                    splittable ||
                    entryDirty) && (
                    <div className="vk-ps-ingest-card-head">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {showNumber && (
                          <span className="vk-ps-ingest-badge">#{num}</span>
                        )}
                        {entry.filename && (
                          <span className="vk-ps-ingest-file-tag">
                            <FileText
                              size={11}
                              strokeWidth={1.7}
                              aria-hidden="true"
                            />
                            <span>{entry.filename}</span>
                          </span>
                        )}
                      </div>
                      <div className="vk-ps-ingest-card-tools">
                        {splittable && (
                          <button
                            type="button"
                            onClick={() => handleSplitEntry(entry.id)}
                            className="vk-ps-ingest-btn-sm"
                          >
                            <Scissors
                              size={11}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>{t(locale, "ps.ingest.splitByRule")}</span>
                          </button>
                        )}
                        {entryDirty && (
                          <button
                            type="button"
                            onClick={() => handleClearEntry(entry.id)}
                            className="vk-ps-ingest-link-btn"
                            aria-label={t(locale, "ps.ingest.clearEntryLabel", {
                              num,
                            })}
                          >
                            {t(locale, "ps.ingest.clearEntry")}
                          </button>
                        )}
                        {entries.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveEntry(entry.id)}
                            className="vk-ps-ingest-link-btn"
                            aria-label={t(
                              locale,
                              "ps.ingest.removeEntryLabel",
                              { num },
                            )}
                          >
                            <Trash2
                              size={11}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>{t(locale, "ps.ingest.removeEntry")}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <textarea
                    value={entry.text}
                    onChange={(e) => updateEntryText(entry.id, e.target.value)}
                    placeholder={t(locale, "ps.ingest.entryPlaceholder")}
                    aria-label={t(locale, "ps.ingest.entryLabel", { num })}
                    rows={3}
                    className="vk-ps-input vk-ps-ingest-textarea"
                  />

                  <button
                    type="button"
                    onClick={() => toggleSourceExpanded(entry.id)}
                    aria-expanded={sourceExpanded}
                    className="vk-ps-ingest-source-toggle"
                  >
                    {sourceExpanded ? (
                      <ChevronDown
                        size={12}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        size={12}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    <span>{t(locale, "ps.ingest.sourceToggle")}</span>
                    {filledSourceCount > 0 && (
                      <span className="font-mono">
                        ·{" "}
                        {t(locale, "ps.ingest.sourceFilled", {
                          count: filledSourceCount,
                        })}
                      </span>
                    )}
                  </button>

                  {sourceExpanded && (
                    <div className="vk-ps-ingest-source-grid">
                      <label className="vk-ps-ingest-source-field">
                        <span className="vk-ps-ingest-source-label">
                          {t(locale, "ps.ingest.sourcePlatform")}
                        </span>
                        <input
                          type="text"
                          value={entry.source.platform}
                          onChange={(e) =>
                            updateEntrySource(
                              entry.id,
                              "platform",
                              e.target.value,
                            )
                          }
                          placeholder={t(locale, "ps.ingest.sourcePlatformPh")}
                          className="vk-ps-input"
                        />
                      </label>
                      <label className="vk-ps-ingest-source-field">
                        <span className="vk-ps-ingest-source-label">
                          {t(locale, "ps.ingest.sourceAuthor")}
                        </span>
                        <input
                          type="text"
                          value={entry.source.author}
                          onChange={(e) =>
                            updateEntrySource(
                              entry.id,
                              "author",
                              e.target.value,
                            )
                          }
                          placeholder={t(locale, "ps.ingest.sourceAuthorPh")}
                          className="vk-ps-input"
                        />
                      </label>
                      <label className="vk-ps-ingest-source-field">
                        <span className="vk-ps-ingest-source-label">
                          {t(locale, "ps.ingest.sourceUrl")}
                        </span>
                        <input
                          type="url"
                          value={entry.source.url}
                          onChange={(e) =>
                            updateEntrySource(entry.id, "url", e.target.value)
                          }
                          placeholder={t(locale, "ps.ingest.sourceUrlPh")}
                          className="vk-ps-input"
                        />
                      </label>
                      <label className="vk-ps-ingest-source-field">
                        <span className="vk-ps-ingest-source-label">
                          {t(locale, "ps.ingest.sourceNote")}
                        </span>
                        <input
                          type="text"
                          value={entry.source.note}
                          onChange={(e) =>
                            updateEntrySource(entry.id, "note", e.target.value)
                          }
                          placeholder={t(locale, "ps.ingest.sourceNotePh")}
                          className="vk-ps-input"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Stats Strip */}
        <div className="vk-ps-ingest-stats-bar">
          <span className="vk-ps-ingest-stats-ready">{readyLabel}</span>
          {compiled && (
            <div className="flex flex-wrap items-center gap-3">
              <span>
                {t(locale, "ps.chars", { count: compiled.stats.chars })}
              </span>
              <span>
                {t(locale, "ps.tokens", {
                  count: compiled.stats.estimatedTokens,
                })}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!compiled}
            className="vk-ps-primary"
          >
            {copyState === "copied" ? (
              <Check size={13} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{primaryCopyLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            disabled={!hasAnyInput}
            className="vk-action-btn"
          >
            {t(locale, "ps.ingest.clearAll")}
          </button>
        </div>

        {/* Accessible Copy Status Feedback */}
        <div role="status" aria-live="polite" className="min-h-0">
          {copyState === "copied" && (
            <p
              className="vk-meta"
              style={{ color: "var(--vk-status-success)" }}
            >
              {t(locale, "ps.ingest.copied")}
            </p>
          )}
          {copyState === "failed" && (
            <p className="vk-meta" style={{ color: "var(--vk-status-danger)" }}>
              {t(locale, "ps.copyFailed")}
            </p>
          )}
        </div>

        {/* Compiled Instruction Preview */}
        <section
          className="vk-ps-ingest-preview-wrap"
          aria-label={t(locale, "ps.ingest.previewHeading")}
        >
          <div className="vk-ps-ingest-preview-head">
            <span className="vk-eyebrow">
              {t(locale, "ps.ingest.previewHeading")}
            </span>
            <button
              type="button"
              onClick={() => setPreviewExpanded((prev) => !prev)}
              aria-expanded={previewExpanded}
              className="vk-ps-ingest-btn-sm"
            >
              {previewExpanded ? (
                <ChevronDown size={12} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronRight
                  size={12}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span>
                {previewExpanded
                  ? t(locale, "ps.ingest.previewCollapse")
                  : t(locale, "ps.ingest.previewExpand")}
              </span>
            </button>
          </div>

          {compiled?.mode === "empty" && (
            <p className="vk-meta">{t(locale, "ps.ingest.emptyPreviewHint")}</p>
          )}

          {previewExpanded && (
            <pre className="vk-ps-code">
              {compiled ? compiled.text : t(locale, "ps.ingest.loading")}
            </pre>
          )}

          {metaPrompt && (
            <span className="vk-meta font-mono">
              {metaPrompt.origin === "builtin"
                ? t(locale, "ps.ingest.builtin")
                : t(locale, "ps.ingest.sourceDoc")}
            </span>
          )}
        </section>

        {/* Target Path & Workflow Steps */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border px-3 py-2"
          style={{
            backgroundColor: "var(--vk-bg-featured)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <span className="vk-eyebrow">{t(locale, "ps.ingest.path")}</span>
          <code className="vk-inline-code">{PROMPTS_CONTENT_DIR}</code>
        </div>

        <ol className="vk-ps-steps vk-deck">
          <li>{t(locale, "ps.ingest.step1")}</li>
          <li>{t(locale, "ps.ingest.step2")}</li>
          <li>{t(locale, "ps.ingest.step3")}</li>
        </ol>
      </div>
    </DialogShell>
  );
}
