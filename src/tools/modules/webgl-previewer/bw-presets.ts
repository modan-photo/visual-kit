/**
 * B&W Channel Mixer Presets & Weight Normalization
 *
 * Pure TypeScript, zero React dependencies.
 * Classic optical B&W photography color filter simulations (Red, Orange, Yellow, Green)
 * plus Rec.709 neutral luminance baseline.
 */

import type { MessageKey } from "@/i18n/messages";
import type { BwMixerWeights } from "@tools/shared/renderer/grading-renderer";

export type BwFilterPresetId =
  | "standard"
  | "red"
  | "orange"
  | "yellow"
  | "green";

export interface BwMixerState {
  /** -50 ~ +150 (%) */
  red: number;
  /** -50 ~ +150 (%) */
  green: number;
  /** -50 ~ +150 (%) */
  blue: number;
  /** When true, normalizes weights to sum to 1.0 so overall exposure stays stable. */
  autoNormalize: boolean;
}

export interface BwFilterPreset {
  id: BwFilterPresetId;
  labelKey: MessageKey;
  descKey: MessageKey;
  red: number;
  green: number;
  blue: number;
}

export const BW_FILTER_PRESETS: readonly BwFilterPreset[] = [
  {
    id: "standard",
    labelKey: "wp.bw.preset.standard",
    descKey: "wp.bw.preset.standardDesc",
    red: 21,
    green: 72,
    blue: 7,
  },
  {
    id: "red",
    labelKey: "wp.bw.preset.red",
    descKey: "wp.bw.preset.redDesc",
    red: 80,
    green: 30,
    blue: -10,
  },
  {
    id: "orange",
    labelKey: "wp.bw.preset.orange",
    descKey: "wp.bw.preset.orangeDesc",
    red: 55,
    green: 45,
    blue: 0,
  },
  {
    id: "yellow",
    labelKey: "wp.bw.preset.yellow",
    descKey: "wp.bw.preset.yellowDesc",
    red: 40,
    green: 55,
    blue: 5,
  },
  {
    id: "green",
    labelKey: "wp.bw.preset.green",
    descKey: "wp.bw.preset.greenDesc",
    red: 10,
    green: 85,
    blue: 5,
  },
] as const;

export const DEFAULT_BW_MIXER: BwMixerState = {
  red: 21,
  green: 72,
  blue: 7,
  autoNormalize: true,
};

/**
 * Resolves percentage weights (-50..150) into shader vec3 weights.
 * When `autoNormalize` is enabled and sum > 5%, scales weights so R+G+B = 1.0.
 */
export function resolveBwWeights(state: BwMixerState): BwMixerWeights {
  const r = state.red / 100;
  const g = state.green / 100;
  const b = state.blue / 100;

  if (!state.autoNormalize) {
    return { red: r, green: g, blue: b };
  }

  const sum = r + g + b;
  if (Math.abs(sum) < 0.05) {
    return { red: 0.2126, green: 0.7152, blue: 0.0722 };
  }
  const inv = 1 / sum;
  return {
    red: r * inv,
    green: g * inv,
    blue: b * inv,
  };
}

export function matchBwPresetId(state: BwMixerState): BwFilterPresetId | null {
  for (const preset of BW_FILTER_PRESETS) {
    if (
      preset.red === state.red &&
      preset.green === state.green &&
      preset.blue === state.blue
    ) {
      return preset.id;
    }
  }
  return null;
}
