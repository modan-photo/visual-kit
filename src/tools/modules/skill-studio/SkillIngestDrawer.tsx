import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import type { Locale } from "@/config/modules";
import {
  loadSkillIngestMetaPrompt,
  SKILLS_CONTENT_DIR,
  type IngestMetaPrompt,
} from "@/core/content-loader";
import { useToolEnvironment } from "@/core/tool-environment";
import { t } from "@/i18n";
import { copyPlainText } from "@/lib/clipboard";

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
  const { hostMode } = useToolEnvironment();
  const [metaPrompt, setMetaPrompt] = useState<IngestMetaPrompt | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    loadSkillIngestMetaPrompt().then((result) => {
      if (active) setMetaPrompt(result);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!open) return null;

  const handleCopy = async () => {
    if (!metaPrompt) return;
    const ok = await copyPlainText(metaPrompt.text);
    setCopyState(ok ? "copied" : "failed");
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCopyState("idle");
      timerRef.current = null;
    }, 2400);
  };

  return (
    <DialogShell
      open={open}
      ariaLabel={t(locale, "ss.ingest.title")}
      variant="drawer"
      embedded={hostMode === "embedded"}
      onClose={onClose}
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
            <p className="vk-deck mt-2">{t(locale, "ss.ingest.deck")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="vk-utility-icon-btn vk-icon-touch shrink-0"
            aria-label={t(locale, "ps.ingest.close")}
          >
            <X size={16} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        <ol className="vk-ps-steps vk-deck">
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
            {copyState === "copied" ? (
              <Check size={13} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {copyState === "copied"
                ? t(locale, "ps.ingest.copied")
                : t(locale, "ps.ingest.copy")}
            </span>
          </button>

          {metaPrompt && (
            <span className="vk-meta font-mono">
              {metaPrompt.origin === "builtin"
                ? t(locale, "ps.ingest.builtin")
                : t(locale, "ps.ingest.sourceDoc")}
            </span>
          )}
        </div>

        {copyState === "failed" && (
          <p
            role="status"
            aria-live="polite"
            className="vk-meta"
            style={{ color: "var(--vk-status-danger)" }}
          >
            {t(locale, "ps.copyFailed")}
          </p>
        )}

        <pre className="vk-ps-code">
          {metaPrompt ? metaPrompt.text : t(locale, "ps.ingest.loading")}
        </pre>
      </div>
    </DialogShell>
  );
}
