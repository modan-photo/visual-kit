/**
 * Pure ingest meta-prompt compiler for `prompt-studio`.
 *
 * Takes the base meta-prompt template (from `content/00-templates/meta-prompt-ingest.md`)
 * and zero, one, or multiple user-supplied raw prompts (with optional source metadata
 * and file names), and compiles a copy-ready instruction for external AI agents.
 *
 * MUST NOT import React, DOM APIs or any UI code.
 */

import { estimateTokens, type TemplateStats } from "./template-engine";

export const RAW_PROMPTS_MARKER = "<!-- RAW_PROMPTS_INPUT -->";

export interface IngestSourceMeta {
  platform: string;
  author: string;
  url: string;
  note: string;
}

export interface IngestPromptEntry {
  id: string;
  text: string;
  /** Original filename when loaded from a local `.txt` / `.md` file. */
  filename?: string;
  source: IngestSourceMeta;
}

export type IngestCompileMode = "empty" | "single" | "batch";

export interface IngestCompileResult {
  mode: IngestCompileMode;
  validCount: number;
  text: string;
  stats: TemplateStats;
}

const HORIZONTAL_RULE_SPLIT = /\r?\n[ \t]*-{3,}[ \t]*\r?\n/;

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/**
 * Checks whether a raw text block can be split into 2+ non-empty prompts
 * using a standalone `---` separator line.
 */
export function canSplitByRule(text: string): boolean {
  return splitPromptByRule(text).length >= 2;
}

/**
 * Splits a single raw text block on standalone `---` separator lines into
 * trimmed non-empty prompt segments.
 */
export function splitPromptByRule(text: string): string[] {
  const normalized = normalizeNewlines(text);
  if (!HORIZONTAL_RULE_SPLIT.test(normalized)) {
    const trimmed = normalized.trim();
    return trimmed ? [trimmed] : [];
  }
  return normalized
    .split(HORIZONTAL_RULE_SPLIT)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Returns a safe `<<<` / `>>>` fence that does not collide with lines inside `body`.
 */
function fenceRawPrompt(body: string): string {
  const normalized = normalizeNewlines(body).trim();
  let width = 3;
  while (
    normalized.includes("<".repeat(width)) ||
    normalized.includes(">".repeat(width))
  ) {
    width += 1;
  }
  const open = "<".repeat(width);
  const close = ">".repeat(width);
  return `${open}\n${normalized}\n${close}`;
}

function formatSourceLine(source: IngestSourceMeta): string {
  const parts: string[] = [];
  const platform = source.platform.trim();
  const author = source.author.trim();
  const url = source.url.trim();
  const note = source.note.trim();

  if (platform) parts.push(`平台=${platform}`);
  if (author) parts.push(`作者=${author}`);
  if (url) parts.push(`链接=${url}`);
  if (note) parts.push(`备注=${note}`);

  if (parts.length === 0) {
    return '- 来源信息（可选）：未提供（未知字段保留空字符串 ""，禁止臆造）';
  }
  return `- 来源信息（可选）：${parts.join("；")}（未提供字段保留空字符串 \"\"，禁止臆造）`;
}

function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").trim();
}

function formatSingleEntryBlock(entry: IngestPromptEntry): string {
  const lines: string[] = [formatSourceLine(entry.source)];
  if (entry.filename?.trim()) {
    lines.push(
      `- 参考文件名（可选）：${entry.filename.trim()}（建议 slug 参考：${stripFileExtension(entry.filename.trim())}）`,
    );
  }
  lines.push("- 原始 Prompt：");
  lines.push(fenceRawPrompt(entry.text));
  return lines.join("\n");
}

