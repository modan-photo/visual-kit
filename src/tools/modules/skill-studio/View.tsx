import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  FilePlus2,
  RotateCcw,
  Terminal,
  Trash2,
} from "lucide-react";
import { getSkillList, loadContentText } from "@/core/content-loader";
import { useToolEnvironment } from "@/core/tool-environment";
import { t } from "@/i18n";
import { VariableForm } from "@tools/modules/prompt-studio/VariableForm";
import {
  sliceKnowledgeMarkdown,
  toReferenceFileName,
} from "@tools/shared/ai-compiler/kb-slicer";
import { lintSkillBuild } from "@tools/shared/ai-compiler/linter-token";
import type { SkillPackageFile } from "@tools/shared/ai-compiler/skill-packager";
import {
  compileTemplate,
  getDefaultValues,
  normalizeValue,
  stripFrontmatter,
  type TemplateValue,
  type TemplateValues,
} from "@tools/shared/ai-compiler/template-engine";
import type { ToolViewProps } from "@tools/types";
import type { ContentSkillItem } from "@/types/content";
import {
  deleteSkillConfig,
  listSkillConfigs,
  saveSkillConfig,
  type SkillSavedConfig,
} from "./configs";
import { KnowledgeMountPanel } from "./KnowledgeMountPanel";
import { PackageInspector } from "./PackageInspector";
import { SkillIngestDrawer } from "./SkillIngestDrawer";
import { SkillSourceHeader } from "./SkillSourceHeader";

const CUSTOM_MODE_ID = "__custom__";

type AssetEntry =
  | { status: "loading" }
  | { status: "ok"; text: string }
  | { status: "error"; message: string };

function assetCacheKey(relPath: string, assetBaseUrl?: string): string {
  return `${assetBaseUrl ?? ""}::${relPath}`;
}

function extractFrontmatterBlock(rawMarkdown: string): string {
  const normalized = rawMarkdown.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const match = normalized.match(/^(---[ \t]*\n[\s\S]*?\n---[ \t]*)(?:\n|$)/);
  return match ? match[1] : "";
}

function getDefaultMountedIds(
  skill: ContentSkillItem,
  sourceDocId?: string,
): string[] {
  const ids = new Set<string>();
  for (const slot of skill.knowledge_slots) {
    for (const id of slot.default_doc_ids) {
      if (id) ids.add(id);
    }
  }
  if (sourceDocId) ids.add(sourceDocId);
  return Array.from(ids);
}

function getDefaultEnabledScripts(skill: ContentSkillItem): string[] {
  return skill.optional_scripts
    .filter((s) => s.default_enabled)
    .map((s) => s.id);
}

