import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ImagePlus,
  RotateCcw,
  Upload,
} from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import { copyPlainText } from "@/lib/clipboard";
import { resolveContentUrl } from "@/lib/paths";
import {
  clonePreset,
  createNeutralPreset,
  exportPreset,
  importPresetFile,
  normalizeJsonPreset,
  type PresetParseResult,
  type PresetSourceFormat,
  type UnifiedPreset,
} from "@tools/shared/parsers";
import type { ImageSource } from "@tools/shared/renderer/grading-renderer";
import {
  isSupportedImageFile,
  loadLocalImageFile,
} from "@tools/shared/renderer/image-loader";
import { createDefaultSampleImage } from "@tools/shared/renderer/sample-image";
import type { ToolViewProps } from "@tools/types";
import {
  deleteStyleDraft,
  listStyleDrafts,
  saveStyleDraft,
  type StyleDraft,
} from "./drafts";
import { ParameterPanel } from "./ParameterPanel";
import { ProofingCanvas, type PreviewImageMeta } from "./ProofingCanvas";

function triggerDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "modan-look";
}

export default function StyleDesignerView({
  mode,
  context,
  onNavigateDoc,
}: ToolViewProps) {
  const { index, locale, assetBaseUrl } = useToolEnvironment();
  const recipes = useMemo(() => index?.recipes ?? [], [index]);

  const [preset, setPreset] = useState<UnifiedPreset>(() =>
    createNeutralPreset({ id: "NEUTRAL_BASE", name: "Neutral Base" }),
  );
  const [parseInfo, setParseInfo] = useState<PresetParseResult | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [selectedRecipeId, setSelectedRecipeId] = useState("");
  const [drafts, setDrafts] = useState<StyleDraft[]>(() => listStyleDrafts());

  const [imageSource, setImageSource] = useState<ImageSource | null>(() =>
    createDefaultSampleImage(1200, 800),
  );
  const [imageVersion, setImageVersion] = useState(1);
  const [imageMeta, setImageMeta] = useState<PreviewImageMeta>({
    name: "SAMPLE",
    width: 1200,
    height: 800,
  });
  const [imageError, setImageError] = useState<string | null>(null);

  const presetInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSeqRef = useRef(0);
  const initialRecipeLoadedRef = useRef(false);

  const notify = useCallback((msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  }, []);

  const loadKbRecipe = useCallback(
    async (recipeId: string) => {
      if (!recipeId) return;
      const lower = recipeId.trim().toLowerCase();
      const matched = recipes.find(
        (r) =>
          r.preset_id.toLowerCase() === lower ||
          r.path.toLowerCase().endsWith(`/${lower}.json`),
      );
      const relPath =
        matched?.path ?? `03-parameters-recipes/recipes/${recipeId}.json`;
      try {
        const url = resolveContentUrl(relPath, assetBaseUrl);
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: unknown = await res.json();
        const result = normalizeJsonPreset(json, matched?.name ?? recipeId);
        setPreset(result.preset);
        setParseInfo(result);
        setSelectedRecipeId(matched?.preset_id ?? recipeId);
        notify(
          t(locale, "sd.status.loadedRecipe", {
            name: result.preset.meta.name,
          }),
        );
      } catch (err) {
        setErrorMsg(
          t(locale, "sd.error.loadRecipe", {
            reason: err instanceof Error ? err.message : String(err),
          }),
        );
      }
    },
    [assetBaseUrl, locale, notify, recipes],
  );

  // Auto-load first linked recipe when launched from a knowledge note, or PRESET_001 by default
  useEffect(() => {
    if (initialRecipeLoadedRef.current || recipes.length === 0) return;
    initialRecipeLoadedRef.current = true;
    const contextRecipe = context?.recipeIds?.[0];
    if (contextRecipe) {
      void loadKbRecipe(contextRecipe);
    } else if (recipes[0]) {
      void loadKbRecipe(recipes[0].preset_id);
    }
  }, [context?.recipeIds, loadKbRecipe, recipes]);

  const handleImportPresetText = useCallback(
    (filename: string, text: string) => {
      try {
        const result = importPresetFile(filename, text);
        setPreset(result.preset);
        setParseInfo(result);
        setSelectedRecipeId("");
        if (result.warnings.length > 0) {
          setDiagnosticsOpen(true);
        }
        notify(
          t(locale, "sd.status.imported", {
            format: result.sourceFormat.toUpperCase(),
            count: result.mappedCount,
          }),
        );
      } catch (err) {
        setErrorMsg(
          t(locale, "sd.error.parseFailed", {
            reason: err instanceof Error ? err.message : String(err),
          }),
        );
      }
    },
    [locale, notify],
  );

  const handleLoadImageFile = useCallback(
    async (file: File) => {
      const seq = ++uploadSeqRef.current;
      setImageError(null);
      try {
        const decoded = await loadLocalImageFile(file);
        if (seq !== uploadSeqRef.current) return;
        setImageSource(decoded.canvas);
        setImageVersion((v) => v + 1);
        setImageMeta({
          name: file.name.slice(0, 28),
          width: decoded.width,
          height: decoded.height,
        });
        notify(
          t(locale, "sd.status.photoLoaded", {
            name: `${file.name} (${decoded.width}×${decoded.height})`,
          }),
        );
      } catch (err) {
        if (seq !== uploadSeqRef.current) return;
        const msg = t(locale, "sd.error.imageDecodeDetail", {
          name: file.name,
          reason: err instanceof Error ? err.message : String(err),
        });
        setImageError(msg);
        setErrorMsg(msg);
      }
    },
    [locale, notify],
  );

  const handleDropFiles = useCallback(
    (files: FileList) => {
      for (const file of Array.from(files)) {
        const lower = file.name.toLowerCase();
        if (
          lower.endsWith(".xmp") ||
          lower.endsWith(".costyle") ||
          lower.endsWith(".copreset") ||
          lower.endsWith(".json")
        ) {
          void file
            .text()
            .then((text) => handleImportPresetText(file.name, text));
        } else if (isSupportedImageFile(file)) {
          void handleLoadImageFile(file);
        }
      }
    },
    [handleImportPresetText, handleLoadImageFile],
  );

  const handleExport = useCallback(
    (format: PresetSourceFormat) => {
      const { content, mimeType, extension } = exportPreset(preset, format);
      const filename = `${safeSlug(preset.meta.name || preset.meta.id)}.${extension}`;
      triggerDownload(content, filename, mimeType);
      notify(t(locale, "sd.status.exported", { file: filename }));
    },
    [locale, notify, preset],
  );

  const handleCopyJson = useCallback(async () => {
    const { content } = exportPreset(preset, "json");
    const ok = await copyPlainText(content);
    if (ok) {
      setCopiedJson(true);
      notify(t(locale, "sd.status.copiedJson"));
      window.setTimeout(() => setCopiedJson(false), 1800);
    }
  }, [locale, notify, preset]);

  const handleApplyPastedJson = useCallback(() => {
    if (!pasteText.trim()) return;
    handleImportPresetText("pasted-preset.json", pasteText);
    setPasteOpen(false);
    setPasteText("");
  }, [handleImportPresetText, pasteText]);

  const handleResetSamplePhoto = useCallback(() => {
    uploadSeqRef.current += 1;
    setImageError(null);
    setImageSource(createDefaultSampleImage(1200, 800));
    setImageVersion((v) => v + 1);
    setImageMeta({ name: "SAMPLE", width: 1200, height: 800 });
    notify(t(locale, "sd.status.sampleReset"));
  }, [locale, notify]);

  const handleResetAllParams = useCallback(() => {
    setPreset((prev) =>
      createNeutralPreset({
        id: prev.meta.id,
        name: prev.meta.name,
        description: prev.meta.description,
      }),
    );
    setParseInfo(null);
    notify(t(locale, "sd.status.paramsReset"));
  }, [locale, notify]);

  const handleSaveDraft = useCallback(
    (name: string) => {
      const updated = saveStyleDraft(name, preset);
      if (updated) {
        setDrafts(updated);
        notify(
          t(locale, "sd.status.draftSaved", { name: name || preset.meta.name }),
        );
      } else {
        setErrorMsg(t(locale, "sd.error.storage"));
      }
    },
    [locale, notify, preset],
  );

  const handleLoadDraft = useCallback(
    (draft: StyleDraft) => {
      setPreset(clonePreset(draft.preset));
      setParseInfo(null);
      notify(t(locale, "sd.status.draftLoaded", { name: draft.name }));
    },
    [locale, notify],
  );

  const handleDeleteDraft = useCallback((id: string) => {
    setDrafts(deleteStyleDraft(id));
  }, []);

  const hasDiagnostics = Boolean(
    parseInfo &&
    (parseInfo.warnings.length > 0 || parseInfo.unmappedFields.length > 0),
  );

  return (
    <div className="vk-sd" data-sd-mode={mode}>
      {/* Hidden File Inputs */}
      <input
        ref={presetInputRef}
        type="file"
        accept=".xmp,.costyle,.copreset,.json,application/xml,text/xml,application/json"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void file
              .text()
              .then((text) => handleImportPresetText(file.name, text));
          }
          e.target.value = "";
        }}
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleLoadImageFile(file);
          }
          e.target.value = "";
        }}
      />

      {/* Workbench Masthead Row */}
      <header className="vk-sd-header">
        <div>
          <p className="vk-eyebrow">{t(locale, "sd.eyebrow")}</p>
          <h1 className="vk-title-md mt-1">{t(locale, "sd.title")}</h1>
        </div>
        <p className="vk-deck vk-sd-deck">{t(locale, "sd.deck")}</p>
      </header>

      {/* Top I/O Toolbar */}
      <div
        className="vk-sd-toolbar"
        role="toolbar"
        aria-label={t(locale, "sd.toolbar.ariaLabel")}
      >
        {/* Import & Source Group */}
        <div className="vk-sd-toolbar-group">
          <button
            type="button"
            className="vk-action-btn"
            onClick={() => presetInputRef.current?.click()}
          >
            <Upload size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.io.importPreset")}</span>
          </button>

          {recipes.length > 0 && (
            <select
              aria-label={t(locale, "sd.io.loadRecipe")}
              className="vk-sd-select"
              value={selectedRecipeId}
              onChange={(e) => {
                if (e.target.value) void loadKbRecipe(e.target.value);
              }}
            >
              <option value="">{t(locale, "sd.io.loadRecipe")}</option>
              {recipes.map((r) => (
                <option key={r.preset_id} value={r.preset_id}>
                  {r.preset_id} · {r.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            className="vk-tag-rule"
            data-active={pasteOpen ? "true" : "false"}
            onClick={() => setPasteOpen((v) => !v)}
          >
            <Code2 size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.io.pasteJson")}</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule"
            onClick={() => photoInputRef.current?.click()}
          >
            <ImagePlus size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.io.uploadPhoto")}</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule"
            onClick={handleResetSamplePhoto}
            title={t(locale, "sd.io.defaultSample")}
          >
            <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.io.defaultSample")}</span>
          </button>
        </div>

        {/* Export & Convert Group */}
        <div className="vk-sd-toolbar-group">
          <button
            type="button"
            className="vk-tag-rule"
            onClick={() => handleExport("xmp")}
          >
            <Download size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>.XMP</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule"
            onClick={() => handleExport("costyle")}
          >
            <Download size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>.COSTYLE</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule"
            onClick={() => handleExport("json")}
          >
            <Download size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>.JSON</span>
          </button>

          <button
            type="button"
            className="vk-tag-rule"
            onClick={() => void handleCopyJson()}
          >
            {copiedJson ? (
              <Check size={12} strokeWidth={1.7} aria-hidden="true" />
            ) : (
              <Copy size={12} strokeWidth={1.6} aria-hidden="true" />
            )}
            <span>
              {copiedJson
                ? t(locale, "sd.io.copied")
                : t(locale, "sd.io.copyJson")}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Paste JSON / XML Drawer */}
      {pasteOpen && (
        <div className="vk-sd-paste-box">
          <div className="vk-sd-paste-head">
            <span className="vk-ui-label">{t(locale, "sd.paste.title")}</span>
            <button
              type="button"
              className="vk-action-link"
              onClick={() => setPasteOpen(false)}
            >
              {t(locale, "sd.paste.close")}
            </button>
          </div>
          <textarea
            className="vk-sd-textarea font-mono"
            rows={6}
            placeholder={t(locale, "sd.paste.placeholder")}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div className="vk-sd-paste-actions">
            <button
              type="button"
              className="vk-action-btn"
              onClick={handleApplyPastedJson}
            >
              {t(locale, "sd.paste.apply")}
            </button>
          </div>
        </div>
      )}

      {/* Status / Error / Diagnostics Strip */}
      {(statusMsg || errorMsg || hasDiagnostics) && (
        <div className="vk-sd-status-stack">
          {errorMsg && (
            <div className="vk-sd-notice" data-tone="danger" role="alert">
              <AlertTriangle size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && !errorMsg && (
            <div className="vk-sd-notice" data-tone="info" role="status">
              <Check size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          {hasDiagnostics && parseInfo && (
            <div className="vk-sd-diag">
              <button
                type="button"
                className="vk-sd-diag-toggle"
                aria-expanded={diagnosticsOpen}
                onClick={() => setDiagnosticsOpen((v) => !v)}
              >
                <span className="vk-sd-diag-title">
                  <AlertTriangle
                    size={13}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span>
                    {t(locale, "sd.diag.heading", {
                      warnings: parseInfo.warnings.length,
                      unmapped: parseInfo.unmappedFields.length,
                    })}
                  </span>
                </span>
                {diagnosticsOpen ? (
                  <ChevronDown size={13} strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <ChevronRight
                    size={13}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                )}
              </button>

              {diagnosticsOpen && (
                <div className="vk-sd-diag-body">
                  {parseInfo.warnings.length > 0 && (
                    <ul className="vk-sd-diag-list">
                      {parseInfo.warnings.map((code) => (
                        <li key={code}>
                          <code className="vk-inline-code">{code}</code>:{" "}
                          {tDynamic(locale, `sd.warn.${code}`, code)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {parseInfo.unmappedFields.length > 0 && (
                    <div className="vk-sd-unmapped">
                      <span className="vk-meta">
                        {t(locale, "sd.diag.unmappedLabel")}:
                      </span>
                      <code className="vk-inline-code">
                        {parseInfo.unmappedFields.join(", ")}
                      </code>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Workspace: Neutral Gray Proofing Stage + Right Parameter Designer */}
      <div className="vk-sd-workspace">
        <ProofingCanvas
          locale={locale}
          preset={preset}
          imageSource={imageSource}
          imageVersion={imageVersion}
          imageMeta={imageMeta}
          imageError={imageError}
          context={context}
          onNavigateDoc={onNavigateDoc}
          onDropFiles={handleDropFiles}
        />

        <ParameterPanel
          locale={locale}
          preset={preset}
          drafts={drafts}
          onChangePreset={setPreset}
          onResetAll={handleResetAllParams}
          onSaveDraft={handleSaveDraft}
          onLoadDraft={handleLoadDraft}
          onDeleteDraft={handleDeleteDraft}
        />
      </div>
    </div>
  );
}
