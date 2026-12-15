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
  series_id?: string;
  series_name?: string;
  series_order?: number;
  derived_from?: string;
}

type AssetSourceType = "original" | "collected" | "adapted";

interface AssetSource {
  type: AssetSourceType;
  original_lang?: string;
  platform: string;
  author: string;
  url: string;
  collected_at: string;
  note: string;
}

type PromptVariableType = "select" | "text" | "number" | "tags";
type PromptVariableGroup =
  | "core"
  | "composition"
  | "style"
  | "typography"
  | "constraints";
type PromptInputMode = "image-to-image" | "text-to-image";
type PromptLang = "en" | "zh-CN" | "zh-TW";

interface PromptVariable {
  key: string;
  label: string;
  type: PromptVariableType;
  default: string | number | string[];
  options?: string[];
  min?: number;
  max?: number;
  required?: boolean;
  group?: PromptVariableGroup;
}

interface ContentPromptItem {
  id: string;
  title: string;
  summary: string;
  module: string;
  category: string;
  input_mode?: PromptInputMode;
  prompt_lang?: PromptLang;
  aspect_ratio?: string;
  status: string;
  tags: string[];
  linked_tools: string[];
  source: AssetSource;
  variables: PromptVariable[];
  path: string;
}

interface SkillKnowledgeSlot {
  key: string;
  label: string;
  default_doc_ids: string[];
  allowed_modules: string[];
}

interface SkillOptionalScript {
  id: string;
  label: string;
  path: string;
  default_enabled: boolean;
}

interface ContentSkillItem {
  id: string;
  name: string;
  title: string;
  summary: string;
  version: string;
  status: string;
  tags: string[];
  linked_tools: string[];
  source: AssetSource;
  variables: PromptVariable[];
  knowledge_slots: SkillKnowledgeSlot[];
  optional_scripts: SkillOptionalScript[];
  dir: string;
  path: string;
  skill_md_path: string | null;
  reference_files: string[];
  script_files: string[];
}

interface ContentModuleMeta {
  key: string;
  title: string;
  shortTitle: string;
  description: string;
  docCount: number;
}

type ToolArchiveCategory =
  | "ui-helper"
  | "shader-algo"
  | "preset-data"
  | "ai-workflow";
type ToolArchiveStatus = "planned" | "beta" | "stable";

interface ToolArchiveMatrixItem {
  is_matrix: true;
  title: string;
  summary: string;
  path: string;
}

interface ToolArchiveDossierItem {
  tool_id: string;
  title: string;
  category: ToolArchiveCategory;
  status: ToolArchiveStatus;
  one_liner: string;
  similar_tools: string[];
  related_docs: string[];
  path: string;
}

interface ToolArchiveIndex {
  matrix: ToolArchiveMatrixItem | null;
  dossiers: ToolArchiveDossierItem[];
}

