"use client";

import { usePathname } from "next/navigation";
import {
  CookieConsentBanner,
  type CookieConsentBannerProps,
} from "@peanutsquare/plugin-consent";

export { CookieConsentBanner };

/** Next layout wrapper. Passing pathname skips the banner's history patch. */
export function SiteCookieBanner(props: Omit<CookieConsentBannerProps, "pathname">) {
  const pathname = usePathname();
  return <CookieConsentBanner {...props} pathname={pathname} />;
}
