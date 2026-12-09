import * as THREE from 'three';
import { DHARTI_ASSETS } from '../assets';
import {
  BHUMI_LABEL_CALIBRATION,
  mapLabelAngleToPhotoPixel,
} from './labelProjection';

export const BOTTLE_PHOTO_URL = DHARTI_ASSETS.bottleLabelBand;

const LABEL_TEX_W = 2048;
const LABEL_TEX_H = 1024;

function drawBackdropAndSwirls(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) {
  // Exact Bhumi deep-royal-blue top to vibrant sky-cyan bottom gradient measured from photo
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#0056bf');
  grad.addColorStop(0.28, '#026fd2');
  grad.addColorStop(0.62, '#0096ee');
  grad.addColorStop(1.0, '#00a4f6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft radiant cyan glow bands matching the printed sleeve
  const glowLeft = ctx.createRadialGradient(
    w * 0.16,
    h * 0.56,
    40,
    w * 0.16,
    h * 0.56,
    420,
  );
  glowLeft.addColorStop(0, 'rgba(92, 214, 255, 0.34)');
  glowLeft.addColorStop(1, 'rgba(0, 140, 240, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 0, w, h);

  const glowRight = ctx.createRadialGradient(
    w * 0.84,
    h * 0.52,
    40,
    w * 0.84,
    h * 0.52,
    420,
  );
  glowRight.addColorStop(0, 'rgba(92, 214, 255, 0.34)');
  glowRight.addColorStop(1, 'rgba(0, 140, 240, 0)');
  ctx.fillStyle = glowRight;
  ctx.fillRect(0, 0, w, h);

  // Subtle botanical swirl flourishes across back and side margins
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 74, 173, 0.34)';
  ctx.fillStyle = 'rgba(0, 82, 184, 0.25)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';

  const swirlCenters = [
    { x: w * 0.08, y: h * 0.22, s: 1.0 },
    { x: w * 0.22, y: h * 0.78, s: -0.9 },
    { x: w * 0.78, y: h * 0.24, s: 1.1 },
    { x: w * 0.92, y: h * 0.78, s: -1.0 },
    { x: w * 0.02, y: h * 0.5, s: 0.8 },
    { x: w * 0.98, y: h * 0.5, s: -0.8 },
  ];

  for (const sc of swirlCenters) {
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.scale(sc.s, 1);
    ctx.beginPath();
    ctx.moveTo(-120, 40);
    ctx.bezierCurveTo(-40, -110, 90, -80, 110, 10);
    ctx.bezierCurveTo(125, 70, 50, 100, 10, 55);
    ctx.stroke();

    // Stylized leaf accent
    ctx.beginPath();
    ctx.moveTo(-30, -35);
    ctx.quadraticCurveTo(20, -105, 78, -68);
    ctx.quadraticCurveTo(32, -25, -30, -35);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBackLabelHalf(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) {
  // Back center sits at u = 0 / u = 1 (leftmost and rightmost quarters of the canvas wrap seamlessly)
  // Draw wrapped helper that renders at both x and x + w so seam at u=0/1 is 100% seamless!
  const drawWrapped = (fn: (offsetX: number) => void) => {
    fn(0);
    fn(w);
  };

  drawWrapped((ox) => {
    // Center of back panel is at ox (which wraps from x = -430..+430 around x=0 and x=w)
    const panelW = 790;
    const panelX = ox - panelW / 2;
    const panelY = 74;
    const panelH = h - 148;

    // Clean translucent white commercial info panel with subtle gold trim
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.93)';
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 26);
    ctx.fill();

    ctx.strokeStyle = '#e59a1a';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Header band inside back panel
    ctx.fillStyle = '#0c5c38';
    ctx.beginPath();
    ctx.roundRect(panelX + 20, panelY + 20, panelW - 40, 104, 16);
    ctx.fill();

    // Small oil drop icon in header
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(panelX + 68, panelY + 42);
    ctx.bezierCurveTo(
      panelX + 90,
      panelY + 72,
      panelX + 90,
      panelY + 100,
      panelX + 68,
      panelY + 100,
    );
    ctx.bezierCurveTo(
      panelX + 46,
      panelY + 100,
      panelX + 46,
      panelY + 72,
      panelX + 68,
      panelY + 42,
    );
    ctx.fill();

    ctx.fillStyle = '#f7df4c';
    ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BHUMI SINGTEL', panelX + 108, panelY + 72);

    ctx.fillStyle = '#d9f2e6';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      '100% Pure Filtered Groundnut Oil  ·  Double Filtered',
      panelX + 108,
      panelY + 104,
    );

    // Left column: Nutrition Facts Table
    const col1X = panelX + 34;
    const col1W = 358;
    const tableTop = panelY + 150;

    ctx.fillStyle = '#0f2d20';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Nutritional Information', col1X, tableTop + 20);

    ctx.fillStyle = '#475569';
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Approximate values per 100 g', col1X, tableTop + 46);

    ctx.strokeStyle = '#0c5c38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(col1X, tableTop + 60);
    ctx.lineTo(col1X + col1W, tableTop + 60);
    ctx.stroke();

    const rows: [string, string][] = [
      ['Energy', '899 kcal'],
      ['Total Fat', '99.9 g'],
      ['  Saturated Fatty Acids', '18.5 g'],
      ['  Monounsaturated (MUFA)', '49.2 g'],
      ['  Polyunsaturated (PUFA)', '32.1 g'],
      ['  Trans Fatty Acids', '0.0 g'],
      ['Cholesterol', '0.0 mg'],
      ['Carbohydrate & Protein', '0.0 g'],
      ['Natural Vitamin E', '15.0 mg'],
    ];

    let rowY = tableTop + 94;
    for (let i = 0; i < rows.length; i++) {
      const [label, val] = rows[i];
      if (i % 2 === 1) {
        ctx.fillStyle = '#f1f6f3';
        ctx.fillRect(col1X, rowY - 26, col1W, 38);
      }
      ctx.fillStyle = label.startsWith('  ') ? '#334155' : '#0f172a';
      ctx.font = label.startsWith('  ')
        ? '400 18px "Plus Jakarta Sans", sans-serif'
        : '600 19px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, col1X + 8, rowY);

      ctx.textAlign = 'right';
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(val, col1X + col1W - 8, rowY);

      ctx.strokeStyle = '#dce5df';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(col1X, rowY + 12);
      ctx.lineTo(col1X + col1W, rowY + 12);
      ctx.stroke();
      rowY += 42;
    }

    // Right column: Ingredients, Quality & Storage, Net Volume, Barcode
    const col2X = panelX + 422;
    const col2W = 334;
    ctx.textAlign = 'left';

    ctx.fillStyle = '#0f2d20';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Ingredients', col2X, tableTop + 20);

    ctx.fillStyle = '#1e293b';
    ctx.font = '400 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('100% Pure Filtered Groundnut Oil.', col2X, tableTop + 50);
    ctx.fillText('Free from Argemone Oil & added', col2X, tableTop + 76);
    ctx.fillText('preservatives.', col2X, tableTop + 102);

    ctx.fillStyle = '#0f2d20';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Storage & Care', col2X, tableTop + 150);

    ctx.fillStyle = '#334155';
    ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Store in a cool, dry place away', col2X, tableTop + 178);
    ctx.fillText('from direct sunlight and heat.', col2X, tableTop + 204);
    ctx.fillText('Best before 12 months from', col2X, tableTop + 230);
    ctx.fillText('the date of packaging.', col2X, tableTop + 256);

    // Net quantity callout block
    ctx.fillStyle = '#eef7f2';
    ctx.beginPath();
    ctx.roundRect(col2X, tableTop + 286, col2W, 74, 12);
    ctx.fill();
    ctx.strokeStyle = '#b9decb';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0c5c38';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Net Qty: 1 Litre (910 g)', col2X + 18, tableTop + 322);
    ctx.fillStyle = '#475569';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('At 30°C  ·  Food Grade PET-1 Bottle', col2X + 18, tableTop + 348);

    // Clean EAN-13 style barcode
    const bcX = col2X + 12;
    const bcY = tableTop + 382;
    const bcW = 308;
    const bcH = 88;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bcX - 8, bcY - 6, bcW + 16, bcH + 34);
    ctx.fillStyle = '#0f172a';
    const pattern =
      '101001101101000101100101011001101010100110101100101010011011001010110100101';
    const barUnit = bcW / pattern.length;
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i] === '1') {
        const isGuard = i < 3 || i >= pattern.length - 3 || (i > 35 && i < 40);
        ctx.fillRect(
          bcX + i * barUnit,
          bcY,
          Math.ceil(barUnit),
          isGuard ? bcH + 10 : bcH,
        );
      }
    }
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('8 906042 180015', bcX + bcW / 2, bcY + bcH + 24);

    // Subtle bottom footer strip inside panel
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      'Manufactured & Packed in Gujarat, India  ·  Product of India  ·  Recycle PET',
      col1X,
      panelY + panelH - 28,
    );

    ctx.restore();
  });
}

