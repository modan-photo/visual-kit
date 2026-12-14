import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FilePlus2,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import { copyPlainText } from "@/lib/clipboard";
import {
  getCachedPromptMarkdown,
  getPromptList,
  getStyleSourceDocs,
  loadPromptMarkdown,
} from "@/core/content-loader";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import {
  compileTemplate,
  getDefaultValues,
  isValueModified,
  joinTags,
  normalizeValue,
  splitPromptBody,
  type TemplateValue,
  type TemplateValues,
} from "@tools/shared/ai-compiler/template-engine";
import type { ToolViewProps } from "@tools/types";
import type { ContentDocItem, ContentPromptItem } from "@/types/content";
import { IngestDrawer } from "./IngestDrawer";
import { KnowledgeInjector } from "./KnowledgeInjector";
import { LivePreview } from "./LivePreview";
import { PromptCatalog } from "./PromptCatalog";
import { PromptRail } from "./PromptRail";
import { SourceAttribution } from "./SourceAttribution";
import { VariableForm } from "./VariableForm";
import {
  countVariantsByPrompt,
  deleteVariant,
  listVariants,
  saveVariant,
  type PromptVariant,
} from "./variants";

const RAIL_COLLAPSED_STORAGE_KEY = "visual-kit:prompt-studio:rail-collapsed";

function readRailCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(RAIL_COLLAPSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeRailCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RAIL_COLLAPSED_STORAGE_KEY,
      collapsed ? "1" : "0",
    );
  } catch {
    // Ignore storage errors in sandboxed/private hosts
  }
}

function resolveInitialPromptId(
  prompts: readonly ContentPromptItem[],
  contextPromptId: string | undefined,
  mode: "full" | "embed",
): string | null {
  const candidate =
    contextPromptId?.trim() ||
    (mode === "full" && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("prompt")?.trim()
      : undefined);

  if (!candidate) return null;
  const lower = candidate.toLowerCase();
  const matched = prompts.find((p) => p.id.toLowerCase() === lower);
  return matched ? matched.id : null;
}

