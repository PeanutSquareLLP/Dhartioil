import { clamp, lerp } from './layout';

/** Progress where products end and 3D showcase begins (was Stage 8 hold; now 7→8). */
export const SHOWCASE_START_PROGRESS = 7;
export const SHOWCASE_RIBBON_PROGRESS = 8;
/** Wave / supply-formats close (Stage 9). */
export const SHOWCASE_FINALE_PROGRESS = 9;
/** House of Bhumi — heritage, proof, plant contact (Stage 10). */
export const SHOWCASE_HOUSE_PROGRESS = 10;
/** Combined Contact Form & Clients closing chapter (Stage 11, no 3D bottle). */
export const SHOWCASE_CONTACT_PROGRESS = 11;

export interface Bottle3DPose {
  /** Horizontal viewport fraction (0..1) */
  x: number;
  /** Vertical viewport fraction (0..1) — larger values move DOWN the viewport */
  y: number;
  /** Bottle height as a fraction of viewport height */
  h: number;
  /** Z-axis tilt in degrees */
  rollDeg: number;
  /** X-axis pitch in degrees (positive tips cap toward camera, negative reveals golden base) */
  pitchDeg: number;
}

export interface BottleHandoffState {
  /** Multiplier applied to the 2D center 1L bottle (prod_m + cap_m) */
  opacity2D: number;
  /** Opacity of the Three.js 3D WebGL canvas (0..1) */
  opacity3D: number;
  /** Whether the 3D loop should actively render frames */
  active3D: boolean;
  /**
   * 0..1 photo-peel amount. Soft blur/hide for residual 2D↔3D mismatch
   * while the cutout dissolves off the live bottle underneath.
   */
  peel: number;
  /**
   * True while the 3D canvas should sit UNDER the still-opaque 2D cutout
   * so the viewer never sees a stacked double-exposure swap.
   */
  underlay: boolean;
}

export interface StageGlowState {
  wPct: number;
  hPct: number;
  cxPct: number;
  cyPct: number;
}

export interface SectionVisibility {
  opacity: number;
  /** Full-viewport vertical scroll offset in vh units: (stageIndex - progress) * 100 */
  translateYVh: number;
  interactive: boolean;
}

export interface ShowcaseSectionStates {
  /** Ribbon / purity copy section (Stage 8) */
  s9: SectionVisibility;
  /** Wave / supply-formats copy section (Stage 9) */
  s10: SectionVisibility;
  /** House of Bhumi heritage stage (Stage 10) */
  s11: SectionVisibility;
  /** Combined Contact Form & Clients closing stage (Stage 11) */
  s12: SectionVisibility;
  /**
   * Legacy Stage 8 ribbon SVG — kept at 0. Stages 8 & 10 share the wave band
   * parked at the same top rest pose so Discover matches Contact.
   */
  ribbonOpacity: number;
  ribbonTranslateYVh: number;
  /**
   * One continuous alabaster band across Stages 8–10:
   * Stage 8 parked top → descends to Stage 9 bottom → rises and parks for Stage 10 → exits upward into Stage 11.
   */
  waveOpacity: number;
  waveTranslateYVh: number;
  /** vh offset for the shared Stage 8 / Stage 10 top rest pose (negative). */
  waveParkTranslateYVh: number;
  houseOpacity: number;
  contactOpacity: number;
}

export interface ShowcaseViewport {
  vw: number;
  vh: number;
}

/**
 * How far (in vh) the bottom wave must rise so its wrap top lands on the
 * Stage 8 / Stage 10 top-ribbon rest pose. Uses the same --u rules as CSS.
 */
export function computeWaveParkTranslateYVh(vw: number, vh: number): number {
  if (vh <= 0) return -68;
  const isPort = vw <= 820 || vw / vh <= 4 / 5;
  const u = isPort
    ? Math.min(vw / 390, vh / 844)
    : Math.min(vw / 1440, vh / 900);
  // Desktop: wave top at rest = vh - 210u, ribbon top = 78u → dy = 288u - vh
  // Portrait: Stage 9 rests with 18u bottom pad + viewBox-aspect height
  // (100vw * 300/1440); Stage 8/10 park at 78u (padding under the mobile top bar)
  // restTop = vh - bottomPad - waveH → dy = parkedTop + bottomPad + waveH - vh
  const portWaveH = Math.max((vw * 300) / 1440, 72 * u);
  const portBottomPad = 18 * u;
  const portParkedTop = 78 * u;
  const dyPx = isPort
    ? portParkedTop + portBottomPad + portWaveH - vh
    : 288 * u - vh;
  return (dyPx / vh) * 100;
}

