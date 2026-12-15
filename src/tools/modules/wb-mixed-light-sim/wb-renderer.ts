/**
 * White Balance & Mixed-Light Cast Simulator — WebGL2 Renderer (+ Canvas 2D Fallback)
 *
 * Pure TypeScript, zero React dependencies.
 * Single-fragment-shader linear-light optical pipeline:
 *   sRGB -> Linear -> Dual-Light Spatial Cast -> Camera WB Inverse Adaptation -> Linear -> sRGB
 *
 * Also exposes `samplePreWbLinearPatch(u, v, state)` for exact 5×5 WB Eyedropper calibration.
 */

import type {
  ImageSource,
  RendererBackend,
} from "@tools/shared/renderer/grading-renderer";
import {
  cameraWbLinearGain,
  clamp,
  evaluateSpatialWeight,
  lightEffectiveGain,
  linearToSrgb,
  srgbToLinear,
  type SpatialBlendMode,
  type WbSimState,
} from "./wb-optics";

export interface WbRenderOptions {
  /** 0..1 split position (left = original, right = simulated). 0 = full simulated. */
  splitRatio: number;
  /** When true, displays unmodified original image across full canvas. */
  compareOriginal: boolean;
}

const BLEND_MODE_INDEX: Record<SpatialBlendMode, number> = {
  gradient: 0,
  radial: 1,
  luma: 2,
};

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
uniform float u_aspect;
uniform float u_splitRatio;
uniform float u_compareOriginal;

uniform vec3 u_lightAGain;
uniform vec3 u_lightBGain;
uniform vec3 u_cameraWbGain;

uniform int u_blendMode;
uniform float u_angleRad;
uniform float u_position;
uniform float u_softness;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_lumaPivot;

const vec3 LUMA_COEFF = vec3(0.2126, 0.7152, 0.0722);

vec3 srgbToLin(vec3 c) {
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(hi, lo, lessThanEqual(c, vec3(0.04045)));
}

vec3 linToSrgb(vec3 c) {
  vec3 clamped = clamp(c, 0.0, 1.0);
  vec3 lo = clamped * 12.92;
  vec3 hi = 1.055 * pow(clamped, vec3(1.0 / 2.4)) - 0.055;
  return mix(hi, lo, lessThanEqual(clamped, vec3(0.0031308)));
}

float evalSpatialWeight(vec2 uv, float linearLuma) {
  if (u_blendMode == 0) {
    // Gradient: 0 deg => Light B left, Light A right
    vec2 dir = vec2(cos(u_angleRad), sin(u_angleRad));
    float proj = dot(uv - vec2(0.5), dir) + 0.5;
    float halfFeather = max(0.015, u_softness * 0.45);
    return smoothstep(u_position - halfFeather, u_position + halfFeather, proj);
  }
  if (u_blendMode == 1) {
    // Radial spotlight (aspect-corrected)
    float safeAspect = max(0.25, u_aspect);
    vec2 delta = vec2((uv.x - u_center.x) * safeAspect, uv.y - u_center.y);
    float dist = length(delta);
    float radius = u_radius * 0.72 * max(1.0, safeAspect * 0.75);
    float feather = max(0.02, u_softness * radius * 0.85);
    return 1.0 - smoothstep(max(0.0, radius - feather * 0.5), radius + feather * 0.5, dist);
  }
  // Luma: highlights -> Light A, shadows -> Light B
  float perceptualLuma = sqrt(clamp(linearLuma, 0.0, 1.0));
  float halfFeather = max(0.03, u_softness * 0.42);
  return smoothstep(u_lumaPivot - halfFeather, u_lumaPivot + halfFeather, perceptualLuma);
}

