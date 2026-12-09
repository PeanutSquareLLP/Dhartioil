export interface ProfileControlPoint {
  t: number; // Normalized height 0 (base) -> 1 (top of cap)
  r: number; // Outer radius in world units (bottle height = 3.10)
}

export const BOTTLE_SPECS = {
  totalHeight: 3.1,
  maxRadius: 0.445,
  petWallThickness: 0.018,
  oilFillT: 0.858,
  labelStartT: 0.176,
  // Extended slightly so the sleeve covers the old upper bumper groove (bright oil lip)
  labelEndT: 0.452,
  neckStartT: 0.882,
  flangeT: 0.922,
  capStartT: 0.927,
  capTopT: 1.0,
  capRadius: 0.168,
  capKnurlCount: 72,
  shoulderDimpleCount: 10,
  waistFluteCount: 10,
  lowerDimpleCount: 10,
  puntPetalCount: 5,
  /**
   * Uniform XZ body scale (1 = photo silhouette).
   * 1.02 ≈ slight presence over photo, without the heavy 1.16 chunk.
   */
  bodyWidthScale: 1.02,
} as const;

// Measured from the Bhumi bottle reference photo
// (2159x6538; bottle spans y=155..6375, total 6220px, max diameter ~1805px => r/H = 0.145)
const PET_SHELL_POINTS: ProfileControlPoint[] = [
  { t: 0.0, r: 0.0 },
  { t: 0.004, r: 0.25 },
  { t: 0.012, r: 0.355 },
  { t: 0.024, r: 0.398 },
  { t: 0.042, r: 0.415 },
  // Lower dimpled base section (slightly flared upward)
  { t: 0.075, r: 0.422 },
  { t: 0.115, r: 0.429 },
  { t: 0.15, r: 0.438 },
  { t: 0.165, r: 0.442 },
  // Sharp lower label groove
  { t: 0.172, r: 0.426 },
  { t: 0.178, r: 0.414 },
  { t: 0.185, r: 0.428 },
  // Smooth cylindrical label panel (flush — no deep upper bumper that flashes oil yellow)
  { t: 0.194, r: 0.434 },
  { t: 0.31, r: 0.435 },
  { t: 0.424, r: 0.435 },
  { t: 0.44, r: 0.434 },
  { t: 0.452, r: 0.433 },
  // Soft exit out of label zone into waist (no sharp recessed yellow oil ring)
  { t: 0.462, r: 0.428 },
  { t: 0.472, r: 0.430 },
  { t: 0.479, r: 0.436 },
  // Pinched hourglass fluted grip waist
  { t: 0.495, r: 0.414 },
  { t: 0.518, r: 0.392 },
  { t: 0.542, r: 0.376 },
  { t: 0.564, r: 0.372 },
  { t: 0.588, r: 0.378 },
  { t: 0.612, r: 0.396 },
  { t: 0.632, r: 0.418 },
  // Upper ribbed torso with 3 horizontal structural rings (2 circumferential grooves)
  { t: 0.646, r: 0.44 },
  { t: 0.656, r: 0.443 },
  { t: 0.666, r: 0.421 }, // Groove 1
  { t: 0.676, r: 0.439 },
  { t: 0.692, r: 0.446 }, // Middle rib (widest)
  { t: 0.706, r: 0.443 },
  { t: 0.716, r: 0.42 }, // Groove 2
  { t: 0.726, r: 0.437 },
  { t: 0.74, r: 0.441 }, // Top torso rib
  // Curved ogive shoulder dome
  { t: 0.76, r: 0.428 },
  { t: 0.782, r: 0.405 },
  { t: 0.805, r: 0.372 },
  { t: 0.828, r: 0.328 },
  { t: 0.848, r: 0.278 },
  { t: 0.866, r: 0.222 },
  { t: 0.88, r: 0.172 },
  // Clear PET neck collar
  { t: 0.888, r: 0.148 },
  { t: 0.916, r: 0.147 },
  // Neck support transfer flange
  { t: 0.919, r: 0.182 },
  { t: 0.925, r: 0.182 },
  { t: 0.928, r: 0.148 },
  // Threaded neck finish (visible when cap is lifted)
  { t: 0.976, r: 0.147 },
  { t: 0.98, r: 0.136 },
];

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const u = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