export default function PromptStudioView({
  mode,
  context,
  onNavigateDoc,
}: ToolViewProps) {
  const { index, locale, assetBaseUrl, hostMode } = useToolEnvironment();

  const prompts = useMemo(() => getPromptList(index), [index]);
  const styleDocs = useMemo(() => getStyleSourceDocs(index), [index]);

  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(() =>
    resolveInitialPromptId(prompts, context?.promptId, mode),
  );
  const [variantCounts, setVariantCounts] = useState<Record<string, number>>(
    () => countVariantsByPrompt(),
  );

  // Collapsible desktop sidebar preference (persisted) & narrow/embedded drawer state
  const [railCollapsed, setRailCollapsed] = useState<boolean>(() =>
    readRailCollapsed(),
  );
  const [railDrawerOpen, setRailDrawerOpen] = useState(false);

  // Session draft cache keyed by promptId (preserves unsaved edits across switches)
  const [draftValuesById, setDraftValuesById] = useState<
    Record<string, TemplateValues>
  >({});

  const [rawMarkdown, setRawMarkdown] = useState<string | null>(() => {
    const initId = resolveInitialPromptId(prompts, context?.promptId, mode);
    const initPrompt = initId
      ? prompts.find((p) => p.id === initId) ?? null
      : null;
    return initPrompt
      ? getCachedPromptMarkdown(initPrompt, assetBaseUrl)
      : null;
  });
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [variants, setVariants] = useState<PromptVariant[]>([]);
  const [variantName, setVariantName] = useState("");

  const [kbOpen, setKbOpen] = useState(false);
  const [kbTargetKey, setKbTargetKey] = useState("");
  const [ingestOpen, setIngestOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<"params" | "preview">("params");
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth <= 767 : false,
  );
  const [mobileCopyState, setMobileCopyState] = useState<"idle" | "copied">(
    "idle",
  );
  const mobileCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const [flashedKey, setFlashedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
    scope: "top" | "variants";
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fieldRefs = useRef<Map<string, HTMLElement>>(new Map());
  const formPaneRef = useRef<HTMLElement | null>(null);
  const workbenchMainRef = useRef<HTMLDivElement | null>(null);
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
      if (mobileCopyTimerRef.current !== null) {
        window.clearTimeout(mobileCopyTimerRef.current);
      }
    };
  }, []);

  // React to deep-link context.promptId changes (e.g. hash route updates)
  useEffect(() => {
    if (!context?.promptId) return;
    const lower = context.promptId.trim().toLowerCase();
    const matched = prompts.find((p) => p.id.toLowerCase() === lower);
    if (matched) {
      setSelectedPromptId(matched.id);
    }
  }, [context?.promptId, prompts]);

  const activePrompt: ContentPromptItem | null = useMemo(() => {
    if (!selectedPromptId) return null;
    return prompts.find((p) => p.id === selectedPromptId) ?? null;
  }, [prompts, selectedPromptId]);

  const activeIndex = useMemo(() => {
    if (!activePrompt) return -1;
    return prompts.findIndex((p) => p.id === activePrompt.id);
  }, [activePrompt, prompts]);

  const values = useMemo<TemplateValues>(() => {
    if (!activePrompt) return {};
    return (
      draftValuesById[activePrompt.id] ??
      getDefaultValues(activePrompt.variables)
    );
  }, [activePrompt, draftValuesById]);

  const editedCountById = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const prompt of prompts) {
      const draft = draftValuesById[prompt.id];
      if (!draft) continue;
      let modified = 0;
      for (const variable of prompt.variables) {
        if (isValueModified(draft[variable.key], variable)) {
          modified += 1;
        }
      }
      if (modified > 0) {
        counts[prompt.id] = modified;
      }
    }
    return counts;
  }, [draftValuesById, prompts]);

  const handleToggleRailCollapsed = useCallback(() => {
    setRailCollapsed((prev) => {
      const next = !prev;
      writeRailCollapsed(next);
      return next;
    });
  }, []);

  const handleSelectPrompt = useCallback(
    (promptId: string) => {
      if (promptId !== selectedPromptId) {
        const nextPrompt = prompts.find((p) => p.id === promptId) ?? null;
        if (nextPrompt) {
          const cached = getCachedPromptMarkdown(nextPrompt, assetBaseUrl);
          if (cached !== null) {
            setRawMarkdown(cached);
            setBodyLoading(false);
            setBodyError(null);
          }
        }
      }
      setSelectedPromptId(promptId);
      setRailDrawerOpen(false);
      setKbOpen(false);
      setMobileTab("params");
      setFeedback(null);
      setConfirmDeleteId(null);

      // Reset form scroll smoothly when switching prompts
      if (formPaneRef.current && formPaneRef.current.scrollTop > 0) {
        formPaneRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (workbenchMainRef.current) {
        const rect = workbenchMainRef.current.getBoundingClientRect();
        if (rect.top < 0 && mode === "full" && typeof window !== "undefined") {
          workbenchMainRef.current.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }
    },
    [assetBaseUrl, mode, prompts, selectedPromptId],
  );

  const handleBackToCatalog = useCallback(() => {
    setSelectedPromptId(null);
    setRailDrawerOpen(false);
    setKbOpen(false);
    setFeedback(null);
    setConfirmDeleteId(null);
    setVariantCounts(countVariantsByPrompt());
  }, []);

  const handleStepPrompt = useCallback(
    (delta: -1 | 1) => {
      if (prompts.length < 2 || activeIndex < 0) return;
      const nextIndex = (activeIndex + delta + prompts.length) % prompts.length;
      handleSelectPrompt(prompts[nextIndex].id);
    },
    [activeIndex, handleSelectPrompt, prompts],
  );

  // Load saved variants and default KB target when switching prompts (drafts are preserved)
  useEffect(() => {
    if (!activePrompt) {
      setVariants([]);
      setVariantName("");
      return;
    }
    setVariants(listVariants(activePrompt.id));
    setVariantName("");
    const firstInjectable = activePrompt.variables.find(
      (v) => v.type === "text" || v.type === "tags",
    );
    setKbTargetKey(firstInjectable?.key ?? "");
  }, [activePrompt]);

  // Fetch prompt template body via assetBaseUrl-aware loader (sync cache hit = zero flicker)
  useEffect(() => {
    if (!activePrompt) {
      setRawMarkdown(null);
      setBodyError(null);
      setBodyLoading(false);
      return;
    }

    if (reloadTick === 0) {
      const cached = getCachedPromptMarkdown(activePrompt, assetBaseUrl);
      if (cached !== null) {
        setRawMarkdown(cached);
        setBodyError(null);
        setBodyLoading(false);
        return;
      }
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

  const { templateBody, originalPrompt } = useMemo(
    () =>
      rawMarkdown
        ? splitPromptBody(rawMarkdown)
        : { templateBody: "", originalPrompt: null },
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
      if (!activePrompt) return;
      setDraftValuesById((prev) => {
        const base =
          prev[activePrompt.id] ?? getDefaultValues(activePrompt.variables);
        return {
          ...prev,
          [activePrompt.id]: { ...base, [key]: nextValue },
        };
      });
    },
    [activePrompt],
  );

  const handleResetField = useCallback(
    (key: string) => {
      if (!activePrompt) return;
      const defaults = getDefaultValues(activePrompt.variables);
      if (!(key in defaults)) return;
      setDraftValuesById((prev) => {
        const base = prev[activePrompt.id] ?? defaults;
        return {
          ...prev,
          [activePrompt.id]: { ...base, [key]: defaults[key] },
        };
      });
    },
    [activePrompt],
  );

  const handleResetAll = useCallback(() => {
    if (!activePrompt) return;
    setDraftValuesById((prev) => {
      if (!(activePrompt.id in prev)) return prev;
      const next = { ...prev };
      delete next[activePrompt.id];
      return next;
    });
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
    setVariantCounts(countVariantsByPrompt());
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
      setDraftValuesById((prev) => ({
        ...prev,
        [activePrompt.id]: hydrated,
      }));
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
      setVariantCounts(countVariantsByPrompt());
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
    setMobileTab("params");
    window.requestAnimationFrame(() => {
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
    });
  }, []);

  const handleMobileCopyPrompt = useCallback(async () => {
    if (!compiled || bodyLoading) return;
    const ok = await copyPlainText(compiled.plainText);
    if (ok) {
      setMobileCopyState("copied");
      if (mobileCopyTimerRef.current !== null) {
        window.clearTimeout(mobileCopyTimerRef.current);
      }
      mobileCopyTimerRef.current = window.setTimeout(() => {
        setMobileCopyState("idle");
        mobileCopyTimerRef.current = null;
      }, 2200);
    } else {
      showFeedback(t(locale, "ps.copyFailed"), "error", "top");
    }
  }, [bodyLoading, compiled, locale, showFeedback]);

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

  const activeInputModeLabel = activePrompt?.input_mode
    ? tDynamic(
        locale,
        `ps.inputMode.${activePrompt.input_mode}`,
        activePrompt.input_mode.toUpperCase(),
      )
    : null;

  const activeLangLabel = useMemo(() => {
    if (!activePrompt?.prompt_lang) return null;
    const base = tDynamic(
      locale,
      `ps.lang.${activePrompt.prompt_lang}`,
      activePrompt.prompt_lang.toUpperCase(),
    );
    const orig = activePrompt.source.original_lang;
    if (orig && orig !== activePrompt.prompt_lang) {
      const origLabel = tDynamic(locale, `ps.lang.${orig}`, orig.toUpperCase());
      return t(locale, "ps.lang.withOrig", { lang: base, orig: origLabel });
    }
    return base;
  }, [activePrompt, locale]);

  const activeSourceLabel = activePrompt
    ? [
        tDynamic(
          locale,
          `ps.sourceType.${activePrompt.source.type}`,
          activePrompt.source.type.toUpperCase(),
        ),
        activePrompt.source.author || activePrompt.source.platform || null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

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

      {/* VIEW 1: Prompt Catalog Directory (Default) */}
      {!activePrompt ? (
        <PromptCatalog
          prompts={prompts}
          variantCounts={variantCounts}
          mode={mode}
          locale={locale}
          onSelectPrompt={handleSelectPrompt}
          onOpenIngest={() => setIngestOpen(true)}
        />
      ) : (
        /* VIEW 2: Prompt Parameter Workbench (Adaptive 3-Column Rail / Narrow Drawer) */
        <div
          className="vk-ps-wb-shell"
          data-rail-collapsed={railCollapsed ? "true" : "false"}
        >
          {/* Wide-Container Collapsible Sidebar Rail (>= 1120px & non-embed) */}
          {!railCollapsed && mode !== "embed" && (
            <aside className="vk-ps-rail-aside">
              <PromptRail
                prompts={prompts}
                activePromptId={activePrompt.id}
                editedCountById={editedCountById}
                locale={locale}
                variant="sidebar"
                onSelectPrompt={handleSelectPrompt}
                onBackToCatalog={handleBackToCatalog}
                onOpenIngest={() => setIngestOpen(true)}
                onCollapse={handleToggleRailCollapsed}
              />
            </aside>
          )}

          {/* Main Workbench Column */}
          <div ref={workbenchMainRef} className="vk-ps-wb-main">
            {/* Streamlined Top Bar */}
            <nav
              className="vk-ps-wb-bar"
              aria-label={t(locale, "ps.workbench.switcherLabel")}
            >
              <div className="vk-ps-wb-bar-left">
                {/* Wide-container sidebar toggle button */}
                {mode !== "embed" && (
                  <button
                    type="button"
                    onClick={handleToggleRailCollapsed}
                    className="vk-ps-rail-icon-btn vk-ps-rail-toggle-desktop shrink-0"
                    aria-label={
                      railCollapsed
                        ? t(locale, "ps.rail.expand")
                        : t(locale, "ps.rail.collapse")
                    }
                    title={
                      railCollapsed
                        ? t(locale, "ps.rail.expand")
                        : t(locale, "ps.rail.collapse")
                    }
                  >
                    {railCollapsed ? (
                      <PanelLeftOpen
                        size={15}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    ) : (
                      <PanelLeftClose
                        size={15}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )}

                {/* Narrow / embedded container drawer trigger */}
                <button
                  type="button"
                  onClick={() => setRailDrawerOpen(true)}
                  className="vk-action-btn vk-ps-rail-toggle-drawer shrink-0"
                  aria-haspopup="dialog"
                  aria-expanded={railDrawerOpen}
                  aria-label={t(locale, "ps.rail.switchButton", {
                    count: prompts.length,
                  })}
                >
                  <PanelLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span className="vk-ps-wb-btn-label-desktop">
                    {t(locale, "ps.rail.switchButton", {
                      count: prompts.length,
                    })}
                  </span>
                </button>

                {/* Primary Back to Catalog Exit */}
                <button
                  type="button"
                  onClick={handleBackToCatalog}
                  className="vk-action-btn shrink-0"
                  aria-label={t(locale, "ps.workbench.backToCatalog")}
                >
                  <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span className="vk-ps-wb-btn-label-desktop">
                    {t(locale, "ps.workbench.backToCatalog")}
                  </span>
                </button>

                {/* Mobile Single-Line Truncated Title */}
                <span className="vk-ps-wb-mobile-title" title={activePrompt.title}>
                  {activePrompt.title}
                </span>

                <span
                  aria-hidden="true"
                  className="vk-nav-divider vk-ps-wb-bar-divider"
                />

                {/* Active Prompt Identity & Compact Meta Badges */}
                <div className="vk-ps-wb-bar-meta flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="vk-ps-key font-bold">{activePrompt.id}</span>
                  {activeInputModeLabel && (
                    <span
                      className={
                        activePrompt.input_mode === "text-to-image"
                          ? "vk-ps-badge-strong"
                          : "vk-ps-badge"
                      }
                    >
                      {activeInputModeLabel}
                    </span>
                  )}
                  {activeLangLabel && (
                    <span className="vk-ps-badge font-mono">
                      {activeLangLabel}
                    </span>
                  )}
                  {activePrompt.aspect_ratio && (
                    <span className="vk-ps-badge font-mono">
                      {activePrompt.aspect_ratio}
                    </span>
                  )}
                  {activeSourceLabel && (
                    <span className="vk-ps-badge">{activeSourceLabel}</span>
                  )}
                </div>
              </div>

              <div className="vk-ps-wb-bar-right">
                {/* Prev / Next quick step arrows */}
                {prompts.length > 1 && (
                  <div className="vk-ps-step-group">
                    <button
                      type="button"
                      onClick={() => handleStepPrompt(-1)}
                      className="vk-ps-step-btn"
                      aria-label={t(locale, "ps.rail.prev")}
                      title={t(locale, "ps.rail.prev")}
                    >
                      <ChevronLeft
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepPrompt(1)}
                      className="vk-ps-step-btn"
                      aria-label={t(locale, "ps.rail.next")}
                      title={t(locale, "ps.rail.next")}
                    >
                      <ChevronRight
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIngestOpen(true)}
                  className="vk-action-btn shrink-0"
                >
                  <FilePlus2 size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "ps.workbench.ingestShort")}</span>
                </button>
              </div>
            </nav>

            <SourceAttribution prompt={activePrompt} locale={locale} />

            {/* Mobile / Narrow Segmented Edit / Preview Switcher */}
            <div
              role="tablist"
              aria-label={t(locale, "ps.params")}
              className="vk-ps-mobile-tabs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "params"}
                onClick={() => setMobileTab("params")}
                className="vk-ps-mobile-tab"
              >
                <span>{t(locale, "ps.tab.params")}</span>
                {(compiled?.modifiedCount ?? 0) > 0 && (
                  <span className="vk-ps-mobile-tab-badge">
                    {compiled?.modifiedCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "preview"}
                onClick={() => setMobileTab("preview")}
                className="vk-ps-mobile-tab"
              >
                <span>{t(locale, "ps.tab.preview")}</span>
                {compiled && (
                  <span className="vk-ps-mobile-tab-badge">
                    ~{compiled.stats.estimatedTokens}t
                  </span>
                )}
              </button>
            </div>

            <div className="vk-ps-grid" data-mobile-tab={mobileTab}>
              {/* LEFT PANE: Dynamic Parameter Form, KB Binding, Variants */}
              <section
                ref={formPaneRef}
                className="vk-ps-pane vk-ps-pane-form flex flex-col gap-3"
              >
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
                      <RotateCcw
                        size={12}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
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

                {kbOpen && !(isMobileViewport && hostMode !== "embedded") && (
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
                      <Bookmark
                        size={12}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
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

              {/* RIGHT PANE: Sticky Live Preview + Delivery Actions */}
              <section className="vk-ps-pane vk-ps-pane-preview">
                <LivePreview
                  promptId={activePrompt.id}
                  variables={activePrompt.variables}
                  compiled={compiled}
                  originalPrompt={originalPrompt}
                  originalLang={activePrompt.source.original_lang}
                  loading={bodyLoading}
                  error={bodyError}
                  locale={locale}
                  onRetry={() => setReloadTick((prev) => prev + 1)}
                  onFocusField={handleFocusField}
                />
              </section>
            </div>

            {/* Mobile Sticky Bottom Primary Action Bar (Safe-Area Aware) */}
            <div className="vk-ps-mobile-action-bar">
              <button
                type="button"
                onClick={handleMobileCopyPrompt}
                disabled={!compiled || bodyLoading}
                className="vk-ps-primary flex-1"
              >
                {mobileCopyState === "copied" ? (
                  <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  {mobileCopyState === "copied"
                    ? t(locale, "ps.copied")
                    : t(locale, "ps.copy")}
                </span>
              </button>

              <button
                type="button"
                onClick={handleResetAll}
                disabled={!compiled || compiled.modifiedCount === 0}
                className="vk-action-btn shrink-0"
                aria-label={t(locale, "ps.reset")}
              >
                <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "ps.action.resetShort")}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setMobileTab((prev) =>
                    prev === "params" ? "preview" : "params",
                  )
                }
                className="vk-action-btn vk-icon-touch shrink-0"
                aria-label={
                  mobileTab === "params"
                    ? t(locale, "ps.tab.preview")
                    : t(locale, "ps.tab.params")
                }
              >
                {mobileTab === "params" ? (
                  <Eye size={14} strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <SlidersHorizontal
                    size={14}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Knowledge Injector Slide-Up Drawer */}
          {isMobileViewport && hostMode !== "embedded" && (
            <DialogShell
              open={kbOpen}
              ariaLabel={t(locale, "ps.kb.title")}
              variant="drawer"
              side="bottom"
              embedded={false}
              onClose={() => setKbOpen(false)}
            >
              <div className="vk-ps-kb-drawer vk-scrollbar-hidden">
                <KnowledgeInjector
                  docs={styleDocs}
                  targetVariables={injectableVariables}
                  targetKey={kbTargetKey}
                  locale={locale}
                  onTargetKeyChange={setKbTargetKey}
                  onInjectSummary={(doc, key) => {
                    handleInjectSummary(doc, key);
                    setKbOpen(false);
                  }}
                  onInjectTags={(doc, key) => {
                    handleInjectTags(doc, key);
                    setKbOpen(false);
                  }}
                  onClose={() => setKbOpen(false)}
                />
              </div>
            </DialogShell>
          )}

          {/* Narrow / Embedded Slide-Over Switcher Drawer (contained in .vk-root in embedded mode) */}
          <DialogShell
            open={railDrawerOpen}
            ariaLabel={t(locale, "ps.rail.drawerTitle")}
            variant="drawer"
            side="left"
            embedded={hostMode === "embedded"}
            onClose={() => setRailDrawerOpen(false)}
          >
            <div className="vk-ps-rail-drawer">
              <PromptRail
                prompts={prompts}
                activePromptId={activePrompt.id}
                editedCountById={editedCountById}
                locale={locale}
                variant="drawer"
                onSelectPrompt={handleSelectPrompt}
                onBackToCatalog={handleBackToCatalog}
                onOpenIngest={() => {
                  setRailDrawerOpen(false);
                  setIngestOpen(true);
                }}
                onCloseDrawer={() => setRailDrawerOpen(false)}
              />
            </div>
          </DialogShell>
        </div>
      )}

      {/* Ingest New Prompt Drawer */}
      <IngestDrawer
        open={ingestOpen}
        locale={locale}
        onClose={() => setIngestOpen(false)}
      />
    </div>
  );
}
