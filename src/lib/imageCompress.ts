import { sanitizeSvgDataUrl } from "./svgSanitizer";

export interface ImageCompressOptions {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
}

/**
 * Compresses an uploaded image file client-side for crisp A4 print output
 * while keeping localStorage / IndexedDB usage dramatically smaller.
 * Preserves PNG transparency when the source image is PNG/WebP and sanitizes SVGs.
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: ImageCompressOptions
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Nie udało się odczytać pliku obrazu."));
    };
    reader.onerror = () => reject(new Error("Błąd odczytu pliku obrazu."));
    reader.readAsDataURL(file);
  });

  // SVGs stay crisp and tiny, but MUST pass defensive sanitization first
  if (file.type === "image/svg+xml") {
    const safeSvg = sanitizeSvgDataUrl(rawDataUrl);
    if (!safeSvg.ok || !safeSvg.dataUrl) {
      throw new Error(safeSvg.reason || "Niebezpieczny lub nieprawidłowy plik SVG.");
    }
    return safeSvg.dataUrl;
  }

  if (typeof window === "undefined" || typeof Image === "undefined") {
    return rawDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Nieprawidłowy format obrazu."));
      el.src = rawDataUrl;
    });

    const scale = Math.min(
      1,
      options.maxWidth / Math.max(1, img.naturalWidth),
      options.maxHeight / Math.max(1, img.naturalHeight)
    );
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    // Skip re-encoding already tiny images
    if (scale === 1 && file.size <= 140 * 1024) {
      return rawDataUrl;
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawDataUrl;

    const wantsTransparency =
      file.type === "image/png" || file.type === "image/webp";
    if (!wantsTransparency) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const quality = options.quality ?? 0.84;
    const mimeType = wantsTransparency ? "image/webp" : "image/jpeg";
    const compressed = canvas.toDataURL(mimeType, quality);

    // Keep whichever is smaller (never bloat an already-optimized image)
    return compressed.length < rawDataUrl.length ? compressed : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}