/**
 * Standard smooth cubic ease-in-out used by the scroll pose scrubber.
 */
export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Ease-in cubic — slow start, accelerates (Stage 9 ribbon rising from ground). */
export function easeInCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

/**
 * Stage 8→9 wave band timeline (progress fraction within the step):
 * exit up with Stage 8 → brief no-strip gap → ease-in rise from below as bottle lands.
 * Bottle glide still finishes near ~72% via remapButterlySegment (unchanged).
 */
const WAVE_8_9_EXIT_END = 0.38;
const WAVE_8_9_ENTER_START = 0.68;
/** vh offset below Stage 9 bottom rest — start of the ground rise. */
const WAVE_STAGE9_ENTER_FROM_VH = 58;

/**
 * Butterly segment remapping: starts the moment the scroll step begins and finishes
 * the 3D object's glide inside the first ~72% so arriving typography settles cleanly.
 */
export function remapButterlySegment(u: number): number {
  return easeInOutCubic(clamp(u / 0.72, 0, 1));
}

/**
 * Frame-rate independent exponential damping (1 - exp(-dt * lambda)).
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSec: number
): number {
  const safeDt = clamp(dtSec, 0, 0.05);
  const factor = 1 - Math.exp(-safeDt * lambda);
  return current + (target - current) * factor;
}

/**
 * Shared hero bottle height across Stages 8–10.
 * Consistency principle: the 1L never shrinks between showcase chapters —
 * only position and tilt change.
 */
const SHOWCASE_HERO_H = 0.69;
const SHOWCASE_PORTRAIT_H = 0.36;

/** Shared right-hero bottle for Stage 8 (Discover) and Stage 10 (Contact). */
const RIGHT_HERO_POSE: Bottle3DPose = {
  x: 0.72,
  y: 0.56,
  h: SHOWCASE_HERO_H,
  rollDeg: 8,
  pitchDeg: 6,
};

const RIGHT_HERO_PORTRAIT: Bottle3DPose = {
  x: 0.5,
  y: 0.755,
  h: SHOWCASE_PORTRAIT_H,
  rollDeg: 7,
  pitchDeg: 5,
};

const DESKTOP_POSES: Record<7 | 8 | 9 | 10, Bottle3DPose> = {
  // Stage 7 fallback: center-plinth match (live DOM lock overrides when available)
  7: { x: 0.5, y: 0.618, h: 0.442, rollDeg: 0, pitchDeg: 0 },
  // Stage 8 Discover: identical right-hero register to Stage 10 Contact
  8: RIGHT_HERO_POSE,
  // Stage 9 wave: full bottle visible above the wave, not cropped at the heel
  9: { x: 0.27, y: 0.48, h: SHOWCASE_HERO_H, rollDeg: -11, pitchDeg: -11 },
  // Stage 10 Contact: same bottle as Stage 8
  10: RIGHT_HERO_POSE,
};

const PORTRAIT_POSES: Record<7 | 8 | 9 | 10, Bottle3DPose> = {
  7: { x: 0.5, y: 0.75, h: 0.195, rollDeg: 0, pitchDeg: 0 },
  // Stage 8 Discover: sits a touch lower/smaller so the Our Clients strip clears the bottle
  8: { ...RIGHT_HERO_PORTRAIT, y: 0.85, h: 0.29 },
  // Lift slightly so ~18u air stays above the padded bottom wave on portrait
  9: { x: 0.5, y: 0.64, h: SHOWCASE_PORTRAIT_H, rollDeg: -10, pitchDeg: -10 },
  10: RIGHT_HERO_PORTRAIT,
};

const GLOW_ANCHORS: Record<7 | 8 | 9 | 10 | 11, StageGlowState> = {
  7: { wPct: 48, hPct: 60, cxPct: 50, cyPct: 56 },
  // Stage 8 & 10 share the same right-hero glow
  8: { wPct: 46, hPct: 64, cxPct: 72, cyPct: 60 },
  9: { wPct: 46, hPct: 62, cxPct: 28, cyPct: 52 },
  10: { wPct: 46, hPct: 64, cxPct: 72, cyPct: 60 },
  // Stage 11 softens into an even sunlit wash behind the correspondence sheet & clients
  11: { wPct: 76, hPct: 78, cxPct: 50, cyPct: 48 },
};

