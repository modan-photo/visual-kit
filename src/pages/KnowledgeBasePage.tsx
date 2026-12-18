import { useEffect, useMemo, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";
import { DialogShell } from "../components/DialogShell";
import { getModuleEyebrow, type Locale } from "../config/modules";
import { getToolsForDoc } from "../core/content-tool-bridge";
import { t, tDynamic } from "../i18n";
import {
  formatFeaturePotential,
  formatStatusLabel,
  formatSubModuleLabel,
  stripFrontmatter,
} from "../lib/markdown";
import {
  resolveContentUrl,
  resolveMarkdownImageSrc,
  resolveRelativeContentPath,
} from "../lib/paths";
import type {
  ContentDocItem,
  ContentIndex,
  ContentModuleMeta,
  ContentRecipeItem,
} from "../types/content";
import type { VisualKitMode } from "../types/contract";

interface KnowledgeBasePageProps {
  index: ContentIndex;
  mode: VisualKitMode;
  locale: Locale;
  assetBaseUrl?: string;
  selectedModuleKey?: string;
  selectedTopicId?: string;
  searchFocusTick?: number;
  hasHostApplyHandler: boolean;
  onSelectTopic: (doc: ContentDocItem) => void;
  onSelectModule: (moduleKey: string) => void;
  onOpenRecipe: (recipeRef: string, autoApply?: boolean) => void;
  onOpenTools: (toolId?: string, sourceDocId?: string) => void;
}

export function KnowledgeBasePage({
  index,
  mode,
  locale,
  assetBaseUrl,
  selectedModuleKey,
  selectedTopicId,
  searchFocusTick = 0,
  hasHostApplyHandler,
  onSelectTopic,
  onSelectModule,
  onOpenRecipe,
  onOpenTools,
}: KnowledgeBasePageProps) {
  const isEmbedded = mode === "embedded";
  const isEn = locale === "en";
  const [query, setQuery] = useState("");
  const [embeddedDirOpen, setEmbeddedDirOpen] = useState(false);
  const [mobileDirOpen, setMobileDirOpen] = useState(false);
  const [expandedModuleKey, setExpandedModuleKey] = useState<string | null>(
    null,
  );
  const [markdownBody, setMarkdownBody] = useState<string>("");
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docReloadTick, setDocReloadTick] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const docCacheRef = useRef<Map<string, string>>(new Map());
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchFocusTick === 0) return;
    if (isEmbedded) {
      setEmbeddedDirOpen(true);
    } else if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileDirOpen(true);
    }
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
  }, [isEmbedded, searchFocusTick]);

  const docById = useMemo(() => {
    const map = new Map<string, ContentDocItem>();
    for (const doc of index.docs) {
      map.set(doc.id, doc);
    }
    return map;
  }, [index.docs]);

  const docByPath = useMemo(() => {
    const map = new Map<string, ContentDocItem>();
    for (const doc of index.docs) {
      map.set(doc.path.toLowerCase(), doc);
    }
    return map;
  }, [index.docs]);

  const recipeByRef = useMemo(() => {
    const map = new Map<string, ContentRecipeItem>();
    for (const recipe of index.recipes) {
      map.set(recipe.preset_id.toLowerCase(), recipe);
      map.set(recipe.path.toLowerCase(), recipe);
      const basename = recipe.path.split("/").pop()?.toLowerCase();
      if (basename) map.set(basename, recipe);
    }
    return map;
  }, [index.recipes]);

  const { activeDoc, missingTopicId, activeEmptyModule } = useMemo(() => {
    if (selectedTopicId) {
      const exact =
        docById.get(selectedTopicId) ??
        index.docs.find(
          (d) => d.id.toLowerCase() === selectedTopicId.toLowerCase(),
        );
      if (exact) {
        return {
          activeDoc: exact,
          missingTopicId: null,
          activeEmptyModule: null,
        };
      }
      return {
        activeDoc: null,
        missingTopicId: selectedTopicId,
        activeEmptyModule: null,
      };
    }

    if (selectedModuleKey) {
      const moduleMeta =
        index.modules.find((m) => m.key === selectedModuleKey) ?? null;
      const firstInModule = index.docs.find(
        (d) => d.module === selectedModuleKey,
      );
      if (firstInModule) {
        return {
          activeDoc: firstInModule,
          missingTopicId: null,
          activeEmptyModule: null,
        };
      }
      return {
        activeDoc: null,
        missingTopicId: null,
        activeEmptyModule: moduleMeta,
      };
    }

    return {
      activeDoc: index.docs[0] ?? null,
      missingTopicId: null,
      activeEmptyModule: null,
    };
  }, [docById, index.docs, index.modules, selectedModuleKey, selectedTopicId]);

  const activeModuleTarget = activeDoc?.module ?? selectedModuleKey ?? null;

  useEffect(() => {
    if (activeModuleTarget) {
      setExpandedModuleKey(activeModuleTarget);
    }
  }, [activeModuleTarget]);

  const linkedTools = useMemo(
    () => (activeDoc ? getToolsForDoc(activeDoc) : []),
    [activeDoc],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredDocs = useMemo(() => {
    if (!normalizedQuery) return index.docs;
    return index.docs.filter((doc) => {
      const haystack = [
        doc.id,
        doc.title,
        doc.summary,
        doc.module,
        doc.sub_module,
        doc.target_feature,
        ...doc.tags,
        ...doc.linked_tools,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [index.docs, normalizedQuery]);

  const groupedTree = useMemo(() => {
    const docsByMod = new Map<string, ContentDocItem[]>();
    for (const doc of filteredDocs) {
      const list = docsByMod.get(doc.module) ?? [];
      list.push(doc);
      docsByMod.set(doc.module, list);
    }

    const result: Array<{
      module: ContentModuleMeta;
      subGroups: Array<{ subModule: string; docs: ContentDocItem[] }>;
      matchedCount: number;
    }> = [];

    for (const mod of index.modules) {
      const list = docsByMod.get(mod.key) ?? [];
      if (normalizedQuery && list.length === 0) {
        continue;
      }

      const subMap = new Map<string, ContentDocItem[]>();
      for (const doc of list) {
        const key = doc.sub_module || "";
        const subList = subMap.get(key) ?? [];
        subList.push(doc);
        subMap.set(key, subList);
      }

      const subGroups = Array.from(subMap.entries()).map(
        ([subModule, docs]) => ({
          subModule,
          docs,
        }),
      );

      result.push({
        module: mod,
        subGroups,
        matchedCount: list.length,
      });
    }

    return result;
  }, [filteredDocs, index.modules, normalizedQuery]);

  useEffect(() => {
    if (!activeDoc) {
      setMarkdownBody("");
      setDocError(null);
      setDocLoading(false);
      return;
    }

    const cacheKey = `${assetBaseUrl ?? ""}::${activeDoc.path}`;
    const cached = docCacheRef.current.get(cacheKey);
    if (cached !== undefined) {
      setMarkdownBody(cached);
      setDocError(null);
      setDocLoading(false);
      return;
    }

    const controller = new AbortController();
    setDocLoading(true);
    setDocError(null);

    const url = resolveContentUrl(activeDoc.path, assetBaseUrl);
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} (${url})`);
        }
        return res.text();
      })
      .then((raw) => {
        const body = stripFrontmatter(raw);
        docCacheRef.current.set(cacheKey, body);
        setMarkdownBody(body);
        setDocLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setDocError(
          err instanceof Error
            ? err.message
            : isEn
              ? "Failed to load document content."
              : "加载文档内容失败，请重试。",
        );
        setDocLoading(false);
      });

    return () => controller.abort();
  }, [activeDoc, assetBaseUrl, docReloadTick, isEn]);

  const toggleModuleAccordion = (moduleKey: string) => {
    setExpandedModuleKey((prev) => (prev === moduleKey ? null : moduleKey));
  };

  const handlePickTopic = (doc: ContentDocItem) => {
    onSelectTopic(doc);
    if (isEmbedded) {
      setEmbeddedDirOpen(false);
    } else {
      setMobileDirOpen(false);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const activeModuleMeta = activeDoc
    ? index.modules.find((m) => m.key === activeDoc.module)
    : activeEmptyModule;

  const activeEyebrow = activeDoc
    ? getModuleEyebrow(activeDoc.module)
    : activeEmptyModule
      ? getModuleEyebrow(activeEmptyModule.key)
      : "ARCHIVE";

  const hasToolsOrRecipes =
    Boolean(activeDoc) &&
    (linkedTools.length > 0 || (activeDoc?.linked_recipes.length ?? 0) > 0);

  const sidebarContextTitle = activeModuleMeta
    ? isEn
      ? getModuleEyebrow(activeModuleMeta.key)
      : activeModuleMeta.shortTitle
    : isEn
      ? "ARCHIVE INDEX"
      : "知识档案目录";

  const sidebarContent = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Editorial Module Context Header */}
      <div className="vk-kb-sidebar-head">
        <span className="vk-eyebrow truncate">{sidebarContextTitle}</span>
        <span className="vk-meta shrink-0 font-mono">
          {normalizedQuery
            ? `${filteredDocs.length} / ${index.totalDocs}`
            : index.totalDocs}
        </span>
      </div>

      {/* Minimalist Print-Rule Search Input */}
      <div className="vk-kb-search-wrap">
        <Search
          size={13}
          strokeWidth={1.6}
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5"
          style={{ color: "var(--vk-text-secondary)" }}
        />
        <input
          ref={searchInputRef}
          type="text"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            isEn ? "Search title, tag or ID…" : "搜索标题、标签或 ID…"
          }
          aria-label={isEn ? "Search archive" : "搜索知识库文档"}
          className="vk-kb-search-input"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={isEn ? "Clear query" : "清空搜索词"}
            className="vk-utility-icon-btn vk-icon-touch absolute right-0"
          >
            <X size={13} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>

      {normalizedQuery && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="vk-meta font-mono">
            {isEn
              ? `${filteredDocs.length} MATCHED`
              : `匹配 ${filteredDocs.length} 篇`}
          </span>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="vk-action-link"
          >
            {isEn ? "RESET" : "重置"}
          </button>
        </div>
      )}

      {/* Hairline Broadsheet Directory Tree (Hidden Scrollbar + Single-Open Accordion) */}
      <nav
        aria-label={isEn ? "Directory tree" : "文档目录树"}
        className="vk-kb-tree vk-scrollbar-hidden"
      >
        {groupedTree.length === 0 ? (
          <div
            className="border-t py-6 text-left"
            style={{ borderColor: "var(--vk-border-default)" }}
          >
            <p className="vk-subheading font-bold">
              {isEn ? "No matching notes" : "未找到匹配文档"}
            </p>
            <p className="vk-meta mt-1.5">
              {isEn
                ? "Try exposure, white balance, SOP, or ID (e.g. TH-COL-001)."
                : "尝试搜索曝光、白平衡、SOP 或 ID（如 TH-COL-001）"}
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="vk-action-btn mt-4"
            >
              {isEn ? "CLEAR SEARCH" : "清除搜索"}
            </button>
          </div>
        ) : (
          groupedTree.map(({ module: mod, subGroups, matchedCount }) => {
            const isExpanded =
              Boolean(normalizedQuery) || expandedModuleKey === mod.key;
            const isEmptyModuleSelected =
              !activeDoc && activeEmptyModule?.key === mod.key;
            const containsActiveDoc = activeDoc?.module === mod.key;

            return (
              <div key={mod.key} className="vk-kb-mod-group">
                <button
                  type="button"
                  aria-expanded={mod.docCount > 0 ? isExpanded : undefined}
                  onClick={() => {
                    if (mod.docCount === 0) {
                      setExpandedModuleKey(null);
                      onSelectModule(mod.key);
                      if (isEmbedded) setEmbeddedDirOpen(false);
                      else setMobileDirOpen(false);
                    } else {
                      toggleModuleAccordion(mod.key);
                    }
                  }}
                  className="vk-kb-mod-btn"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {isExpanded ? (
                      <ChevronDown
                        size={13}
                        strokeWidth={1.5}
                        aria-hidden="true"
                        className="shrink-0"
                        style={{ color: "var(--vk-text-secondary)" }}
                      />
                    ) : (
                      <ChevronRight
                        size={13}
                        strokeWidth={1.5}
                        aria-hidden="true"
                        className="shrink-0"
                        style={{ color: "var(--vk-text-secondary)" }}
                      />
                    )}
                    <span
                      className={`vk-eyebrow truncate ${isEmptyModuleSelected ? "font-bold underline" : containsActiveDoc ? "font-bold" : ""}`}
                    >
                      {mod.shortTitle}
                    </span>
                  </span>
                  <span
                    className="vk-meta shrink-0 font-mono"
                    style={
                      containsActiveDoc
                        ? { color: "var(--vk-text-primary)", fontWeight: 700 }
                        : { color: "var(--vk-text-secondary)" }
                    }
                  >
                    {matchedCount}
                  </span>
                </button>

                {isExpanded && mod.docCount > 0 && (
                  <div className="vk-kb-mod-children">
                    {subGroups.map(({ subModule, docs }) => (
                      <div
                        key={subModule || "__root"}
                        className="vk-kb-sub-group"
                      >
                        {subModule && (
                          <div className="vk-kb-sub-label">
                            {formatSubModuleLabel(subModule)}
                          </div>
                        )}
                        <div className="vk-kb-doc-list">
                          {docs.map((doc) => {
                            const isSelected = activeDoc?.id === doc.id;
                            const hasBridge =
                              doc.linked_recipes.length > 0 ||
                              getToolsForDoc(doc).length > 0;
                            return (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => handlePickTopic(doc)}
                                aria-current={isSelected ? "page" : undefined}
                                data-active={isSelected ? "true" : "false"}
                                className="vk-kb-doc-btn"
                              >
                                <span className="vk-kb-doc-title">
                                  {doc.title}
                                </span>
                                <span className="vk-kb-doc-meta">
                                  <span>{doc.id}</span>
                                  {hasBridge && (
                                    <span
                                      aria-hidden="true"
                                      className="inline-block h-1.5 w-1.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          "var(--vk-accent-signal)",
                                      }}
                                    />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </nav>
    </div>
  );

  return (
    <div>
      {/* Mobile / Tablet Sticky Contents Trigger Bar (Standalone < 1024px) */}
      {!isEmbedded && (
        <div className="vk-kb-mobile-bar lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span className="vk-eyebrow shrink-0">{activeEyebrow}</span>
            <span aria-hidden="true" className="vk-pipe-sep shrink-0">
              |
            </span>
            <span
              className="truncate text-[14px]"
              style={{
                fontFamily: "var(--vk-font-serif)",
                color: "var(--vk-text-primary)",
              }}
            >
              {activeDoc?.title ??
                activeEmptyModule?.shortTitle ??
                sidebarContextTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileDirOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={mobileDirOpen}
            aria-label={t(locale, "kb.openContents")}
            className="vk-action-btn shrink-0"
          >
            <List size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "kb.contents")}</span>
          </button>
        </div>
      )}

      <div
        className={
          isEmbedded
            ? "vk-container py-5"
            : "vk-container py-6 md:py-12"
        }
      >
      {/* Embedded Mode Collapsible Directory Drawer */}
      {isEmbedded && (
        <div
          className="mb-5 border-b pb-3"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <button
            type="button"
            onClick={() => setEmbeddedDirOpen((prev) => !prev)}
            aria-expanded={embeddedDirOpen}
            className="vk-kb-drawer-toggle"
          >
            <span className="vk-eyebrow">
              {isEn
                ? `ARCHIVE INDEX · ${index.totalDocs} NOTES`
                : `文档目录 · 共 ${index.totalDocs} 篇`}
            </span>
            <ChevronDown
              size={14}
              strokeWidth={1.6}
              aria-hidden="true"
              className={`shrink-0 transition-transform ${embeddedDirOpen ? "rotate-180" : ""}`}
            />
          </button>
          {embeddedDirOpen && <div className="mt-3">{sidebarContent}</div>}
        </div>
      )}

      <div
        className={
          isEmbedded
            ? "grid grid-cols-1 items-start gap-6"
            : "grid grid-cols-1 items-start gap-10 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-14"
        }
      >
        {/* Left Frameless Hairline Directory Column (Standalone Desktop >= 1024px) */}
        {!isEmbedded && (
          <aside
            aria-label={isEn ? "Archive navigation" : "知识库目录导航"}
            className="vk-kb-sidebar hidden lg:flex lg:border-r lg:pr-7"
            style={{
              borderColor: "var(--vk-border-subtle)",
            }}
          >
            {sidebarContent}
          </aside>
        )}

        {/* Right Editorial Reading Column (68ch Gallery Measure + Natural Right Whitespace) */}
        <section
          aria-label={isEn ? "Article reading pane" : "文档阅读区"}
          className="w-full min-w-0"
          style={{ maxWidth: "var(--vk-prose-max-width)" }}
        >
          {missingTopicId && (
            <div className="py-10">
              <p className="vk-eyebrow">NOT FOUND</p>
              <h2 className="vk-title-md mt-2">
                {isEn
                  ? `Note "${missingTopicId}" not found`
                  : `未找到编号为 ${missingTopicId} 的知识文档`}
              </h2>
              <p className="vk-deck mt-2">
                {isEn
                  ? "Verify that activeTopic matches a unique Frontmatter id in content/."
                  : "请确认宿主传入的 activeTopic 与 content/ Frontmatter 中的唯一 id 一致。"}
              </p>
              {index.docs[0] && (
                <button
                  type="button"
                  onClick={() => handlePickTopic(index.docs[0])}
                  className="vk-action-btn mt-5"
                >
                  <span>
                    {isEn
                      ? `OPEN FIRST NOTE (${index.docs[0].id})`
                      : `打开首篇文档（${index.docs[0].id}）`}
                  </span>
                  <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {!missingTopicId && !activeDoc && activeEmptyModule && (
            <div className="py-10">
              <p className="vk-eyebrow">{activeEyebrow}</p>
              <h2 className="vk-title-md mt-2">
                {isEn
                  ? `No notes filed in "${activeEmptyModule.title}" yet`
                  : `「${activeEmptyModule.title}」暂未收录文档`}
              </h2>
              <p className="vk-deck mt-2">{activeEmptyModule.description}</p>
              {index.docs[0] && (
                <button
                  type="button"
                  onClick={() => handlePickTopic(index.docs[0])}
                  className="vk-action-btn mt-5"
                >
                  <span>{isEn ? "BROWSE ARCHIVE" : "浏览已有知识文档"}</span>
                  <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {activeDoc && (
            <article>
              {/* Gallery Editorial Article Header */}
              <header
                className="border-b pb-6"
                style={{ borderColor: "var(--vk-border-subtle)" }}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="vk-eyebrow">{activeEyebrow}</span>
                  <span aria-hidden="true" className="vk-pipe-sep">
                    |
                  </span>
                  <span className="vk-meta font-mono">{activeDoc.id}</span>
                  <span aria-hidden="true" className="vk-pipe-sep">
                    |
                  </span>
                  <span className="vk-meta">
                    {formatStatusLabel(activeDoc.status)}
                  </span>
                  {activeModuleMeta && (
                    <>
                      <span aria-hidden="true" className="vk-pipe-sep">
                        |
                      </span>
                      <span className="vk-meta">
                        {activeModuleMeta.shortTitle}
                        {activeDoc.sub_module
                          ? ` / ${formatSubModuleLabel(activeDoc.sub_module)}`
                          : ""}
                      </span>
                    </>
                  )}
                </div>

                {/* Unique Frontmatter Title (Editorial Serif 32px, Left-Aligned, -0.02em) */}
                <div className="mt-3 flex items-start gap-3">
                  <h1 className="vk-title-xl flex-1">{activeDoc.title}</h1>
                  {hasToolsOrRecipes && (
                    <span
                      className="vk-tool-badge mt-1.5"
                      title={
                        linkedTools.length > 0
                          ? isEn
                            ? "Linked interactive tool"
                            : "已关联交互工具"
                          : isEn
                            ? "Linked grading recipe"
                            : "已关联调色配方"
                      }
                    >
                      {linkedTools.length > 0 ? (
                        <Wrench
                          size={12}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <SlidersHorizontal
                          size={12}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  )}
                </div>

                {activeDoc.summary && (
                  <p className="vk-deck mt-3">{activeDoc.summary}</p>
                )}

                {/* Linked Tools & Linked Recipes (Sharp Black-Bordered Action Controls) */}
                {hasToolsOrRecipes && (
                  <div
                    className="mt-4 flex flex-wrap items-center gap-3 border p-3"
                    style={{
                      backgroundColor: "var(--vk-bg-featured)",
                      borderColor: "var(--vk-border-default)",
                    }}
                  >
                    {linkedTools.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => onOpenTools(tool.id, activeDoc.id)}
                        className="vk-action-btn"
                      >
                        <Wrench
                          size={12}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>{tDynamic(locale, tool.titleKey, tool.id)}</span>
                      </button>
                    ))}

                    {activeDoc.linked_recipes.map((recipeRef) => {
                      const matched = recipeByRef.get(recipeRef.toLowerCase());
                      const label = matched
                        ? `${matched.preset_id} · ${matched.name}`
                        : recipeRef;
                      return (
                        <div
                          key={recipeRef}
                          className="inline-flex flex-wrap items-center gap-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenRecipe(recipeRef, hasHostApplyHandler)
                            }
                            className="vk-action-btn"
                          >
                            <SlidersHorizontal
                              size={12}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                            <span>
                              {hasHostApplyHandler
                                ? `${isEn ? "APPLY" : "应用预设"}: ${label}`
                                : label}
                            </span>
                          </button>
                          {hasHostApplyHandler && (
                            <button
                              type="button"
                              onClick={() => onOpenRecipe(recipeRef, false)}
                              className="vk-action-link"
                            >
                              {isEn ? "INSPECT JSON" : "检视参数"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Tool Potential Editorial Note */}
                {activeDoc.feature_potential &&
                  activeDoc.feature_potential !== "none" &&
                  activeDoc.target_feature && (
                    <div
                      className="mt-4 border-l-2 px-4 py-2.5"
                      style={{
                        backgroundColor: "var(--vk-bg-featured)",
                        borderColor: "var(--vk-text-primary)",
                      }}
                    >
                      <span className="vk-meta font-mono uppercase">
                        {isEn ? "TOOL POTENTIAL" : "工具转化目标"} ·{" "}
                        {formatFeaturePotential(activeDoc.feature_potential)}
                      </span>
                      <div
                        className="mt-1 text-[15px] font-bold"
                        style={{
                          fontFamily: "var(--vk-font-serif)",
                          color: "var(--vk-text-primary)",
                        }}
                      >
                        {activeDoc.target_feature}
                      </div>
                    </div>
                  )}

                {/* Dominant Palette on 0% Saturation Proofing Canvas */}
                {activeDoc.dominant_palette.length > 0 && (
                  <div className="mt-5">
                    <div className="vk-eyebrow mb-2">
                      {isEn
                        ? "DOMINANT PALETTE · 18% NEUTRAL PROOFING"
                        : "DOMINANT PALETTE · 中性灰防偏色检视色卡"}
                    </div>
                    <div className="vk-proof-frame flex flex-wrap items-center gap-3">
                      {activeDoc.dominant_palette.map((colorHex, idx) => (
                        <div
                          key={`${colorHex}-${idx}`}
                          className="flex items-center gap-2 px-2 py-1"
                          style={{ backgroundColor: "var(--vk-bg-surface)" }}
                        >
                          <span
                            className="h-4 w-7 shrink-0"
                            style={{ backgroundColor: colorHex }}
                          />
                          <span
                            className="font-mono text-[12px]"
                            style={{ color: "var(--vk-text-primary)" }}
                          >
                            {colorHex}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sharp 0px Tag Filters */}
                {activeDoc.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    {activeDoc.tags.map((tag) => {
                      const isTagActive = normalizedQuery === tag.toLowerCase();
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setQuery(isTagActive ? "" : tag)}
                          data-active={isTagActive ? "true" : "false"}
                          title={`${isEn ? "Filter by" : "按标签筛选"} "${tag}"`}
                          className="vk-tag-rule"
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                )}
              </header>

              {/* Editorial Serif Markdown Body (stable min-height prevents footer jump) */}
              <div className={isEmbedded ? "mt-5 min-h-[40vh]" : "mt-8 min-h-[52vh]"}>
                {docLoading ? (
                  <div className="space-y-4 py-4" aria-busy="true">
                    <div
                      className="h-6 w-2/5"
                      style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                    />
                    <div
                      className="h-4 w-full"
                      style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                    />
                    <div
                      className="h-4 w-11/12"
                      style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                    />
                    <div
                      className="h-4 w-4/5"
                      style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                    />
                    <div
                      className="mt-6 h-40 w-full border"
                      style={{
                        backgroundColor: "var(--vk-bg-surface)",
                        borderColor: "var(--vk-border-default)",
                      }}
                    />
                    <div
                      className="h-4 w-full"
                      style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                    />
                    <div
                      className="h-4 w-3/4"
                      style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                    />
                  </div>
                ) : docError ? (
                  <div
                    className="border p-4"
                    style={{
                      backgroundColor: "var(--vk-bg-surface)",
                      borderColor: "var(--vk-border-strong)",
                    }}
                  >
                    <p
                      className="vk-ui-label"
                      style={{ color: "var(--vk-status-danger)" }}
                    >
                      {isEn ? "FAILED TO LOAD NOTE" : "文档加载失败"}
                    </p>
                    <p className="vk-meta mt-1 font-mono">{docError}</p>
                    <button
                      type="button"
                      onClick={() => setDocReloadTick((prev) => prev + 1)}
                      className="vk-action-btn mt-3"
                    >
                      <RotateCcw
                        size={13}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>{t(locale, "common.retry")}</span>
                    </button>
                  </div>
                ) : (
                  <div className="vk-prose">
                    <Markdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        table: ({ children, ...rest }) => (
                          <div className="vk-prose-table-wrap vk-scrollbar-hidden">
                            <table {...rest}>{children}</table>
                          </div>
                        ),
                        img: ({ src, alt, ...rest }) => {
                          const resolvedSrc = resolveMarkdownImageSrc(
                            src,
                            activeDoc.path,
                            assetBaseUrl,
                          );
                          return (
                            <figure className="my-6">
                              <div className="vk-proof-frame">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxImage({
                                      src: resolvedSrc,
                                      alt: alt ?? activeDoc.title,
                                    })
                                  }
                                  title={t(locale, "common.zoomImage")}
                                  aria-label={
                                    alt
                                      ? `${alt} — ${t(locale, "common.zoomImage")}`
                                      : t(locale, "common.zoomImage")
                                  }
                                  className="block w-full cursor-zoom-in border-0 bg-transparent p-0"
                                >
                                  <img
                                    src={resolvedSrc}
                                    alt={alt ?? ""}
                                    loading="lazy"
                                    {...rest}
                                  />
                                </button>
                              </div>
                              {alt && (
                                <figcaption className="vk-meta mt-2 text-left">
                                  {alt}
                                </figcaption>
                              )}
                            </figure>
                          );
                        },
                        a: ({ href, children, ...rest }) => {
                          const relContent = href
                            ? resolveRelativeContentPath(href, activeDoc.path)
                            : null;

                          if (relContent) {
                            const targetDoc = docByPath.get(
                              relContent.toLowerCase(),
                            );
                            if (targetDoc) {
                              return (
                                <a
                                  href={`#/kb?topic=${encodeURIComponent(targetDoc.id)}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handlePickTopic(targetDoc);
                                  }}
                                  {...rest}
                                >
                                  {children}
                                </a>
                              );
                            }

                            const targetRecipe = recipeByRef.get(
                              relContent.toLowerCase(),
                            );
                            if (targetRecipe) {
                              return (
                                <a
                                  href={`#/recipes/${encodeURIComponent(targetRecipe.preset_id)}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onOpenRecipe(targetRecipe.preset_id, false);
                                  }}
                                  {...rest}
                                >
                                  {children}
                                </a>
                              );
                            }
                          }

                          const isExternal = Boolean(
                            href && /^(?:https?:|\/\/)/i.test(href),
                          );
                          return (
                            <a
                              href={href}
                              target={isExternal ? "_blank" : undefined}
                              rel={
                                isExternal ? "noopener noreferrer" : undefined
                              }
                              {...rest}
                            >
                              {children}
                            </a>
                          );
                        },
                      }}
                    >
                      {markdownBody}
                    </Markdown>
                  </div>
                )}
              </div>

              {/* Gallery Colophon Source Line */}
              <footer
                className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t pt-4 font-mono"
                style={{ borderColor: "var(--vk-border-subtle)" }}
              >
                <span className="vk-meta min-w-0 break-all">
                  source: content/{activeDoc.path}
                </span>
                <span className="vk-meta shrink-0">id: {activeDoc.id}</span>
              </footer>
            </article>
          )}
        </section>
      </div>
      </div>

      {/* Mobile / Tablet Slide-Over Directory Drawer (Standalone < 1024px) */}
      {!isEmbedded && (
        <DialogShell
          open={mobileDirOpen}
          ariaLabel={t(locale, "kb.openContents")}
          variant="drawer"
          side="left"
          embedded={false}
          onClose={() => setMobileDirOpen(false)}
        >
          <div className="vk-kb-drawer-panel">
            <div className="vk-kb-drawer-head">
              <span className="vk-eyebrow">{t(locale, "kb.contents")}</span>
              <button
                type="button"
                onClick={() => setMobileDirOpen(false)}
                aria-label={t(locale, "kb.closeContents")}
                className="vk-utility-icon-btn vk-icon-touch shrink-0"
              >
                <X size={16} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
            <div className="vk-kb-drawer-body">{sidebarContent}</div>
          </div>
        </DialogShell>
      )}

      {/* 18% Neutral-Gray Proofing Image Lightbox */}
      <DialogShell
        open={Boolean(lightboxImage)}
        ariaLabel={lightboxImage?.alt || t(locale, "common.closeLightbox")}
        variant="lightbox"
        embedded={isEmbedded}
        onClose={() => setLightboxImage(null)}
      >
        {lightboxImage && (
          <div
            className="flex h-full max-h-[92dvh] w-full max-w-[94vw] flex-col items-center justify-between gap-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxImage(null);
            }}
          >
            <div className="flex w-full items-center justify-end">
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label={t(locale, "common.closeLightbox")}
                className="vk-action-btn vk-icon-touch shrink-0"
                style={{
                  backgroundColor: "var(--vk-bg-surface)",
                  borderColor: "var(--vk-border-strong)",
                  color: "var(--vk-text-primary)",
                }}
              >
                <X size={16} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
            <div
              className="flex min-h-0 flex-1 items-center justify-center"
              onClick={(e) => {
                if (e.target === e.currentTarget) setLightboxImage(null);
              }}
            >
              <img
                src={lightboxImage.src}
                alt={lightboxImage.alt}
                className="max-h-[72dvh] max-w-full object-contain"
              />
            </div>
            {lightboxImage.alt && (
              <div
                className="w-full border px-3 py-2 text-center font-mono text-[12px]"
                style={{
                  backgroundColor: "var(--vk-bg-surface)",
                  borderColor: "var(--vk-border-strong)",
                  color: "var(--vk-text-primary)",
                }}
              >
                {lightboxImage.alt}
              </div>
            )}
          </div>
        )}
      </DialogShell>
    </div>
  );
}
