"use client";

import { useEffect, useState } from "react";
import {
  captureUtmFromCurrentUrl,
  getStoredUtmParams,
  UTM_STORAGE_KEY,
} from "../utm";
import {
  trackConversionBundle,
  trackMarketingEvent,
  trackMetaPageView,
} from "../client";
import type { UtmParameters } from "../types";

export interface MarketingTrackerProps {
  /** Capture and persist UTM parameters on page entry. Defaults to true. */
  captureUtm?: boolean;
  /** Automatically trigger Meta PageView if marketing consent is granted. Defaults to false. */
  trackPageView?: boolean;
  /** Custom storage key for UTM parameters. */
  utmStorageKey?: string;
}

/**
 * Headless marketing component that captures campaign attribution parameters
 * and listens to client routing.
 */
export function MarketingTracker({
  captureUtm = true,
  trackPageView = false,
  utmStorageKey = UTM_STORAGE_KEY,
}: MarketingTrackerProps) {
  useEffect(() => {
    if (captureUtm) {
      captureUtmFromCurrentUrl(utmStorageKey);
    }
    if (trackPageView) {
      trackMetaPageView();
    }
  }, [captureUtm, trackPageView, utmStorageKey]);

  return null;
}

/**
 * React hook to access stored campaign attribution and dispatch marketing events.
 */
export function useMarketingTracker(storageKey: string = UTM_STORAGE_KEY) {
  const [utm, setUtm] = useState<UtmParameters | null>(null);

  useEffect(() => {
    setUtm(getStoredUtmParams(storageKey));
  }, [storageKey]);

  return {
    utm,
    trackEvent: trackMarketingEvent,
    trackConversion: trackConversionBundle,
    trackPageView: trackMetaPageView,
  };
}
