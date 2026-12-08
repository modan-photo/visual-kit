import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

interface ContentDocItem {
  id: string;
  title: string;
  summary: string;
  module: string;
  sub_module: string;
  module_path: string;
  status: string;
  tags: string[];
  linked_recipes: string[];
  linked_tools: string[];
  dominant_palette: string[];
  reference_images: string[];
  feature_potential: string;
  target_feature: string;
  path: string;
}

interface ContentRecipeItem {
  preset_id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  path: string;
}

interface ContentModuleMeta {
  key: string;
  title: string;
  shortTitle: string;
  description: string;
  docCount: number;
}

interface ContentIndex {
  generatedAt: string;
  totalDocs: number;
  totalRecipes: number;
  modules: ContentModuleMeta[];
  docs: ContentDocItem[];
  recipes: ContentRecipeItem[];
}

const KNOWN_MODULES: Array<Omit<ContentModuleMeta, "docCount">> = [
  {
    key: "01-theory-foundation",
    title: "底层视觉与色彩理论",
    shortTitle: "底层理论",
    description: "曝光、测光、动态范围、景深光学、色温白平衡与视觉构图基石。",
  },
  {
    key: "02-aesthetics-style-dna",
    title: "美学与风格基因库",
    shortTitle: "风格 DNA",
    description: "黑白影调、胶片乳剂质感、色彩搭配与光向塑形等可复现视觉基因。",
  },
  {
    key: "04-troubleshooting-sop",
    title: "排障诊断与实战 SOP",
    shortTitle: "实战 SOP",
    description: "全题材拍摄 SOP、画面问题决策树与前期到后期标准化工作流。",
  },
  {
    key: "05-engineering-output",
    title: "工程化与交付规范",
    shortTitle: "工程交付",
    description: "色彩空间管理、导出交付契约、防冲突命名规范与资产容灾备份。",
  },
  {
    key: "06-case-studies",
    title: "经典视觉案例拆解",
    shortTitle: "案例拆解",
    description: "电影、摄影与绘画作品的构图、光影、色彩主调与后期模仿拆解。",
  },
  {
    key: "07-gear-and-hardware",
    title: "摄影器材与硬件指南",
    shortTitle: "器材硬件",
    description:
      "镜头光学指标、机身画幅、控光附件与校色显示设备的任务导向选型。",
  },
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const sourceContentDir = path.join(repoRoot, "content");
const publicDir = path.join(repoRoot, "public");
const targetContentDir = path.join(publicDir, "content");
const targetIndexPath = path.join(publicDir, "content-index.json");

function toPosixPath(p: string): string {
  return p.split(path.sep).join("/");
}

function stripInlineComment(raw: string): string {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inDouble) {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (ch === "#" && !inSingle && !inDouble) {
      // Treat # as comment if at start or preceded by whitespace
      if (i === 0 || /\s/.test(raw[i - 1])) {
        return raw.slice(0, i).trim();
      }
    }
  }
  return raw.trim();
}

function unquoteScalar(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed) as string;
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function parseInlineArray(raw: string): string[] {
  const inner = raw.slice(1, -1).trim();
  if (!inner) {
    return [];
  }

  const items: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === "\\" && inDouble) {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (ch === "," && !inSingle && !inDouble) {
      const value = unquoteScalar(current);
      if (value) items.push(value);
      current = "";
      continue;
    }
    current += ch;
  }

  const tail = unquoteScalar(current);
  if (tail) items.push(tail);
  return items;
}

function parseFrontmatter(markdown: string): Record<string, string | string[]> {
  const normalized = markdown.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return {};
  }

  const lines = match[1].split(/\r?\n/);
  const result: Record<string, string | string[]> = {};
  let currentListKey: string | null = null;

  for (const rawLine of lines) {
    const trimmedLine = rawLine.trim();
    if (!trimmedLine || trimmedLine.startsWith("#")) {
      continue;
    }

    if (currentListKey && /^\s*-\s+/.test(rawLine)) {
      const itemRaw = stripInlineComment(rawLine.replace(/^\s*-\s+/, ""));
      const itemVal = unquoteScalar(itemRaw);
      const list = result[currentListKey];
      if (Array.isArray(list) && itemVal) {
        list.push(itemVal);
      }
      continue;
    }

    const kvMatch = rawLine.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kvMatch) {
      currentListKey = null;
      continue;
    }

    const key = kvMatch[1].trim();
    const cleanedValue = stripInlineComment(kvMatch[2]);

    if (cleanedValue === "") {
      result[key] = [];
      currentListKey = key;
      continue;
    }

    currentListKey = null;

    if (cleanedValue.startsWith("[") && cleanedValue.endsWith("]")) {
      result[key] = parseInlineArray(cleanedValue);
    } else {
      result[key] = unquoteScalar(cleanedValue);
    }
  }

  return result;
}

