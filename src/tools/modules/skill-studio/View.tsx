import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Terminal,
  Trash2,
} from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import { getSkillList, loadContentText } from "@/core/content-loader";
import { useToolEnvironment } from "@/core/tool-environment";
import { t, tDynamic } from "@/i18n";
import { copyPlainText } from "@/lib/clipboard";
import { VariableForm } from "@tools/modules/prompt-studio/VariableForm";
import {
  sliceKnowledgeMarkdown,
  toReferenceFileName,
} from "@tools/shared/ai-compiler/kb-slicer";
import { lintSkillBuild } from "@tools/shared/ai-compiler/linter-token";
import {
  buildSkillZip,
  exportAsSystemPrompt,
  type SkillPackageFile,
} from "@tools/shared/ai-compiler/skill-packager";
import {
  compileTemplate,
  getDefaultValues,
  isValueModified,
  normalizeValue,
  stripFrontmatter,
  type TemplateValue,
  type TemplateValues,
} from "@tools/shared/ai-compiler/template-engine";
import type { ToolLaunchContext, ToolViewProps } from "@tools/types";
import type { ContentSkillItem } from "@/types/content";
import {
  countConfigsBySkill,
  deleteSkillConfig,
  listSkillConfigs,
  saveSkillConfig,
  type SkillSavedConfig,
} from "./configs";
import { KnowledgeMountPanel } from "./KnowledgeMountPanel";
import { PackageInspector } from "./PackageInspector";
import { SkillCatalog } from "./SkillCatalog";
import { SkillIngestDrawer } from "./SkillIngestDrawer";
import { SkillRail } from "./SkillRail";
import { SkillSourceHeader } from "./SkillSourceHeader";

const CUSTOM_MODE_ID = "__custom__";
const DEFAULT_CUSTOM_NAME = "custom-visual-skill";
const RAIL_COLLAPSED_STORAGE_KEY = "visual-kit:skill-studio:rail-collapsed";

type AssetEntry =
  | { status: "loading" }
  | { status: "ok"; text: string }
  | { status: "error"; message: string };

interface SkillDraft {
  values: TemplateValues;
  mountedDocIds: string[];
  enabledScriptIds: string[];
}

interface CustomComposerDraft {
  name: string;
  desc: string;
  body: string;
  descTouched: boolean;
  bodyTouched: boolean;
  mountedDocIds: string[];
}

function readRailCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(RAIL_COLLAPSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeRailCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RAIL_COLLAPSED_STORAGE_KEY,
      collapsed ? "1" : "0",
    );
  } catch {
    // Ignore storage errors in sandboxed/private hosts
  }
}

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

function createDefaultSkillDraft(
  skill: ContentSkillItem,
  sourceDocId?: string,
): SkillDraft {
  return {
    values: getDefaultValues(skill.variables),
    mountedDocIds: getDefaultMountedIds(skill, sourceDocId),
    enabledScriptIds: getDefaultEnabledScripts(skill),
  };
}

function sameIdSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  for (const item of a) {
    if (!setB.has(item)) return false;
  }
  return true;
}

function resolveInitialSkillId(
  skills: readonly ContentSkillItem[],
  context: ToolLaunchContext | undefined,
  mode: "full" | "embed",
): string | null {
  const candidate =
    context?.skillId?.trim() ||
    (mode === "full" && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("skill")?.trim()
      : undefined);

  if (candidate) {
    const lower = candidate.toLowerCase();
    if (lower === "custom" || lower === CUSTOM_MODE_ID) {
      return CUSTOM_MODE_ID;
    }
    const matched = skills.find(
      (s) => s.id.toLowerCase() === lower || s.name.toLowerCase() === lower,
    );
    if (matched) return matched.id;
  }

  // Deep-link from a knowledge note opens the workbench directly with the note pre-mounted
  if (context?.sourceDocId) {
    return skills[0]?.id ?? CUSTOM_MODE_ID;
  }

  return null;
}

