import { useEffect, useRef } from 'react';
import {
  BOTTLE_BODY_CROP,
  BOTTLE_CAP_CROP,
  BOTTLE_CAP_WIDTH_RATIO,
  BOTTLE_NECK_COLLAR_Y_RATIO,
  DHARTI_ASSETS,
} from '../emberleaf/assets';
import {
  PLANT_PHONE_HREF,
  WHATSAPP_PHONE,
} from '../emberleaf/enquiry';
import {
  computeBottle3DPose,
  computeBottleHandoff,
  computeCobaltBackdropOpacity,
  computeCobaltGlow,
  computeShowcaseSections,
  readLive2DBottlePose,
  type Bottle3DPose,
} from '../emberleaf/showcase3d';
import ClientsBand from './ClientsBand';
import ContactClientsStage from './ContactClientsStage';

interface CommercialShowcaseStageProps {
  syncRef: React.MutableRefObject<((progress: number, now: number) => void) | null>;
  webglReadyRef: React.MutableRefObject<boolean>;
  loadClients: boolean;
  loadBottleStill: boolean;
  onJumpToState: (targetState: number) => void;
}

const MARQUEE_PHRASE = 'pure Gujarat groundnut oil · Bhumi · ';
const MARQUEE_REPEATS = 5;

const WHATSAPP_ENQUIRE_HREF = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(
  'Hi Dharti, I would like to know more about Bhumi groundnut oil.'
)}`;

const WHATSAPP_SUPPLY_HREF = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(
  'Hi Dharti, I would like to enquire about Bhumi groundnut oil supply.\nPack size (1 L PET bottle / 5 L or 15 L jerry can / 15 L or 15 kg tin): \nQuantity: \nCity: '
)}`;

const PLANT_MAPS_HREF =
  'https://www.google.com/maps/search/?api=1&query=Dharti+Industries+NH-8-B+Opp+New+Market+Yard+Gondal+Gujarat';

const BODY_ASPECT = BOTTLE_BODY_CROP.h / BOTTLE_BODY_CROP.w;
const CAP_ASPECT = BOTTLE_CAP_CROP.h / BOTTLE_CAP_CROP.w;
const CAP_OVERHANG_RATIO =
  BOTTLE_CAP_WIDTH_RATIO * CAP_ASPECT - BODY_ASPECT * BOTTLE_NECK_COLLAR_Y_RATIO;
const TOTAL_STILL_ASPECT = BODY_ASPECT + Math.max(0, CAP_OVERHANG_RATIO);

/**
 * Decoupled commercial showcase (Stages 8–11: Discover, Supply, House of Bhumi, Contact & Clients).
 * Renders purely in semantic HTML/CSS/SVG with zero WebGL dependency — so commercial content,
 * links, client logos, and the enquiry form remain 100% visible and interactive even when
 * WebGL is blocked, unavailable, still loading, or loses context.
 */
