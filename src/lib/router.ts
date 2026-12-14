import { useCallback, useEffect, useState } from "react";
import type { VisualKitMode } from "../types/contract";

export type RouteTab = "overview" | "kb" | "recipes" | "tools";

export interface RouteState {
  tab: RouteTab;
  moduleKey?: string;
  topicId?: string;
  recipeId?: string;
  toolId?: string;
  sourceDocId?: string;
  sourceTab?: "recipes";
  promptId?: string;
  skillId?: string;
}

const VALID_TABS = new Set<RouteTab>(["overview", "kb", "recipes", "tools"]);

export function parseHashRoute(hash: string): RouteState {
  const cleaned = hash.replace(/^#\/?/, "");
  if (!cleaned) {
    return { tab: "overview" };
  }

  const [pathPart, queryPart] = cleaned.split("?");
  const segments = pathPart.split("/").filter(Boolean);
  const rawTab = segments[0] as RouteTab | undefined;
  const tab: RouteTab = rawTab && VALID_TABS.has(rawTab) ? rawTab : "overview";

  const params = new URLSearchParams(queryPart ?? "");

  if (tab === "kb") {
    const topicFromSegment = segments[1]
      ? decodeURIComponent(segments[1])
      : undefined;
    return {
      tab: "kb",
      topicId: params.get("topic") ?? topicFromSegment ?? undefined,
      moduleKey: params.get("module") ?? undefined,
    };
  }

  if (tab === "recipes") {
    const recipeFromSegment = segments[1]
      ? decodeURIComponent(segments[1])
      : undefined;
    return {
      tab: "recipes",
      recipeId: params.get("id") ?? recipeFromSegment ?? undefined,
    };
  }

  if (tab === "tools") {
    const toolFromSegment = segments[1]
      ? decodeURIComponent(segments[1])
      : undefined;
    const fromTab = params.get("fromTab");
    return {
      tab: "tools",
      toolId: params.get("tool") ?? toolFromSegment ?? undefined,
      sourceDocId: params.get("from") ?? undefined,
      sourceTab: fromTab === "recipes" ? "recipes" : undefined,
      recipeId: params.get("recipe") ?? undefined,
      promptId: params.get("prompt") ?? undefined,
      skillId: params.get("skill") ?? undefined,
    };
  }

  return { tab };
}

export function serializeHashRoute(route: RouteState): string {
  if (route.tab === "overview") {
    return "#/";
  }

  if (route.tab === "kb") {
    const params = new URLSearchParams();
    if (route.moduleKey) params.set("module", route.moduleKey);
    if (route.topicId) params.set("topic", route.topicId);
    const qs = params.toString();
    return qs ? `#/kb?${qs}` : "#/kb";
  }

  if (route.tab === "recipes") {
    return route.recipeId
      ? `#/recipes/${encodeURIComponent(route.recipeId)}`
      : "#/recipes";
  }

  if (route.tab === "tools") {
    if (!route.toolId) return "#/tools";
    const base = `#/tools/${encodeURIComponent(route.toolId)}`;
    const params = new URLSearchParams();
    if (route.sourceDocId) params.set("from", route.sourceDocId);
    if (route.sourceTab) params.set("fromTab", route.sourceTab);
    if (route.recipeId) params.set("recipe", route.recipeId);
    if (route.promptId) params.set("prompt", route.promptId);
    if (route.skillId) params.set("skill", route.skillId);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }

  return `#/${route.tab}`;
}

/**
 * Dual-mode lightweight router:
 * - `standalone`: synchronizes with `window.location.hash` (zero-backend static hosting friendly).
 * - `embedded`: strictly in-memory state, NEVER mutates host URL or `window.location.hash`.
 */
export function useVisualKitRouter(
  mode: VisualKitMode,
  activeTopic?: string,
): {
  route: RouteState;
  navigate: (next: RouteState) => void;
} {
  const [route, setRoute] = useState<RouteState>(() => {
    if (mode === "embedded") {
      return {
        tab: "kb",
        topicId: activeTopic,
      };
    }

    if (typeof window !== "undefined" && window.location.hash) {
      const parsed = parseHashRoute(window.location.hash);
      if (activeTopic && !parsed.topicId && parsed.tab === "kb") {
        return { ...parsed, topicId: activeTopic };
      }
      return parsed;
    }

    if (activeTopic) {
      return { tab: "kb", topicId: activeTopic };
    }

    return { tab: "overview" };
  });

  // React to host `activeTopic` prop updates (especially important in embedded mode)
  useEffect(() => {
    if (!activeTopic) return;
    setRoute((prev) => {
      if (prev.tab === "kb" && prev.topicId === activeTopic) {
        return prev;
      }
      return {
        tab: "kb",
        topicId: activeTopic,
      };
    });
  }, [activeTopic]);

  // Listen to browser hashchange ONLY in standalone mode
  useEffect(() => {
    if (mode !== "standalone" || typeof window === "undefined") {
      return;
    }

    const handleHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [mode]);

  const navigate = useCallback(
    (next: RouteState) => {
      setRoute(next);
      if (mode === "standalone" && typeof window !== "undefined") {
        const nextHash = serializeHashRoute(next);
        if (window.location.hash !== nextHash) {
          window.location.hash = nextHash;
        }
      }
    },
    [mode],
  );

  return { route, navigate };
}