export default function SkillStudioView({
  mode,
  context,
  onNavigateDoc,
}: ToolViewProps) {
  const { index, locale, assetBaseUrl, hostMode } = useToolEnvironment();
  const skills = useMemo(() => getSkillList(index), [index]);
  const allDocs = useMemo(() => index?.docs ?? [], [index]);

  const [selectedId, setSelectedId] = useState<string | null>(() =>
    resolveInitialSkillId(skills, context, mode),
  );
  const [configCounts, setConfigCounts] = useState<Record<string, number>>(() =>
    countConfigsBySkill(),
  );

  // Collapsible desktop sidebar preference (persisted) & narrow/embedded drawer state
  const [railCollapsed, setRailCollapsed] = useState<boolean>(() =>
    readRailCollapsed(),
  );
  const [railDrawerOpen, setRailDrawerOpen] = useState(false);

  // Session draft cache keyed by skillId (preserves unsaved edits across switches)
  const [draftBySkillId, setDraftBySkillId] = useState<
    Record<string, SkillDraft>
  >({});

  // Custom composer session draft (defaults follow active locale until user edits)
  const [customDraft, setCustomDraft] = useState<CustomComposerDraft>(() => ({
    name: DEFAULT_CUSTOM_NAME,
    desc: t(locale, "ss.customDefaultDesc"),
    body: t(locale, "ss.customDefaultBody"),
    descTouched: false,
    bodyTouched: false,
    mountedDocIds: context?.sourceDocId ? [context.sourceDocId] : [],
  }));

  useEffect(() => {
    setCustomDraft((prev) => {
      const nextDesc = prev.descTouched
        ? prev.desc
        : t(locale, "ss.customDefaultDesc");
      const nextBody = prev.bodyTouched
        ? prev.body
        : t(locale, "ss.customDefaultBody");
      if (nextDesc === prev.desc && nextBody === prev.body) return prev;
      return { ...prev, desc: nextDesc, body: nextBody };
    });
  }, [locale]);

  // React to deep-link context changes (skillId or sourceDocId)
  useEffect(() => {
    if (context?.skillId) {
      const lower = context.skillId.trim().toLowerCase();
      if (lower === "custom" || lower === CUSTOM_MODE_ID) {
        setSelectedId(CUSTOM_MODE_ID);
        return;
      }
      const matched = skills.find(
        (s) => s.id.toLowerCase() === lower || s.name.toLowerCase() === lower,
      );
      if (matched) {
        setSelectedId(matched.id);
        return;
      }
    }
    if (context?.sourceDocId) {
      setSelectedId((prev) => prev ?? skills[0]?.id ?? CUSTOM_MODE_ID);
    }
  }, [context?.skillId, context?.sourceDocId, skills]);

  const isCustomMode = selectedId === CUSTOM_MODE_ID;
  const activeSkill: ContentSkillItem | null = useMemo(() => {
    if (!selectedId || isCustomMode) return null;
    return skills.find((s) => s.id === selectedId) ?? null;
  }, [isCustomMode, selectedId, skills]);

  const isWorkbenchOpen = isCustomMode || activeSkill !== null;
  const activeTargetId = isCustomMode
    ? CUSTOM_MODE_ID
    : (activeSkill?.id ?? null);

  // Ordered switch list for Prev / Next stepping
  const switchOrder = useMemo(
    () => [...skills.map((s) => s.id), CUSTOM_MODE_ID],
    [skills],
  );
  const activeSwitchIndex = useMemo(
    () => (activeTargetId ? switchOrder.indexOf(activeTargetId) : -1),
    [activeTargetId, switchOrder],
  );

  // Active skill working state (from session draft cache or defaults)
  const activeSkillDraft = useMemo<SkillDraft | null>(() => {
    if (!activeSkill) return null;
    return (
      draftBySkillId[activeSkill.id] ??
      createDefaultSkillDraft(activeSkill, context?.sourceDocId)
    );
  }, [activeSkill, context?.sourceDocId, draftBySkillId]);

  const values: TemplateValues = isCustomMode
    ? {}
    : (activeSkillDraft?.values ?? {});
  const mountedDocIds: string[] = isCustomMode
    ? customDraft.mountedDocIds
    : (activeSkillDraft?.mountedDocIds ?? []);
  const enabledScriptIds: string[] = isCustomMode
    ? []
    : (activeSkillDraft?.enabledScriptIds ?? []);

  // Track which skills (including custom composer) have unsaved session edits
  const editedById = useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const skill of skills) {
      const draft = draftBySkillId[skill.id];
      if (!draft) continue;
      const varsEdited = skill.variables.some((v) =>
        isValueModified(draft.values[v.key], v),
      );
      const docsEdited = !sameIdSet(
        draft.mountedDocIds,
        getDefaultMountedIds(skill, context?.sourceDocId),
      );
      const scriptsEdited = !sameIdSet(
        draft.enabledScriptIds,
        getDefaultEnabledScripts(skill),
      );
      if (varsEdited || docsEdited || scriptsEdited) {
        map[skill.id] = true;
      }
    }

    const defaultCustomDocs = context?.sourceDocId ? [context.sourceDocId] : [];
    const customEdited =
      customDraft.name.trim() !== DEFAULT_CUSTOM_NAME ||
      (customDraft.descTouched &&
        customDraft.desc !== t(locale, "ss.customDefaultDesc")) ||
      (customDraft.bodyTouched &&
        customDraft.body !== t(locale, "ss.customDefaultBody")) ||
      !sameIdSet(customDraft.mountedDocIds, defaultCustomDocs);
    if (customEdited) {
      map[CUSTOM_MODE_ID] = true;
    }

    return map;
  }, [context?.sourceDocId, customDraft, draftBySkillId, locale, skills]);

  const isActiveEdited = activeTargetId
    ? Boolean(editedById[activeTargetId])
    : false;

  const [savedConfigs, setSavedConfigs] = useState<SkillSavedConfig[]>([]);
  const [configName, setConfigName] = useState("");

  // Load saved configs when switching active skill (drafts are preserved)
  useEffect(() => {
    if (!activeSkill) {
      setSavedConfigs([]);
      setConfigName("");
      return;
    }
    setSavedConfigs(listSkillConfigs(activeSkill.id));
    setConfigName("");
  }, [activeSkill]);

  // Loaded raw text assets keyed by `${assetBaseUrl}::${relPath}`
  const [assetEntries, setAssetEntries] = useState<Record<string, AssetEntry>>(
    {},
  );
  const [retryTick, setRetryTick] = useState(0);

  const [ingestOpen, setIngestOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<"params" | "preview">("params");
  const [mobilePackaging, setMobilePackaging] = useState(false);
  const [mobileCopiedSystem, setMobileCopiedSystem] = useState(false);
  const [flashedKey, setFlashedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "error";
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fieldRefs = useRef<Map<string, HTMLElement>>(new Map());
  const inFlightAssetsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);
  const formPaneRef = useRef<HTMLElement | null>(null);
  const workbenchMainRef = useRef<HTMLDivElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);
  const mobileCopyTimerRef = useRef<number | null>(null);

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
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (flashTimerRef.current !== null)
        window.clearTimeout(flashTimerRef.current);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      if (mobileCopyTimerRef.current !== null) {
        window.clearTimeout(mobileCopyTimerRef.current);
      }
    };
  }, []);

  const handleToggleRailCollapsed = useCallback(() => {
    setRailCollapsed((prev) => {
      const next = !prev;
      writeRailCollapsed(next);
      return next;
    });
  }, []);

  const handleSelectTarget = useCallback(
    (targetId: string) => {
      setSelectedId(targetId);
      setRailDrawerOpen(false);
      setMobileTab("params");
      setFeedback(null);
      setConfirmDeleteId(null);

      // Reset config pane scroll smoothly when switching skills
      if (formPaneRef.current && formPaneRef.current.scrollTop > 0) {
        formPaneRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (workbenchMainRef.current) {
        const rect = workbenchMainRef.current.getBoundingClientRect();
        if (rect.top < 0 && mode === "full" && typeof window !== "undefined") {
          workbenchMainRef.current.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }
    },
    [mode],
  );

  const handleBackToCatalog = useCallback(() => {
    setSelectedId(null);
    setRailDrawerOpen(false);
    setFeedback(null);
    setConfirmDeleteId(null);
    setConfigCounts(countConfigsBySkill());
  }, []);

  const handleStepTarget = useCallback(
    (delta: -1 | 1) => {
      if (switchOrder.length < 2 || activeSwitchIndex < 0) return;
      const nextIndex =
        (activeSwitchIndex + delta + switchOrder.length) % switchOrder.length;
      handleSelectTarget(switchOrder[nextIndex]);
    },
    [activeSwitchIndex, handleSelectTarget, switchOrder],
  );

  const docById = useMemo(
    () => new Map(allDocs.map((doc) => [doc.id, doc])),
    [allDocs],
  );

  // Collect all content-relative paths needed for current build
  const requiredPaths = useMemo(() => {
    if (!isWorkbenchOpen) return [];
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
  }, [activeSkill, docById, enabledScriptIds, isWorkbenchOpen, mountedDocIds]);

  // Fetch any missing required text assets via assetBaseUrl
  useEffect(() => {
    const missing = requiredPaths.filter((p) => {
      const key = assetCacheKey(p, assetBaseUrl);
      return !(key in assetEntries) && !inFlightAssetsRef.current.has(key);
    });
    if (missing.length === 0) {
      return;
    }

    for (const relPath of missing) {
      inFlightAssetsRef.current.add(assetCacheKey(relPath, assetBaseUrl));
    }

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
        } finally {
          inFlightAssetsRef.current.delete(key);
        }
      }),
    ).then((entries) => {
      if (!mountedRef.current) return;
      setAssetEntries((prev) => {
        const next = { ...prev };
        for (const [k, v] of entries) next[k] = v;
        return next;
      });
    });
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
        const safeName = customDraft.name.trim();
        const safeDesc = customDraft.desc.trim().replace(/\n+/g, " ");
        const fm = `---\nname: ${safeName}\ndescription: ${safeDesc}\n---`;
        const bodyResult = compileTemplate(customDraft.body, [], {});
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
      customDraft.body,
      customDraft.desc,
      customDraft.name,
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

  // Draft mutation helpers
  const updateActiveSkillDraft = useCallback(
    (updater: (current: SkillDraft) => SkillDraft) => {
      if (!activeSkill) return;
      setDraftBySkillId((prev) => {
        const current =
          prev[activeSkill.id] ??
          createDefaultSkillDraft(activeSkill, context?.sourceDocId);
        return {
          ...prev,
          [activeSkill.id]: updater(current),
        };
      });
    },
    [activeSkill, context?.sourceDocId],
  );

  const handleFieldChange = useCallback(
    (key: string, nextValue: TemplateValue) => {
      updateActiveSkillDraft((current) => ({
        ...current,
        values: { ...current.values, [key]: nextValue },
      }));
    },
    [updateActiveSkillDraft],
  );

  const handleResetField = useCallback(
    (key: string) => {
      if (!activeSkill) return;
      const defaults = getDefaultValues(activeSkill.variables);
      if (!(key in defaults)) return;
      updateActiveSkillDraft((current) => ({
        ...current,
        values: { ...current.values, [key]: defaults[key] },
      }));
    },
    [activeSkill, updateActiveSkillDraft],
  );

  const handleResetAll = useCallback(() => {
    if (isCustomMode) {
      setCustomDraft({
        name: DEFAULT_CUSTOM_NAME,
        desc: t(locale, "ss.customDefaultDesc"),
        body: t(locale, "ss.customDefaultBody"),
        descTouched: false,
        bodyTouched: false,
        mountedDocIds: context?.sourceDocId ? [context.sourceDocId] : [],
      });
      return;
    }
    if (!activeSkill) return;
    setDraftBySkillId((prev) => {
      if (!(activeSkill.id in prev)) return prev;
      const next = { ...prev };
      delete next[activeSkill.id];
      return next;
    });
  }, [activeSkill, context?.sourceDocId, isCustomMode, locale]);

  const handleToggleDoc = useCallback(
    (docId: string) => {
      if (isCustomMode) {
        setCustomDraft((prev) => ({
          ...prev,
          mountedDocIds: prev.mountedDocIds.includes(docId)
            ? prev.mountedDocIds.filter((id) => id !== docId)
            : [...prev.mountedDocIds, docId],
        }));
        return;
      }
      updateActiveSkillDraft((current) => ({
        ...current,
        mountedDocIds: current.mountedDocIds.includes(docId)
          ? current.mountedDocIds.filter((id) => id !== docId)
          : [...current.mountedDocIds, docId],
      }));
    },
    [isCustomMode, updateActiveSkillDraft],
  );

  const handleToggleScript = useCallback(
    (scriptId: string) => {
      updateActiveSkillDraft((current) => ({
        ...current,
        enabledScriptIds: current.enabledScriptIds.includes(scriptId)
          ? current.enabledScriptIds.filter((id) => id !== scriptId)
          : [...current.enabledScriptIds, scriptId],
      }));
    },
    [updateActiveSkillDraft],
  );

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
    setConfigCounts(countConfigsBySkill());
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
      setDraftBySkillId((prev) => ({
        ...prev,
        [activeSkill.id]: {
          values: hydrated,
          mountedDocIds: [...cfg.mountedDocIds],
          enabledScriptIds: [...cfg.enabledScriptIds],
        },
      }));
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
      setConfigCounts(countConfigsBySkill());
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
    setMobileTab("params");
    window.requestAnimationFrame(() => {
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
    });
  }, []);

  const mobileExportBlocked =
    hasPendingAssets || failedAssets.length > 0 || packageFiles.length === 0;
  const totalLintIssues = lintResult.errors.length + lintResult.warnings.length;

  const handleMobileDownloadZip = useCallback(async () => {
    if (mobileExportBlocked || mobilePackaging) return;
    setMobilePackaging(true);
    try {
      const filename = `${skillName || "custom-skill"}.zip`;
      const blob = await buildSkillZip(skillName, packageFiles);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showFeedback(t(locale, "ss.zipDownloaded", { filename }), "ok");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      showFeedback(t(locale, "ss.zipFailed", { message }), "error");
    } finally {
      setMobilePackaging(false);
    }
  }, [locale, mobileExportBlocked, mobilePackaging, packageFiles, showFeedback, skillName]);

  const handleMobileCopySystemPrompt = useCallback(async () => {
    if (mobileExportBlocked || !compiledSkillMd) return;
    const mountedRefs = packageFiles.filter((f) =>
      f.path.startsWith("references/"),
    );
    const output = exportAsSystemPrompt(compiledSkillMd, mountedRefs);
    if (await copyPlainText(output)) {
      setMobileCopiedSystem(true);
      if (mobileCopyTimerRef.current !== null) {
        window.clearTimeout(mobileCopyTimerRef.current);
      }
      mobileCopyTimerRef.current = window.setTimeout(() => {
        setMobileCopiedSystem(false);
        mobileCopyTimerRef.current = null;
      }, 2200);
    } else {
      showFeedback(t(locale, "ps.copyFailed"), "error");
    }
  }, [compiledSkillMd, locale, mobileExportBlocked, packageFiles, showFeedback]);

  const activeStatusLabel = activeSkill
    ? tDynamic(
        locale,
        `ps.status.${activeSkill.status}`,
        activeSkill.status.toUpperCase(),
      )
    : null;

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

      {/* VIEW 1: Skill Catalog Directory (Default) */}
      {!isWorkbenchOpen || !activeTargetId ? (
        <SkillCatalog
          skills={skills}
          configCounts={configCounts}
          mode={mode}
          locale={locale}
          onSelectSkill={handleSelectTarget}
          onOpenCustomComposer={() => handleSelectTarget(CUSTOM_MODE_ID)}
          onOpenIngest={() => setIngestOpen(true)}
        />
      ) : (
        /* VIEW 2: Skill Customization Workbench (Adaptive 3-Column Rail / Narrow Drawer) */
        <div
          className="vk-ps-wb-shell"
          data-rail-collapsed={railCollapsed ? "true" : "false"}
        >
          {/* Wide-Container Collapsible Sidebar Rail (>= 1120px & non-embed) */}
          {!railCollapsed && mode !== "embed" && (
            <aside className="vk-ps-rail-aside">
              <SkillRail
                skills={skills}
                activeId={activeTargetId}
                customModeId={CUSTOM_MODE_ID}
                editedById={editedById}
                locale={locale}
                variant="sidebar"
                onSelect={handleSelectTarget}
                onBackToCatalog={handleBackToCatalog}
                onOpenIngest={() => setIngestOpen(true)}
                onCollapse={handleToggleRailCollapsed}
              />
            </aside>
          )}

          {/* Main Workbench Column */}
          <div ref={workbenchMainRef} className="vk-ps-wb-main">
            {/* Streamlined Top Bar */}
            <nav
              className="vk-ps-wb-bar"
              aria-label={t(locale, "ss.workbench.switcherLabel")}
            >
              <div className="vk-ps-wb-bar-left">
                {/* Wide-container sidebar toggle button */}
                {mode !== "embed" && (
                  <button
                    type="button"
                    onClick={handleToggleRailCollapsed}
                    className="vk-ps-rail-icon-btn vk-ps-rail-toggle-desktop shrink-0"
                    aria-label={
                      railCollapsed
                        ? t(locale, "ss.rail.expand")
                        : t(locale, "ss.rail.collapse")
                    }
                    title={
                      railCollapsed
                        ? t(locale, "ss.rail.expand")
                        : t(locale, "ss.rail.collapse")
                    }
                  >
                    {railCollapsed ? (
                      <PanelLeftOpen
                        size={15}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    ) : (
                      <PanelLeftClose
                        size={15}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )}

                {/* Narrow / embedded container drawer trigger */}
                <button
                  type="button"
                  onClick={() => setRailDrawerOpen(true)}
                  className="vk-action-btn vk-ps-rail-toggle-drawer shrink-0"
                  aria-haspopup="dialog"
                  aria-expanded={railDrawerOpen}
                  aria-label={t(locale, "ss.rail.switchButton", {
                    count: skills.length,
                  })}
                >
                  <PanelLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span className="vk-ps-wb-btn-label-desktop">
                    {t(locale, "ss.rail.switchButton", {
                      count: skills.length,
                    })}
                  </span>
                </button>

                {/* Primary Back to Catalog Exit */}
                <button
                  type="button"
                  onClick={handleBackToCatalog}
                  className="vk-action-btn shrink-0"
                  aria-label={t(locale, "ss.workbench.backToCatalog")}
                >
                  <ArrowLeft size={14} strokeWidth={1.6} aria-hidden="true" />
                  <span className="vk-ps-wb-btn-label-desktop">
                    {t(locale, "ss.workbench.backToCatalog")}
                  </span>
                </button>

                {/* Mobile Single-Line Truncated Title */}
                <span
                  className="vk-ps-wb-mobile-title"
                  title={isCustomMode ? t(locale, "ss.customTitle") : activeSkill?.title}
                >
                  {isCustomMode
                    ? t(locale, "ss.customTitle")
                    : (activeSkill?.title ?? skillName)}
                </span>

                <span
                  aria-hidden="true"
                  className="vk-nav-divider vk-ps-wb-bar-divider"
                />

                {/* Active Skill Identity & Compact Meta Badges */}
                {isCustomMode ? (
                  <div className="vk-ps-wb-bar-meta flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="vk-ps-badge-strong">
                      {t(locale, "ss.customComposer")}
                    </span>
                    <span className="vk-ps-key font-mono normal-case">
                      {skillName}
                    </span>
                  </div>
                ) : (
                  activeSkill && (
                    <div className="vk-ps-wb-bar-meta flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="vk-ps-key font-bold">
                        {activeSkill.id}
                      </span>
                      <span className="vk-ss-wb-slug font-mono normal-case">
                        {activeSkill.name}
                      </span>
                      <span className="vk-ps-badge font-mono">
                        {t(locale, "ss.version", {
                          version: activeSkill.version,
                        })}
                      </span>
                      {activeStatusLabel && (
                        <span
                          className={
                            activeSkill.status === "verified"
                              ? "vk-ps-badge-strong"
                              : "vk-ps-badge"
                          }
                        >
                          {activeStatusLabel}
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>

              <div className="vk-ps-wb-bar-right">
                {/* Prev / Next quick step arrows */}
                {switchOrder.length > 1 && (
                  <div className="vk-ps-step-group">
                    <button
                      type="button"
                      onClick={() => handleStepTarget(-1)}
                      className="vk-ps-step-btn"
                      aria-label={t(locale, "ss.rail.prev")}
                      title={t(locale, "ss.rail.prev")}
                    >
                      <ChevronLeft
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepTarget(1)}
                      className="vk-ps-step-btn"
                      aria-label={t(locale, "ss.rail.next")}
                      title={t(locale, "ss.rail.next")}
                    >
                      <ChevronRight
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIngestOpen(true)}
                  className="vk-action-btn shrink-0"
                >
                  <FilePlus2 size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>{t(locale, "ss.workbench.ingestShort")}</span>
                </button>
              </div>
            </nav>

            {/* Skill Source Header (or Custom Composer Banner) */}
            {isCustomMode ? (
              <section className="vk-ps-meta">
                <div className="flex flex-col gap-2">
                  <span className="vk-eyebrow">
                    {t(locale, "ss.customComposer")}
                  </span>
                  <h2 className="vk-title-lg">{t(locale, "ss.customTitle")}</h2>
                  <p className="vk-deck">{t(locale, "ss.customDesc")}</p>
                </div>
              </section>
            ) : (
              activeSkill && (
                <SkillSourceHeader skill={activeSkill} locale={locale} />
              )
            )}

            {/* Mobile / Narrow Segmented Configure / Package Switcher */}
            <div
              role="tablist"
              aria-label={t(locale, "ss.tab.configure")}
              className="vk-ps-mobile-tabs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "params"}
                onClick={() => setMobileTab("params")}
                className="vk-ps-mobile-tab"
              >
                <span>{t(locale, "ss.tab.configure")}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "preview"}
                onClick={() => setMobileTab("preview")}
                className="vk-ps-mobile-tab"
              >
                <span>{t(locale, "ss.tab.package")}</span>
                <span className="vk-ps-mobile-tab-badge">
                  {lintResult.totalFiles}
                  {totalLintIssues > 0 ? ` · !${totalLintIssues}` : " · ✓"}
                </span>
              </button>
            </div>

            {/* Two-Column Workbench Grid */}
            <div className="vk-ps-grid" data-mobile-tab={mobileTab}>
              {/* LEFT PANE: Variables / Custom Editor, Knowledge Mounting, Scripts, Configs */}
              <section
                ref={formPaneRef}
                className="vk-ps-pane vk-ps-pane-form flex flex-col gap-3"
              >
                <div className="vk-ps-pane-head">
                  <div className="flex items-baseline gap-2.5">
                    <h3 className="vk-eyebrow">
                      {isCustomMode
                        ? t(locale, "ss.customComposer")
                        : t(locale, "ps.params")}
                    </h3>
                    {!isCustomMode && activeSkill && (
                      <span className="vk-meta font-mono tabular-nums">
                        {t(locale, "ps.slots", {
                          count: activeSkill.variables.length,
                        })}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleResetAll}
                    disabled={!isActiveEdited}
                    className="vk-action-btn"
                  >
                    <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "ps.reset")}</span>
                  </button>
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
                        value={customDraft.name}
                        onChange={(e) =>
                          setCustomDraft((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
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
                        value={customDraft.desc}
                        onChange={(e) =>
                          setCustomDraft((prev) => ({
                            ...prev,
                            desc: e.target.value,
                            descTouched: true,
                          }))
                        }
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
                        value={customDraft.body}
                        onChange={(e) =>
                          setCustomDraft((prev) => ({
                            ...prev,
                            body: e.target.value,
                            bodyTouched: true,
                          }))
                        }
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
                        <Terminal
                          size={12}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>{t(locale, "ss.scripts")}</span>
                      </span>
                      <span className="vk-meta font-mono tabular-nums">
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
                                  <span className="vk-ui-label">
                                    {script.label}
                                  </span>
                                  <span className="vk-ps-key">
                                    {script.path}
                                  </span>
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
                        <Bookmark
                          size={12}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>{t(locale, "ss.presets")}</span>
                      </span>
                      <span className="vk-meta font-mono tabular-nums">
                        {savedConfigs.length}
                      </span>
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
              <section className="vk-ps-pane vk-ps-pane-preview">
                <PackageInspector
                  skillKey={activeTargetId}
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

            {/* Mobile Sticky Bottom Primary Action Bar (Safe-Area Aware) */}
            <div className="vk-ps-mobile-action-bar">
              <button
                type="button"
                onClick={handleMobileDownloadZip}
                disabled={mobileExportBlocked || mobilePackaging}
                className="vk-ps-primary flex-1"
              >
                <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {mobilePackaging
                    ? t(locale, "ss.downloading")
                    : t(locale, "ss.action.zipShort")}
                </span>
              </button>

              <button
                type="button"
                onClick={handleMobileCopySystemPrompt}
                disabled={mobileExportBlocked || !compiledSkillMd}
                className="vk-action-btn shrink-0"
              >
                {mobileCopiedSystem ? (
                  <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy size={14} strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>
                  {mobileCopiedSystem
                    ? t(locale, "ps.copied")
                    : t(locale, "ss.action.systemShort")}
                </span>
              </button>
            </div>
          </div>

          {/* Narrow / Embedded Slide-Over Switcher Drawer (contained in .vk-root in embedded mode) */}
          <DialogShell
            open={railDrawerOpen}
            ariaLabel={t(locale, "ss.rail.drawerTitle")}
            variant="drawer"
            side="left"
            embedded={hostMode === "embedded"}
            onClose={() => setRailDrawerOpen(false)}
          >
            <div className="vk-ps-rail-drawer">
              <SkillRail
                skills={skills}
                activeId={activeTargetId}
                customModeId={CUSTOM_MODE_ID}
                editedById={editedById}
                locale={locale}
                variant="drawer"
                onSelect={handleSelectTarget}
                onBackToCatalog={handleBackToCatalog}
                onOpenIngest={() => {
                  setRailDrawerOpen(false);
                  setIngestOpen(true);
                }}
                onCloseDrawer={() => setRailDrawerOpen(false)}
              />
            </div>
          </DialogShell>
        </div>
      )}

      <SkillIngestDrawer
        open={ingestOpen}
        locale={locale}
        onClose={() => setIngestOpen(false)}
      />
    </div>
  );
}
