import { BRAND_CONFIG, type Locale } from "../config/modules";
import type { VisualKitMode } from "../types/contract";

export interface BrandMarkProps {
  mode: VisualKitMode;
  locale?: Locale;
  compact?: boolean;
  isHomeActive?: boolean;
  onClick: () => void;
}

/**
 * Compact monochrome viewfinder brand mark for Modan Visual
 * (used in embedded utility bar and narrow mobile screens).
 */
export function BrandMark({
  mode,
  locale = "zh",
  compact = false,
  isHomeActive = false,
  onClick,
}: BrandMarkProps) {
  const isEmbedded = mode === "embedded";
  const useShortLabel = isEmbedded || compact;
  const actionHint = isEmbedded
    ? locale === "en"
      ? BRAND_CONFIG.embeddedTooltipEn
      : BRAND_CONFIG.embeddedTooltipZh
    : locale === "en"
      ? BRAND_CONFIG.tooltipEn
      : BRAND_CONFIG.tooltipZh;
  const accessibleLabel = `${BRAND_CONFIG.label} — ${actionHint}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      aria-current={isHomeActive ? "page" : undefined}
      className="vk-brand-mark"
    >
      <svg
        width={15}
        height={15}
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="vk-brand-mark-icon"
      >
        <path
          d="M2 5.5V2H5.5M10.5 2H14V5.5M14 10.5V14H10.5M5.5 14H2V10.5"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <circle cx="8" cy="8" r="2.2" fill="var(--vk-accent-signal)" />
      </svg>

      <span className="whitespace-nowrap">
        {useShortLabel ? BRAND_CONFIG.shortLabel : BRAND_CONFIG.masthead}
      </span>
    </button>
  );
}
