import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { extractRecipeMetrics } from "../components/RecipeModal";
import type { Locale } from "../config/modules";
import { t } from "../i18n";
import { copyPlainText } from "../lib/clipboard";
import { resolveContentUrl } from "../lib/paths";
import {
  deleteCustomRecipe,
  importCustomRecipeJson,
  listCustomRecipes,
  subscribeCustomRecipes,
  type CustomRecipeRecord,
} from "../tools/shared/preset-library";
import type { ContentIndex, ContentRecipeItem } from "../types/content";
import type { VisualKitMode } from "../types/contract";

interface RecipesPageProps {
  index: ContentIndex;
  mode: VisualKitMode;
  locale: Locale;
  assetBaseUrl?: string;
  selectedRecipeId?: string;
  onSelectRecipe: (recipeId: string) => void;
  onApplyPreset: (preset: Record<string, unknown>) => void;
  onInspectModal: (recipeRef: string) => void;
  onRemixInDesigner?: (
    preset: Record<string, unknown>,
    recipeId?: string,
  ) => void;
}

interface UnifiedRecipeListItem extends ContentRecipeItem {
  source: "builtin" | "local";
  derived_from?: string;
  localPreset?: Record<string, unknown>;
}

function asObj(val: unknown): Record<string, unknown> | null {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return null;
}

function deriveRecipeSwatches(preset?: Record<string, unknown>): string[] {
  const color = asObj(preset?.color);
  const grading = asObj(color?.color_grading);
  const shadows = asObj(grading?.shadows);
  const highlights = asObj(grading?.highlights);

  const sHue = typeof shadows?.hue === "number" ? shadows.hue : null;
  const sSat = typeof shadows?.saturation === "number" ? shadows.saturation : 0;
  const hHue = typeof highlights?.hue === "number" ? highlights.hue : null;
  const hSat =
    typeof highlights?.saturation === "number" ? highlights.saturation : 0;

  const shadowTone =
    sHue !== null && sSat > 0
      ? `hsl(${sHue} ${Math.min(45, sSat)}% 24%)`
      : "#242424";
  const midDark = "#4f4f4f";
  const neutralMid = "#808080";
  const midLight = "#b5b5b5";
  const highlightTone =
    hHue !== null && hSat > 0
      ? `hsl(${hHue} ${Math.min(45, hSat)}% 82%)`
      : "#e0e0e0";

  return [shadowTone, midDark, neutralMid, midLight, highlightTone];
}

