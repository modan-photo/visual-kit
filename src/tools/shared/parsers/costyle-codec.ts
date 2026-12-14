/**
 * Capture One (.costyle / .copreset) Bidirectional Codec
 * Pure TypeScript, browser-native DOMParser, zero React dependencies.
 *
 * Handles Capture One dimension normalization and sign inversion:
 * - Contrast: C1 [-50..+50] <-> Unified [-100..+100]
 * - HighlightRecovery: C1 [0..100] (positive = recover) <-> Unified highlights [-100..0] (negated)
 * - Curves: C1 normalized [0.0..1.0] "x,y;x,y" <-> Unified [0..255]
 * - Vignetting: C1 [-3..+3] EV <-> Unified [-100..+100]
 */

import {
  clamp,
  createNeutralPreset,
  HSL_COLOR_KEYS,
  isLinearCurve,
  roundTo,
  sanitizeCurvePoints,
  type CurvePoint,
  type PresetParseResult,
  type PresetWarningCode,
  type UnifiedPreset,
} from "./types";

const IGNORED_COSTYLE_KEYS = new Set([
  "Name",
  "Description",
  "ICCProfile",
  "FilmCurve",
  "ColorBalanceMode",
]);

function parseNum(value: string | undefined): number | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses Capture One curve string like `0,0;0.25,0.22;0.5,0.5;0.75,0.78;1,1`
 * into 0..255 UnifiedPreset CurvePoints.
 */