function lerpPose(a: Bottle3DPose, b: Bottle3DPose, k: number): Bottle3DPose {
  return {
    x: lerp(a.x, b.x, k),
    y: lerp(a.y, b.y, k),
    h: lerp(a.h, b.h, k),
    rollDeg: lerp(a.rollDeg, b.rollDeg, k),
    pitchDeg: lerp(a.pitchDeg, b.pitchDeg, k),
  };
}

/**
 * Reads the live Stage 7 2D bottle (body + cap) screen pose so the 3D model can
 * lock-register under the photo before the peel — critical for an invisible morph.
 */
export function readLive2DBottlePose(
  vw: number,
  vh: number
): Bottle3DPose | null {
  if (vw <= 0 || vh <= 0 || typeof document === 'undefined') return null;
  const body = document.getElementById('prod_m');
  const cap = document.getElementById('cap_m');
  if (!body || !cap) return null;
  const br = body.getBoundingClientRect();
  const cr = cap.getBoundingClientRect();
  if (br.height < 2 || cr.height < 1) return null;
  const top = Math.min(br.top, cr.top);
  const bottom = br.bottom;
  const left = Math.min(br.left, cr.left);
  const right = Math.max(br.right, cr.right);
  const height = bottom - top;
  if (height < 2) return null;
  return {
    x: (left + right) * 0.5 / vw,
    y: (top + bottom) * 0.5 / vh,
    h: height / vh,
    rollDeg: 0,
    pitchDeg: 0,
  };
}

/**
 * Computes the target screen-space 3D pose of the Bhumi 1L bottle for any progress value (0..10).
 * Holds the Stage 7 lock through the photo-peel, then glides DOWN-and-RIGHT into Ribbon (8),
 * LEFT over the sweeping Wave (9), and RIGHT again for House of Bhumi (10) at the same hero scale.
 * Optional `lockPose` is the live 2D bottle register.
 */
export function computeBottle3DPose(
  progress: number,
  isPort: boolean,
  lockPose?: Bottle3DPose | null
): Bottle3DPose {
  const poses = isPort ? PORTRAIT_POSES : DESKTOP_POSES;
  const from7 = lockPose ?? poses[7];
  if (progress <= 7) return from7;
  if (progress >= 10) {
    // Stage 10 → 11: the 3D bottle bows out cleanly upward with House of Bhumi (never reused in Stage 11)
    const u = clamp(progress - 10, 0, 1);
    if (u <= 0) return poses[10];
    const k = easeInOutCubic(u);
    return {
      ...poses[10],
      y: lerp(poses[10].y, isPort ? -0.45 : -0.62, k),
      rollDeg: lerp(poses[10].rollDeg, poses[10].rollDeg * 0.35, k),
      pitchDeg: lerp(poses[10].pitchDeg, 0, k),
    };
  }

  // Stay locked under the 2D cutout for the entire peel — motion would expose the swap.
  if (progress < 7 + BOTTLE_HANDOFF_DURATION) {
    return from7;
  }

  if (progress >= 9) {
    const u = progress - 9;
    const k = remapButterlySegment(u);
    return lerpPose(poses[9], poses[10], k);
  }

  if (progress >= 8) {
    const u = progress - 8;
    const k = remapButterlySegment(u);
    return lerpPose(poses[8], poses[9], k);
  }

  // 7→8 glide begins only after the peel, still landing by ~72% of the step.
  const u = progress - 7;
  const glideStart = BOTTLE_HANDOFF_DURATION;
  const glideEnd = 0.72;
  const k = easeInOutCubic(
    clamp((u - glideStart) / Math.max(1e-6, glideEnd - glideStart), 0, 1)
  );
  return lerpPose(from7, poses[8], k);
}

/**
 * Computes the opacity of the Warm Dharti seamless stage backdrop continuing Stage 7 products.
 * Rises after the bottle peel begins so the stage shift never telegraphs the morph.
 */
