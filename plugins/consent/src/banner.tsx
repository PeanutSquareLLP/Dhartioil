"use client";

import { useEffect, useState } from "react";
import { useCookieConsent } from "./provider";
import type { CookieConsentBannerProps } from "./types";

const DEFAULT_EXCLUDE_PATHS = ["/admin", "/login"];

/**
 * Portable cookie consent banner + preferences modal.
 * Framework-agnostic: tracks window.location.pathname automatically or accepts an optional pathname prop.
 */
export function CookieConsentBanner({
  pathname,
  excludePaths = DEFAULT_EXCLUDE_PATHS,
  bannerTitle = "We use cookies",
  bannerText = "We use analytics and marketing cookies to measure traffic and attribute leads from ads and content. You can accept all, reject optional cookies, or manage preferences.",
  preferencesTitle = "Cookie preferences",
  preferencesText = "Choose which optional cookies we may use. Necessary cookies for the site to work are always on.",
  analyticsLabel = "Analytics",
  analyticsDescription = "Google Tag Manager, Google Analytics, Hotjar",
  marketingLabel = "Marketing",
  marketingDescription = "Meta (Facebook) Pixel and conversion tracking",
  variant = "full",
  policyHref,
  policyLabel = "Privacy policy",
  className = "",
}: CookieConsentBannerProps) {
  const {
    consent,
    hydrated,
    preferencesOpen,
    setPreferencesOpen,
    acceptAll,
    rejectAll,
    savePreferences,
    openPreferences,
  } = useCookieConsent();

  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (pathname !== undefined) return pathname;
    if (typeof window !== "undefined") return window.location.pathname;
    return "";
  });

  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  // Sync pathname reactively in any browser environment (Next.js, Vite, SPA, MPA)
  useEffect(() => {
    if (pathname !== undefined) {
      setCurrentPath(pathname);
      return;
    }
    if (typeof window === "undefined") return;

    const onLocationChange = () => {
      // Next.js calls history.replaceState inside an insertion effect. setState
      // has to wait until that effect finishes, or React rejects the update.
      const nextPath = window.location.pathname;
      queueMicrotask(() => {
        setCurrentPath((prev) => (prev === nextPath ? prev : nextPath));
      });
    };

    onLocationChange();
    window.addEventListener("popstate", onLocationChange);

    // Intercept pushState & replaceState for client-side routing
    const originalPush = window.history.pushState;
    const originalReplace = window.history.replaceState;

    window.history.pushState = function (...args) {
      const res = originalPush.apply(this, args);
      onLocationChange();
      return res;
    };

    window.history.replaceState = function (...args) {
      const res = originalReplace.apply(this, args);
      onLocationChange();
      return res;
    };

    return () => {
      window.removeEventListener("popstate", onLocationChange);
      window.history.pushState = originalPush;
      window.history.replaceState = originalReplace;
    };
  }, [pathname]);

  useEffect(() => {
    setAnalytics(consent.analytics);
    setMarketing(consent.marketing);
  }, [consent.analytics, consent.marketing, preferencesOpen]);

  if (!hydrated) return null;

  // Check excluded paths
  const isExcluded = excludePaths.some(
    (prefix) =>
      currentPath.includes(prefix) ||
      currentPath.endsWith(prefix) ||
      currentPath === prefix,
  );
  if (isExcluded) return null;

  const simple = variant === "simple";
  const showBanner = !consent.decided || (simple && preferencesOpen);
  const showPanel = !simple && preferencesOpen;

  if (!showBanner && !showPanel) {
    return null;
  }

  return (
    <div
      className={`ps-cookie-consent${simple ? " ps-cookie-consent--simple" : ""} ${className}`.trim()}
      role="region"
      aria-label="Cookie consent"
    >
      <style>{`
        .ps-cookie-consent {
          position: fixed;
          z-index: 100050;
          left: 16px;
          right: 16px;
          bottom: 16px;
          max-width: 720px;
          margin: 0 auto;
          background: #18181b;
          color: #fafafa;
          border-radius: 12px;
          box-shadow: 0 12px 40px rgba(0,0,0,.35);
          padding: 20px 22px;
          font-family: inherit;
        }
        .ps-cookie-consent__title {
          font-size: 1.05rem;
          font-weight: 600;
          margin: 0 0 8px;
        }
        .ps-cookie-consent__text {
          font-size: 0.875rem;
          line-height: 1.5;
          color: #d4d4d8;
          margin: 0 0 16px;
        }
        .ps-cookie-consent__actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .ps-cookie-consent__btn {
          border: none;
          border-radius: 8px;
          padding: 10px 16px;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: background-color 0.15s ease, opacity 0.15s ease;
        }
        .ps-cookie-consent__btn:hover {
          opacity: 0.92;
        }
        .ps-cookie-consent__btn--primary {
          background: #0072bc;
          color: #fff;
        }
        .ps-cookie-consent__btn--secondary {
          background: #3f3f46;
          color: #fafafa;
        }
        .ps-cookie-consent__btn--ghost {
          background: transparent;
          color: #a1a1aa;
          text-decoration: underline;
          padding-left: 8px;
          padding-right: 8px;
        }
        .ps-cookie-consent__toggles {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 16px;
        }
        .ps-cookie-consent__toggle-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .ps-cookie-consent__toggle-row label {
          font-size: 0.875rem;
          color: #e4e4e7;
          cursor: pointer;
        }
        .ps-cookie-consent__toggle-row small {
          display: block;
          color: #a1a1aa;
          margin-top: 2px;
        }
        .ps-cookie-consent__toggle-row input {
          margin-top: 4px;
          width: 18px;
          height: 18px;
          accent-color: #0072bc;
          cursor: pointer;
        }
        .ps-cookie-consent--simple {
          max-width: 760px;
          background: #0b0a10;
          border: 1px solid rgba(255,255,255,.12);
          display: flex;
          align-items: center;
          gap: 16px 20px;
          padding: 16px 20px;
        }
        .ps-cookie-consent--simple .ps-cookie-consent__text {
          margin: 0;
          flex: 1 1 auto;
          color: #e2e8f0;
        }
        .ps-cookie-consent__text a {
          color: #7cc4f5;
          text-decoration: underline;
        }
        .ps-cookie-consent--simple .ps-cookie-consent__actions {
          flex: 0 0 auto;
          flex-wrap: nowrap;
        }
        .ps-cookie-consent__btn--equal {
          min-width: 104px;
          background: transparent;
          color: #ffffff;
          border: 1px solid rgba(255,255,255,.55);
        }
        .ps-cookie-consent__btn--equal:hover {
          background: rgba(255,255,255,.08);
          opacity: 1;
        }
        .ps-cookie-consent__btn:focus-visible,
        .ps-cookie-consent__text a:focus-visible {
          outline: 2px solid #7cc4f5;
          outline-offset: 2px;
        }
        @media (max-width: 640px) {
          .ps-cookie-consent--simple {
            flex-direction: column;
            align-items: stretch;
          }
          .ps-cookie-consent--simple .ps-cookie-consent__btn--equal {
            flex: 1 1 0;
          }
        }
        @media (max-width: 640px) {
          .ps-cookie-consent {
            left: 8px;
            right: 8px;
            bottom: 8px;
            padding: 16px;
          }
        }
      `}</style>

      {simple ? (
        <>
          <p className="ps-cookie-consent__text">
            {bannerText}
            {policyHref ? (
              <>
                {" "}
                <a href={policyHref}>{policyLabel}</a>
              </>
            ) : null}
          </p>
          <div className="ps-cookie-consent__actions">
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--equal"
              onClick={acceptAll}
            >
              Accept
            </button>
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--equal"
              onClick={rejectAll}
            >
              Reject
            </button>
          </div>
        </>
      ) : showPanel ? (
        <>
          <h2 className="ps-cookie-consent__title">{preferencesTitle}</h2>
          <p className="ps-cookie-consent__text">{preferencesText}</p>
          <div className="ps-cookie-consent__toggles">
            <div className="ps-cookie-consent__toggle-row">
              <label htmlFor="ps-consent-analytics">
                {analyticsLabel}
                <small>{analyticsDescription}</small>
              </label>
              <input
                id="ps-consent-analytics"
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
              />
            </div>
            <div className="ps-cookie-consent__toggle-row">
              <label htmlFor="ps-consent-marketing">
                {marketingLabel}
                <small>{marketingDescription}</small>
              </label>
              <input
                id="ps-consent-marketing"
                type="checkbox"
                checked={marketing}
                onChange={(e) => setMarketing(e.target.checked)}
              />
            </div>
          </div>
          <div className="ps-cookie-consent__actions">
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--primary"
              onClick={() => savePreferences({ analytics, marketing })}
            >
              Save preferences
            </button>
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--secondary"
              onClick={acceptAll}
            >
              Accept all
            </button>
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--ghost"
              onClick={() => setPreferencesOpen(false)}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="ps-cookie-consent__title">{bannerTitle}</h2>
          <p className="ps-cookie-consent__text">{bannerText}</p>
          <div className="ps-cookie-consent__actions">
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--primary"
              onClick={acceptAll}
            >
              Accept all
            </button>
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--secondary"
              onClick={rejectAll}
            >
              Reject
            </button>
            <button
              type="button"
              className="ps-cookie-consent__btn ps-cookie-consent__btn--ghost"
              onClick={openPreferences}
            >
              Manage
            </button>
          </div>
        </>
      )}
    </div>
  );
}