interface ContentIndex {
  generatedAt: string;
  totalDocs: number;
  totalRecipes: number;
  totalPrompts: number;
  totalSkills: number;
  modules: ContentModuleMeta[];
  docs: ContentDocItem[];
  recipes: ContentRecipeItem[];
  prompts: ContentPromptItem[];
  skills: ContentSkillItem[];
  toolArchive: ToolArchiveIndex;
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

/** AI workflow asset roots (relative to `content/`), indexed separately from knowledge docs. */
const PROMPTS_REL_DIR = "03-parameters-recipes/prompts";
const SKILLS_REL_DIR = "03-parameters-recipes/skills";
const TOOLS_ARCHIVE_REL_DIR = "tools-archive";
const AI_WORKFLOW_PREFIXES = [`${PROMPTS_REL_DIR}/`, `${SKILLS_REL_DIR}/`];
const TOOL_ARCHIVE_CATEGORIES: readonly ToolArchiveCategory[] = [
  "ui-helper",
  "shader-algo",
  "preset-data",
  "ai-workflow",
];
const TOOL_ARCHIVE_STATUSES: readonly ToolArchiveStatus[] = [
  "planned",
  "beta",
  "stable",
];

const SOURCE_TYPES: readonly AssetSourceType[] = ["original", "collected", "adapted"];
const VARIABLE_TYPES: readonly PromptVariableType[] = ["select", "text", "number", "tags"];
const VARIABLE_GROUPS: readonly PromptVariableGroup[] = [
  "core",
  "composition",
  "style",
  "typography",
  "constraints",
];
const PROMPT_INPUT_MODES: readonly PromptInputMode[] = [
  "image-to-image",
  "text-to-image",
];
const PROMPT_LANGS: readonly PromptLang[] = ["en", "zh-CN", "zh-TW"];
const PROMPT_CATEGORIES = ["image-editing", "image-generation", "style-analysis", "diagnosis"];
const AI_ASSET_STATUSES = ["draft", "verified", "archived"];

const buildIssues: string[] = [];

function reportIssue(scope: string, message: string): void {
  const line = `${scope}: ${message}`;
  buildIssues.push(line);
  console.warn(`[build-content-index] ${line}`);
}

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
    // Tool archive dossiers & matrix are indexed by buildToolArchiveIndex, never mixed into 01~07 docs.
    if (relPosix.startsWith(`${TOOLS_ARCHIVE_REL_DIR}/`)) {
      continue;
    }
    // Prompt templates and skill packages are indexed by buildPromptsIndex / buildSkillsIndex.
    if (AI_WORKFLOW_PREFIXES.some((prefix) => relPosix.startsWith(prefix))) {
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
          series_id?: string;
          series_name?: string;
          series_order?: number;
          derived_from?: string;
        };
      };

      const meta = parsed.meta ?? {};
      const tags = Array.isArray(meta.tags)
        ? meta.tags.filter((t): t is string => typeof t === "string")
        : [];

      const recipeEntry: ContentRecipeItem = {
        preset_id:
          typeof meta.id === "string" && meta.id ? meta.id : fallbackId,
        name:
          typeof meta.name === "string" && meta.name ? meta.name : fallbackId,
        category: typeof meta.category === "string" ? meta.category : "",
        description:
          typeof meta.description === "string" ? meta.description : "",
        tags,
        path: relPosix,
      };
      if (typeof meta.series_id === "string" && meta.series_id.trim()) {
        recipeEntry.series_id = meta.series_id.trim();
      }
      if (typeof meta.series_name === "string" && meta.series_name.trim()) {
        recipeEntry.series_name = meta.series_name.trim();
      }
      if (
        typeof meta.series_order === "number" &&
        Number.isFinite(meta.series_order)
      ) {
        recipeEntry.series_order = meta.series_order;
      }
      if (typeof meta.derived_from === "string" && meta.derived_from.trim()) {
        recipeEntry.derived_from = meta.derived_from.trim();
      }

      recipes.push(recipeEntry);
    } catch (error) {
      console.warn(
        `[build-content-index] Failed to parse recipe ${relPosix}:`,
        error,
      );
    }
  }

  return recipes;
}

/* -------------------------------------------------------------------------- */
/* Minimal YAML subset parser (nested maps / sequences / flow collections)    */
/* Used for AI workflow frontmatter (source objects, variables arrays).       */
/* -------------------------------------------------------------------------- */

type YamlValue = string | number | boolean | null | YamlValue[] | YamlMap;
interface YamlMap {
  [key: string]: YamlValue;
}

interface YamlLine {
  raw: string;
  text: string;
  indent: number;
  lineNo: number;
}

function parseYamlScalar(raw: string): YamlValue {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return unquoteScalar(trimmed);
  }
  if (trimmed === "" || trimmed === "~" || trimmed === "null") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

function parseYamlFlow(text: string, lineNo: number): YamlValue {
  let i = 0;
  const fail = (message: string): never => {
    throw new Error(`YAML line ${lineNo}: ${message} in "${text}"`);
  };
  const ws = (): void => {
    while (i < text.length && /\s/.test(text[i])) i += 1;
  };

  const scalarToken = (isKey: boolean): YamlValue => {
    ws();
    const quote = text[i];
    if (quote === '"' || quote === "'") {
      let j = i + 1;
      while (j < text.length) {
        if (quote === '"' && text[j] === "\\") {
          j += 2;
          continue;
        }
        if (text[j] === quote) {
          if (quote === "'" && text[j + 1] === "'") {
            j += 2;
            continue;
          }
          break;
        }
        j += 1;
      }
      if (j >= text.length) fail("unterminated string");
      const token = text.slice(i, j + 1);
      i = j + 1;
      return unquoteScalar(token);
    }
    let j = i;
    while (j < text.length) {
      const c = text[j];
      if (c === "," || c === "]" || c === "}") break;
      if (isKey && c === ":") break;
      j += 1;
    }
    const token = text.slice(i, j);
    i = j;
    return parseYamlScalar(token);
  };

  const value = (): YamlValue => {
    ws();
    const ch = text[i];
    if (ch === "[") {
      i += 1;
      const arr: YamlValue[] = [];
      ws();
      if (text[i] === "]") {
        i += 1;
        return arr;
      }
      for (;;) {
        arr.push(value());
        ws();
        if (text[i] === ",") {
          i += 1;
          ws();
          if (text[i] === "]") {
            i += 1;
            return arr;
          }
          continue;
        }
        if (text[i] === "]") {
          i += 1;
          return arr;
        }
        return fail("expected ',' or ']'");
      }
    }
    if (ch === "{") {
      i += 1;
      const map: YamlMap = {};
      ws();
      if (text[i] === "}") {
        i += 1;
        return map;
      }
      for (;;) {
        const key = scalarToken(true);
        ws();
        if (text[i] !== ":") fail("expected ':' in flow mapping");
        i += 1;
        ws();
        map[String(key)] =
          text[i] === "," || text[i] === "}" ? null : value();
        ws();
        if (text[i] === ",") {
          i += 1;
          ws();
          if (text[i] === "}") {
            i += 1;
            return map;
          }
          continue;
        }
        if (text[i] === "}") {
          i += 1;
          return map;
        }
        return fail("expected ',' or '}'");
      }
    }
    return scalarToken(false);
  };

  const result = value();
  ws();
  if (i < text.length) fail("unexpected trailing characters");
  return result;
}

