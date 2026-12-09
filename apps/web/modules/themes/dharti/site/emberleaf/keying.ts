import {
  BOTTLE_BODY_CROP,
  BOTTLE_CAP_CROP,
  DHARTI_ASSETS,
  DROP_CROP,
  FILTER_FLAT_CROP,
  FILTER_SHEET_CROPS,
  FOLIAGE_CROPS,
  FUNNEL_CROP,
  STAGE7_PLINTH_ANCHORS,
  VITAMIN_CIRCLES,
  type CircleCrop,
  type CropBox,
  type VitaminId,
} from './assets';
import { preloadBottleLabelPhoto } from './bhumiBottleScene/labelTexture';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function clampByte(v: number): number {
  const r = Math.round(v);
  return r < 0 ? 0 : r > 255 ? 255 : r;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/**
 * Runtime white key for hero peanut fields and foliage corners:
 * m = max(255 - R, 255 - G, 255 - B)
 * alpha = clamp((m - 14) / 46, 0, 1)
 * Where 0 < alpha < 1, un-mix white: C = 255 - (255 - C) / alpha.
 */
export function applyWhiteKeyToPixels(
  data: Uint8ClampedArray,
  low = 14,
  range = 46
): void {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const m = Math.max(255 - r, 255 - g, 255 - b);
    const alpha = clamp((m - low) / range, 0, 1);

    if (alpha <= 0) {
      data[i + 3] = 0;
    } else if (alpha < 1) {
      data[i] = clampByte(255 - (255 - r) / alpha);
      data[i + 1] = clampByte(255 - (255 - g) / alpha);
      data[i + 2] = clampByte(255 - (255 - b) / alpha);
      data[i + 3] = Math.round(alpha * 255);
    }
  }
}

/**
 * Average an RGBA buffer (e.g. a 24x24 patch at (4, 4)) to obtain the flat backdrop RGB.
 */
export function averageRgbPatch(data: Uint8ClampedArray): RgbColor {
  const pixelCount = data.length / 4;
  if (pixelCount <= 0) return { r: 229, g: 160, b: 122 };
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (let i = 0; i < data.length; i += 4) {
    sumR += data[i];
    sumG += data[i + 1];
    sumB += data[i + 2];
  }
  return {
    r: sumR / pixelCount,
    g: sumG / pixelCount,
    b: sumB / pixelCount,
  };
}

/**
 * Runtime flat-apricot backdrop key for the glass lab funnel:
 * dist = |pixel - B| (Euclidean RGB)
 * a = clamp((dist - 5) / 70, 0, 1)
 * If a === 0 -> transparent.
 * Otherwise a = min(1, a * 1.05 + 0.04), and un-premultiply: C = B + (C - B) / a.
 */
export function applyFunnelKeyToPixels(
  data: Uint8ClampedArray,
  backdrop: RgbColor
): void {
  const { r: br, g: bg, b: bb } = backdrop;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - br;
    const dg = data[i + 1] - bg;
    const db = data[i + 2] - bb;
    const dist = Math.hypot(dr, dg, db);
    const rawA = clamp((dist - 5) / 70, 0, 1);

    if (rawA <= 0) {
      data[i + 3] = 0;
    } else {
      const a = Math.min(1, rawA * 1.05 + 0.04);
      data[i] = clampByte(br + dr / a);
      data[i + 1] = clampByte(bg + dg / a);
      data[i + 2] = clampByte(bb + db / a);
      data[i + 3] = Math.round(a * 255);
    }
  }
}

export interface FloodKeyOptions {
  bgThreshold?: number;
  featherRange?: number;
  shadowMaxDrop?: number;
  shadowChromaTol?: number;
  minWarmthRB?: number;
}

/**
 * Border-seeded flood-fill backdrop key with row-adaptive backdrop sampling and
 * soft edge feathering. Removes exterior studio backdrop & soft cast shadow around
 * an object while preserving light-colored interiors (like raw muslin cloth or
 * refracted water droplet highlights) 100% intact.
 */