function drawFrontFallbackArtwork(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) {
  // Crisp vector fallback visible immediately before the high-res PNG finishes decoding
  const cx = w * 0.5;
  ctx.save();
  ctx.fillStyle = '#0c5c38';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.14);
  ctx.lineTo(cx + 320, h * 0.34);
  ctx.lineTo(cx + 260, h * 0.78);
  ctx.lineTo(cx - 260, h * 0.78);
  ctx.lineTo(cx - 320, h * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f7df4c';
  ctx.font = '700 120px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BHUMI', cx, h * 0.58);

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GROUNDNUT OIL', cx, h * 0.71);
  ctx.restore();
}

/**
 * Unwraps the photographed front label from the uploaded PNG directly onto the front
 * half (centered at u = 0.5) of the 360-degree cylindrical label canvas, correcting
 * both cylindrical sin(theta) foreshortening and perspective curve.
 */
function compositeUnwrappedFrontPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const cal = BHUMI_LABEL_CALIBRATION;
  const minY = Math.max(0, Math.floor(cal.topEdgeY - 40));
  const maxY = Math.min(cal.imageHeight - 1, Math.ceil(cal.bottomCenterY + 40));
  const expectedBandH = maxY - minY;
  const isPreCroppedBand = img.naturalHeight <= expectedBandH + 8;
  const cropH = isPreCroppedBand ? img.naturalHeight : expectedBandH;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.naturalWidth;
  srcCanvas.height = cropH;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) return;
  if (isPreCroppedBand) {
    srcCtx.drawImage(img, 0, 0);
  } else {
    srcCtx.drawImage(img, 0, minY, img.naturalWidth, cropH, 0, 0, img.naturalWidth, cropH);
  }

  const srcData = srcCtx.getImageData(0, 0, img.naturalWidth, cropH);
  const sPx = srcData.data;
  const sW = img.naturalWidth;

  const dstImg = ctx.getImageData(0, 0, w, h);
  const dPx = dstImg.data;

  const maxAngle = cal.maxFrontAngleRad;
  const fadeStartAngle = maxAngle - (13 * Math.PI) / 180;

  // u in [0, 1] maps to theta in [-PI, +PI], with front center at u = 0.5 (theta = 0)
  const uStart = Math.max(0, Math.floor(((0.5 - maxAngle / (2 * Math.PI)) * w)));
  const uEnd = Math.min(w - 1, Math.ceil(((0.5 + maxAngle / (2 * Math.PI)) * w)));

  for (let x = uStart; x <= uEnd; x++) {
    const u = x / (w - 1);
    const theta = (u - 0.5) * 2 * Math.PI;
    const absTheta = Math.abs(theta);
    if (absTheta > maxAngle) continue;

    // Smooth edge feathering into the matching seamless royal-blue/cyan gradient
    let blend = 1.0;
    if (absTheta > fadeStartAngle) {
      const f = (absTheta - fadeStartAngle) / (maxAngle - fadeStartAngle);
      blend = 0.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.max(0, f))));
    }

    for (let y = 0; y < h; y++) {
      const v = y / (h - 1);
      const { x: sx, y: sy } = mapLabelAngleToPhotoPixel(theta, v, cal);

      const ix = Math.max(0, Math.min(sW - 2, Math.floor(sx)));
      const fy = sy - minY;
      const iy = Math.max(0, Math.min(cropH - 2, Math.floor(fy)));
      const fx = sx - ix;
      const fracY = fy - iy;

      // Bilinear sampling for razor-sharp, alias-free text & artwork
      const i00 = (iy * sW + ix) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sW * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fracY);
      const w10 = fx * (1 - fracY);
      const w01 = (1 - fx) * fracY;
      const w11 = fx * fracY;

      const r = sPx[i00] * w00 + sPx[i10] * w10 + sPx[i01] * w01 + sPx[i11] * w11;
      const g =
        sPx[i00 + 1] * w00 +
        sPx[i10 + 1] * w10 +
        sPx[i01 + 1] * w01 +
        sPx[i11 + 1] * w11;
      const b =
        sPx[i00 + 2] * w00 +
        sPx[i10 + 2] * w10 +
        sPx[i01 + 2] * w01 +
        sPx[i11 + 2] * w11;
      const a =
        (sPx[i00 + 3] * w00 +
          sPx[i10 + 3] * w10 +
          sPx[i01 + 3] * w01 +
          sPx[i11 + 3] * w11) /
        255;

      const effBlend = blend * a;
      const di = (y * w + x) * 4;
      dPx[di] = Math.round(dPx[di] * (1 - effBlend) + r * effBlend);
      dPx[di + 1] = Math.round(dPx[di + 1] * (1 - effBlend) + g * effBlend);
      dPx[di + 2] = Math.round(dPx[di + 2] * (1 - effBlend) + b * effBlend);
      dPx[di + 3] = 255;
    }
  }

  // Subtle 3x3 luminance unsharp pass over the unwrapped front panel so Gujarati typography & logo read razor-sharp
  const sx0 = Math.max(1, uStart);
  const sx1 = Math.min(w - 2, uEnd);
  const rw = sx1 - sx0 + 3;
  const lum = new Float32Array(rw * h);
  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4;
    const lOff = y * rw;
    for (let lx = 0; lx < rw; lx++) {
      const p = rowOff + (sx0 - 1 + lx) * 4;
      lum[lOff + lx] = 0.299 * dPx[p] + 0.587 * dPx[p + 1] + 0.114 * dPx[p + 2];
    }
  }
  const amount = 0.52;
  const threshold = 3;
  for (let y = 1; y < h - 1; y++) {
    const up = (y - 1) * rw;
    const mid = y * rw;
    const dn = (y + 1) * rw;
    const dstRow = y * w * 4;
    for (let x = sx0; x <= sx1; x++) {
      const lx = x - sx0 + 1;
      const center = lum[mid + lx];
      const blur =
        (lum[up + lx - 1] + 2 * lum[up + lx] + lum[up + lx + 1] +
         2 * lum[mid + lx - 1] + 4 * center + 2 * lum[mid + lx + 1] +
         lum[dn + lx - 1] + 2 * lum[dn + lx] + lum[dn + lx + 1]) / 16;
      const detail = center - blur;
      if (Math.abs(detail) <= threshold) continue;
      const delta = detail * amount;
      const p = dstRow + x * 4;
      dPx[p] = Math.max(0, Math.min(255, Math.round(dPx[p] + delta)));
      dPx[p + 1] = Math.max(0, Math.min(255, Math.round(dPx[p + 1] + delta)));
      dPx[p + 2] = Math.max(0, Math.min(255, Math.round(dPx[p + 2] + delta)));
    }
  }

  ctx.putImageData(dstImg, 0, 0);
}

