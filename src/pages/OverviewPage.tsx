import { useMemo } from "react";
import { ArrowRight, ArrowUpRight, SlidersHorizontal, Wrench } from "lucide-react";
import { EditorialPlate } from "../components/EditorialPlate";
import {
  CONTENT_NAV_MODULES,
  getModuleEyebrow,
  type Locale,
} from "../config/modules";
import { getToolsForDoc } from "../core/content-tool-bridge";
import { tDynamic } from "../i18n";
import { formatSubModuleLabel } from "../lib/markdown";
import type { RouteState } from "../lib/router";
import { TOOL_REGISTRY } from "../tools/registry";
import type { ContentDocItem, ContentIndex } from "../types/content";

interface OverviewPageProps {
  index: ContentIndex;
  locale: Locale;
  assetBaseUrl?: string;
  onNavigate: (next: RouteState) => void;
  onOpenRecipe: (recipeRef: string, autoApply?: boolean) => void;
}

function pickDistinctDocs(
  docs: ContentDocItem[],
  excludeIds: Set<string>,
  preferredModules: string[],
  count: number,
): ContentDocItem[] {
  const picked: ContentDocItem[] = [];
  const used = new Set(excludeIds);

  for (const mod of preferredModules) {
    if (picked.length >= count) break;
    const match = docs.find((d) => d.module === mod && !used.has(d.id));
    if (match) {
      picked.push(match);
      used.add(match.id);
    }
  }

  for (const doc of docs) {
    if (picked.length >= count) break;
    if (!used.has(doc.id)) {
      picked.push(doc);
      used.add(doc.id);
    }
  }

  return picked;
}

