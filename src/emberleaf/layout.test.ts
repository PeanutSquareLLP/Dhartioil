import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BOTTLE_CAP_WIDTH_RATIO,
  BOTTLE_NECK_COLLAR_Y_RATIO,
  DHARTI_ASSETS,
  ELEMENT_ORDER,
  ITEM_ASPECTS,
  type StageItemId,
} from './assets';
import {
  EDITORIAL_LENIS_LERP,
  EDITORIAL_WHEEL_MULTIPLIER,
  FLIGHT_DURATION_MS,
  buildStates,
  computeDunesGeometry,
  computeFilterAngleFrames,
  computeFilterAngleWeights,
  computeFlightDurationMs,
  computeFlightTarget,
  computeFlyingLogoPose,
  computeFoliageGeometry,
  computeFrame,
  computeHeroAtmosphereFilter,
  computeProductGroundingFilter,
  computeKeyJumpDuration,
  computeNavMetrics,
  computeScrollFlightProgress,
  computeSettleDuration,
  computeSettleTarget,
  computeStage7GroundGeometry,
  computeTouchSectionTarget,
  computeTouchSnapDuration,
  computeTypeSizes,
  TOUCH_COMMIT_DISTANCE_PX,
  TOUCH_COMMIT_VELOCITY_PX_MS,
  TOUCH_SNAP_DURATION_MIN_S,
  TOUCH_SNAP_DURATION_MAX_S,
  cubicBezierEaseOut,
  cubicBezierFlightEase,
  interpolateState,
} from './layout';

test('Dharti assets point to local public files that exist for production builds', () => {
  for (const assetPath of Object.values(DHARTI_ASSETS)) {
    assert.ok(
      assetPath.startsWith('/assets/images/') || assetPath.startsWith('/assets/404/'),
      `Expected public asset path, got ${assetPath}`
    );
    const diskPath = path.join(process.cwd(), 'public', assetPath.replace(/^\/+/, ''));
    assert.ok(
      fs.existsSync(diskPath),
      `Asset missing from public/ (would 404 in production build): ${assetPath}`
    );
  }
});

test('DESK and PORT frame scaling math', () => {
  const desk = computeFrame(1440, 900);
  assert.equal(desk.isPort, false);
  assert.equal(desk.u, 1);
  assert.equal(desk.ABOVE, 0);
  assert.equal(desk.BELOW, 900);

  const port = computeFrame(390, 844);
  assert.equal(port.isPort, true);
  assert.equal(port.u, 1);
  assert.equal(port.spread, 1);

  const landPhone = computeFrame(844, 390);
  assert.equal(landPhone.isPort, false);
  assert.equal(landPhone.W, 1440);
});

