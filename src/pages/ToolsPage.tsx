import { Suspense, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  LayoutGrid,
  Wrench,
} from "lucide-react";
import {
  ToolArchiveDrawer,
  type ToolArchiveDrawerView,
} from "../components/ToolArchiveDrawer";
import type { Locale } from "../config/modules";
import { buildToolLaunchContext } from "../core/content-tool-bridge";
import { t, tDynamic } from "../i18n";
import type { RouteState } from "../lib/router";
import { getToolById, TOOL_REGISTRY } from "../tools/registry";
import type { ContentIndex } from "../types/content";
import type { VisualKitMode } from "../types/contract";

interface ToolsPageProps {
  index: ContentIndex;
  mode: VisualKitMode;
  locale: Locale;
  assetBaseUrl?: string;
  selectedToolId?: string;
  sourceDocId?: string;
  sourceTab?: "recipes";
  recipeId?: string;
  initialPreset?: Record<string, unknown> | null;
  promptId?: string;
  skillId?: string;
  onNavigate: (next: RouteState) => void;
}

const TOOL_SLOTS = [
  {
    id: "exposure-dof-calc",
    titleKey: "tools.slot.exposure-dof-calc.title" as const,
    descKey: "tools.slot.exposure-dof-calc.desc" as const,
    topicKey: "tools.slot.exposure-dof-calc.topic" as const,
    type: "ui-helper" as const,
    status: "planned" as const,
    relatedTopicId: "TH-TON-001",
  },
  {
    id: "before-after-slider",
    titleKey: "tools.slot.before-after-slider.title" as const,
    descKey: "tools.slot.before-after-slider.desc" as const,
    topicKey: "tools.slot.before-after-slider.topic" as const,
    type: "ui-helper" as const,
    status: "planned" as const,
    relatedTopicId: "SOP-P2P-001",
  },
  {
    id: "recipe-verifier",
    titleKey: "tools.slot.recipe-verifier.title" as const,
    descKey: "tools.slot.recipe-verifier.desc" as const,
    topicKey: "tools.slot.recipe-verifier.topic" as const,
    type: "ai-workflow" as const,
    status: "planned" as const,
    relatedTopicId: "DNA-CLR-001",
  },
] as const;

const TOOL_TYPE_FILTERS = [
  { key: "ALL", messageKey: "tools.group.all" as const },
  { key: "ai-workflow", messageKey: "tools.group.ai-workflow" as const },
  { key: "ui-helper", messageKey: "tools.group.ui-helper" as const },
  { key: "shader-algo", messageKey: "tools.group.shader-algo" as const },
  { key: "preset-data", messageKey: "tools.group.preset-data" as const },
] as const;

