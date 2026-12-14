/**
 * Local Image Decoder & Downsampler for Real-Time Grading
 *
 * Pure TypeScript, zero React dependencies.
 * Decodes user-selected JPG / PNG / WebP files onto an offscreen canvas with
 * long edge capped at `MAX_PREVIEW_LONG_EDGE` (2048px) and revokes the Object
 * URL strictly after pixel copy completes.
 */

export const MAX_PREVIEW_LONG_EDGE = 2048;

const IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;

export interface LoadedPreviewImage {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

export function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith("image/")) {
    return true;
  }
  return IMAGE_EXT_RE.test(file.name);
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error("Decoded image has zero dimensions."));
      }
    };
    img.onerror = () => {
      reject(new Error("Browser failed to decode the selected image file."));
    };
    img.src = url;
  });
}

/**
 * Decodes a local image File and downsamples it to an offscreen HTMLCanvasElement
 * whose long edge does not exceed `maxLongEdge` (default 2048px).
 */
export async function loadLocalImageFile(
  file: File,
  maxLongEdge = MAX_PREVIEW_LONG_EDGE,
): Promise<LoadedPreviewImage> {
  if (!isSupportedImageFile(file)) {
    throw new Error(`Unsupported image format: ${file.name}`);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    if (typeof img.decode === "function") {
      try {
        await img.decode();
      } catch {
        // onload already succeeded; continue with decoded bitmap
      }
    }

    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;
    if (originalWidth <= 0 || originalHeight <= 0) {
      throw new Error("Image dimensions are invalid (0×0).");
    }

    const scale = Math.min(
      1,
      maxLongEdge / Math.max(originalWidth, originalHeight),
    );
    const width = Math.max(1, Math.round(originalWidth * scale));
    const height = Math.max(1, Math.round(originalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Failed to acquire offscreen 2D canvas context.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    return {
      canvas,
      width,
      height,
      originalWidth,
      originalHeight,
    };
  } finally {
    // Safe to revoke immediately after pixels are rasterized into the offscreen canvas
    URL.revokeObjectURL(objectUrl);
  }
}
