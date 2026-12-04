/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import {
  DHARTI_ASSETS,
  ELEMENT_LABELS,
  ELEMENT_ORDER,
  FUNNEL_ASPECT,
  ITEM_ASPECTS,
  ITEM_BASE_UNITS,
  SKU_LABELS,
  type LabelId,
  type SkuLabelId,
  type StageItemId,
  type VitaminId,
} from './emberleaf/assets';
import {
  preloadBottlingAndProductAssets,
  preloadPurityAssets,
  preloadStage0Foliage,
  preloadStage0Hero,
  preloadStage0Overlays,
} from './emberleaf/keying';
import CommercialShowcaseStage from './components/CommercialShowcaseStage';
import {
  EDITORIAL_LENIS_LERP,
  EDITORIAL_SETTLE_DELAY_MS,
  MAX_PROGRESS,
  buildStates,
  clamp,
  computeDunesGeometry,
  computeFilterAngleFrames,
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
  cubicBezierEaseOut,
  interpolateState,
  type DunesGeometry,
  type FoliageGeometry,
  type FrameMetrics,
  type Stage7GroundGeometry,
  type StageState,
  type TypeSizes,
} from './emberleaf/layout';
import { preloadBottleLabelPhoto } from './emberleaf/bhumiBottleScene/labelTexture';
import { computeBottleHandoff } from './emberleaf/showcase3d';
import { PLANT_PHONE_HREF, WHATSAPP_PHONE } from './emberleaf/enquiry';

function isMobileScrollViewport(vw: number, vh: number): boolean {
  return vw <= 820 || vw / Math.max(1, vh) <= 0.8;
}

const preloadBottle3DModule = () => import('./components/Bottle3DStage');
const Bottle3DStage = lazy(preloadBottle3DModule);

interface NavChapterItem {
  label: string;
  targetState: number;
  hash: string;
}

const NAV_LINKS: ReadonlyArray<NavChapterItem> = [
  { label: 'ORIGIN', targetState: 1, hash: '#origin' },
  { label: 'PURITY', targetState: 3, hash: '#purity' },
  { label: 'BOTTLING', targetState: 5, hash: '#bottling' },
  { label: 'PRODUCTS', targetState: 7, hash: '#products' },
  { label: 'DISCOVER', targetState: 8, hash: '#discover' },
  { label: 'SUPPLY', targetState: 9, hash: '#supply' },
  { label: 'CONTACT', targetState: 11, hash: '#contact' },
];

const HASH_TO_STATE: Record<string, number> = {
  '#top': 0,
  '#origin': 1,
  '#purity': 3,
  '#bottling': 5,
  '#products': 7,
  '#discover': 8,
  '#supply': 9,
  '#house-of-bhumi': 10,
  '#contact': 11,
};

function resolveStateFromHash(rawHash: string): number | null {
  const key = rawHash.trim().toLowerCase();
  if (!key) return null;
  return Object.prototype.hasOwnProperty.call(HASH_TO_STATE, key)
    ? HASH_TO_STATE[key]
    : null;
}

function resolveHashFromState(state: number): string {
  const rounded = Math.round(state);
  if (rounded === 10) return '#house-of-bhumi';
  const match = NAV_LINKS.find((n) => n.targetState === rounded);
  return match ? match.hash : '';
}

/** Map scroll progress → active chapter index (NN/g: always show where the user is). */
function resolveActiveNavIndex(progress: number): number {
  if (progress >= 9.6) return 6; // CONTACT (House of Bhumi -> Contact & Clients)
  if (progress >= 8.5) return 5; // SUPPLY
  if (progress >= 7.5) return 4; // DISCOVER
  if (progress >= 6) return 3; // PRODUCTS
  if (progress >= 4) return 2; // BOTTLING
  if (progress >= 2) return 1; // PURITY
  return 0; // ORIGIN
}

