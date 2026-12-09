"use client";

import { usePathname } from "next/navigation";
import { TawkChat } from "@peanutsquare/plugin-tawk/client";
import type { TawkSettings } from "@peanutsquare/plugin-tawk";

/** Shows the Tawk.to widget on public pages; never on admin or login pages. */
export function TawkChatLoader({ settings }: { readonly settings: TawkSettings }) {
  const pathname = usePathname();
  const isStaffRoute = pathname?.includes("/admin") || pathname === "/login" || pathname?.endsWith("/login");
  if (isStaffRoute) return null;
  return <TawkChat settings={settings} />;
}