function parseCostyleCurve(raw: string): CurvePoint[] | null {
  const segments = raw
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length < 2) return null;

  const points: CurvePoint[] = [];
  for (const seg of segments) {
    const pair = seg.split(/[,\s]+/).filter(Boolean);
    if (pair.length < 2) continue;
    const x = Number(pair[0]);
    const y = Number(pair[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    // Detect normalized 0..1 vs 0..255
    const scale = x <= 1.001 && y <= 1.001 ? 255 : 1;
    points.push([Math.round(x * scale), Math.round(y * scale)]);
  }
  return points.length >= 2 ? points : null;
}

function serializeCostyleCurve(points: CurvePoint[]): string {
  return points
    .map(([x, y]) => {
      const nx = roundTo(clamp(x / 255, 0, 1), 4);
      const ny = roundTo(clamp(y / 255, 0, 1), 4);
      return `${nx},${ny}`;
    })
    .join(";");
}

function parseWheelPair(
  raw: string | undefined,
): { hue: number; saturation: number; luminance?: number } | null {
  if (!raw) return null;
  const parts = raw
    .split(/[,;\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
  if (parts.length < 2) return null;
  // Capture One stores ColorBalance as `angle(0..360), amount(0..100 or 0..1)` [, lightness]
  const hue = ((parts[0] % 360) + 360) % 360;
  const sat = parts[1] <= 1 ? parts[1] * 100 : parts[1];
  const lum = parts.length >= 3 ? parts[2] : undefined;
  return {
    hue: Math.round(clamp(hue, 0, 360)),
    saturation: Math.round(clamp(sat, 0, 100)),
    luminance:
      lum !== undefined ? Math.round(clamp(lum, -100, 100)) : undefined,
  };
}

/**
 * Parses Capture One `.costyle` / `.copreset` XML into `UnifiedPreset`.
 */
export function parseCostyle(
  xmlText: string,
  fallbackName?: string,
): PresetParseResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");

  const parserError = doc.getElementsByTagName("parsererror")[0];
  if (parserError) {
    throw new Error(
      `Invalid .costyle XML: ${parserError.textContent?.slice(0, 140) || "parse error"}`,
    );
  }

  const entries = new Map<string, string>();
  const elements = Array.from(doc.getElementsByTagName("E"));
  for (const el of elements) {
    const key = el.getAttribute("K")?.trim();
    const val = el.getAttribute("V");
    if (key && val !== null) {
      entries.set(key, val);
    }
  }

  const styleName =
    entries.get("Name") ||
    fallbackName?.replace(/\.[^.]+$/, "") ||
    "Imported Capture One Style";

  const preset = createNeutralPreset({
    id: styleName
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .toUpperCase()
      .slice(0, 32),
    name: styleName,
    description: entries.get("Description") || "",
  });

  const warnings: PresetWarningCode[] = [];
  const consumed = new Set<string>();
  let mappedCount = 0;

  const takeNum = (keys: string[]): number | null => {
    for (const key of keys) {
      if (entries.has(key)) {
        consumed.add(key);
        const val = parseNum(entries.get(key));
        if (val !== null) {
          mappedCount += 1;
          return val;
        }
      }
    }
    return null;
  };

  // Exposure: 1:1 EV (-5..5)
  const exp = takeNum(["Exposure"]);
  if (exp !== null) preset.light.exposure = roundTo(clamp(exp, -5, 5), 2);

  // Contrast: C1 [-50..50] -> Unified [-100..100]
  const contrast = takeNum(["Contrast"]);
  if (contrast !== null) {
    preset.light.contrast = Math.round(clamp(contrast * 2, -100, 100));
  }

  // HighlightRecovery: C1 [0..100] positive = recover highlights -> Unified [-100..0] (sign inverted)
  const hiRec = takeNum(["HighlightRecovery"]);
  if (hiRec !== null) {
    preset.light.highlights = Math.round(clamp(-hiRec, -100, 100));
  }

  // ShadowRecovery: C1 [0..100] -> Unified [0..100]
  const shRec = takeNum(["ShadowRecovery"]);
  if (shRec !== null) {
    preset.light.shadows = Math.round(clamp(shRec, -100, 100));
  }

  // WhiteRecovery / BlackRecovery
  const wRec = takeNum(["WhiteRecovery", "Whites"]);
  if (wRec !== null) {
    preset.light.whites = Math.round(clamp(wRec, -100, 100));
  }
  const bRec = takeNum(["BlackRecovery", "Blacks"]);
  if (bRec !== null) {
    preset.light.blacks = Math.round(clamp(bRec, -100, 100));
  }

  // Brightness (C1 [-50..50]) maps mildly to parametric lights when present
  const brightness = takeNum(["Brightness"]);
  if (brightness !== null) {
    preset.light.tone_curve.parametric.lights = Math.round(
      clamp(brightness * 2, -100, 100),
    );
  }

  // Curves (0.0..1.0 -> 0..255)
  let curveClamped = false;
  const parseAndAssignCurve = (
    keys: string[],
    assign: (pts: CurvePoint[]) => void,
  ) => {
    for (const key of keys) {
      if (entries.has(key)) {
        consumed.add(key);
        const pts = parseCostyleCurve(entries.get(key) ?? "");
        if (pts) {
          const clean = sanitizeCurvePoints(pts);
          assign(clean.points);
          if (clean.clamped) curveClamped = true;
          mappedCount += 1;
          return;
        }
      }
    }
  };

  parseAndAssignCurve(["GradationCurve", "LumaCurve", "RGBCurve"], (pts) => {
    preset.light.tone_curve.point_rgb = pts;
  });
  parseAndAssignCurve(["GradationCurveRed", "RedCurve"], (pts) => {
    preset.light.tone_curve.point_red = pts;
  });
  parseAndAssignCurve(["GradationCurveGreen", "GreenCurve"], (pts) => {
    preset.light.tone_curve.point_green = pts;
  });
  parseAndAssignCurve(["GradationCurveBlue", "BlueCurve"], (pts) => {
    preset.light.tone_curve.point_blue = pts;
  });
  if (curveClamped) warnings.push("malformed_curve_clamped");

  // White Balance
  const wbTemp = takeNum([
    "WhiteBalanceTemperature",
    "WhiteBalanceKelvin",
    "Temperature",
  ]);
  if (wbTemp !== null) {
    preset.color.white_balance.mode = "custom";
    if (Math.abs(wbTemp) > 150) {
      const relative = ((wbTemp - 5500) / 3500) * 100;
      preset.color.white_balance.temperature = Math.round(
        clamp(relative, -100, 100),
      );
      warnings.push("absolute_kelvin_converted");
    } else {
      preset.color.white_balance.temperature = Math.round(
        clamp(wbTemp, -100, 100),
      );
    }
  }

  const wbTint = takeNum(["WhiteBalanceTint", "Tint"]);
  if (wbTint !== null) {
    preset.color.white_balance.mode = "custom";
    preset.color.white_balance.tint = Math.round(clamp(wbTint, -100, 100));
  }

  // Saturation / Vibrance
  const sat = takeNum(["Saturation"]);
  if (sat !== null) preset.color.saturation = Math.round(clamp(sat, -100, 100));

  const vib = takeNum(["Vibrance"]);
  if (vib !== null) preset.color.vibrance = Math.round(clamp(vib, -100, 100));

  // HSL (optional Modan/C1 ColorEditor keys)
  for (const key of HSL_COLOR_KEYS) {
    const cap = key.charAt(0).toUpperCase() + key.slice(1);
    const h = takeNum([`ColorEditor${cap}Hue`, `HSL${cap}Hue`]);
    const s = takeNum([`ColorEditor${cap}Saturation`, `HSL${cap}Saturation`]);
    const l = takeNum([`ColorEditor${cap}Lightness`, `HSL${cap}Luminance`]);
    if (h !== null) preset.color.hsl[key].hue = Math.round(clamp(h, -100, 100));
    if (s !== null)
      preset.color.hsl[key].saturation = Math.round(clamp(s, -100, 100));
    if (l !== null)
      preset.color.hsl[key].luminance = Math.round(clamp(l, -100, 100));
  }

  // Color Balance (3-way)
  const readWheel = (
    compactKey: string,
    prefix: string,
    target: UnifiedPreset["color"]["color_grading"]["shadows"],
  ) => {
    if (entries.has(compactKey)) {
      consumed.add(compactKey);
      const parsed = parseWheelPair(entries.get(compactKey));
      if (parsed) {
        target.hue = parsed.hue;
        target.saturation = parsed.saturation;
        if (parsed.luminance !== undefined) target.luminance = parsed.luminance;
        mappedCount += 1;
      }
    }
    const h = takeNum([`${prefix}Hue`]);
    const s = takeNum([`${prefix}Saturation`]);
    const l = takeNum([`${prefix}Lightness`, `${prefix}Luminance`]);
    if (h !== null) target.hue = Math.round(clamp(h, 0, 360));
    if (s !== null) target.saturation = Math.round(clamp(s, 0, 100));
    if (l !== null) target.luminance = Math.round(clamp(l, -100, 100));
  };

  readWheel(
    "ColorBalanceShadows",
    "ColorBalanceShadow",
    preset.color.color_grading.shadows,
  );
  readWheel(
    "ColorBalanceMidtones",
    "ColorBalanceMidtone",
    preset.color.color_grading.midtones,
  );
  readWheel(
    "ColorBalanceHighlights",
    "ColorBalanceHighlight",
    preset.color.color_grading.highlights,
  );

  // Clarity & Dehaze
  const clarity = takeNum(["Clarity", "ClarityAmount"]);
  if (clarity !== null)
    preset.effects.clarity = Math.round(clamp(clarity, -100, 100));

  const structure = takeNum(["Structure"]);
  if (structure !== null)
    preset.effects.texture = Math.round(clamp(structure, -100, 100));

  const dehaze = takeNum(["Dehaze", "DehazeAmount"]);
  if (dehaze !== null)
    preset.effects.dehaze = Math.round(clamp(dehaze, -100, 100));

  // Vignetting: C1 [-3..3] EV <-> Unified [-100..100]
  const vig = takeNum(["Vignetting", "VignettingAmount"]);
  if (vig !== null) {
    const normalized = Math.abs(vig) <= 3.01 ? (vig / 3) * 100 : vig;
    preset.effects.vignette.amount = Math.round(clamp(normalized, -100, 100));
  }

  // Film Grain
  const grainImpact = takeNum(["FilmGrainImpact", "GrainAmount"]);
  if (grainImpact !== null)
    preset.effects.grain.amount = Math.round(clamp(grainImpact, 0, 100));
  const grainGran = takeNum(["FilmGrainGranularity", "GrainSize"]);
  if (grainGran !== null)
    preset.effects.grain.size = Math.round(clamp(grainGran, 0, 100));

  // Detail
  const sharpAmt = takeNum(["SharpeningAmount"]);
  if (sharpAmt !== null) {
    // C1 SharpeningAmount can be 0..1000; map sensibly to 0..150
    preset.detail.sharpening.amount = Math.round(
      clamp(sharpAmt > 150 ? sharpAmt / 4 : sharpAmt, 0, 150),
    );
  }
  const sharpRad = takeNum(["SharpeningRadius"]);
  if (sharpRad !== null)
    preset.detail.sharpening.radius = roundTo(clamp(sharpRad, 0.5, 3.0), 2);
  const nrLum = takeNum(["NoiseReductionLuminance"]);
  if (nrLum !== null)
    preset.detail.noise_reduction.luminance = Math.round(clamp(nrLum, 0, 100));
  const nrCol = takeNum(["NoiseReductionColor"]);
  if (nrCol !== null)
    preset.detail.noise_reduction.color = Math.round(clamp(nrCol, 0, 100));

  // Unmapped diagnostics
  const unmappedFields: string[] = [];
  for (const key of entries.keys()) {
    if (!consumed.has(key) && !IGNORED_COSTYLE_KEYS.has(key)) {
      unmappedFields.push(key);
    }
  }
  if (unmappedFields.length > 0) {
    warnings.push("has_unmapped_fields");
  }

  return {
    preset,
    sourceFormat: "costyle",
    warnings,
    unmappedFields,
    mappedCount,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Serializes a `UnifiedPreset` into a Capture One `.costyle` XML file.
 */
export function serializeCostyle(preset: UnifiedPreset): string {
  const { light, color, detail, effects } = preset;
  const rows: Array<[string, string]> = [];

  rows.push(["Name", preset.meta.name || preset.meta.id]);
  if (preset.meta.description) {
    rows.push(["Description", preset.meta.description]);
  }

  // Exposure & Tone (with C1 dimension & sign conversions)
  rows.push(["Exposure", roundTo(light.exposure, 2).toFixed(2)]);
  rows.push([
    "Contrast",
    String(roundTo(clamp(light.contrast / 2, -50, 50), 1)),
  ]);
  rows.push([
    "HighlightRecovery",
    String(Math.round(clamp(-light.highlights, -100, 100))),
  ]);
  rows.push([
    "ShadowRecovery",
    String(Math.round(clamp(light.shadows, -100, 100))),
  ]);
  rows.push([
    "WhiteRecovery",
    String(Math.round(clamp(light.whites, -100, 100))),
  ]);
  rows.push([
    "BlackRecovery",
    String(Math.round(clamp(light.blacks, -100, 100))),
  ]);

  if (light.tone_curve.parametric.lights !== 0) {
    rows.push([
      "Brightness",
      String(
        roundTo(clamp(light.tone_curve.parametric.lights / 2, -50, 50), 1),
      ),
    ]);
  }

  // Curves (0..255 -> 0.0..1.0)
  rows.push([
    "GradationCurve",
    serializeCostyleCurve(
      sanitizeCurvePoints(light.tone_curve.point_rgb).points,
    ),
  ]);
  if (
    light.tone_curve.point_red &&
    !isLinearCurve(light.tone_curve.point_red)
  ) {
    rows.push([
      "GradationCurveRed",
      serializeCostyleCurve(
        sanitizeCurvePoints(light.tone_curve.point_red).points,
      ),
    ]);
  }
  if (
    light.tone_curve.point_green &&
    !isLinearCurve(light.tone_curve.point_green)
  ) {
    rows.push([
      "GradationCurveGreen",
      serializeCostyleCurve(
        sanitizeCurvePoints(light.tone_curve.point_green).points,
      ),
    ]);
  }
  if (
    light.tone_curve.point_blue &&
    !isLinearCurve(light.tone_curve.point_blue)
  ) {
    rows.push([
      "GradationCurveBlue",
      serializeCostyleCurve(
        sanitizeCurvePoints(light.tone_curve.point_blue).points,
      ),
    ]);
  }

  // White Balance & Color
  if (
    color.white_balance.temperature !== 0 ||
    color.white_balance.tint !== 0 ||
    color.white_balance.mode === "custom"
  ) {
    rows.push([
      "WhiteBalanceTemperature",
      String(Math.round(color.white_balance.temperature)),
    ]);
    rows.push([
      "WhiteBalanceTint",
      String(Math.round(color.white_balance.tint)),
    ]);
  }

  rows.push(["Vibrance", String(Math.round(color.vibrance))]);
  rows.push(["Saturation", String(Math.round(color.saturation))]);

  // 8-channel HSL (only emit non-zero channels to keep .costyle clean)
  for (const key of HSL_COLOR_KEYS) {
    const ch = color.hsl[key];
    const cap = key.charAt(0).toUpperCase() + key.slice(1);
    if (ch.hue !== 0)
      rows.push([`ColorEditor${cap}Hue`, String(Math.round(ch.hue))]);
    if (ch.saturation !== 0) {
      rows.push([
        `ColorEditor${cap}Saturation`,
        String(Math.round(ch.saturation)),
      ]);
    }
    if (ch.luminance !== 0) {
      rows.push([
        `ColorEditor${cap}Lightness`,
        String(Math.round(ch.luminance)),
      ]);
    }
  }

  // 3-Way Color Balance
  const cg = color.color_grading;
  rows.push([
    "ColorBalanceShadows",
    `${Math.round(cg.shadows.hue)},${Math.round(cg.shadows.saturation)},${Math.round(cg.shadows.luminance)}`,
  ]);
  rows.push([
    "ColorBalanceMidtones",
    `${Math.round(cg.midtones.hue)},${Math.round(cg.midtones.saturation)},${Math.round(cg.midtones.luminance)}`,
  ]);
  rows.push([
    "ColorBalanceHighlights",
    `${Math.round(cg.highlights.hue)},${Math.round(cg.highlights.saturation)},${Math.round(cg.highlights.luminance)}`,
  ]);

  // Effects & Detail
  rows.push(["Clarity", String(Math.round(effects.clarity))]);
  rows.push(["Structure", String(Math.round(effects.texture))]);
  rows.push(["Dehaze", String(Math.round(effects.dehaze))]);
  rows.push([
    "Vignetting",
    roundTo(clamp((effects.vignette.amount / 100) * 3, -3, 3), 2).toFixed(2),
  ]);
  rows.push(["FilmGrainImpact", String(Math.round(effects.grain.amount))]);
  rows.push(["FilmGrainGranularity", String(Math.round(effects.grain.size))]);

  rows.push(["SharpeningAmount", String(Math.round(detail.sharpening.amount))]);
  rows.push(["SharpeningRadius", detail.sharpening.radius.toFixed(1)]);
  rows.push([
    "NoiseReductionLuminance",
    String(Math.round(detail.noise_reduction.luminance)),
  ]);
  rows.push([
    "NoiseReductionColor",
    String(Math.round(detail.noise_reduction.color)),
  ]);

  const body = rows
    .map(([k, v]) => `  <E K="${escapeXml(k)}" V="${escapeXml(v)}" />`)
    .join("\n");

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<SL Engine="1300">`,
    body,
    `</SL>`,
  ].join("\n");
}
