import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOTTLE_HANDOFF_DURATION,
  computeBottle3DPose,
  computeBottleHandoff,
  computeCobaltBackdropOpacity,
  computeCobaltGlow,
  computeShowcaseSections,
  computeWaveParkTranslateYVh,
  dampValue,
  remapButterlySegment,
} from './showcase3d';

test('Warm Dharti 3D backdrop stays hidden throughout Stages 0..7 and reaches 1.0 by Stage 8', () => {
  assert.equal(computeCobaltBackdropOpacity(0), 0);
  assert.equal(computeCobaltBackdropOpacity(7), 0);
  // Backdrop waits for the photo peel to begin so the stage shift never telegraphs the morph
  assert.equal(computeCobaltBackdropOpacity(7.05), 0);
  assert.ok(computeCobaltBackdropOpacity(7.35) > 0.2);
  assert.equal(computeCobaltBackdropOpacity(8), 1);
  assert.equal(computeCobaltBackdropOpacity(9), 1);
});

test('2D-to-3D handoff is an underlay-then-peel morph with no blank frame', () => {
  const at7 = computeBottleHandoff(7);
  assert.equal(at7.opacity2D, 1);
  assert.equal(at7.opacity3D, 0);
  assert.equal(at7.active3D, false);
  assert.equal(at7.peel, 0);
  assert.equal(at7.underlay, false);

  // Early: 3D wakes under the still-opaque photo (viewer sees no swap)
  const early = computeBottleHandoff(7.05);
  assert.equal(early.active3D, true);
  assert.ok(early.opacity3D > 0);
  assert.ok(early.opacity2D > 0.95);
  assert.equal(early.underlay, true);

  // Mid underlay: photo still covers, 3D already substantial underneath
  const midUnder = computeBottleHandoff(7 + BOTTLE_HANDOFF_DURATION * 0.3);
  assert.ok(midUnder.opacity2D > 0.9);
  assert.ok(midUnder.opacity3D > 0.4);
  assert.equal(midUnder.underlay, true);

  // Across the handoff the bottle never blanks (photo OR live 3D always present)
  for (let p = 7.01; p <= 7 + BOTTLE_HANDOFF_DURATION; p += 0.02) {
    const h = computeBottleHandoff(p);
    assert.ok(
      Math.max(h.opacity2D, h.opacity3D) >= 0.98,
      `Expected continuous coverage at p=${p.toFixed(2)}, max=${Math.max(h.opacity2D, h.opacity3D).toFixed(3)}`
    );
  }

  const atDone = computeBottleHandoff(7 + BOTTLE_HANDOFF_DURATION);
  assert.ok(atDone.opacity2D < 0.02);
  assert.ok(atDone.opacity3D > 0.98);
  assert.ok(atDone.peel > 0.98);
  assert.equal(atDone.underlay, false);

  const at8 = computeBottleHandoff(8);
  assert.equal(at8.opacity2D, 0);
  assert.equal(at8.opacity3D, 1);
  assert.equal(at8.active3D, true);
});

test('3D bottle holds Stage 7 lock through the peel then glides after', () => {
  const lock = { x: 0.5, y: 0.62, h: 0.44, rollDeg: 0, pitchDeg: 0 };
  const held = computeBottle3DPose(7 + BOTTLE_HANDOFF_DURATION * 0.5, false, lock);
  assert.equal(held.x, lock.x);
  assert.equal(held.y, lock.y);
  assert.equal(held.h, lock.h);

  const midGlide = computeBottle3DPose(7.5, false, lock);
  assert.ok(midGlide.x > lock.x);
  assert.ok(midGlide.h > lock.h);

  const p8 = computeBottle3DPose(8, false, lock);
  assert.ok(p8.x > 0.68);
});

test('Butterly segment remap starts immediately and finishes inside the first ~72% of each scroll step', () => {
  assert.equal(remapButterlySegment(0), 0);
  assert.ok(remapButterlySegment(0.04) > 0);
  assert.ok(remapButterlySegment(0.36) > 0.45 && remapButterlySegment(0.36) < 0.55);
  assert.equal(remapButterlySegment(0.72), 1);
  assert.equal(remapButterlySegment(1), 1);
});

test('Stage 7 -> 8 right into Ribbon, 9 left over Wave, 10 parks for House of Bhumi', () => {
  const p7 = computeBottle3DPose(7, false);
  const p8 = computeBottle3DPose(8, false);
  const p9 = computeBottle3DPose(9, false);
  const p10 = computeBottle3DPose(10, false);

  assert.equal(p7.x, 0.5);
  assert.equal(p7.rollDeg, 0);
  assert.equal(p7.pitchDeg, 0);

  // Stage 8: moves RIGHT (x > 0.68), and scales UP boldly
  assert.ok(p8.x > 0.68);
  assert.ok(p8.h > p7.h);
  assert.ok(p8.pitchDeg > 0);

  // Portrait Stage 8 leaves the low plinth lock
  const port7 = computeBottle3DPose(7, true);
  const port8 = computeBottle3DPose(8, true);
  assert.ok(port8.x !== port7.x || port8.h > port7.h);

  // Stage 9: sweeps LEFT with counter-tilt (negative pitch shows golden base)
  assert.ok(p9.x < 0.32);
  assert.ok(p9.pitchDeg < 0);

  // Stage 8 Discover === Stage 10 Contact bottle register (consistency principle)
  assert.equal(p8.x, p10.x);
  assert.equal(p8.y, p10.y);
  assert.equal(p8.h, p10.h);
  assert.equal(p8.rollDeg, p10.rollDeg);
  assert.equal(p8.pitchDeg, p10.pitchDeg);
  assert.ok(Math.abs(p8.h - p9.h) < 1e-6);
});

