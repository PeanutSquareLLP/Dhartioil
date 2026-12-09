/// <reference path="./tawk-messenger-react.d.ts" />
"use client";

import { useRef } from "react";
import TawkMessengerReact, { type TawkMessengerApi } from "@tawk.to/tawk-messenger-react";
import { isTawkActive } from "./settings";
import type { TawkSettings } from "./types";

export interface TawkChatProps {
  readonly settings: TawkSettings;
}

/**
 * Tawk.to chat widget. Renders nothing unless the plugin is switched on with valid IDs,
 * so a half-filled admin form can never load a broken widget.
 */
export function TawkChat({ settings }: TawkChatProps) {
  const tawkMessengerRef = useRef<TawkMessengerApi>(null);
  if (!isTawkActive(settings)) return null;
  return <TawkMessengerReact propertyId={settings.propertyId} widgetId={settings.widgetId} ref={tawkMessengerRef} />;
}
