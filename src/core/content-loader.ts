/**
 * Lightweight readers for AI workflow assets on top of `content-index.json`.
 * All network reads go through `resolveContentUrl(…, assetBaseUrl)` so the
 * standalone site and embedded micro-frontend resolve identical paths.
 */

import { resolveContentUrl } from "@/lib/paths";
import type {
  ContentDocItem,
  ContentIndex,
  ContentPromptItem,
} from "@/types/content";

/** Modules whose notes can be injected into prompt slots as style references. */
export const STYLE_SOURCE_MODULES = [
  "02-aesthetics-style-dna",
  "06-case-studies",
] as const;

/** Prompt templates from the loaded index (empty for indexes built before phase 1). */
export function getPromptList(
  index: ContentIndex | null | undefined,
): ContentPromptItem[] {
  return Array.isArray(index?.prompts) ? index.prompts : [];
}

/** Style DNA & case study notes available for knowledge-base injection. */
export function getStyleSourceDocs(
  index: ContentIndex | null | undefined,
): ContentDocItem[] {
  if (!index) return [];
  return index.docs.filter((doc) =>
    (STYLE_SOURCE_MODULES as readonly string[]).includes(doc.module),
  );
}

const markdownCache = new Map<string, Promise<string>>();

/**
 * Fetches a `content/`-relative Markdown file (raw text, including frontmatter).
 * Results are memoized per resolved URL; failed requests are evicted so a retry refetches.
 */
export function loadContentMarkdown(
  relPath: string,
  assetBaseUrl?: string,
): Promise<string> {
  const url = resolveContentUrl(relPath, assetBaseUrl);
  const cached = markdownCache.get(url);
  if (cached) return cached;

  const request = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} (${url})`);
      return res.text();
    })
    .catch((error: unknown) => {
      markdownCache.delete(url);
      throw error;
    });

  markdownCache.set(url, request);
  return request;
}

/** Raw Markdown source of a prompt template. */
export function loadPromptMarkdown(
  prompt: Pick<ContentPromptItem, "path">,
  assetBaseUrl?: string,
): Promise<string> {
  return loadContentMarkdown(prompt.path, assetBaseUrl);
}

/* -------------------------------------------------------------------------- */
/* Ingest meta-prompt (content/00-templates/meta-prompt-ingest.md)             */
/* -------------------------------------------------------------------------- */

export interface IngestMetaPrompt {
  text: string;
  origin: "template" | "builtin";
}

/** Condensed fallback used when the template document cannot be parsed. */
const BUILTIN_INGEST_META_PROMPT = `你是「visual-kit」提示词资产入库助手。请把我在文末提供的【原始 Prompt】转换为一个符合 tpl-prompt.md 规范的参数化模板 Markdown 文件。

1. 不可变骨架（任务类型、输出结构、硬性约束）保持原文措辞；用户会按审美偏好替换的片段抽离为 {{variable_key}} 占位符。
2. variables：每项含 key（snake_case）、label、type（select | text | number | tags）、default；select 必须提供 options 且 default 属于 options；number 提供 min / max；tags 的 default 为字符串数组。正文占位符与 variables 必须一一对应。
3. Frontmatter：id（PRM-<主题>-<三位序号>）、title、summary、module: 03-parameters-recipes、category（image-editing | image-generation | style-analysis | diagnosis）、status: draft、tags、linked_tools: [prompt-studio]、source（type: original | collected | adapted；platform / author / url / collected_at / note，未知保留 ""，禁止臆造）。
4. 正文：先写一段 HTML 注释形式的使用说明，再写参数化后的 Prompt 骨架。
5. 将完整文件放在一个 markdown 代码块中输出；随后一行以「⚠️ 来源待补全：」列出 source 中仍为空的字段。

# 输入
- 来源信息（可选）：类型=；平台=；作者=；链接=；收集日期=；备注=
- 原始 Prompt：
<<<
（在此粘贴原始 Prompt）
>>>`;

/**
 * Extracts the first fenced block (```` or ```) that follows the
 * "元提示词一" (raw prompt → template) heading of the ingest document.
 */
export function extractIngestMetaPrompt(markdown: string): string | null {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  const headingIndex = normalized.search(/^##\s+元提示词一/m);
  if (headingIndex < 0) return null;
  const section = normalized.slice(headingIndex);
  const fence = section.match(/^(`{3,})[^\n]*\n([\s\S]*?)\n\1[ \t]*$/m);
  return fence ? fence[2].trim() : null;
}

let ingestPromise: Promise<IngestMetaPrompt> | null = null;

/**
 * Loads the "raw prompt → standard template" meta-prompt on demand.
 * `00-templates/` is not synced to `public/`, so the document is bundled as a
 * lazily-loaded raw chunk (works identically in standalone and micro builds).
 */
export function loadIngestMetaPrompt(): Promise<IngestMetaPrompt> {
  if (!ingestPromise) {
    ingestPromise =
      import("../../content/00-templates/meta-prompt-ingest.md?raw")
        .then((mod) => {
          const extracted = extractIngestMetaPrompt(mod.default);
          return extracted
            ? { text: extracted, origin: "template" as const }
            : { text: BUILTIN_INGEST_META_PROMPT, origin: "builtin" as const };
        })
        .catch(() => ({
          text: BUILTIN_INGEST_META_PROMPT,
          origin: "builtin" as const,
        }));
  }
  return ingestPromise;
}

/** Recommended landing directory for new prompt templates. */
export const PROMPTS_CONTENT_DIR = "content/03-parameters-recipes/prompts/";