function parseYaml(source: string): YamlValue {
  const lines: YamlLine[] = source.split(/\r?\n/).map((raw, idx) => ({
    raw,
    text: stripInlineComment(raw),
    indent: raw.length - raw.trimStart().length,
    lineNo: idx + 1,
  }));
  let pos = 0;

  const fail = (line: YamlLine, message: string): never => {
    throw new Error(`YAML line ${line.lineNo}: ${message}`);
  };
  const skipBlank = (): void => {
    while (pos < lines.length && !lines[pos].text) pos += 1;
  };
  const isSeqItem = (text: string): boolean =>
    text === "-" || text.startsWith("- ");
  const matchKey = (text: string): { key: string; rest: string } | null => {
    if (/^["'[{]/.test(text)) return null;
    const m = text.match(/^([^\s:][^:]*?)\s*:(?:\s+(.*))?$/);
    return m ? { key: m[1].trim(), rest: (m[2] ?? "").trim() } : null;
  };
  const inlineValue = (text: string, line: YamlLine): YamlValue =>
    text.startsWith("[") || text.startsWith("{")
      ? parseYamlFlow(text, line.lineNo)
      : parseYamlScalar(text);

  const parseBlockScalar = (indicator: string, parentIndent: number): string => {
    const collected: string[] = [];
    let blockIndent = -1;
    while (pos < lines.length) {
      const line = lines[pos];
      const blank = line.raw.trim() === "";
      if (!blank && line.indent <= parentIndent) break;
      if (!blank && blockIndent < 0) blockIndent = line.indent;
      collected.push(blank ? "" : line.raw.slice(Math.max(blockIndent, 0)));
      pos += 1;
    }
    while (collected.length && collected[collected.length - 1] === "") collected.pop();
    return indicator.startsWith(">")
      ? collected.join(" ").replace(/\s+/g, " ").trim()
      : collected.join("\n");
  };

  const parseBlock = (indent: number): YamlValue => {
    skipBlank();
    if (pos >= lines.length || lines[pos].indent < indent) return null;
    const line = lines[pos];
    return isSeqItem(line.text) ? parseSeq(line.indent) : parseMap(line.indent);
  };

  const parseValueAfterKey = (rest: string, indent: number, line: YamlLine): YamlValue => {
    if (rest === "") {
      skipBlank();
      const next = lines[pos];
      if (!next) return null;
      if (next.indent > indent) return parseBlock(next.indent);
      if (next.indent === indent && isSeqItem(next.text)) return parseSeq(indent);
      return null;
    }
    if (/^[|>][-+]?$/.test(rest)) {
      return parseBlockScalar(rest, indent);
    }
    return inlineValue(rest, line);
  };

  function parseMap(indent: number): YamlMap {
    const map: YamlMap = {};
    for (;;) {
      skipBlank();
      if (pos >= lines.length) break;
      const line = lines[pos];
      if (line.indent < indent) break;
      if (line.indent > indent) fail(line, "unexpected indentation");
      if (isSeqItem(line.text)) break;
      const kv = matchKey(line.text);
      if (!kv) return fail(line, `expected "key: value", got "${line.text}"`);
      pos += 1;
      map[kv.key] = parseValueAfterKey(kv.rest, indent, line);
    }
    return map;
  }

  function parseSeq(indent: number): YamlValue[] {
    const arr: YamlValue[] = [];
    for (;;) {
      skipBlank();
      if (pos >= lines.length) break;
      const line = lines[pos];
      if (line.indent < indent) break;
      if (line.indent > indent) fail(line, "unexpected indentation in sequence");
      if (!isSeqItem(line.text)) break;

      const after = line.text.slice(1).trimStart();
      if (!after) {
        pos += 1;
        skipBlank();
        const next = lines[pos];
        arr.push(next && next.indent > indent ? parseBlock(next.indent) : null);
        continue;
      }

      const childIndent = indent + (line.text.length - after.length);
      if (isSeqItem(after) || matchKey(after)) {
        // Re-read the remainder of "- " as the first line of a nested block.
        lines[pos] = { ...line, text: after, indent: childIndent };
        arr.push(parseBlock(childIndent));
      } else {
        pos += 1;
        arr.push(inlineValue(after, line));
      }
    }
    return arr;
  }

  const result = parseBlock(0);
  skipBlank();
  if (pos < lines.length) fail(lines[pos], "unexpected content");
  return result;
}

function splitFrontmatter(markdown: string): { frontmatter: string | null; body: string } {
  const normalized = markdown.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return { frontmatter: null, body: normalized };
  return { frontmatter: match[1], body: normalized.slice(match[0].length) };
}

/* -------------------------------------------------------------------------- */
/* AI workflow asset normalization                                             */
/* -------------------------------------------------------------------------- */

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toStr(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function toStrArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => toStr(item)).filter(Boolean);
  const single = toStr(value);
  return single ? [single] : [];
}

function toNum(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function normalizeSource(raw: unknown, scope: string): AssetSource {
  if (raw === undefined || raw === null) {
    reportIssue(scope, "missing `source`; defaulting source.type to \"original\"");
  } else if (!isPlainObject(raw)) {
    reportIssue(scope, "`source` must be an object");
  }
  const src = isPlainObject(raw) ? raw : {};
  const rawType = toStr(src.type);
  const isKnownType = (SOURCE_TYPES as readonly string[]).includes(rawType);
  if (rawType && !isKnownType) {
    reportIssue(scope, `unknown source.type "${rawType}" (expected ${SOURCE_TYPES.join(" | ")})`);
  }
  const collectedAt = toStr(src.collected_at);
  if (collectedAt && !/^\d{4}-\d{2}-\d{2}$/.test(collectedAt)) {
    reportIssue(scope, `source.collected_at "${collectedAt}" should be YYYY-MM-DD`);
  }
  const originalLang = toStr(src.original_lang);
  return {
    type: isKnownType ? (rawType as AssetSourceType) : "original",
    ...(originalLang ? { original_lang: originalLang } : {}),
    platform: toStr(src.platform),
    author: toStr(src.author),
    url: toStr(src.url),
    collected_at: collectedAt,
    note: toStr(src.note),
  };
}

function normalizeVariables(raw: unknown, scope: string): PromptVariable[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    reportIssue(scope, "`variables` must be an array");
    return [];
  }

  const seen = new Set<string>();
  const variables: PromptVariable[] = [];

  raw.forEach((item: unknown, idx) => {
    if (!isPlainObject(item)) {
      reportIssue(scope, `variables[${idx}] must be an object`);
      return;
    }
    const key = toStr(item.key);
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) {
      reportIssue(scope, `variables[${idx}] has invalid key "${key}"`);
      return;
    }
    if (seen.has(key)) {
      reportIssue(scope, `duplicate variable key "${key}"`);
      return;
    }
    seen.add(key);

    const rawType = toStr(item.type, "text");
    let type: PromptVariableType = "text";
    if ((VARIABLE_TYPES as readonly string[]).includes(rawType)) {
      type = rawType as PromptVariableType;
    } else {
      reportIssue(scope, `variable "${key}" has unknown type "${rawType}"; treated as text`);
    }
    const label = toStr(item.label, key) || key;
    const options = toStrArray(item.options);
    const variable: PromptVariable = { key, label, type, default: "" };

    if (type === "select") {
      variable.default = toStr(item.default, options[0] ?? "");
      variable.options = options;
      if (options.length === 0) {
        reportIssue(scope, `select variable "${key}" has no options`);
      } else if (!options.includes(variable.default)) {
        reportIssue(scope, `select variable "${key}" default "${variable.default}" is not in options`);
      }
    } else if (type === "number") {
      const min = toNum(item.min);
      const max = toNum(item.max);
      const def = toNum(item.default);
      if (item.default !== undefined && item.default !== null && def === undefined) {
        reportIssue(scope, `number variable "${key}" default is not numeric`);
      }
      const value = def ?? min ?? 0;
      variable.default = value;
      if (min !== undefined) variable.min = min;
      if (max !== undefined) variable.max = max;
      if (min !== undefined && max !== undefined && min > max) {
        reportIssue(scope, `number variable "${key}" has min > max`);
      }
      if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
        reportIssue(scope, `number variable "${key}" default is out of range`);
      }
    } else if (type === "tags") {
      variable.default = Array.isArray(item.default)
        ? toStrArray(item.default)
        : toStr(item.default)
            .split(/[,，、]/)
            .map((s) => s.trim())
            .filter(Boolean);
      if (options.length) variable.options = options;
    } else {
      variable.default = Array.isArray(item.default)
        ? toStrArray(item.default).join("、")
        : toStr(item.default);
    }

    if (item.required !== undefined && item.required !== null) {
      if (typeof item.required === "boolean") {
        if (item.required) variable.required = true;
      } else {
        reportIssue(scope, `variable "${key}" field \`required\` must be a boolean`);
      }
    }

    const rawGroup = toStr(item.group);
    if (rawGroup) {
      if ((VARIABLE_GROUPS as readonly string[]).includes(rawGroup)) {
        variable.group = rawGroup as PromptVariableGroup;
      } else {
        reportIssue(
          scope,
          `variable "${key}" has unknown group "${rawGroup}" (expected ${VARIABLE_GROUPS.join(" | ")})`,
        );
      }
    }

    variables.push(variable);
  });

  return variables;
}

