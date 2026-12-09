import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { assertSafeRasterImage, IMAGE_UPLOAD_ERROR, normalizeSafeRaster } from "./media-upload-path";

const ONE_PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type), data])) >>> 0);
  return Buffer.concat([length, Buffer.from(type), data, crc]);
}

function pngWithChunkBeforeIdat(type: string, data: Buffer): Buffer {
  const idat = ONE_PIXEL_PNG.indexOf("IDAT");
  expect(idat).toBeGreaterThan(8);
  return Buffer.concat([ONE_PIXEL_PNG.subarray(0, idat - 4), pngChunk(type, data), ONE_PIXEL_PNG.subarray(idat - 4)]);
}

describe("normalizeSafeRaster", () => {
  it("accepts a plain PNG", () => {
    const safe = normalizeSafeRaster(ONE_PIXEL_PNG);
    expect(safe?.ext).toBe(".png");
    expect(safe?.bytes.equals(ONE_PIXEL_PNG)).toBe(true);
  });

  it("strips a ChatGPT-style SVG thumbnail from a real PNG and keeps the image", () => {
    const embedded = pngWithChunkBeforeIdat(
      "caBX",
      Buffer.from('bfdbimage/svg+xml\0<svg width="716" height="716" xmlns="http://www.w3.org/2000/svg"></svg>'),
    );
    const safe = assertSafeRasterImage(embedded, "chatgpt.png");
    expect(safe.subarray(0, 8).equals(ONE_PIXEL_PNG.subarray(0, 8))).toBe(true);
    expect(safe.toString("latin1").toLowerCase().includes("<svg")).toBe(false);
    expect(safe.toString("latin1").includes("IDAT")).toBe(true);
    expect(safe.toString("latin1").includes("caBX")).toBe(false);
  });

  it("drops HTML appended after the PNG end marker", () => {
    const polyglot = Buffer.concat([ONE_PIXEL_PNG, Buffer.from("<html><script>alert(1)</script></html>")]);
    const safe = assertSafeRasterImage(polyglot, "photo.png");
    expect(safe.toString("latin1").toLowerCase().includes("<html")).toBe(false);
    expect(safe.toString("latin1").toLowerCase().includes("<script")).toBe(false);
    expect(safe.subarray(safe.length - 4).toString("hex")).toBe(ONE_PIXEL_PNG.subarray(ONE_PIXEL_PNG.length - 4).toString("hex"));
  });

  it("rejects an SVG renamed to .png", () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(() => assertSafeRasterImage(svg, "icon.png")).toThrow(IMAGE_UPLOAD_ERROR);
    expect(normalizeSafeRaster(svg)).toBeNull();
  });

  it("strips JPEG metadata that contains XML and keeps the photo", () => {
    const payload = Buffer.from("<?xml<svg");
    const length = Buffer.alloc(2);
    length.writeUInt16BE(payload.length + 2);
    const quantTable = Buffer.concat([Buffer.from([0x00]), Buffer.alloc(64, 0x10)]);
    const dqtLength = Buffer.alloc(2);
    dqtLength.writeUInt16BE(quantTable.length + 2);
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
      length,
      payload,
      Buffer.from([0xff, 0xdb]),
      dqtLength,
      quantTable,
      Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00]),
      Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7f, 0x00, 0xff, 0xd9]),
    ]);
    const safe = assertSafeRasterImage(jpeg, "camera.jpg");
    expect(safe.subarray(0, 2).toString("hex")).toBe("ffd8");
    expect(safe.toString("latin1").toLowerCase().includes("<?xml")).toBe(false);
    expect(safe.toString("latin1").toLowerCase().includes("<svg")).toBe(false);
    expect(safe.includes(Buffer.from([0xff, 0xda]))).toBe(true);
  });

  it("strips a GIF comment that contains an SVG snippet", () => {
    const gif = Buffer.from(
      "4749463839610100010000000021f90400000000002c00000000010001000002024401003b",
      "hex",
    );
    const comment = Buffer.concat([
      Buffer.from([0x21, 0xfe, 0x05]),
      Buffer.from("<svg>"),
      Buffer.from([0x00]),
    ]);
    const withComment = Buffer.concat([gif.subarray(0, gif.length - 1), comment, gif.subarray(gif.length - 1)]);
    const safe = assertSafeRasterImage(withComment, "anim.gif");
    expect(safe.toString("latin1").toLowerCase().includes("<svg")).toBe(false);
    expect(safe[safe.length - 1]).toBe(0x3b);
  });

  it("strips a WebP XMP chunk that contains SVG", () => {
    const vp8 = Buffer.concat([Buffer.from("VP8 "), Buffer.from([0x04, 0x00, 0x00, 0x00]), Buffer.from("xxxx")]);
    const xmpPayload = Buffer.from('<?xml <svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const xmpSize = Buffer.alloc(4);
    xmpSize.writeUInt32LE(xmpPayload.length);
    const xmp = Buffer.concat([Buffer.from("XMP "), xmpSize, xmpPayload, xmpPayload.length % 2 ? Buffer.from([0]) : Buffer.alloc(0)]);
    const body = Buffer.concat([Buffer.from("WEBP"), vp8, xmp]);
    const riffSize = Buffer.alloc(4);
    riffSize.writeUInt32LE(body.length);
    const webp = Buffer.concat([Buffer.from("RIFF"), riffSize, body]);
    const safe = assertSafeRasterImage(webp, "shot.webp");
    expect(safe.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(safe.subarray(8, 12).toString("ascii")).toBe("WEBP");
    expect(safe.toString("latin1").toLowerCase().includes("<svg")).toBe(false);
    expect(safe.toString("latin1").includes("VP8 ")).toBe(true);
  });
});
