import { Suspense, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Wrench } from "lucide-react";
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
  onNavigate: (next: RouteState) => void;
}

const TOOL_SLOTS = [
  {
    id: "preset-parser",
    title: ".xmp / .costyle 预设解析与转换器",
    titleEn: ".xmp / .costyle Preset Parser & Normalizer",
    alias: "@tools/modules/preset-parser",
    type: "preset-data",
    status: "PLANNED",
    description:
      "解析 Lightroom (.xmp) 与 Capture One (.costyle) 原始调色文件，归一化为 Modan Visual 标准 JSON Schema 配方并校验字段完整性。",
    relatedTopicId: "ENG-OUT-001",
    relatedTopicLabel: "导出交付与标准参数契约",
  },
  {
    id: "webgl-previewer",
    title: "WebGL / Shader 实时调色与黑白通道预览器",
    titleEn: "WebGL / Shader Live Grading & B&W Channel Mixer",
    alias: "@tools/modules/webgl-grader",
    type: "shader-algo",
    status: "PLANNED",
    description:
      "基于 GPU Shader 实现 8 通道 RGB 灰阶混合、S 曲线影调映射与中性灰防偏色检视画布，实时响应标准 JSON 配方参数。",
    relatedTopicId: "DNA-CLR-001",
    relatedTopicLabel: "黑白影调与通道映射美学",
  },
  {
    id: "wb-simulator",
    title: "白平衡与混合光源偏色模拟控件",
    titleEn: "White Balance & Mixed-Light Cast Simulator",
    alias: "@tools/modules/white-balance-sim",
    type: "ui-helper",
    status: "PLANNED",
    description:
      "提供色温（Temperature）与绿—洋红（Tint）二维交互坐标与典型光源光谱预设，实时演示 RGB 通道增益与溢出预警。",
    relatedTopicId: "TH-COL-001",
    relatedTopicLabel: "色温与白平衡",
  },
  {
    id: "exposure-dof-calc",
    title: "曝光互易律与景深等效视角计算器",
    titleEn: "Exposure Reciprocity, DoF & Equivalence Calculator",
    alias: "@tools/modules/optics-calculator",
    type: "ui-helper",
    status: "PLANNED",
    description:
      "覆盖光圈/快门/ISO 等效 EV 换算、不同画幅等效焦距视角、超焦距景深边界以及无跟踪星野安全快门（NPF 法则）。",
    relatedTopicId: "TH-TON-001",
    relatedTopicLabel: "曝光控制：光圈、快门与 ISO",
  },
  {
    id: "before-after-slider",
    title: "Before / After 中性灰检视滑块对比组件",
    titleEn: "Before / After Neutral-Gray Proofing Compare Slider",
    alias: "@tools/modules/compare-slider",
    type: "ui-helper",
    status: "PLANNED",
    description:
      "支持键盘与触控交互的前后调色效果叠层对比组件，内置宽高比校验与 --vk-canvas-proof 中性灰防偏色背景框。",
    relatedTopicId: "SOP-P2P-001",
    relatedTopicLabel: "可重复 RAW 显影工作流",
  },
  {
    id: "skill-studio",
    title: "Skill 定制与打包台",
    titleEn: "Skill Customizer & Package Studio",
    alias: "@tools/modules/skill-studio",
    type: "ai-workflow",
    status: "PLANNED",
    description:
      "基于 SKILL.md 与 skill.meta.json 配置变量、挂载知识库文档与可选脚本，一键导出可被 Agent 加载的 Skill 包。",
    relatedTopicId: "ENG-OUT-001",
    relatedTopicLabel: "导出交付与标准参数契约",
  },
  {
    id: "recipe-verifier",
    title: "Agent 产出验效台",
    titleEn: "Agent Output & Recipe Verifier",
    alias: "@tools/modules/recipe-verifier",
    type: "ai-workflow",
    status: "PLANNED",
    description:
      "对照参考图与验收清单比对 Prompt / Skill 产出效果，辅助资产从 draft 演进至 verified 状态。",
    relatedTopicId: "DNA-CLR-001",
    relatedTopicLabel: "黑白影调与通道映射美学",
  },
];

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
  onNavigate,
}: ToolsPageProps) {
  const isEmbedded = mode === "embedded";
  const isEn = locale === "en";
  const [selectedType, setSelectedType] = useState<string>("ALL");

  const activeTool = useMemo(
    () => (selectedToolId ? getToolById(selectedToolId) : undefined),
    [selectedToolId],
  );

  const launchContext = useMemo(() => {
    if (!sourceDocId) return undefined;
    const matchedDoc = index.docs.find(
      (doc) => doc.id.toLowerCase() === sourceDocId.toLowerCase(),
    );
    return matchedDoc
      ? buildToolLaunchContext(matchedDoc, assetBaseUrl)
      : { sourceDocId };
  }, [assetBaseUrl, index.docs, sourceDocId]);

  if (selectedToolId) {
    const ToolComponent = activeTool?.component;
    return (
      <div className="vk-container py-6 md:py-8">
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <button
            type="button"
            onClick={() => onNavigate({ tab: "tools" })}
            className="vk-action-link"
          >
            <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "tools.backToStudio")}</span>
          </button>

          {activeTool && (
            <div className="flex flex-wrap items-center gap-2">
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
          )}
        </div>

        {ToolComponent ? (
          <Suspense
            fallback={
              <div className="py-12 text-center">
                <span className="vk-eyebrow">{t(locale, "tools.loading")}</span>
              </div>
            }
          >
            <ToolComponent
              mode={isEmbedded ? "embed" : "full"}
              context={launchContext}
              onNavigateDoc={(docId) => onNavigate({ tab: "kb", topicId: docId })}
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
    <div className="vk-container py-6 md:py-8">
      {/* Header Section */}
      <section
        className="border-b pb-6"
        style={{ borderColor: "var(--vk-border-default)" }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="vk-eyebrow">MODAN STUDIO · EXTENSION REGISTRY</p>
            <h1 className="vk-title-xl mt-2">
              {isEn ? "Workbench & Tool Registry" : "工具箱与算法扩展入口"}
            </h1>
          </div>
          <p className="vk-deck max-w-md">
            {isEn ? (
              <>
                All interactive utilities and shader algorithms register via{" "}
                <code className="vk-inline-code">@tools/*</code> under{" "}
                <code className="vk-inline-code">src/tools/registry.ts</code>{" "}
                and link bidirectionally with{" "}
                <code className="vk-inline-code">content/</code>.
              </>
            ) : (
              <>
                所有衍生交互控件与算法模块均通过{" "}
                <code className="vk-inline-code">@tools/*</code> 注册在{" "}
                <code className="vk-inline-code">src/tools/registry.ts</code>
                ，并与 <code className="vk-inline-code">content/</code> 双向联动。
              </>
            )}
          </p>
        </div>

        {/* Sharp 0px Category Filter Rules */}
        <div
          role="group"
          aria-label={isEn ? "Filter tools by category" : "工具类型筛选"}
          className="mt-5 flex flex-wrap items-center gap-2"
        >
          {TOOL_TYPE_FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => setSelectedType(filter.key)}
              data-active={selectedType === filter.key ? "true" : "false"}
              className="vk-tag-rule"
            >
              {t(locale, filter.messageKey)}
            </button>
          ))}
        </div>
      </section>

      {/* Studio Architecture & Neutral Proofing Canvas Calibration Band */}
      <section
        className="mt-6 grid grid-cols-1 gap-4 border md:grid-cols-[minmax(0,1fr)_280px]"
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
              {isEn ? "REGISTRY & BRIDGE CONTRACT" : "注册表与双向桥梁契约"}
            </span>
          </div>
          <p className="vk-deck mt-2.5 text-[15px]">
            {isEn ? (
              <>
                Registry active tools:{" "}
                <strong className="font-mono">{TOOL_REGISTRY.length}</strong> ·
                Backlog slots:{" "}
                <strong className="font-mono">{TOOL_SLOTS.length}</strong>.
                Color-critical previews and grading canvases always mount on the
                0% saturation <code className="vk-inline-code">--vk-canvas-proof</code>{" "}
                backing to guarantee a color-accurate 18% gray viewing surround.
              </>
            ) : (
              <>
                已注册工具：<strong className="font-mono">{TOOL_REGISTRY.length}</strong>{" "}
                项 · 规划扩展槽位：<strong className="font-mono">{TOOL_SLOTS.length}</strong>{" "}
                项。所有照片对比与 WebGL 调色画布均强制挂载于 0% 饱和度{" "}
                <code className="vk-inline-code">--vk-canvas-proof</code>{" "}
                中性灰背板上，确保照片对比与调色评估处于零偏色 18% 灰标准观片环境。
              </>
            )}
          </p>
        </div>

        {/* Dedicated 0% Saturation Neutral Gray Proofing Canvas Calibration Box */}
        <div
          className="vk-proof-frame flex flex-col justify-between border-t md:border-t-0 md:border-l"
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
            <h2 className="vk-eyebrow">
              {isEn ? "ACTIVE REGISTERED TOOLS" : "已注册交互工具"}
            </h2>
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
                  className="flex items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: "var(--vk-border-default)" }}
                >
                  <span className="vk-meta font-mono">{tool.id}</span>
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
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Planned Backlog Extension Slots */}
      <section className="mt-8">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h2 className="vk-eyebrow">
            {isEn
              ? "PLANNED WORKBENCH EXTENSION SLOTS"
              : "规划扩展槽位（FEATURE-BACKLOG.md）"}
          </h2>
          <span className="vk-meta font-mono">
            {visibleSlots.length} / {TOOL_SLOTS.length} SLOTS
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
                    {String(idx + 1).padStart(2, "0")} · {tool.type}
                  </span>
                  <span className="vk-meta font-mono">{tool.status}</span>
                </div>

                <h3 className="vk-title-sm">
                  {isEn ? tool.titleEn : tool.title}
                </h3>

                <p className="vk-deck text-[14px]">{tool.description}</p>
              </div>

              <div
                className="flex flex-col items-start gap-2 border-t pt-3"
                style={{ borderColor: "var(--vk-border-default)" }}
              >
                <div className="vk-meta w-full truncate font-mono">
                  {tool.alias}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ tab: "kb", topicId: tool.relatedTopicId })
                  }
                  className="vk-action-link"
                >
                  <span>
                    {isEn ? "SOURCE NOTE:" : "来源理论："} {tool.relatedTopicId}{" "}
                    · {tool.relatedTopicLabel}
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
  );
}
