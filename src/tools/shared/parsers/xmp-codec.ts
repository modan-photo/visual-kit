/**
 * Lightroom / Adobe Camera Raw (.xmp) Bidirectional Codec
 * Pure TypeScript, browser-native DOMParser, zero React dependencies.
 */

import {
  clamp,
  createNeutralPreset,
  HSL_COLOR_KEYS,
  isLinearCurve,
  roundTo,
  sanitizeCurvePoints,
  type CurvePoint,
  type HslColorKey,
  type PresetParseResult,
  type PresetWarningCode,
  type UnifiedPreset,
} from "./types";

const CRS_NS = "http://ns.adobe.com/camera-raw-settings/1.0/";

const IGNORED_META_KEYS = new Set([
  "Version",
  "ProcessVersion",
  "HasSettings",
  "HasCrop",
  "AlreadyApplied",
  "PresetType",
  "Cluster",
  "UUID",
  "SupportsAmount",
  "SupportsAmount2",
  "SupportsColor",
  "SupportsMonochrome",
  "SupportsHighDynamicRange",
  "SupportsNormalDynamicRange",
  "SupportsSceneReferred",
  "SupportsOutputReferred",
  "RequiresRGBTables",
  "CameraModelRestriction",
  "Copyright",
  "ContactInfo",
  "ToneCurveName2012",
  "ToneCurveName",
  "ToneCurvePV2012",
  "ToneCurvePV2012Red",
  "ToneCurvePV2012Green",
  "ToneCurvePV2012Blue",
  "ConvertToGrayscale",
  "AutoTone",
  "Name",
  "ShortName",
  "SortName",
  "Group",
  "Description",
  "Look",
  "CameraProfile",
  "CameraProfileDigest",
  "ParametricShadows",
  "ParametricDarks",
  "ParametricLights",
  "ParametricHighlights",
  "ParametricShadowSplit",
  "ParametricMidtoneSplit",
  "ParametricHighlightSplit",
  "ToneMapStrength",
  "RawFileName",
  "ColorGradeGlobalHue",
  "ColorGradeGlobalSat",
  "ColorGradeGlobalLum",
]);

const HSL_XMP_NAME: Record<HslColorKey, string> = {
  red: "Red",
  orange: "Orange",
  yellow: "Yellow",
  green: "Green",
  aqua: "Aqua",
  blue: "Blue",
  purple: "Purple",
  magenta: "Magenta",
};

function parseNum(value: string | undefined): number | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parseBool(value: string | undefined): boolean | null {
  if (value === undefined) return null;
  const lower = value.trim().toLowerCase();
  if (lower === "true" || lower === "1") return true;
  if (lower === "false" || lower === "0") return false;
  return null;
}

function parseCurveSeq(doc: Document, localName: string): CurvePoint[] | null {
  const nodes = Array.from(doc.getElementsByTagName("*")).filter(
    (el) =>
      el.localName === localName ||
      el.nodeName === `crs:${localName}` ||
      el.nodeName === localName,
  );
  if (nodes.length === 0) return null;

  const points: CurvePoint[] = [];
  for (const container of nodes) {
    const items = Array.from(container.getElementsByTagName("*")).filter(
      (el) => el.localName === "li" || el.nodeName === "rdf:li",
    );
    for (const li of items) {
      const text = li.textContent?.trim() ?? "";
      const parts = text.split(/[,\s]+/).filter(Boolean);
      if (parts.length >= 2) {
        const x = Number(parts[0]);
        const y = Number(parts[1]);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          points.push([x, y]);
        }
      }
    }
    if (points.length >= 2) break;
  }

  return points.length >= 2 ? points : null;
}