test('off-screen guarantee & wordmark clearance across all aspect ratios', () => {
  const viewports: Array<[number, number]> = [
    [1440, 900],
    [2560, 1440],
    [1920, 1080],
    [390, 844],
    [320, 568],
    [768, 1024],
    [844, 390],
  ];

  const hiddenBefore7: StageItemId[] = ['prod_l', 'prod_r'];

  // Verify centered desktop nav links & Stage 8 logo height scaling at 1920-wide
  const deskNav = computeNavMetrics(computeFrame(1440, 900));
  assert.ok(deskNav.linkSize >= 16, `Expected larger desktop nav links, got ${deskNav.linkSize}`);
  const fhdNav = computeNavMetrics(computeFrame(1920, 1080));
  assert.equal(fhdNav.logoHeightPx, 61);
  assert.equal(fhdNav.padX, 40);

  for (const [vw, vh] of viewports) {
    const frame = computeFrame(vw, vh);
    const nav = computeNavMetrics(frame);
    const dunes = computeDunesGeometry(frame);
    const foliage = computeFoliageGeometry(frame);
    const stage7Geo = computeStage7GroundGeometry(frame);
    const states = buildStates(frame, dunes, foliage, nav.estimatedBottomPx, stage7Geo);

    assert.equal(states.length, 12);

    // Before state 5, the 1L bottle must stay below the viewport
    for (let s = 0; s <= 4; s++) {
      const bm = states[s].items.prod_m;
      const topPx = frame.oy + (bm.y - (bm.w * ITEM_ASPECTS.prod_m) / 2) * frame.u;
      assert.ok(topPx > vh, `prod_m visible at state ${s} on ${vw}x${vh}`);
    }

    // Before state 6, the yellow cap stays off-screen above
    for (let s = 0; s <= 5; s++) {
      const cap = states[s].items.cap_m;
      const bottomPx = frame.oy + (cap.y + (cap.w * ITEM_ASPECTS.cap_m) / 2) * frame.u;
      assert.ok(bottomPx <= 0, `cap_m visible at state ${s} on ${vw}x${vh}: bottom=${bottomPx}`);
    }

    // Before state 7, side products (5L Jar, 15L Tin) and Option A ground stay completely hidden off-screen
    for (let s = 0; s <= 6; s++) {
      assert.equal(states[s].stage7GroundO, 0);
      assert.equal(states[s].bgStage7O, 0);
      for (const id of hiddenBefore7) {
        const sp = states[s].items[id];
        const halfH = (sp.w * ITEM_ASPECTS[id]) / 2;
        const topPx = frame.oy + (sp.y - halfH) * frame.u;
        const bottomPx = frame.oy + (sp.y + halfH) * frame.u;
        assert.ok(
          topPx >= vh || bottomPx <= 0,
          `${id} visible at state ${s} on ${vw}x${vh}: top=${topPx}, bottom=${bottomPx}`
        );
      }
    }

    // States 5, 6, 7: 1L Bhumi bottle is 100% fully visible (never cropped from bottom or top)
    for (const s of [5, 6, 7]) {
      const body = states[s].items.prod_m;
      const halfH = (body.w * ITEM_ASPECTS.prod_m) / 2;
      const topPx = frame.oy + (body.y - halfH) * frame.u;
      const bottomPx = frame.oy + (body.y + halfH) * frame.u;
      assert.ok(
        topPx > nav.estimatedBottomPx && bottomPx < vh,
        `1L bottle cropped at state ${s} on ${vw}x${vh}: top=${topPx}, bottom=${bottomPx}, vh=${vh}`
      );
    }

    // State 7: 5L Jar, 1L Bottle, 15L Tin sit centered directly on measured travertine plinth top faces
    assert.equal(states[7].stage7GroundO, 1);
    assert.equal(states[7].bgStage7O, 1);
    assert.equal(states[7].items.prod_l.x, stage7Geo.leftPlinthX);
    assert.equal(states[7].items.prod_m.x, stage7Geo.centerPlinthX);
    assert.equal(states[7].items.prod_r.x, stage7Geo.rightPlinthX);
    assert.equal(states[7].skuLabels.s_l.x, stage7Geo.leftLabelX);
    assert.equal(states[7].skuLabels.s_m.x, stage7Geo.centerLabelX);
    assert.equal(states[7].skuLabels.s_r.x, stage7Geo.rightLabelX);

    // State 6 & 7: yellow cap slides over exposed clear screw threads and seats cleanly onto the neck collar ring
    for (const s of [6, 7]) {
      const body = states[s].items.prod_m;
      const cap = states[s].items.cap_m;
      assert.equal(cap.x, body.x);
      assert.ok(Math.abs(cap.w - body.w * BOTTLE_CAP_WIDTH_RATIO) < 1e-6);
      const bodyH = body.w * ITEM_ASPECTS.prod_m;
      const bodyTop = body.y - bodyH / 2;
      const collarY = bodyTop + bodyH * BOTTLE_NECK_COLLAR_Y_RATIO;
      const capBottom = cap.y + (cap.w * ITEM_ASPECTS.cap_m) / 2;
      assert.ok(
        Math.abs(capBottom - collarY) < 1e-3,
        `cap not seated cleanly on collar at state ${s}: capBottom=${capBottom}, collarY=${collarY}`
      );
    }

    // State 7 Dharti logo never overlaps nav
    const mark7 = states[7].mark;
    const markHalfH = ((frame.isPort ? 66 : 92) * frame.u) / 2;
    const markTopPx = frame.oy + mark7.y * frame.u - markHalfH;
    assert.ok(
      markTopPx > nav.estimatedBottomPx,
      `Dharti logo overlaps nav on ${vw}x${vh}: markTop=${markTopPx}, navBottom=${nav.estimatedBottomPx}`
    );
  }
});

