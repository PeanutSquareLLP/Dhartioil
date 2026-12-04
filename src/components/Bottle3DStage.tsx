import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBhumiBottle } from '../emberleaf/bhumiBottleScene/bottleBuilder';
import { BOTTLE_SPECS } from '../emberleaf/bhumiBottleScene/bottleProfile';
import {
  createLiquidSloshState,
  stepLiquidSlosh,
} from '../emberleaf/bhumiBottleScene/liquidPhysics';
import { clamp } from '../emberleaf/layout';
import {
  BOTTLE_HANDOFF_DURATION,
  computeBottle3DPose,
  computeBottleHandoff,
  dampValue,
  readLive2DBottlePose,
  type Bottle3DPose,
} from '../emberleaf/showcase3d';

interface Bottle3DStageProps {
  progressRef: React.MutableRefObject<number>;
  syncRef?: React.MutableRefObject<((progress: number, now: number) => void) | null>;
  webglReadyRef: React.MutableRefObject<boolean>;
}

const IDLE_SPIN_RAD_PER_SEC = (Math.PI * 2) / 17; // Slow luxury turntable (~17s/rev)
const BOOST_SPIN_RAD_PER_SEC = IDLE_SPIN_RAD_PER_SEC * 1.85; // Brief speed-up while scrolling
const SPIN_AFTER_HANDOFF = 7 + BOTTLE_HANDOFF_DURATION;

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Pure Three.js WebGL bottle canvas layered over CommercialShowcaseStage.
 * Commercial copy, navigation, Supply, and Contact never depend on this component;
 * if WebGL fails to initialize or loses context, CommercialShowcaseStage falls back
 * seamlessly to a 2D bottle pack still.
 */