export function applyFloodFillBackdropKey(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: FloodKeyOptions
): void {
  const bgThreshold = options?.bgThreshold ?? 22;
  const featherRange = options?.featherRange ?? 26;
  const shadowMaxDrop = options?.shadowMaxDrop ?? 46;
  const shadowChromaTol = options?.shadowChromaTol ?? 10;
  const minWarmthRB = options?.minWarmthRB ?? 0;

  // Estimate per-row backdrop RGB from the left & right border margins of each row
  const rowBgR = new Float32Array(height);
  const rowBgG = new Float32Array(height);
  const rowBgB = new Float32Array(height);

  for (let y = 0; y < height; y++) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    const sampleCols = [0, 1, 2, width - 3, width - 2, width - 1];
    for (const x of sampleCols) {
      if (x < 0 || x >= width) continue;
      const i = (y * width + x) * 4;
      sr += data[i];
      sg += data[i + 1];
      sb += data[i + 2];
      cnt++;
    }
    rowBgR[y] = cnt > 0 ? sr / cnt : 242;
    rowBgG[y] = cnt > 0 ? sg / cnt : 222;
    rowBgB[y] = cnt > 0 ? sb / cnt : 200;
  }

  const total = width * height;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBackgroundCandidate = (idx: number): boolean => {
    const y = Math.floor(idx / width);
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const br = rowBgR[y];
    const bg = rowBgG[y];
    const bb = rowBgB[y];

    // If object is cooler neutral ivory (like raw muslin) while backdrop is warm peach,
    // prevent flood fill from ever crossing into cooler fabric pixels.
    if (minWarmthRB > 0 && r - b < minWarmthRB) {
      return false;
    }

    const dist = Math.hypot(r - br, g - bg, b - bb);
    if (dist <= bgThreshold) return true;

    // Soft cast shadow check: same warm hue ratio as backdrop, just slightly darker
    if (dist <= shadowMaxDrop && r <= br + 4 && g <= bg + 4 && b <= bb + 4) {
      const k = (r + g + b) / Math.max(1, br + bg + bb);
      if (k >= 0.65 && k <= 1.02) {
        const chromaErr = Math.hypot(r - br * k, g - bg * k, b - bb * k);
        if (chromaErr < shadowChromaTol) return true;
      }
    }
    return false;
  };

  const enqueue = (idx: number) => {
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isBackgroundCandidate(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed flood-fill from all 4 outer edges of the crop box
  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueue(y * width);
    enqueue(y * width + (width - 1));
  }

  // 4-connected BFS flood fill
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) enqueue(idx - 1);
    if (x + 1 < width) enqueue(idx + 1);
    if (y > 0) enqueue(idx - width);
    if (y + 1 < height) enqueue(idx + width);
  }

  // Zero out exterior background pixels
  for (let idx = 0; idx < total; idx++) {
    if (isBg[idx]) {
      data[idx * 4 + 3] = 0;
    }
  }

  // Soft 2-pixel fringe anti-aliasing along the boundary touching exterior background
  const edgeAlpha = new Float32Array(total).fill(1);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (isBg[idx]) continue;

      const touchesBg =
        isBg[idx - 1] ||
        isBg[idx + 1] ||
        isBg[idx - width] ||
        isBg[idx + width];
      if (!touchesBg) continue;

      const p = idx * 4;
      const dist = Math.hypot(
        data[p] - rowBgR[y],
        data[p + 1] - rowBgG[y],
        data[p + 2] - rowBgB[y]
      );
      const a = clamp((dist - bgThreshold * 0.6) / featherRange, 0.08, 1);
      edgeAlpha[idx] = a;
    }
  }

  for (let idx = 0; idx < total; idx++) {
    const a = edgeAlpha[idx];
    if (a < 1 && !isBg[idx]) {
      const y = Math.floor(idx / width);
      const p = idx * 4;
      const br = rowBgR[y];
      const bg = rowBgG[y];
      const bb = rowBgB[y];
      data[p] = clampByte(br + (data[p] - br) / a);
      data[p + 1] = clampByte(bg + (data[p + 1] - bg) / a);
      data[p + 2] = clampByte(bb + (data[p + 2] - bb) / a);
      data[p + 3] = Math.round(a * 255);
    }
  }
}

export interface MacroWhiteKeyOptions {
  whiteDistMax?: number;
  chromaMax?: number;
  minEnclosedGapArea?: number;
  fringeLow?: number;
  fringeRange?: number;
}

/**
 * Connected-component pure-white studio macro keyer for warm peanut photography:
 * - Removes exterior studio white and enclosed white gaps between individual nuts
 *   (any connected neutral-white region touching the border or with area >= minEnclosedGapArea).
 * - Preserves warm ivory/golden peanut surfaces and tiny specular glints (< minEnclosedGapArea).
 * - Applies a 2-pixel soft matte de-fringing pass so zero white halo shows on dark soil or apricot.
 */
