import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  FilePlus2,
  Plus,
  Search,
} from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import type { ContentSkillItem } from "@/types/content";

export type SkillCatalogFilter = "ALL" | "verified" | "with-scripts";

interface SkillCatalogProps {
  skills: readonly ContentSkillItem[];
  configCounts: Readonly<Record<string, number>>;
  mode: "full" | "embed";
  locale: Locale;
  onSelectSkill: (skillId: string) => void;
  onOpenCustomComposer: () => void;
  onOpenIngest: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{
  key: SkillCatalogFilter;
  labelKey:
    | "ss.catalog.filter.all"
    | "ss.catalog.filter.verified"
    | "ss.catalog.filter.withScripts";
}> = [
  { key: "ALL", labelKey: "ss.catalog.filter.all" },
  { key: "verified", labelKey: "ss.catalog.filter.verified" },
  { key: "with-scripts", labelKey: "ss.catalog.filter.withScripts" },
];

export function SkillCatalog({
  skills,
  configCounts,
  mode,
  locale,
  onSelectSkill,
  onOpenCustomComposer,
  onOpenIngest,
}: SkillCatalogProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SkillCatalogFilter>("ALL");

  const filteredSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((item) => {
      if (filter === "verified" && item.status !== "verified") {
        return false;
      }
      if (filter === "with-scripts" && item.optional_scripts.length === 0) {
        return false;
      }
      if (!q) return true;
      return [item.id, item.name, item.title, item.summary, ...item.tags]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [filter, query, skills]);

  const hasActiveFilter = query.trim().length > 0 || filter !== "ALL";

  const handleResetFilters = () => {
    setQuery("");
    setFilter("ALL");
  };

  return (
    <section
      className="flex flex-col gap-5"
      aria-label={t(locale, "ss.catalog.title")}
    >
      {/* Catalog Masthead */}
      <div className="vk-ps-head-row">
        <div>
          <p className="vk-eyebrow">{t(locale, "ss.eyebrow")}</p>
          <h1
            className={
              mode === "embed" ? "vk-title-md mt-1.5" : "vk-title-xl mt-1.5"
            }
          >
            {t(locale, "tools.skill-studio.title")}
          </h1>
          <p className="vk-deck mt-2 max-w-2xl">{t(locale, "ss.deck")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="vk-meta font-mono tabular-nums">
            {t(locale, "ss.catalog.resultCount", {
              shown: filteredSkills.length,
              total: skills.length,
            })}
          </span>
          <button
            type="button"
            onClick={onOpenCustomComposer}
            className="vk-action-btn"
          >
            <Plus size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "ss.customComposer")}</span>
          </button>
          <button
            type="button"
            onClick={onOpenIngest}
            className="vk-action-btn"
          >
            <FilePlus2 size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "ss.ingest.button")}</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="vk-ps-catalog-toolbar">
        <div className="vk-ps-filter-search">
          <Search
            size={13}
            strokeWidth={1.6}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
            style={{ color: "var(--vk-text-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, "ss.catalog.searchPlaceholder")}
            aria-label={t(locale, "ss.catalog.filterLabel")}
            className="vk-input-rule"
          />
        </div>

        <div className="vk-ps-catalog-filters">
          <div
            role="group"
            aria-label={t(locale, "ss.catalog.filterLabel")}
            className="vk-ps-filter-group"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilter(opt.key)}
                data-active={filter === opt.key ? "true" : "false"}
                className="vk-tag-rule"
              >
                {t(locale, opt.labelKey)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty / No-Match Banner */}
      {skills.length === 0 ? (
        <div
          className="border p-5"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <p className="vk-deck">{t(locale, "ss.catalog.empty")}</p>
        </div>
      ) : filteredSkills.length === 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border p-5"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <p className="vk-meta">{t(locale, "ss.catalog.noMatch")}</p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="vk-action-btn"
            >
              {t(locale, "ss.catalog.resetFilters")}
            </button>
          )}
        </div>
      ) : null}

      {/* Broadsheet Skill Card Grid (+ Custom Composer Entry Card) */}
      {(filteredSkills.length > 0 || skills.length === 0) && (
        <div className="vk-ps-catalog-grid">
          {filteredSkills.map((item) => {
            const savedCount = configCounts[item.id] ?? 0;
            const statusLabel = tDynamic(
              locale,
              `ps.status.${item.status}`,
              item.status.toUpperCase(),
            );

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSkill(item.id)}
                className="vk-ps-card"
              >
                <div className="flex flex-col gap-2.5">
                  {/* Top Eyebrow Strip */}
                  <div className="vk-ps-card-eyebrow">
                    <span className="vk-ps-key font-bold">{item.id}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="vk-ps-badge font-mono">
                        {t(locale, "ss.version", { version: item.version })}
                      </span>
                      <span
                        className={
                          item.status === "verified"
                            ? "vk-ps-badge-strong"
                            : "vk-ps-badge"
                        }
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>

                  {/* Serif Title + Canonical Lowercase Directory Name */}
                  <div className="flex flex-col gap-1">
                    <h2 className="vk-ps-card-title">{item.title}</h2>
                    <span className="vk-ss-card-slug font-mono normal-case">
                      {item.name}
                    </span>
                  </div>

                  {/* 2-Line Clamped Summary */}
                  {item.summary && (
                    <p className="vk-ps-card-summary vk-ps-clamp-2">
                      {item.summary}
                    </p>
                  )}
                </div>

                {/* Bottom Metadata Footer */}
                <div className="vk-ps-card-foot">
                  {item.tags.length > 0 && (
                    <div className="flex min-w-0 flex-wrap gap-1.5">
                      {item.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="vk-ps-chip font-mono">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="vk-ps-card-meta">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="vk-meta font-mono tabular-nums">
                        {t(locale, "ss.catalog.varsCount", {
                          count: item.variables.length,
                        })}
                      </span>
                      <span className="vk-meta font-mono tabular-nums">
                        {t(locale, "ss.catalog.slotsCount", {
                          count: item.knowledge_slots.length,
                        })}
                      </span>
                      <span className="vk-meta font-mono tabular-nums">
                        {t(locale, "ss.catalog.scriptsCount", {
                          count: item.optional_scripts.length,
                        })}
                      </span>
                      {savedCount > 0 && (
                        <span className="vk-meta flex items-center gap-1 font-mono tabular-nums">
                          <Bookmark
                            size={11}
                            strokeWidth={1.7}
                            aria-hidden="true"
                          />
                          <span>
                            {t(locale, "ss.catalog.configsCount", {
                              count: savedCount,
                            })}
                          </span>
                        </span>
                      )}
                    </div>
                    <ArrowUpRight
                      size={14}
                      strokeWidth={1.6}
                      className="vk-ps-card-arrow shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </button>
            );
          })}

          {/* Lightweight Custom Composer Entry Card */}
          <button
            type="button"
            onClick={onOpenCustomComposer}
            className="vk-ps-card vk-ss-custom-card"
          >
            <div className="flex flex-col gap-2.5">
              <div className="vk-ps-card-eyebrow">
                <span className="vk-ps-key flex items-center gap-1 font-bold">
                  <Plus size={12} strokeWidth={1.8} aria-hidden="true" />
                  <span>{t(locale, "ss.customComposer")}</span>
                </span>
                <span className="vk-ps-badge">
                  {t(locale, "ss.catalog.customCta")}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="vk-ps-card-title">
                  {t(locale, "ss.customTitle")}
                </h2>
                <span className="vk-ss-card-slug font-mono normal-case">
                  custom-visual-skill
                </span>
              </div>

              <p className="vk-ps-card-summary vk-ps-clamp-2">
                {t(locale, "ss.customDesc")}
              </p>
            </div>

            <div className="vk-ps-card-foot">
              <div className="vk-ps-card-meta">
                <span className="vk-meta font-mono">
                  {t(locale, "ss.catalog.customMeta")}
                </span>
                <ArrowUpRight
                  size={14}
                  strokeWidth={1.6}
                  className="vk-ps-card-arrow shrink-0"
                  aria-hidden="true"
                />
              </div>
            </div>
          </button>
        </div>
      )}
    </section>
  );
}