export default function CommercialShowcaseStage({
  syncRef,
  webglReadyRef,
  loadClients,
  loadBottleStill,
  onJumpToState,
}: CommercialShowcaseStageProps) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const behindLayerRef = useRef<HTMLDivElement | null>(null);
  const waveWrapRef = useRef<HTMLDivElement | null>(null);
  const waveTextPathRef = useRef<SVGTextPathElement | null>(null);
  const waveTextRef = useRef<SVGTextElement | null>(null);
  const fallbackBottleRef = useRef<HTMLDivElement | null>(null);

  const s9Ref = useRef<HTMLElement | null>(null);
  const s10Ref = useRef<HTMLElement | null>(null);
  const s11Ref = useRef<HTMLElement | null>(null);
  const s12Ref = useRef<HTMLElement | null>(null);

  // Portrait: slice (uniform scale, crop Y) so marquee glyphs stay square.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px), (max-aspect-ratio: 4/5)');
    const syncRibbonAspect = () => {
      const root = behindLayerRef.current;
      if (!root) return;
      const mode = mq.matches ? 'xMidYMid slice' : 'none';
      root.querySelectorAll('svg.b3d-wave-svg').forEach((svg) => {
        if (svg.getAttribute('preserveAspectRatio') !== mode) {
          svg.setAttribute('preserveAspectRatio', mode);
        }
      });
    };
    syncRibbonAspect();
    mq.addEventListener('change', syncRibbonAspect);
    window.addEventListener('resize', syncRibbonAspect);
    return () => {
      mq.removeEventListener('change', syncRibbonAspect);
      window.removeEventListener('resize', syncRibbonAspect);
    };
  }, []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let vw = Math.max(1, window.innerWidth);
    let vh = Math.max(1, window.innerHeight);
    let isPort = vw <= 820 || vw / vh <= 0.8;
    let lockPose: Bottle3DPose | null = null;
    let lastDomProgress = -1;
    let lastWebglReady: boolean | null = null;
    let lastDormantMode: 'deep' | 'prewarm' | 'active' | null = null;

    let lastS9Interactive: boolean | null = null;
    let lastS10Interactive: boolean | null = null;
    let lastS11Interactive: boolean | null = null;
    let lastS12Interactive: boolean | null = null;

    let marqueeOffset = 0;
    let phraseLen = 780;
    let lastDomNow = performance.now();
    let lastWrittenWaveOffset = Number.POSITIVE_INFINITY;

    const measureMarqueePhrase = () => {
      const textEl = waveTextRef.current;
      if (textEl) {
        try {
          const total = textEl.getComputedTextLength();
          if (total > 100) {
            phraseLen = total / MARQUEE_REPEATS;
          }
        } catch {
          // Keep default phrase length
        }
      }
    };
    if (document.fonts) {
      document.fonts.ready.then(measureMarqueePhrase).catch(() => {});
    }
    measureMarqueePhrase();

    const onResize = () => {
      vw = Math.max(1, window.innerWidth);
      vh = Math.max(1, window.innerHeight);
      isPort = vw <= 820 || vw / vh <= 0.8;
      lockPose = null;
      lastDomProgress = -1;
    };
    window.addEventListener('resize', onResize);

    for (const el of [s9Ref.current, s10Ref.current, s11Ref.current, s12Ref.current]) {
      if (el && !el.hasAttribute('aria-hidden')) {
        el.setAttribute('aria-hidden', 'true');
      }
    }

    const applyOverlaySection = (
      el: HTMLElement | null,
      vis: { opacity: number; translateYVh: number; interactive: boolean },
      prevInteractive: boolean | null
    ): boolean => {
      if (!el) return prevInteractive ?? false;
      const isVisible = vis.opacity > 0.002;
      el.style.visibility = isVisible ? 'visible' : 'hidden';
      if (isVisible) {
        const yPx = vis.translateYVh * 0.01 * vh;
        el.style.opacity = vis.opacity.toFixed(4);
        el.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0)`;
      } else {
        el.style.opacity = '0';
      }
      if (prevInteractive !== vis.interactive) {
        el.style.pointerEvents = vis.interactive ? 'auto' : 'none';
        el.setAttribute('aria-hidden', vis.interactive ? 'false' : 'true');
      }
      return vis.interactive;
    };

    const syncCommercialFrame = (p: number, now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastDomNow) / 1000));
      lastDomNow = now;

      if (p <= 7) {
        const targetMode: 'deep' | 'prewarm' = p >= 6 ? 'prewarm' : 'deep';
        if (lastDormantMode !== targetMode) {
          lastDormantMode = targetMode;
          lastDomProgress = -1;
          const decorVis = targetMode === 'prewarm' ? 'visible' : 'hidden';
          if (backdropRef.current) {
            backdropRef.current.style.opacity = '0';
            backdropRef.current.style.visibility = decorVis;
          }
          if (behindLayerRef.current) {
            behindLayerRef.current.style.visibility = decorVis;
          }
          if (waveWrapRef.current) {
            waveWrapRef.current.style.opacity = '0';
            waveWrapRef.current.style.visibility = decorVis;
          }
          if (fallbackBottleRef.current) {
            fallbackBottleRef.current.style.opacity = '0';
            fallbackBottleRef.current.style.visibility = 'hidden';
          }
          lastS9Interactive = applyOverlaySection(
            s9Ref.current,
            { opacity: 0, translateYVh: 100, interactive: false },
            lastS9Interactive
          );
          lastS10Interactive = applyOverlaySection(
            s10Ref.current,
            { opacity: 0, translateYVh: 200, interactive: false },
            lastS10Interactive
          );
          lastS11Interactive = applyOverlaySection(
            s11Ref.current,
            { opacity: 0, translateYVh: 300, interactive: false },
            lastS11Interactive
          );
          lastS12Interactive = applyOverlaySection(
            s12Ref.current,
            { opacity: 0, translateYVh: 400, interactive: false },
            lastS12Interactive
          );
        }
        return;
      }

      lastDormantMode = 'active';
      const handoff = computeBottleHandoff(p);
      const sections = computeShowcaseSections(p, { vw, vh });
      const webglReady = webglReadyRef.current;
      const progressChanged =
        Math.abs(p - lastDomProgress) > 1e-5 || lastWebglReady !== webglReady;

      if (progressChanged) {
        lastDomProgress = p;
        lastWebglReady = webglReady;

        const bgOpacity = computeCobaltBackdropOpacity(p);
        const glow = computeCobaltGlow(p);

        if (backdropRef.current) {
          backdropRef.current.style.visibility = 'visible';
          backdropRef.current.style.opacity = bgOpacity.toFixed(4);
        }
        if (glowRef.current && bgOpacity > 0.002) {
          const dxPct = glow.cxPct - 50;
          const dyPct = glow.cyPct - 50;
          const sx = glow.wPct / 46;
          const sy = glow.hPct / 62;
          glowRef.current.style.transform = `translate3d(${dxPct.toFixed(2)}%, ${dyPct.toFixed(2)}%, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
        }

        if (behindLayerRef.current) {
          behindLayerRef.current.style.visibility = 'visible';
        }
        if (waveWrapRef.current) {
          const waveVis = sections.waveOpacity > 0.002;
          waveWrapRef.current.style.visibility = waveVis ? 'visible' : 'hidden';
          waveWrapRef.current.style.opacity = sections.waveOpacity.toFixed(4);
          const parked =
            waveVis &&
            sections.waveTranslateYVh <= sections.waveParkTranslateYVh + 0.35;
          waveWrapRef.current.dataset.parked = parked ? 'true' : 'false';
          if (waveVis) {
            const yPx = sections.waveTranslateYVh * 0.01 * vh;
            waveWrapRef.current.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0)`;
          }
        }

        // 2D pack still fallback: visible whenever WebGL is unavailable, blocked, loading, or lost context
        if (fallbackBottleRef.current) {
          const showFallback = !webglReady && handoff.active3D && handoff.opacity3D > 0.002;
          if (showFallback) {
            if (!lockPose && p <= 7.08) {
              lockPose = readLive2DBottlePose(vw, vh) ?? lockPose;
            }
            const pose = computeBottle3DPose(p, isPort, lockPose);
            const hPx = pose.h * vh;
            const wPx = hPx / TOTAL_STILL_ASPECT;
            const cxPx = pose.x * vw;
            const cyPx = pose.y * vh;
            // Stay underneath the opaque 2D Stage 7 bottle during underlay so there is never a double-exposure seam
            fallbackBottleRef.current.style.zIndex = handoff.underlay ? '10' : '25';
            fallbackBottleRef.current.style.visibility = 'visible';
            fallbackBottleRef.current.style.opacity = handoff.opacity3D.toFixed(4);
            fallbackBottleRef.current.style.width = `${wPx.toFixed(1)}px`;
            fallbackBottleRef.current.style.height = `${hPx.toFixed(1)}px`;
            fallbackBottleRef.current.style.transform = `translate3d(${(cxPx - wPx / 2).toFixed(2)}px, ${(cyPx - hPx / 2).toFixed(2)}px, 0) rotate(${pose.rollDeg.toFixed(2)}deg)`;
          } else {
            fallbackBottleRef.current.style.opacity = '0';
            fallbackBottleRef.current.style.visibility = 'hidden';
          }
        }

        lastS9Interactive = applyOverlaySection(s9Ref.current, sections.s9, lastS9Interactive);
        lastS10Interactive = applyOverlaySection(s10Ref.current, sections.s10, lastS10Interactive);
        lastS11Interactive = applyOverlaySection(s11Ref.current, sections.s11, lastS11Interactive);
        lastS12Interactive = applyOverlaySection(s12Ref.current, sections.s12, lastS12Interactive);
      }

      const waveOnScreen = sections.waveOpacity > 0.01 && p >= 7.5;
      if (!prefersReducedMotion && waveOnScreen) {
        marqueeOffset -= 64 * dt;
        if (marqueeOffset <= -phraseLen) {
          marqueeOffset += phraseLen;
        }
        const snappedPx = Math.round(marqueeOffset);
        // Pace SVG <textPath> DOM attribute writes to >= 2px steps (~30Hz) to avoid 60Hz CPU SVG relayout jitter
        if (
          waveTextPathRef.current &&
          Math.abs(snappedPx - lastWrittenWaveOffset) >= 2
        ) {
          lastWrittenWaveOffset = snappedPx;
          waveTextPathRef.current.setAttribute('startOffset', `${snappedPx}px`);
        }
      }
    };

    syncRef.current = syncCommercialFrame;

    return () => {
      if (syncRef.current === syncCommercialFrame) {
        syncRef.current = null;
      }
      window.removeEventListener('resize', onResize);
    };
  }, [syncRef, webglReadyRef]);

  const marqueeText = MARQUEE_PHRASE.repeat(MARQUEE_REPEATS);

  return (
    <>
      {/* z 21: Warm Dharti Sunlit Stage Backdrop (Independent of WebGL) */}
      <div
        id="b3dBackdrop"
        ref={backdropRef}
        className="b3d-backdrop"
        aria-hidden="true"
      >
        <div className="b3d-vignette" />
        <div className="b3d-glow" ref={glowRef} />
      </div>

      {/* z 23: Behind-Bottle Architectural SVG Wave (Independent of WebGL) */}
      <div className="b3d-behind-layer" ref={behindLayerRef} aria-hidden="true">
        <div className="b3d-wave-wrap" ref={waveWrapRef}>
          <svg
            viewBox="0 0 1440 300"
            className="b3d-wave-svg b3d-wave-bg"
            preserveAspectRatio="none"
          >
            <path
              d="M-80 155 C 140 65, 330 45, 560 115 S 980 250, 1180 175 S 1420 45, 1540 85"
              fill="none"
              stroke="#FFF9F0"
              strokeWidth="126"
              strokeLinecap="round"
            />
          </svg>
          <svg
            viewBox="0 0 1440 300"
            className="b3d-wave-svg b3d-wave-fg"
            preserveAspectRatio="none"
          >
            <defs>
              <path
                id="bhumiWavePath"
                d="M-80 155 C 140 65, 330 45, 560 115 S 980 250, 1180 175 S 1420 45, 1540 85"
              />
            </defs>
            <text
              ref={waveTextRef}
              dy="25"
              className="b3d-ribbon-text"
              fill="#1A408E"
            >
              <textPath
                ref={waveTextPathRef}
                href="#bhumiWavePath"
                startOffset="0px"
              >
                {marqueeText}
              </textPath>
            </text>
          </svg>
        </div>
      </div>

      {/* z 25: Graceful 2D Bottle Pack Still Fallback (used when WebGL is blocked, loading, or loses context) */}
      <div
        ref={fallbackBottleRef}
        className="b3d-fallback-bottle"
        aria-hidden="true"
      >
        {loadBottleStill ? (
          <>
            <img
              src={DHARTI_ASSETS.bottleCap}
              alt=""
              className="b3d-fallback-cap"
              loading="eager"
              decoding="sync"
            />
            <img
              src={DHARTI_ASSETS.bottle1LCapless}
              alt=""
              className="b3d-fallback-body"
              loading="eager"
              decoding="sync"
            />
          </>
        ) : null}
      </div>

      {/* z 28: Stage 8 — Discover */}
      <section
        id="discover"
        ref={s9Ref}
        className="b3d-overlay b3d-s9"
        aria-label="Bhumi groundnut oil by Dharti Industries"
      >
        <div className="b3d-copy-block b3d-copy-left">
          <div className="b3d-kicker">Bhumi · Dharti Industries · Gondal</div>
          <h2
            className="b3d-copy-title"
            tabIndex={-1}
            data-chapter-heading="8"
          >
            Gujarat&apos;s groundnut oil.
            <br />
            Micro-filtered.
          </h2>
          <div
            className="b3d-spec-row"
            aria-label="Bhumi brand credentials"
          >
            <div className="b3d-spec">
              <span className="b3d-spec-val">A &amp; D</span>
              <span className="b3d-spec-label">Vitamins Added</span>
            </div>
            <div className="b3d-spec-divider" aria-hidden="true" />
            <div className="b3d-spec">
              <span className="b3d-spec-val">Automatic</span>
              <span className="b3d-spec-label">Gondal Plant</span>
            </div>
            <div className="b3d-spec-divider" aria-hidden="true" />
            <div className="b3d-spec">
              <span className="b3d-spec-val">Since 2000</span>
              <span className="b3d-spec-label">Dharti Industries</span>
            </div>
          </div>
          <p className="b3d-copy-body">
            Made by Dharti Industries on a fully automatic plant in Gondal,
            supplying clean, consistent groundnut oil across Gujarat.
          </p>
          <div className="b3d-finale-actions">
            <a
              className="b3d-copy-btn b3d-cta"
              href={WHATSAPP_ENQUIRE_HREF}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M20 2H4C2.9 2 2 2.9 2 4v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"
                />
              </svg>
              Enquire on WhatsApp
            </a>
            <a
              className="b3d-copy-btn-outline b3d-cta"
              href="#supply"
              onClick={(e) => {
                e.preventDefault();
                onJumpToState(9);
              }}
            >
              Sizes &amp; Supply
            </a>
          </div>
          <ClientsBand loadClients={loadClients} />
        </div>
      </section>

      {/* z 28: Stage 9 — Supply Formats */}
      <section
        id="supply"
        ref={s10Ref}
        className="b3d-overlay b3d-s10"
        aria-label="Bhumi groundnut oil supply formats from home to trade"
      >
        <div className="b3d-copy-block b3d-copy-right">
          <div className="b3d-kicker">Supply Formats · Home to Trade</div>
          <h2
            className="b3d-copy-title"
            tabIndex={-1}
            data-chapter-heading="9"
          >
            Packs for home,
            <br />
            kitchens &amp; bulk buyers.
          </h2>
          <div
            className="b3d-spec-row b3d-spec-row-supply"
            aria-label="Bhumi pack formats by buyer type"
          >
            <div className="b3d-spec">
              <span className="b3d-spec-val">1 L PET bottle</span>
              <span className="b3d-spec-label">Retail &amp; Home</span>
            </div>
            <div className="b3d-spec-divider" aria-hidden="true" />
            <div className="b3d-spec">
              <span className="b3d-spec-val">5 L or 15 L jerry can</span>
              <span className="b3d-spec-label">Kitchens &amp; Catering</span>
            </div>
            <div className="b3d-spec-divider" aria-hidden="true" />
            <div className="b3d-spec">
              <span className="b3d-spec-val">15 L or 15 kg tin</span>
              <span className="b3d-spec-label">Bulk &amp; Trade</span>
            </div>
          </div>
          <p className="b3d-copy-body">
            Stable at high heat for deep frying and sautéing, with the true
            peanut flavour kitchens expect from Bhumi. Pack availability subject
            to current stock.
          </p>
          <div className="b3d-finale-actions">
            <a
              className="b3d-copy-btn b3d-cta"
              href={WHATSAPP_SUPPLY_HREF}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M20 2H4C2.9 2 2 2.9 2 4v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"
                />
              </svg>
              Enquire for Supply
            </a>
            <a
              className="b3d-copy-btn-outline b3d-cta"
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                onJumpToState(11);
              }}
            >
              Write Enquiry
            </a>
            <a className="b3d-copy-btn-outline b3d-cta" href={PLANT_PHONE_HREF}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.4 21 3 13.6 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.02l-2.2 2.19z"
                />
              </svg>
              Call Us
            </a>
          </div>
        </div>
      </section>

      {/* z 28: Stage 10 — House of Bhumi */}
      <section
        id="house-of-bhumi"
        ref={s11Ref}
        className="b3d-overlay b3d-s11"
        aria-label="House of Bhumi — Dharti Industries plant, heritage, and contact"
      >
        <div className="b3d-copy-block b3d-copy-left">
          <div className="b3d-kicker">House of Bhumi · Gondal</div>
          <h2
            className="b3d-copy-title"
            tabIndex={-1}
            data-chapter-heading="10"
          >
            The plant behind
            <br />
            the oil.
          </h2>
          <div
            className="b3d-spec-row"
            aria-label="Dharti Industries credentials"
          >
            <div className="b3d-spec">
              <span className="b3d-spec-val">2000</span>
              <span className="b3d-spec-label">Founded</span>
            </div>
            <div className="b3d-spec-divider" aria-hidden="true" />
            <div className="b3d-spec">
              <span className="b3d-spec-val">Automatic</span>
              <span className="b3d-spec-label">Gondal Mill</span>
            </div>
            <div className="b3d-spec-divider" aria-hidden="true" />
            <div className="b3d-spec">
              <span className="b3d-spec-val">Gujarat</span>
              <span className="b3d-spec-label">Market Reach</span>
            </div>
          </div>
          <p className="b3d-copy-body">
            Founded in 2000 by Mr. Dhirajlal Patel, Dharti Industries runs a
            fully automatic plant in Gondal, micro-filtering Bhumi with Vitamins
            A &amp; D for homes, kitchens, and trade across Gujarat.
          </p>
          <div className="b3d-house-contact" aria-label="Plant address">
            <address className="b3d-house-address">
              <svg
                className="b3d-house-pin"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  fill="currentColor"
                  d="M12 2c-3.86 0-7 3.14-7 7 0 5.25 7 13 7 13s7-7.75 7-13c0-3.86-3.14-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"
                />
              </svg>
              <span className="b3d-house-address-text">
                NH-8-B, Opp. New Market Yard, Gondal, Gujarat 360311
              </span>
            </address>
          </div>
          <div className="b3d-finale-actions b3d-house-actions">
            <a
              className="b3d-copy-btn b3d-cta"
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                onJumpToState(11);
              }}
            >
              Enquiry Form
            </a>
            <a className="b3d-copy-btn-outline b3d-cta" href={PLANT_PHONE_HREF}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.4 21 3 13.6 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.02l-2.2 2.19z"
                />
              </svg>
              Call Us
            </a>
            <a
              className="b3d-copy-btn-outline b3d-cta"
              href={PLANT_MAPS_HREF}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M21.7 2.3a1 1 0 0 0-1.05-.23l-18 7a1 1 0 0 0-.05 1.87l7.36 2.94 2.94 7.36a1 1 0 0 0 1.87-.05l7-18a1 1 0 0 0-.07-1.89z"
                />
              </svg>
              Get Directions
            </a>
          </div>
        </div>
      </section>

      {/* z 29: Stage 11 — Contact Form Finale (Independent of WebGL) */}
      <ContactClientsStage ref={s12Ref} />
    </>
  );
}