export function applyPureWhiteMacroKey(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: MacroWhiteKeyOptions
): void {
  const whiteDistMax = options?.whiteDistMax ?? 28;
  const chromaMax = options?.chromaMax ?? 18;
  const minEnclosedGapArea = options?.minEnclosedGapArea ?? 48;
  const fringeLow = options?.fringeLow ?? 12;
  const fringeRange = options?.fringeRange ?? 54;

  const total = width * height;
  const isCandidate = new Uint8Array(total);
  for (let idx = 0; idx < total; idx++) {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const distFromWhite = 255 - minC;
    const chroma = maxC - minC;
    if (distFromWhite <= whiteDistMax && chroma <= chromaMax) {
      isCandidate[idx] = 1;
    }
  }

  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);

  for (let start = 0; start < total; start++) {
    if (!isCandidate[start] || visited[start]) continue;

    let head = 0;
    let tail = 0;
    let touchesBorder = false;

    visited[start] = 1;
    queue[tail++] = start;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
        touchesBorder = true;
      }

      if (x > 0) {
        const n = idx - 1;
        if (isCandidate[n] && !visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (x + 1 < width) {
        const n = idx + 1;
        if (isCandidate[n] && !visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (isCandidate[n] && !visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y + 1 < height) {
        const n = idx + width;
        if (isCandidate[n] && !visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    if (touchesBorder || tail >= minEnclosedGapArea) {
      for (let i = 0; i < tail; i++) {
        isBg[queue[i]] = 1;
      }
    }
  }

  for (let idx = 0; idx < total; idx++) {
    if (isBg[idx]) {
      data[idx * 4 + 3] = 0;
    }
  }

  // 2-pixel soft white-matte de-fringing along pixels bordering keyed background
  const nearBg = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (isBg[idx]) continue;
      if (
        isBg[idx - 1] ||
        isBg[idx + 1] ||
        isBg[idx - width] ||
        isBg[idx + width] ||
        isBg[idx - width - 1] ||
        isBg[idx - width + 1] ||
        isBg[idx + width - 1] ||
        isBg[idx + width + 1]
      ) {
        nearBg[idx] = 1;
      }
    }
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (isBg[idx] || nearBg[idx]) continue;
      if (
        nearBg[idx - 1] ||
        nearBg[idx + 1] ||
        nearBg[idx - width] ||
        nearBg[idx + width]
      ) {
        nearBg[idx] = 2;
      }
    }
  }

  for (let idx = 0; idx < total; idx++) {
    const ring = nearBg[idx];
    if (!ring || isBg[idx] || isCandidate[idx]) continue;
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const m = Math.max(255 - r, 255 - g, 255 - b);
    const low = ring === 1 ? fringeLow : fringeLow * 0.5;
    const range = ring === 1 ? fringeRange : fringeRange * 0.7;
    const a = clamp((m - low) / range, 0, 1);

    if (a <= 0.04) {
      data[p + 3] = 0;
    } else if (a < 1) {
      data[p] = clampByte(255 - (255 - r) / a);
      data[p + 1] = clampByte(255 - (255 - g) / a);
      data[p + 2] = clampByte(255 - (255 - b) / a);
      data[p + 3] = Math.round(a * 255);
    }
  }
}

/**
 * Smooth anti-aliased circular alpha mask for spherical vitamin pearls (Vitamin A, D, E).
 * Keeps the luminous spherical interior 100% intact and removes any exterior backdrop/glow cleanly.
 */
export function applyCircularPearlMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
  feather = 2.5
): void {
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const innerR = Math.max(0, radius - feather);
  const outerR = radius;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const dist = Math.hypot(dx, dy);
      const p = (y * width + x) * 4;
      if (dist >= outerR) {
        data[p + 3] = 0;
      } else if (dist > innerR) {
        const a = clamp((outerR - dist) / Math.max(0.001, feather), 0, 1);
        data[p + 3] = Math.round(a * 255);
      }
    }
  }
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function drawPrebakedToCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): void {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w <= 0 || h <= 0) return;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
}

