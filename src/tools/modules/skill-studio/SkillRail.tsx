import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  FilePlus2,
  PanelLeftClose,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import type { ContentSkillItem } from "@/types/content";

interface SkillRailProps {
  skills: readonly ContentSkillItem[];
  activeId: string;
  customModeId: string;
  editedById: Readonly<Record<string, boolean>>;
  locale: Locale;
  variant: "sidebar" | "drawer";
  onSelect: (id: string) => void;
  onBackToCatalog: () => void;
  onOpenIngest: () => void;
  onCollapse?: () => void;
  onCloseDrawer?: () => void;
}

function getScriptBadge(skill: ContentSkillItem): string | null {
  if (skill.optional_scripts.length === 0) return null;
  const exts = new Set<string>();
  for (const script of skill.optional_scripts) {
    const ext = script.path.split(".").pop()?.toLowerCase();
    if (ext === "py") exts.add("PY");
    else if (ext === "sh") exts.add("SH");
    else if (ext === "ts" || ext === "js") exts.add(ext.toUpperCase());
  }
  if (exts.size === 1) return Array.from(exts)[0];
  return `${skill.optional_scripts.length} SCRIPT`;
}

export function SkillRail({
  skills,
  activeId,
  customModeId,
  editedById,
  locale,
  variant,
  onSelect,
  onBackToCatalog,
  onOpenIngest,
  onCollapse,
  onCloseDrawer,
}: SkillRailProps) {
  const [query, setQuery] = useState("");
  const navRegionRef = useRef<HTMLDivElement | null>(null);

  const filteredSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter((item) =>
      [item.id, item.name, item.title, ...item.tags]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [query, skills]);

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const container = navRegionRef.current;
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

  const isCustomActive = activeId === customModeId;
  const isCustomEdited = Boolean(editedById[customModeId]);

  return (
    <div
      className="vk-ps-rail"
      data-rail-variant={variant}
      aria-label={t(locale, "ss.rail.title")}
    >
      {/* Header */}
      <div className="vk-ps-rail-head">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="vk-eyebrow">{t(locale, "ss.rail.title")}</span>
          <span className="vk-meta font-mono tabular-nums">
            {filteredSkills.length}/{skills.length}
          </span>
        </div>

        {variant === "sidebar" && onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            className="vk-ps-rail-icon-btn"
            aria-label={t(locale, "ss.rail.collapse")}
            title={t(locale, "ss.rail.collapse")}
          >
            <PanelLeftClose size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}

        {variant === "drawer" && onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            className="vk-ps-rail-icon-btn"
            aria-label={t(locale, "ss.rail.closeDrawer")}
            title={t(locale, "ss.rail.closeDrawer")}
          >
            <X size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Compact Search */}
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
            placeholder={t(locale, "ss.rail.searchPlaceholder")}
            aria-label={t(locale, "ss.catalog.filterLabel")}
            className="vk-ps-rail-input"
          />
        </div>
      </div>

      {/* Keyboard-Navigable List + Pinned Custom Composer Entry */}
      <div
        ref={navRegionRef}
        className="flex min-h-0 flex-1 flex-col"
        onKeyDown={handleListKeyDown}
      >
        <div className="vk-ps-rail-list vk-scrollbar-hidden">
          {filteredSkills.length === 0 ? (
            <p className="vk-meta px-3 py-4">{t(locale, "ss.rail.empty")}</p>
          ) : (
            filteredSkills.map((item) => {
              const active = item.id === activeId;
              const isEdited = Boolean(editedById[item.id]);
              const scriptBadge = getScriptBadge(item);
              const compactMeta = [
                t(locale, "ss.version", { version: item.version }),
                scriptBadge,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  data-active={active ? "true" : "false"}
                  onClick={() => onSelect(item.id)}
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

                  {isEdited && (
                    <span className="vk-ps-rail-edited">
                      · {t(locale, "ss.rail.edited")}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Fixed Bottom Custom Composer Entry */}
        <div className="vk-ss-rail-custom-wrap">
          <button
            type="button"
            aria-current={isCustomActive ? "true" : undefined}
            data-active={isCustomActive ? "true" : "false"}
            onClick={() => onSelect(customModeId)}
            className="vk-ps-rail-item vk-ss-rail-custom-item"
          >
            <div className="vk-ps-rail-item-top">
              <span className="vk-ps-rail-id flex items-center gap-1">
                <Plus size={11} strokeWidth={1.8} aria-hidden="true" />
                <span>{t(locale, "ss.customComposer")}</span>
              </span>
            </div>
            <span className="vk-ps-rail-title vk-ps-clamp-2">
              {t(locale, "ss.customTitle")}
            </span>
            {isCustomEdited && (
              <span className="vk-ps-rail-edited">
                · {t(locale, "ss.rail.edited")}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Fixed Footer Action Strip */}
      <div className="vk-ps-rail-foot">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="vk-action-link"
        >
          <ArrowLeft size={12} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "ss.workbench.backToCatalog")}</span>
        </button>

        <button type="button" onClick={onOpenIngest} className="vk-action-link">
          <FilePlus2 size={12} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "ss.workbench.ingestShort")}</span>
        </button>
      </div>
    </div>
  );
}
