import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  FilePlus2,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import {
  getPromptList,
  getStyleSourceDocs,
  loadPromptMarkdown,
} from "@/core/content-loader";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import {
  compileTemplate,
  extractTemplateBody,
  getDefaultValues,
  joinTags,
  normalizeValue,
  type TemplateValue,
  type TemplateValues,
} from "@tools/shared/ai-compiler/template-engine";
import type { ToolViewProps } from "@tools/types";
import type { ContentDocItem, ContentPromptItem } from "@/types/content";
import { IngestDrawer } from "./IngestDrawer";
import { KnowledgeInjector } from "./KnowledgeInjector";
import { LivePreview } from "./LivePreview";
import { SourceAttribution } from "./SourceAttribution";
import { VariableForm } from "./VariableForm";
import {
  deleteVariant,
  listVariants,
  saveVariant,
  type PromptVariant,
} from "./variants";

export default function PromptStudioView({
  mode,
  context,
  onNavigateDoc,
}: ToolViewProps) {
  const { index, locale, assetBaseUrl } = useToolEnvironment();

  const prompts = useMemo(() => getPromptList(index), [index]);
  const styleDocs = useMemo(() => getStyleSourceDocs(index), [index]);

  const [selectedPromptId, setSelectedPromptId] = useState<string>(
    () => prompts[0]?.id ?? "",
  );
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryCategory, setLibraryCategory] = useState("ALL");

  const [rawMarkdown, setRawMarkdown] = useState<string | null>(null);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [values, setValues] = useState<TemplateValues>({});
  const [variants, setVariants] = useState<PromptVariant[]>([]);
  const [variantName, setVariantName] = useState("");

  const [kbOpen, setKbOpen] = useState(false);
  const [kbTargetKey, setKbTargetKey] = useState("");
  const [ingestOpen, setIngestOpen] = useState(false);

  const [flashedKey, setFlashedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
    scope: "top" | "variants";
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fieldRefs = useRef<Map<string, HTMLElement>>(new Map());
  const flashTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback(
    (
      text: string,
      tone: "ok" | "error" = "ok",
      scope: "top" | "variants" = "top",
    ) => {
      setFeedback({ text, tone, scope });
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, 2800);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null)
        window.clearTimeout(flashTimerRef.current);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of prompts) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [prompts]);

  const filteredPrompts = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return prompts.filter((p) => {
      if (libraryCategory !== "ALL" && p.category !== libraryCategory) {
        return false;
      }
      if (!q) return true;
      return [p.id, p.title, p.summary, p.category, ...p.tags]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [libraryCategory, libraryQuery, prompts]);

  const activePrompt: ContentPromptItem | null = useMemo(() => {
    return (
      prompts.find((p) => p.id === selectedPromptId) ??
      filteredPrompts[0] ??
      prompts[0] ??
      null
    );
  }, [filteredPrompts, prompts, selectedPromptId]);

  useEffect(() => {
    if (activePrompt && activePrompt.id !== selectedPromptId) {
      setSelectedPromptId(activePrompt.id);
    }
  }, [activePrompt, selectedPromptId]);

  // Reset form values and load saved variants when switching prompts
  useEffect(() => {
    if (!activePrompt) {
      setValues({});
      setVariants([]);
      return;
    }
    setValues(getDefaultValues(activePrompt.variables));
    setVariants(listVariants(activePrompt.id));
    setVariantName("");
    const firstInjectable = activePrompt.variables.find(
      (v) => v.type === "text" || v.type === "tags",
    );
    setKbTargetKey(firstInjectable?.key ?? "");
  }, [activePrompt]);

  // Fetch prompt template body via assetBaseUrl-aware loader
  useEffect(() => {
    if (!activePrompt) {
      setRawMarkdown(null);
      setBodyError(null);
      setBodyLoading(false);
      return;
    }
    let cancelled = false;
    setBodyLoading(true);
    setBodyError(null);

    loadPromptMarkdown(activePrompt, assetBaseUrl)
      .then((text) => {
        if (!cancelled) {
          setRawMarkdown(text);
          setBodyLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRawMarkdown(null);
          setBodyError(err instanceof Error ? err.message : String(err));
          setBodyLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activePrompt, assetBaseUrl, reloadTick]);

  const templateBody = useMemo(
    () => (rawMarkdown ? extractTemplateBody(rawMarkdown) : ""),
    [rawMarkdown],
  );

  const compiled = useMemo(() => {
    if (!activePrompt || !rawMarkdown) return null;
    return compileTemplate(templateBody, activePrompt.variables, values);
  }, [activePrompt, rawMarkdown, templateBody, values]);

  const injectableVariables = useMemo(
    () =>
      activePrompt?.variables.filter(
        (v) => v.type === "text" || v.type === "tags",
      ) ?? [],
    [activePrompt],
  );

  const sourceDoc = useMemo(() => {
    if (!context?.sourceDocId || !index) return null;
    const idLower = context.sourceDocId.toLowerCase();
    return index.docs.find((d) => d.id.toLowerCase() === idLower) ?? null;
  }, [context?.sourceDocId, index]);

  const handleFieldChange = useCallback(
    (key: string, nextValue: TemplateValue) => {
      setValues((prev) => ({ ...prev, [key]: nextValue }));
    },
    [],
  );

  const handleResetField = useCallback(
    (key: string) => {
      if (!activePrompt) return;
      const defaults = getDefaultValues(activePrompt.variables);
      if (key in defaults) {
        setValues((prev) => ({ ...prev, [key]: defaults[key] }));
      }
    },
    [activePrompt],
  );

  const handleResetAll = useCallback(() => {
    if (!activePrompt) return;
    setValues(getDefaultValues(activePrompt.variables));
  }, [activePrompt]);

  const handleSaveVariant = useCallback(() => {
    if (!activePrompt) return;
    const name =
      variantName.trim() ||
      t(locale, "ps.variantDefaultName", { n: variants.length + 1 });
    const { variants: next, persisted } = saveVariant(
      activePrompt.id,
      name,
      values,
    );
    setVariants(next);
    if (!persisted) {
      showFeedback(t(locale, "ps.storageError"), "error", "variants");
      return;
    }
    setVariantName("");
    showFeedback(t(locale, "ps.variantSaved", { name }), "ok", "variants");
  }, [
    activePrompt,
    locale,
    showFeedback,
    values,
    variantName,
    variants.length,
  ]);

  const handleApplyVariant = useCallback(
    (variant: PromptVariant) => {
      if (!activePrompt) return;
      const hydrated: TemplateValues = {};
      for (const variable of activePrompt.variables) {
        hydrated[variable.key] = normalizeValue(
          variant.values[variable.key],
          variable,
        );
      }
      setValues(hydrated);
      setConfirmDeleteId(null);
      showFeedback(
        t(locale, "ps.variantApplied", { name: variant.name }),
        "ok",
        "variants",
      );
    },
    [activePrompt, locale, showFeedback],
  );

  const handleDeleteVariant = useCallback(
    (variant: PromptVariant) => {
      if (!activePrompt) return;
      if (confirmDeleteId !== variant.id) {
        setConfirmDeleteId(variant.id);
        if (confirmTimerRef.current !== null) {
          window.clearTimeout(confirmTimerRef.current);
        }
        confirmTimerRef.current = window.setTimeout(() => {
          setConfirmDeleteId(null);
          confirmTimerRef.current = null;
        }, 3200);
        return;
      }
      setConfirmDeleteId(null);
      const { variants: next, persisted } = deleteVariant(
        activePrompt.id,
        variant.id,
      );
      setVariants(next);
      if (!persisted) {
        showFeedback(t(locale, "ps.storageError"), "error", "variants");
        return;
      }
      showFeedback(
        t(locale, "ps.variantDeleted", { name: variant.name }),
        "ok",
        "variants",
      );
    },
    [activePrompt, confirmDeleteId, locale, showFeedback],
  );

  const registerFieldRef = useCallback(
    (key: string, el: HTMLElement | null) => {
      if (el) {
        fieldRefs.current.set(key, el);
      } else {
        fieldRefs.current.delete(key);
      }
    },
    [],
  );

  const handleFocusField = useCallback((key: string) => {
    const container = fieldRefs.current.get(key);
    if (!container) return;
    container.scrollIntoView({ behavior: "smooth", block: "center" });
    const focusable = container.querySelector<HTMLElement>(
      "input, textarea, select, button[role='radio']",
    );
    focusable?.focus({ preventScroll: true });
    setFlashedKey(key);
    if (flashTimerRef.current !== null)
      window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setFlashedKey(null);
      flashTimerRef.current = null;
    }, 900);
  }, []);

  const handleOpenKbForField = useCallback((key: string) => {
    setKbTargetKey(key);
    setKbOpen(true);
  }, []);

  const handleInjectSummary = useCallback(
    (doc: ContentDocItem, targetKey: string) => {
      if (!activePrompt || !doc.summary) return;
      const variable = activePrompt.variables.find((v) => v.key === targetKey);
      if (!variable) return;
      if (variable.type === "tags") {
        const current = Array.isArray(values[targetKey])
          ? (values[targetKey] as string[])
          : [];
        if (current.includes(doc.summary)) {
          showFeedback(
            t(locale, "ps.kb.alreadyPresent", { label: variable.label }),
            "ok",
            "top",
          );
          return;
        }
        handleFieldChange(targetKey, [...current, doc.summary]);
        showFeedback(
          t(locale, "ps.kb.injected", { label: variable.label }),
          "ok",
          "top",
        );
      } else {
        const prevText = String(values[targetKey] ?? "").trim();
        if (prevText === doc.summary.trim()) {
          showFeedback(
            t(locale, "ps.kb.alreadyPresent", { label: variable.label }),
            "ok",
            "top",
          );
          return;
        }
        handleFieldChange(targetKey, doc.summary);
        showFeedback(
          t(locale, prevText ? "ps.kb.replaced" : "ps.kb.injected", {
            label: variable.label,
          }),
          "ok",
          "top",
        );
      }
    },
    [activePrompt, handleFieldChange, locale, showFeedback, values],
  );

  const handleInjectTags = useCallback(
    (doc: ContentDocItem, targetKey: string) => {
      if (!activePrompt || doc.tags.length === 0) return;
      const variable = activePrompt.variables.find((v) => v.key === targetKey);
      if (!variable) return;
      if (variable.type === "tags") {
        const current = Array.isArray(values[targetKey])
          ? (values[targetKey] as string[])
          : [];
        const merged = [...current];
        let added = 0;
        for (const tag of doc.tags) {
          if (!merged.includes(tag)) {
            merged.push(tag);
            added += 1;
          }
        }
        if (added === 0) {
          showFeedback(
            t(locale, "ps.kb.alreadyPresent", { label: variable.label }),
            "ok",
            "top",
          );
          return;
        }
        handleFieldChange(targetKey, merged);
      } else {
        const currentText = String(values[targetKey] ?? "").trim();
        const joined = joinTags(doc.tags);
        if (currentText.includes(joined)) {
          showFeedback(
            t(locale, "ps.kb.alreadyPresent", { label: variable.label }),
            "ok",
            "top",
          );
          return;
        }
        handleFieldChange(
          targetKey,
          currentText ? `${currentText} · ${joined}` : joined,
        );
      }
      showFeedback(
        t(locale, "ps.kb.injected", { label: variable.label }),
        "ok",
        "top",
      );
    },
    [activePrompt, handleFieldChange, locale, showFeedback, values],
  );

  return (
    <div className="vk-ps" data-ps-mode={mode}>
      {/* Launch Context Banner (when opened from a knowledge note via bridge) */}
      {context?.sourceDocId && (
        <div className="vk-ps-banner">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="vk-eyebrow">{t(locale, "ps.banner.from")}</span>
            <span className="vk-ui-label font-mono">{context.sourceDocId}</span>
            {sourceDoc && (
              <span className="vk-meta truncate">{sourceDoc.title}</span>
            )}
            {context.palette && context.palette.length > 0 && (
              <div
                className="vk-proof-frame vk-ps-swatches"
                title={t(locale, "ps.banner.palette")}
              >
                {context.palette.slice(0, 6).map((hex) => (
                  <span
                    key={hex}
                    className="vk-ps-swatch"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            )}
          </div>

          {onNavigateDoc && (
            <button
              type="button"
              onClick={() => onNavigateDoc(context.sourceDocId!)}
              className="vk-action-link"
            >
              <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "ps.banner.back")}</span>
            </button>
          )}
        </div>
      )}

      {/* Workbench Header + Template Library Bar */}
      <section className="flex flex-col gap-4">
        <div className="vk-ps-head-row">
          <div>
            <p className="vk-eyebrow">{t(locale, "ps.eyebrow")}</p>
            <h1
              className={
                mode === "embed"
                  ? "vk-title-md mt-1.5"
                  : "vk-title-xl mt-1.5 md:hidden"
              }
            >
              {t(locale, "tools.prompt-studio.title")}
            </h1>
            <p className="vk-deck mt-2 max-w-2xl">{t(locale, "ps.deck")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="vk-meta font-mono">
              {t(locale, "ps.libraryCount", { count: prompts.length })}
            </span>
            <button
              type="button"
              onClick={() => setIngestOpen(true)}
              className="vk-action-btn"
            >
              <FilePlus2 size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "ps.ingest.button")}</span>
            </button>
          </div>
        </div>

        {/* Filter controls appear when multiple templates exist */}
        {prompts.length > 1 && (
          <div className="vk-ps-filter-row">
            <div className="vk-ps-filter-search">
              <Search
                size={13}
                strokeWidth={1.6}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
                style={{ color: "var(--vk-text-muted)" }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder={t(locale, "ps.filterPlaceholder")}
                aria-label={t(locale, "ps.filterLabel")}
                className="vk-input-rule"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLibraryCategory("ALL")}
                data-active={libraryCategory === "ALL" ? "true" : "false"}
                className="vk-tag-rule"
              >
                {t(locale, "ps.allCategories")}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLibraryCategory(cat)}
                  data-active={libraryCategory === cat ? "true" : "false"}
                  className="vk-tag-rule"
                >
                  {tDynamic(locale, `ps.category.${cat}`, cat.toUpperCase())}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Template selector cards */}
        {prompts.length === 0 ? (
          <div
            className="border p-6"
            style={{
              backgroundColor: "var(--vk-bg-surface)",
              borderColor: "var(--vk-border-default)",
            }}
          >
            <p className="vk-deck">{t(locale, "ps.empty")}</p>
          </div>
        ) : filteredPrompts.length === 0 ? (
          <p className="vk-meta py-2">{t(locale, "ps.noMatch")}</p>
        ) : (
          prompts.length > 1 && (
            <div
              className="vk-ps-lib-list"
              role="listbox"
              aria-label={t(locale, "ps.library")}
            >
              {filteredPrompts.map((item) => {
                const active = activePrompt?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-active={active ? "true" : "false"}
                    onClick={() => setSelectedPromptId(item.id)}
                    className="vk-ps-lib-item"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="vk-ps-key">{item.id}</span>
                      <span className="vk-meta font-mono">
                        {t(locale, "ps.slots", {
                          count: item.variables.length,
                        })}
                      </span>
                    </div>
                    <span className="vk-ps-lib-title">{item.title}</span>
                  </button>
                );
              })}
            </div>
          )
        )}
      </section>

      {/* Active Prompt Details + Workbench */}
      {activePrompt && (
        <>
          <SourceAttribution prompt={activePrompt} locale={locale} />

          <div className="vk-ps-grid">
            {/* LEFT PANE: Dynamic Parameter Form, KB Binding, Variants */}
            <section className="vk-ps-pane flex flex-col gap-3">
              <div className="vk-ps-pane-head">
                <div className="flex items-baseline gap-2.5">
                  <h3 className="vk-eyebrow">{t(locale, "ps.params")}</h3>
                  <span className="vk-meta font-mono">
                    {t(locale, "ps.slots", {
                      count: activePrompt.variables.length,
                    })}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {styleDocs.length > 0 && injectableVariables.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setKbOpen((prev) => !prev)}
                      data-active={kbOpen ? "true" : "false"}
                      className="vk-tag-rule"
                    >
                      <BookOpen
                        size={12}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>{t(locale, "ps.kb.toggle")}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleResetAll}
                    disabled={!compiled || compiled.modifiedCount === 0}
                    className="vk-action-btn"
                  >
                    <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "ps.reset")}</span>
                  </button>
                </div>
              </div>

              {feedback && feedback.scope === "top" && (
                <div
                  role="status"
                  aria-live="polite"
                  className="vk-ps-status border px-3 py-2"
                  style={{
                    backgroundColor: "var(--vk-bg-surface)",
                    borderColor:
                      feedback.tone === "error"
                        ? "var(--vk-status-danger)"
                        : "var(--vk-border-default)",
                    color:
                      feedback.tone === "error"
                        ? "var(--vk-status-danger)"
                        : "var(--vk-status-success)",
                  }}
                >
                  {feedback.text}
                </div>
              )}

              {kbOpen && (
                <KnowledgeInjector
                  docs={styleDocs}
                  targetVariables={injectableVariables}
                  targetKey={kbTargetKey}
                  locale={locale}
                  onTargetKeyChange={setKbTargetKey}
                  onInjectSummary={handleInjectSummary}
                  onInjectTags={handleInjectTags}
                  onClose={() => setKbOpen(false)}
                />
              )}

              <VariableForm
                variables={activePrompt.variables}
                values={values}
                locale={locale}
                hasStyleDocs={styleDocs.length > 0}
                flashedKey={flashedKey}
                onChange={handleFieldChange}
                onResetField={handleResetField}
                onOpenKbForField={handleOpenKbForField}
                registerFieldRef={registerFieldRef}
              />

              {/* Saved Variants (localStorage) */}
              <div className="vk-ps-panel">
                <div className="flex items-center justify-between gap-2">
                  <span className="vk-eyebrow flex items-center gap-1.5">
                    <Bookmark size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "ps.variants")}</span>
                  </span>
                  <span className="vk-meta font-mono">{variants.length}</span>
                </div>

                <div className="vk-ps-inline-form">
                  <input
                    type="text"
                    value={variantName}
                    onChange={(e) => setVariantName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveVariant();
                      }
                    }}
                    placeholder={t(locale, "ps.variantName")}
                    aria-label={t(locale, "ps.variantName")}
                    className="vk-ps-input"
                  />
                  <button
                    type="button"
                    onClick={handleSaveVariant}
                    className="vk-action-btn shrink-0"
                  >
                    <span>{t(locale, "ps.saveVariant")}</span>
                  </button>
                </div>

                {feedback && feedback.scope === "variants" && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="vk-ps-status border px-3 py-2"
                    style={{
                      backgroundColor: "var(--vk-bg-surface)",
                      borderColor:
                        feedback.tone === "error"
                          ? "var(--vk-status-danger)"
                          : "var(--vk-border-default)",
                      color:
                        feedback.tone === "error"
                          ? "var(--vk-status-danger)"
                          : "var(--vk-status-success)",
                    }}
                  >
                    {feedback.text}
                  </div>
                )}

                {variants.length === 0 ? (
                  <p className="vk-meta">{t(locale, "ps.noVariants")}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {variants.map((variant) => {
                      const isConfirming = confirmDeleteId === variant.id;
                      return (
                        <div key={variant.id} className="vk-ps-variant">
                          <button
                            type="button"
                            onClick={() => handleApplyVariant(variant)}
                            aria-label={t(locale, "ps.applyVariant", {
                              name: variant.name,
                            })}
                          >
                            {variant.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVariant(variant)}
                            aria-label={t(locale, "ps.deleteVariant", {
                              name: variant.name,
                            })}
                            style={
                              isConfirming
                                ? {
                                    color: "var(--vk-status-danger)",
                                    fontWeight: 700,
                                  }
                                : undefined
                            }
                          >
                            {isConfirming ? (
                              <span>{t(locale, "ps.confirmDelete")}</span>
                            ) : (
                              <Trash2
                                size={12}
                                strokeWidth={1.6}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* RIGHT PANE: Live Highlighted Preview & Delivery */}
            <section className="vk-ps-pane">
              <LivePreview
                promptId={activePrompt.id}
                variables={activePrompt.variables}
                compiled={compiled}
                loading={bodyLoading}
                error={bodyError}
                locale={locale}
                onRetry={() => setReloadTick((prev) => prev + 1)}
                onFocusField={handleFocusField}
              />
            </section>
          </div>
        </>
      )}

      <IngestDrawer
        open={ingestOpen}
        locale={locale}
        onClose={() => setIngestOpen(false)}
      />
    </div>
  );
}