function extractCrsMap(doc: Document): {
  attrs: Map<string, string>;
  hasEmbeddedLut: boolean;
  hasLocalMasks: boolean;
  presetName: string | null;
  presetDescription: string | null;
} {
  const attrs = new Map<string, string>();
  let hasEmbeddedLut = false;
  let hasLocalMasks = false;
  let presetName: string | null = null;
  let presetDescription: string | null = null;

  const allElements = Array.from(doc.getElementsByTagName("*"));

  for (const el of allElements) {
    const local = el.localName;
    const nodeName = el.nodeName;

    // Detect embedded 3D LUT / RGBTable
    if (
      local === "RGBTable" ||
      local.startsWith("Table_") ||
      nodeName.includes("RGBTable")
    ) {
      hasEmbeddedLut = true;
    }

    // Detect local masks / gradients
    if (
      local === "MaskGroupBasedCorrections" ||
      local === "GradientBasedCorrections" ||
      local === "CircularGradientBasedCorrections" ||
      local === "PaintBasedCorrections"
    ) {
      hasLocalMasks = true;
    }

    // Extract crs:Name / crs:Description from rdf:Alt/rdf:li
    if (local === "Name" && nodeName.startsWith("crs:") && !presetName) {
      const li = Array.from(el.getElementsByTagName("*")).find(
        (child) => child.localName === "li",
      );
      const val = (li?.textContent ?? el.textContent ?? "").trim();
      if (val) presetName = val;
    }

    if (
      local === "Description" &&
      nodeName.startsWith("crs:") &&
      !presetDescription
    ) {
      const li = Array.from(el.getElementsByTagName("*")).find(
        (child) => child.localName === "li",
      );
      const val = (li?.textContent ?? el.textContent ?? "").trim();
      if (val) presetDescription = val;
    }

    // Collect crs:* attributes on any rdf:Description or crs:Parameters
    if (local === "Description" || local === "Parameters" || local === "Look") {
      for (const attr of Array.from(el.attributes)) {
        const isCrs =
          attr.prefix === "crs" ||
          attr.namespaceURI === CRS_NS ||
          attr.name.startsWith("crs:");
        if (!isCrs) continue;
        const key = attr.localName || attr.name.replace(/^crs:/, "");
        if (key === "RGBTable" || key.startsWith("Table_")) {
          hasEmbeddedLut = true;
          continue;
        }
        // Do not overwrite top-level Description values with nested Look values unless missing
        if (!attrs.has(key)) {
          attrs.set(key, attr.value);
        }
      }
    }

    // Also collect simple leaf <crs:Key>Value</crs:Key> elements
    if (
      (el.prefix === "crs" || el.namespaceURI === CRS_NS) &&
      el.children.length === 0
    ) {
      const key = el.localName;
      const val = el.textContent?.trim();
      if (key && val && !attrs.has(key)) {
        attrs.set(key, val);
      }
    }
  }

  return {
    attrs,
    hasEmbeddedLut,
    hasLocalMasks,
    presetName,
    presetDescription,
  };
}

/**
 * Parses a Lightroom / ACR `.xmp` string into `UnifiedPreset`.
 */
