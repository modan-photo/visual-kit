import { useMemo, useState } from "react";
import { ArrowUpRight, Bookmark, FilePlus2, Search } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import type { ContentPromptItem } from "@/types/content";

export type InputModeFilter = "ALL" | "image-to-image" | "text-to-image";
export type LangFilter = "ALL" | "en" | "zh";

interface PromptCatalogProps {
  prompts: readonly ContentPromptItem[];
  variantCounts: Readonly<Record<string, number>>;
  mode: "full" | "embed";
  locale: Locale;
  onSelectPrompt: (promptId: string) => void;
  onOpenIngest: () => void;
}

const INPUT_MODE_OPTIONS: ReadonlyArray<{
  key: InputModeFilter;
  labelKey:
    | "ps.catalog.inputMode.all"
    | "ps.catalog.inputMode.image-to-image"
    | "ps.catalog.inputMode.text-to-image";
}> = [
  { key: "ALL", labelKey: "ps.catalog.inputMode.all" },
  { key: "image-to-image", labelKey: "ps.catalog.inputMode.image-to-image" },
  { key: "text-to-image", labelKey: "ps.catalog.inputMode.text-to-image" },
];

const LANG_OPTIONS: ReadonlyArray<{
  key: LangFilter;
  labelKey: "ps.catalog.lang.all" | "ps.catalog.lang.en" | "ps.catalog.lang.zh";
}> = [
  { key: "ALL", labelKey: "ps.catalog.lang.all" },
  { key: "en", labelKey: "ps.catalog.lang.en" },
  { key: "zh", labelKey: "ps.catalog.lang.zh" },
];

function matchesLangFilter(
  prompt: ContentPromptItem,
  filter: LangFilter,
): boolean {
  if (filter === "ALL") return true;
  const lang = prompt.prompt_lang;
  const orig = prompt.source.original_lang;
  if (filter === "en") {
    return lang === "en" || orig === "en";
  }
  return (
    lang === "zh-CN" ||
    lang === "zh-TW" ||
    orig === "zh-CN" ||
    orig === "zh-TW"
  );
}

