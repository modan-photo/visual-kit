import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, RotateCcw } from "lucide-react";
import { useToolEnvironment } from "@/core/tool-environment";
import { t } from "@/i18n";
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
import {
  BUILTIN_SEED_ENTRIES,
  buildPresetLibraryEntries,
  groupLibraryBySeries,
  type PresetLibraryEntry,
} from "@tools/shared/preset-library";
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

  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [drafts, setDrafts] = useState<StyleDraft[]>(() => listStyleDrafts());

  const libraryEntries = useMemo(
    () => buildPresetLibraryEntries(BUILTIN_SEED_ENTRIES, recipes, drafts),
    [drafts, recipes],
  );
  const libraryGroups = useMemo(
    () => groupLibraryBySeries(libraryEntries),
    [libraryEntries],
  );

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
        setActiveEntryId(matched?.preset_id ?? recipeId);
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

  // Auto-load first linked recipe when launched from a knowledge note, or Classic Chrome seed by default
  useEffect(() => {
    if (initialRecipeLoadedRef.current) return;
    const contextRecipe = context?.recipeIds?.[0];
    if (contextRecipe && recipes.length > 0) {
      initialRecipeLoadedRef.current = true;
      void loadKbRecipe(contextRecipe);
      return;
    }
    if (!contextRecipe && BUILTIN_SEED_ENTRIES[0]?.preset) {
      initialRecipeLoadedRef.current = true;
      setPreset(clonePreset(BUILTIN_SEED_ENTRIES[0].preset));
      setActiveEntryId(BUILTIN_SEED_ENTRIES[0].id);
    }
  }, [context?.recipeIds, loadKbRecipe, recipes.length]);

  const handleImportPresetText = useCallback(
    (filename: string, text: string) => {
      try {
        const result = importPresetFile(filename, text);
        setPreset(result.preset);
        setParseInfo(result);
        setActiveEntryId(null);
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

  const handleSelectLibraryEntry = useCallback(
    (entry: PresetLibraryEntry) => {
      if (entry.preset) {
        setPreset(clonePreset(entry.preset));
        setParseInfo(null);
        setActiveEntryId(entry.id);
        notify(t(locale, "sd.status.loadedRecipe", { name: entry.name }));
        return;
      }
      if (entry.source === "archive") {
        void loadKbRecipe(entry.id);
      }
    },
    [loadKbRecipe, locale, notify],
  );

  const activeEntry = useMemo(
    () =>
      activeEntryId
        ? libraryEntries.find(
            (e) => e.id.toLowerCase() === activeEntryId.toLowerCase(),
          )
        : undefined,
    [activeEntryId, libraryEntries],
  );

  const activeSeriesId =
    activeEntry?.seriesId ?? preset.meta.series_id ?? "uncategorized";
  const activeSeriesName =
    activeEntry?.seriesName ?? preset.meta.series_name;

  const activeSeriesGroup = useMemo(() => {
    const matched = libraryGroups.find((g) => g.seriesId === activeSeriesId);
    return matched ?? libraryGroups[0];
  }, [activeSeriesId, libraryGroups]);

  const activeSeriesPosition = useMemo(() => {
    if (!activeSeriesGroup || activeSeriesGroup.entries.length === 0) {
      return undefined;
    }
    const idx = activeEntryId
      ? activeSeriesGroup.entries.findIndex(
          (e) => e.id.toLowerCase() === activeEntryId.toLowerCase(),
        )
      : 0;
    return {
      index: idx >= 0 ? idx : 0,
      total: activeSeriesGroup.entries.length,
    };
  }, [activeEntryId, activeSeriesGroup]);

  const handleStepSeries = useCallback(
    (delta: -1 | 1) => {
      if (!activeSeriesGroup || activeSeriesGroup.entries.length < 2) return;
      const list = activeSeriesGroup.entries;
      const curIdx = activeEntryId
        ? list.findIndex(
            (e) => e.id.toLowerCase() === activeEntryId.toLowerCase(),
          )
        : -1;
      const baseIdx = curIdx >= 0 ? curIdx : 0;
      const nextIdx = (baseIdx + delta + list.length) % list.length;
      handleSelectLibraryEntry(list[nextIdx]);
    },
    [activeEntryId, activeSeriesGroup, handleSelectLibraryEntry],
  );

  const handleLoadDraft = useCallback(
    (draft: StyleDraft) => {
      setPreset(clonePreset(draft.preset));
      setParseInfo(null);
      setActiveEntryId(draft.id);
      notify(t(locale, "sd.status.draftLoaded", { name: draft.name }));
    },
    [locale, notify],
  );

  const handleDeleteDraft = useCallback((id: string) => {
    setDrafts(deleteStyleDraft(id));
  }, []);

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

      {/* Streamlined Workbench Top Bar (Title, Active Look & Lightweight Status Only) */}
      <header className="vk-sd-header">
        <div className="vk-sd-header-main">
          <div className="vk-sd-header-title-row">
            <h1 className="vk-title-md">{t(locale, "sd.title")}</h1>
            <span className="vk-sd-look-pill font-mono">{preset.meta.name}</span>
          </div>
          <p className="vk-eyebrow mt-0.5">{t(locale, "sd.eyebrow")}</p>
        </div>

        <div className="vk-sd-header-actions">
          {errorMsg && (
            <div className="vk-sd-inline-status" data-tone="danger" role="alert">
              <AlertTriangle size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && !errorMsg && (
            <div className="vk-sd-inline-status" data-tone="info" role="status">
              <Check size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="button"
            className="vk-sd-mini-btn vk-sd-touch-btn"
            onClick={handleResetAllParams}
            title={t(locale, "sd.actions.resetAll")}
          >
            <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
            <span>{t(locale, "sd.actions.resetAll")}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace: Left/Main Proofing Stage (+ Photo Bar below) | Right Preset I/O + Parameters */}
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
          onUploadPhotoClick={() => photoInputRef.current?.click()}
          onResetSamplePhoto={handleResetSamplePhoto}
        />

        <ParameterPanel
          locale={locale}
          preset={preset}
          drafts={drafts}
          libraryEntries={libraryEntries}
          activeEntryId={activeEntryId}
          activeSeriesId={activeSeriesId}
          activeSeriesName={activeSeriesName}
          activeSeriesPosition={activeSeriesPosition}
          libraryOpen={libraryOpen}
          parseInfo={parseInfo}
          diagnosticsOpen={diagnosticsOpen}
          copiedJson={copiedJson}
          onToggleLibrary={() => setLibraryOpen((v) => !v)}
          onSelectLibraryEntry={handleSelectLibraryEntry}
          onStepSeries={handleStepSeries}
          onToggleDiagnostics={() => setDiagnosticsOpen((v) => !v)}
          onImportPresetClick={() => presetInputRef.current?.click()}
          onImportPastedText={(text) =>
            handleImportPresetText("pasted-preset.json", text)
          }
          onExportPreset={handleExport}
          onCopyJson={() => void handleCopyJson()}
          onChangePreset={setPreset}
          onSaveDraft={handleSaveDraft}
          onLoadDraft={handleLoadDraft}
          onDeleteDraft={handleDeleteDraft}
        />
      </div>
    </div>
  );
}
