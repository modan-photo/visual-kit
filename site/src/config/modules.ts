import {
  Aperture,
  BookOpen,
  Camera,
  Cpu,
  Film,
  Palette,
  ScanSearch,
  SlidersHorizontal,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { RouteState } from "../lib/router";

export const NAV_ICON_SIZE = 15;
export const NAV_ICON_STROKE_WIDTH = 1.35;

export interface NavModuleConfig {
  key: string;
  label: string;
  icon: LucideIcon;
  route: RouteState;
}

export const BRAND_CONFIG = {
  label: "visual-kit",
  tooltip: "返回首页",
  embeddedTooltip: "返回知识库默认视图",
  icon: Aperture,
} as const;

export const CONTENT_NAV_MODULES: readonly NavModuleConfig[] = [
  {
    key: "01-theory-foundation",
    label: "基础理论",
    icon: BookOpen,
    route: { tab: "kb", moduleKey: "01-theory-foundation" },
  },
  {
    key: "02-aesthetics-style-dna",
    label: "风格美学",
    icon: Palette,
    route: { tab: "kb", moduleKey: "02-aesthetics-style-dna" },
  },
  {
    key: "03-parameters-recipes",
    label: "参数配方",
    icon: SlidersHorizontal,
    route: { tab: "recipes" },
  },
  {
    key: "04-troubleshooting-sop",
    label: "诊断 SOP",
    icon: ScanSearch,
    route: { tab: "kb", moduleKey: "04-troubleshooting-sop" },
  },
  {
    key: "05-engineering-output",
    label: "工程算法",
    icon: Cpu,
    route: { tab: "kb", moduleKey: "05-engineering-output" },
  },
  {
    key: "06-case-studies",
    label: "经典案例",
    icon: Film,
    route: { tab: "kb", moduleKey: "06-case-studies" },
  },
];

export const TOOLS_NAV_CONFIG = {
  key: "tools",
  label: "工具箱",
  icon: Wrench,
  route: { tab: "tools" } as RouteState,
};

const MODULE_ICON_MAP: Record<string, LucideIcon> = {
  "01-theory-foundation": BookOpen,
  "02-aesthetics-style-dna": Palette,
  "03-parameters-recipes": SlidersHorizontal,
  "04-troubleshooting-sop": ScanSearch,
  "05-engineering-output": Cpu,
  "06-case-studies": Film,
  "07-gear-and-hardware": Camera,
};

export function getModuleIcon(moduleKey: string): LucideIcon {
  return MODULE_ICON_MAP[moduleKey] ?? Sparkles;
}
