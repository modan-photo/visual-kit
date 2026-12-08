import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { RouteState } from "../lib/router";
import type { VisualKitMode } from "../types/contract";

interface ToolsPageProps {
  mode: VisualKitMode;
  onNavigate: (next: RouteState) => void;
}

const TOOL_SLOTS = [
  {
    id: "preset-parser",
    title: ".xmp / .costyle 预设解析与转换器",
    alias: "@tools/modules/preset-parser",
    type: "preset-data",
    status: "规划中 · 预留挂载点",
    description:
      "解析 Lightroom (.xmp) 与 Capture One (.costyle) 原始调色文件，归一化为 Modan Visual 标准 JSON Schema 配方并校验字段完整性。",
    relatedTopicId: "ENG-OUT-001",
    relatedTopicLabel: "导出交付与标准参数契约",
  },
  {
    id: "webgl-previewer",
    title: "WebGL / Shader 实时调色与黑白通道预览器",
    alias: "@tools/modules/webgl-grader",
    type: "shader-algo",
    status: "规划中 · 预留挂载点",
    description:
      "基于 GPU Shader 实现 8 通道 RGB 灰阶混合、S 曲线影调映射与中性灰防偏色检视画布，实时响应标准 JSON 配方参数。",
    relatedTopicId: "DNA-CLR-001",
    relatedTopicLabel: "黑白影调与通道映射美学",
  },
  {
    id: "wb-simulator",
    title: "白平衡与混合光源偏色模拟控件",
    alias: "@tools/modules/white-balance-sim",
    type: "ui-helper",
    status: "规划中 · 预留挂载点",
    description:
      "提供色温（Temperature）与绿—洋红（Tint）二维交互坐标与典型光源光谱预设，实时演示 RGB 通道增益与溢出预警。",
    relatedTopicId: "TH-COL-001",
    relatedTopicLabel: "色温与白平衡",
  },
  {
    id: "exposure-dof-calc",
    title: "曝光互易律与景深等效视角计算器",
    alias: "@tools/modules/optics-calculator",
    type: "ui-helper",
    status: "规划中 · 预留挂载点",
    description:
      "覆盖光圈/快门/ISO 等效 EV 换算、不同画幅等效焦距视角、超焦距景深边界以及无跟踪星野安全快门（NPF 法则）。",
    relatedTopicId: "TH-TON-001",
    relatedTopicLabel: "曝光控制：光圈、快门与 ISO",
  },
  {
    id: "before-after-slider",
    title: "Before / After 中性灰检视滑块对比组件",
    alias: "@tools/modules/compare-slider",
    type: "ui-helper",
    status: "规划中 · 预留挂载点",
    description:
      "支持键盘与触控交互的前后调色效果叠层对比组件，内置宽高比校验与 --vk-canvas-proof 中性灰防偏色背景框。",
    relatedTopicId: "SOP-P2P-001",
    relatedTopicLabel: "可重复 RAW 显影工作流",
  },
];

const TOOL_TYPE_FILTERS = [
  { key: "ALL", label: "全部槽位" },
  { key: "ui-helper", label: "ui-helper" },
  { key: "shader-algo", label: "shader-algo" },
  { key: "preset-data", label: "preset-data" },
] as const;

