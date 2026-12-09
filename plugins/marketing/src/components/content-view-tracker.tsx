"use client";

import { useEffect, useRef } from "react";
import { hasAnalyticsConsent, hasMarketingConsent } from "../consent";
import { trackMarketingEvent } from "../client";
import type { ContentViewTrackerProps } from "../types";

/**
 * Fires Meta ViewContent + GA4 view_item once when consent allows
 * (including if the visitor accepts cookies after landing on the page).
 */
export function ContentViewTracker({
  contentName,
  contentId,
  contentCategory,
  contentType = "article",
}: ContentViewTrackerProps) {
  const firedRef = useRef(false);

  useEffect(() => {
    const tryFire = () => {
      if (firedRef.current) return;
      const analyticsOk = hasAnalyticsConsent();
      const marketingOk = hasMarketingConsent();
      if (!analyticsOk && !marketingOk) return;

      firedRef.current = true;

      const params: Record<string, unknown> = {
        content_name: contentName,
        content_ids: [contentId],
        content_type: contentType,
        item_id: contentId,
        item_name: contentName,
      };
      if (contentCategory) {
        params.content_category = contentCategory;
        params.item_category = contentCategory;
      }

      if (marketingOk) {
        trackMarketingEvent({
          metaEvent: "ViewContent",
          params,
        });
      }
      if (analyticsOk) {
        trackMarketingEvent({
          gaEvent: "view_item",
          params,
        });
      }
    };

    tryFire();

    if (typeof window !== "undefined") {
      window.addEventListener("ps_consent_update", tryFire);
      return () => {
        window.removeEventListener("ps_consent_update", tryFire);
      };
    }
  }, [contentName, contentId, contentCategory, contentType]);

  return null;
}
