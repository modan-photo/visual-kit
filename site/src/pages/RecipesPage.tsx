import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { extractRecipeMetrics } from "../components/RecipeModal";
import { resolveContentUrl } from "../lib/paths";
import type { ContentIndex, ContentRecipeItem } from "../types/content";
import type { VisualKitMode } from "../types/contract";

interface RecipesPageProps {
  index: ContentIndex;
  mode: VisualKitMode;
  assetBaseUrl?: string;
  selectedRecipeId?: string;
  onSelectRecipe: (recipeId: string) => void;
  onApplyPreset: (preset: Record<string, unknown>) => void;
  onInspectModal: (recipeRef: string) => void;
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

export function RecipesPage({
  index,
  mode,
  assetBaseUrl,
  selectedRecipeId,
  onSelectRecipe,
  onApplyPreset,
  onInspectModal,
}: RecipesPageProps) {
  const isEmbedded = mode === "embedded";
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [loadedPresets, setLoadedPresets] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const requestedKeysRef = useRef<Set<string>>(new Set());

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

  // Fetch recipe JSONs so tonal previews and parameter summaries display smoothly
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
  const activeMetrics = activeJson ? extractRecipeMetrics(activeJson) : null;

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
    <div>
      {/* Gallery Header & Frameless Recipe Cards (Surface: --vk-bg-base) */}
      <section
        style={{
          backgroundColor: "var(--vk-bg-base)",
          paddingTop: "var(--vk-space-l)",
          paddingBottom: "var(--vk-space-xl)",
        }}
      >
        <div
          className="mx-auto max-w-[1200px]"
          style={{ paddingInline: "var(--vk-container-px)" }}
        >
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="vk-module-label">STANDARDIZED RECIPES</p>
              <h1 className="vk-hero-title mt-2">标准调色配方库</h1>
            </div>
            <p className="vk-body-text max-w-md">
              来自{" "}
              <code className="font-mono">
                content/03-parameters-recipes/recipes/
              </code>{" "}
              的结构化 JSON 预设，可检视影调色彩摘要或通过{" "}
              <code className="font-mono">onApplyPreset</code> 回传宿主引擎。
            </p>
          </div>

          {/* Borderless 60px Pill Filter Row */}
          {categories.length > 0 && (
            <div
              role="group"
              aria-label="配方分类筛选"
              className="mb-10 flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                onClick={() => setActiveCategory("ALL")}
                data-active={activeCategory === "ALL" ? "true" : "false"}
                className="vk-pill-filter"
              >
                全部配方
              </button>
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  data-active={activeCategory === category ? "true" : "false"}
                  className="vk-pill-filter"
                >
                  {category}
                </button>
              ))}
            </div>
          )}

          {visibleRecipes.length === 0 ? (
            <div className="py-12 text-center">
              <p className="vk-module-label">EMPTY ARCHIVE</p>
              <h2 className="vk-section-title mt-3">暂未收录标准配方</h2>
              <p className="vk-body-text mt-2">
                在{" "}
                <code className="font-mono">
                  content/03-parameters-recipes/recipes/
                </code>{" "}
                添加 JSON 配方后重新构建索引即可自动呈现。
              </p>
            </div>
          ) : (
            <div
              className={
                isEmbedded
                  ? "grid grid-cols-1 gap-y-8"
                  : "grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"
              }
            >
              {visibleRecipes.map((recipe) => {
                const isSelected = activeRecipe?.preset_id === recipe.preset_id;
                const swatches = deriveRecipeSwatches(
                  loadedPresets[recipe.preset_id],
                );
                const isApplied = appliedId === recipe.preset_id;

                return (
                  <article key={recipe.preset_id} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => onSelectRecipe(recipe.preset_id)}
                      className="vk-gallery-card w-full"
                    >
                      {/* Large Neutral-Gray Proofing Swatch Preview (0px radius) */}
                      <div className="vk-gallery-media vk-proof-frame w-full">
                        <div className="grid aspect-[16/9] w-full grid-cols-5">
                          {swatches.map((tone, idx) => (
                            <span
                              key={`${recipe.preset_id}-${idx}`}
                              aria-hidden="true"
                              style={{ backgroundColor: tone }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* 13px Category & Preset ID Meta */}
                      <div className="vk-meta-label mt-3 flex items-center justify-between gap-2 font-mono">
                        <span>{recipe.preset_id}</span>
                        <span>{recipe.category || "RECIPE"}</span>
                      </div>

                      {/* 15px Weight 500 Recipe Title */}
                      <h2
                        className="vk-item-title vk-gallery-card-title mt-1.5 transition-colors"
                        style={
                          isSelected
                            ? { color: "var(--vk-primary-text)" }
                            : undefined
                        }
                      >
                        {recipe.name}
                      </h2>

                      {recipe.description && (
                        <p className="vk-body-text mt-1 line-clamp-2">
                          {recipe.description}
                        </p>
                      )}
                    </button>

                    {/* Buttonless Plain Text Action Row */}
                    <div className="mt-3 flex flex-wrap items-center gap-6">
                      <button
                        type="button"
                        onClick={() => handleApply(recipe)}
                        className="vk-link vk-link-accent"
                        style={
                          isApplied
                            ? { color: "var(--vk-status-success)" }
                            : undefined
                        }
                      >
                        {isApplied ? (
                          <>
                            <Check
                              size={13}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>已应用预设</span>
                          </>
                        ) : (
                          <>
                            <span>应用预设</span>
                            <ArrowRight
                              size={13}
                              strokeWidth={1.35}
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onInspectModal(recipe.preset_id)}
                        className="vk-link-subtle"
                      >
                        检视 JSON
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Active Recipe Inspector Band (Alternating Surface: --vk-bg-surface) */}
      {activeRecipe && (
        <section
          aria-label="当前选中配方参数详情"
          className="vk-section-space border-t"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <div
            className="mx-auto max-w-[1200px]"
            style={{ paddingInline: "var(--vk-container-px)" }}
          >
            <div
              className="flex flex-wrap items-end justify-between gap-4 border-b pb-6"
              style={{ borderColor: "var(--vk-border-default)" }}
            >
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="vk-module-label"
                    style={{ color: "var(--vk-primary-text)" }}
                  >
                    RECIPE INSPECTOR
                  </span>
                  <span className="vk-meta-label font-mono">
                    {activeRecipe.preset_id}
                  </span>
                  {activeRecipe.category && (
                    <span className="vk-meta-label">
                      {activeRecipe.category}
                    </span>
                  )}
                </div>
                <h2 className="vk-section-title mt-2">{activeRecipe.name}</h2>
                {activeRecipe.description && (
                  <p className="vk-body-text mt-2 max-w-2xl">
                    {activeRecipe.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleApply(activeRecipe)}
                className="vk-link vk-link-accent"
                style={
                  appliedId === activeRecipe.preset_id
                    ? { color: "var(--vk-status-success)" }
                    : undefined
                }
              >
                {appliedId === activeRecipe.preset_id ? (
                  <>
                    <Check size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>已回传宿主</span>
                  </>
                ) : (
                  <>
                    <span>应用此预设</span>
                    <ArrowRight
                      size={14}
                      strokeWidth={1.35}
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </div>

            {activeMetrics && (
              <div
                className={
                  isEmbedded
                    ? "mt-8 grid grid-cols-1 gap-6"
                    : "mt-8 grid grid-cols-1 gap-8 md:grid-cols-3"
                }
              >
                {[
                  { title: "LIGHT · 光影参数", items: activeMetrics.light },
                  { title: "COLOR · 色彩参数", items: activeMetrics.color },
                  {
                    title: "FINISHING · 质感导出",
                    items: activeMetrics.finishing,
                  },
                ].map((group) => (
                  <div
                    key={group.title}
                    className="p-5"
                    style={{ backgroundColor: "var(--vk-bg-base)" }}
                  >
                    <h3 className="vk-meta-label mb-4">{group.title}</h3>
                    <dl className="space-y-2.5">
                      {group.items.map((metric) => (
                        <div
                          key={metric.label}
                          className="flex items-baseline justify-between gap-2 border-b pb-2 last:border-b-0 last:pb-0"
                          style={{ borderColor: "var(--vk-border-default)" }}
                        >
                          <dt className="vk-meta-label">{metric.label}</dt>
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

            <div className="mt-8">
              <div className="vk-meta-label mb-3 font-mono">
                原始 JSON 配方 · {activeRecipe.path}
              </div>
              <pre
                className="max-h-[420px] overflow-auto border p-5 font-mono text-[13px] leading-[1.7] tracking-normal"
                style={{
                  backgroundColor: "var(--vk-bg-base)",
                  borderColor: "var(--vk-border-default)",
                  color: "var(--vk-text-primary)",
                  borderRadius: "var(--vk-radius-none)",
                }}
              >
                {activeJson
                  ? JSON.stringify(activeJson, null, 2)
                  : "正在加载配方 JSON…"}
              </pre>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
