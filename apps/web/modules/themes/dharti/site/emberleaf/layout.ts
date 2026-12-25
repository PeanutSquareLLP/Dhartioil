import {
  BOTTLE_CAP_WIDTH_RATIO,
  BOTTLE_NECK_COLLAR_Y_RATIO,
  ELEMENT_LABELS,
  ELEMENT_ORDER,
  FILTER_FLAT_ASPECT,
  FOLIAGE_CROPS,
  FUNNEL_ASPECT,
  FUNNEL_SPOUT_FILTER_WIDTH_RATIO,
  FUNNEL_SPOUT_TIP_Y_RATIO,
  HERO_ASPECT,
  HERO_CREST_RATIO,
  ITEM_ASPECTS,
  SKU_LABELS,
  STAGE7_GROUND_ASPECT,
  STAGE7_PLINTH_ANCHORS,
  type ElementId,
  type LabelId,
  type SkuLabelId,
  type StageItemId,
} from './assets';

export const STATE_COUNT = 11;
export const MAX_PROGRESS = STATE_COUNT - 1; // 10
export const DHARTI_LOGO_ASPECT = 252 / 61; // 4.13114754 (exact 252x61 at 1920px wide)

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export const EDITORIAL_LENIS_LERP = 0.1;
export const EDITORIAL_WHEEL_MULTIPLIER = 1;
/** Desktop wheel only — short pause then snap. Touch uses computeTouchSectionTarget instead. */
export const EDITORIAL_SETTLE_DELAY_MS = 140;
/** Finger travel (px) before a swipe commits to the next/prev chapter. */
export const TOUCH_COMMIT_DISTANCE_PX = 36;
/** Finger velocity (px/ms, scroll direction) before a flick commits one chapter. */
export const TOUCH_COMMIT_VELOCITY_PX_MS = 0.28;
/** Floor/ceiling for continuous touch snap duration (seconds). */
export const TOUCH_SNAP_DURATION_MIN_S = 0.36;
export const TOUCH_SNAP_DURATION_MAX_S = 0.7;

/**
 * Duration for a touch section snap that continues motion instead of
 * decelerating to a dead stop then restarting (no mid-gesture pause).
 */
export function computeTouchSnapDuration(
  remainingProgress: number,
  velocityPxMs: number,
  stepPx: number
): number {
  const remainingPx = Math.abs(remainingProgress) * Math.max(1, stepPx);
  const speed = Math.max(Math.abs(velocityPxMs), 0.35);
  const fromVelocity = remainingPx / (speed * 1000);
  return clamp(fromVelocity, TOUCH_SNAP_DURATION_MIN_S, TOUCH_SNAP_DURATION_MAX_S);
}

/**
 * Mobile/touch one-swipe → one-section target.
 * Caps travel at ±1 from the section where the gesture began so Android
 * flings do not skip chapters or feel like discrete mouse-wheel notches.
 */
export function computeTouchSectionTarget(
  startProgress: number,
  releaseProgress: number,
  fingerDeltaY: number,
  velocityY: number
): number {
  const start = clamp(Math.round(startProgress), 0, MAX_PROGRESS);
  const nextByDistance = fingerDeltaY >= TOUCH_COMMIT_DISTANCE_PX;
  const prevByDistance = fingerDeltaY <= -TOUCH_COMMIT_DISTANCE_PX;
  const nextByVelocity = velocityY >= TOUCH_COMMIT_VELOCITY_PX_MS;
  const prevByVelocity = velocityY <= -TOUCH_COMMIT_VELOCITY_PX_MS;
  const nextByProgress = releaseProgress - start >= 0.08;
  const prevByProgress = start - releaseProgress >= 0.08;

  const goNext = nextByDistance || nextByVelocity || nextByProgress;
  const goPrev = prevByDistance || prevByVelocity || prevByProgress;

  if (goNext && goPrev) {
    const nextScore =
      Math.max(0, fingerDeltaY) / TOUCH_COMMIT_DISTANCE_PX +
      Math.max(0, velocityY) / TOUCH_COMMIT_VELOCITY_PX_MS;
    const prevScore =
      Math.max(0, -fingerDeltaY) / TOUCH_COMMIT_DISTANCE_PX +
      Math.max(0, -velocityY) / TOUCH_COMMIT_VELOCITY_PX_MS;
    if (nextScore >= prevScore) return Math.min(MAX_PROGRESS, start + 1);
    return Math.max(0, start - 1);
  }
  if (goNext) return Math.min(MAX_PROGRESS, start + 1);
  if (goPrev) return Math.max(0, start - 1);
  return start;
}

/**
 * Exact solver for CSS cubic-bezier(0, 0, 0.58, 1) (standard smooth ease-out).
 * Produces a natural, gentle deceleration tail without harsh expo-out clunking.
 */