export function ToolsPage({
  index,
  mode,
  locale,
  assetBaseUrl,
  selectedToolId,
  sourceDocId,
  sourceTab,
  recipeId,
  initialPreset,
  promptId,
  skillId,
  onNavigate,
}: ToolsPageProps) {
  const isEmbedded = mode === "embedded";
  const isEn = locale === "en";
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveView, setArchiveView] =
    useState<ToolArchiveDrawerView>("matrix");
  const [archiveToolId, setArchiveToolId] = useState<string | undefined>(
    undefined,
  );

  const dossierIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of index.toolArchive?.dossiers ?? []) {
      set.add(item.tool_id.toLowerCase());
    }
    return set;
  }, [index.toolArchive]);

  const hasArchiveMatrix = Boolean(index.toolArchive?.matrix);
  const hasAnyArchive = hasArchiveMatrix || dossierIdSet.size > 0;

  const openMatrixDrawer = () => {
    setArchiveView("matrix");
    setArchiveOpen(true);
  };

  const openDossierDrawer = (toolId: string) => {
    setArchiveToolId(toolId);
    setArchiveView("dossier");
    setArchiveOpen(true);
  };

  const activeTool = useMemo(
    () => (selectedToolId ? getToolById(selectedToolId) : undefined),
    [selectedToolId],
  );

  const launchContext = useMemo(() => {
    if (
      !sourceDocId &&
      !sourceTab &&
      !recipeId &&
      !initialPreset &&
      !promptId &&
      !skillId
    ) {
      return undefined;
    }
    const matchedDoc = sourceDocId
      ? index.docs.find(
          (doc) => doc.id.toLowerCase() === sourceDocId.toLowerCase(),
        )
      : undefined;
    const base = matchedDoc
      ? buildToolLaunchContext(matchedDoc, assetBaseUrl)
      : sourceDocId
        ? { sourceDocId }
        : {};
    const mergedRecipeIds = recipeId
      ? [recipeId, ...(base.recipeIds ?? []).filter((id) => id !== recipeId)]
      : base.recipeIds;
    return {
      ...base,
      ...(sourceTab ? { sourceTab } : {}),
      ...(mergedRecipeIds && mergedRecipeIds.length > 0
        ? { recipeIds: mergedRecipeIds }
        : {}),
      ...(initialPreset ? { initialPreset } : {}),
      ...(promptId ? { promptId } : {}),
      ...(skillId ? { skillId } : {}),
    };
  }, [
    assetBaseUrl,
    index.docs,
    initialPreset,
    promptId,
    recipeId,
    skillId,
    sourceDocId,
    sourceTab,
  ]);

  const activeToolHasDossier = Boolean(
    activeTool && dossierIdSet.has(activeTool.id.toLowerCase()),
  );

  const renderDrawer = () => (
    <ToolArchiveDrawer
      open={archiveOpen}
      view={archiveView}
      toolId={archiveToolId}
      activeWorkbenchToolId={activeTool?.id}
      index={index}
      mode={mode}
      locale={locale}
      assetBaseUrl={assetBaseUrl}
      onClose={() => setArchiveOpen(false)}
      onSelectDossier={(id) => {
        setArchiveToolId(id);
        setArchiveView("dossier");
      }}
      onSelectMatrix={() => setArchiveView("matrix")}
      onNavigateTool={(id) => onNavigate({ tab: "tools", toolId: id })}
      onNavigateDoc={(docId) => onNavigate({ tab: "kb", topicId: docId })}
    />
  );

  if (selectedToolId) {
    const ToolComponent = activeTool?.component;

    if (activeTool?.fullViewport && ToolComponent) {
      return (
        <>
          <Suspense
            fallback={
              <div
                className="flex min-h-[60vh] items-center justify-center p-6"
                aria-busy="true"
              >
                <span className="vk-eyebrow">{t(locale, "tools.loading")}</span>
              </div>
            }
          >
            <ToolComponent
              mode={isEmbedded ? "embed" : "full"}
              context={launchContext}
              onNavigateDoc={(docId) =>
                onNavigate({ tab: "kb", topicId: docId })
              }
              onNavigateRecipes={(targetRecipeId) =>
                onNavigate({ tab: "recipes", recipeId: targetRecipeId })
              }
              onBackToStudio={() => onNavigate({ tab: "tools" })}
              onOpenGuide={
                activeToolHasDossier
                  ? () => openDossierDrawer(activeTool.id)
                  : undefined
              }
            />
          </Suspense>
          {renderDrawer()}
        </>
      );
    }

    return (
      <>
        <div className="vk-container pt-3 pb-6">
          <div
            className="mb-3 flex items-center justify-between gap-2 border-b pb-2"
            style={{ borderColor: "var(--vk-border-default)" }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate({ tab: "tools" })}
                className="vk-action-link shrink-0"
              >
                <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "tools.backToStudio")}</span>
              </button>

              {sourceTab === "recipes" && (
                <>
                  <span aria-hidden="true" className="vk-pipe-sep shrink-0">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ tab: "recipes", recipeId: recipeId })
                    }
                    className="vk-action-link min-w-0 truncate"
                  >
                    <span className="truncate">
                      {t(locale, "tools.backToRecipes")}
                    </span>
                  </button>
                </>
              )}

              {sourceDocId && (
                <>
                  <span aria-hidden="true" className="vk-pipe-sep shrink-0">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ tab: "kb", topicId: sourceDocId })
                    }
                    className="vk-action-link min-w-0 truncate"
                  >
                    <span className="truncate">
                      {t(locale, "tools.backToNote", { id: sourceDocId })}
                    </span>
                  </button>
                </>
              )}
            </div>

            {activeTool && (
              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden items-center gap-2 sm:flex">
                  <span className="vk-eyebrow font-mono">
                    {tDynamic(
                      locale,
                      `tools.group.${activeTool.category}`,
                      activeTool.category,
                    )}
                  </span>
                  <span aria-hidden="true" className="vk-pipe-sep">
                    |
                  </span>
                  <span className="vk-meta font-mono uppercase">
                    {tDynamic(
                      locale,
                      `tools.status.${activeTool.status}`,
                      activeTool.status,
                    )}
                  </span>
                </div>

                {activeToolHasDossier && (
                  <button
                    type="button"
                    onClick={() => openDossierDrawer(activeTool.id)}
                    className="vk-tool-guide-btn"
                    title={t(locale, "tools.archive.guideTitle")}
                  >
                    <BookOpen size={13} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "tools.archive.guideButton")}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {ToolComponent ? (
            <Suspense
              fallback={
                <div
                  className="flex min-h-[60vh] flex-col gap-5 py-6"
                  aria-busy="true"
                >
                  <span className="vk-eyebrow">
                    {t(locale, "tools.loading")}
                  </span>
                  <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-2">
                    <div
                      className="h-64 border"
                      style={{
                        backgroundColor: "var(--vk-bg-surface)",
                        borderColor: "var(--vk-border-default)",
                      }}
                    />
                    <div
                      className="h-64 border"
                      style={{
                        backgroundColor: "var(--vk-bg-surface)",
                        borderColor: "var(--vk-border-default)",
                      }}
                    />
                  </div>
                </div>
              }
            >
              <ToolComponent
                mode={isEmbedded ? "embed" : "full"}
                context={launchContext}
                onNavigateDoc={(docId) =>
                  onNavigate({ tab: "kb", topicId: docId })
                }
                onNavigateRecipes={(targetRecipeId) =>
                  onNavigate({ tab: "recipes", recipeId: targetRecipeId })
                }
                onOpenGuide={
                  activeToolHasDossier
                    ? () => openDossierDrawer(activeTool.id)
                    : undefined
                }
              />
            </Suspense>
          ) : (
            <div
              className="border p-6"
              style={{
                backgroundColor: "var(--vk-bg-surface)",
                borderColor: "var(--vk-border-strong)",
              }}
            >
              <p className="vk-deck">
                {t(locale, "tools.notFound", { id: selectedToolId })}
              </p>
            </div>
          )}
        </div>
        {renderDrawer()}
      </>
    );
  }

  const visibleSlots =
    selectedType === "ALL"
      ? TOOL_SLOTS
      : TOOL_SLOTS.filter((slot) => slot.type === selectedType);

  const visibleRegistered =
    selectedType === "ALL"
      ? TOOL_REGISTRY
      : TOOL_REGISTRY.filter((tool) => tool.category === selectedType);

  return (
    <>
      <div className="vk-container py-6 md:py-8">
        {/* Header Section */}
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
              <p className="vk-eyebrow">{t(locale, "tools.eyebrow")}</p>
              <h1 className={isEmbedded ? "vk-title-md mt-1.5" : "sr-only"}>
                {t(locale, "tools.title")}
              </h1>
              <p className="vk-deck mt-2 max-w-xl">{t(locale, "tools.deck")}</p>
            </div>

            {hasAnyArchive && (
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={openMatrixDrawer}
                  className="vk-tool-guide-btn"
                >
                  <LayoutGrid size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "tools.archive.compareButton")}</span>
                </button>
              </div>
            )}
          </div>

        {/* Sharp 0px Category Filter Rules (Single-Line Scroll in Narrow/Embedded Views) */}
        <div
          role="group"
          aria-label={isEn ? "Filter tools by category" : "工具类型筛选"}
          className="vk-nav-scroll mt-5 flex flex-nowrap items-center gap-2 overflow-x-auto"
        >
          {TOOL_TYPE_FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => setSelectedType(filter.key)}
              data-active={selectedType === filter.key ? "true" : "false"}
              className="vk-tag-rule shrink-0 whitespace-nowrap"
            >
              {t(locale, filter.messageKey)}
            </button>
          ))}
        </div>
      </section>

      {/* Studio Architecture & Neutral Proofing Canvas Calibration Band */}
      <section
        className={
          isEmbedded
            ? "mt-6 grid grid-cols-1 gap-4 border"
            : "mt-6 grid grid-cols-1 gap-4 border md:grid-cols-[minmax(0,1fr)_280px]"
        }
        style={{
          backgroundColor: "var(--vk-bg-featured)",
          borderColor: "var(--vk-border-default)",
        }}
      >
        <div className="p-5">
          <div className="flex items-center gap-2.5">
            <span className="vk-tool-badge" aria-hidden="true">
              <Wrench size={12} strokeWidth={1.75} />
            </span>
            <span className="vk-eyebrow">
              {t(locale, "tools.proofingBandTitle")}
            </span>
          </div>
          <p className="vk-deck mt-2.5 text-[15px]">
            {t(locale, "tools.proofingBandDeck", {
              active: TOOL_REGISTRY.length,
              planned: TOOL_SLOTS.length,
            })}
          </p>
        </div>

        {/* Dedicated 0% Saturation Neutral Gray Proofing Canvas Calibration Box */}
        <div
          className={
            isEmbedded
              ? "vk-proof-frame flex flex-col justify-between border-t"
              : "vk-proof-frame flex flex-col justify-between border-t md:border-t-0 md:border-l"
          }
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <span className="font-mono text-[11px] text-white uppercase">
            PROOFING CANVAS · 0% SAT
          </span>
          <div className="my-3 grid h-7 grid-cols-5 border border-white/25">
            <span style={{ backgroundColor: "#141414" }} />
            <span style={{ backgroundColor: "#4a4a4a" }} />
            <span style={{ backgroundColor: "#808080" }} />
            <span style={{ backgroundColor: "#b8b8b8" }} />
            <span style={{ backgroundColor: "#ebebeb" }} />
          </div>
          <span className="font-mono text-[11px] text-white/90">
            --vk-canvas-proof (18% Neutral)
          </span>
        </div>
      </section>

      {/* Active Registered Tools (Rendered Dynamically when TOOL_REGISTRY is populated) */}
      {visibleRegistered.length > 0 && (
        <section className="mt-8">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="vk-eyebrow">{t(locale, "tools.activeHeading")}</h2>
            <span className="vk-meta font-mono">
              {visibleRegistered.length} ACTIVE
            </span>
          </div>

          <div
            className={
              isEmbedded
                ? "grid grid-cols-1 gap-5"
                : "grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
            }
          >
            {visibleRegistered.map((tool) => (
              <article
                key={tool.id}
                className="flex flex-col justify-between gap-4 border p-4"
                style={{
                  backgroundColor: "var(--vk-bg-surface)",
                  borderColor: "var(--vk-border-strong)",
                }}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="vk-eyebrow font-mono">
                      {tDynamic(
                        locale,
                        `tools.group.${tool.category}`,
                        tool.category,
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      {tool.supportsEmbed && (
                        <span className="vk-meta font-mono uppercase">
                          {t(locale, "tools.embedReady")}
                        </span>
                      )}
                      <span className="vk-meta font-mono uppercase">
                        {tDynamic(
                          locale,
                          `tools.status.${tool.status}`,
                          tool.status,
                        )}
                      </span>
                    </div>
                  </div>
                  <h3 className="vk-title-sm">
                    {tDynamic(locale, tool.titleKey, tool.id)}
                  </h3>
                  <p className="vk-deck text-[14px]">
                    {tDynamic(locale, tool.summaryKey, "")}
                  </p>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: "var(--vk-border-default)" }}
                >
                  <span className="vk-meta font-mono">{tool.id}</span>
                  <div className="flex items-center gap-2">
                    {dossierIdSet.has(tool.id.toLowerCase()) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDossierDrawer(tool.id);
                        }}
                        className="vk-tool-guide-btn"
                        title={t(locale, "tools.archive.guideTitle")}
                        aria-label={`${t(locale, "tools.archive.guideButton")} — ${tDynamic(locale, tool.titleKey, tool.id)}`}
                      >
                        <BookOpen
                          size={13}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>{t(locale, "tools.archive.guideButton")}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ tab: "tools", toolId: tool.id })
                      }
                      className="vk-action-btn"
                    >
                      <span>{t(locale, "tools.open")}</span>
                      <ArrowUpRight
                        size={13}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Planned Backlog Extension Slots */}
      <section className="mt-8">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="vk-eyebrow">{t(locale, "tools.plannedHeading")}</h2>
          <span className="vk-meta font-mono">
            {visibleSlots.length} / {TOOL_SLOTS.length}
          </span>
        </div>

        <div
          className={
            isEmbedded
              ? "grid grid-cols-1 gap-6"
              : "grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3"
          }
        >
          {visibleSlots.map((tool, idx) => (
            <article
              key={tool.id}
              className="flex flex-col justify-between gap-4 border-t pt-4"
              style={{ borderColor: "var(--vk-border-default)" }}
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="vk-eyebrow font-mono">
                    {String(idx + 1).padStart(2, "0")} ·{" "}
                    {tDynamic(locale, `tools.group.${tool.type}`, tool.type)}
                  </span>
                  <span className="vk-meta font-mono uppercase">
                    {tDynamic(
                      locale,
                      `tools.status.${tool.status}`,
                      tool.status,
                    )}
                  </span>
                </div>

                <h3 className="vk-title-sm">{t(locale, tool.titleKey)}</h3>

                <p className="vk-deck text-[14px]">
                  {t(locale, tool.descKey)}
                </p>
              </div>

              <div
                className="flex flex-col items-start gap-2 border-t pt-3"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ tab: "kb", topicId: tool.relatedTopicId })
                  }
                  className="vk-action-link"
                >
                  <span>
                    {t(locale, "tools.sourceNotePrefix")} {tool.relatedTopicId}{" "}
                    · {t(locale, tool.topicKey)}
                  </span>
                  <ArrowUpRight
                    size={13}
                    strokeWidth={1.6}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
    {renderDrawer()}
    </>
  );
}
