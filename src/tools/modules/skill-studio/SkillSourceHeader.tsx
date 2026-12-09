import { ArrowUpRight } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t, tDynamic } from "@/i18n";
import type { ContentSkillItem } from "@/types/content";

interface SkillSourceHeaderProps {
  skill: ContentSkillItem;
  locale: Locale;
}

function isSafeExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

export function SkillSourceHeader({ skill, locale }: SkillSourceHeaderProps) {
  const { source } = skill;
  const statusLabel = tDynamic(
    locale,
    `ps.status.${skill.status}`,
    skill.status.toUpperCase(),
  );
  const sourceTypeLabel = tDynamic(
    locale,
    `ps.sourceType.${source.type}`,
    source.type.toUpperCase(),
  );
  const unknown = t(locale, "ps.sourceUnknown");
  const safeUrl = isSafeExternalUrl(source.url) ? source.url.trim() : null;

  return (
    <section className="vk-ps-meta" aria-label={skill.title}>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="vk-eyebrow font-mono">{skill.id}</span>
          <span aria-hidden="true" className="vk-pipe-sep">
            |
          </span>
          <span
            className="font-mono text-[13px] font-bold normal-case"
            style={{ color: "var(--vk-text-primary)" }}
          >
            {skill.name}
          </span>
          <span aria-hidden="true" className="vk-pipe-sep">
            |
          </span>
          <span className="vk-meta font-mono">
            {t(locale, "ss.version", { version: skill.version })}
          </span>
          <span aria-hidden="true" className="vk-pipe-sep">
            |
          </span>
          <span className="vk-meta font-mono uppercase">{statusLabel}</span>
        </div>

        <h2 className="vk-title-lg">{skill.title}</h2>

        {skill.summary && <p className="vk-deck">{skill.summary}</p>}

        {skill.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {skill.tags.map((tag) => (
              <span key={tag} className="vk-ps-chip font-mono">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <aside className="vk-ps-source" aria-label={t(locale, "ps.source")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="vk-eyebrow">{t(locale, "ps.source")}</span>
          <span className="vk-ps-source-type">{sourceTypeLabel}</span>
        </div>

        <dl className="vk-ps-source-list">
          <dt>{t(locale, "ps.platform")}</dt>
          <dd data-empty={!source.platform || undefined}>
            {source.platform || unknown}
          </dd>

          <dt>{t(locale, "ps.author")}</dt>
          <dd data-empty={!source.author || undefined}>
            {source.author || unknown}
          </dd>

          <dt>{t(locale, "ps.collectedAt")}</dt>
          <dd
            className={source.collected_at ? "font-mono" : undefined}
            data-empty={!source.collected_at || undefined}
          >
            {source.collected_at || unknown}
          </dd>

          {source.note && (
            <>
              <dt>{t(locale, "ps.note")}</dt>
              <dd>{source.note}</dd>
            </>
          )}
        </dl>

        {safeUrl && (
          <div
            className="mt-3 border-t pt-2.5"
            style={{ borderColor: "var(--vk-border-default)" }}
          >
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vk-action-link"
            >
              <span>{t(locale, "ps.openSource")}</span>
              <ArrowUpRight size={13} strokeWidth={1.6} aria-hidden="true" />
            </a>
          </div>
        )}
      </aside>
    </section>
  );
}
