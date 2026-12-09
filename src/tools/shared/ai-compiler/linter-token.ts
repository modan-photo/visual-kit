/**
 * Skill Build Linter & Token Budget Estimator (framework-free, pure TypeScript).
 *
 * Performs 3 static checks before exporting a skill package:
 * 1. Aesthetic / guardrail conflicts (e.g., high grading intensity or heavy
 *    stylization combined with strict skin/memory-color protection);
 * 2. Agent Skill specification compliance (`name`, `description` frontmatter,
 *    and referenced `references/` or `scripts/` paths present in the bundle);
 * 3. Token budget & progressive-disclosure reminders.
 */

import { estimateTokens, stripFrontmatter, type TemplateValues } from "./template-engine";

export type LintSeverity = "error" | "warning";

export interface LintMessage {
  code: string;
  severity: LintSeverity;
  messageKey: string;
  params?: Record<string, string | number>;
  file?: string;
}

export interface SkillBundleFile {
  path: string;
  content: string;
}

export interface FileTokenStat {
  path: string;
  chars: number;
  estimatedTokens: number;
}

export interface LintSkillInput {
  skillName: string;
  compiledSkillMd: string;
  files: readonly SkillBundleFile[];
  values?: TemplateValues;
  mountedDocTags?: readonly string[];
  maxSkillTokens?: number;
}

export interface LintSkillResult {
  errors: LintMessage[];
  warnings: LintMessage[];
  totalFiles: number;
  totalTokens: number;
  skillMdTokens: number;
  fileStats: FileTokenStat[];
}

const DEFAULT_MAX_SKILL_TOKENS = 2500;
const KEBAB_CASE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STRICT_SKIN_PATTERN = /严格|strict|lock/i;
const STRONG_STYLE_TAGS = [
  "monochrome",
  "bw",
  "black-and-white",
  "heavy-stylized",
  "strong-cast",
  "cross-process",
  "duotone",
  "cyberpunk",
  "黑白",
  "强风格化",
  "强偏色",
];

function parseMinimalFrontmatter(markdown: string): {
  hasFrontmatter: boolean;
  name: string;
  description: string;
} {
  const normalized = markdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const match = normalized.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!match) {
    return { hasFrontmatter: false, name: "", description: "" };
  }
  const block = match[1];
  const nameMatch = block.match(/^name\s*:\s*(.+)$/m);
  const descMatch = block.match(/^description\s*:\s*(.+)$/m);
  const unquote = (raw: string | undefined): string =>
    (raw ?? "").trim().replace(/^["']|["']$/g, "").trim();

  return {
    hasFrontmatter: true,
    name: unquote(nameMatch?.[1]),
    description: unquote(descMatch?.[1]),
  };
}

function extractReferencedPaths(body: string): string[] {
  const matches = new Set<string>();
  const pattern = /\b((?:references|scripts)\/[A-Za-z0-9._/-]+\.[A-Za-z0-9]+)\b/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(body)) !== null) {
    const rel = match[1];
    if (!rel.includes("*")) {
      matches.add(rel);
    }
  }
  return Array.from(matches);
}

export function lintSkillBuild(input: LintSkillInput): LintSkillResult {
  const errors: LintMessage[] = [];
  const warnings: LintMessage[] = [];
  const maxSkillTokens = input.maxSkillTokens ?? DEFAULT_MAX_SKILL_TOKENS;

  const normalizedFiles = input.files.map((file) => ({
    path: file.path.replace(/^\/+/, "").replace(/\\/g, "/"),
    content: file.content,
  }));
  const filePathSet = new Set(normalizedFiles.map((f) => f.path));

  // 1. Skill specification checks
  const fm = parseMinimalFrontmatter(input.compiledSkillMd);
  if (!fm.hasFrontmatter || !fm.name) {
    errors.push({
      code: "missing-name",
      severity: "error",
      messageKey: "ss.lint.missingName",
      file: "SKILL.md",
    });
  } else if (!KEBAB_CASE_PATTERN.test(fm.name)) {
    errors.push({
      code: "invalid-name",
      severity: "error",
      messageKey: "ss.lint.invalidName",
      params: { name: fm.name },
      file: "SKILL.md",
    });
  }

  if (!fm.description) {
    errors.push({
      code: "missing-description",
      severity: "error",
      messageKey: "ss.lint.missingDescription",
      file: "SKILL.md",
    });
  }

  const body = stripFrontmatter(input.compiledSkillMd);
  const referencedPaths = extractReferencedPaths(body);
  for (const refPath of referencedPaths) {
    if (!filePathSet.has(refPath)) {
      warnings.push({
        code: refPath.startsWith("scripts/") ? "missing-script" : "missing-reference",
        severity: "warning",
        messageKey: refPath.startsWith("scripts/")
          ? "ss.lint.missingScript"
          : "ss.lint.missingReference",
        params: { path: refPath },
        file: refPath,
      });
    }
  }

  // 2. Aesthetic conflict checks
  const values = input.values ?? {};
  const skinProtection = String(values.skin_protection ?? "");
  const isStrictSkin = STRICT_SKIN_PATTERN.test(skinProtection);
  const rawIntensity = values.grading_intensity;
  const intensity = typeof rawIntensity === "number" ? rawIntensity : Number(rawIntensity);

  if (isStrictSkin && Number.isFinite(intensity) && intensity > 85) {
    warnings.push({
      code: "conflict-intensity-skin",
      severity: "warning",
      messageKey: "ss.lint.conflictIntensitySkin",
      params: { intensity },
    });
  }

  const lowerTags = (input.mountedDocTags ?? []).map((tag) => tag.toLowerCase());
  const strongTag = lowerTags.find((tag) =>
    STRONG_STYLE_TAGS.some((kw) => tag.includes(kw)),
  );
  if (isStrictSkin && strongTag) {
    warnings.push({
      code: "conflict-style-skin",
      severity: "warning",
      messageKey: "ss.lint.conflictStyleSkin",
      params: { tag: strongTag },
    });
  }

  // 3. Token budget & progressive disclosure
  const fileStats: FileTokenStat[] = normalizedFiles.map((file) => ({
    path: file.path,
    chars: Array.from(file.content).length,
    estimatedTokens: estimateTokens(file.content),
  }));

  const skillMdStat = fileStats.find((f) => f.path === "SKILL.md");
  const skillMdTokens = skillMdStat
    ? skillMdStat.estimatedTokens
    : estimateTokens(input.compiledSkillMd);
  const totalTokens = fileStats.reduce((sum, item) => sum + item.estimatedTokens, 0);

  if (skillMdTokens > maxSkillTokens) {
    warnings.push({
      code: "skill-token-budget",
      severity: "warning",
      messageKey: "ss.lint.tokenBudget",
      params: { tokens: skillMdTokens, limit: maxSkillTokens },
      file: "SKILL.md",
    });
  }

  return {
    errors,
    warnings,
    totalFiles: normalizedFiles.length,
    totalTokens,
    skillMdTokens,
    fileStats,
  };
}
