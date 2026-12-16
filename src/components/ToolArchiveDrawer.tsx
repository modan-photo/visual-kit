import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  LayoutGrid,
  RotateCcw,
  X,
} from "lucide-react";
import type { Locale } from "../config/modules";
import { t, tDynamic } from "../i18n";
import { stripFrontmatter } from "../lib/markdown";
import { resolveContentUrl } from "../lib/paths";
import { getToolById } from "../tools/registry";
import type {
  ContentDocItem,
  ContentIndex,
  ToolArchiveDossierItem,
} from "../types/content";
import type { VisualKitMode } from "../types/contract";
import { DialogShell } from "./DialogShell";

export type ToolArchiveDrawerView = "dossier" | "matrix";

const MIN_DRAWER_WIDTH = 380;
const MAX_DRAWER_WIDTH = 1080;
const DEFAULT_DOSSIER_WIDTH = 540;
const DEFAULT_MATRIX_WIDTH = 720;
const NARROW_BREAKPOINT = 768;
const DRAWER_WIDTH_STORAGE_KEY = "vk:tool-archive-drawer-width";

function clampWidth(value: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, value)));
}

function computeMaxDrawerWidth(containerWidth: number): number {
  if (containerWidth <= 0) return MAX_DRAWER_WIDTH;
  return Math.max(
    MIN_DRAWER_WIDTH,
    Math.min(MAX_DRAWER_WIDTH, Math.floor(containerWidth * 0.9)),
  );
}

function readStoredDrawerWidth(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAWER_WIDTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= MIN_DRAWER_WIDTH) {
      return Math.round(Math.min(MAX_DRAWER_WIDTH, parsed));
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function writeStoredDrawerWidth(width: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DRAWER_WIDTH_STORAGE_KEY,
      String(Math.round(width)),
    );
  } catch {
    // Ignore storage access errors
  }
}