export function cubicBezierEaseOut(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const x1 = 0.0;
  const y1 = 0.0;
  const x2 = 0.58;
  const y2 = 1.0;
  let lo = 0;
  let hi = 1;
  let u = t;

  for (let i = 0; i < 20; i++) {
    u = 0.5 * (lo + hi);
    const inv = 1 - u;
    const x = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
    if (x < t) {
      lo = u;
    } else {
      hi = u;
    }
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
}

export const FLIGHT_DURATION_MS = 1250;

/**
 * Computes weighted duration for full or mid-flight reversed logo transitions,
 * using a sub-linear curve so partial reversals retain editorial inertia.
 */
export function computeFlightDurationMs(distance: number): number {
  const d = clamp(Math.abs(distance), 0, 1);
  if (d <= 0) return 0;
  return Math.max(380, Math.round(FLIGHT_DURATION_MS * Math.pow(d, 0.72)));
}

/**
 * Exact solver for cubic-bezier(0.45, 0, 0.15, 1) — smooth, symmetric editorial S-curve
 * applied to elapsed animation time (0 -> 1) in BOTH directions so scroll-down and scroll-up feel identical.
 */
export function cubicBezierFlightEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const x1 = 0.45;
  const y1 = 0.0;
  const x2 = 0.15;
  const y2 = 1.0;

  let lo = 0;
  let hi = 1;
  let u = t;

  for (let i = 0; i < 20; i++) {
    u = 0.5 * (lo + hi);
    const inv = 1 - u;
    const x = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
    if (x < t) {
      lo = u;
    } else {
      hi = u;
    }
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
}

/**
 * Scroll-scrubbed logo flight for Stage 7 -> 8. Starts the moment scroll leaves Stage 7
 * and finishes with the bottle's butterly land (~first 72% of the step).
 */
export function computeScrollFlightProgress(progress: number): number {
  const t = clamp((progress - 7) / 0.72, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Direction-aware, hysteresis-guarded trigger for the Stage 7 <-> Stage 8 logo flight:
 * - Aligned with computeSettleTarget (0.12 / 0.88) so the logo lifts off the moment a scroll commits
 * - Protected by dead-zone hysteresis bands (<= 7.06 and >= 7.94) to absorb micro-nudges & recoil
 * - Immediately synchronizes when keyboard, nav, or settle explicitly commits to Stage 7 or Stage 8
 * Prefer computeScrollFlightProgress for rendering (scroll-synced, no independent catch-up).
 */
export function computeFlightTarget(
  currentTarget: 0 | 1,
  progress: number,
  direction: number,
  pendingSettleTarget: number | null = null
): 0 | 1 {
  if (progress <= 7.06) {
    if (pendingSettleTarget !== null && pendingSettleTarget >= 8 && progress >= 7.01) return 1;
    return 0;
  }
  if (progress >= 7.94) {
    if (pendingSettleTarget !== null && pendingSettleTarget <= 7 && progress <= 7.99) {
      return 0;
    }
    return 1;
  }

  if (pendingSettleTarget !== null && pendingSettleTarget >= 8) return 1;
  if (pendingSettleTarget !== null && pendingSettleTarget <= 7) return 0;

  if (currentTarget === 0 && direction > 0 && progress >= 7.12) return 1;
  if (currentTarget === 1 && direction < 0 && progress <= 7.88) return 0;

  if (direction === 0) {
    if (progress >= 7.55) return 1;
    if (progress <= 7.45) return 0;
  }

  return currentTarget;
}

export function computeSettleTarget(progress: number, direction: number): number {
  const p = clamp(progress, 0, MAX_PROGRESS);
  const base = Math.floor(p);
  const frac = p - base;
  if (base >= MAX_PROGRESS) return MAX_PROGRESS;
  if (frac < 1e-4) return base;
  if (frac > 1 - 1e-4) return base + 1;

  if (direction >= 0) {
    return frac > 0.12 + 1e-9 ? Math.min(MAX_PROGRESS, base + 1) : base;
  }
  return frac < 0.88 - 1e-9 ? base : Math.min(MAX_PROGRESS, base + 1);
}

export function computeSettleDuration(currentProgress: number, targetState: number): number {
  const remaining = Math.abs(targetState - currentProgress);
  return Math.max(0.25, remaining * 1.0);
}

export function computeKeyJumpDuration(distance: number): number {
  return Math.min(1.6, Math.max(0.35, Math.abs(distance) * 0.35));
}

export interface FrameMetrics {
  vw: number;
  vh: number;
  isPort: boolean;
  W: number;
  H: number;
  u: number;
  ox: number;
  oy: number;
  spread: number;
  BELOW: number;
  ABOVE: number;
  sx: (x: number) => number;
}

export function computeFrame(vw: number, vh: number): FrameMetrics {
  const safeVw = Math.max(1, vw);
  const safeVh = Math.max(1, vh);
  const isPort = safeVw / safeVh < 0.9;
  const W = isPort ? 390 : 1440;
  const H = isPort ? 844 : 900;
  const u = Math.min(safeVw / W, safeVh / H);
  const ox = (safeVw - W * u) / 2;
  const oy = (safeVh - H * u) / 2;
  const spread = isPort ? clamp(((safeVw / u) / 390) * 0.92, 1, 1.55) : 1;
  const BELOW = (safeVh - oy) / u;
  const ABOVE = oy === 0 ? 0 : -oy / u;
  const sx = (x: number) => W / 2 + (x - W / 2) * spread;

  return {
    vw: safeVw,
    vh: safeVh,
    isPort,
    W,
    H,
    u,
    ox,
    oy,
    spread,
    BELOW,
    ABOVE,
    sx,
  };
}

export interface NavMetrics {
  padX: number;
  padTop: number;
  logoHeightPx: number;
  linkSize: number;
  linkGap: number;
  estimatedBottomPx: number;
}

export function computeNavMetrics(frame: FrameMetrics): NavMetrics {
  const { vw, vh, isPort, u } = frame;
  if (!isPort) {
    const n = Math.min(vw / 1440, vh / 900);
    // Align centered nav links vertically with the Stage 8 corner logo centerline (23 + 61/2 = 53.5 at 1920)
    const wScale = vw / 1920;
    const cornerCenterY = (23 + 61 / 2) * wScale;
    const padX = Math.max(24, 40 * wScale);
    const padTop = Math.max(14, cornerCenterY - 22);
    const logoHeightPx = 61 * wScale;
    const linkSize = Math.max(13, 16 * n);
    const linkGap = Math.max(18, 34 * n);
    const estimatedBottomPx = Math.max(padTop + 44, (23 + 61) * wScale);
    return { padX, padTop, logoHeightPx, linkSize, linkGap, estimatedBottomPx };
  }

  const padX = Math.max(16, Math.min(24, vw * 0.05));
  const padTop = Math.max(12, 14 * u);
  // Landed Stage 8 corner mark — keep readable inside the 44px mobile top bar
  const logoHeightPx = clamp(32 * u, 28, 36);
  const linkSize = Math.max(12, 13 * u);
  const linkGap = 16;
  // Compact mobile top bar: 44px touch-height row holding active chapter / landed logo + hamburger trigger
  const estimatedBottomPx = padTop + 44;
  return { padX, padTop, logoHeightPx, linkSize, linkGap, estimatedBottomPx };
}

export interface TypeSizes {
  headlinePx: number;
  blendsPx: number;
  markLogoPx: number;
  markSubPx: number;
  labelPx: number;
  skuLabelPx: number;
  blendsFrameFs: number;
  markFrameH: number;
}

export function computeTypeSizes(frame: FrameMetrics): TypeSizes {
  const { isPort, u } = frame;
  const blendsFrameFs = isPort ? 98 : 264;
  // Portrait Stage 7 wordmark: a bit larger so the centered brand reads against the SKU trio
  const markLogoFrameH = isPort ? 54 : 64;
  const markFrameH = markLogoFrameH + (isPort ? 22 : 28);
  return {
    headlinePx: (isPort ? 70 : 148) * u,
    blendsPx: blendsFrameFs * u,
    markLogoPx: markLogoFrameH * u,
    markSubPx: Math.max(9.5, (isPort ? 10 : 13) * u),
    labelPx: Math.max(9.5, (isPort ? 11.5 : 21) * u),
    skuLabelPx: Math.max(10.5, (isPort ? 11.5 : 17) * u),
    blendsFrameFs,
    markFrameH,
  };
}

export interface DunesGeometry {
  hillPx: number;
  widthPx: number;
  heightPx: number;
  topPx: number;
  topFrame: number;
}

export function computeDunesGeometry(frame: FrameMetrics): DunesGeometry {
  const { vw, vh, isPort, W, u, oy } = frame;
  const hill = isPort ? 344 : 386;
  const hillPx = oy + hill * u;
  const neededH = (vh - hillPx) / (1 - HERO_CREST_RATIO);
  let heightPx = Math.max(vw * HERO_ASPECT, W * u * HERO_ASPECT, neededH + 2);
  if (isPort) {
    heightPx = Math.max(heightPx, neededH * 1.04);
  }
  const widthPx = heightPx / HERO_ASPECT;
  const topPx = hillPx - HERO_CREST_RATIO * heightPx;
  const topFrame = (topPx - oy) / u;

  return { hillPx, widthPx, heightPx, topPx, topFrame };
}

export interface FoliageGeometry {
  widthPx: number;
  leftHeightPx: number;
  rightHeightPx: number;
  leftXPx: number;
  rightXPx: number;
  leftY0Px: number;
  rightY0Px: number;
  leftY0Frame: number;
  rightY0Frame: number;
}

export function computeFoliageGeometry(frame: FrameMetrics): FoliageGeometry {
  const { vw, vh, isPort, u, oy } = frame;
  const widthPx = (isPort ? 138 : 310) * u;
  const leftAspect = FOLIAGE_CROPS.left.h / FOLIAGE_CROPS.left.w;
  const rightAspect = FOLIAGE_CROPS.right.h / FOLIAGE_CROPS.right.w;
  const leftHeightPx = widthPx * leftAspect;
  const rightHeightPx = widthPx * rightAspect;

  const leftXPx = -0.05 * widthPx;
  const rightXPx = vw - 0.95 * widthPx;
  const leftY0Px = vh - 0.9 * leftHeightPx;
  const rightY0Px = vh - 0.9 * rightHeightPx;

  return {
    widthPx,
    leftHeightPx,
    rightHeightPx,
    leftXPx,
    rightXPx,
    leftY0Px,
    rightY0Px,
    leftY0Frame: (leftY0Px - oy) / u,
    rightY0Frame: (rightY0Px - oy) / u,
  };
}

export interface Stage7GroundGeometry {
  widthPx: number;
  heightPx: number;
  topPx: number;
  widthFrame: number;
  heightFrame: number;
  topFrame: number;
  leftPlinthX: number;
  centerPlinthX: number;
  rightPlinthX: number;
  leftLabelX: number;
  centerLabelX: number;
  rightLabelX: number;
  sideTopY: number;
  centerTopY: number;
  sideLabelY: number;
  centerLabelY: number;
}

export function computeStage7GroundGeometry(
  frame: FrameMetrics
): Stage7GroundGeometry {
  const { vw, vh, isPort, W, H, u, ox, oy, BELOW } = frame;

  // Desktop fills viewport width (clamped so the 2:1 plate stays product-scale on ultra-wide);
  // Mobile spans generously edge-to-edge so all 3 travertine plinths fill the 390 frame cleanly.
  // 0.96 (was 1.02) keeps short-wide desktops from letting the tall plate climb into the wordmark.
  const widthFrame = isPort
    ? clamp((vw / u) * 1.36, 515, 620)
    : clamp(Math.max(W, vw / u), W, (H / STAGE7_GROUND_ASPECT) * 0.96);
  const heightFrame = widthFrame * STAGE7_GROUND_ASPECT;
  // On mobile portrait, lift plinths cleanly so SKU captions clear the bottom-right WhatsApp FAB.
  // Sink the seated trio (stones + SKUs + captions) so the Stage 7 wordmark clears the
  // center bottle, but never so far that SKU captions leave the viewport.
  const naturalBottom = isPort
    ? Math.min(BELOW - 68, H - 72)
    : Math.min(BELOW, H + Math.max(0, BELOW - H) * 0.5);
  const plinthFloorPadPx = isPort ? 24 : 10;
  // Preserve bottom floor margin beneath the center stone (stone bevel ends at ~0.875)
  const plinthBottomClearanceYf = 0.935;
  const maxSinkByPlinth =
    (vh - plinthFloorPadPx - oy) / u -
    naturalBottom +
    heightFrame * (1 - plinthBottomClearanceYf);
  const desiredSink = isPort ? 12 : 56;
  const sinkFrame = clamp(desiredSink, 0, Math.max(0, maxSinkByPlinth));
  const bottomFrame = naturalBottom + sinkFrame;
  const topFrame = bottomFrame - heightFrame;

  const widthPx = widthFrame * u;
  const heightPx = heightFrame * u;
  const topPx = oy + topFrame * u;

  const leftEdgeFrame = W / 2 - widthFrame / 2;
  const leftPlinthX = leftEdgeFrame + widthFrame * STAGE7_PLINTH_ANCHORS.left.xf;
  const centerPlinthX = leftEdgeFrame + widthFrame * STAGE7_PLINTH_ANCHORS.center.xf;
  const rightPlinthX = leftEdgeFrame + widthFrame * STAGE7_PLINTH_ANCHORS.right.xf;
  const leftLabelX = leftEdgeFrame + widthFrame * STAGE7_PLINTH_ANCHORS.left.labelXf;
  const centerLabelX = leftEdgeFrame + widthFrame * STAGE7_PLINTH_ANCHORS.center.labelXf;
  const rightLabelX = leftEdgeFrame + widthFrame * STAGE7_PLINTH_ANCHORS.right.labelXf;

  const sideTopY = topFrame + heightFrame * STAGE7_PLINTH_ANCHORS.left.topYf;
  const centerTopY = topFrame + heightFrame * STAGE7_PLINTH_ANCHORS.center.topYf;
  const sideLabelY = topFrame + heightFrame * STAGE7_PLINTH_ANCHORS.left.labelYf;
  const centerLabelY = topFrame + heightFrame * STAGE7_PLINTH_ANCHORS.center.labelYf;

  // ox unused here — plinths are centered on frame width, not viewport offset
  void ox;

  return {
    widthPx,
    heightPx,
    topPx,
    widthFrame,
    heightFrame,
    topFrame,
    leftPlinthX,
    centerPlinthX,
    rightPlinthX,
    leftLabelX,
    centerLabelX,
    rightLabelX,
    sideTopY,
    centerTopY,
    sideLabelY,
    centerLabelY,
  };
}

export interface ItemTransform {
  x: number;
  y: number;
  w: number;
  r: number;
  o: number;
}

export interface TextTransform {
  x: number;
  y: number;
  o: number;
}

export interface FunnelTransform {
  x: number;
  top: number;
  w: number;
  o: number;
}

export interface StageState {
  bgFieldO: number;
  bgProdO: number;
  bgStage7O: number;
  dunesDy: number;
  stage7GroundDy: number;
  stage7GroundO: number;
  flLeftY: number;
  flRightY: number;
  headline: { x: number; y: number };
  blends: TextTransform;
  mark: TextTransform;
  funnel: FunnelTransform;
  items: Record<StageItemId, ItemTransform>;
  labels: Record<LabelId, TextTransform>;
  skuLabels: Record<SkuLabelId, TextTransform>;
}

// Option 2 ("Hidden in Plain Sight") State 0 coordinates:
// - Red-skin kernels & peeled hearts nestled low in the dark foreground soil furrows beside the peanut plants
// - Vitamins A, D, E floating softly as warm golden-hour morning sun-bokeh / dew orbs along the valley haze
// - Stainless micro-filter stays hidden below the earth ridge on State 0 and unearths smoothly into State 1
const HERO_OPT2_DESK: Record<
  Exclude<ElementId, 'i_filter'>,
  [number, number, number, number, number]
> = {
  // [x, y, width, rotateDeg, opacity]
  i_kernels: [274, 818, 94, -9, 0.96],
  i_hearts: [1142, 824, 86, 8, 0.96],
  i_vit_a: [545, 512, 46, 0, 0.64],
  i_vit_d: [875, 456, 52, 0, 0.66],
  i_vit_e: [1068, 502, 44, 0, 0.62],
};

const HERO_OPT2_PORT: Record<
  Exclude<ElementId, 'i_filter'>,
  [number, number, number, number, number]
> = {
  i_kernels: [142, 766, 62, -9, 0.96],
  i_hearts: [254, 778, 56, 8, 0.96],
  i_vit_a: [82, 454, 34, 0, 0.64],
  i_vit_d: [222, 428, 38, 0, 0.66],
  i_vit_e: [312, 476, 32, 0, 0.62],
};

// State 1: Balanced optical weights in the 3x2 (DESK) / 2x3 (PORT) editorial specimen grid
const GRID_WIDTH_DESK: Record<ElementId, number> = {
  i_kernels: 240,
  i_hearts: 212,
  i_filter: 186,
  i_vit_a: 162,
  i_vit_d: 162,
  i_vit_e: 162,
};

const GRID_WIDTH_PORT: Record<ElementId, number> = {
  i_kernels: 142,
  i_hearts: 124,
  i_filter: 108,
  i_vit_a: 96,
  i_vit_d: 96,
  i_vit_e: 96,
};

// State 2: All 6 purity & nutrition elements (including the micro-filter) gather together in one bold, generous cluster above the rising glass funnel
const GATHER_DESK: Record<ElementId, [number, number, number, number]> = {
  i_kernels: [-206, -74, 224, -6],
  i_hearts: [6, -90, 204, 5],
  i_filter: [206, -66, 174, 0],
  i_vit_a: [-162, 84, 152, 0],
  i_vit_d: [4, 76, 154, 0],
  i_vit_e: [170, 92, 152, 0],
};

const GATHER_PORT: Record<ElementId, [number, number, number, number]> = {
  i_kernels: [-106, -66, 128, -6],
  i_hearts: [4, -78, 118, 5],
  i_filter: [108, -58, 102, 0],
  i_vit_a: [-92, 70, 92, 0],
  i_vit_d: [2, 62, 94, 0],
  i_vit_e: [96, 74, 92, 0],
};

// State 3: 5 ingredients nestled inside the upper glass funnel cone (i_filter snaps separately to spout tip)
const FUNNEL_EL_DESK: Record<Exclude<ElementId, 'i_filter'>, [number, number, number, number]> = {
  i_kernels: [622, 224, 152, -8],
  i_hearts: [812, 226, 138, 7],
  i_vit_a: [656, 326, 96, 0],
  i_vit_d: [782, 326, 96, 0],
  i_vit_e: [720, 404, 86, 0],
};

const FUNNEL_EL_PORT: Record<Exclude<ElementId, 'i_filter'>, [number, number, number, number]> = {
  i_kernels: [142, 246, 90, -8],
  i_hearts: [248, 248, 82, 7],
  i_vit_a: [158, 310, 58, 0],
  i_vit_d: [232, 310, 58, 0],
  i_vit_e: [195, 360, 52, 0],
};

function buildSeatedProduct(
  x: number,
  restingY: number,
  prodW: number,
  prodId: 'prod_l' | 'prod_m' | 'prod_r',
  offsetY = 0
): { prod: ItemTransform; prodTop: number } {
  const prodH = prodW * ITEM_ASPECTS[prodId];
  const prodBottom = restingY + offsetY;
  const prodTop = prodBottom - prodH;
  return {
    prod: {
      x,
      y: prodBottom - prodH / 2,
      w: prodW,
      r: 0,
      o: 1,
    },
    prodTop,
  };
}

export function buildStates(
  frame: FrameMetrics,
  dunesGeo: DunesGeometry,
  foliageGeo: FoliageGeometry,
  navBottomPx: number,
  stage7Geo: Stage7GroundGeometry = computeStage7GroundGeometry(frame)
): StageState[] {
  const { isPort, W, u, oy, BELOW, ABOVE, sx } = frame;
  const typeSizes = computeTypeSizes(frame);

  // Hero exit travel
  const down = BELOW - dunesGeo.topFrame + 40;
  const headX0 = isPort ? sx(22) : 92;
  // Keep "Bhumi / Groundnut Oil" clear of the desktop peanut-field ridge at rest (still crosses in motion)
  const headY0 = isPort ? 218 : 144;

  // Grid positions (State 1)
  const gridCols = isPort ? [sx(102), sx(288)] : [292, 720, 1150];
  const gridItemRows = isPort ? [242, 456, 670] : [355, 712];
  const gridLabelRows = isPort ? [152, 366, 580] : [188, 548];
  const gridWidths = isPort ? GRID_WIDTH_PORT : GRID_WIDTH_DESK;

  const gridItems = {} as Record<ElementId, { x: number; y: number; w: number }>;
  const gridLabels = {} as Record<LabelId, { x: number; y: number }>;

  ELEMENT_ORDER.forEach((elId, idx) => {
    const col = isPort ? idx % 2 : idx % 3;
    const row = isPort ? Math.floor(idx / 2) : Math.floor(idx / 3);
    gridItems[elId] = {
      x: gridCols[col],
      y: gridItemRows[row],
      w: gridWidths[elId],
    };
  });

  ELEMENT_LABELS.forEach(({ id, elementId }) => {
    const idx = ELEMENT_ORDER.indexOf(elementId);
    const col = isPort ? idx % 2 : idx % 3;
    const row = isPort ? Math.floor(idx / 2) : Math.floor(idx / 3);
    gridLabels[id] = {
      x: gridCols[col],
      y: gridLabelRows[row],
    };
  });

  // Gather (State 2) — generous vertical center between nav and rising funnel rim
  const gatherCenterX = W / 2;
  const gatherCenterY = isPort ? 325 : 320;
  const gatherOffsets = isPort ? GATHER_PORT : GATHER_DESK;

  // Glass funnel & shifts (States 2..5)
  const funW = isPort ? 340 : 540;
  const funH = funW * FUNNEL_ASPECT;
  const funTop2 = isPort ? 650 : 675;
  const funTop3 = isPort ? 185 : 128;
  const shift4 = isPort ? -260 : -450;
  const shift5 = isPort ? -560 : -760;
  const funTop5 = Math.min(funTop3 + shift5 - 0.4 * funH, ABOVE - funH - 40);

  // PURE lettering (States 0..7)
  const blendsWaitY = Math.max(
    isPort ? 960 : 1080,
    BELOW + typeSizes.blendsFrameFs * 0.7
  );
  const blendsY3 = isPort ? 496 : 615;
  const blendsY4 = blendsY3 + shift4;
  const blendsY5 = blendsY3 + shift5 - 300;

  // Golden Vitamin A & D oil drop + fitted spout micro-filter geometry (States 0..7)
  const dropW = isPort ? 68 : 104;
  const dropH = dropW * ITEM_ASPECTS.drop;
  const spoutTip3 = funTop3 + funH * FUNNEL_SPOUT_TIP_Y_RATIO;
  const spoutFilterW = funW * FUNNEL_SPOUT_FILTER_WIDTH_RATIO;
  const spoutFilterH = spoutFilterW * FILTER_FLAT_ASPECT;
  const filterY3 = spoutTip3 + 2;
  const filterY4 = filterY3 + shift4;
  const filterY5 = funTop5 + funH * FUNNEL_SPOUT_TIP_Y_RATIO + 2;

  // Full solo 1L Bhumi bottle (real capless threaded neck) + yellow screw cap (States 5 & 6)
  // Framed so the ENTIRE bottle from open neck / seated cap down to its base is 100% visible (never cropped)
  const bigBottleW = isPort ? 150 : 196;
  const bigBottleH = bigBottleW * ITEM_ASPECTS.prod_m;
  const bigBottleTop = isPort ? 222 : 188;
  const bigBottleCenterY = bigBottleTop + bigBottleH / 2;

  const bigCapW = bigBottleW * BOTTLE_CAP_WIDTH_RATIO;
  const bigCapH = bigCapW * ITEM_ASPECTS.cap_m;
  const bigCapWaitCenterY = ABOVE - bigCapH * 1.1;
  // Cap slides right over the exposed clear PET screw threads and seats flush onto the neck collar ring
  const bigCapSeatedCenterY =
    bigBottleTop + bigBottleH * BOTTLE_NECK_COLLAR_Y_RATIO - bigCapH / 2;

  // Final 3-SKU product line-up (State 7) — centered directly on measured travertine top faces
  const rowX = [
    stage7Geo.leftPlinthX,
    stage7Geo.centerPlinthX,
    stage7Geo.rightPlinthX,
  ];
  const rowRestY = [stage7Geo.sideTopY, stage7Geo.centerTopY, stage7Geo.sideTopY];
  // Proportional to stone plate width so Jar, Bottle, and Tin keep identical stone margins on Desktop & Mobile
  const rowProdW = [
    stage7Geo.widthFrame * 0.147,
    stage7Geo.widthFrame * (isPort ? 0.092 : 0.082),
    stage7Geo.widthFrame * 0.154,
  ];

  const minRestY = Math.min(...rowRestY);
  const maxProdTallH = Math.max(
    rowProdW[0] * ITEM_ASPECTS.prod_l,
    rowProdW[1] * (ITEM_ASPECTS.prod_m + BOTTLE_CAP_WIDTH_RATIO * ITEM_ASPECTS.cap_m),
    rowProdW[2] * ITEM_ASPECTS.prod_r
  );
  // Rise distance guarantees the carved travertine plinths AND side products stay 100% hidden below viewport through State 6
  const groundOffscreenDy = BELOW - (stage7Geo.topFrame + stage7Geo.heightFrame * 0.52) + 80;
  const goneRise = Math.max(groundOffscreenDy, BELOW - minRestY + maxProdTallH + 80);

  // Dharti colored logo wordmark (State 7) — sits in the sunlit wall with clear air above the products
  const markMinY = isPort ? 258 : 158;
  const markY7 = Math.max(
    markMinY,
    (navBottomPx + 16 - oy) / u + typeSizes.markFrameH * 0.52
  );

  const heroOpt2 = isPort ? HERO_OPT2_PORT : HERO_OPT2_DESK;
  const funnelEl = isPort ? FUNNEL_EL_PORT : FUNNEL_EL_DESK;
  const unearthRise = isPort ? 160 : 210;

  const states: StageState[] = [];

  for (let s = 0; s < STATE_COUNT; s++) {
    const bgFieldO = s >= 2 && s <= 4 ? 1 : 0;
    const bgProdO = s >= 5 ? 1 : 0;
    const bgStage7O = s >= 7 ? 1 : 0;
    const dunesDy = s === 0 ? 0 : down;
    // Full 100vh upward exit from Stage 7 -> Stage 8 (products -> ribbon) as the 3D showcase rises
    const stage8ExitUp = -(BELOW - ABOVE);
    const stage7GroundDy = s < 7 ? goneRise : s >= 8 ? stage8ExitUp : 0;
    const stage7GroundO = s === 7 ? 1 : 0;
    const flLeftY = s === 0 ? foliageGeo.leftY0Frame : BELOW + 40;
    const flRightY = s === 0 ? foliageGeo.rightY0Frame : BELOW + 40;
    const headline = {
      x: headX0,
      y: s === 0 ? headY0 : headY0 + down,
    };

    // PURE
    let blendsY = blendsWaitY;
    let blendsO = 1;
    if (s === 3) blendsY = blendsY3;
    else if (s === 4) blendsY = blendsY4;
    else if (s >= 5) {
      blendsY = blendsY5;
      blendsO = 0;
    }

    // Dharti Logo Mark (centered anchor for Stage 7; Stage 8 flight is driven by computeFlyingLogoPose)
    const mark: TextTransform = {
      x: W / 2,
      y: s >= 7 ? markY7 : markY7 - 18,
      o: s === 7 ? 1 : 0,
    };

    // Glass Funnel
    let funTop = BELOW + 60;
    if (s === 2) funTop = funTop2;
    else if (s === 3) funTop = funTop3;
    else if (s === 4) funTop = funTop3 + shift4;
    else if (s >= 5) funTop = funTop5;

    const funnel: FunnelTransform = {
      x: W / 2,
      top: funTop,
      w: funW,
      o: 1,
    };

    const items = {} as Record<StageItemId, ItemTransform>;

    // 1. Six purity & nutrition elements:
    //    State 0 (Option 2): kernels/hearts nestled in foreground soil, A/D/E as warm horizon sun-bokeh, micro-filter hidden until scroll
    for (const elId of ELEMENT_ORDER) {
      if (s === 0) {
        if (elId === 'i_filter') {
          const g = gridItems.i_filter;
          items.i_filter = {
            x: g.x,
            y: g.y + unearthRise,
            w: g.w * 0.58,
            r: -6,
            o: 0,
          };
        } else {
          const [hx, hy, hw, hr, ho] = heroOpt2[elId];
          items[elId] = { x: sx(hx), y: hy, w: hw, r: hr, o: ho };
        }
      } else if (s === 1) {
        const g = gridItems[elId];
        items[elId] = { x: g.x, y: g.y, w: g.w, r: 0, o: 1 };
      } else if (s === 2) {
        const [dx, dy, gw, gr] = gatherOffsets[elId];
        items[elId] = {
          x: gatherCenterX + dx,
          y: gatherCenterY + dy,
          w: gw,
          r: gr,
          o: 1,
        };
      } else if (elId === 'i_filter') {
        if (s === 3) {
          items.i_filter = { x: W / 2, y: filterY3, w: spoutFilterW, r: 0, o: 1 };
        } else if (s === 4) {
          items.i_filter = { x: W / 2, y: filterY4, w: spoutFilterW, r: 0, o: 1 };
        } else {
          items.i_filter = { x: W / 2, y: filterY5, w: spoutFilterW, r: 0, o: 0 };
        }
      } else if (s === 3) {
        const [fx, fy, fw, fr] = funnelEl[elId];
        items[elId] = { x: fx, y: fy, w: fw, r: fr, o: 1 };
      } else if (s === 4) {
        const [fx, fy, fw, fr] = funnelEl[elId];
        items[elId] = { x: fx, y: fy + shift4, w: fw, r: fr, o: 1 };
      } else {
        const [fx, fy, fw, fr] = funnelEl[elId];
        items[elId] = { x: fx, y: fy + shift5 - 200, w: fw, r: fr, o: 0 };
      }
    }

    // 2. Grid Labels
    const labels = {} as Record<LabelId, TextTransform>;
    for (const { id } of ELEMENT_LABELS) {
      const g = gridLabels[id];
      if (s === 0) {
        labels[id] = { x: g.x, y: g.y + 24, o: 0 };
      } else if (s === 1) {
        labels[id] = { x: g.x, y: g.y, o: 1 };
      } else {
        labels[id] = { x: g.x, y: g.y - 14, o: 0 };
      }
    }

    // 3. Vitamin A & D Golden Oil Drop emerging cleanly from beneath the attached micro-filter
    if (s <= 3) {
      items.drop = {
        x: W / 2,
        y: filterY3,
        w: dropW * 0.32,
        r: 0,
        o: 0,
      };
    } else if (s === 4) {
      items.drop = {
        x: W / 2,
        y: filterY4 + spoutFilterH / 2 + dropH / 2 + (isPort ? 12 : 16),
        w: dropW,
        r: 0,
        o: 1,
      };
    } else {
      items.drop = {
        x: W / 2,
        y: bigBottleTop + 0.3 * dropH,
        w: dropW * 0.56,
        r: 0,
        o: 0,
      };
    }

    // 4. Side products (5L Jar left, 15L Tin right) rise onto plinths at Stage 7 and scroll UPWARD on Stage 8+
    const sideOffset = s < 7 ? goneRise : s >= 8 ? stage8ExitUp : 0;
    const midOffset = s < 7 ? goneRise : 0;
    const leftCol = buildSeatedProduct(
      rowX[0],
      rowRestY[0],
      rowProdW[0],
      'prod_l',
      sideOffset
    );
    const rightCol = buildSeatedProduct(
      rowX[2],
      rowRestY[2],
      rowProdW[2],
      'prod_r',
      sideOffset
    );
    const midCol = buildSeatedProduct(
      rowX[1],
      rowRestY[1],
      rowProdW[1],
      'prod_m',
      midOffset
    );

    items.prod_l = leftCol.prod;
    items.prod_r = rightCol.prod;

    // 5. Center 1L Bhumi Bottle (capless threaded body) + Yellow Screw Cap
    const finalBottleH = rowProdW[1] * ITEM_ASPECTS.prod_m;
    const finalCapW = rowProdW[1] * BOTTLE_CAP_WIDTH_RATIO;
    const finalCapH = finalCapW * ITEM_ASPECTS.cap_m;
    const finalCapCenterY =
      midCol.prodTop + finalBottleH * BOTTLE_NECK_COLLAR_Y_RATIO - finalCapH / 2;

    if (s <= 4) {
      items.prod_m = {
        x: W / 2,
        y: BELOW + 40 + bigBottleH / 2,
        w: bigBottleW,
        r: 0,
        o: 1,
      };
      items.cap_m = {
        x: W / 2,
        y: bigCapWaitCenterY,
        w: bigCapW,
        r: 0,
        o: 1,
      };
    } else if (s === 5) {
      items.prod_m = {
        x: W / 2,
        y: bigBottleCenterY,
        w: bigBottleW,
        r: 0,
        o: 1,
      };
      items.cap_m = {
        x: W / 2,
        y: bigCapWaitCenterY,
        w: bigCapW,
        r: 0,
        o: 1,
      };
    } else if (s === 6) {
      items.prod_m = {
        x: W / 2,
        y: bigBottleCenterY,
        w: bigBottleW,
        r: 0,
        o: 1,
      };
      items.cap_m = {
        x: W / 2,
        y: bigCapSeatedCenterY,
        w: bigCapW,
        r: 0,
        o: 1,
      };
    } else {
      items.prod_m = midCol.prod;
      items.cap_m = {
        x: rowX[1],
        y: finalCapCenterY,
        w: finalCapW,
        r: 0,
        o: 1,
      };
    }

    // 6. Quiet engraved SKU captions centered directly on each travertine stone front face at Stage 7 only
    const skuVisible = s === 7;
    const skuOffsetY = stage7GroundDy;
    const skuLabels: Record<SkuLabelId, TextTransform> = {
      s_l: {
        x: stage7Geo.leftLabelX,
        y: stage7Geo.sideLabelY + skuOffsetY,
        o: skuVisible ? 0.88 : 0,
      },
      s_m: {
        x: stage7Geo.centerLabelX,
        y: stage7Geo.centerLabelY + skuOffsetY,
        o: skuVisible ? 0.88 : 0,
      },
      s_r: {
        x: stage7Geo.rightLabelX,
        y: stage7Geo.sideLabelY + skuOffsetY,
        o: skuVisible ? 0.88 : 0,
      },
    };

    states.push({
      bgFieldO,
      bgProdO,
      bgStage7O,
      dunesDy,
      stage7GroundDy,
      stage7GroundO,
      flLeftY,
      flRightY,
      headline,
      blends: { x: W / 2, y: blendsY, o: blendsO },
      mark,
      funnel,
      items,
      labels,
      skuLabels,
    });
  }

  return states;
}

function lerpItem(a: ItemTransform, b: ItemTransform, t: number): ItemTransform {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    w: lerp(a.w, b.w, t),
    r: lerp(a.r, b.r, t),
    o: lerp(a.o, b.o, t),
  };
}

function lerpText(a: TextTransform, b: TextTransform, t: number): TextTransform {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    o: lerp(a.o, b.o, t),
  };
}

export function interpolateState(states: StageState[], progress: number): StageState {
  const p = clamp(progress, 0, states.length - 1);
  const idx = Math.min(states.length - 2, Math.floor(p));
  const t = p - idx;
  const a = states[idx];
  const b = states[idx + 1];

  const items = {} as Record<StageItemId, ItemTransform>;
  for (const id of Object.keys(a.items) as StageItemId[]) {
    if (idx === 0 && id === 'i_filter') {
      // Stainless micro-filter stays hidden in the natural farm scene and unearths smoothly as the studio grid appears
      const localT = clamp((t - 0.18) / 0.76, 0, 1);
      const eased = cubicBezierEaseOut(localT);
      items.i_filter = lerpItem(a.items.i_filter, b.items.i_filter, eased);
    } else {
      items[id] = lerpItem(a.items[id], b.items[id], t);
    }
  }

  // Smooth outward right-hand arc as i_filter sweeps from the State 2 cluster around the glass cone to snap onto the spout tip in State 3
  if (idx === 2 && t > 0 && t < 1) {
    const arcRadius = a.funnel.w < 400 ? 64 : 168;
    items.i_filter.x += Math.sin(t * Math.PI) * arcRadius;
  }

  const labels = {} as Record<LabelId, TextTransform>;
  for (const id of Object.keys(a.labels) as LabelId[]) {
    if (idx === 0) {
      const labelT = cubicBezierEaseOut(clamp((t - 0.42) / 0.54, 0, 1));
      labels[id] = lerpText(a.labels[id], b.labels[id], labelT);
    } else {
      labels[id] = lerpText(a.labels[id], b.labels[id], t);
    }
  }

  const skuLabels = {} as Record<SkuLabelId, TextTransform>;
  for (const { id } of SKU_LABELS) {
    skuLabels[id] = lerpText(a.skuLabels[id], b.skuLabels[id], t);
  }

  return {
    bgFieldO: lerp(a.bgFieldO, b.bgFieldO, t),
    bgProdO: lerp(a.bgProdO, b.bgProdO, t),
    bgStage7O: lerp(a.bgStage7O, b.bgStage7O, t),
    dunesDy: lerp(a.dunesDy, b.dunesDy, t),
    stage7GroundDy: lerp(a.stage7GroundDy, b.stage7GroundDy, t),
    stage7GroundO: lerp(a.stage7GroundO, b.stage7GroundO, t),
    flLeftY: lerp(a.flLeftY, b.flLeftY, t),
    flRightY: lerp(a.flRightY, b.flRightY, t),
    headline: {
      x: lerp(a.headline.x, b.headline.x, t),
      y: lerp(a.headline.y, b.headline.y, t),
    },
    blends: lerpText(a.blends, b.blends, t),
    mark: lerpText(a.mark, b.mark, t),
    funnel: {
      x: lerp(a.funnel.x, b.funnel.x, t),
      top: lerp(a.funnel.top, b.funnel.top, t),
      w: lerp(a.funnel.w, b.funnel.w, t),
      o: lerp(a.funnel.o, b.funnel.o, t),
    },
    items,
    labels,
    skuLabels,
  };
}

export interface FilterAngleFrameStyle {
  opacity: number;
  rotateXDeg: number;
  scaleY: number;
}

function smoothstepWindow(val: number, start: number, end: number): number {
  const k = clamp((val - start) / (end - start), 0, 1);
  return k * k * (3 - 2 * k);
}

/**
 * Computes continuous single-axis 3D perspective pitch + silhouette-matched optical crossfades
 * for the stainless micro-filter as it glides from the State 2 cluster down to cap the funnel spout tip:
 *  - State 0..2: 100% crisp face-on disc (frame 0, rotateX 0deg)
 *  - State 2->3: continuous 3D rotateX pitch (frame 0 -> silhouette-matched frame 2 -> crisp horizontal frame 3)
 *  - State 3..7: 100% crisp horizontal 6th-angle cutout (frame 3, rotateX 0deg)
 */
export function computeFilterAngleFrames(
  progress: number
): [
  FilterAngleFrameStyle,
  FilterAngleFrameStyle,
  FilterAngleFrameStyle,
  FilterAngleFrameStyle,
] {
  const u = clamp(progress - 2, 0, 1);
  if (u <= 0) {
    return [
      { opacity: 1, rotateXDeg: 0, scaleY: 1 },
      { opacity: 0, rotateXDeg: 0, scaleY: 1 },
      { opacity: 0, rotateXDeg: -14, scaleY: 1 },
      { opacity: 0, rotateXDeg: -22, scaleY: 1.24 },
    ];
  }
  if (u >= 1) {
    return [
      { opacity: 0, rotateXDeg: 48, scaleY: 1 },
      { opacity: 0, rotateXDeg: 0, scaleY: 1 },
      { opacity: 0, rotateXDeg: 62, scaleY: 1 },
      { opacity: 1, rotateXDeg: 0, scaleY: 1 },
    ];
  }

  const e = u * u * (3 - 2 * u);
  const b02 = smoothstepWindow(e, 0.32, 0.52);
  const b23 = smoothstepWindow(e, 0.7, 0.9);
  const settle3 = smoothstepWindow(e, 0.7, 1.0);

  return [
    {
      opacity: 1 - b02,
      rotateXDeg: lerp(0, 48, clamp(e / 0.52, 0, 1)),
      scaleY: 1,
    },
    {
      opacity: 0,
      rotateXDeg: 0,
      scaleY: 1,
    },
    {
      opacity: b02 * (1 - b23),
      rotateXDeg: lerp(-14, 62, clamp((e - 0.32) / 0.58, 0, 1)),
      scaleY: 1,
    },
    {
      opacity: b23,
      rotateXDeg: lerp(-22, 0, settle3),
      scaleY: lerp(1.24, 1, settle3),
    },
  ];
}

export function computeFilterAngleWeights(
  progress: number
): [number, number, number, number] {
  const f = computeFilterAngleFrames(progress);
  return [f[0].opacity, f[1].opacity, f[2].opacity, f[3].opacity];
}

/**
 * Option 2 ("Hidden in Plain Sight") atmospheric CSS filter for State 0 -> State 1:
 * - Grounded soil contact shadows + golden-hour earth warmth for foreground peanut kernels/hearts
 * - Soft golden-hour morning sun-bokeh blur + warm halo for Vitamins A, D, E
 * Smoothly clears to 'none' before reaching State 1 so studio specimens remain razor-sharp.
 */
export function computeHeroAtmosphereFilter(
  id: StageItemId,
  progress: number
): string {
  if (progress >= 0.72) return 'none';
  const blend = cubicBezierEaseOut(clamp(1 - progress / 0.72, 0, 1));
  if (blend <= 0.001) return 'none';

  if (id === 'i_kernels' || id === 'i_hearts') {
    const sy1 = (28 * blend).toFixed(1);
    const sb1 = (20 * blend).toFixed(1);
    const sa1 = (0.78 * blend).toFixed(3);
    const sy2 = (8 * blend).toFixed(1);
    const sb2 = (8 * blend).toFixed(1);
    const sa2 = (0.72 * blend).toFixed(3);
    const br = (1 - 0.1 * blend).toFixed(3);
    const sep = (0.18 * blend).toFixed(3);
    const sat = (1 + 0.08 * blend).toFixed(3);
    return `drop-shadow(0 ${sy1}px ${sb1}px rgba(34, 12, 2, ${sa1})) drop-shadow(0 ${sy2}px ${sb2}px rgba(22, 8, 1, ${sa2})) brightness(${br}) sepia(${sep}) saturate(${sat})`;
  }

  if (id === 'i_vit_a' || id === 'i_vit_d' || id === 'i_vit_e') {
    const blurPx = (14 * blend).toFixed(1);
    const glowPx = (64 * blend).toFixed(1);
    const glowA = (0.7 * blend).toFixed(3);
    const br = (1 + 0.14 * blend).toFixed(3);
    const sat = (1 + 0.16 * blend).toFixed(3);
    return `blur(${blurPx}px) brightness(${br}) saturate(${sat}) drop-shadow(0 0 ${glowPx}px rgba(255, 206, 118, ${glowA}))`;
  }

  return 'none';
}

/**
 * Stage 7 grounding is painted directly onto each travertine stone top face in
 * renderStage7GroundCanvas (clipped to the stone surface with zero wall bleed).
 * Keeping the product DOM layers filter-free prevents blurry GPU filter re-rasterization
 * and muddy side halos along the jar, bottle, and tin silhouettes.
 */
export function computeProductGroundingFilter(
  _id: StageItemId,
  _progress: number
): string {
  return 'none';
}

export interface FlyingLogoPose {
  baseWidthPx: number;
  baseHeightPx: number;
  cxPx: number;
  cyPx: number;
  widthPx: number;
  heightPx: number;
  leftPx: number;
  topPx: number;
  scale: number;
  rotateDeg: number;
  opacity: number;
  interactive: boolean;
  subCxPx: number;
  subCyPx: number;
  subOpacity: number;
}

/**
 * Computes the Stage 0..8 pose of the single Dharti brand logo:
 * - Stages 0..6: completely hidden (no corner logo in the nav)
 * - Stage 6 -> 7: glides softly into the centered showcase above the 3 Bhumi products
 * - Stage 7 -> 8: scroll-synced flightProgress (0..1) along a strictly level (0deg) Quadratic
 *   Bézier arc, landing at left 40px, top 23px, 252x61px in time with the bottle ribbon land.
 */
export function computeFlyingLogoPose(
  frame: FrameMetrics,
  typeSizes: TypeSizes,
  navBottomPx: number,
  markY7Frame: number,
  progress: number,
  flightProgress?: number
): FlyingLogoPose {
  const { vw, isPort, u, oy } = frame;
  const h7 = typeSizes.markLogoPx;
  const w7 = h7 * DHARTI_LOGO_ASPECT;
  const subGap = 8;

  const cx7 = vw / 2;
  const cy7 = oy + markY7Frame * u - (subGap + typeSizes.markSubPx) / 2;
  const subCy7 = cy7 + h7 / 2 + subGap + typeSizes.markSubPx / 2;

  // Stage 8 landing target:
  // - Desktop: exact 252x61 at left 40 / top 23 at 1920-wide (scales proportionally with width)
  // - Portrait mobile: left-aligned inside the 44px mobile header bar, vertically centered with the hamburger trigger
  const wScale = vw / 1920;
  const mobilePadX = Math.max(16, Math.min(24, vw * 0.05));
  const mobilePadTop = Math.max(12, 14 * u);
  const h8 = isPort ? clamp(32 * u, 28, 36) : 61 * wScale;
  const w8 = isPort ? h8 * DHARTI_LOGO_ASPECT : 252 * wScale;
  const left8 = isPort ? mobilePadX : 40 * wScale;
  const top8 = isPort ? mobilePadTop + (44 - h8) / 2 : 23 * wScale;
  const cx8 = left8 + w8 / 2;
  const cy8 = top8 + h8 / 2;

  const p = clamp(progress, 0, MAX_PROGRESS);
  const f = clamp(
    flightProgress === undefined ? p - 7 : flightProgress,
    0,
    1
  );

  // Stage 0..6 hidden (unless reverse flight is still finishing back to center)
  if (p <= 6 && f <= 0.001) {
    const cy0 = cy7 - 18 * u;
    return {
      baseWidthPx: w7,
      baseHeightPx: h7,
      cxPx: cx7,
      cyPx: cy0,
      widthPx: w7,
      heightPx: h7,
      leftPx: cx7 - w7 / 2,
      topPx: cy0 - h7 / 2,
      scale: 1,
      rotateDeg: 0,
      opacity: 0,
      interactive: false,
      subCxPx: cx7,
      subCyPx: subCy7 - 18 * u,
      subOpacity: 0,
    };
  }

  // Stage 6..7 entrance glide (and smooth fade if user jumps up while landed)
  const entranceT = clamp(p - 6, 0, 1);
  if (f <= 0.0001) {
    const cy = lerp(cy7 - 18 * u, cy7, entranceT);
    const subCy = lerp(subCy7 - 18 * u, subCy7, entranceT);
    return {
      baseWidthPx: w7,
      baseHeightPx: h7,
      cxPx: cx7,
      cyPx: cy,
      widthPx: w7,
      heightPx: h7,
      leftPx: cx7 - w7 / 2,
      topPx: cy - h7 / 2,
      scale: 1,
      rotateDeg: 0,
      opacity: entranceT,
      interactive: false,
      subCxPx: cx7,
      subCyPx: subCy,
      subOpacity: entranceT,
    };
  }

  // Simple linear path + scale, driven by already ease-in-out scrubbed flightProgress
  const e = f;
  const cx = lerp(cx7, cx8, e);
  const cy = lerp(cy7, cy8, e);
  const scale = lerp(1, h8 / h7, e);
  const widthPx = w7 * scale;
  const heightPx = h7 * scale;

  const subRaw = clamp(e / 0.34, 0, 1);
  const subFade = subRaw * subRaw * (3 - 2 * subRaw);
  const subOpacity = entranceT * (1 - subFade);
  const subCy = lerp(subCy7, subCy7 - 12 * u, subFade);

  return {
    baseWidthPx: w7,
    baseHeightPx: h7,
    cxPx: cx,
    cyPx: cy,
    widthPx,
    heightPx,
    leftPx: cx - widthPx / 2,
    topPx: cy - heightPx / 2,
    scale,
    rotateDeg: 0,
    opacity: entranceT,
    interactive: e >= 0.85 && entranceT >= 0.9,
    subCxPx: cx7,
    subCyPx: subCy,
    subOpacity,
  };
}

