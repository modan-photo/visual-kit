export type VisualKitMode = "standalone" | "embedded";
export type VisualKitTheme = "light" | "dark";

export interface VisualKitProps {
  mode?: VisualKitMode;
  theme?: VisualKitTheme;
  assetBaseUrl?: string;
  activeTopic?: string;
  onTopicChange?: (topicId: string) => void;
  onApplyPreset?: (preset: Record<string, unknown>) => void;
}
