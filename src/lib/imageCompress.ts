/**
 * Client-side HD image compressor (zero paid storage, instant upload).
 * Resizes uploaded hotel/room photos cleanly via <canvas> into crisp WebP/JPEG data URLs (~50-120 KB).
 */

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1280,
  quality = 0.78
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, or WebP).");
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image file"));
    el.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Prefer WebP when supported, fallback to JPEG
  let compressed = canvas.toDataURL("image/webp", quality);
  if (!compressed.startsWith("data:image/webp")) {
    compressed = canvas.toDataURL("image/jpeg", quality);
  }
  if (compressed.length > 420_000) {
    compressed = canvas.toDataURL("image/jpeg", 0.65);
  }
  return compressed;
}
