import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, RotateCcw } from "lucide-react";
import { RecipeModal } from "./components/RecipeModal";
import { TopNav } from "./components/TopNav";
import { BRAND_CONFIG, type Locale } from "./config/modules";
import { ToolEnvironmentProvider } from "./core/tool-environment";
import { t, tDynamic } from "./i18n";
import { resolveContentUrl, resolveIndexUrl } from "./lib/paths";
import { useVisualKitRouter } from "./lib/router";
import { KnowledgeBasePage } from "./pages/KnowledgeBasePage";
import { OverviewPage } from "./pages/OverviewPage";
import { RecipesPage } from "./pages/RecipesPage";
import { ToolsPage } from "./pages/ToolsPage";
import { getToolById } from "./tools/registry";
import {
  deleteCustomRecipe,
  getCustomRecipeById,
} from "./tools/shared/preset-library";
import type { ContentDocItem, ContentIndex } from "./types/content";
import type { VisualKitProps, VisualKitTheme } from "./types/contract";

const THEME_STORAGE_KEY = "visual-kit-theme";
const LOCALE_STORAGE_KEY = "visual-kit-locale";

function getInitialTheme(
  mode: "standalone" | "embedded",
  propTheme?: VisualKitTheme,
): VisualKitTheme {
  if (propTheme === "light" || propTheme === "dark") {
    return propTheme;
  }
  if (mode === "standalone" && typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return "light";
}

function getInitialLocale(mode: "standalone" | "embedded"): Locale {
  if (mode === "standalone" && typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "zh" || saved === "en") {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return "en";
}

export function App({
  mode = "standalone",
  theme: propTheme,
  assetBaseUrl,
  activeTopic,
  onTopicChange,
  onApplyPreset,
}: VisualKitProps) {
  const [internalTheme, setInternalTheme] = useState<VisualKitTheme>(() =>
    getInitialTheme(mode, propTheme),
  );
  const resolvedTheme: VisualKitTheme = propTheme ?? internalTheme;

  const [locale, setLocale] = useState<Locale>(() => getInitialLocale(mode));
  const [searchFocusTick, setSearchFocusTick] = useState(0);

  const { route, navigate } = useVisualKitRouter(mode, activeTopic);

  const [index, setIndex] = useState<ContentIndex | null>(null);
  const [indexLoading, setIndexLoading] = useState(true);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [indexReloadTick, setIndexReloadTick] = useState(0);

  const [modalPreset, setModalPreset] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [modalPresetLabel, setModalPresetLabel] = useState<string | undefined>(
    undefined,
  );
  const [modalIsLocal, setModalIsLocal] = useState(false);
  const [pendingToolPreset, setPendingToolPreset] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const recipeCacheRef = useRef<Map<string, Record<string, unknown>>>(
    new Map(),
  );
  const toastTimerRef = useRef<number | null>(null);

  // Hide global Header (Utility Bar + Body Masthead + Primary Section Nav)
  // whenever inside a concrete tool sub-item (e.g. prompt-studio, skill-studio),
  // covering both its catalog directory and inner workbench views.
  const hideGlobalHeader = route.tab === "tools" && Boolean(route.toolId);

  // Reset scroll to top when switching top-level section/module/tool without touching host window in embedded mode
  useEffect(() => {
    if (mode === "standalone") {
      if (typeof window !== "undefined" && window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    } else if (rootRef.current && rootRef.current.scrollTop > 0) {
      rootRef.current.scrollTop = 0;
    }
  }, [mode, route.moduleKey, route.tab, route.toolId, hideGlobalHeader]);

  useEffect(() => {
    if (propTheme === "light" || propTheme === "dark") {
      setInternalTheme(propTheme);
    }
  }, [propTheme]);

  useEffect(() => {
    const controller = new AbortController();
    setIndexLoading(true);
    setIndexError(null);

    const url = resolveIndexUrl(assetBaseUrl);
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} (${url})`);
        }
        return res.json() as Promise<ContentIndex>;
      })
      .then((data) => {
        setIndex(data);
        setIndexLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setIndexError(
          err instanceof Error
            ? err.message
            : "无法加载静态内容索引 content-index.json",
        );
        setIndexLoading(false);
      });

    return () => controller.abort();
  }, [assetBaseUrl, indexReloadTick]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next: VisualKitTheme = resolvedTheme === "light" ? "dark" : "light";
    setInternalTheme(next);
    if (mode === "standalone" && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
    }
  }, [mode, resolvedTheme]);

  const handleToggleLocale = useCallback(() => {
    setLocale((prev) => {
      const next: Locale = prev === "zh" ? "en" : "zh";
      if (mode === "standalone" && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  }, [mode]);

  const handleOpenSearch = useCallback(() => {
    navigate({ tab: "kb" });
    setSearchFocusTick((prev) => prev + 1);
  }, [navigate]);

  const handleSelectTopic = useCallback(
    (doc: ContentDocItem) => {
      navigate({ tab: "kb", moduleKey: doc.module, topicId: doc.id });
      onTopicChange?.(doc.id);
    },
    [navigate, onTopicChange],
  );

  const handleSelectModule = useCallback(
    (moduleKey: string) => {
      navigate({ tab: "kb", moduleKey });
    },
    [navigate],
  );

  const handleApplyPreset = useCallback(
    (preset: Record<string, unknown>) => {
      onApplyPreset?.(preset);
      const meta = preset.meta as { id?: string; name?: string } | undefined;
      const name = meta?.name || meta?.id || "Preset";
      showToast(
        onApplyPreset
          ? locale === "en"
            ? `Applied preset "${name}" to host`
            : `已应用预设「${name}」并回传宿主`
          : locale === "en"
            ? `Triggered preset "${name}" callback (standalone preview)`
            : `已触发预设「${name}」应用回调（独立预览模式）`,
      );
    },
    [locale, onApplyPreset, showToast],
  );

  const handleRemixInDesigner = useCallback(
    (preset: Record<string, unknown>, recipeId?: string) => {
      const meta = preset.meta as { id?: string } | undefined;
      const targetId = recipeId || meta?.id;
      setModalPreset(null);
      setPendingToolPreset(preset);
      navigate({
        tab: "tools",
        toolId: "preset-parser",
        recipeId: targetId,
        sourceTab: "recipes",
      });
    },
    [navigate],
  );

  const handleOpenRecipe = useCallback(
    async (recipeRef: string, autoApply = false) => {
      // Check unified local custom recipes store first
      const localMatch = getCustomRecipeById(recipeRef);
      if (localMatch) {
        const localObj = localMatch.preset as unknown as Record<string, unknown>;
        if (autoApply && onApplyPreset) {
          handleApplyPreset(localObj);
          return;
        }
        setModalPreset(localObj);
        setModalPresetLabel(localMatch.id);
        setModalIsLocal(true);
        return;
      }

      if (!index) return;
      const lowerRef = recipeRef.toLowerCase();
      const matched = index.recipes.find(
        (r) =>
          r.preset_id.toLowerCase() === lowerRef ||
          r.path.toLowerCase() === lowerRef ||
          r.path.toLowerCase().endsWith(`/${lowerRef}`) ||
          r.path.toLowerCase().endsWith(`/${lowerRef}.json`),
      );

      const relPath =
        matched?.path ??
        (recipeRef.endsWith(".json")
          ? `03-parameters-recipes/recipes/${recipeRef}`
          : `03-parameters-recipes/recipes/${recipeRef}.json`);

      const cacheKey = `${assetBaseUrl ?? ""}::${relPath}`;
      let preset = recipeCacheRef.current.get(cacheKey);

      if (!preset) {
        try {
          const url = resolveContentUrl(relPath, assetBaseUrl);
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          preset = (await res.json()) as Record<string, unknown>;
          recipeCacheRef.current.set(cacheKey, preset);
        } catch {
          showToast(
            locale === "en"
              ? `Failed to load recipe: ${recipeRef}`
              : `无法加载配方：${recipeRef}`,
          );
          return;
        }
      }

      if (autoApply && onApplyPreset) {
        handleApplyPreset(preset);
        return;
      }

      setModalPreset(preset);
      setModalPresetLabel(matched?.preset_id ?? recipeRef);
      setModalIsLocal(false);
    },
    [assetBaseUrl, handleApplyPreset, index, locale, onApplyPreset, showToast],
  );

  useEffect(() => {
    if (mode !== "standalone" || typeof document === "undefined") {
      return;
    }

    const brand = BRAND_CONFIG.label;
    if (route.tab === "overview") {
      document.title = brand;
      return;
    }

    if (route.tab === "tools") {
      const matchedTool = route.toolId ? getToolById(route.toolId) : undefined;
      document.title = matchedTool
        ? `${tDynamic(locale, matchedTool.titleKey, matchedTool.id)} — ${brand}`
        : locale === "en"
          ? `Studio — ${brand}`
          : `工具箱 — ${brand}`;
      return;
    }

    if (route.tab === "recipes") {
      const matchedRecipe = route.recipeId
        ? index?.recipes.find(
            (r) => r.preset_id.toLowerCase() === route.recipeId?.toLowerCase(),
          )
        : undefined;
      document.title = matchedRecipe
        ? `${matchedRecipe.name} — ${brand}`
        : locale === "en"
          ? `Recipes — ${brand}`
          : `参数配方库 — ${brand}`;
      return;
    }

    if (route.tab === "kb") {
      const matchedDoc = route.topicId
        ? index?.docs.find(
            (d) => d.id.toLowerCase() === route.topicId?.toLowerCase(),
          )
        : undefined;
      if (matchedDoc) {
        document.title = `${matchedDoc.title} — ${brand}`;
        return;
      }
      const matchedMod = route.moduleKey
        ? index?.modules.find((m) => m.key === route.moduleKey)
        : undefined;
      document.title = matchedMod
        ? `${matchedMod.title} — ${brand}`
        : locale === "en"
          ? `Archive — ${brand}`
          : `知识库 — ${brand}`;
    }
  }, [
    index,
    locale,
    mode,
    route.moduleKey,
    route.recipeId,
    route.tab,
    route.toolId,
    route.topicId,
  ]);

  const activeNavModuleKey = useMemo(() => {
    if (route.tab === "recipes") {
      return "03-parameters-recipes";
    }
    if (
      route.tab === "kb" ||
      (mode === "embedded" && route.tab === "overview")
    ) {
      if (route.topicId && index) {
        const matched = index.docs.find(
          (doc) => doc.id.toLowerCase() === route.topicId?.toLowerCase(),
        );
        if (matched) return matched.module;
      }
      if (route.moduleKey) {
        return route.moduleKey;
      }
      return undefined;
    }
    return undefined;
  }, [index, mode, route.moduleKey, route.tab, route.topicId]);

  const isEn = locale === "en";

  useEffect(() => {
    if (mode === "standalone" && typeof document !== "undefined") {
      document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
    }
  }, [locale, mode]);

  return (
    <div
      ref={rootRef}
      lang={locale === "en" ? "en" : "zh-CN"}
      className="vk-root flex flex-col"
      data-vk-theme={resolvedTheme}
      data-vk-mode={mode}
      data-vk-header-hidden={hideGlobalHeader ? "true" : "false"}
    >
      {/* 3-Tier Broadsheet Header (Hidden inside module sub-item views; Collapses to Compact Utility Bar in Embedded Mode) */}
      {!hideGlobalHeader && (
        <TopNav
          mode={mode}
          locale={locale}
          activeTab={route.tab}
          activeModuleKey={activeNavModuleKey}
          activeToolId={route.tab === "tools" ? route.toolId : undefined}
          theme={resolvedTheme}
          showThemeToggle={mode === "standalone" || !propTheme}
          totalDocs={index?.totalDocs ?? 0}
          totalRecipes={index?.totalRecipes ?? 0}
          onToggleLocale={handleToggleLocale}
          onToggleTheme={handleToggleTheme}
          onOpenSearch={handleOpenSearch}
          onNavigate={navigate}
        />
      )}

      {/* Main Content (min-h-[60vh] prevents footer jump during async transitions) */}
      <main className="min-h-[60vh] flex-1">
        {indexLoading && (
          <div className="vk-container py-16 text-center">
            <span className="vk-eyebrow">
              {isEn
                ? `LOADING ${BRAND_CONFIG.masthead} ARCHIVE INDEX…`
                : `正在加载 ${BRAND_CONFIG.label} 静态内容索引…`}
            </span>
          </div>
        )}

        {!indexLoading && indexError && (
          <div className="vk-container max-w-xl py-16">
            <div
              className="border p-6"
              style={{
                backgroundColor: "var(--vk-bg-surface)",
                borderColor: "var(--vk-border-strong)",
              }}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle
                  size={16}
                  strokeWidth={1.5}
                  style={{ color: "var(--vk-status-danger)" }}
                  aria-hidden="true"
                />
                <span className="vk-eyebrow">
                  {isEn ? "INDEX ERROR" : "索引加载异常"}
                </span>
              </div>
              <h2 className="vk-title-md mt-3">
                {isEn ? "Failed to load static index" : "静态索引加载失败"}
              </h2>
              <p className="vk-meta mt-2 font-mono">{indexError}</p>
              <p className="vk-deck mt-3">
                {isEn ? (
                  <>
                    Ensure{" "}
                    <code className="vk-inline-code">
                      npm run build:content
                    </code>{" "}
                    has been executed or{" "}
                    <code className="vk-inline-code">assetBaseUrl</code> is
                    properly configured.
                  </>
                ) : (
                  <>
                    请确认已执行{" "}
                    <code className="vk-inline-code">
                      npm run build:content
                    </code>{" "}
                    或宿主已正确配置{" "}
                    <code className="vk-inline-code">assetBaseUrl</code>。
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setIndexReloadTick((prev) => prev + 1)}
                className="vk-action-btn mt-4"
              >
                <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "common.retry")}</span>
              </button>
            </div>
          </div>
        )}

        {!indexLoading && !indexError && index && (
          <ToolEnvironmentProvider
            value={{
              index,
              locale,
              assetBaseUrl,
              hostMode: mode,
              theme: resolvedTheme,
            }}
          >
            {route.tab === "overview" && mode === "standalone" && (
              <OverviewPage
                index={index}
                locale={locale}
                assetBaseUrl={assetBaseUrl}
                onNavigate={navigate}
                onOpenRecipe={handleOpenRecipe}
              />
            )}

            {(route.tab === "kb" ||
              (mode === "embedded" && route.tab === "overview")) && (
              <KnowledgeBasePage
                index={index}
                mode={mode}
                locale={locale}
                assetBaseUrl={assetBaseUrl}
                selectedModuleKey={route.moduleKey}
                selectedTopicId={route.topicId}
                searchFocusTick={searchFocusTick}
                hasHostApplyHandler={Boolean(onApplyPreset)}
                onSelectTopic={handleSelectTopic}
                onSelectModule={handleSelectModule}
                onOpenRecipe={handleOpenRecipe}
                onOpenTools={(toolId, sourceDocId) =>
                  navigate({ tab: "tools", toolId, sourceDocId })
                }
              />
            )}

            {route.tab === "recipes" && (
              <RecipesPage
                index={index}
                mode={mode}
                locale={locale}
                assetBaseUrl={assetBaseUrl}
                selectedRecipeId={route.recipeId}
                onSelectRecipe={(recipeId) =>
                  navigate({ tab: "recipes", recipeId })
                }
                onApplyPreset={handleApplyPreset}
                onInspectModal={(recipeRef) =>
                  handleOpenRecipe(recipeRef, false)
                }
                onRemixInDesigner={handleRemixInDesigner}
              />
            )}

            {route.tab === "tools" && (
              <ToolsPage
                index={index}
                mode={mode}
                locale={locale}
                assetBaseUrl={assetBaseUrl}
                selectedToolId={route.toolId}
                sourceDocId={route.sourceDocId}
                sourceTab={route.sourceTab}
                recipeId={route.recipeId}
                initialPreset={
                  route.toolId === "preset-parser" ? pendingToolPreset : null
                }
                promptId={route.promptId}
                skillId={route.skillId}
                onNavigate={navigate}
              />
            )}
          </ToolEnvironmentProvider>
        )}
      </main>

      {/* Broadsheet Colophon Footer (Standalone Mode) */}
      {mode === "standalone" && (
        <footer
          className="border-t py-6"
          style={{
            borderColor: "var(--vk-border-default)",
            backgroundColor: "var(--vk-bg-surface)",
            paddingBottom: "calc(24px + var(--vk-safe-bottom))",
          }}
        >
          <div className="vk-container flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="text-[14px] font-bold tracking-[-0.02em] uppercase"
                style={{
                  fontFamily: "var(--vk-font-serif)",
                  color: "var(--vk-text-primary)",
                }}
              >
                {BRAND_CONFIG.masthead}
              </span>
              <span aria-hidden="true" className="vk-pipe-sep">
                |
              </span>
              <span className="vk-meta">
                {isEn ? BRAND_CONFIG.taglineEn : BRAND_CONFIG.taglineZh}
              </span>
            </div>
            <span className="vk-meta font-mono">
              {index
                ? isEn
                  ? `${index.totalDocs} NOTES · ${index.totalRecipes} RECIPES · PROOFING 18% GRAY`
                  : `已索引 ${index.totalDocs} 篇文档 · ${index.totalRecipes} 组配方 · 18% 灰防偏色校色`
                : "EDITORIAL BROADSHEET · 0% SATURATION NEUTRALS"}
            </span>
          </div>
        </footer>
      )}

      {/* Recipe Parameter Preview Modal */}
      <RecipeModal
        preset={modalPreset}
        presetLabel={modalPresetLabel}
        isLocal={modalIsLocal}
        locale={locale}
        mode={mode}
        onClose={() => setModalPreset(null)}
        onApplyPreset={handleApplyPreset}
        onRemixInDesigner={(p) =>
          handleRemixInDesigner(p, modalPresetLabel)
        }
        onDeleteLocal={
          modalIsLocal && modalPresetLabel
            ? () => {
                deleteCustomRecipe(modalPresetLabel);
                setModalPreset(null);
              }
            : undefined
        }
      />

      {/* Sharp Zero-Shadow Status Notice */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="vk-toast fixed right-4 bottom-4 z-50 flex items-center gap-2.5 border px-4 py-3"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-strong)",
            borderRadius: "var(--vk-radius-none)",
          }}
        >
          <Check
            size={14}
            strokeWidth={1.75}
            className="shrink-0"
            style={{ color: "var(--vk-status-success)" }}
            aria-hidden="true"
          />
          <span
            className="vk-ui-label"
            style={{ color: "var(--vk-text-primary)" }}
          >
            {toastMessage}
          </span>
        </div>
      )}
    </div>
  );
}
