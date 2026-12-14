import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Sparkles, X } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import type { PromptVariable } from "@tools/types";
import type { ContentDocItem } from "@/types/content";

interface KnowledgeInjectorProps {
  docs: readonly ContentDocItem[];
  targetVariables: readonly PromptVariable[];
  targetKey: string;
  locale: Locale;
  onTargetKeyChange: (key: string) => void;
  onInjectSummary: (doc: ContentDocItem, targetKey: string) => void;
  onInjectTags: (doc: ContentDocItem, targetKey: string) => void;
  onClose: () => void;
}

export function KnowledgeInjector({
  docs,
  targetVariables,
  targetKey,
  locale,
  onTargetKeyChange,
  onInjectSummary,
  onInjectTags,
  onClose,
}: KnowledgeInjectorProps) {
  const [query, setQuery] = useState("");
  const [selectedDocId, setSelectedDocId] = useState<string>(
    () => docs[0]?.id ?? "",
  );
  const sectionRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    sectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((doc) =>
      [doc.id, doc.title, doc.summary, ...doc.tags]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [docs, query]);

  const activeDoc =
    filteredDocs.find((d) => d.id === selectedDocId) ?? filteredDocs[0] ?? null;

  const resolvedTargetKey = targetVariables.some((v) => v.key === targetKey)
    ? targetKey
    : (targetVariables[0]?.key ?? "");

  return (
    <section
      ref={sectionRef}
      className="vk-ps-kb"
      aria-label={t(locale, "ps.kb.title")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="vk-eyebrow">{t(locale, "ps.kb.title")}</span>
          <p className="vk-meta mt-1">{t(locale, "ps.kb.deck")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="vk-utility-icon-btn vk-icon-touch shrink-0"
          aria-label={t(locale, "ps.kb.close")}
        >
          <X size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>

      {targetVariables.length === 0 ? (
        <p className="vk-meta mt-3">{t(locale, "ps.kb.noTargets")}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <div className="vk-ps-kb-controls">
            <div className="relative">
              <Search
                size={13}
                strokeWidth={1.6}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
                style={{ color: "var(--vk-text-muted)" }}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(locale, "ps.kb.search")}
                aria-label={t(locale, "ps.kb.search")}
                className="vk-input-rule"
              />
            </div>

            <div className="vk-ps-select-wrap">
              <select
                value={resolvedTargetKey}
                onChange={(e) => onTargetKeyChange(e.target.value)}
                aria-label={t(locale, "ps.kb.target")}
                className="vk-ps-input"
              >
                {targetVariables.map((v) => (
                  <option key={v.key} value={v.key}>
                    {t(locale, "ps.kb.target")}: {v.label} (
                    {tDynamic(locale, `ps.varType.${v.type}`, v.type)})
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                strokeWidth={1.6}
                className="vk-ps-select-icon"
                aria-hidden="true"
              />
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <p className="vk-meta py-3">{t(locale, "ps.kb.empty")}</p>
          ) : (
            <>
              <div
                className="vk-ps-kb-list"
                role="listbox"
                aria-label={t(locale, "ps.kb.title")}
                onKeyDown={(e) => {
                  if (filteredDocs.length === 0) return;
                  const idx = filteredDocs.findIndex(
                    (d) => d.id === activeDoc?.id,
                  );
                  let nextIdx = -1;
                  if (e.key === "ArrowDown") {
                    nextIdx = (idx + 1) % filteredDocs.length;
                  } else if (e.key === "ArrowUp") {
                    nextIdx =
                      (idx - 1 + filteredDocs.length) % filteredDocs.length;
                  } else if (e.key === "Home") {
                    nextIdx = 0;
                  } else if (e.key === "End") {
                    nextIdx = filteredDocs.length - 1;
                  }
                  if (nextIdx >= 0) {
                    e.preventDefault();
                    setSelectedDocId(filteredDocs[nextIdx].id);
                  }
                }}
              >
                {filteredDocs.map((doc) => {
                  const selected = activeDoc?.id === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => setSelectedDocId(doc.id)}
                      className="vk-ps-kb-item"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="vk-ui-label">{doc.title}</span>
                        <span className="vk-ps-key">{doc.id}</span>
                      </div>
                      {doc.summary && (
                        <span className="vk-meta vk-ps-clamp-2">
                          {doc.summary}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {activeDoc && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!activeDoc.summary}
                    onClick={() =>
                      onInjectSummary(activeDoc, resolvedTargetKey)
                    }
                    className="vk-action-btn"
                  >
                    <Sparkles size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "ps.kb.injectSummary")}</span>
                  </button>

                  <button
                    type="button"
                    disabled={activeDoc.tags.length === 0}
                    onClick={() => onInjectTags(activeDoc, resolvedTargetKey)}
                    className="vk-action-btn"
                  >
                    <span>
                      {t(locale, "ps.kb.injectTags")} ({activeDoc.tags.length})
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