/** Collect `{{key}}` placeholders outside HTML comments and before `<!-- ORIGINAL_PROMPT -->`. */
function extractPlaceholders(text: string): Set<string> {
  const beforeOriginal = text.split(/<!--\s*ORIGINAL_PROMPT\s*-->/i)[0] ?? text;
  const stripped = beforeOriginal.replace(/<!--[\s\S]*?-->/g, "");
  const keys = new Set<string>();
  const pattern = /\{\{\s*([A-Za-z][A-Za-z0-9_]*)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(stripped)) !== null) {
    keys.add(match[1]);
  }
  return keys;
}

function checkPlaceholderConsistency(
  body: string,
  variables: PromptVariable[],
  scope: string,
): void {
  const used = extractPlaceholders(body);
  const declared = new Set(variables.map((v) => v.key));
  for (const key of used) {
    if (!declared.has(key)) reportIssue(scope, `placeholder {{${key}}} is not declared in variables`);
  }
  for (const key of declared) {
    if (!used.has(key)) reportIssue(scope, `variable "${key}" is declared but never used in the body`);
  }
}

function buildPromptsIndex(): ContentPromptItem[] {
  const promptsDir = path.join(sourceContentDir, ...PROMPTS_REL_DIR.split("/"));
  if (!fs.existsSync(promptsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(promptsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".md"))
    .map((entry) => path.join(promptsDir, entry.name))
    .sort((a, b) => a.localeCompare(b));

  const prompts: ContentPromptItem[] = [];

  for (const fullPath of files) {
    const relPosix = toPosixPath(path.relative(sourceContentDir, fullPath));
    const fallbackId = path.basename(fullPath, ".md");
    const { frontmatter, body } = splitFrontmatter(fs.readFileSync(fullPath, "utf8"));

    if (frontmatter === null) {
      reportIssue(relPosix, "missing YAML frontmatter; skipped");
      continue;
    }

    let parsed: YamlValue;
    try {
      parsed = parseYaml(frontmatter);
    } catch (error) {
      reportIssue(relPosix, `failed to parse frontmatter (${(error as Error).message}); skipped`);
      continue;
    }
    const fm: Record<string, unknown> = isPlainObject(parsed) ? parsed : {};

    const category = toStr(fm.category);
    if (!PROMPT_CATEGORIES.includes(category)) {
      reportIssue(relPosix, `category "${category}" should be one of ${PROMPT_CATEGORIES.join(" | ")}`);
    }
    const status = toStr(fm.status, "draft") || "draft";
    if (!AI_ASSET_STATUSES.includes(status)) {
      reportIssue(relPosix, `status "${status}" should be one of ${AI_ASSET_STATUSES.join(" | ")}`);
    }

    const variables = normalizeVariables(fm.variables, relPosix);
    checkPlaceholderConsistency(body, variables, relPosix);

    const rawInputMode = toStr(fm.input_mode);
    let inputMode: PromptInputMode | undefined;
    if (rawInputMode) {
      if ((PROMPT_INPUT_MODES as readonly string[]).includes(rawInputMode)) {
        inputMode = rawInputMode as PromptInputMode;
      } else {
        reportIssue(
          relPosix,
          `input_mode "${rawInputMode}" should be one of ${PROMPT_INPUT_MODES.join(" | ")}`,
        );
      }
    }

    const rawPromptLang = toStr(fm.prompt_lang);
    let promptLang: PromptLang | undefined;
    if (rawPromptLang) {
      if ((PROMPT_LANGS as readonly string[]).includes(rawPromptLang)) {
        promptLang = rawPromptLang as PromptLang;
      } else {
        reportIssue(
          relPosix,
          `prompt_lang "${rawPromptLang}" should be one of ${PROMPT_LANGS.join(" | ")}`,
        );
      }
    }

    const aspectRatio = toStr(fm.aspect_ratio) || undefined;

    const item: ContentPromptItem = {
      id: toStr(fm.id, fallbackId) || fallbackId,
      title: toStr(fm.title, fallbackId) || fallbackId,
      summary: toStr(fm.summary),
      module: toStr(fm.module, "03-parameters-recipes") || "03-parameters-recipes",
      category,
      ...(inputMode ? { input_mode: inputMode } : {}),
      ...(promptLang ? { prompt_lang: promptLang } : {}),
      ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
      status,
      tags: toStrArray(fm.tags),
      linked_tools: fm.linked_tools === undefined ? ["prompt-studio"] : toStrArray(fm.linked_tools),
      source: normalizeSource(fm.source, relPosix),
      variables,
      path: relPosix,
    };

    prompts.push(item);
  }

  prompts.sort((a, b) => a.id.localeCompare(b.id));
  return prompts;
}

function normalizeKnowledgeSlots(raw: unknown, scope: string): SkillKnowledgeSlot[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    reportIssue(scope, "`knowledge_slots` must be an array");
    return [];
  }
  const slots: SkillKnowledgeSlot[] = [];
  raw.forEach((item: unknown, idx) => {
    const key = isPlainObject(item) ? toStr(item.key) : "";
    if (!isPlainObject(item) || !key) {
      reportIssue(scope, `knowledge_slots[${idx}] must be an object with a key`);
      return;
    }
    slots.push({
      key,
      label: toStr(item.label, key) || key,
      default_doc_ids: toStrArray(item.default_doc_ids),
      allowed_modules: toStrArray(item.allowed_modules),
    });
  });
  return slots;
}

