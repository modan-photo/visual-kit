import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  SlidersHorizontal,
} from "lucide-react";
import { extractRecipeMetrics } from "../components/RecipeModal";
import type { Locale } from "../config/modules";
import { t } from "../i18n";
import { copyPlainText } from "../lib/clipboard";
import { resolveContentUrl } from "../lib/paths";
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
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [loadedPresets, setLoadedPresets] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const requestedKeysRef = useRef<Set<string>>(new Set());
  const inspectorRef = useRef<HTMLElement | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of index.recipes) {
      if (r.category) set.add(r.category);
    }
    return Array.from(set);
  }, [index.recipes]);

  const visibleRecipes = useMemo(() => {
    if (activeCategory === "ALL") return index.recipes;
    return index.recipes.filter((r) => r.category === activeCategory);
  }, [activeCategory, index.recipes]);

  const activeRecipe: ContentRecipeItem | null =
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

  const activeJson = activeRecipe
    ? (loadedPresets[activeRecipe.preset_id] ?? null)
    : null;
  const activeMetrics = activeJson
    ? extractRecipeMetrics(activeJson, locale)
    : null;
  const activeDerivedFrom =
    activeRecipe?.derived_from ||
    (typeof asObj(activeJson?.meta)?.derived_from === "string"
      ? (asObj(activeJson?.meta)?.derived_from as string)
      : "");

  const handleSelectRecipeCard = (recipeId: string) => {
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

  const handleApply = (recipe: ContentRecipeItem) => {
    const data = loadedPresets[recipe.preset_id];
    if (data) {
      onApplyPreset(data);
      setAppliedId(recipe.preset_id);
      setTimeout(() => setAppliedId(null), 2000);
    } else {
      onInspectModal(recipe.preset_id);
    }
  };

  return (
    <div className="vk-container py-6 md:py-8">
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
          <p className="vk-deck max-w-md">
            {isEn ? (
              <>
                Structured JSON presets from{" "}
                <code className="vk-inline-code">
                  content/03-parameters-recipes/recipes/
                </code>{" "}
                inspected on 18% neutral gray proofing swatches.
              </>
            ) : (
              <>
                来自{" "}
                <code className="vk-inline-code">
                  content/03-parameters-recipes/recipes/
                </code>{" "}
                的结构化 JSON 预设，全部色阶预览均衬于 18% 中性灰防偏色画布。
              </>
            )}
          </p>
        </div>

        {/* Sharp 0px Category Filter Rules */}
        {categories.length > 0 && (
          <div
            role="group"
            aria-label={isEn ? "Filter recipes by category" : "配方分类筛选"}
            className="vk-nav-scroll mt-5 flex flex-nowrap items-center gap-2 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setActiveCategory("ALL")}
              data-active={activeCategory === "ALL" ? "true" : "false"}
              className="vk-tag-rule shrink-0 whitespace-nowrap"
            >
              {isEn ? "ALL RECIPES" : "全部配方"}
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
          </div>
        )}
      </section>

      {/* Recipes Broadsheet Grid */}
      <section className="py-6">
        {visibleRecipes.length === 0 ? (
          <div className="py-10">
            <p className="vk-eyebrow">EMPTY ARCHIVE</p>
            <h2 className="vk-title-md mt-2">
              {isEn ? "No recipes filed yet" : "暂未收录标准配方"}
            </h2>
            <p className="vk-deck mt-2">
              {isEn
                ? "Add JSON presets under content/03-parameters-recipes/recipes/ and rebuild the content index."
                : "在 content/03-parameters-recipes/recipes/ 添加 JSON 配方后重新构建索引即可自动呈现。"}
            </p>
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
              const swatches = deriveRecipeSwatches(
                loadedPresets[recipe.preset_id],
              );
              const isApplied = appliedId === recipe.preset_id;

              return (
                <article
                  key={recipe.preset_id}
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
                      <span className="vk-eyebrow font-mono">
                        {recipe.category || "RECIPE"}
                      </span>
                      <span className="vk-meta font-mono">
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

      {/* Active Recipe Inspector Band */}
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
              <div className="flex flex-wrap items-center gap-3">
                <span className="vk-eyebrow">RECIPE INSPECTOR</span>
                <span aria-hidden="true" className="vk-pipe-sep">
                  |
                </span>
                <span className="vk-meta font-mono">
                  {activeRecipe.preset_id}
                </span>
                {activeRecipe.category && (
                  <>
                    <span aria-hidden="true" className="vk-pipe-sep">
                      |
                    </span>
                    <span className="vk-meta">{activeRecipe.category}</span>
                  </>
                )}
                {activeDerivedFrom && (
                  <>
                    <span aria-hidden="true" className="vk-pipe-sep">
                      |
                    </span>
                    <span className="vk-meta font-mono">
                      {t(locale, "recipes.inspector.derivedFrom", {
                        id: activeDerivedFrom,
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