/** Digits-only E.164 without '+' for wa.me links. */
const WHATSAPP_HREF = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(
  'Hi Dharti, I would like to know more about Bhumi groundnut oil.'
)}`;
const WHATSAPP_FAB_SHOW_PROGRESS = 7;
const WHATSAPP_FAB_HIDE_PROGRESS = 10.12;

const ALL_STAGE_ITEMS: ReadonlyArray<StageItemId> = [
  ...ELEMENT_ORDER,
  'drop',
  'prod_l',
  'prod_r',
  'prod_m',
  'cap_m',
];

const VITAMIN_ELEMENTS: ReadonlyArray<VitaminId> = [
  'i_vit_a',
  'i_vit_d',
  'i_vit_e',
];

const FILTER_ANGLE_INDICES: readonly [0, 1, 2, 3] = [0, 1, 2, 3];

/** Minimum time the brand preloader stays visible so the breath reads as intentional. */
const PRELOADER_MIN_HOLD_MS = 320;
const PRELOADER_FAILSAFE_MS = 2800;
/** After Stage 0 reveal, idle-mount 3D so Purity→Bottling never pays WebGL init mid-scroll. */
const STAGE3D_IDLE_MOUNT_MS = 700;
/** Scroll mount with bottling assets — before PURITY(3)→BOTTLING(5) beat, never at 4.2. */
const STAGE3D_SCROLL_MOUNT_PROGRESS = 2.6;

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [productsReady, setProductsReady] = useState(false);
  const [clientsReady, setClientsReady] = useState(false);
  const [mount3D, setMount3D] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const mounted3DRef = useRef(false);
  const productsReadyRef = useRef(false);
  const clientsReadyRef = useRef(false);
  const webglReadyRef = useRef(false);
  const menuOpenRef = useRef(false);
  const lenisRef = useRef<Lenis | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const navLinksRef = useRef<HTMLUListElement | null>(null);
  const navLinkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const drawerLinkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const mobileChapterRef = useRef<HTMLSpanElement | null>(null);
  const flyingLogoRef = useRef<HTMLAnchorElement | null>(null);
  const whatsappFabRef = useRef<HTMLAnchorElement | null>(null);
  const heroShortcutRef = useRef<HTMLAnchorElement | null>(null);
  const productsShortcutRef = useRef<HTMLAnchorElement | null>(null);
  const progressRef = useRef<number>(0);
  const commercialSyncRef = useRef<((progress: number, now: number) => void) | null>(null);
  const stage3DSyncRef = useRef<((progress: number, now: number) => void) | null>(null);
  const lastWhatsappVisible = useRef<boolean | null>(null);

  const bgFieldRef = useRef<HTMLDivElement | null>(null);
  const bgProdRef = useRef<HTMLDivElement | null>(null);
  const bgStage7Ref = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const blendsRef = useRef<HTMLDivElement | null>(null);
  const markSubRef = useRef<HTMLDivElement | null>(null);
  const dunesRef = useRef<HTMLCanvasElement | null>(null);
  const stage7GroundRef = useRef<HTMLCanvasElement | null>(null);
  const funnelWrapRef = useRef<HTMLDivElement | null>(null);
  const funnelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const flLeftRef = useRef<HTMLCanvasElement | null>(null);
  const flRightRef = useRef<HTMLCanvasElement | null>(null);

  const itemRefs = useRef<Partial<Record<StageItemId, HTMLDivElement | null>>>({});
  const labelRefs = useRef<Partial<Record<LabelId, HTMLDivElement | null>>>({});
  const skuLabelRefs = useRef<Partial<Record<SkuLabelId, HTMLDivElement | null>>>({});

  const heartsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const filterAngleCanvasRefs = useRef<
    [
      HTMLCanvasElement | null,
      HTMLCanvasElement | null,
      HTMLCanvasElement | null,
      HTMLCanvasElement | null,
    ]
  >([null, null, null, null]);
  const vitaminCanvasRefs = useRef<
    Partial<Record<VitaminId, HTMLCanvasElement | null>>
  >({});
  const dropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bottleBodyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bottleCapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const jumpToStateRef = useRef<(targetState: number, syncHash?: boolean) => void>(() => {});

  useEffect(() => {
    menuOpenRef.current = menuOpen;
    if (menuOpen) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      window.removeEventListener('keydown', onEscape);
    };
  }, [menuOpen]);

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const initialHashState = resolveStateFromHash(window.location.hash);
    const initialState = initialHashState ?? 0;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const prefersReducedMotion = reducedMotionQuery.matches;

    let lastWidth = window.innerWidth;
    let stepPx = Math.max(320, window.innerHeight);
    let currentFrame: FrameMetrics = computeFrame(window.innerWidth, window.innerHeight);
    let currentDunes: DunesGeometry = computeDunesGeometry(currentFrame);
    let currentFoliage: FoliageGeometry = computeFoliageGeometry(currentFrame);
    let currentStage7Ground: Stage7GroundGeometry =
      computeStage7GroundGeometry(currentFrame);
    let currentTypeSizes: TypeSizes = computeTypeSizes(currentFrame);
    let currentNavBottomPx = computeNavMetrics(currentFrame).estimatedBottomPx;
    let states: StageState[] = [];

    let progress = 0;
    let lastScrollY = 0;
    let direction = 1;
    let flightProgress = 0;
    let lastLogoInteractive: boolean | null = null;
    let lastLogoHidden: boolean | null = null;
    let lastActiveNavIndex: number | null = null;
    let lastRenderedProgress = -1;
    let lastRenderedFlight = -1;
    let last2DSettledPast8 = false;
    const lastHeroFilters: Partial<Record<StageItemId, string>> = {};
    const lastItemHidden: Partial<Record<StageItemId, boolean>> = {};
    const lastLabelHidden: Partial<Record<LabelId, boolean>> = {};
    const lastSkuHidden: Partial<Record<SkuLabelId, boolean>> = {};
    let isTouching = false;
    let isSettling = false;
    let inputMode: 'wheel' | 'touch' | 'native' = 'native';
    let lastWheelTime = 0;
    let pendingTarget: number | null = null;
    let settleTimer: number | null = null;
    let rafId = 0;
    let lenis: Lenis | null = null;
    // Portrait/tablet render budget only — touch uses short intentional swipe → ±1 section
    let useMobileViewport = isMobileScrollViewport(window.innerWidth, window.innerHeight);
    let touchStartY = 0;
    let touchStartProgress = 0;
    let touchLastY = 0;
    let touchLastTime = 0;
    let touchVelocityY = 0;

    const applyStaticGeometry = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      currentFrame = computeFrame(vw, vh);
      currentDunes = computeDunesGeometry(currentFrame);
      currentFoliage = computeFoliageGeometry(currentFrame);
      currentStage7Ground = computeStage7GroundGeometry(currentFrame);
      const navMetrics = computeNavMetrics(currentFrame);
      currentTypeSizes = computeTypeSizes(currentFrame);

      if (trackRef.current) {
        trackRef.current.style.height = `${MAX_PROGRESS * stepPx + vh}px`;
      }

      if (navRef.current) {
        navRef.current.style.paddingLeft = `${navMetrics.padX}px`;
        navRef.current.style.paddingRight = `${navMetrics.padX}px`;
        navRef.current.style.paddingTop = `${navMetrics.padTop}px`;
      }
      if (navLinksRef.current) {
        navLinksRef.current.style.gap = `${navMetrics.linkGap}px`;
        navLinksRef.current.style.fontSize = `${navMetrics.linkSize}px`;
      }

      const measuredNavBottom = navRef.current
        ? navRef.current.getBoundingClientRect().bottom
        : navMetrics.estimatedBottomPx;
      currentNavBottomPx =
        measuredNavBottom > 0 ? measuredNavBottom : navMetrics.estimatedBottomPx;

      if (headlineRef.current) {
        headlineRef.current.style.fontSize = `${currentTypeSizes.headlinePx}px`;
      }
      if (blendsRef.current) {
        blendsRef.current.style.fontSize = `${currentTypeSizes.blendsPx}px`;
      }
      if (markSubRef.current) {
        markSubRef.current.style.fontSize = `${currentTypeSizes.markSubPx}px`;
      }

      for (const { id } of ELEMENT_LABELS) {
        const el = labelRefs.current[id];
        if (el) el.style.fontSize = `${currentTypeSizes.labelPx}px`;
      }
      for (const { id } of SKU_LABELS) {
        const el = skuLabelRefs.current[id];
        if (el) el.style.fontSize = `${currentTypeSizes.skuLabelPx}px`;
      }

      if (dunesRef.current) {
        dunesRef.current.style.width = `${currentDunes.widthPx}px`;
        dunesRef.current.style.height = `${currentDunes.heightPx}px`;
        dunesRef.current.style.marginLeft = `${-currentDunes.widthPx / 2}px`;
      }

      if (stage7GroundRef.current) {
        stage7GroundRef.current.style.width = `${currentStage7Ground.widthPx}px`;
        stage7GroundRef.current.style.height = `${currentStage7Ground.heightPx}px`;
        stage7GroundRef.current.style.marginLeft = `${-currentStage7Ground.widthPx / 2}px`;
      }

      if (flLeftRef.current) {
        flLeftRef.current.style.width = `${currentFoliage.widthPx}px`;
        flLeftRef.current.style.height = `${currentFoliage.leftHeightPx}px`;
      }
      if (flRightRef.current) {
        flRightRef.current.style.width = `${currentFoliage.widthPx}px`;
        flRightRef.current.style.height = `${currentFoliage.rightHeightPx}px`;
      }

      const funW = (currentFrame.isPort ? 340 : 540) * currentFrame.u;
      const funH = funW * FUNNEL_ASPECT;
      if (funnelWrapRef.current) {
        funnelWrapRef.current.style.width = `${funW}px`;
        funnelWrapRef.current.style.height = `${funH}px`;
      }

      const baseW = ITEM_BASE_UNITS * currentFrame.u;
      for (const id of ALL_STAGE_ITEMS) {
        const el = itemRefs.current[id];
        if (el) {
          const baseH = baseW * ITEM_ASPECTS[id];
          el.style.width = `${baseW}px`;
          el.style.height = `${baseH}px`;
        }
      }

      states = buildStates(
        currentFrame,
        currentDunes,
        currentFoliage,
        currentNavBottomPx,
        currentStage7Ground
      );

      if (flyingLogoRef.current && states[7]) {
        const basePose = computeFlyingLogoPose(
          currentFrame,
          currentTypeSizes,
          currentNavBottomPx,
          states[7].mark.y,
          7
        );
        flyingLogoRef.current.style.width = `${basePose.baseWidthPx}px`;
        flyingLogoRef.current.style.height = `${basePose.baseHeightPx}px`;
      }
    };

    const renderFrame = (p: number) => {
      if (states.length === 0) return;
      const st = interpolateState(states, p);
      const { u, ox, oy } = currentFrame;

      progressRef.current = p;

      if (stageRef.current) {
        const nextState = String(Math.round(p));
        if (stageRef.current.dataset.state !== nextState) {
          stageRef.current.dataset.state = nextState;
        }
      }

      const activeNav = resolveActiveNavIndex(p);
      if (activeNav !== lastActiveNavIndex) {
        lastActiveNavIndex = activeNav;
        navLinkRefs.current.forEach((link, i) => {
          if (!link) return;
          const on = i === activeNav;
          link.classList.toggle('is-active', on);
          if (on) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
        drawerLinkRefs.current.forEach((link, i) => {
          if (!link) return;
          const on = i === activeNav;
          link.classList.toggle('is-active', on);
          if (on) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
        if (mobileChapterRef.current) {
          mobileChapterRef.current.textContent = NAV_LINKS[activeNav]?.label ?? '';
        }
      }

      if (mobileChapterRef.current) {
        // Quiet mobile chapter label yields top-left slot cleanly as the Dharti logo flies in on Stage 7→8
        const labelOpacity = clamp(1 - flightProgress * 2.4, 0, 1);
        mobileChapterRef.current.style.opacity = labelOpacity.toFixed(4);
      }

      // WhatsApp FAB: appears at Products (Stage 7) and hides cleanly as Contact (Stage 11) enters
      // so it never overlaps the enquiry controls or client logos on 320px viewports.
      if (whatsappFabRef.current) {
        const showT = clamp((p - (WHATSAPP_FAB_SHOW_PROGRESS - 0.08)) / 0.08, 0, 1);
        const showSmooth = showT * showT * (3 - 2 * showT);
        const hideT = clamp((p - WHATSAPP_FAB_HIDE_PROGRESS) / 0.28, 0, 1);
        const hideSmooth = hideT * hideT * (3 - 2 * hideT);
        const fabO = showSmooth * (1 - hideSmooth);
        const fabVisible = fabO > 0.02;
        const fabInteractive =
          p >= WHATSAPP_FAB_SHOW_PROGRESS && p < WHATSAPP_FAB_HIDE_PROGRESS + 0.08;
        whatsappFabRef.current.style.opacity = fabO.toFixed(4);
        whatsappFabRef.current.style.pointerEvents = fabInteractive ? 'auto' : 'none';
        if (lastWhatsappVisible.current !== fabVisible) {
          lastWhatsappVisible.current = fabVisible;
          whatsappFabRef.current.style.visibility = fabVisible ? 'visible' : 'hidden';
          whatsappFabRef.current.setAttribute('aria-hidden', fabVisible ? 'false' : 'true');
        }
      }

      // Quiet buyer shortcuts on Stage 0 ("View packs") and Stage 7 ("See sizes & supply")
      if (heroShortcutRef.current) {
        const heroShortcutO = clamp(1 - p / 0.35, 0, 1);
        const heroVis = heroShortcutO > 0.02;
        heroShortcutRef.current.style.opacity = heroShortcutO.toFixed(4);
        heroShortcutRef.current.style.pointerEvents = heroShortcutO > 0.5 ? 'auto' : 'none';
        heroShortcutRef.current.style.visibility = heroVis ? 'visible' : 'hidden';
        heroShortcutRef.current.setAttribute('aria-hidden', heroVis ? 'false' : 'true');
      }

      if (productsShortcutRef.current) {
        const prodDist = Math.abs(p - 7);
        const prodShortcutO = clamp(1 - prodDist / 0.28, 0, 1);
        const prodVis = prodShortcutO > 0.02;
        productsShortcutRef.current.style.opacity = prodShortcutO.toFixed(4);
        productsShortcutRef.current.style.pointerEvents = prodShortcutO > 0.5 ? 'auto' : 'none';
        productsShortcutRef.current.style.visibility = prodVis ? 'visible' : 'hidden';
        productsShortcutRef.current.setAttribute('aria-hidden', prodVis ? 'false' : 'true');
      }

      // Past Stage 8.02 all Stage 0..7 2D DOM elements are parked/hidden — skip 35+ redundant style writes during 8→11
      if (p > 8.02 && last2DSettledPast8) {
        return;
      }
      last2DSettledPast8 = p > 8.02;

      if (bgFieldRef.current) {
        bgFieldRef.current.style.opacity = st.bgFieldO.toFixed(4);
      }
      if (bgProdRef.current) {
        bgProdRef.current.style.opacity = st.bgProdO.toFixed(4);
      }
      if (bgStage7Ref.current) {
        bgStage7Ref.current.style.opacity = st.bgStage7O.toFixed(4);
      }

      if (headlineRef.current) {
        const hx = ox + st.headline.x * u;
        const hy = oy + st.headline.y * u;
        headlineRef.current.style.transform = `translate3d(${hx.toFixed(2)}px, ${hy.toFixed(2)}px, 0)`;
      }

      if (blendsRef.current) {
        const bx = ox + st.blends.x * u;
        const by = oy + st.blends.y * u;
        blendsRef.current.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0) translate(-50%, -50%)`;
        blendsRef.current.style.opacity = st.blends.o.toFixed(4);
      }

      if (states[7]) {
        const logoPose = computeFlyingLogoPose(
          currentFrame,
          currentTypeSizes,
          currentNavBottomPx,
          states[7].mark.y,
          p,
          flightProgress
        );
        if (flyingLogoRef.current) {
          const tx = logoPose.cxPx - logoPose.baseWidthPx / 2;
          const ty = logoPose.cyPx - logoPose.baseHeightPx / 2;
          flyingLogoRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${logoPose.scale.toFixed(5)})`;
          flyingLogoRef.current.style.opacity = logoPose.opacity.toFixed(4);
          if (lastLogoInteractive !== logoPose.interactive) {
            lastLogoInteractive = logoPose.interactive;
            flyingLogoRef.current.style.pointerEvents = logoPose.interactive ? 'auto' : 'none';
            flyingLogoRef.current.tabIndex = logoPose.interactive ? 0 : -1;
          }
          const isHidden = logoPose.opacity < 0.05;
          if (lastLogoHidden !== isHidden) {
            lastLogoHidden = isHidden;
            flyingLogoRef.current.setAttribute('aria-hidden', isHidden ? 'true' : 'false');
          }
        }
        if (markSubRef.current) {
          markSubRef.current.style.transform = `translate3d(${logoPose.subCxPx.toFixed(2)}px, ${logoPose.subCyPx.toFixed(2)}px, 0) translate(-50%, -50%)`;
          markSubRef.current.style.opacity = (logoPose.subOpacity * 0.8).toFixed(4);
        }
      }

      if (dunesRef.current) {
        const dyPx = currentDunes.topPx + st.dunesDy * u;
        dunesRef.current.style.transform = `translate3d(0, ${dyPx.toFixed(2)}px, 0)`;
      }

      if (stage7GroundRef.current) {
        const gyPx = currentStage7Ground.topPx + st.stage7GroundDy * u;
        stage7GroundRef.current.style.transform = `translate3d(0, ${gyPx.toFixed(2)}px, 0)`;
        stage7GroundRef.current.style.opacity = st.stage7GroundO.toFixed(4);
      }

      if (flLeftRef.current) {
        const ly = oy + st.flLeftY * u;
        flLeftRef.current.style.transform = `translate3d(${currentFoliage.leftXPx.toFixed(2)}px, ${ly.toFixed(2)}px, 0)`;
      }

      if (flRightRef.current) {
        const ry = oy + st.flRightY * u;
        flRightRef.current.style.transform = `translate3d(${currentFoliage.rightXPx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
      }

      if (funnelWrapRef.current) {
        const fx = ox + (st.funnel.x - st.funnel.w / 2) * u;
        const fy = oy + st.funnel.top * u;
        funnelWrapRef.current.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0)`;
        funnelWrapRef.current.style.opacity = st.funnel.o.toFixed(4);
      }

      const handoff = computeBottleHandoff(p);
      const baseW = ITEM_BASE_UNITS * u;
      for (const id of ALL_STAGE_ITEMS) {
        const el = itemRefs.current[id];
        if (!el) continue;
        const sp = st.items[id];
        const isBottleCutout = id === 'prod_m' || id === 'cap_m';
        const itemOpacity = isBottleCutout ? sp.o * handoff.opacity2D : sp.o;
        const isHidden = itemOpacity <= 0.0005;
        if (isHidden) {
          if (!lastItemHidden[id]) {
            lastItemHidden[id] = true;
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
          }
          continue;
        }
        if (lastItemHidden[id] !== false) {
          lastItemHidden[id] = false;
          el.style.visibility = 'visible';
        }
        const baseH = baseW * ITEM_ASPECTS[id];
        const cx = ox + sp.x * u;
        const cy = oy + sp.y * u;
        const scale = sp.w / ITEM_BASE_UNITS;
        el.style.transform = `translate3d(${(cx - baseW / 2).toFixed(2)}px, ${(cy - baseH / 2).toFixed(2)}px, 0) rotate(${sp.r.toFixed(3)}deg) scale(${scale.toFixed(5)}, ${scale.toFixed(5)})`;
        el.style.opacity = itemOpacity.toFixed(4);
        const heroFilter = computeHeroAtmosphereFilter(id, p);
        const seatFilter = computeProductGroundingFilter(id, p);
        const filterStr =
          heroFilter !== 'none'
            ? heroFilter
            : seatFilter !== 'none'
              ? seatFilter
              : '';
        if (lastHeroFilters[id] !== filterStr) {
          lastHeroFilters[id] = filterStr;
          el.style.filter = filterStr;
        }
      }

      // Smooth single-axis 3D perspective pitch + silhouette-matched crossfade for the stainless micro-filter
      if (!lastItemHidden.i_filter) {
        const filterFrames = computeFilterAngleFrames(p);
        for (const idx of FILTER_ANGLE_INDICES) {
          const frameCanvas = filterAngleCanvasRefs.current[idx];
          if (frameCanvas) {
            const f = filterFrames[idx];
            frameCanvas.style.opacity = f.opacity.toFixed(4);
            if (f.opacity > 0.0005) {
              frameCanvas.style.transform =
                f.rotateXDeg === 0 && f.scaleY === 1
                  ? 'translate(-50%, -50%)'
                  : `translate(-50%, -50%) perspective(900px) rotateX(${f.rotateXDeg.toFixed(2)}deg) scaleY(${f.scaleY.toFixed(4)})`;
            }
          }
        }
      }

      for (const { id } of ELEMENT_LABELS) {
        const el = labelRefs.current[id];
        if (!el) continue;
        const lb = st.labels[id];
        if (lb.o <= 0.0005) {
          if (!lastLabelHidden[id]) {
            lastLabelHidden[id] = true;
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
          }
          continue;
        }
        if (lastLabelHidden[id] !== false) {
          lastLabelHidden[id] = false;
          el.style.visibility = 'visible';
        }
        const lx = ox + lb.x * u;
        const ly = oy + lb.y * u;
        el.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = lb.o.toFixed(4);
      }

      for (const { id } of SKU_LABELS) {
        const el = skuLabelRefs.current[id];
        if (!el) continue;
        const lb = st.skuLabels[id];
        if (lb.o <= 0.0005) {
          if (!lastSkuHidden[id]) {
            lastSkuHidden[id] = true;
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
          }
          continue;
        }
        if (lastSkuHidden[id] !== false) {
          lastSkuHidden[id] = false;
          el.style.visibility = 'visible';
        }
        const lx = ox + lb.x * u;
        const ly = oy + lb.y * u;
        el.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = lb.o.toFixed(4);
      }
    };

    const clearSettleTimer = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const focusChapterHeading = (targetState: number) => {
      const heading = document.querySelector<HTMLElement>(
        `[data-chapter-heading="${targetState}"]`
      );
      if (heading) {
        heading.focus({ preventScroll: true });
      }
    };

    const syncUrlHashForState = (targetState: number, push = false) => {
      const nextHash = resolveHashFromState(targetState);
      if (!nextHash) return;
      if (window.location.hash.toLowerCase() === nextHash) return;
      try {
        if (push) {
          window.history.pushState(null, '', nextHash);
        } else {
          window.history.replaceState(null, '', nextHash);
        }
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
    };

    const scrollToState = (
      targetState: number,
      durationSec: number,
      options?: { pushHash?: boolean; focusHeading?: boolean }
    ) => {
      const clampedTarget = clamp(Math.round(targetState), 0, MAX_PROGRESS);
      const targetY = clampedTarget * stepPx;
      pendingTarget = clampedTarget;
      clearSettleTimer();
      ensureStageAssetsRef(clampedTarget);

      if (options?.pushHash) {
        syncUrlHashForState(clampedTarget, true);
      }

      if (prefersReducedMotion || !lenis || durationSec <= 0) {
        isSettling = false;
        pendingTarget = null;
        if (lenis) {
          lenis.scrollTo(targetY, { immediate: true });
        } else {
          window.scrollTo(0, targetY);
        }
        progress = clampedTarget;
        flightProgress = prefersReducedMotion
          ? progress >= 7.5
            ? 1
            : 0
          : computeScrollFlightProgress(progress);
        lastRenderedProgress = -1;
        last2DSettledPast8 = false;
        renderFrame(progress);
        const now = performance.now();
        commercialSyncRef.current?.(progress, now);
        stage3DSyncRef.current?.(progress, now);
        if (options?.focusHeading) {
          window.requestAnimationFrame(() => focusChapterHeading(clampedTarget));
        }
        return;
      }

      isSettling = true;
      lenis.scrollTo(targetY, {
        duration: durationSec,
        easing: cubicBezierEaseOut,
        onComplete: () => {
          isSettling = false;
          pendingTarget = null;
          inputMode = 'native';
          syncUrlHashForState(clampedTarget, false);
          if (options?.focusHeading) {
            focusChapterHeading(clampedTarget);
          }
        },
      });
    };

    jumpToStateRef.current = (targetState: number, syncHash = true) => {
      const dist = Math.abs(targetState - progress);
      scrollToState(targetState, computeKeyJumpDuration(dist), {
        pushHash: syncHash,
        focusHeading: true,
      });
    };

    const scheduleSettle = () => {
      clearSettleTimer();
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        if (isTouching) return;
        const currentY = lenis ? lenis.scroll : window.scrollY;
        const p = clamp(currentY / stepPx, 0, MAX_PROGRESS);
        const frac = p - Math.floor(p);
        if (frac < 0.002 || frac > 0.998) return;

        const target = computeSettleTarget(p, direction);
        const duration = computeSettleDuration(p, target);
        scrollToState(target, duration);
      }, EDITORIAL_SETTLE_DELAY_MS);
    };

    if (!prefersReducedMotion) {
      // Desktop: syncTouch off — original smooth wheel. Mobile: Lenis owns touch so
      // Android native fling cannot coast through 4+ chapters after finger-up.
      lenis = useMobileViewport
        ? new Lenis({
            lerp: 0.16,
            smoothWheel: true,
            syncTouch: true,
            syncTouchLerp: 0.14,
            touchMultiplier: 1,
            // No post-release inertia — touchend commits exactly ±1 section
            touchInertiaMultiplier: 0,
          })
        : new Lenis({
            lerp: EDITORIAL_LENIS_LERP,
            smoothWheel: true,
            syncTouch: false,
          });
      lenisRef.current = lenis;
    }

    const isTargetInsideScrollableStage = (
      target: EventTarget | null,
      deltaY = 0
    ): boolean => {
      if (!(target instanceof Element)) return false;
      const scroller = target.closest('.b3d-contact-scroll');
      if (!scroller) return false;
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      if (maxScroll <= 4) return false;
      if (deltaY > 0) return scroller.scrollTop < maxScroll - 2;
      if (deltaY < 0) return scroller.scrollTop > 2;
      return true;
    };

    const isFormControlTarget = (target: EventTarget | null): boolean =>
      target instanceof Element &&
      !!target.closest('input, textarea, select, [contenteditable="true"]');

    const onWheel = (e: WheelEvent) => {
      if (menuOpenRef.current) return;
      if (isTargetInsideScrollableStage(e.target, e.deltaY)) return;
      if (Math.abs(e.deltaY) > 0.1) {
        direction = e.deltaY > 0 ? 1 : -1;
      }
      inputMode = 'wheel';
      lastWheelTime = performance.now();
      isSettling = false;
      pendingTarget = null;
      scheduleSettle();
    };

    const isTouchOnChrome = (target: EventTarget | null) =>
      target instanceof Element &&
      !!target.closest(
        '.el-nav, .el-mobile-drawer, .el-mobile-backdrop, input, textarea, select, button'
      );

    const onTouchStart = (e: TouchEvent) => {
      if (menuOpenRef.current || isTouchOnChrome(e.target)) return;
      if (isTargetInsideScrollableStage(e.target, 0)) {
        const scroller =
          e.target instanceof Element
            ? e.target.closest('.b3d-contact-scroll')
            : null;
        if (scroller && scroller.scrollTop > 2) return;
      }
      // Desktop web: leave Lenis wheel path alone — touch one-section snap is mobile-only
      if (!useMobileViewport) {
        inputMode = 'native';
        isTouching = true;
        isSettling = false;
        pendingTarget = null;
        clearSettleTimer();
        return;
      }
      const y = e.touches[0]?.clientY ?? 0;
      const now = performance.now();
      inputMode = 'touch';
      isTouching = true;
      pendingTarget = null;
      clearSettleTimer();
      touchStartY = y;
      touchLastY = y;
      touchLastTime = now;
      touchVelocityY = 0;
      touchStartProgress = progress;
      // Let a new finger take over mid-snap without a hard freeze
      if (lenis && isSettling) {
        lenis.scrollTo(lenis.scroll, { immediate: true });
        isSettling = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!useMobileViewport) return;
      if (!isTouching || menuOpenRef.current || isTouchOnChrome(e.target)) return;
      const y = e.touches[0]?.clientY ?? touchLastY;
      const now = performance.now();
      const dt = now - touchLastTime;
      if (dt > 0) {
        // Positive velocity = finger moved up = content scrolls down = next section
        const instant = (touchLastY - y) / dt;
        touchVelocityY = touchVelocityY * 0.68 + instant * 0.32;
      }
      touchLastY = y;
      touchLastTime = now;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (menuOpenRef.current || isTouchOnChrome(e.target)) {
        isTouching = false;
        return;
      }
      if (!isTouching) return;
      isTouching = false;

      // Desktop web: legacy settle — do not run mobile short-swipe commit
      if (!useMobileViewport) {
        scheduleSettle();
        return;
      }

      inputMode = 'touch';

      const endY = e.changedTouches[0]?.clientY ?? touchLastY;
      const fingerDeltaY = touchStartY - endY;
      const now = performance.now();
      const dt = Math.max(1, now - touchLastTime);
      if (dt < 48) {
        touchVelocityY = touchVelocityY * 0.4 + ((touchLastY - endY) / dt) * 0.6;
      }

      const releaseY = lenis ? lenis.scroll : window.scrollY;
      const releaseProgress = clamp(releaseY / stepPx, 0, MAX_PROGRESS);
      const target = computeTouchSectionTarget(
        touchStartProgress,
        releaseProgress,
        fingerDeltaY,
        touchVelocityY
      );
      direction = target >= touchStartProgress ? 1 : -1;

      // Hard-stop any residual touch scroll, then ease exactly one chapter (or snap back)
      if (lenis) {
        lenis.scrollTo(releaseY, { immediate: true });
      } else {
        window.scrollTo(0, releaseY);
      }

      const duration = computeTouchSnapDuration(
        target - releaseProgress,
        touchVelocityY,
        stepPx
      );
      scrollToState(target, duration);
    };

    const onScroll = () => {
      if (menuOpenRef.current) return;
      const y = window.scrollY;
      const delta = y - lastScrollY;
      if (Math.abs(delta) > 0.25) {
        direction = delta > 0 ? 1 : -1;
        lastScrollY = y;
      }
      if (inputMode === 'wheel' && performance.now() - lastWheelTime > 1200) {
        inputMode = 'native';
      }
      // Desktop: settle only after wheel goes idle (native) — never fight Lenis coast mid-wheel.
      // Mobile touch commits on touchend, so this path stays desktop-safe.
      if (!isTouching && !isSettling && inputMode === 'native') {
        scheduleSettle();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (menuOpenRef.current || isFormControlTarget(e.target)) return;
      const key = e.key;
      if (
        key !== 'ArrowDown' &&
        key !== 'ArrowUp' &&
        key !== 'PageDown' &&
        key !== 'PageUp' &&
        key !== ' ' &&
        key !== 'Home' &&
        key !== 'End'
      ) {
        return;
      }
      e.preventDefault();
      const base = pendingTarget !== null ? pendingTarget : Math.round(progress);
      let target = base;
      if (key === 'ArrowDown' || key === 'PageDown' || key === ' ') {
        target = Math.min(MAX_PROGRESS, base + 1);
      } else if (key === 'ArrowUp' || key === 'PageUp') {
        target = Math.max(0, base - 1);
      } else if (key === 'Home') {
        target = 0;
      } else if (key === 'End') {
        target = MAX_PROGRESS;
      }

      const dist = Math.abs(target - progress);
      scrollToState(target, computeKeyJumpDuration(dist));
    };

    const onResize = () => {
      const savedProgress = progress;
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;
      if (menuOpenRef.current && newWidth > 820 && newWidth / Math.max(1, newHeight) >= 0.9) {
        setMenuOpen(false);
      }
      const widthChanged = newWidth !== lastWidth;
      if (widthChanged) {
        lastWidth = newWidth;
        stepPx = Math.max(320, newHeight);
      }
      useMobileViewport = isMobileScrollViewport(newWidth, newHeight);

      applyStaticGeometry();

      if (lenis) {
        lenis.resize();
      }

      if (widthChanged) {
        const newY = savedProgress * stepPx;
        if (lenis) {
          lenis.scrollTo(newY, { immediate: true });
        } else {
          window.scrollTo(0, newY);
        }
        lastScrollY = newY;
      }
      progress = savedProgress;
      lastRenderedProgress = -1;
      last2DSettledPast8 = false;
      renderFrame(progress);
      const now = performance.now();
      commercialSyncRef.current?.(progress, now);
      stage3DSyncRef.current?.(progress, now);
    };

    const canvasTargets = {
      dunes: dunesRef.current,
      flowerLeft: flLeftRef.current,
      flowerRight: flRightRef.current,
      funnel: funnelCanvasRef.current,
      heartsCanvas: heartsCanvasRef.current,
      filterAngleCanvases: filterAngleCanvasRefs.current,
      vitaminCanvases: vitaminCanvasRefs.current,
      dropCanvas: dropCanvasRef.current,
      bottleBody: bottleBodyCanvasRef.current,
      bottleCap: bottleCapCanvasRef.current,
      stage7Ground: stage7GroundRef.current,
    };

    let foliageLoaded = false;
    let purityLoaded = false;
    let bottlingLoaded = false;
    let chunk3DPrefetched = false;
    let warm3DTimer: number | undefined;
    let warm3DIdleId: number | undefined;

    const mount3DStage = () => {
      if (mounted3DRef.current) return;
      // Direct Contact hash entry skips WebGL entirely
      if (progressRef.current >= 10.65 && initialState >= 10.65) return;
      mounted3DRef.current = true;
      setMount3D(true);
    };

    const ensureStageAssetsRef = (targetP: number) => {
      // Stage 1..4 (Purity & Funnel): load once visitor starts scrolling past Stage 0
      if (!purityLoaded && targetP >= 0.35) {
        purityLoaded = true;
        void preloadPurityAssets(canvasTargets);
      }
      // Stage 5..7 (Bottling & Products + 2D still fallback + corner logo + WhatsApp FAB + 3D label photo)
      if (!bottlingLoaded && targetP >= 2.6) {
        bottlingLoaded = true;
        void preloadBottlingAndProductAssets(canvasTargets);
        if (!productsReadyRef.current) {
          productsReadyRef.current = true;
          setProductsReady(true);
        }
      }
      // Pre-fetch the 3D JS chunk quietly before mounting WebGL
      if (!chunk3DPrefetched && targetP >= 2.2 && targetP < 10.65) {
        chunk3DPrefetched = true;
        void preloadBottle3DModule().catch(() => {});
      }
      // Mount with bottling warm (≥2.6) — never on the Purity(3)→Bottling(5) 4.2 beat.
      // Contact deep-links (>=10.65) skip WebGL.
      if (
        !mounted3DRef.current &&
        targetP >= STAGE3D_SCROLL_MOUNT_PROGRESS &&
        targetP < 10.65
      ) {
        mount3DStage();
      }
      // Stage 11 (Contact & Clients): defer the 3 client PNGs until visitor nears Contact
      if (!clientsReadyRef.current && targetP >= 9.2) {
        clientsReadyRef.current = true;
        setClientsReady(true);
      }
    };

    // Products / Discover / Supply deep-link: prefetch label cache + chunk before mount
    if (initialState >= 7 && initialState < 10.65) {
      void preloadBottleLabelPhoto();
      chunk3DPrefetched = true;
      void preloadBottle3DModule().catch(() => {});
    }

    applyStaticGeometry();
    if (initialState > 0) {
      const startY = initialState * stepPx;
      window.scrollTo(0, startY);
      if (lenis) {
        lenis.scrollTo(startY, { immediate: true });
      }
      lastScrollY = startY;
      progress = initialState;
      progressRef.current = initialState;
      flightProgress = prefersReducedMotion
        ? progress >= 7.5
          ? 1
          : 0
        : computeScrollFlightProgress(progress);
      ensureStageAssetsRef(initialState);
    } else {
      window.scrollTo(0, 0);
    }
    lastRenderedProgress = -1;
    last2DSettledPast8 = false;
    renderFrame(progress);
    const bootNow = performance.now();
    commercialSyncRef.current?.(progress, bootNow);
    stage3DSyncRef.current?.(progress, bootNow);

    const onHashChange = () => {
      const stateFromHash = resolveStateFromHash(window.location.hash);
      if (stateFromHash === null) return;
      if (Math.abs(stateFromHash - progress) < 0.05) return;
      const dist = Math.abs(stateFromHash - progress);
      scrollToState(stateFromHash, computeKeyJumpDuration(dist), {
        pushHash: false,
        focusHeading: true,
      });
    };

    const tick = (now: number) => {
      if (lenis) {
        lenis.raf(now);
      }
      let scrollVal = lenis ? lenis.scroll : window.scrollY;
      // While finger is down on mobile, never travel more than ±1 chapter from swipe start
      if (isTouching && useMobileViewport) {
        const start = clamp(Math.round(touchStartProgress), 0, MAX_PROGRESS);
        const minY = Math.max(0, start - 1) * stepPx;
        const maxY = Math.min(MAX_PROGRESS, start + 1) * stepPx;
        if (scrollVal < minY || scrollVal > maxY) {
          scrollVal = clamp(scrollVal, minY, maxY);
          if (lenis) {
            lenis.scrollTo(scrollVal, { immediate: true });
          } else {
            window.scrollTo(0, scrollVal);
          }
        }
      }
      progress = clamp(scrollVal / stepPx, 0, MAX_PROGRESS);
      progressRef.current = progress;

      ensureStageAssetsRef(progress);

      // Logo is scrubbed by the same 7→8 scroll as the bottle — lands when bottle lands
      flightProgress = prefersReducedMotion
        ? progress >= 7.5
          ? 1
          : 0
        : computeScrollFlightProgress(progress);

      const progressDelta = Math.abs(progress - lastRenderedProgress);
      const flightDelta = Math.abs(flightProgress - lastRenderedFlight);
      const progressEps = useMobileViewport ? 2e-4 : 1e-5;
      const moved = progressDelta > progressEps || flightDelta > progressEps;
      if (moved) {
        lastRenderedProgress = progress;
        lastRenderedFlight = flightProgress;
        renderFrame(progress);
      }
      // Commercial chapters ALWAYS sync independently of WebGL
      if (!useMobileViewport || moved || progress >= 6.8) {
        commercialSyncRef.current?.(progress, now);
      }
      // 3D WebGL bottle syncs only when mounted and inside Stages 7..10
      if (mounted3DRef.current && (!useMobileViewport || moved || progress >= 7)) {
        stage3DSyncRef.current?.(progress, now);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('hashchange', onHashChange);

    let revealed = false;
    let holdTimer: number | undefined;
    let foliageTimer: number | undefined;
    let idleWarmTimer: number | undefined;
    let idleWarmCallbackId: number | undefined;
    const preloadStartedAt = performance.now();

    const loadStage0FoliageOnce = () => {
      if (foliageLoaded) return;
      foliageLoaded = true;
      void preloadStage0Foliage(canvasTargets);
    };

    // Quietly pre-warm Purity, Bottling/Products, label photo, and the 3D JS chunk during idle time
    // after initial reveal so scrolling through chapters never triggers a mid-scroll decode/download spike.
    const scheduleIdleWarmup = () => {
      if (initialState >= 10.65) return;
      const runWarmup = () => {
        if (!purityLoaded) {
          purityLoaded = true;
          void preloadPurityAssets(canvasTargets);
        }
        if (!bottlingLoaded) {
          bottlingLoaded = true;
          void preloadBottlingAndProductAssets(canvasTargets);
          if (!productsReadyRef.current) {
            productsReadyRef.current = true;
            setProductsReady(true);
          }
        }
        if (!chunk3DPrefetched) {
          chunk3DPrefetched = true;
          void preloadBottle3DModule().catch(() => {});
        }
      };
      idleWarmTimer = window.setTimeout(() => {
        const ric = (
          window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback;
        if (typeof ric === 'function') {
          idleWarmCallbackId = ric(runWarmup, { timeout: 2200 });
        } else {
          runWarmup();
        }
      }, 650);

      // Idle-mount WebGL after Stage 0 so Origin→Purity→Bottling never compiles mid-morph
      if (initialState < 10.65) {
        warm3DTimer = window.setTimeout(() => {
          const requestIdle = (
            window as Window & {
              requestIdleCallback?: (
                cb: () => void,
                opts?: { timeout: number }
              ) => number;
            }
          ).requestIdleCallback;
          if (typeof requestIdle === 'function') {
            warm3DIdleId = requestIdle(() => mount3DStage(), { timeout: 1800 });
          } else {
            mount3DStage();
          }
        }, STAGE3D_IDLE_MOUNT_MS);
      }
    };

    const reveal = () => {
      if (revealed) return;
      revealed = true;
      applyStaticGeometry();
      renderFrame(progress);
      const now = performance.now();
      commercialSyncRef.current?.(progress, now);
      stage3DSyncRef.current?.(progress, now);
      setIsReady(true);
      // Load Stage 0 foliage immediately after reveal, then idle-warm downstream assets
      foliageTimer = window.setTimeout(loadStage0FoliageOnce, 80);
      scheduleIdleWarmup();
    };

    const revealAfterMinHold = () => {
      if (initialState > 0) {
        reveal();
        return;
      }
      const elapsed = performance.now() - preloadStartedAt;
      const remaining = Math.max(0, PRELOADER_MIN_HOLD_MS - elapsed);
      if (remaining === 0) {
        reveal();
        return;
      }
      holdTimer = window.setTimeout(reveal, remaining);
    };

    const failsafeTimer = window.setTimeout(reveal, PRELOADER_FAILSAFE_MS);

    if (initialState >= 7) {
      // Direct hash entry to Products / Discover / Supply / Contact: reveal immediately without waiting on hero field
      window.clearTimeout(failsafeTimer);
      reveal();
    } else {
      void preloadStage0Overlays(canvasTargets);
      const stage0HeroReady = preloadStage0Hero(canvasTargets).catch(() => {});
      stage0HeroReady.then(() => {
        window.clearTimeout(failsafeTimer);
        revealAfterMinHold();
      });
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(failsafeTimer);
      if (holdTimer !== undefined) window.clearTimeout(holdTimer);
      if (foliageTimer !== undefined) window.clearTimeout(foliageTimer);
      if (idleWarmTimer !== undefined) window.clearTimeout(idleWarmTimer);
      if (idleWarmCallbackId !== undefined) {
        const cancelRic = (
          window as Window & { cancelIdleCallback?: (id: number) => void }
        ).cancelIdleCallback;
        cancelRic?.(idleWarmCallbackId);
      }
      if (warm3DTimer !== undefined) window.clearTimeout(warm3DTimer);
      if (
        warm3DIdleId !== undefined &&
        typeof window.cancelIdleCallback === 'function'
      ) {
        window.cancelIdleCallback(warm3DIdleId);
      }
      clearSettleTimer();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('hashchange', onHashChange);
      if (lenis) {
        lenis.destroy();
        lenisRef.current = null;
      }
    };
  }, []);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetState: number,
    hash?: string
  ) => {
    e.preventDefault();
    if (menuOpenRef.current) {
      menuOpenRef.current = false;
      setMenuOpen(false);
      lenisRef.current?.start();
    }
    if (hash) {
      try {
        if (window.location.hash.toLowerCase() !== hash) {
          window.history.pushState(null, '', hash);
        }
      } catch {
        // Ignore history restrictions
      }
    }
    jumpToStateRef.current(targetState, !hash);
  };

  return (
    <div className={isReady ? 'is-ready' : undefined}>
      {/* Keyboard Skip Link straight to Supply & Contact */}
      <a
        href="#contact"
        className="el-skip-link"
        onClick={(e) => handleNavClick(e, 11, '#contact')}
      >
        Skip to Contact &amp; Enquiry
      </a>

      {/* Minimal Dharti brand mark preloader until Stage 0 hero assets paint */}
      <div
        id="stagePreloader"
        role="status"
        aria-label="Loading Dharti"
        aria-hidden={isReady ? 'true' : 'false'}
      >
        <img
          src={DHARTI_ASSETS.logoColor}
          alt="Dharti"
          decoding="async"
        />
      </div>

      {/* Document Scroll Length Track */}
      <div id="track" ref={trackRef} aria-hidden="true" />

      {/* Fixed chapter nav — desktop horizontal links + mobile chapter indicator & hamburger trigger */}
      <nav
        className={`el-nav${menuOpen ? ' is-menu-open' : ''}`}
        ref={navRef}
        aria-label="Primary"
      >
        <ul className="el-nav-links" ref={navLinksRef}>
          {NAV_LINKS.map((item, index) => (
            <li key={item.label}>
              <a
                href={item.hash}
                ref={(node) => {
                  navLinkRefs.current[index] = node;
                }}
                onClick={(e) => handleNavClick(e, item.targetState, item.hash)}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="el-mobile-bar">
          <span
            className="el-mobile-chapter"
            ref={mobileChapterRef}
            aria-live="polite"
          >
            {NAV_LINKS[0].label}
          </span>
          <button
            type="button"
            className={`el-hamburger${menuOpen ? ' is-open' : ''}`}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="mobileMenuDrawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="el-hamburger-lines" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile slide-over navigation drawer */}
      <div
        className={`el-mobile-backdrop${menuOpen ? ' is-open' : ''}`}
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
      />
      <aside
        id="mobileMenuDrawer"
        className={`el-mobile-drawer${menuOpen ? ' is-open' : ''}`}
        aria-label="Mobile navigation"
        aria-hidden={!menuOpen}
      >
        <div className="el-drawer-head">
          <a
            href="#top"
            className="el-drawer-brand"
            aria-label="Dharti, return to top"
            tabIndex={menuOpen ? 0 : -1}
            onClick={(e) => handleNavClick(e, 0, '#top')}
          >
            <img src={DHARTI_ASSETS.logoColor} alt="Dharti" />
          </a>
        </div>

        <nav className="el-drawer-nav" aria-label="Chapters">
          <ul className="el-drawer-list">
            {NAV_LINKS.map((item, index) => (
              <li key={item.label}>
                <a
                  href={item.hash}
                  className="el-drawer-link"
                  tabIndex={menuOpen ? 0 : -1}
                  ref={(node) => {
                    drawerLinkRefs.current[index] = node;
                  }}
                  onClick={(e) => handleNavClick(e, item.targetState, item.hash)}
                >
                  <span className="el-drawer-label">{item.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="el-drawer-foot">
          <p className="el-drawer-meta">Dharti Industries · Gondal, Gujarat</p>
          <div className="el-drawer-actions">
            <a
              href={WHATSAPP_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="el-drawer-cta el-drawer-cta-primary"
              tabIndex={menuOpen ? 0 : -1}
            >
              WhatsApp
            </a>
            <a
              href={PLANT_PHONE_HREF}
              className="el-drawer-cta el-drawer-cta-outline"
              tabIndex={menuOpen ? 0 : -1}
            >
              Call Plant
            </a>
          </div>
        </div>
      </aside>

      {/* Single Dharti Brand Logo: centered at Stage 7, scroll-synced flight to corner on 7→8 */}
      <a
        id="flyingLogo"
        ref={flyingLogoRef}
        href="#top"
        aria-label="Dharti, return to top"
        aria-hidden="true"
        tabIndex={-1}
        onClick={(e) => handleNavClick(e, 0, '#top')}
      >
        {productsReady ? (
          <img
            className="flying-logo-color"
            src={DHARTI_ASSETS.logoColor}
            alt="Dharti"
          />
        ) : null}
      </a>

      {/* WhatsApp chat FAB — visible from Stage 7 (Products) through Stage 10, hidden over Contact */}
      <a
        id="whatsappFab"
        ref={whatsappFabRef}
        href={WHATSAPP_HREF}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Dharti on WhatsApp"
        aria-hidden="true"
      >
        {productsReady ? (
          <img
            src={DHARTI_ASSETS.whatsappFab}
            alt=""
            width={56}
            height={56}
            decoding="async"
          />
        ) : null}
      </a>

      {/* Fixed Full-Viewport Editorial Stage */}
      <main id="stage" ref={stageRef} data-progress="0.000" data-state="0">
        {/* Background Colour Fields */}
        <div id="bgSky" className="el-bg" aria-hidden="true" />
        <div id="bgField" className="el-bg" ref={bgFieldRef} aria-hidden="true" />
        <div id="bgProd" className="el-bg" ref={bgProdRef} aria-hidden="true" />
        <div id="bgStage7" className="el-bg" ref={bgStage7Ref} aria-hidden="true" />

        {/* z 3: Typography & Brand Subtitle */}
        <h1
          id="headline"
          className="el-layer"
          ref={headlineRef}
          tabIndex={-1}
          data-chapter-heading="0"
        >
          <span className="hl-inner">
            <span className="hl-line">Bhumi</span>
            <span className="hl-line hl-line-product">Groundnut Oil</span>
          </span>
        </h1>

        <div id="blends" className="el-layer" ref={blendsRef} aria-hidden="true">
          PURE
        </div>

        <div id="markSub" className="el-layer" ref={markSubRef} aria-hidden="true">
          BHUMI · MICRO-FILTERED GROUNDNUT OIL · VITAMIN A &amp; D
        </div>

        {/* z 4: Keyed Sunlit Red-Earth Peanut Field */}
        <canvas
          id="dunes"
          ref={dunesRef}
          aria-hidden="true"
          data-testid="dunes-canvas"
        />

        {/* z 5: Raw Gujarat Kernels + Raw Peeled Hearts + Three Luminous Vitamin Pearls */}
        <div
          id="i_kernels"
          className="el-layer el-item"
          style={{ zIndex: 5 }}
          ref={(node) => {
            itemRefs.current.i_kernels = node;
          }}
          aria-hidden="true"
        >
          <img
            src={DHARTI_ASSETS.seedPng}
            alt=""
            decoding="async"
          />
        </div>

        <div
          id="i_hearts"
          className="el-layer el-item"
          style={{ zIndex: 5 }}
          ref={(node) => {
            itemRefs.current.i_hearts = node;
          }}
          aria-hidden="true"
        >
          <canvas ref={heartsCanvasRef} />
        </div>

        {VITAMIN_ELEMENTS.map((id) => (
          <div
            key={id}
            id={id}
            className="el-layer el-item"
            style={{ zIndex: 5 }}
            ref={(node) => {
              itemRefs.current[id] = node;
            }}
            aria-hidden="true"
          >
            <canvas
              ref={(canvas) => {
                vitaminCanvasRefs.current[id] = canvas;
              }}
            />
          </div>
        ))}

        {/* z 8: Multi-Angle Stainless Micro-Filter Disc (tilts into horizontal spout attachment) */}
        <div
          id="i_filter"
          className="el-layer el-item"
          ref={(node) => {
            itemRefs.current.i_filter = node;
          }}
          aria-hidden="true"
        >
          {FILTER_ANGLE_INDICES.map((idx) => (
            <canvas
              key={idx}
              className="el-filter-frame"
              data-testid={`filter-angle-${idx}`}
              style={{ opacity: idx === 0 ? 1 : 0 }}
              ref={(canvas) => {
                filterAngleCanvasRefs.current[idx] = canvas;
              }}
            />
          ))}
        </div>

        {/* z 5: Six Editorial Labels */}
        {ELEMENT_LABELS.map(({ id, text }) => (
          <div
            key={id}
            id={id}
            className="el-layer el-label"
            ref={(node) => {
              labelRefs.current[id] = node;
            }}
          >
            {text}
          </div>
        ))}

        {/* z 6: Luminous Golden Vitamin A & D Oil Drop */}
        <div
          id="drop"
          className="el-layer el-item"
          ref={(node) => {
            itemRefs.current.drop = node;
          }}
          aria-hidden="true"
        >
          <canvas ref={dropCanvasRef} data-testid="drop-canvas" />
        </div>

        {/* z 7: Keyed Transparent Glass Lab Funnel */}
        <div id="funnel" className="el-layer" ref={funnelWrapRef} aria-hidden="true">
          <canvas ref={funnelCanvasRef} data-testid="funnel-canvas" />
        </div>

        {/* z 8: Photorealistic Option A Carved Travertine Plinths & Sunlit Floor (State 7) */}
        <canvas
          id="stage7Ground"
          ref={stage7GroundRef}
          aria-hidden="true"
          data-testid="stage7-ground-canvas"
        />

        {/* z 9: Side Products — 5L Jar (left) & 15L Tin (right) */}
        <div
          id="prod_l"
          className="el-layer el-item"
          ref={(node) => {
            itemRefs.current.prod_l = node;
          }}
          aria-hidden="true"
        >
          {productsReady ? (
            <img
              src={DHARTI_ASSETS.jar5L}
              alt="Bhumi 5 Litre Groundnut Oil Jar"
            />
          ) : null}
        </div>
        <div
          id="prod_r"
          className="el-layer el-item"
          ref={(node) => {
            itemRefs.current.prod_r = node;
          }}
          aria-hidden="true"
        >
          {productsReady ? (
            <img
              src={DHARTI_ASSETS.tin15L}
              alt="Bhumi 15 Litre Groundnut Oil Tin"
            />
          ) : null}
        </div>

        {/* z 11: Center 1L Bhumi Bottle (open body) + Dropping Yellow Screw Cap */}
        <div
          id="prod_m"
          className="el-layer el-item"
          ref={(node) => {
            itemRefs.current.prod_m = node;
          }}
          aria-hidden="true"
        >
          <canvas ref={bottleBodyCanvasRef} data-testid="bottle-body-canvas" />
        </div>
        <div
          id="cap_m"
          className="el-layer el-item"
          ref={(node) => {
            itemRefs.current.cap_m = node;
          }}
          aria-hidden="true"
        >
          <canvas ref={bottleCapCanvasRef} data-testid="bottle-cap-canvas" />
        </div>

        {/* z 12: Quiet Plinth SKU Captions (State 7) */}
        {SKU_LABELS.map(({ id, text }) => (
          <div
            key={id}
            id={id}
            className="el-layer el-sku-label"
            ref={(node) => {
              skuLabelRefs.current[id] = node;
            }}
          >
            {text}
          </div>
        ))}

        {/* z 12: Keyed Peanut Plant & Pods Foliage Corners */}
        <canvas
          id="fl_l"
          className="el-layer"
          ref={flLeftRef}
          aria-hidden="true"
          data-testid="flower-left-canvas"
        />
        <canvas
          id="fl_r"
          className="el-layer"
          ref={flRightRef}
          aria-hidden="true"
          data-testid="flower-right-canvas"
        />

        {/* z 14: Quiet buyer shortcuts on Hero (Stage 0) and Products plinth gallery (Stage 7) */}
        <a
          ref={heroShortcutRef}
          href="#products"
          className="el-stage-shortcut el-stage-shortcut-hero"
          onClick={(e) => handleNavClick(e, 7, '#products')}
        >
          View packs
          <span aria-hidden="true">→</span>
        </a>
        <a
          ref={productsShortcutRef}
          href="#supply"
          className="el-stage-shortcut el-stage-shortcut-products"
          aria-hidden="true"
          tabIndex={-1}
          onClick={(e) => handleNavClick(e, 9, '#supply')}
        >
          See sizes &amp; supply
          <span aria-hidden="true">→</span>
        </a>

        {/* z 21..29: Stages 8–11 Commercial Chapters (Discover, Supply, House of Bhumi, Contact & Clients) — Always mounted, zero WebGL dependency */}
        <CommercialShowcaseStage
          syncRef={commercialSyncRef}
          webglReadyRef={webglReadyRef}
          loadClients={clientsReady}
          loadBottleStill={productsReady}
          onJumpToState={(targetState) => jumpToStateRef.current(targetState, true)}
        />

        {/* z 26: Optional WebGL 3D Bottle Layer (lazy-loaded on scroll for Stages 8–10 only) */}
        {mount3D ? (
          <Suspense fallback={null}>
            <Bottle3DStage
              progressRef={progressRef}
              syncRef={stage3DSyncRef}
              webglReadyRef={webglReadyRef}
            />
          </Suspense>
        ) : null}
      </main>
    </div>
  );
}