function normalizeOptionalScripts(
  raw: unknown,
  skillDir: string,
  scope: string,
): SkillOptionalScript[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    reportIssue(scope, "`optional_scripts` must be an array");
    return [];
  }
  const scripts: SkillOptionalScript[] = [];
  raw.forEach((item: unknown, idx) => {
    const scriptPath = isPlainObject(item) ? toPosixPath(toStr(item.path)) : "";
    if (!isPlainObject(item) || !scriptPath) {
      reportIssue(scope, `optional_scripts[${idx}] must be an object with a path`);
      return;
    }
    if (!fs.existsSync(path.join(skillDir, ...scriptPath.split("/")))) {
      reportIssue(scope, `optional script "${scriptPath}" does not exist`);
    }
    const id = toStr(item.id, path.basename(scriptPath)) || path.basename(scriptPath);
    scripts.push({
      id,
      label: toStr(item.label, id) || id,
      path: scriptPath,
      default_enabled: item.default_enabled === true,
    });
  });
  return scripts;
}

/** OS / editor / interpreter artifacts that must never be indexed or synced. */
const JUNK_DIR_NAMES = new Set(["__pycache__", ".ipynb_checkpoints", ".pytest_cache", "node_modules", ".git"]);
const JUNK_FILE_NAMES = new Set([".ds_store", "thumbs.db", "desktop.ini"]);
const JUNK_FILE_PATTERN = /(\.pyc|\.pyo|\.swp|\.swo|~)$|^\._|^~\$/i;

