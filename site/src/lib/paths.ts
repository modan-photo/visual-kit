/**
 * Static asset & content URL resolution utilities.
 * Supports both standalone relative deployment (`base: "./"`) and embedded
 * micro-frontend hosting via `assetBaseUrl`.
 */

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function trimLeadingSlash(url: string): string {
  return url.replace(/^\/+/, "");
}

function normalizePosixSegments(input: string): string {
  const parts = input.replace(/\\/g, "/").split("/");
  const stack: string[] = [];

  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      stack.pop();
    } else {
      stack.push(part);
    }
  }

  return stack.join("/");
}

/**
 * Returns the base prefix pointing to `public/` (where `content-index.json`
 * and `content/` live).
 */
export function resolveBasePrefix(assetBaseUrl?: string): string {
  if (assetBaseUrl && assetBaseUrl.trim()) {
    return trimTrailingSlash(assetBaseUrl.trim());
  }
  return ".";
}

/** URL to `content-index.json`. */
export function resolveIndexUrl(assetBaseUrl?: string): string {
  return `${resolveBasePrefix(assetBaseUrl)}/content-index.json`;
}

/** URL to a file inside `public/content/<relPath>`. */
export function resolveContentUrl(
  relPath: string,
  assetBaseUrl?: string,
): string {
  const normalized = normalizePosixSegments(trimLeadingSlash(relPath));
  return `${resolveBasePrefix(assetBaseUrl)}/content/${normalized}`;
}

/**
 * Rewrites relative image paths found inside Markdown documents:
 * - `../../assets/diagrams/foo.png` -> `<base>/content/assets/diagrams/foo.png`
 * - `content/assets/film/bar.jpg` -> `<base>/content/assets/film/bar.jpg`
 * - `./img.png` -> resolved relative to the current doc path inside `content/`
 * External `http(s)://`, `data:`, and `blob:` URLs are preserved verbatim.
 */
export function resolveMarkdownImageSrc(
  rawSrc: string | undefined,
  docRelPath: string,
  assetBaseUrl?: string,
): string {
  if (!rawSrc) return "";
  const src = rawSrc.trim();

  if (/^(?:https?:|data:|blob:)/i.test(src) || src.startsWith("//")) {
    return src;
  }

  const cleaned = src.replace(/\\/g, "/");

  // Explicit `content/assets/...` or `/content/assets/...`
  const contentPrefixMatch = cleaned.match(/^\/?content\/(.+)$/i);
  if (contentPrefixMatch) {
    return resolveContentUrl(contentPrefixMatch[1], assetBaseUrl);
  }

  // Relative path pointing into `assets/...` (e.g. `../../assets/...`)
  const assetsMatch = cleaned.match(/(?:^|\/)(assets\/.+)$/i);
  if (assetsMatch) {
    return resolveContentUrl(assetsMatch[1], assetBaseUrl);
  }

  // Generic relative path resolved against the document's directory within `content/`
  const docDir = docRelPath.includes("/")
    ? docRelPath.slice(0, docRelPath.lastIndexOf("/"))
    : "";
  const combined = docDir ? `${docDir}/${cleaned}` : cleaned;
  return resolveContentUrl(combined, assetBaseUrl);
}

/**
 * Resolves a relative link inside a Markdown document to a normalized
 * `content/`-relative path (used for internal doc/recipe navigation).
 */
export function resolveRelativeContentPath(
  href: string,
  docRelPath: string,
): string | null {
  if (
    !href ||
    /^(?:https?:|mailto:|tel:|#)/i.test(href) ||
    href.startsWith("//")
  ) {
    return null;
  }

  const [pathOnly] = href.split("#");
  if (!pathOnly) return null;

  const cleaned = pathOnly.replace(/\\/g, "/");
  const contentMatch = cleaned.match(/^\/?content\/(.+)$/i);
  if (contentMatch) {
    return normalizePosixSegments(contentMatch[1]);
  }

  const docDir = docRelPath.includes("/")
    ? docRelPath.slice(0, docRelPath.lastIndexOf("/"))
    : "";
  const combined = docDir ? `${docDir}/${cleaned}` : cleaned;

  // If traversing above content/ (e.g. ../../../FEATURE-BACKLOG.md), detect overflow
  const parts = combined.split("/");
  let depth = 0;
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      depth -= 1;
      if (depth < 0) return null;
    } else {
      depth += 1;
    }
  }

  return normalizePosixSegments(combined);
}