/**
 * Generates a subtle glossy film-laminate roughness map for the bottle label.
 */
export function createLabelRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  // Satin-gloss printed polypropylene sleeve (~0.26 base roughness)
  ctx.fillStyle = 'rgb(70, 70, 70)';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical foil/film sheen streaks
  for (let i = 0; i < 64; i++) {
    const x = Math.random() * 512;
    const v = 60 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(x, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates the full 360-degree Bhumi label CanvasTexture and asynchronously composites
 * the mathematically unwrapped front artwork from the uploaded bottle image.
 */
export function createBhumiLabelTexture(
  maxAnisotropy: number,
  onPhotoReady: () => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = LABEL_TEX_W;
  canvas.height = LABEL_TEX_H;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;

  let signaledReady = false;
  const signalReady = () => {
    if (signaledReady) {
      // Photo upgrade after vector first-paint — caller may re-render; always notify.
      onPhotoReady();
      return;
    }
    signaledReady = true;
    onPhotoReady();
  };

  const paintWithRealPhoto = (img: HTMLImageElement) => {
    drawBackdropAndSwirls(ctx, LABEL_TEX_W, LABEL_TEX_H);
    drawBackLabelHalf(ctx, LABEL_TEX_W, LABEL_TEX_H);
    compositeUnwrappedFrontPhoto(ctx, img, LABEL_TEX_W, LABEL_TEX_H);
    texture.needsUpdate = true;
    signalReady();
  };

  if (
    cachedBottleLabelImg &&
    cachedBottleLabelImg.complete &&
    cachedBottleLabelImg.naturalWidth > 0
  ) {
    paintWithRealPhoto(cachedBottleLabelImg);
    return texture;
  }

  // Vector fallback is paintable immediately — unblock WebGL so #discover deep-links
  // never sit on the flat pack-still while the PNG decodes.
  drawBackdropAndSwirls(ctx, LABEL_TEX_W, LABEL_TEX_H);
  drawBackLabelHalf(ctx, LABEL_TEX_W, LABEL_TEX_H);
  drawFrontFallbackArtwork(ctx, LABEL_TEX_W, LABEL_TEX_H);
  texture.needsUpdate = true;
  signalReady();

  void preloadBottleLabelPhoto().then((img) => {
    if (img) {
      paintWithRealPhoto(img);
    }
  });

  return texture;
}

let cachedBottleLabelImg: HTMLImageElement | null = null;
let cachedBottleLabelPromise: Promise<HTMLImageElement | null> | null = null;

/**
 * Pre-fetches and decodes the Bhumi 1L label band photo once so Bottle3DStage
 * can paint the real front label synchronously on its very first frame.
 */
export function preloadBottleLabelPhoto(): Promise<HTMLImageElement | null> {
  if (
    cachedBottleLabelImg &&
    cachedBottleLabelImg.complete &&
    cachedBottleLabelImg.naturalWidth > 0
  ) {
    return Promise.resolve(cachedBottleLabelImg);
  }
  if (cachedBottleLabelPromise) {
    return cachedBottleLabelPromise;
  }
  cachedBottleLabelPromise = new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const done = () => {
        cachedBottleLabelImg = img;
        resolve(img);
      };
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = () => {
      cachedBottleLabelPromise = null;
      resolve(null);
    };
    img.src = BOTTLE_PHOTO_URL;
  });
  return cachedBottleLabelPromise;
}

/**
 * Creates a soft radial contact shadow texture for grounding the bottle on the studio plinth.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0.0, 'rgba(30, 22, 5, 0.72)');
  grad.addColorStop(0.45, 'rgba(55, 40, 8, 0.36)');
  grad.addColorStop(0.75, 'rgba(70, 52, 12, 0.10)');
  grad.addColorStop(1.0, 'rgba(70, 52, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a subtle radial studio floor micro-roughness texture so the cyclorama surface feels tactile.
 */
export function createFloorBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const n = 120 + Math.floor(Math.random() * 18);
    imgData.data[i * 4] = n;
    imgData.data[i * 4 + 1] = n;
    imgData.data[i * 4 + 2] = n;
    imgData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a smooth radial alpha gradient so the studio floor fades seamlessly into the infinity backdrop.
 */
export function createFloorAlphaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.45, '#cccccc');
  grad.addColorStop(0.78, '#383838');
  grad.addColorStop(1.0, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
