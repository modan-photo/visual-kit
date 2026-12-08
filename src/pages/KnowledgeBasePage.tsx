import { useEffect, useMemo, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowRight, ChevronDown, ChevronRight, Search, X } from "lucide-react";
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
  assetBaseUrl?: string;
  selectedModuleKey?: string;
  selectedTopicId?: string;
  hasHostApplyHandler: boolean;
  onSelectTopic: (doc: ContentDocItem) => void;
  onSelectModule: (moduleKey: string) => void;
  onOpenRecipe: (recipeRef: string, autoApply?: boolean) => void;
}

const MODULE_EYEBROW_MAP: Record<string, string> = {
  "01-theory-foundation": "THEORY",
  "02-aesthetics-style-dna": "STYLE DNA",
  "03-parameters-recipes": "RECIPE",
  "04-troubleshooting-sop": "DIAGNOSIS SOP",
  "05-engineering-output": "ENGINEERING",
  "06-case-studies": "CASE STUDY",
  "07-gear-and-hardware": "GEAR",
};

export function KnowledgeBasePage({
  index,
  mode,
  assetBaseUrl,
  selectedModuleKey,
  selectedTopicId,
  hasHostApplyHandler,
  onSelectTopic,
  onSelectModule,
  onOpenRecipe,
}: KnowledgeBasePageProps) {
  const isEmbedded = mode === "embedded";
  const [query, setQuery] = useState("");
  const [embeddedDirOpen, setEmbeddedDirOpen] = useState(false);
  const [collapsedModules, setCollapsedModules] = useState<
    Record<string, boolean>
  >({});
  const [markdownBody, setMarkdownBody] = useState<string>("");
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const docCacheRef = useRef<Map<string, string>>(new Map());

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

  // Determine the active document or empty-module view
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

  // Ensure the active document's module stays expanded
  useEffect(() => {
    const targetMod = activeDoc?.module ?? selectedModuleKey;
    if (!targetMod) return;
    setCollapsedModules((prev) => {
      if (!prev[targetMod]) return prev;
      return { ...prev, [targetMod]: false };
    });
  }, [activeDoc?.module, selectedModuleKey]);

  // Filter docs by search query (title, summary, tags, id, sub_module)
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
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [index.docs, normalizedQuery]);

  // Group filtered docs by module -> sub_module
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

  // Fetch active Markdown content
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
          err instanceof Error ? err.message : "加载文档内容失败，请重试。",
        );
        setDocLoading(false);
      });

    return () => controller.abort();
  }, [activeDoc, assetBaseUrl]);

  const toggleModuleCollapse = (moduleKey: string) => {
    setCollapsedModules((prev) => ({
      ...prev,
      [moduleKey]: !prev[moduleKey],
    }));
  };

  const handlePickTopic = (doc: ContentDocItem) => {
    onSelectTopic(doc);
    if (isEmbedded) {
      setEmbeddedDirOpen(false);
    }
  };

  const activeModuleMeta = activeDoc
    ? index.modules.find((m) => m.key === activeDoc.module)
    : activeEmptyModule;

  const activeEyebrow = activeDoc
    ? (MODULE_EYEBROW_MAP[activeDoc.module] ?? "DOCUMENT")
    : activeEmptyModule
      ? (MODULE_EYEBROW_MAP[activeEmptyModule.key] ?? "MODULE")
      : "ARCHIVE";

  const sidebarContent = (
    <div>
      {/* Minimal Hairline Search */}
      <div className="mb-5">
        <div className="relative flex items-center">
          <Search
            size={14}
            strokeWidth={1.35}
            aria-hidden="true"
            className="pointer-events-none absolute left-0.5"
            style={{ color: "var(--vk-text-muted)" }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索标题、标签或 ID…"
            aria-label="搜索知识库文档"
            className="vk-input-line"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索词"
              className="vk-link-subtle absolute right-0 px-1"
            >
              <X size={14} strokeWidth={1.35} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <span className="vk-meta-label">
            {normalizedQuery
              ? `匹配 ${filteredDocs.length} / ${index.totalDocs} 篇`
              : `共 ${index.totalDocs} 篇知识文档`}
          </span>
          {normalizedQuery && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="vk-link-subtle"
              style={{ color: "var(--vk-primary-text)" }}
            >
              重置
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Serif Directory Tree */}
      <nav className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
        {groupedTree.length === 0 ? (
          <div className="py-8 text-center">
            <p className="vk-item-title">未找到匹配文档</p>
            <p className="vk-meta-label mt-2">
              尝试搜索曝光、白平衡、SOP 或 ID（如 TH-COL-001）
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="vk-link vk-link-accent mt-4"
            >
              清除搜索
            </button>
          </div>
        ) : (
          groupedTree.map(({ module: mod, subGroups, matchedCount }) => {
            const isCollapsed =
              !normalizedQuery && Boolean(collapsedModules[mod.key]);
            const isEmptyModuleSelected =
              !activeDoc && activeEmptyModule?.key === mod.key;

            return (
              <div key={mod.key} className="select-none">
                <button
                  type="button"
                  onClick={() => {
                    if (mod.docCount === 0) {
                      onSelectModule(mod.key);
                      if (isEmbedded) setEmbeddedDirOpen(false);
                    } else {
                      toggleModuleCollapse(mod.key);
                    }
                  }}
                  data-active={isEmptyModuleSelected ? "true" : "false"}
                  className="vk-sub-link w-full justify-between"
                  style={{
                    color: isEmptyModuleSelected
                      ? "var(--vk-primary-text)"
                      : "var(--vk-text-primary)",
                  }}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {isCollapsed ? (
                      <ChevronRight
                        size={13}
                        strokeWidth={1.35}
                        aria-hidden="true"
                        style={{ color: "var(--vk-text-muted)" }}
                      />
                    ) : (
                      <ChevronDown
                        size={13}
                        strokeWidth={1.35}
                        aria-hidden="true"
                        style={{ color: "var(--vk-text-muted)" }}
                      />
                    )}
                    <span className="truncate">{mod.shortTitle}</span>
                  </span>
                  <span className="vk-meta-label shrink-0 font-mono">
                    {matchedCount}
                  </span>
                </button>

                {!isCollapsed && mod.docCount > 0 && (
                  <div
                    className="mt-2 ml-2 space-y-3 border-l pl-3"
                    style={{ borderColor: "var(--vk-border-default)" }}
                  >
                    {subGroups.map(({ subModule, docs }) => (
                      <div key={subModule || "__root"} className="space-y-1">
                        {subModule && (
                          <div className="vk-meta-label py-1">
                            {formatSubModuleLabel(subModule)}
                          </div>
                        )}
                        {docs.map((doc) => {
                          const isSelected = activeDoc?.id === doc.id;
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => handlePickTopic(doc)}
                              aria-current={isSelected ? "page" : undefined}
                              className="vk-touch-target relative block w-full cursor-pointer border-0 bg-transparent py-1.5 text-left transition-colors"
                              style={{
                                color: isSelected
                                  ? "var(--vk-primary-text)"
                                  : "var(--vk-text-secondary)",
                              }}
                            >
                              <span className="block text-[14px] leading-[1.5] tracking-[0.04em]">
                                {doc.title}
                              </span>
                              <span className="vk-meta-label mt-0.5 block font-mono">
                                {doc.id}
                              </span>
                            </button>
                          );
                        })}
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
    <div
      className="mx-auto max-w-[1200px]"
      style={{
        paddingInline: "var(--vk-container-px)",
        paddingTop: "var(--vk-space-l)",
        paddingBottom: "var(--vk-space-xl)",
      }}
    >
      {/* Embedded Mode Progressive Disclosure Directory Trigger */}
      {isEmbedded && (
        <div
          className="mb-6 border-b pb-3"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <button
            type="button"
            onClick={() => setEmbeddedDirOpen((prev) => !prev)}
            aria-expanded={embeddedDirOpen}
            className="vk-sub-link w-full justify-between"
            style={{ color: "var(--vk-text-primary)" }}
          >
            <span>文档目录 · 共 {index.totalDocs} 篇</span>
            <ChevronDown
              size={14}
              strokeWidth={1.35}
              aria-hidden="true"
              className={`transition-transform ${embeddedDirOpen ? "rotate-180" : ""}`}
            />
          </button>
          {embeddedDirOpen && <div className="mt-4">{sidebarContent}</div>}
        </div>
      )}

      <div
        className={
          isEmbedded
            ? "grid grid-cols-1 items-start"
            : "grid grid-cols-1 items-start lg:grid-cols-[260px_minmax(0,1fr)]"
        }
        style={{ gap: "var(--vk-pane-gap)" }}
      >
        {/* Left Sidebar (Standalone Mode: Frameless Hairline Divider) */}
        {!isEmbedded && (
          <aside
            aria-label="知识库目录导航"
            className="border-b pb-6 lg:sticky lg:border-r lg:border-b-0 lg:pr-7 lg:pb-0"
            style={{
              top: "calc(var(--vk-header-h) + 24px)",
              borderColor: "var(--vk-border-default)",
            }}
          >
            {sidebarContent}
          </aside>
        )}

        {/* Right Reading Area (Frameless Centered Gallery Measure) */}
        <section
          aria-label="文档阅读区"
          className="mx-auto w-full min-w-0 max-w-[740px]"
        >
          {/* Case 1: Requested activeTopic not found */}
          {missingTopicId && (
            <div className="py-12 text-center">
              <p className="vk-module-label">NOT FOUND</p>
              <h2 className="vk-section-title mt-3">
                未找到编号为 <code className="font-mono">{missingTopicId}</code>{" "}
                的知识文档
              </h2>
              <p className="vk-body-text mx-auto mt-3 max-w-md">
                请确认宿主传入的 <code className="font-mono">activeTopic</code>{" "}
                与 <code className="font-mono">content/</code> Frontmatter
                中的唯一 <code className="font-mono">id</code> 一致。
              </p>
              {index.docs[0] && (
                <button
                  type="button"
                  onClick={() => handlePickTopic(index.docs[0])}
                  className="vk-link vk-link-accent mt-6"
                >
                  <span>打开首篇文档（{index.docs[0].id}）</span>
                  <ArrowRight size={14} strokeWidth={1.35} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Case 2: Empty Module State */}
          {!missingTopicId && !activeDoc && activeEmptyModule && (
            <div className="py-12 text-center">
              <p className="vk-module-label">{activeEyebrow}</p>
              <h2 className="vk-section-title mt-3">
                「{activeEmptyModule.title}」暂未收录文档
              </h2>
              <p className="vk-body-text mx-auto mt-3 max-w-md">
                {activeEmptyModule.description}
                <br />
                该模块已就绪，后续按{" "}
                <code className="font-mono">00-templates/</code>{" "}
                规范添加文档并重新构建索引即可自动呈现。
              </p>
              {index.docs[0] && (
                <button
                  type="button"
                  onClick={() => handlePickTopic(index.docs[0])}
                  className="vk-link vk-link-accent mt-6"
                >
                  <span>浏览已有知识文档</span>
                  <ArrowRight size={14} strokeWidth={1.35} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Case 3: Active Document */}
          {activeDoc && (
            <article>
              {/* Frontmatter Editorial Header */}
              <header
                className="border-b pb-6"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span
                    className="vk-module-label"
                    style={{ color: "var(--vk-primary-text)" }}
                  >
                    {activeEyebrow}
                  </span>
                  <span className="vk-meta-label font-mono">
                    {activeDoc.id}
                  </span>
                  <span className="vk-meta-label">
                    {formatStatusLabel(activeDoc.status)}
                  </span>
                  {activeModuleMeta && (
                    <span className="vk-meta-label">
                      {activeModuleMeta.shortTitle}
                      {activeDoc.sub_module
                        ? ` / ${formatSubModuleLabel(activeDoc.sub_module)}`
                        : ""}
                    </span>
                  )}
                </div>

                {/* Unique Title from Frontmatter (Serif 26px / 400) */}
                <h1 className="vk-hero-title mt-4">{activeDoc.title}</h1>

                {activeDoc.summary && (
                  <p className="vk-body-text mt-3">{activeDoc.summary}</p>
                )}

                {/* Quiet Tool Potential Note */}
                {activeDoc.feature_potential &&
                  activeDoc.feature_potential !== "none" &&
                  activeDoc.target_feature && (
                    <div
                      className="mt-5 border-l px-4 py-3"
                      style={{
                        backgroundColor: "var(--vk-bg-surface)",
                        borderColor: "var(--vk-primary)",
                      }}
                    >
                      <span className="vk-meta-label">
                        工具转化目标 ·{" "}
                        {formatFeaturePotential(activeDoc.feature_potential)}
                      </span>
                      <div
                        className="mt-1 text-[14px]"
                        style={{ color: "var(--vk-primary-text)" }}
                      >
                        {activeDoc.target_feature}
                      </div>
                    </div>
                  )}

                {/* Dominant Palette Proofing Swatch Strip */}
                {activeDoc.dominant_palette.length > 0 && (
                  <div className="mt-6">
                    <div className="vk-meta-label mb-2">
                      DOMINANT PALETTE · 中性灰检视色卡
                    </div>
                    <div className="vk-proof-frame flex flex-wrap items-center gap-3">
                      {activeDoc.dominant_palette.map((colorHex, idx) => (
                        <div
                          key={`${colorHex}-${idx}`}
                          className="flex items-center gap-2 px-2 py-1"
                          style={{ backgroundColor: "var(--vk-bg-base)" }}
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

                {/* Linked Recipes (Buttonless Text Links) */}
                {activeDoc.linked_recipes.length > 0 && (
                  <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
                    <span className="vk-meta-label">关联调色配方</span>
                    {activeDoc.linked_recipes.map((recipeRef) => {
                      const matched = recipeByRef.get(recipeRef.toLowerCase());
                      const label = matched
                        ? `${matched.preset_id} · ${matched.name}`
                        : recipeRef;
                      return (
                        <div
                          key={recipeRef}
                          className="inline-flex flex-wrap items-center gap-3"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenRecipe(recipeRef, hasHostApplyHandler)
                            }
                            className="vk-link vk-link-accent"
                          >
                            <span>
                              {hasHostApplyHandler
                                ? `应用预设：${label}`
                                : label}
                            </span>
                            <ArrowRight
                              size={13}
                              strokeWidth={1.35}
                              aria-hidden="true"
                            />
                          </button>
                          {hasHostApplyHandler && (
                            <button
                              type="button"
                              onClick={() => onOpenRecipe(recipeRef, false)}
                              className="vk-link-subtle"
                            >
                              检视参数
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Borderless 60px Pill Filter Tags */}
                {activeDoc.tags.length > 0 && (
                  <div className="mt-5 flex flex-wrap items-center gap-1.5">
                    {activeDoc.tags.map((tag) => {
                      const isTagActive = normalizedQuery === tag.toLowerCase();
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setQuery(isTagActive ? "" : tag)}
                          data-active={isTagActive ? "true" : "false"}
                          title={`按标签 "${tag}" 筛选`}
                          className="vk-pill-filter"
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                )}
              </header>

              {/* Markdown Body */}
              <div className="mt-8">
                {docLoading ? (
                  <div className="space-y-4 py-4">
                    <div
                      className="h-5 w-1/3"
                      style={{ backgroundColor: "var(--vk-bg-surface)" }}
                    />
                    <div
                      className="h-4 w-full"
                      style={{ backgroundColor: "var(--vk-bg-surface)" }}
                    />
                    <div
                      className="h-4 w-5/6"
                      style={{ backgroundColor: "var(--vk-bg-surface)" }}
                    />
                    <div
                      className="h-4 w-2/3"
                      style={{ backgroundColor: "var(--vk-bg-surface)" }}
                    />
                  </div>
                ) : docError ? (
                  <div
                    className="border p-5"
                    style={{
                      backgroundColor: "var(--vk-bg-surface)",
                      borderColor: "var(--vk-border-default)",
                    }}
                  >
                    <p
                      className="vk-item-title"
                      style={{ color: "var(--vk-status-danger)" }}
                    >
                      文档加载失败
                    </p>
                    <p className="vk-meta-label mt-1.5 font-mono">{docError}</p>
                  </div>
                ) : (
                  <div className="vk-prose">
                    <Markdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        img: ({ src, alt, ...rest }) => {
                          const resolvedSrc = resolveMarkdownImageSrc(
                            src,
                            activeDoc.path,
                            assetBaseUrl,
                          );
                          return (
                            <figure className="my-8">
                              <div className="vk-proof-frame">
                                <img
                                  src={resolvedSrc}
                                  alt={alt ?? ""}
                                  loading="lazy"
                                  {...rest}
                                />
                              </div>
                              {alt && (
                                <figcaption className="vk-meta-label mt-3 text-center">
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

              {/* Quiet Footer Source Path */}
              <footer
                className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t pt-5 font-mono"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <span className="vk-meta-label">
                  source: content/{activeDoc.path}
                </span>
                <span className="vk-meta-label">id: {activeDoc.id}</span>
              </footer>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