function drawCroppedWhiteKey(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: CropBox,
  low = 14,
  range = 46
): void {
  const scale = img.naturalWidth / crop.refWidth;
  const sx = Math.round(crop.x * scale);
  const sy = Math.round(crop.y * scale);
  const sw = Math.max(1, Math.round(crop.w * scale));
  const sh = Math.max(1, Math.round(crop.h * scale));

  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imageData = ctx.getImageData(0, 0, sw, sh);
  applyWhiteKeyToPixels(imageData.data, low, range);
  ctx.putImageData(imageData, 0, 0);
}

function renderAutoCroppedMacroWhiteKey(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): void {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const temp = document.createElement('canvas');
  temp.width = nw;
  temp.height = nh;
  const tctx = temp.getContext('2d', { willReadFrequently: true });
  if (!tctx) return;

  tctx.clearRect(0, 0, nw, nh);
  tctx.drawImage(img, 0, 0, nw, nh);
  const imageData = tctx.getImageData(0, 0, nw, nh);
  applyPureWhiteMacroKey(imageData.data, nw, nh);
  tctx.putImageData(imageData, 0, 0);

  // Compute tight bounding box around opaque pixels so every peanut stage fills its frame cleanly
  let minX = nw;
  let minY = nh;
  let maxX = 0;
  let maxY = 0;
  const d = imageData.data;
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      if (d[(y * nw + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(temp, 0, 0);
    return;
  }

  const pad = 6;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(nw - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(nh - sy, maxY - minY + 1 + pad * 2);

  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(temp, sx, sy, sw, sh, 0, 0, sw, sh);
}

function drawCroppedFloodKey(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: CropBox,
  options?: FloodKeyOptions
): void {
  const scale = img.naturalWidth / crop.refWidth;
  const sx = Math.round(crop.x * scale);
  const sy = Math.round(crop.y * scale);
  const sw = Math.max(1, Math.round(crop.w * scale));
  const sh = Math.max(1, Math.round(crop.h * scale));

  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imageData = ctx.getImageData(0, 0, sw, sh);
  applyFloodFillBackdropKey(imageData.data, sw, sh, options);
  ctx.putImageData(imageData, 0, 0);
}

function renderCircularPearlCrop(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  circle: CircleCrop
): void {
  const scale = img.naturalWidth / circle.refWidth;
  const rPx = circle.r * scale;
  const pad = 4;
  const size = Math.max(8, Math.ceil((rPx + pad) * 2));
  const sx = Math.round(circle.cx * scale - size / 2);
  const sy = Math.round(circle.cy * scale - size / 2);

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);
  const imageData = ctx.getImageData(0, 0, size, size);
  applyCircularPearlMask(imageData.data, size, size, rPx, 2.5);
  ctx.putImageData(imageData, 0, 0);
}

function drawCroppedDirect(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: CropBox
): void {
  const scale = img.naturalWidth / crop.refWidth;
  const sx = Math.round(crop.x * scale);
  const sy = Math.round(crop.y * scale);
  const sw = Math.max(1, Math.round(crop.w * scale));
  const sh = Math.max(1, Math.round(crop.h * scale));

  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
}

export function renderHeroFieldCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): void {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  applyWhiteKeyToPixels(imageData.data);
  ctx.putImageData(imageData, 0, 0);
}

export function renderFoliageCanvases(
  img: HTMLImageElement,
  leftCanvas: HTMLCanvasElement,
  rightCanvas: HTMLCanvasElement
): void {
  // Slightly firmer white-key cut eliminates soft white vignette halo around the soil base
  drawCroppedWhiteKey(img, leftCanvas, FOLIAGE_CROPS.left, 28, 72);
  drawCroppedWhiteKey(img, rightCanvas, FOLIAGE_CROPS.right, 28, 72);
}

export function renderFunnelCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): void {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;

  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = 24;
  patchCanvas.height = 24;
  const patchCtx = patchCanvas.getContext('2d', { willReadFrequently: true });
  let backdrop: RgbColor = { r: 229, g: 160, b: 122 };
  if (patchCtx && nw >= 28 && nh >= 28) {
    patchCtx.drawImage(img, 4, 4, 24, 24, 0, 0, 24, 24);
    backdrop = averageRgbPatch(patchCtx.getImageData(0, 0, 24, 24).data);
  }

  const scale = nw / FUNNEL_CROP.refWidth;
  const sx = Math.round(FUNNEL_CROP.x * scale);
  const sy = Math.round(FUNNEL_CROP.y * scale);
  const sw = Math.max(1, Math.round(FUNNEL_CROP.w * scale));
  const sh = Math.max(1, Math.round(FUNNEL_CROP.h * scale));

  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imageData = ctx.getImageData(0, 0, sw, sh);
  applyFunnelKeyToPixels(imageData.data, backdrop);
  ctx.putImageData(imageData, 0, 0);
}

