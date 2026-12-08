import { resolveMarkdownImageSrc } from "@/lib/paths";
import { getToolById, TOOL_REGISTRY } from "@tools/registry";
import type { ToolLaunchContext, ToolManifest } from "@tools/types";
import type { ContentDocItem } from "@/types/content";

/**
 * Returns all tools linked to a document by merging:
 * 1. Explicit `doc.linked_tools` IDs declared in document Frontmatter;
 * 2. Tools in `TOOL_REGISTRY` whose `relatedDocIds` include `doc.id`.
 */
export function getToolsForDoc(
  doc: Pick<ContentDocItem, "id" | "linked_tools">,
): ToolManifest[] {
  const result: ToolManifest[] = [];
  const seenToolIds = new Set<string>();

  const pushUnique = (manifest: ToolManifest | undefined): void => {
    if (!manifest) return;
    const key = manifest.id.toLowerCase();
    if (seenToolIds.has(key)) return;
    seenToolIds.add(key);
    result.push(manifest);
  };

  for (const toolId of doc.linked_tools ?? []) {
    pushUnique(getToolById(toolId));
  }

  const normalizedDocId = doc.id.trim().toLowerCase();
  if (normalizedDocId) {
    for (const manifest of TOOL_REGISTRY) {
      const hasDocRef = manifest.relatedDocIds?.some(
        (relatedId) => relatedId.trim().toLowerCase() === normalizedDocId,
      );
      if (hasDocRef) {
        pushUnique(manifest);
      }
    }
  }

  return result;
}

/**
 * Returns all documents linked to a tool by merging:
 * 1. `manifest.relatedDocIds` declared on the tool manifest;
 * 2. Documents in `allDocs` whose `linked_tools` include `toolId`.
 */
export function getDocsForTool(
  toolId: string,
  allDocs: readonly ContentDocItem[],
): ContentDocItem[] {
  const normalizedToolId = toolId.trim().toLowerCase();
  if (!normalizedToolId) {
    return [];
  }

  const result: ContentDocItem[] = [];
  const seenDocIds = new Set<string>();

  const docById = new Map<string, ContentDocItem>();
  for (const doc of allDocs) {
    docById.set(doc.id.trim().toLowerCase(), doc);
  }

  const pushUnique = (doc: ContentDocItem | undefined): void => {
    if (!doc) return;
    const key = doc.id.trim().toLowerCase();
    if (seenDocIds.has(key)) return;
    seenDocIds.add(key);
    result.push(doc);
  };

  const manifest = getToolById(toolId);
  for (const relatedDocId of manifest?.relatedDocIds ?? []) {
    pushUnique(docById.get(relatedDocId.trim().toLowerCase()));
  }

  for (const doc of allDocs) {
    const hasToolRef = doc.linked_tools?.some(
      (id) => id.trim().toLowerCase() === normalizedToolId,
    );
    if (hasToolRef) {
      pushUnique(doc);
    }
  }

  return result;
}

/**
 * Assembles a `ToolLaunchContext` from a document and resolves any reference
 * image paths against `assetBaseUrl`.
 */
export function buildToolLaunchContext(
  doc: ContentDocItem,
  assetBaseUrl?: string,
): ToolLaunchContext {
  const referenceImages = Array.from(
    new Set(
      (doc.reference_images ?? [])
        .map((src) => resolveMarkdownImageSrc(src, doc.path, assetBaseUrl))
        .filter(Boolean),
    ),
  );

  return {
    sourceDocId: doc.id,
    recipeIds: [...doc.linked_recipes],
    palette: [...doc.dominant_palette],
    referenceImages,
  };
}