export function PromptCatalog({
  prompts,
  variantCounts,
  mode,
  locale,
  onSelectPrompt,
  onOpenIngest,
}: PromptCatalogProps) {
  const [query, setQuery] = useState("");
  const [inputModeFilter, setInputModeFilter] =
    useState<InputModeFilter>("ALL");
  const [langFilter, setLangFilter] = useState<LangFilter>("ALL");

  const filteredPrompts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return prompts.filter((p) => {
      if (inputModeFilter !== "ALL" && p.input_mode !== inputModeFilter) {
        return false;
      }
      if (!matchesLangFilter(p, langFilter)) {
        return false;
      }
      if (!q) return true;
      return [p.id, p.title, p.summary, ...p.tags]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [inputModeFilter, langFilter, prompts, query]);

  const hasActiveFilter =
    query.trim().length > 0 ||
    inputModeFilter !== "ALL" ||
    langFilter !== "ALL";

  const handleResetFilters = () => {
    setQuery("");
    setInputModeFilter("ALL");
    setLangFilter("ALL");
  };

  return (
    <section
      className="flex flex-col gap-5"
      aria-label={t(locale, "ps.catalog.title")}
    >
      {/* Catalog Masthead */}
      <div className="vk-ps-head-row">
        <div>
          <p className="vk-eyebrow">{t(locale, "ps.eyebrow")}</p>
          <h1
            className={
              mode === "embed" ? "vk-title-md mt-1.5" : "vk-title-xl mt-1.5"
            }
          >
            {t(locale, "tools.prompt-studio.title")}
          </h1>
          <p className="vk-deck mt-2 max-w-2xl">{t(locale, "ps.deck")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="vk-meta font-mono">
            {t(locale, "ps.catalog.resultCount", {
              shown: filteredPrompts.length,
              total: prompts.length,
            })}
          </span>
          <button
            type="button"
            onClick={onOpenIngest}
            className="vk-action-btn"
          >
            <FilePlus2 size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "ps.ingest.button")}</span>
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
            placeholder={t(locale, "ps.catalog.searchPlaceholder")}
            aria-label={t(locale, "ps.filterLabel")}
            className="vk-input-rule"
          />
        </div>

        <div className="vk-ps-catalog-filters">
          <div
            role="group"
            aria-label={t(locale, "ps.catalog.inputMode.label")}
            className="vk-ps-filter-group"
          >
            {INPUT_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setInputModeFilter(opt.key)}
                data-active={inputModeFilter === opt.key ? "true" : "false"}
                className="vk-tag-rule"
              >
                {t(locale, opt.labelKey)}
              </button>
            ))}
          </div>

          <span aria-hidden="true" className="vk-pipe-sep">
            |
          </span>

          <div
            role="group"
            aria-label={t(locale, "ps.catalog.lang.label")}
            className="vk-ps-filter-group"
          >
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setLangFilter(opt.key)}
                data-active={langFilter === opt.key ? "true" : "false"}
                className="vk-tag-rule"
              >
                {t(locale, opt.labelKey)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Broadsheet Prompt Card Grid */}
      {prompts.length === 0 ? (
        <div
          className="border p-6"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <p className="vk-deck">{t(locale, "ps.empty")}</p>
        </div>
      ) : filteredPrompts.length === 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border p-5"
          style={{
            backgroundColor: "var(--vk-bg-surface)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <p className="vk-meta">{t(locale, "ps.noMatch")}</p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="vk-action-btn"
            >
              {t(locale, "ps.catalog.resetFilters")}
            </button>
          )}
        </div>
      ) : (
        <div className="vk-ps-catalog-grid">
          {filteredPrompts.map((item) => {
            const savedCount = variantCounts[item.id] ?? 0;
            const inputModeLabel = item.input_mode
              ? tDynamic(
                  locale,
                  `ps.inputMode.${item.input_mode}`,
                  item.input_mode.toUpperCase(),
                )
              : null;
            const langLabel = (() => {
              if (!item.prompt_lang) return null;
              const base = tDynamic(
                locale,
                `ps.lang.${item.prompt_lang}`,
                item.prompt_lang.toUpperCase(),
              );
              const orig = item.source.original_lang;
              if (orig && orig !== item.prompt_lang) {
                const origLabel = tDynamic(
                  locale,
                  `ps.lang.${orig}`,
                  orig.toUpperCase(),
                );
                return t(locale, "ps.lang.withOrig", {
                  lang: base,
                  orig: origLabel,
                });
              }
              return base;
            })();

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPrompt(item.id)}
                className="vk-ps-card"
              >
                <div className="flex flex-col gap-2.5">
                  {/* Top Eyebrow Strip */}
                  <div className="vk-ps-card-eyebrow">
                    <span className="vk-ps-key font-bold">{item.id}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {inputModeLabel && (
                        <span
                          className={
                            item.input_mode === "text-to-image"
                              ? "vk-ps-badge-strong"
                              : "vk-ps-badge"
                          }
                        >
                          {inputModeLabel}
                        </span>
                      )}
                      {langLabel && (
                        <span className="vk-ps-badge font-mono">
                          {langLabel}
                        </span>
                      )}
                      {item.aspect_ratio && (
                        <span className="vk-ps-badge font-mono">
                          {item.aspect_ratio}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Serif Title & 2-Line Clamped Summary */}
                  <h2 className="vk-ps-card-title">{item.title}</h2>
                  {item.summary && (
                    <p className="vk-ps-card-summary vk-ps-clamp-2">
                      {item.summary}
                    </p>
                  )}
                </div>

                {/* Bottom Metadata Footer */}
                <div className="vk-ps-card-foot">
                  <div className="flex min-w-0 flex-wrap gap-1.5">
                    {item.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="vk-ps-chip font-mono">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <div className="vk-ps-card-meta">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="vk-meta font-mono">
                        {t(locale, "ps.catalog.varsCount", {
                          count: item.variables.length,
                        })}
                      </span>
                      {savedCount > 0 && (
                        <span className="vk-meta flex items-center gap-1 font-mono">
                          <Bookmark
                            size={11}
                            strokeWidth={1.7}
                            aria-hidden="true"
                          />
                          <span>
                            {t(locale, "ps.catalog.variantsCount", {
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
        </div>
      )}
    </section>
  );
}
