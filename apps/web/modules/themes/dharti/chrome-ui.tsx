"use client";

import "@fontsource/marcellus/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "./site/index.css";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DHARTI_ASSETS } from "./site/emberleaf/assets";
import { PLANT_PHONE_HREF, WHATSAPP_PHONE } from "./site/emberleaf/enquiry";
import {
  computeFlyingLogoPose,
  computeFrame,
  computeNavMetrics,
  computeTypeSizes,
} from "./site/emberleaf/layout";

const WHATSAPP_HREF = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(
  "Hello Dharti Industries, I would like to enquire about Bhumi Groundnut Oil.",
)}`;

const NAV_ITEMS = [
  { label: "ORIGIN", href: "/#origin" },
  { label: "PURITY", href: "/#purity" },
  { label: "BOTTLING", href: "/#bottling" },
  { label: "PRODUCTS", href: "/#products" },
  { label: "DISCOVER", href: "/#discover" },
  { label: "SUPPLY", href: "/#supply" },
  { label: "CONTACT", href: "/#contact" },
  { label: "BLOG", href: "/blog" },
] as const;

type HeaderMetrics = {
  padX: number;
  padTop: number;
  linkGap: number;
  linkSize: number;
  logoWidth: number;
  logoHeight: number;
  logoLeft: number;
  logoTop: number;
  isMobile: boolean;
};

function measureHeaderMetrics(): HeaderMetrics {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const frame = computeFrame(vw, vh);
  const nav = computeNavMetrics(frame);
  const typeSizes = computeTypeSizes(frame);
  const pose = computeFlyingLogoPose(frame, typeSizes, nav.estimatedBottomPx, 290, 11, 1);

  return {
    padX: nav.padX,
    padTop: nav.padTop,
    linkGap: nav.linkGap,
    linkSize: nav.linkSize,
    logoWidth: pose.widthPx,
    logoHeight: pose.heightPx,
    logoLeft: pose.leftPx,
    logoTop: pose.topPx,
    isMobile: frame.isPort,
  };
}

export function DhartiEditorialHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [metrics, setMetrics] = useState<HeaderMetrics | null>(null);
  const isBlog = pathname === "/blog" || pathname?.startsWith("/blog/");

  useEffect(() => {
    const update = () => setMetrics(measureHeaderMetrics());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <div className="is-ready">
      <nav
        className={`el-nav${menuOpen ? " is-menu-open" : ""}`}
        aria-label="Primary"
        style={{
          paddingLeft: metrics ? `${metrics.padX}px` : "clamp(24px, 2.08vw, 40px)",
          paddingRight: metrics ? `${metrics.padX}px` : "clamp(24px, 2.08vw, 40px)",
          paddingTop: metrics ? `${metrics.padTop}px` : "24px",
          paddingBottom: scrolled ? "12px" : undefined,
          backgroundColor: scrolled ? "rgba(251, 238, 227, 0.9)" : "transparent",
          backdropFilter: scrolled ? "blur(8px)" : undefined,
          WebkitBackdropFilter: scrolled ? "blur(8px)" : undefined,
          transition: "background-color 180ms ease, opacity 300ms ease",
        }}
      >
        <ul
          className="el-nav-links"
          style={{
            gap: metrics ? `${metrics.linkGap}px` : "34px",
            fontSize: metrics ? `${metrics.linkSize}px` : "16px",
          }}
        >
          {NAV_ITEMS.map((item) => {
            const active = item.href === "/blog" && isBlog;
            return (
              <li key={item.label}>
                <Link href={item.href} className={active ? "is-active" : undefined}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="el-mobile-bar">
          <span
            className="el-mobile-chapter"
            aria-live="polite"
            style={{ opacity: metrics?.isMobile && !menuOpen ? 0 : undefined }}
          >
            BLOG
          </span>
          <button
            type="button"
            className={`el-hamburger${menuOpen ? " is-open" : ""}`}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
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

      {/* Docked Dharti Brand Logo — identical position and scale to Stage 8..11 */}
      <Link
        id="flyingLogo"
        href="/#top"
        aria-label="Dharti, return to top"
        style={{
          width: metrics ? `${metrics.logoWidth}px` : "252px",
          height: metrics ? `${metrics.logoHeight}px` : "61px",
          transform: metrics
            ? `translate3d(${metrics.logoLeft}px, ${metrics.logoTop}px, 0)`
            : "translate3d(40px, 23px, 0)",
          opacity: menuOpen ? 0 : 1,
          pointerEvents: menuOpen ? "none" : "auto",
        }}
      >
        <img
          className="flying-logo-color"
          src={DHARTI_ASSETS.logoColor}
          alt="Dharti"
        />
      </Link>

      {/* Mobile slide-over navigation drawer */}
      <div
        className={`el-mobile-backdrop${menuOpen ? " is-open" : ""}`}
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
      />
      <aside
        id="mobileMenuDrawer"
        className={`el-mobile-drawer${menuOpen ? " is-open" : ""}`}
        aria-label="Mobile navigation"
        aria-hidden={!menuOpen}
      >
        <div className="el-drawer-head">
          <Link
            href="/#top"
            className="el-drawer-brand"
            aria-label="Dharti, return to top"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => setMenuOpen(false)}
          >
            <img src={DHARTI_ASSETS.logoColor} alt="Dharti" />
          </Link>
        </div>

        <nav className="el-drawer-nav" aria-label="Chapters">
          <ul className="el-drawer-list">
            {NAV_ITEMS.map((item) => {
              const active = item.href === "/blog" && isBlog;
              return (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className={`el-drawer-link${active ? " is-active" : ""}`}
                    tabIndex={menuOpen ? 0 : -1}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="el-drawer-label">{item.label}</span>
                  </Link>
                </li>
              );
            })}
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

      {/* WhatsApp chat FAB — consistent across all pages */}
      <a
        id="whatsappFab"
        href={WHATSAPP_HREF}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Dharti on WhatsApp"
      >
        <img src={DHARTI_ASSETS.whatsappFab} alt="" width={56} height={56} decoding="async" />
      </a>
    </div>
  );
}

export function DhartiEditorialFooter() {
  return (
    <footer
      className="border-t py-10 px-5 mt-16"
      style={{
        backgroundColor: "#f7efe1",
        borderColor: "rgba(90, 46, 31, 0.12)",
      }}
    >
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <p className="text-base font-medium" style={{ color: "#3f2314" }}>
            Dharti Industries — House of Bhumi
          </p>
          <p className="text-sm mt-1" style={{ color: "#6b4532" }}>
            Cold-Pressed &amp; Double-Filtered Groundnut Oil · Gondal, Gujarat
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-sm" style={{ color: "#5a2e1f" }}>
          <a href="tel:+919879578484" className="hover:underline">
            +91 98795 78484
          </a>
          <a href="mailto:dharti_industries22@yahoo.co.in" className="hover:underline">
            dharti_industries22@yahoo.co.in
          </a>
          <Link href="/admin" className="font-semibold hover:underline" style={{ color: "#c8653f" }}>
            Manage in CMS
          </Link>
        </div>
      </div>
    </footer>
  );
}

/**
 * Passthrough chrome so Dharti's 3D landing page renders 100% untouched
 * with its own bespoke navigation and layout.
 */
export function DhartiMarketingChrome({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