/**
 * Evaluates smooth base outer radius of the PET bottle at normalized height t in [0, 0.98].
 */
export function samplePetBaseRadius(t: number): number {
  const clamped = Math.max(0, Math.min(0.98, t));
  if (clamped <= PET_SHELL_POINTS[0].t) return PET_SHELL_POINTS[0].r;
  const last = PET_SHELL_POINTS[PET_SHELL_POINTS.length - 1];
  if (clamped >= last.t) return last.r;

  for (let i = 0; i < PET_SHELL_POINTS.length - 1; i++) {
    const p0 = PET_SHELL_POINTS[i];
    const p1 = PET_SHELL_POINTS[i + 1];
    if (clamped >= p0.t && clamped <= p1.t) {
      const span = p1.t - p0.t;
      const u = span > 0 ? (clamped - p0.t) / span : 0;
      // Catmull-Rom style Hermite blending for organic curves while keeping flange crisp
      const pPrev = PET_SHELL_POINTS[Math.max(0, i - 1)];
      const pNext = PET_SHELL_POINTS[Math.min(PET_SHELL_POINTS.length - 1, i + 2)];
      const isSharpZone =
        (clamped >= 0.914 && clamped <= 0.932) ||
        (clamped >= 0.168 && clamped <= 0.19) ||
        (clamped >= 0.658 && clamped <= 0.728);
      if (isSharpZone) {
        const s = u * u * (3 - 2 * u);
        return p0.r + (p1.r - p0.r) * s;
      }
      const m0 = ((p1.r - pPrev.r) / Math.max(1e-5, p1.t - pPrev.t)) * span * 0.5;
      const m1 = ((pNext.r - p0.r) / Math.max(1e-5, pNext.t - p0.t)) * span * 0.5;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      return Math.max(0, h00 * p0.r + h10 * m0 + h01 * p1.r + h11 * m1);
    }
  }
  return last.r;
}

/**
 * Computes radial sculpting displacement (negative = inward molded dimple/flute)
 * at normalized height t and azimuth angle theta (radians).
 * Returns 0 on the label zone so the wrap-around label sits completely flush.
 */