test('Sunlit spotlight tracks the bottle from center (7) -> down-right (8) -> left (9) -> house park (10) -> centered wash (11)', () => {
  const g7 = computeCobaltGlow(7);
  const g8 = computeCobaltGlow(8);
  const g9 = computeCobaltGlow(9);
  const g10 = computeCobaltGlow(10);
  const g11 = computeCobaltGlow(11);
  assert.equal(g7.cxPct, 50);
  assert.ok(g8.cxPct >= 68 && g8.cyPct > g7.cyPct);
  assert.ok(g9.cxPct <= 30);
  assert.ok(g10.cxPct >= 70);
  assert.equal(g11.cxPct, 50);
  assert.ok(g11.wPct > g10.wPct);
});

test('Stages 8–10 scroll vertically by 100vh per step; only one section interactive at integer stops', () => {
  const desk = { vw: 1440, vh: 900 };
  const park = computeWaveParkTranslateYVh(desk.vw, desk.vh);
  assert.ok(park < -50 && park > -90);

  const at7 = computeShowcaseSections(7, desk);
  assert.equal(at7.s9.opacity, 0);
  assert.equal(at7.s9.translateYVh, 100);
  assert.equal(at7.s10.opacity, 0);
  assert.equal(at7.s10.translateYVh, 200);
  assert.equal(at7.s11.opacity, 0);
  assert.equal(at7.s11.translateYVh, 300);
  assert.equal(at7.ribbonOpacity, 0);
  assert.equal(at7.houseOpacity, 0);

  const at75 = computeShowcaseSections(7.5, desk);
  assert.equal(at75.s9.opacity, 1);
  assert.equal(at75.s9.translateYVh, 50);
  assert.equal(at75.ribbonOpacity, 0);
  assert.equal(at75.waveOpacity, 1);
  // Mid 7→8: wave rises with section 8 (park + remaining section offset)
  assert.equal(at75.waveTranslateYVh, park + 50);
  assert.equal(at75.s10.opacity, 0);

  const at8 = computeShowcaseSections(8, desk);
  assert.equal(at8.s9.opacity, 1);
  assert.equal(at8.s9.translateYVh, 0);
  assert.equal(at8.s9.interactive, true);
  assert.equal(at8.ribbonOpacity, 0);
  assert.equal(at8.waveOpacity, 1);
  assert.equal(at8.waveTranslateYVh, park);
  assert.equal(at8.s10.opacity, 0);
  assert.equal(at8.s10.translateYVh, 100);
  assert.equal(at8.s11.opacity, 0);

  const at85 = computeShowcaseSections(8.5, desk);
  assert.equal(at85.s9.opacity, 1);
  assert.equal(at85.s9.translateYVh, -50);
  assert.equal(at85.s10.opacity, 1);
  assert.equal(at85.s10.translateYVh, 50);
  // Mid 8→9 gap: Stage 8 band already exited up; Stage 9 band not risen yet
  assert.equal(at85.waveOpacity, 0);
  assert.ok(at85.waveTranslateYVh > 0);

  const at9 = computeShowcaseSections(9, desk);
  assert.equal(at9.s9.opacity, 0);
  assert.equal(at9.s9.translateYVh, -100);
  assert.equal(at9.s9.interactive, false);
  assert.equal(at9.s10.opacity, 1);
  assert.equal(at9.s10.translateYVh, 0);
  assert.equal(at9.s10.interactive, true);
  assert.equal(at9.waveOpacity, 1);
  assert.equal(at9.waveTranslateYVh, 0);
  assert.equal(at9.ribbonOpacity, 0);
  assert.equal(at9.s11.opacity, 0);
  assert.equal(at9.s11.translateYVh, 100);

  const at95 = computeShowcaseSections(9.5, desk);
  assert.equal(at95.s10.opacity, 1);
  assert.equal(at95.s10.translateYVh, -50);
  assert.equal(at95.s11.opacity, 1);
  assert.equal(at95.s11.translateYVh, 50);
  assert.equal(at95.houseOpacity, 1);
  assert.equal(at95.ribbonOpacity, 0);
  assert.equal(at95.waveOpacity, 1);
  assert.equal(at95.waveTranslateYVh, Math.max(-50, park));

  const at10 = computeShowcaseSections(10, desk);
  assert.equal(at10.s10.opacity, 0);
  assert.equal(at10.s10.translateYVh, -100);
  assert.equal(at10.s10.interactive, false);
  assert.equal(at10.s11.opacity, 1);
  assert.equal(at10.s11.translateYVh, 0);
  assert.equal(at10.s11.interactive, true);
  assert.equal(at10.houseOpacity, 1);
  // Stage 8 & Stage 10 share the same parked top band
  assert.equal(at10.ribbonOpacity, 0);
  assert.equal(at10.waveOpacity, 1);
  assert.equal(at10.waveTranslateYVh, park);
  assert.equal(at8.waveTranslateYVh, at10.waveTranslateYVh);
  assert.ok(at10.waveTranslateYVh > at10.s10.translateYVh);
  assert.equal(at10.s12.opacity, 0);
  assert.equal(at10.s12.translateYVh, 100);

  // Stage 11: Contact Form & Clients — 3D bottle and wave have exited upward
  const at11 = computeShowcaseSections(11, desk);
  assert.equal(at11.s11.opacity, 0);
  assert.equal(at11.s11.translateYVh, -100);
  assert.equal(at11.s11.interactive, false);
  assert.equal(at11.s12.opacity, 1);
  assert.equal(at11.s12.translateYVh, 0);
  assert.equal(at11.s12.interactive, true);
  assert.equal(at11.contactOpacity, 1);
  assert.equal(at11.waveOpacity, 0);

  const handoff11 = computeBottleHandoff(11);
  assert.equal(handoff11.opacity3D, 0);
  assert.equal(handoff11.active3D, false);

  const pose11 = computeBottle3DPose(11, false);
  assert.ok(pose11.y < 0, '3D bottle exits cleanly above the viewport on Stage 11');
});

