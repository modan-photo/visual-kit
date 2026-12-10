/**
 * AI Workflow template engine (framework-free, pure TypeScript).
 *
 * Shared by `prompt-studio` (phase 2) and `skill-studio` (phase 3):
 * - strips YAML frontmatter / authoring comments from prompt or SKILL.md sources;
 * - derives default values from `variables` slot definitions;
 * - formats values per slot type and compiles `{{key}}` placeholders into
 *   copy-ready plain text plus highlightable segments.
 *
 * MUST NOT import React, DOM APIs or any UI code.
 */

import type { PromptVariable } from "../../types";

export type TemplateValue = string | number | string[];
export type TemplateValues = Record<string, TemplateValue>;

export interface TemplateSegment {
  type: "text" | "variable";
  content: string;
  /** Variable key (only for `variable` segments). */
  key?: string;
  /** True when the variable value deviates from its default. */
  isModified?: boolean;
  /** True when the placeholder has no matching variable definition. */
  isUnresolved?: boolean;
}

export interface TemplateStats {
  chars: number;
  estimatedTokens: number;
}

export interface CompileResult {
  plainText: string;
  segments: TemplateSegment[];
  modifiedCount: number;
  modifiedKeys: string[];
  /** Placeholders found in the body without a matching variable definition. */
  unresolvedKeys: string[];
  stats: TemplateStats;
}

