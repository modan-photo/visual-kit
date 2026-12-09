import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import type { Locale } from "@/config/modules";
import {
  loadSkillIngestMetaPrompt,
  SKILLS_CONTENT_DIR,
  type IngestMetaPrompt,
} from "@/core/content-loader";
import { t } from "@/i18n";

interface SkillIngestDrawerProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

export function SkillIngestDrawer({
  open,
  locale,
  onClose,
}: SkillIngestDrawerProps) {
  const [metaPrompt, setMetaPrompt] = useState<IngestMetaPrompt | null>(null);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    loadSkillIngestMetaPrompt().then((result) => {
      if (active) setMetaPrompt(result);
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!open) return null;

  const handleCopy = async () => {
    if (!metaPrompt) return;
    try {
      await navigator.clipboard.writeText(metaPrompt.text);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2200);
    } catch {
      // Clipboard denied — user can select from the pre block
    }
  };

  return (
    <div
      className="vk-ps-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t(locale, "ss.ingest.title")}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="vk-ps-drawer">
        <div
          className="flex items-start justify-between gap-4 border-b pb-4"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <div>
            <p className="vk-eyebrow">{t(locale, "ss.eyebrow")}</p>
            <h2 className="vk-title-md mt-1.5">
              {t(locale, "ss.ingest.title")}
            </h2>
            <p className="vk-deck mt-2 text-[14px]">
              {t(locale, "ss.ingest.deck")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="vk-utility-icon-btn shrink-0"
            aria-label={t(locale, "ps.ingest.close")}
          >
            <X size={16} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        <ol className="vk-ps-steps vk-deck text-[14px]">
          <li>{t(locale, "ss.ingest.step1")}</li>
          <li>{t(locale, "ss.ingest.step2")}</li>
          <li>{t(locale, "ss.ingest.step3")}</li>
        </ol>

        <div
          className="flex flex-wrap items-center justify-between gap-2 border px-3 py-2"
          style={{
            backgroundColor: "var(--vk-bg-featured)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <span className="vk-eyebrow">{t(locale, "ps.ingest.path")}</span>
          <code className="vk-inline-code">{SKILLS_CONTENT_DIR}</code>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!metaPrompt}
            className="vk-ps-primary"
          >
            {copied ? (
              <Check size={13} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {copied
                ? t(locale, "ps.ingest.copied")
                : t(locale, "ps.ingest.copy")}
            </span>
          </button>

          <span className="vk-meta font-mono">
            {metaPrompt?.origin === "builtin"
              ? t(locale, "ps.ingest.builtin")
              : t(locale, "ps.ingest.sourceDoc")}
          </span>
        </div>

        <pre className="vk-ps-code">
          {metaPrompt ? metaPrompt.text : t(locale, "ps.ingest.loading")}
        </pre>
      </div>
    </div>
  );
}
