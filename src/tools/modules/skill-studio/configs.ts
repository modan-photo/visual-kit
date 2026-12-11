/**
 * Saved customization presets for skill-studio, persisted in localStorage
 * grouped by skill `id`.
 */

import type { TemplateValues } from "@tools/shared/ai-compiler/template-engine";

export interface SkillSavedConfig {
  id: string;
  name: string;
  values: TemplateValues;
  mountedDocIds: string[];
  enabledScriptIds: string[];
  savedAt: string;
}

type ConfigStore = Record<string, SkillSavedConfig[]>;

export const SKILL_CONFIG_STORAGE_KEY = "visual-kit:skill-studio:configs";

function getStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isSavedConfig(value: unknown): value is SkillSavedConfig {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.values === "object" &&
    v.values !== null &&
    Array.isArray(v.mountedDocIds) &&
    Array.isArray(v.enabledScriptIds)
  );
}

function readStore(): ConfigStore {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const parsed: unknown = JSON.parse(
      storage.getItem(SKILL_CONFIG_STORAGE_KEY) ?? "{}",
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const store: ConfigStore = {};
    for (const [skillId, list] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (Array.isArray(list)) store[skillId] = list.filter(isSavedConfig);
    }
    return store;
  } catch {
    return {};
  }
}

function writeStore(store: ConfigStore): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(SKILL_CONFIG_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function listSkillConfigs(skillId: string): SkillSavedConfig[] {
  return readStore()[skillId] ?? [];
}

/** Returns a map of `skillId -> saved config count` for catalog cards. */
export function countConfigsBySkill(): Record<string, number> {
  const store = readStore();
  const counts: Record<string, number> = {};
  for (const [skillId, list] of Object.entries(store)) {
    if (list.length > 0) {
      counts[skillId] = list.length;
    }
  }
  return counts;
}

export interface SkillConfigMutationResult {
  configs: SkillSavedConfig[];
  persisted: boolean;
}

export function saveSkillConfig(
  skillId: string,
  name: string,
  payload: Pick<
    SkillSavedConfig,
    "values" | "mountedDocIds" | "enabledScriptIds"
  >,
): SkillConfigMutationResult {
  const store = readStore();
  const list = store[skillId] ?? [];
  const trimmed = name.trim();
  const item: SkillSavedConfig = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    values: JSON.parse(JSON.stringify(payload.values)) as TemplateValues,
    mountedDocIds: [...payload.mountedDocIds],
    enabledScriptIds: [...payload.enabledScriptIds],
    savedAt: new Date().toISOString(),
  };
  const existingIdx = list.findIndex((entry) => entry.name === trimmed);
  const next =
    existingIdx >= 0
      ? list.map((entry, idx) =>
          idx === existingIdx ? { ...item, id: entry.id } : entry,
        )
      : [...list, item];
  store[skillId] = next;
  const persisted = writeStore(store);
  return { configs: persisted ? next : list, persisted };
}

export function deleteSkillConfig(
  skillId: string,
  configId: string,
): SkillConfigMutationResult {
  const store = readStore();
  const prev = store[skillId] ?? [];
  const next = prev.filter((entry) => entry.id !== configId);
  if (next.length) {
    store[skillId] = next;
  } else {
    delete store[skillId];
  }
  const persisted = writeStore(store);
  return { configs: persisted ? next : prev, persisted };
}