export function OverviewPage({
  index,
  locale,
  assetBaseUrl,
  onNavigate,
  onOpenRecipe,
}: OverviewPageProps) {
  const isEn = locale === "en";

  const {
    leadDoc,
    secondaryDocs,
    spotlightDoc,
    featureDocs,
    toolCandidateDocs,
  } = useMemo(() => {
    const docs = index.docs;
    const lead =
      docs.find((d) => d.module === "06-case-studies") ??
      docs.find((d) => d.module === "02-aesthetics-style-dna") ??
      docs.find((d) => d.module === "01-theory-foundation") ??
      docs[0] ??
      null;

    const used = new Set<string>(lead ? [lead.id] : []);

    const secondary = pickDistinctDocs(
      docs,
      used,
      ["04-troubleshooting-sop", "01-theory-foundation"],
      2,
    );
    secondary.forEach((d) => used.add(d.id));

    const spotlight =
      pickDistinctDocs(
        docs,
        used,
        ["02-aesthetics-style-dna", "06-case-studies", "07-gear-and-hardware"],
        1,
      )[0] ?? null;
    if (spotlight) used.add(spotlight.id);

    const features = pickDistinctDocs(
      docs,
      used,
      [
        "01-theory-foundation",
        "02-aesthetics-style-dna",
        "04-troubleshooting-sop",
        "05-engineering-output",
        "07-gear-and-hardware",
      ],
      4,
    );

    const candidates = docs
      .filter((d) => d.feature_potential && d.feature_potential !== "none")
      .slice(0, 4);

    return {
      leadDoc: lead,
      secondaryDocs: secondary,
      spotlightDoc: spotlight,
      featureDocs: features,
      toolCandidateDocs: candidates,
    };
  }, [index.docs]);

  const moduleCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const mod of index.modules) {
      map.set(mod.key, mod.docCount);
    }
    map.set("03-parameters-recipes", index.totalRecipes);
    return map;
  }, [index.modules, index.totalRecipes]);

  const openDoc = (doc: ContentDocItem) =>
    onNavigate({ tab: "kb", moduleKey: doc.module, topicId: doc.id });

  return (
    <div className="vk-container py-6 md:py-8">
      {/* ====================================================================
          SECTION 1: 3-Column Broadsheet Editorial Grid
          Left (Lead) | Middle (Secondary Stack + Spotlight) | Right (MODAN STUDIO)
         ==================================================================== */}
      <section
        aria-label={isEn ? "Front page broadsheet grid" : "大报头版三栏网格"}
        className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_300px] lg:gap-0"
      >
        {/* LEFT COLUMN: Lead Article / Case Card (Frameless on --vk-bg-base) */}
        <div className="min-w-0 lg:pr-5">
          {leadDoc ? (
            <article className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => openDoc(leadDoc)}
                className="vk-editorial-card gap-2"
              >
                <span className="vk-eyebrow">
                  {getModuleEyebrow(leadDoc.module)}
                  {leadDoc.sub_module
                    ? ` · ${formatSubModuleLabel(leadDoc.sub_module)}`
                    : ""}
                </span>

                <h1 className="vk-title-lg vk-editorial-card-title">
                  {leadDoc.title}
                </h1>

                {leadDoc.summary && (
                  <p className="vk-deck line-clamp-3">{leadDoc.summary}</p>
                )}

                <div className="vk-meta flex flex-wrap items-center gap-2 font-mono">
                  <span>{leadDoc.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {leadDoc.tags.slice(0, 3).join(" / ") || leadDoc.status}
                  </span>
                </div>

                <div className="mt-2 w-full">
                  <EditorialPlate
                    doc={leadDoc}
                    assetBaseUrl={assetBaseUrl}
                    aspectClass="aspect-[16/10]"
                    hasLinkedTools={getToolsForDoc(leadDoc).length > 0}
                    hasLinkedRecipes={leadDoc.linked_recipes.length > 0}
                  />
                </div>
              </button>

              <div
                className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <button
                  type="button"
                  onClick={() => openDoc(leadDoc)}
                  className="vk-action-link"
                >
                  <span>{isEn ? "READ FULL NOTE" : "阅读全文拆解"}</span>
                  <ArrowRight size={13} strokeWidth={1.6} aria-hidden="true" />
                </button>
                <span className="vk-meta font-mono">
                  {isEn ? "LEAD EDITION" : "头版精选"}
                </span>
              </div>
            </article>
          ) : (
            <div className="py-10">
              <p className="vk-eyebrow">EMPTY EDITION</p>
              <p className="vk-deck mt-2">
                {isEn ? "No documents indexed yet." : "暂未索引到知识文档。"}
              </p>
            </div>
          )}
        </div>

        {/* MIDDLE COLUMN: Secondary Stacked Articles + Creator / Topic Spotlight */}
        <div
          className="flex min-w-0 flex-col border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-5 lg:px-5"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          {secondaryDocs.map((doc, idx) => (
            <article
              key={doc.id}
              className={idx > 0 ? "mt-5 border-t pt-5" : ""}
              style={
                idx > 0
                  ? { borderColor: "var(--vk-border-default)" }
                  : undefined
              }
            >
              <button
                type="button"
                onClick={() => openDoc(doc)}
                className="vk-editorial-card gap-2"
              >
                <EditorialPlate
                  doc={doc}
                  assetBaseUrl={assetBaseUrl}
                  aspectClass="aspect-[16/9]"
                  hasLinkedTools={getToolsForDoc(doc).length > 0}
                  hasLinkedRecipes={doc.linked_recipes.length > 0}
                />

                <span className="vk-eyebrow mt-1">
                  {getModuleEyebrow(doc.module)}
                </span>

                <h2 className="vk-title-sm vk-editorial-card-title">
                  {doc.title}
                </h2>

                <div className="vk-meta flex items-center gap-2 font-mono">
                  <span>{doc.id}</span>
                  {doc.sub_module && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatSubModuleLabel(doc.sub_module)}</span>
                    </>
                  )}
                </div>
              </button>
            </article>
          ))}

          {/* Master / Topic Spotlight Card (Centered Circular Emblem) */}
          {spotlightDoc && (
            <article
              className="mt-5 border-t pt-5 text-center"
              style={{ borderColor: "var(--vk-border-default)" }}
            >
              <button
                type="button"
                onClick={() => openDoc(spotlightDoc)}
                className="vk-editorial-card items-center gap-2 text-center"
              >
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-full font-mono text-[11px] font-medium"
                  style={{
                    backgroundColor: "var(--vk-bg-recessed)",
                    color: "var(--vk-text-primary)",
                  }}
                  aria-hidden="true"
                >
                  {spotlightDoc.id.split("-").slice(0, 2).join("-")}
                </div>

                <span
                  className="text-[16px] font-bold"
                  style={{
                    fontFamily: "var(--vk-font-serif)",
                    color: "var(--vk-text-primary)",
                  }}
                >
                  {isEn ? "Aesthetic Dossier" : "美学专题聚焦"}
                </span>

                <h3
                  className="vk-title-sm vk-editorial-card-title"
                  style={{ textAlign: "center" }}
                >
                  {spotlightDoc.title}
                </h3>

                <span className="vk-meta font-mono">
                  {getModuleEyebrow(spotlightDoc.module)} · {spotlightDoc.id}
                </span>
              </button>
            </article>
          )}
        </div>

        {/* RIGHT COLUMN: MODAN STUDIO Persistent Workbench Sidebar Card */}
        <aside
          aria-label={isEn ? "Modan Studio workbench sidebar" : "Modan Studio 常驻工具栏"}
          className="min-w-0 border-t pt-6 md:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <div className="flex flex-col">
            {/* Solid Black Bar Header */}
            <div className="vk-studio-bar flex items-center justify-between">
              <span>MODAN STUDIO</span>
              <span className="font-mono text-[11px] opacity-80">
                {TOOL_REGISTRY.length > 0
                  ? `${TOOL_REGISTRY.length} ACTIVE`
                  : "READY"}
              </span>
            </div>

            {/* Featured Neutral Surface (--vk-bg-featured) Body */}
            <div className="vk-studio-body flex flex-col gap-4">
              <p className="vk-deck text-[14px]">
                {isEn
                  ? "Direct bridge from visual theory to grading recipes and interactive optical tools."
                  : "从底层视觉理论直达标准调色配方与交互光学工具的常驻工作台。"}
              </p>

              {/* Black-bg White-text Launch Bar with Signal Yellow Icon */}
              <button
                type="button"
                onClick={() => onNavigate({ tab: "tools" })}
                className="vk-studio-launch"
              >
                <span className="inline-flex items-center gap-2">
                  <Wrench
                    size={14}
                    strokeWidth={1.75}
                    style={{ color: "var(--vk-accent-signal)" }}
                    aria-hidden="true"
                  />
                  <span>
                    {isEn ? "LAUNCH WORKBENCH" : "打开工具工作台"}
                  </span>
                </span>
                <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>

              {/* Registered Tools (Dynamic from src/tools/registry.ts) */}
              <div
                className="border-t pt-3"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="vk-eyebrow">
                    {isEn ? "INTERACTIVE TOOLS" : "可用交互工具"}
                  </span>
                  <span className="vk-meta font-mono">
                    {TOOL_REGISTRY.length}
                  </span>
                </div>

                {TOOL_REGISTRY.length > 0 ? (
                  <ul
                    className="divide-y"
                    style={{ borderColor: "var(--vk-border-default)" }}
                  >
                    {TOOL_REGISTRY.map((tool) => (
                      <li
                        key={tool.id}
                        className="py-2"
                        style={{ borderColor: "var(--vk-border-default)" }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({ tab: "tools", toolId: tool.id })
                          }
                          className="vk-editorial-card gap-1"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="vk-editorial-card-title text-[15px] font-bold">
                              {tDynamic(locale, tool.titleKey, tool.id)}
                            </span>
                            <span className="vk-meta font-mono uppercase">
                              {tool.status}
                            </span>
                          </div>
                          <span className="vk-meta font-mono">
                            {tDynamic(
                              locale,
                              `tools.group.${tool.category}`,
                              tool.category,
                            )}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="space-y-2.5">
                    <p className="vk-meta">
                      {isEn
                        ? "Tool registry skeleton ready. Priority candidates from archive:"
                        : "工具注册表骨架已就绪，来自知识库的优先转化条目："}
                    </p>
                    <ul className="space-y-0">
                      {toolCandidateDocs.map((doc) => (
                        <li
                          key={doc.id}
                          className="border-t py-2"
                          style={{ borderColor: "var(--vk-border-default)" }}
                        >
                          <button
                            type="button"
                            onClick={() => openDoc(doc)}
                            className="vk-editorial-card gap-0.5"
                          >
                            <span className="vk-editorial-card-title text-[14px]">
                              {doc.target_feature || doc.title}
                            </span>
                            <span className="vk-meta font-mono">
                              {doc.id} · {doc.feature_potential}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Standardized Recipes Quick List */}
              {index.recipes.length > 0 && (
                <div
                  className="border-t pt-3"
                  style={{ borderColor: "var(--vk-border-default)" }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="vk-eyebrow">
                      {isEn ? "STANDARD RECIPES" : "标准调色配方"}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ tab: "recipes" })}
                      className="vk-action-link"
                    >
                      {isEn ? "ALL" : "全部"}
                    </button>
                  </div>
                  <ul className="space-y-0">
                    {index.recipes.slice(0, 3).map((recipe) => (
                      <li
                        key={recipe.preset_id}
                        className="border-t py-2"
                        style={{ borderColor: "var(--vk-border-default)" }}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenRecipe(recipe.preset_id, false)}
                          className="vk-editorial-card gap-1"
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="vk-editorial-card-title inline-flex items-center gap-1.5 text-[14px] font-bold">
                              <SlidersHorizontal
                                size={12}
                                strokeWidth={1.6}
                                aria-hidden="true"
                              />
                              <span>{recipe.name}</span>
                            </span>
                            <span className="vk-meta font-mono">
                              {recipe.preset_id}
                            </span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </aside>
      </section>

      {/* ====================================================================
          SECTION 2: 4-Column Hero Feature Row (Full-Width 1px Rule Above)
         ==================================================================== */}
      {featureDocs.length > 0 && (
        <section
          aria-labelledby="vk-hero-feature-heading"
          className="border-t"
          style={{
            marginTop: "var(--vk-section-gap)",
            paddingTop: "var(--vk-space-6)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2 id="vk-hero-feature-heading" className="vk-eyebrow">
              {isEn
                ? "FEATURED VISUAL STUDIES & TECHNICAL NOTES"
                : "视觉专题精选与技术笔记"}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate({ tab: "kb" })}
              className="vk-action-link shrink-0"
            >
              <span>{isEn ? "FULL ARCHIVE" : "全部归档"}</span>
              <ArrowRight size={13} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {featureDocs.map((doc, idx) => (
              <article
                key={doc.id}
                className={`flex min-w-0 flex-col ${idx > 0 ? "border-t pt-5 sm:border-t-0 sm:pt-0" : ""}`}
                style={
                  idx > 0
                    ? { borderColor: "var(--vk-border-default)" }
                    : undefined
                }
              >
                <button
                  type="button"
                  onClick={() => openDoc(doc)}
                  className="vk-editorial-card gap-2"
                >
                  <EditorialPlate
                    doc={doc}
                    assetBaseUrl={assetBaseUrl}
                    aspectClass="aspect-[4/3]"
                    hasLinkedTools={getToolsForDoc(doc).length > 0}
                    hasLinkedRecipes={doc.linked_recipes.length > 0}
                    roundedCard={true}
                  />

                  <span className="vk-eyebrow mt-1">
                    {getModuleEyebrow(doc.module)}
                  </span>

                  <h3 className="vk-title-sm vk-editorial-card-title">
                    {doc.title}
                  </h3>

                  <span className="vk-meta font-mono">
                    {doc.id}
                    {doc.sub_module
                      ? ` · ${formatSubModuleLabel(doc.sub_module)}`
                      : ""}
                  </span>
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          SECTION 3: 7-Module Broadsheet Directory Strip
         ==================================================================== */}
      <section
        aria-labelledby="vk-directory-strip-heading"
        className="border-t"
        style={{
          marginTop: "var(--vk-section-gap)",
          paddingTop: "var(--vk-space-6)",
          borderColor: "var(--vk-border-default)",
        }}
      >
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 id="vk-directory-strip-heading" className="vk-eyebrow">
            {isEn ? "SECTIONS DIRECTORY (01–07)" : "全刊七大版块索引（01–07）"}
          </h2>
          <span className="vk-meta font-mono">
            {isEn
              ? `${index.totalDocs} NOTES · ${index.totalRecipes} RECIPES`
              : `${index.totalDocs} 篇文档 · ${index.totalRecipes} 组配方`}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CONTENT_NAV_MODULES.map((mod, idx) => {
            const count = moduleCountMap.get(mod.key) ?? 0;
            const modMeta = index.modules.find((m) => m.key === mod.key);
            return (
              <button
                key={mod.key}
                type="button"
                onClick={() => onNavigate(mod.route)}
                className="vk-editorial-card gap-1.5 border-t pt-3"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <div className="flex w-full items-baseline justify-between gap-2">
                  <span className="vk-eyebrow font-mono">
                    {String(idx + 1).padStart(2, "0")} · {mod.labelEn}
                  </span>
                  <span className="vk-meta font-mono">
                    {count}{" "}
                    {mod.key === "03-parameters-recipes"
                      ? isEn
                        ? "RECIPES"
                        : "组"
                      : isEn
                        ? "NOTES"
                        : "篇"}
                  </span>
                </div>
                <span className="vk-title-sm vk-editorial-card-title">
                  {isEn ? mod.labelEn : mod.labelZh}
                </span>
                {modMeta?.description && (
                  <p className="vk-meta line-clamp-2 text-left">
                    {modMeta.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