function isJunkPath(relPosix: string): boolean {
  const segments = relPosix.split("/");
  const fileName = segments[segments.length - 1] ?? "";
  return (
    segments.slice(0, -1).some((segment) => JUNK_DIR_NAMES.has(segment)) ||
    JUNK_FILE_NAMES.has(fileName.toLowerCase()) ||
    JUNK_FILE_PATTERN.test(fileName)
  );
}

function listRelativeFiles(dir: string): string[] {
  return walkFiles(dir)
    .map((file) => toPosixPath(path.relative(sourceContentDir, file)))
    .filter((rel) => !isJunkPath(rel))
    .sort((a, b) => a.localeCompare(b));
}

function buildSkillsIndex(): ContentSkillItem[] {
  const skillsDir = path.join(sourceContentDir, ...SKILLS_REL_DIR.split("/"));
  if (!fs.existsSync(skillsDir)) {
    return [];
  }

  const skillDirs = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(skillsDir, entry.name))
    .sort((a, b) => a.localeCompare(b));

  const skills: ContentSkillItem[] = [];

  for (const skillDir of skillDirs) {
    const dirName = path.basename(skillDir);
    const dirRel = toPosixPath(path.relative(sourceContentDir, skillDir));
    const metaPath = path.join(skillDir, "skill.meta.json");
    const metaRel = `${dirRel}/skill.meta.json`;

    if (!fs.existsSync(metaPath)) {
      reportIssue(dirRel, "missing skill.meta.json; skipped");
      continue;
    }

    let meta: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(
        fs.readFileSync(metaPath, "utf8").replace(/^\uFEFF/, ""),
      );
      if (!isPlainObject(parsed)) throw new Error("root must be an object");
      meta = parsed;
    } catch (error) {
      reportIssue(metaRel, `failed to parse (${(error as Error).message}); skipped`);
      continue;
    }

    const name = toStr(meta.name, dirName) || dirName;
    if (name !== dirName) {
      reportIssue(metaRel, `name "${name}" should match directory name "${dirName}"`);
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
      reportIssue(metaRel, `name "${name}" should be kebab-case`);
    }
    const status = toStr(meta.status, "draft") || "draft";
    if (!AI_ASSET_STATUSES.includes(status)) {
      reportIssue(metaRel, `status "${status}" should be one of ${AI_ASSET_STATUSES.join(" | ")}`);
    }

    const variables = normalizeVariables(meta.variables, metaRel);

    const skillMdPath = path.join(skillDir, "SKILL.md");
    let skillMdRel: string | null = null;
    if (fs.existsSync(skillMdPath)) {
      skillMdRel = `${dirRel}/SKILL.md`;
      const skillMd = fs.readFileSync(skillMdPath, "utf8");
      const skillFm = parseFrontmatter(skillMd);
      const mdName = asString(skillFm.name);
      if (mdName !== name) {
        reportIssue(skillMdRel, `frontmatter name "${mdName}" should equal "${name}"`);
      }
      if (!asString(skillFm.description)) {
        reportIssue(skillMdRel, "frontmatter `description` is required");
      }
      checkPlaceholderConsistency(splitFrontmatter(skillMd).body, variables, skillMdRel);
    } else {
      reportIssue(dirRel, "missing SKILL.md");
    }

    skills.push({
      id: toStr(meta.id, dirName) || dirName,
      name,
      title: toStr(meta.title, name) || name,
      summary: toStr(meta.summary),
      version: toStr(meta.version, "1.0.0") || "1.0.0",
      status,
      tags: toStrArray(meta.tags),
      linked_tools:
        meta.linked_tools === undefined ? ["skill-studio"] : toStrArray(meta.linked_tools),
      source: normalizeSource(meta.source, metaRel),
      variables,
      knowledge_slots: normalizeKnowledgeSlots(meta.knowledge_slots, metaRel),
      optional_scripts: normalizeOptionalScripts(meta.optional_scripts, skillDir, metaRel),
      dir: dirRel,
      path: metaRel,
      skill_md_path: skillMdRel,
      reference_files: listRelativeFiles(path.join(skillDir, "references")),
      script_files: listRelativeFiles(path.join(skillDir, "scripts")),
    });
  }

  skills.sort((a, b) => a.id.localeCompare(b.id));
  return skills;
}