export function computeCobaltBackdropOpacity(progress: number): number {
  const start = 7 + BOTTLE_HANDOFF_DURATION * 0.45;
  if (progress <= start) return 0;
  if (progress >= 7.62) return 1;
  return easeInOutCubic((progress - start) / (7.62 - start));
}

/** Progress span for the invisible 2D→3D photo-peel (starts immediately on 7→8 scroll). */
export const BOTTLE_HANDOFF_DURATION = 0.34;

/**
 * Invisible 2D→3D morph of the center 1L Bhumi bottle across Stage 7 -> 8:
 * - progress <= 7: pure 2D cutout on center plinth (3D dormant)
 * - early handoff: 3D wakes UNDER the still-opaque photo (viewer sees no change)
 * - mid/late handoff: soft peel of the 2D photo revealing the already-present live bottle
 * - after handoff: pure 3D begins its glide — the bottle simply "comes alive"
 */
export function computeBottleHandoff(progress: number): BottleHandoffState {
  if (progress <= 7) {
    return {
      opacity2D: 1,
      opacity3D: 0,
      active3D: false,
      peel: 0,
      underlay: false,
    };
  }

  if (progress > SHOWCASE_HOUSE_PROGRESS) {
    const exitU = clamp((progress - SHOWCASE_HOUSE_PROGRESS) / 0.72, 0, 1);
    const fadeT = easeInOutCubic(clamp((exitU - 0.35) / 0.65, 0, 1));
    const opacity3D = 1 - fadeT;
    return {
      opacity2D: 0,
      opacity3D,
      active3D: opacity3D > 0.002,
      peel: 1,
      underlay: false,
    };
  }

  const u = clamp((progress - 7) / BOTTLE_HANDOFF_DURATION, 0, 1);
  // Underlay: bring 3D to full presence while the photo still completely covers it.
  const underlayT = easeInOutCubic(clamp(u / 0.42, 0, 1));
  // Peel: dissolve the photo off the matched 3D bottle (ease-out so the end is silky).
  const peelT = easeInOutCubic(clamp((u - 0.36) / 0.64, 0, 1));
  const peel = peelT;
  return {
    opacity2D: 1 - peelT,
    opacity3D: underlayT,
    active3D: true,
    peel,
    underlay: peelT < 0.92,
  };
}

/**
 * Computes the warm sunlit spotlight position & dimensions tracking the 3D bottle.
 */
export function computeCobaltGlow(progress: number): StageGlowState {
  if (progress <= 7) return GLOW_ANCHORS[7];
  if (progress >= 11) return GLOW_ANCHORS[11];

  const seg = Math.floor(progress) as 7 | 8 | 9 | 10;
  const next = (seg + 1) as 8 | 9 | 10 | 11;
  const k = remapButterlySegment(progress - seg);
  const a = GLOW_ANCHORS[seg];
  const b = GLOW_ANCHORS[next];
  return {
    wPct: lerp(a.wPct, b.wPct, k),
    hPct: lerp(a.hPct, b.hPct, k),
    cxPct: lerp(a.cxPct, b.cxPct, k),
    cyPct: lerp(a.cyPct, b.cyPct, k),
  };
}

function verticalScrollSection(
  progress: number,
  stageIndex: number,
  isLastStage: boolean
): SectionVisibility {
  // True 100vh vertical section scroll: +100vh below before entry, 0vh at rest, -100vh above after exit
  const translateYVh = (stageIndex - progress) * 100;
  const distFromCenter = Math.abs(progress - stageIndex);

  let opacity = 1;
  // Crisp off-screen entry/exit edge ramp while section is >= 92vh off-screen so zero pixels peek at rest stops
  const enterEdge = stageIndex - 0.99;
  const enterFull = stageIndex - 0.92;
  if (progress <= enterEdge) {
    opacity = 0;
  } else if (progress < enterFull) {
    opacity = easeInOutCubic((progress - enterEdge) / (enterFull - enterEdge));
  } else if (!isLastStage) {
    const exitStart = stageIndex + 0.92;
    const exitEdge = stageIndex + 0.99;
    if (progress >= exitEdge) {
      opacity = 0;
    } else if (progress > exitStart) {
      opacity = 1 - easeInOutCubic((progress - exitStart) / (exitEdge - exitStart));
    }
  }

  return {
    opacity,
    translateYVh,
    interactive: opacity >= 0.95 && distFromCenter <= 0.35,
  };
}

