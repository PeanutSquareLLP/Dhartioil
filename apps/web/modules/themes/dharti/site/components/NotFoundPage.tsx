"use client";

import React, { useEffect } from 'react';
import '../not-found.css';

const ASSETS = {
  bgPeach: '/assets/404/bg-peach.webp',
  logoColor: '/assets/404/logo.webp',
  foliageTopRight: '/assets/404/foliage-tr.webp',
  foliageBottomLeft: '/assets/404/foliage-bl.webp',
  oilRing: '/assets/404/oil-ring.webp',
  dropletLarge: '/assets/404/droplet-lg.webp',
  dropletSmall: '/assets/404/droplet-sm.webp',
  peanutShell: '/assets/404/peanut-shell.webp',
  shellCrumbs: '/assets/404/shell-crumbs.webp',
} as const;

function NumeralFour({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M168 0C162 0 158 2 154 7L7 208C2 215 0 221 0 227C0 235 4 239 11 239H127V282C127 302 115 311 95 313V320H208V313C190 311 178 302 178 282V239H197C211 232 217 214 219 194C204 202 191 203 178 203V8C178 2.5 174 0 168 0ZM127 66L36 203H127V66Z"
        fill="#5F2203"
      />
    </svg>
  );
}

interface NotFoundPageProps {
  onGoHome?: () => void;
}

export default function NotFoundPage({ onGoHome }: NotFoundPageProps) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = '404 — Somewhere along the pour | Dharti Oil';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const handleHomeClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      onGoHome &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      event.button === 0
    ) {
      event.preventDefault();
      onGoHome();
    }
  };

  return (
    <main className="nf-root" aria-labelledby="nf-heading">
      {/* Warm sunlit peach studio backdrop */}
      <div className="nf-bg" aria-hidden="true">
        <img
          src={ASSETS.bgPeach}
          alt=""
          className="nf-bg-img"
          decoding="async"
          referrerPolicy="no-referrer"
        />
        <div className="nf-bg-light" />
        <div className="nf-bg-shadows" />
      </div>

      {/* Viewport-pinned corner groundnut foliage */}
      <img
        src={ASSETS.foliageTopRight}
        alt=""
        aria-hidden="true"
        className="nf-foliage nf-foliage-tr"
        width={798}
        height={285}
        decoding="async"
        referrerPolicy="no-referrer"
      />
      <img
        src={ASSETS.foliageBottomLeft}
        alt=""
        aria-hidden="true"
        className="nf-foliage nf-foliage-bl"
        width={335}
        height={537}
        decoding="async"
        referrerPolicy="no-referrer"
      />

      {/* Official Dharti brand link in top-left */}
      <a
        href="/"
        onClick={handleHomeClick}
        className="nf-brand"
        aria-label="Dharti Oil — Return to homepage"
      >
        <img
          src={ASSETS.logoColor}
          alt="Dharti Oil"
          className="nf-brand-img"
          width={252}
          height={61}
          decoding="async"
          referrerPolicy="no-referrer"
        />
      </a>

      {/* Centered 1678x937 studio composition matching the desktop reference */}
      <div className="nf-stage">
        {/* 404 sculptural lockup — droplets stay inside so mobile % layout can restack */}
        <div className="nf-code" role="img" aria-label="Error 404">
          <div className="nf-shadow nf-shadow-ring" aria-hidden="true" />
          <NumeralFour className="nf-four nf-four-left" />
          <img
            src={ASSETS.oilRing}
            alt=""
            aria-hidden="true"
            className="nf-oil-ring"
            width={669}
            height={703}
            fetchPriority="high"
            decoding="sync"
            referrerPolicy="no-referrer"
          />
          <NumeralFour className="nf-four nf-four-right" />
          <div className="nf-shadow nf-shadow-drop-lg" aria-hidden="true" />
          <img
            src={ASSETS.dropletLarge}
            alt=""
            aria-hidden="true"
            className="nf-droplet-lg"
            width={163}
            height={77}
            decoding="async"
            referrerPolicy="no-referrer"
          />
          <div className="nf-shadow nf-shadow-drop-sm" aria-hidden="true" />
          <img
            src={ASSETS.dropletSmall}
            alt=""
            aria-hidden="true"
            className="nf-droplet-sm"
            width={73}
            height={34}
            decoding="async"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* display:contents on desktop — becomes a real cluster box on mobile */}
        <div className="nf-shell-cluster" aria-hidden="true">
          <div className="nf-shadow nf-shadow-crumbs" />
          <img
            src={ASSETS.shellCrumbs}
            alt=""
            className="nf-shell-crumbs"
            width={108}
            height={69}
            decoding="async"
            referrerPolicy="no-referrer"
          />
          <div className="nf-shadow nf-shadow-shell" />
          <img
            src={ASSETS.peanutShell}
            alt=""
            className="nf-peanut-shell"
            width={363}
            height={229}
            decoding="async"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Vertical espresso hairline divider */}
        <div className="nf-divider" aria-hidden="true" />

        {/* Editorial copy & CTA column */}
        <section className="nf-copy">
          <h1 id="nf-heading" className="nf-heading">
            Somewhere
            <br />
            along the pour.
          </h1>

          <div className="nf-underline" aria-hidden="true" />

          <p className="nf-body">
            The page you’re looking for
            <br />
            couldn’t be found.
          </p>

          <a href="/" onClick={handleHomeClick} className="nf-cta">
            <span className="nf-cta-label">Back to Home</span>
            <svg
              className="nf-cta-arrow"
              viewBox="0 0 36 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M1.5 10H33.5M33.5 10L25 1.8M33.5 10L25 18.2"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </section>
      </div>
    </main>
  );
}
