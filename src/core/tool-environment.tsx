import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/config/modules";
import type { ContentIndex } from "@/types/content";
import type { VisualKitMode, VisualKitTheme } from "@/types/contract";

/**
 * Runtime environment shared with tool views without widening the
 * `ToolViewProps` contract: loaded content index, locale, asset base URL,
 * host mode and resolved theme.
 */
export interface ToolEnvironment {
  index: ContentIndex | null;
  locale: Locale;
  assetBaseUrl?: string;
  hostMode: VisualKitMode;
  theme: VisualKitTheme;
}

const DEFAULT_ENVIRONMENT: ToolEnvironment = {
  index: null,
  locale: "en",
  hostMode: "standalone",
  theme: "light",
};

const ToolEnvironmentContext =
  createContext<ToolEnvironment>(DEFAULT_ENVIRONMENT);

export function ToolEnvironmentProvider({
  value,
  children,
}: {
  value: ToolEnvironment;
  children: ReactNode;
}) {
  return (
    <ToolEnvironmentContext.Provider value={value}>
      {children}
    </ToolEnvironmentContext.Provider>
  );
}

export function useToolEnvironment(): ToolEnvironment {
  return useContext(ToolEnvironmentContext);
}
