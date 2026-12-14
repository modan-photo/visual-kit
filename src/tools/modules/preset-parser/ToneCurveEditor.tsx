import { useCallback, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import {
  clamp,
  sanitizeCurvePoints,
  type CurvePoint,
  type UnifiedPreset,
} from "@tools/shared/parsers";
import { buildCurveLut1D } from "@tools/shared/renderer/curve-lut";

export type CurveChannel = "rgb" | "red" | "green" | "blue";

interface ToneCurveEditorProps {
  locale: Locale;
  toneCurve: UnifiedPreset["light"]["tone_curve"];
  onChangePoints: (channel: CurveChannel, points: CurvePoint[]) => void;
}

const CHANNEL_STROKE: Record<CurveChannel, string> = {
  rgb: "var(--vk-text-primary)",
  red: "#c93b36",
  green: "#2f855a",
  blue: "#2b6cb0",
};

const VIEW_SIZE = 256;

export function ToneCurveEditor({
  locale,
  toneCurve,
  onChangePoints,
}: ToneCurveEditorProps) {
  const [channel, setChannel] = useState<CurveChannel>("rgb");
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const activePoints = useMemo<CurvePoint[]>(() => {
    const raw =
      channel === "rgb"
        ? toneCurve.point_rgb
        : channel === "red"
          ? toneCurve.point_red
          : channel === "green"
            ? toneCurve.point_green
            : toneCurve.point_blue;
    return sanitizeCurvePoints(raw).points;
  }, [channel, toneCurve]);

  const polylinePoints = useMemo(() => {
    const lut = buildCurveLut1D(activePoints);
    const coords: string[] = [];
    for (let x = 0; x < 256; x += 2) {
      coords.push(`${x},${255 - lut[x]}`);
    }
    coords.push(`255,${255 - lut[255]}`);
    return coords.join(" ");
  }, [activePoints]);

  const clientToCurve = useCallback(
    (clientX: number, clientY: number): CurvePoint => {
      const svg = svgRef.current;
      if (!svg) return [128, 128];
      const rect = svg.getBoundingClientRect();
      const nx = clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      const ny = clamp((clientY - rect.top) / Math.max(rect.height, 1), 0, 1);
      return [Math.round(nx * 255), Math.round((1 - ny) * 255)];
    },
    [],
  );

  const handleSvgPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const [cx, cy] = clientToCurve(e.clientX, e.clientY);

      // Hit-test existing control points first
      let nearestIdx = -1;
      let nearestDist = 18;
      activePoints.forEach(([px, py], idx) => {
        const dist = Math.hypot(px - cx, py - cy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = idx;
        }
      });

      if (nearestIdx !== -1) {
        setDraggingIdx(nearestIdx);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }

      // Add a new control point (limit to 10 points)
      if (activePoints.length >= 10) return;
      const next = sanitizeCurvePoints([...activePoints, [cx, cy]]).points;
      const insertedIdx = next.findIndex(([px]) => px === cx);
      onChangePoints(channel, next);
      if (insertedIdx !== -1) {
        setDraggingIdx(insertedIdx);
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    },
    [activePoints, channel, clientToCurve, onChangePoints],
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (draggingIdx === null) return;
      const [cx, cy] = clientToCurve(e.clientX, e.clientY);
      const next = activePoints.map((pt) => [...pt] as CurvePoint);
      const isFirst = draggingIdx === 0;
      const isLast = draggingIdx === next.length - 1;

      const minX = isFirst ? 0 : next[draggingIdx - 1][0] + 2;
      const maxX = isLast ? 255 : next[draggingIdx + 1][0] - 2;
      const nextX = isFirst ? 0 : isLast ? 255 : clamp(cx, minX, maxX);

      next[draggingIdx] = [Math.round(nextX), Math.round(clamp(cy, 0, 255))];
      onChangePoints(channel, next);
    },
    [activePoints, channel, clientToCurve, draggingIdx, onChangePoints],
  );

  const handleSvgPointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (draggingIdx !== null) {
        setDraggingIdx(null);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }
    },
    [draggingIdx],
  );

  const handleRemovePoint = useCallback(
    (idx: number) => {
      if (idx <= 0 || idx >= activePoints.length - 1) return;
      const next = activePoints.filter((_, i) => i !== idx);
      onChangePoints(channel, next);
    },
    [activePoints, channel, onChangePoints],
  );

  const handleResetChannel = useCallback(() => {
    onChangePoints(channel, [
      [0, 0],
      [255, 255],
    ]);
  }, [channel, onChangePoints]);

  return (
    <div className="vk-sd-curve-wrap">
      <div className="vk-sd-curve-bar">
        <div
          className="vk-sd-curve-tabs"
          role="tablist"
          aria-label={t(locale, "sd.curve.channelLabel")}
        >
          {(["rgb", "red", "green", "blue"] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              role="tab"
              aria-selected={channel === ch}
              data-active={channel === ch ? "true" : "false"}
              className="vk-sd-chip"
              onClick={() => setChannel(ch)}
            >
              <span
                className="vk-sd-dot"
                style={{ backgroundColor: CHANNEL_STROKE[ch] }}
                aria-hidden="true"
              />
              <span>{ch.toUpperCase()}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="vk-sd-mini-btn"
          onClick={handleResetChannel}
          title={t(locale, "sd.curve.reset")}
        >
          <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
          <span>{t(locale, "sd.curve.reset")}</span>
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
        className="vk-sd-curve-svg"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
        role="application"
        aria-label={t(locale, "sd.curve.ariaLabel")}
      >
        {/* 4x4 grid lines */}
        {[64, 128, 192].map((pos) => (
          <g key={pos}>
            <line
              x1={pos}
              y1={0}
              x2={pos}
              y2={256}
              stroke="var(--vk-border-default)"
              strokeWidth="1"
            />
            <line
              x1={0}
              y1={pos}
              x2={256}
              y2={pos}
              stroke="var(--vk-border-default)"
              strokeWidth="1"
            />
          </g>
        ))}

        {/* Identity diagonal */}
        <line
          x1={0}
          y1={255}
          x2={255}
          y2={0}
          stroke="var(--vk-border-default)"
          strokeDasharray="3 3"
          strokeWidth="1"
        />

        {/* Interpolated curve */}
        <polyline
          fill="none"
          stroke={CHANNEL_STROKE[channel]}
          strokeWidth="2"
          points={polylinePoints}
        />

        {/* Draggable control points */}
        {activePoints.map(([px, py], idx) => (
          <circle
            key={`${idx}-${px}`}
            cx={px}
            cy={255 - py}
            r={draggingIdx === idx ? 6 : 4.5}
            fill="var(--vk-bg-base)"
            stroke={CHANNEL_STROKE[channel]}
            strokeWidth="2"
            onDoubleClick={(ev) => {
              ev.stopPropagation();
              handleRemovePoint(idx);
            }}
          />
        ))}
      </svg>

      <p className="vk-sd-curve-hint">{t(locale, "sd.curve.hint")}</p>
    </div>
  );
}