test('Stage 9 wave rides up then clamps at the Stage 10 top park while section keeps rising', () => {
  const desk = { vw: 1440, vh: 900 };
  const park = computeWaveParkTranslateYVh(desk.vw, desk.vh);

  // Before park: wave tracks section 1:1
  const early = computeShowcaseSections(9.2, desk);
  assert.equal(early.waveTranslateYVh, early.s10.translateYVh);
  assert.ok(early.waveTranslateYVh > park);

  // After park threshold: wave locked, section more negative
  const late = computeShowcaseSections(9.85, desk);
  assert.equal(late.waveTranslateYVh, park);
  assert.ok(late.s10.translateYVh < park);
  assert.equal(late.ribbonOpacity, 0);
  assert.equal(late.waveOpacity, 1);

  // Stage 8 Discover uses the exact same top park as Stage 10 Contact
  const at8 = computeShowcaseSections(8, desk);
  assert.equal(at8.waveTranslateYVh, park);
  assert.equal(at8.waveTranslateYVh, late.waveTranslateYVh);
});

test('Stage 7 → 8 wave rises with section 8 instead of popping in at the top', () => {
  const desk = { vw: 1440, vh: 900 };
  const park = computeWaveParkTranslateYVh(desk.vw, desk.vh);

  const at7 = computeShowcaseSections(7, desk);
  assert.equal(at7.s9.translateYVh, 100);
  assert.equal(at7.waveTranslateYVh, park + 100);

  const mid = computeShowcaseSections(7.5, desk);
  assert.equal(mid.waveTranslateYVh, park + mid.s9.translateYVh);
  assert.ok(mid.waveTranslateYVh > park);

  const at8 = computeShowcaseSections(8, desk);
  assert.equal(at8.waveTranslateYVh, park);
});

test('Stage 8 → 9 wave exits up with Stage 8, gaps, then ease-in rises from below', () => {
  const desk = { vw: 1440, vh: 900 };
  const park = computeWaveParkTranslateYVh(desk.vw, desk.vh);

  // Early exit: still rising with Stage 8 (more negative than park)
  const exit = computeShowcaseSections(8.3, desk);
  assert.equal(exit.waveTranslateYVh, park + exit.s9.translateYVh);
  assert.ok(exit.waveTranslateYVh < park);
  assert.ok(exit.waveOpacity > 0);
  assert.ok(exit.waveOpacity < 1);

  // Gap: no strip while bottle is still mid-glide
  const gap = computeShowcaseSections(8.5, desk);
  assert.equal(gap.waveOpacity, 0);
  assert.ok(gap.waveTranslateYVh > 40);

  // Late enter: rising from below toward Stage 9 bottom rest (0)
  const rising = computeShowcaseSections(8.85, desk);
  assert.ok(rising.waveOpacity > 0.5);
  assert.ok(rising.waveTranslateYVh > 0);
  assert.ok(rising.waveTranslateYVh < gap.waveTranslateYVh);

  // Landed: bottom rest
  const at9 = computeShowcaseSections(9, desk);
  assert.equal(at9.waveOpacity, 1);
  assert.equal(at9.waveTranslateYVh, 0);
});

test('Exponential damping converges monotonically', () => {
  let val = 0;
  for (let i = 0; i < 60; i++) {
    val = dampValue(val, 1, 7.5, 1 / 60);
  }
  assert.ok(val > 0.99 && val <= 1);
});