export function parseXmp(
  xmlText: string,
  fallbackName?: string,
): PresetParseResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");

  const parserError = doc.getElementsByTagName("parsererror")[0];
  if (parserError) {
    throw new Error(
      `Invalid XMP XML: ${parserError.textContent?.slice(0, 140) || "parse error"}`,
    );
  }

  const {
    attrs,
    hasEmbeddedLut,
    hasLocalMasks,
    presetName,
    presetDescription,
  } = extractCrsMap(doc);

  const preset = createNeutralPreset({
    id: (fallbackName || presetName || "XMP_IMPORT")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .toUpperCase()
      .slice(0, 32),
    name: presetName || fallbackName?.replace(/\.[^.]+$/, "") || "Imported XMP",
    description: presetDescription || "",
  });

  const warnings: PresetWarningCode[] = [];
  const consumed = new Set<string>();
  let mappedCount = 0;

  const takeNum = (keys: string[], min: number, max: number): number | null => {
    for (const key of keys) {
      if (attrs.has(key)) {
        consumed.add(key);
        const val = parseNum(attrs.get(key));
        if (val !== null) {
          mappedCount += 1;
          return clamp(val, min, max);
        }
      }
    }
    return null;
  };

  // Profile
  const cameraProfile = attrs.get("CameraProfile");
  if (cameraProfile) {
    preset.profile.name = cameraProfile;
    consumed.add("CameraProfile");
    mappedCount += 1;
  }

  // Light
  const exp = takeNum(["Exposure2012", "Exposure"], -5, 5);
  if (exp !== null) preset.light.exposure = roundTo(exp, 2);

  const contrast = takeNum(["Contrast2012", "Contrast"], -100, 100);
  if (contrast !== null) preset.light.contrast = Math.round(contrast);

  const highlights = takeNum(
    ["Highlights2012", "HighlightRecovery"],
    -100,
    100,
  );
  if (highlights !== null) preset.light.highlights = Math.round(highlights);

  const shadows = takeNum(["Shadows2012", "FillLight"], -100, 100);
  if (shadows !== null) preset.light.shadows = Math.round(shadows);

  const whites = takeNum(["Whites2012"], -100, 100);
  if (whites !== null) preset.light.whites = Math.round(whites);

  const blacks = takeNum(["Blacks2012", "Shadows"], -100, 100);
  if (blacks !== null) preset.light.blacks = Math.round(blacks);

  // Parametric Tone Curve
  const pHi = takeNum(["ParametricHighlights"], -100, 100);
  if (pHi !== null)
    preset.light.tone_curve.parametric.highlights = Math.round(pHi);
  const pLi = takeNum(["ParametricLights"], -100, 100);
  if (pLi !== null) preset.light.tone_curve.parametric.lights = Math.round(pLi);
  const pDa = takeNum(["ParametricDarks"], -100, 100);
  if (pDa !== null) preset.light.tone_curve.parametric.darks = Math.round(pDa);
  const pSh = takeNum(["ParametricShadows"], -100, 100);
  if (pSh !== null)
    preset.light.tone_curve.parametric.shadows = Math.round(pSh);

  // Point Tone Curves (PV2012)
  let curveClamped = false;
  const rgbPts =
    parseCurveSeq(doc, "ToneCurvePV2012") ?? parseCurveSeq(doc, "ToneCurve");
  if (rgbPts) {
    const clean = sanitizeCurvePoints(rgbPts);
    preset.light.tone_curve.point_rgb = clean.points;
    if (clean.clamped) curveClamped = true;
    mappedCount += 1;
  }
  const redPts = parseCurveSeq(doc, "ToneCurvePV2012Red");
  if (redPts) {
    const clean = sanitizeCurvePoints(redPts);
    preset.light.tone_curve.point_red = clean.points;
    if (clean.clamped) curveClamped = true;
    mappedCount += 1;
  }
  const greenPts = parseCurveSeq(doc, "ToneCurvePV2012Green");
  if (greenPts) {
    const clean = sanitizeCurvePoints(greenPts);
    preset.light.tone_curve.point_green = clean.points;
    if (clean.clamped) curveClamped = true;
    mappedCount += 1;
  }
  const bluePts = parseCurveSeq(doc, "ToneCurvePV2012Blue");
  if (bluePts) {
    const clean = sanitizeCurvePoints(bluePts);
    preset.light.tone_curve.point_blue = clean.points;
    if (clean.clamped) curveClamped = true;
    mappedCount += 1;
  }
  if (curveClamped) warnings.push("malformed_curve_clamped");

  // White Balance
  const wbMode = attrs.get("WhiteBalance");
  if (wbMode) {
    consumed.add("WhiteBalance");
    const lower = wbMode.toLowerCase();
    if (lower === "custom") preset.color.white_balance.mode = "custom";
    else if (lower === "auto") preset.color.white_balance.mode = "auto";
    else preset.color.white_balance.mode = "as_shot";
    mappedCount += 1;
  }

  if (attrs.has("IncrementalTemperature")) {
    consumed.add("IncrementalTemperature");
    const val = parseNum(attrs.get("IncrementalTemperature"));
    if (val !== null) {
      preset.color.white_balance.temperature = Math.round(
        clamp(val, -100, 100),
      );
      mappedCount += 1;
    }
  } else if (attrs.has("Temperature")) {
    consumed.add("Temperature");
    const raw = parseNum(attrs.get("Temperature"));
    if (raw !== null) {
      if (Math.abs(raw) > 150) {
        // Absolute Kelvin (2000K..50000K) mapped relative to 5500K daylight
        const relative = ((raw - 5500) / 3500) * 100;
        preset.color.white_balance.temperature = Math.round(
          clamp(relative, -100, 100),
        );
        warnings.push("absolute_kelvin_converted");
      } else {
        preset.color.white_balance.temperature = Math.round(
          clamp(raw, -100, 100),
        );
      }
      mappedCount += 1;
    }
  }

  const tint = takeNum(["IncrementalTint", "Tint"], -100, 100);
  if (tint !== null) preset.color.white_balance.tint = Math.round(tint);

  // Vibrance / Saturation
  const vibrance = takeNum(["Vibrance"], -100, 100);
  if (vibrance !== null) preset.color.vibrance = Math.round(vibrance);

  const saturation = takeNum(["Saturation"], -100, 100);
  if (saturation !== null) preset.color.saturation = Math.round(saturation);

  // 8-channel HSL
  for (const key of HSL_COLOR_KEYS) {
    const suffix = HSL_XMP_NAME[key];
    const h = takeNum([`HueAdjustment${suffix}`], -100, 100);
    const s = takeNum([`SaturationAdjustment${suffix}`], -100, 100);
    const l = takeNum([`LuminanceAdjustment${suffix}`], -100, 100);
    if (h !== null) preset.color.hsl[key].hue = Math.round(h);
    if (s !== null) preset.color.hsl[key].saturation = Math.round(s);
    if (l !== null) preset.color.hsl[key].luminance = Math.round(l);
  }

  // Color Grading (PV2020+ ColorGrade* with fallback to legacy SplitToning*)
  const shHue = takeNum(
    ["ColorGradeShadowHue", "SplitToningShadowHue"],
    0,
    360,
  );
  const shSat = takeNum(
    ["ColorGradeShadowSat", "SplitToningShadowSaturation"],
    0,
    100,
  );
  const shLum = takeNum(["ColorGradeShadowLum"], -100, 100);
  if (shHue !== null)
    preset.color.color_grading.shadows.hue = Math.round(shHue);
  if (shSat !== null)
    preset.color.color_grading.shadows.saturation = Math.round(shSat);
  if (shLum !== null)
    preset.color.color_grading.shadows.luminance = Math.round(shLum);

  const midHue = takeNum(["ColorGradeMidtoneHue"], 0, 360);
  const midSat = takeNum(["ColorGradeMidtoneSat"], 0, 100);
  const midLum = takeNum(["ColorGradeMidtoneLum"], -100, 100);
  if (midHue !== null)
    preset.color.color_grading.midtones.hue = Math.round(midHue);
  if (midSat !== null)
    preset.color.color_grading.midtones.saturation = Math.round(midSat);
  if (midLum !== null)
    preset.color.color_grading.midtones.luminance = Math.round(midLum);

  const hiHue = takeNum(
    ["ColorGradeHighlightHue", "SplitToningHighlightHue"],
    0,
    360,
  );
  const hiSat = takeNum(
    ["ColorGradeHighlightSat", "SplitToningHighlightSaturation"],
    0,
    100,
  );
  const hiLum = takeNum(["ColorGradeHighlightLum"], -100, 100);
  if (hiHue !== null)
    preset.color.color_grading.highlights.hue = Math.round(hiHue);
  if (hiSat !== null)
    preset.color.color_grading.highlights.saturation = Math.round(hiSat);
  if (hiLum !== null)
    preset.color.color_grading.highlights.luminance = Math.round(hiLum);

  const cgBlending = takeNum(["ColorGradeBlending"], 0, 100);
  if (cgBlending !== null)
    preset.color.color_grading.blending = Math.round(cgBlending);

  const cgBalance = takeNum(["SplitToningBalance"], -100, 100);
  if (cgBalance !== null)
    preset.color.color_grading.balance = Math.round(cgBalance);

  // Calibration
  const calShTint = takeNum(["ShadowTint"], -100, 100);
  if (calShTint !== null)
    preset.color.calibration.shadows_tint = Math.round(calShTint);
  const calRH = takeNum(["RedHue"], -100, 100);
  if (calRH !== null)
    preset.color.calibration.red_primary.hue = Math.round(calRH);
  const calRS = takeNum(["RedSaturation"], -100, 100);
  if (calRS !== null)
    preset.color.calibration.red_primary.saturation = Math.round(calRS);
  const calGH = takeNum(["GreenHue"], -100, 100);
  if (calGH !== null)
    preset.color.calibration.green_primary.hue = Math.round(calGH);
  const calGS = takeNum(["GreenSaturation"], -100, 100);
  if (calGS !== null)
    preset.color.calibration.green_primary.saturation = Math.round(calGS);
  const calBH = takeNum(["BlueHue"], -100, 100);
  if (calBH !== null)
    preset.color.calibration.blue_primary.hue = Math.round(calBH);
  const calBS = takeNum(["BlueSaturation"], -100, 100);
  if (calBS !== null)
    preset.color.calibration.blue_primary.saturation = Math.round(calBS);

  // Detail
  const sharpAmt = takeNum(["Sharpness"], 0, 150);
  if (sharpAmt !== null) preset.detail.sharpening.amount = Math.round(sharpAmt);
  const sharpRad = takeNum(["SharpenRadius"], 0.5, 3.0);
  if (sharpRad !== null) preset.detail.sharpening.radius = roundTo(sharpRad, 2);
  const sharpDet = takeNum(["SharpenDetail"], 0, 100);
  if (sharpDet !== null) preset.detail.sharpening.detail = Math.round(sharpDet);
  const sharpMask = takeNum(["SharpenEdgeMasking"], 0, 100);
  if (sharpMask !== null)
    preset.detail.sharpening.masking = Math.round(sharpMask);

  const nrLum = takeNum(["LuminanceSmoothing"], 0, 100);
  if (nrLum !== null)
    preset.detail.noise_reduction.luminance = Math.round(nrLum);
  const nrCol = takeNum(["ColorNoiseReduction"], 0, 100);
  if (nrCol !== null) preset.detail.noise_reduction.color = Math.round(nrCol);

  // Effects
  const texture = takeNum(["Texture"], -100, 100);
  if (texture !== null) preset.effects.texture = Math.round(texture);
  const clarity = takeNum(["Clarity2012", "Clarity"], -100, 100);
  if (clarity !== null) preset.effects.clarity = Math.round(clarity);
  const dehaze = takeNum(["Dehaze"], -100, 100);
  if (dehaze !== null) preset.effects.dehaze = Math.round(dehaze);

  const vigAmt = takeNum(["PostCropVignetteAmount"], -100, 100);
  if (vigAmt !== null) preset.effects.vignette.amount = Math.round(vigAmt);
  const vigMid = takeNum(["PostCropVignetteMidpoint"], 0, 100);
  if (vigMid !== null) preset.effects.vignette.midpoint = Math.round(vigMid);
  const vigRnd = takeNum(["PostCropVignetteRoundness"], -100, 100);
  if (vigRnd !== null) preset.effects.vignette.roundness = Math.round(vigRnd);
  const vigFea = takeNum(["PostCropVignetteFeather"], 0, 100);
  if (vigFea !== null) preset.effects.vignette.feather = Math.round(vigFea);
  const vigHi = takeNum(["PostCropVignetteHighlightContrast"], 0, 100);
  if (vigHi !== null) preset.effects.vignette.highlights = Math.round(vigHi);

  const grainAmt = takeNum(["GrainAmount"], 0, 100);
  if (grainAmt !== null) preset.effects.grain.amount = Math.round(grainAmt);
  const grainSize = takeNum(["GrainSize"], 0, 100);
  if (grainSize !== null) preset.effects.grain.size = Math.round(grainSize);
  const grainRough = takeNum(["GrainFrequency"], 0, 100);
  if (grainRough !== null)
    preset.effects.grain.roughness = Math.round(grainRough);

  // Optics
  if (attrs.has("AutoLateralCA")) {
    consumed.add("AutoLateralCA");
    const b = parseBool(attrs.get("AutoLateralCA"));
    if (b !== null) {
      preset.optics_geometry.remove_chromatic_aberration = b;
      mappedCount += 1;
    }
  }
  if (attrs.has("LensProfileEnable")) {
    consumed.add("LensProfileEnable");
    const b = parseBool(attrs.get("LensProfileEnable"));
    if (b !== null) {
      preset.optics_geometry.enable_profile_corrections = b;
      mappedCount += 1;
    }
  }

  // Warnings & unmapped diagnostics
  if (hasEmbeddedLut) warnings.push("has_embedded_lut");
  if (hasLocalMasks) warnings.push("has_local_masks");

  const unmappedFields: string[] = [];
  for (const key of attrs.keys()) {
    if (!consumed.has(key) && !IGNORED_META_KEYS.has(key)) {
      unmappedFields.push(`crs:${key}`);
    }
  }
  if (unmappedFields.length > 0) {
    warnings.push("has_unmapped_fields");
  }

  return {
    preset,
    sourceFormat: "xmp",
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

function fmtSigned(value: number, decimals = 0): string {
  const fixed =
    decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
  return value > 0 ? `+${fixed}` : fixed;
}

function serializeCurveBlock(tagName: string, points: CurvePoint[]): string {
  const items = points
    .map(([x, y]) => `     <rdf:li>${Math.round(x)}, ${Math.round(y)}</rdf:li>`)
    .join("\n");
  return `   <crs:${tagName}>\n    <rdf:Seq>\n${items}\n    </rdf:Seq>\n   </crs:${tagName}>`;
}

/**
 * Serializes a `UnifiedPreset` into a valid Lightroom / ACR `.xmp` preset document.
 */
export function serializeXmp(preset: UnifiedPreset): string {
  const { light, color, detail, effects, optics_geometry } = preset;
  const wbModeMap: Record<
    UnifiedPreset["color"]["white_balance"]["mode"],
    string
  > = {
    as_shot: "As Shot",
    custom: "Custom",
    auto: "Auto",
  };

  const attrLines: string[] = [
    `   crs:PresetType="Normal"`,
    `   crs:Version="16.0"`,
    `   crs:ProcessVersion="15.4"`,
    `   crs:HasSettings="True"`,
    `   crs:CameraProfile="${escapeXml(preset.profile.name || "Adobe Color")}"`,
    `   crs:WhiteBalance="${wbModeMap[color.white_balance.mode] ?? "As Shot"}"`,
    `   crs:IncrementalTemperature="${fmtSigned(color.white_balance.temperature)}"`,
    `   crs:IncrementalTint="${fmtSigned(color.white_balance.tint)}"`,
    `   crs:Exposure2012="${fmtSigned(light.exposure, 2)}"`,
    `   crs:Contrast2012="${fmtSigned(light.contrast)}"`,
    `   crs:Highlights2012="${fmtSigned(light.highlights)}"`,
    `   crs:Shadows2012="${fmtSigned(light.shadows)}"`,
    `   crs:Whites2012="${fmtSigned(light.whites)}"`,
    `   crs:Blacks2012="${fmtSigned(light.blacks)}"`,
    `   crs:Texture="${fmtSigned(effects.texture)}"`,
    `   crs:Clarity2012="${fmtSigned(effects.clarity)}"`,
    `   crs:Dehaze="${fmtSigned(effects.dehaze)}"`,
    `   crs:Vibrance="${fmtSigned(color.vibrance)}"`,
    `   crs:Saturation="${fmtSigned(color.saturation)}"`,
    `   crs:ParametricShadows="${fmtSigned(light.tone_curve.parametric.shadows)}"`,
    `   crs:ParametricDarks="${fmtSigned(light.tone_curve.parametric.darks)}"`,
    `   crs:ParametricLights="${fmtSigned(light.tone_curve.parametric.lights)}"`,
    `   crs:ParametricHighlights="${fmtSigned(light.tone_curve.parametric.highlights)}"`,
    `   crs:ToneCurveName2012="${isLinearCurve(light.tone_curve.point_rgb) ? "Linear" : "Custom"}"`,
  ];

  // 8-channel HSL
  for (const key of HSL_COLOR_KEYS) {
    const suffix = HSL_XMP_NAME[key];
    const ch = color.hsl[key];
    attrLines.push(`   crs:HueAdjustment${suffix}="${fmtSigned(ch.hue)}"`);
    attrLines.push(
      `   crs:SaturationAdjustment${suffix}="${fmtSigned(ch.saturation)}"`,
    );
    attrLines.push(
      `   crs:LuminanceAdjustment${suffix}="${fmtSigned(ch.luminance)}"`,
    );
  }

  // Color Grading
  attrLines.push(
    `   crs:SplitToningShadowHue="${Math.round(color.color_grading.shadows.hue)}"`,
    `   crs:SplitToningShadowSaturation="${Math.round(color.color_grading.shadows.saturation)}"`,
    `   crs:SplitToningHighlightHue="${Math.round(color.color_grading.highlights.hue)}"`,
    `   crs:SplitToningHighlightSaturation="${Math.round(color.color_grading.highlights.saturation)}"`,
    `   crs:SplitToningBalance="${fmtSigned(color.color_grading.balance)}"`,
    `   crs:ColorGradeShadowHue="${Math.round(color.color_grading.shadows.hue)}"`,
    `   crs:ColorGradeShadowSat="${Math.round(color.color_grading.shadows.saturation)}"`,
    `   crs:ColorGradeShadowLum="${fmtSigned(color.color_grading.shadows.luminance)}"`,
    `   crs:ColorGradeMidtoneHue="${Math.round(color.color_grading.midtones.hue)}"`,
    `   crs:ColorGradeMidtoneSat="${Math.round(color.color_grading.midtones.saturation)}"`,
    `   crs:ColorGradeMidtoneLum="${fmtSigned(color.color_grading.midtones.luminance)}"`,
    `   crs:ColorGradeHighlightHue="${Math.round(color.color_grading.highlights.hue)}"`,
    `   crs:ColorGradeHighlightSat="${Math.round(color.color_grading.highlights.saturation)}"`,
    `   crs:ColorGradeHighlightLum="${fmtSigned(color.color_grading.highlights.luminance)}"`,
    `   crs:ColorGradeBlending="${Math.round(color.color_grading.blending)}"`,
  );

  // Calibration
  attrLines.push(
    `   crs:ShadowTint="${fmtSigned(color.calibration.shadows_tint)}"`,
    `   crs:RedHue="${fmtSigned(color.calibration.red_primary.hue)}"`,
    `   crs:RedSaturation="${fmtSigned(color.calibration.red_primary.saturation)}"`,
    `   crs:GreenHue="${fmtSigned(color.calibration.green_primary.hue)}"`,
    `   crs:GreenSaturation="${fmtSigned(color.calibration.green_primary.saturation)}"`,
    `   crs:BlueHue="${fmtSigned(color.calibration.blue_primary.hue)}"`,
    `   crs:BlueSaturation="${fmtSigned(color.calibration.blue_primary.saturation)}"`,
  );

  // Detail & Effects
  attrLines.push(
    `   crs:Sharpness="${Math.round(detail.sharpening.amount)}"`,
    `   crs:SharpenRadius="${detail.sharpening.radius.toFixed(1)}"`,
    `   crs:SharpenDetail="${Math.round(detail.sharpening.detail)}"`,
    `   crs:SharpenEdgeMasking="${Math.round(detail.sharpening.masking)}"`,
    `   crs:LuminanceSmoothing="${Math.round(detail.noise_reduction.luminance)}"`,
    `   crs:ColorNoiseReduction="${Math.round(detail.noise_reduction.color)}"`,
    `   crs:PostCropVignetteAmount="${fmtSigned(effects.vignette.amount)}"`,
    `   crs:PostCropVignetteMidpoint="${Math.round(effects.vignette.midpoint)}"`,
    `   crs:PostCropVignetteRoundness="${fmtSigned(effects.vignette.roundness)}"`,
    `   crs:PostCropVignetteFeather="${Math.round(effects.vignette.feather)}"`,
    `   crs:PostCropVignetteHighlightContrast="${Math.round(effects.vignette.highlights)}"`,
    `   crs:GrainAmount="${Math.round(effects.grain.amount)}"`,
    `   crs:GrainSize="${Math.round(effects.grain.size)}"`,
    `   crs:GrainFrequency="${Math.round(effects.grain.roughness)}"`,
    `   crs:AutoLateralCA="${optics_geometry.remove_chromatic_aberration ? "1" : "0"}"`,
    `   crs:LensProfileEnable="${optics_geometry.enable_profile_corrections ? "1" : "0"}"`,
  );

  // Child elements (Name, Description, ToneCurvePV2012*)
  const childBlocks: string[] = [
    `   <crs:Name>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${escapeXml(preset.meta.name || preset.meta.id)}</rdf:li>\n    </rdf:Alt>\n   </crs:Name>`,
  ];

  if (preset.meta.description) {
    childBlocks.push(
      `   <crs:Description>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${escapeXml(preset.meta.description)}</rdf:li>\n    </rdf:Alt>\n   </crs:Description>`,
    );
  }

  childBlocks.push(
    serializeCurveBlock(
      "ToneCurvePV2012",
      sanitizeCurvePoints(light.tone_curve.point_rgb).points,
    ),
  );

  if (
    light.tone_curve.point_red &&
    !isLinearCurve(light.tone_curve.point_red)
  ) {
    childBlocks.push(
      serializeCurveBlock(
        "ToneCurvePV2012Red",
        sanitizeCurvePoints(light.tone_curve.point_red).points,
      ),
    );
  }
  if (
    light.tone_curve.point_green &&
    !isLinearCurve(light.tone_curve.point_green)
  ) {
    childBlocks.push(
      serializeCurveBlock(
        "ToneCurvePV2012Green",
        sanitizeCurvePoints(light.tone_curve.point_green).points,
      ),
    );
  }
  if (
    light.tone_curve.point_blue &&
    !isLinearCurve(light.tone_curve.point_blue)
  ) {
    childBlocks.push(
      serializeCurveBlock(
        "ToneCurvePV2012Blue",
        sanitizeCurvePoints(light.tone_curve.point_blue).points,
      ),
    );
  }

  return [
    `<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Modan Visual Style Designer">`,
    ` <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">`,
    `  <rdf:Description rdf:about=""`,
    `   xmlns:crs="${CRS_NS}"`,
    `${attrLines.join("\n")}>`,
    `${childBlocks.join("\n")}`,
    `  </rdf:Description>`,
    ` </rdf:RDF>`,
    `</x:xmpmeta>`,
  ].join("\n");
}
