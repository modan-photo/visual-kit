import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, FilePlus2, PanelLeftClose, Search, X } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import type { ContentPromptItem } from "@/types/content";

type RailModeFilter = "ALL" | "image-to-image" | "text-to-image";

interface PromptRailProps {
  prompts: readonly ContentPromptItem[];
  activePromptId: string;
  editedCountById: Readonly<Record<string, number>>;
  locale: Locale;
  variant: "sidebar" | "drawer";
  onSelectPrompt: (promptId: string) => void;
  onBackToCatalog: () => void;
  onOpenIngest: () => void;
  onCollapse?: () => void;
  onCloseDrawer?: () => void;
}

const RAIL_FILTERS: ReadonlyArray<{
  key: RailModeFilter;
  labelKey: "ps.rail.filterAll" | "ps.rail.filterImg" | "ps.rail.filterTxt";
}> = [
  { key: "ALL", labelKey: "ps.rail.filterAll" },
  { key: "image-to-image", labelKey: "ps.rail.filterImg" },
  { key: "text-to-image", labelKey: "ps.rail.filterTxt" },
];

export function PromptRail({
  prompts,
  activePromptId,
  editedCountById,
  locale,
  variant,
  onSelectPrompt,
  onBackToCatalog,
  onOpenIngest,
  onCollapse,
  onCloseDrawer,
}: PromptRailProps) {
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<RailModeFilter>("ALL");
  const listRef = useRef<HTMLDivElement | null>(null);

  const filteredPrompts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return prompts.filter((p) => {
      if (modeFilter !== "ALL" && p.input_mode !== modeFilter) {
        return false;
      }
      if (!q) return true;
      return [p.id, p.title, ...p.tags].join(" ").toLowerCase().includes(q);
    });
  }, [modeFilter, prompts, query]);

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const container = listRef.current;
    if (!container) return;
    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".vk-ps-rail-item"),
    );
    if (buttons.length === 0) return;

    const currentRoot = container.getRootNode();
    const activeEl =
      currentRoot instanceof ShadowRoot
        ? currentRoot.activeElement
        : document.activeElement;
    const currentIdx = buttons.findIndex((btn) => btn === activeEl);

    let nextIdx = 0;
    if (event.key === "ArrowDown") {
      nextIdx = currentIdx >= 0 ? (currentIdx + 1) % buttons.length : 0;
    } else if (event.key === "ArrowUp") {
      nextIdx =
        currentIdx >= 0
          ? (currentIdx - 1 + buttons.length) % buttons.length
          : buttons.length - 1;
    } else if (event.key === "Home") {
      nextIdx = 0;
    } else if (event.key === "End") {
      nextIdx = buttons.length - 1;
    }

    event.preventDefault();
    buttons[nextIdx]?.focus();
  };

  return (
    <div
      className="vk-ps-rail"
      data-rail-variant={variant}
      aria-label={t(locale, "ps.rail.title")}
    >
      {/* Header */}
      <div className="vk-ps-rail-head">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="vk-eyebrow">{t(locale, "ps.rail.title")}</span>
          <span className="vk-meta font-mono">
            {filteredPrompts.length}/{prompts.length}
          </span>
        </div>

        {variant === "sidebar" && onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className="vk-ps-rail-icon-btn"
            aria-label={t(locale, "ps.rail.collapse")}
            title={t(locale, "ps.rail.collapse")}
          >
            <PanelLeftClose size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}

        {variant === "drawer" && onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            className="vk-ps-rail-icon-btn"
            aria-label={t(locale, "ps.rail.closeDrawer")}
            title={t(locale, "ps.rail.closeDrawer")}
          >
            <X size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Compact Search & Single-Row Input Mode Filter */}
      <div className="vk-ps-rail-controls">
        <div className="vk-ps-rail-search">
          <Search
            size={12}
            strokeWidth={1.6}
            className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
            style={{ color: "var(--vk-text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, "ps.rail.searchPlaceholder")}
            aria-label={t(locale, "ps.filterLabel")}
            className="vk-ps-rail-input"
          />
        </div>

        <div
          role="group"
          aria-label={t(locale, "ps.catalog.inputMode.label")}
          className="vk-ps-rail-filter-row"
        >
          {RAIL_FILTERS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setModeFilter(opt.key)}
              data-active={modeFilter === opt.key ? "true" : "false"}
              className="vk-ps-rail-filter-btn"
            >
              {t(locale, opt.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Compact Broadsheet List */}
      <div
        ref={listRef}
        className="vk-ps-rail-list vk-scrollbar-hidden"
        onKeyDown={handleListKeyDown}
      >
        {filteredPrompts.length === 0 ? (
          <p className="vk-meta px-3 py-4">{t(locale, "ps.rail.empty")}</p>
        ) : (
          filteredPrompts.map((item) => {
            const active = item.id === activePromptId;
            const editedCount = editedCountById[item.id] ?? 0;
            const modeTag =
              item.input_mode === "text-to-image"
                ? "TXT"
                : item.input_mode === "image-to-image"
                  ? "IMG"
                  : null;
            const compactMeta = [modeTag, item.aspect_ratio]
              .filter(Boolean)
              .join(" · ");

            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "true" : undefined}
                data-active={active ? "true" : "false"}
                onClick={() => onSelectPrompt(item.id)}
                className="vk-ps-rail-item"
              >
                <div className="vk-ps-rail-item-top">
                  <span className="vk-ps-rail-id">{item.id}</span>
                  {compactMeta && (
                    <span className="vk-ps-rail-meta">{compactMeta}</span>
                  )}
                </div>

                <span className="vk-ps-rail-title vk-ps-clamp-2">
                  {item.title}
                </span>

                {editedCount > 0 && (
                  <span className="vk-ps-rail-edited">
                    · {t(locale, "ps.rail.edited", { count: editedCount })}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Fixed Footer Action Strip */}
      <div className="vk-ps-rail-foot">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="vk-action-link"
        >
          <ArrowLeft size={12} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "ps.workbench.backToCatalog")}</span>
        </button>

        <button type="button" onClick={onOpenIngest} className="vk-action-link">
          <FilePlus2 size={12} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "ps.workbench.ingestShort")}</span>
        </button>
      </div>
    </div>
  );
}
