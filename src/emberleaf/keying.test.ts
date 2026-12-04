import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCircularPearlMask,
  applyFloodFillBackdropKey,
  applyFunnelKeyToPixels,
  applyLuminanceUnsharpMask,
  applyPureWhiteMacroKey,
  applyTopVerticalFeather,
  applyHorizontalEdgeFeather,
  applyWhiteKeyToPixels,
  averageRgbPatch,
} from './keying';

test('applyWhiteKeyToPixels keys pure white to transparent and preserves warm earth tones', () => {
  const pixels = new Uint8ClampedArray([
    255, 255, 255, 255,
    245, 245, 245, 255,
    218, 218, 218, 255,
    160, 72, 42, 255,
  ]);

  applyWhiteKeyToPixels(pixels);

  assert.equal(pixels[3], 0);
  assert.equal(pixels[7], 0);
  assert.equal(pixels[11], 128);
  assert.equal(pixels[15], 255);
});

test('averageRgbPatch and applyFunnelKeyToPixels key apricot backdrop while keeping glass rim highlights', () => {
  const patch = new Uint8ClampedArray([
    229, 160, 122, 255,
    229, 160, 122, 255,
  ]);
  const bg = averageRgbPatch(patch);
  assert.equal(bg.r, 229);

  const data = new Uint8ClampedArray([
    229, 160, 122, 255,
    255, 255, 255, 255,
  ]);

  applyFunnelKeyToPixels(data, bg);
  assert.equal(data[3], 0);
  assert.equal(data[7], 255);
});

test('applyFloodFillBackdropKey removes outer peach backdrop while preserving light enclosed interior', () => {
  // 7x7 image: outer peach backdrop (242, 222, 200), dark outline ring at x/y in [2..4],
  // and a pale creamy-peach interior pixel at center (3, 3) identical to backdrop color!
  const w = 7;
  const h = 7;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const isBorderRing =
        x >= 2 && x <= 4 && y >= 2 && y <= 4 && !(x === 3 && y === 3);
      if (isBorderRing) {
        data[i] = 120;
        data[i + 1] = 85;
        data[i + 2] = 60;
      } else {
        data[i] = 242;
        data[i + 1] = 222;
        data[i + 2] = 200;
      }
      data[i + 3] = 255;
    }
  }

  applyFloodFillBackdropKey(data, w, h);

  // Outer corner (0,0) must be keyed transparent
  assert.equal(data[3], 0);
  // Dark ring pixel (2,2) stays opaque
  assert.ok(data[(2 * w + 2) * 4 + 3] > 200);
  // Enclosed light center pixel (3,3) MUST stay 100% opaque (not punched out!)
  assert.equal(data[(3 * w + 3) * 4 + 3], 255);
});

test('applyFloodFillBackdropKey respects minWarmthRB to protect pale ivory cloth from warm peach flood-fill', () => {
  const w = 7;
  const h = 7;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const isIvoryCloth = x >= 2 && x <= 4 && y >= 2 && y <= 4;
      if (isIvoryCloth) {
        // Pale neutral ivory (close in brightness to peach, but R - B = 18 < 36)
        data[i] = 244;
        data[i + 1] = 236;
        data[i + 2] = 226;
      } else {
        // Warm peach backdrop (R - B = 54 >= 36)
        data[i] = 242;
        data[i + 1] = 216;
        data[i + 2] = 188;
      }
      data[i + 3] = 255;
    }
  }

  applyFloodFillBackdropKey(data, w, h, {
    bgThreshold: 12,
    minWarmthRB: 36,
    shadowMaxDrop: 24,
  });

  // Outer peach corner is transparent
  assert.equal(data[3], 0);
  // Center pale ivory cloth stays opaque
  assert.equal(data[(3 * w + 3) * 4 + 3], 255);
});