void main() {
  vec4 texel = texture(u_image, v_uv);
  vec3 origSrgb = texel.rgb;

  if (u_compareOriginal > 0.5 || (u_splitRatio > 0.001 && v_uv.x < u_splitRatio)) {
    outColor = vec4(origSrgb, 1.0);
    return;
  }

  vec3 lin = srgbToLin(origSrgb);
  float linearLuma = dot(lin, LUMA_COEFF);

  float w = evalSpatialWeight(v_uv, linearLuma);
  vec3 sceneGain = mix(u_lightBGain, u_lightAGain, w);

  // Apply mixed-light scene cast first, then inverse camera WB chromatic adaptation
  vec3 outLin = lin * sceneGain * u_cameraWbGain;

  // Gentle highlight shoulder above 0.96 to preserve chromaticity roll-off without harsh channel clipping
  vec3 shoulder = 0.96 + 0.04 * tanh(max(outLin - 0.96, vec3(0.0)) / 0.16);
  outLin = mix(outLin, shoulder, greaterThan(outLin, vec3(0.96)));

  outColor = vec4(linToSrgb(outLin), 1.0);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function getSourceDimensions(source: ImageSource): {
  width: number;
  height: number;
} {
  if (source instanceof HTMLImageElement) {
    return {
      width: source.naturalWidth || source.width || 1,
      height: source.naturalHeight || source.height || 1,
    };
  }
  return {
    width: source.width || 1,
    height: source.height || 1,
  };
}

interface UniformLocations {
  u_image: WebGLUniformLocation | null;
  u_aspect: WebGLUniformLocation | null;
  u_splitRatio: WebGLUniformLocation | null;
  u_compareOriginal: WebGLUniformLocation | null;
  u_lightAGain: WebGLUniformLocation | null;
  u_lightBGain: WebGLUniformLocation | null;
  u_cameraWbGain: WebGLUniformLocation | null;
  u_blendMode: WebGLUniformLocation | null;
  u_angleRad: WebGLUniformLocation | null;
  u_position: WebGLUniformLocation | null;
  u_softness: WebGLUniformLocation | null;
  u_center: WebGLUniformLocation | null;
  u_radius: WebGLUniformLocation | null;
  u_lumaPivot: WebGLUniformLocation | null;
}

export class WbMixedLightRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private backend: RendererBackend = "canvas2d";

  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private texture: WebGLTexture | null = null;
  private uniforms: UniformLocations | null = null;

  private sourceWidth = 0;
  private sourceHeight = 0;
  private sourceCanvas: HTMLCanvasElement | null = null;
  private sourceImageData: ImageData | null = null;
  private outputImageData: ImageData | null = null;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.initBackend();
  }

  public getBackend(): RendererBackend {
    return this.backend;
  }

  public getDimensions(): { width: number; height: number } {
    return { width: this.sourceWidth, height: this.sourceHeight };
  }

  private initBackend(): void {
    try {
      const gl = this.canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: "high-performance",
      });
      if (gl && this.initWebGL2(gl)) {
        this.gl = gl;
        this.backend = "webgl2";
        return;
      }
    } catch {
      // Fall back to Canvas 2D
    }

    this.ctx2d = this.canvas.getContext("2d", { willReadFrequently: true });
    this.backend = "canvas2d";
  }

  private initWebGL2(gl: WebGL2RenderingContext): boolean {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return false;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return false;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const texture = gl.createTexture();
    if (!vao || !vbo || !texture) {
      if (vao) gl.deleteVertexArray(vao);
      if (vbo) gl.deleteBuffer(vbo);
      if (texture) gl.deleteTexture(texture);
      gl.deleteProgram(program);
      return false;
    }

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null);

    this.program = program;
    this.vao = vao;
    this.vbo = vbo;
    this.texture = texture;
    this.uniforms = {
      u_image: gl.getUniformLocation(program, "u_image"),
      u_aspect: gl.getUniformLocation(program, "u_aspect"),
      u_splitRatio: gl.getUniformLocation(program, "u_splitRatio"),
      u_compareOriginal: gl.getUniformLocation(program, "u_compareOriginal"),
      u_lightAGain: gl.getUniformLocation(program, "u_lightAGain"),
      u_lightBGain: gl.getUniformLocation(program, "u_lightBGain"),
      u_cameraWbGain: gl.getUniformLocation(program, "u_cameraWbGain"),
      u_blendMode: gl.getUniformLocation(program, "u_blendMode"),
      u_angleRad: gl.getUniformLocation(program, "u_angleRad"),
      u_position: gl.getUniformLocation(program, "u_position"),
      u_softness: gl.getUniformLocation(program, "u_softness"),
      u_center: gl.getUniformLocation(program, "u_center"),
      u_radius: gl.getUniformLocation(program, "u_radius"),
      u_lumaPivot: gl.getUniformLocation(program, "u_lumaPivot"),
    };

    return true;
  }

  public setImage(source: ImageSource): void {
    if (this.disposed) return;

    const { width, height } = getSourceDimensions(source);
    this.sourceWidth = width;
    this.sourceHeight = height;

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    // Maintain a CPU pixel copy for instant 5×5 WB Eyedropper sampling & Canvas 2D fallback
    const offscreen = this.sourceCanvas ?? document.createElement("canvas");
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    if (offCtx) {
      offCtx.drawImage(source, 0, 0, width, height);
      this.sourceCanvas = offscreen;
      this.sourceImageData = offCtx.getImageData(0, 0, width, height);
      this.outputImageData = null;
    }

    if (this.gl && this.texture) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        source,
      );
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  public render(state: WbSimState, options: WbRenderOptions): void {
    if (this.disposed || this.sourceWidth <= 0 || this.sourceHeight <= 0)
      return;

    const lightAGain = lightEffectiveGain(state.lightA);
    const lightBGain = lightEffectiveGain(state.lightB);
    const camGain = cameraWbLinearGain(state.cameraKelvin, state.cameraTint);

    if (this.gl && this.program && this.vao && this.texture && this.uniforms) {
      const gl = this.gl;
      const u = this.uniforms;

      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.uniform1i(u.u_image, 0);

      gl.uniform1f(
        u.u_aspect,
        this.sourceWidth / Math.max(1, this.sourceHeight),
      );
      gl.uniform1f(u.u_splitRatio, clamp(options.splitRatio, 0, 1));
      gl.uniform1f(u.u_compareOriginal, options.compareOriginal ? 1 : 0);

      gl.uniform3f(u.u_lightAGain, lightAGain[0], lightAGain[1], lightAGain[2]);
      gl.uniform3f(u.u_lightBGain, lightBGain[0], lightBGain[1], lightBGain[2]);
      gl.uniform3f(u.u_cameraWbGain, camGain[0], camGain[1], camGain[2]);

      gl.uniform1i(u.u_blendMode, BLEND_MODE_INDEX[state.blend.mode]);
      gl.uniform1f(u.u_angleRad, (state.blend.angle * Math.PI) / 180);
      gl.uniform1f(u.u_position, clamp(state.blend.position, 0, 100) / 100);
      gl.uniform1f(u.u_softness, clamp(state.blend.softness, 0, 100) / 100);
      gl.uniform2f(
        u.u_center,
        clamp(state.blend.centerX, 0, 100) / 100,
        clamp(state.blend.centerY, 0, 100) / 100,
      );
      gl.uniform1f(u.u_radius, clamp(state.blend.radius, 10, 100) / 100);
      gl.uniform1f(u.u_lumaPivot, clamp(state.blend.lumaPivot, 10, 90) / 100);

      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return;
    }

    this.renderCanvas2D(state, options, lightAGain, lightBGain, camGain);
  }

  private renderCanvas2D(
    state: WbSimState,
    options: WbRenderOptions,
    lightAGain: [number, number, number],
    lightBGain: [number, number, number],
    camGain: [number, number, number],
  ): void {
    const ctx = this.ctx2d;
    const src = this.sourceImageData;
    if (!ctx || !src) return;

    const w = this.sourceWidth;
    const h = this.sourceHeight;
    const aspect = w / Math.max(1, h);

    if (
      !this.outputImageData ||
      this.outputImageData.width !== w ||
      this.outputImageData.height !== h
    ) {
      this.outputImageData = ctx.createImageData(w, h);
    }

    const srcData = src.data;
    const dstData = this.outputImageData.data;
    const splitX =
      options.splitRatio > 0.001
        ? Math.round(clamp(options.splitRatio, 0, 1) * w)
        : -1;

    if (options.compareOriginal) {
      dstData.set(srcData);
      ctx.putImageData(this.outputImageData, 0, 0);
      return;
    }

    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        const idx = rowOffset + x * 4;
        if (x < splitX) {
          dstData[idx] = srcData[idx];
          dstData[idx + 1] = srcData[idx + 1];
          dstData[idx + 2] = srcData[idx + 2];
          dstData[idx + 3] = 255;
          continue;
        }

        const u = (x + 0.5) / w;
        const lr = srgbToLinear(srcData[idx] / 255);
        const lg = srgbToLinear(srcData[idx + 1] / 255);
        const lb = srgbToLinear(srcData[idx + 2] / 255);
        const luma = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;

        const mixW = evaluateSpatialWeight(u, v, aspect, luma, state.blend);
        const sgR = lightBGain[0] + (lightAGain[0] - lightBGain[0]) * mixW;
        const sgG = lightBGain[1] + (lightAGain[1] - lightBGain[1]) * mixW;
        const sgB = lightBGain[2] + (lightAGain[2] - lightBGain[2]) * mixW;

        let outR = lr * sgR * camGain[0];
        let outG = lg * sgG * camGain[1];
        let outB = lb * sgB * camGain[2];

        if (outR > 0.96) outR = 0.96 + 0.04 * Math.tanh((outR - 0.96) / 0.16);
        if (outG > 0.96) outG = 0.96 + 0.04 * Math.tanh((outG - 0.96) / 0.16);
        if (outB > 0.96) outB = 0.96 + 0.04 * Math.tanh((outB - 0.96) / 0.16);

        dstData[idx] = Math.round(linearToSrgb(outR) * 255);
        dstData[idx + 1] = Math.round(linearToSrgb(outG) * 255);
        dstData[idx + 2] = Math.round(linearToSrgb(outB) * 255);
        dstData[idx + 3] = 255;
      }
    }

    ctx.putImageData(this.outputImageData, 0, 0);
  }

  /**
   * Samples a 5×5 pixel neighborhood around normalized `(u, v)` from the source
   * image, converts to linear light, and applies the active mixed-light scene cast
   * (prior to Camera WB) so the Eyedropper can solve for the exact neutralising
   * `(cameraKelvin, cameraTint)`.
   */
  public samplePreWbLinearPatch(
    u: number,
    v: number,
    state: WbSimState,
  ): { r: number; g: number; b: number; spatialWeight: number } | null {
    const src = this.sourceImageData;
    if (!src || this.sourceWidth <= 0 || this.sourceHeight <= 0) return null;

    const w = this.sourceWidth;
    const h = this.sourceHeight;
    const aspect = w / Math.max(1, h);
    const cx = Math.round(clamp(u, 0, 1) * (w - 1));
    const cy = Math.round(clamp(v, 0, 1) * (h - 1));

    const lightAGain = lightEffectiveGain(state.lightA);
    const lightBGain = lightEffectiveGain(state.lightB);

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let sumW = 0;
    let count = 0;

    for (let dy = -2; dy <= 2; dy++) {
      const py = clamp(cy + dy, 0, h - 1);
      const pv = (py + 0.5) / h;
      for (let dx = -2; dx <= 2; dx++) {
        const px = clamp(cx + dx, 0, w - 1);
        const pu = (px + 0.5) / w;
        const idx = (py * w + px) * 4;

        const lr = srgbToLinear(src.data[idx] / 255);
        const lg = srgbToLinear(src.data[idx + 1] / 255);
        const lb = srgbToLinear(src.data[idx + 2] / 255);
        const luma = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;

        const mixW = evaluateSpatialWeight(pu, pv, aspect, luma, state.blend);
        const sgR = lightBGain[0] + (lightAGain[0] - lightBGain[0]) * mixW;
        const sgG = lightBGain[1] + (lightAGain[1] - lightBGain[1]) * mixW;
        const sgB = lightBGain[2] + (lightAGain[2] - lightBGain[2]) * mixW;

        sumR += lr * sgR;
        sumG += lg * sgG;
        sumB += lb * sgB;
        sumW += mixW;
        count++;
      }
    }

    if (count === 0) return null;
    return {
      r: sumR / count,
      g: sumG / count,
      b: sumB / count,
      spatialWeight: sumW / count,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.gl) {
      const gl = this.gl;
      if (this.texture) gl.deleteTexture(this.texture);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.program) gl.deleteProgram(this.program);
      this.texture = null;
      this.vbo = null;
      this.vao = null;
      this.program = null;
      this.uniforms = null;
      this.gl = null;
    }

    this.ctx2d = null;
    this.sourceCanvas = null;
    this.sourceImageData = null;
    this.outputImageData = null;
  }
}
