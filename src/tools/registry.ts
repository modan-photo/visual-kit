/**
 * Visual Kit — Tool Registry
 *
 * 后续新增衍生工具的标准接入方式：
 * 1. 公共引擎/算法能力沉淀至 `src/tools/shared/`；
 * 2. 独立工具切片放置于 `src/tools/modules/<tool-id>/`，入口视图为 `View.tsx`（实现 `ToolViewProps`）；
 * 3. 在下方 `TOOL_REGISTRY` 中使用 `React.lazy(() => import("./modules/<tool-id>/View"))` 注册清单；
 * 4. 在对应知识文档 Frontmatter 中填写 `linked_tools: [<tool-id>]`，或在清单 `relatedDocIds` 中声明反向关联。
 */

import { lazy } from "react";
import type { ToolCategory, ToolManifest } from "./types";

export const TOOL_REGISTRY: ToolManifest[] = [
  {
    id: "exposure-dof-calc",
    category: "ui-helper",
    titleKey: "tools.exposure-dof-calc.title",
    summaryKey: "tools.exposure-dof-calc.summary",
    status: "stable",
    supportsEmbed: true,
    relatedDocIds: [
      "TH-TON-001",
      "TH-TON-002",
      "TH-OPT-001",
      "TH-OPT-002",
      "TH-TON-003",
      "GEAR-LENS-001",
    ],
    component: lazy(() => import("./modules/exposure-dof-calc/View")),
  },
  {
    id: "before-after-slider",
    category: "ui-helper",
    titleKey: "tools.before-after-slider.title",
    summaryKey: "tools.before-after-slider.summary",
    status: "beta",
    supportsEmbed: true,
    fullViewport: true,
    relatedDocIds: [
      "SOP-P2P-001",
      "TH-COL-001",
      "TH-TON-002",
      "TH-PSY-001",
    ],
    component: lazy(() => import("./modules/before-after-slider/View")),
  },
  {
    id: "webgl-previewer",
    category: "shader-algo",
    titleKey: "tools.webgl-previewer.title",
    summaryKey: "tools.webgl-previewer.summary",
    status: "beta",
    supportsEmbed: true,
    fullViewport: true,
    relatedDocIds: [
      "TH-LGT-001",
      "TH-PSY-001",
      "TH-COL-004",
      "ENG-002",
      "DNA-CLR-001",
    ],
    component: lazy(() => import("./modules/webgl-previewer/View")),
  },
  {
    id: "wb-mixed-light-sim",
    category: "shader-algo",
    titleKey: "tools.wb-mixed-light-sim.title",
    summaryKey: "tools.wb-mixed-light-sim.summary",
    status: "beta",
    supportsEmbed: true,
    fullViewport: true,
    relatedDocIds: [
      "TH-COL-001",
      "DNA-LGT-001",
      "DNA-LGT-002",
      "SOP-GNR-009",
      "SOP-P2P-001",
    ],
    component: lazy(() => import("./modules/wb-mixed-light-sim/View")),
  },
  {
    id: "preset-parser",
    category: "preset-data",
    titleKey: "tools.preset-parser.title",
    summaryKey: "tools.preset-parser.summary",
    status: "beta",
    supportsEmbed: true,
    relatedDocIds: ["ENG-OUT-001", "DNA-CLR-001"],
    component: lazy(() => import("./modules/preset-parser/View")),
  },
  {
    id: "prompt-studio",
    category: "ai-workflow",
    titleKey: "tools.prompt-studio.title",
    summaryKey: "tools.prompt-studio.summary",
    status: "beta",
    supportsEmbed: true,
    component: lazy(() => import("./modules/prompt-studio/View")),
  },
  {
    id: "skill-studio",
    category: "ai-workflow",
    titleKey: "tools.skill-studio.title",
    summaryKey: "tools.skill-studio.summary",
    status: "beta",
    supportsEmbed: true,
    component: lazy(() => import("./modules/skill-studio/View")),
  },
];

export function getToolById(id: string): ToolManifest | undefined {
  const normalized = id.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }
  return TOOL_REGISTRY.find((tool) => tool.id.toLowerCase() === normalized);
}

export function getToolsByCategory(category: ToolCategory): ToolManifest[] {
  return TOOL_REGISTRY.filter((tool) => tool.category === category);
}