/**
 * Computes true 100vh vertical-scroll transforms and visibilities for:
 * - Stage 8: Left purity copy + shared top wave band (same park as Stage 10)
 * - Stage 9: Right supply copy + wave at bottom
 * - Stage 10: Left contact copy + wave back at the same top park
 *
 * Wave band path:
 * - 7→8: rises with section 8 to the shared top park
 * - 8→9: exits UP with Stage 8, brief no-strip gap, then ease-in rise from below
 *   into Stage 9 bottom rest (bottle glide unchanged)
 * - 9→10: rises with the section, then clamps at the same top park (unchanged)
 * Legacy ribbon SVG stays hidden so Discover/Contact never mismatch.
 */
export function computeShowcaseSections(
  progress: number,
  viewport?: ShowcaseViewport
): ShowcaseSectionStates {
  const s9 = verticalScrollSection(progress, SHOWCASE_RIBBON_PROGRESS, false);
  const s10 = verticalScrollSection(progress, SHOWCASE_FINALE_PROGRESS, false);
  const s11 = verticalScrollSection(progress, SHOWCASE_HOUSE_PROGRESS, false);
  const s12 = verticalScrollSection(progress, SHOWCASE_CONTACT_PROGRESS, true);

  const vw = viewport?.vw ?? 1440;
  const vh = viewport?.vh ?? 900;
  const waveParkTranslateYVh = computeWaveParkTranslateYVh(vw, vh);

  // Retire the old Stage 8 ribbon SVG — wave owns Stages 8–10.
  const ribbonOpacity = 0;
  const ribbonTranslateYVh = 0;

  let waveOpacity = Math.max(s9.opacity, s10.opacity, s11.opacity);
  let waveTranslateYVh: number;

  if (progress <= SHOWCASE_RIBBON_PROGRESS) {
    // Stage 7 → 8: rise WITH section 8 from below, land at the shared top park.
    waveTranslateYVh = waveParkTranslateYVh + s9.translateYVh;
  } else if (progress < SHOWCASE_FINALE_PROGRESS) {
    // Stage 8 → 9: exit up with Stage 8 → gap → ease-in rise from ground for Stage 9.
    const u = progress - SHOWCASE_RIBBON_PROGRESS;
    if (u <= WAVE_8_9_EXIT_END) {
      waveTranslateYVh = waveParkTranslateYVh + s9.translateYVh;
      // Soft fade as the band clears the top edge so the gap doesn't hard-cut.
      const exitT = u / WAVE_8_9_EXIT_END;
      waveOpacity = 1 - easeInOutCubic(clamp((exitT - 0.55) / 0.45, 0, 1));
    } else if (u < WAVE_8_9_ENTER_START) {
      waveOpacity = 0;
      waveTranslateYVh = WAVE_STAGE9_ENTER_FROM_VH;
    } else {
      const enterU = (u - WAVE_8_9_ENTER_START) / (1 - WAVE_8_9_ENTER_START);
      const k = easeInCubic(enterU);
      waveTranslateYVh = lerp(WAVE_STAGE9_ENTER_FROM_VH, 0, k);
      // Fade in over the first beat of the rise; hold full for the rest.
      waveOpacity = easeInOutCubic(clamp(enterU / 0.22, 0, 1));
    }
  } else if (progress <= SHOWCASE_HOUSE_PROGRESS) {
    // Stage 9 → 10: rise with the section, then clamp at the same top park.
    waveTranslateYVh = Math.max(s10.translateYVh, waveParkTranslateYVh);
  } else {
    // Stage 10 → 11: exit cleanly upward with Stage 10 so Contact & Clients opens on calm sunlit canvas.
    const u = clamp(progress - SHOWCASE_HOUSE_PROGRESS, 0, 1);
    waveTranslateYVh = waveParkTranslateYVh + s11.translateYVh;
    waveOpacity = 1 - easeInOutCubic(clamp((u - 0.12) / 0.42, 0, 1));
  }

  return {
    s9,
    s10,
    s11,
    s12,
    ribbonOpacity,
    ribbonTranslateYVh,
    waveOpacity,
    waveTranslateYVh,
    waveParkTranslateYVh,
    houseOpacity: s11.opacity,
    contactOpacity: s12.opacity,
  };
}