export default function SkillStudioView({
  mode,
  context,
  onNavigateDoc,
}: ToolViewProps) {
  const { index, locale, assetBaseUrl } = useToolEnvironment();
  const skills = useMemo(() => getSkillList(index), [index]);
  const allDocs = useMemo(() => index?.docs ?? [], [index]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const effectiveId = selectedId ?? skills[0]?.id ?? CUSTOM_MODE_ID;
  const isCustomMode = effectiveId === CUSTOM_MODE_ID;

  const activeSkill: ContentSkillItem | null = useMemo(() => {
    if (isCustomMode) return null;
    return skills.find((s) => s.id === effectiveId) ?? skills[0] ?? null;
  }, [effectiveId, isCustomMode, skills]);

  // Custom composer state (defaults follow active locale until user edits)
  const [customName, setCustomName] = useState("custom-visual-skill");
  const [customDesc, setCustomDesc] = useState(() =>
    t(locale, "ss.customDefaultDesc"),
  );
  const [customBody, setCustomBody] = useState(() =>
    t(locale, "ss.customDefaultBody"),
  );
  const customDescTouchedRef = useRef(false);
  const customBodyTouchedRef = useRef(false);

  useEffect(() => {
    if (!customDescTouchedRef.current) {
      setCustomDesc(t(locale, "ss.customDefaultDesc"));
    }
    if (!customBodyTouchedRef.current) {
      setCustomBody(t(locale, "ss.customDefaultBody"));
    }
  }, [locale]);

  // Skill customization state
  const [values, setValues] = useState<TemplateValues>({});
  const [mountedDocIds, setMountedDocIds] = useState<string[]>([]);
  const [enabledScriptIds, setEnabledScriptIds] = useState<string[]>([]);
  const [savedConfigs, setSavedConfigs] = useState<SkillSavedConfig[]>([]);
  const [configName, setConfigName] = useState("");

  // Loaded raw text assets keyed by `${assetBaseUrl}::${relPath}`
  const [assetEntries, setAssetEntries] = useState<Record<string, AssetEntry>>(
    {},
  );
  const [retryTick, setRetryTick] = useState(0);

  const [ingestOpen, setIngestOpen] = useState(false);
  const [flashedKey, setFlashedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fieldRefs = useRef<Map<string, HTMLElement>>(new Map());
  const flashTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback(
    (text: string, tone: "ok" | "error" = "ok") => {
      setFeedback({ text, tone });
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, 2800);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null)
        window.clearTimeout(flashTimerRef.current);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  // Initialize state when switching skill or entering custom mode
  useEffect(() => {
    if (isCustomMode) {
      setValues({});
      setEnabledScriptIds([]);
      setMountedDocIds(context?.sourceDocId ? [context.sourceDocId] : []);
      setSavedConfigs([]);
      return;
    }
    if (!activeSkill) return;
    setValues(getDefaultValues(activeSkill.variables));
    setMountedDocIds(getDefaultMountedIds(activeSkill, context?.sourceDocId));
    setEnabledScriptIds(getDefaultEnabledScripts(activeSkill));
    setSavedConfigs(listSkillConfigs(activeSkill.id));
    setConfigName("");
  }, [activeSkill, context?.sourceDocId, isCustomMode]);

  const docById = useMemo(
    () => new Map(allDocs.map((doc) => [doc.id, doc])),
    [allDocs],
  );

  // Collect all content-relative paths needed for current build
  const requiredPaths = useMemo(() => {
    const paths = new Set<string>();
    if (activeSkill) {
      if (activeSkill.skill_md_path) paths.add(activeSkill.skill_md_path);
      for (const refPath of activeSkill.reference_files) paths.add(refPath);
      for (const script of activeSkill.optional_scripts) {
        if (enabledScriptIds.includes(script.id)) {
          paths.add(`${activeSkill.dir}/${script.path}`);
        }
      }
    }
    for (const docId of mountedDocIds) {
      const doc = docById.get(docId);
      if (doc) paths.add(doc.path);
    }
    return Array.from(paths);
  }, [activeSkill, docById, enabledScriptIds, mountedDocIds]);

  // Fetch any missing required text assets via assetBaseUrl
  useEffect(() => {
    const missing = requiredPaths.filter(
      (p) => !(assetCacheKey(p, assetBaseUrl) in assetEntries),
    );
    if (missing.length === 0) {
      return;
    }

    let cancelled = false;
    setAssetEntries((prev) => {
      const next = { ...prev };
      for (const relPath of missing) {
        const key = assetCacheKey(relPath, assetBaseUrl);
        if (!(key in next)) {
          next[key] = { status: "loading" };
        }
      }
      return next;
    });

    Promise.all(
      missing.map(async (relPath) => {
        const key = assetCacheKey(relPath, assetBaseUrl);
        try {
          const text = await loadContentText(relPath, assetBaseUrl);
          return [key, { status: "ok", text } as AssetEntry] as const;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          return [key, { status: "error", message } as AssetEntry] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      setAssetEntries((prev) => {
        const next = { ...prev };
        for (const [k, v] of entries) next[k] = v;
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [assetBaseUrl, assetEntries, requiredPaths, retryTick]);

  const getLoadedText = useCallback(
    (relPath: string): string | undefined => {
      const entry = assetEntries[assetCacheKey(relPath, assetBaseUrl)];
      return entry?.status === "ok" ? entry.text : undefined;
    },
    [assetBaseUrl, assetEntries],
  );

  const hasPendingAssets = useMemo(
    () =>
      requiredPaths.some((p) => {
        const entry = assetEntries[assetCacheKey(p, assetBaseUrl)];
        return !entry || entry.status === "loading";
      }),
    [assetBaseUrl, assetEntries, requiredPaths],
  );

  const failedAssets = useMemo(
    () =>
      requiredPaths.flatMap((p) => {
        const entry = assetEntries[assetCacheKey(p, assetBaseUrl)];
        return entry?.status === "error"
          ? [{ path: p, message: entry.message }]
          : [];
      }),
    [assetBaseUrl, assetEntries, requiredPaths],
  );

  const handleRetryAssets = useCallback(() => {
    setAssetEntries((prev) => {
      const next = { ...prev };
      for (const relPath of requiredPaths) {
        const key = assetCacheKey(relPath, assetBaseUrl);
        if (next[key]?.status === "error") {
          delete next[key];
        }
      }
      return next;
    });
    setRetryTick((prev) => prev + 1);
  }, [assetBaseUrl, requiredPaths]);

  // Compile SKILL.md (frontmatter + template body)
  const { skillName, frontmatterHeader, compiledBodyResult, compiledSkillMd } =
    useMemo(() => {
      if (isCustomMode) {
        const safeName = customName.trim();
        const safeDesc = customDesc.trim().replace(/\n+/g, " ");
        const fm = `---\nname: ${safeName}\ndescription: ${safeDesc}\n---`;
        const bodyResult = compileTemplate(customBody, [], {});
        return {
          skillName: safeName || "custom-skill",
          frontmatterHeader: fm,
          compiledBodyResult: bodyResult,
          compiledSkillMd: `${fm}\n\n${bodyResult.plainText}\n`,
        };
      }

      if (!activeSkill || !activeSkill.skill_md_path) {
        return {
          skillName: activeSkill?.name ?? "skill",
          frontmatterHeader: "",
          compiledBodyResult: null,
          compiledSkillMd: "",
        };
      }

      const rawSkillMd = getLoadedText(activeSkill.skill_md_path);
      if (!rawSkillMd) {
        return {
          skillName: activeSkill.name,
          frontmatterHeader: "",
          compiledBodyResult: null,
          compiledSkillMd: "",
        };
      }

      const fm = extractFrontmatterBlock(rawSkillMd);
      const body = stripFrontmatter(rawSkillMd);
      const bodyResult = compileTemplate(body, activeSkill.variables, values);
      const full = fm
        ? `${fm}\n\n${bodyResult.plainText}\n`
        : `${bodyResult.plainText}\n`;

      return {
        skillName: activeSkill.name,
        frontmatterHeader: fm,
        compiledBodyResult: bodyResult,
        compiledSkillMd: full,
      };
    }, [
      activeSkill,
      customBody,
      customDesc,
      customName,
      getLoadedText,
      isCustomMode,
      values,
    ]);

  // Assemble virtual package files
  const packageFiles: SkillPackageFile[] = useMemo(() => {
    const files: SkillPackageFile[] = [];
    if (compiledSkillMd) {
      files.push({ path: "SKILL.md", content: compiledSkillMd });
    }

    // Bundled static references from the skill directory
    if (activeSkill) {
      const prefix = `${activeSkill.dir}/`;
      for (const fullRel of activeSkill.reference_files) {
        const localRel = fullRel.startsWith(prefix)
          ? fullRel.slice(prefix.length)
          : fullRel;
        const content = getLoadedText(fullRel);
        if (content !== undefined) {
          files.push({ path: localRel, content });
        }
      }
    }

    // Dynamically mounted & sliced archive notes
    for (const docId of mountedDocIds) {
      const doc = docById.get(docId);
      if (!doc) continue;
      const raw = getLoadedText(doc.path);
      if (raw !== undefined) {
        const sliced = sliceKnowledgeMarkdown(raw, {
          id: doc.id,
          title: doc.title,
        });
        files.push({
          path: toReferenceFileName(doc.id),
          content: `${sliced}\n`,
        });
      }
    }

    // Enabled optional scripts
    if (activeSkill) {
      for (const script of activeSkill.optional_scripts) {
        if (!enabledScriptIds.includes(script.id)) continue;
        const fullRel = `${activeSkill.dir}/${script.path}`;
        const content = getLoadedText(fullRel);
        if (content !== undefined) {
          files.push({ path: script.path, content });
        }
      }
    }

    return files;
  }, [
    activeSkill,
    compiledSkillMd,
    docById,
    enabledScriptIds,
    getLoadedText,
    mountedDocIds,
  ]);

  const mountedDocTags = useMemo(() => {
    const tags: string[] = [];
    for (const docId of mountedDocIds) {
      const doc = docById.get(docId);
      if (doc) tags.push(...doc.tags);
    }
    return tags;
  }, [docById, mountedDocIds]);

  const lintResult = useMemo(
    () =>
      lintSkillBuild({
        skillName,
        compiledSkillMd,
        files: packageFiles,
        values,
        mountedDocTags,
      }),
    [compiledSkillMd, mountedDocTags, packageFiles, skillName, values],
  );

  const sourceDoc = useMemo(() => {
    if (!context?.sourceDocId) return null;
    return (
      allDocs.find(
        (d) => d.id.toLowerCase() === context.sourceDocId!.toLowerCase(),
      ) ?? null
    );
  }, [allDocs, context?.sourceDocId]);

  const handleFieldChange = useCallback(
    (key: string, nextValue: TemplateValue) => {
      setValues((prev) => ({ ...prev, [key]: nextValue }));
    },
    [],
  );

  const handleResetField = useCallback(
    (key: string) => {
      if (!activeSkill) return;
      const defaults = getDefaultValues(activeSkill.variables);
      if (key in defaults) {
        setValues((prev) => ({ ...prev, [key]: defaults[key] }));
      }
    },
    [activeSkill],
  );

  const handleResetAll = useCallback(() => {
    if (!activeSkill) return;
    setValues(getDefaultValues(activeSkill.variables));
    setMountedDocIds(getDefaultMountedIds(activeSkill, context?.sourceDocId));
    setEnabledScriptIds(getDefaultEnabledScripts(activeSkill));
  }, [activeSkill, context?.sourceDocId]);

  const handleToggleDoc = useCallback((docId: string) => {
    setMountedDocIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId],
    );
  }, []);

  const handleToggleScript = useCallback((scriptId: string) => {
    setEnabledScriptIds((prev) =>
      prev.includes(scriptId)
        ? prev.filter((id) => id !== scriptId)
        : [...prev, scriptId],
    );
  }, []);

  const handleSaveConfig = useCallback(() => {
    if (!activeSkill) return;
    const name =
      configName.trim() ||
      t(locale, "ss.presetDefaultName", { n: savedConfigs.length + 1 });
    const { configs: next, persisted } = saveSkillConfig(activeSkill.id, name, {
      values,
      mountedDocIds,
      enabledScriptIds,
    });
    setSavedConfigs(next);
    if (!persisted) {
      showFeedback(t(locale, "ps.storageError"), "error");
      return;
    }
    setConfigName("");
    showFeedback(t(locale, "ss.presetSaved", { name }), "ok");
  }, [
    activeSkill,
    configName,
    enabledScriptIds,
    locale,
    mountedDocIds,
    savedConfigs.length,
    showFeedback,
    values,
  ]);

  const handleApplyConfig = useCallback(
    (cfg: SkillSavedConfig) => {
      if (!activeSkill) return;
      const hydrated: TemplateValues = {};
      for (const variable of activeSkill.variables) {
        hydrated[variable.key] = normalizeValue(
          cfg.values[variable.key],
          variable,
        );
      }
      setValues(hydrated);
      setMountedDocIds(cfg.mountedDocIds);
      setEnabledScriptIds(cfg.enabledScriptIds);
      setConfirmDeleteId(null);
      showFeedback(t(locale, "ss.presetApplied", { name: cfg.name }), "ok");
    },
    [activeSkill, locale, showFeedback],
  );

  const handleDeleteConfig = useCallback(
    (cfg: SkillSavedConfig) => {
      if (!activeSkill) return;
      if (confirmDeleteId !== cfg.id) {
        setConfirmDeleteId(cfg.id);
        if (confirmTimerRef.current !== null) {
          window.clearTimeout(confirmTimerRef.current);
        }
        confirmTimerRef.current = window.setTimeout(() => {
          setConfirmDeleteId(null);
          confirmTimerRef.current = null;
        }, 3200);
        return;
      }
      setConfirmDeleteId(null);
      const { configs: next, persisted } = deleteSkillConfig(
        activeSkill.id,
        cfg.id,
      );
      setSavedConfigs(next);
      if (!persisted) {
        showFeedback(t(locale, "ps.storageError"), "error");
        return;
      }
      showFeedback(t(locale, "ss.presetDeleted", { name: cfg.name }), "ok");
    },
    [activeSkill, confirmDeleteId, locale, showFeedback],
  );

  const registerFieldRef = useCallback(
    (key: string, el: HTMLElement | null) => {
      if (el) fieldRefs.current.set(key, el);
      else fieldRefs.current.delete(key);
    },
    [],
  );

  const handleFocusField = useCallback((key: string) => {
    const container = fieldRefs.current.get(key);
    if (!container) return;
    container.scrollIntoView({ behavior: "smooth", block: "center" });
    const focusable = container.querySelector<HTMLElement>(
      "input, textarea, select, button[role='radio']",
    );
    focusable?.focus({ preventScroll: true });
    setFlashedKey(key);
    if (flashTimerRef.current !== null)
      window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setFlashedKey(null);
      flashTimerRef.current = null;
    }, 900);
  }, []);

  return (
    <div className="vk-ps" data-ps-mode={mode}>
      {/* Launch Context Banner */}
      {context?.sourceDocId && (
        <div className="vk-ps-banner">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="vk-eyebrow">{t(locale, "ps.banner.from")}</span>
            <span className="vk-ui-label font-mono">{context.sourceDocId}</span>
            {sourceDoc && (
              <span className="vk-meta truncate">{sourceDoc.title}</span>
            )}
            <span
              className="vk-meta font-mono"
              style={{ color: "var(--vk-status-success)" }}
            >
              {t(locale, "ss.autoMounted", { id: context.sourceDocId })}
            </span>
          </div>

          {onNavigateDoc && (
            <button
              type="button"
              onClick={() => onNavigateDoc(context.sourceDocId!)}
              className="vk-action-link"
            >
              <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "ps.banner.back")}</span>
            </button>
          )}
        </div>
      )}

      {/* Workbench Header + Skill Selector / Custom Composer Switch */}
      <section className="flex flex-col gap-4">
        <div className="vk-ps-head-row">
          <div>
            <p className="vk-eyebrow">{t(locale, "ss.eyebrow")}</p>
            <h1
              className={
                mode === "embed"
                  ? "vk-title-md mt-1.5"
                  : "vk-title-xl mt-1.5 md:hidden"
              }
            >
              {t(locale, "tools.skill-studio.title")}
            </h1>
            <p className="vk-deck mt-2 max-w-2xl">{t(locale, "ss.deck")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="vk-meta font-mono">
              {t(locale, "ss.libraryCount", { count: skills.length })}
            </span>
            <button
              type="button"
              onClick={() => setIngestOpen(true)}
              className="vk-action-btn"
            >
              <FilePlus2 size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>{t(locale, "ss.ingest.button")}</span>
            </button>
          </div>
        </div>

        {/* Base Skill Switcher + Custom Composer */}
        <div className="flex flex-wrap items-center gap-2">
          {skills.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => setSelectedId(skill.id)}
              data-active={effectiveId === skill.id ? "true" : "false"}
              className="vk-tag-rule"
            >
              <span className="font-mono">{skill.id}</span>
              <span>· {skill.name}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setSelectedId(CUSTOM_MODE_ID)}
            data-active={isCustomMode ? "true" : "false"}
            className="vk-tag-rule"
          >
            <span>+ {t(locale, "ss.customComposer")}</span>
          </button>
        </div>
      </section>

      {/* Skill Source Header (or Custom Composer Banner) */}
      {isCustomMode ? (
        <section className="vk-ps-meta">
          <div className="flex flex-col gap-2">
            <span className="vk-eyebrow">{t(locale, "ss.customComposer")}</span>
            <h2 className="vk-title-lg">{t(locale, "ss.customTitle")}</h2>
            <p className="vk-deck">{t(locale, "ss.customDesc")}</p>
          </div>
        </section>
      ) : (
        activeSkill && <SkillSourceHeader skill={activeSkill} locale={locale} />
      )}

      {/* Two-Column Workbench Grid */}
      <div className="vk-ps-grid">
        {/* LEFT PANE: Variables / Custom Editor, Knowledge Mounting, Scripts, Configs */}
        <section className="vk-ps-pane flex flex-col gap-3">
          <div className="vk-ps-pane-head">
            <div className="flex items-baseline gap-2.5">
              <h3 className="vk-eyebrow">
                {isCustomMode
                  ? t(locale, "ss.customComposer")
                  : t(locale, "ps.params")}
              </h3>
              {!isCustomMode && activeSkill && (
                <span className="vk-meta font-mono">
                  {t(locale, "ps.slots", {
                    count: activeSkill.variables.length,
                  })}
                </span>
              )}
            </div>

            {!isCustomMode && activeSkill && (
              <button
                type="button"
                onClick={handleResetAll}
                className="vk-action-btn"
              >
                <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                <span>{t(locale, "ps.reset")}</span>
              </button>
            )}
          </div>

          {isCustomMode ? (
            <div
              className="flex flex-col gap-3 border-b pb-4"
              style={{ borderColor: "var(--vk-border-default)" }}
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="vk-ss-custom-name" className="vk-ui-label">
                  {t(locale, "ss.customNameLabel")}
                </label>
                <input
                  id="vk-ss-custom-name"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={t(locale, "ss.customNamePlaceholder")}
                  className="vk-ps-input font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="vk-ss-custom-desc" className="vk-ui-label">
                  {t(locale, "ss.customDescLabel")}
                </label>
                <textarea
                  id="vk-ss-custom-desc"
                  rows={2}
                  value={customDesc}
                  onChange={(e) => {
              customDescTouchedRef.current = true;
              setCustomDesc(e.target.value);
            }}
                  placeholder={t(locale, "ss.customDescPlaceholder")}
                  className="vk-ps-input"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="vk-ss-custom-body" className="vk-ui-label">
                  {t(locale, "ss.customBodyLabel")}
                </label>
                <textarea
                  id="vk-ss-custom-body"
                  rows={6}
                  value={customBody}
                  onChange={(e) => {
              customBodyTouchedRef.current = true;
              setCustomBody(e.target.value);
            }}
                  className="vk-ps-input font-mono"
                />
              </div>
            </div>
          ) : (
            activeSkill && (
              <VariableForm
                variables={activeSkill.variables}
                values={values}
                locale={locale}
                hasStyleDocs={false}
                flashedKey={flashedKey}
                onChange={handleFieldChange}
                onResetField={handleResetField}
                onOpenKbForField={() => {}}
                registerFieldRef={registerFieldRef}
              />
            )
          )}

          {/* Knowledge Mounting Slots */}
          <KnowledgeMountPanel
            slots={activeSkill?.knowledge_slots ?? []}
            allDocs={allDocs}
            mountedDocIds={mountedDocIds}
            locale={locale}
            onToggleDoc={handleToggleDoc}
            onNavigateDoc={onNavigateDoc}
          />

          {/* Optional Scripts Switches */}
          {!isCustomMode && activeSkill && (
            <div className="vk-ps-panel">
              <div className="flex items-center justify-between gap-2">
                <span className="vk-eyebrow flex items-center gap-1.5">
                  <Terminal size={12} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "ss.scripts")}</span>
                </span>
                <span className="vk-meta font-mono">
                  {t(locale, "ss.scriptsCount", {
                    enabled: enabledScriptIds.length,
                    total: activeSkill.optional_scripts.length,
                  })}
                </span>
              </div>

              {activeSkill.optional_scripts.length === 0 ? (
                <p className="vk-meta">{t(locale, "ss.noScripts")}</p>
              ) : (
                <div className="vk-ss-check-list">
                  {activeSkill.optional_scripts.map((script) => {
                    const checked = enabledScriptIds.includes(script.id);
                    return (
                      <div
                        key={script.id}
                        className="vk-ss-check-row"
                        data-checked={checked ? "true" : "false"}
                      >
                        <label className="vk-ss-check-label">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleScript(script.id)}
                          />
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className="vk-ui-label">{script.label}</span>
                            <span className="vk-ps-key">{script.path}</span>
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Saved Customization Configs (localStorage) */}
          {!isCustomMode && activeSkill && (
            <div className="vk-ps-panel">
              <div className="flex items-center justify-between gap-2">
                <span className="vk-eyebrow flex items-center gap-1.5">
                  <Bookmark size={12} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "ss.presets")}</span>
                </span>
                <span className="vk-meta font-mono">{savedConfigs.length}</span>
              </div>

              <div className="vk-ps-inline-form">
                <input
                  type="text"
                  value={configName}
                  onChange={(e) => setConfigName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSaveConfig();
                    }
                  }}
                  placeholder={t(locale, "ss.presetName")}
                  aria-label={t(locale, "ss.presetName")}
                  className="vk-ps-input"
                />
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  className="vk-action-btn shrink-0"
                >
                  <span>{t(locale, "ss.savePreset")}</span>
                </button>
              </div>

              {feedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className="vk-ps-status border px-3 py-2"
                  style={{
                    backgroundColor: "var(--vk-bg-surface)",
                    borderColor:
                      feedback.tone === "error"
                        ? "var(--vk-status-danger)"
                        : "var(--vk-border-default)",
                    color:
                      feedback.tone === "error"
                        ? "var(--vk-status-danger)"
                        : "var(--vk-status-success)",
                  }}
                >
                  {feedback.text}
                </div>
              )}

              {savedConfigs.length === 0 ? (
                <p className="vk-meta">{t(locale, "ss.noPresets")}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {savedConfigs.map((cfg) => {
                    const isConfirming = confirmDeleteId === cfg.id;
                    return (
                      <div key={cfg.id} className="vk-ps-variant">
                        <button
                          type="button"
                          onClick={() => handleApplyConfig(cfg)}
                          aria-label={t(locale, "ss.applyPreset", {
                            name: cfg.name,
                          })}
                        >
                          {cfg.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteConfig(cfg)}
                          aria-label={t(locale, "ss.deletePreset", {
                            name: cfg.name,
                          })}
                          style={
                            isConfirming
                              ? {
                                  color: "var(--vk-status-danger)",
                                  fontWeight: 700,
                                }
                              : undefined
                          }
                        >
                          {isConfirming ? (
                            <span>{t(locale, "ps.confirmDelete")}</span>
                          ) : (
                            <Trash2
                              size={12}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT PANE: Virtual Directory Tree, Linter, Preview & 3 Export Targets */}
        <section className="vk-ps-pane">
          <PackageInspector
            skillName={skillName}
            files={packageFiles}
            compiledSkillMd={compiledSkillMd}
            compiledBodyResult={compiledBodyResult}
            frontmatterHeader={frontmatterHeader}
            variables={activeSkill?.variables ?? []}
            lint={lintResult}
            loading={hasPendingAssets}
            failedAssets={failedAssets}
            onRetryAssets={handleRetryAssets}
            locale={locale}
            onFocusField={handleFocusField}
          />
        </section>
      </div>

      <SkillIngestDrawer
        open={ingestOpen}
        locale={locale}
        onClose={() => setIngestOpen(false)}
      />
    </div>
  );
}