function asString(value: string | string[] | undefined, fallback = ""): string {
  if (typeof value === "string") {
    return value.trim();
  }
  return fallback;
}

function asStringArray(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => item.trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function extractReferenceImages(
  markdown: string,
  frontmatterImages: string[],
): string[] {
  const normalized = markdown.replace(/^\uFEFF/, "");
  const body = normalized
    .replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "");

  const images = new Set<string>(frontmatterImages);
  const imagePattern = /!\[[^\]]*\]\(\s*([^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = imagePattern.exec(body)) !== null) {
    const rawUrl = match[1]?.trim();
    if (rawUrl) {
      images.add(rawUrl);
    }
  }

  return Array.from(images);
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function buildDocsIndex(): ContentDocItem[] {
  const allFiles = walkFiles(sourceContentDir);
  const docs: ContentDocItem[] = [];

  for (const fullPath of allFiles) {
    if (!fullPath.toLowerCase().endsWith(".md")) {
      continue;
    }

    const relPosix = toPosixPath(path.relative(sourceContentDir, fullPath));
    if (relPosix.startsWith("00-templates/")) {
      continue;
    }

    const raw = fs.readFileSync(fullPath, "utf8");
    const fm = parseFrontmatter(raw);

    const pathSegments = relPosix.split("/");
    const dirModule = pathSegments[0] ?? "";
    const dirSubModule =
      pathSegments.length > 2 ? pathSegments.slice(1, -1).join("/") : "";

    const rawModuleField = asString(fm.module, "");
    const fmSegments = rawModuleField
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);

    const topModule = fmSegments[0] || dirModule;
    const derivedSubModule = fmSegments.slice(1).join("/") || dirSubModule;
    const subModule = asString(fm.sub_module, derivedSubModule);
    const modulePath = subModule ? `${topModule}/${subModule}` : topModule;

    const fallbackId = path.basename(fullPath, ".md");
    const doc: ContentDocItem = {
      id: asString(fm.id, fallbackId),
      title: asString(fm.title, fallbackId),
      summary: asString(fm.summary, ""),
      module: topModule,
      sub_module: subModule,
      module_path: modulePath,
      status: asString(fm.status, "draft"),
      tags: asStringArray(fm.tags),
      linked_recipes: asStringArray(fm.linked_recipes),
      linked_tools: asStringArray(fm.linked_tools),
      dominant_palette: asStringArray(fm.dominant_palette),
      reference_images: extractReferenceImages(
        raw,
        asStringArray(fm.reference_images),
      ),
      feature_potential: asString(fm.feature_potential, "none"),
      target_feature: asString(fm.target_feature, ""),
      path: relPosix,
    };

    docs.push(doc);
  }

  docs.sort((a, b) => {
    const modCmp = a.module.localeCompare(b.module);
    if (modCmp !== 0) return modCmp;
    const subCmp = a.sub_module.localeCompare(b.sub_module);
    if (subCmp !== 0) return subCmp;
    return a.id.localeCompare(b.id);
  });

  return docs;
}