test('interpolation, settle-on-release, and cubic-bezier ease-out', () => {
  const frame = computeFrame(1440, 900);
  const nav = computeNavMetrics(frame);
  const states = buildStates(
    frame,
    computeDunesGeometry(frame),
    computeFoliageGeometry(frame),
    nav.estimatedBottomPx
  );

  // Option 2 ("Hidden in Plain Sight"):
  // - Kernels & hearts rest low in foreground soil furrows with grounded earth shadow filter
  // - Vitamins A, D, E float subtly as translucent morning sun-bokeh orbs with soft blur/glow
  // - Micro-filter stays hidden on State 0 and unearths smoothly into State 1
  assert.ok(states[0].items.i_kernels.y > 760 && states[0].items.i_hearts.y > 760);
  assert.ok(states[0].items.i_vit_a.o < 0.72 && states[0].items.i_vit_d.o < 0.72 && states[0].items.i_vit_e.o < 0.72);
  assert.equal(states[0].items.i_filter.o, 0);
  assert.ok(computeHeroAtmosphereFilter('i_kernels', 0).includes('drop-shadow'));
  assert.ok(computeHeroAtmosphereFilter('i_vit_d', 0).includes('blur('));
  assert.equal(computeHeroAtmosphereFilter('i_kernels', 1), 'none');
  assert.equal(computeHeroAtmosphereFilter('i_vit_d', 1), 'none');

  // Stage 7 product DOM layers remain filter-free (surface shadows are painted directly onto the stone canvas)
  assert.equal(computeProductGroundingFilter('prod_l', 7), 'none');
  assert.equal(computeProductGroundingFilter('prod_m', 7), 'none');
  assert.equal(computeProductGroundingFilter('prod_r', 7), 'none');
  assert.equal(computeProductGroundingFilter('cap_m', 7), 'none');
  assert.equal(computeProductGroundingFilter('prod_l', 5), 'none');
  assert.equal(computeProductGroundingFilter('prod_l', 8.5), 'none');

  const mid01 = interpolateState(states, 0.55);
  assert.ok(mid01.items.i_filter.o > 0 && mid01.items.i_filter.o < 1);
  for (const elId of ELEMENT_ORDER) {
    assert.equal(states[1].items[elId].o, 1);
  }

  const mid12 = interpolateState(states, 1.5);
  assert.equal(mid12.bgFieldO, 0.5);
  assert.equal(mid12.labels.t_kernels.o, 0.5);

  // State 2: all 6 elements (including i_filter) stay grouped together in one bold cluster above the funnel
  const s2 = states[2].items;
  assert.ok(s2.i_kernels.w >= 210 && s2.i_hearts.w >= 195 && s2.i_vit_a.w >= 145);
  assert.ok(Math.abs(s2.i_filter.y - s2.i_kernels.y) < 30);
  assert.ok(s2.i_vit_e.y + s2.i_vit_e.w / 2 < states[2].funnel.top);

  // State 2 -> 3: i_filter glides around the right side of the funnel on a smooth outward arc
  const mid23 = interpolateState(states, 2.5);
  assert.ok(mid23.items.i_filter.x > (s2.i_filter.x + states[3].items.i_filter.x) / 2);

  // State 3: micro-filter attaches centered at the bottom spout tip below the 5 ingredients in the cone
  const s3 = states[3].items;
  assert.equal(s3.i_filter.x, frame.W / 2);
  assert.equal(s3.i_filter.r, 0);
  assert.ok(s3.i_filter.y > s3.i_vit_e.y);
  assert.ok(s3.i_vit_e.y > s3.i_kernels.y);

  // State 4: Vitamin A & D drop emerges cleanly underneath the attached micro-filter
  const s4 = states[4].items;
  assert.equal(s4.drop.x, s4.i_filter.x);
  assert.ok(s4.drop.y > s4.i_filter.y);
  assert.equal(s4.drop.o, 1);

  // Continuous 3D single-axis pitch: face-on through State 2, smooth 3D rotateX morph over 2..3, flat 6th-angle locked at 3+
  assert.deepEqual(computeFilterAngleWeights(0), [1, 0, 0, 0]);
  assert.deepEqual(computeFilterAngleWeights(1), [1, 0, 0, 0]);
  assert.deepEqual(computeFilterAngleWeights(2), [1, 0, 0, 0]);
  const fEarly = computeFilterAngleFrames(2.25);
  assert.ok(fEarly[0].opacity === 1 && fEarly[0].rotateXDeg > 10);
  const fMid = computeFilterAngleFrames(2.58);
  assert.ok(fMid[2].opacity === 1 && fMid[1].opacity === 0);
  for (let p = 2.05; p < 3; p += 0.11) {
    const w = computeFilterAngleWeights(p);
    assert.ok(Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < 1e-6);
  }
  assert.deepEqual(computeFilterAngleWeights(3), [0, 0, 0, 1]);
  assert.deepEqual(computeFilterAngleWeights(4), [0, 0, 0, 1]);

  const s7 = interpolateState(states, 7);
  assert.equal(s7.mark.o, 1);
  assert.equal(s7.skuLabels.s_m.o, 0.88);

  // Stage 8 is the ribbon showcase — plinths/SKU captions recede (no dedicated logo-hold stage)
  const s8 = interpolateState(states, 8);
  assert.equal(s8.stage7GroundO, 0);
  assert.equal(s8.bgStage7O, 1);
  assert.equal(s8.skuLabels.s_m.o, 0);

  // Stage 9 wave + Stage 10 House of Bhumi keep plinths gone
  const s9 = interpolateState(states, 9);
  assert.equal(s9.stage7GroundO, 0);
  assert.equal(s9.skuLabels.s_m.o, 0);
  const s10 = interpolateState(states, 10);
  assert.equal(s10.stage7GroundO, 0);
  assert.equal(s10.skuLabels.s_m.o, 0);

  // Flying logo physics at 1920x1080: hidden on 0..6, centered on 7, curved arc mid 7→8, exact 252x61 at (40, 23) on 8
  const fhd = computeFrame(1920, 1080);
  const fhdNavM = computeNavMetrics(fhd);
  const fhdTypes = computeTypeSizes(fhd);
  const fhdStates = buildStates(
    fhd,
    computeDunesGeometry(fhd),
    computeFoliageGeometry(fhd),
    fhdNavM.estimatedBottomPx
  );
  const markY7 = fhdStates[7].mark.y;

  const p0 = computeFlyingLogoPose(fhd, fhdTypes, fhdNavM.estimatedBottomPx, markY7, 0, 0);
  const p6 = computeFlyingLogoPose(fhd, fhdTypes, fhdNavM.estimatedBottomPx, markY7, 6, 0);
  const p7 = computeFlyingLogoPose(fhd, fhdTypes, fhdNavM.estimatedBottomPx, markY7, 7, 0);
  const pMid = computeFlyingLogoPose(fhd, fhdTypes, fhdNavM.estimatedBottomPx, markY7, 7.5, 0.45);
  const p8 = computeFlyingLogoPose(fhd, fhdTypes, fhdNavM.estimatedBottomPx, markY7, 8, 1);

  assert.equal(p0.opacity, 0);
  assert.equal(p6.opacity, 0);
  assert.equal(p7.opacity, 1);
  assert.equal(p7.cxPx, 960);
  assert.equal(p7.subOpacity, 1);
  assert.equal(p7.interactive, false);

  assert.equal(pMid.opacity, 1);
  assert.equal(pMid.rotateDeg, 0, 'logo must remain strictly 0deg level during flight');
  assert.ok(pMid.cyPx < p7.cyPx && pMid.cyPx > p8.cyPx, 'monotonic upward flight with zero overshoot');
  assert.ok(pMid.subOpacity === 0, 'subtitle should fade out early in flight');

  assert.equal(p8.opacity, 1);
  assert.equal(p8.interactive, true);
  assert.equal(p8.rotateDeg, 0);
  assert.ok(Math.abs(p8.leftPx - 40) < 1e-6, `expected left=40 at 1920, got ${p8.leftPx}`);
  assert.ok(Math.abs(p8.topPx - 23) < 1e-6, `expected top=23 at 1920, got ${p8.topPx}`);
  assert.ok(Math.abs(p8.widthPx - 252) < 1e-6, `expected width=252 at 1920, got ${p8.widthPx}`);
  assert.ok(Math.abs(p8.heightPx - 61) < 1e-6, `expected height=61 at 1920, got ${p8.heightPx}`);

  // Scroll-synced flight: starts immediately on 7→8 and finishes with bottle butterly land
  assert.equal(computeScrollFlightProgress(7), 0);
  assert.ok(computeScrollFlightProgress(7.04) > 0);
  assert.ok(computeScrollFlightProgress(7.36) > 0.35 && computeScrollFlightProgress(7.36) < 0.75);
  assert.equal(computeScrollFlightProgress(7.72), 1);
  assert.equal(computeScrollFlightProgress(8), 1);

  // Trigger state machine: aligned with settle thresholds (0.12 / 0.88), hysteresis-guarded, and settle-synced
  assert.equal(computeFlightTarget(0, 7.05, 1), 0); // micro-nudge below floor stays centered
  assert.equal(computeFlightTarget(0, 7.11, 1), 0); // just below commit threshold stays centered
  assert.equal(computeFlightTarget(0, 7.12, 1), 1); // intentional scroll down commits immediately
  assert.equal(computeFlightTarget(1, 7.25, 1), 1); // stays committed while continuing down
  assert.equal(computeFlightTarget(1, 7.95, -1), 1); // micro-bounce near bottom stays parked
  assert.equal(computeFlightTarget(1, 7.88, -1), 0); // intentional scroll up reverses immediately
  assert.equal(computeFlightTarget(0, 7.95, -1), 1); // hard bottom boundary lock
  assert.equal(computeFlightTarget(1, 7.05, 1), 0); // hard Stage 7 boundary lock
  assert.equal(computeFlightTarget(0, 7.02, 1, 8), 1); // keyboard/settle sync on 7 -> 8
  assert.equal(computeFlightTarget(1, 7.98, -1, 7), 0); // keyboard/settle sync on 8 -> 7
  assert.equal(computeFlightTarget(0, 6.5, 1, 8), 0); // never flies before Stage 7

  // Smooth Lenis, settle, ease-out, key jump, and logo flight tuning
  assert.equal(EDITORIAL_LENIS_LERP, 0.1);
  assert.equal(EDITORIAL_WHEEL_MULTIPLIER, 1);
  assert.equal(FLIGHT_DURATION_MS, 1250);
  assert.equal(computeFlightDurationMs(1), FLIGHT_DURATION_MS);
  assert.ok(computeFlightDurationMs(0.4) >= 380 && computeFlightDurationMs(0.4) < FLIGHT_DURATION_MS);
  assert.equal(cubicBezierFlightEase(0), 0);
  assert.equal(cubicBezierFlightEase(1), 1);
  assert.ok(cubicBezierFlightEase(0.1) < 0.08, 'smooth poised lift-off');
  assert.ok(cubicBezierFlightEase(0.75) > 0.9, 'smooth magnetic cushion into rest');

  assert.equal(computeSettleTarget(1.12, 1), 1);
  assert.equal(computeSettleTarget(1.13, 1), 2);
  assert.equal(computeSettleTarget(7.13, 1), 8);
  assert.equal(computeSettleTarget(7.87, -1), 7);
  assert.equal(computeSettleTarget(2.88, -1), 3);

  // Touch: one intentional swipe commits at most one section; weak gestures snap back
  assert.equal(computeTouchSectionTarget(3, 3.04, 20, 0), 3);
  assert.equal(
    computeTouchSectionTarget(3, 3.2, TOUCH_COMMIT_DISTANCE_PX, 0),
    4
  );
  assert.equal(
    computeTouchSectionTarget(3, 2.8, -TOUCH_COMMIT_DISTANCE_PX, 0),
    2
  );
  assert.equal(
    computeTouchSectionTarget(3, 3.5, 200, TOUCH_COMMIT_VELOCITY_PX_MS),
    4,
    'long fling still capped at +1 from start'
  );
  assert.equal(computeTouchSectionTarget(0, 0.5, 100, 1), 1);
  assert.equal(computeTouchSectionTarget(10, 9.2, -100, -1), 9);

  const snapDur = computeTouchSnapDuration(0.5, 0.8, 800);
  assert.ok(snapDur >= TOUCH_SNAP_DURATION_MIN_S && snapDur <= TOUCH_SNAP_DURATION_MAX_S);
  assert.equal(computeTouchSnapDuration(0.01, 5, 800), TOUCH_SNAP_DURATION_MIN_S);
  assert.equal(computeTouchSnapDuration(1, 0.01, 800), TOUCH_SNAP_DURATION_MAX_S);
  assert.equal(computeSettleTarget(2.87, -1), 2);
  assert.equal(computeSettleDuration(1.9, 2), 0.25);
  assert.ok(Math.abs(computeSettleDuration(1.2, 2) - 0.8) < 1e-6);
  assert.equal(computeKeyJumpDuration(1), 0.35);
  assert.equal(computeKeyJumpDuration(7), 1.6);
  assert.equal(cubicBezierEaseOut(0), 0);
  assert.equal(cubicBezierEaseOut(1), 1);
  assert.ok(
    cubicBezierEaseOut(0.5) > 0.65 && cubicBezierEaseOut(0.5) < 0.75,
    'standard CSS ease-out (0, 0, 0.58, 1) without harsh expo-out clunk'
  );
});
