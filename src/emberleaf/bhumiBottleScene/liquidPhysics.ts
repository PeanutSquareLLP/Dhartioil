export interface LiquidSloshState {
  tiltX: number; // Current liquid plane slope along X (radians-equivalent)
  tiltZ: number; // Current liquid plane slope along Z
  velX: number;
  velZ: number;
  waveAmp: number; // Concentric capillary ripple amplitude
  phase: number; // Ripple phase in radians
}

export const LIQUID_SLOSH_DEFAULTS = {
  stiffness: 26.0,
  damping: 2.6,
  maxTilt: 0.28,
  waveDecay: 1.4,
  waveSpeed: 7.5,
  restThreshold: 0.0015,
} as const;

export function createLiquidSloshState(): LiquidSloshState {
  return {
    tiltX: 0,
    tiltZ: 0,
    velX: 0,
    velZ: 0,
    waveAmp: 0,
    phase: 0,
  };
}

/**
 * Applies a lateral slosh impulse (from user orbiting, spinning, or pressing Swirl).
 */
export function applySloshImpulse(
  state: LiquidSloshState,
  impulseX: number,
  impulseZ: number,
  rippleBoost = 0.012,
): void {
  state.velX = Math.max(-2.2, Math.min(2.2, state.velX + impulseX));
  state.velZ = Math.max(-2.2, Math.min(2.2, state.velZ + impulseZ));
  state.waveAmp = Math.min(0.022, state.waveAmp + rippleBoost);
}

/**
 * Advances the damped harmonic liquid slosh oscillator by dt seconds.
 * Returns true while the liquid still has visible motion.
 */
export function stepLiquidSlosh(state: LiquidSloshState, dt: number): boolean {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const { stiffness, damping, maxTilt, waveDecay, waveSpeed, restThreshold } =
    LIQUID_SLOSH_DEFAULTS;

  const accX = -stiffness * state.tiltX - damping * state.velX;
  const accZ = -stiffness * state.tiltZ - damping * state.velZ;

  state.velX += accX * safeDt;
  state.velZ += accZ * safeDt;
  state.tiltX = Math.max(-maxTilt, Math.min(maxTilt, state.tiltX + state.velX * safeDt));
  state.tiltZ = Math.max(-maxTilt, Math.min(maxTilt, state.tiltZ + state.velZ * safeDt));

  state.waveAmp *= Math.exp(-waveDecay * safeDt);
  state.phase += waveSpeed * safeDt;

  const energy =
    Math.abs(state.tiltX) +
    Math.abs(state.tiltZ) +
    Math.abs(state.velX) * 0.25 +
    Math.abs(state.velZ) * 0.25 +
    state.waveAmp * 8;

  if (energy < restThreshold) {
    state.tiltX = 0;
    state.tiltZ = 0;
    state.velX = 0;
    state.velZ = 0;
    state.waveAmp = 0;
    return false;
  }
  return true;
}

/**
 * Evaluates the local vertical offset of the liquid top meniscus at (x, z) including
 * gravity tilt, concentric capillary wave, and wall capillary climb.
 */
export function evaluateMeniscusOffset(
  x: number,
  z: number,
  meniscusRadius: number,
  state: LiquidSloshState,
): number {
  const r = Math.hypot(x, z);
  const normR = meniscusRadius > 1e-5 ? Math.min(1, r / meniscusRadius) : 0;
  // Concave capillary climb right where liquid oil wets the clear PET wall
  const capillaryClimb = Math.pow(normR, 3.6) * 0.022;
  const tiltOffset = state.tiltX * x + state.tiltZ * z;
  const ripple =
    Math.sin(normR * 9.5 - state.phase) * state.waveAmp * (1 - normR * 0.35);
  return capillaryClimb + tiltOffset + ripple;
}
