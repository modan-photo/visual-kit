/**
 * Real-Time Image Grading Renderer (WebGL2 Primary + Canvas 2D Fallback)
 *
 * Pure TypeScript, zero React dependencies.
 * Single-instance per canvas, cleanly disposable to prevent WebGL context leaks.
 */

import { clamp, HSL_COLOR_KEYS, type UnifiedPreset } from "../parsers/types";
import { buildCombinedCurveLutRgba } from "./curve-lut";

export type RendererBackend = "webgl2" | "canvas2d";

export type GradingViewMode =
  | "color"
  | "false-color"
  | "squint-test"
  | "bw-luma"
  | "bw-mixer"
  | "channel-r"
  | "channel-g"
  | "channel-b";

export interface BwMixerWeights {
  red: number;
  green: number;
  blue: number;
}

export interface RenderOptions {
  /** 0..1 split position (left = original, right = graded). 0 = full graded, 1 = full original. */
  splitRatio: number;
  /** When true, bypasses grading and displays original image across full canvas. */
  compareOriginal: boolean;
  /** Legacy shorthand: when true and viewMode is omitted, displays Rec.709 luminance. */
  monochromeLuminance?: boolean;
  /** Proofing / diagnostic inspection view mode. Defaults to "color" (or "bw-luma" if monochromeLuminance is true). */
  viewMode?: GradingViewMode;
  /** Channel weights used when viewMode === "bw-mixer". */
  bwWeights?: BwMixerWeights;
  /** When true, highlights > 0.99 are marked red and shadows < 0.01 are marked blue. */
  showClipping?: boolean;
  /** Optional diagnostic EV offset (-2.0 .. +2.0) added on top of preset.light.exposure. */
  testExposure?: number;
  /** Gaussian blur radius in pixels (0..24) when viewMode === "squint-test". */
  squintRadius?: number;
  /** When true in squint-test mode, overlays Rec.709 monochrome desaturation. */
  squintMonochrome?: boolean;
}

const VIEW_MODE_INDEX: Record<GradingViewMode, number> = {
  color: 0,
  "bw-luma": 1,
  "bw-mixer": 2,
  "channel-r": 3,
  "channel-g": 4,
  "channel-b": 5,
  "false-color": 6,
  "squint-test": 7,
};

function resolveViewMode(options: RenderOptions): GradingViewMode {
  if (options.viewMode) return options.viewMode;
  return options.monochromeLuminance ? "bw-luma" : "color";
}

export type ImageSource = HTMLImageElement | HTMLCanvasElement | ImageBitmap;

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_image;
uniform sampler2D u_curveLut;

uniform float u_splitRatio;
uniform float u_compareOriginal;
uniform int u_viewMode;
uniform vec3 u_bwWeights;
uniform float u_showClipping;
uniform float u_squintRadius;
uniform float u_squintMono;

// Light
uniform float u_exposure;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_whites;
uniform float u_blacks;

// Color
uniform float u_temp;
uniform float u_tint;
uniform float u_vibrance;
uniform float u_saturation;

// 8-channel HSL (vec3 = hue, sat, lum normalized to -1..1)
uniform vec3 u_hsl[8];

// 3-Way Color Grading (hue in 0..1, sat in 0..1, lum in -1..1)
uniform vec3 u_cgShadows;
uniform vec3 u_cgMidtones;
uniform vec3 u_cgHighlights;
uniform float u_cgBlending;
uniform float u_cgBalance;

// Effects
uniform float u_clarity;
uniform float u_dehaze;
uniform vec4 u_vignette; // amount(-1..1), midpoint(0..1), roundness(-1..1), feather(0..1)
uniform float u_vigHighlights;
uniform vec3 u_grain; // amount(0..1), size(0..1), roughness(0..1)
uniform vec2 u_resolution;

const vec3 LUMA_COEFF = vec3(0.2126, 0.7152, 0.0722);

vec3 rgb2hsl(vec3 c) {
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float l = (maxC + minC) * 0.5;
  float d = maxC - minC;
  float s = 0.0;
  float h = 0.0;
  if (d > 1e-5) {
    s = l > 0.5 ? d / max(2.0 - maxC - minC, 1e-5) : d / max(maxC + minC, 1e-5);
    if (maxC == c.r) {
      h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
    } else if (maxC == c.g) {
      h = (c.b - c.r) / d + 2.0;
    } else {
      h = (c.r - c.g) / d + 4.0;
    }
    h /= 6.0;
  }
  return vec3(h, s, l);
}

float hue2rgb(float p, float q, float t) {
  if (t < 0.0) t += 1.0;
  if (t > 1.0) t -= 1.0;
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}

vec3 hsl2rgb(vec3 hsl) {
  float h = fract(hsl.x);
  float s = clamp(hsl.y, 0.0, 1.0);
  float l = clamp(hsl.z, 0.0, 1.0);
  if (s < 1e-5) return vec3(l);
  float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float p = 2.0 * l - q;
  return vec3(
    hue2rgb(p, q, h + 1.0 / 3.0),
    hue2rgb(p, q, h),
    hue2rgb(p, q, h - 1.0 / 3.0)
  );
}

