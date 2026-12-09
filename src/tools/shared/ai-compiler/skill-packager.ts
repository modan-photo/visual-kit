/**
 * Multi-Target Skill Packager & Exporter (framework-free, pure TypeScript).
 *
 * Outputs:
 * 1. Browser-side `<skillName>.zip` archive via JSZip (`<skillName>/SKILL.md`,
 *    `<skillName>/references/...`, `<skillName>/scripts/...`);
 * 2. Single-file System Prompt combining compiled instructions + mounted refs;
 * 3. Concise IDE Rules block formatted for `.cursorrules` / `CLAUDE.md` / `AGENTS.md`.
 */

import JSZip from "jszip";
import { stripFrontmatter } from "./template-engine";

export interface SkillPackageFile {
  path: string;
  content: string;
}

function sanitizeSkillSlug(skillName: string): string {
  const cleaned = skillName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "custom-skill";
}

function normalizeRelativePath(relPath: string): string {
  return relPath.replace(/\\/g, "/").replace(/^\/+/, "");
}

/**
 * Generates a standard directory-structured `<skillName>.zip` Blob in the browser.
 * Root folder inside the archive is `<skillName>/`.
 */
export async function buildSkillZip(
  skillName: string,
  files: readonly SkillPackageFile[],
): Promise<Blob> {
  const rootFolder = sanitizeSkillSlug(skillName);
  const zip = new JSZip();
  const folder = zip.folder(rootFolder);

  if (!folder) {
    throw new Error(`Failed to initialize zip folder: ${rootFolder}`);
  }

  for (const file of files) {
    const cleanPath = normalizeRelativePath(file.path);
    if (!cleanPath) continue;
    folder.file(cleanPath, file.content);
  }

  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

/**
 * Synthesizes compiled `SKILL.md` and mounted reference slices into a single
 * copy-ready System Prompt with explicit XML boundaries.
 */
export function exportAsSystemPrompt(
  compiledSkillMd: string,
  mountedRefs: readonly SkillPackageFile[],
): string {
  const body = stripFrontmatter(compiledSkillMd).trim();
  const parts: string[] = [
    `<skill_instructions>\n${body}\n</skill_instructions>`,
  ];

  if (mountedRefs.length > 0) {
    const refBlocks = mountedRefs.map((ref) => {
      const cleanPath = normalizeRelativePath(ref.path);
      return `<reference path="${cleanPath}">\n${ref.content.trim()}\n</reference>`;
    });
    parts.push(`<mounted_references>\n${refBlocks.join("\n\n")}\n</mounted_references>`);
  }

  return parts.join("\n\n");
}

/**
 * Formats compiled `SKILL.md` and mounted reference slices as a concise Markdown
 * rules block ready to paste into `.cursorrules`, `CLAUDE.md`, or `AGENTS.md`.
 */
export function exportAsIdeRules(
  compiledSkillMd: string,
  mountedRefs: readonly SkillPackageFile[],
  skillName?: string,
): string {
  const body = stripFrontmatter(compiledSkillMd).trim();
  const headerName = skillName?.trim() || "Visual Workflow Skill";
  const lines: string[] = [
    `<!-- Modan Visual Skill Rules: ${headerName} -->`,
    `# Skill Rules: ${headerName}`,
    "",
    body,
  ];

  if (mountedRefs.length > 0) {
    lines.push("", "---", "", "## Mounted Knowledge References");
    for (const ref of mountedRefs) {
      const cleanPath = normalizeRelativePath(ref.path);
      lines.push("", `### ${cleanPath}`, "", ref.content.trim());
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