function buildBatchHeader(count: number): string {
  return [
    `【批量解析模式：共 ${count} 条原始 Prompt】`,
    `本次在文末共提供 ${count} 条待入库的原始 Prompt，请严格遵循下方全部规范，按编号顺序逐一拆解（禁止合并、跳过或省略任何一条）：`,
    `1. 按序输出 ${count} 个独立的标准 Markdown 文件块，每个 \`\`\`markdown 代码块之前独占一行标注建议落库路径：\`<!-- FILE: content/03-parameters-recipes/prompts/<kebab-case>.md -->\`。`,
    `2. 为每条分配互不冲突的唯一 \`id\`（如 \`PRM-<主题>-001\`、\`PRM-<主题>-002\`）与语义化 \`kebab-case\` 文件名，均严格符合 \`tpl-prompt.md\` 的 YAML Frontmatter、\`source\`、\`variables\` 与 \`{{占位符}}\` 规范。`,
    `3. 每个代码块之后另起一行给出该条的「⚠️ 来源待补全：」或「✅ 来源字段完整」，不要输出其他多余解释。`,
    "",
    "---",
    "",
  ].join("\n");
}

function formatBatchEntriesBlock(
  entries: readonly IngestPromptEntry[],
): string {
  const total = entries.length;
  const blocks: string[] = [`共 ${total} 条待解析原始 Prompt：`];

  entries.forEach((entry, index) => {
    const label = entry.filename?.trim()
      ? `#### Prompt ${index + 1} / ${total}（来源文件：${entry.filename.trim()}）`
      : `#### Prompt ${index + 1} / ${total}`;
    const lines: string[] = [
      label,
      formatSourceLine(entry.source),
      "- 原始 Prompt：",
      fenceRawPrompt(entry.text),
    ];
    blocks.push(lines.join("\n"));
  });

  return blocks.join("\n\n");
}

function injectInputBlock(baseTemplate: string, inputBlock: string): string {
  const normalized = normalizeNewlines(baseTemplate).trim();
  const markerIndex = normalized.indexOf(RAW_PROMPTS_MARKER);

  if (markerIndex >= 0) {
    const before = normalized.slice(0, markerIndex).replace(/[ \t]+\n?$/, "");
    const prefix = before.endsWith("\n") ? before : `${before}\n`;
    return `${prefix}${inputBlock}`;
  }

  // Fallback: replace a trailing `# 输入` section if present
  const inputHeadingMatch = normalized.match(/^#\s*输入\s*$/m);
  if (inputHeadingMatch && inputHeadingMatch.index !== undefined) {
    const before = normalized
      .slice(0, inputHeadingMatch.index + inputHeadingMatch[0].length)
      .trimEnd();
    return `${before}\n${inputBlock}`;
  }

  // Final fallback: append clearly delimited section at the end
  return `${normalized}\n\n---\n\n### 待解析的原始提示词\n\n${inputBlock}`;
}

function stripMarkerForEmptyState(baseTemplate: string): string {
  return normalizeNewlines(baseTemplate)
    .replace(new RegExp(`^[ \\t]*${RAW_PROMPTS_MARKER}[ \\t]*\\n?`, "m"), "")
    .trim();
}

/**
 * Compiles the base meta-prompt template with user-provided raw prompts.
 */
export function compileIngestPrompt(
  baseMetaPrompt: string,
  entries: readonly IngestPromptEntry[],
): IngestCompileResult {
  const validEntries = entries.filter((entry) => entry.text.trim().length > 0);
  const validCount = validEntries.length;

  let text: string;
  let mode: IngestCompileMode;

  if (validCount === 0) {
    mode = "empty";
    text = stripMarkerForEmptyState(baseMetaPrompt);
  } else if (validCount === 1) {
    mode = "single";
    text = injectInputBlock(
      baseMetaPrompt,
      formatSingleEntryBlock(validEntries[0]),
    );
  } else {
    mode = "batch";
    const body = injectInputBlock(
      baseMetaPrompt,
      formatBatchEntriesBlock(validEntries),
    );
    text = `${buildBatchHeader(validCount)}${body}`;
  }

  return {
    mode,
    validCount,
    text,
    stats: {
      chars: Array.from(text).length,
      estimatedTokens: estimateTokens(text),
    },
  };
}
