"use client";

import {
  hasAnalyticsConsent,
  hasMarketingConsent,
} from "./consent";
import type {
  ConversionEventBundle,
  Ga4EventName,
  MetaStandardEvent,
  TrackMarketingEventOptions,
} from "./types";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export { hasAnalyticsConsent, hasMarketingConsent };

/**
 * Fire Meta Pixel + GTM/GA4 when the matching consent category is granted.
 */
export function trackMarketingEvent(options: TrackMarketingEventOptions): void {
  if (typeof window === "undefined") return;

  const {
    metaEvent,
    gaEvent,
    params = {},
    eventId,
    requireMarketing = Boolean(metaEvent),
    requireAnalytics = Boolean(gaEvent),
  } = options;

  if (
    metaEvent &&
    requireMarketing &&
    hasMarketingConsent() &&
    typeof window.fbq === "function"
  ) {
    if (eventId) {
      window.fbq("track", metaEvent, params, { eventID: eventId });
    } else {
      window.fbq("track", metaEvent, params);
    }
  }

  if (gaEvent && requireAnalytics && hasAnalyticsConsent()) {
    const payload = {
      event: gaEvent,
      ...params,
      ...(eventId ? { event_id: eventId } : {}),
    };
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
    if (typeof window.gtag === "function") {
      window.gtag("event", gaEvent, {
        ...params,
        ...(eventId ? { event_id: eventId } : {}),
      });
    }
  }
}

export function trackMetaPageView(): void {
  if (!hasMarketingConsent()) return;
  if (typeof window.fbq !== "function") return;
  window.fbq("track", "PageView");
}

export function trackConversionBundle(input: {
  metaEvents: MetaStandardEvent[];
  gaEvents: Array<{ name: Ga4EventName; params?: Record<string, unknown> }>;
  eventId?: string;
  sharedParams?: Record<string, unknown>;
}): void {
  const { metaEvents, gaEvents, eventId, sharedParams = {} } = input;
  for (const metaEvent of metaEvents) {
    trackMarketingEvent({
      metaEvent,
      params: sharedParams,
      eventId,
    });
  }
  for (const ga of gaEvents) {
    trackMarketingEvent({
      gaEvent: ga.name,
      params: { ...sharedParams, ...ga.params },
      eventId,
    });
  }
}

const FIRED_EVENT_PREFIX = "ps-tracking-fired:";

/**
 * Returns true if this eventId was already fired on this browser (and marks it).
 * Uses localStorage so a refresh, a new tab, or a restored session with the same
 * eid does not refire; falls back to sessionStorage when localStorage is blocked.
 */
export function markEventFiredOnce(eventId: string): boolean {
  if (typeof window === "undefined" || !eventId) return true;
  const key = `${FIRED_EVENT_PREFIX}${eventId}`;
  for (const store of [() => window.localStorage, () => window.sessionStorage]) {
    try {
      const s = store();
      if (s.getItem(key)) return true;
      s.setItem(key, "1");
      return false;
    } catch {
      /* try next storage */
    }
  }
  return false;
}

/**
 * Resolves once `window.fbq` exists (the base pixel is injected `afterInteractive`,
 * which can be after a page's own effects run) or after `timeoutMs`.
 */
export function waitForMetaPixel(timeoutMs = 5000): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (typeof window.fbq === "function") return Promise.resolve(true);
  return new Promise((resolve) => {
    const started = Date.now();
    const id = window.setInterval(() => {
      if (typeof window.fbq === "function") {
        window.clearInterval(id);
        resolve(true);
      } else if (Date.now() - started >= timeoutMs) {
        window.clearInterval(id);
        resolve(false);
      }
    }, 100);
  });
}
