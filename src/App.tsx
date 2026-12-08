import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { RecipeModal } from "./components/RecipeModal";
import { TopNav } from "./components/TopNav";
import { BRAND_CONFIG } from "./config/modules";
import { resolveContentUrl, resolveIndexUrl } from "./lib/paths";
import { useVisualKitRouter } from "./lib/router";
import { KnowledgeBasePage } from "./pages/KnowledgeBasePage";
import { OverviewPage } from "./pages/OverviewPage";
import { RecipesPage } from "./pages/RecipesPage";
import { ToolsPage } from "./pages/ToolsPage";
import type { ContentDocItem, ContentIndex } from "./types/content";
import type { VisualKitProps, VisualKitTheme } from "./types/contract";

const THEME_STORAGE_KEY = "visual-kit-theme";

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

  const { route, navigate } = useVisualKitRouter(mode, activeTopic);

  const [index, setIndex] = useState<ContentIndex | null>(null);
  const [indexLoading, setIndexLoading] = useState(true);
  const [indexError, setIndexError] = useState<string | null>(null);

  const [modalPreset, setModalPreset] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [modalPresetLabel, setModalPresetLabel] = useState<string | undefined>(
    undefined,
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const recipeCacheRef = useRef<Map<string, Record<string, unknown>>>(
    new Map(),
  );
  const toastTimerRef = useRef<number | null>(null);

  // Sync theme if controlled prop changes
  useEffect(() => {
    if (propTheme === "light" || propTheme === "dark") {
      setInternalTheme(propTheme);
    }
  }, [propTheme]);

  // Load static content-index.json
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
  }, [assetBaseUrl]);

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
      const name = meta?.name || meta?.id || "预设配方";
      showToast(
        onApplyPreset
          ? `已应用预设「${name}」并回传宿主`
          : `已触发预设「${name}」应用回调（独立预览模式）`,
      );
    },
    [onApplyPreset, showToast],
  );

  const handleOpenRecipe = useCallback(
    async (recipeRef: string, autoApply = false) => {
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
          showToast(`无法加载配方：${recipeRef}`);
          return;
        }
      }

      if (autoApply && onApplyPreset) {
        handleApplyPreset(preset);
        return;
      }

      setModalPreset(preset);
      setModalPresetLabel(matched?.preset_id ?? recipeRef);
    },
    [assetBaseUrl, handleApplyPreset, index, onApplyPreset, showToast],
  );

  // Sync document.title in standalone mode only (never mutate host title in embedded mode)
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
      document.title = `工具箱 — ${brand}`;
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
        : `知识库 — ${brand}`;
    }
  }, [index, mode, route.moduleKey, route.recipeId, route.tab, route.topicId]);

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
      return index?.docs[0]?.module;
    }
    return undefined;
  }, [index, mode, route.moduleKey, route.tab, route.topicId]);

  return (
    <div
      className="vk-root flex flex-col"
      data-vk-theme={resolvedTheme}
      data-vk-mode={mode}
    >
      {/* Unified Flat Serif Navbar (shared by standalone & embedded modes) */}
      <TopNav
        mode={mode}
        activeTab={route.tab}
        activeModuleKey={activeNavModuleKey}
        theme={resolvedTheme}
        showThemeToggle={mode === "standalone" || !propTheme}
        onToggleTheme={handleToggleTheme}
        onNavigate={navigate}
      />

      {/* Main Content */}
      <main className="flex-1">
        {indexLoading && (
          <div
            className="mx-auto max-w-[1200px] text-center"
            style={{
              paddingInline: "var(--vk-container-px)",
              paddingBlock: "var(--vk-space-xl)",
            }}
          >
            <span className="vk-meta-label">
              正在加载 {BRAND_CONFIG.label} 静态内容索引…
            </span>
          </div>
        )}

        {!indexLoading && indexError && (
          <div
            className="mx-auto max-w-xl text-center"
            style={{
              paddingInline: "var(--vk-container-px)",
              paddingBlock: "var(--vk-space-xl)",
            }}
          >
            <div
              className="border p-8"
              style={{
                backgroundColor: "var(--vk-bg-surface)",
                borderColor: "var(--vk-border-default)",
              }}
            >
              <AlertTriangle
                size={20}
                strokeWidth={1.35}
                className="mx-auto"
                style={{ color: "var(--vk-status-danger)" }}
                aria-hidden="true"
              />
              <h2 className="vk-section-title mt-4">静态索引加载失败</h2>
              <p className="vk-meta-label mt-3 font-mono">{indexError}</p>
              <p className="vk-body-text mt-3">
                请确认已执行{" "}
                <code className="font-mono">npm run build:content</code>{" "}
                或宿主已正确配置 <code className="font-mono">assetBaseUrl</code>
                。
              </p>
            </div>
          </div>
        )}

        {!indexLoading && !indexError && index && (
          <>
            {route.tab === "overview" && mode === "standalone" && (
              <OverviewPage index={index} onNavigate={navigate} />
            )}

            {(route.tab === "kb" ||
              (mode === "embedded" && route.tab === "overview")) && (
              <KnowledgeBasePage
                index={index}
                mode={mode}
                assetBaseUrl={assetBaseUrl}
                selectedModuleKey={route.moduleKey}
                selectedTopicId={route.topicId}
                hasHostApplyHandler={Boolean(onApplyPreset)}
                onSelectTopic={handleSelectTopic}
                onSelectModule={handleSelectModule}
                onOpenRecipe={handleOpenRecipe}
              />
            )}

            {route.tab === "recipes" && (
              <RecipesPage
                index={index}
                mode={mode}
                assetBaseUrl={assetBaseUrl}
                selectedRecipeId={route.recipeId}
                onSelectRecipe={(recipeId) =>
                  navigate({ tab: "recipes", recipeId })
                }
                onApplyPreset={handleApplyPreset}
                onInspectModal={(recipeRef) =>
                  handleOpenRecipe(recipeRef, false)
                }
              />
            )}

            {route.tab === "tools" && (
              <ToolsPage mode={mode} onNavigate={navigate} />
            )}
          </>
        )}
      </main>

      {/* Standalone Footer (Surface Contrast, Hairline Top Border) */}
      {mode === "standalone" && (
        <footer
          className="border-t"
          style={{
            borderColor: "var(--vk-border-default)",
            backgroundColor: "var(--vk-bg-surface)",
            paddingBlock: "var(--vk-space-m)",
          }}
        >
          <div
            className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3"
            style={{ paddingInline: "var(--vk-container-px)" }}
          >
            <span
              className="vk-meta-label"
              style={{
                fontFamily: "var(--vk-font-serif)",
                fontSize: "14px",
                letterSpacing: "0.04em",
                color: "var(--vk-text-secondary)",
              }}
            >
              © {BRAND_CONFIG.label}
            </span>
            <span className="vk-meta-label">
              {index
                ? `已索引 ${index.totalDocs} 篇文档 · ${index.totalRecipes} 组标准配方`
                : "0% 饱和度纯中性灰防偏色界面"}
            </span>
          </div>
        </footer>
      )}

      {/* Recipe Parameter Preview Modal */}
      <RecipeModal
        preset={modalPreset}
        presetLabel={modalPresetLabel}
        onClose={() => setModalPreset(null)}
        onApplyPreset={handleApplyPreset}
      />

      {/* Flat Level-0 Toast Notification (Zero Shadow, Zero Radius) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2.5 border px-4 py-3"
          style={{
            backgroundColor: "var(--vk-bg-elevated)",
            borderColor: "var(--vk-border-default)",
            borderRadius: "var(--vk-radius-none)",
          }}
        >
          <Check
            size={14}
            strokeWidth={1.5}
            className="shrink-0"
            style={{ color: "var(--vk-status-success)" }}
            aria-hidden="true"
          />
          <span
            className="vk-meta-label"
            style={{ color: "var(--vk-text-primary)" }}
          >
            {toastMessage}
          </span>
        </div>
      )}
    </div>
  );
}
