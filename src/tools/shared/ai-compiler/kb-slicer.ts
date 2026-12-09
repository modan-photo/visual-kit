/**
 * Knowledge Base Slicer (framework-free, pure TypeScript).
 *
 * Extracts high-signal, execution-oriented sections from `content/` Markdown
 * notes so mounted `references/kb-*.md` files stay concise inside Agent context.
 */

import { stripFrontmatter } from "./template-engine";

export interface SliceMeta {
  id?: string;
  title?: string;
}

const HIGH_SIGNAL_HEADING_KEYWORDS = [
  "核心原理",
  "视觉特征",
  "典型参数",
  "决策路径",
  "校验红线",
  "模仿思路",
  "避坑",
  "适用场景",
  "禁忌",
  "排障",
  "诊断",
  "量化",
  "工作流",
  "步骤",
  "参数",
  "红线",
  "边界",
  "checklist",
  "core",
  "visual",
  "parameter",
  "workflow",
  "guardrail",
  "troubleshoot",
  "pitfall",
];

const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const IMAGE_LINE_PATTERN = /^\s*!\[[^\]]*\]\([^)]*\)\s*$/gm;
const INLINE_IMAGE_PATTERN = /!\[[^\]]*\]\([^)]*\)/g;

/** Builds a safe reference file path, e.g. `DNA-CLR-001` -> `references/kb-dna-clr-001.md`. */
export function toReferenceFileName(docId: string): string {
  const slug = docId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `references/kb-${slug || "note"}.md`;
}

function cleanMarkdownFragment(text: string): string {
  return text
    .replace(HTML_COMMENT_PATTERN, "")
    .replace(IMAGE_LINE_PATTERN, "")
    .replace(INLINE_IMAGE_PATTERN, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function headingMatchesKeywords(heading: string): boolean {
  const lower = heading.toLowerCase();
  return HIGH_SIGNAL_HEADING_KEYWORDS.some((kw) => lower.includes(kw));
}

interface MarkdownSection {
  heading: string;
  body: string;
}

function splitH2Sections(body: string): { lead: string; sections: MarkdownSection[] } {
  const lines = body.split("\n");
  const leadLines: string[] = [];
  const sections: MarkdownSection[] = [];
  let current: { heading: string; lines: string[] } | null = null;

  for (const line of lines) {
    const match = line.match(/^##\s+(.+?)\s*$/);
    if (match) {
      if (current) {
        sections.push({
          heading: current.heading,
          body: current.lines.join("\n"),
        });
      }
      current = { heading: match[1], lines: [] };
      continue;
    }
    if (current) {
      current.lines.push(line);
    } else {
      leadLines.push(line);
    }
  }

  if (current) {
    sections.push({
      heading: current.heading,
      body: current.lines.join("\n"),
    });
  }

  return { lead: leadLines.join("\n"), sections };
}

/**
 * Strips frontmatter and images, then extracts execution-relevant `##` sections.
 * Falls back to the cleaned full body when no section heading matches any keyword.
 */
export function sliceKnowledgeMarkdown(rawMarkdown: string, meta?: SliceMeta): string {
  const cleanedBody = cleanMarkdownFragment(stripFrontmatter(rawMarkdown));
  if (!cleanedBody) return "";

  const { lead, sections } = splitH2Sections(cleanedBody);
  const matchedSections = sections.filter((sec) => headingMatchesKeywords(sec.heading));

  const chunks: string[] = [];
  if (meta?.title || meta?.id) {
    const headingTitle = meta.title?.trim() || meta.id?.trim() || "";
    const idSuffix = meta.id && meta.title ? ` (${meta.id})` : "";
    chunks.push(`# ${headingTitle}${idSuffix}`);
  }

  if (matchedSections.length > 0) {
    const cleanLead = cleanMarkdownFragment(lead);
    if (cleanLead && cleanLead.length <= 280) {
      chunks.push(cleanLead);
    }
    for (const sec of matchedSections) {
      const secBody = cleanMarkdownFragment(sec.body);
      if (secBody) {
        chunks.push(`## ${sec.heading}\n\n${secBody}`);
      }
    }
  } else {
    chunks.push(cleanedBody);
  }

  return chunks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}