const PLACEHOLDER_PATTERN = /\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}/g;
const FRONTMATTER_PATTERN = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/;
const ORIGINAL_PROMPT_MARKER = /<!--\s*ORIGINAL_PROMPT\s*-->/i;
const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
/** CJK ideographs, kana, hangul and full-width punctuation. */
const CJK_PATTERN =
  /[\u2e80-\u2fff\u3000-\u303f\u3040-\u30ff\u3100-\u312f\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
const CJK_GLOBAL_PATTERN = new RegExp(CJK_PATTERN.source, "g");

function normalizeNewlines(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/**
 * Removes the leading YAML frontmatter block (and BOM) and returns the body.
 * Blank lines and paragraph structure inside the body are preserved; only
 * leading blank lines directly after the frontmatter are dropped.
 */
export function stripFrontmatter(rawMarkdown: string): string {
  const normalized = normalizeNewlines(rawMarkdown.replace(/^\uFEFF/, ""));
  const body = normalized.replace(FRONTMATTER_PATTERN, "");
  return body.replace(/^\n+/, "");
}

export interface SplitPromptBodyResult {
  /** Clean parameterized template body (frontmatter, comments and original prompt excluded). */
  templateBody: string;
  /** Unmodified original-language prompt text following `<!-- ORIGINAL_PROMPT -->`, if present. */
  originalPrompt: string | null;
}

/**
 * Splits a prompt Markdown document into its parameterized `templateBody` and
 * optional `originalPrompt` (everything after `<!-- ORIGINAL_PROMPT -->`,
 * matched case-insensitively with optional surrounding whitespace).
 */
export function splitPromptBody(rawMarkdown: string): SplitPromptBodyResult {
  const stripped = stripFrontmatter(rawMarkdown);
  const markerMatch = ORIGINAL_PROMPT_MARKER.exec(stripped);

  const rawTemplate =
    markerMatch && markerMatch.index !== undefined
      ? stripped.slice(0, markerMatch.index)
      : stripped;
  const rawOriginal =
    markerMatch && markerMatch.index !== undefined
      ? stripped.slice(markerMatch.index + markerMatch[0].length)
      : "";

  const templateBody = rawTemplate
    .replace(HTML_COMMENT_PATTERN, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+|\n+$/g, "");

  const cleanedOriginal = rawOriginal
    .replace(/[ \t]+$/gm, "")
    .replace(/^\n+|\n+$/g, "");

  return {
    templateBody,
    originalPrompt: cleanedOriginal.length > 0 ? cleanedOriginal : null,
  };
}

/**
 * Returns the copy-ready template body of a prompt asset:
 * frontmatter, HTML authoring comments and any `<!-- ORIGINAL_PROMPT -->`
 * section removed, surrounding blank lines trimmed, and runs of 3+ blank lines
 * collapsed to one blank line.
 */
export function extractTemplateBody(rawMarkdown: string): string {
  return splitPromptBody(rawMarkdown).templateBody;
}

/** Unique placeholder keys in order of first appearance. */
export function findPlaceholders(body: string): string[] {
  const keys: string[] = [];
  for (const match of body.matchAll(PLACEHOLDER_PATTERN)) {
    if (!keys.includes(match[1])) keys.push(match[1]);
  }
  return keys;
}

export function containsCjk(text: string): boolean {
  return CJK_PATTERN.test(text);
}

function cloneDefault(variable: PromptVariable): TemplateValue {
  switch (variable.type) {
    case "tags":
      return Array.isArray(variable.default) ? [...variable.default] : [];
    case "number":
      return typeof variable.default === "number" ? variable.default : 0;
    default:
      return typeof variable.default === "string" ? variable.default : "";
  }
}

/** Initial value map built from slot defaults. */
export function getDefaultValues(
  variables: readonly PromptVariable[],
): TemplateValues {
  const values: TemplateValues = {};
  for (const variable of variables) {
    values[variable.key] = cloneDefault(variable);
  }
  return values;
}

export function clampNumber(value: number, variable: PromptVariable): number {
  if (variable.type !== "number") return value;
  let next = value;
  if (typeof variable.min === "number") next = Math.max(variable.min, next);
  if (typeof variable.max === "number") next = Math.min(variable.max, next);
  return next;
}

function toTagList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[,，、\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Coerces an arbitrary (possibly stale or user-supplied) value into the shape
 * expected by the slot type. Missing / invalid values fall back to the default.
 */
export function normalizeValue(
  value: unknown,
  variable: PromptVariable,
): TemplateValue {
  if (value === undefined || value === null) return cloneDefault(variable);

  switch (variable.type) {
    case "tags":
      return toTagList(value);
    case "number": {
      const num =
        typeof value === "number" ? value : Number(String(value).trim());
      if (
        !Number.isFinite(num) ||
        (typeof value === "string" && !value.trim())
      ) {
        return cloneDefault(variable);
      }
      return clampNumber(num, variable);
    }
    default:
      return Array.isArray(value) ? toTagList(value).join(" ") : String(value);
  }
}

/** Joins tag items with `、` when any item contains CJK text, otherwise `, `. */
export function joinTags(items: readonly string[]): string {
  return items.join(items.some((item) => containsCjk(item)) ? "、" : ", ");
}

/**
 * Formats a slot value for insertion into the template.
 * - `tags`: joined per language convention (an explicitly emptied list renders as "");
 * - `text` / `select`: blank text falls back to the default (never "undefined");
 * - `number`: clamped to `min`/`max`, invalid input falls back to the default.
 */
export function formatVariableValue(
  value: TemplateValue | undefined,
  variable: PromptVariable,
): string {
  const normalized = normalizeValue(value, variable);

  if (variable.type === "tags") {
    return joinTags(normalized as string[]);
  }
  if (variable.type === "number") {
    return String(normalized);
  }

  const text = String(normalized);
  if (text.trim()) return text.trim();
  const fallback = typeof variable.default === "string" ? variable.default : "";
  return fallback.trim();
}

function canonical(value: TemplateValue): string {
  return JSON.stringify(
    Array.isArray(value)
      ? value
      : typeof value === "number"
        ? value
        : value.trim(),
  );
}

/** True when the value deviates from the slot default. */
export function isValueModified(
  value: TemplateValue | undefined,
  variable: PromptVariable,
): boolean {
  if (value === undefined) return false;
  const normalized = normalizeValue(value, variable);
  // Blank text renders the default (see formatVariableValue), so it is not a modification.
  if (typeof normalized === "string" && !normalized.trim()) return false;
  return canonical(normalized) !== canonical(cloneDefault(variable));
}

/** Rough token estimate: ~1 token per CJK char, ~4 chars per token otherwise. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const cjkCount = text.match(CJK_GLOBAL_PATTERN)?.length ?? 0;
  const otherCount = Array.from(text).length - cjkCount;
  return Math.ceil(cjkCount + otherCount / 4);
}

function pushText(segments: TemplateSegment[], content: string): void {
  if (!content) return;
  const last = segments[segments.length - 1];
  if (last && last.type === "text") {
    last.content += content;
  } else {
    segments.push({ type: "text", content });
  }
}

/**
 * Replaces every `{{key}}` placeholder in `body` with the formatted value.
 * Placeholders without a variable definition are kept verbatim and reported
 * via `unresolvedKeys` so callers can surface the authoring error.
 */
export function compileTemplate(
  body: string,
  variables: readonly PromptVariable[],
  values: TemplateValues,
): CompileResult {
  const byKey = new Map(variables.map((variable) => [variable.key, variable]));
  const segments: TemplateSegment[] = [];
  const unresolved: string[] = [];
  const normalizedBody = normalizeNewlines(body);
  let cursor = 0;

  for (const match of normalizedBody.matchAll(PLACEHOLDER_PATTERN)) {
    const start = match.index ?? 0;
    pushText(segments, normalizedBody.slice(cursor, start));
    cursor = start + match[0].length;

    const key = match[1];
    const variable = byKey.get(key);
    if (!variable) {
      if (!unresolved.includes(key)) unresolved.push(key);
      segments.push({
        type: "variable",
        key,
        content: match[0],
        isUnresolved: true,
      });
      continue;
    }
    segments.push({
      type: "variable",
      key,
      content: formatVariableValue(values[key], variable),
      isModified: isValueModified(values[key], variable),
    });
  }
  pushText(segments, normalizedBody.slice(cursor));

  const modifiedKeys = variables
    .filter((variable) => isValueModified(values[variable.key], variable))
    .map((variable) => variable.key);
  const plainText = segments.map((segment) => segment.content).join("");

  return {
    plainText,
    segments,
    modifiedCount: modifiedKeys.length,
    modifiedKeys,
    unresolvedKeys: unresolved,
    stats: {
      chars: Array.from(plainText).length,
      estimatedTokens: estimateTokens(plainText),
    },
  };
}
