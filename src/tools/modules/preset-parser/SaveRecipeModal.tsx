import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import { copyPlainText } from "@/lib/clipboard";
import {
  clonePreset,
  exportPreset,
  type UnifiedPreset,
} from "@tools/shared/parsers";

interface SaveRecipeModalProps {
  open: boolean;
  locale: Locale;
  embedded: boolean;
  preset: UnifiedPreset;
  derivedFromId: string | null;
  onClose: () => void;
  onDownloaded: (info: { presetId: string; filename: string }) => void;
}

const KNOWN_SERIES_OPTIONS = [
  { id: "fujifilm-sim", name: "Fujifilm Film Simulations" },
  { id: "sony-creative-look", name: "Sony Creative Look" },
  { id: "cinema-look", name: "Cinema & Print" },
  { id: "classic-film", name: "Classic Film" },
] as const;

function sanitizePresetId(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return cleaned || `PRESET_${Date.now().toString(36).toUpperCase()}`;
}

function suggestPresetIdFromName(name: string): string {
  const slug = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  if (!slug) {
    return `PRESET_${Date.now().toString(36).toUpperCase()}`;
  }
  return slug.startsWith("PRESET_") ? slug : `PRESET_${slug}`;
}

export function SaveRecipeModal({
  open,
  locale,
  embedded,
  preset,
  derivedFromId,
  onClose,
  onDownloaded,
}: SaveRecipeModalProps) {
  const [name, setName] = useState("");
  const [presetId, setPresetId] = useState("");
  const [idTouched, setIdTouched] = useState(false);
  const [seriesChoice, setSeriesChoice] = useState("");
  const [customSeriesId, setCustomSeriesId] = useState("");
  const [customSeriesName, setCustomSeriesName] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [author, setAuthor] = useState("Modan Visual");
  const [copied, setCopied] = useState(false);

  // Pre-fill form fields whenever the modal opens
  useEffect(() => {
    if (!open) return;
    const baseName = preset.meta.name?.trim() || "Custom Look";
    const suggestedName =
      derivedFromId && !baseName.endsWith("(Remix)")
        ? `${baseName} (Remix)`
        : baseName;

    setName(suggestedName);
    setPresetId(suggestPresetIdFromName(suggestedName));
    setIdTouched(false);

    const existingSeries = preset.meta.series_id?.trim() || "";
    const isKnown = KNOWN_SERIES_OPTIONS.some((s) => s.id === existingSeries);
    if (isKnown) {
      setSeriesChoice(existingSeries);
      setCustomSeriesId("");
      setCustomSeriesName("");
    } else if (existingSeries) {
      setSeriesChoice("__custom__");
      setCustomSeriesId(existingSeries);
      setCustomSeriesName(preset.meta.series_name?.trim() || existingSeries);
    } else {
      setSeriesChoice("");
      setCustomSeriesId("");
      setCustomSeriesName("");
    }

    setTagsInput((preset.meta.tags ?? []).join(", "));
    setAuthor(preset.meta.author?.trim() || "Modan Visual");
    setCopied(false);
  }, [derivedFromId, open, preset]);

  const cleanId = useMemo(() => sanitizePresetId(presetId), [presetId]);
  const filename = `${cleanId}.json`;
  const repoPath = `content/03-parameters-recipes/recipes/${filename}`;

  const assembledPreset = useMemo<UnifiedPreset>(() => {
    const out = clonePreset(preset);
    const today = new Date().toISOString().slice(0, 10);

    out.schema_version = out.schema_version || "1.0.0";
    out.process_version = out.process_version || "acr-2024";
    out.meta.id = cleanId;
    out.meta.name = name.trim() || cleanId;
    out.meta.author = author.trim() || "Modan Visual";
    out.meta.created_at = today;
    out.meta.tags = tagsInput
      .split(/[,，]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (seriesChoice === "__custom__") {
      const cid = customSeriesId
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (cid) {
        out.meta.series_id = cid;
        out.meta.series_name = customSeriesName.trim() || cid;
        out.meta.category = cid;
      } else {
        delete out.meta.series_id;
        delete out.meta.series_name;
      }
    } else if (seriesChoice) {
      const matched = KNOWN_SERIES_OPTIONS.find((s) => s.id === seriesChoice);
      out.meta.series_id = seriesChoice;
      out.meta.series_name = matched?.name ?? seriesChoice;
      out.meta.category = seriesChoice;
    } else {
      delete out.meta.series_id;
      delete out.meta.series_name;
      out.meta.category = out.meta.category || "custom";
    }

    if (derivedFromId) {
      out.meta.derived_from = derivedFromId;
    } else {
      delete out.meta.derived_from;
    }

    return out;
  }, [
    author,
    cleanId,
    customSeriesId,
    customSeriesName,
    derivedFromId,
    name,
    preset,
    seriesChoice,
    tagsInput,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    const { content, mimeType } = exportPreset(assembledPreset, "json");
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onDownloaded({ presetId: cleanId, filename });
    onClose();
  };

  const handleCopy = async () => {
    const { content } = exportPreset(assembledPreset, "json");
    if (await copyPlainText(content)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <DialogShell
      open={open}
      ariaLabel={t(locale, "sd.saveModal.title")}
      variant="modal"
      embedded={embedded}
      onClose={onClose}
    >
      <div
        className="vk-dialog-panel flex w-full max-w-lg flex-col overflow-hidden border"
        style={{
          backgroundColor: "var(--vk-bg-surface)",
          borderColor: "var(--vk-border-strong)",
          borderRadius: "var(--vk-radius-none)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b p-4"
          style={{ borderColor: "var(--vk-border-default)" }}
        >
          <div className="min-w-0">
            <span className="vk-eyebrow">
              {t(locale, "sd.saveModal.eyebrow")}
            </span>
            <h2 className="vk-title-md mt-1">
              {t(locale, "sd.saveModal.title")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(locale, "sd.paste.close")}
            className="vk-utility-icon-btn vk-icon-touch shrink-0"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <div className="vk-scrollbar-hidden flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {derivedFromId && (
            <div
              className="flex items-center justify-between gap-2 border px-3 py-2 font-mono text-[12px]"
              style={{
                backgroundColor: "var(--vk-bg-featured)",
                borderColor: "var(--vk-border-default)",
                color: "var(--vk-text-secondary)",
              }}
            >
              <span>{t(locale, "sd.saveModal.derivedFrom")}</span>
              <strong style={{ color: "var(--vk-text-primary)" }}>
                {derivedFromId}
              </strong>
            </div>
          )}

          <label className="vk-sd-modal-field">
            <span className="vk-ui-label">
              {t(locale, "sd.saveModal.name")}
            </span>
            <input
              type="text"
              className="vk-sd-text-input vk-sd-touch-btn"
              value={name}
              onChange={(e) => {
                const next = e.target.value;
                setName(next);
                if (!idTouched) {
                  setPresetId(suggestPresetIdFromName(next));
                }
              }}
            />
          </label>

          <label className="vk-sd-modal-field">
            <span className="vk-ui-label">
              {t(locale, "sd.saveModal.presetId")}
            </span>
            <input
              type="text"
              className="vk-sd-text-input vk-sd-touch-btn font-mono"
              value={presetId}
              onChange={(e) => {
                setIdTouched(true);
                setPresetId(e.target.value);
              }}
            />
            <span className="vk-meta font-mono">{repoPath}</span>
          </label>

          <label className="vk-sd-modal-field">
            <span className="vk-ui-label">
              {t(locale, "sd.saveModal.series")}
            </span>
            <select
              className="vk-sd-select vk-sd-select-full"
              value={seriesChoice}
              onChange={(e) => setSeriesChoice(e.target.value)}
            >
              <option value="">{t(locale, "sd.saveModal.seriesNone")}</option>
              {KNOWN_SERIES_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.id})
                </option>
              ))}
              <option value="__custom__">
                {t(locale, "sd.saveModal.seriesCustom")}
              </option>
            </select>
          </label>

          {seriesChoice === "__custom__" && (
            <div className="grid grid-cols-2 gap-2">
              <label className="vk-sd-modal-field">
                <span className="vk-meta">
                  {t(locale, "sd.saveModal.seriesId")}
                </span>
                <input
                  type="text"
                  className="vk-sd-text-input font-mono"
                  placeholder="my-series"
                  value={customSeriesId}
                  onChange={(e) => setCustomSeriesId(e.target.value)}
                />
              </label>
              <label className="vk-sd-modal-field">
                <span className="vk-meta">
                  {t(locale, "sd.saveModal.seriesName")}
                </span>
                <input
                  type="text"
                  className="vk-sd-text-input"
                  placeholder="My Series"
                  value={customSeriesName}
                  onChange={(e) => setCustomSeriesName(e.target.value)}
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="vk-sd-modal-field">
              <span className="vk-ui-label">
                {t(locale, "sd.saveModal.tags")}
              </span>
              <input
                type="text"
                className="vk-sd-text-input vk-sd-touch-btn"
                placeholder={t(locale, "sd.saveRecipes.tagsPlaceholder")}
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
            </label>

            <label className="vk-sd-modal-field">
              <span className="vk-ui-label">
                {t(locale, "sd.saveModal.author")}
              </span>
              <input
                type="text"
                className="vk-sd-text-input vk-sd-touch-btn"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </label>
          </div>

          <p
            className="border p-2.5 font-sans text-[12px] leading-[1.45]"
            style={{
              backgroundColor: "var(--vk-bg-featured)",
              borderColor: "var(--vk-border-default)",
              color: "var(--vk-text-secondary)",
            }}
          >
            {t(locale, "sd.saveModal.syncHint", { path: repoPath })}
          </p>
        </div>

        {/* Footer Actions */}
        <div
          className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3"
          style={{
            borderColor: "var(--vk-border-default)",
            backgroundColor: "var(--vk-bg-base)",
          }}
        >
          <button
            type="button"
            className="vk-tag-rule vk-sd-touch-btn"
            onClick={() => void handleCopy()}
          >
            {copied ? (
              <Check size={13} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Copy size={13} strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>
              {copied ? t(locale, "sd.io.copied") : t(locale, "sd.io.copyJson")}
            </span>
          </button>

          <button
            type="button"
            className="vk-action-btn vk-sd-touch-btn"
            onClick={handleDownload}
          >
            <Download size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>
              {t(locale, "sd.saveModal.download", { file: filename })}
            </span>
          </button>
        </div>
      </div>
    </DialogShell>
  );
}