export default function Bottle3DStage({
  progressRef,
  syncRef,
  webglReadyRef,
}: Bottle3DStageProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const spinSpeedRef = useRef(0);
  const spinAngleRef = useRef(0);
  const lastSpinProgressRef = useRef<number | null>(null);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isSoftwareGl = detectSoftwareWebGL();

    let disposed = false;
    let contextLost = false;
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        depth: true,
        stencil: false,
        powerPreference: 'high-performance',
      });
    } catch {
      webglReadyRef.current = false;
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const isMobileGpu =
      window.innerWidth <= 820 ||
      window.innerWidth / Math.max(1, window.innerHeight) <= 0.8;
    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, isMobileGpu ? 1.5 : 2)
    );
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'b3d-webgl-canvas';
    renderer.domElement.setAttribute('data-testid', 'bhumi-3d-canvas');
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      webglReadyRef.current = false;
      mountEl.style.opacity = '0';
      mountEl.style.visibility = 'hidden';
    };

    const onContextRestored = () => {
      contextLost = false;
      webglReadyRef.current = true;
    };

    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.12);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xd8c8a8, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff9ee, 1.78);
    keyLight.position.set(4.6, 5.6, 4.4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfffbe8, 1.35);
    rimLight.position.set(-3.5, 4.5, -4.6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xf0f5ff, 0.48);
    fillLight.position.set(-4.4, 2.2, 3.4);
    scene.add(fillLight);

    const goldBounceLight = new THREE.DirectionalLight(0xffe46b, 0.4);
    goldBounceLight.position.set(0.6, -2.6, 2.8);
    scene.add(goldBounceLight);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
    camera.position.set(0, 0, 10);

    const placeGroup = new THREE.Group();
    const spinGroup = new THREE.Group();
    placeGroup.add(spinGroup);
    scene.add(placeGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const modelHeight = BOTTLE_SPECS.totalHeight;
    let labelReady = false;
    let webglActivated = false;
    let labelFailsafeTimer = 0;
    let activateWebGLWhenReady: (() => void) | null = null;

    const bottle = buildBhumiBottle({
      isSoftwareGl,
      maxAnisotropy: maxAniso,
      onLabelReady: () => {
        labelReady = true;
        if (labelFailsafeTimer) {
          window.clearTimeout(labelFailsafeTimer);
          labelFailsafeTimer = 0;
        }
        activateWebGLWhenReady?.();
      },
    });
    bottle.setLightingMood?.(false, false);

    bottle.root.position.y = -modelHeight / 2;
    const widthScale = BOTTLE_SPECS.bodyWidthScale;
    bottle.root.scale.set(widthScale, 1, widthScale);
    spinGroup.add(bottle.root);

    const liquidSlosh = createLiquidSloshState();
    bottle.updateLiquid(liquidSlosh, 0.016);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let isPort = vw <= 820 || vw / Math.max(1, vh) <= 0.8;
    let lockPose: Bottle3DPose | null = null;
    let lastDomProgress = -1;
    let lastCanvasZIndex = '';
    let lastDormant = true;

    const resizeRenderer = () => {
      if (!renderer || contextLost) return;
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      isPort = vw <= 820 || vw / vh <= 0.8;
      renderer.setSize(vw, vh, false);
      camera.aspect = vw / vh;
      camera.updateProjectionMatrix();
      lockPose = null;
      lastDomProgress = -1;
    };
    resizeRenderer();
    window.addEventListener('resize', resizeRenderer);

    const initPose = computeBottle3DPose(7, isPort, lockPose);
    const displayedPose = { ...initPose };
    let wasActive3D = false;
    let lastNow = performance.now();
    let frameHandle = 0;
    let timeoutHandle = 0;
    let softwareLoopRunning = false;
    let lastLiquidUpdateNow = 0;

    const afterDraw = (cb: () => void) => {
      if (!renderer || disposed || contextLost) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed || contextLost) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            timeoutHandle = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutHandle = window.setTimeout(cb, 80);
          }
        };
        timeoutHandle = window.setTimeout(poll, 5);
      } else {
        timeoutHandle = window.setTimeout(cb, 80);
      }
    };

    const renderWebGLFrame = (p: number, now: number) => {
      if (disposed || contextLost || !renderer) return;
      const handoff = computeBottleHandoff(p);

      if (!handoff.active3D || handoff.opacity3D <= 0.002) {
        wasActive3D = false;
        return;
      }

      const rawDt = Math.max(0.001, (now - lastNow) / 1000);
      const spinDt = Math.min(0.05, rawDt);
      lastNow = now;

      // Only lock onto the live 2D DOM bottle while it is still resting cleanly on the Stage 7 plinth
      if ((!wasActive3D || !lockPose) && p <= 7.08) {
        lockPose = readLive2DBottlePose(vw, vh) ?? lockPose;
      }
      const targetPose = computeBottle3DPose(p, isPort, lockPose);

      if (!wasActive3D) {
        spinAngleRef.current = 0;
        spinSpeedRef.current = 0;
        lastSpinProgressRef.current = p;
        wasActive3D = true;
      }
      displayedPose.x = targetPose.x;
      displayedPose.y = targetPose.y;
      displayedPose.h = targetPose.h;
      displayedPose.rollDeg = targetPose.rollDeg;
      displayedPose.pitchDeg = targetPose.pitchDeg;

      const visibleH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      const visibleW = visibleH * camera.aspect;
      placeGroup.position.set(
        (displayedPose.x - 0.5) * visibleW,
        -(displayedPose.y - 0.5) * visibleH,
        0
      );
      const targetScale = (displayedPose.h * visibleH) / modelHeight;
      placeGroup.scale.setScalar(targetScale);
      placeGroup.rotation.set(
        (displayedPose.pitchDeg * Math.PI) / 180,
        0,
        (displayedPose.rollDeg * Math.PI) / 180
      );

      let desiredSpeed = 0;
      if (!prefersReducedMotion && p >= SPIN_AFTER_HANDOFF) {
        const prevP = lastSpinProgressRef.current;
        const scrollSpeed =
          prevP === null ? 0 : Math.abs(p - prevP) / Math.max(spinDt, 0.001);
        const boostT = clamp(scrollSpeed / 0.85, 0, 1);
        const awaken = clamp((p - SPIN_AFTER_HANDOFF) / 0.18, 0, 1);
        const awakenEase = awaken * awaken * (3 - 2 * awaken);
        desiredSpeed =
          (IDLE_SPIN_RAD_PER_SEC +
            (BOOST_SPIN_RAD_PER_SEC - IDLE_SPIN_RAD_PER_SEC) * boostT) *
          awakenEase;
      }
      lastSpinProgressRef.current = p;
      spinSpeedRef.current = dampValue(spinSpeedRef.current, desiredSpeed, 1.1, spinDt);
      spinAngleRef.current += spinSpeedRef.current * spinDt;
      spinGroup.rotation.y = spinAngleRef.current;

      if (!prefersReducedMotion && spinSpeedRef.current > 0.01) {
        liquidSlosh.waveAmp = Math.max(liquidSlosh.waveAmp, 0.0045);
        liquidSlosh.phase += 2.2 * spinDt;
      }
      const liquidIntervalMs = 32;
      if (now - lastLiquidUpdateNow >= liquidIntervalMs) {
        const liqDt =
          lastLiquidUpdateNow === 0
            ? spinDt
            : Math.min(0.05, Math.max(0.001, (now - lastLiquidUpdateNow) / 1000));
        lastLiquidUpdateNow = now;
        if (!isSoftwareGl && spinSpeedRef.current > 0.005) {
          stepLiquidSlosh(liquidSlosh, liqDt);
        }
        bottle.updateLiquid(liquidSlosh, liqDt);
      }

      renderer.render(scene, camera);
    };

    const tickSoftwareWebGL = () => {
      if (disposed || contextLost || !renderer) {
        softwareLoopRunning = false;
        return;
      }
      const p = progressRef.current;
      const handoff = computeBottleHandoff(p);
      if (!handoff.active3D || handoff.opacity3D <= 0.002) {
        wasActive3D = false;
        softwareLoopRunning = false;
        return;
      }
      renderWebGLFrame(p, performance.now());
      afterDraw(tickSoftwareWebGL);
    };

    const wakeSoftwareWebGLIfNeeded = () => {
      if (!softwareLoopRunning && !disposed && !contextLost && renderer) {
        softwareLoopRunning = true;
        lastNow = performance.now();
        frameHandle = window.requestAnimationFrame(tickSoftwareWebGL);
      }
    };

    const syncFrame = (p: number, now: number) => {
      if (disposed || contextLost) return;

      if (!labelReady) {
        if (!lastDormant) {
          lastDormant = true;
          mountEl.style.opacity = '0';
          mountEl.style.visibility = 'hidden';
        }
        return;
      }

      if (p <= 7) {
        if (!lastDormant) {
          lastDormant = true;
          wasActive3D = false;
          lastDomProgress = -1;
          lastCanvasZIndex = '';
          mountEl.style.opacity = '0';
          mountEl.style.visibility = 'hidden';
        }
        return;
      }

      lastDormant = false;
      const handoff = computeBottleHandoff(p);
      const canvasVis = handoff.active3D && handoff.opacity3D > 0.002;

      // Render the posed WebGL frame BEFORE raising visibility/opacity so frame 0 is never an unposed origin flash
      if (canvasVis) {
        if (isSoftwareGl) {
          wakeSoftwareWebGLIfNeeded();
        } else {
          renderWebGLFrame(p, now);
        }
      } else {
        wasActive3D = false;
      }

      if (Math.abs(p - lastDomProgress) > 1e-5) {
        lastDomProgress = p;
        mountEl.style.visibility = canvasVis ? 'visible' : 'hidden';
        mountEl.style.opacity = handoff.opacity3D.toFixed(4);
        const nextZ = handoff.underlay ? '10' : '26';
        if (lastCanvasZIndex !== nextZ) {
          lastCanvasZIndex = nextZ;
          mountEl.style.zIndex = nextZ;
        }
      }
    };

    activateWebGLWhenReady = () => {
      if (disposed || contextLost || !renderer) return;
      // First call: compile + hand off from pack-still. Later calls (photo upgrade): re-pose only.
      if (webglActivated) {
        lastDomProgress = -1;
        syncFrame(progressRef.current, performance.now());
        return;
      }
      webglActivated = true;
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      webglReadyRef.current = true;
      lastDomProgress = -1;
      syncFrame(progressRef.current, performance.now());
    };

    if (syncRef) {
      syncRef.current = syncFrame;
    }

    if (labelReady) {
      activateWebGLWhenReady();
    } else {
      // Failsafe so slow or blocked networks still hand off cleanly after 2.5s
      labelFailsafeTimer = window.setTimeout(() => {
        labelFailsafeTimer = 0;
        if (!labelReady && !disposed) {
          labelReady = true;
          activateWebGLWhenReady?.();
        }
      }, 2500);
    }

    return () => {
      disposed = true;
      webglReadyRef.current = false;
      if (syncRef && syncRef.current === syncFrame) {
        syncRef.current = null;
      }
      window.cancelAnimationFrame(frameHandle);
      window.clearTimeout(timeoutHandle);
      if (labelFailsafeTimer) {
        window.clearTimeout(labelFailsafeTimer);
      }
      window.removeEventListener('resize', resizeRenderer);
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      }
      for (const d of bottle.disposables) d.dispose();
      envTarget.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === mountEl) {
          mountEl.removeChild(renderer.domElement);
        }
      }
    };
  }, [progressRef, syncRef, webglReadyRef]);

  return (
    <div
      id="b3dCanvasMount"
      ref={canvasMountRef}
      className="b3d-canvas-mount"
      aria-hidden="true"
    />
  );
}
