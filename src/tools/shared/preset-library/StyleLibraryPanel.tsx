import { useMemo, useState } from "react";
import { ArrowLeft, Check, Search, Trash2, X } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import { groupLibraryBySeries, type PresetLibraryEntry } from "./types";

interface StyleLibraryPanelProps {
  locale: Locale;
  entries: readonly PresetLibraryEntry[];
  activeEntryId: string | null;
  onSelectEntry: (entry: PresetLibraryEntry) => void;
  onDeleteDraft?: (draftId: string) => void;
  onClose?: () => void;
}

export function resolveSeriesLabel(
  locale: Locale,
  seriesId: string,
  fallbackName?: string,
): string {
  const key = `pl.series.${seriesId}`;
  const translated = tDynamic(locale, key, "");
  if (translated) return translated;
  if (fallbackName) return fallbackName;
  return seriesId;
}

export function StyleLibraryPanel({
  locale,
  entries,
  activeEntryId,
  onSelectEntry,
  onDeleteDraft,
  onClose,
}: StyleLibraryPanelProps) {
  const [selectedSeries, setSelectedSeries] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const allGroups = useMemo(() => groupLibraryBySeries(entries), [entries]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGroups
      .filter((g) => selectedSeries === "ALL" || g.seriesId === selectedSeries)
      .map((g) => {
        if (!q) return g;
        const seriesLabel = resolveSeriesLabel(
          locale,
          g.seriesId,
          g.seriesName,
        ).toLowerCase();
        const matched = g.entries.filter(
          (entry) =>
            entry.name.toLowerCase().includes(q) ||
            entry.id.toLowerCase().includes(q) ||
            entry.description.toLowerCase().includes(q) ||
            seriesLabel.includes(q) ||
            entry.tags.some((tag) => tag.toLowerCase().includes(q)),
        );
        return { ...g, entries: matched };
      })
      .filter((g) => g.entries.length > 0);
  }, [allGroups, locale, query, selectedSeries]);

  const visibleCount = useMemo(
    () => filteredGroups.reduce((sum, g) => sum + g.entries.length, 0),
    [filteredGroups],
  );

  return (
    <section className="vk-pl" aria-label={t(locale, "pl.ariaLabel")}>
      {/* Library Header */}
      <div className="vk-pl-head">
        <div className="vk-pl-head-left">
          {onClose && (
            <button
              type="button"
              className="vk-action-link vk-pl-touch-btn"
              onClick={onClose}
            >
              <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "pl.backToSliders")}</span>
            </button>
          )}
          <div className="vk-pl-title-row">
            <h2 className="vk-eyebrow">{t(locale, "pl.title")}</h2>
            <span className="vk-meta font-mono">
              {visibleCount} / {entries.length}
            </span>
          </div>
        </div>
      </div>

      {/* Search Box */}
      <div className="vk-pl-search-wrap">
        <Search
          size={13}
          strokeWidth={1.6}
          className="vk-pl-search-icon"
          aria-hidden="true"
        />
        <input
          type="search"
          className="vk-input-rule vk-pl-search-input"
          placeholder={t(locale, "pl.searchPlaceholder")}
          aria-label={t(locale, "pl.searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="vk-pl-clear-btn"
            aria-label={t(locale, "pl.clearSearch")}
            onClick={() => setQuery("")}
          >
            <X size={12} strokeWidth={1.6} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Series Filter Pills (9999px pill capsules per spec) */}
      <div
        className="vk-pl-pills vk-nav-scroll"
        role="tablist"
        aria-label={t(locale, "pl.seriesFilterLabel")}
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedSeries === "ALL"}
          data-active={selectedSeries === "ALL" ? "true" : "false"}
          className="vk-pl-pill"
          onClick={() => setSelectedSeries("ALL")}
        >
          <span>{t(locale, "pl.series.all")}</span>
          <span className="vk-pl-pill-count font-mono">{entries.length}</span>
        </button>

        {allGroups.map((group) => (
          <button
            key={group.seriesId}
            type="button"
            role="tab"
            aria-selected={selectedSeries === group.seriesId}
            data-active={selectedSeries === group.seriesId ? "true" : "false"}
            className="vk-pl-pill"
            onClick={() => setSelectedSeries(group.seriesId)}
          >
            <span>
              {resolveSeriesLabel(locale, group.seriesId, group.seriesName)}
            </span>
            <span className="vk-pl-pill-count font-mono">
              {group.entries.length}
            </span>
          </button>
        ))}
      </div>

      {/* Grouped Preset Cards (Hidden Scrollbar for 0px Horizontal Shift) */}
      <div className="vk-pl-body vk-scrollbar-hidden">
        {filteredGroups.length === 0 ? (
          <div className="vk-pl-empty">
            <p className="vk-meta">{t(locale, "pl.empty")}</p>
          </div>
        ) : (
          filteredGroups.map((group) => {
            const groupLabel = resolveSeriesLabel(
              locale,
              group.seriesId,
              group.seriesName,
            );
            return (
              <div key={group.seriesId} className="vk-pl-series-block">
                <div className="vk-pl-series-head">
                  <span className="vk-eyebrow">{groupLabel}</span>
                  <span className="vk-meta font-mono">
                    {group.entries.length}
                  </span>
                </div>

                <div className="vk-pl-grid">
                  {group.entries.map((entry) => {
                    const isActive =
                      activeEntryId !== null &&
                      activeEntryId.toLowerCase() === entry.id.toLowerCase();
                    return (
                      <div
                        key={`${entry.source}:${entry.id}`}
                        className="vk-pl-card"
                        data-active={isActive ? "true" : "false"}
                      >
                        <button
                          type="button"
                          className="vk-pl-card-btn"
                          aria-pressed={isActive}
                          onClick={() => onSelectEntry(entry)}
                        >
                          {/* 4-Patch Tone & Color Signature Strip (0 extra WebGL contexts) */}
                          <div className="vk-pl-swatch-bar" aria-hidden="true">
                            {entry.swatches.map((hex, i) => (
                              <span
                                key={`${hex}-${i}`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>

                          <div className="vk-pl-card-content">
                            <div className="vk-pl-card-top">
                              <span className="vk-pl-card-name">
                                {entry.name}
                              </span>
                              {isActive && (
                                <span
                                  className="vk-pl-active-mark"
                                  aria-label={t(locale, "pl.active")}
                                >
                                  <Check
                                    size={11}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                  />
                                </span>
                              )}
                            </div>

                            {entry.tags.length > 0 && (
                              <div className="vk-pl-card-tags">
                                {entry.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="vk-pl-tag font-mono"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </button>

                        {entry.source === "draft" && onDeleteDraft && (
                          <button
                            type="button"
                            className="vk-pl-card-del"
                            aria-label={t(locale, "sd.drafts.delete", {
                              name: entry.name,
                            })}
                            onClick={() => onDeleteDraft(entry.id)}
                          >
                            <Trash2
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
            );
          })
        )}
      </div>
    </section>
  );
}
