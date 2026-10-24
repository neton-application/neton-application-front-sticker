export const MAX_STICKER_DIMENSION = 512;
export const MAX_STICKER_BYTES = 500 * 1024;

export class StickerImageError extends Error {
  constructor(public readonly code: "imageFormat" | "imageDimensions" | "imageSize" | "imageUnreadable") { super(code); }
}

export function validateImageDimensions(width: number, height: number) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= MAX_STICKER_DIMENSION)) {
    throw new StickerImageError("imageDimensions");
  }
}

export function validateImageSize(size: number) {
  if (size > MAX_STICKER_BYTES) throw new StickerImageError("imageSize");
}

// Container hints are only a preflight check, never proof of server acceptance.
export function inspectImage(bytes: Uint8Array): { mimeType: "image/png" | "image/webp"; animated: boolean } {
  const tag = (offset: number, length = 4) => String.fromCharCode(...bytes.subarray(offset, offset + length));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)) {
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const length = view.getUint32(offset);
      if (offset + 12 + length > bytes.length) throw new StickerImageError("imageUnreadable");
      if (tag(offset + 4) === "acTL") throw new StickerImageError("imageFormat");
      offset += 12 + length;
    }
    return { mimeType: "image/png", animated: false };
  }
  if (tag(0) === "RIFF" && tag(8) === "WEBP") {
    let animated = false;
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const length = view.getUint32(offset + 4, true), chunk = tag(offset);
      if (offset + 8 + length > bytes.length) throw new StickerImageError("imageUnreadable");
      if (chunk === "ANIM" || chunk === "ANMF" || (chunk === "VP8X" && length > 0 && (bytes[offset + 8] & 2) !== 0)) animated = true;
      offset += 8 + length + (length % 2);
    }
    return { mimeType: "image/webp", animated };
  }
  throw new StickerImageError("imageFormat");
}

export async function validateStickerImage(file: Blob): Promise<void> {
  validateImageSize(file.size);
  const info = inspectImage(new Uint8Array(await file.arrayBuffer()));
  const url = URL.createObjectURL(new Blob([file], { type: info.mimeType }));
  try {
    await new Promise<void>((resolve, reject) => {
      const image = new Image();
      const finish = (error?: unknown) => {
        clearTimeout(timeout); image.onload = null; image.onerror = null; image.src = "";
        if (error) reject(error); else resolve();
      };
      const timeout = setTimeout(() => finish(new StickerImageError("imageUnreadable")), 20_000);
      image.onerror = () => finish(new StickerImageError("imageUnreadable"));
      image.onload = () => {
        try { validateImageDimensions(image.naturalWidth, image.naturalHeight); finish(); }
        catch (error) { finish(error); }
      };
      image.src = url;
    });
  } finally { URL.revokeObjectURL(url); }
}
