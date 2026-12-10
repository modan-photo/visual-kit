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
  ContentSkillItem,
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

/** Skill packages from the loaded index (empty for indexes built before phase 1). */
export function getSkillList(
  index: ContentIndex | null | undefined,
): ContentSkillItem[] {
  return Array.isArray(index?.skills) ? index.skills : [];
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
const resolvedMarkdownCache = new Map<string, string>();

/**
 * Synchronous lookup for already-fetched prompt/content Markdown.
 * Enables zero-flicker switching between previously visited prompts.
 */
export function getCachedContentMarkdown(
  relPath: string,
  assetBaseUrl?: string,
): string | null {
  const url = resolveContentUrl(relPath, assetBaseUrl);
  return resolvedMarkdownCache.get(url) ?? null;
}

/** Synchronous cache lookup for a prompt template's raw Markdown source. */
export function getCachedPromptMarkdown(
  prompt: Pick<ContentPromptItem, "path">,
  assetBaseUrl?: string,
): string | null {
  return getCachedContentMarkdown(prompt.path, assetBaseUrl);
}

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
    .then((text) => {
      resolvedMarkdownCache.set(url, text);
      return text;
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

/** Fetches any text asset under `public/content/` (e.g. `SKILL.md`, `references/*`, `scripts/*.py`). */
export function loadContentText(
  relPath: string,
  assetBaseUrl?: string,
): Promise<string> {
  return loadContentMarkdown(relPath, assetBaseUrl);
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

1. 简体中文参数化 + 原文无损保留：无论原文何种语言，将骨架、指令与约束精准转译并参数化为简体中文（保护画面指定渲染的外文字面文本如 "Into The" 不被误译）；显式占位符（如 [CITY]）优先转为 {{key}} 并标 required: true、group: core；非简体中文原文须在正文末尾空一行写入 <!-- ORIGINAL_PROMPT --> 并在下方完整保留原文。
2. variables：每项含 key（snake_case）、label（简体中文）、type（select | text | number | tags）、default（简体中文），可选 required 与 group（core | composition | style | typography | constraints）；select 必须提供 options 且 default 属于 options；number 提供 min / max；tags 的 default 为字符串数组。参数化正文占位符与 variables 必须一一对应。
3. Frontmatter：id（PRM-<主题>-<三位序号>）、title、summary、module: 03-parameters-recipes、category（image-editing | image-generation | style-analysis | diagnosis）、input_mode（image-to-image | text-to-image）、prompt_lang: zh-CN、aspect_ratio（如 "3:4"）、status: draft、tags（简体中文）、linked_tools: [prompt-studio]、source（type: original | collected | adapted；original_lang；platform / author / url / collected_at / note，未知保留 ""，禁止臆造）。
4. 正文：先写一段 HTML 注释形式的使用说明，再写参数化后的 Prompt 骨架。
5. 将完整文件放在一个 markdown 代码块中输出；随后一行以「⚠️ 来源待补全：」列出 source 中仍为空的字段。

# 输入
<!-- RAW_PROMPTS_INPUT -->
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

/** Recommended landing directory for new skill packages. */
export const SKILLS_CONTENT_DIR =
  "content/03-parameters-recipes/skills/<kebab-case>/";

const BUILTIN_SKILL_INGEST_META_PROMPT = `你是「visual-kit」Agent Skill 架构师。请把我在文末描述的【修图 / 视觉工作流】拆解为一个可被 Agent 加载执行的标准 Skill，分别输出纯净的 SKILL.md 与符合 tpl-skill-meta.json 的定制清单 skill.meta.json。

1. 拆解原则：推理归 Prompt（写入 SKILL.md 执行步骤并标注 [推理]），计算归 Script（像素统计、尺寸裁切、EXIF 读写等拆入 scripts/ 并标注 [脚本]），长参考文档放 references/。
2. SKILL.md 保持纯净：YAML Frontmatter 仅保留 name（kebab-case）与 description，不得写入 id/version/tags/source 等管理字段；可定制参数以 {{variable_key}} 占位。
3. skill.meta.json：严格合法 JSON，包含 id（SKL-<主题>-<三位序号>）、name、title、summary、version、status、tags、linked_tools: ["skill-studio"]、source（type/platform/author/url/collected_at/note，未知留 "" 禁止臆造）、variables、knowledge_slots、optional_scripts。
4. 依次输出目录树、SKILL.md、skill.meta.json、各脚本代码块，并在末尾以「⚠️ 来源待补全：」提醒补全 source 空字段。

# 输入
- 来源信息（可选）：类型=；平台=；作者=；链接=；收集日期=；备注=
- 期望技能名（可选，kebab-case）：
- 工作流描述 / 操作步骤：
<<<
（在此粘贴修图或视觉工作流的描述、截图说明或步骤清单）
>>>`;

export function extractSkillIngestMetaPrompt(markdown: string): string | null {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  const headingIndex = normalized.search(/^##\s+元提示词二/m);
  if (headingIndex < 0) return null;
  const section = normalized.slice(headingIndex);
  const fence = section.match(/^(`{3,})[^\n]*\n([\s\S]*?)\n\1[ \t]*$/m);
  return fence ? fence[2].trim() : null;
}

let skillIngestPromise: Promise<IngestMetaPrompt> | null = null;

/** Loads the "workflow → standard Skill skeleton" meta-prompt (section 2 of meta-prompt-ingest.md). */
export function loadSkillIngestMetaPrompt(): Promise<IngestMetaPrompt> {
  if (!skillIngestPromise) {
    skillIngestPromise = import(
      "../../content/00-templates/meta-prompt-ingest.md?raw"
    )
      .then((mod) => {
        const extracted = extractSkillIngestMetaPrompt(mod.default);
        return extracted
          ? { text: extracted, origin: "template" as const }
          : {
              text: BUILTIN_SKILL_INGEST_META_PROMPT,
              origin: "builtin" as const,
            };
      })
      .catch(() => ({
        text: BUILTIN_SKILL_INGEST_META_PROMPT,
        origin: "builtin" as const,
      }));
  }
  return skillIngestPromise;
}