float hueWeight(float hDeg, float centerDeg, float widthDeg) {
  float diff = abs(hDeg - centerDeg);
  diff = min(diff, 360.0 - diff);
  float t = clamp(1.0 - diff / widthDeg, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 gradeColor(vec3 orig, vec2 uv) {
  vec3 c = orig;

  // 1. White Balance (Temperature & Tint)
  float wbR = 1.0 + u_temp * 0.28 + u_tint * 0.12;
  float wbG = 1.0 - u_tint * 0.18;
  float wbB = 1.0 - u_temp * 0.28 + u_tint * 0.12;
  vec3 wbGain = max(vec3(wbR, wbG, wbB), vec3(0.2));
  float origLum = dot(c, LUMA_COEFF);
  c *= wbGain;
  float newLum = dot(c, LUMA_COEFF);
  if (newLum > 1e-4) {
    c *= mix(1.0, origLum / newLum, 0.35);
  }

  // 2. Exposure (EV)
  c *= exp2(u_exposure);
  c = clamp(c, 0.0, 1.0);

  // 3. Highlights / Shadows / Whites / Blacks
  float luma = dot(c, LUMA_COEFF);
  float shMask = pow(1.0 - luma, 2.2);
  float hiMask = pow(luma, 2.2);
  float blMask = pow(1.0 - luma, 4.0);
  float whMask = pow(luma, 4.0);

  c += vec3(u_shadows * 0.32 * shMask);
  c += vec3(u_highlights * 0.32 * hiMask);
  c += vec3(u_blacks * 0.18 * blMask);
  c += vec3(u_whites * 0.18 * whMask);
  c = clamp(c, 0.0, 1.0);

  // 4. Contrast & Dehaze / Clarity
  float contrastFactor = 1.0 + u_contrast * 0.65 + u_clarity * 0.18;
  c = (c - 0.5) * contrastFactor + 0.5;
  if (abs(u_dehaze) > 0.001) {
    c = (c - u_dehaze * 0.06) / max(1.0 - u_dehaze * 0.12, 0.55);
  }
  c = clamp(c, 0.0, 1.0);

  // 5. Tone Curve LUT (Parametric + Master RGB + R/G/B Channels)
  c.r = texture(u_curveLut, vec2((c.r * 255.0 + 0.5) / 256.0, 0.5)).r;
  c.g = texture(u_curveLut, vec2((c.g * 255.0 + 0.5) / 256.0, 0.5)).g;
  c.b = texture(u_curveLut, vec2((c.b * 255.0 + 0.5) / 256.0, 0.5)).b;

  // 6. Vibrance & Saturation
  float maxCh = max(c.r, max(c.g, c.b));
  float minCh = min(c.r, min(c.g, c.b));
  float satApprox = maxCh - minCh;
  float vibBoost = u_vibrance * (1.0 - satApprox) * 0.75;
  float totalSat = 1.0 + u_saturation + vibBoost;
  float lumaSat = dot(c, LUMA_COEFF);
  c = mix(vec3(lumaSat), c, max(totalSat, 0.0));
  c = clamp(c, 0.0, 1.0);

  // 7. 8-Channel HSL
  vec3 hsl = rgb2hsl(c);
  if (hsl.y > 0.015) {
    float hDeg = hsl.x * 360.0;
    float centers[8] = float[8](0.0, 30.0, 60.0, 120.0, 180.0, 225.0, 275.0, 315.0);
    float widths[8]  = float[8](32.0, 30.0, 42.0, 58.0, 48.0, 48.0, 46.0, 42.0);
    float dH = 0.0;
    float dS = 0.0;
    float dL = 0.0;
    for (int i = 0; i < 8; i++) {
      float w = hueWeight(hDeg, centers[i], widths[i]);
      dH += u_hsl[i].x * w;
      dS += u_hsl[i].y * w;
      dL += u_hsl[i].z * w;
    }
    float satGate = smoothstep(0.015, 0.14, hsl.y);
    hsl.x = fract(hsl.x + (dH * 0.085) * satGate);
    hsl.y = clamp(hsl.y * (1.0 + dS * 0.85), 0.0, 1.0);
    hsl.z = clamp(hsl.z + dL * 0.24 * satGate * (1.0 - abs(2.0 * hsl.z - 1.0) * 0.5), 0.0, 1.0);
    c = hsl2rgb(hsl);
  }

  // 8. 3-Way Color Grading (Shadows / Midtones / Highlights)
  float cgLuma = dot(c, LUMA_COEFF);
  float pivot = clamp(0.5 - u_cgBalance * 0.25, 0.15, 0.85);
  float blendExp = mix(2.8, 0.9, u_cgBlending);
  float wSh = pow(clamp((pivot - cgLuma) / max(pivot, 0.05), 0.0, 1.0), blendExp);
  float wHi = pow(clamp((cgLuma - pivot) / max(1.0 - pivot, 0.05), 0.0, 1.0), blendExp);
  float wMid = clamp(1.0 - wSh - wHi, 0.0, 1.0);

  vec3 shTint = hsl2rgb(vec3(u_cgShadows.x, 1.0, 0.5)) - vec3(0.5);
  vec3 midTint = hsl2rgb(vec3(u_cgMidtones.x, 1.0, 0.5)) - vec3(0.5);
  vec3 hiTint = hsl2rgb(vec3(u_cgHighlights.x, 1.0, 0.5)) - vec3(0.5);

  c += shTint * (u_cgShadows.y * 0.38 * wSh) + vec3(u_cgShadows.z * 0.16 * wSh);
  c += midTint * (u_cgMidtones.y * 0.34 * wMid) + vec3(u_cgMidtones.z * 0.16 * wMid);
  c += hiTint * (u_cgHighlights.y * 0.38 * wHi) + vec3(u_cgHighlights.z * 0.16 * wHi);
  c = clamp(c, 0.0, 1.0);

  // 9. Vignette
  if (abs(u_vignette.x) > 0.001) {
    vec2 centered = (uv - 0.5) * 2.0;
    float roundScale = mix(1.25, 0.78, u_vignette.z * 0.5 + 0.5);
    float dist = length(vec2(centered.x, centered.y * roundScale));
    float mid = mix(0.25, 1.2, u_vignette.y);
    float feather = max(0.08, u_vignette.w * 0.95);
    float mask = smoothstep(mid - feather * 0.5, mid + feather * 0.85, dist);
    float hiProtect = 1.0 - u_vigHighlights * smoothstep(0.65, 1.0, dot(c, LUMA_COEFF));
    float vigFactor = u_vignette.x * mask * hiProtect;
    c = clamp(c * (1.0 + vigFactor * 0.85) + max(vigFactor, 0.0) * 0.25, 0.0, 1.0);
  }

  // 10. Film Grain
  if (u_grain.x > 0.001) {
    float cell = mix(1.0, 3.2, u_grain.y);
    vec2 gridUv = floor(uv * max(u_resolution, vec2(1.0)) / cell);
    float n1 = hash12(gridUv) - 0.5;
    float n2 = hash12(gridUv + vec2(17.3, 41.7)) - 0.5;
    float noise = mix(n1, (n1 + n2) * 0.72, u_grain.z);
    float midWeight = 1.0 - abs(dot(c, LUMA_COEFF) - 0.5) * 1.1;
    c = clamp(c + vec3(noise * u_grain.x * 0.24 * max(midWeight, 0.25)), 0.0, 1.0);
  }

  return c;
}

vec3 mapFalseColor(float luma) {
  // Cinema-standard IRE / Zone System false-color scale
  if (luma < 0.02) return vec3(0.36, 0.07, 0.56);       // <2% Crushed black (Deep Purple)
  if (luma < 0.10) return vec3(0.08, 0.24, 0.78);       // 2-10% Deep shadow (Blue)
  if (luma < 0.20) return vec3(0.10, 0.62, 0.86);       // 10-20% Shadow detail (Cyan)
  if (luma < 0.42) return vec3(0.32, 0.32, 0.32);       // 20-42% Lower midtones (Dark Gray)
  if (luma < 0.48) return vec3(0.14, 0.78, 0.28);       // 42-48% ISO 2720 18% Middle Gray (Green Anchor)
  if (luma < 0.52) return vec3(0.52, 0.52, 0.52);       // 48-52% Midtone bridge (Mid Gray)
  if (luma < 0.58) return vec3(0.72, 0.72, 0.72);       // 52-58% Skin shadow / light mid (Light Gray)
  if (luma < 0.68) return vec3(0.95, 0.64, 0.72);       // 58-68% Portrait skin highlight (Soft Pink)
  if (luma < 0.85) return vec3(0.84, 0.84, 0.84);       // 68-85% Upper midtones (Bright Gray)
  if (luma < 0.94) return vec3(0.98, 0.86, 0.14);       // 85-94% Highlight warning (Yellow)
  if (luma < 0.98) return vec3(0.98, 0.48, 0.10);       // 94-98% Near-clip highlight (Orange)
  return vec3(0.96, 0.10, 0.10);                        // >98% Clipped white (Red)
}

vec3 sampleSquintBlur(vec2 uv, float radiusPx) {
  if (radiusPx <= 0.25) {
    return texture(u_image, uv).rgb;
  }
  vec2 texelStep = (radiusPx / 3.0) / max(u_resolution, vec2(1.0));
  vec3 acc = vec3(0.0);
  float wSum = 0.0;
  for (int dy = -3; dy <= 3; dy++) {
    for (int dx = -3; dx <= 3; dx++) {
      float d2 = float(dx * dx + dy * dy);
      float w = exp(-d2 / 4.5);
      vec2 sampleUv = clamp(uv + vec2(float(dx), float(dy)) * texelStep, vec2(0.001), vec2(0.999));
      acc += texture(u_image, sampleUv).rgb * w;
      wSum += w;
    }
  }
  return acc / max(wSum, 1e-4);
}

void main() {
  vec4 texel = texture(u_image, v_uv);
  bool showOriginal = u_compareOriginal > 0.5 || v_uv.x < u_splitRatio;
  vec3 baseRgb = (!showOriginal && u_viewMode == 7)
    ? sampleSquintBlur(v_uv, u_squintRadius)
    : texel.rgb;
  vec3 finalRgb = showOriginal ? texel.rgb : gradeColor(baseRgb, v_uv);

  if (!showOriginal) {
    if (u_viewMode == 1) {
      float lum = dot(finalRgb, LUMA_COEFF);
      finalRgb = vec3(lum);
    } else if (u_viewMode == 2) {
      float mixed = clamp(dot(finalRgb, u_bwWeights), 0.0, 1.0);
      finalRgb = vec3(mixed);
    } else if (u_viewMode == 3) {
      finalRgb = vec3(finalRgb.r);
    } else if (u_viewMode == 4) {
      finalRgb = vec3(finalRgb.g);
    } else if (u_viewMode == 5) {
      finalRgb = vec3(finalRgb.b);
    } else if (u_viewMode == 6) {
      float lum = dot(finalRgb, LUMA_COEFF);
      finalRgb = mapFalseColor(lum);
    } else if (u_viewMode == 7 && u_squintMono > 0.5) {
      float lum = dot(finalRgb, LUMA_COEFF);
      finalRgb = vec3(lum);
    }
  } else if (u_viewMode == 1) {
    float lum = dot(finalRgb, LUMA_COEFF);
    finalRgb = vec3(lum);
  } else if (u_viewMode == 3) {
    finalRgb = vec3(finalRgb.r);
  } else if (u_viewMode == 4) {
    finalRgb = vec3(finalRgb.g);
  } else if (u_viewMode == 5) {
    finalRgb = vec3(finalRgb.b);
  }

  finalRgb = clamp(finalRgb, 0.0, 1.0);

  if (u_showClipping > 0.5 && u_viewMode != 6) {
    float hiMax = max(finalRgb.r, max(finalRgb.g, finalRgb.b));
    float loMin = min(finalRgb.r, min(finalRgb.g, finalRgb.b));
    if (hiMax > 0.99) {
      finalRgb = vec3(1.0, 0.12, 0.12);
    } else if (loMin < 0.01) {
      finalRgb = vec3(0.0, 0.38, 1.0);
    }
  }

  outColor = vec4(finalRgb, texel.a);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Failed to allocate WebGL2 shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "Shader compile error";
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error("Failed to allocate WebGL2 program.");
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || "Program link error";
    gl.deleteProgram(program);
    throw new Error(log);
  }
  return program;
}

/* ---- Canvas 2D fallback math helpers ---- */

function rgbToHslCpu(
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const l = (maxC + minC) * 0.5;
  const d = maxC - minC;
  if (d < 1e-5) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - maxC - minC) : d / (maxC + minC);
  let h = 0;
  if (maxC === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (maxC === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hueToRgbCpu(p: number, q: number, tIn: number): number {
  let t = tIn;
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 0.5) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToRgbCpu(
  hIn: number,
  sIn: number,
  lIn: number,
): [number, number, number] {
  const h = ((hIn % 1) + 1) % 1;
  const s = clamp(sIn, 0, 1);
  const l = clamp(lIn, 0, 1);
  if (s < 1e-5) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    hueToRgbCpu(p, q, h + 1 / 3),
    hueToRgbCpu(p, q, h),
    hueToRgbCpu(p, q, h - 1 / 3),
  ];
}

function hueWeightCpu(
  hDeg: number,
  centerDeg: number,
  widthDeg: number,
): number {
  let diff = Math.abs(hDeg - centerDeg);
  diff = Math.min(diff, 360 - diff);
  const t = clamp(1 - diff / widthDeg, 0, 1);
  return t * t * (3 - 2 * t);
}

const HSL_CENTERS = [0, 30, 60, 120, 180, 225, 275, 315];
const HSL_WIDTHS = [32, 30, 42, 58, 48, 48, 46, 42];

export class GradingRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private backend: RendererBackend = "canvas2d";

  // WebGL2 resources
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private imageTex: WebGLTexture | null = null;
  private lutTex: WebGLTexture | null = null;
  private uniforms = new Map<string, WebGLUniformLocation | null>();

  // Offscreen downsampling / Canvas 2D source cache
  private stagingCanvas: HTMLCanvasElement | null = null;
  private sourcePixels: Uint8ClampedArray | null = null;
  private imgWidth = 0;
  private imgHeight = 0;
  private maxTextureSize = 2048;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.initBackend();
  }

  public getBackend(): RendererBackend {
    return this.backend;
  }

  private initBackend(): void {
    try {
      const gl = this.canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
      });
      if (gl && !gl.isContextLost()) {
        this.gl = gl;
        this.maxTextureSize = Math.min(
          2048,
          Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048,
        );
        this.initWebGL2(gl);
        this.backend = "webgl2";
        return;
      }
    } catch {
      // Fall back cleanly to Canvas 2D
      this.cleanupWebGL2();
    }

    this.ctx2d = this.canvas.getContext("2d", { willReadFrequently: true });
    this.backend = "canvas2d";
  }

  private initWebGL2(gl: WebGL2RenderingContext): void {
    this.program = createProgram(gl);
    gl.useProgram(this.program);

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(this.program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Source image texture
    this.imageTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // 256×1 RGBA Curve LUT texture
    this.lutTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Cache uniform locations
    const names = [
      "u_image",
      "u_curveLut",
      "u_splitRatio",
      "u_compareOriginal",
      "u_viewMode",
      "u_bwWeights",
      "u_showClipping",
      "u_squintRadius",
      "u_squintMono",
      "u_exposure",
      "u_contrast",
      "u_highlights",
      "u_shadows",
      "u_whites",
      "u_blacks",
      "u_temp",
      "u_tint",
      "u_vibrance",
      "u_saturation",
      "u_hsl",
      "u_cgShadows",
      "u_cgMidtones",
      "u_cgHighlights",
      "u_cgBlending",
      "u_cgBalance",
      "u_clarity",
      "u_dehaze",
      "u_vignette",
      "u_vigHighlights",
      "u_grain",
      "u_resolution",
    ];
    for (const name of names) {
      this.uniforms.set(name, gl.getUniformLocation(this.program, name));
    }

    gl.uniform1i(this.uniforms.get("u_image") ?? null, 0);
    gl.uniform1i(this.uniforms.get("u_curveLut") ?? null, 1);
  }

  public setImage(
    source: ImageSource,
    maxEdgeOverride?: number,
  ): { width: number; height: number } | null {
    if (this.disposed) return null;

    const rawW =
      "naturalWidth" in source
        ? source.naturalWidth || source.width
        : source.width;
    const rawH =
      "naturalHeight" in source
        ? source.naturalHeight || source.height
        : source.height;
    if (rawW <= 0 || rawH <= 0) return null;

    // Cap working texture resolution to <= 2048px (WebGL2) or 1024px (Canvas 2D)
    const defaultMaxEdge =
      this.backend === "webgl2" ? Math.min(2048, this.maxTextureSize) : 1024;
    const maxEdge =
      maxEdgeOverride && maxEdgeOverride > 0
        ? Math.min(defaultMaxEdge, maxEdgeOverride)
        : defaultMaxEdge;
    const scale = Math.min(1, maxEdge / Math.max(rawW, rawH));
    this.imgWidth = Math.max(1, Math.round(rawW * scale));
    this.imgHeight = Math.max(1, Math.round(rawH * scale));

    this.canvas.width = this.imgWidth;
    this.canvas.height = this.imgHeight;

    // Always downsample into stagingCanvas if raw dimensions exceed working dimensions
    let uploadSource: TexImageSource = source;
    if (rawW !== this.imgWidth || rawH !== this.imgHeight || this.backend === "canvas2d") {
      if (!this.stagingCanvas) {
        this.stagingCanvas = document.createElement("canvas");
      }
      this.stagingCanvas.width = this.imgWidth;
      this.stagingCanvas.height = this.imgHeight;
      const sctx = this.stagingCanvas.getContext("2d", {
        willReadFrequently: this.backend === "canvas2d",
      });
      if (sctx) {
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = "high";
        sctx.drawImage(source, 0, 0, this.imgWidth, this.imgHeight);
        uploadSource = this.stagingCanvas;
        if (this.backend === "canvas2d") {
          this.sourcePixels = sctx.getImageData(
            0,
            0,
            this.imgWidth,
            this.imgHeight,
          ).data;
        }
      }
    }

    if (
      this.backend === "webgl2" &&
      this.gl &&
      !this.gl.isContextLost() &&
      this.imageTex
    ) {
      const gl = this.gl;
      gl.viewport(0, 0, this.imgWidth, this.imgHeight);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        uploadSource,
      );
    }

    return { width: this.imgWidth, height: this.imgHeight };
  }

  public render(preset: UnifiedPreset, options: RenderOptions): void {
    if (this.disposed || this.imgWidth === 0 || this.imgHeight === 0) return;

    const lutRgba = buildCombinedCurveLutRgba(preset.light.tone_curve);

    if (this.backend === "webgl2" && this.gl && this.program && this.lutTex) {
      this.renderWebGL2(preset, options, lutRgba);
    } else if (this.ctx2d && this.sourcePixels) {
      this.renderCanvas2D(preset, options, lutRgba);
    }
  }

  private renderWebGL2(
    preset: UnifiedPreset,
    options: RenderOptions,
    lutRgba: Uint8Array,
  ): void {
    const gl = this.gl!;
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, this.imgWidth, this.imgHeight);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    // Ensure source image texture is bound to unit 0
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);

    // Upload 256×1 LUT to unit 1
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      lutRgba,
    );

    const u = (name: string) => this.uniforms.get(name) ?? null;

    const viewMode = resolveViewMode(options);
    const bw = options.bwWeights ?? { red: 0.2126, green: 0.7152, blue: 0.0722 };
    const testEv = options.testExposure ?? 0;

    gl.uniform1f(u("u_splitRatio"), clamp(options.splitRatio, 0, 1));
    gl.uniform1f(u("u_compareOriginal"), options.compareOriginal ? 1.0 : 0.0);
    gl.uniform1i(u("u_viewMode"), VIEW_MODE_INDEX[viewMode]);
    gl.uniform3f(u("u_bwWeights"), bw.red, bw.green, bw.blue);
    gl.uniform1f(u("u_showClipping"), options.showClipping ? 1.0 : 0.0);
    gl.uniform1f(u("u_squintRadius"), clamp(options.squintRadius ?? 12, 0, 24));
    gl.uniform1f(u("u_squintMono"), options.squintMonochrome ? 1.0 : 0.0);

    gl.uniform1f(u("u_exposure"), preset.light.exposure + testEv);
    gl.uniform1f(u("u_contrast"), preset.light.contrast / 100);
    gl.uniform1f(u("u_highlights"), preset.light.highlights / 100);
    gl.uniform1f(u("u_shadows"), preset.light.shadows / 100);
    gl.uniform1f(u("u_whites"), preset.light.whites / 100);
    gl.uniform1f(u("u_blacks"), preset.light.blacks / 100);

    gl.uniform1f(u("u_temp"), preset.color.white_balance.temperature / 100);
    gl.uniform1f(u("u_tint"), preset.color.white_balance.tint / 100);
    gl.uniform1f(u("u_vibrance"), preset.color.vibrance / 100);
    gl.uniform1f(u("u_saturation"), preset.color.saturation / 100);

    const hslFlat = new Float32Array(24);
    HSL_COLOR_KEYS.forEach((key, idx) => {
      const ch = preset.color.hsl[key];
      hslFlat[idx * 3 + 0] = ch.hue / 100;
      hslFlat[idx * 3 + 1] = ch.saturation / 100;
      hslFlat[idx * 3 + 2] = ch.luminance / 100;
    });
    gl.uniform3fv(u("u_hsl"), hslFlat);

    const cg = preset.color.color_grading;
    gl.uniform3f(
      u("u_cgShadows"),
      cg.shadows.hue / 360,
      cg.shadows.saturation / 100,
      cg.shadows.luminance / 100,
    );
    gl.uniform3f(
      u("u_cgMidtones"),
      cg.midtones.hue / 360,
      cg.midtones.saturation / 100,
      cg.midtones.luminance / 100,
    );
    gl.uniform3f(
      u("u_cgHighlights"),
      cg.highlights.hue / 360,
      cg.highlights.saturation / 100,
      cg.highlights.luminance / 100,
    );
    gl.uniform1f(u("u_cgBlending"), cg.blending / 100);
    gl.uniform1f(u("u_cgBalance"), cg.balance / 100);

    gl.uniform1f(u("u_clarity"), preset.effects.clarity / 100);
    gl.uniform1f(u("u_dehaze"), preset.effects.dehaze / 100);
    gl.uniform4f(
      u("u_vignette"),
      preset.effects.vignette.amount / 100,
      preset.effects.vignette.midpoint / 100,
      preset.effects.vignette.roundness / 100,
      preset.effects.vignette.feather / 100,
    );
    gl.uniform1f(
      u("u_vigHighlights"),
      preset.effects.vignette.highlights / 100,
    );
    gl.uniform3f(
      u("u_grain"),
      preset.effects.grain.amount / 100,
      preset.effects.grain.size / 100,
      preset.effects.grain.roughness / 100,
    );
    gl.uniform2f(u("u_resolution"), this.imgWidth, this.imgHeight);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private renderCanvas2D(
    preset: UnifiedPreset,
    options: RenderOptions,
    lutRgba: Uint8Array,
  ): void {
    const ctx = this.ctx2d!;
    const src = this.sourcePixels!;
    const w = this.imgWidth;
    const h = this.imgHeight;
    const outImg = ctx.createImageData(w, h);
    const dst = outImg.data;

    const splitX = Math.round(clamp(options.splitRatio, 0, 1) * w);
    const viewMode = resolveViewMode(options);
    const viewModeIdx = VIEW_MODE_INDEX[viewMode];
    const bw = options.bwWeights ?? { red: 0.2126, green: 0.7152, blue: 0.0722 };
    const showClipping = Boolean(options.showClipping);
    const squintMono = Boolean(options.squintMonochrome);
    const squintRad = Math.round(clamp(options.squintRadius ?? 12, 0, 24));
    const expMul = 2 ** (preset.light.exposure + (options.testExposure ?? 0));
    const contrastF =
      1 +
      (preset.light.contrast / 100) * 0.65 +
      (preset.effects.clarity / 100) * 0.18;
    const hiAmt = (preset.light.highlights / 100) * 0.32;
    const shAmt = (preset.light.shadows / 100) * 0.32;
    const whAmt = (preset.light.whites / 100) * 0.18;
    const blAmt = (preset.light.blacks / 100) * 0.18;
    const temp = preset.color.white_balance.temperature / 100;
    const tint = preset.color.white_balance.tint / 100;
    const wbR = Math.max(0.2, 1 + temp * 0.28 + tint * 0.12);
    const wbG = Math.max(0.2, 1 - tint * 0.18);
    const wbB = Math.max(0.2, 1 - temp * 0.28 + tint * 0.12);
    const vib = preset.color.vibrance / 100;
    const sat = preset.color.saturation / 100;
    const dehaze = preset.effects.dehaze / 100;
    const vigAmt = preset.effects.vignette.amount / 100;
    const vigMid = 0.25 + (preset.effects.vignette.midpoint / 100) * 0.95;
    const vigFea = Math.max(
      0.08,
      (preset.effects.vignette.feather / 100) * 0.95,
    );
    const grainAmt = preset.effects.grain.amount / 100;

    const hslActive = HSL_COLOR_KEYS.some((k) => {
      const ch = preset.color.hsl[k];
      return ch.hue !== 0 || ch.saturation !== 0 || ch.luminance !== 0;
    });
    const hslVals = HSL_COLOR_KEYS.map((k) => [
      preset.color.hsl[k].hue / 100,
      preset.color.hsl[k].saturation / 100,
      preset.color.hsl[k].luminance / 100,
    ]);

    const cg = preset.color.color_grading;
    const shRgb = hslToRgbCpu(cg.shadows.hue / 360, 1, 0.5);
    const midRgb = hslToRgbCpu(cg.midtones.hue / 360, 1, 0.5);
    const hiRgb = hslToRgbCpu(cg.highlights.hue / 360, 1, 0.5);
    const pivot = clamp(0.5 - (cg.balance / 100) * 0.25, 0.15, 0.85);

    for (let y = 0; y < h; y++) {
      const ny = (y / h - 0.5) * 2;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let r = src[i] / 255;
        let g = src[i + 1] / 255;
        let b = src[i + 2] / 255;

        if (!options.compareOriginal && x >= splitX) {
          // WB
          r *= wbR;
          g *= wbG;
          b *= wbB;
          // Exposure
          r = clamp(r * expMul, 0, 1);
          g = clamp(g * expMul, 0, 1);
          b = clamp(b * expMul, 0, 1);
          // Tone masks
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const delta =
            shAmt * (1 - luma) ** 2.2 +
            hiAmt * luma ** 2.2 +
            blAmt * (1 - luma) ** 4 +
            whAmt * luma ** 4;
          r = clamp((r + delta - 0.5) * contrastF + 0.5, 0, 1);
          g = clamp((g + delta - 0.5) * contrastF + 0.5, 0, 1);
          b = clamp((b + delta - 0.5) * contrastF + 0.5, 0, 1);

          if (Math.abs(dehaze) > 0.001) {
            const denom = Math.max(0.55, 1 - dehaze * 0.12);
            r = clamp((r - dehaze * 0.06) / denom, 0, 1);
            g = clamp((g - dehaze * 0.06) / denom, 0, 1);
            b = clamp((b - dehaze * 0.06) / denom, 0, 1);
          }

          // Curve LUT
          r = lutRgba[Math.round(r * 255) * 4 + 0] / 255;
          g = lutRgba[Math.round(g * 255) * 4 + 1] / 255;
          b = lutRgba[Math.round(b * 255) * 4 + 2] / 255;

          // Vibrance & Saturation
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const totalSat = Math.max(
            0,
            1 + sat + vib * (1 - (maxC - minC)) * 0.75,
          );
          const lSat = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = clamp(lSat + (r - lSat) * totalSat, 0, 1);
          g = clamp(lSat + (g - lSat) * totalSat, 0, 1);
          b = clamp(lSat + (b - lSat) * totalSat, 0, 1);

          // HSL
          if (hslActive) {
            const [hh, ss, ll] = rgbToHslCpu(r, g, b);
            if (ss > 0.015) {
              const hDeg = hh * 360;
              let dH = 0;
              let dS = 0;
              let dL = 0;
              for (let k = 0; k < 8; k++) {
                const wt = hueWeightCpu(hDeg, HSL_CENTERS[k], HSL_WIDTHS[k]);
                dH += hslVals[k][0] * wt;
                dS += hslVals[k][1] * wt;
                dL += hslVals[k][2] * wt;
              }
              [r, g, b] = hslToRgbCpu(
                hh + dH * 0.085,
                clamp(ss * (1 + dS * 0.85), 0, 1),
                clamp(ll + dL * 0.22, 0, 1),
              );
            }
          }

          // 3-Way Color Grading
          const cgL = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const wSh = clamp((pivot - cgL) / pivot, 0, 1) ** 1.6;
          const wHi = clamp((cgL - pivot) / (1 - pivot), 0, 1) ** 1.6;
          const wMid = clamp(1 - wSh - wHi, 0, 1);

          r = clamp(
            r +
              (shRgb[0] - 0.5) * (cg.shadows.saturation / 100) * 0.35 * wSh +
              (midRgb[0] - 0.5) * (cg.midtones.saturation / 100) * 0.32 * wMid +
              (hiRgb[0] - 0.5) * (cg.highlights.saturation / 100) * 0.35 * wHi,
            0,
            1,
          );
          g = clamp(
            g +
              (shRgb[1] - 0.5) * (cg.shadows.saturation / 100) * 0.35 * wSh +
              (midRgb[1] - 0.5) * (cg.midtones.saturation / 100) * 0.32 * wMid +
              (hiRgb[1] - 0.5) * (cg.highlights.saturation / 100) * 0.35 * wHi,
            0,
            1,
          );
          b = clamp(
            b +
              (shRgb[2] - 0.5) * (cg.shadows.saturation / 100) * 0.35 * wSh +
              (midRgb[2] - 0.5) * (cg.midtones.saturation / 100) * 0.32 * wMid +
              (hiRgb[2] - 0.5) * (cg.highlights.saturation / 100) * 0.35 * wHi,
            0,
            1,
          );

          // Vignette
          if (Math.abs(vigAmt) > 0.001) {
            const nx = (x / w - 0.5) * 2;
            const dist = Math.hypot(nx, ny);
            const t = clamp(
              (dist - (vigMid - vigFea * 0.5)) / (vigFea * 1.35),
              0,
              1,
            );
            const mask = t * t * (3 - 2 * t);
            const f = 1 + vigAmt * mask * 0.85;
            r = clamp(r * f, 0, 1);
            g = clamp(g * f, 0, 1);
            b = clamp(b * f, 0, 1);
          }

          // Grain
          if (grainAmt > 0.001) {
            const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
            const gn = (n - 0.5) * grainAmt * 0.2;
            r = clamp(r + gn, 0, 1);
            g = clamp(g + gn, 0, 1);
            b = clamp(b + gn, 0, 1);
          }
        }

        const isOriginal = options.compareOriginal || x < splitX;

        if (!isOriginal) {
          if (viewModeIdx === 1) {
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            r = lum;
            g = lum;
            b = lum;
          } else if (viewModeIdx === 2) {
            const mixed = clamp(r * bw.red + g * bw.green + b * bw.blue, 0, 1);
            r = mixed;
            g = mixed;
            b = mixed;
          } else if (viewModeIdx === 3) {
            g = r;
            b = r;
          } else if (viewModeIdx === 4) {
            r = g;
            b = g;
          } else if (viewModeIdx === 5) {
            r = b;
            g = b;
          } else if (viewModeIdx === 6) {
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            if (lum < 0.02) [r, g, b] = [0.36, 0.07, 0.56];
            else if (lum < 0.1) [r, g, b] = [0.08, 0.24, 0.78];
            else if (lum < 0.2) [r, g, b] = [0.1, 0.62, 0.86];
            else if (lum < 0.42) [r, g, b] = [0.32, 0.32, 0.32];
            else if (lum < 0.48) [r, g, b] = [0.14, 0.78, 0.28];
            else if (lum < 0.52) [r, g, b] = [0.52, 0.52, 0.52];
            else if (lum < 0.58) [r, g, b] = [0.72, 0.72, 0.72];
            else if (lum < 0.68) [r, g, b] = [0.95, 0.64, 0.72];
            else if (lum < 0.85) [r, g, b] = [0.84, 0.84, 0.84];
            else if (lum < 0.94) [r, g, b] = [0.98, 0.86, 0.14];
            else if (lum < 0.98) [r, g, b] = [0.98, 0.48, 0.1];
            else [r, g, b] = [0.96, 0.1, 0.1];
          } else if (viewModeIdx === 7 && squintMono) {
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            r = lum;
            g = lum;
            b = lum;
          }
        } else if (viewModeIdx === 1) {
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = lum;
          g = lum;
          b = lum;
        } else if (viewModeIdx === 3) {
          g = r;
          b = r;
        } else if (viewModeIdx === 4) {
          r = g;
          b = g;
        } else if (viewModeIdx === 5) {
          r = b;
          g = b;
        }

        if (showClipping && viewModeIdx !== 6) {
          const hiMax = Math.max(r, g, b);
          const loMin = Math.min(r, g, b);
          if (hiMax > 0.99) {
            r = 1.0;
            g = 0.12;
            b = 0.12;
          } else if (loMin < 0.01) {
            r = 0.0;
            g = 0.38;
            b = 1.0;
          }
        }

        dst[i] = Math.round(r * 255);
        dst[i + 1] = Math.round(g * 255);
        dst[i + 2] = Math.round(b * 255);
        dst[i + 3] = 255;
      }
    }

    ctx.putImageData(outImg, 0, 0);

    // Canvas 2D fallback Gaussian blur for Squint Test
    if (viewModeIdx === 7 && squintRad > 0 && !options.compareOriginal) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, w - splitX, h);
      ctx.clip();
      ctx.filter = `blur(${squintRad}px)`;
      ctx.drawImage(this.canvas, 0, 0);
      ctx.restore();
    }
  }

  private cleanupWebGL2(): void {
    const gl = this.gl;
    if (!gl) return;
    if (!gl.isContextLost()) {
      if (this.imageTex) gl.deleteTexture(this.imageTex);
      if (this.lutTex) gl.deleteTexture(this.lutTex);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.program) gl.deleteProgram(this.program);
    }
    // Note: Do NOT call WEBGL_lose_context.loseContext() here — in React 19
    // StrictMode, effects mount -> cleanup -> remount on the same <canvas> DOM
    // node, and loseContext() permanently poisons the canvas's WebGL2 context.
    this.imageTex = null;
    this.lutTex = null;
    this.vbo = null;
    this.vao = null;
    this.program = null;
    this.gl = null;
    this.uniforms.clear();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cleanupWebGL2();
    this.ctx2d = null;
    this.stagingCanvas = null;
    this.sourcePixels = null;
  }
}