export function ToolsPage({ mode, onNavigate }: ToolsPageProps) {
  const isEmbedded = mode === "embedded";
  const [selectedType, setSelectedType] = useState<string>("ALL");

  const visibleSlots =
    selectedType === "ALL"
      ? TOOL_SLOTS
      : TOOL_SLOTS.filter((slot) => slot.type === selectedType);

  return (
    <div>
      {/* Header Section (Surface: --vk-bg-base) */}
      <section
        style={{
          backgroundColor: "var(--vk-bg-base)",
          paddingTop: "var(--vk-space-l)",
          paddingBottom: "var(--vk-space-l)",
        }}
      >
        <div
          className="mx-auto max-w-[1200px]"
          style={{ paddingInline: "var(--vk-container-px)" }}
        >
          <div
            className="flex flex-col sm:flex-row sm:items-end sm:justify-between"
            style={{ gap: "var(--vk-space-s)" }}
          >
            <div>
              <p className="vk-module-label">TOOLS EXTENSION SLOTS</p>
              <h1
                className="vk-hero-title"
                style={{ marginTop: "var(--vk-space-xs)" }}
              >
                工具箱与算法扩展入口
              </h1>
            </div>
            <p className="vk-body-text max-w-md">
              所有衍生交互控件与算法模块均通过路径别名{" "}
              <code className="vk-inline-code">@tools/*</code> 映射至{" "}
              <code className="vk-inline-code">src/tools/</code>
              ，与纯静态内容源解耦演进。
            </p>
          </div>

          {/* Borderless 60px Pill Filter Row */}
          <div
            role="group"
            aria-label="工具类型筛选"
            className="flex flex-wrap items-center"
            style={{
              marginTop: "var(--vk-space-l)",
              gap: "var(--vk-space-xs)",
            }}
          >
            {TOOL_TYPE_FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setSelectedType(filter.key)}
                data-active={selectedType === filter.key ? "true" : "false"}
                className="vk-pill-filter"
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Contract Band (Alternating Surface: --vk-bg-surface) */}
      <section
        style={{
          backgroundColor: "var(--vk-bg-surface)",
          paddingBlock: "var(--vk-space-m)",
        }}
      >
        <div
          className="mx-auto flex max-w-[1200px] flex-wrap items-baseline justify-between"
          style={{
            paddingInline: "var(--vk-container-px)",
            gap: "var(--vk-space-s)",
          }}
        >
          <p className="vk-body-text">
            工具挂载契约已就绪（<code className="vk-inline-code">@tools/*</code>
            ）— 当前 <code className="vk-inline-code">src/tools/registry.ts</code>{" "}
            保持空注册表骨架， 以下槽位对应{" "}
            <code className="vk-inline-code">FEATURE-BACKLOG.md</code>{" "}
            的优先工具转化计划。
          </p>
          <span
            className="vk-meta-label font-mono"
            style={{ color: "var(--vk-primary-text)" }}
          >
            {visibleSlots.length} / {TOOL_SLOTS.length} SLOTS
          </span>
        </div>
      </section>

      {/* Frameless Gallery Grid (Surface: --vk-bg-base) */}
      <section
        className="vk-section-space"
        style={{ backgroundColor: "var(--vk-bg-base)" }}
      >
        <div
          className="mx-auto max-w-[1200px]"
          style={{ paddingInline: "var(--vk-container-px)" }}
        >
          <div
            className={
              isEmbedded
                ? "grid grid-cols-1"
                : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
            }
            style={{
              columnGap: "var(--vk-space-m)",
              rowGap: "var(--vk-space-l)",
            }}
          >
            {visibleSlots.map((tool, idx) => (
              <article
                key={tool.id}
                className="flex flex-col justify-between border-t"
                style={{
                  borderColor: "var(--vk-border-default)",
                  paddingTop: "var(--vk-space-m)",
                  gap: "var(--vk-space-s)",
                }}
              >
                <div>
                  <div
                    className="flex flex-wrap items-baseline justify-between"
                    style={{ gap: "var(--vk-space-xs)" }}
                  >
                    <span className="vk-meta-label font-mono">
                      {String(idx + 1).padStart(2, "0")} · {tool.type}
                    </span>
                    <span className="vk-meta-label">{tool.status}</span>
                  </div>

                  <h2
                    className="vk-item-title"
                    style={{ marginTop: "var(--vk-space-xs)" }}
                  >
                    {tool.title}
                  </h2>
                  <p
                    className="vk-body-text"
                    style={{ marginTop: "var(--vk-space-xs)" }}
                  >
                    {tool.description}
                  </p>
                </div>

                <div
                  className="flex flex-col items-start"
                  style={{
                    gap: "var(--vk-space-xs)",
                    paddingTop: "var(--vk-space-xs)",
                  }}
                >
                  <div className="vk-meta-label w-full truncate font-mono">
                    {tool.alias}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ tab: "kb", topicId: tool.relatedTopicId })
                    }
                    className="vk-link vk-link-accent text-left"
                  >
                    <span>
                      来源理论：{tool.relatedTopicId} · {tool.relatedTopicLabel}
                    </span>
                    <ArrowUpRight
                      size={14}
                      strokeWidth={1.35}
                      aria-hidden="true"
                      className="shrink-0"
                    />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
