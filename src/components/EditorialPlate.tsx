import { SlidersHorizontal, Wrench } from "lucide-react";
import { resolveMarkdownImageSrc } from "../lib/paths";
import type { ContentDocItem } from "../types/content";

interface EditorialPlateProps {
  doc: ContentDocItem;
  assetBaseUrl?: string;
  aspectClass?: string;
  hasLinkedTools?: boolean;
  hasLinkedRecipes?: boolean;
  roundedCard?: boolean;
}

/**
 * Broadsheet visual plate for editorial cards:
 * - Renders actual reference image when present on the doc;
 * - Renders neutral-gray proofing palette strip when `dominant_palette` exists;
 * - Otherwise renders a clean print-style geometric editorial illustration using
 *   strictly the 3 allowed illustration colors (#000000, #ffc500, #64d5ff).
 * - Overlays a 24px circular Signal Yellow indicator badge when tools or recipes link.
 */
export function EditorialPlate({
  doc,
  assetBaseUrl,
  aspectClass = "aspect-[16/10]",
  hasLinkedTools = false,
  hasLinkedRecipes = false,
  roundedCard = false,
}: EditorialPlateProps) {
  const firstRefImage = doc.reference_images?.[0];
  const resolvedImageUrl = firstRefImage
    ? resolveMarkdownImageSrc(firstRefImage, doc.path, assetBaseUrl)
    : null;
  const showBadge = hasLinkedTools || hasLinkedRecipes;

  const wrapperClass = roundedCard
    ? "vk-feature-media relative w-full overflow-hidden"
    : "relative w-full overflow-hidden";

  return (
    <div className={wrapperClass}>
      {resolvedImageUrl ? (
        <div className={`vk-proof-frame ${aspectClass} w-full p-0`}>
          <img
            src={resolvedImageUrl}
            alt={doc.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
      ) : doc.dominant_palette.length > 0 ? (
        <div
          className={`vk-proof-frame ${aspectClass} flex w-full flex-col justify-between`}
        >
          <div className="grid flex-1 grid-cols-5">
            {doc.dominant_palette.slice(0, 5).map((hex, i) => (
              <span
                key={`${doc.id}-swatch-${i}`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-white">
            <span>{doc.id}</span>
            <span>PROOFING 18% GRAY</span>
          </div>
        </div>
      ) : (
        <div
          className={`${aspectClass} flex w-full items-center justify-center border`}
          style={{
            backgroundColor: "var(--vk-bg-featured)",
            borderColor: "var(--vk-border-default)",
          }}
        >
          <ModuleGeometricIllustration moduleKey={doc.module} docId={doc.id} />
        </div>
      )}

      {showBadge && (
        <span
          className="vk-tool-badge absolute right-2.5 bottom-2.5"
          title={
            hasLinkedTools
              ? "关联交互工具 / Linked Tool"
              : "关联调色配方 / Linked Recipe"
          }
          aria-label={hasLinkedTools ? "Linked tool" : "Linked recipe"}
        >
          {hasLinkedTools ? (
            <Wrench size={12} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <SlidersHorizontal
              size={12}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
        </span>
      )}
    </div>
  );
}

/**
 * Print-editorial flat geometric SVG diagrams adhering strictly to DESIGN.md:
 * Only #000000 (currentColor ink), #ffc500 (Signal Yellow), and #64d5ff (Desk Blue).
 */
function ModuleGeometricIllustration({
  moduleKey,
  docId,
}: {
  moduleKey: string;
  docId: string;
}) {
  if (moduleKey === "01-theory-foundation") {
    return (
      <svg
        viewBox="0 0 320 180"
        className="h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <line
          x1="28"
          y1="146"
          x2="292"
          y2="146"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <line
          x1="48"
          y1="26"
          x2="48"
          y2="156"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <circle cx="118" cy="94" r="36" fill="var(--vk-accent-signal)" />
        <circle
          cx="166"
          cy="94"
          r="36"
          fill="var(--vk-accent-illustration)"
          fillOpacity="0.65"
        />
        <circle
          cx="118"
          cy="94"
          r="36"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <circle
          cx="166"
          cy="94"
          r="36"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <path
          d="M64 134 C 115 134, 155 48, 256 42"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.75"
        />
        <rect
          x="228"
          y="34"
          width="48"
          height="16"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <text
          x="252"
          y="46"
          textAnchor="middle"
          fill="var(--vk-text-primary)"
          fontSize="9"
          fontFamily="var(--vk-font-mono)"
        >
          {docId}
        </text>
      </svg>
    );
  }

  if (moduleKey === "02-aesthetics-style-dna") {
    return (
      <svg
        viewBox="0 0 320 180"
        className="h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="36"
          y="30"
          width="248"
          height="120"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="52"
          y="46"
          width="54"
          height="88"
          fill="var(--vk-text-primary)"
        />
        <rect
          x="114"
          y="46"
          width="54"
          height="88"
          fill="var(--vk-accent-signal)"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <rect
          x="176"
          y="46"
          width="42"
          height="88"
          fill="var(--vk-accent-illustration)"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <line
          x1="230"
          y1="52"
          x2="270"
          y2="52"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <line
          x1="230"
          y1="72"
          x2="270"
          y2="72"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <line
          x1="230"
          y1="92"
          x2="262"
          y2="92"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.25"
        />
        <text
          x="230"
          y="132"
          fill="var(--vk-text-primary)"
          fontSize="9"
          fontFamily="var(--vk-font-mono)"
        >
          {docId}
        </text>
      </svg>
    );
  }

  if (moduleKey === "04-troubleshooting-sop") {
    return (
      <svg
        viewBox="0 0 320 180"
        className="h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="34"
          y="64"
          width="68"
          height="42"
          fill="var(--vk-accent-signal)"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <line
          x1="102"
          y1="85"
          x2="136"
          y2="85"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <polygon
          points="168,48 202,85 168,122 134,85"
          fill="var(--vk-accent-illustration)"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <line
          x1="202"
          y1="85"
          x2="228"
          y2="85"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="228"
          y="50"
          width="58"
          height="28"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <rect
          x="228"
          y="94"
          width="58"
          height="28"
          stroke="var(--vk-text-primary)"
          strokeWidth="1.5"
        />
        <text
          x="68"
          y="89"
          textAnchor="middle"
          fill="#000000"
          fontSize="9"
          fontFamily="var(--vk-font-mono)"
        >
          SOP
        </text>
        <text
          x="257"
          y="144"
          textAnchor="middle"
          fill="var(--vk-text-primary)"
          fontSize="9"
          fontFamily="var(--vk-font-mono)"
        >
          {docId}
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 180"
      className="h-full w-full"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="42"
        y="30"
        width="236"
        height="120"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.5"
      />
      <line
        x1="42"
        y1="90"
        x2="278"
        y2="90"
        stroke="var(--vk-text-primary)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <line
        x1="160"
        y1="30"
        x2="160"
        y2="150"
        stroke="var(--vk-text-primary)"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
      <circle
        cx="160"
        cy="90"
        r="34"
        fill="var(--vk-accent-signal)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.5"
      />
      <circle
        cx="160"
        cy="90"
        r="14"
        fill="var(--vk-accent-illustration)"
        stroke="var(--vk-text-primary)"
        strokeWidth="1.25"
      />
      <text
        x="52"
        y="46"
        fill="var(--vk-text-primary)"
        fontSize="9"
        fontFamily="var(--vk-font-mono)"
      >
        {docId}
      </text>
    </svg>
  );
}