function buildToolArchiveIndex(): ToolArchiveIndex {
  const archiveDir = path.join(sourceContentDir, TOOLS_ARCHIVE_REL_DIR);
  if (!fs.existsSync(archiveDir)) {
    return { matrix: null, dossiers: [] };
  }

  const files = fs
    .readdirSync(archiveDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.toLowerCase().endsWith(".md") &&
        !isJunkPath(entry.name),
    )
    .map((entry) => path.join(archiveDir, entry.name))
    .sort((a, b) => a.localeCompare(b));

  let matrix: ToolArchiveMatrixItem | null = null;
  const dossiers: ToolArchiveDossierItem[] = [];
  const seenToolIds = new Map<string, string>();

  for (const fullPath of files) {
    const relPosix = toPosixPath(path.relative(sourceContentDir, fullPath));
    const fileName = path.basename(fullPath);
    const fallbackId = path.basename(fullPath, ".md");
    const raw = fs.readFileSync(fullPath, "utf8");
    const fm = parseFrontmatter(raw);

    const isMatrixFlag = asString(fm.is_matrix).toLowerCase() === "true";
    if (isMatrixFlag || fileName === "_comparison-matrix.md") {
      if (matrix) {
        reportIssue(
          relPosix,
          `multiple tool archive matrix files detected (already using ${matrix.path})`,
        );
      }
      matrix = {
        is_matrix: true,
        title: asString(fm.title, "Tool Selection & Comparison Matrix"),
        summary: asString(fm.summary, ""),
        path: relPosix,
      };
      continue;
    }

    const toolId = asString(fm.tool_id, fallbackId);
    const prevPath = seenToolIds.get(toolId);
    if (prevPath) {
      reportIssue(
        relPosix,
        `duplicate tool_id "${toolId}" (already used by ${prevPath})`,
      );
    } else {
      seenToolIds.set(toolId, relPosix);
    }

    const rawCategory = asString(fm.category, "ui-helper");
    const category: ToolArchiveCategory = (
      TOOL_ARCHIVE_CATEGORIES as readonly string[]
    ).includes(rawCategory)
      ? (rawCategory as ToolArchiveCategory)
      : "ui-helper";
    if (!(TOOL_ARCHIVE_CATEGORIES as readonly string[]).includes(rawCategory)) {
      reportIssue(
        relPosix,
        `category "${rawCategory}" should be one of ${TOOL_ARCHIVE_CATEGORIES.join(" | ")}`,
      );
    }

    const rawStatus = asString(fm.status, "beta");
    const status: ToolArchiveStatus = (
      TOOL_ARCHIVE_STATUSES as readonly string[]
    ).includes(rawStatus)
      ? (rawStatus as ToolArchiveStatus)
      : "beta";
    if (!(TOOL_ARCHIVE_STATUSES as readonly string[]).includes(rawStatus)) {
      reportIssue(
        relPosix,
        `status "${rawStatus}" should be one of ${TOOL_ARCHIVE_STATUSES.join(" | ")}`,
      );
    }

    dossiers.push({
      tool_id: toolId,
      title: asString(fm.title, toolId),
      category,
      status,
      one_liner: asString(fm.one_liner, ""),
      similar_tools: asStringArray(fm.similar_tools),
      related_docs: asStringArray(fm.related_docs),
      path: relPosix,
    });
  }

  dossiers.sort((a, b) => a.tool_id.localeCompare(b.tool_id));
  return { matrix, dossiers };
}

