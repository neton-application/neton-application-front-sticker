import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectImage, StickerImageError, validateImageSize, validateImageDimensions, validateStickerImage } from "../src/lib/image-validation";
import en from "../src/locales/en-US";
import zh from "../src/locales/zh-CN";

test("v1 bounding box accepts rectangles without requiring a square", () => {
  for (const [width, height] of [[320, 180], [512, 256], [256, 512], [512, 512], [1, 1]]) {
    assert.doesNotThrow(() => validateImageDimensions(width, height));
  }
  for (const [width, height] of [[513, 256], [320, 513], [513, 513], [0, 180], [-1, 180], [NaN, 180], [320.5, 180]]) {
    assert.throws(() => validateImageDimensions(width, height), (e: unknown) => e instanceof StickerImageError && e.code === "imageDimensions");
  }
});

test("500 KiB image limit is inclusive; static 100 KiB recommendation is advisory", () => {
  for (const size of [102_400, 102_401, 512_000]) assert.doesNotThrow(() => validateImageSize(size));
  assert.throws(() => validateImageSize(512_001), (e: unknown) => e instanceof StickerImageError && e.code === "imageSize");
});

test("oversized static and animated files are rejected before reading or decoding", async () => {
  for (const type of ["image/png", "image/webp"]) {
    const file = new Blob([new Uint8Array(512_001)], { type });
    file.arrayBuffer = async () => { throw new Error("Oversized file must not be read"); };
    await assert.rejects(validateStickerImage(file), (e: unknown) => e instanceof StickerImageError && e.code === "imageSize");
  }
});

test("container inspection recognizes PNG, rejects APNG and detects Animated WebP", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  assert.deepEqual(inspectImage(png), { mimeType: "image/png", animated: false });
  const actl = Buffer.alloc(12); actl.write("acTL", 4);
  assert.throws(() => inspectImage(Buffer.concat([png.subarray(0, 8), actl])), StickerImageError);
  const webp = Buffer.alloc(30); webp.write("RIFF"); webp.writeUInt32LE(22, 4); webp.write("WEBPVP8X", 8); webp.writeUInt32LE(10, 16);
  assert.deepEqual(inspectImage(webp), { mimeType: "image/webp", animated: false });
  webp[20] = 2;
  assert.deepEqual(inspectImage(webp), { mimeType: "image/webp", animated: true });
  assert.throws(() => inspectImage(Buffer.from("GIF89a")), StickerImageError);
  assert.throws(() => inspectImage(png.subarray(0, 25)), StickerImageError);
});

test("constraint and validation translations have matching locale keys", () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  for (const key of ["imageConstraints", "animationServerCheck", "imageFormat", "imageDimensions", "imageSize", "imageUnreadable"]) {
    assert.ok(en[key]); assert.ok(zh[key]);
  }
});
