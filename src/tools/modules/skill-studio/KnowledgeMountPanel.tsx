import { useMemo, useState } from "react";
import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import type { SkillKnowledgeSlot } from "@tools/types";
import type { ContentDocItem } from "@/types/content";

interface KnowledgeMountPanelProps {
  slots: readonly SkillKnowledgeSlot[];
  allDocs: readonly ContentDocItem[];
  mountedDocIds: readonly string[];
  locale: Locale;
  onToggleDoc: (docId: string) => void;
  onNavigateDoc?: (docId: string) => void;
}

export function KnowledgeMountPanel({
  slots,
  allDocs,
  mountedDocIds,
  locale,
  onToggleDoc,
  onNavigateDoc,
}: KnowledgeMountPanelProps) {
  const [queryBySlot, setQueryBySlot] = useState<Record<string, string>>({});
  const mountedSet = useMemo(() => new Set(mountedDocIds), [mountedDocIds]);

  const effectiveSlots: readonly SkillKnowledgeSlot[] =
    slots.length > 0
      ? slots
      : [
          {
            key: "all_archive",
            label: t(locale, "ss.knowledgeAllModules"),
            default_doc_ids: [],
            allowed_modules: [],
          },
        ];

  return (
    <div className="vk-ps-panel">
      <div className="flex items-center justify-between gap-2">
        <span className="vk-eyebrow flex items-center gap-1.5">
          <BookOpen size={12} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "ss.knowledge")}</span>
        </span>
        <span className="vk-meta font-mono">
          {t(locale, "ss.knowledgeCount", { count: mountedDocIds.length })}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {effectiveSlots.map((slot) => {
          const query = (queryBySlot[slot.key] ?? "").trim().toLowerCase();
          const moduleDocs = allDocs.filter((doc) => {
            if (
              slot.allowed_modules.length > 0 &&
              !slot.allowed_modules.includes(doc.module)
            ) {
              return false;
            }
            return true;
          });

          const eligibleDocs = !query
            ? moduleDocs
            : moduleDocs.filter((doc) =>
                [doc.id, doc.title, doc.summary, doc.module, ...doc.tags]
                  .join(" ")
                  .toLowerCase()
                  .includes(query),
              );

          const slotMountedCount = moduleDocs.filter((doc) =>
            mountedSet.has(doc.id),
          ).length;

          return (
            <div key={slot.key} className="vk-ss-slot-box">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="vk-ui-label">{slot.label}</span>
                <span className="vk-ps-key">
                  {slot.allowed_modules.length > 0
                    ? slot.allowed_modules.join(" · ")
                    : "01–07"}{" "}
                  ({slotMountedCount})
                </span>
              </div>

              <div className="relative">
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
                  value={queryBySlot[slot.key] ?? ""}
                  onChange={(e) =>
                    setQueryBySlot((prev) => ({
                      ...prev,
                      [slot.key]: e.target.value,
                    }))
                  }
                  placeholder={t(locale, "ss.knowledgeSearch")}
                  aria-label={`${slot.label}: ${t(locale, "ss.knowledgeSearch")}`}
                  className="vk-input-rule"
                />
              </div>

              {eligibleDocs.length === 0 ? (
                <p className="vk-meta py-2">{t(locale, "ss.knowledgeEmpty")}</p>
              ) : (
                <div className="vk-ss-check-list vk-ss-scroll-list">
                  {eligibleDocs.map((doc) => {
                    const checked = mountedSet.has(doc.id);
                    return (
                      <div
                        key={doc.id}
                        className="vk-ss-check-row"
                        data-checked={checked ? "true" : "false"}
                      >
                        <label className="vk-ss-check-label">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleDoc(doc.id)}
                          />
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span
                              className="vk-ui-label truncate"
                              title={doc.title}
                            >
                              {doc.title}
                            </span>
                            <span className="vk-ps-key">{doc.id}</span>
                          </span>
                        </label>

                        {onNavigateDoc && (
                          <button
                            type="button"
                            onClick={() => onNavigateDoc(doc.id)}
                            className="vk-utility-icon-btn shrink-0"
                            title={t(locale, "ss.viewSourceNote")}
                            aria-label={`${t(locale, "ss.viewSourceNote")}: ${doc.title}`}
                          >
                            <ArrowUpRight
                              size={13}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
