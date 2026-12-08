import { BRAND_CONFIG } from "../config/modules";
import type { VisualKitMode } from "../types/contract";

export interface BrandMarkProps {
  mode: VisualKitMode;
  isHomeActive?: boolean;
  onClick: () => void;
}

/**
 * Minimalist gallery-style brand mark for Modan Visual.
 * - Strictly single-row horizontal lockup (viewfinder icon left + serif wordmark right)
 * - Standalone (>= 640px): 15px fine-line viewfinder mark + EB Garamond wordmark ("Modan Visual")
 * - Embedded / narrow screens (< 640px): automatically collapses to viewfinder mark + "MV" monogram
 * - Strictly honors DESIGN.md: weight 400, zero shadow, zero background block, restrained cyan-teal hover
 */
export function BrandMark({
  mode,
  isHomeActive = false,
  onClick,
}: BrandMarkProps) {
  const isEmbedded = mode === "embedded";
  const actionHint = isEmbedded
    ? BRAND_CONFIG.embeddedTooltip
    : BRAND_CONFIG.tooltip;
  const accessibleLabel = `${BRAND_CONFIG.label} — ${actionHint}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      aria-current={isHomeActive ? "page" : undefined}
      className="vk-brand-mark inline-flex shrink-0 flex-row flex-nowrap items-center gap-2 whitespace-nowrap"
      style={{
        display: "inline-flex",
        flexDirection: "row",
        flexWrap: "nowrap",
        alignItems: "center",
        whiteSpace: "nowrap",
      }}
    >
      <svg
        width={15}
        height={15}
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="vk-brand-mark-icon shrink-0"
      >
        <path
          d="M2 5.5V2H5.5M10.5 2H14V5.5M14 10.5V14H10.5M5.5 14H2V10.5"
          stroke="currentColor"
          strokeWidth={1.25}
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <circle
          cx="8"
          cy="8"
          r="2.1"
          stroke="currentColor"
          strokeWidth={1.25}
        />
      </svg>

      {isEmbedded ? (
        <span
          aria-hidden="true"
          className="vk-brand-mark-text whitespace-nowrap"
        >
          {BRAND_CONFIG.shortLabel}
        </span>
      ) : (
        <>
          <span className="vk-brand-mark-text hidden whitespace-nowrap sm:inline">
            {BRAND_CONFIG.label}
          </span>
          <span
            className="vk-brand-mark-text whitespace-nowrap sm:hidden"
            aria-hidden="true"
          >
            {BRAND_CONFIG.shortLabel}
          </span>
        </>
      )}
    </button>
  );
}
