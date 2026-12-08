import {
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

export type Locale = "zh" | "en";

export const NAV_ICON_SIZE = 14;
export const NAV_ICON_STROKE_WIDTH = 1.5;

export interface NavModuleConfig {
  key: string;
  labelEn: string;
  labelZh: string;
  eyebrow: string;
  icon: LucideIcon;
  route: RouteState;
}

export const BRAND_CONFIG = {
  label: "Modan Visual",
  masthead: "MODAN VISUAL",
  shortLabel: "MV",
  taglineEn: "PHOTOGRAPHY AESTHETICS & COLOR ENGINEERING",
  taglineZh: "摄影美学期刊与调色工程",
  tooltipZh: "返回首页",
  tooltipEn: "Return to front page",
  embeddedTooltipZh: "返回知识库默认视图",
  embeddedTooltipEn: "Return to knowledge base",
} as const;

/** Complete 7-module broadsheet primary section navigation (01–07). */
export const CONTENT_NAV_MODULES: readonly NavModuleConfig[] = [
  {
    key: "01-theory-foundation",
    labelEn: "THEORY",
    labelZh: "基础理论",
    eyebrow: "THEORY",
    icon: BookOpen,
    route: { tab: "kb", moduleKey: "01-theory-foundation" },
  },
  {
    key: "02-aesthetics-style-dna",
    labelEn: "AESTHETICS",
    labelZh: "风格美学",
    eyebrow: "AESTHETICS",
    icon: Palette,
    route: { tab: "kb", moduleKey: "02-aesthetics-style-dna" },
  },
  {
    key: "03-parameters-recipes",
    labelEn: "RECIPES",
    labelZh: "参数配方",
    eyebrow: "RECIPES",
    icon: SlidersHorizontal,
    route: { tab: "recipes" },
  },
  {
    key: "04-troubleshooting-sop",
    labelEn: "DIAGNOSIS",
    labelZh: "诊断 SOP",
    eyebrow: "DIAGNOSIS",
    icon: ScanSearch,
    route: { tab: "kb", moduleKey: "04-troubleshooting-sop" },
  },
  {
    key: "05-engineering-output",
    labelEn: "ENGINEERING",
    labelZh: "工程交付",
    eyebrow: "ENGINEERING",
    icon: Cpu,
    route: { tab: "kb", moduleKey: "05-engineering-output" },
  },
  {
    key: "06-case-studies",
    labelEn: "CASES",
    labelZh: "经典案例",
    eyebrow: "CASE STUDY",
    icon: Film,
    route: { tab: "kb", moduleKey: "06-case-studies" },
  },
  {
    key: "07-gear-and-hardware",
    labelEn: "GEAR",
    labelZh: "器材硬件",
    eyebrow: "GEAR",
    icon: Camera,
    route: { tab: "kb", moduleKey: "07-gear-and-hardware" },
  },
];

export const TOOLS_NAV_CONFIG = {
  key: "tools",
  labelEn: "STUDIO",
  labelZh: "工具箱",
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

const MODULE_EYEBROW_MAP: Record<string, string> = {
  "01-theory-foundation": "THEORY",
  "02-aesthetics-style-dna": "AESTHETICS",
  "03-parameters-recipes": "RECIPES",
  "04-troubleshooting-sop": "DIAGNOSIS SOP",
  "05-engineering-output": "ENGINEERING",
  "06-case-studies": "CASE STUDY",
  "07-gear-and-hardware": "GEAR",
};

export function getModuleIcon(moduleKey: string): LucideIcon {
  return MODULE_ICON_MAP[moduleKey] ?? Sparkles;
}

export function getModuleEyebrow(moduleKey: string): string {
  return MODULE_EYEBROW_MAP[moduleKey] ?? "ARCHIVE";
}