/**
 * Smoothly feathers the upper rows of an RGBA image from transparent (y <= startY)
 * to fully opaque (y >= endY) so the Stage 7 studio backdrop wall blends invisibly
 * into #bgStage7 at any viewport height with zero horizontal seam.
 */
export function applyTopVerticalFeather(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  startY: number,
  endY: number
): void {
  const span = Math.max(1, endY - startY);
  const maxRow = Math.min(height, Math.ceil(endY));
  for (let y = 0; y < maxRow; y++) {
    const t = clamp((y - startY) / span, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const rowOff = y * width * 4;
    for (let x = 0; x < width; x++) {
      const aIdx = rowOff + x * 4 + 3;
      data[aIdx] = Math.round(data[aIdx] * smooth);
    }
  }
}

/**
 * Softly feathers left/right columns into transparency so the wide Stage 7 plate
 * melts into #bgStage7 on ultra-wide viewports with no hard vertical corner seams.
 */
export function applyHorizontalEdgeFeather(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  featherPx: number
): void {
  const span = Math.max(1, featherPx);
  for (let y = 0; y < height; y++) {
    const rowOff = y * width * 4;
    for (let x = 0; x < span; x++) {
      const t = x / span;
      const smooth = t * t * (3 - 2 * t);
      const leftIdx = rowOff + x * 4 + 3;
      const rightIdx = rowOff + (width - 1 - x) * 4 + 3;
      data[leftIdx] = Math.round(data[leftIdx] * smooth);
      data[rightIdx] = Math.round(data[rightIdx] * smooth);
    }
  }
}

export interface SharpenRegion {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Targeted 3x3 luminance unsharp mask with a noise-floor threshold.
 * Enhances tactile travertine stone pores, strata, and beveled corners while
 * keeping smooth studio wall gradients completely band-free and clean.
 */
export function applyLuminanceUnsharpMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  region: SharpenRegion,
  amount = 0.48,
  threshold = 4
): void {
  const x0 = Math.max(1, Math.floor(region.x0));
  const y0 = Math.max(1, Math.floor(region.y0));
  const x1 = Math.min(width - 2, Math.ceil(region.x1));
  const y1 = Math.min(height - 2, Math.ceil(region.y1));
  if (x1 < x0 || y1 < y0 || amount <= 0) return;

  const rw = x1 - x0 + 3;
  const rh = y1 - y0 + 3;
  const lum = new Float32Array(rw * rh);

  for (let ly = 0; ly < rh; ly++) {
    const sy = y0 - 1 + ly;
    const srcRow = sy * width * 4;
    const dstRow = ly * rw;
    for (let lx = 0; lx < rw; lx++) {
      const p = srcRow + (x0 - 1 + lx) * 4;
      lum[dstRow + lx] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }
  }

  for (let y = y0; y <= y1; y++) {
    const ly = y - y0 + 1;
    const rowUp = (ly - 1) * rw;
    const rowMid = ly * rw;
    const rowDn = (ly + 1) * rw;
    const dstRow = y * width * 4;
    for (let x = x0; x <= x1; x++) {
      const lx = x - x0 + 1;
      const center = lum[rowMid + lx];
      const blur =
        (lum[rowUp + lx - 1] +
          2 * lum[rowUp + lx] +
          lum[rowUp + lx + 1] +
          2 * lum[rowMid + lx - 1] +
          4 * center +
          2 * lum[rowMid + lx + 1] +
          lum[rowDn + lx - 1] +
          2 * lum[rowDn + lx] +
          lum[rowDn + lx + 1]) /
        16;
      const detail = center - blur;
      if (Math.abs(detail) <= threshold) continue;
      const delta = detail * amount;
      const p = dstRow + x * 4;
      data[p] = clampByte(data[p] + delta);
      data[p + 1] = clampByte(data[p + 1] + delta);
      data[p + 2] = clampByte(data[p + 2] + delta);
    }
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Renders the photorealistic Option A carved travertine plinth stage onto a crisp
 * retina-matched 2048x1024 canvas (clean 2:1 downsample from 4096x2048 to avoid
 * single-pass browser mipmap softness), sharpens only the travertine stone surfaces,
 * and paints footprint-exact, stone-clipped studio contact shadows under all 3 SKUs.
 */
export function renderStage7GroundCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): void {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  // Exact 2:1 integer halving for 4096x2048 avoids Chrome's blurry 2.84x single-pass shrink
  const w = srcW > 2400 ? Math.round(srcW / 2) : srcW;
  const h = srcW > 2400 ? Math.round(srcH / 2) : srcH;

  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, srcW, srcH, 0, 0, w, h);

  // Subtle stone-only sharpening before painting soft studio contact shadows
  const stoneData = ctx.getImageData(0, 0, w, h);
  applyLuminanceUnsharpMask(
    stoneData.data,
    w,
    h,
    {
      x0: Math.round(w * 0.15),
      y0: Math.round(h * 0.57),
      x1: Math.round(w * 0.85),
      y1: Math.round(h * 0.90),
    },
    0.48,
    4
  );
  ctx.putImageData(stoneData, 0, 0);

  // Stone-clipped 3-layer grounding shadows matched to exact product base footprints
  // and the studio plate's upper-left key light (casting gently right & slightly forward)
  const plinthShadows: ReadonlyArray<{
    xf: number;
    yf: number;
    baseWFrac: number;
    shape: 'rect' | 'oval';
    clipQuad: ReadonlyArray<readonly [number, number]>;
  }> = [
    {
      xf: STAGE7_PLINTH_ANCHORS.left.xf,
      yf: STAGE7_PLINTH_ANCHORS.left.topYf,
      baseWFrac: 0.135,
      shape: 'rect',
      clipQuad: [
        [0.193, 0.592],
        [0.376, 0.592],
        [0.358, 0.631],
        [0.173, 0.631],
      ],
    },
    {
      xf: STAGE7_PLINTH_ANCHORS.center.xf,
      yf: STAGE7_PLINTH_ANCHORS.center.topYf,
      baseWFrac: 0.074,
      shape: 'oval',
      clipQuad: [
        [0.404, 0.708],
        [0.588, 0.708],
        [0.596, 0.771],
        [0.391, 0.771],
      ],
    },
    {
      xf: STAGE7_PLINTH_ANCHORS.right.xf,
      yf: STAGE7_PLINTH_ANCHORS.right.topYf,
      baseWFrac: 0.137,
      shape: 'rect',
      clipQuad: [
        [0.618, 0.592],
        [0.802, 0.592],
        [0.822, 0.631],
        [0.635, 0.631],
      ],
    },
  ];

  for (const sh of plinthShadows) {
    const cx = w * sh.xf;
    const cy = h * sh.yf;
    const bw = w * sh.baseWFrac;

    ctx.save();
    ctx.beginPath();
    sh.clipQuad.forEach(([qx, qy], idx) => {
      if (idx === 0) ctx.moveTo(qx * w, qy * h);
      else ctx.lineTo(qx * w, qy * h);
    });
    ctx.closePath();
    ctx.clip();

    // 1. Soft directional cast shadow toward upper-right/right matching plinth floor shadows
    ctx.save();
    const castCx = cx + bw * 0.24;
    const castCy = cy - h * 0.002;
    const castRx = bw * 0.66;
    const castRy = h * (sh.shape === 'oval' ? 0.017 : 0.014);
    ctx.translate(castCx, castCy);
    ctx.scale(1, castRy / castRx);
    const castGrad = ctx.createRadialGradient(0, 0, castRx * 0.15, 0, 0, castRx);
    castGrad.addColorStop(0, 'rgba(84, 46, 20, 0.22)');
    castGrad.addColorStop(0.6, 'rgba(92, 52, 24, 0.10)');
    castGrad.addColorStop(1, 'rgba(92, 52, 24, 0)');
    ctx.fillStyle = castGrad;
    ctx.beginPath();
    ctx.arc(0, 0, castRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Grounded footprint shadow directly beneath the base
    if (sh.shape === 'oval') {
      ctx.save();
      const rx = bw * 0.56;
      const ry = h * 0.012;
      ctx.translate(cx, cy + h * 0.001);
      ctx.scale(1, ry / rx);
      const midGrad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
      midGrad.addColorStop(0, 'rgba(54, 28, 10, 0.36)');
      midGrad.addColorStop(0.65, 'rgba(68, 36, 14, 0.18)');
      midGrad.addColorStop(1, 'rgba(68, 36, 14, 0)');
      ctx.fillStyle = midGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      const padX = bw * 0.04;
      const rectW = bw + padX * 2;
      const rectH = h * 0.017;
      ctx.filter = `blur(${Math.max(2, Math.round(h * 0.004))}px)`;
      ctx.fillStyle = 'rgba(58, 30, 12, 0.30)';
      drawRoundedRectPath(
        ctx,
        cx - rectW / 2 + bw * 0.03,
        cy - rectH * 0.58,
        rectW,
        rectH,
        rectH * 0.45
      );
      ctx.fill();
      ctx.restore();
    }

    // 3. Razor-tight ambient occlusion contact crease right along the base-to-stone seam
    ctx.save();
    const aoW = bw * (sh.shape === 'oval' ? 0.92 : 0.98);
    const aoH = h * 0.0042;
    const aoGrad = ctx.createLinearGradient(cx - aoW / 2, 0, cx + aoW / 2, 0);
    aoGrad.addColorStop(0, 'rgba(36, 16, 4, 0)');
    aoGrad.addColorStop(0.12, 'rgba(36, 16, 4, 0.56)');
    aoGrad.addColorStop(0.5, 'rgba(32, 14, 4, 0.64)');
    aoGrad.addColorStop(0.88, 'rgba(36, 16, 4, 0.56)');
    aoGrad.addColorStop(1, 'rgba(36, 16, 4, 0)');
    ctx.filter = `blur(${Math.max(1, Math.round(h * 0.0014))}px)`;
    ctx.fillStyle = aoGrad;
    drawRoundedRectPath(ctx, cx - aoW / 2, cy - aoH * 0.45, aoW, aoH, aoH * 0.5);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // Feather upper wall, left/right edges, and bottom 6% pure-floor strip into #bgStage7
  const imageData = ctx.getImageData(0, 0, w, h);
  applyTopVerticalFeather(imageData.data, w, h, h * 0.16, h * 0.46);
  applyHorizontalEdgeFeather(imageData.data, w, h, Math.round(w * 0.045));
  const botStart = Math.floor(h * 0.94);
  const botSpan = Math.max(1, h - 1 - botStart);
  for (let y = botStart; y < h; y++) {
    const t = clamp((h - 1 - y) / botSpan, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      const aIdx = rowOff + x * 4 + 3;
      imageData.data[aIdx] = Math.round(imageData.data[aIdx] * smooth);
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

export interface DhartiCanvasTargets {
  dunes: HTMLCanvasElement | null;
  flowerLeft: HTMLCanvasElement | null;
  flowerRight: HTMLCanvasElement | null;
  funnel: HTMLCanvasElement | null;
  heartsCanvas: HTMLCanvasElement | null;
  filterAngleCanvases: [
    HTMLCanvasElement | null,
    HTMLCanvasElement | null,
    HTMLCanvasElement | null,
    HTMLCanvasElement | null,
  ];
  vitaminCanvases: Partial<Record<VitaminId, HTMLCanvasElement | null>>;
  dropCanvas: HTMLCanvasElement | null;
  bottleBody: HTMLCanvasElement | null;
  bottleCap: HTMLCanvasElement | null;
  stage7Ground: HTMLCanvasElement | null;
}

async function loadAndRender(
  url: string,
  render: (img: HTMLImageElement) => void
): Promise<void> {
  try {
    const img = await loadImage(url);
    render(img);
  } catch {
    // Isolate per-asset failures so one missing/slow asset never blanks the remaining canvases
  }
}

/**
 * Critical path for first paint: pre-keyed dunes hero WebP only.
 * Zero main-thread pixel keying — draws directly to the canvas.
 */
export async function preloadStage0Hero(
  targets: DhartiCanvasTargets
): Promise<void> {
  await loadAndRender(DHARTI_ASSETS.heroField, (heroImg) => {
    if (targets.dunes) {
      drawPrebakedToCanvas(heroImg, targets.dunes);
    }
  });
}

/**
 * Stage 0 floating ingredients — tiny standalone pre-keyed WebPs.
 * Start in parallel with the hero, without gating reveal or duplicating <img> loads.
 */
export async function preloadStage0Overlays(
  targets: DhartiCanvasTargets
): Promise<void> {
  const vitaminUrls: Record<VitaminId, string> = {
    i_vit_a: DHARTI_ASSETS.vitA,
    i_vit_d: DHARTI_ASSETS.vitD,
    i_vit_e: DHARTI_ASSETS.vitE,
  };

  await Promise.allSettled([
    loadAndRender(DHARTI_ASSETS.peeledHearts, (heartsImg) => {
      if (targets.heartsCanvas) {
        drawPrebakedToCanvas(heartsImg, targets.heartsCanvas);
      }
    }),
    ...(['i_vit_a', 'i_vit_d', 'i_vit_e'] as const).map((id) =>
      loadAndRender(vitaminUrls[id], (pearlImg) => {
        const canvas = targets.vitaminCanvases[id];
        if (canvas) {
          drawPrebakedToCanvas(pearlImg, canvas);
        }
      })
    ),
  ]);
}

/**
 * Phase 1 (Critical Stage 0 Hero): Loads and paints Stage 0 assets
 * so the preloader can dissolve immediately without waiting on Stage 2..7 assets.
 */
export async function preloadStage0Assets(
  targets: DhartiCanvasTargets
): Promise<void> {
  await Promise.all([
    preloadStage0Hero(targets),
    preloadStage0Overlays(targets),
  ]);
}

/**
 * Stage 0 corner foliage — visible on opening frame, loaded immediately after hero paint.
 */
export async function preloadStage0Foliage(
  targets: DhartiCanvasTargets
): Promise<void> {
  await Promise.allSettled([
    loadAndRender(DHARTI_ASSETS.foliageLeft, (img) => {
      if (targets.flowerLeft) drawPrebakedToCanvas(img, targets.flowerLeft);
    }),
    loadAndRender(DHARTI_ASSETS.foliageRight, (img) => {
      if (targets.flowerRight) drawPrebakedToCanvas(img, targets.flowerRight);
    }),
  ]);
}

/**
 * Stages 1–4 (Origin -> Purity -> First Drop): deferred until the visitor starts scrolling or jumps past hero.
 */
export async function preloadPurityAssets(
  targets: DhartiCanvasTargets
): Promise<void> {
  const filterUrls: readonly [string, string, string, string] = [
    DHARTI_ASSETS.filterAngle0,
    DHARTI_ASSETS.filterAngle1,
    DHARTI_ASSETS.filterAngle2,
    DHARTI_ASSETS.filterAngle3,
  ];

  await Promise.allSettled([
    loadAndRender(DHARTI_ASSETS.funnel, (img) => {
      if (targets.funnel) drawPrebakedToCanvas(img, targets.funnel);
    }),
    ...filterUrls.map((url, idx) =>
      loadAndRender(url, (img) => {
        const canvas = targets.filterAngleCanvases[idx];
        if (canvas) drawPrebakedToCanvas(img, canvas);
      })
    ),
    loadAndRender(DHARTI_ASSETS.dropPng, (img) => {
      if (targets.dropCanvas) drawPrebakedToCanvas(img, targets.dropCanvas);
    }),
  ]);
}

/**
 * Stages 5–7 (Bottling -> Products): deferred until visitor approaches bottling or jumps to products/later chapters.
 */
export async function preloadBottlingAndProductAssets(
  targets: DhartiCanvasTargets
): Promise<void> {
  await Promise.allSettled([
    loadAndRender(DHARTI_ASSETS.bottle1LCapless, (img) => {
      if (targets.bottleBody) drawPrebakedToCanvas(img, targets.bottleBody);
    }),
    loadAndRender(DHARTI_ASSETS.bottleCap, (img) => {
      if (targets.bottleCap) drawPrebakedToCanvas(img, targets.bottleCap);
    }),
    loadAndRender(DHARTI_ASSETS.stage7Ground, (img) => {
      if (targets.stage7Ground) drawPrebakedToCanvas(img, targets.stage7Ground);
    }),
    // Same cache Bottle3DStage reads — fills cachedBottleLabelImg for sync first paint
    preloadBottleLabelPhoto(),
  ]);
}

/**
 * Loads all remaining Stage 0..7 assets (convenience helper for callers that want eager full load).
 */
export async function preloadRemainingStageAssets(
  targets: DhartiCanvasTargets
): Promise<void> {
  await Promise.allSettled([
    preloadStage0Foliage(targets),
    preloadPurityAssets(targets),
    preloadBottlingAndProductAssets(targets),
  ]);
}

export async function preloadAndPrepareDhartiAssets(
  targets: DhartiCanvasTargets
): Promise<void> {
  await preloadStage0Assets(targets);
  await preloadRemainingStageAssets(targets);
}
