import type { ReactNode } from "react";
import { MarketingChrome } from "@/modules/themes/site-chrome";

/** Marketing routes are wrapped in the active theme's chrome (modules/themes/<theme>/chrome.ts). */
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <MarketingChrome>{children}</MarketingChrome>;
}