export function sampleSurfaceSculpt(t: number, theta: number): number {
  // Never displace the label panel (keep flush under the wrap sleeve)
  if (t >= 0.175 && t <= 0.455) {
    return 0;
  }

  let displacement = 0;

  // 1. Lower base oval dimples (10 radially arrayed oval indentations, t in [0.048, 0.148])
  if (t >= 0.042 && t <= 0.156) {
    const tCenter = 0.098;
    const tHalf = 0.046;
    const dy = (t - tCenter) / tHalf;
    const sector = (2 * Math.PI) / BOTTLE_SPECS.lowerDimpleCount;
    const localAngle = ((((theta + sector * 0.5) % sector) + sector) % sector) - sector * 0.5;
    const dTheta = localAngle / (sector * 0.31);
    const ellip2 = dy * dy + dTheta * dTheta;
    if (ellip2 < 1.35) {
      // Smooth concave oval dimple with a subtle crisp rim
      const bowl = 1 - smoothstep(0.0, 1.0, Math.sqrt(ellip2));
      const rim = Math.exp(-Math.pow((Math.sqrt(ellip2) - 1.02) / 0.14, 2)) * 0.004;
      displacement += -0.028 * Math.pow(bowl, 1.25) + rim;
    }
  }

  // 2. Hourglass waist vertical pill flutes (10 recessed vertical panels, t in [0.492, 0.630])
  if (t >= 0.486 && t <= 0.636) {
    const vFade =
      smoothstep(0.492, 0.514, t) * (1 - smoothstep(0.608, 0.63, t));
    const sector = (2 * Math.PI) / BOTTLE_SPECS.waistFluteCount;
    const localAngle = ((((theta + sector * 0.5) % sector) + sector) % sector) - sector * 0.5;
    // Broad flat-bottomed vertical flute with rounded pillars between them
    const normAng = Math.abs(localAngle) / (sector * 0.5); // 0 at flute center, 1 at pillar ridge
    const fluteProfile = 1 - smoothstep(0.45, 0.84, normAng);
    // Arch rounding at top and bottom of each flute
    const archTop = t > 0.595 ? (t - 0.595) / 0.036 : 0;
    const archBot = t < 0.525 ? (0.525 - t) / 0.034 : 0;
    const archEnd = Math.max(archTop, archBot);
    const archMask =
      archEnd > 0
        ? 1 - smoothstep(0.65, 1.05, Math.sqrt(archEnd * archEnd + (normAng / 0.72) ** 2))
        : 1;
    displacement += -0.022 * fluteProfile * vFade * archMask;
  }

  // 3. Upper shoulder dome oval/teardrop dimples (10 radially arrayed oval indents, t in [0.764, 0.858])
  if (t >= 0.758 && t <= 0.866) {
    const tCenter = 0.812;
    const tHalf = 0.045;
    const dy = (t - tCenter) / tHalf;
    const sector = (2 * Math.PI) / BOTTLE_SPECS.shoulderDimpleCount;
    // Slight 0.5-sector offset relative to waist or aligned to front (align 0 rad = front center dimple as in photo!)
    const localAngle = ((((theta + sector * 0.5) % sector) + sector) % sector) - sector * 0.5;
    // Narrower toward the top of the dome to mimic teardrop shape
    const widthScale = 0.30 - 0.05 * Math.max(0, dy);
    const dTheta = localAngle / (sector * widthScale);
    const ellip2 = dy * dy + dTheta * dTheta;
    if (ellip2 < 1.35) {
      const bowl = 1 - smoothstep(0.0, 1.0, Math.sqrt(ellip2));
      const rim = Math.exp(-Math.pow((Math.sqrt(ellip2) - 1.02) / 0.14, 2)) * 0.0045;
      displacement += -0.03 * Math.pow(bowl, 1.2) + rim;
    }
  }

  return displacement;
}

/**
 * Computes vertical Y offset for the recessed PET bottle base punt (visible from underneath).
 * Returns >= 0 (lifts center of base slightly upward into bottle).
 */
export function sampleBasePuntLift(normalizedRadius: number, theta: number): number {
  if (normalizedRadius >= 0.92) return 0;
  const centerDome = (1 - smoothstep(0.0, 0.82, normalizedRadius)) * 0.068;
  // Subtle 5-petal structural reinforcement grooves molded into PET bottle underside
  const petalWave = Math.cos(theta * BOTTLE_SPECS.puntPetalCount);
  const petalBand =
    smoothstep(0.18, 0.42, normalizedRadius) *
    (1 - smoothstep(0.7, 0.9, normalizedRadius));
  const petalGroove = Math.max(0, petalWave) * petalBand * 0.018;
  return centerDome + petalGroove;
}

/**
 * Evaluates outer sculpted PET radius at (t, theta).
 */
export function sampleSculptedPetRadius(t: number, theta: number): number {
  const base = samplePetBaseRadius(t);
  const sculpt = sampleSurfaceSculpt(t, theta);
  return Math.max(0.002, base + sculpt);
}

/**
 * Evaluates inner golden oil volume radius at (t, theta), strictly inset from PET wall.
 */
export function sampleOilRadius(t: number, theta: number): number {
  const clamped = Math.max(0.014, Math.min(BOTTLE_SPECS.neckStartT + 0.014, t));
  const petBase = samplePetBaseRadius(clamped);
  const sculpt = sampleSurfaceSculpt(clamped, theta);
  // Echo 72% of the sculpted wall indentation on the oil volume so refraction lines match
  const oilR = petBase - BOTTLE_SPECS.petWallThickness + sculpt * 0.72;
  return Math.max(0.002, oilR);
}