function clearStoredDrawerWidth(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAWER_WIDTH_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export interface ToolArchiveDrawerProps {
  open: boolean;
  view: ToolArchiveDrawerView;
  toolId?: string;
  activeWorkbenchToolId?: string;
  index: ContentIndex;
  mode: VisualKitMode;
  locale: Locale;
  assetBaseUrl?: string;
  onClose: () => void;
  onSelectDossier: (toolId: string) => void;
  onSelectMatrix: () => void;
  onNavigateTool: (toolId: string) => void;
  onNavigateDoc: (docId: string) => void;
}

export function ToolArchiveDrawer({
  open,
  view,
  toolId,
  activeWorkbenchToolId,
  index,
  mode,
  locale,
  assetBaseUrl,
  onClose,
  onSelectDossier,
  onSelectMatrix,
  onNavigateTool,
  onNavigateDoc,
}: ToolArchiveDrawerProps) {
  const isEmbedded = mode === "embedded";
  const cacheRef = useRef<Map<string, string>>(new Map());
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const liveWidthRef = useRef<number>(DEFAULT_DOSSIER_WIDTH);

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280,
  );
  const [customWidth, setCustomWidth] = useState<number | null>(() =>
    readStoredDrawerWidth(),
  );
  const [isResizing, setIsResizing] = useState(false);

  const [markdownBody, setMarkdownBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!open || isEmbedded || typeof document === "undefined") return;
    if (!isResizing) return;
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    return () => {
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
    };
  }, [isEmbedded, isResizing, open]);

  const isResizable = !isEmbedded && viewportWidth >= NARROW_BREAKPOINT;
  const maxDrawerWidth = useMemo(
    () => computeMaxDrawerWidth(viewportWidth),
    [viewportWidth],
  );
  const defaultDrawerWidth =
    view === "matrix" ? DEFAULT_MATRIX_WIDTH : DEFAULT_DOSSIER_WIDTH;
  const resolvedDrawerWidth = useMemo(
    () =>
      clampWidth(
        customWidth ?? defaultDrawerWidth,
        MIN_DRAWER_WIDTH,
        maxDrawerWidth,
      ),
    [customWidth, defaultDrawerWidth, maxDrawerWidth],
  );

  useEffect(() => {
    liveWidthRef.current = resolvedDrawerWidth;
    if (panelRef.current && isResizable) {
      panelRef.current.style.setProperty(
        "--vk-archive-drawer-w",
        `${resolvedDrawerWidth}px`,
      );
    }
  }, [isResizable, resolvedDrawerWidth]);

  const commitWidth = useCallback(
    (nextWidth: number) => {
      const clamped = clampWidth(nextWidth, MIN_DRAWER_WIDTH, maxDrawerWidth);
      liveWidthRef.current = clamped;
      panelRef.current?.style.setProperty(
        "--vk-archive-drawer-w",
        `${clamped}px`,
      );
      setCustomWidth(clamped);
      writeStoredDrawerWidth(clamped);
    },
    [maxDrawerWidth],
  );

  const resetWidth = useCallback(() => {
    const clampedDefault = clampWidth(
      defaultDrawerWidth,
      MIN_DRAWER_WIDTH,
      maxDrawerWidth,
    );
    liveWidthRef.current = clampedDefault;
    panelRef.current?.style.setProperty(
      "--vk-archive-drawer-w",
      `${clampedDefault}px`,
    );
    setCustomWidth(null);
    clearStoredDrawerWidth();
  }, [defaultDrawerWidth, maxDrawerWidth]);

  const handleResizePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isResizable) return;
      e.preventDefault();
      const measured =
        panelRef.current?.getBoundingClientRect().width ?? liveWidthRef.current;
      dragRef.current = {
        startX: e.clientX,
        startWidth: measured,
      };
      liveWidthRef.current = measured;
      setIsResizing(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [isResizable],
  );

  const handleResizePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      // Right-anchored drawer: dragging left widens, dragging right narrows
      const deltaX = drag.startX - e.clientX;
      const next = clampWidth(
        drag.startWidth + deltaX,
        MIN_DRAWER_WIDTH,
        maxDrawerWidth,
      );
      if (next !== liveWidthRef.current) {
        liveWidthRef.current = next;
        panelRef.current?.style.setProperty(
          "--vk-archive-drawer-w",
          `${next}px`,
        );
        handleRef.current?.setAttribute("aria-valuenow", String(next));
      }
    },
    [maxDrawerWidth],
  );

  const handleResizePointerEnd = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setIsResizing(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      commitWidth(liveWidthRef.current);
    },
    [commitWidth],
  );

  const handleResizeKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!isResizable) return;
      const step = e.shiftKey ? 64 : 24;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        commitWidth(liveWidthRef.current + step);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        commitWidth(liveWidthRef.current - step);
      } else if (e.key === "Home" || e.key === "Enter") {
        e.preventDefault();
        resetWidth();
      }
    },
    [commitWidth, isResizable, resetWidth],
  );

  const archive = index.toolArchive;
  const dossiers = useMemo(() => archive?.dossiers ?? [], [archive]);
  const matrix = archive?.matrix ?? null;

  const dossierById = useMemo(() => {
    const map = new Map<string, ToolArchiveDossierItem>();
    for (const item of dossiers) {
      map.set(item.tool_id.toLowerCase(), item);
    }
    return map;
  }, [dossiers]);

  const docById = useMemo(() => {
    const map = new Map<string, ContentDocItem>();
    for (const doc of index.docs) {
      map.set(doc.id.toLowerCase(), doc);
    }
    return map;
  }, [index.docs]);

  const activeDossier = useMemo(() => {
    if (!toolId) return undefined;
    return dossierById.get(toolId.toLowerCase());
  }, [dossierById, toolId]);

  const returnDossierId = useMemo(() => {
    if (toolId && dossierById.has(toolId.toLowerCase())) {
      return toolId;
    }
    if (
      activeWorkbenchToolId &&
      dossierById.has(activeWorkbenchToolId.toLowerCase())
    ) {
      return activeWorkbenchToolId;
    }
    return undefined;
  }, [activeWorkbenchToolId, dossierById, toolId]);

  const targetPath =
    view === "matrix" ? (matrix?.path ?? null) : (activeDossier?.path ?? null);

  useEffect(() => {
    if (!open || !targetPath) {
      setMarkdownBody("");
      setLoading(false);
      setError(null);
      return;
    }

    const cacheKey = `${assetBaseUrl ?? ""}::${targetPath}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached !== undefined) {
      setMarkdownBody(cached);
      setLoading(false);
      setError(null);
      if (scrollBodyRef.current) {
        scrollBodyRef.current.scrollTop = 0;
      }
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const url = resolveContentUrl(targetPath, assetBaseUrl);
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} (${url})`);
        }
        return res.text();
      })
      .then((raw) => {
        const body = stripFrontmatter(raw);
        cacheRef.current.set(cacheKey, body);
        setMarkdownBody(body);
        setLoading(false);
        if (scrollBodyRef.current) {
          scrollBodyRef.current.scrollTop = 0;
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : t(locale, "tools.archive.loadError"),
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [assetBaseUrl, locale, open, reloadTick, targetPath]);

  const resolveToolTitle = (id: string, fallbackTitle?: string): string => {
    const manifest = getToolById(id);
    if (manifest) {
      return tDynamic(locale, manifest.titleKey, fallbackTitle ?? id);
    }
    return fallbackTitle ?? id;
  };

  const activeToolManifest = activeDossier
    ? getToolById(activeDossier.tool_id)
    : undefined;
  const isAlreadyInWorkbench =
    Boolean(activeDossier) &&
    Boolean(activeWorkbenchToolId) &&
    activeDossier?.tool_id.toLowerCase() ===
      activeWorkbenchToolId?.toLowerCase();

  const panelStyle: CSSProperties | undefined = isResizable
    ? ({
        "--vk-archive-drawer-w": `${resolvedDrawerWidth}px`,
      } as CSSProperties)
    : undefined;

  return (
    <DialogShell
      open={open}
      ariaLabel={t(locale, "tools.archive.drawerAriaLabel")}
      variant="drawer"
      side="right"
      embedded={isEmbedded}
      onClose={onClose}
    >
      <aside
        ref={panelRef}
        className="vk-archive-drawer-panel"
        data-resizing={isResizing ? "true" : "false"}
        style={panelStyle}
      >
        {/* Sticky Top Chrome Bar */}
        <header className="vk-archive-drawer-topbar">
          <div className="vk-archive-drawer-topbar-left">
            {view === "dossier" ? (
              matrix ? (
                <button
                  type="button"
                  onClick={onSelectMatrix}
                  className="vk-archive-drawer-switch"
                >
                  <LayoutGrid size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "tools.archive.switchToMatrix")}</span>
                </button>
              ) : (
                <span className="vk-eyebrow font-mono">
                  {t(locale, "tools.archive.guideButton")}
                </span>
              )
            ) : returnDossierId ? (
              <button
                type="button"
                onClick={() => onSelectDossier(returnDossierId)}
                className="vk-archive-drawer-switch"
              >
                <BookOpen size={13} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "tools.archive.backToDossier")}</span>
              </button>
            ) : (
              <span className="vk-eyebrow font-mono">
                {t(locale, "tools.archive.compareButton")}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="vk-archive-drawer-close"
            aria-label={t(locale, "tools.archive.close")}
            title={t(locale, "tools.archive.close")}
          >
            <X size={16} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div ref={scrollBodyRef} className="vk-archive-drawer-body">
          {/* Header Meta Band */}
          {view === "matrix" ? (
            <section className="vk-archive-drawer-hero">
              <p className="vk-eyebrow font-mono">
                {t(locale, "tools.archive.eyebrowMatrix")}
              </p>
              <h2 className="vk-title-md mt-2">
                {matrix?.title ?? t(locale, "tools.archive.compareButton")}
              </h2>
              {matrix?.summary && (
                <p className="vk-deck mt-2 text-[15px]">{matrix.summary}</p>
              )}

              {dossiers.length > 0 && (
                <div className="vk-archive-drawer-link-group mt-4">
                  <span className="vk-archive-drawer-group-label font-mono">
                    {t(locale, "tools.archive.allDossiers")}
                  </span>
                  <div className="vk-archive-drawer-chip-list">
                    {dossiers.map((item) => (
                      <button
                        key={item.tool_id}
                        type="button"
                        onClick={() => onSelectDossier(item.tool_id)}
                        className="vk-tag-rule vk-archive-drawer-chip"
                      >
                        <BookOpen
                          size={12}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>
                          {resolveToolTitle(item.tool_id, item.title)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : activeDossier ? (
            <section className="vk-archive-drawer-hero">
              <div className="vk-archive-drawer-meta-row">
                <span className="vk-eyebrow font-mono">
                  {t(locale, "tools.archive.eyebrowDossier", {
                    category: tDynamic(
                      locale,
                      `tools.group.${activeDossier.category}`,
                      activeDossier.category,
                    ),
                  })}
                </span>
                <span className="vk-meta font-mono uppercase">
                  {tDynamic(
                    locale,
                    `tools.status.${activeDossier.status}`,
                    activeDossier.status,
                  )}
                </span>
              </div>

              <h2 className="vk-title-md mt-2">
                {resolveToolTitle(activeDossier.tool_id, activeDossier.title)}
              </h2>

              {activeDossier.one_liner && (
                <p className="vk-deck mt-2 text-[15px]">
                  {activeDossier.one_liner}
                </p>
              )}

              <div className="vk-archive-drawer-actions">
                <span className="vk-meta font-mono">
                  {activeDossier.tool_id}
                </span>

                {activeToolManifest &&
                  (isAlreadyInWorkbench ? (
                    <span className="vk-archive-drawer-current font-mono">
                      {t(locale, "tools.archive.currentTool")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTool(activeDossier.tool_id);
                        onClose();
                      }}
                      className="vk-action-btn"
                    >
                      <span>{t(locale, "tools.archive.openTool")}</span>
                      <ArrowUpRight
                        size={13}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
              </div>

              {/* Similar Tools Quick Compare / Switch */}
              {activeDossier.similar_tools.length > 0 && (
                <div className="vk-archive-drawer-link-group mt-4">
                  <span className="vk-archive-drawer-group-label font-mono">
                    {t(locale, "tools.archive.similarTools")}
                  </span>
                  <div className="vk-archive-drawer-chip-list">
                    {activeDossier.similar_tools.map((simId) => {
                      const simDossier = dossierById.get(simId.toLowerCase());
                      const simManifest = getToolById(simId);
                      const simLabel = resolveToolTitle(
                        simId,
                        simDossier?.title,
                      );
                      return (
                        <div key={simId} className="vk-archive-similar-pill">
                          <button
                            type="button"
                            disabled={!simDossier}
                            onClick={() => {
                              if (simDossier) {
                                onSelectDossier(simDossier.tool_id);
                              }
                            }}
                            className="vk-archive-similar-main"
                            title={t(locale, "tools.archive.inspectDossier", {
                              tool: simLabel,
                            })}
                          >
                            <BookOpen
                              size={12}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                            <span>{simLabel}</span>
                          </button>
                          {simManifest && (
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateTool(simManifest.id);
                                onClose();
                              }}
                              className="vk-archive-similar-launch"
                              aria-label={t(
                                locale,
                                "tools.archive.launchSimilar",
                                { tool: simLabel },
                              )}
                              title={t(locale, "tools.archive.launchSimilar", {
                                tool: simLabel,
                              })}
                            >
                              <ArrowUpRight
                                size={12}
                                strokeWidth={1.6}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          ) : null}

          {/* Markdown Body */}
          <div className="vk-archive-drawer-content">
            {!targetPath ? (
              <div className="vk-archive-drawer-notice">
                <p className="vk-deck text-[14px]">
                  {view === "matrix"
                    ? t(locale, "tools.archive.matrixNotFound")
                    : t(locale, "tools.archive.notFound")}
                </p>
              </div>
            ) : loading ? (
              <div className="flex flex-col gap-3 py-4" aria-busy="true">
                <span className="vk-eyebrow">
                  {t(locale, "tools.archive.loading")}
                </span>
                <div
                  className="h-4 w-full"
                  style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                />
                <div
                  className="h-4 w-5/6"
                  style={{ backgroundColor: "var(--vk-bg-recessed)" }}
                />
                <div
                  className="h-28 w-full border"
                  style={{
                    backgroundColor: "var(--vk-bg-surface)",
                    borderColor: "var(--vk-border-default)",
                  }}
                />
              </div>
            ) : error ? (
              <div className="vk-archive-drawer-notice">
                <p
                  className="vk-ui-label"
                  style={{ color: "var(--vk-status-danger)" }}
                >
                  {t(locale, "tools.archive.loadError")}
                </p>
                <p className="vk-meta mt-1 font-mono">{error}</p>
                <button
                  type="button"
                  onClick={() => setReloadTick((prev) => prev + 1)}
                  className="vk-action-btn mt-3"
                >
                  <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "common.retry")}</span>
                </button>
              </div>
            ) : (
              <div className="vk-prose vk-archive-drawer-prose">
                <Markdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({ children, ...rest }) => (
                      <div className="vk-prose-table-wrap">
                        <table {...rest}>{children}</table>
                      </div>
                    ),
                  }}
                >
                  {markdownBody}
                </Markdown>
              </div>
            )}

            {/* Related Knowledge Docs Footer Section */}
            {view === "dossier" &&
              activeDossier &&
              activeDossier.related_docs.length > 0 && (
                <section className="vk-archive-drawer-docs">
                  <h3 className="vk-archive-drawer-group-label font-mono">
                    {t(locale, "tools.archive.relatedDocs")}
                  </h3>
                  <div className="vk-archive-drawer-doc-list">
                    {activeDossier.related_docs.map((docId) => {
                      const doc = docById.get(docId.toLowerCase());
                      return (
                        <button
                          key={docId}
                          type="button"
                          onClick={() => {
                            onNavigateDoc(doc?.id ?? docId);
                            onClose();
                          }}
                          className="vk-archive-drawer-doc-btn"
                        >
                          <span className="vk-archive-drawer-doc-id font-mono">
                            <FileText
                              size={12}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                            <span>{doc?.id ?? docId}</span>
                          </span>
                          {doc && (
                            <span className="vk-archive-drawer-doc-title">
                              {doc.title}
                            </span>
                          )}
                          <ArrowUpRight
                            size={13}
                            strokeWidth={1.6}
                            aria-hidden="true"
                            className="shrink-0"
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
          </div>
        </div>

        {/* Left-edge Resize Handle (hidden in embedded & narrow viewports) */}
        {isResizable && (
          <div
            ref={handleRef}
            role="separator"
            aria-orientation="vertical"
            aria-label={t(locale, "tools.archive.resizeAriaLabel")}
            aria-valuemin={MIN_DRAWER_WIDTH}
            aria-valuemax={maxDrawerWidth}
            aria-valuenow={resolvedDrawerWidth}
            tabIndex={0}
            title={t(locale, "tools.archive.resizeHint")}
            data-resizing={isResizing ? "true" : "false"}
            className="vk-archive-drawer-resizer"
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={handleResizePointerEnd}
            onPointerCancel={handleResizePointerEnd}
            onDoubleClick={resetWidth}
            onKeyDown={handleResizeKeyDown}
          />
        )}
      </aside>
    </DialogShell>
  );
}