function downloadRecipeJson(
  preset: Record<string, unknown>,
  fallbackName: string,
): void {
  const slug = fallbackName
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const blob = new Blob([`${JSON.stringify(preset, null, 2)}\n`], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || "recipe"}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function RecipesPage({
  index,
  mode,
  locale,
  assetBaseUrl,
  selectedRecipeId,
  onSelectRecipe,
  onApplyPreset,
  onInspectModal,
  onRemixInDesigner,
}: RecipesPageProps) {
  const isEmbedded = mode === "embedded";
  const isEn = locale === "en";
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "builtin" | "local">(
    "ALL",
  );
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [localRecipes, setLocalRecipes] = useState<CustomRecipeRecord[]>(() =>
    listCustomRecipes(),
  );
  const [loadedPresets, setLoadedPresets] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importNotice, setImportNotice] = useState<{
    tone: "info" | "danger";
    text: string;
  } | null>(null);

  const requestedKeysRef = useRef<Set<string>>(new Set());
  const inspectorRef = useRef<HTMLElement | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync live with Style Designer saves/deletes
  useEffect(() => {
    return subscribeCustomRecipes(() => {
      setLocalRecipes(listCustomRecipes());
    });
  }, []);

  const allRecipes = useMemo<UnifiedRecipeListItem[]>(() => {
    const locals: UnifiedRecipeListItem[] = localRecipes.map((rec) => ({
      preset_id: rec.id,
      name: rec.name,
      category: rec.preset.meta.series_id || rec.preset.meta.category || "custom",
      description: rec.preset.meta.description || "",
      tags: rec.preset.meta.tags ?? [],
      path: `localStorage/${rec.id}.json`,
      series_id: rec.preset.meta.series_id,
      series_name: rec.preset.meta.series_name,
      derived_from: rec.preset.meta.derived_from,
      source: "local",
      localPreset: rec.preset as unknown as Record<string, unknown>,
    }));

    const builtins: UnifiedRecipeListItem[] = index.recipes.map((r) => ({
      ...r,
      source: "builtin",
    }));

    return [...locals, ...builtins];
  }, [index.recipes, localRecipes]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of allRecipes) {
      if (r.category) set.add(r.category);
    }
    return Array.from(set);
  }, [allRecipes]);

  const visibleRecipes = useMemo(() => {
    return allRecipes.filter((r) => {
      if (sourceFilter !== "ALL" && r.source !== sourceFilter) return false;
      if (activeCategory !== "ALL" && r.category !== activeCategory) {
        return false;
      }
      return true;
    });
  }, [activeCategory, allRecipes, sourceFilter]);

  const activeRecipe: UnifiedRecipeListItem | null =
    visibleRecipes.find(
      (r) =>
        selectedRecipeId &&
        r.preset_id.toLowerCase() === selectedRecipeId.toLowerCase(),
    ) ??
    visibleRecipes[0] ??
    null;

  useEffect(() => {
    let cancelled = false;
    for (const recipe of index.recipes) {
      const cacheKey = `${assetBaseUrl ?? ""}::${recipe.preset_id}`;
      if (requestedKeysRef.current.has(cacheKey)) continue;
      requestedKeysRef.current.add(cacheKey);

      const url = resolveContentUrl(recipe.path, assetBaseUrl);
      fetch(url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: Record<string, unknown> | null) => {
          if (cancelled || !data) return;
          setLoadedPresets((prev) => ({
            ...prev,
            [recipe.preset_id]: data,
          }));
        })
        .catch(() => {
          requestedKeysRef.current.delete(cacheKey);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [assetBaseUrl, index.recipes]);

  const getRecipeJson = (
    recipe: UnifiedRecipeListItem,
  ): Record<string, unknown> | null => {
    if (recipe.source === "local" && recipe.localPreset) {
      return recipe.localPreset;
    }
    return loadedPresets[recipe.preset_id] ?? null;
  };

  const activeJson = activeRecipe ? getRecipeJson(activeRecipe) : null;
  const activeMetrics = activeJson
    ? extractRecipeMetrics(activeJson, locale)
    : null;

  const handleSelectRecipeCard = (recipeId: string) => {
    setConfirmDeleteId(null);
    onSelectRecipe(recipeId);
    if (!isEmbedded && typeof window !== "undefined" && window.innerWidth <= 767) {
      onInspectModal(recipeId);
      return;
    }
    if (isEmbedded) {
      window.requestAnimationFrame(() => {
        inspectorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  };

  const handleCopyInspectorJson = async () => {
    if (!activeJson) return;
    if (await copyPlainText(JSON.stringify(activeJson, null, 2))) {
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    }
  };

  const handleApply = (recipe: UnifiedRecipeListItem) => {
    const data = getRecipeJson(recipe);
    if (data) {
      onApplyPreset(data);
      setAppliedId(recipe.preset_id);
      setTimeout(() => setAppliedId(null), 2000);
    } else {
      onInspectModal(recipe.preset_id);
    }
  };

  const handleImportJsonText = (rawText: string, filename?: string) => {
    const res = importCustomRecipeJson(rawText, filename);
    if (res.ok) {
      setLocalRecipes(res.records);
      setSourceFilter("ALL");
      setActiveCategory("ALL");
      onSelectRecipe(res.record.id);
      setImportNotice({
        tone: "info",
        text: t(locale, "recipes.import.success", { name: res.record.name }),
      });
      setPasteOpen(false);
      setPasteText("");
    } else {
      setImportNotice({
        tone: "danger",
        text:
          res.error === "storage_unavailable"
            ? t(locale, "sd.error.storage")
            : t(locale, "recipes.import.failed", { reason: res.error }),
      });
    }
  };

  const handleDeleteLocal = (id: string) => {
    const res = deleteCustomRecipe(id);
    setLocalRecipes(res.records);
    setConfirmDeleteId(null);
    if (res.ok) {
      setImportNotice({
        tone: "info",
        text: t(locale, "recipes.delete.success", { id }),
      });
    } else {
      setImportNotice({
        tone: "danger",
        text: t(locale, "sd.error.storage"),
      });
    }
  };

  return (
    <div className="vk-container py-6 md:py-8">
      <input
        ref={importFileInputRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void file
              .text()
              .then((text) => handleImportJsonText(text, file.name));
          }
          e.target.value = "";
        }}
      />

      {/* Header Band */}
      <section
        className="border-b pb-6"
        style={{ borderColor: "var(--vk-border-default)" }}
      >
        <div
          className={
            isEmbedded
              ? "flex flex-col gap-3"
              : "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
          }
        >
          <div>
            <p className="vk-eyebrow">STANDARDIZED RECIPES · 03</p>
            <h1 className={isEmbedded ? "vk-title-md mt-1.5" : "sr-only"}>
              {isEn ? "Standardized Color Recipes" : "标准调色配方库"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => importFileInputRef.current?.click()}
              className="vk-action-btn"
            >
              <Upload size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "recipes.import.button")}</span>
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              data-active={pasteOpen ? "true" : "false"}
              className="vk-tag-rule"
            >
              <Code2 size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "recipes.import.paste")}</span>
            </button>
          </div>
        </div>

        {/* Inline Paste JSON Drawer */}
        {pasteOpen && (
          <div
            className="mt-4 flex flex-col gap-2 border p-3"
            style={{
              backgroundColor: "var(--vk-bg-featured)",
              borderColor: "var(--vk-border-strong)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="vk-ui-label">
                {t(locale, "recipes.import.pasteTitle")}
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
              rows={5}
              className="w-full border p-2 font-mono text-[12px]"
              style={{
                backgroundColor: "var(--vk-bg-base)",
                borderColor: "var(--vk-border-default)",
                color: "var(--vk-text-primary)",
                borderRadius: "var(--vk-radius-none)",
              }}
              placeholder={t(locale, "recipes.import.pastePlaceholder")}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <div className="flex justify-end">
              <button
                type="button"
                className="vk-action-btn"
                onClick={() => {
                  if (pasteText.trim()) handleImportJsonText(pasteText);
                }}
              >
                {t(locale, "recipes.import.apply")}
              </button>
            </div>
          </div>
        )}

        {/* Import / Delete Status Notice */}
        {importNotice && (
          <div
            role={importNotice.tone === "danger" ? "alert" : "status"}
            className="mt-3 flex items-center gap-2 border px-3 py-2 font-sans text-[12px]"
            style={{
              backgroundColor: "var(--vk-bg-surface)",
              borderColor: "var(--vk-border-default)",
              borderLeftWidth: "2px",
              borderLeftColor:
                importNotice.tone === "danger"
                  ? "var(--vk-status-danger)"
                  : "var(--vk-status-success)",
              color:
                importNotice.tone === "danger"
                  ? "var(--vk-status-danger)"
                  : "var(--vk-text-primary)",
            }}
          >
            {importNotice.tone === "danger" ? (
              <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Check size={13} strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>{importNotice.text}</span>
          </div>
        )}

        {/* Sharp 0px Source & Category Filter Rules (Single-Line Scroll) */}
        <div
          role="group"
          aria-label={t(locale, "recipes.filter.ariaLabel")}
          className="vk-nav-scroll mt-5 flex flex-nowrap items-center gap-2 overflow-x-auto"
        >
          {(
            [
              ["ALL", t(locale, "recipes.filter.all")],
              ["builtin", t(locale, "recipes.filter.builtin")],
              ["local", t(locale, "recipes.filter.local")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSourceFilter(key)}
              data-active={sourceFilter === key ? "true" : "false"}
              className="vk-tag-rule shrink-0 whitespace-nowrap"
            >
              {label}
            </button>
          ))}

          {categories.length > 0 && (
            <>
              <span aria-hidden="true" className="vk-pipe-sep shrink-0">
                |
              </span>
              <button
                type="button"
                onClick={() => setActiveCategory("ALL")}
                data-active={activeCategory === "ALL" ? "true" : "false"}
                className="vk-tag-rule shrink-0 whitespace-nowrap"
              >
                {t(locale, "recipes.filter.allCategories")}
              </button>
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  data-active={activeCategory === category ? "true" : "false"}
                  className="vk-tag-rule shrink-0 whitespace-nowrap"
                >
                  {category}
                </button>
              ))}
            </>
          )}
        </div>
      </section>

      {/* Recipes Broadsheet Grid */}
      <section className="py-6">
        {visibleRecipes.length === 0 ? (
          <div className="py-10">
            <p className="vk-eyebrow">EMPTY ARCHIVE</p>
            <h2 className="vk-title-md mt-2">
              {t(locale, "recipes.empty.title")}
            </h2>
            <p className="vk-deck mt-2">{t(locale, "recipes.empty.desc")}</p>
          </div>
        ) : (
          <div
            className={
              isEmbedded
                ? "grid grid-cols-1 gap-6"
                : "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            }
          >
            {visibleRecipes.map((recipe) => {
              const isSelected = activeRecipe?.preset_id === recipe.preset_id;
              const recipeJson = getRecipeJson(recipe);
              const swatches = deriveRecipeSwatches(recipeJson ?? undefined);
              const isApplied = appliedId === recipe.preset_id;

              return (
                <article
                  key={`${recipe.source}:${recipe.preset_id}`}
                  className="flex flex-col border-t pt-4"
                  style={{
                    borderColor: isSelected
                      ? "var(--vk-text-primary)"
                      : "var(--vk-border-default)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectRecipeCard(recipe.preset_id)}
                    className="vk-editorial-card gap-2"
                  >
                    {/* Neutral-Gray Proofing Swatch Strip (--vk-canvas-proof) */}
                    <div className="vk-proof-frame relative w-full">
                      <div className="grid aspect-[16/9] w-full grid-cols-5">
                        {swatches.map((tone, idx) => (
                          <span
                            key={`${recipe.preset_id}-${idx}`}
                            aria-hidden="true"
                            style={{ backgroundColor: tone }}
                          />
                        ))}
                      </div>
                      <span
                        className="vk-tool-badge absolute right-2.5 bottom-2.5"
                        aria-hidden="true"
                      >
                        <SlidersHorizontal size={12} strokeWidth={1.75} />
                      </span>
                    </div>

                    <div className="mt-1 flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {recipe.source === "local" && (
                          <span
                            className="border px-1.5 py-0.5 font-mono text-[10px] uppercase shrink-0"
                            style={{
                              borderColor: "var(--vk-border-strong)",
                              color: "var(--vk-text-primary)",
                            }}
                          >
                            {t(locale, "recipes.badge.local")}
                          </span>
                        )}
                        <span className="vk-eyebrow font-mono truncate">
                          {recipe.category || "RECIPE"}
                        </span>
                      </div>
                      <span className="vk-meta font-mono shrink-0">
                        {recipe.preset_id}
                      </span>
                    </div>

                    <h2 className="vk-title-sm vk-editorial-card-title">
                      {recipe.name}
                    </h2>

                    {recipe.description && (
                      <p className="vk-deck line-clamp-2 text-[14px]">
                        {recipe.description}
                      </p>
                    )}
                  </button>

                  {/* Sharp Monochrome Action Row (Zero Yellow Buttons) */}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleApply(recipe)}
                      className="vk-action-btn"
                      style={
                        isApplied
                          ? {
                              borderColor: "var(--vk-status-success)",
                              color: "var(--vk-status-success)",
                            }
                          : undefined
                      }
                    >
                      {isApplied ? (
                        <>
                          <Check
                            size={13}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>{isEn ? "APPLIED" : "已应用预设"}</span>
                        </>
                      ) : (
                        <>
                          <span>{isEn ? "APPLY PRESET" : "应用预设"}</span>
                          <ArrowRight
                            size={13}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectModal(recipe.preset_id)}
                      className="vk-action-link"
                    >
                      {isEn ? "INSPECT JSON" : "检视 JSON"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Recipe Inspector Band (Featured Surface) */}
      {activeRecipe && (
        <section
          ref={inspectorRef}
          aria-label={isEn ? "Active recipe inspector" : "当前选中配方参数详情"}
          className="mt-6 border p-5 md:p-6"
          style={{
            backgroundColor: "var(--vk-bg-featured)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <div
            className="flex flex-wrap items-end justify-between gap-4 border-b pb-5"
            style={{ borderColor: "var(--vk-border-default)" }}
          >
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="vk-eyebrow">RECIPE INSPECTOR</span>
                {activeRecipe.source === "local" && (
                  <span
                    className="border px-1.5 py-0.5 font-mono text-[10px] uppercase"
                    style={{
                      borderColor: "var(--vk-border-strong)",
                      color: "var(--vk-text-primary)",
                    }}
                  >
                    {t(locale, "recipes.badge.local")}
                  </span>
                )}
                <span aria-hidden="true" className="vk-pipe-sep">
                  |
                </span>
                <span className="vk-meta font-mono">
                  {activeRecipe.preset_id}
                </span>
                {activeRecipe.derived_from && (
                  <>
                    <span aria-hidden="true" className="vk-pipe-sep">
                      |
                    </span>
                    <span className="vk-meta font-mono">
                      {t(locale, "recipes.inspector.derivedFrom", {
                        id: activeRecipe.derived_from,
                      })}
                    </span>
                  </>
                )}
              </div>
              <h2 className="vk-title-md mt-2">{activeRecipe.name}</h2>
              {activeRecipe.description && (
                <p className="vk-deck mt-1.5 max-w-2xl">
                  {activeRecipe.description}
                </p>
              )}
            </div>

            {/* Inspector Action Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {onRemixInDesigner && activeJson && (
                <button
                  type="button"
                  onClick={() =>
                    onRemixInDesigner(activeJson, activeRecipe.preset_id)
                  }
                  className="vk-action-btn"
                >
                  <SlidersHorizontal
                    size={13}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span>{t(locale, "recipes.action.remix")}</span>
                </button>
              )}

              {activeJson && (
                <button
                  type="button"
                  onClick={() =>
                    downloadRecipeJson(
                      activeJson,
                      activeRecipe.name || activeRecipe.preset_id,
                    )
                  }
                  className="vk-tag-rule"
                >
                  <Download size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "recipes.action.downloadJson")}</span>
                </button>
              )}

              {activeRecipe.source === "local" && (
                confirmDeleteId === activeRecipe.preset_id ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteLocal(activeRecipe.preset_id)}
                    className="vk-tag-rule"
                    style={{
                      borderColor: "var(--vk-status-danger)",
                      color: "var(--vk-status-danger)",
                    }}
                  >
                    <Trash2 size={13} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "recipes.action.confirmDelete")}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeRecipe.preset_id)}
                    className="vk-tag-rule"
                  >
                    <Trash2 size={13} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "recipes.action.delete")}</span>
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => handleApply(activeRecipe)}
                className="vk-action-btn"
                style={
                  appliedId === activeRecipe.preset_id
                    ? {
                        borderColor: "var(--vk-status-success)",
                        color: "var(--vk-status-success)",
                      }
                    : undefined
                }
              >
                {appliedId === activeRecipe.preset_id ? (
                  <>
                    <Check size={14} strokeWidth={1.6} aria-hidden="true" />
                    <span>{isEn ? "DISPATCHED" : "已回传宿主"}</span>
                  </>
                ) : (
                  <>
                    <span>{isEn ? "APPLY PRESET" : "应用此预设"}</span>
                    <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>

          {activeMetrics && (
            <div
              className={
                isEmbedded
                  ? "mt-6 grid grid-cols-1 gap-4"
                  : "mt-6 grid grid-cols-1 gap-4 md:grid-cols-3"
              }
            >
              {[
                {
                  title: t(locale, "recipe.group.light"),
                  items: activeMetrics.light,
                },
                {
                  title: t(locale, "recipe.group.color"),
                  items: activeMetrics.color,
                },
                {
                  title: t(locale, "recipe.group.finishing"),
                  items: activeMetrics.finishing,
                },
              ].map((group) => (
                <div
                  key={group.title}
                  className="border p-4"
                  style={{
                    backgroundColor: "var(--vk-bg-surface)",
                    borderColor: "var(--vk-border-default)",
                  }}
                >
                  <h3 className="vk-eyebrow mb-3">{group.title}</h3>
                  <dl className="space-y-2">
                    {group.items.map((metric) => (
                      <div
                        key={metric.label}
                        className="flex items-baseline justify-between gap-2 border-b pb-1.5 last:border-b-0 last:pb-0"
                        style={{ borderColor: "var(--vk-border-default)" }}
                      >
                        <dt className="vk-meta">{metric.label}</dt>
                        <dd
                          className="font-mono text-[13px] font-medium"
                          style={{ color: "var(--vk-text-primary)" }}
                        >
                          {metric.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="vk-meta font-mono">
                {isEn ? "RAW JSON" : "原始 JSON 配方"} · {activeRecipe.path}
              </div>
              {activeJson && (
                <button
                  type="button"
                  onClick={handleCopyInspectorJson}
                  className="vk-action-link"
                  style={
                    copiedJson
                      ? { color: "var(--vk-status-success)" }
                      : undefined
                  }
                >
                  {copiedJson ? (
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
              )}
            </div>
            <pre
              className="max-h-[400px] overflow-auto border p-4 font-mono text-[13px] leading-[1.65]"
              style={{
                backgroundColor: "var(--vk-bg-surface)",
                borderColor: "var(--vk-border-default)",
                color: "var(--vk-text-primary)",
                borderRadius: "var(--vk-radius-none)",
              }}
            >
              {activeJson
                ? JSON.stringify(activeJson, null, 2)
                : isEn
                  ? "Loading recipe JSON…"
                  : "正在加载配方 JSON…"}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}