function buildRecipesIndex(): ContentRecipeItem[] {
  const recipesDir = path.join(
    sourceContentDir,
    "03-parameters-recipes",
    "recipes",
  );
  if (!fs.existsSync(recipesDir)) {
    return [];
  }

  const files = fs
    .readdirSync(recipesDir, { withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"),
    )
    .map((entry) => path.join(recipesDir, entry.name))
    .sort((a, b) => a.localeCompare(b));

  const recipes: ContentRecipeItem[] = [];

  for (const fullPath of files) {
    const relPosix = toPosixPath(path.relative(sourceContentDir, fullPath));
    const fallbackId = path.basename(fullPath, ".json");

    try {
      const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8")) as {
        meta?: {
          id?: string;
          name?: string;
          category?: string;
          description?: string;
          tags?: unknown;
        };
      };

      const meta = parsed.meta ?? {};
      const tags = Array.isArray(meta.tags)
        ? meta.tags.filter((t): t is string => typeof t === "string")
        : [];

      recipes.push({
        preset_id:
          typeof meta.id === "string" && meta.id ? meta.id : fallbackId,
        name:
          typeof meta.name === "string" && meta.name ? meta.name : fallbackId,
        category: typeof meta.category === "string" ? meta.category : "",
        description:
          typeof meta.description === "string" ? meta.description : "",
        tags,
        path: relPosix,
      });
    } catch (error) {
      console.warn(
        `[build-content-index] Failed to parse recipe ${relPosix}:`,
        error,
      );
    }
  }

  return recipes;
}

function buildModulesMeta(docs: ContentDocItem[]): ContentModuleMeta[] {
  const countMap = new Map<string, number>();
  for (const doc of docs) {
    countMap.set(doc.module, (countMap.get(doc.module) ?? 0) + 1);
  }

  const knownKeys = new Set(KNOWN_MODULES.map((m) => m.key));
  const modules: ContentModuleMeta[] = KNOWN_MODULES.map((meta) => ({
    ...meta,
    docCount: countMap.get(meta.key) ?? 0,
  }));

  for (const [key, count] of countMap.entries()) {
    if (!knownKeys.has(key)) {
      modules.push({
        key,
        title: key,
        shortTitle: key,
        description: "",
        docCount: count,
      });
    }
  }

  return modules;
}

function copyFileEnsured(src: string, dest: string): void {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function syncStaticContent(): {
  copiedMarkdown: number;
  copiedJson: number;
  copiedAssets: number;
} {
  fs.rmSync(targetContentDir, { recursive: true, force: true });
  fs.mkdirSync(targetContentDir, { recursive: true });

  let copiedMarkdown = 0;
  let copiedJson = 0;
  let copiedAssets = 0;

  const allFiles = walkFiles(sourceContentDir);
  for (const fullPath of allFiles) {
    const relPosix = toPosixPath(path.relative(sourceContentDir, fullPath));
    if (relPosix.startsWith("00-templates/")) {
      continue;
    }

    const lower = relPosix.toLowerCase();
    const isAsset = relPosix.startsWith("assets/");
    const isMarkdown = lower.endsWith(".md");
    const isJson = lower.endsWith(".json");

    if (!isAsset && !isMarkdown && !isJson) {
      continue;
    }

    const destPath = path.join(targetContentDir, relPosix);
    copyFileEnsured(fullPath, destPath);

    if (isAsset) {
      copiedAssets += 1;
    } else if (isMarkdown) {
      copiedMarkdown += 1;
    } else if (isJson) {
      copiedJson += 1;
    }
  }

  // Ensure assets directory structure exists in public/content/assets
  const sourceAssetsDir = path.join(sourceContentDir, "assets");
  if (fs.existsSync(sourceAssetsDir)) {
    fs.mkdirSync(path.join(targetContentDir, "assets"), { recursive: true });
  }

  return { copiedMarkdown, copiedJson, copiedAssets };
}

function main(): void {
  if (!fs.existsSync(sourceContentDir)) {
    throw new Error(`Source content directory not found: ${sourceContentDir}`);
  }

  fs.mkdirSync(publicDir, { recursive: true });

  const docs = buildDocsIndex();
  const recipes = buildRecipesIndex();
  const modules = buildModulesMeta(docs);
  const syncStats = syncStaticContent();

  const index: ContentIndex = {
    generatedAt: new Date().toISOString(),
    totalDocs: docs.length,
    totalRecipes: recipes.length,
    modules,
    docs,
    recipes,
  };

  fs.writeFileSync(
    targetIndexPath,
    `${JSON.stringify(index, null, 2)}\n`,
    "utf8",
  );

  console.log(
    `[build-content-index] Indexed ${docs.length} docs, ${recipes.length} recipes across ${modules.length} modules ` +
      `(synced ${syncStats.copiedMarkdown} md, ${syncStats.copiedJson} json, ${syncStats.copiedAssets} assets).`,
  );
}

main();