test('applyPureWhiteMacroKey removes outer white and large gaps while preserving warm ivory peanut & tiny specular glints', () => {
  const w = 16;
  const h = 16;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inPeanutRing = x >= 2 && x <= 13 && y >= 2 && y <= 13;
      const inLargeInnerGap = x >= 5 && x <= 10 && y >= 5 && y <= 10; // 36px gap
      const inTinySpecular = x === 3 && y === 3; // 1px glossy glint inside peanut
      if (!inPeanutRing || inLargeInnerGap || inTinySpecular) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
      } else {
        // Warm buttery cream peeled peanut pixel
        data[i] = 236;
        data[i + 1] = 212;
        data[i + 2] = 172;
      }
      data[i + 3] = 255;
    }
  }

  applyPureWhiteMacroKey(data, w, h, { minEnclosedGapArea: 25 });

  // Outer pure white corner is keyed transparent
  assert.equal(data[3], 0);
  // Enclosed 36px white gap between nuts is keyed transparent
  assert.equal(data[(7 * w + 7) * 4 + 3], 0);
  // Warm buttery peanut interior stays opaque
  assert.equal(data[(3 * w + 6) * 4 + 3], 255);
  // Tiny 1px glossy specular glint inside peanut stays opaque
  assert.equal(data[(3 * w + 3) * 4 + 3], 255);
});

test('applyCircularPearlMask keeps circular pearl core opaque and keys corners cleanly', () => {
  const size = 21;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  applyCircularPearlMask(data, size, size, 8, 2);

  // Corner (0,0) outside radius is transparent
  assert.equal(data[3], 0);
  // Center (10,10) stays 100% opaque
  assert.equal(data[(10 * size + 10) * 4 + 3], 255);
  // Feather edge at distance 7 (between innerR 6 and outerR 8) is semi-transparent
  const edgeAlpha = data[(10 * size + 17) * 4 + 3];
  assert.ok(edgeAlpha > 80 && edgeAlpha < 180, `expected feathered alpha, got ${edgeAlpha}`);
});

test('applyTopVerticalFeather fades upper rows smoothly while keeping plinth floor opaque', () => {
  const w = 4;
  const h = 20;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);

  applyTopVerticalFeather(data, w, h, 4, 12);

  // Rows at or above startY (y <= 4) become completely transparent
  assert.equal(data[(0 * w + 1) * 4 + 3], 0);
  assert.equal(data[(4 * w + 2) * 4 + 3], 0);

  // Mid row (y = 8) is smoothly semi-transparent
  const midAlpha = data[(8 * w + 1) * 4 + 3];
  assert.ok(midAlpha > 90 && midAlpha < 170, `expected smooth mid alpha, got ${midAlpha}`);

  // Rows at or below endY (y >= 12) remain fully opaque
  assert.equal(data[(12 * w + 0) * 4 + 3], 255);
  assert.equal(data[(19 * w + 3) * 4 + 3], 255);
});

test('applyHorizontalEdgeFeather fades left and right columns while keeping center opaque', () => {
  const w = 20;
  const h = 4;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);

  applyHorizontalEdgeFeather(data, w, h, 4);

  assert.equal(data[(1 * w + 0) * 4 + 3], 0);
  assert.equal(data[(1 * w + (w - 1)) * 4 + 3], 0);
  assert.equal(data[(2 * w + 10) * 4 + 3], 255);

  const nearEdge = data[(1 * w + 2) * 4 + 3];
  assert.ok(nearEdge > 40 && nearEdge < 220, `expected feathered side alpha, got ${nearEdge}`);
});

test('applyLuminanceUnsharpMask enhances edges inside target region and leaves exterior untouched', () => {
  const w = 7;
  const h = 7;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const val = x >= 3 ? 180 : 100;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
  }

  applyLuminanceUnsharpMask(data, w, h, { x0: 2, y0: 2, x1: 4, y1: 4 }, 0.5, 4);

  // Edge pixel on bright side (3,3) gets crisper/brighter, dark side (2,3) gets darker
  assert.ok(data[(3 * w + 3) * 4] > 180);
  assert.ok(data[(3 * w + 2) * 4] < 100);
  // Exterior row y=0 stays completely untouched
  assert.equal(data[(0 * w + 3) * 4], 180);
  assert.equal(data[(0 * w + 2) * 4], 100);
});