function checkDuplicateIds(groups: Array<{ kind: string; items: Array<{ id: string; path: string }> }>): void {
  const seen = new Map<string, string>();
  for (const group of groups) {
    for (const item of group.items) {
      const previous = seen.get(item.id);
      if (previous) {
        reportIssue(item.path, `duplicate id "${item.id}" (already used by ${previous})`);
      } else {
        seen.set(item.id, item.path);
      }
    }
  }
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
    if (relPosix.startsWith("00-templates/") || isJunkPath(relPosix)) {
      continue;
    }

    // prompts/*.md are synced as Markdown so prompt-studio can fetch template bodies via `path`.
    const lower = relPosix.toLowerCase();
    const isAsset = relPosix.startsWith("assets/");
    const isMarkdown = lower.endsWith(".md");
    const isJson = lower.endsWith(".json");
    // Skill packages keep their scripts/ and references/ files (any extension) for downstream packaging.
    const isSkillFile = relPosix.startsWith(`${SKILLS_REL_DIR}/`);

    if (!isAsset && !isMarkdown && !isJson && !isSkillFile) {
      continue;
    }

    const destPath = path.join(targetContentDir, relPosix);
    copyFileEnsured(fullPath, destPath);

    if (isAsset || (isSkillFile && !isMarkdown && !isJson)) {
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
  const prompts = buildPromptsIndex();
  const skills = buildSkillsIndex();
  const toolArchive = buildToolArchiveIndex();
  const modules = buildModulesMeta(docs);
  const syncStats = syncStaticContent();

  checkDuplicateIds([
    { kind: "docs", items: docs },
    { kind: "prompts", items: prompts },
    { kind: "skills", items: skills },
  ]);

  const index: ContentIndex = {
    generatedAt: new Date().toISOString(),
    totalDocs: docs.length,
    totalRecipes: recipes.length,
    totalPrompts: prompts.length,
    totalSkills: skills.length,
    modules,
    docs,
    recipes,
    prompts,
    skills,
    toolArchive,
  };

  fs.writeFileSync(
    targetIndexPath,
    `${JSON.stringify(index, null, 2)}\n`,
    "utf8",
  );

  console.log(
    `[build-content-index] Indexed ${docs.length} docs, ${recipes.length} recipes, ` +
      `${prompts.length} prompts, ${skills.length} skills, ` +
      `${toolArchive.dossiers.length} tool dossiers${toolArchive.matrix ? " + matrix" : ""} across ${modules.length} modules ` +
      `(synced ${syncStats.copiedMarkdown} md, ${syncStats.copiedJson} json, ${syncStats.copiedAssets} assets; ` +
      `${buildIssues.length} warnings).`,
  );
}

main();
