import { useMemo } from "react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import {
  cameraWbLinearGain,
  clamp,
  KELVIN_MAX,
  KELVIN_MIN,
  kelvinToCssRgb,
} from "./wb-optics";

interface KelvinSpectrumBarProps {
  locale: Locale;
  cameraKelvin: number;
  cameraTint: number;
  lightAKelvin: number;
  lightAStrength: number;
  lightBKelvin: number;
  lightBStrength: number;
}

const SPECTRUM_STOPS = [2000, 2700, 3500, 4500, 5500, 6800, 8200, 10000];
const AXIS_TICKS = [2000, 3500, 5500, 7500, 10000];

function kelvinToPercent(k: number): number {
  return (
    ((clamp(k, KELVIN_MIN, KELVIN_MAX) - KELVIN_MIN) /
      (KELVIN_MAX - KELVIN_MIN)) *
    100
  );
}

export function KelvinSpectrumBar({
  locale,
  cameraKelvin,
  cameraTint,
  lightAKelvin,
  lightAStrength,
  lightBKelvin,
  lightBStrength,
}: KelvinSpectrumBarProps) {
  const gradientCss = useMemo(() => {
    const stops = SPECTRUM_STOPS.map(
      (k) => `${kelvinToCssRgb(k, 0)} ${kelvinToPercent(k).toFixed(1)}%`,
    ).join(", ");
    return `linear-gradient(90deg, ${stops})`;
  }, []);

  const wbGain = useMemo(
    () => cameraWbLinearGain(cameraKelvin, cameraTint),
    [cameraKelvin, cameraTint],
  );

  const posWB = kelvinToPercent(cameraKelvin);
  const posA = kelvinToPercent(lightAKelvin);
  const posB = kelvinToPercent(lightBKelvin);

  const showA = lightAStrength > 0;
  const showB = lightBStrength > 0;

  return (
    <div className="vk-wbs-spectrum">
      <div className="vk-wbs-spectrum-head">
        <span className="vk-eyebrow vk-wbs-spectrum-eyebrow">
          {t(locale, "wbs.spectrum.title")}
        </span>
        <span className="vk-wbs-spectrum-wb font-mono">
          {Math.round(cameraKelvin)}K ·{" "}
          {cameraTint > 0
            ? `+${Math.round(cameraTint)}`
            : Math.round(cameraTint)}
        </span>
      </div>

      {/* Physical 2000K -> 10000K Kelvin Bar with Vertical Anchor Pins */}
      <div className="vk-wbs-spectrum-track-wrap">
        <div
          className="vk-wbs-spectrum-bar"
          style={{ backgroundImage: gradientCss }}
          role="img"
          aria-label={t(locale, "wbs.spectrum.aria", {
            wb: Math.round(cameraKelvin),
            a: Math.round(lightAKelvin),
            b: Math.round(lightBKelvin),
          })}
        />

        {showA && (
          <div
            className="vk-wbs-pin vk-wbs-pin-a"
            style={{ left: `${posA}%` }}
            title={`Light A: ${Math.round(lightAKelvin)}K`}
          >
            <span className="vk-wbs-pin-tag font-mono">A</span>
            <span className="vk-wbs-pin-stem" />
          </div>
        )}

        {showB && (
          <div
            className="vk-wbs-pin vk-wbs-pin-b"
            style={{ left: `${posB}%` }}
            title={`Light B: ${Math.round(lightBKelvin)}K`}
          >
            <span className="vk-wbs-pin-tag font-mono">B</span>
            <span className="vk-wbs-pin-stem" />
          </div>
        )}

        <div
          className="vk-wbs-pin vk-wbs-pin-wb"
          style={{ left: `${posWB}%` }}
          title={`Camera WB: ${Math.round(cameraKelvin)}K`}
        >
          <span className="vk-wbs-pin-stem" />
          <span className="vk-wbs-pin-tag font-mono">WB</span>
        </div>
      </div>

      <div className="vk-wbs-spectrum-ticks font-mono" aria-hidden="true">
        {AXIS_TICKS.map((tick) => (
          <span key={tick}>{tick / 1000}K</span>
        ))}
      </div>

      {/* Camera WB RGB Channel Compensation Gain */}
      <div className="vk-wbs-gain-row">
        <span className="vk-wbs-gain-label">
          {t(locale, "wbs.spectrum.rgbGain")}
        </span>
        <span className="vk-wbs-gain-vals font-mono">
          <span>R {wbGain[0].toFixed(2)}</span>
          <span className="vk-wbs-gain-dot" aria-hidden="true">
            ·
          </span>
          <span>G {wbGain[1].toFixed(2)}</span>
          <span className="vk-wbs-gain-dot" aria-hidden="true">
            ·
          </span>
          <span>B {wbGain[2].toFixed(2)}</span>
        </span>
      </div>
    </div>
  );
}
